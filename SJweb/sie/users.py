"""Users of the page (login for editing the lists).

    py -m sie.users add daniel        # asks for the password twice
    echo pw | py -m sie.users add marius --password-stdin
    py -m sie.users list
    py -m sie.users remove daniel

Passwords are stored as PBKDF2-SHA256 hashes with their own salt, never as
text.
"""

from __future__ import annotations

import argparse
import getpass
import hashlib
import hmac
import secrets
import sqlite3
from pathlib import Path

from . import paths
from .db import connect, get_meta, now, set_meta

ITERATIONS = 240_000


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


def add_user(connection: sqlite3.Connection, name: str, password: str) -> None:
    if len(password) < 4:
        raise ValueError("Das Passwort braucht mindestens 4 Zeichen.")
    with connection:
        connection.execute(
            "INSERT INTO user(name, password_hash, created) VALUES (?,?,?) "
            "ON CONFLICT(name) DO UPDATE SET password_hash = excluded.password_hash",
            (name, hash_password(password), now()),
        )


def login(connection: sqlite3.Connection, name: str, password: str) -> bool:
    row = connection.execute("SELECT password_hash FROM user WHERE name = ?", (name,)).fetchone()
    stored = row[0] if row else None
    # Compare even for an unknown user, so the time does not tell which names exist.
    return check_password(password, stored or hash_password("x", "0" * 32)) and stored is not None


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
    parser.add_argument("--password-stdin", action="store_true",
                        help="read the password from the first line of stdin (for scripts)")
    args = parser.parse_args(argv)
    connection = connect(args.db or paths.find_db_path())
    try:
        if args.action == "list":
            for name, created in connection.execute("SELECT name, created FROM user ORDER BY name"):
                print(f"{name}  (seit {created})")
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
            add_user(connection, args.name, sys.stdin.readline().rstrip("\r\n"))
            print(f"{args.name} gespeichert")
            return 0
        password = getpass.getpass("Passwort: ")
        if password != getpass.getpass("Passwort wiederholen: "):
            print("Die Passwörter sind verschieden.")
            return 1
        add_user(connection, args.name, password)
        print(f"{args.name} gespeichert")
        return 0
    except ValueError as error:
        print(error)
        return 1
    finally:
        connection.close()


if __name__ == "__main__":
    raise SystemExit(main())
