import os
import tempfile
import unittest
from datetime import datetime
from pathlib import Path
from unittest import mock

from sie import cards_watch, db, sanctions


class ReminderTests(unittest.TestCase):
    """The evening reminder: from 20:00 (or at the next run), every hour, at most 3 times, not when this evening's list is there."""

    def setUp(self):
        self.directory = tempfile.TemporaryDirectory()
        root = Path(self.directory.name)
        (root / "db").mkdir()
        (root / "dl").mkdir()
        self.db = root / "db" / "sie.db"
        db.connect(self.db).close()
        self.downloads = root / "dl"
        self.patches = [mock.patch.dict(os.environ, {"SIE_DB": str(self.db)}),
                        mock.patch.object(cards_watch, "DOWNLOADS", self.downloads),
                        mock.patch.object(cards_watch, "notify", return_value=True),
                        mock.patch.object(cards_watch, "user_present", return_value=True)]
        for p in self.patches:
            p.start()

    def tearDown(self):
        for p in reversed(self.patches):
            p.stop()
        self.directory.cleanup()

    def imported(self, stamp):
        connection = db.connect(self.db)
        with connection:
            db.set_meta(connection, sanctions.STAMP_KEY, stamp)
        connection.close()

    def test_not_before_20(self):
        self.imported("2026-12-20 21:00:00")   # the list of yesterday evening
        self.assertFalse(cards_watch.remind(datetime(2026, 12, 21, 19, 59)))

    def test_again_every_hour_until_the_list_is_there(self):
        self.imported("2026-12-21 12:19:16")
        shown = [f"{h}:{m:02}" for h in range(20, 24) for m in range(0, 60, 10)
                 if cards_watch.remind(datetime(2026, 12, 21, h, m, 7))]
        self.assertEqual(shown, ["20:00", "21:00", "22:00"])
        self.assertFalse(cards_watch.remind(datetime(2026, 12, 22, 8, 0)))
        self.assertTrue(cards_watch.remind(datetime(2026, 12, 22, 20, 0)))   # the next evening
        self.imported("2026-12-22 20:30:00")
        self.assertFalse(cards_watch.remind(datetime(2026, 12, 22, 21, 0)))

    def test_state_without_times(self):
        """The state file of the version before: shown once this evening."""
        self.imported("2026-12-26 12:00:00")
        cards_watch.save_state({"reminded": "2026-12-26T20:00:07"})
        self.assertFalse(cards_watch.remind(datetime(2026, 12, 26, 20, 10)))
        self.assertTrue(cards_watch.remind(datetime(2026, 12, 26, 21, 50)))

    def test_not_twice_within_an_hour(self):
        self.imported("2026-12-21 12:19:16")
        self.assertTrue(cards_watch.remind(datetime(2026, 12, 21, 20, 5)))
        self.assertFalse(cards_watch.remind(datetime(2026, 12, 21, 20, 15)))
        cards_watch.notify.assert_called_once()

    def test_laptop_off_at_20_next_morning(self):
        self.imported("2026-12-20 12:00:00")
        self.assertTrue(cards_watch.remind(datetime(2026, 12, 21, 8, 0)))

    def test_standby_at_20_later(self):
        """Nobody at the laptop at 20:00: not counted as shown, again at the next runs."""
        self.imported("2026-12-22 12:00:00")
        cards_watch.user_present.return_value = False
        self.assertFalse(cards_watch.remind(datetime(2026, 12, 22, 20, 0)))
        cards_watch.notify.assert_not_called()
        cards_watch.user_present.return_value = True
        self.assertTrue(cards_watch.remind(datetime(2026, 12, 22, 20, 40)))
        cards_watch.notify.assert_called_once()

    def test_windows_did_not_take_it(self):
        self.imported("2026-12-22 12:00:00")
        cards_watch.notify.return_value = False
        self.assertFalse(cards_watch.remind(datetime(2026, 12, 22, 20, 0)))
        cards_watch.notify.return_value = True
        self.assertTrue(cards_watch.remind(datetime(2026, 12, 22, 20, 10)))

    def test_not_when_this_evenings_list_is_there(self):
        self.imported("2026-12-21 20:30:00")
        self.assertFalse(cards_watch.remind(datetime(2026, 12, 21, 21, 0)))
        (self.downloads / "jp-2027-sanctions-list-export-2026-12-22-20-10-00.xlsx").write_bytes(b"x")
        self.assertFalse(cards_watch.remind(datetime(2026, 12, 22, 20, 20)))


if __name__ == "__main__":
    unittest.main()
