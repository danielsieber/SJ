"""Archive of the FIS documents for ski jumping (rules, quota lists, calendars, hill norms): every edition is kept.
The FIS replaces the file behind the same address, the edition before is then gone.

    py -m sie.documents              # fetch what changed at the FIS (step «FIS documents» of the update)
    py -m sie.documents --wayback    # once: older editions from web.archive.org
    py -m sie.documents --swiss-past # once: Swiss-Ski, the seasons before (group «SwissSki»: sie.swiss_documents)

Folder: «fis-documents» beside the PDF archive (or SIE_DOCUMENTS): <group>/<title>/<date> <name at the FIS>.pdf and
index.json (per document its versions, the newest first). Not in the database: «Get server DB» does not touch it.
LINKS is also the list of the page Lists > FIS links. The FIS page with all documents refuses programs (HTTP 403):
check by hand every season whether there are new documents or addresses, and add them here.
"""

from __future__ import annotations

import argparse
import gzip
import hashlib
import io
import json
import os
import re
import ssl
import time
import urllib.error
import urllib.request
from datetime import date, datetime
from email.utils import parsedate_to_datetime
from pathlib import Path

from . import paths, swiss_documents

ENV_VARIABLE = "SIE_DOCUMENTS"
HEADERS = {"User-Agent": "Mozilla/5.0 (SIE ski jumping statistics)"}
ASSET = "https://assets.fis-ski.com/f/252177/"
PAUSE = 0.5   # seconds between two documents
LARGEST = 60 * 1024 * 1024
# as listed on https://www.fis-ski.com/ski-jumping/documents on 2026-12-22; the name in an address is often an older season
LINKS = [
    ("Pages and data", [
        ("All ski jumping documents", "https://www.fis-ski.com/ski-jumping/documents"),
        ("Calendar and results", "https://www.fis-ski.com/DB/ski-jumping/calendar-results.html?sectorcode=JP"),
        ("Homologated hills", "https://www.fis-ski.com/DB/ski-jumping/homologations.html"),
        ("Sanctions list (yellow and red cards, xlsx)", "https://www.fis-ski.com/DB/v2/download/sanctions/jp")]),
    ("Rules", [
        ("International Competition Rules (ICR)", "x/c67426c343/icr-ski-jumping-2024_e_clean.pdf"),
        ("World Cup rules men", "x/2d9d6fc3b4/wcrglj-men-2024-e_markedup.pdf"),
        ("World Cup rules women", "x/4faa6fd6e0/wcrglj-women-2024-e_clean.pdf"),
        ("Continental Cup rules men", "x/898b0ee5d6/cocj-men-2024-e_clean.pdf"),
        ("InterContinental Cup rules women", "x/24508acdb0/i-cocj-women-2023-e_clean.pdf"),
        ("FIS Cup rules", "x/b3e6828cf5/fis-cupj-men-2024_clean.pdf")]),
    ("Equipment and sanctions", [
        ("Specifications for competition equipment", "x/378627bb31/merged-specifications-for-cc_jp_nc_competiton-equipment_2025_26-marked-up.pdf"),
        ("Sanction system for equipment violations", "x/4ab39d5e95/sanction-system-for-equipment-violation-in-ski-jumping-and-nordic-combined75_final_post-jp-com.pdf"),
        ("Annex 1: sanction and status guide", "x/71447267ab/annex-1.pdf"),
        ("Annex 2: jury decisions ski jumping", "x/3778b0fe98/annex-2-sj.pdf"),
        ("Yellow and red cards: start list procedures", "x/952c98a2c3/rules-for-dsq-or-nps.pdf"),
        ("Fabric registration list", "x/ea3b16f5c8/fis_fabric-registration-list.pdf"),
        ("Equipment control requirements", "x/f26b8720b0/fis-equipment-control-room-requirements.pdf")]),
    ("Quotas", [
        ("World Cup quota men", "x/fda54ccac9/jp-wc-quota-2027-3-men-standalone.pdf"),
        ("World Cup quota women", "x/ef88b362f1/jp-wc-quota-2027-3-2women-standalone.pdf"),
        ("World Cup quota women, joint events", "x/a1e12100eb/jp-wc-quota-2027-3-2women-common.pdf"),
        ("Continental Cup quota", "x/cebebb2513/jp-coc-quota-2025-3.pdf"),
        ("National group and quota start list regulations", "x/0246f35299/national_group_start_list_regulations.pdf")]),
    ("Calendars", [
        ("World Cup men", "x/0b3f0bf049/01-wc_calendar_jp25-26_men.pdf"),
        ("World Cup women", "x/f590af8aee/01-wc_calendar_jp25-26_women.pdf"),
        ("Summer Grand Prix", "x/d04d47a970/gp_calendar_jp-25.pdf"),
        ("COC, ICOC and FIS Cup", "x/c6abf530c9/i-coc_coc-fc_jp_calendar_2024-25_winter_finale.pdf")]),
    ("Officials", [
        ("Nominations TD, TD assistants and judges", "x/0b289e9e3d/copy-of-nominations-2024-2025-30-9-2024.pdf"),
        ("Guidelines for technical delegates", "x/426c405db0/guidelines-for-jp-tds_2026.pdf"),
        ("Guidelines for judges", "1a0a773d6e/guidelines-for-jumping-judges_2020.pdf"),
        ("Judging style guidelines", "x/727b866905/judgingguidelines-2024-09-26.pdf"),
        ("Video distance measurement", "753c59dd70/guidelines-vdm_eng_deu.pdf")]),
    ("Hills", [
        ("Construction norm for jumping hills", "5ba64e29f2/construction-norm-2018-2.pdf"),
        ("Bau-Normen für Sprungschanzen (German)", "842346e3d4/bau-norm-2018-2.pdf"),
        ("Plastic covered jumping hills", "c0c6541e55/instructions-for-the-construction-of-plastic-covered-jumping-hills-edition-2022_english.pdf"),
        ("Guideline wind protection", "x/97b1d75ae8/guideline-wind-protection.pdf"),
        ("Infrastructure matrix", "78538bc303/matrix-for-infrastructure-jumping-hills.pdf")]),
]


