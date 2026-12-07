"""FIS homologations of the jumping hills: the list of the FIS (HS, K, gate and
wind factors, h/n, alpha, beta) and the certificate PDF of each homologation
(profile e1 … zU, date of issue, valid till, inspection), saved in the table
homologation. The values of the hill list stay as they are; the page marks
where they differ from the FIS.

Sources (no login):
  list     https://www.fis-ski.com/DB/ski-jumping/homologations.html
  details  …/DB/fis_homologation/ajax/homologationfunctions/load_homologation.html?<params of a place>
  PDF      …/DB/v2/download/homologation/<certificate>/certificate

The PDFs are kept next to the database (folder homologation) and fetched once.

    py -m sie.homologation            # fetch, read, save into the DB
    py -m sie.homologation --pdf X    # print what is read from one PDF
"""

from __future__ import annotations

import argparse
import html
import re
import sqlite3
import sys
import time
import unicodedata
import urllib.parse
import urllib.request
from difflib import SequenceMatcher
from pathlib import Path

from .db import connect, now
from .paths import find_db_path

BASE = "https://www.fis-ski.com/DB"
LIST_URL = f"{BASE}/ski-jumping/homologations.html"
DETAIL_URL = f"{BASE}/fis_homologation/ajax/homologationfunctions/load_homologation.html?"
PDF_URL = f"{BASE}/v2/download/homologation/{{}}/certificate"
HEADERS = {"User-Agent": "Mozilla/5.0 (SIE ski jumping statistics)"}

# Columns of the FIS list (label on the page -> column).
LIST_COLUMNS = {
    "Hill size": "hs", "K-point": "k", "Mat": "mat_type",
    "Gate factor points": "gate_pts", "Gate factor meter": "gate_m",
    "Wind factor head points": "head_pts", "Wind factor head meter": "head_m",
    "Wind factor tail points": "tail_pts", "Wind factor tail meter": "tail_m",
    "HNK": "hn", "α": "alpha", "β": "beta", "Valid until": "valid_until",
}
# Values of the certificate: label (with its index) -> column.
PDF_VALUES = {
    "HS": "hs", "h/n": "hn", "V0": "v0", "Vo": "v0",
    "e1": "e1", "e2": "e2", "es": "es", "t": "t", "γ": "gamma", "α": "alpha", "r1": "r1",
    "h": "h", "n": "n", "s": "s", "l1": "l1", "l2": "l2", "a": "a",
    "β0": "beta0", "βο": "beta0", "βo": "beta0", "βp": "betap", "βP": "betap", "β": "beta", "βL": "betal",
    "rL": "rl", "r2L": "r2l", "r2": "r2", "P": "p", "K": "k", "L": "l",
    "b1": "b1", "bK": "bk", "bU": "bu", "d": "d", "q": "q", "zU": "zu", "Zu": "zu", "ZU": "zu",
}
UNITS = ("m", "°", "m/s")


def with_equals(tokens: list[str]) -> list[str]:
    """«e 104,30 m», «e s 23,50 m»: the «=» is missing in some certificates,
    put in where a label is followed by a number and its unit."""
    result: list[str] = []
    for i, token in enumerate(tokens):
        result.append(token)
        label = token if token in PDF_VALUES or token == "e" else None
        if label and i + 2 < len(tokens) and number(tokens[i + 1]) is not None and tokens[i + 2] in UNITS \
                and (i == 0 or tokens[i - 1] != "="):
            result.append("=")
    return result
PROFILE = ("e1", "e2", "es", "t", "gamma", "alpha", "r1", "h", "n", "s", "l1", "l2", "a",
           "beta0", "betap", "beta", "betal", "rl", "r2l", "r2", "p", "k", "l", "hs",
           "b1", "bk", "bu", "d", "q", "zu", "v0", "hn")


def fetch(url: str, retries: int = 3) -> bytes:
    for attempt in range(retries):
        try:
            request = urllib.request.Request(url, headers=HEADERS)
            with urllib.request.urlopen(request, timeout=60) as response:
                return response.read()
        except OSError:
            if attempt == retries - 1:
                raise
            time.sleep(2 * (attempt + 1))
    raise RuntimeError("unreachable")


# ---------- the FIS list ----------
def places(page: str) -> list[dict]:
    """The places of the list page: label 'Kandersteg SUI 4', nation, the
    query of its details."""
    result = []
    parts = re.split(r"fct_load_homologations\('DET',\s*'", page)[1:]
    for part in parts:
        params = html.unescape(part.split("'", 1)[0])
        nation = re.search(r'flag-([A-Z]{3})\b', part)
        place = re.search(r"(?:^|&)place=([^&]*)", params)
        if not place:
            continue
        result.append({"place": urllib.parse.unquote_plus(place.group(1)),
                       "nation": nation.group(1) if nation else None, "params": params})
    return result


