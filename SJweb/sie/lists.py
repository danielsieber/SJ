"""The lists jumpers and hills: read, check, save and delete (page ☰ › Lists).

Once a list is saved here, the database is the master of the lists
(meta lists_master = 'db'): the importer no longer overwrites them from
SJ-Listen.xlsm and SJpdf reads them from the database. Every change is kept
in change_log (who, when, before / after).
"""

from __future__ import annotations

import json
import math
import re
import sqlite3
from datetime import date
from typing import Any

from .db import now, set_meta

JUMPER_FIELDS = ("fis_code", "nsa", "surname", "firstname", "gender", "dob", "birth_year", "club", "skis", "label")
HILL_FIELDS = ("hill_id", "hs", "hs95", "k", "pts_per_m", "headwind", "tailwind", "gate_factor",
               "pts_gate_dgw", "utc_summer", "utc_winter")
HILL_NUMBERS = HILL_FIELDS[1:]


class ListError(ValueError):
    """A value that cannot be saved (shown to the user)."""


def _rows(connection: sqlite3.Connection, sql: str, *args) -> list[dict]:
    cursor = connection.execute(sql, args)
    names = [c[0] for c in cursor.description]
    return [dict(row) if isinstance(row, dict) else dict(zip(names, row)) for row in cursor.fetchall()]


# ---------- read ----------
def jumper_list(connection: sqlite3.Connection) -> list[dict]:
    jumpers = _rows(connection, f"SELECT {', '.join(JUMPER_FIELDS)} FROM jumper ORDER BY nsa, surname, firstname")
    aliases: dict[int, list[str]] = {}
    for alias, code in connection.execute("SELECT alias, fis_code FROM jumper_alias ORDER BY alias"):
        aliases.setdefault(code, []).append(alias)
    jumps = dict(connection.execute("SELECT fis_code, COUNT(*) FROM jump GROUP BY fis_code"))
    for jumper in jumpers:
        jumper["aliases"] = aliases.get(jumper["fis_code"], [])
        jumper["jumps"] = jumps.get(jumper["fis_code"], 0)
    return jumpers


def hill_list(connection: sqlite3.Connection) -> list[dict]:
    hills = _rows(connection, f"SELECT {', '.join(HILL_FIELDS)} FROM hill ORDER BY hill_id")
    aliases: dict[str, list[dict]] = {}
    for name_pdf, hill_id, dgw in connection.execute(
            "SELECT name_pdf, hill_id, pts_gate_dgw FROM hill_alias ORDER BY rowid"):
        aliases.setdefault(hill_id, []).append({"name_pdf": name_pdf, "pts_gate_dgw": dgw})
    used = dict(connection.execute("SELECT hill_id, COUNT(*) FROM competition GROUP BY hill_id"))
    homologations = hill_homologations(connection)
    for hill in hills:
        hill["aliases"] = aliases.get(hill["hill_id"], [])
        hill["competitions"] = used.get(hill["hill_id"], 0)
        hill["homologations"] = homologations.get(hill["hill_id"], [])
        hill["fis_diff"] = fis_diff(hill)
    return hills


# ---------- FIS homologations (sie/homologation.py) ----------
HOMOLOGATION_FIELDS = ("certificate", "hom_no", "slope", "place", "nation", "name", "mat", "hs", "k", "gate_pts", "gate_m",
                       "head_pts", "head_m", "tail_pts", "tail_m", "hn", "alpha", "beta", "issued", "valid_till",
                       "gates", "gate_text", "inspector", "inspection", "remarks", "profile")
# Hill list -> FIS list: the values compared.
FIS_COMPARED = {"hs": "hs", "k": "k", "gate_factor": "gate_pts", "headwind": "head_pts", "tailwind": "tail_pts"}