def directory(archive: Path | None = None) -> Path:
    """The folder of the documents: SIE_DOCUMENTS, else beside the PDF archive."""
    configured = os.environ.get(ENV_VARIABLE, "").strip()
    if configured:
        return Path(configured).expanduser()
    return Path(archive or paths.pdf_archive_directory()).parent / "fis-documents"


def documents() -> list[dict]:
    """The PDFs of LINKS (the pages are only links)."""
    return [{"group": group, "title": title, "key": f"{group}/{title}", "url": url if url.startswith("https:") else ASSET + url}
            for group, links in LINKS for title, url in links if url.endswith(".pdf")]


def load(folder: Path) -> dict:
    try:
        return json.loads((folder / "index.json").read_text(encoding="utf-8"))
    except FileNotFoundError:
        return {"documents": {}}


def store(folder: Path, index: dict) -> None:
    folder.mkdir(parents=True, exist_ok=True)
    partial = folder / "index.json.part"
    partial.write_text(json.dumps(index, ensure_ascii=False, indent=1), encoding="utf-8")
    partial.replace(folder / "index.json")


def safe(name: str) -> str:
    """A name for Windows and Linux: no characters a path cannot have."""
    return re.sub(r"\s+", " ", re.sub(r'[<>:"/\\|?*\x00-\x1f]', " ", name)).strip(" .")


def describe(data: bytes) -> str:
    """The first lines of the document («… · EDITION 2026/27»): the name of the file does not tell the edition."""
    import logging
    import pdfplumber
    logging.getLogger("pdfminer").setLevel(logging.ERROR)   # fonts of the FIS PDFs: many warnings
    try:
        with pdfplumber.open(io.BytesIO(data)) as document:
            text = document.pages[0].extract_text() or ""
    except Exception:   # a broken or empty PDF is archived all the same
        return ""
    lines = [re.sub(r"\s+", " ", line).strip() for line in text.split("\n")]
    lines = [line for line in lines if len(line) > 3][:4]
    return " · ".join(lines)[:180]


