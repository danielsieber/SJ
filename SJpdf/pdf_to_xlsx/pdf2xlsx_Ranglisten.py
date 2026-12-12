"""Combine the result tables of all PDFs into one 'Ranglisten' sheet.

Each round of each PDF (in the order of the Daten sheet) becomes a block of
rows in start order. The columns are fixed (RANGLISTEN_COLUMNS) on every
run, because the sheet is later loaded into a database:

- A Rank, B Start_Order (place in the start order of the round), C:I
  identity and status, J DSQ_Reason, K:AD the round values (without round
  number; headers RANGLISTEN_HEADERS: Dpts, Jpts, Gate_Jury, Wpts, Rpts),
  AE Total (only in the second competition round), AF JumpID, AG Date and
  AH Time of the jump (from Daten, see pdf2xlsx.py), AI Source_SL (start
  list of the round), AJ Source_RL (result PDF), AK FIS_Code (from the FIS
  results page, see pdf2xlsx_FisAthletes.py, else from the sheet FIS_Code
  of SJ-Listen.xlsm; light red when missing), AL Ski Brand (from the start
  lists of the competition).
- JumpID is the competition name plus the round number and type, e.g.
  '2026-09-13 M FC Einsiedeln HS117 01T', so it is unique in a database.

Competitions (RL): the first round is taken from the intermediate results
after the first round (RL1), because an athlete disqualified in the second
round loses the first-round values in RL. The jump order comes from the
start lists (SLR1, SLRF); without them, round 1 is in bib order (in the
World Cup from 27 November 2026 on the highest bib first) and the second
round in the reverse order of RL1 (with a warning). Trainings and
qualifications follow their start lists (SLT, SLQ), else bib order (World
Cup from 27 November 2026: highest bib first).
"""

from __future__ import annotations

import re
from collections import Counter
from dataclasses import dataclass
from datetime import date
from typing import Any, Iterable, Sequence

from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.workbook import Workbook

if __package__:
    from .pdf2xlsx_Resultate import (
        HEADER_FILL,
        MAX_ROUNDS,
        NUMBER_FORMATS,
        PRINTED_REMARKS,
        RESULT_COLUMNS,
        ROUND_FIELDS,
        STATUS_CODES,
        TEAM_KEY,
    )
else:
    from pdf2xlsx_Resultate import (
        HEADER_FILL,
        MAX_ROUNDS,
        NUMBER_FORMATS,
        PRINTED_REMARKS,
        RESULT_COLUMNS,
        ROUND_FIELDS,
        STATUS_CODES,
        TEAM_KEY,
    )


SHEET_NAME = "Ranglisten"
IDENTITY_FIELDS = RESULT_COLUMNS[:8]
RANGLISTEN_COLUMNS = (
    "Rank", "Start_Order", *IDENTITY_FIELDS[1:], "DSQ_Reason", *ROUND_FIELDS,
    "Total", "JumpID", "Date", "Time", "Source_SL", "PDF", "FIS_Code", "Ski Brand",
)
# Column headers of the sheet where they differ from the field names.
RANGLISTEN_HEADERS = {
    "Distance Points": "Dpts", "Judge Points": "Jpts", "Gate From": "Gate_Jury",
    "Wind Points": "Wpts", "Round Total": "Rpts", "PDF": "Source_RL",
}
DSQ_CODES = ("DSQ", "DQ")
ROUND_KEY = "_round"  # round number in the source PDF (DG n in Daten), not a column
EMPTY_FILL = PatternFill(fill_type="solid", fgColor="FFFFC7CE")  # light red
DATE_FORMAT = "yyyy-mm-dd"
TIME_FORMAT = "hh:mm:ss"
ROUND_TYPES = {"RLT": "T", "RLQ": "Q", "RTRIA": "P", "RL": "W"}
KIND_PATTERN = re.compile(r"(RLT|RLQ|RTRIA|RL)\d?$", re.I)  # RLT1-RLT3: one training round each
FIRST_ROUND_REMARK = re.compile(r"\b1st round\b", re.I)
NOT_QUALIFIED = "Not Qualified"

