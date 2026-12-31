"""Cup standings of the FIS (PDFs in the event folders of the archive):
World Cup <codex>WC.pdf, Grand Prix <codex>STGP.pdf, Continental, FIS,
Inter-Continental, Alpen Cup <codex>STC.pdf. Per cup, gender and season
the newest file of the archive is read: the events (number, place, date)
and per jumper the points of each event, the total and the rank. The
jumper page draws from it the cup points of a season as a staircase, also
for events without a result list in the archive.

    py -m sie.standings --db C:\\SJdata\\sie.db
"""

from __future__ import annotations

import argparse
import json
import re
import sqlite3
from pathlib import Path

import pdfplumber

from . import db, paths

PARSER_VERSION = "5"
MONTHS = {"JAN": 1, "FEB": 2, "MAR": 3, "MRC": 3, "APR": 4, "MAY": 5, "JUN": 6, "JUNE": 6, "JUL": 7, "JULY": 7,
          "AUG": 8, "SEP": 9, "SEPT": 9, "OCT": 10, "NOV": 11, "DEC": 12}
_MONTH = "(" + "|".join(sorted(MONTHS, key=len, reverse=True)) + ")"
# «3 Villach, AUT (HS98) 22 AUG 2026»; lists from Dec 2026 (EWOXX): «✓5 Frenštát …, CZE (HS106)04 SEPT 2026»
EVENT = re.compile(r"(?:^|\s|✓)(\d{1,2}) (\D.*?) ?(\d{1,2}) " + _MONTH + r" (\d{4})(?=\s|$)")
# Alpen Cup, OPA (winlaufen): «1 - Hinterzarten, GER (HS108) - 14.09.2024», «1: Oberstdorf, GER (HS106) - 19 SEP»
EVENT_DOTS = re.compile(r"(?:^|\s)(\d{1,2}) ?[-:] (\D.*?) - (\d{1,2})\.(\d{2})\.(\d{4})")
EVENT_NO_YEAR = re.compile(r"(?:^|\s)(\d{1,2}): (\D.*?) (\d{1,2}) " + _MONTH + r"(?=\s|$)")
DOC_DATE = re.compile(r"\b(\d{2})\.(\d{2})\.(\d{4})\b")
RANK = re.compile(r"\d{1,3}\.")
# EWOXX lists: the rank behind the change against the last list in colour, «–11.», «↑315.» (up 3, 15th), «NEW147.»
MARKED_RANK = re.compile(r"(?:[–↑↓-]|NEW)\d*\.")
SECTIONS = {"MEN": "M", "WOMEN": "W", "LADIES": "W"}
COLUMN = re.compile(r"\d{1,2}\.?")
NSA = re.compile(r"[A-Z]{3}")
# file kind -> accepted when the first lines say so («CUP STANDINGS», from Dec 2026 «CUP STANDING»);
# the cup comes from the folder (STC) or the kind
KINDS = {"WC": ("WC", "world cup standing"), "STGP": ("GP", "grand prix standing"), "STC": (None, "cup standing")}
CUP_CATEGORIES = ("COC", "FC", "ICOC", "OPA", "AC")   # STC: the category of the folder
FOLDER = re.compile(r"^(\d{4})-(\d{2})-(\d{2}) ([MWA]) (\S+) ")


# One season from May to April (summer and winter together): FIS Cup, OPA, Alpen Cup.
WHOLE_YEAR = ("FC", "OPA", "AC")


def _season_key(year: int, month: int, cup: str = "") -> str:
    """Summer (May to October): «2026»; winter: «2026/2027»; FIS Cup, OPA,
    Alpen Cup: one season from May to April, «2026/2027»."""
    if 5 <= month <= 10 and cup not in WHOLE_YEAR:
        return str(year)
    start = year if month >= 5 else year - 1
    return f"{start}/{start + 1}"


def _lines(page) -> list[list[dict]]:
    words = sorted(page.extract_words(), key=lambda w: (round(w["top"]), w["x0"]))
    lines: list[list[dict]] = []
    for word in words:
        if lines and abs(lines[-1][0]["top"] - word["top"]) < 2.5:
            lines[-1].append(word)
        else:
            lines.append([word])
    for line in lines:
        line.sort(key=lambda w: w["x0"])
    return lines


