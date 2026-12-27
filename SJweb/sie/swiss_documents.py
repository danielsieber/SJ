"""Documents archive, group «SwissSki»: the squads of Swiss-Ski (Kaderstatus), its selection guidelines and the holders of a
Swiss Olympic Card in ski jumping. Part of sie.documents (step «FIS documents» of the update).

    py -m sie.documents --swiss-past    # once per computer: the documents of the seasons before, 2017/18 on

Swiss-Ski: the PDFs linked on PAGE; each season has a new file name, the old guidelines are deleted there. The site gives no
ETag and as the last change the day of its own update: the date is the one inside the PDF.
Swiss Olympic: no document but a search; a small page is written of it (jumpers only, without the numbers of the cards).
The cards change in May: asked in June and July only, and when there is none yet. Seasons before are not to be had.
"""

from __future__ import annotations

import gzip
import html
import io
import json
import re
import time
import urllib.error
from collections import Counter
from datetime import date

GROUP = "SwissSki"
PAGE = "https://www.swiss-ski.ch/skispringen/downloads/"
FOLDER = "https://www.swiss-ski.ch/fileadmin/user_upload/www.swiss-ski.ch/sportarten/skijumping/pdf/downloads/"
SQUADS, CARDS = "SwissSki squad status", "Swiss Olympic Card (ski jumping)"
GUIDELINES = "SwissSki selection guidelines "
# the first pattern found in the name of the file; WM last: also in JWM and SFWM
KINDS = [("JWM", GUIDELINES + "JWSC"), ("SFWM", GUIDELINES + "Ski Flying World Championships"), ("EYOF|YOG", GUIDELINES + "youth games (EYOF, YOG)"),
         ("_OS_", GUIDELINES + "Olympic Winter Games"), ("Kader", GUIDELINES + "squads"), ("WM", GUIDELINES + "World Championships")]
TITLES = [SQUADS, CARDS, GUIDELINES + "squads", GUIDELINES + "World Championships", GUIDELINES + "JWSC",
          GUIDELINES + "Ski Flying World Championships", GUIDELINES + "Olympic Winter Games", GUIDELINES + "youth games (EYOF, YOG)"]
CARD_PAGE = "https://www.swissolympic.ch/athlete-hub/Leistung-und-Gesundheit/swiss-olympic-card/card-inhaber?sports=Skispringen"
CARD_URL = "https://www.swissolympic.ch/.rest/cardholder/v1/card?size=500&sortColumn=lastName&sports=Skispringen"
CARD_MONTHS = (6, 7)
LEVELS = ["Gold", "Silber", "Bronze", "Elite", "Talent National", "Talent Regional", "Talent Lokal"]
LETTERS = {"G": "Gold", "S": "Silber", "B": "Bronze", "E": "Elite", "N": "Talent National", "R": "Talent Regional", "L": "Talent Lokal"}