def add(folder: Path, index: dict, document: dict, data: bytes, day: str, source: str, etag: str | None = None,
        about: str | None = None, name: str | None = None) -> bool:
    """Archives a version; False: this very file is there already. about, name: of a page written by us (no PDF)."""
    if name is None and not data.startswith(b"%PDF"):
        raise ValueError("not a PDF")
    entry = index["documents"].setdefault(document["key"], {"versions": []})
    entry.update(group=document["group"], title=document["title"], url=document["url"])
    digest = hashlib.sha256(data).hexdigest()
    known = next((v for v in entry["versions"] if v["sha256"] == digest), None)
    if known:
        if etag:
            known["etag"] = etag
            known["date"] = day   # the date of the FIS, better than that of a copy elsewhere
            entry["versions"].sort(key=lambda v: v["date"], reverse=True)
        return False
    place = Path(safe(document["group"])) / safe(document["title"])
    name = safe(f"{day} {name or document['url'].rsplit('/', 1)[-1]}")
    if (folder / place / name).exists():
        name = f"{Path(name).stem} {digest[:8]}{Path(name).suffix}"
    (folder / place).mkdir(parents=True, exist_ok=True)
    (folder / place / name).write_bytes(data)
    version = {"file": (place / name).as_posix(), "date": day, "sha256": digest, "size": len(data), "about": describe(data) if about is None else about,
               "source": source, "saved": date.today().isoformat()}
    if etag:
        version["etag"] = etag
    entry["versions"] = sorted([version, *entry["versions"]], key=lambda v: v["date"], reverse=True)
    return True


def request(url: str, method: str = "GET") -> tuple[bytes, dict]:
    """The content and the headers (names in lower case)."""
    context = ssl.create_default_context()
    if url.startswith("https://web.archive.org/"):
        # Python 3.13 also refuses old root certificates for their form (that of web.archive.org); issuer and host name stay checked
        context.verify_flags &= ~ssl.VERIFY_X509_STRICT
    with urllib.request.urlopen(urllib.request.Request(url, headers=HEADERS, method=method), timeout=60, context=context) as response:
        data = response.read(LARGEST + 1)
        if len(data) > LARGEST:
            raise ValueError("larger than 60 MB")
        return data, {k.lower(): v for k, v in response.headers.items()}


def day_of(value: str | None) -> str | None:
    """'Mon, 21 Dec 2026 09:58:24 GMT' -> '2026-12-21'."""
    try:
        return parsedate_to_datetime(value).date().isoformat() if value else None
    except (TypeError, ValueError):
        return None


def update(folder: Path, log=print, get=request, pause: float = PAUSE) -> dict:
    """Asks the FIS for each document whether it changed (HEAD, ETag) and archives the new versions."""
    index = load(folder)
    new, failed = [], []
    for document in documents():
        try:
            etag = get(document["url"], "HEAD")[1].get("etag")
            versions = index["documents"].get(document["key"], {}).get("versions", [])
            if etag and any(v.get("etag") == etag for v in versions):
                continue
            data, headers = get(document["url"])
            day = day_of(headers.get("last-modified")) or date.today().isoformat()
            if add(folder, index, document, data, day, "FIS", headers.get("etag") or etag):
                new.append(document["key"])
                log(f"FIS documents: new version: {document['title']} ({day})")
            store(folder, index)
        except (urllib.error.URLError, OSError, ValueError) as error:
            failed.append(document["key"])
            log(f"FIS documents: not read: {document['title']} ({error})")
        finally:
            time.sleep(pause)
    swiss = swiss_documents.update(folder, index, log, get, pause) if get is request else {"new": [], "failed": []}
    new, failed = new + swiss["new"], failed + swiss["failed"]
    index["checked"] = datetime.now().replace(microsecond=0).isoformat()
    store(folder, index)
    log(f"FIS documents: {len(documents())} checked, {len(new)} new versions, {len(failed)} not read")
    return {"new": new, "failed": failed}


