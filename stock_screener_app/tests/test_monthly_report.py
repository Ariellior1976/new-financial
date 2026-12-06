"""The monthly Telegram summary: the text, the bot commands and the once-a-month job.

Run from stock_screener_app: python -m pytest tests -q
Telegram and market data are replaced by fakes; no network is used.
"""
import copy
import json
import os
import re
import tempfile
from datetime import date, datetime

import pytest

os.environ.setdefault("TELEGRAM_BOT_TOKEN", "test-token")
os.environ.setdefault("ALERTS_DB", os.path.join(tempfile.mkdtemp(), "alerts.db"))

import backend.telegram_alerts as tg  # noqa: E402
from backend import market_data as md  # noqa: E402
from backend import monthly_report as mr  # noqa: E402
from backend import security  # noqa: E402
from backend.lesson_keys import LESSONS  # noqa: E402

SENT: list[tuple[int, str]] = []
HERE = os.path.dirname(__file__)

PORTFOLIO = {
    "version": 1, "createdAt": "2026-10-01T10:00:00Z", "startCash": 100000, "cash": 80000, "shadowCash": 80000,
    "commission": {"pct": 0.1, "minILS": 5},
    "holdings": {
        "AAPL": {"symbol": "AAPL", "name": "Apple", "currency": "USD", "market": "us", "kind": "EQUITY",
                 "qty": 10, "costILS": 10000, "costNative": 2700, "shadowUnits": 0.5},
        "SPY": {"symbol": "SPY", "name": "SPDR S&P 500", "currency": "USD", "market": "us", "kind": "ETF",
                "qty": 4, "costILS": 10000, "costNative": 2800, "shadowUnits": 0.5},
    },
    "trades": [{"id": "t1", "at": "2026-10-01T10:05:00Z", "side": "buy", "symbol": "AAPL", "name": "Apple",
                "qty": 10, "price": 270, "currency": "USD", "usdIls": 3.7, "feeILS": 10, "totalILS": 10000}],
    "snapshots": [{"date": "2026-10-01", "value": 100000, "shadow": 100000},
                  {"date": "2026-11-01", "value": 101000, "shadow": 100500}],
}
# 10 * 300 * 3.5 + 4 * 700 * 3.5 = 10500 + 9800, plus 80000 cash
MARKET = {"quotes": {"AAPL": {"price": 300, "currency": "USD"}, "SPY": {"price": 700, "currency": "USD"}},
          "usd_ils": 3.5, "index": {"us": 6000, "il": 3000}}
LEARNING = {"answers": {"what-is-investing": [1, 1], "order-of-things": [1, 1]}}  # the second has a wrong answer
STATE = {"rules": [], "portfolio": PORTFOLIO, "learning": LEARNING}
TODAY = date(2026, 12, 1)


def test_lesson_keys_match_the_site():
    """backend/lesson_keys.py must follow frontend/src/learn/lessons.ts: same ids, titles and right answers."""
    src = open(os.path.join(HERE, "..", "frontend", "src", "learn", "lessons.ts"), encoding="utf-8").read()
    ids = re.findall(r"^\s{4}id: '([a-z0-9-]+)',", src, re.M)
    assert ids == [l["id"] for l in LESSONS]
    for l in LESSONS:
        block = src[src.index(f"id: '{l['id']}'"):]
        nxt = re.search(r"^\s{4}id: '", block[10:], re.M)
        block = block[:nxt.start() + 10] if nxt else block
        assert f"he: '{l['he']}'" in block or f'he: "{l["he"]}"' in block, l["id"]
        assert [int(x) for x in re.findall(r"correct: (\d+)", block)] == l["correct"], l["id"]


def test_report_text():
    text = mr.build_report(STATE, MARKET, {"AAPL": "2026-12-20", "SPY": "2026-12-10"}, "he", TODAY, {"AAPL"})
    assert text.startswith("סיכום חודשי, נובמבר")
    assert "100,300 ₪" in text and "+0.3%" in text
    # index: 80000 + 1.0 unit * 6000 * 3.5 = 101000
    assert "אותו כסף במדד, באותם ימים: +1.0%." in text
    # month: against the 1.11 snapshot
    assert "בחודש האחרון: התיק -0.7%, המדד +0.5%." in text
    assert 'שיעורים: 1 מתוך 10. הבא בתור: "מה עושים לפני הבורסה".' in text
    assert "AAPL: 20.12 (משוער)" in text
    assert "SPY" not in text.split("דוחות קרובים")[1]  # funds have no report dates
    assert text.rstrip().endswith("/monthly off")
    for word in ("קנה", "מכור", "כדאי", "המלצה:"):
        assert word not in text


