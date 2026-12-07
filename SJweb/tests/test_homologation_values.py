import json
import tempfile
import unittest
from pathlib import Path

from openpyxl import Workbook

from sie import db, homologation


def values_workbook(path: Path, rows: list[tuple]) -> None:
    """As «Homologation fehlende Werte.xlsx»: header, units, profile keys, then the rows."""
    book = Workbook()
    sheet = book.active
    sheet.append(("Hom. Nr.", "Ort", "e₁", "α", "a", "zU"))
    sheet.append((None, None, "m", "°", "m", "m"))
    sheet.append((None, None, "e1", "alpha", "a", "zu"))
    for row in rows:
        sheet.append(row)
    book.save(path)


class HomologationValueTests(unittest.TestCase):
    def setUp(self):
        self.directory = tempfile.TemporaryDirectory()
        self.root = Path(self.directory.name)
        self.connection = db.connect(self.root / "sie.db")
        with self.connection:
            self.connection.executemany(
                "INSERT INTO homologation(certificate, hom_no, place, profile) VALUES (?, ?, ?, ?)",
                [(1, "299/SUI", "Einsiedeln", json.dumps({"e1": 93.3, "a": 98.0})),
                 (2, "FLY3/SLO", "Planica", None)])
        values_workbook(self.root / "werte.xlsx", [
            ("299/SUI", "Einsiedeln", 93.3, 10.5, 95, None),   # e1 same, alpha new, a different
            ("FLY3/SLO", "Planica", 124.7, 11.5, 128, 135),   # a scan: all new
            ("999/XXX", "nowhere", 1, 2, 3, 4)])

    def tearDown(self):
        self.connection.close()
        self.directory.cleanup()

    def profile(self, certificate):
        return json.loads(self.connection.execute("SELECT profile FROM homologation WHERE certificate = ?",
                                                  (certificate,)).fetchone()[0] or "{}")

    def test_fills_only_what_the_certificate_lacks(self):
        result = homologation.import_values(self.connection, self.root / "werte.xlsx", log=lambda line: None)
        self.assertEqual((result["new"], result["same"], result["unknown"]), (5, 1, ["999/XXX"]))
        self.assertEqual(result["conflicts"], [("299/SUI", "a", 98.0, 95.0)])
        self.assertEqual(self.profile(1), {"e1": 93.3, "a": 98.0, "alpha": 10.5})
        self.assertEqual(self.profile(2), {"e1": 124.7, "alpha": 11.5, "a": 128.0, "zu": 135.0})

    def test_kept_over_a_new_homologation_table(self):
        homologation.import_values(self.connection, self.root / "werte.xlsx", log=lambda line: None)
        with self.connection:   # «Update homologations» replaces the table
            self.connection.execute("DELETE FROM homologation")
            self.connection.execute("INSERT INTO homologation(certificate, hom_no, profile) VALUES "
                                    "(3, 'FLY3/SLO', ?)", (json.dumps({"e1": 124.0}),))
        self.assertEqual(homologation.apply_values(self.connection), 3)
        self.assertEqual(self.profile(3), {"e1": 124.0, "alpha": 11.5, "a": 128.0, "zu": 135.0})   # the PDF wins

    def test_override(self):
        homologation.import_values(self.connection, self.root / "werte.xlsx", override=True, log=lambda line: None)
        self.assertEqual(self.profile(1)["a"], 95.0)


if __name__ == "__main__":
    unittest.main()
