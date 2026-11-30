"""Read the sheets of SJ-Listen.xlsm into the database.

The workbook is only read (it may be open in Excel). Formulas count with the
value Excel saved last. ``jumper``, ``jumper_alias``, ``hill`` and
``hill_alias`` are replaced on every run; ``calendar`` keeps seasons that are
no longer in the sheet ``Event_ID``.
"""

from __future__ import annotations

import sqlite3
import warnings
from datetime import date, datetime
from pathlib import Path
from typing import Any, Iterable, Iterator

import openpyxl

from .db import now


def _text(value: Any) -> str | None:
    if value is None:
        return None
    text = str(value).strip()
    return text or None


def _number(value: Any) -> float | None:
    if isinstance(value, bool):
        return None
    if isinstance(value, (int, float)):
        return value
    text = _text(value)
    if text is None:
        return None
    try:
        return float(text.replace(",", "."))
    except ValueError:
        return None


def _integer(value: Any) -> int | None:
    number = _number(value)
    return None if number is None else int(number)


def _date(value: Any) -> str | None:
    if isinstance(value, datetime):
        return value.date().isoformat()
    if isinstance(value, date):
        return value.isoformat()
    return _text(value)


def _normal(header: Any) -> str:
    return " ".join(str(header or "").split()).lower()


def _table(rows: Iterable[tuple], first_header: str) -> Iterator[dict[str, Any]]:
    """Rows below the header row whose first cell is ``first_header``, as dicts."""
    headers: list[str] | None = None
    for row in rows:
        if headers is None:
            if row and _normal(row[0]) == _normal(first_header):
                headers = [_normal(cell) for cell in row]
            continue
        if not any(cell is not None for cell in row):
            continue
        yield dict(zip(headers, row))


def _rows(workbook, sheet: str) -> Iterator[tuple]:
    return workbook[sheet].iter_rows(values_only=True)


def import_listen(connection: sqlite3.Connection, path: Path) -> dict[str, int]:
    """Replace the lists in the database by the sheets of ``path``."""
    started = now()
    with warnings.catch_warnings():
        warnings.simplefilter("ignore")  # print areas with defined names
        workbook = openpyxl.load_workbook(path, read_only=True, data_only=True, keep_vba=False)
    try:
        jumpers = [
            (
                _integer(r["fispage_code"]),
                _text(r["fispage_nsa"]),
                _text(r["fispage_name"]),
                _text(r["fispage_vorname"]),
                _text(r.get("wispage_gender") or r.get("fispage_gender")),
                _date(r["fispage_dob"]),
                _integer(r["fispage_jg"]),
                _text(r["fispage_club"]),
                _text(r.get("fispage_skis")),
                _text(r.get("jumperid")),
            )
            for r in _table(_rows(workbook, "FIS_Code"), "FISpage_Code")
            if _integer(r["fispage_code"]) is not None
        ]
        aliases = [
            (_text(r["jumperid"]), _integer(r["fis_code"]))
            for r in _table(_rows(workbook, "SpringerID"), "JumperID")
            if _text(r["jumperid"]) and _integer(r["fis_code"]) is not None
        ]
        hill_rows = [
            r for r in _table(_rows(workbook, "Liste_Schanzen_ID"), "SchanzenID_pdf")
            if _text(r["schanzenid_pdf"]) and _text(r["schanzenid"])
        ]
        calendar = [
            r for r in _table(_rows(workbook, "Event_ID"), "season")
            if _text(r["codex"]) and _integer(r["season"])
        ]
    finally:
        workbook.close()

    # One hill per SchanzenID: the row spelled like the SchanzenID, else the first.
    hills: dict[str, dict[str, Any]] = {}
    for r in hill_rows:
        hill_id = _text(r["schanzenid"])
        if hill_id not in hills or _text(r["schanzenid_pdf"]) == hill_id:
            hills[hill_id] = r

    def hill_value(r: dict[str, Any], *names: str) -> float | None:
        for name in names:
            if name in r:
                return _number(r[name])
        return None

    with connection:
        connection.execute("DELETE FROM jumper")
        connection.executemany("INSERT OR REPLACE INTO jumper VALUES (?,?,?,?,?,?,?,?,?,?)", jumpers)
        connection.execute("DELETE FROM jumper_alias")
        connection.executemany("INSERT OR IGNORE INTO jumper_alias VALUES (?,?)", aliases)
        connection.execute("DELETE FROM hill_alias")
        connection.execute("DELETE FROM hill")
        connection.executemany(
            "INSERT INTO hill VALUES (?,?,?,?,?,?,?,?,?,?,?)",
            [
                (
                    hill_id,
                    hill_value(r, "hs"),
                    hill_value(r, "95%"),
                    hill_value(r, "k"),
                    hill_value(r, "pts./m"),
                    hill_value(r, "headwind pts./m/s"),
                    hill_value(r, "tailwind pts./m/s"),
                    hill_value(r, "gate factor pts./m"),
                    hill_value(r, "pts / gate für dgw", "pts / gate f�r dgw"),
                    hill_value(r, "utc sommer"),
                    hill_value(r, "utc winter"),
                )
                for hill_id, r in hills.items()
            ],
        )
        connection.executemany(
            "INSERT OR REPLACE INTO hill_alias VALUES (?,?,?)",
            [(_text(r["schanzenid_pdf"]), _text(r["schanzenid"]),
              hill_value(r, "pts / gate für dgw", "pts / gate f�r dgw")) for r in hill_rows],
        )
        connection.executemany(
            "INSERT OR REPLACE INTO calendar VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
            [
                (
                    f"{_integer(r['season'])}JP{_text(r['codex']).zfill(4)}",
                    _integer(r["season"]),
                    _date(r["date"]),
                    _text(r["eventid"]),
                    _text(r["raceid"]),
                    _text(r["place"]),
                    _text(r["hill"]),
                    _text(r["cat1"]),
                    _text(r["cat2"]),
                    _text(r["gender"]),
                    _integer(r["eventnr"]),
                    _text(r["list_event"]),
                )
                for r in calendar
            ],
        )
        # A SchanzenID changed in the sheet applies to the competitions already imported.
        connection.execute(
            "UPDATE competition SET hill_id = ("
            " SELECT hill_id FROM hill WHERE hill.hill_id = competition.place || ' ' || competition.hill_label)"
        )
        counts = {
            "jumper": len(jumpers),
            "jumper_alias": len(aliases),
            "hill": len(hills),
            "hill_alias": len(hill_rows),
            "calendar": len(calendar),
        }
        connection.execute(
            "INSERT INTO import_log(started, finished, kind, source, rows, warnings) VALUES (?,?,?,?,?,?)",
            (started, now(), "listen", str(path), sum(counts.values()), None),
        )
    return counts
