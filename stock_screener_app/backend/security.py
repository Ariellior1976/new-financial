"""Security card: everything a beginner needs about one stock or fund, from Yahoo Finance.

Yahoo quirks handled here:
- Tel Aviv prices are in agorot (ILA); converted to shekels.
- dividendYield, debtToEquity and netExpenseRatio are already percentages.
- For dual-reporting companies (e.g. Elbit) debt/cash are in the reporting currency while the
  price is in agorot, so absolute debt/cash amounts are never shown, only compared to each other.
- Forward P/E and beta are unreliable for foreign-currency reporters; we use trailing P/E and
  compute volatility ourselves from prices.
"""
from __future__ import annotations

import math
import re
from datetime import date, timedelta

import yfinance as yf

from backend import market_data as md
from backend import sec_data
from backend.cache import cached

ALLOWED_EXCHANGES = {"NMS", "NYQ", "NGM", "NCM", "ASE", "PCX", "BTS", "NAS", "TLV"}
ALLOWED_TYPES = {"EQUITY", "ETF", "MUTUALFUND", "INDEX"}


def _num(v):
    try:
        f = float(v)
        return None if math.isnan(f) or math.isinf(f) else f
    except (TypeError, ValueError):
        return None


# Yahoo search only knows English names. Common Tel Aviv names in Hebrew, checked against Yahoo symbols.
HEBREW_NAMES = {
    "טבע": "TEVA.TA", "אלביט מערכות": "ESLT.TA", "נייס": "NICE.TA", "לאומי": "LUMI.TA", "הפועלים": "POLI.TA",
    "דיסקונט": "DSCT.TA", "מזרחי טפחות": "MZTF.TA", "הבינלאומי": "FIBI.TA", "אנלייט": "ENLT.TA", "אורמת": "ORA.TA",
    "בזק": "BEZQ.TA", "כיל": "ICL.TA", "טאואר": "TSEM.TA", "שטראוס": "STRS.TA", "עזריאלי": "AZRG.TA",
    "הפניקס": "PHOE.TA", "הראל": "HARL.TA", "נובה": "NVMI.TA", "קמטק": "CAMT.TA", "ביג": "BIG.TA",
    "שופרסל": "SAE.TA", "דלק קבוצה": "DLEKG.TA", "נקסט ויז'ן": "NXSN.TA", "אל על": "ELAL.TA", "מליסרון": "MLSR.TA",
    "אמות": "AMOT.TA", "ישראכרט": "ISCD.TA", "כלל ביטוח": "CLIS.TA", "מגדל": "MGDL.TA",
}


def _hebrew_matches(q: str) -> list[dict]:
    words = [w.lstrip("ה") for w in q.split()]
    out = []
    for name, sym in HEBREW_NAMES.items():
        base = name.lstrip("ה")
        if all(any(part.startswith(w) for part in base.split()) for w in words if w):
            out.append({"symbol": sym, "name": name, "type": "EQUITY", "exchange": "TASE"})
    return out[:8]


def search(query: str) -> list[dict]:
    q = (query or "").strip()[:40]
    if len(q) < 2:
        return []
    if re.search(r"[\u0590-\u05FF]", q):
        return _hebrew_matches(q)

    def _fetch():
        try:
            quotes = yf.Search(q, max_results=15, news_count=0).quotes
        except Exception as e:
            print(f"[security] search failed for {q!r}: {e}")
            return []
        out = []
        for x in quotes:
            sym = x.get("symbol")
            if not sym or x.get("exchange") not in ALLOWED_EXCHANGES or x.get("quoteType") not in ALLOWED_TYPES:
                continue
            out.append({
                "symbol": sym,
                "name": x.get("shortname") or x.get("longname") or sym,
                "type": x.get("quoteType"),
                "exchange": "TASE" if x.get("exchange") == "TLV" else "US",
            })
        return out[:8]

    return cached(f"search:{q.lower()}", _fetch, ttl=timedelta(hours=1))


def _returns(points: list[dict], key: str, years: int):
    months = 12 * years
    series = [p for p in points if key in p]
    if len(series) <= months:
        return None
    a, b = series[-months - 1][key], series[-1][key]
    return (b - a) / a * 100 if a else None


def _annual_vol(points: list[dict], key: str, months: int = 36):
    series = [p[key] for p in points if key in p][-(months + 1):]
    if len(series) < 13:
        return None
    rets = [series[i] / series[i - 1] - 1 for i in range(1, len(series)) if series[i - 1]]
    if len(rets) < 12:
        return None
    mean = sum(rets) / len(rets)
    var = sum((r - mean) ** 2 for r in rets) / (len(rets) - 1)
    return math.sqrt(var) * math.sqrt(12) * 100


