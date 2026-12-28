"""Copy the SIE database of the server (sieberlab) to this PC.

    py -m sie.server_db            # or double-click get-server-db.bat

The server keeps the real data (Update week or season, ☰ › Lists); the PC is for
developing and testing. This takes a consistent copy on the server (SQLite
backup, also while the page runs), downloads it, keeps the local DB as
``backups\\sie vor Server-Kopie <time>.db`` next to it and puts the copy in
its place with the SQLite backup API (also while the local page runs; ☰ › Get server DB).

Server: ``SIE_SERVER`` (default marius@192.168.1.22), its DB
``SIE_SERVER_DB`` (default /srv/sieberlab/services/sie/data/sie.db).
Needs the SSH key of this PC on the server (no password prompt).
"""

from __future__ import annotations

import os
import sqlite3
import subprocess
import sys
import tempfile
from datetime import datetime
from pathlib import Path

from .paths import find_db_path

SERVER = os.environ.get("SIE_SERVER", "marius@192.168.1.22")
SERVER_DB = os.environ.get("SIE_SERVER_DB", "/srv/sieberlab/services/sie/data/sie.db")
SERVER_PYTHON = "/srv/sieberlab/.venvs/sie/bin/python"
REMOTE_COPY = "/tmp/sie-copy-for-pc.db"


def run(argv: list[str]) -> None:
    result = subprocess.run(argv, capture_output=True, text=True)
    if result.returncode != 0:
        raise RuntimeError(f"{' '.join(argv[:2])} …: {(result.stderr or result.stdout).strip()}")


def summary(path: Path) -> str:
    connection = sqlite3.connect(f"file:{path.as_posix()}?mode=ro", uri=True)
    try:
        def get(sql):
            row = connection.execute(sql).fetchone()
            return row[0] if row else None
        competitions = get("SELECT COUNT(*) FROM competition")
        jumps = get("SELECT COUNT(*) FROM jump")
        jumpers = get("SELECT COUNT(*) FROM jumper")
        last = get("SELECT value FROM meta WHERE key = 'last_update'")
        return f"{competitions} competitions, {jumps} jumps, {jumpers} jumpers, last update {last}"
    finally:
        connection.close()


def fetch(local: Path) -> Path | None:
    """Replace ``local`` by a copy of the server DB; returns the backup of the old one."""
    snapshot = (f"import sqlite3; s = sqlite3.connect('file:{SERVER_DB}?mode=ro', uri=True); "
                f"d = sqlite3.connect('{REMOTE_COPY}'); s.backup(d); d.close(); s.close()")
    print(f"Server {SERVER}: copy of {SERVER_DB} …")
    run(["ssh", "-o", "BatchMode=yes", SERVER, f"rm -f {REMOTE_COPY} && {SERVER_PYTHON} -c \"{snapshot}\""])
    with tempfile.TemporaryDirectory() as directory:
        download = Path(directory) / "sie.db"
        print("Download …")
        try:
            run(["scp", "-q", "-o", "BatchMode=yes", f"{SERVER}:{REMOTE_COPY}", str(download)])
        finally:
            subprocess.run(["ssh", "-o", "BatchMode=yes", SERVER, f"rm -f {REMOTE_COPY}"], capture_output=True)
        connection = sqlite3.connect(download)
        try:
            check = connection.execute("PRAGMA integrity_check").fetchone()[0]
        finally:
            connection.close()  # Windows cannot delete the temp folder while the file is open
        if check != "ok":
            raise RuntimeError(f"the downloaded copy is damaged: {check}")
        backup = None
        if local.exists():
            backups = local.parent / "backups"
            backups.mkdir(exist_ok=True)
            backup = backups / f"sie vor Server-Kopie {datetime.now():%Y-%m-%d %H%M}.db"
            copy_db(local, backup)
            from . import page_store
            page_store.clear(local)   # the stored pages of the old database
            if keep_newer_cards(local, download):
                print("The FIS cards list of this PC is newer than the one of the copy: kept")
        local.parent.mkdir(parents=True, exist_ok=True)
        copy_db(download, local)
    return backup


def keep_newer_cards(local: Path, copy: Path) -> bool:
    """The FIS cards list goes to the PC first, to the server a moment later (sie.cards_watch): a copy taken in between
    has the older one. The newer list of ``local`` (by its export time) into ``copy``."""
    from .sanctions import STAMP_KEY
    ours, theirs = sqlite3.connect(local), sqlite3.connect(copy)
    try:
        stamp = lambda c: (c.execute("SELECT value FROM meta WHERE key = ?", (STAMP_KEY,)).fetchone() or ("",))[0]
        newer = stamp(ours)
        if not newer or newer <= stamp(theirs):
            return False
        cursor = ours.execute("SELECT * FROM fis_sanction WHERE season = (SELECT MAX(season) FROM fis_sanction)")
        names, rows = [d[0] for d in cursor.description], cursor.fetchall()
        if not rows:
            return False
        with theirs:
            theirs.execute("DELETE FROM fis_sanction WHERE season = ?", (rows[0][names.index("season")],))
            theirs.executemany(f"INSERT INTO fis_sanction ({', '.join(names)}) VALUES ({', '.join('?' * len(names))})", rows)
            theirs.execute("INSERT OR REPLACE INTO meta(key, value) VALUES (?, ?)", (STAMP_KEY, newer))
        return True
    except sqlite3.Error:   # an older database without the table
        return False
    finally:
        ours.close()
        theirs.close()


def copy_db(source: Path, target: Path) -> None:
    """A consistent copy with the SQLite backup API: the target may be open (the local page)."""
    src, dst = sqlite3.connect(source), sqlite3.connect(target, timeout=30)
    try:
        src.backup(dst)
        try:   # the pages forget their caches (the copy fires no trigger)
            dst.execute("UPDATE data_generation SET n = n + 1000003 WHERE id = 1")
            dst.commit()
        except sqlite3.Error:
            pass
    finally:
        dst.close()
        src.close()


def is_server() -> bool:
    """Running on the server itself (its DB is here): no copy onto itself."""
    return Path(SERVER_DB).exists()


def main() -> int:
    local = find_db_path()
    try:
        backup = fetch(local)
    except (RuntimeError, OSError, sqlite3.Error) as error:
        print(f"Error: {error}")
        return 1
    if backup:
        print(f"Old local DB kept: {backup}")
    print(f"{local} = server copy: {summary(local)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
