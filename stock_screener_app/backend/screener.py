"""Stock screener, Tel Aviv watchlist and sector panels.

All numbers come from Yahoo Finance. If a number is missing it is returned as
None and shown as "no data"; nothing is invented. AI text is descriptive only
(see backend/ai_guard.py) and falls back to a plain template built from the data.
"""
import os
import time
from datetime import timedelta

import google.generativeai as genai
import yfinance as yf

from backend import market_data as md
from backend.ai_guard import RULES, clean_json, safe_text
from backend.cache import cached

api_key = os.environ.get("GEMINI_API_KEY")
if api_key:
    genai.configure(api_key=api_key)
    model = genai.GenerativeModel('gemini-3.1-flash-lite')
else:
    model = None

SCREENER_TICKERS = {
    "PLTR": "פלנטיר טכנולוגיות",
    "NVDA": "אנבידיה",
    "ESLT.TA": "אלביט מערכות",
    "RTX": "RTX (ריית'און)",
    "NXSN.TA": "נקסט ויז'ן",
}

# Hebrew labels for the trend codes, for the chat tool (the UI translates the codes itself).
TREND_LABELS = {
    "uptrend_volume": "מגמת עלייה, מחזור מסחר גבוה מהרגיל",
    "uptrend_strong": "מגמת עלייה, חזקה מהמדד",
    "uptrend_weak": "מגמת עלייה, חלשה מהמדד",
    "no_uptrend": "ללא מגמת עלייה ברורה",
    "insufficient": "אין מספיק היסטוריה",
}


def _pct(v):
    return None if v is None else round(float(v) * 100, 1)


def _fmt_signed(v):
    return "אין נתון" if v is None else f"{'+' if v >= 0 else ''}{v:.1f}%"


def _fcf_growth(stock) -> float | None:
    """Year-over-year growth in annual free cash flow. None if unknown or if last year was not positive."""
    try:
        cf = stock.cashflow
        if cf is None or cf.empty or "Free Cash Flow" not in cf.index:
            return None
        row = cf.loc["Free Cash Flow"].dropna()
        if len(row) < 2:
            return None
        latest, prev = float(row.iloc[0]), float(row.iloc[1])
        if prev <= 0:
            return None
        return (latest - prev) / prev
    except Exception:
        return None


def _trend_code(stage2, rel_6m, vol_ratio):
    if stage2 is None:
        return "insufficient"
    if not stage2:
        return "no_uptrend"
    if rel_6m is not None and rel_6m > 0 and vol_ratio is not None and vol_ratio >= 1.4:
        return "uptrend_volume"
    if rel_6m is not None and rel_6m > 0:
        return "uptrend_strong"
    return "uptrend_weak"


def _template_explanation(name, ret_6m, bench_name, bench_6m, eps_growth):
    parts = []
    if ret_6m is not None:
        verb = "עלתה" if ret_6m >= 0 else "ירדה"
        s = f"בחצי השנה האחרונה המניה של {name} {verb} ב-{abs(ret_6m):.1f}%"
        if bench_6m is not None:
            s += f", לעומת {'עלייה' if bench_6m >= 0 else 'ירידה'} של {abs(bench_6m):.1f}% במדד {bench_name}"
        parts.append(s + ".")
    if eps_growth is not None:
        verb = "גדל" if eps_growth >= 0 else "קטן"
        parts.append(f"הרווח למניה ברבעון האחרון {verb} ב-{abs(eps_growth):.0f}% לעומת אותו רבעון אשתקד.")
    parts.append("ביצועי עבר לא מבטיחים את העתיד.")
    return " ".join(parts)


def _ai_texts(row: dict, bench_name: str):
    fallback = _template_explanation(row["Name"], row["Return_6M"], bench_name, row["Benchmark_Return_6M"], row["EPS_Growth_Qtr"])
    if not model:
        return None, fallback
    prompt = f"""
You explain stocks to complete beginners. Stock: {row['Ticker']} ({row['Name']}).
Data (from Yahoo Finance, {row['As_Of']}):
- Return over the last 6 months: {_fmt_signed(row['Return_6M'])}; benchmark {bench_name}: {_fmt_signed(row['Benchmark_Return_6M'])}
- Quarterly EPS growth vs. a year earlier: {_fmt_signed(row['EPS_Growth_Qtr'])}
- Return on equity (ROE): {_fmt_signed(row['ROE'])}
- Annual free cash flow growth: {_fmt_signed(row['FCF_Growth'])}
- Trend: {TREND_LABELS[row['Trend_Code']]} (price vs 50- and 200-day moving averages)
- Today's volume vs 50-day average: {'אין נתון' if row['Volume_Ratio'] is None else f"x{row['Volume_Ratio']:.1f}"}

{RULES}

Write two texts in Hebrew:
1. "AI_Summary": about 45 words, explaining what these numbers say about the company and the stock, including one risk.
2. "Simple_Explanation": about 25 words, starting with "בשפה פשוטה:".
Return ONLY raw JSON with keys "AI_Summary" and "Simple_Explanation".
"""
    try:
        time.sleep(1)  # stay under the free-tier rate limit
        data = clean_json(model.generate_content(prompt).text)
        return safe_text(data.get("AI_Summary"), None), safe_text(data.get("Simple_Explanation"), fallback)
    except Exception as e:
        print(f"Gemini error for {row['Ticker']}: {e}")
        return None, fallback


