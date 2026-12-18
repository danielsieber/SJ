"""Download all FIS ski jumping PDFs of several seasons into one folder per event.

An event is a series of competitions with the same EventNr as in the sheet
Event_ID (same place, cat2, gender and hill type within 5 days, see
raceid_crawler/fis_raceid_crawler.py). Its folder is named like list_event
without EventNr and codex, with the date of its last competition:

    C:\\downloaded_FIS_pdf\\2027-03-14 M COC Zakopane LH

Each folder holds every PDF of all its competitions (start lists, results,
program, ...) under the FIS file name, plus pdf_links.csv
(PDF name and FIS link, see pdf_links.py). An event with competitions on two
hills is split into one folder per hill size ('... LH HS109', see
split_hills.py). archive_xlsx.py renames the folders like their workbook
('2017-02-04 M COC Erzurum HS109'), so an event's folder is found by the codex
of its PDFs ('2017JP3951'); only a new event gets a folder named as above.
A PDF whose link is in pdf_links.csv of any folder is not downloaded again
(compared without the host: the FIS moved its files to assets.fis-ski.com),
so an interrupted run continues where it stopped and a later run of the
current season only adds new PDFs. An event whose codexes are all in
Ausgeschlossen.csv of the archive (column Codex, e.g. 2026JP3195: a deleted
folder, the same results as another one, or a local competition) is not
downloaded again.
"""

from __future__ import annotations

import argparse
import csv
import re
import sqlite3
import sys
import time
from collections import Counter, defaultdict
from dataclasses import dataclass, field
from datetime import date, datetime
from pathlib import Path
from typing import Callable

import pymupdf

PROJECT_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(PROJECT_ROOT))
sys.path.insert(0, str(PROJECT_ROOT / "season_check"))
sys.path.insert(0, str(Path(__file__).resolve().parent))
from urllib.error import HTTPError, URLError  # noqa: E402
from urllib.request import Request, urlopen  # noqa: E402

from fis_web import (  # noqa: E402
    REQUEST_DELAY_SECONDS,
    USER_AGENT,
    calendar_events,
    calendar_url,
    current_season,
    detail_url,
    open_url,
)
from fis_season_check import Fetcher, _downloader  # noqa: E402
import pdf_links  # noqa: E402
import fis_athletes  # noqa: E402
from split_hills import codex_of, split_by_hill_size  # noqa: E402
from raceid_crawler.fis_raceid_crawler import (  # noqa: E402
    _competition_rows,
    _sorted,
    event_numbers,
    second_categories,
)

import sys as _sys  # noqa: E402
_sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import sj_paths as _sj_paths  # noqa: E402
OUTPUT_DIRECTORY = _sj_paths.pdf_archive()  # SIE_PDF_ARCHIVE, else C:\downloaded_FIS_pdf
FIRST_SEASON = 2016
LOG_FILENAME = "archiv_log.csv"
EXCLUDED_FILENAME = "Ausgeschlossen.csv"  # Codex;Ordner;Grund: events not downloaded again
LOG_HEADERS = ("Zeit", "Saison", "Ordner", "Codex", "PDFs neu", "PDFs gesamt", "Meldung")


@dataclass
class Event:
    """One EventNr of a season: its competitions and their PDF links."""

    season: int
    number: int
    records: list[dict] = field(default_factory=list)
    category_2: str = ""
    attachments: dict[str, object] = field(default_factory=dict)  # url -> attachment
    attachment_dates: dict[str, date] = field(default_factory=dict)  # url -> day of its competition

    @property
    def last_date(self) -> date:
        return max(record["date"] for record in self.records)

    @property
    def codexes(self) -> list[str]:
        return sorted({record["codex"] for record in self.records}, key=int)


def folder_name(event: Event) -> str:
    """'2027-03-14 M COC Zakopane LH': list_event without EventNr and codex,
    with the date of the last competition, gender before the type (as the
    workbook, see archive_xlsx.py)."""
    first = event.records[0]
    parts = (
        event.last_date.isoformat(),
        first["gender"],
        event.category_2,
        first["place"],
        first.get("hill") or "",
    )
    name = " ".join(part for part in parts if part)
    return re.sub(r'[<>:"/\\|?*\x00-\x1f]', "_", name).strip(" .")


