"""Check jumpers and hills against SJ-Listen.xlsm.

- Liste_Springer_ID (table from the row with the header 'JumperID'): every
  jumper of the sheet Ranglisten must be listed. The JumperID is built by the
  rule from name and NSA of the PDF and looked up in the column JumperID_pdf
  (spelling of the PDFs, e.g. 'HAYBOE MICHAE' without NSA); the column
  JumperID gives the ID used (several PDF spellings, one jumper).
- Liste_Schanzen_ID (header row with 'SchanzenID'): the hill of each PDF
  ('Einsiedeln HS117', built from Place and Hill Size) is looked up in the
  column SchanzenID_pdf (spelling of the PDFs) and gives the SchanzenID
  (name of the hill, used for the file and competition name) and the value
  'Pts / Gate für DGW'.

The workbook is only read (openpyxl, cached values of formulas), so it may be
open in Excel.
"""

from __future__ import annotations

import re
import sys
import unicodedata
import warnings
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Iterable

from openpyxl import load_workbook

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from sj_paths import DATA_DIRECTORY  # noqa: E402


SJ_LISTEN_FILE = DATA_DIRECTORY / "SJ-Listen.xlsm"
JUMPER_SHEET = "Liste_Springer_ID"
HILL_SHEET = "Liste_Schanzen_ID"
DGW_HEADER = "Pts / Gate für DGW"
COUNTRY_SUFFIX = re.compile(r"\s*\([A-Z]{3}\)\s*$")


class ListenError(ValueError):
    """Raised when SJ-Listen.xlsm or one of its lists cannot be read."""


def _key(text: Any) -> str:
    """Compare names without case and repeated spaces."""
    return " ".join(str(text or "").split()).casefold()


@dataclass(frozen=True)
class Jumper:
    jumper_id: str
    name: str
    nsa: str
    fis_code: Any
    gender: str | None = None  # 'M' or 'F' (column Gender)
    pdf_id: str | None = None  # column JumperID_pdf (default: the JumperID)
    dob: Any = None
    year: Any = None  # column JG


