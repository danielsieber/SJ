import json
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from sie import api, db, paths, standings


class SeasonTests(unittest.TestCase):
    def test_season_keys(self):
        self.assertEqual(standings._season_key(2026, 12, "WC"), "2026/2027")
        self.assertEqual(standings._season_key(2027, 3, "COC"), "2026/2027")
        self.assertEqual(standings._season_key(2026, 8, "GP"), "2026")
        self.assertEqual(standings._season_key(2024, 9, "COC"), "2024")          # summer Continental Cup
        self.assertEqual(standings._season_key(2026, 10, "FC"), "2026/2027")     # FIS Cup: May to April
        self.assertEqual(standings._season_key(2017, 8, "OPA"), "2017/2018")


class JumperCupsTests(unittest.TestCase):
    def test_jumper_cups(self):
        connection = db.connect(":memory:")
        connection.executemany("INSERT INTO cup_standing_event(cup, gender, season, event_no, place, date) VALUES (?,?,?,?,?,?)",
                               [("COC", "M", "2026/2027", 1, "Lahti", "2026-12-09"), ("COC", "M", "2026/2027", 2, "Lahti", "2026-12-10")])
        connection.executemany("INSERT INTO cup_standing(cup, gender, season, name, nsa, fis_code, rank, total, points) "
                               "VALUES (?,?,?,?,?,?,?,?,?)",
                               [("COC", "M", "2026/2027", "A B", "AUT", 1, 1, 180, json.dumps({"1": 100, "2": 80})),
                                ("COC", "M", "2026/2027", "C D", "SUI", 2, 2, 2, json.dumps({"2": 2}))])
        connection.row_factory = lambda cursor, row: {d[0]: v for d, v in zip(cursor.description, row)}
        cups = api.jumper_cups(connection, 2)
        self.assertEqual(len(cups), 1)
        self.assertEqual((cups[0]["rank"], cups[0]["total"], cups[0]["leader"], cups[0]["ranked"]), (2, 2, 180, 2))
        self.assertEqual([e["points"] for e in cups[0]["events"]], [0, 2])
        connection.close()


ARCHIVE = paths.pdf_archive_directory()
LAHTI = Path(ARCHIVE) / "2026-12-09 M COC Lahti HS100" / "2027JP0388STC.pdf"


@unittest.skipUnless(LAHTI.exists(), "PDF archive not here")
class ReadStandingsTests(unittest.TestCase):
    def test_lahti_coc(self):
        data = standings.read_standings(LAHTI)
        self.assertEqual(len(data["events"]), 27)
        first = data["rows"][0]
        self.assertEqual((first["rank"], first["name"], first["nsa"], first["total"]), (1, "STEINBERGER Simon", "AUT", 100))
        self.assertTrue(all(sum(r["points"].values()) == r["total"] for r in data["rows"]))


NOTODDEN = Path(ARCHIVE) / "2026-12-12 M FC Notodden HS98" / "2027JP0397STC.pdf"
HINTERZARTEN = Path(ARCHIVE) / "2026-03-15 M AC Hinterzarten HS109" / "2026JP3243STC.pdf"


