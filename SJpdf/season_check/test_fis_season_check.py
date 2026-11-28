from datetime import date
from pathlib import Path
import sys
import tempfile
import unittest

from openpyxl import load_workbook

sys.path.insert(0, str(Path(__file__).resolve().parent))
import fis_season_check as season  # noqa: E402
from pdf_to_xlsx.pdf2xlsx_Listen import Jumper, SjListen  # noqa: E402


RESULTS_HTML = """
<a class="table-row" href="https://www.fis-ski.com/DB/general/athlete-biography.html?sectorcode=jp&competitorid=131300&type=result">
  <div class="g-row container"><div class="g-row justify-sb">
    <div class="g-lg-1 bold">1</div><div class="g-lg-1 gray">29</div>
    <div class="g-lg-2 gray">5649</div><div class="g-lg bold">ROCHAS Caroline</div>
    <div class="g-lg-1">1992</div>
    <div class="g-lg-2"><div class="country country_flag"><span>FRA</span></div></div>
    <div class="g-lg-8">91.5</div>
  </div></div>
</a>
"""

START_LIST = """
  BIB NAME                                                     NSA   SKI BRAND  SPEED
       CLUB                                                            DATE OF BIRTH
     1 ROCHAS Caroline                                 FRA
       UNION SPORTIVE AUTRANAISE                                              29 SEP 1992
     5 MACUGA Samantha                             USA          Fischer
                                                                              17 FEB 2001
"""


class Attachment:
    def __init__(self, label, url="u"):
        self.label, self.url = label, url


class ParserTests(unittest.TestCase):
    def test_results_page_gives_fis_code_bib_name_year_and_nation(self):
        self.assertEqual(
            season.results_athletes(RESULTS_HTML),
            [{"fis_code": "5649", "bib": "29", "name": "ROCHAS Caroline", "birth_year": 1992,
              "nsa": "FRA", "competitorid": "131300"}],
        )

    def test_start_list_gives_date_of_birth_and_club(self):
        people = season.pdf_people(START_LIST)
        self.assertEqual(people[("rochas caroline", "fra")], (date(1992, 9, 29), "UNION SPORTIVE AUTRANAISE"))
        self.assertEqual(people[("macuga samantha", "usa")], (date(2001, 2, 17), ""))

    def test_biography_gives_birthdate_and_gender(self):
        html = "<div>Birthdate</div><div>15-03-2005</div><div>Gender</div><div>Female</div>"
        self.assertEqual(season.biography(html), (date(2005, 3, 15), "F"))

    def test_start_list_is_preferred_and_final_round_is_skipped(self):
        attachments = [
            Attachment("Official Results (389 kb) download"),
            Attachment("Start List Final Round (355 kb) download"),
            Attachment("Start List 1st Round (362 kb) download"),
        ]
        self.assertEqual(season.choose_pdf(attachments).label, attachments[2].label)

    def test_team_rows_are_skipped_and_give_the_nation(self):
        html = """
        <a class="table-row" href="x?competitorid=217884"><div class="g-row justify-sb">
          <div>1</div><div>11</div><div>7985</div><div>JAPAN</div><div></div>
          <div><span>JPN</span></div></div></a>
        <a class="table-row" href="x?competitorid=174083"><div class="g-row justify-sb">
          <div></div><div>11-1</div><div>6681</div><div>MARUYAMA Nozomi</div><div>1998</div>
          <div></div></div></a>
        """
        self.assertEqual(
            season.results_athletes(html),
            [{"fis_code": "6681", "bib": "11-1", "name": "MARUYAMA Nozomi", "birth_year": 1998,
              "nsa": "JPN", "competitorid": "174083"}],
        )

    def test_hill_values_of_local_formats(self):
        self.assertEqual(
            season._local_hill_values("Hill Size / (95%)   106m (100,5m)\n K-Point   95m"),
            {"Hill Size": 106, "HS 95%": 100.5, "K-Punkt": 95},
        )
        self.assertEqual(
            season._local_hill_values("HILL-SIZE / (95%)  117m (111m)  GATE FACTOR  6.32 points\n"
                                      "WIND FACTORS - HEAD / TAIL   7.29 / 10.94"),
            {"Hill Size": 117, "HS 95%": 111, "Gate Factor": 6.32, "HWC": 7.29, "TWC": 10.94},
        )

    def test_hill_of_a_local_pdf(self):
        hill = season.pdf_hill("Youth\n Hill Size:   66\n K-Point:   60\n", "Klingenthal")
        self.assertEqual((hill["SchanzenID"], hill["K-Punkt"]), ("Klingenthal HS66", 60))


