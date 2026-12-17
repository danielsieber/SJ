"""SIE web server (Starlette).

    py -m sie.web [--port 8000]

Serves the page (sie/static) and the JSON API:
    /api/competitions          competitions up to today, newest first
    /api/competition/{id}      a competition with hill, rounds and jumps
    /api/jumpers               jumpers with jumps (jumper picker)
    /api/jumper/{fis_code}     a jumper with all his jumps per event
    /api/ranking               Lists: ?list=crl|wrl|period|season|cupseason|cards|tournament|golf|form|h2h|elo_history|elo_estimate&types=QC&part=all|win|sum&gender=M&cup=COC&season=2026&period=3&top=45&year=2026
    /api/refresh               POST starts an update (sie/update.py; ?kind=short, season or
                               homologation), GET its progress
    /api/update-runs           the last updates (table update_run; admins)
    /login                     login page; every other page and API needs a login
                               (create_app(require_login=False) or SIE_OPEN=1 opens it)
    /api/me, /api/login, /api/logout   session
    /api/lists/jumpers|hills|todo   the lists; POST saves, DELETE removes (admins; todo: dismiss)
    /pdf/{round_id}/rl         result list of a round: the FIS link (table pdf_link, else
                               pdf_links.csv of the PDF archive), else the archived PDF;
                               sl: start list (the pages link to FIS directly when known)
    /flags/{NSA}.svg           round flag of an NSA (sie/static/flags, flag-icons, MIT)
"""

from __future__ import annotations

import argparse
import asyncio
import base64
import csv
import re
from datetime import date
import sqlite3
from functools import lru_cache
from pathlib import Path

from starlette.applications import Starlette
from starlette.datastructures import MutableHeaders
from starlette.middleware import Middleware
from starlette.middleware.sessions import SessionMiddleware
from starlette.responses import FileResponse, JSONResponse, RedirectResponse, Response
from starlette.routing import Mount, Route
from starlette.staticfiles import StaticFiles

from . import api, auto_lists, golf, jumper_info, lists, rankings, sanctions, server_db, tournament, update, users
from .db import connect
from .paths import find_db_path, pdf_archive_directory

STATIC_DIRECTORY = Path(__file__).with_name("static")
VERSIONED = re.compile(r'(/static/[\w.-]+\.(?:js|css))"')


def versioned_page(name: str) -> Response:
    """A page whose scripts and styles carry their version ('/static/app.js?v=…'):
    Cloudflare keeps static files for hours (max-age=14400) whatever the
    server says; a changed file gets a new address and is loaded at once."""
    def version(match: re.Match) -> str:
        path = STATIC_DIRECTORY / match.group(1)[len("/static/"):]
        stat = path.stat() if path.is_file() else None
        tag = f"{stat.st_mtime_ns:x}{stat.st_size:x}"[-10:] if stat else "0"
        return f'{match.group(1)}?v={tag}"'
    html = VERSIONED.sub(version, (STATIC_DIRECTORY / name).read_text(encoding="utf-8"))
    return Response(html, media_type="text/html", headers={"Cache-Control": "no-cache"})
FLAG_DIRECTORY = STATIC_DIRECTORY / "flags"


def flag_nsas() -> list[str]:
    return sorted(path.stem for path in FLAG_DIRECTORY.glob("*.svg"))


@lru_cache(maxsize=None)
def round_flag(nsa: str) -> bytes | None:
    """The square flag of an NSA as a glossy ball (cut round, light from top left)."""
    path = FLAG_DIRECTORY / f"{nsa}.svg"
    if not (nsa.isalpha() and nsa.isupper() and path.is_file()):
        return None
    data = base64.b64encode(path.read_bytes()).decode("ascii")
    return (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">'
        '<defs><clipPath id="c"><circle cx="32" cy="32" r="31"/></clipPath>'
        '<radialGradient id="g" cx="0.35" cy="0.3" r="0.75">'
        '<stop offset="0" stop-color="#fff" stop-opacity="0.7"/>'
        '<stop offset="0.4" stop-color="#fff" stop-opacity="0"/>'
        '<stop offset="1" stop-color="#000" stop-opacity="0.45"/></radialGradient></defs>'
        f'<image href="data:image/svg+xml;base64,{data}" width="64" height="64" clip-path="url(#c)"/>'
        '<circle cx="32" cy="32" r="31" fill="url(#g)"/>'
        '<circle cx="32" cy="32" r="31" fill="none" stroke="#333" stroke-width="1.5"/></svg>'
    ).encode("utf-8")


