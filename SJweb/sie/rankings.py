"""Ranking lists of the FIS by periods, computed from the cup standings
(sie.standings, table cup_standing), for the page «Lists»: the Continental
Ranking List (CRL, women ICRL), the World Ranking List (WRL) with the World
Cup allocation list (top 45, women also 35), the list of one period (the
places in the World Cup / the bonus for the COC), the season standings
(FIS Cup, Alpen Cup) and the individual result of the JWSC.

FIS rules (Continental Cup Ski Jumping Men 2026/27, art. 2.3-2.5): the CRL
is the sum of the COC points (100 ... 1) of the last 7 periods (2 summer, 5
winter); after each period its results replace those of the same period of
the season before. The top 50 of the CRL (ranks 1-50, at most 6 per nation,
nobody moves up), the top 3 of the FIS Cup period (one per nation, as
the FIS does it; the rules say only «top three») give the COC quota of the
next period: at least 4 (basic quota), at most 7 per nation. The top 3 of the
COC period (at most one per nation, World Cup rules art. 4.1) get a place
in the World Cup of the next period.
Checked against the FIS quota list for P3 2026/27 (after P2).
Women (Inter-Continental Cup rules 2026/27, art. 2.2, 2.4): the ICRL is
built the same way, its top 50 «taken into consideration»; the quota itself
is fixed: 8 per nation (no formula, no FIS Cup bonus). Older seasons of the
women's continental cup are stored as COC W: counted with the ICOC.

World Cup rules 2026/27 (men and women), art. 4.1, 4.2: the WRL is the sum of
the World Cup points of the last 5 winter periods and the Grand Prix points
of the 2 summer periods (the same 7 periods; the World Cup periods of the
rules lie inside those of the COC). The allocation list: one place per
athlete from the top of the WRL down, at most 5 per nation; a nation with 5
is skipped and the next athlete moves up until 45 (women: 35 for joint
events) are reached; equal points on the last place: all of them. Besides:
the top 3 of the COC period and of the individual JWSC, one per nation.

The periods are cut by the dates of the rules 2026/27, for every season
(the exact dates of older seasons are not known here):
P1 to 13 Sep, P2 to 25 Oct, P3 to 20 Dec, P4 to 10 Jan, P5 to 31 Jan,
P6 to 21 Feb, P7 to the end of the season.
"""

from __future__ import annotations

import json
import sqlite3
from datetime import date, timedelta

ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII"]
# the last day of P1 ... P6 (month, day); P7 to the end of the season (April)
PERIOD_ENDS = [(9, 13), (10, 25), (12, 20), (1, 10), (1, 31), (2, 21)]
CRL_CUPS = {"M": ("COC",), "W": ("ICOC", "COC")}   # women: older seasons as COC W
WRL_CUPS = ("WC", "GP")
ICOC_QUOTA = 8    # women: fixed quota per nation (I-COC rules art. 2.2)
WC_PER_NATION = 5
CRL_TOP = 50
CRL_PER_NATION = 6
FC_TOP = 3
QUOTA_MAX = 7
BASIC_QUOTA = 4   # every other nation («OTHER» of the FIS quota list)
WC_PLACES = 3     # World Cup rules art. 4.1: the top 3 of the COC period, one per nation
WC_SHOWN = 6


def season_of(day: str) -> int:
    """The season (May to April) of a date: its first year."""
    year, month = int(day[:4]), int(day[5:7])
    return year if month >= 5 else year - 1


def period_of(day: str) -> tuple[int, int]:
    """(season, period 1...7) of a date."""
    season = season_of(day)
    month, dd = int(day[5:7]), int(day[8:10])
    order = (month - 5) % 12   # May = 0 ... April = 11
    for number, (end_month, end_day) in enumerate(PERIOD_ENDS, start=1):
        end_order = (end_month - 5) % 12
        if order < end_order or (order == end_order and dd <= end_day):
            return season, number
    return season, 7


