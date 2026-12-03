import json
import sys
import tempfile
import unittest
from pathlib import Path

from sie import db, homologation, lists, update

# Parts of the FIS pages as they come (shortened).
LIST_PAGE = """
<div class="table-row pointer reset-padding" onclick="fct_load_homologations('DET','place=Bad+Mitterndorf&disciplinecode=&homid=2141&homologationtype=DET&amp;groupname=ski-jumping&valid=1')">
  <div class="container g-row"><div class="g-xs g-sm g-md g-lg justify-left bold">Bad Mitterndorf</div>
  <span class="flag-AUT flag"></span></div></div>
<div class="table-row pointer reset-padding" onclick="fct_load_homologations('DET','place=Lugnet%2C+Falun&homid=9&valid=1')">
  <span class="flag-SWE flag"></span></div>
"""
ROW = """<div class="table-row table-row_theme_small reset-padding"> <div class="container g-row">
 <div class="g-sm-3 g-md-3 g-lg-3 justify-left bold clip-sm hidden-sm-down">210/SUI{mat}</div>
 <div class="g-lg-1 g-md-1 justify-center hidden-sm-down bl-lg bl-md">13</div>
 <div class="g-lg-3 g-md-3 g-sm justify-left hidden-sm-down bl-lg bl-md pl-0_2"><div class="clip">Loetschberg</div></div>
 <div class="g-xs-12 g-sm-12 justify-left hidden-md-up">Hill size</div> <div class="g-xs-12 justify-center">106</div>
 <div class="g-xs-12 g-sm-12 justify-left hidden-md-up">K-point</div> <div class="g-xs-12 justify-center">95</div>
 <div class="g-xs-12 g-sm-12 justify-left hidden-md-up">Gate factor points</div> <div class="g-xs-12">7.00</div>
 <div class="g-xs-12 g-sm-12 justify-left hidden-md-up">Wind factor head points</div> <div class="g-xs-12">8.00</div>
 <div class="g-xs-12 g-sm-12 justify-left hidden-md-up">Wind factor tail points</div> <div class="g-xs-12">12.00</div>
 <div class="g-xs-12 g-sm-12 justify-left hidden-md-up">HNK</div> <div class="g-xs-12">0.543</div>
 <div class="g-xs-12 g-sm-12 justify-left hidden-md-up">&#946;</div> <div class="g-xs-12">35.00</div>
 <div class="download-cell" onclick="download_newAlpineCertificatePdf({cert});"></div>
</div></div>"""


