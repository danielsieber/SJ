from datetime import date, time
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from openpyxl import Workbook, load_workbook

from pdf_to_xlsx.pdf2xlsx import create_workbook
from pdf_to_xlsx.pdf2xlsx_Listen import (
    Jumper,
    ListenError,
    SjListen,
    hill_name,
    read_sj_listen,
)
from pdf_to_xlsx.pdf2xlsx_Notes import WARNING_FILL

FIS_CODE_HEADERS = ["FISpage_Code", "FISpage_NSA", "FISpage_Name", "FISpage_Vorname", "WISpage_Gender",
                    "FISpage_DoB", "FISpage_JG", "FISpage_Club", "JumperID"]


def write_listen(path: Path, jumpers=(), hills=()) -> Path:
    """A small SJ-Listen workbook with the layout of SJ-Listen.xlsm; jumpers
    are (FIS code, NSA, surname, first name, gender)."""
    workbook = Workbook()
    sheet = workbook.active
    sheet.title = "FIS_Code"
    sheet.append(FIS_CODE_HEADERS)
    for code, nsa, surname, first_name, gender in jumpers:
        sheet.append([code, nsa, surname, first_name, gender, None, None, None,
                      f"{nsa} {surname} {first_name} ({code})"])
    sheet = workbook.create_sheet("Liste_Schanzen_ID")
    sheet["A1"] = "Schanzenverzeichnis"
    for _ in range(8):
        sheet.append([])
    sheet.append(["SchanzenID_pdf", "SchanzenID", "HS", "95%", "K", "Pts./m", "Headwind \nPts./m/s",
                  "Tailwind \nPts./m/s", "Gate \nFactor \nPts./m", "Pts / Gate \nfür DGW"])
    for hill in hills:  # (SchanzenID, dgw) or (SchanzenID_pdf, SchanzenID, dgw)
        pdf_id, hill_id, dgw = hill if len(hill) == 3 else (hill[0], *hill)
        sheet.append([pdf_id, hill_id, None, None, None, None, None, None, None, dgw])
    workbook.save(path)
    workbook.close()
    return path


def daten_values():
    return {
        "Titel": "FIS CUP MEN",
        "Gender": "MEN",
        "Place": "Einsiedeln (SUI)",
        "Hill Size": 117,
        "TWC": 10.94,
        "Datum": date(2026, 9, 12),
        "DG 1": "1st Round",
        "Start Time 1": "13:30",
        "End Time 1": "14:23",
    }


