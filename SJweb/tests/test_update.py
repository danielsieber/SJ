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
        self.assertEqual(list(job.log)[:4], ["── A ──", "one", "── B ──", "two"])
        self.assertIn("+0 competitions", job.summary)
        self.assertFalse(job.running)

    def test_new_pdfs_listed_at_the_end(self):
        lines = ["Zeitraum 2026-11-27 bis 2026-12-07: 2 FIS-Events",
                 "  2026-12-06 M WC Wisla LH: 2027JP0319RL.pdf",
                 "  2026-12-06 M WC Wisla LH: 2027JP0319SLR1.pdf",
                 "  2026-12-05 W WC Wisla HS134: 2027JP0018RL.pdf"]
        job = self.job(step("FIS PDFs 27.11. – 07.12.", f"print({chr(10).join(lines)!r})"), step("Import", "print('ok')"))
        job.run()
        self.assertTrue(job.ok)
        self.assertEqual(list(job.log)[-4:], [
            "── New PDFs ──",
            "2026-12-06 M WC Wisla LH: 2 – 2027JP0319RL, 2027JP0319SLR1",
            "2026-12-05 W WC Wisla HS134: 1 – 2027JP0018RL",
            list(job.log)[-1]])
        self.assertRegex(list(job.log)[-1], r"^Finished with 3 new PDFs in 0'0\d\"$")
        self.assertIn("Finished with 3 new PDFs", job.summary)
        self.assertEqual(update.duration(85), "1'25\"")

    def test_no_new_pdfs(self):
        job = self.job(step("FIS PDFs", "print('nothing')"))
        job.run()
        self.assertEqual(list(job.log)[-2], "none")
        self.assertRegex(list(job.log)[-1], r"^Finished with 0 new PDFs in ")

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
        self.assertEqual(labels(), ["FIS PDFs", "Workbooks", "Import", "FIS cards", "FIS documents"])
        connection = db.connect(self.path)
        db.set_meta(connection, "lists_master", "db")
        connection.commit()
        connection.close()
        self.assertEqual(labels(), ["Calendar", "FIS PDFs", "Workbooks", "Import", "FIS cards", "FIS documents"])

    def set_last_update(self, value, calendar=True):
        connection = db.connect(self.path)
        db.set_meta(connection, "last_update", value)
        if calendar:
            connection.execute("INSERT INTO calendar(codex, season, date, eventid) "
                               "VALUES ('2027JP0318', 2027, '2026-12-04', '63026')")
        connection.commit()
        connection.close()

    def test_short_window(self):
        # no last update yet: the whole season
        self.assertIsNone(update.short_window(self.path, date(2026, 12, 4)))
        self.set_last_update("2026-12-01T20:35:10")
        # last update 3 days ago: from it on (a missed night is not lost)
        self.assertEqual(update.short_window(self.path, date(2026, 12, 4)), (date(2026, 12, 1), date(2026, 12, 7)))
        # nightly: today ± 3 days
        self.assertEqual(update.short_window(self.path, date(2026, 12, 2)), (date(2026, 11, 29), date(2026, 12, 5)))
        # the window would reach into the season before (new season in July): the whole season
        connection = db.connect(self.path)
        db.set_meta(connection, "last_update", "2026-06-29T10:00:00")
        connection.execute("UPDATE calendar SET season = 2027")
        connection.commit()
        connection.close()
        self.assertIsNone(update.short_window(self.path, date(2026, 7, 3)))

    def add_late(self):
        """A competition of 12.12. without its report, a calendar entry of 10.12. without results."""
        connection = db.connect(self.path)
        connection.execute("INSERT INTO competition(comp_id, name, date, category) VALUES (2, 'n', '2026-12-12', 'ICOC')")
        connection.execute("INSERT INTO round(round_id, comp_id, jump_id, round_type, date, codex) "
                           "VALUES (2, 2, 'n 06C', 'W', '2026-12-12', '2027JP0395')")
        connection.execute("INSERT INTO round(round_id, comp_id, jump_id, round_type, date, codex) "
                           "VALUES (3, 2, 'n 04C', 'W', '2026-12-11', '2027JP0394')")
        connection.execute("INSERT INTO equipment_control(codex, folder, file) VALUES ('2027JP0394', 'n', 'x.pdf')")
        connection.execute("INSERT INTO calendar(codex, season, date) VALUES ('2027JP0390', 2027, '2026-12-10')")
        connection.execute("INSERT INTO calendar(codex, season, date) VALUES ('2027JP0395', 2027, '2026-12-12')")
        connection.commit()
        connection.close()

    def test_late_documents(self):
        self.add_late()
        self.assertEqual(update.late_items(self.path, date(2026, 12, 17)), [
            ("2026-12-10", "2027JP0390", "results"), ("2026-12-12", "2027JP0395", "equipment control")])
        # more than 14 days ago: no longer
        self.assertEqual(update.late_items(self.path, date(2026, 12, 27)), [])
        # the window starts at the first late one
        self.set_last_update("2026-12-16T20:00:00", calendar=False)
        self.assertEqual(update.short_window(self.path, date(2026, 12, 17)), (date(2026, 12, 10), date(2026, 12, 20)))

    def test_warnings_of_a_run(self):
        self.assertIsNone(update.run_warning("FIS PDFs", "  2026-12-12 W ICOC Notodden HS98: 2027JP0395RL.pdf"))
        self.assertIn("second time", update.run_warning("FIS PDFs", "  2026-12-12 W ICOC Notodden HS98: 2027JP0395RL (2).pdf"))
        self.assertIn("Newer FIS version", update.run_warning(
            "FIS PDFs 10.12. – 20.12.", "  replaced older version: 2026-12-13 M COC Ruka HS142: 2027JP0392STC.pdf (old one in _replaced)"))
        self.assertEqual(update.run_warning("FIS cards", "FIS cards: not read (HTTP Error 403: Forbidden)"),
                         "FIS cards: not read (HTTP Error 403: Forbidden)")
        self.assertIsNone(update.run_warning("Import", "FIS cards: not read"))
        self.assertEqual(update.run_warning("Workbooks", "[3/7] 2026-12-12 W ICOC Notodden HS98: Fehler x.xlsx ist offen"),
                         "Workbook failed: 2026-12-12 W ICOC Notodden HS98: x.xlsx ist offen")
        self.assertEqual(update.run_warning("Workbooks", "  PDF not read: 2027-01-01 M WC Garmisch HS142: 2027JP0024RL.pdf: result check failed: X"),
                         "PDF not read: 2027-01-01 M WC Garmisch HS142: 2027JP0024RL.pdf: result check failed: X")
        self.assertIsNone(update.run_warning("Workbooks", "[2/7] 2026-12-19 M AC Seefeld NH: keine Resultate kein RL-PDF"))

    def test_nightly_loads_the_calendar(self):
        self.set_last_update("2026-12-01T20:35:10")
        connection = db.connect(self.path)
        db.set_meta(connection, "lists_master", "db")
        connection.commit()
        connection.close()
        with mock.patch.object(update, "date", wraps=date) as today:
            today.today.return_value = date(2026, 12, 4)
            night = update.UpdateJob(self.path, Path("/a"), "nightly", 2027, kind="short")
            page = update.UpdateJob(self.path, Path("/a"), "daniel", 2027, kind="short")
        self.assertEqual(night.steps[0]["label"], "Calendar")
        self.assertNotIn("Calendar", [s["label"] for s in page.steps])   # by hand: fast

    def test_window_check(self):
        connection = db.connect(self.path)
        connection.execute("INSERT INTO competition(comp_id, name, date, category) VALUES (2, 'n', '2026-12-12', 'ICOC')")
        connection.execute("INSERT INTO round(round_id, comp_id, jump_id, round_type, date, codex) "
                           "VALUES (2, 2, 'n 06C', 'W', '2026-12-12', '2027JP0395')")
        connection.execute("INSERT INTO round(round_id, comp_id, jump_id, round_type, date, codex) "
                           "VALUES (3, 2, 'n 05T', 'T', '2026-12-12', '2027JP0395')")
        for round_id, distance, status in ((2, 95.5, None), (2, None, None), (2, None, "DNS"), (3, None, None)):
            connection.execute("INSERT INTO jump(round_id, fis_code, distance, status) VALUES (?, ?, ?, ?)",
                               (round_id, f"{round_id}{distance}{status}", distance, status))
        connection.commit()
        connection.close()
        # one jump of the competition without distance and status; training rounds are not checked
        self.assertEqual(update.window_check(self.path, date(2026, 12, 10), date(2026, 12, 16), date(2026, 12, 13)),
                         ["Incomplete: 2027JP0395 W 12.12.: 1 jumps without distance or status"])
        # the day itself is not checked yet (it may still run)
        self.assertEqual(update.window_check(self.path, date(2026, 12, 10), date(2026, 12, 16), date(2026, 12, 12)), [])

    def test_runs_are_stored(self):
        job = self.job(step("FIS cards", "print('FIS cards: not read (HTTP Error 403)')"))
        job.run()
        runs = update.recent_runs(self.path)
        self.assertEqual(len(runs), 1)
        run = runs[0]
        self.assertEqual((run["kind"], run["user"], run["ok"]), ("season", "daniel", True))
        self.assertEqual(run["steps"][0]["label"], "FIS cards")
        self.assertEqual(run["warnings"], ["FIS cards: not read (HTTP Error 403)"])
        self.assertIn("⚠ 1 warning", run["summary"])
        # an error is stored too
        job = self.job(step("A", "import sys; sys.exit(2)"))
        job.started = "2099-01-01T00:00:00"
        job.run()
        self.assertEqual(update.recent_runs(self.path)[0]["ok"], False)

    def test_short_steps_and_fallback(self):
        self.set_last_update("2026-12-01T20:35:10")
        with mock.patch.object(update, "date", wraps=date) as today:
            today.today.return_value = date(2026, 12, 4)
            job = update.UpdateJob(self.path, Path("/a"), "daniel", 2027, kind="short")
        self.assertEqual(job.window, (date(2026, 12, 1), date(2026, 12, 7)))
        self.assertEqual([s["label"] for s in job.steps], ["FIS PDFs 01.12. – 07.12.", "Workbooks", "Import", "FIS cards", "FIS documents"])
        self.assertIn("--start", job.steps[0]["argv"])
        # the workbooks only of the event folders in the window, not of the whole season
        self.assertEqual(job.steps[1]["argv"][-5:], ["--start", "2026-11-25", "--end", "2026-12-07", "--retry-failed"])
        self.assertEqual(job.steps[0]["argv"][-1], "--check-changes")   # known PDFs: changed at the FIS?
        self.assertEqual(job.steps[2]["argv"][-2:], ["--changed-since", job.started])
        self.assertEqual(job.status()["window"], ["2026-12-01", "2026-12-07"])
        # «Update DB» of an older page: the season
        self.assertEqual(update.UpdateJob(self.path, Path("/a"), kind="db").kind, "season")

    def test_today_steps(self):
        # Update today: only today, known PDFs checked by size, no FIS cards, no last update needed
        with mock.patch.object(update, "date", wraps=date) as today:
            today.today.return_value = date(2026, 12, 19)
            job = update.UpdateJob(self.path, Path("/a"), "daniel", 2027, kind="today")
        self.assertEqual((job.kind, job.window), ("today", (date(2026, 12, 19), date(2026, 12, 19))))
        self.assertEqual([s["label"] for s in job.steps], ["FIS PDFs 19.12.", "Workbooks", "Import"])
        self.assertEqual(job.steps[0]["argv"][-5:], ["--end", "2026-12-19", "--db", str(self.path), "--check-changes"])
        # event folders are named after their last day: a few days ahead
        self.assertEqual(job.steps[1]["argv"][-4:], ["--start", "2026-12-13", "--end", "2026-12-25"])
        self.assertEqual(job.status()["title"], "Update today")

    def test_hourly_only_with_new_pdfs(self):
        def job(output):
            job = update.UpdateJob(self.path, Path(self.directory.name), "hourly", 2027, kind="today", only_new=True)
            job.steps = [step("FIS PDFs 19.12.", f"print({output!r})"), step("Import", "print('imported')")]
            job.run()
            return job
        with mock.patch("sie.precompute.run") as pages:
            nothing = job("Fertig")
            self.assertTrue(nothing.ok)
            self.assertEqual([s["state"] for s in nothing.steps], ["done", "skipped"])
            self.assertEqual(update.recent_runs(self.path), [])   # not in the history
            pages.assert_not_called()
            new = job("  2026-12-19 M WC X HS100: 2027JP0001RL.pdf")
            self.assertEqual([s["state"] for s in new.steps], ["done", "done"])
            self.assertFalse(pages.call_args.args[2])   # SJP52 in the night
            newer = job("  replaced older version: 2026-12-19 M WC X HS100: 2027JP0001RL.pdf (old one in _replaced)")
            self.assertEqual(newer.steps[1]["state"], "done")

    def test_hourly_runs_the_days_due(self):
        with mock.patch.object(update, "find_db_path", return_value=self.path), mock.patch.object(update, "_run", return_value=0) as run:
            with mock.patch("sie.check_times.due", return_value=[]):
                self.assertEqual(update.main(["--hourly"]), 0)
            run.assert_not_called()
            with mock.patch("sie.check_times.due", return_value=[date(2026, 12, 18)]):   # an evening in America
                update.main(["--hourly"])
        job = run.call_args.args[0]
        self.assertEqual((job.window[0], job.kind, job.only_new, job.user), (date(2026, 12, 18), "today", True, "hourly"))

    def test_short_without_last_update_is_the_season(self):
        job = update.UpdateJob(self.path, Path("/a"), kind="short")
        self.assertEqual((job.kind, job.window), ("season", None))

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
