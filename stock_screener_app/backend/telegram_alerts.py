"""Alerts by Telegram, without user accounts.

How a browser gets linked:
1. The browser asks for a link (POST /api/telegram/link) and gets a secret device token,
   which it keeps in localStorage, plus a t.me deep link with a one-time code.
2. The user opens the link and presses Start; the bot receives "/start <code>" and stores
   that chat for the device. Only a hash of the device token is stored.
3. The browser sends its alert rules (and a summary of the virtual portfolio) whenever they change.
4. Every few minutes the server checks the rules of every linked device and sends what fired.

Configuration (environment):
  TELEGRAM_BOT_TOKEN  token from @BotFather. Without it the feature reports itself as not configured.
  TELEGRAM_API_BASE   optional, defaults to https://api.telegram.org (overridable for tests).
  TELEGRAM_DELETE_WEBHOOK  optional, "1" removes a webhook already set on the bot (it blocks polling).
  ALERTS_DB           optional path of the SQLite file, defaults to backend/data/alerts.db.
"""
from __future__ import annotations

import hashlib
import hmac
import json
import os
import secrets
import sqlite3
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import date, datetime
from zoneinfo import ZoneInfo

from backend import account_state
from backend import alert_rules
from backend import market_data as md
from backend import monthly_report

API_BASE = os.environ.get("TELEGRAM_API_BASE", "https://api.telegram.org").rstrip("/")
DB_PATH = os.environ.get("ALERTS_DB", os.path.join(os.path.dirname(__file__), "data", "alerts.db"))
CODE_TTL = 15 * 60
MAX_PENDING_PER_HOUR = 500

_lock = threading.Lock()
_bot_username: str | None = None
_poller: threading.Thread | None = None
# Set when Telegram refuses getUpdates (409): a webhook is set on the bot, or another
# program is already polling it. Messages to the bot (such as Start) then never reach us.
_conflict: str | None = None


def _token() -> str | None:
    return os.environ.get("TELEGRAM_BOT_TOKEN") or None


def configured() -> bool:
    return _token() is not None


def _hash(device_token: str) -> str:
    return hashlib.sha256(device_token.encode()).hexdigest()


# ---------------------------------------------------------------- storage

def _db() -> sqlite3.Connection:
    os.makedirs(os.path.dirname(DB_PATH), exist_ok=True)
    conn = sqlite3.connect(DB_PATH, timeout=10)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode = WAL")  # the poller thread and API requests write together
    conn.execute("""CREATE TABLE IF NOT EXISTS devices (
        token_hash TEXT PRIMARY KEY,
        chat_id INTEGER,
        lang TEXT DEFAULT 'he',
        link_code TEXT,
        code_expires REAL,
        created_at REAL,
        linked_at REAL,
        rules_json TEXT DEFAULT '[]',
        portfolio_json TEXT
    )""")
    conn.execute("CREATE INDEX IF NOT EXISTS devices_code ON devices(link_code)")
    conn.execute("""CREATE TABLE IF NOT EXISTS fired (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        token_hash TEXT,
        rule_id TEXT,
        key TEXT,
        at TEXT,
        symbol TEXT,
        title_json TEXT,
        body_json TEXT,
        delivered INTEGER DEFAULT 0
    )""")
    conn.execute("CREATE INDEX IF NOT EXISTS fired_device ON fired(token_hash, id)")
    # One account per Telegram chat: every device linked to the chat shares its rules and portfolio.
    conn.execute("""CREATE TABLE IF NOT EXISTS accounts (
        chat_id INTEGER PRIMARY KEY,
        lang TEXT DEFAULT 'he',
        version INTEGER NOT NULL DEFAULT 0,
        state_json TEXT,
        rules_json TEXT DEFAULT '[]',
        portfolio_json TEXT,
        updated REAL
    )""")
    cols = {r[1] for r in conn.execute("PRAGMA table_info(fired)")}
    if "chat_id" not in cols:
        conn.execute("ALTER TABLE fired ADD COLUMN chat_id INTEGER")
    conn.execute("CREATE INDEX IF NOT EXISTS fired_chat ON fired(chat_id, id)")
    acols = {r[1] for r in conn.execute("PRAGMA table_info(accounts)")}
    if "monthly_off" not in acols:
        conn.execute("ALTER TABLE accounts ADD COLUMN monthly_off INTEGER DEFAULT 0")
    if "monthly_sent" not in acols:
        conn.execute("ALTER TABLE accounts ADD COLUMN monthly_sent TEXT")
    return conn