class RuleTests(unittest.TestCase):
    def test_fis_code_of_a_name_as_listed(self):
        listen = SjListen(jumpers=[
            Jumper(8091, "STEINBERGER Simon", "AUT"),
            Jumper(220365, "DEL BIANCO Lucrezia", "ITA"),
            Jumper(1, "DESCOMBES SEVOIE Vincent", "FRA"),
            Jumper(2, "DESCOMBES SEVOIE Louison", "FRA"),
        ])
        code = listen.fis_code_of_name
        self.assertEqual(code("DEL BIANCO Lucrezia", "ITA"), 220365)
        self.assertEqual(code("descombes  sevoie louison", "fra"), 2)
        self.assertIsNone(code("STEINBERG Simon", "AUT"))  # other surname
        self.assertIsNone(code("DESCOMBES SEVOIE Marie", "FRA"))
        self.assertIsNone(code("MUSTER Hans", "SUI"))
        self.assertEqual(listen.by_fis_code("8091").name, "STEINBERGER Simon")
        self.assertIsNone(listen.by_fis_code(9999))

    def test_first_names_transcribed_otherwise_and_second_surname(self):
        listen = SjListen(jumpers=[
            Jumper(6596, "KUSTOVA Aleksandra", "RUS"),
            Jumper(2024, "KIM Hyunki", "KOR"),
            Jumper(2813, "VASSILIEV Dmitriy", "RUS"),
            Jumper(6645, "KLIMOV Evgenii", "RUS"),
            Jumper(7914, "HOFER-ZAUNER Michael", "AUT"),
            Jumper(6085, "HOFER Thomas", "AUT"),
            Jumper(7669, "KRAMER Marita", "AUT"),
        ])
        code = listen.fis_code_of_name
        self.assertEqual(code("KUSTOVA Alexandra", "RUS"), 6596)
        self.assertEqual(code("KIM Hyun-Ki", "KOR"), 2024)
        self.assertEqual(code("VASSILIEV Dimitry", "RUS"), 2813)
        self.assertEqual(code("KLIMOV Evgeniy", "ROC"), 6645)  # ROC: no listed nation
        self.assertEqual(code("HOFER Michael", "AUT"), 7914)
        self.assertIsNone(code("KRAMER Sara", "AUT"))  # another first name
        self.assertIsNone(code("KUSTOVA Alexandra", "KOR"))  # similar name, other nation

    def test_changed_nation_and_date_of_birth(self):
        listen = SjListen(jumpers=[
            Jumper(6559, "TOROK Eduard", "HUN", dob=date(1997, 5, 2)),
            Jumper(8284, "BUECHEL Alina", "LIE", year=2004),
        ])
        code = listen.fis_code_of_name
        self.assertEqual(code("TOROK Eduard", "ROU", date(1997, 5, 2)), 6559)
        self.assertEqual(code("BUECHEL Alina", "AUT", date(2004, 8, 22)), 8284)
        self.assertIsNone(code("TOROK Eduard", "ROU", date(1999, 5, 2)))  # another person
        self.assertIsNone(code("BUECHEL Alina", "AUT", date(2007, 1, 3)))

    def test_other_names_of_the_sheet_springer_id_and_russia(self):
        listen = SjListen(jumpers=[
            Jumper(7183, "FETTNER Lisa", "AUT"),
            Jumper(7072, "VODAN Nika", "SLO"),
            Jumper(6645, "KLIMOV Evgenii", "RUS"),
            Jumper(7003, "KOT Maciej", "POL"),
        ], aliases={"AUT EDER LISA": {7183}, "NONSA KRIZNA NIKA": {7072}, "ITA DEL BIANCO": {1, 2}})
        code = listen.fis_code_of_name
        self.assertEqual(code("EDER Lisa", "AUT"), 7183)
        self.assertEqual(code("KRIZNAR Nika", "SLO"), 7072)
        self.assertIsNone(code("DEL BIANCO Lucrezia", "ITA"))  # two codes
        self.assertEqual(code("KLIMOV Evgenii", "ROC"), 6645)

    def test_alias_needs_the_birth_year_only(self):
        listen = SjListen(jumpers=[Jumper(7622, "FRICKE Leif", "GER", dob=date(2002, 5, 25))],
                          aliases={"GER LEIF FRICKE": {7622}})
        self.assertEqual(listen.fis_code_of_name("LEIF Fricke", "GER", date(2002, 2, 25)), 7622)
        self.assertIsNone(listen.fis_code_of_name("LEIF Fricke", "GER", date(2003, 2, 25)))

    def test_nonsa_is_a_jumper_without_nsa(self):
        listen = SjListen(jumpers=[Jumper(900059, "KRUSTINA Kamila Aleksa", "noNSA"), Jumper(7000, "KRUSTINA Kamila", "LAT")])
        self.assertEqual(listen.fis_code_of_name("KRUSTINA Kamila Aleksa", None), 900059)

    def test_second_fis_code_of_a_jumper(self):
        listen = SjListen(jumpers=[Jumper(7862, "KOLDOVSKA Tereza", "CZE")], replaced={7863: 7862})
        self.assertEqual(listen.by_fis_code(7863).fis_code, 7862)
        self.assertEqual(listen.fis_code("7863"), 7862)
        self.assertEqual(listen.fis_code(7862), 7862)

    def test_same_name_told_apart(self):
        listen = SjListen(jumpers=[
            Jumper(6428, "OJALA Juho", "FIN", year=1995, club="Kuusamon Erae-Veikot"),
            Jumper(8285, "OJALA Juho", "FIN", year=2006, club="Siilinjarven Ponnistus"),
            Jumper(7862, "KOLDOVSKA Tereza", "CZE", year=2004, club="JKL Desna"),
            Jumper(7863, "KOLDOVSKA Tereza", "CZE", year=2004, club="Ski Klub Harrachov"),
        ])
        code = listen.fis_code_of_name
        self.assertEqual(code("OJALA Juho", "FIN", date(1995, 3, 17)), 6428)  # date of birth
        self.assertEqual(code("OJALA Juho", "FIN", day=date(2016, 2, 19)), 6428)  # age 10 (too young) or 21
        self.assertEqual(code("OJALA Juho", "FIN", day=date(2023, 1, 25), youth=True), 8285)  # EYOF
        self.assertIsNone(code("OJALA Juho", "FIN", day=date(2023, 1, 25)))  # 17 or 28
        self.assertEqual(code("KOLDOVSKA Tereza", "CZE", club="Jkl Desna"), 7862)
        self.assertIsNone(code("KOLDOVSKA Tereza", "CZE"))

    def test_fis_code_of_a_name_spelled_otherwise(self):
        listen = SjListen(jumpers=[
            Jumper(7644, "DOELDERER Erik", "AUT"),
            Jumper(7001, "IMHOF Mauro", "SUI"),
            Jumper(7002, "MIKA Premek", "CZE"),
            Jumper(7003, "KOT Maciej", "POL"),
            Jumper(7004, "ŠÁLEK Štěpán", "CZE"),
            Jumper(7005, "IRASCHKO-STOLZ Daniela", "AUT"),
            Jumper(7006, "MUELLER Anna", "GER"),
            Jumper(7007, "MÜLLER Anna", "AUT"),
            Jumper(3, "DRECEA Robert Cosmin", "ROU"),
            Jumper(8000, "BROBECK Hannah", "NOR"),
        ])
        code = listen.fis_code_of_name
        self.assertEqual(code("DÖLDERER Erik", "AUT"), 7644)
        self.assertEqual(code("ohne IMHOF Mauro", "SUI"), 7001)
        self.assertEqual(code("PREMEK MIKA", "CZE"), 7002)
        self.assertEqual(code("KOT Maciej", "PLO"), 7003)  # NSA misprinted
        self.assertEqual(code("KOT Maciej*", None), 7003)
        self.assertEqual(code("SALEK Stepan", "CZE"), 7004)
        self.assertEqual(code("IRASCHKO STOLZ D", "AUT"), 7005)
        self.assertEqual(code("MÜLLER Anna", "AUT"), 7007)
        self.assertEqual(code("DRECEA Robert Cosm", "ROU"), 3)  # cut in the PDF
        self.assertEqual(code("BROBECK Hannah Christina", "NOR"), 8000)  # second first name
        self.assertIsNone(code("MÜLLER Anna", None))  # two jumpers fit
        self.assertEqual(code("KOT Maciej", "CZE"), 7003)  # changed nation
        self.assertIsNone(code("KOTER Maciej", "POL"))

    def test_real_fis_code_before_a_substitute_code(self):
        listen = SjListen(jumpers=[Jumper(7644, "DOELDERER Erik", "AUT"),
                                   Jumper(900002, "DÖLDERER Erik", "AUT")])
        self.assertEqual(listen.fis_code_of_name("DÖLDERER Erik", "AUT"), 900002)  # as listed
        self.assertEqual(listen.fis_code_of_name("DOELDERER Erik*", "AUT"), 7644)  # both fit: the real one
        # only a substitute code listed: this one
        listen = SjListen(jumpers=[Jumper(900483, "PROKUPEK Tobias", "CZE")])
        self.assertEqual(listen.fis_code_of_name("PROKŮPEK Tobiáš", "CZE"), 900483)

    def test_double_first_name_and_initials(self):
        listen = SjListen(jumpers=[
            Jumper(1, "CHERVET Jules", "FRA"),
            Jumper(2, "SCHARFENBERG Anna-Fay", "GER"),
            Jumper(3, "SUNDAL Kristoffer Eriksen", "NOR"),
            Jumper(4, "SUNDAL Nicolai Eriksen", "NOR"),
        ])
        code = listen.fis_code_of_name
        self.assertEqual(code("CHERVET Jules-Lucien", "FRA"), 1)
        self.assertEqual(code("SCHARFENBERG AF", "GER"), 2)  # Olympic lists: initials
        self.assertEqual(code("SUNDAL KE", "NOR"), 3)
        self.assertIsNone(code("SUNDAL E", "NOR"))

    def test_hill_spelling_of_the_pdfs(self):
        with tempfile.TemporaryDirectory() as directory:
            path = write_listen(Path(directory) / "SJ-Listen.xlsm", hills=[
                ("Lake Placid/ORDA HS128", "Lake Placid HS128", 4.7),
                ("Lake Placid HS128", 4.7),
            ])
            listen = read_sj_listen(path)
        self.assertEqual(listen.hill_id("Lake Placid/ORDA HS128"), "Lake Placid HS128")
        self.assertEqual(listen.hill_id("lake placid hs128"), "Lake Placid HS128")
        self.assertEqual(listen.dgw("Lake Placid/ORDA HS128"), 4.7)
        self.assertIsNone(listen.hill_id("Placid HS128"))
        from pdf_to_xlsx.pdf2xlsx_Ranglisten import competition_file_name
        values = {**daten_values(), "Place": "Lake Placid/ORDA (USA)", "Hill Size": 128}
        self.assertEqual(
            competition_file_name([values], {"Lake Placid/ORDA HS128": "Lake Placid HS128"}),
            "2026-09-12 M FC Lake Placid HS128",
        )

    def test_sheet_fis_code(self):
        with tempfile.TemporaryDirectory() as directory:
            path = write_listen(Path(directory) / "SJ-Listen.xlsm", jumpers=[
                (7644, "AUT", "DOELDERER", "Erik", "M"),
                (7183, "AUT", "FETTNER", "Lisa", "W"),
                (900001, "ROU", "CHINDRIS", "Daria", None),
            ])
            listen = read_sj_listen(path)
        self.assertEqual(listen.by_fis_code(7644),
                         Jumper(7644, "DOELDERER Erik", "AUT", "M", label="AUT DOELDERER Erik (7644)"))
        self.assertEqual(listen.by_fis_code(7183).gender, "F")  # W in the sheet
        self.assertIsNone(listen.by_fis_code(900001).gender)
        self.assertEqual(listen.fis_code_of_name("CHINDRIS Daria", "ROU"), 900001)

    def test_hill_name(self):
        self.assertEqual(hill_name("Einsiedeln (SUI)", 117), "Einsiedeln HS117")
        self.assertEqual(hill_name("Einsiedeln (SUI)", 117.0), "Einsiedeln HS117")
        self.assertIsNone(hill_name(None, 117))