def number(text: str | None) -> float | None:
    text = (text or "").strip().replace(",", ".")
    try:
        return float(text)
    except ValueError:
        return None


def detail_rows(page: str, place: dict) -> list[dict]:
    """The homologations of one place (one row each)."""
    rows = []
    for chunk in re.split(r'<div class="table-row', page)[1:]:
        cells = re.findall(r'hidden-sm-down[^"]*">\s*(?:<div class="clip">)?([^<]*)', chunk)
        if len(cells) < 3 or not cells[0].strip():
            continue
        row = {"hom_no": html.unescape(cells[0].strip()), "slope": cells[1].strip() or None,
               "name": html.unescape(cells[2].strip()) or None, "place": place["place"],
               "nation": place["nation"]}
        for label, value in re.findall(
                r'hidden-md-up">\s*([^<]+?)\s*</div>\s*<div[^>]*>\s*([^<]*?)\s*</div>', chunk):
            column = LIST_COLUMNS.get(html.unescape(label).strip())
            if column:
                value = html.unescape(value).strip() or None
                row[column] = value if column in ("mat_type", "valid_until") else number(value)
        certificate = re.search(r"CertificatePdf\((\d+)\)", chunk)
        row["certificate"] = int(certificate.group(1)) if certificate else None
        row["mat"] = 1 if row["hom_no"].upper().endswith("-M") else 0
        rows.append(row)
    return rows