def _black(char: dict) -> bool:
    color = char.get("non_stroking_color")
    if not isinstance(color, (tuple, list)):
        return color in (None, 0)
    return all(c == 0 for c in color) or (len(color) == 4 and tuple(color[:3]) == (0, 0, 0))


def _marked_rank(anchor: dict, chars: list[dict]) -> int | None:
    """The rank of an EWOXX rank word: its black digits (the change before it is coloured)."""
    digits = "".join(c["text"] for c in sorted(chars, key=lambda c: c["x0"])
                     if c["text"].isdigit() and _black(c) and abs(c["top"] - anchor["top"]) < 1.5
                     and anchor["x0"] - 0.5 <= c["x0"] and c["x1"] <= anchor["x1"] + 0.5)
    return int(digits) if digits else None


def _event_year(month: int, document: tuple[int, int] | None) -> int | None:
    """The year of an event «19 SEP» from the date of the list (season May to April)."""
    if document is None:
        return None
    year, doc_month = document
    start = year if doc_month >= 5 else year - 1
    return start if month >= 5 else start + 1


def _place(text: str) -> str:
    return text.split(" - ")[0].split(" |")[0].strip(" -|,")


def read_standings(path: Path | str, gender: str | None = None) -> dict:
    """{title, head, events: [{no, place, date}], rows: [{rank, name, nsa, total, points: {no: pts}}]}.
    The points of an event: the number in its column (the x of the event
    number in the head line «RANK NAME NSA 1 2 3 …», «Rank Athlete NSA Total 1 2 …»
    or «Rang Name Nation 1. 2. … Summe»). gender M/W: only that part of a list
    with «Men» and «Women» (Alpen Cup 2025/26)."""
    events: dict[int, dict] = {}
    rows: list[dict] = []
    title = head = ""
    document = None
    columns: dict[int, float] = {}
    total_x = name_x = nsa_x = None
    plain = False   # winlaufen lists: the rank without a dot, one line per jumper
    section = None  # winlaufen lists with men and women: «Men» / «Women» above the rows
    with pdfplumber.open(path) as pdf:
        for number, page in enumerate(pdf.pages):
            text = page.extract_text() or ""
            if number == 0:
                title = " ".join(text.split("\n")[:3])
                head = " ".join(text.split("\n")[:8])
                date = DOC_DATE.search(text)
                if date:
                    document = (int(date.group(3)), int(date.group(2)))
            for line in text.split("\n"):
                for m in EVENT.finditer(line):
                    no = int(m.group(1))
                    events.setdefault(no, {"no": no, "place": m.group(2).strip().rstrip(","),
                                           "date": f"{m.group(5)}-{MONTHS[m.group(4)]:02d}-{int(m.group(3)):02d}"})
                for m in EVENT_DOTS.finditer(line):
                    no = int(m.group(1))
                    events.setdefault(no, {"no": no, "place": _place(m.group(2)),
                                           "date": f"{m.group(5)}-{m.group(4)}-{int(m.group(3)):02d}"})
                for m in EVENT_NO_YEAR.finditer(line):
                    no, month = int(m.group(1)), MONTHS[m.group(4)]
                    year = _event_year(month, document)
                    if year:
                        events.setdefault(no, {"no": no, "place": _place(m.group(2)),
                                               "date": f"{year}-{month:02d}-{int(m.group(3)):02d}"})
            words = page.extract_words()
            head_top = None
            for line in _lines(page):
                texts = [w["text"].upper() for w in line]
                if "NAME" in texts or ("ATHLETE" in texts and "RANK" in texts):   # not «Athlete» in a footer
                    name_x = next(w["x0"] for w in line if w["text"].upper() in ("NAME", "ATHLETE"))
                if ("RANK" in texts or "RK" in texts or "RANG" in texts) and any(COLUMN.fullmatch(t) for t in texts):
                    # the head line: the columns of the events (older lists: «Rk Total 1 2 …», Name above)
                    plain = "RANG" in texts
                    head_top = line[0]["top"]
                    columns = {int(w["text"].rstrip(".")): (w["x0"] + w["x1"]) / 2 for w in line
                               if (COLUMN if plain else re.compile(r"\d{1,2}")).fullmatch(w["text"])}
                    nsa_x = next((w["x0"] for w in line if w["text"].upper() in ("NSA", "NATION", "NAT")), None)
                if "TOTAL" in texts or "SUMME" in texts:
                    total = next(w for w in line if w["text"].upper() in ("TOTAL", "SUMME"))
                    total_x = (total["x0"] + total["x1"]) / 2
            if not columns or name_x is None:
                continue
            targets = dict(columns)
            if total_x is not None:
                targets[0] = total_x
            left = min(targets.values()) - 25   # numbers right of this: points and total
            chars = page.chars
            markers = sorted((w["top"], SECTIONS[w["text"].upper()]) for w in words
                             if plain and w["text"].upper() in SECTIONS and abs(w["x0"] - name_x) < 4)
            for anchor in sorted(words, key=lambda w: (w["top"], w["x0"])):
                if anchor["x1"] > name_x + 2:
                    continue
                top = anchor["top"]
                if RANK.fullmatch(anchor["text"]):
                    rank = int(anchor["text"][:-1])
                elif MARKED_RANK.fullmatch(anchor["text"]):
                    rank = _marked_rank(anchor, chars)
                elif plain and anchor["text"].isdigit() and (head_top is None or top > head_top + 2):
                    rank = int(anchor["text"])
                else:
                    continue
                if rank is None:
                    continue
                if plain:
                    while markers and markers[0][0] < top:
                        section = markers.pop(0)[1]
                    # one line per jumper: rank, name, nation, club, points, sum
                    near = sorted((w for w in words if abs(w["top"] - top) < 2.5), key=lambda w: w["x0"])
                    nsa = next((w for w in near if NSA.fullmatch(w["text"]) and abs(w["x0"] - nsa_x) < 6), None)
                    if nsa is None:
                        continue
                    name_words = [w for w in near if w["x0"] >= name_x - 3 and w["x1"] <= nsa["x0"]]
                elif nsa_x is not None:
                    # rank, NSA and the numbers at about the same height, the name up to
                    # 7 higher (the line below with the event ranks or the club is ≥ 5 lower)
                    near = sorted((w for w in words if -7.5 < w["top"] - top < 4.5), key=lambda w: w["x0"])
                    nsa = next((w for w in near if NSA.fullmatch(w["text"]) and abs(w["x0"] - nsa_x) < 25), None)
                    if nsa is None:
                        continue
                    name_words = [w for w in near if w["x0"] >= name_x - 3 and w["x1"] <= nsa["x0"] and w["top"] < top + 2]
                else:
                    # older lists: the name about 6 higher, the nation 6 lower under the name
                    near = sorted((w for w in words if abs(w["top"] - top) < 9), key=lambda w: w["x0"])
                    nsa = next((w for w in near if NSA.fullmatch(w["text"]) and w["top"] > top + 2
                                and abs(w["x0"] - name_x) < 6), None)
                    if nsa is None:
                        continue
                    name_words = [w for w in near if w["top"] < top - 2 and w["x0"] >= name_x - 3 and w["x0"] < left]
                name = " ".join(w["text"] for w in name_words if not w["text"].isdigit())
                numbers = [w for w in near if w["text"].isdigit() and w["x0"] > max(left, nsa["x1"])]
                points: dict[int, int] = {}
                total = None
                for w in numbers:
                    x = (w["x0"] + w["x1"]) / 2
                    no = min(targets, key=lambda k: abs(targets[k] - x))
                    if no == 0:
                        total = int(w["text"])
                    else:
                        points[no] = int(w["text"])
                if name and (gender is None or section in (None, gender)):
                    rows.append({"rank": rank, "name": name, "nsa": nsa["text"],
                                 "total": total, "points": points})
            if markers:   # a «Women» below the last row of the page
                section = markers[-1][1]
    return {"title": title, "head": head, "events": [events[k] for k in sorted(events)], "rows": rows}