def fis_link(folder: Path, pdf: str) -> str | None:
    """The FIS link of a PDF from pdf_links.csv of its archive folder."""
    links = folder / "pdf_links.csv"
    if not links.is_file():
        return None
    with links.open(encoding="utf-8-sig", newline="") as handle:
        return next((row["url"] for row in csv.DictReader(handle) if row.get("pdf") == pdf and row.get("url")), None)


def create_app(db_path: Path | str | None = None, archive: Path | str | None = None,
               require_login: bool | None = None) -> Starlette:
    import os
    if require_login is None:
        require_login = os.environ.get("SIE_OPEN", "").strip() not in ("1", "true", "yes")
    db_path = Path(db_path) if db_path else find_db_path()
    archive = Path(archive) if archive else pdf_archive_directory()

    def read(function, *args):
        connection = api.open_readonly(db_path)
        try:
            return function(connection, *args)
        finally:
            connection.close()

    def index(request):
        return versioned_page("index.html")

    def login_page(request):
        if request.session.get("user"):
            return RedirectResponse("/", status_code=302)
        return versioned_page("login.html")

    def competitions(request):
        return JSONResponse({"competitions": read(api.competitions),
                             "last_update": read(api.last_update),
                             "flags": flag_nsas()})

    def competition(request):
        comp = read(api.competition, request.path_params["comp_id"])
        if comp is None:
            return JSONResponse({"error": "Wettkampf nicht gefunden"}, status_code=404)
        return JSONResponse(comp)

    def jumpers(request):
        return JSONResponse({"jumpers": read(api.jumpers)})

    def ranking(request):
        query = request.query_params
        number = lambda key: int(query[key]) if query.get(key, "").isdigit() else None
        gender = "W" if query.get("gender") == "W" else "M"
        cup = query.get("cup", "")
        kind = query.get("list", "crl")
        if kind == "wrl":
            data = read(rankings.wrl, gender, number("season"), number("period"), number("top") or 45)
        elif kind == "period" and cup in ("COC", "ICOC", "FC"):
            data = read(rankings.period_list, cup, gender, number("season"), number("period"))
        elif kind == "season" and cup in ("FC", "AC"):
            season = query.get("season") if re.fullmatch(r"\d{4}(/\d{4})?", query.get("season", "")) else None
            data = read(rankings.season_list, cup, gender, season)
        elif kind == "cupseason" and cup in ("WC", "GP", "COC", "ICOC"):
            data = read(rankings.cup_season, cup, gender, query.get("part", "all"), number("season"))
        elif kind == "cards":
            data = read(api.cards, gender, number("season"))
        elif kind == "elo_periods":   # the World Cup periods for From and To, newest first
            return JSONResponse({"periods": read(tournament.period_list, gender),
                                 "default_from": read(tournament.default_start, gender, read(tournament._last_day))})
        elif kind in ("elo_history", "elo_estimate"):
            variant = query.get("variant") if query.get("variant") in tournament.HISTORY_VARIANTS else tournament.DEFAULT_MODE
            day = lambda key: query.get(key) if re.fullmatch(r"\d{4}-\d{2}-\d{2}", query.get(key, "")) else None
            step = query.get("step") if query.get("step") in ("week", "period") else "month"
            last = read(tournament._last_day)
            first = read(tournament.first_day, gender)
            until = min(day("until") or last, last)
            start = day("from") or read(tournament.default_start, gender, until)
            if start > until:
                start, until = until, start
            start = max(start, first)   # too early: the first round in the database (2015)
            types = tournament.round_types(query.get("types"))   # T/P/Q/C: the round types compared
            if kind == "elo_estimate":
                return JSONResponse({**read(tournament.history_estimate, gender, variant, start, until, step, types),
                                     "start": start, "end": until, "last": last, "first": first})
            # the lists computed are stored in the database (elo_list): next time only the changed ones
            store = lambda g, v, lists: write(tournament.store_lists, g, v, lists)
            data = read(tournament.elo_history, gender, variant, start, until, step, store,
                        tournament.MAX_HISTORY_POINTS, types)
            nsas = {x for x in query.get("nsa", "").upper().split(",") if x}
            chosen = {int(x) for x in query.get("fis", "").split(",") if x.isdigit()}
            # all lines of the favourite NSAs and the jumpers chosen; the others only for the picker
            return JSONResponse({**{k: v for k, v in data.items() if k != "jumpers"},
                                 "jumpers": [j for j in data["jumpers"] if j["nsa"] in nsas or j["fis_code"] in chosen
                                             or (j["rank"][-1] or 99) <= 10],
                                 "index": [[j["fis_code"], j["name"], j["nsa"], next((e for e in reversed(j["elo"]) if e), None)]
                                           for j in data["jumpers"]]})
        elif kind == "golf":   # Lists › Elo › Golf: the list of To, the fields of the competitions from From
            until = query.get("until") if re.fullmatch(r"\d{4}-\d{2}-\d{2}", query.get("until", "")) else None
            begin = query.get("from") if re.fullmatch(r"\d{4}-\d{2}-\d{2}", query.get("from", "")) else None
            begin = begin or read(tournament.default_start, gender, until or read(tournament._last_day))
            store = lambda g, v, lists: write(tournament.store_lists, g, v, lists)
            data = read(golf.golf, gender, until, begin, store)
            if query.get("part") == "events":   # Overview › Short: only the competitions, without the list
                data = {k: v for k, v in data.items() if k != "rows"}
            return JSONResponse(data)
        elif kind == "form":   # Jumper › Info › Form: his Elo and Golf rank each week of the last year
            fis = number("fis")
            if not fis:
                return JSONResponse({"error": "fis missing"}, status_code=400)
            store = lambda g, v, lists: write(tournament.store_lists, g, v, lists)
            return JSONResponse(read(jumper_info.history, fis, gender, store))
        elif kind in ("tournament", "h2h"):
            mode = "days" if query.get("mode") == "days" else "weeks"
            half_life = min(number("half_life") if number("half_life") is not None else
                            (tournament.HALF_LIFE if mode == "weeks" else tournament.HALF_LIFE_DAYS), 3650)
            days = min(max(number("days") or 365, 30), 1095)
            until = query.get("until") if re.fullmatch(r"\d{4}-\d{2}-\d{2}", query.get("until", "")) else None
            begin = query.get("from") if re.fullmatch(r"\d{4}-\d{2}-\d{2}", query.get("from", "")) else None
            # the window from the first day of the period From (default: 2024/25 VII on 2026-12-12)
            # to the list of To
            end_day = until or read(tournament._last_day)
            begin = begin or read(tournament.default_start, gender, end_day)
            days = min(max((date.fromisoformat(end_day) - date.fromisoformat(begin)).days + 1, 30), 5000)
            types = tournament.round_types(query.get("types"))   # T/P/Q/C: the round types compared
            if kind == "h2h":
                return JSONResponse(read(tournament.head_to_head, number("a") or 0, number("b") or 0, gender,
                                         half_life, days, until, mode, types))
            compare = min(number("compare") if number("compare") is not None else 7, 365)
            return JSONResponse({**read(tournament.tournament, gender, half_life, days, number("top") or 30, until,
                                        compare, mode, types), "window_from": begin})
        else:
            data = read(rankings.crl, gender, number("season"), number("period"))
        if data.get("kind") != "cards":
            data = read(rankings.add_pdfs, gender, data)   # the result list of each competition held
            data = read(rankings.add_cards, gender, data)   # red cards: suspended jumpers, quota cuts
        if data.get("kind") in ("wrl", "cupseason"):        # the WC quota beside: cuts from red cards
            data["quota_cuts"] = read(rankings.quota_cuts_for, gender, read(api.quota_cuts, gender), data)
        return JSONResponse(data)

    def hill_profiles(request):
        return JSONResponse({"hills": read(api.hill_profiles)})

    def jumper(request):
        data = read(api.jumper, request.path_params["fis_code"])
        if data is None:
            return JSONResponse({"error": "Springer nicht gefunden"}, status_code=404)
        return JSONResponse(data)

    def pdf(request):
        source = read(api.round_pdf, request.path_params["round_id"], request.path_params["kind"])
        if source is None:
            return JSONResponse({"error": "PDF nicht gefunden"}, status_code=404)
        folder = archive / source[0]
        # the FIS link: from the database (pdf_link), else from pdf_links.csv of the archive
        url = read(api.pdf_url, source[0], source[1][:-len(".pdf")]) or fis_link(folder, source[1])
        if url:
            return RedirectResponse(url, status_code=302)
        if (folder / source[1]).is_file():
            return FileResponse(folder / source[1], media_type="application/pdf")
        return JSONResponse({"error": f"{source[1]} nicht im Archiv"}, status_code=404)

    def flag(request):
        svg = round_flag(request.path_params["nsa"])
        if svg is None:
            return Response(status_code=404)
        return Response(svg, media_type="image/svg+xml")

    def write(function, *args):
        connection = connect(db_path)
        try:
            return function(connection, *args)
        finally:
            connection.close()

    # ---------- login ----------
    def me(request):
        user = current_user(request)
        return JSONResponse({"user": user and user["name"], "role": user and user["role"],
                             "must_change": bool(user and user["must_change"]), "login_required": require_login,
                             "local": is_local(request)})

    async def login(request):
        data = await request.json()
        name = str(data.get("name") or "").strip()
        try:
            user = write(users.login, name, str(data.get("password") or ""), client_ip(request)) if name else None
        except users.UserError as error:
            await asyncio.sleep(1)
            return JSONResponse({"error": str(error)}, status_code=429)
        if user:
            request.session.clear()
            request.session.update(user=user["name"], version=user["version"])
            return JSONResponse({"user": user["name"], "role": user["role"], "must_change": user["must_change"]})
        await asyncio.sleep(1)   # slows down guessing
        return JSONResponse({"error": "Wrong name or password."}, status_code=401)

    def logout(request):
        request.session.clear()
        return JSONResponse({"user": None})

    async def password(request):
        """The own password: current and new; the other sessions end, this one stays."""
        user = current_user(request)
        if not user:
            return JSONResponse({"error": "Please log in."}, status_code=401)
        data = await request.json()
        try:
            version = write(users.change_password, user["name"], str(data.get("old") or ""), str(data.get("new") or ""))
        except users.UserError as error:
            return JSONResponse({"error": str(error)}, status_code=400)
        request.session["version"] = version
        return JSONResponse({"ok": True})

    # ---------- settings of the user (My charts) ----------
    async def prefs(request):
        """GET: the settings of the logged-in user ({"prefs": null} without a
        login: the page keeps them in the browser). POST {key, value}: store one."""
        user = current_user(request)
        if request.method == "GET":
            return JSONResponse({"prefs": write(users.get_prefs, user["name"]) if user else None})
        if not user:
            return JSONResponse({"error": "Please log in."}, status_code=401)
        data = await request.json()
        try:
            write(users.set_pref, user["name"], str(data.get("key") or ""), data.get("value"))
        except users.UserError as error:
            return JSONResponse({"error": str(error)}, status_code=400)
        return JSONResponse({"ok": True})

    # ---------- users (admins) ----------
    def admin_only(request):
        user = current_user(request)
        if not user:
            return JSONResponse({"error": "Please log in."}, status_code=401)
        if user["role"] != "admin":
            return JSONResponse({"error": "Only for admins."}, status_code=403)
        return None

    def user_items(request):
        return admin_only(request) or JSONResponse({"users": write(users.user_list)})

    async def user_change(request):
        denied = admin_only(request)
        if denied:
            return denied
        name = request.path_params.get("name")
        data = {} if request.method == "DELETE" else await request.json()
        try:
            if request.method == "DELETE":
                if name == current_user(request)["name"]:
                    raise users.UserError("You cannot delete yourself.")
                write(users.delete_user, name)
                return JSONResponse({"deleted": name})
            action = data.get("action")
            if action == "create":
                password = write(users.create_user, str(data.get("name") or ""), str(data.get("role") or "user"))
                return JSONResponse({"name": str(data.get("name")).strip(), "password": password})
            if action == "reset":
                return JSONResponse({"name": name, "password": write(users.reset_password, name)})
            if action == "role":
                write(users.set_role, name, str(data.get("role") or ""))
                return JSONResponse({"name": name, "role": data.get("role")})
            raise users.UserError("Unknown action.")
        except users.UserError as error:
            return JSONResponse({"error": str(error)}, status_code=400)

    # ---------- lists ----------
    def todo_save(connection, data, user, new):
        raise lists.ListError("ToDo items come from the updates; edit the jumper or hill.")

    # ToDo (sie/auto_lists.py): DELETE dismisses an item
    LISTS = {"jumpers": (lists.jumper_list, lists.save_jumper, lists.delete_jumper, int),
             "hills": (lists.hill_list, lists.save_hill, lists.delete_hill, str),
             "todo": (auto_lists.todo_list, todo_save, auto_lists.dismiss, int)}

    def list_items(request):
        kind = request.path_params["kind"]
        if kind not in LISTS:
            return JSONResponse({"error": "Liste nicht gefunden"}, status_code=404)
        user = current_user(request)
        data = {"items": write(LISTS[kind][0]), "user": user and user["role"] == "admin" and user["name"]}
        if kind == "hills":   # FIS homologations without a hill in the list
            data["unmatched"] = write(lists.unmatched_homologations)
        return JSONResponse(data)

    async def list_change(request):
        kind = request.path_params["kind"]
        if kind not in LISTS:
            return JSONResponse({"error": "Liste nicht gefunden"}, status_code=404)
        denied = admin_only(request)
        if denied:
            return denied
        user = current_user(request)["name"]
        try:
            if request.method == "DELETE":
                key = LISTS[kind][3](request.path_params["key"])
                write(LISTS[kind][2], key, user)
                return JSONResponse({"deleted": key})
            data = await request.json()
            item = write(LISTS[kind][1], data.get("item") or {}, user, bool(data.get("new")))
            return JSONResponse({"item": item})
        except (lists.ListError, ValueError) as error:
            return JSONResponse({"error": str(error)}, status_code=400)
        except sqlite3.Error as error:
            return JSONResponse({"error": f"Datenbank: {error}"}, status_code=500)

    updater = update.Updater(db_path, archive)

    def refresh(request):
        """POST starts an update (kind short, season or homologation; one job at a time), GET its progress."""
        if request.method == "POST":
            denied = admin_only(request)
            if denied:
                return denied
            started, job = updater.start(current_user(request)["name"], request.query_params.get("kind", "short"))
            return JSONResponse(dict(job.status(), started_now=started))
        return JSONResponse(updater.status() or {"running": False, "steps": []})

    async def import_sanctions(request):
        """☰ › Import FIS cards list: the xlsx the browser downloaded from the FIS (admins, or the local page)."""
        denied = None if is_local(request) else admin_only(request)
        if denied:
            return denied
        data = await request.body()
        if not data or len(data) > 5_000_000:
            return JSONResponse({"error": "No file or too big."}, status_code=400)
        try:
            return JSONResponse(await asyncio.to_thread(sanctions.import_bytes, db_path, data))
        except Exception as error:   # not the FIS list
            return JSONResponse({"error": f"Not read: {error}"}, status_code=400)

    def get_server_db(request):
        """☰ › Get server DB: as get-server-db.bat, only on the local page of a PC (never on the server)."""
        if not is_local(request) or server_db.is_server():
            return JSONResponse({"error": "Only on the local page of a PC."}, status_code=403)
        if updater.job and updater.job.running:
            return JSONResponse({"error": "An update is running."}, status_code=409)
        try:
            backup = server_db.fetch(db_path)
        except (RuntimeError, OSError, sqlite3.Error) as error:
            return JSONResponse({"error": str(error)}, status_code=500)
        return JSONResponse({"summary": server_db.summary(db_path), "backup": backup and backup.name})

    def update_runs(request):
        """The last updates of the page and of the nightly timer (☰ › Update history)."""
        return admin_only(request) or JSONResponse({"runs": update.recent_runs(db_path)})

    app = Starlette(routes=[
        Route("/", index),
        Route("/login", login_page),
        Route("/api/competitions", competitions),
        Route("/api/competition/{comp_id:int}", competition),
        Route("/api/jumpers", jumpers),
        Route("/api/ranking", ranking),
        Route("/api/jumper/{fis_code:int}", jumper),
        Route("/api/hill-profiles", hill_profiles),
        Route("/api/refresh", refresh, methods=["GET", "POST"]),
        Route("/api/update-runs", update_runs),
        Route("/api/sanctions", import_sanctions, methods=["POST"]),
        Route("/api/server-db", get_server_db, methods=["POST"]),
        Route("/api/me", me),
        Route("/api/login", login, methods=["POST"]),
        Route("/api/logout", logout, methods=["POST"]),
        Route("/api/password", password, methods=["POST"]),
        Route("/api/prefs", prefs, methods=["GET", "POST"]),
        Route("/api/users", user_items),
        Route("/api/users", user_change, methods=["POST"]),
        Route("/api/users/{name}", user_change, methods=["POST", "DELETE"]),
        Route("/api/lists/{kind}", list_items),
        Route("/api/lists/{kind}", list_change, methods=["POST"]),
        Route("/api/lists/{kind}/{key:path}", list_change, methods=["DELETE"]),
        Route("/pdf/{round_id:int}/{kind}", pdf),
        Route("/flags/{nsa}.svg", flag),
        Mount("/static", StaticFiles(directory=STATIC_DIRECTORY), name="static"),
    ], middleware=[Middleware(Revalidate),
                   Middleware(SessionMiddleware, secret_key=users.session_secret(db_path),
                              session_cookie="sie_session", max_age=30 * 24 * 3600, same_site="lax",
                              https_only=os.environ.get("SIE_SECURE_COOKIE", "").strip() in ("1", "true", "yes")),
                   Middleware(LoginGate, db_path=db_path, enabled=require_login)])
    return app