def _analyze(ticker: str, name: str) -> dict | None:
    stock = yf.Ticker(ticker)
    hist = stock.history(period="1y", auto_adjust=True)
    if hist.empty or len(hist) < 2:
        return None
    try:
        info = stock.info or {}
    except Exception:
        info = {}

    close = hist["Close"].dropna()
    scale, currency = md.price_scale(info.get("currency") or (stock.history_metadata or {}).get("currency"))
    last = float(close.iloc[-1])

    ret_6m = None
    if len(close) > md.SIX_MONTHS:
        base = float(close.iloc[-md.SIX_MONTHS - 1])
        ret_6m = (last - base) / base * 100

    stage2 = None
    if len(close) >= 200:
        ma50 = float(close.rolling(50).mean().iloc[-1])
        ma200 = float(close.rolling(200).mean().iloc[-1])
        stage2 = last > ma50 > ma200

    vol_ratio = None
    vol = hist["Volume"].dropna()
    if len(vol) >= 50:
        avg50 = float(vol.rolling(50).mean().iloc[-1])
        vol_ratio = float(vol.iloc[-1]) / avg50 if avg50 > 0 else None

    bench, bench_6m = md.benchmark_return_6m(ticker)
    rel_6m = ret_6m - bench_6m if ret_6m is not None and bench_6m is not None else None
    code = _trend_code(stage2, rel_6m, vol_ratio)

    row = {
        "Ticker": ticker,
        "Name": name or info.get("shortName") or ticker,
        "Price": round(last * scale, 2),
        "Currency": currency,
        "As_Of": close.index[-1].strftime("%Y-%m-%d"),
        "Return_6M": None if ret_6m is None else round(ret_6m, 1),
        "Benchmark": bench,
        "Benchmark_Return_6M": None if bench_6m is None else round(bench_6m, 1),
        "Relative_6M": None if rel_6m is None else round(rel_6m, 1),
        "EPS_Growth_Qtr": _pct(info.get("earningsQuarterlyGrowth")),
        "ROE": _pct(info.get("returnOnEquity")),
        "FCF_Growth": _pct(_fcf_growth(stock)),
        "Volume_Ratio": None if vol_ratio is None else round(vol_ratio, 2),
        "Stage2": stage2,
        "Trend_Code": code,
        "Alert": TREND_LABELS[code],
    }
    row["AI_Summary"], row["Simple_Explanation"] = _ai_texts(row, bench["he"])
    return row


def get_live_screener_results() -> dict:
    def _fetch():
        items = []
        for ticker, name in SCREENER_TICKERS.items():
            try:
                row = _analyze(ticker, name)
                if row:
                    items.append(row)
            except Exception as e:
                print(f"Error analyzing {ticker}: {e}")
        return {
            "items": items,
            "source": md.SOURCE,
            "fetched_at": md.now_iso(),
            "ai_available": model is not None,
        }

    return cached("screener_results", _fetch, ok=lambda d: bool(d["items"]))


# ---------------------------------------------------------------------------
# Tel Aviv watchlist (was "TA-100 recommendations"). Facts only, no ratings.
# ---------------------------------------------------------------------------

TASE_WATCHLIST = [
    {"symbol": "ENLT.TA", "name": "אנלייט אנרגיה"},
    {"symbol": "NICE.TA", "name": "נייס"},
    {"symbol": "LUMI.TA", "name": "בנק לאומי"},
    {"symbol": "TEVA.TA", "name": "טבע"},
]