def period_dates(season: int, period: int) -> tuple[str, str]:
    """First and last day of a period (P1 from 1 May, P7 to 30 April)."""
    def day(month, dd):
        return date(season if month >= 5 else season + 1, month, dd)
    start = date(season, 5, 1) if period == 1 else None
    if start is None:
        month, dd = PERIOD_ENDS[period - 2]
        start = date.fromordinal(day(month, dd).toordinal() + 1)
    end = day(*PERIOD_ENDS[period - 1]) if period < 7 else date(season + 1, 4, 30)
    return start.isoformat(), end.isoformat()


def _wc_periods(connection: sqlite3.Connection, gender: str) -> dict:
    """{(season, period): (start, end)} of the World Cup as the FIS lists give
    them (sie.standings.import_wc_periods)."""
    try:
        return {(r["season"], r["period"]): (r["start"], r["end"]) for r in connection.execute(
            "SELECT season, period, start, end FROM ranking_period WHERE cup = 'WC' AND gender = ?", (gender,))}
    except sqlite3.OperationalError:
        return {}


def _resolver(table: dict):
    """period_of with the periods of a table where the season has them: the
    last period that began on or before the day (a day between two periods
    counts to the one before); other seasons: the dates of the rules."""
    seasons = {s for s, _ in table}

    def resolve(day: str) -> tuple[int, int]:
        season = season_of(day)
        if season not in seasons:
            return period_of(day)
        # the periods of the season; those after the last one in a FIS list (still to come): the dates of the rules
        known = max(p for s, p in table if s == season)
        starts = [(p, (table.get((season, p)) or period_dates(season, p))[0]) for p in range(1, 8)
                  if (season, p) in table or p > known]
        begun = [(start, p) for p, start in starts if start <= day]
        return (season, max(begun)[1]) if begun else (season, 1)

    def dates(season: int, period: int) -> tuple[str, str]:
        return table.get((season, period)) or period_dates(season, period)
    return resolve, dates


def _load(connection: sqlite3.Connection, cups: tuple, gender: str, resolve=None) -> tuple[dict, dict]:
    """The events of the cups ({"COC|2026/2027|3": place, date, period};
    also those still to come) and per jumper (fis_code, else name|NSA) his
    name, NSA and points per event."""
    events = {}
    marks = ",".join("?" * len(cups))
    for row in connection.execute(f"SELECT cup, season, event_no, place, date FROM cup_standing_event "
                                  f"WHERE cup IN ({marks}) AND gender = ? AND date IS NOT NULL", (*cups, gender)):
        key = f"{row['cup']}|{row['season']}|{row['event_no']}"
        events[key] = {"key": key, "cup": row["cup"], "season": row["season"], "no": row["event_no"],
                       "place": row["place"], "date": row["date"], "period": (resolve or period_of)(row["date"])}
    jumpers: dict[str, dict] = {}
    # the newest nation: of the jumper list, else of his newest standings (a change of nation: «nsa_old»)
    current = {r["fis_code"]: r["nsa"] for r in connection.execute("SELECT fis_code, nsa FROM jumper WHERE nsa IS NOT NULL")}
    rows = connection.execute(f"SELECT cup, season, name, nsa, fis_code, points FROM cup_standing "
                              f"WHERE cup IN ({marks}) AND gender = ?", (*cups, gender)).fetchall()
    rows.sort(key=lambda r: (int(r["season"][:4]), len(r["season"])))   # summer «2026» before winter «2026/2027»
    for row in rows:
        key = str(row["fis_code"]) if row["fis_code"] else f"{row['name']}|{row['nsa']}"
        jumper = jumpers.setdefault(key, {"fis_code": row["fis_code"], "name": row["name"], "nsa": row["nsa"],
                                          "events": {}, "nsas": []})
        jumper["nsa"] = current.get(row["fis_code"], row["nsa"])
        if row["nsa"] not in jumper["nsas"]:
            jumper["nsas"].append(row["nsa"])
        for number, value in json.loads(row["points"] or "{}").items():
            event = f"{row['cup']}|{row['season']}|{number}"
            if value and event in events:
                jumper["events"][event] = value
    for jumper in jumpers.values():
        old = [n for n in jumper.pop("nsas") if n != jumper["nsa"]]
        if old:
            jumper["nsa_old"] = old[-1]
    return events, jumpers


