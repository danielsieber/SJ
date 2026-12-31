import json
import sqlite3
from datetime import date, timedelta
import unittest
from unittest import mock

from sie import db, rankings


class PeriodTests(unittest.TestCase):
    def test_period_of(self):
        self.assertEqual(rankings.period_of("2026-08-15"), (2026, 1))
        self.assertEqual(rankings.period_of("2026-09-13"), (2026, 1))
        self.assertEqual(rankings.period_of("2026-09-14"), (2026, 2))
        self.assertEqual(rankings.period_of("2026-12-09"), (2026, 3))
        self.assertEqual(rankings.period_of("2026-12-27"), (2026, 4))
        self.assertEqual(rankings.period_of("2027-01-10"), (2026, 4))
        self.assertEqual(rankings.period_of("2027-01-11"), (2026, 5))
        self.assertEqual(rankings.period_of("2027-02-21"), (2026, 6))
        self.assertEqual(rankings.period_of("2027-03-20"), (2026, 7))

    def test_period_of_older_seasons(self):
        """The dates change every season (the rules and quota lists of then)."""
        for day, period in (("2025-09-14", 1), ("2025-09-20", 1), ("2025-09-26", 2), ("2025-12-14", 3), ("2025-12-28", 4),
                            ("2026-01-09", 5), ("2026-01-10", 5), ("2026-01-25", 5), ("2026-01-31", 6), ("2026-02-22", 6),
                            ("2026-03-07", 7)):
            self.assertEqual(rankings.period_of(day), (2025, period), day)
        for day, period in (("2024-09-01", 1), ("2024-09-07", 2), ("2024-12-15", 3), ("2025-01-05", 4), ("2025-01-11", 5),
                            ("2025-02-01", 6), ("2025-03-02", 6), ("2025-03-14", 7)):
            self.assertEqual(rankings.period_of(day), (2024, period), day)
        self.assertEqual(rankings.period_dates(2025, 5), ("2026-01-07", "2026-01-25"))

    def test_period_dates(self):
        self.assertEqual(rankings.period_dates(2026, 3), ("2026-10-26", "2026-12-20"))
        self.assertEqual(rankings.period_dates(2026, 4), ("2026-12-21", "2027-01-10"))
        self.assertEqual(rankings.period_dates(2026, 7), ("2027-02-22", "2027-04-30"))


