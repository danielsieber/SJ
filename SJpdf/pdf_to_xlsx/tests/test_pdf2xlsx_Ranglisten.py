from datetime import date
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from openpyxl import load_workbook
from openpyxl.utils import get_column_letter

from pdf_to_xlsx.pdf2xlsx import create_workbook, find_result_pdfs
from pdf_to_xlsx.pdf2xlsx_Startlisten import extract_start_list
from pdf_to_xlsx.pdf2xlsx_Ranglisten import (
    RANGLISTEN_COLUMNS,
    RANGLISTEN_HEADERS,
    competition_label,
    drop_duplicate_rounds,
    duplicate_rounds,
    competition_type,
    dsq_reason,
    youth_competition,
    PdfResults,
    RanglistenError,
    build_ranglisten,
    competition_file_name,
)
from sj_paths import DATA_DIRECTORY


EVENT = "2026-09-12 FCM Einsiedeln HS117"


def athlete(bib, **values):
    return {"Bib": bib, "Name": f"ATHLETE {bib}", "NSA": "SUI", **values}


def jump(number, distance, total, rank=None):
    values = {f"Distance {number}": distance, f"Round Total {number}": total}
    if rank is not None:
        values[f"Round Rank {number}"] = rank
    return values


class TeamTests(unittest.TestCase):
    def setUp(self):
        team = {"_team": True}
        self.rows = [
            {"Bib": 8, "Name": "GER - Germany", "NSA": "GER", "Rank": 1, "Total": 400.0,
             "Round Total 1": 190.0, "Round Total 2": 210.0, **team},
            {**athlete("8-1", NSA="GER"), **jump(1, 120.0, 90.0), **jump(2, 125.0, 100.0)},
            {**athlete("8-2", NSA="GER"), **jump(1, 125.0, 100.0), **jump(2, 128.0, 110.0)},
            {"Bib": 3, "Name": "AUT - Austria", "NSA": "AUT", "Rank": 2, "Total": 380.0,
             "Round Total 1": 200.0, "Round Total 2": 180.0, **team},
            {**athlete("3-1", NSA="AUT"), **jump(1, 126.0, 101.0), **jump(2, 118.0, 85.0)},
            {**athlete("3-2", NSA="AUT"), **jump(1, 124.0, 99.0), **jump(2, 121.0, 95.0)},
        ]

    def test_jumpers_group_by_group_without_start_lists(self):
        rows, warnings = build_ranglisten([PdfResults("2026JP0300RL", self.rows)], EVENT)
        order = [(row["JumpID"][-3:], row["Bib"]) for row in rows]
        # Round 1: teams in bib order; round 2: weaker team after round 1 first.
        self.assertEqual(order, [
            ("01W", "3-1"), ("01W", "8-1"), ("01W", "3-2"), ("01W", "8-2"),
            ("02W", "8-1"), ("02W", "3-1"), ("02W", "8-2"), ("02W", "3-2"),
        ])
        self.assertEqual(len(warnings), 2)
        self.assertNotIn("GER - Germany", [row["Name"] for row in rows])

    def test_start_lists_give_the_order(self):
        pdf = PdfResults("2026JP0300RL", self.rows, start_order_1=["8-1", "3-1", "8-2", "3-2"],
                         start_order_2=["3-1", "8-1", "3-2", "8-2"])
        rows, warnings = build_ranglisten([pdf], EVENT)
        self.assertEqual([row["Bib"] for row in rows], ["8-1", "3-1", "8-2", "3-2", "3-1", "8-1", "3-2", "8-2"])
        self.assertEqual(warnings, [])


