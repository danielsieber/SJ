"""Event page › Team: what the page cannot compute from the jumps of the event itself.

ranks: the final ranks of its individual competitions as in the result list (api.codex_ranks);
elo: the SJELO of the jumpers in the last weekly list (Sunday) before the event, for the place expected;
field: among whom this place is counted: the start list of the qualification, without one of the 1st round;
upcoming: the competitions of the event not jumped yet, with their start;
wind: per round what the wind luck needs (medians, metres per m/s of the event).
more: the own jumpers beyond the event: form, cup standings, starting places, cards.
"""
from __future__ import annotations

import json
import re
import sqlite3
from collections import defaultdict
from datetime import date, timedelta

from . import api, cards, golf, rankings, standings, start_lists, tournament

FORM_DAYS = 70       # SJELO of the form
CUP_DAYS = 45        # a cup without a competition for so long and with none to come in its season is over
CUPS = {"M": ("WC", "GP", "COC", "FC", "AC"), "W": ("WC", "GP", "ICOC", "FC", "AC")}


def team(connection: sqlite3.Connection, comp_id: int, store=None) -> dict | None:
    """{"ranks": {codex: {fis_code: rank}}, "elo": {fis_code: SJELO}, "elo_date", "field"}; None: no such event."""
    row = connection.execute("SELECT gender FROM competition WHERE comp_id = ?", (comp_id,)).fetchone()
    if row is None:
        return None
    gender = dict(row)["gender"]
    rounds = [dict(r) for r in connection.execute(
        "SELECT round_id, round_type, date, codex FROM round WHERE comp_id = ? ORDER BY round_no", (comp_id,))]
    result = {"ranks": {}, "elo": {}, "elo_date": None, "wind": wind(connection, comp_id)}
    result["ranks"] = individual_ranks(connection, rounds)
    result["field"] = start_field(connection, gender, rounds, result["ranks"])
    result["upcoming"] = upcoming(connection, gender, rounds)
    days = [r["date"] for r in rounds if r["date"]]
    if gender in ("M", "W") and days:
        history = _history(connection, gender, min(days), 2, store)
        if history["dates"]:
            result["elo_date"] = history["dates"][-1]
            result["elo"] = {fis: round(elo) for fis, elo in history["lists"][-1].items()}
    return result


def individual_ranks(connection: sqlite3.Connection, rounds: list[dict]) -> dict[str, dict[int, int]]:
    """{codex: {fis_code: final rank}} of the individual competitions of an event (its rounds in order)."""
    out = {}
    for codex in dict.fromkeys(r["codex"] for r in rounds if r["round_type"] == "W" and r["codex"]):
        ranks = api.codex_ranks(connection, [r for r in rounds if r["codex"] == codex and r["round_type"] == "W"])
        if ranks and len(set(ranks.values())) >= 0.7 * len(ranks):   # a team competition: shared ranks
            out[codex] = ranks
    return out


def upcoming(connection: sqlite3.Connection, gender: str, rounds: list[dict]) -> list[dict]:
    """[{codex, date, time, team}] of the competitions of the event without a round yet (FIS calendar); time: at the place,
    from the start list, before it from the program of the FIS. Also cancelled ones: the page shows those from today on."""
    codexes = sorted({r["codex"] for r in rounds if r["codex"]})
    jumped = {r["codex"] for r in rounds if r["round_type"] == "W"}
    try:
        planned = _dicts(connection, "SELECT DISTINCT b.codex, b.date, b.eventid FROM calendar a JOIN calendar b ON b.eventid = a.eventid "
                         f"AND b.gender = ? WHERE a.codex IN ({_marks(codexes)}) AND b.cat1 <> 'QUA' ORDER BY b.date, b.codex", (gender, *codexes))
        found = []
        for race in planned:
            program = _dicts(connection, "SELECT DISTINCT p.time, p.team FROM event_program p JOIN calendar k ON k.codex = p.codex WHERE k.eventid = ? "
                             "AND p.date = ? AND p.type = 'W' AND p.gender IN (?, '') ORDER BY p.time", (race["eventid"], race["date"], gender))
            same_day = [p["codex"] for p in planned if p["date"] == race["date"]]
            row = program[same_day.index(race["codex"])] if len(program) == len(same_day) else {"time": None, "team": None}
            printed = _dicts(connection, "SELECT starts, individual FROM start_list WHERE codex = ? AND kind = 'W'", (race["codex"],))
            clock = json.loads(printed[0]["starts"] or "{}").get("W") if printed else None
            if race["codex"] not in jumped:
                found.append({"codex": race["codex"], "date": race["date"], "time": clock or row["time"],
                              "team": not printed[0]["individual"] if printed else bool(row["team"])})
        return found
    except sqlite3.OperationalError:   # an older database without the programs
        return []


