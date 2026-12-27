"""Lists › Swiss-Ski selection guidelines (squads 2027/28, World Championships Falun 2027, JWSC Otepää 2027): the Swiss
jumpers who meet the criteria of Swiss-Ski, or a part of them, with the results that count.

The criteria are written here by hand from the PDFs on https://www.swiss-ski.ch/skispringen/downloads/ (October 2026).
EVERY SEASON: read the new guidelines and change LISTS (dates, years of birth, criteria, SQUADS_NOW).

A criterion (_c): parts that must all be met («2 x rank 9-15» = one part with n 2). States:
    met    all results are there
    now    met by the overall standings as they stand; decided at the end of the season only
    part   some of the results («2/3»); an overall standing alone is no part of «team top 3 and overall top 30»
Our reading where the guidelines leave it open (also on the page):
    - a better rank counts too: a 5th place also counts for «2 x rank 9-15»
    - summer: periods I and II of the FIS calendar (rankings.period_of), winter: III to VII
    - «WC / SOGP team»: team and Super Team events, no mixed teams (named separately by Swiss-Ski)
    - «until the beginning of February»: 7 February 2027
Not in the database: Ski Flying World Championships and the ski flying overall standings.
Final ranks: api.codex_ranks, as everywhere on the page. The ranks of teams: from the points of their jumpers.
"""
from __future__ import annotations

import sqlite3
from collections import defaultdict
from datetime import date

from . import api, rankings

PDF = ("https://www.swiss-ski.ch/fileadmin/user_upload/www.swiss-ski.ch/sportarten/skijumping/pdf/downloads/"
       "selektionsrichtlinien_de/Selektionsrichtlinien_Skispringen_")
CATEGORIES = {"WC": "WC", "GP": "GP", "COC": "COC", "ICOC": "COC", "FC": "FC", "AC": "AC", "OPA": "AC",
              "WSC": "WSC", "OWG": "WSC", "WJC": "WJC"}
# squads 2026/27 (Selektionen_Skispringen_2026-27_Kader.pdf, 15.04.2026)
SQUADS_NOW = {5435: "NM", 2067: "A", 6999: "A", 8309: "A", 8272: "A", 8202: "B", 7659: "B", 7657: "B", 6235: "B", 7658: "B",
              220359: "C", 219721: "C", 219738: "C"}


def _p(cups: str, hi: int, n: int = 1, lo: int = 1, event: str = "single", winter: bool = False) -> dict:
    """A part: n results of rank hi or better in one of the cups; event: single, team or mixed (team or mixed)."""
    return {"cups": cups.split(), "lo": lo, "hi": hi, "n": n, "event": event, "winter": winter}


def _s(cup: str, hi: int, lo: int = 1) -> dict:
    """A part: rank hi or better in the overall standings."""
    return {"standing": cup, "cups": [cup], "lo": lo, "hi": hi, "n": 1}


def _c(*parts: dict, summer: int | None = None, since: str | None = None, key: bool = False) -> dict:
    """A criterion; summer: at most so many results of the summer; since: results from this day on (medals of the season
    before); key: without the first part there is nothing to show."""
    return {"parts": list(parts), "summer": summer, "since": since, "key": key}


