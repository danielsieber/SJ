import asyncio
import json
import re
import tempfile
import unittest
from pathlib import Path

from sie import db, web


def get(app, path, method="GET", client=("test", 1), headers=(), body=b""):
    """(status, headers, body) of a request, straight over ASGI (no httpx needed)."""
    path, _, query = path.partition("?")
    messages = []

    received = []

    async def receive():
        # First the request; afterwards wait (newer Starlette listens for a
        # disconnect while it sends a file and cancels this when done).
        if received:
            await asyncio.sleep(3600)
            return {"type": "http.disconnect"}
        received.append(1)
        return {"type": "http.request", "body": body, "more_body": False}

    async def send(message):
        messages.append(message)

    scope = {"type": "http", "method": method, "path": path, "raw_path": path.encode(), "query_string": query.encode(),
             "headers": [(k.encode(), v.encode()) for k, v in headers], "scheme": "http", "server": ("test", 80),
             "client": client,
             "root_path": "", "http_version": "1.1"}
    asyncio.run(app(scope, receive, send))
    start = next(m for m in messages if m["type"] == "http.response.start")
    body = b"".join(m.get("body", b"") for m in messages if m["type"] == "http.response.body")
    return start["status"], {k.decode(): v.decode() for k, v in start["headers"]}, body


class PdfLinkTests(unittest.TestCase):
    def setUp(self):
        self.directory = tempfile.TemporaryDirectory()
        root = Path(self.directory.name)
        connection = db.connect(root / "sie.db")
        connection.execute("INSERT INTO competition(comp_id, name) VALUES (1, '2026-03-22 M FC Zakopane HS140')")
        connection.executemany(
            "INSERT INTO round(round_id, comp_id, jump_id, source_rl, source_sl) VALUES (?, 1, ?, ?, ?)",
            [(10, "a", "2026JP3202RLT", None), (11, "b", "2026JP3202RL", "2026JP3202SLR1"), (12, "c", None, None)])
        connection.commit()
        connection.close()
        folder = root / "archive" / "2026-03-22 M FC Zakopane HS140"
        folder.mkdir(parents=True)
        (folder / "pdf_links.csv").write_text(
            "﻿pdf,url\n2026JP3202RLT.pdf,https://www.fis-ski.com/DB/v2/download/competition-attachment/x.pdf\n",
            encoding="utf-8")
        (folder / "2026JP3202RL.pdf").write_bytes(b"%PDF-1.4 test")
        self.app = web.create_app(root / "sie.db", root / "archive", require_login=False)

    def tearDown(self):
        self.directory.cleanup()

    def test_fis_link_from_pdf_links(self):
        status, headers, _ = get(self.app, "/pdf/10/rl")
        self.assertEqual(status, 302)
        self.assertTrue(headers["location"].endswith("/x.pdf"))

    def test_archived_pdf_without_link(self):
        status, _, body = get(self.app, "/pdf/11/rl")
        self.assertEqual((status, body), (200, b"%PDF-1.4 test"))

    def test_missing(self):
        for path in ("/pdf/11/sl", "/pdf/12/rl", "/pdf/10/xx"):
            self.assertEqual(get(self.app, path)[0], 404, path)

    def test_fis_link_from_database_without_archive_folder(self):
        # a PC with the database of the server: the event folder is not in its archive
        root = Path(self.directory.name)
        connection = db.connect(root / "sie.db")
        connection.execute("INSERT INTO pdf_link(folder, pdf, url) VALUES "
                           "('2026-03-22 M FC Zakopane HS140', '2026JP3202SLR1.pdf', 'https://fis.example/sl.pdf')")
        connection.commit()
        connection.close()
        app = web.create_app(root / "sie.db", root / "empty-archive", require_login=False)
        status, headers, _ = get(app, "/pdf/11/sl")
        self.assertEqual((status, headers["location"]), (302, "https://fis.example/sl.pdf"))


class PdfLinkImportTests(unittest.TestCase):
    def test_import_and_round_urls(self):
        from sie import api
        from sie.pdf_links import import_pdf_links
        with tempfile.TemporaryDirectory() as name:
            root = Path(name)
            folder = root / "2026-03-22 M FC Zakopane HS140"
            folder.mkdir()
            (folder / "pdf_links.csv").write_text(
                "﻿pdf,url\n2026JP3202RL.pdf,https://fis.example/rl.pdf\n2026JP3202SLR1.pdf,https://fis.example/sl.pdf\n",
                encoding="utf-8")
            connection = db.connect(root / "sie.db")
            self.assertEqual(import_pdf_links(connection, root), 2)
            self.assertEqual(import_pdf_links(connection, root), 2)   # read again: replaced, not doubled
            connection.close()
            connection = api.open_readonly(root / "sie.db")
            rounds = [{"source_rl": "2026JP3202RL", "source_sl": "2026JP3202SLR1"}, {"source_rl": "2026JP3202RLT"}]
            api.add_pdf_urls(connection, "2026-03-22 M FC Zakopane HS140", rounds)
            connection.close()
            self.assertEqual([(r["rl_url"], r["sl_url"]) for r in rounds],
                             [("https://fis.example/rl.pdf", "https://fis.example/sl.pdf"), (None, None)])


