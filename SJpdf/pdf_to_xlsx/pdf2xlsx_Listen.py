"""Check jumpers and hills against SJ-Listen.xlsm.

- FIS_Code (header row with 'FISpage_Code'): one row per athlete and FIS
  code with NSA, surname, first name, gender (M/W), date of birth, birth
  year and club as on FIS. Substitute codes from 900000 on stand for
  athletes without FIS code. A jumper of the sheet Ranglisten is found by
  his FIS code (FIS results page), else by his name (spelled as in the PDF
  or otherwise, see SjListen.fis_code_of_name).
- Liste_Schanzen_ID (header row with 'SchanzenID'): the hill of each PDF
  ('Einsiedeln HS117', built from Place and Hill Size) is looked up in the
  column SchanzenID_pdf (spelling of the PDFs) and gives the SchanzenID
  (name of the hill, used for the file and competition name) and the value
  'Pts / Gate für DGW'.

The workbook is only read (openpyxl, cached values of formulas), so it may be
open in Excel.

The same lists can come from the SIE database instead (a path ending in .db,
tables jumper, jumper_alias, hill, hill_alias; see SJweb): the way to work
without Excel. The default source: the environment variable SJ_LISTEN (a
.xlsm or a .db); else the SIE database once the lists are kept there (meta
lists_master = 'db', set when a list is edited on the page); else
SJ-Listen.xlsm of the data folder.
"""

from __future__ import annotations

import difflib
import os
import re
import sqlite3
import sys
import unicodedata
import warnings
from dataclasses import dataclass, field
from datetime import date, datetime
from pathlib import Path
from typing import Any, Iterable

from openpyxl import load_workbook

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from sj_paths import DATA_DIRECTORY  # noqa: E402


def sie_database() -> Path:
    """The SIE database (SJweb/sie/paths.py): SIE_DB, else the place of the platform."""
    configured = os.environ.get("SIE_DB", "").strip()
    if configured:
        return Path(configured).expanduser()
    return Path(r"C:\SJdata\sie.db") if sys.platform.startswith("win") else Path("/var/lib/sie/sie.db")


def default_listen_file() -> Path:
    """SJ_LISTEN; else the SIE database when the lists are kept there; else SJ-Listen.xlsm."""
    configured = os.environ.get("SJ_LISTEN", "").strip()
    if configured:
        return Path(configured).expanduser()
    database = sie_database()
    if database.is_file():
        try:
            connection = sqlite3.connect(f"file:{database.as_posix()}?mode=ro", uri=True)
            try:
                row = connection.execute("SELECT value FROM meta WHERE key = 'lists_master'").fetchone()
            finally:
                connection.close()
            if row and row[0] == "db":
                return database
        except sqlite3.Error:
            pass
    return DATA_DIRECTORY / "SJ-Listen.xlsm"


SJ_LISTEN_FILE = default_listen_file()
JUMPER_SHEET = "FIS_Code"
JUMPER_KEY = "FISpage_Code"
HILL_SHEET = "Liste_Schanzen_ID"
ALIAS_SHEET = "SpringerID"  # other names of a jumper: JumperID ('AUT EDER LISA') -> FIS_Code
DGW_HEADER = "Pts / Gate für DGW"
COUNTRY_SUFFIX = re.compile(r"\s*\([A-Z]{3}\)\s*$")


class ListenError(ValueError):
    """Raised when SJ-Listen.xlsm or one of its lists cannot be read."""


def _key(text: Any) -> str:
    """Compare names without case and repeated spaces."""
    return " ".join(str(text or "").split()).casefold()


@dataclass(frozen=True)
class Jumper:
    fis_code: int
    name: str  # 'SURNAME First name', as in the PDFs
    nsa: str
    gender: str | None = None  # 'M' or 'F' (W in the sheet)
    dob: Any = None
    year: Any = None  # column FISpage_JG
    club: str | None = None
    label: str | None = None  # column JumperID: 'AUT DOELDERER Erik (7644)'


