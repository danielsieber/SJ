# SJweb – SIE, Skijumpers Irrelevant Engine

Homepage, die die Daten aus SJpdf als zoombare Grafiken zeigt. Plan und
Entscheide: [PLAN.md](PLAN.md).

## Datenbank

SQLite, eine Datei, nicht in Git und nicht im Cloud-Ordner:

1. Umgebungsvariable `SIE_DB`, falls gesetzt
2. `C:\SJdata\sie.db` (Windows), `/var/lib/sie/sie.db` (Linux)

```powershell
py -m sie.paths
```

zeigt die Datenbank und den SJpdf-Datenordner (`sj_paths.py`).

## Import

```powershell
cd C:\repos\SJ\SJweb
py -m pip install -r requirements.txt
py -m sie.importer
```

- liest die Sheets `FIS_Code`, `SpringerID`, `Liste_Schanzen_ID` und
  `Event_ID` von `SJ-Listen.xlsm` (Werte, wie Excel sie zuletzt berechnet
  hat; die Datei darf in Excel offen sein). Springer und Schanzen werden bei
  jedem Lauf ersetzt, der Kalender behält ältere Saisons.
- liest die Sheets `Ranglisten` der xlsx aller Event-Ordner des
  PDF-Archivs direkt (`archive_rows` von SJpdf `merge_ranglisten.py`: eine
  Runde in zwei Ordnern nur einmal; rund 300'000 Sprünge, knapp 3 Minuten),
  ohne die grosse `FIS-Ranglisten 2016-27.xlsx` (mit `--merged` liest er
  wie früher diese Datei; `--archive` wählt ein anderes Archiv). Ergibt
  dieselbe DB wie über die grosse xlsx. Jede Runde (JumpID) ersetzt
  die Sprünge dieser Runde in der DB, andere Runden bleiben. Jeder Sprung nur
  einmal: Eine Runde mit gleichem Codex und gleicher Liste (Source_RL), aber
  anderer JumpID (Event-Ordner am Sonntag mit dem Datum des Sonntags
  umbenannt), ersetzt die alte; ein Wettkampf ohne Runden wird gelöscht.
  Kette ohne Excel: `fis_pdf_archive.py` → `archive_xlsx.py` →
  `py -m sie.importer`.
- `--ranglisten <xlsx> ...` liest stattdessen die xlsx einzelner
  Event-Ordner, `--skip-listen` / `--skip-ranglisten` lassen einen Teil weg,
  `--db` wählt eine andere Datenbank.
- SJpdf kann Springer und Schanzen auch aus der DB lesen statt aus
  SJ-Listen.xlsm (`--listen C:\SJdata\sie.db` oder `SJ_LISTEN`): Schritt
  zum Betrieb ohne Excel. Ein Alias darf auf zwei Springer zeigen (Vater und
  Sohn), jede Schreibweise einer Schanze behält ihren DGW-Wert; ältere
  Datenbanken werden beim Öffnen angepasst (`db.migrate`).
- Ein Ersatz-FIS-Code, der in `SpringerID` als `FIS 900027` -> `7549`
  steht, wird durch den richtigen Code ersetzt. Ein FIS-Code zweimal in einer
  JumpID wird nur einmal übernommen (Warnung).
- Die FIS-Links der PDFs (`pdf_links.csv` jedes Event-Ordners) kommen in die
  Tabelle `pdf_link` (`sie/pdf_links.py`, allein: `py -m sie.pdf_links`). Die
  Seite verlinkt die PDFs damit direkt auf fis-ski.com, auch auf einem PC mit
  der Server-DB, dessen Archiv den Ordner nicht hat; ohne Link geht `/pdf/…`
  über den Server (pdf_links.csv, sonst die PDF des Archivs).
- Jeder Lauf steht in der Tabelle `import_log`, die Zeit des letzten Laufs in
  `meta.last_update` (Startpunkt für den Button «DB aktualisieren»).

## Tabellen

| Tabelle | Inhalt |
|---|---|
| `jumper`, `jumper_alias` | Sheets `FIS_Code`, `SpringerID` |
| `hill`, `hill_alias` | Sheet `Liste_Schanzen_ID` (eine Zeile pro SchanzenID; `hill_alias` = Schreibweise der PDFs) |
| `calendar` | Sheet `Event_ID` |
| `competition` | Wettkampfkopie, z. B. `2026-09-13 M FC Einsiedeln HS117` |
| `round` | Runde (JumpID), Typ T/P/Q/W, Codex, Quell-PDFs |
| `jump` | eine Zeile der Ranglisten; Schlüssel (Runde, FIS-Code) |
| `fis_sanction` | Gelbe und rote Karten der Saison aus der Kartenliste der FIS (`sie/sanctions.py`, https://www.fis-ski.com/DB/v2/download/sanctions/jp, xlsx), jedes Update holt sie neu (Schritt «FIS cards»); die FIS hat die Karten auf 2026/27 gelöscht, seither 12 Monate gültig. Ab 2026/27 ersetzen Karten aus dem EQCR («Yellow/Red Card») oder dem DSQ-Grund der Rangliste («YC/RC») fehlende Karten der FIS-Liste (12 Monate gültig, rote beendet die offene gelbe, ohne Sperre/Quote; DSQ ohne Kartenvermerk keine Karte; eine gelbe bei offener gelber = rote; jede rote, die die FIS-Liste noch nicht hat, ist provisorisch und überall rosa, `provisional`; `cards._fallback`). Saison 2025/26 (vor der Liste) abgeleitet in `sie/cards.py` (`derived`, `all_cards`; nicht gespeichert): jede DSQ/NPS der Ranglisten (Quali, Probe, Wettkampf; nicht Training) = gelbe Karte, die nächste bei offener gelber = rote Karte (beendet die gelbe; bei laufendem Red window 2. rote), alle Windows bis zum Ende von WC-Periode VII 2025/26, ohne Sperre und Quotenkürzung; gleich dargestellt wie FIS-Karten (Lists › YC mit Saisonwahl, Listen-Bänder, Results, Springer) |
| `cup_standing`, `cup_standing_event`, `cup_standing_file` | Cup-Wertungen aus den Standings-PDFs des Archivs (`sie/standings.py`): die neueste lesbare Liste (bis 5 Versuche, übersprungene im Log), Layouts FIS alt, FIS ab Dez. 2026 («CUP STANDING», «Athlete»), AC/OPA (Rang ohne Punkt, Männer und Frauen in einer Datei); `PARSER_VERSION` 5 |

## Webseite

```powershell
cd C:\repos\SJ\SJweb
py -m sie.web
```

startet den Server auf http://localhost:8000 (`--port`, `--host`, `--db`).

Rechts der Wettkampfwahl der Link «FIS» (nur Wettkampfseite, `api.fis_event_url`, `fis_url`): die FIS-Eventseite
mit der eventid der Tabelle `calendar` (nur die Saison der Listen, z. B. 2026/27); ältere Wettkämpfe ohne eventid:
der FIS-Kalender gefiltert nach Saison und Codex (`racecodex=`), dort ein Klick zum Event.
Die Seite liest die DB nur (read-only).

- Oben: Titel, Seiten-Tabs Competition / Jumper, Wettkampfauswahl
  (neueste zuoberst, keine zukünftigen; beim Öffnen der Seite immer der neueste, ausser
  bei einem Link mit `#comp=` oder beim Neuladen innert 3 Stunden, `oldAddress`) mit Suchfeld und Toggles M / W / A
  (A = Mixed; ein einzelnes M, W oder A in der Suche filtert das Geschlecht,
  andere Wörter dürfen irgendwo im Namen stehen), Info-Knopf ⓘ (Symbole,
  Formeln, Ränge und Balken), Stern für die Favorit-NSA
  (leer: keine, voll: mindestens eine; Liste mit den NSA des Wettkampfs,
  Klick schaltet ein/aus, mehrere möglich, None), auf den Grafik-Tabs
  «Rounds 7/7» (Liste 01T, 02P …: Durchgänge ab-/anwählen; All, None, Comp),
  ganz rechts ☰: «Update DB» (siehe unten) und Alter der letzten
  Aktualisierung (12', 3h, 4d), Listen Hills und Jumpers, Logout.
- Unter der Kopfzeile zwei Leisten (seit 2026-12-11, «Was × Wie»):
  - Erste Leiste «Was» in drei Gruppen mit sichtbarer Lücke (dunkleres
    Grau, Gruppen oben abgerundet): Overview · Results · Team ┃ ★ My charts · Gate ·
    Speed · Wind · Distance · DGW · Judges · Points · SJELO ┃ Field. Beide Leisten
    gleich hoch, ohne Farben; der gewählte Tab weiss, fett, mit dickem grünem
    Strich unten, die anderen grau.
  - Zweite Leiste «Wie», je nach «Was»: Per round · Compare rounds · Jumpers ·
    Ranking · Groups (grau, wo es die Ansicht für die Grösse nicht gibt);
    bei Results die Durchgänge 01T, 02P … (Rangliste), bei Field All rounds /
    Per round. Jede Grösse merkt sich die zuletzt gewählte Ansicht.
  - Ansichten (Schlüssel `grösse.ansicht`, URL `#comp=…&tab=dgw.compare`;
    alte Links wie `tab=DGW3` oder `tab=01T` werden umgeleitet):

    | Ansicht | früher |
    |---|---|
    | `speed.round` / `speed.groups` / `speed.jumpers` | Speed (Start order × Speed, Speed × Wind, × Distance, TAS × Wind / NSA, Ski / Springer) |
    | `gate.round` | Gate |
    | `wind.round` | Wind |
    | `distance.round` / `.compare` / `.jumpers` / `.ranking` / `.groups` | Distance (Startpos., Punkte-Linien) / D1 / D2 / D3 / Distance NSA, Jahrgang |
    | `judges.round` / `.jumpers` / `.ranking` | Judges / Springer / Einfluss der Haltungspunkte auf das Klassement |
    | `points.round` / `points.compare` | P2 / P1 |
    | `dgw.round` / `.compare` / `.jumpers` / `.ranking` / `.groups` | DGW2 / DGW3 + DGW1 / Springer / Rangliste (früher unter DGW3) / DGW4 |
    | `field.all` / `field.round` | F1 / F2 |
    | `info`, `results.01T` | Info (auch der frühere Tab Fair), Durchgangs-Tab |
    | `team` | neu 2026-12-29 |
    | `sjelo.jumpers` / `sjelo.field` | Resultat gegenüber dem SJELO (bis 2027-01-01 `sjelo`) / Herleitung der Feldstärke |

  Trial und Qualification ohne Nummer (nur eine pro Codex).
- Resultat, Vergleich und Verlauf (`sie/static/result-views.js`, seit 2027-01-01):
  - Übersicht › Result (zuoberst, `renderResultBlock`): pro Wettkampf das Podest und die eigenen Springer (Ränge wie in der Rangliste, `ranks` von
    `/api/competition/<id>/team`), Total, Rückstand in Punkten und (grau) Metern (÷ Meterwert); wer nach dem 1. Durchgang
    ausscheidet: dessen Punkte und der Rückstand auf den Sieger mit beiden Durchgängen wie in der Rangliste der FIS, ohne Meter; Teams: Summe der Springer. Davor bzw. dazwischen «Next»: die noch
    nicht gesprungenen Wettkämpfe des Anlasses ab heute mit Startzeit am Ort (`team.upcoming`: FIS-Kalender, Zeit aus der Startliste, sonst aus dem
    Programm) und die Favoriten nach SJELO.
  - Results (`gapColumns`): ▲▼ nach dem Rang (gewonnene oder verlorene Plätze im Durchgang, in Klammern der Rang davor), nach Total «Gap» (Punkte hinter
    dem Ersten) und m; Klick auf den Abstand: Points · Jumpers mit dem Ersten. Nicht bei Teams. «Results» öffnet den letzten Durchgang (`latestResults`);
    innerhalb des gleichen Anlasses den zuletzt gewählten. Handy: zuerst Rang, Name, Weite, Total, Gap, ▲▼; Startnummer, Startplatz und Jahrgang zuletzt
    (`phoneColumns`).
  - Points · Jumpers (`renderDuel`): zwei Springer, woher der Abstand kommt, Schritt für Schritt: Richter = Differenz der Jpts; Speed = Differenz des
    Speed ± Trend × Meter pro km/h (`metresPerKmh`) × Meterwert (Schätzung); Sprung = Rest. Die Summe ist genau der Abstand in der Rangliste. Nur
    Durchgänge, in denen beide gesprungen sind.
  - Judges · Ranking (`renderJudgesRanks`, statt Judges · Compare rounds): pro Einzelwettkampf eine Säule pro Springer in der Reihenfolge der Rangliste:
    Plätze, die er durch die Haltungspunkte gewonnen (grün) oder verloren (rot) hat, gegenüber einer Rangliste ohne Jpts (= alle hätten die gleichen
    Noten: pro Sprung der Median). Verglichen nur in der Gruppe (`judgesRanks`): Finalisten, im 1. Durchgang Ausgeschiedene, im K.-o. Sieger und Verlierer; gestrichelt die
    Grenze. Darüber, wer nur dank der Noten im Final war und wer ihn deswegen verpasst hat (`judgesCut`, nicht im K.-o.). Unten: Rang · Name · Rang ohne
    Haltungspunkte. Ränge aus `/api/competition/<id>/team`. Gelber Balken auch über den Namen und für den gleichen Springer in allen Wettkämpfen,
    ein Tooltip mit einer Spalte pro Wettkampf.
  - Course («Verlauf», `renderCourse`): pro Quali- und Wettkampfdurchgang in Startreihenfolge Gate (Linie: Gate der Jury), Wind und Punkte mit der
    Führung (Namen: `leadNames`, wo Platz ist); gestrichelt jeder Gatewechsel. Tabelle darunter: Median von Wind, Speed, Weite und DGW pro Gate-Block.
- SJELO · Field strength (`renderFieldStrength` in `sjelo-view.js`, `/api/ranking?list=golf&part=field&comp=<id>` = `golf.field_detail`): Herleitung der Feldstärke
  eines Einzelwettkampfs (Knöpfe bei mehreren). Nebeneinander die besten 30 der Startliste und die besten 30 der Welt, je mit dem Rang der SJELO-Liste (dort zählen auch nicht aktive, darum Lücken), dazwischen die
  Differenz pro Zeile; grün: in beiden Listen; Springer unter der Maus in beiden gelb. Unter dem Mittel
  die übrigen der Startliste (`others`, zuletzt die ohne SJELO mit «–»), sie zählen nicht. Rechts die Rechnung (Mittel, Abstand, 10^(Abstand / 600)), SJP pro Rang und wer
  zählt (ohne SJELO, nicht aktive). Immer frisch aus den SJELO-Listen gerechnet, die übrigen Seiten nehmen für vergangene Wettkämpfe den Wert der letzten Nacht.
- SJELO · Jumpers (`sie/static/sjelo-view.js`, Daten von `/api/competition/<id>/team`): Resultat gegenüber dem SJELO, eine Grafik, die Einzelwettkämpfe untereinander. x: Springer
  nach SJELO vor dem Anlass (Liste vom Sonntag davor, für alle Wettkämpfe gleich), links der schwächste; y: SJELO-Skala. Säule vom eigenen SJELO bis zu dem, das zu
  seinem Rang im Feld gehört (Rang 5 = das fünftbeste SJELO, `sjeloField`), grün besser, rot schlechter; Zahl = Differenz in SJELO. Namen einmal zuunterst:
  «25. [Flagge] SIEBER M. 19./15.» = Rang nach SJELO (im letzten Wettkampf mit Rang), Flagge, Name, Ränge der Wettkämpfe (– ohne Rang, dort leer); Favoriten rot. Feld: wer einen
  Schlussrang (`api.codex_ranks`) und ein SJELO hat (gerechnet mit dem Rang unter diesen); ohne SJELO weggelassen (Name oben), DSQ und in der Quali Ausgeschiedene nicht dabei.
  Ein Tooltip für alle Wettkämpfe, Klick auf einen Springer hebt ihn hervor (`rowSelect`).
- Team (`sie/static/team-view.js`, `sie/team.py`, `/api/competition/<id>/team`): der Event für Trainer, mit den Springern der
  Favoriten-NSA und von myTeam. Umschalter «Compared with» Top 10 / 30th (Mittel der besten 10 bzw. der Plätze 28 bis 32 des Durchgangs).
  - Reihenfolge der Springer überall nach SJELO vor dem Anlass (`teamRows`), ohne SJELO am Schluss.
  - What stands out (`teamNotes`): Sätze nach festen Regeln. DSQ/NPS mit Karte; Finaldurchgang um höchstens 3 Punkte verpasst; in jedem
    Wettkampf mindestens 5 Plätze besser oder schlechter als erwartet (vor dem ersten Wettkampf: in der Quali); vom ersten zum letzten
    Wettkampf mindestens 5 m mehr oder weniger aus dem Sprung bei gleichem Speed (unter 3 m); Speed in den Wettkampfdurchgängen im Mittel
    mindestens 0.5 km/h unter oder 0.3 über dem Gate-Trend.
  - Jumpers: Rang, Speed ± Trend oder DGW pro Durchgang (Spalten in allen drei Ansichten gleich breit); nur in der Ansicht «SJELO» dahinter Exp. und Schlussränge: «Exp.» = Platz nach SJELO (Liste vom Sonntag vor dem Anlass) in der Startliste der Quali
    (auch Ausgeschiedene; ohne Quali des 1. Durchgangs; `team.start_field`); Schlussränge (`api.codex_ranks`) mit ▲▼ ab 3 Plätzen. Neben DSQ und NPS das Symbol der Karte, die es dafür gab (`teamDsqCard`). «SJELO» statt der
    Durchgänge: liegende Balken wie in Event › SJELO, eine Spalte pro Einzelwettkampf, gleiche Skala (`teamSjelo`).
  - Where are the metres (`teamMetres`): Abstand zum Vergleich in m im 1. Durchgang jedes Einzelwettkampfs, Mittel (sonst Quali, sonst der letzte
    Durchgang nach DGW): Total = Differenz der Rpts ÷ Meterwert; Judges = Differenz der Jpts ÷ Meterwert; Speed = Differenz der Speed ± Trend ×
    m pro km/h; Jump = Rest (Absprung, Flug, Material). m pro km/h = m pro Gate ÷ km/h pro Gate des Anlasses (`metresPerKmh`), eine
    Schätzung; wo der Anlass keinen brauchbaren Wert gibt (unter 3 oder über 15 m, Trend ausserhalb 0.2 bis 0.7 km/h pro Gate),
    der Median nach Schanzengrösse (249 Anlässe seit Sommer 2024): unter HS 105 5.7 m, bis HS 124 6.4 m, bis HS 184 6.7 m, Skiflug 12.5 m.
  - Nations: Mittel der besten vier DGW, nur Nationen mit vier Springern. DGW over the rounds: DGW-Werte (nicht Ränge: im Training
    springen nicht alle), dahinter blass die Bänder der Ränge wie in DGW · Compare rounds (`dgwBandSeries`), unten an der Skala der
    eigenen Springer abgeschnitten, Hover und Klick wie in den anderen Grafiken (`favSelect`); Maus auf einem Springer irgendwo auf der Seite: die anderen blass.
  - Speed im Team: Ansicht «Speed» mit Zeile «Mean of the team»; Satz unter What stands out (`teamSpeedNote`): im Mittel mindestens 0.3 km/h unter
    dem Trend und drei Viertel langsam = eher Ski oder Wachs; nur einer (mindestens 0.5) = eher die Anfahrt. Weitere Sätze: Noten in jedem
    Wettkampfdurchgang tiefer und im Mittel mindestens 1.5 unter dem Trend Jpts × Weite (`teamJudgesGap`, ohne Stürze); Training gegen Wettkampf ab 5 m
    (`teamTrainingGap`, nur gegen die Springer beider Durchgänge); Windglück ab 3 m.
  - Wind luck (`teamLuck`, `team.wind`): (Wind − Median) × m pro m/s + (Wpts − Median) ÷ Meterwert, Mittel der Wettkampfdurchgänge. m pro m/s: ein
    Wert pro Anlass, jeder Springer mit sich selbst verglichen. Die Besseren starten später bei anderem Wind; ein Trend über alle Springer
    verwechselt das (110 Anlässe: Unsicherheit 0.6 statt 1.4 m pro m/s). Gerechnet in `api.wind_slope`; die Springerseite (Wind › Wind luck) nimmt denselben Wert (unter 60 vergleichbaren Sprüngen: kein Windglück). Gezeigt unten pro Springer.
  - Farben der Tabelle Jumpers (`teamRankColor`): Rang 1–3 gelb, 4–10 grün, 11–30 blau, 31–50 orange, ab 51 rot, je besser desto kräftiger (ab 80
    gleich); Ansicht DGW nach dem DGW-Rang; Ansicht Speed: Balken ab der Mitte, + grün, − rot, ganze Hälfte = 1 km/h.
  - Field strength, places and cards (vor dem ersten Wettkampf oben, danach unten): Feldstärke mit Tooltip wie in Overview › Short (`shortGolf`); Quote WC und COC (Männer)
    dieser und der nächsten Periode, letzter Springer in der Liste mit Vorsprung, nächster mit fehlenden Punkten; Quotenkürzungen; offene Karten und
    Sperren am letzten Tag des Anlasses (`team.more`, `/api/competition/<id>/team/more?fis=…&nsa=…`, nach der Seite geladen).
  - Jumper by jumper (`teamPeople`, zuunterst; gezeichnet beim Hinscrollen, Daten der Springerseite): eine dünne Zeile pro Springer, nur dieser Anlass.
    Eine Zeile pro Durchgang, auf gleicher Höhe (`teamBarRows`, + grün nach rechts, − rot nach links, ohne Wert keine Mittellinie): Speed ± Trend (±1 km/h), Wind in m/s mit dem Gate links («G12») und einem
    schwarzen Strich beim Median der anderen mit dem gleichen Gate im Durchgang, grau dahinter ihr 25. bis 75. Perzentil, Windglück (`teamLuckRounds`, ±2 m, auch Training und Probe; das Mittel hier über alle Durchgänge), DGW (`dgwCells`), Jpts ± Trend der Jpts über die Weite im Durchgang (`teamJudgesGap`, ±2 Punkte, die Jpts
    rechts; Stürze ohne Balken), letzte 10 Resultate (`drawLastResults`) und SJELO der letzten 10 Wochen, beides bis und mit diesem Anlass.
    Titel, alles am letzten Tag des Anlasses (`team.more`): Rang und Punkte in SJELO (± 4 Wochen), SJP52 (`team.sjp52`) und den Cups (`team.cups`, provisorische grau kursiv; ein Cup
    ohne Wettkampf in den letzten 45 Tagen und ohne weiteren in seiner Saison fehlt, `cup_over`). Der erwartete Rang (Exp.) kommt aus der Liste vor dem Anlass. Erklärungen der Überschriften: `TEAM_HEADS` (`title`).
- ★ My charts: die eigenen Lieblingsgrafiken als Bericht, für jeden Wettkampf.
  - Hinzufügen: ☆ in der Werkzeugleiste einer Grafik pro Durchgang (ID z. B.
    `wind.round.dg-wind`, `gate.round.speed`, `field.round.gap`), bei ganzen
    Ansichten (Compare rounds, Jumpers, Ranking, Field All rounds) «☆ My charts» rechts in
    der oberen Leiste. Field · All rounds: jede der drei Grafiken auch einzeln mit ☆ (`field.all.rank`,
    `field.all.bands`, `field.all.near`, `FIELD1_CHARTS`; im Bericht allein mit Durchgangs-Legende und Top 1/10/30,
    `renderField1(body, which)`). Gelb ★ = schon drin, Klick entfernt.
  - Bericht: eine Seite zum Scrollen in der eigenen Reihenfolge; Grafiken
    pro Durchgang als Zeile von links nach rechts (gleiche Skala), ganze
    Ansichten in voller Breite; gezeichnet erst beim Hineinscrollen.
    «Gate × Speed ›» öffnet die Ansicht; dort führt «‹ Back to My charts»
    rechts in der Leiste zurück zur gleichen Grafik im Bericht.
  - «All rounds · n …» vor 01T, wo ein Zusammenzug Sinn macht ((D+G)/DGW ×
    Wind, Speed × Wind, TAS × Wind, Judges × Distanz/Wind, Groups, Gate ×
    Speed; nicht bei × Startposition, den Punkte-Linien und Field): gleich
    gross wie die anderen, Hintergrund leicht blau, Titel fett mit den Farben der Durchgänge,
    Trennlinie vor 01T; Punkte in Durchgangsfarbe, ein Trend über alle.
  - Dieselbe Zeile «All rounds» steht auch in den Tabs Speed/Wind/DGW/Judges · Per round und Speed/DGW ·
    Groups zuoberst (`allRoundsRow`, `TAB_CHARTS` mit `all`), über die angezeigten Durchgänge (Rounds-Menü);
    Grafiken ohne Aggregat: Hinweis «Per round only» (Startreihenfolge pro Durchgang bzw. Gate im Trend).
    Nicht bei Distance (rohe Distanz über Gates und Wind verzerrt) und Points.
  - Leiste: Edit (Ziehen oder ↑ ↓, ✕ entfernt), «Open events with» the last
    view / My charts / Overview.
  - T/P/Q/C in der Titelleiste wie auf der Springerseite (`toggleMyType`): gespeichert
    (`rounds`, z. B. `QW`; alt `all`/`comp` wird umgesetzt) und beim Öffnen von My charts
    angewendet (`applyMyRounds`); mindestens ein Typ bleibt an, grau: nicht in diesem
    Wettkampf; hat er keinen der gewählten Typen, alle Durchgänge. Einzelne Durchgänge
    über «Rounds».
  - Gespeichert pro Login auf dem Server (Tabelle `user_prefs`,
    `GET/POST /api/prefs` mit `{key: "mycharts", value}`), ohne Login
    (`SIE_OPEN=1`) im Browser (localStorage `sie.mycharts`).
- Diagramme: 16:10, Breite aus dem Fenster: 2 pro Zeile (ab 1800 px 3) und
  ein Drittel des nächsten, damit man sieht, dass rechts noch eines folgt
  (mindestens 420 px breit); hat eine Ansicht weniger Diagramme pro Zeile,
  teilen sie sich die Breite. Ein Durchgang pro Zeile, alle Diagramme eines
  Durchgangs nebeneinander (sonst seitwärts scrollen), der Titel des
  Durchgangs in der Farbe der Timeline (Competition dunkelgrün,
  Qualification hellgrün, Trial grau, Training hellgrau), über dem 2. und 3.
  Diagramm das Kürzel des Durchgangs; Zoom mit Mausrad oder Touchpad (fein,
  nach Weg der Bewegung): zuerst wird leerer Rand weggeschnitten, bis die
  Punkte eine Achse füllen, dann die andere, erst dann in beide Richtungen um
  den Mauszeiger. In Listen-Diagrammen (D1, D2, D3, P2, Springerseite):
  zwei Finger hoch/runter scrollt die Seite, seitwärts verschiebt das
  gezoomte Diagramm, Pinch (oder Ctrl + Mausrad) zoomt; Beschriftung und Gitter nur auf ganzen
  Schritten (Gate und Startposition 1, Speed 0.5 km/h). Gleiche Achsen für
  alle Durchgänge eines Wettkampfs. Distanz-Achsen mit Hintergrund: P (aus
  dem Zertifikat; ohne P K − (HS − K)) bis K hellblau, K bis HS hellrot, ab HS
  dunkler rot; «P», «K», «95» und «HS» oben (bzw. rechts; Speed ohne
  Buchstaben). Hochachsen enden auf ganzen Teilstrichen (Wind −2 … 4,
  Roundpoints 0, 30 … 150). Trendlinien: die Steigung steht oben links im
  Diagramm neben dem Durchgang (auch im Vollbild und PNG), Legende «— Trend»
  nur in Tabs mit Trendlinie. Median einer Gruppe: kurzer senkrechter Strich.
  Marker (auch in Legenden und Listen): DSQ Pannendreieck und NPS Raute
  (Regelverstoss, gelbe Karte) weiss mit rotem Rand, DNS Fünfeck weiss mit
  grünem Rand, Ecken gerundet, leichter Schatten; an der Startposition
  (Startreihenfolge auf der untersten Linie; Gate × Startreihenfolge: ein
  halbes Gate unter dem gültigen Gate, DNS zwischen den Nachbarn).
  Labels von NSA-Zeilen: flache 4:3-Flaggen (`sie/static/flags/4x3`), die
  Kugeln bleiben für die Marker. Zeilen von NSA, Jahrgang, Skimarke: Hover
  zeigt einen gelben Balken über die ganze Zeile; Jahrgang-Achsen bei wenig
  Platz nur jedes zweite Jahr beschriftet. Achslinien immer am Rand (nie auf
  der 0 der anderen Achse); Hochachsen immer mit dem obersten Wert
  beschriftet; Titel der linken Achse 8 px vor dem breitesten Label
  (gemessen, `fitAxisName`). Distanz auf der x-Achse: P, K, 95, HS in der
  Grafik unter der oberen Kante am Anfang ihrer Zone. Liegen mehrere Sprünge
  an der gleichen Stelle (3 px), zeigt der Tooltip alle nebeneinander, jeden
  Sprung nur einmal (`jumpKey`: Durchgang, Springer, Bib; Flaggenring und Kugel
  eines Favoriten sind ein Sprung). Ränge «8/48»: die Zahl nur in Wettkampf-
  Durchgängen fett, «/48» überall normal und kleiner (`rankHtml`, `.of`).
  Trenner zwischen Durchgängen (DGW3, F1, D1/P1/DGW1): neuer Tag ausgezogen
  («Mi 09.12. · 0389» mit neuem Codex, sonst das Datum), neuer Codex am
  gleichen Tag gestrichelt («0389»), über dem ersten Durchgang der Start
  «Di 08.12. · 0388» (Datum vor Codex); die Beschriftung im neuen Bereich (rechts bzw. unter der
  Linie); F1 nur die Linien. Durchgänge werden nur unter «Rounds» gewählt (All, None, Comp,
  T / P / Q / C, je Durchgang); D2 und F1 zeigen eine kleine Legende.
  - Speed: Startreihenfolge × Speed (Kugeln in Gatefarbe, verbunden, Linie bei jedem Gatewechsel unterbrochen; nur pro Durchgang), Wind × Speed, Distanz × Speed (Trend, «m per km/h»), Wind × True
    Air Speed (TAS = Speed + Wind × 3.6, Wind + = Gegenwind; Trend), Speed je
    NSA und je Skimarke (falls vorhanden) als «Speed ± gate trend»: die
    Steigung km/h pro Gate robust aus allen Durchgängen des Wettkampfs
    (gewichteter Median der Steigungen zwischen den Gate-Medianen eines
    Durchgangs), das Niveau je Durchgang als Median; nur ein Gate im ganzen
    Wettkampf: Median des Durchgangs (`add_speed_deviation` in `sie/api.py`).
    Speed unter 50 km/h (in manchen Listen 0.0) oder mehr als 6 km/h neben dem Gate-Trend (`SPEED_OFF` in `add_speed_deviation`, ab 5 gemessenen Sprüngen im Durchgang, ohne Gates neben dem Median; Belshaw 109.8, Sapporo Q 18.01.2026; danach Trend und Speed-Ränge neu) gilt überall als nicht
    gemessen: kein Wert, kein Rang, nicht im Trend (`drop_unmeasured_speed`).
    Ebenso Jurypunkte unter 18 (Mittel unter 6): keine Jpts, keine Noten
    A–E, kein Rang; die Roundpoints bleiben (`drop_unmeasured_judges`).
    Durchgänge mit fünfmal 20.0 bei allen Sprüngen (Platzhalter, AC Oberstdorf
    0291–0294, Probe) gelten als nicht bewertet, Roundpoints ohne Noten
    (`drop_placeholder_judges`); 0.0 m ist kein Sprung (`drop_empty_jumps`).
    Einzelwettkämpfe mit nur einem Durchgang (COC Val di Fiemme 0458): Total =
    Roundpoints (`add_single_round_total`). Die DB bleibt überall unverändert.
    Label: Flagge bzw. Skimarke und Median (2 Stellen), sortiert nach dem
    Median im Durchgang. Unten «Speed: jumper over the rounds» (wie D2)
  - Wind: Wind × Startposition (mit Verbindungslinie, oben σ der Änderung von
    Sprung zu Sprung «σ Δ 0.62 m/s», nur echte Sprünge), Wind × Distanz
    (Trend als Distanz über Wind: «Distance/Wind: +4.7 m per m/s»), Wind ×
    Distanz + Gate («(D+G)/Wind»)
  - Wind · Einfluss (`wind-view.js`, seit 2027-01-02): pro Durchgang Schwankung σ, Median der Änderung von Sprung zu Sprung, verschobene Ränge
    (Rangliste des Durchgangs mit und ohne Wpts) und ein Urteil: σ im Vergleich mit 5404 Durchgängen seit Juli 2018 (`WIND_SIGMAS`, 5-%-Stufen; ruhig =
    unterstes Viertel, unruhig = oberstes Viertel, sehr unruhig = oberstes Zehntel), oben als Tabelle mit kleinen Grafiken, rechts die Erklärungen. Grafik: oben der Wind, unten pro Springer die Meter nur durch den Wind
    ((Wind − Median) × m pro m/s, Balken) und was nach den Windpunkten bleibt (Windglück wie im Team, Punkt), nach Startreihenfolge oder Einfluss. Die
    gleichen Werte pro Wettkampf-Durchgang in der Übersicht › Short (`windShort`).
  - Distance: Distanz × Startposition (mit Verbindungslinie), Wind × Distanz
    mit blauen Linien gleicher Distanz- plus Windpunkte (Hover: Linie und Wert
    fett, die anderen blass; Gatepunkte als Diamant, ÷ Meterwert), Speed × Distanz
    ± Wind (2026-12-17: `dw` = Distanz + Windpunkte ÷ Meterwert, ohne Gate; Trend
    «(D±W)/Speed» in m per km/h, P/K/HS-Flächen, auch «All rounds»), NSA × Distanz,
    Jahrgang × Distanz (je mit Median-Strich in Dunkelgrau, ohne Trend)
  - D1 / P1 / DGW1: Durchgänge verglichen, eine Zeile pro Durchgang mit Box
    (mittlere Hälfte), Median und 10–90 %; Distanz / Roundpoints / DGW. In
    einem Durchgang liegen die Punkte nach Wind (oben Gegenwind, unten
    Rückenwind, pro Durchgang skaliert); die Sprünge eines Springers der
    Favorit-NSA sind verbunden (2 px), Farbe pro Springer nach Alter (ältester
    braun, dann rot, orange …) mit weissem Rand, gestrichelt wo ein
    gezeigter Durchgang ausgelassen wurde; Legende mit den Namen («DESCHWANDEN G.»), Auswahl
    der Linien wie bei DGW3
  - D2: Springer über die Durchgänge, eine Zeile pro Springer «1. WOLNY J.
    Flagge 92.4» (Median), Favorit-NSA rot; sortiert nach dem Median der
    gezeigten Durchgänge (die Reihenfolge ändert sich mit ihnen), Strich =
    Median (nicht fett). Oben rechts eine kleine Legende der gezeigten
    Durchgänge (Farbpunkt). Dasselbe mit DGW (unter DGW3,
    ohne Zonen), Jurypunkten (unter Judges) und Speed ± gate trend (unter Speed). Gewählte Springer (Quick-Buttons oder
    Klick auf den Namen) in voller Farbe, die übrigen blass, auch in D3 (`rowSelect`)
  - D3: Rangliste je Durchgang als Säulen über die ganze Breite, der Beste
    rechts, unter der Säule die Flagge aufrecht, darunter der Name gedreht
    (Platz nach dem längsten Namen, Favorit rot), die
    Distanz darüber; Farbe nach Zone (P bis K blau, K bis HS rot, über HS
    dunkelrot, vor P grau). Hover: gelber Balken über Säule und Name, der gleiche
    Springer in allen Durchgängen (`columnHover`, auch Judges · Ranking und Points · Jumpers; liegende Grafiken: `rowHover`).
    Dasselbe mit DGW (unter DGW3, eine Farbe, Favorit rot)
  - DGW3: alle Durchgänge in einem Diagramm über den ganzen Arbeitsbereich,
    DGW-Bänder der Ränge (Podest, Top 10 … Top 80; Hover: Durchgang und DGW
    am oberen und unteren Rang), Trenner bei Codex- und Tageswechsel. Springer der
    Favorit-NSA als grosse Kugeln im Farbcode nach Alter (ältester braun,
    dann rot, orange, gelb, grün, blau, violett, türkis, pink, schwarz …, `FAV_COLORS`), von
    Durchgang zu Durchgang verbunden (gestrichelt bei ausgelassenem
    Durchgang, 2 px mit weissem Rand, weisser Ring), rechts der Name wie bei «SJELO over
    time» mit dem DGW des letzten Durchgangs («WASSER Y. 103.5 · 06C», wenn es nicht der letzte gezeigte ist) und feiner Linie
    zur letzten Kugel, die Skala links (`dgw3Names`); Auswahl der Linien wie bei «SJELO over
    time» (`favFocus`, `favSelect`): der Springer unter der Maus in voller Farbe, die übrigen Favoriten blass; Klick auf Linie, Kugel
    oder Namen hält ihn fest (beliebig viele, nochmals = loslassen), das Gleiche wie die Quick-Buttons (`state.teamHighlight`),
    gilt für alle Grafiken; «Show all (n compared)» links der Buttons lässt alle los. Klick auf eine weisse Kugel
    (in D1 / P1 / DGW1 auf jeden Punkt) zeichnet auch die Linie dieses Springers, eigene Farbe (`PICK_COLORS`) und Kurzname; ein Klick
    heftet in diesen Grafiken darum keinen Tooltip an; alle
    anderen als kleine weisse Kugeln mit dunklem Rand, gleiche DGW
    nebeneinander (Beeswarm); dünne weisse Linien zwischen den Bändern.
    DGW-Achse rechts. Bänder (alle solchen Diagramme): Podest gold, Top 10–30
    grün, Top 40 mittelblau, Top 50 hellblau, ab Top 60 rot (WC-Qualifikation
    = 50), Top 70, 80 heller
  - DGW4: je Durchgang NSA × DGW (Flagge und Median-DGW, sortiert nach
    Median), Jahrgang × DGW (jedes Jahr ein Platz, Trend «DGW/Age: +0.05 m
    per year older», + = je älter desto weiter) und Skimarke × DGW (Name und
    Median); Zonen P / K / 95 / HS
  - F1 (Field): Leistungsdichte über alle Durchgänge (DGW), drei Diagramme;
    oben rechts eine kleine Legende der Durchgänge (Farbpunkt);
    über den rechten Diagrammen Top 1 · Top 10 · Top 30 (Referenz für beide).
    Links in doppelter Höhe Rückstand auf den Besten nach Rang (eine Linie
    pro Durchgang im Farbcode, Favorit-NSA mit Flagge), gezeigt bis 50 % von
    HS (auf 5 m abgerundet), wer weiter zurück liegt, erst beim Herauszoomen.
    Am Ende jeder Linie der Durchgang («07C»). Durchgänge vergleichen wie bei DGW3: Klick auf Linie oder Durchgang in der Legende, «Show all» (`fieldSelect`, `state.roundPick`).
    Rechts oben die DGW-Bänder je Durchgang liegend (Farben wie DGW3),
    0 = die Referenz, links davon −5 m, −10 m … Rückstand, wer besser ist
    rechts davon (+5 m …). Rechts unten Anzahl Springer innerhalb 5 m, 5–10,
    10–15 m (grün) und 15–20, 20–25, 25–30 m (blau) hinter der Referenz links
    der 0, vor ihr rechts («ahead 0–5 m» … in Goldtönen)
  - F2 (Field): je Durchgang vier Diagramme in einer Zeile, so gross wie
    bei Gate (seitwärts scrollen), gleiche Skalen in allen Durchgängen; Hover auf
    einem Rang: gelber Balken und Tooltip.
    Reihenfolge:
    - DGW distribution: geglättete Verteilung des Rückstands auf den Besten
      (DGW, Bester = 0, links −10, −20 …; Springer pro Meter), die Springer
      als Kugeln darunter, gestrichelt die Grenzen Top 3, 10, 30 und 50
      (zwischen Rang N und N + 1)
    - Gap to the one ahead: je Rang die Meter zum Springer davor; Skala für
      alle Durchgänge gleich bis zum 95-%-Perzentil aller Abstände des
      Wettkampfs, auf ganze m aufgerundet (mindestens 1 m); Balken
      mittelblau, Favorit-NSA mittelgrün, darüber schwarz (abgeschnitten, die
      Meter darüber geschrieben, Legende «over X m»), gestrichelt die
      Grenzen Top 3, 10, 30 und 50
    - Places for a few metres: Plätze gewonnen (grün) bzw. verloren (rot)
      mit 2 / 5 / 10 m mehr bzw. weniger je Rang, die Springer als Kugeln
      auf der 0-Linie, Tooltip: wen er erreicht hätte
    - Metres to the limit: je Rang die fehlenden Meter (+) zum Podium, zu den
      Top 10, 30 und 50 (Top 50 nur bei mehr als 50 Klassierten; «cut» im
      1. Wettkampf-Durchgang, «qualified» in der Qualifikation) bzw. die
      Reserve (−); gezeigt −20 bis +30 m, der Rest beim Herauszoomen
  - DGW2: je Durchgang DGW × Startposition und Wind × DGW (Trend als DGW über
    Wind, «DGW/Wind: m per m/s»; bei fairer Wind-Korrektur nahe 0)
  - Fairness (Rubrik in Overview; der Tab Fair ist seit 2026-12-11 darin
    aufgegangen): alle Durchgänge, jeder Sprung gegen den Median-DGW des
    gleichen Springers (mindestens 3 Sprünge). Wind × (D+G − Median) mit der
    Kompensation gestrichelt (Knick bei 0: Headwind- bzw. Tailwind-Punkte ÷
    Meter value) und der gemessenen Linie (ebenfalls mit Knick), dazwischen
    orange = under-compensated (real steiler als comp), violett = over-compensated; Gate × (Distanz + Wind-Meter
    − Median), Steigung innerhalb der Durchgänge (Fläche zwischen den Linien
    orange/violett wie beim Wind), gegen die Punkte pro Gate
    (Stufe der Gate-Punkte, z. B. 4.6 pts = 7 pts/m × 0.66 m) ÷ Meter value
    ; Kontrolle DGW − Median ×
    Wind (fair: flach). D+G und DGW rechnet Fair in allen drei Grafiken mit
    den Punkten pro Gate des Wettkampfs (ohne Gate-Punkte: Hill-Liste). Über den Grafiken Headwind, Tailwind (je pro m/s) und Gate
    (pro Gate) nebeneinander (`fairData`/`fairValues`), je als Rechnung
    «comp 8.0 pts ÷ 2.0 pts/m = 4.0 m», «real … = 4.0 m ± 0.5 m», «diff … = 0.0
    m» (real auf 0.1 m gerundet, die Punkte daraus, diff aus den gezeigten
    Werten, so geht die Rechnung auf; braucht ein Wert zwei Dezimalstellen,
    dann alle Punkte bzw. alle Meter, die Dezimalpunkte untereinander) und
    Satz «Gate compensation was 4.6 pts per gate, real it was 5.4 pts (n 274
    jumps)», beim Wind n der Sprünge mit Head- bzw. Tailwind; darüber Balken (`fairBars`): comp grau
    gestrichelt, real blau mit ± als Fehlerbalken (in Punkten), das Stück
    dazwischen orange/violett, wenn nicht fair; gleiche Skala für alle drei;
    Urteil: «fair» (grün), wenn diff innerhalb ±, sonst «under-compensated» (orange,
    diff +: die Punkte gleichen weniger aus, als es kostet) oder
    «over-compensated» (violett, diff −); darunter, wer profitiert: «Jumpers
    with headwind keep an advantage of … / lose … too many», «Jumpers with
    tailwind / after a lower gate are short changed by … / get … too many»,
    bei fair «Within ± 1.0 pts: no clear advantage or disadvantage»; dazu n Sprünge, Springer, Durchgänge. Zu wenig
    Rückenwind-Sprünge (< 8) oder nur ein Gate: Hinweis statt Wert
- Info: Rubrik «Fairness» über Hill data (alle Durchgänge), je eine Zeile
  Headwind, Tailwind, Gate (punktierte Linie dazwischen): Name │ die gleiche
  Rechnung comp, real, diff mit Urteil, Folge und Satz mit n │ kleine Grafik (Headwind nur Wind ≥ 0, Tailwind ≤ 0, Gate; Doppelklick:
  gross, Headwind und Tailwind dann über den ganzen Wind mit Knick). Gross
  oben links die Legende: blau ausgezogen «real: measured»,
  grau gestrichelt «comp: what the points give back», orange/violett
  «under-/over-compensated (real more/less than comp)». Vierte Zeile
  «Check»: DGW − Median × Wind, Steigung Head/Tail in m per m/s mit ±,
  «flat: fair» (grün) wenn innerhalb ±, sonst «not flat» (orange). Unten
  n und die Methode.
- Overview, zuoberst «Short» (`renderShort`): Ort, Schanze, Cup; Field strength in SJP-Punkten für den Sieg (SJP: Punkte eines Wettkampfs; SJP52: ihre Summe über 52 Wochen, die Rangliste) (`shortGolf`, nachgeladen über
  `list=golf&part=events&comp=`, `golf.field_strengths`, sofort gerechnet: provisorisch nach der Startliste des Trainings, definitiv nach der Startliste der
  Quali, ohne Quali nach der des 1. Durchgangs; 100 = die besten 30 der Welt am Start; bei mehreren Einzelwettkämpfen mit Wochentag «Sa 98.5 · So 100.0»;
  beim Darüberfahren, auf Handy und iPad beim Antippen, die Tabelle Rang → SJP-Punkte mit der Rechnung, `fieldTip`); Springer / Sprünge (ohne DNS, NPS); Nationen (Tooltip: Springer pro Nation);
  Coach Requests aus Quali und Wettkampf mit Distanz ab HS 95 % / alle (Tooltip: wer);
  Equipment control (Kontrollen / Sprünge, % wie Total im Aggregate); NPS / DSQ (Tooltip: wer); rechts Wind
  vom stärksten Rücken- bis zum stärksten Aufwind und tiefstes bis höchstes Gate, dazu comp/real für
  Aufwind, Rückenwind und Gate als kleine Balken mit n (Sprünge) ohne Urteil (`fairValues` mit `brief`, gleiche Werte wie Fairness).
  Spalte 3 Wind, Spalte 4 Gates; Wind-Faktoren darunter die Meter, feine Linie vor Tailwind; unter Gate Distance per gate, Speed per gate, Distance per km/h, Judge points per m (Steigung Jpts über Distanz innerhalb jedes Durchgangs, in Klammern ÷ Meterwert, `judgesPerMetre`); Titel mit Men/Women/Mixed und bei Teamwettkämpfen Team oder Super Team (`shortKind`, Startnummern «7-2»)
  (2026-12-17, `shortEffects`): Speed per gate (`speed_slope`, wie «Speed ± gate trend»), Distance per gate
  (reale Gate-Steigung aus Fairness, Wind herausgerechnet), Distance per km/h (die beiden geteilt) und Distance per
  m/s headwind / tailwind (reale Wind-Steigungen aus Fairness in Metern, Gate herausgerechnet; Rückenwind negativ).
- Overview: jede Rubrik (Short, Timeline, Equipment control, Fairness, Hill data)
  mit ☆ im Titel: als ganzer Block in My charts (`info.timeline` …,
  `INFO_BLOCKS`); «Overview ›» in My charts springt zur Rubrik.
  - Jury (nur Durchgänge mit Jurypunkten): Jurypunkte × Startposition,
    Jurypunkte × Distanz (Trend, Punkte pro m), Jurypunkte × Wind (Trend,
    Punkte pro m/s)
  - P2: Roundpoints × Startposition (DSQ, NPS, DNS auf der untersten Linie)
- Durchgangs-Tabs (Results): Rangliste; jeder Spaltenkopf mit Dreieck
  (aktiv dunkel ▲/▼, sonst blass) und Infobox beim Hover (Erklärung der
  Spalte, z. B. ±Trend, Wind-Balken, Time interpoliert). Unten DSQ, NPS
  (rot) und DNS (blau); «Not Qualified» wird nicht angezeigt. Im 2.
  Wettkampf-Durchgang wie im PDF auch die Springer nur mit dem 1.
  Durchgang (grau, wie im PDF nur Rk, Bib, Name, NSA, YoB, Total = Punkte
  des 1. Durchgangs, Time, Status; der 1. Durchgang selbst zeigt den Rang
  von RL1), nach den Finalisten
  nach Punkten rangiert; ein DSQ im 2. Durchgang verliert auch den 1., die
  anderen rücken vor (Lahti: Sieber 31. → 29.); DSQ/NPS/DNS beider
  Durchgänge am Schluss mit «1st round» / «2nd round» im Status
  (`roundTableRows`). Nach Total die Cup-Punkte des Schlussrangs (Spaltentitel
  WC, GP, COC, ICOC, FC, OPA, AC; 100, 80, 60, 50, 45, 40, 36, 32, 29, 26 … 1
  für Rang 1–30, gleicher Rang gleiche Punkte), nur im letzten
  Wettkampf-Durchgang eines Codex; nicht bei WSC, WJC, OWG, YOG, EYOF, UVS,
  JUN, CHI und Team (gemischt oder LAD/NAT/MIX) (`cupOf`). Hinter dem Namen ein gelbes Kartensymbol, wenn er mit
  einer offenen gelben Karte springt (die nächste ist rot), ein rotes bei einer gültigen roten Karte (`cardMark`,
  `api.competition_cards`; eine Karte vom gleichen Tag gehört zu diesem Sprung; ein Geviert Abstand zum Namen; Tooltip wie in den Listen:
  Zustand, dann die Karten des Springers bis zu diesem Tag der Reihe nach, `cardChainLines`). Spalten bis YoB fixiert (`freezeColumns`, beim
  Seitwärtsscrollen sichtbar); Favoriten-NSA-Zeilen hellblau (`--fav-row`), Zeile unter der
  Maus hellgelb (`--row-hover`, überall gleich, auch Favoriten), gleich auf weissen und grauen
  Zeilen. Der Schlussrang auf der Springerseite ebenso
  (`api.rank_after_cut`, Lahti: 29.); DSQ im Finaldurchgang: ab 2025/26 (1. Mai 2025, so die Cup-Stände) kein Rang, vorher Rang mit den
  Punkten der früheren Durchgänge unter den Finalisten wie in der Rangliste (`DSQ_LOSES_ALL`, Kraft
  Oberstdorf 25.01.2025: 29.; geprüft gegen die Cup-Stände); DNS im Finaldurchgang immer mit den Punkten der früheren Durchgänge (Wolny, Oberhof 15.02.2026: 30.). Ausnahme `api.DSQ_KEEPS`: Seto, WC Klingenthal 13.12.2025, DSQ wegen zu spätem Start (ICR 441.6.5), behielt den 1. Durchgang (30., 1 Punkt; richtig, Daniel 27.12.2026). Alle übrigen DSQ im Finaldurchgang 2025/26 betrafen das Material und verloren laut Cup-Ständen auch den 1. Durchgang. Sortieren wirkt nur auf die Springer des Durchgangs:
  Rk, Bib, St. (Startreihenfolge), Name, NSA, YoB │ Speed, ±Trend, Rk │
  Dist., ±Med, Dpts, Rk │ Wind, Wpts, Rk │ Gate, Gpts │ A–E, Jpts, Rk │ Rpts, Rd Rk │ Total │ DGW, DGW Rk │ Time (hh:mm,
  falls vorhanden), Status. ±Trend: Abweichung zum Gate-Trend des Wettkampfs
  (siehe Speed), ±Med: Abweichung zum Median des gleichen Gates.
  Fett: Rk, Dist., Dpts, Wpts, Gpts, Jpts, Rpts, Total. Rang am Ende jeder
  Section (klein, grau, wie im Tooltip): Speed des gleichen Gates «3/28»,
  sonst über alle (Kopf «Rk /57»). Hover: gelber Balken über die Zeile.
  Im Titel «PDF RL» und «PDF SL»: FIS-Rangliste und Startliste.
  Balken: voll = Bester des Durchgangs, leer = 30 m (Dist., DGW), 60 (Rpts)
  bzw. 120 Punkte (Total) dahinter. Favorit-NSA fett auf grau.
- Gate: pro Durchgang Gate nach Startposition (ohne DNS, Jury-Gate als
  gestrichelte Linie), Gate nach Speed und Gate nach Distanz (Median je Gate
  als Dreieck in der Gate-Farbe unter der Gate-Linie, wie eine Waage); rechts die Gate-Punkte des
  Durchgangs (`-4.8P`). Kugeln in der Farbe des Widerstands-Codes (letzte
  Ziffer: 0 schwarz, 1 braun, 2 rot …); NPS weisse Raute und DSQ Dreieck auf
  dem Gate des Springers davor; Coach Request gepunkteter Kreis (grün ≥ HS
  95 %, rot darunter); Favorit-NSA als Flaggenkugel mit Kürzel (im Mixed-Team
  die eigene NSA des Springers). Legende fix oben. Gate × Speed mit Trend
  «Speed/Gate: +0.42 km/h per gate» (2026-12-17, `gateSpeedSlope`: Median-Speed
  je Gate, Steigung zwischen zwei Gates, gewichteter Median wie
  `api.add_speed_deviation`; Linie durch den Median-Pegel); zuoberst «All rounds»
  mit der Steigung des Wettkampfs (`speed_slope`, «(competition)»), die anderen
  beiden Grafiken nur pro Durchgang.
- Tooltip: Speed, Gate (Jury-Gate und Coach Request: grün erfolgreich, sonst
  die verpassten Punkte rot), Wind, Distanz (% HS), Jury, Roundpoints und DGW
  mit Punkten und Rang «7/20»: Speed und Distanz unter den Springern des
  gleichen (gesprungenen) Gates, die anderen im ganzen Durchgang; Status (DSQ, NPS) rot. Klick auf eine
  Kugel heftet den Tooltip an (mehrere möglich), Klick auf ihn schliesst ihn.
  - HS 95 % = HS × 0.95, auf 0.5 m abgerundet.
  - Gate-Punkte je Gate von den Springern ohne Coach Request; fehlende Gates
    dazwischen interpoliert.
  - Fehlt es in der Liste, gerechnet: Rang Speed und Distanz (Wettkampf,
    Qualifikation), Distanzpunkte = 60 (Flugschanze 120) + (Distanz − K) ×
    Meter Value (Training, Probedurchgang).
  - DGW (0.1 m) = Distanz + (10 − Gate) × Pkt/Gate (DGW) ÷ Meter Value +
    Windpunkte ÷ Meter Value. Ränge: 1 = höchster Wert (auch Windpunkte).
- Jumper-Seite: statt der Wettkampfauswahl eine Springerauswahl
  («SUI SIEBER Marius (8072)», Suche nach NSA, Name, FIS-Code; M / W;
  Springer der Favorit-NSA zuoberst). Alle Sprünge des Springers in einer
  Tabelle mit einer fixen Kopfzeile: je Event ein grauer Balken (Name, K120,
  Mittel im Event: Speed = ±Trend, Jpts = Jurypunkte ÷ 3, Dist = Rückstand der
  Roundpoints auf den Besten des Durchgangs ÷ Meter Value in m,
  rechts die Schlussränge je Wettkampf «12./7.», nicht qualifiziert «DNQ»),
  neuester zuoberst, darunter seine Durchgänge aufsteigend; jeder Event ein
  Block mit Abstand und Schatten (3D), der Balken mit Verlauf. Vorne je Sprung
  «PDF»: die FIS-Rangliste des Durchgangs. Spalten wie in den
  Ranglisten ohne Name, NSA, YoB, dafür Round; Ränge als «Rang/von», Balken im
  Vergleich zum Besten des Durchgangs.
- Lists am PC (ab 1000 px Breite, 2026-12-23): Rangliste (`.crl-left`) und rechte Seite (`.crl-right`) scrollen getrennt, die Seite
  selbst steht still; breite Tabellen scrollen in der Rangliste seitwärts, die rechte Seite bleibt sichtbar. Schmaler und Handy: eine Seite.
- Lists: beim Seitwärtsscrollen einer breiten Tabelle bleiben die Unterleiste (SJELO · SJP52 …) und der Kopf (Titel, Datum,
  Auswahl) stehen (`holdHeads`, verschoben um `scrollLeft`; sticky ging nicht, weil der Abschnitt nur fensterbreit ist).
- Springernamen überall als Link zur Springerseite wie in Lists (2026-12-21): Results, Equipment control (Disqualifikationen,
  Suspended, Quota cuts); `jumperLink`, ein Klick-Handler für die ganze Seite (`jumperLinkClicks`), Ctrl-Klick neuer Tab.
- myTeam (2026-12-21): eigene Springer, im Stern-Menü wie eine NSA an/aus (zuoberst, «Edit…»: Mitglieder mit ×, Suche zum
  Aufnehmen), auf jeder Springerseite rechts der Springerwahl «+ myTeam» / «✓ myTeam» (`renderMyTeamToggle`). Wirkt wie eine
  Favoriten-NSA (Zeilen, Quick-Buttons zuerst, bei Favoriten-NSA in deren Gruppe, Sortierung der Springerwahl); Kugel: seine
  Flagge, schwarzer Ring gestrichelt (6 Striche) eng um die Gate-Kugel dahinter (`jumpRings`; Coach request gepunktet eng anliegend, myTeam mit
  Coach request Striche abwechselnd schwarz und rot/grün; Field ohne Gate-Kugel: Ring am Flaggenrand
  (`/flags/SUI.svg?myteam=1`, `web.round_flag(ring)`, `flagSymbol`), auch innerhalb einer Favoriten-NSA; ohne Flagge ein lila
  Punkt (`MYTEAM_FLAG`). Gespeichert wie My charts:
  eingeloggt auf dem Server (`user_prefs` «myteam»), sonst im Browser.
- Jumper-Seite «Was × Wie» wie die Wettkampfseite (`sie/static/jumper-views.js`,
  geladen vor app.js). Leiste «Was» in Gruppen: Overview · Jumps · Results ┃ ★ My charts ·
  Form · Speed · Wind · Distance · DGW · Judges · Points ┃ Hills;
  darunter «Wie». Overview (2026-12-17, `renderJumperInfo`; der Tab Info ist darin aufgegangen, alte Links und
  My charts «info» führen dorthin): Personal (zwei Zeilen) · Ranking · Disqualifications. Vom Block «Ranking» des
  alten Info-Tabs bleibt die Stand-Zeile über den Grafiken (`formStateHtml`); die Grafiken seit 2015 entfallen.
  Unter den drei Zeitgrafiken ein gemeinsames Zoom-Band (`jovZoomBand`): ziehen oder breiter machen, alle drei zeigen die
  gleiche Zeit (Start: letzte 6 Monate, `JOV_MONTHS`, ganz: seit dem ersten Sprung); jede Grafik zeichnet nur ihr Fenster
  (`jovClip`, y-Achse passend), bei mehr als 9 Perioden nur die Saisonenden VII mit etwa 5 Saisonnamen.
  Karten: Alpen Cup (AC) ist kein FIS-Wettbewerb, eine DSQ dort ist keine gelbe/rote Karte (`cards.NO_CARDS`). Block «Ranking» mit vier Grafiken (Last 10 mit
  senkrechter Ort/Datum-Beschriftung):
  «Last 10 results» (die letzten 10 Schlussränge, Einzelwettkämpfe aller Cups, ohne Quali und Team; Punkte in
  Cup-Farben, feine Linien nur zwischen Resultaten des gleichen Cups, gestrichelt über andere Cups hinweg; x-Achse
  Ort und Datum wie die Wettkampf-Köpfe der Lists, `drawLastResults`), SJELO- und SJP52-Rang wöchentlich über die
  letzten 6 Monate (wie Info › Ranking, Linien an den Periodenenden, am Linienende der aktuelle Rang;
  `jovTimeChart`, `periodSpan`), WRL, CRL und Cup-Stände über die gleiche Zeit (Spalte vor SJELO/SJP52-Rang) und die Punkte wöchentlich (links
  SJELO, rechts SJP52; `drawPeriodLists`; Daten `list=form` mit `elo_points`/`golf_points`, `golf._standing`). Der
  Wert am Ende jeder Periode ist ein grösserer gefüllter Punkt mit weissem Rand (`periodValue`: Wochenlisten die
  erste Woche ab dem Periodenende, Stände der letzte Wert bis dahin; ein Cup-Stand gilt bis zum Ende seiner Saison, Cups ohne Stand im Ausschnitt fehlen auch in der Legende).
  Rang-Achse bis 60 linear, darüber logarithmisch. Doppelklick: Grafik gross (Escape: zurück). Rechts in der Leiste «Wie», vor «☆ My charts», die Quick-Buttons
  (`teamButtons`): die Springer der Favoriten-NSA im gewählten Wettkampf (auch nur
  Training), nach NSA, die Ältesten zuerst (Jahrgang, bei gleichem Jahrgang das Geburtsdatum `dob`); Kreis in der Farbe ihrer Linie (DGW,
  Compare rounds, `favouriteColors`) mit Kurzname, abgewählt heller; Hover (`teamTip`):
  «**M**arius **SI**EBER · SUI», fett die Buchstaben des Kurznamens. Die Daten der
  Springer der Buttons lädt der Browser im Hintergrund vor (`JUMPER_CACHE`,
  `prefetchJumpers`, 24 Springer); der Server behält berechnete Durchgänge
  (`api.cached_round`, 400 Durchgänge, geleert bei jeder Änderung der DB-Datei):
  ein Springer 1,1 s beim ersten Mal, Teamkollegen 0,2 s, ein Klick auf einen Button ~30 ms.
  Nach einem Update (auch aus einem anderen Fenster oder nachts: Prüfung beim Zurückkehren auf die Seite, höchstens
  einmal pro Minute) vergisst die Seite diese Daten und lädt den offenen Wettkampf und Springer neu (`dataUpdated`).
  Springerseite: Klick wechselt zum Springer in der gleichen Ansicht. Wettkampfseite:
  Klick hebt ihn in den Grafiken hervor (andere blass, `teamJudgesGap`), nochmals zurück.
  Jumps: Klick auf den Durchgang (unterstrichen) öffnet Event › Results dieses Durchgangs, die Zeile des Springers markiert (`openRoundResults`, `state.resultMark`). Rk ist der Rang des Durchgangs allein (07C 45/96, nicht der Gesamtrang danach); nach Total die Spalte «Rank» mit dem Schlussrang «11/30» in der Zeile des
  Durchgangs, aus dem er stammt (`finalRanks`; /von = gewertete des 1. Wettkampf-DG), daneben die SJP des Wettkampfs (Punkte des Schlussrangs × Feldstärke;
  `golf.strengths`, `part=strengths`, Stand der letzten Nacht; neuere Wettkämpfe über die Feldstärke ihres Events, `loadSjp`). Zeit mit Wochentag, rechtsbündig.
  Die Zeit steht vor dem Durchgang, Status ganz rechts nach der DGW-Grafik; fixiert ist nur «01T» (der Name des Durchgangs in eigener Spalte scrollt mit), der Text der Event-Zeile bleibt beim Seitwärtsscrollen sichtbar.
  In der Kopfzeile des Events nach dem K-Punkt die Feldstärke jedes Einzelwettkampfs («28.0 / 27.3 %», `eventField`; Tooltip mit der Rechnung wie in SJP52, `strengthTip`); «Dist» mit der Rechnung pro Durchgang (`behindTip`).
  Ansichten `bereich.ansicht` (`J_RENDER`), alte Tab-Namen
  umgeleitet (`J_OLD`), pro Bereich die letzte Ansicht (`state.jumperLast`):
  | Ansicht | Inhalt |
  |---|---|
  | `jumps` | Tabelle aller Sprünge |
  | `results.ranks` | Schlussränge, Farbe = Stufe, DNQ unten |
  | `results.cup` | Cup-Punkte als Treppe je Cup und Saison aus den Standings-PDFs (auch Events ohne RL), Endrang, Tabelle Saison/Cup/Rang/Punkte/Leader |
  | `results.gain` | Rang nach dem 1. DG minus Schlussrang je Wettkampf mit 2 DG (Wettkampf = W-Durchgänge bis zur Runde des Schlussrangs); unten Ort und Datum senkrecht («Engelb. 28.12.26») |
  | `sjelo.time` | SJELO über die Zeit (`drawSjeloTime`): schwarze Stufenlinie = Wochenlisten (gelten ab Montag), senkrechte Linien = Ende der WC-Perioden (nach VII stärker), pro Einzelwettkampf eine Säule vom SJELO vor dem Anlass bis zu dem, das zum Schlussrang gehört; unter der Achse Ort und Cup («Engelb. COC», Cup in seiner Farbe), sobald Platz ist (sonst nur der erste Wettkampf des Anlasses, ohne die zu nahen; fehlte mehr als ein Viertel: nichts); anfangs 4 Monate, Zeitband unten |
  | `sjelo.rank` | Das gleiche mit den Rängen (`drawSjeloRank`, `drawSjeloTime` mit `form`; Platz 1 oben): SJELO-Rang rot, SJP52-Rang schwarz (Wochenlisten wie in der Übersicht, `loadFormHistory`), Säule vom SJELO-Rang vor dem Anlass bis zu dem Rang, den das SJELO des Schlussrangs in der gleichen Liste hat (`reached_rank`) |
  | `sjelo.comps` | Resultat gegenüber dem SJELO (`renderJumperSjelo` in `sjelo-view.js`, `/api/jumper/<fis>/sjelo` = `jumper_sjelo.results`): Tabelle wie Sprünge, pro Event (Kopf: SJELO / Rang in der Liste) seine Quali- und Wettkampfdurchgänge (Training und Probe zählen auch im SJELO nicht) und nach dem letzten Durchgang jedes Einzelwettkampfs eine Zeile mit dem Schlussrang. Waagrechter Balken vom SJELO vor dem Anlass (Liste vom Sonntag davor, Punkt) bis zu dem, das zu seinem Platz im Feld des Durchgangs gehört; im 2. Durchgang zählt das ganze Feld des 1. (wer ausschied, ist geschlagen), «Erw.» bleibt darum gleich; eine Skala für alle Zeilen, ohne die tiefsten 3 % (Balken am Rand abgeschnitten, «◂» mit der Zahl neben dem Punkt). Gleiche Rechnung wie Event › SJELO (`sjeloField`); nur Springer mit SJELO zählen. Mixed-Anlässe und Anlässe vor seinem ersten SJELO fehlen. Antwort pro Springer in `sie-pages.db` bis zur nächsten Datenänderung |
  | `results.h2h` | Head-to-head: Punktedifferenz ÷ Meter Value je gemeinsamem Durchgang, Bilanz Durchgänge und Schlussränge |
  | `form` | wie bisher (4 Grafiken, Last 10/30/50/100) |
  | `speed.all` / `.top1` / `.top10` / `.top30` | ±Trend bzw. gegenüber der schnellsten, 10., 30. Speed; `.top1` unten auf −3 begrenzt, `.top10`/`.top30` feste Skala ±3 (`SPEED_SCALE`, `clampLow`): Werte darüber hinaus als rotes ▼/▲ am Rand, Tooltip mit dem echten Wert, in der Linie als ±3 gezählt (Messfehler bis 6 km/h; grössere lässt der Server weg) |
  | `speed.weekends` | Speed pro Wochenende (`renderSpeedWeekends`): eine Zeile pro Event, das neuste zuoberst; links Ort, Cup, Tage, Mittel, rechts eine Säule pro Durchgang (Speed ± Gate-Trend, `speed_dev`) in den Farben T/P/Q/C; gleicher Massstab in allen Zeilen (97 % der Werte, mindestens ±0.5; grössere abgeschnitten mit ▲▼), gestrichelte Linie = anderer Tag, dicke Linie = neue Saison |
  | `wind.luck` | Wind-Glück [m] = (Wind − Median) × m pro m/s des Durchgangs + (Wpts − Median) ÷ Meter Value; + = Wind half mehr als die Kompensation nahm |
  | `wind.start` | Startposition (0–100 %) × Wind gegenüber dem Median, Mittel je 10 % |
  | `distance.all` / `.top1` / `.top10` / `.top30` | Distanz − K bzw. gegenüber dem 1., 10., 30. |
  | `dgw.event` | DGW-Teile eines Events (bisher Tab DGW) |
  | `dgw.top1` / `.top10` / `.top30` | DGW-Rückstand über die Zeit |
  | `dgw.training` | je Event Ø DGW Δ zum 10. in Training/Probe (x) und Wettkampf (y), Diagonale |
  | `dgw.consistency` | σ der DGW Δ zum 10. über die letzten 10 Wettkampfsprünge, σ je Saison |
  | `dgw.seasons` | Boxplot je Saison (Mai–April) DGW Δ zum 10. und 30. |
  | `judges.all` / `judges.style` | Jpts ÷ 3 / Style-Bonus: (Jpts − Trend des Durchgangs bei seiner Distanz) ÷ 3; Trend `jpts_trend` = kleinste Quadrate Jpts über Distanz, mind. 10 benotete Sprünge; Skala bis −4, tiefer (Sturz) als rotes ▼ unten |
  | `points.top1` / `.top10` / `.top30` | Punkterückstand ÷ Meter Value |
  | `points.comps` | Competitions: eine Zeile pro Wettkampf mit Cup-Punkten (neueste zuerst), Rang/Teilnehmer, WC · GP · COC · FC · AC (GP, ICOC, OPA nur mit Punkten), Total der Saison im Saisonbalken; Punkte des Schlussrangs (1–30, nicht Mixed), Wettkämpfe nur in den Cup-Ständen grau und kursiv dazu (ohne PDF und Rang) (Zuordnung je Cup ±2 Tage, `cupCompRows`); pro Saison (Mai–April) oben ein Balken mit den Totals, darunter eine dicke Linie; Teamwettkämpfe nicht (kein eigener Rang, Punkte nur für die Nationenwertung); am Zeilenende ein Balken in der Cup-Farbe, voll bei 100 Punkten; Spalte RL mit dem PDF der Rangliste (`/pdf/<round>/rl`, weiter zur FIS) |
  | `hills.top1` / `.top10` / `.top30` | Schanzentabelle (Referenz in der Leiste); Doppelklick auf eine DGW-Grafik: alle Sprünge der offenen Wettkämpfe gross, je Sprung ein Balken (Datum mit Jahr, Ort, Durchgang; rote Linie nur innerhalb eines Wettkampfs, dicke Linie zwischen den Wettkämpfen; Tooltip «Gate 16 +6.1 m» mit der Gate-Nummer), ohne offene Wettkämpfe die Sprünge der Zeile (`renderHillsDgw`, `drawDgwBars`); Doppelklick oder Esc schliesst; Wettkampf- und Durchgangszeilen mit «PDF» der Rangliste (`hillPdf`; beim Wettkampf die Runde des Schlussrangs) |
  | `info` (früher Equipment) | Blöcke wie die Overview eines Wettkampfs (Titel in der ersten Spalte, `infoBlock`): **Personal** (`personalBlock`, API `personal` = `api.jumper_personal`): Name, NSA, FIS-Code, Geburtsdatum (Alter), Club, Personal Best (weitester Sprung in einem Wettkampfdurchgang W, ohne DSQ/NPS/DNS, bei gleicher Weite ohne Sturz zuerst; Datum, Cup, Ort, HS); Schreibweisen der Ranglisten (von–bis, Sprünge), Nationen der Reihe nach (Wechsel mit dem Datum des ersten Sprungs), Skimarken-Perioden; Karriere (erster Sprung in der DB, erster WC-Start, erste WC-Punkte, erstes WC-Podest, erster WC-Sieg, je mit Datum, Ort, Alter), zuletzt Mannschaftskollegen (gleiche NSA, Jahrgang ± 1, im letzten Jahr gesprungen, `jumper_info.teammates`). Zweite Zeile ohne Titel (`careerColumns`, aus den Sprüngen der Seite): Rekorde (Personal Best NH/LH/FH im Wettkampf, weitester Trainingssprung, höchster Speed, beste Judges points); Sprünge in der DB pro Cup: Events (mit einem Sprung im Wettkampf), Sprünge nach Training/Probe/Quali/Wettkampf, Jahre, Total; Resultate pro Cup (Starts, Siege, Podeste, bestes Resultat; ohne Teamwettkämpfe), Schanzen (mittlerer Rang, mindestens 3 Resultate, beste und schlechteste 3). **Ranking** (`renderFormBlock`, `/api/ranking?list=form&fis=…` = `jumper_info.history`): Zeile «Stand» (Elo und Golf mit Trend über 4 Wochen, WRL und CRL nach der letzten Periode, die letzten Cup-Stände, Stufe des letzten Jahres und FIS-Status nach dem Sanction & Status Guide 2026/27 (`jumper_info.status`), bester Elo-Rang mit Datum, Rang unter dem Jahrgang); zwei Grafiken nebeneinander mit gemeinsamem Schiebebalken (`echarts.connect`, sichtbar das letzte Jahr, zurück bis 2015): Elo- und Golf-Rang jede Woche seit dem ersten Durchgang (`golf.form(start=…)`, Elo-Listen in `elo_list`, nächtlich vorgerechnet; das erste Mal einige Minuten), WRL/CRL nach jeder WC-Periode (`jumper_info.list_ranks`) und Cup-Stände nach jedem Event (`jumper_info.cup_ranks`, Lücke zwischen den Saisons); y-Achse log und umgedreht, Rang am Linienende, Periodenlinien (nach VII stärker), Monat/Jahr linksbündig ab dem 1.; über der untersten Linie eine Säule pro Wettkampf in der Cup-Farbe, Sieg = 5 % der Höhe, sonst nach den Cup-Punkten des Rangs (ohne Punkte ein Strich). **Disqualifications**: oben «Open now» (offene Windows, ob die nächste gelbe rot wird), Gründe (Anzug, Ski/Bindung, Schuhe, Helm …) und die Tabelle pro Saison (`dsqSeasons`: DSQ, NPS, YC, RC, gezählt aus den Zeilen der Tabelle darunter; jede Saison mit einem Sprung, neueste zuoberst; grün ohne DSQ/NPS; Karten vor 2025/26 «–», Zellen mit Karten hellgelb/hellrot; Blöcke zu 5 Saisons nebeneinander; Tooltip einer Zahl: ihre Fälle mit Grund und Karte, `casesTip`); Karten-Timeline wie Lists › YC › Timeline (`cardTimelineHtml`, gemeinsamer Balken `cardTimelineBar`) ab 01.06.2025 bis heute + 365 Tage, auf den nächsten Monat aufgerundet (jedes Window bis zum Ende), 36 Monate auf die Breite, mindestens 30 px pro Monat, sonst horizontal scrollbar und ganz rechts (`sizeCardTimeline`); darunter eine Zeile pro DSQ/NPS (Rangliste) mit der Sanktion des EQCR und der Karte (gleicher Codex; EQCR oder Karte ohne DSQ: eigene Zeile); What mit Kartensymbol; RL und EQCR je eigene Spalte; Zeilen mit gelber Karte hellgelb, roter Karte hellrot, sonst Zebra; Card: gültig von–bis, → Rot, Sperre, Quote −1; Reason mit Bemerkung (mindestens 360 px); Tooltip: gesperrte Wettkämpfe, Bemerkung des EQCR, vollständiger Artikel (`articleText`) |
- My charts für Springer: ☆ My charts rechts in der Leiste «Wie» nimmt die
  ganze Ansicht auf; gespeichert in `mycharts.jumper` (gleicher Speicher
  wie My charts, Server mit Login, sonst Browser); Bericht mit Edit (↑ ↓ ✕),
  «open» mit «‹ Back to My charts», «Open jumpers with» the last view / My
  charts / Jumps.
- Ohne Daten (z. B. Server mit alter Version) zeigen Wind luck, Start
  position und Style bonus einen Hinweis statt einer leeren Grafik.
- API Springer zusätzlich: je Durchgang `median` (wind, wpts, jpts, gate_pts,
  distance, count), `jpts_trend` (a, b) und `wind_slope` (m pro m/s, ein Wert pro Anlass, jeder Springer
  mit sich selbst verglichen, mind. 60 Sprünge, 0–15), `sanctions`
  (EQCR mit seinem FIS-Code), `cups` (Cup-Wertungen).
- Cup-Wertungen (`py -m sie.standings`, auch im Import): pro Cup (WC, GP,
  COC, ICOC, FC, OPA, AC), Geschlecht und Saison die neueste Standings-Datei
  (`…WC.pdf`, `…STGP.pdf`, `…STC.pdf`; bei einer anderen Datei gleichen Namens
  bis zu 3 ältere). Saison: WC Winter «2026/2027», GP Sommer «2026», COC und
  ICOC Sommer und Winter getrennt, FC/OPA/AC Mai–April. Gelesen nach
  Wortpositionen (neues und altes Layout), Springer über Name und NSA (auch
  «NIKAIDO R.»). Nationen-, Skiflug-, Tournee-Wertungen später (Rubrik Listen).
  Durchgangsart W (Wettkampf) heisst in der Anzeige C (Competition): «03C». Toggles T / P / Q / C
  (Durchgangsarten) und AC / FC / COC / WC / WM (Stufe: WM = WSC, WJC, OWG;
  WC = WC, GP; COC = COC, ICOC, UVS; FC; AC = AC, OPA, YOG, EYOF, CHI, JUN),
  auch in Jumps. Hintergrund pro Event und Event-Balken in der Farbe der
  Stufe (WM hellblau, WC hellrot, COC hellbraun, FC hellorange, AC
  hellgrün), Schanze senkrecht oberhalb der Zeitgrafiken.
- Seite «Lists» (`#page=rankings`, `sie/static/ranking-views.js`, vor app.js
  geladen; `sie/rankings.py`, `GET /api/ranking?list=crl|wrl|period|season|cupseason|cards&gender=M…`):
  Ranglisten der FIS. Seit 2026-12-22
  ohne Tabs und Unter-Tabs: Auswahl im Dropdown der Kopfzeile wie bei Competition und Jumper (`RANKING_LISTS`, Reihenfolge und
  Namen von Daniel; «M World Cup Quota», «W ICOC Ranking List ICRL», «M Cards Timeline», «M Head to Head Matrix» …), mit Suche
  (auch die alten Kürzel: WC Q, YC, CRL …) und Filter M / W; ohne Geschlecht, bei beiden Filtern, am Schluss alphabetisch: Documents archive,
  FIS links, Judges deductions, SJELO + SJP52 Calculation, Ski length. Adresse `#page=rankings&ranking=M.cards.now` (`rankingId`, `setRankingId`); die letzte Liste bleibt
  gespeichert. «Tab» und «Unter-Tab» unten meinen diese Einträge.
  Four Hills Tournament (`renderTournee`, `sie/tournee.py`, `list=tournee`, nach der WRL; M seit 2015/16, W seit 2026/27): eine Spalte pro
  Wettkampf-Durchgang der vier Springen (die ersten vier Einzelwettkämpfe 27.12.–06.01., 2021/22 zweimal Bischofshofen), Total und Abstand.
  Fehlt nach dem Tag des Wettkampfs der 2. Durchgang, steht in Rot «canceled» (Innsbruck 2017, Garmisch 2027). Verglichen am 02.01.2027 mit allen
  47 Gesamtwertungen der FIS im Archiv («…4H.pdf», M und W): Totale gleich.
  World Cup U23 (`list=cupseason&cup=WC&part=win&u23=1`, `cup_season(under=23)`): WC-Punkte der Springer mit Jahrgang ab
  Endjahr der Saison − 23 (2026/27: 2004), gleich wie die U23-PDFs der FIS (geprüft 13.12.2026, M und W).
  FIS links (`documents.LINKS`): Dokumente der FIS, Stand 22.12.2026; die FIS ersetzt die Datei meist unter der gleichen Adresse.
  Documents archive (`sie/documents.py`, `renderDocuments`, `/api/documents`, `/document/{id}`): jede Ausgabe dieser PDFs bleibt
  (zuoberst «New»: Dokumente mit neuster Fassung aus den letzten 3 Monaten, 10 sichtbar, Rest auf Knopfdruck; bei einer Suche weg)
  im Ordner `fis-documents` neben dem PDF-Archiv (`SIE_DOCUMENTS`): `<Gruppe>/<Titel>/<Datum> <Dateiname der FIS>.pdf` und
  `index.json` (nicht in der DB). Der Update-Schritt «FIS documents» (Update week und season, nicht today) fragt pro Dokument mit
  HEAD, ob sich der ETag geändert hat, und legt neue Fassungen ab; neue Fassungen und nicht lesbare Adressen stehen als Hinweis
  in der Update history. Ältere Ausgaben: `py -m sie.documents --wayback` (web.archive.org, langsam, wiederholbar). Neue
  Dokumente oder Adressen von Hand in `LINKS` eintragen: die Übersichtsseite der FIS lehnt Programme ab (403).
  Gruppe «SwissSki» (`sie/swiss_documents.py`, gleicher Update-Schritt): Kaderstatus (Selektionen) und Selektionsrichtlinien von der
  Download-Seite von Swiss-Ski, Datum aus dem PDF; frühere Saisons ab 2017/18 einmal pro Rechner mit `py -m sie.documents --swiss-past`
  (Liste `PAST`, zum Teil von web.archive.org, wiederholbar; nicht mehr zu finden: Kaderstatus 2018/19 und 2019/20 und mehrere Richtlinien). Swiss Olympic Card: aus der
  Suche von swissolympic.ch nur die Springer mit Kartenstufe und Gültigkeit, als eigene kleine Seite; Abfrage nur im Juni und Juli.
  Open points (`open-points.js`, `sie/open_points.py`, `/api/open-points`, Tabelle `open_point`): Fälle, in denen sich die Quellen
  widersprechen. Nach jedem Einlesen der Cup-Wertungen rechnet `refresh` die Schlussränge (`api._placings`) in Punkte um und vergleicht sie
  mit der Cup-Wertung (Einzelwettkämpfe ab 2025/26; Zuordnung über Tag ±2 und gemeinsame Springer). Ein Fall pro Codex: Ursache
  (Punkte trotz DSQ/NPS/DNS, sonst alle Abweichungen) und Folgen (die übrigen Springer). Status: new (nur Admins) → open (freigegeben, mit ⚠
  in Cup-Listen, Resultaten, Springerseite) → solved (von selbst, wenn alles stimmt, oder von Hand) · dismissed (kommt wieder, wenn sich
  die Differenz ändert). Admins und die lokale Seite eines PCs können freigeben, Notiz und nächste Prüfung setzen, Fälle von Hand erfassen.
  Von der Kommandozeile: `py -m sie.open_points [--publish CODEX --check DATUM]`.
  SwissSki Selektionsrichtlinien Kader · WM · JWM (`swiss-ski.js`, `sie/swiss_ski.py`, `/api/swiss-ski?part=squads|wsc|jwsc`): Schweizer
  Springer, die ein Kriterium ganz (✓), nach heutigem Stand der Gesamtwertung (◔) oder teilweise (2/3) erfüllen, mit den Resultaten, die
  zählen. Die Kriterien sind von Hand aus den PDFs von https://www.swiss-ski.ch/skispringen/downloads/ übertragen (Oktober 2026):
  **jede Saison neu lesen** und `LISTS`, `SQUADS_NOW` und die Texte in `SWISS_LISTS` anpassen. Schlussränge wie überall (`api.codex_ranks`),
  Teamränge aus den Punkten der Springer. Unsere Auslegung: ein besserer Rang zählt auch; Sommer = Perioden I und II; «Anfang Februar» =
  07.02.2027; WC/SOGP-Team ohne Mixed. Fehlt in der DB: Skiflug-WM und Skiflug-Gesamtwertung.
  Calendar (`season-calendar.js`, `list=calendar`, `sie/season_calendar.py`): die Saison als Zeitleiste, ein Eintrag ohne
  Geschlecht (im Alphabet unter den Frauen), Männer oben, Frauen unten. Zeilen: Perioden WC · GP/WC/WM/OWG · Linie · Perioden COC/FC · COC/JWSC · FC/EYOF · Linie · AC (mit Kinder/Junioren).
  Balken = Anlass (`eventid`) in der Cup-Farbe, Tage nur mit Training oder Quali blass; Klick heftet den Tooltip mit Links an.
  Darunter ein Balken wie bei den Over-time-Grafiken (`scBand`): schieben, breiter oder schmaler ziehen (auch −/+, Wischen);
  Standard 3 Monate ab heute − 2 Wochen («Today» kehrt dahin zurück), frühere Saisons ganz.
  Was an einem Tag gesprungen wird: Resultatlisten (vorbei), sonst Programm der FIS, sonst nur der Eintrag im FIS-Kalender (ohne Zeiten).
  Saisons vor dem FIS-Kalender: aus den Wettkämpfen der DB. WC-Perioden, die die FIS noch nicht in einer Liste hat: erster bis
  letzter Wettkampf in der Periode des Reglements.
  Programme (`sie/programs.py`, Tabellen `event_program`, `event_program_file`): `<Codex>PROG.pdf` aus dem PDF-Archiv, nur Codexe des
  FIS-Kalenders, bei jedem Import neue oder geänderte (Dateigrösse); bei Änderung am Lesen `PARSER_VERSION` erhöhen.
  Ski length (`renderSkiLength`): Rechner und Tabelle nach den Specifications 2026/27 C 1.2.1.1 (BMI 21 = 145 %, je 0.125 BMI
  0.5 % weniger bis BMI 16; Jugend 140 %), mit allen 2501 Feldern des PDFs verglichen; Bindung C 2.3.1.1: höchstens 57 % der Skilänge ab Spitze (`skiFront`); Links auf die Seiten des PDFs (`skiRule`); rechts neben der Tabelle Grafik Skilänge nach Gewicht (`skiWeightChart`, Ausschnitt um die Eingabe: ± 3 kg, Ski ± 5 cm, Grösse ± 2 cm; Auswahl per Klick wie SJELO); bei neuer Ausgabe prüfen.
  Rankings (`renderAllRankings`, `sie/all_rankings.py`, `list=rankings&until=…`): M und W, eine Zeile pro Springer mit Punkten und Rang in
  SJELO, SJP52, WC, WRL, GP, COC, COC Winter, CRL (Frauen ICRL), FC, AC am gewählten Tag (jeder Sonntag oder letztes Update, gleicher Tag wie SJ Ranking);
  Klick auf einen Kopf sortiert. Cups: Saison des Tages mit den Wettkämpfen bis dahin, vor dem ersten Wettkampf der Schlussstand der
  Saison davor (Saison unter dem Kopf). WRL und CRL: 7 Perioden, die laufende bis zum Tag. U23, U20, U18, U17, U16: Rang nach SJELO
  unter den Springern ab Jahrgang Endjahr der Saison − Alter.
  Judges deductions (`sie/static/judging.js`): Abzüge der Sprungrichter für Flug, Landung und Ausfahrt, dazu wie es ohne Fehler
  aussieht. Quelle: Style Judging Guidelines der FIS (15.06.2024, am 26.12.2026 noch die neuesten; Daniels «Haltungsnoten 24.pdf» ist
  die deutsche Fassung davon), verglichen mit dem ICR Oktober 2026 Art. 431. Jede Saison prüfen, auch die zwei Adressen in der Datei.
  Kein Tab JWSC mehr (2026-12-14):
  die Rangliste steht unter Competition, die Quotenplätze unter WC Q (rechts «JWSC»).
  Rechts bei WC, GP, WC Quota und WRL (`wcQuotaSide`): «WC quota for the next period» pro
  Nation (WRL = Plätze der Allocation List, +1 COC/ICOC-Periode, +1 JWSC, höchstens 7,
  Damen 6; `rankings.wrl` «quota»; bei WC/GP nach der neuesten begonnenen Periode),
  darunter «Quota cuts (red cards)» (gekürzte Quoten der Nationen aus der Kartenliste, `api.quota_cuts`),
  die COC-Periode (Beste der ersten 6 Nationen, die ersten 3 grün) und die JWSC.
  JWSC-Plätze gibt es seit 2024/25 (Männer) und 2026/27 (Frauen): `JWSC_QUOTA_FROM`.
  Männer, Regel pro Saison (`WC_LIST_RULES`, seit 2015/16 geprüft am 31.12.2026):

  | Saison | Liste | pro Nation aus der Liste | Nachrücken | höchstens |
  | --- | --- | --- | --- | --- |
  | 2015/16 bis 2020/21 | WRL Top 55 | 6 | nein | 7 (mit COC) |
  | 2021/22, 2022/23 | Allocation List Top 50 | 6 | ja | 7 (mit COC) |
  | 2023/24 | Allocation List Top 45 | 5 | ja | 6 (mit COC) |
  | ab 2024/25 | Allocation List Top 45 | 5 | ja | 7 (mit COC und JWSC) |

  Quellen: FIS-Reglemente ab 2023/24, WCAL-PDFs ab Periode IV 2021/22, davor skijumping.pl, skokinarciarskie.pl, skispringen-news.de und die
  Quotentabellen auf sportforen.de. 22 von 27 Tabellen gleich (2026-12-31).
  Frauen vor 2026/27: keine Quote nach Rangliste, 6 pro Nation (Reglement Art. 2.3; `WOMEN_QUOTA_FROM`, `fixed`), auch in den Saisonlisten und Event › Team.
  JWSC-Plätze (`rankings.jwsc_quota`, Weltcup-Reglement Art. 4.1): die ersten 3 des Einzels, höchstens einer pro Nation, ohne
  Nachrücken, Ränge ohne Platz bis 6 grau (Lake Placid 2025 AUT, USA, AUT, SLO: in der FIS-Quote für Periode V 2025/26 nur AUT und USA). Gültig bis zur Woche vor
  der nächsten JWSC (`until`, Sonntag davor; Datum aus der DB, sonst aus dem FIS-Kalender, `calendar` WJC); danach keine Plätze, bis deren
  Resultat da ist. Massgebend ist der Beginn der Periode (wie in der Quotenliste der FIS), in der laufenden Periode der heutige Tag.
  WC Q: unter der dicken Linie nach dem letzten Platz zählt Rk weiter (46., 47., … schwarz, `next`),
  «6+» grau wie darüber, nur ohne Grün.
  JWSC: der Einzelwettkampf ist der Codex mit den meisten rangierten Springern im ersten Durchgang
  (Lahti 2021: Einzel und Team in einer Mappe, der Teamdurchgang hatte einen Springer mehr).
  YC (Cards; `list=cards`, `api.cards`, `renderCards`): gelbe und rote Karten der Saison aus der Kartenliste der
  FIS (Tabelle `fis_sanction`, `sie/sanctions.py`), vier Einträge im Dropdown:
  Im Kopf «FIS sanctions list of <Datum>» als Link zur Liste der FIS.
  List (Spaltenköpfe sortieren, Filter Karte/What/Cup/NSA/State und Suche; Titel «x of 64 cards»),
  Suspended / open YC (zurzeit gesperrt mit Ende der Sperre, offene gelbe Karte, Karten pro Nation, pro Regel; alle
  mit sortierbaren Köpfen, `sortSmallTable`; Kartensymbole und Zahlen pro Nation zentriert), Rules (Regeln und Info),
  Timeline (links Name · NSA · Cup · Place · Card der neuesten Karte, Köpfe sortieren; ein Balken pro Springer
  (Beispiel des FIS Sanction & Status Guide 2026/27): gelb = Yellow window 12 Monate, eine rote Karte beendet das Yellow
  window der gelben Karte davor (beide ergeben die rote), rot = Red window 12 Monate, halb gelb halb rot = gelbe Karte im
  Red window (bis zu dessen Ende, danach gelb), dunkelrot = rote Karte im Red window (4 Wettkämpfe), schraffiert = gesperrt,
  gleiche Abschnitte zusammengefügt, Kartensymbole am Datum, grüne Linie = heute;
  Legende darüber; Filter wie List). Tooltip (`cardChainTip`): die Karten des Springers der Reihe nach («1. YC … – Yellow
  window ends …», «– became the red card of …», «2. RC … – Red window ends …»), darunter die Fenster («Red window from
  27.09.2026 to 26.09.2027», «Yellow window from …», beide bei Gelb nach Rot, abgelaufene «(ended)», `cardWindowLines`; Valid from / Valid until der FIS-Liste), bei Rot die gezählten gesperrten
  Wettkämpfe (neueste zuerst), dann der vollständige Artikel.
  Namen in den kleinen Tabellen rechts öffnen die Springerseite wie links.
  Saisonlisten (WC, GP, COC/ICOC all · win · sum, FC) rechts statt dessen die Quote pro
  Periode (`rankings.season_quotas`, `quotaPerPeriod`): Spalten = Perioden der Saison,
  Wert = Quote, die in der Periode gilt (Liste nach der Periode davor): WC/GP die WC-Quote,
  COC die COC-Quote (Zeile «Other» 4), Damen ICRL-Plätze in den Top 50, FC die +1 der
  ersten 3 Nationen; laufende Periode hellgrün, unten «Total». Künftige Perioden grau als
  Hochrechnung ohne geschätzte Punkte: die Liste nach der Periode davor mit den Punkten, die es
  gibt (was aus den 7 Perioden fällt, fällt weg; nichts Neues). WC-Quote der nächsten Periode
  mit den COC-Plätzen der laufenden COC-Periode (COC Quota), danach COC +0; JWSC-Plätze nach
  der nächsten JWSC 0 (`jwsc_quota`). COC-Quote gleich (CRL rollend, FC-Bonus nur aus
  Perioden mit Punkten). Über der Tabelle der Stand der laufenden Periode, wenn sie zur Liste gehört
  (`running`, braun «period 2026/27 III: after 4 of 6 competitions», fertig schwarz «complete»).
  Die Saison nach der neuesten begonnenen ist wählbar (‹ ›, Auswahl): ohne Wettkämpfe, rechts nur die
  Vorschau der Quoten (grau); liegt die Liste der Periode davor mehr als ein Jahr voraus, «–» (`unknown`).
  Periodenköpfe ohne Wettkämpfe halten den Platz des «+» frei (`crl-toggle-space`), gleiche Höhe.
  Köpfe der Wettkämpfe (aufgeklappt, alle Listen): unter Datum und PDF die rot gesperrten Springer (rote Karte:
  jeder Wettkampf, den die FIS-Liste in «Suspended» nennt, alle Cups, ohne Teamwettkämpfe, `_missed`; zwei am gleichen Tag
  und Ort über den Codex, `_event_codex`, Lahti 09.12.2026; ohne diese Angabe die Wettkämpfe des Cups der Sperre) und die
  Quotenkürzungen rot («SLO −1», aus quota_events), Tooltip mit Karte und Verstoss (`rankings.add_cards`).
  Karten in den Zellen (`eventCell`, `rankings.card_state`, nur Cups des Kartensystems WC, GP wie WC, COC, FC, nicht AC):
  am Wettkampf der Karte das Kartensymbol statt Punkten (Quali am Vortag am gleichen Ort zählt dazu; eine Karte aus einem
  anderen Cup ohne Symbol, nur das Band), unten ein
  schmales Band (6 px, hell, durchscheinend) in der Logik der Timeline, solange eine Karte gilt (auch aus anderen Cups),
  gesperrte Wettkämpfe schwarz-gelb schraffiert (wie die Köpfe: alle, die die FIS-Liste nennt); Tooltip: Zustand, dann wie in der YC-Timeline die
  Karten des Springers bis zu diesem Tag der Reihe nach (`cardChainLines`, «became the red card of …», `card_list`). Die FIS-Liste stimmt mit dem Guide überein (geprüft 2026-12-14:
  Sperre ab dem nächsten Wettkampf, Quote −1 an der nächsten WC-Station).
  Seitwärts scrollen: Spalten bis NSA fixiert (`freezeColumns`).
  Ist eine Periode aufgeklappt, steht nach jeder Periodensumme eine Linie (Wettkämpfe und
  Summe einer Periode ein Block). Quoten-Titel mit der Periode, in der sie gilt:
  «WC quota period 2026/27 IV» nach «after 2026/27 III» (nach VII: I der nächsten Saison),
  «COC quota period …», FC- und COC-Block mit Periode und Saison. COC/ICOC Quota: «World Cup Quota
  period 2026/27 IV», FC Quota: «COC quota +1 period 2026/27 IV» (Periode nach der gewählten).
  Wettkampf-Spalten: Ort über 7 Buchstaben auf 6 mit Punkt («Lilleh.», ganzer Ort im
  Hover), darunter Datum und «PDF» (FIS-Rangliste des Wettkampfs, `rankings.add_pdfs`:
  W-Durchgang gleicher Kategorie und gleichen Tages, sonst über `/pdf/<round>/rl`); Klick
  auf Ort/Datum sortiert, Klick auf PDF öffnet nur die Liste.
  Hinter der NSA der Rang innerhalb der Nation; Klick auf einen Spaltenkopf sortiert;
  «+» vor einer Periode blendet ihre Wettkämpfe davor ein (auch künftige, grau);
  laufende Periode: «after 2 of 6 competitions». Kopf: Titel, ‹ Periode › (Pfeile und
  Tasten ← →, Auswahl bis ein Jahr voraus: Vorschau mit leeren Punkten), Daten der
  Periode, Stand in Braun; der übrige Text rechts im Block «Rules» (Reglement mit
  Artikel) und «Info» (Lesen und Bedienen). Punkte der Perioden und Wettkämpfe
  zentriert, Summe rechtsbündig; Namen schwarz, Favoriten-Nation auch rechts hellblau.
  Drei Spalten: Liste · Tabellen · Rules/Info (einklappbar; unter 1600 px unter den
  Tabellen; die rechte Spalte bleibt stehen und scrollt für sich). Der Stand steht über
  der Tabelle, zu der er gehört (läuft: braun fett, fertig: «complete»; hat die nächste Periode des Cups begonnen, nach VII ab 1. Mai, gilt sie als fertig, auch mit abgesagten Wettkämpfen: «complete, 7 of 8 competitions held», `rankings._over`; ein nachgeholter Wettkampf zählt zur Periode, in der er stattfindet, auch wenn er bis 2 Tage vor deren Beginn in den FIS-Listen liegt, z. B. Lahti 01.03.2024 für Szczyrk: `_resolver`, gegen 21 WCAL-Listen geprüft); ohne Wettkämpfe
  in der Periode ein Hinweis statt Quotenplätzen. Ein Grün für «qualifiziert»; Favorit
  und qualifiziert: grün mit blauem Balken links. Nationenwechsel: die neueste NSA
  (Springerliste, sonst neueste Wertung), nur diese. FIS-Cup-Block immer
  die ersten 6 Nationen.
  - WRL: WC- und GP-Punkte der letzten 7 Perioden (WC-Reglement Art. 4.2.1). Die
    WC-Perioden wechseln jede Saison: aus dem Kopf der FIS-Listen `…WCSL.pdf` /
    `…WCAL.pdf` (`standings.import_wc_periods`, Tabelle `ranking_period`; fehlt eine Periode der Saison davor, aus der ältesten Liste der Saison), noch
    fehlende Perioden mit den Daten des Reglements. Geprüft mit der FIS-Liste nach P2 2026/27.
  - WC 45 / WC 35: Allocation List (Art. 4.2.2): Platz für Platz von oben, höchstens 5
    pro Nation, der Nächste rückt nach bis 45 (Damen gemeinsam: 35), Gleichstand auf
    dem letzten Platz alle; Rk = Platz, WRL = Rang der WRL, «(6+)» grau, Qualifizierte
    grün, dicker Strich nach dem letzten. Rechts die Zusatzplätze: Beste der ersten 3
    Nationen der COC-/ICOC-Periode und des JWSC-Einzels.
  - COC (CRL) / ICOC (ICRL): COC-Punkte der letzten 7 Perioden (COC-Reglement Art.
    2.3–2.5), dicker Strich nach Rang 50. Herren: grau, wer nicht zählt (Rang > 50 oder
    über 6 pro Nation, kein Nachrücken), Quote pro Nation (mindestens die Basisquote 4, dazu +1 je Nation der
    FIS-Cup-Top-3, eine pro Nation; höchstens 7); FIS-Cup-Block mit den Nationen 4–6 grau. Geprüft mit sechs Quotenlisten
    der FIS (für P2, P3, P5, P6 2025/26, P1 und P4 2026/27; 2026-12-22: Ränge, Punkte, Quoten gleich).
    Damen: Quote fest 8 pro Nation (I-COC Art. 2.2); ältere Damen-Saisons als COC W.
    Perioden pro Saison (`PERIOD_ENDS`, jede Saison neu eintragen und prüfen, siehe CLAUDE.md); 2026/27: P1 bis 13.09., P2 bis 25.10., P3 bis 20.12., P4 bis 10.01., P5 bis 31.01.,
    P6 bis 21.02., P7 bis Saisonende. 2024/25 und 2025/26 mit ihren eigenen Daten; 2015/16 bis 2023/24 aus den Punkten pro Periode auf skokinarciarskie.pl hergeleitet (CRL und FIS Cup); davor die Daten von 2026/27.
  - COC / ICOC / FC Quota: eine Periode mit ihren Wettkämpfen und der Summe, Gleichstand
    nach Siegen, dann Rängen; fett die Beste jeder Nation, grün die ersten 3 davon; Spalte
    Diff: die 3 mit Vorsprung auf die Beste der 4. Nation, die anderen mit Rückstand auf
    den 3. Platz; grau: die weiteren einer Nation mit Rückstand auf deren Beste. Rechts
    «World Cup Quota» (die Besten der ersten 6 Nationen; WC-Reglement Art. 4.1) bzw.
    «COC quota +1» (FC).
  - WC, GP, COC/ICOC all · win · sum (`rankings.cup_season`): Saisonwertung, jede Saison
    ab 0, mit den Perioden wie in der CRL (+ blendet die Wettkämpfe ein). WC = Perioden
    III–VII (WC-Perioden der FIS-Listen), GP = I–II, COC all = alle 7, win = III–VII,
    sum = I–II (nur Sommer: Saison als Jahr, «2026»). ‹ Saison ›.
  - **Provisorische Punkte** (`rankings._provisional`, WC, GP, COC/ICOC, U23, FC, AC): Die Punkte kommen aus dem Cup-Stand der
    FIS (…STC, …WC), der oft erst Stunden nach der Rangliste erscheint. Bis dahin rechnen wir sie aus den Schlussrängen
    (`api.codex_ranks`, 100 … 1): nur bei der definitiven Rangliste (…RL, nicht RL1), nur Einzel, höchstens 14 Tage zurück.
    Grau und kursiv, «prov.» im Kopf, in der Summe enthalten (Tooltip: wie viel davon). Quoten, CRL, WRL und Rankings bleiben
    bei den offiziellen Punkten. Gegenprobe 2025/26 und 2026/27: 229 von 231 Wettkämpfen gleich wie der Cup-Stand, die zwei
    anderen sind «Offene Punkte» (0308, 0396).
  - FC, AC: Wertung einer Saison (FIS-Liste) mit allen Wettkämpfen.
  - Namen seit 2026-12-17: Tab «SJ Ranking» (vorher Elo), die Wertung SJELO (Ski Jump Elo, vorher Elo), der Unter-Tab
    SJP52 (Ski Jump Points über 52 Wochen; vorher Golf, SJWP, bis 19.12.2026 SJP), Info heisst Calculation (drei Stufen und ein Vergleich mit Schach-Elo und
    der Golf-Weltrangliste OWGR, `ELO_INFO`). Im Code, in Adressen und Einstellungen bleiben `tournament`, `elo`, `golf`.
    Unten steht noch Elo/Golf für SJELO/SJP52.
  - SJELO (Tab-Titel SJ Ranking; intern Tournament, `sie/tournament.py`, `list=tournament`, `list=h2h&a=&b=`): Gesamtrangliste
    aller Cups aus Paarvergleichen. Jeder Wettkampf- und Qualifikationsdurchgang vergleicht jedes Paar
    (Training und Probe zählen nicht, `COUNTED`; nur Schanzen ab HS 85, `MIN_HS`, ICR: Normal Hill HS 85–109, seit 2027-01-01); Punktdifferenz → weicher Sieg Φ(d / (σ√2)), Gewicht
    0.5^(Alter/Halbwertszeit), jeder Sprung gleich (keine Obergrenze; `JUMP_CAP` = 0, `_cap` nur noch wählbar im Code).
    Bradley-Terry (MM) → Stärke; Elo auf der Schachskala (400 = 10 : 1 pro Sprung, Kalibrierung c = 0.8). 1500 hat ein fester Platz der Liste: Männer 200, Frauen 80
    (`PLACE_1500`, `_level_1500`, seit 2027-01-01; vorher der Median: 97 schwache Neue, davon 50 vom Kinderanlass Harrachov, hoben am 29.01.2023 alle um 180 Punkte),
    ± aus der Fisher-Information gegen das Feld. ▲▼ und Δ Elo gegen die Liste von X Tagen vorher.
    pts: erwartete Punkte pro Sprung gegen den Ersten (lineares Modell Springer + Durchgang).
    Standard seit 2026-12-14 (Ziel: eine aussagekräftige Liste der aktuellen Stärke): Alterung «weeks with jumping»
    (`mode=weeks`, nur Wochen mit mindestens 3 Durchgängen altern: in der Pause keine Änderung), Halbwertszeit 4
    solche Wochen. Rückblick-Test (`C:\Daten\Skijumping\Web\rating-test\golf_weeks.py`, `training.py`: die Listen
    seit 07.2023 gegen die Wettkämpfe der nächsten 8 Wochen, 1.3 Mio. Paare): Männer 77.3 % der Paare richtig
    (vorher 30 Kalendertage, Training ½, Obergrenze 20: 76.9 %), Frauen gleich (80 %), ruhiger (Sommer: ein Drittel
    der Rangwechsel); Training, Probe und Obergrenze änderten < 0.1 %. Davor (2026-12-13, `backtest.py`, Vortag):
    30 Kalendertage, Training ½, Obergrenze 20. Seit 2026-12-20 fest: 52 Wochen (365 Tage) vor dem Tag
    der Liste, Q + C, Halbwertszeit 4 Wochen mit Springen (keine Felder mehr für From/To, T/P/Q/C, Alterung, Halbwertszeit).
    Nicht eingestuft: weniger als 25 gewichtete Vergleiche, oder eine Gruppe, die im Fenster noch gegen niemanden sonst
    gesprungen ist (`_linked`, z. B. 74 Springer des Alpen Cups im Dezember 2025): ihr Niveau wäre willkürlich.
    Unterleiste SJELO · SJP52 · Field · Levels · H2H · Matrix · Calculation (`SJ_VIEWS`, `view` in `sie.tournament`; intern elo,
    golf, field, levels, h2h, matrix, info; Calculation: `ELO_INFO`, nur Text). Ein Datum für SJELO, SJP52, Levels, H2H und
    Matrix (`dayHead`, `wireDay`, `state.sjDay`, nicht gespeichert): jeder Sonntag (alle Sprünge der Woche, gerechnet am Montagmorgen; bis 27.12.2026 jeder Montag mit den Sprüngen dieses Tages) oder der letzte Stand (`list_days`; ‹ ›, Tasten
    ← →). Daneben nur «▲▼ against» (SJELO und SJP52) und «Best» (Matrix), beide gespeichert. Ansichten ohne SJELO-Liste laden
    nur `list=elo_days`.
    Golf (`sie/golf.py`, `list=golf&from=&until=`): Liste wie die Golf-Weltrangliste (OWGR). Pro Einzelwettkampf (Codex,
    ohne Team) Feldstärke = mittleres Elo der besten 30 Starter minus mittleres Elo der besten 30 der Welt
    (nur wer in den 10 Springwochen davor oder hier gestartet ist, `_starts`: ohne Verletzte), beide aus der Liste
    der WC-Periode davor (`gap`, seit 2026-12-16; vorher absolutes Elo gegen den Median der WC-Felder: die ganze
    Elo-Skala sinkt über den Sommer, ein Weltcup gab im März 168, im November 83 Punkte). Faktor 10^(gap/600),
    Sieg höchstens 100 (die besten 30 der Welt am Start), Weltcup Männer meist 80–99; Punkte Faktor × 100 × 0.92^(Rang − 1) (1. 100, 10. 47, 30. 8.9),
    nur Quali = Wettkampf mit 0 Punkten; ganze Punkte pro Wettkampf.
    Liste (seit 2026-12-19) = Summe aller Wettkämpfe von 52 Wochen, alle voll: ein Wettkampf ersetzt einen des gleichen Cups
    in der gleichen Woche (Mo–So) vom Vorjahr, egal an welchem Ort; nicht Ersetztes fällt weg, wenn die Woche vorbei ist
    (`_inside`). Tabelle wie World Cup 26/27 (`drawGolfTable`): die laufende und 7 frühere WC-Perioden (`PERIODS`, 9 wenn das
    Fenster weiter zurückreicht), + / − die Wettkämpfe mit Cup, Karten und im Tooltip Rang und Rechnung
    (Punkte des Rangs × Feldstärke `strength` in %, gerundet auf ganze Punkte), in der ältesten die ersetzten
    grau und ohne Punkte in der Summe (`replaced`). ▲▼ gegen die Liste von X Tagen vorher
    (`compare`, `move`; am Total die Änderung der Summe). Bei einem älteren Datum ist die letzte Spalte die Periode dieses Tages,
    ihre späteren Wettkämpfe grau und nicht gezählt (`later`). Die Feldstärke nimmt die ungerundeten Elo-Werte
    (`elo_history` → `lists`), so stimmen Liste und Wochenwerte exakt überein. Rechts «SJP52 over time» (`renderLines`, siehe
    Over time): Punkte und Rang, am Anfang die 52 Wochen der Tabelle.
    Unter-Tab Field (`renderGolfField`, `part=events&from=2015-01-01`): alle Wettkämpfe mit Zeitleiste, anfangs 52 Wochen; Grafik «Points for the win» (Linie pro Cup in den Cup-Farben,
    `CUP_COLORS`, Punkte für den Sieg, Pin am bestbesetzten im Ausschnitt; Doppelklick gross).
    Darunter «Points per rank: Golf and World Cup» (`golfPointsHtml`, `drawGolfPoints`): Kurve bis Rang 50 und Tabelle
    1–30 mit Differenz, für das beste Feld (Sieg = 100).
    Rückblick-Test: Männer 74 % (Elo 77 %), Frauen 75 % (Elo 80 %); Durchschnitt statt Summe 75 / 77 %, beste 20 74 / 76 %; Rangwechsel pro Woche in den Top 50 0.7 / 0.5 (Elo 1.5 / 0.8).
    Levels: Stufe pro Springer (`level` in den Zeilen von `list=tournament`, `tournament.level`): der Cup mit den
    meisten Wettkampfdurchgängen (W, Q) im Fenster, WC · COC · FC · AC (Frauen WC · COC · AC; AC violett), Gleichstand
    die höhere, sonst «other» (z. B. nur Grand Prix, der Weltcup im Sommer). Kurzer Text mit Median-Elo je Stufe, Chance pro Sprung (1 / (1 + 10^(−Δ/400))) und bestem
    Gesamtrang je Stufe; Grafiken Rang × Elo und Elo je Stufe (Box und Punkte), nebeneinander; Hilfslinien ohne
    Beschriftung alle 100 Elo, links alle 10 Ränge. Favoriten (NSA, myTeam) als Kugel in der Farbe der Stufe mit Flagge, rechts
    nebeneinander, wo sie sich decken würden. Rechts kurze Linien für den 10., 30. und 50. jeder Stufe (halb so lang wie die des
    Ersten und Letzten); der Zeiger nimmt den nächsten Springer der Spalte: waagrechte Linie über alle Stufen, im Tooltip die
    Position seines SJELO in jedem Cup (`levelPointer`). Tooltip beider Grafiken: Tabelle Cup · Rang · Total · Durchgänge
    in der Reihenfolge WC · COC · GP · FC · AC (Rang = wo sein SJELO dort läge; Cup der Stufe fett, ohne eigene Durchgänge grau).
    SJELO: Tabelle (hinter der NSA der Rang in der Nation, `nsa_rank`; Runden pro Cup im Tooltip von Rds), rechts «SJELO over
    time» wie bei SJP52. A merkt sich den ersten Springer (blau), B öffnet H2H mit beiden (`state.eloDuel`).
    H2H (`renderEloDuel`, `list=h2h&a=&b=&until=`): ein Sprung, zwei Sprünge, Elo-Differenz, Punkte, rechts die letzten 40 direkten
    Begegnungen (neuester Tag zuerst, innerhalb eines Tages der letzte Durchgang oben, je Durchgang Cup, Nummer mit Typ («04C») und «PDF» der Rangliste, Difference = A − B, blau A,
    rot B vorne; Format wie die SJELO-Liste, Köpfe und die Vorhersage links bleiben beim Scrollen stehen).
    A und B mit Suche wie die Competition/Jumper-Wahl (`duelCombo`: Name, NSA oder Rang, ↑ ↓ Enter, Escape); in der Tabelle
    SJELO und SJP52 von A und B am Tag der Liste als «Wert · Rang» (`duelStanding`, SJP52 aus der gleichen Abfrage wie der
    Tab SJP52, `duelGolf`). 2026-12-21.
    Matrix (Best 10–40): P(Zeile vor Spalte) = (beobachtet + 10 × Modell) / (Vergleiche + 10) (das Modell als 10 Pseudo-Duelle);
    Tooltip: «A beats B in one jump», direkte Duelle und Durchgänge; Klick: H2H; rechts «Voting rules»: Condorcet, Zyklen, Copeland.
    Over time (`renderLines`, `linesChart`; `list=lines&what=elo|golf&day=&nsa=&fis=`, `golf.lines`): rechts der Listen
    SJELO und SJP52 gleich: die Listen jedes Sonntags seit der ersten Rangliste (Männer 04.07.2015),
    zwei Grafiken Punkte und Rang (log), darunter die gemeinsame Zeitleiste wie Jumper › Overview (`jovZoomBand`, Linien und
    Namen der WC-Perioden `periodMarks`, nach VII stärker, ab 17 Perioden nur noch VII). Anfangs die 52 Wochen
    der Liste. Linien: die 10 Besten der Favoriten-NSA (sonst die 10 Besten) der gewählten Liste und/oder «My choice» bis
    10 Springer (zwei Schalter, auch beide zugleich: `both=1`, wer in beiden ist nur einmal; ab der 9. Linie gestrichelt, ab der
    17. gepunktet), für beide Listen gemeinsam (`sie.eloHistory`); ▶ zeichnet langsam; Doppelklick gross. Vergleich (2026-12-22):
    Klick auf Linie oder Namen rechts hält Springer in voller Farbe fest (beliebig viele, nochmals = loslassen, «Show all» = alle),
    der unter der Maus kommt dazu, die übrigen blass; beide Diagramme gemeinsam, auch das Ausblenden in der Legende (`focus`,
    `state.linesPinned` pro Geschlecht für SJELO und SJP52, nicht gespeichert); Skala und Periodenlinien bleiben immer schwarz. SJELO: die Werte der
    Liste des Tages (bis 2026-12-31 verkettet). Lücke = nicht in der Liste (SJELO: weniger als 25
    gewichtete Vergleiche): fein gestrichelt überbrückt (Rang geometrisch); vor dem ersten und nach dem letzten Wert keine Linie.
    Jede gerechnete Elo-Liste wird in der DB gespeichert (Tabelle `elo_list`, pro Geschlecht, Alterung und Tag, mit
    Fingerabdruck aus Modellversion und den gelesenen Sprüngen: ändert sich ein Sprung im Fenster, wird sie neu gerechnet);
    das nächtliche Update rechnet Wochen- und Periodenlisten vor (`tournament.precompute`). `MODEL_VERSION` 4 (2027-01-01):
    nach dem Deploy einmal alles neu, einige Minuten. Andere Alterungen nur noch im Code
    (`HISTORY_VARIANTS`, für Rückblick-Tests).
- Wind · Compare rounds (bis 2027-01-01 auch unter DGW · Compare rounds): «Check: DGW over wind» wie in der
  Fairness (`renderFairCheckSection`, alle gezeigten Durchgänge, nicht pro Durchgang, da 3
  Sprünge pro Springer nötig). Field «Places for a few metres»: Legende und Tooltip nach
  Grösse (+10, +5, +2, −2, −5, −10 m).
- SJP52-Tabelle (2026-12-21): in den Wettkampf-Köpfen unter dem Datum die Feldstärke (z. B. 94.62), Tooltip mit der Rechnung
  (Startliste, wie viele der Top 30 der Welt, SJELO-Liste, Mittel der besten 30 Starter und der Top 30, 10^(Abstand/600));
  dort keine roten Karten (`eventHead` mit `strength`, `strengthTip`; `golf._field`: `rated`, `top_in`).
  Die Feldstärke nimmt seit 2026-12-27 die SJELO-Liste vom Sonntag vor dem Wettkampf (alle Sprünge bis und mit diesem Tag; davor die vom Montag;
  vorher die Liste am Ende der WC-Periode davor). Zum Feld zählt seit 2026-12-27 die ganze Startliste der Quali
  (auch Ausgeschiedene, DNS und DSQ), ohne Quali die des 1. Wettkampfdurchgangs. Die Quali hat im Weltcup einen eigenen Codex: sie gehört zum
  nächsten Einzelwettkampf des Anlasses, auch über einen Teamwettkampf hinweg (`golf._add_qualifications`; vor dem Wettkampf nach dem
  FIS-Kalender und den Programmen, `start_lists.competitions`). `sie/start_lists.py` liest die Startlisten der laufenden Events (SLT, SLQ, SLR1) bei jedem Import in die Tabelle `start_list`, bevor gesprungen wird; danach gelten die Zeilen des Durchgangs in der DB.
  Die Cup-Leiste der Titelleiste (AC · FC · COC · WC · SF · WM, wie auf der Springerseite, `state.hiddenGroups`) steht
  auch in SJP52 und blendet die aufgeklappten Wettkampf-Spalten aus (`cupShown`); die Summen bleiben gleich.
- SJP52-Ränge (2026-12-21) nach den Regeln der Rangliste (`api.codex_ranks`, gleiche Rechnung wie `rank_after_cut`, `_placings`):
  DSQ im Finaldurchgang ab 2025/26 ohne Rang und ohne Punkte (Schneider, FC Einsiedeln 12.09.2026: 6. im 1. Durchgang, DSQ,
  war 28. mit 1 Punkt), vorher und DNS mit den früheren Punkten unter den Finalisten, die übrigen nach Punkten dahinter
  (gleiche Punkte gleicher Rang), Ausnahme `DSQ_KEEPS`. Vorher reihte SJP52 jeden ohne Finalrang nach dem Rang im
  1. Durchgang hinter die Finalisten. Ein Durchgang mit Rängen ohne Punkte in der DB (Wisla COC 11.08.2019): nach dem Rang.
  Versionen `golf.store_version` und `jumper_info.form_version` 2: gespeicherte Listen werden neu gerechnet.
- Jumper › Overview (2026-12-21): Linien zwischen den Gruppen schwarz, innerhalb grau (waagrecht ab Spalte 2, senkrecht);
  Personal mit SJELO und SJP52 jetzt und best (Rang · Punkte, Datum; meiste Punkte im Tooltip; `fillPersonalRanks`).
- FIS-Kartenliste vom Laptop (2026-12-21): Die FIS gibt die Liste nur einem Browser (Skript: HTTP 403). Der Download bleibt
  ein Klick (☰ › FIS cards list (download)); die Windows-Aufgabe «SIE FIS cards» (`py -m sie.cards_watch --install`, auch im Akkubetrieb, alle
  10 Minuten, `fis-cards-watch.pyw` ohne Fenster) nimmt die neueste `jp-…-sanctions-list-export-….xlsx` im Download-Ordner,
  liest sie in die lokale DB und schickt sie an `https://skijumping.sie.beer/api/sanctions/upload` (eigener Schlüssel statt
  Login, `Authorization: Bearer`, Server speichert nur SHA-256 in `meta`), sonst zu Hause per SSH; danach nach
  `<Daten>\fis-cards`. Nur eine neuere Liste als die zuletzt eingelesene (Zeit im Dateinamen, `sanctions.import_named`):
  ein Import ersetzt alle Karten der Saison. Schlüssel: `py -m sie.cards_watch --new-key` (Datei
  `<Daten>\cards-upload-key.txt`, zeigt nur den SHA-256), auf dem Server `python -m sie.sanctions --db … --token-sha256 …`.
  Log `<Daten>\cards-watch.log`.
  Jeden Abend ab 20:00, sobald jemand den Laptop benutzt (aus, Standby, gesperrt: bei einem späteren Lauf),
  eine Windows-Meldung «FIS-Kartenliste holen?» mit Knopf für den Download im Browser; sie bleibt stehen, bis man sie schliesst, und kommt stündlich wieder (höchstens 3-mal pro Abend), bis die Liste dieses Abends da ist (`remind`, Stand `<Daten>\cards-watch.json`);
  scheitert die Übertragung an den Server (HTTPS und SSH), einmal pro Datei «Internet prüfen oder VPN einschalten».
- Ladezeit (2026-12-21): Die Zwischenspeicher des Servers gelten bis die Daten sich ändern (Tabelle `data_generation`,
  Trigger auf allen Datentabellen, `db.generation_triggers`, `api._db_stamp`), nicht mehr bis zum nächsten Schreiben in die
  Datei (Einstellungen, gespeicherte Listen leerten sie). Ohne Trigger: `NOT_DATA` (Benutzer, Einstellungen, gespeicherte
  Rechnungen, Update-Verlauf). «Get server DB» zählt nach dem Kopieren hoch. Nachts gespeichert (`precomputed`, `golf.save_stored`):
  die Wochenlisten aller Springer pro Geschlecht (… over time), die SJP52-Liste des letzten Tages (▲▼ 7 Tage) und alle
  Feldstärken (Field); gültig für den Tag der letzten Runde, sonst wird gerechnet. Jumper › Overview › Personal: Spalte 3
  «Bests» (SJELO und SJP52 jetzt, best rank, max points mit Datum; beim SJELO «best jump», `fillBestJump`: der Quali- oder Wettkampfdurchgang mit dem
  höchsten SJELO, das zu seinem Rang gehört, mit dessen Rang in der SJELO-Liste, `reached_rank`, wie in SJELO › Competitions; die Weiten stehen in Records).
- Ranking-Daten der Springer (2026-12-21): das nächtliche Update speichert pro Springer die Wochenlisten (SJELO/SJP52,
  WRL/CRL, Cups) in `jumper_form` (`jumper_info.precompute`, zlib-JSON, lokal 2154 Springer, 9 MB, 43 s); ein Besuch liest
  eine Zeile (1 ms statt ca. 30 s). Stand der letzten Nacht; ohne Zeile wird wie bisher gerechnet.
- Vorrechnen (2026-12-26, `sie/precompute.py`, `sie/page_store.py`): Was eine Seite sonst rechnen müsste, liegt bereit.
  `py -m sie.precompute` rechnet nur Fehlendes und Veraltetes (`--force`: auch die Ranglisten der Springer). Es läuft
  im nächtlichen Update, nach jedem Update und Kartenimport der Seite (auch «Update today») und beim Start der Seite
  (Deploy, neue Version, Get server DB), dann im Hintergrund als eigener Prozess mit tiefer Priorität (`Refresher`).
  SJP52 und die Ranking-Daten der Springer (2026-12-27) werden nur nachts neu gerechnet, dazu nach «Update week»/«Update season» von Hand und
  wenn nichts Brauchbares gespeichert ist; nach «Update today», der Prüfung nach den Startzeiten, dem Kartenimport und einem Deploy zeigt die
  Seite den Stand der letzten Nacht (`golf.STALE_OK`, `golf.stored_usable`, `_list_day`). SJELO wird weiter sofort neu gerechnet.
  Ändert sich der Aufbau der gespeicherten Daten: `golf.FORMAT` erhöhen (dann rechnet der Start der Seite).
  - `sie-pages.db` neben der Datenbank: nur ein Zwischenspeicher, darf gelöscht werden, kommt nicht ins Backup.
    Springerseite pro Anlass und Springer (`page_jump`), Springerliste, SJELO-Listen der letzten 52 Sonntage und der besuchten.
  - Gültig pro Anlass: `comp_change.n` (Trigger in `db.EVENTS_OF`: Durchgänge, Sprünge, Schanze, Springerliste,
    FIS-Links) und die Prüfsumme des Codes (`EVENT_CODE`, `LIST_CODE`). Nach einem Update werden nur die geänderten Anlässe neu gerechnet.
    `precomputed` ist gültig für `api.data_stamp` (Resultate und Karten) statt nur für den letzten Tag.
  - `deploy/update.sh` wartet nicht auf den Hintergrundlauf: läuft er noch, sagt es «Update DB job is running»; später nochmals.
- Spaltenköpfe (2026-12-21): jeder Kopf jeder Tabelle hat einen Tooltip mit der Rechnung und der Quelle der Daten
  («Source: FIS result list …», «computed by SIE …»); an einem Ort in `sie/static/head-info.js` (`HEAD_INFO` je Tabelle
  und Kopf, `HEAD_SOURCES`), ein MutationObserver setzt sie (`explainHeads`). Ein Kopf mit eigenem `title` behält ihn und
  bekommt die Quelle darunter.
- Die Einstellungen bleiben im Browser gespeichert; die Adresse
  (`#comp=969&tab=Gate`, `#jumper=8072`) zeigt direkt einen Wettkampf bzw.
  Springer.
- ECharts wird von cdn.jsdelivr.net geladen; Flaggen: `sie/static/flags`
  (flag-icons, MIT, Lizenz in `LICENSE.txt`), als Kugel unter `/flags/SUI.svg`;
  flach 4:3 für Labels unter `/static/flags/4x3/SUI.svg`.

| API | Inhalt |
|---|---|
| `GET /api/competitions` | Wettkämpfe bis heute, neueste zuerst |
| `GET /api/competition/{id}` | Wettkampf mit Schanze, Runden und Sprüngen |
| `GET /api/jumpers` | Springer mit Sprüngen (Auswahl) |
| `GET /api/jumper/{fis_code}` | Springer mit allen Sprüngen je Event |
| `GET /pdf/{round_id}/rl` | FIS-Rangliste des Durchgangs (`sl`: Startliste): Weiterleitung auf den FIS-Link aus `pdf_links.csv` des PDF-Archivs (`SIE_PDF_ARCHIVE`, sonst `C:\downloaded_FIS_pdf`), sonst das archivierte PDF |
| `POST /api/refresh` | Update DB starten (ein Lauf aufs Mal); `GET`: Fortschritt |

### Handy (Pixel 8 Pro)

- Gleiche Seite, gleiche Adresse. `sie/static/touch.css` (alle Touch-Bildschirme), `mobile.css` und `mobile.js` gelten nur auf schmalen oder niedrigen Touch-Bildschirmen (Media-Abfrage im
  `<link>` von index.html = `PHONE_MEDIA`); am PC ändert sich nichts.
- Installieren: in Chrome ⋮ › «Zum Startbildschirm hinzufügen» (`app.webmanifest`, `icons/`; nur über https). Ohne Netz geht nichts.
- Kopf in zwei Zeilen (hochkant), Leisten seitwärts wischen, Spalten der Übersicht und Grafiken untereinander, in Tabellen bleibt nur der Name stehen.
- Der Finger scrollt die Seite auch über Grafiken; Antippen zeigt den Tooltip der nächsten Kugel (bis 26 px
  neben dem Finger, roter Ring; eigenes Fenster `chartTap`, bleibt bis zur nächsten Berührung), ⤢ macht die Grafik gross
  (dort ziehen und mit zwei Fingern zoomen), ✕ oder die Zurück-Taste schliesst. Lange drücken zeigt die Erklärung (`title`).
- Drehen zeichnet neu (`phoneTurned`), eine grosse Grafik bleibt offen.

### iPad

- Installieren: in Safari Teilen › «Zum Home-Bildschirm» (`apple-touch-icon.png`, Name aus `apple-mobile-web-app-title`; nur über https). Die App hat
  eigene Daten: einmal anmelden, Sprache einmal wählen.
- Layout wie am PC mit grösseren Flächen (`touch.css`, unten: Touch ab 761 px Breite und 521 px Höhe, gilt auch für Android-Tablets); hochkant bis 1100 px
  ohne Titel, Springerseite mit Durchgangstypen und Cups in einer zweiten Zeile, Grafiken der Übersicht zwei auf zwei. iPad mini hochkant (744 px)
  und schmale Split View: Handy-Ansicht.
- Finger wie am Handy (`touchUi()` in `mobile.js`): Antippen, ⤢, Zurück schliesst die grosse Grafik. Safari kennt kein `contextmenu` beim langen Drücken
  und nicht immer `dblclick`: `fingersOfSafari` macht beides selbst (`IOS`).
- Als App legt iOS/iPadOS einen Weichzeichner über den oberen Rand der Seite (WebKit-Fehler 301994, in Safari nicht). Darum `.ios-app` (`touch.css`): oben ein
  fester Streifen in der Farbe der Leiste (`--strip`, 20 px), Leiste und grosse Grafiken beginnen darunter. Reicht es nicht: `--strip` vergrössern.

### Drei Sprachen

- Buttons mit Flaggen zuoberst im Menü ☰ (das Login ist immer Schwiizertütsch, `data-language`); pro Browser (localStorage «sie.lang», Standard Schwiizertütsch), beim
  Wechsel lädt die Seite neu.
- Der Code schreibt nur Englisch. `sie/static/i18n.js` übersetzt bei der Anzeige: Texte und Tooltips der Seite
  (MutationObserver) und die Texte der Grafiken (Canvas).
- Wörterbuch `sie/static/i18n-texts.js`: eine Zeile pro Text «English¦Deutsch¦Schwiizertütsch» (ohne dritten Teil gilt Deutsch),
  `#` = Zahl, `{}` = beliebiger Text. Ist ein Text nicht als Ganzes drin, werden seine Teile (zwischen « · », «: », «, » …)
  übersetzt. **Neue oder geänderte Texte im Code dort nachführen**, sonst bleiben sie englisch. Fehlende finden: in der Konsole
  `I18N.collect()`, Ansichten öffnen, nochmals `I18N.collect()`.
- Seite SJELO + SJP52 Calculation: `sie/static/i18n-calculation.js` (Englisch: `ELO_INFO`), alle drei gleich halten.
- Englisch bleiben: Originaltexte der FIS (Gründe, Regeln, Bemerkungen, Dokumente), Abkürzungen (NSA, DGW, Rk, Jpts …), Namen.
- Vor dem Messen von Breiten im Code `I18N.now(element)` aufrufen. Test: `tests/test_i18n.py`.

## Update DB

☰ › «Update DB» startet auf dem Server die ganze Kette für die aktuelle
FIS-Saison (`sie/update.py`, im Terminal `py -m sie.update`):

1. Calendar: Race-ID-Crawler → Tabelle `calendar` (nur wenn die DB die
   Listen führt)
2. FIS PDFs: `fis_pdf_archive.py` lädt neue PDFs ins Archiv
3. Workbooks: `archive_xlsx.py` schreibt die xlsx je Event-Ordner
4. Import: `sie.importer --archive`

Das Popup zeigt die Schritte, die letzten Ausgabezeilen und am Schluss
neue Wettkämpfe / Sprünge sowie Springer ohne Eintrag in der Liste; ein
Klick öffnet «New jumper» vorausgefüllt. Schliessen lässt den Lauf weiter
laufen; erneutes Öffnen zeigt ihn wieder. Pfade: `SIE_DB`,
`SIE_PDF_ARCHIVE` (SJpdf: `sj_paths.pdf_archive()`).

## Server (sieberlab)

Benutzerdienst `sie.service` von marius (Port 8791, nur auf 192.168.1.22) aus
`deploy/sie.service`. Betrieb und Regeln des Servers: sieberlab-Repo,
`services/sie/README.md` (dort auch die Einsätze). Jede Seite verlangt ein
Login (`/login`); lokal öffnet `SIE_OPEN=1` sie ohne. Öffentlich:
https://skijumping.sie.beer (Cloudflare → Traefik → Container `sie-proxy` →
192.168.1.22:8791).

Aktualisieren auf dem Server:

```bash
bash /srv/sieberlab/services/sie/app/SJweb/deploy/update.sh --check   # was käme dazu
bash /srv/sieberlab/services/sie/app/SJweb/deploy/update.sh           # einspielen
```

`update.sh` bricht ab, solange ein «Update DB» läuft oder der Checkout
lokale Änderungen hat; testet `origin/main` in einem eigenen Worktree, bevor
etwas geändert wird; kopiert die DB nach `/mnt/storage/sie/backups`
(`sie-before-<commit>-….db`); spult vor, installiert `requirements.lock`
(nur wenn sich Versionen ändern), die Units und den Backup-Timer, startet neu
(rund 5 s offline) und prüft `/login`; kommt die Seite nicht, zurück auf den
alten Stand. Protokoll: `services/sie/data/deploy.log`. `--units` installiert
die Units des laufenden Stands neu.

- Versionen: `requirements.lock` (genau die venv des Servers);
  `requirements.txt` bleibt die lose Liste für den PC. Eine neue Version nur
  bewusst in der Lock-Datei ändern.
- Prüfung nach den Startzeiten (2027-01-01, vorher stündlich 16–21 Uhr; `sie/check_times.py`): 1½ bis 4 Stunden nach jedem Start des Tages
  (Training, Quali, Wettkampf; die Probe gehört zum Wettkampf) sucht `py -m sie.update --hourly` jede halbe Stunde die PDFs des Tages
  (`HOURS_AFTER`), bis die Rangliste da ist (RLT, RLQ, RL), im Weltcup und Grand Prix bei Quali und Wettkampf auch der EQCR
  (`EQCR_AWAITED`; beim COC kommt er erst nach Tagen). Dazu an jedem Tag mit Event immer um 18 und 20 Uhr (korrigierte Listen, Cup-Stände).
  Die Startzeit kommt von der Startliste (`start_list.starts`, `start_lists.start_times`), solange
  es keine gibt aus dem Programm der FIS (`event_program`); beide in Ortszeit, umgerechnet mit den UTC-Spalten der Schanzenliste.
  `sie-hourly.timer` schaut jede Viertelstunde, ob eine Prüfung fällig ist (sonst endet der Lauf sofort, ohne die FIS zu fragen); Prüfungen
  zwischen zwei Viertelstunden fallen zusammen, so gibt es auch bei parallelen Wettkämpfen höchstens eine alle 15 Minuten. Eine verpasste
  wird eine Stunde lang nachgeholt (Datei `checked` neben der DB). Zeiten eines Tages ansehen: `py -m sie.check_times 2027-01-02`.
  Nur bei neuen PDFs oder einer neueren Fassung läuft «Update today» ganz durch (Mappen, Import, Vorrechnen).
  Läufe ohne Neues stehen nicht im Update history, Protokoll: `journalctl --user -u sie-hourly.service`. Scheitert ein Lauf nach dem
  Laden der PDFs, holt das nächtliche Update den Rest nach. Während ein Timer arbeitet, liegt die Datei `refreshing` neben der DB:
  Die Seite zeigt so lange die Listen von vorher, statt sie selbst zu rechnen.
- Nächtliches Update: `sie-update.timer` startet `py -m sie.update --nightly`
  jede Nacht zu einer zufälligen Zeit zwischen 05:00 und 06:00 (nach den Wettkämpfen in Amerika): «Update
  short», freitags «Update season». «Update week»: die Events von heute
  −3 bis +3 Tage (fehlte eine Nacht: ab dem Tag des letzten Updates), auch die
  Mappen nur dieser Event-Ordner (`archive_xlsx.py --start/--end`), nicht
  der ganzen Saison. Nur ein Update aufs Mal (Sperrdatei
  `update.lock` neben der DB), auch zwischen Seite und Timer. Protokoll:
  `journalctl --user -u sie-update.service`.
- Vollständigkeit (2026-12-17): Hat ein Wettkampf der letzten 14 Tage noch keine Resultate (im FIS-Kalender,
  kein Durchgang in der DB) oder keinen Equipment-Control-Bericht (Durchgang W in WC, GP, COC, ICOC, FC, OWG,
  WSC, SFWC), beginnt das Fenster von «Update week» an seinem Tag (`update.late_items`), bis er da ist oder
  14 Tage vorbei sind. Die FIS lädt solche Berichte oft Tage später hoch (Notodden 12.12.2026).
- SJpdf-Archiv: Links werden ohne Host verglichen (die FIS zog im Dez. 2026 von www.fis-ski.com nach
  assets.fis-ski.com um). Eine gleiche Datei unter neuem Link wird nicht nochmals gespeichert (nur der Link);
  eine neuere FIS-Version (korrigierte Liste, neue Standings) ersetzt die alte, die alte kommt in den
  Unterordner `_replaced` des Event-Ordners (die Mappen lesen ihn nicht). Kein « (2).pdf» mehr.
- Namen (2026-12-17): «Update short» heisst jetzt «Update week» (intern weiter `short`, `--short` oder `--week`),
  «Update today» klein wie die anderen.
- Nachtprüfungen (2026-12-17, jedes «Update week»): bekannte PDFs des Fensters werden per Grösse (HEAD) geprüft
  und bei einer Änderung neu geladen (Korrekturen der FIS unter gleichem Link, `--check-changes`); Event-Ordner,
  deren letzte Mappe «Fehler» ergab (`xlsx_log.csv`), werden neu versucht, auch ausserhalb des Fensters
  (`archive_xlsx.py --retry-failed`); nach dem Import prüft `update.window_check` die Wettkämpfe des Fensters bis
  gestern (Q/W-Sprünge ohne Weite und Status = nur teilweise gelesen) und die DB (`PRAGMA quick_check`). Alles als
  Warnung im Lauf («Workbook failed», «Incomplete», «Database check»). Nur in der Nacht (`--nightly`) zuerst der
  FIS-Kalender (ca. 3 Min.: verschobene, abgesagte, neue Wettkämpfe). Lokal 17.12.: 3'49", 2 neuere FIS-Versionen
  (PROG Engelberg, Val di Fiemme) erkannt.
- Name eines Wettkampfs (2026-12-18): letzter Tag mit Resultaten, von der ersten Mappe an (`archive_xlsx.workbook_name`);
  während des Wochenendes wandert er mit (Fr → Sa → So), bei Absagen bleibt der letzte Sprungtag. Ordner ohne Resultate
  behalten das Kalenderdatum. Darum suchen «Update today» und «Update week» die Ordner 6 Tage weiter zurück
  (`update.FOLDERS_BEFORE`).
- «Update today» (2026-12-17, ☰ › Update today, `py -m sie.update --today`, nur von Hand): nur die
  Wettkämpfe von heute, auf Tempo ausgelegt. Neue PDFs werden geholt; PDFs, die schon im Archiv sind, nur
  wenn ihre Grösse bei der FIS anders ist (eine HEAD-Anfrage pro PDF, 0.5 s Abstand; die FIS gibt kein Datum
  und kein ETag, `fis_pdf_archive.py --check-changes`). Mappen der Event-Ordner von heute − 6 bis heute + 6 Tage
  (unveränderte bleiben), Import des Geänderten. Ohne
  Kalender, FIS-Karten und SJELO-Vorrechnen. Ohne Wettkampf ca. 25 s; ein Tag wie Titisee/Ruka 13.12. (30
  bekannte PDFs) im Archiv-Schritt ca. 30 s.
- Läufe: Jeder Lauf (Seite und Timer) steht in der Tabelle `update_run` (die letzten 300): Start, Art,
  Benutzer, Fenster, Dauer pro Schritt, neue PDFs, Zusammenfassung, Warnungen («PDF saved a second time»,
  «Newer FIS version», «PDF not read» (Rangliste, die die Prüfung nicht besteht: ihre Durchgänge fehlen in der DB), «FIS cards: not read», «Still missing at the FIS», Abbruch eines Schritts) und die
  verspäteten Dokumente. ☰ › Update history (Admins, `/api/update-runs`) zeigt sie; nach einem Update
  steht die Liste unter dem Fortschritt.
- Neue Springer und Schanzen eines Updates kommen von selbst in die Listen
  (`sie/auto_lists.py`, Benutzer «update» im Änderungsprotokoll): Springer mit
  Name, NSA, Geschlecht, Geburtsdatum, Club und Ski aus den Arbeitsmappen der
  Events (sonst Jahrgang aus `fis_athletes.csv`), Schanzen mit den Werten des
  Resultat-PDFs (`pdf_hill`). Was fehlt, steht unter ☰ › Lists › ToDo (Tabelle
  `todo`); ein Eintrag ist erledigt, sobald die Felder ausgefüllt sind, oder
  per «Dismiss». Neutrale Athleten (AIN) kommen mit AIN und dem Hinweis, das
  eigene Land einzutragen. Keine zusätzlichen Anfragen an die FIS.
- Backup: `sie-backup.timer` kopiert die DB täglich um 03:40 mit
  `py -m sie.backup` (SQLite-Backup, Integritätsprüfung) vom SSD auf das RAID
  `/mnt/storage/sie/backups`, behält 14 Tageskopien; Kopien vor einem Update
  bleiben. Kein Backup ausser Haus.
- Sandbox: `ProtectSystem`/`ProtectHome`/`PrivateTmp` wirken in Benutzer-Units
  auf diesem Server nicht (Ubuntu 24.04, User-Namespaces gesperrt) und fehlen
  darum bewusst.

Arbeitsweise: Code lokal entwickeln, testen, pushen, auf dem Server
`update.sh`. Die Daten (Update DB, Listen) pflegt der Server; am PC holt
`get-server-db.bat` (`py -m sie.server_db`) oder ☰ › Get server DB (nur auf der lokalen Seite des PCs, `/api/server-db`)
eine Kopie der Server-DB in die lokale DB (SQLite-Backup, auch bei laufender Seite; alte lokale DB nach `db\backups`).

FIS-Kartenliste: Die FIS antwortet dem Server und Python-Abrufen mit HTTP 403. ☰ › FIS cards list (download) lädt sie
im Browser herunter, ☰ › Import FIS cards list… liest die xlsx ein (`/api/sanctions`, `sanctions.import_bytes`; Admins,
lokal ohne Login). «Lokal» heisst: Browser auf dem gleichen Rechner, nicht über den Proxy (`web.is_local`).

## Listen und Login (ohne Excel)

☰ › Lists › Jumpers / Hills zeigt die Springer (FIS-Code, NSA, Name,
Geschlecht, Geburtsdatum, Club, Ski, andere Namen, Anzahl Sprünge) und
Schanzen (K, HS, HS 95 %, Pts./m, Wind- und Gate-Faktoren, Pts / Gate DGW,
UTC, Schreibweisen der PDFs mit eigenem DGW, Anzahl Wettkämpfe) mit Suche.
Ein Klick öffnet den Eintrag; Neu, Ändern und Löschen (nur ohne Sprünge
bzw. Wettkämpfe) nach dem Login (☰ › Login).

### FIS-Homologationen

☰ › Update homologations (oder `py -m sie.homologation`) holt die
Homologationen der FIS (fis-ski.com › Ski Jumping › Homologations: HS, K,
Gate- und Windfaktoren, h/n, α, β) und die Zertifikate (PDF, im Ordner
`homologation` neben der DB, einmal geladen) in die Tabelle `homologation`
(jedes Mal ganz ersetzt). Zuordnung zur Schanze der Liste: gleicher HS, Ort
oder Name der FIS ungefähr gleich (Harachov ~ Harrachov, Lugnet, Falun ~
Falun, Bad Mitterndorf/Kulm ~ Kulm).

- Die Werte der Hill-Liste bleiben; wo sie von der neuesten
  Winter-Homologation abweichen (HS, K, Gate factor, Headwind, Tailwind)
  oder leer sind, steht der Wert rot, die FIS-Zahl im Tooltip.
- Spalten FIS homologation und Valid till; im Dialog die Homologationen
  (Winter und Matte, Link aufs Zertifikat, Ausgestellt, Gültig bis,
  abgelaufen rot), Inspektion und das Profil (e1 … zU, V0, Gates).
- Das Profil nur aus Zertifikaten mit sauberem Text (mindestens 20 Werte,
  HS und K wie bei der FIS); gescannte PDFs (Bild oder schlechte OCR) geben
  nur Datum und Bemerkungen.
- Unter der Liste: Winter-Homologationen der FIS ohne Schanze in der Liste.

- Benutzer: `py -m sie.users add <name>` (Passwort zweimal; gespeichert
  als PBKDF2-Hash), `list`, `remove <name>`. Sitzung als signiertes Cookie
  (30 Tage), Geheimnis `SIE_SECRET` oder einmal erzeugt in `meta`.
- Gerechnet: JumperID «NSA NAME Vorname (Code)», Jahrgang aus dem
  Geburtsdatum, HS 95 % (leer: HS × 0.95 auf 0.5 m), Tailwind (leer:
  Headwind × 1.5).
- Jede Änderung steht in `change_log` (wer, wann, vorher / nachher).
- Ab der ersten Änderung ist die DB der Master der Listen (`meta
  lists_master = db`): `sie.importer` liest SJ-Listen.xlsm nicht mehr ein
  (`--lists-from-xlsm` übernimmt sie wieder und überschreibt die
  Änderungen), und SJpdf liest Springer und Schanzen aus der DB; der
  Race-ID-Crawler schreibt den Kalender in die Tabelle `calendar`, und der
  PDF-Download liest ihn dort (kein Excel nötig).

## Tests

```powershell
py -m unittest discover -s tests -t .
```

`py -m sie.homologation --reread` liest die schon geladenen Zertifikate neu
(ohne Anfrage an die FIS), z. B. nach einer Verbesserung des Lesers. Ältere
Formulare mit OCR-Textebene ohne Bezeichnungen liest er über die Position der
Werte (drei Spalten à neun Werte), «e =» ohne Index als e1 / e2 / es; ein
Profil gilt ab 12 Werten, wenn K gelesen ist und zur FIS-Liste passt.

#### Info-Tab eines Wettkampfs

Reihenfolge: Timeline, Equipment control, Hill data. Timeline: pro Tag ein
Balken je Durchgang auf der Zeitachse (Wettkampf grün, sonst dunkelgrau,
Beschriftung «01T 75 Jumps», gleicher Massstab an allen Tagen) und darunter
Zeit, Temperatur, Wetter, SL (Startliste), Jumps, DNS, NPS, DSQ (leer statt 0).
Zeiten und Wetter liest der Import aus dem Blatt Daten (DG 1-3) in die Tabelle
`pdf_round`; eine Runde ist der letzte DG ihres PDFs (RL = 2. Durchgang),
mehrere Runden im selben PDF (zwei Trainings in RLT) der Reihe nach. Ohne
Zeilen pro DG (Qualifikation im World Cup): Start und Ende des PDFs. World-Cup-
PDFs mit Luft / Spur / Feuchte als Start / Ende: SJpdf liest sie jetzt richtig,
alte Arbeitsmappen repariert der Import.

Hill data in 4 Spalten: Titel · Schanze und Zertifikate (Certificate,
Certificate mat, Season, Daten, Meter value, Wind in Pkt und m) · Faktoren
und Anlauf (Gates, Gate factor, DGW value auf 2 Stellen mit m, Inrun …) ·
Aufsprung (h/n auf einer Zeile «42.92 m / 78.60 m = 0.546», P, K, HS 95%,
L, darunter rL, r2L, r2, Outrun), daneben eine massstäbliche Skizze des Profils (T, P, K, L, U).
Die Skizze ist zoombar (Mausrad, Ziehen, 1:1 zurück; Doppelklick: Vollbild wie die
Grafiken, Escape zurück); gezoomt zeigt sie
h/n und γ, dann V0, e1/e2, r1, P/K/L mit Winkeln (Bezugslinie und Bogen wie
auf den Zertifikaten), r2 und a; ab 5-fach den Tisch (t, α, s, β0).
Gate top und Gate bottom (Höhe des obersten und untersten Gates über T)
untereinander, HS95% links wie P, K, L (unter K, wenn zu nahe), mit grauer
Linie zum grauen Punkt; Punkte doppelt so gross.
Sie erscheint, wenn das Zertifikat e1, γ, r1, t, α, h, n, s, βP, β, βL, l1, l2 hat.
Tisch und Gate-Zone (es oder e1 − e2) als dicke Striche, die Gate-Angabe dazu,
h/n an der Ecke der Hilfslinien, r1 und r2 als gestrichelte Radiuslinie zum
Mittelpunkt, a in der Mitte des Auslaufs (in voller Länge gezeichnet).

- Zertifikat: das am Datum des Wettkampfs gültige; Mai bis Oktober (Sommer)
  liefert die Matten-Homologation die Faktoren, sonst die Winter-Homologation.
  Das Profil kommt aus dem Winter-Zertifikat (Matten-PDFs sind meist Scans).
- Rot nur, wo das Ranglisten-PDF des Wettkampfs vom Zertifikat abweicht
  (HS, K, Gate factor, Headwind, Tailwind; Tooltip mit beiden Werten). Die
  PDF-Werte liest der Import aus dem Blatt Daten der Arbeitsmappen in die
  Tabelle `pdf_hill` (eine Zeile pro PDF = `round.source_rl`).
- Wind und Gate factor: aus dem Zertifikat; fehlt er dort, aus einer
  Rangliste (Marke «RL», Tooltip), sonst aus der Hill-Liste (Marke «List»).
  Die Meter in Klammern = Punkte ÷ Meter value («8.00 / 12.00 pts (4.00 /
  6.00 m)»). Speed des Zertifikats in km/h auf eine Stelle.
- Meter value und HS 95% aus dem PDF (sonst Hill-Liste), DGW aus der
  Hill-Liste (Pts / Gate und in m), Speed des Zertifikats (V0) neben Median
  und Maximum der Sprünge.

Equipment control: die Equipment Control Reports der FIS (`<Codex>EQCR.pdf`,
vom PDF-Archiv schon geladen) liest der Import (`sie/equipment.py`, auch
`py -m sie.equipment`) in die Tabelle `equipment_control`; nur neue oder
geänderte Dateien (Grösse). Pro Wettkampf (Codex): Runden, Teilnehmer /
Nationen, Sprünge, Kontrollen, Disqualifikationen, Equipment Controllers,
Kontrollen pro Nation, Sanktionen (Karte, Bib, Athlet, Verstoss) mit ihren
«Sanction Remarks» darunter, klein und grau, beginnend unter der Spalte
des Verstosses (SCE …) und dort umbrochen (die Bemerkungen gehören zur Sanktion
darüber, die Liste geht mit der nächsten Bib-Zeile weiter), General remarks
am Schluss; PDF-Knopf auf den Link der FIS. Neue Parser-Version
(`PARSER_VERSION` in `sie/equipment.py`, Meta `eqcr_parser`): der nächste
Import liest alle EQCR neu. Ohne EQCR im Archiv: DSQ und NPS (Regelverstoss,
gelbe Karte; DNS nicht) aus den Ranglisten (eine Liste nach Durchgang und Bib,
mit dem ganzen Grund).
Tooltip einer Sanktion: der Artikel aus Teil C der FIS Specifications for
Competition Equipment und die Standard-Juryentscheidung (Annex 2), aus
`sie/static/regulations.json`; bei einer neuen Ausgabe `py -m sie.regulations`
(lädt die PDFs der FIS, Links im Skript). Kontrollen pro Nation in % der
Athleten, absteigend (dann Athleten, NSA).
