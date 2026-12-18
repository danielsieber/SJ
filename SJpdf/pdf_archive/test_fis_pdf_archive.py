from datetime import date
from pathlib import Path
import sys
import tempfile
import unittest

import pymupdf

sys.path.insert(0, str(Path(__file__).resolve().parent))
import fis_pdf_archive as archive  # noqa: E402


class Attachment:
    def __init__(self, url, label="Official Results (300 kb) download"):
        self.url, self.label = url, label


def record(codex, day, category="COC", gender="M", place="Zakopane", hill="LH"):
    return {"season": 2027, "date": day, "eventid": "1", "raceid": codex, "codex": codex,
            "place": place, "category": category, "gender": gender, "hill": hill}


class FakeDownloader:
    def __init__(self):
        self.urls = []

    def download(self, url):
        self.urls.append(url)
        return f"2027JP{url[-4:]}RL.pdf", b"%PDF-1.4 test"

    def size(self, url):
        self.urls.append(f"HEAD {url}")
        return len(b"%PDF-1.4 test")


def pdf_bytes(head):
    """A one-page PDF with this line at the top."""
    with pymupdf.open() as document:
        document.new_page().insert_text((72, 72), head)
        return document.tobytes()


class ExcludedTests(unittest.TestCase):
    def test_event_of_excluded_codexes_is_skipped(self):
        with tempfile.TemporaryDirectory() as directory:
            folder = Path(directory)
            (folder / "Ausgeschlossen.csv").write_text(
                "Codex;Ordner;Grund\n2026JP3195;2025-08-13 ACW Poehla HS66;wie M\n", encoding="utf-8-sig")
            excluded = archive.excluded_codexes(folder)
        self.assertEqual(excluded, {"2026JP3195"})
        self.assertTrue(archive.is_excluded(archive.Event(2026, 1, records=[record("3195", date(2025, 8, 13))]), excluded))
        self.assertFalse(archive.is_excluded(
            archive.Event(2026, 1, records=[record("3195", date(2025, 8, 13)), record("3196", date(2025, 8, 13))]), excluded))


class FolderNameTests(unittest.TestCase):
    def test_like_list_event_without_number_and_codex_with_last_day(self):
        event = archive.Event(2027, 133, [record("0471", date(2027, 3, 13)),
                                          record("0472", date(2027, 3, 14))], "COC")
        self.assertEqual(archive.folder_name(event), "2027-03-14 M COC Zakopane LH")

    def test_unsafe_characters_and_missing_hill(self):
        event = archive.Event(2027, 5, [record("0286", date(2026, 8, 6), "FESA", "W",
                                               "Pöhla/Erzgebirge", None)], "AC")
        self.assertEqual(archive.folder_name(event), "2026-08-06 W AC Pöhla_Erzgebirge")


class SeasonEventTests(unittest.TestCase):
    def test_qualification_joins_its_world_cup_event(self):
        records = [
            record("0359", date(2027, 3, 18), "QUA", place="Planica", hill="FH"),
            record("0360", date(2027, 3, 19), "WC", place="Planica", hill="FH"),
            record("0059", date(2027, 3, 20), "WC", "W", "Planica", "FH"),
        ]

        class Fetcher:
            def text(self, url):
                return url

        originals = (archive.calendar_events, archive._competition_rows, archive._downloader)
        try:
            archive.calendar_events = lambda html: [("1", "Planica")]
            archive._competition_rows = lambda html, eventid, place, season, warn: records

            class Downloader:
                @staticmethod
                def competition_rows(html):
                    class Competition:
                        def __init__(self, codex):
                            self.codex = codex
                            self.attachments = (Attachment(f"u{codex}"),)
                    return [Competition(r["codex"]) for r in records]
            archive._downloader = Downloader
            events = archive.season_events(2027, Fetcher(), log=lambda message: None)
        finally:
            archive.calendar_events, archive._competition_rows, archive._downloader = originals
        names = {archive.folder_name(event): sorted(event.attachments) for event in events}
        self.assertEqual(names, {
            "2027-03-20 W WC Planica FH": ["u0059"],
            "2027-03-19 M WC Planica FH": ["u0359", "u0360"],
        })