class SeasonsAndArchiveTests(unittest.TestCase):
    def test_several_seasons(self):
        self.assertEqual(season.parse_seasons(["2024-2026"]), [2024, 2025, 2026])
        self.assertEqual(season.parse_seasons(["2026", "2024"]), [2024, 2026])
        self.assertEqual(season.season_label([2024, 2025, 2026]), "2024-2026")
        self.assertEqual(season.season_label([2026]), "2026")

    def test_pdfs_of_the_archive_are_read_locally(self):
        with tempfile.TemporaryDirectory() as folder:
            event = Path(folder) / "2026-03-14 COCM Zakopane LH"
            event.mkdir()
            (event / "2026JP0471RL.pdf").write_bytes(b"%PDF local")
            (event / "pdf_links.csv").write_text("pdf,url\n2026JP0471RL.pdf,https://x/0471\n", encoding="utf-8")
            links = season.archive_links(Path(folder))
            self.assertEqual(links, {"https://x/0471": event / "2026JP0471RL.pdf"})
            fetcher = season.Fetcher(cache_directory=Path(folder) / "cache", local_files=links)
            self.assertEqual(fetcher.get("https://x/0471"), b"%PDF local")


class CompareTests(unittest.TestCase):
    def setUp(self):
        self.listen = SjListen(
            jumpers=[Jumper(6563, "TOTH Daniela Vasilica", "ROU", "F"),
                     Jumper(5649, "ROCHAS Caroline", "FRA", "F")],
            hills={"courchevel hs132": "Courchevel HS132"},
        )
        self.data = season.SeasonData()
        for code, name, nsa in (("5649", "ROCHAS Caroline", "FRA"),
                                ("6563", "HARALAMBIE Daniela", "ROU"),
                                ("9999", "MUSTER Anna", "SUI"),
                                ("9998", "MUSTER Annina", "SUI")):
            self.data.athletes[code] = season.Athlete(code, name, nsa, 2008, None, {"F"})
        self.data.athletes["9998"].genders = set()  # only mixed teams: gender unknown
        for hill in ("Courchevel HS132", "Klingenthal HS66"):
            self.data.hills[hill.casefold()] = season.Hill(hill, {"SchanzenID": hill, "Hill Size": 66})

    def test_missing_jumpers_and_hills(self):
        # HARALAMBIE (FIS) is listed as TOTH with her FIS code: found by the code
        result = season.compare(self.data, self.listen)
        self.assertEqual(sorted(a.name for a in result.missing), ["MUSTER Anna", "MUSTER Annina"])
        self.assertEqual(result.check, [])
        self.assertEqual([h.hill_id for h in result.missing_hills], ["Klingenthal HS66"])

    def test_fis_code_decides_not_name_or_nation(self):
        # BUECHEL: listed as AUT, later LIE and without nation (team) at FIS
        self.listen.jumpers.append(Jumper(8284, "BUECHEL Alina", "AUT"))
        self.listen._by_code.clear()
        data = season.SeasonData()
        for nsa, label in (("AUT", "2019 FCW"), ("LIE", "2020 OPAW"), (None, "2021 TEAM")):
            season.add_athlete(data, {"fis_code": "8284", "name": "BUECHEL Alina", "nsa": nsa,
                                      "birth_year": 2004, "competitorid": None}, label)
        result = season.compare(data, self.listen)
        self.assertEqual((result.missing, result.check), ([], []))

    def test_name_under_a_substitute_code_or_another_fis_code(self):
        self.listen.jumpers.append(Jumper(900012, "MUSTER Anna", "SUI", "F"))
        self.listen.jumpers.append(Jumper(7777, "MUSTER Annina", "SUI"))
        self.listen._by_code.clear()
        result = season.compare(self.data, self.listen)
        self.assertEqual(result.missing, [])
        self.assertEqual(
            sorted((a.fis_code, l.fis_code, note) for a, l, note in result.check),
            [("9998", 7777, "Name im Sheet unter FIS-Code 7777: prüfen"),
             ("9999", 900012, "Ersatz-Code 900012 durch FIS-Code 9999 ersetzen")],
        )

    def test_only_birth_year_gives_first_of_january(self):
        athlete = season.Athlete("9999", "MUSTER Anna", "SUI", 2011, None, {"F"})
        season.complete_from_biography([athlete], fetcher=None, log=lambda message: None)
        self.assertEqual((athlete.dob, athlete.dob_source), (date(2011, 1, 1), season.YEAR_ONLY))

    def test_workbook_rows_can_be_copied_into_the_sheet(self):
        self.data.athletes["9999"].dob = date(2008, 5, 1)
        self.data.athletes["9999"].club = "SC Einsiedeln"
        result = season.compare(self.data, self.listen)
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "Fehlende_FIS_Code.xlsx"
            season.write_workbook(result, self.listen, 2026, self.data, path)
            workbook = load_workbook(path)
            sheet = workbook["Fehlende_FIS_Code"]
            rows = list(sheet.iter_rows(values_only=True))
            self.assertEqual(rows[0][:len(season.JUMPER_HEADERS)], season.JUMPER_HEADERS)
            anna = rows[1]
            # FIS code, NSA, surname, first name, gender (M/W), DoB, JG, club
            self.assertEqual(anna[:8], (9999, "SUI", "MUSTER", "Anna", "W", anna[5], 2008, "SC Einsiedeln"))
            self.assertEqual(anna[5].date(), date(2008, 5, 1))
            self.assertIsNone(rows[2][4])  # gender unknown
            self.assertIn("Gender unbekannt", rows[2][11])
            self.assertEqual(workbook.sheetnames, ["Übersicht", "Fehlende_FIS_Code", "Prüfen", "Fehlende_SchanzenID"])
            self.assertEqual(workbook["Fehlende_SchanzenID"]["A2"].value, "Klingenthal HS66")
            workbook.close()

    def test_check_rows_have_the_layout_of_the_sheet(self):
        self.listen.jumpers.append(Jumper(900020, "HAYBOECK Michael", "AUT", "M", date(1991, 3, 5), 1991))
        self.listen._by_code.clear()
        self.data.athletes["5288"] = season.Athlete("5288", "HAYBOECK Michael", "AUT", 1991, None, {"M"},
                                                    first_competition="2015-07-31 GPM Wisla 3817")
        result = season.compare(self.data, self.listen)
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "Fehlende_FIS_Code.xlsx"
            season.write_workbook(result, self.listen, 2026, self.data, path)
            workbook = load_workbook(path)
            rows = list(workbook["Prüfen"].iter_rows(values_only=True))
            self.assertEqual(rows[0][:len(season.JUMPER_HEADERS)], season.JUMPER_HEADERS)
            hayboeck = rows[1]
            self.assertEqual(hayboeck[:5], (900020, "AUT", "HAYBOECK", "Michael", "M"))
            self.assertEqual((hayboeck[5].date(), hayboeck[6]), (date(1991, 3, 5), 1991))
            self.assertEqual(hayboeck[9:14], (5288, "HAYBOECK Michael", "AUT", "2015-07-31 GPM Wisla 3817",
                                              "Ersatz-Code 900020 durch FIS-Code 5288 ersetzen"))
            workbook.close()


if __name__ == "__main__":
    unittest.main()
