"""SEC EDGAR fallback: parsing of filings into card fields. No network is used."""
from datetime import date

from backend import sec_data as sec


def fy(start, end, val, form="10-K", filed=None):
    return {"start": start, "end": end, "val": val, "form": form, "fp": "FY", "filed": filed or end}


FACTS = {
    "us-gaap": {
        "Revenues": {"units": {"USD": [
            fy("2024-01-01", "2024-12-31", 100.0),
            fy("2025-01-01", "2025-12-31", 120.0),
            {"start": "2025-10-01", "end": "2025-12-31", "val": 35.0, "form": "10-K", "fp": "FY", "filed": "2026-02-01"},  # a quarter inside a 10-K
        ]}},
        "NetIncomeLoss": {"units": {"USD": [fy("2025-01-01", "2025-12-31", 30.0)]}},
        "EarningsPerShareDiluted": {"units": {"USD/shares": [fy("2025-01-01", "2025-12-31", 3.0)]}},
        "WeightedAverageNumberOfDilutedSharesOutstanding": {"units": {"shares": [fy("2025-01-01", "2025-12-31", 10.0)]}},
        "StockholdersEquity": {"units": {"USD": [{"end": "2025-12-31", "val": 50.0, "form": "10-K"}, {"end": "2026-09-30", "val": 60.0, "form": "10-Q"}]}},
        "LongTermDebtNoncurrent": {"units": {"USD": [{"end": "2026-09-30", "val": 24.0, "form": "10-Q"}]}},
        "DebtCurrent": {"units": {"USD": [{"end": "2026-09-30", "val": 6.0, "form": "10-Q"}]}},
        "CashAndCashEquivalentsAtCarryingValue": {"units": {"USD": [{"end": "2026-09-30", "val": 20.0, "form": "10-Q"}]}},
        "ShortTermInvestments": {"units": {"USD": [{"end": "2026-09-30", "val": 15.0, "form": "10-Q"}]}},
    },
    "dei": {"EntityCommonStockSharesOutstanding": {"units": {"shares": [
        {"end": "2026-01-20", "val": 9.0, "accn": "z-old", "filed": "2026-02-01"},
        {"end": "2026-10-20", "val": 10.5, "accn": "a-new", "filed": "2026-10-30"},
    ]}}},
}


def test_annual_takes_full_years_only():
    assert sec._annual(FACTS, ["Revenues"]) == {"2024-12-31": 100.0, "2025-12-31": 120.0}


def test_instant_is_latest_or_at_a_date():
    assert sec._instant(FACTS, ["StockholdersEquity"]) == ("2026-09-30", 60.0)
    assert sec._instant(FACTS, ["StockholdersEquity"], "2025-12-31") == ("2025-12-31", 50.0)
    assert sec._instant(FACTS, ["LongTermDebtNoncurrent"], "2025-12-31") == (None, None)


def test_shares_uses_latest_filing_and_checks_against_weighted():
    assert sec._shares(FACTS) == 10.5                      # newest by filing date, not by accession text
    two_classes = {**FACTS, "dei": {"EntityCommonStockSharesOutstanding": {"units": {"shares": [
        {"end": "2026-10-20", "val": 5.0, "accn": "a", "filed": "2026-10-30"},
        {"end": "2026-10-20", "val": 6.0, "accn": "a", "filed": "2026-10-30"}]}}}}
    assert sec._shares(two_classes) is None
    off = {**FACTS, "dei": {"EntityCommonStockSharesOutstanding": {"units": {"shares": [
        {"end": "2026-10-20", "val": 0.5, "accn": "a", "filed": "2026-10-30"}]}}}}
    assert sec._shares(off) is None                         # e.g. only one class of a two-class company


def test_sector_mapping():
    assert sec.sector_for_sic(2834) == "Healthcare"
    assert sec.sector_for_sic(7372) == "Technology"
    assert sec.sector_for_sic(6021) == "Financial Services"
    assert sec.sector_for_sic(None) is None


def recent(*rows):
    return {"filingDate": [d for d, _, _ in rows], "form": [f for _, f, _ in rows], "items": [i for _, _, i in rows]}


def test_next_report_is_52_weeks_after_last_years_matching_one():
    r = recent(("2026-10-29", "8-K", "2.02,9.01"), ("2026-02-04", "8-K", "2.02,9.01"), ("2026-03-01", "8-K", "5.02"),
               ("2025-10-30", "8-K", "2.02,9.01"))
    assert sec._next_report(r, today=date(2026, 12, 6)) == "2027-02-03"


def test_next_report_keeps_the_later_of_two_close_filings():
    r = recent(("2026-01-02", "8-K", "2.02"), ("2026-01-28", "8-K", "2.02,9.01"))
    assert sec._next_report(r, today=date(2026, 12, 6)) == "2027-01-27"


def test_next_report_skips_a_quarter_already_announced():
    # Last year's Q4 call was on 2026-01-28; this year the company already reported early, on 2026-12-20.
    r = recent(("2026-12-20", "8-K", "2.02"), ("2026-01-28", "8-K", "2.02"), ("2026-04-28", "8-K", "2.02"))
    assert sec._next_report(r, today=date(2026, 12, 22)) == "2027-04-27"


def test_details_prices_the_ratios(monkeypatch):
    monkeypatch.setattr(sec, "cik_for", lambda t: 1)
    monkeypatch.setattr(sec, "_get", lambda url: {"name": "X Corp", "sic": "7372", "sicDescription": "SERVICES-PREPACKAGED SOFTWARE",
                                                   "filings": {"recent": recent()}} if "submissions" in url else {"facts": FACTS})
    d = sec.details("XTEST", 60.0)
    assert d["sector"] == "Technology" and d["industry"] == "Services-Prepackaged Software"
    assert d["profit_margin_pct"] == 25.0 and d["revenue_growth_pct"] == 20.0
    assert d["pe"] == 20.0 and d["market_cap"] == 630.0
    assert d["debt_to_equity"] == 0.5 and d["cash_exceeds_debt"] is True
    assert d["dividend_yield_pct"] == 0.0                   # no dividends reported anywhere
    assert d["period_end"] == "2025-12-31" and d["next_report_estimate"] is None
