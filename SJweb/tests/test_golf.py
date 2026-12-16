"""Golf: the field strength against the best of the world of the same Elo list."""
import unittest

from sie import golf


def history(shift):
    """Two lists: 40 jumpers from 2000 down by 10, the second list lower by shift (the summer)."""
    return {"dates": ["2026-03-29", "2026-10-25"],
            "jumpers": [{"fis_code": f, "elo": [2000 - 10 * f, 2000 - 10 * f - shift]} for f in range(40)]}


def event(day, starters):
    return {"date": day, "ranks": {f: k + 1 for k, f in enumerate(starters)}, "quali": set()}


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


if __name__ == "__main__":
    unittest.main()