class NewLayoutTests(unittest.TestCase):
    """Lists from Dec 2026 (EWOXX: «CUP STANDING», «↑315.», «04 SEPT») and winlaufen lists (Alpen Cup, OPA)."""

    def test_events(self):
        line = "✓5 Frenštát pod Radh…, CZE (HS106)04 SEPT 2026 ✓12 Hinterzarten, GER (HS109) 26 SEPT 2026"
        found = [(m.group(1), m.group(2), m.group(3), m.group(4)) for m in standings.EVENT.finditer(line)]
        self.assertEqual(found, [("5", "Frenštát pod Radh…, CZE (HS106)", "04", "SEPT"),
                                 ("12", "Hinterzarten, GER (HS109)", "26", "SEPT")])
        m = standings.EVENT_DOTS.search("5 - Seefeld, AUT (HS109) - 20.12.2024 - cancelled 11 - Oberhof")
        self.assertEqual((m.group(1), m.group(2), m.group(5)), ("5", "Seefeld, AUT (HS109)", "2024"))
        m = standings.EVENT_NO_YEAR.search("11: Kranj, SLO (HS109) - Men cancelled - 25 JAN")
        self.assertEqual(standings._place(m.group(2)), "Kranj, SLO (HS109)")
        self.assertEqual(standings._event_year(9, (2026, 3)), 2025)   # list of 15.03.2026: «19 SEP» is 2025
        self.assertEqual(standings._event_year(1, (2026, 3)), 2026)

    def test_marked_rank(self):
        anchor = {"text": "↑315.", "x0": 42.9, "x1": 68.0, "top": 183.2}
        green, black = (0.016, 0.42, 0.243), (0.0,)
        chars = [{"text": t, "x0": x, "x1": x + 4.9, "top": 183.2, "non_stroking_color": c}
                 for t, x, c in (("↑", 42.9, green), ("3", 48.7, green), ("1", 56.0, black), ("5", 60.9, black),
                                 (".", 65.8, black))]
        self.assertEqual(standings._marked_rank(anchor, chars), 15)
        self.assertTrue(standings.MARKED_RANK.fullmatch("NEW147."))
        self.assertTrue(standings.MARKED_RANK.fullmatch("–11."))

    def test_is_standings(self):
        rows = [{"rank": 1, "points": {1: 100}}]
        self.assertTrue(standings.is_standings({"title": "", "head": "FIS CUP MEN CUP STANDING 2026/27", "events": [],
                                                "rows": rows}, "STC"))
        self.assertTrue(standings.is_standings({"title": "", "head": "C U P S T A N D I N G S S K I", "events": [],
                                                "rows": rows}, "STC"))
        older = {"title": "", "head": "FIS SKI JUMPING CONTINENTAL CUP Season 2018/2019", "events": [{}, {}], "rows": rows}
        self.assertTrue(standings.is_standings(older, "STC"))
        self.assertFalse(standings.is_standings(older, "WC"))
        self.assertFalse(standings.is_standings({"title": "", "head": "CUP STANDING", "events": [], "rows": []}, "STC"))

    def test_newest_list_wins(self):
        """Two lists of one day: the later codex is read; one that cannot be read is said in the log."""
        import tempfile
        from unittest import mock
        with tempfile.TemporaryDirectory() as archive:
            folder = Path(archive) / "2026-12-12 M FC Notodden HS98"
            folder.mkdir()
            for codex in ("0396", "0397"):
                (folder / f"2027JP{codex}STC.pdf").write_bytes(codex.encode())
            lists = {"2027JP0396STC.pdf": 14, "2027JP0397STC.pdf": 13}

            def read(path, gender=None):
                return {"title": "", "head": "FIS CUP MEN CUP STANDING 2026/27", "events": [],
                        "rows": [{"rank": 1, "name": "CAI Wanshan", "nsa": "CHN", "total": lists[Path(path).name],
                                  "points": {10: lists[Path(path).name]}}]}
            connection = db.connect(":memory:")
            log = []
            with mock.patch.object(standings, "read_standings", read):
                standings.import_standings(connection, Path(archive), log=log.append)
            self.assertEqual(connection.execute("SELECT total FROM cup_standing").fetchone()[0], 13)
            self.assertTrue(connection.execute("SELECT file FROM cup_standing_file").fetchone()[0].endswith("0397STC.pdf"))
            lists["2027JP0397STC.pdf"] = None   # the newest cannot be read: the older one, and a note
            with mock.patch.object(standings, "read_standings", lambda path, gender=None: read(path) if lists[Path(path).name]
                                   else {"title": "", "head": "", "events": [], "rows": []}):
                connection.execute("DELETE FROM cup_standing_file")
                standings.import_standings(connection, Path(archive), log=log.append)
            self.assertEqual(connection.execute("SELECT total FROM cup_standing").fetchone()[0], 14)
            self.assertTrue(any("0397STC.pdf: not read" in line for line in log))
            connection.close()


@unittest.skipUnless(NOTODDEN.exists() and HINTERZARTEN.exists(), "PDF archive not here")
class ReadNewLayoutTests(unittest.TestCase):
    def test_notodden_ewoxx(self):
        data = standings.read_standings(NOTODDEN)
        self.assertTrue(standings.is_standings(data, "STC"))
        self.assertEqual((len(data["rows"]), len(data["events"])), (148, 26))
        self.assertEqual([r["rank"] for r in data["rows"]], sorted(r["rank"] for r in data["rows"]))
        self.assertTrue(all(sum(r["points"].values()) == r["total"] for r in data["rows"]))
        holz = next(r for r in data["rows"] if r["name"] == "HOLZ Janne")   # «↑315.»: up 3, 15th
        self.assertEqual((holz["rank"], holz["total"]), (15, 227))

    def test_alpen_cup_men_and_women(self):
        men = standings.read_standings(HINTERZARTEN, "M")
        self.assertEqual((men["rows"][0]["name"], men["rows"][0]["total"], len(men["events"])), ("FALETIC Enej", 815, 15))
        self.assertEqual(len(men["rows"]), 67)
        self.assertTrue(all(sum(r["points"].values()) == r["total"] for r in men["rows"]))
        self.assertGreater(len(standings.read_standings(HINTERZARTEN)["rows"]), len(men["rows"]))


class RoundStatsTests(unittest.TestCase):
    def test_medians(self):
        jumps = [{"status": None, "wind": w / 10, "wpts": -w, "jpts": 50.0, "gate_pts": 0.0, "distance": 100 + w / 2}
                 for w in range(-10, 11, 2)]
        jumps.append({"status": "DSQ", "wind": 5.0, "wpts": None, "jpts": None, "gate_pts": None, "distance": None})
        medians = api.round_medians(jumps)
        self.assertEqual((medians["wind"], medians["jpts"], medians["count"]), (0.0, 50.0, 11))

    def test_jpts_trend(self):
        jumps = [{"status": None, "distance": 100.0 + i, "jpts": 45.0 + i / 2} for i in range(12)]
        jumps.append({"status": "DSQ", "distance": None, "jpts": None})
        self.assertEqual(api.jpts_trend(jumps), {"a": -5.0, "b": 0.5})
        self.assertIsNone(api.jpts_trend(jumps[:9]))


