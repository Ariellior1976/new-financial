"""Shared account state: who may read and write it, what is accepted, and how alerts are sent.

Run from stock_screener_app: python -m pytest tests -q
Telegram and Yahoo are replaced by fakes; no network is used.
"""
import copy
import json
import os
import tempfile

import pytest

os.environ["TELEGRAM_BOT_TOKEN"] = "test-token"
os.environ["ALERTS_DB"] = os.path.join(tempfile.mkdtemp(), "alerts.db")

from fastapi.testclient import TestClient  # noqa: E402

import backend.telegram_alerts as tg  # noqa: E402
from backend.main import app  # noqa: E402

SENT: list[tuple[int, str]] = []
tg.send = lambda chat_id, text: SENT.append((chat_id, text)) or True
tg._bot_username = "test_bot"
client = TestClient(app)


def link(chat_id: int) -> str:
    """A device token linked to chat_id, the way the site and the bot do it."""
    res = tg.create_link()
    code = res["url"].split("start=")[1]
    tg.handle_update({"message": {"chat": {"id": chat_id, "type": "private"}, "text": f"/start {code}"}})
    return res["device_token"]


def auth(token):
    return {"Authorization": f"Bearer {token}"}


RULE = {"id": "r1", "kind": "market_drop", "market": "us", "threshold": 2, "enabled": True,
        "createdAt": "2026-12-06T08:00:00Z", "firedKeys": []}
PORTFOLIO = {
    "version": 1, "createdAt": "2026-12-01T10:00:00Z", "startCash": 100000, "cash": 90000, "shadowCash": 90000,
    "commission": {"pct": 0.1, "minILS": 5},
    "holdings": {"SPY": {"symbol": "SPY", "name": "SPDR S&P 500", "currency": "USD", "market": "us", "kind": "ETF",
                         "qty": 4, "costILS": 10000, "costNative": 2800, "shadowUnits": 1.2}},
    "trades": [{"id": "t1", "at": "2026-12-01T10:05:00Z", "side": "buy", "symbol": "SPY", "name": "SPDR S&P 500",
                "qty": 4, "price": 700, "currency": "USD", "usdIls": 3.57, "feeILS": 10, "totalILS": 10000}],
    "snapshots": [{"date": "2026-12-01", "value": 100000, "shadow": 100000}],
}
STATE = {"rules": [RULE], "portfolio": PORTFOLIO}


def put(token, base, state=STATE, **extra):
    return client.put("/api/account/state", headers=auth(token), json={"base_version": base, "state": state, **extra})


@pytest.fixture(autouse=True)
def _reset():
    SENT.clear()
    tg._put_times.clear()


def test_requires_a_known_linked_device():
    assert client.get("/api/account/state").status_code == 401
    assert client.get("/api/account/state", headers=auth("not-a-real-token")).status_code == 401
    pending = tg.create_link()["device_token"]          # created, Start not pressed yet
    assert client.get("/api/account/state", headers=auth(pending)).status_code == 403
    assert put(pending, 0).status_code == 403


def test_devices_of_one_chat_share_state_and_other_chats_do_not():
    a, b = link(1001), link(1001)
    other = link(2002)
    assert "מכשיר נוסף חובר" in SENT[-2][1]             # second device of chat 1001 was told
    assert put(a, 0).json()["version"] == 1
    got = client.get("/api/account/state", headers=auth(b)).json()
    assert got["version"] == 1 and got["state"]["rules"][0]["id"] == "r1" and got["devices"] == 2
    mine = client.get("/api/account/state", headers=auth(other)).json()
    assert mine["state"] is None and mine["version"] == 0
    # The other chat writes its own account; chat 1001 is untouched.
    assert put(other, 0, {"rules": [], "portfolio": None}).status_code == 200
    assert client.get("/api/account/state", headers=auth(a)).json()["state"]["rules"][0]["id"] == "r1"


def test_stale_version_is_refused_with_the_current_state():
    a, b = link(3003), link(3003)
    assert put(a, 0).status_code == 200
    res = put(b, 0, {"rules": [], "portfolio": None})
    assert res.status_code == 409
    assert res.json()["current"]["version"] == 1 and res.json()["current"]["state"]["rules"][0]["id"] == "r1"
    assert put(b, 1, {"rules": [], "portfolio": None}).json()["version"] == 2


@pytest.mark.parametrize("mutate", [
    lambda s: s["rules"][0].update(role="admin"),                 # unexpected property
    lambda s: s["rules"][0].update(threshold="12abc"),            # partial number
    lambda s: s["rules"][0].update(threshold=True),               # bool is not a number
    lambda s: s["rules"][0].update(kind="buy_now"),
    lambda s: s["rules"][0].update(symbol="../../etc"),
    lambda s: s["portfolio"]["holdings"]["SPY"].update(qty=-1),
    lambda s: s["portfolio"]["trades"][0].update(side="short"),
    lambda s: s.update(extra=1),
    lambda s: s["rules"].append(dict(s["rules"][0])),            # duplicate id
])
def test_invalid_state_is_rejected_without_writing(mutate):
    a = link(4004)
    before = client.get("/api/account/state", headers=auth(a)).json()["version"]
    bad = copy.deepcopy(STATE)
    mutate(bad)
    assert put(a, before, bad).status_code == 400
    assert client.get("/api/account/state", headers=auth(a)).json()["version"] == before


