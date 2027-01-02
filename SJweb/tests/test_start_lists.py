"""Start lists before the round, the field strength from them, SJP52 only in the night."""
import json
import tempfile
import unittest
from datetime import date
from pathlib import Path
from unittest import mock

from sie import api, db, golf, start_lists


class HeadTests(unittest.TestCase):
    def test_day_and_team(self):
        text = "FIS CONTINENTAL CUP\n7th Competition SUN 27 DEC 2026\nLARGE HILL INDIVIDUAL\nBIB NAME\n1 TEAM Joe"
        self.assertEqual(start_lists.head(text), {"day": "2026-12-27", "individual": True})
        printed = "report created  SUN 27 DEC 2026 19:04\nPage 1/3\nMON 28 DEC 2026\nMen Individual KO Large Hill\nBIB"
        self.assertEqual(start_lists.head(printed)["day"], "2026-12-28")
        self.assertFalse(start_lists.head("SAT 2 JAN 2027\nLARGE HILL TEAM\nBIB")["individual"])

    def test_start_times(self):
        times = start_lists.start_times
        self.assertEqual(times("Start Time Trial 14:00\nNORMAL HILL\nStart Time 1st 15:00\n7.00 points\nBIB 9:99", "W"), {"W": "15:00"})
        self.assertEqual(times("report created  TUE 30 DEC 2025 10:38\nTraining:\nQualification:\n8:30\n16:30\nBIB", "Q"), {"T": "08:30", "Q": "16:30"})
        self.assertEqual(times("REVISED\n27 MAR 8:59\nTrial Round:\n1st Round\n13:45\n15:00\nBIB", "W"), {"W": "15:00"})
        self.assertEqual(times("Start Time:\n18:15\nBIB", "W"), {"W": "18:15"})
        self.assertEqual(times("Start Time 18:45 (Trial 17:30)\nBIB", "W"), {"W": "18:45"})
        self.assertEqual(times("1st Round Start / End:\n08:30 Uhr | XX:xx Uhr", "T"), {"T": "08:30"})
        self.assertEqual(times("report created SAT 20 DEC 2025 10:38\nBIB", "W"), {})

    def test_key(self):
        self.assertEqual(start_lists.key("GRANERUD Halvor Egner"), start_lists.key("Granerud Halvor-Egner"))
        self.assertEqual(start_lists.key("ŻYŁA Piotr"), "zylapiotr")


