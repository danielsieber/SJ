"""Lists › Elo › Golf: a ranking list like the golf world ranking (OWGR), rolling over all cups.

Per individual competition (codex; team events left out):
  field strength  gap = the mean Elo of its best 30 starters - the mean Elo of the best 30 jumpers of
                  the same list (the list of the World Cup period before the competition): 0 when the
                  best 30 of the world all start. The best of the world: only who jumped a competition
                  or qualification in the 10 weeks with jumping before the list, or starts here (the
                  injured stay in the Elo list for long). Against the same list since 2026-12-16: the whole
                  Elo scale sinks over the summer, with the absolute Elo the same World Cup field
                  gave 168 points in March and 83 in November
  factor          10 ** (gap / 600): the win 100 points at most (World Cup men about 80 to 99)
  points          factor * 100 * 0.92 ** (rank - 1)   (1st 100, 10th 47, 30th 8.9, 50th 1.7);
                  the qualification only (not in the competition): a competition with 0 points
List: the competitions of the last 40 weeks with jumping (a week without jumping does not age):
weight 1 up to 10 weeks, then linear to 0; points = sum(weight * points) / weight of the
competitions, at least 8 and at most 30 (golf: the average, not the sum).
Backtest (rating-test/golf.py, golf_weeks.py, 2023-07 … 2026-12, the competitions of the next 8
weeks): 75 % of the pairs right (men; Elo 77 %), the rank changes half of Elo's; the gap instead of
the absolute Elo: 75.2 % against 75.0 % (men), 76.4 % both (women).
"""
from __future__ import annotations

import sqlite3
from collections import defaultdict
from datetime import date, timedelta

from . import tournament

CUPS = {"WC": "WC", "OWG": "WC", "WSC": "WC", "GP": "GP", "COC": "COC", "ICOC": "COC", "FC": "FC", "AC": "AC", "OPA": "AC"}
SCALE = 600          # Elo difference of the fields for a factor 10
DECAY = 0.92         # points of rank r: 100 * DECAY ** (r - 1)
FULL, WINDOW = 10, 40   # weeks with jumping: full weight, window
MIN_DIV, MAX_DIV = 8, 30
FIELD = 30           # the best starters for the field strength
ACTIVE = 10          # weeks with jumping: who jumped in them counts for the best of the world
_CACHE: dict = {}


def _points(rank: int) -> float:
    return 100 * DECAY ** (rank - 1)


def _events(connection: sqlite3.Connection, gender: str, start: str, end: str) -> list[dict]:
    """The individual competitions (codex) from start to end: final ranks, qualification only."""
    rows = connection.execute(
        "SELECT r.round_id, r.round_no, r.round_type, r.date, r.codex, c.category, c.place, c.name FROM round r "
        "JOIN competition c ON c.comp_id = r.comp_id WHERE c.gender = ? AND r.round_type IN ('W', 'Q') "
        "AND r.codex IS NOT NULL AND r.date > ? AND r.date <= ? ORDER BY r.date, r.round_no", (gender, start, end)).fetchall()
    by_codex: dict = defaultdict(list)
    for r in rows:
        r = dict(r)
        if r["category"] in CUPS:
            by_codex[r["codex"]].append(r)
    events = []
    for codex, rounds in by_codex.items():
        w = [r for r in rounds if r["round_type"] == "W"]
        if not w or not w[-1]["date"]:
            continue
        jumps = {r["round_id"]: [dict(j) for j in connection.execute(
            "SELECT fis_code, rank, status FROM jump WHERE round_id = ?", (r["round_id"],))] for r in rounds}
        final = [j for j in jumps[w[-1]["round_id"]] if j["rank"] is not None]
        if not final or len({j["rank"] for j in final}) < 0.7 * len(final):   # a team event: shared ranks
            continue
        finalists = {j["fis_code"]: j["rank"] for j in final}
        first = {j["fis_code"]: j["rank"] for j in jumps[w[0]["round_id"]] if j["rank"] is not None}
        ranks = dict(finalists)
        if len(w) > 1:   # not in the final round: after the finalists in the order of round 1
            for k, f in enumerate(sorted((f for f in first if f not in finalists), key=lambda f: first[f])):
                ranks[f] = len(finalists) + k + 1
        quali = {j["fis_code"] for r in rounds if r["round_type"] == "Q" for j in jumps[r["round_id"]]
                 if j["status"] in (None, "Not Qualified")} - set(ranks)
        events.append({"codex": codex, "date": w[-1]["date"], "cup": CUPS[rounds[0]["category"]],
                       "category": rounds[0]["category"], "place": rounds[0]["place"] or "", "ranks": ranks,
                       "quali": quali})
    return sorted(events, key=lambda e: e["date"])


