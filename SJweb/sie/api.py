"""Data of the web pages, read from the SIE database (JSON-ready dicts)."""

from __future__ import annotations

import json
import math
import sqlite3
import statistics
from collections import Counter, OrderedDict, defaultdict
from datetime import date
from pathlib import Path

from . import cards as cards_module, jumper_info, lists

ROUND_NAMES = {"T": "Training", "P": "Trial", "Q": "Qualification", "W": "Comp"}
SINGLE_ROUNDS = ("P", "Q")
TAB_LETTERS = {"W": "C"}   # shown: C = competition (the lists and the DB keep W, German Wettkampf)
JUMP_COLUMNS = (
    "fis_code", "rank", "start_order", "bib", "name_pdf", "nsa", "status", "dsq_reason",
    "speed", "distance", "fall", "gate", "gate_jury", "coach_gate", "gate_pts",
    "wind", "wpts", "jpts", "rpts", "round_rank", "total", "time",
    "speed_rank", "distance_rank", "dpts", "j_a", "j_b", "j_c", "j_d", "j_e", "ski_brand",
)
NOT_JUMPED = ("DNS", "NPS", "DSQ")   # no result of their own
TEAM_CODES = ("LAD", "NAT", "MIX")   # mixed teams of A events instead of the NSA
# Individual neutral athletes (Belarus, Russia): the result lists print AIN; the
# list keeps their own NSA (BLR), shown and searched besides AIN.
NEUTRAL_CODES = ("AIN",)
SKI_BRANDS = {"Fischer-Werke": "Fischer", "Van Deer Racing": "Van Deer"}   # one name per brand
DGW_BASE_GATE = 10


def open_readonly(path: Path | str) -> sqlite3.Connection:
    """Open the database read-only, rows as dicts."""
    connection = sqlite3.connect(f"file:{Path(path).as_posix()}?mode=ro", uri=True)
    connection.row_factory = lambda cursor, row: {
        column[0]: value for column, value in zip(cursor.description, row)
    }
    return connection


def competitions(connection: sqlite3.Connection, today: str | None = None) -> list[dict]:
    """The competitions with a round up to today, newest first (for the
    dropdown): an event under way too, though named after its last day."""
    today = today or date.today().isoformat()
    return connection.execute(
        "SELECT comp_id AS id, name, date, season, gender, category, place, hill_id "
        "FROM competition WHERE date <= ? OR EXISTS "
        "(SELECT 1 FROM round r WHERE r.comp_id = competition.comp_id AND r.date <= ?) "
        "ORDER BY date DESC, name",
        (today, today),
    ).fetchall()


def short_name(surname: str | None, firstname: str | None) -> str:
    """'IMHOF', 'Remo' -> 'RIM' (as in the analysis workbooks)."""
    surname = (surname or "").replace(" ", "")
    return ((firstname or "")[:1] + surname[:2]).upper()


def round_labels(rounds: list[dict]) -> None:
    """Add 'label' ('Comp 2', 'Trial') to each round: numbered per type and codex."""
    seen: Counter = Counter()
    for round_ in rounds:
        kind = round_["round_type"] or ""
        seen[(round_["codex"], kind)] += 1
        round_["tab"] = f"{round_['round_no']:02d}{TAB_LETTERS.get(kind, kind)}"
        name = ROUND_NAMES.get(kind, kind)
        # Trial and qualification: only one per codex, no number.
        round_["label"] = name if kind in SINGLE_ROUNDS else f"{name} {seen[(round_['codex'], kind)]}"


def competition(connection: sqlite3.Connection, comp_id: int) -> dict | None:
    """A competition with its hill, rounds and jumps."""
    comp = connection.execute("SELECT * FROM competition WHERE comp_id = ?", (comp_id,)).fetchone()
    if comp is None:
        return None
    comp["hill"] = connection.execute(
        "SELECT * FROM hill WHERE hill_id = ?", (comp["hill_id"],)
    ).fetchone()
    if comp["hill"]:
        comp["hill"]["hs95"] = hs95(comp["hill"]["hs"])
    # FIS homologations of the hill (Info tab: the data of the certificate)
    hill_id = comp["hill_id"]
    comp["homologations"] = lists.hill_homologations(connection, hill_id).get(hill_id, []) if hill_id else []
    rounds = connection.execute(
        "SELECT round_id, jump_id, round_no, round_type, date, codex, source_rl, source_sl "
        "FROM round WHERE comp_id = ? ORDER BY round_no", (comp_id,)
    ).fetchall()
    round_labels(rounds)
    for round_ in rounds:
        load_round(connection, round_, comp["hill"])
    comp["speed_slope"] = add_speed_deviation(rounds)
    comp["rounds"] = rounds
    add_pdf_urls(connection, comp["name"], rounds)
    comp["pdf_hill"] = pdf_hill(connection, comp_id)
    add_round_times(connection, rounds)
    comp["equipment"] = equipment_control(connection, [r["codex"] for r in rounds])
    comp["cards"] = competition_cards(connection, comp_id)
    comp["card_effects"] = card_effects(connection, comp, rounds)
    comp["fis_url"] = fis_event_url(connection, [r["codex"] for r in rounds])
    return comp


FIS_EVENT = "https://www.fis-ski.com/DB/general/event-details.html?sectorcode=JP&eventid={eventid}&seasoncode={season}"
FIS_CALENDAR = "https://www.fis-ski.com/DB/ski-jumping/calendar-results.html?sectorcode=JP&seasoncode={season}&racecodex={codex}"


def fis_event_url(connection: sqlite3.Connection, codexes: list) -> str | None:
    """The FIS page of the event: event details with the eventid of the table calendar (the season of
    the lists), else the FIS calendar filtered by season and codex (it shows this event, one click on)."""
    codexes = sorted({c for c in codexes if c and len(str(c)) >= 8})
    if not codexes:
        return None
    marks = ",".join("?" * len(codexes))
    try:
        row = connection.execute(f"select eventid, season from calendar where codex in ({marks}) "
                                 "and eventid is not null and eventid <> '' limit 1", codexes).fetchone()
    except sqlite3.Error:
        row = None
    if row:
        eventid, season = (row["eventid"], row["season"]) if isinstance(row, dict) else row
        return FIS_EVENT.format(eventid=eventid, season=season)
    first = str(codexes[0])
    return FIS_CALENDAR.format(season=first[:4], codex=first[-4:])


def card_effects(connection: sqlite3.Connection, comp: dict, rounds: list[dict]) -> dict:
    """The red cards at this event (Overview › Equipment control): the quota cuts of the nations for the
    whole event (quota_events: the dates and the place) and per competition (codex, last 4 digits) the jumpers
    suspended there: the competitions the FIS list names as missed (team events too); a qualification
    belongs to the competition of its day; without that list the cup of the suspension from the card to the end."""
    import re
    cup = {"ICOC": "COC", "OWG": "WC", "WSC": "WC", "SFWC": "WC"}.get(comp["category"], comp["category"])
    first = lambda text: re.split(r"[ ,(-]", str(text or "").strip().lower())[0]
    # the codex of each report and the competition it counts for: a qualification belongs to the next
    # competition (W) after it, also on another day; the order of the rounds
    shown = sorted(((r["round_no"], r["date"], r["codex"], r["round_type"]) for r in rounds
                    if r["codex"] and r["date"] and r["round_type"] in ("Q", "W")))
    order: dict = {}
    target: dict = {}
    for no, day, codex, kind in shown:
        order.setdefault(codex[-4:], no)
        if kind == "Q":
            main = next(((d, c) for n, d, c, k in shown if k == "W" and n > no), (day, codex))
        else:
            main = (day, codex)
        target.setdefault(codex[-4:], (main[0], main[1][-4:]))
    # 2025/26 (cards from the DSQ/NPS, sie.cards): no suspension
    every = [c for c in cards_module.all_cards(connection) if c["gender"] == comp["gender"] and c["card"] == "Red"
             and c.get("season") != cards_module.DERIVED_SEASON]
    suspended: dict = {}
    for codex, (day, main) in target.items():
        for card in every:
            given = str(card.get("codex") or "")[-4:]
            if given and given in order and card["race_date"] in {d for _, d, _, _ in shown}:
                # a red card at this event: no start in its later qualifications and competitions
                hit = order[given] < order[codex]
            elif card["suspended"]:
                hit = any(f"({main})" in line and line.startswith(f"{day[8:10]}.{day[5:7]}.{day[:4]}")
                          for line in card["suspended"].splitlines())
            else:
                hit = (card["suspension_level"] == ("WC" if cup == "GP" else cup) and card["suspension_from"]
                       and card["suspension_until"] and card["suspension_from"] <= day <= card["suspension_until"]
                       and day > card["race_date"])
            if hit:
                suspended.setdefault(codex, []).append({k: card[k] for k in (
                    "name", "nsa", "fis_code", "race_date", "category", "place", "violation")})
    days = [d for _, d, _, _ in shown]
    cuts = [c for c in quota_cuts(connection, comp["gender"])
            if first(comp["place"]) and first(comp["place"]) in (c["quota_events"] or "").lower()
            and any(_in_quota_events(c["quota_events"], d) for d in days)]
    return {"suspended": suspended, "quota_cuts": cuts}


