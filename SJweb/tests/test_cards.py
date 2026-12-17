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


if __name__ == "__main__":
    unittest.main()
