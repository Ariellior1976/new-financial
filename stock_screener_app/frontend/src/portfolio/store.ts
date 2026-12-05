// Virtual portfolio: practice money only, kept in this browser (localStorage).
//
// Alongside the real holdings we keep a "shadow" portfolio: every shekel spent on a
// security is also put, on paper, into that security's index (S&P 500 or TA-125) at the
// same moment, and sold in the same proportion. Comparing the two answers the question
// a beginner should always ask: did picking beat just buying the index?

import { useSyncExternalStore } from 'react';

export type Market = 'us' | 'il';

export interface Holding {
  symbol: string;
  name: string;
  currency: 'USD' | 'ILS';
  market: Market;
  /** Yahoo quote type (EQUITY, ETF...), when known. */
  kind?: string;
  qty: number;
  /** Total paid, fees included, in shekels at the exchange rate of each purchase. */
  costILS: number;
  /** Total paid in the trading currency, fees included (for the average price). */
  costNative: number;
  /** Index units bought on paper with the same shekels. */
  shadowUnits: number;
}

export interface Trade {
  id: string;
  at: string;
  side: 'buy' | 'sell';
  symbol: string;
  name: string;
  qty: number;
  price: number;
  currency: 'USD' | 'ILS';
  usdIls: number | null;
  feeILS: number;
  totalILS: number;
  /** Sells only: proceeds after fees minus the cost of the shares sold. */
  realizedILS?: number;
}

export interface Snapshot {
  date: string;
  value: number;
  shadow: number;
}

export interface Portfolio {
  version: 1;
  createdAt: string;
  startCash: number;
  cash: number;
  shadowCash: number;
  commission: { pct: number; minILS: number };
  holdings: Record<string, Holding>;
  trades: Trade[];
  snapshots: Snapshot[];
}

export interface Prices {
  quotes: Record<string, { price: number; currency: string | null; change_pct: number | null; as_of: string }>;
  usd_ils: number | null;
  index: Record<Market, number | null>;
  benchmarks: Record<Market, { symbol: string; he: string; en: string }>;
  source: string;
  fetched_at: string;
}

const KEY = 'alpha-virtual-portfolio';
export const START_CASH = 100_000;
/** An example online-broker fee. Users can change it to what their bank charges. */
export const DEFAULT_COMMISSION = { pct: 0.1, minILS: 5 };
export const CAPITAL_GAINS_TAX = 0.25;

export function newPortfolio(): Portfolio {
  return {
    version: 1,
    createdAt: new Date().toISOString(),
    startCash: START_CASH,
    cash: START_CASH,
    shadowCash: START_CASH,
    commission: { ...DEFAULT_COMMISSION },
    holdings: {},
    trades: [],
    snapshots: [{ date: new Date().toISOString().slice(0, 10), value: START_CASH, shadow: START_CASH }],
  };
}

// ---------------------------------------------------------------- store with subscribe

let current: Portfolio | null = null;
const listeners = new Set<() => void>();

function read(): Portfolio | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const p = JSON.parse(raw);
    return p?.version === 1 && typeof p.cash === 'number' ? (p as Portfolio) : null;
  } catch {
    return null;
  }
}

export function getPortfolio(): Portfolio | null {
  if (current === null) current = read();
  return current;
}

export function savePortfolio(p: Portfolio | null) {
  current = p;
  if (p) localStorage.setItem(KEY, JSON.stringify(p));
  else localStorage.removeItem(KEY);
  listeners.forEach(l => l());
}

function subscribe(l: () => void) {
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
}

export function usePortfolio(): Portfolio | null {
  return useSyncExternalStore(subscribe, getPortfolio, () => null);
}

// ---------------------------------------------------------------- money math

export const marketOf = (symbol: string): Market => (symbol.toUpperCase().endsWith('.TA') ? 'il' : 'us');

/** Price of one share in shekels. */
export function toILS(price: number, currency: string | null, usdIls: number | null): number | null {
  if (currency === 'ILS') return price;
  if (currency === 'USD') return usdIls ? price * usdIls : null;
  return null;
}