MEDAL = "2025-07-01"   # medal winners keep the national team for two years
SQUADS = {
    "W": {
        "NM": [_c(_p("WSC", 3)), _c(_p("WSC", 3), _s("WC", 30), since=MEDAL, key=True),
               _c(_p("WSC", 3, event="team"), _s("WC", 30), key=True), _c(_p("WC", 3)), _c(_s("WC", 15))],
        "A": [_c(_p("WSC", 8, lo=4)), _c(_p("WSC", 3, event="team")), _c(_p("WJC", 3)), _c(_p("WC", 8, lo=4)), _c(_p("GP", 8)),
              _c(_p("WC GP", 15, 2, lo=9)), _c(_p("WC GP", 3, event="team")), _c(_s("WC", 30, lo=16))],
        "B": [_c(_p("WSC", 30, lo=9)), _c(_p("WSC", 8, lo=4, event="team")), _c(_p("WJC", 12, lo=4)),
              _c(_p("WJC", 3, event="mixed"), _p("WJC", 30), key=True), _c(_p("WC", 30, 2, lo=16)),
              _c(_p("COC", 6, 2), summer=1), _c(_s("COC", 15))],
        "C": [_c(_p("WJC", 20, lo=13)), _c(_p("COC", 12, 2, lo=7), summer=1), _c(_s("COC", 20, lo=16)), _c(_s("AC", 30)),
              _c(_p("AC", 10, 2), summer=1)],
    },
    "M": {
        "NM": [_c(_p("WSC", 3)), _c(_p("WSC", 3), _s("WC", 30), since=MEDAL, key=True),
               _c(_p("WSC", 3, event="team"), _s("WC", 30), key=True), _c(_p("WC", 3)), _c(_s("WC", 15))],
        "A": [_c(_p("WSC", 8, lo=4)), _c(_p("WSC", 3, event="team")), _c(_p("WJC", 3)), _c(_p("WC", 8, lo=4)), _c(_p("GP", 8)),
              _c(_p("WC GP", 15, 2, lo=9)), _c(_p("WC GP", 3, event="team")), _c(_s("WC", 30, lo=16)), _c(_s("COC", 15))],
        "B": [_c(_p("WSC", 50, lo=9)), _c(_p("WSC", 8, lo=4, event="team")), _c(_p("WJC", 12, lo=4)),
              _c(_p("WJC", 3, event="mixed"), _p("WJC", 30), key=True), _c(_p("WC", 30, lo=16)),
              _c(_p("COC", 20, 2), summer=1), _c(_s("COC", 75, lo=16))],
        "C": [_c(_p("WJC", 20, lo=13)), _c(_p("COC", 30)), _c(_p("FC", 15, 2), summer=1), _c(_s("FC", 75)), _c(_s("AC", 50)),
              _c(_p("AC", 25, 2), summer=1)],
    },
}
CHAMPIONSHIPS = [_c(_p("WC", 10)), _c(_p("WC", 30, 2, lo=11)), _c(_p("GP", 20), _p("WC", 30, lo=11))]
WSC = {"W": CHAMPIONSHIPS + [_c(_p("COC", 8, 3, winter=True)), _c(_p("WJC", 8))],
       "M": CHAMPIONSHIPS + [_c(_p("COC", 20, 3, winter=True)), _c(_p("WJC", 8))]}
JWSC = {"W": [_c(_p("AC", 30, 2), summer=1), _c(_p("AC", 15, winter=True)), _c(_p("COC", 30)), _c(_p("WC GP", 30))],
        "M": [_c(_p("AC", 40, 2), summer=1), _c(_p("AC", 30, winter=True)), _c(_p("FC", 40, 2), summer=1),
              _c(_p("AC", 40), _p("FC", 40), summer=1), _c(_p("FC", 30, winter=True)), _c(_p("COC", 30)), _c(_p("WC GP", 40))]}
LISTS = {
    "squads": {"criteria": SQUADS, "season": 2026, "start": "2026-07-01", "end": "2027-03-31", "pdf": PDF + "Kader_2027-28_DE.pdf"},
    "wsc": {"criteria": WSC, "season": 2026, "start": "2026-07-01", "end": "2027-02-07", "pdf": PDF + "WM_2027_Falun_DE.pdf"},
    "jwsc": {"criteria": JWSC, "season": 2026, "start": "2026-08-01", "end": "2027-01-11", "born": (2007, 2011),
             "pdf": PDF + "JWM_2027_Otepaeae_DE.pdf"},
}
ORDER = {"met": 0, "now": 1, "part": 2}


def _dicts(connection, sql: str, values=()) -> list[dict]:
    cursor = connection.execute(sql, values)
    names = [c[0] for c in cursor.description]
    return [dict(r) if isinstance(r, (dict, sqlite3.Row)) else dict(zip(names, r)) for r in cursor.fetchall()]


def _team_ranks(connection, rounds: list[dict]) -> dict[int, int]:
    """{fis_code: rank of the team}: the teams (bib «5-1») of the last round first, by the sum of the points."""
    teams: dict = defaultdict(lambda: [0, 0.0, set()])   # last round, points, jumpers
    for number, r in enumerate(rounds, 1):
        for j in _dicts(connection, "SELECT fis_code, bib, nsa, rpts FROM jump WHERE round_id = ?", (r["round_id"],)):
            team = teams[(j["bib"] or "").split("-")[0] if "-" in (j["bib"] or "") else j["nsa"]]
            team[0] = number
            team[1] += j["rpts"] or 0
            team[2].add(j["fis_code"])
    value = lambda t: (t[0], round(t[1], 1))
    return {f: 1 + sum(value(o) > value(t) for o in teams.values()) for t in teams.values() for f in t[2]}