class CrlTests(unittest.TestCase):
    def test_crl_window_rank_and_quota(self):
        connection = db.connect(":memory:")
        events = [("COC", "M", "2025/2026", 1, "A", "2025-12-13"),   # P3 2025/26: out of the window after P3 2026/27
                  ("COC", "M", "2025/2026", 2, "B", "2026-03-14"),   # P7 2025/26
                  ("COC", "M", "2026", 1, "C", "2026-09-20"),        # P2 2026/27 (summer)
                  ("COC", "M", "2026/2027", 1, "E", "2026-12-09"),   # P3 2026/27 (nobody here has points)
                  ("FC", "M", "2026/2027", 1, "D", "2026-12-12")]    # FC in P3
        connection.executemany("INSERT INTO cup_standing_event(cup, gender, season, event_no, place, date) VALUES (?,?,?,?,?,?)", events)
        rows = [("COC", "M", "2025/2026", "X One", "AUT", 1, json.dumps({"1": 100, "2": 50})),
                ("COC", "M", "2026", "X One", "AUT", 1, json.dumps({"1": 80})),
                ("COC", "M", "2026", "Y Two", "SUI", 2, json.dumps({"1": 130})),
                ("FC", "M", "2026/2027", "Z Three", "FRA", 3, json.dumps({"1": 100}))]
        connection.executemany("INSERT INTO cup_standing(cup, gender, season, name, nsa, fis_code, points) VALUES (?,?,?,?,?,?,?)", rows)
        connection.row_factory = lambda cursor, row: {d[0]: v for d, v in zip(cursor.description, row)}
        data = rankings.crl(connection, "M", 2026, 3, today="2026-12-20")
        self.assertEqual([c["label"] for c in data["columns"]], ["IV", "V", "VI", "VII", "I", "II", "III"])
        self.assertEqual([(r["name"], r["total"], r["rank"]) for r in data["rows"]], [("X One", 130, 1), ("Y Two", 130, 1)])
        self.assertEqual(data["rows"][0]["points"], [0, 0, 0, 50, 0, 80, 0])
        quota = {q["nsa"]: q for q in data["quota"]}
        self.assertEqual((quota["AUT"]["crl"], quota["AUT"]["total"]), (1, 4))   # basic quota 4
        self.assertEqual((quota["FRA"]["fc"], quota["FRA"]["total"]), (1, 5))   # basic quota 4 + 1, as the FIS list
        self.assertEqual([r.get("q") for r in data["rows"]], [1, 2])
        self.assertEqual([e["future"] for e in data["columns"][-1]["list"]], [False])
        self.assertEqual(data["rows"][0]["events"], {"COC|2025/2026|2": 50, "COC|2026|1": 80})
        self.assertEqual([r["nsa_rank"] for r in data["rows"]], [1, 1])
        period = rankings.period_list(connection, "COC", "M", 2026, 2, today="2026-12-20")
        self.assertEqual([(r["name"], r["best"], r["place"]) for r in period["rows"]], [("Y Two", True, True), ("X One", True, True)])
        self.assertEqual(period["progress"], {"done": 1, "of": 1, "over": True})
        end = rankings.period_dates(2026, 3)[0]   # final when the next period begins
        self.assertFalse(rankings._over((2026, 2), (date.fromisoformat(end) - timedelta(days=1)).isoformat()))
        self.assertTrue(rankings._over((2026, 2), end))
        self.assertTrue(rankings._over((2025, 7), rankings.period_dates(2026, 1)[0]))
        # periods to choose: up to one year ahead (also without competitions)
        self.assertEqual(data["available"][-1]["label"], "2027/28 III")

    def test_newest_nation(self):
        connection = db.connect(":memory:")
        connection.execute("INSERT INTO cup_standing_event(cup, gender, season, event_no, place, date) VALUES ('COC','M','2025/2026',1,'A','2026-01-20')")
        connection.execute("INSERT INTO cup_standing_event(cup, gender, season, event_no, place, date) VALUES ('COC','M','2026',1,'B','2026-09-20')")
        connection.executemany("INSERT INTO cup_standing(cup, gender, season, name, nsa, fis_code, points) VALUES (?,?,?,?,?,?,?)",
                               [("COC", "M", "2026", "K", "GER", 7, json.dumps({"1": 10})),
                                ("COC", "M", "2025/2026", "K", "AUT", 7, json.dumps({"1": 20}))])
        connection.row_factory = lambda cursor, row: {d[0]: v for d, v in zip(cursor.description, row)}
        row = rankings.crl(connection, "M", 2026, 2, today="2026-10-20")["rows"][0]
        self.assertEqual((row["nsa"], row["nsa_old"], row["total"]), ("GER", "AUT", 30))
        connection.close()
        connection.close()

    def test_world_cup_u23(self):
        """Under 23 as the FIS: 2026/27 born 2004 or later; ranked among themselves; no year of birth: left out."""
        connection = db.connect(":memory:")
        connection.execute("INSERT INTO cup_standing_event(cup, gender, season, event_no, place, date) "
                           "VALUES ('WC', 'M', '2026/2027', 1, 'A', '2026-11-28')")
        for fis, name, birth, points in ((1, "Old", 2003, 100), (2, "Young", 2004, 80), (3, "Younger", 2007, 60), (4, "Unknown", None, 50)):
            connection.execute("INSERT INTO jumper(fis_code, surname, nsa, gender, birth_year) VALUES (?,?,'AUT','M',?)", (fis, name, birth))
            connection.execute("INSERT INTO cup_standing(cup, gender, season, name, nsa, fis_code, points) "
                               "VALUES ('WC', 'M', '2026/2027', ?, 'AUT', ?, ?)", (name, fis, json.dumps({"1": points})))
        connection.row_factory = lambda cursor, row: {d[0]: v for d, v in zip(cursor.description, row)}
        data = rankings.cup_season(connection, "WC", "M", "win", today="2026-12-20", under=23)
        self.assertEqual([(r["name"], r["rank"], r["total"]) for r in data["rows"]], [("Young", 1, 80), ("Younger", 2, 60)])
        self.assertEqual(data["born_from"], 2004)
        self.assertEqual(len(rankings.cup_season(connection, "WC", "M", "win", today="2026-12-20")["rows"]), 4)
        connection.close()

    def test_cup_season_from_zero(self):
        connection = db.connect(":memory:")
        events = [("COC", "M", "2025/2026", 1, "A", "2026-03-14"),   # P7 2025/26: the season before
                  ("COC", "M", "2026", 1, "Oslo, NOR (HS134)", "2026-09-20"),   # P2 2026/27 (summer)
                  ("COC", "M", "2026/2027", 1, "E", "2026-12-09"),   # P3 2026/27 (winter)
                  ("COC", "M", "2026/2027", 2, "F", "2027-01-20")]   # P5, still to come
        connection.executemany("INSERT INTO cup_standing_event(cup, gender, season, event_no, place, date) VALUES (?,?,?,?,?,?)", events)
        rows = [("COC", "M", "2025/2026", "X One", "AUT", 1, json.dumps({"1": 100})),
                ("COC", "M", "2026", "X One", "AUT", 1, json.dumps({"1": 80})),
                ("COC", "M", "2026/2027", "X One", "AUT", 1, json.dumps({"1": 20})),
                ("COC", "M", "2026/2027", "Y Two", "SUI", 2, json.dumps({"1": 60}))]
        connection.executemany("INSERT INTO cup_standing(cup, gender, season, name, nsa, fis_code, points) VALUES (?,?,?,?,?,?,?)", rows)
        connection.execute("INSERT INTO competition(comp_id, name, gender, category) VALUES (1, '2026-09-20 M COC Oslo HS134', 'M', 'COC')")
        connection.execute("INSERT INTO round(round_id, comp_id, jump_id, round_no, round_type, date, codex, source_rl) "
                           "VALUES (5, 1, 'j', 1, 'W', '2026-09-20', '2027JP0001', '2027JP0001RL')")
        connection.row_factory = lambda cursor, row: {d[0]: v for d, v in zip(cursor.description, row)}
        whole = rankings.cup_season(connection, "COC", "M", "all", today="2026-12-20")
        self.assertEqual((whole["season"], [c["label"] for c in whole["columns"]]), (2026, ["I", "II", "III", "IV", "V", "VI", "VII"]))
        self.assertEqual([(r["name"], r["total"]) for r in whole["rows"]], [("X One", 100), ("Y Two", 60)])
        self.assertEqual(whole["progress"], {"done": 2, "of": 3, "provisional": 0, "over": False})
        winter = rankings.cup_season(connection, "COC", "M", "win", today="2026-12-20")
        self.assertEqual([(r["name"], r["total"], r["rank"]) for r in winter["rows"]], [("Y Two", 60, 1), ("X One", 20, 2)])
        summer = rankings.cup_season(connection, "COC", "M", "sum", today="2026-12-20")
        self.assertEqual([(r["name"], r["total"]) for r in summer["rows"]], [("X One", 80)])
        # the season after the newest begun one: selectable (a preview of its quotas)
        self.assertEqual([a["season"] for a in summer["available"]][:2], [2027, 2026])
        self.assertEqual(summer["season"], 2026)
        self.assertIsNone(summer["running"])   # the period running (III) is not a summer period
        self.assertEqual((winter["running"]["season"], winter["running"]["label"]), (2026, "III"))   # 20.12.: period III
        # the quota per period: the periods to come projected (the points there are, nothing new)
        quotas = whole["quotas"]
        self.assertEqual(quotas["projected"], [False, False, False, True, True, True, True])
        self.assertEqual(quotas["current"], 2)
        # the result list of a competition held
        rankings.add_pdfs(connection, "M", summer)
        self.assertEqual(summer["columns"][1]["list"][0].get("round_id"), 5)
        connection.close()

    def test_provisional_points(self):
        """The result list is there, the cup standing of the FIS not yet: the points of the ranks, marked."""
        connection = db.connect(":memory:")
        for number, day in ((1, "2026-12-27"), (2, "2026-12-28"), (3, "2026-11-20")):
            connection.execute("INSERT INTO cup_standing_event(cup, gender, season, event_no, place, date) "
                               "VALUES ('COC', 'M', '2026/2027', ?, 'Engelberg, SUI (HS140)', ?)", (number, day))
        connection.executemany("INSERT INTO cup_standing(cup, gender, season, name, nsa, fis_code, points) VALUES ('COC','M','2026/2027',?,?,?,?)",
                               [("One Xaver", "AUT", 1, json.dumps({"1": 100})), ("Two Yves", "SUI", None, json.dumps({"1": 80}))])
        connection.execute("INSERT INTO competition(comp_id, name, gender, category, place) VALUES (1, '2026-12-28 M COC Engelberg HS140', 'M', 'COC', 'Engelberg')")
        connection.executemany("INSERT INTO round(round_id, comp_id, jump_id, round_no, round_type, date, codex, source_rl) VALUES (?,1,?,?,'W',?,?,?)",
                               [(1, "a", 1, "2026-12-28", "2027JP0364", "2027JP0364RL1"),
                                (3, "c", 3, "2026-11-20", "2027JP0300", "2027JP0300RL")])
        jumps = [(1, "ONE Xaver", "AUT", 3, None, 100), (2, "TWO Yves", "SUI", 1, None, 120), (3, "NEW Zeno", "GER", 2, None, 110),
                 (4, "OUT Max", "AUT", None, "DSQ", None)]
        put = lambda round_id: connection.executemany(
            "INSERT INTO jump(round_id, fis_code, name_pdf, nsa, rank, status, total) VALUES (?,?,?,?,?,?,?)", [(round_id, *j) for j in jumps])
        put(1)
        put(3)
        connection.row_factory = lambda cursor, row: {d[0]: v for d, v in zip(cursor.description, row)}
        lists = lambda: rankings.cup_season(connection, "COC", "M", "win", today="2026-12-28")
        totals = lambda data: {r["name"]: r["total"] for r in data["rows"]}
        data = lists()   # only RL1: the second round may follow; an old event without points stays empty
        self.assertEqual((totals(data), data["progress"]["provisional"]), ({"One Xaver": 100, "Two Yves": 80}, 0))
        connection.execute("INSERT INTO round(round_id, comp_id, jump_id, round_no, round_type, date, codex, source_rl) "
                           "VALUES (2, 1, 'b', 2, 'W', '2026-12-28', '2027JP0364', '2027JP0364RL')")
        put(2)
        data = lists()
        self.assertEqual(totals(data), {"Two Yves": 180, "One Xaver": 160, "NEW Zeno": 80})   # Yves: no code in the standing
        self.assertEqual(data["progress"], {"done": 2, "of": 3, "provisional": 1, "over": False})
        self.assertEqual((data["running"]["done"], data["running"]["of"]), (1, 2))   # beside the quotas: the official ones
        self.assertEqual([e["key"] for c in data["columns"] for e in c["list"] if e.get("provisional")], ["COC|2026/2027|2"])
        # the standing of the FIS arrives: it counts
        connection.execute("UPDATE cup_standing SET points = ? WHERE fis_code = 1", (json.dumps({"1": 100, "2": 45}),))
        data = lists()
        self.assertEqual((totals(data), data["progress"]["provisional"]), ({"One Xaver": 145, "Two Yves": 80}, 0))
        # the season standings (FC, AC) alike
        for table in ("cup_standing", "cup_standing_event"):
            connection.execute(f"UPDATE {table} SET cup = 'FC'")
        connection.execute("UPDATE competition SET category = 'FC'")
        connection.execute("UPDATE cup_standing SET points = ? WHERE fis_code = 1", (json.dumps({"1": 100}),))
        data = rankings.season_list(connection, "FC", "M", today="2026-12-28")
        self.assertEqual(totals(data), {"Two Yves": 180, "One Xaver": 160, "NEW Zeno": 80})
        self.assertEqual([e["key"] for e in data["events"] if e.get("provisional")], ["2"])
        # a team event (shared ranks) gives none
        connection.execute("UPDATE jump SET rank = 1 WHERE rank IS NOT NULL")
        self.assertEqual(rankings.season_list(connection, "FC", "M", today="2026-12-28")["progress"]["provisional"], 0)
        connection.close()

    def test_best_per_nation(self):
        ranked = [{"nsa": "AUT", "points": 200}, {"nsa": "AUT", "points": 150},
                  {"nsa": "FRA", "points": 100}, {"nsa": "GER", "points": 90}, {"nsa": "NOR", "points": 80}]
        self.assertEqual([a["nsa"] for a in rankings._best_per_nation(ranked, 3)], ["AUT", "FRA", "GER"])

    def test_period_ranking_ties_by_better_ranks(self):
        events = {"s|1": {"period": (2026, 3)}, "s|2": {"period": (2026, 3)}}
        jumpers = {"a": {"fis_code": 1, "name": "A", "nsa": "AUT", "events": {"s|1": 50, "s|2": 50}},
                   "b": {"fis_code": 2, "name": "B", "nsa": "GER", "events": {"s|1": 100}}}
        self.assertEqual([a["name"] for a in rankings._period_ranking(events, jumpers, (2026, 3))], ["B", "A"])


    def test_wrl_allocation_moves_up(self):
        connection = db.connect(":memory:")
        connection.execute("INSERT INTO cup_standing_event(cup, gender, season, event_no, place, date) "
                           "VALUES ('WC','M','2026/2027',1,'A','2026-12-01')")
        rows = [("WC", "M", "2026/2027", f"AUT {i}", "AUT", 1000 + i, json.dumps({"1": 100 - i})) for i in range(7)]
        rows += [("WC", "M", "2026/2027", "SUI 1", "SUI", 2000, json.dumps({"1": 50}))]
        connection.executemany("INSERT INTO cup_standing(cup, gender, season, name, nsa, fis_code, points) VALUES (?,?,?,?,?,?,?)", rows)
        connection.row_factory = lambda cursor, row: {d[0]: v for d, v in zip(cursor.description, row)}
        data = rankings.wrl(connection, "M", 2026, 3, today="2026-12-20")
        self.assertEqual([r.get("alloc") for r in data["rows"]], [1, 2, 3, 4, 5, None, None, 6])
        self.assertTrue(data["rows"][5]["over"])
        connection.close()

    def test_wc_quota_rules_per_season(self):
        """Men: top 55 of the WRL without moving up to 2020/21, then 50/6, 45/5 (at most 6), 45/5 (at most 7)."""
        for season, expected in ((2019, (55, 6, False, 7)), (2021, (50, 6, True, 7)), (2022, (50, 6, True, 7)),
                                 (2023, (45, 5, True, 6)), (2024, (45, 5, True, 7)), (2026, (45, 5, True, 7))):
            connection = db.connect(":memory:")
            connection.row_factory = lambda cursor, row: {d[0]: v for d, v in zip(cursor.description, row)}
            name = f"{season}/{season + 1}"
            connection.execute("INSERT INTO cup_standing_event(cup, gender, season, event_no, place, date) "
                               "VALUES ('WC','M',?,1,'A',?)", (name, f"{season}-12-01"))
            rows = [("WC", "M", name, f"AUT {i}", "AUT", 1000 + i, json.dumps({"1": 900 - i})) for i in range(8)]
            rows += [("WC", "M", name, f"X {i}", f"N{i // 4:02d}", 2000 + i, json.dumps({"1": 500 - i})) for i in range(60)]
            connection.executemany("INSERT INTO cup_standing(cup, gender, season, name, nsa, fis_code, points) VALUES (?,?,?,?,?,?,?)", rows)
            data = rankings.wrl(connection, "M", season, 3, today=f"{season}-12-28")
            rules = data["rules"]
            self.assertEqual((rules["top"], rules["per_nation"], rules["skip"], rules["max"]), expected)
            placed = [r for r in data["rows"] if r.get("alloc")]
            self.assertEqual(sum(r["nsa"] == "AUT" for r in placed), expected[1])
            self.assertEqual(len(placed), 53 if season == 2019 else expected[0])   # 2019: the places of the 7th and 8th are lost
            connection.close()

    def test_jwsc_places(self):
        """The first 3, one per nation, nobody moves up; valid until the next JWSC of the FIS calendar."""
        rows = [{"rank": i + 1, "nsa": nsa, "name": nsa} for i, nsa in enumerate(["AUT", "USA", "AUT", "SLO", "GER", "NOR", "FIN"])]
        results = lambda *a: [{"date": "2026-03-05", "place": "X", "codex": "1", "rows": [dict(r) for r in rows]}]
        connection = sqlite3.connect(":memory:")
        connection.row_factory = sqlite3.Row
        connection.execute("CREATE TABLE calendar(date, place, cat1, gender)")
        connection.executemany("INSERT INTO calendar VALUES (?,?,?,?)", [("2026-03-07", "X", "WJC", "M"),
            ("2027-01-20", "Otepaa", "WJC", "W"), ("2027-01-21", "Otepaa", "WJC", "M"), ("2027-01-23", "Otepaa", "WJC", "M")])
        with mock.patch.object(rankings, "_jwsc_results", results):
            valid = rankings.jwsc_quota(connection, "M", "2027-01-17")
            self.assertEqual([r["nsa"] for r in valid["places"]], ["AUT", "USA"])
            self.assertEqual([(r["nsa"], r["place"]) for r in valid["shown"]], [("AUT", True), ("USA", True), ("AUT", False), ("SLO", False), ("GER", False), ("NOR", False)])   # 4 to 6: only shown
            self.assertEqual((valid["next"], valid["next_place"], valid["over"]), ("2027-01-21", "Otepaa", False))
            self.assertEqual(valid["until"], "2027-01-17")   # the Sunday before the week of the JWSC
            self.assertTrue(rankings.jwsc_quota(connection, "M", "2027-01-18")["over"])
            after = rankings.jwsc_quota(connection, "M", "2027-02-01")
            self.assertEqual((after["places"], after["over"], after["next"]), ([], True, "2027-01-21"))
            self.assertEqual(rankings.jwsc_quota(connection, "M", "2026-01-01"), {"places": []})
        connection.close()

    def test_wc_resolver(self):
        resolve, dates = rankings._resolver({(2025, 5): ("2026-01-10", "2026-01-25"), (2025, 6): ("2026-01-30", "2026-03-01"),
                                             (2025, 7): ("2026-03-06", "2026-03-29")})
        self.assertEqual(resolve("2026-01-27"), (2025, 5))     # between two periods: the one before
        # made up on the Friday before a period (Lahti 2024 for Szczyrk): the new one; still inside a period: that one
        self.assertEqual([resolve(d) for d in ("2026-01-28", "2026-03-04", "2026-03-01")], [(2025, 6), (2025, 7), (2025, 6)])
        self.assertEqual(resolve("2026-02-25"), (2025, 6))     # P6 to 1 March (not 21 Feb)
        self.assertEqual(resolve("2024-02-25"), (2023, 6))     # season without FIS dates: the rules
        self.assertEqual(dates(2025, 6), ("2026-01-30", "2026-03-01"))