class HomologationTests(unittest.TestCase):
    def test_places_of_the_list_page(self):
        found = homologation.places(LIST_PAGE)
        self.assertEqual([(p["place"], p["nation"]) for p in found],
                         [("Bad Mitterndorf", "AUT"), ("Lugnet, Falun", "SWE")])
        self.assertIn("&groupname=ski-jumping", found[0]["params"])

    def test_rows_of_a_place(self):
        page = ROW.format(mat="", cert=39111) + ROW.format(mat="-M", cert=39112)
        rows = homologation.detail_rows(page, {"place": "Kandersteg", "nation": "SUI"})
        self.assertEqual(len(rows), 2)
        winter, mat = rows
        self.assertEqual((winter["hom_no"], winter["slope"], winter["name"], winter["certificate"], winter["mat"]),
                         ("210/SUI", "13", "Loetschberg", 39111, 0))
        self.assertEqual((winter["hs"], winter["k"], winter["gate_pts"], winter["head_pts"], winter["tail_pts"]),
                         (106, 95, 7, 8, 12))
        self.assertEqual((winter["hn"], winter["beta"]), (0.543, 35))
        self.assertEqual((mat["hom_no"], mat["mat"]), ("210/SUI-M", 1))

    def test_hill_of_the_list(self):
        hills = ["Kandersteg HS106", "Kandersteg HS74", "Harrachov HS100", "Falun HS132", "Kulm HS235",
                 "Kranj HS100", "Titisee HS142"]
        match = lambda place, name, hs: homologation.match_hill({"place": place, "name": name, "hs": hs}, hills)  # noqa: E731
        self.assertEqual(match("Kandersteg", "Loetschberg", 106), "Kandersteg HS106")
        self.assertEqual(match("Harachov", "Certak", 100), "Harrachov HS100")
        self.assertEqual(match("Lugnet, Falun", "Lugnet", 132), "Falun HS132")
        self.assertEqual(match("Bad Mitterndorf", "Kulm", 235), "Kulm HS235")
        self.assertEqual(match("Tittisee/Neustadt", "Gr. Hochfirstschanze", 142), "Titisee HS142")
        self.assertIsNone(match("Almaty", "K 95", 100))     # not Kranj because of «K»
        self.assertIsNone(match("Kandersteg", "Loetschberg", 108))   # other HS

    def test_profile_only_from_a_clean_certificate(self):
        clean = {key: 1.0 for key in homologation.PROFILE} | {"hs": 106.0, "k": 95.0}
        row = {"hs": 106, "k": 95}
        self.assertEqual(len(homologation.trusted_profile(clean, row)), len(homologation.PROFILE))
        self.assertEqual(homologation.trusted_profile({"hs": 106.0, "k": 95.0}, row), {})   # too few values
        self.assertEqual(homologation.trusted_profile(clean | {"k": 10.0}, row), {})        # K read wrong

    def test_hill_list_with_its_homologations(self):
        with tempfile.TemporaryDirectory() as directory:
            connection = db.connect(Path(directory) / "sie.db")
            connection.execute("INSERT INTO hill(hill_id, hs, k, pts_per_m, headwind, tailwind, gate_factor) "
                               "VALUES ('Kandersteg HS106', 106, 95, 2, 8, 9.68, 7)")
            rows = [(39111, "210/SUI", 0, "2031-04-30", 106, 95, 7, 8, 12, json.dumps({"e1": 94.72})),
                    (39112, "210/SUI-M", 1, "2031-04-30", 106, 95, None, None, None, None),
                    (40000, "999/SUI", 0, "2030-04-30", 61, 55, None, None, None, None)]
            connection.executemany(
                "INSERT INTO homologation(certificate, hom_no, mat, valid_till, hs, k, gate_pts, head_pts, tail_pts, "
                "profile, hill_id, place) VALUES (?,?,?,?,?,?,?,?,?,?, CASE WHEN ? < 100 THEN NULL "
                "ELSE 'Kandersteg HS106' END, 'Kandersteg')", [(*r, r[4]) for r in rows])
            connection.commit()
            hill = lists.hill_list(connection)[0]
            self.assertEqual([h["hom_no"] for h in hill["homologations"]], ["210/SUI", "210/SUI-M"])
            self.assertEqual(hill["homologations"][0]["profile"], {"e1": 94.72})
            self.assertEqual(hill["fis_diff"], {"tailwind": 12})   # the list still has 1.21 x headwind
            self.assertEqual([h["hom_no"] for h in lists.unmatched_homologations(connection)], ["999/SUI"])
            one = lists.hill_homologations(connection, "Kandersteg HS106")   # the Info tab of a competition
            self.assertEqual(list(one), ["Kandersteg HS106"])
            self.assertEqual(lists.hill_homologations(connection, "Other HS100"), {})
            connection.close()

    def test_update_job_for_the_homologations(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "sie.db"
            db.connect(path).close()
            labels = [s["label"] for s in update.steps(path, Path(directory), 2027, "homologation")]
            self.assertEqual(labels, ["Homologations"])
            job = update.UpdateJob(path, Path(directory), "daniel", 2027, kind="homologation")
            job.steps = [{"label": "H", "cwd": Path.cwd(), "argv": [sys.executable, "-c", "print('ok')"],
                          "state": "waiting", "seconds": None}]
            job.run()
            self.assertTrue(job.ok)
            self.assertIn("0 homologations", job.summary)
            self.assertEqual(job.status()["title"], "Update homologations")


if __name__ == "__main__":
    unittest.main()
