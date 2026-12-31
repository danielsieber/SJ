"""The FIS cards list from the download folder of this PC to the server and the local DB.

The FIS gives the list only to a browser (a script gets HTTP 403): the download stays a click
(☰ › FIS cards list (download)). This runs every 10 minutes (Windows task «SIE FIS cards», set up
with --install) and does the rest:

  1. the newest «jp-…-sanctions-list-export-<time>.xlsx» in the download folder (older ones: only moved,
     an import replaces all cards of the season)
  2. into the local DB (sanctions.import_named: only when newer than the last one)
  3. to the server: https://skijumping.sie.beer/api/sanctions/upload with the upload key
     (anywhere); if that fails, at home over SSH as get-server-db.bat
  4. on success the files go to <data>\\fis-cards (else they stay for the next run; a Windows notification
     «not sent: check the internet or switch on the VPN», once per file)
  5. each evening from 20:00 a Windows notification «get the FIS cards list?» with a button for the download in the
     browser, only while somebody uses the laptop (off, standby, locked: at a later run); it stays on the screen until
     it is closed and comes again every hour, at most 3 times, until a list of this evening is there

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
import time
import urllib.error
import urllib.request
from datetime import datetime, timedelta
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


# ---------- Windows notifications (no extra package: the toast API through PowerShell) ----------
REMIND_HOUR = 20   # each evening from 20:00 (laptop off: at the next run)
REMIND_AGAIN = timedelta(minutes=55)   # no list yet: again after an hour (the task runs every 10 minutes)
REMIND_TIMES = 3   # at most per evening
# the app id of Windows PowerShell: a toast needs a registered one
TOAST_APP = r"{1AC14E77-02E7-4E5D-B744-2EB1AE5198B7}\WindowsPowerShell\v1.0\powershell.exe"


def notify(title: str, text: str, url: str | None = None, button: str = "", tag: str = "") -> bool:
    """A Windows notification; with url a button that opens it in the default browser, and it stays on the screen until
    it is closed (without, it is gone after some seconds). The same tag replaces the last one. True: Windows took it."""
    from xml.sax.saxutils import escape, quoteattr
    actions = (f'<actions><action content={quoteattr(button)} activationType="protocol" arguments={quoteattr(url)}/></actions>'
               if url else "")
    launch = f' activationType="protocol" launch={quoteattr(url)}' if url else ""
    stay = ' scenario="reminder"' if url else ' duration="long"'   # reminder: Windows wants a button
    xml = (f'<toast{launch}{stay}><visual><binding template="ToastGeneric"><text>{escape(title)}</text>'
           f"<text>{escape(text)}</text></binding></visual>{actions}</toast>")
    script = (
        "[Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime] | Out-Null; "
        "[Windows.Data.Xml.Dom.XmlDocument, Windows.Data.Xml.Dom.XmlDocument, ContentType = WindowsRuntime] | Out-Null; "
        "$x = New-Object Windows.Data.Xml.Dom.XmlDocument; $x.LoadXml($env:SIE_TOAST); "
        "$t = [Windows.UI.Notifications.ToastNotification]::new($x); if ($env:SIE_TOAST_TAG) { $t.Tag = $env:SIE_TOAST_TAG }; "
        f"[Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier('{TOAST_APP}')"
        ".Show($t)")
    try:
        result = subprocess.run(["powershell", "-NoProfile", "-WindowStyle", "Hidden", "-Command", script],
                                env={**os.environ, "SIE_TOAST": xml, "SIE_TOAST_TAG": tag}, capture_output=True, timeout=30,
                                creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
    except (OSError, subprocess.SubprocessError) as error:
        log(f"notification not shown ({error})")
        return False
    if result.returncode != 0:
        log(f"notification not shown (PowerShell exit {result.returncode})")
        return False
    return True


WAIT_FOR_USER = 200   # seconds a run waits for a key or the mouse (the task may run 5 minutes)


def _last_input() -> int:
    """Tick count (ms) of the last key or mouse input of this Windows session."""
    import ctypes

    class LastInput(ctypes.Structure):
        _fields_ = [("cbSize", ctypes.c_uint), ("dwTime", ctypes.c_uint)]

    info = LastInput()
    info.cbSize = ctypes.sizeof(info)
    if not ctypes.windll.user32.GetLastInputInfo(ctypes.byref(info)):
        raise OSError("GetLastInputInfo failed")
    return info.dwTime


def _locked() -> bool:
    """The lock screen is shown: the input desktop cannot be opened."""
    import ctypes
    user32 = ctypes.WinDLL("user32")
    user32.OpenInputDesktop.restype = ctypes.c_void_p
    user32.CloseDesktop.argtypes = [ctypes.c_void_p]
    user32.SwitchDesktop.argtypes = [ctypes.c_void_p]
    desktop = user32.OpenInputDesktop(0, False, 0x0100)   # DESKTOP_SWITCHDESKTOP
    if not desktop:
        return True
    try:
        return not user32.SwitchDesktop(desktop)
    finally:
        user32.CloseDesktop(desktop)


def user_present(wait: float = WAIT_FOR_USER) -> bool:
    """Somebody uses the laptop now: a key or the mouse since the start of the wait, not locked. In standby (screen off)
    Windows still runs the task every 10 minutes, but nobody would see the notification (2026-12-22, 20:00)."""
    try:
        before = _last_input()
        end = time.monotonic() + wait
        while time.monotonic() < end:
            if _last_input() != before and not _locked():
                return True
            time.sleep(2)
    except (OSError, AttributeError, ImportError) as error:   # not Windows
        log(f"use of the laptop not known ({error})")
        return True
    return False


def state_file() -> Path:
    return data_dir() / "cards-watch.json"


def load_state() -> dict:
    try:
        return json.loads(state_file().read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}


def save_state(state: dict) -> None:
    try:
        state_file().write_text(json.dumps(state, indent=1), encoding="utf-8")
    except OSError:
        pass


def last_slot(now: datetime) -> datetime:
    """The last evening reminder time up to now (today 20:00, before 20:00 yesterday's)."""
    slot = now.replace(hour=REMIND_HOUR, minute=0, second=0, microsecond=0)
    return slot if now >= slot else slot - timedelta(days=1)


def remind(now: datetime | None = None) -> bool:
    """Each evening from 20:00, when somebody uses the laptop (else at a later run): «get the FIS cards list?» with a
    button for the download in the browser. Again every hour, at most REMIND_TIMES (missed on 2026-12-26: shown once, two
    minutes after a restart). Not when a list of this evening is already imported or waits in the download folder."""
    now = now or datetime.now()
    slot = last_slot(now)
    state = load_state()
    last = state.get("reminded", "")
    times = state.get("times", 1) if last >= slot.isoformat(timespec="seconds") else 0   # shown this evening
    if times >= REMIND_TIMES or (times and now - datetime.fromisoformat(last) < REMIND_AGAIN):
        return False
    imported = None
    try:
        from . import db
        connection = db.connect(paths.find_db_path())
        try:
            imported = db.get_meta(connection, sanctions.STAMP_KEY)
        finally:
            connection.close()
    except Exception:
        pass
    waiting = [sanctions.export_stamp(p.name) or "" for p in DOWNLOADS.glob(PATTERN)]
    newest = max([imported or ""] + waiting)
    if newest >= slot.strftime("%Y-%m-%d %H:%M:%S"):
        return False
    if not user_present():
        return False
    if not notify("SIE: FIS-Kartenliste holen?",
                  "Die Kartenliste im Browser laden; einlesen und an den Server schicken geht danach von selbst.",
                  sanctions.URL, "Kartenliste laden", tag="sie-cards"):
        return False
    state["reminded"] = now.isoformat(timespec="seconds")
    state["times"] = times + 1
    save_state(state)
    log(f"reminder shown ({times + 1} of {REMIND_TIMES})")
    return True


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
            state = load_state()
            if state.get("failed") != newest.name:   # once per file, not every 10 minutes
                notify("SIE: Kartenliste nicht übertragen",
                       "Die Kartenliste ist lokal eingelesen, aber nicht auf dem Server. Internet prüfen oder VPN "
                       "einschalten; der nächste Versuch kommt in 10 Minuten.")
                state["failed"] = newest.name
                save_state(state)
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
    code = run_once()   # first the list, then the reminder: it may wait for the user
    remind()
    return code


if __name__ == "__main__":
    sys.exit(main())