COMPETITION_CODES = (
    (re.compile(r"INTER[- ]?CONTINENTAL CUP"), "ICOC"),
    (re.compile(r"CONTINENTAL CUP"), "COC"),
    (re.compile(r"GRAND PRIX"), "GP"),
    (re.compile(r"WORLD CUP"), "WC"),
    (re.compile(r"ALPEN ?CUP|FESA"), "AC"),
    (re.compile(r"FIS CUP"), "FC"),
)
GENDER_CODES = {"MEN": "M", "WOMEN": "W", "MIXED": "A"}


class RanglistenError(ValueError):
    """Raised when the rounds cannot be combined without doubt."""


@dataclass
class PdfResults:
    stem: str
    rows: list[dict[str, Any]]
    first_round_stem: str | None = None
    first_round_rows: list[dict[str, Any]] | None = None
    # Bibs in start order from the start lists (SLR1, SLRF), if available.
    start_order_1: list[int] | None = None
    start_order_2: list[int] | None = None
    start_list_1: str | None = None  # names of these start lists ('2027JP0281SLR1')
    start_list_2: str | None = None
    # Trainings and qualifications: round -> (start list name, bibs in start order).
    round_start_lists: dict[int, tuple[str, list]] | None = None


def pdf_kind(stem: str) -> str:
    match = KIND_PATTERN.search(stem)
    if match is None:
        raise RanglistenError(f"{stem}: unknown PDF type.")
    return match.group(1).upper()


# From 27 November 2026 on, the highest bib starts first in the World Cup
# (start order 1 = last bib); before, bib 1 started first.
DESCENDING_BIBS_FROM = "2026-11-27"
OLD_NAME = re.compile(r"^(\d{4}-\d{2}-\d{2}) ([A-Z]+?)([MWA]) (.+)$")  # '2026-09-13 FCM Einsiedeln HS117'
NEW_NAME = re.compile(r"^(\d{4}-\d{2}-\d{2}) ([MWA]) ([A-Z]+) (.+)$")  # '2026-09-13 M FC Einsiedeln HS117'
YOUTH_TYPES = ("EYOF", "YOG", "WJC", "JUN", "CHI")  # youth competitions: age of a jumper


def competition_label(name: str) -> str:
    """Name of the file and first part of JumpID: gender before the
    competition type ('2026-09-13 FCM Einsiedeln HS117' -> '2026-09-13 M FC
    Einsiedeln HS117'); a name in this form stays as it is."""
    text = str(name or "")
    match = None if NEW_NAME.match(text) else OLD_NAME.match(text)
    return f"{match[1]} {match[3]} {match[2]} {match[4]}" if match else text


def competition_type(name: str) -> tuple[str | None, str | None]:
    """(gender, type) of a competition name or JumpID in either form
    ('2026-09-13 M FC Einsiedeln HS117 01T' -> ('M', 'FC'))."""
    match = NEW_NAME.match(str(name or ""))
    if match:
        return match[2], match[3]
    match = OLD_NAME.match(str(name or ""))
    return (match[3], match[2]) if match else (None, None)


def descending_bibs(competition: str) -> bool:
    """Bib order of a competition without start list: the World Cup
    ('2026-11-27 M WC Ruka HS142', W WC, A WC ...) from 27 November 2026 on
    starts with the highest bib."""
    kind = competition_type(competition)[1] or ""
    return str(competition or "")[:10] >= DESCENDING_BIBS_FROM and kind.startswith("WC")


def youth_competition(competition: str) -> bool:
    """EYOF, YOG, junior world championships, ...: jumpers up to 21."""
    return (competition_type(competition)[1] or "").startswith(YOUTH_TYPES)


def _bib_order(rows: list[dict[str, Any]], descending: bool = False) -> list[dict[str, Any]]:
    missing = [row.get("Name") for row in rows if row.get("Bib") is None]
    if missing:
        raise RanglistenError(f"athletes without bib: {missing}")

    def key(row: dict[str, Any]) -> tuple:
        member = _team_member(row["Bib"])
        # Team events ('8-2'): group by group, the teams in bib order.
        if member:
            return (member[1], member[0])
        return (0, -row["Bib"] if descending else row["Bib"])

    return sorted(rows, key=key)


