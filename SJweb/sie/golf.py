"""Lists › Elo › Golf: a ranking list like the golf world ranking (OWGR), rolling over all cups.

Per individual competition (codex; team events left out):
  starters        the start list of the qualification (so also who was eliminated there), without a qualification the one
                  of the 1st competition round (since 2026-12-27; before: the ranked jumpers and the qualification of the
                  same codex), before they are there provisionally the one of the training (only Overview › Short,
                  field_strengths)
  field strength  gap = the mean Elo of its best 30 starters - the mean Elo of the best 30 jumpers of
                  the same list (the SJELO list of the Sunday before the competition, since 2026-12-27; before: the Monday, the
                  list at the end of the World Cup period before): 0 when the
                  best 30 of the world all start. The best of the world: only who jumped a competition
                  or qualification in the 10 weeks with jumping before the list, or starts here (the
                  injured stay in the Elo list for long). Against the same list since 2026-12-16: the whole
                  Elo scale sinks over the summer, with the absolute Elo the same World Cup field
                  gave 168 points in March and 83 in November
  factor          10 ** (gap / 600): the win 100 points at most (World Cup men about 80 to 99)
  points          factor * 100 * 0.92 ** (rank - 1)   (1st 100, 10th 47, 30th 8.9, 50th 1.7);
                  the qualification only (not in the competition): a competition with 0 points
                  Whole points per competition, so that the cells of the table add up
List (since 2026-12-19): the sum of the competitions of 52 weeks, all in full. A competition replaces one of
the same cup in the same week (Monday to Sunday) a year ago, the first one first, whatever the place:
Engelberg 2026 takes the place of Engelberg 2025. What is not replaced drops out when the week is over (the list of the Sunday).
Shown by World Cup periods: the one of the list's day and the 7 before; grey: in the oldest the replaced ones,
in the newest the ones after the day of an older list.
Before: the average, weighted over 40 weeks with jumping (10 in full), which reached 15 to 21 months back;
the average punished starting in the Grand Prix. The sum rewards starting often.
Backtest (2023-07 … 2026-12, the competitions of the next 8 weeks, pairs right): the sum 74.3 % men, 75.3 %
women; the best 20 (tennis) 74.4 and 75.7 %; the average of the 52 weeks 75.3 and 76.9 %.
"""
from __future__ import annotations

import pickle
import sqlite3
import threading
import zlib
from collections import defaultdict
from datetime import date, timedelta

from . import api, rankings, start_lists, tournament

CUPS = {"WC": "WC", "OWG": "WC", "WSC": "WC", "GP": "GP", "COC": "COC", "ICOC": "COC", "FC": "FC", "AC": "AC", "OPA": "AC"}
SCALE = 600          # Elo difference of the fields for a factor 10
DECAY = 0.92         # points of rank r: 100 * DECAY ** (r - 1)
WEEKS = 52           # calendar weeks in the window, all in full
PERIODS = 8          # World Cup periods shown: the running one and 7 before
FIELD = 30           # the best starters for the field strength
FORMAT = 2           # of the stored results: another one cannot be shown until the night
FIELD_RULE = "SLQ/Sunday"   # who counts for the field, the days of the lists (a change: computed again in the night)
ACTIVE = 10          # weeks with jumping: who jumped in them counts for the best of the world
_CACHE: dict = {}
# the calls stored by the nightly update (precompute): the SJP52 list of the last day, all field strengths (Field)
STORED_CALLS = ((None, 7), ("2015-01-01", 0))
def store_version() -> str:
    """Read when used: tournament may still be loading when this module is (circular import in the update)."""
    return f"{FORMAT}/{tournament.MODEL_VERSION}/{SCALE}/{DECAY}/{WEEKS}/{FIELD}/{ACTIVE}/{FIELD_RULE}"


# The web server (sets it to True): SJP52 is computed in the night only; during the day the stored results of the last
# night, also when results came in since. The update itself (sie.precompute) takes only fresh ones.
STALE_OK = [lambda: False]


def load_stored(connection: sqlite3.Connection, name: str, last: str) -> tuple:
    """(result, fresh): a result stored by sie.precompute for the state of the data (api.data_stamp); while a new
    one is on its way (STALE_OK) the older one, not fresh (not to keep in memory); (None, False): none or another version."""
    try:
        row = connection.execute("SELECT version, last_day, payload FROM precomputed WHERE name = ?", (name,)).fetchone()
    except sqlite3.Error:   # an older database without the table
        return None, False
    if not row:
        return None, False
    row = list(row.values()) if isinstance(row, dict) else row
    version, _, state = row[0].partition("#")
    fresh = row[1] == last and state == (api.data_stamp(connection) or "")
    fresh = fresh and version == store_version()
    if not (fresh or STALE_OK[0]() and version.split("/")[0] == str(FORMAT)):
        return None, False
    return pickle.loads(zlib.decompress(row[2])), fresh