def is_standings(data: dict, kind: str) -> bool:
    """A standings list of that kind: its first lines say so, or (older Continental
    Cup lists, «FIS SKI JUMPING CONTINENTAL CUP Season 2018/2019») a season with events and points."""
    if not data["rows"]:
        return False
    head = data.get("head", data["title"]).lower().replace(" ", "")
    if KINDS[kind][1].replace(" ", "") in head:
        return True
    return kind == "STC" and "season" in head and len(data["events"]) >= 2 and any(r["points"] for r in data["rows"])


def candidates(archive: Path) -> dict[tuple, list[Path]]:
    """The standings files per (cup, gender, season) of the archive, newest first."""
    found: dict[tuple, list[tuple[str, Path]]] = {}
    for kind, (cup_of_kind, _) in KINDS.items():
        for path in Path(archive).glob(f"*/*{kind}.pdf"):
            stem = path.name[:-len(f"{kind}.pdf")]
            if not re.fullmatch(r"\d{4}JP\d{4}", stem):   # not e.g. …WCSL.pdf, …NCS.pdf
                continue
            folder = FOLDER.match(path.parent.name)
            if not folder:
                continue
            year, month, day, gender, category = folder.groups()
            cup = cup_of_kind or (category if category in CUP_CATEGORIES else None)
            if not cup or gender == "A" or (kind == "WC" and category != "WC") or (kind == "STGP" and category != "GP"):
                continue
            key = (cup, gender, _season_key(int(year), int(month), cup))
            date = f"{year}-{month}-{day}"
            found.setdefault(key, []).append((f"{date}|{path.name}", path))
    return {key: [path for _, path in sorted(files, reverse=True)] for key, files in found.items()}


