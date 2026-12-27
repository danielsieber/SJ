"""Lists › SwissSki selection guidelines (sie/swiss_ski.py)."""
import unittest

from sie import swiss_ski as s


def result(cup, day, rank, event="single"):
    return {"cup": cup, "category": cup, "event": event, "date": day, "place": "X", "comp_id": 1, "rank": rank, "winter": day >= "2026-10-26"}


SUMMER, WINTER = "2026-09-12", "2026-12-12"


class CriterionTests(unittest.TestCase):
    def state(self, criterion, mine, standings=None, final=False):
        hit = s.evaluate(criterion, mine, standings or {}, "2026-07-01", final)
        return hit and (hit["state"], hit["have"], hit["of"])

    def test_number_of_results(self):
        two = s._c(s._p("WC GP", 15, 2, lo=9))
        self.assertIsNone(self.state(two, [result("WC", WINTER, 16)]))
        self.assertEqual(self.state(two, [result("WC", WINTER, 15)]), ("part", 1, 2))
        self.assertEqual(self.state(two, [result("WC", WINTER, 15), result("GP", SUMMER, 5)]), ("met", 2, 2))   # better counts too

    def test_one_result_of_the_summer(self):
        two = s._c(s._p("COC", 20, 2), summer=1)
        self.assertEqual(self.state(two, [result("COC", SUMMER, 1), result("COC", SUMMER, 2)]), ("part", 1, 2))
        self.assertEqual(self.state(two, [result("COC", SUMMER, 1), result("COC", WINTER, 20)]), ("met", 2, 2))
        both = s._c(s._p("AC", 40), s._p("FC", 40), summer=1)
        self.assertEqual(self.state(both, [result("AC", SUMMER, 1), result("FC", SUMMER, 1)]), ("part", 1, 2))
        self.assertEqual(self.state(both, [result("AC", SUMMER, 1), result("FC", SUMMER, 1), result("FC", WINTER, 40)]), ("met", 2, 2))

    def test_winter_only(self):
        winter = s._c(s._p("AC", 15, winter=True))
        self.assertIsNone(self.state(winter, [result("AC", SUMMER, 1)]))
        self.assertEqual(self.state(winter, [result("AC", WINTER, 15)]), ("met", 1, 1))

    def test_overall_standings_decide_at_the_end(self):
        overall = s._c(s._s("WC", 15))
        self.assertEqual(self.state(overall, [], {"WC": {"rank": 13, "total": 222}}), ("now", 1, 1))
        self.assertEqual(self.state(overall, [], {"WC": {"rank": 13, "total": 222}}, final=True), ("met", 1, 1))
        self.assertIsNone(self.state(overall, [], {"WC": {"rank": 16, "total": 200}}))

    def test_team_and_standings(self):
        team = s._c(s._p("WSC", 3, event="team"), s._s("WC", 30), key=True)
        world = {"WC": {"rank": 20, "total": 100}}
        self.assertIsNone(self.state(team, [], world))   # the standings alone: nothing
        self.assertIsNone(self.state(team, [result("WSC", "2027-03-06", 3)], world))   # not a team event
        self.assertEqual(self.state(team, [result("WSC", "2027-03-06", 3, "team")], world), ("now", 2, 2))
        self.assertEqual(self.state(team, [result("WSC", "2027-03-06", 3, "team")]), ("part", 1, 2))

    def test_medal_of_the_season_before(self):
        medal = s._c(s._p("WSC", 3), s._s("WC", 30), since=s.MEDAL, key=True)
        self.assertEqual(self.state(medal, [result("WSC", "2026-02-09", 3)], {"WC": {"rank": 14, "total": 200}})[0], "now")
        self.assertIsNone(self.state(s._c(s._p("WSC", 3)), [result("WSC", "2026-02-09", 3)]))   # before this season


class GuidelineTests(unittest.TestCase):
    def test_every_list_complete(self):
        for name, rules in s.LISTS.items():
            self.assertEqual(set(rules["criteria"]), {"W", "M"}, name)
            self.assertLess(rules["start"], rules["end"])
        self.assertEqual([list(s.SQUADS[g]) for g in "WM"], [["NM", "A", "B", "C"]] * 2)
        self.assertEqual({g: [len(c) for c in s.SQUADS[g].values()] for g in "WM"}, {"W": [5, 8, 7, 5], "M": [5, 9, 7, 6]})
        self.assertEqual([len(s.WSC["W"]), len(s.WSC["M"]), len(s.JWSC["W"]), len(s.JWSC["M"])], [5, 5, 4, 7])


if __name__ == "__main__":
    unittest.main()
