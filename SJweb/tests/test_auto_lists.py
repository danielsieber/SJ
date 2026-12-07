import json
import tempfile
import unittest
from datetime import date, datetime
from pathlib import Path

from openpyxl import Workbook

from sie import auto_lists, db, lists, update
from sie.db import set_meta

COMP = "2026-12-06 M FC Kandersteg HS106"


def workbook(folder: Path, rows: list[tuple]) -> None:
    book = Workbook()
    sheet = book.active
    sheet.title = "Ranglisten"
    sheet.append(("Rank", "Name", "NSA", "Club", "Date of Birth", "FIS_Code", "Ski Brand"))
    for row in rows:
        sheet.append(row)
    folder.mkdir(parents=True, exist_ok=True)
    book.save(folder / f"{folder.name}.xlsx")


class AutoListTests(unittest.TestCase):
    def setUp(self):
        self.directory = tempfile.TemporaryDirectory()
        root = Path(self.directory.name)
        self.archive = root / "archive"
        self.connection = db.connect(root / "sie.db")
        c = self.connection
        with c:
            set_meta(c, "lists_master", "db")
            c.execute("INSERT INTO jumper(fis_code, nsa, surname) VALUES (8072, 'SUI', 'SIEBER')")
            c.execute("INSERT INTO competition(comp_id, name, date, gender, place, hill_label) "
                      f"VALUES (1, '{COMP}', '2026-12-06', 'M', 'Kandersteg', 'HS106')")
            c.execute("INSERT INTO round(round_id, comp_id, jump_id, round_no, source_rl) "
                      "VALUES (1, 1, 'k 01C', 1, '2027JP0361RL')")
            c.execute("INSERT INTO pdf_hill(source, hs, hs95, k, meter_value, gate_factor, headwind, tailwind) "
                      "VALUES ('2027JP0361RL', 106, 100.5, 95, 2.0, 7.0, 8.0, 12.0)")
            c.executemany("INSERT INTO jump(round_id, fis_code, name_pdf, nsa) VALUES (1, ?, ?, ?)",
                          [(8072, "SIEBER Marius", "SUI"), (219945, "SVIATLOU Pavel", "AIN"),
                           (220670, "KALINKIN Nikita", "KAZ")])
        workbook(self.archive / COMP, [
            (1, "SVIATLOU Pavel", "AIN", None, datetime(2009, 5, 15), 219945, None),
            (2, "KALINKIN Nikita", "KAZ", "Almaty SC", None, 220670, "Fischer")])
        (self.archive / COMP / "fis_athletes.csv").write_text(
            "﻿codex,raceid,bib,fis_code,name,nsa,birth_year\n2027JP0361,7901,30,220670,KALINKIN Nikita,KAZ,2007\n",
            encoding="utf-8")

    def tearDown(self):
        self.connection.close()
        self.directory.cleanup()

    def jumper(self, code):
        return lists.jumper_list_one(self.connection, code)[0]

    def todo(self):
        return {(t["list"], t["key"]): t for t in auto_lists.todo_list(self.connection)}

    def test_new_jumpers_and_hill_go_into_the_lists(self):
        result = auto_lists.run(self.connection, self.archive, log=lambda line: None)
        self.assertEqual([j["fis_code"] for j in result["jumpers"]], [219945, 220670])
        pavel, nikita = self.jumper(219945), self.jumper(220670)
        self.assertEqual((pavel["surname"], pavel["firstname"], pavel["nsa"], pavel["gender"], pavel["dob"]),
                         ("SVIATLOU", "Pavel", "AIN", "M", "2009-05-15"))
        self.assertEqual((nikita["club"], nikita["skis"], nikita["birth_year"], nikita["dob"]),
                         ("Almaty SC", "Fischer", 2007, None))
        [hill] = result["hills"]
        self.assertEqual((hill["hill_id"], hill["k"], hill["pts_per_m"], hill["headwind"]),
                         ("Kandersteg HS106", 95, 2.0, 8.0))
        self.assertEqual(self.connection.execute("SELECT hill_id FROM competition").fetchone()[0], "Kandersteg HS106")
        todo = self.todo()
        self.assertEqual(todo[("jumper", "219945")]["fields"], ["club", "skis", "own NSA"])
        self.assertIn("AIN", todo[("jumper", "219945")]["note"])
        self.assertNotIn(("jumper", "220670"), todo)   # birth year, club, skis: nothing missing, no item
        self.assertEqual(todo[("hill", "Kandersteg HS106")]["fields"], ["Pts / Gate DGW", "UTC summer", "UTC winter"])
        self.assertEqual(result["todo"], 2)
        log = self.connection.execute("SELECT DISTINCT user FROM change_log").fetchall()
        self.assertEqual(log, [("update",)])

    def test_filled_fields_leave_the_todo_list(self):
        auto_lists.run(self.connection, self.archive, log=lambda line: None)
        pavel = self.jumper(219945)
        lists.save_jumper(self.connection, {**pavel, "nsa": "BLR", "club": "Minsk"}, "daniel", new=False)
        self.assertEqual(self.todo()[("jumper", "219945")]["fields"], ["skis"])
        lists.save_jumper(self.connection, {**self.jumper(219945), "skis": "Slatnar"}, "daniel", new=False)
        self.assertTrue(self.todo()[("jumper", "219945")]["done"])

    def test_dismiss(self):
        auto_lists.run(self.connection, self.archive, log=lambda line: None)
        item = self.todo()[("hill", "Kandersteg HS106")]
        auto_lists.dismiss(self.connection, item["id"], "daniel")
        self.assertTrue(self.todo()[("hill", "Kandersteg HS106")]["done"])
        with self.assertRaises(lists.ListError):
            auto_lists.dismiss(self.connection, item["id"], "daniel")

    def test_nothing_when_the_lists_are_in_the_workbook(self):
        with self.connection:
            set_meta(self.connection, "lists_master", "xlsm")
        result = auto_lists.run(self.connection, self.archive, log=lambda line: None)
        self.assertTrue(result["skipped"])
        self.assertIsNone(self.connection.execute("SELECT 1 FROM jumper WHERE fis_code = 219945").fetchone())

    def test_hill_values_from_the_certificate_and_utc_of_the_nation(self):
        with self.connection:
            self.connection.execute("UPDATE pdf_hill SET gate_factor = NULL, headwind = NULL, tailwind = NULL")
            self.connection.execute(
                "INSERT INTO homologation(certificate, hom_no, place, nation, name, mat, hs, k, gate_pts, "
                "head_pts, tail_pts, issued) VALUES (1, '320/SUI', 'Kandersteg', 'SUI', 'Lötschberg', 0, 106, 95, "
                "7.0, 8.0, 12.0, '2024-06-01')")
        auto_lists.run(self.connection, self.archive, log=lambda line: None)
        hill = dict(zip(
            ("gate_factor", "headwind", "tailwind", "utc_summer", "utc_winter"),
            self.connection.execute("SELECT gate_factor, headwind, tailwind, utc_summer, utc_winter FROM hill "
                                    "WHERE hill_id = 'Kandersteg HS106'").fetchone()))
        self.assertEqual(hill, {"gate_factor": 7.0, "headwind": 8.0, "tailwind": 12.0, "utc_summer": 2, "utc_winter": 1})
        self.assertEqual(self.connection.execute("SELECT hill_id FROM homologation").fetchone()[0], "Kandersteg HS106")
        item = self.todo()[("hill", "Kandersteg HS106")]
        self.assertEqual((item["fields"], item["note"]), (["Pts / Gate DGW"], None))

    def test_meter_value_and_utc(self):
        self.assertEqual([auto_lists.meter_value(k) for k in (200, 120, 95, 67, 22)], [1.2, 1.8, 2.0, 2.4, None])
        self.assertEqual(auto_lists.utc_of_nation(self.connection, "KAZ"), (5, 5))
        self.assertIsNone(auto_lists.utc_of_nation(self.connection, "USA"))

    def test_split_name(self):
        self.assertEqual(auto_lists.split_name("VON GRUENIGEN Remo"), ("VON GRUENIGEN", "Remo"))
        self.assertEqual(auto_lists.split_name("SVIATLOU Uladzislau"), ("SVIATLOU", "Uladzislau"))


class NightlyTests(unittest.TestCase):
    def test_friday_is_the_season(self):
        self.assertEqual(update.nightly_kind(date(2026, 12, 11)), "season")   # Friday
        self.assertEqual(update.nightly_kind(date(2026, 12, 7)), "short")     # Monday

    def test_one_update_at_a_time(self):
        with tempfile.TemporaryDirectory() as name:
            path = Path(name) / "sie.db"
            first, second = update.RunLock(path), update.RunLock(path)
            self.assertTrue(first.acquire())
            self.assertFalse(second.acquire())
            first.release()
            self.assertTrue(second.acquire())
            second.release()


if __name__ == "__main__":
    unittest.main()
