import json
import tempfile
import unittest
from pathlib import Path

from sie import api, db, equipment

# A report of the PDF archive (only where the archive is on this computer).
SAMPLE = Path(r"C:\downloaded_FIS_pdf\2026-09-27 M COC Hinterzarten HS109\2027JP0300EQCR.pdf")


class EquipmentTests(unittest.TestCase):
    @unittest.skipUnless(SAMPLE.is_file(), "PDF archive not here")
    def test_report_of_the_archive(self):
        report = equipment.read_report(SAMPLE)
        self.assertEqual((report["place"], report["cup"], report["date"]),
                         ("Hinterzarten (GER)", "Continental Cup", "2026-09-26"))
        self.assertEqual((report["rounds"], report["competitors"], report["nation_count"], report["jumps"],
                          report["controls"], report["disqualifications"]), (2, 66, 15, 96, 30, 3))
        self.assertEqual(report["controllers"], ["BACZKOWSKA Agnieszka", "MATHIS Hubert", "SCHOEDLER Berni"])
        self.assertEqual(report["nations"][0], ["AUT", 7, 8])
        first = report["sanctions"][0]
        self.assertEqual((first["bib"], first["name"], first["nsa"], first["fis_code"]), (20, "FALETIC Enej", "SLO", 219667))
        self.assertTrue(first["card"].startswith("Yellow Card - Disqualification"))
        self.assertIn("allowed size by 0,3cm", report["sanctions"][1]["violation"])   # the line goes on

    def test_competition_gets_its_reports(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "sie.db"
            connection = db.connect(path)
            for folder in ("A", "B"):   # the same report in two event folders: once
                connection.execute(
                    "INSERT INTO equipment_control(codex, folder, controls, nations, sanctions) VALUES (?,?,?,?,?)",
                    ("2027JP0300", folder, 30, json.dumps([["AUT", 7, 8]]), json.dumps([])))
            connection.commit()
            connection.close()
            readonly = api.open_readonly(path)
            reports = api.equipment_control(readonly, ["2027JP0300", "2027JP0300", None, "2027JP0302"])
            readonly.close()
        self.assertEqual([(r["codex"], r["folder"], r["nations"]) for r in reports], [("2027JP0300", "A", [["AUT", 7, 8]])])


if __name__ == "__main__":
    unittest.main()


class RegulationsTests(unittest.TestCase):
    def test_articles_of_part_c(self):
        from sie import regulations
        lines = ["C. Ski Jumping Competition Equipment……… 11", "C. Ski Jumping Competition Equipment",
                 "1. Jumping Skis", "1.1 Definition", "1.2 Restrictions", "1.2.1 Geometric features",
                 "1.2.1.1 Ski length", "249.4 cm = 249 cm",
                 "Specifications for Competition Equipment Edition 2026/2027 10", "1.2.1.2 Profile width",
                 "2.", "Specifications for Competition Equipment Edition 2026/2027 13", "Jumping Ski Bindings",
                 "2.1 Definition", "2.2. Tolerance, Measurements", "2.2.1 Leg length (LL)", "Men: 2 cm more.",
                 "D. Bibs", "1. Other"]
        found = regulations.articles(lines)
        self.assertEqual(list(found), ["1", "1.1", "1.2", "1.2.1", "1.2.1.1", "1.2.1.2", "2", "2.1", "2.2", "2.2.1"])
        self.assertEqual(found["1.2.1.1"]["text"], "249.4 cm = 249 cm")   # a number in the text: no heading
        self.assertEqual(found["2"]["title"], "Jumping Ski Bindings")
        self.assertEqual(found["2.2"]["title"], "Tolerance, Measurements")
        self.assertEqual(found["2.2.1"], {"title": "Leg length (LL)", "text": "Men: 2 cm more."})

    def test_jury_decisions(self):
        from sie import regulations
        found = regulations.decisions(["44 SCE C 4.4.6 Suit - Leg length -XX mm 🟨 Suit - Leg length ✓",
                                       "5 ICR 441.6.6 Starting before the hill-clear signal Early start ✓"])
        self.assertEqual(found["SCE C 4.4.6"], ["Suit - Leg length -XX mm (yellow card)"])
        self.assertIn("ICR 441.6.6", found)
