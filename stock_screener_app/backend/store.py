"""Where the Telegram links and the shared accounts are stored.

Without TURSO_DATABASE_URL: a local SQLite file (development, tests, or a server with a persistent disk).
With it: a Turso Cloud database, which keeps the data when the server restarts. Render's free plan
erases the local disk on every restart, so it needs this.

  TURSO_DATABASE_URL  libsql://<db>-<org>.turso.io  (or a local file path, to try the Turso code path offline)
  TURSO_AUTH_TOKEN    a token for that database only: turso db tokens create <db>

Both kinds of connection behave like sqlite3 with row_factory = sqlite3.Row: rows are read by
column name or index, and "with conn:" commits, or rolls back on an exception.
"""
from __future__ import annotations

import os
import sqlite3


def remote_url() -> str | None:
    return os.environ.get("TURSO_DATABASE_URL") or None


def describe() -> str:
    """For logs: which storage is used, without the address or the token."""
    url = remote_url()
    if not url:
        return "local SQLite file"
    return "Turso Cloud" if "://" in url else "libsql local file"


class Row:
    """Like sqlite3.Row: r["col"], r[0], keys(), and dict(r)."""
    __slots__ = ("_names", "_values", "_index")

    def __init__(self, names: tuple[str, ...], index: dict[str, int], values: tuple):
        self._names, self._index, self._values = names, index, values

    def __getitem__(self, key):
        if isinstance(key, str):
            return self._values[self._index[key]]
        return self._values[key]

    def __len__(self):
        return len(self._values)

    def __iter__(self):
        return iter(self._values)

    def keys(self):
        return list(self._names)

    def __repr__(self):
        return f"Row({dict(zip(self._names, self._values))!r})"


class _Cursor:
    def __init__(self, cur):
        self._cur = cur
        desc = cur.description or ()
        self._names = tuple(d[0] for d in desc)
        self._index = {n: i for i, n in enumerate(self._names)}

    def _row(self, values):
        return None if values is None else Row(self._names, self._index, tuple(values))

    def fetchone(self):
        return self._row(self._cur.fetchone())

    def fetchall(self):
        return [self._row(v) for v in self._cur.fetchall()]

    def __iter__(self):
        return iter(self.fetchall())

    @property
    def rowcount(self):
        return self._cur.rowcount

    @property
    def lastrowid(self):
        return self._cur.lastrowid


class _Connection:
    """A libsql connection with the sqlite3 behaviour the code relies on. Closed when the "with" block ends."""

    def __init__(self, conn):
        self._conn = conn

    def execute(self, sql: str, params=()):
        return _Cursor(self._conn.execute(sql, tuple(params)))

    def commit(self):
        self._conn.commit()

    def rollback(self):
        self._conn.rollback()

    def close(self):
        self._conn.close()

    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc, tb):
        try:
            if exc_type is None:
                self._conn.commit()
            else:
                self._conn.rollback()
        finally:
            self._conn.close()
        return False


def connect(path: str):
    """A connection to the remote database if TURSO_DATABASE_URL is set, otherwise to the SQLite file at path."""
    url = remote_url()
    if not url:
        os.makedirs(os.path.dirname(path) or ".", exist_ok=True)
        conn = sqlite3.connect(path, timeout=10)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA journal_mode = WAL")  # the poller thread and API requests write together
        return conn
    import libsql  # only needed with Turso
    if "://" in url:
        return _Connection(libsql.connect(database=url, auth_token=os.environ.get("TURSO_AUTH_TOKEN", "")))
    return _Connection(libsql.connect(url))