def _safe_load(connection, cups, gender, resolve=None):
    try:
        return _load(connection, cups, gender, resolve)
    except sqlite3.OperationalError:   # database without the tables yet
        return {}, {}


def _event_list(events: dict, keys, today: str) -> list[dict]:
    listed = sorted((events[k] for k in keys), key=lambda e: (e["date"], e["season"], e["no"]))
    return [{"key": e["key"], "place": e["place"], "date": e["date"], "future": e["date"] > today}
            for e in listed]


def _scored(events: dict, jumpers: dict) -> set:
    """The events with points (held)."""
    return {k for j in jumpers.values() for k in j["events"]}


def _rank_rows(rows: list[dict], key: str = "total") -> None:
    """rank (equal values: equal rank) and the rank within the nation."""
    rank = 0
    per_nation: dict[str, int] = {}
    for index, row in enumerate(rows):
        if not index or row[key] != rows[index - 1][key]:
            rank = index + 1
        row["rank"] = rank
        per_nation[row["nsa"]] = per_nation.get(row["nsa"], 0) + 1
        row["nsa_rank"] = per_nation[row["nsa"]]


def _period_ranking(events: dict, jumpers: dict, period: tuple) -> list[dict]:
    """The jumpers with points in a period, the best first; equal points: the
    more victories, then the better ranks (as the rules: the points per event
    sorted from the highest, 100 = 1st). Each with his points per event."""
    ranked = []
    for jumper in jumpers.values():
        mine = {k: v for k, v in jumper["events"].items() if events[k]["period"] == period}
        if mine:
            values = sorted(mine.values(), reverse=True)
            ranked.append((sum(values), values, jumper, mine))
    ranked.sort(key=lambda r: (-r[0], [-v for v in r[1]], r[2]["name"]))
    return [{"fis_code": j["fis_code"], "name": j["name"], "nsa": j["nsa"], "nsa_old": j.get("nsa_old"),
             "points": total, "events": mine} for total, _, j, mine in ranked]


def _best_per_nation(ranked: list[dict], count: int) -> list[dict]:
    """The best of each nation, the first `count` nations."""
    out, seen = [], set()
    for athlete in ranked:
        if athlete["nsa"] not in seen:
            seen.add(athlete["nsa"])
            out.append(athlete)
        if len(out) == count:
            break
    return out


FUTURE_DAYS = 365   # periods to choose up to one year ahead


def _choose(events: dict, scored: set, season, period, today: str, dates=period_dates):
    """The periods to choose: from the first with events up to those that
    begin within a year (also without events yet), and the chosen one
    (default: the newest that has begun)."""
    periods = {e["period"] for e in events.values()}
    if not periods:
        return [], None
    limit = (date.fromisoformat(today) + timedelta(days=FUTURE_DAYS)).isoformat()
    available = []
    s, p = min(periods)
    while dates(s, p)[0] <= limit:
        available.append((s, p))
        s, p = (s, p + 1) if p < 7 else (s + 1, 1)
    begun = [k for k in available if dates(*k)[0] <= today]
    if not begun:
        return available, None
    if season is None or period is None or (season, period) not in available:
        return available, begun[-1]
    return available, (season, period)


def _labels(available: list[tuple]) -> list[dict]:
    return [{"season": s, "period": p, "label": f"{ROMAN[p - 1]} {s}/{str(s + 1)[2:]}"} for s, p in available]


