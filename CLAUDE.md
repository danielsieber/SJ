Lies jedesmal claude.md und beim pushen auf git jedesmal claude.md updaten da auf 2 verschiedenen Computern gearbeitet wird.

# Arbeitsstand (für beide Computer)

Zuletzt aktualisiert: 2026-12-11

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

## Letzte Arbeit (2026-12-10): Inputs 25–35 (gepusht, noch nicht deployt)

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
n je Faktor; gleiche Dezimalstellen je Spalte; committet, nicht gepusht); Wind × Distanz mit Punkte-Linien von P2 nach Distance (`pointsLines`,
P2 nur noch Roundpoints × Startorder); Ranglisten: Spalte St., Rang-Spalten je
Section, gelber Zeilen-Hover; Equipment control ohne EQCR: DNS nicht mehr
gelistet.

Offen / beim nächsten Mal:
- Deploy auf sieberlab (Rückfrage); gepusht bis ab78c9f + CLAUDE.md-Commit. Nach dem Deploy
  liest der nächste Import alle EQCR neu (Lahti 0388 prüfen).
- Arbeitsmappen mit Skimarken (ab Nov. 2026) in SJpdf neu erstellen und importieren.
- Nicht selbst getestet: Hover in D3 und P2; Tooltip mit mehreren Sprüngen im
  Detail; Fair mit wenig Rückenwind oder einem Gate.
- `.claude/launch.json` (lokaler Start mit `SIE_OPEN=1`) ist absichtlich nicht im Git.
