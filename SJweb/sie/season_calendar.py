"""Lists › Calendar: every event of a season on a time line, men and women, with the periods.

The events come from the FIS calendar (table calendar: the season of the lists), older seasons from the
competitions of the database. An event is one bar: cup, place, its days. What is jumped on a day: the result
lists (days gone by), else the program of the FIS (sie.programs), else only the entry of the calendar.
"""

from __future__ import annotations

import json
import sqlite3
from datetime import date, timedelta

from . import rankings

# cup -> row of the time line: 1 World Cup level, 2 COC and JWSC, 3 FIS Cup and EYOF, 4 Alpen Cup, children, juniors
ROWS = {"WC": 1, "GP": 1, "WSC": 1, "OWG": 1, "SFWC": 1, "COC": 2, "ICOC": 2, "WJC": 2, "UVS": 2,
        "FC": 3, "EYOF": 3, "YOG": 3, "AC": 4, "OPA": 4, "CHI": 4, "JUN": 4}
SAME_EVENT = 4   # older seasons: days between two competitions of the cup at a place that are one event


def _days_apart(a: str, b: str) -> int:
    return (date.fromisoformat(b) - date.fromisoformat(a)).days


def _rounds(connection: sqlite3.Connection, season: int) -> list[dict]:
    """The rounds in the database: competition, day, type, codex, start (result list)."""
    starts = {}
    result = []
    for r in connection.execute(
            "SELECT c.comp_id, c.category AS cup, c.gender, c.place, c.hill_label AS hill, r.date, r.round_no, r.round_type AS type, "
            "r.codex, r.source_rl, p.dgs FROM competition c JOIN round r USING(comp_id) LEFT JOIN pdf_round p ON p.source = r.source_rl "
            "WHERE c.season = ? ORDER BY r.date, r.comp_id, r.round_no", (season,)):
        row = dict(r)
        if row["source_rl"] not in starts:
            times = [d["start"].zfill(5) for d in json.loads(row["dgs"] or "[]") if d.get("start")]
            starts[row["source_rl"]] = min(times) if times else None
        row["time"] = starts[row["source_rl"]]
        result.append(row)
    return result


def _jumped(rounds: list[dict]) -> list[dict]:
    """The rounds of a day: one entry per type and codex (competition: start of the first round)."""
    entries: dict[tuple, dict] = {}
    for r in rounds:
        e = entries.setdefault((r["type"], r["codex"]), {"type": r["type"], "time": r["time"], "rounds": 0, "gender": r["gender"]})
        e["rounds"] += 1
        e["time"] = min(filter(None, (e["time"], r["time"])), default=None)
    return sorted(entries.values(), key=lambda e: (e["time"] or "99", "TPQW".find(e["type"])))


def _events(connection: sqlite3.Connection, season: int, gender: str, rounds: list[dict], today: str) -> list[dict]:
    mine = [r for r in rounds if r["gender"] in (gender, "A")]
    table = [dict(r) for r in connection.execute(
        "SELECT codex, date, eventid, place, hill, cat1, cat2 AS cup, gender FROM calendar WHERE season = ? AND gender IN (?, 'A') "
        "ORDER BY date, codex", (season, gender)) if not r["place"].startswith("FIS Four Hills")]   # the overall standings
    events: dict = {}
    by_codex = {}
    for r in table:
        event = events.setdefault((r["eventid"], r["cup"]), {"eventid": r["eventid"], "cup": r["cup"], "place": r["place"],
                                                             "hills": [], "comps": [], "calendar": [], "rounds": []})
        event["calendar"].append(r)
        by_codex[r["codex"]] = event
        if r["hill"] not in event["hills"]:
            event["hills"].append(r["hill"])
    comps = {r["comp_id"]: by_codex[r["codex"]] for r in mine if r["codex"] in by_codex}
    last: dict[tuple, dict] = {}
    for r in mine:   # the competitions in the database; not in the calendar (older seasons): events of their own
        event = comps.get(r["comp_id"])
        if event is None:
            event = last.get((r["cup"], r["place"]))
            if event is None or _days_apart(event["rounds"][-1]["date"], r["date"]) > SAME_EVENT:
                event = events[("db", r["comp_id"])] = {"eventid": None, "cup": r["cup"], "place": r["place"], "hills": [],
                                                       "comps": [], "calendar": [], "rounds": []}
            last[(r["cup"], r["place"])] = event
        event["rounds"].append(r)
        if r["comp_id"] not in event["comps"]:
            event["comps"].append(r["comp_id"])
    programs = _programs(connection, season)
    result = []
    for event in events.values():
        names = [r["hill"] for r in event["rounds"]]
        hills = list(dict.fromkeys(names)) or event["hills"]
        program = programs.get(event["eventid"], {"rows": [], "updated": None})
        days = _days(event, program["rows"], gender, today)
        if not days:
            continue
        result.append({"cup": event["cup"], "row": ROWS.get(event["cup"], 4), "place": event["place"], "hills": hills,
                       "start": min(days), "end": max(days), "eventid": event["eventid"], "comp": event["comps"][-1] if event["comps"] else None,
                       "updated": program["updated"], "days": [{"date": d, **days[d]} for d in sorted(days)]})
    return sorted(result, key=lambda e: (e["start"], e["row"], e["place"]))