def _round_status(row: dict[str, Any], number: int) -> str | None:
    """DNS/DSQ/... belongs to the round without values."""
    status = row.get("Status")
    if status in STATUS_CODES and row.get(f"Distance {number}") is not None:
        return None
    return status


def _round_row(row: dict[str, Any], number: int) -> dict[str, Any]:
    values = {key: row.get(key) for key in IDENTITY_FIELDS}
    values["Status"] = _round_status(row, number)
    for name in ROUND_FIELDS:
        values[name] = row.get(f"{name} {number}")
    return values


def _simple_rounds(
    pdf: PdfResults, descending: bool = False, warnings: list[str] | None = None
) -> list[tuple[str, list[dict[str, Any]], str | None]]:
    """Training and qualification: in the order of the start list of the
    round (SLQ, SLT), else in bib order."""
    lists = pdf.round_start_lists or {}
    rounds = []
    for number in (1, 2):
        starters = pdf.rows if number == 1 else [row for row in pdf.rows if row.get("Distance 2") is not None]
        if not starters:
            break
        start_list = lists.get(number)
        if start_list is None:
            ordered = _bib_order(starters, descending)
        else:
            ordered = _ordered(pdf.stem, starters, start_list[1], start_list[0],
                               warnings if warnings is not None else [])
        rounds.append((pdf.stem, [_round_row(row, number) for row in ordered],
                       start_list[0] if start_list else None))
    return rounds


