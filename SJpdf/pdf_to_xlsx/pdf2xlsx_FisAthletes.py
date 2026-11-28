"""FIS code of the athletes of a PDF (fis_athletes.csv of an archive folder).

The PDFs have no FIS code. pdf_archive/fis_athletes.py stores in each archive
folder the athletes of the FIS results page of each competition (codex
'2017JP3759'): bib, FIS code, name and NSA. A PDF row gets the FIS code of the
only athlete of the competition with the same name; else of the athlete with
its bib when surname or first names agree (name change after a marriage);
else of the only athlete of the folder with the same name; else of the only
athlete of the competition with the same first and last name word (double
surname at FIS). The name comes before the bib: a training or qualification
has other bibs than the competition (bibs of the second day of a ski flying
world championship are new as well). A training or qualification row still
without code gets the code of the same name and NSA in another PDF of the
workbook; one code for two names in a PDF stays only with the FIS name.

The workbook shows these athletes in the sheet FIS-Athleten and the link to
the FIS results page (raceid) in row 2 of Daten.

The FIS code is the key of a jumper: every spelling and nation of a jumper
('TIKHONOVA Sofya' / 'Sofia', RUS / RSF / ROC) has the same FIS code, listed
once in the sheet FIS_Code of SJ-Listen.xlsm.
"""

from __future__ import annotations

import csv
import re
import unicodedata
from pathlib import Path
from typing import Any, Iterable

FILENAME = "fis_athletes.csv"
SHEET_NAME = "FIS-Athleten"  # sheet of the Ranglisten workbook, after Daten
RESULTS_URL = "https://www.fis-ski.com/DB/general/results.html?sectorcode=JP&raceid={raceid}"
COLUMNS = ("codex", "raceid", "bib", "fis_code", "name", "nsa", "birth_year")
CODEX_PATTERN = re.compile(r"^(\d{4}JP\d{4})", re.I)

FisAthletes = dict[str, list[dict[str, str]]]  # codex ('2017JP3759') -> athletes


def codex_of(stem: Any) -> str | None:
    """'2017JP3759RL1' -> '2017JP3759'."""
    match = CODEX_PATTERN.match(str(stem or ""))
    return match.group(1).upper() if match else None


def read_fis_athletes(folders: Iterable[Path]) -> FisAthletes:
    """{codex: athletes} of the fis_athletes.csv files of the folders."""
    athletes: FisAthletes = {}
    for folder in folders:
        path = Path(folder) / FILENAME
        if not path.is_file():
            continue
        with path.open(encoding="utf-8-sig", newline="") as handle:
            for row in csv.DictReader(handle):
                if row.get("codex") and row.get("fis_code"):
                    athletes.setdefault(row["codex"].upper(), []).append(row)
    return athletes


def write_fis_athletes(folder: Path, athletes: FisAthletes) -> Path:
    """Write {codex: athletes} as fis_athletes.csv of the folder."""
    path = Path(folder) / FILENAME
    rows = [{**row, "codex": codex} for codex in sorted(athletes) for row in athletes[codex]]
    with path.open("w", encoding="utf-8-sig", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=COLUMNS, extrasaction="ignore")
        writer.writeheader()
        writer.writerows(rows)
    return path


def results_url(athletes: FisAthletes, stem: Any) -> tuple[int, str] | None:
    """(raceid, link to the FIS results page) of the PDF's competition."""
    raceids = {row["raceid"] for row in athletes.get(codex_of(stem) or "", []) if str(row.get("raceid")).isdigit()}
    if len(raceids) != 1:
        return None
    raceid = raceids.pop()
    return int(raceid), RESULTS_URL.format(raceid=raceid)


def write_fis_athletes_sheet(workbook: Any, athletes: FisAthletes, codexes: Iterable[str], index: int) -> None:
    """Sheet FIS-Athleten: the athletes of the codexes (raceid links to FIS)."""
    from openpyxl.styles import Font

    rows = [row | {"codex": codex} for codex in sorted(set(codexes)) for row in athletes.get(codex, [])]
    if not rows:
        return
    sheet = workbook.create_sheet(SHEET_NAME, index)
    sheet.append(COLUMNS)
    for cell in sheet[1]:
        cell.font = Font(bold=True)
    for row in rows:
        sheet.append([int(row[column]) if column in ("raceid", "fis_code", "birth_year")
                      and str(row.get(column) or "").isdigit() else row.get(column) for column in COLUMNS])
        raceid = sheet.cell(row=sheet.max_row, column=2)
        if raceid.value is not None:
            raceid.hyperlink = RESULTS_URL.format(raceid=raceid.value)
            raceid.font = Font(color="FF0563C1", underline="single")
    for letter, width in zip("ABCDEFG", (13, 8, 6, 9, 32, 6, 10)):
        sheet.column_dimensions[letter].width = width
    sheet.freeze_panes = "A2"
    sheet.auto_filter.ref = sheet.dimensions


def _plain(name: Any) -> list[str]:
    """Words of a name without case, accents, '*' and hyphens."""
    text = unicodedata.normalize("NFKD", str(name or "")).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z ]", " ", text.casefold().replace("-", " ")).split()


def _same_person(pdf_name: Any, fis_name: Any) -> bool:
    """Same surname, or same first names (name change after a marriage)."""
    pdf_words, fis_words = _plain(pdf_name), _plain(fis_name)
    if not pdf_words or not fis_words:
        return False
    return pdf_words[0] == fis_words[0] or (len(pdf_words) > 1 and pdf_words[1:] == fis_words[1:])


def _only_code(athletes: Iterable[dict[str, str]]) -> str | None:
    codes = {athlete["fis_code"] for athlete in athletes}
    return codes.pop() if len(codes) == 1 else None


def fis_code(athletes: FisAthletes, stem: Any, bib: Any, name: Any) -> str | None:
    """FIS code of the PDF row (PDF stem, bib, name) or None."""
    codex = codex_of(stem)
    competition = athletes.get(codex, []) if codex else []
    words = _plain(name)
    # The exact name first: a training or qualification has other bibs than
    # the competition, and the athlete with the same bib there may share the
    # surname or first name (MALSINER Manuela / Lara).
    if words:
        code = _only_code(a for a in competition if _plain(a["name"]) == words)
        if code:
            return code
    bib_text = str(bib).lstrip("*").strip() if bib not in (None, "") else ""
    if bib_text:
        code = _only_code(a for a in competition if a["bib"] == bib_text and _same_person(name, a["name"]))
        if code:
            return code
    if not words:
        return None
    code = _only_code(a for rows in athletes.values() for a in rows if _plain(a["name"]) == words)
    if code:
        return code
    if len(words) > 1:
        # double surname at FIS: 'IRASCHKO Daniela' / 'IRASCHKO-STOLZ Daniela'
        return _only_code(a for a in competition if _plain(a["name"])[:1] == words[:1]
                          and _plain(a["name"])[-1:] == words[-1:])
    return None


def fis_name_key(athletes: FisAthletes, stem: Any, code: Any) -> tuple | None:
    """name_key (without NSA) of the FIS name of the code in the PDF's competition."""
    names = {name_key(a["name"], "") for a in athletes.get(codex_of(stem) or "", []) if a["fis_code"] == str(code)}
    return names.pop() if len(names) == 1 else None


def name_key(name: Any, nsa: Any) -> tuple:
    """Key of a PDF name and NSA, to give rows without FIS code the code of
    the same jumper in another PDF of the workbook."""
    return tuple(_plain(name)), str(nsa or "").strip().upper()