def _programs(connection: sqlite3.Connection, season: int) -> dict:
    """{eventid: {rows, updated}} of the programs of the FIS."""
    try:
        files = connection.execute("SELECT f.codex, f.updated, c.eventid FROM event_program_file f JOIN calendar c USING(codex) "
                                   "WHERE c.season = ?", (season,)).fetchall()
        result = {}
        for f in files:
            rows = [dict(r) for r in connection.execute(
                "SELECT date, time, type, gender, cup, team, rounds FROM event_program WHERE codex = ? ORDER BY date, time", (f["codex"],))]
            result[f["eventid"]] = {"rows": rows, "updated": f["updated"]}
        return result
    except sqlite3.OperationalError:   # a database before the programs
        return {}


def _days(event: dict, program: list[dict], gender: str, today: str) -> dict:
    """{day: {source, items}}: source «results», «program» or «calendar»."""
    planned: dict[str, list] = {}
    for r in event["calendar"]:
        planned.setdefault(r["date"], []).append({"type": "Q" if r["cat1"] == "QUA" else "W", "time": None, "rounds": None, "gender": r["gender"]})
    listed: dict[str, list] = {}
    if planned:
        first = (date.fromisoformat(min(planned)) - timedelta(3)).isoformat()
        for r in program:
            if r["gender"] in (gender, "A", "") and r["cup"] in (event["cup"], "") and first <= r["date"] <= max(planned):
                item = {"type": r["type"], "time": r["time"], "rounds": r["rounds"], "gender": r["gender"], "team": r["team"]}
                if item not in listed.setdefault(r["date"], []):
                    listed[r["date"]].append(item)
    jumped: dict[str, list] = {}
    for r in event["rounds"]:
        jumped.setdefault(r["date"], []).append(r)
    days = {}
    for day in {*planned, *listed, *jumped}:
        if day in jumped and (day < today or day not in listed):
            days[day] = {"source": "results", "items": _jumped(jumped[day])}
        elif day in listed:
            # in the calendar but not in the program: without a time
            missing = [p for p in planned.get(day, []) if not any(i["type"] == p["type"] for i in listed[day])]
            if event["rounds"] and day < today and day not in planned:
                continue   # planned (a training), but nothing in the result lists
            days[day] = {"source": "program", "items": listed[day] + missing}
        else:
            days[day] = {"source": "calendar", "items": sorted(planned[day], key=lambda p: "QW".find(p["type"]))}
    return days


def _periods(connection: sqlite3.Connection, season: int, gender: str, events: list[dict]) -> dict:
    """The periods I ... VII (season: its first year). World Cup: as the FIS lists give them; those not listed yet
    from the first to the last competition in the period of the rules. COC, ICOC, FIS Cup: the dates of the rules,
    the first and the last one cut at the competitions."""
    known = rankings._wc_periods(connection, gender)

    def competitions(cups, start, end):
        return [d["date"] for e in events if e["cup"] in cups for d in e["days"]
                if start <= d["date"] <= end and any(i["type"] == "W" for i in d["items"])]
    result = {"wc": [], "coc": []}
    for number in range(1, 8):
        start, end = rankings.period_dates(season, number)
        label = rankings.ROMAN[number - 1]
        listed = known.get((season, number))
        days = competitions(("WC", "GP"), start, end)
        if listed or days:
            a, b = listed or (min(days), max(days))
            result["wc"].append({"label": label, "start": a, "end": b, "listed": bool(listed)})
        days = competitions(("COC", "ICOC", "FC"), start, end)
        if number == 1 and days:
            start = min(days)
        if number == 7 and days:
            end = max(days)
        if days or 1 < number < 7:
            result["coc"].append({"label": label, "start": start, "end": end})
    return result


def season_calendar(connection: sqlite3.Connection, season: int | None = None, today: str | None = None) -> dict:
    """The time line of a season (its first year; default the newest), both genders."""
    today = today or date.today().isoformat()
    seasons = {r["season"] - 1 for r in connection.execute("SELECT DISTINCT season FROM calendar UNION SELECT DISTINCT season FROM competition")
               if r["season"]}
    available = sorted(seasons, reverse=True)
    if not available:
        return {"kind": "calendar", "available": []}
    season = season if season in seasons else available[0]
    rounds = _rounds(connection, season + 1)
    result = {"kind": "calendar", "available": available, "season": season, "today": today, "genders": {}}
    for gender in "MW":
        events = _events(connection, season + 1, gender, rounds, today)
        result["genders"][gender] = {"events": events, "periods": _periods(connection, season, gender, events)}
    return result
