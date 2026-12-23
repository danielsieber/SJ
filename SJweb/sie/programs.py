"""Event programs of the FIS (<codex>PROG.pdf in the event folders of the PDF
archive): the schedule with day, time and what is jumped (training, trial round,
qualification, competition), into the table event_program. Lists › Calendar
(sie.season_calendar) shows them in the tooltip, also long before the event.

    py -m sie.programs --db C:\\SJdata\\sie.db     # all programs of the seasons in the FIS calendar
"""

from __future__ import annotations

import argparse
import re
import sqlite3
from pathlib import Path

import pdfplumber

from . import db, paths

PARSER_VERSION = "1"   # raised when the reading changes: the programs are read again
DAY = re.compile(r"^(\d\d)\.(\d\d)\.(\d{4})$")
TIME = re.compile(r"^\d\d?:\d\d$")
RACE = re.compile(r"\d{1,2} [A-Z][a-z]{2} - (?P<cup>\w+) (?P<who>Men|Women|Team|Mixed)\S* (?P<kind>\w+)")
UPDATED = re.compile(r"Last update: (\d\d)\.(\d\d)\.(\d{4})")
CUPS = {"FESA": "AC", "FIS": "FC", "QUA": ""}   # as in the calendar; a qualification names no cup
# what is jumped, by the words of the program (English, German, Polish); everything else is left out
TYPES = (("P", re.compile(r"trial|próbn|probedurchgang", re.I)), ("Q", re.compile(r"qualifi", re.I)),
         ("T", re.compile(r"training|trening", re.I)),
         ("W", re.compile(r"competition start|1st competition round|start competition", re.I)))
ROUNDS = re.compile(r"(\d)\s*(?:training\s+)?(?:rounds?\b|serie?\b|durchg)", re.I)
SECOND = re.compile(r"(\d\d?:\d\d)\s+Training 2\. Round", re.I)


def _lines(page) -> list[list[dict]]:
    lines: list[list[dict]] = []
    for word in sorted(page.extract_words(), key=lambda w: (w["top"], w["x0"])):
        if lines and abs(lines[-1][0]["top"] - word["top"]) < 3:
            lines[-1].append(word)
        else:
            lines.append([word])
    return [sorted(line, key=lambda w: w["x0"]) for line in lines]


def _text(words) -> str:
    return " ".join(w["text"] for w in words)


def schedule(pages: list[list[list[dict]]]) -> dict:
    """{updated, rows} of the lines (words with x0) of the pages. A row: date, time, type (T, P, Q, W),
    gender (M, W, A = mixed, '' = not said), cup ('' = not said), team, rounds."""
    updated, on, day, columns, rows, current = None, False, None, None, [], None

    def races(words) -> None:   # the column Races, also on the lines below
        for m in RACE.finditer(_text(words)):
            current["races"].append((CUPS.get(m["cup"], m["cup"]), {"Men": "M", "Women": "W"}.get(m["who"], "A"), m["kind"]))

    for lines in pages:
        for words in lines:
            text = _text(words)
            if m := UPDATED.search(text):
                updated = f"{m[3]}-{m[2]}-{m[1]}"
            if "Event schedule (" in text:
                on = True
                continue
            if not on:
                continue
            if (m := DAY.match(words[0]["text"])) and [w["text"] for w in words[1:]] == ["Event", "Location", "Races"]:
                day, columns, current = f"{m[3]}-{m[2]}-{m[1]}", [w["x0"] for w in words[1:]], None
                continue
            if columns is None:
                continue
            if TIME.match(words[0]["text"]) and words[0]["x0"] < columns[0] - 5:
                event, place, race = columns
                what = _text(w for w in words[1:] if w["x0"] < place - 3)
                where = _text(w for w in words if place - 3 <= w["x0"] < race - 3)
                clock = words[0]["text"].zfill(5)
                current = {"date": day, "time": None if clock == "00:00" else clock, "what": what, "where": where, "races": []}
                rows.append(current)
                races([w for w in words if w["x0"] >= race - 3])
            elif current and words[0]["x0"] >= columns[2] - 3:
                races(words)
            elif words[0]["x0"] < 35:
                columns = current = None   # at the left edge: the texts below the schedule
    return {"updated": updated, "rows": [r for row in rows for r in _entries(row)]}


