"""Event page › Team: what the page cannot compute from the jumps of the event itself.

ranks: the final ranks of its individual competitions as in the result list (api.codex_ranks);
elo: the SJELO of the jumpers in the last weekly list (Sunday) before the event, for the place expected;
wind: per round what the wind luck needs (medians, metres per m/s of the event).
more: the own jumpers beyond the event: form, earlier results on the hill, starting places, cards, selection.
"""
from __future__ import annotations

import re
import sqlite3
from collections import defaultdict
from datetime import date, timedelta

from . import api, cards, rankings, swiss_ski, tournament

RESULTS = 5          # last results of the form
FORM_WEEKS = 12      # weekly lists of the form
HILL_RESULTS = 6     # earlier results per jumper on the hill
HILL_EVENTS = 5      # earlier events on the hill with their gates and wind


def team(connection: sqlite3.Connection, comp_id: int, store=None) -> dict | None:
    """{"ranks": {codex: {fis_code: rank}}, "elo": {fis_code: SJELO}, "elo_date"}; None: no such event."""
    row = connection.execute("SELECT gender FROM competition WHERE comp_id = ?", (comp_id,)).fetchone()
    if row is None:
        return None
    gender = dict(row)["gender"]
    rounds = [dict(r) for r in connection.execute(
        "SELECT round_id, round_type, date, codex FROM round WHERE comp_id = ? ORDER BY round_no", (comp_id,))]
    result = {"ranks": {}, "elo": {}, "elo_date": None, "wind": wind(connection, comp_id)}
    for codex in dict.fromkeys(r["codex"] for r in rounds if r["round_type"] == "W" and r["codex"]):
        ranks = api.codex_ranks(connection, [r for r in rounds if r["codex"] == codex and r["round_type"] == "W"])
        if ranks and len(set(ranks.values())) >= 0.7 * len(ranks):   # a team competition: shared ranks
            result["ranks"][codex] = ranks
    days = [r["date"] for r in rounds if r["date"]]
    if gender in ("M", "W") and days:
        history = _history(connection, gender, min(days), 2, store)
        if history["dates"]:
            result["elo_date"] = history["dates"][-1]
            result["elo"] = {fis: round(elo) for fis, elo in history["lists"][-1].items()}
    return result


def _history(connection: sqlite3.Connection, gender: str, first_day: str, weeks: int, store) -> dict:
    """The weekly SJELO lists up to the Sunday before the first round."""
    first = date.fromisoformat(first_day)
    sunday = first - timedelta(days=first.isoweekday())
    return tournament.elo_history(connection, gender, tournament.DEFAULT_MODE, (sunday - timedelta(weeks=weeks)).isoformat(),
                                  sunday.isoformat(), "week", store, limit=5000)


def wind(connection: sqlite3.Connection, comp_id: int) -> dict:
    """{round_id: {wind, wpts, slope}}: the medians of the round, and the metres per m/s of wind: one value for the event.
    Each jumper is compared with himself (his jumps less his own mean), then with the round: the better ones jump later, in
    another wind, and a plain trend over the wind takes their strength for the wind (110 events checked 2026-12-29: 0.6 instead
    of 1.4 m per m/s uncertain). {}: fewer than 60 jumps or almost the same wind for all."""
    comp = api.competition(connection, comp_id)
    meter = (comp["hill"] or {}).get("pts_per_m")
    if not meter:
        return {}
    jumps, own = [], defaultdict(list)
    for r in comp["rounds"]:
        for j in r["jumps"]:
            if j["status"] not in api.NOT_JUMPED and j.get("wind") is not None and j.get("distance") and j["fis_code"]:
                point = (j["wind"], j["distance"] + (j["gate_pts"] or 0) / meter)
                jumps.append((r["round_id"], j["fis_code"], point))
                own[j["fis_code"]].append(point)
    mean = lambda points: tuple(sum(p[k] for p in points) / len(points) for k in (0, 1))
    usual = {fis: mean(points) for fis, points in own.items() if len(points) > 1}
    by_round = defaultdict(list)
    for round_id, fis, (x, y) in jumps:
        if fis in usual:
            by_round[round_id].append((x - usual[fis][0], y - usual[fis][1]))
    sxx, sxy, n = 0.0, 0.0, 0
    for points in by_round.values():
        if len(points) >= 10:
            mx, my = mean(points)
            sxx += sum((x - mx) ** 2 for x, _ in points)
            sxy += sum((x - mx) * (y - my) for x, y in points)
            n += len(points)
    if n < 60 or sxx / n < 0.01:
        return {}
    slope = round(min(15.0, max(0.0, sxy / sxx)), 2)
    out = {}
    for r in comp["rounds"]:
        median = api.round_medians(r["jumps"])
        if median["count"] >= 10 and median["wind"] is not None and median["wpts"] is not None:
            out[r["round_id"]] = {"wind": median["wind"], "wpts": median["wpts"], "slope": slope}
    return out


