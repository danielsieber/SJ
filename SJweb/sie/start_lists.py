"""Start lists of the FIS (<codex>SLQ.pdf qualification, SLR1.pdf 1st competition round, SLT.pdf training) of the running events,
into the table start_list, before the round is jumped: the field strength of SJP52 (sie.golf.field_strengths), provisional
from the training, final from the qualification, without one from the 1st round; and their start times (sie.check_times). Once the round has its results its jumps are the same list.

The PDFs name no FIS code: found by the name among the jumpers who jumped before.
"""

from __future__ import annotations

import json
import re
import sqlite3
import sys
import unicodedata
from datetime import date, timedelta
from pathlib import Path

from . import paths

KINDS = {"SLQ": "Q", "SLR1": "W", "SLT": "T", "SLT1": "T"}
FILE = re.compile(r"^(\d{4}JP\d{4})(SLQ|SLR1|SLT1?)\.pdf$", re.I)
MONTHS = {m: k for k, m in enumerate("JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC".split(), 1)}
DAY = re.compile(r"\b(?:MON|TUE|WED|THU|FRI|SAT|SUN)\w*,? (\d{1,2}) ([A-Z]{3})\w* (\d{4})", re.I)
DAYS_BACK = 3   # event folders (named after their last day) from so many days ago on


def key(name: str) -> str:
    """«KALINICHENKO Vitaliy» -> «kalinichenkovitaliy», without accents."""
    plain = unicodedata.normalize("NFKD", name.replace("ß", "ss").replace("ø", "o").replace("Ø", "O").replace("ł", "l").replace("Ł", "L"))
    return "".join(c for c in plain.casefold() if c.isalpha())


def head(text: str) -> dict:
    """day and individual (not a team event) of the first page."""
    top = re.sub(r"report created.*", "", text.split("BIB", 1)[0])   # the day of the printing can stand first
    m = DAY.search(top)
    month = m and MONTHS.get(m[2].upper())
    return {"day": f"{m[3]}-{month:02d}-{int(m[1]):02d}" if month else None,
            "individual": not re.search(r"\bTEAM\b", top, re.I)}


CLOCK = r"(\d{1,2}:\d\d)(?!\d)"


def start_times(text: str, kind: str) -> dict[str, str]:
    """{kind: "HH:MM"} on the first page: of the list itself, and of the training on the list of the qualification.
    The forms: «Start Time 1st 15:00» · «Start Time: 15:00» · «Training: Qualification: 8:30 16:30» (also Trial Round, 1st Round:
    the last time is the one of the list) · «1st Round Start / End: 08:30 Uhr»."""
    top = text.split("BIB", 1)[0]
    found = re.search(rf"Start Time 1st:?\s*{CLOCK}", top, re.I) or re.search(rf"Start Time:?\s*{CLOCK}", top, re.I)
    if found:
        return {kind: found[1].zfill(5)}
    alone = re.findall(rf"^\s*{CLOCK}\s*$", top, re.M)
    if alone:
        both = kind == "Q" and len(alone) > 1 and re.search(r"^\s*Training:", top, re.M)
        return {**({"T": alone[0].zfill(5)} if both else {}), kind: alone[-1].zfill(5)}
    found = re.search(rf"1st Round Start / End:\s*{CLOCK}", top, re.I)
    return {kind: found[1].zfill(5)} if found else {}


def read_list(path: Path) -> dict:
    """{day, individual, starts, names}; the names by SJpdf (pdf2xlsx_Startlisten)."""
    folder = str(paths.SJPDF_DIRECTORY / "pdf_to_xlsx")
    if folder not in sys.path:
        sys.path.insert(0, folder)
    import pymupdf
    from pdf2xlsx_Startlisten import extract_start_list   # noqa: E402  (SJpdf module)
    with pymupdf.open(path) as document:
        text = document[0].get_text()
    found = {**head(text), "starts": start_times(text, KINDS[FILE.match(Path(path).name)[2].upper()])}
    return {**found, "names": [row["Name"] for row in extract_start_list(path)]}


def codes(connection: sqlite3.Connection, gender: str) -> dict[str, int]:
    """{key(name): fis_code}: the list of jumpers and the names in the result lists, the latest one last."""
    out = {key(f"{r[1] or ''}{r[2] or ''}"): r[0] for r in connection.execute(
        "SELECT fis_code, surname, firstname FROM jumper WHERE gender = ?", (gender,))}
    for r in connection.execute(
            "SELECT j.fis_code, j.name_pdf, MAX(r.date) AS d FROM jump j JOIN round r ON r.round_id = j.round_id "
            "JOIN competition c ON c.comp_id = r.comp_id WHERE c.gender IN (?, 'A') AND j.name_pdf IS NOT NULL "
            "GROUP BY j.fis_code, j.name_pdf ORDER BY d", (gender,)):
        out[key(r[1])] = r[0]
    return out


