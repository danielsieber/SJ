"""All yellow and red cards: the FIS sanctions list (table fis_sanction, sie.sanctions) and the
season 2025/26 before it. In 2025/26 every DSQ/NPS was a yellow card, but the result lists only
noted «DSQ»: here every DSQ/NPS of that season (qualification, trial round, competition; not
training) counts as a yellow card, the next one while a yellow card is open as a red card (it
ends the yellow one; a red card while a red window runs is the second red card). All windows of
2025/26 end with World Cup period VII of the season; no suspension, no quota cut (the FIS gave
none). Not in the Alpen Cup (AC, no FIS competition: a DSQ there is no card). The rows have the columns of fis_sanction (season 2026 = 2025/26).

From 2026/27 the FIS list counts. A card it does not have (the list not fetched, or not yet in it)
comes from the Equipment Control Report («Yellow Card …», «Red Card …») or else from the DSQ reason of
the result list («YC …», «RC …»); a DSQ without a card mark is no card (not every DSQ is one from
2026/27). Such a card is valid 12 months (to the day before a year later); a red card ends the open
yellow card and is the second red card while a red window runs; no suspension, no quota cut. A yellow card while
another one is open makes a red card (the result list only says «YC»). Every red card that is not in the FIS list
is provisional (pink on the pages) until the list has it.
"""

from __future__ import annotations

import sqlite3
from datetime import date

DERIVED_SEASON = 2026            # the FIS season 2025/26
# no FIS competitions: no yellow or red cards there, a DSQ is only a DSQ (Daniel, 2026-12-17)
NO_CARDS = ("AC",)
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
        f"AND j.fis_code IS NOT NULL AND COALESCE(c.category, '') NOT IN ({','.join('?' * len(NO_CARDS))}) "
        "ORDER BY j.fis_code, r.date, r.round_no",
        (DERIVED_FROM, max(ends.values()), *NO_CARDS)))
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


LIST_FROM = "2026-05-01"   # the FIS list (12-month cards) from 2026/27


def _marked(connection: sqlite3.Connection) -> list[dict]:
    """The cards from 2026/27 of the reports and the result lists: {fis_code, codex, card, ...}."""
    import json
    out = {}
    rows = _dicts(connection.execute(
        "SELECT j.fis_code, j.status, j.dsq_reason, j.nsa, r.date, r.codex, r.round_type, c.category, c.place, c.gender, "
        "c.name AS comp, p.surname, p.firstname FROM round r JOIN jump j ON j.round_id = r.round_id "
        "JOIN competition c ON c.comp_id = r.comp_id LEFT JOIN jumper p ON p.fis_code = j.fis_code "
        "WHERE r.date >= ? AND j.status IN ('DSQ', 'NPS') AND j.fis_code IS NOT NULL "
        f"AND COALESCE(c.category, '') NOT IN ({','.join('?' * len(NO_CARDS))}) ORDER BY r.date, r.round_no",
        (LIST_FROM, *NO_CARDS)))
    by_codex = {}
    for x in rows:
        by_codex.setdefault((x["fis_code"], x["codex"]), x)
    try:
        reports = _dicts(connection.execute("SELECT codex, date, sanctions FROM equipment_control WHERE date >= ?",
                                            (LIST_FROM,)))
    except sqlite3.OperationalError:
        reports = []
    for report in reports:
        for s in json.loads(report["sanctions"] or "[]"):
            text = (s.get("card") or "").lower()
            colour = "Red" if text.startswith("red card") else "Yellow" if text.startswith("yellow card") else None
            if not colour or not s.get("fis_code"):
                continue
            x = by_codex.get((int(s["fis_code"]), report["codex"]))
            if x:
                out[(x["fis_code"], x["codex"])] = dict(x, card=colour, violation=s.get("violation") or x["dsq_reason"])
    for key, x in by_codex.items():
        mark = (x["dsq_reason"] or "").strip()[:3].upper()
        if key not in out and mark in ("YC ", "RC "):
            out[key] = dict(x, card="Red" if mark == "RC " else "Yellow", violation=x["dsq_reason"][3:].strip())
    return sorted(out.values(), key=lambda x: (x["date"], x["fis_code"]))


def _fallback(connection: sqlite3.Connection, listed: list[dict]) -> list[dict]:
    """The cards from 2026/27 the FIS list does not have (see the module)."""
    from datetime import timedelta
    have = {(c["fis_code"], c["codex"]) for c in listed} | {(c["fis_code"], c["race_date"]) for c in listed}
    today = date.today().isoformat()
    by_jumper: dict = {}
    for c in listed:
        by_jumper.setdefault(c["fis_code"], []).append(c)
    out = []
    for x in _marked(connection):
        if (x["fis_code"], x["codex"]) in have or (x["fis_code"], x["date"]) in have:
            continue
        day = date.fromisoformat(x["date"])
        until = (day.replace(year=day.year + 1) - timedelta(days=1)).isoformat()
        card = {k: None for k in COLUMNS}
        card.update(season=day.year + (1 if day.month >= 5 else 0), fis_code=x["fis_code"], gender=x["gender"], nsa=x["nsa"],
                    name=f"{(x['surname'] or '').upper()} {x['firstname'] or ''}".strip(), sanction=x["status"],
                    violation=x["violation"], race_date=x["date"], codex=x["codex"], place=x["place"],
                    category="QUA" if x["round_type"] == "Q" else x["category"], race=x["comp"], card=x["card"],
                    valid_from=x["date"], valid_until=until, card_status="Active" if until >= today else "Expired")
        earlier = [c for c in by_jumper.get(x["fis_code"], []) if c["race_date"] < x["date"] <= (c["valid_until"] or "")]
        if any(c["card"] == "Yellow" and not c["superseded_by"] for c in earlier):
            card["card"] = "Red"
        if card["card"] == "Red":
            card["provisional"] = True
            card["red_number"] = 2 if any(c["card"] == "Red" for c in earlier) else 1
            for c in earlier:
                if c["card"] == "Yellow" and not c["superseded_by"]:
                    c["superseded_by"] = f"Red card of {day:%d.%m.%Y}"
        by_jumper.setdefault(x["fis_code"], []).append(card)
        out.append(card)
    return out


def all_cards(connection: sqlite3.Connection) -> list[dict]:
    """The cards of the FIS list, those of 2025/26 (derived) and from 2026/27 the cards of the reports and
    result lists the FIS list does not have, by date."""
    try:
        listed = _dicts(connection.execute("SELECT * FROM fis_sanction"))
    except sqlite3.OperationalError:   # database without the table yet
        listed = []
    earlier = [dict(c) for c in derived(connection)]
    every = listed + earlier
    every += _fallback(connection, every)
    return sorted(every, key=lambda c: (c["race_date"] or "", c["name"] or ""))
