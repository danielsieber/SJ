"""Jumpers of the PDF archive without FIS code, with a substitute FIS code.

Jumpers of youth and national competitions often have no FIS code (no FIS
results page, or not on it). This script reads the Ranglisten sheet of every
workbook of C:\\downloaded_FIS_pdf, takes each jumper (name and NSA) still
without FIS_Code and gives him a substitute FIS code from 900001 on (after
the highest one already in Liste_Springer_ID), in the order of his first
competition. It writes Fehlende_JumperID Archiv.xlsx in the SJpdf data folder:

- Fehlende_JumperID: jumpers not in Liste_Springer_ID, columns A:H like the
  list (JumperID proposed by the rule of the list), to be pasted there.
- FIS_Code ergänzen: jumpers listed without FIS code: the code to enter.

After pasting the rows into SJ-Listen.xlsm, archive_xlsx.py gives every
jump of these jumpers their JumperID and substitute FIS code.
"""

from __future__ import annotations

import argparse
import sys
import unicodedata
import warnings
from collections import Counter
from dataclasses import dataclass, field
from datetime import date, datetime
from pathlib import Path
from typing import Any, Iterable

from openpyxl import Workbook, load_workbook
from openpyxl.styles import Font, PatternFill

PROJECT_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(PROJECT_ROOT))
sys.path.insert(0, str(Path(__file__).resolve().parent))
from archive_xlsx import OUTPUT_DIRECTORY  # noqa: E402
from pdf_to_xlsx.pdf2xlsx_FisAthletes import name_key  # noqa: E402
from pdf_to_xlsx.pdf2xlsx_Listen import (  # noqa: E402
    SJ_LISTEN_FILE, SjListen, _key, proposed_jumper_id, read_sj_listen,
)
from sj_paths import DATA_DIRECTORY  # noqa: E402

FIRST_CODE = 900001
OUTPUT_FILE = DATA_DIRECTORY / "Fehlende_JumperID Archiv.xlsx"
JUMPER_HEADERS = ("JumperID_pdf", "JumperID", "Name", "NSA", "Gender", "DoB", "FIS_Code", "JG", "Age")
INFO_HEADERS = ("Club", "Sprünge", "Erster Wettkampf", "Letzter Wettkampf", "Hinweis")
GENDERS = {"M": "M", "W": "F"}  # last letter of the category -> Liste_Springer_ID
HEADER_FILL = PatternFill(fill_type="solid", fgColor="FF17358A")
HEADER_FONT = Font(bold=True, color="FFFFFFFF")
MARK_FILL = PatternFill(fill_type="solid", fgColor="FFFFC7CE")
ASCII = str.maketrans({"Ä": "AE", "Ö": "OE", "Ü": "UE", "ä": "ae", "ö": "oe", "ü": "ue", "ß": "ss"})


@dataclass
class Person:
    names: Counter = field(default_factory=Counter)  # spellings of the PDFs
    nsa: str = ""
    jumper_ids: Counter = field(default_factory=Counter)  # JumperID of the rows (listed jumper)
    genders: set[str] = field(default_factory=set)
    dob: date | None = None
    club: str = ""
    jumps: int = 0
    folders: list[str] = field(default_factory=list)  # folder names (date first)

    @property
    def name(self) -> str:
        return self.names.most_common(1)[0][0]

    @property
    def jumper_id(self) -> str | None:
        return self.jumper_ids.most_common(1)[0][0] if self.jumper_ids else None


def ascii_name(name: Any) -> str:
    """'HÄFNER Mara' -> 'HAEFNER Mara' (JumperIDs of the list are ASCII)."""
    text = str(name or "").translate(ASCII)
    return unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode()


def _gender(folder_name: str) -> str | None:
    words = folder_name.split()
    return GENDERS.get(words[1][-1:]) if len(words) > 1 else None


def add_rows(people: dict[tuple, Person], folder_name: str, rows: Iterable[dict]) -> None:
    """Add the Ranglisten rows without FIS_Code of a folder."""
    for row in rows:
        if not row.get("Name") or row.get("FIS_Code") is not None:
            continue
        person = people.setdefault(name_key(row["Name"], row.get("NSA")), Person())
        person.names[str(row["Name"]).strip()] += 1
        person.nsa = person.nsa or str(row.get("NSA") or "").strip().upper()
        if row.get("JumperID"):
            person.jumper_ids[row["JumperID"]] += 1
        gender = _gender(folder_name)
        if gender:
            person.genders.add(gender)
        dob = row.get("Date of Birth")
        if isinstance(dob, datetime):
            dob = dob.date()
        if isinstance(dob, date):
            person.dob = dob
        if row.get("Club"):
            person.club = str(row["Club"]).strip()
        person.jumps += 1
        if folder_name not in person.folders:
            person.folders.append(folder_name)


