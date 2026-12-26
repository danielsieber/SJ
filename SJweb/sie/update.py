"""«Update week» and «Update season»: the chain from FIS to the page, as a
background job (one at a time, started on the page).

«Update season» (kind 'season') checks the whole current FIS season:

1. Calendar    raceid_crawler/fis_raceid_crawler.py  -> table calendar
               (only when the DB keeps the lists, see sj_paths.lists_in_database)
2. FIS PDFs    pdf_archive/fis_pdf_archive.py        -> new PDFs in the archive
3. Workbooks   pdf_archive/archive_xlsx.py           -> pdf2xlsx xlsx per event folder
4. Import      python -m sie.importer --archive      -> jumps into the DB

«Update week» (kind 'short'; called «Update short» until 17.12.2026) only the events with a competition from
today less 3 days up to today plus 3 days (earlier when the last update is
older: from its day on; and events new in the FIS calendar): no calendar
step, the PDFs of these events, the workbooks of the event folders in this
window, and only those that changed are imported. Corrections older than the window
and changes of the calendar come with «Update season». Late documents: a
competition of the last 14 days whose results or equipment control report are
still missing (the FIS uploads some days later) moves the start of the window
back to it (`late_items`), until they come or 14 days have passed.
Known PDFs of the window are downloaded again when their size at the FIS changed
(corrections under the same link), event folders whose last workbook failed are
tried again (also outside the window), and after the import the window is
checked (`window_check`: rounds read in part, SQLite quick_check); all as
warnings of the run. The night (`--nightly`) also loads the FIS calendar first
(about 3 minutes; moved, cancelled or new competitions).

«Update today» (kind 'today', by hand, made for speed): only the competitions of
today. New PDFs are downloaded; PDFs already in the archive only when their size
at the FIS changed (one HEAD request each, `--check-changes`). The workbooks of
the event folders from today to today + 6 days (a folder is named after the
last day of its event; only those with new PDFs are made again), the import of
what changed. No FIS cards. The stored pages (sie.precompute) follow in the
background, as after every update of the page.

Every run is stored in the table update_run (steps with seconds, warnings:
a PDF saved twice, an older PDF replaced by a newer FIS version, FIS cards not
read, documents still missing, new versions of FIS documents: sie.documents); ☰ › Update history shows the last runs, also
those of the nightly timer.

Each step runs as its own Python process; its output is kept for the
progress popup. Afterwards new jumpers and hills go into the lists by
themselves, what is still empty into ☰ › Lists › ToDo (sie/auto_lists.py).
Only one update runs at a time (lock file next to the database), also
between the page and the nightly timer.

    py -m sie.update            # Update season in the terminal
    py -m sie.update --short    # Update week
    py -m sie.update --nightly  # the timer: Update season on Fridays, else Update week
    py -m sie.update --hourly   # the timer Friday to Sunday, 16 to 21 h: Update today, only when the FIS has new PDFs

«Update homologations» (kind 'homologation') runs sie.homologation the same
way: the FIS homologations and their certificates into the table homologation.
"""

from __future__ import annotations

import json
import os
import re
import sqlite3
import subprocess
import sys
import threading
import time
from collections import deque
from datetime import date, datetime, timedelta
from pathlib import Path

from .paths import SJPDF_DIRECTORY, find_db_path, pdf_archive_directory

SJWEB_DIRECTORY = Path(__file__).resolve().parents[1]
LOG_LINES = 400
# a new PDF in the output of fis_pdf_archive.py: '  <folder>: <PDF>'
NEW_PDF = re.compile(r"^  (?P<folder>\d{4}-\d{2}-\d{2} .+?): (?P<pdf>\d{4}JP\w+\.pdf)$", re.IGNORECASE)


def duration(seconds: float) -> str:
    """1'25\" (minutes and seconds)."""
    seconds = round(seconds)
    return f"{seconds // 60}'{seconds % 60:02d}\""


