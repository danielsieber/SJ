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

- Oben: Titel, «DB aktualisieren» (folgt in Phase 3), Toggles M / W / A
  (A = Mixed), Wettkampfauswahl mit Suche, Saison- und Kategoriefilter
  (neueste zuoberst, keine zukünftigen), ☰ Einstellungen (Favorit-NSA,
  Wettkampf-/Springerseite, Admin und Login folgen).
- Unten: Tabs Info, Gate, Speed, Wind, Distance, DGW, Jury, Points und je
  Durchgang ein Tab (01T, 02P, 03W …). Fertig ist bisher der Tab Gate.
- Gate: pro Durchgang Gate nach Startposition (ohne DNS, mit Jury-Gate als
  gestrichelte Linie) und Gate nach Speed. Farbe je Gate, Favorit-NSA rot
  mit Kürzel, Coach Request als Raute, Zoom mit dem Mausrad.
- Die Einstellungen bleiben im Browser gespeichert; die Adresse
  (`#comp=969&tab=Gate`) zeigt direkt einen Wettkampf.
- ECharts wird von cdn.jsdelivr.net geladen.

| API | Inhalt |
|---|---|
| `GET /api/competitions` | Wettkämpfe bis heute, neueste zuerst |
| `GET /api/competition/{id}` | Wettkampf mit Schanze, Runden und Sprüngen |
| `POST /api/refresh` | «DB aktualisieren» (Phase 3, liefert noch 501) |

## Tests

```powershell
py -m unittest discover -s tests -t .
```
