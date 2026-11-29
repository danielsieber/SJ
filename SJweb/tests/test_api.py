import tempfile
import unittest
from pathlib import Path

from sie import api, db


def make_db(path: Path) -> None:
    connection = db.connect(path)
    connection.execute("INSERT INTO hill(hill_id, hs, k) VALUES ('Zakopane HS140', 140, 125)")
    connection.execute("INSERT INTO jumper(fis_code, nsa, surname, firstname) VALUES (1, 'SUI', 'IMHOF', 'Remo')")
    connection.executemany(
        "INSERT INTO competition(comp_id, name, date, season, gender, category, place, hill_label, hill_id) "
        "VALUES (?, ?, ?, 2026, ?, ?, ?, ?, ?)",
        [(1, "2026-03-22 M FC Zakopane HS140", "2026-03-22", "M", "FC", "Zakopane", "HS140", "Zakopane HS140"),
         (2, "2026-03-15 W WC Oslo HS134", "2026-03-15", "W", "WC", "Oslo", "HS134", None),
         (3, "2027-01-01 M WC Garmisch HS142", "2027-01-01", "M", "WC", "Garmisch", "HS142", None)],
    )
    rounds = [(10, "01T", 1, "T", "2026JP3202"), (11, "02P", 2, "P", "2026JP3202"),
              (12, "03W", 3, "W", "2026JP3202"), (13, "04W", 4, "W", "2026JP3202"),
              (14, "05W", 5, "W", "2026JP3203")]
    connection.executemany(
        "INSERT INTO round(round_id, comp_id, jump_id, round_no, round_type, codex) VALUES (?, 1, ?, ?, ?, ?)",
        [(rid, f"2026-03-22 M FC Zakopane HS140 {tab}", no, kind, codex) for rid, tab, no, kind, codex in rounds],
    )
    connection.executemany(
        "INSERT INTO jump(round_id, fis_code, start_order, name_pdf, nsa, gate, gate_jury, coach_gate, speed) "
        "VALUES (12, ?, ?, ?, ?, ?, ?, ?, ?)",
        [(1, 2, "IMHOF Remo", "SUI", 20, None, None, 92.6),
         (900001, 1, "KOT Jure", "SLO", 18, 20, "CoachReq", 91.0)],
    )
    connection.execute("INSERT INTO jump(round_id, fis_code, start_order, status) VALUES (12, 5, 0, 'DNS')")
    connection.commit()
    connection.close()


class ApiTests(unittest.TestCase):
    def setUp(self):
        self.directory = tempfile.TemporaryDirectory()
        path = Path(self.directory.name) / "sie.db"
        make_db(path)
        self.connection = api.open_readonly(path)

    def tearDown(self):
        self.connection.close()
        self.directory.cleanup()

    def test_competitions_newest_first_without_future(self):
        names = [c["name"] for c in api.competitions(self.connection, today="2026-11-28")]
        self.assertEqual(names, ["2026-03-22 M FC Zakopane HS140", "2026-03-15 W WC Oslo HS134"])

    def test_competition_with_rounds_and_jumps(self):
        comp = api.competition(self.connection, 1)
        self.assertEqual(comp["hill"]["k"], 125)
        self.assertEqual([(r["tab"], r["label"]) for r in comp["rounds"]],
                         [("01T", "Training 1"), ("02P", "Trial 1"), ("03W", "Comp 1"),
                          ("04W", "Comp 2"), ("05W", "Comp 1")])
        jumps = comp["rounds"][2]["jumps"]
        self.assertEqual([j["start_order"] for j in jumps], [0, 1, 2])
        self.assertEqual([j["short"] for j in jumps], ["", "JKO", "RIM"])  # without jumper row: from the PDF name
        self.assertEqual(jumps[1]["gate_jury"], 20)
        self.assertEqual([j["order"] for j in jumps], [None, 1, 2])
        self.assertIsNone(api.competition(self.connection, 99))

    def test_short_name(self):
        self.assertEqual(api.short_name("PEIER", "Killian"), "KPE")
        self.assertEqual(api.short_name("DE LEEUW", "Marc"), "MDE")

    def test_read_only(self):
        with self.assertRaises(Exception):
            self.connection.execute("DELETE FROM competition")


if __name__ == "__main__":
    unittest.main()
