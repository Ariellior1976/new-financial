// Telegram link for alerts. The server gives this browser a secret device token when linking;
// the token is the only thing that ties the browser to the Telegram chat.
import { useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { getPortfolio, usePortfolio } from '../portfolio/store';
import { getAlerts, mergeServerFired, useAlerts } from './store';

const TOKEN_KEY = 'alpha-telegram-token';
const SINCE_KEY = 'alpha-telegram-since';

export interface TelegramStatus {
  configured: boolean;
  linked?: boolean;
  known?: boolean;
  bot?: string;
  /** False when the bot's messages go elsewhere (webhook or another program), so linking cannot finish. */
  receiving?: boolean;
}

export const getDeviceToken = () => localStorage.getItem(TOKEN_KEY);
const auth = () => {
  const t = getDeviceToken();
  return t ? { Authorization: `Bearer ${t}` } : undefined;
};

export async function fetchStatus(): Promise<TelegramStatus | null> {
  try {
    const since = Number(localStorage.getItem(SINCE_KEY) || 0);
    const res = await axios.get('/api/telegram/status', { headers: auth(), params: { since } });
    const d = res.data;
    if (!d || typeof d.configured !== 'boolean') return null;
    if (Array.isArray(d.fired) && d.fired.length) {
      mergeServerFired(d.fired);
      localStorage.setItem(SINCE_KEY, String(Math.max(since, ...d.fired.map((f: { id: number }) => f.id))));
    }
    if (d.configured && getDeviceToken() && d.known === false) localStorage.removeItem(TOKEN_KEY);
    return d as TelegramStatus;
  } catch {
    return null;
  }
}

export async function startLink(): Promise<string | null> {
  try {
    const res = await axios.post('/api/telegram/link');
    if (typeof res.data?.device_token !== 'string' || typeof res.data?.url !== 'string') return null;
    localStorage.setItem(TOKEN_KEY, res.data.device_token);
    localStorage.setItem(SINCE_KEY, '0');
    await syncNow('he');
    return res.data.url as string;
  } catch {
    return null;
  }
}

export async function unlink() {
  try {
    await axios.delete('/api/telegram/link', { headers: auth() });
  } finally {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(SINCE_KEY);
  }
}

export async function sendTest(): Promise<boolean> {
  try {
    return !!(await axios.post('/api/telegram/test', null, { headers: auth() })).data?.ok;
  } catch {
    return false;
  }
}

/** What the server needs: the rules, and for the drawdown rule a summary of the virtual portfolio. */
export async function syncNow(lang: 'he' | 'en') {
  if (!getDeviceToken()) return;
  const p = getPortfolio();
  const portfolio = p
    ? {
        cash: p.cash,
        peak: Math.max(0, ...p.snapshots.map(s => s.value)),
        holdings: Object.values(p.holdings).map(h => ({ symbol: h.symbol, qty: h.qty })),
      }
    : null;
  try {
    await axios.put('/api/telegram/sync', { rules: getAlerts().rules, portfolio, lang }, { headers: auth() });
  } catch {
    /* next change or the periodic sync will retry */
  }
}

/** Keeps the server copy in step: sync after any change, and pick up what the server sent. */
export function useTelegramSync(lang: 'he' | 'en') {
  const alerts = useAlerts();
  const portfolio = usePortfolio();
  const rulesKey = JSON.stringify(alerts.rules.map(r => [r.id, r.kind, r.symbol, r.market, r.threshold, r.enabled, r.rearm ?? 0, r.firedKeys.length]));
  const pfKey = portfolio ? `${portfolio.cash}|${Object.values(portfolio.holdings).map(h => `${h.symbol}:${h.qty}`).join(',')}|${portfolio.snapshots.length}` : '';
  const first = useRef(true);

  useEffect(() => {
    if (!getDeviceToken()) return;
    const t = window.setTimeout(() => syncNow(lang), first.current ? 3000 : 1500);
    first.current = false;
    return () => window.clearTimeout(t);
  }, [rulesKey, pfKey, lang]);

  useEffect(() => {
    const tick = () => getDeviceToken() && fetchStatus();
    const first = window.setTimeout(tick, 5000);
    const timer = window.setInterval(tick, 60_000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
    };
  }, []);
}

/** Status for the alerts panel, polled fast while a link is waiting for Start. */
export function useTelegramStatus(waiting: boolean) {
  const [status, setStatus] = useState<TelegramStatus | null>(null);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    let cancelled = false;
    const run = () =>
      fetchStatus().then(s => {
        if (cancelled) return;
        setStatus(s);
        setLoaded(true);
      });
    run();
    const timer = waiting ? window.setInterval(run, 3000) : undefined;
    return () => {
      cancelled = true;
      if (timer) window.clearInterval(timer);
    };
  }, [waiting]);
  return { status, loaded, refresh: () => fetchStatus().then(setStatus) };
}