/** Index level in shekels, so US and Israeli shadow units can be added together. */
export function indexILS(market: Market, prices: Pick<Prices, 'index' | 'usd_ils'>): number | null {
  const lvl = prices.index[market];
  if (lvl === null || lvl === undefined) return null;
  if (market === 'il') return lvl;
  return prices.usd_ils ? lvl * prices.usd_ils : null;
}

export function feeFor(grossILS: number, c: Portfolio['commission']): number {
  if (grossILS <= 0) return 0;
  return Math.round(Math.max(c.minILS, (grossILS * c.pct) / 100) * 100) / 100;
}

export interface TradeQuote {
  price: number;
  currency: 'USD' | 'ILS';
  usdIls: number | null;
  indexILS: number;
}

export type TradeError = 'qty' | 'cash' | 'holding' | 'price';

export function previewBuy(p: Portfolio, qty: number, q: TradeQuote) {
  const unit = q.currency === 'USD' ? (q.usdIls ? q.price * q.usdIls : null) : q.price;
  if (unit === null) return { error: 'price' as TradeError };
  if (!Number.isInteger(qty) || qty < 1) return { error: 'qty' as TradeError };
  const gross = qty * unit;
  const fee = feeFor(gross, p.commission);
  const total = gross + fee;
  return { gross, fee, total, cashAfter: p.cash - total, error: total > p.cash + 1e-6 ? ('cash' as TradeError) : null };
}

export function previewSell(p: Portfolio, symbol: string, qty: number, q: TradeQuote) {
  const h = p.holdings[symbol];
  const unit = q.currency === 'USD' ? (q.usdIls ? q.price * q.usdIls : null) : q.price;
  if (unit === null) return { error: 'price' as TradeError };
  if (!Number.isInteger(qty) || qty < 1) return { error: 'qty' as TradeError };
  if (!h || qty > h.qty) return { error: 'holding' as TradeError };
  const gross = qty * unit;
  const fee = feeFor(gross, p.commission);
  const net = gross - fee;
  const costPart = (h.costILS * qty) / h.qty;
  return { gross, fee, net, realized: net - costPart, cashAfter: p.cash + net, error: null };
}

const uid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

export function buy(p: Portfolio, symbol: string, name: string, qty: number, q: TradeQuote, kind?: string): Portfolio {
  const pv = previewBuy(p, qty, q);
  if (pv.error || pv.total === undefined) throw new Error(pv.error ?? 'price');
  const fx = q.currency === 'USD' ? q.usdIls! : 1;
  const old = p.holdings[symbol];
  const h: Holding = old
    ? { ...old }
    : { symbol, name, currency: q.currency, market: marketOf(symbol), kind, qty: 0, costILS: 0, costNative: 0, shadowUnits: 0 };
  if (kind && !h.kind) h.kind = kind;
  h.qty += qty;
  h.costILS += pv.total;
  h.costNative += pv.total / fx;
  h.shadowUnits += pv.total / q.indexILS;
  return {
    ...p,
    cash: p.cash - pv.total,
    shadowCash: p.shadowCash - pv.total,
    holdings: { ...p.holdings, [symbol]: h },
    trades: [
      { id: uid(), at: new Date().toISOString(), side: 'buy', symbol, name, qty, price: q.price, currency: q.currency, usdIls: q.usdIls, feeILS: pv.fee, totalILS: pv.total },
      ...p.trades,
    ],
  };
}

