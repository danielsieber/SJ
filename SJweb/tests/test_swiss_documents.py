"""Documents archive, group «SwissSki»: squads and guidelines of Swiss-Ski, Swiss Olympic Cards of the ski jumpers."""
import json
import tempfile
import unittest
import urllib.error
from datetime import date
from pathlib import Path
from unittest import mock

from sie import documents, swiss_documents as s, web
from tests.test_web import get as get_page

SQUAD = s.FOLDER + "selektionen/Selektionen_Skispringen_2026-27_Kader.pdf"
GUIDE = s.FOLDER + "selektionsrichtlinien_de/Selektionsrichtlinien_Skispringen_WM_2027_Falun_DE.pdf"
PAGE = (f'<a href="{SQUAD}">a</a><a href="{SQUAD}">again</a><a href="{GUIDE.removeprefix("https://www.swiss-ski.ch")}">b</a>'
        f'<a href="{s.FOLDER}selektionsrichtlinien_fr/Selektionsrichtlinien_WM_FR.pdf">French</a><a href="{s.FOLDER}Punkteliste.pdf">c</a>'
        '<a href="https://elsewhere.example/selektionen/x.pdf">d</a>').encode()


def card(kind, surname, first="Ann", sport="Skispringen", begin="01.06.2026", end="31.05.2027"):
    return {"cardType": kind, "lastName": surname, "firstName": first, "sport": sport, "validFrom": begin, "validUntil": end,
            "cardNr": 998877, "jsNumber": 776655, "canton": "ZH"}


def answer(*cards):
    return {"content": list(cards), "totalElements": len(cards)}


CARDS = answer(card("R - Talent Regional", "Zwei"), card("Tr - Trainer", "Coach"), card("G - Gold", "Eins <b>"), card("R - Talent Regional", "Acht"))


class SwissDocumentTests(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.folder = Path(directory.name) / "fis-documents"
        patch = mock.patch.object(s, "pdf_day", lambda data: "2026-05-04")
        patch.start()
        self.addCleanup(patch.stop)
        self.log = []

    def reply(self, cards=CARDS, pdf=b"%PDF one"):
        self.calls = []

        def get(url, method="GET"):
            self.calls.append((method, url))
            if url == s.PAGE:
                return PAGE, {}
            if url == s.CARD_URL:
                return json.dumps(cards).encode(), {}
            data = pdf + url[-8:].encode()
            return (b"" if method == "HEAD" else data), {"content-length": str(len(data))}
        return get

    def update(self, day, **reply):
        index = documents.load(self.folder)
        return s.update(self.folder, index, self.log.append, self.reply(**reply), 0, date.fromisoformat(day))

    def versions(self, title):
        return documents.load(self.folder)["documents"][f"{s.GROUP}/{title}"]["versions"]

    def test_title_of_every_known_file(self):
        self.assertEqual(s.linked(PAGE.decode()), [SQUAD, GUIDE])
        self.assertEqual((s.title_of(SQUAD), s.title_of(GUIDE)), (s.SQUADS, s.GUIDELINES + "World Championships"))
        for _, name in s.PAST:
            self.assertIn(s.title_of(s.FOLDER + name), s.TITLES, name)
        self.assertEqual(s.title_of(s.FOLDER + "x/Selektionsrichtlinien_Skispringen_SFWM_2026_DE.pdf"), s.GUIDELINES + "Ski Flying World Championships")
        self.assertIsNone(s.title_of(s.FOLDER + "Punkteliste_Sommer_2026.pdf"))

    def test_update(self):
        self.assertEqual(self.update("2026-12-27"), {"new": [s.SQUADS, s.GUIDELINES + "World Championships", s.CARDS], "failed": []})
        self.assertEqual(self.versions(s.SQUADS)[0]["date"], "2026-05-04")
        # the same size: not fetched again; the cards only in June and July
        self.assertEqual(self.update("2027-03-01"), {"new": [], "failed": []})
        self.assertEqual(self.calls, [("GET", s.PAGE), ("HEAD", SQUAD), ("HEAD", GUIDE)])
        self.assertEqual(self.update("2027-06-01"), {"new": [], "failed": []})
        self.assertIn(("GET", s.CARD_URL), self.calls)
        self.assertEqual(self.update("2026-12-28", pdf=b"%PDF longer")["new"], [s.SQUADS, s.GUIDELINES + "World Championships"])
        self.assertEqual(len(self.versions(s.SQUADS)), 2)

    def test_a_page_without_documents_is_reported(self):
        index = documents.load(self.folder)
        result = s.update(self.folder, index, self.log.append, lambda url, method="GET": (b"{}", {}), 0, date(2026, 12, 27))
        self.assertEqual(result["failed"], ["page of Swiss-Ski", s.CARDS])

    def test_cards(self):
        self.update("2026-12-27")
        version = self.versions(s.CARDS)[0]
        self.assertEqual(version["date"], "2026-06-01")
        self.assertEqual(version["about"], "Gültig 01.06.2026 – 31.05.2027 · Gold 1 · Talent Regional 2")
        page = (self.folder / version["file"]).read_text(encoding="utf-8")
        self.assertIn("Eins &lt;b&gt; Ann", page)
        self.assertLess(page.index("Eins"), page.index("Acht"))
        self.assertLess(page.index("Acht"), page.index("Zwei"))
        for hidden in ("Coach", "998877", "776655", "ZH"):   # trainers, numbers, cantons
            self.assertNotIn(hidden, page)
        # the next season: a second version, dated by its validity; a change within the season: by the day
        new = answer(card("N - Talent National", "Acht", begin="01.06.2027", end="31.05.2028"))
        self.assertEqual(self.update("2027-06-20", cards=new)["new"], [s.CARDS])
        more = answer(*new["content"], card("B - Bronze", "Neun", begin="01.06.2027", end="31.05.2028"))
        self.update("2027-07-05", cards=more)
        self.assertEqual([v["date"] for v in self.versions(s.CARDS)], ["2027-07-05", "2027-06-01", "2026-06-01"])

    def test_part_of_the_cards_is_refused(self):
        with self.assertRaises(ValueError):
            s.cards({"content": [card("G - Gold", "A")], "totalElements": 2})

    def test_past_stops_when_refused(self):
        asked = []

        def get(url, method="GET"):
            asked.append(url)
            if "web.archive.org" in url:
                raise urllib.error.URLError(ConnectionRefusedError(10061, "refused"))
            return b"%PDF " + url.encode(), {}
        live = sum(stamp == "live" for stamp, _ in s.PAST)
        with mock.patch.object(s.time, "sleep"):
            self.assertEqual(s.past(self.folder, self.log.append, get), live)
            self.assertEqual(sum("web.archive.org" in url for url in asked), 1)
            asked.clear()
            s.past(self.folder, self.log.append, get)   # again: only what is missing
        self.assertEqual(len(asked), 1)

    def test_order_and_page(self):
        self.update("2026-12-27")
        group = next(g for g in documents.overview(self.folder)["groups"] if g["title"] == s.GROUP)
        self.assertEqual([x["title"] for x in group["links"]], [s.SQUADS, s.CARDS, s.GUIDELINES + "World Championships"])
        app = web.create_app(self.folder.parent / "sie.db", self.folder.parent / "pdf-archive", require_login=False)
        kinds = [get_page(app, f"/document/{x['versions'][0]['id']}")[1]["content-type"].split(";")[0] for x in group["links"][:2]]
        self.assertEqual(kinds, ["application/pdf", "text/html"])


if __name__ == "__main__":
    unittest.main()