class DescendingBibTests(unittest.TestCase):
    def test_world_cup_from_27_november_2026_starts_with_the_highest_bib(self):
        from pdf_to_xlsx.pdf2xlsx_Ranglisten import PdfResults, build_ranglisten, descending_bibs
        self.assertTrue(descending_bibs("2026-11-27 WCM Ruka HS142"))
        self.assertTrue(descending_bibs("2027-01-02 WCW Innsbruck HS128"))
        self.assertFalse(descending_bibs("2026-11-22 WCM Lillehammer HS140"))
        self.assertFalse(descending_bibs("2026-12-06 FCM Kandersteg HS106"))
        rows = [{"Bib": bib, "Name": f"A{bib}", "Distance 1": 100.0} for bib in (1, 3, 2)]
        training = PdfResults("2027JP0400RLT", rows)
        jumps, _ = build_ranglisten([training], "2026-11-27 WCM Ruka HS142")
        self.assertEqual([row["Bib"] for row in jumps], [3, 2, 1])
        jumps, _ = build_ranglisten([training], "2026-11-22 WCM Lillehammer HS140")
        self.assertEqual([row["Bib"] for row in jumps], [1, 2, 3])


class SkiBrandTests(unittest.TestCase):
    def test_ski_brand_column_range(self):
        from pdf_to_xlsx.pdf2xlsx_Startlisten import _ski_brand_range
        # header words (x0, y0, x1, y1, text) of the World Cup start list (Ruka 2026)
        header = [(30, 100, 50, 108, "START"), (60, 100, 75, 108, "BIB"), (90, 100, 115, 108, "NAME"),
                  (300, 100, 320, 108, "NSA"), (330, 100, 345, 108, "SKI"), (348, 100, 375, 108, "BRAND"),
                  (420, 100, 450, 108, "POINTS")]
        self.assertEqual(_ski_brand_range(header, header[1]), (325.0, 397.5))
        self.assertIsNone(_ski_brand_range(header[:4] + header[6:], header[1]))


class ColumnTests(unittest.TestCase):
    def test_columns_are_fixed(self):
        letters = {get_column_letter(i): name for i, name in enumerate(RANGLISTEN_COLUMNS, 1)}
        self.assertEqual(letters["A"], "Rank")
        self.assertEqual(letters["B"], "Start_Order")
        self.assertEqual(letters["C"], "Bib")
        self.assertEqual(letters["I"], "Status")
        self.assertEqual(letters["J"], "DSQ_Reason")
        self.assertEqual(letters["K"], "Speed")
        self.assertEqual(letters["AD"], "Round Rank")
        self.assertEqual(letters["AE"], "Total")
        self.assertEqual(letters["AF"], "JumpID")
        self.assertEqual(letters["AG"], "Date")
        self.assertEqual(letters["AH"], "Time")
        self.assertEqual(letters["AI"], "Source_SL")
        self.assertEqual(letters["AJ"], "PDF")
        self.assertEqual(letters["AK"], "FIS_Code")
        self.assertEqual(letters["AL"], "Ski Brand")
        self.assertEqual(len(RANGLISTEN_COLUMNS), 38)
        headers = [RANGLISTEN_HEADERS.get(name, name) for name in RANGLISTEN_COLUMNS]
        for header in ("Dpts", "Jpts", "Gate_Jury", "Wpts", "Rpts", "Source_RL"):
            self.assertIn(header, headers)


class DuplicateRoundTests(unittest.TestCase):
    @staticmethod
    def jumps(jump_id, count, pdf, offset=0.0):
        return [{"JumpID": jump_id, "Name": f"JUMPER {i}", "Distance": 100 + i + offset, "Speed": 90.0,
                 "Round Total": 120.0 + i, "PDF": pdf} for i in range(count)]

    def test_round_printed_twice_is_left_out(self):
        rows = (self.jumps("X 01T", 10, "RLT") + self.jumps("X 02W", 10, "RL1")
                + self.jumps("X 03P", 10, "RTRIA") + self.jumps("X 04T", 10, "RLT2", offset=0.5))
        warnings = []
        kept = drop_duplicate_rounds(rows, warnings)
        # the trial round equals the training and the competition: the competition stays
        self.assertEqual(sorted({row["JumpID"] for row in kept}), ["X 02W", "X 04T"])
        self.assertEqual(len(warnings), 2)

    def test_mixed_round_stays_in_the_mixed_event(self):
        rounds = {"2026-02-08 W OWG Predazzo HS107 08T": {(i,) for i in range(10)},
                  "2026-02-10 A OWG Predazzo HS107 01T": {(i,) for i in range(10)}}
        self.assertEqual(duplicate_rounds(rounds),
                         {"2026-02-08 W OWG Predazzo HS107 08T": "2026-02-10 A OWG Predazzo HS107 01T"})

    def test_few_equal_jumps_stay(self):
        rows = self.jumps("X 01T", 3, "RLT") + self.jumps("X 02T", 3, "RLT")
        self.assertEqual(len(drop_duplicate_rounds(rows, [])), 6)


