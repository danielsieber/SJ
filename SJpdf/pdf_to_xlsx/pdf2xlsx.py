"""Create an Excel overview of data blocks in FIS result PDFs."""

from __future__ import annotations

import argparse
from collections import Counter
from copy import copy
from datetime import date, datetime, time, timedelta
import re
import sys
from pathlib import Path
from typing import Any, Sequence
import pymupdf

from openpyxl import Workbook, load_workbook
from openpyxl.styles import Alignment, Font, PatternFill

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from sj_paths import DATA_DIRECTORY  # noqa: E402

if __package__:
    from .pdf2xlsx_Daten import DATA_ROWS, PdfParseError, extract_data
    from .pdf2xlsx_Listen import (
        SJ_LISTEN_FILE, ListenError, SjListen, hill_name, read_sj_listen,
    )
    from .pdf2xlsx_FisAthletes import (
        FisAthletes, codex_of, fis_code, fis_name_key, name_key, read_fis_athletes, results_url,
        write_fis_athletes_sheet,
    )
    from .pdf2xlsx_Notes import LINK_FONT, Note, read_pdf_links, write_notes_sheet
    from .pdf2xlsx_Ranglisten import (
        ROUND_KEY,
        SHEET_NAME as RANGLISTEN_SHEET,
        PdfResults,
        RanglistenError,
        build_ranglisten,
        competition_file_name,
        competition_label,
        write_ranglisten_sheet,
        youth_competition,
    )
    from .pdf2xlsx_Resultate import (
        TEAM_KEY,
        ResultsParseError,
        extract_results,
        write_error_sheet,
        write_results_sheet,
    )
    from .pdf2xlsx_Startlisten import (
        StartListError,
        extract_start_list, ski_brands,
        round_start_list_paths,
        start_list_paths,
        write_start_list_sheet,
    )
else:
    from pdf2xlsx_Daten import DATA_ROWS, PdfParseError, extract_data
    from pdf2xlsx_Listen import (
        SJ_LISTEN_FILE, ListenError, SjListen, hill_name, read_sj_listen,
    )
    from pdf2xlsx_FisAthletes import (
        FisAthletes, codex_of, fis_code, fis_name_key, name_key, read_fis_athletes, results_url,
        write_fis_athletes_sheet,
    )
    from pdf2xlsx_Notes import LINK_FONT, Note, read_pdf_links, write_notes_sheet
    from pdf2xlsx_Ranglisten import (
        ROUND_KEY,
        SHEET_NAME as RANGLISTEN_SHEET,
        PdfResults,
        RanglistenError,
        build_ranglisten,
        competition_file_name,
        competition_label,
        write_ranglisten_sheet,
        youth_competition,
    )
    from pdf2xlsx_Resultate import (
        TEAM_KEY,
        ResultsParseError,
        extract_results,
        write_error_sheet,
        write_results_sheet,
    )
    from pdf2xlsx_Startlisten import (
        StartListError,
        extract_start_list, ski_brands,
        round_start_list_paths,
        start_list_paths,
        write_start_list_sheet,
    )


PROJECT_ROOT = Path(__file__).resolve().parents[1]
PDF_DIRECTORY = DATA_DIRECTORY / "pdf"
OUTPUT_FILE = DATA_DIRECTORY / "latest event.xlsx"
PDF_NAME_PATTERN = re.compile(
    # RLT1, RLT2, ...: several official trainings; RL1 is read with its RL.
    r"^\d{4}JP\d{4}(?:RLT\d?|RLQ|RTRIA|RL)\.pdf$",
    re.IGNORECASE,
)
FINAL_RL2_PATTERN = re.compile(r"^\d{4}JP\d{4}RL2\.pdf$", re.IGNORECASE)  # final results without RL
UNAVAILABLE_FIELD_FILL = PatternFill(
    fill_type="solid",
    fgColor="FFFFC7CE",
)
SECTION_FILL = PatternFill(fill_type="solid", fgColor="FFD9D9D9")
RANGLISTE_FONT_COLOR = "FF0000FF"
# Section rows of Daten: the rounds and the footer.
GRAY_ROWS = tuple(
    DATA_ROWS.index(key) + 2 for key in ("DG 1", "DG 2", "DG 3", "Footer Datum")
)
DGW_ROW = "Pts / Gate DGW"
READABLE_ROW = "PDF readable"
FIS_RESULTS_ROW = "FIS Resultate"
READABLE_FONT = {"yes": Font(color="FF00B050", bold=True), "no": Font(color="FFC00000", bold=True)}


def default_pdf_directory() -> Path:
    """Return data/pdf in the shared SJpdf data folder (see sj_paths.py)."""
    return PDF_DIRECTORY


