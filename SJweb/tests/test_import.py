import tempfile
import unittest
from datetime import datetime, time
from pathlib import Path

import openpyxl

from sie.db import connect, get_meta, set_meta
from sie.import_listen import import_listen
from sie.import_ranglisten import import_ranglisten, parse_competition_name, parse_jump_id
from sie.paths import default_db_path, find_db_path

RANGLISTEN_HEADERS = [
    "Rank", "Start_Order", "Bib", "Name", "NSA", "U23", "Club", "Date of Birth", "Status",
    "DSQ_Reason", "Speed", "Speed Rank", "Distance", "Fall", "Distance Rank", "Dpts",
    "A", "B", "C", "D", "E", "Jpts", "Gate", "Gate_Jury", "Coach Gate", "Gate Points",
    "Wind", "Wpts", "Rpts", "Round Rank", "Total", "JumpID", "Date", "Time", "Source_SL",
    "Source_RL", "FIS_Code", "Ski Brand",
]


def jump_row(jump_id, code, name, distance, rank=1, order=1, source="2027JP0281RL"):
    row = dict.fromkeys(RANGLISTEN_HEADERS)
    row.update({
        "Rank": rank, "Start_Order": order, "Bib": order, "Name": name, "NSA": "SUI",
        "Speed": 88.1, "Distance": distance, "A": 17.5, "Gate": 12, "Wind": -0.4,
        "Rpts": 120.5, "JumpID": jump_id, "Date": datetime(2026, 9, 13),
        "Time": time(14, 5, 10), "Source_SL": "2027JP0281SLR1", "Source_RL": source,
        "FIS_Code": code,
    })
    return [row[h] for h in RANGLISTEN_HEADERS]


def write_listen(path: Path) -> None:
    workbook = openpyxl.Workbook()
    sheet = workbook.active
    sheet.title = "Event_ID"
    sheet.append(["season", "date", "eventid", "raceid", "codex", "place", "hill", "cat1",
                  "cat2", "gender", "EventNr", "list_event"])
    sheet.append([2027, datetime(2026, 9, 13), "1", "7701", "281", "Einsiedeln", "LH", "FC",
                  "FC", "M", 5, "005 2026-09-13 FCM Einsiedeln LH 0281"])
    sheet = workbook.create_sheet("Liste_Schanzen_ID")
    sheet.append(["Schanzenverzeichnis", None, "Homologations"])
    sheet.append([])
    sheet.append(["SchanzenID_pdf", "SchanzenID", "HS", "95%", "K", "Pts./m",
                  "Headwind \nPts./m/s", "Tailwind \nPts./m/s", "Gate \nFactor \nPts./m",
                  "Pts / Gate \nfür DGW", "UTC Sommer", "UTC Winter"])
    sheet.append(["Einsiedeln (SUI) HS117", "Einsiedeln HS117", 117, 111, 105, 1.8, 7, 10.5, 6, 4, 2, 1])
    sheet.append(["Einsiedeln HS117", "Einsiedeln HS117", 117, 111, 105, 1.8, 7.29, 10.94, 6.32, 4.4, 2, 1])
    sheet = workbook.create_sheet("SpringerID")
    sheet.append(["JumperID", "FIS_Code"])
    sheet.append(["SUI AMMANN SIMON", 1001])
    sheet.append(["FIS 900001", 1002])
    sheet = workbook.create_sheet("FIS_Code")
    sheet.append(["FISpage_Code", "FISpage_NSA", "FISpage_Name", "FISpage_Vorname", "WISpage_Gender",
                  "FISpage_DoB", "FISpage_JG", "FISpage_Club", "FISpage_Skis", "JumperID"])
    sheet.append([1001, "SUI", "AMMANN", "Simon", "M", datetime(1981, 6, 25), 1981, "Einsiedeln",
                  None, "SUI AMMANN Simon (1001)"])
    sheet.append([1002, "SUI", "DESCHWANDEN", "Gregor", "M", None, 1991, None, None, None])
    workbook.save(path)


def write_ranglisten(path: Path, rows) -> None:
    workbook = openpyxl.Workbook()
    sheet = workbook.active
    sheet.title = "Ranglisten"
    sheet.append(RANGLISTEN_HEADERS)
    for row in rows:
        sheet.append(row)
    workbook.save(path)


class ParseTests(unittest.TestCase):
    def test_jump_id(self):
        self.assertEqual(parse_jump_id("2026-09-13 M FC Einsiedeln HS117 01W"),
                         ("2026-09-13 M FC Einsiedeln HS117", 1, "W"))

    def test_competition_name(self):
        info = parse_competition_name("2017-02-05 M COC Erzurum - Kiremitliktepe HS140")
        self.assertEqual((info["gender"], info["category"], info["place"], info["hill_label"]),
                         ("M", "COC", "Erzurum - Kiremitliktepe", "HS140"))
        info = parse_competition_name("2017-04-02 M FC Rasnov HS100 3851")
        self.assertEqual((info["place"], info["hill_label"]), ("Rasnov", "HS100"))
        info = parse_competition_name("2015-07-26 A CHI Ruhpolding NH")
        self.assertEqual((info["gender"], info["place"], info["hill_label"]), ("A", "Ruhpolding", "NH"))

    def test_db_path(self):
        self.assertEqual(find_db_path({"SIE_DB": "x/sie.db"}), Path("x/sie.db"))
        self.assertEqual(default_db_path("linux"), Path("/var/lib/sie/sie.db"))


class ImportTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.folder = Path(self.temp.name)
        self.connection = connect(self.folder / "sie.db")
        write_listen(self.folder / "SJ-Listen.xlsm")
        import_listen(self.connection, self.folder / "SJ-Listen.xlsm")

    def tearDown(self):
        self.connection.close()
        self.temp.cleanup()

    def test_lists(self):
        c = self.connection
        self.assertEqual(c.execute("SELECT surname, dob FROM jumper WHERE fis_code = 1001").fetchone(),
                         ("AMMANN", "1981-06-25"))
        # the row spelled like the SchanzenID wins
        self.assertEqual(c.execute("SELECT headwind, pts_gate_dgw FROM hill").fetchall(), [(7.29, 4.4)])
        self.assertEqual(c.execute("SELECT COUNT(*) FROM hill_alias").fetchone()[0], 2)
        self.assertEqual(c.execute("SELECT codex, date FROM calendar").fetchall(),
                         [("2027JP0281", "2026-09-13")])
        # a second run replaces, not duplicates
        import_listen(c, self.folder / "SJ-Listen.xlsm")
        self.assertEqual(c.execute("SELECT COUNT(*) FROM jumper").fetchone()[0], 2)

    def test_renamed_event_replaces_the_old_copy(self):
        # Saturday: the folder has Saturday's date; Sunday: the same rounds under Sunday's date.
        path = self.folder / "r.xlsx"
        old, new = "2026-11-27 M WC Ruka HS142", "2026-11-29 M WC Ruka HS142"
        write_ranglisten(path, [jump_row(f"{old} 01T", 1001, "AMMANN Simon", 120, source="2027JP0316RLT"),
                                jump_row(f"{old} 02T", 1001, "AMMANN Simon", 121, source="2027JP0316RLT")])
        import_ranglisten(self.connection, path)
        write_ranglisten(path, [jump_row(f"{new} 01T", 1001, "AMMANN Simon", 120, source="2027JP0316RLT"),
                                jump_row(f"{new} 02T", 1001, "AMMANN Simon", 121, source="2027JP0316RLT"),
                                jump_row(f"{new} 03C", 1001, "AMMANN Simon", 130, source="2027JP0007RL1")])
        result = import_ranglisten(self.connection, path)
        c = self.connection
        self.assertEqual(result.removed, 2)
        self.assertEqual([r[0] for r in c.execute("SELECT name FROM competition")], [new])
        self.assertEqual(c.execute("SELECT COUNT(*) FROM jump").fetchone()[0], 3)

    def test_event_stays_together_when_the_archive_is_behind(self):
        # The database (from the server) has both competitions, the folder of this PC only the first one.
        path = self.folder / "r.xlsx"
        full, part = "2026-12-28 M COC Engelberg HS140", "2026-12-27 M COC Engelberg HS140"
        first = lambda name, distance: jump_row(f"{name} 01W", 1001, "AMMANN Simon", distance, source="2027JP0363RL")
        second = jump_row(f"{full} 02W", 1001, "AMMANN Simon", 130, source="2027JP0364RL")
        write_ranglisten(path, [first(full, 120), second])
        import_ranglisten(self.connection, path)
        write_ranglisten(path, [first(part, 121)])
        c = self.connection
        for _ in range(2):   # a second run changes nothing
            import_ranglisten(c, path)
            self.assertEqual([r[0] for r in c.execute("SELECT name FROM competition")], [full])
            self.assertEqual([tuple(r) for r in c.execute("SELECT r.jump_id, j.distance FROM round r JOIN jump j USING(round_id) ORDER BY 1")],
                             [(f"{full} 01W", 121), (f"{full} 02W", 130)])

    def test_old_database_is_migrated(self):
        import sqlite3
        path = self.folder / "old.db"
        old = sqlite3.connect(path)
        old.executescript("CREATE TABLE jumper_alias (alias TEXT PRIMARY KEY, fis_code INTEGER NOT NULL);"
                          "INSERT INTO jumper_alias VALUES ('SUI VON GRUENIGEN', 6730);"
                          "CREATE TABLE hill_alias (name_pdf TEXT PRIMARY KEY, hill_id TEXT NOT NULL);")
        old.commit()
        old.close()
        c = connect(path)
        c.execute("INSERT INTO jumper_alias VALUES ('SUI VON GRUENIGEN', 8440)")   # a second jumper
        c.execute("INSERT INTO hill(hill_id) VALUES ('Predazzo HS107')")
        c.execute("INSERT INTO hill_alias VALUES ('Predazzo HS107', 'Predazzo HS107', 4.55)")
        self.assertEqual(c.execute("SELECT COUNT(*) FROM jumper_alias").fetchone()[0], 2)
        c.close()

    def test_rows_straight_from_the_pdf_archive(self):
        from sie.import_ranglisten import import_rows
        from sie.importer import archive_rows
        archive = self.folder / "archive"
        name = "2026-09-13 M FC Einsiedeln HS117"
        (archive / name).mkdir(parents=True)
        write_ranglisten(archive / name / f"{name}.xlsx", [
            jump_row(f"{name} 01C", 1001, "AMMANN Simon", 115.5, source="2027JP0281RL1"),
            jump_row(f"{name} 01C", 900001, "DESCHWANDEN Gregor", 110, rank=2, order=2, source="2027JP0281RL1")])
        result = import_rows(self.connection, archive_rows(archive), str(archive))
        self.assertEqual((result.rows, result.rounds, result.competitions), (2, 1, 1))
        self.assertEqual(self.connection.execute("SELECT name FROM competition").fetchone()[0], name)

    def test_ranglisten(self):
        name = "2026-09-13 M FC Einsiedeln HS117"
        path = self.folder / "r.xlsx"
        write_ranglisten(path, [
            jump_row(f"{name} 01W", 1001, "AMMANN Simon", 115.5, source="2027JP0281RL1"),
            jump_row(f"{name} 01W", 900001, "DESCHWANDEN Gregor", 110, rank=2, order=2,
                     source="2027JP0281RL1"),
            jump_row(f"{name} 01W", 1001, "AMMANN Simon", 99),  # duplicate code
            jump_row(f"{name} 02W", 1001, "AMMANN Simon", 117),
        ])
        result = import_ranglisten(self.connection, path)
        self.assertEqual((result.rows, result.rounds, result.competitions, result.skipped), (3, 2, 1, 1))
        c = self.connection
        self.assertEqual(
            c.execute("SELECT name, date, season, gender, category, place, hill_id FROM competition").fetchone(),
            (name, "2026-09-13", 2027, "M", "FC", "Einsiedeln", "Einsiedeln HS117"))
        self.assertEqual(
            c.execute("SELECT round_no, round_type, codex FROM round ORDER BY round_no").fetchall(),
            [(1, "W", "2027JP0281"), (2, "W", "2027JP0281")])
        # substitute code replaced by SpringerID 'FIS 900001'
        self.assertEqual(
            sorted(r[0] for r in c.execute("SELECT fis_code FROM jump")), [1001, 1001, 1002])
        self.assertEqual(
            c.execute("SELECT distance, time, bib FROM jump JOIN round USING(round_id) "
                      "WHERE round_no = 2").fetchone(), (117, "14:05:10", "1"))

        # importing a round again replaces its jumps, other rounds stay
        write_ranglisten(path, [jump_row(f"{name} 02W", 1001, "AMMANN Simon", 120)])
        import_ranglisten(c, path)
        self.assertEqual(c.execute("SELECT COUNT(*) FROM jump").fetchone()[0], 3)
        self.assertEqual(
            c.execute("SELECT distance FROM jump JOIN round USING(round_id) WHERE round_no = 2").fetchone(),
            (120,))

    def test_row_without_fis_code_is_a_note(self):
        from sie.importer import MISSING_ROW
        name = "2026-09-13 M FC Einsiedeln HS117"
        path = self.folder / "r.xlsx"
        write_ranglisten(path, [
            jump_row(f"{name} 01W", 1001, "AMMANN Simon", 115.5, source="2027JP0281RL1"),
            jump_row(f"{name} 01W", None, "UNKNOWN Ann", 80, rank=2, order=2, source="2027JP0281RL1"),
        ])
        result = import_ranglisten(self.connection, path)
        self.assertEqual((result.rows, result.skipped), (1, 1))
        self.assertTrue(all(warning.endswith(MISSING_ROW) for warning in result.warnings))

    def test_lists_again_after_ranglisten(self):
        name = "2026-09-13 M FC Einsiedeln HS117"
        path = self.folder / "r.xlsx"
        write_ranglisten(path, [jump_row(f"{name} 01W", 1001, "AMMANN Simon", 115.5)])
        import_ranglisten(self.connection, path)
        import_listen(self.connection, self.folder / "SJ-Listen.xlsm")
        self.assertEqual(self.connection.execute("SELECT hill_id FROM competition").fetchone(),
                         ("Einsiedeln HS117",))

    def test_meta(self):
        set_meta(self.connection, "last_update", "2026-11-28T10:00:00")
        set_meta(self.connection, "last_update", "2026-11-29T10:00:00")
        self.assertEqual(get_meta(self.connection, "last_update"), "2026-11-29T10:00:00")


if __name__ == "__main__":
    unittest.main()