def hill_homologations(connection: sqlite3.Connection, hill_id: str | None = None) -> dict[str, list[dict]]:
    """Per SchanzenID its homologations (all hills, or only hill_id):
    winter first, the newest first."""
    where = "hill_id = ?" if hill_id else "hill_id IS NOT NULL"
    try:
        rows = _rows(connection, f"SELECT hill_id, {', '.join(HOMOLOGATION_FIELDS)} FROM homologation "
                                 f"WHERE {where} ORDER BY mat, valid_till DESC, certificate DESC",
                     *([hill_id] if hill_id else []))
    except sqlite3.OperationalError:   # database without the table yet
        return {}
    result: dict[str, list[dict]] = {}
    for row in rows:
        row["profile"] = json.loads(row["profile"]) if row["profile"] else None
        result.setdefault(row.pop("hill_id"), []).append(row)
    return result


def fis_diff(hill: dict) -> dict:
    """Values of the hill that differ from its newest winter homologation
    (or are empty where the FIS has one): field -> the FIS value."""
    winter = next((h for h in hill.get("homologations", []) if not h["mat"]), None)
    if not winter:
        return {}
    diff = {}
    for field, fis in FIS_COMPARED.items():
        mine, theirs = hill.get(field), winter.get(fis)
        if theirs is not None and (mine is None or abs(mine - theirs) > 0.005):
            diff[field] = theirs
    return diff


def unmatched_homologations(connection: sqlite3.Connection) -> list[dict]:
    """Winter homologations of the FIS without a hill in the list."""
    try:
        return _rows(connection, "SELECT certificate, hom_no, place, nation, name, hs, k, valid_till FROM homologation "
                                 "WHERE hill_id IS NULL AND mat = 0 ORDER BY place, hs")
    except sqlite3.OperationalError:
        return []


# ---------- check ----------
def _text(value: Any) -> str | None:
    text = " ".join(str(value or "").split())
    return text or None


def _number(value: Any, name: str) -> float | None:
    if value is None or str(value).strip() == "":
        return None
    try:
        number = float(str(value).replace(",", ".").replace("'", ""))
    except ValueError:
        raise ListError(f"{name}: '{value}' ist keine Zahl.") from None
    return int(number) if number.is_integer() else number


def jumper_label(nsa: str | None, surname: str | None, firstname: str | None, code: int) -> str:
    """'AUT DOELDERER Erik (7644)', the JumperID of the sheet FIS_Code."""
    return " ".join(part for part in (nsa, surname, firstname) if part) + f" ({code})"


def check_jumper(data: dict) -> dict:
    code = _number(data.get("fis_code"), "FIS code")
    if not isinstance(code, int) or code <= 0:
        raise ListError("FIS code: eine positive ganze Zahl (Ersatzcode ab 900000).")
    nsa = (_text(data.get("nsa")) or "").upper()
    if not re.fullmatch(r"[A-Z]{3}", nsa):
        raise ListError("NSA: drei Buchstaben, z. B. SUI.")
    surname = _text(data.get("surname"))
    if not surname:
        raise ListError("Surname fehlt.")
    gender = (_text(data.get("gender")) or "").upper() or None
    if gender not in (None, "M", "W"):
        raise ListError("Gender: M oder W.")
    dob = _text(data.get("dob"))
    if dob:
        try:
            dob = date.fromisoformat(dob).isoformat()
        except ValueError:
            raise ListError("DoB: Datum wie 2005-03-21.") from None
    year = _number(data.get("birth_year"), "YoB")
    if dob and year is None:
        year = int(dob[:4])
    if year is not None and not (1900 <= year <= date.today().year):
        raise ListError("YoB: ein Jahr wie 2005.")
    firstname = _text(data.get("firstname"))
    aliases = []
    for alias in data.get("aliases") or []:
        alias = _text(alias)
        if not alias:
            continue
        words = alias.split()
        if len(words) == 2 and words[0].upper() == "FIS" and words[1].isdigit():
            aliases.append(f"FIS {int(words[1])}")
        elif len(words) >= 3 and re.fullmatch(r"[A-Za-z]{3}", words[0]):
            aliases.append(" ".join([words[0].upper(), *words[1:]]).upper())
        else:
            raise ListError(f"Alias '{alias}': 'NSA NAME VORNAME' (z. B. AUT EDER LISA) oder 'FIS 7863'.")
    return {
        "fis_code": code, "nsa": nsa, "surname": surname, "firstname": firstname, "gender": gender,
        "dob": dob, "birth_year": year, "club": _text(data.get("club")), "skis": _text(data.get("skis")),
        "label": jumper_label(nsa, surname, firstname, code), "aliases": sorted(set(aliases)),
    }