def new_pdf_lines(new_pdfs: dict[str, list[str]], seconds: float) -> list[str]:
    """The end of the log: per competition (event folder) its new PDFs, then
    'Finished with 12 new PDFs in 1'25"'."""
    lines = ["── New PDFs ──"]
    for folder, pdfs in new_pdfs.items():
        lines.append(f"{folder}: {len(pdfs)} – {', '.join(pdf.removesuffix('.pdf') for pdf in pdfs)}")
    if not new_pdfs:
        lines.append("none")
    count = sum(len(pdfs) for pdfs in new_pdfs.values())
    lines.append(f"Finished with {count} new PDF{'' if count == 1 else 's'} in {duration(seconds)}")
    return lines


def current_season(today: date | None = None) -> int:
    """FIS season: one starting in July 2026 is 2027 (as SJpdf fis_web)."""
    today = today or date.today()
    return today.year + 1 if today.month >= 7 else today.year


def lists_in_database(db_path: Path) -> bool:
    try:
        connection = sqlite3.connect(f"file:{db_path.as_posix()}?mode=ro", uri=True)
        try:
            row = connection.execute("SELECT value FROM meta WHERE key = 'lists_master'").fetchone()
        finally:
            connection.close()
    except sqlite3.Error:
        return False
    return bool(row) and row[0] == "db"


def calendar_step(db_path: Path, season: int) -> dict:
    return {"label": "Calendar", "cwd": SJPDF_DIRECTORY, "argv": [
        sys.executable, "-u", str(SJPDF_DIRECTORY / "raceid_crawler" / "fis_raceid_crawler.py"),
        "--season", str(season), "--output", str(db_path)]}


def window_check(db_path: Path, start: date, end: date, today: date | None = None) -> list[str]:
    """After the import, the competitions of the window before today: qualification and
    competition rounds with jumps that have neither a status nor a distance (a list read
    only in part). Missing results and reports: late_items. Then SQLite quick_check."""
    today = today or date.today()
    last = min(end, today - timedelta(days=1)).isoformat()
    warnings = []
    try:
        connection = sqlite3.connect(f"file:{db_path.as_posix()}?mode=ro", uri=True)
        try:
            for codex, kind, day, count in connection.execute(
                    "SELECT r.codex, r.round_type, COALESCE(r.date, c.date), COUNT(*) FROM jump j "
                    "JOIN round r ON r.round_id = j.round_id JOIN competition c ON c.comp_id = r.comp_id "
                    "WHERE r.round_type IN ('Q', 'W') AND COALESCE(j.status, '') = '' AND j.distance IS NULL "
                    "AND COALESCE(r.date, c.date) BETWEEN ? AND ? GROUP BY r.round_id ORDER BY 3, 1",
                    (start.isoformat(), last)):
                warnings.append(f"Incomplete: {codex} {kind} {day[8:10]}.{day[5:7]}.: {count} jumps "
                                "without distance or status")
            check = [row[0] for row in connection.execute("PRAGMA quick_check")]
            if check != ["ok"]:
                warnings.append("Database check: " + "; ".join(check[:5]))
        finally:
            connection.close()
    except sqlite3.Error as error:
        warnings.append(f"Database check: {error}")
    return warnings


LATE_DAYS = timedelta(days=14)   # late documents: competitions of the last 14 days
# cups with an equipment control report per competition (not AC, WJC)
EQCR_CUPS = ("WC", "GP", "COC", "ICOC", "FC", "OWG", "WSC", "SFWC")