@dataclass
class SjListen:
    hill_dgw: dict[str, Any] = field(default_factory=dict)
    jumpers: list[Jumper] = field(default_factory=list)
    hills: dict[str, str] = field(default_factory=dict)  # key -> SchanzenID as written
    # Sheet SpringerID: other names of a jumper ('AUT EDER LISA' -> 7183, FETTNER Lisa).
    aliases: dict[str, set] = field(default_factory=dict)
    # Sheet SpringerID, JumperID 'FIS 7863': a second FIS code of a jumper
    # (FIS listed him twice) -> the FIS code of the sheet FIS_Code (7862).
    replaced: dict[int, int] = field(default_factory=dict)
    _by_code: dict[int, Jumper] = field(default_factory=dict, repr=False)
    _by_name: dict[tuple, set] = field(default_factory=dict, repr=False)
    _by_word: dict[str, list] = field(default_factory=dict, repr=False)
    _name_codes: dict[tuple, Any] = field(default_factory=dict, repr=False)
    _nations: set = field(default_factory=set, repr=False)

    def _index(self) -> None:
        if self._by_code or not self.jumpers:
            return
        for jumper in self.jumpers:
            self._by_code.setdefault(jumper.fis_code, jumper)
            self._by_name.setdefault((_key(jumper.name), _nsa(jumper.nsa)), set()).add(jumper.fis_code)
            for word in {w for variant in _name_variants(jumper.name) for w in variant}:
                self._by_word.setdefault(word, []).append(jumper)
        self._nations = {_nsa(j.nsa) for j in self.jumpers if _real_fis_code(j.fis_code) is not None} - {""}

    def by_fis_code(self, fis_code: Any) -> Jumper | None:
        """The jumper of a FIS code (also of a second FIS code, see replaced)."""
        self._index()
        code = self.fis_code(fis_code)
        return self._by_code.get(code) if code is not None else None

    def fis_code(self, fis_code: Any) -> int | None:
        """The FIS code as a number; a second FIS code of a jumper replaced
        by the code of the sheet FIS_Code ('FIS 7863' in SpringerID -> 7862)."""
        code = _code(fis_code)
        return self.replaced.get(code, code) if code is not None else None

    def fis_code_of_name(
        self, name: Any, nsa: Any, dob: Any = None, day: Any = None, club: Any = None, youth: bool = False,
    ) -> int | None:
        """The FIS code of the jumper of this name, or None when no or
        several codes fit. A real FIS code comes first; a substitute code
        (900000 and up) only when no real one fits.

        The name and NSA as listed first; then a name spelled otherwise:
        accents and umlauts ('DÖLDERER' / 'DOELDERER'), text before the
        surname ('ohne IMHOF Mauro'), swapped names ('PREMEK MIKA'), marks
        ('MIYAJIMA Ringo*'), cut or more first names ('IRASCHKO STOLZ D',
        'CHERVET Jules-Lucien'), initials ('SUNDAL KE') and an NSA no jumper
        with real FIS code has ('LAD', 'NAT', 'MIX', empty); ROC, RSF, RPC and OAR
        are RUS. Then first names
        transcribed otherwise ('KUSTOVA Alexandra' / 'Aleksandra', 'KIM
        Hyun-Ki' / 'Hyunki') and a second surname ('HOFER-ZAUNER Michael'),
        with the same NSA. Last the same name under another NSA (the jumper
        changed nation: 'TOROK Eduard' ROU / HUN). Last of all another name
        of the jumper in the sheet SpringerID (NSA and the first 6 letters of
        the first two names: 'AUT EDER LISA' for FETTNER Lisa, 'noNSA' (or 'ZZZ') for any
        NSA; 'FIS 7863' -> 7862: a second FIS code of the jumper).

        A date of birth (dob) of the PDF must fit the date of birth or birth
        year in the sheet. Several jumpers of one name ('OJALA Juho', 1995
        and 2006) are told apart by the date of birth, the club and the age
        on the day of the competition (day; youth: a youth competition)."""
        key = (str(name or ""), str(nsa or ""), str(_as_date(dob) or ""), str(_as_date(day) or ""),
               _key(club), youth)
        if key not in self._name_codes:
            self._name_codes[key] = self._find_fis_code(name, nsa, _as_date(dob), _as_date(day), club, youth)
        return self._name_codes[key]

    def _find_fis_code(self, name: Any, nsa: Any, dob, day, club, youth: bool) -> int | None:
        self._index()
        exact = [self._by_code[code] for code in self._by_name.get((_key(name), _nsa(nsa)), set())]
        if len(exact) == 1:
            return exact[0].fis_code
        if exact:
            return self._pick(exact, dob, day, club, youth)
        variants = _name_variants(_without_prefix(name))
        candidates = [j for j in {id(j): j for variant in variants for word in variant
                                  for j in self._by_word.get(word, [])}.values() if _fits_dob(j, dob)]
        same = [jumper for jumper in candidates if _same_person(variants, jumper.name)]
        similar = [jumper for jumper in candidates if _similar_person(variants, jumper.name)]
        real_nsa = _nsa(nsa) in self._nations  # not 'LAD', 'NAT', 'MIX' (mixed teams), empty
        steps = (
            [jumper for jumper in same if not real_nsa or _nsa(jumper.nsa) == _nsa(nsa)],
            [jumper for jumper in similar if not real_nsa or _nsa(jumper.nsa) == _nsa(nsa)],
            same if real_nsa else [],  # the jumper changed nation
        )
        for fitting in steps:
            real = [jumper for jumper in fitting if _real_fis_code(jumper.fis_code) is not None]
            fitting = real or fitting
            if len({jumper.fis_code for jumper in fitting}) == 1:
                return fitting[0].fis_code
            if fitting:
                return self._pick(fitting, dob, day, club, youth)
        return self._alias_code(name, nsa, dob)

    def _alias_code(self, name: Any, nsa: Any, dob) -> int | None:
        """The FIS code of another name of the jumper (sheet SpringerID); the
        entry is set by hand, so the birth year of the PDF must fit, not the
        day (a PDF with 2002-02-25 for 2002-05-25)."""
        words = _alias_words(name)
        if len(words) < 2:
            return None
        for nation in dict.fromkeys((_nsa(nsa).upper(), str(nsa or "").strip().upper(), "NONSA", "ZZZ")):
            codes = self.aliases.get(f"{nation} {words[0]} {words[1]}", set())
            codes = {code for code in codes if self.by_fis_code(code) is None
                     or dob is None or _year(self._by_code[code]) in (None, dob.year)}
            real = {code for code in codes if _real_fis_code(code) is not None}
            codes = real or codes
            if len(codes) == 1:
                return next(iter(codes))
        return None

    @staticmethod
    def _pick(jumpers: list, dob, day, club, youth: bool) -> int | None:
        """One of several jumpers of the same name: by date of birth, club,
        then the age on the competition day; None when still in doubt."""
        jumpers = list({jumper.fis_code: jumper for jumper in jumpers}.values())
        tests = (
            lambda j: dob is not None and _as_date(j.dob) == dob,
            lambda j: dob is not None and _year(j) == dob.year,
            lambda j: bool(club) and bool(j.club) and _plain_words(club, True) == _plain_words(j.club, True),
            lambda j: day is not None and _year(j) is not None
            and MIN_AGE <= day.year - _year(j) <= (MAX_YOUTH_AGE if youth else MAX_AGE),
        )
        for test in tests:
            found = [jumper for jumper in jumpers if test(jumper)]
            if len(found) == 1:
                return found[0].fis_code
            if found:
                jumpers = found
        return None

    def has_hill(self, hill: str) -> bool:
        return _key(hill) in self.hill_dgw

    def dgw(self, hill: str) -> Any:
        return self.hill_dgw.get(_key(hill))

    def hill_id(self, hill: str | None) -> str | None:
        """SchanzenID (column SchanzenID) of a hill built from a PDF (column SchanzenID_pdf)."""
        return self.hills.get(_key(hill)) if hill else None


