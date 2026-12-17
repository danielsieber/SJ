"""Yellow and red cards of the FIS: the sanctions list of the season (xlsx, made on
every call), into the table fis_sanction. The update fetches it again each time; the
cards of earlier seasons were deleted by the FIS (from 2026/27 a card is valid for
12 months), the list holds the current season only.

    py -m sie.sanctions --db C:\\SJdata\\sie.db            # fetch and save
    py -m sie.sanctions --db … --file sanctions.xlsx       # from a saved file
"""

from __future__ import annotations

import argparse
import io
import re
import sqlite3
import sys
import urllib.request
from datetime import datetime
from pathlib import Path

import openpyxl

from . import db, paths

URL = "https://www.fis-ski.com/DB/v2/download/sanctions/jp"
HEADERS = {"User-Agent": "Mozilla/5.0 (SIE ski jumping statistics)"}
# column of the list -> column of the table
COLUMNS = {"Fiscode": "fis_code", "Gender": "gender", "Nationcode": "nsa", "Violations": "violation",
           "Violation_remarks": "remark", "Race_date": "race_date", "Category": "category", "Place": "place",
           "Race": "race", "Card": "card", "Card_status": "card_status", "Valid_from": "valid_from",
           "Valid_until": "valid_until", "Superseded_by": "superseded_by", "Red_card_number": "red_number",
           "Suspension_level": "suspension_level", "Suspension_competitions": "suspension_count",
           "Suspension_from": "suspension_from", "Suspension_until": "suspension_until",
           "Start_authorized_from": "start_from", "Suspension_status": "suspension_status",
           "Suspended_competitions": "suspended", "NSA_quota_reduction": "quota_cut",
           "NSA_quota_events": "quota_events"}
DATES = ("race_date", "valid_from", "valid_until", "suspension_from", "suspension_until", "start_from")
SANCTIONS = {"Disqualification (DSQ)": "DSQ", "Not permitted to start (NPS)": "NPS"}


def iso(value) -> str | None:
    """'23.10.2026' (or a date) -> '2026-10-23'."""
    if value is None or value == "":
        return None
    if isinstance(value, datetime):
        return value.date().isoformat()
    found = re.match(r"(\d{2})\.(\d{2})\.(\d{4})", str(value))
    return f"{found.group(3)}-{found.group(2)}-{found.group(1)}" if found else str(value)


def read(data: bytes) -> tuple[int, list[dict]]:
    """The season ('Sanctions 2027 Ski Jumping' -> 2027) and the rows of the list."""
    sheet = openpyxl.load_workbook(io.BytesIO(data), read_only=True, data_only=True).active
    rows = list(sheet.iter_rows(values_only=True))
    title = next((str(c) for c in rows[0] if c), "") if rows else ""
    found = re.search(r"(\d{4})", title)
    if not found:
        raise ValueError(f"no season in the title {title!r}")
    season = int(found.group(1))
    head_index = next(i for i, r in enumerate(rows) if r and "Fiscode" in r)
    head = [str(c) if c is not None else "" for c in rows[head_index]]
    out = []
    for values in rows[head_index + 1:]:
        row = dict(zip(head, values))
        if not row.get("Fiscode") or str(row.get("Function") or "Athlete") != "Athlete":
            continue
        item = {column: row.get(name) for name, column in COLUMNS.items()}
        for column in DATES:
            item[column] = iso(item[column])
        for column in ("fis_code", "red_number", "suspension_count", "quota_cut"):
            item[column] = int(item[column]) if item[column] not in (None, "") else None
        for column, value in item.items():
            if isinstance(value, str):
                item[column] = value.replace("\u2013", "–").strip() or None
        item["name"] = f"{row.get('Lastname') or ''} {row.get('Firstname') or ''}".strip()
        item["sanction"] = SANCTIONS.get(str(row.get("Sanctions") or ""), row.get("Sanctions"))
        codex = str(row.get("Codex") or "").strip()
        item["codex"] = f"{season}JP{codex.zfill(4)}" if codex.isdigit() else codex
        item["season"] = season
        out.append(item)
    return season, out


def save(connection: sqlite3.Connection, season: int, rows: list[dict]) -> int:
    """Replace the cards of the season (the list is always complete)."""
    columns = ["season", "fis_code", "name", "gender", "nsa", "sanction", *[c for c in COLUMNS.values()
               if c not in ("fis_code", "gender", "nsa")], "codex", "fetched"]
    fetched = db.now()
    with connection:
        connection.execute("DELETE FROM fis_sanction WHERE season = ?", (season,))
        connection.executemany(
            f"INSERT OR REPLACE INTO fis_sanction ({', '.join(columns)}) VALUES ({', '.join('?' * len(columns))})",
            [[{**r, "fetched": fetched}.get(c) for c in columns] for r in rows])
    return len(rows)


def fetch() -> bytes:
    request = urllib.request.Request(URL, headers=HEADERS)
    with urllib.request.urlopen(request, timeout=60) as response:
        return response.read()


def import_bytes(db_path: Path, data: bytes) -> dict:
    """Read a downloaded FIS list (☰ › Import FIS cards list): {season, count, red}."""
    season, rows = read(data)
    connection = db.connect(db_path)
    try:
        count = save(connection, season, rows)
    finally:
        connection.close()
    return {"season": f"{season - 1}/{str(season)[2:]}", "count": count, "red": sum(r["card"] == "Red" for r in rows)}


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--db", type=Path, default=None)
    parser.add_argument("--file", type=Path, default=None, help="read a saved list instead of the FIS")
    args = parser.parse_args(argv)
    db_path = args.db or paths.find_db_path()
    try:
        data = args.file.read_bytes() if args.file else fetch()
        season, rows = read(data)
    except Exception as error:   # no network or a changed list: the update goes on
        print(f"FIS cards: not read ({error})")
        return 0
    connection = db.connect(db_path)
    count = save(connection, season, rows)
    red = sum(r["card"] == "Red" for r in rows)
    print(f"FIS cards {season - 1}/{str(season)[2:]}: {count} cards ({red} red)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
