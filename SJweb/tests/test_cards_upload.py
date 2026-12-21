import hashlib
import tempfile
import unittest
from pathlib import Path

from sie import db, sanctions, web
from tests.test_sanctions import workbook
from tests.test_web import get

ROW = {"Function": "Athlete", "Fiscode": 7091, "Lastname": "PREVC", "Firstname": "Domen", "Gender": "M",
       "Nationcode": "SLO", "Sanctions": "Disqualification (DSQ)", "Race_date": "06.12.2026", "Category": "QUA",
       "Place": "Wisla", "Codex": "0080", "Card": "Yellow", "Card_status": "Active"}
NEW = "jp-2027-sanctions-list-export-2026-12-21-12-19-16.xlsx"
OLD = "jp-2027-sanctions-list-export-2026-12-17-20-22-43.xlsx"


class CardsUploadTests(unittest.TestCase):
    """The upload of the PC (sie.cards_watch): its own key instead of a login, only a newer list."""

    def setUp(self):
        self.directory = tempfile.TemporaryDirectory()
        self.path = Path(self.directory.name) / "sie.db"
        connection = db.connect(self.path)
        sanctions.main(["--db", str(self.path), "--token-sha256", hashlib.sha256(b"right-key").hexdigest()])
        connection.close()
        self.app = web.create_app(self.path, Path(self.directory.name), require_login=True)
        self.data = workbook([ROW])

    def tearDown(self):
        self.directory.cleanup()

    def post(self, key, name):
        headers = [("x-file-name", name)] + ([("authorization", f"Bearer {key}")] if key else [])
        return get(self.app, "/api/sanctions/upload", "POST", headers=headers, body=self.data)

    def test_no_or_wrong_key_is_refused(self):
        self.assertEqual(self.post(None, NEW)[0], 403)
        self.assertEqual(self.post("wrong", NEW)[0], 403)

    def test_only_a_newer_list(self):
        status, _, body = self.post("right-key", NEW)
        self.assertEqual(status, 200, body)
        self.assertIn(b'"count":1', body)
        status, _, body = self.post("right-key", OLD)
        self.assertEqual(status, 200)
        self.assertIn(b'"skipped":true', body)

    def test_the_rest_of_the_api_still_needs_a_login(self):
        self.assertEqual(get(self.app, "/api/sanctions", "POST", body=self.data)[0], 401)


if __name__ == "__main__":
    unittest.main()