def create_link() -> dict | None:
    """New device token and one-time code. The caller shows the deep link."""
    if not configured():
        return None
    username = bot_username()
    if not username:
        return None
    device_token = secrets.token_urlsafe(32)
    code = secrets.token_urlsafe(12)
    now = time.time()
    with _lock, _db() as conn:
        recent = conn.execute("SELECT COUNT(*) FROM devices WHERE chat_id IS NULL AND created_at > ?", (now - 3600,)).fetchone()[0]
        if recent >= MAX_PENDING_PER_HOUR:
            return None
        conn.execute("DELETE FROM devices WHERE chat_id IS NULL AND code_expires < ?", (now - 86400,))
        conn.execute("INSERT INTO devices (token_hash, link_code, code_expires, created_at) VALUES (?, ?, ?, ?)",
                     (_hash(device_token), code, now + CODE_TTL, now))
    return {"device_token": device_token, "url": f"https://t.me/{username}?start={code}", "bot": username, "expires_in": CODE_TTL}


def _device(conn, device_token: str, restore: str | None = None):
    if not device_token or len(device_token) > 100:
        return None
    d = conn.execute("SELECT * FROM devices WHERE token_hash = ?", (_hash(device_token),)).fetchone()
    if d is None and restore:
        d = _restore(conn, device_token, restore)
    return d


# ---------------------------------------------------------------- surviving a lost database
# On hosts without a persistent disk (Render's free plan) the SQLite file is gone after every
# restart. A linked browser keeps a signed "restore" note (chat id + language, bound to its device
# token), and sends it back; if the server no longer knows the device, it recreates it from the
# note. Only this server can sign one, and a note is useless without the device token it is bound to.

def _restore_sig(token_hash: str, chat_id: int, lang: str) -> str:
    key = hashlib.sha256(b"alpha-restore:" + (_token() or "").encode()).digest()
    return hmac.new(key, f"{token_hash}|{chat_id}|{lang}".encode(), hashlib.sha256).hexdigest()[:32]


def _restore_note(d) -> str | None:
    if d["chat_id"] is None:
        return None
    lang = d["lang"] or "he"
    return f"{d['chat_id']}.{lang}.{_restore_sig(d['token_hash'], d['chat_id'], lang)}"


def _restore(conn, device_token: str, note: str):
    try:
        chat_s, lang, sig = note.strip()[:120].split(".")
        chat_id = int(chat_s)
    except ValueError:
        return None
    if lang not in ("he", "en"):
        return None
    th = _hash(device_token)
    if not hmac.compare_digest(sig, _restore_sig(th, chat_id, lang)):
        return None
    now = time.time()
    conn.execute("INSERT OR IGNORE INTO devices (token_hash, chat_id, lang, created_at, linked_at) VALUES (?, ?, ?, ?, ?)",
                 (th, chat_id, lang, now, now))
    print("[telegram] restored a linked device from its browser")
    return conn.execute("SELECT * FROM devices WHERE token_hash = ?", (th,)).fetchone()


def status(device_token: str, since_id: int = 0, restore: str | None = None) -> dict:
    if not configured():
        return {"configured": False}
    with _lock, _db() as conn:
        known_before = conn.execute("SELECT 1 FROM devices WHERE token_hash = ?", (_hash(device_token),)).fetchone() is not None
        d = _device(conn, device_token, restore)
        if not d:
            return {"configured": True, "linked": False, "known": False, "receiving": _conflict is None}
        rows = [] if d["chat_id"] is None else conn.execute(
            "SELECT * FROM fired WHERE chat_id = ? AND id > ? ORDER BY id DESC LIMIT 50", (d["chat_id"], since_id)).fetchall()
    fired = [{"id": r["id"], "rule_id": r["rule_id"], "key": r["key"], "at": r["at"], "symbol": r["symbol"],
              "title": json.loads(r["title_json"]), "body": json.loads(r["body_json"])} for r in rows]
    return {"configured": True, "known": True, "linked": d["chat_id"] is not None, "bot": bot_username(),
            "receiving": _conflict is None, "fired": fired, "restore": _restore_note(d), "restored": not known_before, "lang": d["lang"] or "he"}


