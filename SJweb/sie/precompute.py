"""Everything the pages would compute while somebody waits, computed ahead and stored:

    py -m sie.precompute           # what is missing or outdated (the page starts it: at its start, after an update)
    py -m sie.precompute --force   # also SJP52 and the rankings of the jumpers, whatever their state

    tournament.precompute    the SJELO lists of every Monday and period (elo_list)
    jumper_info.precompute   the weekly lists, SJP52, field strengths (precomputed), Jumper › Overview (jumper_form)
    page_store.refresh       the jumper pages and the last SJELO lists (sie-pages.db)

The nightly update (and Update week, Update season) runs it with force; Update today leaves SJP52 to the night. One at a time per database (lock file precompute.lock).
"""

from __future__ import annotations

import os
import subprocess
import sys
import threading
import time
from pathlib import Path


def run(db_path: Path, log=print, force: bool = False) -> None:
    from . import api, db, golf, jumper_info, page_store, tournament
    connection = db.connect(db_path)
    try:
        # SJP52 (and the rankings of the jumpers) only in the night (force) or when nothing usable is stored;
        # after an update during the day the SJELO lists alone
        works = [("SJELO over time", tournament.precompute), ("Jumper form", jumper_info.precompute)]
        if not force and golf.stored_usable(connection):
            works = [] if golf.stored_fresh(connection) else works[:1]
        if works:
            for title, work in works:
                log(f"── {title} ──")
                try:
                    work(connection, log)
                except Exception as error:   # not worth stopping the update
                    log(f"{title} not stored: {error!r}")
    finally:
        connection.close()
    log("── Pages ──")
    reader = api.open_readonly(db_path)
    try:
        page_store.refresh(reader, db_path, log)
    except Exception as error:
        log(f"Pages not stored: {error!r}")
    finally:
        reader.close()


class Refresher:
    """The web server: sie.precompute in its own process with low priority (the pages stay fast), one at a time;
    asked for again while it runs: once more afterwards. Off until enabled (the tests start nothing)."""

    def __init__(self, db_path: Path):
        self.db_path = Path(db_path)
        self.enabled = False
        self.running = False
        self.again: bool | None = None   # force of the next run
        self.lock = threading.Lock()

    def start(self, force: bool = False) -> None:
        with self.lock:
            if not self.enabled:
                return
            if self.running:
                self.again = bool(self.again) or force
                return
            self.running = True
        threading.Thread(target=self._work, args=(force,), name="sie-precompute", daemon=True).start()

    def _work(self, force: bool) -> None:
        while True:
            try:
                subprocess.run([sys.executable, "-m", "sie.precompute", *(["--force"] if force else [])],
                               cwd=Path(__file__).resolve().parents[1],
                               env=dict(os.environ, SIE_DB=str(self.db_path), PYTHONIOENCODING="utf-8"),
                               stdout=subprocess.DEVNULL,
                               creationflags=subprocess.BELOW_NORMAL_PRIORITY_CLASS if os.name == "nt" else 0)
            except OSError as error:
                print(f"sie.precompute not started: {error}")
            with self.lock:
                if self.again is None:
                    self.running = False
                    return
                force, self.again = self.again, None


def main(argv: list[str] | None = None) -> int:
    from .paths import find_db_path
    from .update import RunLock
    argv = sys.argv[1:] if argv is None else argv
    if hasattr(sys.stdout, "reconfigure"):   # Windows console: cp1252 cannot write «──»
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    if hasattr(os, "nice"):
        os.nice(10)
    lock = RunLock(find_db_path(), "precompute.lock")
    if not lock.acquire():
        print("Already running.")
        return 0
    try:
        run(find_db_path(), lambda line: print(line, flush=True), "--force" in argv)
    finally:
        lock.release()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
