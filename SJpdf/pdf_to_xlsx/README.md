# FIS PDF to Excel

`pdf2xlsx.bat` reads matching FIS result PDFs directly from `pdf` in the
SJpdf data folder (see the main `SJpdf/README.md`). Subfolders, including
archived event folders, are not searched. It creates `latest event.xlsx` in the
same data folder.
Only files named like
`2027JP0372RL`, `2027JP0372RLT` (also `RLT1`, `RLT2`, ... for several
official trainings), `2027JP0372RLQ`, or `2027JP0372RTRIA`
(with a `.pdf` extension) are processed. Other PDF types are ignored.

Supported layouts: Swiss Timing (World Cup, Grand Prix, COC, also the
older layout of 2023-2025 without bold print), EWOXX and the layouts of
local organisers with mixed-case headers (`Rank`, `Bib`, `NOC Code`), tables
without row lines, two tables side by side or one below the other, and
team events (team rows `GER - Germany` with their jumpers `8-1`, `8-2`, ...;
the jumpers get the nation of their team, `(W)`/`(M)` of mixed teams is
removed). PDFs without a `FIS ...` title (Alpen Cup, FESA games) are read
with their first title line.

- KO competitions (Four Hills): the qualification `RLQ` with its total column
  `Points`; in `RL`/`RL1` the pair winners and lucky losers (`*`, remark
  `Lucky Loser`) are ranked apart from the other losers (`Not Qualified`).
  The Four Hills standings (`...4H.pdf`) are not read.
- Olympic Games / Youth Olympic Games: header labels at slightly different
  heights, names without bold print (`DESCHWANDEN` / `Gregor` on two lines,
  initials such as `SUNDAL KE`).
- WinSpringen lists of DSV organisers (Alpen Cup, FESA, OPA in Germany,
  printed with "Microsoft Print to PDF"): German columns (`Rang`, `StNr`,
  `Weite`, `W-N.`, `H-N.`, `Luke`, `G-N.`, `T-N.`), two lines per athlete
  (round 1 with name, round 2 with club and nation), training lists with
  speed/distance ranks (equal values share a rank without gap), age groups
  (`Boys, 64.0 m Schanze`) ranked apart, DNS/DSQ lists, empty distance or
  wind points counted as 0. Date from `15.03.2026`, `26th October 2024` or
  the print date `Erstellt am`. Team lists of WinSpringen are not supported.
- Swiss Timing until 2023: labels `Rk`, `Speed`, `Dist`, `DP`, `JP`, `Gate`,
  `Pts`, `m/s` in up to three header lines, round total and round rank below
  `Round` / `Points`; small hills without gate / wind columns (training:
  speed, distance and gate per round); `Prequalified` athletes of a
  qualification (remark `Prequalified`, no judges and total); start lists
  with `Name` one line above `Bib`. The gender is taken from the title lines
  (`Ladies`, `Girls`, `Boys`, `Mixed`); when a PDF names none, from the
  athletes found in the sheet `FIS_Code` (column Gender: M men, W women;
  mixed when at least a quarter belongs to the other gender), noted in
  `Notes`.
- A round never counts below 0 points (negative sum printed as `0.0`).
- Team events of Olympic Games, Youth Olympic Games and Junior World
  Championships: round lines above and below the name, name above the bib.
  A team start list without start order for the later groups only gives a
  warning; the rounds are then ordered by the team standings.
- FIS code by name: a double first name in the PDF (`CHERVET Jules-Lucien`)
  finds the listed `CHERVET Jules`; initials of Olympic lists (`SUNDAL KE`)
  find the only listed jumper with this surname and these initials.

The workbook contains the sheet `Daten`. Each supported PDF has its own column.
The first column contains general competition data, competition/weather
information for up to three rounds (including length), and the last-page
footer date, place, and codex. The competition information is written from
row 22; footer fields follow it at rows 52-54. The event date is stored as an
Excel date and displayed as `yyyy-mm-dd`. Unavailable individual fields are
left blank with a light red background. Each run removes all other sheets and
clears every column after column A in `Daten` before writing the current
results.

In addition, every processed PDF gets its own sheet named like the PDF
(for example `2027JP0281RLT`) with the result table (`pdf2xlsx_Resultate.py`).
There is one row per athlete, and every sheet has the same fixed columns:
rank, bib, name, NSA, U23, club, date of birth, status (Not Qualified, DSQ,
DNS, NPS), then per round speed (rank), distance (`Fall` for the fall mark `*`, rank), distance
points, judge marks A-E, judge points, gate (gate before a change and
`CoachReq` for the coach-request mark `©`), gate points, wind, wind points, round total and round
rank, then total and remarks. Fields a PDF does not contain stay empty.
Shared ranks (`=5.`) are stored as plain numbers.

