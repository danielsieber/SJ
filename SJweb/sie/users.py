"""Users of the page: admins (updates, lists, users) and users (read).

    py -m sie.users add daniel --role admin   # asks for the password twice
    echo pw | py -m sie.users add marius --password-stdin
    py -m sie.users list
    py -m sie.users remove daniel

On the page: ☰ › Admin (admins) and ☰ › Change password. Passwords are
stored as PBKDF2-SHA256 hashes with their own salt, never as text; at least
10 characters. A new user or a reset gets a start password, to be changed at
the first login. 5 failed logins within 15 minutes lock the name and the
address for 15 minutes. A new password logs the user out everywhere.
"""

from __future__ import annotations

import argparse
import getpass
import hashlib
import hmac
import json
import secrets
import re
import sqlite3
from datetime import datetime, timedelta
from pathlib import Path

from . import paths
from .db import connect, get_meta, now, set_meta

ITERATIONS = 600_000      # OWASP 2023 for PBKDF2-SHA256 (older hashes: renewed at the login)
MIN_LENGTH = 10
ROLES = ("admin", "user")
LOCK_FAILURES = 5
LOCK_MINUTES = 15


class UserError(ValueError):
    """A wrong input for the user management (shown as it is)."""


def hash_password(password: str, salt: str | None = None) -> str:
    salt = salt or secrets.token_hex(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("ascii"), ITERATIONS)
    return f"pbkdf2_sha256${ITERATIONS}${salt}${digest.hex()}"


def check_password(password: str, stored: str | None) -> bool:
    try:
        method, iterations, salt, digest = (stored or "").split("$")
    except ValueError:
        return False
    if method != "pbkdf2_sha256":
        return False
    check = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("ascii"), int(iterations))
    return hmac.compare_digest(check.hex(), digest)


def check_new_password(password: str) -> None:
    if len(password) < MIN_LENGTH:
        raise UserError(f"The password needs at least {MIN_LENGTH} characters.")


def start_password() -> str:
    """A random start password (12 characters, no look-alikes 0/O, 1/l)."""
    alphabet = "abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789"
    return "".join(secrets.choice(alphabet) for _ in range(12))


def add_user(connection: sqlite3.Connection, name: str, password: str, role: str | None = None) -> None:
    """New user, or a new password for one (command line: the emergency way)."""
    check_new_password(password)
    if role is not None and role not in ROLES:
        raise UserError(f"Role must be {' or '.join(ROLES)}.")
    with connection:
        connection.execute(
            "INSERT INTO user(name, password_hash, created, role) VALUES (?,?,?,?) "
            "ON CONFLICT(name) DO UPDATE SET password_hash = excluded.password_hash, must_change = 0, "
            "session_version = session_version + 1"
            + (", role = excluded.role" if role else ""),
            (name, hash_password(password), now(), role or "user"),
        )


def locked(connection: sqlite3.Connection, name: str, ip: str | None) -> bool:
    """5 failed logins of the name or the address within 15 minutes (since its last success)."""
    since = (datetime.now() - timedelta(minutes=LOCK_MINUTES)).isoformat(timespec="seconds")
    for column, value in (("name", name), ("ip", ip)):
        if not value:
            continue
        last_ok = connection.execute(f"SELECT MAX(time) FROM login_attempt WHERE {column} = ? AND ok = 1",
                                     (value,)).fetchone()[0] or ""
        failed = connection.execute(f"SELECT COUNT(*) FROM login_attempt WHERE {column} = ? AND ok = 0 "
                                    "AND time >= ? AND time > ?", (value, since, last_ok)).fetchone()[0]
        if failed >= LOCK_FAILURES:
            return True
    return False