@dataclass
class SjListen:
    jumper_ids: dict[tuple[str, str], str] = field(default_factory=dict)
    hill_dgw: dict[str, Any] = field(default_factory=dict)
    jumpers: list[Jumper] = field(default_factory=list)
    hills: dict[str, str] = field(default_factory=dict)  # key -> SchanzenID as written
    # JumperID_pdf -> JumperID where they differ ('HAYBOE MICHAE' -> 'AUT HAYBOE MICHAE').
    pdf_jumper_ids: dict[str, str] = field(default_factory=dict)
    _by_word: dict[str, list] = field(default_factory=dict, repr=False)
    _name_codes: dict[tuple, Any] = field(default_factory=dict, repr=False)
    _nations: set = field(default_factory=set, repr=False)

    def all_by_fis_code(self, fis_code: Any) -> list[Jumper]:
        """All entries with this FIS code (a name change may be listed twice)."""
        code = str(fis_code).strip()
        return [jumper for jumper in self.jumpers if str(jumper.fis_code).strip() == code]

    def by_fis_code(self, fis_code: Any) -> Jumper | None:
        found = self.all_by_fis_code(fis_code)
        return found[0] if found else None

    def jumper_id_of_fis_code(self, fis_code: Any, name: Any = None, nsa: Any = None) -> str | None:
        """JumperID of the entry with this FIS code and this name.

        A FIS code may have several entries (EDER Lisa / FETTNER Lisa, a new
        nation): the entry with the same name and NSA, else the same name,
        else the same name spelled otherwise ('DÖLDERER' / 'DOELDERER'),
        else the first entry."""
        found = self.all_by_fis_code(fis_code) if str(fis_code or "").strip() else []
        if len({jumper.jumper_id for jumper in found}) > 1 and name:
            variants = _name_variants(_without_prefix(name))
            for fits in (
                lambda j: _key(j.name) == _key(name) and _key(j.nsa) == _key(nsa),
                lambda j: _key(j.name) == _key(name),
                lambda j: _same_person(variants, j.name) and _key(j.nsa) == _key(nsa),
                lambda j: _same_person(variants, j.name),
            ):
                fitting = [jumper for jumper in found if fits(jumper)]
                if fitting:
                    return fitting[0].jumper_id
        return found[0].jumper_id if found else None

    def fis_code_of_jumper_id(self, jumper_id: Any) -> int | None:
        """The only FIS code of the entries with this JumperID, or None."""
        codes = {str(jumper.fis_code).strip() for jumper in self.by_jumper_id(str(jumper_id or ""))
                 if str(jumper.fis_code or "").strip().isdigit()} if jumper_id else set()
        return int(codes.pop()) if len(codes) == 1 else None

    def fis_code_of_name(self, name: Any, nsa: Any) -> int | None:
        """The FIS code of a listed jumper whose name is spelled otherwise in
        the PDF, or None when no or several codes fit. A real FIS code comes
        first; a substitute code (900001 and up) only when no real one fits.

        Accents and umlauts ('DÖLDERER' / 'DOELDERER'), text before the
        surname ('ohne IMHOF Mauro'), swapped names ('PREMEK MIKA'), marks
        ('MIYAJIMA Ringo*'), cut first names ('IRASCHKO STOLZ D') and an NSA
        no jumper with real FIS code has ('PLO', 'LAD', empty) are ignored."""
        key = (str(name or ""), str(nsa or ""))
        if key not in self._name_codes:
            self._name_codes[key] = self._find_fis_code(name, nsa)
        return self._name_codes[key]

    def _find_fis_code(self, name: Any, nsa: Any) -> int | None:
        if not self._by_word:
            for jumper in self.jumpers:
                if str(jumper.fis_code if jumper.fis_code is not None else "").strip().isdigit():
                    for word in {w for variant in _name_variants(jumper.name) for w in variant}:
                        self._by_word.setdefault(word, []).append(jumper)
            self._nations = {_key(jumper.nsa) for jumper in self.jumpers
                             if _real_fis_code(jumper.fis_code) is not None} - {""}
        variants = _name_variants(_without_prefix(name))
        candidates = {id(j): j for variant in variants for word in variant for j in self._by_word.get(word, [])}
        fitting = [jumper for jumper in candidates.values() if _same_person(variants, jumper.name)]
        if _key(nsa) in self._nations:  # a real NSA must fit; not 'PLO', 'LAD', 'NAT', empty
            fitting = [jumper for jumper in fitting if _key(jumper.nsa) == _key(nsa)]
        real = {_real_fis_code(jumper.fis_code) for jumper in fitting} - {None}
        codes = real or {int(str(jumper.fis_code).strip()) for jumper in fitting}
        return codes.pop() if len(codes) == 1 else None

    def jumper_id(self, name: Any, nsa: Any) -> str | None:
        return self.jumper_ids.get((_key(name), _key(nsa)))

    def by_jumper_id(self, jumper_id: str) -> list[Jumper]:
        return [jumper for jumper in self.jumpers if _key(jumper.jumper_id) == _key(jumper_id)]

    def resolve(self, name: Any, nsa: Any) -> tuple[str | None, str | None]:
        """JumperID of an athlete of a PDF: (JumperID, problem).

        The ID is built by the rule from NSA and name and looked up in the
        list. It is only accepted when a listed jumper with this ID has the
        same surname (first word); 'AUT STEINA SIMON' for STEINBERGER Simon is
        not STEINACHER Simon. When the rule ID is not listed, name and NSA are
        looked up (special IDs such as 'ITA DEL LUCREZ').
        """
        exact = self.jumper_id(name, nsa)
        if exact is not None:  # name and NSA listed: 'DESCOMBES SEVOIE Louison'
            return exact, None
        rule_id = proposed_jumper_id(name, nsa)
        alias = self.pdf_jumper_ids.get(_key(rule_id))
        if alias is not None:  # other spelling of the PDFs (column JumperID_pdf)
            return alias, None
        listed = [jumper for jumper in self.by_jumper_id(rule_id) if not _other_third_word(jumper.name, name)]
        if any(_first_word(jumper.name) == _first_word(name) for jumper in listed):
            return listed[0].jumper_id, None
        # 'CHERVET Jules-Lucien' is listed as 'CHERVET Jules' (FRA CHERVE JULES).
        short_name = " ".join(word.split("-")[0] for word in str(name or "").split())
        short = [j for j in self.by_jumper_id(proposed_jumper_id(short_name, nsa))
                 if _first_word(j.name) == _first_word(name) and not _other_third_word(j.name, name)]
        if short and not listed:
            return short[0].jumper_id, None
        initials = self._by_initials(name, nsa)
        if initials is not None and not listed:
            return initials, None
        if listed:
            others = ", ".join(f"{jumper.name} ({jumper.nsa})" for jumper in listed)
            return None, f"JumperID '{rule_id}' gehört in Liste_Springer_ID zu {others}"
        special = self.jumper_id(name, nsa)
        if special is not None:
            return special, None
        return None, f"JumperID '{rule_id}' fehlt in Liste_Springer_ID"

    def _by_initials(self, name: Any, nsa: Any) -> str | None:
        """Olympic lists print first names as initials: 'SUNDAL KE' is
        SUNDAL Kristoffer Eriksen, 'SCHARFENBERG AF' SCHARFENBERG Anna-Fay.
        Only a single listed jumper of the nation must fit."""
        words = str(name or "").split()
        if len(words) != 2 or not re.fullmatch(r"[A-Z]{1,3}", words[1]):
            return None
        found = [
            jumper for jumper in self.jumpers
            if _key(jumper.nsa) == _key(nsa) and _first_word(jumper.name) == _first_word(name)
            and "".join(part[0] for part in re.split(r"[\s-]+", " ".join(jumper.name.split()[1:])) if part).upper()
            == words[1]
        ]
        ids = {jumper.jumper_id for jumper in found}
        return ids.pop() if len(ids) == 1 else None

    def has_hill(self, hill: str) -> bool:
        return _key(hill) in self.hill_dgw

    def dgw(self, hill: str) -> Any:
        return self.hill_dgw.get(_key(hill))

    def hill_id(self, hill: str | None) -> str | None:
        """SchanzenID (column SchanzenID) of a hill built from a PDF (column SchanzenID_pdf)."""
        return self.hills.get(_key(hill)) if hill else None


