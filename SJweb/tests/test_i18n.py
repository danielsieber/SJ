"""The words of the page in three languages (sie/static/i18n-texts.js): complete lines, the same signs, no «ß»."""
import re
import unittest
from collections import Counter
from pathlib import Path

STATIC = Path(__file__).resolve().parents[1] / "sie" / "static"


class TextTests(unittest.TestCase):
    def setUp(self):
        text = (STATIC / "i18n-texts.js").read_text(encoding="utf-8")
        self.assertEqual(text.count("`"), 2)
        body = text.split("`")[1]
        self.assertNotIn("${", body)
        self.lines = [x.split("¦") for x in body.splitlines() if x and not x.startswith("//")]

    def test_lines(self):
        self.assertGreater(len(self.lines), 1000)
        for line in self.lines:
            with self.subTest(line[0]):
                self.assertIn(len(line), (2, 3))
                self.assertTrue(all(x.strip() for x in line))
                for text in line[1:]:
                    self.assertNotIn("ß", text)
                    for sign in ("#", "{}"):
                        self.assertEqual(text.count(sign), line[0].count(sign))

    def test_every_text_once(self):
        self.assertEqual([k for k, n in Counter(x[0] for x in self.lines).items() if n > 1], [])

    def test_calculation_in_step(self):
        """The long page: the same paragraphs and formulas in the three languages."""
        views = (STATIC / "ranking-views.js").read_text(encoding="utf-8")
        english = re.search(r"const ELO_INFO = `(.*?)`;", views, re.S).group(1)
        other = re.findall(r"(?:de|gsw): `(.*?)`", (STATIC / "i18n-calculation.js").read_text(encoding="utf-8"), re.S)
        self.assertEqual(len(other), 2)
        for text in other:
            self.assertEqual(Counter(re.findall(r"</?\w+", text)), Counter(re.findall(r"</?\w+", english)))

    def test_options_have_values(self):
        """An option without a value sends its text: translated, that would be another value."""
        for page in list(STATIC.glob("*.js")) + list(STATIC.glob("*.html")):
            self.assertNotIn("<option>", page.read_text(encoding="utf-8"), page.name)

    def test_pages_load_it_first(self):
        for page in ("index.html", "login.html"):
            text = (STATIC / page).read_text(encoding="utf-8")
            scripts = re.findall(r'<script src="/static/([\w.-]+)"', text)
            self.assertEqual(scripts[:2], ["i18n.js", "i18n-texts.js"])
            self.assertEqual("data-languages" in text, page == "index.html")   # the choice: in the menu only


if __name__ == "__main__":
    unittest.main()