def late_items(db_path: Path, today: date | None = None) -> list[tuple[str, str, str]]:
    """Competitions before today, at most 14 days back, whose documents are still
    missing: (date, codex, what) with what «results» (in the FIS calendar, no
    round in the DB) or «equipment control» (a competition round of a cup with
    reports, no report). Sorted by date."""
    today = today or date.today()
    first, before = (today - LATE_DAYS).isoformat(), today.isoformat()
    items: list[tuple[str, str, str]] = []
    try:
        connection = sqlite3.connect(f"file:{db_path.as_posix()}?mode=ro", uri=True)
        try:
            items += [(d, codex, "results") for d, codex in connection.execute(
                "SELECT date, codex FROM calendar WHERE season = ? AND date >= ? AND date < ? "
                "AND codex NOT IN (SELECT codex FROM round WHERE codex IS NOT NULL)",
                (current_season(today), first, before))]
            marks = ",".join("?" * len(EQCR_CUPS))
            items += [(d, codex, "equipment control") for d, codex in connection.execute(
                "SELECT MIN(COALESCE(r.date, c.date)), r.codex FROM round r JOIN competition c ON c.comp_id = r.comp_id "
                f"WHERE r.round_type = 'W' AND c.category IN ({marks}) AND r.codex IS NOT NULL "
                "AND COALESCE(r.date, c.date) >= ? AND COALESCE(r.date, c.date) < ? "
                "AND r.codex NOT IN (SELECT codex FROM equipment_control) GROUP BY r.codex",
                (*EQCR_CUPS, first, before))]
        finally:
            connection.close()
    except sqlite3.Error:   # a table missing (new database): nothing late
        return []
    return sorted(set(items))


KINDS = {"today": "Update today", "short": "Update week", "season": "Update season",
         "homologation": "Update homologations"}
TODAY_FOLDERS = timedelta(days=6)   # Update today: event folders named up to 6 days later
FOLDERS_BEFORE = timedelta(days=6)  # a folder has the date of its last day with results so far: look further back
SHORT_BEFORE = timedelta(days=3)   # Update week: from today less 3 days (or the last update) …
SHORT_AFTER = timedelta(days=3)    # … to today plus 3 days (an update every night)


def short_window(db_path: Path, today: date | None = None) -> tuple[date, date] | None:
    """The time window of Update week; None without a last update (then
    the whole season) or when it would reach into the season before."""
    today = today or date.today()
    try:
        connection = sqlite3.connect(f"file:{db_path.as_posix()}?mode=ro", uri=True)
        try:
            row = connection.execute("SELECT value FROM meta WHERE key = 'last_update'").fetchone()
            calendar = connection.execute("SELECT COUNT(*) FROM calendar WHERE season = ?",
                                          (current_season(today),)).fetchone()[0]
        finally:
            connection.close()
    except sqlite3.Error:
        return None
    if not row or not row[0] or not calendar:
        return None
    # nightly: today less 3 days; a missed night: from the day of the last update on;
    # late documents of the last 14 days: from their day on
    start = min(today - SHORT_BEFORE, datetime.fromisoformat(row[0]).date(),
                *(date.fromisoformat(d) for d, _codex, _what in late_items(db_path, today)))
    if current_season(start) != current_season(today):
        return None
    return start, today + SHORT_AFTER