def _in_quota_events(text: str | None, day: str) -> bool:
    import re
    found = re.findall(r"(\d\d)\.(\d\d)\.(\d{4})", text or "")
    days = [f"{y}-{m}-{d}" for d, m, y in found]
    return bool(days) and days[0] <= day <= days[-1]


def pdf_url(connection: sqlite3.Connection, folder: str, source: str | None) -> str | None:
    """The FIS link of a PDF (table pdf_link), None when unknown."""
    if not source:
        return None
    try:
        row = connection.execute("SELECT url FROM pdf_link WHERE folder = ? AND pdf = ?",
                                 (folder, f"{source}.pdf")).fetchone()
    except sqlite3.OperationalError:   # database without the table yet
        return None
    return row["url"] if row else None


def add_pdf_urls(connection: sqlite3.Connection, folder: str, rounds: list[dict]) -> None:
    """round['rl_url'] / ['sl_url']: the FIS links of the result and start list."""
    for round_ in rounds:
        round_["rl_url"] = pdf_url(connection, folder, round_.get("source_rl"))
        round_["sl_url"] = pdf_url(connection, folder, round_.get("source_sl"))


def add_round_times(connection: sqlite3.Connection, rounds: list[dict]) -> None:
    """round['times']: start, end, weather … of the round from its result PDF
    (table pdf_round)."""
    sources = [r["source_rl"] for r in rounds if r.get("source_rl")]
    found: dict[str, list] = {}
    if sources:
        try:
            found = {row["source"]: json.loads(row["dgs"] or "[]") for row in connection.execute(
                f"SELECT source, dgs FROM pdf_round WHERE source IN ({', '.join('?' * len(sources))})", sources)}
        except sqlite3.OperationalError:   # database without the table yet
            found = {}
    # Rounds of the same PDF (two trainings in one RLT): the i-th of n gets
    # DG len - n + i; a single round the last DG (RL = the final round).
    of_source: dict[str, list] = {}
    for round_ in rounds:
        of_source.setdefault(round_.get("source_rl"), []).append(round_)
    for source, same in of_source.items():
        dgs = found.get(source) or []
        for index, round_ in enumerate(same):
            position = len(dgs) - len(same) + index
            round_["times"] = dgs[position] if 0 <= position < len(dgs) else None


def competition_cards(connection: sqlite3.Connection, comp_id: int) -> list[dict]:
    """The FIS cards (sie.sanctions) of the jumpers of a competition: the page marks an open
    yellow or an active red card at the day of a round."""
    codes = {r["fis_code"] for r in connection.execute(
        "SELECT DISTINCT j.fis_code FROM jump j JOIN round r ON r.round_id = j.round_id WHERE r.comp_id = ?", (comp_id,))}
    keys = ("fis_code", "card", "card_status", "valid_from", "valid_until", "superseded_by", "race_date", "category",
            "place", "violation", "remark", "red_number", "codex")
    return [{**{k: c[k] for k in keys}, "provisional": c.get("provisional", False)} for c in cards_module.all_cards(connection) if c["fis_code"] in codes]


def cards(connection: sqlite3.Connection, gender: str = "M", season: int | None = None) -> dict:
    """Lists › Cards: the cards of a season (default the newest): the FIS sanctions list (sie.sanctions),
    2025/26 from the DSQ/NPS of the result lists (sie.cards)."""
    every = [c for c in cards_module.all_cards(connection) if c["gender"] == gender]
    available = sorted({c["season"] for c in every}, reverse=True)
    if not available:
        return {"kind": "cards", "gender": gender, "available": [], "cards": []}
    season = season if season in available else available[0]
    rows = sorted((c for c in every if c["season"] == season), key=lambda c: (c["race_date"] or "", c["name"] or ""))
    rows.reverse()
    fetched = max((c["fetched"] or "" for c in rows), default="") or None
    return {"kind": "cards", "gender": gender, "available": available, "season": season, "fetched": fetched,
            "derived": season == cards_module.DERIVED_SEASON, "cards": rows, "today": date.today().isoformat()}


def quota_cuts(connection: sqlite3.Connection, gender: str = "M") -> list[dict]:
    """The quota reductions of the nations from red cards (FIS sanctions list), newest first."""
    try:
        return connection.execute(
            "SELECT nsa, quota_cut, quota_events, name, fis_code, race_date, category, place, violation FROM fis_sanction "
            "WHERE quota_cut > 0 AND gender = ? ORDER BY race_date DESC", (gender,)).fetchall()
    except sqlite3.OperationalError:
        return []


def equipment_control(connection: sqlite3.Connection, codexes: list) -> list[dict]:
    """The Equipment Control Reports of the competitions (codex) of the rounds."""
    codexes = sorted({c for c in codexes if c})
    if not codexes:
        return []
    try:
        rows = connection.execute(
            f"SELECT * FROM equipment_control WHERE codex IN ({', '.join('?' * len(codexes))}) "
            "ORDER BY codex, folder", codexes).fetchall()
    except sqlite3.OperationalError:   # database without the table yet
        return []
    result, seen = [], set()
    for row in rows:
        if row["codex"] in seen:   # the same report in two event folders
            continue
        seen.add(row["codex"])
        for column in ("controllers", "remarks", "nations", "sanctions", "sanction_remarks"):
            row[column] = json.loads(row[column]) if row[column] else []
        row.pop("size", None)
        result.append(row)
    return result


PDF_HILL = ("hs", "hs95", "k", "meter_value", "gate_factor", "headwind", "tailwind")


def pdf_hill(connection: sqlite3.Connection, comp_id: int) -> dict | None:
    """The hill values printed in the result PDFs of the competition (the
    most frequent set; sheet Daten, table pdf_hill), None without any."""
    try:
        rows = connection.execute(
            f"SELECT {', '.join('p.' + c for c in PDF_HILL)} FROM round r "
            "JOIN pdf_hill p ON p.source = r.source_rl WHERE r.comp_id = ?", (comp_id,)).fetchall()
    except sqlite3.OperationalError:   # database without the table yet
        return None
    sets = Counter(tuple((c, row[c]) for c in PDF_HILL) for row in rows)
    return dict(sets.most_common(1)[0][0]) if sets else None