def _progress(events: dict, scored: set, period: tuple) -> dict:
    """How many events of the period are held (with points) of all."""
    keys = [k for k, e in events.items() if e["period"] == period]
    return {"done": sum(1 for k in keys if k in scored), "of": len(keys)}


def _window_list(events: dict, jumpers: dict, season: int, period: int, today: str,
                 dates=period_dates) -> tuple[list, list]:
    """The 7 periods up to this one, the oldest first (P(p+1) ... P7 of the
    season before, P1 ... Pp) with their events; per jumper the points per
    period and event, the sum, the rank and the rank within the nation."""
    window = [(season - 1, p) for p in range(period + 1, 8)] + [(season, p) for p in range(1, period + 1)]
    in_window = {k for k, e in events.items() if e["period"] in window}
    rows = []
    for jumper in jumpers.values():
        mine = {k: v for k, v in jumper["events"].items() if k in in_window}
        values = [sum(v for k, v in mine.items() if events[k]["period"] == w) for w in window]
        if sum(values):
            rows.append({"fis_code": jumper["fis_code"], "name": jumper["name"], "nsa": jumper["nsa"],
                         "nsa_old": jumper.get("nsa_old"), "points": values, "total": sum(values), "events": mine})
    rows.sort(key=lambda r: (-r["total"], r["name"]))
    _rank_rows(rows)
    columns = []
    for s, p in window:
        columns.append({"season": s, "period": p, "label": ROMAN[p - 1], "from": dates(s, p)[0],
                        "to": dates(s, p)[1],
                        "list": _event_list(events, [k for k, e in events.items() if e["period"] == (s, p)], today)})
        columns[-1]["events"] = len(columns[-1]["list"])
    return rows, columns


def _empty(kind: str, gender: str, cup: str) -> dict:
    return {"kind": kind, "gender": gender, "cup": cup, "available": [], "rows": [], "columns": []}


def crl(connection: sqlite3.Connection, gender: str = "M", season: int | None = None,
        period: int | None = None, today: str | None = None) -> dict:
    """The CRL (women: ICRL) after a period (default: the newest that has
    begun): the 7 periods with their events, per jumper the points of each
    period and event and the sum, the rank (equal sums: equal rank), the rank
    within his nation. Men: his quota place «q» (ranks up to 50, at most 6 per
    nation, nobody moves up), the quota per nation with the FIS Cup bonus
    (the best of the first 3 nations of the FIS Cup period). Women: the quota
    is fixed (8 per nation)."""
    gender = "W" if gender == "W" else "M"
    cups = CRL_CUPS[gender]
    cup = cups[0]
    today = today or date.today().isoformat()
    events, jumpers = _safe_load(connection, cups, gender)
    scored = _scored(events, jumpers)
    available, chosen = _choose(events, scored, season, period, today)
    if not chosen:
        return _empty("crl", gender, cup)
    season, period = chosen
    rows, columns = _window_list(events, jumpers, season, period, today)
    out = {"kind": "crl", "gender": gender, "cup": cup, "season": season, "period": period,
           "available": _labels(available), "columns": columns, "rows": rows,
           "progress": _progress(events, scored, chosen),
           "rules": {"top": CRL_TOP, "per_nation": CRL_PER_NATION, "fc_top": FC_TOP, "max": QUOTA_MAX,
                     "basic": BASIC_QUOTA, "fixed": ICOC_QUOTA if gender == "W" else None}}
    if gender == "W":
        out["quota"], out["fc_top"] = [], []
        return out
    # quota: the ranks up to 50, at most 6 per nation (no one moves up in
    # place of a 7th of a nation: as the FIS quota lists); q = his quota place
    per_nation: dict[str, int] = {}
    places = 0
    for row in rows:
        row["quota"] = False
        if row["rank"] > CRL_TOP:
            continue
        if per_nation.get(row["nsa"], 0) >= CRL_PER_NATION:
            row["over"] = True   # beyond the 6 of his nation
            continue
        per_nation[row["nsa"]] = per_nation.get(row["nsa"], 0) + 1
        places += 1
        row["quota"] = True
        row["q"] = places
    fc_events, fc_jumpers = _safe_load(connection, ("FC",), gender)
    fc_progress = _progress(fc_events, _scored(fc_events, fc_jumpers), chosen)
    # the best of the first 6 nations, the first 3 get +1
    fc_shown = _best_per_nation(_period_ranking(fc_events, fc_jumpers, chosen), WC_SHOWN)
    fc_top = fc_shown[:FC_TOP]
    bonus = {athlete["nsa"]: 1 for athlete in fc_top}
    quota = [{"nsa": nsa, "crl": per_nation.get(nsa, 0), "fc": bonus.get(nsa, 0),
              "total": min(QUOTA_MAX, max(BASIC_QUOTA, per_nation.get(nsa, 0) + bonus.get(nsa, 0)))}
             for nsa in set(per_nation) | set(bonus)]
    quota.sort(key=lambda q: (-q["total"], -q["crl"], q["nsa"]))
    out["quota"] = quota
    out["fc_top"] = [{**{k: a[k] for k in ("fis_code", "name", "nsa", "points")}, "place": i < FC_TOP}
                     for i, a in enumerate(fc_shown)]
    out["fc_progress"] = fc_progress
    return out


