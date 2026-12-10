Lies jedesmal claude.md und beim pushen auf git jedesmal claude.md updaten da auf 2 verschiedenen Computern gearbeitet wird.

# Arbeitsstand (für beide Computer)

Zuletzt aktualisiert: 2026-12-10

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

## Letzte Arbeit (2026-12-10): 27 Grafik-Inputs

Commit «Charts: 27 detail changes …» (lokal committet, noch nicht gepusht/deployt):
F1-Buttons (DG, Top 1/10/30), F2 gemeinsame Gap-Skala (95-%-Perzentil),
Rang-Farben ab Top 60 rot, lila DSQ/NPS/DNS-Marker, Median als Strich,
blaue Zone ab P (Zertifikat), Trendlinien mit Steigung im Chart, Speed
«± gate trend» (Steigung über den ganzen Wettkampf, `add_speed_deviation`
in `sie/api.py`), D2/D3 neu (auch als DGW, Judges, Speed), neuer Tab DGW4,
DGW3 neu gestaltet, P2-Hover auf Iso-Linien, Hill-Data-Tabelle und Profil,
EQCR-Parser (Remarks zur Sanktion darüber, `PARSER_VERSION = "2"`).

Offen / beim nächsten Mal:
- Push und Deploy auf sieberlab (Rückfrage). Nach dem Deploy liest der
  nächste Import alle EQCR neu (z. B. Lahti 0388: WASSER und YAMAMOTO als
  Sanktionen, Remarks unter SONG und YAMAMOTO) – auf dem Server prüfen.
- Nicht selbst getestet: Hover in D3 (Springer in allen DG markiert) und auf
  den blauen Linien in P2; Ski-Brand-Grafiken (lokal keine Skimarken).
- `.claude/launch.json` (lokaler Start mit `SIE_OPEN=1`) ist absichtlich nicht im Git.
