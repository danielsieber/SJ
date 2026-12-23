"""Lists › Open points: where the sources contradict each other, and what became of it.

After every import the final ranks of the result lists (api._placings, the rules of the lists) are compared
with the cup standings of the FIS, competition by competition. A difference is a case: first only for the
admins («new»), on the page for everyone once an admin publishes it («open»). When the standings match
again the case is «solved» by itself. Admins can also write cases by hand.

    py -m sie.open_points                                             # compare, print the cases
    py -m sie.open_points --publish 2027JP0396 --check 2027-01-17     # publish the case of a codex
"""

from __future__ import annotations

import argparse
import json
import re
import sqlite3
from collections import defaultdict
from contextlib import contextmanager
from datetime import date
from pathlib import Path

from . import api, db, paths

SINCE = "2025-05-01"   # from the season 2025/26: before, other rules and gaps in the standings
POINTS = (100, 80, 60, 50, 45, 40, 36, 32, 29, 26, 24, 22, 20, 18, 16, 15, 14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1)
DAYS_OFF = 2           # the standings date some events a day off
STATES = ("new", "open", "solved", "dismissed")
OUT = ("DSQ", "NPS", "DNS")


class PointError(ValueError):
    """A message for the page."""


@contextmanager
def _dicts(connection: sqlite3.Connection):
    """Rows as dicts, whatever the connection gives otherwise (the update: tuples)."""
    factory = connection.row_factory
    connection.row_factory = lambda cursor, row: {c[0]: v for c, v in zip(cursor.description, row)}
    try:
        yield connection
    finally:
        connection.row_factory = factory


def _apart(a: str, b: str) -> int:
    return abs((date.fromisoformat(a) - date.fromisoformat(b)).days)


def compare(connection: sqlite3.Connection, since: str = SINCE) -> list[dict]:
    """Every individual competition found in the cup standings: {codex, cup, gender, season, event_no, day,
    jumpers: those with other points than their final rank gives}. rows as dicts."""
    events = defaultdict(list)
    for e in connection.execute("SELECT * FROM cup_standing_event WHERE date >= ?", (since,)):
        events[(e["cup"], e["gender"], e["season"])].append(e)
    rounds = defaultdict(list)
    for r in connection.execute(
            "SELECT r.round_id, r.comp_id, r.round_no, r.round_type, r.codex, r.date, c.category, c.gender FROM round r "
            "JOIN competition c USING(comp_id) WHERE r.round_type = 'W' AND r.codex IS NOT NULL AND r.date >= ? "
            "ORDER BY r.date, r.round_no", (since,)):
        rounds[(r["category"], r["gender"], r["comp_id"], r["codex"])].append(r)
    result = []
    for (cup, gender, season), held in events.items():
        listed: dict[int, dict] = defaultdict(dict)   # event number -> {fis_code: points}
        for s in connection.execute("SELECT fis_code, points FROM cup_standing WHERE cup = ? AND gender = ? AND season = ? "
                                    "AND fis_code IS NOT NULL", (cup, gender, season)):
            for number, points in json.loads(s["points"] or "{}").items():
                if points:
                    listed[int(number)][s["fis_code"]] = points
        ours, pairs = {}, []
        for (category, g, _, codex), mine in rounds.items():
            near = [e for e in held if e["date"] and _apart(e["date"], mine[0]["date"]) <= DAYS_OFF and listed.get(e["event_no"])]
            if (category, g) != (cup, gender) or not near:
                continue
            ranks = api._placings(connection, mine)[1]
            points = {f: POINTS[rank - 1] for f, rank in ranks.items() if 1 <= rank <= len(POINTS)}
            ours[codex] = (points, ranks, mine)
            for e in near:
                there = listed[e["event_no"]]
                same = sum(there.get(f) == p for f, p in points.items())
                both = len(points.keys() & there.keys())
                # its event: most of the jumpers are the same (another day of the weekend has others); team events: none
                if both >= max(5, 0.8 * min(len(points), len(there))):
                    pairs.append((same, both, -_apart(e["date"], mine[0]["date"]), codex, e["event_no"]))
        taken, done = set(), set()
        for same, both, _, codex, number in sorted(pairs, reverse=True):
            if codex in done or number in taken:
                continue
            done.add(codex)
            taken.add(number)
            points, ranks, mine = ours[codex]
            if same < both / 2 and not _cause(connection, mine, points, listed[number]):
                continue   # most points differ and nothing explains it: another competition, not a case
            result.append({"codex": codex, "cup": cup, "gender": gender, "season": season, "event_no": number,
                           "day": mine[-1]["date"], "jumpers": _different(connection, mine, points, ranks, listed[number])})
    return result