Values are read with their position on the page, so empty cells never shift
values into another column. Each PDF is checked arithmetically (distance and
judge points, round totals, total, and all ranks). If a check fails or the
layout is unknown, the sheet only contains the reason (red tab), and the
converter prints a warning; no unchecked values are written. A swap of two
judges (A-E) cannot be detected by these checks.
An unreadable PDF does not stop the others: `Ranglisten` is built from the
readable PDFs (warning naming the others; without a readable RL1 or start
list the rounds are ordered as described below), and `Notes` shows below
`Anzahl PDFs` which PDFs were read and, in red, which were not. Row 13 of `Daten`
(`PDF readable`, below `Rangliste`) says `yes` or `no` for each PDF column. A PDF without
text (scan) is left out of `Daten` as well.

For a competition (`...RL.pdf`), the intermediate results after the first
round (`...RL1.pdf`, same folder) are read as well (some events name the
final results `...RL2.pdf` and have no RL, e.g. Lake Placid 2025, Wisla 2015:
then RL2 is read as the RL; an RL2 without a distance column is no ski
jumping list, e.g. the Nordic mixed team of the YOG 2020 with its
cross-country relay: then RL1 alone is the competition, one round with its
SLR1); they get their own sheet
and a column in `Daten`, both directly before the RL. The start lists of the
first round (`...SLR1.pdf`) and of the final round (`...SLRF.pdf`, else
`...SLR2.pdf`) get a sheet with start order, bib and name (sheet order SLR1,
RL1, SLRF, RL), as well as the start lists of a qualification (`...SLQ.pdf`)
and of a training (`...SLT.pdf`, `...SLT1.pdf` ...); they have no column in
`Daten`.

Hill size: read from the hill data of the PDF (`HILL SIZE HS / (95%) 140 m
(133 m)`, Swiss Timing 2015 `134 m / (127 m)`, 2016-2021 `HILL SIZE HS 140m`
without 95%, local organisers `Hill Size / 95 %: 105m /99m`, `Hill Size: 66`).
A PDF that prints none (WinSpringen lists of CHI Ruhpolding, CHI Harrachov)
gets the hill size of its codex in `hill_size_manual.csv` (`Codex;Hill
Size;Grund`, in this folder). A codex without results needs no entry.

The sheet `Ranglisten` (`pdf2xlsx_Ranglisten.py`) combines all rounds in jump
order. Its columns are the same on every run (it is loaded into a database
later): A `Rank`, B `Start_Order` (place in the start order of the round),
C:I athlete and status, J `DSQ_Reason` (the rule printed next to the name of
a disqualified athlete, e.g. `SCE C 4.4.1 (+15mm)`; YC / RC for a yellow or
red card), K:AD the values of the round (Speed ... Round Rank; headers
`Dpts` distance points, `Jpts` judge points, `Gate_Jury` gate set by the
jury before a change, `Wpts` wind points, `Rpts` points of the round), AE
`Total` (only in the second competition round), AF `JumpID`, AG `Date`
(yyyy-mm-dd) and AH `Time` (hh:mm:ss, rounded to 10 seconds) of the jump,
AI `Source_SL` (start list of the round, e.g. `2027JP0281SLRF`; empty when
the order is estimated), AJ `Source_RL` (result PDF of the row), AK
`FIS_Code` (see below), AL `Ski Brand` (start lists from the season
2024/25 on).

- Rounds follow the `Daten` order (date, start time); a PDF with two rounds
  gives two blocks. `JumpID` is the competition name, the round number and
  the type: `T` training (RLT), `P` trial round (RTRIA), `Q` qualification
  (RLQ), `W` competition (RL), e.g. `2026-09-13 M FC Einsiedeln HS117 01T`.
  Without a competition name, `Ranglisten` is not created (warning).
- A round FIS published twice (the same jumps under two codexes, e.g. RLT and
  RLT1, or the competition again as RTRIA) is written once, with a warning:
  competition before qualification, training and trial round, else the
  earlier round (at least 5 and 80% of the jumps the same).