class CardStateTests(unittest.TestCase):
    """The worked example of the FIS Sanction & Status Guide 2026/27 (section 6)."""

    def card(self, card, day, until, place="X", superseded=None, red=None, category="WC"):
        return {"card": card, "race_date": day, "valid_until": until, "place": place, "category": category,
                "superseded_by": superseded, "red_number": red}

    def test_windows(self):
        a = self.card("Yellow", "2026-07-31", "2027-07-31", superseded="Red card of 10.08.2026 (Codex 0001)")
        b = self.card("Red", "2026-08-10", "2027-08-10", place="Bee", red=1)
        c = self.card("Yellow", "2026-10-15", "2027-10-15", superseded="Red card of 01.08.2027 (Codex 0002)")
        d = self.card("Red", "2027-08-01", "2028-08-01", red=2)
        def state(day, place=None):
            found = rankings.card_state([a, b, c, d], day, place)
            return found and {k: v for k, v in found.items() if k != "active"}
        self.assertEqual(state("2026-08-01"), {"band": "yellow"})
        self.assertEqual(state("2026-08-10", "Bee"), {"band": "red", "card": "Red"})   # A ends with B
        self.assertEqual(state("2026-11-01"), {"band": "yellow-red"})                  # C in the red window
        self.assertEqual(state("2027-08-05"), {"band": "dark"})                        # D-I inside B
        self.assertEqual(state("2028-09-01"), None)
        # without D: after the red window, C alone
        self.assertEqual(rankings.card_state([a, b, {**c, "superseded_by": None}], "2027-09-01"), {"band": "yellow", "active": [2]})
        self.assertEqual(rankings.card_state([a, b, c, d], "2026-11-01")["active"], [1, 2])

    def test_qualification_the_day_before(self):
        q = self.card("Yellow", "2026-12-04", "2027-12-04", place="Wisla", category="QUA")
        self.assertEqual(rankings.card_state([q], "2026-12-05", "Wisla (POL)"), {"band": "yellow", "active": [0], "card": "Yellow"})
        self.assertEqual(rankings.card_state([q], "2026-12-06", "Wisla (POL)"), {"band": "yellow", "active": [0]})


    def test_two_competitions_on_one_day(self):
        """Lahti COC 09.12.2026, 0388 and 0389: the card only at its own competition."""
        first = {**self.card("Yellow", "2026-12-09", "2027-12-08", place="Lahti", category="COC"), "codex": "2027JP0388"}
        state = lambda card, codex: rankings.card_state([card], "2026-12-09", "Lahti (FIN)", codex)
        self.assertEqual(state(first, "0388"), {"band": "yellow", "active": [0], "card": "Yellow"})
        self.assertEqual(state(first, "0389"), {"band": "yellow", "active": [0]})
        self.assertEqual(state({**first, "codex": "2027JP0389"}, "0388"), None)   # not given yet
        self.assertEqual(state(first, None)["card"], "Yellow")

    def test_missed_competitions_of_the_fis_list(self):
        text = ("03.10.2026 Rasnov FC Men's Individual Normal Hill (0309)\n"
                "25.10.2026 Klingenthal GP Mixed Team Large Hill (0279)\n"
                "21.11.2026 Lillehammer WC Men's Individual Large Hill (0001) – counted 2 of 2")
        self.assertTrue(rankings._missed(text, "FC", "2026-10-03", "Rasnov (ROU)"))
        self.assertTrue(rankings._missed(text, "WC", "2026-11-21", "Lillehammer, NOR (HS140)"))
        self.assertFalse(rankings._missed(text, "COC", "2026-10-03", "Rasnov (ROU)"))
        self.assertFalse(rankings._missed(text, "GP", "2026-10-25", "Klingenthal (GER)"))   # a team event
        lahti = "09.12.2026 Lahti COC Men's Individual Normal Hill (0389) – counted 1 of 2"
        self.assertFalse(rankings._missed(lahti, "COC", "2026-12-09", "Lahti, FIN", "0388"))   # two on one day
        self.assertTrue(rankings._missed(lahti, "COC", "2026-12-09", "Lahti, FIN", "0389"))


if __name__ == "__main__":
    unittest.main()
