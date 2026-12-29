"""Event > Team: the final ranks and the SJELO before the event."""
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from sie import api, db, team


class TeamTests(unittest.TestCase):
    def setUp(self):
        self.directory = tempfile.TemporaryDirectory()
        path = Path(self.directory.name) / "sie.db"
        connection = db.connect(path)
        connection.execute("INSERT INTO competition(comp_id, name, date, season, gender, category, place) "
                           "VALUES (1, '2026-12-28 M COC Engelberg', '2026-12-28', 2027, 'M', 'COC', 'Engelberg')")
        connection.executemany(
            "INSERT INTO round(round_id, comp_id, jump_id, round_no, round_type, codex, date) VALUES (?, 1, ?, ?, ?, ?, ?)",
            [(10, "a", 1, "T", "A", "2026-12-27"), (11, "b", 2, "W", "A", "2026-12-27"), (12, "c", 3, "W", "B", "2026-12-28")])
        # A: individual; B: a team competition (shared ranks)
        connection.executemany("INSERT INTO jump(round_id, fis_code, rank, total) VALUES (?, ?, ?, ?)",
                               [(11, f, f, 200 - f) for f in range(1, 9)] + [(12, f, (f + 3) // 4, 300) for f in range(1, 9)])
        connection.commit()
        connection.close()
        self.connection = api.open_readonly(path)

    def tearDown(self):
        self.connection.close()
        self.directory.cleanup()

    def test_ranks_of_individual_competitions_only(self):
        data = team.team(self.connection, 1)
        self.assertEqual(data["ranks"], {"A": {f: f for f in range(1, 9)}})
        self.assertIsNone(team.team(self.connection, 99))

    def test_elo_of_the_sunday_before(self):
        # the event starts on a Sunday: the list of the week before, not the one with its own jumps
        history = {"dates": ["2026-12-13", "2026-12-20"], "lists": [{1: 1500.0}, {1: 1512.4}]}
        with mock.patch.object(team.tournament, "elo_history", return_value=history) as call:
            data = team.team(self.connection, 1)
        self.assertEqual(call.call_args.args[4], "2026-12-20")
        self.assertEqual((data["elo_date"], data["elo"]), ("2026-12-20", {1: 1512}))

    def test_wind_compares_each_jumper_with_himself(self):
        # 40 jumpers, 2 rounds: the better ones have more tailwind; 1 m/s is 8 m for everyone
        rounds = []
        for number in (0, 1):
            jumps = []
            for f in range(40):
                wind = -f / 40 + (0.3 if (f + number) % 2 else -0.3)
                jumps.append({"status": None, "wind": wind, "distance": 100 + f + 8 * wind, "gate_pts": 0, "fis_code": f + 1, "wpts": -10 * wind})
            rounds.append({"round_id": number, "jumps": jumps})
        with mock.patch.object(team.api, "competition", return_value={"rounds": rounds, "hill": {"pts_per_m": 1.8}}):
            self.assertAlmostEqual(team.wind(None, 1)[0]["slope"], 8, places=1)

    def test_places_of_a_nation(self):
        row = lambda rank, nsa, total, **more: {"fis_code": rank, "name": f"J{rank}", "nsa": nsa, "rank": rank, "total": total, **more}
        listed = [row(1, "SUI", 50, alloc=1), row(2, "AUT", 40, alloc=2), row(3, "AUT", 25, next=3), row(4, "SUI", 20, next=4)]
        places = team._places(listed, "SUI", "WC", 5)
        self.assertEqual((places["places"], places["last"]["gap"], places["next"]["gap"]), (1, 25, 20))
        self.assertIsNone(team._places(listed, "SUI", "WC", 1)["next"])   # the nation has its most places

    def test_results_newest_first_without_team_and_with_the_status(self):
        writer = db.connect(Path(self.directory.name) / "sie.db")
        writer.execute("INSERT INTO round(round_id, comp_id, jump_id, round_no, round_type, codex, date) VALUES (13, 1, 'd', 4, 'Q', 'C', '2026-12-28')")
        writer.execute("INSERT INTO jump(round_id, fis_code, status) VALUES (13, 1, 'Not Qualified')")
        writer.commit()
        writer.close()
        found = team.results(self.connection, [1, 2], "2026-12-29", 5)
        self.assertEqual([(r["rank"], r["status"]) for r in found[1]], [(None, "NQ"), (1, None)])
        self.assertEqual([r["rank"] for r in found[2]], [2])
        self.assertEqual(team.results(self.connection, [1], "2026-12-27", 5), {1: []})

    def test_cards_in_force_on_the_day(self):
        card = lambda fis, kind, **more: {"fis_code": fis, "card": kind, "race_date": "2026-12-01", "valid_until": "2027-11-30", "superseded_by": None, **more}
        given = [card(1, "Yellow"), card(2, "Yellow", superseded_by="Red card of 13.12.2026"), card(2, "Red", race_date="2026-12-13"), card(3, "Yellow", valid_until="2026-12-10")]
        with mock.patch.object(team.cards, "all_cards", return_value=given):
            self.assertEqual(team.card_risk(self.connection, "2026-12-28", [1, 2, 3]), {1: {"yellow": "2027-11-30"}, 2: {"red": "2027-11-30"}})

    def test_quota_cuts_until_their_last_event(self):
        cut = {"nsa": "KAZ", "quota_cut": 1, "quota_events": "31.12.2026 – 01.01.2027 Garmisch", "name": "M", "fis_code": 5, "race_date": "2026-12-28"}
        with mock.patch.object(team.api, "quota_cuts", return_value=[cut]):
            found = [len(team.quota_cuts(None, "M", day, ["KAZ"])) for day in ("2026-12-27", "2026-12-28", "2027-01-01", "2027-01-02")]
        self.assertEqual(found, [0, 1, 1, 0])


if __name__ == "__main__":
    unittest.main()