def _competition_rounds(
    pdf: PdfResults, warnings: list[str], descending: bool = False
) -> list[tuple[str, list[dict[str, Any]]]]:
    rl_rows = pdf.rows
    jumped = [row for row in rl_rows if row.get("Distance 2") is not None]

    if pdf.first_round_rows is None:
        warnings.append(
            f"{pdf.stem}: {pdf.stem}1.pdf not found; first round taken from {pdf.stem} "
            "(athletes disqualified in the second round have no first-round values)."
        )
        first = [_round_row(row, 1) for row in _bib_order(rl_rows, descending)]
        second_rows = sorted(
            jumped, key=lambda row: (-(row.get("Round Rank 1") or 0), row["Bib"])
        )
        rounds = [(pdf.stem, first, None)]
        if second_rows:
            rounds.append((pdf.stem, [_second_round_row(row, row) for row in second_rows], None))
        return rounds

    rl1_rows = pdf.first_round_rows
    rl1_by_bib = {row["Bib"]: row for row in rl1_rows if row.get("Bib") is not None}
    unknown = [row.get("Name") for row in rl_rows if row.get("Bib") not in rl1_by_bib]
    if unknown:
        raise RanglistenError(f"{pdf.stem}: athletes missing in {pdf.first_round_stem}: {unknown}")

    # Athletes who started in round 2: with values, or DSQ/DNS/NPS in round 2.
    second_round_status: dict[int, dict[str, Any]] = {}
    first_round_status: dict[int, str] = {}
    for row in rl_rows:
        status = row.get("Status")
        if status not in STATUS_CODES or row.get("Distance 2") is not None:
            continue
        rl1_row = rl1_by_bib[row["Bib"]]
        # Not qualified after round 1 and disqualified later (Lillehammer JWSC 2026:
        # fluor wax): the DSQ belongs to round 1, he did not start in round 2.
        if (FIRST_ROUND_REMARK.search(row.get("Remarks") or "") or rl1_row.get("Distance 1") is None
                or rl1_row.get("Status") == NOT_QUALIFIED):
            first_round_status[row["Bib"]] = status
        else:
            second_round_status[row["Bib"]] = row
    starters = {row["Bib"] for row in jumped} | set(second_round_status)

    rl_total = {row["Bib"]: row.get("Total") for row in rl_rows}
    first = []
    for rl1_row in _start_order(pdf, rl1_rows, warnings, descending):
        values = _round_row(rl1_row, 1)
        if values["Round Total"] is None:
            values["Round Total"] = rl1_row.get("Total")
        if values["Round Rank"] is None:
            values["Round Rank"] = rl1_row.get("Rank")
        bib = rl1_row["Bib"]
        if values["Status"] == NOT_QUALIFIED and bib in first_round_status:
            values["Status"] = first_round_status[bib]
        if values["Status"] is None:
            if bib in first_round_status:
                values["Status"] = first_round_status[bib]
            # Without any second-round starter the second round was cancelled
            # (WC Ruka 2024): a competition of one round, nobody is "not qualified".
            elif starters and bib not in starters and rl1_row.get("Distance 1") is not None:
                values["Status"] = NOT_QUALIFIED
        if not starters and bib in rl_total:   # one round: its total is the result
            values["Total"] = rl_total[bib]
        first.append(values)

    # 'Not Qualified' of the RL compared with the one above, only for the
    # athletes listed in the RL: some RLs leave the non-qualified out (GP
    # Courchevel 2025), RL1 marks them. An RL row without status and without
    # a second jump is not qualified as well (many RLs do not print it); if the
    # athlete was inside the cut in RL1 he did not start in round 2: warning.
    rl_bibs = {row["Bib"] for row in rl_rows}
    cut = max((rl1_by_bib[bib].get("Rank") or 0 for bib in starters if bib in rl1_by_bib), default=0)
    not_qualified_rl = set()
    for row in rl_rows:
        bib = row["Bib"]
        if row.get("Status") == NOT_QUALIFIED:
            not_qualified_rl.add(bib)
        elif (starters and row.get("Status") is None and bib not in starters
              and rl1_by_bib[bib].get("Distance 1") is not None
              and rl1_by_bib[bib].get("Status") in (None, NOT_QUALIFIED)):
            not_qualified_rl.add(bib)
            rank = rl1_by_bib[bib].get("Rank")
            if rank is not None and rank <= cut:
                warnings.append(
                    f"{pdf.stem}: {_name(row)} (bib {bib}, rank {rank} in {pdf.first_round_stem}) "
                    "has no second jump and no status; taken as not qualified."
                )
    not_qualified = {row["Bib"] for row in first if row["Status"] == NOT_QUALIFIED and row["Bib"] in rl_bibs}
    if not_qualified_rl != not_qualified:
        raise RanglistenError(
            f"{pdf.stem}: 'Not Qualified' differs between {pdf.stem} and "
            f"{pdf.first_round_stem} (bibs {sorted(not_qualified_rl ^ not_qualified)})."
        )

    if pdf.start_order_2 is not None:
        order = [bib for bib in pdf.start_order_2 if bib in starters]
        # A starter missing in SLRF is inserted at the place given by the
        # reverse RL1 ranking: before the first athlete ranked better in RL1.
        rank = {row["Bib"]: row.get("Rank") for row in rl1_rows}
        for bib in sorted(starters - set(order), key=lambda bib: -(rank.get(bib) or 0)):
            own = rank.get(bib)
            index = next(
                (
                    index for index, other in enumerate(order)
                    if own is not None and rank.get(other) is not None and rank[other] < own
                ),
                len(order),
            )
            order.insert(index, bib)
            warnings.append(
                f"{pdf.stem}: {_name(rl1_by_bib[bib])} (bib {bib}) is missing in the "
                f"final-round start list (SLRF); second-round position estimated from "
                f"the reverse ranking of {pdf.first_round_stem} (start {index + 1})."
            )
        missing_text = "second-round starters missing in the final-round start list (SLRF)"
    else:
        # Without SLRF: reverse order of the first-round ranking (RL1).
        warnings.append(
            f"{pdf.stem}: final-round start list (SLRF) not found; second round "
            f"in the reverse order of {pdf.first_round_stem}."
        )
        ranking = [row for row in rl1_rows if row.get("Rank") is not None]
        order = [row["Bib"] for row in reversed(ranking) if row["Bib"] in starters]
        missing_text = "second-round starters without first-round rank"
    if set(order) != starters:
        raise RanglistenError(f"{pdf.stem}: {missing_text}: {sorted(starters - set(order))}")
    rl_by_bib = {row["Bib"]: row for row in rl_rows}
    second = []
    for bib in order:
        if bib in second_round_status:
            values = {key: None for key in RANGLISTEN_COLUMNS}
            for key in IDENTITY_FIELDS:
                if key != "Rank":
                    values[key] = rl_by_bib[bib].get(key) or rl1_by_bib[bib].get(key)
            second.append(values)
        else:
            second.append(_second_round_row(rl_by_bib[bib], rl1_by_bib[bib]))

    rounds = [(pdf.first_round_stem or pdf.stem, first,
               pdf.start_list_1 if pdf.start_order_1 is not None else None)]
    if second:
        rounds.append((pdf.stem, second, pdf.start_list_2 if pdf.start_order_2 is not None else None))
    rounds.extend(_later_rounds(pdf, rl_rows, warnings))
    return rounds