def start_field(connection: sqlite3.Connection, gender: str, rounds: list[dict], individual) -> dict | None:
    """{"kind", "jumpers"}: the start list of the first qualification (also those who did not qualify or start), so all own
    jumpers are placed in the same field; without a qualification that of the first individual competition (individual: the
    codexes with a result). From the jumps of the round, before it is jumped from the PDF; None: neither yet."""
    lists = start_lists.of_event(connection, sorted({r["codex"] for r in rounds if r["codex"]}), gender)
    jumped = lambda kind, codexes=None: next((sorted(f for f in golf._round_rows(connection, r["round_id"]) if f) for r in rounds
                                              if r["round_type"] == kind and (codexes is None or r["codex"] in codexes)), None)
    printed = lambda kind: next((sorted(f for f in s["jumpers"] if f) for s in lists if s["kind"] == kind and (kind == "Q" or s["individual"])), None)
    for kind, jumpers in (("Q", jumped("Q") or printed("Q")), ("W", jumped("W", individual) or printed("W"))):
        if jumpers:
            return {"kind": kind, "jumpers": jumpers}
    return None


def _history(connection: sqlite3.Connection, gender: str, first_day: str, weeks: int, store) -> dict:
    """The weekly SJELO lists up to the Sunday before the first round."""
    first = date.fromisoformat(first_day)
    sunday = first - timedelta(days=first.isoweekday())
    return tournament.elo_history(connection, gender, tournament.DEFAULT_MODE, (sunday - timedelta(weeks=weeks)).isoformat(),
                                  sunday.isoformat(), "week", store, limit=5000)


def wind(connection: sqlite3.Connection, comp_id: int) -> dict:
    """{round_id: {wind, wpts, slope}}: the medians of the round and the metres per m/s of the event (api.wind_slope);
    {}: too few jumps or almost the same wind for all."""
    comp = api.competition(connection, comp_id)
    slope = api.wind_slope(comp["rounds"], comp["hill"])
    out = {}
    for r in comp["rounds"] if slope is not None else []:
        median = api.round_medians(r["jumps"])
        if median["count"] >= 10 and median["wind"] is not None and median["wpts"] is not None:
            out[r["round_id"]] = {"wind": median["wind"], "wpts": median["wpts"], "slope": slope}
    return out


def _dicts(connection: sqlite3.Connection, sql: str, values=()) -> list[dict]:
    return [dict(r) for r in connection.execute(sql, values)]


def _marks(values) -> str:
    return ",".join("?" * len(values))


def form(connection: sqlite3.Connection, gender: str, last_day: str, fis: list[int], store=None) -> dict:
    """The SJELO of the last 10 weeks: the Sundays up to the event and its last day, nothing later (tournament.elo_history);
    rank: in the last of these lists; sjp: [rank, points] in the SJP52."""
    out = {"dates": [], "elo": {}, "rank": {}, "sjp": {}}
    if gender in ("M", "W"):
        last = date.fromisoformat(min(last_day, tournament._last_day(connection)))
        start = last - timedelta(days=FORM_DAYS)
        history = tournament.elo_history(connection, gender, tournament.DEFAULT_MODE, (start - timedelta(days=start.isoweekday() % 7)).isoformat(),
                                         last.isoformat(), "week", store, limit=5000)
        out["dates"] = history["dates"]
        out["elo"] = {j["fis_code"]: j["elo"] for j in history["jumpers"] if j["fis_code"] in set(fis)}
        out["rank"] = {j["fis_code"]: j["rank"][-1] for j in history["jumpers"] if j["fis_code"] in set(fis) and j["rank"][-1]}
        out["sjp"] = sjp52(connection, gender, last.isoformat(), fis, store)
    return out


