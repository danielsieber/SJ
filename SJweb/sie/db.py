"""Open the SIE database and create its tables."""

from __future__ import annotations

import sqlite3
from datetime import datetime
from pathlib import Path

SCHEMA_PATH = Path(__file__).with_name("schema.sql")


def connect(path: Path | str) -> sqlite3.Connection:
    """Open (and create) the database with WAL, foreign keys and the schema."""
    if str(path) != ":memory:":
        Path(path).parent.mkdir(parents=True, exist_ok=True)
    connection = sqlite3.connect(path)
    connection.execute("PRAGMA foreign_keys = ON")
    if str(path) != ":memory:":
        connection.execute("PRAGMA journal_mode = WAL")
    migrate(connection)
    connection.executescript(SCHEMA_PATH.read_text(encoding="utf-8"))
    return connection


def migrate(connection: sqlite3.Connection) -> None:
    """Bring tables of an older database to the schema: jumper_alias with the
    key (alias, fis_code), hill_alias with pts_gate_dgw, user with role,
    must_change, last_login and session_version."""
    def columns(table: str) -> list[tuple]:
        return connection.execute(f"PRAGMA table_info({table})").fetchall()

    alias = columns("jumper_alias")
    if alias and [c[1] for c in alias if c[5]] == ["alias"]:
        with connection:
            connection.execute("ALTER TABLE jumper_alias RENAME TO jumper_alias_old")
            connection.execute("CREATE TABLE jumper_alias (alias TEXT NOT NULL, fis_code INTEGER NOT NULL, "
                               "PRIMARY KEY (alias, fis_code))")
            connection.execute("INSERT INTO jumper_alias SELECT alias, fis_code FROM jumper_alias_old")
            connection.execute("DROP TABLE jumper_alias_old")
    hill_alias = columns("hill_alias")
    if hill_alias and "pts_gate_dgw" not in [c[1] for c in hill_alias]:
        connection.execute("ALTER TABLE hill_alias ADD COLUMN pts_gate_dgw REAL")
    user = [c[1] for c in columns("user")]
    if user and "role" not in user:
        # the users so far could do everything: they stay admins
        with connection:
            connection.execute("ALTER TABLE user ADD COLUMN role TEXT NOT NULL DEFAULT 'user'")
            connection.execute("ALTER TABLE user ADD COLUMN must_change INTEGER NOT NULL DEFAULT 0")
            connection.execute("ALTER TABLE user ADD COLUMN last_login TEXT")
            connection.execute("ALTER TABLE user ADD COLUMN session_version INTEGER NOT NULL DEFAULT 1")
            connection.execute("UPDATE user SET role = 'admin'")


def now() -> str:
    return datetime.now().isoformat(timespec="seconds")


def set_meta(connection: sqlite3.Connection, key: str, value: str) -> None:
    connection.execute(
        "INSERT INTO meta(key, value) VALUES (?, ?) "
        "ON CONFLICT(key) DO UPDATE SET value = excluded.value",
        (key, value),
    )


def get_meta(connection: sqlite3.Connection, key: str) -> str | None:
    row = connection.execute("SELECT value FROM meta WHERE key = ?", (key,)).fetchone()
    return None if row is None else row[0]