def get_tase_watchlist() -> dict:
    def _fetch():
        symbols = [x["symbol"] for x in TASE_WATCHLIST]
        closes = md._closes(symbols, period="3mo")
        items = []
        for meta in TASE_WATCHLIST:
            s = closes.get(meta["symbol"])
            if s is None or len(s) < 22:
                continue
            last, month_ago = float(s.iloc[-1]), float(s.iloc[-22])
            change_1m = (last - month_ago) / month_ago * 100
            verb = "עלתה" if change_1m >= 0 else "ירדה"
            items.append({
                "Ticker": meta["symbol"],
                "Name": meta["name"],
                "Price": round(last / 100, 2),  # agorot -> shekels
                "Currency": "ILS",
                "Change_1M": round(change_1m, 1),
                "As_Of": s.index[-1].strftime("%Y-%m-%d"),
                "Reason": f"בחודש האחרון המניה {verb} ב-{abs(change_1m):.1f}%.",
            })
        return {"items": items, "source": md.SOURCE, "fetched_at": md.now_iso()}

    return cached("tase_watchlist", _fetch, ttl=timedelta(minutes=15), ok=lambda d: bool(d["items"]))


# Kept for older callers (chat tool); returns the factual watchlist.
get_live_ta100_recommendations = get_tase_watchlist


# ---------------------------------------------------------------------------
# Sector panels
# ---------------------------------------------------------------------------

SECTOR_GROUPS = [
    {
        "sector": "רפואה (תרופות הרזיה)",
        "topic": "the obesity / GLP-1 drug market (Novo Nordisk, Eli Lilly and peers)",
        "stocks": [
            {"symbol": "NVO", "name": "נובו נורדיסק"},
            {"symbol": "LLY", "name": "אליי לילי"},
            {"symbol": "PFE", "name": "פייזר (Pfizer)"},
            {"symbol": "AMGN", "name": "אמג'ן (Amgen)"},
            {"symbol": "VKTX", "name": "ויקינג תרפיוטיקס"},
        ],
    },
    {
        "sector": "ביטחון (תעשיות ישראל)",
        "topic": "the Israeli defense industry (Elbit, Next Vision and peers)",
        "stocks": [
            {"symbol": "ESLT.TA", "name": "אלביט מערכות"},
            {"symbol": "NXSN.TA", "name": 'נקסט ויז\'ן (כטב"מים)'},
            {"symbol": "IMCO.TA", "name": "אימקו"},
            {"symbol": "ARYT.TA", "name": "ערית תעשיות"},
        ],
    },
    {
        "sector": "ביטחון (ארה\"ב)",
        "topic": "the US defense sector, including niche players such as AeroVironment and Kratos",
        "stocks": [
            {"symbol": "RTX", "name": "RTX (ריית'און)"},
            {"symbol": "LMT", "name": "לוקהיד מרטין"},
            {"symbol": "AVAV", "name": "AeroVironment"},
            {"symbol": "KTOS", "name": "Kratos"},
            {"symbol": "MRCY", "name": "Mercury Systems"},
        ],
    },
    {
        "sector": "טכנולוגיה (גלובלי)",
        "topic": "global technology leaders in semiconductors, AI software and cybersecurity",
        "stocks": [
            {"symbol": "ASML", "name": "ASML"},
            {"symbol": "ARM", "name": "ARM Holdings"},
            {"symbol": "PLTR", "name": "פלנטיר"},
            {"symbol": "CRWD", "name": "CrowdStrike"},
        ],
    },
    {
        "sector": "טכנולוגיה (ישראל)",
        "topic": "Israeli technology companies (Camtek, Nova, Monday.com)",
        "stocks": [
            {"symbol": "CAMT.TA", "name": "קמטק"},
            {"symbol": "NVMI.TA", "name": "נובה"},
            {"symbol": "MNDY", "name": "Monday.com"},
        ],
    },
]


def _sector_text(topic: str) -> str | None:
    if not model:
        return None
    prompt = f"""
In about 45 words of plain Hebrew, explain to a complete beginner what drives {topic}:
what these companies sell, what usually moves their share prices, and one key risk.
Explain structural factors only. You have no live data, so do not mention recent events, prices,
percentages or dates.
{RULES}
No markdown, plain text only.
"""
    try:
        time.sleep(1)
        return safe_text(model.generate_content(prompt).text, None)
    except Exception as e:
        print(f"Gemini sector error: {e}")
        return None


def get_sector_deep_dives() -> list:
    def _fetch():
        symbols = [s["symbol"] for g in SECTOR_GROUPS for s in g["stocks"]]
        changes = md.daily_changes(symbols)
        out = []
        for g in SECTOR_GROUPS:
            stocks = []
            for s in g["stocks"]:
                st = changes.get(s["symbol"])
                if not st or st["change_pct"] is None:
                    continue
                stocks.append({
                    "symbol": s["symbol"],
                    "name": s["name"],
                    "change": f"{'+' if st['change_pct'] >= 0 else ''}{st['change_pct']:.2f}%",
                    "as_of": st["as_of"],
                })
            out.append({"sector": g["sector"], "analysis": _sector_text(g["topic"]), "stocks": stocks})
        return out

    return cached("sector_deep_dives", _fetch, ok=lambda d: any(g["stocks"] for g in d))