def sjp52(connection: sqlite3.Connection, gender: str, day: str, fis: list[int], store=None) -> dict[int, list[int]]:
    """{fis_code: [rank, points]} in the SJP52 of the day (the newest day: the list of the last night, as in Lists)."""
    weekly = golf.form(connection, gender, None, store, start=tournament.first_day(connection, gender))
    if day in weekly["dates"]:
        at = weekly["dates"].index(day)
        ranks, points = weekly["golf"][at], weekly["golf_points"][at]
        return {f: [ranks[f], points[f]] for f in fis if f in ranks and f in points}
    rows = golf.golf(connection, gender, day, None, store, 7)["rows"]
    return {r["fis_code"]: [r["rank"], r["total"]] for r in rows if r["fis_code"] in fis}


def cup_over(connection: sqlite3.Connection, cup: str, gender: str, season: str, day: str) -> bool:
    """No competition of the cup in the CUP_DAYS up to the day, and none later in this season (held or in the calendar)."""
    kinds = rankings.PDF_CATEGORIES[cup]
    days = {r["date"] for r in connection.execute(
        f"SELECT DISTINCT r.date FROM round r JOIN competition c ON c.comp_id = r.comp_id WHERE c.gender = ? AND c.category IN ({_marks(kinds)}) "
        "AND r.round_type = 'W' AND r.date IS NOT NULL", (gender, *kinds))}
    later = {r["date"] for r in connection.execute(
        f"SELECT DISTINCT date FROM calendar WHERE gender = ? AND cat2 IN ({_marks(kinds)}) AND date > ?", (gender, *kinds, day))}
    listed = {r["date"] for r in connection.execute(   # the competitions of the standing of the FIS
        "SELECT date FROM cup_standing_event WHERE cup = ? AND gender = ? AND season = ?", (cup, gender, season))}
    start = (date.fromisoformat(day) - timedelta(days=CUP_DAYS)).isoformat()
    in_season = lambda d: standings._season_key(int(d[:4]), int(d[5:7]), cup) == season
    return not any(d and in_season(d) and d >= start for d in days | later | listed)


def cups(connection: sqlite3.Connection, gender: str, day: str, fis: list[int]) -> list[dict]:
    """Rank and points of the jumpers in the cups on the last day of the event, only cups where one of them has points and
    that are not over (cup_over). The COC has a standing of its own for summer and winter: in winter both until then."""
    out = []
    year, month = int(day[:4]), int(day[5:7])
    for cup in CUPS.get(gender, ()):
        season = standings._season_key(year, month, cup)
        seasons = [season] if cup not in ("COC", "ICOC") else list(dict.fromkeys([season, season[:4]]))
        for s in seasons:
            if cup_over(connection, cup, gender, s, day):
                continue
            found = rankings.cup_day(connection, cup, gender, s, day)
            mine = {f: found["ranks"][f] for f in fis if f in found["ranks"]}
            if mine:
                part = ("" if cup not in ("COC", "ICOC") else " Winter" if "/" in s else " Summer")
                out.append({"cup": cup, "label": cup + part, "season": s, "provisional": found["provisional"], "jumpers": mine})
    return out


def _places(listed: list[dict], nsa: str, kind: str, most: int) -> dict:
    """The places of a nation in a quota list: how many, its last jumper in it with the points ahead of the first one outside,
    and its next one outside with the points missing to the last place (None when the nation has its most places).
    WC: the allocation list; COC: the ranks up to 50 of the CRL. Equal points on the last place are in."""
    if kind == "WC":
        in_list, line_in = (lambda r: "alloc" in r), (lambda r: "alloc" in r)
        outside = [r for r in listed if "next" in r]
    else:
        in_list, line_in = (lambda r: bool(r.get("quota"))), (lambda r: r["rank"] <= rankings.CRL_TOP)
        outside = [r for r in listed if r["rank"] > rankings.CRL_TOP]
    own = [r for r in listed if in_list(r) and r["nsa"] == nsa]
    line = min((r["total"] for r in listed if line_in(r)), default=0)
    chasing = max((r["total"] for r in outside if r["nsa"] != nsa), default=0)
    person = lambda r, gap: {"fis_code": r["fis_code"], "name": r["name"], "rank": r["rank"], "points": r["total"], "gap": max(1, gap)}
    candidate = next((r for r in outside if r["nsa"] == nsa), None) if len(own) < most else None
    return {"places": len(own), "last": person(own[-1], own[-1]["total"] - chasing) if own else None,
            "next": person(candidate, line - candidate["total"]) if candidate else None}


