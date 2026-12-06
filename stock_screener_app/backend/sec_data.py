"""Company details for US stocks from SEC EDGAR, for when Yahoo refuses its details call.

From some cloud hosts (Render among them) Yahoo answers the quoteSummary call with 401, which
leaves the card without sector, market cap, financials and the next report date. SEC EDGAR is the
official, free source of what US-listed companies file:

- www.sec.gov/files/company_tickers.json   ticker -> CIK
- data.sec.gov/submissions/CIK##########.json   industry (SIC), filings list
- data.sec.gov/api/xbrl/companyfacts/CIK##########.json   every XBRL fact from 10-K and 10-Q

SEC asks automated clients to identify themselves in the User-Agent and to stay under 10
requests a second; both are handled here. Nothing personal is sent: the header names the site.
SEC has no short business description and no announced report date. The next report date is
estimated from last year's results announcements (8-K item 2.02) and marked as an estimate.
"""
from __future__ import annotations

import os
import threading
import time
from datetime import date, timedelta

import requests

from backend.cache import cached

SOURCE = "SEC EDGAR"
# SEC refuses some agents (one with a github.com address was refused in testing); the site URL works.
_site = os.environ.get("RENDER_EXTERNAL_URL") or "https://new-financial.onrender.com"
USER_AGENT = os.environ.get("SEC_USER_AGENT") or f"AlphaTerminal/1.0 (+{_site})"
TIMEOUT = 15
_MIN_GAP = 0.15  # seconds between requests: well under SEC's 10 per second

_lock = threading.Lock()
_last = [0.0]


def _get(url: str):
    with _lock:
        wait = _MIN_GAP - (time.monotonic() - _last[0])
        if wait > 0:
            time.sleep(wait)
        _last[0] = time.monotonic()
    try:
        r = requests.get(url, headers={"User-Agent": USER_AGENT, "Accept-Encoding": "gzip"}, timeout=TIMEOUT)
        if r.status_code != 200:
            print(f"[sec] {r.status_code} for {url}")
            return None
        return r.json()
    except Exception as e:
        print(f"[sec] failed {url}: {e}")
        return None


def _ciks() -> dict[str, int]:
    def fetch():
        raw = _get("https://www.sec.gov/files/company_tickers.json") or {}
        return {str(v["ticker"]).upper(): int(v["cik_str"]) for v in raw.values() if v.get("ticker") and v.get("cik_str")}
    return cached("sec:ciks", fetch, ttl=timedelta(days=7))


def cik_for(ticker: str) -> int | None:
    t = (ticker or "").upper().strip()
    if not t or t.endswith(".TA") or t.startswith("^"):
        return None
    return _ciks().get(t.replace(".", "-"))


# ------------------------------------------------------------------ XBRL helpers

ANNUAL_FORMS = {"10-K", "10-K/A", "20-F", "40-F"}
ALL_FORMS = ANNUAL_FORMS | {"10-Q", "10-Q/A"}


def _days(a: str, b: str) -> int:
    return (date.fromisoformat(b) - date.fromisoformat(a)).days


def _units(facts: dict, concept: str, unit: str = "USD") -> list[dict]:
    return (((facts.get("us-gaap") or {}).get(concept) or {}).get("units") or {}).get(unit) or []


def _annual(facts: dict, concepts: list[str], unit: str = "USD") -> dict[str, float]:
    """Full-year values by period end, from the first concept with the most recent year."""
    best: dict[str, float] = {}
    for c in concepts:
        vals: dict[str, tuple[str, float]] = {}
        for e in _units(facts, c, unit):
            if e.get("form") not in ANNUAL_FORMS or not e.get("start") or not e.get("end"):
                continue
            if not 350 <= _days(e["start"], e["end"]) <= 380:
                continue
            prev = vals.get(e["end"])
            if prev is None or e.get("filed", "") >= prev[0]:
                vals[e["end"]] = (e.get("filed", ""), float(e["val"]))
        series = {k: v for k, (_, v) in vals.items()}
        if series and (not best or max(series) > max(best)):
            best = series
    return best


