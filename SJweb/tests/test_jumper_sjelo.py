"""Jumper > SJELO: the rounds and results against the SJELO before the event."""
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from sie import api, db, jumper_sjelo


class AgainstTests(unittest.TestCase):
    def test_place_among_those_with_sjelo(self):
        # 2 has no SJELO: 3 is second of three and reaches the second best SJELO
        ranks, elo = {1: 1, 2: 2, 3: 3, 4: 4}, {1: 1500, 3: 1400, 4: 1600}
        self.assertEqual(jumper_sjelo.against(ranks, elo, 3), {"of": 3, "expected": 3, "place": 2, "reached": 1500})
        self.assertIsNone(jumper_sjelo.against(ranks, elo, 2))
        self.assertIsNone(jumper_sjelo.against({3: 1}, elo, 3))

    def test_final_round_counts_the_whole_field(self):
        # 1 and 5 missed the final: still 3rd expected, 2nd of the final = the second best SJELO of all
        elo = {1: 1600, 2: 1500, 3: 1400, 4: 1300, 5: 1200}
        self.assertEqual(jumper_sjelo.against({4: 1, 3: 2, 2: 3}, elo, 3, {f: f for f in range(1, 6)}),
                         {"of": 5, "expected": 3, "place": 2, "reached": 1500})

    def test_rank_of_the_round_alone(self):
        jump = lambda fis, **values: {"fis_code": fis, "rank": None, "round_rank": None, "rpts": None, "status": None, "distance": 100.0, **values}
        self.assertEqual(jumper_sjelo.round_ranks([jump(1, round_rank=2, rank=1), jump(2, round_rank=1, rank=2)], False), {1: 2, 2: 1})
        self.assertEqual(jumper_sjelo.round_ranks([jump(1, rpts=90.0), jump(2, rpts=100.0), jump(3, rpts=120.0, status="DSQ")], False), {1: 2, 2: 1})
        # the rank of the list after a second round is the one of the total
        self.assertEqual(jumper_sjelo.round_ranks([jump(1, rank=1)], True), {1: 1})
        self.assertEqual(jumper_sjelo.round_ranks([jump(1, rank=1)], False), {})


class ResultsTests(unittest.TestCase):
    def test_rounds_and_results_of_an_event(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "sie.db"
            connection = db.connect(path)
            connection.execute("INSERT INTO competition(comp_id, name, date, season, gender, category, place) "
                               "VALUES (1, '2026-12-28 M COC Engelberg', '2026-12-28', 2027, 'M', 'COC', 'Engelberg')")
            connection.executemany("INSERT INTO jumper(fis_code, gender) VALUES (?, 'M')", [(f,) for f in range(1, 9)])
            connection.executemany("INSERT INTO round(round_id, comp_id, jump_id, round_no, round_type, codex, date) VALUES (?, 1, ?, ?, ?, ?, ?)",
                                   [(10, "a", 0, "T", "A", "2026-12-27"), (11, "b", 1, "W", "A", "2026-12-27"), (12, "c", 2, "W", "B", "2026-12-28")])
            # A: individual, in the order 1 … 8; B: a team competition (shared ranks): its round only, no result
            connection.executemany("INSERT INTO jump(round_id, fis_code, rank, round_rank, total, distance) VALUES (?, ?, ?, ?, ?, 100)",
                                   [(11, f, f, f, 200 - f) for f in range(1, 9)] + [(10, f, f, f, 0) for f in range(1, 9)] + [(12, f, (f + 3) // 4, 9 - f, 300) for f in range(1, 9)])
            connection.commit()
            connection.close()
            reader = api.open_readonly(path)
            history = {"dates": ["2026-12-20", "2026-12-27"], "period_ends": [["2026-12-20", "2026/27 III"]], "lists": [{f: 1000.0 + 10 * f for f in range(1, 9)}, {}]}
            with mock.patch.object(jumper_sjelo.tournament, "elo_history", return_value=history):
                data = jumper_sjelo.results(reader, 2)
            reader.close()
        self.assertEqual(data["line"], [["2026-12-20", 1020, 7], ["2026-12-27", None, None]])
        self.assertEqual(data["periods"], [["2026-12-20", "2026/27 III"]])
        event = data["events"][1]   # starts on a Sunday: the list of the Sunday before
        self.assertEqual((event["elo"], event["elo_rank"], event["elo_date"]), (1020, 7, "2026-12-20"))
        self.assertEqual(set(event["rounds"]), {11, 12})   # no training
        self.assertEqual(event["rounds"][11], {"reached_rank": 2, "of": 8, "expected": 7, "place": 2, "reached": 1070})
        self.assertEqual(event["rounds"][12]["reached"], 1020)
        self.assertEqual(event["results"], [{"codex": "A", "round_id": 11, "rank": 2, "reached_rank": 2, "of": 8, "expected": 7, "place": 2, "reached": 1070}])


if __name__ == "__main__":
    unittest.main()
