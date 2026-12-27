"""The stored pages: the same as computed, valid for one state of the data."""

import json
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from sie import api, db, golf, page_store, precompute


class PageStoreTest(unittest.TestCase):
    def setUp(self):
        self.directory = tempfile.TemporaryDirectory()
        self.path = Path(self.directory.name) / "sie.db"
        connection = self.connection = db.connect(self.path)
        with connection:
            connection.execute("INSERT INTO hill(hill_id, hs, k, pts_per_m) VALUES ('X HS100', 100, 90, 2)")
            connection.executemany("INSERT INTO jumper(fis_code, nsa, surname, firstname, gender) VALUES (?, 'SUI', ?, 'A', 'M')",
                                   [(f, f"N{f}") for f in range(1, 13)])
            for comp, day in ((1, "2026-12-05"), (2, "2026-12-12")):
                connection.execute("INSERT INTO competition(comp_id, name, date, gender, category, place, hill_id) "
                                   "VALUES (?, ?, ?, 'M', 'FC', 'X', 'X HS100')", (comp, f"{day} M FC X HS100", day))
                for no in (1, 2):   # the second round: only ten jumpers
                    number = comp * 10 + no
                    connection.execute("INSERT INTO round(round_id, comp_id, jump_id, round_no, round_type, date, codex) "
                                       "VALUES (?, ?, ?, ?, 'W', ?, ?)", (number, comp, f"j{number}", no, None if comp == 1 else day, f"C{comp}"))
                    connection.executemany(
                        "INSERT INTO jump(round_id, fis_code, name_pdf, nsa, rank, start_order, speed, distance, gate, rpts, total) "
                        "VALUES (?, ?, ?, 'SUI', ?, ?, ?, ?, ?, ?, ?)",
                        [(number, f, f"N{f} A", f, f, 85 + f / 10, 100 - f, 10 + f % 2, 120 - f, 240 - f)
                         for f in range(1, 13 if no == 1 else 11)])

    def tearDown(self):
        self.connection.close()
        self.directory.cleanup()

    def read(self, function, *args):
        connection = api.open_readonly(self.path)
        try:
            return function(connection, *args)
        finally:
            connection.close()

    def refresh(self):
        log = []
        self.read(page_store.refresh, self.path, log.append)
        return log[0]

    def same(self):
        for f in (1, 12):
            self.assertEqual(json.loads(self.read(page_store.jumper, self.path, f)),
                             json.loads(page_store.dumps(self.read(api.jumper, f))))

    def test_same_and_only_the_changed_events(self):
        self.same()   # nothing stored yet
        self.assertIn("2 of 2 events", self.refresh())
        self.same()
        self.assertIn("0 of 2 events", self.refresh())
        with self.connection:
            self.connection.execute("UPDATE jump SET distance = 111 WHERE round_id = 21 AND fis_code = 1")
        self.assertEqual(json.loads(self.read(page_store.jumper, self.path, 1))["events"][0]["rounds"][0]["jump"]["distance"], 111)
        self.assertIn("1 of 2 events", self.refresh())
        self.same()
        with self.connection:   # a name of the list, the hill, a FIS link: also in the pieces
            self.connection.execute("UPDATE hill SET pts_per_m = 1.8 WHERE hill_id = 'X HS100'")
        self.assertIn("2 of 2 events", self.refresh())
        with self.connection:
            self.connection.execute("DELETE FROM competition WHERE comp_id = 2")
        self.assertIn("0 of 1 events", self.refresh())
        self.same()
        self.assertIsNone(self.read(page_store.jumper, self.path, 999))

    def test_stored_answers_follow_the_data(self):
        def jumps():
            return json.loads(self.read(page_store.jumpers, self.path))["jumpers"][0]["jumps"]
        self.assertEqual(jumps(), 4)
        with self.connection:
            self.connection.execute("DELETE FROM jump WHERE round_id = 11")
        self.assertEqual(jumps(), 3)
        page_store.clear(self.path)
        self.assertEqual(jumps(), 3)

    def test_older_result_only_while_a_new_one_is_computed(self):
        reader = api.open_readonly(self.path)
        try:
            golf.save_stored(self.connection, "form/M", "2026-12-12", {"a": 1}, api.data_stamp(reader))
            self.assertEqual(golf.load_stored(reader, "form/M", "2026-12-12"), ({"a": 1}, True))
            with self.connection:
                self.connection.execute("UPDATE jump SET distance = 99 WHERE round_id = 21 AND fis_code = 2")
            with mock.patch.object(golf, "STALE_OK", [lambda: False]):   # the web server switches it on
                self.assertEqual(golf.load_stored(reader, "form/M", "2026-12-12"), (None, False))
            with mock.patch.object(golf, "STALE_OK", [lambda: True]):
                self.assertEqual(golf.load_stored(reader, "form/M", "2026-12-12"), ({"a": 1}, False))
        finally:
            reader.close()

    def test_run_then_fresh(self):
        log = []
        precompute.run(self.path, log.append)
        self.assertFalse([line for line in log if "not stored" in line], log)
        log.clear()
        precompute.run(self.path, log.append)
        self.assertEqual(log[0], "── Pages ──")   # the lists are of this state


if __name__ == "__main__":
    unittest.main()
