"""Hill values of the competition PDFs (sheet Daten of the pdf2xlsx
workbooks): HS, HS 95%, K, meter value, gate factor and the wind factors
as printed in each result list. One row per PDF (round.source_rl) in the
table pdf_hill; the Info tab compares them with the FIS certificate."""

from __future__ import annotations

import sqlite3
import warnings
from pathlib import Path

import openpyxl

SHEET = "Daten"
# Row label of the sheet Daten -> column of pdf_hill
ROWS = {"Hill Size": "hs", "HS 95%": "hs95", "K-Punkt": "k", "Meter Value": "meter_value",
        "Gate Factor": "gate_factor", "HWC": "headwind", "TWC": "tailwind"}


def _number(value) -> float | None:
    if isinstance(value, (int, float)) and not isinstance(value, bool):
        return float(value)
    try:
        return float(str(value).replace(",", "."))
    except (TypeError, ValueError):
        return None


def daten_values(path: Path) -> dict[str, dict[str, float | None]]:
    """{PDF id (first row): {column: value}} of the sheet Daten of a workbook."""
    with warnings.catch_warnings():
        warnings.simplefilter("ignore", UserWarning)
        book = openpyxl.load_workbook(path, read_only=True, data_only=True)
    try:
        if SHEET not in book.sheetnames:
            return {}
        rows = list(book[SHEET].iter_rows(values_only=True))
    finally:
        book.close()
    if not rows or not rows[0] or rows[0][0] != "pdf":
        return {}
    pdfs = [str(v).strip() if v else "" for v in rows[0][1:]]
    result: dict[str, dict] = {pdf: {} for pdf in pdfs if pdf}
    for row in rows[1:]:
        column = ROWS.get(str(row[0]).strip() if row and row[0] else "")
        if not column:
            continue
        for pdf, value in zip(pdfs, row[1:]):
            if pdf:
                result[pdf][column] = _number(value)
    return result


def import_pdf_hill(connection: sqlite3.Connection, paths: list[Path]) -> int:
    """Write the values of the workbooks into pdf_hill (replaced per PDF)."""
    columns = list(ROWS.values())
    count = 0
    with connection:
        for path in paths:
            for pdf, values in daten_values(path).items():
                connection.execute(
                    f"INSERT OR REPLACE INTO pdf_hill(source, {', '.join(columns)}) "
                    f"VALUES (?, {', '.join('?' * len(columns))})", (pdf, *(values.get(c) for c in columns)))
                count += 1
    return count
