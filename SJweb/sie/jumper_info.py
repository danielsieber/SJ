"""Jumper › Info: what the page cannot take from the jumps of the jumper alone.

    teammates   the jumpers of his nation and gender born a year around him with a jump in the last year
    status      level (the cup with the most competition rounds of the last year) and the status after the
                FIS rules 2026/27 (WC / COC / FC, women WC / I-COC) from the cup points of this and the last season
    dsq         his DSQ/NPS per season and those of the field per 100 jumps (qualification and competition)
    history     Form: the weekly Elo and Golf rank since the first round (golf.form), the WRL and CRL rank
                after each World Cup period, the cup standings after each event; the best Elo rank, the rank
                among the jumpers of his year of birth
"""
from __future__ import annotations

import json
import sqlite3
import time
import zlib
from collections import Counter, defaultdict
from datetime import date, timedelta

from . import golf, rankings, tournament

LEVEL_OF = {"WC": "WC", "GP": "WC", "OWG": "WC", "WSC": "WC", "SFWC": "WC", "COC": "COC", "ICOC": "COC", "FC": "FC",
            "AC": "AC", "OPA": "AC"}


def teammates(connection: sqlite3.Connection, fis_code: int) -> list[dict]:
    me = connection.execute("SELECT nsa, gender, birth_year FROM jumper WHERE fis_code = ?", (fis_code,)).fetchone()
    if not me or not me["birth_year"]:
        return []
    since = (date.today() - timedelta(days=365)).isoformat()
    return connection.execute(
        "SELECT p.fis_code, p.surname, p.firstname, p.dob, p.birth_year FROM jumper p WHERE p.nsa = ? AND p.gender = ? "
        "AND p.fis_code != ? AND ABS(p.birth_year - ?) <= 1 AND EXISTS (SELECT 1 FROM jump j JOIN round r "
        "ON r.round_id = j.round_id WHERE j.fis_code = p.fis_code AND r.date >= ?) ORDER BY p.dob, p.surname",
        (me["nsa"], me["gender"], fis_code, me["birth_year"], since)).fetchall()


def _season_start(text: str) -> int:
    return int(str(text)[:4])


def status(connection: sqlite3.Connection, fis_code: int, gender: str) -> dict:
    """Level of the last year and the FIS status (Sanction & Status Guide 2026/27, section 3)."""
    since = (date.today() - timedelta(days=365)).isoformat()
    rounds = Counter()
    for r in connection.execute(
            "SELECT c.category FROM jump j JOIN round r ON r.round_id = j.round_id JOIN competition c ON c.comp_id = r.comp_id "
            "WHERE j.fis_code = ? AND r.round_type IN ('W', 'Q') AND r.date >= ?", (fis_code, since)):
        if r["category"] in LEVEL_OF:
            rounds[LEVEL_OF[r["category"]]] += 1
    level = tournament.level(rounds, gender)
    try:
        rows = connection.execute("SELECT cup, season, rank, total FROM cup_standing WHERE fis_code = ?", (fis_code,)).fetchall()
    except sqlite3.OperationalError:
        rows = []
    newest = max((_season_start(r["season"]) for r in rows), default=None)
    recent = [r for r in rows if newest and _season_start(r["season"]) >= newest - 1 and (r["total"] or 0) > 0]
    has = lambda *cups: any(r["cup"] in cups for r in recent)
    if gender == "W":
        icoc15 = any(r["cup"] in ("ICOC", "COC") and (r["rank"] or 99) <= 15 for r in recent)
        fis = "WC" if has("WC", "GP") or icoc15 else "I-COC"
        why = "World Cup / Grand Prix points or top 15 in the I-COC" if fis == "WC" else "the nation decides"
    else:
        fis = "WC" if has("WC", "GP", "COC") else "COC" if has("FC") else "FC"
        why = {"WC": "World Cup / Grand Prix points or Continental Cup points", "COC": "FIS Cup points",
               "FC": "the nation decides"}[fis]
    return {"level": level, "rounds": dict(rounds), "fis": fis, "why": f"{why} (this or the last season)"}


def dsq(connection: sqlite3.Connection, fis_code: int, gender: str) -> list[dict]:
    """Per season (May–April): his DSQ/NPS and qualification/competition jumps; the field per 100 jumps."""
    season = "CAST(strftime('%Y', r.date) AS INT) + (CAST(strftime('%m', r.date) AS INT) >= 5)"
    mine = connection.execute(
        f"SELECT {season} AS s, SUM(j.status IN ('DSQ', 'NPS')) AS d, COUNT(*) AS n FROM jump j JOIN round r "
        "ON r.round_id = j.round_id WHERE j.fis_code = ? AND r.round_type IN ('W', 'Q') AND r.date IS NOT NULL "
        "AND (j.status IS NULL OR j.status NOT IN ('DNS')) GROUP BY s", (fis_code,)).fetchall()
    field = {r["s"]: r for r in connection.execute(
        f"SELECT {season} AS s, SUM(j.status IN ('DSQ', 'NPS')) AS d, COUNT(*) AS n FROM jump j JOIN round r "
        "ON r.round_id = j.round_id JOIN competition c ON c.comp_id = r.comp_id WHERE c.gender = ? "
        "AND r.round_type IN ('W', 'Q') AND r.date IS NOT NULL AND (j.status IS NULL OR j.status NOT IN ('DNS')) "
        "GROUP BY s", (gender,)).fetchall()}
    out = []
    for r in mine:
        f = field.get(r["s"])
        out.append({"season": r["s"], "dsq": r["d"] or 0, "jumps": r["n"],
                    "field": round(100 * (f["d"] or 0) / f["n"], 2) if f and f["n"] else None})
    return sorted(out, key=lambda x: x["season"])


