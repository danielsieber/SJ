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
                ("TWC", 10.94, "10,94"), ("Pts / Gate DGW", 4.4, 4.4),
                ("DG 1", "1st Round", "1st Round"), ("Start Time 1", "16:00", "16:00"), ("End Time 1", "16:48", "16:48"),
                ("Wheater 1", "sunny", "sunny"), ("Temp Air 1", 21, 21),
                ("DG 2", None, "Second Round"), ("Start Time 2", None, "17:05"), ("End Time 2", None, "17:30"),
                ("Wheater 2", None, "cloudy"), ("Temp Air 2", None, 19)):
        sheet.append(row)
    book.save(path)
    return path


class ImportDatenTests(unittest.TestCase):
    def test_values_per_pdf(self):
        with tempfile.TemporaryDirectory() as directory:
            values = daten_values(workbook(Path(directory) / "event.xlsx"))
        self.assertEqual(list(values), ["2027JP0281RL1", "2027JP0281RL"])
        final = values["2027JP0281RL"]
        self.assertEqual({k: final[k] for k in ("hs", "hs95", "k", "meter_value", "gate_factor", "headwind", "tailwind")},
                         {"hs": 117, "hs95": 111, "k": 105, "meter_value": 1.8, "gate_factor": 6.32, "headwind": 7.29,
                          "tailwind": 10.94})
        self.assertEqual([(d["no"], d["label"], d["start"], d["end"], d["weather"], d["temp_air"]) for d in final["dgs"]],
                         [(1, "1st Round", "16:00", "16:48", "sunny", 21), (2, "Second Round", "17:05", "17:30", "cloudy", 19)])
        self.assertEqual(len(values["2027JP0281RL1"]["dgs"]), 1)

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
            rounds = [{"source_rl": "2027JP0281RL1"}, {"source_rl": "2027JP0281RL"}, {"source_rl": None}]
            api.add_round_times(readonly, rounds)   # a round: the last DG of its PDF
            self.assertEqual([r["times"] and r["times"]["start"] for r in rounds], ["16:00", "17:05", None])
            readonly.close()


if __name__ == "__main__":
    unittest.main()


class RoundTimesTests(unittest.TestCase):
    def test_world_cup_weather_is_repaired(self):
        from sie.import_daten import repair_weather
        dg = repair_weather({"weather": "Clear Night -12.0 / -13.0 -8.4 / -8.4 92 /", "temp_air": 85,
                             "temp_track": -0.79, "humidity": 0.02})
        self.assertEqual((dg["weather"], dg["temp_air"], dg["temp_track"], dg["humidity"]),
                         ("Clear Night", -12, -8.4, 92))
        self.assertEqual(repair_weather({"weather": "sunny", "temp_air": 18})["temp_air"], 18)
        dg = repair_weather({"weather": "Mostly cloudy 11.9 / 8.9 66 /", "temp_air": 66, "temp_track": -0.27})
        self.assertEqual((dg["weather"], dg["temp_air"], dg["temp_track"], dg["humidity"]), ("Mostly cloudy", 11.9, None, 66))
        dg = repair_weather({"weather": "Few clouds 18.3 / 18.8 - / -", "temp_air": 0.79})
        self.assertEqual((dg["weather"], dg["temp_air"], dg["temp_track"], dg["humidity"]), ("Few clouds", 18.3, None, None))

    def test_pdf_times_without_rows_and_two_trainings_in_one_pdf(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "event.xlsx"
            book = Workbook()
            sheet = book.active
            sheet.title = "Daten"
            for row in (("pdf", "X0316RLQ", "X0316RLT", "X0317RL"), ("Start Time", "18:15", "15:47", "17:30"),
                        ("Finish Time", "19:15", "17:36", "19:11"),
                        ("DG 1", None, "1st Round", None), ("Start Time 1", None, "15:47", None),
                        ("End Time 1", None, "16:32", None),
                        ("DG 2", None, "2nd Round", None), ("Start Time 2", None, "16:48", None),
                        ("End Time 2", None, "17:36", None)):
                sheet.append(row)
            book.save(path)
            values = daten_values(path)
            self.assertEqual(values["X0316RLQ"]["dgs"][0]["start"], "18:15")   # the times of the PDF
            self.assertEqual(values["X0317RL"]["dgs"], [])                      # RL: both rounds, no time
            db_path = Path(directory) / "sie.db"
            connection = db.connect(db_path)
            import_pdf_hill(connection, [path])
            connection.close()
            readonly = api.open_readonly(db_path)
            rounds = [{"source_rl": "X0316RLT"}, {"source_rl": "X0316RLT"}, {"source_rl": "X0316RLQ"}]
            api.add_round_times(readonly, rounds)
            readonly.close()
        self.assertEqual([(r["times"]["start"], r["times"]["end"]) for r in rounds],
                         [("15:47", "16:32"), ("16:48", "17:36"), ("18:15", "19:15")])
