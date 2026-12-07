"""After an update: new jumpers and hills go into the lists by themselves.

An update imports jumps of jumpers and competitions on hills the lists do not
know yet. Instead of a list to type in by hand (☰ › Lists), this fills in what
the archive already has, without asking FIS again:

- Jumper (FIS code with jumps, no row in ``jumper``): name and NSA of the
  result lists, gender of the competitions (M / W), date of birth, club and
  skis from the sheet Ranglisten of the event workbooks (pdf2xlsx reads them
  from the start lists), else the birth year of ``fis_athletes.csv``.
- Hill (competition with place and «HS…» but no hill in the list): HS, K,
  meter value, wind and gate factors of its result PDF (table pdf_hill); what
  the PDF lacks from its FIS certificate (table homologation: K, gate and wind
  factors), the meter value from K, the UTC offsets from its nation.

What is still empty goes to the table ``todo`` (☰ › Lists › ToDo): jumpers
without date of birth, club or skis (neutral athletes AIN: the own NSA),
hills without the points per gate of the DGW or the UTC offsets. An item is
done when its fields are filled; it can also be dismissed.

Only when the database keeps the lists (meta lists_master = db). The changes
are in change_log with the user «update».
"""

from __future__ import annotations

import csv
import json
import re
import sqlite3
from datetime import date, datetime
from pathlib import Path

from . import lists
from .db import now

USER = "update"
NEUTRAL = ("AIN",)   # individual neutral athletes: the list keeps their own NSA
JUMPER_TODO = ("dob", "club", "skis")
HILL_TODO = ("pts_gate_dgw", "utc_summer", "utc_winter", "headwind", "tailwind", "gate_factor")
FIELD_NAMES = {"dob": "date of birth", "club": "club", "skis": "skis", "nsa": "own NSA",
               "gender": "gender", "pts_gate_dgw": "Pts / Gate DGW", "utc_summer": "UTC summer",
               "utc_winter": "UTC winter", "headwind": "headwind", "tailwind": "tailwind",
               "gate_factor": "gate factor"}


def lists_in_database(connection: sqlite3.Connection) -> bool:
    row = connection.execute("SELECT value FROM meta WHERE key = 'lists_master'").fetchone()
    return bool(row) and row[0] == "db"


# ---------- jumpers ----------
def split_name(name: str) -> tuple[str, str]:
    """'VON GRUENIGEN Remo' -> ('VON GRUENIGEN', 'Remo'): the words in capitals are the surname."""
    words = (name or "").split()
    upper = [w for w in words if w == w.upper() and re.search(r"[^\W\d_]", w)]
    return " ".join(upper) or " ".join(words), " ".join(w for w in words if w not in upper)


def _dob(value) -> str | None:
    if isinstance(value, datetime):
        return value.date().isoformat()
    if isinstance(value, date):
        return value.isoformat()
    text = str(value or "").strip()
    for pattern in ("%Y-%m-%d", "%d.%m.%Y", "%d %b %Y", "%d-%m-%Y"):
        try:
            return datetime.strptime(text.title() if "%b" in pattern else text, pattern).date().isoformat()
        except ValueError:
            continue
    return None


def workbook_of(archive: Path, competition: str) -> Path | None:
    """The workbook of an event folder (named as the competition)."""
    direct = Path(archive) / competition / f"{competition}.xlsx"
    if direct.is_file():
        return direct
    return next(iter(sorted(Path(archive).glob(f"*/{glob_escape(competition)}.xlsx"))), None)


def glob_escape(text: str) -> str:
    return re.sub(r"([\[\]*?])", r"[\1]", text)


