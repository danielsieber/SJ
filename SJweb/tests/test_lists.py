import asyncio
import json
import tempfile
import unittest
from pathlib import Path

from sie import db, lists, users, web
from sie.db import get_meta


def request(app, method, path, body=None, cookie=None):
    """(status, json, set-cookie) of a request, straight over ASGI."""
    messages = []
    payload = json.dumps(body).encode() if body is not None else b""

    received = []

    async def receive():
        # First the request; afterwards wait (newer Starlette listens for a
        # disconnect while it sends a file and cancels this when done).
        if received:
            await asyncio.sleep(3600)
            return {"type": "http.disconnect"}
        received.append(1)
        return {"type": "http.request", "body": payload, "more_body": False}

    async def send(message):
        messages.append(message)

    headers = [(b"content-type", b"application/json")]
    if cookie:
        headers.append((b"cookie", cookie.encode()))
    scope = {"type": "http", "method": method, "path": path, "raw_path": path.encode(), "query_string": b"",
             "headers": headers, "scheme": "http", "server": ("test", 80), "client": ("test", 1),
             "root_path": "", "http_version": "1.1"}
    asyncio.run(app(scope, receive, send))
    start = next(m for m in messages if m["type"] == "http.response.start")
    data = b"".join(m.get("body", b"") for m in messages if m["type"] == "http.response.body")
    cookies = [v.decode().split(";")[0] for k, v in start["headers"] if k == b"set-cookie"]
    return start["status"], json.loads(data or b"null"), cookies[0] if cookies else cookie