# ---------- the certificate ----------
def read_certificate(path: Path) -> dict:
    """The values of a certificate PDF. Indices (e₁, β₀, r₂L) are smaller
    letters slightly below their label: joined to it by their position."""
    import pdfplumber

    with pdfplumber.open(path) as pdf:
        page = pdf.pages[0]
        page_width = page.width
        words = page.extract_words(extra_attrs=["size"], keep_blank_chars=False, use_text_flow=False)
        text = page.extract_text() or ""
    if not words:
        return {}
    body = sorted(w["size"] for w in words)[len(words) // 2]   # the usual size
    small = [w for w in words if w["size"] < body * 0.8]
    large = [w for w in words if w["size"] >= body * 0.8]
    for index in small:   # to the word that ends where it starts, a little higher
        owner = min((w for w in large if abs(w["x1"] - index["x0"]) < 2.5 and 0 <= index["top"] - w["top"] < body),
                    key=lambda w: abs(w["x1"] - index["x0"]), default=None)
        if owner:
            owner["text"] += index["text"]
    # Lines of the large words; on each line «label = value».
    lines: list[list[dict]] = []
    for word in sorted(large, key=lambda w: (round(w["top"]), w["x0"])):
        if lines and abs(lines[-1][0]["top"] - word["top"]) < body * 0.5:
            lines[-1].append(word)
        else:
            lines.append([word])
    values: dict = {}
    # A typed certificate has its «=»; one missing is put in. Not in an OCR
    # layer without them (its labels are unreliable: the values by position).
    typed = sum(w["text"] == "=" for w in large) >= 15
    for line in lines:
        tokens = [w["text"] for w in sorted(line, key=lambda w: w["x0"])]
        if typed:
            tokens = with_equals(tokens)
        for i in range(1, len(tokens) - 1):
            if tokens[i] != "=":
                continue
            label = tokens[i - 1]
            if label in ("s", "e") and i >= 2 and tokens[i - 2] == "e":
                label = "e" + label   # «e s» in some PDFs
            column = PDF_VALUES.get(label)
            value = number(tokens[i + 1])
            if label == "e" and value is not None:
                # «e =» without its index (lost in the OCR): the first is e1,
                # then es (the gate section, below 40 m) or e2
                column = "e1" if "e1" not in values else "es" if value < 40 else "e2"
            if column == "es" and value is not None and value >= 40 and "e2" not in values:
                column = "e2"   # «e_s = 82,10» in the place of e2 (Oberhof 2024): the gate section is shorter
            if column and value is not None and column not in values:
                values[column] = value
    if len(values) < 20:   # older form with an OCR layer without the labels
        match = re.search(r"\bHS\s*(\d{2,3})\s*m\b", text)
        grid = grid_values(large, page_width, float(match.group(1)) if match else None)
        # the positions must agree with the values read at their labels (a
        # form with a row less in a column: the grid shifted, not used)
        if not any(abs(value - values[column]) > 0.01 for column, value in grid.items() if column in values):
            for column, value in grid.items():
                values.setdefault(column, value)
    if 50 <= values.get("s", 0) < 55:
        values["s"] = round(values["s"] - 50, 2)   # «s 2,38» read as «52,38» (OCR)
    match = re.search(r"\b(?:V0|Vo)\s*=?\s*(\d+[,.]\d+)\s*m/s", text)
    if match and "v0" not in values:
        values["v0"] = number(match.group(1))
    match = re.search(r"h/n\s*=?\s*(\d+[,.]\d+)", text)
    if match and "hn" not in values:
        values["hn"] = number(match.group(1))
    # Head: number, dates, place, name, remarks.
    head = {}
    match = re.search(r"No\.?\s*([0-9]+\s*/\s*[A-Z]{3}(?:\s*-\s*M)?)", text)
    if match:
        head["cert_no"] = re.sub(r"\s+", "", match.group(1))
    dates = re.findall(r"\b(\d{1,2})\.(\d{1,2})\.(\d{4})\b", text)
    issue = re.search(r"Date\s*of\s*issue\s*(\d{1,2}\.\d{1,2}\.\d{4})", text)   # also «Dateofissue»
    till = re.search(r"Valid\s*till\s*(\d{1,2}\.\d{1,2}\.\d{4})", text)
    iso = lambda d: "-".join([d.split(".")[2], d.split(".")[1].zfill(2), d.split(".")[0].zfill(2)])   # noqa: E731
    if issue:
        head["issued"] = iso(issue.group(1))
    if till:
        head["valid_till"] = iso(till.group(1))
    if not issue and not till and len(dates) >= 2:
        head["issued"], head["valid_till"] = (f"{y}-{m.zfill(2)}-{d.zfill(2)}" for d, m, y in dates[:2])
    match = re.search(r"Place:\s*(.+?)\s+Name:\s*(.+)", text)
    if match:
        head["cert_place"], head["cert_name"] = match.group(1).strip(), match.group(2).strip()
    # «57 gates ö = 55-59cm», «30 gates è 70c; á 39/57cm»: up to the spacing
    # (the OCR line goes on with other values); else the rest of the line
    match = (re.search(r"(\d+)\s+gates?\b[^\n]*?\dc(?:m)?\b(?:[;,]?\s*\S+\s*\d+\s*/\s*\d+\s*cm)?", text)
             or re.search(r"(\d+)\s+gates?\b[^\n]*", text))
    if match:
        head["gates"] = int(match.group(1))
        head["gate_text"] = re.sub(r"\s+[a-zA-Z]\s*=.*$", "", match.group(0)).strip()
    match = re.search(r"inspection (?:was )?made by ([^\n(]+?)\s*\(([^)]*)\)", text, re.I)
    if match:
        head["inspector"], head["inspection"] = match.group(1).strip(), match.group(2).strip()
    remarks = re.search(r"Remarks\s*/\s*Bemerkungen\s*(.+?)(?:JUMPING HILL APPROVED|$)", text, re.S)
    if remarks:
        head["remarks"] = remarks.group(1).strip()
    return {**values, **head}


# Older forms: three columns of nine or ten values, the labels not (or not
# readably) in the text layer (OCR of a scan): the values by their position.
# The forms differ; per column the layout whose values are plausible wins
# (None: a value not kept, l = l1 + l2 or b2). Nine rows: HS first (Ruka
# 2022) or e1 first (Einsiedeln 2021); ten rows: with e2, the middle column
# with l (Lake Placid 2022), V0 (Mühlleithen 2023) or β0 (Whistler 2023).
LAYOUTS = {
    9: ((("hs", "e1", "es", "t", "gamma", "alpha", "r1", "h", "n"),
         ("e1", "es", "t", "gamma", "alpha", "r1", "h", "n", "s")),
        (("s", "l1", "l2", "a", "betap", "beta", "betal", "rl", "r2"),
         ("l1", "l2", "a", "betap", "beta", "betal", "rl", "r2l", "r2")),
        (("zu", "p", "k", "l", "b1", "bk", "bu", "d", "q"),)),
    10: ((("e1", "e2", "es", "t", "gamma", "alpha", "r1", "h", "n", "s"),),
         ((None, "l1", "l2", "a", "betap", "beta", "betal", "rl", "r2l", "r2"),
          ("v0", "l1", "l2", "a", "betap", "beta", "betal", "rl", "r2l", "r2"),
          ("l1", "l2", "a", "beta0", "betap", "beta", "betal", "rl", "r2l", "r2")),
         (("zu", "p", "k", "l", "b1", None, "bk", "bu", "d", "q"),
          ("p", "k", "l", "b1", None, "bk", "bu", "d", "q", "zu"),
          ("v0", "p", "k", "l", "b1", "bk", "bu", "d", "q", "zu"))),
}
# OCR misreadings that are certain; any other letter: no value.
OCR_DIGITS = str.maketrans({"O": "0", "o": "0", "C": "0", "D": "0", "s": "5", "S": "5", "I": "1", "l": "1",
                            "ü": "1", "i": "1"})
CELL_LABEL = re.compile(r"^(?:Z[0OU]|z[uU]|P|K|L|b[l1IKkUu]|d|q)\s+")
GATES = re.compile(r"\d+\s*gates?\b.*?cm", re.I)


def ocr_text(text: str) -> str:
    """The cell cleaned as far as the corrections are certain."""
    text = GATES.sub("", CELL_LABEL.sub("", text.strip()))
    # a label read as other letters before the value («rL : 269,50», «Il % 14,70m»,
    # «(IL a 31 ,60», «s 3,08»): up to a «=», «:», «%» before the first digit,
    # else the words with a letter that stand before a number
    text = re.sub(r"^[^\d]*[=:%]", "", text).strip()
    text = re.sub(r"^(?:[^\d\s]\S*\s+)+(?=\d)", "", text)
    text = re.sub(r"^\d{2}\s+(?=\d{1,3}\s*[,.])", "", text)   # «12 5,70»: l2 read as 12 (not «1 0,5C»)
    # cut at the unit: «80,00 m sloping up», «24,OC 1m», «1 0,5C ) o»
    text = re.split(r"\s+(?:\d?m|°|\"|'|o)(?:\s|$)", text.strip() + " ")[0]
    text = re.sub(r"(m|°|\"|'|o)$", "", text.strip())
    return text.replace(" ", "").replace("C)", "0").translate(OCR_DIGITS)


def ocr_number(text: str) -> float | None:
    """The value of a cell: «22,Oo m» -> 22.0, «24,s0» -> 24.5, «1 0,5C ) o»
    -> 10.5; None for what is still no number («14;,00», «gs,oo», «2110»)."""
    text = ocr_text(text)
    return number(text) if re.fullmatch(r"\d{1,3}[,.]\d{1,2}", text) else None


def ocr_candidates(text: str) -> list[float]:
    """A cell with exactly one unreadable character («14;,00»): the values
    with a digit in its place (checked by the caller against a rule)."""
    text = ocr_text(text)
    odd = [i for i, ch in enumerate(text) if not (ch.isdigit() or ch in ",.")]
    if len(odd) != 1:
        return []
    found = []
    for digit in "0123456789":
        candidate = text[:odd[0]] + digit + text[odd[0] + 1:]
        if re.fullmatch(r"\d{1,3}[,.]\d{1,2}", candidate):
            found.append(number(candidate))
    return found


def grid_values(words: list[dict], width: float, hs: float | None = None) -> dict:
    """The values of an older form: the lines with a value in each of the
    three columns (left, middle, right third of the page), nine of them."""
    lines: list[list[dict]] = []
    for word in sorted(words, key=lambda w: (w["top"], w["x0"])):
        if lines and abs(lines[-1][0]["top"] - word["top"]) < 6:
            lines[-1].append(word)
        else:
            lines.append([word])
    rows, raw = [], []
    for line in lines:
        cells = ["", "", ""]
        for word in sorted(line, key=lambda w: w["x0"]):
            column = 0 if word["x0"] < width * 0.38 else 1 if word["x0"] < width * 0.68 else 2
            cells[column] += " " + word["text"]
        # a value in each column («/m»: none; one of them may be misread,
        # «14;,00»), not the head line (HS, h/n, V0) or the dates
        if re.search(r"h/n|Date|Valid", " ".join(cells)) or re.search(r"\bHS\b", " ".join(cells)):
            continue
        commas = sum(bool(re.search(r"\d\s*[,.]\s*\S|/m", GATES.sub("", c))) for c in cells)
        if commas >= 1 and all(re.search(r"\d|/m|\S\s*,\s*\S", GATES.sub("", c)) for c in cells):
            rows.append([None if "/m" in c and not re.search(r"\d", c) else ocr_number(c) for c in cells])
            raw.append(cells)
    if len(rows) not in LAYOUTS:
        return {}
    # K about HS / 1.1 for the ranges (no HS: K of the right column)
    k = hs / 1.1 if hs else next((r[2] for r, name in zip(rows, LAYOUTS[len(rows)][2][0]) if name == "k"), None)

    def score(c, names):
        points = 0.0
        for r, name in enumerate(names):
            value = rows[r][c]
            if not name or value is None:
                continue
            if name == "v0" and "m/s" not in raw[r][c]:
                points -= 2   # V0 only where its unit is
            elif k and name in RANGES:
                points += 1 if plausible(name, value, k) else -1
            if name == "hs" and hs and abs(value - hs) < 1:
                points += 0.5   # HS first, as in the head
        return points

    grid = tuple(max(options, key=lambda names: score(c, names))   # first of equal ones
                 for c, options in enumerate(LAYOUTS[len(rows)]))
    values = {name: value for c, names in enumerate(grid) for name, value in zip(names, (r[c] for r in rows))
              if name and value is not None}
    # L with one misread character («14;,00»): HS is L rounded down, so
    # HS <= L < HS + 1 decides the digit (only when exactly one fits).
    hs = values.get("hs", hs)
    if "l" not in values and hs:
        c, r = next((c, r) for c, names in enumerate(grid) for r, name in enumerate(names) if name == "l")
        fitting = [v for v in ocr_candidates(raw[r][c]) if hs <= v < hs + 1]
        if len(fitting) == 1:
            values["l"] = fitting[0]
    return values


def trusted_profile(values: dict, row: dict) -> dict:
    """The profile values of a certificate, only where they can be trusted:
    at least 12 values, K read and as in the FIS list, HS too where it is
    read (a scan with a poor OCR layer gives wrong or missing values; a
    value that could not be read stays missing)."""
    profile = {k: values[k] for k in PROFILE if k in values}
    if len(profile) < 12 or profile.get("k") is None:
        return {}
    for key in ("hs", "k"):
        if profile.get(key) is not None and row.get(key) is not None and abs(profile[key] - row[key]) > 0.6:
            return {}
    wrong = [key for key, value in profile.items() if not plausible(key, value, profile["k"])]
    if len(wrong) > 3:   # the values of an OCR layer read in the wrong places
        return {}
    for key in wrong:
        del profile[key]
    return profile if len(profile) >= 12 else {}


# Ranges of the values (angles and h/n, V0 as such, lengths relative to K),
# wide around those of the certificates: outside a value is misread (OCR).
RANGES = {
    "gamma": (25, 40), "alpha": (7, 13), "beta0": (0, 12), "betap": (29, 41), "beta": (28, 40),
    "betal": (25, 37), "hn": (0.4, 0.65), "v0": (15, 33),
    "e1": (0.55, 1.6), "e2": (0.4, 1.3), "es": (0.08, 0.45), "t": (0.035, 0.15), "s": (0.012, 0.06),
    "h": (0.3, 0.7), "n": (0.7, 1.08), "l1": (0.02, 0.3), "l2": (0.03, 0.3), "a": (0.4, 2.3),
    "p": (0.7, 1.0), "k": (0.98, 1.02), "l": (1.02, 1.25), "hs": (1.02, 1.25), "r1": (0.5, 1.5),
    "r2": (0.5, 1.6), "rl": (1.3, 5.0), "r2l": (0.9, 3.5), "b1": (1.0, 3.6), "bk": (0.14, 0.35),
    "bu": (0.14, 0.35), "d": (0.25, 1.1), "q": (0.1, 0.75), "zu": (0.6, 1.05),
}
ABSOLUTE = {"gamma", "alpha", "beta0", "betap", "beta", "betal", "hn", "v0", "b1"}


def plausible(key: str, value: float, k: float) -> bool:
    low, high = RANGES.get(key, (float("-inf"), float("inf")))
    x = value if key in ABSOLUTE else value / k
    return low <= x <= high


# ---------- the hills of SIE ----------
def _fold(text: str) -> str:
    text = unicodedata.normalize("NFKD", text or "").encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z]", "", text.lower())