if __name__ == "__main__":
    unittest.main()


class ImportTests(unittest.TestCase):
    def test_short_names(self):
        """«LARSON C.» of a men's list: Casey, not Cara; two men with the same letter: nobody."""
        connection = db.connect(":memory:")
        connection.executemany("INSERT INTO jumper(fis_code, surname, firstname, nsa, gender) VALUES (?,?,?,?,?)",
                               [(1, "LARSON", "Casey", "USA", "M"), (2, "LARSON", "Cara", "USA", "W"),
                                (3, "KOS", "Lovro", "SLO", "M"), (4, "KOS", "Luka", "SLO", "M")])
        connection.executemany("INSERT INTO cup_standing(cup, gender, season, name, nsa, points) VALUES ('WC','M','2022/2023',?,?,'{}')",
                               [("LARSON C.", "USA"), ("KOS L.", "SLO")])
        db.set_meta(connection, "standings_parser", standings.PARSER_VERSION)
        with tempfile.TemporaryDirectory() as folder:
            standings.import_standings(connection, Path(folder))
        self.assertEqual([tuple(r) for r in connection.execute("SELECT name, fis_code FROM cup_standing ORDER BY name")],
                         [("KOS L.", None), ("LARSON C.", 1)])
        connection.close()

    def test_the_last_list_of_the_day(self):
        """Two lists of the last day: the one with the most competitions, whatever its codex; read once only."""
        lists = {"2022JP4006STC.pdf": 3, "2022JP4044STC.pdf": 2, "2022JP4005STC.pdf": 1}
        read = []

        def one(path, gender):
            read.append(path.name)
            return {"title": "", "head": "Cup Standing", "events": [{"no": 1, "place": "Zakopane", "date": "2022-03-12"}],
                    "rows": [{"rank": 1, "name": "A B", "nsa": "AUT", "total": lists[path.name],
                              "points": {no + 1: 1 for no in range(lists[path.name])}}]}
        connection = db.connect(":memory:")
        with tempfile.TemporaryDirectory() as folder:
            day = Path(folder) / "2022-03-13 M COC Zakopane HS140"
            day.mkdir()
            for name in lists:
                (day / name).write_bytes(b"x")
            with mock.patch.object(standings, "read_standings", one):
                self.assertEqual(standings.import_standings(connection, Path(folder)), 1)
                self.assertEqual(standings.import_standings(connection, Path(folder)), 0)
        self.assertEqual(len(read), 3)
        self.assertEqual([tuple(r) for r in connection.execute("SELECT total FROM cup_standing")], [(3,)])
        self.assertTrue(connection.execute("SELECT file FROM cup_standing_file").fetchone()[0].endswith("2022JP4006STC.pdf"))
        connection.close()

    def test_periods_of_the_season_before(self):
        """The newest list of the season has only the last periods of the season before; those missing: from the oldest."""
        lists = {"2026-08-09 W GP X": [(2, "2025-10-25", "2025-10-26"), (3, "2025-11-21", "2025-12-21"), (1, "2026-08-01", "2026-08-09")],
                 "2026-12-20 W WC Y": [(3, "2025-11-22", "2025-12-21"), (4, "2025-12-31", "2026-01-11"), (5, "2026-01-16", "2026-01-25"),
                                       (1, "2026-08-01", "2026-08-09"), (2, "2026-09-19", "2026-10-25")]}
        connection = db.connect(":memory:")
        with tempfile.TemporaryDirectory() as folder:
            for name in lists:
                (Path(folder) / name).mkdir()
                (Path(folder) / name / "1WCAL.pdf").write_bytes(b"")
            with mock.patch.object(standings, "read_wc_periods", lambda path: lists[path.parent.name]):
                standings.import_wc_periods(connection, Path(folder))
                standings.import_wc_periods(connection, Path(folder))
        rows = {(r[0], r[1]): r[2] for r in connection.execute("SELECT season, period, start FROM ranking_period")}
        self.assertEqual(rows[(2025, 2)], "2025-10-25")
        self.assertEqual(rows[(2025, 3)], "2025-11-22")   # the newest list counts
        connection.close()


class WcPeriodTests(unittest.TestCase):
    def test_period_lines(self):
        from sie import standings
        text = "1 3. Period 21 NOV 2025 - 21 DEC 2025 5 7. Period 06 MAR 2026 - 29 MAR 2026"
        found = [(int(m.group(1)), m.group(2), m.group(3)) for m in standings.PERIOD_LINE.finditer(text)]
        self.assertEqual(found, [(3, "21", "NOV"), (7, "06", "MAR")])
        older = "1 1. Period 2023/2024 (29.07.2023 - 06.08.2023) 5 5. Period 2023/2024 (13.01.2024 - 21.01.2024)"
        self.assertEqual([m.group(1) + m.group(4) for m in standings.PERIOD_DOTS.finditer(older)], ["12023", "52024"])