- Within a round the rows are in start order. Training and qualification:
  order of their start list (SLT, SLQ), else bib order; trial round: bib
  order. Competition: order of the start lists SLR1 and SLRF (this also covers the zip order 50., 1., 49., 2., ... of World Cup
  competitions around New Year, and Grand Prix lists starting with the
  highest bib). An athlete missing in a start list is inserted with a
  warning: round 1 at his bib position, the second round at his position in
  the reverse RL1 ranking. Without a start list, round 1 is in bib order and
  the second round in the reverse order of RL1, with a warning. In the World
  Cup (M WC, W WC, ...) from 27 November 2026 on, the highest bib starts first:
  bib order is then descending (training, qualification and round 1 without
  start list).
- The first competition round is taken from RL1 (an athlete disqualified in
  the second round has no first-round values in RL anymore); the second
  round from RL. Only athletes who started are listed in a second round.
- Status: `DSQ`, `DNS`, `NPS` for the round concerned; `Not Qualified` when
  the athlete may not start in the next round.
  Not qualified in RL1 and disqualified in the RL (Lillehammer JWSC 2026,
  fluor wax): `DSQ` in the first round. A DSQ/DNS list cut by the page end
  goes on below the header of the next page without a heading.
  `Not Qualified` is compared between RL and RL1 only for the athletes in the
  RL: some RLs leave the non-qualified out (GP Courchevel 2025), RL1 marks
  them. An RL row without status and without a second jump counts as not
  qualified (many RLs do not print it); inside the cut of RL1: a warning.
  Nobody with a second jump: the second round was cancelled (WC Ruka 2024),
  one round, nobody «Not Qualified», the total of the RL in round 1.
  Only a real contradiction (RL «Not Qualified» with a second jump) stops
  the Ranglisten (until 2026-12-13 164 workbooks had none for this).
- If RL1 is missing, the first round is taken from RL and a warning is shown.
- Rounds 3 and 4 (ski flying championships): reverse order of the standings
  after the round before, with a warning (there is no start list).
- Team events: the jumpers (not the team rows), round by round in the order
  of the start lists; without a start list group by group (first jumpers of
  all teams, then the second, ...), the teams in bib order in round 1 and in
  the reverse order of the team standings later (warning). Each team total
  is checked against the points of its jumpers.
- `Date` is the date of the round's PDF. `Time`: the first jumper of a round
  gets the start time, the last one the end time of the round (`Start Time n`,
  `End Time n` of DG n in `Daten`; RL1 holds round 1, RL round 2), the jumpers
  in between are spaced evenly; the times are rounded to 10 seconds (they
  are estimated). A PDF without weather block (e.g. a
  qualification) uses `Start Time` and `Finish Time`. Rows without a jump
  (DNS, Not Qualified, ...) get no time.

Jumpers and hills are checked against `SJ-Listen.xlsm` in the SJpdf data
folder (`pdf2xlsx_Listen.py`; the file is only read, it may be open in Excel):

The same lists can come from the SIE database instead, the way to work
without Excel: a path ending in `.db` (e.g. `archive_xlsx.py --listen
C:\SJdata\sie.db`) or the environment variable `SJ_LISTEN` for the default
(`.xlsm` or `.db`). The tables `jumper`, `jumper_alias`, `hill` and
`hill_alias` give the same lists as the sheets, each spelling of a hill with
its own `Pts / Gate für DGW`.

- `FIS_Code` (column AK) is the key of a jumper. It comes from
  `fis_athletes.csv` in the folder of the PDFs (FIS results page of each
  competition, written by `pdf_archive/fis_athletes.py`,
  `pdf2xlsx_FisAthletes.py`): the only athlete of the competition (codex)
  with the same name; else the athlete with the row's bib when surname or
  first names agree (name change after a marriage); else the only athlete of
  the folder with the same name; else the only athlete of the competition
  with the same first and last name word (double surname at FIS,
  `IRASCHKO-STOLZ Daniela`). Name before bib, because trainings and
  qualifications have other bibs than the competition. A training or
  qualification row still without code gets the code of the same name and
  NSA in another PDF of the workbook; one code for two names in a PDF stays
  only with the FIS name. A FIS code missing in the sheet `FIS_Code` of
  `SJ-Listen.xlsm` is a warning in `Notes`.
- Row 2 of `Daten` (`FIS Resultate`) shows the raceid of each PDF's
  competition as a link to its FIS results page; the sheet `FIS-Athleten`
  (after `Daten`) lists the athletes of these pages (codex, raceid, bib, FIS
  code, name, NSA, birth year).
- Each FIS code may be only once in a JumpID, so `JumpID` and `FIS_Code` name
  every jump uniquely; a FIS code twice in a JumpID is a warning in `Notes`
  (all folders: sheet `Duplikate FIS_Code` of `Archiv_Uebersicht.xlsx`).
