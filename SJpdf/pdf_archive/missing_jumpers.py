"""Jumpers of the PDF archive missing in the sheet FIS_Code of SJ-Listen.xlsm.

The sheet FIS_Code lists every jumper once, by his FIS code. This script reads
the Ranglisten sheet of every workbook of C:\\downloaded_FIS_pdf and lists

- jumpers with a FIS code (FIS results page) that is not in the sheet, and
- jumpers still without FIS code (youth and national competitions without
  FIS results page, name not in the sheet): each name and NSA gets a
  substitute FIS code from 900000 on (after the highest one in the sheet),
  in the order of his first competition.

It writes "Fehlende FIS_Code Archiv.xlsx" in the SJpdf data folder, columns
A:H like the sheet FIS_Code (to be pasted below it; the table fills in the
JumperID), J:N for checking. After pasting, archive_xlsx.py gives every jump
of these jumpers its FIS code.
"""

from __future__ import annotations

import argparse
import sys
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
from archive_xlsx import OUTPUT_DIRECTORY, folder_workbook
from pdf_to_xlsx.pdf2xlsx_Ranglisten import competition_label  # noqa: E402  # noqa: E402
from pdf_to_xlsx.pdf2xlsx_FisAthletes import name_key  # noqa: E402
from pdf_to_xlsx.pdf2xlsx_Listen import (  # noqa: E402
    FIRST_SUBSTITUTE_CODE, SHEET_HEADERS, SJ_LISTEN_FILE, SjListen, read_sj_listen, split_name,
)
from sj_paths import DATA_DIRECTORY  # noqa: E402

OUTPUT_FILE = DATA_DIRECTORY / "Fehlende FIS_Code Archiv.xlsx"
INFO_HEADERS = ("Sprünge", "Erster Wettkampf", "Letzter Wettkampf", "Schreibweisen", "Hinweis")
GENDERS = {"M": "M", "W": "W"}  # gender of the folder name -> column Gender of the sheet
UNKNOWN_NSA = "noNSA"  # NSA of a jumper whose PDFs give none (pdf2xlsx_Listen.NO_NSA)
HEADER_FILL = PatternFill(fill_type="solid", fgColor="FF17358A")
HEADER_FONT = Font(bold=True, color="FFFFFFFF")
MARK_FILL = PatternFill(fill_type="solid", fgColor="FFFFC7CE")


@dataclass
class Person:
    fis_code: int | None = None  # FIS code of the results page (not in the sheet)
    names: Counter = field(default_factory=Counter)  # spellings of the PDFs
    nsa: str = ""
    genders: set[str] = field(default_factory=set)
    dob: date | None = None
    club: str = ""
    jumps: int = 0
    folders: list[str] = field(default_factory=list)  # folder names (date first)

    @property
    def name(self) -> str:
        return self.names.most_common(1)[0][0]


def _gender(folder_name: str) -> str | None:
    words = competition_label(folder_name).split()  # '2026-09-13 M FC ...'
    return GENDERS.get(words[1][-1:]) if len(words) > 1 else None


def add_rows(people: dict[tuple, Person], folder_name: str, rows: Iterable[dict], listen: SjListen) -> None:
    """Add the Ranglisten rows of a folder whose jumper is not in the sheet FIS_Code."""
    for row in rows:
        code = row.get("FIS_Code")
        if not row.get("Name") or (code is not None and listen.by_fis_code(code) is not None):
            continue
        key = ("code", int(code)) if code is not None else name_key(row["Name"], row.get("NSA"))
        person = people.setdefault(key, Person(int(code) if code is not None else None))
        person.names[str(row["Name"]).strip()] += 1
        person.nsa = person.nsa or str(row.get("NSA") or "").strip().upper()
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


def collect(archive: Path, listen: SjListen, log=print) -> dict[tuple, Person]:
    people: dict[tuple, Person] = {}
    folders = sorted(path for path in archive.iterdir() if path.is_dir())
    for number, folder in enumerate(folders, start=1):
        workbook_path = folder_workbook(folder)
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
            add_rows(people, folder.name, (dict(zip(headers, row)) for row in values), listen)
        finally:
            workbook.close()
    merge_without_nsa(people)
    return people


def merge_without_nsa(people: dict[tuple, Person]) -> None:
    """A jumper of a PDF without NSA (local competitions: CHI Ruhpolding, AC
    Poehla) joins the one jumper of the same name with a NSA, so he gets one
    code, not two."""
    with_nsa: dict[tuple, list[tuple]] = {}
    for key in people:
        if key[0] != "code" and key[1]:
            with_nsa.setdefault(key[0], []).append(key)
    for key in [key for key in people if key[0] != "code" and not key[1]]:
        twins = with_nsa.get(key[0], [])
        if len(twins) != 1:
            continue
        person, twin = people.pop(key), people[twins[0]]
        twin.names.update(person.names)
        twin.genders |= person.genders
        twin.dob = twin.dob or person.dob
        twin.club = twin.club or person.club
        twin.jumps += person.jumps
        twin.folders += [folder for folder in person.folders if folder not in twin.folders]


