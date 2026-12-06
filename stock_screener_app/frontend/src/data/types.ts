// Shapes returned by the backend. Every list endpoint carries its source and fetch time.

export type Lang = 'he' | 'en';

export interface Sourced {
  source: string;
  fetched_at: string;
}

export interface Benchmark {
  symbol: string;
  he: string;
  en: string;
}

export type TrendCode = 'uptrend_volume' | 'uptrend_strong' | 'uptrend_weak' | 'no_uptrend' | 'insufficient';

export interface ScreenerItem {
  Ticker: string;
  Name: string;
  Price: number;
  Currency: string | null;
  As_Of: string;
  Return_6M: number | null;
  Benchmark: Benchmark;
  Benchmark_Return_6M: number | null;
  Relative_6M: number | null;
  EPS_Growth_Qtr: number | null;
  ROE: number | null;
  FCF_Growth: number | null;
  Volume_Ratio: number | null;
  Stage2: boolean | null;
  Trend_Code: TrendCode;
  Alert: string;
  AI_Summary: string | null;
  Simple_Explanation: string | null;
}

export interface ScreenerResponse extends Sourced {
  items: ScreenerItem[];
  ai_available: boolean;
}

export interface OverviewItem {
  symbol: string;
  id: string;
  he: string;
  en: string;
  kind: 'index' | 'vix' | 'fx';
  last: number;
  change_pct: number | null;
  as_of: string;
  return_6m_pct: number | null;
  above_ma200: boolean | null;
  level?: 'calm' | 'elevated' | 'stressed';
}

export interface SectorPerf {
  symbol: string;
  he: string;
  en: string;
  change_pct: number | null;
  as_of: string;
}

export interface MarketOverview extends Sourced {
  items: OverviewItem[];
  sectors: SectorPerf[];
}

export interface WatchItem {
  Ticker: string;
  Name: string;
  Price: number;
  Currency: string;
  Change_1M: number;
  As_Of: string;
  Reason: string;
}

export interface WatchlistResponse extends Sourced {
  items: WatchItem[];
}

export interface CompanyProfile {
  Ticker: string;
  Name?: string;
  Sector?: string;
  WhatItDoes?: string;
  Strengths?: string;
  Risks?: string;
  unavailable?: boolean;
}

export interface PricePoint {
  date: string;
  price: number;
  index?: number;
}

export interface PriceHistory extends Sourced {
  ticker: string;
  currency: string | null;
  points: PricePoint[];
  start: string;
  benchmark: Benchmark;
  stock_return_pct: number | null;
  benchmark_return_pct: number | null;
  benchmark_start: string | null;
  unavailable?: boolean;
}

// Runtime guards: the dev server returns index.html for unknown /api routes,
// so never trust the shape of a response.
export const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
export const hasItems = <T,>(v: unknown): v is { items: T[] } & Sourced => isObj(v) && Array.isArray(v.items);

export interface Highlight {
  kind: 'perf' | 'risk' | 'calm' | 'info';
  he: string;
  en: string;
}

export interface SecurityCardData extends Sourced {
  ticker: string;
  name: string;
  type: 'EQUITY' | 'ETF' | 'MUTUALFUND' | 'INDEX';
  exchange: 'US' | 'TASE';
  currency: string | null;
  price: number | null;
  change_pct: number | null;
  range_52w: { low: number; high: number; position_pct: number | null } | null;
  sector: string | null;
  industry: string | null;
  market_cap: number | null;
  about_en: string | null;
  /** False when Yahoo refused the details call: description, sector and financials are unknown, not empty. */
  details_available?: boolean;
  /** Set when sector, market cap and company numbers were filled from SEC filings. */
  details_source?: string;
  /** End of the annual report period the company numbers come from (SEC fallback only). */
  financials_period_end?: string;
  /** True when next_earnings is our estimate from last year's filings, not an announced date. */
  next_earnings_estimated?: boolean;
  benchmark: Benchmark;
  performance: Record<'1y' | '3y' | '5y' | '1y_index' | '3y_index' | '5y_index', number | null>;
  risk: {
    vol_pct: number | null;
    vol_index_pct: number | null;
    vol_ratio: number | null;
    max_drawdown_pct: number | null;
    max_drawdown_date: string | null;
    history_start: string | null;
  };
  history: PricePoint[];
  next_earnings: string | null;
  financials?: {
    pe: number | null;
    profit_margin_pct: number | null;
    revenue_growth_pct: number | null;
    debt_to_equity: number | null;
    cash_exceeds_debt: boolean | null;
    dividend_yield_pct: number | null;
    payout_ratio_pct: number | null;
  };
  fund?: {
    expense_ratio_pct: number | null;
    total_assets: number | null;
    category: string | null;
    family: string | null;
    dividend_yield_pct: number | null;
    top_holdings: { symbol: string; name: string; weight_pct: number }[];
  };
  highlights: Highlight[];
}

export interface SearchHit {
  symbol: string;
  name: string;
  type: string;
  exchange: 'US' | 'TASE';
}