def match_hill(row: dict, hills: list[str]) -> str | None:
    """The SchanzenID ('Kandersteg HS106') of a homologation: same HS, the place
    (or a part of it, or the hill's name) about the same ('Harachov' ~
    'Harrachov', 'Lugnet, Falun' ~ 'Falun', 'Bad Mitterndorf' ~ 'Kulm')."""
    if row.get("hs") is None:
        return None
    names = [row.get("place") or "", row.get("name") or ""]
    parts = {_fold(p) for n in names for p in [n, *re.split(r"[,/()-]| ", n)]}
    parts = {p for p in parts if len(p) >= 3}   # not «K» of «K 95»
    best, score = None, 0.0
    for hill_id in hills:
        match = re.match(r"(.+?)\s+HS(\d+)$", hill_id)
        if not match or int(match.group(2)) != round(row["hs"]):
            continue
        place = _fold(match.group(1))
        for part in parts:
            ratio = 1.0 if part.startswith(place) or place.startswith(part) else SequenceMatcher(None, place, part).ratio()
            if ratio > score:
                best, score = hill_id, ratio
    return best if score >= 0.75 else None


# ---------- run ----------
COLUMNS = ("certificate", "hom_no", "place", "nation", "slope", "name", "mat", "mat_type", "hill_id",
           "hs", "k", "gate_pts", "gate_m", "head_pts", "head_m", "tail_pts", "tail_m", "hn", "alpha", "beta",
           "issued", "valid_till", "gates", "gate_text", "inspector", "inspection", "remarks", "profile",
           "pdf_values", "fetched")