def _instant(facts: dict, concepts: list[str], at: str | None = None) -> tuple[str | None, float | None]:
    """Latest balance-sheet value (from a 10-K or 10-Q), or the value at a given date."""
    found: tuple[str | None, float | None] = (None, None)
    for c in concepts:
        for e in _units(facts, c):
            if e.get("form") not in ALL_FORMS or e.get("start") or not e.get("end"):
                continue
            if at is not None:
                if e["end"] == at:
                    return at, float(e["val"])
            elif found[0] is None or e["end"] > found[0]:
                found = (e["end"], float(e["val"]))
    return found


def _shares(facts: dict) -> float | None:
    """Shares outstanding from the cover page of the latest filing, for single-class companies only.

    With several share classes (Alphabet, Berkshire) the classes trade at different prices, and
    the cover page does not always list them on one date, so a market cap from it would be wrong.
    As a check, the count must be within 25% of the weighted diluted shares of the last annual report."""
    rows = (((facts.get("dei") or {}).get("EntityCommonStockSharesOutstanding") or {}).get("units") or {}).get("shares") or []
    if not rows:
        return None
    last = max((r.get("filed", ""), r.get("end", "")) for r in rows)
    latest = [r for r in rows if (r.get("filed", ""), r.get("end", "")) == last]
    if len(latest) != 1:
        return None
    count = float(latest[0]["val"])
    weighted = _annual(facts, ["WeightedAverageNumberOfDilutedSharesOutstanding", "WeightedAverageNumberOfSharesOutstandingBasic"], "shares")
    if not weighted or not count:
        return None
    ref = weighted[max(weighted)]
    return count if ref and 0.75 <= count / ref <= 1.25 else None


# SIC code -> the broad sector names Yahoo uses, so the card reads the same either way.
def sector_for_sic(sic: int | None) -> str | None:
    if not sic:
        return None
    s = int(sic)
    if s in (2833, 2834, 2835, 2836) or 3841 <= s <= 3851 or 8000 <= s <= 8099 or s == 8731:
        return "Healthcare"
    if 3570 <= s <= 3579 or 3660 <= s <= 3679 or 3810 <= s <= 3829 or 7370 <= s <= 7379:
        return "Technology"
    if 4800 <= s <= 4899 or 2710 <= s <= 2741 or 7810 <= s <= 7841:
        return "Communication Services"
    if 4900 <= s <= 4999:
        return "Utilities"
    if 1300 <= s <= 1399 or 2900 <= s <= 2999:
        return "Energy"
    if 6500 <= s <= 6553 or s == 6798:
        return "Real Estate"
    if 6000 <= s <= 6799:
        return "Financial Services"
    if 1000 <= s <= 1499 or 2600 <= s <= 2699 or 2800 <= s <= 2899 or 3300 <= s <= 3399:
        return "Basic Materials"
    if 2000 <= s <= 2199 or 5400 <= s <= 5499 or 5140 <= s <= 5149 or 5900 <= s <= 5912:
        return "Consumer Defensive"
    if 5000 <= s <= 5999 or 7000 <= s <= 7299 or 2200 <= s <= 2399 or 3710 <= s <= 3716 or s == 3751 or 7900 <= s <= 7999:
        return "Consumer Cyclical"
    if 1500 <= s <= 1799 or 3400 <= s <= 3999 or 4000 <= s <= 4799 or 7300 <= s <= 7389 or 8700 <= s <= 8799:
        return "Industrials"
    return None


def _next_report(recent: dict, today: date | None = None) -> str | None:
    """Estimate: 52 weeks after the matching results announcement a year earlier (8-K item 2.02)."""
    today = today or date.today()
    dates = sorted(
        date.fromisoformat(d)
        for d, form, items in zip(recent.get("filingDate", []), recent.get("form", []), recent.get("items", []))
        if form == "8-K" and "2.02" in (items or "")
    )
    # Some companies file a second 2.02 a few weeks apart (a sales update, then results). Keep the later one.
    dates = [d for i, d in enumerate(dates) if not (i + 1 < len(dates) and (dates[i + 1] - d).days <= 40)]
    if not dates:
        return None
    candidates = [d + timedelta(weeks=52) for d in dates if d + timedelta(weeks=52) >= today]
    # Drop a quarter that was already announced early (an actual filing within 45 days of the estimate).
    future = [c for c in candidates if not any(abs((c - d).days) <= 45 for d in dates if d > c - timedelta(weeks=26))]
    return min(future).isoformat() if future else None