def workbook_people(path: Path, codes: set[int]) -> dict[int, dict]:
    """{FIS code: {dob, club, skis}} from the sheet Ranglisten (first value found)."""
    from openpyxl import load_workbook
    found: dict[int, dict] = {}
    try:
        book = load_workbook(path, read_only=True, data_only=True)
    except Exception:   # a broken workbook must not stop the update
        return found
    try:
        if "Ranglisten" not in book.sheetnames:
            return found
        rows = book["Ranglisten"].iter_rows(values_only=True)
        head = {name: index for index, name in enumerate(next(rows, ()) or ())}
        if "FIS_Code" not in head:
            return found
        get = lambda row, name: row[head[name]] if name in head and head[name] < len(row) else None  # noqa: E731
        for row in rows:
            try:
                code = int(get(row, "FIS_Code"))
            except (TypeError, ValueError):
                continue
            if code not in codes:
                continue
            person = found.setdefault(code, {})
            for key, column, convert in (("dob", "Date of Birth", _dob), ("club", "Club", _text),
                                         ("skis", "Ski Brand", _text)):
                if not person.get(key):
                    person[key] = convert(get(row, column))
    finally:
        book.close()
    return found


def _text(value) -> str | None:
    text = str(value).strip() if value is not None else ""
    return text or None


def athlete_years(folder: Path, codes: set[int]) -> dict[int, int]:
    """{FIS code: birth year} of fis_athletes.csv (FIS results page)."""
    path = folder / "fis_athletes.csv"
    years: dict[int, int] = {}
    if not path.is_file():
        return years
    with path.open(encoding="utf-8-sig", newline="") as handle:
        for row in csv.DictReader(handle):
            try:
                code, year = int(row.get("fis_code") or 0), int(row.get("birth_year") or 0)
            except ValueError:
                continue
            if code in codes and year:
                years.setdefault(code, year)
    return years


def missing_jumpers(connection: sqlite3.Connection) -> list[dict]:
    rows = connection.execute(
        "SELECT j.fis_code, MAX(j.name_pdf), MAX(j.nsa), GROUP_CONCAT(DISTINCT c.gender), "
        "GROUP_CONCAT(DISTINCT c.name) "
        "FROM jump j JOIN round r ON r.round_id = j.round_id JOIN competition c ON c.comp_id = r.comp_id "
        "LEFT JOIN jumper p ON p.fis_code = j.fis_code "
        "WHERE p.fis_code IS NULL AND j.fis_code IS NOT NULL AND j.name_pdf IS NOT NULL "
        "GROUP BY j.fis_code").fetchall()
    return [{"fis_code": code, "name": name, "nsa": nsa or "",
             "genders": {g for g in (genders or "").split(",") if g in ("M", "W")},
             "competitions": sorted((comps or "").split(","), reverse=True)}
            for code, name, nsa, genders, comps in rows]


def add_jumpers(connection: sqlite3.Connection, archive: Path, log=print) -> list[dict]:
    """Put the missing jumpers into the list; returns the rows added."""
    missing = missing_jumpers(connection)
    if not missing:
        return []
    details: dict[int, dict] = {}
    open_codes = {m["fis_code"] for m in missing}
    # newest competitions first, until each jumper has his values (at most 20 workbooks)
    for competition in sorted({c for m in missing for c in m["competitions"]}, reverse=True)[:20]:
        wanted = {code for code in open_codes if not all((details.get(code) or {}).get(k) for k in JUMPER_TODO)}
        if not wanted:
            break
        book = workbook_of(archive, competition)
        if book is None:
            continue
        for code, values in workbook_people(book, wanted).items():
            person = details.setdefault(code, {})
            for key, value in values.items():
                if value and not person.get(key):
                    person[key] = value
        for code, year in athlete_years(book.parent, wanted).items():
            details.setdefault(code, {}).setdefault("birth_year", year)
    added = []
    for m in missing:
        surname, firstname = split_name(m["name"])
        person = details.get(m["fis_code"], {})
        nsa = m["nsa"] if re.fullmatch(r"[A-Z]{3}", m["nsa"] or "") else None
        data = {"fis_code": m["fis_code"], "nsa": nsa, "surname": surname, "firstname": firstname,
                "gender": next(iter(m["genders"])) if len(m["genders"]) == 1 else None,
                "dob": person.get("dob"), "birth_year": person.get("birth_year"),
                "club": person.get("club"), "skis": person.get("skis")}
        if not nsa:
            log(f"  {m['name']} ({m['fis_code']}): no NSA, not added")
            continue
        try:
            jumper = lists.save_jumper(connection, data, USER, new=True)
        except lists.ListError as error:
            log(f"  {m['name']} ({m['fis_code']}): {error}")
            continue
        added.append(jumper)
        log(f"  new jumper: {jumper['label']}")
        note = f"{nsa}: neutral athlete, enter the own NSA (e.g. BLR)" if nsa in NEUTRAL else None
        add_todo(connection, "jumper", jumper["fis_code"], jumper_missing(jumper), note)
    return added