def period_list(connection: sqlite3.Connection, cup: str = "COC", gender: str = "M", season: int | None = None,
                period: int | None = None, today: str | None = None) -> dict:
    """One period of a cup (COC, ICOC, FC): its events (also those to come),
    per jumper the points per event and the sum, the best first (equal: more
    victories, better ranks); «best»: the best of his nation; «place»: the
    best of the first 3 nations (COC/ICOC: a place in the World Cup of the
    next period; FC: +1 for the COC quota of the nation)."""
    gender = "W" if gender == "W" else "M"
    cups = CRL_CUPS[gender] if cup in ("COC", "ICOC") else (cup,)
    today = today or date.today().isoformat()
    events, jumpers = _safe_load(connection, cups, gender)
    scored = _scored(events, jumpers)
    available, chosen = _choose(events, scored, season, period, today)
    if not chosen:
        return _empty("period", gender, cups[0])
    rows = _period_ranking(events, jumpers, chosen)
    for row in rows:
        row["total"] = row["points"]
    seen: set = set()
    places = 0
    for index, row in enumerate(rows):
        row["rank"] = index + 1   # equal points are decided (victories, ranks)
        row["best"] = row["nsa"] not in seen
        seen.add(row["nsa"])
        row["place"] = row["best"] and places < WC_PLACES
        places += row["place"]
    nsa_count: dict[str, int] = {}
    for row in rows:
        nsa_count[row["nsa"]] = nsa_count.get(row["nsa"], 0) + 1
        row["nsa_rank"] = nsa_count[row["nsa"]]
    s, p = chosen
    return {"kind": "period", "gender": gender, "cup": cups[0], "season": s, "period": p,
            "label": ROMAN[p - 1], "from": period_dates(s, p)[0], "to": period_dates(s, p)[1],
            "available": _labels(available), "rows": rows,
            "events": _event_list(events, [k for k, e in events.items() if e["period"] == chosen], today),
            "progress": _progress(events, scored, chosen),
            "wc": [{k: r[k] for k in ("fis_code", "name", "nsa", "points", "place")} for r in rows if r["best"]][:WC_SHOWN],
            "rules": {"places": WC_PLACES}}


