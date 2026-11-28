# SIE – Skijumpers Irrelevant Engine: Plan

Homepage, die die Daten aus SJpdf als zoombare Grafiken zeigt; zuerst lokal,
später auf einem Linux-Server.

## Architektur

```
Browser (ECharts, Auswahl Springer/Wettkampf, Button "DB aktualisieren")
   │  JSON
FastAPI (Python)  ──  Update-Job im Hintergrund
   │                    ├─ FIS-Kalender prüfen  (SJpdf: fis_web, raceid_crawler)
   │                    ├─ neue PDFs laden      (SJpdf: fis_pdf_archive)
   │                    └─ PDFs lesen           (SJpdf: pdf2xlsx-Parser) → DB
SQLite-Datenbank  +  PDF-Archiv (Dateien)
```

## Entscheide

- Datenbank: SQLite, eine Datei, nicht in Git und nicht im Cloud-Ordner.
  - lokal `C:\SJdata\sie.db`, Server `/var/lib/sie/sie.db`, oder `SIE_DB`
  - die PDFs bleiben die Quelle; die DB lässt sich jederzeit neu aufbauen
- `SJ-Listen.xlsm` bleibt vorerst der Ort, an dem die Listen gepflegt werden.
  Jeder Import liest die Sheets `FIS_Code`, `SpringerID`,
  `Liste_Schanzen_ID` und `Event_ID` neu in die DB (berechnete Werte der
  Formeln). Die VBA-Makros sortieren nur und kommen nicht in die DB.
- Button «DB aktualisieren» prüft nur die Wettkämpfe vom Datum der letzten
  Aktualisierung minus 10 Tage bis heute plus 5 Tage.
- Der Button braucht auf dem Server ein Login; lesen darf jeder.

## Phasen

1. Schema und Import von `SJ-Listen.xlsm` und den Ranglisten
   (`FIS-Ranglisten 2016-27.xlsx` oder die xlsx eines Event-Ordners) – **erledigt**
2. API und erste Grafiken (Wettkampf, Springer), lokal mit uvicorn
3. pdf2xlsx so trennen, dass der Parser Daten liefert (xlsx- und DB-Writer);
   Update-Button mit Zeitfenster −10/+5 Tage
4. Admin-Seiten für die Listen; danach wird Excel nicht mehr gebraucht
5. Linux-Server: uvicorn als systemd-Dienst hinter Caddy (HTTPS), Login,
   nächtliches Update, Backup