# dates printed wrong: (cup, gender, season, number of the event) -> the day of the result list
DATE_FIXES = {("COC", "M", "2022/2023", 19): "2023-03-03"}   # Iron Mountain, «03 FEB 2023»


def import_standings(connection: sqlite3.Connection, archive: Path, log=print) -> int:
    """Read the newest file of each cup, gender and season when it is new or
    changed (or the reading changed); jumpers found by name and NSA in the jumps."""
    known = {(r[0], r[1], r[2]): (r[3], r[4]) for r in connection.execute(
        "SELECT cup, gender, season, file, size FROM cup_standing_file").fetchall()}
    if db.get_meta(connection, "standings_parser") != PARSER_VERSION:
        known = {}
        with connection:   # all read again (the seasons may be cut differently)
            for table in ("cup_standing", "cup_standing_event", "cup_standing_file"):
                connection.execute(f"DELETE FROM {table}")
    fis, sex = {}, {}
    for surname, firstname, nsa, code, of in connection.execute("SELECT surname, firstname, nsa, fis_code, gender FROM jumper"):
        sex[code] = of
        fis[(f"{surname or ''} {firstname or ''}".strip().upper(), nsa)] = code
    for name, nsa, code in connection.execute(
            "SELECT name_pdf, nsa, fis_code FROM jump WHERE name_pdf IS NOT NULL AND nsa IS NOT NULL GROUP BY name_pdf, nsa"):
        fis[(name.upper(), nsa)] = code
    # «NIKAIDO R.» (older World Cup lists): surname and the first letter, when only one jumper of the
    # gender has them (LARSON C.: Casey, not Cara; SATO Y.: Yukiya, not Yuzuki)
    initials: dict[tuple, set] = {}
    for (name, nsa), code in fis.items():
        parts = name.split(" ")
        for i in range(1, len(parts)):
            if parts[i][:1].isalpha():
                initials.setdefault((f"{' '.join(parts[:i])} {parts[i][0]}.", nsa), set()).add(code)

    def code_of(name: str, nsa: str, gender: str):
        key = (name.upper(), nsa)
        if key in fis:
            return fis[key]
        codes = {code for code in initials.get(key, ()) if (sex.get(code) or gender) == gender}
        return next(iter(codes)) if len(codes) == 1 else None
    count = 0
    for (cup, gender, season), paths_ in sorted(candidates(archive).items()):
        # the newest file that is a standings list (an AC folder may hold another «…STC.pdf»); with several of the
        # last day the one with the most competitions scored, the codex alone does not tell (Zakopane 13.03.2022: 4006 after 4044)
        day = paths_[0].parent.name[:10]
        newest = [path for path in paths_ if path.parent.name[:10] == day]
        all_size = sum(path.stat().st_size for path in newest)
        read = known.get((cup, gender, season))
        if read and read[1] == all_size and read[0] in {f"{path.parent.name}/{path.name}" for path in newest}:
            continue
        data, most = None, -1
        for path in newest + paths_[len(newest):][:4]:
            if path not in newest and most >= 0:
                break
            name = f"{path.parent.name}/{path.name}"
            size = all_size if path in newest else path.stat().st_size
            if read == (name, size):
                break
            try:
                found = read_standings(path, gender)
            except Exception as error:   # a broken PDF must not stop the import
                log(f"  {name}: {error}")
                continue
            if is_standings(found, next(k for k in KINDS if path.name.endswith(f"{k}.pdf"))):
                scored = len({no for r in found["rows"] for no, value in r["points"].items() if value})
                if scored > most:   # equal: the higher codex (first here), it may hold corrected points
                    data, most, file, file_size = found, scored, name, size
            elif path == paths_[0]:   # the newest file is not read: say so (an older one is used)
                log(f"  {name}: not read as standings ({len(found['rows'])} rows), an older list is used")
        if data is None:
            continue
        with connection:
            connection.execute("DELETE FROM cup_standing WHERE cup = ? AND gender = ? AND season = ?", (cup, gender, season))
            connection.execute("DELETE FROM cup_standing_event WHERE cup = ? AND gender = ? AND season = ?",
                               (cup, gender, season))
            connection.executemany("INSERT INTO cup_standing_event(cup, gender, season, event_no, place, date) "
                                   "VALUES (?,?,?,?,?,?)",
                                   [(cup, gender, season, e["no"], e["place"], e["date"]) for e in data["events"]])
            connection.executemany(
                "INSERT OR REPLACE INTO cup_standing(cup, gender, season, name, nsa, fis_code, rank, total, points) "
                "VALUES (?,?,?,?,?,?,?,?,?)",
                [(cup, gender, season, r["name"], r["nsa"], code_of(r["name"], r["nsa"], gender), r["rank"],
                  r["total"], json.dumps(r["points"])) for r in data["rows"]])
            connection.execute("INSERT OR REPLACE INTO cup_standing_file(cup, gender, season, file, size) "
                               "VALUES (?,?,?,?,?)", (cup, gender, season, file, file_size))
        count += 1
    with connection:   # misprints of the FIS
        for key, day in DATE_FIXES.items():
            connection.execute("UPDATE cup_standing_event SET date = ? WHERE cup = ? AND gender = ? AND season = ? "
                               "AND event_no = ? AND date != ?", (day, *key, day))
    with connection:   # those without a jumper so far: perhaps he is in the lists now
        for cup, gender, season, name, nsa in connection.execute(
                "SELECT cup, gender, season, name, nsa FROM cup_standing WHERE fis_code IS NULL").fetchall():
            code = code_of(name, nsa, gender)
            if code:
                connection.execute("UPDATE cup_standing SET fis_code = ? WHERE cup = ? AND gender = ? AND season = ? "
                                   "AND name = ? AND nsa = ?", (code, cup, gender, season, name, nsa))
        db.set_meta(connection, "standings_parser", PARSER_VERSION)
    return count