def _max_drawdown(points: list[dict], key: str):
    peak, worst, worst_date = None, 0.0, None
    for p in points:
        v = p.get(key)
        if v is None:
            continue
        peak = v if peak is None or v > peak else peak
        dd = (v - peak) / peak * 100 if peak else 0
        if dd < worst:
            worst, worst_date = dd, p["date"]
    return (worst, worst_date) if worst_date else (None, None)


_ABBREV = re.compile(r"\b(Inc|Corp|Co|Ltd|Ltda|Plc|S\.A|N\.V|L\.P|U\.S|No|St|Mr|Dr|Jr|vs|etc)\.$", re.IGNORECASE)


def _first_sentence(text: str | None) -> str | None:
    """First real sentence of Yahoo's English summary ("Apple Inc. designs..." must not stop at "Inc.")."""
    if not text:
        return None
    for m in re.finditer(r"\.\s", text):
        head = text[: m.start() + 1]
        if len(head) >= 40 and not _ABBREV.search(head):
            return head if len(head) <= 450 else head[:450].rsplit(" ", 1)[0] + "..."
    return text if len(text) <= 450 else text[:450].rsplit(" ", 1)[0] + "..."


def _next_earnings(t) -> str | None:
    try:
        cal = t.calendar or {}
        dates = cal.get("Earnings Date") or []
        future = sorted(d for d in dates if isinstance(d, date) and d >= date.today())
        return future[0].isoformat() if future else None
    except Exception:
        return None


def _top_holdings(t) -> list[dict]:
    try:
        df = t.funds_data.top_holdings
        return [
            {"symbol": sym, "name": row.get("Name") or sym, "weight_pct": round(float(row.get("Holding Percent", 0)) * 100, 2)}
            for sym, row in df.head(10).iterrows()
        ]
    except Exception:
        return []


def _highlights(card: dict) -> list[dict]:
    """Plain facts in both languages, computed by rules (no AI)."""
    h = []
    perf, risk, fin, fund = card["performance"], card["risk"], card.get("financials") or {}, card.get("fund") or {}
    bench_he, bench_en = card["benchmark"]["he"], card["benchmark"]["en"]

    for yrs in (5, 3, 1):
        s, b = perf.get(f"{yrs}y"), perf.get(f"{yrs}y_index")
        if s is not None and b is not None:
            h.append({
                "kind": "perf",
                "he": f"ב-{yrs if yrs > 1 else ''}{' שנים' if yrs > 1 else 'שנה'} האחרונות: {'עלייה' if s >= 0 else 'ירידה'} של {abs(s):.0f}%, לעומת {'עלייה' if b >= 0 else 'ירידה'} של {abs(b):.0f}% במדד {bench_he}.".replace('ב-שנה האחרונות', 'בשנה האחרונה'),
                "en": f"Last {yrs} year{'s' if yrs > 1 else ''}: {s:+.0f}%, versus {b:+.0f}% for the {bench_en}.",
            })
            break

    ratio = risk.get("vol_ratio")
    if ratio is not None:
        if ratio >= 1.5:
            h.append({"kind": "risk", "he": f"תנודתית בערך פי {ratio:.1f} מהמדד: גם העליות וגם הירידות חדות יותר.",
                      "en": f"About {ratio:.1f}x as volatile as the index: both rises and falls are sharper."})
        elif ratio <= 0.8:
            h.append({"kind": "calm", "he": "תנודתית פחות מהמדד.", "en": "Less volatile than the index."})

    dd = risk.get("max_drawdown_pct")
    if dd is not None and dd <= -30:
        h.append({"kind": "risk", "he": f"בתקופה שבגרף היא ירדה בשלב מסוים ב-{abs(dd):.0f}% מהשיא.",
                  "en": f"At one point in the charted period it fell {abs(dd):.0f}% from its peak."})

    if card["type"] == "EQUITY":
        if fin.get("pe") is None and (fin.get("profit_margin_pct") or 0) < 0:
            h.append({"kind": "risk", "he": "החברה הפסידה כסף בשנה האחרונה, ולכן אין לה מכפיל רווח.",
                      "en": "The company lost money over the last year, so it has no P/E."})
        if fin.get("cash_exceeds_debt") is True:
            h.append({"kind": "calm", "he": "יש לחברה יותר מזומנים מחובות.", "en": "The company holds more cash than debt."})
        elif (fin.get("debt_to_equity") or 0) >= 1.5:
            h.append({"kind": "risk", "he": f"החוב גבוה: פי {fin['debt_to_equity']:.1f} מההון העצמי.",
                      "en": f"Debt is high: {fin['debt_to_equity']:.1f}x equity."})
        dy = fin.get("dividend_yield_pct")
        if dy is None:
            pass  # unknown: say nothing rather than "no dividend"
        elif dy:
            h.append({"kind": "info", "he": f"מחלקת דיבידנד של כ-{dy:.1f}% מהמחיר בשנה.", "en": f"Pays a dividend of about {dy:.1f}% of the price a year."})
        else:
            h.append({"kind": "info", "he": "לא מחלקת דיבידנד כרגע.", "en": "Pays no dividend at present."})

    if fund.get("expense_ratio_pct") is not None:
        er = fund["expense_ratio_pct"]
        h.append({"kind": "info", "he": f"דמי ניהול: {er:.2f}% בשנה, כלומר כ-{er * 100:.0f} בשנה על כל 10,000 שמושקעים.",
                  "en": f"Fees: {er:.2f}% a year, about {er * 100:.0f} per 10,000 invested."})

    ne = card.get("next_earnings")
    if ne:
        days = (date.fromisoformat(ne) - date.today()).days
        if 0 <= days <= 30:
            h.append({"kind": "info", "he": f"דוח רבעוני צפוי בעוד {days} ימים. סביב דוחות המחיר נוטה לזוז חזק.",
                      "en": f"Quarterly results expected in {days} days. Prices often move sharply around results."})
    return h


