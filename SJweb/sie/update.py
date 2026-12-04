"""«Update short» and «Update season»: the chain from FIS to the page, as a
background job (one at a time, started on the page).

«Update season» (kind 'season') checks the whole current FIS season:

1. Calendar    raceid_crawler/fis_raceid_crawler.py  -> table calendar
               (only when the DB keeps the lists, see sj_paths.lists_in_database)
2. FIS PDFs    pdf_archive/fis_pdf_archive.py        -> new PDFs in the archive
3. Workbooks   pdf_archive/archive_xlsx.py           -> pdf2xlsx xlsx per event folder
4. Import      python -m sie.importer --archive      -> jumps into the DB

«Update short» (kind 'short') only the events with a competition from the
last update less 7 days up to today plus 3 days (and events new in the FIS
calendar): no calendar step, the PDFs of these events, the workbooks that
changed, and only these are imported. Corrections older than the window
and changes of the calendar come with «Update season».

Each step runs as its own Python process; its output is kept for the
progress popup. Afterwards the jumpers without an entry in the list are
listed (to add them under ☰ › Lists › Jumpers).

    py -m sie.update          # Update season in the terminal
    py -m sie.update --short  # Update short

«Update homologations» (kind 'homologation') runs sie.homologation the same
way: the FIS homologations and their certificates into the table homologation.
"""

from __future__ import annotations

import os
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


KINDS = {"short": "Update short", "season": "Update season", "homologation": "Update homologations"}
SHORT_BEFORE = timedelta(days=7)   # Update short: from the last update less 7 days …
SHORT_AFTER = timedelta(days=3)    # … to today plus 3 days


