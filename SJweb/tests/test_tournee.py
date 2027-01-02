"""Lists › Four Hills Tournament (sie/tournee.py)."""
import sqlite3
import unittest

from sie import tournee

SCHEMA = """
CREATE TABLE competition (comp_id INTEGER PRIMARY KEY, name TEXT, category TEXT, gender TEXT);
CREATE TABLE round (round_id INTEGER PRIMARY KEY, comp_id INTEGER, round_no INTEGER, round_type TEXT, date TEXT, codex TEXT, source_rl TEXT);
CREATE TABLE jump (round_id INTEGER, fis_code INTEGER, name_pdf TEXT, nsa TEXT, status TEXT, distance REAL, dpts REAL, jpts REAL,
  wpts REAL, gate_pts REAL, rpts REAL, total REAL, rank INTEGER, round_rank INTEGER);
CREATE TABLE calendar (codex TEXT, season INTEGER, date TEXT, place TEXT, cat1 TEXT, gender TEXT);
"""


class TourneeTests(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(":memory:")
        self.db.row_factory = sqlite3.Row
        self.db.executescript(SCHEMA)
        self.rounds = 0

    def event(self, comp, place, day, codex, *rounds, gender="M"):
        """rounds: {fis: points or a status}"""
        self.db.execute("INSERT INTO competition VALUES (?,?,'WC',?)", (comp, f"{day} {gender} WC {place} HS142", gender))
        sums = {}
        for no, results in enumerate(rounds, 1):
            self.rounds += 1
            self.db.execute("INSERT INTO round VALUES (?,?,?,'W',?,?,?)", (self.rounds, comp, no, day, codex, f"{codex}RL"))
            for fis, points in results.items():
                if not isinstance(points, str):
                    sums[fis] = sums.get(fis, 0) + points
            order = sorted((f for f in results if not isinstance(results[f], str)), key=lambda f: -sums[f])
            for fis, points in results.items():
                status = points if isinstance(points, str) else None
                self.db.execute("INSERT INTO jump VALUES (?,?,?,'SUI',?,130,NULL,NULL,NULL,NULL,?,?,?,NULL)",
                                (self.rounds, fis, f"J{fis}", status, None if status else points, None if status else sums[fis],
                                 None if status else order.index(fis) + 1))

    def test_rounds_sum_and_canceled(self):
        self.event(1, "Oberstdorf", "2026-12-29", "2027JP0022", {1: 100, 2: 110, 3: 90}, {1: 120, 2: 105})
        self.event(2, "Garmisch-Partenkirchen", "2027-01-01", "2027JP0024", {1: 100.5, 2: 90})
        self.db.execute("INSERT INTO calendar VALUES ('2027JP0025', 2027, '2027-01-03', 'Innsbruck', 'WC', 'M')")
        self.db.execute("INSERT INTO calendar VALUES ('2027JP0062', 2027, '2026-12-29', 'FIS Four Hills Tournament', 'WC', 'M')")
        data = tournee.standings(self.db, "M", today="2027-01-02")
        self.assertEqual([e["states"] for e in data["events"]], [["held", "held"], ["held", "canceled"], ["open", "open"]])
        self.assertEqual([(r["fis_code"], r["rank"], r["total"], r["gap"]) for r in data["rows"]],
                         [(1, 1, 320.5, 0), (2, 2, 305, -15.5), (3, 3, 90, -230.5)])
        self.assertEqual(data["progress"], {"done": 2, "of": 3})
        # on the day itself the 2nd round may still come
        self.assertEqual(tournee.standings(self.db, "M", today="2027-01-01")["events"][1]["states"], ["held", "open"])

    def test_disqualified_in_the_final(self):
        self.event(1, "Oberstdorf", "2024-12-29", "2025JP3098", {1: 100, 2: 110}, {1: 100, 2: "DSQ"})
        self.event(2, "Oberstdorf", "2025-12-29", "2026JP3104", {1: 100, 2: 110}, {1: 100, 2: "DSQ"})
        self.assertEqual([r["total"] for r in tournee.standings(self.db, "M", 2024)["rows"]], [200, 110])
        self.assertEqual([r["total"] for r in tournee.standings(self.db, "M", 2025)["rows"]], [200])   # 2 loses round 1 too

    def test_first_four_and_women(self):
        for n, (place, day) in enumerate([("Oberstdorf", "2021-12-29"), ("Garmisch-Partenkirchen", "2022-01-01"), ("Bischofshofen", "2022-01-05"),
                                          ("Bischofshofen", "2022-01-06"), ("Bischofshofen", "2022-01-08")]):
            self.event(n + 1, place, day, f"2022JP{n:04}", {1: 100}, {1: 100})
        self.assertEqual(tournee.standings(self.db, "M")["rows"][0]["total"], 800)
        # the women before 2026/27: two nights, Garmisch first, no tournament
        self.event(9, "Garmisch-Partenkirchen", "2025-12-31", "2026JP3132", {7: 100}, {7: 100}, gender="W")
        self.event(10, "Oberstdorf", "2026-01-01", "2026JP3134", {7: 100}, {7: 100}, gender="W")
        self.assertEqual(tournee.standings(self.db, "W")["available"], [])


if __name__ == "__main__":
    unittest.main()
