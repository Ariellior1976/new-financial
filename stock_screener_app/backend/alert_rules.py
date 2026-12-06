"""Server-side copy of the browser's alert rules (frontend/src/alerts/evaluate.ts).

Kept deliberately in step with the TypeScript version: same rule kinds, same event keys
(so an event alerted in the browser is not sent again to Telegram, and vice versa),
and messages that describe what happened without saying what to do.
"""
from __future__ import annotations

import math
from datetime import date

from backend import market_data as md

KINDS = {"price_above", "price_below", "daily_move", "earnings_soon", "portfolio_drawdown", "market_drop"}
ONE_SHOT = {"price_above", "price_below"}
MAX_RULES = 50

_SYMBOLS = {"USD": "$", "ILS": "₪"}


def _money(v: float, currency: str | None, lang: str) -> str:
    s = f"{v:,.2f}"
    sym = _SYMBOLS.get(currency or "", "")
    if not sym:
        return s
    return f"{s} {sym}" if lang == "he" else f"{sym}{s}"


def _short(symbol: str | None) -> str:
    return (symbol or "").replace(".TA", "")


def _date(d: str, lang: str) -> str:
    y, m, dd = d.split("-")
    return f"{int(dd)}.{int(m)}.{y}" if lang == "he" else f"{int(m)}/{int(dd)}/{y}"


def clean_rules(raw) -> list[dict]:
    """Validate rules sent by a browser. Anything unexpected is dropped."""
    out = []
    if not isinstance(raw, list):
        return out
    for r in raw[:MAX_RULES]:
        if not isinstance(r, dict) or r.get("kind") not in KINDS:
            continue
        try:
            threshold = float(r.get("threshold"))
        except (TypeError, ValueError):
            continue
        if not math.isfinite(threshold) or threshold <= 0 or threshold > 1e9:
            continue
        symbol = r.get("symbol")
        if symbol is not None and (not isinstance(symbol, str) or not md.valid_ticker(symbol)):
            continue
        if r["kind"] in {"price_above", "price_below", "daily_move", "earnings_soon"} and not symbol:
            continue
        market = r.get("market") if r.get("market") in ("us", "il") else None
        if r["kind"] == "market_drop" and not market:
            continue
        keys = [k for k in (r.get("firedKeys") or []) if isinstance(k, str) and len(k) < 60][-50:]
        out.append({
            "id": str(r.get("id", ""))[:40],
            "kind": r["kind"],
            "symbol": symbol.upper() if symbol else None,
            "currency": r.get("currency") if r.get("currency") in ("USD", "ILS") else None,
            "market": market,
            "threshold": threshold,
            "enabled": bool(r.get("enabled", True)),
            "firedKeys": keys,
            "rearm": int(r["rearm"]) if isinstance(r.get("rearm"), (int, float)) and 0 <= r["rearm"] < 1e6 else 0,
        })
    return [r for r in out if r["id"]]


def clean_portfolio(raw) -> dict | None:
    """Only what the drawdown rule needs: cash, holdings (symbol, qty) and the peak value."""
    if not isinstance(raw, dict):
        return None
    try:
        cash = float(raw.get("cash", 0))
        peak = float(raw.get("peak", 0))
    except (TypeError, ValueError):
        return None
    holdings = []
    for h in (raw.get("holdings") or [])[:60]:
        if isinstance(h, dict) and isinstance(h.get("symbol"), str) and md.valid_ticker(h["symbol"]):
            try:
                qty = float(h.get("qty", 0))
            except (TypeError, ValueError):
                continue
            if qty > 0:
                holdings.append({"symbol": h["symbol"].upper(), "qty": qty})
    return {"cash": cash, "peak": peak, "holdings": holdings}


def portfolio_value(pf: dict, quotes: dict, usd_ils: float | None) -> float | None:
    total = pf["cash"]
    for h in pf["holdings"]:
        q = quotes.get(h["symbol"])
        if not q:
            return None
        price = q["price"]
        if q["currency"] == "USD":
            if not usd_ils:
                return None
            price *= usd_ils
        total += price * h["qty"]
    return total


