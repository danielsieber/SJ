from pathlib import Path
import sys
import tempfile
import unittest

from openpyxl import Workbook, load_workbook

sys.path.insert(0, str(Path(__file__).resolve().parent))
import archive_overview  # noqa: E402


def make_folder(archive: Path, name: str, pdfs=(), notes=None, ranglisten=None) -> Path:
    folder = archive / name
    folder.mkdir()
    for pdf in pdfs:
        (folder / f"{pdf}.pdf").write_bytes(b"%PDF")
    if notes is not None:
        workbook = Workbook()
        sheet = workbook.active
        sheet.title = "Notes"
        for label, value in notes.items():
            sheet.append((label, value))
        if ranglisten is not None:
            rangliste = workbook.create_sheet("Ranglisten")
            for row in ranglisten:
                rangliste.append(row)
        workbook.save(folder / f"{name}.xlsx")
    return folder


class OverviewTests(unittest.TestCase):
    def test_rows_and_links_of_unread_pdfs(self):
        with tempfile.TemporaryDirectory() as directory:
            archive = Path(directory)
            partly = make_folder(archive, "2017-02-04 COCM Erzurum HS140",
                                 ["2017JP3951RL", "2017JP3951RL1", "2017JP3951SLR1"],
                                 {"Anzahl PDFs": 3, "Gelesen": "2: 2017JP3951RL1, 2017JP3951SLR1",
                                  "Nicht gelesen": "1: 2017JP3951RL"})
            make_folder(archive, "2027-03-21 WCM Planica FH", ["2027JP0001PROG"])
            output = archive_overview.build_overview(archive, log=lambda m: None)

            rows = list(load_workbook(output).active.iter_rows(values_only=True))
            self.assertEqual(rows[0][:10], archive_overview.HEADERS)
            erzurum = rows[1]
            self.assertEqual(erzurum[1:9], ("COC", "M", "Erzurum", 140, 3, 2, 1, "teilweise"))
            self.assertEqual(erzurum[10], "2017JP3951RL.pdf")
            self.assertEqual(rows[2][1:9], ("WC", "M", "Planica", None, 0, 0, 0, "keine Rangliste-PDFs"))
            sheet = load_workbook(output).active
            self.assertEqual(sheet["K2"].hyperlink.target, str(partly / "2017JP3951RL.pdf"))

    def test_fis_code_twice_in_a_jump_id(self):
        with tempfile.TemporaryDirectory() as directory:
            archive = Path(directory)
            make_folder(archive, "2017-02-04 COCM Erzurum HS140", ["2017JP3951RL"],
                        {"Anzahl PDFs": 1, "Gelesen": "1: 2017JP3951RL"},
                        [("Bib", "Name", "NSA", "JumpID", "Source_RL", "FIS_Code"),
                         (1, "A", "SUI", "E 01W", "2017JP3951RL", 5),
                         (2, "B", "SUI", "E 01W", "2017JP3951RL", 5),
                         (1, "A", "SUI", "E 02W", "2017JP3951RL", 5),
                         (3, "C", "SUI", "E 01W", "2017JP3951RL", None),
                         (4, "D", "SUI", "E 01W", "2017JP3951RL", None)])
            output = archive_overview.build_overview(archive, log=lambda m: None)
            rows = list(load_workbook(output)["Duplikate FIS_Code"].iter_rows(values_only=True))
            self.assertEqual(rows, [archive_overview.DUPLICATE_HEADERS,
                                    ("2017-02-04 COCM Erzurum HS140", "E 01W", 5, "A", "SUI", 1, "2017JP3951RL"),
                                    ("2017-02-04 COCM Erzurum HS140", "E 01W", 5, "B", "SUI", 2, "2017JP3951RL")])


if __name__ == "__main__":
    unittest.main()