class ReadTests(unittest.TestCase):
    def test_lookup_ignores_case_and_spaces(self):
        with tempfile.TemporaryDirectory() as folder:
            path = write_listen(
                Path(folder) / "SJ-Listen.xlsx",
                jumpers=[(8100, "SUI", "HOESLI", "Lion", "M")],
                hills=[("Einsiedeln HS117", 4.4167)],
            )
            listen = read_sj_listen(path)
        self.assertEqual(listen.fis_code_of_name("HOESLI  Lion", "sui"), 8100)
        self.assertEqual(listen.dgw("einsiedeln hs117"), 4.4167)

    def test_missing_file_or_sheet_is_reported(self):
        with tempfile.TemporaryDirectory() as folder:
            with self.assertRaises(ListenError):
                read_sj_listen(Path(folder) / "SJ-Listen.xlsx")
            path = Path(folder) / "other.xlsx"
            Workbook().save(path)
            with self.assertRaisesRegex(ListenError, "FIS_Code"):
                read_sj_listen(path)


def write_listen_db(path: Path) -> Path:
    """A small SIE database with the tables of the lists (as SJweb writes them)."""
    import sqlite3
    connection = sqlite3.connect(path)
    connection.executescript("""
        CREATE TABLE jumper (fis_code INTEGER PRIMARY KEY, nsa TEXT, surname TEXT, firstname TEXT,
                             gender TEXT, dob TEXT, birth_year INTEGER, club TEXT, skis TEXT, label TEXT);
        CREATE TABLE jumper_alias (alias TEXT NOT NULL, fis_code INTEGER NOT NULL, PRIMARY KEY (alias, fis_code));
        CREATE TABLE hill (hill_id TEXT PRIMARY KEY, hs REAL, hs95 REAL, k REAL, pts_per_m REAL, headwind REAL,
                           tailwind REAL, gate_factor REAL, pts_gate_dgw REAL, utc_summer REAL, utc_winter REAL);
        CREATE TABLE hill_alias (name_pdf TEXT PRIMARY KEY, hill_id TEXT NOT NULL, pts_gate_dgw REAL);
        INSERT INTO jumper VALUES (8100, 'SUI', 'HOESLI', 'Lion', 'M', '2005-03-01', 2005, NULL, NULL,
                                   'SUI HOESLI Lion (8100)');
        INSERT INTO jumper VALUES (6730, 'SUI', 'VON GRUENIGEN', 'Hans', 'W', NULL, 1980, NULL, NULL, NULL);
        INSERT INTO jumper VALUES (8440, 'SUI', 'VON GRUENIGEN', 'Felix', 'M', NULL, 2008, NULL, NULL, NULL);
        INSERT INTO jumper_alias VALUES ('SUI VON GRUENIGEN', 6730), ('SUI VON GRUENIGEN', 8440),
                                        ('FIS 8101', 8100);
        INSERT INTO hill VALUES ('Predazzo HS107', 107, NULL, 98, 2.0, NULL, NULL, NULL, 4.55, NULL, NULL);
        INSERT INTO hill_alias VALUES ('Predazzo Ski Jumping HS107', 'Predazzo HS107', 4.5333),
                                      ('Predazzo HS107', 'Predazzo HS107', 4.55);
    """)
    connection.commit()
    connection.close()
    return path