def collect(archive: Path, log=print) -> dict[tuple, Person]:
    people: dict[tuple, Person] = {}
    folders = sorted(path for path in archive.iterdir() if path.is_dir())
    for number, folder in enumerate(folders, start=1):
        workbook_path = folder / f"{folder.name}.xlsx"
        if not workbook_path.is_file():
            continue
        if number % 100 == 0:
            log(f"[{number}/{len(folders)}] {folder.name}")
        with warnings.catch_warnings():
            warnings.simplefilter("ignore")
            workbook = load_workbook(workbook_path, read_only=True)
        try:
            if "Ranglisten" not in workbook.sheetnames:
                continue
            values = workbook["Ranglisten"].iter_rows(values_only=True)
            headers = next(values, None)
            if not headers or "FIS_Code" not in headers:
                continue
            add_rows(people, folder.name, (dict(zip(headers, row)) for row in values))
        finally:
            workbook.close()
    return people


def next_code(listen: SjListen) -> int:
    """First free substitute FIS code (after those already in the list)."""
    codes = [int(str(jumper.fis_code).strip()) for jumper in listen.jumpers
             if str(jumper.fis_code or "").strip().isdigit()]
    return max([FIRST_CODE - 1, *(code for code in codes if code >= FIRST_CODE)]) + 1


def assign_codes(people: dict[tuple, Person], listen: SjListen) -> list[tuple[int, Person]]:
    """(substitute FIS code, person) in the order of the first competition."""
    ordered = sorted(people.values(), key=lambda person: (min(person.folders), person.name))
    first = next_code(listen)
    return [(first + offset, person) for offset, person in enumerate(ordered)]


def _header(sheet, headers: Iterable[str], column: int = 1) -> None:
    for offset, header in enumerate(headers):
        cell = sheet.cell(row=1, column=column + offset, value=header)
        cell.fill, cell.font = HEADER_FILL, HEADER_FONT


def _write_rows(sheet, rows: list[tuple[tuple, list[str]]], info: list[tuple]) -> None:
    _header(sheet, JUMPER_HEADERS)
    _header(sheet, INFO_HEADERS, column=len(JUMPER_HEADERS) + 2)
    for row_number, ((values, marks), extra) in enumerate(zip(rows, info), start=2):
        for column, value in enumerate((*values, f"=YEAR(TODAY())-H{row_number}"), start=1):
            cell = sheet.cell(row=row_number, column=column, value=value)
            if column == 6 and value is not None:
                cell.number_format = "yyyy-mm-dd"
            if JUMPER_HEADERS[column - 1] in marks:
                cell.fill = MARK_FILL
        for offset, value in enumerate(extra):
            sheet.cell(row=row_number, column=len(JUMPER_HEADERS) + 2 + offset, value=value or None)
    for letter, width in {"A": 18, "B": 18, "C": 30, "D": 6, "E": 8, "F": 12, "G": 10, "H": 6, "I": 6,
                          "K": 40, "L": 8, "M": 40, "N": 40, "O": 40}.items():
        sheet.column_dimensions[letter].width = width
    sheet.freeze_panes = "A2"
    sheet.auto_filter.ref = f"A1:O{max(len(rows) + 1, 1)}"


