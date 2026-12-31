"""Lists › Rankings: the points and ranks of a day from all rankings."""
import json
import sqlite3
import unittest
from unittest import mock

from sie import all_rankings


def database() -> sqlite3.Connection:
    c = sqlite3.connect(":memory:")
    c.row_factory = lambda cur, row: {d[0]: v for d, v in zip(cur.description, row)}
    c.executescript("""
        CREATE TABLE cup_standing(cup, gender, season, name, nsa, fis_code, rank, total, points);
        CREATE TABLE cup_standing_event(cup, gender, season, event_no, place, date);
        CREATE TABLE jumper(fis_code, name, nsa, birth_year, surname, firstname);
    """)
    events = [("WC", "2025/2026", 1, "2026-03-01"), ("WC", "2026/2027", 1, "2026-11-28"), ("WC", "2026/2027", 2, "2026-12-05"),
              ("GP", "2026", 1, "2026-08-08"), ("COC", "2026", 1, "2026-08-15"), ("COC", "2026/2027", 1, "2026-12-12")]
    c.executemany("INSERT INTO cup_standing_event VALUES (?, 'M', ?, ?, 'X', ?)", events)
    points = [("WC", "2025/2026", 1, {1: 100}), ("WC", "2025/2026", 2, {1: 80}),
              ("WC", "2026/2027", 1, {1: 80, 2: 100}), ("WC", "2026/2027", 2, {1: 80}), ("WC", "2026/2027", 3, {2: 20}),
              ("GP", "2026", 2, {1: 50}), ("COC", "2026", 3, {1: 100}), ("COC", "2026/2027", 3, {1: 60})]
    c.executemany("INSERT INTO cup_standing VALUES (?, 'M', ?, ?, 'SUI', ?, 0, 0, ?)",
                  [(cup, s, f"J{f}", f, json.dumps(p)) for cup, s, f, p in points])
    c.executemany("INSERT INTO jumper(fis_code, name, nsa, birth_year) VALUES (?, ?, 'SUI', ?)", [(1, "J1", 2000), (2, "J2", 2004), (3, "J3", 2009)])
    return c


DAYS = ["2026-09-07", "2026-11-30", "2026-12-14"]
FORM = {"dates": DAYS, "elo": {1: [1, 1, 2], 2: [2, 2, 1], 3: [None, 3, 3]},
        "elo_lists": [{1: 1700.4, 2: 1600}, {1: 1700, 2: 1650, 3: 1500}, {1: 1680, 2: 1690, 3: 1550.6}],
        "golf": [{1: 1}, {1: 1}, {1: 1, 2: 2}], "golf_points": [{1: 90}, {1: 95}, {1: 99, 2: 40}]}


class AllRankingsTests(unittest.TestCase):
    def on(self, day):
        names = {1: ("J1", "SUI", ""), 2: ("J2", "SUI", ""), 3: ("J3", "SUI", "")}
        with mock.patch.object(all_rankings.golf, "form", return_value=FORM), \
                mock.patch.object(all_rankings.tournament, "first_day", return_value=DAYS[0]), \
                mock.patch.object(all_rankings.tournament, "_names", return_value=names):
            data = all_rankings.all_rankings(database(), "M", day)
        keys = [c["key"] for c in data["columns"]]
        return data, {r["fis_code"]: dict(zip(keys, r["values"])) for r in data["rows"]}, {c["key"]: c for c in data["columns"]}

    def test_standings_up_to_the_day(self):
        data, rows, columns = self.on("2026-12-01")
        self.assertEqual(data["until"], "2026-11-30")               # the list before
        self.assertEqual(rows[1]["WC"], [80, 1])                    # equal points: equal rank, the later event not yet
        self.assertEqual(rows[2]["WC"], [80, 1])
        self.assertIsNone(rows[3]["WC"])
        self.assertEqual(rows[1]["SJELO"], [1700, 1])

    def test_last_day(self):
        _, rows, columns = self.on(None)
        self.assertEqual((rows[1]["WC"], rows[2]["WC"], rows[3]["WC"]), ([180, 1], [80, 2], [20, 3]))
        self.assertEqual((rows[3]["COC"], rows[3]["COC Winter"]), ([160, 1], [60, 1]))
        self.assertEqual(rows[2]["WRL"], [210, 2])                  # last winter (80), Grand Prix (50), this winter (80)
        self.assertEqual(rows[1]["WRL"], [280, 1])
        self.assertEqual(rows[3]["CRL"], [160, 1])

    def test_before_the_season_the_final_standings(self):
        _, rows, columns = self.on("2026-09-07")
        self.assertEqual((rows[1]["WC"], columns["WC"]["season"]), ([100, 1], "2025/26"))
        self.assertEqual((rows[2]["GP"], columns["GP"]["season"]), ([50, 1], "2026"))
        self.assertIsNone(rows.get(3, {}).get("COC Winter"))

    def test_ages(self):
        _, rows, columns = self.on(None)
        self.assertEqual((columns["U23"]["born"], columns["U18"]["born"]), (2004, 2009))
        self.assertIsNone(rows[1]["U23"])
        self.assertEqual((rows[2]["U23"], rows[3]["U23"]), ([1690, 1], [1551, 2]))
        self.assertEqual((rows[2]["U18"], rows[3]["U18"], rows[3]["U17"]), (None, [1551, 1], None))


if __name__ == "__main__":
    unittest.main()