def hs95(hs: float | None) -> float | None:
    return math.floor(hs * 0.95 * 2) / 2 if hs else None


def check_hill(data: dict) -> dict:
    hill_id = _text(data.get("hill_id"))
    if not hill_id or not re.search(r"HS\d+$", hill_id):
        raise ListError("SchanzenID: Ort und Hill Size, z. B. 'Einsiedeln HS117'.")
    hill = {"hill_id": hill_id}
    names = {"hs": "HS", "hs95": "HS 95 %", "k": "K", "pts_per_m": "Pts./m", "headwind": "Headwind",
             "tailwind": "Tailwind", "gate_factor": "Gate factor", "pts_gate_dgw": "Pts / Gate DGW",
             "utc_summer": "UTC summer", "utc_winter": "UTC winter"}
    for field in HILL_NUMBERS:
        hill[field] = _number(data.get(field), names[field])
    if hill["hs"] is None or hill["k"] is None or hill["pts_per_m"] is None:
        raise ListError("HS, K und Pts./m braucht es.")
    if hill["hs"] != int(re.search(r"HS(\d+)$", hill_id).group(1)):
        raise ListError(f"HS {hill['hs']} passt nicht zur SchanzenID {hill_id}.")
    if hill["hs95"] is None:
        hill["hs95"] = hs95(hill["hs"])
    if hill["tailwind"] is None and hill["headwind"] is not None:
        hill["tailwind"] = round(hill["headwind"] * 1.5, 4)   # as the formula in the sheet
    aliases = []
    for alias in data.get("aliases") or []:
        name = _text(alias.get("name_pdf"))
        if name:
            aliases.append({"name_pdf": name,
                            "pts_gate_dgw": _number(alias.get("pts_gate_dgw"), f"DGW von {name}")})
    # The SchanzenID itself needs no row: SJpdf finds it with the value of the hill.
    hill["aliases"] = aliases
    return hill


# ---------- save ----------
def _log(connection, user, list_name, key, action, before, after) -> None:
    connection.execute(
        "INSERT INTO change_log(time, user, list, key, action, before, after) VALUES (?,?,?,?,?,?,?)",
        (now(), user, list_name, str(key), action,
         json.dumps(before, ensure_ascii=False) if before else None,
         json.dumps(after, ensure_ascii=False) if after else None),
    )


def _jumper(connection, code: int) -> dict | None:
    rows = [j for j in jumper_list_one(connection, code)]
    return rows[0] if rows else None


def jumper_list_one(connection, code: int) -> list[dict]:
    rows = _rows(connection, f"SELECT {', '.join(JUMPER_FIELDS)} FROM jumper WHERE fis_code = ?", code)
    for row in rows:
        row["aliases"] = [a for (a,) in connection.execute(
            "SELECT alias FROM jumper_alias WHERE fis_code = ? ORDER BY alias", (code,))]
    return rows


def save_jumper(connection: sqlite3.Connection, data: dict, user: str, new: bool) -> dict:
    jumper = check_jumper(data)
    code = jumper["fis_code"]
    with connection:
        before = _jumper(connection, code)
        if new and before:
            raise ListError(f"FIS code {code} gibt es schon: {before['label']}.")
        if not new and not before:
            raise ListError(f"FIS code {code} gibt es nicht.")
        connection.execute(
            f"INSERT OR REPLACE INTO jumper({', '.join(JUMPER_FIELDS)}) VALUES ({', '.join('?' * len(JUMPER_FIELDS))})",
            tuple(jumper[f] for f in JUMPER_FIELDS))
        connection.execute("DELETE FROM jumper_alias WHERE fis_code = ?", (code,))
        connection.executemany("INSERT OR IGNORE INTO jumper_alias VALUES (?,?)",
                               [(alias, code) for alias in jumper["aliases"]])
        _log(connection, user, "jumper", code, "new" if new else "change", before, jumper)
        set_meta(connection, "lists_master", "db")
        set_meta(connection, "lists_changed", now())   # workbooks: written again (SJpdf archive_xlsx)
    return jumper


