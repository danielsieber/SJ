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

## Tests

```powershell
py -m unittest discover -s tests -t .
```
