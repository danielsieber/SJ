"""Golf: the field strength against the best of the world of the same Elo list."""
import unittest
from unittest import mock

from sie import golf


def history(shift):
    """Two lists: 40 jumpers from 2000 down by 10, the second list lower by shift (the summer)."""
    return {"dates": ["2026-03-29", "2026-10-25"],
            "jumpers": [{"fis_code": f, "elo": [2000 - 10 * f, 2000 - 10 * f - shift]} for f in range(40)]}


def event(day, starters):
    return {"date": day, "ranks": {f: k + 1 for k, f in enumerate(starters)}, "quali": set(), "cup": "WC"}


class FieldTests(unittest.TestCase):
    def test_same_field_same_points(self):
        best, weaker = range(30), range(5, 40)
        events = [event("2026-04-01", best), event("2026-11-01", best),
                  event("2026-04-01", weaker), event("2026-11-01", weaker)]
        golf._field(events, history(150))
        factors = [golf._factor(e) for e in events]
        self.assertAlmostEqual(factors[0], 1.0)   # the best 30 of the world: 100 points
        self.assertAlmostEqual(factors[1], 1.0)   # also when the whole scale sank
        self.assertAlmostEqual(factors[2], factors[3])
        self.assertAlmostEqual(events[2]["gap"], -50.0)

    def test_only_active_jumpers_of_the_world(self):
        starters = range(5, 35)   # the best five are injured
        events = [event("2026-11-01", starters)]
        golf._field(events, history(0), lambda day: set(range(8, 40)))
        self.assertAlmostEqual(golf._factor(events[0]), 1.0)

    def test_small_field_is_not_above_the_maximum(self):
        events = [event("2026-11-01", range(15)), event("2026-11-01", range(5)), event("2026-01-01", range(30))]
        golf._field(events, history(0))
        self.assertAlmostEqual(golf._factor(events[0]), 1.0)
        self.assertEqual(golf._factor(events[1]), 0.0)   # fewer than 10 rated starters
        self.assertEqual(golf._factor(events[2]), 0.0)   # no list before


class StandingTests(unittest.TestCase):
    def full(self, day, starters=range(30), cup="WC"):
        return {**event(day, starters), "gap": 0.0, "cup": cup}

    def test_sum_in_whole_points(self):
        events = [self.full("2026-11-01"), self.full("2026-11-02")]
        standing = golf._standing(golf._inside(events, "2026-11-02"))
        self.assertEqual(standing[0], (1, 200))
        self.assertEqual(standing[1], (2, 184))
        self.assertEqual(standing[2], (3, 2 * 85))   # 84.64: rounded per competition

    def test_equal_sums_equal_rank(self):
        standing = golf._standing([self.full("2026-11-01", [1, 2, 3]), self.full("2026-11-02", [2, 1, 3])])
        self.assertEqual([standing[f][0] for f in (1, 2, 3)], [1, 1, 3])

    def test_competition_replaces_one_of_the_same_week_and_cup(self):
        old = [self.full("2025-12-19", cup="AC"), self.full("2025-12-20"), self.full("2025-12-21"), self.full("2025-12-27")]
        new = [self.full("2026-12-18", cup="AC"), self.full("2026-12-19"), self.full("2026-12-20")]
        days = lambda end, events: [(e["date"], e["cup"]) for e in golf._inside(events, end) if e["date"] < "2026"]
        wc = [("2025-12-20", "WC"), ("2025-12-21", "WC"), ("2025-12-27", "WC")]
        # before the week has begun: all; the Alpen Cup on Friday replaces only the Alpen Cup
        self.assertEqual(days("2026-12-17", old + new), [("2025-12-19", "AC")] + wc)
        self.assertEqual(days("2026-12-18", old + new), wc)
        self.assertEqual(days("2026-12-19", old + new), wc[1:])   # one for one
        self.assertEqual(days("2026-12-20", old + new), wc[2:])
        # cancelled: the old ones drop out when the week is over, in the list of the Sunday
        self.assertEqual(days("2026-12-19", old), [("2025-12-19", "AC")] + wc)
        self.assertEqual(days("2026-12-20", old), wc[2:])
        self.assertEqual(days("2026-12-21", old), wc[2:])