def update(db_path: Path, pdf_folder: Path | None = None, log=print, reread: bool = False) -> dict:
    """Fetch the list and the certificates, save them into the table
    homologation (replaced as a whole). reread: no request to the FIS, the
    rows of the table and the PDFs already loaded are read again (after an
    improvement of read_certificate). Returns counts for the summary."""
    import json

    pdf_folder = Path(pdf_folder or Path(db_path).parent / "homologation")
    pdf_folder.mkdir(parents=True, exist_ok=True)
    rows: list[dict] = []
    if reread:
        connection = connect(db_path)
        connection.row_factory = sqlite3.Row
        rows = [dict(r) for r in connection.execute("SELECT * FROM homologation")]
        connection.close()
        log(f"{len(rows)} homologations of the table, their certificates read again")
    else:
        log("FIS list of the homologations …")
        found = places(fetch(LIST_URL).decode("utf-8", "replace"))
        for place in found:
            rows += detail_rows(fetch(DETAIL_URL + place["params"]).decode("utf-8", "replace"), place)
        log(f"{len(found)} places, {len(rows)} homologations")
    connection = connect(db_path)
    try:
        hills = [h for (h,) in connection.execute("SELECT hill_id FROM hill")]
        # certificates read in by hand that the FIS list does not show
        listed = {row.get("certificate") for row in rows}
        extra = [row for row in extra_rows(connection) if row["certificate"] not in listed]
        if extra:
            log(f"{len(extra)} certificates read in by hand (not in the FIS list): "
                + ", ".join(row["hom_no"] for row in extra))
        rows = rows + extra
        new_pdfs = read = 0
        for i, row in enumerate(rows, 1):
            row["hill_id"] = match_hill(row, hills)
            values: dict = {}
            if row.get("certificate"):
                path = pdf_folder / f"{row['certificate']}.pdf"
                if not path.exists() and not reread:
                    try:
                        path.write_bytes(fetch(PDF_URL.format(row["certificate"])))
                        new_pdfs += 1
                        time.sleep(0.3)
                    except OSError as error:
                        log(f"  {row['hom_no']}: certificate {row['certificate']} not loaded ({error})")
                if path.exists():
                    try:
                        values = read_certificate(path)
                    except Exception as error:   # a broken PDF must not stop the rest
                        log(f"  {row['hom_no']}: certificate not readable ({error})")
            profile = trusted_profile(values, row)
            read += bool(profile)
            row.update({key: values.get(key) for key in ("issued", "valid_till", "inspector", "inspection", "remarks")})
            if row.get("note"):   # read in by hand: why, in the remarks
                row["remarks"] = f"{row['remarks'] or ''} {row['note']}".strip()
            if row.get("extra"):   # not in the FIS list: HS … of the certificate, then the hill
                row.update({key: values.get(key) for key in ("hs", "k", "hn", "alpha", "beta") if values.get(key) is not None})
                row["hill_id"] = match_hill(row, hills)
            row["gates"], row["gate_text"] = (values.get("gates"), values.get("gate_text")) if profile else (None, None)
            row["profile"] = json.dumps(profile) if profile else None
            row["pdf_values"] = len(profile)
            row["fetched"] = now()
            if i % 25 == 0:
                log(f"  {i} of {len(rows)} …")
        with connection:
            connection.execute("DELETE FROM homologation")
            connection.executemany(
                f"INSERT OR REPLACE INTO homologation({', '.join(COLUMNS)}) VALUES ({', '.join('?' * len(COLUMNS))})",
                [tuple(row.get(c) for c in COLUMNS) for row in rows])
        filled = apply_values(connection)
        if filled:
            log(f"{filled} values entered by hand filled into the profiles (table homologation_value)")
    finally:
        connection.close()
    unmatched = [r for r in rows if not r["hill_id"] and not r["mat"]]
    for row in unmatched:
        log(f"  not in the hill list: {row['place']} {row['name'] or ''} HS{row['hs']:g} ({row['hom_no']})")
    result = {"homologations": len(rows), "matched": sum(1 for r in rows if r["hill_id"]),
              "profiles": read, "new_pdfs": new_pdfs, "unmatched": len(unmatched)}
    log(f"{result['homologations']} homologations, {result['matched']} matched to the hill list, "
        f"{result['profiles']} certificates with the profile, {result['new_pdfs']} new PDFs")
    return result