def jumper_missing(jumper: dict) -> list[str]:
    fields = [f for f in JUMPER_TODO if not jumper.get(f) and not (f == "dob" and jumper.get("birth_year"))]
    if not jumper.get("gender"):
        fields.append("gender")
    if jumper.get("nsa") in NEUTRAL:
        fields.append("nsa")
    return fields


# ---------- hills ----------
def missing_hills(connection: sqlite3.Connection) -> list[dict]:
    """Competitions without a hill whose place and «HS…» name a hill not in the list."""
    rows = connection.execute(
        "SELECT c.place || ' ' || c.hill_label AS hill_id, MAX(c.comp_id) "
        "FROM competition c LEFT JOIN hill h ON h.hill_id = c.place || ' ' || c.hill_label "
        "WHERE c.hill_id IS NULL AND h.hill_id IS NULL AND c.place IS NOT NULL AND c.hill_label GLOB 'HS[0-9]*' "
        "GROUP BY 1").fetchall()
    return [{"hill_id": hill_id, "comp_id": comp_id} for hill_id, comp_id in rows]


def pdf_values(connection: sqlite3.Connection, comp_id: int) -> dict:
    """The hill values of the newest result PDF of a competition (table pdf_hill)."""
    try:
        row = connection.execute(
            "SELECT p.hs, p.hs95, p.k, p.meter_value, p.gate_factor, p.headwind, p.tailwind "
            "FROM round r JOIN pdf_hill p ON p.source = r.source_rl "
            "WHERE r.comp_id = ? AND p.hs IS NOT NULL ORDER BY r.round_no DESC LIMIT 1", (comp_id,)).fetchone()
    except sqlite3.OperationalError:   # no table pdf_hill yet
        return {}
    if not row:
        return {}
    hs, hs95, k, meter, gate, head, tail = row
    return {"hs": hs, "hs95": hs95, "k": k, "pts_per_m": meter, "gate_factor": gate,
            "headwind": head, "tailwind": tail}


def certificate(connection: sqlite3.Connection, hill_id: str) -> dict | None:
    """The FIS homologation of a new hill (same HS, about the same place;
    sie.homologation.match_hill), the winter certificate first, the newest
    first; it gets the hill_id. None without one."""
    from .homologation import match_hill
    try:
        rows = connection.execute(
            "SELECT certificate, place, name, hs, k, gate_pts, head_pts, tail_pts, nation, mat, issued "
            "FROM homologation WHERE hill_id IS NULL OR hill_id = ?", (hill_id,)).fetchall()
    except sqlite3.OperationalError:   # no table yet
        return None
    keys = ("certificate", "place", "name", "hs", "k", "gate_pts", "head_pts", "tail_pts", "nation", "mat", "issued")
    found = [dict(zip(keys, row)) for row in rows]
    found = [row for row in found if match_hill(row, [hill_id])]
    if not found:
        return None
    # the winter certificate (not mats), the newest
    best = sorted([r for r in found if not r["mat"]] or found, key=lambda r: r["issued"] or "", reverse=True)[0]
    with connection:
        connection.execute("UPDATE homologation SET hill_id = ? WHERE certificate IN (%s)"
                           % ",".join("?" * len(found)), (hill_id, *[r["certificate"] for r in found]))
    return best


# FIS meter value (points per metre) by the K-point: (lowest K, Pts./m)
# (checked 7 Dec 2026 against the 164 hills of the list: all from K 25 on; the
# very small hills differ, so none below K 25)
METER_VALUES = ((170, 1.2), (100, 1.8), (80, 2.0), (70, 2.2), (60, 2.4), (50, 2.8), (40, 3.2),
                (35, 3.6), (30, 4.0), (25, 4.4))