def login(connection: sqlite3.Connection, name: str, password: str, ip: str | None = None) -> dict | None:
    """The user (name, role, must_change, version) when name and password
    fit; None otherwise. Raises UserError while locked."""
    if locked(connection, name, ip):
        raise UserError(f"Too many failed logins: locked for {LOCK_MINUTES} minutes.")
    row = connection.execute("SELECT password_hash, role, must_change, session_version FROM user WHERE name = ?",
                             (name,)).fetchone()
    stored = row[0] if row else None
    # Compare even for an unknown user, so the time does not tell which names exist.
    ok = check_password(password, stored or hash_password("x", "0" * 32)) and stored is not None
    with connection:
        connection.execute("INSERT INTO login_attempt(time, name, ip, ok) VALUES (?,?,?,?)",
                           (now(), name, ip, int(ok)))
        connection.execute("DELETE FROM login_attempt WHERE time < ?",
                           ((datetime.now() - timedelta(days=90)).isoformat(timespec="seconds"),))
        if not ok:
            return None
        if int(stored.split("$")[1]) < ITERATIONS:   # renew an older, weaker hash
            connection.execute("UPDATE user SET password_hash = ? WHERE name = ?", (hash_password(password), name))
        connection.execute("UPDATE user SET last_login = ? WHERE name = ?", (now(), name))
    return {"name": name, "role": row[1], "must_change": bool(row[2]), "version": row[3]}


def session_user(connection: sqlite3.Connection, name: str, version: int | None) -> dict | None:
    """The user of a session while it is valid (exists, same session version)."""
    row = connection.execute("SELECT role, must_change, session_version FROM user WHERE name = ?",
                             (name,)).fetchone()
    if not row or row[2] != version:
        return None
    return {"name": name, "role": row[0], "must_change": bool(row[1]), "version": row[2]}


def change_password(connection: sqlite3.Connection, name: str, old: str, new: str) -> int:
    """The own password: the old one, then the new one; returns the new session version."""
    row = connection.execute("SELECT password_hash FROM user WHERE name = ?", (name,)).fetchone()
    if not row or not check_password(old, row[0]):
        raise UserError("The current password is wrong.")
    check_new_password(new)
    if new == old:
        raise UserError("The new password must differ from the current one.")
    with connection:
        connection.execute("UPDATE user SET password_hash = ?, must_change = 0, session_version = session_version + 1 "
                           "WHERE name = ?", (hash_password(new), name))
    return connection.execute("SELECT session_version FROM user WHERE name = ?", (name,)).fetchone()[0]


def user_list(connection: sqlite3.Connection) -> list[dict]:
    """The users with their failed logins of the last 24 hours (admin page)."""
    since = (datetime.now() - timedelta(hours=24)).isoformat(timespec="seconds")
    return [{"name": name, "role": role, "created": created, "last_login": last, "must_change": bool(change),
             "failed_24h": failed}
            for name, role, created, last, change, failed in connection.execute(
                "SELECT u.name, u.role, u.created, u.last_login, u.must_change, "
                "(SELECT COUNT(*) FROM login_attempt a WHERE a.name = u.name AND a.ok = 0 AND a.time >= ?) "
                "FROM user u ORDER BY u.role, u.name", (since,))]


def _admins(connection: sqlite3.Connection) -> int:
    return connection.execute("SELECT COUNT(*) FROM user WHERE role = 'admin'").fetchone()[0]


def create_user(connection: sqlite3.Connection, name: str, role: str = "user") -> str:
    """A new user with a start password (returned, shown once)."""
    name = name.strip()
    if not re.fullmatch(r"[A-Za-z0-9._@-]{2,40}", name):
        raise UserError("Name: 2 to 40 letters, digits or . _ @ -")
    if role not in ROLES:
        raise UserError(f"Role must be {' or '.join(ROLES)}.")
    if connection.execute("SELECT 1 FROM user WHERE name = ?", (name,)).fetchone():
        raise UserError(f"{name} exists already.")
    password = start_password()
    with connection:
        connection.execute("INSERT INTO user(name, password_hash, created, role, must_change) VALUES (?,?,?,?,1)",
                           (name, hash_password(password), now(), role))
    return password


def reset_password(connection: sqlite3.Connection, name: str) -> str:
    """A new start password (logs the user out everywhere)."""
    password = start_password()
    with connection:
        changed = connection.execute(
            "UPDATE user SET password_hash = ?, must_change = 1, session_version = session_version + 1 WHERE name = ?",
            (hash_password(password), name)).rowcount
    if not changed:
        raise UserError(f"{name} does not exist.")
    return password