- Without FIS code (no `fis_athletes.csv`, or the athlete is not on the FIS
  results page, e.g. a jumper who only jumped the training), the row gets the
  FIS code of its name in the sheet `FIS_Code` of `SJ-Listen.xlsm` (one row
  per FIS code: `FISpage_Code`, NSA, surname, first name, gender M/W, date of
  birth, birth year, club; the column `JumperID` there is only for choosing a
  jumper in a list). The name and NSA as listed first; then a name spelled
  otherwise: accents and umlauts (`DÖLDERER` / `DOELDERER`), text before the
  surname (`ohne IMHOF Mauro`), swapped names (`PREMEK MIKA`), marks (`*`),
  cut or more first names (`IRASCHKO STOLZ D`, `CHERVET Jules-Lucien`),
  initials of Olympic lists (`SUNDAL KE`) and an NSA no jumper with FIS code
  has (team codes of mixed teams `LAD`, `NAT`, `MIX`, empty; `ROC`, `RSF`,
  `RPC`, `OAR` count as `RUS`; the misspelt `PLO` of CHI Ruhpolding 2015 is
  written as `POL`); then first names transcribed otherwise (`KUSTOVA Alexandra` /
  `Aleksandra`, `KIM Hyun-Ki` / `Hyunki`) and a second surname
  (`HOFER-ZAUNER Michael`) with the same NSA; then the same name under
  another NSA (the jumper changed nation: `TOROK Eduard` ROU / HUN); last
  another name of the jumper in the sheet `SpringerID` (NSA and the first
  6 letters of the first two names, `AUT EDER LISA` for FETTNER Lisa, `noNSA`
  for any NSA). A row `FIS 7863` -> `7862` in `SpringerID` replaces a second
  FIS code of a jumper (FIS listed him twice) by the code of the sheet
  `FIS_Code`, also for codes from the FIS results page. A date of birth in
  the PDF must fit the sheet. Several
  jumpers of one name (`OJALA Juho`, 1995 and 2006) are told apart by date
  of birth, club and age on the day (11 to 45, youth competitions EYOF,
  YOG, WJC, JUN, CHI up to 21). Only one FIS code may fit, a substitute
  code (900000 and up, jumpers without FIS code,
  `pdf_archive/missing_jumpers.py`) only when no real one does. Otherwise
  the `FIS_Code` cell stays empty (light red) and `Notes` shows a red
  warning; when all are found, `Notes` says so.
- `Pts / Gate DGW` in `Daten` (row below `TWC`) is the value
  `Pts / Gate für DGW` of the hill in `Liste_Schanzen_ID`, found by place
  and hill size (`Einsiedeln HS117`) in the column `SchanzenID_pdf`
  (spelling of the PDFs, e.g. `Lake Placid/ORDA HS128`). The column
  `SchanzenID` of that row is the name of the hill in the competition copy
  and in `JumpID`. `Notes` shows whether the
  SchanzenID was found (a missing one is a red warning), above the FIS_Code
  line.
- If `SJ-Listen.xlsm` cannot be read, there is a red warning and the
  conversion goes on without the check of the FIS codes and without Pts / Gate DGW.

Besides `latest event.xlsx`, the same workbook is saved as
`<last date> <gender> <type> <place> HS<hill size>.xlsx`, for example
`2026-09-13 M FC Einsiedeln HS117.xlsx` (gender M, W, A for mixed; types FC,
WC, GP, COC, ICOC, AC).

The sheet `Notes` (first sheet, active when the workbook is opened) shows the
time of the run, the folder and file name of the workbook (Excel formulas,
so they are correct for both files), the name of the competition copy, the
PDF folder, all warnings and
information of the run, and every PDF with its location and original FIS
link. The FIS links come from `pdf_links.csv`, which the PDF downloader
writes next to the PDFs; the PDF names in row 1 of `Daten` link to them.
PDFs downloaded before this file existed have no link.

Install dependencies from this directory with:

```powershell
python -m pip install -r requirements.txt
```

Run `pdf2xlsx.bat`, or call `python pdf2xlsx.py` directly. Optional
`--pdf-dir` and `--output` arguments can be used to select another input
folder or output workbook. After a successful run, the batch file opens the
generated workbook in its associated application.
Close the output workbook in Excel before running the converter; Excel locks
open workbooks and prevents them from being overwritten.

Run the tests from the `SJpdf` directory with:

```powershell
python -m unittest discover -s pdf_to_xlsx\tests -t . -v
```
