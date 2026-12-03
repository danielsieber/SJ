"""Hill values of the competition PDFs (sheet Daten of the pdf2xlsx
workbooks): HS, HS 95%, K, meter value, gate factor and the wind factors
as printed in each result list (table pdf_hill; the Info tab compares them
with the FIS certificate), and the times and weather of its rounds (DG 1-3:
table pdf_round, the timeline of the Info tab). One row per PDF
(round.source_rl)."""

from __future__ import annotations

import json
import re
import sqlite3
import warnings
from datetime import date, datetime, time
from pathlib import Path

import openpyxl

SHEET = "Daten"
# Row label of the sheet Daten -> column of pdf_hill
ROWS = {"Hill Size": "hs", "HS 95%": "hs95", "K-Punkt": "k", "Meter Value": "meter_value",
        "Gate Factor": "gate_factor", "HWC": "headwind", "TWC": "tailwind"}
# Rows of a round (DG n) -> key in pdf_round.dgs
DG_ROWS = {"DG": "label", "Start Time": "start", "End Time": "end", "Wind": "wind", "Base Gate": "base_gate",
           "Length": "length", "Wheater": "weather", "Temp Air": "temp_air", "Temp Track": "temp_track",
           "Humidity": "humidity"}
DG_ROW = re.compile(r"^(?P<label>.+?) (?P<no>[1-9])$")
TEXT = ("label", "start", "end", "weather")


def _text(value) -> str | None:
    if value is None or str(value).strip() == "":
        return None
    if isinstance(value, time):
        return value.strftime("%H:%M")
    if isinstance(value, (datetime, date)):
        return value.strftime("%H:%M") if isinstance(value, datetime) and value.hour + value.minute else value.isoformat()
    return str(value).strip()


def _number(value) -> float | None:
    if isinstance(value, (int, float)) and not isinstance(value, bool):
        return float(value)
    try:
        return float(str(value).replace(",", "."))
    except (TypeError, ValueError):
        return None


def daten_values(path: Path) -> dict[str, dict[str, float | None]]:
    """{PDF id (first row): {column: value}} of the sheet Daten of a workbook."""
    with warnings.catch_warnings():
        warnings.simplefilter("ignore", UserWarning)
        book = openpyxl.load_workbook(path, read_only=True, data_only=True)
    try:
        if SHEET not in book.sheetnames:
            return {}
        rows = list(book[SHEET].iter_rows(values_only=True))
    finally:
        book.close()
    if not rows or not rows[0] or rows[0][0] != "pdf":
        return {}
    pdfs = [str(v).strip() if v else "" for v in rows[0][1:]]
    result: dict[str, dict] = {pdf: {"dgs": {}} for pdf in pdfs if pdf}
    for row in rows[1:]:
        label = str(row[0]).strip() if row and row[0] else ""
        column = ROWS.get(label)
        dg = DG_ROW.match(label) if label == "DG" or not column else None
        if label.startswith("DG ") and label[3:].isdigit():   # «DG 2»: the name of the round
            dg_key, number = "label", int(label[3:])
        elif dg and dg["label"] in DG_ROWS:
            dg_key, number = DG_ROWS[dg["label"]], int(dg["no"])
        else:
            dg_key = number = None
        for pdf, value in zip(pdfs, row[1:]):
            if not pdf:
                continue
            if column:
                result[pdf][column] = _number(value)
            elif label in ("Start Time", "Finish Time"):   # of the whole PDF
                result[pdf][label] = _text(value)
            elif label == "Datum":
                result[pdf]["date"] = value.date().isoformat() if isinstance(value, datetime) else _text(value)
            elif dg_key:
                result[pdf]["dgs"].setdefault(number, {})[dg_key] =                     _text(value) if dg_key in TEXT else _number(value)
    for pdf, values in result.items():   # the rounds with a start time, in order
        values["dgs"] = [repair_weather(dict(dg, no=no)) for no, dg in sorted(values["dgs"].items()) if dg.get("start")]
        # No rows per round (qualification of the World Cup): the times of the
        # PDF, not for the final results (RL: both rounds in one time).
        start, end = values.pop("Start Time", None), values.pop("Finish Time", None)
        if not values["dgs"] and start and end and not pdf.endswith("RL"):
            values["dgs"] = [{"no": 1, "label": None, "start": start, "end": end}]
    return result


# World Cup PDFs before the fix in SJpdf (pdf2xlsx_Daten): air, track and
# humidity as start / finish ended in the weather text and the columns after
# it took the wind: «Clear Night -11.0 / -11.0 -8.4 / -8.4 85 /».
# Without a TRACK column (Grand Prix Klingenthal): «Mostly cloudy 11.9 / 8.9 66 /»;
# a missing humidity: «Few clouds 18.3 / 18.8 - / -» (Rasnov).
WEATHER_WITH_VALUES = re.compile(r"^(?P<weather>.*?)\s+(?P<air>-?\d+(?:[.,]\d+)?)\s*/\s*-?\d+(?:[.,]\d+)?\s+"
                                 r"(?:(?P<track>-?\d+(?:[.,]\d+)?)\s*/\s*-?\d+(?:[.,]\d+)?\s+)?"
                                 r"(?P<humidity>\d+(?:[.,]\d+)?|-)\s*(?:/\s*(?:\d+(?:[.,]\d+)?|-)?)?\s*$")


def repair_weather(dg: dict) -> dict:
    found = WEATHER_WITH_VALUES.match(dg.get("weather") or "")
    if found:
        dg.update(weather=found["weather"], temp_air=_number(found["air"]), temp_track=_number(found["track"]) if found["track"] else None,
                  humidity=_number(found["humidity"]) if found["humidity"] != "-" else None)
    return dg


def import_pdf_hill(connection: sqlite3.Connection, paths: list[Path]) -> int:
    """Write the values of the workbooks into pdf_hill (replaced per PDF)."""
    columns = list(ROWS.values())
    count = 0
    with connection:
        for path in paths:
            for pdf, values in daten_values(path).items():
                connection.execute(
                    f"INSERT OR REPLACE INTO pdf_hill(source, {', '.join(columns)}) "
                    f"VALUES (?, {', '.join('?' * len(columns))})", (pdf, *(values.get(c) for c in columns)))
                connection.execute("INSERT OR REPLACE INTO pdf_round(source, date, dgs) VALUES (?, ?, ?)",
                                   (pdf, values.get("date"), json.dumps(values["dgs"], ensure_ascii=False)))
                count += 1
    return count