def _merge_alert_rules(clean: list[dict], old_json: str | None) -> list[dict]:
    """Keep keys the server already alerted, so a rule never fires twice across both channels.
    A browser re-arms a one-shot price rule by raising its "rearm" counter."""
    old = {r["id"]: r for r in json.loads(old_json or "[]")}
    for r in clean:
        o = old.get(r["id"])
        if not o or r["rearm"] > o.get("rearm", 0):
            continue
        r["firedKeys"] = sorted(set(r["firedKeys"]) | set(o["firedKeys"]))[-50:]
        if r["kind"] in alert_rules.ONE_SHOT and f"hit:{alert_rules._num_key(r['threshold'])}" in r["firedKeys"]:
            r["enabled"] = False
    return clean


def _store_alert_rules(conn, chat_id: int, rules, portfolio_summary, lang: str):
    """The account's copy of the rules that check_all evaluates."""
    conn.execute("INSERT OR IGNORE INTO accounts (chat_id, lang, updated) VALUES (?, ?, ?)", (chat_id, lang, time.time()))
    old = conn.execute("SELECT rules_json FROM accounts WHERE chat_id = ?", (chat_id,)).fetchone()
    clean = _merge_alert_rules(alert_rules.clean_rules(rules), old["rules_json"])
    pf = alert_rules.clean_portfolio(portfolio_summary)
    conn.execute("UPDATE accounts SET rules_json = ?, portfolio_json = ?, lang = ? WHERE chat_id = ?",
                 (json.dumps(clean), json.dumps(pf) if pf else None, lang, chat_id))


def sync(device_token: str, rules, portfolio, lang: str, restore: str | None = None) -> bool:
    """Older browsers: rules and a portfolio summary only. A device that is not linked yet keeps
    them on its own row until Start links it to a chat."""
    lang = "en" if lang == "en" else "he"
    with _lock, _db() as conn:
        d = _device(conn, device_token, restore)
        if not d:
            return False
        if d["chat_id"] is None:
            conn.execute("UPDATE devices SET rules_json = ?, portfolio_json = ?, lang = ? WHERE token_hash = ?",
                         (json.dumps(alert_rules.clean_rules(rules)), json.dumps(alert_rules.clean_portfolio(portfolio)),
                          lang, d["token_hash"]))
        else:
            _store_alert_rules(conn, d["chat_id"], rules, portfolio, lang)
    return True


# ---------------------------------------------------------------- shared state (all devices of a chat)

_put_times: dict[str, list[float]] = {}
PUTS_PER_MINUTE = 30


class NotLinked(Exception):
    pass


class Conflict(Exception):
    def __init__(self, current: dict):
        self.current = current


class RateLimited(Exception):
    pass


def _linked_device(conn, device_token: str, restore: str | None):
    d = _device(conn, device_token, restore)
    if not d:
        raise PermissionError("unknown device")
    if d["chat_id"] is None:
        raise NotLinked()
    return d


def _state_of(conn, chat_id: int) -> dict:
    a = conn.execute("SELECT version, state_json, updated FROM accounts WHERE chat_id = ?", (chat_id,)).fetchone()
    if not a or not a["state_json"]:
        return {"version": a["version"] if a else 0, "state": None, "updated": a["updated"] if a else None}
    return {"version": a["version"], "state": json.loads(a["state_json"]), "updated": a["updated"]}


def get_state(device_token: str, restore: str | None = None) -> dict:
    with _lock, _db() as conn:
        d = _linked_device(conn, device_token, restore)
        st = _state_of(conn, d["chat_id"])
        st["devices"] = conn.execute("SELECT COUNT(*) FROM devices WHERE chat_id = ?", (d["chat_id"],)).fetchone()[0]
        return st


