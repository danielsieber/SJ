"""Equipment Control Reports of the FIS (<codex>EQCR.pdf in the event folders
of the PDF archive): summary, controllers, controls by nation and the
sanctions, into the table equipment_control (one row per codex). The Info
tab of a competition shows them.

    py -m sie.equipment --db C:\\SJdata\\sie.db     # all reports of the archive
"""

from __future__ import annotations

import argparse
import csv
import json
import re
import sqlite3
from pathlib import Path

import pdfplumber

from . import db, paths

HEADINGS = ("Competition Summary", "General Remarks", "Controls By Nation", "Sanctions",
            "Sanction Remarks Equipment Control:")
NATION = re.compile(r"^(?P<name>.*?)\s*\((?P<nsa>[A-Z]{3})\)\s+(?P<athletes>\d+)\s+(?P<controls>\d+)$")
SANCTION = re.compile(r"^(?P<bib>\d+)\s+(?P<name>.+?)\s+(?P<nsa>[A-Z]{3})\s+(?P<fis_code>\d{3,7})\s+(?P<violation>.*)$")
SUMMARY = {"Rounds": "rounds", "Jumps": "jumps", "Total Controls": "controls", "Disqualifications": "disqualifications"}
# A card heading: «Yellow Card - Disqualification - (Violation of Equipment Rules)».
CARD = re.compile(r"^\w+ Card\b")
# Raised when the reading changes: the reports are read again (import_reports).
PARSER_VERSION = "2"
HEADER_BOTTOM = 70     # place, cup, event, codex / date at the top of every page
COLUMN_SPLIT = 300     # summary left, controllers right


def _lines(page) -> list[dict]:
    """The words of a page as lines: text, top, bold, words."""
    words = sorted(page.extract_words(extra_attrs=["fontname"]), key=lambda w: (w["top"], w["x0"]))
    lines: list[dict] = []
    for word in words:
        if lines and abs(lines[-1]["top"] - word["top"]) < 2.5:
            lines[-1]["words"].append(word)
        else:
            lines.append({"top": word["top"], "words": [word]})
    for line in lines:
        line["words"].sort(key=lambda w: w["x0"])
        line["text"] = " ".join(w["text"] for w in line["words"])
        line["bold"] = sum("Bold" in w["fontname"] for w in line["words"]) > len(line["words"]) / 2
    return lines


def _text(words) -> str:
    return " ".join(w["text"] for w in words)


def read_report(path: Path | str) -> dict:
    """The values of an Equipment Control Report. A «Sanction Remarks
    Equipment Control:» block belongs to the sanction above it (its
    'remarks'); after it the list goes on with the next line starting with a
    bib (same card) or with a new card. Remarks before any sanction:
    'sanction_remarks'."""
    report: dict = {"controllers": [], "remarks": [], "nations": [], "sanctions": [], "sanction_remarks": []}
    section = None
    card = None
    pending: list[str] = []

    def flush() -> None:   # lines after a sanction without a card following: its violation
        if pending and report["sanctions"]:
            report["sanctions"][-1]["violation"] += " " + " ".join(pending)
        pending.clear()

    with pdfplumber.open(path) as pdf:
        for number, page in enumerate(pdf.pages):
            for line in _lines(page):
                text = line["text"]
                if line["top"] < HEADER_BOTTOM:
                    if number == 0:   # right block: place, cup, event, codex / date
                        right = _text(w for w in line["words"] if w["x0"] > COLUMN_SPLIT)
                        if right:
                            report.setdefault("header", []).append(right)
                    continue
                if text.startswith("Generated at"):
                    continue
                if text in HEADINGS:
                    flush()
                    section = text
                    continue
                if section == "Sanction Remarks Equipment Control:":
                    # The list goes on: a sanction of the same card or a new card.
                    if SANCTION.match(text) or CARD.match(text) or text.startswith("Bib Athlete Name"):
                        section = "Sanctions"
                    elif report["sanctions"]:
                        report["sanctions"][-1].setdefault("remarks", []).append(text)
                        continue
                    else:
                        report["sanction_remarks"].append(text)
                        continue
                if section == "Competition Summary":
                    left = _text(w for w in line["words"] if w["x0"] < COLUMN_SPLIT)
                    right = _text(w for w in line["words"] if w["x0"] >= COLUMN_SPLIT)
                    if right and right != "Equipment Controllers":
                        report["controllers"].append(right)
                    found = re.match(r"^Competitors / Nations\s+(\d+)\s*/\s*(\d+)$", left)
                    if found:
                        report["competitors"], report["nation_count"] = int(found[1]), int(found[2])
                    found = re.match(r"^(.+?)\s+(\d+)$", left)
                    if found and found[1] in SUMMARY:
                        report[SUMMARY[found[1]]] = int(found[2])
                elif section == "General Remarks":
                    report["remarks"].append(text)
                elif section == "Controls By Nation":
                    found = NATION.match(text)
                    if found:
                        report["nations"].append([found["nsa"], int(found["athletes"]), int(found["controls"])])
                elif section == "Sanctions":
                    # Lines before «Bib Athlete Name …»: the card (may take lines);
                    # other lines after a sanction: its violation goes on.
                    found = SANCTION.match(text)
                    if text.startswith("No sanctions recorded"):
                        continue
                    if text.startswith("Bib Athlete Name"):
                        card = " ".join(pending)
                        pending.clear()
                    elif found:
                        flush()
                        report["sanctions"].append({"card": card, "bib": int(found["bib"]), "name": found["name"],
                                                    "nsa": found["nsa"], "fis_code": int(found["fis_code"]),
                                                    "violation": found["violation"]})
                    else:
                        pending.append(text)
                    continue
    flush()
    header = report.pop("header", [])
    report["place"], report["cup"], report["event"] = (header + ["", "", ""])[:3]
    found = re.search(r"(\d{4})\s*/\s*(\d{2})\.(\d{2})\.(\d{4})", " ".join(header))
    report["date"] = f"{found[4]}-{found[3]}-{found[2]}" if found else None
    return report


