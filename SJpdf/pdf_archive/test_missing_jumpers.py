import tempfile
import unittest
from datetime import datetime
from pathlib import Path

from openpyxl import load_workbook

from missing_jumpers import add_rows, ascii_name, assign_codes, write_workbook
from pdf_to_xlsx.pdf2xlsx_Listen import Jumper, SjListen


def row(name, nsa, code=None, jumper_id=None, dob=None):
    return {"Name": name, "NSA": nsa, "FIS_Code": code, "JumperID": jumper_id,
            "Date of Birth": dob, "Club": "SC Test"}


class MissingJumpersTests(unittest.TestCase):
    def test_substitute_codes_and_list(self):
        listen = SjListen(jumpers=[Jumper("GER OSTLER LUIS", "OSTLER Luis", "GER", None),
                                   Jumper("GER GEIGER KARL", "GEIGER Karl", "GER", 5734),
                                   Jumper("GER OLD ONE", "OLD One", "GER", 900003)])
        people = {}
        add_rows(people, "2025-01-11 CHIM Oberstdorf HS60", [
            row("HÄFNER Max", "GER", dob=datetime(2012, 5, 1)),
            row("OSTLER Luis", "GER", jumper_id="GER OSTLER LUIS"),
            row("GEIGER Karl", "GER", code=5734),  # has a FIS code: not listed
        ])
        add_rows(people, "2024-12-01 CHIA Ruhpolding HS60", [row("Häfner Max", "GER")])
        coded = assign_codes(people, listen)
        # after the highest substitute code of the list, in order of the first competition
        self.assertEqual([(code, person.name) for code, person in coded],
                         [(900004, "HÄFNER Max"), (900005, "OSTLER Luis")])
        self.assertEqual(ascii_name("HÄFNER Max"), "HAEFNER Max")
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "out.xlsx"
            self.assertEqual(write_workbook(coded, listen, path), (1, 1))
            workbook = load_workbook(path)
            self.assertEqual(workbook.sheetnames, ["Übersicht", "Fehlende_JumperID", "FIS_Code ergänzen"])
            missing = list(workbook["Fehlende_JumperID"].iter_rows(min_row=2, max_col=8, values_only=True))
            self.assertEqual(missing[0][:5], ("GER HAEFNE MAX", "GER HAEFNE MAX", "HÄFNER Max", "GER", "M"))
            self.assertEqual(missing[0][6:], (900004, 2012))
            listed = list(workbook["FIS_Code ergänzen"].iter_rows(min_row=2, max_col=7, values_only=True))
            self.assertEqual((listed[0][1], listed[0][6]), ("GER OSTLER LUIS", 900005))


if __name__ == "__main__":
    unittest.main()
