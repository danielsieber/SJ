import tempfile
import unittest
from pathlib import Path

from sie import db, users, web
from tests.test_lists import request


class UserTests(unittest.TestCase):
    def setUp(self):
        self.directory = tempfile.TemporaryDirectory()
        self.path = Path(self.directory.name) / "sie.db"
        self.connection = db.connect(self.path)
        users.add_user(self.connection, "daniel", "geheim12345", "admin")
        self.app = web.create_app(self.path, Path(self.directory.name))

    def tearDown(self):
        self.connection.close()
        self.directory.cleanup()

    def login(self, name, password):
        return request(self.app, "POST", "/api/login", {"name": name, "password": password})

    def test_password_rules(self):
        with self.assertRaisesRegex(users.UserError, "10 characters"):
            users.add_user(self.connection, "x", "kurz12345")
        self.assertEqual(len(users.start_password()), 12)

    def test_admin_creates_a_user_who_must_change_the_start_password(self):
        _, _, admin = self.login("daniel", "geheim12345")
        status, data, _ = request(self.app, "POST", "/api/users", {"action": "create", "name": "marius"}, admin)
        self.assertEqual(status, 200)
        start = data["password"]
        status, data, user = self.login("marius", start)
        self.assertEqual((status, data["role"], data["must_change"]), (200, "user", True))
        # until the start password is changed: only me, password, logout
        self.assertEqual(request(self.app, "GET", "/api/competitions", cookie=user)[0], 403)
        status, data, _ = request(self.app, "POST", "/api/password", {"old": start, "new": "kurz"}, user)
        self.assertEqual(status, 400)
        status, _, user = request(self.app, "POST", "/api/password", {"old": start, "new": "neu-und-lang-1"}, user)
        self.assertEqual(status, 200)
        self.assertEqual(request(self.app, "GET", "/api/competitions", cookie=user)[0], 200)
        # a user reads, but does not edit, update or manage users
        self.assertEqual(request(self.app, "POST", "/api/lists/jumpers", {"item": {"fis_code": 1}}, user)[0], 403)
        self.assertEqual(request(self.app, "POST", "/api/refresh", cookie=user)[0], 403)
        self.assertEqual(request(self.app, "GET", "/api/users", cookie=user)[0], 403)
        status, data, _ = request(self.app, "GET", "/api/users", cookie=admin)
        self.assertEqual([u["name"] for u in data["users"]], ["daniel", "marius"])

    def test_new_password_ends_the_other_sessions(self):
        _, _, first = self.login("daniel", "geheim12345")
        _, _, second = self.login("daniel", "geheim12345")
        status, _, second = request(self.app, "POST", "/api/password",
                                    {"old": "geheim12345", "new": "anderes-passwort"}, second)
        self.assertEqual(status, 200)
        self.assertEqual(request(self.app, "GET", "/api/competitions", cookie=second)[0], 200)
        self.assertEqual(request(self.app, "GET", "/api/competitions", cookie=first)[0], 401)

    def test_reset_and_last_admin(self):
        _, _, admin = self.login("daniel", "geheim12345")
        request(self.app, "POST", "/api/users", {"action": "create", "name": "marius", "role": "admin"}, admin)
        status, data, _ = request(self.app, "POST", "/api/users/marius", {"action": "reset"}, admin)
        self.assertEqual((status, len(data["password"])), (200, 12))
        self.assertEqual(request(self.app, "DELETE", "/api/users/daniel", cookie=admin)[0], 400)   # not yourself
        request(self.app, "DELETE", "/api/users/marius", cookie=admin)
        with self.assertRaisesRegex(users.UserError, "last admin"):
            users.set_role(self.connection, "daniel", "user")
        with self.assertRaisesRegex(users.UserError, "last admin"):
            users.delete_user(self.connection, "daniel")

    def test_lock_after_five_failed_logins(self):
        for _ in range(users.LOCK_FAILURES):
            self.assertEqual(self.login("daniel", "falsch-falsch")[0], 401)
        status, data, _ = self.login("daniel", "geheim12345")
        self.assertEqual(status, 429)
        self.assertIn("locked", data["error"])

    def test_weaker_hash_renewed_at_login(self):
        # a hash with 240000 iterations, as made before
        import hashlib
        salt = "ab" * 16
        digest = hashlib.pbkdf2_hmac("sha256", b"geheim12345", salt.encode(), 240000).hex()
        with self.connection:
            self.connection.execute("UPDATE user SET password_hash = ? WHERE name = 'daniel'",
                                    (f"pbkdf2_sha256$240000${salt}${digest}",))
        self.assertEqual(self.login("daniel", "geheim12345")[0], 200)
        stored = self.connection.execute("SELECT password_hash FROM user WHERE name = 'daniel'").fetchone()[0]
        self.assertEqual(stored.split("$")[1], str(users.ITERATIONS))
        self.assertTrue(users.check_password("geheim12345", stored))

    def test_existing_users_become_admins(self):
        path = Path(self.directory.name) / "old.db"
        import sqlite3
        connection = sqlite3.connect(path)
        connection.execute("CREATE TABLE user (name TEXT PRIMARY KEY, password_hash TEXT NOT NULL, created TEXT)")
        connection.execute("INSERT INTO user VALUES ('marius', 'x', NULL)")
        connection.commit()
        connection.close()
        connection = db.connect(path)
        self.assertEqual(connection.execute("SELECT role, session_version FROM user").fetchone(), ("admin", 1))
        connection.close()


