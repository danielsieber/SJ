"""When the timer (`py -m sie.update --hourly`, every quarter of an hour) asks the FIS for new PDFs: every half hour from
1½ to 4 hours after every start of the day (training, qualification, competition; the trial round is part of its competition),
until its result list is there, in the World Cup and Grand Prix (EQCR_AWAITED) also the equipment control of the qualification
and the competition; and always at 18 and 20 h on a day with an event (corrected lists, cup standings). Starts at the same time
or close together share a check: one per quarter at most. The hours follow from the printing times of the result lists in
2025/26 and 2026/27: the qualification is there after 1½ h in 9 of 10 cases, the competition after 2 h in 7 and after 3 h in
9; the equipment control after about 3 to 4 h (COC: days).

The start is the one on the start list (sie.start_lists), as long as there is none the one of the FIS program
(sie.programs). Both are in the time of the place: turned into ours by the UTC columns of the hill list.

    py -m sie.check_times [YYYY-MM-DD]     # the checks of a day and their starts
"""
from __future__ import annotations

import json
import sqlite3
import time
from collections import Counter
from datetime import date, datetime, timedelta
from pathlib import Path

HOURS_AFTER = (1.5, 2, 2.5, 3, 3.5, 4)
EVENING = (18, 20)
RESULTS = {"T": "RLT", "Q": "RLQ", "W": "RL"}   # the result list of a start
EQCR_AWAITED = ("WC", "GP", "OWG", "WSC", "SFWC")
QUARTER = timedelta(minutes=15)
LATE = timedelta(hours=1)   # a check missed (server off, another update) is made up for so long
FILE = "checked"            # beside the database: when the last check was made


def _rows(connection: sqlite3.Connection, sql: str, values=()) -> list[tuple]:
    try:
        return [tuple(r) for r in connection.execute(sql, values)]
    except sqlite3.Error:   # an older database without the table or column
        return []


def utc_hours(connection: sqlite3.Connection, place: str | None, summer: bool) -> float | None:
    """The UTC hours of the place by its hills (one of them mistyped: the most frequent, then the nearest to Central Europe); None: not in the list."""
    column = "utc_summer" if summer else "utc_winter"
    for name in dict.fromkeys((place or "", (place or "").split(" ")[0])):
        found = Counter(r[0] for r in _rows(
            connection, f"SELECT {column} FROM hill WHERE hill_id LIKE ? || ' HS%' AND {column} IS NOT NULL ORDER BY hill_id", (name,)))
        if name and found:
            return max(found, key=lambda hours: (found[hours], -abs(hours - 1)))
    return None


def our_time(connection: sqlite3.Connection, day: str, clock: str, place: str | None) -> datetime:
    """The time at the place in the time of this computer."""
    there = datetime.fromisoformat(f"{day}T{clock}")
    here = there.astimezone()
    hours = utc_hours(connection, place, time.localtime(there.timestamp()).tm_isdst > 0)
    return there if hours is None else there + here.utcoffset() - timedelta(hours=hours)


def starts(connection: sqlite3.Connection, day: str) -> list[dict]:
    """[{at, type, gender, place, source, done}] of the day, in our time: source «start list» or «program»; done: its PDFs are there."""
    found = [dict(zip(("event", "place", "type", "gender", "clock"), r), source="program") for r in _rows(
        connection, "SELECT DISTINCT COALESCE(k.eventid, p.codex), k.place, p.type, p.gender, p.time FROM event_program p "
        "LEFT JOIN calendar k ON k.codex = p.codex WHERE p.date = ? AND p.time IS NOT NULL AND p.type IN ('T', 'Q', 'W')", (day,))]
    minutes = lambda clock: int(clock[:2]) * 60 + int(clock[3:5])
    lists = {(event, place, kind, gender, clock): codex for codex, event, place, gender, times in _rows(
        connection, "SELECT s.codex, COALESCE(k.eventid, s.codex), k.place, k.gender, s.starts FROM start_list s "
        "LEFT JOIN calendar k ON k.codex = s.codex WHERE s.day = ? AND s.starts IS NOT NULL ORDER BY s.codex, s.kind", (day,))
        for kind, clock in json.loads(times).items() if kind in RESULTS}
    for (event, place, kind, gender, clock), codex in lists.items():
        # the same start in the program, the nearest one: the start list is newer
        same = [s for s in found if s["source"] == "program" and s["event"] == event and s["type"] == kind and s["gender"] in (gender, "A", "")]
        if same:
            found.remove(min(same, key=lambda s: abs(minutes(s["clock"]) - minutes(clock))))
        found.append({"event": event, "place": place, "type": kind, "gender": gender, "clock": clock, "source": "start list", "codex": codex})
    _mark_done(connection, day, found)
    return sorted(({"at": our_time(connection, day, s["clock"], s["place"]), **{k: s[k] for k in ("type", "gender", "place", "source", "done")}}
                   for s in found), key=lambda s: s["at"])


