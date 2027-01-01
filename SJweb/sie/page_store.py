"""Finished answers of the pages, so nobody waits for a computation: «sie-pages.db» next to the database.

A cache only: it may be deleted at any time (missing or outdated pieces are computed as before) and is neither
backed up nor copied to a PC. Filled by sie.precompute (in the night, after an update, at the start of the page).

    page_comp, page_jump   the events of the jumper page (/api/jumper), one piece per event and jumper. A piece is
                           valid while comp_change.n of the event (triggers, sie.db) and the code are the same, so
                           after an update only the changed events are computed again
    page                   whole answers: the list of jumpers, the SJELO lists of the last Sundays (and those visited)
"""

from __future__ import annotations

import hashlib
import json
import sqlite3
import time
import zlib
from contextlib import closing
from datetime import date, timedelta
from pathlib import Path

from . import api, jumper_sjelo, tournament

WEEKS = 52   # SJELO lists computed ahead: the last Sundays
SCHEMA = """
CREATE TABLE IF NOT EXISTS page_comp (comp_id INTEGER PRIMARY KEY, stamp TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS page_jump (fis_code INTEGER NOT NULL, comp_id INTEGER NOT NULL, payload BLOB NOT NULL,
                                      UNIQUE (fis_code, comp_id));   -- with rowid: a third of the size
CREATE INDEX IF NOT EXISTS page_jump_comp ON page_jump(comp_id);
CREATE TABLE IF NOT EXISTS page (name TEXT PRIMARY KEY, stamp TEXT NOT NULL, payload BLOB NOT NULL);
"""


def _code(*names: str) -> str:
    """A changed file of the computation: everything computed with it is outdated."""
    digest = hashlib.sha1()
    for name in names:
        digest.update(Path(__file__).with_name(name).read_bytes())
    return digest.hexdigest()[:12]


EVENT_CODE = _code("api.py", "page_store.py")
LIST_CODE = _code("api.py", "tournament.py", "page_store.py")
JUMPER_SJELO_CODE = _code("api.py", "jumper_sjelo.py", "team.py", "tournament.py", "page_store.py")


def path(db_path: Path | str) -> Path:
    db_path = Path(db_path)
    return db_path.with_name(f"{db_path.stem}-pages.db")


def _open(db_path: Path | str) -> sqlite3.Connection:
    pages = sqlite3.connect(path(db_path), timeout=2)
    pages.execute("PRAGMA journal_mode = WAL")
    pages.execute("PRAGMA synchronous = NORMAL")
    pages.executescript(SCHEMA)
    return pages


def clear(db_path: Path | str) -> None:
    """Another database came in (Get server DB): nothing of the old one is valid."""
    if not path(db_path).exists():
        return
    with closing(_open(db_path)) as pages, pages:
        for table in ("page_comp", "page_jump", "page"):
            pages.execute(f"DELETE FROM {table}")


def dumps(data) -> bytes:
    """As starlette's JSONResponse."""
    return json.dumps(data, ensure_ascii=False, allow_nan=False, separators=(",", ":")).encode("utf-8")


# ---------- whole answers ----------

def cached(db_path: Path | str, name: str, stamp: str | None, build) -> bytes:
    """The stored answer, else build() (stored when there is a stamp)."""
    if stamp:
        try:
            with closing(_open(db_path)) as pages:
                row = pages.execute("SELECT payload FROM page WHERE name = ? AND stamp = ?", (name, stamp)).fetchone()
            if row:
                return zlib.decompress(row[0])
        except (sqlite3.Error, zlib.error):
            pass
    body = dumps(build())
    if stamp:
        try:
            with closing(_open(db_path)) as pages, pages:
                pages.execute("INSERT OR REPLACE INTO page(name, stamp, payload) VALUES (?, ?, ?)",
                              (name, stamp, zlib.compress(body, 6)))
        except sqlite3.Error:   # busy: computed again next time
            pass
    return body


def jumpers(connection: sqlite3.Connection, db_path: Path | str) -> bytes:
    data = api.data_stamp(connection)
    return cached(db_path, "jumpers", data and f"{EVENT_CODE}|{data}", lambda: {"jumpers": api.jumpers(connection)})


def _list_stamp(connection: sqlite3.Connection, gender: str, day: str) -> str | None:
    """The state of the events an SJELO list reads (its window and a margin)."""
    first = (date.fromisoformat(day) - timedelta(days=900)).isoformat()
    last = (date.fromisoformat(day) + timedelta(days=14)).isoformat()   # events are named after their last day
    try:
        row = connection.execute(
            "SELECT COUNT(*) AS events, SUM(c.comp_id) AS ids, MAX(x.n) AS n FROM competition c "
            "LEFT JOIN comp_change x ON x.comp_id = c.comp_id WHERE c.gender IN (?, 'A') AND c.date BETWEEN ? AND ?",
            (gender, first, last)).fetchone()
    except sqlite3.Error:
        return None
    return f"{LIST_CODE}|{row['events']}|{row['ids']}|{row['n']}"


