Lies jedesmal claude.md und beim pushen auf git jedesmal claude.md updaten da auf 2 verschiedenen Computern gearbeitet wird.

# Arbeitsstand (für beide Computer)

Zuletzt aktualisiert: 2027-01-02 (3cea4b7 deployt: Vierschanzentournee, Wind › Einfluss)

## SJweb (SIE – Skijumping Irrelevant Engine)

- Lokal starten: in `SJweb` `py -m sie.web` (Port 8000) oder `start-sie-web.bat`.
  Ohne Login lokal: Umgebungsvariable `SIE_OPEN=1`.
- Tests: in `SJweb` `py -m unittest discover -s tests -t .` (kein pytest installiert).
- Lokale Daten: DB `C:\Daten\Skijumping\Web\db\sie.db`, PDF-Archiv
  `C:\Daten\Skijumping\Web\pdf-archive`. Server-DB holen: `get-server-db.bat`
  (nur lesen auf dem Server, alte lokale DB kommt nach `db\backups`).
- Server sieberlab: vor jeder Arbeit die Regeln in `/srv/sieberlab` lesen
  (siehe persönliche CLAUDE.md); Deploy nur mit Rückfrage
  (`services/sie/README.md`, `update.sh`).
- **Vor jedem Deploy lesen (Regel 2026-12-14):** Auf sieberlab nur SIE/SJ bearbeiten (`services/sie`, eigene
  Einträge in `services/sie/deploy`, nur mit Pfad committen). Nichts von Marius oder Robin ändern, committen,
  pushen oder aufräumen (Dienste, Skripte, Doku, gestagte/ungetrackte Dateien, Stash), ausser es wird im
  Einzelfall ausdrücklich erlaubt (einmalig 2026-12-14: Marius' Änderungen 9523aee). Das Server-Repo hat einen
  HTTPS-Remote ohne Zugangsdaten (so lassen); Push nur auf Wunsch über diesen PC (bare clone per SSH, mit
  GitHub main mergen, pushen), dabei gehen fremde Commits mit: vorher fragen.
- Die Doku der Grafiken steht in `SJweb/README.md` (Abschnitt Tabs/Diagramme).
- Differenzen zwischen Resultatliste und Cup-Wertung der FIS stehen in Lists › Open points (`sie/open_points.py`), auch Vinatzer (FC Notodden
  11.12.2026, 0396, nächste Prüfung 17.01.2027). Ist er nach dem FC Klingenthal noch offen: Daniel fragen, ob wir es bei uns korrigieren.
- **Jede Saison prüfen: Periodendaten (Regel von Daniel, 2026-12-22).** Zu Saisonbeginn (Sommer, vor P1) und nach jeder neuen
  Quotenliste die Daten der 7 Perioden pro Cup und Geschlecht mit den Quotenlisten oder Reglementen der FIS vergleichen. Die FIS
  zählt jede Periode vom ersten bis zum letzten Wettkampf des Cups; WC, COC, ICOC und FC haben darum verschiedene Daten, und sie
  ändern sich jede Saison.
  - COC Männer: https://assets.fis-ski.com/f/252177/x/cebebb2513/jp-coc-quota-2025-3.pdf (Seite 1, «Calculation based on»).
    Der Dateiname «2025-3» täuscht: am 22.12.2026 stand darin «Quota list for P4 2026/2027 – Final». Massgebend ist der Titel
    im PDF, nicht der Name. Übrige Quotenlisten und Reglemente: Lists › FIS links (`LINKS` in `sie/documents.py`).
  - WC: kommt aus den WCSL/WCAL-PDFs (Tabelle `ranking_period`). COC, ICOC, FC: Grenzen pro Saison in `PERIOD_ENDS`
    (`sie/rankings.py`); **jede neue Saison dort eintragen** (sonst gelten die Daten von 2026/27). Quellen: COC- und ICOC-Reglement
    Art. 2.5, FC-Reglement Art. 2.3, Kalender «I-COC + COC + FC» (nach Perioden gegliedert), Seite 1 der Quotenliste.
  - Die FIS ersetzt die Dateien unter der gleichen Adresse; alle Ausgaben: Lists › Documents archive (Ordner `fis-documents`).
  - Stand 2026-12-22: 2024/25, 2025/26 und 2026/27 eingetragen; COC Männer gegen sechs Quotenlisten geprüft (für P2, P3, P5,
    P6 2025/26, P1 und P4 2026/27): Ränge, Punkte, Quoten gleich. 2015/16 bis 2023/24 am 2026-12-31 aus den Punkten pro Periode auf skokinarciarskie.pl
    hergeleitet (CRL `/m/crl-kontynentalna-lista-rankingowa/<Endjahr>,7,suma,DESC`, FIS Cup `/m/lista-rankingowa-fis-cup/…`): COC Männer jede Saison auf den Punkt gleich,
    2016/17 bei zwei Springern 1 Punkt. COC Lake Placid 06./07.10.2023 am 2026-12-31 von der FIS geholt und eingelesen, lokal und auf dem Server (Cup-Stand mit allen drei Wettkämpfen;
    Resultate nur 3208, bei 3204 und 3206 liegen hinter den FIS-Links Resultate eines Jugendanlasses in Oberwiesenthal, darum in `_replaced`). Frauen nicht einzeln geprüft (gleiche Grenzen).
  - COC-Quote: FIS Cup +1 kommt auf die Basisquote 4 (FRA 5, vorher bei uns 4).
  - Startplätze im Weltcup pro Anlass (einzeln, gemeinsam, Tournee): `STARTING_PLACES` und `startingPlaceRules` in `ranking-views.js`,
    Weltcup-Reglement Männer/Frauen Art. 4.1 und 4.2.2 (gemeinsame Anlässe). Geprüft 2026-12-23, jede Saison mit dem neuen Reglement vergleichen.
  - «Art. …» in den Regeln der Listen führt auf die Seite im FIS-Reglement: Adressen und Seitenzahlen in `FIS_RULES` (gleiche Datei),
    jede Saison prüfen (`linkArticles`).

## Letzte Arbeit (2026-12-10/11): Inputs 25–35 und Fairness (gepusht, noch nicht deployt)

Commit 4d931ce enthält die 24 Inputs davor (Marker, flache Flaggen, Trenner,
Rounds-Menü, Hill-data-Quellen, Skimarken in SJpdf). Danach lokal umgesetzt,
Tests OK (SJweb 103), alle Tabs im Browser ohne JS-Fehler (Lahti):
Tooltip zeigt alle Sprünge an der gleichen Stelle (`itemsAt`/`multiTip`, auch
angeklickt); D2-Punkte gleichen Werts ±4 px versetzt; Trenner neu (Tag
ausgezogen, Codex am gleichen Tag gestrichelt «0389», Start «0388 · Di 08.12.»,
Text im neuen Bereich, F1 nur Linien, F1-Legenden in Balkenreihenfolge);
Achsentitel 8 px vor dem breitesten Label (`fitAxisName`); P/K/95/HS in der
Grafik (markArea-Labels); Wind-Trends als Distanz/DGW über Wind («m per m/s»,
`inverse`); neuer Tab «Fair» (`renderFair`, `leastSquares`: Wind- und
Gate-Kompensation gegen gemessen; Gate-Punkte pro Gate aus den Stufen der
Gate-Punkte, nicht Gate factor pro m; Lahti: Wind fair, ein Gate tiefer −0.4 m;
Tabelle comp/real/diff/pts über den Grafiken; Info-Rubrik «Fairness» mit
Zeilen Headwind/Tailwind/Gate: Werte, Erklärung, Beispiel, kleine Grafik,
Doppelklick gross mit ganzem Wind und Legende comp/real; Fairness steht vor
Hill data; Werte als Rechnung «8.0 pts ÷ 2.0 pts/m = 4.0 m», `fairValues`, darüber
Balken comp/real mit ±, `fairBars`; Urteil under-/over-compensated in
Orange/Violett mit Satz, wer profitiert, fair grün; Gate-Grafik mit Flächen;
n je Faktor als eigene Zeile; gleiche Dezimalstellen je Spalte); Wind × Distanz mit Punkte-Linien von P2 nach Distance (`pointsLines`,
P2 nur noch Roundpoints × Startorder); Ranglisten: Spalte St., Rang-Spalten je
Section, gelber Zeilen-Hover; Equipment control ohne EQCR: DNS nicht mehr
gelistet.

## Neue Struktur und «My charts» (2026-12-11, gepusht, noch nicht deployt)

Rückkehrpunkt: Commit fe32bf4 «Fairness: n on its own line» (gepusht).
Umgesetzt (README Abschnitt Webseite):
- Zwei Leisten «Was × Wie»: unten My charts · Overview · Results · Speed ·
  Gate · Wind · Distance · Judges · Points · DGW · Field · Fair; darüber
  Per round · Compare rounds · Jumpers · Ranking · Groups (grau wo nicht
  vorhanden), bei Results die Durchgänge. `VIEWS` in app.js, Schlüssel
  `grösse.ansicht`; alte Tabs (`OLD_TABS`) und Durchgangs-Tabs umgeleitet.
- My charts: ☆ in jeder Grafik pro Durchgang (`data-chart-id`,
  `starFeature`), ganze Ansichten mit ☆ in der oberen Leiste; Bericht mit
  IntersectionObserver; «All rounds» (`options.all`, `drawAllRounds`,
  `POINT_OVERRIDE` für Durchgangsfarben); Edit; Rounds all/comp; «Open
  competitions with». Speicher: `user_prefs` + `/api/prefs` (Server, Login),
  sonst localStorage. Tests 105 OK, alle Ansichten im Browser ohne Fehler.
Danach (Inputs): Leisten oben (Was, darunter Wie); Field · Per round pro
Grafik in My charts (`FIELD2_CHARTS`, `field2Context`, `drawField2`);
Durchgangs-Titel in Timeline-Farben (`roundTitleColor`); Grafiken 16:10,
2 (ab 1800 px 3) + ein Drittel sichtbar (`chartSize(perRow)`); Aggregat gleich
gross; Flaggen an NSA-Achsen (`fitAxisName` misst auch Bilder).
Dann: Leisten 34 px ohne Farben, Auswahl weiss/fett/grüner Strich;
«‹ Back to My charts» nach «open» (`state.myBack`); Speed < 50 km/h oder (2026-12-27) mehr als
6 km/h neben dem Gate-Trend gilt als nicht gemessen (`api.drop_unmeasured_speed`, `add_speed_deviation`, DB unverändert).
Field «Gap to the one ahead»: Legende unter dem Titel (☆ in der Werkzeugleiste).
Danach (gepusht): Jpts < 18 nicht gemessen; Leiste in Gruppen
Overview·Results ┃ My charts·Speed…Points ┃ Field (DGW nach Distance); Tab Fair
weg, Check-Zeile in Fairness; ☆ für jede Overview-Rubrik (`INFO_BLOCKS`);
Results: Dreiecke, Infoboxen (title), DSQ/NPS rot, DNS blau, 2. Durchgang mit
den Springern nur aus dem 1. (`roundTableRows`).
Graue Zeilen nur Rk, Bib, Name, NSA, YoB, Total, Time, Status; Schlussrang der
Springerseite nach dem Cut (`api.rank_after_cut`, Lahti Sieber 29.).
Results: Spalten bis YoB fixiert (`freezeColumns`), Favoriten hellgelb, Hover gelb.
Results: Cup-Punkte nach Total im letzten W-Durchgang (`cupOf`, nicht WM/Team).
Später: mehrere Sets mit Namen.

## Springerseite «Was × Wie» und Cup-Wertungen (2026-12-11, gepusht, nicht deployt)

Umgesetzt (README Abschnitt Webseite, Tabelle der Ansichten):
- `sie/static/jumper-views.js` (vor app.js geladen): Leiste Jumps · Results ┃
  ★ My charts · Form · Speed · Wind · Distance · DGW · Judges · Points ┃
  Hills · Equipment, darunter «Wie» (All · vs 1st · vs 10th · vs 30th …).
- Neue Grafiken: Cup points (Treppe), Round gain, Head-to-head, Wind luck,
  Start position, Distance, DGW vs 1st/10th/30th, Training → comp.,
  Consistency (σ), Seasons (Boxplot), Style bonus, Equipment (Skimarken, DSQ, EQCR).
- My charts für Springer (`mycharts.jumper`), «Open jumpers with».
- `sie/standings.py`: Standings-PDFs (WC, STGP, STC) → `cup_standing*`
  (auch im Import; lokal 138 Saisons, erster Lauf ca. 10 Min.).
- API Springer: `median`, `wind_slope` je Durchgang, `sanctions`, `cups`.
Commit 7b5da83. Danach (Inputs): doppelte Legende bei Speed/Points/Judges weg;
Hinweis statt leerer Grafik; Style bonus gegen die Trendlinie Jpts × Distanz
des Durchgangs (`api.jpts_trend`), Skala bis −4, Sturz als rotes ▼ unten
(`clampLow`). Tests 113 OK, im Browser ohne JS-Fehler. Gepusht, nicht deployt.
Nach Python-Änderungen den Server (Port 8000) neu starten.
Offen: Nationen-/Skiflug-/Tournee-Wertungen; 50 Namen der Standings ohne
FIS-Code (Schreibweise).

## Seite «Lists» (2026-12-11, gepusht und deployt a00b4a0, mit SJpdf-Korrekturen und Update short)

Neue Seite Lists (`ranking-views.js`, `sie/rankings.py`, `/api/ranking`), README
Abschnitt Webseite: oben Men/Women, unten WRL · WC 45 (· WC 35) · COC/ICOC ·
… Quota · FC (· FC Quota) · AC · JWSC. CRL stimmt mit der FIS-Quotenliste P3,
WRL und Allocation List mit der FIS-Liste nach P2 2026/27 überein (WC-Perioden
aus den WCSL/WCAL-PDFs, Tabelle `ranking_period`). Lahti 0389STC von Hand ins
Archiv geladen (SJpdf hatte den Ordner vor dem 2. Wettkampf geholt). Danach:
Kopf mit ‹ Periode › (Tasten ← →, bis 1 Jahr voraus), Text in Block Rules/Info,
Spalte Q weg, Diff in COC Quota, Punkte zentriert, FC-Block mit Nationen 4–6.
Dann: 3. Spalte Rules/Info, Stand über den Tabellen, Hinweis ohne Wettkämpfe,
ein Grün mit gelbem Favoriten-Balken, nur neueste NSA (Kahofer GER), Diff der
weiteren einer Nation auf deren Besten, Favoriten nicht fett. Tests 122 OK.
JWSC Herren 2025/2026 ergänzt (SJpdf): RL2 ohne RL gilt als Schlussrangliste
(Lake Placid 2025, Wisla 2015, Nizhny Tagil 2015, WC W Lake Placid 2025);
DSQ-Liste über den Seitenumbruch; nicht qualifiziert und später DSQ
(Potancok, Lillehammer 2026). 6 Mappen neu erstellt, lokal importiert
(Ordner M WJC Lake Placid heisst jetzt 2025-02-14; alte Mappen und DB-Kopie
in `db\backups\sie-before-rl2-2026-12-11.db`). Les Tuffes YOG 2020 (Nordic
Mixed Team 3285): RL2 ist das Langlauf-Resultat, RL1 allein ist der Sprung-
durchgang (Ordner jetzt 2020-01-22; 3 Kombinierer am 2026-12-11 in die Liste: Baud 7151 JP,
Reponen 100588 und Kersting 100703 NK, ohne JP-Code; 40 Sprünge). Auf dem Server und lokal.
Update short (2026-12-11): heute ±3 Tage (fehlte eine Nacht: ab dem letzten
Update), Mappen nur der Event-Ordner im Fenster (`archive_xlsx.py --start/--end`)
statt der ganzen Saison.
Offen: Nationen-Wertung (`…NCS.pdf`), Skiflug, Tournee.

## Inputs 2026-12-12 (gepusht 33528aa, auf sieberlab deployt 2026-12-12 20:04, Eintrag 537ee62 im sieberlab-Repo, nicht gepusht)

Tooltip: jeder Sprung nur einmal (`jumpKey`, Favoriten waren doppelt); Ränge
«8/48» mit Zahl nur bei Comp fett, «/48» klein (`rankHtml`); Springerseite Jumps:
Spalte «Rank» nach Total (`finalRanks`); Quick-Buttons der Favoriten-NSA-Springer
des gewählten Wettkampfs (`teamButtons`, Springerseite wechseln, Wettkampfseite
hervorheben `teamStyle`); Lists: WC, GP, COC/ICOC all/win/sum (`cup_season`,
`list=cupseason`), COC-Tab heisst CRL/ICRL, Ort in Spaltenköpfen auf 6 Buchstaben,
PDF-Link unter dem Datum (`add_pdfs`).
Danach: Lists-Leiste in Gruppen WC ┃ COC ┃ FC ┃ AC ┃ JWSC (WC 45 heisst WC Quota);
rechts bei WC/GP/WC Quota/WRL die WC-Quote pro Nation (WRL, +1 COC, +1 JWSC,
`wcQuotaSide`), COC-Periode und JWSC; Namen rechts anklickbar.
Dann: Saisonlisten rechts Quote pro Periode (`season_quotas`), Lists bis NSA fixiert,
Quick-Button-Hover mit fettem Kürzel (`teamTip`), Springerwechsel schneller
(Server `cached_round`, Browser `JUMPER_CACHE`/Vorladen).
Quote pro Periode: künftige Perioden grau hochgerechnet (rollendes Fenster ohne neue
Punkte, COC-Plätze für IV aus der COC Quota III, JWSC nach der nächsten JWSC 0).
Lists: Linie nach jeder Periodensumme (aufgeklappt), Quoten-Titel «WC quota period IV 2026/27».
Quota-Tabs mit Periode im Titel; «Check: DGW over wind» in Wind · Compare rounds und DGW ·
Compare rounds; Places for a few metres nach Grösse sortiert.

## Elo-Rating (2026-12-12/13, gepusht 09339d8; Tests SJweb 128 / SJpdf 139 OK)

Lists › Elo (Tab hiess Tournament; `sie/tournament.py`): Gesamtrangliste aus Paarvergleichen aller Durchgänge,
Bradley-Terry auf weichen Siegen, Halbwertszeit einstellbar (Standard jetzt 30 Tage, siehe unten), Elo (Schachskala),
▲▼ gegen vor 7 Tagen, Maximal lottery, Head-to-head, Matrix P(Zeile vor Spalte). Analyse und
Vorhersagetest: Skripte und Vorhersagen für den 13.12.2026 (WC M/W Titisee, COC Ruka) in
`C:\Daten\Skijumping\Web\rating-test` (`predict.py`, `evaluate.py`; nur auf diesem PC).
Auswerten nach dem Update: `py evaluate.py "<label>.json" "<Wettkampfname in der DB>"`.
Darunter «Elo over time»: monatlich über 5 Jahre, zwei Grafiken (Elo, Rang), 10 Besten der
Favoriten-NSA oder bis 10 eigene Springer; Alterung in WC-Perioden (7, Halbwertszeit 3, Standard),
aktiven Monaten, Tagen ab letztem Durchgang oder Kalendertagen (README). Erstes Rechnen ca. 50 s.
SJpdf «Not Qualified differs» (2026-12-13): 164 Mappen ohne Ranglisten (u. a. Sommer-GP 2025,
WC Ruka 2024, WC W Garmisch/Oberstdorf 2025/26) korrigiert, neu erstellt und lokal importiert
(DB-Kopie `db\backups\sie-before-nq-fix-2026-12-13.db`). Auf dem Server erst beim nächsten Deploy
(Mappen neu erstellen und importieren). 44 weitere Ordner ohne DB-Eintrag (andere Lesefehler) offen.

## Elo nach Rückblick-Test, Perioden, gespeicherte Listen (2026-12-13, deployt c02c216 + 72d574e, Eintrag b282e32 im sieberlab-Repo, nicht gepusht)

Rückblick-Test `C:\Daten\Skijumping\Web\rating-test\backtest.py` (jeder Cup-Wettkampftag seit
07.2023 aus der Liste vom Vortag, 820 000 Paare, Log-Loss; Ergebnisse `backtest-*.json`): bester
Standard Halbwertszeit 30 Tage, Training/Probe × 0.5, höchstens 20 Sprünge pro Springer und
WC-Periode (Wettkampf zählt immer); 90 Tage und WC-Perioden klar schlechter, aktive Wochen gleich gut
(Auswahl «weeks with jumping»). Umgesetzt (README Abschnitt Elo): Alterung/Halbwertszeit/From/To
nicht gespeichert (beim Öffnen Standard); Unterleiste List · Matrix · Over time; Maximal lottery
entfernt («Voting rules»: Condorcet, Copeland); Matrix-Tooltip ohne model, mit Zeitraum; Rang in der
Nation; Grafiken nebeneinander; Lücken (nicht eingestuft) fein gestrichelt; Linien am Periodenende
(nach VII stärker); From/To als WC-Perioden-Dropdown in allen drei Tabs gemeinsam (Standard
2024/25 VII bis laufende Periode, `period_list`, `default_start`); Raster Standard pro WC-Periode;
Schreibweise «2026/27 III» überall. Tabelle `elo_list` speichert jede gerechnete Liste mit
Fingerabdruck (`store_lists`/`load_lists`), das nächtliche Update rechnet den Standard vor
(`tournament.precompute`). Tests SJweb 135 OK.
Deploy 2026-12-13 14:11–14:45 (services/sie/deploy/2026-12-13-elo.md): 164 NQ-Mappen im
Server-Archiv neu und importiert, Update season (353 077 Sprünge, 1172 Wettkämpfe), neue Springer
in die Liste, Elo ab erstem Sprung (M 04.07.2015, W 11.07.2015) pro WC-Periode und monatlich vorgerechnet
(`elo_list` M 215, W 212). Lokal: Update season (PDF-Archiv), dann `get-server-db.bat` (lokal = Server).
Im sieberlab-Repo sind fremde Änderungen gestaget (services/mssga): nur mit Pfad committen.
Import (2026-12-13): Zeilen ohne FIS-Code (49 in 7 NQ-Mappen, z. B. CHI/JUN Villach 2016, OPA Villach
2020; Springer ohne Code im PDF) sind nur noch ein Hinweis in `import_log`, kein Exit 1 mehr
(`importer.MISSING_ROW`); vorher stoppte das Update danach (keine Listen, kein Elo).

## Inputs 2026-12-13 Abend (gepusht und deployt a01f12b 20:06, Eintrag 76b5da9 im sieberlab-Repo, nicht gepusht)

Elo › Levels (Unter-Tab): Stufe pro Springer (`tournament.level`, Cup mit den meisten W/Q-Durchgängen,
WC · COC · FC, Frauen AC), Text mit Median-Elo und Chance pro Sprung, Grafiken Rang × Elo und Elo je Stufe.
Zeile «All rounds» zuoberst in Speed/Wind/DGW/Judges · Per round und Speed/DGW · Groups (`allRoundsRow`,
`TAB_CHARTS` mit `all`; sonst Hinweis «Per round only»), Titel «All». Trenner Datum vor Codex
(«Fr 11.12. · 0392»). Jumpers: Ringe 1.2 px, gefüllte Punkte Rand 1.4 px. Jumper › Hills: Doppelklick auf die
DGW-Grafik = alle Sprünge der offenen Wettkämpfe gross (`renderHillsDgw`, `drawDgwBars`). Head-to-head:
innerhalb eines Tages der letzte Durchgang oben. Tooltip: «Speed ± gate trend». Tests SJweb 137 OK.
Analysen (nur lokal, `C:\Daten\Skijumping\Web\rating-test`): `stufen-2026-12-13.html` (WC/COC/FC-Abstand),
`coc-wc-titisee-2026-12-12.html` (Chance COC → WC Top 50/30; Ruka 1. 99 %/67 %, 10. 74 %/19 %, 25. 50 %/8 %).
Vorhersage Ruka COC 13.12. ausgewertet (Spearman 0.78, Resultat Vortag 0.83); Titisee noch offen
(`py evaluate.py "2026-12-13 WC M Titisee 0011.json" "2026-12-13 M WC Titisee HS142"`; Codex filtern, der
Ordner enthält mehrere Wettkämpfe).

## Points › Competitions, Rangregeln, Standings-Import (2026-12-13 spät, gepusht und deployt 0693423 23:36, Eintrag 922ba5d im sieberlab-Repo, nicht gepusht)

Jumper › Points › Competitions (`renderCupComps`, `cupCompRows`): eine Zeile pro Wettkampf mit Cup-Punkten aus dem
Schlussrang (keine Teamwettkämpfe), Rang fett/klein, WC · GP · COC · FC · AC, Saisonbalken mit Total, blaue Linie
zwischen den Saisons, Balken in Cup-Farbe (100 = voll), Wettkämpfe nur in den Standings grau. Rangregeln in
`api.rank_after_cut`: DSQ im Finaldurchgang ab 2025/26 (`DSQ_LOSES_ALL` 2025-05-01) kein Rang, vorher mit den
früheren Punkten eingereiht (Kraft Oberstdorf 25.01.2025: 29.); DNS im Finaldurchgang immer eingereiht (Wolny
Oberhof 15.02.2026: 30.); Ausnahme `api.DSQ_KEEPS` (Seto Klingenthal 13.12.2025: 30.,
zu spät gestartet; richtig, Daniel 2026-12-27). Vinatzer FC Notodden 11.12.2026: DSQ, FIS-Standings geben trotzdem 45 (wohl Fehler, keine
Ausnahme). Gegen die Standings geprüft (Skript im Scratchpad `check_ranks.py`): 2025/26–2026/27 nur diese Fälle.
Grosse DGW-Grafik: dicke Linie zwischen Wettkämpfen, Tooltip «Gate 16». Standings-Import: neueste lesbare
Liste, neues FIS-Layout, AC/OPA-Listen, `PARSER_VERSION` 5 (nächster Import liest alles neu, ca. 10 Min.;
lokal schon neu importiert, Backup `db\backups\sie-before-standings-fix-2026-12-13.db`).
FIS-Reglement 2026/27 (gelbe/rote Karten, DSQ-Arten, Jury-Tabelle) liegt in der Claude-Memory dieses PCs.

## Karten, Equipment, PDF-Links, JWSC 2021 (2026-12-14, gepusht, nicht deployt)

Kartenliste der FIS (https://www.fis-ski.com/DB/v2/download/sanctions/jp, xlsx) in Tabelle `fis_sanction`
(`sie/sanctions.py`, Update-Schritt «FIS cards», lokal importiert: 79 Karten, 8 rot). Lists › Cards (vor Elo,
`renderCards`): Karten der Saison, rechts gesperrt, offene gelbe, pro Nation, pro Regel. WC-Quote rechts:
«Quota cuts (red cards)». Results: Kartensymbol beim Namen (`cardMark`). Jumper › Equipment: eine Zeile pro
DSQ/NPS mit EQCR und Karte, PDF RL/EQCR, Sperre, Tooltip (gesperrte Wettkämpfe, EQCR-Bemerkung, Artikel).
PDF-Links in Points › Competitions, Hills (`hillPdf`) und Elo-Duell. JWSC 2021 Herren: Einzel nach rangierten
Springern gewählt (`rankings._jwsc_results`). Tests SJweb 145 OK. Auf dem Server nach dem Deploy holt das
nächste Update die Kartenliste.

Danach (2026-12-14, committet, nicht gepusht): Lists-Leiste kurz (WC Q, COC W/S, COC, COC Q, FC Q, YC; JWSC am Ende
der Gruppe COC); YC mit Unter-Tabs List (sortieren, filtern) · Suspended / open YC · Rules · Timeline (Balken pro
Springer), Tooltip mit der Kartenkette und dem Red window.
Dann: Köpfe der kleinen Tabellen sortierbar, Suspended mit Until, Timeline mit Spalten und Legende, Red window halb
gelb/rot, Tooltip der Reihe nach mit Yellow window, Link «FIS sanctions list of …».
Dann (2026-12-14): Tab JWSC weg (Rangliste über Competition, Quote unter WC Q);
WC Q unter Platz 45 mit Rang weiter (`next`), ohne Grün; Periodenköpfe ohne «+» gleich hoch; Saisonlisten mit
Stand der laufenden Periode (`running`) und der nächsten Saison wählbar (Quotenvorschau, «–» jenseits eines Jahres).
Dann (2026-12-14, gepusht, nicht deployt): Wettkampf-Köpfe der Listen mit gesperrten Springern (rote Karte) und
Quotenkürzung rot «SLO −1» (`rankings.add_cards`); Cards per nation mit Tooltips (RC/YC, rot zuerst, nach Datum);
PDF in eigener Spalte RL (Hills, Elo-Duell, Punkte zentriert); Elo › Levels: AC auch bei den Herren eigene Stufe.

## Elo neu und Golf-Liste (2026-12-14, deployt d3e9a85 22:37, Eintrag 71f648b im sieberlab-Repo, nicht gepusht)

Ziel jetzt: aussagekräftige Liste der aktuellen Stärke statt Vorhersage. Rückblick-Tests in
`C:\Daten\Skijumping\Web\rating-test` (`golf.py`, `golf_weeks.py`, `training.py`, Ergebnisse `*.txt`; nur dieser PC).
Elo-Standard neu: Alterung «weeks with jumping», Halbwertszeit 4, nur Wettkampf und Quali, keine Obergrenze
(`tournament.DEFAULT_MODE`, `COUNTED`, `JUMP_CAP` 0; `MODEL_VERSION` 2: gespeicherte Listen werden neu gerechnet,
Over time beim ersten Mal langsam; auf dem Server rechnet das nächtliche Update vor). Neuer Unter-Tab Elo › Golf
(`sie/golf.py`, Golf-Weltrangliste mit Feldstärke aus Elo, Grafik Feldstärke der Wettkämpfe, bestes Feld
WM Trondheim 02.03.2025).
Danach (2026-12-14, deployt d3e9a85): YC-Timeline nach dem FIS-Beispiel (rote Karte beendet das Yellow window davor,
Rot, halb/halb = gelbe Karte im Red window, Dunkelrot = rote Karte im Red window); Listen: Kartensymbol statt Punkten (Karte aus anderem Cup nur als Band),
schmales Band (WC, GP, COC, FC, nicht AC), Sperre schwarz-gelb schraffiert (alle Wettkämpfe, die die FIS-Liste als
verpasst nennt, auch in den Köpfen; zwei am gleichen Tag über den Codex), Tooltip mit DSQ und Window
(`rankings.card_state`, `eventCell`); Tooltip der Karten in Listen und Results wie die YC-Timeline (`cardChainLines`),
Namen auf der YC-Seite wie in den Listen; Levels mit Hilfslinien;
Field · All rounds: ☆ pro Grafik (`FIELD1_CHARTS`); Quick-Buttons bei gleichem Jahrgang nach Geburtsdatum; FIS-Beispiele in der Memory (Karten-Regeln).

## Jumper › Info und Karten 2025/26 (2026-12-15, deployt 2a0c288 00:15, Eintrag b0e0814 im sieberlab-Repo, nicht gepusht)

Tab Equipment heisst Info (Blöcke wie die Overview, `renderJumperInfo`): Personal (`personalBlock`, `api.jumper_personal`:
Stammdaten, Personal Best = weitester Sprung im Wettkampfdurchgang, Schreibweisen, Nationen mit Wechseldatum, Skimarken,
Sprünge pro Cup × T/P/Q/W), Form (`drawJumperFormRanks`, `list=form`, `golf.form`: Elo- und Golf-Rang jeden Montag des
letzten Jahres, Periodenlinien, VII stärker; erstes Rechnen 30–60 s, nächtlich vorgerechnet in `tournament.precompute`),
Disqualifications (Timeline 01.06.2025 bis heute + 365 Tage, 36 Monate auf die Breite, `sizeCardTimeline`; Tabelle mit
Spalten RL/EQCR, Kartenzeilen hellgelb/hellrot, Reason breiter). `sie/cards.py`: 2025/26 jede DSQ/NPS (nicht Training)
= gelbe Karte, die nächste = rote, bis Ende Periode VII, ohne Sperre/Quote; überall wie FIS-Karten (Lists › YC mit
Saisonwahl, Listen-Bänder, Results, Springer). Tests SJweb 147 OK.

## Info-Karriere, Equipment control, Elo T/P/Q/C, Link «FIS» (2026-12-15, gepusht, nicht deployt; Server noch 2a0c288)

- 2b0a325: Jumper › Info: Karriere (erster WC-Start/Punkte/Podest/Sieg mit Alter), Resultate pro Cup, Rekorde
  (auch Max. Head-/Tailwind), Schanzen, Teamkollegen; Block «Ranking» (vorher Form) mit Stand-Zeile und zwei
  Grafiken seit 2015 (Elo/Golf wöchentlich, WRL/CRL, Cup-Stände); `sie/cards.py`: ab 2026/27 Karten aus EQCR
  bzw. «YC/RC» der Rangliste, wo die FIS-Liste keine hat; `sie/jumper_info.py`.
- c744324: Overview › Equipment control: Quota cuts, Kuchen «Jumpers with a card», Aggregate oben,
  «Suspended» pro Codex vor Disqualifications (`api.card_effects`: Quali gehört zum nächsten Wettkampf, rote
  Karte am Event sperrt erst ab der nächsten Runde, abgeleitete 2025/26-Karten sperren nicht); WC-Quote zählt
  nur Plätze 1–45 der Allocation List (`rankings.wrl`, `allocated`), Quota cuts nur in ihrer Periode
  (`quota_cuts_for`); YC/RC-Symbol statt DSQ-Dreieck in allen Grafiken; YC-Timeline Saison + 12 Monate,
  Cup = höchste Kategorie; Elo › Levels Text als Info unter den Grafiken.
- 7a42294: Lists › Elo: Buttons T/P/Q/C (List, Matrix, Levels, Over time, Head-to-head; Standard Q+C, nicht
  gespeichert; `tournament.round_types`, `types=`; andere Typen als eigene Variante `weeks/WQT` in `elo_list`);
  Springerseite: T/P/Q/C grau, wo die Ansicht feste Typen nimmt (`J_TYPES_USED`).
- 309fc55: Equipment control: rote %-Balken im Aggregate, feine Linien zwischen den Nationen-Spalten,
  «World Cup Team» bei Teamspringen.
- Verworfen (im Stash `stash@{0}` dieses PCs): Säulendiagramm pro Nation bei Equipment control.
- Entschieden: «P» an der blauen Fläche nur mit Zertifikat; ohne Zertifikat Ersatz K − (HS − K) ohne Buchstaben
  (Lahti HS130 hat kein Zertifikat in der DB).
- Link «FIS» rechts der Wettkampfwahl (`api.fis_event_url`): Eventseite mit der eventid aus `calendar` (nur Saison
  2026/27), ältere Wettkämpfe der FIS-Kalender gefiltert nach Saison und Codex.
- Tests SJweb 149 OK.

## Overview «Short», My charts T/P/Q/C, Golf-Punkte pro Rang (2026-12-16, gepusht, nicht deployt; Server noch 2a0c288)

- Overview zuoberst «Short» (`renderShort`): Golf-Wert (Punkte für den Sieg, pro Wettkampftag, mit Datum der Elo-Liste;
  `shortGolf`, `list=golf&part=events`), Jumpers/Jumps, Nations, Coach requests (nur Quali und Wettkampf), Equipment
  control, NPS/DSQ; rechts Wind- und Gate-Bereich mit comp/real-Balken und n (`fairValues` mit `brief`).
- My charts: T/P/Q/C in der Titelleiste statt Dropdown «Rounds» (`toggleMyType`, gespeichert); Rounds links von Info und
  Favorit, die jetzt neben den Einstellungen stehen.
- Lists › Elo › Golf: «Points per rank: Golf and World Cup» (Kurve, Tabelle); Doppelklick gross auch bei der Feldstärke.
- Golf-Feldstärke neu (`golf._field`, `_starts`): beste 30 Starter minus beste 30 der Welt der gleichen Elo-Liste (nur wer
  in den 10 Springwochen davor oder hier gestartet ist) statt absolutes Elo, weil die ganze Skala über den Sommer sinkt;
  Sieg höchstens 100 (Weltcup Männer meist 80–99, Frauen um 85). Rückblick-Test gleich gut (M 75.2 %, W 76.4 %).
  Offen: untere Cups (COC, FC, AC) liegen im Herbst noch höher als im Januar bis März.
- Listen: ein Design für alle, Springernamen schwarz, beim Darüberfahren unterstrichen (`a[data-jumper]` in app.css);
  Elo › Golf im Stil der anderen Listen (Rang in der Nation).
- Farben: Favoriten-NSA hellblau (`--fav-row`, auf Grün blauer Balken `--fav-bar`), Zeile unter der Maus überall hellgelb
  (`--row-hover`, eine Regel für alle Listen, vor Grün/Zebra; Springerseite eigene Regel). Golf: «Best competition» in
  Spalten. Tooltips: Elo › Over time «13. NAME Elo», Matrix «A beats B in one jump» mit direkten Duellen.
- Namen (2026-12-17): Lists-Tab Elo heisst «SJ Ranking», Elo → SJELO (Ski Jump Elo), Golf → SJWP (Ski Jump World Points),
  Unter-Tab Info → Calculation (`ELO_INFO`: schnell · detailliert · für Mathematiker · Vergleich mit Schach-Elo und OWGR;
  OWGR-Zahlen aus dem Gedächtnis, nicht nachgeschlagen). Intern bleiben `tournament`, `elo`, `golf`.
- Tests SJweb 152 OK.

## Speed × Distanz ± Wind, Gate-Trend, Short in Metern (2026-12-17, gepusht, nicht deployt; Server noch 2a0c288)

- Distance › Per round: dritte Grafik Speed × «Distance ± wind» (`dw` in `api.add_dgw` = Distanz + Windpunkte ÷
  Meterwert, ohne Gate; Trend «(D±W)/Speed» in m per km/h, auch «All rounds»).
- Tooltip: unter DGW grau «Distance + gate» und «Distance ± wind»; in «All rounds»-Grafiken der Durchgang zuoberst
  (`multiTip` mit `withRound`). Der Durchgang («01T») steht jetzt in jeder Grafik einer Zeile, auch der ersten (`makeChart`).
- Gate × Speed mit Trend «Speed/Gate: +0.42 km/h per gate» (`gateSpeedSlope`, Methode wie `api.add_speed_deviation`) und
  Zeile «All rounds» zuoberst mit der Steigung des Wettkampfs (`speed_slope`).
- Overview › Short (`shortEffects`): Spalte 3 Wind mit «Distance per m/s headwind/tailwind» unter den Faktoren, Spalte 4
  Gates/Gate, feine Linie, dann Speed per gate · Distance per gate · Distance per km/h (reale Steigungen aus Fairness).
- Short danach: Gate-Spalte Gates · Gate · Distance per gate · Speed per gate · Distance per km/h ohne Linie; linke Spalte
  nicht mehr auf 500 px gesetzt (`short-main`), Balken 110 px: Short so breit wie die Timeline.
- SJpdf: Die FIS hat ihre PDF-Links von www.fis-ski.com auf assets.fis-ski.com umgestellt (gleiche IDs); das Archiv lud
  darum alles im Fenster doppelt («… (2).pdf»). Links werden jetzt ohne Host verglichen (`pdf_links.link_key`, auch
  `fis_season_check`). Lokal aufgeräumt (104 Kopien weg, 8 neuere FIS-Versionen übernommen, alte in
  `C:\Daten\Skijumping\Web\pdf-archive-backup-2026-12-17`); EQCR Notodden Sa 0395/0397 nachgeladen und importiert
  (DB-Kopie `db\backups\sie-before-eqcr-notodden-2026-12-17.db`). Auf dem Server bis zum Deploy: das nächtliche Update
  lädt im Fenster doppelt; nach dem Deploy dort die « (2)»-Dateien ebenso aufräumen (nur SIE-Archiv).
- Tests SJweb 152 / SJpdf 150 OK.

## Update: Vollständigkeit und Läufe (2026-12-17, gepusht, nicht deployt)

- (a) SJpdf-Archiv: gleiche Datei unter neuem Link nur Link nachführen; neuere FIS-Version ersetzt die alte, alte nach
  `_replaced` im Event-Ordner. Kein « (2).pdf» mehr.
- (b) `update.late_items`: Wettkämpfe der letzten 14 Tage ohne Resultate (Kalender) oder ohne EQCR (W-Durchgang in
  WC/GP/COC/ICOC/FC/OWG/WSC/SFWC) ziehen den Start von «Update short» auf ihren Tag zurück.
- (e) Tabelle `update_run` (300 Läufe, Seite und Timer) mit Schritten, Warnungen, verspäteten Dokumenten;
  ☰ › Update history (`/api/update-runs`, Admins). Lokal getestet: Update short 17.12. 20:00, 12 neue PDFs, 1'20".
- Neu: «FIS cards: not read (HTTP Error 403)» jetzt auch lokal (vorher nur Server); nicht umgangen.
- Tests SJweb 155 OK, SJpdf pdf_archive 31 OK.

## Update today und Update week (2026-12-17, deployt 05a644c 23:02, Eintrag b72d368 im sieberlab-Repo, nicht gepusht)

- ☰ › Update Today (`py -m sie.update --today`, Art `today`): nur Wettkämpfe von heute; bekannte PDFs nur neu, wenn
  die Grösse bei der FIS anders ist (HEAD, `fis_pdf_archive.py --check-changes`, `changed_known`); Mappen heute bis
  +6 Tage; ohne Kalender, Karten, SJELO-Vorrechnen. Lokal: ohne Wettkampf 25 s, 13.12. (30 PDFs) Archiv-Schritt 28 s.
- Server sieberlab (Stand 17.12. 20:27): 2a0c288, 122 « (2)»-PDFs seit 15.12. (nicht in der DB), 0 Karten 2026/27.
  Deploy-Plan (update.sh, Kartenliste aus `Downloads\jp-2027-sanctions-list-export-2026-12-17-20-22-43.xlsx`,
  Aufräumen, Eintrag) vorgelegt, noch nicht freigegeben. Freitag nachts läuft dort Update season.
- Update short mit Nachtprüfungen: Grössenprüfung im ganzen Fenster, Mappen mit «Fehler» neu (`--retry-failed`),
  `window_check` (Q/W ohne Weite/Status, `PRAGMA quick_check`), nachts zuerst Kalender (ca. 3 Min.). Lokal
  `--nightly` 17.12.: 3'49", 2 neuere PROG erkannt (alte in `_replaced`). DB-Kopie
  `db\backups\sie-before-nightly-checks-2026-12-17.db`.
- Umbenannt: «Update short» heisst «Update week» (intern `short`, `--short`/`--week`), «Update today» klein.
- Tests SJweb 158 OK, SJpdf pdf_archive OK.

## Jumper › Overview (2026-12-17, deployt 05a644c, Eintrag b72d368 im sieberlab-Repo)

- Neuer Tab Overview zuvorderst (`renderJumperOverview`), Block «Ranking»: «Last 10 results» (Schlussränge der
  Einzelwettkämpfe, alle Cups, ohne Quali; Cup-Farben; Ort/Datum wie Lists-Köpfe), SJELO/SJWP-Rang der letzten
  7 WC-Perioden + jetzt (Endzahl = aktueller Rang), Punkte (links SJELO, rechts SJWP). Server: `list=form` liefert
  zusätzlich `elo_points`, `golf_points` (`golf._standing`). Erstes Laden der Wochenlisten wie im Info-Tab langsam
  (lokal ca. 1 Min.). Erledigt damit die Idee «Form mit den letzten 10 Rängen».
- Overview danach: Last 10 mit Cup-Linien (gestrichelt über andere Cups), Rang-Grafik wöchentlich (`jovTimeChart`), Spalte 5
  WRL/CRL/Cup-Stände über die gleichen 7 Perioden. Dann: Reihenfolge Last 10 · WRL/CRL/Cups · Rang weekly · Punkte
  weekly; Periodenende als grösserer Punkt (`periodValue`); Doppelklick gross.
- Tab Info aufgelöst: Overview = Personal · Ranking (Stand-Zeile + 4 Grafiken) · Disqualifications; Info-Grafiken
  seit 2015 (`renderFormBlock`) entfernt; AC-DSQ ohne Karte (`cards.NO_CARDS`, Studer Noah: Szczyrk 31.01.26 gelb statt rot); alte Links/My charts «info» → overview.
- Unter den drei Zeitgrafiken ein gemeinsames Zoom-Band (`jovZoomBand`, synchron, Start letzte 7 Perioden, ganz seit
  2015; bei vielen Perioden nur Saisonenden VII). Reihenfolge Last 10 · WRL/CRL/Cups · Rang weekly · Punkte weekly.
- Umbenannt: SJWP heisst jetzt SJP (Ski Jump Points), überall auf der Seite; intern weiter `golf`.
- Tests SJweb 159 OK.

## Menü: Kartenliste und Server-DB (2026-12-17, deployt 3bd4ced 23:16, Eintrag ca5c7ff im sieberlab-Repo, nicht gepusht)

- ☰ › Database: «FIS cards list (download)» (öffnet den FIS-Link im Browser, kein 403), «Import FIS cards list…»
  (xlsx hochladen, `/api/sanctions`; Admins, lokal ohne Login), «Get server DB» (nur lokale Seite des PCs, wie
  get-server-db.bat; kopiert per SQLite-Backup in die offene DB, Server muss nicht gestoppt werden). Lokal getestet.

## Short: Judge points per m (2026-12-18, deployt 00275ca)

- Overview › Short, Gate-Spalte zuunterst: «Judge points per m 0.24 pts/m (0.14 m/m)» (`judgesPerMetre`: Steigung der
  Jpts über die Distanz innerhalb jedes Durchgangs, alle Durchgänge mit ≥ 10 bewerteten Sprüngen zusammen; in Metern
  ÷ Meterwert). Ruka COC 13.12.: 156 Sprünge in 4 Durchgängen.
- Short-Titel mit Geschlecht: «Notodden HS98 ICOC Women» (Men · Women · Mixed), bei Team «Men Team», zwei pro Team
  «Super Team», Einzel und Team im gleichen Ordner «Men + Super Team» (`shortKind`, Startnummern «7-2»).

## PDF-Archiv: Frauen und Männer getrennt (2026-12-18, deployt 00275ca)

- Engelberg auf dem Server: Frauen-PDFs (0322) lagen im Männer-Ordner, ein gemischter Wettkampf. Ursache
  `archive_event`: Ordner nur nach Codex, ohne Geschlecht; ausgelöst durch `2027JP0322PROG (2).pdf` im
  Männer-Ordner (am 15.12. geladen, am 17.12. mit den Kopien gelöscht). `archiv_log.csv` 17.12. 03:56: der Frauen-Event lud
  3 PDFs, im Frauen-Ordner kamen nur 2 an, 0322MSTAT ging zu den Männern.
- Fix in `fis_pdf_archive.py`: nie in einen Ordner des anderen Geschlechts; «PROG (2)» zählt als Programm; Geschlecht aus
  dem Kopf des PDFs (`pdf_gender`, ohne PROG/NCS/PM): fremder Codex mit anderem Geschlecht bleibt dem eigenen Event,
  Widerspruch beim eigenen Codex wird gemeldet. Gegenprobe lokales Archiv: 11 465 passen, 1 Widerspruch (Villach 2020,
  Fehler der FIS).
- Server am 18.12. repariert und 00275ca deployt (22:59; Eintrag `services/sie/deploy/2026-12-18-engelberg-women-men.md`,
  nicht gepusht): 1199 M nur 0323, 1202 W nur 0322, beide 2026-12-18. Server-Patch zurückgesetzt. Backup
  `sie-before-engelberg-fix-2026-12-18-2235.db` löschen, wenn alles geprüft ist.
- Name nach dem letzten Sprungtag schon bei der ersten Mappe (vorher Kalenderdatum, ab der zweiten Sprungtag: Engelberg W
  20.12., M 18.12.); «Update today»/«week» erstellen Mappen von Ordnern bis 6 Tage vor dem Fenster (`FOLDERS_BEFORE`),
  sonst fehlte der Ordner von gestern.
- Schon vorher rot: pdf_to_xlsx 2, season_check 1 (Link ohne Host), raceid_crawler (Import).

## Seite nach einem Update neu laden (2026-12-19, deployt a9316d5 19:53, Eintrag im sieberlab-Repo, nicht gepusht)

- Nach «Update today» fehlte bei Sieber der Wettkampf von Engelberg: Die Daten waren in der DB, der Browser zeigte die
  vorgeladene alte Springerseite (`JUMPER_CACHE`). Neu leert `dataUpdated` (app.js) die Zwischenspeicher und lädt den offenen
  Wettkampf (auch umbenannt mit neuer comp_id) und Springer neu; Prüfung auch beim Zurückkehren auf die Seite.

## SJP: Summe über 52 Wochen, Tabelle nach Perioden (2026-12-19/20, deployt f9b660f 00:28, Eintrag im sieberlab-Repo, nicht gepusht)

- `sie/golf.py`: Summe aller Wettkämpfe von 52 Wochen, alle voll, ganze Punkte pro Wettkampf. Ein Wettkampf ersetzt einen des
  gleichen Cups in der gleichen Woche vom Vorjahr (`_inside`); ausgefallen: weg, wenn die Woche vorbei ist. Vorher
  Durchschnitt mit 40 Springwochen und Abnahme (reichte 15–21 Monate zurück).
- Tabelle wie World Cup 26/27 (`drawGolfTable`): 8 WC-Perioden mit + / −, in der ältesten die ersetzten Wettkämpfe grau.
- Danach: SJP heisst auf der Seite SJP52. Dropdown mit jedem Montag (‹ ›, ← →); bei älterem Datum die späteren Wettkämpfe der
  Periode grau und nicht gezählt. Feldstärke und Punkte pro Rang im eigenen Unter-Tab Field.
- Rechts der Liste «SJP52 over time» und im Tab Over time SJELO mit der gleichen Funktion (`renderLines`, `golf.lines`): Punkte
  und Rang pro Montag seit 2015, gemeinsame Zeitleiste; anfangs 52 Wochen bzw. 14 WC-Perioden. Over time ohne Felder (Q + C, 4 Wochen).
- Overview › Short: Zeile heisst «Field strength» (SJP52-Punkte für den Sieg), SJELO30 und Abstand zur Welt im Tooltip.
- 2026-12-20: Unter-Tabs SJELO · SJP52 · Field · Levels · H2H · Matrix · Calculation (Over time weg, steht rechts der Listen). Ein
  Datum (Montag) für alle; SJELO fest 52 Wochen, Q + C, 4 Wochen Halbwertszeit; ▲▼ auch in SJP52; A/B und Matrix-Klick öffnen H2H;
  Field mit Zeitleiste. Gruppen ohne Verbindung zum Rest werden nicht eingestuft (`tournament._linked`), `MODEL_VERSION` 3:
  alle Wochenlisten beim Deploy auf dem Server neu gerechnet (ca. 4 Min.; losgelöst mit nohup starten, SSH brach ab).
- Jumper › Results › Head-to-head war seit dem Elo-Tab leer (zwei Funktionen `renderHeadToHead`); in Lists jetzt `renderEloDuel`.
- Rückblick-Test (Paare richtig, Männer / Frauen): Summe 74.3 / 75.3 %, beste 20 74.4 / 75.7 %, Durchschnitt 75.3 / 76.9 %,
  Halbwertszeit 10 Springwochen 75.5 / 77.4 %. Daniel wollte die Summe: im Durchschnitt kostet ein Grand Prix Punkte.
- Idee «Punkte × 100» (Sieg 10000) nicht umgesetzt.

## Tooltips, Feldstärke vom Montag, Cup-Filter, Ladezeit (2026-12-21, deployt 484fded 12:11, Eintrag c763349 + Nachtrag im sieberlab-Repo, nicht gepusht)

- SJP52-Zellen: Tooltip mit der Rechnung (Rang, Punkte des Rangs, Feldstärke, Produkt).
- Speed · Per round: erste Grafik Startreihenfolge × Speed, Kugeln in Gatefarbe, Linie bei Gatewechsel unterbrochen.
- Jumper › Jumps: Rk ist der Rang des Durchgangs; Punkte-Grafik der Overview ohne Textüberlagerung rechts.
- Jeder Spaltenkopf jeder Tabelle: Tooltip mit Rechnung und Quelle («Source: …»), alles in `sie/static/head-info.js`
  (`HEAD_INFO`, `HEAD_SOURCES`, `explainHeads` per MutationObserver); Browser-Crawl: 256 Köpfe, alle mit Quelle.
- SJP52-Tabelle: Feldstärke unter dem Datum (Tooltip mit Rechnung: Top 30 am Start, SJELO-Liste, Mittel, 10^(Abstand/600)),
  dort keine roten Karten. Feldstärke nimmt jetzt die SJELO-Liste vom Montag vor dem Wettkampf (vorher Ende WC-Periode);
  in der Quali Ausgeschiedene zählen weiter zum Feld (Daniel: Quali gehört zum Wettkampf). SJP52-Punkte ändern sich leicht.
- Cup-Leiste AC · FC · COC · WC · SF · WM auch in SJP52 (`cupShown`), blendet nur aufgeklappte Wettkampf-Spalten aus.
- Tests SJweb 167 OK.
- Jumper › Overview: Linien zwischen Gruppen schwarz, sonst grau (waagrecht ab Spalte 2); Personal Spalte 3 «Bests»
  (Distanz, SJELO/SJP52 jetzt, best rank, max points mit Datum).
- Ladezeit: Caches gelten bis zur nächsten Datenänderung (`data_generation` + Trigger, `db.NOT_DATA`); nachts gespeichert:
  `jumper_form` (pro Springer, ca. 9 MB) und `precomputed` (Wochenlisten pro Geschlecht, SJP52-Liste, Feldstärken),
  Schritt «Jumper form» im Update (nicht bei Update today, ca. 45 s). Springerseite 3 s statt 30 s.
- Erster Deploy 5945f3f: Update night brach bei «SJELO over time» ab (zirkulärer Import, Version beim Laden gelesen);
  Fix 484fded (`store_version()`, `form_version()`, Test `tests/test_imports.py`), danach Update night OK
  (Jumper form M 1546 / W 608). FIS cards weiter 403.

## myTeam (2026-12-21, deployt 2cff49e 14:49, Eintrag 0791865 im sieberlab-Repo, nicht gepusht)

- Eigene Springer wie eine Favoriten-NSA: Stern-Menü zuoberst «myTeam» an/aus, «Edit…» (Mitglieder ×, Suche lädt die
  Springerliste selbst), Springerseite «+ myTeam»/«✓ myTeam» rechts der Springerwahl. Kugel: Flagge, schwarzer gestrichelter
  Ring (6 Striche) eng um die Gate-Kugel; mit Coach request Striche abwechselnd schwarz und rot/grün; Coach request allein
  gepunktet eng anliegend (`jumpRings`). Favoriten-NSA: Quick-Button in deren Gruppe. Gespeichert `user_prefs` «myteam».
- Springer-Overview Zeitgrafiken: Periodenlabel nahe «now» ausgeblendet (`periodMarks`, `nearEnd`).

## SJP52-Ränge, Namen-Links, YC-Fenster (2026-12-21, deployt 3214bdd 20:48, Eintrag 0288158 im sieberlab-Repo, nicht gepusht)

- Springernamen überall als Link (Results, Equipment control; `jumperLink`, `jumperLinkClicks`); Lists: Unterleiste und Kopf
  bleiben beim Seitwärtsscrollen stehen (`holdHeads`, translateX).
- SJP52 nimmt die Schlussränge nach den Regeln der Rangliste (`api.codex_ranks`, gemeinsam mit `rank_after_cut`):
  DSQ im Final ab 2025/26 kein Rang (Schneider FC Einsiedeln 12.09.2026 war 28. mit 1 Punkt), DNS unter den Finalisten,
  gleiche Punkte gleicher Rang; `golf.store_version`/`jumper_info.form_version` 2 (gespeicherte Listen neu gerechnet).
- Lists › YC: Tooltip mit «Yellow window from … to …» / «Red window from … to …» (Valid from/until der FIS-Liste,
  `cardWindowLines`), beide bei Gelb nach Rot.
- Maximal lottery ausprobiert und verworfen (immer ein Condorcet-Sieger, fast immer SJELO 1.).
- Nach dem Deploy SJELO-Listen und Jumper form auf dem Server neu gerechnet (nohup, nice; M 1546 / W 608).

## H2H, Springer vergleichen, Judges · Compare rounds (2026-12-22, deployt 3112bee 18:10, Eintrag 95a8307 im sieberlab-Repo, nicht gepusht)

- Lists › SJ Ranking › H2H: Springer mit Suche, SJELO und SJP52 beider, Tabelle wie die SJELO-Liste (Cup, Round «04C»,
  Difference A − B, Köpfe bleiben stehen). «Over time»: Klick auf Linien oder Namen vergleicht mehrere, beide Diagramme gemeinsam.
- Gleiche Auswahl auf der Wettkampfseite (`favFocus`, `favSelect`, `rowSelect` in distance-views.js), dieselbe wie die
  Quick-Buttons (`state.teamHighlight`): Compare rounds (Distance, DGW, Judges, Points), Jumpers, Ranking; «Show all (n compared)».
  Klick auf eine weisse Kugel zeichnet auch die Linie dieses Springers; in Compare rounds heftet ein Klick darum keinen Tooltip an.
  Field «Behind the best by rank»: Durchgänge vergleichen (`fieldSelect`, `state.roundPick`), Durchgang am Linienende.
- DGW · Compare rounds: Namen rechts mit Wert wie SJELO, Skala links. Neu Judges · Compare rounds (`renderDgw3(w, BANDS_JUDGES)`,
  Stürze als rotes ▼ unten). Springerfarben `FAV_COLORS` (nach Violett türkis, pink, schwarz statt zwei Grautöne).
- TrueSkill gegen SJELO getestet: kaum besser, SJELO bleibt. Namensliste für SIE in der Claude-Memory dieses PCs.
- Tests SJweb 175 OK.

## Lists mit Dropdown, U23, FIS links, Ski length (2026-12-22, deployt 3fa96ad 22:04, Eintrag 75947ef im sieberlab-Repo, nicht gepusht)

- Lists: Dropdown der Kopfzeile statt Tabs und Unter-Tabs (`RANKING_LISTS`, `selectRankingList` in ranking-views.js; 49 Einträge,
  Suche auch mit alten Kürzeln, Filter M/W, Adresse `#page=rankings&ranking=M.wcu23`). Neu: World Cup U23 (`cup_season(under=23)`,
  Saison 2026/27 ab Jahrgang 2004, stimmt mit den U23-PDFs der FIS), FIS links (`FIS_LINKS`, Stand 22.12.2026), Ski length
  (Rechner und BMI-Tabelle der Specifications 2026/27, 200 cm oben; jede Saison prüfen), SJELO + SJP52 Calculation.
- Over time: Favourite NSA und My choice zugleich (`both=1`, höchstens 20 Linien).
- Auswahllisten Competition/Jumper ohne 400er-Limite (lädt beim Scrollen nach, `morePicker`).
- Tests SJweb 179 OK.

## Documents archive und Periodendaten (2026-12-22/23, deployt a1d546c 10:41, Eintrag 464bbc1 im sieberlab-Repo, nicht gepusht)

- Lists › Documents archive: alle Dokumente der FIS (Reglemente, Quotenlisten, Kalender, Normen) mit jeder Fassung (`sie/documents.py`,
  Schritt «FIS documents» in Update week/season), «New» zuoberst (3 Monate, 10 sichtbar). Ordner `fis-documents` neben dem PDF-Archiv
  (lokal `C:\Daten\Skijumping\Web\fis-documents`, Server `/mnt/storage/sie/fis-documents`). Neue Dokumente oder Adressen: `LINKS` ergänzen.
- Perioden von COC, ICOC und FC pro Saison (`PERIOD_ENDS`), COC-Quote: FIS Cup +1 auf die Basisquote (siehe oben «Periodendaten»).

## Handy-Ansicht (2026-12-23, deployt 7088469 17:52, Eintrag fe82057 im sieberlab-Repo, nicht gepusht; zuerst 969f814 15:06)

- Für das Pixel 8 Pro: `mobile.css`, `mobile.js` (nur Handy, PC unverändert), als App installierbar (`app.webmanifest`). README «Handy».
  Neue Ansichten auch bei 448 × 900 anschauen.
- Antippen: eigenes Tooltip-Fenster für die nächste Kugel (`chartTap`), ECharts-Tooltip nur noch bei `trigger: "axis"`. Grund: auf dem
  Pixel kam der Tooltip meist nicht (wohl `innerWidth`, das ein breiter Tooltip vergrössert: Seite neu gezeichnet; jetzt `pageWidth`). Auf dem Pixel bestätigt.

## Kalender, getrenntes Scrollen, Startplätze, Kartenkorrektur (2026-12-23, deployt 7ae564d 21:04, Eintrag 953ac70 im sieberlab-Repo, nicht gepusht)

- Lists › Calendar (ein Eintrag, Männer oben, Frauen unten; Zeitbalken, Standard 3 Monate ab heute − 2 Wochen): Saison als Zeitleiste mit Perioden, Tooltip mit Training/Probe/Quali/Wettkampf und Uhrzeit aus den
  Programmen der FIS (`sie/programs.py`, `sie/season_calendar.py`, `season-calendar.js`; README). Jeder Import liest neue und geänderte Programme (von Hand: `py -m sie.programs`; auf dem Server am 23.12. 60 eingelesen). Skiflug-WM früherer Jahre fehlen in der DB (z. B. Vikersund 2022, Kulm 2024) und darum auch im Kalender.
- Listen am PC: Tabelle links und Regeln rechts scrollen getrennt (`.crl-left`, `.crl-right`). Startplätze und Artikel-Links: oben
  unter «Periodendaten». Karten bei zwei Wettkämpfen am gleichen Tag über den Codex (Yamamoto). Handy: Antippen und App auf dem
  Pixel vom Benutzer bestätigt.

## iPad-App (2026-12-23, deployt 310bdd2 22:42, Eintrag 9763b44 im sieberlab-Repo, nicht gepusht)

- Installierbar aus Safari (Teilen › Zum Home-Bildschirm), Touch-Bedienung wie am Handy, Layout wie am PC: `touch.css`, `mobile.js`; README «iPad».
  Neue Ansichten auch bei 820 × 1180 und 1180 × 820 anschauen. Nur in Chrome nachgestellt, auf einem echten iPad noch nicht geprüft
  (langes Drücken, Doppeltipp, PDF öffnen und zurück).

## Offene Punkte (2026-12-23, deployt 310bdd2 22:42, Eintrag 9763b44 im sieberlab-Repo, nicht gepusht)

- Lists › Open points (`sie/open_points.py`, `open-points.js`, Tabelle `open_point`; README): jeder Import vergleicht die Schlussränge mit den
  Cup-Wertungen ab 2025/26. Neue Fälle sehen nur Admins (auch ☰ «Offene Punkte zu prüfen: n»), freigegebene alle, mit ⚠ in den Cup-Listen,
  Resultaten und auf der Springerseite; von selbst gelöst, wenn die Wertung wieder stimmt. Punkte bleiben die der FIS.
- Vinatzer ist lokal und auf dem Server freigegeben (die beiden DBs wissen nichts voneinander; Kommandozeile: README). Zu prüfen sind noch Cai (FC Kranj 20.09.2026), Droz Vincent (AC Chaux-Neuve 09.01.2026).
- Seto (WC Klingenthal 13.12.2025, DSQ zu spät gestartet) ist richtig (Daniel, 2026-12-27): `api.DSQ_KEEPS`, vorher `LIST_RANKS`; der Fall löst sich beim nächsten Import. Alle
  anderen DSQ im Final 2025/26 (Material) verloren laut Cup-Ständen auch den 1. Durchgang, das Datum `DSQ_LOSES_ALL` (2025-05-01) bleibt.

## Weltcup-Quote: Regeln pro Saison, JWM-Plätze (2026-12-31, deployt f0a2c3c 10:24, Eintrag e0219be im sieberlab-Repo, nicht gepusht)

- Lists › World Cup Quota rechnet jede Saison nach ihren Regeln (`WC_LIST_RULES` in `sie/rankings.py`, Tabelle und Quellen in der README). Männer:
  bis 2020/21 WRL Top 55, 6 pro Nation, niemand rückt nach, höchstens 7; 2021/22 und 2022/23 Allocation List Top 50, 6 mit Nachrücken, höchstens 7;
  2023/24 Top 45, 5, höchstens 6; ab 2024/25 Top 45, 5, höchstens 7. Frauen vor 2026/27: fest 6 pro Nation. **Neue Regel: dort eintragen.**
- JWM-Plätze gibt es seit 2024/25 (Männer) und 2026/27 (Frauen, `JWSC_QUOTA_FROM`): die ersten 3, einer pro Nation, niemand rückt nach (wer keinen Platz
  holt, steht grau). Gültig bis zum Sonntag vor der Woche der nächsten JWM (Otepää 21.01.2027: bis 17.01.2027), danach erst wieder mit deren Resultat (`jwsc_quota`).
- Danach (2026-12-31, deployt a003f8e 10:43, Eintrag cd89df6 im sieberlab-Repo, nicht gepusht): Eine Periode gilt als fertig, sobald die nächste des gleichen Cups begonnen hat (nach VII ab 1. Mai), auch mit
  abgesagten Wettkämpfen («vollständig, 7 von 8 Wettkämpfen ausgetragen», `rankings._over`). Nachgeholte Wettkämpfe zählen zur Periode, in der sie
  stattfinden; am Freitag vor dem Periodenbeginn der FIS-Liste (Lahti 01.03.2024) zur neuen (`_resolver`; vorher bei uns zur alten).
- Danach (deployt 11329f9 2026-12-31 12:03, Eintrag 84db4db im sieberlab-Repo, nicht gepusht): Periode II 2025/26 der Frauen aus der FIS-Liste (Klingenthal 25.10.2025 war bei uns Periode I); abgekürzte Namen
  der WC-Stände 2022/23 und 2023/24 («LARSON C.») nach Geschlecht zugeordnet, in den Listen der volle Name. Alle WCAL-Listen seit Herbst 2025 (474 Zeilen)
  und die FIS-Quote für Periode IV 2026/27 (Männer, Frauen) stimmen.
- Danach (deployt 11329f9 2026-12-31 12:03, Eintrag 84db4db im sieberlab-Repo, nicht gepusht): Bei mehreren Cup-Ständen vom letzten Tag gilt der mit den meisten gewerteten Wettkämpfen, nicht der höchste Codex. Es fehlte der letzte
  Wettkampf bei ICOC W 2025/26 (Oberhof 15.02.2026), COC M 2021/22, WC W 2020/21, GP W 2017 und OPA M 2016/17. Auf dem Server am 2026-12-31 eingelesen.
  Druckfehler der FIS im Datum: `DATE_FIXES` in `sie/standings.py` (Iron Mountain 03.03.2023).
- **Lokal kein Import von Hand nach «Server-DB holen»:** Die DB ist dann neuer als das lokale PDF-Archiv, `import_standings` nimmt ältere Stände. Zuerst «Update week».
- Danach (deployt 301c0c3 2026-12-31 20:21, Eintrag 2cb7680 im sieberlab-Repo, nicht gepusht): JWM-Tabelle mit den Rängen 4–6 in Grau (nur Info, echte
  Ränge, eine Nation kann zweimal vorkommen); Event › SJELO: Beschriftung «42. [Flagge] TRUNZ F. 31./27.» (Rang nach SJELO zuvorderst).
- Gegenprobe: 17 von 21 WCAL-Listen und 20 von 27 veröffentlichten Quotentabellen gleich; Rest einzelne Plätze. Mit den hergeleiteten COC-Perioden 22 von 27.
  Nicht belegt: Reglemente vor 2023/24 (nur Medien und Foren), Frauen vor 2019/20.

## Vierschanzentournee, Wind › Einfluss (2027-01-02, deployt 3cea4b7 18:12, Eintrag 46e0160 im sieberlab-Repo, nicht gepusht)

- Lists › Vierschanzentournee (`sie/tournee.py`, nach der WRL; Männer alle Saisons, Frauen ab 2026/27): eine Spalte pro Durchgang, Total, Rückstand, ausgefallene
  Durchgänge rot «canceled». Totale gleich wie in allen 47 Tournee-Ständen der FIS im Archiv. Bei gleichem Total gleicher Rang (die FIS zählte einmal weiter).
- Event › Wind › Einfluss (`wind-view.js`): Tabelle pro Durchgang (Urteil, Schwankung σ, Sprung zu Sprung, verschobene Ränge) mit Erklärungen, darunter Wind und Meter
  nur durch den Wind / übrig nach den Windpunkten. Das Urteil vergleicht σ mit 5404 Durchgängen seit Juli 2018 (`WIND_SIGMAS`, fest eingetragen). Ränge nach den
  Punkten des Durchgangs, bei K.-o. darum anders als in der Rangliste. Übersicht › Kurz: Windzeile pro Wettkampf-Durchgang.
- Reiter Gate steht vor Speed.

## Rang im Verlauf, bester Sprung, ganze Startliste (2027-01-02, deployt e895d12 2027-01-02 15:52, Eintrag 9aa2510 im sieberlab-Repo, nicht gepusht)

- Springer › SJELO › Rang im Verlauf (`drawSjeloRank`): SJELO-Rang rot, SJP52-Rang schwarz, Säule pro Wettkampf bis zum Rang, der zum Schlussrang gehört (`reached_rank`).
- Springer › Übersicht › Bestwerte: «bester Sprung» (`fillBestJump`, Quali und Wettkampf; Punkte und deren Rang in der SJELO-Liste), ohne «Weite» (steht in Rekorde). Event › SJELO › Feldstärke: unter dem
  Mittel die übrigen der Startliste (`others`).
- Ausgefallen wegen der vollen SSD: Sicherung und Nacht-Update vom 02.01.2027; das Update ist nachgeholt (15:57), die nächste Sicherung läuft nachts.

## SJELO ab HS 85 mit festem Platz, Springer › SJELO (2027-01-01, deployt e895d12 2027-01-02 15:52, Eintrag 9aa2510 im sieberlab-Repo, nicht gepusht)

- Server-SSD war vom 01. bis 02.01.2027 voll (Jellyfin-Zwischendateien). Marius hat aufgeräumt und die Systempartition auf 400 GB vergrössert (02.01.: 249 GB frei,
  `docs/deployments/2027-01-02-root-disk-cleanup.md` im sieberlab-Repo). SIE braucht 0.75 GB auf der SSD, 11 GB auf der HDD. Vor dem Deploy `df -h /` prüfen.
- **SJELO** (`sie/tournament.py`): nur Schanzen ab HS 85 (`MIN_HS`, ICR Normal Hill), 1500 hat ein fester Platz: Männer 200, Frauen 80 (`PLACE_1500`), vorher der
  Median (ein Kinderanlass hob am 29.01.2023 alle um 180 Punkte). Listen nicht mehr verkettet: jede Grafik zeigt den Wert der Liste des Tages. `MODEL_VERSION` 4,
  auf dem Server alles neu gerechnet.
- Springer › SJELO (neu, `jumper_sjelo.py`, `sjelo-view.js`): Wettkämpfe (Tabelle, «Erw.» immer im Feld des 1. Durchgangs) und Verlauf (Linie, Säule pro Wettkampf,
  Perioden, Ort und Cup, anfangs 4 Monate). Event › SJELO: Springer und Feldstärke (Herleitung). Richter › Ranking statt Compare. README.

## K.-o.-Rangliste ohne Final, Warnung «PDF not read» (2027-01-01, deployt 613feb0 18:47, Eintrag 97312ff im sieberlab-Repo, nicht gepusht)

- Garmisch 01.01.2027 (0024): 2. Durchgang abgesagt, RL = RL1, ohne die Zeile «Not Qualified for Final round» zwischen den Duellsiegern mit Lucky Losern
  und den übrigen Verlierern. Die Prüfung in SJpdf verwarf darum beide PDFs; jetzt `_ko_groups` in `pdf2xlsx_Resultate.py`. 200 Tournee-Listen geprüft.
- Eine Rangliste, die die Prüfung nicht besteht, erscheint jetzt als Warnung «PDF not read» in ☰ › Update history (vorher nur im Protokoll).
- SJpdf-Tests: schon vorher rot sind pdf_download 1, season_check 1, raceid_crawler (Import); pdf_archive im eigenen Ordner starten.

## Event: Resultat, zwei Springer, Verlauf (2027-01-01, deployt 81eaa39 17:54, Eintrag 8beda28 im sieberlab-Repo, nicht gepusht)

- `sie/static/result-views.js` (README, Abschnitt «Resultat, Vergleich und Verlauf»): Übersicht › Resultat zuoberst (Podest und eigene Springer pro
  Wettkampf; wer den 2. Durchgang verpasst: Punkte und Abstand auf den Sieger mit beiden Durchgängen wie im PDF, ohne Meter), Punkte › Springer (woher der
  Abstand zweier Springer kommt), Verlauf (Gate, Wind, Total in Startreihenfolge).
- Resultate: ▲▼ nach dem Rang, Abstand in Punkten und Metern nach dem Total; öffnet den letzten Durchgang. Handy: Weite, Total, Abstand gleich nach dem Namen.
- Geteilter Anlass (COC Engelberg 27./28.12.2026, nur lokal): nach «Server-DB holen» war die DB neuer als das lokale PDF-Archiv, und «Update today» machte aus
  dem unvollständigen Ordner einen zweiten Eintrag. Der Import hält solche Anlässe jetzt zusammen (`import_ranglisten.keep_together`).

## Prüfung nach den Startzeiten, Team-Seite (2027-01-01, deployt 2ec53fe 12:45, Eintrag dff0a7d im sieberlab-Repo, nicht gepusht)

- **Neue PDFs** (`sie/check_times.py`, README «Prüfung nach den Startzeiten»): statt stündlich 16–21 Uhr jede halbe Stunde von 1½ bis 4 Stunden nach jedem
  Start (Training, Quali, Wettkampf), bis die Rangliste da ist, in WC und GP auch der EQCR; dazu immer 18 und 20 Uhr. Höchstens alle 15 Minuten. Startzeit
  aus der Startliste, sonst aus dem Programm, Ortszeit umgerechnet mit den UTC-Spalten der Schanzenliste. `sie-hourly.timer` schaut jede Viertelstunde.
  Zeiten eines Tages: `py -m sie.check_times 2027-01-02`. Gemessen: Quali meist nach 1½ h da, Wettkampf nach 2–3 h, EQCR nach 3–4 h (COC erst nach Tagen).
- Event › Team: Springer nach SJELO sortiert; «Erw.» im Feld der Startliste der Quali (ohne Quali: 1. Durchgang; `team.start_field`); Erw. und Schlussränge
  nur in der Ansicht SJELO; Rang · Speed · DGW mit gleich breiten Spalten; Grafik Wind gegen die anderen mit gleichem Gate (Median, 25–75 %); blasse
  Rang-Bänder in DGW über die Durchgänge (auch Event › DGW und Judges · Compare rounds); SJELO der letzten 10 Wochen.
- Offen: ▲▼ und «besser als erwartet» vergleichen hinten im Feld einen Platz in der Quali (bis 66) mit einem Rang im Wettkampf (bis 50) und sehen dort zu gut aus.
- Schanzenliste, von Daniel zu korrigieren (auf dem Server): Zao HS102 UTC 9/9 und HS 95 % 96.5, Schuchinsk UTC 5/5. Willingen HS145 ist korrigiert.

## Event › SJELO, Team pro Springer (2026-12-30, deployt c7a00e2 19:56, Eintrag 4744f87 im sieberlab-Repo, nicht gepusht)

- Event › SJELO (neu, nach Punkte; `sjelo-view.js`): Resultat gegenüber dem SJELO, ein Balken pro Springer vom eigenen SJELO bis zu dem, das zu seinem Rang
  im Feld gehört; Wettkämpfe untereinander, Namen einmal. Team › Springer hat dafür den Knopf «SJELO» (`teamSjelo`). README, Abschnitt «SJELO».
- Event › Team: «Springer für Springer» mit sechs Grafiken pro Zeile (Speed, Windglück, DGW, Noten, letzte 10, SJELO); Box «Feldstärke, Startplätze und Karten»;
  Windglück-Tabelle, Form und Selektionskriterien von Swiss-Ski entfernt (Kriterien weiter in Lists › SwissSki). Karte beim DSQ.
- Cups ohne Wettkampf seit 45 Tagen und ohne weiteren in der Saison fehlen im Titel (`team.cup_over`).
- Farben überall: SJELO rot, SJP und SJP52 schwarz (`SJELO_COLOR`, `SJP_COLOR`). Die Seite heisst «Schiispringe» (ohne .ch).
- HS 95 % (HS × 0.95 auf 0.5 m abgerundet) gegen alle PDFs geprüft: 4875 von 4889 gleich; Almaty 2016, Hinzenbach 2018 und Oberwiesenthal 2024 stehen dort auf ganze Meter.

## Event › Team: Trainerseite (2026-12-29, deployt 4cbcf09 19:17, Eintrag 9689529 im sieberlab-Repo, nicht gepusht)

- Neuer Tab «Team» nach Results (`team-view.js`, `sie/team.py`, `/api/competition/<id>/team` und `/team/more`): Springer der Favoriten-NSA und von myTeam.
  Auffälliges, Tabelle (Rang, DGW, Speed), Wo liegen die Meter, Windglück, DGW über die Durchgänge, Nationen, Startplätze und Risiko, Form, Schanze.
  Vor dem ersten Wettkampf stehen Form, Schanze und Startplätze oben. Regeln und Grenzwerte: README, Abschnitt «Team».
- m pro km/h: aus den Gates des Anlasses, sonst Median nach Schanzengrösse (`METRES_PER_KMH`). Windglück: jeder Springer mit sich selbst verglichen
  (`team.wind`); die Springerseite (Wind › Windglück) rechnet noch pro Durchgang ohne diesen Vergleich und ist ungenauer.
- Alle Skripte teilen die globalen Namen: vor einer neuen Funktion prüfen, ob es den Namen schon gibt (`teamStyle` in app.js überschrieb eine gleichnamige).

## Sprünge-Tabelle, Cup-Ränge bis Saisonende (2026-12-29, deployt 67edcdc 12:36, Eintrag c954061 im sieberlab-Repo, nicht gepusht; zuerst 5fbb477 09:39)

- Springer › Sprünge: PDF · Zeit · 01T · Durchgang …, Status ganz rechts nach der DGW-Grafik; beim Seitwärtsscrollen bleibt nur «01T» stehen, am PC und
  Handy (`freezeColumns` mit `only`), Text der Event-Zeile bleibt beim Seitwärtsscrollen stehen.
- Übersicht, Grafik «WRL, CRL und Cup-Wertungen»: ein Cup-Rang gilt nur bis zum Ende seiner Saison (`standingEnd`: Sommer 31.10., sonst 30.04.), Cups ohne
  Rang im Zeitraum fehlen in der Legende. Vorher wanderten alte Ränge (OPA 2022/23) bis «jetzt» mit. Tests SJweb 241 OK.

## Provisorische Punkte und Karten, SJP bei den Sprüngen (2026-12-28, deployt c7bc7ac 21:32, Eintrag 99d607d im sieberlab-Repo, nicht gepusht)

- **Provisorische Punkte** in den Cup-Listen (`rankings._provisional`): aus den Schlussrängen, bis der Cup-Stand der FIS da ist; grau kursiv, «prov.».
  Quoten, CRL, WRL und Rankings bleiben offiziell. Gegenprobe: 229 von 231 Wettkämpfen gleich.
- **Provisorische rote Karte** (rosa, `cards._fallback`, `provisional`): zweites «YC» der Rangliste bei offener gelber Karte, bis die Sanktionsliste
  der FIS die Karte hat; ohne Sperre und Quote.
- Springer › Sprünge: Spalte SJP, Feldstärke in der Kopfzeile des Events (Tooltip mit Rechnung), «Weite −20.6m» mit Tooltip (Rückstand auf den Besten
  aus den Rpts; der Name bleibt, Daniel), Wochentag bei der Zeit, mehr senkrechte Linien. Übersicht: Zeitgrafiken starten mit 6 Monaten (`JOV_MONTHS`).
- «Server-DB holen» behält die lokale Kartenliste, wenn sie neuer ist (`server_db.keep_newer_cards`). Tests SJweb 241 OK.

## Speed pro Wochenende, Messfehler, Seto (2026-12-27, deployt 0c13922 22:19, Eintrag 8d500a6 im sieberlab-Repo, nicht gepusht)

- Springer › Speed › «Pro Wochenende» (zuvorderst, `speed.weekends`, `renderSpeedWeekends`): eine Zeile pro Event, eine Säule pro Durchgang (Speed ± Gate-Trend).
- Speed mehr als 6 km/h neben dem Gate-Trend gilt überall als nicht gemessen (`SPEED_OFF`, `api.add_speed_deviation`; 52 Werte, Belshaw 109.8 Sapporo Q
  18.01.2026, Trunz 99.9 Predazzo); Trend und Speed-Ränge danach neu, DB unverändert. Gate 0 zwischen hohen Gates: Speed bleibt, kein Wert zum Trend.
- Speed zum 1.: unten auf −3 begrenzt; zum 10./30.: feste Skala ±3 (`SPEED_SCALE`), darüber hinaus rotes ▲▼ am Rand. Seto: siehe «Offene Punkte».

## SwissSki, Wochenlisten vom Sonntag, Nacht-Update 05–06 Uhr (2026-12-27, deployt 19a4825 20:12, Eintrag c533f1c im sieberlab-Repo, nicht gepusht)

- **Wochenlisten** (SJELO, SJP52, Rankings) tragen das Datum des Sonntags: alle Sprünge bis und mit Sonntag, gerechnet am Montagmorgen (vorher Montag).
  `sie-update.timer`: 05:00–06:00, nach den Wettkämpfen in Amerika.
- Lists › SwissSki Selektionsrichtlinien Kader · WM · JWM (`sie/swiss_ski.py`, `swiss-ski.js`): wer die Kriterien ganz, nach heutigem Stand oder teilweise
  erfüllt. **Jede Saison (Oktober) die PDFs neu lesen** und `LISTS`, `SQUADS_NOW`, `SWISS_LISTS` anpassen. Unsere Auslegung steht in der README.
- Dokumenten-Archiv, Gruppe SwissSki (`sie/swiss_documents.py`): Kaderstatus, Selektionsrichtlinien, Swiss Olympic Card (nur Springer, Abfrage Juni/Juli,
  ohne Kartennummern). Frühere Saisons einmal pro Rechner: `py -m sie.documents --swiss-past` (ca. 8 Min.; **auf dem zweiten PC noch zu machen**).
  Kaderstatus 2018/19 und 2019/20 nirgends gefunden. Tests SJweb 237 OK.
- Zu prüfen: Oberstdorf, ob die Quali 0328 (28.12.) vor dem Wettkampf 0022 (29.12.) die Feldstärke gibt (Startliste eingelesen, Zuordnung stimmt).
- Danach (mit dem nächsten Abschnitt deployt): Startlisten nehmen den Wettkampftag statt des Druckdatums im PDF (`start_lists.head`; für die Quali ohne Wirkung).

## Feldstärke nach der Startliste, SJP, Ski length (2026-12-27, deployt 5722d65 17:35, Eintrag 660f6d2 im sieberlab-Repo, nicht gepusht)

- **Feldstärke** (`golf.field_strengths`, `sie/start_lists.py`, Tabelle `start_list`): definitiv nach der ganzen Startliste der Quali (auch Ausgeschiedene, DNS,
  DSQ), ohne Quali nach der des 1. Durchgangs; provisorisch nach der des Trainings. Die Quali hat im Weltcup einen eigenen Codex und gehört zum
  nächsten Einzelwettkampf des Anlasses, auch über einen Teamwettkampf hinweg. Prüfen: Zuordnung vor dem Wettkampf, erstmals Oberstdorf 28.12.2026.
- **SJP52 wird nur nachts gerechnet** (auch Update week/season von Hand); Update today, stündliche Prüfung, Kartenimport und Deploy zeigen den Stand der
  letzten Nacht. SJELO sofort. Ändert sich der Aufbau der gespeicherten Daten: `golf.FORMAT` erhöhen; ändert sich nur die Regel: `FIELD_RULE`.
- Namen: **SJP** = Punkte eines Wettkampfs, **SJP52** = Summe über 52 Wochen. Overview › Short: Tabelle Rang → SJP beim Darüberfahren oder Antippen.
- Jumper › Jumps: Klick auf einen Durchgang öffnet die Resultate des Events mit markiertem Springer. Ski length: Bindung, FIS-Links, Formel, Grafik, BMI.
- Tests SJweb 223 OK. Vor dem Deploy immer auch alle in einem Prozess laufen lassen (`discover`, wie `update.sh`): einzeln pro Datei fallen Störungen zwischen Tests nicht auf.

## Stündliche Prüfung jeden Tag 16–21 Uhr (ersetzt am 2027-01-01, siehe oben; 2026-12-26, deployt 6970537 14:22, Eintrag 97bcd1b im sieberlab-Repo, nicht gepusht)

- `sie-hourly.timer` (Server) startet `py -m sie.update --hourly`: nur an Tagen mit Event, «Update today» nur bei neuen PDFs oder neuerer
  Fassung (`UpdateJob(only_new=True)`, `event_today`); Läufe ohne Neues nicht im Update history. README «Stündliche Prüfung». Tests SJweb 215 OK.

## Rankings, Vorrechnen, Judges deductions, Levels, Punktekorrekturen (2026-12-26, deployt c0d88d3 14:04, Eintrag 195f859 im sieberlab-Repo, nicht gepusht)

- **Vorrechnen** (`sie/precompute.py`, `sie/page_store.py`, README «Vorrechnen»): nachts, nach jedem Update/Kartenimport der Seite und beim Start
  der Seite (Hintergrund, erster Lauf ca. 4 Min.). Zwischenspeicher `sie-pages.db` neben der DB (ca. 120 MB, nicht im Backup, darf gelöscht werden);
  gültig pro Anlass über `comp_change` (Trigger, `db.EVENTS_OF`) und die Prüfsumme des Codes. Neue Tabelle, deren Änderung die Springerseite betrifft: in
  `EVENTS_OF` eintragen. `update.sh` lehnt ab, solange der Hintergrundlauf nach dem Start noch rechnet (einige Minuten warten).
  Noch beim ersten Mal 1–3 s: SJP52 an einem älteren Datum, H2H.
- Lists › Rankings (M, W; `sie/all_rankings.py`): Punkte und Rang in SJELO, SJP52, WC, WRL, GP, COC, COC Winter, CRL/ICRL, FC, AC, Rang U23–U16 (nach SJELO), pro Montag.
- Lists › Judges deductions (`judging.js`): Abzüge der Sprungrichter (FIS-Richtlinien 15.06.2024, ICR Oktober 2026).
- SJELO › Levels: Favoriten als Kugeln mit Flagge, Linie über alle Cups, Tooltip als Tabelle (Cup, Rang, Total, Durchgänge).
- Beim Öffnen der Seite immer der neueste Event (die Adresse gilt 3 Stunden, `oldAddress`).
- Punktekorrekturen (`api.py`): Weite 0.0 ist kein Sprung, fünfmal 20.0 bei allen = nicht gewertet, Total bei nur einem Durchgang. 21 Springerseiten
  ohne Datum (FC Rasnov 2019) öffnen wieder. Tests SJweb 213 OK.

## Springer › Übersicht, «Event» in der Leiste (2026-12-24, deployt 966e054 17:20, Eintrag f6a01a3 im sieberlab-Repo, nicht gepusht)

- Kopfzeile: «Event» statt «Competition» (Auswahl = ganzer Anlass; Competition/Wettkampf nur für den einzelnen Codex). Intern weiter `competition`.
- Springer-Auswahl nur mit der aktuellen NSA; die Suche findet auch die früheren (`jumperSearchText`).
- Übersicht: Records zuvorderst; Jumps in the database mit «Events» am Anfang; Disqualifikationen pro Saison als Tabelle (DSQ, NPS, YC, RC;
  grün ohne DSQ/NPS, Karten gelb/rot, Blöcke zu 5 Saisons; zählt alle Durchgänge), Tooltip der Zahl mit den Fällen. `jumper_info.dsq` (pro 100, Feld) entfernt.
- Tabs im schmalen Fenster: Scrollbalken unter den Tabs statt darüber. Tests SJweb 202 OK.
- iPad-App: iOS legt einen Weichzeichner über den oberen Rand (WebKit-Fehler 301994); dagegen ein Streifen von 20 px (`--strip`, `.ios-app` in
  `touch.css`). Auf dem echten iPad noch zu bestätigen; reicht es nicht, `--strip` vergrössern.

## Neuer Name Schiispringe.ch (seit 2026-12-30 «Schiispringe») (2026-12-23, deployt 28db11e 14:29, Eintrag 02d442e im sieberlab-Repo, nicht gepusht)

- Die Seite heisst Schiispringe (bis 2026-12-30 Schiispringe.ch; Kopfzeile, Browser-Tab, Login). Adresse weiter skijumping.sie.beer (Domain schiispringe.ch nicht
  eingerichtet); Code, Dienste und Ordner heissen weiter `sie`.

## Drei Sprachen (2026-12-23, deployt a1d546c 10:41, Eintrag 464bbc1 im sieberlab-Repo, nicht gepusht)

- Schwiizertütsch (Standard), Deutsch, Englisch: Flaggen zuoberst im Menü ☰, Wahl pro Browser; das Login ist immer Schwiizertütsch. Der Code schreibt nur Englisch, übersetzt wird bei
  der Anzeige (`i18n.js`, auch Grafiken). **Jeder neue oder geänderte Text im Code gehört in `sie/static/i18n-texts.js`**
  («English¦Deutsch¦Schwiizertütsch», `#` = Zahl, `{}` = Text), die Seite Calculation in `i18n-calculation.js`. README «Drei Sprachen».
- `<option>` immer mit `value` (sonst gilt der übersetzte Text als Wert). FIS-Originaltexte und Abkürzungen bleiben englisch.

## FIS-Kartenliste vom Laptop (2026-12-21)

- sieberlab-Repo am 2027-01-01 über diesen PC nach GitHub gepusht (97312ff, nur unsere 4 SIE-Einträge 2cb7680 bis 97312ff), davor am 2026-12-31 (84db4db,
  15 SIE-Einträge): alle Einträge bis dahin
  sind auf GitHub, auch wo oben «nicht gepusht» steht.
- sieberlab-Repo am 2026-12-21 über diesen PC nach GitHub gepusht (67be6ab: Merge mit GitHub main, nur unsere 9 SIE-Einträge
  2026-12-15 bis 2026-12-21, nichts von Marius/Robin). Der Server-Checkout selbst bleibt unverändert (HTTPS-Remote ohne Zugang).

- Download bleibt ein Klick (FIS 403 für Skripte, nicht umgangen). Windows-Aufgabe «SIE FIS cards» (alle 10 Min.,
  `fis-cards-watch.pyw`, `sie/cards_watch.py`): neueste `jp-…-sanctions-list-export-….xlsx` im Download-Ordner → lokale DB →
  `https://skijumping.sie.beer/api/sanctions/upload` (Bearer-Schlüssel, Server nur SHA-256 in `meta`), sonst SSH → Archiv
  `C:\Daten\Skijumping\Web\fis-cards`; nur neuere Listen (`sanctions.import_named`). Schlüssel nur auf dem Laptop
  (`C:\Daten\Skijumping\Web\cards-upload-key.txt`); auf dem zweiten PC eigenen Schlüssel machen und Hash auf dem Server
  setzen (ersetzt den alten: nur ein Schlüssel). Log `cards-watch.log`.
- Abend-Erinnerung (2026-12-21): ab 20:00 einmal Windows-Meldung «FIS-Kartenliste holen?» mit Knopf (öffnet den FIS-Link im
  Browser; Download bleibt ein Klick), nur wenn jemand den Laptop benutzt (`user_present`, 2026-12-22: im Standby um 20:00
  ging sie ungesehen durch), sonst bei einem späteren Lauf; seit 2026-12-31 bleibt sie stehen, bis man sie
  schliesst, und kommt stündlich wieder (höchstens 3-mal pro Abend), bis die Liste da ist; bei gescheiterter Übertragung «Internet/VPN» einmal pro Datei.


- Deploy 2026-12-17 23:02 (05a644c): Karten 2026/27 aus Datei eingelesen (79, 8 rot), 123 « (n).pdf» im Server-Archiv weg
  (109 gleich, 14 neuere FIS-Versionen, alte in `_replaced`). Fr 18.12. nachts Update season: baut die Mappen mit den 14
  neueren PDFs neu und liest alle Standings neu (PARSER_VERSION 5). Danach prüfen (☰ › Update history).
- Server: «FIS cards» bekam beim Deploy HTTP 403 von der FIS (lokal ging es); nicht umgangen. Prüfen, ob das nächtliche
  Update die Karten holt (`journalctl --user -u sie-update.service`); sonst Liste lokal speichern und mit
  `python -m sie.sanctions --file <xlsx>` auf dem Server einlesen.
- Server: der nächste Import (nächtlich oder Update season) liest wegen `PARSER_VERSION` 5 alle Standings neu (ca. 10 Min.).
- Port-8000-Server nach Python-Änderungen neu starten.
- Deploy a00b4a0 und 17ecc92 auf sieberlab am 2026-12-11 (Mappen neu, Import OK, Eintrag services/sie/deploy/2026-12-11-lists-jwsc.md committet 010f25e, nicht gepusht). Nächster Deploy mit Rückfrage. Nach dem Deploy
  liest der nächste Import alle EQCR neu (Lahti 0388 prüfen).
- Arbeitsmappen mit Skimarken (ab Nov. 2026) in SJpdf neu erstellen und importieren.
- Nicht selbst getestet: Hover in D3 und P2; Tooltip mit mehreren Sprüngen im
  Detail; Fair mit wenig Rückenwind oder einem Gate.
- `.claude/launch.json` (lokaler Start mit `SIE_OPEN=1`) ist absichtlich nicht im Git.
