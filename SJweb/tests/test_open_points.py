"""Lists › Open points: result list against the cup standings, the way of a case from new to solved."""
import json
import tempfile
import unittest
from pathlib import Path

from sie import open_points
from sie.db import connect

CODEX = "2027JP0396"
EVENT = "2026-12-11"


class OpenPointTests(unittest.TestCase):
    def setUp(self):
        self.directory = tempfile.TemporaryDirectory()
        self.addCleanup(self.directory.cleanup)
        self.db = connect(Path(self.directory.name) / "t.db")
        self.addCleanup(self.db.close)
        self.db.execute("INSERT INTO competition(comp_id, name, date, gender, category, place) VALUES (1, '2026-12-11 M FC Notodden HS98', ?, 'M', 'FC', 'Notodden')", (EVENT,))
        self.db.execute("INSERT INTO round(round_id, comp_id, round_no, jump_id, round_type, codex, date) VALUES (1, 1, 1, '01C', 'W', ?, ?)", (CODEX, EVENT))
        # jumper 100 is disqualified, 1–12 ranked
        for rank in range(1, 13):
            self.jump(rank, rank, None, 300 - rank)
        self.jump(100, None, "DSQ", None)
        self.db.execute("INSERT INTO cup_standing_event(cup, gender, season, event_no, place, date) VALUES ('FC', 'M', '2026/2027', 17, 'Notodden', ?)", (EVENT,))
        # the standings: 100 is 5th, everyone behind one place too low
        self.standings([1, 2, 3, 4, 100, 5, 6, 7, 8, 9, 10, 11, 12])

    def jump(self, code, rank, status, total):
        self.db.execute("INSERT INTO jump(round_id, fis_code, name_pdf, nsa, rank, status, total) VALUES (1, ?, ?, 'AUT', ?, ?, ?)",
                        (code, f"JUMPER {code}", rank, status, total))

    def standings(self, order):
        self.db.execute("DELETE FROM cup_standing")
        for i, code in enumerate(order):
            self.db.execute("INSERT INTO cup_standing(cup, gender, season, name, nsa, fis_code, points) VALUES ('FC', 'M', '2026/2027', ?, 'AUT', ?, ?)",
                            (f"JUMPER {code}", code, json.dumps({"17": open_points.POINTS[i]})))
        self.db.commit()

    def refresh(self):
        return open_points.refresh(self.db, log=lambda *_: None)

    def only(self, admin=True):
        found = open_points.items(self.db, admin)
        self.assertEqual(len(found), 1)
        return found[0]

    def test_one_case_with_cause_and_consequences(self):
        self.assertEqual(self.refresh(), {"new": 1, "solved": 0, "waiting": 1})
        case = self.only()
        self.assertEqual([(j["fis_code"], j["status"], j["points"], j["listed"]) for j in case["jumpers"] if j["cause"]], [(100, "DSQ", 0, 45)])
        self.assertEqual([(j["fis_code"], j["points"], j["listed"]) for j in case["jumpers"] if not j["cause"]][0], (5, 45, 40))
        self.assertEqual(len(case["jumpers"]), 9)
        self.assertEqual(self.refresh()["new"], 0)   # once

    def test_public_after_release_solved_by_itself(self):
        self.refresh()
        self.assertEqual(open_points.items(self.db), [])
        open_points.change(self.db, {"action": "publish", "id": self.only()["id"], "check_on": "2027-01-17"}, "a")
        self.assertEqual((self.only(False)["status"], self.only(False)["check_on"]), ("open", "2027-01-17"))
        self.standings(range(1, 13))
        self.assertEqual(self.refresh()["solved"], 1)
        self.assertEqual(self.only(False)["status"], "solved")
        self.assertEqual(len(self.only(False)["jumpers"]), 9)   # what was wrong stays readable
        self.standings([1, 2, 3, 4, 100, 5, 6, 7, 8, 9, 10, 11, 12])
        self.refresh()
        self.assertEqual((self.only(False)["status"], self.only(False)["solved"]), ("open", None))

    def test_dismissed_stays_until_the_difference_changes(self):
        self.refresh()
        open_points.change(self.db, {"action": "dismiss", "id": self.only()["id"]}, "a")
        self.refresh()
        self.assertEqual(self.only()["status"], "dismissed")
        self.standings([1, 2, 3, 100, 4, 5, 6, 7, 8, 9, 10, 11, 12])
        self.refresh()
        self.assertEqual(self.only()["status"], "new")

    def test_unpublished_case_vanishes(self):
        self.refresh()
        self.standings(range(1, 13))
        self.refresh()
        self.assertEqual(open_points.items(self.db, True), [])

    def test_standings_not_yet_updated(self):
        self.db.execute("DELETE FROM cup_standing")
        self.assertEqual(self.refresh()["new"], 0)

    def test_by_hand(self):
        with self.assertRaises(open_points.PointError):
            open_points.change(self.db, {"action": "save", "title": "x"}, "a")
        with self.assertRaises(open_points.PointError):
            open_points.change(self.db, {"action": "save", "title": "x", "text": "y", "codex": "396"}, "a")
        number = open_points.change(self.db, {"action": "save", "title": "x", "text": "y", "codex": CODEX, "fis_code": "3"}, "a")
        case = self.only(False)
        self.assertEqual((case["competition"], case["fis_code"], case["cup"]), ("2026-12-11 M FC Notodden HS98", 3, "FC"))
        with self.assertRaises(open_points.PointError):
            open_points.change(self.db, {"action": "solve", "id": number}, "a")
        open_points.change(self.db, {"action": "solve", "id": number, "result": "corrected"}, "a")
        self.assertEqual(self.only(False)["result"], "corrected")
        open_points.change(self.db, {"action": "delete", "id": number}, "a")
        self.assertEqual(open_points.items(self.db, True), [])


if __name__ == "__main__":
    unittest.main()