def _chart_info(t) -> dict:
    """Basic quote fields from Yahoo's chart data, in the same keys as Ticker.info.

    From some cloud hosts (Render among them) Yahoo refuses the quoteSummary call behind
    Ticker.info ("401 Unauthorized", "Invalid Crumb") while the chart call still works.
    This keeps name, price, daily change and the 52-week range on the card in that case."""
    try:
        hist = t.history(period="5d", interval="1d", auto_adjust=False)
        m = t.history_metadata or {}
    except Exception:
        return {}
    closes = hist["Close"].dropna() if not hist.empty else []
    out = {
        "currency": m.get("currency"),
        "regularMarketPrice": m.get("regularMarketPrice"),
        "fiftyTwoWeekHigh": m.get("fiftyTwoWeekHigh"),
        "fiftyTwoWeekLow": m.get("fiftyTwoWeekLow"),
        "longName": m.get("longName"),
        "shortName": m.get("shortName"),
        "quoteType": m.get("instrumentType"),
        "exchange": m.get("exchangeName"),
    }
    if len(closes) >= 2 and float(closes.iloc[-2]):
        out["regularMarketChangePercent"] = (float(closes.iloc[-1]) / float(closes.iloc[-2]) - 1) * 100
    return {k: v for k, v in out.items() if v is not None}