def _status(connection, mine: list[dict]) -> dict:
    """{fis_code: DSQ, NPS or DNS} in one of the rounds."""
    marks = ",".join("?" * len(mine))
    return {r["fis_code"]: r["status"] for r in connection.execute(
        f"SELECT fis_code, status FROM jump WHERE round_id IN ({marks}) AND status IN ('DSQ', 'NPS', 'DNS') ORDER BY round_id",
        [r["round_id"] for r in mine])}


def _cause(connection, mine, points, there) -> bool:
    return any(there.get(f) and not points.get(f) for f in _status(connection, mine))


def _different(connection, mine, points, ranks, there) -> list[dict]:
    """The jumpers with other points in the standings; cause: he explains it (points although DSQ/NPS/DNS),
    without such a one all of them."""
    codes = [f for f in points.keys() | there.keys() if points.get(f, 0) != there.get(f, 0)]
    if not codes:
        return []
    status = _status(connection, mine)
    marks = ",".join("?" * len(codes))
    names = {r["fis_code"]: r for r in connection.execute(
        f"SELECT fis_code, name_pdf AS name, nsa FROM jump WHERE fis_code IN ({marks}) ORDER BY round_id", codes)}
    rows = [{"fis_code": f, "name": names.get(f, {}).get("name"), "nsa": names.get(f, {}).get("nsa"),
             "status": status.get(f) if f not in points else None, "rank": ranks.get(f),
             "points": points.get(f, 0), "listed": there.get(f, 0)} for f in codes]
    for r in rows:
        r["cause"] = bool(r["status"] and r["listed"])
    if not any(r["cause"] for r in rows):
        for r in rows:
            r["cause"] = True
    return sorted(rows, key=lambda r: (not r["cause"], -max(r["listed"], r["points"]), r["name"] or ""))


def _sign(jumpers: list[dict]) -> str:
    return json.dumps(sorted([r["fis_code"], r["points"], r["listed"]] for r in jumpers if r["cause"]))


def refresh(connection: sqlite3.Connection, log=print) -> dict:
    """Compare and bring the cases up to date (every import). Returns the counts {new, solved, waiting}."""
    today = date.today().isoformat()
    counts = {"new": 0, "solved": 0}
    with _dicts(connection), connection:
        known = {r["codex"]: r for r in connection.execute("SELECT * FROM open_point WHERE source = 'standings'")}
        for found in compare(connection):
            case, wrong = known.get(found["codex"]), found["jumpers"]
            data = json.dumps(found, ensure_ascii=False)
            if not wrong:
                if case and case["status"] == "open":
                    connection.execute("UPDATE open_point SET status = 'solved', solved = ? WHERE id = ?", (today, case["id"]))
                    counts["solved"] += 1
                    log(f"  solved: {case['title']}")
                elif case and case["status"] == "new":   # never published
                    connection.execute("DELETE FROM open_point WHERE id = ?", (case["id"],))
                continue
            title = _title(connection, found)
            if case is None:
                connection.execute("INSERT INTO open_point(source, codex, status, title, data, created) VALUES ('standings', ?, 'new', ?, ?, ?)",
                                   (found["codex"], title, data, today))
                counts["new"] += 1
                log(f"  new: {title}")
                continue
            status = case["status"]
            before = json.loads(case["data"] or "{}").get("jumpers") or []
            if status == "solved" and not case["result"]:
                status = "open"      # wrong again (solved by an admin: stays)
            elif status == "dismissed" and _sign(before) != _sign(wrong):
                status = "new"       # another difference than the one dismissed
            if (status, data, title) != (case["status"], case["data"], case["title"]):
                connection.execute("UPDATE open_point SET status = ?, data = ?, title = ?, solved = CASE WHEN ? = 'solved' THEN solved END "
                                   "WHERE id = ?", (status, data, title, status, case["id"]))
        counts["waiting"] = connection.execute("SELECT COUNT(*) AS n FROM open_point WHERE status = 'new'").fetchone()["n"]
    return counts