def starting_places(connection: sqlite3.Connection, gender: str, day: str, nsas: list[str]) -> list[dict]:
    """Per nation the quota of the World Cup and (men) of the COC: valid in the period of the day (the list after the period
    before) and for the next period (the list as it stands, or stood at the end of the period)."""
    if gender not in ("M", "W"):
        return []
    resolve, _dates = rankings._resolver(rankings._wc_periods(connection, gender))
    out = []
    for kind in ("WC", "COC") if gender == "M" else ("WC",):
        season, period = resolve(day) if kind == "WC" else rankings.period_of(day)
        make = rankings.wrl if kind == "WC" else rankings.crl
        # a year ahead at most: the lists of the periods chosen
        now, then = make(connection, gender, *rankings._before(season, period)), make(connection, gender, season, period)
        if (now.get("season"), now.get("period")) != rankings._before(season, period) or (then.get("season"), then.get("period")) != (season, period):
            continue
        basic = 0 if kind == "WC" else rankings.BASIC_QUOTA
        quota = lambda data, nsa: data.get("fixed") or next((q["total"] for q in data["quota"] if q["nsa"] == nsa), basic)
        rows = []
        for nsa in nsas:
            places = _places(then["rows"], nsa, kind, then["rules"]["per_nation"])
            if then.get("fixed"):   # women before 2026/27: no places by the list
                places = {"places": then["fixed"], "last": None, "next": None}
            rows.append({"nsa": nsa, "now": quota(now, nsa), "then": quota(then, nsa), **places})
        out.append({"kind": kind, "label": rankings.ROMAN[period - 1], "season": season, "rows": rows, "progress": then["progress"],
                    "top": then["rules"]["top"], "per_nation": then["rules"]["per_nation"], "basic": basic})
    return out


def quota_cuts(connection: sqlite3.Connection, gender: str, day: str, nsas: list[str]) -> list[dict]:
    """The quota cuts from red cards of these nations known on the day and not over yet (the last date of their events)."""
    out = []
    for c in api.quota_cuts(connection, gender) if gender in ("M", "W") else []:
        days = [f"{y}-{m}-{d}" for d, m, y in re.findall(r"(\d\d)\.(\d\d)\.(\d{4})", c["quota_events"] or "")]
        if c["nsa"] in nsas and c["race_date"] <= day and (not days or max(days) >= day):
            out.append({k: c[k] for k in ("nsa", "quota_cut", "quota_events", "name", "fis_code")})
    return out


def card_risk(connection: sqlite3.Connection, day: str, fis: list[int]) -> dict[int, dict]:
    """{fis_code: the cards in force on the day}: yellow (its last day: the next card is red), red (last day), the suspension."""
    out: dict[int, dict] = {}
    for c in cards.all_cards(connection):
        if c["fis_code"] not in fis or not c["race_date"] <= day <= (c["valid_until"] or ""):
            continue
        over = rankings._superseded_day(c["superseded_by"])
        if c["card"] == "Yellow" and over and over <= day:
            continue
        mine = out.setdefault(c["fis_code"], {})
        key = "yellow" if c["card"] == "Yellow" else "red"
        mine[key] = max(mine.get(key, ""), c["valid_until"])
        if key == "red" and c.get("provisional"):
            mine["provisional"] = True
        if key == "red" and c.get("suspension_status") == "Running":
            mine["suspended"] = {"level": c.get("suspension_level"), "count": c.get("suspension_count"), "from": c.get("start_from")}
    return out


def more(connection: sqlite3.Connection, comp_id: int, fis: list[int], nsas: list[str], store=None) -> dict | None:
    """Event > Team, below the event itself: form, cup standings, starting places, cards of these jumpers."""
    rows = _dicts(connection, "SELECT * FROM competition WHERE comp_id = ?", (comp_id,))
    if not rows:
        return None
    comp = rows[0]
    days = [r["date"] for r in _dicts(connection, "SELECT date FROM round WHERE comp_id = ? AND date IS NOT NULL", (comp_id,))] or [comp["date"]]
    last = max(days)
    return {"day": last, "form": form(connection, comp["gender"], last, fis, store), "cups": cups(connection, comp["gender"], last, fis),
            "places": starting_places(connection, comp["gender"], last, nsas), "cuts": quota_cuts(connection, comp["gender"], last, nsas),
            "cards": card_risk(connection, last, fis)}