def _list_day(connection: sqlite3.Connection, gender: str) -> str:
    """The last day with a list: of the last results; on the pages the one of the lists stored in the night."""
    if STALE_OK[0]():
        try:
            row = connection.execute("SELECT version, last_day FROM precomputed WHERE name = ?", (f"golf/{gender}/None/7",)).fetchone()
        except sqlite3.Error:
            row = None
        version, day = (row.values() if isinstance(row, dict) else row) if row else ("", None)
        if day and version.split("/")[0] == str(FORMAT):
            return day
    return tournament._last_day(connection)


def stored_names() -> list[str]:
    return [name for gender in ("M", "W") for name in
            (f"form/{gender}", *(f"golf/{gender}/{begin}/{compare}" for begin, compare in STORED_CALLS))]


def stored_fresh(connection: sqlite3.Connection) -> bool:
    """Everything sie.precompute stores in the database is of this state of the data and this version."""
    from . import jumper_info
    state = f"{store_version()}#{api.data_stamp(connection) or ''}"
    versions = dict(tuple(r) for r in connection.execute("SELECT name, version FROM precomputed"))
    forms = {r[0] for r in connection.execute("SELECT DISTINCT version FROM jumper_form")}
    return all(versions.get(name) == state for name in stored_names()) and forms <= {jumper_info.form_version()}


def stored_usable(connection: sqlite3.Connection) -> bool:
    """Everything the pages read is there, maybe of an older state of the data: enough until the night."""
    from . import jumper_info
    versions = dict(tuple(r) for r in connection.execute("SELECT name, version FROM precomputed"))
    forms = {r[0] for r in connection.execute("SELECT DISTINCT version FROM jumper_form")}
    return all(versions.get(name, "").split("/")[0] == str(FORMAT) for name in stored_names()) and forms <= {jumper_info.form_version()}


def save_stored(connection: sqlite3.Connection, name: str, last: str, data, state: str | None) -> None:
    """state: api.data_stamp before the computation."""
    from .db import now
    with connection:
        connection.execute("INSERT OR REPLACE INTO precomputed(name, version, last_day, payload, computed) VALUES (?,?,?,?,?)",
                           (name, f"{store_version()}#{state or ''}", last, zlib.compress(pickle.dumps(data, protocol=4), 6), now()))


def _points(rank: int) -> float:
    return 100 * DECAY ** (rank - 1)


def _events(connection: sqlite3.Connection, gender: str, start: str, end: str) -> list[dict]:
    """The individual competitions (codex) from start to end: final ranks, qualification only."""
    rows = connection.execute(
        "SELECT r.round_id, r.comp_id, r.round_no, r.round_type, r.date, r.codex, c.category, c.place, c.name, h.hs FROM round r "
        "JOIN competition c ON c.comp_id = r.comp_id LEFT JOIN hill h ON h.hill_id = c.hill_id WHERE c.gender = ? AND r.round_type IN ('W', 'Q') "
        "AND r.codex IS NOT NULL AND r.date > ? AND r.date <= ? ORDER BY r.date, r.round_no",
        (gender, (date.fromisoformat(start) - timedelta(days=7)).isoformat(), end)).fetchall()   # a qualification may be days before
    by_codex: dict = defaultdict(list)
    for r in rows:
        r = dict(r)
        if r["category"] in CUPS:
            by_codex[r["codex"]].append(r)
    events = []
    comps: dict = defaultdict(list)   # comp_id -> (1st round, event)
    for codex, rounds in by_codex.items():
        w = [r for r in rounds if r["round_type"] == "W"]
        if not w or not w[-1]["date"]:
            continue
        jumps = {r["round_id"]: [dict(j) for j in connection.execute(
            "SELECT fis_code, rank, status FROM jump WHERE round_id = ?", (r["round_id"],))] for r in rounds}
        final = [j for j in jumps[w[-1]["round_id"]] if j["rank"] is not None]
        if not final or len({j["rank"] for j in final}) < 0.7 * len(final):   # a team event: shared ranks
            continue
        # the ranks of the result list (api.rank_after_cut): DSQ in the final round from 2025/26 without a rank,
        # DNS there among the finalists, the others after them by their points (before: in the order of round 1)
        ranks = api.codex_ranks(connection, w)
        quali = {j["fis_code"] for r in rounds if r["round_type"] == "Q" for j in jumps[r["round_id"]]
                 if j["status"] in (None, "Not Qualified")} - set(ranks)
        # the start list of the 1st round: every row of it, also DNS and DSQ (_add_qualifications: the qualification)
        starters = {j["fis_code"] for j in jumps[w[0]["round_id"]]} | set(ranks)
        events.append({"codex": codex, "start": starters, "source": "R1", "date": w[-1]["date"], "cup": CUPS[rounds[0]["category"]],
                       "category": rounds[0]["category"], "place": rounds[0]["place"] or "", "hs": rounds[0]["hs"], "ranks": ranks,
                       "quali": quali, "round_id": w[-1]["round_id"]})
        comps[w[0]["comp_id"]].append((w[0], events[-1]))
    _add_qualifications(connection, [r for rounds in by_codex.values() for r in rounds if r["round_type"] == "Q"], comps)
    return sorted((e for e in events if e["date"] > start), key=lambda e: (e["date"], e["codex"]))


