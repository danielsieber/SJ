import random
import unittest
from unittest import mock
from datetime import date, timedelta

from sie import db, tournament


def dict_rows(connection):
    connection.row_factory = lambda cursor, row: {d[0]: v for d, v in zip(cursor.description, row)}
    return connection


class TournamentTests(unittest.TestCase):
    """Two cups (rounds of 5) that share B … E: A and F never meet."""

    def setUp(self):
        self.c = db.connect(":memory:")
        strength = {1: 130.0, 2: 125.0, 3: 120.0, 4: 115.0, 5: 110.0, 6: 105.0}   # A … F
        for f, name in zip(strength, "ABCDEF"):
            self.c.execute("INSERT INTO jumper(fis_code, nsa, surname, firstname, gender) VALUES (?, 'SUI', ?, 'X', 'M')",
                           (f, name))
        round_id = 0
        rng = random.Random(1)
        for k in range(30):
            day = (date(2026, 12, 1) - timedelta(days=k * 5)).isoformat()
            for comp, (cup, field) in enumerate((("WC", (1, 2, 3, 4, 5)), ("COC", (2, 3, 4, 5, 6)))):
                comp_id = 2 * k + comp + 1
                self.c.execute("INSERT INTO competition(comp_id, name, date, season, gender, category) VALUES (?,?,?,?,?,?)",
                               (comp_id, f"{day} {cup}", day, "2026", "M", cup))
                round_id += 1
                self.c.execute("INSERT INTO round(round_id, comp_id, jump_id, round_no, round_type, date) "
                               "VALUES (?,?,?,1,'W',?)", (round_id, comp_id, f"{day} {cup} 01W", day))
                for f in field:
                    noise = rng.uniform(-12, 12)
                    self.c.execute("INSERT INTO jump(round_id, fis_code, dpts) VALUES (?,?,?)",
                                   (round_id, f, strength[f] + noise))
        # one more jumper in a single round only: too few comparisons to be rated
        self.c.execute("INSERT INTO jumper(fis_code, nsa, surname, firstname, gender) VALUES (7, 'SUI', 'G', 'X', 'M')")
        self.c.execute("INSERT INTO jump(round_id, fis_code, dpts) VALUES (1, 7, 90)")
        dict_rows(self.c)

    @mock.patch.object(tournament, "JUMP_CAP", 20)   # the cap (off by default since 2026-12-14)
    def test_cap_keeps_competition_jumps(self):
        # one jumper, one period: 22 competition, 5 qualification and 10 training jumps
        by_round, k = {}, 0
        for rtype, n in (("W", 22), ("Q", 5), ("T", 10)):
            for i in range(n):
                k += 1
                day = f"2026-11-{1 + i:02d}"
                by_round[k] = [(day, "WC", 1, 100.0, rtype)] + [(day, "WC", 1000 + 10 * k + j, 90.0, rtype) for j in range(5)]
        out = tournament._cap(by_round, lambda day: 0)
        kept = [v[0][4] for v in out.values() if any(r[2] == 1 for r in v)]
        self.assertEqual(kept.count("W"), 22)    # all competition jumps, even above the cap
        self.assertEqual(kept.count("Q") + kept.count("T"), 0)
        self.assertEqual(len(out), 37)            # the others still in their rounds

    @mock.patch.object(tournament, "JUMP_CAP", 20)   # the cap (off by default since 2026-12-14)
    def test_cap_drops_training_before_qualification(self):
        by_round, k = {}, 0
        for rtype, n in (("W", 10), ("Q", 6), ("T", 10)):
            for i in range(n):
                k += 1
                by_round[k] = [(f"2026-11-{1 + i:02d}", "WC", 1, 100.0, rtype)] + \
                    [(f"2026-11-{1 + i:02d}", "WC", 1000 + 10 * k + j, 90.0, rtype) for j in range(5)]
        out = tournament._cap(by_round, lambda day: 0)
        kept = [v[0][4] for v in out.values() if any(r[2] == 1 for r in v)]
        self.assertEqual((kept.count("W"), kept.count("Q"), kept.count("T")), (10, 6, 4))

    def test_level(self):
        from collections import Counter
        self.assertEqual(tournament.level(Counter(WC=3, COC=5, GP=9), "M"), "COC")
        self.assertEqual(tournament.level(Counter(WC=4, COC=4), "M"), "WC")       # a tie: the higher one
        self.assertEqual(tournament.level(Counter(AC=2, FC=7), "W"), "AC")        # women: no FC level
        self.assertEqual(tournament.level(Counter(GP=6), "M"), "other")
        self.assertEqual(tournament.level(Counter(AC=5, FC=2), "M"), "AC")        # men: the Alpen Cup a level too
        self.assertEqual(tournament.level(None, "M"), "other")
        data = tournament.tournament(self.c, "M", half_life=0, days=365, top=6, compare=0)
        self.assertTrue(all(r["level"] in ("WC", "COC", "FC", "AC", "other") for r in data["rows"]))

    def test_active_weeks(self):
        unit = tournament._time_units(self.c, "M", "weeks")
        # rounds every 5 days, 2 a day: a week counts with two days of rounds (at least 3 rounds)
        self.assertLessEqual(unit("2026-11-24"), unit("2026-12-01"))
        self.assertEqual(unit("2026-12-01") - unit("2026-07-01"), 8)   # 22 weeks, 8 with 3+ rounds
        self.assertEqual(unit("2026-12-01"), unit("2026-11-30"))   # the same week
        data = tournament.tournament(self.c, "M", half_life=3, days=365, top=6, compare=0, mode="weeks")
        self.assertEqual(data["rows"][0]["name"], "A X")

    def test_order_votes_and_matrix(self):
        data = tournament.tournament(self.c, "M", half_life=0, days=365, top=6, compare=0)
        self.assertEqual([r["name"] for r in data["rows"]], ["A X", "B X", "C X", "D X", "E X", "F X"])
        self.assertEqual([r["nsa_rank"] for r in data["rows"]], [1, 2, 3, 4, 5, 6])   # all SUI
        elos = [r["elo"] for r in data["rows"]]
        self.assertEqual(elos, sorted(elos, reverse=True))
        self.assertEqual(data["votes"]["condorcet"], 1)
        self.assertEqual(data["votes"]["copeland"][0], 5)
        p = data["matrix"]["p"]
        self.assertTrue(all(0 < p[i][j] < 1 for i in range(6) for j in range(6) if i != j))
        self.assertAlmostEqual(p[0][5] + p[5][0], 1.0, places=2)
        self.assertEqual(data["matrix"]["meetings"][0][5], 0)          # A and F never met
        self.assertGreater(data["matrix"]["model"][0][5], 0.8)

    def test_round_types(self):
        # no training in the data: only T chosen gives an empty list
        data = tournament.tournament(self.c, "M", half_life=0, days=365, top=6, compare=0, types=("T",))
        self.assertEqual((data["rows"], data["counted"]), ([], ["T"]))
        h = tournament.head_to_head(self.c, 3, 4, "M", half_life=0, days=365, types=("T",))
        self.assertIn("error", h)

    def test_a_group_that_met_nobody_else_is_not_rated(self):
        for f in range(11, 17):
            self.c.execute("INSERT INTO jumper(fis_code, nsa, surname, firstname, gender) VALUES (?, 'AUT', ?, 'X', 'M')", (f, f"Z{f}"))
        for k in range(12):
            self.c.execute("INSERT INTO round(round_id, comp_id, jump_id, round_no, round_type, date) "
                           "VALUES (?, 1, ?, 1, 'W', '2026-11-20')", (900 + k, f"AC {k}"))
            for f in range(11, 17 if k else 16):
                self.c.execute("INSERT INTO jump(round_id, fis_code, dpts) VALUES (?,?,?)", (900 + k, f, 150 + f))
        codes = lambda: {r["fis_code"] for r in tournament.tournament(self.c, "M", half_life=0, top=6, compare=0)["rows"]}
        self.assertFalse(codes() & set(range(11, 17)))
        self.assertIn("error", tournament.head_to_head(self.c, 1, 11, "M", half_life=0))
        self.c.execute("INSERT INTO jump(round_id, fis_code, dpts) VALUES (900, 1, 150)")   # now linked
        tournament._CACHE.clear()
        self.assertTrue(set(range(11, 17)) <= codes())

    def test_only_hills_from_hs85(self):
        rows = lambda: len(tournament._rows(self.c, "M", "2026-01-01", "2026-12-31"))
        every = rows()
        self.c.execute("UPDATE competition SET name = '2026-12-01 M CHI Ruhpolding HS45' WHERE comp_id = 1")   # no hill in the list: the name
        self.assertEqual(rows(), every - 6)
        self.c.execute("UPDATE competition SET name = '2026-12-01 M FC Villach HS98' WHERE comp_id = 1")
        self.assertEqual(rows(), every)
        self.c.execute("INSERT INTO hill(hill_id, hs) VALUES ('Medium', 84), ('Normal', 85)")
        self.c.execute("UPDATE competition SET hill_id = 'Medium' WHERE comp_id = 1")
        self.assertEqual(rows(), every - 6)
        self.c.execute("UPDATE competition SET hill_id = 'Normal' WHERE comp_id = 1")
        self.assertEqual(rows(), every)

    def test_a_fixed_place_has_1500(self):
        strengths = [float(x) for x in range(400, 0, -1)]
        self.assertEqual(tournament._level_1500(strengths, "M"), 201.0)   # 200th of 400
        self.assertEqual(tournament._level_1500(strengths, "W"), 321.0)   # 80th
        self.assertEqual(tournament._level_1500(strengths + [-50.0] * 97, "M"), 201.0)   # weak newcomers move nothing
        self.assertEqual(tournament._level_1500([3.0, 2.0, 1.0], "M"), 2.0)   # a short list: the place in proportion
        with mock.patch.object(tournament, "PLACE_1500", {"M": 2, "W": 2}):
            rows = tournament.tournament(self.c, "M", half_life=0, top=6, compare=0)["rows"]
            history = tournament.elo_history(self.c, "M", "days", "2026-11-01", "2026-12-01")
        self.assertEqual(rows[1]["elo"], 1500)
        self.assertEqual(sorted((round(e) for e in history["lists"][-1].values()), reverse=True)[1], 1500)

    def test_head_to_head_never_met(self):
        h = tournament.head_to_head(self.c, 1, 6, "M", half_life=0, days=365)
        self.assertEqual(h["count"], 0)
        self.assertGreater(h["p_jump"], 0.8)
        self.assertGreater(h["p_comp"], h["p_jump"])
        self.assertGreater(h["points"], 15)
        h = tournament.head_to_head(self.c, 3, 4, "M", half_life=0, days=365)
        self.assertEqual(h["count"], 60)
        self.assertGreater(h["ahead"], 30)
        self.assertRegex(h["meetings"][0]["round"], r"^\d\dC$")   # «04C»: number and C for competition
        # newest day first, within a day the later round (COC after WC) on top
        keys = [(m["date"], m["round_id"]) for m in h["meetings"]]
        self.assertEqual(keys, sorted(keys, reverse=True))
        self.assertEqual(h["meetings"][0]["date"], h["meetings"][1]["date"])
        self.assertGreater(h["meetings"][0]["round_id"], h["meetings"][1]["round_id"])

    def test_moves_against_earlier_date(self):
        data = tournament.tournament(self.c, "M", half_life=90, days=365, top=6, compare=30)
        self.assertEqual(data["compare_until"], "2026-11-01")
        self.assertTrue(all(r["move"] == 0 for r in data["rows"]))

    def test_elo_history_all_variants(self):
        self.c.execute("INSERT INTO ranking_period(cup, gender, season, period, start, end) "
                       "VALUES ('WC', 'M', 2026, 1, '2026-07-01', '2026-09-30'), ('WC', 'M', 2026, 2, '2026-10-01', '2026-11-15')")
        for variant in tournament.HISTORY_VARIANTS:
            h = tournament.elo_history(self.c, "M", variant, "2026-09-01", "2026-12-01")
            self.assertEqual(h["dates"], ["2026-09-01", "2026-10-01", "2026-11-01", "2026-12-01"], variant)   # end on a 1st
            a = next(j for j in h["jumpers"] if j["fis_code"] == 1)
            f = next(j for j in h["jumpers"] if j["fis_code"] == 6)
            self.assertEqual(a["rank"][-1], 1, variant)
            self.assertGreater(a["elo"][-1], f["elo"][-1], variant)
        # a break freezes the list in «periods», but not in «days»
        frozen = tournament.elo_history(self.c, "M", "periods", "2026-12-01", "2027-02-01")   # 12-01, 01-01, 02-01
        a = next(j for j in frozen["jumpers"] if j["fis_code"] == 1)
        self.assertEqual(a["elo"][-1], a["elo"][-3])

    def test_months_back(self):
        self.assertEqual(tournament._months_back("2026-03-31", 1), ["2026-02-01", "2026-03-01", "2026-03-31"])
        self.assertEqual(tournament._months_back("2027-01-01", 1), ["2026-12-01", "2027-01-01"])
        # weeks: each Sunday, and the last day
        self.assertEqual(tournament.history_dates("2026-11-25", "2026-12-12", "week"),
                         ["2026-11-25", "2026-11-29", "2026-12-06", "2026-12-12"])
        self.assertEqual(tournament.history_dates("2026-12-06", "2026-12-14", "week"), ["2026-12-06", "2026-12-13", "2026-12-14"])
        self.assertEqual(tournament.history_dates("2026-10-15", "2026-12-12"), ["2026-10-15", "2026-11-01", "2026-12-01", "2026-12-12"])
        self.assertEqual(tournament.history_dates("2026-12-12", "2026-12-12"), ["2026-12-12"])

    def test_period_list_and_stored_lists(self):
        self.c.execute("INSERT INTO ranking_period(cup, gender, season, period, start, end) "
                       "VALUES ('WC', 'M', 2026, 1, '2026-07-01', '2026-09-30'), ('WC', 'M', 2026, 2, '2026-10-01', '2026-11-15')")
        periods = tournament.period_list(self.c, "M")
        self.assertEqual([p["label"] for p in periods], ["2026/27 III", "2026/27 II", "2026/27 I"])   # newest first
        self.assertEqual(periods[1]["begin"], "2026-09-28")   # the day after the list of I
        self.assertFalse(periods[0]["complete"])
        saved = []
        store = lambda g, v, lists: (saved.extend(lists), tournament.store_lists(self.c, g, v, lists))
        first = tournament.elo_history(self.c, "M", "days", "2026-07-01", "2026-12-01", "period", store)
        self.assertEqual((first["computed"], first["stored"]), (3, 0))
        tournament._HISTORY.clear()
        again = tournament.elo_history(self.c, "M", "days", "2026-07-01", "2026-12-01", "period", store)
        self.assertEqual((again["computed"], again["stored"]), (0, 3))   # read, not computed
        self.assertEqual(again["jumpers"], first["jumpers"])
        # a changed jump: the lists after it are computed again
        self.c.execute("UPDATE jump SET dpts = dpts + 5 WHERE round_id = (SELECT max(round_id) FROM round)")
        tournament._HISTORY.clear()
        changed = tournament.elo_history(self.c, "M", "days", "2026-07-01", "2026-12-01", "period", store)
        self.assertGreaterEqual(changed["computed"], 1)

    def test_period_points(self):
        self.c.execute("INSERT INTO ranking_period(cup, gender, season, period, start, end) "
                       "VALUES ('WC', 'M', 2026, 1, '2026-07-01', '2026-09-30'), ('WC', 'M', 2026, 2, '2026-10-01', '2026-11-15')")
        points = tournament.period_points(self.c, "M", "2026-01-01", "2026-12-01")
        # the last round of each period, then the one running (III, not yet in ranking_period)
        self.assertEqual(points, [("2026-09-27", "2026/27 I", True), ("2026-11-11", "2026/27 II", True),
                                  ("2026-12-01", "2026/27 III", False)])
        h = tournament.elo_history(self.c, "M", "periods", "2026-01-01", "2026-12-01", "period")
        self.assertEqual(h["labels"], ["2026/27 I", "2026/27 II", "2026/27 III"])
        self.assertEqual(h["period_ends"], [["2026-09-27", "2026/27 I"], ["2026-11-11", "2026/27 II"]])

    def test_week_history(self):
        h = tournament.elo_history(self.c, "M", "days", "2026-11-01", "2026-12-01", "week")
        self.assertEqual(len(h["dates"]), 6)   # the Sundays 1.11. … 29.11., 1.12.


if __name__ == "__main__":
    unittest.main()