COLUMNS = ("codex", "folder", "file", "url", "size", "place", "cup", "event", "date", "rounds", "competitors",
           "nation_count", "jumps", "controls", "disqualifications", "controllers", "remarks", "nations",
           "sanctions", "sanction_remarks")
JSON_COLUMNS = ("controllers", "remarks", "nations", "sanctions", "sanction_remarks")


def fis_links(folder: Path) -> dict[str, str]:
    links = folder / "pdf_links.csv"
    if not links.is_file():
        return {}
    with links.open(encoding="utf-8-sig", newline="") as handle:
        return {row["pdf"]: row["url"] for row in csv.DictReader(handle) if row.get("pdf") and row.get("url")}


def import_reports(connection: sqlite3.Connection, archive: Path, log=print) -> int:
    """Read the reports of the archive that are new or changed (file size);
    all of them again when the reading has changed (PARSER_VERSION)."""
    known = dict(connection.execute("SELECT codex || '|' || folder, size FROM equipment_control").fetchall())
    if db.get_meta(connection, "eqcr_parser") != PARSER_VERSION:
        known = {}
    count = 0
    for path in sorted(Path(archive).glob("*/*EQCR.pdf")):
        codex = path.name[:-len("EQCR.pdf")]
        folder = path.parent.name
        size = path.stat().st_size
        if known.get(f"{codex}|{folder}") == size:
            continue
        try:
            report = read_report(path)
        except Exception as error:   # a broken PDF must not stop the import
            log(f"  {folder}/{path.name}: {error}")
            continue
        report.update(codex=codex, folder=folder, file=path.name, url=fis_links(path.parent).get(path.name),
                      size=size)
        values = [json.dumps(report.get(c), ensure_ascii=False) if c in JSON_COLUMNS else report.get(c)
                  for c in COLUMNS]
        with connection:
            connection.execute(f"INSERT OR REPLACE INTO equipment_control({', '.join(COLUMNS)}) "
                               f"VALUES ({', '.join('?' * len(COLUMNS))})", values)
        count += 1
    with connection:
        db.set_meta(connection, "eqcr_parser", PARSER_VERSION)
    return count


def main() -> int:
    parser = argparse.ArgumentParser(description="Equipment Control Reports of the PDF archive into the database")
    parser.add_argument("--db", type=Path, help=f"database (default: {paths.find_db_path()})")
    parser.add_argument("--archive", type=Path, help=f"PDF archive (default: {paths.pdf_archive_directory()})")
    args = parser.parse_args()
    connection = db.connect(args.db or paths.find_db_path())
    try:
        count = import_reports(connection, args.archive or paths.pdf_archive_directory())
        total = connection.execute("SELECT COUNT(*) FROM equipment_control").fetchone()[0]
        print(f"Equipment control: {count} reports read, {total} in the database")
    finally:
        connection.close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