def results(connection: sqlite3.Connection, gender: str, start: str, end: str) -> dict[int, list[dict]]:
    """{fis_code: results} of the Swiss jumpers from start to end, by date: cup, event (single, team, mixed), rank, winter."""
    swiss = {r["fis_code"] for r in _dicts(connection, "SELECT fis_code FROM jumper WHERE nsa = 'SUI'")}
    codexes: dict = defaultdict(list)
    for r in _dicts(connection, "SELECT r.round_id, r.comp_id, r.round_no, r.date, r.codex, c.category, c.gender, c.place FROM round r "
                    "JOIN competition c ON c.comp_id = r.comp_id WHERE r.round_type = 'W' AND r.codex IS NOT NULL AND r.date >= ? "
                    "AND r.date <= ? AND c.gender IN (?, 'A') ORDER BY r.date, r.round_no", (start, end, gender)):
        if r["category"] in CATEGORIES:
            codexes[r["codex"]].append(r)
    out: dict = defaultdict(list)
    for codex, rounds in codexes.items():
        rows = _dicts(connection, "SELECT rank, bib FROM jump WHERE round_id = ? AND status IS NULL", (rounds[0]["round_id"],))
        ranked = [r["rank"] for r in rows if r["rank"] is not None]
        # a team event: bibs «5-1», no ranks of the jumpers, or shared ones
        team = sum("-" in (r["bib"] or "") for r in rows) > len(rows) / 2 or len(set(ranked)) < 0.7 * len(rows)
        mixed = rounds[0]["gender"] == "A"
        if mixed and not team:
            continue
        ranks = _team_ranks(connection, rounds) if team else api.codex_ranks(connection, rounds)
        first = rounds[-1]
        for f in swiss & set(ranks):
            out[f].append({"cup": CATEGORIES[first["category"]], "category": first["category"], "codex": codex,
                           "event": "mixed" if mixed else "team" if team else "single", "date": first["date"],
                           "place": first["place"] or "", "comp_id": first["comp_id"], "rank": ranks[f],
                           "winter": rankings.period_of(first["date"])[1] >= 3})
    return out


def _standings(connection, gender: str, season: int) -> dict:
    """{(cup, fis_code): {rank, total}}: the overall standings of the FIS (COC: the winter; FC, AC: the whole season)."""
    try:
        rows = _dicts(connection, "SELECT cup, fis_code, rank, total FROM cup_standing WHERE gender = ? AND season = ? AND nsa = 'SUI'",
                      (gender, f"{season}/{season + 1}"))
    except sqlite3.OperationalError:
        return {}
    return {("COC" if r["cup"] == "ICOC" else r["cup"], r["fis_code"]): {"rank": r["rank"], "total": r["total"]}
            for r in rows if r["fis_code"] and r["rank"]}


def evaluate(criterion: dict, mine: list[dict], standings: dict, start: str, final: bool) -> dict | None:
    """A criterion for the results of one jumper (standings: {cup: {rank, total}}); None: nothing of it."""
    have, of, shown, places, by_standing = 0, 0, [], 0, False
    limit = criterion["summer"]
    for number, part in enumerate(criterion["parts"]):
        of += part["n"]
        if "standing" in part:
            row = standings.get(part["standing"])
            if row and row["rank"] <= part["hi"]:
                have, by_standing = have + 1, True
                shown.append({"cup": part["standing"], "standing": True, **row})
            continue
        events = {"single": ("single",), "team": ("team",), "mixed": ("team", "mixed")}[part["event"]]
        good = sorted((r for r in mine if r["cup"] in part["cups"] and r["event"] in events and r["rank"] <= part["hi"]
                       and r["date"] >= (criterion["since"] or start) and (r["winter"] or not part["winter"])),
                      key=lambda r: (r["rank"], r["date"]))
        if limit is None:
            used = good[:part["n"]]
        else:   # first the winter; the summer fills up, over all parts at most «limit»
            used = [r for r in good if r["winter"]][:part["n"]]
            fill = [r for r in good if not r["winter"]][:min(part["n"] - len(used), limit - places)]
            places += len(fill)
            used = sorted(used + fill, key=lambda r: (r["rank"], r["date"]))
        if number == 0 and criterion["key"] and not used:
            return None
        have += len(used)
        shown += [{**{k: r[k] for k in ("cup", "category", "event", "date", "place", "comp_id", "rank", "winter")},
                   "used": r in used} for r in used + [r for r in good if r not in used]]
    if not have:
        return None
    state = "part" if have < of else "now" if by_standing and not final else "met"
    return {"state": state, "have": have, "of": of, "results": shown}