def find_result_pdfs(pdf_directory: Path) -> list[Path]:
    """Return supported PDFs directly in the input folder, in stable order."""
    if not pdf_directory.exists():
        return []
    files = [path for path in pdf_directory.iterdir() if path.is_file() and path.suffix.casefold() == ".pdf"]
    names = {path.name.casefold(): path for path in files}
    chosen = [path for path in files if PDF_NAME_PATTERN.fullmatch(path.name)]
    for path in files:
        # Some events name the final results RL2 and have no RL (Lake Placid 2025, Wisla 2015)
        if FINAL_RL2_PATTERN.fullmatch(path.name) and f"{path.name[:-7]}rl.pdf".casefold() not in names:
            first = names.get(f"{path.name[:-7]}rl1.pdf".casefold())
            if _jumping_list(path) or first is None:
                chosen.append(path)
            else:
                # Nordic mixed team (YOG Les Tuffes 2020): RL2 is the result with the
                # cross-country relay; the ski jumping round is RL1 alone.
                chosen.append(first)
    return sorted(chosen, key=lambda path: path.name.casefold())


def _alone_first_round(pdf_path: Path) -> bool:
    """RL1 read as the competition itself: no RL, and the RL2 is not a ski
    jumping list (Nordic mixed team: the cross-country relay)."""
    if not re.search(r"\dRL1$", pdf_path.stem, re.I):
        return False
    base = pdf_path.stem[:-1]
    if pdf_path.with_name(f"{base}{pdf_path.suffix}").exists():
        return False
    second = pdf_path.with_name(f"{base}2{pdf_path.suffix}")
    return second.exists() and not _jumping_list(second)


def _jumping_list(pdf_path: Path) -> bool:
    """A ski jumping result: a distance column on the first page."""
    try:
        with pymupdf.open(pdf_path) as document:
            text = document[0].get_text() if len(document) else ""
    except (pymupdf.FileDataError, pymupdf.EmptyFileError, OSError):
        return True   # unreadable: let the reader report it
    return re.search(r"\bDIST", text, re.I) is not None


def _cleared_workbook(output_file: Path) -> Workbook:
    """Load the workbook (or create it) with only Daten and its first column."""
    output_file.parent.mkdir(parents=True, exist_ok=True)
    if output_file.exists():
        workbook = load_workbook(output_file)
    else:
        workbook = Workbook()

    worksheet = (
        workbook["Daten"]
        if "Daten" in workbook.sheetnames
        else workbook.create_sheet("Daten")
    )
    for sheet_name in workbook.sheetnames:
        if sheet_name != "Daten":
            del workbook[sheet_name]
    if worksheet.max_column > 1:
        worksheet.delete_cols(2, worksheet.max_column - 1)
    return workbook


def reset_workbook(output_file: Path) -> None:
    """Keep only the Daten sheet and its first column in the existing workbook."""
    workbook = _cleared_workbook(output_file)
    try:
        workbook.save(output_file)
    finally:
        workbook.close()


def _sort_key(values: dict[str, object]) -> tuple[bool, int, bool, int]:
    competition_date = values.get("Datum")
    date_missing = competition_date is None
    date_order = competition_date.toordinal() if hasattr(competition_date, "toordinal") else 0

    start_time = values.get("Start Time")
    time_match = re.fullmatch(r"(\d{1,2}):(\d{2})", str(start_time or ""))
    time_missing = time_match is None
    time_order = (
        int(time_match.group(1)) * 60 + int(time_match.group(2))
        if time_match
        else 0
    )
    return date_missing, date_order, time_missing, time_order


def _read_results(pdf_path: Path, workbook: Workbook, warnings: list[str]) -> list | None:
    """Add the result sheet of one PDF; return its rows or None on failure."""
    try:
        rows = extract_results(pdf_path)
    except ResultsParseError as error:
        warnings.append(str(error))
        write_error_sheet(workbook, pdf_path.stem, str(error))
        return None
    write_results_sheet(workbook, pdf_path.stem, rows)
    return rows


def _first_round_path(pdf_path: Path) -> Path | None:
    """Return the RL1 PDF (intermediate results) next to an RL PDF, if any."""
    match = re.fullmatch(r"(.*\dRL)2?", pdf_path.stem, re.I)   # RL2: final results without RL
    if match is None:
        return None
    first_round_path = pdf_path.with_name(f"{match.group(1)}1{pdf_path.suffix}")
    return first_round_path if first_round_path.exists() else None