class OlderListTests(unittest.TestCase):
    def test_later_competitions_of_the_period_are_shown_but_do_not_count(self):
        from unittest import mock
        events = [{**event(day, range(30)), "codex": f"2027JP000{k}", "source": "R1", "place": "Ruka", "category": "WC", "round_id": k}
                  for k, day in enumerate(("2026-11-28", "2026-12-05", "2026-12-12"))]
        period = {"label": "2026/27 III", "day": "2026-12-13", "begin": "2026-11-12", "complete": False}
        history_of = {**history(0), "dates": ["2026-03-29", "2026-11-11"]}
        with mock.patch.object(golf, "STALE_OK", [lambda: False]), \
             mock.patch.object(golf, "_events", lambda c, g, a, b: [dict(e) for e in events if a < e["date"] <= b]), \
             mock.patch.object(golf, "_starts", lambda *a, **k: None), \
             mock.patch.object(golf.rankings, "add_cards", lambda c, g, data: data), \
             mock.patch.object(golf.tournament, "_last_day", lambda c: "2026-12-13"), \
             mock.patch.object(golf.tournament, "first_day", lambda *a: "2026-11-02"), \
             mock.patch.object(golf.tournament, "period_list", lambda *a: [dict(period)]), \
             mock.patch.object(golf.tournament, "_time_units", lambda *a: None), \
             mock.patch.object(golf.tournament, "_names", lambda c: {}), \
             mock.patch.object(golf.tournament, "elo_history", lambda *a, **k: history_of), \
             mock.patch.object(golf.tournament.api, "_db_stamp", lambda c: None):
            data = golf.golf(None, "M", "2026-12-07", compare=7)
        self.assertEqual([e["later"] for e in data["columns"][-1]["list"]], [False, False, True])
        self.assertEqual(data["rows"][0]["total"], 200)   # two wins, the third is after the list
        self.assertEqual(len(data["rows"][0]["events"]), 3)
        self.assertEqual((data["compare_until"], data["rows"][0]["move"], data["rows"][0]["sum_change"]), ("2026-11-30", 0, 100))
        self.assertEqual(data["dates"][-2:], ["2026-12-06", "2026-12-13"])



class LinesTests(unittest.TestCase):
    def test_best_and_chosen_together(self):
        """Over time: the best of the favourite nations, the chosen ones, or both (nobody twice)."""
        data = {"dates": ["2026-12-14", "2026-12-21"], "golf_points": [{}, {1: 90, 2: 80, 3: 70, 4: 60}],
                "golf": [{}, {1: 1, 2: 2, 3: 3, 4: 4}], "golf_rated": [0, 4], "period_ends": []}
        names = {1: ("A", "AUT", ""), 2: ("B", "SUI", ""), 3: ("C", "SUI", ""), 4: ("D", "NOR", "")}
        with mock.patch.object(golf, "form", return_value=data), mock.patch.object(golf.tournament, "first_day", return_value=None), \
                mock.patch.object(golf.tournament, "_names", return_value=names):
            shown = lambda **options: [j["fis_code"] for j in golf.lines(None, "M", "golf", **options)["jumpers"]]
            self.assertEqual(shown(nsas={"SUI"}), [2, 3])
            self.assertEqual(shown(nsas={"SUI"}, chosen=[4, 2]), [4, 2])
            self.assertEqual(shown(nsas={"SUI"}, chosen=[4, 2], both=True), [2, 3, 4])
            self.assertEqual(shown(chosen=[4], both=True, limit=2), [1, 2, 4])


if __name__ == "__main__":
    unittest.main()
