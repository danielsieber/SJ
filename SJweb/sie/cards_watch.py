"""The FIS cards list from the download folder of this PC to the server and the local DB.

The FIS gives the list only to a browser (a script gets HTTP 403): the download stays a click
(☰ › FIS cards list (download)). This runs every 10 minutes (Windows task «SIE FIS cards», set up
with --install) and does the rest:

  1. the newest «jp-…-sanctions-list-export-<time>.xlsx» in the download folder (older ones: only moved,
     an import replaces all cards of the season)
  2. into the local DB (sanctions.import_named: only when newer than the last one)
  3. to the server: https://skijumping.sie.beer/api/sanctions/upload with the upload key
     (anywhere); if that fails, at home over SSH as get-server-db.bat
  4. on success the files go to <data>\\fis-cards (else they stay for the next run)

    py -m sie.cards_watch               # once (what the task runs)
    py -m sie.cards_watch --new-key     # make the upload key of this PC; prints only its SHA-256 for the server:
                                        #   python -m sie.sanctions --db … --token-sha256 <sha256>
    py -m sie.cards_watch --install     # the Windows task (every 10 minutes, no window)

The key stays in <data>\\cards-upload-key.txt (not in Git), the log in <data>\\cards-watch.log.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import secrets
import shutil
import subprocess
import sys
import urllib.error
import urllib.request
from datetime import datetime
from pathlib import Path

from . import paths, sanctions, server_db

URL = os.environ.get("SIE_CARDS_UPLOAD", "https://skijumping.sie.beer/api/sanctions/upload")
DOWNLOADS = Path(os.environ.get("SIE_DOWNLOADS", Path.home() / "Downloads"))
PATTERN = "jp-*-sanctions-list-export-*.xlsx"
TASK = "SIE FIS cards"


def data_dir() -> Path:
    """Next to the DB: C:\\Daten\\Skijumping\\Web (the DB is in its folder db)."""
    db = paths.find_db_path()
    return db.parent.parent if db.parent.name.lower() == "db" else db.parent


def log(text: str) -> None:
    line = f"{datetime.now():%Y-%m-%d %H:%M:%S}  {text}"
    print(line)
    try:
        with open(data_dir() / "cards-watch.log", "a", encoding="utf-8") as file:
            file.write(line + "\n")
    except OSError:
        pass


def key_file() -> Path:
    return data_dir() / "cards-upload-key.txt"


def new_key() -> int:
    """A new upload key for this PC; prints only its SHA-256 (the key itself stays in the file)."""
    path = key_file()
    key = secrets.token_urlsafe(32)
    path.write_text(key, encoding="ascii")
    print(f"Key written to {path}")
    print(f"SHA-256 for the server: {hashlib.sha256(key.encode()).hexdigest()}")
    return 0


def upload_https(data: bytes, name: str) -> dict:
    key = key_file().read_text(encoding="ascii").strip()
    request = urllib.request.Request(URL, data=data, method="POST", headers={
        "Authorization": f"Bearer {key}", "X-File-Name": name,
        "Content-Type": "application/octet-stream", "User-Agent": "SIE cards upload"})
    with urllib.request.urlopen(request, timeout=60) as response:
        return json.loads(response.read())


def upload_ssh(path: Path) -> str:
    """At home: copy to the server and import there (as get-server-db.bat, the SSH key of this PC)."""
    remote = f"/tmp/{path.name}"
    server_db.run(["scp", "-o", "BatchMode=yes", "-o", "ConnectTimeout=8", str(path), f"{server_db.SERVER}:{remote}"])
    app = "/srv/sieberlab/services/sie/app/SJweb"
    result = subprocess.run(
        ["ssh", "-o", "BatchMode=yes", "-o", "ConnectTimeout=8", server_db.SERVER,
         f"cd {app} && {server_db.SERVER_PYTHON} -m sie.sanctions --db {server_db.SERVER_DB} --file {remote}; rm -f {remote}"],
        capture_output=True, text=True, timeout=120)
    if result.returncode != 0:
        raise RuntimeError((result.stderr or result.stdout).strip())
    return result.stdout.strip()


def run_once() -> int:
    files = sorted(DOWNLOADS.glob(PATTERN), key=lambda p: sanctions.export_stamp(p.name) or "")
    if not files:
        return 0
    newest = files[-1]
    data = newest.read_bytes()
    # the local DB (the page of this PC)
    try:
        local = sanctions.import_named(paths.find_db_path(), data, newest.name)
        log(f"{newest.name}: local {local}")
    except Exception as error:   # not the FIS list: leave it, say so
        log(f"{newest.name}: not read ({error})")
        return 1
    # the server: over the internet, else at home over SSH
    sent = None
    if key_file().exists():
        try:
            sent = upload_https(data, newest.name)
            log(f"{newest.name}: server (https) {sent}")
        except (urllib.error.URLError, OSError, ValueError) as error:
            log(f"{newest.name}: https failed ({error})")
    if sent is None:
        try:
            sent = upload_ssh(newest)
            log(f"{newest.name}: server (ssh) {sent}")
        except (RuntimeError, OSError, subprocess.SubprocessError) as error:
            log(f"{newest.name}: ssh failed ({error}); next run again")
            return 1
    archive = data_dir() / "fis-cards"
    archive.mkdir(exist_ok=True)
    for path in files:   # the older ones were never imported: only moved
        shutil.move(str(path), str(archive / path.name))
    return 0


def install() -> int:
    """The Windows task: every 10 minutes, pyw (no window), also on battery (schtasks would not start it then:
    «Queued»), at most 5 minutes, a missed run as soon as possible."""
    pyw = shutil.which("pyw") or "pyw"
    root = Path(__file__).resolve().parents[1]
    script = (
        f"$a = New-ScheduledTaskAction -Execute '{pyw}' -Argument '\"{root / 'fis-cards-watch.pyw'}\"' -WorkingDirectory '{root}'; "
        "$t = New-ScheduledTaskTrigger -Once -At (Get-Date).Date -RepetitionInterval (New-TimeSpan -Minutes 10); "
        "$s = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable "
        "-ExecutionTimeLimit (New-TimeSpan -Minutes 5) -MultipleInstances IgnoreNew; "
        f"Register-ScheduledTask -TaskName '{TASK}' -Action $a -Trigger $t -Settings $s -Force | Out-Null; "
        f"Write-Output 'Task {TASK}: every 10 minutes'")
    result = subprocess.run(["powershell", "-NoProfile", "-Command", script], capture_output=True, text=True)
    print((result.stdout or result.stderr).strip())
    return result.returncode


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--new-key", action="store_true", help="make the upload key of this PC")
    parser.add_argument("--install", action="store_true", help="set up the Windows task (every 10 minutes)")
    args = parser.parse_args(argv)
    if args.new_key:
        return new_key()
    if args.install:
        return install()
    return run_once()


if __name__ == "__main__":
    sys.exit(main())