def import_start_lists(connection: sqlite3.Connection, archive: Path, log=print, today: date | None = None) -> int:
    """The new or changed (file size) start lists of the event folders from three days ago on."""
    since = ((today or date.today()) - timedelta(days=DAYS_BACK)).isoformat()
    genders = dict(connection.execute("SELECT codex, gender FROM calendar").fetchall())
    known = {(r[0], r[1]): r[2] for r in connection.execute("SELECT codex, kind, size FROM start_list WHERE starts IS NOT NULL")}
    names: dict[str, dict] = {}
    count = 0
    for path in sorted(p for f in Path(archive).iterdir() if f.is_dir() and f.name[:10] >= since for p in f.glob("*SL*.pdf")):
        m = FILE.match(path.name)
        codex, kind = (m[1], KINDS[m[2].upper()]) if m else (None, None)
        gender, size = genders.get(codex), path.stat().st_size
        if gender not in ("M", "W") or known.get((codex, kind)) == size:
            continue
        try:
            found = read_list(path)
        except Exception as error:   # a broken PDF must not stop the import
            log(f"  {path.name}: {error}")
            continue
        if gender not in names:
            names[gender] = codes(connection, gender)
        jumpers = [names[gender].get(key(n)) for n in found["names"]]
        with connection:
            connection.execute(
                "INSERT OR REPLACE INTO start_list(codex, kind, size, day, individual, starters, jumpers, starts) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                (codex, kind, size, found["day"], int(found["individual"]), len(jumpers), json.dumps([f for f in jumpers if f]),
                 json.dumps(found.get("starts") or {})))
        known[(codex, kind)] = size
        count += 1
    return count


def of_event(connection: sqlite3.Connection, codexes, gender: str) -> list[dict]:
    """The start lists of the event of these codexes (FIS calendar: all codexes of its eventid and gender)."""
    marks = ",".join("?" * len(codexes))
    try:
        rows = connection.execute(
            f"SELECT s.codex, s.kind, s.day, s.individual, s.starters, s.jumpers FROM start_list s WHERE s.codex IN ({marks}) OR s.codex IN "
            f"(SELECT b.codex FROM calendar a JOIN calendar b ON b.eventid = a.eventid AND b.gender = ? WHERE a.codex IN ({marks})) "
            "ORDER BY s.day, s.codex", (*codexes, gender, *codexes)).fetchall()
    except sqlite3.Error:   # an older database without the table
        return []
    return [{**dict(r), "jumpers": json.loads(dict(r)["jumpers"])} for r in rows]


def competitions(connection: sqlite3.Connection, codexes, gender: str, teams=()) -> dict[str, tuple[str, str]]:
    """{codex of a qualification: (codex, day of its competition)} by the FIS calendar of the event: the next individual
    competition of its day or later without a qualification yet. teams: codexes known as team events; the others by the
    program of the FIS (a day with only team competitions)."""
    marks = ",".join("?" * len(codexes))
    try:
        rows = [dict(r) for r in connection.execute(
            f"SELECT DISTINCT b.codex, b.date, b.cat1, b.eventid FROM calendar a JOIN calendar b ON b.eventid = a.eventid AND b.gender = ? "
            f"WHERE a.codex IN ({marks}) ORDER BY b.date, b.codex", (gender, *codexes))]
        planned = {(r[0], r[1]): r[2] for r in map(lambda r: tuple(dict(r).values()), connection.execute(
            "SELECT k.eventid, p.date, MIN(COALESCE(p.team, 0)) AS team FROM event_program p JOIN calendar k ON k.codex = p.codex "
            f"WHERE p.type = 'W' AND p.gender IN (?, 'A', '') AND k.eventid IN (SELECT eventid FROM calendar WHERE codex IN ({marks})) "
            "GROUP BY k.eventid, p.date", (gender, *codexes)))}
    except sqlite3.Error:   # an older database
        return {}
    open_ones = [r for r in rows if r["cat1"] != "QUA" and r["codex"] not in teams and not planned.get((r["eventid"], r["date"]))]
    result = {}
    for q in (r for r in rows if r["cat1"] == "QUA"):
        target = next((r for r in open_ones if r["date"] >= q["date"]), None)
        if target:
            open_ones.remove(target)
            result[q["codex"]] = (target["codex"], target["date"])
    return result