# ------------------------------------------------------------------ public

REVENUE = ["Revenues", "RevenueFromContractWithCustomerExcludingAssessedTax", "SalesRevenueNet",
           "RevenueFromContractWithCustomerIncludingAssessedTax", "RevenuesNetOfInterestExpense"]
NET_INCOME = ["NetIncomeLoss", "ProfitLoss", "NetIncomeLossAvailableToCommonStockholdersBasic"]
EPS = ["EarningsPerShareDiluted", "EarningsPerShareBasic"]
EQUITY = ["StockholdersEquity", "StockholdersEquityIncludingPortionAttributableToNoncontrollingInterest"]
CASH = ["CashAndCashEquivalentsAtCarryingValue", "CashCashEquivalentsRestrictedCashAndRestrictedCashEquivalents"]
SHORT_INV = ["ShortTermInvestments", "MarketableSecuritiesCurrent", "AvailableForSaleSecuritiesDebtSecuritiesCurrent"]
DPS = ["CommonStockDividendsPerShareDeclared", "CommonStockDividendsPerShareCashPaid"]
DIV_PAID = ["PaymentsOfDividends", "PaymentsOfDividendsCommonStock"]


def summary(ticker: str) -> dict | None:
    """What SEC filings say about a company, without anything that depends on today's price."""
    cik = cik_for(ticker)
    if cik is None:
        return None

    def fetch():
        sub = _get(f"https://data.sec.gov/submissions/CIK{cik:010d}.json")
        facts = (_get(f"https://data.sec.gov/api/xbrl/companyfacts/CIK{cik:010d}.json") or {}).get("facts") or {}
        if not sub:
            return None
        sic = int(sub["sic"]) if str(sub.get("sic") or "").isdigit() else None
        out: dict = {
            "name": (sub.get("name") or "").strip() or None,
            "sector": sector_for_sic(sic),
            "industry": (sub.get("sicDescription") or "").strip().title() or None,
            "next_report_estimate": _next_report((sub.get("filings") or {}).get("recent") or {}),
        }
        rev, ni = _annual(facts, REVENUE), _annual(facts, NET_INCOME)
        eps = _annual(facts, EPS, "USD/shares")
        if rev:
            end = max(rev)
            out["period_end"] = end
            if ni.get(end) is not None and rev[end]:
                out["profit_margin_pct"] = round(ni[end] / rev[end] * 100, 1)
            prev = [k for k in rev if 350 <= _days(k, end) <= 380]
            if prev and rev[prev[0]]:
                out["revenue_growth_pct"] = round((rev[end] / rev[prev[0]] - 1) * 100, 1)
            if eps.get(end) is not None:
                out["eps"] = eps[end]
            dps_series, paid_series = _annual(facts, DPS, "USD/shares"), _annual(facts, DIV_PAID)
            if dps_series.get(end) is not None:
                out["dividend_per_share"] = dps_series[end]
            elif not any(v > 0 and _days(k, end) <= 760 for k, v in {**dps_series, **paid_series}.items()):
                # No dividend per share and no dividend payments in the last two annual reports.
                out["dividend_per_share"] = 0.0
        eq_end, equity = _instant(facts, EQUITY)
        if eq_end:
            debt = None
            _, total = _instant(facts, ["LongTermDebt"], eq_end)
            if total is not None:
                _, short = _instant(facts, ["ShortTermBorrowings", "CommercialPaper"], eq_end)
                debt = total + (short or 0)
            else:
                _, lt = _instant(facts, ["LongTermDebtNoncurrent"], eq_end)
                if lt is not None:
                    _, cur = _instant(facts, ["DebtCurrent", "LongTermDebtCurrent"], eq_end)
                    debt = lt + (cur or 0)
            _, cash = _instant(facts, CASH, eq_end)
            _, inv = _instant(facts, SHORT_INV, eq_end)
            if equity and equity > 0 and debt is not None:
                out["debt_to_equity"] = round(debt / equity, 2)
            if debt is not None and cash is not None:
                out["cash_exceeds_debt"] = cash + (inv or 0) > debt
            out["balance_date"] = eq_end
        out["shares"] = _shares(facts)
        return out

    return cached(f"sec:summary:{cik}", fetch, ttl=timedelta(hours=24), ok=lambda d: d is not None)