# the seasons before (found 2026-12-27 in the copies of PAGE at web.archive.org): day of the copy, or «live»: still at Swiss-Ski
PAST = """
20180228021155 selektionen/Selektionen_Skisprung_2017-18.pdf
20191214042533 selektionen/Selektionen_Skisprung_2019-20.pdf
live selektionen/Selektionen_selections_Skisprung_saute_a_ski_2020-21_01.pdf
live selektionen/Selektionen_Skispringen_2021-22_01.pdf
live selektionen/Selektionen_Skispringen_2022-23.pdf
live selektionen/Selektionen_Skispringen_2023-24_01.pdf
live selektionen/Selektionen_Skispringen_2024-25.pdf
live selektionen/Selektionen_Skispringen_2025-26.pdf
live Selektionskonzept_Skisprung_YOG_Lausanne_2020_181029_def.pdf
20180228021155 selektionsrichtlinien_de/Selektionsrichtlinien_Kader_2018-19_-_Skisprung_d.pdf
20190823104937 selektionsrichtlinien_de/Selektionsrichtlinien_Kader_2019-20_-_Skisprung_d.pdf
20191214042533 selektionsrichtlinien_de/Selektionsrichtlinien_Skisprung_Kader_2020-21_d.pdf
20210613163639 selektionsrichtlinien_de/Selektionsrichtlinien_Skisprung_Kader_2021-22_DE.pdf
20220524175249 selektionsrichtlinien_de/Selektionsrichtlinien_Skisprung_Kader_2022-23_DE.pdf
20230605224619 selektionsrichtlinien_de/Selektionsrichtlinien_Skisprung_Kader_2023-24_final_DE.pdf
20240520175756 selektionsrichtlinien_de/Selektionsrichtlinien_Skisprung_Kader_2024-25_DE.pdf
20241220201133 selektionsrichtlinien_de/Selektionsrichtlinien_Skisprung_Kader_2025-26_DE.pdf
20260309021713 selektionsrichtlinien_de/Selektionsrichtlinien_Skisprung_Kader_2026-27_DE.pdf
20190823104937 selektionsrichtlinien_de/Selektionsrichtlinien_WM_Seefeld_2019_-_Skisprung_d.pdf
20210613163639 selektionsrichtlinien_de/Selektionsrichtlinien_Skispringen_WM_Oberstdorf_2021_DE.pdf
20230605224619 selektionsrichtlinien_de/Selektionsrichtlinien_Skispringen_WM_2023_Planica_final_DE.pdf
20241220201133 selektionsrichtlinien_de/Selektionsrichtlinien_Skispringen_WM_2025_Trondheim_DE.pdf
20180228021155 selektionsrichtlinien_de/Selektionsrichtlinien_JWM_2018_-_Skisprung_d.pdf
20190823104937 selektionsrichtlinien_de/Selektionsrichtlinien_JWM_2019_-_Skisprung_d.pdf
20191214042533 selektionsrichtlinien_de/Selektionsrichtlinien_Skisprung_JWM_2020_d.pdf
20220524175249 selektionsrichtlinien_de/Selektionsrichtlinien_Skispringen_JWM_2022_DE.pdf
20220922084340 selektionsrichtlinien_de/Selektionsrichtlinien_Skispringen_JWM_2023_DE.pdf
20240520175756 selektionsrichtlinien_de/Selektionsrichtlinien_Skispringen_JWM_2024_Planica_DE.pdf
20241220201133 selektionsrichtlinien_de/Selektionsrichtlinien_Skispringen_JWM_2025_Lake_Placid_DE.pdf
20180228021155 selektionsrichtlinien_de/Selektionsrichtlinien_Skisprung_SFWM_2018_d.pdf
20191214042533 selektionsrichtlinien_de/Selektionsrichtlinien_Skisprung_SFWM_2020_d.pdf
20210613163639 selektionsrichtlinien_de/Selektionsrichtlinien_Skispringen_SFWM_Planica_2020_DE.pdf
20220524175249 selektionsrichtlinien_de/Selektionsrichtlinien_Skisprung_SFWM_2022_DE.pdf
20240520175756 selektionsrichtlinien_de/Selektionsrichtlinien_Skispringen_SFWM_2024_DE.pdf
20260309021713 selektionsrichtlinien_de/Selektionsrichtlinien_Skispringen_SFWM_2026_DE.pdf
20250918052728 selektionsrichtlinien_de/Selektionskonzept_Skispringen_Frauen_OS_Milano_Cortina_2026_def_241213.pdf
20250918052728 selektionsrichtlinien_de/Selektionskonzept_Skispringen_Maenner_OS_Milano_Cortina_2026_def_241213.pdf
20260309021713 selektionsrichtlinien_de/Addendum_Selektionskonzept_Skispringen_Frauen_OS_Milano_Cortina_2026_def_250625.pdf
20260309021713 selektionsrichtlinien_de/Addendum_Selektionskonzept_Skispringen_Maenner_OS_Milano_Cortina_2026_def_250625.pdf
20220524175249 selektionsrichtlinien_de/Selektionskonzept_EYOF_2022_Vuokatti_Skispringen.pdf
20220922084340 selektionsrichtlinien_de/Selektionskonzept_EYOF_2023_Skispringen.pdf
20240520175756 selektionsrichtlinien_de/Selektionskonzept_YOG_2024_Gangwon_Skispringen_def_230714.pdf
""".split()
PAST = list(zip(PAST[::2], PAST[1::2]))