def _head(criterion: dict) -> dict:
    return {"parts": [{k: p[k] for k in ("cups", "lo", "hi", "n")} | {"event": p.get("event"), "winter": p.get("winter", False),
                      "overall": "standing" in p} for p in criterion["parts"]], "summer": criterion["summer"], "since": criterion["since"]}


def selection(connection: sqlite3.Connection, part: str = "squads", today: str | None = None) -> dict:
    """One of LISTS: per gender the columns (squads: NM, A, B, C; else one per criterion) and the jumpers who meet
    something, the best first."""
    rules = LISTS[part]
    today = today or date.today().isoformat()
    final = today > rules["end"]
    people = {r["fis_code"]: r for r in _dicts(connection, "SELECT fis_code, surname, firstname, birth_year FROM jumper WHERE nsa = 'SUI'")}
    genders = {}
    for gender in ("W", "M"):
        criteria = rules["criteria"][gender]
        columns = criteria if isinstance(criteria, dict) else {str(k): [c] for k, c in enumerate(criteria)}
        found = results(connection, gender, min([rules["start"]] + [c["since"] for cs in columns.values() for c in cs if c["since"]]),
                        min(rules["end"], today))
        standings: dict = defaultdict(dict)
        for (cup, f), row in _standings(connection, gender, rules["season"]).items():
            standings[f][cup] = row
        rows = []
        for f in set(found) | set(standings):
            person = people.get(f)
            if not person or ("born" in rules and not rules["born"][0] <= (person["birth_year"] or 0) <= rules["born"][1]):
                continue
            cells = {}
            for key, list_of in columns.items():
                hits = [{**hit, "criterion": n} for n, c in enumerate(list_of)
                        if (hit := evaluate(c, found.get(f, []), standings.get(f, {}), rules["start"], final))]
                if hits:
                    hits.sort(key=lambda h: (ORDER[h["state"]], h["criterion"]))
                    cells[key] = {"state": hits[0]["state"], "items": hits}
            if not cells:
                continue
            best = {state: next((k for k in columns if k in cells and cells[k]["state"] == state), None) for state in ORDER}
            rows.append({"fis_code": f, "name": f"{person['surname']} {person['firstname']}", "nsa": "SUI", "born": person["birth_year"],
                         "squad": SQUADS_NOW.get(f), "cells": cells, "reached": best["met"], "best": best,
                         "state": min((c["state"] for c in cells.values()), key=ORDER.get)})
        rows.sort(key=lambda r: _order(r, list(columns), isinstance(criteria, dict)))
        genders[gender] = {"columns": [{"key": k, "criteria": [_head(c) for c in cs]} for k, cs in columns.items()], "rows": rows,
                           "met": sum(r["state"] == "met" for r in rows), "teams": _teams(connection, gender, rules, today)}
    return {"kind": "swiss", "part": part, "start": rules["start"], "end": rules["end"], "final": final, "born": rules.get("born"),
            "pdf": rules["pdf"], "genders": genders}


def _order(row: dict, keys: list, squads: bool) -> tuple:
    if squads:   # the highest squad met, then the highest one as it stands, then in part
        at = lambda state: keys.index(row["best"][state]) if row["best"][state] else len(keys)
        return (at("met"), at("now"), at("part"), row["name"])
    share = max(i["have"] / i["of"] for c in row["cells"].values() for i in c["items"])
    return (ORDER[row["state"]], -share, -sum(c["state"] == row["state"] for c in row["cells"].values()), row["name"])


def _teams(connection, gender: str, rules: dict, today: str) -> list[dict]:
    """The World Cup team events with a Swiss team (criterion of the World Championships: 1 x top 8)."""
    if rules["criteria"] is not WSC:
        return []
    events = {r["codex"]: r for mine in results(connection, gender, rules["start"], min(rules["end"], today)).values() for r in mine
              if r["event"] == "team" and r["cup"] == "WC"}
    return sorted(({k: r[k] for k in ("date", "place", "rank", "comp_id")} for r in events.values()), key=lambda r: (r["rank"], r["date"]))
