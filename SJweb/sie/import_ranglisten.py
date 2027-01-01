"""Read the sheet Ranglisten of pdf2xlsx workbooks into the database.

Works for the merged file (``FIS-Ranglisten 2016-27.xlsx``) and for the xlsx
of a single event folder: every round (JumpID) in the file replaces the jumps
of that round in the database, other rounds stay as they are.
"""

from __future__ import annotations

import re
import sqlite3
from dataclasses import dataclass, field
from datetime import date, datetime, time
from pathlib import Path
from typing import Any

import openpyxl

from .db import now

# Header of the sheet Ranglisten -> column of the table jump
JUMP_COLUMNS = {
    "Rank": "rank",
    "Start_Order": "start_order",
    "Bib": "bib",
    "Name": "name_pdf",
    "NSA": "nsa",
    "U23": "u23",
    "Club": "club",
    "Status": "status",
    "DSQ_Reason": "dsq_reason",
    "Speed": "speed",
    "Speed Rank": "speed_rank",
    "Distance": "distance",
    "Fall": "fall",
    "Distance Rank": "distance_rank",
    "Dpts": "dpts",
    "A": "j_a",
    "B": "j_b",
    "C": "j_c",
    "D": "j_d",
    "E": "j_e",
    "Jpts": "jpts",
    "Gate": "gate",
    "Gate_Jury": "gate_jury",
    "Coach Gate": "coach_gate",
    "Gate Points": "gate_pts",
    "Wind": "wind",
    "Wpts": "wpts",
    "Rpts": "rpts",
    "Round Rank": "round_rank",
    "Total": "total",
    "Time": "time",
    "Ski Brand": "ski_brand",
}
TEXT_COLUMNS = {"bib", "name_pdf", "nsa", "u23", "club", "status", "dsq_reason", "fall", "coach_gate", "ski_brand"}
REQUIRED = ("JumpID", "FIS_Code", "Source_RL")

# '2026-09-13 M FC Einsiedeln HS117', '2015-07-26 A CHI Ruhpolding NH',
# '2017-04-02 M FC Rasnov HS100 3851' (codex added when the name was taken)
COMPETITION_NAME = re.compile(
    r"^(?P<date>\d{4}-\d{2}-\d{2}) (?P<gender>\S+) (?P<category>\S+) (?P<place>.+?)"
    r"(?: (?P<hill>HS\d+|[A-Z]H))?(?: (?P<codex>\d{3,4}))?$"
)
ROUND_SUFFIX = re.compile(r"^(?P<no>\d+)(?P<type>[A-Z])$")


@dataclass
class ImportResult:
    rows: int = 0
    rounds: int = 0
    competitions: int = 0
    skipped: int = 0
    removed: int = 0       # old rounds replaced by a renamed copy (Saturday -> Sunday)
    warnings: list[str] = field(default_factory=list)


def parse_jump_id(jump_id: str) -> tuple[str, int | None, str | None]:
    """'... HS117 01W' -> ('... HS117', 1, 'W')."""
    name, _, suffix = jump_id.strip().rpartition(" ")
    match = ROUND_SUFFIX.match(suffix)
    if not name or not match:
        return jump_id.strip(), None, None
    return name, int(match["no"]), match["type"]


def parse_competition_name(name: str) -> dict[str, Any]:
    match = COMPETITION_NAME.match(name)
    if not match:
        return {"date": None, "gender": None, "category": None, "place": None, "hill_label": None}
    return {
        "date": match["date"],
        "gender": match["gender"],
        "category": match["category"],
        "place": match["place"],
        "hill_label": match["hill"],
    }


def _value(column: str, value: Any) -> Any:
    if value is None:
        return None
    if isinstance(value, datetime):
        return value.date().isoformat()
    if isinstance(value, date):
        return value.isoformat()
    if isinstance(value, time):
        return value.strftime("%H:%M:%S")
    if column in TEXT_COLUMNS:
        text = str(value).strip()
        return text or None
    if isinstance(value, str):
        text = value.strip()
        try:
            return float(text) if text else None
        except ValueError:
            return text
    return value


