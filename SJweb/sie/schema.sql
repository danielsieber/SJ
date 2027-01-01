-- SIE database schema (SQLite). Rebuilt from SJ-Listen.xlsm and the Ranglisten.

CREATE TABLE IF NOT EXISTS meta (
    key   TEXT PRIMARY KEY,
    value TEXT
);

-- Sheet Liste_Schanzen_ID: one row per SchanzenID (the first row naming it).
CREATE TABLE IF NOT EXISTS hill (
    hill_id      TEXT PRIMARY KEY,          -- SchanzenID, e.g. 'Einsiedeln HS117'
    hs           REAL,
    hs95         REAL,
    k            REAL,
    pts_per_m    REAL,
    headwind     REAL,                      -- Pts./m/s
    tailwind     REAL,                      -- Pts./m/s
    gate_factor  REAL,                      -- Pts./m
    pts_gate_dgw REAL,                      -- Pts / Gate für DGW
    utc_summer   REAL,
    utc_winter   REAL
);

-- Spelling of the PDFs (column SchanzenID_pdf) -> SchanzenID
CREATE TABLE IF NOT EXISTS hill_alias (
    name_pdf     TEXT PRIMARY KEY,
    hill_id      TEXT NOT NULL REFERENCES hill(hill_id),
    pts_gate_dgw REAL                        -- value of this row (spellings of other years may differ)
);

-- FIS homologations (sie/homologation.py, ☰ › Update homologations): the FIS
-- list and the certificate PDF, one row per certificate; replaced as a whole.
-- hill_id: the hill of the list it belongs to (same HS, about the same place).
CREATE TABLE IF NOT EXISTS homologation (
    certificate  INTEGER PRIMARY KEY,       -- FIS id of the certificate PDF
    hom_no       TEXT,                      -- '210/SUI', mat: '210/SUI-M'
    place        TEXT,
    nation       TEXT,
    slope        TEXT,                      -- number of the slope at the place
    name         TEXT,                      -- name of the hill ('Loetschberg')
    mat          INTEGER,                   -- 1: homologation for mats (summer)
    mat_type     TEXT,
    hill_id      TEXT,
    hs           REAL,
    k            REAL,
    gate_pts     REAL,                      -- gate factor Pts. (per m of the gate)
    gate_m       REAL,
    head_pts     REAL,                      -- wind factor headwind Pts./m/s
    head_m       REAL,
    tail_pts     REAL,                      -- wind factor tailwind Pts./m/s
    tail_m       REAL,
    hn           REAL,                      -- h/n
    alpha        REAL,
    beta         REAL,
    issued       TEXT,                      -- date of issue (certificate)
    valid_till   TEXT,
    gates        INTEGER,
    gate_text    TEXT,                      -- '27 gates é 62cm …'
    inspector    TEXT,
    inspection   TEXT,
    remarks      TEXT,
    profile      TEXT,                      -- JSON e1 … zU, only from a clean PDF
    pdf_values   INTEGER,                   -- number of values in profile
    fetched      TEXT
);
CREATE INDEX IF NOT EXISTS homologation_hill ON homologation(hill_id);

-- Certificates read in by hand that the FIS list does not show (e.g. a
-- temporary certificate for one competition): «Update homologations» adds
-- them again to the table homologation (sie.homologation --add).
CREATE TABLE IF NOT EXISTS homologation_extra (
    certificate INTEGER PRIMARY KEY,        -- FIS id of the certificate PDF
    hom_no      TEXT NOT NULL,              -- '180/FIN'
    place       TEXT NOT NULL,
    nation      TEXT,
    name        TEXT,
    mat         INTEGER NOT NULL DEFAULT 0,
    note        TEXT,                       -- why: 'temporary certificate for COC 2026'
    entered     TEXT NOT NULL
);

-- Profile values of certificates entered by hand (a scan, a value the PDF does
-- not give; e.g. «Homologation fehlende Werte … ergänzt.xlsx», sie.homologation
-- --values). Kept over «Update homologations», which replaces the table
-- homologation: afterwards they fill the profile again where the certificate
-- PDF gives no value (the PDF wins).
CREATE TABLE IF NOT EXISTS homologation_value (
    hom_no  TEXT NOT NULL,                  -- '299/SUI'
    key     TEXT NOT NULL,                  -- profile key: e1, alpha, zu, ...
    value   REAL NOT NULL,
    source  TEXT,                           -- file or user
    entered TEXT NOT NULL,
    PRIMARY KEY (hom_no, key)
);