def _dicts(connection: sqlite3.Connection, sql: str, values=()) -> list[dict]:
    return [dict(r) for r in connection.execute(sql, values)]


def _marks(values) -> str:
    return ",".join("?" * len(values))


def results(connection: sqlite3.Connection, fis: list[int], before: str, count: int, comps: list[int] | None = None) -> dict[int, list[dict]]:
    """{fis_code: his last results before the day, the newest first}: the final rank of the individual competitions, or DSQ,
    DNS, NPS, NQ (not qualified). comps: only these events."""
    if not fis or comps == []:
        return {}
    where = f" AND r.comp_id IN ({_marks(comps)})" if comps else ""
    rows = _dicts(connection, "SELECT r.round_id, r.round_no, r.round_type, r.date, r.codex, r.comp_id, c.category, c.place, c.hill_label, "
                  "j.fis_code, j.status FROM jump j JOIN round r ON r.round_id = j.round_id JOIN competition c ON c.comp_id = r.comp_id "
                  f"WHERE j.fis_code IN ({_marks(fis)}) AND r.round_type IN ('W', 'Q') AND r.codex IS NOT NULL AND r.date < ?{where} "
                  "ORDER BY r.date DESC, r.round_no DESC", (*fis, before, *(comps or ())))
    by_codex: dict = defaultdict(list)
    for r in rows:
        by_codex[r["codex"]].append(r)
    out: dict[int, list[dict]] = {f: [] for f in fis}
    for codex, mine in by_codex.items():   # the newest first
        needy = {r["fis_code"] for r in mine if len(out[r["fis_code"]]) < count}
        if not needy:
            continue
        rounds = _dicts(connection, "SELECT round_id, date, codex, round_type FROM round WHERE codex = ? AND comp_id = ? AND round_type = 'W' "
                        "ORDER BY round_no", (codex, mine[0]["comp_id"]))
        ranks = api.codex_ranks(connection, rounds) if rounds else {}
        if ranks and len(set(ranks.values())) < 0.7 * len(ranks):   # a team competition
            continue
        for f in needy:
            own = [r for r in mine if r["fis_code"] == f]   # his last round first
            status = own[0]["status"]
            if f not in ranks:
                if status == "Not Qualified":
                    status = "NQ"
                elif status not in api.NOT_JUMPED:
                    continue   # qualified (the competition has another codex), or no rank in the list
            head = own[0]
            out[f].append({"rank": ranks.get(f), "status": None if f in ranks else status, "date": head["date"], "comp_id": head["comp_id"],
                           "category": head["category"], "place": head["place"], "hill": head["hill_label"]})
    return out