def _read_start_order(
    pdf_path: Path | None, workbook: Workbook, warnings: list[str]
) -> tuple[list[int] | None, bool]:
    """Add the start list sheet; return (bibs in start order, read ok)."""
    if pdf_path is None:
        return None, True
    try:
        rows = extract_start_list(pdf_path)
    except StartListError as error:
        warnings.append(str(error))
        write_error_sheet(workbook, pdf_path.stem, str(error))
        return None, False
    write_start_list_sheet(workbook, pdf_path.stem, rows)
    return [row["Bib"] for row in rows], True


def _document_paths(extracted: Sequence[tuple[Path, dict]]) -> list[Path]:
    """All PDFs in sheet order: start list SLR1 before RL1, SLRF before RL,
    SLQ / SLT before RLQ / RLT."""
    paths = []
    for pdf_path, _values in extracted:
        if re.search(r"\dRL1$", pdf_path.stem, re.I):
            start_lists = [start_list_paths(pdf_path.with_name(f"{pdf_path.stem[:-1]}.pdf"))[0]]
        else:
            start_lists = [start_list_paths(pdf_path)[1], *round_start_list_paths(pdf_path).values()]
        paths.extend(path for path in start_lists if path is not None and path not in paths)
        paths.append(pdf_path)
    return paths


def _add_result_sheets(
    workbook: Workbook, extracted: Sequence[tuple[Path, dict]], warnings: list[str]
) -> tuple[list[PdfResults], list[str]]:
    """Add one sheet per PDF (RL1 and start lists included).

    Return the readable results and the names of the PDFs that could not be
    read (error sheet). An unreadable RL1 or start list does not drop its
    competition: the rounds are then ordered without it (with a warning).
    Sheet order of a competition: SLR1, RL1, SLRF, RL.
    """
    pdf_results: list[PdfResults] = []
    failed: list[str] = []
    for pdf_path, _values in extracted:
        alone = _alone_first_round(pdf_path)
        if re.search(r"\dRL1$", pdf_path.stem, re.I) and not alone:
            continue  # read together with its RL PDF
        first_list, final_list = start_list_paths(pdf_path)
        if alone:   # one round: its start list SLR1
            first_list, final_list = start_list_paths(pdf_path.with_name(f"{pdf_path.stem[:-1]}.pdf"))[0], None
        round_lists: dict[int, tuple[str, list]] = {}
        for number, list_path in round_start_list_paths(pdf_path).items():
            if list_path.stem in workbook.sheetnames:  # RLT and RLT1 with the same SLT
                continue
            order, ok = _read_start_order(list_path, workbook, warnings)
            if not ok:
                failed.append(list_path.stem)
            elif order:
                round_lists[number] = (list_path.stem, order)
        first_round_stem = first_round_rows = None
        first_round_path = _first_round_path(pdf_path)
        start_order_1, ok_1 = _read_start_order(first_list, workbook, warnings)
        if not ok_1:
            failed.append(first_list.stem)
        if first_round_path is not None:
            first_round_rows = _read_results(first_round_path, workbook, warnings)
            if first_round_rows is None:
                failed.append(first_round_path.stem)
            else:
                first_round_stem = first_round_path.stem
        start_order_2, ok_2 = _read_start_order(final_list, workbook, warnings)
        if not ok_2:
            failed.append(final_list.stem)
        rows = _read_results(pdf_path, workbook, warnings)
        if rows is None:
            failed.append(pdf_path.stem)
            continue
        pdf_results.append(
            PdfResults(
                pdf_path.stem, rows, first_round_stem, first_round_rows,
                start_order_1, start_order_2,
                first_list.stem if first_list is not None else None,
                final_list.stem if final_list is not None else None,
                round_lists,
            )
        )
    return pdf_results, failed


LIST_GENDERS = {"M": "MEN", "F": "WOMEN"}  # column Gender of the sheet FIS_Code (W read as F)


def _gender_from_jumpers(pdf_results: Sequence[PdfResults], listen: SjListen) -> str | None:
    """Gender of a competition whose PDFs name none (Swiss Timing until 2023):
    of its athletes in the sheet FIS_Code (found by name). MIXED when the
    smaller group has at least a quarter of the athletes (a single wrong entry
    does not count)."""
    genders: dict[int, str] = {}  # FIS code -> gender
    for result in pdf_results:
        for row in [*result.rows, *(result.first_round_rows or [])]:
            if row.get(TEAM_KEY):
                continue
            code = listen.fis_code_of_name(row.get("Name"), row.get("NSA"))
            jumper = listen.by_fis_code(code) if code is not None else None
            if jumper is not None and jumper.gender in LIST_GENDERS:
                genders[code] = LIST_GENDERS[jumper.gender]
    counts = Counter(genders.values()).most_common()
    if not counts:
        return None
    if len(counts) > 1 and counts[1][1] >= len(genders) / 4:
        return "MIXED"
    return counts[0][0]