class ListTests(unittest.TestCase):
    def setUp(self):
        self.directory = tempfile.TemporaryDirectory()
        self.path = Path(self.directory.name) / "sie.db"
        self.connection = db.connect(self.path)
        c = self.connection
        c.execute("INSERT INTO jumper(fis_code, nsa, surname, firstname) VALUES (8072, 'SUI', 'SIEBER', 'Marius')")
        c.execute("INSERT INTO hill(hill_id, hs, k, pts_per_m, pts_gate_dgw) VALUES ('Einsiedeln HS117', 117, 105, 1.8, 4.4)")
        c.execute("INSERT INTO hill_alias VALUES ('Einsiedeln HS117', 'Einsiedeln HS117', 4.4)")
        c.commit()

    def tearDown(self):
        self.connection.close()
        self.directory.cleanup()

    def test_new_jumper_with_label_year_and_aliases(self):
        jumper = lists.save_jumper(self.connection, {
            "fis_code": "8100", "nsa": "sui", "surname": "HOESLI", "firstname": "Lion", "gender": "M",
            "dob": "2005-03-01", "aliases": ["sui hoesli lio", "FIS 8101"]}, "daniel", True)
        self.assertEqual(jumper["label"], "SUI HOESLI Lion (8100)")
        self.assertEqual(jumper["birth_year"], 2005)
        self.assertEqual(jumper["aliases"], ["FIS 8101", "SUI HOESLI LIO"])
        self.assertEqual(get_meta(self.connection, "lists_master"), "db")
        log = self.connection.execute("SELECT user, list, key, action FROM change_log").fetchone()
        self.assertEqual(log, ("daniel", "jumper", "8100", "new"))
        with self.assertRaisesRegex(lists.ListError, "gibt es schon"):
            lists.save_jumper(self.connection, {"fis_code": 8100, "nsa": "SUI", "surname": "X"}, "d", True)

    def test_wrong_values_are_refused(self):
        for data, message in [({"fis_code": "abc"}, "FIS code"), ({"fis_code": 1, "nsa": "SWISS"}, "NSA"),
                              ({"fis_code": 1, "nsa": "SUI"}, "Surname"),
                              ({"fis_code": 1, "nsa": "SUI", "surname": "A", "gender": "X"}, "Gender"),
                              ({"fis_code": 1, "nsa": "SUI", "surname": "A", "dob": "1.2.2005"}, "DoB"),
                              ({"fis_code": 1, "nsa": "SUI", "surname": "A", "aliases": ["EDER"]}, "Alias")]:
            with self.assertRaisesRegex(lists.ListError, message):
                lists.check_jumper(data)

    def test_hill_hs95_tailwind_and_spellings(self):
        hill = lists.save_hill(self.connection, {
            "hill_id": "Predazzo HS107", "hs": "107", "k": "98", "pts_per_m": "2,0", "headwind": "8",
            "pts_gate_dgw": "4.55", "aliases": [{"name_pdf": "Predazzo Ski Jumping HS107", "pts_gate_dgw": "4.5333"}]},
            "daniel", True)
        self.assertEqual((hill["hs95"], hill["tailwind"], hill["pts_per_m"]), (101.5, 12, 2))
        self.assertEqual([a["name_pdf"] for a in hill["aliases"]], ["Predazzo Ski Jumping HS107"])
        with self.assertRaisesRegex(lists.ListError, "passt nicht"):
            lists.check_hill({"hill_id": "Predazzo HS107", "hs": 106, "k": 98, "pts_per_m": 2})
        with self.assertRaisesRegex(lists.ListError, "gehört schon"):
            lists.save_hill(self.connection, {"hill_id": "Einsiedeln HS117", "hs": 117, "k": 105, "pts_per_m": 1.8,
                                              "aliases": [{"name_pdf": "Predazzo Ski Jumping HS107"}]}, "d", False)

    def test_delete_only_without_jumps(self):
        self.connection.execute("INSERT INTO competition(comp_id, name) VALUES (1, 'c')")
        self.connection.execute("INSERT INTO round(round_id, comp_id, jump_id) VALUES (1, 1, 'c 01C')")
        self.connection.execute("INSERT INTO jump(round_id, fis_code) VALUES (1, 8072)")
        self.connection.commit()
        with self.assertRaisesRegex(lists.ListError, "Sprünge"):
            lists.delete_jumper(self.connection, 8072, "d")
        lists.save_jumper(self.connection, {"fis_code": 900099, "nsa": "SUI", "surname": "TEST"}, "d", True)
        lists.delete_jumper(self.connection, 900099, "d")
        self.assertEqual([j["fis_code"] for j in lists.jumper_list(self.connection)], [8072])

    def test_web_login_and_edit(self):
        users.add_user(self.connection, "daniel", "geheim12345", "admin")
        app = web.create_app(self.path, Path(self.directory.name))
        status, _, _ = request(app, "GET", "/api/lists/jumpers")
        self.assertEqual(status, 401)                                   # everything needs a login
        status, data, _ = request(web.create_app(self.path, Path(self.directory.name), require_login=False),
                                  "GET", "/api/lists/jumpers")
        self.assertEqual((status, data["items"][0]["surname"]), (200, "SIEBER"))
        status, data, _ = request(app, "POST", "/api/lists/jumpers", {"item": {"fis_code": 1}, "new": True})
        self.assertEqual(status, 401)                                   # not logged in
        status, _, _ = request(app, "POST", "/api/login", {"name": "daniel", "password": "falsch"})
        self.assertEqual(status, 401)
        status, data, cookie = request(app, "POST", "/api/login", {"name": "daniel", "password": "geheim12345"})
        self.assertEqual((status, data["user"]), (200, "daniel"))
        status, data, _ = request(app, "POST", "/api/lists/jumpers",
                                  {"item": {"fis_code": 8100, "nsa": "SUI", "surname": "HOESLI"}, "new": True}, cookie)
        self.assertEqual((status, data["item"]["label"]), (200, "SUI HOESLI (8100)"))
        status, data, _ = request(app, "POST", "/api/lists/jumpers", {"item": {"fis_code": 8100}, "new": False}, cookie)
        self.assertEqual(status, 400)                                   # error text for the dialog
        status, _, _ = request(app, "DELETE", "/api/lists/jumpers/8100", cookie=cookie)
        self.assertEqual(status, 200)

    def test_password_hash(self):
        stored = users.hash_password("geheim123")
        self.assertNotIn("geheim123", stored)
        self.assertTrue(users.check_password("geheim123", stored))
        self.assertFalse(users.check_password("geheim124", stored))
        with self.assertRaises(ValueError):
            users.add_user(self.connection, "x", "abc")