def short_window(db_path: Path, today: date | None = None) -> tuple[date, date] | None:
    """The time window of Update short; None without a last update (then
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
    start = datetime.fromisoformat(row[0]).date() - SHORT_BEFORE
    if current_season(start) != current_season(today):
        return None
    return start, today + SHORT_AFTER


def steps(db_path: Path, archive: Path, season: int, kind: str = "season", window=None,
          since: str | None = None) -> list[dict]:
    py = sys.executable
    if kind == "homologation":
        return [{"label": "Homologations", "cwd": SJWEB_DIRECTORY, "argv": [
            py, "-u", "-m", "sie.homologation", "--db", str(db_path)]}]
    sjpdf = SJPDF_DIRECTORY
    if kind == "short" and window:
        start, end = window
        return [
            {"label": f"FIS PDFs {start:%d.%m.} – {end:%d.%m.}", "cwd": sjpdf, "argv": [
                py, "-u", str(sjpdf / "pdf_archive" / "fis_pdf_archive.py"),
                "--from", str(season), "--to", str(season), "--output", str(archive),
                "--start", start.isoformat(), "--end", end.isoformat(), "--db", str(db_path)]},
            {"label": "Workbooks", "cwd": sjpdf, "argv": [
                py, "-u", str(sjpdf / "pdf_archive" / "archive_xlsx.py"),
                "--season", str(season), "--archive", str(archive)]},
            {"label": "Import", "cwd": SJWEB_DIRECTORY, "argv": [
                py, "-u", "-m", "sie.importer", "--db", str(db_path), "--archive", str(archive),
                "--skip-listen", "--changed-since", since]},
        ]
    result = []
    if lists_in_database(db_path):
        result.append({"label": "Calendar", "cwd": sjpdf, "argv": [
            py, "-u", str(sjpdf / "raceid_crawler" / "fis_raceid_crawler.py"),
            "--season", str(season), "--output", str(db_path)]})
    result += [
        {"label": "FIS PDFs", "cwd": sjpdf, "argv": [
            py, "-u", str(sjpdf / "pdf_archive" / "fis_pdf_archive.py"),
            "--from", str(season), "--to", str(season), "--output", str(archive)]},
        {"label": "Workbooks", "cwd": sjpdf, "argv": [
            py, "-u", str(sjpdf / "pdf_archive" / "archive_xlsx.py"),
            "--season", str(season), "--archive", str(archive)]},
        {"label": "Import", "cwd": SJWEB_DIRECTORY, "argv": [
            py, "-u", "-m", "sie.importer", "--db", str(db_path), "--archive", str(archive)]},
    ]
    return result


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


class UpdateJob:
    """One run of the chain; the page polls status()."""

    def __init__(self, db_path: Path, archive: Path, user: str | None = None, season: int | None = None,
                 kind: str = "season"):
        self.db_path = Path(db_path)
        self.archive = Path(archive)
        self.user = user
        kind = "season" if kind == "db" else kind   # «Update DB» of older pages
        self.kind = kind if kind in KINDS else "season"
        self.season = season or current_season()
        self.started = datetime.now().replace(microsecond=0).isoformat()
        self.window = short_window(self.db_path) if self.kind == "short" else None
        if self.kind == "short" and not self.window:
            self.kind = "season"   # no last update (or a new season): the whole season
        self.steps = [dict(step, state="waiting", seconds=None)
                      for step in steps(self.db_path, self.archive, self.season, self.kind, self.window,
                                        self.started)]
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
        env = dict(os.environ, SIE_DB=str(self.db_path), SIE_PDF_ARCHIVE=str(self.archive),
                   PYTHONUNBUFFERED="1", PYTHONIOENCODING="utf-8")
        try:
            before = counts(self.db_path)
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
                code = self.process.wait()
                step["seconds"] = round(time.perf_counter() - started)
                if code != 0:
                    step["state"] = "error"
                    self.ok = False
                    self.summary = f"{step['label']} stopped with an error (exit code {code})."
                    return
                step["state"] = "done"
            after = counts(self.db_path)
            self.ok = True
            if self.kind == "homologation":
                self.summary = (f"{after['homologations']} homologations, {after['matched']} in the hill list, "
                                f"{after['profiles'] or 0} with the profile of the certificate.")
                return
            self.missing = missing_jumpers(self.db_path)
            what = (f"{self.window[0]:%d.%m.} – {self.window[1]:%d.%m.%Y}" if self.window
                    else f"Season {self.season}")
            self.summary = (f"{what}: {after['competitions'] - before['competitions']:+d} competitions, "
                            f"{after['jumps'] - before['jumps']:+d} jumps.")
        except Exception as error:   # shown in the popup instead of a silent thread death
            self.ok = False
            self.summary = f"Error: {error}"
            self.log.append(repr(error))
        finally:
            self.process = None
            self.finished = datetime.now().replace(microsecond=0).isoformat()

    def status(self, since: int = 0) -> dict:
        lines = list(self.log)
        return {
            "running": self.running, "ok": self.ok, "user": self.user, "season": self.season,
            "kind": self.kind, "title": KINDS[self.kind],
            "window": [d.isoformat() for d in self.window] if self.window else None,
            "started": self.started, "finished": self.finished, "summary": self.summary,
            "steps": [{"label": s["label"], "state": s["state"], "seconds": s["seconds"]} for s in self.steps],
            "log": lines[-60:], "missing": self.missing,
        }


class Updater:
    """At most one job at a time per server."""

    def __init__(self, db_path: Path, archive: Path):
        self.db_path = Path(db_path)
        self.archive = Path(archive)
        self.job: UpdateJob | None = None
        self.lock = threading.Lock()

    def start(self, user: str | None, kind: str = "short") -> tuple[bool, UpdateJob]:
        with self.lock:
            if self.job and self.job.running:
                return False, self.job
            self.job = UpdateJob(self.db_path, self.archive, user, kind=kind)
            self.job.thread.start()
            return True, self.job

    def status(self) -> dict | None:
        return self.job.status() if self.job else None


def main(argv: list[str] | None = None) -> int:
    import argparse
    parser = argparse.ArgumentParser(description="SIE: FIS -> archive -> workbooks -> database")
    parser.add_argument("--short", action="store_true", help="Update short (time window) instead of the season")
    args = parser.parse_args(argv)
    job = UpdateJob(find_db_path(), pdf_archive_directory(), kind="short" if args.short else "season")
    if job.window:
        print(f"Update short: {job.window[0]} – {job.window[1]}")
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
