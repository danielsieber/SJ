"""All yellow and red cards: the FIS sanctions list (table fis_sanction, sie.sanctions) and the
season 2025/26 before it. In 2025/26 every DSQ/NPS was a yellow card, but the result lists only
noted «DSQ»: here every DSQ/NPS of that season (qualification, trial round, competition; not
training) counts as a yellow card, the next one while a yellow card is open as a red card (it
ends the yellow one; a red card while a red window runs is the second red card). All windows of
2025/26 end with World Cup period VII of the season; no suspension, no quota cut (the FIS gave
none). The rows have the columns of fis_sanction (season 2026 = 2025/26).
"""

from __future__ import annotations

import sqlite3
from datetime import date

DERIVED_SEASON = 2026            # the FIS season 2025/26
DERIVED_FROM = "2025-04-01"      # after the season 2024/25
DERIVED_UNTIL = "2026-03-31"     # without period VII in the database
COLUMNS = ("season", "fis_code", "name", "gender", "nsa", "sanction", "violation", "remark", "race_date", "category",
           "place", "race", "codex", "card", "card_status", "valid_from", "valid_until", "superseded_by", "red_number",
           "suspension_level", "suspension_count", "suspension_from", "suspension_until", "start_from",
           "suspension_status", "suspended", "quota_cut", "quota_events", "fetched")
_CACHE: dict = {}


def _dicts(cursor) -> list[dict]:
    names = [d[0] for d in cursor.description]
    return [row if isinstance(row, dict) else dict(zip(names, row)) for row in cursor.fetchall()]


def _ends(connection: sqlite3.Connection) -> dict:
    """The end of World Cup period VII of 2025/26 per gender."""
    try:
        rows = _dicts(connection.execute("SELECT gender, MAX(\"end\") AS e FROM ranking_period WHERE cup = 'WC' "
                                         "AND season = ? AND period = 7 GROUP BY gender", (DERIVED_SEASON - 1,)))
    except sqlite3.OperationalError:
        rows = []
    ends = {r["gender"]: r["e"] for r in rows if r["e"]}
    return {g: ends.get(g, DERIVED_UNTIL) for g in ("M", "W")}


def derived(connection: sqlite3.Connection) -> list[dict]:
    """The cards of 2025/26 from the DSQ/NPS of the result lists (see the module)."""
    from .api import _db_stamp
    stamp = _db_stamp(connection)
    if stamp and stamp in _CACHE:
        return _CACHE[stamp]
    ends = _ends(connection)
    rows = _dicts(connection.execute(
        "SELECT j.fis_code, j.status, j.dsq_reason, j.nsa, r.date, r.codex, r.round_type, c.category, c.place, "
        "c.gender, c.name AS comp, p.surname, p.firstname FROM round r JOIN jump j ON j.round_id = r.round_id "
        "JOIN competition c ON c.comp_id = r.comp_id LEFT JOIN jumper p ON p.fis_code = j.fis_code "
        "WHERE r.date >= ? AND r.date <= ? AND j.status IN ('DSQ', 'NPS') AND r.round_type != 'T' "
        "AND j.fis_code IS NOT NULL ORDER BY j.fis_code, r.date, r.round_no",
        (DERIVED_FROM, max(ends.values()))))
    today = date.today().isoformat()
    out, seen, state = [], set(), {}
    for x in rows:
        end = ends.get(x["gender"], DERIVED_UNTIL)
        if x["date"] > end or (x["fis_code"], x["codex"]) in seen:
            continue
        seen.add((x["fis_code"], x["codex"]))
        open_yellow, reds = state.setdefault(x["fis_code"], [None, 0])
        card = {k: None for k in COLUMNS}
        card.update(season=DERIVED_SEASON, fis_code=x["fis_code"], gender=x["gender"], nsa=x["nsa"],
                    name=f"{(x['surname'] or '').upper()} {x['firstname'] or ''}".strip(), sanction=x["status"],
                    violation=x["dsq_reason"], race_date=x["date"], codex=x["codex"], place=x["place"],
                    category="QUA" if x["round_type"] == "Q" else x["category"], race=x["comp"],
                    valid_from=x["date"], valid_until=end, card_status="Active" if end >= today else "Expired")
        if open_yellow:   # the second: a red card, the yellow card ends with it
            card.update(card="Red", red_number=2 if reds else 1)
            day = date.fromisoformat(x["date"])
            open_yellow["superseded_by"] = f"Red card of {day:%d.%m.%Y}"
            state[x["fis_code"]] = [None, reds + 1]
        else:
            card["card"] = "Yellow"
            state[x["fis_code"]] = [card, reds]
        out.append(card)
    if stamp:
        _CACHE.clear()
        _CACHE[stamp] = out
    return out


def all_cards(connection: sqlite3.Connection) -> list[dict]:
    """The cards of the FIS list and those of 2025/26 (derived), by date."""
    try:
        listed = _dicts(connection.execute("SELECT * FROM fis_sanction"))
    except sqlite3.OperationalError:   # database without the table yet
        listed = []
    return sorted(listed + [dict(c) for c in derived(connection)], key=lambda c: (c["race_date"] or "", c["name"] or ""))