def _read_listen(listen_file: Path | None, notes: list[Note]) -> SjListen | None:
    """SJ-Listen.xlsm or None (with a warning) when it cannot be read."""
    if listen_file is None or isinstance(listen_file, SjListen):
        return listen_file
    try:
        return read_sj_listen(listen_file)
    except ListenError as error:
        notes.append(Note(
            "Warnung",
            f"SJ-Listen: {error} FIS_Code und {DGW_ROW} wurden nicht geprüft.",
        ))
        return None


def _add_hill_values(
    extracted: Sequence[tuple[Path, dict]], listen: SjListen | None, notes: list[Note]
) -> None:
    """Set 'Pts / Gate DGW' of each PDF from Liste_Schanzen_ID."""
    if listen is None:
        return
    found: dict[str, object] = {}
    missing: dict[str, None] = {}
    for pdf_path, values in extracted:
        hill = hill_name(values.get("Place"), values.get("Hill Size"))
        if hill is None:
            missing.setdefault(f"von {pdf_path.stem} (Place oder Hill Size fehlt)", None)
        elif not listen.has_hill(hill):
            missing.setdefault(hill, None)
        elif not isinstance(listen.dgw(hill), (int, float)):
            notes.append(Note(
                "Warnung",
                f"Daten: SchanzenID {hill} hat in Liste_Schanzen_ID keinen Wert "
                f"'Pts / Gate für DGW'.",
            ))
        else:
            values[DGW_ROW] = listen.dgw(hill)
            hill_id = listen.hill_id(hill)
            found[hill if hill_id == hill else f"{hill_id} (im PDF {hill})"] = values[DGW_ROW]
    for hill in missing:
        notes.append(Note(
            "Warnung", f"Daten: SchanzenID {hill} fehlt in Liste_Schanzen_ID (SJ-Listen.xlsm)."
        ))
    for hill, value in found.items():
        notes.append(Note(
            "Info",
            f"Daten: SchanzenID {hill} in Liste_Schanzen_ID gefunden, {DGW_ROW} {value:g}.",
        ))


def _add_fis_codes(
    rows: list[dict], listen: SjListen | None, notes: list[Note], fis_athletes: FisAthletes | None = None,
) -> None:
    """Set FIS_Code of each Ranglisten row.

    The FIS code comes from the FIS results page of the competition (bib,
    see pdf2xlsx_FisAthletes). A row without it (training only, no results
    page) gets the code of its name in the sheet FIS_Code of SJ-Listen.xlsm
    (also spelled otherwise, see SjListen.fis_code_of_name). A code missing
    in the sheet and a row without code are warnings."""
    for row in rows:
        code = fis_code(fis_athletes, row.get("PDF"), row.get("Bib"), row.get("Name")) if fis_athletes else None
        row["FIS_Code"] = int(code) if code and code.isdigit() else code
    # One code for two names in a PDF (bib of a training jumper who did not
    # start in the competition, same first name): only the FIS name keeps it.
    names_of_code: dict[tuple, set] = {}
    for row in rows:
        if row["FIS_Code"] is not None:
            names_of_code.setdefault((row.get("PDF"), row["FIS_Code"]), set()).add(name_key(row.get("Name"), ""))
    for row in rows:
        key = (row.get("PDF"), row["FIS_Code"])
        if row["FIS_Code"] is not None and len(names_of_code[key]) > 1:
            fis_name = fis_name_key(fis_athletes or {}, row.get("PDF"), row["FIS_Code"])
            if fis_name in names_of_code[key] and name_key(row.get("Name"), "") != fis_name:
                row["FIS_Code"] = None
    # Training or qualification with other bibs and a name spelled unlike FIS:
    # the code of the same name and NSA in another PDF of the workbook.
    codes_of_name: dict[tuple, set] = {}
    for row in rows:
        if row["FIS_Code"] is not None and row.get("Name"):
            codes_of_name.setdefault(name_key(row["Name"], row.get("NSA")), set()).add(row["FIS_Code"])
    for row in rows:
        codes = codes_of_name.get(name_key(row.get("Name"), row.get("NSA")), set())
        if row["FIS_Code"] is None and len(codes) == 1:
            row["FIS_Code"] = next(iter(codes))
    if listen is None:
        return
    for row in rows:  # a second FIS code of a jumper (FIS listed him twice)
        if row.get("FIS_Code") is not None:
            row["FIS_Code"] = listen.fis_code(row["FIS_Code"]) or row["FIS_Code"]
    missing: dict[tuple, str] = {}
    for row in rows:
        code = row.get("FIS_Code")
        if code is None:
            # not on the FIS results page: the code of the name in the sheet FIS_Code
            row["FIS_Code"] = listen.fis_code_of_name(
                row.get("Name"), row.get("NSA"), row.get("Date of Birth"), row.get("Date"),
                row.get("Club"), youth_competition(row.get("JumpID")),
            )
            if row["FIS_Code"] is None:
                missing.setdefault((row.get("Name"), row.get("NSA")), "kein FIS-Code (Name nicht im Sheet FIS_Code)")
        elif listen.by_fis_code(code) is None:
            missing.setdefault((row.get("Name"), row.get("NSA")), f"FIS-Code {code} fehlt im Sheet FIS_Code")
    for (name, nsa), problem in missing.items():
        notes.append(Note("Warnung", f"Ranglisten: {problem}: {name} ({nsa})."))
    if not missing:
        notes.append(Note("Info", "Ranglisten: Alle FIS-Codes im Sheet FIS_Code von SJ-Listen.xlsm vorhanden."))