class FieldTests(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.archive = Path(directory.name) / "archive"
        self.path = Path(directory.name) / "sie.db"
        self.connection = db.connect(self.path)
        self.addCleanup(self.connection.close)
        with self.connection:
            for c in ("0363", "0364"):
                self.connection.execute("INSERT INTO calendar(codex, date, eventid, gender) VALUES (?, '2026-12-27', '9', 'M')", (f"2027JP{c}",))
            self.connection.execute("INSERT INTO competition(comp_id, name, date, gender, category, place) VALUES (1, 'E', '2026-12-27', 'M', 'COC', 'E')")
            self.connection.execute("INSERT INTO round(round_id, comp_id, jump_id, round_no, round_type, date, codex) "
                                    "VALUES (1, 1, 'a', 1, 'T', '2026-12-27', '2027JP0363')")
            for f in range(20):
                self.connection.execute("INSERT INTO jumper(fis_code, surname, firstname, gender) VALUES (?, ?, 'A', 'M')", (f + 1, f"X{chr(97 + f)}"))
                self.connection.execute("INSERT INTO jump(round_id, fis_code, status) VALUES (1, ?, ?)", (f + 1, "DNS" if f == 0 else None))

    def fields(self):
        history = {"dates": ["2026-12-21"], "jumpers": [{"fis_code": f, "elo": [2000 - 10 * f]} for f in range(1, 21)]}
        reader = api.open_readonly(self.path)
        try:
            with mock.patch.object(golf.tournament, "elo_history", lambda *a, **k: history):
                return golf.field_strengths(reader, 1)["events"]
        finally:
            reader.close()

    def test_provisional_then_final(self):
        event, = self.fields()   # no start list read: the rows of the training, DNS too
        self.assertEqual((event["provisional"], event["starters"], event["points"][:2]), (True, 20, [100, 92]))
        folder = self.archive / "2026-12-28 M COC E LH"
        folder.mkdir(parents=True)
        (folder / "2027JP0363SLR1.pdf").write_bytes(b"x")
        found = {"day": "2026-12-27", "individual": True, "names": [f"X{chr(97 + f)} A".upper() for f in range(5, 20)] + ["UNKNOWN Joe"]}
        with mock.patch.object(start_lists, "read_list", return_value=found) as read:
            run = lambda: start_lists.import_start_lists(self.connection, self.archive, today=date(2026, 12, 27))
            self.assertEqual((run(), run()), (1, 0))   # once
            self.assertEqual(read.call_count, 1)
            self.assertEqual(start_lists.import_start_lists(self.connection, self.archive, today=date(2027, 1, 20)), 0)
        event, = self.fields()
        self.assertEqual((event["provisional"], event["starters"], event["codex"]), (False, 15, "2027JP0363"))
        with self.connection:   # the competition of the next day: its codex by the event of the calendar
            self.connection.execute("INSERT INTO start_list VALUES ('2027JP0364', 'W', 1, '2026-12-28', 1, 20, ?, NULL)", (json.dumps(list(range(1, 21))),))
            self.connection.execute("INSERT INTO round(round_id, comp_id, jump_id, round_no, round_type, date, codex) "
                                    "VALUES (2, 1, 'b', 2, 'W', '2026-12-27', '2027JP0363')")
            for f in range(1, 13):   # the results: ranked jumpers and a DSQ
                self.connection.execute("INSERT INTO jump(round_id, fis_code, rank, rpts, status) VALUES (2, ?, ?, ?, ?)",
                                        (f, None if f == 1 else f - 1, None if f == 1 else 100 - f, "DSQ" if f == 1 else None))
        self.assertEqual([(e["codex"][-4:], e["starters"], e["provisional"]) for e in self.fields()], [("0363", 12, False), ("0364", 20, False)])

    def add_round(self, number, kind, codex, jumpers, day="2026-12-27"):
        with self.connection:
            self.connection.execute("INSERT INTO round(round_id, comp_id, jump_id, round_no, round_type, date, codex) VALUES (?, 1, ?, ?, ?, ?, ?)",
                                    (number, f"r{number}", number, kind, day, codex))
            for f in jumpers:
                self.connection.execute("INSERT INTO jump(round_id, fis_code, rank, rpts) VALUES (?, ?, ?, ?)", (number, f, f, 200 - f))

    def test_qualification_first(self):
        with self.connection:   # Friday the qualification, Saturday a team event, Sunday the competition
            self.connection.execute("DELETE FROM calendar")
            for codex, day, cat in (("0032", "2026-12-27", "QUA"), ("0345", "2026-12-28", "WC"), ("0033", "2026-12-29", "WC")):
                self.connection.execute("INSERT INTO calendar(codex, date, eventid, gender, cat1) VALUES (?, ?, '9', 'M', ?)", (f"2027JP{codex}", day, cat))
            self.connection.execute("INSERT INTO event_program(codex, date, type, gender, cup, team) VALUES ('2027JP0032', '2026-12-28', 'W', 'M', 'WC', 1)")
            self.connection.execute("UPDATE round SET codex = '2027JP0032'")
            self.connection.execute("INSERT INTO start_list VALUES ('2027JP0032', 'Q', 1, '2026-12-27', 1, 18, ?, NULL)", (json.dumps(list(range(1, 19))),))
        seen = lambda: [(e["codex"][-4:], e["date"], e["starters"], e["source"], e["provisional"]) for e in self.fields()]
        self.assertEqual(seen(), [("0033", "2026-12-29", 18, "Q", False)])   # the list, not jumped yet
        self.add_round(2, "Q", "2027JP0032", range(1, 18))
        self.assertEqual(seen(), [("0033", "2026-12-29", 17, "Q", False)])
        with self.connection:   # the start list of the 1st round changes nothing
            self.connection.execute("INSERT INTO start_list VALUES ('2027JP0033', 'W', 1, '2026-12-29', 1, 12, ?, NULL)", (json.dumps(list(range(1, 13))),))
        self.assertEqual(seen(), [("0033", "2026-12-29", 17, "Q", False)])
        self.add_round(3, "W", "2027JP0033", range(1, 13), "2026-12-29")
        self.assertEqual(seen(), [("0033", "2026-12-29", 17, "Q", False)])   # 5 eliminated count
        self.add_round(4, "W", "2027JP0034", range(1, 15), "2026-12-30")   # without a qualification
        self.assertEqual(seen()[1], ("0034", "2026-12-30", 14, "R1", False))

    def test_detail_gives_the_same_strength(self):
        self.add_round(2, "W", "2027JP0363", range(6, 21))   # the best five do not start, 1 (DNS) never jumped
        history = {"dates": ["2026-12-21"], "jumpers": [{"fis_code": f, "elo": [2000 - 10 * f]} for f in range(1, 25)]}
        reader = api.open_readonly(self.path)
        self.addCleanup(reader.close)
        with mock.patch.object(golf.tournament, "elo_history", lambda *a, **k: history), \
                mock.patch.object(golf, "_starts", lambda *a: lambda day: set(range(2, 21))):
            entry, = golf.field_strengths(reader, 1)["events"]
            detail, = golf.field_detail(reader, 1)["events"]
        self.assertEqual({k: detail[k] for k in entry}, entry)
        self.assertEqual([x["fis"] for x in detail["start_list"]], list(range(6, 21)))
        self.assertEqual([(x["fis"], x["starts"]) for x in detail["best"]][:5], [(2, False), (3, False), (4, False), (5, False), (6, True)])
        self.assertEqual([x["fis"] for x in detail["absent"]], [1])   # not active
        self.assertEqual((detail["others"], detail["unrated"]), ([], 0))
        self.assertEqual((detail["start_list"][0]["place"], detail["gap"]), (5, -40.0))
        # the rank in the whole list: 1, not active, is counted
        self.assertEqual((detail["start_list"][0]["rank"], detail["best"][0]["rank"], detail["absent"][0]["rank"]), (6, 2, 1))

    def test_detail_lists_the_whole_start_list(self):
        self.add_round(2, "W", "2027JP0363", range(1, 37))   # 35 and 36 without a SJELO
        history = {"dates": ["2026-12-21"], "jumpers": [{"fis_code": f, "elo": [2000 - 10 * f]} for f in range(1, 35)]}
        reader = api.open_readonly(self.path)
        self.addCleanup(reader.close)
        with mock.patch.object(golf.tournament, "elo_history", lambda *a, **k: history), \
                mock.patch.object(golf, "_starts", lambda *a: lambda day: set(range(1, 37))):
            detail, = golf.field_detail(reader, 1)["events"]
        self.assertEqual([x["fis"] for x in detail["start_list"]], list(range(1, 31)))
        self.assertEqual([(x["fis"], x["elo"], x["rank"]) for x in detail["others"]],
                         [(31, 1690, 31), (32, 1680, 32), (33, 1670, 33), (34, 1660, 34), (35, None, None), (36, None, None)])
        self.assertEqual((detail["unrated"], detail["gap"]), (2, 0))

    def test_two_qualifications_after_a_competition(self):
        self.add_round(3, "W", "2027JP0036", range(1, 13))   # the one of the first day listed after it (Villach 2026)
        self.add_round(5, "Q", "2027JP0035", range(1, 17))
        self.add_round(6, "Q", "2027JP0037", range(1, 20), "2026-12-28")
        self.add_round(7, "W", "2027JP0038", range(1, 13), "2026-12-28")
        self.assertEqual([(e["codex"][-4:], e["starters"], e["source"]) for e in self.fields()], [("0036", 16, "Q"), ("0038", 19, "Q")])

    def test_stored_until_the_night(self):
        reader = api.open_readonly(self.path)
        self.addCleanup(reader.close)
        stale = mock.patch.object(golf, "STALE_OK", [lambda: False])   # a test of the pages before switched it on
        stale.start()
        self.addCleanup(stale.stop)
        golf.save_stored(self.connection, "golf/M/None/7", "2026-12-26", {"until": "2026-12-26"}, "older")
        self.assertEqual(golf._list_day(reader, "M"), "2026-12-27")   # the update: the last results
        with mock.patch.object(golf, "STALE_OK", [lambda: True]):
            self.assertEqual(golf._list_day(reader, "M"), "2026-12-26")
            self.assertEqual(golf.golf(reader, "M", compare=7), {"until": "2026-12-26"})
            self.assertEqual(golf.golf(reader, "M", "2026-12-27", compare=7), {"until": "2026-12-26"})


if __name__ == "__main__":
    unittest.main()