class _Writer:
    def __init__(self, connection: sqlite3.Connection, result: ImportResult):
        self.connection = connection
        self.result = result
        self.rounds: dict[str, int] = {}
        self.competitions: dict[str, int] = {}
        self.replaced_codes = {
            int(alias[4:]): code
            for alias, code in connection.execute(
                "SELECT alias, fis_code FROM jumper_alias WHERE alias LIKE 'FIS %'"
            )
            if alias[4:].strip().isdigit()
        }
        self.hill_ids = {row[0] for row in connection.execute("SELECT hill_id FROM hill")}

    def competition_id(self, name: str, season: int | None) -> int:
        if name in self.competitions:
            return self.competitions[name]
        info = parse_competition_name(name)
        hill_id = None
        if info["place"] and info["hill_label"]:
            candidate = f"{info['place']} {info['hill_label']}"
            hill_id = candidate if candidate in self.hill_ids else None
        comp_id = self.connection.execute(
            "INSERT INTO competition(name, date, season, gender, category, place, hill_label, hill_id) "
            "VALUES (?,?,?,?,?,?,?,?) "
            "ON CONFLICT(name) DO UPDATE SET date=excluded.date, season=excluded.season, "
            "gender=excluded.gender, category=excluded.category, place=excluded.place, "
            "hill_label=excluded.hill_label, hill_id=excluded.hill_id "
            "RETURNING comp_id",
            (name, info["date"], season, info["gender"], info["category"], info["place"],
             info["hill_label"], hill_id),
        ).fetchone()[0]
        self.competitions[name] = comp_id
        self.result.competitions += 1
        return comp_id

    def round_id(self, jump_id: str, row: dict[str, Any]) -> int:
        if jump_id in self.rounds:
            return self.rounds[jump_id]
        source_rl = str(row["Source_RL"]).strip()
        season = int(source_rl[:4]) if source_rl[:4].isdigit() else None
        name, round_no, round_type = parse_jump_id(jump_id)
        comp_id = self.competition_id(name, season)
        round_id = self.connection.execute(
            "INSERT INTO round(comp_id, jump_id, round_no, round_type, date, codex, source_rl, source_sl) "
            "VALUES (?,?,?,?,?,?,?,?) "
            "ON CONFLICT(jump_id) DO UPDATE SET comp_id=excluded.comp_id, round_no=excluded.round_no, "
            "round_type=excluded.round_type, date=excluded.date, codex=excluded.codex, "
            "source_rl=excluded.source_rl, source_sl=excluded.source_sl "
            "RETURNING round_id",
            (comp_id, jump_id, round_no, round_type, _value("date", row.get("Date")),
             source_rl[:10], source_rl, _value("source_sl", row.get("Source_SL"))),
        ).fetchone()[0]
        self.connection.execute("DELETE FROM jump WHERE round_id = ?", (round_id,))
        self.rounds[jump_id] = round_id
        self.result.rounds += 1
        return round_id


def remove_replaced_rounds(connection: sqlite3.Connection, written: set[int]) -> int:
    """Every jump only once: a round of the same codex and list (Source_RL) as
    a round just written, but under another JumpID, is an old copy (the
    event folder got the date of Sunday after Saturday's import) and goes,
    with its competition when that has no rounds left. Is the archive behind
    the database (keep_together), the new rounds go to the old competition.
    Returns the number of rounds removed."""
    rounds = connection.execute("SELECT round_id, comp_id, codex, source_rl FROM round").fetchall()
    lists = {(codex, source) for round_id, _, codex, source in rounds if round_id in written}
    stale = [(round_id, comp_id) for round_id, comp_id, codex, source in rounds
             if round_id not in written and (codex, source) in lists]
    for round_id, _ in stale:
        connection.execute("DELETE FROM jump WHERE round_id = ?", (round_id,))
        connection.execute("DELETE FROM round WHERE round_id = ?", (round_id,))
    written_comps = {comp_id for round_id, comp_id, _, _ in rounds if round_id in written}
    for comp_id in {comp_id for _, comp_id in stale} - written_comps:
        keep_together(connection, comp_id, written)
    for comp_id in {comp_id for _, comp_id in stale} | written_comps:
        connection.execute("DELETE FROM competition WHERE comp_id = ? AND NOT EXISTS "
                           "(SELECT 1 FROM round WHERE round.comp_id = competition.comp_id)", (comp_id,))
    return len(stale)