def duplicate_jumps(rows: Sequence[dict]) -> list[tuple[str, object, list[dict]]]:
    """(JumpID, FIS_Code, rows) of each FIS code found more than once in a
    JumpID: then JumpID and FIS_Code do not name a jump uniquely."""
    groups: dict[tuple, list[dict]] = {}
    for row in rows:
        if row.get("FIS_Code") is not None and row.get("JumpID"):
            groups.setdefault((row["JumpID"], row["FIS_Code"]), []).append(row)
    return [(jump_id, code, group) for (jump_id, code), group in groups.items() if len(group) > 1]


TIME_STEP = 10  # seconds: jump times are rounded to it


def _clock(text: object) -> time | None:
    match = re.fullmatch(r"(\d{1,2}):(\d{2})(?::(\d{2}))?", str(text or "").strip())
    if not match:
        return None
    hours, minutes, seconds = (int(part or 0) for part in match.groups())
    return time(hours, minutes, seconds) if hours < 24 and minutes < 60 and seconds < 60 else None


def _add_jump_times(
    rows: list[dict], values_by_stem: dict[str, dict], warnings: list[str]
) -> None:
    """Date and time of each jump.

    The date of a round is the Datum of its PDF. The first jumper of a round
    gets the start time, the last one the end time of the round (DG n in
    Daten); the jumpers in between are spaced evenly, rounded to 10
    seconds (the times are estimated). Rows without a jump (DNS, Not
    Qualified, ...) get the date but no time.
    """
    blocks: dict[str, list[dict]] = {}
    for row in rows:
        blocks.setdefault(row["JumpID"], []).append(row)
    for jump_id, block in blocks.items():
        source = block[0]["PDF"]
        number = block[0][ROUND_KEY]
        values = values_by_stem.get(source, {})
        day = values.get("Datum")
        for row in block:
            row["Date"] = day if isinstance(day, date) else None
        jumpers = [row for row in block if row.get("Distance") is not None]
        if not jumpers:
            continue
        start, end = _clock(values.get(f"Start Time {number}")), _clock(values.get(f"End Time {number}"))
        if start is None and end is None and number == 1 and values.get("DG 1") is None:
            # No weather block (e.g. qualification): the times of the header.
            start, end = _clock(values.get("Start Time")), _clock(values.get("Finish Time"))
        if not isinstance(day, date) or start is None or end is None:
            warnings.append(
                f"{source}: date, start or end time of round {number} missing in Daten; "
                f"no jump times for {jump_id}."
            )
            continue
        first = datetime.combine(day, start)
        duration = datetime.combine(day, end) - first
        if duration < timedelta(0):
            warnings.append(
                f"{source}: end time of round {number} is before its start time; "
                f"no jump times for {jump_id}."
            )
            continue
        step = duration / (len(jumpers) - 1) if len(jumpers) > 1 else timedelta(0)
        for index, row in enumerate(jumpers):
            moment = first + step * index
            seconds = round((moment - datetime.combine(day, time())).total_seconds() / TIME_STEP) * TIME_STEP
            row["Time"] = (datetime.combine(day, time()) + timedelta(seconds=seconds)).time()