def sjelo(connection: sqlite3.Connection, db_path: Path | str, gender: str, until: str | None = None,
          compare: int = 7, top: int = 30) -> bytes:
    """/api/ranking?list=tournament: the SJELO list of a day."""
    day = until or tournament._last_day(connection)
    body = cached(db_path, f"sjelo/{gender}/{day}/{compare}/{top}", _list_stamp(connection, gender, day),
                  lambda: tournament.tournament(connection, gender, top=top, until=day, compare=compare))
    return body[:-1] + b',"dates":' + dumps(tournament.list_days(connection, gender)) + b"}"


# ---------- the jumper page ----------

def jumper(connection: sqlite3.Connection, db_path: Path | str, fis_code: int) -> bytes | None:
    """/api/jumper: api.jumper with the stored events; events without a valid piece are computed now."""
    events = api.jumper_competitions(connection, fis_code)
    rest = api.jumper_rest(connection, fis_code)
    if not events and not rest["known"]:
        return None
    rest.pop("known")
    pieces = {}
    try:
        with closing(_open(db_path)) as pages:
            pages.execute("BEGIN")
            words = pages.execute("SELECT payload FROM page WHERE name = 'words'").fetchone()
            stamps = dict(pages.execute("SELECT comp_id, stamp FROM page_comp WHERE comp_id IN "
                                        "(SELECT comp_id FROM page_jump WHERE fis_code = ?)", (fis_code,)))
            valid = {e["comp_id"] for e in events if stamps.get(e["comp_id"]) == f"{EVENT_CODE}|{e['n']}"}
            for comp_id, payload in pages.execute("SELECT comp_id, payload FROM page_jump WHERE fis_code = ?", (fis_code,)):
                if comp_id in valid and words:
                    pieces[comp_id] = zlib.decompressobj(zdict=words[0]).decompress(payload)
    except (sqlite3.Error, zlib.error):
        pieces = {}
    parts = [pieces.get(e["comp_id"]) or dumps(api.competition_entries(connection, e["comp_id"], fis_code)[fis_code])
             for e in events]
    return b'{"events":[' + b",".join(parts) + b"]," + dumps(rest)[1:]


def jumper_against_sjelo(connection: sqlite3.Connection, db_path: Path | str, fis_code: int, store=None) -> bytes:
    """/api/jumper/<fis>/sjelo: Jumper > SJELO, computed at the first visit, valid until results change."""
    data = api.data_stamp(connection)
    return cached(db_path, f"jumper-sjelo/{fis_code}", data and f"{JUMPER_SJELO_CODE}|{data}",
                  lambda: jumper_sjelo.results(connection, fis_code, store))


def refresh(connection: sqlite3.Connection, db_path: Path | str, log=print) -> None:
    """Compute what is missing or outdated. connection: read-only, rows as dicts (api.open_readonly)."""
    began = time.perf_counter()
    jumpers(connection, db_path)
    now = {r["comp_id"]: f"{EVENT_CODE}|{r['n']}" for r in connection.execute(
        "SELECT c.comp_id, COALESCE(x.n, 0) AS n FROM competition c LEFT JOIN comp_change x ON x.comp_id = c.comp_id "
        "ORDER BY c.date DESC").fetchall()}
    with closing(_open(db_path)) as pages:
        stored = dict(pages.execute("SELECT comp_id, stamp FROM page_comp"))
        words = pages.execute("SELECT payload FROM page WHERE name = 'words'").fetchone()
        words = words and words[0]
        if words is None:
            stored = {}
        todo = [c for c, stamp in now.items() if stored.get(c) != stamp]   # the newest first
        for comp_id in todo:
            texts = {f: dumps(entry) for f, entry in api.competition_entries(connection, comp_id).items()}
            if words is None and texts:   # the words all pieces have in common: a third of the size
                words = max(texts.values(), key=len)[-32000:]
                with pages:
                    pages.execute("INSERT OR REPLACE INTO page(name, stamp, payload) VALUES ('words', '', ?)", (words,))
            rows = []
            for f, text in texts.items():
                packer = zlib.compressobj(6, zdict=words)
                rows.append((f, comp_id, packer.compress(text) + packer.flush()))
            with pages:
                pages.execute("DELETE FROM page_jump WHERE comp_id = ?", (comp_id,))
                pages.executemany("INSERT INTO page_jump(fis_code, comp_id, payload) VALUES (?, ?, ?)", rows)
                pages.execute("INSERT OR REPLACE INTO page_comp(comp_id, stamp) VALUES (?, ?)", (comp_id, now[comp_id]))
        gone = [(c,) for c in stored if c not in now]
        with pages:
            pages.executemany("DELETE FROM page_jump WHERE comp_id = ?", gone)
            pages.executemany("DELETE FROM page_comp WHERE comp_id = ?", gone)
    log(f"Jumper pages: {len(todo)} of {len(now)} events computed ({time.perf_counter() - began:.0f} s)")
    began = time.perf_counter()
    for gender in ("M", "W"):
        for day in reversed(tournament.list_days(connection, gender)[-WEEKS:]):   # the newest first
            sjelo(connection, db_path, gender, day)
    log(f"SJELO lists of the last {WEEKS} weeks ({time.perf_counter() - began:.0f} s)")