EN_MONTHS = {m: i for i, m in enumerate(("JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT",
                                         "NOV", "DEC"), start=1)}
PERIOD_LINE = re.compile(r"(\d)\.\s*Period\s+(\d{1,2})\s+([A-Z]{3})\s+(\d{4})\s*-\s*(\d{1,2})\s+([A-Z]{3})\s+(\d{4})")

PERIOD_DOTS = re.compile(r"(\d)\.\s*Period[^(\n]*\((\d{2})\.(\d{2})\.(\d{4})\s*-\s*(\d{2})\.(\d{2})\.(\d{4})\)")


def read_wc_periods(path: Path) -> list[tuple]:
    """The World Cup periods in the head of a World Ranking / Allocation
    List: (period, start, end) as ISO dates."""
    import pdfplumber
    with pdfplumber.open(path) as document:
        text = document.pages[0].extract_text() or ""
    out = []
    for m in PERIOD_LINE.finditer(text):
        if m.group(3) in EN_MONTHS and m.group(6) in EN_MONTHS:
            start = f"{m.group(4)}-{EN_MONTHS[m.group(3)]:02d}-{int(m.group(2)):02d}"
            end = f"{m.group(7)}-{EN_MONTHS[m.group(6)]:02d}-{int(m.group(5)):02d}"
            out.append((int(m.group(1)), start, end))
    for m in PERIOD_DOTS.finditer(text):   # older: «1. Period 2023/2024 (29.07.2023 - 06.08.2023)»
        out.append((int(m.group(1)), f"{m.group(4)}-{m.group(3)}-{m.group(2)}", f"{m.group(7)}-{m.group(6)}-{m.group(5)}"))
    return out


