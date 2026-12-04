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
        def middle(key):   # a plausible value of each
            low, high = homologation.RANGES[key]
            return (low + high) / 2 * (1 if key in homologation.ABSOLUTE else 95)
        clean = {key: middle(key) for key in homologation.PROFILE} | {"hs": 106.0, "k": 95.0}
        row = {"hs": 106, "k": 95}
        self.assertEqual(len(homologation.trusted_profile(clean, row)), len(homologation.PROFILE))
        self.assertEqual(homologation.trusted_profile({"hs": 106.0, "k": 95.0}, row), {})   # too few values
        self.assertEqual(homologation.trusted_profile(clean | {"k": 10.0}, row), {})        # K read wrong
        partial = {key: middle(key) for key in homologation.PROFILE[:12]} | {"k": 95.0}
        self.assertEqual(len(homologation.trusted_profile(partial, row)), 13)               # partly read, K right
        self.assertEqual(homologation.trusted_profile({k: v for k, v in partial.items() if k != "k"}, row), {})
        # a misread value is left out (n = 5715 m), more than three: the whole profile
        self.assertNotIn("n", homologation.trusted_profile(clean | {"n": 5715.0}, row))
        self.assertEqual(homologation.trusted_profile(clean | {"n": 5715.0, "s": 165.0, "alpha": 75.0,
                                                                "bk": 2110.0}, row), {})

    def test_missing_equals_sign(self):
        self.assertEqual(homologation.with_equals(["e1", "104,30", "m", "l1", "=", "18,51", "m"]),
                         ["e1", "=", "104,30", "m", "l1", "=", "18,51", "m"])
        self.assertEqual(homologation.with_equals(["e", "s", "23,50", "m", "48", "gates"]),
                         ["e", "s", "=", "23,50", "m", "48", "gates"])

    def test_values_of_an_ocr_layer(self):
        for text, value in ((" 22,Oo m", 22.0), (" 24,s0 m", 24.5), (" 103,C)5 m", 103.05), (" 1 0,5C ) o", 10.5),
                            (" L ü17,95 m", 117.95), (" 80,00 m sloping up", 80.0), (" bK 24,OC 1m", 24.0),
                            (" 32 gates ö 70cm ü1 ,95 m", 11.95), (" L 14;,00m", None), (" gs,oo m", None),
                            (" bK 2110 m", None)):
            self.assertEqual(homologation.ocr_number(text), value, text)

    def test_older_form_by_position(self):
        # Ruka 2022: three columns of nine values, no labels in the text layer.
        grid = [("142,00 m", "3,50 m", "Z0 92,19m"), ("98,83 m", "30,00 m", "P 90,00 m"),
                ("31,68 m 57 gates", "22,Oo m", "K 120,00 m"), ("6,75 m", "80,00 m sloping up", "L 14;,00m"),
                ("35,00", "38,00 o", "bl 2,50 m"), ("10,80o", "36,90 o", "bK 24,OC 1m"),
                ("103,00 m", "32,30 o", "bU 24,s0 m"), ("59,25 m", "/m", "d 76,80 m"),
                ("103,C)5 m", "135,00 m", "q 46,50 m")]
        words = [{"text": text, "x0": x, "top": 500 + 13 * row}
                 for row, line in enumerate(grid) for x, cell in zip((110, 290, 430), line) for text in [cell]]
        values = homologation.grid_values(words, 595, 142)
        self.assertEqual((values["hs"], values["e1"], values["n"], values["a"], values["r2"], values["k"]),
                         (142, 98.83, 103.05, 80, 135, 120))
        self.assertEqual(values["l"], 142)   # «14;,00»: the only digit with HS <= L < HS + 1
        self.assertEqual(homologation.ocr_candidates(" gs,oo m"), [5.0, 15.0, 25.0, 35.0, 45.0, 55.0, 65.0, 75.0, 85.0, 95.0])
        self.assertEqual(homologation.ocr_candidates(" 22,Oo m"), [])   # readable: no candidates
        self.assertNotIn("rl", values)   # «/m»: none
        # the values decide the layout (HS first here), not only the HS of the head
        self.assertEqual(homologation.grid_values(words, 595, 117)["e1"], 98.83)
        # form B (e1 first, Einsiedeln 2021): the first row shifted up
        shifted = [{**w, "top": w["top"] - 13} for w in words if w["top"] > 500 and w["x0"] < 200] + \
                  [w for w in words if w["x0"] >= 200] + [{"text": "3,10 m", "x0": 110, "top": 500 + 13 * 8}]
        self.assertEqual(homologation.grid_values(shifted, 595, 142)["e1"], 98.83)
        self.assertNotIn("hs", homologation.grid_values(shifted, 595, 142))

    def test_ten_rows_with_l_and_b2(self):
        # Lake Placid 2022: l (= l1 + l2) at the top of the middle column, b2 in the right one
        grid = [("98,07 m", "I= 27,70 m", "Zu 81,41 m"), ("70,28 m 43 gates ä = 60cm", "Il % 14,70m", "P 100,OO m"),
                ("27,80 m", "12 = 13,00 m", "K 115,00 m"), ("6,89 m", "a= 95,00 m", "L 128,00 m"),
                ("35,10 o", 't"p a 36,60 o', "b, 2,50 m"), ("i1,OO o", "f3= 34,10 o", "b2 6,92 m"),
                ("go,oO m", "(IL a 31 ,60 o", "bK 23,28 m"), ("h se,e6 m", "rL : 269,50 m", "bu 25,32 m"),
                ("n 99,70 m", "rzc o 158,00 m", "d 79,30 m"), ("s 3,08 m", "r2 : 98,00 m", "q 46,75 m")]
        words = [{"text": cell, "x0": x, "top": 500 + 13 * row}
                 for row, line in enumerate(grid) for x, cell in zip((110, 290, 430), line)]
        values = homologation.grid_values(words, 595, 128)
        self.assertEqual((values["e1"], values["e2"], values["s"], values["l1"], values["betal"], values["rl"],
                          values["r2l"], values["zu"], values["b1"], values["bk"], values["q"]),
                         (98.07, 70.28, 3.08, 14.7, 31.6, 269.5, 158.0, 81.41, 2.5, 23.28, 46.75))
        self.assertNotIn("r1", values)   # «go,oO»: no value
        self.assertNotIn("h", values)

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