def delete_jumper(connection: sqlite3.Connection, code: int, user: str) -> None:
    with connection:
        before = _jumper(connection, code)
        if not before:
            raise ListError(f"FIS code {code} gibt es nicht.")
        jumps = connection.execute("SELECT COUNT(*) FROM jump WHERE fis_code = ?", (code,)).fetchone()[0]
        if jumps:
            raise ListError(f"{before['label']} hat {jumps} Sprünge und bleibt.")
        connection.execute("DELETE FROM jumper_alias WHERE fis_code = ?", (code,))
        connection.execute("DELETE FROM jumper WHERE fis_code = ?", (code,))
        _log(connection, user, "jumper", code, "delete", before, None)
        set_meta(connection, "lists_master", "db")
        set_meta(connection, "lists_changed", now())   # workbooks: written again (SJpdf archive_xlsx)


def _hill(connection, hill_id: str) -> dict | None:
    rows = _rows(connection, f"SELECT {', '.join(HILL_FIELDS)} FROM hill WHERE hill_id = ?", hill_id)
    if not rows:
        return None
    rows[0]["aliases"] = _rows(connection, "SELECT name_pdf, pts_gate_dgw FROM hill_alias WHERE hill_id = ? "
                                           "ORDER BY rowid", hill_id)
    return rows[0]


def save_hill(connection: sqlite3.Connection, data: dict, user: str, new: bool) -> dict:
    hill = check_hill(data)
    hill_id = hill["hill_id"]
    with connection:
        before = _hill(connection, hill_id)
        if new and before:
            raise ListError(f"SchanzenID {hill_id} gibt es schon.")
        if not new and not before:
            raise ListError(f"SchanzenID {hill_id} gibt es nicht.")
        for alias in hill["aliases"]:
            owner = connection.execute("SELECT hill_id FROM hill_alias WHERE name_pdf = ?",
                                       (alias["name_pdf"],)).fetchone()
            if owner and owner[0] != hill_id:
                raise ListError(f"Die Schreibweise '{alias['name_pdf']}' gehört schon zu {owner[0]}.")
        connection.execute(
            f"INSERT OR REPLACE INTO hill({', '.join(HILL_FIELDS)}) VALUES ({', '.join('?' * len(HILL_FIELDS))})",
            tuple(hill[f] for f in HILL_FIELDS))
        connection.execute("DELETE FROM hill_alias WHERE hill_id = ?", (hill_id,))
        connection.executemany("INSERT INTO hill_alias(name_pdf, hill_id, pts_gate_dgw) VALUES (?,?,?)",
                               [(a["name_pdf"], hill_id, a["pts_gate_dgw"]) for a in hill["aliases"]])
        # Competitions of this hill (place + HS) get it, as the import of the lists does.
        connection.execute(
            "UPDATE competition SET hill_id = ? WHERE place || ' ' || hill_label = ?", (hill_id, hill_id))
        _log(connection, user, "hill", hill_id, "new" if new else "change", before, hill)
        set_meta(connection, "lists_master", "db")
        set_meta(connection, "lists_changed", now())   # workbooks: written again (SJpdf archive_xlsx)
    return hill


def delete_hill(connection: sqlite3.Connection, hill_id: str, user: str) -> None:
    with connection:
        before = _hill(connection, hill_id)
        if not before:
            raise ListError(f"SchanzenID {hill_id} gibt es nicht.")
        used = connection.execute("SELECT COUNT(*) FROM competition WHERE hill_id = ?", (hill_id,)).fetchone()[0]
        if used:
            raise ListError(f"{hill_id} hat {used} Wettkämpfe und bleibt.")
        connection.execute("DELETE FROM hill_alias WHERE hill_id = ?", (hill_id,))
        connection.execute("DELETE FROM hill WHERE hill_id = ?", (hill_id,))
        _log(connection, user, "hill", hill_id, "delete", before, None)
        set_meta(connection, "lists_master", "db")
        set_meta(connection, "lists_changed", now())   # workbooks: written again (SJpdf archive_xlsx)