def _jwsc_results(connection: sqlite3.Connection, gender: str) -> list[dict]:
    """The individual competitions of the Junior World Championships (WJC)
    of a gender, the newest first: per competition date, place and the final
    ranks (the rank of his last W round of the codex)."""
    out = []
    for comp in connection.execute("SELECT comp_id, date, place, hill_label FROM competition "
                                   "WHERE category = 'WJC' AND gender = ? ORDER BY date DESC", (gender,)).fetchall():
        rounds = connection.execute("SELECT round_id, round_no, codex, date FROM round WHERE comp_id = ? "
                                    "AND round_type = 'W' ORDER BY round_no", (comp["comp_id"],)).fetchall()
        if not rounds:
            continue
        # the individual competition: the codex with the most jumpers in its first round (a team has fewer)
        first: dict[str, dict] = {}
        for r in rounds:
            first.setdefault(r["codex"], r)
        counts = {codex: connection.execute("SELECT COUNT(*) AS n FROM jump WHERE round_id = ?",
                                            (r["round_id"],)).fetchone()["n"] for codex, r in first.items()}
        codex = max(counts, key=counts.get)
        best: dict = {}
        for r in [r for r in rounds if r["codex"] == codex]:
            for jump in connection.execute(
                    "SELECT j.fis_code, j.rank, j.total, j.nsa, j.name_pdf, p.surname, p.firstname FROM jump j "
                    "LEFT JOIN jumper p ON p.fis_code = j.fis_code WHERE j.round_id = ? AND j.rank IS NOT NULL",
                    (r["round_id"],)):
                name = f"{jump['surname']} {jump['firstname']}" if jump["surname"] else jump["name_pdf"]
                best[jump["fis_code"]] = {"fis_code": jump["fis_code"], "name": name, "nsa": jump["nsa"],
                                          "rank": jump["rank"], "total": jump["total"]}
        rows = sorted(best.values(), key=lambda r: (r["rank"], r["name"] or ""))
        if rows:
            out.append({"comp_id": comp["comp_id"], "date": rounds[0]["date"] or comp["date"],
                        "place": f"{comp['place']} {comp['hill_label'] or ''}".strip(), "codex": codex, "rows": rows})
    return out


def jwsc(connection: sqlite3.Connection, gender: str = "M", year: int | None = None) -> dict:
    """The individual result of a JWSC (default: the newest in the database)
    with the rank within the nation; «place»: the best of the first 3
    nations (a World Cup quota place for the nation until the next JWSC)."""
    gender = "W" if gender == "W" else "M"
    try:
        results = _jwsc_results(connection, gender)
    except sqlite3.OperationalError:
        results = []
    if not results:
        return {"kind": "jwsc", "gender": gender, "available": [], "rows": []}
    chosen = next((r for r in results if year and r["date"].startswith(str(year))), results[0])
    seen: dict[str, int] = {}
    places = 0
    for row in chosen["rows"]:
        seen[row["nsa"]] = seen.get(row["nsa"], 0) + 1
        row["nsa_rank"] = seen[row["nsa"]]
        row["best"] = seen[row["nsa"]] == 1
        row["place"] = row["best"] and places < WC_PLACES
        places += row["place"]
    return {"kind": "jwsc", "gender": gender, "date": chosen["date"], "place": chosen["place"],
            "codex": chosen["codex"], "available": [{"year": r["date"][:4], "label": f"{r['date'][:4]} {r['place']}"}
                                                    for r in results],
            "rows": chosen["rows"], "rules": {"places": WC_PLACES}}