class NameTests(unittest.TestCase):
    def test_gender_before_type(self):
        self.assertEqual(competition_label("2026-09-13 FCM Einsiedeln HS117"), "2026-09-13 M FC Einsiedeln HS117")
        self.assertEqual(competition_label("2016-03-04 YOGA Lillehammer HS100 3851"),
                         "2016-03-04 A YOG Lillehammer HS100 3851")
        self.assertEqual(competition_label("2026-09-13 M FC Einsiedeln HS117"), "2026-09-13 M FC Einsiedeln HS117")
        self.assertEqual(competition_type("2026-11-27 M WC Ruka HS142 01T"), ("M", "WC"))
        self.assertEqual(competition_type("2026-11-27 OPAW Ruka HS142"), ("W", "OPA"))
        self.assertTrue(youth_competition("2023-01-25 M EYOF Planica HS102 07P"))
        self.assertFalse(youth_competition("2023-01-25 M WC Planica HS102 07P"))


class DsqReasonTests(unittest.TestCase):
    def test_reason_of_the_round(self):
        self.assertEqual(dsq_reason("SCE C 4.4.1 (+15mm)", 1), "SCE C 4.4.1 (+15mm)")
        self.assertEqual(dsq_reason("1st round: SCE4 Suit", 1), "SCE4 Suit")
        self.assertEqual(dsq_reason("SCE4 Suit 2nd round: SCE 3", 2), "SCE 3")
        self.assertEqual(dsq_reason("YC 1st round: SCE 4.4 - Suit", 1), "YC SCE 4.4 - Suit")
        self.assertEqual(dsq_reason("1st round: SCE4 Suit DNS 2nd round", 1), "SCE4 Suit")
        self.assertIsNone(dsq_reason(None, 1))

    def test_dsq_reason_and_start_order_in_the_rows(self):
        rows, _warnings = build_ranglisten([PdfResults(
            "2027JP0075RLQ",
            [athlete(44, Status="DSQ", Remarks="SCE C 4.4.1 (+15mm)"), athlete(2, **jump(1, 90.0, 50.0))],
            round_start_lists={1: ("2027JP0075SLQ", [44, 2])},
        )], "2026-11-21 M WC Lillehammer HS140")
        self.assertEqual([(r["Start_Order"], r["Bib"], r["Source_SL"], r["DSQ_Reason"]) for r in rows],
                         [(1, 44, "2027JP0075SLQ", "SCE C 4.4.1 (+15mm)"), (2, 2, "2027JP0075SLQ", None)])


