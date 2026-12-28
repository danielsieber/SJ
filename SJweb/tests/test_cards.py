"""Cards of 2025/26 from the DSQ/NPS of the result lists (sie.cards.derived)."""
import tempfile
import unittest
from pathlib import Path

from sie import cards, db


class DerivedTests(unittest.TestCase):
    def setUp(self):
        self.directory = tempfile.TemporaryDirectory()
        self.connection = db.connect(Path(self.directory.name) / "sie.db")

    def tearDown(self):
        self.connection.close()
        self.directory.cleanup()

    def dsq(self, comp_id, category, day, codex):
        self.connection.execute("INSERT INTO competition(comp_id, name, date, category, gender) VALUES (?, ?, ?, ?, 'M')",
                                (comp_id, f"{day} M {category} X", day, category))
        self.connection.execute("INSERT INTO round(round_id, comp_id, jump_id, round_no, round_type, date, codex) "
                                "VALUES (?, ?, ?, 1, 'W', ?, ?)", (comp_id, comp_id, f"{codex} 02C", day, codex))
        self.connection.execute("INSERT INTO jump(round_id, fis_code, status, dsq_reason) VALUES (?, 5435, 'DSQ', 'SCE 4')",
                                (comp_id,))
        self.connection.commit()

    def test_no_cards_in_the_alpen_cup(self):
        # Alpen Cup: no FIS competition, the DSQ is no card; the next DSQ in the FIS Cup is the first (yellow) one
        self.dsq(1, "AC", "2026-01-24", "2026JP3001")
        self.dsq(2, "FC", "2026-01-31", "2026JP3002")
        made = cards.derived(self.connection)
        self.assertEqual([(c["category"], c["card"]) for c in made], [("FC", "Yellow")])

    def test_second_yellow_of_the_result_list_is_a_provisional_red(self):
        for comp_id, day, codex in ((1, "2026-11-29", "2027JP0083"), (2, "2026-12-28", "2027JP0328")):
            self.dsq(comp_id, "WC", day, codex)
        self.connection.execute("UPDATE jump SET dsq_reason = 'YC SCE C 4.4.6'")
        found = lambda: [(c["card"], bool(c.get("provisional")), c["superseded_by"]) for c in cards.all_cards(self.connection)]
        self.assertEqual(found(), [("Yellow", False, "Red card of 28.12.2026"), ("Red", True, None)])
        # the FIS list has it: its card counts
        self.connection.execute("INSERT INTO fis_sanction(season, fis_code, name, race_date, codex, card, valid_until) "
                                "VALUES (2027, 5435, 'X', '2026-12-28', '2027JP0328', 'Red', '2027-12-27')")
        self.assertEqual([x[:2] for x in found()], [("Yellow", False), ("Red", False)])

    def test_newer_cards_list_kept(self):
        from sie import sanctions, server_db
        path = Path(self.directory.name)
        other = db.connect(path / "copy.db")
        for connection, stamp, card in ((self.connection, "2026-12-28 20:21:26", "Red"), (other, "2026-12-28 19:00:29", "Yellow")):
            connection.execute("INSERT INTO fis_sanction(season, fis_code, name, race_date, codex, card) VALUES (2027, 1, 'X', 'd', 'c', ?)", (card,))
            db.set_meta(connection, sanctions.STAMP_KEY, stamp)
            connection.commit()
        self.assertTrue(server_db.keep_newer_cards(path / "sie.db", path / "copy.db"))
        self.assertEqual(tuple(other.execute("SELECT card FROM fis_sanction").fetchall()[0])[0], "Red")
        self.assertFalse(server_db.keep_newer_cards(path / "copy.db", path / "sie.db"))
        other.close()


if __name__ == "__main__":
    unittest.main()