def test_bad_version_extra_body_keys_and_size_limit():
    a = link(5005)
    assert put(a, "0").status_code == 400
    assert put(a, True).status_code == 400
    assert put(a, 0, chat_id=1001).status_code == 400       # cannot name another account
    big = copy.deepcopy(STATE)
    big["portfolio"]["trades"] = big["portfolio"]["trades"] * 1999
    for i, t in enumerate(big["portfolio"]["trades"]):
        big["portfolio"]["trades"][i] = {**t, "id": f"t{i}", "name": "x" * 120}
    assert put(a, 0, big).status_code == 413


def test_rate_limit():
    a = link(6006)
    v = 0
    for _ in range(tg.PUTS_PER_MINUTE):
        v = put(a, v).json()["version"]
    res = put(a, v)
    assert res.status_code == 429 and res.headers["Retry-After"] == "60"


def test_two_devices_get_one_alert_and_both_see_it(monkeypatch):
    a, b = link(7007), link(7007)
    put(a, 0, {"rules": [RULE], "portfolio": None})
    fake = {"quotes": {}, "usd_ils": 3.6, "index": {"us": 1, "il": 1}, "benchmarks": {
        "us": {"symbol": "^GSPC", "he": "S&P 500", "en": "S&P 500"}, "il": {"symbol": "^TA125.TA", "he": "ת״א 125", "en": "TA-125"}},
        "index_change": {"us": -2.5, "il": 0.1}, "index_as_of": {"us": "2026-12-04", "il": "2026-12-04"}}
    monkeypatch.setattr(tg.md, "get_quotes", lambda syms: fake)
    SENT.clear()
    tg.check_all()
    tg.check_all()                                           # same event: not sent again
    to_chat = [t for c, t in SENT if c == 7007]
    assert len(to_chat) == 1 and "S&P 500" in to_chat[0]
    for token in (a, b):
        fired = client.get("/api/telegram/status", headers=auth(token)).json()["fired"]
        assert [f["key"] for f in fired] == ["mkt:2026-12-04"]


def test_unlinking_one_device_keeps_the_others():
    a, b = link(8008), link(8008)
    put(a, 0)
    SENT.clear()
    client.delete("/api/telegram/link", headers=auth(a))
    assert "עדיין מחוברים" in SENT[-1][1]
    assert client.get("/api/account/state", headers=auth(b)).json()["state"]["rules"][0]["id"] == "r1"
    assert client.get("/api/account/state", headers=auth(a)).status_code == 401


def test_errors_do_not_echo_the_token_or_body():
    a = link(9009)
    bad = copy.deepcopy(STATE)
    bad["rules"][0]["role"] = "admin"
    res = put(a, 0, bad)
    assert a not in res.text and "admin" not in res.text and json.loads(res.text) == {"detail": "invalid request"}


LEARNING = {"answers": {"what-is-investing": [1, 2], "costs": [None, 1]}}


def test_learning_progress_is_shared_between_devices():
    a, b = link(10010), link(10010)
    assert put(a, 0, {**STATE, "learning": LEARNING}).status_code == 200
    got = client.get("/api/account/state", headers=auth(b)).json()
    assert got["state"]["learning"] == LEARNING


def test_a_page_without_learning_does_not_erase_it():
    a = link(11011)
    v = put(a, 0, {**STATE, "learning": LEARNING}).json()["version"]
    assert put(a, v, STATE).status_code == 200              # an older page sends rules and portfolio only
    assert client.get("/api/account/state", headers=auth(a)).json()["state"]["learning"] == LEARNING


@pytest.mark.parametrize("learning", [
    {"answers": {"costs": ["1"]}},                           # string option
    {"answers": {"costs": [True]}},                          # bool is not an option
    {"answers": {"costs": [1.5]}},
    {"answers": {"costs": [10]}},                            # out of range
    {"answers": {"../etc": [1]}},                            # bad lesson id
    {"answers": {"costs": [0] * 11}},                        # too many questions
    {"answers": {f"l{i}": [0] for i in range(61)}},          # too many lessons
    {"answers": {}, "extra": 1},
    {"answers": []},
])
def test_invalid_learning_is_rejected(learning):
    a = link(12012)
    assert put(a, 0, {**STATE, "learning": learning}).status_code == 400
    assert client.get("/api/account/state", headers=auth(a)).json()["version"] == 0