def load_round(connection: sqlite3.Connection, round_: dict, hill: dict | None) -> None:
    """The jumps of a round with everything computed: 'jumps', 'gate_points'."""
    columns = ", ".join(f"j.{column}" for column in JUMP_COLUMNS)
    jumps = connection.execute(
        f"SELECT {columns}, p.surname, p.firstname, p.birth_year, p.dob, p.nsa AS jumper_nsa "
        "FROM jump j LEFT JOIN jumper p ON p.fis_code = j.fis_code "
        "WHERE j.round_id = ? ORDER BY j.start_order", (round_["round_id"],)
    ).fetchall()
    drop_empty_jumps(jumps)
    drop_placeholder_judges(jumps)
    add_order_and_names(jumps)
    add_gate_in_effect(jumps)
    drop_unmeasured_speed(jumps)
    round_["jumps"] = jumps
    round_["gate_points"] = gate_points(jumps)
    add_coach_request(jumps, round_["gate_points"], hill)
    add_distance_points(jumps, hill)
    add_round_points(jumps)
    add_single_round_total(connection, round_["round_id"], jumps)
    drop_unmeasured_judges(jumps)   # after the round points: they keep the points of the list
    add_dgw(jumps, hill)
    add_median_deviation(jumps)
    add_ranks(jumps)


# The rounds computed for the jumper page, kept (jumpers of a team share
# their rounds): round_id -> (jumps, gate_points); emptied when the database
# file changes (import). The least recently used go first.
ROUND_CACHE: "OrderedDict[int, tuple]" = OrderedDict()
ROUND_CACHE_SIZE = 400
_cache_stamp: list = [None]


def _db_stamp(connection: sqlite3.Connection):
    try:
        for row in connection.execute("PRAGMA database_list").fetchall():
            name = row["name"] if isinstance(row, dict) else row[1]
            file = row["file"] if isinstance(row, dict) else row[2]
            if name == "main" and file:
                # the count of data changes (db.generation_triggers): a setting or a stored list keeps the caches
                try:
                    row = connection.execute("SELECT n FROM data_generation WHERE id = 1").fetchone()
                    if row is not None:
                        return (file, "gen", row["n"] if isinstance(row, dict) else row[0])
                except sqlite3.Error:   # an older database: its file time
                    pass
                stat = Path(file).stat()
                return (file, stat.st_mtime_ns, stat.st_size)
    except (OSError, sqlite3.Error):
        pass
    return None


def cached_round(connection: sqlite3.Connection, round_: dict, hill: dict | None) -> None:
    """load_round, from the cache when the round is there (copies of the
    jumps: the caller adds to them)."""
    stamp = _db_stamp(connection)
    if stamp is None:   # in memory (tests): no cache
        load_round(connection, round_, hill)
        return
    if stamp != _cache_stamp[0]:
        ROUND_CACHE.clear()
        _cache_stamp[0] = stamp
    key = round_["round_id"]
    if key not in ROUND_CACHE:
        load_round(connection, round_, hill)
        ROUND_CACHE[key] = ([dict(j) for j in round_["jumps"]], round_["gate_points"])
        while len(ROUND_CACHE) > ROUND_CACHE_SIZE:
            ROUND_CACHE.popitem(last=False)
        return
    ROUND_CACHE.move_to_end(key)
    jumps, gate_points_ = ROUND_CACHE[key]
    round_["jumps"] = [dict(j) for j in jumps]
    round_["gate_points"] = gate_points_


MIN_SPEED = 50.0   # km/h: below it the speed was not measured (0.0 in some lists)
SPEED_OFF = 6.0    # km/h off the gate trend: measured wrong
SPEED_OFF_JUMPS = 5   # with fewer measured jumps in the round the trend does not tell which one is wrong
MIN_JPTS = 18.0    # judges points: below it (a mean mark under 6) not judged (0 in some lists)
JUDGE_COLUMNS = ("j_a", "j_b", "j_c", "j_d", "j_e")


def drop_empty_jumps(jumps: list[dict]) -> None:
    """A distance of 0.0 m (Lejskova, AC Seefeld 0423, trial: gate 0, no speed) is no jump: no values and
    no ranks of it (the DB keeps them)."""
    for jump in jumps:
        if jump["distance"] is not None and jump["distance"] <= 0:
            for column in ("speed", "speed_rank", "distance", "distance_rank", "dpts", "jpts", *JUDGE_COLUMNS, "gate",
                           "gate_jury", "coach_gate", "gate_pts", "wind", "wpts", "rpts", "round_rank", "total"):
                jump[column] = None


def drop_placeholder_judges(jumps: list[dict]) -> None:
    """A round where every jump has five times 20.0 (AC Oberstdorf 0291-0294, trials) was not judged: no marks,
    no judges points, and the round points without them. A single jump with five times 20.0 stays."""
    judged = [j for j in jumps if j["jpts"] is not None]
    if len(judged) < 5 or any(j[column] != 20 for j in judged for column in JUDGE_COLUMNS):
        return
    for jump in judged:
        if jump["rpts"] is not None and jump["dpts"] is not None:
            jump["rpts"] = max(0.0, round(jump["dpts"] + (jump["wpts"] or 0) + (jump["gate_pts"] or 0), 1)) + 0.0
        for column in ("jpts", *JUDGE_COLUMNS):
            jump[column] = None


def add_single_round_total(connection: sqlite3.Connection, round_id: int, jumps: list[dict]) -> None:
    """An individual competition with one round only (COC Val di Fiemme 0458): its total, not in the DB, is the
    round points. Only from the final list (…RL, not RL1: the second round may follow); not in team events
    (bib «8-2»)."""
    if any(j["total"] is not None or "-" in str(j["bib"] or "") for j in jumps):
        return
    row = connection.execute(
        "SELECT r.source_rl AS source, (SELECT COUNT(*) FROM round o WHERE o.comp_id = r.comp_id AND o.codex = r.codex "
        "AND o.round_type = 'W') AS rounds FROM round r WHERE r.round_id = ? AND r.round_type = 'W'",
        (round_id,)).fetchone()
    if row and row["rounds"] == 1 and str(row["source"] or "").endswith("RL"):
        for jump in jumps:
            if jump["status"] not in NOT_JUMPED:
                jump["total"] = jump["rpts"]


def drop_unmeasured_speed(jumps: list[dict]) -> None:
    """A speed under 50 km/h counts as not measured: no speed, no speed rank
    (the DB keeps the value; the gate trend, TAS and ranks go without it). Far off the trend: add_speed_deviation."""
    for jump in jumps:
        if jump["speed"] is not None and jump["speed"] < MIN_SPEED:
            jump["speed"] = None
            jump["speed_rank"] = None


def drop_unmeasured_judges(jumps: list[dict]) -> None:
    """Judges points under 18 (a mean mark under 6) count as not judged: no
    judges points, no marks (the DB keeps them; the round points stay)."""
    for jump in jumps:
        if jump["jpts"] is not None and jump["jpts"] < MIN_JPTS:
            jump["jpts"] = None
            for column in JUDGE_COLUMNS:
                jump[column] = None


def jumpers(connection: sqlite3.Connection) -> list[dict]:
    """All jumpers with jumps in the database (for the jumper picker)."""
    return connection.execute(
        "SELECT j.fis_code, COUNT(*) AS jumps, COALESCE(p.nsa, MAX(j.nsa)) AS nsa, "
        "GROUP_CONCAT(DISTINCT j.nsa) AS pdf_nsas, "   # NSAs of his result lists (AIN besides BLR)
        "COALESCE(p.surname, MAX(j.name_pdf)) AS surname, p.firstname, p.gender, p.birth_year "
        "FROM jump j LEFT JOIN jumper p ON p.fis_code = j.fis_code "
        "GROUP BY j.fis_code ORDER BY nsa, surname, p.firstname"
    ).fetchall()


BEST_KEYS = ("distance", "dgw", "rpts", "total", "points")
REFERENCE_KEYS = ("points", "dgw", "distance", "speed_dev")