def _starts(connection: sqlite3.Connection, gender: str, unit):
    """active(day): the jumpers with a competition or qualification jump in the ACTIVE weeks with
    jumping up to day."""
    weeks = defaultdict(set)
    for r in connection.execute(
            "SELECT DISTINCT r.date, j.fis_code FROM jump j JOIN round r ON r.round_id = j.round_id "
            "JOIN competition c ON c.comp_id = r.comp_id WHERE c.gender IN (?, 'A') AND r.round_type IN ('W', 'Q') "
            "AND r.date IS NOT NULL AND j.fis_code IS NOT NULL AND COALESCE(j.status, '') <> 'DNS'", (gender,)):
        r = dict(r)
        weeks[unit(r["date"])].add(r["fis_code"])
    return lambda day: set().union(*(weeks.get(u, ()) for u in range(unit(day) - ACTIVE + 1, unit(day) + 1)))


def _field(events: list[dict], history: dict, active=None) -> None:
    """e['field']: mean Elo of the best FIELD starters (the list before the competition, of the day
    e['elo_date']); e['world']: of as many best jumpers of that list (active(day): who
    counts besides the starters; None: all); e['gap']: field - world, at
    most 0 (None: too few rated starters)."""
    dates = history["dates"]
    elo_at = [{j["fis_code"]: j["elo"][k] for j in history["jumpers"] if j["elo"][k] is not None} for k in range(len(dates))]
    active_at = [set(elo) if active is None else active(d) & set(elo) for d, elo in zip(dates, elo_at)]
    for e in events:
        e["world"] = e["gap"] = None
        k = max((i for i, d in enumerate(dates) if d < e["date"]), default=None)
        e["elo_date"] = None if k is None else dates[k]
        if k is None:
            e["field"] = None
            continue
        values = sorted((elo_at[k][f] for f in list(e["ranks"]) + list(e["quali"]) if f in elo_at[k]), reverse=True)[:FIELD]
        e["field"] = round(sum(values) / len(values)) if len(values) >= 10 else None
        if e["field"] is not None:
            # as many of the world as starters: a small field of the best is not above 0
            pool = active_at[k] | {f for f in list(e["ranks"]) + list(e["quali"]) if f in elo_at[k]}
            world = sum(sorted((elo_at[k][f] for f in pool), reverse=True)[:len(values)]) / len(values)
            e["world"], e["gap"] = round(world), sum(values) / len(values) - world


def _factor(e: dict) -> float:
    return 10 ** (e["gap"] / SCALE) if e["gap"] is not None else 0.0


def golf(connection: sqlite3.Connection, gender: str = "M", until: str | None = None, begin: str | None = None,
         store=None) -> dict:
    """The list of the day until; besides the field strength of every competition from begin."""
    end = until or tournament._last_day(connection)
    unit = tournament._time_units(connection, gender, "weeks")
    now = unit(end)
    # the first day still in the window (40 weeks with jumping back)
    first = date.fromisoformat(end)
    while unit((first - timedelta(days=7)).isoformat()) > now - WINDOW and first.year > 2014:
        first -= timedelta(days=7)
    start = min(first.isoformat(), begin or first.isoformat())
    key = (tournament.api._db_stamp(connection), gender, end, start)
    if key[0] and key in _CACHE:
        return _CACHE[key]
    events = _events(connection, gender, (date.fromisoformat(start) - timedelta(days=1)).isoformat(), end)
    history = tournament.elo_history(connection, gender, tournament.DEFAULT_MODE,
                                     (date.fromisoformat(start) - timedelta(days=150)).isoformat(), end, "period", store)
    _field(events, history, _starts(connection, gender, unit))
    total, weight, count, best = defaultdict(float), defaultdict(float), defaultdict(int), {}
    for e in events:
        e["factor"] = _factor(e)
        e["points"] = {f: e["factor"] * _points(r) for f, r in e["ranks"].items()}
        e["points"].update({f: 0.0 for f in e["quali"]})
        if e["date"] < first.isoformat():
            continue
        age = now - unit(e["date"])
        w = 1.0 if age <= FULL else max(0.0, (WINDOW - age) / (WINDOW - FULL))
        for f, p in e["points"].items():
            total[f] += w * p
            weight[f] += w
            count[f] += 1
            if p > best.get(f, (0,))[0]:
                best[f] = (p, e["ranks"].get(f), e["cup"], e["place"], e["date"])
    names = tournament._names(connection)
    average = {f: total[f] / min(max(weight[f], MIN_DIV), MAX_DIV) for f in total}
    rows = []
    for k, f in enumerate(sorted((f for f in average if average[f] > 0), key=lambda f: -average[f]), 1):
        b = best.get(f)
        rows.append({"rank": k, "fis_code": f, "name": names.get(f, ("", "", ""))[0], "nsa": names.get(f, ("", "", ""))[1],
                     "points": round(average[f], 2), "sum": round(total[f], 1), "weight": round(weight[f], 1),
                     "events": count[f], "best": {"points": round(b[0], 1), "rank": b[1], "cup": b[2], "place": b[3],
                                                  "date": b[4]} if b else None})
    shown = [e for e in events if e["field"] and (not begin or e["date"] >= begin)]
    result = {"kind": "golf", "gender": gender, "until": end, "window_start": first.isoformat(),
              "rules": {"scale": SCALE, "decay": DECAY, "full": FULL, "window": WINDOW, "min_div": MIN_DIV,
                        "max_div": MAX_DIV, "field": FIELD, "active": ACTIVE},
              "rows": rows,
              "events": [{"codex": e["codex"], "date": e["date"], "cup": e["cup"], "category": e["category"],
                          "place": e["place"], "field": e["field"], "world": e["world"], "gap": round(e["gap"]), "elo_date": e["elo_date"], "winner": round(e["factor"] * 100, 1),
                          "starters": len(e["ranks"]) + len(e["quali"])} for e in shown]}
    if key[0]:
        _CACHE[key] = result
        while len(_CACHE) > 8:
            _CACHE.pop(next(iter(_CACHE)))
    return result


