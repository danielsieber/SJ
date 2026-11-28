import tempfile
import unittest
from pathlib import Path

from openpyxl import Workbook

from pdf_to_xlsx.pdf2xlsx import _add_fis_codes, duplicate_jumps
from pdf_to_xlsx.pdf2xlsx_FisAthletes import (
    fis_code, read_fis_athletes, results_url, write_fis_athletes, write_fis_athletes_sheet,
)
from pdf_to_xlsx.pdf2xlsx_Listen import Jumper, SjListen


def athlete(bib, code, name, nsa):
    return {"raceid": "4598", "bib": bib, "fis_code": code, "name": name, "nsa": nsa, "birth_year": "1998"}


ATHLETES = {
    "2017JP3759": [athlete("31", "6595", "TIKHONOVA Sofia", "RUS"),
                   athlete("1", "5010", "VOGT Carina", "GER"),
                   athlete("2", "7183", "EDER Lisa", "AUT"),
                   athlete("3", "4130", "IRASCHKO-STOLZ Daniela", "AUT")],
    "2017JP3757": [athlete("18", "4321", "DESCHWANDEN Gregor", "SUI")],
}


class FisCodeTests(unittest.TestCase):
    def test_bib_of_the_same_competition_with_another_spelling(self):
        self.assertEqual(fis_code(ATHLETES, "2017JP3759RL", 31, "TIKHONOVA Sofya"), "6595")
        self.assertEqual(fis_code(ATHLETES, "2017JP3759RL1", "*31", "TIKHONOVA Sofya"), "6595")

    def test_name_change_with_the_same_bib(self):
        self.assertEqual(fis_code(ATHLETES, "2017JP3759RL", 2, "FETTNER Lisa"), "7183")

    def test_training_bib_of_another_athlete_with_the_same_surname(self):
        athletes = {"2016JP3774": [athlete("10", "6898", "MALSINER Lara", "ITA"),
                                   athlete("25", "6899", "MALSINER Manuela", "ITA")]}
        self.assertEqual(fis_code(athletes, "2016JP3774RLT", 10, "MALSINER Manuela"), "6899")
        self.assertEqual(fis_code(athletes, "2016JP3774RLT", 25, "MALSINER Lara"), "6898")

    def test_double_surname_at_fis(self):
        self.assertEqual(fis_code(ATHLETES, "2017JP3759RL", "13-1", "IRASCHKO Daniela"), "4130")
        self.assertIsNone(fis_code(ATHLETES, "2017JP3759RL", "13-1", "IRASCHKO Anna"))

    def test_new_bib_of_the_second_day_found_by_name(self):
        # Ski flying world championship: bib 1 on the second day, 18 at FIS
        self.assertEqual(fis_code(ATHLETES, "2017JP3757RL", 1, "DESCHWANDEN Gregor"), "4321")

    def test_other_athlete_with_the_bib_is_not_taken(self):
        self.assertIsNone(fis_code(ATHLETES, "2017JP3759RL", 1, "MUSTER Anna"))
        # qualification with its own codex: found by name in the folder
        self.assertEqual(fis_code(ATHLETES, "2017JP3843RLQ", 7, "Vogt Carina"), "5010")

    def test_csv_round_trip(self):
        with tempfile.TemporaryDirectory() as folder:
            write_fis_athletes(Path(folder), ATHLETES)
            self.assertEqual(read_fis_athletes([Path(folder)])["2017JP3759"][0]["name"], "TIKHONOVA Sofia")
            self.assertEqual([path.name for path in Path(folder).iterdir()], ["fis_athletes.csv"])

    def test_sheet_and_results_link_of_the_competition(self):
        workbook = Workbook()
        workbook.active.title = "Daten"
        workbook.create_sheet("Ranglisten")
        write_fis_athletes_sheet(workbook, ATHLETES, {"2017JP3757", "2017JP9999"}, 1)
        self.assertEqual(workbook.sheetnames, ["Daten", "FIS-Athleten", "Ranglisten"])
        sheet = workbook["FIS-Athleten"]
        self.assertEqual(next(sheet.iter_rows(min_row=2, values_only=True)),
                         ("2017JP3757", 4598, "18", 4321, "DESCHWANDEN Gregor", "SUI", 1998))
        self.assertEqual(sheet["B2"].hyperlink.target,
                         "https://www.fis-ski.com/DB/general/results.html?sectorcode=JP&raceid=4598")
        self.assertEqual(results_url(ATHLETES, "2017JP3757RL1"), (4598, sheet["B2"].hyperlink.target))
        self.assertIsNone(results_url(ATHLETES, "2017JP9999RL"))
        write_fis_athletes_sheet(workbook, ATHLETES, {"2017JP9999"}, 1)  # no athletes: no sheet
        self.assertEqual(workbook.sheetnames, ["Daten", "FIS-Athleten", "Ranglisten"])


