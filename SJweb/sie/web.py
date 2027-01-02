"""SIE web server (Starlette).

    py -m sie.web [--port 8000]

Serves the page (sie/static) and the JSON API:
    /api/competitions          competitions up to today, newest first
    /api/competition/{id}      a competition with hill, rounds and jumps
    /api/jumpers               jumpers with jumps (jumper picker)
    /api/jumper/{fis_code}     a jumper with all his jumps per event
    /api/jumper/{fis_code}/sjelo   his rounds and competitions against the SJELO before the event
    /api/ranking               Lists: ?list=crl|wrl|period|season|cupseason|calendar|cards|tournament|golf|form|h2h|lines|rankings|tournee&part=all|win|sum&gender=M&cup=COC&season=2026&period=3&top=45&year=2026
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

from . import all_rankings, api, auto_lists, documents, golf, jumper_info, lists, open_points, page_store, precompute, rankings, sanctions, season_calendar, server_db, swiss_ski, team, tournament, tournee, update, users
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
def round_flag(nsa: str, ring: bool = False) -> bytes | None:
    """The square flag of an NSA as a glossy ball (cut round, light from top left); ring: a thin purple ring on its
    edge instead of the dark rim (a jumper of myTeam)."""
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
        + ('<circle cx="32" cy="32" r="29" fill="none" stroke="#8e3fbf" stroke-width="6"/></svg>' if ring else
           '<circle cx="32" cy="32" r="31" fill="none" stroke="#333" stroke-width="1.5"/></svg>')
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

    def read(function, *args, **options):
        connection = api.open_readonly(db_path)
        try:
            return function(connection, *args, **options)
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
            return JSONResponse({"error": "Event not found"}, status_code=404)
        return JSONResponse(comp)

    def event_team(request):
        """Event › Team: final ranks and the SJELO before the event."""
        store = lambda g, v, lists: write(tournament.store_lists, g, v, lists)
        data = read(team.team, request.path_params["comp_id"], store)
        return JSONResponse(data) if data else JSONResponse({"error": "Event not found"}, status_code=404)

    def event_team_more(request):
        """Event › Team, further down: form, cup standings, starting places, cards and selection of the jumpers fis=1,2,3 (nations nsa=SUI,…)."""
        query = request.query_params
        fis = [int(x) for x in query.get("fis", "").split(",") if x.isdigit()][:150]
        nsas = [x for x in query.get("nsa", "").upper().split(",") if re.fullmatch(r"[A-Z]{3}", x)][:12]
        store = lambda g, v, lists: write(tournament.store_lists, g, v, lists)
        data = read(team.more, request.path_params["comp_id"], fis, nsas, store)
        return JSONResponse(data) if data else JSONResponse({"error": "Event not found"}, status_code=404)

    def jumpers(request):
        return Response(read(page_store.jumpers, db_path), media_type="application/json")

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
            data = read(rankings.cup_season, cup, gender, query.get("part", "all"), number("season"),
                        under=23 if query.get("u23") == "1" and cup == "WC" else None)
        elif kind == "tournee":   # Four Hills Tournament: the points of every round
            return JSONResponse(read(tournee.standings, gender, number("season")))
        elif kind == "cards":
            data = read(api.cards, gender, number("season"))
        elif kind == "calendar":   # the time line of a season, men and women
            data = read(season_calendar.season_calendar, number("season"))
        elif kind == "elo_days":   # SJ Ranking: the days of the lists, for the views without the SJELO list
            return JSONResponse({"kind": "tournament", "gender": gender, "rows": [],
                                 "available": read(tournament.list_days, gender)[-1:]})
        elif kind == "rankings":   # Lists › Rankings: points and rank in every ranking on the day until
            until = query.get("until") if re.fullmatch(r"\d{4}-\d{2}-\d{2}", query.get("until", "")) else None
            store = lambda g, v, lists: write(tournament.store_lists, g, v, lists)
            return JSONResponse(read(all_rankings.all_rankings, gender, until, store))
        elif kind == "lines":   # Lists › SJ Ranking: the weekly SJELO (what=elo) or SJP52 (what=golf) since 2015
            day = query.get("day") if re.fullmatch(r"\d{4}-\d{2}-\d{2}", query.get("day", "")) else None
            nsas = {x for x in query.get("nsa", "").upper().split(",") if x}
            chosen = [int(x) for x in query.get("fis", "").split(",") if x.isdigit()][:10]
            # the lists computed are stored in the database (elo_list): next time only the changed ones
            store = lambda g, v, lists: write(tournament.store_lists, g, v, lists)
            return JSONResponse(read(golf.lines, gender, "elo" if query.get("what") == "elo" else "golf", day,
                                     nsas, chosen, store, both=query.get("both") == "1"))
        elif kind == "golf":   # SJ Ranking › SJP52: the list of the day until; the fields of the competitions from «from»
            until = query.get("until") if re.fullmatch(r"\d{4}-\d{2}-\d{2}", query.get("until", "")) else None
            begin = query.get("from") if re.fullmatch(r"\d{4}-\d{2}-\d{2}", query.get("from", "")) else None
            store = lambda g, v, lists: write(tournament.store_lists, g, v, lists)
            if query.get("part") == "events" and number("comp"):   # Overview › Short
                return JSONResponse(read(golf.field_strengths, number("comp"), store))
            if query.get("part") == "field" and number("comp"):   # Event › SJELO · Field strength
                return JSONResponse(read(golf.field_detail, number("comp"), store))
            if query.get("part") == "strengths":   # Jumper › Jumps, column SJP
                return JSONResponse(read(golf.strengths, gender, store))
            data = read(golf.golf, gender, until, begin, store, min(number("compare") or 0, 90))
            if query.get("part") == "list":     # SJP52: the list without the fields of the competitions
                data = {k: v for k, v in data.items() if k != "events"}
            if query.get("part") == "events":   # Overview › Short: only the competitions, without the list
                data = {k: v for k, v in data.items() if k not in ("rows", "columns", "card_list", "dates")}
            return JSONResponse(data)
        elif kind == "form":   # Jumper › Info › Form: his Elo and Golf rank each week of the last year
            fis = number("fis")
            if not fis:
                return JSONResponse({"error": "fis missing"}, status_code=400)
            store = lambda g, v, lists: write(tournament.store_lists, g, v, lists)
            return JSONResponse(read(jumper_info.history, fis, gender, store))
        elif kind in ("tournament", "h2h"):
            # the list of the day until (default the last one): 52 weeks, competition and qualification
            until = query.get("until") if re.fullmatch(r"\d{4}-\d{2}-\d{2}", query.get("until", "")) else None
            if kind == "h2h":
                return JSONResponse(read(tournament.head_to_head, number("a") or 0, number("b") or 0, gender, until=until))
            compare = min(number("compare") if number("compare") is not None else 7, 365)
            return Response(read(page_store.sjelo, db_path, gender, until, compare, number("top") or 30),
                            media_type="application/json")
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
        body = read(page_store.jumper, db_path, request.path_params["fis_code"])
        if body is None:
            return JSONResponse({"error": "Jumper not found"}, status_code=404)
        return Response(body, media_type="application/json")

    def jumper_sjelo(request):
        """Jumper › SJELO: his rounds and competitions against the SJELO before the event."""
        store = lambda g, v, lists: write(tournament.store_lists, g, v, lists)
        return Response(read(page_store.jumper_against_sjelo, db_path, request.path_params["fis_code"], store), media_type="application/json")

    def pdf(request):
        source = read(api.round_pdf, request.path_params["round_id"], request.path_params["kind"])
        if source is None:
            return JSONResponse({"error": "PDF not found"}, status_code=404)
        folder = archive / source[0]
        # the FIS link: from the database (pdf_link), else from pdf_links.csv of the archive
        url = read(api.pdf_url, source[0], source[1][:-len(".pdf")]) or fis_link(folder, source[1])
        if url:
            return RedirectResponse(url, status_code=302)
        if (folder / source[1]).is_file():
            return FileResponse(folder / source[1], media_type="application/pdf")
        return JSONResponse({"error": f"{source[1]} not in the archive"}, status_code=404)

    def swiss_selection(request):
        """Lists > SwissSki selection guidelines: who meets the criteria (squads, wsc, jwsc)."""
        part = request.query_params.get("part", "squads")
        if part not in swiss_ski.LISTS:
            return JSONResponse({"error": "Unknown list"}, status_code=404)
        return JSONResponse(read(swiss_ski.selection, part))

    def document_list(request):
        """Lists > FIS links and Documents archive: the FIS documents with their archived versions."""
        return JSONResponse(documents.overview(documents.directory(archive)))

    def document(request):
        """An archived version (the first 16 digits of its SHA-256), shown in the browser."""
        path = documents.find(documents.directory(archive), request.path_params["number"])
        if path is None:
            return JSONResponse({"error": "Not in the documents archive"}, status_code=404)
        kind = "text/html" if path.suffix == ".html" else "application/pdf"   # a page written by us: the Swiss Olympic Cards
        return FileResponse(path, media_type=kind, filename=path.name, content_disposition_type="inline")

    def flag(request):
        svg = round_flag(request.path_params["nsa"], request.query_params.get("myteam") == "1")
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

    # ---------- open points (Lists › Open points) ----------
    def may_edit(request):   # admins, or the local page of a PC
        user = current_user(request)
        return is_local(request) or bool(user and user["role"] == "admin")

    async def points(request):
        """GET: the cases (new and dismissed ones only for admins). POST {action, id, ...}: change one (admins)."""
        if request.method == "GET":
            return JSONResponse({"items": await asyncio.to_thread(read, open_points.items, may_edit(request)), "edit": may_edit(request)})
        if not may_edit(request):
            return admin_only(request)
        user = current_user(request)
        try:
            data = await request.json()
            return JSONResponse({"id": write(open_points.change, data, user["name"] if user else "local")})
        except ValueError as error:   # also PointError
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
            return JSONResponse({"error": "List not found"}, status_code=404)
        user = current_user(request)
        data = {"items": write(LISTS[kind][0]), "user": user and user["role"] == "admin" and user["name"]}
        if kind == "hills":   # FIS homologations without a hill in the list
            data["unmatched"] = write(lists.unmatched_homologations)
        return JSONResponse(data)

    async def list_change(request):
        kind = request.path_params["kind"]
        if kind not in LISTS:
            return JSONResponse({"error": "List not found"}, status_code=404)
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
            return JSONResponse({"error": f"Database: {error}"}, status_code=500)

    refresher = precompute.Refresher(db_path)   # the stored pages, in the background (on with main)
    updater = update.Updater(db_path, archive, refresher.start)
    golf.STALE_OK[0] = lambda: True   # SJP52: the lists of the last night until the next one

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
            result = await asyncio.to_thread(sanctions.import_bytes, db_path, data)
            refresher.start()
            return JSONResponse(result)
        except Exception as error:   # not the FIS list
            return JSONResponse({"error": f"Not read: {error}"}, status_code=400)

    async def upload_sanctions(request):
        """The FIS cards list from the download folder of a PC (sie.cards_watch), with the upload key instead
        of a login: «Authorization: Bearer <key>», the file name in «X-File-Name» (only a newer list)."""
        auth = request.headers.get("authorization", "")
        token = auth[7:].strip() if auth.lower().startswith("bearer ") else ""
        if not await asyncio.to_thread(sanctions.token_ok, db_path, token):
            return JSONResponse({"error": "Wrong or missing key."}, status_code=403)
        data = await request.body()
        if not data or len(data) > 5_000_000:
            return JSONResponse({"error": "No file or too big."}, status_code=400)
        name = request.headers.get("x-file-name", "")
        try:
            result = await asyncio.to_thread(sanctions.import_named, db_path, data, name)
            refresher.start()
            return JSONResponse(result)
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
        refresher.start()
        return JSONResponse({"summary": server_db.summary(db_path), "backup": backup and backup.name})

    def update_runs(request):
        """The last updates of the page and of the nightly timer (☰ › Update history)."""
        return admin_only(request) or JSONResponse({"runs": update.recent_runs(db_path)})

    app = Starlette(routes=[
        Route("/", index),
        Route("/login", login_page),
        Route("/api/competitions", competitions),
        Route("/api/competition/{comp_id:int}", competition),
        Route("/api/competition/{comp_id:int}/team", event_team),
        Route("/api/competition/{comp_id:int}/team/more", event_team_more),
        Route("/api/jumpers", jumpers),
        Route("/api/ranking", ranking),
        Route("/api/jumper/{fis_code:int}", jumper),
        Route("/api/jumper/{fis_code:int}/sjelo", jumper_sjelo),
        Route("/api/hill-profiles", hill_profiles),
        Route("/api/refresh", refresh, methods=["GET", "POST"]),
        Route("/api/update-runs", update_runs),
        Route("/api/sanctions", import_sanctions, methods=["POST"]),
        Route("/api/sanctions/upload", upload_sanctions, methods=["POST"]),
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
        Route("/api/open-points", points, methods=["GET", "POST"]),
        Route("/api/swiss-ski", swiss_selection),
        Route("/api/documents", document_list),
        Route("/document/{number}", document),
        Route("/flags/{nsa}.svg", flag),
        Mount("/static", StaticFiles(directory=STATIC_DIRECTORY), name="static"),
    ], middleware=[Middleware(Revalidate),
                   Middleware(SessionMiddleware, secret_key=users.session_secret(db_path),
                              session_cookie="sie_session", max_age=30 * 24 * 3600, same_site="lax",
                              https_only=os.environ.get("SIE_SECURE_COOKIE", "").strip() in ("1", "true", "yes")),
                   Middleware(LoginGate, db_path=db_path, enabled=require_login)])
    app.state.refresher = refresher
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

    # /api/sanctions/upload: with its own key (sanctions.token_ok), not a login
    OPEN = {"/login", "/api/login", "/api/me", "/static/app.css", "/static/i18n.js", "/static/i18n-texts.js",
            "/favicon.ico", "/api/sanctions/upload",
            # the app on a phone: read by the browser without a login
            "/static/app.webmanifest", "/static/icons/favicon-32.png", "/static/icons/icon-192.png", "/static/icons/icon-512.png",
            "/static/icons/icon-maskable-512.png", "/static/icons/apple-touch-icon.png"}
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
    app = create_app(args.db)
    app.state.refresher.enabled = True
    app.state.refresher.start()   # after a deploy or with another database: compute what is outdated
    uvicorn.run(app, host=args.host, port=args.port)


if __name__ == "__main__":
    main()