def _add_qualifications(connection: sqlite3.Connection, qualifications: list[dict], comps: dict) -> None:
    """The start list of an event with a qualification: all rows of the qualification (its codex is mostly another one),
    and who started without one (prequalified). A qualification belongs to the next individual competition after it, whatever
    team event is between; two before the same one (listed after its competition): the earlier one to the one of its day."""
    left = []
    for q in sorted(qualifications, key=lambda r: (r["date"], r["round_no"]), reverse=True):
        after = [(w, e) for w, e in comps.get(q["comp_id"], ()) if (w["date"], w["round_no"]) > (q["date"], q["round_no"])]
        _, event = min(after, key=lambda x: (x[0]["date"], x[0]["round_no"]), default=(None, None))
        if event and event["source"] == "R1":
            _qualified(connection, event, q)
        else:
            left.append(q)
    for q in left:
        event = next((e for w, e in comps.get(q["comp_id"], ()) if w["date"] == q["date"] and e["source"] == "R1"), None)
        if event:
            _qualified(connection, event, q)


def _round_rows(connection: sqlite3.Connection, round_id: int) -> set:
    return {dict(r)["fis_code"] for r in connection.execute("SELECT fis_code FROM jump WHERE round_id = ?", (round_id,))}


def _qualified(connection: sqlite3.Connection, event: dict, q: dict) -> None:
    rows = _round_rows(connection, q["round_id"])
    if rows:
        event["start"], event["source"] = event["start"] | rows, "Q"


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


def _start(e: dict) -> set:
    """The jumpers of the start list."""
    return set(e.get("start") or e["ranks"])


def _field(events: list[dict], history: dict, active=None, detail: bool = False) -> None:
    """e['field']: mean Elo of the best FIELD starters (the list before the competition, of the day
    e['elo_date']); e['world']: of as many best jumpers of that list (active(day): who
    counts besides the starters; None: all); e['gap']: field - world, at
    most 0 (None: too few rated starters). detail: also e['detail'], the jumpers behind the two means."""
    dates = history["dates"]
    # the lists as computed: the rounded values of the lines would move a win by a point or two
    elo_at = history.get("lists") or [
        {j["fis_code"]: j["elo"][k] for j in history["jumpers"] if j["elo"][k] is not None} for k in range(len(dates))]
    active_at = [set(elo) if active is None else active(d) & set(elo) for d, elo in zip(dates, elo_at)]
    for e in events:
        e["world"] = e["gap"] = None
        e["rated"] = e["top_in"] = 0
        k = max((i for i, d in enumerate(dates) if d < e["date"]), default=None)
        e["elo_date"] = None if k is None else dates[k]
        if k is None:
            e["field"] = None
            continue
        start = _start(e)
        values = sorted((elo_at[k][f] for f in start if f in elo_at[k]), reverse=True)[:FIELD]
        e["field"] = round(sum(values) / len(values)) if len(values) >= 10 else None
        if e["field"] is not None:
            # as many of the world as starters: a small field of the best is not above 0
            pool = active_at[k] | {f for f in start if f in elo_at[k]}
            best = sorted(pool, key=lambda f: -elo_at[k][f])[:len(values)]
            world = sum(elo_at[k][f] for f in best) / len(values)
            e["world"], e["gap"] = round(world), sum(values) / len(values) - world
            # for the tooltip: how many of the world's best start here
            e["rated"] = len(values)
            e["top_in"] = len(set(best) & start)
            if detail:
                elo = elo_at[k]
                place = {f: n for n, f in enumerate(sorted(pool, key=lambda f: -elo[f]), 1)}
                rated = sorted((f for f in start if f in elo), key=lambda f: -elo[f])
                own, others = rated[:len(values)], rated[len(values):]
                e["detail"] = {"starters": [(f, elo[f], place[f]) for f in own], "others": [(f, elo[f]) for f in others], "world": [(f, elo[f], f in start) for f in best],
                               # as good as these, but without a jump in the ACTIVE weeks
                               "absent": [(f, elo[f]) for f in sorted(elo, key=lambda f: -elo[f]) if f not in pool and elo[f] >= elo[best[-1]]],
                               "unrated": [f for f in start if f not in elo],
                               # the rank in the SJELO list, where also those not active count (place: without them)
                               "rank": {f: n for n, f in enumerate(sorted(elo, key=lambda f: -elo[f]), 1)}}


