"""Lists › Four Hills Tournament (Vierschanzentournee): the points of every competition round of its four World Cup
competitions (Oberstdorf, Garmisch-Partenkirchen, Innsbruck, Bischofshofen), added up. /api/ranking?list=tournee.

The competitions of a season: the first four individual ones at these places between 27 December and 6 January (2021/22:
two in Bischofshofen, the first one in place of Innsbruck), from Oberstdorf on. Women: since 2026/27 (before: two nights,
Garmisch-Partenkirchen first). Checked against the standings of the FIS («…4H.pdf»)."""

from __future__ import annotations

import sqlite3
from datetime import date

from . import api, rankings

PLACES = ("Oberstdorf", "Garmisch-Partenkirchen", "Innsbruck", "Bischofshofen")
COMPETITIONS = 4


def _in_time(day: str | None) -> bool:
    return bool(day) and ("12-27" <= day[5:] or day[5:] <= "01-06")


def _place(name: str) -> str | None:
    return next((p for p in PLACES if p in name), None)


def _held(connection: sqlite3.Connection, gender: str) -> dict[int, list[dict]]:
    """{season (first year): its competitions in order, each with its rounds}."""
    found: dict[tuple, dict] = {}
    for row in connection.execute(
            "SELECT r.round_id, r.round_no, r.date, r.codex, r.source_rl, c.name, c.comp_id FROM round r "
            "JOIN competition c USING (comp_id) WHERE c.category = 'WC' AND c.gender = ? AND r.round_type = 'W' "
            "AND (substr(r.date, 6) >= '12-27' OR substr(r.date, 6) <= '01-06') ORDER BY r.date, r.round_no", (gender,)):
        place = _place(row["name"])
        if not place:
            continue
        found.setdefault((row["date"], row["codex"]), {"place": place, "date": row["date"], "codex": row["codex"],
                                                       "comp_id": row["comp_id"], "name": row["name"], "rounds": []})["rounds"].append(dict(row))
    seasons: dict[int, list[dict]] = {}
    for _, event in sorted(found.items()):
        seasons.setdefault(rankings.season_of(event["date"]), []).append(event)
    return {s: events[:COMPETITIONS] for s, events in seasons.items() if events[0]["place"] == PLACES[0]}


def _to_come(connection: sqlite3.Connection, gender: str, season: int, held: list[dict]) -> list[dict]:
    """The competitions of the tournament still without results, from the calendar."""
    try:
        rows = connection.execute("SELECT place, date, codex FROM calendar WHERE cat1 = 'WC' AND gender = ? "
                                  "AND season = ? ORDER BY date", (gender, season + 1)).fetchall()
    except sqlite3.OperationalError:
        return []
    have = {e["codex"][-4:] for e in held}
    return [{"place": _place(r["place"]), "date": r["date"], "codex": r["codex"], "rounds": []} for r in rows
            if _place(r["place"]) and _in_time(r["date"]) and r["codex"][-4:] not in have]


def standings(connection: sqlite3.Connection, gender: str = "M", season: int | None = None, today: str | None = None) -> dict:
    """Per jumper the points of the rounds (events[i].rounds[0|1]), the sum, the gap to the leader, the rank (equal sums:
    equal rank). A round that was not held although its competition is over: state «canceled»."""
    gender = "W" if gender == "W" else "M"
    today = today or date.today().isoformat()
    seasons = _held(connection, gender)
    if not seasons:
        return {"kind": "tournee", "gender": gender, "available": [], "rows": []}
    if season not in seasons:
        season = max(seasons)
    held = seasons[season]
    events = sorted(held + _to_come(connection, gender, season, held), key=lambda e: e["date"])[:COMPETITIONS]
    jumpers: dict[int, dict] = {}
    listed = []
    for index, event in enumerate(events):
        rounds = event["rounds"]
        ranks = api.codex_ranks(connection, rounds) if rounds else {}
        states = ["held" if n < len(rounds) else
                  "canceled" if rounds and event["date"] < today else "open" for n in range(2)]
        last = rounds[-1] if rounds else None
        pdf = rankings._pdf_link(connection, event["name"], last["source_rl"]) if last and last["source_rl"] else None
        standing = rankings._pdf_link(connection, event["name"], f"{event['codex']}4H") if rounds else None
        listed.append({"place": event["place"], "date": event["date"], "codex": event["codex"], "states": states,
                       "pdf": pdf, "standing": standing, "round_id": last["round_id"] if last else None,
                       "future": not rounds})
        points: dict[int, list] = {}
        for n, round_ in enumerate(rounds[:2]):
            for row in connection.execute("SELECT fis_code, name_pdf, nsa, status, distance, dpts, jpts, wpts, gate_pts, rpts, "
                                          "rank, round_rank FROM jump WHERE round_id = ?", (round_["round_id"],)):
                fis = row["fis_code"]
                jumper = jumpers.setdefault(fis, {"fis_code": fis, "events": [None] * len(events)})
                jumper["nsa"] = row["nsa"]
                jumper["name"] = max(jumper.get("name") or "", row["name_pdf"] or "", key=len)   # some lists shorten it («MIDTSKOGEN IS»)
                points.setdefault(fis, [None, None])[n] = {
                    "points": row["rpts"] if row["rpts"] is not None else api.round_points(row), "distance": row["distance"],
                    "rank": row["round_rank"] or (row["rank"] if len(rounds) == 1 else None),
                    "status": row["status"] if row["status"] in api.NOT_JUMPED else None}
        for fis, mine in points.items():
            # no rank (DSQ in the final round from 2025/26): the competition does not count at all
            counts = fis in ranks
            jumpers[fis]["events"][index] = {"rounds": mine, "rank": ranks.get(fis), "counts": counts,
                                             "total": round(sum(j["points"] or 0 for j in mine if j), 1) if counts else 0}
    rows = [{**j, "total": round(sum(e["total"] for e in j["events"] if e), 1)} for j in jumpers.values()]
    rows = [r for r in rows if r["total"]]
    rows.sort(key=lambda r: (-r["total"], r["name"]))
    rankings._rank_rows(rows)
    for row in rows:
        row["gap"] = round(row["total"] - rows[0]["total"], 1)
    done = sum(1 for e in listed if not e["future"])
    return {"kind": "tournee", "gender": gender, "season": season, "events": listed, "rows": rows,
            "available": [{"season": s, "label": f"{s}/{str(s + 1)[2:]}"} for s in sorted(seasons, reverse=True)],
            "progress": {"done": done, "of": len(listed)}}