def put_state(device_token: str, base_version, raw_state, lang: str, restore: str | None = None) -> dict:
    """Replace the account's state if base_version is still current; otherwise Conflict with the current state.
    The version check and the write are one UPDATE, so two devices cannot both win."""
    if isinstance(base_version, bool) or not isinstance(base_version, int) or not 0 <= base_version < 2**31:
        raise account_state.Invalid("base_version")
    state = account_state.clean_state(raw_state)
    lang = "en" if lang == "en" else "he"
    th = _hash(device_token)
    now = time.time()
    recent = [t for t in _put_times.get(th, []) if t > now - 60]
    if len(recent) >= PUTS_PER_MINUTE:
        raise RateLimited()
    _put_times[th] = recent + [now]
    with _lock, _db() as conn:
        d = _linked_device(conn, device_token, restore)
        chat = d["chat_id"]
        conn.execute("INSERT OR IGNORE INTO accounts (chat_id, lang, updated) VALUES (?, ?, ?)", (chat, lang, now))
        if "learning" not in state:
            # An older page that does not know about learning progress must not erase it.
            row = conn.execute("SELECT state_json FROM accounts WHERE chat_id = ?", (chat,)).fetchone()
            kept = (json.loads(row[0]) if row and row[0] else {}).get("learning")
            if kept is not None:
                state["learning"] = kept
        cur = conn.execute("UPDATE accounts SET state_json = ?, version = version + 1, updated = ?, lang = ? "
                           "WHERE chat_id = ? AND version = ?",
                           (json.dumps(state, ensure_ascii=False), now, lang, chat, base_version))
        if cur.rowcount != 1:
            raise Conflict(_state_of(conn, chat))
        _store_alert_rules(conn, chat, state["rules"], account_state.portfolio_summary(state["portfolio"]), lang)
        return {"version": base_version + 1, "updated": now}


def unlink(device_token: str) -> bool:
    with _lock, _db() as conn:
        d = _device(conn, device_token)
        if not d:
            return False
        conn.execute("DELETE FROM devices WHERE token_hash = ?", (d["token_hash"],))
        left = 0 if d["chat_id"] is None else conn.execute(
            "SELECT COUNT(*) FROM devices WHERE chat_id = ?", (d["chat_id"],)).fetchone()[0]
    if d["chat_id"] and left:
        send(d["chat_id"], f"מכשיר אחד נותק מהאתר. {left} מכשירים עדיין מחוברים, וההתראות ממשיכות." if d["lang"] != "en"
             else f"One device was disconnected. {left} still linked; alerts continue.")
    elif d["chat_id"]:
        send(d["chat_id"], "החיבור לאתר נותק. לא יישלחו יותר התראות לצ'אט הזה." if d["lang"] != "en"
             else "Disconnected from the site. No more alerts will be sent here.")
    return True


def send_test(device_token: str) -> bool:
    with _db() as conn:
        d = _device(conn, device_token)
    if not d or not d["chat_id"]:
        return False
    return send(d["chat_id"], "הודעת בדיקה: ההתראות מהאתר יגיעו לכאן." if d["lang"] != "en"
                else "Test message: alerts from the site will arrive here.")


# ---------------------------------------------------------------- Telegram API

def _call(method: str, params: dict | None = None, timeout: float = 15):
    token = _token()
    if not token:
        return None
    url = f"{API_BASE}/bot{token}/{method}"
    data = urllib.parse.urlencode(params or {}).encode()
    try:
        with urllib.request.urlopen(urllib.request.Request(url, data=data), timeout=timeout) as resp:
            body = json.loads(resp.read().decode())
            return body.get("result") if body.get("ok") else None
    except urllib.error.HTTPError as e:
        if e.code == 403:  # the user blocked the bot
            return {"blocked": True}
        if e.code == 409 and method == "getUpdates":
            global _conflict
            try:
                desc = json.loads(e.read().decode()).get("description", "")
            except Exception:
                desc = ""
            if _conflict is None:
                print("[telegram] getUpdates refused (409): " + (desc or "conflict") + ". "
                      "The bot has a webhook or another program is polling it, so link requests cannot arrive. "
                      "Stop the other program, or remove the webhook (deleteWebhook), or set TELEGRAM_DELETE_WEBHOOK=1.")
            _conflict = desc or "conflict"
            return None
        print(f"[telegram] {method} failed: HTTP {e.code}")
    except Exception as e:
        print(f"[telegram] {method} failed: {type(e).__name__}")
    return None


