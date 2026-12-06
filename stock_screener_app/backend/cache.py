"""Tiny in-memory TTL cache. Failed or empty results are not cached, so a
temporary Yahoo outage does not stick for the whole TTL."""
from datetime import datetime, timedelta
from typing import Any, Callable

_cache: dict[str, tuple[Any, datetime]] = {}


def cached(key: str, fetch: Callable[[], Any], ttl: timedelta = timedelta(minutes=30),
           ok: Callable[[Any], bool] = bool) -> Any:
    now = datetime.now()
    hit = _cache.get(key)
    if hit and now - hit[1] < ttl:
        return hit[0]
    data = fetch()
    if ok(data):
        _cache[key] = (data, now)
    return data
