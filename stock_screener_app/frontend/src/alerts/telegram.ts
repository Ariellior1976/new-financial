// Telegram link for alerts. The server gives this browser a secret device token when linking;
// the token is the only thing that ties the browser to the Telegram chat.
import { useEffect, useState } from 'react';
import axios from 'axios';
import { mergeServerFired } from './store';
import { forgetAccount, SYNC_EVENT } from '../account/sync';

const TOKEN_KEY = 'alpha-telegram-token';
const SINCE_KEY = 'alpha-telegram-since';
// Signed note from the server (chat id + language) that lets it rebuild this link if it lost its database.
const RESTORE_KEY = 'alpha-telegram-restore';

export interface TelegramStatus {
  configured: boolean;
  linked?: boolean;
  known?: boolean;
  bot?: string;
  /** False when the bot's messages go elsewhere (webhook or another program), so linking cannot finish. */
  receiving?: boolean;
  restore?: string | null;
  restored?: boolean;
  lang?: string;
}

export const getDeviceToken = () => localStorage.getItem(TOKEN_KEY);
export const authHeaders = () => {
  const t = getDeviceToken();
  if (!t) return undefined;
  const r = localStorage.getItem(RESTORE_KEY);
  return r ? { Authorization: `Bearer ${t}`, 'X-Telegram-Restore': r } : { Authorization: `Bearer ${t}` };
};

export async function fetchStatus(): Promise<TelegramStatus | null> {
  try {
    const since = Number(localStorage.getItem(SINCE_KEY) || 0);
    const res = await axios.get('/api/telegram/status', { headers: authHeaders(), params: { since } });
    const d = res.data;
    if (!d || typeof d.configured !== 'boolean') return null;
    if (Array.isArray(d.fired) && d.fired.length) {
      mergeServerFired(d.fired);
      localStorage.setItem(SINCE_KEY, String(Math.max(since, ...d.fired.map((f: { id: number }) => f.id))));
    }
    if (d.configured && getDeviceToken() && d.known === false) {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(RESTORE_KEY);
    }
    if (d.known && typeof d.restore === 'string') localStorage.setItem(RESTORE_KEY, d.restore);
    if (d.known && d.linked === false) localStorage.removeItem(RESTORE_KEY);
    // Newly linked, or the server rebuilt a lost link: share this device's rules and portfolio now.
    if (d.linked && (d.restored || !localStorage.getItem('alpha-account-base'))) window.dispatchEvent(new Event(SYNC_EVENT));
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
    localStorage.removeItem(RESTORE_KEY);
    forgetAccount();
    return res.data.url as string;
  } catch {
    return null;
  }
}

export async function unlink() {
  try {
    await axios.delete('/api/telegram/link', { headers: authHeaders() });
  } finally {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(SINCE_KEY);
    localStorage.removeItem(RESTORE_KEY);
    forgetAccount();
  }
}

export async function sendTest(): Promise<boolean> {
  try {
    return !!(await axios.post('/api/telegram/test', null, { headers: authHeaders() })).data?.ok;
  } catch {
    return false;
  }
}

/** Keeps the server copy in step: sync after any change, and pick up what the server sent. */
export function useTelegramSync(lang: 'he' | 'en') {
  useEffect(() => {
    const tick = () => getDeviceToken() && fetchStatus();
    const first = window.setTimeout(tick, 5000);
    const timer = window.setInterval(tick, 60_000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
    };
  }, [lang]);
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
