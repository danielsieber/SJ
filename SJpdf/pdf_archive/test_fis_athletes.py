import tempfile
import unittest
from pathlib import Path

import fis_athletes
from pdf_to_xlsx.pdf2xlsx_FisAthletes import read_fis_athletes

RESULTS = """
<a class="table-row" href="x?competitorid=131300"><div class="g-row justify-sb">
  <div>1</div><div>29</div><div>5649</div><div>ROCHAS Caroline</div><div>1992</div>
  <div><span>FRA</span></div></div></a>
"""


class FakeFetcher:
    def __init__(self, pages):
        self.pages, self.urls = pages, []

    def text(self, url):
        self.urls.append(url)
        return self.pages.get(url, "")


class UpdateTests(unittest.TestCase):
    def test_athletes_of_each_codex_once_into_its_folder(self):
        with tempfile.TemporaryDirectory() as directory:
            folder = Path(directory) / "2026-09-13 FCW Einsiedeln HS117"
            folder.mkdir()
            (folder / "2027JP0471RL.pdf").write_bytes(b"%PDF")
            folders = fis_athletes.archive_folders(Path(directory))
            self.assertEqual(folders, {"2027JP0471": [folder]})
            url = fis_athletes.RESULTS_URL.format(raceid="9001")
            fetcher = FakeFetcher({url: RESULTS})
            records = [{"season": 2027, "codex": "0471", "raceid": "9001"},
                       {"season": 2027, "codex": "0471", "raceid": "9001"},  # second gender
                       {"season": 2027, "codex": "0472", "raceid": "9002"}]  # no folder
            self.assertEqual(fis_athletes.update_events(records, folders, fetcher, log=lambda m: None), 1)
            athletes = read_fis_athletes([folder])["2027JP0471"]
            self.assertEqual([(a["bib"], a["fis_code"], a["name"], a["raceid"]) for a in athletes],
                             [("29", "5649", "ROCHAS Caroline", "9001")])
            # already stored: not read again
            self.assertEqual(fis_athletes.update_events(records, folders, fetcher, log=lambda m: None), 0)
            self.assertEqual(fetcher.urls, [url])


if __name__ == "__main__":
    unittest.main()