def round_points(jump: dict) -> float | None:
    """Points of the round: Rpts, where the list prints none (qualification)
    Dpts + Jpts + Wpts + Gpts."""
    if jump["status"] in NOT_JUMPED:
        return None
    if jump["rpts"] is not None:
        return jump["rpts"]
    if jump["dpts"] is None:
        return None
    return round(jump["dpts"] + (jump["jpts"] or 0) + (jump["wpts"] or 0) + (jump["gate_pts"] or 0), 1) + 0.0


def final_ranks(rounds: list[dict], mine: dict[int, dict]) -> list[int | str]:
    """The values of final_results."""
    return [value for value, _ in final_results(rounds, mine)]


def final_results(rounds: list[dict], mine: dict[int, dict]) -> list[tuple[int | str, int]]:
    """Final rank per competition (codex of the W rounds) of the event, in
    the order of the rounds: the rank of his last competition round (not
    qualified for the final round: that of round 1); 'DNQ' when he jumped
    the qualification (own codex) but not the competition after it (or the
    list says 'Not Qualified'), 'DSQ' when disqualified without a rank. rounds: all rounds of the event;
    mine: his jump per round_id. Returns (value, round_id of the round it
    comes from) per competition."""
    results: dict = {}
    source: dict = {}
    for i, round_ in enumerate(rounds):
        jump = mine.get(round_["round_id"])
        kind = round_["round_type"]
        if kind == "W":
            results.setdefault(round_["codex"], None)
            if jump and jump["rank"] is not None and jump["status"] not in NOT_JUMPED:
                results[round_["codex"]] = jump["rank"]
                source[round_["codex"]] = round_["round_id"]
            elif jump and jump["status"] == "DSQ" and not isinstance(results[round_["codex"]], int):
                results[round_["codex"]] = "DSQ"
                source[round_["codex"]] = round_["round_id"]
        elif kind == "Q" and jump and jump["status"] != "DNS":
            # The competition after it; none in the data (cancelled, not yet
            # imported): only what the list says ('Not Qualified', DSQ).
            target = next((r["codex"] for r in rounds[i + 1:] if r["round_type"] == "W"), None)
            if jump["status"] == "DSQ":
                value = "DSQ"
            elif jump["status"] == "Not Qualified" or target is not None:
                value = "DNQ"
            else:
                continue
            target = target or round_["codex"]
            if results.get(target) is None:
                results[target] = value   # a W rank of that codex found later replaces it
                source[target] = round_["round_id"]
    return [(value, source[codex]) for codex, value in results.items() if value is not None]


def data_stamp(connection: sqlite3.Connection) -> str | None:
    """The state of the results and cards (comp_change, sie.db): the same as long as nothing of them changes."""
    try:
        n = connection.execute("SELECT COUNT(*) AS events, SUM(n) AS s, MAX(n) AS n FROM comp_change").fetchone()
        c = connection.execute("SELECT COUNT(*) AS cards, MAX(fetched) AS f FROM fis_sanction").fetchone()
    except sqlite3.Error:   # an older database
        return None
    return "/".join(str(v) for row in (n, c) for v in (row.values() if isinstance(row, dict) else row))


def jumper(connection: sqlite3.Connection, fis_code: int) -> dict | None:
    """A jumper with all his jumps: per event (newest first) the rounds he
    jumped (ascending) with his jump, the field size and the best values of
    the round (for the bars). The page reads it from page_store.jumper (the events stored)."""
    comps = jumper_competitions(connection, fis_code)
    rest = jumper_rest(connection, fis_code)
    if not rest.pop("known") and not comps:
        return None
    return {"events": [competition_entries(connection, c["comp_id"], fis_code)[fis_code] for c in comps], **rest}


def jumper_competitions(connection: sqlite3.Connection, fis_code: int) -> list[dict]:
    """comp_id and state (n, comp_change) of his events, the newest first."""
    sql = ("SELECT c.comp_id, c.date, c.name, {n} AS n FROM competition c {join} WHERE c.comp_id IN "
           "(SELECT r.comp_id FROM jump j JOIN round r ON r.round_id = j.round_id WHERE j.fis_code = ?)")
    try:
        rows = connection.execute(sql.format(n="COALESCE(x.n, 0)", join="LEFT JOIN comp_change x ON x.comp_id = c.comp_id"),
                                  (fis_code,)).fetchall()
    except sqlite3.OperationalError:   # an older database without comp_change
        rows = connection.execute(sql.format(n="NULL", join=""), (fis_code,)).fetchall()
    return sorted(rows, key=lambda c: (c["date"] or "", c["name"]), reverse=True)


def jumper_rest(connection: sqlite3.Connection, fis_code: int) -> dict:
    """The jumper page without the events; known: he is in the list of jumpers."""
    person = connection.execute("SELECT * FROM jumper WHERE fis_code = ?", (fis_code,)).fetchone()
    return {"known": person is not None, "jumper": person or {"fis_code": fis_code},
            "sanctions": jumper_sanctions(connection, fis_code), "cards": jumper_cards(connection, fis_code),
            "cups": jumper_cups(connection, fis_code), "personal": jumper_personal(connection, fis_code),
            "info": jumper_info.info(connection, fis_code)}


def competition_entries(connection: sqlite3.Connection, comp_id: int, only: int | None = None) -> dict[int, dict]:
    """{fis_code: the event on his jumper page} of every jumper (only: of this one)."""
    comp = connection.execute(
        "SELECT comp_id, name, date, gender, category, hill_id FROM competition WHERE comp_id = ?", (comp_id,)).fetchone()
    hill = connection.execute("SELECT * FROM hill WHERE hill_id = ?", (comp["hill_id"],)).fetchone()
    if hill:
        hill["hs95"] = hs95(hill["hs"])
    comp["hill"] = {"k": hill["k"], "hs": hill["hs"], "pts_per_m": hill["pts_per_m"]} if hill else None
    rounds = connection.execute(
        "SELECT round_id, jump_id, round_no, round_type, date, codex, source_rl FROM round "
        "WHERE comp_id = ? ORDER BY round_no", (comp_id,)).fetchall()
    round_labels(rounds)
    every = [dict(r) for r in rounds]   # the wind: one value from all rounds of the event
    for round_ in every:
        cached_round(connection, round_, hill)
    slope = wind_slope(every, hill)
    jumped: dict = defaultdict(set)
    for r in connection.execute("SELECT j.round_id, j.fis_code FROM round r JOIN jump j ON j.round_id = r.round_id "
                                "WHERE r.comp_id = ?" + ("" if only is None else " AND j.fis_code = ?"),
                                (comp_id,) if only is None else (comp_id, only)).fetchall():
        jumped[r["fis_code"]].add(r["round_id"])
    # the values of a round depend on the rounds he jumped (the gate trend of the speed): once per set of rounds
    groups: dict = defaultdict(list)
    for fis_code, ids in jumped.items():
        groups[frozenset(ids)].append(fis_code)
    out = {}
    for ids, jumpers_ in groups.items():
        loaded = [dict(r) for r in rounds if r["round_id"] in ids]
        for round_ in loaded:
            cached_round(connection, round_, hill)
        add_speed_deviation(loaded)   # the gate trend over the rounds of the event he jumped
        fields = [_round_field(round_, slope) for round_ in loaded]
        add_pdf_urls(connection, comp["name"], loaded)
        for fis_code in jumpers_:
            his = [{**round_, "jump": field[fis_code]} for round_, field in zip(loaded, fields)]
            mine = {round_["round_id"]: round_["jump"] for round_ in his}
            results = [(rank_after_cut(connection, rounds, round_id, fis_code) or value
                        if isinstance(value, int) else value, round_id)
                       for value, round_id in final_results(rounds, mine)]
            out[fis_code] = {**comp, "rounds": his, "results": [value for value, _ in results],
                             "result_rounds": [round_id for _, round_id in results]}   # the jump behind each result
    return out