NO_NSA = "noNSA"  # NSA in the sheets of a jumper whose PDFs give none
SAME_NSA = {"roc": "rus", "rsf": "rus", "rpc": "rus", "oar": "rus",  # Russia under other names
            NO_NSA.lower(): "", "zzz": ""}  # sheet FIS_Code: the PDFs give no NSA (ZZZ: old form)


def _nsa(nsa: Any) -> str:
    """NSA to compare: Russia also as ROC, RSF, RPC, OAR; noNSA as none."""
    key = _key(nsa)
    return SAME_NSA.get(key, key)


def _alias_words(name: Any) -> list[str]:
    """First 6 letters of the first two names, as in the sheet SpringerID
    ('HOFER-ZAUNER Michael' -> ['HOFER-', 'MICHAE']), without accents."""
    text = unicodedata.normalize("NFKD", _without_prefix(name).upper()).encode("ascii", "ignore").decode()
    return [word[:6] for word in text.split()[:2]]


def _code(fis_code: Any) -> int | None:
    text = str(fis_code if fis_code is not None else "").strip()
    if text.endswith(".0"):
        text = text[:-2]
    return int(text) if text.isdigit() else None


FIRST_SUBSTITUTE_CODE = 900000  # codes from here on stand for jumpers without FIS code
UMLAUTS = str.maketrans({"Ä": "AE", "Ö": "OE", "Ü": "UE", "ä": "ae", "ö": "oe", "ü": "ue", "ß": "ss"})


