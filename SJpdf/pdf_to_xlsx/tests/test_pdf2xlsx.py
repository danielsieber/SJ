from datetime import date
from io import StringIO
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from openpyxl import Workbook, load_workbook

from pdf_to_xlsx.pdf2xlsx import (
    create_workbook,
    default_pdf_directory,
    _first_round_path,
    find_result_pdfs,
    main,
)
from pdf_to_xlsx.pdf2xlsx_Daten import PdfParseError, extract_data_from_text, manual_hill_sizes


SAMPLE_TEXT = """\
FIS SKI JUMPING GRAND PRIX
7th Grand Prix Competition                                             FRI 23 OCT 2026
Klingenthal (GER)
Men Individual Large Hill                                                          Start Time:        17:01
Finish Time:       18:37
Results Official Training
Hill Data
HILL SIZE HS / (95%)                                         140m (133m)    Gate Factor                                                            7.67 points / m
K-POINT                                                       125m    Wind Factors - head / tail                                    10.80 / 16.20 points / m/s
METER VALUE                                                              1.8 points / m
"""

FIS_CUP_TEXT = """\
FIS CUP MEN
7th FIS Cup Competition                                                                   SAT 12 SEP 2026
Einsiedeln (SUI)                                                                                                                                                                    Start Time 16:00
LARGE HILL INDIVIDUAL                                                                                                 End Time 16:48
INTERMEDIATE RESULTS 1ST ROUND
Hill Data / Calculation
HILL-SIZE / (95%)                                         117m (111m)                                 GATE FACTOR                                                    6.32 points per m
K-POINT                                                    105m                             WIND FACTORS - HEAD / TAIL                            7.29 / 10.94 points per m/s
METER VALUE                                                        1.8 points per m
"""

INFORMATION_TEXT = """\
Competition / Weather Information
1st Round 16:00 - 16:48 0.00 12 85.64m sunny 18 0 57 -0.74 0.31 1.87
Second Round 17:08 - 17:30 0.00 13 86.34m sunny 18 0 56 -1.13 -0.08 0.46
3rd Round 18:00 - 18:20 -0.10 14 87.12m cloudy 10 -1 52 -0.60 0.20 0.90
Statistics
23 OCT 2026 / Klingenthal (GER) / 276
Data Service by Swiss Timing
"""

TRIAL_INFORMATION_TEXT = """\
Competition / Weather Information
Trial Round 14:30 - 15:24 0.00 10 85.64m sunny 18 0 59 -0.82 0.88 2.10
Statistics
"""

EWOXX_FOOTER_TEXT = """\
12 SEP 2026 / Einsiedeln (SUI) / 281
Timing and Data Service by EWOXX
fis-ski.com
------------------------------_73C1 v1.0 Report Created SAT 12 SEP 2026 15:24 Page 2 / 2
"""


