r"""Locate the SIE database and the SJpdf data folder.

Database, in this order:
1. Environment variable ``SIE_DB``
2. ``C:\SJdata\sie.db`` on Windows, ``/var/lib/sie/sie.db`` elsewhere

The SJpdf data folder (``SJ-Listen.xlsm``, ``FIS-Ranglisten 2016-27.xlsx``)
is found by ``SJpdf/sj_paths.py``.

Running ``python -m sie.paths`` prints both.
"""

from __future__ import annotations

import os
import sys
from pathlib import Path
from typing import Mapping

DB_ENV_VARIABLE = "SIE_DB"
SJPDF_DIRECTORY = Path(__file__).resolve().parents[2] / "SJpdf"


def default_db_path(platform: str = sys.platform) -> Path:
    if platform.startswith("win"):
        return Path(r"C:\SJdata\sie.db")
    return Path("/var/lib/sie/sie.db")


def find_db_path(environ: Mapping[str, str] | None = None, platform: str = sys.platform) -> Path:
    environ = os.environ if environ is None else environ
    configured = environ.get(DB_ENV_VARIABLE, "").strip()
    if configured:
        return Path(configured).expanduser()
    return default_db_path(platform)


PDF_ARCHIVE_ENV_VARIABLE = "SIE_PDF_ARCHIVE"


def pdf_archive_directory(environ: Mapping[str, str] | None = None) -> Path:
    """PDF archive of SJpdf: one folder per competition with its PDFs and
    pdf_links.csv (FIS link of each PDF)."""
    environ = os.environ if environ is None else environ
    configured = environ.get(PDF_ARCHIVE_ENV_VARIABLE, "").strip()
    return Path(configured).expanduser() if configured else Path(r"C:\downloaded_FIS_pdf")


def sjpdf_data_directory() -> Path:
    if str(SJPDF_DIRECTORY) not in sys.path:
        sys.path.insert(0, str(SJPDF_DIRECTORY))
    import sj_paths  # noqa: E402  (SJpdf module)

    return sj_paths.DATA_DIRECTORY


def default_listen_path() -> Path:
    return sjpdf_data_directory() / "SJ-Listen.xlsm"


def default_ranglisten_path() -> Path:
    return sjpdf_data_directory() / "FIS-Ranglisten 2016-27.xlsx"


if __name__ == "__main__":
    print("DB:        ", find_db_path())
    print("SJpdf data:", sjpdf_data_directory())
    print("PDF archive:", pdf_archive_directory())