def _factor(e: dict) -> float:
    return 10 ** (e["gap"] / SCALE) if e["gap"] is not None else 0.0


def golf(connection: sqlite3.Connection, gender: str = "M", until: str | None = None, begin: str | None = None,
         store=None, compare: int = 0) -> dict:
    """The list of the day until (default the last one; compare: the moves against the list so many days before); besides the field strength of every competition from
    begin. The competitions after until, up to the end of its period, are in the table («later») but do not count."""
    last = _list_day(connection, gender)
    end = min(until or last, last)
    unit = tournament._time_units(connection, gender, "weeks")
    earliest = (_monday(end) - timedelta(weeks=WEEKS)).isoformat()   # the oldest competition that may count
    periods = tournament.period_list(connection, gender, last)
    at = next((k for k, p in enumerate(periods) if p["begin"] <= end), len(periods))
    periods = periods[at:]
    newest = max([end] + [p["day"] for p in periods[:1]])   # the end of the period of the list
    # a period begins at another date each year: one more when the window reaches further back
    shown_periods = periods[:PERIODS] + [p for p in periods[PERIODS:] if p["day"] >= earliest]
    then = (date.fromisoformat(end) - timedelta(days=compare)).isoformat()
    start = min([(_monday(then) - timedelta(weeks=WEEKS)).isoformat()] + [p["begin"] for p in shown_periods] + ([begin] if begin else []))
    key = (tournament.api._db_stamp(connection), gender, end, start, begin, compare)
    if key[0] and key in _CACHE:
        return _CACHE[key]
    if end == last and (begin, compare) in STORED_CALLS:
        stored, fresh = load_stored(connection, f"golf/{gender}/{begin}/{compare}", last)
        if stored is not None:
            if key[0] and fresh:
                _CACHE[key] = stored
            return stored
    events = _events(connection, gender, (date.fromisoformat(start) - timedelta(days=1)).isoformat(), newest)
    history = tournament.elo_history(connection, gender, tournament.DEFAULT_MODE,
                                     (date.fromisoformat(start) - timedelta(days=150)).isoformat(), newest, "week", store,
                                     limit=5000)
    _field(events, history, _starts(connection, gender, unit))
    inside = _inside(events, end)
    counts = {id(e) for e in inside}
    for e in events:
        e["factor"], e["points"] = _factor(e), _event_points(e)
        e["key"] = f"{e['cup']}|{e['date']}|{e['codex']}"
    before = _standing(_inside(events, then)) if compare else {}
    columns, rows = [], {}
    names = tournament._names(connection)
    for f, (k, total) in _standing(inside).items():
        rows[f] = {"rank": k, "fis_code": f, "name": names.get(f, ("", "", ""))[0], "nsa": names.get(f, ("", "", ""))[1],
                   "total": total, "count": sum(f in e["points"] for e in inside), "points": [], "events": {}, "ranks": {}}
        if compare:   # + up, − down, None: new in the list
            rows[f]["move"] = before[f][0] - k if f in before else None
            rows[f]["sum_change"] = total - before[f][1] if f in before else None
    for p in reversed(shown_periods):
        held = [e for e in events if p["begin"] <= e["date"] <= p["day"]]
        if len(columns) == 0 and len(shown_periods) > PERIODS and not any(id(e) in counts for e in held):
            continue   # the extra period: nothing of it counts
        for f, row in rows.items():
            row["points"].append(sum(e["points"].get(f, 0) for e in held if id(e) in counts))
            for e in held:
                if f in e["points"]:
                    row["events"][e["key"]] = e["points"][f]
                    row["ranks"][e["key"]] = e["ranks"].get(f)   # None: only the qualification
        columns.append({"label": p["label"], "from": p["begin"], "to": p["day"], "complete": p["complete"], "list": [
            {"key": e["key"], "date": e["date"], "place": e["place"], "codex": e["codex"][-4:], "cup_label": e["cup"],
             "round_id": e["round_id"], "winner": round(e["factor"] * 100), "strength": round(e["factor"] * 100, 4),
             "field": e["field"], "world": e["world"], "gap": None if e["gap"] is None else round(e["gap"], 1),
             "elo_date": e["elo_date"], "rated": e["rated"], "top_in": e["top_in"], "category": e.get("category"), "hs": e.get("hs"), "starters": len(_start(e)), "replaced": id(e) not in counts and e["date"] <= end, "later": e["date"] > end} for e in held]})
    shown = [e for e in events if e["field"] and e["date"] <= end and (not begin or e["date"] >= begin)]
    result = {"kind": "golf", "gender": gender, "until": end, "last": last,
              # the days of the lists to choose (as the weekly lines)
              "dates": tournament.list_days(connection, gender),
              "compare": compare, "compare_until": then if compare else None,
              "period_ends": history.get("period_ends", []),
              "window_start": inside[0]["date"] if inside else end,
              "rules": {"scale": SCALE, "decay": DECAY, "weeks": WEEKS,
                        "field": FIELD, "active": ACTIVE},
              "columns": columns, "rows": list(rows.values()),
              "events": [{"codex": e["codex"], "date": e["date"], "cup": e["cup"], "category": e["category"],
                          "place": e["place"], "field": e["field"], "world": e["world"], "gap": round(e["gap"]), "elo_date": e["elo_date"], "winner": round(e["factor"] * 100, 1),
                          "strength": round(e["factor"] * 100, 4), "rated": e["rated"], "top_in": e["top_in"], "starters": len(_start(e)), "source": e["source"]} for e in shown]}
    # the cards as in the World Cup list (before the cache: it adds to the competitions of the columns)
    result["card_list"] = rankings.add_cards(connection, gender, {"columns": columns}).get("card_list", {})
    if key[0]:
        _CACHE[key] = result
        while len(_CACHE) > 8:
            _CACHE.pop(next(iter(_CACHE)))
    return result