class DatabaseTests(unittest.TestCase):
    def test_lists_from_the_sie_database(self):
        with tempfile.TemporaryDirectory() as folder:
            listen = read_sj_listen(write_listen_db(Path(folder) / "sie.db"))
        self.assertEqual(listen.fis_code_of_name("HOESLI Lion", "SUI"), 8100)
        self.assertEqual(listen.by_fis_code(8100).gender, "M")
        self.assertEqual(listen.by_fis_code(6730).gender, "F")       # W in the list
        self.assertEqual(listen.fis_code(8101), 8100)                 # second FIS code
        self.assertEqual(listen.aliases["SUI VON GRUENI"], {6730, 8440})
        # each spelling keeps its own DGW value; the SchanzenID that of its first row
        self.assertEqual(listen.dgw("Predazzo Ski Jumping HS107"), 4.5333)
        self.assertEqual(listen.hill_id("predazzo ski jumping hs107"), "Predazzo HS107")
        self.assertEqual(listen.dgw("Predazzo HS107"), 4.5333)

    def test_missing_database_or_tables(self):
        import sqlite3
        with tempfile.TemporaryDirectory() as folder:
            with self.assertRaises(ListenError):
                read_sj_listen(Path(folder) / "sie.db")
            path = Path(folder) / "empty.db"
            sqlite3.connect(path).close()
            with self.assertRaises(ListenError):
                read_sj_listen(path)