def _title(connection, found: dict) -> str:
    first = next(r for r in found["jumpers"] if r["cause"])
    place = connection.execute("SELECT c.place FROM competition c JOIN round r USING(comp_id) WHERE r.codex = ?",
                               (found["codex"],)).fetchone()
    d = found["day"]
    return f"{first['name']}, {found['cup']} {place['place'] if place else ''} {d[8:]}.{d[5:7]}.{d[:4]}"


# ---------- page ----------
def items(connection: sqlite3.Connection, admin: bool = False) -> list[dict]:
    """The cases, open ones first; new and dismissed ones only for admins."""
    try:
        with _dicts(connection):
            shown = STATES if admin else ("open", "solved")
            rows = connection.execute(f"SELECT * FROM open_point WHERE status IN ({','.join('?' * len(shown))})", shown).fetchall()
            result = [_item(connection, r, admin) for r in rows]
    except sqlite3.OperationalError:   # a database before this table
        return []
    order = {"new": 0, "open": 1, "solved": 2, "dismissed": 3}
    result.sort(key=lambda r: (r["solved"] or r["day"] or r["created"] or ""), reverse=True)
    return sorted(result, key=lambda r: order[r["status"]])


def _item(connection, row: dict, admin: bool) -> dict:
    found = json.loads(row["data"] or "{}")
    item = {k: row[k] for k in ("id", "source", "codex", "status", "title", "text", "note", "check_on", "created", "solved", "result")}
    item.update({k: found.get(k) for k in ("cup", "gender", "season", "event_no", "day")}, jumpers=found.get("jumpers") or [])
    item["fis_code"] = row["fis_code"]
    rounds = connection.execute(
        "SELECT r.round_id, r.comp_id, r.date, r.source_rl, c.name, c.category, c.gender FROM round r JOIN competition c USING(comp_id) "
        "WHERE r.codex = ? AND r.round_type = 'W' ORDER BY r.round_no", (row["codex"],)).fetchall() if row["codex"] else []
    links = []
    if rounds:
        last = rounds[-1]
        item.update(comp_id=last["comp_id"], competition=last["name"], day=item["day"] or last["date"],
                    cup=item["cup"] or last["category"], gender=item["gender"] or last["gender"])
        if last["source_rl"]:
            links.append({"kind": "RL", "url": f"/pdf/{last['round_id']}/rl"})
        report = connection.execute("SELECT url FROM equipment_control WHERE codex = ?", (row["codex"],)).fetchone()
        if report and report["url"]:
            links.append({"kind": "EQCR", "url": report["url"]})
    if item["event_no"] is not None:
        file = connection.execute("SELECT file FROM cup_standing_file WHERE cup = ? AND gender = ? AND season = ?",
                                  (item["cup"], item["gender"], item["season"])).fetchone()
        if file and file["file"]:
            from .rankings import _pdf_link
            folder, name = file["file"].rsplit("/", 1)
            url = _pdf_link(connection, folder, name.removesuffix(".pdf"))
            if url:
                links.append({"kind": "standings", "url": url})
    item["links"] = links
    codes = [j["fis_code"] for j in item["jumpers"] if j["cause"]] or [row["fis_code"]]
    cards = {c["fis_code"]: c["card"] for c in connection.execute(
        "SELECT fis_code, card FROM fis_sanction WHERE codex = ? AND card IS NOT NULL", (row["codex"],))} if row["codex"] else {}
    item["cards"] = {str(c): cards[c] for c in codes if c in cards}
    return item