def _field_entry(e: dict, factor: float) -> dict:
    """source: the start list, Q (qualification), R1 (1st round) or T (training: provisional)."""
    points = [round(factor * _points(k)) for k in range(1, 101)]
    return {**{k: e[k] for k in ("codex", "date", "field", "world", "elo_date", "rated", "top_in", "starters", "source")},
            "winner": round(factor * 100, 1), "strength": round(factor * 100, 4), "provisional": e["source"] == "T", "points": [p for p in points if p]}


def field_strengths(connection: sqlite3.Connection, comp_id: int, store=None) -> dict:
    """Overview › Short: the field strength of the individual competitions of an event, at once (the SJP52 list
    follows in the night). Final from the start list of the qualification, without one of the 1st round (the PDF, later the
    jumps); before any of them provisional from the start list of the training. points: SJP of the ranks 1, 2, …"""
    result = {"kind": "fields", "events": [], "rules": {"scale": SCALE, "decay": DECAY, "field": FIELD, "active": ACTIVE}}
    key = (tournament.api._db_stamp(connection), "fields", comp_id)
    if key[0] and key in _CACHE:
        return _CACHE[key]
    gender, events = _field_events(connection, comp_id)
    if not gender:
        return result
    # computed in the night already (not the ones stored by an older rule: without source)
    stored = load_stored(connection, f"golf/{gender}/2015-01-01/0", "")[0] if events and all(e["ranks"] for e in events) else None
    held = {e["codex"]: e for e in stored["events"] if "source" in e} if stored else {}
    if events and all(e["codex"] in held for e in events):
        result["events"] = [_field_entry(held[e["codex"]], held[e["codex"]]["strength"] / 100) for e in events]
    elif events:
        result["events"] = [_field_entry(e, _factor(e)) for e in _with_field(connection, gender, events, store)]
    if key[0]:
        _CACHE[key] = result
        while len(_CACHE) > 8:
            _CACHE.pop(next(iter(_CACHE)))
    return result