class ArchiveEventTests(unittest.TestCase):
    def test_only_missing_pdfs_are_downloaded(self):
        event = archive.Event(2027, 1, [record("0471", date(2027, 3, 14))], "COC",
                              {"https://x/0471": Attachment("https://x/0471"),
                               "https://x/0472": Attachment("https://x/0472")})
        with tempfile.TemporaryDirectory() as directory:
            output = Path(directory)
            downloader = FakeDownloader()
            folder, added, problems = archive.archive_event(event, output, downloader, log=lambda m: None)
            self.assertEqual((added, problems), (2, []))
            self.assertEqual(sorted(path.name for path in folder.iterdir()),
                             ["2027JP0471RL.pdf", "2027JP0472RL.pdf", "pdf_links.csv"])
            self.assertEqual(archive.read_links(folder)["https://x/0472"], "2027JP0472RL.pdf")
            # second run: nothing new
            again = FakeDownloader()
            _folder, added, _problems = archive.archive_event(event, output, again, log=lambda m: None)
            self.assertEqual((added, again.urls), (0, []))

    def test_link_on_another_host_is_the_same_pdf(self):
        # 2026-12: the FIS moved its PDFs from www.fis-ski.com to assets.fis-ski.com (same id)
        old = "https://www.fis-ski.com/DB/v2/download/competition-attachment/abc.pdf"
        new = "https://assets.fis-ski.com/DB/v2/download/competition-attachment/abc.pdf"
        event = archive.Event(2027, 1, [record("0471", date(2027, 3, 14))], "COC", {new: Attachment(new)})
        with tempfile.TemporaryDirectory() as directory:
            output = Path(directory)
            folder = output / "2027-03-14 M COC Zakopane HS140"
            folder.mkdir()
            (folder / "2027JP0471RL.pdf").write_bytes(b"%PDF")
            (folder / "pdf_links.csv").write_text(f"pdf,url\n2027JP0471RL.pdf,{old}\n", encoding="utf-8-sig")
            downloader = FakeDownloader()
            _folder, added, _problems = archive.archive_event(event, output, downloader, log=lambda m: None)
            self.assertEqual((added, downloader.urls), (0, []))

    def _folder_with(self, output, content, url="https://old/0471"):
        folder = output / "2027-03-14 M COC Zakopane HS140"
        folder.mkdir()
        (folder / "2027JP0471RL.pdf").write_bytes(content)
        (folder / "pdf_links.csv").write_text(f"pdf,url\n2027JP0471RL.pdf,{url}\n", encoding="utf-8-sig")
        return folder

    def test_same_pdf_under_a_new_link_is_not_saved_again(self):
        event = archive.Event(2027, 1, [record("0471", date(2027, 3, 14))], "COC",
                              {"https://new/x0471": Attachment("https://new/x0471")})
        with tempfile.TemporaryDirectory() as directory:
            output = Path(directory)
            folder = self._folder_with(output, b"%PDF-1.4 test")
            lines = []
            _folder, added, _problems = archive.archive_event(event, output, FakeDownloader(), log=lines.append)
            self.assertEqual(added, 0)
            self.assertEqual(sorted(p.name for p in folder.iterdir()), ["2027JP0471RL.pdf", "pdf_links.csv"])
            self.assertEqual(archive.read_links(folder), {"https://new/x0471": "2027JP0471RL.pdf"})
            self.assertIn("same PDF, new link", lines[0])

    def test_newer_version_replaces_the_old_one(self):
        event = archive.Event(2027, 1, [record("0471", date(2027, 3, 14))], "COC",
                              {"https://new/x0471": Attachment("https://new/x0471")})
        with tempfile.TemporaryDirectory() as directory:
            output = Path(directory)
            folder = self._folder_with(output, b"%PDF-1.4 old")
            _folder, added, _problems = archive.archive_event(event, output, FakeDownloader(), log=lambda m: None)
            self.assertEqual(added, 1)
            self.assertEqual((folder / "2027JP0471RL.pdf").read_bytes(), b"%PDF-1.4 test")
            old = list((folder / archive.REPLACED_DIRECTORY).iterdir())
            self.assertEqual([p.read_bytes() for p in old], [b"%PDF-1.4 old"])
            self.assertFalse(any(" (2)" in p.name for p in folder.iterdir()))

    def test_known_pdfs_of_the_day_are_checked_by_size(self):
        # Update today: a known PDF of today whose size changed at the FIS is downloaded
        # again (and replaces the old one); same size or another day: not touched
        url, other = "https://new/x0471", "https://new/x0470"
        event = archive.Event(2027, 1, [record("0471", date(2027, 3, 14))], "COC",
                              {url: Attachment(url), other: Attachment(other)},
                              {url: date(2027, 3, 14), other: date(2027, 3, 13)})
        with tempfile.TemporaryDirectory() as directory:
            output = Path(directory)
            folder = self._folder_with(output, b"%PDF-1.4 older", url=url)
            downloader = FakeDownloader()
            index = archive.ArchiveIndex(output)
            # the one of 13.03. is not known: downloaded as a new PDF anyway
            _f, added, _p = archive.archive_event(event, output, downloader, lambda m: None, index,
                                                  check=(date(2027, 3, 14), date(2027, 3, 14)))
            self.assertEqual(downloader.urls, [f"HEAD {url}", other, url])   # first the checks, then the downloads
            self.assertEqual((folder / "2027JP0471RL.pdf").read_bytes(), b"%PDF-1.4 test")
            # same size now: only the HEAD request
            again = FakeDownloader()
            archive.archive_event(event, output, again, lambda m: None, archive.ArchiveIndex(output),
                                  check=(date(2027, 3, 14), date(2027, 3, 14)))
            self.assertEqual(again.urls, [f"HEAD {url}"])

    def test_renamed_folder_is_found_by_codex(self):
        # archive_xlsx renamed the folder like its workbook; a new PDF of the
        # event joins it instead of a new folder with the calendar name.
        event = archive.Event(2027, 1, [record("0471", date(2027, 3, 14))], "COC",
                              {"https://x/0471": Attachment("https://x/0471"),
                               "https://x/0472": Attachment("https://x/0472")})
        with tempfile.TemporaryDirectory() as directory:
            output = Path(directory)
            renamed = output / "2027-03-14 COCM Zakopane HS140"
            renamed.mkdir()
            (renamed / "2027JP0471RL.pdf").write_bytes(b"%PDF")
            (renamed / "pdf_links.csv").write_text("pdf,url\n2027JP0471RL.pdf,https://x/0471\n", encoding="utf-8-sig")
            downloader = FakeDownloader()
            folder, added, _problems = archive.archive_event(event, output, downloader, log=lambda m: None)
            self.assertEqual((folder, added, downloader.urls), (renamed, 1, ["https://x/0472"]))
            self.assertEqual([path.name for path in output.iterdir()], [renamed.name])
            self.assertEqual(sorted(archive.read_links(renamed).values()), ["2027JP0471RL.pdf", "2027JP0472RL.pdf"])

    def test_shared_programme_does_not_choose_the_folder(self):
        # Wisla 2026: one FIS event for women and men; the programme (named
        # after a codex of the men) lies in both folders. The men's results
        # belong to the men's folder, not to the women's (read last).
        event = archive.Event(2027, 46, [record("0318", date(2026, 12, 4), "QUA", place="Wisla"),
                                         record("0319", date(2026, 12, 5), "WC", place="Wisla")], "WC",
                              {"https://x/0318": Attachment("https://x/0318")})
        with tempfile.TemporaryDirectory() as directory:
            output = Path(directory)
            women, men = output / "2026-12-05 W WC Wisla HS134", output / "2026-12-06 M WC Wisla LH"
            for folder in (men, women):
                folder.mkdir()
                (folder / "2027JP0318PROG.pdf").write_bytes(b"%PDF")
            (women / "2027JP0016RL.pdf").write_bytes(b"%PDF")
            index = archive.ArchiveIndex(output)
            index.add_folder(women)   # the women's folder read again after its downloads
            folder, added, _problems = archive.archive_event(event, output, FakeDownloader(), log=lambda m: None,
                                                             index=index)
            self.assertEqual((folder, added), (output / "2026-12-06 M WC Wisla LH", 1))
            self.assertTrue((men / "2027JP0318RL.pdf").exists())
            self.assertFalse((women / "2027JP0318RL.pdf").exists())

    def engelberg(self, output, existing, events):
        """Run events [(gender, codex, {PDF name: head})] one after the other; the saved PDFs."""
        men = output / "2026-12-20 M WC Engelberg LH"
        men.mkdir()
        for name in existing:
            (men / name).write_bytes(b"%PDF")
        index, problems = archive.ArchiveIndex(output), []
        for gender, codex, pdfs in events:
            event = archive.Event(2027, 57, [record(codex, date(2026, 12, 20), "WC", gender, "Engelberg")], "WC",
                                  {f"https://x/{gender}/{name}": Attachment(f"https://x/{gender}/{name}") for name in pdfs})

            class Downloader:
                def download(self, url):
                    name = url.rsplit("/", 1)[-1]
                    return name, pdf_bytes(pdfs[name])

            problems += archive.archive_event(event, output, Downloader(), log=lambda *_: None, index=index)[2]
        return {p.relative_to(output).as_posix()[11:].replace(" WC Engelberg LH", "") for p in output.rglob("*.pdf")}, problems

    def test_women_stay_out_of_the_folder_of_the_men(self):
        # Engelberg 2026: the programme of both is named after a codex of the women (0322); its copy «(2)» and
        # then 0322MSTAT in the folder of the men drew all women's PDFs there
        women = ("W", "0322", {"2027JP0322RLQ.pdf": "Women Individual Large Hill"})
        for existing in (["2027JP0322PROG.pdf"], ["2027JP0322PROG.pdf", "2027JP0322PROG (2).pdf"],
                         ["2027JP0322PROG.pdf", "2027JP0322MSTAT.pdf"]):
            with self.subTest(existing=existing), tempfile.TemporaryDirectory() as directory:
                saved, problems = self.engelberg(Path(directory), existing, [women])
                self.assertEqual(saved, {f"M/{name}" for name in existing} | {"W/2027JP0322RLQ.pdf"})
                self.assertEqual(problems, [])

    def test_pdf_of_the_women_listed_by_the_men(self):
        # the head of the PDF decides: not saved with the men, the women's event gets it
        stats = {"2027JP0322MSTAT.pdf": "Women Engelberg"}
        with tempfile.TemporaryDirectory() as directory:
            saved, _ = self.engelberg(Path(directory), [], [
                ("M", "0323", {**stats, "2027JP0323RLQ.pdf": "Men Individual Large Hill"}),
                ("W", "0322", {**stats, "2027JP0322RLQ.pdf": "Women Individual Large Hill"})])
        self.assertEqual(saved, {"M/2027JP0323RLQ.pdf", "W/2027JP0322MSTAT.pdf", "W/2027JP0322RLQ.pdf"})

    def test_contradiction_with_the_calendar_is_reported(self):
        with tempfile.TemporaryDirectory() as directory:
            saved, problems = self.engelberg(Path(directory), [], [("W", "0322", {"2027JP0322SLT.pdf": "Men Youth"})])
        self.assertEqual(saved, {"W/2027JP0322SLT.pdf"})
        self.assertEqual(problems, ["2027JP0322SLT.pdf: M in the PDF, W in the FIS calendar"])

    def test_gender_in_the_head_of_a_pdf(self):
        gender = lambda name, head: archive.pdf_gender(name, pdf_bytes(head))
        self.assertEqual(gender("2027JP0322RLQ.pdf", "Women Individual Large Hill"), "W")
        self.assertEqual(gender("2019JP3193RLT.pdf", "SKI JUMPING LADIES"), "W")
        self.assertEqual(gender("2027JP0323RLQ.pdf", "Men Individual Large Hill"), "M")
        self.assertIsNone(gender("2027JP0300RL.pdf", "Mixed Team Large Hill"))
        self.assertIsNone(gender("2027JP0300RL.pdf", "Women and Men"))
        self.assertIsNone(gender("2025JP3207NCS.pdf", "FESA Alpencup Men"))
        self.assertIsNone(gender("2027JP0322PROG (2).pdf", "Men"))
        self.assertIsNone(archive.pdf_gender("2027JP0322RLQ.pdf", b"%PDF-1.4 test"))

    def test_window_events(self):
        # Update week: the events with a competition in the window, and the
        # events of the FIS calendar that the table calendar does not know
        import sqlite3
        with tempfile.TemporaryDirectory() as directory:
            database = Path(directory) / "sie.db"
            connection = sqlite3.connect(database)
            connection.execute("CREATE TABLE calendar(codex, season, date, eventid)")
            connection.executemany("INSERT INTO calendar VALUES (?, 2027, ?, ?)",
                                   [("2027JP0318", "2026-12-04", "63026"), ("2027JP0319", "2026-12-06", "63026"),
                                    ("2027JP0001", "2026-11-22", "62000"), ("2027JP0500", "2027-01-10", "64000")])
            connection.commit()
            connection.close()
            ids = archive.window_eventids(database, 2027, date(2026, 11, 26), date(2026, 12, 7),
                                          ["62000", "63026", "64000", "69999"])
        self.assertEqual(ids, {"63026", "69999"})

    def test_gender_of_a_folder(self):
        self.assertEqual(archive.folder_gender(Path("2026-12-05 W WC Wisla HS134")), "W")
        self.assertEqual(archive.folder_gender(Path("2027-03-14 COCM Zakopane HS140")), "M")
        self.assertEqual(archive.folder_gender(Path("2027-03-14 WCW Zakopane HS140")), "W")
        self.assertIsNone(archive.folder_gender(Path("Archiv")))



if __name__ == "__main__":
    unittest.main()
