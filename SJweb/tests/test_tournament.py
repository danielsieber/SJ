import random
import unittest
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

    def test_order_lottery_and_matrix(self):
        data = tournament.tournament(self.c, "M", half_life=0, days=365, top=6, compare=0)
        self.assertEqual([r["name"] for r in data["rows"]], ["A X", "B X", "C X", "D X", "E X", "F X"])
        elos = [r["elo"] for r in data["rows"]]
        self.assertEqual(elos, sorted(elos, reverse=True))
        self.assertEqual(data["lottery"]["condorcet"], 1)
        self.assertGreater(data["lottery"]["p"][0], 0.5)
        p = data["matrix"]["p"]
        self.assertTrue(all(0 < p[i][j] < 1 for i in range(6) for j in range(6) if i != j))
        self.assertAlmostEqual(p[0][5] + p[5][0], 1.0, places=2)
        self.assertEqual(data["matrix"]["meetings"][0][5], 0)          # A and F never met
        self.assertGreater(data["matrix"]["model"][0][5], 0.8)

    def test_head_to_head_never_met(self):
        h = tournament.head_to_head(self.c, 1, 6, "M", half_life=0, days=365)
        self.assertEqual(h["count"], 0)
        self.assertGreater(h["p_jump"], 0.8)
        self.assertGreater(h["p_comp"], h["p_jump"])
        self.assertGreater(h["points"], 15)
        h = tournament.head_to_head(self.c, 3, 4, "M", half_life=0, days=365)
        self.assertEqual(h["count"], 60)
        self.assertGreater(h["ahead"], 30)

    def test_moves_against_earlier_date(self):
        data = tournament.tournament(self.c, "M", half_life=90, days=365, top=6, compare=30)
        self.assertEqual(data["compare_until"], "2026-11-01")
        self.assertTrue(all(r["move"] == 0 for r in data["rows"]))

    def test_elo_history_all_variants(self):
        self.c.execute("INSERT INTO ranking_period(cup, gender, season, period, start, end) "
                       "VALUES ('WC', 'M', 2026, 1, '2026-07-01', '2026-09-30'), ('WC', 'M', 2026, 2, '2026-10-01', '2026-11-15')")
        for variant in tournament.HISTORY_VARIANTS:
            h = tournament.elo_history(self.c, "M", variant, 3, "2026-12-01")
            self.assertEqual(h["dates"], ["2026-09-01", "2026-10-01", "2026-11-01", "2026-12-01"], variant)
            a = next(j for j in h["jumpers"] if j["fis_code"] == 1)
            f = next(j for j in h["jumpers"] if j["fis_code"] == 6)
            self.assertEqual(a["rank"][-1], 1, variant)
            self.assertGreater(a["elo"][-1], f["elo"][-1], variant)
        # a break freezes the list in «periods», but not in «days»
        frozen = tournament.elo_history(self.c, "M", "periods", 2, "2027-02-01")
        a = next(j for j in frozen["jumpers"] if j["fis_code"] == 1)
        self.assertEqual(a["elo"][-1], a["elo"][-3])

    def test_months_back(self):
        self.assertEqual(tournament._months_back("2026-03-31", 1), ["2026-02-28", "2026-03-31"])


if __name__ == "__main__":
    unittest.main()
