// Alerts: rules and the alerts they produced, kept in this browser.
// They are checked only while the site is open in a tab (see useAlertChecker).

import { useSyncExternalStore } from 'react';

export type RuleKind = 'price_above' | 'price_below' | 'daily_move' | 'earnings_soon' | 'portfolio_drawdown' | 'market_drop';
export type Market = 'us' | 'il';
type Text = { he: string; en: string };

export interface Rule {
  id: string;
  kind: RuleKind;
  symbol?: string;
  name?: string;
  currency?: string | null;
  market?: Market;
  /** Price for price rules, percent for moves and drawdowns, days for reports. */
  threshold: number;
  enabled: boolean;
  createdAt: string;
  /** Keys of events already alerted, so the same event never fires twice. */
  firedKeys: string[];
  /** Raised when a fired one-shot rule is switched back on, so the server re-arms it too. */
  rearm?: number;
}

export interface Fired {
  id: string;
  ruleId: string;
  at: string;
  symbol?: string;
  title: Text;
  body: Text;
  read: boolean;
  viaTelegram?: boolean;
}

export interface AlertsState {
  version: 1;
  rules: Rule[];
  inbox: Fired[];
  lastCheck: string | null;
}

const KEY = 'alpha-alerts';
const empty = (): AlertsState => ({ version: 1, rules: [], inbox: [], lastCheck: null });

let current: AlertsState | null = null;
const listeners = new Set<() => void>();

function read(): AlertsState {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (s?.version === 1 && Array.isArray(s.rules)) return s as AlertsState;
  } catch {
    /* ignore broken data */
  }
  return empty();
}

export function getAlerts(): AlertsState {
  if (current === null) current = read();
  return current;
}

export function saveAlerts(s: AlertsState) {
  current = s;
  localStorage.setItem(KEY, JSON.stringify(s));
  listeners.forEach(l => l());
}

export function useAlerts(): AlertsState {
  return useSyncExternalStore(
    l => {
      listeners.add(l);
      const onStorage = (e: StorageEvent) => {
        if (e.key === KEY) {
          current = read();
          l();
        }
      };
      window.addEventListener('storage', onStorage);
      return () => {
        listeners.delete(l);
        window.removeEventListener('storage', onStorage);
      };
    },
    getAlerts,
    getAlerts,
  );
}

const uid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

export function addRule(r: Omit<Rule, 'id' | 'createdAt' | 'firedKeys' | 'enabled'>): Rule {
  const s = getAlerts();
  const rule: Rule = { ...r, id: uid(), createdAt: new Date().toISOString(), firedKeys: [], enabled: true };
  saveAlerts({ ...s, rules: [...s.rules, rule] });
  return rule;
}

export function updateRule(id: string, patch: Partial<Rule>) {
  const s = getAlerts();
  saveAlerts({ ...s, rules: s.rules.map(r => (r.id === id ? { ...r, ...patch } : r)) });
}

export function removeRule(id: string) {
  const s = getAlerts();
  saveAlerts({ ...s, rules: s.rules.filter(r => r.id !== id) });
}

export function markAllRead() {
  const s = getAlerts();
  saveAlerts({ ...s, inbox: s.inbox.map(f => ({ ...f, read: true })) });
}

export function clearInbox() {
  saveAlerts({ ...getAlerts(), inbox: [] });
}

export function hasRule(kind: RuleKind, symbol?: string, market?: Market) {
  return getAlerts().rules.some(r => r.kind === kind && r.symbol === symbol && r.market === market);
}

/** Record fired events: add them to the inbox, remember their keys, switch off one-shot price rules. */
export function recordFired(events: { rule: Rule; key: string; title: Text; body: Text }[]): Fired[] {
  const s = getAlerts();
  const now = new Date().toISOString();
  const fired: Fired[] = events.map(e => ({ id: uid(), ruleId: e.rule.id, at: now, symbol: e.rule.symbol, title: e.title, body: e.body, read: false }));
  const byRule = new Map<string, string[]>();
  events.forEach(e => byRule.set(e.rule.id, [...(byRule.get(e.rule.id) ?? []), e.key]));
  const rules = s.rules.map(r => {
    const keys = byRule.get(r.id);
    if (!keys) return r;
    const oneShot = r.kind === 'price_above' || r.kind === 'price_below';
    return { ...r, firedKeys: [...r.firedKeys, ...keys].slice(-50), enabled: oneShot ? false : r.enabled };
  });
  saveAlerts({ ...s, rules, inbox: [...fired, ...s.inbox].slice(0, 100), lastCheck: now });
  return fired;
}

export function markChecked() {
  saveAlerts({ ...getAlerts(), lastCheck: new Date().toISOString() });
}

/** Alerts the server already sent to Telegram: add them to the inbox and to the rules' keys. */
export function mergeServerFired(list: { id: number; rule_id: string; key: string; at: string; symbol: string | null; title: Fired['title']; body: Fired['body'] }[]) {
  if (!list.length) return;
  const s = getAlerts();
  const known = new Set(s.inbox.map(f => f.id));
  const fresh = list.filter(f => !known.has(`tg-${f.id}`));
  const rules = s.rules.map(r => {
    const keys = list.filter(f => f.rule_id === r.id).map(f => f.key);
    if (!keys.length) return r;
    const firedKeys = [...new Set([...r.firedKeys, ...keys])].slice(-50);
    const oneShot = r.kind === 'price_above' || r.kind === 'price_below';
    const hitNow = keys.includes(`hit:${r.threshold}`);
    return { ...r, firedKeys, enabled: oneShot && hitNow ? false : r.enabled };
  });
  // An event the browser already alerted locally is not added a second time.
  const localKeys = new Set(s.rules.flatMap(r => r.firedKeys.map(k => `${r.id}|${k}`)));
  const inboxAdd: Fired[] = fresh
    .filter(f => !localKeys.has(`${f.rule_id}|${f.key}`))
    .map(f => ({ id: `tg-${f.id}`, ruleId: f.rule_id, at: f.at, symbol: f.symbol ?? undefined, title: f.title, body: f.body, read: false, viaTelegram: true }));
  saveAlerts({ ...s, rules, inbox: [...inboxAdd, ...s.inbox].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 100) });
}