def season_events(season: int, fetcher: Fetcher, log: Callable[[str], None] = print,
                  eventids: set[str] | None = None, calendar_html: str | None = None) -> list[Event]:
    """All events (EventNr) of a season with the PDF links of their
    competitions; with eventids only those FIS events (Update week)."""
    records = []
    attachments_by_codex: dict[str, list] = defaultdict(list)
    events = calendar_events(calendar_html or fetcher.text(calendar_url(season)))
    if eventids is not None:
        events = [(eventid, place) for eventid, place in events if eventid in eventids]
    for index, (eventid, place) in enumerate(events, start=1):
        log(f"Saison {season} [{index}/{len(events)}] Event {eventid}: {place}")
        html = fetcher.text(detail_url(eventid, season))
        records.extend(_competition_rows(html, eventid, place, season, warn=log))
        for competition in _downloader.competition_rows(html):
            attachments_by_codex[competition.codex].extend(competition.attachments)
    records = _sorted(records)
    grouped: dict[int, Event] = {}
    for record, number, category_2 in zip(records, event_numbers(records), second_categories(records)):
        # All competitions of one EventNr have the same cat2 (see event_numbers).
        event = grouped.setdefault(number, Event(season, number, category_2=category_2))
        event.records.append(record)
        for attachment in attachments_by_codex.get(record["codex"], ()):
            event.attachments.setdefault(attachment.url, attachment)
            event.attachment_dates.setdefault(attachment.url, record["date"])
    return [grouped[number] for number in sorted(grouped)]


def read_links(folder: Path) -> dict[str, str]:
    """{FIS link: PDF name} of a folder."""
    return {row["url"]: row["pdf"] for row in pdf_links.read_rows(folder) if row["url"]}


def names_its_folder(pdf: Path) -> bool:
    """Whether the codex of a PDF tells its folder: not the programme
    ('2027JP0318PROG'), which the FIS shares between the events of a place
    (Wisla 2026: women and men, named after a codex of the men), nor an old
    copy of it ('2027JP0322PROG (2)': it drew the women of Engelberg 2026 into
    the folder of the men)."""
    return not COPY_NUMBER.sub("", pdf.stem).upper().endswith("PROG")


COPY_NUMBER = re.compile(r" \(\d+\)$")
# lists that do not tell the gender of their competition: programme, nations cup (women's
# competitions of the Alpen Cup carry the men's one too), prize money
NO_GENDER = re.compile(r"(?:PROG|NCS|PM)$", re.IGNORECASE)
HEAD_GENDER = re.compile(r"\b(WOMEN|LADIES|GIRLS|MEN|BOYS|MIXED)\b", re.IGNORECASE)
GENDER_OF_WORD = {"WOMEN": "W", "LADIES": "W", "GIRLS": "W", "MEN": "M", "BOYS": "M", "MIXED": "A"}


def pdf_gender(filename: str, content: bytes) -> str | None:
    """M or W of the head of a PDF ('Women Individual Large Hill'); None when it
    names none, several or a mixed event, or for a list that does not tell it."""
    if NO_GENDER.search(COPY_NUMBER.sub("", Path(filename).stem)):
        return None
    try:
        with pymupdf.open(stream=content, filetype="pdf") as document:
            page = document[0]
            head = page.get_text(clip=pymupdf.Rect(0, 0, page.rect.width, page.rect.height * 0.25))
    except Exception:  # noqa: BLE001 - unreadable: no statement
        return None
    genders = {GENDER_OF_WORD[word.upper()] for word in HEAD_GENDER.findall(head)}
    return genders.pop() if genders in ({"M"}, {"W"}) else None


def opposite(one: str | None, other: str | None) -> bool:
    """Men against women (mixed or unknown is no contradiction)."""
    return {one, other} == {"M", "W"}


FOLDER_GENDER = re.compile(r"^\d{4}-\d{2}-\d{2} (?:([MWA]) \S|[A-Z]+?([MWA]) )")


def folder_gender(folder: Path) -> str | None:
    """'2026-12-05 W WC Wisla HS134' -> W, '2027-03-14 COCM Zakopane' -> M."""
    match = FOLDER_GENDER.match(folder.name)
    return (match.group(1) or match.group(2)) if match else None