def _add_ranglisten(
    workbook: Workbook,
    pdf_results: list[PdfResults],
    competition: str | None,
    warnings: list[str],
    listen: SjListen | None = None,
    notes: list[Note] | None = None,
    values_by_stem: dict[str, dict] | None = None,
    failed: Sequence[str] = (),
    fis_athletes: FisAthletes | None = None,
    pdf_folders: Sequence[Path] = (),
) -> None:
    message = None
    if not pdf_results:
        message = "not created because the results of no PDF could be read."
    elif competition is None:
        message = "not created because the competition name (first part of JumpID) is unknown."
    if message is not None:
        warnings.append(f"{RANGLISTEN_SHEET}: {message}")
        write_error_sheet(workbook, RANGLISTEN_SHEET, message)
        workbook.move_sheet(RANGLISTEN_SHEET, 1 - workbook.sheetnames.index(RANGLISTEN_SHEET))
        return
    try:
        rows, ranglisten_warnings = build_ranglisten(pdf_results, competition)
    except (RanglistenError, ResultsParseError) as error:
        warnings.append(f"{RANGLISTEN_SHEET}: {error}")
        write_error_sheet(workbook, RANGLISTEN_SHEET, str(error))
        workbook.move_sheet(RANGLISTEN_SHEET, 1 - workbook.sheetnames.index(RANGLISTEN_SHEET))
        return
    warnings.extend(ranglisten_warnings)
    if failed:
        warnings.append(
            f"{RANGLISTEN_SHEET}: without the PDFs that could not be read ({', '.join(failed)})."
        )
    _add_jump_times(rows, values_by_stem or {}, warnings)
    _add_fis_codes(rows, listen, notes if notes is not None else [], fis_athletes)
    for jump_id, code, group in duplicate_jumps(rows):
        jumpers = ", ".join(f"{row.get('Name')} (Bib {row.get('Bib')}, {row.get('PDF')})" for row in group)
        warnings.append(f"{RANGLISTEN_SHEET}: FIS-Code {code} mehrfach in JumpID {jump_id}: {jumpers}.")
    _add_ski_brands(rows, pdf_folders)
    write_ranglisten_sheet(workbook, rows)


def _bib_key(value: Any) -> Any:
    """Bib of a row or start list the same way: 27, '27', 27.0 -> 27."""
    text = str(value if value is not None else "").strip().lstrip("*")
    try:
        number = float(text)
    except ValueError:
        return text
    return int(number) if number.is_integer() else text


def _add_ski_brands(rows: list[dict], pdf_folders: Sequence[Path]) -> None:
    """Ski Brand of each Ranglisten row from the start lists (column SKI
    BRAND, World Cup from November 2026 on), by the jumper, never by the bib
    alone (training and competition have other bibs): the start list of the
    same round (Source_SL) by bib, else by name in a start list of the same
    competition (codex), else in any start list of the folder."""
    by_list: dict[str, dict] = {}
    by_codex: dict[str, dict[tuple, str]] = {}
    by_name: dict[tuple, str] = {}
    for folder in pdf_folders:
        for path in sorted(folder.glob("*SL*.pdf")):
            if not ski_brands(path):
                continue
            listed = by_list.setdefault(path.stem.upper(), {})
            names = by_codex.setdefault(path.stem[:10].upper(), {})
            for row in extract_start_list(path):
                if not row.get("Ski Brand"):
                    continue
                listed[_bib_key(row["Bib"])] = row["Ski Brand"]
                key = name_key(row["Name"], "")
                names.setdefault(key, row["Ski Brand"])
                by_name.setdefault(key, row["Ski Brand"])
    if not by_list:
        return
    for row in rows:
        start_list = Path(str(row.get("Source_SL") or "")).stem.upper()
        codex = str(row.get("PDF") or "")[:10].upper()
        key = name_key(row.get("Name"), "")
        row["Ski Brand"] = (by_list.get(start_list, {}).get(_bib_key(row.get("Bib"))) if start_list else None) \
            or by_codex.get(codex, {}).get(key) or by_name.get(key)


_DEFAULT = object()


