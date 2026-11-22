# PDF-Archiv: alle FIS-PDFs pro Event

`fis_pdf_archive.py` lädt alle Skisprung-PDFs der FIS (Startlisten,
Resultate, Programm, Standings, ...) mehrerer Saisons herunter, mit einem
Ordner pro Event in `C:\downloaded_FIS_pdf`.

Start mit Doppelklick auf `start_pdf_archive.bat`. Sie fragt nach der ersten
und letzten Saison (leer: 2016 bis zur aktuellen Saison) und öffnet am Schluss
den Ordner. Oder:

```powershell
python fis_pdf_archive.py --from 2016 --to 2027
```

## Ordner

Ein Event ist eine Serie mit derselben `EventNr` wie im Sheet `Event_ID`
(gleicher Ort, `cat2`, Gender und Schanzentyp innerhalb von 5 Tagen; die
Qualifikation gehört zu ihrem Weltcup oder Grand Prix). Ein neuer Ordner
heisst wie `list_event`, aber ohne EventNr und Codex, mit dem Datum des
letzten Wettkampfs:

```
C:\downloaded_FIS_pdf\2027-03-14 COCM Zakopane LH
```

Sobald Ranglisten da sind, benennt `archive_xlsx.py` den Ordner wie seine
xlsx um (siehe unten), z. B. `2027-03-14 COCM Zakopane HS140`. Ordner ohne
Rangliste behalten den Namen des Kalenders. Darum findet `fis_pdf_archive.py`
den Ordner eines Events über den Codex seiner PDFs (`2027JP3098`), nicht über
den Namen; nur ein Event ohne PDFs im Archiv bekommt einen neuen Ordner.

Im Ordner liegen alle PDFs aller Wettkämpfe der Serie unter dem FIS-Namen
(z. B. `2026JP3098RL.pdf`) und die Liste der PDFs mit ihrem FIS-Link in
`pdf_links.csv` (`pdf_links.py`). Sie wird bei jedem Download und beim
Aufteilen nachgeführt; ein PDF mit Link in der Liste wird nicht erneut
geladen. pdf2xlsx macht daraus die Links in Zeile 1 von `Daten` und in
`Notes`.

`fis_athletes.csv` enthält pro Wettkampf (Codex) die Athleten der
FIS-Resultatseite: raceid, Startnummer, FIS-Code, Name, NSA, Jahrgang. Die
Ranglisten-xlsx zeigt sie im Sheet `FIS-Athleten` (nach `Daten`) und die
raceid als Link zur FIS-Resultatseite in Zeile 2 von `Daten`. Damit bekommt
jede Zeile der Ranglisten-xlsx den FIS-Code (über die Startnummer) und die
JumperID dieses FIS-Codes. `fis_pdf_archive.py` ergänzt die Datei nach jedem
Download; für das ganze Archiv `start_fis_athletes.bat` oder
`python fis_athletes.py --season 2016-2027`. Ein Codex, der schon in der Datei
steht, wird nicht neu gelesen; Wettkämpfe ohne Resultat kommen beim nächsten
Lauf dazu. Die csv bleibt die Quelle: Die xlsx wird bei jedem Neuaufbau aus
PDFs und csv neu geschrieben.

Alle PDFs eines Codex gehören zur selben Schanze. Haben die Codices eines
Ordners verschiedene Hill Sizes (gelesen aus RL, RL1, RLQ, RLT, RTRIA), wird
der Ordner je Hill Size aufgeteilt (`split_hills.py`), z. B. Universiade 2017:

```
C:\downloaded_FIS_pdf\2017-02-05 COCM Erzurum - Kiremitliktepe LH HS109
C:\downloaded_FIS_pdf\2017-02-05 COCM Erzurum - Kiremitliktepe LH HS140
```

PDFs und ihre Zeilen in `pdf_links.csv` werden verschoben, der leere
Event-Ordner gelöscht. `fis_pdf_archive.py` teilt nach jedem Download auf,
`archive_xlsx.py` prüft vor dem Schreiben jeden Ordner. Später geladene PDFs
kommen in den Ordner ihres Codex. Der xlsx-Name nimmt bei aufgeteilten
Ordnern das letzte Datum der PDFs; danach heissen die Ordner wie ihre xlsx
(`2017-02-04 COCM Erzurum HS109`, `2017-02-05 COCM Erzurum HS140`).

## Ablauf und Dauer

- Die neueste Saison zuerst, dann rückwärts bis zur ersten.
- Die Saisons werden wie beim Race-ID-Crawler gelesen, nur im Speicher;
  `Event_ID` in `SJ-Listen.xlsm` wird nicht verändert.
- Ein PDF, dessen Link schon in `pdf_links.csv` steht, wird nicht neu
  geladen. Ein Lauf kann jederzeit abgebrochen (Fenster schliessen) und neu
  gestartet werden; er macht dort weiter. Ein späterer Lauf der aktuellen
  Saison lädt nur die neuen PDFs.
- Zwischen zwei FIS-Anfragen wartet das Skript 2 Sekunden. Ein PDF braucht
  so gut 2 Sekunden; alle Saisons ab 2016 sind rund 25'000 PDFs (etwa 6 GB)
  und 15 Stunden.
- Die FIS-Seiten abgeschlossener Saisons werden in
  `%LOCALAPPDATA%\SJpdf\cache` zwischengespeichert, die der aktuellen Saison
  immer frisch gelesen. Die PDFs selbst kommen nicht in den Cache.
