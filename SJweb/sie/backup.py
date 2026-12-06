"""Consistent copies of the SIE database (SQLite backup API, also while the page runs).

    py -m sie.backup --dest /mnt/storage/sie/backups                    # daily (timer)
    py -m sie.backup --dest /mnt/storage/sie/backups --label before-a1b2c3d   # before a deploy

Each copy is checked (PRAGMA integrity_check) before it gets its final name
``sie-<label>-<YYYY-MM-DD-HHMM>.db``. ``--keep N`` removes the oldest copies of
the same label beyond N (the default label ``daily`` keeps 14); copies of other
labels (before a deploy) are never removed here.

On sieberlab the database is on the root SSD (not mirrored), the copies on the
RAID /mnt/storage: a lost SSD keeps the data of the last copy. Same server,
same building: not an off-site backup.
"""

from __future__ import annotations

import argparse
import re
import sqlite3
import sys
from datetime import datetime
from pathlib import Path

from .paths import find_db_path

LABEL = re.compile(r"^[A-Za-z0-9._-]+$")


def backup(database: Path, destination: Path, label: str = "daily", keep: int | None = None,
           now: datetime | None = None) -> Path:
    """Copy ``database`` into ``destination``; returns the new file."""
    if not LABEL.match(label):
        raise ValueError(f"label {label!r}: letters, digits, . _ - only")
    if not Path(database).is_file():
        raise FileNotFoundError(database)
    destination = Path(destination)
    destination.mkdir(parents=True, exist_ok=True)
    stamp = (now or datetime.now()).strftime("%Y-%m-%d-%H%M")
    target = destination / f"sie-{label}-{stamp}.db"
    partial = target.with_suffix(".db.partial")
    partial.unlink(missing_ok=True)
    source = sqlite3.connect(f"file:{Path(database).as_posix()}?mode=ro", uri=True)
    try:
        copy = sqlite3.connect(partial)
        try:
            source.backup(copy)
            check = copy.execute("PRAGMA integrity_check").fetchone()[0]
        finally:
            copy.close()
    finally:
        source.close()
    if check != "ok":
        partial.unlink(missing_ok=True)
        raise RuntimeError(f"the copy is damaged: {check}")
    partial.replace(target)
    target.chmod(0o600)
    if keep is not None:
        prune(destination, label, keep)
    return target


def prune(destination: Path, label: str, keep: int) -> list[Path]:
    """Remove the oldest copies of one label beyond ``keep``; returns them."""
    copies = sorted(Path(destination).glob(f"sie-{label}-????-??-??-????.db"))
    old = copies[:-keep] if keep > 0 else copies
    for path in old:
        path.unlink()
    return old


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Consistent copy of the SIE database")
    parser.add_argument("--db", type=Path, help=f"database (default: {find_db_path()})")
    parser.add_argument("--dest", type=Path, required=True, help="folder of the copies")
    parser.add_argument("--label", default="daily", help="name part of the copy (default: daily)")
    parser.add_argument("--keep", type=int, help="keep this many copies of the label (default: 14 for daily)")
    args = parser.parse_args(argv)
    keep = args.keep if args.keep is not None else (14 if args.label == "daily" else None)
    try:
        target = backup(args.db or find_db_path(), args.dest, args.label, keep)
    except (OSError, sqlite3.Error, RuntimeError, ValueError) as error:
        print(f"Backup failed: {error}", file=sys.stderr)
        return 1
    print(target)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
