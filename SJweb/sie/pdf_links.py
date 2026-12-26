"""FIS links of the PDFs into the database (table pdf_link).

    py -m sie.pdf_links            # all event folders of the PDF archive

Each event folder of the archive has a pdf_links.csv (columns pdf, url,
written by SJpdf when it downloads the PDFs). The FIS addresses are random
ids (…/competition-attachment/<uuid>.pdf), so they cannot be built from the
codex: the import keeps them in the database, and the pages link to FIS
straight away, also on a PC whose archive lacks the folder.
"""

from __future__ import annotations

import argparse
import sqlite3
from pathlib import Path

from . import db, paths
from .equipment import fis_links


def import_pdf_links(connection: sqlite3.Connection, archive: Path) -> int:
    """Read pdf_links.csv of every event folder; returns the number of links.
    A folder read again replaces its links."""
    count = 0
    for links in sorted(Path(archive).glob("*/pdf_links.csv")):
        folder = links.parent.name
        rows = [(folder, pdf, url) for pdf, url in fis_links(links.parent).items()]
        before = {tuple(r) for r in connection.execute("SELECT folder, pdf, url FROM pdf_link WHERE folder = ?", (folder,))}
        count += len(rows)
        if before == set(rows):   # unchanged: the stored pages stay valid
            continue
        with connection:
            connection.execute("DELETE FROM pdf_link WHERE folder = ?", (folder,))
            connection.executemany("INSERT OR REPLACE INTO pdf_link(folder, pdf, url) VALUES (?, ?, ?)", rows)
    return count


def main() -> int:
    parser = argparse.ArgumentParser(description="FIS links of the PDF archive into the database")
    parser.add_argument("--db", type=Path, help=f"database (default: {paths.find_db_path()})")
    parser.add_argument("--archive", type=Path, help=f"PDF archive (default: {paths.pdf_archive_directory()})")
    args = parser.parse_args()
    connection = db.connect(args.db or paths.find_db_path())
    try:
        count = import_pdf_links(connection, args.archive or paths.pdf_archive_directory())
        print(f"FIS links: {count}")
    finally:
        connection.close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