def info(connection: sqlite3.Connection, fis_code: int) -> dict:
    gender = (connection.execute("SELECT gender FROM jumper WHERE fis_code = ?", (fis_code,)).fetchone() or {}).get("gender") or "M"
    return {"teammates": teammates(connection, fis_code), "status": status(connection, fis_code, gender),
            "dsq": dsq(connection, fis_code, gender)}


# ---------- Form: the history ----------

_LISTS: dict = {}


def _period_day(connection: sqlite3.Connection, gender: str) -> dict:
    """(season, period) -> the last day of the World Cup period (ranking_period)."""
    out = {}
    for r in connection.execute("SELECT season, period, MAX(\"end\") AS e FROM ranking_period WHERE cup = 'WC' AND gender = ? "
                                "GROUP BY season, period", (gender,)).fetchall():
        out[(r["season"], r["period"])] = r["e"]
    return out


def list_ranks(connection: sqlite3.Connection, gender: str) -> dict:
    """{"wrl": {fis: [[day, rank], …]}, "crl": …} after every World Cup period (cached per database)."""
    key = (tournament.api._db_stamp(connection), gender)
    if key[0] and key in _LISTS:
        return _LISTS[key]
    days = _period_day(connection, gender)
    out = {"wrl": defaultdict(list), "crl": defaultdict(list)}
    first = rankings.wrl(connection, gender, None, None, 45)
    for a in first.get("available") or []:
        day = days.get((a["season"], a["period"]))
        if not day or day > date.today().isoformat():
            continue
        for name, build in (("wrl", lambda: rankings.wrl(connection, gender, a["season"], a["period"], 45)),
                            ("crl", lambda: rankings.crl(connection, gender, a["season"], a["period"]))):
            try:
                data = build()
            except Exception:   # a period without its sources
                continue
            for row in data.get("rows") or []:
                if row.get("rank") and row.get("fis_code"):
                    out[name][row["fis_code"]].append([day, row["rank"]])
    out = {k: {f: sorted(v) for f, v in d.items()} for k, d in out.items()}
    if key[0]:
        _LISTS.clear()
        _LISTS[key] = out
    return out


def cup_ranks(connection: sqlite3.Connection, fis_code: int, gender: str) -> dict:
    """{cup: [[day, rank, season], …]}: his rank in the cup standing after each event (sie.standings)."""
    try:
        mine = connection.execute("SELECT DISTINCT cup, season FROM cup_standing WHERE fis_code = ? AND gender = ?",
                                  (fis_code, gender)).fetchall()
    except sqlite3.OperationalError:
        return {}
    out = defaultdict(list)
    last = tournament._last_day(connection)   # the calendar holds the events to come
    for m in mine:
        events = {r["event_no"]: r["date"] for r in connection.execute(
            "SELECT event_no, date FROM cup_standing_event WHERE cup = ? AND gender = ? AND season = ?",
            (m["cup"], gender, m["season"])) if r["date"] and r["date"] <= last}
        rows = connection.execute("SELECT fis_code, points FROM cup_standing WHERE cup = ? AND gender = ? AND season = ?",
                                  (m["cup"], gender, m["season"])).fetchall()
        points = {r["fis_code"]: {int(k): v or 0 for k, v in json.loads(r["points"] or "{}").items()} for r in rows}
        totals = defaultdict(float)
        for no in sorted(events):
            for f, p in points.items():
                totals[f] += p.get(no, 0)
            if totals.get(fis_code, 0) <= 0:
                continue
            mine_total = totals[fis_code]
            rank = 1 + sum(1 for f, t in totals.items() if t > mine_total)
            out["COC" if m["cup"] == "ICOC" else m["cup"]].append([events[no], rank, str(m["season"])])
    return {c: sorted(v) for c, v in out.items()}


# Jumper › Overview › Ranking: stored by the nightly update (precompute), a visit reads one row instead of
# computing all weekly lists (about 30 s); a new version of the payload or the model: computed again
def form_version() -> str:
    """Read when used: tournament may still be loading when this module is (circular import in the update)."""
    return f"2/{tournament.MODEL_VERSION}"