class LocalPageTests(unittest.TestCase):
    """☰ › Import FIS cards list and Get server DB: the local page of a PC, never through the proxy."""

    def setUp(self):
        self.directory = tempfile.TemporaryDirectory()
        path = Path(self.directory.name) / "sie.db"
        db.connect(path).close()
        self.open = web.create_app(path, Path(self.directory.name), require_login=False)
        self.gated = web.create_app(path, Path(self.directory.name), require_login=True)

    def tearDown(self):
        self.directory.cleanup()

    def test_ranking_views(self):
        import json
        from datetime import date, timedelta
        connection = db.connect(Path(self.directory.name) / "sie.db")
        for f in range(1, 13):
            connection.execute("INSERT INTO jumper(fis_code, nsa, surname, firstname, gender) VALUES (?, 'SUI', ?, 'X', 'M')", (f, f"N{f}"))
        for k in range(1, 13):
            day = (date(2026, 11, 1) + timedelta(days=k // 2)).isoformat()
            connection.execute("INSERT INTO competition(comp_id, name, date, season, gender, category, place) "
                               "VALUES (?, ?, ?, 2027, 'M', 'WC', 'Ruka')", (k, f"{day} {k}", day))
            connection.execute("INSERT INTO round(round_id, comp_id, jump_id, round_no, round_type, date) "
                               "VALUES (?, ?, ?, 1, 'W', ?)", (k, k, f"{k}", day))
            connection.executemany("INSERT INTO jump(round_id, fis_code, dpts) VALUES (?, ?, ?)",
                                   [(k, f, 60 - 2 * f + (f * k) % 5) for f in range(1, 13)])
        connection.commit()
        connection.close()
        page = lambda query: json.loads(get(self.open, f"/api/ranking?gender=M&{query}")[2])
        data = page("list=tournament&until=2026-11-05&top=10&compare=7")
        self.assertEqual((len(data["rows"]), data["until"], data["dates"][-1]), (12, "2026-11-05", "2026-11-07"))
        self.assertEqual(page("list=h2h&a=1&b=12&until=2026-11-05")["count"], 9)
        self.assertEqual(page("list=elo_days")["kind"], "tournament")
        self.assertEqual(page("list=golf&part=list&compare=7")["compare"], 7)
        self.assertIn("events", page("list=golf&part=events&from=2015-01-01"))
        self.assertIn("strengths", page("list=golf&part=strengths"))
        self.assertEqual(len(page("list=lines&what=elo&nsa=SUI")["jumpers"]), 10)

    def test_local_only_from_this_computer(self):
        import json
        local = lambda **k: json.loads(get(self.open, "/api/me", **k)[2])["local"]
        self.assertTrue(local(client=("127.0.0.1", 5)))
        self.assertFalse(local())
        self.assertFalse(local(client=("127.0.0.1", 5), headers=[("x-forwarded-for", "10.0.0.7")]))   # the proxy

    def test_server_db_refused_from_elsewhere(self):
        self.assertEqual(get(self.open, "/api/server-db", method="POST")[0], 403)

    def test_cards_import_needs_an_admin_from_elsewhere(self):
        self.assertEqual(get(self.gated, "/api/sanctions", method="POST")[0], 401)
        self.assertEqual(get(self.open, "/api/sanctions", method="POST", client=("127.0.0.1", 5))[0], 400)   # no file


class LoginGateTests(unittest.TestCase):
    def setUp(self):
        self.directory = tempfile.TemporaryDirectory()
        path = Path(self.directory.name) / "sie.db"
        db.connect(path).close()
        self.app = web.create_app(path, Path(self.directory.name), require_login=True)

    def tearDown(self):
        self.directory.cleanup()

    def test_page_redirects_to_login(self):
        status, headers, _ = get(self.app, "/")
        self.assertEqual((status, headers["location"]), (302, "/login"))

    def test_api_needs_login(self):
        self.assertEqual(get(self.app, "/api/competitions")[0], 401)
        self.assertEqual(get(self.app, "/pdf/1/rl")[0], 302)

    def test_login_page_open(self):
        status, _, body = get(self.app, "/login")
        self.assertEqual(status, 200)
        self.assertIn(b"/api/login", body)
        self.assertEqual(get(self.app, "/static/app.css")[0], 200)
        self.assertEqual(get(self.app, "/static/i18n.js")[0], 200)   # the login page in three languages
        self.assertEqual(get(self.app, "/static/i18n-texts.js")[0], 200)
        # the phone styles and the phone script switch at the same screen sizes
        media = re.search(r'mobile\.css" media="([^"]+)"', (web.STATIC_DIRECTORY / "index.html").read_text(encoding="utf-8")).group(1)
        self.assertIn(f'matchMedia("{media}")', (web.STATIC_DIRECTORY / "mobile.js").read_text(encoding="utf-8"))
        # the app on a phone: manifest and icons are read without a login
        self.assertEqual(get(self.app, "/static/app.webmanifest")[0], 200)
        self.assertEqual(get(self.app, "/static/icons/apple-touch-icon.png")[0], 200)   # iPad
        for icon in json.loads((web.STATIC_DIRECTORY / "app.webmanifest").read_text(encoding="utf-8"))["icons"]:
            self.assertEqual(get(self.app, icon["src"])[0], 200, icon["src"])
        self.assertEqual(get(self.app, "/static/app.js")[0], 302)

    def test_scripts_and_styles_carry_their_version(self):
        # Cloudflare keeps static files for hours: a changed file needs a new address
        import re
        page = web.versioned_page("index.html").body.decode()
        self.assertRegex(page, r'/static/app\.js\?v=\w+"')
        self.assertRegex(page, r'/static/app\.css\?v=\w+"')
        self.assertNotRegex(page, r'/static/app\.js"')
        self.assertIn(b"/static/app.css?v=", get(self.app, "/login")[2])