def _real_fis_code(fis_code: Any) -> int | None:
    """The FIS code as a number, None for a substitute code (900000 and up)."""
    code = _code(fis_code)
    return code if code is not None and code < FIRST_SUBSTITUTE_CODE else None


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
    """Same words; or the same surname and first names cut short ('IRASCHKO
    STOLZ D', 'EHRENREICH Max' for Maximilian), one name more or less
    ('CHERVET Jules-Lucien' for CHERVET Jules) or initials ('SUNDAL KE' for
    SUNDAL Kristoffer Eriksen)."""
    for listed in (_plain_words(listed_name, False), _plain_words(listed_name, True)):
        for words in variants:
            if words == listed:
                return True
            if not words or not listed or words[0] != listed[0]:
                continue
            if len(words) == len(listed) and all(
                    a.startswith(b) or b.startswith(a) for a, b in zip(words[1:], listed[1:])):
                return True
            shorter, longer = sorted((words, listed), key=len)
            if len(shorter) >= 2 and longer[:len(shorter)] == shorter:
                return True
            if len(words) == 2 and len(words[1]) <= 3 and len(listed) > 2 and "".join(
                    word[0] for word in listed[1:]) == words[1]:
                return True
    return False


SIMILAR_FIRST_NAMES = 0.75  # difflib ratio: 'Alexandra' / 'Aleksandra', 'Dimitry' / 'Dmitriy'


def _similar_person(variants: list[list[str]], listed_name: Any) -> bool:
    """Same surname, first names transcribed otherwise ('KLIMOV Evgeniy' /
    'Evgenii', 'KIM Hyun-Ki' / 'Hyunki'); or one more surname with the same
    first names ('HOFER Michael' / 'HOFER-ZAUNER Michael')."""
    for listed in (_plain_words(listed_name, False), _plain_words(listed_name, True)):
        for words in variants:
            if len(words) < 2 or len(listed) < 2 or words[0] != listed[0]:
                continue
            shorter, longer = sorted((words, listed), key=len)
            if len(longer) == len(shorter) + 1 and any(
                    longer[:index] + longer[index + 1:] == shorter for index in range(1, len(longer) - 1)):
                return True  # second surname
            first, other = "".join(words[1:]), "".join(listed[1:])
            if difflib.SequenceMatcher(None, first, other).ratio() >= SIMILAR_FIRST_NAMES:
                return True
    return False