def bot_username() -> str | None:
    global _bot_username
    if _bot_username is None and configured():
        me = _call("getMe")
        if isinstance(me, dict) and me.get("username"):
            _bot_username = me["username"]
    return _bot_username


def send(chat_id: int, text: str) -> bool:
    res = _call("sendMessage", {"chat_id": chat_id, "text": text, "disable_web_page_preview": "true"})
    if isinstance(res, dict) and res.get("blocked"):
        with _lock, _db() as conn:
            conn.execute("UPDATE devices SET chat_id = NULL WHERE chat_id = ?", (chat_id,))
        return False
    return res is not None


HELP_HE = ("הבוט שולח התראות שהגדרת באתר.\n"
           "/status: אילו התראות פעילות\n"
           "/report: הסיכום החודשי עכשיו (התיק מול המדד, שיעורים, דוחות קרובים)\n"
           "/monthly off: בלי סיכום חודשי. /monthly on: להחזיר\n"
           "/stop: ניתוק הצ'אט מהאתר\n\n"
           "ההתראות מתארות מה קרה בשוק ואינן ייעוץ השקעות.")


def handle_update(u: dict):
    msg = u.get("message") or {}
    chat = msg.get("chat") or {}
    text = (msg.get("text") or "").strip()
    chat_id = chat.get("id")
    if not chat_id or chat.get("type") != "private" or not text.startswith("/"):
        return
    cmd, _, arg = text.partition(" ")
    cmd = cmd.split("@")[0].lower()

    if cmd == "/start":
        if not arg:
            send(chat_id, "כדי לחבר את הצ'אט, פתחו את חלון ההתראות באתר ולחצו 'חיבור לטלגרם'.\n\n" + HELP_HE)
            return
        now = time.time()
        others = 0
        with _lock, _db() as conn:
            d = conn.execute("SELECT * FROM devices WHERE link_code = ?", (arg.strip()[:40],)).fetchone()
            if not d or (d["code_expires"] or 0) < now:
                d = None
            else:
                conn.execute("UPDATE devices SET chat_id = ?, linked_at = ?, link_code = NULL, code_expires = NULL WHERE token_hash = ?",
                             (chat_id, now, d["token_hash"]))
                a = conn.execute("SELECT rules_json FROM accounts WHERE chat_id = ?", (chat_id,)).fetchone()
                if (not a or a["rules_json"] in (None, "[]")) and d["rules_json"] not in (None, "[]"):
                    _store_alert_rules(conn, chat_id, json.loads(d["rules_json"]),
                                       json.loads(d["portfolio_json"]) if d["portfolio_json"] else None, d["lang"] or "he")
                others = conn.execute("SELECT COUNT(*) FROM devices WHERE chat_id = ? AND token_hash != ?",
                                      (chat_id, d["token_hash"])).fetchone()[0]
        if d and others:
            send(chat_id, f"מכשיר נוסף חובר. ההתראות, התיק הווירטואלי וההתקדמות בשיעורים משותפים עכשיו ל-{others + 1} מכשירים.\n\n" + HELP_HE)
        elif d:
            send(chat_id, "מחובר. מעכשיו ההתראות שהגדרת באתר יישלחו לכאן, גם כשהאתר סגור. הבדיקה רצה כל 5 דקות.\n\n" + HELP_HE)
        else:
            send(chat_id, "הקישור לא תקף או שפג תוקפו (15 דקות). אפשר לבקש קישור חדש בחלון ההתראות באתר.")

    elif cmd == "/stop":
        with _lock, _db() as conn:
            n = conn.execute("UPDATE devices SET chat_id = NULL WHERE chat_id = ?", (chat_id,)).rowcount
        send(chat_id, "נותק. לא יישלחו יותר התראות לכאן." if n else "הצ'אט הזה לא מחובר לאתר.")

    elif cmd == "/status":
        with _db() as conn:
            n = conn.execute("SELECT COUNT(*) FROM devices WHERE chat_id = ?", (chat_id,)).fetchone()[0]
            a = conn.execute("SELECT rules_json FROM accounts WHERE chat_id = ?", (chat_id,)).fetchone()
        rules = [r for r in json.loads((a and a["rules_json"]) or "[]") if r["enabled"]]
        if not n:
            send(chat_id, "הצ'אט הזה לא מחובר לאתר.")
        elif not rules:
            send(chat_id, "מחובר, אבל אין התראות פעילות. אפשר להוסיף אותן בחלון ההתראות באתר.")
        else:
            send(chat_id, "התראות פעילות:\n" + "\n".join(f"• {describe(r)}" for r in rules)
                 + (f"\n\nמכשירים מחוברים: {n}" if n > 1 else ""))

    elif cmd == "/report":
        with _db() as conn:
            n = conn.execute("SELECT COUNT(*) FROM devices WHERE chat_id = ?", (chat_id,)).fetchone()[0]
        if not n:
            send(chat_id, "הצ'אט הזה לא מחובר לאתר.")
            return
        text = report_for(chat_id)
        send(chat_id, text or "אין עדיין מה לסכם: אין קניות בתיק הווירטואלי ואין תשובות בשיעורים. "
                              "אחרי שתתחילו באתר, הסיכום יופיע כאן.")

    elif cmd == "/monthly":
        want = arg.strip().lower()
        if want not in ("on", "off"):
            send(chat_id, "/monthly off: בלי סיכום חודשי\n/monthly on: להחזיר אותו")
            return
        with _lock, _db() as conn:
            n = conn.execute("SELECT COUNT(*) FROM devices WHERE chat_id = ?", (chat_id,)).fetchone()[0]
            if n:
                conn.execute("INSERT OR IGNORE INTO accounts (chat_id, updated) VALUES (?, ?)", (chat_id, time.time()))
                conn.execute("UPDATE accounts SET monthly_off = ? WHERE chat_id = ?", (1 if want == "off" else 0, chat_id))
        if not n:
            send(chat_id, "הצ'אט הזה לא מחובר לאתר.")
        elif want == "off":
            send(chat_id, "הסיכום החודשי כבוי. ההתראות ממשיכות כרגיל. אפשר להחזיר אותו עם /monthly on.")
        else:
            send(chat_id, "הסיכום החודשי פעיל. הוא נשלח בתחילת כל חודש. אפשר לקבל אותו עכשיו עם /report.")

    elif cmd == "/help":
        send(chat_id, HELP_HE)