def steps(db_path: Path, archive: Path, season: int, kind: str = "season", window=None,
          since: str | None = None, nightly: bool = False) -> list[dict]:
    py = sys.executable
    if kind == "homologation":
        return [{"label": "Homologations", "cwd": SJWEB_DIRECTORY, "argv": [
            py, "-u", "-m", "sie.homologation", "--db", str(db_path)]}]
    sjpdf = SJPDF_DIRECTORY
    if kind == "today" and window:
        day = window[0]
        return [
            {"label": f"FIS PDFs {day:%d.%m.}", "cwd": sjpdf, "argv": [
                py, "-u", str(sjpdf / "pdf_archive" / "fis_pdf_archive.py"),
                "--from", str(season), "--to", str(season), "--output", str(archive),
                "--start", day.isoformat(), "--end", day.isoformat(), "--db", str(db_path), "--check-changes"]},
            {"label": "Workbooks", "cwd": sjpdf, "argv": [
                py, "-u", str(sjpdf / "pdf_archive" / "archive_xlsx.py"),
                "--season", str(season), "--archive", str(archive),
                "--start", (day - FOLDERS_BEFORE).isoformat(), "--end", (day + TODAY_FOLDERS).isoformat()]},
            {"label": "Import", "cwd": SJWEB_DIRECTORY, "argv": [
                py, "-u", "-m", "sie.importer", "--db", str(db_path), "--archive", str(archive),
                "--skip-listen", "--changed-since", since]},
        ]
    if kind == "short" and window:
        start, end = window
        # the night: the FIS calendar too (moved, cancelled or new competitions; about 3 minutes)
        calendar = [calendar_step(db_path, season)] if nightly and lists_in_database(db_path) else []
        return calendar + [
            {"label": f"FIS PDFs {start:%d.%m.} – {end:%d.%m.}", "cwd": sjpdf, "argv": [
                py, "-u", str(sjpdf / "pdf_archive" / "fis_pdf_archive.py"),
                "--from", str(season), "--to", str(season), "--output", str(archive),
                "--start", start.isoformat(), "--end", end.isoformat(), "--db", str(db_path),
                "--check-changes"]},   # known PDFs again when their size at the FIS changed
            {"label": "Workbooks", "cwd": sjpdf, "argv": [
                py, "-u", str(sjpdf / "pdf_archive" / "archive_xlsx.py"),
                "--season", str(season), "--archive", str(archive),
                "--start", (start - FOLDERS_BEFORE).isoformat(), "--end", end.isoformat(), "--retry-failed"]},
            {"label": "Import", "cwd": SJWEB_DIRECTORY, "argv": [
                py, "-u", "-m", "sie.importer", "--db", str(db_path), "--archive", str(archive),
                "--skip-listen", "--changed-since", since]},
            cards_step(db_path),
            documents_step(archive),
        ]
    result = []
    if lists_in_database(db_path):
        result.append(calendar_step(db_path, season))
    result += [
        {"label": "FIS PDFs", "cwd": sjpdf, "argv": [
            py, "-u", str(sjpdf / "pdf_archive" / "fis_pdf_archive.py"),
            "--from", str(season), "--to", str(season), "--output", str(archive)]},
        {"label": "Workbooks", "cwd": sjpdf, "argv": [
            py, "-u", str(sjpdf / "pdf_archive" / "archive_xlsx.py"),
            "--season", str(season), "--archive", str(archive)]},
        {"label": "Import", "cwd": SJWEB_DIRECTORY, "argv": [
            py, "-u", "-m", "sie.importer", "--db", str(db_path), "--archive", str(archive)]},
        cards_step(db_path),
        documents_step(archive),
    ]
    return result


def cards_step(db_path: Path) -> dict:
    """The yellow and red cards of the FIS (sie.sanctions), fetched again by every update."""
    return {"label": "FIS cards", "cwd": SJWEB_DIRECTORY, "argv": [
        sys.executable, "-u", "-m", "sie.sanctions", "--db", str(db_path)]}


def documents_step(archive: Path) -> dict:
    """The rules, quota lists and calendars of the FIS (sie.documents): the new versions into the archive of documents."""
    from . import documents
    return {"label": "FIS documents", "cwd": SJWEB_DIRECTORY, "argv": [
        sys.executable, "-u", "-m", "sie.documents", "--folder", str(documents.directory(archive))]}


def counts(db_path: Path) -> dict:
    connection = sqlite3.connect(f"file:{db_path.as_posix()}?mode=ro", uri=True)
    try:
        result = {"competitions": connection.execute("SELECT COUNT(*) FROM competition").fetchone()[0],
                  "jumps": connection.execute("SELECT COUNT(*) FROM jump").fetchone()[0]}
        try:
            result["homologations"], result["matched"], result["profiles"] = connection.execute(
                "SELECT COUNT(*), COUNT(hill_id), SUM(pdf_values > 0) FROM homologation").fetchone()
        except sqlite3.Error:   # no table yet
            result["homologations"] = result["matched"] = result["profiles"] = 0
        return result
    finally:
        connection.close()