class WorkbookTests(unittest.TestCase):
    def convert(self, folder, listen_file):
        output_file = Path(folder) / "latest event.xlsx"
        rows = [
            {"Bib": 1, "Name": "HOESLI Lion", "NSA": "SUI", "Distance 1": 90.0, "Round Total 1": 50.0},
            {"Bib": 2, "Name": "MUSTER Hans Peter", "NSA": "SUI", "Distance 1": 80.0, "Round Total 1": 40.0},
            {"Bib": 3, "Name": "MUSTER Fritz", "NSA": "SUI", "Status": "DNS"},
            {"Bib": 4, "Name": "HOESLI Noah", "NSA": "SUI", "Distance 1": 70.0, "Round Total 1": 30.0},
        ]
        with (
            patch("pdf_to_xlsx.pdf2xlsx.extract_data", return_value=daten_values()),
            patch("pdf_to_xlsx.pdf2xlsx.extract_results", return_value=rows),
        ):
            warnings = create_workbook(
                [Path(folder) / "2027JP0281RLT.pdf"], output_file, listen_file
            )
        return warnings, load_workbook(output_file)

    def test_fis_codes_and_dgw_are_taken_from_the_lists(self):
        with tempfile.TemporaryDirectory() as folder:
            listen_file = write_listen(
                Path(folder) / "SJ-Listen.xlsx",
                jumpers=[
                    (8100, "SUI", "HOESLI", "Lion", "M"),
                    (8101, "SUI", "MUSTER", "Hans Peter", "M"),
                    (900005, "SUI", "MUSTER", "Fritz", "M"),
                    (8102, "SUI", "HOESLI", "Noah", "M"),
                ],
                hills=[("Einsiedeln HS117", 4.4167)],
            )
            warnings, workbook = self.convert(folder, listen_file)
            self.assertEqual(warnings, [])
            self.assertEqual(workbook.sheetnames[0], "Notes")
            ranglisten = workbook["Ranglisten"]
            header = [cell.value for cell in ranglisten[1]]
            self.assertNotIn("JumperID", header)
            self.assertEqual(ranglisten["AK1"].value, "FIS_Code")
            self.assertEqual([ranglisten.cell(row=row, column=37).value for row in (2, 3, 4)],
                             [8100, 8101, 900005])
            daten = workbook["Daten"]
            labels = [cell.value for cell in daten["A"]]
            row = labels.index("Pts / Gate DGW") + 1
            self.assertEqual(labels[row - 2], "TWC")
            self.assertEqual(daten.cell(row=row, column=2).value, 4.4167)
            messages = [cell.value for cell in workbook["Notes"]["C"]]
            hill = messages.index(
                "Daten: SchanzenID Einsiedeln HS117 in Liste_Schanzen_ID gefunden, "
                "Pts / Gate DGW 4.4167."
            )
            jumpers = messages.index("Ranglisten: Alle FIS-Codes im Sheet FIS_Code von SJ-Listen.xlsm vorhanden.")
            self.assertLess(hill, jumpers)
            workbook.close()

    def test_missing_jumper_and_hill_are_red_warnings(self):
        with tempfile.TemporaryDirectory() as folder:
            listen_file = write_listen(
                Path(folder) / "SJ-Listen.xlsx",
                jumpers=[(8100, "SUI", "HOESLI", "Lion", "M")],
                hills=[("Engelberg HS140", 5.1)],
            )
            warnings, workbook = self.convert(folder, listen_file)
            self.assertEqual(
                warnings,
                [
                    "Daten: SchanzenID Einsiedeln HS117 fehlt in Liste_Schanzen_ID (SJ-Listen.xlsm).",
                    "Ranglisten: kein FIS-Code (Name nicht im Sheet FIS_Code): MUSTER Hans Peter (SUI).",
                    "Ranglisten: kein FIS-Code (Name nicht im Sheet FIS_Code): MUSTER Fritz (SUI).",
                    "Ranglisten: kein FIS-Code (Name nicht im Sheet FIS_Code): HOESLI Noah (SUI).",
                ],
            )
            ranglisten = workbook["Ranglisten"]
            self.assertIsNone(ranglisten["AK3"].value)
            self.assertEqual(ranglisten["AK3"].fill.fgColor.rgb, WARNING_FILL.fgColor.rgb)
            self.assertNotEqual(ranglisten["AK2"].fill.fgColor.rgb, WARNING_FILL.fgColor.rgb)
            notes = workbook["Notes"]
            warning_rows = [
                row for row in notes.iter_rows() if row[0].value == "Warnung"
            ]
            self.assertEqual(len(warning_rows), 4)
            self.assertEqual(
                [row[1].value for row in warning_rows], ["Daten", "Ranglisten", "Ranglisten", "Ranglisten"]
            )
            self.assertTrue(all(row[2].fill.fgColor.rgb == WARNING_FILL.fgColor.rgb for row in warning_rows))
            workbook.close()

    def test_jump_times_are_interpolated_between_start_and_end(self):
        with tempfile.TemporaryDirectory() as folder:
            _warnings, workbook = self.convert(folder, None)
            ranglisten = workbook["Ranglisten"]
            header = [cell.value for cell in ranglisten[1]]
            date_column = header.index("Date") + 1
            time_column = header.index("Time") + 1
            dates = [ranglisten.cell(row=row, column=date_column) for row in range(2, 6)]
            times = [ranglisten.cell(row=row, column=time_column).value for row in range(2, 6)]
            self.assertEqual({cell.value.date() for cell in dates}, {date(2026, 9, 12)})
            self.assertEqual(dates[0].number_format, "yyyy-mm-dd")
            self.assertEqual(ranglisten.cell(row=2, column=time_column).number_format, "hh:mm:ss")
            # bib 1, 2 and 4 jumped (13:30 to 14:23), bib 3 did not start
            self.assertEqual(times, [time(13, 30), time(13, 56, 30), None, time(14, 23)])
            workbook.close()

    def test_daten_column_a_keeps_no_old_section_fill(self):
        with tempfile.TemporaryDirectory() as folder:
            output_file = Path(folder) / "latest event.xlsx"
            old = Workbook()
            old.active.title = "Daten"
            old["Daten"]["A21"].fill = WARNING_FILL
            old.save(output_file)
            _warnings, workbook = self.convert(folder, None)
            daten = workbook["Daten"]
            self.assertEqual(daten["A21"].value, "Pts / Gate DGW")
            self.assertIsNone(daten["A21"].fill.fill_type)
            self.assertEqual(daten["A22"].value, "DG 1")
            self.assertEqual(daten["A22"].fill.fgColor.rgb, "FFD9D9D9")
            workbook.close()

    def test_missing_list_file_is_a_warning_and_conversion_continues(self):
        with tempfile.TemporaryDirectory() as folder:
            warnings, workbook = self.convert(folder, Path(folder) / "SJ-Listen.xlsm")
            self.assertEqual(len(warnings), 1)
            self.assertTrue(warnings[0].startswith("SJ-Listen: "))
            self.assertIn("Ranglisten", workbook.sheetnames)
            workbook.close()


if __name__ == "__main__":
    unittest.main()


class GenderFromJumpersTests(unittest.TestCase):
    def test_gender_of_listed_jumpers(self):
        from pdf_to_xlsx.pdf2xlsx import _gender_from_jumpers
        from pdf_to_xlsx.pdf2xlsx_Listen import Jumper, SjListen
        from pdf_to_xlsx.pdf2xlsx_Ranglisten import PdfResults

        listen = SjListen(jumpers=[
            Jumper(1, "AAA Anna", "AUT", "F"),
            Jumper(2, "BBB Berta", "AUT", "F"),
            Jumper(3, "CCC Cilli", "AUT", "F"),
            Jumper(4, "DDD Daniel", "AUT", "M"),
        ])
        rows = [{"Name": n, "NSA": "AUT"} for n in ("AAA Anna", "BBB Berta", "CCC Cilli", "XXX Unknown")]
        result = PdfResults("x", rows, None, None, None, None)
        self.assertEqual(_gender_from_jumpers([result], listen), "WOMEN")
        rows.append({"Name": "DDD Daniel", "NSA": "AUT"})  # one of four: mixed team
        self.assertEqual(_gender_from_jumpers([result], listen), "MIXED")
