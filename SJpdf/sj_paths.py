"""Locate the shared SJpdf data folder on every machine.

Search order:
1. Environment variable ``SJPDF_DATA_DIR`` (if set, always used)
2. ``C:\\CLOUD-DANIEL\\SJA\\SJpdf\\data`` (Desktop)
3. ``%USERPROFILE%\\CLOUD-DANIEL\\SJA\\SJpdf\\data`` (Laptop)
4. ``data`` inside this checkout (fallback)

Running ``python sj_paths.py`` prints the folder that is used.

The SIE database (SJweb) is found by ``sie_database()``: ``SIE_DB``, else
``C:\\SJdata\\sie.db`` on Windows, ``/var/lib/sie/sie.db`` elsewhere. Once the
lists (jumpers, hills) are edited on the page, the database keeps them and the
calendar (``lists_in_database()``); SJpdf then reads and writes them there
instead of SJ-Listen.xlsm.
"""

from __future__ import annotations

import os
import sqlite3
import sys
from pathlib import Path
from typing import Mapping

ENV_VARIABLE = "SJPDF_DATA_DIR"
PROJECT_ROOT = Path(__file__).resolve().parent
SYNCED_RELATIVE_PATH = Path("CLOUD-DANIEL", "SJA", "SJpdf", "data")


def candidate_data_directories(
    project_root: Path = PROJECT_ROOT,
    home_directory: Path | None = None,
    drive_root: Path | None = None,
) -> list[Path]:
    """Return the synced and checkout data folders in search order."""
    home_directory = Path.home() if home_directory is None else home_directory
    drive_root = Path(home_directory.anchor) if drive_root is None else drive_root
    return [
        drive_root / SYNCED_RELATIVE_PATH,
        home_directory / SYNCED_RELATIVE_PATH,
        project_root / "data",
    ]


def find_data_directory(
    project_root: Path = PROJECT_ROOT,
    home_directory: Path | None = None,
    drive_root: Path | None = None,
    environ: Mapping[str, str] | None = None,
) -> Path:
    """Return the first existing data folder, or the checkout folder."""
    environ = os.environ if environ is None else environ
    configured = environ.get(ENV_VARIABLE, "").strip()
    if configured:
        return Path(configured).expanduser()

    candidates = candidate_data_directories(project_root, home_directory, drive_root)
    for directory in candidates:
        if directory.is_dir():
            return directory
    return candidates[-1]


DATA_DIRECTORY = find_data_directory()


def sie_database(environ: Mapping[str, str] | None = None) -> Path:
    """The SIE database: SIE_DB, else the place of the platform."""
    environ = os.environ if environ is None else environ
    configured = environ.get("SIE_DB", "").strip()
    if configured:
        return Path(configured).expanduser()
    return Path(r"C:\SJdata\sie.db") if sys.platform.startswith("win") else Path("/var/lib/sie/sie.db")


def pdf_archive(environ: Mapping[str, str] | None = None) -> Path:
    """The PDF archive (one folder per event): SIE_PDF_ARCHIVE, else
    C:\\downloaded_FIS_pdf (server:/mnt/storage/sie/pdf-archive via the service)."""
    environ = os.environ if environ is None else environ
    configured = environ.get("SIE_PDF_ARCHIVE", "").strip()
    return Path(configured).expanduser() if configured else Path(r"C:\downloaded_FIS_pdf")


def lists_in_database(database: Path | None = None) -> bool:
    """True when the SIE database keeps the lists (meta lists_master = 'db',
    set by the first edit on the page): no SJ-Listen.xlsm needed."""
    database = database or sie_database()
    if not database.is_file():
        return False
    try:
        connection = sqlite3.connect(f"file:{database.as_posix()}?mode=ro", uri=True)
        try:
            row = connection.execute("SELECT value FROM meta WHERE key = 'lists_master'").fetchone()
        finally:
            connection.close()
    except sqlite3.Error:
        return False
    return bool(row) and row[0] == "db"


if __name__ == "__main__":
    print(DATA_DIRECTORY)