MIN_AGE, MAX_AGE, MAX_YOUTH_AGE = 11, 45, 21  # age of a jumper on the competition day


def _as_date(value: Any) -> date | None:
    if isinstance(value, datetime):
        return value.date()
    if isinstance(value, date):
        return value
    try:
        return date.fromisoformat(str(value)[:10]) if value else None
    except ValueError:
        return None


def _year(jumper: Jumper) -> int | None:
    born = _as_date(jumper.dob)
    if born is not None:
        return born.year
    try:
        return int(float(jumper.year)) if jumper.year else None
    except (TypeError, ValueError):
        return None


def _fits_dob(jumper: Jumper, dob: date | None) -> bool:
    """The date of birth of the PDF does not contradict the sheet."""
    if dob is None:
        return True
    born = _as_date(jumper.dob)
    if born is not None and (born.month, born.day) != (1, 1):
        return born == dob
    year = _year(jumper)
    return year is None or year == dob.year


def _without_prefix(name: Any) -> str:
    """Drop text before the surname (the first word in capitals):
    'ohne IMHOF Mauro' -> 'IMHOF Mauro', Cyrillic header text before the name."""
    words = str(name or "").split()

    def capitals(word: str) -> str:
        letters = re.sub(r"[^A-Za-zÀ-ž]", "", word)
        return letters if letters and letters == letters.upper() and not re.search(r"[А-яЁё]", word) else ""

    for index, word in enumerate(words):
        following = capitals(words[index + 1]) if index + 1 < len(words) else ""
        # 'D AGOSTINA Roberta' (FIS): a single capital before the surname belongs to it
        if len(capitals(word)) > 1 or (capitals(word) and len(following) > 1):
            return " ".join(words[index:])
    return str(name or "")


SHEET_HEADERS = ("FISpage_Code", "FISpage_NSA", "FISpage_Name", "FISpage_Vorname", "WISpage_Gender",
                 "FISpage_DoB", "FISpage_JG", "FISpage_Club")  # columns A:H of the sheet FIS_Code


def split_name(name: Any) -> tuple[str, str]:
    """'DEL BIANCO Lucrezia' -> ('DEL BIANCO', 'Lucrezia'): the words in
    capitals are the surname; a name only in capitals has the surname first
    ('OREL NEJC'); text before the surname is dropped ('ohne IMHOF Mauro')."""
    words = str(_without_prefix(name) or "").split()
    if len(words) > 1 and all(word == word.upper() for word in words):
        return words[0], " ".join(word.capitalize() for word in words[1:])
    count = 0
    while count < len(words) and re.sub(r"[^A-Za-zÀ-ž]", "", words[count]) == \
            re.sub(r"[^A-Za-zÀ-ž]", "", words[count]).upper():
        count += 1
    count = count or 1
    return " ".join(words[:count]), " ".join(words[count:])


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


def _add_alias(listen: SjListen, alias: Any, code: Any) -> None:
    """A row of the sheet SpringerID: 'FIS 7863' -> 7862 (second FIS code) or
    'AUT EDER LISA' -> 7183 (other name)."""
    code = _code(code)
    words = str(alias or "").split()
    if code and len(words) == 2 and words[0].upper() == "FIS" and _code(words[1]):
        listen.replaced[_code(words[1])] = code
    elif code and len(words) >= 3:
        nation = words[0].upper()
        key = " ".join([nation, *_alias_words(" ".join(words[1:3]))])
        listen.aliases.setdefault(key, set()).add(code)