def _entries(row: dict) -> list[dict]:
    what = row["what"]
    if re.match(r"NC\b", what):   # Nordic combined on the same hill
        return []
    kind = next((t for t, words in TYPES if words.search(what)), None)
    if kind is None:
        return []
    text = f"{what} {row['where']}"
    said = "W" if re.search(r"\b(wom[ae]n|ladies)\b", text, re.I) else "M" if re.search(r"\bm[ae]n\b", text, re.I) else ""
    count = ROUNDS.search(text) if kind == "T" else None
    entry = {"date": row["date"], "time": row["time"], "type": kind, "rounds": int(count[1]) if count else None}
    found = {(cup, gender): False for cup, gender, _ in row["races"]}
    for cup, gender, race in row["races"]:
        found[(cup, gender)] = found[(cup, gender)] or race == "TE"
    result = [{**entry, "cup": cup, "gender": gender, "team": int(team)} for (cup, gender), team in found.items()] \
        or [{**entry, "cup": "", "gender": said, "team": 0}]
    second = SECOND.search(row["where"]) if kind == "T" else None   # «9:40 Training 2. Round» as the place
    return result + ([{**r, "time": second[1].zfill(5)} for r in result] if second else [])


def read_program(path: Path | str) -> dict:
    """The head of the page (event, place, dates) stands on every page, on the later ones sometimes over the
    first line of the schedule: its characters are taken out there."""
    with pdfplumber.open(path) as pdf:
        place = lambda c: (c["text"], round(c["x0"]), round(c["top"]))
        head = {place(c) for c in pdf.pages[0].chars if c["top"] < 100}
        pages = [pdf.pages[0], *(page.filter(lambda o: o.get("object_type") != "char" or place(o) not in head)
                                 for page in pdf.pages[1:])]
        return schedule([_lines(page) for page in pages])


def import_programs(connection: sqlite3.Connection, archive: Path, log=print) -> int:
    """Read the programs of the seasons in the FIS calendar that are new or changed (file size). The same
    program lies in every folder of its event: the newest file counts."""
    try:
        codexes = {r[0] for r in connection.execute("SELECT codex FROM calendar")}
    except sqlite3.OperationalError:
        return 0
    known = dict(connection.execute("SELECT codex, size FROM event_program_file").fetchall())
    if db.get_meta(connection, "program_parser") != PARSER_VERSION:
        known = {}
    newest: dict[str, tuple] = {}
    for path in Path(archive).glob("*/*PROG.pdf"):
        codex = path.name[:-len("PROG.pdf")]
        if codex in codexes:
            stat = path.stat()
            newest[codex] = max(newest.get(codex, (0,)), (stat.st_mtime, stat.st_size, str(path)))
    count = 0
    for codex, (_, size, path) in sorted(newest.items()):
        if known.get(codex) == size:
            continue
        try:
            program = read_program(path)
        except Exception as error:   # a broken PDF must not stop the import
            log(f"  {Path(path).name}: {error}")
            continue
        with connection:
            connection.execute("DELETE FROM event_program WHERE codex = ?", (codex,))
            connection.executemany(
                "INSERT INTO event_program(codex, date, time, type, gender, cup, team, rounds) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                [(codex, *(r[k] for k in ("date", "time", "type", "gender", "cup", "team", "rounds"))) for r in program["rows"]])
            connection.execute("INSERT OR REPLACE INTO event_program_file(codex, size, updated) VALUES (?, ?, ?)",
                               (codex, size, program["updated"]))
        count += 1
    if db.get_meta(connection, "program_parser") != PARSER_VERSION:
        with connection:
            db.set_meta(connection, "program_parser", PARSER_VERSION)
    return count


def main() -> int:
    parser = argparse.ArgumentParser(description="Event programs of the PDF archive into the database")
    parser.add_argument("--db", type=Path, help=f"database (default: {paths.find_db_path()})")
    parser.add_argument("--archive", type=Path, help=f"PDF archive (default: {paths.pdf_archive_directory()})")
    args = parser.parse_args()
    connection = db.connect(args.db or paths.find_db_path())
    try:
        print(f"Event programs: {import_programs(connection, args.archive or paths.pdf_archive_directory())} read")
    finally:
        connection.close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
