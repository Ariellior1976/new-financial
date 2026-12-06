"""The monthly Telegram summary: the virtual portfolio against the index, lessons left, and
upcoming report dates of stocks held in the portfolio.

build_report() is pure: it gets the account state and market data and returns plain text,
or None when there is nothing to report (no trades and no lesson answers).
The text describes what happened. It never suggests buying or selling.
"""
from __future__ import annotations

from datetime import date, datetime, timedelta

from backend.lesson_keys import LESSONS

EARNINGS_DAYS = 35
MONTHS_HE = ["ינואר", "פברואר", "מרץ", "אפריל", "מאי", "יוני", "יולי", "אוגוסט", "ספטמבר",
             "אוקטובר", "נובמבר", "דצמבר"]
MONTHS_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September",
             "October", "November", "December"]


def lesson_done(answers: dict, lesson: dict) -> bool:
    a = answers.get(lesson["id"]) or []
    return len(a) >= len(lesson["correct"]) and all(a[i] == c for i, c in enumerate(lesson["correct"]))


def _price_ils(q: dict | None, usd_ils: float | None) -> float | None:
    if not q or q.get("price") is None:
        return None
    if q.get("currency") == "USD":
        return q["price"] * usd_ils if usd_ils else None
    return q["price"]


def _index_ils(market: str, index: dict, usd_ils: float | None) -> float | None:
    lvl = index.get(market)
    if lvl is None:
        return None
    if market == "il":
        return lvl
    return lvl * usd_ils if usd_ils else None


def portfolio_values(pf: dict, market: dict) -> dict | None:
    """Value of the portfolio and of the same money in the index, both in shekels, as the site computes them.
    A holding without a quote counts at its cost, like on the site."""
    usd_ils = market.get("usd_ils")
    total, shadow = pf["cash"], pf["shadowCash"]
    for h in pf["holdings"].values():
        if h["qty"] > 0:
            p = _price_ils(market["quotes"].get(h["symbol"]), usd_ils)
            total += h["qty"] * p if p is not None else h["costILS"]
        if h["shadowUnits"] > 0:
            lvl = _index_ils(h["market"], market.get("index") or {}, usd_ils)
            if lvl is None:
                return None
            shadow += h["shadowUnits"] * lvl
    return {"value": total, "shadow": shadow}


def _month_ago(snaps: list[dict], today: date) -> dict | None:
    """The latest snapshot that is at least 28 days old."""
    cutoff = (today - timedelta(days=28)).isoformat()
    old = [s for s in snaps if s["date"][:10] <= cutoff]
    return max(old, key=lambda s: s["date"]) if old else None


def _pct(now: float, then: float) -> float | None:
    return (now / then - 1) * 100 if then else None


def _fmt_pct(v: float) -> str:
    s = f"{v:+.1f}%"
    return "0.0%" if s in ("+0.0%", "-0.0%") else s


def _fmt_ils(v: float, lang: str) -> str:
    n = f"{round(v):,}"
    return f"{n} ₪" if lang == "he" else f"₪{n}"


def _fmt_date(d: str, lang: str) -> str:
    y, m, dd = (int(x) for x in d[:10].split("-"))
    return f"{dd}.{m}" if lang == "he" else f"{MONTHS_EN[m - 1][:3]} {dd}"


def held_stocks(pf: dict | None) -> list[str]:
    """US stocks in the portfolio. Funds and Tel Aviv listings have no SEC report dates here."""
    if not pf:
        return []
    return sorted(h["symbol"] for h in pf["holdings"].values()
                  if h["qty"] > 0 and not h["symbol"].endswith(".TA") and h.get("kind", "EQUITY") == "EQUITY")


def build_report(state: dict | None, market: dict | None, earnings: dict, lang: str, today: date,
                 estimated: set[str] | frozenset = frozenset()) -> str | None:
    """state: the account state ({portfolio, learning?}). market: md.get_quotes() result or None.
    earnings: {symbol: 'YYYY-MM-DD' or None}. estimated: symbols whose date is an estimate."""
    he = lang != "en"
    state = state or {}
    pf = state.get("portfolio")
    answers = (state.get("learning") or {}).get("answers") or {}
    traded = bool(pf and pf["trades"])
    if not traded and not answers:
        return None

    month = (today.replace(day=1) - timedelta(days=1)).month
    lines = [f"סיכום חודשי, {MONTHS_HE[month - 1]}" if he else f"Monthly summary, {MONTHS_EN[month - 1]}", ""]

    # Portfolio
    if not traded:
        lines.append("התיק הווירטואלי: עוד לא קנית בו כלום." if he else "Virtual portfolio: no trades yet.")
    else:
        vals = portfolio_values(pf, market) if market else None
        if vals is None:
            lines.append("התיק הווירטואלי: אין כרגע מחירים מהשוק, ולכן אין שווי." if he
                         else "Virtual portfolio: no market prices right now, so no value.")
        else:
            start = pf["startCash"]
            p, s = _pct(vals["value"], start), _pct(vals["shadow"], start)
            if he:
                lines.append(f"התיק הווירטואלי שווה {_fmt_ils(vals['value'], lang)}. "
                             f"מההתחלה ({_fmt_ils(start, lang)}): {_fmt_pct(p)}.")
                lines.append(f"אותו כסף במדד, באותם ימים: {_fmt_pct(s)}.")
            else:
                lines.append(f"The virtual portfolio is worth {_fmt_ils(vals['value'], lang)}. "
                             f"Since the start ({_fmt_ils(start, lang)}): {_fmt_pct(p)}.")
                lines.append(f"The same money in the index, on the same days: {_fmt_pct(s)}.")
            ago = _month_ago(pf["snapshots"], today)
            if ago and ago["value"] and ago["shadow"]:
                mp, ms = _pct(vals["value"], ago["value"]), _pct(vals["shadow"], ago["shadow"])
                lines.append(f"בחודש האחרון: התיק {_fmt_pct(mp)}, המדד {_fmt_pct(ms)}." if he
                             else f"Last month: portfolio {_fmt_pct(mp)}, index {_fmt_pct(ms)}.")
    lines.append("")

    # Lessons
    done = [l for l in LESSONS if lesson_done(answers, l)]
    left = [l for l in LESSONS if not lesson_done(answers, l)]
    if not left:
        lines.append(f"שיעורים: סיימת את כל {len(LESSONS)} השיעורים." if he
                     else f"Lessons: you finished all {len(LESSONS)}.")
    else:
        nxt = left[0]["he" if he else "en"]
        lines.append(f"שיעורים: {len(done)} מתוך {len(LESSONS)}. הבא בתור: \"{nxt}\"." if he
                     else f"Lessons: {len(done)} of {len(LESSONS)}. Next: \"{nxt}\".")

    # Upcoming reports of held stocks
    end = (today + timedelta(days=EARNINGS_DAYS)).isoformat()
    soon = sorted((d, sym) for sym in held_stocks(pf) if (d := earnings.get(sym)) and today.isoformat() <= d[:10] <= end)
    if soon:
        lines.append("")
        lines.append("דוחות קרובים של מניות בתיק:" if he else "Upcoming reports of stocks in the portfolio:")
        for d, sym in soon:
            est = (" (משוער)" if he else " (estimated)") if sym in estimated else ""
            lines.append(f"{sym}: {_fmt_date(d, lang)}{est}")

    lines.append("")
    lines.append("מידע תיאורי, לא המלצה. לכבות את הסיכום: /monthly off" if he
                 else "Descriptive information, not a recommendation. To turn this off: /monthly off")
    return "\n".join(lines)


def current_month(now: datetime) -> str:
    return now.strftime("%Y-%m")