def _later_rounds(
    pdf: PdfResults, rows: list[dict[str, Any]], warnings: list[str]
) -> list[tuple[str, list[dict[str, Any]]]]:
    """Rounds 3 and 4 (ski flying championships): in reverse order of the
    standings after the round before (estimated, there is no start list)."""
    rounds = []
    for number in range(3, MAX_ROUNDS + 1):
        starters = [row for row in rows if row.get(f"Distance {number}") is not None]
        if not starters:
            break

        def points_before(row: dict[str, Any], number: int = number) -> float:
            return sum(row.get(f"Round Total {n}") or 0.0 for n in range(1, number))

        warnings.append(
            f"{pdf.stem}: round {number} in the reverse order of the standings after "
            f"round {number - 1} (no start list)."
        )
        rounds.append((pdf.stem, [_round_row(row, number) for row in sorted(starters, key=points_before)], None))
    return rounds


def _team_member(bib: Any) -> tuple[int, int] | None:
    """'8-2' -> (8, 2): team bib and position of the jumper in the team."""
    match = re.fullmatch(r"(\d+)-(\d)", str(bib))
    return (int(match.group(1)), int(match.group(2))) if match else None


def _team_rounds(
    pdf: PdfResults, warnings: list[str]
) -> list[tuple[str, list[dict[str, Any]]]]:
    """Team events: per round the jumpers (not the team rows) in start order.

    Start order: start list SLR1 (round 1) and SLRF (last round); else group
    by group (first jumpers of all teams, then the second, ...), the teams in
    bib order in round 1 and in reverse order of the team standings later.
    """
    teams = {row["Bib"]: row for row in pdf.rows if row.get(TEAM_KEY)}
    jumpers = [row for row in pdf.rows if _team_member(row.get("Bib")) is not None]
    last_round = max(
        (number for number in range(1, MAX_ROUNDS + 1)
         if any(row.get(f"Distance {number}") is not None for row in jumpers)),
        default=0,
    )
    rounds = []
    for number in range(1, last_round + 1):
        starters = [
            row for row in jumpers
            if row.get(f"Distance {number}") is not None or (number == 1 and row.get("Status"))
        ]
        start_list = pdf.start_order_1 if number == 1 else (
            pdf.start_order_2 if number == last_round else None
        )
        position = {bib: index for index, bib in enumerate(start_list or [])}
        list_name = pdf.start_list_1 if number == 1 else (pdf.start_list_2 if number == last_round else None)
        if start_list is None or any(row["Bib"] not in position for row in starters):
            list_name = None
            warnings.append(
                f"{pdf.stem}: round {number} of the team event in group and team order "
                "(no start list for this round)."
            )

            def team_points(team_bib: int, number: int = number) -> float:
                team = teams.get(team_bib, {})
                return sum(team.get(f"Round Total {n}") or 0.0 for n in range(1, number))

            def order(row: dict[str, Any], number: int = number) -> tuple:
                team_bib, member = _team_member(row["Bib"])
                return (member, team_points(team_bib) if number > 1 else 0.0, team_bib)
        else:
            def order(row: dict[str, Any], position: dict = position) -> tuple:
                return (position[row["Bib"]],)
        rounds.append((pdf.stem, [_round_row(row, number) for row in sorted(starters, key=order)], list_name))
    return rounds