def title_of(url: str) -> str | None:
    """The document an address belongs to; None: something else."""
    if "/selektionen/" in url:
        return SQUADS
    name = url.rsplit("/", 1)[-1]
    if not name.startswith(("Selektion", "Addendum_Selektion")):
        return None
    return next((title for pattern, title in KINDS if re.search(pattern, name)), None)


def linked(page: str) -> list[str]:
    """The addresses of the PDFs of Swiss-Ski on its page (only from its own folder; the French ones not)."""
    found = (html.unescape(x) for x in re.findall(r'href="([^"]+\.pdf)"', page))
    found = ("https://www.swiss-ski.ch" + x if x.startswith("/") else x for x in found)
    return list(dict.fromkeys(x for x in found if x.startswith(FOLDER) and "_fr/" not in x and title_of(x)))


def pdf_day(data: bytes) -> str | None:
    """The day the PDF was made (D:20260415…)."""
    import logging
    import pdfplumber
    logging.getLogger("pdfminer").setLevel(logging.ERROR)
    try:
        with pdfplumber.open(io.BytesIO(data)) as document:
            made = str((document.metadata or {}).get("CreationDate") or "")
        m = re.search(r"(\d{4})(\d\d)(\d\d)", made)
        return date(*map(int, m.groups())).isoformat() if m else None
    except Exception:   # a broken PDF: the day of today
        return None


def _archive(folder, index: dict, url: str, data: bytes, source: str) -> bool:
    from . import documents
    title = title_of(url)
    key = f"{GROUP}/{title}"
    new = documents.add(folder, index, {"group": GROUP, "title": title, "key": key, "url": url}, data,
                        pdf_day(data) or date.today().isoformat(), source)
    digest = documents.hashlib.sha256(data).hexdigest()
    next(v for v in index["documents"][key]["versions"] if v["sha256"] == digest)["url"] = url
    return new


def _known(index: dict, url: str) -> set:
    """The sizes of the archived versions of this address."""
    entry = index["documents"].get(f"{GROUP}/{title_of(url)}", {})
    return {v["size"] for v in entry.get("versions", []) if v.get("url") == url}


def update(folder, index: dict, log, get, pause: float, today: date | None = None) -> dict:
    """The new PDFs of Swiss-Ski and, in June and July, the cards."""
    from . import documents
    today = today or date.today()
    new, failed = [], []

    def attempt(name: str, step) -> None:
        try:
            if step():
                new.append(name)
                log(f"FIS documents: new version: {name}")
        except (urllib.error.URLError, OSError, ValueError, KeyError, TypeError) as error:
            failed.append(name)
            log(f"FIS documents: not read: {name} ({error})")
        documents.store(folder, index)
        time.sleep(pause)

    def pdf(url: str) -> bool:
        sizes = _known(index, url)
        if sizes and str(get(url, "HEAD")[1].get("content-length")) in map(str, sizes):
            return False
        return _archive(folder, index, url, get(url)[0], "Swiss-Ski")

    addresses: list = []

    def page() -> bool:
        addresses.extend(linked(get(PAGE)[0].decode("utf-8", "replace")))
        if not addresses:
            raise ValueError("no documents on the page any more")
        return False

    attempt("page of Swiss-Ski", page)
    for url in addresses:
        attempt(title_of(url), lambda: pdf(url))
    if today.month in CARD_MONTHS or f"{GROUP}/{CARDS}" not in index["documents"]:
        attempt(CARDS, lambda: add_cards(folder, index, json.loads(get(CARD_URL)[0]), today))
    return {"new": new, "failed": failed}


