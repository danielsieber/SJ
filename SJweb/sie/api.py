"""Data of the web pages, read from the SIE database (JSON-ready dicts)."""

from __future__ import annotations

import math
import sqlite3
import statistics
from collections import Counter, defaultdict
from datetime import date
from pathlib import Path

ROUND_NAMES = {"T": "Training", "P": "Trial", "Q": "Qualification", "W": "Comp"}
SINGLE_ROUNDS = ("P", "Q")
JUMP_COLUMNS = (
    "fis_code", "rank", "start_order", "bib", "name_pdf", "nsa", "status", "dsq_reason",
    "speed", "distance", "fall", "gate", "gate_jury", "coach_gate", "gate_pts",
    "wind", "wpts", "jpts", "rpts", "round_rank", "total", "time",
    "speed_rank", "distance_rank", "dpts", "j_a", "j_b", "j_c", "j_d", "j_e", "ski_brand",
)
NOT_JUMPED = ("DNS", "NPS", "DSQ")   # no result of their own
TEAM_CODES = ("LAD", "NAT", "MIX")   # mixed teams of A events instead of the NSA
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
    """All competitions up to today, newest first (for the dropdown)."""
    today = today or date.today().isoformat()
    return connection.execute(
        "SELECT comp_id AS id, name, date, season, gender, category, place, hill_id "
        "FROM competition WHERE date <= ? ORDER BY date DESC, name",
        (today,),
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
        round_["tab"] = f"{round_['round_no']:02d}{kind}"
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
    rounds = connection.execute(
        "SELECT round_id, jump_id, round_no, round_type, date, codex, source_rl, source_sl "
        "FROM round WHERE comp_id = ? ORDER BY round_no", (comp_id,)
    ).fetchall()
    round_labels(rounds)
    columns = ", ".join(f"j.{column}" for column in JUMP_COLUMNS)
    for round_ in rounds:
        jumps = connection.execute(
            f"SELECT {columns}, p.surname, p.firstname, p.birth_year, p.nsa AS jumper_nsa "
            "FROM jump j LEFT JOIN jumper p ON p.fis_code = j.fis_code "
            "WHERE j.round_id = ? ORDER BY j.start_order", (round_["round_id"],)
        ).fetchall()
        add_order_and_names(jumps)
        add_gate_in_effect(jumps)
        round_["jumps"] = jumps
        round_["gate_points"] = gate_points(jumps)
        add_coach_request(jumps, round_["gate_points"], comp["hill"])
        add_distance_points(jumps, comp["hill"])
        add_dgw(jumps, comp["hill"])
        add_median_deviation(jumps)
        add_ranks(jumps)
    comp["rounds"] = rounds
    return comp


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
        # Country for flag and favourite: the jumper's own NSA in a mixed team.
        jump["country"] = (jump["jumper_nsa"] or jump["nsa"]) if jump["nsa"] in TEAM_CODES else jump["nsa"]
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


def add_dgw(jumps: list[dict], hill: dict | None) -> None:
    """DGW in metres (0.1 m): distance + (10 - gate) x points per gate (DGW) / meter value
    + wind points / meter value."""
    meter = hill and hill["pts_per_m"]
    per_gate = hill and hill["pts_gate_dgw"]
    for jump in jumps:
        jump["dgw"] = jump["dg"] = None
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


def add_ranks(jumps: list[dict]) -> None:
    """Ranks in the round ('_of': of how many); speed and distance from the
    list, where it prints none (competition, qualification) computed, and
    among the jumpers of the same gate."""
    for key in ("speed", "distance"):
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
    rank(jumps, "rpts", "rpts_rank")
    rank(jumps, "wpts", "wind_rank")
    rank(jumps, "jpts", "jury_rank")
    rank(jumps, "dgw", "dgw_rank")


def last_update(connection: sqlite3.Connection) -> str | None:
    row = connection.execute("SELECT value FROM meta WHERE key = 'last_update'").fetchone()
    return row["value"] if row else None