ID_LETTERS = 6  # letters taken from the first and the second word of the name


def proposed_jumper_id(name: Any, nsa: Any) -> str:
    """JumperID by the rule of Liste_Springer_ID: NSA, then the first six
    letters of the first and of the second word of the name.

    'ACHLEITNER Alexander' (AUT) -> 'AUT ACHLEI ALEXAN'.
    """
    words = str(name or "").split()
    parts = [str(nsa or "").strip().upper()] + [word[:ID_LETTERS].upper() for word in words[:2]]
    return " ".join(part for part in parts if part)


def _other_third_word(listed_name: Any, name: Any) -> bool:
    """Both names have a third word and it differs: the rule ID (first two
    words) is the same, but another jumper ('DESCOMBES SEVOIE Vincent' /
    'DESCOMBES SEVOIE Louison')."""
    listed_words, words = str(listed_name or "").casefold().split(), str(name or "").casefold().split()
    if len(listed_words) < 3 or len(words) < 3:
        return False
    # 'DRECEA Robert Cosm' (cut in the PDF) is 'DRECEA Robert Cosmin'
    return not (listed_words[2].startswith(words[2]) or words[2].startswith(listed_words[2]))


FIRST_SUBSTITUTE_CODE = 900001  # codes from here on are given to jumpers without FIS code
UMLAUTS = str.maketrans({"Ä": "AE", "Ö": "OE", "Ü": "UE", "ä": "ae", "ö": "oe", "ü": "ue", "ß": "ss"})


def _real_fis_code(fis_code: Any) -> int | None:
    """The FIS code as a number, None for a substitute code (900001 and up)."""
    text = str(fis_code if fis_code is not None else "").strip()
    return int(text) if text.isdigit() and int(text) < FIRST_SUBSTITUTE_CODE else None


def _plain_words(name: Any, umlauts: bool) -> list[str]:
    """'DÖLDERER Erik*' -> ['dolderer', 'erik'] (umlauts: ['doelderer', 'erik'])."""
    text = str(name or "")
    if umlauts:
        text = text.translate(UMLAUTS)
    text = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z ]", " ", text.casefold()).split()


def _name_variants(name: Any) -> list[list[str]]:
    """Word lists a name is compared by: without accents, with ä -> ae, and
    the first word last ('PREMEK MIKA' is MIKA Premek)."""
    variants = []
    for umlauts in (False, True):
        words = _plain_words(name, umlauts)
        for variant in (words, words[1:] + words[:1]):
            if variant and variant not in variants:
                variants.append(variant)
    return variants


def _same_person(variants: list[list[str]], listed_name: Any) -> bool:
    """Same words, or the same surname and first names cut short
    ('IRASCHKO STOLZ D', 'EHRENREICH Max' for Maximilian)."""
    for listed in (_plain_words(listed_name, False), _plain_words(listed_name, True)):
        for words in variants:
            if words == listed:
                return True
            if len(words) == len(listed) and words[0] == listed[0] and all(
                    a.startswith(b) or b.startswith(a) for a, b in zip(words[1:], listed[1:])):
                return True
    return False