def past(folder, log=print, get=None, pause: float = 15.0) -> int:
    """The documents of PAST; can be repeated, what is there is not fetched again. Slowly: the Internet Archive refuses
    after a few quick requests; then stop asking it, go on another time."""
    from . import documents
    get = get or documents.request
    index = documents.load(folder)
    count, closed = 0, False
    for stamp, name in PAST:
        url = FOLDER + name
        if _known(index, url) or (closed and stamp != "live"):
            continue
        try:
            data = get(url if stamp == "live" else f"https://web.archive.org/web/{stamp}id_/{url}")[0]
            if data[:2] == b"\x1f\x8b":
                data = gzip.decompress(data)
            if _archive(folder, index, url, data, "Swiss-Ski" if stamp == "live" else "web.archive.org"):
                count += 1
                log(f"{title_of(url)}: {name}")
            documents.store(folder, index)
        except (urllib.error.URLError, OSError, ValueError) as error:
            log(f"not read: {name} ({error})")
            if stamp != "live" and documents.refused(error):
                closed = True
                log("The Internet Archive refuses: again in some hours")
        time.sleep(1 if stamp == "live" else pause)
    log(f"{count} documents of the seasons before")
    return count


def cards(data: dict) -> tuple[list[tuple], str, str]:
    """[(level, surname, first name)] of the jumpers, the highest card first, and the validity (days) most of them have.
    Trainers, technicians and officials have other cards (Tr …): left out."""
    if data["totalElements"] > len(data["content"]):
        raise ValueError("not all cards in the answer")
    rows, valid = [], Counter()
    for c in data["content"]:
        level = LETTERS.get(str(c["cardType"]).split(" - ")[0])
        if level and c["sport"] == "Skispringen":
            rows.append((LEVELS.index(level), c["lastName"].strip(), c["firstName"].strip()))
            valid[(_day(c["validFrom"]), _day(c["validUntil"]))] += 1
    if not rows:
        raise ValueError("no cards in the answer")
    begin, end = valid.most_common(1)[0][0]
    return [(LEVELS[n], surname, first) for n, surname, first in sorted(rows)], begin, end


def _day(value) -> str:
    """2026-06-01T…, 01.06.2026 or milliseconds -> 2026-06-01."""
    if isinstance(value, (int, float)):
        from datetime import datetime, timedelta, timezone
        return (datetime.fromtimestamp(value / 1000, timezone.utc) + timedelta(hours=2)).date().isoformat()   # midnight in Switzerland
    m = re.match(r"(\d\d)\.(\d\d)\.(\d{4})", str(value))
    return "-".join(reversed(m.groups())) if m else date.fromisoformat(str(value)[:10]).isoformat()


def add_cards(folder, index: dict, data: dict, today: date) -> bool:
    """A page of the cards as a version; False: nothing changed."""
    from . import documents
    rows, begin, end = cards(data)
    german = lambda day: f"{day[8:]}.{day[5:7]}.{day[:4]}"
    counts = Counter(level for level, _, _ in rows)
    about = f"Gültig {german(begin)} – {german(end)} · " + " · ".join(f"{level} {counts[level]}" for level in LEVELS if counts[level])
    e = html.escape
    body = "".join(f"<h2>{level} <small>{counts[level]}</small></h2><ul>" +
                   "".join(f"<li>{e(surname)} {e(first)}</li>" for x, surname, first in rows if x == level) + "</ul>"
                   for level in LEVELS if counts[level])
    page = ('<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'
            f"<title>Swiss Olympic Card Skispringen {begin[:4]}/{end[2:4]}</title><style>body{{font:15px/1.5 system-ui,sans-serif;margin:24px;"
            "max-width:900px;color:#222}h1{font-size:21px;margin:0}h2{font-size:16px;margin:20px 0 4px}small{color:#777;font-weight:400}"
            "ul{columns:220px;margin:0;padding-left:18px}</style></head><body>"
            f"<h1>Swiss Olympic Card · Skispringen</h1><p>{e(about)}<br><small>Quelle: <a href=\"{e(CARD_PAGE)}\">swissolympic.ch, Aktuelle "
            f"Card-Inhaber*innen</a>, ohne Trainer und Funktionäre</small></p>{body}</body></html>")
    key = f"{GROUP}/{CARDS}"
    held = index["documents"].get(key, {}).get("versions", [])
    # the first version of a season: the day the cards are valid from; a later change: today
    day = today.isoformat() if any(v["date"] >= begin for v in held) else begin
    return documents.add(folder, index, {"group": GROUP, "title": CARDS, "key": key, "url": CARD_PAGE}, page.encode("utf-8"), day,
                         "Swiss Olympic", about=about, name=f"swiss-olympic-card-skispringen-{begin[:4]}.html")