def change(connection: sqlite3.Connection, data: dict, user: str) -> int:
    """An admin publishes, dismisses, solves, reopens, saves or deletes a case, or writes a new one (action save without id)."""
    text = lambda key, length: (str(data.get(key) or "").strip()[:length] or None)
    action, number = data.get("action"), data.get("id")
    today = date.today().isoformat()
    check_on = text("check_on", 10)
    if check_on and not _is_day(check_on):
        raise PointError("The day of the next check is not a date.")
    with _dicts(connection), connection:
        case = connection.execute("SELECT * FROM open_point WHERE id = ?", (number,)).fetchone() if number else None
        if number and not case:
            raise PointError("This open point does not exist any more.")
        if action == "save":
            values = {"note": text("note", 1000), "check_on": check_on}
            if not case or case["source"] == "manual":
                codex, fis_code = text("codex", 10), text("fis_code", 8)
                values.update(title=text("title", 200), text=text("text", 2000), codex=codex and codex.upper(),
                              fis_code=int(fis_code) if fis_code and fis_code.isdigit() else None)
                if not values["title"] or not values["text"]:
                    raise PointError("A case and what does not match are needed.")
                if fis_code and not fis_code.isdigit():
                    raise PointError("The FIS code is a number.")
                if codex and not re.fullmatch(r"\d{4}JP\d{4}", values["codex"]):
                    raise PointError("The codex looks like 2027JP0396.")
            if case:
                connection.execute(f"UPDATE open_point SET {', '.join(f'{k} = ?' for k in values)}, changed_by = ? WHERE id = ?",
                                   (*values.values(), user, number))
                return number
            values.update(source="manual", status="open", created=today, changed_by=user)
            return connection.execute(f"INSERT INTO open_point({', '.join(values)}) VALUES ({', '.join('?' * len(values))})",
                                      tuple(values.values())).lastrowid
        if not case:
            raise PointError("Unknown action.")
        if action == "delete":
            if case["source"] != "manual":
                raise PointError("Only cases written by hand can be deleted.")
            connection.execute("DELETE FROM open_point WHERE id = ?", (number,))
            return number
        status = {"publish": "open", "reopen": "open", "dismiss": "dismissed", "solve": "solved"}.get(action)
        if not status:
            raise PointError("Unknown action.")
        result = text("result", 500)
        if action == "solve" and not result:
            raise PointError("How was it solved?")
        connection.execute("UPDATE open_point SET status = ?, solved = ?, result = ?, check_on = COALESCE(?, check_on), changed_by = ? WHERE id = ?",
                           (status, today if status == "solved" else None, result if status == "solved" else None, check_on, user, number))
        return number


def _is_day(text: str) -> bool:
    try:
        return bool(re.fullmatch(r"\d{4}-\d\d-\d\d", text) and date.fromisoformat(text))
    except ValueError:
        return False


def main() -> int:
    parser = argparse.ArgumentParser(description="Open points: result lists against the cup standings")
    parser.add_argument("--db", type=Path, help=f"database (default: {paths.find_db_path()})")
    parser.add_argument("--publish", metavar="CODEX", help="publish the case of this codex")
    parser.add_argument("--check", metavar="DATE", help="with --publish: the day of the next check (2027-01-17)")
    args = parser.parse_args()
    connection = db.connect(args.db or paths.find_db_path())
    try:
        print(refresh(connection))
        if args.publish:
            row = connection.execute("SELECT id FROM open_point WHERE codex = ? AND source = 'standings'", (args.publish,)).fetchone()
            if not row:
                print(f"No case for {args.publish}")
                return 1
            change(connection, {"action": "publish", "id": row[0], "check_on": args.check}, "command line")
        for item in items(connection, admin=True):
            print(f"{item['status']:9} {item['codex'] or '':10} {item['title']}  ({len(item['jumpers'])} jumpers)")
    finally:
        connection.close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