def meter_value(k: float) -> float | None:
    return next((value for low, value in METER_VALUES if k >= low), None)


# (UTC summer, UTC winter) of the nations with one time zone (as the hill list:
# AUT 2 / 1). Nations with several zones (USA, CAN, RUS) are not here: ToDo.
UTC_OF_NATION = {
    **{nation: (2, 1) for nation in ("AUT", "GER", "SUI", "ITA", "SLO", "POL", "CZE", "SVK", "NOR", "SWE", "FRA",
                                     "AND", "ESP", "LIE", "CRO", "BIH", "SRB", "HUN", "NED", "BEL", "DEN", "MNE",
                                     "MKD", "LUX")},
    **{nation: (3, 2) for nation in ("FIN", "EST", "LAT", "LTU", "ROU", "BUL", "UKR", "GRE", "MDA")},
    "GBR": (1, 0), "ISL": (0, 0), "TUR": (3, 3), "BLR": (3, 3), "GEO": (4, 4), "ARM": (4, 4),
    "KAZ": (5, 5), "KGZ": (6, 6), "CHN": (8, 8), "JPN": (9, 9), "KOR": (9, 9),
}


def utc_of_nation(connection: sqlite3.Connection, nation: str | None) -> tuple | None:
    """(UTC summer, UTC winter) of a nation: the table of the nations with one
    time zone, else the hills of the nation already in the list when they all
    have the same; None for several zones (USA, CAN, RUS …)."""
    if not nation:
        return None
    if nation in UTC_OF_NATION:
        return UTC_OF_NATION[nation]
    try:
        rows = connection.execute(
            "SELECT DISTINCT h.utc_summer, h.utc_winter FROM hill h "
            "JOIN homologation m ON m.hill_id = h.hill_id "
            "WHERE m.nation = ? AND h.utc_summer IS NOT NULL AND h.utc_winter IS NOT NULL", (nation,)).fetchall()
    except sqlite3.OperationalError:
        return None
    return tuple(rows[0]) if len(rows) == 1 else None


def add_hills(connection: sqlite3.Connection, log=print) -> list[dict]:
    """Put the missing hills into the list; returns the rows added. Values the
    result PDF does not give come from the FIS certificate of the hill, the
    UTC offsets from the other hills of its nation."""
    added = []
    for m in missing_hills(connection):
        values = pdf_values(connection, m["comp_id"])
        hs_of_name = int(re.search(r"HS(\d+)$", m["hill_id"]).group(1))
        cert = certificate(connection, m["hill_id"])
        notes = []
        if cert:
            for key, cert_key in (("k", "k"), ("gate_factor", "gate_pts"), ("headwind", "head_pts"),
                                  ("tailwind", "tail_pts")):
                if values.get(key) is None and cert.get(cert_key) is not None:
                    values[key] = cert[cert_key]
                    notes.append(key)
            utc = utc_of_nation(connection, cert.get("nation"))
            if utc:
                values["utc_summer"], values["utc_winter"] = utc
                notes.append(f"UTC of {cert['nation']}")
        if values.get("pts_per_m") is None and values.get("k"):
            values["pts_per_m"] = meter_value(values["k"])
            notes.append("Pts./m of K")
        data = {"hill_id": m["hill_id"], **values, "hs": values.get("hs") or hs_of_name,
                "aliases": [{"name_pdf": m["hill_id"]}]}
        if notes:
            log(f"  {m['hill_id']}: from the certificate / derived: {', '.join(notes)}")
        try:
            hill = lists.save_hill(connection, data, USER, new=True)
        except lists.ListError as error:
            # e.g. no K or meter value in the PDFs: only the ToDo item
            log(f"  {m['hill_id']}: {error}")
            add_todo(connection, "hill", m["hill_id"], ["hs", "k", "pts_per_m", *HILL_TODO],
                     f"not in the list: {error}")
            continue
        added.append(hill)
        log(f"  new hill: {hill['hill_id']}")
        add_todo(connection, "hill", hill["hill_id"], hill_missing(hill),
                 None if cert else "no FIS certificate found (☰ › Update homologations?)")
    return added


