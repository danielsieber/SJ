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
next period: at least 4 (basic quota) + the FIS Cup place, at most 7. The top 3 of the
COC period (at most one per nation, World Cup rules art. 4.1) get a place
in the World Cup of the next period.
Checked against the FIS quota lists for P2, P3, P5, P6 2025/26, P1 and P4 2026/27
(2026-12-22: ranks, points and quotas equal).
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

The periods are cut by the dates of the rules of the season (PERIOD_ENDS;
the FIS changes them every season: add each new one). Seasons not listed
there (before 2015/16): the dates of 2026/27.
"""

from __future__ import annotations

import json
import re
import sqlite3
from datetime import date, timedelta

from . import cards as cards_module

ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII"]
# per season the last day of P1 ... P6 (month, day) of COC, ICOC and FIS Cup; P7 to the end of the season (April).
# CHECK EVERY SEASON against the FIS rules (COC art. 2.5, ICOC art. 2.5, FIS Cup art. 2.3), the calendar «I-COC + COC + FC»
# and page 1 of the COC quota list (links: Lists > FIS links). 2024/25 and 2025/26: the editions of then (web.archive.org);
# a quota list gives the first and last competition of a period, so the ends lie in the gaps between them.
PERIOD_ENDS = {
    # 2015/16 to 2023/24: derived from the points per period of the CRL and the FIS Cup list on skokinarciarskie.pl
    # (2026-12-31): the only cuts between two competitions with which the sums of the jumpers agree
    2015: [(8, 30), (10, 4), (12, 20), (1, 10), (1, 31), (2, 28)],
    2016: [(8, 28), (10, 2), (12, 18), (1, 8), (1, 29), (2, 26)],
    2017: [(8, 27), (10, 3), (12, 17), (1, 7), (1, 28), (3, 4)],
    2018: [(8, 26), (10, 3), (12, 23), (1, 6), (1, 27), (3, 3)],
    2019: [(8, 18), (10, 6), (12, 22), (1, 6), (2, 2), (3, 1)],
    2020: [(8, 23), (10, 4), (12, 20), (1, 10), (1, 31), (2, 28)],
    2021: [(8, 29), (10, 3), (12, 19), (1, 9), (1, 30), (3, 6)],
    2022: [(9, 4), (10, 9), (12, 18), (1, 8), (2, 5), (2, 26)],
    2023: [(9, 10), (10, 15), (12, 17), (1, 7), (1, 28), (2, 25)],
    2024: [(9, 1), (10, 6), (12, 22), (1, 6), (1, 26), (3, 2)],
    2025: [(9, 21), (10, 26), (12, 21), (1, 6), (1, 25), (3, 1)],
    2026: [(9, 13), (10, 25), (12, 20), (1, 10), (1, 31), (2, 21)],
}
DEFAULT_ENDS = PERIOD_ENDS[2026]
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
WC_MAX = {"M": 7, "W": 6}   # World Cup rules art. 4.1: at most per nation with the additional places


def season_of(day: str) -> int:
    """The season (May to April) of a date: its first year."""
    year, month = int(day[:4]), int(day[5:7])
    return year if month >= 5 else year - 1


def period_of(day: str) -> tuple[int, int]:
    """(season, period 1...7) of a date."""
    season = season_of(day)
    month, dd = int(day[5:7]), int(day[8:10])
    order = (month - 5) % 12   # May = 0 ... April = 11
    for number, (end_month, end_day) in enumerate(PERIOD_ENDS.get(season, DEFAULT_ENDS), start=1):
        end_order = (end_month - 5) % 12
        if order < end_order or (order == end_order and dd <= end_day):
            return season, number
    return season, 7


def period_dates(season: int, period: int) -> tuple[str, str]:
    """First and last day of a period (P1 from 1 May, P7 to 30 April)."""
    def day(month, dd):
        return date(season if month >= 5 else season + 1, month, dd)
    ends = PERIOD_ENDS.get(season, DEFAULT_ENDS)
    start = date(season, 5, 1) if period == 1 else None
    if start is None:
        month, dd = ends[period - 2]
        start = date.fromordinal(day(month, dd).toordinal() + 1)
    end = day(*ends[period - 1]) if period < 7 else date(season + 1, 4, 30)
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
    counts to the one before, but at most 2 days before the next one to that one: a
    cancelled competition made up on the Friday before a period, Lahti 01.03.2024, FIS
    lists WCAL after VI 2023/24); other seasons: the dates of the rules."""
    seasons = {s for s, _ in table}

    def resolve(day: str) -> tuple[int, int]:
        season = season_of(day)
        if season not in seasons:
            return period_of(day)
        # the periods of the season; those after the last one in a FIS list (still to come): the dates of the rules
        known = max(p for s, p in table if s == season)
        starts = [(p, (table.get((season, p)) or period_dates(season, p))[0]) for p in range(1, 8)
                  if (season, p) in table or p > known]
        eve = (date.fromisoformat(day) + timedelta(days=2)).isoformat()
        ended = {p: table[(season, p)][1] for p, _ in starts if (season, p) in table}
        begun = [(start, p) for p, start in starts
                 if start <= day or (start <= eve and ended.get(p - 1, day) < day)]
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
    listed = connection.execute("SELECT fis_code, nsa, surname, firstname FROM jumper").fetchall()
    current = {r["fis_code"]: r["nsa"] for r in listed if r["nsa"]}
    # World Cup lists 2022/23 and 2023/24 shorten names («EMBACHER S.»): the full one of the jumper list
    full = {r["fis_code"]: f"{r['surname']} {r['firstname']}" for r in listed if r["surname"] and r["firstname"]}
    rows = connection.execute(f"SELECT cup, season, name, nsa, fis_code, points FROM cup_standing "
                              f"WHERE cup IN ({marks}) AND gender = ?", (*cups, gender)).fetchall()
    rows.sort(key=lambda r: (int(r["season"][:4]), len(r["season"])))   # summer «2026» before winter «2026/2027»
    for row in rows:
        key = str(row["fis_code"]) if row["fis_code"] else f"{row['name']}|{row['nsa']}"
        name = full.get(row["fis_code"], row["name"]) if re.search(r" [^ ]\.$", row["name"]) else row["name"]
        jumper = jumpers.setdefault(key, {"fis_code": row["fis_code"], "name": name, "nsa": row["nsa"],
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


# the categories of the competitions behind the events of a cup (for the PDF link)
PDF_CATEGORIES = {"WC": ("WC",), "GP": ("GP",), "COC": ("COC",), "ICOC": ("ICOC", "COC"), "FC": ("FC",),
                  "AC": ("AC", "OPA")}


def add_pdfs(connection: sqlite3.Connection, gender: str, data: dict) -> dict:
    """The result list (RL) of each event held in data (its columns, events):
    e['pdf'] = the FIS link (table pdf_link), else e['round_id'] for /pdf/<id>/rl.
    The competition: same gender and category, a competition round (W) on the
    day of the event; several: the one whose place is in the name."""
    lists = [c["list"] for c in data.get("columns") or []] + [data.get("events") or []]
    held = [e for events in lists for e in events if not e.get("future")]
    cups = {e["key"].split("|")[0] for e in held if "|" in e["key"]} or {data.get("cup")}
    categories = sorted({c for cup in cups for c in PDF_CATEGORIES.get(cup, (cup,))})
    days = sorted({e["date"] for e in held})
    if not held or not categories:
        return data
    try:
        rows = connection.execute(
            f"SELECT r.round_id, r.round_no, r.date, r.codex, r.source_rl, c.name FROM round r "
            f"JOIN competition c ON c.comp_id = r.comp_id WHERE r.round_type = 'W' AND c.gender = ? "
            f"AND c.category IN ({','.join('?' * len(categories))}) AND r.date IN ({','.join('?' * len(days))}) "
            f"ORDER BY r.round_no", (gender, *categories, *days)).fetchall()
    except sqlite3.OperationalError:
        return data
    last: dict = {}   # (date, codex) -> the last round of the competition
    for row in rows:
        last[(row["date"], row["codex"])] = row
    for event in held:
        found = [row for (day, _), row in last.items() if day == event["date"]]
        place = str(event.get("place") or "").split(",")[0].split("(")[0].strip().lower()
        found.sort(key=lambda row: place not in row["name"].lower())
        if found and found[0]["source_rl"]:
            row = found[0]
            event["pdf"] = _pdf_link(connection, row["name"], row["source_rl"])
            event["round_id"] = row["round_id"]
    return data


def add_cards(connection: sqlite3.Connection, gender: str, data: dict) -> dict:
    """The red cards (FIS sanctions list) at each event in data (its columns,
    events): e['suspended'] = the jumpers suspended there (red card, the
    competitions of their cup from the card to the end of the suspension),
    e['quota_cuts'] = the nations with a reduced quota there (quota_events), e['cards'] = the state of
    the cards of each jumper with one (card_state: band and the card given there; cups of the card system:
    WC, GP as WC, COC, FC). The FIS list matches the Sanction & Status Guide 2026/27 (checked 2026-12-14):
    the suspension from the next competition, the quota −1 at the next World Cup stage."""
    lists = [c["list"] for c in data.get("columns") or []] + [data.get("events") or []]
    events = [e for events in lists for e in events]
    if not events:
        return data
    every = [c for c in cards_module.all_cards(connection) if c["gender"] == gender]
    if not every:
        return data
    cards = [c for c in every if c["card"] == "Red"]
    all_cards = [c for c in every if c["card"] in ("Yellow", "Red") and c["fis_code"] is not None]
    by_jumper: dict = {}
    for card in all_cards:
        by_jumper.setdefault(str(card["fis_code"]), []).append(card)
    _event_codex(connection, gender, data, events)
    shown = set()
    for event in events:
        cup = event["key"].split("|")[0] if "|" in event["key"] else data.get("cup")
        cup = "COC" if cup == "ICOC" else cup
        day = event["date"]
        if cup in CARD_CUPS and day:
            states = {f: state for f, cards in by_jumper.items() if (state := card_state(cards, day, event["place"], event.get("codex")))}
            if states:
                event["cards"] = states
                shown |= set(states)
        for card in cards:
            # every competition the FIS list names as missed (all cups); without that list: the cup of the suspension
            # from the card to the end (the day of the card: only the competition where he got it)
            if (_missed(card["suspended"], cup, day, event["place"], event.get("codex")) if card["suspended"] else
                    card["suspension_level"] == ("WC" if cup == "GP" else cup) and card["suspension_from"]
                    and card["suspension_until"] and card["suspension_from"] <= day <= card["suspension_until"]
                    and (day > card["race_date"] or _same_place(card["place"], event["place"]))):
                event.setdefault("suspended", []).append({k: card[k] for k in (
                    "name", "nsa", "fis_code", "race_date", "category", "place", "violation", "red_number",
                    "suspension_count")})
            if card["quota_cut"] and card["quota_events"] and cup == card["suspension_level"]:
                found = re.findall(r"(\d\d)\.(\d\d)\.(\d{4})", card["quota_events"])
                if found:
                    first, last = (f"{y}-{m}-{d}" for d, m, y in (found[0], found[-1]))
                    if first <= day <= last:
                        cuts = event.setdefault("quota_cuts", {})
                        cuts[card["nsa"]] = cuts.get(card["nsa"], 0) + card["quota_cut"]
    # the cards of the jumpers with a band, for the tooltip (state['active']: their indices)
    data["card_list"] = {f: [{k: c.get(k) for k in ("provisional", "card", "race_date", "category", "place", "sanction", "violation", "remark", "valid_until",
                                                 "superseded_by", "red_number", "suspension_level", "suspension_count",
                                                 "suspension_until")} for c in by_jumper[f]] for f in shown}
    return data


CARD_CUPS = ("WC", "GP", "COC", "FC")   # the cups of the card system (GP as WC; AC not)


def _superseded_day(text: str | None) -> str | None:
    found = re.search(r"of (\d{2})\.(\d{2})\.(\d{4})", text or "")
    return f"{found[3]}-{found[2]}-{found[1]}" if found else None


def card_state(cards: list, day: str, place: str | None = None, codex: str | None = None) -> dict | None:
    """The cards of one jumper at a competition on day (as the timeline of Lists › YC):
    band yellow (yellow window), red (red window), yellow-red (a yellow card in a red window),
    dark (a red card in a red window), prov (a red card not yet in the FIS list); card: the card given at this
    competition (Yellow, Red, Red2, Prov).
    A red card ends the yellow window of the yellow card before (both make the red card).
    codex (four digits): two competitions of the cup on this day; a card belongs to one of them and counts from there."""
    def order(c):   # -1, 0, 1: the card given before, at or after this competition of the day (0 also if unknown)
        own = str(c.get("codex") or "")[-4:]
        if not codex or not own or c["race_date"] != day or c["category"] == "QUA" or not _same_place(c["place"], place):
            return 0
        return (own > codex) - (own < codex)
    later = [c for c in cards if order(c) > 0]
    reds = [c for c in cards if c not in later and c["card"] == "Red" and c["race_date"] <= day <= (c["valid_until"] or "")]
    yellows = [c for c in cards if c not in later and c["card"] == "Yellow" and c["race_date"] <= day <= (c["valid_until"] or "")
               and not ((s := _superseded_day(c["superseded_by"])) and s <= day)]
    yellow = bool(yellows)
    band = ("prov" if any(c.get("provisional") for c in reds) else "dark" if any((c["red_number"] or 1) >= 2 for c in reds) else "yellow-red" if yellow and reds
            else "yellow" if yellow else "red" if reds else "")
    given = None
    for c in cards:
        # the card of this competition (a qualification the day before at the same place too)
        late = c["category"] == "QUA" and c["race_date"] < day and (date.fromisoformat(day) - date.fromisoformat(c["race_date"])).days <= 1
        if (c["race_date"] == day or late) and order(c) == 0 and _same_place(c["place"], place):
            given = "Yellow" if c["card"] == "Yellow" else "Prov" if c.get("provisional") else "Red2" if (c["red_number"] or 1) >= 2 else "Red"
    active = [i for i, c in enumerate(cards) if any(c is x for x in reds + yellows)]
    return {"band": band, "active": active, **({"card": given} if given else {})} if band or given else None


def _event_codex(connection: sqlite3.Connection, gender: str, data: dict, events: list) -> None:
    """e['codex'] for two or more competitions of one cup on the same day at the same place (Lahti
    09.12.2026: 0388, 0389), in the order of the list; the others need none."""
    groups: dict = {}
    for event in events:
        cup = event["key"].split("|")[0] if "|" in event["key"] else data.get("cup")
        cup = "COC" if cup == "ICOC" else cup
        groups.setdefault((cup, event["date"], _first_word(event["place"])), []).append(event)
    for (cup, day, place), group in groups.items():
        if len(group) < 2 or not day:
            continue
        rows = connection.execute(
            "SELECT DISTINCT r.codex, c.category, c.place FROM round r JOIN competition c ON c.comp_id = r.comp_id "
            "WHERE r.date = ? AND r.round_type = 'W' AND c.gender = ? AND r.codex IS NOT NULL", (day, gender)).fetchall()
        codices = sorted(r["codex"] for r in rows if _first_word(r["place"]) == place
                         and {"ICOC": "COC"}.get(r["category"], r["category"]) == cup)
        if len(codices) == len(group):
            for event, codex in zip(group, codices):
                event["codex"] = codex[-4:]


def _first_word(text: str | None) -> str:
    return re.split(r"[ ,(-]", str(text or "").strip().lower())[0]


def _missed(text: str, cup: str, day: str, place: str | None, codex: str | None = None) -> bool:
    """Is the competition (cup, day, place) one of the lines of a suspension of the FIS list,
    «03.10.2026 Rasnov FC Men's Individual Normal Hill (0309) – counted 1 of 2»? Team events left out."""
    for line in text.splitlines():
        found = re.match(r"(\d\d)\.(\d\d)\.(\d{4}) (.+?) (WC|GP|COC|ICOC|FC|AC|OPA|WSC|OWG|SFWC|JWSC|QUA) (.*)", line.strip())
        if not found or "Team" in found[6]:
            continue
        category = {"ICOC": "COC", "WSC": "WC", "OWG": "WC", "SFWC": "WC"}.get(found[5], found[5])
        if (f"{found[3]}-{found[2]}-{found[1]}" == day and category == cup and _same_place(found[4], place)
                and (not codex or f"({codex})" in found[6])):
            return True
    return False


def _same_place(a: str | None, b: str | None) -> bool:
    first = lambda text: re.split(r"[ ,(-]", str(text or "").strip().lower())[0]
    return bool(first(a)) and first(a) == first(b)


def _pdf_link(connection: sqlite3.Connection, folder: str, source: str) -> str | None:
    try:
        row = connection.execute("SELECT url FROM pdf_link WHERE folder = ? AND pdf = ?",
                                 (folder, f"{source}.pdf")).fetchone()
    except sqlite3.OperationalError:
        return None
    return row["url"] if row else None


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


# The points of a competition the FIS has not yet put into its cup standing (the STC / WC list comes up to some
# hours after the result list): from the final ranks of the result list, only in the season standings.
PROVISIONAL_DAYS = 14   # older events without points are gaps of the standings, not late ones


def _provisional(connection: sqlite3.Connection, cup: str, gender: str, events: dict, scored: set, today: str) -> dict:
    """{key of the event: [(fis_code, name, nsa, points)]} for the events of the cup held in the last days without
    points: the individual competition of its day and place with its final result list (…RL, not RL1)."""
    from . import api, open_points   # they need the tables of the import

    since = (date.fromisoformat(today) - timedelta(days=PROVISIONAL_DAYS)).isoformat()
    recent = [e for e in events.values() if since <= e["date"] <= today]
    if all(e["key"] in scored for e in recent):
        return {}
    categories = PDF_CATEGORIES.get(cup, (cup,))
    rounds: dict = {}
    for row in connection.execute(
            "SELECT r.round_id, r.date, r.codex, r.source_rl, c.place FROM round r JOIN competition c ON c.comp_id = r.comp_id "
            f"WHERE r.round_type = 'W' AND r.codex IS NOT NULL AND c.gender = ? AND c.category IN ({','.join('?' * len(categories))}) "
            "AND r.date BETWEEN ? AND ? ORDER BY r.date, r.round_no", (gender, *categories, since, today)):
        rounds.setdefault(row["codex"], []).append(dict(row))
    held: dict = {}   # (day, place) -> the individual competitions, by codex
    for codex, mine in sorted(rounds.items()):
        final = connection.execute("SELECT rank FROM jump WHERE round_id = ? AND rank IS NOT NULL", (mine[-1]["round_id"],)).fetchall()
        if final and len({j["rank"] for j in final}) >= 0.7 * len(final):   # a team event: shared ranks
            held.setdefault((mine[-1]["date"], _first_word(mine[-1]["place"])), []).append(mine)
    groups: dict = {}
    for event in sorted(recent, key=lambda e: e["no"]):
        groups.setdefault((event["date"], _first_word(event["place"])), []).append(event)
    found = {}
    for where, group in groups.items():
        there = held.get(where, [])
        if not there:   # the place written otherwise (Val di Fiemme, Predazzo): the only one of the day
            there = [mine for (day, _), all_there in held.items() if day == where[0] for mine in all_there]
            if len(there) != 1:
                continue
        # several on one day: the order of the list is that of the codices, only if all of them are there
        if len(there) != len(group):
            continue
        for event, mine in zip(group, there):
            if event["key"] in scored or not (mine[-1]["source_rl"] or "").endswith("RL"):
                continue
            ranks = {f: rank for f, rank in api.codex_ranks(connection, mine).items() if f and 1 <= rank <= len(open_points.POINTS)}
            marks = ",".join("?" * len(mine))
            names = {j["fis_code"]: j for j in connection.execute(
                f"SELECT fis_code, name_pdf, nsa FROM jump WHERE round_id IN ({marks})", [m["round_id"] for m in mine])}
            if ranks:
                found[event["key"]] = [(f, names[f]["name_pdf"], names[f]["nsa"], open_points.POINTS[rank - 1])
                                       for f, rank in ranks.items()]
    return found


def _add_provisional(jumpers: dict, provisional: dict) -> None:
    by_name = {(j["name"].casefold(), j["nsa"]): k for k, j in jumpers.items() if not j["fis_code"]}   # standings without the code
    for key, results in provisional.items():
        for fis, name, nsa, points in results:
            jumper = jumpers.get(str(fis)) or jumpers.get(by_name.get(((name or "").casefold(), nsa)))
            if jumper is None:
                jumper = jumpers[str(fis)] = {"fis_code": fis, "name": name, "nsa": nsa, "events": {}}
            jumper["events"][key] = points


def cup_day(connection: sqlite3.Connection, cup: str, gender: str, season: str, day: str) -> dict:
    """The standing of a cup on a day: {"ranks": {fis_code: [rank, points]}, "provisional": with points not yet in the standings
    of the FIS}. season as in the standings («2026», «2026/2027»); equal points: equal rank."""
    events, jumpers = _safe_load(connection, (cup,), gender)
    held = {k: e for k, e in events.items() if e["season"] == season and e["date"] <= day}
    provisional = _provisional(connection, cup, gender, held, _scored(events, jumpers), day) if held else {}
    _add_provisional(jumpers, provisional)
    totals = {j["fis_code"]: sum(v for k, v in j["events"].items() if k in held) for j in jumpers.values() if j["fis_code"]}
    values = sorted((t for t in totals.values() if t), reverse=True)
    return {"ranks": {f: [values.index(t) + 1, t] for f, t in totals.items() if t}, "provisional": bool(provisional)}


def _mark_provisional(listed: list[dict], provisional: dict) -> None:
    for event in listed:
        if event["key"] in provisional:
            event["provisional"] = True


def _labels(available: list[tuple]) -> list[dict]:
    return [{"season": s, "period": p, "label": f"{s}/{str(s + 1)[2:]} {ROMAN[p - 1]}"} for s, p in available]


def _over(period: tuple, today: str, dates=period_dates) -> bool:
    """Has the next period begun (each cup by its own dates; after VII: the season is over on 1 May)? Then the
    competitions without points were cancelled, the period is final."""
    season, number = period
    begins = dates(season, number + 1)[0] if number < 7 else period_dates(season + 1, 1)[0]
    return begins <= today


def _progress(events: dict, scored: set, period: tuple, today: str, dates=period_dates) -> dict:
    """How many events of the period are held (with points) of all; «over»: the next period has begun."""
    keys = [k for k, e in events.items() if e["period"] == period]
    return {"done": sum(1 for k in keys if k in scored), "of": len(keys), "over": _over(period, today, dates)}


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
           "progress": _progress(events, scored, chosen, today),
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
    fc_progress = _progress(fc_events, _scored(fc_events, fc_jumpers), chosen, today)
    # the best of the first 6 nations, the first 3 get +1
    fc_shown = _best_per_nation(_period_ranking(fc_events, fc_jumpers, chosen), WC_SHOWN)
    fc_top = fc_shown[:FC_TOP]
    bonus = {athlete["nsa"]: 1 for athlete in fc_top}
    # the FIS Cup place comes on top of the basic quota (FIS quota list for P4 2026/27: FRA 4 + 1 = 5, without a place in the CRL)
    quota = [{"nsa": nsa, "crl": per_nation.get(nsa, 0), "fc": bonus.get(nsa, 0),
              "total": min(QUOTA_MAX, max(BASIC_QUOTA, per_nation.get(nsa, 0)) + bonus.get(nsa, 0))}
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
            "progress": _progress(events, scored, chosen, today),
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
        # the individual competition: the codex with the most ranked jumpers in its first round (a team
        # has no individual ranks; Lahti 2021: the team round had one jumper more than the individual one)
        first: dict[str, dict] = {}
        for r in rounds:
            first.setdefault(r["codex"], r)
        counts = {codex: connection.execute("SELECT COUNT(*) AS n FROM jump WHERE round_id = ? AND rank IS NOT NULL",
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
    with the rank within the nation; «place»: the first 3 jumpers, at most
    one per nation (a World Cup quota place for the nation until the next
    JWSC). Nobody moves up for the second jumper of a nation («top 3 athletes
    only», World Cup rules art. 4.1; FIS quota for period V 2025/26 after
    Lake Placid 2025 with AUT, USA, AUT, SLO: AUT and USA, not SLO)."""
    gender = "W" if gender == "W" else "M"
    try:
        results = _jwsc_results(connection, gender)
    except sqlite3.OperationalError:
        results = []
    if not results:
        return {"kind": "jwsc", "gender": gender, "available": [], "rows": []}
    chosen = next((r for r in results if year and r["date"].startswith(str(year))), results[0])
    seen: dict[str, int] = {}
    for row in chosen["rows"]:
        seen[row["nsa"]] = seen.get(row["nsa"], 0) + 1
        row["nsa_rank"] = seen[row["nsa"]]
        row["best"] = seen[row["nsa"]] == 1
        row["place"] = row["best"] and row["rank"] <= WC_PLACES
    return {"kind": "jwsc", "gender": gender, "date": chosen["date"], "place": chosen["place"],
            "codex": chosen["codex"], "available": [{"year": r["date"][:4], "label": f"{r['date'][:4]} {r['place']}"}
                                                    for r in results],
            "rows": chosen["rows"], "rules": {"places": WC_PLACES}}


# first season with World Cup places from the JWSC: men 2024/25 (the rules of 2023/24 have none and at most 6 per nation; the
# FIS quota list for period I 2024/25 has them), women 2026/27 (the rules up to 2025/26 have none)
JWSC_QUOTA_FROM = {"M": 2024, "W": 2026}
# men, World Cup quota: from the season on (top, at most per nation from the list, the next one moves up, at most with the
# additional places). To 2020/21 the top 55 of the WRL, nobody moves up; the allocation list since 2021/22 (FIS lists WCAL).
WC_LIST_RULES = [(2024, 45, 5, True, 7), (2023, 45, 5, True, 6), (2021, 50, 6, True, 7), (0, 55, 6, False, 7)]
# women: no quota by a ranking list before 2026/27, each nation could enter 6 (World Cup rules women to 2025/26 art. 2.3)
WOMEN_QUOTA_FROM, WOMEN_FIXED = 2026, 6


def jwsc_quota(connection: sqlite3.Connection, gender: str, day: str) -> dict:
    """The JWSC whose quota places are valid on a day: the newest before it, until the week before the next
    JWSC (art. 4.1; «until»: the Sunday before the week of its first competition of the gender: in the database, else in
    the FIS calendar, else a year later). «over»: after that day, no places until the next result."""
    try:
        dates = [r["date"] for r in _jwsc_results(connection, gender)]
    except sqlite3.OperationalError:
        dates = []
    last = max((d for d in dates if d <= day), default=None)
    if not last:
        return {"places": []}
    junior = jwsc(connection, gender, int(last[:4]))
    after = (date.fromisoformat(last) + timedelta(days=30)).isoformat()   # not the team event of the same JWSC
    coming = min((d for d in dates if d > last), default=None)
    place = None
    if not coming:
        try:
            row = connection.execute("SELECT date, place FROM calendar WHERE cat1 = 'WJC' AND gender = ? AND date > ? "
                                     "ORDER BY date LIMIT 1", (gender, after)).fetchone()
        except sqlite3.OperationalError:
            row = None
        if row:
            coming, place = row["date"], row["place"]
    first = date.fromisoformat(coming) if coming else date.fromisoformat(last) + timedelta(days=364)
    until = (first - timedelta(days=first.weekday() + 1)).isoformat()   # Lake Placid Wed 12.02.2025: Sun 09.02.2025
    over = day > until
    return {"date": junior["date"], "place": junior["place"], "next": coming, "next_place": place, "until": until, "over": over,
            "places": [] if over else [r for r in junior["rows"] if r["place"]],
            "shown": [] if over else [r for r in junior["rows"] if r["rank"] <= WC_SHOWN]}   # also those without a place (grey)


def wrl(connection: sqlite3.Connection, gender: str = "M", season: int | None = None, period: int | None = None,
        top: int = 45, today: str | None = None) -> dict:
    """The WRL after a period (World Cup and Grand Prix points of the 7
    periods) with the allocation list: «alloc» = place 1 ... top (at most 5
    per nation, the next one moves up; equal points on the last place: all; men
    before 2023/24: WC_LIST_RULES), «over» = beyond the 5 of his nation, «next» = the place counted on beyond the top. Besides: the best of the first 3
    nations of the continental cup period and the places of the JWSC valid at the start of the next period, as in the
    quota list of the FIS (jwsc_quota; in the running period today's)."""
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
    following = (season, period + 1) if period < 7 else (season + 1, 1)   # the quota is for this period
    from_list, skip, most = WC_PER_NATION, True, WC_MAX[gender]
    if gender == "M":
        top, from_list, skip, most = next(r[1:] for r in WC_LIST_RULES if following[0] >= r[0])
    per_nation: dict[str, int] = {}
    allocated: dict[str, int] = {}   # places in the allocation list (the top), counted for the quota
    places = 0
    last_total = None
    cut = False
    for row in rows:
        if not cut and places >= top and row["total"] != last_total:
            cut = True
        if per_nation.get(row["nsa"], 0) >= from_list:
            row["over"] = True
            if not skip:   # his place in the top is lost
                places += 1
                last_total = last_total if cut else row["total"]
            continue
        per_nation[row["nsa"]] = per_nation.get(row["nsa"], 0) + 1
        places += 1
        if cut:
            row["next"] = places   # beyond the top: the place he would have, counted on
            continue
        row["alloc"] = places
        allocated[row["nsa"]] = allocated.get(row["nsa"], 0) + 1
        last_total = row["total"]
    coc = period_list(connection, CRL_CUPS[gender][0], gender, season, period, today)
    start, end = dates(*following)
    junior = jwsc_quota(connection, gender, today if start <= today <= end else start)
    if junior.get("over") and junior["next"] and junior["next"] <= min(end, today):
        # the period begins in the week of a JWSC (women, period VI 2022/23): the places of this one
        fresh = jwsc_quota(connection, gender, junior["next"])
        junior = junior if fresh["over"] else fresh
    since = JWSC_QUOTA_FROM[gender]
    if following[0] < since:
        junior = {"places": [], "since": f"{since}/{(since + 1) % 100:02d}"}
    coc_places = [a for a in coc.get("wc", []) if a["place"]]
    jwsc_places = junior["places"]
    # the World Cup quota per nation for the next period: places of the
    # allocation list (at most 5) + 1 per place from the COC period and the JWSC
    # (World Cup rules art. 4.1: at most 7 per nation, women 6)
    bonus_coc = {a["nsa"]: 1 for a in coc_places}
    bonus_jwsc = {a["nsa"]: 1 for a in jwsc_places}
    quota = [{"nsa": nsa, "wrl": allocated.get(nsa, 0), "coc": bonus_coc.get(nsa, 0), "jwsc": bonus_jwsc.get(nsa, 0),
              "total": min(most, allocated.get(nsa, 0) + bonus_coc.get(nsa, 0) + bonus_jwsc.get(nsa, 0))}
             for nsa in set(allocated) | set(bonus_coc) | set(bonus_jwsc)]
    quota.sort(key=lambda q: (-q["total"], -q["wrl"], q["nsa"]))
    fixed = WOMEN_FIXED if gender == "W" and following[0] < WOMEN_QUOTA_FROM else None
    if fixed:
        quota = []
    return {"kind": "wrl", "gender": gender, "cup": "WC", "season": season, "period": period, "top": top,
            "available": _labels(available), "columns": columns, "rows": rows,
            "progress": _progress(events, scored, chosen, today, dates),
            "coc": {"cup": coc.get("cup"), "label": coc.get("label"), "progress": coc.get("progress"),
                    "places": coc_places, "shown": coc.get("wc", [])},
            "jwsc": junior,
            "quota": quota, "fixed": fixed, "label": ROMAN[period - 1],
            "rules": {"top": top, "per_nation": from_list, "max": most, "skip": skip}}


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
    provisional = _provisional(connection, cup, gender, events, {k for r in rows for k in r["events"]}, today)
    by_code = {r["fis_code"]: r for r in rows if r["fis_code"]}
    by_name = {(r["name"].casefold(), r["nsa"]): r for r in rows if not r["fis_code"]}
    for key, results in provisional.items():
        for fis, name, nsa, points in results:
            row = by_code.get(fis) or by_name.get(((name or "").casefold(), nsa))
            if row is None:
                row = by_code[fis] = {"fis_code": fis, "name": name, "nsa": nsa, "total": 0, "events": {}}
                rows.append(row)
            row["events"][key] = points
            row["total"] += points
    rows = [r for r in rows if r["total"]]
    rows.sort(key=lambda r: (-r["total"], r["name"]))
    _rank_rows(rows)
    scored = {k for r in rows for k in r["events"]}
    listed = _event_list(events, list(events), today)
    _mark_provisional(listed, provisional)
    quotas = None
    if cup == "FC":   # the +1 for the COC quota per period of the season
        periods = sorted({period_of(e["date"]) for e in events.values()})
        quotas = season_quotas(connection, "FC", gender, periods, today)
    return {"kind": "season", "gender": gender, "cup": cup, "season": season, "quotas": quotas,
            "available": [{"season": s, "label": s} for s in reversed(seasons)], "rows": rows,
            "events": listed,
            "progress": {"done": sum(1 for k in events if k in scored), "of": len(events), "provisional": len(provisional),
                         "over": _over((int(season[:4]), 7), today)}}


# Season standings by periods (page Lists: WC, GP, COC all / win / sum):
# every season starts at 0; the periods counted.
SEASON_PARTS = {"all": range(1, 8), "win": range(3, 8), "sum": range(1, 3)}


def cup_season(connection: sqlite3.Connection, cup: str = "WC", gender: str = "M", part: str = "all",
               season: int | None = None, today: str | None = None, under: int | None = None) -> dict:
    """The standings of a cup in one season, summed over its periods: WC =
    the World Cup (periods III-VII, as the FIS lists them), GP = the Grand
    Prix (I-II), COC/ICOC: all 7 periods, winter (III-VII) or summer (I-II).
    Per jumper the points per period and event, the sum, the rank (equal
    sums: equal rank) and the rank within the nation; the columns as in the
    CRL (periods with their events). Default: the newest season that has
    begun (its first competition of the part).
    under=23: only the jumpers under 23 (as the U23 standings of the FIS,
    …U23.pdf): born in the end year of the season less 23, or later
    (2026/27: 2004); a jumper without a year of birth is left out."""
    gender = "W" if gender == "W" else "M"
    part = part if part in SEASON_PARTS else "all"
    if cup in ("WC", "GP"):
        cups = (cup,)
        resolve, dates = _resolver(_wc_periods(connection, gender))
    else:
        cups = CRL_CUPS[gender]
        resolve, dates = period_of, period_dates
    today = today or date.today().isoformat()
    events, jumpers = _safe_load(connection, cups, gender, resolve)
    periods = SEASON_PARTS[part]
    events = {k: e for k, e in events.items() if e["period"][1] in periods}
    seasons = sorted({e["period"][0] for e in events.values()})
    if not seasons:
        return _empty("cupseason", gender, cups[0])
    begun = [s for s in seasons if min(e["date"] for e in events.values() if e["period"][0] == s) <= today]
    # the season after the newest begun one (its first competition held): a preview of its quotas
    if begun and begun[-1] + 1 not in seasons:
        seasons.append(begun[-1] + 1)
    if season not in seasons:
        season = begun[-1] if begun else seasons[0]
    window = [(season, p) for p in periods]
    in_season = {k for k, e in events.items() if e["period"] in window}
    official = _scored(events, jumpers)
    provisional = _provisional(connection, cups[0] if len(cups) == 1 else cup, gender,
                               {k: events[k] for k in in_season}, official, today)
    _add_provisional(jumpers, provisional)
    rows = []
    born_from = season + 1 - under if under else None
    births = ({r["fis_code"]: r["birth_year"] for r in connection.execute("SELECT fis_code, birth_year FROM jumper")}
              if under else {})
    for jumper in jumpers.values():
        if under and (births.get(jumper["fis_code"]) or 0) < born_from:
            continue
        mine = {k: v for k, v in jumper["events"].items() if k in in_season}
        values = [sum(v for k, v in mine.items() if events[k]["period"] == w) for w in window]
        if sum(values):
            rows.append({"fis_code": jumper["fis_code"], "name": jumper["name"], "nsa": jumper["nsa"],
                         "nsa_old": jumper.get("nsa_old"), "points": values, "total": sum(values), "events": mine})
    rows.sort(key=lambda r: (-r["total"], r["name"]))
    _rank_rows(rows)
    columns = []
    for s, p in window:
        keys = [k for k, e in events.items() if e["period"] == (s, p)]
        columns.append({"season": s, "period": p, "label": ROMAN[p - 1], "from": dates(s, p)[0], "to": dates(s, p)[1],
                        "list": _event_list(events, keys, today), "events": len(keys)})
        _mark_provisional(columns[-1]["list"], provisional)
    scored = _scored(events, jumpers) & in_season
    # the period running today, if it belongs to this list: its state above the table
    current = next(((s, p) for s, p in window if dates(s, p)[0] <= today <= dates(s, p)[1]), None)
    running = None
    if current:
        running = {"season": current[0], "label": ROMAN[current[1] - 1], **_progress(events, official, current, today, dates)}   # beside the quotas: without the provisional ones
    quotas = season_quotas(connection, "WC" if cup in ("WC", "GP") else "COC", gender, window, today, dates)
    return {"kind": "cupseason", "quotas": quotas, "gender": gender, "cup": cups[0], "part": part, "season": season,
            "under": under, "born_from": born_from,
            # a summer alone: the year (as the FIS: Grand Prix 2026)
            "available": [{"season": s, "label": str(s) if part == "sum" else f"{s}/{str(s + 1)[2:]}"}
                          for s in reversed(seasons)],
            "from": columns[0]["from"], "to": columns[-1]["to"], "columns": columns, "rows": rows,
            "progress": {"done": len(scored), "of": len(in_season), "provisional": len(provisional),
                         "over": _over(window[-1], today, dates)}, "running": running}


def quota_cuts_for(connection: sqlite3.Connection, gender: str, cuts: list[dict], data: dict) -> list[dict]:
    """The quota cuts (red cards) of the competitions in the period the quota
    beside is for: WC Q / WRL after a period: the next period; season lists:
    the season."""
    table = _wc_periods(connection, gender)
    span = lambda s, p: table.get((s, p)) or period_dates(s, p)
    season, period = data.get("season"), data.get("period")
    if season is None:
        return []
    if data.get("kind") == "wrl" and period:
        start, end = span(*((season, period + 1) if period < 7 else (season + 1, 1)))
    else:
        start, end = span(season, 1)[0], span(season, 7)[1]
    out = []
    for cut in cuts:
        found = re.findall(r"(\d\d)\.(\d\d)\.(\d{4})", cut["quota_events"] or "")
        days = [f"{y}-{m}-{d}" for d, m, y in found]
        if days and min(days) <= end and max(days) >= start:
            out.append(cut)
    return out


def _before(season: int, period: int) -> tuple[int, int]:
    return (season, period - 1) if period > 1 else (season - 1, 7)


def season_quotas(connection: sqlite3.Connection, kind: str, gender: str, periods: list, today: str,
                  dates=period_dates) -> dict:
    """The quota per nation valid in each period (the list after the period
    before): WC = World Cup quota (allocation list + COC + JWSC, rankings.wrl),
    COC = COC quota (CRL + FIS Cup, 4 ... 7; women: ICRL places in the top 50,
    the quota itself is fixed), FC = +1 for the COC quota (the first 3 nations
    of the FIS Cup period). Periods not begun: None. Rows: per nation the
    values, «total»: the places of all nations per period."""
    values: dict[str, list] = {}
    begun = []
    projected = []
    fixed = []     # women before 2026/27: the same number for each nation, no quota by a list
    unknown = []   # the list of the period before lies beyond the preview (one year ahead): no value
    for index, (season, period) in enumerate(periods):
        start = dates(season, period)[0]
        begun.append(start <= today)
        # a period to come (projection): the list after the period before with
        # the points there are: what drops out of the 7 periods drops, nothing
        # new comes (the COC / FIS Cup places of periods without points: none)
        projected.append(start > today)
        fixed.append(None)
        if kind == "WC":
            data = wrl(connection, gender, *_before(season, period), today=today)
            unknown.append((data.get("season"), data.get("period")) != _before(season, period))   # beyond the preview: the default list
            fixed[-1] = data.get("fixed")
            got = {q["nsa"]: q["total"] for q in data.get("quota") or [] if q["total"]}
        elif kind == "COC":
            data = crl(connection, gender, *_before(season, period), today=today)
            unknown.append((data.get("season"), data.get("period")) != _before(season, period))   # beyond the preview: the default list
            if gender == "W":
                got = {}
                for row in data["rows"]:
                    if row["rank"] <= CRL_TOP:
                        got[row["nsa"]] = got.get(row["nsa"], 0) + 1
            else:
                got = {q["nsa"]: q["total"] for q in data.get("quota") or []}
        else:   # FC: this period's +1 (they count for the next COC period)
            unknown.append(False)
            got = {a["nsa"]: 1 for a in period_list(connection, "FC", gender, season, period, today).get("wc", []) if a["place"]}
        for nsa, value in got.items():
            values.setdefault(nsa, [None] * len(periods))[index] = value
    rows = [{"nsa": nsa, "values": v} for nsa, v in values.items()]
    current = max((i for i, b in enumerate(begun) if b), default=None)
    # order: by the period running (else the first), then the others
    first = current if current is not None else 0
    rows.sort(key=lambda r: (-(r["values"][first] or 0), [-(x or 0) for x in r["values"]], r["nsa"]))
    total = [None if unknown[i] or fixed[i] else sum(r["values"][i] or 0 for r in rows) for i in range(len(periods))]
    return {"kind": kind, "periods": [{"season": s, "period": p, "label": ROMAN[p - 1]} for s, p in periods],
            "current": current, "projected": projected, "unknown": unknown, "fixed": fixed, "rows": rows, "total": total,
            "other": BASIC_QUOTA if kind == "COC" and gender == "M" else None}