def hill(connection: sqlite3.Connection, comp: dict, first_day: str, fis: list[int]) -> dict:
    """Earlier events on this hill (the same place, HS within 5 m: rebuilt or measured again): the results of the jumpers,
    their longest jump, and the gates and the wind of the last events of the gender."""
    size = re.search(r"HS ?(\d+)", str(comp["hill_label"] or ""))
    if not size:
        return {"results": {}, "best": {}, "events": []}
    same = []
    for c in _dicts(connection, "SELECT comp_id, name, date, gender, category, hill_label FROM competition WHERE place = ? AND comp_id <> ? "
                    "AND date < ? ORDER BY date DESC", (comp["place"], comp["comp_id"], first_day)):
        other = re.search(r"HS ?(\d+)", str(c["hill_label"] or ""))
        if other and abs(int(other[1]) - int(size[1])) <= 5:
            same.append(c)
    ids = [c["comp_id"] for c in same]
    best = {}
    if ids and fis:
        for r in _dicts(connection, f"SELECT j.fis_code, MAX(j.distance) AS distance FROM jump j JOIN round r ON r.round_id = j.round_id WHERE "
                        f"r.comp_id IN ({_marks(ids)}) AND j.fis_code IN ({_marks(fis)}) AND COALESCE(j.status, '') NOT IN ('DNS', 'NPS', 'DSQ') "
                        "GROUP BY j.fis_code", (*ids, *fis)):
            if r["distance"]:
                best[r["fis_code"]] = r["distance"]
    events = []
    for c in [c for c in same if c["gender"] == comp["gender"]][:HILL_EVENTS]:
        r = _dicts(connection, "SELECT MIN(j.gate) AS gate_low, MAX(j.gate) AS gate_high, MIN(j.wind) AS wind_low, MAX(j.wind) AS wind_high FROM jump j "
                   "JOIN round r ON r.round_id = j.round_id WHERE r.comp_id = ? AND r.round_type = 'W' "
                   "AND COALESCE(j.status, '') NOT IN ('DNS', 'NPS')", (c["comp_id"],))[0]
        events.append({"comp_id": c["comp_id"], "date": c["date"], "category": c["category"], "hill": c["hill_label"], **r})
    return {"results": results(connection, fis, first_day, HILL_RESULTS, ids), "best": best, "events": events}


def form(connection: sqlite3.Connection, gender: str, first_day: str, fis: list[int], store=None) -> dict:
    """The weekly SJELO before the event (chained, tournament.elo_history) and the last results."""
    out = {"dates": [], "elo": {}, "results": results(connection, fis, first_day, RESULTS)}
    if gender in ("M", "W"):
        history = _history(connection, gender, first_day, FORM_WEEKS, store)
        out["dates"] = history["dates"]
        out["elo"] = {j["fis_code"]: j["elo"] for j in history["jumpers"] if j["fis_code"] in set(fis)}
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
        quota = lambda data, nsa: next((q["total"] for q in data["quota"] if q["nsa"] == nsa), basic)
        rows = []
        for nsa in nsas:
            places = _places(then["rows"], nsa, kind, then["rules"]["per_nation"])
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


def selections(connection: sqlite3.Connection, gender: str, day: str, fis: list[int]) -> list[dict]:
    """Swiss jumpers: what of the guidelines of Swiss-Ski they meet today, for the lists the day belongs to."""
    out = []
    for part in ("wsc", "jwsc", "squads"):
        rules = swiss_ski.LISTS[part]
        if gender not in ("M", "W") or not rules["start"] <= day <= rules["end"]:
            continue
        rows = swiss_ski.selection(connection, part)["genders"][gender]["rows"]
        out.append({"part": part, "born": rules.get("born"),
                    "jumpers": {r["fis_code"]: {"state": r["state"], "squad": r["reached"] if part == "squads" else None,
                                                "now": r["squad"]} for r in rows if r["fis_code"] in fis}})
    return out


def more(connection: sqlite3.Connection, comp_id: int, fis: list[int], nsas: list[str], store=None) -> dict | None:
    """Event > Team, below the event itself: form, hill, starting places, cards, selection of these jumpers."""
    rows = _dicts(connection, "SELECT * FROM competition WHERE comp_id = ?", (comp_id,))
    if not rows:
        return None
    comp = rows[0]
    days = [r["date"] for r in _dicts(connection, "SELECT date FROM round WHERE comp_id = ? AND date IS NOT NULL", (comp_id,))] or [comp["date"]]
    first, last = min(days), max(days)
    swiss = {r["fis_code"] for r in _dicts(connection, f"SELECT fis_code FROM jumper WHERE nsa = 'SUI' AND fis_code IN ({_marks(fis)})", fis)} if fis else set()
    return {"day": last, "form": form(connection, comp["gender"], first, fis, store), "hill": hill(connection, comp, first, fis),
            "places": starting_places(connection, comp["gender"], last, nsas), "cuts": quota_cuts(connection, comp["gender"], last, nsas),
            "cards": card_risk(connection, last, fis),
            "selections": selections(connection, comp["gender"], last, sorted(swiss)) if swiss else []}
