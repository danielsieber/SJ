import tempfile
import unittest
from pathlib import Path
from unittest import mock

from sie import api, db


def make_db(path: Path) -> None:
    connection = db.connect(path)
    connection.execute("INSERT INTO hill(hill_id, hs, k) VALUES ('Zakopane HS140', 140, 125)")
    connection.execute("INSERT INTO jumper(fis_code, nsa, surname, firstname) VALUES (1, 'SUI', 'IMHOF', 'Remo')")
    connection.executemany(
        "INSERT INTO competition(comp_id, name, date, season, gender, category, place, hill_label, hill_id) "
        "VALUES (?, ?, ?, 2026, ?, ?, ?, ?, ?)",
        [(1, "2026-03-22 M FC Zakopane HS140", "2026-03-22", "M", "FC", "Zakopane", "HS140", "Zakopane HS140"),
         (2, "2026-03-15 W WC Oslo HS134", "2026-03-15", "W", "WC", "Oslo", "HS134", None),
         (3, "2027-01-01 M WC Garmisch HS142", "2027-01-01", "M", "WC", "Garmisch", "HS142", None)],
    )
    rounds = [(10, "01T", 1, "T", "2026JP3202"), (11, "02P", 2, "P", "2026JP3202"),
              (12, "03W", 3, "W", "2026JP3202"), (13, "04W", 4, "W", "2026JP3202"),
              (14, "05W", 5, "W", "2026JP3203")]
    connection.executemany(
        "INSERT INTO round(round_id, comp_id, jump_id, round_no, round_type, codex) VALUES (?, 1, ?, ?, ?, ?)",
        [(rid, f"2026-03-22 M FC Zakopane HS140 {tab}", no, kind, codex) for rid, tab, no, kind, codex in rounds],
    )
    connection.executemany(
        "INSERT INTO jump(round_id, fis_code, start_order, name_pdf, nsa, gate, gate_jury, coach_gate, speed) "
        "VALUES (12, ?, ?, ?, ?, ?, ?, ?, ?)",
        [(1, 2, "IMHOF Remo", "SUI", 20, None, None, 92.6),
         (900001, 1, "KOT Jure", "SLO", 18, 20, "CoachReq", 91.0)],
    )
    connection.execute("INSERT INTO jump(round_id, fis_code, start_order, status) VALUES (12, 5, 0, 'DNS')")
    connection.commit()
    connection.close()