class BuildTests(unittest.TestCase):
    def competition(self):
        rl1 = [
            athlete(1, Rank=1, Total=120.0, **jump(1, 110.0, None)),
            athlete(2, Rank=2, Total=115.0, **jump(1, 108.0, None)),
            athlete(3, Rank=2, Total=115.0, **jump(1, 108.0, None)),
            athlete(4, Rank=4, Total=100.0, **jump(1, 100.0, None)),
            athlete(5, Status="DSQ", Remarks="YC SCE 4.4"),
        ]
        rl = [
            athlete(1, Rank=1, Total=240.0, **jump(1, 110.0, 120.0, 1), **jump(2, 111.0, 120.0, 1)),
            athlete(3, Rank=2, Total=230.0, **jump(1, 108.0, 115.0, 2), **jump(2, 107.0, 115.0, 2)),
            athlete(4, Rank=3, Status="Not Qualified", Total=100.0, **jump(1, 100.0, 100.0, 4)),
            athlete(2, Status="DSQ", Remarks="YC SCE 4.4.7 - Crotch control"),
            athlete(5, Status="DSQ", Remarks="YC 1st round: SCE 4.4"),
        ]
        # start lists: round 1 in bib order, final round reverse RL1 ranking
        return PdfResults("2027JP0281RL", rl, "2027JP0281RL1", rl1, [1, 2, 3, 4, 5], [4, 3, 2, 1])

    def test_rounds_jump_numbers_and_start_order(self):
        training = PdfResults(
            "2027JP0281RLT",
            [athlete(2, **jump(1, 90.0, 50.0)), athlete(1, Status="DNS")],
        )
        rows, warnings = build_ranglisten([training, self.competition()], EVENT)

        self.assertEqual(warnings, [])
        self.assertEqual(rows[0]["JumpID"], f"{EVENT} 01T")
        summary = [(r["JumpID"][-3:], r["PDF"], r["Bib"], r["Status"]) for r in rows]
        self.assertEqual(
            summary,
            [
                ("01T", "2027JP0281RLT", 1, "DNS"),
                ("01T", "2027JP0281RLT", 2, None),
                ("02W", "2027JP0281RL1", 1, None),
                ("02W", "2027JP0281RL1", 2, None),
                ("02W", "2027JP0281RL1", 3, None),
                ("02W", "2027JP0281RL1", 4, "Not Qualified"),
                ("02W", "2027JP0281RL1", 5, "DSQ"),
                # final-round start list (SLRF)
                ("03W", "2027JP0281RL", 3, None),
                ("03W", "2027JP0281RL", 2, "DSQ"),
                ("03W", "2027JP0281RL", 1, None),
            ],
        )

    def test_first_round_values_come_from_rl1(self):
        rows, _warnings = build_ranglisten([self.competition()], EVENT)
        disqualified = [r for r in rows if r["Bib"] == 2]
        self.assertEqual(disqualified[0]["Distance"], 108.0)
        self.assertEqual(disqualified[0]["Round Total"], 115.0)
        self.assertEqual(disqualified[0]["Round Rank"], 2)
        self.assertIsNone(disqualified[1]["Distance"])

    def test_total_only_in_second_competition_round(self):
        rows, _warnings = build_ranglisten([self.competition()], EVENT)
        self.assertTrue(all(r["Total"] is None for r in rows if r["JumpID"].endswith("01W")))
        winner = [r for r in rows if r["JumpID"].endswith("02W") and r["Bib"] == 1][0]
        self.assertEqual(winner["Total"], 240.0)
        self.assertEqual(winner["Distance"], 111.0)

    def test_not_qualified_must_match_rl(self):
        pdf = self.competition()
        pdf.rows[1]["Status"] = "Not Qualified"   # bib 3 has a second jump
        with self.assertRaises(RanglistenError):
            build_ranglisten([pdf], EVENT)

    def test_rl_without_status_of_the_non_qualified(self):
        pdf = self.competition()
        pdf.rows[2]["Status"] = None
        rows, warnings = build_ranglisten([pdf], EVENT)
        self.assertEqual(warnings, [])
        self.assertEqual([r["Status"] for r in rows if r["Bib"] == 4], ["Not Qualified"])

    def test_rl_without_status_inside_the_cut_warns(self):
        pdf = self.competition()
        pdf.rows[2]["Status"] = None
        pdf.first_round_rows[3]["Rank"] = 2   # inside the cut, but no second jump
        _rows, warnings = build_ranglisten([pdf], EVENT)
        self.assertEqual(len(warnings), 1)
        self.assertIn("no second jump and no status", warnings[0])

    def test_rl_without_the_non_qualified(self):
        # GP Courchevel 2025: the RL lists only the final round, RL1 marks the others.
        pdf = self.competition()
        pdf.first_round_rows[3]["Status"] = "Not Qualified"
        del pdf.rows[2]
        rows, warnings = build_ranglisten([pdf], EVENT)
        self.assertEqual(warnings, [])
        self.assertEqual([(r["JumpID"][-3:], r["Status"]) for r in rows if r["Bib"] == 4], [("01W", "Not Qualified")])

    def test_second_round_cancelled(self):
        # WC Ruka 2024: nobody has a second jump, the competition is round 1.
        rl1 = [athlete(1, Rank=1, **jump(1, 110.0, None)), athlete(2, Rank=2, **jump(1, 100.0, None))]
        rl = [athlete(1, Rank=1, Total=120.0, **jump(1, 110.0, 120.0, 1)),
              athlete(2, Rank=2, Total=100.0, **jump(1, 100.0, 100.0, 2))]
        rows, _warnings = build_ranglisten([PdfResults("2027JP0281RL", rl, "2027JP0281RL1", rl1, [1, 2], None)], EVENT)
        self.assertEqual([(r["JumpID"][-3:], r["Bib"], r["Status"], r["Total"]) for r in rows],
                         [("01W", 1, None, 120.0), ("01W", 2, None, 100.0)])

    def test_not_qualified_then_disqualified(self):
        # Lillehammer JWSC 2026: not qualified after round 1 (RL1), in the RL disqualified (fluor wax).
        pdf = self.competition()
        pdf.first_round_rows[3]["Status"] = "Not Qualified"
        pdf.rows[2] = athlete(4, Status="DSQ", Remarks="ICR 441.5.4 - Fluor wax violation")
        rows, _warnings = build_ranglisten([pdf], EVENT)
        self.assertEqual([(r["JumpID"][-3:], r["Status"], r["Distance"]) for r in rows if r["Bib"] == 4],
                         [("01W", "DSQ", 100.0)])

    def test_missing_rl1_falls_back_with_warning(self):
        pdf = self.competition()
        pdf.first_round_rows = None
        rows, warnings = build_ranglisten([pdf], EVENT)
        self.assertEqual(len(warnings), 1)
        self.assertEqual([r["Bib"] for r in rows if r["JumpID"].endswith("02W")], [3, 1])

    def test_zip_start_order_from_start_lists(self):
        pdf = self.competition()
        pdf.start_order_1 = [5, 1, 4, 2, 3]
        pdf.start_order_2 = [1, 3, 2]
        rows, warnings = build_ranglisten([pdf], EVENT)
        self.assertEqual(warnings, [])
        self.assertEqual([r["Bib"] for r in rows if r["JumpID"].endswith("01W")], [5, 1, 4, 2, 3])
        self.assertEqual([r["Bib"] for r in rows if r["JumpID"].endswith("02W")], [1, 3, 2])

    def test_missing_start_lists_fall_back_with_warnings(self):
        pdf = self.competition()
        pdf.start_order_1 = pdf.start_order_2 = None
        rows, warnings = build_ranglisten([pdf], EVENT)
        self.assertEqual(len(warnings), 2)
        self.assertEqual([r["Bib"] for r in rows if r["JumpID"].endswith("01W")], [1, 2, 3, 4, 5])
        # reverse order of RL1 (bib 3 is listed after bib 2 there)
        self.assertEqual([r["Bib"] for r in rows if r["JumpID"].endswith("02W")], [3, 2, 1])

    def test_athlete_missing_in_first_start_list_is_inserted_by_bib(self):
        pdf = self.competition()
        pdf.start_order_1 = [1, 2, 4, 5]
        rows, warnings = build_ranglisten([pdf], EVENT)
        self.assertEqual([r["Bib"] for r in rows if r["JumpID"].endswith("01W")], [1, 2, 3, 4, 5])
        self.assertEqual(len(warnings), 1)
        self.assertIn("ATHLETE 3 (bib 3)", warnings[0])
        self.assertIn("SLR1", warnings[0])

    def test_athlete_missing_in_descending_start_list_is_inserted_by_bib(self):
        pdf = self.competition()
        pdf.start_order_1 = [5, 4, 2, 1]
        rows, warnings = build_ranglisten([pdf], EVENT)
        self.assertEqual([r["Bib"] for r in rows if r["JumpID"].endswith("01W")], [5, 4, 3, 2, 1])
        self.assertEqual(len(warnings), 1)

    def test_starter_missing_in_final_start_list_is_inserted_by_rl1_rank(self):
        pdf = self.competition()
        pdf.start_order_2 = [3, 1]  # bib 2 (RL1 rank 2) missing
        rows, warnings = build_ranglisten([pdf], EVENT)
        self.assertEqual([r["Bib"] for r in rows if r["JumpID"].endswith("02W")], [3, 2, 1])
        self.assertEqual(len(warnings), 1)
        self.assertIn("SLRF", warnings[0])