def _round_field(round_: dict, slope: float | None) -> dict[int, dict]:
    """The values of the field into the round (its jumps taken out); returns {fis_code: jump}."""
    jumps = round_.pop("jumps")
    round_.pop("gate_points")
    for j in jumps:
        j["points"] = round_points(j)
    round_["rank_of"] = sum((j["rank"] or j["round_rank"]) is not None for j in jumps)
    # No gate in the list (no gate/wind compensation, e.g. OPA, FC): DGW unknown.
    round_["no_gate"] = all(j["gate"] is None for j in jumps)
    round_["best"] = {key: max((j[key] for j in jumps if j[key] is not None
                                and j["status"] not in NOT_JUMPED), default=None)
                      for key in BEST_KEYS}
    # The 1st, 10th and 30th value of the round (references Top 1 / 10 / 30):
    # points, DGW, distance and ±Med of the speed (the fastest, gate corrected).
    for key in REFERENCE_KEYS:
        ranked = sorted((j[key] for j in jumps if j.get(key) is not None
                         and j["status"] not in NOT_JUMPED), reverse=True)
        round_["best"][key] = ranked[0] if ranked else None
        round_["best"][f"{key}_10"] = ranked[9] if len(ranked) >= 10 else None
        round_["best"][f"{key}_30"] = ranked[29] if len(ranked) >= 30 else None
    round_["median"] = round_medians(jumps)
    round_["wind_slope"] = slope if round_["median"]["count"] >= 10 else None   # metres per m/s, of the event
    round_["jpts_trend"] = jpts_trend(jumps)
    return {j["fis_code"]: j for j in jumps}


def round_medians(jumps: list[dict]) -> dict:
    """The median of the round (jumps made): wind, wind points, judges points, start order."""
    made = [j for j in jumps if j["status"] not in NOT_JUMPED]
    out = {}
    for key in ("wind", "wpts", "jpts", "gate_pts", "distance"):
        values = [j[key] for j in made if j.get(key) is not None]
        out[key] = round(statistics.median(values), 3) if values else None
    out["count"] = len(made)
    return out


def wind_slope(rounds: list[dict], hill: dict | None) -> float | None:
    """Metres per m/s of wind: one value for the event (rounds: all of them, with their jumps). Each jumper is compared with
    himself (his jumps less his own mean), then with the round: the better ones jump later, in another wind, and a plain trend
    over the wind takes their strength for the wind (110 events checked 2026-12-29: 0.6 instead of 1.4 m per m/s uncertain).
    None: fewer than 60 jumps or almost the same wind for all. Kept between 0 and 15 m per m/s."""
    meter = (hill or {}).get("pts_per_m")
    if not meter:
        return None
    jumps, own = [], defaultdict(list)
    for number, r in enumerate(rounds):
        for j in r["jumps"]:
            if j["status"] not in NOT_JUMPED and j.get("wind") is not None and j.get("distance") and j["fis_code"]:
                point = (j["wind"], j["distance"] + (j["gate_pts"] or 0) / meter)
                jumps.append((number, j["fis_code"], point))
                own[j["fis_code"]].append(point)
    mean = lambda points: tuple(sum(p[k] for p in points) / len(points) for k in (0, 1))
    usual = {fis: mean(points) for fis, points in own.items() if len(points) > 1}
    by_round = defaultdict(list)
    for number, fis, (x, y) in jumps:
        if fis in usual:
            by_round[number].append((x - usual[fis][0], y - usual[fis][1]))
    sxx, sxy, n = 0.0, 0.0, 0
    for points in by_round.values():
        if len(points) >= 10:
            mx, my = mean(points)
            sxx += sum((x - mx) ** 2 for x, _ in points)
            sxy += sum((x - mx) * (y - my) for x, y in points)
            n += len(points)
    if n < 60 or sxx / n < 0.01:   # σ under 0.1 m/s
        return None
    return round(min(15.0, max(0.0, sxy / sxx)), 2)


def jpts_trend(jumps: list[dict]) -> dict | None:
    """Judges points over the distance in the round: least squares
    jpts = a + b × distance; None with fewer than 10 judged jumps or no
    spread of the distance."""
    points = [(j["distance"], j["jpts"]) for j in jumps if j["status"] not in NOT_JUMPED
              and j.get("jpts") is not None and j.get("distance") is not None]
    if len(points) < 10:
        return None
    mx = sum(x for x, _ in points) / len(points)
    my = sum(y for _, y in points) / len(points)
    sxx = sum((x - mx) ** 2 for x, _ in points)
    if sxx / len(points) < 1:   # (almost) the same distance for all (σ under 1 m)
        return None
    b = sum((x - mx) * (y - my) for x, y in points) / sxx
    return {"a": round(my - b * mx, 4), "b": round(b, 4)}


def jumper_sanctions(connection: sqlite3.Connection, fis_code: int) -> list[dict]:
    """His sanctions in the Equipment Control Reports: codex, place, date, card, violation."""
    try:
        rows = connection.execute("SELECT codex, place, date, cup, event, url, sanctions FROM equipment_control "
                                  "WHERE sanctions LIKE ?", (f"%{fis_code}%",)).fetchall()
    except sqlite3.OperationalError:
        return []
    out, seen = [], set()
    for row in rows:
        for sanction in json.loads(row["sanctions"] or "[]"):
            if str(sanction.get("fis_code")) != str(fis_code) or (row["codex"], sanction.get("violation")) in seen:
                continue
            seen.add((row["codex"], sanction.get("violation")))
            out.append({"codex": row["codex"], "place": row["place"], "date": row["date"], "cup": row["cup"],
                        "event": row["event"], "url": row["url"], "card": sanction.get("card"), "violation": sanction.get("violation"),
                        "remarks": sanction.get("remarks")})
    return sorted(out, key=lambda s: s["codex"])


def jumper_cards(connection: sqlite3.Connection, fis_code: int) -> list[dict]:
    """His yellow and red cards of the FIS sanctions list (sie.sanctions)."""
    return [c for c in cards_module.all_cards(connection) if c["fis_code"] == fis_code]


def jumper_personal(connection: sqlite3.Connection, fis_code: int) -> dict:
    """Jumper › Info › Personal: the spellings of the result lists, the nations in order (a change gets its
    date: from the first jump for the new one) and the jumps and competitions per cup and type of round
    (T training, P trial, Q qualification, W competition; jumps made, competitions with a jump made)."""
    rows = connection.execute(
        "SELECT j.name_pdf, j.nsa, j.status, COALESCE(r.date, c.date) AS date, r.round_type, r.comp_id, c.category FROM jump j "
        "JOIN round r ON r.round_id = j.round_id JOIN competition c ON c.comp_id = r.comp_id "
        "WHERE j.fis_code = ? ORDER BY COALESCE(r.date, c.date), r.round_no", (fis_code,)).fetchall()
    # every spelling once (first and last jump, jumps); the nations as runs in order (a change: the date
    # of the first jump for the new nation)
    by_name: dict = {}
    nations: list[dict] = []
    for row in rows:
        # «TORAZZA Emely*»: a mark of some OPA/GP lists (no legend), not a spelling
        name = " ".join((row["name_pdf"] or "").rstrip("* ").split())
        if name:
            entry = by_name.setdefault(name.upper(), {"name": name, "from": row["date"], "to": row["date"], "jumps": 0})
            entry["to"], entry["jumps"] = row["date"], entry["jumps"] + 1
        if row["nsa"]:
            if nations and nations[-1]["nsa"] == row["nsa"]:
                nations[-1]["to"], nations[-1]["jumps"] = row["date"], nations[-1]["jumps"] + 1
            else:
                nations.append({"nsa": row["nsa"], "from": row["date"], "to": row["date"], "jumps": 1})
    names = sorted(by_name.values(), key=lambda n: n["from"])
    stats: dict = {}
    for row in rows:
        if row["status"] in NOT_JUMPED:
            continue
        cup = stats.setdefault(row["category"] or "?", {"T": 0, "P": 0, "Q": 0, "W": 0, "jumps": 0, "comps": set(),
                                                         "from": row["date"], "to": row["date"]})
        cup[row["round_type"] or "W"] = cup.get(row["round_type"] or "W", 0) + 1
        cup["jumps"] += 1
        cup["to"] = row["date"]
        if row["round_type"] == "W":
            cup["comps"].add(row["comp_id"])
    per_cup = sorted(({"cup": k, **{x: v for x, v in c.items() if x != "comps"}, "comps": len(c["comps"])}
                      for k, c in stats.items()), key=lambda c: -c["jumps"])
    aliases = [r["alias"] for r in connection.execute("SELECT alias FROM jumper_alias WHERE fis_code = ? ORDER BY alias",
                                                       (fis_code,)).fetchall()]
    # personal best: the longest jump in a competition round (W) made, standing first (a fall only when longer:
    # shown with the fall)
    best = connection.execute(
        "SELECT j.distance, j.fall, r.date, c.category, c.place, h.hs FROM jump j JOIN round r ON r.round_id = j.round_id "
        "JOIN competition c ON c.comp_id = r.comp_id LEFT JOIN hill h ON h.hill_id = c.hill_id "
        "WHERE j.fis_code = ? AND r.round_type = 'W' AND j.distance IS NOT NULL "
        "AND (j.status IS NULL OR j.status NOT IN ('DNS', 'NPS', 'DSQ')) "
        "ORDER BY j.distance DESC, j.fall IS NOT NULL AND j.fall != 0, r.date LIMIT 1", (fis_code,)).fetchone()
    return {"names": names, "nations": nations, "cups": per_cup, "aliases": aliases, "best": best}


