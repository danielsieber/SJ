"""The FIS rules behind the sanctions of the Equipment Control Reports, for
the tooltips of the Info tab: the articles of part C (Ski Jumping) of the
Specifications for Competition Equipment and the standard jury decisions
(Annex 2 of the sanction system). Written to sie/static/regulations.json;
run again when the FIS publishes a new edition:

    py -m sie.regulations                      # downloads the PDFs below
    py -m sie.regulations --specs a.pdf --annex b.pdf
"""

from __future__ import annotations

import argparse
import json
import re
import tempfile
import urllib.request
from pathlib import Path

import pdfplumber

SPECS_URL = ("https://assets.fis-ski.com/f/252177/x/378627bb31/"
             "merged-specifications-for-cc_jp_nc_competiton-equipment_2025_26-marked-up.pdf")
ANNEX_URL = "https://assets.fis-ski.com/f/252177/x/3778b0fe98/annex-2-sj.pdf"
SANCTIONS_URL = ("https://assets.fis-ski.com/f/252177/x/4ab39d5e95/sanction-system-for-equipment-violation-"
                 "in-ski-jumping-and-nordic-combined75_final_post-jp-com.pdf")
OUTPUT = Path(__file__).with_name("static") / "regulations.json"
HEADING = re.compile(r"^(?P<no>\d{1,2}(?:\.\d+)*)\.?(?:\s+(?P<title>[A-Z(].*))?$")
FOOTER = re.compile(r"^Specifications for Competition Equipment Edition")
DECISION = re.compile(r"^(?P<id>\d+)\s+(?P<rule>SCE [A-Z] [\d.]+|ICR [\d.]+)\s+(?P<rest>.*)$")


def pdf_lines(path: Path) -> list[str]:
    with pdfplumber.open(path) as pdf:
        return [line.strip() for page in pdf.pages for line in (page.extract_text() or "").splitlines()]


def articles(lines: list[str]) -> dict[str, dict]:
    """{number: {title, text}} of part C (Ski Jumping), without the table of
    contents (lines with dot leaders) and the page footers."""
    starts = [i for i, line in enumerate(lines) if line.startswith("C. Ski Jumping Competition Equipment")
              and "…" not in line and "..." not in line]
    if not starts:
        return {}
    result: dict[str, dict] = {}
    current = None
    previous = "0"
    for index in range(starts[0] + 1, len(lines)):
        line = lines[index]
        if re.match(r"^[D-Z]\. [A-Z]", line):   # the next part (D. Bibs)
            break
        if FOOTER.match(line) or not line:
            continue
        found = HEADING.match(line)
        if found and _follows(previous, found["no"]):
            title = found["title"]
            if not title:   # «2.» and the title after the page break
                title = next((l for l in lines[index + 1:index + 4] if l and not FOOTER.match(l)), "")
            current = result.setdefault(found["no"], {"title": title.strip(), "text": []})
            previous = found["no"]
            continue
        if current is not None and line != current["title"]:
            current["text"].append(line)
    return {no: {"title": a["title"], "text": " ".join(a["text"]).strip()} for no, a in result.items()}


def _follows(previous: str, number: str) -> bool:
    """A heading number must go on from the one before (1.2.1 -> 1.2.1.1,
    1.2.2, 1.3 or 2): numbers in the text (249.4 cm, 2 cm) are no headings."""
    a = [int(x) for x in previous.split(".")]
    b = [int(x) for x in number.split(".")]
    if len(b) > len(a) + 1:
        return False
    for level in range(len(b)):
        if level == len(b) - 1:
            known = a[level] if level < len(a) else 0
            return 0 <= b[level] - known <= 2 or (level < len(a) and b[level] == a[level] and len(b) > len(a))
        if level >= len(a) or b[level] != a[level]:
            return False
    return False


def decisions(lines: list[str]) -> dict[str, list[str]]:
    """{rule: [offence, …]} of the standard jury decision table (Annex 2)."""
    result: dict[str, list[str]] = {}
    for line in lines:
        found = DECISION.match(line)
        if not found:
            continue
        offence = re.split(r"\s+🟨|\s+✓", found["rest"])[0].strip()
        yellow = "🟨" in found["rest"]
        result.setdefault(found["rule"], []).append(offence + (" (yellow card)" if yellow else ""))
    return result


def download(url: str, folder: Path) -> Path:
    path = folder / url.rsplit("/", 1)[-1]
    request = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (SIE web)"})
    with urllib.request.urlopen(request, timeout=60) as response:
        path.write_bytes(response.read())
    return path


def main() -> int:
    parser = argparse.ArgumentParser(description="FIS equipment rules for the tooltips (sie/static/regulations.json)")
    parser.add_argument("--specs", type=Path, help="Specifications for Competition Equipment (PDF)")
    parser.add_argument("--annex", type=Path, help="Annex 2: standard jury decisions (PDF)")
    args = parser.parse_args()
    with tempfile.TemporaryDirectory() as directory:
        specs = args.specs or download(SPECS_URL, Path(directory))
        annex = args.annex or download(ANNEX_URL, Path(directory))
        spec_lines = pdf_lines(specs)
        edition = next((re.sub(r"\s+\d+$", "", l)[len("Specifications for Competition Equipment "):]
                        for l in spec_lines if FOOTER.match(l)), "")
        data = {"edition": edition, "sources": [SPECS_URL, ANNEX_URL, SANCTIONS_URL],
                "articles": articles(spec_lines), "decisions": decisions(pdf_lines(annex))}
    OUTPUT.write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"{OUTPUT}: {len(data['articles'])} articles of part C ({edition}), "
          f"{len(data['decisions'])} rules with jury decisions")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