def _start_order(
    pdf: PdfResults, rows: list[dict[str, Any]], warnings: list[str], descending: bool = False
) -> list[dict[str, Any]]:
    """First-round rows in the order of the start list SLR1 (else bib order,
    the highest bib first in the World Cup from 27 November 2026 on)."""
    if pdf.start_order_1 is None:
        warnings.append(
            f"{pdf.stem}: first-round start list (SLR1) not found; first round in "
            f"{'descending ' if descending else ''}bib order."
        )
        return _bib_order(rows, descending)
    return _ordered(pdf.stem, rows, pdf.start_order_1, "SLR1", warnings)


def _ordered(
    stem: str, rows: list[dict[str, Any]], bibs: list, list_name: str, warnings: list[str]
) -> list[dict[str, Any]]:
    """Rows in the order of a start list (bibs); a row missing in it at its bib position."""
    if any(row.get("Bib") is None for row in rows):
        _bib_order(rows)  # raises with the names
    order = [bib for bib in bibs if bib in {row["Bib"] for row in rows}]
    # An athlete missing in the start list is inserted at his bib position:
    # before the first athlete with a higher bib (lower bib in a descending list).
    numbers = [bib for bib in bibs if isinstance(bib, int)]
    descending = len(numbers) > 1 and numbers[0] > numbers[-1]
    for row in _bib_order([row for row in rows if row["Bib"] not in set(order)]):
        bib = row["Bib"]
        index = next(
            (
                index for index, other in enumerate(order)
                if isinstance(other, int) and isinstance(bib, int)
                and (other < bib if descending else other > bib)
            ),
            len(order),
        )
        order.insert(index, bib)
        warnings.append(
            f"{stem}: {_name(row)} (bib {bib}) is missing in the start list "
            f"({list_name}); position estimated from the bib (start {index + 1})."
        )
    position = {bib: index for index, bib in enumerate(order)}
    return sorted(rows, key=lambda row: position[row["Bib"]])


def _name(row: dict[str, Any]) -> str:
    return str(row.get("Name") or "athlete")


def _second_round_row(rl_row: dict[str, Any], rl1_row: dict[str, Any]) -> dict[str, Any]:
    values = _round_row(rl_row, 2)
    for key in IDENTITY_FIELDS:
        if values.get(key) is None and key not in ("Rank", "Status"):
            values[key] = rl1_row.get(key)
    values["Total"] = rl_row.get("Total")
    return values


def build_ranglisten(
    pdfs: Sequence[PdfResults], competition: str
) -> tuple[list[dict[str, Any]], list[str]]:
    """Return the Ranglisten rows (in jump order) and warnings.

    competition is the competition name (competition_file_name), the first
    part of every JumpID.
    """
    warnings: list[str] = []
    rows: list[dict[str, Any]] = []
    jump_number = 0
    descending = descending_bibs(competition)
    for pdf in pdfs:
        kind = pdf_kind(pdf.stem)
        if any(row.get(TEAM_KEY) for row in pdf.rows):
            rounds = _team_rounds(pdf, warnings)
        elif kind == "RL":
            rounds = _competition_rounds(pdf, warnings, descending)
        else:
            rounds = _simple_rounds(pdf, descending, warnings)
        remarks = _remarks_by_bib(pdf)
        for round_number, (source, round_rows, start_list) in enumerate(rounds, start=1):
            jump_number += 1
            for start_order, values in enumerate(round_rows, start=1):
                row = {key: values.get(key) for key in RANGLISTEN_COLUMNS}
                row["Start_Order"] = start_order
                row["JumpID"] = f"{competition} {jump_number:02d}{ROUND_TYPES[kind]}"
                row["Source_SL"] = start_list
                row["PDF"] = source
                if row.get("Status") in DSQ_CODES:
                    row["DSQ_Reason"] = dsq_reason(remarks.get(row.get("Bib")), round_number)
                # Competition: RL1 holds round 1 (DG 1), RL round 2 (DG 2).
                row[ROUND_KEY] = round_number
                rows.append(row)
    return drop_duplicate_rounds(rows, warnings), warnings