def evaluate(rules: list[dict], data: dict, lang: str) -> list[dict]:
    """data: quotes, index_change, index_as_of, benchmarks, earnings, portfolio (value, peak) or None, today."""
    events = []

    def push(rule, key, title_he, title_en, body_he, body_en):
        if key not in rule["firedKeys"]:
            events.append({"rule": rule, "key": key,
                           "title": {"he": title_he, "en": title_en}, "body": {"he": body_he, "en": body_en}})

    for r in rules:
        if not r["enabled"]:
            continue
        q = data["quotes"].get(r["symbol"]) if r["symbol"] else None
        s = _short(r["symbol"])
        t = r["threshold"]

        if r["kind"] in ONE_SHOT and q:
            up = r["kind"] == "price_above"
            if (q["price"] >= t) if up else (q["price"] <= t):
                push(r, f"hit:{_num_key(t)}",
                     f"{s} עלתה מעל {_money(t, q['currency'], 'he')}" if up else f"{s} ירדה מתחת ל-{_money(t, q['currency'], 'he')}",
                     f"{r['symbol']} rose above {_money(t, q['currency'], 'en')}" if up else f"{r['symbol']} fell below {_money(t, q['currency'], 'en')}",
                     f"המחיר האחרון: {_money(q['price'], q['currency'], 'he')} (נכון ל-{_date(q['as_of'], 'he')}). ההתראה כבתה אחרי שנשלחה.",
                     f"Last price: {_money(q['price'], q['currency'], 'en')} (as of {_date(q['as_of'], 'en')}). The alert has switched itself off.")

        elif r["kind"] == "daily_move" and q and q.get("change_pct") is not None and abs(q["change_pct"]) >= t:
            up = q["change_pct"] > 0
            pct = f"{abs(q['change_pct']):.1f}"
            push(r, f"move:{q['as_of']}",
                 f"{s} {'עלתה' if up else 'ירדה'} ב-{pct}% ביום המסחר האחרון",
                 f"{r['symbol']} {'rose' if up else 'fell'} {pct}% in the last trading day",
                 f"התנועה גדולה מהסף שהגדרת ({_num_key(t)}%). תנועה של יום אחד אומרת מעט על הטווח הארוך.",
                 f"The move is bigger than your {_num_key(t)}% threshold. One day says little about the long run.")

        elif r["kind"] == "earnings_soon" and r["symbol"]:
            d = data["earnings"].get(r["symbol"])
            if d:
                days = (date.fromisoformat(d) - date.fromisoformat(data["today"])).days
                if 0 <= days <= t:
                    when_he = "היום" if days == 0 else "מחר" if days == 1 else f"בעוד {days} ימים"
                    when_en = "today" if days == 0 else "tomorrow" if days == 1 else f"in {days} days"
                    push(r, f"earn:{d}",
                         f"ל-{s} צפוי דוח רבעוני {when_he}", f"{r['symbol']} is expected to report {when_en}",
                         f"התאריך המשוער לפי Yahoo: {_date(d, 'he')}. סביב דוחות המחיר זז לפעמים ב-10% ויותר לשני הכיוונים.",
                         f"Estimated date from Yahoo: {_date(d, 'en')}. Around reports the price sometimes moves 10% or more either way.")

        elif r["kind"] == "portfolio_drawdown" and data.get("portfolio") and data["portfolio"]["peak"] > 0:
            pv, peak = data["portfolio"]["value"], data["portfolio"]["peak"]
            dd = (pv - peak) / peak * 100
            if dd <= -t:
                push(r, f"dd:{data['today']}",
                     f"התיק הווירטואלי ירד ב-{abs(dd):.1f}% מהשיא שלו", f"Your virtual portfolio is {abs(dd):.1f}% below its peak",
                     f"השיא היה {_money(peak, 'ILS', 'he')}, והשווי עכשיו {_money(pv, 'ILS', 'he')}. כדאי לבדוק מה כתבת מראש שתעשה במצב כזה.",
                     f"The peak was {_money(peak, 'ILS', 'en')} and the value is now {_money(pv, 'ILS', 'en')}. Check what you wrote down in advance for this situation.")

        elif r["kind"] == "market_drop" and r["market"]:
            ch, as_of = data["index_change"].get(r["market"]), data["index_as_of"].get(r["market"])
            if ch is not None and as_of and ch <= -t:
                b = data["benchmarks"][r["market"]]
                push(r, f"mkt:{as_of}",
                     f"מדד {b['he']} ירד ב-{abs(ch):.1f}% ביום המסחר האחרון", f"The {b['en']} fell {abs(ch):.1f}% in the last trading day",
                     "ירידות יומיות בגודל כזה קורות בדרך כלל כמה פעמים בשנה. רובן לא נראות בגרף של עשר שנים.",
                     "Daily falls of this size usually happen a few times a year. Most are invisible on a ten-year chart.")
    return events


def _num_key(v: float) -> str:
    """Same text as JavaScript's String(number) for the values we use (100 -> '100', 2.5 -> '2.5')."""
    return str(int(v)) if float(v).is_integer() else repr(float(v))