def _window_start(unit, end: str) -> str:
    """The first day still in the window of the list of end (WINDOW weeks with jumping back)."""
    now = unit(end)
    first = date.fromisoformat(end)
    while unit((first - timedelta(days=7)).isoformat()) > now - WINDOW and first.year > 2014:
        first -= timedelta(days=7)
    return first.isoformat()


def _ranking(events: list[dict], first: str, end: str, unit) -> dict:
    """{fis_code: rank} of the Golf list of the day end (as golf(), without the details)."""
    return {f: rank for f, (rank, _points) in _standing(events, first, end, unit).items()}


def _standing(events: list[dict], first: str, end: str, unit) -> dict:
    """{fis_code: (rank, points)} of the Golf list of the day end."""
    now = unit(end)
    inside = [e for e in events if first <= e["date"] <= end]
    total, weight = defaultdict(float), defaultdict(float)
    for e in inside:
        factor = _factor(e)
        age = now - unit(e["date"])
        w = 1.0 if age <= FULL else max(0.0, (WINDOW - age) / (WINDOW - FULL))
        for f, r in e["ranks"].items():
            total[f] += w * factor * _points(r)
            weight[f] += w
        for f in e["quali"]:
            weight[f] += w
    average = {f: total[f] / min(max(weight[f], MIN_DIV), MAX_DIV) for f in total if total[f] > 0}
    return {f: (k, round(average[f], 2)) for k, f in enumerate(sorted(average, key=lambda f: -average[f]), 1)}


_FORM: dict = {}


def form(connection: sqlite3.Connection, gender: str = "M", until: str | None = None, store=None,
         start: str | None = None) -> dict:
    """Jumper › Info › Form: the Elo rank and the Golf rank of every jumper each Monday from start
    (default a year back) to the last day; the World Cup period ends for the lines."""
    end = until or tournament._last_day(connection)
    start = start or (date.fromisoformat(end) - timedelta(days=364)).isoformat()
    key = (tournament.api._db_stamp(connection), gender, end, start)
    if key[0] and key in _FORM:
        return _FORM[key]
    elo = tournament.elo_history(connection, gender, tournament.DEFAULT_MODE, start, end, "week", store, limit=5000)
    dates = elo["dates"]
    unit = tournament._time_units(connection, gender, "weeks")
    first = _window_start(unit, dates[0])
    events = _events(connection, gender, (date.fromisoformat(first) - timedelta(days=1)).isoformat(), end)
    history = tournament.elo_history(connection, gender, tournament.DEFAULT_MODE,
                                     (date.fromisoformat(first) - timedelta(days=150)).isoformat(), end, "period", store,
                                     limit=5000)
    _field(events, history, _starts(connection, gender, unit))
    standings = [_standing(events, _window_start(unit, d), d, unit) for d in dates]
    golf_ranks = [{f: r for f, (r, _p) in s.items()} for s in standings]
    result = {"kind": "form", "gender": gender, "dates": dates, "period_ends": elo["period_ends"],
              "elo": {j["fis_code"]: j["rank"] for j in elo["jumpers"]},
              "elo_points": {j["fis_code"]: j["elo"] for j in elo["jumpers"]},   # Jumper › Overview
              "golf": golf_ranks, "golf_points": [{f: p for f, (_r, p) in s.items()} for s in standings], "rated": elo["rated"], "golf_rated": [len(g) for g in golf_ranks]}
    if key[0]:
        _FORM[key] = result
        while len(_FORM) > 2:   # both genders
            _FORM.pop(next(iter(_FORM)))
    return result


def jumper_form(connection: sqlite3.Connection, fis_code: int, gender: str = "M", store=None) -> dict:
    """form() for one jumper: dates, his Elo and Golf rank per date, the number ranked, the period ends."""
    data = form(connection, gender, None, store)
    return {"kind": "form", "gender": gender, "fis_code": fis_code, "dates": data["dates"],
            "period_ends": data["period_ends"], "elo": data["elo"].get(fis_code, [None] * len(data["dates"])),
            "golf": [g.get(fis_code) for g in data["golf"]], "rated": data["rated"], "golf_rated": data["golf_rated"]}
