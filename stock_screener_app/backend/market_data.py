"""Real market data from Yahoo Finance (via yfinance), with nothing invented.

Every response carries `source` and `as_of` so the UI can say where a number
came from and how fresh it is. When Yahoo does not answer, functions return
empty results or None; they never fall back to made-up numbers.
"""
from __future__ import annotations

import re
from datetime import datetime, timedelta, timezone

import pandas as pd
import yfinance as yf

from backend.cache import cached

SOURCE = "Yahoo Finance"
DELAY_NOTE_HE = "ייתכן עיכוב של עד 20 דקות"
DELAY_NOTE_EN = "May be delayed up to 20 minutes"

TICKER_RE = re.compile(r"^[A-Za-z0-9^=][A-Za-z0-9.\-^=]{0,14}$")

OVERVIEW = [
    {"symbol": "^GSPC", "id": "sp500", "he": "S&P 500", "en": "S&P 500", "kind": "index"},
    {"symbol": "^NDX", "id": "nasdaq", "he": "נאסד״ק 100", "en": "Nasdaq 100", "kind": "index"},
    {"symbol": "TA35.TA", "id": "ta35", "he": "ת״א 35", "en": "TA-35", "kind": "index"},
    {"symbol": "^TA125.TA", "id": "ta125", "he": "ת״א 125", "en": "TA-125", "kind": "index"},
    {"symbol": "^VIX", "id": "vix", "he": "VIX (מדד הפחד)", "en": "VIX (fear index)", "kind": "vix"},
    {"symbol": "ILS=X", "id": "usdils", "he": "דולר/שקל", "en": "USD/ILS", "kind": "fx"},
]

# US sector ETFs: a real, free proxy for "how did each sector do today".
SECTORS = [
    {"symbol": "XLK", "he": "טכנולוגיה", "en": "Technology"},
    {"symbol": "XLV", "he": "בריאות", "en": "Healthcare"},
    {"symbol": "ITA", "he": "ביטחון וחלל", "en": "Aerospace & Defense"},
    {"symbol": "XLE", "he": "אנרגיה", "en": "Energy"},
    {"symbol": "XLF", "he": "פיננסים", "en": "Financials"},
]

BENCHMARKS = {
    "us": {"symbol": "^GSPC", "he": "S&P 500", "en": "S&P 500"},
    "il": {"symbol": "^TA125.TA", "he": "ת״א 125", "en": "TA-125"},
}

SIX_MONTHS = 126  # trading days


def valid_ticker(ticker: str) -> bool:
    return bool(TICKER_RE.match(ticker or ""))


def benchmark_for(ticker: str) -> dict:
    return BENCHMARKS["il"] if ticker.upper().endswith(".TA") else BENCHMARKS["us"]


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def price_scale(currency: str | None) -> tuple[float, str | None]:
    """Tel Aviv prices come in agorot (ILA). Convert to shekels."""
    if currency == "ILA":
        return 0.01, "ILS"
    return 1.0, currency


def _closes(symbols: list[str], period: str = "1y") -> dict[str, pd.Series]:
    """Daily closes for several symbols in one request."""
    if not symbols:
        return {}
    try:
        df = yf.download(symbols, period=period, interval="1d", group_by="ticker",
                         auto_adjust=True, progress=False, threads=True)
    except Exception as e:  # network or Yahoo format change
        print(f"[market_data] download failed for {symbols}: {e}")
        return {}
    out: dict[str, pd.Series] = {}
    for s in symbols:
        try:
            col = df[s]["Close"] if isinstance(df.columns, pd.MultiIndex) else df["Close"]
            col = col.dropna()
            if len(col) >= 2:
                out[s] = col
        except KeyError:
            continue
    return out


def _stats(series: pd.Series) -> dict:
    last = float(series.iloc[-1])
    prev = float(series.iloc[-2])
    stats = {
        "last": last,
        "change_pct": (last - prev) / prev * 100 if prev else None,
        "as_of": series.index[-1].strftime("%Y-%m-%d"),
        "return_6m_pct": None,
        "above_ma200": None,
    }
    if len(series) > SIX_MONTHS:
        base = float(series.iloc[-SIX_MONTHS - 1])
        stats["return_6m_pct"] = (last - base) / base * 100 if base else None
    if len(series) >= 200:
        stats["above_ma200"] = bool(last > float(series.rolling(200).mean().iloc[-1]))
    return stats


def vix_level(value: float) -> str:
    if value < 20:
        return "calm"
    if value < 30:
        return "elevated"
    return "stressed"


def get_market_overview() -> dict:
    def _fetch():
        symbols = [x["symbol"] for x in OVERVIEW] + [x["symbol"] for x in SECTORS]
        closes = _closes(symbols)
        items = []
        for meta in OVERVIEW:
            s = closes.get(meta["symbol"])
            if s is None:
                continue
            item = {**meta, **_stats(s)}
            if meta["kind"] == "vix":
                item["level"] = vix_level(item["last"])
            items.append(item)
        sectors = []
        for meta in SECTORS:
            s = closes.get(meta["symbol"])
            if s is not None:
                st = _stats(s)
                sectors.append({**meta, "change_pct": st["change_pct"], "as_of": st["as_of"]})
        return {"items": items, "sectors": sectors, "source": SOURCE, "fetched_at": now_iso()}

    return cached("market_overview", _fetch, ttl=timedelta(minutes=15), ok=lambda d: bool(d["items"]))