def create_workbook(
    pdf_paths: Sequence[Path],
    output_file: Path,
    listen_file=_DEFAULT,
    competition: str | None = None,
    save_copy: bool = True,
    place: str | None = None,
) -> list[str]:
    """Extract each PDF once and save the selected fields in separate columns.

    Every PDF also gets its own sheet (named like the PDF) with the result
    table; for a competition (RL) the intermediate results after the first
    round (RL1) and the start lists (SLR1, SLRF) are read as well. The sheet Ranglisten combines all rounds
    in jump order. When results cannot be read without doubt, the sheet only
    shows the reason and the reason is returned as a warning.

    Each file is saved exactly once, so a sync client (Nextcloud) sees a
    single change. Besides output_file, a copy named after the competition
    (e.g. '2026-09-13 M FC Einsiedeln HS117.xlsx') is saved in the same
    folder. When there are no PDFs or a PDF cannot be read, the cleared
    workbook is saved so no outdated results remain.

    Jumpers (FIS_Code in Ranglisten) and hills (Pts / Gate DGW in Daten) are
    looked up in listen_file (default SJ-Listen.xlsm; None: no lookup; an
    SjListen already read is used as it is).

    competition replaces the name read from the PDFs (first part of JumpID,
    e.g. from the PDF archive folder); save_copy=False saves output_file only.
    place (FIS calendar) replaces a Place of a PDF without country code
    ('Engelberg (SUI)'), as printed by local organisers.
    """
    if listen_file is _DEFAULT:
        listen_file = SJ_LISTEN_FILE
    created = datetime.now().replace(microsecond=0)
    workbook = _cleared_workbook(output_file)
    worksheet = workbook["Daten"]
    try:
        if not pdf_paths:
            message = "No matching RLT, RLQ, RTRIA, or RL PDFs found."
            write_notes_sheet(workbook, created, [], [Note("Fehler", message)])
            workbook.save(output_file)
            raise FileNotFoundError(message)

        # A PDF without readable data (e.g. a scan without text) is left out.
        warnings: list[str] = []
        unreadable: list[Path] = []

        def data_of(pdf_path: Path) -> dict | None:
            try:
                return extract_data(pdf_path)
            except PdfParseError as error:
                warnings.append(str(error))
                unreadable.append(pdf_path)
                return None

        extracted = [(path, values) for path in pdf_paths if (values := data_of(path)) is not None]
        if not extracted:
            pdfs = [(path, None) for path in pdf_paths]
            notes = [Note("Fehler", warning) for warning in warnings]
            write_notes_sheet(workbook, created, pdfs, notes, failed=[path.stem for path in pdf_paths])
            workbook.save(output_file)
            raise PdfParseError(warnings[0] if len(warnings) == 1 else "; ".join(warnings))
        extracted.sort(key=lambda item: _sort_key(item[1]))
        # The RL1 column stands directly before its RL column.
        with_first_rounds = []
        for pdf_path, values in extracted:
            first_round_path = _first_round_path(pdf_path)
            if first_round_path is not None:
                first_round_values = data_of(first_round_path)
                if first_round_values is not None:
                    with_first_rounds.append((first_round_path, first_round_values))
            with_first_rounds.append((pdf_path, values))
        extracted = with_first_rounds
        if place:
            for _path, values in extracted:
                if not re.search(r"\([A-Z]{3}\)", str(values.get("Place") or "")):
                    values["Place"] = place

        listen_notes: list[Note] = []  # SJ-Listen: hill first, then jumpers
        listen = _read_listen(listen_file, listen_notes)
        _add_hill_values(extracted, listen, listen_notes)

        worksheet["A1"] = "pdf"

        for column, (pdf_path, values) in enumerate(extracted, start=2):
            worksheet.cell(row=1, column=column, value=pdf_path.stem)
            for row, key in enumerate(DATA_ROWS, start=2):
                cell = worksheet.cell(row=row, column=1, value=key)
                cell.font = Font(bold=True)
                cell.fill = PatternFill(fill_type=None)  # old section rows of column A
                value = values.get(key)
                value_cell = worksheet.cell(row=row, column=column, value=value)
                if value is None:
                    value_cell.fill = UNAVAILABLE_FIELD_FILL
                if key == "Datum" and value is not None:
                    value_cell.number_format = "yyyy-mm-dd"

        for row in range(1, worksheet.max_row + 1):
            for column in range(1, worksheet.max_column + 1):
                worksheet.cell(row=row, column=column).alignment = Alignment(
                    horizontal="left"
                )

        notes: list[Note] = []
        links: dict[str, str] = {}
        documents = _document_paths(extracted)
        for folder in sorted({path.parent for path in documents}):
            folder_links = read_pdf_links(folder)
            if folder_links is None:
                notes.append(Note(
                    "Info",
                    f"Keine FIS-Links: {folder / 'pdf_links.csv'} fehlt "
                    "(PDFs vor dem Speichern der Links heruntergeladen).",
                ))
            else:
                links.update(folder_links)
                missing = [
                    path.stem for path in documents
                    if path.parent == folder and path.name not in folder_links
                ]
                if missing:
                    notes.append(Note("Info", f"Kein FIS-Link in pdf_links.csv für {', '.join(missing)}."))
        pdf_links = [(path, links.get(path.name)) for path in documents + unreadable]
        fis_athletes = read_fis_athletes({path.parent for path in pdf_paths})
        fis_row = DATA_ROWS.index(FIS_RESULTS_ROW) + 2
        for column, (path, _values) in enumerate(extracted, start=2):
            race = results_url(fis_athletes, path.stem)
            cell = worksheet.cell(row=fis_row, column=column, value=race[0] if race else None)
            if race:
                cell.hyperlink = race[1]
                cell.font = LINK_FONT
                cell.fill = PatternFill(fill_type=None)
        for column, (path, _values) in enumerate(extracted, start=2):
            url = links.get(path.name)
            if url:
                cell = worksheet.cell(row=1, column=column)
                cell.hyperlink = url
                cell.font = LINK_FONT

        rangliste_row = DATA_ROWS.index("Rangliste") + 2
        for cell in worksheet[rangliste_row]:
            font = copy(cell.font)
            font.color = RANGLISTE_FONT_COLOR
            cell.font = font

        for row in GRAY_ROWS:
            for cell in worksheet[row]:
                cell.fill = SECTION_FILL

        pdf_results, failed = _add_result_sheets(workbook, extracted, warnings)
        failed = [path.stem for path in unreadable] + failed
        readable_row = DATA_ROWS.index(READABLE_ROW) + 2
        for column, (path, _values) in enumerate(extracted, start=2):
            value = "no" if path.stem in failed else "yes"
            cell = worksheet.cell(row=readable_row, column=column, value=value)
            cell.font = READABLE_FONT[value]
            cell.fill = UNAVAILABLE_FIELD_FILL if value == "no" else PatternFill(fill_type=None)
        if listen is not None and pdf_results and any(not values.get("Gender") for _p, values in extracted):
            gender = _gender_from_jumpers(pdf_results, listen)
            if gender is not None:
                gender_row = DATA_ROWS.index("Gender") + 2
                for column, (_path, values) in enumerate(extracted, start=2):
                    if not values.get("Gender"):
                        values["Gender"] = gender
                        cell = worksheet.cell(row=gender_row, column=column, value=gender)
                        cell.fill = PatternFill(fill_type=None)
                listen_notes.append(Note(
                    "Info", f"Gender {gender} aus dem Sheet FIS_Code (im PDF nicht angegeben)."
                ))
        if competition is not None:
            name = competition_label(competition)
        else:
            try:
                hill_ids = {}
                if listen is not None:
                    for _path, values in extracted:
                        hill = hill_name(values.get("Place"), values.get("Hill Size"))
                        if listen.hill_id(hill):
                            hill_ids[hill] = listen.hill_id(hill)
                name = competition_file_name([values for _path, values in extracted], hill_ids)
            except RanglistenError as error:
                name = None
                warnings.append(f"No competition copy saved: {error}")
        _add_ranglisten(
            workbook, pdf_results, name, warnings, listen, listen_notes,
            {path.stem: values for path, values in extracted}, failed, fis_athletes,
            sorted({path.parent for path, _values in extracted}),
        )
        write_fis_athletes_sheet(
            workbook, fis_athletes, {codex_of(path.stem) for path in documents} - {None},
            workbook.sheetnames.index("Daten") + 1,
        )

        worksheet.freeze_panes = f"B{DATA_ROWS.index(READABLE_ROW) + 3}"
        worksheet.column_dimensions["A"].width = 20
        for column in range(2, len(extracted) + 2):
            worksheet.column_dimensions[
                worksheet.cell(row=1, column=column).column_letter
            ].width = 32

        notes = [Note("Warnung", warning) for warning in warnings] + listen_notes + notes
        warnings = warnings + [note.message for note in listen_notes if note.kind == "Warnung"]
        copy_name = f"{name}.xlsx" if name is not None and save_copy else None
        write_notes_sheet(workbook, created, pdf_links, notes, copy_name, failed)
        workbook.save(output_file)
        if copy_name is not None:
            workbook.save(output_file.with_name(copy_name))
        return warnings
    finally:
        workbook.close()


def main(argv: Sequence[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Extract data blocks from FIS result PDFs."
    )
    parser.add_argument(
        "--pdf-dir",
        type=Path,
        default=default_pdf_directory(),
        help=f"Folder containing downloaded PDFs (default: {PDF_DIRECTORY})",
    )
    parser.add_argument(
        "--output",
        type=Path,
        default=OUTPUT_FILE,
        help=f"Output workbook (default: {OUTPUT_FILE})",
    )
    args = parser.parse_args(argv)

    try:
        pdf_paths = find_result_pdfs(args.pdf_dir)
        warnings = create_workbook(pdf_paths, args.output)
    except PermissionError as error:
        print(
            f"PDF to Excel failed: Cannot write '{args.output}'. "
            "Close the workbook in Excel if it is open, then try again. "
            f"Also check that you have permission to write to the folder. ({error})",
            file=sys.stderr,
        )
        return 1
    except (FileNotFoundError, OSError, PdfParseError) as error:
        print(f"PDF to Excel failed: {error}", file=sys.stderr)
        return 1

    for warning in warnings:
        print(f"Warning: {warning}", file=sys.stderr)
    print(f"Processed {len(pdf_paths)} PDF(s): {args.output}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
