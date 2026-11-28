import tempfile
import unittest
from datetime import datetime
from pathlib import Path

from openpyxl import load_workbook

from missing_jumpers import add_rows, assign_codes, merge_without_nsa, split_name, write_workbook
from pdf_to_xlsx.pdf2xlsx_Listen import Jumper, SjListen


def row(name, nsa, code=None, dob=None):
    return {"Name": name, "NSA": nsa, "FIS_Code": code, "Date of Birth": dob, "Club": "SC Test"}


class MissingJumpersTests(unittest.TestCase):
    def test_substitute_codes_and_list(self):
        listen = SjListen(jumpers=[Jumper(5734, "GEIGER Karl", "GER"),
                                   Jumper(900003, "OLD One", "GER")])
        people = {}
        add_rows(people, "2025-01-11 CHIM Oberstdorf HS60", [
            row("HÄFNER Max", "GER", dob=datetime(2012, 5, 1)),
            row("GEIGER Karl", "GER", code=5734),  # in the sheet: not listed
            row("NEU Nora", "AUT", code=8888),  # FIS code not in the sheet
        ], listen)
        add_rows(people, "2024-12-01 CHIW Ruhpolding HS60", [row("Häfner Max", "GER")], listen)
        coded = assign_codes(people, listen)
        # FIS codes first, then substitute codes after the highest of the sheet
        self.assertEqual([(code, person.name) for code, person in coded],
                         [(8888, "NEU Nora"), (900004, "HÄFNER Max")])
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "out.xlsx"
            self.assertEqual(write_workbook(coded, path), 2)
            workbook = load_workbook(path)
            self.assertEqual(workbook.sheetnames, ["Übersicht", "FIS_Code ergänzen"])
            rows = list(workbook["FIS_Code ergänzen"].iter_rows(min_row=2, max_col=8, values_only=True))
            self.assertEqual(rows[0][:5], (8888, "AUT", "NEU", "Nora", "M"))
            # two genders (girls' and boys' competition): unknown
            self.assertEqual(rows[1][:5], (900004, "GER", "HÄFNER", "Max", None))
            self.assertEqual(rows[1][6], 2012)

    def test_split_name(self):
        self.assertEqual(split_name("DEL BIANCO Lucrezia"), ("DEL BIANCO", "Lucrezia"))
        self.assertEqual(split_name("OREL NEJC"), ("OREL", "Nejc"))
        self.assertEqual(split_name("ohne IMHOF Mauro"), ("IMHOF", "Mauro"))


class MergeWithoutNsaTests(unittest.TestCase):
    def test_jumper_without_nsa_joins_the_one_with_nsa(self):
        listen = SjListen(jumpers=[])
        people = {}
        add_rows(people, "2025-08-13 ACM Poehla HS66", [{"Name": "ALBRECHT Magnus", "NSA": None, "FIS_Code": None}], listen)
        add_rows(people, "2025-08-14 ACM Klingenthal HS66", [{"Name": "ALBRECHT Magnus", "NSA": "GER", "FIS_Code": None, "Club": "WSV Isny"}], listen)
        merge_without_nsa(people)
        self.assertEqual(len(people), 1)
        person = next(iter(people.values()))
        self.assertEqual((person.nsa, person.jumps, person.club), ("GER", 2, "WSV Isny"))


if __name__ == "__main__":
    unittest.main()