def describe(r: dict) -> str:
    s, t = (r.get("symbol") or "").replace(".TA", ""), alert_rules._num_key(r["threshold"])
    return {
        "price_above": f"{s} עולה מעל {alert_rules._money(r['threshold'], r.get('currency'), 'he')}",
        "price_below": f"{s} יורדת מתחת ל-{alert_rules._money(r['threshold'], r.get('currency'), 'he')}",
        "daily_move": f"{s} זזה ביום ב-{t}% או יותר",
        "earnings_soon": f"{s}: דוח רבעוני בעוד {t} ימים או פחות",
        "portfolio_drawdown": f"התיק הווירטואלי יורד ב-{t}% מהשיא",
        "market_drop": f"מדד {'ת״א 125' if r.get('market') == 'il' else 'S&P 500'} יורד ב-{t}% או יותר ביום",
    }[r["kind"]]


def _poll_loop():
    offset = 0
    while True:
        updates = _call("getUpdates", {"offset": offset, "timeout": 25, "allowed_updates": '["message"]'}, timeout=35)
        if not isinstance(updates, list):
            time.sleep(30 if _conflict else 5)
            continue
        _clear_conflict()
        for u in updates:
            offset = max(offset, u.get("update_id", 0) + 1)
            try:
                handle_update(u)
            except Exception as e:
                print(f"[telegram] update failed: {type(e).__name__}: {e}")


def _clear_conflict():
    global _conflict
    if _conflict:
        print("[telegram] receiving updates again")
    _conflict = None


