import json
import unittest
from pathlib import Path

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


class RoundStatsTests(unittest.TestCase):
    def test_medians_and_wind_slope(self):
        jumps = [{"status": None, "wind": w / 10, "wpts": -w, "jpts": 50.0, "gate_pts": 0.0, "distance": 100 + w / 2}
                 for w in range(-10, 11, 2)]
        jumps.append({"status": "DSQ", "wind": 5.0, "wpts": None, "jpts": None, "gate_pts": None, "distance": None})
        medians = api.round_medians(jumps)
        self.assertEqual((medians["wind"], medians["jpts"], medians["count"]), (0.0, 50.0, 11))
        self.assertEqual(api.wind_slope(jumps, {"pts_per_m": 2.0}), 5.0)   # 0.5 m per 0.1 m/s
        self.assertIsNone(api.wind_slope(jumps[:5], {"pts_per_m": 2.0}))

    def test_jpts_trend(self):
        jumps = [{"status": None, "distance": 100.0 + i, "jpts": 45.0 + i / 2} for i in range(12)]
        jumps.append({"status": "DSQ", "distance": None, "jpts": None})
        self.assertEqual(api.jpts_trend(jumps), {"a": -5.0, "b": 0.5})
        self.assertIsNone(api.jpts_trend(jumps[:9]))


if __name__ == "__main__":
    unittest.main()


class WcPeriodTests(unittest.TestCase):
    def test_period_lines(self):
        from sie import standings
        text = "1 3. Period 21 NOV 2025 - 21 DEC 2025 5 7. Period 06 MAR 2026 - 29 MAR 2026"
        found = [(int(m.group(1)), m.group(2), m.group(3)) for m in standings.PERIOD_LINE.finditer(text)]
        self.assertEqual(found, [(3, "21", "NOV"), (7, "06", "MAR")])
        older = "1 1. Period 2023/2024 (29.07.2023 - 06.08.2023) 5 5. Period 2023/2024 (13.01.2024 - 21.01.2024)"
        self.assertEqual([m.group(1) + m.group(4) for m in standings.PERIOD_DOTS.finditer(older)], ["12023", "52024"])

