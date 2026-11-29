"""Data of the web pages, read from the SIE database (JSON-ready dicts)."""

from __future__ import annotations

import sqlite3
from collections import Counter
from datetime import date
from pathlib import Path

ROUND_NAMES = {"T": "Training", "P": "Trial", "Q": "Qualification", "W": "Comp"}
JUMP_COLUMNS = (
    "fis_code", "rank", "start_order", "bib", "name_pdf", "nsa", "status", "dsq_reason",
    "speed", "distance", "fall", "gate", "gate_jury", "coach_gate", "gate_pts",
    "wind", "wpts", "jpts", "rpts", "round_rank", "total", "time",
)


def open_readonly(path: Path | str) -> sqlite3.Connection:
    """Open the database read-only, rows as dicts."""
    connection = sqlite3.connect(f"file:{Path(path).as_posix()}?mode=ro", uri=True)
    connection.row_factory = lambda cursor, row: {
        column[0]: value for column, value in zip(cursor.description, row)
    }
    return connection


def competitions(connection: sqlite3.Connection, today: str | None = None) -> list[dict]:
    """All competitions up to today, newest first (for the dropdown)."""
    today = today or date.today().isoformat()
    return connection.execute(
        "SELECT comp_id AS id, name, date, season, gender, category, place, hill_id "
        "FROM competition WHERE date <= ? ORDER BY date DESC, name",
        (today,),
    ).fetchall()


def short_name(surname: str | None, firstname: str | None) -> str:
    """'IMHOF', 'Remo' -> 'RIM' (as in the analysis workbooks)."""
    surname = (surname or "").replace(" ", "")
    return ((firstname or "")[:1] + surname[:2]).upper()


def round_labels(rounds: list[dict]) -> None:
    """Add 'label' ('Comp 2') to each round: numbered per type and codex."""
    seen: Counter = Counter()
    for round_ in rounds:
        kind = round_["round_type"] or ""
        seen[(round_["codex"], kind)] += 1
        round_["tab"] = f"{round_['round_no']:02d}{kind}"
        round_["label"] = f"{ROUND_NAMES.get(kind, kind)} {seen[(round_['codex'], kind)]}"


def competition(connection: sqlite3.Connection, comp_id: int) -> dict | None:
    """A competition with its hill, rounds and jumps."""
    comp = connection.execute("SELECT * FROM competition WHERE comp_id = ?", (comp_id,)).fetchone()
    if comp is None:
        return None
    comp["hill"] = connection.execute(
        "SELECT * FROM hill WHERE hill_id = ?", (comp["hill_id"],)
    ).fetchone()
    rounds = connection.execute(
        "SELECT round_id, jump_id, round_no, round_type, date, codex, source_rl, source_sl "
        "FROM round WHERE comp_id = ? ORDER BY round_no", (comp_id,)
    ).fetchall()
    round_labels(rounds)
    columns = ", ".join(f"j.{column}" for column in JUMP_COLUMNS)
    for round_ in rounds:
        jumps = connection.execute(
            f"SELECT {columns}, p.surname, p.firstname, p.birth_year "
            "FROM jump j LEFT JOIN jumper p ON p.fis_code = j.fis_code "
            "WHERE j.round_id = ? ORDER BY j.start_order", (round_["round_id"],)
        ).fetchall()
        order = 0
        for jump in jumps:
            # 'order': position among the jumps done (start list without DNS), as in the workbooks.
            started = jump["start_order"] is not None and jump["status"] not in ("DNS", "NPS")
            order += started
            jump["order"] = order if started else None
            name = (jump["name_pdf"] or "").split(" ")
            surname = jump.pop("surname") or (name[0] if name else "")
            firstname = jump.pop("firstname") or (name[-1] if len(name) > 1 else "")
            jump["short"] = short_name(surname, firstname)
        round_["jumps"] = jumps
    comp["rounds"] = rounds
    return comp


def last_update(connection: sqlite3.Connection) -> str | None:
    row = connection.execute("SELECT value FROM meta WHERE key = 'last_update'").fetchone()
    return row["value"] if row else None