def start_polling():
    """Long polling, so no public webhook URL is needed. One poller per process."""
    global _poller
    if not configured() or (_poller and _poller.is_alive()):
        return
    if os.environ.get("TELEGRAM_DELETE_WEBHOOK") == "1":
        info = _call("getWebhookInfo")
        if isinstance(info, dict) and info.get("url"):
            _call("deleteWebhook")
            print("[telegram] removed the bot's webhook so polling can work")
    _poller = threading.Thread(target=_poll_loop, name="telegram-poller", daemon=True)
    _poller.start()
    print(f"[telegram] polling as @{bot_username()}")


# ---------------------------------------------------------------- staying awake

def keepalive_url() -> str | None:
    """Render's free plan stops a service after about 15 minutes without requests, and then the
    periodic check stops too. A request to our own public address every 10 minutes counts as
    traffic. Render sets RENDER_EXTERNAL_URL; KEEPALIVE_URL overrides it, KEEPALIVE=0 turns this off."""
    if os.environ.get("KEEPALIVE") == "0":
        return None
    base = os.environ.get("KEEPALIVE_URL") or os.environ.get("RENDER_EXTERNAL_URL")
    return base.rstrip("/") + "/api/telegram/status" if base else None


def ping_self():
    url = keepalive_url()
    if not url:
        return
    try:
        urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "keepalive"}), timeout=30).read()
    except Exception as e:
        print(f"[telegram] keep-alive request failed: {type(e).__name__}")


# ---------------------------------------------------------------- the periodic check

def check_all():
    if not configured():
        return
    with _db() as conn:
        devices = conn.execute("SELECT a.* FROM accounts a WHERE a.rules_json != '[]' AND EXISTS "
                               "(SELECT 1 FROM devices d WHERE d.chat_id = a.chat_id)").fetchall()
    if not devices:
        return

    parsed = []
    symbols, earn_syms = set(), set()
    for d in devices:
        rules = [r for r in json.loads(d["rules_json"]) if r["enabled"]]
        pf = json.loads(d["portfolio_json"]) if d["portfolio_json"] else None
        if not rules:
            continue
        for r in rules:
            if r["symbol"] and r["kind"] == "earnings_soon":
                earn_syms.add(r["symbol"])
            elif r["symbol"]:
                symbols.add(r["symbol"])
        if pf and any(r["kind"] == "portfolio_drawdown" for r in rules):
            symbols.update(h["symbol"] for h in pf["holdings"])
        parsed.append((d, rules, pf))
    if not parsed:
        return

    quotes, base = {}, None
    syms = sorted(symbols) or [""]
    for i in range(0, len(syms), 40):
        res = md.get_quotes([s for s in syms[i:i + 40] if s])
        quotes.update(res["quotes"])
        base = base or res
    if not base or base["usd_ils"] is None:
        print("[telegram] check skipped: no market data")
        return
    earnings = {}
    if earn_syms:
        from backend import security
        earnings = security.get_earnings(sorted(earn_syms))["earnings"]

    today = date.today().isoformat()
    for d, rules, pf in parsed:
        pf_data = None
        if pf:
            v = alert_rules.portfolio_value(pf, quotes, base["usd_ils"])
            if v is not None:
                pf_data = {"value": v, "peak": max(pf["peak"], v)}
        data = {"quotes": quotes, "index_change": base["index_change"], "index_as_of": base["index_as_of"],
                "benchmarks": base["benchmarks"], "earnings": earnings, "portfolio": pf_data, "today": today}
        events = alert_rules.evaluate(rules, data, d["lang"])
        if events:
            _deliver(d, events)