def benchmark_return_6m(ticker: str) -> tuple[dict, float | None]:
    bench = benchmark_for(ticker)
    overview = get_market_overview()
    for item in overview["items"]:
        if item["symbol"] == bench["symbol"]:
            return bench, item.get("return_6m_pct")
    return bench, None


def daily_changes(symbols: list[str]) -> dict[str, dict]:
    """Last close and daily % change for many symbols, one request."""
    def _fetch():
        closes = _closes(symbols, period="1mo")
        return {s: _stats(series) for s, series in closes.items()}

    key = "daily:" + ",".join(sorted(symbols))
    return cached(key, _fetch, ttl=timedelta(minutes=15))


def get_price_history(ticker: str) -> dict | None:
    """Monthly closes for up to 10 years, with the matching benchmark rescaled
    to start at the same value, so both lines show 'the same money invested'."""
    ticker = ticker.upper()
    if not valid_ticker(ticker):
        return None

    def _fetch():
        try:
            t = yf.Ticker(ticker)
            hist = t.history(period="10y", interval="1mo", auto_adjust=True)
            currency = (t.history_metadata or {}).get("currency")
        except Exception as e:
            print(f"[market_data] history failed for {ticker}: {e}")
            return None
        closes = hist["Close"].dropna() if not hist.empty else pd.Series(dtype=float)
        if len(closes) < 2:
            return None
        scale, currency = price_scale(currency)
        bench = benchmark_for(ticker)
        try:
            bh = yf.Ticker(bench["symbol"]).history(period="10y", interval="1mo", auto_adjust=True)["Close"].dropna()
        except Exception:
            bh = pd.Series(dtype=float)

        stock = {d.strftime("%Y-%m"): float(v) * scale for d, v in closes.items()}
        bench_by_month = {d.strftime("%Y-%m"): float(v) for d, v in bh.items()}
        months = list(stock.keys())
        first_common = next((m for m in months if m in bench_by_month), None)

        points = []
        for m in months:
            p = {"date": m, "price": round(stock[m], 2)}
            if first_common and m >= first_common and m in bench_by_month:
                p["index"] = round(bench_by_month[m] / bench_by_month[first_common] * stock[first_common], 2)
            points.append(p)

        def total(a, b):
            return (b - a) / a * 100 if a else None

        stock_ret = total(points[0]["price"], points[-1]["price"])
        with_index = [p for p in points if "index" in p]
        bench_ret = total(with_index[0]["index"], with_index[-1]["index"]) if len(with_index) >= 2 else None
        return {
            "ticker": ticker,
            "currency": currency,
            "points": points,
            "start": points[0]["date"],
            "benchmark": bench,
            "stock_return_pct": stock_ret,
            "benchmark_return_pct": bench_ret,
            "benchmark_start": with_index[0]["date"] if with_index else None,
            "source": SOURCE,
            "fetched_at": now_iso(),
        }

    return cached(f"history:{ticker}", _fetch, ttl=timedelta(hours=6), ok=lambda d: d is not None)


# ---------------------------------------------------------------- quotes for the virtual portfolio
FX_SYMBOL = "ILS=X"  # shekels per dollar
TASE_INDICES = {"TA35.TA", "TA90.TA", "^TA125.TA", "TA125.TA"}


def quote_currency(symbol: str) -> tuple[float, str | None]:
    """Scale and currency without a slow per-symbol info call.
    Tel Aviv securities trade in agorot; everything else we allow is a US listing in dollars."""
    if symbol.startswith("^") or symbol in TASE_INDICES or symbol == FX_SYMBOL:
        return 1.0, None
    if symbol.endswith(".TA"):
        return 0.01, "ILS"
    return 1.0, "USD"


def get_quotes(symbols: list[str]) -> dict:
    """Latest price for each symbol plus USD/ILS and both benchmark indices, in one request."""
    wanted = sorted({s.upper() for s in symbols if valid_ticker(s)})[:40]
    extra = [FX_SYMBOL, BENCHMARKS["us"]["symbol"], BENCHMARKS["il"]["symbol"]]

    def _fetch():
        closes = _closes(wanted + [s for s in extra if s not in wanted], period="5d")
        quotes = {}
        for s in wanted:
            series = closes.get(s)
            if series is None:
                continue
            st = _stats(series)
            scale, currency = quote_currency(s)
            quotes[s] = {"price": round(st["last"] * scale, 4), "currency": currency,
                         "change_pct": st["change_pct"], "as_of": st["as_of"]}
        idx = {k: (float(closes[b["symbol"]].iloc[-1]) if b["symbol"] in closes else None) for k, b in BENCHMARKS.items()}
        idx_stats = {k: (_stats(closes[b["symbol"]]) if b["symbol"] in closes else None) for k, b in BENCHMARKS.items()}
        fx = float(closes[FX_SYMBOL].iloc[-1]) if FX_SYMBOL in closes else None
        return {"quotes": quotes, "usd_ils": fx, "index": idx, "benchmarks": BENCHMARKS,
                "index_change": {k: (v["change_pct"] if v else None) for k, v in idx_stats.items()},
                "index_as_of": {k: (v["as_of"] if v else None) for k, v in idx_stats.items()},
                "source": SOURCE, "fetched_at": now_iso()}

    return cached("quotes:" + ",".join(wanted), _fetch, ttl=timedelta(minutes=5),
                  ok=lambda d: d["usd_ils"] is not None and all(v is not None for v in d["index"].values()))