# ---------- certificates read in by hand ----------
def extra_rows(connection: sqlite3.Connection) -> list[dict]:
    """The certificates of homologation_extra as rows of the FIS list."""
    try:
        rows = connection.execute("SELECT certificate, hom_no, place, nation, name, mat, note "
                                  "FROM homologation_extra").fetchall()
    except sqlite3.OperationalError:   # no table yet
        return []
    return [{"certificate": certificate, "hom_no": hom_no, "place": place, "nation": nation, "name": name,
             "mat": mat, "slope": None, "mat_type": None, "note": f"({note})" if note else "(read in by hand)",
             "extra": True}
            for certificate, hom_no, place, nation, name, mat, note in rows]


def add_certificate(db_path: Path, certificate: int, hom_no: str, place: str, nation: str | None = None,
                    name: str | None = None, note: str | None = None, log=print) -> dict:
    """Read in a certificate the FIS list does not show (e.g. temporary):
    kept in homologation_extra, added to the table homologation now and by
    every «Update homologations». Returns its row."""
    import json

    connection = connect(db_path)
    try:
        with connection:
            connection.execute(
                "INSERT INTO homologation_extra(certificate, hom_no, place, nation, name, mat, note, entered) "
                "VALUES (?,?,?,?,?,?,?,?) ON CONFLICT(certificate) DO UPDATE SET hom_no = excluded.hom_no, "
                "place = excluded.place, nation = excluded.nation, name = excluded.name, mat = excluded.mat, "
                "note = excluded.note", (certificate, hom_no, place, nation, name,
                                         1 if hom_no.upper().endswith("-M") else 0, note, now()))
        hills = [h for (h,) in connection.execute("SELECT hill_id FROM hill")]
        [row] = [r for r in extra_rows(connection) if r["certificate"] == certificate]
    finally:
        connection.close()
    pdf_folder = Path(db_path).parent / "homologation"
    pdf_folder.mkdir(parents=True, exist_ok=True)
    path = pdf_folder / f"{certificate}.pdf"
    if not path.exists():
        path.write_bytes(fetch(PDF_URL.format(certificate)))
    values = read_certificate(path)
    row.update({key: values.get(key) for key in ("hs", "k", "hn", "alpha", "beta")})
    row["hill_id"] = match_hill(row, hills)
    profile = trusted_profile(values, row)
    row.update({key: values.get(key) for key in ("issued", "valid_till", "inspector", "inspection", "remarks")})
    row["remarks"] = f"{row['remarks'] or ''} {row['note']}".strip()
    row["gates"], row["gate_text"] = (values.get("gates"), values.get("gate_text")) if profile else (None, None)
    row["profile"] = json.dumps(profile) if profile else None
    row["pdf_values"] = len(profile)
    row["fetched"] = now()
    connection = connect(db_path)
    try:
        with connection:
            connection.execute(
                f"INSERT OR REPLACE INTO homologation({', '.join(COLUMNS)}) VALUES ({', '.join('?' * len(COLUMNS))})",
                tuple(row.get(c) for c in COLUMNS))
        apply_values(connection)
    finally:
        connection.close()
    log(f"{hom_no} ({certificate}): {row['hill_id'] or 'no hill of the list'}, HS {row['hs']:g}, "
        f"issued {row['issued']}, valid till {row['valid_till']}, {row['pdf_values']} profile values")
    return row


