Lies jedesmal claude.md und beim pushen auf git jedesmal claude.md updaten da auf 2 verschiedenen Computern gearbeitet wird.

# Arbeitsstand (für beide Computer)

Zuletzt aktualisiert: 2026-12-10 (abends)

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
- Die Doku der Grafiken steht in `SJweb/README.md` (Abschnitt Tabs/Diagramme).

## Letzte Arbeit (2026-12-10): 24 weitere Grafik-Inputs (noch nicht committet)

Nach Commit 0fab62b, alles lokal, Tests OK (SJweb 103, SJpdf 131), im Browser
geprüft (Lahti, alle Tabs ohne JS-Fehler):
Marker DSQ/NPS weiss mit rotem Rand, DNS weiss mit grünem Rand (`STATUS_MARK`,
`statusIcon`), im Gate × Startorder ein halbes Gate tiefer; flache 4:3-Flaggen
für Labels (`sie/static/flags/4x3`, `flatFlag`/`flagRich`); Speed-Mediane
2 Stellen; Achslinie nie auf 0 (`axisLine.onZero = false`), Hochachse immer mit
oberstem Wert (`alignAxis`); Zeilen-Hover gelb (NSA, Jahrgang, Skimarke);
Jahrgang-Achse bei Platzmangel jedes 2. Jahr; DGW4 Jahrgang durchgehend,
«DGW/Age … per year older»; Distance Jahrgang ohne Trend; Trenner
Codex/Tag statt Lücke (`roundBreaks`/`breakSeries`) in DGW3, F1, D1/P1/DGW1;
Favoriten-Linien mit weissem Rand und gestrichelt bei ausgelassenem Durchgang
(`favSegments`, `favHover`); DG- und T/P/Q/C-Knöpfe aus D2/F1 entfernt,
T/P/Q/C neu im Rounds-Menü, kleine Legende (`roundLegend`); D3 Flagge aufrecht,
Name darunter; DGW3-Namen rechts einmal (dgw3Names); Judges × Wind neu
(Reihenfolge Startorder, Distanz, Wind); Hill data: Wind/Gate factor
Zertifikat → RL → Liste mit Marke, m = Pkt ÷ Meter value, V0 km/h 1 Stelle;
EQCR-Remarks unter der Spalte des Verstosses.
SJpdf `pdf2xlsx.py` `_add_ski_brands`: Skimarke über den Springer (Startliste
des gleichen DG per Bib, sonst Name im Codex, sonst im Ordner) statt nur über
die Bib (Fehler: Training bekam die Marke der Wettkampf-Bib, z. B. SIEBER
«Slatnar»). Betroffene Arbeitsmappen ab Nov. 2026 neu erstellen und importieren.

Offen / beim nächsten Mal:
- Commit (auf Wort), Push und Deploy auf sieberlab (Rückfrage). Nach dem Deploy
  liest der nächste Import alle EQCR neu (Lahti 0388 prüfen).
- Arbeitsmappen mit Skimarken neu erstellen (SJpdf) und importieren.
- Nicht selbst getestet: Hover in D3 und P2-Hover; Ski-Brand-Grafiken mit
  korrigierten Daten.
- `.claude/launch.json` (lokaler Start mit `SIE_OPEN=1`) ist absichtlich nicht im Git.