class FisCodeOfRowsTests(unittest.TestCase):
    def test_fis_code_of_the_results_page_for_every_spelling_and_nation(self):
        listen = SjListen(jumpers=[Jumper(6595, "TIKHONOVA Sofia", "RUS")])
        rows = [{"PDF": "2017JP3759RL", "Bib": 31, "Name": "TIKHONOVA Sofya", "NSA": "RSF"},
                {"PDF": "2017JP3759RL", "Bib": 1, "Name": "VOGT Carina", "NSA": "GER"},
                {"PDF": "2017JP3759RL", "Bib": 40, "Name": "MUSTER Anna", "NSA": "SUI"}]
        notes = []
        _add_fis_codes(rows, listen, notes, ATHLETES)
        self.assertEqual([row["FIS_Code"] for row in rows], [6595, 5010, None])
        self.assertTrue(all("JumperID" not in row for row in rows))
        messages = [note.message for note in notes]
        self.assertIn("Ranglisten: FIS-Code 5010 fehlt im Sheet FIS_Code: VOGT Carina (GER).", messages)
        self.assertIn("Ranglisten: kein FIS-Code (Name nicht im Sheet FIS_Code): MUSTER Anna (SUI).", messages)

    def test_training_jumper_not_on_the_results_page_gets_the_code_of_the_list(self):
        # GEIGER Karl jumped the training only: not on the FIS results page
        listen = SjListen(jumpers=[Jumper(5734, "GEIGER Karl", "GER")])
        rows = [{"PDF": "2017JP3759RLT", "Bib": 62, "Name": "GEIGER Karl", "NSA": "GER"}]
        _add_fis_codes(rows, listen, [], ATHLETES)
        self.assertEqual(rows[0]["FIS_Code"], 5734)

    def test_name_change_keeps_the_fis_code(self):
        # listed with the new name; the PDF has the bib of the FIS results page
        listen = SjListen(jumpers=[Jumper(7183, "FETTNER Lisa", "AUT")])
        rows = [{"PDF": "2017JP3759RL", "Bib": 2, "Name": "EDER Lisa", "NSA": "AUT"}]
        notes = []
        _add_fis_codes(rows, listen, notes, ATHLETES)
        self.assertEqual(rows[0]["FIS_Code"], 7183)
        self.assertEqual([note.kind for note in notes], ["Info"])

    def test_training_with_other_bib_gets_the_code_of_the_same_name(self):
        rows = [{"PDF": "2017JP3759RL", "Bib": 31, "Name": "TIKHONOVA Sofya", "NSA": "RUS"},
                {"PDF": "2017JP3759RLT", "Bib": 7, "Name": "TIKHONOVA Sofya", "NSA": "RUS"},
                {"PDF": "2017JP3759RLT", "Bib": 8, "Name": "TIKHONOVA Sofya", "NSA": "KAZ"}]
        _add_fis_codes(rows, None, [], ATHLETES)
        self.assertEqual([row["FIS_Code"] for row in rows], [6595, 6595, None])

    def test_training_jumper_without_competition_keeps_no_foreign_code(self):
        # HUBER Daniel trained with bib 57, which is TSCHOFENIG Daniel's in the competition
        athletes = {"2022JP3998": [athlete("57", "5945", "TSCHOFENIG Daniel", "AUT")]}
        rows = [{"PDF": "2022JP3998RLT1", "Bib": 45, "Name": "TSCHOFENIG Daniel", "NSA": "AUT"},
                {"PDF": "2022JP3998RLT1", "Bib": 57, "Name": "HUBER Daniel", "NSA": "AUT"}]
        _add_fis_codes(rows, None, [], athletes)
        self.assertEqual([row["FIS_Code"] for row in rows], [5945, None])

    def test_fis_code_once_per_jump_id(self):
        rows = [{"JumpID": "X 01T", "FIS_Code": 6595, "Name": "A"},
                {"JumpID": "X 01T", "FIS_Code": 6595, "Name": "B"},
                {"JumpID": "X 02T", "FIS_Code": 6595, "Name": "A"},
                {"JumpID": "X 01T", "FIS_Code": None, "Name": "C"},
                {"JumpID": "X 01T", "FIS_Code": None, "Name": "D"}]
        self.assertEqual([(jump_id, code, [row["Name"] for row in group])
                          for jump_id, code, group in duplicate_jumps(rows)], [("X 01T", 6595, ["A", "B"])])


if __name__ == "__main__":
    unittest.main()