def _without_prefix(name: Any) -> str:
    """Drop text before the surname (the first word in capitals):
    'ohne IMHOF Mauro' -> 'IMHOF Mauro', Cyrillic header text before the name."""
    words = str(name or "").split()
    for index, word in enumerate(words):
        letters = re.sub(r"[^A-Za-zÀ-ž]", "", word)
        if len(letters) > 1 and letters == letters.upper() and not re.search(r"[А-яЁё]", word):
            return " ".join(words[index:])
    return str(name or "")


def _first_word(name: Any) -> str:
    words = str(name or "").split()
    return words[0].casefold() if words else ""


def hill_name(place: Any, hill_size: Any) -> str | None:
    """'Einsiedeln (SUI)', 117 -> 'Einsiedeln HS117' (the SchanzenID)."""
    if not place or hill_size is None:
        return None
    if isinstance(hill_size, float) and hill_size.is_integer():
        hill_size = int(hill_size)
    return f"{COUNTRY_SUFFIX.sub('', str(place)).strip()} HS{hill_size}"


def _table(workbook, sheet_name: str, key_header: str) -> tuple[dict[str, int], Iterable]:
    """Return ({header: column index}, data rows) of the list in a sheet."""
    if sheet_name not in workbook.sheetnames:
        raise ListenError(f"Sheet {sheet_name} fehlt in {SJ_LISTEN_FILE.name}.")
    rows = workbook[sheet_name].iter_rows(values_only=True)
    for row in rows:
        if row and any(_key(value) == _key(key_header) for value in row):
            # Headers may contain line breaks ('Pts / Gate \nfür DGW').
            columns = {_key(value): index for index, value in enumerate(row) if value}
            return columns, rows
    raise ListenError(f"Spalte {key_header} fehlt im Sheet {sheet_name}.")


def read_sj_listen(path: Path) -> SjListen:
    if not path.is_file():
        raise ListenError(f"{path} nicht gefunden.")
    try:
        with warnings.catch_warnings():
            # openpyxl warns about print areas and data validation of the xlsm.
            warnings.simplefilter("ignore", UserWarning)
            workbook = load_workbook(path, read_only=True, data_only=True)
    except OSError as error:
        raise ListenError(f"{path.name} kann nicht gelesen werden: {error}") from error
    try:
        listen = SjListen()
        columns, rows = _table(workbook, JUMPER_SHEET, "JumperID")
        for needed in ("name", "nsa"):
            if needed not in columns:
                raise ListenError(f"Spalte {needed.capitalize()} fehlt im Sheet {JUMPER_SHEET}.")
        def value(row, header):
            column = columns.get(header)
            return row[column] if column is not None and column < len(row) else None

        for row in rows:
            jumper_id = " ".join(str(value(row, "jumperid") or "").split())
            if jumper_id:
                pdf_id = " ".join(str(value(row, "jumperid_pdf") or "").split()) or jumper_id
                if _key(pdf_id) != _key(jumper_id):
                    listen.pdf_jumper_ids.setdefault(_key(pdf_id), jumper_id)
                key = (_key(value(row, "name")), _key(value(row, "nsa")))
                listen.jumper_ids.setdefault(key, jumper_id)
                gender = value(row, "gender")
                listen.jumpers.append(Jumper(
                    jumper_id,
                    str(value(row, "name") or ""),
                    str(value(row, "nsa") or ""),
                    value(row, "fis_code"),
                    str(gender).strip().upper() if gender else None,
                    pdf_id, value(row, "dob"), value(row, "jg"),
                ))

        columns, rows = _table(workbook, HILL_SHEET, "SchanzenID")
        dgw_column = columns.get(_key(DGW_HEADER))
        if dgw_column is None:
            raise ListenError(f"Spalte '{DGW_HEADER}' fehlt im Sheet {HILL_SHEET}.")
        # SchanzenID_pdf: the hill as built from a PDF ('Lake Placid/ORDA HS128');
        # SchanzenID: the name used for it (several PDF spellings, one hill).
        id_column = columns["schanzenid"]
        pdf_column = columns.get("schanzenid_pdf")
        for row in rows:
            if not row or len(row) <= id_column:
                continue
            hill_id = " ".join(str(row[id_column] or "").split())
            pdf_id = row[pdf_column] if pdf_column is not None and len(row) > pdf_column else None
            for key in (pdf_id, hill_id):
                if key and hill_id:
                    listen.hill_dgw.setdefault(_key(key), row[dgw_column])
                    listen.hills.setdefault(_key(key), hill_id)
        return listen
    finally:
        workbook.close()
