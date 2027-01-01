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

    def test_field_of_the_place_expected(self):
        # without a qualification the 1st round of the individual competition; with one its start list, also who did not start
        self.assertEqual(team.team(self.connection, 1)["field"], {"kind": "W", "jumpers": list(range(1, 9))})
        writer = db.connect(Path(self.directory.name) / "sie.db")
        writer.execute("INSERT INTO round(round_id, comp_id, jump_id, round_no, round_type, codex, date) VALUES (13, 1, 'd', 4, 'Q', 'A', '2026-12-26')")
        writer.executemany("INSERT INTO jump(round_id, fis_code, status) VALUES (13, ?, ?)", [(f, "DNS" if f == 11 else None) for f in range(1, 12)])
        writer.commit()
        writer.close()
        self.assertEqual(team.team(self.connection, 1)["field"], {"kind": "Q", "jumpers": list(range(1, 12))})

    def test_upcoming_competitions(self):
        writer = db.connect(Path(self.directory.name) / "sie.db")
        writer.executemany("INSERT INTO calendar(codex, season, date, eventid, cat1, cat2, gender) VALUES (?, 2027, ?, '7', ?, 'COC', ?)",
                           [("A", "2026-12-27", "COC", "M"), ("B", "2026-12-28", "COC", "M"), ("Q", "2026-12-29", "QUA", "M"),
                            ("C", "2026-12-29", "COC", "M"), ("D", "2026-12-30", "COC", "M"), ("E", "2026-12-30", "COC", "W")])
        writer.executemany("INSERT INTO event_program(codex, date, time, type, gender, cup, team) VALUES ('A', ?, ?, 'W', ?, '', ?)",
                           [("2026-12-29", "14:00", "M", 0), ("2026-12-30", "15:00", "M", 1), ("2026-12-30", "11:00", "W", 0)])
        writer.execute("INSERT INTO start_list(codex, kind, day, individual, jumpers, starts) VALUES ('C', 'W', '2026-12-29', 1, '[]', '{\"W\": \"14:15\"}')")
        writer.commit()
        writer.close()
        # A and B are jumped, Q is a qualification, E the women; the start list is newer than the program
        self.assertEqual(team.team(self.connection, 1)["upcoming"],
                         [{"codex": "C", "date": "2026-12-29", "time": "14:15", "team": False}, {"codex": "D", "date": "2026-12-30", "time": "15:00", "team": True}])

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

    def test_wind_needs_60_jumps(self):
        jumps = [{"status": None, "wind": f / 10, "distance": 100 + f, "gate_pts": 0, "fis_code": f + 1} for f in range(20)]
        self.assertIsNone(team.api.wind_slope([{"jumps": jumps}, {"jumps": jumps}], {"pts_per_m": 1.8}))
        self.assertIsNone(team.api.wind_slope([{"jumps": jumps}], None))

    def test_form_up_to_the_last_day_of_the_event(self):
        history = {"dates": ["2026-12-27", "2026-12-28"], "jumpers": [{"fis_code": 1, "elo": [1500, 1510], "rank": [3, 2]}, {"fis_code": 2, "elo": [1, 2], "rank": [9, 9]}]}
        weekly = {"dates": ["2026-12-28"], "golf": [{1: 8}], "golf_points": [{1: 1331}]}
        with mock.patch.object(team.tournament, "elo_history", return_value=history) as call, mock.patch.object(team.golf, "form", return_value=weekly):
            data = team.form(self.connection, "M", "2026-12-28", [1])
        start, end = call.call_args.args[3:5]
        self.assertEqual((team.date.fromisoformat(start).isoweekday(), end), (7, "2026-12-28"))
        self.assertEqual((data["elo"], data["rank"], data["sjp"]), ({1: [1500, 1510]}, {1: 2}, {1: [8, 1331]}))

    def test_cups_on_the_day_of_the_event(self):
        writer = db.connect(Path(self.directory.name) / "sie.db")
        writer.executemany("INSERT INTO cup_standing_event(cup, gender, season, event_no, place, date) VALUES ('COC', 'M', ?, ?, 'X', ?)",
                           [("2026", 1, "2026-08-01"), ("2026/2027", 1, "2026-12-12"), ("2026/2027", 2, "2027-01-09")])
        writer.executemany("INSERT INTO cup_standing(cup, gender, season, name, nsa, fis_code, points) VALUES ('COC', 'M', ?, ?, 'SUI', ?, ?)",
                           [("2026", "A", 1, '{"1": 30}'), ("2026/2027", "A", 1, '{"1": 10, "2": 100}'), ("2026/2027", "B", 2, '{"1": 50}')])
        writer.commit()
        writer.close()
        found = team.cups(self.connection, "M", "2026-12-20", [1])
        # the points of January do not count yet; the summer is over: no competition for 45 days and none to come
        self.assertEqual([(c["label"], c["jumpers"]) for c in found], [("COC Winter", {1: [2, 10]})])
        found = team.cups(self.connection, "M", "2026-09-01", [1])
        self.assertEqual([(c["label"], c["jumpers"]) for c in found], [("COC Summer", {1: [1, 30]})])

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
