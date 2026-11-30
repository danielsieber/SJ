import tempfile
import unittest
from pathlib import Path

import sj_paths
from sj_paths import ENV_VARIABLE, SYNCED_RELATIVE_PATH, find_data_directory, lists_in_database, sie_database


class FindDataDirectoryTests(unittest.TestCase):
    def setUp(self):
        self._temporary = tempfile.TemporaryDirectory()
        root = Path(self._temporary.name)
        self.drive_root = root / "drive"
        self.home = root / "home"
        self.project = root / "checkout" / "SJpdf"
        self.drive_root.mkdir()
        self.home.mkdir()
        self.project.mkdir(parents=True)

    def tearDown(self):
        self._temporary.cleanup()

    def find(self, environ=None):
        return find_data_directory(
            self.project, self.home, self.drive_root, environ or {}
        )

    def test_desktop_folder_on_drive_root_wins(self):
        desktop = self.drive_root / SYNCED_RELATIVE_PATH
        desktop.mkdir(parents=True)
        (self.home / SYNCED_RELATIVE_PATH).mkdir(parents=True)
        self.assertEqual(self.find(), desktop)

    def test_laptop_folder_in_home_directory(self):
        laptop = self.home / SYNCED_RELATIVE_PATH
        laptop.mkdir(parents=True)
        self.assertEqual(self.find(), laptop)

    def test_falls_back_to_checkout_data(self):
        self.assertEqual(self.find(), self.project / "data")

    def test_environment_variable_overrides_everything(self):
        (self.drive_root / SYNCED_RELATIVE_PATH).mkdir(parents=True)
        custom = self.home / "custom"
        self.assertEqual(self.find({ENV_VARIABLE: str(custom)}), custom)


if __name__ == "__main__":
    unittest.main()


class SieDatabaseTests(unittest.TestCase):
    def test_database_from_environment(self):
        self.assertEqual(sie_database({"SIE_DB": "D:/x/sie.db"}), Path("D:/x/sie.db"))

    def test_lists_in_database_only_with_meta_db(self):
        import sqlite3
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "sie.db"
            self.assertFalse(lists_in_database(path))           # no database
            connection = sqlite3.connect(path)
            connection.execute("CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT)")
            connection.commit()
            self.assertFalse(lists_in_database(path))           # lists still from SJ-Listen.xlsm
            connection.execute("INSERT INTO meta VALUES ('lists_master', 'db')")
            connection.commit()
            connection.close()
            self.assertTrue(lists_in_database(path))


class PdfArchiveTests(unittest.TestCase):
    def test_environment_wins(self):
        self.assertEqual(sj_paths.pdf_archive({"SIE_PDF_ARCHIVE": "/mnt/storage/sie/pdf-archive"}),
                         Path("/mnt/storage/sie/pdf-archive"))

    def test_default(self):
        self.assertEqual(sj_paths.pdf_archive({}), Path(r"C:\downloaded_FIS_pdf"))