# A round printed twice (FIS published the same results under two codexes,
# e.g. RLT and RLT1, or RL as RTRIA): the jumps of both rounds are the same.
JUMP_KEY_FIELDS = ("Name", "Distance", "Speed", "Distance Points", "Judge Points", "Wind", "Round Total")
ROUND_PRIORITY = "WQTP"  # keep the competition before qualification, training, trial round
MIN_DUPLICATE_JUMPS = 5
DUPLICATE_SHARE = 0.8


def jump_keys(rows: Iterable[dict[str, Any]]) -> set[tuple]:
    """Keys of the jumps (rows with a distance) of a round."""
    return {
        (" ".join(str(row.get("Name") or "").upper().split()), *(row.get(key) for key in JUMP_KEY_FIELDS[1:]))
        for row in rows if row.get("Distance") is not None
    }


def duplicate_rounds(rounds: dict[str, set[tuple]]) -> dict[str, str]:
    """{JumpID dropped: JumpID kept} of the rounds (JumpID: jump_keys, in
    jump order) whose jumps are those of another round (at least
    MIN_DUPLICATE_JUMPS and DUPLICATE_SHARE of the smaller round); the round
    of the lower type (ROUND_PRIORITY), else not of a mixed event (gender A),
    else the later one, is dropped."""
    def rank(item):
        index, jump_id = item
        kind = jump_id[-1:]
        mixed = competition_type(jump_id)[0] == "A"  # a mixed round in a women's event too: keep it in A
        return (ROUND_PRIORITY.index(kind) if kind in ROUND_PRIORITY else len(ROUND_PRIORITY), not mixed, index)

    dropped: dict[str, str] = {}
    kept_by_key: dict[tuple, list[str]] = {}  # jump -> kept rounds with it
    for _index, jump_id in sorted(enumerate(rounds), key=rank):
        keys = rounds[jump_id]
        shared = Counter(other for key in keys for other in kept_by_key.get(key, ()))
        twin = next((other for other, count in shared.most_common()
                     if count >= max(MIN_DUPLICATE_JUMPS, DUPLICATE_SHARE * min(len(keys), len(rounds[other])))), None)
        if twin is None:
            for key in keys:
                kept_by_key.setdefault(key, []).append(jump_id)
        else:
            dropped[jump_id] = twin
    return dropped


def drop_duplicate_rounds(rows: list[dict[str, Any]], warnings: list[str]) -> list[dict[str, Any]]:
    """The rows without the rounds printed twice (see duplicate_rounds)."""
    rounds: dict[str, list] = {}
    for row in rows:
        rounds.setdefault(row.get("JumpID"), []).append(row)
    dropped = duplicate_rounds({jump_id: jump_keys(group) for jump_id, group in rounds.items()})
    for jump_id, twin in dropped.items():
        warnings.append(f"Ranglisten: {jump_id} ({rounds[jump_id][0].get('PDF')}) left out, "
                        f"same jumps as {twin} ({rounds[twin][0].get('PDF')}).")
    return [row for row in rows if row.get("JumpID") not in dropped]


def _remarks_by_bib(pdf: PdfResults) -> dict[Any, str]:
    """Remarks of the result rows by bib (RL before RL1), as printed next
    to the name (without the rule text of the legend)."""
    remarks: dict[Any, str] = {}
    for row in [*pdf.rows, *(pdf.first_round_rows or [])]:
        text = row.get(PRINTED_REMARKS) or row.get("Remarks")
        if text and row.get("Bib") is not None:
            remarks.setdefault(row["Bib"], str(text))
    return remarks


ROUND_MARK = re.compile(r"\b([1-4])(?:st|nd|rd|th) round\b:?\s*", re.I)