class ArchiveIndex:
    """Folder of each FIS link and of each codex ('2017JP3951') of the archive."""

    def __init__(self, directory: Path):
        self.folder_of_link: dict[str, Path] = {}
        self.file_of_link: dict[str, Path] = {}   # link_key -> the PDF in the archive
        self.folder_of_codex: dict[str, Path] = {}
        self.programme_folders: dict[str, set[Path]] = defaultdict(set)   # codex -> folders with its PROG
        if directory.is_dir():
            for folder in sorted(directory.iterdir()):
                if folder.is_dir():
                    self.add_folder(folder)

    def add_folder(self, folder: Path) -> None:
        for url, pdf in read_links(folder).items():   # by the link without its host (pdf_links.link_key)
            self.folder_of_link[pdf_links.link_key(url)] = folder
            self.file_of_link[pdf_links.link_key(url)] = folder / pdf
        for pdf in folder.glob("*.pdf"):
            codex = codex_of(pdf)
            if codex is not None and names_its_folder(pdf):
                self.folder_of_codex[codex] = folder
            elif codex is not None:
                self.programme_folders[codex].add(folder)


class PdfDownloader:
    """Download PDFs with the FIS request delay (no cache: they go to the archive)."""

    def __init__(self, log: Callable[[str], None] = print):
        self.log = log
        self._last_request = 0.0

    def download(self, url: str) -> tuple[str, bytes]:
        wait = REQUEST_DELAY_SECONDS - (time.monotonic() - self._last_request)
        if wait > 0:
            time.sleep(wait)

        def report_retry(delay: int) -> None:
            self.log(f"FIS-Drosselung (HTTP 429); neuer Versuch in {delay} Sekunden.")

        try:
            with open_url(url, timeout=60, on_retry=report_retry) as response:
                content = response.read()
                filename = _downloader._pdf_filename(response.headers, url)
        finally:
            self._last_request = time.monotonic()
        if not content.startswith(b"%PDF"):
            raise ValueError(f"kein gültiges PDF: {url}")
        return filename, content

    def size(self, url: str) -> int | None:
        """The size of a PDF at the FIS (HEAD request, Content-Length; the FIS gives
        no date or ETag); None when it does not answer. Shorter delay than a download."""
        wait = HEAD_DELAY_SECONDS - (time.monotonic() - self._last_request)
        if wait > 0:
            time.sleep(wait)
        try:
            request = Request(url, method="HEAD", headers={"User-Agent": USER_AGENT})
            with urlopen(request, timeout=30) as response:
                length = response.headers.get("Content-Length")
                return int(length) if length and length.isdigit() else None
        except (HTTPError, URLError, TimeoutError, ValueError):
            return None
        finally:
            self._last_request = time.monotonic()


HEAD_DELAY_SECONDS = 0.5   # between HEAD requests (only the size; Update today)


REPLACED_DIRECTORY = "_replaced"   # older versions of a PDF the FIS replaced, inside the event folder


def changed_known(event: Event, index: "ArchiveIndex", downloader: PdfDownloader,
                  days: tuple[date, date], log=print) -> list:
    """Known PDFs of the competitions on these days whose size at the FIS differs from
    the archive (the FIS replaces a PDF under the same link): to be downloaded again."""
    changed, checked = [], 0
    for url, attachment in event.attachments.items():
        day = event.attachment_dates.get(url)
        local = index.file_of_link.get(pdf_links.link_key(url))
        if day is None or not (days[0] <= day <= days[1]) or local is None or not local.is_file():
            continue
        checked += 1
        size = downloader.size(url)
        if size is not None and size != local.stat().st_size:
            changed.append(attachment)
    if checked:
        log(f"  {checked} known PDFs checked ({days[0]:%d.%m.}" + (f" – {days[1]:%d.%m.}" if days[1] != days[0] else "") + f"): {len(changed)} changed")
    return changed