def keep_together(connection: sqlite3.Connection, comp_id: int, written: set[int]) -> None:
    """An event is not split when the PDF archive is behind the database (a
    PC after «Get server DB»: the folder ends with Saturday, the database has
    Sunday too). comp_id lost rounds to a competition just written; has it
    other competitions left and a later date than the new one, the new rounds
    go to it, under its name."""
    old = connection.execute("SELECT name, date, gender, category, place, hill_label FROM competition WHERE comp_id = ?", (comp_id,)).fetchone()
    left = connection.execute("SELECT jump_id, codex FROM round WHERE comp_id = ?", (comp_id,)).fetchall()
    if not old or not left:
        return
    name, date_, *event = tuple(old)
    for new_id, new_name in connection.execute(
            "SELECT comp_id, name FROM competition WHERE comp_id <> ? AND date < ? AND date >= date(?, '-6 days') "
            "AND gender IS ? AND category IS ? AND place IS ? AND hill_label IS ?", (comp_id, date_, date_, *event)).fetchall():
        rounds = connection.execute("SELECT round_id, jump_id, codex FROM round WHERE comp_id = ?", (new_id,)).fetchall()
        names = {jump_id: name + jump_id[len(new_name):] for _, jump_id, _ in rounds}
        if (not rounds or any(round_id not in written for round_id, _, _ in rounds)
                or {codex for _, _, codex in rounds} & {codex for _, codex in left}
                or set(names.values()) & {jump_id for jump_id, _ in left}):
            continue
        for round_id, jump_id, _ in rounds:
            connection.execute("UPDATE round SET comp_id = ?, jump_id = ? WHERE round_id = ?", (comp_id, names[jump_id], round_id))


def import_ranglisten(connection: sqlite3.Connection, path: Path, sheet: str = "Ranglisten") -> ImportResult:
    """Import the sheet ``sheet`` of ``path``; one transaction per file."""
    workbook = openpyxl.load_workbook(path, read_only=True, data_only=True)
    try:
        if sheet not in workbook.sheetnames:
            result = ImportResult()
            result.warnings.append(f"{path.name}: kein Sheet {sheet}")
            return result
        rows = workbook[sheet].iter_rows(values_only=True)
        headers = [str(h).strip() if h is not None else "" for h in next(rows, ())]
        return import_rows(connection, ((headers, row) for row in rows), str(path), path.name)
    finally:
        workbook.close()


def import_rows(connection: sqlite3.Connection, rows, source: str, name: str = "") -> ImportResult:
    """Import Ranglisten rows, given as (headers, row) (the sheet of an xlsx, or
    the rows of the PDF archive without the big xlsx); one transaction."""
    started = now()
    result = ImportResult()
    insert = columns = None
    with connection:
        writer = _Writer(connection, result)
        for line, (headers, values) in enumerate(rows, start=2):
            if columns is None:
                missing = [h for h in REQUIRED if h not in headers]
                if missing:
                    result.warnings.append(f"{name}: Spalten fehlen: {', '.join(missing)}")
                    return result
                columns = [(index, JUMP_COLUMNS[h]) for index, h in enumerate(headers) if h in JUMP_COLUMNS]
                insert = (
                    f"INSERT INTO jump(round_id, fis_code, {', '.join(c for _, c in columns)}) "
                    f"VALUES ({', '.join('?' * (len(columns) + 2))}) ON CONFLICT DO NOTHING"
                )
            row = dict(zip(headers, values))
            jump_id = str(row.get("JumpID") or "").strip()
            code = row.get("FIS_Code")
            if not jump_id or not row.get("Source_RL") or code in (None, ""):
                if any(v is not None for v in values):
                    result.skipped += 1
                    result.warnings.append(f"Zeile {line}: JumpID, Source_RL oder FIS_Code fehlt")
                continue
            code = int(code)
            code = writer.replaced_codes.get(code, code)
            round_id = writer.round_id(jump_id, row)
            cursor = connection.execute(
                insert,
                (round_id, code, *(_value(c, values[i] if i < len(values) else None) for i, c in columns)),
            )
            if cursor.rowcount == 0:
                result.skipped += 1
                result.warnings.append(f"Zeile {line}: FIS_Code {code} doppelt in {jump_id}")
            else:
                result.rows += 1
        result.removed = remove_replaced_rounds(connection, set(writer.rounds.values()))
        connection.execute(
            "INSERT INTO import_log(started, finished, kind, source, rows, warnings) VALUES (?,?,?,?,?,?)",
            (started, now(), "ranglisten", source, result.rows, "\n".join(result.warnings) or None),
        )
    return result