def field_detail(connection: sqlite3.Connection, comp_id: int, store=None) -> dict:
    """Event › SJELO · Field strength: how the field strength of each individual competition comes about: the best starters and the best of
    the world with their SJELO (not rounded) of the same list, always computed from the lists (not the values of the night)."""
    gender, events = _field_events(connection, comp_id)
    names = tournament._names(connection) if events else {}
    out = []
    for e in _with_field(connection, gender, events, store, detail=True) if events else []:
        d = e["detail"]
        who = lambda f: {"fis": f, "name": names.get(f, ("", "", ""))[0], "nsa": names.get(f, ("", "", ""))[1], "rank": d["rank"].get(f)}
        out.append({**_field_entry(e, _factor(e)), "gap": round(e["gap"], 2), "unrated": len(d["unrated"]),
                    "start_list": [{**who(f), "elo": round(v, 1), "place": n} for f, v, n in d["starters"]],
                    # the rest of the start list, not in the mean; at the end the ones without a SJELO
                    "others": [{**who(f), "elo": round(v, 1)} for f, v in d["others"]]
                              + sorted(({**who(f), "elo": None} for f in d["unrated"]), key=lambda x: (x["name"] or "", x["fis"])),
                    "best": [{**who(f), "elo": round(v, 1), "starts": starts} for f, v, starts in d["world"]],
                    "absent": [{**who(f), "elo": round(v, 1)} for f, v in d["absent"]]})
    return {"kind": "field_detail", "events": out, "rules": {"scale": SCALE, "decay": DECAY, "field": FIELD, "active": ACTIVE}}


def _field_events(connection: sqlite3.Connection, comp_id: int) -> tuple:
    """(gender, the individual competitions of an event with their start lists); gender None: no cup of SJP52."""
    row = connection.execute("SELECT gender, category, place FROM competition WHERE comp_id = ?", (comp_id,)).fetchone()
    comp = dict(row) if row else None
    if not comp or comp["category"] not in CUPS or comp["gender"] not in ("M", "W"):
        return None, []
    gender = comp["gender"]
    rounds = [dict(r) for r in connection.execute(
        "SELECT round_id, round_type, date, codex FROM round WHERE comp_id = ? AND date IS NOT NULL ORDER BY date, round_no", (comp_id,))]
    codexes = sorted({r["codex"] for r in rounds if r["codex"]})
    if not codexes:
        return None, []
    jumped = {r["codex"] for r in rounds if r["round_type"] == "W"}
    before = (date.fromisoformat(rounds[0]["date"]) - timedelta(days=1)).isoformat()
    events = [e for e in _events(connection, gender, before, rounds[-1]["date"]) if e["codex"] in jumped]
    lists = start_lists.of_event(connection, codexes, gender)
    new = lambda codex, day, start, source: {"codex": codex, "date": day, "start": set(start), "ranks": {}, "quali": set(), "source": source}
    jumped_q = {r["codex"]: r for r in rounds if r["round_type"] == "Q"}
    held = {e["codex"] for e in events}
    qualified = start_lists.competitions(connection, codexes, gender, teams={
        *(jumped - held), *(s["codex"] for s in lists if s["kind"] == "W" and not s["individual"])})
    for codex, (target, day) in qualified.items():   # {codex of the qualification: its competition}
        jumpers = _round_rows(connection, jumped_q[codex]["round_id"]) if codex in jumped_q else next(
            (s["jumpers"] for s in lists if s["kind"] == "Q" and s["codex"] == codex), None)
        if jumpers and target not in jumped:
            events.append(new(target, day, jumpers, "Q"))
            held.add(target)
    events += [new(s["codex"], s["day"], s["jumpers"], "R1") for s in lists
               if s["kind"] == "W" and s["individual"] and s["day"] and s["codex"] not in jumped | held]
    if not events and not jumped and not any(s["kind"] == "W" for s in lists):
        first = next((r for r in rounds if r["round_type"] == "T"), rounds[0])
        training = next((s for s in lists if s["kind"] == "T"), None)
        start = training["jumpers"] if training else [dict(r)["fis_code"] for r in connection.execute(
            "SELECT fis_code FROM jump WHERE round_id = ?", (first["round_id"],))]
        events = [new(first["codex"], first["date"], start, "T")]
    return gender, events


def _with_field(connection: sqlite3.Connection, gender: str, events: list[dict], store=None, detail: bool = False) -> list[dict]:
    """The competitions (_field_events) with their field computed, by date; without the ones with too few rated starters."""
    days = sorted(e["date"] for e in events)
    history = tournament.elo_history(connection, gender, tournament.DEFAULT_MODE,
                                     (date.fromisoformat(days[0]) - timedelta(days=21)).isoformat(),
                                     (_monday(days[-1]) - timedelta(days=1)).isoformat(), "week", store, limit=5000)
    _field(events, history, _starts(connection, gender, tournament._time_units(connection, gender, "weeks")), detail)
    return [{**e, "starters": len(_start(e))} for e in sorted(events, key=lambda e: (e["date"], e["codex"])) if e["field"] is not None]