# ---------- values entered by hand ----------
def apply_values(connection: sqlite3.Connection) -> int:
    """Fill the profiles with the values of homologation_value where the
    certificate gives none (the PDF wins). Returns the number of values filled."""
    import json

    values: dict[str, dict] = {}
    for hom_no, key, value in connection.execute("SELECT hom_no, key, value FROM homologation_value"):
        values.setdefault(hom_no, {})[key] = value
    filled = 0
    with connection:
        for certificate, hom_no, profile in connection.execute(
                "SELECT certificate, hom_no, profile FROM homologation").fetchall():
            extra = values.get(hom_no)
            if not extra:
                continue
            current = json.loads(profile or "{}")
            new = {key: value for key, value in extra.items() if key in PROFILE and current.get(key) is None}
            if not new:
                continue
            current.update(new)
            connection.execute("UPDATE homologation SET profile = ? WHERE certificate = ?",
                               (json.dumps(current), certificate))
            filled += len(new)
    return filled


def import_values(connection: sqlite3.Connection, path: Path, override: bool = False, log=print) -> dict:
    """Profile values of a workbook as «Homologation fehlende Werte.xlsx»
    (column A Hom. Nr., row 3 the profile keys) into homologation_value:
    only values the certificate does not give; a different value of the
    certificate is reported and kept (override: the workbook wins)."""
    import json
    from openpyxl import load_workbook

    book = load_workbook(path, read_only=True, data_only=True)
    try:
        rows = list(book.worksheets[0].iter_rows(values_only=True))
    finally:
        book.close()
    keys = list(rows[2]) if len(rows) > 2 else []
    rows = rows[3:]
    profiles: dict[str, dict] = {}
    for hom_no, profile in connection.execute("SELECT hom_no, profile FROM homologation"):
        merged = profiles.setdefault(hom_no, {})
        merged.update({k: v for k, v in json.loads(profile or "{}").items() if v is not None})
    result = {"new": 0, "same": 0, "conflicts": [], "unknown": []}
    entered = now()
    with connection:
        for row in rows:
            hom_no = str(row[0] or "").strip()
            if not hom_no:
                continue
            if hom_no not in profiles:
                result["unknown"].append(hom_no)
                continue
            for key, value in zip(keys, row):
                if key not in PROFILE or value is None or value == "":
                    continue
                try:
                    value = float(value)
                except (TypeError, ValueError):
                    log(f"  {hom_no} {key}: not a number ({value!r})")
                    continue
                have = profiles[hom_no].get(key)
                if have is not None and abs(have - value) < 1e-6:
                    result["same"] += 1
                    continue
                if have is not None and not override:
                    result["conflicts"].append((hom_no, key, have, value))
                    continue
                connection.execute(
                    "INSERT INTO homologation_value(hom_no, key, value, source, entered) VALUES (?,?,?,?,?) "
                    "ON CONFLICT(hom_no, key) DO UPDATE SET value = excluded.value, source = excluded.source, "
                    "entered = excluded.entered", (hom_no, key, value, Path(path).name, entered))
                if have is not None:   # override: the value of the certificate too
                    connection.execute(
                        "UPDATE homologation SET profile = json_set(profile, '$.' || ?, ?) WHERE hom_no = ?",
                        (key, value, hom_no))
                result["new"] += 1
    result["filled"] = apply_values(connection)
    for hom_no, key, have, value in result["conflicts"]:
        log(f"  {hom_no} {key}: certificate {have:g}, workbook {value:g} (kept: certificate)")
    log(f"{result['new']} values entered, {result['same']} already the same, {len(result['conflicts'])} different "
        f"(kept), {len(result['unknown'])} homologations unknown; {result['filled']} filled into the profiles")
    return result