-- Sheet FIS_Code: one row per jumper; FIS code 900000+ is a substitute code.
CREATE TABLE IF NOT EXISTS jumper (
    fis_code   INTEGER PRIMARY KEY,
    nsa        TEXT,
    surname    TEXT,
    firstname  TEXT,
    gender     TEXT,                        -- M / W
    dob        TEXT,                        -- yyyy-mm-dd
    birth_year INTEGER,
    club       TEXT,
    skis       TEXT,
    label      TEXT                         -- JumperID of the sheet
);

-- Sheet SpringerID: other names of a jumper and replaced FIS codes ('FIS 7863').
-- One alias may stand for two jumpers ('SUI VON GRUENIGEN': father and son).
CREATE TABLE IF NOT EXISTS jumper_alias (
    alias    TEXT NOT NULL,
    fis_code INTEGER NOT NULL,
    PRIMARY KEY (alias, fis_code)
);

-- Sheet Event_ID: FIS calendar of the seasons read by the race-ID crawler.
CREATE TABLE IF NOT EXISTS calendar (
    codex      TEXT PRIMARY KEY,            -- full codex, e.g. '2027JP0284'
    season     INTEGER,
    date       TEXT,
    eventid    TEXT,
    raceid     TEXT,
    place      TEXT,
    hill       TEXT,
    cat1       TEXT,
    cat2       TEXT,
    gender     TEXT,
    event_nr   INTEGER,
    list_event TEXT
);

-- A competition copy (event folder), e.g. '2026-09-13 M FC Einsiedeln HS117'.
CREATE TABLE IF NOT EXISTS competition (
    comp_id  INTEGER PRIMARY KEY,
    name     TEXT NOT NULL UNIQUE,
    date     TEXT,                          -- last date of the series
    season   INTEGER,
    gender   TEXT,                          -- M / W / A (mixed)
    category TEXT,                          -- WC, GP, COC, FC, ...
    place    TEXT,
    hill_label TEXT,                        -- HS117 / NH / LH ...
    hill_id  TEXT                           -- SchanzenID; set again on every import of the lists
);

-- Hill values printed in each result PDF (sheet Daten of the workbooks,
-- sie/import_daten.py); source = round.source_rl.
CREATE TABLE IF NOT EXISTS pdf_hill (
    source      TEXT PRIMARY KEY,
    hs          REAL,
    hs95        REAL,
    k           REAL,
    meter_value REAL,
    gate_factor REAL,                       -- Pts./m
    headwind    REAL,                       -- Pts./m/s
    tailwind    REAL
);

-- Times and weather of the rounds in each result PDF (sheet Daten, DG 1-3):
-- dgs = JSON [{no, label, start, end, wind, base_gate, length, weather,
-- temp_air, temp_track, humidity}]; a round is the last DG of its PDF.
CREATE TABLE IF NOT EXISTS pdf_round (
    source TEXT PRIMARY KEY,
    date   TEXT,
    dgs    TEXT
);

-- ToDo list of the lists (sie/auto_lists.py): a jumper or hill an update put into
-- the list by itself, with the fields still empty (☰ › Lists › ToDo). An item is
-- done when its fields are filled (checked on every look) or dismissed.
CREATE TABLE IF NOT EXISTS todo (
    id      INTEGER PRIMARY KEY,
    list    TEXT NOT NULL,                  -- jumper / hill
    key     TEXT NOT NULL,                  -- FIS code / SchanzenID
    fields  TEXT NOT NULL,                  -- JSON: the fields still empty
    note    TEXT,                           -- e.g. 'AIN: the own NSA?'
    created TEXT NOT NULL,
    done    TEXT,                           -- time: filled or dismissed
    UNIQUE (list, key)
);

-- FIS links of the PDFs (pdf_links.csv of each event folder, sie/pdf_links.py):
-- the pages link to FIS even where the PDF archive is not (a PC with the
-- database of the server).
CREATE TABLE IF NOT EXISTS pdf_link (
    folder TEXT NOT NULL,                   -- event folder = competition.name
    pdf    TEXT NOT NULL,                   -- file name, '2027JP0252RL.pdf'
    url    TEXT NOT NULL,
    PRIMARY KEY (folder, pdf)
);

-- Lists › Open points (sie/open_points.py): where the sources contradict each other.
CREATE TABLE IF NOT EXISTS open_point (
    id         INTEGER PRIMARY KEY,
    source     TEXT NOT NULL,               -- standings (found by the import) or manual
    codex      TEXT,
    fis_code   INTEGER,                     -- manual: the jumper marked on the pages
    status     TEXT NOT NULL,               -- new (admins only), open, solved, dismissed (admins only)
    title      TEXT NOT NULL,
    text       TEXT,                        -- manual: what does not match
    data       TEXT,                        -- JSON of the comparison (cup, event, jumpers)
    note       TEXT,
    check_on   TEXT,                        -- day of the next check
    created    TEXT,
    solved     TEXT,
    result     TEXT,                        -- how it was solved (empty: the standings match again)
    changed_by TEXT
);