def wrl(connection: sqlite3.Connection, gender: str = "M", season: int | None = None, period: int | None = None,
        top: int = 45, today: str | None = None) -> dict:
    """The WRL after a period (World Cup and Grand Prix points of the 7
    periods) with the allocation list: «alloc» = place 1 ... top (at most 5
    per nation, the next one moves up; equal points on the last place: all),
    «over» = beyond the 5 of his nation. Besides: the best of the first 3
    nations of the continental cup period and of the newest individual JWSC."""
    gender = "W" if gender == "W" else "M"
    top = 35 if gender == "W" and top == 35 else 45
    today = today or date.today().isoformat()
    resolve, dates = _resolver(_wc_periods(connection, gender))
    events, jumpers = _safe_load(connection, WRL_CUPS, gender, resolve)
    scored = _scored(events, jumpers)
    available, chosen = _choose(events, scored, season, period, today, dates)
    if not chosen:
        return _empty("wrl", gender, "WC")
    season, period = chosen
    rows, columns = _window_list(events, jumpers, season, period, today, dates)
    per_nation: dict[str, int] = {}
    places = 0
    last_total = None
    for row in rows:
        if places >= top and row["total"] != last_total:
            break
        if per_nation.get(row["nsa"], 0) >= WC_PER_NATION:
            row["over"] = True
            continue
        per_nation[row["nsa"]] = per_nation.get(row["nsa"], 0) + 1
        places += 1
        row["alloc"] = places
        last_total = row["total"]
    coc = period_list(connection, CRL_CUPS[gender][0], gender, season, period, today)
    junior = jwsc(connection, gender)
    return {"kind": "wrl", "gender": gender, "cup": "WC", "season": season, "period": period, "top": top,
            "available": _labels(available), "columns": columns, "rows": rows,
            "progress": _progress(events, scored, chosen),
            "coc": {"cup": coc.get("cup"), "label": coc.get("label"), "progress": coc.get("progress"),
                    "places": [a for a in coc.get("wc", []) if a["place"]]},
            "jwsc": {"date": junior.get("date"), "place": junior.get("place"),
                     "places": [r for r in junior["rows"] if r.get("place")]},
            "rules": {"top": top, "per_nation": WC_PER_NATION}}


def season_list(connection: sqlite3.Connection, cup: str = "FC", gender: str = "M",
                season: str | None = None, today: str | None = None) -> dict:
    """The standings of a cup in a season (FIS Cup, Alpen Cup): its events
    (also those to come), per jumper the points per event, the sum and the
    rank of the standings list, the rank within the nation."""
    gender = "W" if gender == "W" else "M"
    today = today or date.today().isoformat()
    try:
        seasons = [r["season"] for r in connection.execute(
            "SELECT DISTINCT season FROM cup_standing WHERE cup = ? AND gender = ?", (cup, gender))]
    except sqlite3.OperationalError:
        seasons = []
    if not seasons:
        return {"kind": "season", "gender": gender, "cup": cup, "available": [], "rows": []}
    seasons.sort(key=lambda s: (int(s[:4]), len(s)))
    season = season if season in seasons else seasons[-1]
    events = {}
    for row in connection.execute("SELECT event_no, place, date FROM cup_standing_event WHERE cup = ? AND gender = ? "
                                  "AND season = ? AND date IS NOT NULL", (cup, gender, season)):
        key = str(row["event_no"])
        events[key] = {"key": key, "season": season, "no": row["event_no"], "place": row["place"], "date": row["date"]}
    rows = []
    for row in connection.execute("SELECT name, nsa, fis_code, rank, total, points FROM cup_standing "
                                  "WHERE cup = ? AND gender = ? AND season = ?", (cup, gender, season)):
        points = {k: v for k, v in json.loads(row["points"] or "{}").items() if v}
        rows.append({"fis_code": row["fis_code"], "name": row["name"], "nsa": row["nsa"],
                     "total": row["total"] if row["total"] is not None else sum(points.values()), "events": points})
    rows = [r for r in rows if r["total"]]
    rows.sort(key=lambda r: (-r["total"], r["name"]))
    _rank_rows(rows)
    scored = {k for r in rows for k in r["events"]}
    return {"kind": "season", "gender": gender, "cup": cup, "season": season,
            "available": [{"season": s, "label": s} for s in reversed(seasons)], "rows": rows,
            "events": _event_list(events, list(events), today),
            "progress": {"done": sum(1 for k in events if k in scored), "of": len(events)}}