def import_wc_periods(connection: sqlite3.Connection, archive: Path, log=print) -> int:
    """The World Cup periods of each season from the newest World Ranking
    List (…WCSL.pdf) or Allocation List (…WCAL.pdf) per gender and season of
    the archive; each lists the 7 periods it counts (the summer periods 1, 2
    in the season of their year). Periods of the season before still missing (no
    list of then: women 2025/26 II) come from the oldest list of the season."""
    files: dict[tuple, list] = {}
    for path in list(archive.glob("*/*WCAL.pdf")) + list(archive.glob("*/*WCSL.pdf")):
        parts = path.parent.name.split(" ")
        if len(parts) < 2 or parts[1] not in ("M", "W") or not re.match(r"\d{4}-\d{2}-\d{2}$", parts[0]):
            continue
        year, month = int(parts[0][:4]), int(parts[0][5:7])
        season = year if month >= 5 else year - 1
        files.setdefault((parts[1], season), []).append((parts[0], path.name, path))
    try:
        known = {r[0] for r in connection.execute("SELECT DISTINCT file FROM ranking_period")}
    except sqlite3.OperationalError:
        return 0
    count = 0
    for (gender, first_year), paths_ in sorted(files.items()):
        for _, _, path in sorted(paths_, reverse=True)[:3]:
            file = f"{path.parent.name}/{path.name}"
            if file in known:
                break
            try:
                periods = read_wc_periods(path)
            except Exception as error:   # a broken PDF must not stop the import
                log(f"  {file}: {error}")
                continue
            if len(periods) < 5:
                continue
            with connection:
                for period, start, end in periods:
                    year, month = int(start[:4]), int(start[5:7])
                    season = year if month >= 5 else year - 1
                    connection.execute("INSERT OR REPLACE INTO ranking_period(cup, gender, season, period, start, "
                                       "end, file) VALUES ('WC',?,?,?,?,?,?)", (gender, season, period, start, end, file))
            count += 1
            break
        season = first_year
        have = {r[0] for r in connection.execute("SELECT period FROM ranking_period WHERE cup = 'WC' AND gender = ? "
                                                 "AND season = ?", (gender, season - 1))}
        oldest = min(paths_)[2]
        file = f"{oldest.parent.name}/{oldest.name}"
        if len(have) == 7 or file in known:
            continue
        try:
            periods = read_wc_periods(oldest)
        except Exception as error:
            log(f"  {file}: {error}")
            continue
        with connection:
            for period, start, end in periods:
                if (int(start[:4]) if int(start[5:7]) >= 5 else int(start[:4]) - 1) == season - 1 and period not in have:
                    connection.execute("INSERT INTO ranking_period(cup, gender, season, period, start, end, file) "
                                       "VALUES ('WC',?,?,?,?,?,?)", (gender, season - 1, period, start, end, file))
    return count


def main() -> int:
    parser = argparse.ArgumentParser(description="Cup standings of the PDF archive into the database")
    parser.add_argument("--db", type=Path, help=f"database (default: {paths.find_db_path()})")
    parser.add_argument("--archive", type=Path, help=f"PDF archive (default: {paths.pdf_archive_directory()})")
    args = parser.parse_args()
    connection = db.connect(args.db or paths.find_db_path())
    try:
        count = import_standings(connection, args.archive or paths.pdf_archive_directory())
        print(f"World Cup periods: {import_wc_periods(connection, args.archive or paths.pdf_archive_directory())} lists read")
        total = connection.execute("SELECT COUNT(*) FROM cup_standing_file").fetchone()[0]
        print(f"Cup standings: {count} read, {total} in the database")
    finally:
        connection.close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