def next_code(listen: SjListen) -> int:
    """First free substitute FIS code (after those already in the sheet)."""
    codes = [jumper.fis_code for jumper in listen.jumpers if jumper.fis_code >= FIRST_SUBSTITUTE_CODE]
    return max([FIRST_SUBSTITUTE_CODE, *codes]) + 1


def assign_codes(people: dict[tuple, Person], listen: SjListen) -> list[tuple[int, Person]]:
    """(FIS code, person): FIS code of the results page first, then substitute
    codes in the order of the first competition."""
    with_code = sorted((p for p in people.values() if p.fis_code is not None), key=lambda p: p.fis_code)
    without = sorted((p for p in people.values() if p.fis_code is None),
                     key=lambda person: (min(person.folders), person.name))
    first = next_code(listen)
    return ([(person.fis_code, person) for person in with_code]
            + [(first + offset, person) for offset, person in enumerate(without)])


def _header(sheet, headers: Iterable[str], column: int = 1) -> None:
    for offset, header in enumerate(headers):
        cell = sheet.cell(row=1, column=column + offset, value=header)
        cell.fill, cell.font = HEADER_FILL, HEADER_FONT


def write_workbook(coded: list[tuple[int, Person]], path: Path) -> int:
    workbook = Workbook()
    sheet = workbook.active
    sheet.title = "FIS_Code ergänzen"
    _header(sheet, SHEET_HEADERS)
    _header(sheet, INFO_HEADERS, column=len(SHEET_HEADERS) + 2)
    for row_number, (code, person) in enumerate(coded, start=2):
        surname, first_name = split_name(person.name)
        gender = next(iter(person.genders)) if len(person.genders) == 1 else None
        notes = ["FIS-Code der Resultatseite fehlt im Sheet" if person.fis_code is not None
                 else "Ersatz-Code: kein FIS-Code"]
        values = (code, person.nsa or UNKNOWN_NSA, surname, first_name, gender, person.dob,
                  person.dob.year if person.dob else None, person.club or None)
        for column, value in enumerate(values, start=1):
            cell = sheet.cell(row=row_number, column=column, value=value)
            if column == 6 and value is not None:
                cell.number_format = "yyyy-mm-dd"
            if value is None and column in (2, 5, 7):
                cell.fill = MARK_FILL
        if gender is None:
            notes.append("Gender unbekannt")
        info = (person.jumps, min(person.folders), max(person.folders),
                ", ".join(person.names) if len(person.names) > 1 else None, "; ".join(notes))
        for offset, value in enumerate(info):
            sheet.cell(row=row_number, column=len(SHEET_HEADERS) + 2 + offset, value=value)
    for letter, width in {"A": 12, "B": 7, "C": 22, "D": 18, "E": 8, "F": 12, "G": 7, "H": 30,
                          "J": 8, "K": 40, "L": 40, "M": 40, "N": 40}.items():
        sheet.column_dimensions[letter].width = width
    sheet.freeze_panes = "A2"
    sheet.auto_filter.ref = f"A1:N{max(len(coded) + 1, 1)}"

    summary = workbook.create_sheet("Übersicht", 0)
    lines = [
        ("Erstellt", datetime.now().replace(microsecond=0)),
        ("Springer", len(coded)),
        ("davon mit FIS-Code", sum(1 for _, person in coded if person.fis_code is not None)),
        ("davon Ersatz-Code", sum(1 for _, person in coded if person.fis_code is None)),
        ("Sprünge", sum(person.jumps for _, person in coded)),
        ("", ""),
        ("Einfügen", "FIS_Code ergänzen A:H unten im Sheet FIS_Code von SJ-Listen.xlsm einfügen "
                     "(die Tabelle ergänzt die JumperID). Danach archive_xlsx.py laufen lassen."),
    ]
    for row_number, (label, value) in enumerate(lines, start=1):
        summary.cell(row=row_number, column=1, value=label).font = Font(bold=True)
        cell = summary.cell(row=row_number, column=2, value=value)
        if isinstance(value, datetime):
            cell.number_format = "yyyy-mm-dd hh:mm:ss"
    summary.column_dimensions["A"].width = 22
    summary.column_dimensions["B"].width = 110
    workbook.active = 1
    workbook.save(path)
    workbook.close()
    return len(coded)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Springer der Ranglisten, die im Sheet FIS_Code fehlen.")
    parser.add_argument("--archive", type=Path, default=OUTPUT_DIRECTORY)
    parser.add_argument("--listen", type=Path, default=SJ_LISTEN_FILE)
    parser.add_argument("--output", type=Path, default=OUTPUT_FILE)
    args = parser.parse_args(argv)
    listen = read_sj_listen(args.listen)
    coded = assign_codes(collect(args.archive, listen), listen)
    write_workbook(coded, args.output)
    with_code = sum(1 for _, person in coded if person.fis_code is not None)
    print(f"{len(coded)} Springer fehlen im Sheet FIS_Code ({with_code} mit FIS-Code, "
          f"{len(coded) - with_code} mit Ersatz-Code ab {next_code(listen)}): {args.output}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