def archive_event(
    event: Event, output_directory: Path, downloader: PdfDownloader, log=print,
    index: ArchiveIndex | None = None, check: tuple[date, date] | None = None,
) -> tuple[Path, int, list[str]]:
    """Download the missing PDFs of an event; return (folder, new PDFs, problems).

    A PDF goes to the folder that holds its codex, else to the folder of the
    event's other codexes, else to a new folder (folder_name); never to a folder
    of the other gender. The head of the PDF is checked too: a PDF of another
    codex that says the other gender goes to the folder of its codex, or is left
    to its own event; a contradiction for a codex of this event is reported."""
    index = index or ArchiveIndex(output_directory)
    codexes = [f"{event.season}JP{int(codex):04d}" for codex in event.codexes]
    gender = event.records[0].get("gender") if event.records else None
    found = Counter(index.folder_of_codex[codex] for codex in codexes if codex in index.folder_of_codex
                    and folder_gender(index.folder_of_codex[codex]) in (None, gender))
    if not found:   # only the programme so far: its folder of the event's gender
        found = Counter(folder for codex in codexes for folder in index.programme_folders.get(codex, ())
                        if folder.is_dir() and folder_gender(folder) in (None, gender))
    folder = found.most_common(1)[0][0] if found else output_directory / folder_name(event)
    missing = [attachment for url, attachment in event.attachments.items() if pdf_links.link_key(url) not in index.folder_of_link]
    if check:   # Update today: known PDFs of these days again when the FIS changed them
        missing += changed_known(event, index, downloader, check, log)
    problems = []
    added = 0
    touched: set[Path] = set()
    for attachment in missing:
        label = " ".join(attachment.label.split())
        try:
            filename, content = downloader.download(attachment.url)
        except Exception as error:  # noqa: BLE001 - report, keep going
            problems.append(f"{label}: {error}")
            continue
        codex = codex_of(Path(filename))
        known = index.folder_of_codex.get(codex) if codex else None
        own = codex is None or codex in codexes
        written = pdf_gender(filename, content)
        if not own and opposite(written, gender):
            if known is None or opposite(folder_gender(known), written):
                log(f"  not saved here: {folder.name}: {filename} ({written} in the PDF, another event)")
                continue
            target = known
        else:
            if opposite(written, gender):
                problems.append(f"{filename}: {written} in the PDF, {gender} in the FIS calendar")
            target = known if known and not opposite(folder_gender(known), gender) else folder
        target.mkdir(parents=True, exist_ok=True)
        existing = target / filename
        if existing.is_file() and existing.read_bytes() == content:
            # the same PDF under a new link (the FIS moved its files): only the link
            pdf_links.append_row(target, existing.name, attachment.url)
            index.folder_of_link[pdf_links.link_key(attachment.url)] = target
            log(f"  same PDF, new link: {target.name}: {existing.name}")
            continue
        if existing.is_file():
            # a newer version from the FIS (corrected list, new standings): it replaces
            # the old one, which goes to _replaced (not read by the workbooks)
            replaced = target / REPLACED_DIRECTORY
            replaced.mkdir(exist_ok=True)
            old = _downloader._unique_path(replaced, f"{existing.stem} {date.today():%Y-%m-%d}{existing.suffix}")
            existing.replace(old)
            log(f"  replaced older version: {target.name}: {existing.name} (old one in {REPLACED_DIRECTORY})")
        destination = existing
        destination.write_bytes(content)
        pdf_links.append_row(target, destination.name, attachment.url)
        index.folder_of_link[pdf_links.link_key(attachment.url)] = target
        index.file_of_link[pdf_links.link_key(attachment.url)] = destination
        if codex and own and names_its_folder(destination):
            index.folder_of_codex[codex] = target
        touched.add(target)
        added += 1
        log(f"  {target.name}: {destination.name}")
    for target in sorted(touched):
        for split in split_by_hill_size(target, log):
            index.add_folder(split)
            if not folder.is_dir():
                folder = split
    return folder, added, problems


def excluded_codexes(output_directory: Path) -> set[str]:
    """Codexes of Ausgeschlossen.csv ('2026JP3195')."""
    path = output_directory / EXCLUDED_FILENAME
    if not path.is_file():
        return set()
    with path.open(encoding="utf-8-sig", newline="") as handle:
        return {row["Codex"].strip() for row in csv.DictReader(handle, delimiter=";") if (row.get("Codex") or "").strip()}


def is_excluded(event: Event, excluded: set[str]) -> bool:
    """All codexes of the event are in Ausgeschlossen.csv."""
    codexes = {f"{event.season}JP{int(codex):04d}" for codex in event.codexes}
    return bool(codexes) and codexes <= excluded


def _log_row(output_directory: Path, values) -> None:
    log_file = output_directory / LOG_FILENAME
    new_file = not log_file.is_file()
    with log_file.open("a", encoding="utf-8-sig" if new_file else "utf-8", newline="") as handle:
        writer = csv.writer(handle, delimiter=";")
        if new_file:
            writer.writerow(LOG_HEADERS)
        writer.writerow(values)