class FileNameTests(unittest.TestCase):
    def values(self, title, gender="MEN", **extra):
        return {
            "Titel": title,
            "Gender": gender,
            "Place": "Einsiedeln (SUI)",
            "Hill Size": 117,
            "Datum": date(2026, 9, 12),
            "Start Time": "13:30",
            "Finish Time": "14:23",
            **extra,
        }

    def test_examples(self):
        cases = {
            ("FIS CUP MEN", "MEN"): "M FC",
            ("FIS SKI JUMPING WORLD CUP", "WOMEN"): "W WC",
            ("FIS SKI JUMPING GRAND PRIX", "MEN"): "M GP",
            ("FIS SUMMER GRAND PRIX", "MIXED"): "A GP",
            ("FIS CONTINENTAL CUP", "MEN"): "M COC",
            ("FIS INTER-CONTINENTAL CUP", "WOMEN"): "W ICOC",
            ("FIS Inter Continental Cup", "WOMEN"): "W ICOC",
            ("ALPEN CUP", "MEN"): "M AC",
            ("FESA CUP", "WOMEN"): "W AC",
        }
        for (title, gender), code in cases.items():
            with self.subTest(title=title):
                name = competition_file_name(
                    [self.values(title, gender), self.values(title, gender, Datum=date(2026, 9, 13))]
                )
                self.assertEqual(name, f"2026-09-13 {code} Einsiedeln HS117")

    def test_unknown_type_is_reported(self):
        with self.assertRaises(RanglistenError):
            competition_file_name([self.values("FIS SOMETHING")])

    def test_different_competitions_are_reported(self):
        with self.assertRaises(RanglistenError):
            competition_file_name(
                [self.values("FIS CUP MEN"), self.values("FIS CUP MEN", gender="WOMEN")]
            )