def set_role(connection: sqlite3.Connection, name: str, role: str) -> None:
    if role not in ROLES:
        raise UserError(f"Role must be {' or '.join(ROLES)}.")
    row = connection.execute("SELECT role FROM user WHERE name = ?", (name,)).fetchone()
    if not row:
        raise UserError(f"{name} does not exist.")
    if row[0] == "admin" and role != "admin" and _admins(connection) <= 1:
        raise UserError("The last admin cannot lose the role.")
    with connection:
        connection.execute("UPDATE user SET role = ? WHERE name = ?", (role, name))


def delete_user(connection: sqlite3.Connection, name: str) -> None:
    row = connection.execute("SELECT role FROM user WHERE name = ?", (name,)).fetchone()
    if not row:
        raise UserError(f"{name} does not exist.")
    if row[0] == "admin" and _admins(connection) <= 1:
        raise UserError("The last admin cannot be deleted.")
    with connection:
        connection.execute("DELETE FROM user WHERE name = ?", (name,))


def session_secret(db_path: Path) -> str:
    """Secret of the session cookie: SIE_SECRET, else one made once and kept in the DB."""
    import os
    configured = os.environ.get("SIE_SECRET", "").strip()
    if configured:
        return configured
    connection = connect(db_path)
    try:
        secret = get_meta(connection, "session_secret")
        if not secret:
            secret = secrets.token_hex(32)
            with connection:
                set_meta(connection, "session_secret", secret)
        return secret
    finally:
        connection.close()


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Benutzer der SIE-Seite (Login zum Bearbeiten der Listen)")
    parser.add_argument("action", choices=["add", "list", "remove"])
    parser.add_argument("name", nargs="?")
    parser.add_argument("--db", type=Path)
    parser.add_argument("--role", choices=ROLES, help="admin or user (new users: user)")
    parser.add_argument("--password-stdin", action="store_true",
                        help="read the password from the first line of stdin (for scripts)")
    args = parser.parse_args(argv)
    connection = connect(args.db or paths.find_db_path())
    try:
        if args.action == "list":
            for user in user_list(connection):
                print(f"{user['name']:20} {user['role']:6} seit {user['created']}, letzter Login {user['last_login'] or '–'}")
            return 0
        if not args.name:
            parser.error("Name fehlt")
        if args.action == "remove":
            with connection:
                connection.execute("DELETE FROM user WHERE name = ?", (args.name,))
            print(f"{args.name} entfernt")
            return 0
        if args.password_stdin:
            import sys
            add_user(connection, args.name, sys.stdin.readline().rstrip("\r\n"), args.role)
            print(f"{args.name} gespeichert")
            return 0
        password = getpass.getpass("Passwort: ")
        if password != getpass.getpass("Passwort wiederholen: "):
            print("Die Passwörter sind verschieden.")
            return 1
        add_user(connection, args.name, password, args.role)
        print(f"{args.name} gespeichert")
        return 0
    except ValueError as error:
        print(error)
        return 1
    finally:
        connection.close()


if __name__ == "__main__":
    raise SystemExit(main())


# ---------- settings of a user (My charts …) ----------
PREF_KEYS = ("mycharts", "settings", "myteam")
PREF_MAX = 64 * 1024   # bytes of JSON per key


def get_prefs(connection: sqlite3.Connection, name: str) -> dict:
    """The settings of a user: {key: value} (values as stored JSON, parsed)."""
    rows = connection.execute("SELECT key, value FROM user_prefs WHERE name = ?", (name,)).fetchall()
    out = {}
    for key, value in rows:
        try:
            out[key] = json.loads(value)
        except ValueError:
            continue
    return out


def set_pref(connection: sqlite3.Connection, name: str, key: str, value) -> None:
    """Store one setting (None: delete it)."""
    if key not in PREF_KEYS:
        raise UserError(f"Unknown setting {key}.")
    with connection:
        if value is None:
            connection.execute("DELETE FROM user_prefs WHERE name = ? AND key = ?", (name, key))
            return
        text = json.dumps(value, ensure_ascii=False, separators=(",", ":"))
        if len(text.encode("utf-8")) > PREF_MAX:
            raise UserError("The setting is too large.")
        connection.execute(
            "INSERT INTO user_prefs(name, key, value, updated) VALUES (?,?,?,?) "
            "ON CONFLICT(name, key) DO UPDATE SET value = excluded.value, updated = excluded.updated",
            (name, key, text, now()))