def window_eventids(database: Path, season: int, start: date, end: date, calendar_ids: list[str]) -> set[str]:
    """The FIS events with a competition between start and end (table
    calendar of the SIE database), and those of the FIS calendar that the
    table does not know yet (new since the last season update)."""
    connection = sqlite3.connect(f"file:{Path(database).as_posix()}?mode=ro", uri=True)
    try:
        rows = connection.execute("SELECT eventid, date FROM calendar WHERE season = ?", (season,)).fetchall()
    finally:
        connection.close()
    known = {eventid for eventid, _ in rows}
    inside = {eventid for eventid, day in rows if start.isoformat() <= day <= end.isoformat()}
    return inside | {eventid for eventid in calendar_ids if eventid not in known}


def archive_seasons(
    first: int, last: int, output_directory: Path, fetcher: Fetcher | None = None, log=print,
    window: tuple[date, date, Path] | None = None, check_changes: bool = False,
) -> None:
    """Newest season first, so the most recent events are there first."""
    output_directory.mkdir(parents=True, exist_ok=True)
    downloader = PdfDownloader(log)
    index = ArchiveIndex(output_directory)
    excluded = excluded_codexes(output_directory)
    for season in range(last, first - 1, -1):
        # FIS pages of a finished season do not change: cached. Pages of the
        # current season get new PDFs: always read fresh.
        season_fetcher = fetcher or Fetcher(log=log, use_cache=season < current_season())
        eventids = html = None
        if window:   # Update week: only the events of the time window
            start, end, database = window
            html = season_fetcher.text(calendar_url(season))
            eventids = window_eventids(database, season, start, end, [eventid for eventid, _ in calendar_events(html)])
            log(f"Zeitraum {start} bis {end}: {len(eventids)} FIS-Events")
        events = season_events(season, season_fetcher, log, eventids, html)
        total_new = 0
        for event in events:
            if not event.attachments:
                continue  # no PDFs at FIS (yet)
            if is_excluded(event, excluded):
                continue  # deleted on purpose (Ausgeschlossen.csv)
            folder, added, problems = archive_event(event, output_directory, downloader, log, index,
                                                    check=window[:2] if window and check_changes else None)
            total_new += added
            if added or problems:
                _log_row(output_directory, (
                    datetime.now().replace(microsecond=0).isoformat(sep=" "),
                    season, folder.name, " ".join(event.codexes), added,
                    len(read_links(folder)), "; ".join(problems),
                ))
        # FIS code of each athlete (bib) for the FIS_Code of the workbooks.
        added = fis_athletes.update_events(
            [record for event in events for record in event.records],
            fis_athletes.archive_folders(output_directory), season_fetcher, log,
        )
        log(f"Saison {season}: {len(events)} Events, {total_new} neue PDFs, "
            f"FIS-Athleten von {added} Wettkämpfen.")


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Alle FIS-Skisprung-PDFs pro Event herunterladen.")
    parser.add_argument("--from", dest="first", type=int, default=FIRST_SEASON, help=f"erste Saison (Standard {FIRST_SEASON})")
    parser.add_argument("--to", dest="last", type=int, default=current_season(), help="letzte Saison (Standard: aktuelle)")
    parser.add_argument("--output", type=Path, default=OUTPUT_DIRECTORY)
    parser.add_argument("--start", type=date.fromisoformat,
                        help="nur Events mit einem Wettkampf ab diesem Tag (JJJJ-MM-TT, mit --end und --db)")
    parser.add_argument("--end", type=date.fromisoformat, help="… bis zu diesem Tag")
    parser.add_argument("--db", type=Path, help="SIE-Datenbank mit der Tabelle calendar (für --start/--end)")
    parser.add_argument("--check-changes", action="store_true",
                        help="bekannte PDFs der Wettkämpfe von --start bis --end per Grösse (HEAD) prüfen, geänderte neu laden")
    args = parser.parse_args(argv)
    if args.first > args.last:
        parser.error("--from muss kleiner oder gleich --to sein")
    window = None
    if args.start or args.end:
        if not (args.start and args.end and args.db):
            parser.error("--start, --end und --db gehören zusammen")
        window = (args.start, args.end, args.db)
    if args.check_changes and not window:
        parser.error("--check-changes nur mit --start/--end")
    archive_seasons(args.first, args.last, args.output, window=window, check_changes=args.check_changes)
    print(f"Fertig: {args.output}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