class ExtractDataTests(unittest.TestCase):
    def test_extracts_general_data_and_hill_values(self):
        values = extract_data_from_text(SAMPLE_TEXT, "2027JP0276RLT")

        self.assertEqual(values["Titel"], "FIS SKI JUMPING GRAND PRIX")
        self.assertEqual(values["Typ"], "GRAND PRIX")
        self.assertEqual(values["Datum"], date(2026, 10, 23))
        self.assertEqual(values["Start Time"], "17:01")
        self.assertEqual(values["Finish Time"], "18:37")
        self.assertEqual(values["Competition"], "7th Grand Prix Competition")
        self.assertEqual(values["Place"], "Klingenthal (GER)")
        self.assertEqual(values["Hill"], "Individual Large Hill")
        self.assertEqual(values["Gender"], "MEN")
        self.assertEqual(values["Rangliste"], "Results Official Training")
        self.assertEqual(values["Hill Size"], 140)
        self.assertEqual(values["HS 95%"], 133)
        self.assertEqual(values["K-Punkt"], 125)
        self.assertEqual(values["Meter Value"], 1.8)
        self.assertEqual(values["Gate Factor"], 7.67)
        self.assertEqual(values["HWC"], 10.8)
        self.assertEqual(values["TWC"], 16.2)

    def test_type_removes_sport_words_and_gender(self):
        text = SAMPLE_TEXT.replace(
            "FIS SKI JUMPING GRAND PRIX",
            "FIS CONTINENTAL CUP SKI JUMPING MEN",
        )
        self.assertEqual(
            extract_data_from_text(text)["Typ"],
            "CONTINENTAL CUP",
        )

    def test_fis_cup_header_without_colons(self):
        values = extract_data_from_text(FIS_CUP_TEXT, "2027JP0281RL")

        self.assertEqual(values["Titel"], "FIS CUP MEN")
        self.assertEqual(values["Typ"], "FIS CUP")
        self.assertEqual(values["Datum"], date(2026, 9, 12))
        self.assertEqual(values["Start Time"], "16:00")
        self.assertEqual(values["Finish Time"], "16:48")
        self.assertEqual(values["Competition"], "7th FIS Cup Competition")
        self.assertEqual(values["Place"], "Einsiedeln (SUI)")
        self.assertEqual(values["Hill"], "LARGE HILL INDIVIDUAL")
        self.assertEqual(values["Gender"], "MEN")
        self.assertEqual(values["Rangliste"], "INTERMEDIATE RESULTS 1ST ROUND")

    def test_hill_size_without_hs_label_and_with_hyphen(self):
        values = extract_data_from_text(FIS_CUP_TEXT, "2027JP0281RL")

        self.assertEqual(values["Hill Size"], 117)
        self.assertEqual(values["HS 95%"], 111)

    def test_hill_size_with_original_label_format(self):
        text = FIS_CUP_TEXT.replace(
            "HILL-SIZE / (95%)",
            "HILL SIZE HS / (95%)",
        )
        values = extract_data_from_text(text, "2027JP0281RL")

        self.assertEqual(values["Hill Size"], 117)
        self.assertEqual(values["HS 95%"], 111)

    def test_hill_size_label_can_vary_between_hill_and_95_percent(self):
        text = FIS_CUP_TEXT.replace(
            "HILL-SIZE / (95%)",
            "HILL DIMENSION / (95%)",
        )
        values = extract_data_from_text(text, "2027JP0281RL")

        self.assertEqual(values["Hill Size"], 117)
        self.assertEqual(values["HS 95%"], 111)

    def test_missing_optional_fields_are_blank(self):
        values = extract_data_from_text(
            "FIS SKI JUMPING GRAND PRIX\nResults Qualification\n"
        )
        self.assertIsNone(values["Datum"])
        self.assertIsNone(values["Hill Size"])
        self.assertIsNone(values["Gender"])

    def test_pdf_without_text_is_reported(self):
        with self.assertRaises(PdfParseError):
            extract_data_from_text("  \n ")

    def test_hill_data_of_local_organisers(self):
        values = extract_data_from_text(
            "ZAKOPANE JUMPING HILLS\nFIS CUP\nHill Size (95%)\n105m (99.5m)\nK-Point\n95m\n"
            "Metre value\n2.0 points per m\n"
        )
        self.assertEqual(
            (values["Hill Size"], values["HS 95%"], values["K-Punkt"], values["Meter Value"]),
            (105, 99.5, 95, 2),
        )

    def test_hill_size_layouts_2015_to_2024(self):
        for line, expected in (
            # Swiss Timing 2015
            ("A OUNILA Tiiu (ITA)   Hill Size HS / (95%)   134 m / (127 m)", (134, 127)),
            # Swiss Timing 2016-2021, without 95%
            ("A MALEC Pascal (FRA)   HILL SIZE HS   140m", (140, None)),
            # Alpen Cup Oberwiesenthal 2024
            ("Hill Size / 95 %:   105m /99m   Air Temperature 12 C", (105, 99)),
        ):
            with self.subTest(line=line):
                values = extract_data_from_text(
                    "FIS SKI JUMPING GRAND PRIX\nWisla (POL)\nLarge Hill Individual\n"
                    f"SAT 1 AUG 2015\n{line}\nK-Point   120 m\n"
                )
                self.assertEqual((values["Hill Size"], values["HS 95%"]), expected)

    def test_manual_hill_sizes(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "hill_size_manual.csv"
            path.write_text("Codex;Hill Size;Grund\n2016JP3746;45;CHI\nbad;x;\n", encoding="utf-8")
            self.assertEqual(manual_hill_sizes(path), {"2016JP3746": 45})
        # every codex of the file in the repository is valid
        self.assertTrue(all(size > 0 for size in manual_hill_sizes().values()))
        self.assertEqual(manual_hill_sizes().get("2016JP3746"), 45)

    def test_dates_of_local_organisers(self):
        for text, expected in (
            ("FESA ALPEN CUP SKI JUMPING MEN\nHinterzarten (GER)\n15.03.2026\n", date(2026, 3, 15)),
            ("FESA SJ GAMES Youth II\nOberwiesenthal\n26th October 2024\n", date(2024, 10, 26)),
            ("OPA Alpencup Spezialsprunglauf Herren\n23.Januar 2021\n", date(2021, 1, 23)),
            ("O F F I C I A L R E S U L T S\nErstellt am: 20.09.25 12:25\n", date(2025, 9, 20)),
        ):
            with self.subTest(text=text):
                self.assertEqual(extract_data_from_text(text)["Datum"], expected)

    def test_place_of_local_organisers(self):
        values = extract_data_from_text(
            "FESA ALPEN CUP SKI JUMPING MEN\n 15th Alpen Cup Competition\nHinterzarten (GER)\n"
            "NORMAL HILL INDIVIDUAL\n15.03.2026\nTD:\nHIRSCH Volkmar (GER)\n"
        )
        self.assertEqual((values["Place"], values["Hill"]), ("Hinterzarten (GER)", "NORMAL HILL INDIVIDUAL"))

    def test_title_without_fis(self):
        values = extract_data_from_text(
            "FESA ALPEN CUP SKI JUMPING WOMEN\n11th Alpen Cup Competition\nSAT 17 FEB 2024\n"
        )
        self.assertEqual(values["Titel"], "FESA ALPEN CUP SKI JUMPING WOMEN")
        self.assertEqual(values["Gender"], "WOMEN")

    def test_extracts_information_and_footer(self):
        values = extract_data_from_text(SAMPLE_TEXT + INFORMATION_TEXT)

        self.assertEqual(values["DG 1"], "1st Round")
        self.assertEqual(values["Start Time 1"], "16:00")
        self.assertEqual(values["End Time 1"], "16:48")
        self.assertEqual(values["Wind 1"], 0)
        self.assertEqual(values["Base Gate 1"], 12)
        self.assertEqual(values["Length 1"], 85.64)
        self.assertEqual(values["Wheater 1"], "sunny")
        self.assertEqual(values["Temp Air 1"], 18)
        self.assertEqual(values["Temp Track 1"], 0)
        self.assertEqual(values["Humidity 1"], 57)
        self.assertEqual(values["DG 2"], "Second Round")
        self.assertEqual(values["Length 2"], 86.34)
        self.assertEqual(values["DG 3"], "3rd Round")
        self.assertEqual(values["Wind 3"], -0.1)
        self.assertEqual(values["Length 3"], 87.12)
        self.assertEqual(values["Footer Datum"], "23 OCT 2026")
        self.assertEqual(values["Footer Ort"], "Klingenthal (GER)")
        self.assertEqual(values["Footer Codex"], "276")

    def test_extracts_trial_round_information(self):
        values = extract_data_from_text(SAMPLE_TEXT + TRIAL_INFORMATION_TEXT)

        self.assertEqual(values["DG 1"], "Trial Round")
        self.assertEqual(values["Start Time 1"], "14:30")
        self.assertEqual(values["End Time 1"], "15:24")
        self.assertEqual(values["Wind 1"], 0)
        self.assertEqual(values["Base Gate 1"], 10)
        self.assertEqual(values["Length 1"], 85.64)
        self.assertEqual(values["Wheater 1"], "sunny")
        self.assertEqual(values["Temp Air 1"], 18)
        self.assertEqual(values["Temp Track 1"], 0)
        self.assertEqual(values["Humidity 1"], 59)

    def test_extracts_start_and_finish_weather_values(self):
        # World Cup (Swiss Timing): air, track and humidity as start / finish.
        text = SAMPLE_TEXT + """Competition / Weather Information
1st Round 15:47 - 16:32 0.00 17 84.04m Clear Night -11.0 / -11.0 -8.4 / -8.4 85 / 85 -0.97 0.02 -0.33
2nd Round 16:48 - 17:36 0.00 14 82.34m Clear Night -12.0 / -13.0 -8.4 / -8.4 92 / 85 -0.79 0.02 -0.27
Statistics
"""
        values = extract_data_from_text(text)

        self.assertEqual(values["Wheater 1"], "Clear Night")
        self.assertEqual((values["Temp Air 1"], values["Temp Track 1"], values["Humidity 1"]), (-11, -8.4, 85))
        self.assertEqual((values["Start Time 2"], values["Wheater 2"], values["Temp Air 2"], values["Humidity 2"]),
                         ("16:48", "Clear Night", -12, 92))

    def test_extracts_weather_without_track_column(self):
        # Grand Prix Klingenthal: AIR, no TRACK; the second pair is the humidity.
        text = SAMPLE_TEXT + """Competition / Weather Information
TIME BASE VALUES WEATHER TEMP. START / FINISH [°C] HUMIDITY [%] TAN. WIND [m/s] WIND GATE LENGTH AIR MIN. MAX. AVG.
1st Round 17:01 - 17:45 0.00 12 85.15m Mostly cloudy 11.9 / 8.9 66 / 66 -0.27 1.22 0.62
Statistics
"""
        values = extract_data_from_text(text)

        self.assertEqual(values["Wheater 1"], "Mostly cloudy")
        self.assertEqual((values["Temp Air 1"], values["Temp Track 1"], values["Humidity 1"]), (11.9, None, 66))

    def test_extracts_weather_with_missing_humidity(self):
        # Grand Prix Rasnov: the humidity as "- / -".
        text = SAMPLE_TEXT + """Competition / Weather Information
TIME BASE VALUES WEATHER TEMP. START / FINISH [°C] HUMIDITY [%] TAN. WIND [m/s] WIND GATE LENGTH AIR MIN. MAX. AVG.
1st Round 10:30 - 11:02 0.00 18 78.33m Few clouds 18.3 / 18.8 - / - 0.79 2.16 1.53
Statistics
"""
        values = extract_data_from_text(text)

        self.assertEqual(values["Wheater 1"], "Few clouds")
        self.assertEqual((values["Temp Air 1"], values["Temp Track 1"], values["Humidity 1"]), (18.3, None, None))

    def test_trial_round_does_not_overwrite_first_round(self):
        text = SAMPLE_TEXT + """\
Competition / Weather Information
1st Round 16:00 - 16:48 0.00 12 85.64m sunny 18 0 57 -0.74 0.31 1.87
Trial Round 14:30 - 15:24 0.00 10 84.10m sunny 18 0 59 -0.82 0.88 2.10
Statistics
"""
        values = extract_data_from_text(text)

        self.assertEqual(values["DG 1"], "1st Round")
        self.assertEqual(values["Start Time 1"], "16:00")
        self.assertEqual(values["Base Gate 1"], 12)

    def test_extracts_ewoxx_footer_format(self):
        values = extract_data_from_text(SAMPLE_TEXT + EWOXX_FOOTER_TEXT)

        self.assertEqual(values["Footer Datum"], "12 SEP 2026")
        self.assertEqual(values["Footer Ort"], "Einsiedeln (SUI)")
        self.assertEqual(values["Footer Codex"], "281")


class SponsorTitleTests(unittest.TestCase):
    def test_sponsor_before_fis_is_not_part_of_the_title(self):
        values = extract_data_from_text(
            "VIESSMANN FIS SKI JUMPING WORLD CUP\n"
            "12th World Cup Competition   FRI 19 DEC 2025\n"
            "Engelberg (SUI)   Start Time Trial 11:00\n"
            "HILL SIZE HS / (95%)   140m (133m)\n",
            "2026JP3096RLQ.pdf",
        )
        self.assertEqual(values["Titel"], "FIS SKI JUMPING WORLD CUP")
        self.assertEqual(values["Typ"], "WORLD CUP")
        self.assertEqual(values["Hill Size"], 140)
        self.assertEqual(values["Place"], "Engelberg (SUI)")


class WorkbookTests(unittest.TestCase):
    def setUp(self):
        results_patcher = patch("pdf_to_xlsx.pdf2xlsx.extract_results", return_value=[])
        self.extract_results = results_patcher.start()
        self.addCleanup(results_patcher.stop)

    def test_only_supported_pdf_suffixes_are_selected(self):
        with tempfile.TemporaryDirectory() as temporary_directory:
            pdf_directory = Path(temporary_directory)
            for name in (
                "2027JP0372RL.pdf",
                "2027JP0372RLT.pdf",
                "2027JP0372RLQ.pdf",
                "2027JP0372RTRIA.pdf",
                "2027JP0372SLQ.pdf",
                "otherRL.pdf",
            ):
                (pdf_directory / name).touch()

            self.assertEqual(
                [path.name for path in find_result_pdfs(pdf_directory)],
                [
                    "2027JP0372RL.pdf",
                    "2027JP0372RLQ.pdf",
                    "2027JP0372RLT.pdf",
                    "2027JP0372RTRIA.pdf",
                ],
            )

    def test_rl2_without_rl_is_the_final_result(self):
        # Lake Placid 2025, Wisla 2015: the final results are named RL2, there is no RL.
        with tempfile.TemporaryDirectory() as temporary_directory:
            pdf_directory = Path(temporary_directory)
            for name in ("2025JP3053RL1.pdf", "2025JP3053RL2.pdf", "2027JP0372RL.pdf", "2027JP0372RL2.pdf"):
                (pdf_directory / name).touch()
            self.assertEqual([path.name for path in find_result_pdfs(pdf_directory)],
                             ["2025JP3053RL2.pdf", "2027JP0372RL.pdf"])
            self.assertEqual(_first_round_path(pdf_directory / "2025JP3053RL2.pdf").name, "2025JP3053RL1.pdf")

    def test_rl2_without_jumps_leaves_rl1_alone(self):
        # YOG Les Tuffes 2020, Nordic mixed team: RL2 is the cross-country result,
        # the ski jumping round is RL1 alone.
        import pymupdf
        from pdf_to_xlsx.pdf2xlsx import _alone_first_round

        def pdf(path, text):
            document = pymupdf.open()
            document.new_page().insert_text((50, 50), text)
            document.save(path)
            document.close()

        with tempfile.TemporaryDirectory() as temporary_directory:
            pdf_directory = Path(temporary_directory)
            pdf(pdf_directory / "2020JP3285RL1.pdf", "Ski Jumping Competition Round DISTANCE")
            pdf(pdf_directory / "2020JP3285RL2.pdf", "Cross-Country Team Time Behind")
            self.assertEqual([path.name for path in find_result_pdfs(pdf_directory)], ["2020JP3285RL1.pdf"])
            self.assertTrue(_alone_first_round(pdf_directory / "2020JP3285RL1.pdf"))
            pdf(pdf_directory / "2020JP3285RL2.pdf", "Official Results DISTANCE")
            self.assertEqual([path.name for path in find_result_pdfs(pdf_directory)], ["2020JP3285RL2.pdf"])
            self.assertFalse(_alone_first_round(pdf_directory / "2020JP3285RL1.pdf"))

    def test_only_supported_pdfs_in_input_folder_are_found(self):
        with tempfile.TemporaryDirectory() as temporary_directory:
            pdf_directory = Path(temporary_directory)
            event_directory = pdf_directory / "2026-09-13 Einsiedeln FCM"
            event_directory.mkdir()
            (pdf_directory / "2027JP0373RL.pdf").touch()
            (event_directory / "2027JP0372RL.pdf").touch()
            (event_directory / "2027JP0372RL1.pdf").touch()

            self.assertEqual(
                [path.name for path in find_result_pdfs(pdf_directory)],
                ["2027JP0373RL.pdf"],
            )

    def test_default_input_uses_shared_data_directory(self):
        from sj_paths import DATA_DIRECTORY

        self.assertEqual(default_pdf_directory(), DATA_DIRECTORY / "pdf")

    def test_workbook_uses_pdf_columns_and_date_format(self):
        with tempfile.TemporaryDirectory() as temporary_directory:
            output_file = Path(temporary_directory) / "results.xlsx"
            workbook = Workbook()
            workbook.active.title = "Daten"
            workbook["Daten"]["A1"] = "existing field"
            workbook["Daten"]["B1"] = "old PDF"
            workbook.create_sheet("Old results")
            workbook.save(output_file)
            workbook.close()

            source_pdf = Path(temporary_directory) / "2027JP0276RLT.pdf"

            from unittest.mock import patch

            with patch(
                "pdf_to_xlsx.pdf2xlsx.extract_data",
                return_value=extract_data_from_text(SAMPLE_TEXT),
            ):
                create_workbook([source_pdf], output_file)

            workbook = load_workbook(output_file, data_only=True)
            self.assertEqual(workbook.sheetnames, ["Notes", "Daten", "Ranglisten", "2027JP0276RLT"])
            worksheet = workbook["Daten"]
            self.assertEqual(worksheet["A1"].value, "pdf")
            self.assertEqual(worksheet["B1"].value, "2027JP0276RLT")
            self.assertEqual(worksheet["A2"].value, "FIS Resultate")
            self.assertEqual(worksheet["A3"].value, "Titel")
            self.assertEqual(worksheet["B3"].value, "FIS SKI JUMPING GRAND PRIX")
            self.assertEqual(worksheet["A5"].value, "Datum")
            self.assertEqual(worksheet["B5"].number_format, "yyyy-mm-dd")
            self.assertEqual(worksheet["A21"].value, "Pts / Gate DGW")
            self.assertEqual(worksheet["A22"].value, "DG 1")
            self.assertEqual(worksheet["A27"].value, "Length 1")
            self.assertEqual(worksheet["A52"].value, "Footer Datum")
            self.assertEqual(worksheet["A54"].value, "Footer Codex")
            self.assertEqual(worksheet["A1"].alignment.horizontal, "left")
            self.assertEqual(worksheet["B5"].alignment.horizontal, "left")
            self.assertEqual(worksheet["A12"].font.color.rgb, "FF0000FF")
            self.assertEqual(worksheet["B12"].font.color.rgb, "FF0000FF")
            self.assertEqual(worksheet["A13"].value, "PDF readable")
            self.assertEqual(worksheet["B13"].value, "yes")
            self.assertEqual(worksheet.freeze_panes, "B14")
            for row in (22, 32, 42, 52):
                self.assertEqual(worksheet.cell(row=row, column=1).fill.fgColor.rgb, "FFD9D9D9")
            self.assertEqual(worksheet.max_column, 2)
            workbook.close()

    def test_pdf_columns_are_sorted_by_date_and_start_time(self):
        with tempfile.TemporaryDirectory() as temporary_directory:
            output_file = Path(temporary_directory) / "results.xlsx"
            source_pdfs = [
                Path(temporary_directory) / "later.pdf",
                Path(temporary_directory) / "earlier-time.pdf",
                Path(temporary_directory) / "earlier-date.pdf",
                Path(temporary_directory) / "missing-date.pdf",
            ]
            values_by_name = {
                "later.pdf": {"Datum": date(2026, 9, 12), "Start Time": "16:00"},
                "earlier-time.pdf": {"Datum": date(2026, 9, 12), "Start Time": "08:30"},
                "earlier-date.pdf": {"Datum": date(2026, 9, 11), "Start Time": "20:00"},
                "missing-date.pdf": {"Datum": None, "Start Time": "07:00"},
            }

            with patch(
                "pdf_to_xlsx.pdf2xlsx.extract_data",
                side_effect=lambda path: values_by_name[path.name],
            ):
                create_workbook(source_pdfs, output_file)

            workbook = load_workbook(output_file, data_only=True)
            self.assertEqual(
                [workbook["Daten"].cell(row=1, column=column).value for column in range(2, 6)],
                ["earlier-date", "earlier-time", "later", "missing-date"],
            )
            workbook.close()

    def test_no_matching_pdfs_still_clears_old_sheets_and_columns(self):
        with tempfile.TemporaryDirectory() as temporary_directory:
            output_file = Path(temporary_directory) / "results.xlsx"
            workbook = Workbook()
            workbook.active.title = "Daten"
            workbook["Daten"]["A1"] = "keep"
            workbook["Daten"]["B1"] = "remove"
            workbook.create_sheet("Old results")
            workbook.save(output_file)
            workbook.close()

            with self.assertRaises(FileNotFoundError):
                create_workbook([], output_file)

            workbook = load_workbook(output_file, data_only=True)
            self.assertEqual(workbook.sheetnames, ["Notes", "Daten"])
            self.assertEqual(workbook["Daten"]["A1"].value, "keep")
            self.assertEqual(workbook["Daten"].max_column, 1)
            workbook.close()

    def test_main_saves_workbook_only_once(self):
        with tempfile.TemporaryDirectory() as temporary_directory:
            root = Path(temporary_directory)
            output_file = root / "results.xlsx"
            pdf_dir = root / "pdf"
            pdf_dir.mkdir()
            (pdf_dir / "2027JP0276RLT.pdf").write_bytes(b"%PDF")
            original_save = Workbook.save
            saves = []

            def counting_save(workbook, filename):
                saves.append(filename)
                original_save(workbook, filename)

            with (
                patch(
                    "pdf_to_xlsx.pdf2xlsx.extract_data",
                    return_value={"Titel": "FIS SKI JUMPING GRAND PRIX"},
                ),
                patch.object(Workbook, "save", counting_save),
            ):
                result = main(["--pdf-dir", str(pdf_dir), "--output", str(output_file)])

            self.assertEqual(result, 0)
            self.assertEqual(len(saves), 1)

    def test_unavailable_fields_have_light_red_background(self):
        with tempfile.TemporaryDirectory() as temporary_directory:
            output_file = Path(temporary_directory) / "results.xlsx"
            source_pdf = Path(temporary_directory) / "2027JP0276RLT.pdf"

            with patch(
                "pdf_to_xlsx.pdf2xlsx.extract_data",
                return_value={"Titel": "FIS SKI JUMPING GRAND PRIX"},
            ):
                create_workbook([source_pdf], output_file)

            workbook = load_workbook(output_file)
            worksheet = workbook["Daten"]
            self.assertEqual(worksheet["B3"].value, "FIS SKI JUMPING GRAND PRIX")
            self.assertIsNone(worksheet["B3"].fill.fill_type)
            self.assertIsNone(worksheet["B4"].value)
            self.assertEqual(worksheet["B4"].fill.fill_type, "solid")
            self.assertEqual(worksheet["B4"].fill.fgColor.rgb, "FFFFC7CE")
            workbook.close()

    def test_startup_clears_workbook_before_input_directory_check(self):
        with tempfile.TemporaryDirectory() as temporary_directory:
            root = Path(temporary_directory)
            output_file = root / "results.xlsx"
            workbook = Workbook()
            workbook.active.title = "Daten"
            workbook["Daten"]["A1"] = "keep"
            workbook["Daten"]["B1"] = "remove"
            workbook.create_sheet("Old results")
            workbook.save(output_file)
            workbook.close()
            error_output = StringIO()

            with patch("pdf_to_xlsx.pdf2xlsx.sys.stderr", error_output):
                result = main(
                    ["--pdf-dir", str(root / "missing"), "--output", str(output_file)]
                )

            self.assertEqual(result, 1)
            workbook = load_workbook(output_file, data_only=True)
            self.assertEqual(workbook.sheetnames, ["Notes", "Daten"])
            self.assertEqual(workbook["Daten"]["A1"].value, "keep")
            self.assertEqual(workbook["Daten"].max_column, 1)
            workbook.close()

    def test_locked_output_reports_how_to_fix_permission_error(self):
        error_output = StringIO()
        with (
            patch("pdf_to_xlsx.pdf2xlsx.reset_workbook"),
            patch("pdf_to_xlsx.pdf2xlsx.find_result_pdfs", return_value=[Path("sample.pdf")]),
            patch(
                "pdf_to_xlsx.pdf2xlsx.create_workbook",
                side_effect=PermissionError(13, "Permission denied"),
            ),
            patch("pdf_to_xlsx.pdf2xlsx.sys.stderr", error_output),
        ):
            result = main(["--pdf-dir", ".", "--output", "locked.xlsx"])

        self.assertEqual(result, 1)
        self.assertIn("Close the workbook in Excel", error_output.getvalue())
        self.assertIn("locked.xlsx", error_output.getvalue())


if __name__ == "__main__":
    unittest.main()


class PartlyReadableTests(unittest.TestCase):
    """One unreadable PDF does not stop the others: Ranglisten is built from
    the readable PDFs, Notes lists which PDFs were read and which not."""

    def test_unreadable_pdfs_are_left_out(self):
        from pdf_to_xlsx.pdf2xlsx_Resultate import ResultsParseError

        def results(path):
            if path.stem.endswith("RL"):
                raise ResultsParseError(f"{path.name}: result check failed")
            return []

        def data(path):
            if path.stem.endswith("RLQ"):
                raise PdfParseError(f"{path.name}: no text")
            return extract_data_from_text(SAMPLE_TEXT)

        with tempfile.TemporaryDirectory() as temporary_directory:
            folder = Path(temporary_directory)
            output_file = folder / "results.xlsx"
            pdfs = [folder / f"2027JP0276{suffix}.pdf" for suffix in ("RLT", "RLQ", "RL")]
            with (
                patch("pdf_to_xlsx.pdf2xlsx.extract_data", side_effect=data),
                patch("pdf_to_xlsx.pdf2xlsx.extract_results", side_effect=results),
            ):
                warnings = create_workbook(pdfs, output_file, None, competition="Test", save_copy=False)

            self.assertIn("2027JP0276RLQ.pdf: no text", warnings)
            self.assertTrue(any("without the PDFs that could not be read" in w for w in warnings))
            workbook = load_workbook(output_file)
            self.assertNotIn("not created", str(workbook["Ranglisten"]["A1"].value))
            self.assertNotIn("2027JP0276RLQ", workbook.sheetnames)
            notes = workbook["Notes"]
            rows = {notes.cell(row=row, column=1).value: notes.cell(row=row, column=2) for row in range(3, 11)}
            self.assertEqual(rows["Anzahl PDFs"].value, 3)
            self.assertEqual(rows["Gelesen"].value, "1: 2027JP0276RLT")
            self.assertEqual(rows["Nicht gelesen"].value, "2: 2027JP0276RLQ, 2027JP0276RL")
            self.assertEqual(rows["Nicht gelesen"].fill.fgColor.rgb, "FFFFC7CE")
            daten = workbook["Daten"]
            readable = {daten.cell(row=1, column=c).value: daten.cell(row=13, column=c).value for c in range(2, daten.max_column + 1)}
            self.assertEqual(daten["A13"].value, "PDF readable")
            self.assertEqual(readable, {"2027JP0276RLT": "yes", "2027JP0276RL": "no"})
            workbook.close()

    def test_no_readable_pdf_raises(self):
        with tempfile.TemporaryDirectory() as temporary_directory:
            folder = Path(temporary_directory)
            with patch("pdf_to_xlsx.pdf2xlsx.extract_data", side_effect=PdfParseError("x.pdf: no text")):
                with self.assertRaises(PdfParseError):
                    create_workbook([folder / "2027JP0276RL.pdf"], folder / "out.xlsx", None)


class OldSwissTimingHeaderTests(unittest.TestCase):
    def test_place_above_the_date_line(self):
        # Until 2023 the place stands above the date; below it the start list
        # begins with a club 'ASVOE Nordic Team Salzkammergut (NTS)'.
        values = extract_data_from_text(
            "FIS Continental Cup Ski Jumping Men\n5th Continental Cup Competition\n"
            "Engelberg (SUI)\nLARGE HILL INDIVIDUAL TUE 27 DEC 2022\nSTART: 15:45\n"
            "STARTLIST 1ST ROUND\nSTEINER Maximilian ASVOE Nordic Team Salzkammergut (NTS)\n"
            "Hill Size / (95%) 140 m (133.0 m)\n"
        )
        self.assertEqual(values["Place"], "Engelberg (SUI)")
        self.assertEqual(values["Competition"], "5th Continental Cup Competition")
        self.assertEqual(values["Hill"], "LARGE HILL INDIVIDUAL")
        self.assertEqual(values["Gender"], "MEN")

    def test_universiade_without_place_is_not_an_official(self):
        # Almaty 2017: no 'Place (KAZ)' in the header, only the jury list.
        jury = (
            "Jury / Competition Management Judges Hill Data / Calculation\n"
            "FIS Technical Delegate (TD) JELENSKY Jan (SVK) A STAHLHUT Erik (GER) Hill Size HS (95%) 106m (100.5m)\n"
            "FISU Technical Delegate GANZENHUBER Paul (AUT)\n"
        )
        for head in ("Mixed Team\n1st Round\nSAT 4 FEB 2017\nStart Time 18:04 / End Time 18:55\nUnofficial Results\n",
                     "Mixed Team\nSAT 4 FEB 2017\nStart Time 18:04 / End Time 19:35\nResults\n"):
            values = extract_data_from_text("Sunkar International Ski Jumping Complex Ski Jumping\n" + head + jury)
            self.assertIsNone(values["Place"])
            self.assertEqual(values["Hill Size"], 106)


class HeadGenderTests(unittest.TestCase):
    def test_gender_from_title_lines(self):
        from pdf_to_xlsx.pdf2xlsx_Daten import _parse_hill_and_gender

        head = ["FIS Nordic Junior World Ski Championships", "Ski Jumping Ladies", "Rasnov (ROU)"]
        self.assertEqual(_parse_hill_and_gender("NORMAL HILL INDIVIDUAL", head[0], head)[1], "WOMEN")
        self.assertEqual(_parse_hill_and_gender("MEDIUM HILL", "OPA Games", ["OPA Games", "Girls Younger"])[1], "WOMEN")
        # No gender printed (competitions of men, some of women): unknown.
        self.assertIsNone(_parse_hill_and_gender("NORMAL HILL INDIVIDUAL", "FIS Cup", ["FIS Cup", "Kranj (SLO)"])[1])


class SkiBrandTests(unittest.TestCase):
    def test_brand_by_jumper_not_by_bib_of_another_round(self):
        # Training: other bibs than the competition; only the competition start
        # list has the column SKI BRAND. Bib 27 in training is not bib 27 later.
        from pdf_to_xlsx import pdf2xlsx as module
        lists = {"2027JP0388SLR1": [{"Bib": 27, "Name": "ZHEN Weijie", "Ski Brand": "Slatnar"},
                                    {"Bib": 6, "Name": "SIEBER Marius", "Ski Brand": None},
                                    {"Bib": 3, "Name": "WOLNY Jakub", "Ski Brand": "Fischer"}]}
        rows = [{"Name": "SIEBER Marius", "Bib": 27, "PDF": "2027JP0388RLT", "Source_SL": "2027JP0388SLT"},
                {"Name": "ZHEN Weijie", "Bib": 3, "PDF": "2027JP0388RLT", "Source_SL": "2027JP0388SLT"},
                {"Name": "WOLNY Jakub", "Bib": "3", "PDF": "2027JP0388RL1", "Source_SL": "2027JP0388SLR1"}]
        with tempfile.TemporaryDirectory() as folder:
            for stem in ("2027JP0388SLT", "2027JP0388SLR1"):
                (Path(folder) / f"{stem}.pdf").write_bytes(b"")
            brands = lambda path: {r["Bib"]: r["Ski Brand"] for r in lists.get(path.stem, []) if r["Ski Brand"]}
            with patch.object(module, "ski_brands", brands), \
                 patch.object(module, "extract_start_list", lambda path: lists.get(path.stem, [])):
                module._add_ski_brands(rows, [Path(folder)])
        self.assertEqual([row["Ski Brand"] for row in rows], [None, "Slatnar", "Fischer"])
