"""Build or refresh the SIE database.

    py -m sie.importer                       # lists + merged Ranglisten
    py -m sie.importer --ranglisten "C:\\downloaded_FIS_pdf\\<Ordner>\\<Ordner>.xlsx"
    py -m sie.importer --skip-ranglisten     # only SJ-Listen.xlsm
"""

from __future__ import annotations

import argparse
import time
from pathlib import Path

from . import paths
from .db import connect, get_meta, now, set_meta
from .import_listen import import_listen
from .import_ranglisten import import_ranglisten


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="SIE-Datenbank aus SJ-Listen.xlsm und Ranglisten füllen")
    parser.add_argument("--db", type=Path, help=f"Datenbank (Standard: {paths.find_db_path()})")
    parser.add_argument("--listen", type=Path, help="SJ-Listen.xlsm (Standard: SJpdf-Datenordner)")
    parser.add_argument("--ranglisten", type=Path, nargs="*",
                        help="xlsx mit Sheet Ranglisten (Standard: FIS-Ranglisten 2016-27.xlsx)")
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
            for path in args.ranglisten or [paths.default_ranglisten_path()]:
                started = time.perf_counter()
                result = import_ranglisten(connection, path)
                print(f"{path.name}: {result.rows} Sprünge, {result.rounds} Runden, "
                      f"{result.competitions} Wettkämpfe, {result.skipped} übersprungen, "
                      f"{result.removed} alte Runden ersetzt "
                      f"({time.perf_counter() - started:.1f} s)")
                for warning in result.warnings[:20]:
                    print("  Warnung:", warning)
                if len(result.warnings) > 20:
                    print(f"  ... {len(result.warnings) - 20} weitere Warnungen in import_log")
                if result.warnings:
                    status = 1
            # Start of the window (-10 / +5 days) of the button "DB aktualisieren"
            with connection:
                set_meta(connection, "last_update", now())
        connection.execute("ANALYZE")
    finally:
        connection.close()
    return status


if __name__ == "__main__":
    raise SystemExit(main())
