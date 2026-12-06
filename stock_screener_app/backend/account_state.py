"""Validation of the state a browser shares with its account (alert rules and virtual portfolio).

The account is the Telegram chat a device is linked to; the server derives it from the device
row, never from the request. Everything a browser sends is parsed once here, against an
allowlist of keys, types and sizes. Anything unexpected rejects the whole request (400), so a
handler only ever stores the validated copy this module returns.
"""
from __future__ import annotations

import math

from backend import alert_rules
from backend import market_data as md

MAX_BODY_BYTES = 512_000
MAX_TRADES = 2000
MAX_SNAPSHOTS = 2000
MAX_HOLDINGS = 60


class Invalid(ValueError):
    """The state does not match the expected shape. The message is safe to log, not to echo."""


def _str(v, max_len: int = 100, *, allow_none: bool = False) -> str | None:
    if v is None and allow_none:
        return None
    if not isinstance(v, str) or len(v) > max_len:
        raise Invalid("string")
    return v


def _num(v, lo: float = -1e12, hi: float = 1e12, *, allow_none: bool = False) -> float | None:
    if v is None and allow_none:
        return None
    if isinstance(v, bool) or not isinstance(v, (int, float)) or not math.isfinite(v) or not lo <= v <= hi:
        raise Invalid("number")
    return v


def _bool(v) -> bool:
    if not isinstance(v, bool):
        raise Invalid("boolean")
    return v


def _obj(v, allowed: set[str], required: set[str] = frozenset()) -> dict:
    if not isinstance(v, dict):
        raise Invalid("object")
    extra = set(v) - allowed
    if extra:
        raise Invalid("unexpected keys")
    if not required <= set(v):
        raise Invalid("missing keys")
    return v


def _list(v, max_len: int) -> list:
    if not isinstance(v, list) or len(v) > max_len:
        raise Invalid("list")
    return v


def _ticker(v) -> str:
    v = _str(v, 20)
    if not md.valid_ticker(v):
        raise Invalid("ticker")
    return v


def _currency(v) -> str:
    if v not in ("USD", "ILS"):
        raise Invalid("currency")
    return v


RULE_KEYS = {"id", "kind", "symbol", "name", "currency", "market", "threshold", "enabled", "createdAt", "firedKeys", "rearm"}


def clean_rule(r) -> dict:
    _obj(r, RULE_KEYS, {"id", "kind", "threshold", "enabled", "createdAt", "firedKeys"})
    if r["kind"] not in alert_rules.KINDS:
        raise Invalid("kind")
    out = {
        "id": _str(r["id"], 40),
        "kind": r["kind"],
        "threshold": _num(r["threshold"], 1e-9, 1e9),
        "enabled": _bool(r["enabled"]),
        "createdAt": _str(r["createdAt"], 40),
        "firedKeys": [_str(k, 60) for k in _list(r["firedKeys"], 50)],
    }
    if not out["id"]:
        raise Invalid("id")
    if r.get("symbol") is not None:
        out["symbol"] = _ticker(r["symbol"])
    if r.get("name") is not None:
        out["name"] = _str(r["name"], 120)
    if r.get("currency") is not None:
        out["currency"] = _currency(r["currency"])
    if r.get("market") is not None:
        if r["market"] not in ("us", "il"):
            raise Invalid("market")
        out["market"] = r["market"]
    if r.get("rearm") is not None:
        out["rearm"] = int(_num(r["rearm"], 0, 1e6))
    return out


HOLDING_KEYS = {"symbol", "name", "currency", "market", "kind", "qty", "costILS", "costNative", "shadowUnits"}
TRADE_KEYS = {"id", "at", "side", "symbol", "name", "qty", "price", "currency", "usdIls", "feeILS", "totalILS", "realizedILS"}
PORTFOLIO_KEYS = {"version", "createdAt", "startCash", "cash", "shadowCash", "commission", "holdings", "trades", "snapshots"}


def clean_portfolio(p) -> dict | None:
    if p is None:
        return None
    _obj(p, PORTFOLIO_KEYS, PORTFOLIO_KEYS)
    if p["version"] != 1:
        raise Invalid("version")
    c = _obj(p["commission"], {"pct", "minILS"}, {"pct", "minILS"})
    holdings = _obj(p["holdings"], set(p["holdings"]) if isinstance(p["holdings"], dict) else set())
    if len(holdings) > MAX_HOLDINGS:
        raise Invalid("holdings")
    out_h = {}
    for key, h in holdings.items():
        _obj(h, HOLDING_KEYS, HOLDING_KEYS - {"kind"})
        sym = _ticker(h["symbol"])
        if key != sym:
            raise Invalid("holding key")
        if h["market"] not in ("us", "il"):
            raise Invalid("market")
        out_h[sym] = {
            "symbol": sym, "name": _str(h["name"], 120), "currency": _currency(h["currency"]), "market": h["market"],
            "qty": _num(h["qty"], 0, 1e9), "costILS": _num(h["costILS"], 0), "costNative": _num(h["costNative"], 0),
            "shadowUnits": _num(h["shadowUnits"], 0),
            **({"kind": _str(h["kind"], 20)} if h.get("kind") is not None else {}),
        }
    trades = []
    for t in _list(p["trades"], MAX_TRADES):
        _obj(t, TRADE_KEYS, TRADE_KEYS - {"realizedILS"})
        if t["side"] not in ("buy", "sell"):
            raise Invalid("side")
        trades.append({
            "id": _str(t["id"], 40), "at": _str(t["at"], 40), "side": t["side"], "symbol": _ticker(t["symbol"]),
            "name": _str(t["name"], 120), "qty": _num(t["qty"], 0, 1e9), "price": _num(t["price"], 0),
            "currency": _currency(t["currency"]), "usdIls": _num(t["usdIls"], 0, 1000, allow_none=True),
            "feeILS": _num(t["feeILS"], 0), "totalILS": _num(t["totalILS"], 0),
            **({"realizedILS": _num(t["realizedILS"])} if t.get("realizedILS") is not None else {}),
        })
    snaps = []
    for s in _list(p["snapshots"], MAX_SNAPSHOTS):
        _obj(s, {"date", "value", "shadow"}, {"date", "value", "shadow"})
        snaps.append({"date": _str(s["date"], 40), "value": _num(s["value"], 0), "shadow": _num(s["shadow"], 0)})
    return {
        "version": 1, "createdAt": _str(p["createdAt"], 40), "startCash": _num(p["startCash"], 0, 1e9),
        "cash": _num(p["cash"]), "shadowCash": _num(p["shadowCash"]),
        "commission": {"pct": _num(c["pct"], 0, 100), "minILS": _num(c["minILS"], 0, 1e6)},
        "holdings": out_h, "trades": trades, "snapshots": snaps,
    }


def clean_state(raw) -> dict:
    _obj(raw, {"rules", "portfolio"}, {"rules", "portfolio"})
    rules = [clean_rule(r) for r in _list(raw["rules"], alert_rules.MAX_RULES)]
    if len({r["id"] for r in rules}) != len(rules):
        raise Invalid("duplicate rule ids")
    return {"rules": rules, "portfolio": clean_portfolio(raw["portfolio"])}


def portfolio_summary(p: dict | None) -> dict | None:
    """What the drawdown alert needs, in the shape alert_rules.clean_portfolio returns."""
    if not p:
        return None
    return {
        "cash": p["cash"],
        "peak": max([0.0] + [s["value"] for s in p["snapshots"]]),
        "holdings": [{"symbol": h["symbol"], "qty": h["qty"]} for h in p["holdings"].values() if h["qty"] > 0],
    }
