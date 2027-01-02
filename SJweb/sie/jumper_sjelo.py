"""Jumper > SJELO: each qualification and competition round and each individual competition of a jumper against the SJELO (the chart of Event > SJELO > Jumpers,
put together for one jumper). «reached»: the SJELO that belongs to his place in the field, 5th = the 5th best SJELO of the field.

The SJELO of everybody comes from the weekly list of the Sunday before the first round of the event, as in Event > Team (team.py).
"""

from __future__ import annotations

import sqlite3
from collections import defaultdict
from datetime import date, timedelta

from . import api, team, tournament


def against(ranks: dict[int, int], elo: dict[int, int], fis_code: int, field=()) -> dict | None:
    """He in a field {fis_code: rank}, only those with a SJELO count: {of, expected, place, reached}; the same as sjeloField (sjelo-view.js).
    field: more jumpers who count, behind those with a rank: in a final round those who missed it (he beat them in the 1st round).
    None: without a rank or a SJELO, or nobody else."""
    rated = {f: r for f, r in ranks.items() if f in elo}
    if fis_code not in rated or len(rated) < 2:
        return None
    values = sorted((elo[f] for f in set(rated) | {f for f in field if f in elo}), reverse=True)
    place = 1 + sum(r < rated[fis_code] for r in rated.values())
    return {"of": len(values), "expected": 1 + sum(v > elo[fis_code] for v in values), "place": place, "reached": values[place - 1]}


def round_ranks(jumps: list[dict], only_round: bool) -> dict[int, int]:
    """{fis_code: rank of this round alone}: of the list, else by the points of the round, else the rank of the list
    (only_round: it is the rank after this round alone, not a total of several rounds)."""
    jumps = [j for j in jumps if j["status"] not in api.NOT_JUMPED and j["distance"] != 0]
    ranks = {j["fis_code"]: j["round_rank"] for j in jumps if j["round_rank"] is not None}
    if ranks:
        return ranks
    points = {j["fis_code"]: j["rpts"] for j in jumps if j["rpts"] is not None}
    if points:
        return {f: 1 + sum(p > mine for p in points.values()) for f, mine in points.items()}
    return {j["fis_code"]: j["rank"] for j in jumps if j["rank"] is not None} if only_round else {}


def results(connection: sqlite3.Connection, fis_code: int, store=None) -> dict:
    """{"events": {comp_id: {elo, elo_rank, elo_date, rounds: {round_id: {reached_rank, **against}}, results: [{codex, round_id, rank, reached_rank, **against}]}},
    "line": [[Sunday, SJELO or None, rank]]}: his weekly lists from the first one with him on;
    "periods": [[last day, «2026/27 III»]] of the World Cup periods completed.
    elo_rank: his rank in that list; reached_rank: the rank «reached» has in it. round_id of a result: the last round he jumped there.
    Not: training and trial (the SJELO does not count them either), mixed events, events before he had a SJELO."""
    row = connection.execute("SELECT gender FROM jumper WHERE fis_code = ?", (fis_code,)).fetchone()
    gender = row["gender"] if row else None
    if gender not in ("M", "W"):
        return {"events": {}, "line": [], "periods": []}
    by_event: dict[int, list] = defaultdict(list)
    his_events = ("SELECT r.comp_id FROM jump j JOIN round r ON r.round_id = j.round_id JOIN competition c ON c.comp_id = r.comp_id "
                  "WHERE j.fis_code = ? AND c.gender = ?")
    for r in connection.execute(f"SELECT round_id, comp_id, round_type, date, codex FROM round WHERE comp_id IN ({his_events}) "
                                "ORDER BY comp_id, round_no", (fis_code, gender)).fetchall():
        by_event[r["comp_id"]].append(r)
    if not by_event:
        return {"events": {}, "line": [], "periods": []}
    jumps: dict[int, list] = defaultdict(list)
    for j in connection.execute("SELECT j.round_id, j.fis_code, j.rank, j.round_rank, j.rpts, j.status, j.distance FROM jump j "
                                f"JOIN round r ON r.round_id = j.round_id WHERE r.comp_id IN ({his_events})", (fis_code, gender)).fetchall():
        jumps[j["round_id"]].append(j)
    # all the weekly lists, stored every night; the same call as golf.form: kept in the memory for all jumpers
    history = tournament.elo_history(connection, gender, tournament.DEFAULT_MODE, tournament.first_day(connection, gender),
                                     tournament._last_day(connection), "week", store, limit=5000)
    lists = dict(zip(history["dates"], history["lists"]))
    events = {}
    for comp_id, rounds in by_event.items():
        days = [r["date"] for r in rounds if r["date"]]
        if not days:
            continue
        first = date.fromisoformat(min(days))
        sunday = (first - timedelta(days=first.isoweekday())).isoformat()
        exact = lists.get(sunday, {})
        if fis_code not in exact:
            continue
        elo = {f: round(e) for f, e in exact.items()}
        event = {"elo": elo[fis_code], "elo_rank": 1 + sum(e > exact[fis_code] for e in exact.values()), "elo_date": sunday, "rounds": {}, "results": []}
        rank_of = lambda reached: event["elo_rank"] if reached == elo[fis_code] else 1 + sum(e > reached for e in elo.values())
        first_field: dict[str, dict] = {}   # codex -> the ranks of its 1st round
        for r in (r for r in rounds if r["round_type"] in tournament.COUNTED):
            later = r["round_type"] == "W" and r["codex"] in first_field
            ranks = round_ranks(jumps[r["round_id"]], not later)
            if r["round_type"] == "W" and not later:
                first_field[r["codex"]] = ranks
            found = against(ranks, elo, fis_code, first_field[r["codex"]] if later else ())
            if found:
                event["rounds"][r["round_id"]] = {"reached_rank": rank_of(found["reached"]), **found}
        for codex, ranks in team.individual_ranks(connection, rounds).items():
            found = against(ranks, elo, fis_code)
            his = [r["round_id"] for r in rounds if r["codex"] == codex and r["round_type"] == "W"
                   and any(j["fis_code"] == fis_code for j in jumps[r["round_id"]])]
            if found and his:
                event["results"].append({"codex": codex, "round_id": his[-1], "rank": ranks[fis_code], "reached_rank": rank_of(found["reached"]), **found})
        if event["rounds"] or event["results"]:
            events[comp_id] = event
    line = []
    for day, exact in zip(history["dates"], history["lists"]):
        mine = exact.get(fis_code)
        if mine is not None:
            line.append([day, round(mine), 1 + sum(e > mine for e in exact.values())])
        elif line:
            line.append([day, None, None])
    return {"events": events, "line": line, "periods": history.get("period_ends", [])}