def dsq_reason(remarks: str | None, number: int) -> str | None:
    """Reason of a disqualification in round number: the remarks printed
    next to the name ('SCE C 4.4.1 (+15mm)', with the rule text of the
    legend when printed). '1st round: ...' / '2nd round: ...' choose the
    round; YC / RC (yellow, red card) stay in front."""
    text = " ".join(str(remarks or "").split())
    if not text:
        return None
    card = re.match(r"^(YC|RC)\b\s*", text)
    if card:
        text = text[card.end():]
    parts = ROUND_MARK.split(text)
    general = parts[0].strip()
    by_round = {int(parts[index]): parts[index + 1].strip() for index in range(1, len(parts) - 1, 2)}
    reason = by_round.get(number) or general or next(iter(by_round.values()), "")
    reason = re.sub(r"\s*\bDNS\b.*$", "", reason).strip()  # '1st round: SCE4 Suit DNS 2nd round'
    if card and reason:
        reason = f"{card[1]} {reason}"
    return reason or None


def write_ranglisten_sheet(workbook: Workbook, rows: list[dict[str, Any]]) -> None:
    worksheet = workbook.create_sheet(SHEET_NAME, 1)
    for column, key in enumerate(RANGLISTEN_COLUMNS, start=1):
        cell = worksheet.cell(row=1, column=column, value=RANGLISTEN_HEADERS.get(key, key))
        cell.font = Font(bold=True)
        cell.fill = HEADER_FILL
        cell.alignment = Alignment(horizontal="center")
        worksheet.column_dimensions[cell.column_letter].width = {
            "Name": 26, "Club": 30, "Date of Birth": 12, "Status": 13, "DSQ_Reason": 30, "JumpID": 38,
            "Date": 11, "Source_SL": 16, "PDF": 16, "FIS_Code": 10, "Ski Brand": 16, "Start_Order": 10,
        }.get(key, 9)
    for row_number, values in enumerate(rows, start=2):
        for column, key in enumerate(RANGLISTEN_COLUMNS, start=1):
            value = values.get(key)
            if value is None:
                if key == "FIS_Code":
                    worksheet.cell(row=row_number, column=column).fill = EMPTY_FILL
                continue
            cell = worksheet.cell(row=row_number, column=column, value=value)
            number_format = {"Date": DATE_FORMAT, "Time": TIME_FORMAT}.get(key) or NUMBER_FORMATS.get(key)
            if number_format:
                cell.number_format = number_format
    worksheet.freeze_panes = "D2"
    worksheet.auto_filter.ref = worksheet.dimensions


def competition_file_name(values: Sequence[dict[str, Any]], hill_ids: dict[str, str] | None = None) -> str:
    """Return e.g. '2026-09-13 M FC Einsiedeln HS117' from the Daten values.

    hill_ids maps the hill of the PDFs ('Lake Placid/ORDA HS128') to its
    SchanzenID in Liste_Schanzen_ID ('Lake Placid HS128')."""
    if not values:
        raise RanglistenError("no PDFs for the file name.")
    dates = [value.get("Datum") for value in values]
    if any(not isinstance(day, date) for day in dates):
        raise RanglistenError("date missing in a PDF.")

    def single(key: str) -> Any:
        found = {value.get(key) for value in values}
        if len(found) != 1 or None in found:
            raise RanglistenError(f"'{key}' is not the same in all PDFs: {sorted(map(str, found))}")
        return found.pop()

    title = " ".join(str(single("Titel")).upper().split())
    code = next((code for pattern, code in COMPETITION_CODES if pattern.search(title)), None)
    if code is None:
        raise RanglistenError(f"unknown competition type '{title}'.")
    gender = GENDER_CODES.get(str(single("Gender")).upper())
    if gender is None:
        raise RanglistenError(f"unknown gender '{single('Gender')}'.")
    place = re.sub(r"\s*\([A-Z]{3}\)\s*$", "", str(single("Place"))).strip()
    hill_size = single("Hill Size")
    hill_size = int(hill_size) if float(hill_size).is_integer() else hill_size
    hill = f"{place} HS{hill_size}"
    hill = (hill_ids or {}).get(hill, hill)
    name = f"{max(dates).isoformat()} {gender} {code} {hill}"
    if re.search(r'[<>:"/\\|?*]', name):
        raise RanglistenError(f"invalid file name '{name}'.")
    return name