def history(connection: sqlite3.Connection, fis_code: int, gender: str = "M", store=None) -> dict:
    """Form of one jumper: weekly Elo and Golf ranks since the first round, WRL/CRL, cup standings.
    The stored one when there is (computed in the night: «computed» says when), else computed now."""
    stored = load_form(connection, fis_code, gender)
    if stored is not None:
        return stored
    data = golf.form(connection, gender, None, store, start=tournament.first_day(connection, gender))
    return _history(connection, data, list_ranks(connection, gender), _birth_years(connection, gender), fis_code, gender)


def _birth_years(connection: sqlite3.Connection, gender: str) -> dict:
    return {r["fis_code"]: r["birth_year"] for r in connection.execute(
        "SELECT fis_code, birth_year FROM jumper WHERE gender = ?", (gender,)).fetchall()}


def _history(connection: sqlite3.Connection, data: dict, lists: dict, years: dict, fis_code: int, gender: str) -> dict:
    elo = data["elo"].get(fis_code, [None] * len(data["dates"]))
    golf_ranks = [g.get(fis_code) for g in data["golf"]]
    best = min(((r, d) for r, d in zip(elo, data["dates"]) if r), default=None)
    # among the jumpers of his year of birth in the newest Elo list
    mine = years.get(fis_code)
    last = data.get("_last") or {f: ranks[-1] for f, ranks in data["elo"].items() if ranks and ranks[-1]}
    peers = sorted(r for f, r in last.items() if years.get(f) == mine) if mine else []
    peer = (peers.index(last[fis_code]) + 1, len(peers)) if fis_code in last and mine else None
    return {"kind": "form", "gender": gender, "fis_code": fis_code, "dates": data["dates"], "period_ends": data["period_ends"],
            "elo": elo, "golf": golf_ranks, "rated": data["rated"], "golf_rated": data["golf_rated"],
            # the points of the same lists (Jumper › Overview: SJELO and SJP points per period)
            "elo_points": data.get("elo_points", {}).get(fis_code, [None] * len(data["dates"])),
            "golf_points": [g.get(fis_code) for g in data.get("golf_points", [{}] * len(data["dates"]))],
            "wrl": lists["wrl"].get(fis_code, []), "crl": lists["crl"].get(fis_code, []),
            "cups": cup_ranks(connection, fis_code, gender),
            "best_elo": {"rank": best[0], "date": best[1]} if best else None,
            "peers": {"year": mine, "rank": peer[0], "of": peer[1]} if peer else None}


def load_form(connection: sqlite3.Connection, fis_code: int, gender: str):
    """The stored form of the jumper (None: none or of another version; an older database without the table)."""
    try:
        row = connection.execute("SELECT version, payload, computed FROM jumper_form WHERE gender = ? AND fis_code = ?",
                                 (gender, fis_code)).fetchone()
    except sqlite3.Error:
        return None
    row = list(row.values()) if isinstance(row, dict) else row   # the pages read dicts, the update tuples
    if not row or row[0] != form_version():
        return None
    return {**json.loads(zlib.decompress(row[1])), "computed": row[2]}


def precompute(connection: sqlite3.Connection, log=print) -> None:
    """After the nightly SJELO lists: the form of every jumper with a SJELO or SJP52 rank, both genders, stored
    (jumper_form); the ones of an older version or no longer ranked removed."""
    from .db import now
    factory = connection.row_factory   # the update's connection gives tuples; the code here reads dicts
    connection.row_factory = lambda cursor, row: {column[0]: value for column, value in zip(cursor.description, row)}
    try:
        _precompute(connection, log, now)
    finally:
        connection.row_factory = factory


def _precompute(connection: sqlite3.Connection, log, now) -> None:
    for gender in ("M", "W"):
        began = time.perf_counter()
        store = lambda g, v, lists: tournament.store_lists(connection, g, v, lists)
        last = tournament._last_day(connection)
        data = golf.form(connection, gender, None, store, start=tournament.first_day(connection, gender))
        # the weekly lists of all jumpers (SJ Ranking › … over time), the SJP52 list and the field strengths
        golf.save_stored(connection, f"form/{gender}", last, data)
        for begin, compare in golf.STORED_CALLS:
            golf.save_stored(connection, f"golf/{gender}/{begin}/{compare}", last,
                             golf.golf(connection, gender, None, begin, store, compare))
        data = {**data, "_last": {f: ranks[-1] for f, ranks in data["elo"].items() if ranks and ranks[-1]}}
        lists, years = list_ranks(connection, gender), _birth_years(connection, gender)
        jumpers = set(data["elo"]) | {f for g in data["golf"] for f in g}
        stamp = now()
        rows = []
        for f in sorted(jumpers):
            payload = _history(connection, data, lists, years, f, gender)
            rows.append((gender, f, form_version(), zlib.compress(json.dumps(payload, separators=(",", ":")).encode(), 6), stamp))
        with connection:
            connection.execute("DELETE FROM jumper_form WHERE gender = ?", (gender,))
            connection.executemany("INSERT INTO jumper_form(gender, fis_code, version, payload, computed) VALUES (?,?,?,?,?)", rows)
        log(f"Jumper form {gender}: {len(rows)} jumpers stored ({time.perf_counter() - began:.0f} s)")
