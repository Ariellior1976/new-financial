import { useCallback, useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { getPortfolio, value, type Prices } from '../portfolio/store';
import { evaluate, type CheckData } from './evaluate';
import { getAlerts, markChecked, recordFired, type Fired } from './store';

const INTERVAL_MS = 5 * 60 * 1000;

export function notificationsSupported() {
  return typeof window !== 'undefined' && 'Notification' in window;
}

/**
 * Checks the alert rules every 5 minutes while the page is open.
 * Returns the alerts fired by the latest check (for an in-page notice) and a manual "check now".
 */
export function useAlertChecker(lang: 'he' | 'en') {
  const [latest, setLatest] = useState<Fired[]>([]);
  const [checking, setChecking] = useState(false);
  const busy = useRef(false);
  const langRef = useRef(lang);
  useEffect(() => {
    langRef.current = lang;
  }, [lang]);

  const check = useCallback(async () => {
    const rules = getAlerts().rules.filter(r => r.enabled);
    if (busy.current || rules.length === 0) return;
    busy.current = true;
    setChecking(true);
    try {
      const portfolio = getPortfolio();
      const needPortfolio = rules.some(r => r.kind === 'portfolio_drawdown') && portfolio;
      const symbols = new Set(rules.filter(r => r.symbol && r.kind !== 'earnings_soon').map(r => r.symbol!));
      if (needPortfolio) Object.keys(portfolio!.holdings).forEach(s => symbols.add(s));
      const earningsSyms = rules.filter(r => r.kind === 'earnings_soon' && r.symbol).map(r => r.symbol!);

      const [q, e] = await Promise.all([
        axios.get('/api/quotes', { params: { symbols: [...symbols].join(',') } }),
        earningsSyms.length ? axios.get('/api/earnings', { params: { symbols: earningsSyms.join(',') } }) : Promise.resolve({ data: { earnings: {} } }),
      ]);
      const prices = q.data as Prices & { index_change?: CheckData['indexChange']; index_as_of?: CheckData['indexAsOf'] };
      if (!prices || typeof prices.quotes !== 'object') return;

      let pf: CheckData['portfolio'] = null;
      if (needPortfolio) {
        const v = value(portfolio!, prices);
        if (!v.missing.length) pf = { value: v.total, peak: Math.max(v.total, ...portfolio!.snapshots.map(s => s.value)) };
      }
      const data: CheckData = {
        quotes: prices.quotes,
        indexChange: prices.index_change ?? { us: null, il: null },
        indexAsOf: prices.index_as_of ?? { us: null, il: null },
        benchmarks: prices.benchmarks,
        earnings: (e.data?.earnings ?? {}) as Record<string, string | null>,
        portfolio: pf,
        today: new Date().toISOString().slice(0, 10),
      };
      const events = evaluate(getAlerts().rules, data);
      if (!events.length) {
        markChecked();
        return;
      }
      const fired = recordFired(events);
      setLatest(fired);
      if (notificationsSupported() && Notification.permission === 'granted') {
        for (const f of fired) {
          try {
            new Notification(f.title[langRef.current], { body: f.body[langRef.current], tag: f.id, lang: langRef.current });
          } catch {
            /* some browsers only allow notifications from a service worker */
          }
        }
      }
    } catch {
      // Network or Yahoo down: try again at the next interval.
    } finally {
      busy.current = false;
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    const first = window.setTimeout(check, 4000);
    const timer = window.setInterval(check, INTERVAL_MS);
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return;
      const last = getAlerts().lastCheck;
      if (!last || Date.now() - new Date(last).getTime() > INTERVAL_MS) check();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [check]);

  return { latest, dismissLatest: () => setLatest([]), check, checking };
}
