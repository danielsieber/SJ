from pathlib import Path
import sys
import tempfile
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parent))
import archive_xlsx  # noqa: E402


class NameTests(unittest.TestCase):
    def test_workbook_is_named_after_the_hill_of_the_pdfs(self):
        folder = Path("2026-09-13 FCM Einsiedeln LH")
        values = [{"Place": "Einsiedeln (SUI)", "Hill Size": 117.0},
                  {"Place": "Einsiedeln (SUI)", "Hill Size": 117}]
        self.assertEqual(archive_xlsx.workbook_name(folder, values), "2026-09-13 M FC Einsiedeln HS117")

    def test_place_of_the_calendar_without_country_code(self):
        folder = Path("2023-06-27 FCW Zakopane NH")
        values = [{"Place": "ZAKOPANE JUMPING HILLS SKI JUMPING", "Hill Size": 105}]
        self.assertEqual(archive_xlsx.workbook_name(folder, values), "2023-06-27 W FC Zakopane HS105")
        self.assertEqual(archive_xlsx.calendar_place(Path("2026-08-06 ACW Pöhla_Erzgebirge SH")),
                         "Pöhla/Erzgebirge")

    def test_split_folder_of_a_folder_named_with_hill_size(self):
        folder = Path("2023-01-28 M CHI Harrachov HS44 HS72")  # split_hills of 'Harrachov HS44'
        self.assertEqual(archive_xlsx.calendar_place(folder), "Harrachov")
        values = [{"Place": None, "Hill Size": 72}]
        self.assertEqual(archive_xlsx.workbook_name(folder, values), "2023-01-28 M CHI Harrachov HS72")
        self.assertEqual(archive_xlsx.calendar_place(Path("2015-08-14 W GP Courchevel NH HS132")),
                         "Courchevel")

    def test_date_is_the_last_day_with_results(self):
        # Engelberg 2026: the first workbook had the Sunday of the calendar, the second one the Friday
        from datetime import date
        values = [{"Place": "Engelberg (SUI)", "Hill Size": 140, "Datum": date(2026, 12, 18)}]
        name = "2026-12-18 W WC Engelberg HS140"
        self.assertEqual(archive_xlsx.workbook_name(Path("2026-12-20 W WC Engelberg LH"), values), name)
        self.assertEqual(archive_xlsx.workbook_name(Path("2026-12-20 W WC Engelberg HS140"), values), name)
        self.assertEqual(archive_xlsx.workbook_name(Path(name), values), name)
        values.append({"Place": "Engelberg (SUI)", "Hill Size": 140, "Datum": date(2026, 12, 19)})
        self.assertEqual(archive_xlsx.workbook_name(Path(name), values), "2026-12-19 W WC Engelberg HS140")

    def test_folder_name_without_hill(self):
        folder = Path("2024-01-06 WCM FIS Four Hills Tournament")
        self.assertEqual(archive_xlsx.workbook_name(folder, []), "2024-01-06 M WC FIS Four Hills Tournament")


class ListsChangedTests(unittest.TestCase):
    def test_database_counts_by_the_time_of_the_last_list_change(self):
        # lists kept in the SIE database: its file time changes with every
        # import, the workbooks are only written again after a list change
        import os
        import sqlite3
        from datetime import datetime
        with tempfile.TemporaryDirectory() as directory:
            database = Path(directory) / "sie.db"
            connection = sqlite3.connect(database)
            connection.execute("CREATE TABLE meta(key TEXT PRIMARY KEY, value TEXT)")
            connection.commit()
            self.assertEqual(archive_xlsx.lists_changed(database), 0.0)
            connection.execute("INSERT INTO meta VALUES ('lists_changed', '2026-12-01T10:00:00')")
            connection.commit()
            connection.close()
            self.assertEqual(archive_xlsx.lists_changed(database), datetime(2026, 12, 1, 10).timestamp())
            workbook, pdf = Path(directory) / "a.xlsx", Path(directory) / "2027JP0016RL.pdf"
            for path in (pdf, workbook):
                path.write_bytes(b"x")
            os.utime(pdf, (datetime(2026, 12, 2).timestamp(),) * 2)
            os.utime(workbook, (datetime(2026, 12, 3).timestamp(),) * 2)
            os.utime(database, (datetime(2026, 12, 4).timestamp(),) * 2)   # an import today
            self.assertTrue(archive_xlsx._up_to_date(workbook, [pdf], database))
            xlsm = Path(directory) / "SJ-Listen.xlsm"
            xlsm.write_bytes(b"x")   # the workbook file: its time counts
            self.assertFalse(archive_xlsx._up_to_date(workbook, [pdf], xlsm))


class FailedFoldersTests(unittest.TestCase):
    def test_only_the_last_attempt_counts(self):
        with tempfile.TemporaryDirectory() as directory:
            output = Path(directory)
            archive_xlsx._log_row(output, ("t1", 2027, "A", "", "Fehler", 0, 0, 0, "offen"))
            archive_xlsx._log_row(output, ("t1", 2027, "B", "", "Fehler", 0, 0, 0, "offen"))
            archive_xlsx._log_row(output, ("t2", 2027, "B", "b.xlsx", "neu", 0, 0, 0, ""))
            archive_xlsx._log_row(output, ("t2", 2027, "C", "", "keine Resultate", 0, 0, 0, ""))
            self.assertEqual(archive_xlsx.failed_folders(output), {"A"})


class FolderTests(unittest.TestCase):
    def test_seasons_from_the_download_log_and_folder_without_results(self):
        with tempfile.TemporaryDirectory() as directory:
            archive = Path(directory)
            (archive / "archiv_log.csv").write_text(
                "Zeit;Saison;Ordner;Codex;PDFs neu;PDFs gesamt;Meldung\n"
                "2026-11-18 12:00:00;2024;2024-01-06 WCM FIS Four Hills Tournament;3093;1;1;\n",
                encoding="utf-8-sig",
            )
            folder = archive / "2024-01-06 WCM FIS Four Hills Tournament"
            folder.mkdir()
            (folder / "2024JP30934H.pdf").write_bytes(b"%PDF")
            self.assertEqual(archive_xlsx.folder_seasons(archive),
                             {"2024-01-06 WCM FIS Four Hills Tournament": 2024, "2024-01-06 M WC FIS Four Hills Tournament": 2024})
            results = archive_xlsx.build_archive(archive, [2024], listen_file=None, log=lambda m: None)
            self.assertEqual([(r.folder.name, r.status) for r in results],
                             [(folder.name, "keine Resultate")])
            self.assertIn("keine Resultate", (archive / "xlsx_log.csv").read_text(encoding="utf-8-sig"))


    def test_only_folders_in_the_date_window(self):
        # SJweb Update week: only the event folders of the last and next days
        with tempfile.TemporaryDirectory() as directory:
            archive = Path(directory)
            for name in ("2026-12-05 M WC Wisla HS134", "2026-12-09 M COC Lahti HS100", "2026-12-14 M WC Engelberg HS140"):
                (archive / name).mkdir()
                (archive / name / "2027JP0001NCS.pdf").write_bytes(b"%PDF")
            results = archive_xlsx.build_archive(archive, None, listen_file=None, log=lambda m: None,
                                                 window=("2026-12-08", "2026-12-14"))
            self.assertEqual([r.folder.name for r in results],
                             ["2026-12-09 M COC Lahti HS100", "2026-12-14 M WC Engelberg HS140"])

if __name__ == "__main__":
    unittest.main()