-- Event programs of the FIS (<codex>PROG.pdf of the archive, sie/programs.py): what is jumped when.
CREATE TABLE IF NOT EXISTS event_program (
    codex  TEXT NOT NULL,                   -- of the file (one of the codexes of the event)
    date   TEXT NOT NULL,
    time   TEXT,                            -- local time
    type   TEXT NOT NULL,                   -- T, P, Q, W
    gender TEXT NOT NULL,                   -- M, W, A (mixed), '' = not said
    cup    TEXT NOT NULL,                   -- as calendar.cat2, '' = not said
    team   INTEGER,
    rounds INTEGER                          -- training rounds, where the program says it
);
CREATE INDEX IF NOT EXISTS event_program_codex ON event_program(codex);
CREATE TABLE IF NOT EXISTS event_program_file (
    codex   TEXT PRIMARY KEY,
    size    INTEGER,                        -- file size: read again when it changes
    updated TEXT                            -- «Last update» of the program
);

-- Start lists of the running events, before the round is jumped (<codex>SLQ.pdf, SLR1.pdf, SLT.pdf, sie/start_lists.py).
CREATE TABLE IF NOT EXISTS start_list (
    codex      TEXT NOT NULL,
    kind       TEXT NOT NULL,               -- Q = qualification, W = 1st competition round, T = training
    size       INTEGER,                     -- file size: read again when it changes
    day        TEXT,
    individual INTEGER,                     -- 0: a team event
    starters   INTEGER,                     -- names on the list
    jumpers    TEXT NOT NULL,               -- JSON: the FIS codes found by the name
    starts     TEXT,                        -- JSON: {kind: start time at the place, 'HH:MM'} (sie/check_times.py)
    PRIMARY KEY (codex, kind)
);

-- Equipment Control Reports (<codex>EQCR.pdf of the archive, sie/equipment.py).
CREATE TABLE IF NOT EXISTS equipment_control (
    codex       TEXT NOT NULL,              -- '2027JP0300' (round.codex)
    folder      TEXT NOT NULL,              -- event folder of the archive
    file        TEXT,
    url         TEXT,                       -- FIS link (pdf_links.csv)
    size        INTEGER,                    -- file size: read again when it changes
    place       TEXT,
    cup         TEXT,
    event       TEXT,
    date        TEXT,
    rounds      INTEGER,
    competitors INTEGER,
    nation_count INTEGER,
    jumps       INTEGER,
    controls    INTEGER,
    disqualifications INTEGER,
    controllers TEXT,                       -- JSON: names
    remarks     TEXT,                       -- JSON: lines of General Remarks
    nations     TEXT,                       -- JSON: [NSA, athletes, controls]
    sanctions   TEXT,                       -- JSON: {card, bib, name, nsa, fis_code, violation}
    sanction_remarks TEXT,                  -- JSON: lines
    PRIMARY KEY (codex, folder)
);

-- Cup standings of the PDF archive (sie.standings): per cup (WC, GP, COC,
-- FC, ICOC, OPA, AC), gender and season (summer «2026», winter «2026/2027»)
-- the newest standings file, its events and per jumper the points per event.
CREATE TABLE IF NOT EXISTS cup_standing_file (
    cup     TEXT NOT NULL,
    gender  TEXT NOT NULL,
    season  TEXT NOT NULL,
    file    TEXT,                       -- folder/file of the archive
    size    INTEGER,                    -- read again when it changes
    PRIMARY KEY (cup, gender, season)
);

CREATE TABLE IF NOT EXISTS cup_standing_event (
    cup      TEXT NOT NULL,
    gender   TEXT NOT NULL,
    season   TEXT NOT NULL,
    event_no INTEGER NOT NULL,
    place    TEXT,
    date     TEXT,
    PRIMARY KEY (cup, gender, season, event_no)
);

CREATE TABLE IF NOT EXISTS cup_standing (
    cup      TEXT NOT NULL,
    gender   TEXT NOT NULL,
    season   TEXT NOT NULL,
    name     TEXT NOT NULL,             -- as in the PDF: 'PREVC Domen'
    nsa      TEXT NOT NULL,
    fis_code INTEGER,                   -- found by name and NSA in the jumps
    rank     INTEGER,
    total    INTEGER,
    points   TEXT,                      -- JSON: {event number: points}
    PRIMARY KEY (cup, gender, season, name, nsa)
);
CREATE INDEX IF NOT EXISTS cup_standing_fis ON cup_standing(fis_code);