def _deliver(d, events):
    lang = "en" if d["lang"] == "en" else "he"
    now = md.now_iso()
    with _lock, _db() as conn:
        fresh = conn.execute("SELECT rules_json FROM accounts WHERE chat_id = ?", (d["chat_id"],)).fetchone()
        if not fresh:
            return
        stored = json.loads(fresh["rules_json"])
        by_id = {r["id"]: r for r in stored}
        to_send = []
        for e in events:
            r = by_id.get(e["rule"]["id"])
            if not r or e["key"] in r["firedKeys"]:
                continue
            r["firedKeys"] = (r["firedKeys"] + [e["key"]])[-50:]
            if r["kind"] in alert_rules.ONE_SHOT:
                r["enabled"] = False
            conn.execute("INSERT INTO fired (chat_id, rule_id, key, at, symbol, title_json, body_json) VALUES (?,?,?,?,?,?,?)",
                         (d["chat_id"], r["id"], e["key"], now, r["symbol"], json.dumps(e["title"], ensure_ascii=False),
                          json.dumps(e["body"], ensure_ascii=False)))
            to_send.append(e)
        conn.execute("UPDATE accounts SET rules_json = ? WHERE chat_id = ?", (json.dumps(stored), d["chat_id"]))
        conn.execute("DELETE FROM fired WHERE chat_id = ? AND id NOT IN (SELECT id FROM fired WHERE chat_id = ? ORDER BY id DESC LIMIT 100)",
                     (d["chat_id"], d["chat_id"]))
    for e in to_send:
        footer = "\n\nמידע בלבד, לא ייעוץ השקעות." if lang == "he" else "\n\nInformation only, not investment advice."
        send(d["chat_id"], f"{e['title'][lang]}\n\n{e['body'][lang]}{footer}")


# ---------------------------------------------------------------- the monthly summary

TZ = ZoneInfo("Asia/Jerusalem")
MONTHLY_DAYS = (1, 2, 3)  # send during the first days of the month, in case the server slept on the 1st


def _report_data(states: list[dict]):
    """Market data and report dates for every holding in the given account states."""
    symbols, stocks = set(), set()
    for st in states:
        pf = (st or {}).get("portfolio")
        if pf:
            symbols.update(h["symbol"] for h in pf["holdings"].values() if h["qty"] > 0)
            stocks.update(monthly_report.held_stocks(pf))
    market, syms = None, sorted(symbols) or [""]
    for i in range(0, len(syms), 40):
        res = md.get_quotes([s for s in syms[i:i + 40] if s])
        if market is None:
            market = dict(res, quotes=dict(res["quotes"]))
        else:
            market["quotes"].update(res["quotes"])
    if market and market.get("usd_ils") is None:
        market = None
    earnings, estimated = {}, set()
    if stocks:
        from backend import security
        stocks = sorted(stocks)
        for i in range(0, len(stocks), 30):
            res = security.get_earnings(stocks[i:i + 30])
            earnings.update(res["earnings"])
            estimated.update(res.get("estimated") or [])
    return market, earnings, estimated


def report_for(chat_id: int) -> str | None:
    with _db() as conn:
        st = _state_of(conn, chat_id)["state"]
        a = conn.execute("SELECT lang FROM accounts WHERE chat_id = ?", (chat_id,)).fetchone()
    market, earnings, estimated = _report_data([st])
    return monthly_report.build_report(st, market, earnings, (a and a["lang"]) or "he",
                                       datetime.now(TZ).date(), estimated)


def send_monthly(now: datetime | None = None):
    """Runs daily. On the first days of a month, sends each linked chat its summary once."""
    if not configured():
        return
    now = now or datetime.now(TZ)
    if now.day not in MONTHLY_DAYS:
        return
    month = monthly_report.current_month(now)
    with _db() as conn:
        rows = conn.execute("SELECT chat_id, lang, state_json FROM accounts a WHERE COALESCE(monthly_off, 0) = 0 "
                            "AND COALESCE(monthly_sent, '') != ? AND state_json IS NOT NULL AND EXISTS "
                            "(SELECT 1 FROM devices d WHERE d.chat_id = a.chat_id)", (month,)).fetchall()
    if not rows:
        return
    states = [json.loads(r["state_json"]) for r in rows]
    market, earnings, estimated = _report_data(states)
    for r, st in zip(rows, states):
        text = monthly_report.build_report(st, market, earnings, r["lang"] or "he", now.date(), estimated)
        # Mark the month as done even when there is nothing to say, so the account is not checked again.
        if text and not send(r["chat_id"], text):
            continue
        with _lock, _db() as conn:
            conn.execute("UPDATE accounts SET monthly_sent = ? WHERE chat_id = ?", (month, r["chat_id"]))
