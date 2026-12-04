"""Copy the sheet Ranglisten of all workbooks of the PDF archive into one sheet.

Reads the pdf2xlsx workbook of each event folder of C:\\downloaded_FIS_pdf
(archive_xlsx.py) and writes all rows of its sheet Ranglisten one after the
other into the sheet Ranglisten of "FIS-Ranglisten 2016-27.xlsx" in the SJpdf
data folder. Workbooks whose results were not imported (no table in
Ranglisten) are skipped and counted.
"""

from __future__ import annotations

import argparse
import sys
import warnings
from pathlib import Path

from openpyxl import Workbook, load_workbook
from openpyxl.cell import WriteOnlyCell
from openpyxl.styles import Font
from openpyxl.utils import get_column_letter

PROJECT_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(PROJECT_ROOT))
sys.path.insert(0, str(Path(__file__).resolve().parent))
from archive_xlsx import OUTPUT_DIRECTORY, folder_workbook  # noqa: E402
from pdf_to_xlsx.pdf2xlsx_Ranglisten import RANGLISTEN_HEADERS, duplicate_rounds, jump_keys  # noqa: E402
from sj_paths import DATA_DIRECTORY  # noqa: E402

OUTPUT_FILE = DATA_DIRECTORY / "FIS-Ranglisten 2016-27.xlsx"
SHEET = "Ranglisten"
DATE_FORMATS = {"Date": "yyyy-mm-dd", "Date of Birth": "yyyy-mm-dd", "Time": "hh:mm:ss"}


def workbooks(archive: Path) -> list[Path]:
    """The pdf2xlsx workbook of each event folder (see folder_workbook)."""
    return [folder_workbook(folder) for folder in sorted(archive.iterdir())
            if folder.is_dir() and folder_workbook(folder).is_file()]


def _cell(sheet, value, number_format=None, font=None):
    """A write-only cell with a date format or a bold font (plain value otherwise)."""
    if value is None or (number_format is None and font is None):
        return value
    cell = WriteOnlyCell(sheet, value=value)
    if number_format:
        cell.number_format = number_format
    if font:
        cell.font = font
    return cell


def duplicate_jump_ids(paths: list[Path], log=print) -> dict[str, str]:
    """{JumpID left out: JumpID kept}: a round in two workbooks (FIS
    published the same results in two events, e.g. a training of the mixed
    team also in the women's event); see duplicate_rounds."""
    names = {written: key for key, written in RANGLISTEN_HEADERS.items()}
    rounds: dict[str, list[dict]] = {}
    for path in paths:
        with warnings.catch_warnings():
            warnings.simplefilter("ignore", UserWarning)
            book = load_workbook(path, read_only=True)
        try:
            if SHEET not in book.sheetnames:
                continue
            values = book[SHEET].iter_rows(values_only=True)
            header = [names.get(str(value), str(value)) for value in next(values, ())]
            if "JumpID" not in header:
                continue
            for row in values:
                row = dict(zip(header, row))
                if row.get("JumpID"):
                    rounds.setdefault(row["JumpID"], []).append(row)
        finally:
            book.close()
    dropped = duplicate_rounds({jump_id: jump_keys(group) for jump_id, group in rounds.items()})
    for jump_id, twin in dropped.items():
        log(f"{jump_id} weggelassen: dieselben Sprünge wie {twin}")
    return dropped


def archive_rows(archive: Path, counts: dict | None = None, log=print, paths: list[Path] | None = None):
    """All Ranglisten rows of the archive, without writing a file: yields
    (headers, row) with the row in the order of headers (the columns of the
    first workbook); a round found in two workbooks only once
    (duplicate_jump_ids). counts gets workbooks, rows and skipped. Used by
    merge (the big xlsx) and by the SIE import straight into the database;
    paths: only these workbooks (Update short: the ones just written)."""
    counts = {} if counts is None else counts
    counts.update(workbooks=0, rows=0, skipped=0)
    paths = workbooks(archive) if paths is None else paths
    dropped = duplicate_jump_ids(paths, log)
    headers: list[str] = []
    for index, path in enumerate(paths, start=1):
        with warnings.catch_warnings():
            warnings.simplefilter("ignore", UserWarning)
            book = load_workbook(path, read_only=True)
        try:
            if SHEET not in book.sheetnames:
                counts["skipped"] += 1
                continue
            values = book[SHEET].iter_rows(values_only=True)
            header = [str(value) if value is not None else "" for value in next(values, ())]
            if "Name" not in header:  # 'Results not imported: ...'
                counts["skipped"] += 1
                continue
            if not headers:
                headers = header
            # columns by name: a workbook with other or further columns still fits
            for name in header:
                if name and name not in headers:
                    raise SystemExit(f"{path.name}: Spalte '{name}' fehlt in der ersten Arbeitsmappe.")
            position = {name: header.index(name) for name in headers if name in header}
            jump_column = position.get("JumpID")
            for row in values:
                if not any(value is not None for value in row):
                    continue
                if jump_column is not None and jump_column < len(row) and row[jump_column] in dropped:
                    continue
                yield headers, tuple(row[position[name]] if name in position and position[name] < len(row) else None
                                     for name in headers)
                counts["rows"] += 1
            counts["workbooks"] += 1
        finally:
            book.close()
        if index % 100 == 0:
            log(f"[{index}] {counts['rows']} Zeilen")


def merge(archive: Path, output: Path, log=print) -> tuple[int, int, int]:
    """Write all Ranglisten rows into output: (workbooks, rows, skipped)."""
    out = Workbook(write_only=True)
    sheet = out.create_sheet(SHEET)
    counts: dict = {}
    written: list[str] = []
    for headers, row in archive_rows(archive, counts, log):
        if not written:
            written = headers
            sheet.freeze_panes = "A2"
            bold = Font(bold=True)
            sheet.append([_cell(sheet, name, font=bold) for name in headers])
            for column, name in enumerate(headers, start=1):
                width = 40 if name in ("JumpID", "Name", "Club", "DSQ_Reason") else 16 if name.startswith("Source") else 12
                sheet.column_dimensions[get_column_letter(column)].width = width
        sheet.append([_cell(sheet, value, DATE_FORMATS.get(name)) for name, value in zip(headers, row)])
    if written:
        sheet.auto_filter.ref = f"A1:{get_column_letter(len(written))}{counts['rows'] + 1}"
    out.save(output)
    return counts["workbooks"], counts["rows"], counts["skipped"]


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Sheet Ranglisten aller xlsx des PDF-Archivs in eine Datei kopieren.")
    parser.add_argument("--archive", type=Path, default=OUTPUT_DIRECTORY)
    parser.add_argument("--output", type=Path, default=OUTPUT_FILE)
    args = parser.parse_args(argv)
    copied, rows, skipped = merge(args.archive, args.output)
    print(f"{rows} Zeilen aus {copied} xlsx kopiert, {skipped} ohne Ranglisten übersprungen: {args.output}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
