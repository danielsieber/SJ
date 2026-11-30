"""Store the FIS athletes of each competition in its archive folder (fis_athletes.csv).

The PDFs have no FIS code. For each competition (codex) of the archive, the
athletes of its FIS results page (bib, FIS code, name, NSA, birth year) are
written to fis_athletes.csv of the folder holding the codex's PDFs. When the
Ranglisten workbook is built (archive_xlsx.py / pdf2xlsx), each PDF row gets
the FIS code of its bib, the key of the jumper in the sheet FIS_Code of
SJ-Listen.xlsm (see pdf_to_xlsx/pdf2xlsx_FisAthletes.py).

A codex already in fis_athletes.csv is not read again (results do not change
once published); competitions without results yet are left out until a later
run. fis_pdf_archive.py calls update_events after downloading the PDFs.

    python fis_athletes.py --season 2016-2027
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path
from typing import Callable, Iterable

PROJECT_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(PROJECT_ROOT))
sys.path.insert(0, str(PROJECT_ROOT / "season_check"))
sys.path.insert(0, str(Path(__file__).resolve().parent))
from fis_web import calendar_events, calendar_url, current_season, detail_url  # noqa: E402
from fis_season_check import RESULTS_URL, Fetcher, parse_seasons, results_athletes  # noqa: E402
from pdf_to_xlsx.pdf2xlsx_FisAthletes import read_fis_athletes, write_fis_athletes  # noqa: E402
from raceid_crawler.fis_raceid_crawler import _competition_rows  # noqa: E402

import sys as _sys  # noqa: E402
_sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import sj_paths as _sj_paths  # noqa: E402
ARCHIVE_DIRECTORY = _sj_paths.pdf_archive()  # SIE_PDF_ARCHIVE, else C:\downloaded_FIS_pdf


def archive_folders(directory: Path) -> dict[str, list[Path]]:
    """{codex ('2017JP3759'): folders} of the PDFs of the archive (a program
    PDF of the women's competition may also be in the men's folder)."""
    folders: dict[str, list[Path]] = {}
    if directory.is_dir():
        for folder in sorted(directory.iterdir()):
            if folder.is_dir():
                for pdf in folder.glob("*.pdf"):
                    codex = pdf.name[:10].upper()
                    if len(codex) == 10 and codex[4:6] == "JP" and codex[:4].isdigit():
                        if folder not in folders.setdefault(codex, []):
                            folders[codex].append(folder)
    return folders


def update_events(
    records: Iterable[dict], folders: dict[str, list[Path]], fetcher: Fetcher, log: Callable[[str], None] = print
) -> int:
    """Read the FIS results pages of the competitions (records of
    _competition_rows) whose codex has a folder but is not in its
    fis_athletes.csv yet. Return the number of competitions added."""
    by_folder: dict[Path, dict] = {}
    new: dict[Path, list[str]] = {}
    done: set[str] = set()
    for record in records:
        codex = f"{record['season']}JP{int(record['codex']):04d}"
        if codex in done:
            continue
        done.add(codex)
        missing = []
        for folder in folders.get(codex, []):
            if folder not in by_folder:
                by_folder[folder] = read_fis_athletes([folder])
            if not by_folder[folder].get(codex):
                missing.append(folder)
        if not missing:
            continue
        rows = results_athletes(fetcher.text(RESULTS_URL.format(raceid=record["raceid"])))
        for folder in missing if rows else ():
            by_folder[folder][codex] = [{**row, "raceid": record["raceid"]} for row in rows]
            new.setdefault(folder, []).append(codex)
    for folder, codexes in new.items():
        write_fis_athletes(folder, by_folder[folder])
        log(f"  {folder.name}: {', '.join(codexes)}")
    return sum(len(codexes) for codexes in new.values())


def update_seasons(seasons: Iterable[int], directory: Path, log: Callable[[str], None] = print) -> int:
    folders = archive_folders(directory)
    total = 0
    for season in seasons:
        # Pages of a finished season do not change: cached.
        fetcher = Fetcher(log=log, use_cache=season < current_season())
        events = calendar_events(fetcher.text(calendar_url(season)))
        records = []
        for index, (eventid, place) in enumerate(events, start=1):
            log(f"Saison {season} [{index}/{len(events)}] Event {eventid}: {place}")
            records.extend(_competition_rows(fetcher.text(detail_url(eventid, season)), eventid, place, season,
                                             warn=log))
        added = update_events(records, folders, fetcher, log)
        log(f"Saison {season}: {added} Wettkämpfe ergänzt.")
        total += added
    return total


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="FIS-Athleten (Startnummer, FIS-Code) pro Wettkampf im PDF-Archiv.")
    parser.add_argument("--season", nargs="+", default=[f"2016-{current_season()}"],
                        help="Saisons, z. B. 2026 oder 2016-2027 (Standard: 2016 bis aktuelle)")
    parser.add_argument("--archive", type=Path, default=ARCHIVE_DIRECTORY)
    args = parser.parse_args(argv)
    total = update_seasons(parse_seasons(args.season), args.archive)
    print(f"Fertig: {total} Wettkämpfe ergänzt in {args.archive}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
