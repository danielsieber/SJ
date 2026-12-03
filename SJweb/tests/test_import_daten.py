import tempfile
import unittest
from pathlib import Path

from openpyxl import Workbook

from sie import api, db
from sie.import_daten import daten_values, import_pdf_hill


def workbook(path: Path) -> Path:
    """A workbook with the sheet Daten as pdf2xlsx writes it (shortened)."""
    book = Workbook()
    sheet = book.active
    sheet.title = "Daten"
    for row in (("pdf", "2027JP0281RL1", "2027JP0281RL"), ("Titel", "FIS CUP MEN", "FIS CUP MEN"),
                ("Hill Size", 117, 117), ("HS 95%", 111, 111), ("K-Punkt", 105, 105),
                ("Meter Value", 1.8, 1.8), ("Gate Factor", 6.32, 6.32), ("HWC", 7.29, 7.29),
                ("TWC", 10.94, "10,94"), ("Pts / Gate DGW", 4.4, 4.4)):
        sheet.append(row)
    book.save(path)
    return path


class ImportDatenTests(unittest.TestCase):
    def test_values_per_pdf(self):
        with tempfile.TemporaryDirectory() as directory:
            values = daten_values(workbook(Path(directory) / "event.xlsx"))
        self.assertEqual(list(values), ["2027JP0281RL1", "2027JP0281RL"])
        self.assertEqual(values["2027JP0281RL"], {"hs": 117, "hs95": 111, "k": 105, "meter_value": 1.8,
                                                  "gate_factor": 6.32, "headwind": 7.29, "tailwind": 10.94})

    def test_competition_gets_the_values_of_its_pdfs(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "sie.db"
            connection = db.connect(path)
            connection.execute("INSERT INTO competition(comp_id, name, date) VALUES (1, 'Einsiedeln', '2026-09-13')")
            connection.execute("INSERT INTO round(round_id, comp_id, jump_id, round_no, source_rl) "
                               "VALUES (1, 1, 'Einsiedeln 01W', 1, '2027JP0281RL1')")
            connection.commit()
            self.assertEqual(import_pdf_hill(connection, [workbook(Path(directory) / "event.xlsx")]), 2)
            connection.close()
            readonly = api.open_readonly(path)
            self.assertEqual(api.pdf_hill(readonly, 1)["tailwind"], 10.94)
            self.assertIsNone(api.pdf_hill(readonly, 2))
            readonly.close()


if __name__ == "__main__":
    unittest.main()
