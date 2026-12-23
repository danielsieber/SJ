"""Lists › Calendar: the programs of the FIS (sie.programs) and the time line (sie.season_calendar)."""

import sqlite3
import tempfile
import unittest
from pathlib import Path

from sie import api, db, programs, season_calendar


def line(*words):
    """A line of the PDF: (x, text) per column."""
    return [{"x0": x + 5 * i, "text": t} for x, text in words for i, t in enumerate(text.split())]


HEAD = lambda day: line((41, day), (97, "Event"), (279, "Location"), (403, "Races"))


class ProgramTests(unittest.TestCase):
    def read(self, *lines):
        return programs.schedule([[line((26, "Event schedule (LOC times)")), *lines]])["rows"]

    def test_types_times_and_races(self):
        rows = self.read(
            HEAD("29.01.2027"),
            line((64, "9:00"), (97, "Team Captains' Meeting"), (279, "Office")),
            line((64, "9:30"), (97, "Training (2 rounds)"), (279, "Hill"), (403, "29 Jan - QUA Men's IND")),
            line((403, "30 Jan - WC Men's IND")),
            line((64, "14:15"), (97, "Start Qualification"), (279, "Hill"), (403, "29 Jan - QUA Men's IND")),
            HEAD("30.01.2027"),
            line((64, "16:10"), (97, "Competition start"), (279, "Hill"), (403, "30 Jan - WC Mixed TE")),
            line((64, "18:00"), (97, "NC: Start Trial Round"), (279, "Hill")),
            line((22, "Logistical information")),
            line((64, "19:00"), (97, "Training"), (279, "Hill")))
        found = [(r["date"], r["time"], r["type"], r["gender"], r["cup"], r["team"], r["rounds"]) for r in rows]
        self.assertEqual(sorted(found, key=str), sorted([
            ("2027-01-29", "09:30", "T", "M", "", 0, 2), ("2027-01-29", "09:30", "T", "M", "WC", 0, 2),
            ("2027-01-29", "14:15", "Q", "M", "", 0, None), ("2027-01-30", "16:10", "W", "A", "WC", 1, None)], key=str))

    def test_alpen_cup_and_fis_cup_as_in_the_calendar(self):
        rows = self.read(HEAD("08.01.2027"),
                         line((64, "10:00"), (97, "Start Trial Round"), (279, "Hill"), (403, "8 Jan - FESA Women's IND")),
                         line((64, "11:00"), (97, "Competition start"), (279, "Hill"), (403, "8 Jan - FIS Men's IND")))
        self.assertEqual([(r["type"], r["cup"], r["gender"]) for r in rows], [("P", "AC", "W"), ("W", "FC", "M")])


class CalendarTests(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        path = Path(folder.name) / "sie.db"
        c = db.connect(path)
        columns = "codex, season, date, eventid, raceid, place, hill, cat1, cat2, gender"
        rows = [("2027JP0001", 2027, "2027-01-02", "10", "1", "Innsbruck", "LH", "QUA", "WC", "M"),
                ("2027JP0002", 2027, "2027-01-03", "10", "2", "Innsbruck", "LH", "WC", "WC", "M"),
                ("2027JP0003", 2027, "2027-01-06", "11", "3", "FIS Four Hills Tournament", "LH", "WC", "WC", "M"),
                ("2027JP0004", 2027, "2027-02-06", "12", "4", "Kranj", "NH", "COC", "COC", "M"),
                ("2027JP0005", 2027, "2027-02-07", "13", "5", "Kranj", "NH", "ICOC", "ICOC", "W")]
        c.executemany(f"INSERT INTO calendar({columns}) VALUES ({','.join('?' * 10)})", rows)
        c.execute("INSERT INTO event_program_file VALUES ('2027JP0002', 1, '2026-09-30')")
        c.executemany("INSERT INTO event_program(codex, date, time, type, gender, cup, team, rounds) VALUES ('2027JP0002', ?, ?, ?, ?, ?, 0, NULL)",
                      [("2027-01-02", "09:00", "T", "M", "WC"), ("2027-01-02", "17:45", "Q", "M", ""),
                       ("2027-01-02", "11:45", "T", "W", "WC"), ("2027-01-03", "16:30", "W", "M", "WC")])
        c.commit()
        c.close()
        connection = api.open_readonly(path)   # as the page reads it
        self.addCleanup(connection.close)
        self.data = season_calendar.season_calendar(connection, today="2026-12-23")

    def test_events_with_program(self):
        self.assertEqual((self.data["season"], self.data["available"]), (2026, [2026]))
        events = self.data["genders"]["M"]["events"]
        self.assertEqual([(e["cup"], e["row"], e["place"], e["start"], e["end"]) for e in events],
                         [("WC", 1, "Innsbruck", "2027-01-02", "2027-01-03"), ("COC", 2, "Kranj", "2027-02-06", "2027-02-06")])
        self.assertEqual([(d["source"], [(i["type"], i["time"]) for i in d["items"]]) for d in events[0]["days"]],
                         [("program", [("T", "09:00"), ("Q", "17:45")]), ("program", [("W", "16:30")])])
        self.assertEqual(events[1]["days"][0]["source"], "calendar")
        self.assertEqual([e["cup"] for e in self.data["genders"]["W"]["events"]], ["ICOC"])

    def test_periods(self):
        periods = self.data["genders"]["M"]["periods"]
        self.assertEqual([(p["label"], p["start"], p["end"]) for p in periods["wc"]], [("IV", "2027-01-03", "2027-01-03")])
        self.assertIn("VI", [p["label"] for p in periods["coc"]])


if __name__ == "__main__":
    unittest.main()