def jumper_cups(connection: sqlite3.Connection, fis_code: int) -> list[dict]:
    """His cup standings (sie.standings): per cup, gender and season the
    events with his points (0 where none), his total and rank, the leader's total."""
    try:
        rows = connection.execute("SELECT cup, gender, season, rank, total, points FROM cup_standing "
                                  "WHERE fis_code = ? ORDER BY season, cup", (fis_code,)).fetchall()
    except sqlite3.OperationalError:   # database without the tables yet
        return []
    out = []
    for row in rows:
        key = (row["cup"], row["gender"], row["season"])
        points = {int(k): v for k, v in json.loads(row["points"] or "{}").items()}
        events = [{"no": e["event_no"], "place": e["place"], "date": e["date"], "points": points.get(e["event_no"], 0)}
                  for e in connection.execute("SELECT event_no, place, date FROM cup_standing_event "
                                              "WHERE cup = ? AND gender = ? AND season = ? ORDER BY event_no", key)]
        leader = connection.execute("SELECT MAX(total) AS m FROM cup_standing WHERE cup = ? AND gender = ? AND season = ?",
                                    key).fetchone()["m"]
        count = connection.execute("SELECT COUNT(*) AS n FROM cup_standing WHERE cup = ? AND gender = ? AND season = ?",
                                   key).fetchone()["n"]
        out.append({"cup": row["cup"], "gender": row["gender"], "season": row["season"], "rank": row["rank"],
                    "total": row["total"], "leader": leader, "ranked": count, "events": events})
    return out


# From the season 2025/26 a DSQ in the final round takes the points of the earlier rounds
# too (no rank); before, he kept them and the result list ranked him by them.
DSQ_LOSES_ALL = "2025-05-01"
# Those who kept them all the same, (fis_code, codex): Seto, WC W Klingenthal 13.12.2025, DSQ in round 2 for a late start
# (ICR 441.6.5), 30th with 1 point in the list and the standings (right, Daniel 27.12.2026). The only one of 2025/26 not for
# her equipment: all others lost round 1 too (compared with the standings: about 35 competitions).
DSQ_KEEPS = {(6388, "2026JP3226")}


def rank_after_cut(connection: sqlite3.Connection, rounds: list[dict], round_id: int,
                   fis_code: int) -> int | str | None:
    """Final rank as in the result list when his result is not a rank of the final round
    of the codex. Not in the final round: after the finalists, by his points among the
    others (Lahti: 31st of round 1, 29th). DNS in the final round: ranked with the points of
    the earlier rounds among the finalists. DSQ in the final round: from 2025/26 'DSQ'
    (the others move up; the standings since summer 2025); before, ranked with the points of the earlier rounds among the
    finalists (Oberstdorf 25.01.2025: Kraft 12th of round 1, 29th). None: a rank of the
    final round, or no final round."""
    round_ = next((r for r in rounds if r["round_id"] == round_id), None)
    if not round_ or round_["round_type"] != "W":
        return None
    codex_rounds = [r for r in rounds if r["round_type"] == "W" and r["codex"] == round_["codex"]]
    if codex_rounds[-1]["round_id"] == round_id:
        return None
    final, ranks = _placings(connection, codex_rounds)
    if not final:
        return None
    if fis_code in final:
        if final[fis_code]["status"] not in ("DSQ", "DNS"):
            return None
        return ranks.get(fis_code, final[fis_code]["status"])
    return ranks.get(fis_code)


def codex_ranks(connection: sqlite3.Connection, codex_rounds: list[dict]) -> dict[int, int]:
    """{fis_code: final rank} of one competition (its W rounds in order) as in the result list, by the rules of
    rank_after_cut: the ranks of the final round, DNS there (before 2025/26 also DSQ) with the points of the
    earlier rounds among the finalists (as DSQ_KEEPS), the others after them by their points.
    Without a rank (DSQ in the final round from 2025/26, DSQ/DNS/NPS earlier): not in it. SJP52 (golf)."""
    return _placings(connection, codex_rounds)[1]


def _placings(connection: sqlite3.Connection, codex_rounds: list[dict]) -> tuple[dict, dict]:
    """The rows of the final round and {fis_code: rank} of every jumper with a place (rank_after_cut)."""
    if not codex_rounds:
        return {}, {}
    last = codex_rounds[-1]["round_id"]
    final = {row["fis_code"]: row for row in connection.execute(
        "SELECT fis_code, rank, status, COALESCE(total, rpts) AS points FROM jump WHERE round_id = ?", (last,)).fetchall()}
    if not final:
        return {}, {}
    day = codex_rounds[-1].get("date")
    old_rule = bool(day) and day < DSQ_LOSES_ALL
    earlier: dict = {}   # the last earlier jump of each jumper
    for r in codex_rounds[:-1]:
        for row in connection.execute("SELECT fis_code, rank, status, COALESCE(total, rpts) AS points FROM jump "
                                      "WHERE round_id = ?", (r["round_id"],)).fetchall():
            earlier[row["fis_code"]] = row
    kept = lambda fis: (earlier.get(fis) and earlier[fis]["status"] not in NOT_JUMPED
                        and earlier[fis]["points"] is not None)
    # the finalists with a rank in the list: ranked in the final round; with the points of
    # the earlier rounds a DNS there (always: Wolny, Oberhof 15.02.2026, 29th of round 1,
    # DNS, 30th) and before 2025/26 a DSQ
    keeps = ("DNS", "DSQ") if old_rule else ("DNS",)
    finalists = {fis: row["points"] for fis, row in final.items()
                 if row["rank"] is not None and row["status"] not in NOT_JUMPED and row["points"] is not None}
    finalists.update({fis: earlier[fis]["points"] for fis, row in final.items()
                      if (row["status"] in keeps or (fis, codex_rounds[-1].get("codex")) in DSQ_KEEPS) and kept(fis)})
    ranks = {fis: row["rank"] for fis, row in final.items() if row["rank"] is not None and row["status"] not in ("DSQ", "DNS")}
    ranks.update({fis: 1 + sum(points > finalists[fis] for points in finalists.values())
                  for fis, row in final.items() if row["status"] in ("DSQ", "DNS") and fis in finalists})
    valid = {fis: row["points"] for fis, row in earlier.items() if fis not in final and kept(fis)}
    ranks.update({fis: len(finalists) + 1 + sum(points > valid[fis] for points in valid.values()) for fis in valid})
    # a round with ranks but no points in the DB (Wisla COC 11.08.2019): after them by the rank of that round
    rest = {fis: row["rank"] for fis, row in earlier.items() if fis not in final and fis not in valid
            and row["status"] not in NOT_JUMPED and row["points"] is None and row["rank"] is not None}
    start = len(finalists) + len(valid)
    ranks.update({fis: start + 1 + sum(r < rest[fis] for r in rest.values()) for fis in rest})
    return final, ranks