-- One round of a competition copy (JumpID), e.g. '... HS117 01W'.
CREATE TABLE IF NOT EXISTS round (
    round_id   INTEGER PRIMARY KEY,
    comp_id    INTEGER NOT NULL REFERENCES competition(comp_id) ON DELETE CASCADE,
    jump_id    TEXT NOT NULL UNIQUE,
    round_no   INTEGER,
    round_type TEXT,                        -- T training, P trial, Q qualification, W competition
    date       TEXT,
    codex      TEXT,                        -- e.g. '2027JP0281'
    source_rl  TEXT,
    source_sl  TEXT
);

-- One row of the sheet Ranglisten; (round, FIS code) names a jump uniquely.
CREATE TABLE IF NOT EXISTS jump (
    round_id      INTEGER NOT NULL REFERENCES round(round_id) ON DELETE CASCADE,
    fis_code      INTEGER NOT NULL,
    rank          INTEGER,
    start_order   INTEGER,
    bib           TEXT,
    name_pdf      TEXT,
    nsa           TEXT,
    u23           TEXT,
    club          TEXT,
    status        TEXT,
    dsq_reason    TEXT,
    speed         REAL,
    speed_rank    INTEGER,
    distance      REAL,
    fall          TEXT,
    distance_rank INTEGER,
    dpts          REAL,
    j_a REAL, j_b REAL, j_c REAL, j_d REAL, j_e REAL,
    jpts          REAL,
    gate          INTEGER,
    gate_jury     INTEGER,
    coach_gate    TEXT,
    gate_pts      REAL,
    wind          REAL,
    wpts          REAL,
    rpts          REAL,
    round_rank    INTEGER,
    total         REAL,
    time          TEXT,                     -- hh:mm:ss (estimated)
    ski_brand     TEXT,
    PRIMARY KEY (round_id, fis_code)
) WITHOUT ROWID;

CREATE INDEX IF NOT EXISTS jump_fis_code     ON jump(fis_code);
CREATE INDEX IF NOT EXISTS round_comp        ON round(comp_id);
CREATE INDEX IF NOT EXISTS competition_date  ON competition(date);
CREATE INDEX IF NOT EXISTS competition_hill  ON competition(hill_id);

CREATE TABLE IF NOT EXISTS import_log (
    id       INTEGER PRIMARY KEY,
    started  TEXT NOT NULL,
    finished TEXT,
    kind     TEXT NOT NULL,                 -- listen / ranglisten
    source   TEXT,
    rows     INTEGER,
    warnings TEXT
);

-- Users of the page (login to edit the lists); password as PBKDF2 hash (sie/users.py).
CREATE TABLE IF NOT EXISTS user (
    name            TEXT PRIMARY KEY,
    password_hash   TEXT NOT NULL,
    created         TEXT,
    role            TEXT NOT NULL DEFAULT 'user',   -- admin: updates, lists, users; user: reads
    must_change     INTEGER NOT NULL DEFAULT 0,     -- start password: to be changed at the next login
    last_login      TEXT,
    session_version INTEGER NOT NULL DEFAULT 1      -- +1 on a new password: logs out everywhere
);

-- Settings of a user (JSON per key), e.g. «mycharts»: the favourite charts.
CREATE TABLE IF NOT EXISTS user_prefs (
    name    TEXT NOT NULL REFERENCES user(name) ON DELETE CASCADE ON UPDATE CASCADE,
    key     TEXT NOT NULL,
    value   TEXT NOT NULL,
    updated TEXT,
    PRIMARY KEY (name, key)
);

-- Logins (ok or failed): failed ones lock name and address for a while.
CREATE TABLE IF NOT EXISTS login_attempt (
    time  TEXT NOT NULL,
    name  TEXT,
    ip    TEXT,
    ok    INTEGER NOT NULL
);

-- Every change of the lists on the page: who, when, what (before / after as JSON).
CREATE TABLE IF NOT EXISTS change_log (
    id      INTEGER PRIMARY KEY,
    time    TEXT NOT NULL,
    user    TEXT,
    list    TEXT NOT NULL,                  -- jumper / hill
    key     TEXT NOT NULL,                  -- FIS code / SchanzenID
    action  TEXT NOT NULL,                  -- new / change / delete
    before  TEXT,
    after   TEXT
);

