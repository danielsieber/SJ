"""Build or refresh the SIE database.

    py -m sie.importer                       # lists + all Ranglisten of the PDF archive
    py -m sie.importer --merged              # Ranglisten of "FIS-Ranglisten 2016-27.xlsx" instead
    py -m sie.importer --ranglisten "C:\\downloaded_FIS_pdf\\<Ordner>\\<Ordner>.xlsx"
    py -m sie.importer --skip-ranglisten     # only SJ-Listen.xlsm
"""

from __future__ import annotations

import argparse
import time
from datetime import datetime
from pathlib import Path

from . import paths
from .db import connect, get_meta, now, set_meta
from .import_listen import import_listen
from .equipment import import_reports
from .standings import import_standings, import_wc_periods
from .import_daten import import_pdf_hill
from .import_ranglisten import import_ranglisten, import_rows
from .pdf_links import import_pdf_links
from .open_points import refresh as refresh_open_points
from .programs import import_programs
from .start_lists import import_start_lists


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="SIE-Datenbank aus SJ-Listen.xlsm und Ranglisten füllen")
    parser.add_argument("--db", type=Path, help=f"Datenbank (Standard: {paths.find_db_path()})")
    parser.add_argument("--listen", type=Path, help="SJ-Listen.xlsm (Standard: SJpdf-Datenordner)")
    parser.add_argument("--ranglisten", type=Path, nargs="*",
                        help="xlsx mit Sheet Ranglisten (Standard: die xlsx aller Event-Ordner des PDF-Archivs, "
                             "ohne die grosse Ranglisten-xlsx)")
    parser.add_argument("--archive", type=Path, help=f"PDF-Archiv (Standard: {paths.pdf_archive_directory()})")
    parser.add_argument("--merged", action="store_true",
                        help="die grosse FIS-Ranglisten 2016-27.xlsx einlesen (wie früher)")
    parser.add_argument("--changed-since", metavar="ZEIT",
                        help="nur die Event-Ordner, deren xlsx seit dieser Zeit (JJJJ-MM-TTThh:mm:ss) "
                             "geschrieben wurde (Update week)")
    parser.add_argument("--skip-listen", action="store_true")
    parser.add_argument("--skip-ranglisten", action="store_true")
    parser.add_argument("--lists-from-xlsm", action="store_true",
                        help="Listen wieder aus SJ-Listen.xlsm übernehmen, auch wenn sie auf der Seite "
                             "bearbeitet wurden (überschreibt diese Änderungen)")
    args = parser.parse_args(argv)

    db_path = args.db or paths.find_db_path()
    connection = connect(db_path)
    print(f"Datenbank: {db_path}")
    status = 0
    try:
        master_db = get_meta(connection, "lists_master") == "db"
        if not args.skip_listen and master_db and not args.lists_from_xlsm:
            print("Listen: werden auf der Seite gepflegt (☰ › Lists), SJ-Listen.xlsm nicht eingelesen "
                  "(--lists-from-xlsm überschreibt sie).")
        elif not args.skip_listen:
            if master_db:
                with connection:
                    set_meta(connection, "lists_master", "xlsm")
            listen = args.listen or paths.default_listen_path()
            started = time.perf_counter()
            counts = import_listen(connection, listen)
            print(f"{listen.name}: " + ", ".join(f"{k} {v}" for k, v in counts.items())
                  + f" ({time.perf_counter() - started:.1f} s)")
        if not args.skip_ranglisten:
            sources = args.ranglisten or ([paths.default_ranglisten_path()] if args.merged else [None])
            for path in sources:
                started = time.perf_counter()
                if path is None:   # straight from the event folders of the PDF archive
                    archive = args.archive or paths.pdf_archive_directory()
                    books = archive_workbooks(archive)
                    if args.changed_since:   # Update week: only the workbooks just written
                        since = datetime.fromisoformat(args.changed_since).timestamp()
                        books = [book for book in books if book.stat().st_mtime >= since]
                        print(f"Geänderte Event-Ordner seit {args.changed_since}: "
                              + (", ".join(book.parent.name for book in books) or "keine"))
                    result = import_rows(connection, archive_rows(archive, books if args.changed_since else None),
                                         str(archive), archive.name)
                    path = archive
                    # hill values of the result PDFs (Info tab: compared with the certificate)
                    print(f"Daten: {import_pdf_hill(connection, books)} PDFs "
                          "(meter value, gate and wind factors)")
                    print(f"Equipment control: {import_reports(connection, archive)} reports read")
                    print(f"Event programs: {import_programs(connection, archive)} read")
                    print(f"Start lists: {import_start_lists(connection, archive)} read")
                    print(f"Cup standings: {import_standings(connection, archive)} read")
                    points = refresh_open_points(connection)
                    print(f"Open points: {points['new']} new, {points['solved']} solved, {points['waiting']} to check by an admin")
                    print(f"World Cup periods: {import_wc_periods(connection, archive)} lists read")
                    print(f"FIS links: {import_pdf_links(connection, archive)} (pdf_links.csv)")
                else:
                    result = import_ranglisten(connection, path)
                print(f"{path.name}: {result.rows} Sprünge, {result.rounds} Runden, "
                      f"{result.competitions} Wettkämpfe, {result.skipped} übersprungen, "
                      f"{result.removed} alte Runden ersetzt "
                      f"({time.perf_counter() - started:.1f} s)")
                for warning in result.warnings[:20]:
                    print("  Warnung:", warning)
                if len(result.warnings) > 20:
                    print(f"  ... {len(result.warnings) - 20} weitere Warnungen in import_log")
                # Rows without a FIS code (jumpers missing in the list and without a code in the PDF)
                # are a note only (import_log); other warnings stop the update.
                if any(not warning.endswith(MISSING_ROW) for warning in result.warnings):
                    status = 1
            # Start of the window (-10 / +5 days) of the button "DB aktualisieren"
            with connection:
                set_meta(connection, "last_update", now())
        connection.execute("ANALYZE")
    finally:
        connection.close()
    return status


MISSING_ROW = "JumpID, Source_RL oder FIS_Code fehlt"


def archive_workbooks(archive: Path) -> list[Path]:
    """The workbook of each event folder (SJpdf merge_ranglisten.workbooks)."""
    archive_rows(archive)   # puts the SJpdf module on the path
    from merge_ranglisten import workbooks   # noqa: E402

    return workbooks(archive)


def archive_rows(archive: Path, books: list[Path] | None = None):
    """The Ranglisten rows of all event folders (SJpdf pdf_archive/merge_ranglisten.py:
    the same rows as the big xlsx, a round in two folders only once)."""
    import sys
    folder = str(paths.SJPDF_DIRECTORY / "pdf_archive")
    if folder not in sys.path:
        sys.path.insert(0, folder)
    from merge_ranglisten import archive_rows as rows   # noqa: E402  (SJpdf module)

    return rows(archive, log=lambda text: print(" ", text), paths=books)


if __name__ == "__main__":
    raise SystemExit(main())