if __name__ == "__main__":
    unittest.main()


class PrefsTests(unittest.TestCase):
    """My charts: the settings of a user on the server."""

    def setUp(self):
        self.directory = tempfile.TemporaryDirectory()
        self.path = Path(self.directory.name) / "sie.db"
        self.connection = db.connect(self.path)
        users.add_user(self.connection, "daniel", "geheim12345", "admin")
        users.add_user(self.connection, "marius", "geheim67890", "user")
        self.app = web.create_app(self.path, Path(self.directory.name))

    def tearDown(self):
        self.connection.close()
        self.directory.cleanup()

    def test_each_user_his_own_prefs(self):
        _, _, daniel = request(self.app, "POST", "/api/login", {"name": "daniel", "password": "geheim12345"})
        _, _, marius = request(self.app, "POST", "/api/login", {"name": "marius", "password": "geheim67890"})
        charts = {"items": ["dgw.compare", "wind.round.dg-wind"], "rounds": "comp"}
        status, _, _ = request(self.app, "POST", "/api/prefs", {"key": "mycharts", "value": charts}, daniel)
        self.assertEqual(status, 200)
        self.assertEqual(request(self.app, "GET", "/api/prefs", cookie=daniel)[1]["prefs"], {"mycharts": charts})
        self.assertEqual(request(self.app, "GET", "/api/prefs", cookie=marius)[1]["prefs"], {})
        # unknown key, deleting, a deleted user takes his settings along
        self.assertEqual(request(self.app, "POST", "/api/prefs", {"key": "x", "value": 1}, daniel)[0], 400)
        users.set_pref(self.connection, "marius", "mycharts", {"items": []})
        users.delete_user(self.connection, "marius")
        self.assertEqual(self.connection.execute("SELECT COUNT(*) FROM user_prefs WHERE name = 'marius'").fetchone()[0], 0)
        request(self.app, "POST", "/api/prefs", {"key": "mycharts", "value": None}, daniel)
        self.assertEqual(request(self.app, "GET", "/api/prefs", cookie=daniel)[1]["prefs"], {})

    def test_without_login_the_browser_keeps_them(self):
        app = web.create_app(self.path, Path(self.directory.name), require_login=False)
        self.assertEqual(request(app, "GET", "/api/prefs")[1], {"prefs": None})
        self.assertEqual(request(app, "POST", "/api/prefs", {"key": "mycharts", "value": {}})[0], 401)