class ApiTests(unittest.TestCase):
    def setUp(self):
        self.directory = tempfile.TemporaryDirectory()
        path = Path(self.directory.name) / "sie.db"
        make_db(path)
        self.connection = api.open_readonly(path)

    def tearDown(self):
        self.connection.close()
        self.directory.cleanup()

    def test_competitions_newest_first_without_future(self):
        names = [c["name"] for c in api.competitions(self.connection, today="2026-11-28")]
        self.assertEqual(names, ["2026-03-22 M FC Zakopane HS140", "2026-03-15 W WC Oslo HS134"])

    def test_event_under_way_is_listed(self):
        # named after its last day (Wisla 2026: the men on Sunday), listed from its first round on
        path = Path(self.directory.name) / "sie.db"
        connection = db.connect(path)
        with connection:
            connection.execute("INSERT INTO round(round_id, comp_id, jump_id, round_no, round_type, codex, date) "
                               "VALUES (20, 3, 'Garmisch 01T', 1, 'T', '2027JP0001', '2026-12-30')")
        connection.close()
        names = [c["name"] for c in api.competitions(self.connection, today="2026-12-30")]
        self.assertEqual(names[0], "2027-01-01 M WC Garmisch HS142")
        self.assertNotIn("2027-01-01 M WC Garmisch HS142",
                         [c["name"] for c in api.competitions(self.connection, today="2026-12-29")])

    def test_competition_with_rounds_and_jumps(self):
        comp = api.competition(self.connection, 1)
        self.assertEqual(comp["hill"]["k"], 125)
        self.assertEqual([(r["tab"], r["label"]) for r in comp["rounds"]],
                         [("01T", "Training 1"), ("02P", "Trial"), ("03C", "Comp 1"),
                          ("04C", "Comp 2"), ("05C", "Comp 1")])
        jumps = comp["rounds"][2]["jumps"]
        self.assertEqual([j["start_order"] for j in jumps], [0, 1, 2])
        self.assertEqual([j["short"] for j in jumps], ["", "JKO", "RIM"])  # without jumper row: from the PDF name
        self.assertEqual(jumps[1]["gate_jury"], 20)
        self.assertEqual([j["order"] for j in jumps], [None, 1, 2])
        self.assertIsNone(api.competition(self.connection, 99))

    def test_speed_under_50_not_measured(self):
        jumps = [{"speed": 0.0, "speed_rank": 26}, {"speed": 88.4, "speed_rank": 1}, {"speed": None, "speed_rank": None}]
        api.drop_unmeasured_speed(jumps)
        self.assertEqual([(j["speed"], j["speed_rank"]) for j in jumps], [(None, None), (88.4, 1), (None, None)])

    def test_speed_off_the_gate_trend_not_measured(self):
        """More than 6 km/h off the trend: Belshaw 109.8 km/h. From a low gate (Courchevel Q 14.08.2024): real."""
        def round_(speeds):
            return {"jumps": [{"speed": v, "gate": gate, "status": None, "speed_rank": n, "tas": v}
                              for n, (gate, v) in enumerate(speeds, 1)]}
        first = round_([(20, 109.8)] + [(20, round(93.0 + n / 10, 1)) for n in range(8)]
                       + [(10, 87.6), (10, 87.7), (10, 87.8), (10, 87.9), (10, 80.0), (0, 93.1)])   # gate 0: not in the list
        few = round_([(20, 93.0), (20, 93.2), (20, 60.0)])   # too few to tell
        no_gate = round_([(None, 97.8)] + [(None, 89.0)] * 5)
        slope = api.add_speed_deviation([first, few, no_gate])
        jumps = first["jumps"]
        self.assertEqual([j["speed"] for j in jumps if j["speed"] is None or j["gate"] == 10], [None, 87.6, 87.7, 87.8, 87.9, None])
        self.assertEqual((jumps[0]["tas"], jumps[0]["speed_dev"], jumps[0]["speed_rank"]), (None, None, None))
        self.assertEqual((jumps[8]["speed_rank"], jumps[8]["speed_rank_of"]), (1, 13))
        self.assertEqual((jumps[-1]["speed"], jumps[-1]["speed_dev"]), (93.1, None))
        self.assertAlmostEqual(slope, 0.56, places=2)
        self.assertEqual([j["speed"] for j in few["jumps"]], [93.0, 93.2, 60.0])
        self.assertEqual([j["speed"] for j in no_gate["jumps"]], [None] + [89.0] * 5)

    def test_judges_under_18_not_judged(self):
        jumps = [{"jpts": 0.0, "j_a": 0.0, "j_b": 0.0, "j_c": 0.0, "j_d": 0.0, "j_e": 0.0},
                 {"jpts": 21.0, "j_a": 7.0, "j_b": 7.0, "j_c": 7.0, "j_d": 7.0, "j_e": 7.0}]
        api.drop_unmeasured_judges(jumps)
        self.assertEqual([(j["jpts"], j["j_a"]) for j in jumps], [(None, None), (21.0, 7.0)])

    def test_placeholder_marks_not_judged(self):
        marks = {f"j_{x}": 20.0 for x in "abcde"}
        jump = {"jpts": 60.0, "dpts": 50.0, "wpts": 4.5, "gate_pts": None, "rpts": 114.5, **marks}
        jumps = [dict(jump) for _ in range(5)]
        api.drop_placeholder_judges(jumps)
        self.assertEqual([(j["jpts"], j["j_e"], j["rpts"]) for j in jumps], [(None, None, 54.5)] * 5)
        jumps = [dict(jump) for _ in range(5)] + [{**jump, "jpts": 54.0, "j_a": 18.0}]   # a judged round
        api.drop_placeholder_judges(jumps)
        self.assertEqual(jumps[0]["jpts"], 60.0)

    def test_single_round_total_and_no_jump(self):
        connection = db.connect(":memory:")
        connection.execute("INSERT INTO competition(comp_id, name) VALUES (9, 'x')")
        connection.executemany("INSERT INTO round(round_id, comp_id, jump_id, round_no, round_type, codex, source_rl) "
                               "VALUES (?, 9, ?, ?, ?, ?, ?)",
                               [(91, "r1", 1, "W", "C1", "C1RL"), (92, "r2", 2, "W", "C2", "C2RL1"),
                                (93, "r3", 3, "W", "C3", "C3RL"), (94, "r4", 4, "P", "C1", "C1RTRIA")])
        connection.executemany("INSERT INTO jump(round_id, fis_code, bib, distance, dpts, jpts, wpts, rpts, status) "
                               "VALUES (?,?,?,?,?,?,?,?,?)",
                               [(91, 1, "1", 100.0, 60.0, 50.0, 2.5, None, None), (91, 2, "2", None, None, None, None, None, "DNS"),
                                (92, 1, "1", 100.0, 60.0, 50.0, 2.5, None, None), (93, 1, "1-1", 100.0, 60.0, 50.0, 2.5, None, None),
                                (94, 1, "1", 0.0, None, None, 0.0, 0.0, None)])
        connection.row_factory = lambda cursor, row: {d[0]: v for d, v in zip(cursor.description, row)}
        rounds = [{"round_id": n} for n in (91, 92, 93, 94)]
        for round_ in rounds:
            api.load_round(connection, round_, None)
        self.assertEqual([[j["total"] for j in r["jumps"]] for r in rounds], [[112.5, None], [None], [None], [None]])
        self.assertEqual([rounds[3]["jumps"][0][k] for k in ("distance", "wind", "rpts")], [None, None, None])

    def test_rank_after_cut(self):
        """Round 1: A 1st, B 2nd, C 3rd, D 4th; round 2 only A, B: B DSQ -> C is 2nd, D 3rd."""
        connection = db.connect(":memory:")
        connection.execute("INSERT INTO competition(comp_id, name) VALUES (9, 'x')")
        connection.executemany("INSERT INTO round(round_id, comp_id, jump_id, round_no, round_type, codex) "
                               "VALUES (?, 9, ?, ?, 'W', 'C1')", [(91, "r1", 1), (92, "r2", 2)])
        connection.executemany("INSERT INTO jump(round_id, fis_code, start_order, rank, total, status) VALUES (?,?,?,?,?,?)",
                               [(91, 1, 1, 1, 130.0, None), (91, 2, 2, 2, 120.0, None), (91, 3, 3, 3, 110.0, "Not Qualified"),
                                (91, 4, 4, 4, 100.0, "Not Qualified"), (91, 5, 5, None, None, "DSQ"),
                                (92, 1, 1, 1, 260.0, None), (92, 2, 2, None, None, "DSQ")])
        connection.row_factory = lambda cursor, row: {d[0]: v for d, v in zip(cursor.description, row)}
        rounds = connection.execute("SELECT round_id, round_type, codex FROM round ORDER BY round_no").fetchall()
        self.assertEqual([api.rank_after_cut(connection, rounds, 91, fis) for fis in (1, 3, 4, 5)], [None, 2, 3, None])
        self.assertIsNone(api.rank_after_cut(connection, rounds, 92, 1))
        self.assertEqual(api.rank_after_cut(connection, rounds, 91, 2), "DSQ")   # from 2025/26: no rank
        # the whole competition (SJP52): B without a rank, not after the finalists by round 1 (Schneider,
        # FC Einsiedeln 12.09.2026: 6th of round 1, DSQ, was 28th in SJP52)
        self.assertEqual(api.codex_ranks(connection, rounds), {1: 1, 3: 2, 4: 3})
        # before 2026/27 the DSQ of the final round keeps round 1 (Oberstdorf 25.01.2025:
        # Kraft 12th of round 1, DSQ, 29th): B 2nd with 120, C and D after him
        old = [{**r, "date": "2025-01-25"} for r in rounds]
        self.assertEqual([api.rank_after_cut(connection, old, 91, fis) for fis in (1, 2, 3, 4, 5)], [None, 2, 3, 4, None])
        self.assertEqual(api.codex_ranks(connection, old), {1: 1, 2: 2, 3: 3, 4: 4})
        # who kept round 1 all the same (Seto, Klingenthal 13.12.2025): ranked with it, the others after her
        with mock.patch.object(api, "DSQ_KEEPS", {(2, "C1")}):
            self.assertEqual([api.rank_after_cut(connection, rounds, 91, fis) for fis in (2, 3)], [2, 3])
            self.assertEqual(api.codex_ranks(connection, rounds), {1: 1, 2: 2, 3: 3, 4: 4})
        # DNS in the final round (any season): ranked with round 1 (Wolny, Oberhof 15.02.2026: 29th, DNS, 30th)
        connection.execute("UPDATE jump SET status = 'DNS' WHERE round_id = 92 AND fis_code = 2")
        self.assertEqual([api.rank_after_cut(connection, rounds, 91, fis) for fis in (2, 3)], [2, 3])
        self.assertEqual(api.codex_ranks(connection, rounds), {1: 1, 2: 2, 3: 3, 4: 4})
        connection.close()

    def test_short_name(self):
        self.assertEqual(api.short_name("PEIER", "Killian"), "KPE")
        self.assertEqual(api.short_name("DE LEEUW", "Marc"), "MDE")

    def test_hs95_rounded_down_to_half_metre(self):
        self.assertEqual(api.hs95(140), 133.0)
        self.assertEqual(api.hs95(117), 111.0)
        self.assertEqual(api.hs95(105), 99.5)
        self.assertEqual(api.competition(self.connection, 1)["hill"]["hs95"], 133.0)

    def test_jumpers_with_jumps(self):
        jumpers = {j["fis_code"]: j for j in api.jumpers(self.connection)}
        self.assertEqual(set(jumpers), {1, 5, 900001})
        self.assertEqual((jumpers[1]["nsa"], jumpers[1]["surname"], jumpers[1]["jumps"]), ("SUI", "IMHOF", 1))
        self.assertEqual(jumpers[900001]["nsa"], "SLO")   # no jumper row: from the jump
        self.assertEqual(jumpers[1]["pdf_nsas"], "SUI")   # NSAs of his result lists (search: AIN besides BLR)

    def test_jumper_events_with_his_rounds(self):
        data = api.jumper(self.connection, 1)
        self.assertEqual(data["jumper"]["surname"], "IMHOF")
        [event] = data["events"]
        self.assertEqual((event["name"], event["hill"]), ("2026-03-22 M FC Zakopane HS140", {"k": 125, "hs": 140, "pts_per_m": None}))
        [round_] = event["rounds"]
        self.assertEqual((round_["tab"], round_["label"]), ("03C", "Comp 1"))
        self.assertEqual(round_["round_type"], "W")
        self.assertEqual((round_["best"]["speed_dev"], round_["best"]["speed_dev_10"]), (0.0, None))   # alone at his gate
        self.assertEqual(round_["jump"]["fis_code"], 1)
        self.assertEqual(round_["jump"]["speed_rank"], 1)
        self.assertIsNone(api.jumper(self.connection, 99))

    def test_round_points_without_rpts(self):
        base = {"status": None, "rpts": None, "dpts": 64.5, "jpts": 51.0, "wpts": -3.1, "gate_pts": 7.2}
        self.assertEqual(api.round_points(base), 119.6)
        self.assertEqual(api.round_points({**base, "rpts": 120.0}), 120.0)
        self.assertIsNone(api.round_points({**base, "dpts": None}))
        self.assertIsNone(api.round_points({**base, "status": "DSQ"}))

    def test_round_points_filled_where_the_list_has_none(self):
        # Qualification lists print no round points: the tooltip and P1 need them.
        base = {"status": None, "rpts": None, "dpts": 105.0, "jpts": 55.5, "wpts": 1.9, "gate_pts": 5.3}
        jumps = [dict(base), {**base, "rpts": 150.0}, {**base, "status": "DNS", "dpts": None}]
        api.add_round_points(jumps)
        self.assertEqual([j["rpts"] for j in jumps], [167.7, 150.0, None])

    def test_final_ranks_per_codex(self):
        rounds, mine = [], {}

        def round_(kind, codex, rank=None, status=None, jumped=True):
            rounds.append({"round_id": len(rounds), "round_type": kind, "codex": codex})
            if jumped:
                mine[len(rounds) - 1] = {"rank": rank, "status": status}
        round_("T", "A", 12)
        round_("W", "A", 32)
        round_("W", "A", 12)                    # final round: 12.
        round_("Q", "QB", 5)                    # qualification: own codex
        round_("W", "B", 7)
        round_("W", "B", None)                  # not qualified for round 2: 7.
        round_("Q", "QC", 55)
        round_("W", "C", jumped=False)          # not qualified: DNQ
        round_("Q", "QD", None, "DSQ")
        round_("W", "D", jumped=False)          # disqualified in the qualification
        round_("Q", "QE", 60, "Not Qualified")  # no competition in the data: the list says it
        round_("Q", "QF", 8)                    # no competition in the data: unknown
        self.assertEqual(api.final_ranks(rounds, mine), [12, 7, "DNQ", "DSQ", "DNQ"])
        self.assertEqual([r for _, r in api.final_results(rounds, mine)], [2, 4, 6, 8, 10])

    def test_round_pdf(self):
        self.assertIsNone(api.round_pdf(self.connection, 12, "rl"))   # no source in the test data
        self.assertIsNone(api.round_pdf(self.connection, 12, "xx"))

    def test_read_only(self):
        with self.assertRaises(Exception):
            self.connection.execute("DELETE FROM competition")


