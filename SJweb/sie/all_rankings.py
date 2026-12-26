"""Lists › Rankings: every jumper with his points and rank in all rankings, as they stood on a day (each Monday
or the last update).

    SJELO, SJP52          the weekly lists (golf.form)
    WC, GP, COC, FC, AC   the cup standings with the competitions up to the day; COC Winter: periods III-VII.
                          The season of the day; before its first competition the final standings of the season before
    WRL                   World Cup + Grand Prix of 7 periods, the running one up to the day
    CRL                   (women: ICRL) Continental Cup of 7 periods, the running one up to the day
    U23 ... U16           the rank by SJELO among the jumpers of the age (as the FIS counts it: born in the end year
                          of the season less 23, or later); no year of birth: left out
"""

from __future__ import annotations

import sqlite3

from . import golf, rankings, tournament

AGES = (23, 20, 18, 17, 16)
WINTER = range(3, 8)


def _ranked(totals: dict) -> dict:
    """{key: [points, rank]}: the most points first, equal points: equal rank."""
    out, before, rank = {}, None, 0
    for index, key in enumerate(sorted((k for k, v in totals.items() if v), key=lambda k: -totals[k]), 1):
        if totals[key] != before:
            before, rank = totals[key], index
        out[key] = [totals[key], rank]
    return out


def _sum(jumpers: dict, keys: set) -> dict:
    return _ranked({j["fis_code"]: sum(v for k, v in j["events"].items() if k in keys)
                    for j in jumpers.values() if j["fis_code"]})


def _standing(events: dict, jumpers: dict, day: str, periods=None) -> tuple[dict, int | None]:
    """The standings of the season of the day (none held yet: of the season before) and this season."""
    scored = rankings._scored(events, jumpers)
    held = {k: rankings.season_of(e["date"]) for k, e in events.items()
            if k in scored and e["date"] <= day and (periods is None or e["period"][1] in periods)}
    now = rankings.season_of(day)
    for season in (now, now - 1):
        keys = {k for k, s in held.items() if s == season}
        if keys:
            return _sum(jumpers, keys), season
    return {}, None


def all_rankings(connection: sqlite3.Connection, gender: str = "M", until: str | None = None, store=None) -> dict:
    gender = "W" if gender == "W" else "M"
    data = golf.form(connection, gender, None, store, start=tournament.first_day(connection, gender))
    dates = data["dates"]
    if not dates:
        return {"kind": "rankings", "gender": gender, "available": [], "columns": [], "rows": []}
    at = max((k for k, d in enumerate(dates) if d <= (until or dates[-1])), default=0)
    day = dates[at]
    season = rankings.season_of(day)
    label = lambda s: None if s is None else f"{s}/{str(s + 1)[2:]}"
    lists, columns = {}, []

    def add(key: str, values: dict, **more) -> None:
        if not values and "born" not in more:
            return   # a cup without standings (women: no FIS Cup any more)
        lists[key] = values
        columns.append({"key": key, "count": len(values), **more})

    # the values of the SJELO list of the day (not chained over the weeks)
    values = data["elo_lists"][at]
    elo = {f: [round(values[f]), ranks[at]] for f, ranks in data["elo"].items() if ranks[at] and f in values}
    add("SJELO", elo)
    add("SJP52", {f: [p, data["golf"][at][f]] for f, p in data["golf_points"][at].items() if f in data["golf"][at]})

    resolve, dates_of = rankings._resolver(rankings._wc_periods(connection, gender))
    events, jumpers = rankings._safe_load(connection, rankings.WRL_CUPS, gender, resolve)
    one = lambda cup: {k: e for k, e in events.items() if e["cup"] == cup}
    world, world_season = _standing(one("WC"), jumpers, day)
    add("WC", world, season=label(world_season))

    def add_window(key: str, events: dict, jumpers: dict, period: tuple) -> None:
        """The points of the 7 periods up to this one."""
        s, p = period
        window = {(s - 1, q) for q in range(p + 1, 8)} | {(s, q) for q in range(1, p + 1)}
        add(key, _sum(jumpers, {k for k, e in events.items() if e["period"] in window and e["date"] <= day}),
            season=f"{label(s)} {rankings.ROMAN[p - 1]}")

    add_window("WRL", events, jumpers, resolve(day))
    grand_prix, summer = _standing(one("GP"), jumpers, day)
    add("GP", grand_prix, season=str(summer) if summer else None)
    coc, coc_jumpers = rankings._safe_load(connection, rankings.CRL_CUPS[gender], gender)
    for key, periods in (("COC", None), ("COC Winter", WINTER)):
        standing, of = _standing(coc, coc_jumpers, day, periods)
        add(key, standing, season=label(of))
    add_window("CRL", coc, coc_jumpers, rankings.period_of(day))
    for cup in ("FC", "AC"):
        standing, of = _standing(*rankings._safe_load(connection, (cup,), gender), day)
        add(cup, standing, season=label(of))

    births = {r["fis_code"]: r["birth_year"] for r in connection.execute("SELECT fis_code, birth_year FROM jumper")}
    for age in AGES:
        born = season + 1 - age
        young = {f: v[0] for f, v in elo.items() if (births.get(f) or 0) >= born}
        # in the order of the SJELO list (its ranks are not rounded)
        order = sorted(young, key=lambda f: elo[f][1])
        add(f"U{age}", {f: [young[f], k] for k, f in enumerate(order, 1)}, born=born)

    names = tournament._names(connection)
    printed = {j["fis_code"]: (j["name"], j["nsa"]) for j in [*coc_jumpers.values(), *jumpers.values()] if j["fis_code"]}
    rows = []
    for f in {f for values in lists.values() for f in values}:
        name = names.get(f) or printed.get(f) or (str(f), "")
        rows.append({"fis_code": f, "name": name[0], "nsa": name[1], "born": births.get(f),
                     "values": [lists[c["key"]].get(f) for c in columns]})
    rows.sort(key=lambda r: (r["values"][0][1] if r["values"][0] else 9999, r["name"]))
    return {"kind": "rankings", "gender": gender, "until": day, "dates": dates, "available": [{"season": day, "label": day}],
            "columns": columns, "rows": rows}