def _mark_done(connection: sqlite3.Connection, day: str, found: list[dict]) -> None:
    """done of each start: the PDFs of its codex. The program names no codex: one of the event, day and gender by the calendar,
    the second start of a kind needs a second codex with its PDFs."""
    there = {r[0].upper() for r in _rows(connection, "SELECT DISTINCT pdf FROM pdf_link")}
    calendar = [dict(zip(("codex", "date", "event", "gender", "qualification", "cup"), r)) for r in _rows(
        connection, "SELECT codex, date, eventid, gender, cat1 = 'QUA', cat2 FROM calendar WHERE eventid IN "
        f"({','.join('?' * len(found))})", [s["event"] for s in found])]

    def complete(race: dict, kind: str) -> bool:
        needed = [RESULTS[kind]] + (["EQCR"] if kind != "T" and race["cup"] in EQCR_AWAITED else [])
        return all(f"{race['codex']}{name}.PDF".upper() in there for name in needed)

    before: Counter = Counter()
    for s in sorted(found, key=lambda s: s["clock"]):
        races = [r for r in calendar if r["event"] == s["event"]]
        if s.get("codex"):
            s["done"] = any(complete(r, s["type"]) for r in races if r["codex"] == s["codex"])
            continue
        races = [r for r in races if s["gender"] in (r["gender"], "A", "") and (s["type"] == "T" or bool(r["qualification"]) == (s["type"] == "Q"))]
        # a training on the day before the first competition belongs to this one
        on = day if s["type"] != "T" or any(r["date"] == day for r in races) else min((r["date"] for r in races if r["date"] > day), default=day)
        kind = (s["event"], s["type"], s["gender"])
        before[kind] += 1
        s["done"] = sum(complete(r, s["type"]) for r in races if r["date"] == on) >= before[kind]


def checks(connection: sqlite3.Connection, day: str, left: bool = False) -> set[datetime]:
    """The times at which the PDFs of the day are looked for. left: without those of the starts whose PDFs are there."""
    times = {s["at"] + timedelta(hours=h) for s in starts(connection, day) if not (left and s["done"]) for h in HOURS_AFTER}
    if any(_rows(connection, f"SELECT 1 FROM {table} WHERE date = ? LIMIT 1", (day,)) for table in ("calendar", "event_program")):
        times |= {datetime.fromisoformat(day) + timedelta(hours=h) for h in EVENING}
    return times


def due_days(connection: sqlite3.Connection, now: datetime, last: datetime | None) -> list[date]:
    """The days whose PDFs are to be looked for now: a check since the last one. Also yesterday (the evening in America is
    our night) and tomorrow (the morning in Japan)."""
    if last and timedelta(0) <= now - last < QUARTER - timedelta(minutes=1):   # the timer is a few seconds early or late
        return []
    since = max(last, now - LATE) if last and last <= now else now - QUARTER
    days = [now.date() + timedelta(days=d) for d in (-1, 0, 1)]
    return [d for d in days if any(since < t <= now for t in checks(connection, d.isoformat(), left=True))]


def due(db_path: Path, now: datetime | None = None) -> list[date]:
    """due_days of the database, and notes the check."""
    now = now or datetime.now()
    note = Path(db_path).parent / FILE
    try:
        last = datetime.fromisoformat(note.read_text(encoding="ascii").strip())
    except (OSError, ValueError):
        last = None
    connection = sqlite3.connect(f"file:{Path(db_path).as_posix()}?mode=ro", uri=True)
    try:
        days = due_days(connection, now, last)
    finally:
        connection.close()
    if days:
        note.write_text(now.isoformat(timespec="seconds"), encoding="ascii")
    return days


def main(argv: list[str] | None = None) -> int:
    import sys
    from .paths import find_db_path
    arguments = sys.argv[1:] if argv is None else argv
    day = arguments[0] if arguments else date.today().isoformat()
    connection = sqlite3.connect(f"file:{find_db_path().as_posix()}?mode=ro", uri=True)
    try:
        for s in starts(connection, day):
            print(f"{s['at']:%d.%m. %H:%M}  {s['type']} {s['gender'] or '-'}  {s['place']}  ({s['source']}{', PDFs there' if s['done'] else ''})")
        print("Checks at most:", ", ".join(f"{t:%d.%m. %H:%M}" for t in sorted(checks(connection, day))) or "none")
    finally:
        connection.close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
