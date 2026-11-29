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
- liest das Sheet `Ranglisten` von `FIS-Ranglisten 2016-27.xlsx` (rund
  300'000 Sprünge, gut 1 Minute). Jede Runde (JumpID) in der Datei ersetzt
  die Sprünge dieser Runde in der DB, andere Runden bleiben.
- `--ranglisten <xlsx> ...` liest stattdessen die xlsx einzelner
  Event-Ordner, `--skip-listen` / `--skip-ranglisten` lassen einen Teil weg,
  `--db` wählt eine andere Datenbank.
- Ein Ersatz-FIS-Code, der in `SpringerID` als `FIS 900027` -> `7549`
  steht, wird durch den richtigen Code ersetzt. Ein FIS-Code zweimal in einer
  JumpID wird nur einmal übernommen (Warnung).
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

## Webseite

```powershell
cd C:\repos\SJ\SJweb
py -m sie.web
```

startet den Server auf http://localhost:8000 (`--port`, `--host`, `--db`).
Die Seite liest die DB nur (read-only).

- Oben: Titel, Seiten-Tabs Competition / Jumper (folgt), Wettkampfauswahl
  (neueste zuoberst, keine zukünftigen) mit Suchfeld und Toggles M / W / A
  (A = Mixed; ein einzelnes M, W oder A in der Suche filtert das Geschlecht,
  andere Wörter dürfen irgendwo im Namen stehen), auf den Grafik-Tabs
  «Rounds 7/7» (Liste 01T, 02P …: Durchgänge ab-/anwählen; All, None, Comp),
  ganz rechts ☰: Favorit-NSA,
  «Update DB» mit Popup (Verarbeitung folgt) und Alter der letzten
  Aktualisierung (12', 3h, 4d), Admin und Login folgen.
- Unten: Tabs Info, Gate, Speed, Wind, Distance, DGW, Jury, Points und je
  Durchgang ein Tab (01T, 02P, 03W …). Fertig ist bisher der Tab Gate.
- Gate: pro Durchgang Gate nach Startposition (ohne DNS, Jury-Gate als
  gestrichelte Linie) und Gate nach Speed; rechts die Gate-Punkte des
  Durchgangs (`-4.8P`). Kugeln in der Farbe des Widerstands-Codes (letzte
  Ziffer: 0 schwarz, 1 braun, 2 rot …); NPS weisse Raute und DSQ Dreieck auf
  dem Gate des Springers davor; Coach Request gepunkteter Kreis (grün ≥ HS
  95 %, rot darunter); Favorit-NSA als Flaggenkugel mit Kürzel (im Mixed-Team
  die eigene NSA des Springers). Legende fix oben; Zoom (Mausrad) rastet auf
  ganzen Gates und Startpositionen ein, Speed auf 0.5 km/h.
- Tooltip: Speed, Gate (Jury-Gate und Coach Request: grün erfolgreich, sonst
  die verpassten Punkte rot), Wind, Distanz (% HS), Jury, Roundpoints und DGW
  mit Punkten und Rang im Durchgang; Status (DSQ, NPS) rot. Klick auf eine
  Kugel heftet den Tooltip an (mehrere möglich), Klick auf ihn schliesst ihn.
  - HS 95 % = HS × 0.95, auf 0.5 m abgerundet.
  - Gate-Punkte je Gate von den Springern ohne Coach Request; fehlende Gates
    dazwischen interpoliert.
  - Fehlt es in der Liste, gerechnet: Rang Speed und Distanz (Wettkampf,
    Qualifikation), Distanzpunkte = 60 (Flugschanze 120) + (Distanz − K) ×
    Meter Value (Training, Probedurchgang).
  - DGW (0.1 m) = Distanz + (10 − Gate) × Pkt/Gate (DGW) ÷ Meter Value +
    Windpunkte ÷ Meter Value. Ränge: 1 = höchster Wert (auch Windpunkte).
- Die Einstellungen bleiben im Browser gespeichert; die Adresse
  (`#comp=969&tab=Gate`) zeigt direkt einen Wettkampf.
- ECharts wird von cdn.jsdelivr.net geladen; Flaggen: `sie/static/flags`
  (flag-icons, MIT, Lizenz in `LICENSE.txt`), als Kugel unter `/flags/SUI.svg`.

| API | Inhalt |
|---|---|
| `GET /api/competitions` | Wettkämpfe bis heute, neueste zuerst |
| `GET /api/competition/{id}` | Wettkampf mit Schanze, Runden und Sprüngen |
| `POST /api/refresh` | Update DB (Verarbeitung folgt, liefert noch 501) |

## Tests

```powershell
py -m unittest discover -s tests -t .
```