- `archiv_log.csv` im Zielordner protokolliert pro Ordner, wann wie viele
  PDFs neu dazukamen, und Fehler einzelner PDFs.

## xlsx pro Event-Ordner

`archive_xlsx.py` schreibt in jeden Event-Ordner die Excel-Datei von
pdf2xlsx (dieselben Sheets wie `latest event.xlsx`), benannt nach dem
Wettkampf. Der Ordner wird gleich benannt:

```
C:\downloaded_FIS_pdf\2026-09-13 FCM Einsiedeln HS117\2026-09-13 FCM Einsiedeln HS117.xlsx
```

Hat schon ein anderer Ordner diesen Namen, kommt der Codex des ersten
Wettkampfs dazu (`2017-04-02 FCM Rasnov HS100 3851`, auch im xlsx-Namen).
Ist ein PDF des Ordners offen, bleibt der alte Name bis zum nächsten Lauf.

Datum, Kategorie und Gender kommen aus dem Ordnernamen, die SchanzenID
(`Ort HSxxx`, über `SchanzenID_pdf` in `Liste_Schanzen_ID` auf deren
`SchanzenID` abgebildet) aus den PDFs; als Ort gilt der Ort des PDFs mit Ländercode
(`Einsiedeln (SUI)`), sonst der Ort des FIS-Kalenders. `JumperID` und
`Pts / Gate DGW` werden wie bei pdf2xlsx in `SJ-Listen.xlsm` gesucht.

Start mit Doppelklick auf `start_archive_xlsx.bat` (fragt nach den Saisons,
leer = alle Ordner; öffnet am Schluss `xlsx_log.csv`) oder:

```powershell
python archive_xlsx.py --season 2024-2026
```

- Ein Ordner, dessen xlsx neuer ist als seine PDFs, `fis_athletes.csv` und
  `SJ-Listen.xlsm`, wird übersprungen; `--force` schreibt alle neu. Nach dem Ergänzen von
  `SJ-Listen.xlsm` werden also alle xlsx neu geschrieben.
- Die Saison eines Ordners kommt aus den PDF-Namen (`2022JP3813RL.pdf` = Saison 2022).
- Ordner ohne Resultat-PDF (Gesamtwertungen wie Four Hills oder Raw Air,
  abgesagte Events mit nur dem Programm) bekommen keine xlsx.
- Events auf Schanzen bis HS30 werden nicht ausgewertet (Status
  `kleine Schanze`, eine ältere xlsx im Ordner wird gelöscht).
- `xlsx_log.csv` im Archiv protokolliert pro Ordner Status, fehlende
  JumperID und SchanzenID, Zahl der Warnungen und die Warnungen selbst.

## Übersicht aller Ordner

`archive_overview.py` (Doppelklick auf `start_archive_overview.bat`) schreibt
`C:\downloaded_FIS_pdf\Archiv_Uebersicht.xlsx`: pro Ordner Datum, Typ,
Gender, Place, HS (aus dem Ordnernamen), Zahl der PDFs der Rangliste, davon
verarbeitet und nicht verarbeitet (aus `Notes` der xlsx im Ordner), Status,
Link auf den Ordner und je nicht verarbeitetem PDF ein Link zum Öffnen.
Das Sheet `Duplikate FIS_Code` listet alle Ranglisten-Zeilen, deren FIS-Code
in derselben JumpID mehr als einmal vorkommt (JumpID und FIS_Code müssen
jeden Sprung eindeutig bezeichnen; leer, wenn alles stimmt).

## Springer ohne FIS-Code

`missing_jumpers.py` (Doppelklick auf `start_missing_jumpers.bat`) liest die
Ranglisten aller xlsx des Archivs und gibt jedem Springer (Name und NSA), der
noch keinen FIS-Code hat (meist Nachwuchs ohne FIS-Resultatseite), einen
Ersatz-FIS-Code ab 900001 (nach dem höchsten schon in `Liste_Springer_ID`),
in der Reihenfolge seines ersten Wettkampfs. Ergebnis im SJpdf-Datenordner:
`Fehlende_JumperID Archiv.xlsx` mit

- `Fehlende_JumperID`: Springer, die nicht in der Liste stehen, Spalten A:H
  wie `Liste_Springer_ID` (JumperID nach der Regel der Liste, Umlaute als
  AE/OE/UE), zum Einfügen ab Spalte A. Rot: JumperID schon vergeben, Gender
  oder Geburtsdatum unbekannt.
- `FIS_Code ergänzen`: Springer, die in der Liste stehen, aber ohne FIS-Code;
  den FIS_Code (Spalte G) beim Eintrag eintragen.

Danach `archive_xlsx.py` laufen lassen: Jeder Sprung dieser Springer bekommt
JumperID und Ersatz-FIS-Code. Die Codes stehen erst fest, wenn sie in der
Liste sind; ein neuer Lauf davor vergibt sie neu.

## Alle Ranglisten in einer Datei

`merge_ranglisten.py` (Doppelklick auf `start_merge_ranglisten.bat`) kopiert
das Sheet `Ranglisten` aller xlsx des Archivs nacheinander in das Sheet
`Ranglisten` von `FIS-Ranglisten 2016-27.xlsx` im SJpdf-Datenordner (gleiche
Spalten, mit Filter). xlsx mit „Results not imported“ werden übersprungen.
Nach einem neuen `archive_xlsx.py`-Lauf erneut starten.

Tests: `python -m unittest` (aus diesem Ordner).