def _jumper(code: int, nsa: Any, surname: Any, first_name: Any, gender: Any, dob: Any, year: Any,
            club: Any, label: Any) -> Jumper:
    surname = " ".join(str(surname or "").split())
    first_name = " ".join(str(first_name or "").split())
    gender = str(gender or "").strip().upper()
    return Jumper(
        code, " ".join(part for part in (surname, first_name) if part), str(nsa or "").strip(),
        {"W": "F"}.get(gender, gender) if gender in ("M", "W", "F") else None,
        dob, year, str(club).strip() if club else None, label,
    )


def read_sj_listen_db(path: Path) -> SjListen:
    """The lists from the SIE database (read-only): jumper, jumper_alias,
    hill and hill_alias, filled from SJ-Listen.xlsm or edited on the page."""
    if not path.is_file():
        raise ListenError(f"{path} nicht gefunden.")
    try:
        connection = sqlite3.connect(f"file:{path.as_posix()}?mode=ro", uri=True)
    except sqlite3.Error as error:
        raise ListenError(f"{path.name} kann nicht gelesen werden: {error}") from error
    try:
        listen = SjListen()
        for row in connection.execute(
            "SELECT fis_code, nsa, surname, firstname, gender, dob, birth_year, club, label "
            "FROM jumper ORDER BY rowid"
        ):
            if _code(row[0]) is not None:
                listen.jumpers.append(_jumper(_code(row[0]), *row[1:]))
        for alias, code in connection.execute("SELECT alias, fis_code FROM jumper_alias ORDER BY rowid"):
            _add_alias(listen, alias, code)
        # As the sheet: each spelling (row) with its own DGW value, in the order
        # of the rows (the first row of a SchanzenID gives its value).
        dgw = dict(connection.execute("SELECT hill_id, pts_gate_dgw FROM hill"))
        names = connection.execute(
            "SELECT name_pdf, hill_id, pts_gate_dgw FROM hill_alias ORDER BY rowid").fetchall()
        for name_pdf, hill_id, value in [*names, *((hill_id, hill_id, dgw[hill_id]) for hill_id in dgw)]:
            hill_id = " ".join(str(hill_id or "").split())
            for key in (name_pdf, hill_id):
                if key and hill_id:
                    listen.hill_dgw.setdefault(_key(key), value)
                    listen.hills.setdefault(_key(key), hill_id)
        if not listen.jumpers or not listen.hills:
            raise ListenError(f"{path.name}: keine Springer oder Schanzen in der Datenbank.")
        return listen
    except sqlite3.Error as error:
        raise ListenError(f"{path.name} kann nicht gelesen werden: {error}") from error
    finally:
        connection.close()


def read_sj_listen(path: Path) -> SjListen:
    """The lists of SJ-Listen.xlsm, or of the SIE database for a .db path."""
    path = Path(path)
    if path.suffix.lower() == ".db":
        return read_sj_listen_db(path)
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
        columns, rows = _table(workbook, JUMPER_SHEET, JUMPER_KEY)

        def value(row, *headers):
            for header in headers:
                column = columns.get(header)
                if column is not None and column < len(row):
                    return row[column]
            return None

        for row in rows:
            code = _code(value(row, "fispage_code"))
            if code is None:
                continue
            listen.jumpers.append(_jumper(
                code, value(row, "fispage_nsa"), value(row, "fispage_name"), value(row, "fispage_vorname"),
                value(row, "fispage_gender", "wispage_gender", "gender"), value(row, "fispage_dob"),
                value(row, "fispage_jg"), value(row, "fispage_club"), value(row, "jumperid"),
            ))

        if ALIAS_SHEET in workbook.sheetnames:
            columns, rows = _table(workbook, ALIAS_SHEET, "JumperID")
            code_column = columns.get("fis_code")
            for row in rows:
                if code_column is None or not row or len(row) <= code_column:
                    continue
                _add_alias(listen, row[columns["jumperid"]], row[code_column])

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