def current_user(request) -> dict | None:
    """The logged-in user (name, role, must_change) checked by LoginGate."""
    return request.scope.get("sie_user")


def is_local(request) -> bool:
    """The browser on this computer, not through the proxy (the local page of a PC)."""
    host = request.client.host if request.client else ""
    return host in ("127.0.0.1", "::1", "localhost") and not request.headers.get("x-forwarded-for")


def client_ip(request) -> str | None:
    """The address of the browser (behind the proxy: the first X-Forwarded-For)."""
    forwarded = request.headers.get("x-forwarded-for", "")
    return forwarded.split(",")[0].strip() or (request.client.host if request.client else None)


class LoginGate:
    """The session is checked against the user table on every request (a new
    password or a deleted user ends it). Without a login only the login page
    is open: pages redirect to /login, the API answers 401. A start password
    must be changed first: until then the API answers 403."""

    OPEN = {"/login", "/api/login", "/api/me", "/static/app.css", "/favicon.ico"}
    WHILE_CHANGING = {"/api/me", "/api/password", "/api/logout", "/api/login"}

    def __init__(self, app, db_path: Path | None = None, enabled: bool = True):
        self.app = app
        self.db_path = db_path
        self.enabled = enabled

    def user(self, session: dict) -> dict | None:
        if not session.get("user") or self.db_path is None:
            return None
        connection = connect(self.db_path)
        try:
            user = users.session_user(connection, session["user"], session.get("version"))
        finally:
            connection.close()
        if user is None:
            session.clear()
        return user

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            return await self.app(scope, receive, send)
        user = self.user(scope.get("session", {}))
        scope["sie_user"] = user
        path = scope["path"]
        if user and user["must_change"] and path.startswith("/api/") and path not in self.WHILE_CHANGING:
            response = JSONResponse({"error": "Please change your start password first.", "must_change": True},
                                    status_code=403)
            return await response(scope, receive, send)
        if not self.enabled or path in self.OPEN or user:
            return await self.app(scope, receive, send)
        if scope["path"].startswith("/api/"):
            response = JSONResponse({"error": "Please log in."}, status_code=401)
        else:
            response = RedirectResponse("/login", status_code=302)
        await response(scope, receive, send)


class Revalidate:
    """Cache-Control: no-cache, so the browser checks page and scripts on every
    load (ETag) and shows changes at once."""

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            return await self.app(scope, receive, send)

        async def send_with_header(message):
            if message["type"] == "http.response.start":
                headers = MutableHeaders(scope=message)
                headers.setdefault("Cache-Control", "no-cache")
            await send(message)

        await self.app(scope, receive, send_with_header)


def main(argv: list[str] | None = None) -> None:
    import uvicorn

    parser = argparse.ArgumentParser(description="SIE web server")
    parser.add_argument("--port", type=int, default=8000)
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--db", help="SQLite database (default: SIE_DB or C:\\SJdata\\sie.db)")
    args = parser.parse_args(argv)
    uvicorn.run(create_app(args.db), host=args.host, port=args.port)


if __name__ == "__main__":
    main()
