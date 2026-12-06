import sqlite3
import tempfile
import unittest
from datetime import datetime
from pathlib import Path

from sie import backup


class BackupTests(unittest.TestCase):
    def setUp(self):
        self.directory = tempfile.TemporaryDirectory()
        self.root = Path(self.directory.name)
        self.db = self.root / "sie.db"
        connection = sqlite3.connect(self.db)
        connection.execute("CREATE TABLE t (x)")
        connection.execute("INSERT INTO t VALUES (42)")
        connection.commit()
        connection.close()

    def tearDown(self):
        self.directory.cleanup()

    def test_copy_is_complete_and_named(self):
        target = backup.backup(self.db, self.root / "copies", "before-abc1234", now=datetime(2026, 12, 6, 21, 5))
        self.assertEqual(target.name, "sie-before-abc1234-2026-12-06-2105.db")
        connection = sqlite3.connect(target)
        try:
            self.assertEqual(connection.execute("SELECT x FROM t").fetchone()[0], 42)
        finally:
            connection.close()
        self.assertFalse(list((self.root / "copies").glob("*.partial")))

    def test_keep_removes_only_the_oldest_of_the_label(self):
        copies = self.root / "copies"
        for day in range(1, 5):
            backup.backup(self.db, copies, "daily", keep=2, now=datetime(2026, 12, day, 3, 30))
        backup.backup(self.db, copies, "before-x", now=datetime(2026, 11, 1, 1, 0))
        names = sorted(p.name for p in copies.iterdir())
        self.assertEqual(names, ["sie-before-x-2026-11-01-0100.db",
                                 "sie-daily-2026-12-03-0330.db", "sie-daily-2026-12-04-0330.db"])

    def test_bad_label_and_missing_db(self):
        with self.assertRaises(ValueError):
            backup.backup(self.db, self.root, "../x")
        self.assertEqual(backup.main(["--db", str(self.root / "missing.db"), "--dest", str(self.root)]), 1)


if __name__ == "__main__":
    unittest.main()