def hs95(hs: float | None) -> float | None:
    """95 % of the hill size, rounded down to 0.5 m (HS140 -> 133.0, HS117 -> 111.0)."""
    return math.floor(hs * 0.95 * 2) / 2 if hs else None


def add_order_and_names(jumps: list[dict]) -> None:
    """'order': position among the jumpers at the start (start list without DNS,
    NPS included, as in the workbooks); 'short': 'RIM'."""
    order = 0
    for jump in jumps:
        started = jump["start_order"] is not None and jump["status"] != "DNS"
        order += started
        jump["order"] = order if started else None
        name = (jump["name_pdf"] or "").split(" ")
        surname = jump.pop("surname") or (name[0] if name else "")
        firstname = jump.pop("firstname") or (name[-1] if len(name) > 1 else "")
        jump["short"] = short_name(surname, firstname)
        # Country for flag and favourite: the jumper's own NSA in a mixed team
        # and for a neutral athlete (AIN); shown as «AIN (BLR)».
        jump["country"] = ((jump["jumper_nsa"] or jump["nsa"]) if jump["nsa"] in TEAM_CODES + NEUTRAL_CODES
                           else jump["nsa"])
        if jump.get("ski_brand"):
            jump["ski_brand"] = SKI_BRANDS.get(jump["ski_brand"], jump["ski_brand"])


def add_gate_in_effect(jumps: list[dict]) -> None:
    """'gate_now': the jury gate at the moment of the jump; NPS and DSQ (without
    gate) take the one of the jumper before (the first ones: after)."""
    started = [j for j in jumps if j["order"] is not None]
    for jump in started:
        gate = jump["gate_jury"] if jump["gate_jury"] is not None else jump["gate"]
        jump["gate_now"] = gate
    last = None
    for jump in started:
        last = jump["gate_now"] if jump["gate_now"] is not None else last
        jump["gate_now"] = last
    following = None
    for jump in reversed(started):
        following = jump["gate_now"] if jump["gate_now"] is not None else following
        jump["gate_now"] = following
    for jump in jumps:
        jump.setdefault("gate_now", None)


def gate_points(jumps: list[dict]) -> dict[int, float]:
    """Gate points per gate of a round, from the jumpers without coach request
    (no gate points in the list = base gate = 0). Gates nobody jumped are
    interpolated between their neighbours, outside extrapolated (one gate more
    on each side)."""
    rated = [j for j in jumps if j["gate"] is not None and not j["coach_gate"]
             and j["status"] not in NOT_JUMPED]
    if not any(j["gate_pts"] is not None for j in rated):
        return {}
    counts: dict[int, Counter] = defaultdict(Counter)
    for jump in rated:
        counts[int(jump["gate"])][jump["gate_pts"] or 0.0] += 1
    known = {gate: counter.most_common(1)[0][0] for gate, counter in counts.items()}
    shown = [int(g) for j in jumps for g in (j["gate"], j["gate_jury"]) if g is not None]
    slope = None
    if len(known) >= 2:
        mean_gate = sum(known) / len(known)
        mean_pts = sum(known.values()) / len(known)
        slope = (sum((g - mean_gate) * (p - mean_pts) for g, p in known.items())
                 / sum((g - mean_gate) ** 2 for g in known))
    points: dict[int, float] = {}
    for gate in range(min(shown) - 1, max(shown) + 2):
        below = max((g for g in known if g <= gate), default=None)
        above = min((g for g in known if g >= gate), default=None)
        if below == gate:
            value = known[gate]
        elif below is not None and above is not None:
            value = known[below] + (known[above] - known[below]) * (gate - below) / (above - below)
        elif slope is not None:
            nearest = below if below is not None else above
            value = known[nearest] + slope * (gate - nearest)
        else:
            continue
        points[gate] = round(value, 1) + 0.0
    return points


def add_coach_request(jumps: list[dict], points: dict[int, float], hill: dict | None) -> None:
    """Coach request: 'jury_gate_pts' (what the others got at the jury gate),
    'coach_success' (distance >= HS 95 %), 'coach_pts' (gate points of the list
    minus those of the jury gate) and 'coach_missed' (the points of the lower
    gate he did not get)."""
    limit = hill["hs95"] if hill else None
    for jump in jumps:
        if not jump["coach_gate"] or jump["gate_jury"] is None:
            continue
        jury = points.get(int(jump["gate_jury"]))
        target = points.get(int(jump["gate"])) if jump["gate"] is not None else None
        jump["jury_gate_pts"] = jury
        jump["coach_success"] = (None if limit is None or jump["distance"] is None
                                 else jump["distance"] >= limit)
        if jury is not None:
            jump["coach_pts"] = round((jump["gate_pts"] or 0.0) - jury, 1) + 0.0
            if jump["coach_success"] is False and target is not None:
                jump["coach_missed"] = round(target - jury, 1) + 0.0


def add_distance_points(jumps: list[dict], hill: dict | None) -> None:
    """Distance points where the list prints none (training, trial):
    60 (flying hill: 120) + (distance - K) x meter value."""
    if not hill or not hill["k"] or not hill["pts_per_m"]:
        return
    base = 120 if hill["k"] >= 170 else 60
    for jump in jumps:
        if jump["dpts"] is None and jump["distance"] is not None and jump["status"] not in NOT_JUMPED:
            jump["dpts"] = round(base + (jump["distance"] - hill["k"]) * hill["pts_per_m"], 1) + 0.0


def add_round_points(jumps: list[dict]) -> None:
    """Round points where the list prints none (qualification, some trainings):
    Dpts + Jpts + Wpts + Gpts (round_points)."""
    for jump in jumps:
        if jump["rpts"] is None:
            jump["rpts"] = round_points(jump)


def add_dgw(jumps: list[dict], hill: dict | None) -> None:
    """DGW in metres (0.1 m): distance + (10 - gate) x points per gate (DGW) / meter value
    + wind points / meter value. dw: distance + wind points / meter value (no gate)."""
    meter = hill and hill["pts_per_m"]
    per_gate = hill and hill["pts_gate_dgw"]
    for jump in jumps:
        jump["dgw"] = jump["dg"] = jump["dw"] = None
        if meter and jump["distance"] is not None and jump["status"] not in NOT_JUMPED:
            jump["dw"] = round(jump["distance"] + (jump["wpts"] or 0.0) / meter, 1) + 0.0
        if (meter and per_gate is not None and jump["distance"] is not None
                and jump["gate"] is not None and jump["status"] not in NOT_JUMPED):
            distance_gate = jump["distance"] + (DGW_BASE_GATE - jump["gate"]) * per_gate / meter
            jump["dg"] = round(distance_gate, 1) + 0.0     # D + G: without the wind
            jump["dgw"] = round(distance_gate + (jump["wpts"] or 0.0) / meter, 1) + 0.0
    for jump in jumps:
        # True air speed: ground speed + wind (m/s -> km/h; FIS: + = headwind).
        jump["tas"] = (round(jump["speed"] + jump["wind"] * 3.6, 1) + 0.0
                       if jump["speed"] is not None and jump["wind"] is not None else None)