export function sell(p: Portfolio, symbol: string, qty: number, q: TradeQuote): Portfolio {
  const pv = previewSell(p, symbol, qty, q);
  if (pv.error || pv.net === undefined) throw new Error(pv.error ?? 'price');
  const old = p.holdings[symbol];
  const frac = qty / old.qty;
  const shadowSold = old.shadowUnits * frac;
  const holdings = { ...p.holdings };
  if (qty === old.qty) delete holdings[symbol];
  else
    holdings[symbol] = {
      ...old,
      qty: old.qty - qty,
      costILS: old.costILS * (1 - frac),
      costNative: old.costNative * (1 - frac),
      shadowUnits: old.shadowUnits - shadowSold,
    };
  return {
    ...p,
    cash: p.cash + pv.net,
    shadowCash: p.shadowCash + shadowSold * q.indexILS,
    holdings,
    trades: [
      { id: uid(), at: new Date().toISOString(), side: 'sell', symbol, name: old.name, qty, price: q.price, currency: q.currency, usdIls: q.usdIls, feeILS: pv.fee, totalILS: pv.net, realizedILS: pv.realized },
      ...p.trades,
    ],
  };
}

// ---------------------------------------------------------------- valuation

export interface Row extends Holding {
  price: number | null;
  changePct: number | null;
  valueILS: number | null;
  plILS: number | null;
  plPct: number | null;
  weightPct: number | null;
  avgPrice: number;
}

export interface Valuation {
  rows: Row[];
  holdingsValue: number;
  total: number;
  shadowTotal: number | null;
  missing: string[];
  realizedILS: number;
  feesILS: number;
}

export function value(p: Portfolio, prices: Prices | null): Valuation {
  const missing: string[] = [];
  const rows: Row[] = Object.values(p.holdings).map(h => {
    const q = prices?.quotes[h.symbol];
    const unit = q ? toILS(q.price, q.currency, prices!.usd_ils) : null;
    if (unit === null) missing.push(h.symbol);
    const valueILS = unit === null ? null : unit * h.qty;
    return {
      ...h,
      price: q?.price ?? null,
      changePct: q?.change_pct ?? null,
      valueILS,
      plILS: valueILS === null ? null : valueILS - h.costILS,
      plPct: valueILS === null || !h.costILS ? null : ((valueILS - h.costILS) / h.costILS) * 100,
      weightPct: null,
      avgPrice: h.costNative / h.qty,
    };
  });
  // Missing quotes fall back to cost so the total stays roughly right; the UI says so.
  const holdingsValue = rows.reduce((a, r) => a + (r.valueILS ?? r.costILS), 0);
  const total = p.cash + holdingsValue;
  rows.forEach(r => (r.weightPct = total ? ((r.valueILS ?? r.costILS) / total) * 100 : null));
  rows.sort((a, b) => (b.valueILS ?? b.costILS) - (a.valueILS ?? a.costILS));

  let shadowTotal: number | null = p.shadowCash;
  if (prices) {
    for (const h of Object.values(p.holdings)) {
      const lvl = indexILS(h.market, prices);
      if (lvl === null) {
        shadowTotal = null;
        break;
      }
      shadowTotal += h.shadowUnits * lvl;
    }
  } else if (Object.keys(p.holdings).length) shadowTotal = null;

  return {
    rows,
    holdingsValue,
    total,
    shadowTotal,
    missing,
    realizedILS: p.trades.reduce((a, t) => a + (t.realizedILS ?? 0), 0),
    feesILS: p.trades.reduce((a, t) => a + t.feeILS, 0),
  };
}

/** One point per day for the history chart. */
export function withSnapshot(p: Portfolio, v: Valuation): Portfolio {
  if (v.shadowTotal === null || v.missing.length) return p;
  const date = new Date().toISOString().slice(0, 10);
  const snap = { date, value: Math.round(v.total), shadow: Math.round(v.shadowTotal) };
  const last = p.snapshots[p.snapshots.length - 1];
  if (last && last.date === date && last.value === snap.value && last.shadow === snap.shadow) return p;
  const snapshots = last?.date === date ? [...p.snapshots.slice(0, -1), snap] : [...p.snapshots, snap];
  return { ...p, snapshots: snapshots.slice(-400) };
}

export const ils = (v: number, lang: 'he' | 'en', digits = 0) =>
  v.toLocaleString(lang === 'he' ? 'he-IL' : 'en-US', { style: 'currency', currency: 'ILS', maximumFractionDigits: digits, minimumFractionDigits: digits });