CALCULATION = ("field", "world", "elo_date", "rated", "top_in", "starters")   # of a field strength


def strengths(connection: sqlite3.Connection, gender: str = "M", store=None) -> dict:
    """Jumper › Jumps, column SJP: {codex: field strength in %} of all competitions since 2015, of the last night
    (newer ones: field_strengths of their event); events, for the bar of the event: {comp_id: [codex and date of its competitions]}."""
    begin, compare = STORED_CALLS[1]
    data = golf(connection, gender, None, begin, store, compare)
    values = {e["codex"]: e.get("strength", e["winner"]) for e in data["events"]}
    parts = {e["codex"]: [e.get(k) for k in CALCULATION] for e in data["events"] if "rated" in e}   # for the tooltip
    events: dict = defaultdict(list)
    for r in connection.execute("SELECT r.comp_id, r.codex, MAX(r.date) AS date FROM round r JOIN competition c ON c.comp_id = r.comp_id "
                                "WHERE c.gender = ? AND r.round_type = 'W' GROUP BY r.comp_id, r.codex ORDER BY date, r.codex", (gender,)):
        r = dict(r)
        if r["codex"] in values:
            events[r["comp_id"]].append({"codex": r["codex"], "date": r["date"]})
    return {"kind": "strengths", "gender": gender, "last": data["last"], "decay": DECAY, "strengths": values, "events": events,
            "parts": parts, "part_names": CALCULATION}


def _monday(day: str) -> date:
    d = date.fromisoformat(day)
    return d - timedelta(days=d.weekday())


def _inside(events: list[dict], end: str) -> list[dict]:
    """The competitions (by date) that count in the list of the day end: the 52 weeks before its week and
    that week itself, in which each competition replaces one of the same cup of the same week a year ago. The list
    of a Sunday: the week is over, what was not replaced drops out."""
    monday = _monday(end)
    old, after = (monday - timedelta(weeks=WEEKS)).isoformat(), (monday - timedelta(weeks=WEEKS - 1)).isoformat()
    if date.fromisoformat(end).weekday() == 6:
        return [e for e in events if after <= e["date"] <= end]
    fresh = defaultdict(int)
    for e in events:
        if monday.isoformat() <= e["date"] <= end:
            fresh[e["cup"]] += 1
    inside = []
    for e in events:
        if not old <= e["date"] <= end:
            continue
        if e["date"] < after and fresh[e["cup"]]:
            fresh[e["cup"]] -= 1
            continue
        inside.append(e)
    return inside


def _event_points(e: dict) -> dict:
    """{fis_code: whole points} of a competition; the qualification only: 0."""
    factor = _factor(e)
    return {**{f: 0 for f in e["quali"]}, **{f: round(factor * _points(r)) for f, r in e["ranks"].items()}}


def _standing(inside: list[dict]) -> dict:
    """{fis_code: (rank, points)}: the sum over the competitions that count, the best first; equal sums:
    equal rank."""
    total = defaultdict(int)
    for e in inside:
        for f, p in (e.get("points") or _event_points(e)).items():
            total[f] += p
    out, before, rank = {}, None, 0
    for k, f in enumerate(sorted((f for f in total if total[f] > 0), key=lambda f: -total[f]), 1):
        rank = rank if total[f] == before else k
        before = total[f]
        out[f] = (rank, total[f])
    return out


_FORM: dict = {}
_FORM_LOCK = threading.Lock()   # several visitors after an update: one computes, the others wait for the result


def form(connection: sqlite3.Connection, gender: str = "M", until: str | None = None, store=None,
         start: str | None = None) -> dict:
    """Jumper › Info › Form: the Elo rank and the Golf rank of every jumper each Sunday from start
    (default a year back) to the last day; the World Cup period ends for the lines."""
    end = until or _list_day(connection, gender)
    start = start or (date.fromisoformat(end) - timedelta(days=364)).isoformat()
    with _FORM_LOCK:
        key = (tournament.api._db_stamp(connection), gender, end, start)
        if not (key[0] and key in _FORM):
            stored, fresh = (load_stored(connection, f"form/{gender}", end)
                             if until is None and start == tournament.first_day(connection, gender) else (None, False))
            if stored is None:
                return _form(connection, gender, end, start, store, key)
            if key[0] and fresh:
                _FORM[key] = stored
                while len(_FORM) > 2:
                    _FORM.pop(next(iter(_FORM)))
            return stored
        return _FORM[key]