def add_median_deviation(jumps: list[dict]) -> None:
    """'speed_dev', 'distance_dev': difference to the median of the jumpers of
    the same gate in the round."""
    for key in ("speed", "distance"):
        by_gate: dict = defaultdict(list)
        for jump in jumps:
            if jump[key] is not None and jump["gate"] is not None and jump["status"] not in NOT_JUMPED:
                by_gate[jump["gate"]].append(jump[key])
        medians = {gate: statistics.median(values) for gate, values in by_gate.items()}
        for jump in jumps:
            median = medians.get(jump["gate"]) if jump[key] is not None else None
            jump[f"{key}_dev"] = None if median is None or jump["status"] in NOT_JUMPED                 else round(jump[key] - median, 2) + 0.0


def weighted_median(values: list[tuple[float, float]]) -> float | None:
    """Median of (value, weight) pairs."""
    values = sorted(values)
    total = sum(w for _, w in values)
    if not total:
        return None
    running = 0.0
    for value, weight in values:
        running += weight
        if running >= total / 2:
            return value
    return values[-1][0]


def add_speed_deviation(rounds: list[dict]) -> float | None:
    """'speed_dev' (_speed_trend). A speed more than 6 km/h off the gate trend was measured wrong (Belshaw 109.8 km/h,
    Sapporo Q 18.01.2026; Trunz 99.9, Predazzo trial 05.02.2022): no speed, no TAS, the speeds of the round ranked
    again, the trend computed again without it (the DB keeps the value). In a round without any gate: off its median."""
    while True:
        slope = _speed_trend(rounds)
        found = False
        for round_ in rounds:
            jumps = [j for j in round_["jumps"] if j["speed"] is not None and j["status"] not in NOT_JUMPED]
            if len(jumps) < SPEED_OFF_JUMPS:
                continue
            middle = statistics.median(j["speed"] for j in jumps) if all(j["gate"] is None for j in jumps) else None
            wrong = [j for j in jumps if (dev := j["speed_dev"] if middle is None else round(j["speed"] - middle, 2)) is not None
                     and abs(dev) > SPEED_OFF]
            if wrong:
                found = True
                for jump in wrong:
                    jump["speed"] = jump["speed_dev"] = jump["tas"] = None
                for jump in round_["jumps"]:
                    jump["speed_rank"] = None
                rank_measured(round_["jumps"], "speed")
        if not found:
            return slope


def _speed_trend(rounds: list[dict]) -> float | None:
    """'speed_dev': the speed less the gate trend of the competition. The
    slope (km/h per gate) from all rounds together (it depends on the hill,
    not on the round): per round the median speed of each gate, between two
    gates of the same round the slope, their median weighted by the jumps of
    both gates. The level of a round: the median of speed - slope x gate of
    its jumps (temperature, track). With one gate in the whole competition
    (slope unknown): the median of the round, as before. Returns the slope."""
    usable = {id(r): [j for j in r["jumps"] if j["speed"] is not None and j["gate"] is not None
                      and j["status"] not in NOT_JUMPED] for r in rounds}
    for key, jumps in usable.items():   # gate 0 among gates 18: no gate in the list (Niederberger, Iron Mountain 03.03.2023);
        if jumps and statistics.median(j["gate"] for j in jumps) > 5:   # in Innsbruck 2019 (gates 0 to 3) a real one
            usable[key] = [j for j in jumps if j["gate"]]
    pairs: list[tuple[float, float]] = []
    for jumps in usable.values():
        by_gate: dict = defaultdict(list)
        for jump in jumps:
            by_gate[jump["gate"]].append(jump["speed"])
        gates = sorted(by_gate)
        for i, low in enumerate(gates):
            for high in gates[i + 1:]:
                slope = (statistics.median(by_gate[high]) - statistics.median(by_gate[low])) / (high - low)
                pairs.append((slope, len(by_gate[low]) * len(by_gate[high])))
    slope = weighted_median(pairs)
    for round_ in rounds:
        jumps = usable[id(round_)]
        ids = {id(j) for j in jumps}
        level = statistics.median(j["speed"] - (slope or 0.0) * j["gate"] for j in jumps) if jumps else None
        for jump in round_["jumps"]:
            jump["speed_dev"] = (round(jump["speed"] - (slope or 0.0) * jump["gate"] - level, 2) + 0.0
                                 if level is not None and id(jump) in ids else None)
    return None if slope is None else round(slope, 3)


def rank(jumps: list[dict], key: str, target: str, lowest_first: bool = False) -> None:
    """Rank 1 = highest value (lowest with lowest_first); equal values share
    the rank (1, 2, 2, 4). '<target>_of': number of jumpers ranked."""
    values = sorted((j[key] for j in jumps if j[key] is not None and j["status"] not in NOT_JUMPED),
                    reverse=not lowest_first)
    first = {}
    for position, value in enumerate(values, 1):
        first.setdefault(value, position)
    for jump in jumps:
        value = jump[key]
        ranked = value is not None and jump["status"] not in NOT_JUMPED
        jump[target] = first.get(value) if ranked else None
        jump[f"{target}_of"] = len(values) if ranked else None


def rank_measured(jumps: list[dict], key: str) -> None:
    """The ranks of 'speed' or 'distance' (add_ranks)."""
    if all(j[f"{key}_rank"] is None for j in jumps):
        rank(jumps, key, f"{key}_rank")
    # Among the jumpers of the same (jumped) gate: '7' of '20'.
    by_gate: dict = defaultdict(list)
    for jump in jumps:
        by_gate[jump["gate"]].append(jump)
    for gate, group in by_gate.items():
        rank(group, key, f"{key}_gate_rank")
        if gate is None:
            for jump in group:
                jump[f"{key}_gate_rank"] = jump[f"{key}_gate_rank_of"] = None


def add_ranks(jumps: list[dict]) -> None:
    """Ranks in the round ('_of': of how many); speed and distance from the
    list, where it prints none (competition, qualification) computed, and
    among the jumpers of the same gate."""
    for key in ("speed", "distance"):
        rank_measured(jumps, key)
    rank(jumps, "rpts", "rpts_rank")
    rank(jumps, "wpts", "wind_rank")
    rank(jumps, "jpts", "jury_rank")
    rank(jumps, "dgw", "dgw_rank")


def round_pdf(connection: sqlite3.Connection, round_id: int, kind: str) -> tuple[str, str] | None:
    """(competition name = archive folder, PDF file name) of the result list
    ('rl') or start list ('sl') of a round; the FIS link: pdf_url."""
    column = {"rl": "source_rl", "sl": "source_sl"}.get(kind)
    if column is None:
        return None
    row = connection.execute(
        f"SELECT c.name, r.{column} AS source FROM round r JOIN competition c ON c.comp_id = r.comp_id "
        "WHERE r.round_id = ?", (round_id,)
    ).fetchone()
    if not row or not row["source"]:
        return None
    return row["name"], f"{row['source']}.pdf"


def last_update(connection: sqlite3.Connection) -> str | None:
    row = connection.execute("SELECT value FROM meta WHERE key = 'last_update'").fetchone()
    return row["value"] if row else None


def hill_profiles(connection: sqlite3.Connection) -> list[dict]:
    """The certificates with a profile (no mats), for the hill comparison:
    the newest first per hill, with the last competition on the hill."""
    try:
        rows = [dict(r) for r in connection.execute(
            "SELECT h.certificate, h.hom_no, h.place, h.nation, h.name, h.hill_id, h.hs, h.k, h.issued, "
            "h.valid_till, h.profile, (SELECT MAX(c.date) FROM competition c WHERE c.hill_id = h.hill_id) AS last "
            "FROM homologation h WHERE h.profile IS NOT NULL AND NOT h.mat "
            "ORDER BY h.place, h.hs, h.valid_till DESC")]
    except sqlite3.OperationalError:   # database without the table yet
        return []
    for row in rows:
        row["profile"] = json.loads(row["profile"])
    return rows