def refused(error: Exception) -> bool:
    """The Internet Archive asks for a break (HTTP 429, or no connection at all for a while)."""
    return getattr(error, "code", None) == 429 or isinstance(getattr(error, "reason", None), ConnectionRefusedError)


def wayback(folder: Path, log=print, get=request, pause: float = 8.0) -> int:
    """Older editions from web.archive.org: the copies of the same address with another content. Can be repeated: the
    copies seen are noted in the index. Slowly (one request per pause); refused: stop, go on another time."""
    index = load(folder)
    count = 0
    for document in documents():
        seen = index.setdefault("wayback", {}).setdefault(document["url"], [])
        try:
            listed = get("https://web.archive.org/cdx/search/cdx?url=" + document["url"].removeprefix("https://") +
                         "&fl=timestamp&filter=statuscode:200&collapse=digest")[0].decode().split()
        except (urllib.error.URLError, OSError, ValueError) as error:
            log(f"{document['title']}: list not read ({error})")
            if refused(error):
                log(f"The Internet Archive refuses: stopped, again in some hours. {count} older editions")
                return count
            time.sleep(pause)
            continue
        for stamp in (s for s in listed if s not in seen):
            time.sleep(pause)
            try:
                data, headers = get(f"https://web.archive.org/web/{stamp}id_/{document['url']}")
                if data[:2] == b"\x1f\x8b":
                    data = gzip.decompress(data)
                day = day_of(headers.get("x-archive-orig-last-modified")) or f"{stamp[:4]}-{stamp[4:6]}-{stamp[6:8]}"
                if add(folder, index, document, data, day, "web.archive.org"):
                    count += 1
                    log(f"{document['title']}: {day}")
                seen.append(stamp)
                store(folder, index)
            except (urllib.error.URLError, OSError, ValueError) as error:
                log(f"{document['title']} {stamp}: not read ({error})")
                if refused(error):
                    log(f"The Internet Archive refuses: stopped, again in some hours. {count} older editions")
                    return count
        time.sleep(pause)
    log(f"{count} older editions")
    return count


def overview(folder: Path) -> dict:
    """For the pages FIS links and Documents archive: the groups with their links and the archived versions."""
    index = load(folder)
    groups = {group: [{"title": title, "url": url if url.startswith("https:") else ASSET + url, "versions": []}
                      for title, url in links] for group, links in LINKS}
    for entry in index["documents"].values():   # also documents no longer in LINKS
        links = groups.setdefault(entry["group"], [])
        link = next((x for x in links if x["title"] == entry["title"]), None)
        if link is None:
            link = {"title": entry["title"], "url": None, "versions": []}
            links.append(link)
        link["versions"] = [{"id": v["sha256"][:16], **{k: v.get(k) for k in ("date", "about", "size", "source")}}
                            for v in entry["versions"]]
    if swiss_documents.GROUP in groups:
        order = swiss_documents.TITLES
        groups[swiss_documents.GROUP].sort(key=lambda x: order.index(x["title"]) if x["title"] in order else len(order))
    return {"checked": index.get("checked"), "groups": [{"title": g, "links": links} for g, links in groups.items()]}


def find(folder: Path, number: str) -> Path | None:
    """The file of a version (the first 16 digits of its SHA-256): only files of the index."""
    for entry in load(folder)["documents"].values():
        for version in entry["versions"]:
            if version["sha256"][:16] == number:
                path = folder / version["file"]
                return path if path.is_file() else None
    return None


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--folder", type=Path, default=None)
    parser.add_argument("--wayback", action="store_true", help="older editions from web.archive.org")
    parser.add_argument("--swiss-past", action="store_true", help="Swiss-Ski: the documents of the seasons before")
    args = parser.parse_args(argv)
    folder = args.folder or directory()
    if args.wayback:
        wayback(folder)
    elif args.swiss_past:
        swiss_documents.past(folder)
    else:
        update(folder)
    return 0   # a document not read does not stop the update (a warning of the run)


if __name__ == "__main__":
    raise SystemExit(main())