def hill_missing(hill: dict) -> list[str]:
    return [f for f in HILL_TODO if hill.get(f) is None]


# ---------- ToDo ----------
def add_todo(connection: sqlite3.Connection, list_name: str, key, fields: list[str], note: str | None) -> None:
    if not fields:
        return
    with connection:
        connection.execute(
            "INSERT INTO todo(list, key, fields, note, created) VALUES (?,?,?,?,?) "
            "ON CONFLICT(list, key) DO UPDATE SET fields = excluded.fields, note = excluded.note, done = NULL",
            (list_name, str(key), json.dumps(fields), note, now()))


def refresh(connection: sqlite3.Connection) -> int:
    """Check the open items against the lists: filled fields go, an item
    with none left is done. Returns the number of open items."""
    open_items = connection.execute("SELECT id, list, key FROM todo WHERE done IS NULL").fetchall()
    with connection:
        for item_id, list_name, key in open_items:
            if list_name == "jumper":
                row = connection.execute("SELECT nsa, gender, dob, birth_year, club, skis FROM jumper "
                                         "WHERE fis_code = ?", (int(key),)).fetchone()
                current = dict(zip(("nsa", "gender", "dob", "birth_year", "club", "skis"), row)) if row else None
                fields = jumper_missing(current) if current else None
            else:
                row = connection.execute(f"SELECT {', '.join(HILL_TODO)}, hs, k, pts_per_m FROM hill "
                                         "WHERE hill_id = ?", (key,)).fetchone()
                current = dict(zip((*HILL_TODO, "hs", "k", "pts_per_m"), row)) if row else None
                fields = hill_missing(current) if current else None
            if fields is None:   # not in the list (any more): stays open as it is
                continue
            if fields:
                connection.execute("UPDATE todo SET fields = ? WHERE id = ?", (json.dumps(fields), item_id))
            else:
                connection.execute("UPDATE todo SET done = ?, fields = '[]' WHERE id = ?", (now(), item_id))
    return connection.execute("SELECT COUNT(*) FROM todo WHERE done IS NULL").fetchone()[0]


def todo_list(connection: sqlite3.Connection) -> list[dict]:
    """The open items, then those done in the last 30 days (☰ › Lists › ToDo)."""
    refresh(connection)
    rows = connection.execute(
        "SELECT t.id, t.list, t.key, t.fields, t.note, t.created, t.done, "
        "CASE t.list WHEN 'jumper' THEN (SELECT label FROM jumper WHERE fis_code = CAST(t.key AS INTEGER)) "
        "ELSE t.key END "
        "FROM todo t WHERE t.done IS NULL OR t.done >= datetime('now', '-30 days') "
        "ORDER BY t.done IS NOT NULL, t.created DESC").fetchall()
    return [{"id": item_id, "list": list_name, "key": key,
             "fields": [FIELD_NAMES.get(f, f) for f in json.loads(fields or "[]")],
             "note": note, "created": created, "done": done, "label": label or key}
            for item_id, list_name, key, fields, note, created, done, label in rows]


def dismiss(connection: sqlite3.Connection, item_id: int, user: str) -> None:
    with connection:
        if not connection.execute("UPDATE todo SET done = ? WHERE id = ? AND done IS NULL",
                                  (now(), item_id)).rowcount:
            raise lists.ListError(f"ToDo {item_id}: not open.")


def run(connection: sqlite3.Connection, archive: Path, log=print) -> dict:
    """After an update: hills first (the jumpers' workbooks are not affected)."""
    if not lists_in_database(connection):
        return {"hills": [], "jumpers": [], "todo": 0, "skipped": True}
    hills = add_hills(connection, log)
    jumpers = add_jumpers(connection, archive, log)
    return {"hills": hills, "jumpers": jumpers, "todo": refresh(connection), "skipped": False}