class WorkbookTests(unittest.TestCase):
    def test_saves_competition_copy(self):
        with tempfile.TemporaryDirectory() as temporary_directory:
            output_file = Path(temporary_directory) / "latest event.xlsx"
            source_pdf = Path(temporary_directory) / "2027JP0281RLT.pdf"
            values = FileNameTests().values("FIS CUP MEN")
            with (
                patch("pdf_to_xlsx.pdf2xlsx.extract_data", return_value=values),
                patch(
                    "pdf_to_xlsx.pdf2xlsx.extract_results",
                    return_value=[athlete(1, **jump(1, 90.0, 50.0))],
                ),
            ):
                warnings = create_workbook([source_pdf], output_file)

            self.assertEqual(warnings, [])
            copy_file = Path(temporary_directory) / "2026-09-12 M FC Einsiedeln HS117.xlsx"
            self.assertTrue(copy_file.exists())
            workbook = load_workbook(copy_file)
            self.assertEqual(workbook.sheetnames, ["Notes", "Daten", "Ranglisten", "2027JP0281RLT"])
            worksheet = workbook["Ranglisten"]
            self.assertEqual([c.value for c in worksheet[1]],
                             [RANGLISTEN_HEADERS.get(name, name) for name in RANGLISTEN_COLUMNS])
            self.assertEqual(worksheet["AF2"].value, "2026-09-12 M FC Einsiedeln HS117 01T")
            self.assertEqual(worksheet["AJ2"].value, "2027JP0281RLT")
            self.assertEqual(worksheet["B2"].value, 1)  # Start_Order
            self.assertEqual(workbook["Notes"]["B6"].value, copy_file.name)
            workbook.close()


    def test_rl1_column_and_sheet_stand_before_rl(self):
        with tempfile.TemporaryDirectory() as temporary_directory:
            folder = Path(temporary_directory)
            output_file = folder / "latest event.xlsx"
            for name in (
                "2027JP0281RLT.pdf", "2027JP0281RL.pdf", "2027JP0281RL1.pdf",
                "2027JP0281SLR1.pdf", "2027JP0281SLRF.pdf",
            ):
                (folder / name).touch()
            event = FileNameTests().values("FIS CUP MEN")
            values = {
                "2027JP0281RLT.pdf": {**event, "Start Time": "13:30"},
                "2027JP0281RL.pdf": {**event, "Start Time": "16:00"},
                "2027JP0281RL1.pdf": {**event, "Start Time": "16:00"},
            }
            with (
                patch("pdf_to_xlsx.pdf2xlsx.extract_data", side_effect=lambda p: values[p.name]),
                patch(
                    "pdf_to_xlsx.pdf2xlsx.extract_results",
                    return_value=[athlete(1, Rank=1, Total=50.0, **jump(1, 90.0, 50.0, 1))],
                ),
                patch(
                    "pdf_to_xlsx.pdf2xlsx.extract_start_list",
                    return_value=[{"Start Order": 1, "Bib": 1, "Name": "ATHLETE 1"}],
                ),
            ):
                create_workbook(find_result_pdfs(folder), output_file)

            workbook = load_workbook(output_file)
            self.assertEqual(
                [c.value for c in workbook["Daten"][1]],
                ["pdf", "2027JP0281RLT", "2027JP0281RL1", "2027JP0281RL"],
            )
            self.assertEqual(
                workbook.sheetnames,
                [
                    "Notes", "Daten", "Ranglisten", "2027JP0281RLT", "2027JP0281SLR1", "2027JP0281RL1",
                    "2027JP0281SLRF", "2027JP0281RL"
                ],
            )
            workbook.close()


