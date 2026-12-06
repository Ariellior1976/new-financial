// Keeps this browser's alert rules, virtual portfolio and learning progress in step with its account: every device
// linked to the same Telegram chat. The server keeps one versioned copy; a write names the version
// it was based on, and a 409 answer means another device wrote first, so we merge and try again.

import { useEffect, useMemo, useSyncExternalStore } from 'react';
import axios from 'axios';
import { getAlerts, saveAlerts, useAlerts } from '../alerts/store';
import { authHeaders, getDeviceToken } from '../alerts/telegram';
import { getProgress, replaceProgress, useProgress } from '../learn/progress';
import { getPortfolio, savePortfolio, usePortfolio, type Portfolio } from '../portfolio/store';
import { merge, same, type Shared } from './merge';

const BASE_KEY = 'alpha-account-base';
const BACKUP_KEY = 'alpha-account-backup';
const INFO_KEY = 'alpha-account-info';
export const SYNC_EVENT = 'alpha-account-sync';

interface Base { version: number; state: Shared }
export interface AccountInfo { devices: number; syncedAt: string; backupAt?: string }

function readJSON<T>(key: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(key) || 'null') as T | null;
  } catch {
    return null;
  }
}

const listeners = new Set<() => void>();
const subscribeInfo = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};
function setInfo(patch: Partial<AccountInfo> | null) {
  if (patch === null) localStorage.removeItem(INFO_KEY);
  else localStorage.setItem(INFO_KEY, JSON.stringify({ ...(readJSON<AccountInfo>(INFO_KEY) ?? { devices: 1, syncedAt: '' }), ...patch }));
  listeners.forEach(l => l());
}
export function useAccountInfo(): AccountInfo | null {
  const raw = useSyncExternalStore(subscribeInfo, () => localStorage.getItem(INFO_KEY), () => null);
  return useMemo(() => (raw ? (JSON.parse(raw) as AccountInfo) : null), [raw]);
}

/** Forget what this device knew about its account (on unlink, or before linking to another chat). */
export function forgetAccount() {
  localStorage.removeItem(BASE_KEY);
  setInfo(null);
}

export const getBackup = () => readJSON<Portfolio>(BACKUP_KEY);
export function restoreBackup() {
  const b = getBackup();
  if (b) savePortfolio(b);
  localStorage.removeItem(BACKUP_KEY);
  setInfo({ backupAt: undefined });
}
export function dismissBackup() {
  localStorage.removeItem(BACKUP_KEY);
  setInfo({ backupAt: undefined });
}

let busy = false;
let again = false;

export async function syncAccount(lang: 'he' | 'en') {
  if (!getDeviceToken()) return;
  if (busy) {
    again = true;
    return;
  }
  busy = true;
  try {
    for (let attempt = 0; attempt < 3; attempt++) {
      const res = await axios.get('/api/account/state', { headers: authHeaders(), validateStatus: s => s < 500 });
      if (res.status !== 200) return; // not linked yet, or Telegram is off on this server
      const srv = res.data as { version: number; state: Shared | null; devices: number };
      const base = readJSON<Base>(BASE_KEY);
      const local: Shared = { rules: getAlerts().rules, portfolio: getPortfolio(), learning: getProgress() };

      let next = local;
      if (srv.state && !(base && base.version === srv.version)) {
        const m = merge(base?.state ?? null, local, srv.state);
        next = m.next;
        if (m.lost && m.lost.trades.length) {
          localStorage.setItem(BACKUP_KEY, JSON.stringify(m.lost));
          setInfo({ backupAt: new Date().toISOString() });
        }
      }
      if (!same(next.rules, local.rules)) saveAlerts({ ...getAlerts(), rules: next.rules });
      if (!same(next.portfolio, local.portfolio)) savePortfolio(next.portfolio);
      if (next.learning && !same(next.learning, local.learning)) replaceProgress(next.learning);

      if (srv.state && same(next, srv.state)) {
        localStorage.setItem(BASE_KEY, JSON.stringify({ version: srv.version, state: srv.state }));
        setInfo({ devices: srv.devices, syncedAt: new Date().toISOString() });
        return;
      }
      const put = await axios.put(
        '/api/account/state',
        { base_version: srv.version, state: next, lang },
        { headers: authHeaders(), validateStatus: s => s < 500 },
      );
      if (put.status === 200) {
        localStorage.setItem(BASE_KEY, JSON.stringify({ version: put.data.version, state: next }));
        setInfo({ devices: srv.devices, syncedAt: new Date().toISOString() });
        return;
      }
      if (put.status !== 409) return; // 400/413/429: keep local data, try on the next change
    }
  } catch {
    /* offline: the next change, focus or the timer will retry */
  } finally {
    busy = false;
    if (again) {
      again = false;
      void syncAccount(lang);
    }
  }
}

/** Sync on start, after local changes, when the tab comes back, and every minute. */
export function useAccountSync(lang: 'he' | 'en') {
  const alerts = useAlerts();
  const portfolio = usePortfolio();
  const progress = useProgress();
  const key = `${alerts.rules.length}|${JSON.stringify(alerts.rules.map(r => [r.id, r.threshold, r.enabled, r.rearm ?? 0, r.firedKeys.length]))}|${
    portfolio ? `${portfolio.trades.length}|${portfolio.cash}|${portfolio.snapshots.length}|${portfolio.commission.pct}|${portfolio.commission.minILS}` : '-'
  }|${JSON.stringify(progress.answers)}`;

  useEffect(() => {
    const t = window.setTimeout(() => syncAccount(lang), 1500);
    return () => window.clearTimeout(t);
  }, [key, lang]);

  useEffect(() => {
    const run = () => syncAccount(lang);
    const onVisible = () => document.visibilityState === 'visible' && run();
    const timer = window.setInterval(run, 60_000);
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener(SYNC_EVENT, run);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener(SYNC_EVENT, run);
    };
  }, [lang]);
}