def details(ticker: str, price: float | None) -> dict | None:
    """Card fields from SEC filings, priced with today's quote where a ratio needs it."""
    s = summary(ticker)
    if not s:
        return None
    out = dict(s)
    eps, dps, shares = s.get("eps"), s.get("dividend_per_share"), s.get("shares")
    if price:
        out["pe"] = round(price / eps, 1) if eps and eps > 0 else None
        out["dividend_yield_pct"] = None if dps is None else round(dps / price * 100, 2)
        out["market_cap"] = shares * price if shares else None
    return out


# ------------------------------------------------------------------ business description

import html as _html
import re as _re

_ITEM1 = _re.compile(r"(?i)\bitem\s*1\.?\s*(?:[-–—:]\s*)?b\s?usiness\b")  # "B USINESS" from small caps
_ITEM1A = _re.compile(r"(?i)\bitem\s*1a\.?\s*(?:[-–—:]\s*)?r\s?isk\s+f\s?actors\b")  # the heading, not "see Item 1A of Part I"
MAX_FILING_BYTES = 30_000_000  # the largest 10-Ks (big banks) are around 20 MB of HTML


def _filing_text(raw: str) -> str:
    raw = _re.sub(r"(?is)<(script|style|ix:header).*?</\1>", " ", raw)
    raw = _re.sub(r"(?s)<[^>]+>", " ", raw)
    return _re.sub(r"\s+", " ", _html.unescape(raw)).strip()


def business_section(text: str, limit: int = 6000) -> str | None:
    """Start of "Item 1. Business" in a 10-K's text.

    The heading also appears in the table of contents, where "Item 1A" follows right after it,
    so the real section is the first heading followed by a long stretch before the next Item 1A."""
    best, best_len = None, 0
    for m in _ITEM1.finditer(text):
        nxt = _ITEM1A.search(text, m.end())
        length = (nxt.start() if nxt else len(text)) - m.end()
        if length >= 1500:
            # The first long one: later matches are cross-references ("see Item 1. Business").
            best, best_len = m.end(), length
            break
    if best is None:
        return None
    section = text[best:best + min(best_len, limit)].strip()
    return section if len(section) >= 200 else None


def latest_annual_business(ticker: str) -> dict | None:
    """{"text", "form", "filed", "url"} for the business section of the latest 10-K, cached 30 days."""
    cik = cik_for(ticker)
    if cik is None:
        return None

    def fetch():
        sub = _get(f"https://data.sec.gov/submissions/CIK{cik:010d}.json") or {}
        r = (sub.get("filings") or {}).get("recent") or {}
        for i, form in enumerate(r.get("form", [])):
            if form != "10-K":
                continue
            acc = r["accessionNumber"][i].replace("-", "")
            url = f"https://www.sec.gov/Archives/edgar/data/{cik}/{acc}/{r['primaryDocument'][i]}"
            raw = _get_text(url)
            text = business_section(_filing_text(raw)) if raw else None
            return {"text": text, "form": form, "filed": r["filingDate"][i], "url": url} if text else None
        return None

    return cached(f"sec:business:{cik}", fetch, ttl=timedelta(days=30), ok=lambda d: d is not None)


def _get_text(url: str) -> str | None:
    """A filing document as text, refusing anything larger than MAX_FILING_BYTES."""
    with _lock:
        wait = _MIN_GAP - (time.monotonic() - _last[0])
        if wait > 0:
            time.sleep(wait)
        _last[0] = time.monotonic()
    try:
        with requests.get(url, headers={"User-Agent": USER_AGENT, "Accept-Encoding": "gzip"}, timeout=30, stream=True) as r:
            if r.status_code != 200:
                print(f"[sec] {r.status_code} for {url}")
                return None
            chunks, size = [], 0
            for chunk in r.iter_content(65536):
                size += len(chunk)
                if size > MAX_FILING_BYTES:
                    print(f"[sec] filing too large: {url}")
                    return None
                chunks.append(chunk)
            return b"".join(chunks).decode(r.encoding or "utf-8", errors="replace")
    except Exception as e:
        print(f"[sec] failed {url}: {e}")
        return None
