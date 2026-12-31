"""store.py: the libsql connection must behave like sqlite3 with sqlite3.Row, as telegram_alerts expects.

Uses a local libsql file, so no Turso account or network is needed.
The whole suite can also run on this code path: TURSO_DATABASE_URL=/tmp/x.db python -m pytest tests -q
"""
import os
import tempfile

import pytest

pytest.importorskip("libsql")

from backend import store  # noqa: E402


@pytest.fixture
def conn_to(monkeypatch):
    path = os.path.join(tempfile.mkdtemp(), "t.db")
    monkeypatch.setenv("TURSO_DATABASE_URL", path)
    return lambda: store.connect("unused.db")


def test_rows_by_name_and_index(conn_to):
    with conn_to() as c:
        c.execute("CREATE TABLE t (id INTEGER PRIMARY KEY, name TEXT, n INTEGER DEFAULT 0)")
        cur = c.execute("INSERT INTO t (name) VALUES (?)", ("a",))
        assert cur.rowcount == 1 and cur.lastrowid == 1
    with conn_to() as c:
        r = c.execute("SELECT id, name, n FROM t").fetchone()
        assert (r["id"], r["name"], r[2]) == (1, "a", 0)
        assert dict(zip(r.keys(), r)) == {"id": 1, "name": "a", "n": 0}
        assert {row[1] for row in c.execute("PRAGMA table_info(t)")} == {"id", "name", "n"}
        assert c.execute("SELECT * FROM t WHERE id = ?", (9,)).fetchone() is None


def test_with_commits_or_rolls_back(conn_to):
    with conn_to() as c:
        c.execute("CREATE TABLE t (id INTEGER PRIMARY KEY, v INTEGER)")
        c.execute("INSERT INTO t (id, v) VALUES (1, 0)")
    with pytest.raises(RuntimeError):
        with conn_to() as c:
            c.execute("UPDATE t SET v = 5 WHERE id = 1")
            raise RuntimeError("boom")
    with conn_to() as c:
        assert c.execute("SELECT v FROM t WHERE id = 1").fetchone()["v"] == 0
        # the optimistic version check used by put_state
        assert c.execute("UPDATE t SET v = v + 1 WHERE id = 1 AND v = ?", (0,)).rowcount == 1
        assert c.execute("UPDATE t SET v = v + 1 WHERE id = 1 AND v = ?", (0,)).rowcount == 0


def test_describe_hides_the_address(monkeypatch):
    monkeypatch.setenv("TURSO_DATABASE_URL", "libsql://alerts-someone.turso.io")
    assert store.describe() == "Turso Cloud"
    monkeypatch.delenv("TURSO_DATABASE_URL")
    assert store.describe() == "local SQLite file"
