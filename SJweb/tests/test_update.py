import sys
import tempfile
import unittest
from unittest import mock
from datetime import date
from pathlib import Path

from sie import db, update


def step(label, code):
    return {"label": label, "cwd": Path.cwd(), "argv": [sys.executable, "-c", code],
            "state": "waiting", "seconds": None}


class UpdateTests(unittest.TestCase):
    def setUp(self):
        self.directory = tempfile.TemporaryDirectory()
        self.path = Path(self.directory.name) / "sie.db"
        connection = db.connect(self.path)
        connection.execute("INSERT INTO jumper(fis_code, nsa, surname) VALUES (8062, 'SUI', 'SIEBER')")
        connection.execute("INSERT INTO competition(comp_id, name, date) VALUES (1, 'c', '2026-11-29')")
        connection.execute("INSERT INTO round(round_id, comp_id, jump_id) VALUES (1, 1, 'c 01C')")
        connection.executemany("INSERT INTO jump(round_id, fis_code, name_pdf, nsa) VALUES (1, ?, ?, ?)",
                               [(8062, "SIEBER Marius", "SUI"), (9999, "NEU Hans Peter", "AUT")])
        connection.commit()
        connection.close()

    def tearDown(self):
        self.directory.cleanup()

    def job(self, *steps_):
        job = update.UpdateJob(self.path, Path(self.directory.name), "daniel", 2027)
        job.steps = list(steps_)
        return job

    def test_steps_run_in_order(self):
        job = self.job(step("A", "print('one')"), step("B", "print('two')"))
        job.run()
        self.assertTrue(job.ok)
        self.assertEqual([s["state"] for s in job.steps], ["done", "done"])
        self.assertEqual(list(job.log), ["── A ──", "one", "── B ──", "two"])
        self.assertIn("+0 competitions", job.summary)
        self.assertFalse(job.running)

    def test_error_stops_the_chain(self):
        job = self.job(step("A", "import sys; print('bad'); sys.exit(3)"), step("B", "print('never')"))
        job.run()
        self.assertFalse(job.ok)
        self.assertEqual([s["state"] for s in job.steps], ["error", "waiting"])
        self.assertIn("exit code 3", job.summary)

    def test_missing_jumpers(self):
        self.assertEqual(update.missing_jumpers(self.path),
                         [{"fis_code": 9999, "name": "NEU Hans Peter", "nsa": "AUT", "jumps": 1, "last": "2026-11-29"}])

    def test_calendar_only_when_db_keeps_lists(self):
        labels = lambda: [s["label"] for s in update.steps(self.path, Path("/a"), 2027)]  # noqa: E731
        self.assertEqual(labels(), ["FIS PDFs", "Workbooks", "Import"])
        connection = db.connect(self.path)
        db.set_meta(connection, "lists_master", "db")
        connection.commit()
        connection.close()
        self.assertEqual(labels(), ["Calendar", "FIS PDFs", "Workbooks", "Import"])

    def test_season(self):
        self.assertEqual(update.current_season(date(2026, 11, 30)), 2027)
        self.assertEqual(update.current_season(date(2027, 3, 1)), 2027)

    def test_one_job_at_a_time(self):
        slow = [{"label": "S", "cwd": Path.cwd(), "argv": [sys.executable, "-c", "import time; time.sleep(2)"]}]
        updater = update.Updater(self.path, Path(self.directory.name))
        with mock.patch.object(update, "steps", return_value=slow):
            started, job = updater.start("daniel")
            again, same = updater.start("marius")
        self.assertEqual((started, again), (True, False))
        self.assertIs(same, job)
        self.assertEqual(updater.status()["user"], "daniel")
        job.thread.join(30)
        self.assertTrue(updater.status()["ok"])

if __name__ == "__main__":
    unittest.main()
