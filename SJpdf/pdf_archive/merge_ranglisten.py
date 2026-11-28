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


def merge(archive: Path, output: Path, log=print) -> tuple[int, int, int]:
    """Write all Ranglisten rows into output: (workbooks, rows, skipped)."""
    out = Workbook(write_only=True)
    sheet = out.create_sheet(SHEET)
    headers: list[str] = []
    copied = rows = skipped = 0
    for index, path in enumerate(workbooks(archive), start=1):
        with warnings.catch_warnings():
            warnings.simplefilter("ignore", UserWarning)
            book = load_workbook(path, read_only=True)
        try:
            if SHEET not in book.sheetnames:
                skipped += 1
                continue
            values = book[SHEET].iter_rows(values_only=True)
            header = [str(value) if value is not None else "" for value in next(values, ())]
            if "Name" not in header:  # 'Results not imported: ...'
                skipped += 1
                continue
            if not headers:
                headers = header
                sheet.freeze_panes = "A2"
                bold = Font(bold=True)
                sheet.append([_cell(sheet, name, font=bold) for name in headers])
                for column, name in enumerate(headers, start=1):
                    width = 40 if name in ("JumpID", "Name", "Club", "DSQ_Reason") else 16 if name.startswith("Source") else 12
                    sheet.column_dimensions[get_column_letter(column)].width = width
            # columns by name: a workbook with other or further columns still fits
            for name in header:
                if name and name not in headers:
                    raise SystemExit(f"{path.name}: Spalte '{name}' fehlt in der ersten Arbeitsmappe.")
            position = {name: header.index(name) for name in headers if name in header}
            for row in values:
                if not any(value is not None for value in row):
                    continue
                sheet.append([_cell(sheet, row[position[name]], DATE_FORMATS.get(name))
                              if name in position and position[name] < len(row) else None for name in headers])
                rows += 1
            copied += 1
        finally:
            book.close()
        if index % 100 == 0:
            log(f"[{index}] {rows} Zeilen")
    if headers:
        sheet.auto_filter.ref = f"A1:{get_column_letter(len(headers))}{rows + 1}"
    out.save(output)
    return copied, rows, skipped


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