def missing_jumpers(db_path: Path, limit: int = 200) -> list[dict]:
    """Jumpers with jumps but without an entry in the list (table jumper)."""
    connection = sqlite3.connect(f"file:{db_path.as_posix()}?mode=ro", uri=True)
    try:
        rows = connection.execute(
            "SELECT j.fis_code, MAX(j.name_pdf), MAX(j.nsa), COUNT(*), MAX(c.date) "
            "FROM jump j JOIN round r ON r.round_id = j.round_id "
            "JOIN competition c ON c.comp_id = r.comp_id "
            "LEFT JOIN jumper p ON p.fis_code = j.fis_code "
            "WHERE p.fis_code IS NULL GROUP BY j.fis_code ORDER BY MAX(c.date) DESC LIMIT ?", (limit,))
        return [{"fis_code": code, "name": name, "nsa": nsa, "jumps": jumps, "last": last}
                for code, name, nsa, jumps, last in rows]
    finally:
        connection.close()


class RunLock:
    """One update at a time per database: a lock file next to it, held while
    a job runs (the page and the nightly timer are separate processes)."""

    def __init__(self, db_path: Path, name: str = "update.lock"):
        self.path = Path(db_path).with_name(name)
        self.handle = None

    def acquire(self) -> bool:
        self.handle = open(self.path, "a+")
        try:
            if os.name == "nt":
                import msvcrt
                msvcrt.locking(self.handle.fileno(), msvcrt.LK_NBLCK, 1)
            else:
                import fcntl
                fcntl.flock(self.handle, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except OSError:
            self.handle.close()
            self.handle = None
            return False
        return True

    def release(self) -> None:
        if self.handle is None:
            return
        try:
            if os.name == "nt":
                import msvcrt
                self.handle.seek(0)
                msvcrt.locking(self.handle.fileno(), msvcrt.LK_UNLCK, 1)
            else:
                import fcntl
                fcntl.flock(self.handle, fcntl.LOCK_UN)
        finally:
            self.handle.close()
            self.handle = None


def event_today(db_path: Path, today: date | None = None) -> bool:
    """An event today in the FIS calendar or its programs (also a day with training only)."""
    day = (today or date.today()).isoformat()
    try:
        connection = sqlite3.connect(f"file:{Path(db_path).as_posix()}?mode=ro", uri=True)
        try:
            return any(connection.execute(f"SELECT 1 FROM {table} WHERE date = ? LIMIT 1", (day,)).fetchone()
                       for table in ("calendar", "event_program"))
        finally:
            connection.close()
    except sqlite3.Error:   # not known: better look
        return True


def nightly_kind(today: date | None = None) -> str:
    """The timer: Update season on Fridays, else Update week."""
    return "season" if (today or date.today()).weekday() == 4 else "short"


class UpdateJob:
    """One run of the chain; the page polls status()."""

    def __init__(self, db_path: Path, archive: Path, user: str | None = None, season: int | None = None,
                 kind: str = "season", after=None, only_new: bool = False):
        """only_new (the hourly timer): stops after the PDFs when none is new, and such a run is not kept in the history.
        after(force): the web server computes the stored pages in the background after the run (sie.precompute);
        without it (terminal, timer) the run does it as its last step."""
        self.after = after
        self.only_new = only_new
        self.db_path = Path(db_path)
        self.archive = Path(archive)
        self.user = user
        kind = "season" if kind == "db" else kind   # «Update DB» of older pages
        self.kind = kind if kind in KINDS else "season"
        self.season = season or current_season()
        self.started = datetime.now().replace(microsecond=0).isoformat()
        self.window = (short_window(self.db_path) if self.kind == "short"
                       else (date.today(), date.today()) if self.kind == "today" else None)
        self.late = late_items(self.db_path) if self.kind == "short" and self.window else []
        self.warnings: list[str] = []
        if self.kind == "short" and not self.window:
            self.kind = "season"   # no last update (or a new season): the whole season
        self.steps = [dict(step, state="waiting", seconds=None)
                      for step in steps(self.db_path, self.archive, self.season, self.kind, self.window,
                                        self.started, nightly=user == "nightly")]
        self.log: deque[str] = deque(maxlen=LOG_LINES)
        self.finished: str | None = None
        self.ok: bool | None = None
        self.summary = ""
        self.missing: list[dict] = []
        self.process: subprocess.Popen | None = None
        self.thread = threading.Thread(target=self.run, name="sie-update", daemon=True)

    @property
    def running(self) -> bool:
        return self.finished is None

    def run(self) -> None:
        from . import precompute
        env = dict(os.environ, SIE_DB=str(self.db_path), SIE_PDF_ARCHIVE=str(self.archive),
                   PYTHONUNBUFFERED="1", PYTHONIOENCODING="utf-8")
        new_pdfs: dict[str, list[str]] = {}
        begun = time.perf_counter()
        lock = RunLock(self.db_path)
        if not lock.acquire():
            self.ok = False
            self.summary = "Another update is running (the page or the nightly timer): try again later."
            self.log.append(self.summary)
            for step in self.steps:
                step["state"] = "skipped"
            self.finished = datetime.now().replace(microsecond=0).isoformat()
            if self.only_new:   # the other run brings the new PDFs
                self.ok = True
            else:
                save_run(self)
            return
        keep = True
        precompute.mark(self.db_path, True)
        try:
            before = counts(self.db_path)
            if self.late:
                self.log.append("Late documents (the window starts at the first): " + ", ".join(
                    f"{codex} {d[8:10]}.{d[5:7]}. {what}" for d, codex, what in self.late))
            for step in self.steps:
                step["state"] = "running"
                self.log.append(f"── {step['label']} ──")
                started = time.perf_counter()
                self.process = subprocess.Popen(
                    step["argv"], cwd=step["cwd"], env=env, stdout=subprocess.PIPE,
                    stderr=subprocess.STDOUT, text=True, encoding="utf-8", errors="replace")
                for line in self.process.stdout:
                    line = line.rstrip()
                    if line:
                        self.log.append(line)
                        warning = run_warning(step["label"], line)
                        if warning:
                            self.warnings.append(warning)
                        found = NEW_PDF.match(line) if step["label"].startswith("FIS PDFs") else None
                        if found:
                            new_pdfs.setdefault(found["folder"], []).append(found["pdf"])
                code = self.process.wait()
                step["seconds"] = round(time.perf_counter() - started)
                if code != 0:
                    step["state"] = "error"
                    self.ok = False
                    self.summary = f"{step['label']} stopped with an error (exit code {code})."
                    self.warnings.append(self.summary)
                    return
                step["state"] = "done"
                if (self.only_new and step is self.steps[0] and not new_pdfs
                        and not any(w.startswith("Newer FIS version") for w in self.warnings)):
                    keep = False
                    self.ok = True
                    self.summary = "No new PDFs."
                    for later in self.steps[1:]:
                        later["state"] = "skipped"
                    return
            after = counts(self.db_path)
            self.ok = True
            if self.kind == "homologation":
                self.summary = (f"{after['homologations']} homologations, {after['matched']} in the hill list, "
                                f"{after['profiles'] or 0} with the profile of the certificate.")
                return
            self.log.append("── Lists ──")
            from . import auto_lists, db
            connection = db.connect(self.db_path)
            try:
                found = auto_lists.run(connection, self.archive, self.log.append)
            finally:
                connection.close()
            # Update today without anything new: only what is missing
            self.force = self.kind != "today" or bool(new_pdfs) or before != after
            if self.after is None:
                precompute.run(self.db_path, self.log.append, self.force)
            self.missing = missing_jumpers(self.db_path)
            what = (f"{self.window[0]:%d.%m.} – {self.window[1]:%d.%m.%Y}" if self.window
                    else f"Season {self.season}")
            self.summary = (f"{what}: {after['competitions'] - before['competitions']:+d} competitions, "
                            f"{after['jumps'] - before['jumps']:+d} jumps.")
            if not found["skipped"]:
                self.summary += (f" Lists: {len(found['jumpers']):+d} jumpers, {len(found['hills']):+d} hills; "
                                 f"{found['todo']} open in ☰ › Lists › ToDo.")
                self.log.append(f"{len(found['jumpers'])} new jumpers, {len(found['hills'])} new hills, "
                                f"{found['todo']} open ToDo items")
            ending = new_pdf_lines(new_pdfs, time.perf_counter() - begun)
            for line in ending:
                self.log.append(line)
            self.summary += f" {ending[-1]}."
            # late documents that did not come with this run either
            now_late = {(codex, what) for _d, codex, what in late_items(self.db_path)}
            still = [f"{codex} {what}" for _d, codex, what in self.late if (codex, what) in now_late]
            if still:
                self.warnings.append("Still missing at the FIS: " + ", ".join(still))
            if self.window:   # what came in: complete? (and the database file sound)
                self.warnings += window_check(self.db_path, *self.window)
            self.new_pdfs = sum(len(pdfs) for pdfs in new_pdfs.values())
            if self.warnings:
                self.summary += f" ⚠ {len(self.warnings)} warning{'' if len(self.warnings) == 1 else 's'}."
                self.log.append("── Warnings ──")
                for warning in self.warnings:
                    self.log.append(warning)
        except Exception as error:   # shown in the popup instead of a silent thread death
            self.ok = False
            self.summary = f"Error: {error}"
            self.log.append(repr(error))
        finally:
            precompute.mark(self.db_path, False)
            lock.release()
            self.process = None
            self.finished = datetime.now().replace(microsecond=0).isoformat()
            self.seconds = round(time.perf_counter() - begun)
            if keep:
                save_run(self)
            if self.after:
                self.after(getattr(self, "force", False))

    def status(self, since: int = 0) -> dict:
        lines = list(self.log)
        return {
            "running": self.running, "ok": self.ok, "user": self.user, "season": self.season,
            "kind": self.kind, "title": KINDS[self.kind],
            "window": [d.isoformat() for d in self.window] if self.window else None,
            "started": self.started, "finished": self.finished, "summary": self.summary,
            "steps": [{"label": s["label"], "state": s["state"], "seconds": s["seconds"]} for s in self.steps],
            "log": lines[-60:], "missing": self.missing, "warnings": self.warnings,
            "late": [{"date": d, "codex": codex, "what": what} for d, codex, what in self.late],
        }


# Warnings from the output of a step (kept with the run).
WORKBOOK_ERROR = re.compile(r"^\[\d+/\d+\] (?P<folder>.+?)(?: -> .+?)?: Fehler ?(?P<message>.*)$")
DOUBLE_PDF = re.compile(r"^  \d{4}-\d{2}-\d{2} .+?: \S.* \(\d+\)\.pdf$", re.IGNORECASE)


def run_warning(label: str, line: str) -> str | None:
    if label.startswith("FIS PDFs"):
        if DOUBLE_PDF.match(line):
            return f"PDF saved a second time: {line.strip()}"
        if line.startswith("  replaced older version: "):
            return f"Newer FIS version: {line.strip().removeprefix('replaced older version: ')}"
    if label == "Workbooks":
        failed = WORKBOOK_ERROR.match(line)
        if failed:
            return f"Workbook failed: {failed['folder']}: {failed['message']}"
    if label == "FIS cards" and line.startswith("FIS cards: not read"):
        return line.strip()
    if label == "FIS documents" and line.startswith(("FIS documents: not read", "FIS documents: new version")):
        return line.strip()   # a new edition of rules or a quota list: worth a look (periods, CLAUDE.md)
    return None


RUNS_KEPT = 300
RUN_TABLE = """CREATE TABLE IF NOT EXISTS update_run (
    started TEXT PRIMARY KEY, finished TEXT, kind TEXT, user TEXT, window_start TEXT, window_end TEXT,
    ok INTEGER, seconds INTEGER, new_pdfs INTEGER, summary TEXT, steps TEXT, warnings TEXT, late TEXT)"""


def save_run(job: "UpdateJob") -> None:
    """The run into the table update_run (the last 300 kept); an error here never stops an update."""
    try:
        connection = sqlite3.connect(job.db_path, timeout=30)
        try:
            connection.execute(RUN_TABLE)
            connection.execute(
                "INSERT OR REPLACE INTO update_run VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)",
                (job.started, job.finished, job.kind, job.user,
                 job.window[0].isoformat() if job.window else None, job.window[1].isoformat() if job.window else None,
                 None if job.ok is None else int(job.ok), getattr(job, "seconds", None), getattr(job, "new_pdfs", None),
                 job.summary, json.dumps([{"label": s["label"], "state": s["state"], "seconds": s["seconds"]}
                                          for s in job.steps]),
                 json.dumps(job.warnings), json.dumps([list(item) for item in job.late])))
            connection.execute("DELETE FROM update_run WHERE started NOT IN "
                               "(SELECT started FROM update_run ORDER BY started DESC LIMIT ?)", (RUNS_KEPT,))
            connection.commit()
        finally:
            connection.close()
    except sqlite3.Error as error:
        job.log.append(f"Run not stored: {error!r}")


def recent_runs(db_path: Path, limit: int = 30) -> list[dict]:
    """The last runs, newest first (☰ › Update history)."""
    try:
        connection = sqlite3.connect(f"file:{Path(db_path).as_posix()}?mode=ro", uri=True)
        try:
            rows = connection.execute("SELECT * FROM update_run ORDER BY started DESC LIMIT ?", (limit,)).fetchall()
            names = [d[0] for d in connection.execute("SELECT * FROM update_run LIMIT 0").description]
        finally:
            connection.close()
    except sqlite3.Error:   # no run stored yet
        return []
    runs = []
    for row in rows:
        run = dict(zip(names, row))
        for key in ("steps", "warnings", "late"):
            run[key] = json.loads(run[key] or "[]")
        run["ok"] = None if run["ok"] is None else bool(run["ok"])
        runs.append(run)
    return runs


class Updater:
    """At most one job at a time per server."""

    def __init__(self, db_path: Path, archive: Path, after=None):
        self.after = after   # UpdateJob
        self.db_path = Path(db_path)
        self.archive = Path(archive)
        self.job: UpdateJob | None = None
        self.lock = threading.Lock()

    def start(self, user: str | None, kind: str = "short") -> tuple[bool, UpdateJob]:
        with self.lock:
            if self.job and self.job.running:
                return False, self.job
            self.job = UpdateJob(self.db_path, self.archive, user, kind=kind, after=self.after)
            self.job.thread.start()
            return True, self.job

    def status(self) -> dict | None:
        return self.job.status() if self.job else None


def main(argv: list[str] | None = None) -> int:
    import argparse
    parser = argparse.ArgumentParser(description="SIE: FIS -> archive -> workbooks -> database")
    parser.add_argument("--short", "--week", dest="short", action="store_true",
                        help="Update week (time window; kind 'short', called «Update short» until 17.12.2026) instead of the season")
    parser.add_argument("--today", action="store_true", help="Update today: only the competitions of today (fast)")
    parser.add_argument("--nightly", action="store_true",
                        help="the timer: Update season on Fridays, else Update week")
    parser.add_argument("--hourly", action="store_true",
                        help="the timer on Friday to Sunday, 16 to 21 h: Update today when there is an event and new PDFs")
    args = parser.parse_args(argv)
    if hasattr(sys.stdout, "reconfigure"):   # Windows console into a file: cp1252 cannot write «──»
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    if args.hourly and not event_today(find_db_path()):
        print("No event today.")
        return 0
    kind = nightly_kind() if args.nightly else "today" if args.today or args.hourly else "short" if args.short else "season"
    job = UpdateJob(find_db_path(), pdf_archive_directory(), user="nightly" if args.nightly else "hourly" if args.hourly else None,
                    kind=kind, only_new=args.hourly)
    print(f"{KINDS[job.kind]} ({datetime.now():%a %d.%m.%Y %H:%M})", flush=True)
    if job.window:
        print(f"{KINDS[job.kind]}: {job.window[0]} – {job.window[1]}")
    job.log = _Printer()
    job.run()
    print(job.summary)
    for jumper in job.missing:
        print(f"  missing in the list: {jumper['nsa']} {jumper['name']} ({jumper['fis_code']}), {jumper['jumps']} jumps")
    return 0 if job.ok else 1


class _Printer(deque):
    def append(self, line):
        print(line, flush=True)


if __name__ == "__main__":
    raise SystemExit(main())