def main(argv: list[str] | None = None) -> int:
    import json

    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--db", type=Path, help="the database (default: as the web server)")
    parser.add_argument("--pdf", type=Path, help="only read this certificate and print its values")
    parser.add_argument("--reread", action="store_true",
                        help="no request to the FIS: read the certificates already loaded again")
    parser.add_argument("--values", type=Path,
                        help="workbook as «Homologation fehlende Werte.xlsx»: the values entered by hand")
    parser.add_argument("--override", action="store_true", help="with --values: the workbook wins over the PDF")
    parser.add_argument("--add", type=int, metavar="CERTIFICATE",
                        help="read in a certificate the FIS list does not show (id of its PDF link), "
                             "kept over «Update homologations»; with --hom-no, --place, --nation, --note")
    parser.add_argument("--hom-no")
    parser.add_argument("--place")
    parser.add_argument("--nation")
    parser.add_argument("--name")
    parser.add_argument("--note")
    args = parser.parse_args(argv)
    if args.add:
        if not args.hom_no or not args.place:
            parser.error("--add needs --hom-no and --place")
        add_certificate(args.db or find_db_path(), args.add, args.hom_no, args.place, args.nation, args.name,
                        args.note, log=lambda line: print(line, flush=True))
        return 0
    if args.pdf:
        print(json.dumps(read_certificate(args.pdf), ensure_ascii=False, indent=1))
        return 0
    if args.values:
        connection = connect(args.db or find_db_path())
        try:
            import_values(connection, args.values, args.override, log=lambda line: print(line, flush=True))
        finally:
            connection.close()
        return 0
    update(args.db or find_db_path(), log=lambda line: print(line, flush=True), reread=args.reread)
    return 0


if __name__ == "__main__":
    sys.exit(main())