def get_security(ticker: str) -> dict | None:
    ticker = (ticker or "").upper().strip()
    if not md.valid_ticker(ticker):
        return None

    def _fetch():
        t = yf.Ticker(ticker)
        try:
            info = t.info or {}
        except Exception as e:
            print(f"[security] info failed for {ticker}: {e}")
            info = {}
        # Whether Yahoo answered the details call. When it refuses (as it does from some hosts),
        # missing fields mean "unknown", never "zero" or "none".
        details_ok = bool(info.get("quoteType") or info.get("marketCap") or info.get("longBusinessSummary"))
        if not info.get("regularMarketPrice"):
            info = {**_chart_info(t), **{k: v for k, v in info.items() if v is not None}}
        history = md.get_price_history(ticker)
        if not history and not info.get("regularMarketPrice"):
            return None

        qtype = info.get("quoteType") or "EQUITY"
        scale, currency = md.price_scale(info.get("currency"))
        price = _num(info.get("regularMarketPrice"))
        low, high = _num(info.get("fiftyTwoWeekLow")), _num(info.get("fiftyTwoWeekHigh"))
        points = history["points"] if history else []

        vol, vol_idx = _annual_vol(points, "price"), _annual_vol(points, "index")
        dd, dd_date = _max_drawdown(points, "price")
        card = {
            "ticker": ticker,
            "name": info.get("longName") or info.get("shortName") or ticker,
            "type": qtype,
            "exchange": "TASE" if info.get("exchange") == "TLV" or ticker.endswith(".TA") else "US",
            "currency": currency,
            "price": None if price is None else round(price * scale, 2),
            "change_pct": _num(info.get("regularMarketChangePercent")),
            "range_52w": None if low is None or high is None else {
                "low": round(low * scale, 2), "high": round(high * scale, 2),
                "position_pct": round((price - low) / (high - low) * 100) if price is not None and high > low else None,
            },
            "sector": info.get("sector"),
            "industry": info.get("industry"),
            "market_cap": _num(info.get("marketCap")),
            "about_en": _first_sentence(info.get("longBusinessSummary")),
            "details_available": details_ok,
            "benchmark": md.benchmark_for(ticker),
            "performance": {
                **{f"{y}y": _returns(points, "price", y) for y in (1, 3, 5)},
                **{f"{y}y_index": _returns(points, "index", y) for y in (1, 3, 5)},
            },
            "risk": {
                "vol_pct": vol,
                "vol_index_pct": vol_idx,
                "vol_ratio": vol / vol_idx if vol and vol_idx else None,
                "max_drawdown_pct": dd,
                "max_drawdown_date": dd_date,
                "history_start": history["start"] if history else None,
            },
            "history": points,
            "next_earnings": _next_earnings(t) if qtype == "EQUITY" else None,
            "source": md.SOURCE,
            "fetched_at": md.now_iso(),
        }

        if qtype == "EQUITY":
            debt, cash = _num(info.get("totalDebt")), _num(info.get("totalCash"))
            de = _num(info.get("debtToEquity"))
            pe = _num(info.get("trailingPE"))
            card["financials"] = {
                "pe": round(pe, 1) if pe and pe > 0 else None,
                "profit_margin_pct": None if info.get("profitMargins") is None else round(_num(info["profitMargins"]) * 100, 1),
                "revenue_growth_pct": None if info.get("revenueGrowth") is None else round(_num(info["revenueGrowth"]) * 100, 1),
                "debt_to_equity": None if de is None else round(de / 100, 2),
                "cash_exceeds_debt": None if debt is None or cash is None else cash > debt,
                "dividend_yield_pct": (_num(info.get("dividendYield")) or 0.0) if details_ok else None,
                "payout_ratio_pct": None if info.get("payoutRatio") is None else round(_num(info["payoutRatio"]) * 100),
            }
        elif qtype in ("ETF", "MUTUALFUND"):
            er = _num(info.get("netExpenseRatio")) or _num(info.get("annualReportExpenseRatio"))
            card["fund"] = {
                "expense_ratio_pct": er,
                "total_assets": _num(info.get("totalAssets")),
                "category": info.get("category"),
                "family": info.get("fundFamily"),
                "dividend_yield_pct": (_num(info.get("dividendYield")) or 0.0) if details_ok else None,
                "top_holdings": _top_holdings(t),
            }

        if qtype == "EQUITY" and not details_ok and card["exchange"] == "US":
            _fill_from_sec(card, ticker, price)

        card["highlights"] = _highlights(card)
        return card

    return cached(f"security:{ticker}", _fetch, ok=lambda d: d is not None)


def _fill_from_sec(card: dict, ticker: str, price: float | None) -> None:
    """When Yahoo will not give the details, take what SEC filings have. Only empty fields are filled."""
    try:
        sec = sec_data.details(ticker, price)
    except Exception as e:
        print(f"[security] SEC failed for {ticker}: {e}")
        sec = None
    if not sec:
        return
    for key in ("sector", "industry", "market_cap"):
        if card.get(key) is None and sec.get(key) is not None:
            card[key] = sec[key]
    fin = card.setdefault("financials", {})
    filled = False
    for key in ("pe", "profit_margin_pct", "revenue_growth_pct", "debt_to_equity", "cash_exceeds_debt", "dividend_yield_pct"):
        if fin.get(key) is None and sec.get(key) is not None:
            fin[key] = sec[key]
            filled = True
    if card.get("next_earnings") is None and sec.get("next_report_estimate"):
        card["next_earnings"] = sec["next_report_estimate"]
        card["next_earnings_estimated"] = True
    card["details_source"] = sec_data.SOURCE
    card["source"] = f"{card['source']}, {sec_data.SOURCE}"
    if filled and sec.get("period_end"):
        # Ratios from the last annual report, not the trailing twelve months Yahoo uses.
        card["financials_period_end"] = sec["period_end"]


def get_earnings(symbols: list[str]) -> dict:
    """Next expected quarterly report date per stock (Yahoo calendar), for report alerts.
    "estimated" lists the stocks whose date was estimated from SEC filings."""
    out, estimated = {}, []
    for sym in sorted({s.upper() for s in symbols if md.valid_ticker(s)})[:30]:
        def _fetch(sym=sym):
            try:
                d = _next_earnings(yf.Ticker(sym))
            except Exception:
                d = None
            if d is None:
                # Yahoo refuses the calendar from some hosts; estimate from SEC filings instead.
                try:
                    d = (sec_data.summary(sym) or {}).get("next_report_estimate")
                except Exception:
                    d = None
                return {"date": d, "estimated": d is not None}
            return {"date": d, "estimated": False}
        r = cached(f"earnings2:{sym}", _fetch, ttl=timedelta(hours=12), ok=lambda d: d["date"] is not None)
        out[sym] = r["date"]
        if r.get("estimated"):
            estimated.append(sym)
    return {"earnings": out, "estimated": estimated, "source": md.SOURCE, "fetched_at": md.now_iso()}