def test_report_edges():
    assert mr.build_report({"rules": [], "portfolio": None}, MARKET, {}, "he", TODAY) is None
    only_lessons = {"rules": [], "portfolio": None, "learning": {"answers": {l["id"]: l["correct"] for l in LESSONS}}}
    text = mr.build_report(only_lessons, None, {}, "he", TODAY)
    assert "עוד לא קנית בו כלום" in text and "סיימת את כל 10 השיעורים" in text
    no_prices = mr.build_report(STATE, None, {}, "he", TODAY)
    assert "אין כרגע מחירים" in no_prices and "דוחות קרובים" not in no_prices
    # report dates far away or in the past are left out
    text = mr.build_report(STATE, MARKET, {"AAPL": "2027-02-20"}, "he", TODAY)
    assert "דוחות קרובים" not in text
    en = mr.build_report(STATE, MARKET, {"AAPL": "2026-12-20"}, "en", TODAY)
    assert en.startswith("Monthly summary, November") and "AAPL: Dec 20" in en


# ---------------------------------------------------------------- bot and job

@pytest.fixture
def bot(monkeypatch):
    SENT.clear()
    monkeypatch.setattr(tg, "send", lambda chat_id, text: SENT.append((chat_id, text)) or True)
    monkeypatch.setattr(tg, "_bot_username", "test_bot")
    monkeypatch.setattr(md, "get_quotes", lambda syms: copy.deepcopy(
        {**MARKET, "quotes": {s: q for s, q in MARKET["quotes"].items() if s in syms}}))
    monkeypatch.setattr(security, "get_earnings",
                        lambda syms: {"earnings": {s: "2026-12-20" for s in syms}, "estimated": []})
    return SENT


def say(chat_id, text):
    tg.handle_update({"message": {"chat": {"id": chat_id, "type": "private"}, "text": text}})


def link_with_state(chat_id, state):
    res = tg.create_link()
    say(chat_id, "/start " + res["url"].split("start=")[1])
    with tg._db() as conn:
        conn.execute("UPDATE accounts SET state_json = ? WHERE chat_id = ?", (json.dumps(state), chat_id))
        if not conn.execute("SELECT 1 FROM accounts WHERE chat_id = ?", (chat_id,)).fetchone():
            conn.execute("INSERT INTO accounts (chat_id, state_json) VALUES (?, ?)", (chat_id, json.dumps(state)))


def test_report_command(bot):
    say(7001, "/report")
    assert bot[-1] == (7001, "הצ'אט הזה לא מחובר לאתר.")
    link_with_state(7001, STATE)
    bot.clear()
    say(7001, "/report")
    assert "סיכום חודשי" in bot[-1][1] and "AAPL: 20.12" in bot[-1][1]
    link_with_state(7002, {"rules": [], "portfolio": None})
    say(7002, "/report")
    assert bot[-1][1].startswith("אין עדיין מה לסכם")


def test_monthly_job_once_and_off(bot):
    link_with_state(7101, STATE)
    link_with_state(7102, STATE)
    say(7102, "/monthly off")
    assert "כבוי" in bot[-1][1]
    bot.clear()

    tg.send_monthly(datetime(2026, 12, 4, 9, 7, tzinfo=tg.TZ))  # not one of the first days
    assert not [c for c, _ in bot if c in (7101, 7102)]

    tg.send_monthly(datetime(2026, 12, 1, 9, 7, tzinfo=tg.TZ))
    tg.send_monthly(datetime(2026, 12, 2, 9, 7, tzinfo=tg.TZ))  # already sent this month
    assert [c for c, _ in bot if c in (7101, 7102)] == [7101]

    say(7102, "/monthly on")
    bot.clear()
    tg.send_monthly(datetime(2026, 12, 3, 9, 7, tzinfo=tg.TZ))
    assert [c for c, _ in bot if c in (7101, 7102)] == [7102]
    tg.send_monthly(datetime(2027, 1, 1, 9, 7, tzinfo=tg.TZ))
    assert sorted(c for c, _ in bot if c in (7101, 7102)) == [7101, 7102, 7102]


def test_help_lists_the_commands():
    assert "/report" in tg.HELP_HE and "/monthly off" in tg.HELP_HE
