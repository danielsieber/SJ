"""pdf_links.csv of an event folder of the PDF archive.

Each folder lists its PDFs with their FIS link in pdf_links.csv (read by
pdf2xlsx and fis_season_check). The links are clickable in row 1 of the sheet
Daten of the folder's workbook. A PDF whose link is listed is not downloaded
again.
"""

from __future__ import annotations

import csv
from pathlib import Path
from urllib.parse import urlsplit

LINKS_FILENAME = "pdf_links.csv"
HEADERS = ("pdf", "url")


def link_key(url: str) -> str:
    """A FIS link without its host: the same PDF when the FIS moves its files
    (www.fis-ski.com -> assets.fis-ski.com, 2026-12, same attachment id)."""
    parts = urlsplit(url.strip())
    return (parts.path + (f"?{parts.query}" if parts.query else "")).lower() if parts.path else url.strip().lower()


def read_rows(folder: Path) -> list[dict[str, str]]:
    """Rows {pdf, url} of pdf_links.csv."""
    links_file = folder / LINKS_FILENAME
    if not links_file.is_file():
        return []
    with links_file.open(encoding="utf-8-sig", newline="") as handle:
        return [
            {"pdf": row.get("pdf") or "", "url": row.get("url") or ""}
            for row in csv.DictReader(handle) if row.get("pdf")
        ]


def write_rows(folder: Path, rows: list[dict[str, str]]) -> None:
    """Write pdf_links.csv (removed when there are no rows)."""
    links_file = folder / LINKS_FILENAME
    if not rows:
        links_file.unlink(missing_ok=True)
    else:
        with links_file.open("w", encoding="utf-8-sig", newline="") as handle:
            writer = csv.DictWriter(handle, fieldnames=HEADERS, extrasaction="ignore")
            writer.writeheader()
            writer.writerows(rows)


def append_row(folder: Path, pdf_name: str, url: str) -> None:
    """Add one PDF to pdf_links.csv."""
    rows = [row for row in read_rows(folder) if row["pdf"] != pdf_name]
    rows.append({"pdf": pdf_name, "url": url})
    write_rows(folder, rows)