def _form(connection: sqlite3.Connection, gender: str, end: str, start: str, store, key: tuple) -> dict:
    elo = tournament.elo_history(connection, gender, tournament.DEFAULT_MODE, start, end, "week", store, limit=5000)
    dates = elo["dates"]
    unit = tournament._time_units(connection, gender, "weeks")
    first = (_monday(dates[0]) - timedelta(weeks=WEEKS)).isoformat()
    events = _events(connection, gender, (date.fromisoformat(first) - timedelta(days=1)).isoformat(), end)
    history = tournament.elo_history(connection, gender, tournament.DEFAULT_MODE,
                                     (date.fromisoformat(first) - timedelta(days=150)).isoformat(), end, "week", store,
                                     limit=5000)
    _field(events, history, _starts(connection, gender, unit))
    for e in events:
        e["points"] = _event_points(e)
    standings = [_standing(_inside(events, d)) for d in dates]
    golf_ranks = [{f: r for f, (r, _p) in s.items()} for s in standings]
    result = {"kind": "form", "gender": gender, "dates": dates, "period_ends": elo["period_ends"],
              "elo": {j["fis_code"]: j["rank"] for j in elo["jumpers"]},
              "elo_points": {j["fis_code"]: j["elo"] for j in elo["jumpers"]},   # Jumper › Overview
              "elo_lists": elo["lists"],   # not rounded (all_rankings)
              "golf": golf_ranks, "golf_points": [{f: p for f, (_r, p) in s.items()} for s in standings], "rated": elo["rated"], "golf_rated": [len(g) for g in golf_ranks]}
    if key[0]:
        _FORM[key] = result
        while len(_FORM) > 2:   # both genders
            _FORM.pop(next(iter(_FORM)))
    return result


def lines(connection: sqlite3.Connection, gender: str = "M", what: str = "golf", day: str | None = None,
          nsas=(), chosen=(), store=None, limit: int = 10, both: bool = False) -> dict:
    """The weekly lists since the first round as lines (Lists › SJ Ranking): what = golf (SJP52) or elo (SJELO).
    Jumpers: the chosen ones, else the best limit of the nations nsas (none: of all) in the list of day
    (default the last one); both: these best and then the chosen ones; index: every jumper with a value, for the choice."""
    data = form(connection, gender, None, store, start=tournament.first_day(connection, gender))
    dates = data["dates"]
    at = max((k for k, d in enumerate(dates) if not day or d <= day), default=0)
    if what == "elo":
        values, ranks = data["elo_points"], data["elo"]
        now = {f: v[at] for f, v in values.items() if v[at] is not None}
        newest = {f: next((x for x in reversed(v) if x is not None), 0) for f, v in values.items()}
        series = lambda f: (values.get(f, [None] * len(dates)), ranks.get(f, [None] * len(dates)))
    else:
        now = data["golf_points"][at] if dates else {}
        newest = {f: p for points in data["golf_points"] for f, p in points.items()}
        series = lambda f: ([p.get(f) for p in data["golf_points"]], [r.get(f) for r in data["golf"]])
    names = tournament._names(connection)
    name = lambda f: names.get(f, ("", "", ""))
    shown = []
    if both or not chosen:
        shown = sorted((f for f in now if not nsas or name(f)[1] in nsas), key=lambda f: -now[f])[:limit]
    shown += [f for f in chosen if f in newest and f not in shown]
    jumpers = []
    for f in shown:
        value, rank = series(f)
        jumpers.append({"fis_code": f, "name": name(f)[0], "nsa": name(f)[1], "value": value, "rank": rank})
    return {"kind": "lines", "what": what, "gender": gender, "dates": dates, "period_ends": data["period_ends"],
            "rated": data["rated"] if what == "elo" else data["golf_rated"], "jumpers": jumpers,
            "index": [[f, name(f)[0], name(f)[1]] for f in sorted(newest, key=lambda f: -newest[f])]}


def jumper_form(connection: sqlite3.Connection, fis_code: int, gender: str = "M", store=None) -> dict:
    """form() for one jumper: dates, his Elo and Golf rank per date, the number ranked, the period ends."""
    data = form(connection, gender, None, store)
    return {"kind": "form", "gender": gender, "fis_code": fis_code, "dates": data["dates"],
            "period_ends": data["period_ends"], "elo": data["elo"].get(fis_code, [None] * len(data["dates"])),
            "golf": [g.get(fis_code) for g in data["golf"]], "rated": data["rated"], "golf_rated": data["golf_rated"]}
