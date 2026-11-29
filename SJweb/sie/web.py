"""SIE web server (Starlette).

    py -m sie.web [--port 8000]

Serves the page (sie/static) and the JSON API:
    /api/competitions          competitions up to today, newest first
    /api/competition/{id}      a competition with hill, rounds and jumps
    /api/refresh  (POST)       «DB aktualisieren» (phase 3)
"""

from __future__ import annotations

import argparse
from pathlib import Path

from starlette.applications import Starlette
from starlette.datastructures import MutableHeaders
from starlette.middleware import Middleware
from starlette.responses import FileResponse, JSONResponse
from starlette.routing import Mount, Route
from starlette.staticfiles import StaticFiles

from . import api
from .paths import find_db_path

STATIC_DIRECTORY = Path(__file__).with_name("static")


def create_app(db_path: Path | str | None = None) -> Starlette:
    db_path = Path(db_path) if db_path else find_db_path()

    def read(function, *args):
        connection = api.open_readonly(db_path)
        try:
            return function(connection, *args)
        finally:
            connection.close()

    def index(request):
        return FileResponse(STATIC_DIRECTORY / "index.html")

    def competitions(request):
        return JSONResponse({"competitions": read(api.competitions),
                             "last_update": read(api.last_update)})

    def competition(request):
        comp = read(api.competition, request.path_params["comp_id"])
        if comp is None:
            return JSONResponse({"error": "Wettkampf nicht gefunden"}, status_code=404)
        return JSONResponse(comp)

    def refresh(request):
        return JSONResponse({"message": "«DB aktualisieren» folgt in Phase 3."}, status_code=501)

    app = Starlette(routes=[
        Route("/", index),
        Route("/api/competitions", competitions),
        Route("/api/competition/{comp_id:int}", competition),
        Route("/api/refresh", refresh, methods=["POST"]),
        Mount("/static", StaticFiles(directory=STATIC_DIRECTORY), name="static"),
    ], middleware=[Middleware(Revalidate)])
    return app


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