ARCHIVE = DATA_DIRECTORY / "pdf" / "archiv"


@unittest.skipUnless(ARCHIVE.exists(), "no archived FIS PDFs in the data folder")
class RealPdfTests(unittest.TestCase):
    def test_archived_events(self):
        for event in sorted(path for path in ARCHIVE.iterdir() if path.is_dir()):
            pdfs = find_result_pdfs(event)
            if not pdfs:
                continue
            with self.subTest(event=event.name), tempfile.TemporaryDirectory() as folder:
                warnings = create_workbook(pdfs, Path(folder) / "latest event.xlsx")
                self.assertEqual(warnings, [])
                copies = [p.name for p in Path(folder).glob("*.xlsx") if p.name != "latest event.xlsx"]
                self.assertEqual(len(copies), 1)
                workbook = load_workbook(Path(folder) / "latest event.xlsx")
                worksheet = workbook["Ranglisten"]
                self.assertEqual([c.value for c in worksheet[1]],
                                 [RANGLISTEN_HEADERS.get(name, name) for name in RANGLISTEN_COLUMNS])
                jump_id = RANGLISTEN_COLUMNS.index("JumpID")
                jump_numbers = []
                for row in worksheet.iter_rows(min_row=2, values_only=True):
                    if not jump_numbers or jump_numbers[-1] != row[jump_id]:
                        jump_numbers.append(row[jump_id])
                prefix = copies[0][: -len(".xlsx")]
                self.assertTrue(all(number.startswith(f"{prefix} ") for number in jump_numbers))
                self.assertEqual(
                    [int(number[-3:-1]) for number in jump_numbers],
                    list(range(1, len(jump_numbers) + 1)),
                )
                workbook.close()

    def test_start_lists(self):
        klingenthal = ARCHIVE / "2026-10-24 Klingenthal GPM HS140"
        if not klingenthal.exists():
            self.skipTest("Klingenthal archive missing")
        # Grand Prix: the first round starts with the highest bib.
        first = extract_start_list(klingenthal / "2027JP0278SLR1.pdf")
        self.assertEqual([row["Bib"] for row in first[:3]], [50, 49, 48])
        self.assertEqual(first[0]["Name"], "KALINICHENKO Vitaliy")
        final = extract_start_list(klingenthal / "2027JP0278SLRF.pdf")
        self.assertEqual([row["Bib"] for row in final[:4]], [46, 47, 31, 9])
        self.assertEqual(len(final), 30)
        for path in sorted(ARCHIVE.glob("*/*SLR[1F].pdf")):
            with self.subTest(pdf=path.name):
                rows = extract_start_list(path)
                self.assertEqual([row["Start Order"] for row in rows], list(range(1, len(rows) + 1)))


if __name__ == "__main__":
    unittest.main()