def jump(order, gate=None, gate_pts=None, status=None, coach=None, gate_jury=None, distance=None,
         wpts=None, jpts=None):
    return {"start_order": order, "status": status, "gate": gate, "gate_jury": gate_jury,
            "coach_gate": coach, "gate_pts": gate_pts, "distance": distance, "wpts": wpts,
            "jpts": jpts, "rpts": None, "dpts": None, "speed": None, "speed_rank": None, "distance_rank": None,
            "name_pdf": "PEIER Killian", "nsa": "SUI", "jumper_nsa": "SUI",
            "surname": None, "firstname": None}


class RoundTests(unittest.TestCase):
    """Zakopane HS140, Trial 1 (2026-03-21): Peier on coach request at gate 20."""

    def setUp(self):
        self.hill = {"hs": 140, "hs95": 133.0, "k": 125, "pts_per_m": 1.8, "pts_gate_dgw": 4.75}
        self.jumps = [
            jump(1, 17, None, distance=110.5, wpts=-0.9),
            jump(2, 19, -9.5, distance=125.5, wpts=1.3),
            jump(3, status="DNS"),
            jump(4, status="NPS"),
            jump(5, 21, -19.1, distance=123.5, wpts=-3.0),
            jump(6, 20, -19.1, coach="CoachReq", gate_jury=21, distance=125.5, wpts=2.3),
            jump(7, status="DSQ"),
            jump(8, 23, -28.6, distance=131.0, wpts=-0.4),
        ]
        api.add_order_and_names(self.jumps)
        api.add_gate_in_effect(self.jumps)
        self.points = api.gate_points(self.jumps)

    def test_order_counts_nps_but_not_dns(self):
        self.assertEqual([j["order"] for j in self.jumps], [1, 2, None, 3, 4, 5, 6, 7])

    def test_gate_in_effect_for_nps_and_dsq(self):
        self.assertEqual([j["gate_now"] for j in self.jumps], [17, 19, None, 19, 21, 21, 21, 23])

    def test_gate_points_known_interpolated_and_extrapolated(self):
        self.assertEqual(self.points[17], 0.0)      # base gate: no gate points in the list
        self.assertEqual(self.points[19], -9.5)
        self.assertEqual(self.points[20], -14.3)    # between 19 and 21
        self.assertEqual(self.points[22], -23.9)
        self.assertEqual(min(self.points), 16)      # one gate more on each side
        self.assertEqual(max(self.points), 24)

    def test_no_gate_points_without_any_in_the_list(self):
        self.assertEqual(api.gate_points([jump(1, 17), jump(2, 19)]), {})

    def test_coach_request_not_reaching_hs95(self):
        api.add_coach_request(self.jumps, self.points, self.hill)
        peier = self.jumps[5]
        self.assertEqual(peier["jury_gate_pts"], -19.1)
        self.assertFalse(peier["coach_success"])
        self.assertEqual(peier["coach_pts"], 0.0)
        self.assertEqual(peier["coach_missed"], 4.8)

    def test_coach_request_reaching_hs95(self):
        self.jumps[5].update(distance=134.0, gate_pts=-14.3)
        api.add_coach_request(self.jumps, self.points, self.hill)
        peier = self.jumps[5]
        self.assertTrue(peier["coach_success"])
        self.assertEqual(peier["coach_pts"], 4.8)
        self.assertNotIn("coach_missed", peier)

    def test_dgw_and_ranks(self):
        api.add_dgw(self.jumps, self.hill)
        api.add_ranks(self.jumps)
        peier = self.jumps[5]
        self.assertEqual(peier["dgw"], 100.4)                   # 100.389, 0.1 m
        self.assertEqual(peier["dg"], 99.1)                     # without the wind
        self.assertEqual(peier["dw"], round(peier["distance"] + peier["wpts"] / 1.8, 1))  # without the gate
        self.assertIsNone(self.jumps[3]["dw"])
        self.assertIsNone(self.jumps[3]["dgw"])                 # NPS
        self.assertEqual([j["wind_rank"] for j in self.jumps],  # 1 = most wind points
                         [4, 2, None, None, 5, 1, None, 3])
        self.assertEqual([j["distance_rank"] for j in self.jumps],  # computed: none in the list
                         [5, 2, None, None, 4, 2, None, 1])

    def test_true_air_speed(self):
        jumps = [jump(1, 20, distance=100.0), jump(2, 20, distance=100.0)]
        jumps[0].update(speed=92.9, wind=-1.0)
        jumps[1].update(speed=92.0, wind=None)
        api.add_dgw(jumps, self.hill)
        self.assertEqual([j["tas"] for j in jumps], [89.3, None])

    def test_median_deviation_per_gate(self):
        jumps = [jump(1, 20, distance=100.0), jump(2, 20, distance=110.0), jump(3, 20, distance=104.0),
                 jump(4, 21, distance=120.0), jump(5, status="NPS")]
        for j, speed in zip(jumps, (90.0, 91.0, 92.0, 93.0, None)):
            j["speed"] = speed
        api.add_median_deviation(jumps)
        self.assertEqual([j["distance_dev"] for j in jumps], [-4.0, 6.0, 0.0, 0.0, None])
        self.assertEqual([j["speed_dev"] for j in jumps], [-1.0, 0.0, 1.0, 0.0, None])

    def test_distance_points_where_the_list_has_none(self):
        self.jumps[0]["dpts"] = 99.9                            # printed: kept
        api.add_distance_points(self.jumps, self.hill)
        self.assertEqual([j["dpts"] for j in self.jumps],
                         [99.9, 60.9, None, None, 57.3, 60.9, None, 70.8])
        api.add_distance_points(self.jumps[1:2] , {"k": 200, "pts_per_m": 1.2})
        self.assertEqual(self.jumps[1]["dpts"], 60.9)           # already set

    def test_country_of_a_mixed_team(self):
        jumps = [jump(1), jump(2)]
        jumps[1].update(nsa="LAD", jumper_nsa="UKR")
        api.add_order_and_names(jumps)
        self.assertEqual([j["country"] for j in jumps], ["SUI", "UKR"])

    def test_country_of_a_neutral_athlete(self):
        jumps = [jump(1), jump(2)]
        jumps[0].update(nsa="AIN", jumper_nsa="BLR")
        jumps[1].update(nsa="AIN", jumper_nsa=None)   # not in the list yet: AIN
        api.add_order_and_names(jumps)
        self.assertEqual([j["country"] for j in jumps], ["BLR", "AIN"])

    def test_ranks_per_gate_of_how_many(self):
        api.add_dgw(self.jumps, self.hill)
        api.add_ranks(self.jumps)
        # distances: gate 17: 110.5; 19: 125.5; 21: 123.5; 20: 125.5 (coach); 23: 131.0
        self.assertEqual([(j["distance_gate_rank"], j["distance_gate_rank_of"]) for j in self.jumps],
                         [(1, 1), (1, 1), (None, None), (None, None), (1, 1), (1, 1), (None, None), (1, 1)])
        self.assertEqual(self.jumps[0]["wind_rank_of"], 5)
        self.assertIsNone(self.jumps[3]["wind_rank_of"])   # NPS

    def test_equal_values_share_the_rank(self):
        jumps = [{"status": None, "x": v} for v in (3, 5, 5, 1)]
        api.rank(jumps, "x", "x_rank")
        self.assertEqual([j["x_rank"] for j in jumps], [3, 1, 1, 4])


if __name__ == "__main__":
    unittest.main()


class FisEventUrlTests(unittest.TestCase):
    def test_event_or_calendar(self):
        import sqlite3
        from sie import api
        c = sqlite3.connect(":memory:")
        c.execute("CREATE TABLE calendar (codex TEXT PRIMARY KEY, season INTEGER, date TEXT, eventid TEXT)")
        c.execute("INSERT INTO calendar VALUES ('2027JP0392', 2027, '2026-12-12', '63470')")
        self.assertEqual(api.fis_event_url(c, ["2027JP0393", "2027JP0392"]),
                         "https://www.fis-ski.com/DB/general/event-details.html?sectorcode=JP&eventid=63470&seasoncode=2027")
        # not in the calendar (an older season): the FIS calendar filtered by season and codex
        self.assertEqual(api.fis_event_url(c, ["2023JP3275", "2023JP3274"]),
                         "https://www.fis-ski.com/DB/ski-jumping/calendar-results.html?sectorcode=JP&seasoncode=2023&racecodex=3274")
        self.assertIsNone(api.fis_event_url(c, [None, ""]))