def write_workbook(coded: list[tuple[int, Person]], listen: SjListen, path: Path) -> tuple[int, int]:
    """Fehlende_JumperID (not listed) and FIS_Code ergänzen (listed without code)."""
    used_ids = {_key(jumper.jumper_id) for jumper in listen.jumpers} | {
        _key(jumper.pdf_id) for jumper in listen.jumpers if jumper.pdf_id}
    def entry_of(person: Person):
        """The listed jumper of the rows' JumperID when it has the same name
        ('DESCOMBES SEVOIE Louison' got the ID of '... Vincent' by the rule)."""
        entries = listen.by_jumper_id(person.jumper_id) if person.jumper_id else []
        same = [entry for entry in entries if name_key(entry.name, "") == name_key(person.name, "")]
        return same[0] if same else None

    listed = [(code, person, entry_of(person)) for code, person in coded if entry_of(person)]
    missing = [(code, person, proposed_jumper_id(ascii_name(person.name), person.nsa))
               for code, person in coded if not entry_of(person)]
    proposed = Counter(_key(jumper_id) for _, _, jumper_id in missing)

    workbook = Workbook()
    sheet = workbook.active
    sheet.title = "Fehlende_JumperID"
    rows, info = [], []
    for code, person, jumper_id in missing:
        gender = next(iter(person.genders)) if len(person.genders) == 1 else None
        notes, marks = [], []
        if _key(jumper_id) in used_ids or proposed[_key(jumper_id)] > 1:
            notes.append("JumperID schon vergeben, bitte anpassen")
            marks.append("JumperID")
        if gender is None:
            notes.append("Gender unbekannt")
            marks.append("Gender")
        if person.dob is None:
            notes.append("Geburtsdatum unbekannt")
            marks.append("DoB")
        if person.jumper_id:
            notes.append(f"bisher JumperID {person.jumper_id} eines anderen Springers")
        if len(person.names) > 1:
            notes.append("Schreibweisen: " + ", ".join(person.names))
        rows.append(((jumper_id, jumper_id, person.name, person.nsa, gender, person.dob, code,
                      person.dob.year if person.dob else None), marks))
        info.append((person.club, person.jumps, min(person.folders), max(person.folders), "; ".join(notes)))
    _write_rows(sheet, rows, info)

    sheet = workbook.create_sheet("FIS_Code ergänzen")
    rows, info = [], []
    for code, person, entry in listed:
        rows.append(((entry.pdf_id or entry.jumper_id, entry.jumper_id, entry.name, entry.nsa or None,
                      entry.gender, entry.dob, code, entry.year), ["FIS_Code"]))
        info.append((person.club, person.jumps, min(person.folders), max(person.folders),
                     f"Eintrag ohne FIS-Code: FIS_Code {code} ergänzen ({person.name}, {person.nsa})"))
    _write_rows(sheet, rows, info)

    summary = workbook.create_sheet("Übersicht", 0)
    lines = [
        ("Erstellt", datetime.now().replace(microsecond=0)),
        ("Springer ohne FIS-Code", len(coded)),
        ("Fehlende JumperID", len(missing)),
        ("FIS_Code ergänzen", len(listed)),
        ("Sprünge ohne FIS-Code", sum(person.jumps for _, person in coded)),
        ("", ""),
        ("Einfügen", f"Ersatz-FIS-Codes ab {FIRST_CODE} (nach dem höchsten in der Liste). "
                     "Fehlende_JumperID A:H in Liste_Springer_ID ab Spalte A einfügen "
                     "(Age berechnet die Tabelle); FIS_Code ergänzen: den FIS_Code (G) beim "
                     "bestehenden Eintrag eintragen. Danach archive_xlsx.py laufen lassen."),
    ]
    for row_number, (label, value) in enumerate(lines, start=1):
        summary.cell(row=row_number, column=1, value=label).font = Font(bold=True)
        cell = summary.cell(row=row_number, column=2, value=value)
        if isinstance(value, datetime):
            cell.number_format = "yyyy-mm-dd hh:mm:ss"
    summary.column_dimensions["A"].width = 26
    summary.column_dimensions["B"].width = 110
    workbook.active = 1
    workbook.save(path)
    workbook.close()
    return len(missing), len(listed)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Springer ohne FIS-Code: Ersatz-FIS-Code und JumperID.")
    parser.add_argument("--archive", type=Path, default=OUTPUT_DIRECTORY)
    parser.add_argument("--listen", type=Path, default=SJ_LISTEN_FILE)
    parser.add_argument("--output", type=Path, default=OUTPUT_FILE)
    args = parser.parse_args(argv)
    listen = read_sj_listen(args.listen)
    coded = assign_codes(collect(args.archive), listen)
    missing, listed = write_workbook(coded, listen, args.output)
    first = coded[0][0] if coded else next_code(listen)
    print(f"{len(coded)} Springer ohne FIS-Code (Ersatz-Code ab {first}): "
          f"{missing} fehlende JumperID, {listed} FIS_Code ergänzen: {args.output}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
