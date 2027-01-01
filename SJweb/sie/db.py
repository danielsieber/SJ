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
    generation_triggers(connection)
    return connection


# Tables whose writes do not change the data the pages show: the users, their settings, the stored results
# of computations, the update history. Every other table counts (data_generation, api._db_stamp).
NOT_DATA = {"data_generation", "elo_list", "jumper_form", "precomputed", "user", "user_prefs", "login_attempt",
            "update_run", "todo", "open_point", "comp_change"}

# Tables whose changes belong to events (comp_change, for the stored pages): the events of the row {row} (NEW or OLD).
EVENTS_OF = {
    "jump": "SELECT comp_id FROM round WHERE round_id = {row}.round_id",
    "round": "SELECT {row}.comp_id",
    "competition": "SELECT {row}.comp_id",
    "hill": "SELECT comp_id FROM competition WHERE hill_id = {row}.hill_id",
    "jumper": "SELECT DISTINCT r.comp_id FROM jump j JOIN round r ON r.round_id = j.round_id WHERE j.fis_code = {row}.fis_code",
    "pdf_link": "SELECT comp_id FROM competition WHERE name = {row}.folder",
}


def generation_triggers(connection: sqlite3.Connection) -> None:
    """data_generation.n + 1 on every insert, update or delete of a data table: the caches of the pages
    (api._db_stamp) stay valid until the data change, not until any write (a setting, a stored list)."""
    tables = [r[0] for r in connection.execute(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'")]
    triggers = {r[0] for r in connection.execute("SELECT name FROM sqlite_master WHERE type = 'trigger'")}
    with connection:
        connection.execute("INSERT OR IGNORE INTO data_generation(id, n) VALUES (1, 0)")
        for table in tables:
            if table in NOT_DATA:
                continue
            for event in ("INSERT", "UPDATE", "DELETE"):
                name = f"gen_{event.lower()}_{table}"
                more = ""
                if table in EVENTS_OF:   # in the same trigger: the order of two triggers is not defined
                    if name in triggers:   # of an older version, without comp_change
                        connection.execute(f'DROP TRIGGER "{name}"')
                    name = f"gen2_{event.lower()}_{table}"
                    for row in {"INSERT": ("NEW",), "DELETE": ("OLD",), "UPDATE": ("OLD", "NEW")}[event]:
                        events = EVENTS_OF[table].format(row=row)
                        more += (f"DELETE FROM comp_change WHERE comp_id IN ({events}); "
                                 "INSERT INTO comp_change(comp_id, n) SELECT comp_id, (SELECT n FROM data_generation WHERE id = 1) "
                                 f"FROM ({events.replace(f'SELECT {row}.comp_id', f'SELECT {row}.comp_id AS comp_id')}) "
                                 "WHERE comp_id IS NOT NULL; ")
                if name not in triggers:
                    connection.execute(f'CREATE TRIGGER "{name}" AFTER {event} ON "{table}" '
                                       f"BEGIN UPDATE data_generation SET n = n + 1 WHERE id = 1; {more}END")



def migrate(connection: sqlite3.Connection) -> None:
    """Bring tables of an older database to the schema: jumper_alias with the
    key (alias, fis_code), hill_alias with pts_gate_dgw, user with role,
    must_change, last_login and session_version, start_list with starts."""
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
    start_list = columns("start_list")
    if start_list and "starts" not in [c[1] for c in start_list]:
        connection.execute("ALTER TABLE start_list ADD COLUMN starts TEXT")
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