-- World Cup periods as the FIS lists (World Ranking / Allocation List) give
-- them: they change every season (sie.standings.import_wc_periods)
CREATE TABLE IF NOT EXISTS ranking_period (
    cup     TEXT NOT NULL,              -- WC (the World Cup periods, also SGP)
    gender  TEXT NOT NULL,
    season  INTEGER NOT NULL,           -- first year of the season
    period  INTEGER NOT NULL,           -- 1 ... 7
    start   TEXT NOT NULL,
    end     TEXT NOT NULL,
    file    TEXT,
    PRIMARY KEY (cup, gender, season, period)
);

-- Lists › Elo › Over time: one stored list per gender, ageing and day (sie/tournament.py).
-- fingerprint: the model version and the jumps it reads (count, checksum); another one: computed again
-- Counts the changes of the data (triggers, sie/db.py generation_triggers): the key of the caches of the pages
-- comp_change: the state of an event: n = data_generation.n at its last change (its rounds, jumps, hill, FIS links or
-- the list entry of a jumper; triggers, sie.db). The stored jumper pages (sie.page_store) are valid for one state.
CREATE TABLE IF NOT EXISTS comp_change (
    comp_id INTEGER PRIMARY KEY,
    n       INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS data_generation (
    id  INTEGER PRIMARY KEY CHECK (id = 1),
    n   INTEGER NOT NULL
);

-- Results of long computations stored by the nightly update (sie/golf.py): the form of all jumpers per gender,
-- the SJP52 list of the last update; valid for the day of the last round (last_day) and the version
CREATE TABLE IF NOT EXISTS precomputed (
    name        TEXT PRIMARY KEY,
    version     TEXT NOT NULL,
    last_day    TEXT,
    payload     BLOB NOT NULL,
    computed    TEXT
);

-- Jumper › Overview › Ranking: the form of a jumper (weekly SJELO/SJP52, WRL/CRL, cups), stored by the nightly update
-- (sie/jumper_info.py precompute); payload: zlib-compressed JSON
CREATE TABLE IF NOT EXISTS jumper_form (
    gender      TEXT NOT NULL,
    fis_code    INTEGER NOT NULL,
    version     TEXT NOT NULL,
    payload     BLOB NOT NULL,
    computed    TEXT,
    PRIMARY KEY (gender, fis_code)
);

CREATE TABLE IF NOT EXISTS elo_list (
    gender      TEXT NOT NULL,
    variant     TEXT NOT NULL,
    day         TEXT NOT NULL,
    fingerprint TEXT NOT NULL,
    payload     TEXT NOT NULL,                  -- JSON {"rank": {fis: rank}, "elo": {fis: elo}}
    computed    TEXT,
    PRIMARY KEY (gender, variant, day)
);

-- Yellow and red cards of the FIS (sie/sanctions.py): the sanctions list of the season
-- (https://www.fis-ski.com/DB/v2/download/sanctions/jp, xlsx), read again by every update
CREATE TABLE IF NOT EXISTS fis_sanction (
    season          INTEGER NOT NULL,       -- 2027 = 2026/27 (as the FIS codex)
    fis_code        INTEGER NOT NULL,
    name            TEXT,                   -- 'PREVC Domen'
    gender          TEXT,
    nsa             TEXT,
    sanction        TEXT,                   -- DSQ / NPS
    violation       TEXT,                   -- 'SCE C 4.4.6 - Suit - Leg length -XX mm'
    remark          TEXT,                   -- '+10mm'
    race_date       TEXT,                   -- ISO
    category        TEXT,                   -- WC, QUA, COC, ICOC, FC, GP …
    place           TEXT,
    race            TEXT,
    codex           TEXT NOT NULL,          -- '2027JP0080' (round.codex)
    card            TEXT,                   -- Yellow / Red
    card_status     TEXT,                   -- Active / Superseded by red card
    valid_from      TEXT,
    valid_until     TEXT,
    superseded_by   TEXT,                   -- 'Red card of 06.12.2026 (Codex 0080)'
    red_number      INTEGER,                -- 1st / 2nd red card
    suspension_level TEXT,                  -- WC / COC / FC
    suspension_count INTEGER,               -- competitions of the suspension
    suspension_from TEXT,
    suspension_until TEXT,
    start_from      TEXT,                   -- start authorized from
    suspension_status TEXT,                 -- Running / Served
    suspended       TEXT,                   -- the competitions of the suspension, one per line
    quota_cut       INTEGER,                -- NSA quota reduction
    quota_events    TEXT,
    fetched         TEXT,
    PRIMARY KEY (season, fis_code, codex, card)
);
