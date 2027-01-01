"""When the timer looks for new PDFs: after the starts and in the evening."""
import tempfile
import unittest
from datetime import date, datetime, timedelta
from pathlib import Path

from sie import check_times, db

DAY = "2026-12-31"


class CheckTimes(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.path = Path(directory.name) / "sie.db"
        self.connection = db.connect(self.path)
        self.addCleanup(self.connection.close)
        self.event("0330", DAY, "W", "Garmisch", "1")
        self.event("0331", DAY, "M", "Garmisch", "1")

    def event(self, codex, day, gender, place, eventid):
        with self.connection:
            self.connection.execute("INSERT INTO calendar(codex, date, gender, place, eventid) VALUES (?, ?, ?, ?, ?)", (codex, day, gender, place, eventid))

    def program(self, codex, day, *rows):
        with self.connection:
            self.connection.executemany("INSERT INTO event_program(codex, date, time, type, gender, cup) VALUES (?, ?, ?, ?, ?, '')",
                                        [(codex, day, *r) for r in rows])

    def start_list(self, codex, kind, starts, day=DAY):
        with self.connection:
            self.connection.execute("INSERT INTO start_list(codex, kind, day, jumpers, starts) VALUES (?, ?, ?, '[]', ?)", (codex, kind, day, starts))

    def clocks(self, day=DAY):
        return [f"{t:%H:%M}" for t in sorted(check_times.checks(self.connection, day))]

    def test_after_the_start_and_in_the_evening(self):
        self.program("0330", DAY, ("08:30", "T", "M"), ("13:00", "P", "W"), ("14:00", "W", "W"))
        self.assertEqual(self.clocks(), ["10:00", "10:30", "11:00", "11:30", "12:00", "12:30", "15:30", "16:00", "16:30", "17:00", "17:30", "18:00", "20:00"])
        self.assertEqual(self.clocks("2026-12-30"), [])

    def pdfs(self, *names):
        with self.connection:
            self.connection.executemany("INSERT INTO pdf_link(folder, pdf, url) VALUES ('E', ?, '')", [(f"{n}.pdf",) for n in names])

    def left(self):
        return [f"{t:%H:%M}" for t in sorted(check_times.checks(self.connection, DAY, left=True))]

    def test_stops_with_the_result_and_the_equipment_control(self):
        with self.connection:
            self.connection.execute("UPDATE calendar SET cat1 = 'WC', cat2 = 'WC'")
        self.start_list("0330", "W", '{"W": "10:00"}')
        self.assertEqual(self.left(), ["11:30", "12:00", "12:30", "13:00", "13:30", "14:00", "18:00", "20:00"])
        self.pdfs("0330RL1", "0330RL")   # World Cup: the equipment control is missing
        self.assertEqual(len(self.left()), 8)
        self.pdfs("0330EQCR")
        self.assertEqual(self.left(), ["18:00", "20:00"])

    def test_other_cups_do_not_wait_for_the_equipment_control(self):
        with self.connection:
            self.connection.execute("UPDATE calendar SET cat1 = 'COC', cat2 = 'COC'")
        self.start_list("0330", "W", '{"W": "10:00"}')
        self.pdfs("0330RL1")   # the 1st round only
        self.assertEqual(len(self.left()), 8)
        self.pdfs("0330RL")
        self.assertEqual(self.left(), ["18:00", "20:00"])

    def test_stops_by_the_program_without_a_start_list(self):
        self.program("0330", DAY, ("08:30", "T", "M"), ("10:45", "T", "W"))
        self.pdfs("0330RLT")   # of the women
        self.assertEqual([(s["gender"], s["done"]) for s in check_times.starts(self.connection, DAY)], [("M", False), ("W", True)])
        self.program("0330", "2026-12-30", ("09:00", "T", "M"))   # the day before: of the first competition
        self.assertFalse(check_times.starts(self.connection, "2026-12-30")[0]["done"])
        self.pdfs("0331RLT")
        self.assertTrue(check_times.starts(self.connection, "2026-12-30")[0]["done"])

    def test_the_start_list_replaces_the_program(self):
        self.program("0330", DAY, ("08:30", "T", "M"), ("10:45", "T", "W"), ("14:00", "W", "W"), ("16:30", "Q", "M"))
        self.start_list("0330", "W", '{"W": "14:05"}')
        self.start_list("0331", "Q", '{"T": "09:00", "Q": "16:30"}')
        found = [(f"{s['at']:%H:%M}", s["type"], s["gender"], s["source"]) for s in check_times.starts(self.connection, DAY)]
        self.assertEqual(found, [("09:00", "T", "M", "start list"), ("10:45", "T", "W", "program"),
                                 ("14:05", "W", "W", "start list"), ("16:30", "Q", "M", "start list")])

    def test_time_of_the_place(self):
        with self.connection:
            self.connection.executemany("INSERT INTO hill(hill_id, utc_summer, utc_winter) VALUES (?, ?, ?)",
                                        [("Lake Placid HS128", -4, -5), ("Garmisch HS142", 2, 1)])
        self.event("0500", "2027-02-06", "M", "Lake Placid", "5")
        self.program("0500", "2027-02-06", ("18:00", "W", "M"))
        zone = datetime(2027, 2, 6).astimezone().utcoffset()
        at = check_times.starts(self.connection, "2027-02-06")[0]["at"]
        self.assertEqual(at, datetime(2027, 2, 6, 23, 0) + zone)
        self.assertEqual(check_times.due_days(self.connection, at + timedelta(hours=3), None), [date(2027, 2, 6)])

    def test_mistyped_hill(self):
        with self.connection:
            self.connection.executemany("INSERT INTO hill(hill_id, utc_summer, utc_winter) VALUES (?, ?, ?)",
                                        [("Willingen HS145", -7, -8), ("Willingen HS147", 2, 1)])
        self.assertEqual(check_times.utc_hours(self.connection, "Willingen", False), 1)
        self.assertIsNone(check_times.utc_hours(self.connection, "Nowhere", False))

    def test_once_per_quarter(self):
        # two competitions at almost the same time share the checks
        self.program("0330", DAY, ("10:00", "W", "W"), ("10:10", "W", "M"))
        at = lambda clock: datetime.fromisoformat(f"{DAY}T{clock}")
        due = lambda now, last: check_times.due_days(self.connection, at(now), last and at(last))
        self.assertEqual(due("12:00", None), [date(2026, 12, 31)])
        self.assertEqual(due("12:10", "12:00"), [])
        self.assertEqual(due("12:15", "12:00"), [date(2026, 12, 31)])   # the one of 12:10
        self.assertEqual(due("12:25", "12:15"), [])
        self.assertEqual(due("12:30", "12:15"), [date(2026, 12, 31)])
        self.assertEqual(due("12:30", "12:30"), [])
        self.assertEqual(due("13:40", "12:45"), [date(2026, 12, 31)])   # the one of 13:00 was missed
        self.assertEqual(due("16:00", "14:15"), [])
        self.assertEqual(due("18:00", "14:15"), [date(2026, 12, 31)])

    def test_notes_only_the_checks_made(self):
        self.program("0330", DAY, ("10:00", "W", "W"))
        self.assertEqual(check_times.due(self.path, datetime(2026, 12, 31, 11, 15)), [])
        self.assertEqual(check_times.due(self.path, datetime(2026, 12, 31, 12, 0, 4)), [date(2026, 12, 31)])
        self.assertEqual(check_times.due(self.path, datetime(2026, 12, 31, 12, 15, 2)), [])


if __name__ == "__main__":
    unittest.main()
