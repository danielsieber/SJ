// The words of the page: English ¦ German ¦ Swiss German (missing: as German). See i18n.js.
//   #   any number (also in the translation, in the same order)     {}  any text (translated itself)
// A text not listed as a whole is translated in its parts (between « · », «: », «, », «(», …). First letter large or small: the same.
// Not translated on purpose: the abbreviations of the FIS lists (Rk, Bib, NSA, DGW, Jpts …), names, places and the official
// texts of the FIS (reasons of a disqualification, rules, titles inside the PDFs).
I18N.load(String.raw`
// ---------- title bar, menus, dialogs
Competition¦Wettkampf¦Wettkampf
Competitions¦Wettkämpfe¦Wettkämpf
Jumper¦Springer¦Springer
Jumpers¦Springer¦Springer
Lists¦Listen¦Lischte
List¦Liste¦Lischte
Page¦Seite¦Siite
Language¦Sprache¦Sprach
Ranking lists: CRL (Continental Ranking List) …¦Ranglisten: CRL (Continental Ranking List) …¦Ranglischte: CRL (Continental Ranking List) …
Search (place, date, WC, HS … · M / W / A)¦Suchen (Ort, Datum, WC, HS … · M / W / A)¦Sueche (Ort, Datum, WC, HS … · M / W / A)
Search (NSA, name, FIS code · M / W)¦Suchen (NSA, Name, FIS-Code · M / W)¦Sueche (NSA, Name, FIS-Code · M / W)
Search (World Cup, COC, cards, SJELO … · M / W)¦Suchen (Weltcup, COC, Karten, SJELO … · M / W)¦Sueche (Wältcup, COC, Charte, SJELO … · M / W)
Search (title, season, period …)¦Suchen (Titel, Saison, Periode …)¦Sueche (Titel, Saison, Periode …)
Search (any column)¦Suchen (alle Spalten)¦Sueche (alli Spalte)
Search¦Suchen¦Sueche
Gender¦Geschlecht¦Gschlächt
Men¦Männer¦Manne
Women¦Frauen¦Fraue
men¦Männer¦Manne
women¦Frauen¦Fraue
women and men¦Frauen und Männer¦Fraue und Manne
Mixed¦Gemischt¦Gmischt
This event on the FIS website¦Dieser Event auf der Website der FIS¦Dä Event uf de Website vo de FIS
Round types¦Durchgangsarten¦Durchgangsarte
Training¦Training
Trial¦Probe¦Prob
Qualification¦Qualifikation¦Qualifikation
Quali¦Quali
T training¦T Training
P trial¦P Probe¦P Prob
Q qualification¦Q Qualifikation
C competition¦C Wettkampf
Competition levels¦Wettkampfstufen¦Wettkampfstufe
Alpen Cup, OPA, YOG, EYOF, children, juniors¦Alpencup, OPA, YOG, EYOF, Kinder, Junioren¦Alpecup, OPA, YOG, EYOF, Chind, Juniore
FIS Cup¦FIS-Cup
World Cup¦Weltcup¦Wältcup
Grand Prix¦Grand Prix
World Cup, Grand Prix¦Weltcup, Grand Prix¦Wältcup, Grand Prix
Alpen Cup¦Alpencup¦Alpecup
Ski flying: all competitions on a hill of HS 185 and more (switch off: the charts less distorted)¦Skifliegen: alle Wettkämpfe auf Schanzen ab HS 185 (ausschalten: Grafiken weniger verzerrt)¦Skiflüüge: alli Wettkämpf uf Schanze ab HS 185 (abschalte: d Grafike sind weniger verzoge)
World Championships, Junior WCh, Olympics¦Weltmeisterschaften, Junioren-WM, Olympia¦Wältmeischterschafte, Juniore-WM, Olympia
Rounds¦Durchgänge¦Durchgäng
Rounds #/#¦Durchgänge #/#¦Durchgäng #/#
All¦Alle¦Alli
None¦Keine¦Keini
Comp¦Wettk.
Comp.¦Wettk.
Events with a competition jump: a weekend at one hill, often with several competitions¦Events mit einem Wettkampfsprung: ein Wochenende auf einer Schanze, oft mit mehreren Wettkämpfen¦Events mit eme Wettkampfsprung: es Wuchenänd uf ere Schanze, oft mit mehrere Wettkämpf
Jumps in competition rounds (up to two per competition)¦Sprünge in Wettkampfdurchgängen (bis zu zwei pro Wettkampf)¦Sprüng i Wettkampfdurchgäng (bis zu zwei pro Wettkampf)
comp.¦Wettk.
Competition rounds only¦Nur Wettkampfdurchgänge¦Nume Wettkampfdurchgäng
Info: symbols and formulas¦Info: Symbole und Formeln¦Info: Symbol und Formle
Symbols¦Symbole¦Symbol
Ball colour: last digit of the gate (resistor code: 0 black, 1 brown, 2 red, 3 orange, 4 yellow, 5 green, 6 blue, 7 violet, 8 grey, 9 white)¦Farbe der Kugel: letzte Ziffer des Gates (Widerstandscode: 0 schwarz, 1 braun, 2 rot, 3 orange, 4 gelb, 5 grün, 6 blau, 7 violett, 8 grau, 9 weiss)¦Farb vo de Chugle: letschti Ziffere vom Gate (Widerstandscode: 0 schwarz, 1 bruun, 2 rot, 3 orange, 4 gäl, 5 grüen, 6 blau, 7 violett, 8 grau, 9 wiiss)
Flag ball with short name: favourite NSA (★)¦Flaggenkugel mit Kürzel: Favoriten-NSA (★)¦Flaggechugle mit Chürzel: Favorite-NSA (★)
White diamond: NPS · triangle: DSQ (both at the gate of the jumper before)¦Weisser Rhombus: NPS · Dreieck: DSQ (beide beim Gate des Springers davor)¦Wiisse Rhombus: NPS · Drüegg: DSQ (beidi bim Gate vom Springer devor)
Dotted circle: coach request, green = distance ≥ HS 95 %, red = below¦Gepunkteter Kreis: Coach Request, grün = Weite ≥ HS 95 %, rot = darunter¦Punktierte Kreis: Coach Request, grüen = Wiiti ≥ HS 95 %, rot = drunder
Dashed line: jury gate · flat triangle below a line: median of the group¦Gestrichelte Linie: Jury-Gate · flaches Dreieck unter einer Linie: Median der Gruppe¦Gstrichleti Linie: Jury-Gate · flachs Drüegg under ere Linie: Median vo de Gruppe
Distance background: K−(HS−K)..K blue, K..HS light red, beyond HS red; dashed red line «95»: HS 95 %¦Hintergrund der Weite: K−(HS−K)..K blau, K..HS hellrot, über HS rot; gestrichelte rote Linie «95»: HS 95 %¦Hindergrund vo de Wiiti: K−(HS−K)..K blau, K..HS hellrot, über HS rot; gstrichleti roti Linie «95»: HS 95 %
Formulas¦Formeln¦Formle
HS 95 % = HS × 0.95, rounded down to 0.5 m¦HS 95 % = HS × 0.95, abgerundet auf 0.5 m¦HS 95 % = HS × 0.95, abgrundet uf 0.5 m
DGW [m] = distance + (10 − gate) × points per gate (DGW) ÷ meter value + wind points ÷ meter value¦DGW [m] = Weite + (10 − Gate) × Punkte pro Gate (DGW) ÷ Meterwert + Windpunkte ÷ Meterwert¦DGW [m] = Wiiti + (10 − Gate) × Pünkt pro Gate (DGW) ÷ Meterwärt + Windpünkt ÷ Meterwärt
TAS (true air speed) = speed + wind × 3.6 (wind + = headwind)¦TAS (Geschwindigkeit gegenüber der Luft) = Speed + Wind × 3.6 (Wind + = Aufwind)¦TAS (Gschwindigkeit gägenüber de Luft) = Speed + Wind × 3.6 (Wind + = Ufwind)
±Med = difference to the median of the jumpers of the same gate¦±Med = Differenz zum Median der Springer mit dem gleichen Gate¦±Med = Differänz zum Median vo de Springer mit em gliiche Gate
Coach request: points of the lower gate only when distance ≥ HS 95 %¦Coach Request: Punkte des tieferen Gates nur bei Weite ≥ HS 95 %¦Coach Request: Pünkt vom tüüfere Gate nume bi Wiiti ≥ HS 95 %
Distance points where the list has none: 60 (flying hill 120) + (distance − K) × meter value¦Weitenpunkte, wo die Liste keine hat: 60 (Flugschanze 120) + (Weite − K) × Meterwert¦Wiitepünkt, wo d Lischte keini hät: 60 (Flugschanze 120) + (Wiiti − K) × Meterwärt
Ranks and bars¦Ränge und Balken¦Räng und Balke
Rank 1 = highest value (also wind points); «7/20» = rank 7 of 20¦Rang 1 = höchster Wert (auch bei Windpunkten); «7/20» = Rang 7 von 20¦Rang 1 = höchschte Wärt (au bi de Windpünkt); «7/20» = Rang 7 vo 20
Tooltip: speed and distance among the jumpers of the same gate, the others in the round¦Tooltip: Speed und Weite unter den Springern mit dem gleichen Gate, die übrigen im Durchgang¦Tooltip: Speed und Wiiti under de Springer mit em gliiche Gate, di andere im Durchgang
Bars: full = best of the round, empty = 30 m (Dist., DGW), 60 (Rpts), 120 points (Total) behind¦Balken: voll = Bester des Durchgangs, leer = 30 m (Dist., DGW), 60 (Rpts), 120 Punkte (Total) dahinter¦Balke: voll = Beschte vom Durchgang, läär = 30 m (Dist., DGW), 60 (Rpts), 120 Pünkt (Total) dehinder
Round tabs¦Durchgangs-Tabs
Ranking of the round without DNS; a click on a column header sorts¦Rangliste des Durchgangs ohne DNS; ein Klick auf den Spaltenkopf sortiert¦Ranglischte vom Durchgang ohni DNS; en Klick uf de Spaltechopf sortiert
PDF RL / PDF SL: FIS result list / start list of the round¦PDF RL / PDF SL: Resultat- / Startliste der FIS¦PDF RL / PDF SL: Resultat- / Startlischte vo de FIS
Bold row: favourite NSA (★)¦Fette Zeile: Favoriten-NSA (★)¦Fetti Ziile: Favorite-NSA (★)
Jumper page¦Springerseite¦Springersiite
Event bar: K, mean Speed ±Med, Jpts ÷ 3, Dist = round points behind the best ÷ meter value; right: final rank per competition (DNQ, DSQ)¦Event-Leiste: K, mittlerer Speed ±Med, Jpts ÷ 3, Dist = Rückstand in Durchgangspunkten ÷ Meterwert; rechts: Schlussrang pro Wettkampf (DNQ, DSQ)¦Event-Leischte: K, mittlere Speed ±Med, Jpts ÷ 3, Dist = Ruckstand i Durchgangspünkt ÷ Meterwärt; rächts: Schlussrang pro Wettkampf (DNQ, DSQ)
Green rows: competition rounds · PDF: FIS result list¦Grüne Zeilen: Wettkampfdurchgänge · PDF: Resultatliste der FIS¦Grüeni Ziile: Wettkampfdurchgäng · PDF: Resultatlischte vo de FIS
Jumper charts¦Springer-Grafiken¦Springer-Grafike
Form: the last 10 / 30 / 50 / 100 competitions, x = number of the competition; per competition the mean of his jumps: Speed ±Med, DGW Δ to the 1st, Jpts ÷ 3, final rank; one line per level; solid line: new season, dashed: end of the summer season¦Form: die letzten 10 / 30 / 50 / 100 Wettkämpfe, x = Nummer des Wettkampfs; pro Wettkampf das Mittel der Sprünge: Speed ±Med, DGW Δ zum 1., Jpts ÷ 3, Schlussrang; eine Linie pro Stufe; ausgezogene Linie: neue Saison, gestrichelt: Ende der Sommersaison¦Form: di letschte 10 / 30 / 50 / 100 Wettkämpf, x = Nummere vom Wettkampf; pro Wettkampf s Mittel vo de Sprüng: Speed ±Med, DGW Δ zum 1., Jpts ÷ 3, Schlussrang; e Linie pro Stufe; uszogeni Linie: neui Saison, gstrichlet: Ändi vo de Summersaison
Points: Δ = points of the round less the best of the round ÷ meter value [m] (qualification: Dpts + Jpts + Wpts + Gpts); line: mean per event¦Punkte: Δ = Punkte des Durchgangs minus Bester des Durchgangs ÷ Meterwert [m] (Qualifikation: Dpts + Jpts + Wpts + Gpts); Linie: Mittel pro Event¦Pünkt: Δ = Pünkt vom Durchgang minus Beschte vom Durchgang ÷ Meterwärt [m] (Qualifikation: Dpts + Jpts + Wpts + Gpts); Linie: Mittel pro Event
Results: final rank per competition, colour = category; DNQ at the bottom¦Resultate: Schlussrang pro Wettkampf, Farbe = Kategorie; DNQ zuunterst¦Resultat: Schlussrang pro Wettkampf, Farb = Kategorie; DNQ zunderscht
Speed: ±Med per jump; dotted lines: change of the ski brand¦Speed: ±Med pro Sprung; gepunktete Linien: Wechsel der Skimarke¦Speed: ±Med pro Sprung; punktierti Linie: Wächsel vo de Skimarke
Judges: judges points ÷ 3¦Richter: Haltungspunkte ÷ 3¦Richter: Haltigspünkt ÷ 3
Hills: per hill the mean Δ to the best (Top 1), the 10th or the 30th of the round; click: years › competitions › jumps¦Schanzen: pro Schanze das mittlere Δ zum Besten (Top 1), 10. oder 30. des Durchgangs; Klick: Jahre › Wettkämpfe › Sprünge¦Schanze: pro Schanze s mittlere Δ zum Beschte (Top 1), 10. oder 30. vom Durchgang; Klick: Jahr › Wettkämpf › Sprüng
Background and event bars: level of the competition — WM (WSC, WJC, OWG) light blue, WC (WC, GP) light red, COC (COC, ICOC, UVS) light brown, FC light orange, AC (AC, OPA, YOG, EYOF, CHI, JUN) light green; hill names on top (zoom in for all)¦Hintergrund und Event-Leisten: Stufe des Wettkampfs — WM (WSC, WJC, OWG) hellblau, WC (WC, GP) hellrot, COC (COC, ICOC, UVS) hellbraun, FC hellorange, AC (AC, OPA, YOG, EYOF, CHI, JUN) hellgrün; Schanzennamen oben (für alle hineinzoomen)¦Hindergrund und Event-Leischte: Stufe vom Wettkampf — WM (WSC, WJC, OWG) hellblau, WC (WC, GP) hellrot, COC (COC, ICOC, UVS) hellbruun, FC hellorange, AC (AC, OPA, YOG, EYOF, CHI, JUN) hellgrüen; Schanzenäme obe (für alli inezoome)
Points: Δ to the 1st, 10th or 30th of the round (Top 1 / 10 / 30)¦Punkte: Δ zum 1., 10. oder 30. des Durchgangs (Top 1 / 10 / 30)¦Pünkt: Δ zum 1., 10. oder 30. vom Durchgang (Top 1 / 10 / 30)
Speed: All = ±Med of the same gate; Top 1 / 10 / 30 = behind the fastest, 10th, 30th fastest of the round, all speeds corrected to his gate with the gate medians¦Speed: Alle = ±Med des gleichen Gates; Top 1 / 10 / 30 = Rückstand auf den Schnellsten, 10., 30. des Durchgangs, alle Speeds mit den Gate-Medianen auf sein Gate korrigiert¦Speed: Alli = ±Med vom gliiche Gate; Top 1 / 10 / 30 = Ruckstand uf de Schnällscht, 10., 30. vom Durchgang, alli Speeds mit de Gate-Mediän uf sis Gate korrigiert
Hills: Δ to the 1st / 10th / 30th points and DGW of the round; red = behind, green = ahead¦Schanzen: Δ zum 1. / 10. / 30. in Punkten und DGW des Durchgangs; rot = dahinter, grün = davor¦Schanze: Δ zum 1. / 10. / 30. i Pünkt und DGW vom Durchgang; rot = dehinder, grüen = devor
T P Q C and AC FC COC WC SF WM: show or hide round types (C = competition) and levels; SF = all competitions on a ski flying hill (HS 185 and more)¦T P Q C und AC FC COC WC SF WM: Durchgangsarten (C = Wettkampf) und Stufen ein- oder ausblenden; SF = alle Wettkämpfe auf einer Flugschanze (ab HS 185)¦T P Q C und AC FC COC WC SF WM: Durchgangsarte (C = Wettkampf) und Stufe ii- oder usblände; SF = alli Wettkämpf uf ere Flugschanze (ab HS 185)
Data: FIS result and start lists (PDF), SJ-Listen. Charts: ECharts · flags: flag-icons (MIT).¦Daten: Resultat- und Startlisten der FIS (PDF), SJ-Listen. Grafiken: ECharts · Flaggen: flag-icons (MIT).¦Date: Resultat- und Startlischte vo de FIS (PDF), SJ-Listen. Grafike: ECharts · Flagge: flag-icons (MIT).
Favourite NSA¦Favoriten-NSA¦Favorite-NSA
favourite NSA¦Favoriten-NSA¦Favorite-NSA
Favourite NSA (#/#)¦Favoriten-NSA (#/#)¦Favorite-NSA (#/#)
My choice¦Eigene Wahl¦Eigeni Wahl
My choice (#/#)¦Eigene Wahl (#/#)¦Eigeni Wahl (#/#)
Settings¦Einstellungen¦Iistellige
Database¦Datenbank¦Datebank
⟳ Update today¦⟳ Update heute¦⟳ Update hüt
⟳ Update week¦⟳ Update Woche¦⟳ Update Wuche
⟳ Update season¦⟳ Update Saison
⟳ Update homologations¦⟳ Update Homologationen¦⟳ Update Homologatione
☰ Update history¦☰ Update-Verlauf
Update today¦Update heute¦Update hüt
Update week¦Update Woche¦Update Wuche
Update season¦Update Saison
Update homologations¦Update Homologationen¦Update Homologatione
Update history¦Update-Verlauf
Update database¦Datenbank aktualisieren¦Datebank aktualisiere
Only the events of today: new PDFs, known ones only when the FIS changed them (fast)¦Nur die Events von heute: neue PDFs, bekannte nur, wenn die FIS sie geändert hat (schnell)¦Nume d Events vo hüt: neui PDFs, bekannti nume, wänn d FIS si gänderet hät (schnäll)
Events from today less 3 days (or the last update, if older) to today plus 3 days¦Events von heute minus 3 Tage (oder seit dem letzten Update, falls älter) bis heute plus 3 Tage¦Events vo hüt minus 3 Täg (oder sit em letschte Update, wänn das älter isch) bis hüt plus 3 Täg
The whole FIS season: calendar, all events¦Die ganze FIS-Saison: Kalender, alle Events¦Di ganz FIS-Saison: Kaländer, alli Events
The last updates, also those of the night: duration, new PDFs, warnings¦Die letzten Updates, auch die der Nacht: Dauer, neue PDFs, Warnungen¦Di letschte Updates, au die vo de Nacht: Duur, neui PDFs, Warnige
⇩ FIS cards list (download)¦⇩ FIS-Kartenliste (herunterladen)¦⇩ FIS-Chartelischte (abelade)
The FIS sanctions list (xlsx) in this browser: the FIS refuses the server (HTTP 403). Then Import.¦Die Sanktionsliste der FIS (xlsx) in diesem Browser: Die FIS lehnt den Server ab (HTTP 403). Danach importieren.¦D Sanktionslischte vo de FIS (xlsx) i dem Browser: D FIS lehnt de Server ab (HTTP 403). Dänn importiere.
⇧ Import FIS cards list…¦⇧ FIS-Kartenliste importieren…¦⇧ FIS-Chartelischte importiere…
Read the downloaded FIS sanctions list (jp-…-sanctions-list-export-….xlsx) into the database¦Die heruntergeladene Sanktionsliste der FIS (jp-…-sanctions-list-export-….xlsx) in die Datenbank einlesen¦Di abegladeni Sanktionslischte vo de FIS (jp-…-sanctions-list-export-….xlsx) i d Datebank iiläse
⇩ Get server DB¦⇩ Server-DB holen¦⇩ Server-DB hole
As get-server-db.bat: copy the database of the server (sieberlab) to this PC; the old one goes to db\backups¦Wie get-server-db.bat: die Datenbank des Servers (sieberlab) auf diesen PC kopieren; die alte kommt nach db\backups¦Wie get-server-db.bat: d Datebank vom Server (sieberlab) uf de PC kopiere; di alt chunnt uf db\backups
Hills¦Schanzen¦Schanze
Hill¦Schanze¦Schanze
ToDo¦Pendenzen¦Pendänze
Jumpers and hills an update added, with fields still empty¦Springer und Schanzen aus einem Update, bei denen noch Felder leer sind¦Springer und Schanze us eme Update, wo na Fälder läär sind
Tools¦Werkzeuge¦Wärchzüüg
Hill compare¦Schanzenvergleich¦Schanzevergliich
More¦Weiteres¦Wiiters
Admin (users)¦Admin (Benutzer)
Change password¦Passwort ändern¦Passwort ändere
Login¦Anmelden¦Aamälde
Logout¦Abmelden¦Abmälde
Last update¦Letztes Update¦Letschts Update
Close¦Schliessen¦Zuemache
Enlarge¦Vergrössern¦Vergrössere
Click to close¦Klick: schliessen¦Klick: zuemache
Close (the update keeps running)¦Schliessen (das Update läuft weiter)¦Zuemache (s Update lauft wiiter)
Password¦Passwort
Current password¦Aktuelles Passwort¦Jetzigs Passwort
New password¦Neues Passwort¦Neus Passwort
at least 10 characters¦mindestens 10 Zeichen¦mindeschtens 10 Zeiche
New password again¦Neues Passwort nochmals¦Neus Passwort namal
Choose your password¦Passwort wählen¦Passwort uswähle
You are logged in with a start password. Choose your own password (at least 10 characters).¦Du bist mit einem Startpasswort angemeldet. Wähle ein eigenes Passwort (mindestens 10 Zeichen).¦Du bisch mit eme Startpasswort aagmäldet. Nimm es eigets Passwort (mindeschtens 10 Zeiche).
The new passwords differ.¦Die neuen Passwörter sind verschieden.¦Di neue Passwörter sind verschide.
Password changed (other sessions are logged out).¦Passwort geändert (andere Sitzungen sind abgemeldet).¦Passwort gänderet (anderi Sitzige sind abgmäldet).
Logged in as {}¦Angemeldet als {}¦Aagmäldet als {}
Logged out¦Abgemeldet¦Abgmäldet
Login failed.¦Anmelden fehlgeschlagen.¦Aamälde hät nöd klappet.
Server not reachable.¦Server nicht erreichbar.¦Server nöd erreichbar.
Wrong name or password.¦Name oder Passwort falsch.
Please log in.¦Bitte anmelden.¦Bitte aamälde.
Please change your start password first.¦Bitte zuerst das Startpasswort ändern.¦Bitte zerscht s Startpasswort ändere.
Only for admins.¦Nur für Admins.¦Nume für Admins.
Save¦Speichern¦Spichere
Saved¦Gespeichert¦Gspicheret
Delete¦Löschen¦Lösche
Deleted¦Gelöscht¦Glöscht
{} deleted¦{} gelöscht¦{} glöscht
Delete {}?¦{} löschen?¦{} lösche?
Cancel¦Abbrechen¦Abbräche
Remove¦Entfernen¦Wägnäh
Add¦Hinzufügen¦Dezuetue
Edit¦Bearbeiten¦Bearbeite
Edit…¦Bearbeiten…¦Bearbeite…
Shown¦Sichtbar¦Sichtbar
Copy¦Kopieren¦Kopiere
Copied¦Kopiert
Loading …¦Lädt …¦Ladt …
Loading¦Lädt¦Ladt
Loading SJELO and SJP52 …¦SJELO und SJP52 werden geladen …¦SJELO und SJP52 wärded glade …
Loading … (the first time after an update up to a minute)¦Lädt … (nach einem Update beim ersten Mal bis zu einer Minute)¦Ladt … (nach eme Update s erscht Mal bis zunere Minute)
loading the jumpers …¦Springer werden geladen …¦Springer wärded glade …
Not loaded¦Nicht geladen¦Nöd glade
Not read¦Nicht gelesen¦Nöd gläse
No jumper found¦Kein Springer gefunden¦Kein Springer gfunde
No list found¦Keine Liste gefunden¦Kei Lischte gfunde
No event found¦Kein Event gefunden¦Kein Event gfunde
Choose an event.¦Wähle einen Event.¦Wähl en Event uus.
Choose a jumper …¦Springer wählen …¦Springer uswähle …
Choose a list …¦Liste wählen …¦Lischte uswähle …
Choose another jumper.¦Wähle einen anderen Springer.¦Nimm en andere Springer.
Event could not be loaded¦Event konnte nicht geladen werden¦De Event hät nöd chöne glade wärde
Events could not be loaded¦Events konnten nicht geladen werden¦D Events händ nöd chöne glade wärde
Jumpers could not be loaded¦Springer konnten nicht geladen werden¦D Springer händ nöd chöne glade wärde
Jumper could not be loaded¦Springer konnte nicht geladen werden¦De Springer hät nöd chöne glade wärde
List could not be loaded¦Liste konnte nicht geladen werden¦D Lischte hät nöd chöne glade wärde
The list could not be loaded¦Die Liste konnte nicht geladen werden¦D Lischte hät nöd chöne glade wärde
Users could not be loaded¦Benutzer konnten nicht geladen werden¦D Benutzer händ nöd chöne glade wärde
Certificates could not be loaded¦Zertifikate konnten nicht geladen werden¦D Zertifikat händ nöd chöne glade wärde
Event not found¦Event nicht gefunden¦Event nöd gfunde
Jumper not found¦Springer nicht gefunden¦Springer nöd gfunde
PDF not found¦PDF nicht gefunden¦PDF nöd gfunde
List not found¦Liste nicht gefunden¦Lischte nöd gfunde
not found¦nicht gefunden¦nöd gfunde
Starting …¦Startet …
started by {}¦gestartet von {}¦gstartet vo {}
running since {}¦läuft seit {}¦lauft sit {}
Done¦Fertig
never¦nie¦nie
none¦keine¦keini
today¦heute¦hüt
now¦jetzt¦jetzt
new¦neu
New¦Neu
+ New¦+ Neu
Reading {}¦{} wird gelesen¦{} wird gläse
The FIS list downloads in this browser. Then ☰ › Import FIS cards list.¦Die FIS-Liste wird in diesem Browser heruntergeladen. Danach ☰ › FIS-Kartenliste importieren.¦D FIS-Lischte wird i dem Browser abeglade. Dänn ☰ › FIS-Chartelischte importiere.
Copy the database of the server to this PC? The local one goes to db\backups.¦Datenbank des Servers auf diesen PC kopieren? Die lokale kommt nach db\backups.¦D Datebank vom Server uf de PC kopiere? Di lokal chunnt uf db\backups.
Getting the server DB … (about half a minute)¦Server-DB wird geholt … (etwa eine halbe Minute)¦D Server-DB wird gholt … (öppe e halbi Minute)
FIS homologations¦FIS-Homologationen¦FIS-Homologatione
FIS homologation¦FIS-Homologation
Homologations¦Homologationen¦Homologatione
Homologated hills¦Homologierte Schanzen¦Homologierti Schanze
FIS homologations without a hill in the list¦FIS-Homologationen ohne Schanze in der Liste¦FIS-Homologatione ohni Schanze i de Lischte
Surname¦Nachname¦Nachname
First name¦Vorname¦Vorname
Name¦Name¦Name
Date of birth¦Geburtsdatum¦Geburtsdatum
Other names¦Andere Namen¦Anderi Näme
Note¦Notiz¦Notiz
Since¦Seit¦Sit
since¦seit¦sit
Still empty¦Noch leer¦Na läär
Jumper / hill¦Springer / Schanze
Dismiss¦Entfernen¦Wägnäh
Remove from the list without filling in¦Aus der Liste entfernen, ohne auszufüllen¦Us de Lischte näh, ohni uszfülle
Spellings of the PDFs¦Schreibweisen der PDFs¦Schriibwiise vo de PDFs
UTC summer¦UTC Sommer¦UTC Summer
UTC winter¦UTC Winter
Issued¦Ausgestellt¦Usgstellt
Inspection¦Inspektion
Read only: login to edit (☰ › Login).¦Nur lesen: zum Bearbeiten anmelden (☰ › Anmelden).¦Nume läse: zum Bearbeite aamälde (☰ › Aamälde).
Certificate (PDF, FIS)¦Zertifikat (PDF, FIS)
Profile of the certificate¦Profil des Zertifikats¦Profil vom Zertifikat
empty: HS × 0.95, down to 0.5 m¦leer: HS × 0.95, abgerundet auf 0.5 m¦läär: HS × 0.95, abgrundet uf 0.5 m
Headwind Pts./m/s¦Aufwind Pkt./m/s¦Ufwind Pkt./m/s
Tailwind Pts./m/s¦Rückenwind Pkt./m/s¦Ruggewind Pkt./m/s
Gate factor Pts./m¦Gate-Faktor Pkt./m
Users¦Benutzer
User¦Benutzer
New user¦Neuer Benutzer¦Neue Benutzer
Create¦Erstellen¦Erstelle
Created¦Erstellt
Role¦Rolle
Last login¦Letzte Anmeldung¦Letschti Aamäldig
New start password¦Neues Startpasswort¦Neus Startpasswort
Start password for {}¦Startpasswort für {}
shown only now · to be changed at the first login¦nur jetzt sichtbar · bei der ersten Anmeldung zu ändern¦nume jetzt sichtbar · bi de erschte Aamäldig z ändere
Failed logins in the last # hours¦Fehlgeschlagene Anmeldungen in den letzten # Stunden¦Fählgschlagni Aamäldige i de letschte # Stund
New start password for {}? The old password stops working and {} is logged out.¦Neues Startpasswort für {}? Das alte Passwort gilt nicht mehr und {} wird abgemeldet.¦Neus Startpasswort für {}? S alte Passwort gilt nüme und {} wird abgmäldet.
Remove «{}» from the ToDo list without filling in {}?¦«{}» aus den Pendenzen entfernen, ohne {} auszufüllen?¦«{}» us de Pendänze näh, ohni {} uszfülle?
// ---------- views
Overview¦Übersicht¦Übersicht
Results¦Resultate¦Resultat
Result¦Resultat
My charts¦Meine Grafiken¦Mini Grafike
★ My charts¦★ Meine Grafiken¦★ Mini Grafike
☆ My charts¦☆ Meine Grafiken¦☆ Mini Grafike
★ In My charts¦★ In meinen Grafiken¦★ I mine Grafike
Speed¦Speed
Gate¦Gate
Gates¦Gates
Wind¦Wind
Distance¦Weite¦Wiiti
distance¦Weite¦Wiiti
Dist.¦Weite¦Wiiti
Judges¦Richter
Points¦Punkte¦Pünkt
Pts¦Pkt
# pts¦# Pkt
pts¦Pkt
Field¦Feld¦Fäld
Fairness¦Fairness
Per round¦Pro Durchgang¦Pro Durchgang
Compare rounds¦Durchgänge vergleichen¦Durchgäng vergliiche
Ranking¦Rangliste¦Ranglischte
Groups¦Gruppen¦Gruppe
Jumps¦Sprünge¦Sprüng
Jump¦Sprung
Event¦Event
Events¦Events
Ranks¦Ränge¦Räng
Rank¦Rang
rank¦Rang
Cup points¦Cup-Punkte¦Cup-Pünkt
cup points¦Cup-Punkte¦Cup-Pünkt
Round gain¦Gewinn im Finale¦Gwünn im Final
Head-to-head¦Direktduell
Head to Head¦Direktduell
Head to Head Matrix¦Direktduell-Matrix
Training → comp.¦Training → Wettk.
Consistency¦Konstanz
Season¦Saison
Seasons¦Saisons
Style bonus¦Haltungsbonus¦Haltigsbonus
Wind luck¦Windglück¦Windglück
Start position¦Startposition
Start order¦Startreihenfolge¦Startreihefolg
vs 1st¦zum 1.
vs 10th¦zum 10.
vs 30th¦zum 30.
{}: not for {}¦{}: nicht für {}¦{}: nöd für {}
Add this view to My charts¦Diese Ansicht zu meinen Grafiken¦Die Aasicht zu mine Grafike
Add this view to My charts (jumpers)¦Diese Ansicht zu meinen Grafiken (Springer)¦Die Aasicht zu mine Grafike (Springer)
Remove this view from My charts¦Diese Ansicht aus meinen Grafiken entfernen¦Die Aasicht us mine Grafike näh
Remove this view from My charts (jumpers)¦Diese Ansicht aus meinen Grafiken entfernen (Springer)¦Die Aasicht us mine Grafike näh (Springer)
Add this block to My charts¦Diesen Block zu meinen Grafiken¦De Block zu mine Grafike
Add to My charts¦Zu meinen Grafiken¦Zu mine Grafike
add it to My charts¦zu meinen Grafiken hinzufügen¦zu mine Grafike dezuetue
In My charts (click: remove)¦In meinen Grafiken (Klick: entfernen)¦I mine Grafike (Klick: wägnäh)
Added to My charts¦Zu meinen Grafiken hinzugefügt¦Zu mine Grafike dezuetaa
Removed from My charts¦Aus meinen Grafiken entfernt¦Us mine Grafike gnoh
☆ in a chart: add it to My charts¦☆ in einer Grafik: zu meinen Grafiken hinzufügen¦☆ inere Grafik: zu mine Grafike dezuetue
‹ Back to My charts¦‹ Zurück zu meinen Grafiken¦‹ Zrugg zu mine Grafike
Back to the same place in My charts¦Zurück an die gleiche Stelle in meinen Grafiken¦Zrugg a di gliich Stell i mine Grafike
My charts could not be saved on the server¦Meine Grafiken konnten nicht auf dem Server gespeichert werden¦Mini Grafike händ nöd chöne uf em Server gspicheret wärde
saved for your login¦für deine Anmeldung gespeichert¦für dini Aamäldig gspicheret
saved in this browser¦in diesem Browser gespeichert¦i dem Browser gspicheret
saved for My charts¦für meine Grafiken gespeichert¦für mini Grafike gspicheret
Open the view¦Ansicht öffnen¦Aasicht uftue
Back to the report¦Zurück zum Bericht¦Zrugg zum Bricht
Order and remove the charts¦Grafiken ordnen und entfernen¦Grafike ordne und wägnäh
Open events with¦Events öffnen mit¦Events uftue mit
Open jumpers with¦Springer öffnen mit¦Springer uftue mit
the last view¦der letzten Ansicht¦de letschte Aasicht
Drag¦Ziehen¦Zieh
No charts yet. Choose a view and click ☆ in a chart (charts per round) or ☆ My charts in the bar above (whole views); they come here in that order, for every event.¦Noch keine Grafiken. Wähle eine Ansicht und klicke auf ☆ in einer Grafik (Grafiken pro Durchgang) oder auf ☆ Meine Grafiken in der Leiste oben (ganze Ansichten); sie erscheinen hier in dieser Reihenfolge, für jeden Event.¦Na kei Grafike. Wähl e Aasicht und klick uf ☆ inere Grafik (Grafike pro Durchgang) oder uf ☆ Mini Grafike i de Leischte obe (ganzi Aasichte); si chömed da i dere Reihefolg, für jede Event.
No charts yet. Choose a view and click ☆ My charts in the bar above; the views come here in that order, for every jumper.¦Noch keine Grafiken. Wähle eine Ansicht und klicke auf ☆ Meine Grafiken in der Leiste oben; die Ansichten erscheinen hier in dieser Reihenfolge, für jeden Springer.¦Na kei Grafike. Wähl e Aasicht und klick uf ☆ Mini Grafike i de Leischte obe; d Aasichte chömed da i dere Reihefolg, für jede Springer.
Add to myTeam¦Zu myTeam¦Zu myTeam
Remove from myTeam¦Aus myTeam entfernen¦Us myTeam näh
In myTeam: click to remove¦In myTeam: Klick entfernt¦Im myTeam: Klick nimmt en wäg
no jumper yet¦noch kein Springer¦na kein Springer
Add: name or FIS code¦Hinzufügen: Name oder FIS-Code¦Dezuetue: Name oder FIS-Code
myTeam could not be saved on the server¦myTeam konnte nicht auf dem Server gespeichert werden¦myTeam hät nöd chöne uf em Server gspicheret wärde
{} (not used in this view)¦{} (in dieser Ansicht nicht verwendet)¦{} (i dere Aasicht nöd bruucht)
{} (not in this event)¦{} (nicht in diesem Event)¦{} (nöd i dem Event)
{} (saved for My charts)¦{} (für meine Grafiken gespeichert)¦{} (für mini Grafike gspicheret)
{}: all on / off¦{}: alle ein / aus¦{}: alli ii / us
{} (favourite NSA)¦{} (Favoriten-NSA)¦{} (Favorite-NSA)
Show all¦Alle zeigen¦Alli zeige
Show all (# compared)¦Alle zeigen (# verglichen)¦Alli zeige (# vergliche)
Release the jumpers picked out¦Hervorgehobene Springer loslassen¦Usegläsni Springer loslah
click: show all again¦Klick: wieder alle zeigen¦Klick: wider alli zeige
click: pick out¦Klick: hervorheben¦Klick: useläse
click: compare (again: release)¦Klick: vergleichen (nochmals: loslassen)¦Klick: vergliiche (namal: loslah)
Reset zoom¦Zoom zurücksetzen¦Zoom zruggsetze
Save as PNG¦Als PNG speichern¦Als PNG spichere
another jumper¦anderer Springer¦andere Springer
another jumper (name, NSA)¦anderer Springer (Name, NSA)¦andere Springer (Name, NSA)
// ---------- words and parts used everywhere
Source¦Quelle¦Quälle
Sources¦Quellen¦Quälle
Info¦Info
Date¦Datum
Day of the round¦Tag des Durchgangs¦Tag vom Durchgang
Time¦Zeit¦Ziit
Place¦Ort
Reason¦Grund
Reasons¦Gründe¦Gründ
Card¦Karte¦Charte
Cards¦Karten¦Charte
cards¦Karten¦Charte
# cards¦# Karten¦# Charte
# of # cards¦# von # Karten¦# vo # Charte
What¦Was
Round¦Durchgang
round¦Durchgang
rounds¦Durchgänge¦Durchgäng
# rounds¦# Durchgänge¦# Durchgäng
All rounds¦Alle Durchgänge¦Alli Durchgäng
all rounds¦alle Durchgänge¦alli Durchgäng
All rounds · n #¦Alle Durchgänge · n #¦Alli Durchgäng · n #
#nd round¦#. Durchgang
#st round¦#. Durchgang
Final¦Final
Training #¦Training #
Competition #¦Wettkampf #
Comp #¦Wettk. #
Comp # # – #¦Wettk. # # – #
Comp # #¦Wettk. # #
#C Comp #¦#C Wettk. #
#C Comp # #¦#C Wettk. # #
#C Comp # # – #¦#C Wettk. # # – #
#P Trial¦#P Probe¦#P Prob
#P Trial #¦#P Probe #¦#P Prob #
#P Trial # – #¦#P Probe # – #¦#P Prob # – #
#Q Qualification¦#Q Qualifikation
#Q Qualification #¦#Q Qualifikation #
#Q Qualification # – #¦#Q Qualifikation # – #
per round¦pro Durchgang
in every round¦in jedem Durchgang¦i jedem Durchgang
# in every round¦# in jedem Durchgang¦# i jedem Durchgang
Total # Points¦Total # Punkte¦Total # Pünkt
Start #¦Start #
start list #¦Startliste #¦Startlischte #
Start list¦Startliste¦Startlischte
Start list: # jumpers, # of them in the world's top #¦Startliste: # Springer, # davon in den Top # der Welt¦Startlischte: # Springer, # devo i de Top # vo de Wält
Athletes in the start list¦Athleten auf der Startliste¦Athlete uf de Startlischte
Bib¦Bib
bib¦Bib
Nation¦Nation
Nations¦Nationen¦Natione
Year of birth¦Jahrgang
Weather¦Wetter¦Wätter
weather¦Wetter¦Wätter
Humidity¦Luftfeuchtigkeit¦Luftfüechtigkeit
Humidity in %¦Luftfeuchtigkeit in %¦Luftfüechtigkeit i %
Temperature in °C¦Temperatur in °C¦Temperatur i °C
Air temperature in °C¦Lufttemperatur in °C¦Lufttemperatur i °C
Track temperature in °C¦Spurtemperatur in °C¦Spurtemperatur i °C
Air¦Luft
Track¦Spur
clear sky¦klar¦klar
broken clouds¦aufgelockert bewölkt¦ufglockeret bewölkt
scattered clouds¦leicht bewölkt¦liecht bewölkt
overcast clouds¦bedeckt¦bedeckt
Partially Cloudy¦teilweise bewölkt¦teilwiis bewölkt
light rain¦leichter Regen¦liechte Räge
lightly rain¦leichter Regen¦liechte Räge
Raining¦Regen¦Räge
rainy¦regnerisch¦rägnerisch
Status¦Status
Falls¦Stürze¦Stürz
fall¦Sturz
a fall¦ein Sturz¦en Sturz
Did not start¦Nicht gestartet¦Nöd gstartet
Not permitted to start¦Nicht zum Start zugelassen¦Nöd zum Start zueglah
Disqualified¦Disqualifiziert
Disqualification¦Disqualifikation
Disqualifications¦Disqualifikationen¦Disqualifikatione
Disquali-¦Disquali-
fications¦fikationen¦fikatione
Not Qualified¦Nicht qualifiziert¦Nöd qualifiziert
not qualified¦nicht qualifiziert¦nöd qualifiziert
Final rank per competition (DNQ: not qualified)¦Schlussrang pro Wettkampf (DNQ: nicht qualifiziert)¦Schlussrang pro Wettkampf (DNQ: nöd qualifiziert)
qualified¦qualifiziert
# competitions¦# Wettkämpfe¦# Wettkämpf
# comp.¦# Wettk.
# jumpers¦# Springer
# jumps¦# Sprünge¦# Sprüng
# events¦# Events
# event¦# Event
# gates¦# Gates
# points¦# Punkte¦# Pünkt
# better¦# besser
# worse¦# schlechter¦# schlächter
n # jumps¦n # Sprünge¦n # Sprüng
n # jumps with headwind¦n # Sprünge mit Aufwind¦n # Sprüng mit Ufwind
n # jumps with tailwind¦n # Sprünge mit Rückenwind¦n # Sprüng mit Ruggewind
Mean¦Mittel
mean¦Mittel
mean +#¦Mittel +#
mean -#¦Mittel -#
mean −#¦Mittel −#
mean -# m¦Mittel -# m
mean +# m¦Mittel +# m
median¦Median
Range¦Bereich¦Beriich
range +# … +# m¦Bereich +# … +# m¦Beriich +# … +# m
range -# … +# m¦Bereich -# … +# m¦Beriich -# … +# m
range -# … -# m¦Bereich -# … -# m¦Beriich -# … -# m
middle half¦mittlere Hälfte¦mittleri Hälfti
Middle half¦Mittlere Hälfte¦Mittleri Hälfti
middle half +# … +# m¦mittlere Hälfte +# … +# m¦mittleri Hälfti +# … +# m
middle half -# … +# m¦mittlere Hälfte -# … +# m¦mittleri Hälfti -# … +# m
middle half -# … -# m¦mittlere Hälfte -# … -# m¦mittleri Hälfti -# … -# m
middle half of the jumps¦mittlere Hälfte der Sprünge¦mittleri Hälfti vo de Sprüng
Best¦Bester¦Beschte
best¦Bester¦Beschte
best #¦Bester #¦Beschte #
best # m¦Bester # m¦Beschte # m
Worst¦Schlechtester¦Schlächtischte
worst¦Schlechtester¦Schlächtischte
Med # m · best # m¦Med # m · Bester # m¦Med # m · Beschte # m
lowest¦tiefster¦tüüfscht
highest¦höchster¦höchscht
Average¦Durchschnitt
active¦aktiv
age¦Alter
year¦Jahr
Years¦Jahre¦Jahr
# years¦# Jahre¦# Jahr
# weeks¦# Wochen¦# Wuche
# days¦# Tage¦# Täg
# months¦# Monate¦# Mönet
# days (default)¦# Tage (Standard)¦# Täg (Standard)
# (default)¦# (Standard)
# (latest)¦# (neuste)¦# (neuschti)
default¦Standard
latest¦neuste¦neuschti
Last¦Letzter¦Letschte
last¦letzter¦letschte
Last #¦Letzte #¦Letschti #
Last # results¦Letzte # Resultate¦Letschti # Resultat
Last # months¦Letzte # Monate¦Letschti # Mönet
last # months¦letzte # Monate¦letschti # Mönet
the newest first¦das neuste zuoberst¦s neuschte zoberscht
newest first¦das neuste zuoberst¦s neuschte zoberscht
the newest on the right¦der neuste rechts¦de neuscht rächts
oldest left¦der älteste links¦de ältischt links
and name¦und Name
yes¦ja
no¦nein¦nei
or¦oder
and¦und
of¦von¦vo
all¦alle¦alli
other¦andere¦anderi
Other¦Andere¦Anderi
others¦andere¦anderi
the others¦die anderen¦di andere
others:¦andere:¦anderi:
number¦Nummer¦Nummere
type¦Art
Text¦Text
level¦Stufe
colour¦Farbe¦Farb
dot¦Punkt
dots¦Punkte¦Pünkt
box¦Box
line¦Linie
bar¦Balken¦Balke
bars¦Balken¦Balke
Bars¦Balken¦Balke
dashed¦gestrichelt¦gstrichlet
hatched¦schraffiert
grey¦grau
Grey¦Grau
blue¦blau
red¦rot
green¦grün¦grüen
yellow¦gelb¦gäl
orange¦orange
violet¦violett
+ green¦+ grün¦+ grüen
− red¦− rot
bold¦fett
Bold¦Fett
Red¦Rot
Yellow¦Gelb¦Gäl
left¦links
Left¦Links
right¦rechts¦rächts
Right¦Rechts¦Rächts
big¦gross
large¦gross
normal¦normal
flying hill¦Flugschanze
normal / large / flying hill¦Normal- / Gross- / Flugschanze
full¦voll
Full¦Voll
empty¦leer¦läär
full = best¦voll = Bester¦voll = Beschte
full = best of the round¦voll = Bester des Durchgangs¦voll = Beschte vom Durchgang
full = longest of the round¦voll = Weitester des Durchgangs¦voll = Wiitischte vom Durchgang
full at #¦voll bei #¦voll bi #
full at # m/s.¦voll bei # m/s.¦voll bi # m/s.
empty = # m¦leer = # m¦läär = # m
empty = # m behind¦leer = # m dahinter¦läär = # m dehinder
empty = # behind¦leer = # dahinter¦läär = # dehinder
empty = # m shorter¦leer = # m kürzer¦läär = # m chürzer
empty = # points behind¦leer = # Punkte dahinter¦läär = # Pünkt dehinder
behind¦dahinter¦dehinder
behind {}¦hinter {}¦hinder {}
above the line¦über der Linie¦über de Linie
at the bottom¦zuunterst¦zunderscht
at the end¦am Ende¦am Ändi
at most¦höchstens¦höchschtens
at least¦mindestens¦mindeschtens
at least #¦mindestens #¦mindeschtens #
at most #¦höchstens #¦höchschtens #
at most # per nation¦höchstens # pro Nation¦höchschtens # pro Nation
at least # per nation¦mindestens # pro Nation¦mindeschtens # pro Nation
# at most¦höchstens #¦höchschtens #
# = a win¦# = ein Sieg¦# = en Siig
# = full¦# = voll
in metres¦in Metern¦i Meter
in m¦in m¦i m
in km/h¦in km/h¦i km/h
in m/s¦in m/s¦i m/s
to scale¦massstäblich¦massstäblich
click¦Klick
Click¦Klick
click: sort¦Klick: sortieren¦Klick: sortiere
Click: sort¦Klick: sortieren¦Klick: sortiere
click a row¦Klick auf eine Zeile¦Klick uf e Ziile
Click a row to open it¦Klick auf eine Zeile öffnet sie¦Klick uf e Ziile tuet si uf
click a name: pick out¦Klick auf einen Namen: hervorheben¦Klick uf en Name: useläse
Click: compare (again: release)¦Klick: vergleichen (nochmals: loslassen)¦Klick: vergliiche (namal: loslah)
zoom: mouse wheel · double click: full screen¦Zoom: Mausrad · Doppelklick: gross¦Zoom: Muusrad · Doppelklick: gross
Mouse wheel: zoom · drag: move · double click: back¦Mausrad: Zoom · ziehen: verschieben · Doppelklick: zurück¦Muusrad: Zoom · zieh: verschiebe · Doppelklick: zrugg
double click¦Doppelklick
Double-click¦Doppelklick
Double-click: close¦Doppelklick: schliessen¦Doppelklick: zuemache
full screen¦gross
hover a row¦über eine Zeile fahren¦über e Ziile fahre
opens the PDF¦öffnet das PDF¦tuet s PDF uf
point at the number: who¦auf die Zahl zeigen: wer¦uf d Zahl zeige: wer
click a row: years › competitions › jumps¦Klick auf eine Zeile: Jahre › Wettkämpfe › Sprünge¦Klick uf e Ziile: Jahr › Wettkämpf › Sprüng
hill › years › competitions › jumps¦Schanze › Jahre › Wettkämpfe › Sprünge¦Schanze › Jahr › Wettkämpf › Sprüng
Hill / year / competition / jump¦Schanze / Jahr / Wettkampf / Sprung
Events / rank¦Events / Rang
Click a row to open it: hill › years › competitions › jumps¦Klick auf eine Zeile öffnet sie: Schanze › Jahre › Wettkämpfe › Sprünge¦Klick uf e Ziile tuet si uf: Schanze › Jahr › Wettkämpf › Sprüng
line: mean per event¦Linie: Mittel pro Event
line: median per event¦Linie: Median pro Event
Mean per event¦Mittel pro Event
Median per event¦Median pro Event
mean per event¦Mittel pro Event
median per event¦Median pro Event
per event¦pro Event
per competition¦pro Wettkampf
per season¦pro Saison
Per season¦Pro Saison
per level¦pro Stufe
per judge¦pro Richter
per gate¦pro Gate
per m¦pro m
per m/s¦pro m/s
per km/h¦pro km/h
per nation¦pro Nation
per period¦pro Periode
new season¦neue Saison¦neui Saison
all seasons¦alle Saisons¦alli Saisons
season #/#¦Saison #/#
Season #/#¦Saison #/#
event #¦Event #
{} · event #¦{} · Event #
// ---------- tooltips, tables of a round
Total¦Total
Total points¦Punkte total¦Pünkt total
Points of the round¦Punkte des Durchgangs¦Pünkt vom Durchgang
Rank of the round¦Rang des Durchgangs¦Rang vom Durchgang
this round alone¦nur dieser Durchgang¦nume dä Durchgang
Final rank¦Schlussrang
final rank per competition¦Schlussrang pro Wettkampf
Final rank per competition¦Schlussrang pro Wettkampf
Final rank of the competition¦Schlussrang des Wettkampfs¦Schlussrang vom Wettkampf
rank / ranked jumpers¦Rang / rangierte Springer¦Rang / rangierti Springer
Final rank / ranked jumpers¦Schlussrang / rangierte Springer¦Schlussrang / rangierti Springer
ranked jumpers¦rangierte Springer¦rangierti Springer
in the row of the jump it comes from¦in der Zeile des Sprungs, aus dem er stammt¦i de Ziile vom Sprung, wo er druus chunnt
Cup points of the final rank (after Total in the last competition round)¦Cup-Punkte des Schlussrangs (nach Total im letzten Wettkampfdurchgang)¦Cup-Pünkt vom Schlussrang (nach em Total im letschte Wettkampfdurchgang)
{} points of the final rank¦{}-Punkte des Schlussrangs¦{}-Pünkt vom Schlussrang
points of the final rank¦Punkte des Schlussrangs¦Pünkt vom Schlussrang
# … # for #–#¦# … # für #–#
# … # for the ranks #–#¦# … # für die Ränge #–#¦# … # für d Räng #–#
Start number (bib)¦Startnummer (Bib)¦Startnummere (Bib)
Start number¦Startnummer¦Startnummere
Name as printed in the result list¦Name wie in der Resultatliste gedruckt¦Name wie i de Resultatlischte druckt
Nation (national ski association)¦Nation (nationaler Skiverband)¦Nation (nationale Skiverband)
Speed in km/h (under 50 km/h or more than 6 km/h off the gate trend: not measured, left out)¦Speed in km/h (unter 50 km/h oder mehr als 6 km/h neben dem Gate-Trend: nicht gemessen, weggelassen)¦Speed i km/h (under 50 km/h oder meh als 6 km/h näbe em Gate-Trend: nöd gmässe, wäggla)
Distance in m¦Weite in m¦Wiiti i m
Distance [m]¦Weite [m]¦Wiiti [m]
Distance points¦Weitenpunkte¦Wiitepünkt
Distance points (from the list, or K point and meter value)¦Weitenpunkte (aus der Liste oder mit K-Punkt und Meterwert)¦Wiitepünkt (us de Lischte oder mit K-Punkt und Meterwärt)
Distance rank of the round¦Rang der Weite im Durchgang¦Rang vo de Wiiti im Durchgang
Speed rank of the same gate¦Speed-Rang mit dem gleichen Gate¦Speed-Rang mit em gliiche Gate
Wind rank of the round (as in the tooltip)¦Windrang des Durchgangs (wie im Tooltip)¦Windrang vom Durchgang (wie im Tooltip)
Judges rank of the round¦Rang der Haltungspunkte im Durchgang¦Rang vo de Haltigspünkt im Durchgang
Rank by DGW in the round¦Rang nach DGW im Durchgang
Rank (DGW)¦Rang (DGW)
Judges points¦Haltungspunkte¦Haltigspünkt
Judge points¦Haltungspunkte¦Haltigspünkt
judges points¦Haltungspunkte¦Haltigspünkt
Best judges points¦Beste Haltungspunkte¦Beschti Haltigspünkt
Judges points #¦Haltungspunkte #¦Haltigspünkt #
Judges points: the three middle marks added (the highest and the lowest do not count)¦Haltungspunkte: Summe der drei mittleren Noten (die höchste und die tiefste zählen nicht)¦Haltigspünkt: Summe vo de drü mittlere Note (di höchscht und di tüüfscht zelled nöd)
Style marks of one judge (A to E), 20 at most¦Haltungsnoten eines Richters (A bis E), höchstens 20¦Haltigsnote vomene Richter (A bis E), höchschtens 20
Judges points ÷ #¦Haltungspunkte ÷ #¦Haltigspünkt ÷ #
judges points ÷ #¦Haltungspunkte ÷ #¦Haltigspünkt ÷ #
mean mark of a judge¦mittlere Note eines Richters¦mittleri Note vomene Richter
Gate points¦Gate-Punkte¦Gate-Pünkt
gate points¦Gate-Punkte¦Gate-Pünkt
Gate points (+ lower gate than the base, − higher)¦Gate-Punkte (+ tieferes Gate als die Basis, − höheres)¦Gate-Pünkt (+ tüüfers Gate als d Basis, − höchers)
Gate factor¦Gate-Faktor
Gate jumped¦Gesprungenes Gate¦Gsprungnigs Gate
Gate jumped · «{}»: coach request, in brackets the jury gate; green: reached # % of HS (points kept), red: not¦Gesprungenes Gate · «{}»: Coach Request, in Klammern das Jury-Gate; grün: # % von HS erreicht (Punkte behalten), rot: nicht¦Gsprungnigs Gate · «{}»: Coach Request, i Chlammere s Jury-Gate; grüen: # % vo HS erreicht (Pünkt bhalte), rot: nöd
Gate (Jury)¦Gate (Jury)
Gate # (Jury)¦Gate # (Jury)
Jury gate¦Jury-Gate
jury gate¦Jury-Gate
gate¦Gate
gate sync¦Gate sync
Coach request¦Coach Request
coach request¦Coach Request
Coach requests¦Coach Requests
Coach requests successful¦Erfolgreiche Coach Requests¦Erfolgriichi Coach Requests
Wind points¦Windpunkte¦Windpünkt
wind points¦Windpunkte¦Windpünkt
Wind points (− for headwind, + for tailwind)¦Windpunkte (− für Aufwind, + für Rückenwind)¦Windpünkt (− für Ufwind, + für Ruggewind)
Wind in m/s (+ headwind, − tailwind). Bar from the middle line: green to the right = headwind, red to the left = tailwind, full at 3 m/s.¦Wind in m/s (+ Aufwind, − Rückenwind). Balken ab der Mittellinie: grün nach rechts = Aufwind, rot nach links = Rückenwind, voll bei 3 m/s.¦Wind i m/s (+ Ufwind, − Ruggewind). Balke ab de Mittellinie: grüen nach rächts = Ufwind, rot nach links = Ruggewind, voll bi 3 m/s.
Wind [m/s] (+ headwind)¦Wind [m/s] (+ Aufwind)¦Wind [m/s] (+ Ufwind)
Wind of the jumps of the round in m/s (+ headwind): lowest, mean, highest¦Wind der Sprünge des Durchgangs in m/s (+ Aufwind): tiefster, Mittel, höchster¦Wind vo de Sprüng vom Durchgang i m/s (+ Ufwind): tüüfscht, Mittel, höchscht
headwind¦Aufwind¦Ufwind
Headwind¦Aufwind¦Ufwind
tailwind¦Rückenwind¦Ruggewind
Tailwind¦Rückenwind¦Ruggewind
+ headwind¦+ Aufwind¦+ Ufwind
− tailwind¦− Rückenwind¦− Ruggewind
↑ headwind · ↓ tailwind¦↑ Aufwind · ↓ Rückenwind¦↑ Ufwind · ↓ Ruggewind
Max. headwind¦Max. Aufwind¦Max. Ufwind
Max. tailwind¦Max. Rückenwind¦Max. Ruggewind
Meter value¦Meterwert¦Meterwärt
÷ meter value¦÷ Meterwert¦÷ Meterwärt
gate / wind [m/s] of the jump¦Gate / Wind [m/s] des Sprungs¦Gate / Wind [m/s] vom Sprung
Time of the jump: not exact, interpolated between the times printed in the lists (start of the round, some jumps)¦Zeit des Sprungs: nicht genau, interpoliert zwischen den Zeiten in den Listen (Beginn des Durchgangs, einzelne Sprünge)¦Ziit vom Sprung: nöd gnau, interpoliert zwüsched de Ziite i de Lischte (Aafang vom Durchgang, einzelni Sprüng)
±Trend: the speed less the gate trend of the competition, in km/h. The trend: how much faster per gate higher (from all rounds), the level of the round: its median. + green: faster than expected from his gate, − red: slower.¦±Trend: Speed minus Gate-Trend des Wettkampfs, in km/h. Der Trend: wie viel schneller pro höheres Gate (aus allen Durchgängen), Niveau des Durchgangs: sein Median. + grün: schneller als bei seinem Gate erwartet, − rot: langsamer.¦±Trend: Speed minus Gate-Trend vom Wettkampf, i km/h. De Trend: wie vill schnäller pro höchers Gate (us allne Durchgäng), Niveau vom Durchgang: sin Median. + grüen: schnäller als bi sim Gate erwartet, − rot: langsamer.
±Med: distance less the median of the jumpers of the same gate, in m¦±Med: Weite minus Median der Springer mit dem gleichen Gate, in m¦±Med: Wiiti minus Median vo de Springer mit em gliiche Gate, i m
DGW: the distance corrected for gate and wind, in m: distance + (gate points + wind points) ÷ meter value. Bar: full = best, empty = 30 m behind.¦DGW: um Gate und Wind korrigierte Weite, in m: Weite + (Gate-Punkte + Windpunkte) ÷ Meterwert. Balken: voll = Bester, leer = 30 m dahinter.¦DGW: um Gate und Wind korrigierti Wiiti, i m: Wiiti + (Gate-Pünkt + Windpünkt) ÷ Meterwärt. Balke: voll = Beschte, läär = 30 m dehinder.
DGW graphic¦DGW-Grafik
The DGW in its parts, in metres: distance, gate, wind and judges points; one scale per table¦Die DGW in ihren Teilen, in Metern: Weite, Gate, Wind und Haltungspunkte; eine Skala pro Tabelle¦D DGW i ihrne Teil, i Meter: Wiiti, Gate, Wind und Haltigspünkt; ei Skala pro Tabälle
The FIS result list of the round (opens the PDF)¦Die Resultatliste der FIS (öffnet das PDF)¦D Resultatlischte vo de FIS (tuet s PDF uf)
The FIS result list (opens the PDF)¦Die Resultatliste der FIS (öffnet das PDF)¦D Resultatlischte vo de FIS (tuet s PDF uf)
The FIS Equipment Control Report (opens the PDF)¦Der Equipment Control Report der FIS (öffnet das PDF)¦De Equipment Control Report vo de FIS (tuet s PDF uf)
The round: number, type (T training, P trial, Q qualification, C competition) and name¦Der Durchgang: Nummer, Art (T Training, P Probe, Q Qualifikation, C Wettkampf) und Name¦De Durchgang: Nummere, Art (T Training, P Prob, Q Qualifikation, C Wettkampf) und Name
Number of the round and its type (T training, P trial, Q qualification, C competition), as in the results¦Nummer und Art des Durchgangs (T Training, P Probe, Q Qualifikation, C Wettkampf), wie in den Resultaten¦Nummere und Art vom Durchgang (T Training, P Prob, Q Qualifikation, C Wettkampf), wie i de Resultat
Rank (2nd round: also the jumpers of the 1st round only, grey, ranked after the finalists by their points; a DSQ in the 2nd round loses the 1st round too)¦Rang (2. Durchgang: auch die Springer nur aus dem 1., grau, nach den Finalisten nach Punkten rangiert; eine DSQ im 2. Durchgang verliert auch den 1.)¦Rang (2. Durchgang: au d Springer nume us em 1., grau, nach de Finalischte nach Pünkt rangiert; e DSQ im 2. Durchgang verlüürt au de 1.)
DSQ, NPS (red), DNS (blue); in the 2nd round with the round it happened in¦DSQ, NPS (rot), DNS (blau); im 2. Durchgang mit dem Durchgang, in dem es passiert ist¦DSQ, NPS (rot), DNS (blau); im 2. Durchgang mit em Durchgang, wo s passiert isch
Start and end of the round¦Beginn und Ende des Durchgangs¦Aafang und Ändi vom Durchgang
Jumps per gate in the round (the column: share of the round)¦Sprünge pro Gate im Durchgang (die Säule: Anteil am Durchgang)¦Sprüng pro Gate im Durchgang (d Süüle: Aateil am Durchgang)
Jumps in the round (without DNS and NPS)¦Sprünge im Durchgang (ohne DNS und NPS)¦Sprüng im Durchgang (ohni DNS und NPS)
empty: not measured, 0 in every round¦leer: nicht gemessen, 0 in jedem Durchgang¦läär: nöd gmässe, 0 i jedem Durchgang
Jumps counted¦Gezählte Sprünge¦Zellti Sprüng
Competitions; in the row of a competition its final rank¦Wettkämpfe; in der Zeile eines Wettkampfs der Schlussrang¦Wettkämpf; i de Ziile vomene Wettkampf de Schlussrang
Mean distance in m¦Mittlere Weite in m¦Mittleri Wiiti i m
Mean DGW in m: distance + (gate points + wind points) ÷ meter value¦Mittlere DGW in m: Weite + (Gate-Punkte + Windpunkte) ÷ Meterwert¦Mittleri DGW i m: Wiiti + (Gate-Pünkt + Windpünkt) ÷ Meterwärt
Rank in the final (or the latest) cup standing / ranked jumpers¦Rang im Schlussstand (oder im neusten Stand) des Cups / rangierte Springer¦Rang im Schlussstand (oder im neuschte Stand) vom Cup / rangierti Springer
Cup points of the jumper¦Cup-Punkte des Springers¦Cup-Pünkt vom Springer
Cup points of the leader¦Cup-Punkte des Führenden¦Cup-Pünkt vom Füehrende
Leader¦Führender¦Füehrende
Events with points¦Events mit Punkten¦Events mit Pünkt
Competitions in which he scored cup points¦Wettkämpfe, in denen er Cup-Punkte holte¦Wettkämpf, wo er Cup-Pünkt gholt hät
Individual competitions (no team events), newest first¦Einzelwettkämpfe (keine Teamwettkämpfe), das neuste zuoberst¦Einzelwettkämpf (kei Teamwettkämpf), s neuschte zoberscht
Cup points of the final rank (100 = a win); grey: only in the FIS standings¦Cup-Punkte des Schlussrangs (100 = ein Sieg); grau: nur in der FIS-Wertung¦Cup-Pünkt vom Schlussrang (100 = en Siig); grau: nume i de FIS-Wertig
DSQ, NPS or a card without a DSQ¦DSQ, NPS oder eine Karte ohne DSQ¦DSQ, NPS oder e Charte ohni DSQ
Round / codex¦Durchgang / Codex
Round and FIS codex¦Durchgang und FIS-Codex
Yellow or red card, its window and the suspension¦Gelbe oder rote Karte, ihr Fenster und die Sperre¦Gäli oder roti Charte, ires Fänschter und d Sperri
Rule broken (ICR article) and the remark of the report¦Verletzte Regel (ICR-Artikel) und Bemerkung des Reports¦Verletzti Regle (ICR-Artikel) und Bemerkig vom Report
// sources of the columns
FIS result list¦Resultatliste der FIS¦Resultatlischte vo de FIS
FIS result list {}¦Resultatliste der FIS {}¦Resultatlischte vo de FIS {}
FIS start list {}¦Startliste der FIS {}¦Startlischte vo de FIS {}
FIS result list (PDF), read by SJpdf into the database¦Resultatliste der FIS (PDF), von SJpdf in die Datenbank gelesen¦Resultatlischte vo de FIS (PDF), vo SJpdf i d Datebank iigläse
FIS result list; where the list has no rank, SIE ranks the round by the points¦Resultatliste der FIS; wo die Liste keinen Rang hat, rangiert SIE den Durchgang nach Punkten¦Resultatlischte vo de FIS; wo d Lischte kein Rang hät, rangiert SIE de Durchgang nach Pünkt
head of the FIS result list (times, weather), read by SJpdf¦Kopf der FIS-Resultatliste (Zeiten, Wetter), von SJpdf gelesen¦Chopf vo de FIS-Resultatlischte (Ziite, Wätter), vo SJpdf gläse
FIS result list, counted by SIE¦Resultatliste der FIS, von SIE gezählt¦Resultatlischte vo de FIS, vo SIE zellt
computed by SIE¦von SIE berechnet¦vo SIE grächnet
computed by SIE from the FIS result lists¦von SIE aus den Resultatlisten der FIS berechnet¦vo SIE us de Resultatlischte vo de FIS grächnet
FIS result list, ranked by SIE after the cut (DSQ in the final round from 2025/26: no rank)¦Resultatliste der FIS, nach dem Cut von SIE rangiert (DSQ im Finaldurchgang ab 2025/26: kein Rang)¦Resultatlischte vo de FIS, nach em Cut vo SIE rangiert (DSQ im Finaldurchgang ab 2025/26: kein Rang)
SIE: interpolated between the times printed in the FIS result list¦SIE: interpoliert zwischen den Zeiten in der FIS-Resultatliste¦SIE: interpoliert zwüsched de Ziite i de FIS-Resultatlischte
FIS cup standings (PDF)¦Cup-Wertungen der FIS (PDF)¦Cup-Wertige vo de FIS (PDF)
final rank from the FIS result list, points from the FIS cup points table (1st 100 … 30th 1)¦Schlussrang aus der FIS-Resultatliste, Punkte aus der Cup-Punktetabelle der FIS (1. 100 … 30. 1)¦Schlussrang us de FIS-Resultatlischte, Pünkt us de Cup-Punktetabälle vo de FIS (1. 100 … 30. 1)
FIS result list (DSQ, NPS) and FIS Equipment Control Report (PDF)¦Resultatliste (DSQ, NPS) und Equipment Control Report der FIS (PDF)¦Resultatlischte (DSQ, NPS) und Equipment Control Report vo de FIS (PDF)
FIS sanctions list (xlsx); 2025/26: SIE counts every DSQ/NPS as a card (yellow, the next one red)¦Sanktionsliste der FIS (xlsx); 2025/26: SIE zählt jede DSQ/NPS als Karte (gelb, die nächste rot)¦Sanktionslischte vo de FIS (xlsx); 2025/26: SIE zellt jedi DSQ/NPS als Charte (gäl, di nöchscht rot)
computed by SIE from the FIS result lists with the FIS rules (cup points, periods, quotas); checked against the FIS lists¦von SIE aus den FIS-Resultatlisten mit den Regeln der FIS berechnet (Cup-Punkte, Perioden, Quoten); mit den FIS-Listen verglichen¦vo SIE us de FIS-Resultatlischte mit de Regle vo de FIS grächnet (Cup-Pünkt, Periode, Quote); mit de FIS-Lischte vergliche
computed by SIE (SJELO): every competition and qualification round of the 52 weeks, pair by pair¦von SIE berechnet (SJELO): jeder Wettkampf- und Qualifikationsdurchgang der 52 Wochen, Paar für Paar¦vo SIE grächnet (SJELO): jede Wettkampf- und Qualifikationsdurchgang vo de 52 Wuche, Paar für Paar
computed by SIE (SJP52): final ranks of 52 weeks × field strength from SJELO¦von SIE berechnet (SJP52): Schlussränge von 52 Wochen × Feldstärke aus SJELO¦vo SIE grächnet (SJP52): Schlussräng vo 52 Wuche × Fäldstärchi us SJELO
FIS cup points table and SIE (SJP)¦Cup-Punktetabelle der FIS und SIE (SJP)¦Cup-Punktetabälle vo de FIS und SIE (SJP)
description by SIE¦Beschreibung von SIE¦Beschriibig vo SIE
FIS homologation certificates and SIE lists¦Homologationszertifikate der FIS und Listen von SIE¦Homologationszertifikat vo de FIS und Lischte vo SIE
documents archive of SIE (assets.fis-ski.com, web.archive.org), checked by every update¦Dokumenten-Archiv von SIE (assets.fis-ski.com, web.archive.org), von jedem Update geprüft¦Dokumänte-Archiv vo SIE (assets.fis-ski.com, web.archive.org), vo jedem Update prüeft
FIS Specifications for Competition Equipment 2026/27, table for ski length and weight¦FIS Specifications for Competition Equipment 2026/27, Tabelle für Skilänge und Gewicht¦FIS Specifications for Competition Equipment 2026/27, Tabälle für Skilängi und Gwicht
// ---------- competition: overview
Short¦Kurz¦Churz
Timeline¦Zeitachse¦Ziitachse
Aggregate¦Aggregat
Hill data¦Schanzendaten¦Schanzedate
Equipment control¦Materialkontrolle¦Materialkontrolle
Equipment¦Material
Field strength¦Feldstärke¦Fäldstärchi
# points for the win¦# Punkte für den Sieg¦# Pünkt für de Siig
# SJP points for the win¦# SJP-Punkte für den Sieg¦# SJP-Pünkt für de Siig
points for the win¦Punkte für den Sieg¦Pünkt für de Siig
Points for the win¦Punkte für den Sieg¦Pünkt für de Siig
Jumpers / Jumps¦Springer / Sprünge¦Springer / Sprüng
Competitors¦Teilnehmer
Competitors / Nations¦Teilnehmer / Nationen¦Teilnähmer / Natione
Total controls¦Kontrollen total¦Kontrolle total
Speed per gate¦Speed pro Gate
Distance per gate¦Weite pro Gate¦Wiiti pro Gate
Distance per km/h¦Weite pro km/h¦Wiiti pro km/h
Distance per m/s headwind¦Weite pro m/s Aufwind¦Wiiti pro m/s Ufwind
Distance per m/s tailwind¦Weite pro m/s Rückenwind¦Wiiti pro m/s Ruggewind
per m/s headwind¦pro m/s Aufwind¦pro m/s Ufwind
per m/s tailwind¦pro m/s Rückenwind¦pro m/s Ruggewind
Judge points per m¦Haltungspunkte pro m¦Haltigspünkt pro m
# points per m¦# Punkte pro m¦# Pünkt pro m
# points per m/s¦# Punkte pro m/s¦# Pünkt pro m/s
# pts / m¦# Pkt / m
# pts/m¦# Pkt/m
# m per km/h¦# m pro km/h
# m/s per km/h¦# m/s pro km/h
+# m per km/h¦+# m pro km/h
−# m per km/h¦−# m pro km/h
+# m per m/s¦+# m pro m/s
−# m per m/s¦−# m pro m/s
+# km/h per gate¦+# km/h pro Gate
−# km/h per gate¦−# km/h pro Gate
+# km/h per gate (competition)¦+# km/h pro Gate (Wettkampf)
+# m per year older¦+# m pro Jahr älter
−# m per year older¦−# m pro Jahr älter
+# ± # m per m/s¦+# ± # m pro m/s
−# ± # m per m/s¦−# ± # m pro m/s
gate trend # km/h per gate¦Gate-Trend # km/h pro Gate
DGW/Age¦DGW/Alter
Distance/Speed¦Weite/Speed¦Wiiti/Speed
Distance/Wind¦Weite/Wind¦Wiiti/Wind
Judges/Distance¦Richter/Weite¦Richter/Wiiti
Judges/Wind¦Richter/Wind
Slope of the judge points (sum of the # counted) over the distance, within each round, # judged jumps in # rounds; in metres ÷ # pts/m¦Steigung der Haltungspunkte (Summe der # gezählten) über die Weite, innerhalb jedes Durchgangs, # bewertete Sprünge in # Durchgängen; in Metern ÷ # Pkt/m¦Stiigig vo de Haltigspünkt (Summe vo de # zellte) über d Wiiti, innerhalb vo jedem Durchgang, # bewärteti Sprüng i # Durchgäng; i Meter ÷ # Pkt/m
Distance per gate ÷ speed per gate: the metres of the speed a gate gives¦Weite pro Gate ÷ Speed pro Gate: die Meter aus dem Speed, den ein Gate gibt¦Wiiti pro Gate ÷ Speed pro Gate: d Meter us em Speed, wo es Gate git
Median speed of each gate per round, the slope between two gates, their weighted median (all rounds)¦Median-Speed jedes Gates pro Durchgang, die Steigung zwischen zwei Gates, davon der gewichtete Median (alle Durchgänge)¦Median-Speed vo jedem Gate pro Durchgang, d Stiigig zwüsched zwei Gates, devo de gwichteti Median (alli Durchgäng)
The real gate slope of Fairness in metres (wind taken out)¦Die reale Gate-Steigung aus Fairness in Metern (ohne Wind)¦Di real Gate-Stiigig us Fairness i Meter (ohni Wind)
The real headwind slope of Fairness in metres (gate taken out)¦Die reale Aufwind-Steigung aus Fairness in Metern (ohne Gate)¦Di real Ufwind-Stiigig us Fairness i Meter (ohni Gate)
The real tailwind slope of Fairness in metres (gate taken out)¦Die reale Rückenwind-Steigung aus Fairness in Metern (ohne Gate)¦Di real Ruggewind-Stiigig us Fairness i Meter (ohni Gate)
No field strength: only individual competitions of WC, GP, COC, FC and AC with a rated field¦Keine Feldstärke: nur Einzelwettkämpfe von WC, GP, COC, FC und AC mit eingestuftem Feld¦Kei Fäldstärchi: nume Einzelwettkämpf vo WC, GP, COC, FC und AC mit iigstuftem Fäld
SJP points for the SJP52 list per rank¦SJP-Punkte für die SJP52-Rangliste pro Rang¦SJP-Pünkt für d SJP52-Ranglischte pro Rang
provisional¦provisorisch
Provisional: start list of the training¦Provisorisch: Startliste des Trainings¦Provisorisch: Startlischte vom Training
Final: start list of the qualification¦Definitiv: Startliste der Quali¦Definitiv: Startlischte vo de Quali
Final: start list of the 1st round¦Definitiv: Startliste des 1. Durchgangs¦Definitiv: Startlischte vom 1. Durchgang
best # of the world: #¦beste # der Welt: #¦beschti # vo de Wält: #
100 points for the win: the best # of the world all start¦100 Punkte für den Sieg: Die besten # der Welt starten alle¦100 Pünkt für de Siig: Di beschte # vo de Wält started alli
best # of the world #¦beste # der Welt #¦beschti # vo de Wält #
SJELO list of {}¦SJELO-Liste vom {}¦SJELO-Lischte vom {}
fair¦fair
not fair¦nicht fair¦nöd fair
real¦real
comp¦comp
# comp / real¦# comp / real
under-compensated¦unterkompensiert¦underkompensiert
over-compensated¦überkompensiert
under-compensated (real more than comp)¦unterkompensiert (real mehr als comp)¦underkompensiert (real meh als comp)
over-compensated (real less than comp)¦überkompensiert (real weniger als comp)
comp: what the points give back (points ÷ meter value)¦comp: was die Punkte zurückgeben (Punkte ÷ Meterwert)¦comp: was d Pünkt zrugggänd (Pünkt ÷ Meterwärt)
real: measured (each jump against the median DGW of the jumper)¦real: gemessen (jeder Sprung gegen die Median-DGW des Springers)¦real: gmässe (jede Sprung gäge d Median-DGW vom Springer)
Gate compensation was # pts per gate, real it was # pts.¦Die Gate-Kompensation war # Pkt pro Gate, real waren es # Pkt.¦D Gate-Kompensation isch # Pkt pro Gate gsi, real sind s # Pkt gsi.
Headwind compensation was # pts per m/s, real it was # pts.¦Die Aufwind-Kompensation war # Pkt pro m/s, real waren es # Pkt.¦D Ufwind-Kompensation isch # Pkt pro m/s gsi, real sind s # Pkt gsi.
Headwind compensation was # pts per m/s, real it was -# pts.¦Die Aufwind-Kompensation war # Pkt pro m/s, real waren es -# Pkt.¦D Ufwind-Kompensation isch # Pkt pro m/s gsi, real sind s -# Pkt gsi.
Tailwind compensation was # pts per m/s, real it was # pts.¦Die Rückenwind-Kompensation war # Pkt pro m/s, real waren es # Pkt.¦D Ruggewind-Kompensation isch # Pkt pro m/s gsi, real sind s # Pkt gsi.
Tailwind compensation was # pts per m/s, real it was -# pts.¦Die Rückenwind-Kompensation war # Pkt pro m/s, real waren es -# Pkt.¦D Ruggewind-Kompensation isch # Pkt pro m/s gsi, real sind s -# Pkt gsi.
Gate compensation was # pts per gate, real it was -# pts.¦Die Gate-Kompensation war # Pkt pro Gate, real waren es -# Pkt.¦D Gate-Kompensation isch # Pkt pro Gate gsi, real sind s -# Pkt gsi.
Jumpers after a lower gate are short changed by # pts per gate.¦Springer nach einem tieferen Gate bekommen # Pkt pro Gate zu wenig.¦Springer nach eme tüüfere Gate überchömed # Pkt pro Gate z wenig.
Jumpers after a lower gate get # pts per gate too many.¦Springer nach einem tieferen Gate bekommen # Pkt pro Gate zu viel.¦Springer nach eme tüüfere Gate überchömed # Pkt pro Gate z vill.
Jumpers with headwind keep an advantage of # pts per m/s.¦Springer mit Aufwind behalten einen Vorteil von # Pkt pro m/s.¦Springer mit Ufwind bhalted en Vorteil vo # Pkt pro m/s.
Jumpers with headwind lose # pts per m/s too many.¦Springer mit Aufwind verlieren # Pkt pro m/s zu viel.¦Springer mit Ufwind verlüüred # Pkt pro m/s z vill.
Jumpers with tailwind are short changed by # pts per m/s.¦Springer mit Rückenwind bekommen # Pkt pro m/s zu wenig.¦Springer mit Ruggewind überchömed # Pkt pro m/s z wenig.
Jumpers with tailwind get # pts per m/s too many.¦Springer mit Rückenwind bekommen # Pkt pro m/s zu viel.¦Springer mit Ruggewind überchömed # Pkt pro m/s z vill.
Within ± # pts: no clear advantage or disadvantage.¦Innerhalb ± # Pkt: kein klarer Vor- oder Nachteil.¦Innerhalb ± # Pkt: kein klare Vor- oder Nachteil.
too few jumps (jumpers with at least # jumps)¦zu wenig Sprünge (Springer mit mindestens # Sprüngen)¦z wenig Sprüng (Springer mit mindeschtens # Sprüng)
too few tailwind jumps¦zu wenig Sprünge mit Rückenwind¦z wenig Sprüng mit Ruggewind
Tailwind: too few jumps¦Rückenwind: zu wenig Sprünge¦Ruggewind: z wenig Sprüng
too few jumps¦zu wenig Sprünge¦z wenig Sprüng
no gate points¦keine Gate-Punkte¦kei Gate-Pünkt
only one gate per round¦nur ein Gate pro Durchgang¦nume eis Gate pro Durchgang
no meter value or wind factors for this hill¦kein Meterwert oder keine Windfaktoren für diese Schanze¦kein Meterwärt oder kei Windfaktore für die Schanze
no fit¦keine Anpassung möglich¦kei Aapassig möglich
# jumps of # jumpers¦# Sprünge von # Springern¦# Sprüng vo # Springer
# jumps of # jumpers with at least # jumps¦# Sprünge von # Springern mit mindestens # Sprüngen¦# Sprüng vo # Springer mit mindeschtens # Sprüng
{} with at least # jumps, # rounds. real: what it costs in metres, each jump against the median DGW of the same jumper (D+G: distance and gate metres without the wind; gate: distance and wind metres) · ± : standard error · diff + : under-compensated (orange: the points make up for less than it costs), diff − : over-compensated (violet) · dashed: compensation, blue: measured¦{} mit mindestens # Sprüngen, # Durchgänge. real: was es in Metern kostet, jeder Sprung gegen die Median-DGW des gleichen Springers (D+G: Weite und Gate-Meter ohne Wind; Gate: Weite und Wind-Meter) · ± : Standardfehler · diff + : unterkompensiert (orange: Die Punkte gleichen weniger aus, als es kostet), diff − : überkompensiert (violett) · gestrichelt: Kompensation, blau: gemessen¦{} mit mindeschtens # Sprüng, # Durchgäng. real: was es i Meter choschtet, jede Sprung gäge d Median-DGW vom gliiche Springer (D+G: Wiiti und Gate-Meter ohni Wind; Gate: Wiiti und Wind-Meter) · ± : Standardfähler · diff + : underkompensiert (orange: D Pünkt gliiched weniger us, als es choschtet), diff − : überkompensiert (violett) · gstrichlet: Kompensation, blau: gmässe
diff within ±¦diff innerhalb ±
compensation¦Kompensation
measured¦gemessen¦gmässe
not measured¦nicht gemessen¦nöd gmässe
Certificate¦Zertifikat
certificate¦Zertifikat
Certificate mat¦Zertifikat Matten¦Zertifikat Matte
Certificate {}¦Zertifikat {}
certificate ({}) {}¦Zertifikat ({}) {}
no certificate¦kein Zertifikat
Date of issue¦Ausgestellt am¦Usgstellt am
Valid till¦Gültig bis¦Gültig bis
Factors of this certificate¦Faktoren dieses Zertifikats¦Faktore vo dem Zertifikat
Table height¦Tischhöhe¦Tischhöchi
Table length¦Tischlänge¦Tischlängi
Inrun¦Anlauf¦Aalauf
inrun¦Anlauf¦Aalauf
Outrun¦Auslauf¦Uslauf
Landing hill¦Aufsprunghang¦Ufsprunghang
Clothoid r¦Klothoide r¦Klothoide r
Widths, judges¦Breiten, Richter¦Breitine, Richter
Profile of the hill (to scale)¦Profil der Schanze (massstäblich)¦Profil vo de Schanze (massstäblich)
Profile of the hill¦Profil der Schanze¦Profil vo de Schanze
Back to the whole hill¦Zurück zur ganzen Schanze¦Zrugg zur ganze Schanze
Gate top¦Gate oben¦Gate obe
Gate bottom¦Gate unten¦Gate une
summer (mat)¦Sommer (Matten)¦Summer (Matte)
factors and dates of the winter certificate¦Faktoren und Daten des Winterzertifikats¦Faktore und Date vom Winterzertifikat
from the result list (not in the certificate)¦aus der Resultatliste (nicht im Zertifikat)¦us de Resultatlischte (nöd im Zertifikat)
from Listen.xlsm (not in the certificate nor the result list)¦aus Listen.xlsm (weder im Zertifikat noch in der Resultatliste)¦us Listen.xlsm (weder im Zertifikat na i de Resultatlischte)
No hill values of the result PDFs (sheet Daten): nothing compared¦Keine Schanzenwerte aus den Resultat-PDFs (Blatt Daten): nichts verglichen¦Kei Schanzewärt us de Resultat-PDFs (Blatt Daten): nüt vergliche
{} (cut)¦{} (Cut)
Top # (cut)¦Top # (Cut)
Top # (qualified)¦Top # (qualifiziert)
cut¦Cut
beyond HS¦über HS
beyond HS # m¦über HS # m
landed P to K¦P bis K gelandet¦P bis K glandet
landed to K¦bis K gelandet¦bis K glandet
short of P¦vor P
over # m¦über # m
within # m¦innerhalb # m
suit #¦Anzug #¦Aazug #
valid #–#¦gültig #–#
suspended # comp.¦gesperrt # Wettk.¦gsperrt # Wettk.
skis #¦Ski #
binding #¦Bindung #¦Bindig #
boots #¦Schuhe #¦Schueh #
helmet, goggles, gloves #¦Helm, Brille, Handschuhe #¦Helm, Brülle, Händsche #
other #¦andere #¦anderi #
not given #¦nicht angegeben #¦nöd aagää #
Quota cuts¦Quotenkürzungen¦Quotechürzige
Quota cuts (red cards)¦Quotenkürzungen (rote Karten)¦Quotechürzige (roti Charte)
quota −#¦Quote −#
{} −# quota¦{} Quote −#
Jumpers with a card¦Springer mit Karte¦Springer mit Charte
Suspended¦Gesperrt¦Gsperrt
suspended¦gesperrt¦gsperrt
Suspended competitions¦Gesperrte Wettkämpfe¦Gsperrti Wettkämpf
suspended competitions¦gesperrte Wettkämpfe¦gsperrti Wettkämpf
none in the result lists¦keine in den Resultatlisten¦keini i de Resultatlischte
no card¦keine Karte¦kei Charte
No sanctions recorded.¦Keine Sanktionen eingetragen.¦Kei Sanktione iitreit.
Sanction remarks¦Bemerkungen zu den Sanktionen¦Bemerkige zu de Sanktione
General remarks:¦Allgemeine Bemerkungen:¦Allgemeini Bemerkige:
No Equipment Control Report (EQCR) in the PDF archive · from the result lists:¦Kein Equipment Control Report (EQCR) im PDF-Archiv · aus den Resultatlisten:¦Kein Equipment Control Report (EQCR) im PDF-Archiv · us de Resultatlischte:
DSQ/NPS with a yellow / red card (FIS list; 2025/26: every DSQ/NPS)¦DSQ/NPS mit gelber / roter Karte (FIS-Liste; 2025/26: jede DSQ/NPS)¦DSQ/NPS mit gäler / roter Charte (FIS-Lischte; 2025/26: jedi DSQ/NPS)
Yellow Card¦Gelbe Karte¦Gäli Charte
Yellow card¦Gelbe Karte¦Gäli Charte
yellow card¦gelbe Karte¦gäli Charte
Red Card¦Rote Karte¦Roti Charte
Red card¦Rote Karte¦Roti Charte
red card¦rote Karte¦roti Charte
red card {}¦rote Karte {}¦roti Charte {}
→ red card {}¦→ rote Karte {}¦→ roti Charte {}
yellow window¦gelbes Fenster¦gäls Fänschter
red window¦rotes Fenster¦rots Fänschter
the next card is red¦die nächste Karte ist rot¦di nöchscht Charte isch rot
yellow card in a red window¦gelbe Karte in einem roten Fenster¦gäli Charte imene rote Fänschter
Yellow window ends {}¦Gelbes Fenster endet {}¦Gäls Fänschter hört uf {}
Red window ends {}¦Rotes Fenster endet {}¦Rots Fänschter hört uf {}
Yellow window from {} to {}¦Gelbes Fenster vom {} bis {}¦Gäls Fänschter vom {} bis {}
Red window from {} to {}¦Rotes Fenster vom {} bis {}¦Rots Fänschter vom {} bis {}
Yellow window to {}¦Gelbes Fenster bis {}¦Gäls Fänschter bis {}
Red window to {}¦Rotes Fenster bis {}¦Rots Fänschter bis {}
red window until {}¦rotes Fenster bis {}¦rots Fänschter bis {}
provisional: red card after the second yellow one, confirmation by the FIS sanctions list outstanding¦provisorisch: rote Karte nach der zweiten gelben, Bestätigung durch die Sanktionsliste der FIS ausstehend¦provisorisch: roti Charte nach de zweite gäle, Bestätigung dur d Sanktionslischte vo de FIS isch no uusstehend
provisional red card¦provisorische rote Karte¦provisorischi roti Charte
Mean distance to the best of the round, from the points of the round (Rpts) ÷ meter value¦Durchschnittlicher Rückstand auf den Besten des Durchgangs, aus den Punkten des Durchgangs (Rpts) ÷ Meterwert¦Durchschnittliche Rückstand uf de Bescht vom Durchgang, us de Pünkt vom Durchgang (Rpts) ÷ Meterwärt
Wind and gate are in it, in the competition also the judges points; all rounds of the event¦Wind und Gate sind eingerechnet, im Wettkampf auch die Sprungrichterpunkte; alle Durchgänge des Events¦Wind und Gate sind iigrächnet, im Wettkampf au d Sprungrichterpünkt; ali Durchgäng vom Event
became the red card of {}¦wurde zur roten Karte vom {}¦isch zur rote Charte vom {} worde
no open card¦keine offene Karte¦kei offeni Charte
the next yellow card is a red card¦die nächste gelbe Karte ist eine rote¦di nöchscht gäli Charte isch e roti
// ---------- competition: charts
Gate × Start order¦Gate × Startreihenfolge¦Gate × Startreihefolg
Gate × Distance¦Gate × Weite¦Gate × Wiiti
Start order × Speed¦Startreihenfolge × Speed¦Startreihefolg × Speed
Speed × Distance¦Speed × Weite¦Speed × Wiiti
Wind × Distance¦Wind × Weite¦Wind × Wiiti
Speed ± gate trend [km/h]¦Speed ± Gate-Trend [km/h]
Speed ± gate trend # km/h¦Speed ± Gate-Trend # km/h
Speed ± gate trend +# km/h¦Speed ± Gate-Trend +# km/h
Speed ± gate trend −# km/h¦Speed ± Gate-Trend −# km/h
speed ± gate trend¦Speed ± Gate-Trend
Distance + gate¦Weite + Gate¦Wiiti + Gate
Distance + Gate [m]¦Weite + Gate [m]¦Wiiti + Gate [m]
distance +¦Weite +¦Wiiti +
Distance ± wind¦Weite ± Wind¦Wiiti ± Wind
Distance ± wind [m]¦Weite ± Wind [m]¦Wiiti ± Wind [m]
Distance + wind points¦Weite + Windpunkte¦Wiiti + Windpünkt
Distance + wind points (# = K at # m/s)¦Weite + Windpunkte (# = K bei # m/s)¦Wiiti + Windpünkt (# = K bi # m/s)
Distance + wind metres − median DGW [m]¦Weite + Wind-Meter − Median-DGW [m]¦Wiiti + Wind-Meter − Median-DGW [m]
With gate points¦Mit Gate-Punkten¦Mit Gate-Pünkt
With gate points (gate points ÷ meter value), line in the gate colour¦Mit Gate-Punkten (Gate-Punkte ÷ Meterwert), Linie in der Gate-Farbe¦Mit Gate-Pünkt (Gate-Pünkt ÷ Meterwärt), Linie i de Gate-Farb
Coach request < HS # %¦Coach Request < HS # %
Coach request ≥ HS # %¦Coach Request ≥ HS # %
True Air Speed¦True Air Speed
Per round only: across the rounds the gate would mix into the trend.¦Nur pro Durchgang: Über alle Durchgänge würde sich das Gate in den Trend mischen.¦Nume pro Durchgang: Über alli Durchgäng würd sich s Gate i de Trend mische.
Per round only: across the rounds the wind would mix into the gates.¦Nur pro Durchgang: Über alle Durchgänge würde sich der Wind in die Gates mischen.¦Nume pro Durchgang: Über alli Durchgäng würd sich de Wind i d Gates mische.
Per round only: each round has its own start order.¦Nur pro Durchgang: Jeder Durchgang hat eine eigene Startreihenfolge.¦Nume pro Durchgang: Jede Durchgang hät e eigeni Startreihefolg.
Per round only¦Nur pro Durchgang¦Nume pro Durchgang
No distances in the rounds shown¦Keine Weiten in den gezeigten Durchgängen¦Kei Wiitene i de zeigte Durchgäng
No DGW in the rounds shown¦Keine DGW in den gezeigten Durchgängen¦Kei DGW i de zeigte Durchgäng
No round points in the rounds shown¦Keine Durchgangspunkte in den gezeigten Durchgängen¦Kei Durchgangspünkt i de zeigte Durchgäng
Distance: rounds compared¦Weite: Durchgänge verglichen¦Wiiti: Durchgäng vergliche
Distance: jumper over the rounds¦Weite: Springer über die Durchgänge¦Wiiti: Springer über d Durchgäng
Distance: ranking per round¦Weite: Rangliste pro Durchgang¦Wiiti: Ranglischte pro Durchgang
DGW: rounds compared¦DGW: Durchgänge verglichen¦DGW: Durchgäng vergliche
DGW: jumper over the rounds¦DGW: Springer über die Durchgänge¦DGW: Springer über d Durchgäng
DGW: ranking per round¦DGW: Rangliste pro Durchgang¦DGW: Ranglischte pro Durchgang
Judges: jumper over the rounds¦Richter: Springer über die Durchgänge¦Richter: Springer über d Durchgäng
Judges: rounds compared¦Richter: Durchgänge verglichen¦Richter: Durchgäng vergliche
Speed: jumper over the rounds¦Speed: Springer über die Durchgänge¦Speed: Springer über d Durchgäng
Round points: rounds compared¦Durchgangspunkte: Durchgänge verglichen¦Durchgangspünkt: Durchgäng vergliche
Round points¦Durchgangspunkte¦Durchgangspünkt
Roundpoints¦Durchgangspunkte¦Durchgangspünkt
DGW of all rounds¦DGW aller Durchgänge¦DGW vo allne Durchgäng
DGW of the ranks¦DGW der Ränge¦DGW vo de Räng
DGW value¦DGW-Wert¦DGW-Wärt
distance corrected for gate and wind¦um Gate und Wind korrigierte Weite¦um Gate und Wind korrigierti Wiiti
DGW distribution¦DGW-Verteilung¦DGW-Verteilig
distribution¦Verteilung¦Verteilig
the closer together, the denser¦je näher beieinander, desto dichter¦je nöcher binenand, desto dichter
gap to the one ahead¦Abstand zum Vordermann¦Abstand zum Vordermaa
Gap¦Abstand
Gap to the one ahead¦Abstand zum Vordermann¦Abstand zum Vordermaa
Gap to the one ahead [m]¦Abstand zum Vordermann [m]¦Abstand zum Vordermaa [m]
places for a few metres¦Plätze für ein paar Meter¦Plätz für es paar Meter
Places for a few metres¦Plätze für ein paar Meter¦Plätz für es paar Meter
metres to the limit¦Meter bis zur Grenze¦Meter bis zur Gränze
Metres to the limit¦Meter bis zur Grenze¦Meter bis zur Gränze
Places¦Plätze¦Plätz
+# m: no place won¦+# m: kein Platz gewonnen¦+# m: kein Platz gwunne
−# m: no place lost¦−# m: kein Platz verloren¦−# m: kein Platz verlore
Jumpers per metre¦Springer pro Meter
Jumpers close to the best¦Springer nahe beim Besten¦Springer nöch bim Beschte
# jumpers #–# m behind the best¦# Springer #–# m hinter dem Besten¦# Springer #–# m hinder em Beschte
# m behind the best¦# m hinter dem Besten¦# m hinder em Beschte
Behind the best¦Rückstand auf den Besten¦Ruckstand uf de Bescht
Behind the best [m]¦Rückstand auf den Besten [m]¦Ruckstand uf de Bescht [m]
Behind the best (DGW) [m]¦Rückstand auf den Besten (DGW) [m]¦Ruckstand uf de Bescht (DGW) [m]
Behind the best by rank¦Rückstand auf den Besten nach Rang¦Ruckstand uf de Bescht nach Rang
Field per round¦Feld pro Durchgang¦Fäld pro Durchgang
Field: how close together the jumpers were¦Feld: wie nahe die Springer beieinander waren¦Fäld: wie nöch d Springer binenand gsi sind
No gate and wind in the list (no compensation): DGW behind = distance behind¦Kein Gate und Wind in der Liste (keine Kompensation): DGW-Rückstand = Weiten-Rückstand¦Kei Gate und Wind i de Lischte (kei Kompensation): DGW-Ruckstand = Wiite-Ruckstand
jumps of the ranks¦Sprünge der Ränge¦Sprüng vo de Räng
bands¦Bänder
bands: {} · balls joined: favourite NSA (dashed: round left out) · white: the others · click lines, balls (white too) or names to compare them (again: release)¦Bänder: {} · verbundene Kugeln: Favoriten-NSA (gestrichelt: Durchgang ausgelassen) · weiss: die anderen · Klick auf Linien, Kugeln (auch weisse) oder Namen: vergleichen (nochmals: loslassen)¦Bänder: {} · verbundeni Chugle: Favorite-NSA (gstrichlet: Durchgang usglah) · wiiss: di andere · Klick uf Linie, Chugle (au wiissi) oder Näme: vergliiche (namal: loslah)
Jumpers · sorted¦Springer · sortiert
sorted by the median {} of the rounds shown¦sortiert nach dem Median: {} der gezeigten Durchgänge¦sortiert nach em Median: {} vo de zeigte Durchgäng
filled = competition round, ring = training, trial, qualification¦gefüllt = Wettkampfdurchgang, Ring = Training, Probe, Qualifikation¦gfüllt = Wettkampfdurchgang, Ring = Training, Prob, Qualifikation
filled = competition round¦gefüllt = Wettkampfdurchgang¦gfüllt = Wettkampfdurchgang
ring = training¦Ring = Training
grey = lowest to highest¦grau = tiefster bis höchster¦grau = tüüfschte bis höchschte
tick = median¦Strich = Median
a column per jumper, the best right¦eine Säule pro Springer, der Beste rechts¦e Süüle pro Springer, de Bescht rächts
a column per jumper¦eine Säule pro Springer¦e Süüle pro Springer
the best right¦der Beste rechts¦de Bescht rächts
colour = zone¦Farbe = Zone¦Farb = Zone
dot colour: gate¦Farbe des Punkts: Gate¦Farb vom Punkt: Gate
colour: round¦Farbe: Durchgang¦Farb: Durchgang
each dot a jump¦jeder Punkt ein Sprung¦jede Punkt en Sprung
each dot a jump · in a round: up = more headwind, down = more tailwind (per round, no scale)¦jeder Punkt ein Sprung · im Durchgang: oben = mehr Aufwind, unten = mehr Rückenwind (pro Durchgang, ohne Skala)¦jede Punkt en Sprung · im Durchgang: obe = meh Ufwind, une = meh Ruggewind (pro Durchgang, ohni Skala)
left: median, share of jumps at least K and at least HS¦links: Median, Anteil der Sprünge ab K und ab HS¦links: Median, Aateil vo de Sprüng ab K und ab HS
parts of the jump [m] (points ÷ meter value) · hatched: negative, left of 0, taken from the distance · red line: sum without the judges · gate sync: gate compensation of the DGW (gate #), drawn less the gate when both are on¦Teile des Sprungs [m] (Punkte ÷ Meterwert) · schraffiert: negativ, links von 0, von der Weite abgezogen · rote Linie: Summe ohne Richter · Gate sync: Gate-Kompensation der DGW (Gate #), ohne das Gate gezeichnet, wenn beide eingeschaltet sind¦Teil vom Sprung [m] (Pünkt ÷ Meterwärt) · schraffiert: negativ, links vo 0, vo de Wiiti abzoge · roti Linie: Summe ohni Richter · Gate sync: Gate-Kompensation vo de DGW (Gate #), ohni s Gate zeichnet, wänn beidi iigschalte sind
red line: sum without the judges · double-click or Esc: close¦rote Linie: Summe ohne Richter · Doppelklick oder Esc: schliessen¦roti Linie: Summe ohni Richter · Doppelklick oder Esc: zuemache
jumps of the open rows¦Sprünge der offenen Zeilen¦Sprüng vo de offene Ziile
Check: DGW over wind¦Kontrolle: DGW über Wind
Check: DGW over wind (fair: flat)¦Kontrolle: DGW über Wind (fair: flach)
Check¦Kontrolle
DGW over wind¦DGW über Wind
fair: flat¦fair: flach
flat: fair¦flach: fair
flat¦flach
not flat¦nicht flach¦nöd flach
each jump against the median DGW of the same jumper (at least # jumps)¦jeder Sprung gegen die Median-DGW des gleichen Springers (mindestens # Sprünge)¦jede Sprung gäge d Median-DGW vom gliiche Springer (mindeschtens # Sprüng)
all rounds shown¦alle gezeigten Durchgänge¦alli zeigte Durchgäng
The DGW (distance with the gate and wind metres of the points) against the wind: when the points give back what the wind costs, the line is flat. Rising: headwind still helps (under-compensated), falling: over-compensated.¦Die DGW (Weite mit den Gate- und Wind-Metern der Punkte) gegen den Wind: Geben die Punkte zurück, was der Wind kostet, ist die Linie flach. Steigend: Aufwind hilft immer noch (unterkompensiert), fallend: überkompensiert.¦D DGW (Wiiti mit de Gate- und Wind-Meter vo de Pünkt) gäge de Wind: Gänd d Pünkt zrugg, was de Wind choschtet, isch d Linie flach. Stiigend: Ufwind hilft immer na (underkompensiert), falland: überkompensiert.
DGW Δ to the #st [m]¦DGW Δ zum #. [m]
DGW Δ to the #th [m]¦DGW Δ zum #. [m]
DGW Δ to the #st¦DGW Δ zum #.
DGW Δ to the #th¦DGW Δ zum #.
Δ to the #st¦Δ zum #.
Δ to the #th¦Δ zum #.
Δ to the #st [m]¦Δ zum #. [m]
Δ to the #th [m]¦Δ zum #. [m]
// ---------- jumper
Personal¦Persönlich¦Persönlich
Career¦Karriere
Career (age)¦Karriere (Alter)
Born¦Geboren¦Gebore
Club¦Verein¦Verein
FIS code¦FIS-Code
FIS status¦FIS-Status
Ski brand¦Skimarke
Ski brands¦Skimarken¦Skimarke
ski brand¦Skimarke
Names in the result lists¦Namen in den Resultatlisten¦Näme i de Resultatlischte
Nations (from the first jump)¦Nationen (ab dem ersten Sprung)¦Natione (ab em erschte Sprung)
First jump in the database¦Erster Sprung in der Datenbank¦Erschte Sprung i de Datebank
Jumps in the database¦Sprünge in der Datenbank¦Sprüng i de Datebank
First World Cup start¦Erster Weltcup-Start¦Erschte Wältcup-Start
First World Cup points¦Erste Weltcup-Punkte¦Erschti Wältcup-Pünkt
First World Cup podium¦Erstes Weltcup-Podest¦Erschts Wältcup-Podescht
First World Cup win¦Erster Weltcup-Sieg¦Erschte Wältcup-Siig
Starts¦Starts
Wins¦Siege¦Siig
Podium¦Podest¦Podescht
Podiums¦Podeste¦Podescht
Records¦Rekorde¦Rekord
Bests¦Bestwerte¦Beschtwärt
Personal best NH¦Persönliche Bestweite NH¦Persönlichi Beschtwiiti NH
Personal best LH¦Persönliche Bestweite LH¦Persönlichi Beschtwiiti LH
Personal best FH¦Persönliche Bestweite FH¦Persönlichi Beschtwiiti FH
Longest training jump¦Weitester Trainingssprung¦Wiitischte Trainingssprung
Top speed¦Höchster Speed¦Höchschte Speed
Teammates¦Teamkollegen¦Teamkollege
Teammates (year ± #, active)¦Teamkollegen (Jahrgang ± #, aktiv)¦Teamkollege (Jahrgang ± #, aktiv)
year ± #¦Jahrgang ± #
Hills (mean rank, ≥ # results)¦Schanzen (Ø Rang, ≥ # Res.)¦Schanze (Ø Rang, ≥ # Res.)
mean rank¦mittlerer Rang¦mittlere Rang
≥ # results¦≥ # Resultate¦≥ # Resultat
best rank¦bester Rang¦beschte Rang
best SJELO rank¦bester SJELO-Rang¦beschte SJELO-Rang
best jump¦bester Sprung¦beschte Sprung
{}: #. of # with a SJELO. The points are the SJELO that belongs to this place, the rank is its rank in the SJELO list¦{}: #. von # mit einem SJELO. Die Punkte sind das SJELO, das zu diesem Platz gehört, der Rang ist dessen Rang in der SJELO-Liste¦{}: #. vo # mit eme SJELO. D Pünkt sind s SJELO, wo zu dem Platz ghört, de Rang isch däm sin Rang i de SJELO-Lischte
max points¦höchste Punkte¦höchschti Pünkt
the best rank in the weekly lists since # (the first list with it)¦der beste Rang in den Wochenlisten seit # (die erste Liste damit)¦de bescht Rang i de Wuchelischte sit # (di erscht Lischte demit)
the most points in the weekly lists since # (rank)¦die meisten Punkte in den Wochenlisten seit # (Rang)¦di meischte Pünkt i de Wuchelischte sit # (Rang)
rank · points in the list of {}¦Rang · Punkte in der Liste vom {}¦Rang · Pünkt i de Lischte vom {}
not ranked¦nicht rangiert¦nöd rangiert
no rank¦kein Rang
SJELO and SJP52 rank (weekly)¦SJELO- und SJP52-Rang (wöchentlich)¦SJELO- und SJP52-Rang (wüchentlich)
SJELO and SJP52 points (weekly)¦SJELO- und SJP52-Punkte (wöchentlich)¦SJELO- und SJP52-Pünkt (wüchentlich)
WRL, CRL and cup standings¦WRL, CRL und Cup-Wertungen¦WRL, CRL und Cup-Wertige
SJELO rank, trend over # weeks¦SJELO-Rang, Trend über # Wochen¦SJELO-Rang, Trend über # Wuche
SJP52 rank, trend over 7 weeks¦SJP52-Rang, Trend über 7 Wochen¦SJP52-Rang, Trend über 7 Wuche
standing after {}¦Stand nach {}
was {}¦war {}¦isch {} gsi
Drag or widen: the time of the three charts¦Ziehen oder breiter machen: Zeitraum der drei Grafiken¦Zieh oder breiter mache: Ziitruum vo de drü Grafike
the time of the three charts¦Zeitraum der drei Grafiken¦Ziitruum vo de drü Grafike
Draw the lines slowly¦Linien langsam zeichnen¦Linie langsam zeichne
Form: {}¦Form: {}
No DSQ or NPS in the result lists.¦Keine DSQ oder NPS in den Resultatlisten.¦Kei DSQ oder NPS i de Resultatlischte.
disqualifications (DSQ, NPS) of the result lists with the sanction of the Equipment Control Report and the card (FIS sanctions list from 2026/27; 2025/26: every DSQ/NPS a yellow card, the next one a red card, to the end of period VII) · hover a row: suspended competitions, remark, rule¦Disqualifikationen (DSQ, NPS) der Resultatlisten mit der Sanktion aus dem Equipment Control Report und der Karte (Sanktionsliste der FIS ab 2026/27; 2025/26: jede DSQ/NPS eine gelbe Karte, die nächste eine rote, bis Ende Periode VII) · über eine Zeile fahren: gesperrte Wettkämpfe, Bemerkung, Regel¦Disqualifikatione (DSQ, NPS) vo de Resultatlischte mit de Sanktion us em Equipment Control Report und de Charte (Sanktionslischte vo de FIS ab 2026/27; 2025/26: jedi DSQ/NPS e gäli Charte, di nöchscht e roti, bis Ändi Periode VII) · über e Ziile fahre: gsperrti Wettkämpf, Bemerkig, Regle
ICR article¦ICR-Artikel
Standard jury decision¦Standard-Entscheid der Jury¦Standard-Entscheid vo de Jury
{} · # · FIS # · # jumps · # events · ranks: rank/of · bars: full = best of the round¦{} · # · FIS # · # Sprünge · # Events · Ränge: Rang/von · Balken: voll = Bester des Durchgangs¦{} · # · FIS # · # Sprüng · # Events · Räng: Rang/vo · Balke: voll = Beschte vom Durchgang
Rank/of¦Rang/von¦Rang/vo
rank/of¦Rang/von¦Rang/vo
Speed ±Trend: difference to the gate trend of the competition¦Speed ±Trend: Differenz zum Gate-Trend des Wettkampfs¦Speed ±Trend: Differänz zum Gate-Trend vom Wettkampf
Dist. ±Med: to the median of the same gate¦Dist. ±Med: zum Median des gleichen Gates¦Dist. ±Med: zum Median vom gliiche Gate
bars: full = best of the round, empty = # m (Dist., DGW), # (Rpts), # points (Total) behind¦Balken: voll = Bester des Durchgangs, leer = # m (Dist., DGW), # (Rpts), # Punkte (Total) dahinter¦Balke: voll = Beschte vom Durchgang, läär = # m (Dist., DGW), # (Rpts), # Pünkt (Total) dehinder
colour: level (AC, FC, COC, WC, WM)¦Farbe: Stufe (AC, FC, COC, WC, WM)¦Farb: Stufe (AC, FC, COC, WC, WM)
his points added up over the events of each cup and season (from the cup standings PDFs, also events without a result list here) · dot: an event with points · at the end: rank in the cup¦seine Punkte, summiert über die Events jedes Cups und jeder Saison (aus den PDFs der Cup-Wertungen, auch Events ohne Resultatliste hier) · Punkt: Event mit Punkten · am Ende: Rang im Cup¦sini Pünkt, zämezellt über d Events vo jedem Cup und jedere Saison (us de PDFs vo de Cup-Wertige, au Events ohni Resultatlischte da) · Punkt: Event mit Pünkt · am Ändi: Rang im Cup
an event with points¦ein Event mit Punkten¦en Event mit Pünkt
per competition with two rounds: rank after the 1st round less the final rank (+: places won in the 2nd round)¦pro Wettkampf mit zwei Durchgängen: Rang nach dem 1. Durchgang minus Schlussrang (+: im 2. Durchgang gewonnene Plätze)¦pro Wettkampf mit zwei Durchgäng: Rang nach em 1. Durchgang minus Schlussrang (+: im 2. Durchgang gwunneni Plätz)
Places won in the 2nd round¦Im 2. Durchgang gewonnene Plätze¦Im 2. Durchgang gwunneni Plätz
the rounds both jumped (round types and levels shown): his points less the other's, in metres (÷ meter value)¦die Durchgänge, die beide gesprungen sind (gezeigte Arten und Stufen): seine Punkte minus die des anderen, in Metern (÷ Meterwert)¦d Durchgäng, wo beidi gsprunge sind (zeigti Arte und Stufe): sini Pünkt minus die vom andere, i Meter (÷ Meterwärt)
Δ points vs {}¦Δ Punkte gegen {}¦Δ Pünkt gäge {}
No round both jumped¦Kein gemeinsamer Durchgang¦Kein gmeinsame Durchgang
No competition with two rounds¦Kein Wettkampf mit zwei Durchgängen¦Kein Wettkampf mit zwei Durchgäng
No event with training (or trial) and competition¦Kein Event mit Training (oder Probe) und Wettkampf¦Kein Event mit Training (oder Prob) und Wettkampf
per competition: mean of his jumps (round types shown) · x: number of the competition, the newest on the right¦pro Wettkampf: Mittel seiner Sprünge (gezeigte Durchgangsarten) · x: Nummer des Wettkampfs, der neuste rechts¦pro Wettkampf: Mittel vo sine Sprüng (zeigti Durchgangsarte) · x: Nummere vom Wettkampf, de neuscht rächts
number of the competition¦Nummer des Wettkampfs¦Nummere vom Wettkampf
Judges: Jpts ÷ #¦Richter: Jpts ÷ #
median of the summer¦Median des Sommers¦Median vom Summer
median of the winter¦Median des Winters¦Median vom Winter
median of the summer (per level, in its colour)¦Median des Sommers (pro Stufe, in ihrer Farbe)¦Median vom Summer (pro Stufe, i irer Farb)
end of the summer season¦Ende der Sommersaison¦Ändi vo de Summersaison
Median {} winter #/#¦Median {} Winter #/#
Median {} winter #/#: #¦Median {} Winter #/#: #
Median {} winter #/#: -#¦Median {} Winter #/#: -#
Median {} summer #¦Median {} Sommer #¦Median {} Summer #
Speed vs the fastest [km/h]¦Speed zum Schnellsten [km/h]¦Speed zum Schnällschte [km/h]
Speed vs the #th fastest [km/h]¦Speed zum #.-Schnellsten [km/h]¦Speed zum #.-Schnällschte [km/h]
speed ± gate trend of the competition [km/h]¦Speed ± Gate-Trend des Wettkampfs [km/h]¦Speed ± Gate-Trend vom Wettkampf [km/h]
Per weekend¦Pro Wochenende¦Pro Wuchenänd
Weekend¦Wochenende¦Wuchenänd
Speed per weekend¦Speed pro Wochenende¦Speed pro Wuchenänd
Speed ± gate trend per round¦Speed ± Gate-Trend pro Durchgang¦Speed ± Gate-Trend pro Durchgang
speed ± gate trend of the competition [km/h] per round¦Speed ± Gate-Trend des Wettkampfs [km/h] pro Durchgang¦Speed ± Gate-Trend vom Wettkampf [km/h] pro Durchgang
the same scale in every row (▲▼: beyond it)¦in jeder Zeile der gleiche Massstab (▲▼: darüber hinaus)¦i jedere Ziile dr gliich Massstab (▲▼: drüber use)
dashed line: another day¦gestrichelte Linie: anderer Tag¦gstrichleti Linie: andere Tag
No jumps with a measured speed.¦Keine Sprünge mit gemessener Speed.¦Kei Sprüng mit gmässener Speed.
Place, cup, days and the mean of his rounds; the newest first¦Ort, Cup, Tage und das Mittel seiner Durchgänge; das neuste zuoberst¦Ort, Cup, Täg und s Mittel vo sine Durchgäng; s neuschte zoberscht
His speed less the gate trend of the competition, one column per round; +: faster than the trend¦Seine Speed minus Gate-Trend des Wettkampfs, eine Säule pro Durchgang; +: schneller als der Trend¦Sini Speed minus Gate-Trend vom Wettkampf, e Süüle pro Durchgang; +: schnäller als dr Trend
speed behind the fastest of the round¦Speed-Rückstand auf den Schnellsten des Durchgangs¦Speed-Ruckstand uf de Schnällscht vom Durchgang
speed behind the #th fastest of the round¦Speed-Rückstand auf den #.-Schnellsten des Durchgangs¦Speed-Ruckstand uf de #.-Schnällscht vom Durchgang
all corrected with the gate trend [km/h]¦alle mit dem Gate-Trend korrigiert [km/h]¦alli mit em Gate-Trend korrigiert [km/h]
red ▲▼: beyond ±# (mostly a wrong measurement), at the edge, counts as ±# in the line¦rotes ▲▼: über ±# hinaus (meist ein Messfehler), am Rand, zählt in der Linie als ±#¦rots ▲▼: über ±# use (meischt en Mässfähler), am Rand, zellt i dr Linie als ±#
red ▼: below −# (mostly a wrong measurement), at the bottom, counts as −# in the line¦rotes ▼: unter −# (meist ein Messfehler), am unteren Rand, zählt in der Linie als −#¦rots ▼: under −# (meischt en Mässfähler), am undere Rand, zellt i dr Linie als −#
vertical lines: ski brand¦senkrechte Linien: Skimarke¦sänkrächti Linie: Skimarke
Wind luck [m]¦Windglück [m]
estimate [m]: (his wind − median wind of the round) × metres per m/s of the event (each jumper compared with himself over the rounds) + (his wind points − median) ÷ meter value · +: the wind helped more than the compensation took¦Schätzung [m]: (sein Wind − Medianwind des Durchgangs) × Meter pro m/s des Anlasses (jeder Springer über die Durchgänge mit sich selbst verglichen) + (seine Windpunkte − Median) ÷ Meterwert · +: Der Wind half mehr, als die Kompensation nahm¦Schätzig [m]: (sin Wind − Medianwind vom Durchgang) × Meter pro m/s vom Aalass (jede Springer über d Durchgäng mit sich sälber vergliche) + (sini Windpünkt − Median) ÷ Meterwärt · +: De Wind hät meh ghulfe, als d Kompensation gnoh hät
x: his place in the start list of the round (0 % first, 100 % last) · y: his wind less the median wind of the round [m/s] (+: more headwind) · line: mean per 10 %¦x: sein Platz auf der Startliste des Durchgangs (0 % Erster, 100 % Letzter) · y: sein Wind minus Medianwind des Durchgangs [m/s] (+: mehr Aufwind) · Linie: Mittel pro 10 %¦x: sin Platz uf de Startlischte vom Durchgang (0 % Erschte, 100 % Letschte) · y: sin Wind minus Medianwind vom Durchgang [m/s] (+: meh Ufwind) · Linie: Mittel pro 10 %
Start position [%]¦Startposition [%]
Wind vs median [m/s]¦Wind zum Median [m/s]
Mean per 10 % of the start list¦Mittel pro 10 % der Startliste¦Mittel pro 10 % vo de Startlischte
# % first¦# % Erster¦# % Erschte
# % last¦# % Letzter¦# % Letschte
Distance − K [m]¦Weite − K [m]¦Wiiti − K [m]
Distance vs the #st [m]¦Weite zum #. [m]¦Wiiti zum #. [m]
Distance vs the #th [m]¦Weite zum #. [m]¦Wiiti zum #. [m]
distance less the K point of the hill [m]¦Weite minus K-Punkt der Schanze [m]¦Wiiti minus K-Punkt vo de Schanze [m]
distance less the #st longest of the round [m]¦Weite minus die weiteste (#.) des Durchgangs [m]¦Wiiti minus di wiitischt (#.) vom Durchgang [m]
distance less the #th longest of the round [m]¦Weite minus die #.-weiteste des Durchgangs [m]¦Wiiti minus di #.-wiitischt vom Durchgang [m]
DGW of the round less the #st of the round [m]¦DGW des Durchgangs minus der #. des Durchgangs [m]¦DGW vom Durchgang minus de #. vom Durchgang [m]
DGW of the round less the #th of the round [m]¦DGW des Durchgangs minus der #. des Durchgangs [m]¦DGW vom Durchgang minus de #. vom Durchgang [m]
no gate in the list: the distance¦kein Gate in der Liste: die Weite¦kei Gate i de Lischte: d Wiiti
no gate in the list, DGW = distance¦kein Gate in der Liste, DGW = Weite¦kei Gate i de Lischte, DGW = Wiiti
grey italic / *¦grau kursiv / *
Difference to the #st of the round: DGW [m]¦Differenz zum #. des Durchgangs: DGW [m]¦Differänz zum #. vom Durchgang: DGW [m]
Difference to the #th of the round: DGW [m]¦Differenz zum #. des Durchgangs: DGW [m]¦Differänz zum #. vom Durchgang: DGW [m]
Difference to the #st of the round: points¦Differenz zum #. des Durchgangs: Punkte¦Differänz zum #. vom Durchgang: Pünkt
Difference to the #th of the round: points¦Differenz zum #. des Durchgangs: Punkte¦Differänz zum #. vom Durchgang: Pünkt
Δ = difference to the #st of the round: points, DGW [m]¦Δ = Differenz zum #. des Durchgangs: Punkte, DGW [m]¦Δ = Differänz zum #. vom Durchgang: Pünkt, DGW [m]
Δ = difference to the #th of the round: points, DGW [m]¦Δ = Differenz zum #. des Durchgangs: Punkte, DGW [m]¦Δ = Differänz zum #. vom Durchgang: Pünkt, DGW [m]
Δ = points of the round less the #st of the round ÷ meter value [m]¦Δ = Punkte des Durchgangs minus der #. des Durchgangs ÷ Meterwert [m]¦Δ = Pünkt vom Durchgang minus de #. vom Durchgang ÷ Meterwärt [m]
Δ = points of the round less the #th of the round ÷ meter value [m]¦Δ = Punkte des Durchgangs minus der #. des Durchgangs ÷ Meterwert [m]¦Δ = Pünkt vom Durchgang minus de #. vom Durchgang ÷ Meterwärt [m]
bars: red = behind, green = ahead¦Balken: rot = dahinter, grün = davor¦Balke: rot = dehinder, grüen = devor
Bars: # at the grey line, red = behind the reference (full: # points, # m), green = ahead of it¦Balken: # bei der grauen Linie, rot = hinter der Referenz (voll: # Punkte, # m), grün = davor¦Balke: # bi de graue Linie, rot = hinder de Referänz (voll: # Pünkt, # m), grüen = devor
Double-click: the DGW chart of this event¦Doppelklick: DGW-Grafik dieses Events¦Doppelklick: DGW-Grafik vo dem Event
Double-click: the DGW of the jumps of all open competitions (else of this row) big¦Doppelklick: DGW der Sprünge aller offenen Wettkämpfe (sonst dieser Zeile) gross¦Doppelklick: DGW vo de Sprüng vo allne offene Wettkämpf (süscht vo dere Ziile) gross
per event: mean DGW Δ to the #th of the round in training and trial (x) and in the competition (y) [m] · above the line: better in the competition¦pro Event: mittleres DGW Δ zum #. des Durchgangs in Training und Probe (x) und im Wettkampf (y) [m] · über der Linie: im Wettkampf besser¦pro Event: mittlers DGW Δ zum #. vom Durchgang im Training und i de Prob (x) und im Wettkampf (y) [m] · über de Linie: im Wettkampf besser
# better in the competition¦# im Wettkampf besser
Training and trial: DGW Δ to the #th [m]¦Training und Probe: DGW Δ zum #. [m]¦Training und Prob: DGW Δ zum #. [m]
Competition: DGW Δ to the #th [m]¦Wettkampf: DGW Δ zum #. [m]
Training and trial¦Training und Probe¦Training und Prob
the same in training and competition¦gleich in Training und Wettkampf¦gliich im Training und Wettkampf
σ (standard deviation) of the DGW Δ to the #th [m] over his last # competition jumps (the smaller, the steadier) · grey bars: σ of the season¦σ (Standardabweichung) des DGW Δ zum #. [m] über seine letzten # Wettkampfsprünge (je kleiner, desto konstanter) · graue Balken: σ der Saison¦σ (Standardabwiichig) vom DGW Δ zum #. [m] über sini letschte # Wettkampfsprüng (je chliiner, desto konstanter) · graui Balke: σ vo de Saison
σ of the last # [m]¦σ der letzten # [m]¦σ vo de letschte # [m]
σ of the last #¦σ der letzten #¦σ vo de letschte #
σ of the season¦σ der Saison¦σ vo de Saison
per season the spread of his DGW Δ to the #th and to the #th of the round [m] (box: middle half, line: median, whiskers: smallest and largest) · round types and levels shown¦pro Saison die Streuung seines DGW Δ zum #. und zum #. des Durchgangs [m] (Box: mittlere Hälfte, Linie: Median, Antennen: kleinster und grösster) · gezeigte Durchgangsarten und Stufen¦pro Saison d Streuig vo sim DGW Δ zum #. und zum #. vom Durchgang [m] (Box: mittleri Hälfti, Linie: Median, Antänne: chliinschte und gröschte) · zeigti Durchgangsarte und Stufe
Style bonus (per judge)¦Haltungsbonus (pro Richter)¦Haltigsbonus (pro Richter)
Jpts ÷ # vs trend¦Jpts ÷ # zum Trend
judges points less the trend of the round at his distance, ÷ # = per judge (trend: least squares of the judges points over the distance, at least # judged jumps; +: the judges gave him more than his distance gives) · line: mean per event · red ▼: below −# (a fall), at the bottom¦Haltungspunkte minus Trend des Durchgangs bei seiner Weite, ÷ # = pro Richter (Trend: kleinste Quadrate der Haltungspunkte über die Weite, mindestens # bewertete Sprünge; +: Die Richter gaben ihm mehr, als seine Weite ergibt) · Linie: Mittel pro Event · rotes ▼: unter −# (Sturz), zuunterst¦Haltigspünkt minus Trend vom Durchgang bi sinere Wiiti, ÷ # = pro Richter (Trend: chliinschti Quadrat vo de Haltigspünkt über d Wiiti, mindeschtens # bewärteti Sprüng; +: D Richter händ im meh ggä, als sini Wiiti ergit) · Linie: Mittel pro Event · rots ▼: under −# (Sturz), zunderscht
Cup points per competition¦Cup-Punkte pro Wettkampf¦Cup-Pünkt pro Wettkampf
# competitions with points¦# Wettkämpfe mit Punkten¦# Wettkämpf mit Pünkt
blue row: totals of the season (May–April)¦blaue Zeile: Total der Saison (Mai–April)¦blaui Ziile: Total vo de Saison (Mai–April)
bars: points, full at #¦Balken: Punkte, voll bei #¦Balke: Pünkt, voll bi #
grey and italic: only in the cup standings (no result list here, so no PDF and no rank)¦grau und kursiv: nur in der Cup-Wertung (keine Resultatliste hier, darum kein PDF und kein Rang)¦grau und kursiv: nume i de Cup-Wertig (kei Resultatlischte da, drum kes PDF und kein Rang)
no team competitions (their points count for the nations)¦keine Teamwettkämpfe (deren Punkte zählen für die Nationen)¦kei Teamwettkämpf (dene iri Pünkt zelled für d Natione)
From the cup standings only: no result list here¦Nur aus der Cup-Wertung: keine Resultatliste hier¦Nume us de Cup-Wertig: kei Resultatlischte da
from the cup standings PDFs¦aus den PDFs der Cup-Wertungen¦us de PDFs vo de Cup-Wertige
Season (May to April) with at least one jump; green: no DSQ and no NPS¦Saison (Mai bis April) mit mindestens einem Sprung; grün: keine DSQ und keine NPS¦Saison (Mai bis April) mit mindeschtens eim Sprung; grüen: kei DSQ und kei NPS
Disqualifications of the season, all rounds¦Disqualifikationen der Saison, alle Durchgänge¦Disqualifikatione vo de Saison, alli Durchgäng
Not permitted to start: of the season, all rounds¦Nicht zum Start zugelassen: in der Saison, alle Durchgänge¦Nöd zum Start zueglaa: i de Saison, alli Durchgäng
Yellow cards of the season (cards exist from #/#)¦Gelbe Karten der Saison (Karten gibt es ab #/#)¦Gäli Charte vo de Saison (Charte gits ab #/#)
Red cards of the season (cards exist from #/#)¦Rote Karten der Saison (Karten gibt es ab #/#)¦Roti Charte vo de Saison (Charte gits ab #/#)
No wind luck: no event with wind, wind points and enough jumps¦Kein Windglück: kein Anlass mit Wind, Windpunkten und genug Sprüngen¦Kes Windglück: kein Aalass mit Wind, Windpünkt und gnueg Sprüng
(or the server still runs the old version)¦(oder der Server läuft noch mit der alten Version)¦(oder de Server lauft na mit de alte Version)
// ---------- lists
{} · Men¦{} · Männer¦{} · Manne
{} · Women¦{} · Frauen¦{} · Fraue
M {}¦M {}
W {}¦W {}
World Cup Quota¦Weltcup-Quote¦Wältcup-Quote
World Cup Quota 35 (joint events)¦Weltcup-Quote 35 (gemeinsame Events)¦Wältcup-Quote 35 (gmeinsami Events)
World Cup Quota #¦Weltcup-Quote #¦Wältcup-Quote #
World Cup U#¦Weltcup U#¦Wältcup U#
World Cup U# #/#¦Weltcup U# #/#¦Wältcup U# #/#
World Cup #/#¦Weltcup #/#¦Wältcup #/#
World Ranking List WRL¦Weltrangliste WRL¦Wältranglischte WRL
World Ranking List¦Weltrangliste¦Wältranglischte
1st round¦1. Durchgang¦1. Durchgang
2nd round¦2. Durchgang¦2. Durchgang
canceled¦canceled¦canceled
Points behind the leader¦Punkte hinter dem Führenden¦Pünkt hinder em Füerende
Sum of all competition rounds¦Summe aller Wettkampf-Durchgänge¦Summe vo allne Wettkampf-Durchgäng
Competition: # points, rank #¦Wettkampf: # Punkte, Rang #¦Wettkampf: # Pünkt, Rang #
Without a rank in the competition: no points¦Ohne Rang im Wettkampf: keine Punkte¦Ohni Rang im Wettkampf: kei Pünkt
The points of all competition rounds are added up; the qualification does not count¦Die Punkte aller Wettkampf-Durchgänge werden zusammengezählt; die Qualifikation zählt nicht¦D Pünkt vo allne Wettkampf-Durchgäng wärded zämezellt; d Qualifikation zellt nöd
A disqualification in the 2nd round from 2025/26: the points of the 1st round are lost too (grey)¦Disqualifikation im 2. Durchgang ab 2025/26: auch die Punkte des 1. Durchgangs fallen weg (grau)¦Disqualifikation im 2. Durchgang ab 2025/26: au d Pünkt vom 1. Durchgang falled wäg (grau)
FIS standings:¦Gesamtwertung der FIS:¦Gsamtwertig vo de FIS:
Point at a cell: distance, rank of the round and result of the competition¦Auf eine Zelle zeigen: Weite, Rang im Durchgang und Resultat des Wettkampfs¦Uf e Zälle zeige: Wiiti, Rang im Durchgang und Resultat vom Wettkampf
Click a round: sort by it; rounds still to come: grey¦Klick auf einen Durchgang: danach sortieren; noch kommende Durchgänge: grau¦Klick uf en Durchgang: dernaa sortiere; Durchgäng, wo na chömed: grau
Grand Prix GP¦Grand Prix GP
Grand Prix #¦Grand Prix #
COC Quota WC¦COC-Quote WC
ICOC Quota WC¦ICOC-Quote WC
FIS Cup Quota¦FIS-Cup-Quote
COC Summer¦COC Sommer¦COC Summer
ICOC Summer¦ICOC Sommer¦ICOC Summer
COC Winter¦COC Winter
ICOC Winter¦ICOC Winter
COC Quota COC (CRL)¦COC-Quote COC (CRL)
ICOC Ranking List ICRL¦ICOC-Rangliste ICRL¦ICOC-Ranglischte ICRL
Continental Cup summer #¦Continental Cup Sommer #¦Continental Cup Summer #
Inter-Continental Cup summer #¦Inter-Continental Cup Sommer #¦Inter-Continental Cup Summer #
FESA Alpencup¦FESA-Alpencup¦FESA-Alpecup
Cards List¦Kartenliste¦Chartelischte
Cards Suspended / open YC¦Karten: gesperrt / offene YC¦Charte: gsperrt / offeni YC
Suspended / open YC¦gesperrt / offene YC¦gsperrt / offeni YC
Cards Timeline¦Karten-Zeitachse¦Charte-Ziitachse
Cards Rules¦Karten-Regeln¦Charte-Regle
SJELO Levels¦SJELO-Stufen¦SJELO-Stufe
SJELO + SJP52 Calculation¦SJELO + SJP52 Berechnung¦SJELO + SJP52 Berächnig
Documents archive¦Dokumenten-Archiv¦Dokumänte-Archiv
FIS links¦FIS-Links
Ski length¦Skilänge¦Skilängi
World Cup Quota · World Ranking List top #¦Weltcup-Quote · Weltrangliste Top #¦Wältcup-Quote · Wältranglischte Top #
Quota before the season #/#: one place per athlete in the top # of the WRL, at most # per nation; nobody moves up¦Quote vor der Saison #/#: ein Platz pro Athlet in den Top # der WRL, höchstens # pro Nation; niemand rückt nach¦Quote vor de Saison #/#: en Platz pro Athlet i de Top # vo de WRL, höchschtens # pro Nation; niemert ruckt nache
Plus the top # of the COC period, one per nation¦Dazu die Top # der COC-Periode, einer pro Nation¦Dezue d Top # vo de COC-Periode, eine pro Nation
World Cup Quota · allocation list top #¦Weltcup-Quote · Allocation List Top #¦Wältcup-Quote · Allocation List Top #
allocation list top #¦Allocation List Top #
Rules¦Regeln¦Regle
Period #/# I¦Periode #/# I
Period #/# II¦Periode #/# II
Period #/# III¦Periode #/# III
Period #/# IV¦Periode #/# IV
Period #/# V¦Periode #/# V
Period #/# VI¦Periode #/# VI
Period #/# VII¦Periode #/# VII
period {}¦Periode {}
periods¦Perioden¦Periode
Periods¦Perioden¦Periode
Periods {}¦Perioden {}¦Periode {}
after {}¦nach {}
# of # competitions held¦# von # Wettkämpfen ausgetragen¦# vo # Wettkämpf duregfüehrt
complete, # of # competitions held¦vollständig, # von # Wettkämpfen ausgetragen¦komplett, # vo # Wettkämpf duregfüehrt
after # of # competitions¦nach # von # Wettkämpfen¦nach # vo # Wettkämpf
# provisional¦davon # provisorisch¦devo # provisorisch
of these # provisional¦davon # provisorisch¦devo # provisorisch
prov.¦prov.¦prov.
Provisional: from the ranks of the result list, until the cup standing of the FIS is there¦Provisorisch: aus den Rängen der Rangliste, bis der Cup-Stand der FIS da ist¦Provisorisch: us de Räng vo de Ranglischte, bis de Cup-Stand vo de FIS da isch
complete¦vollständig¦komplett
Calendar¦Kalender¦Kaländer
Today¦Heute¦Hüt
Smaller¦Kleiner¦Chliiner
Larger¦Grösser¦Grösser
Children¦Kinder¦Chind
only training / qualification¦nur Training / Qualifikation¦nume Training / Qualifikation
No competitions in this season¦Keine Wettkämpfe in dieser Saison¦Kei Wettkämpf i dere Saison
Periods of the World Cup and Grand Prix¦Perioden von Weltcup und Grand Prix¦Periode vo Wältcup und Grand Prix
Grand Prix, World Cup, World Championships, Olympic Games, Ski Flying World Championships¦Grand Prix, Weltcup, Weltmeisterschaften, Olympische Spiele, Skiflug-WM¦Grand Prix, Wältcup, Wältmeischterschafte, Olympischi Spiel, Skiflug-WM
Periods of the COC / ICOC and the FIS Cup¦Perioden von COC / ICOC und FIS-Cup¦Periode vo COC / ICOC und FIS-Cup
Continental Cup / Inter-Continental Cup, Junior World Championships¦Continental Cup / Inter-Continental Cup, Junioren-WM¦Continental Cup / Inter-Continental Cup, Juniore-WM
FIS Cup, European Youth Olympic Festival¦FIS-Cup, Europäisches Olympisches Jugendfestival (EYOF)¦FIS-Cup, Europäischs Olympischs Jugendfestival (EYOF)
Alpen Cup, children, juniors¦Alpencup, Kinder, Junioren¦Alpecup, Chind, Juniore
Program of the FIS (last update {}), local times¦Programm der FIS (Stand {}), Ortszeit¦Programm vo de FIS (Stand {}), Ortsziit
Program of the FIS, local times¦Programm der FIS, Ortszeit¦Programm vo de FIS, Ortsziit
Jumped: start of the rounds from the result lists, local times¦Gesprungen: Start der Durchgänge aus den Resultatlisten, Ortszeit¦Gsprunge: Start vo de Durchgäng us de Resultatlischte, Ortsziit
Without times: only in the FIS calendar¦Ohne Zeiten: nur im FIS-Kalender¦Ohni Ziite: nume im FIS-Kaländer
Without times: not yet in the program of the FIS¦Ohne Zeiten: noch nicht im Programm der FIS¦Ohni Ziite: na nöd im Programm vo de FIS
Program of the FIS not yet available¦Programm der FIS noch nicht verfügbar¦Programm vo de FIS na nöd verfüegbar
Open the competition¦Wettkampf öffnen¦Wettkampf uftue
Event on the FIS website¦Anlass auf der FIS-Website¦Aalass uf de FIS-Website
Click: links¦Klick: Links¦Klick: Links
Period {}¦Periode {}¦Periode {}
Period {}: {} – {}¦Periode {}: {} – {}¦Periode {}: {} – {}
Starting places of a nation in #/#, by its places in the allocation list (World Cup rules art. #)¦Startplätze einer Nation #/#, nach ihren Plätzen in der Allocation List (Weltcup-Reglement Art. #)¦Startplätz vonere Nation #/#, nach irne Plätz i de Allocation List (Wältcup-Reglemänt Art. #)
Places in the list¦Plätze in der Liste¦Plätz i de Lischte
Single events¦Einzelne Anlässe¦Einzelni Aaläss
Single events (top #)¦Einzelne Anlässe (Top #)¦Einzelni Aaläss (Top #)
Joint events men and women¦Gemeinsame Anlässe Männer und Frauen¦Gmeinsami Aaläss Manne und Fraue
Joint events men and women (top #)¦Gemeinsame Anlässe Männer und Frauen (Top #)¦Gmeinsami Aaläss Manne und Fraue (Top #)
Four Hills Tournament¦Vierschanzentournee¦Vierschanzetournee
Each time plus the places from the {} and the JWSC; at most # per nation¦Jeweils dazu die Plätze aus {} und JWSC; höchstens # pro Nation¦Jewiils dezue d Plätz us {} und JWSC; höchschtens # pro Nation
# places in the list: only nations with at least one point (individual or team) in this or the last season¦# Plätze in der Liste: nur Nationen mit mindestens einem Punkt (Einzel oder Team) in dieser oder der letzten Saison¦# Plätz i de Lischte: nume Natione mit mindeschtens eim Punkt (Einzel oder Team) i dere oder de letschte Saison
Joint events: Wisla, Titisee-Neustadt, Engelberg, Sapporo, Willingen, Oslo; all others and the Grand Prix as single events¦Gemeinsame Anlässe: Wisla, Titisee-Neustadt, Engelberg, Sapporo, Willingen, Oslo; alle anderen und der Grand Prix wie einzelne Anlässe¦Gmeinsami Aaläss: Wisla, Titisee-Neustadt, Engelberg, Sapporo, Willingen, Oslo; alli andere und de Grand Prix wie einzelni Aaläss
Four Hills Tournament: only the best # of the allocation list, at most # per nation, no additional places¦Vierschanzentournee: nur die besten # der Allocation List, höchstens # pro Nation, keine zusätzlichen Plätze¦Vierschanzetournee: nume di beschte # vo de Allocation List, höchschtens # pro Nation, kei zuesätzlichi Plätz
Four Hills Tournament: Oberstdorf, Garmisch-Partenkirchen, Innsbruck, Bischofshofen¦Vierschanzentournee: Oberstdorf, Garmisch-Partenkirchen, Innsbruck, Bischofshofen¦Vierschanzetournee: Oberstdorf, Garmisch-Partenkirchen, Innsbruck, Bischofshofen
# competitions · click: sort · +: show the competitions¦# Wettkämpfe · Klick: sortieren · +: Wettkämpfe zeigen¦# Wettkämpf · Klick: sortiere · +: Wettkämpf zeige
+: show the competitions¦+: Wettkämpfe zeigen¦+: Wettkämpf zeige
−: hide the competitions¦−: Wettkämpfe ausblenden¦−: Wettkämpf usblände
# already replaced (do not count)¦# schon ersetzt (zählen nicht)¦# scho ersetzt (zelled nöd)
still to come¦kommt noch¦chunnt na
Sum¦Summe
Sum of the season¦Summe der Saison¦Summe vo de Saison
Sum of the # periods¦Summe der # Perioden¦Summe vo de # Periode
Sum of period {}¦Summe der Periode {}¦Summe vo de Periode {}
Sum of the competitions of # weeks¦Summe der Wettkämpfe von # Wochen¦Summe vo de Wettkämpf vo # Wuche
Rank in the list¦Rang in der Liste¦Rang i de Lischte
Rank in the World Ranking List¦Rang in der Weltrangliste¦Rang i de Wältranglischte
Rank in the period (equal points: more victories, then better ranks)¦Rang in der Periode (gleiche Punkte: mehr Siege, dann bessere Ränge)¦Rang i de Periode (gliichi Pünkt: meh Siig, dänn besseri Räng)
Rank by the sum (equal sums: equal rank)¦Rang nach der Summe (gleiche Summe: gleicher Rang)¦Rang nach de Summe (gliichi Summe: gliiche Rang)
Rank in SJELO¦Rang im SJELO
Rank within the nation¦Rang in der Nation¦Rang i de Nation
rank within the nation¦Rang in der Nation¦Rang i de Nation
Nation (number: rank in the nation)¦Nation (Zahl: Rang in der Nation)¦Nation (Zahl: Rang i de Nation)
Jumper and nation (number: rank in the nation)¦Springer und Nation (Zahl: Rang in der Nation)¦Springer und Nation (Zahl: Rang i de Nation)
Day of the last counted round¦Tag des letzten gezählten Durchgangs¦Tag vom letschte zellte Durchgang
Place in the quota list¦Platz in der Quotenliste¦Platz i de Quotelischte
Place in the allocation list¦Platz in der Allocation List¦Platz i de Allocation List
Place in the allocation list (grey «{}»: beyond the # of his nation)¦Platz in der Allocation List (grau «{}»: über die # seiner Nation hinaus)¦Platz i de Allocation List (grau «{}»: über di # vo sinere Nation use)
Places in the allocation list (top #, at most # per nation)¦Plätze in der Allocation List (Top #, höchstens # pro Nation)¦Plätz i de Allocation List (Top #, höchschtens # pro Nation)
Points of the list¦Punkte der Liste¦Pünkt vo de Lischte
Diff¦Diff
Difference¦Differenz¦Differänz
Quota¦Quote
quota¦Quote
Quotas¦Quoten¦Quote
allocation list¦Allocation List
Athletes in the top # of the CRL, at most #¦Athleten in den Top # der CRL, höchstens #¦Athlete i de Top # vo de CRL, höchschtens #
Athletes in the top # of the CRL¦Athleten in den Top # der CRL¦Athlete i de Top # vo de CRL
Starting quota of the next period: at least #, at most #¦Startquote der nächsten Periode: mindestens #, höchstens #¦Startquote vo de nöchschte Periode: mindeschtens #, höchschtens #
World Cup quota of the next period, at most #¦Weltcup-Quote der nächsten Periode, höchstens #¦Wältcup-Quote vo de nöchschte Periode, höchschtens #
+1: the first # of the individual JWSC, at most one place per nation¦+1: die ersten # des JWM-Einzels, höchstens ein Platz pro Nation¦+1: di erschte # vom JWM-Einzel, höchschtens ein Platz pro Nation
the first #, +# for the nation, at most one place per nation¦die ersten #, +# für die Nation, höchstens ein Platz pro Nation¦di erschte #, +# für d Nation, höchschtens ein Platz pro Nation
individual # {}; green: the first #, +# for the nation, at most one place per nation¦Einzel # {}; grün: die ersten #, +# für die Nation, höchstens ein Platz pro Nation¦Einzel # {}; grüen: di erschte #, +# für d Nation, höchschtens ein Platz pro Nation
valid until # (the week before the next JWSC, # {})¦gültig bis # (Woche vor der nächsten JWM, # {})¦gültig bis # (Wuche vor de nöchschte JWM, # {})
valid until # (the week before the next JWSC, #)¦gültig bis # (Woche vor der nächsten JWM, #)¦gültig bis # (Wuche vor de nöchschte JWM, #)
# per nation, no quota by a ranking list yet (it exists since the season #/#)¦# pro Nation, noch keine Quote nach Rangliste (es gibt sie seit der Saison #/#)¦# pro Nation, no kei Quote nach Ranglischte (es git si sit de Saison #/#)
no places: they exist since the season #/#¦keine Plätze: Es gibt sie seit der Saison #/#¦kei Plätz: Es git si sit de Saison #/#
no places: they come from the next JWSC¦keine Plätze: Sie kommen aus der nächsten JWM¦kei Plätz: Si chömed us de nöchschte JWM
no places: they come from the next JWSC, # {}¦keine Plätze: Sie kommen aus der nächsten JWM, # {}¦kei Plätz: Si chömed us de nöchschte JWM, # {}
no places: they come from the next JWSC, #¦keine Plätze: Sie kommen aus der nächsten JWM, #¦kei Plätz: Si chömed us de nöchschte JWM, #
+1: the best of the first 3 nations of the {} period¦+1: der Beste der ersten 3 Nationen der {}-Periode¦+1: de Bescht vo de erschte 3 Natione vo de {}-Periode
The # places: ahead of the best of the first nation without a place; the best of the other nations: behind the last place; grey: behind the best of his nation¦Die # Plätze: Vorsprung auf den Besten der ersten Nation ohne Platz; der Beste der übrigen Nationen: Rückstand auf den letzten Platz; grau: Rückstand auf den Besten seiner Nation¦Di # Plätz: Vorsprung uf de Bescht vo de erschte Nation ohni Platz; de Bescht vo de andere Natione: Ruckstand uf de letscht Platz; grau: Ruckstand uf de Bescht vo sinere Nation
WC quota per period¦WC-Quote pro Periode
COC quota per period¦COC-Quote pro Periode
WC quota period {}¦WC-Quote Periode {}
COC quota period {}¦COC-Quote Periode {}
COC quota +# period {}¦COC-Quote +# Periode {}
the best of each nation¦der Beste jeder Nation¦de Bescht vo jedere Nation
valid in the period: allocation list (WRL) + COC + JWSC after the period before¦gültig in der Periode: Allocation List (WRL) + COC + JWSC nach der Periode davor¦gültig i de Periode: Allocation List (WRL) + COC + JWSC nach de Periode devor
valid in the period, from the lists after the period before: places in the CRL top # (at most #, at least # per nation) + # for the first # nations of the FIS Cup period; at most # per nation (COC rules art. #)¦gültig in der Periode, aus den Listen nach der Periode davor: Plätze in den Top # der CRL (höchstens #, mindestens # pro Nation) + # für die ersten # Nationen der FIS-Cup-Periode; höchstens # pro Nation (COC-Reglement Art. #)¦gültig i de Periode, us de Lischte nach de Periode devor: Plätz i de Top # vo de CRL (höchschtens #, mindeschtens # pro Nation) + # für di erschte # Natione vo de FIS-Cup-Periode; höchschtens # pro Nation (COC-Reglemänt Art. #)
places in the top # of the ICRL after the period before (the quota itself: # per nation)¦Plätze in den Top # der ICRL nach der Periode davor (die Quote selbst: # pro Nation)¦Plätz i de Top # vo de ICRL nach de Periode devor (d Quote sälber: # pro Nation)
projection¦Hochrechnung¦Hochrächnig
the list after the period before with the points there are (what drops out of the # periods drops, nothing new comes; JWSC places after the next JWSC: #)¦die Liste nach der Periode davor mit den vorhandenen Punkten (was aus den # Perioden fällt, fällt weg, nichts Neues kommt dazu; JWSC-Plätze nach der nächsten JWSC: #)¦d Lischte nach de Periode devor mit de Pünkt, wo s git (was us de # Periode gheit, gheit wäg, nüt Neus chunnt dezue; JWSC-Plätz nach de nöchschte JWSC: #)
the best of each of the first # nations; green: the first #, a place in the World Cup of the next period¦der Beste jeder der ersten # Nationen; grün: die ersten #, ein Platz im Weltcup der nächsten Periode¦de Bescht vo jedere vo de erschte # Natione; grüen: di erschte #, en Platz im Wältcup vo de nöchschte Periode
the best of the first # nations; green: the first #, +# for the World Cup quota of the nation¦der Beste der ersten # Nationen; grün: die ersten #, +# für die Weltcup-Quote der Nation¦de Bescht vo de erschte # Natione; grüen: di erschte #, +# für d Wältcup-Quote vo de Nation
the first # nations of the FIS Cup period: +# for the COC quota of the next period¦die ersten # Nationen der FIS-Cup-Periode: +# für die COC-Quote der nächsten Periode¦di erschte # Natione vo de FIS-Cup-Periode: +# für d COC-Quote vo de nöchschte Periode
+1 for the COC quota of the nation¦+1 für die COC-Quote der Nation¦+1 für d COC-Quote vo de Nation
No competitions in period {}: no quota places from this period.¦Keine Wettkämpfe in Periode {}: keine Quotenplätze aus dieser Periode.¦Kei Wettkämpf i de Periode {}: kei Quoteplätz us dere Periode.
No competitions in period {}: no +1 for the COC quota from the FIS Cup.¦Keine Wettkämpfe in Periode {}: kein +1 für die COC-Quote aus dem FIS-Cup.¦Kei Wettkämpf i de Periode {}: kes +1 für d COC-Quote us em FIS-Cup.
no competitions in this period¦keine Wettkämpfe in dieser Periode¦kei Wettkämpf i dere Periode
no competitions in this season¦keine Wettkämpfe in dieser Saison¦kei Wettkämpf i dere Saison
no points yet¦noch keine Punkte¦na kei Pünkt
‹ › or the keys ← →: the period before / after (up to one year ahead: a preview with the points of the period still empty)¦‹ › oder die Tasten ← →: Periode davor / danach (bis ein Jahr voraus: Vorschau, die Punkte der Periode noch leer)¦‹ › oder d Taschte ← →: Periode devor / denaa (bis es Jahr voruus: Vorschau, d Pünkt vo de Periode na läär)
‹ › or the keys ← →: the period before / after (up to one year ahead)¦‹ › oder die Tasten ← →: Periode davor / danach (bis ein Jahr voraus)¦‹ › oder d Taschte ← →: Periode devor / denaa (bis es Jahr voruus)
‹ › or the keys ← →: the season before / after¦‹ › oder die Tasten ← →: Saison davor / danach¦‹ › oder d Taschte ← →: Saison devor / denaa
WRL: World Cup points (100 … 1) of the last 5 winter periods and Grand Prix points of the 2 summer periods (World Cup rules art. #)¦WRL: Weltcup-Punkte (100 … 1) der letzten 5 Winterperioden und Grand-Prix-Punkte der 2 Sommerperioden (Weltcup-Reglement Art. #)¦WRL: Wältcup-Pünkt (100 … 1) vo de letschte 5 Winterperiode und Grand-Prix-Pünkt vo de 2 Summerperiode (Wältcup-Reglemänt Art. #)
CRL: COC points (100 … 1) of the last 7 periods (5 winter, 2 summer); after each period its results replace those of the same period a season before (COC rules art. #)¦CRL: COC-Punkte (100 … 1) der letzten 7 Perioden (5 Winter, 2 Sommer); nach jeder Periode ersetzen ihre Resultate die der gleichen Periode der Vorsaison (COC-Reglement Art. #)¦CRL: COC-Pünkt (100 … 1) vo de letschte 7 Periode (5 Winter, 2 Summer); nach jedere Periode ersetzed iri Resultat die vo de gliiche Periode vo de Saison devor (COC-Reglemänt Art. #)
CRL: I-COC points (100 … 1) of the last 7 periods (5 winter, 2 summer); after each period its results replace those of the same period a season before (I-COC rules art. #)¦CRL: I-COC-Punkte (100 … 1) der letzten 7 Perioden (5 Winter, 2 Sommer); nach jeder Periode ersetzen ihre Resultate die der gleichen Periode der Vorsaison (I-COC-Reglement Art. #)¦CRL: I-COC-Pünkt (100 … 1) vo de letschte 7 Periode (5 Winter, 2 Summer); nach jedere Periode ersetzed iri Resultat die vo de gliiche Periode vo de Saison devor (I-COC-Reglemänt Art. #)
Allocation list (art. {}): one place per athlete from the top of the WRL, at most # per nation; a nation with # is skipped and the next athlete moves up until # are reached; equal points on the last place: all of them¦Allocation List (Art. {}): ein Platz pro Athlet von oben in der WRL, höchstens # pro Nation; eine Nation mit # wird übersprungen und der nächste Athlet rückt nach, bis # erreicht sind; gleiche Punkte auf dem letzten Platz: alle¦Allocation List (Art. {}): en Platz pro Athlet vo obe i de WRL, höchschtens # pro Nation; e Nation mit # wird übersprunge und de nöchscht Athlet ruckt nache, bis # erreicht sind; gliichi Pünkt uf em letschte Platz: alli
Plus the top # of the COC period and of the individual JWSC, one per nation (art. {})¦Dazu die Top # der COC-Periode und des JWSC-Einzels, einer pro Nation (Art. {})¦Dezue d Top # vo de COC-Periode und vom JWSC-Einzel, eine pro Nation (Art. {})
At most # per nation with the additional quota (art. {})¦Mit der Zusatzquote höchstens # pro Nation (Art. {})¦Mit de Zuesatzquote höchschtens # pro Nation (Art. {})
Women: top # for joint events of men and women, top # for women's events (art. {})¦Frauen: Top # bei gemeinsamen Events von Männern und Frauen, Top # bei Frauen-Events (Art. {})¦Fraue: Top # bi gmeinsame Events vo Manne und Fraue, Top # bi Fraue-Events (Art. {})
World Cup rules art. {}: the top # of the {} period get a quota place in the World Cup of the next period, at most one per nation¦Weltcup-Reglement Art. {}: Die Top # der {}-Periode erhalten einen Quotenplatz im Weltcup der nächsten Periode, höchstens einer pro Nation¦Wältcup-Reglemänt Art. {}: D Top # vo de {}-Periode überchömed en Quoteplatz im Wältcup vo de nöchschte Periode, höchschtens eine pro Nation
COC rules art. {}: the top # of each FIS Cup period count for the COC quota of the nation (+# each, at most # per nation)¦COC-Reglement Art. {}: Die Top # jeder FIS-Cup-Periode zählen für die COC-Quote der Nation (je +#, höchstens # pro Nation)¦COC-Reglemänt Art. {}: D Top # vo jedere FIS-Cup-Periode zelled für d COC-Quote vo de Nation (je +#, höchschtens # pro Nation)
The top # of the CRL are taken for the quota of the next period; it is valid for the whole period (art. {})¦Für die Quote der nächsten Periode zählen die Top # der CRL; sie gilt für die ganze Periode (Art. {})¦Für d Quote vo de nöchschte Periode zelled d Top # vo de CRL; si gilt für di ganz Periode (Art. {})
Quota: the top # with at most # per nation, at least # (basic quota), +# for the nations of the top # of the FIS Cup period; at most # per nation (art. {}; the basic quota + # as the FIS quota lists)¦Quote: die Top # mit höchstens # pro Nation, mindestens # (Basisquote), +# für die Nationen der Top # der FIS-Cup-Periode; höchstens # pro Nation (Art. {}; Basisquote + # wie in den Quotenlisten der FIS)¦Quote: d Top # mit höchschtens # pro Nation, mindeschtens # (Basisquote), +# für d Natione vo de Top # vo de FIS-Cup-Periode; höchschtens # pro Nation (Art. {}; Basisquote + # wie i de Quotelischte vo de FIS)
The quota itself is fixed: # per nation (I-COC rules art. {})¦Die Quote selbst ist fix: # pro Nation (I-COC-Reglement Art. {})¦D Quote sälber isch fix: # pro Nation (I-COC-Reglemänt Art. {})
One per nation: as the FIS does it (the rules say only «top three»)¦Einer pro Nation: wie es die FIS macht (im Reglement steht nur «top three»)¦Eine pro Nation: wie s d FIS macht (im Reglemänt staht nume «top three»)
FIS Cup: one per nation (as the FIS does it; the rules say only «top three»)¦FIS-Cup: einer pro Nation (wie es die FIS macht; im Reglement steht nur «top three»)¦FIS-Cup: eine pro Nation (wie s d FIS macht; im Reglemänt staht nume «top three»)
Equal points at the end of the period: the more victories, then the better ranks in the competitions¦Gleiche Punkte am Ende der Periode: mehr Siege, dann die besseren Ränge in den Wettkämpfen¦Gliichi Pünkt am Ändi vo de Periode: meh Siig, dänn di bessere Räng i de Wettkämpf
Periods #/# (art. #): {}¦Perioden #/# (Art. #): {}¦Periode #/# (Art. #): {}
Periods as the FIS lists give them (WCSL/WCAL); not yet listed: with the dates of the rules {}¦Perioden wie in den Listen der FIS (WCSL/WCAL); noch nicht aufgeführt: mit den Daten aus dem Reglement {}¦Periode wie i de Lischte vo de FIS (WCSL/WCAL); na nöd ufgfüehrt: mit de Date us em Reglemänt {}
Periods as the FIS lists give them (WCSL/WCAL); periods not yet listed: the dates of the rules {}¦Perioden wie in den Listen der FIS (WCSL/WCAL); noch nicht aufgeführte: Daten aus dem Reglement {}¦Periode wie i de Lischte vo de FIS (WCSL/WCAL); na nöd ufgfüehrti: Date us em Reglemänt {}
Periods with the dates of the rules of each season (#/# on); before: the dates of #/#¦Perioden mit den Daten aus dem Reglement jeder Saison (ab #/#); davor: die Daten von #/#¦Periode mit de Date us em Reglemänt vo jedere Saison (ab #/#); devor: d Date vo #/#
Standings of the season: the points (100 … 1) of periods {}; every season starts at 0¦Saisonwertung: die Punkte (100 … 1) der Perioden {}; jede Saison beginnt bei 0¦Saisonwertig: d Pünkt (100 … 1) vo de Periode {}; jedi Saison fangt bi 0 aa
Standings of the season as the FIS lists them¦Saisonwertung wie bei der FIS¦Saisonwertig wie bi de FIS
Only the jumpers under #, as the U# standings of the FIS: born # or later (season #/#)¦Nur Springer unter #, wie die U#-Wertung der FIS: Jahrgang # oder jünger (Saison #/#)¦Nume Springer under #, wie d U#-Wertig vo de FIS: Jahrgang # oder jünger (Saison #/#)
The FIS has these standings since #/#; the seasons before: the same rule, computed by SIE¦Die FIS führt diese Wertung seit #/#; die Saisons davor: gleiche Regel, von SIE berechnet¦D FIS füehrt die Wertig sit #/#; d Saisons devor: gliichi Regle, vo SIE grächnet
Right: the quota per nation valid in each period (from the list after the period before)¦Rechts: die Quote pro Nation, gültig in jeder Periode (aus der Liste nach der Periode davor)¦Rächts: d Quote pro Nation, gültig i jedere Periode (us de Lischte nach de Periode devor)
Click a competition: sort by it; competitions still to come: grey¦Klick auf einen Wettkampf: danach sortieren; noch kommende Wettkämpfe: grau¦Klick uf en Wettkampf: denaa sortiere; Wettkämpf, wo na chömed: grau
Click a period: sort by it;¦Klick auf eine Periode: danach sortieren;¦Klick uf e Periode: denaa sortiere;
before a period: its competitions (also those to come, grey)¦vor einer Periode: ihre Wettkämpfe (auch die noch kommenden, grau)¦vor ere Periode: iri Wettkämpf (au die, wo na chömed, grau)
before a period: its competitions (point at a cell: the rank); point at the sum: the number of competitions¦vor einer Periode: ihre Wettkämpfe (auf eine Zelle zeigen: der Rang); auf die Summe zeigen: Anzahl Wettkämpfe¦vor ere Periode: iri Wettkämpf (uf e Zälle zeige: de Rang); uf d Summe zeige: Aazahl Wettkämpf
The small number after the NSA: rank within the nation; competitions still to come: grey¦Die kleine Zahl nach der NSA: Rang in der Nation; noch kommende Wettkämpfe: grau¦Di chlii Zahl nach de NSA: Rang i de Nation; Wettkämpf, wo na chömed: grau
The small number after the NSA: rank within the nation¦Die kleine Zahl nach der NSA: Rang in der Nation¦Di chlii Zahl nach de NSA: Rang i de Nation
Thick line after rank #¦Dicke Linie nach Rang #¦Dicki Linie nach Rang #
Grey: does not count (beyond rank #, or beyond the # of his nation in the top #: nobody moves up, as the FIS quota lists)¦Grau: zählt nicht (hinter Rang # oder über die # seiner Nation in den Top # hinaus: niemand rückt nach, wie in den Quotenlisten der FIS)¦Grau: zellt nöd (hinder Rang # oder über di # vo sinere Nation i de Top # use: niemer ruckt nache, wie i de Quotelischte vo de FIS)
Bold: the best of each nation; green: the first # of them¦Fett: der Beste jeder Nation; grün: die ersten # davon¦Fett: de Bescht vo jedere Nation; grüen: di erschte # devo
Diff: the # places ahead of the best of the #th nation; the best of the other nations behind the #rd place; grey: the others of a nation behind its best¦Diff: die # Plätze: Vorsprung auf den Besten der #. Nation; der Beste der übrigen Nationen: Rückstand auf den #. Platz; grau: die weiteren einer Nation: Rückstand auf deren Besten¦Diff: di # Plätz: Vorsprung uf de Bescht vo de #. Nation; de Bescht vo de andere Natione: Ruckstand uf de #. Platz; grau: di wiitere vonere Nation: Ruckstand uf dere ire Bescht
Rk: place in the allocation list (green), WRL: rank in the World Ranking List; grey «{}»: beyond the # of his nation; thick line after the last place, below it the places counted on (without green)¦Rk: Platz in der Allocation List (grün), WRL: Rang in der Weltrangliste; grau «{}»: über die # seiner Nation hinaus; dicke Linie nach dem letzten Platz, darunter weitergezählt (ohne Grün)¦Rk: Platz i de Allocation List (grüen), WRL: Rang i de Wältranglischte; grau «{}»: über di # vo sinere Nation use; dicki Linie nach em letschte Platz, drunder wiiterzellt (ohni Grüen)
FIS Cup: +# for the COC quota per period¦FIS-Cup: +# für die COC-Quote pro Periode¦FIS-Cup: +# für d COC-Quote pro Periode
Name: opens the jumper page¦Name: öffnet die Springerseite¦Name: tuet d Springersiite uf
// cards
Cards per nation¦Karten pro Nation¦Charte pro Nation
Cards per rule¦Karten pro Regel¦Charte pro Regle
Suspended now (#)¦Jetzt gesperrt (#)¦Jetzt gsperrt (#)
Suspended now¦Jetzt gesperrt¦Jetzt gsperrt
Open yellow card (#)¦Offene gelbe Karte (#)¦Offeni gäli Charte (#)
Open yellow card¦Offene gelbe Karte¦Offeni gäli Charte
open¦offen¦offe
open until {}¦offen bis {}¦offe bis {}
expired¦abgelaufen¦abgloffe
served¦verbüsst¦abghocket
Rule¦Regel¦Regle
rule¦Regel¦Regle
State¦Stand
Until¦Bis
no card with these filters¦keine Karte mit diesen Filtern¦kei Charte mit dene Filter
name, place, reason¦Name, Ort, Grund
Yellow cards {}¦Gelbe Karten {}¦Gäli Charte {}
Red cards {}¦Rote Karten {}¦Roti Charte {}
# comp. {} · start from #.¦# Wettk. {} · Start ab #.
start from #.¦Start ab #.
start from #¦Start ab #
Yellow card here¦Gelbe Karte hier¦Gäli Charte da
Red card here¦Rote Karte hier¦Roti Charte da
Second red card here¦Zweite rote Karte hier¦Zweiti roti Charte da
a red card in a red window¦rote Karte in einem roten Fenster¦roti Charte imene rote Fänschter
red card in a red window¦rote Karte in einem roten Fenster¦roti Charte imene rote Fänschter
FIS sanctions list of {}¦Sanktionsliste der FIS vom {}¦Sanktionslischte vo de FIS vom {}
From the sanctions list of the FIS, fetched by every update ({})¦Aus der Sanktionsliste der FIS, von jedem Update geholt ({})¦Us de Sanktionslischte vo de FIS, vo jedem Update gholt ({})
The FIS reset all cards for #/#; cards exist from #/# (YC/RC in the result lists), the list holds the current season¦Die FIS hat für #/# alle Karten gelöscht; Karten gibt es seit #/# (YC/RC in den Resultatlisten), die Liste enthält die laufende Saison¦D FIS hät für #/# alli Charte glöscht; Charte git s sit #/# (YC/RC i de Resultatlischte), d Lischte hät di laufend Saison drin
Every voluntary equipment DSQ or NPS (qualification, PCR, competition): a yellow card (YC), valid # months; involuntary (decided by the jury): none¦Jede verschuldete Material-DSQ oder -NPS (Qualifikation, PCR, Wettkampf): eine gelbe Karte (YC), # Monate gültig; unverschuldet (Entscheid der Jury): keine¦Jedi verschuldeti Material-DSQ oder -NPS (Qualifikation, PCR, Wettkampf): e gäli Charte (YC), # Mönet gültig; unverschuldet (Entscheid vo de Jury): keini
A second yellow card within # months: a red card (RC), out of that competition and the next #; the jury may give a red card directly¦Eine zweite gelbe Karte innert # Monaten: rote Karte (RC), gesperrt für diesen Wettkampf und die nächsten #; die Jury kann auch direkt eine rote Karte geben¦E zweiti gäli Charte innert # Mönet: roti Charte (RC), gsperrt für dä Wettkampf und di nöchschte #; d Jury cha au diräkt e roti Charte gä
A second red card within # months of the first (its «red window»): out for # competitions¦Eine zweite rote Karte innert # Monaten nach der ersten (ihr «rotes Fenster»): für # Wettkämpfe gesperrt¦E zweiti roti Charte innert # Mönet nach de erschte (ires «rote Fänschter»): für # Wettkämpf gsperrt
Counted: competitions of the level of the suspension (WC, COC, FC) and a PCR; a cancelled competition counts, a mixed team does not¦Gezählt werden Wettkämpfe der Stufe der Sperre (WC, COC, FC) und ein PCR; ein abgesagter Wettkampf zählt, ein Mixed-Team nicht¦Zellt wärded Wettkämpf vo de Stufe vo de Sperri (WC, COC, FC) und en PCR; en abgseite Wettkampf zellt, es Mixed-Team nöd
With a World Cup yellow card in it: the nation has one quota place less at the next World Cup stage (the next two after a second red card)¦Mit einer Weltcup-Gelben darin: Die Nation hat bei der nächsten Weltcup-Station einen Quotenplatz weniger (nach einer zweiten roten Karte bei den nächsten zwei)¦Mit ere Wältcup-Gäle drin: D Nation hät bi de nöchschte Wältcup-Station en Quoteplatz weniger (nach ere zweite rote Charte bi de nöchschte zwei)
Major events (OWG, WSC, SFWSC, JWSC): no pending yellow cards; a sanction there counts for that event only, cup suspensions rest meanwhile¦Grossanlässe (OWG, WSC, SFWSC, JWSC): keine hängigen gelben Karten; eine Sanktion zählt dort nur für diesen Anlass, Cup-Sperren ruhen so lange¦Grossaaläss (OWG, WSC, SFWSC, JWSC): kei hängigi gäli Charte; e Sanktion zellt det nume für dä Aalass, Cup-Sperrene rueded so lang
Hover a row or bar: the cards of the jumper (newest first, the red window of a red card), the counted competitions of a suspension, the rule¦Über eine Zeile oder einen Balken fahren: Karten des Springers (die neuste zuerst, das rote Fenster einer roten Karte), gezählte Wettkämpfe einer Sperre, Regel¦Über e Ziile oder en Balke fahre: Charte vom Springer (di neuscht zerscht, s rote Fänschter vonere rote Charte), zellti Wettkämpf vonere Sperri, Regle
Sources: FIS «Sanction system for equipment violation in ski jumping and Nordic combined», annex # (sanction guide) and annex # (standard jury decision table), {}.¦Quellen: FIS «Sanction system for equipment violation in ski jumping and Nordic combined», Annex # (Sanction Guide) und Annex # (Standard Jury Decision Table), {}.¦Quälle: FIS «Sanction system for equipment violation in ski jumping and Nordic combined», Annex # (Sanction Guide) und Annex # (Standard Jury Decision Table), {}.
Timeline: yellow = yellow window (# months); a red card ends the yellow window of the card before (both make the red card); red = red window (# months); half yellow half red = a yellow card in a red window (until the red window ends, then yellow); dark red = a red card in a red window (# competitions); hatched = suspended¦Zeitachse: gelb = gelbes Fenster (# Monate); eine rote Karte beendet das gelbe Fenster der Karte davor (beide zusammen ergeben die rote); rot = rotes Fenster (# Monate); halb gelb, halb rot = gelbe Karte in einem roten Fenster (bis das rote endet, dann gelb); dunkelrot = rote Karte in einem roten Fenster (# Wettkämpfe); schraffiert = gesperrt¦Ziitachse: gäl = gäls Fänschter (# Mönet); e roti Charte beändet s gäle Fänschter vo de Charte devor (beidi zäme gänd di rot); rot = rots Fänschter (# Mönet); halb gäl, halb rot = gäli Charte imene rote Fänschter (bis s rote ufhört, dänn gäl); dunkelrot = roti Charte imene rote Fänschter (# Wettkämpf); schraffiert = gsperrt
yellow window (# months)¦gelbes Fenster (# Monate)¦gäls Fänschter (# Mönet)
red window after a red card (# months: a second red card means # competitions)¦rotes Fenster nach einer roten Karte (# Monate: eine zweite rote Karte bedeutet # Wettkämpfe)¦rots Fänschter nach ere rote Charte (# Mönet: e zweiti roti Charte heisst # Wettkämpf)
// SJ Ranking
List: the sum of all competitions of # weeks, all in full: every start can only add points¦Liste: Summe aller Wettkämpfe von # Wochen, alle voll: jeder Start kann nur Punkte bringen¦Lischte: Summe vo allne Wettkämpf vo # Wuche, alli voll: jede Start cha nume Pünkt bringe
List: of a Sunday or of the last night (‹ › or the keys ← →); ▲▼ against the list of {}¦Liste: von einem Sonntag oder von der letzten Nacht (‹ › oder die Tasten ← →); ▲▼ gegenüber der Liste vom {}¦Lischte: vomene Sunntig oder vo de letschte Nacht (‹ › oder d Taschte ← →); ▲▼ gägenüber de Lischte vom {}
The list of this day: each Sunday, and the last update¦Liste dieses Tages: jeden Sonntag und nach dem letzten Update¦Lischte vo dem Tag: jede Sunntig und nach em letschte Update
Against the list of {}¦Gegenüber der Liste vom {}¦Gägenüber de Lischte vom {}
▲▼ against the list of {}¦▲▼ gegenüber der Liste vom {}¦▲▼ gägenüber de Lischte vom {}
since #¦seit #¦sit #
Not rated before¦Vorher nicht eingestuft¦Vorane nöd iigstuft
Up # place¦# Platz besser
Up # places¦# Plätze besser¦# Plätz besser
Down # place¦# Platz schlechter¦# Platz schlächter
Down # places¦# Plätze schlechter¦# Plätz schlächter
One week newer (→)¦Eine Woche neuer (→)¦E Wuche neuer (→)
One week older (←)¦Eine Woche älter (←)¦E Wuche älter (←)
Newer (→)¦Neuer (→)
Older (←)¦Älter (←)
Standard error¦Standardfehler¦Standardfähler
SJELO over time¦SJELO im Verlauf
SJP52 over time¦SJP52 im Verlauf
SJELO difference¦SJELO-Differenz¦SJELO-Differänz
SJELO change against {}¦SJELO-Änderung gegenüber {}¦SJELO-Änderig gägenüber {}
SJELO per level¦SJELO pro Stufe
SJELO rank¦SJELO-Rang
SJP52 rank¦SJP52-Rang
SJP52 points¦SJP52-Punkte¦SJP52-Pünkt
Rank × SJELO¦Rang × SJELO
Rounds in the # weeks (point at a number: per cup)¦Durchgänge in den # Wochen (auf eine Zahl zeigen: pro Cup)¦Durchgäng i de # Wuche (uf e Zahl zeige: pro Cup)
Chance to be ahead of the first in one jump¦Chance, in einem Sprung vor dem Ersten zu liegen¦Chance, imene Sprung vor em Erschte z liige
Expected points per jump against the first (linear model)¦Erwartete Punkte pro Sprung gegen den Ersten (lineares Modell)¦Erwarteti Pünkt pro Sprung gäge de Erscht (linears Modäll)
A: the first jumper, B: the second one and open H2H¦A: der erste Springer, B: der zweite, öffnet das Direktduell¦A: de erscht Springer, B: de zweit, tuet s Direktduell uf
Chances of the two jumpers from their SJELO¦Chancen der beiden Springer aus ihrem SJELO¦Chance vo de beide Springer us irem SJELO
ahead in one jump¦in einem Sprung vorne¦imene Sprung vorne
ahead after two jumps¦nach zwei Sprüngen vorne¦nach zwei Sprüng vorne
expected points per jump¦erwartete Punkte pro Sprung¦erwarteti Pünkt pro Sprung
Met in # rounds of the # weeks¦In # Durchgängen der # Wochen getroffen¦I # Durchgäng vo de # Wuche troffe
direct duels¦direkte Duelle¦diräkti Duell
duels won¦gewonnene Duelle¦gwunneni Duell
Click a name to open the jumper page¦Klick auf einen Namen öffnet die Springerseite¦Klick uf en Name tuet d Springersiite uf
Round points of this jumper¦Durchgangspunkte dieses Springers¦Durchgangspünkt vo dem Springer
Place of the competition¦Ort des Wettkampfs¦Ort vom Wettkampf
Cup of the competition¦Cup des Wettkampfs¦Cup vom Wettkampf
SJELO on the day of the list: value · rank¦SJELO am Tag der Liste: Wert · Rang¦SJELO am Tag vo de Lischte: Wärt · Rang
SJP52 on the day of the list: value · rank¦SJP52 am Tag der Liste: Wert · Rang¦SJP52 am Tag vo de Lischte: Wärt · Rang
Round points {} − {}: blue {} ahead, red {} ahead¦Durchgangspunkte {} − {}: blau {} vorne, rot {} vorne¦Durchgangspünkt {} − {}: blau {} vorne, rot {} vorne
Matrix¦Matrix
Chance that the row beats the column in one jump · click a field: head-to-head¦Chance, dass die Zeile die Spalte in einem Sprung schlägt · Klick auf ein Feld: Direktduell¦Chance, dass d Ziile d Spalte imene Sprung schlaht · Klick uf es Fäld: Direktduell
{} beats {} in one jump: {}¦{} schlägt {} in einem Sprung: {}¦{} schlaht {} imene Sprung: {}
{} beats {} in one jump¦{} schlägt {} in einem Sprung¦{} schlaht {} imene Sprung
Model: Bradley-Terry, the strength of both jumpers in SJELO¦Modell: Bradley-Terry, die Stärke beider Springer im SJELO¦Modäll: Bradley-Terry, d Stärchi vo beidne Springer im SJELO
Per pair (observed soft wins + # × model) / (comparisons + #); never met in the # weeks: the model¦Pro Paar (beobachtete weiche Siege + # × Modell) / (Vergleiche + #); in den # Wochen nie getroffen: das Modell¦Pro Paar (beobachteti weichi Siig + # × Modäll) / (Vergliich + #); i de # Wuche nie troffe: s Modäll
Condorcet winner¦Condorcet-Sieger
Condorcet winner: ahead of each other one in the matrix¦Condorcet-Sieger: in der Matrix vor jedem anderen¦Condorcet-Sieger: i de Matrix vor jedem andere
ahead of each other one head to head¦im Direktduell vor jedem anderen¦im Direktduell vor jedem andere
Voting rules¦Wahlregeln¦Wahlregle
Copeland¦Copeland
cycles A>B>C>A: # of # triads¦Zyklen A>B>C>A: # von # Dreiergruppen¦Zykle A>B>C>A: # vo # Drüergruppe
Left: every rated jumper by rank and SJELO, coloured by the level. Right: SJELO per level (box: the middle half, line: the median, short lines: the 10th, 30th and 50th of the level, dots: the jumpers)¦Links: jeder eingestufte Springer nach Rang und SJELO, Farbe nach Stufe. Rechts: SJELO pro Stufe (Box: mittlere Hälfte, Linie: Median, kurze Linien: der 10., 30. und 50. der Stufe, Punkte: Springer)¦Links: jede iigstufti Springer nach Rang und SJELO, Farb nach Stufe. Rächts: SJELO pro Stufe (Box: mittleri Hälfti, Linie: Median, churzi Linie: de 10., 30. und 50. vo de Stufe, Pünkt: Springer)
Right, point at a jumper: the line shows his SJELO across all levels, the tooltip the position it means in each¦Rechts auf einen Springer zeigen: Die Linie zeigt sein SJELO über alle Stufen, der Tooltip die Position, der es in jeder entspricht¦Rächts uf en Springer zeige: D Linie zeigt sis SJELO über alli Stufe, de Tooltip d Position, wo s i jedere entspricht
of a jumper is the cup of most of their competition rounds (competition, qualification) in the # weeks: {}; «other»: none of them (e.g. only Grand Prix, the summer World Cup)¦eines Springers ist der Cup, in dem er in den # Wochen die meisten Durchgänge (Wettkampf, Qualifikation) sprang: {}; «andere»: keiner davon (z. B. nur Grand Prix, der Sommer-Weltcup)¦vomene Springer isch de Cup, wo er i de # Wuche di meischte Durchgäng (Wettkampf, Qualifikation) gsprunge isch: {}; «anderi»: keine devo (z. B. nume Grand Prix, de Summer-Wältcup)
of a jumper is the cup of most of their competition rounds (competition, qualification) in the # weeks: {} (no FC for women); «other»: none of them (e.g. only Grand Prix, the summer World Cup)¦einer Springerin ist der Cup, in dem sie in den # Wochen die meisten Durchgänge (Wettkampf, Qualifikation) sprang: {} (kein FC bei den Frauen); «andere»: keiner davon (z. B. nur Grand Prix, der Sommer-Weltcup)¦vonere Springerin isch de Cup, wo si i de # Wuche di meischte Durchgäng (Wettkampf, Qualifikation) gsprunge isch: {} (kein FC bi de Fraue); «anderi»: keine devo (z. B. nume Grand Prix, de Summer-Wältcup)
The level¦Die Stufe¦D Stufe
Level¦Stufe
Levels¦Stufen¦Stufe
Gaps¦Abstände¦Abständ
Gaps in one jump¦Abstände in einem Sprung¦Abständ imene Sprung
: a typical {} jumper is ahead of a typical {} jumper in¦: Ein typischer {}-Springer liegt vor einem typischen {}-Springer in¦: En typische {}-Springer liit vor eme typische {}-Springer i
of the jumps; a typical {} jumper is ahead of a typical {} jumper in¦der Sprünge; ein typischer {}-Springer liegt vor einem typischen {}-Springer in¦vo de Sprüng; en typische {}-Springer liit vor eme typische {}-Springer i
of the jumps¦der Sprünge¦vo de Sprüng
Best of the level in the overall list: {}¦Bester der Stufe in der Gesamtliste: {}¦Beschte vo de Stufe i de Gsamtlischte: {}
COC rank #¦COC Rang #
AC rank #¦AC Rang #
FC rank #¦FC Rang #
The model can only compare the levels through jumpers in the same rounds (COC jumpers in the World Cup, World Cup jumpers in the COC, the summer Grand Prix)¦Das Modell kann die Stufen nur über Springer in den gleichen Durchgängen vergleichen (COC-Springer im Weltcup, Weltcup-Springer im COC, Sommer-Grand-Prix)¦S Modäll cha d Stufe nume über Springer i de gliiche Durchgäng vergliiche (COC-Springer im Wältcup, Wältcup-Springer im COC, Summer-Grand-Prix)
The lists of each Sunday since # · drag or widen the band below · the sum of the # weeks before each day · click lines or names on the right to compare them (again: release)¦Listen jedes Sonntags seit # · Band unten ziehen oder breiter machen · Summe der # Wochen vor jedem Tag · Klick auf Linien oder Namen rechts: vergleichen (nochmals: loslassen)¦Lischte vo jedem Sunntig sit # · Band une zieh oder breiter mache · Summe vo de # Wuche vor jedem Tag · Klick uf Linie oder Näme rächts: vergliiche (namal: loslah)
The lists of each Sunday since #¦Listen jedes Sonntags seit #¦Lischte vo jedem Sunntig sit #
drag or widen the band below¦Band unten ziehen oder breiter machen¦Band une zieh oder breiter mache
click lines or names on the right to compare them (again: release)¦Klick auf Linien oder Namen rechts: vergleichen (nochmals: loslassen)¦Klick uf Linie oder Näme rächts: vergliiche (namal: loslah)
All lines in full colour again¦Wieder alle Linien in voller Farbe¦Wider alli Linie i voller Farb
Add a jumper …¦Springer hinzufügen …¦Springer dezuetue …
Add jumpers with the field above¦Springer mit dem Feld oben hinzufügen¦Springer mit em Fäld obe dezuetue
No jumpers in this list¦Keine Springer in dieser Liste¦Kei Springer i dere Lischte
not in this list¦nicht in dieser Liste¦nöd i dere Lischte
dashed: not in the list (too few jumps)¦gestrichelt: nicht in der Liste (zu wenig Sprünge)¦gstrichlet: nöd i de Lischte (z wenig Sprüng)
Show or hide (both together possible)¦Zeigen oder ausblenden (beide zusammen möglich)¦Zeige oder usblände (beidi zäme möglich)
Name, NSA or rank¦Name, NSA oder Rang
Not in the list: fewer than # weighted comparisons, or a group that has met nobody else yet (the Alpen Cup at the start of a season)¦Nicht in der Liste: weniger als # gewichtete Vergleiche oder eine Gruppe, die noch niemanden sonst getroffen hat (Alpencup zu Beginn einer Saison)¦Nöd i de Lischte: weniger als # gwichteti Vergliich oder e Gruppe, wo na niemer anders troffe hät (Alpecup am Aafang vonere Saison)
Bradley-Terry on the soft wins: a strength per jumper, also for pairs that never met (through the jumpers in between)¦Bradley-Terry auf den weichen Siegen: eine Stärke pro Springer, auch für Paare, die sich nie trafen (über die Springer dazwischen)¦Bradley-Terry uf de weiche Siig: e Stärchi pro Springer, au für Paar, wo sich nie troffe händ (über d Springer dezwüsched)
All weeks¦Alle Wochen¦Alli Wuche
A competition replaces one of the same cup in the same week a year ago, whatever the place (Engelberg 2026 the one of Engelberg 2025); what is not replaced drops out when the week is over¦Ein Wettkampf ersetzt einen des gleichen Cups in der gleichen Woche vor einem Jahr, egal wo (Engelberg 2026 den von Engelberg 2025); was nicht ersetzt wird, fällt weg, wenn die Woche vorbei ist¦En Wettkampf ersetzt eine vom gliiche Cup i de gliiche Wuche vor eme Jahr, egal wo (Engelberg 2026 dä vo Engelberg 2025); was nöd ersetzt wird, gheit wäg, wänn d Wuche verbii isch
Columns: the World Cup periods up to the one of the list; grey, not in the sums: in the oldest the competitions already replaced, in the newest the ones after the day of the list¦Spalten: Weltcup-Perioden bis zu der der Liste; grau und nicht in den Summen: in der ältesten die schon ersetzten Wettkämpfe, in der neusten die nach dem Tag der Liste¦Spalte: Wältcup-Periode bis zu dere vo de Lischte; grau und nöd i de Summe: i de ältischte di scho ersetzte Wettkämpf, i de neuschte die nach em Tag vo de Lischte
Like the golf world ranking (OWGR): points by the rank and the strength of the field; the sum over one year as in tennis (ATP), but of all competitions¦Wie die Golf-Weltrangliste (OWGR): Punkte nach Rang und Stärke des Feldes; Summe über ein Jahr wie im Tennis (ATP), aber von allen Wettkämpfen¦Wie d Golf-Wältranglischte (OWGR): Pünkt nach Rang und Stärchi vom Fäld; Summe über es Jahr wie im Tennis (ATP), aber vo allne Wettkämpf
Points of a competition (SJP): factor × 100 × 0.92 ^ (rank − 1): 1st 100, 10th 47, 30th 9, 50th 2; qualification only: a competition with 0 points¦Punkte eines Wettkampfs (SJP): Faktor × 100 × 0.92 ^ (Rang − 1): 1. 100, 10. 47, 30. 9, 50. 2; nur Qualifikation: ein Wettkampf mit 0 Punkten¦Pünkt vomene Wettkampf (SJP): Faktor × 100 × 0.92 ^ (Rang − 1): 1. 100, 10. 47, 30. 9, 50. 2; nume Qualifikation: en Wettkampf mit 0 Pünkt
Factor = 10 ^ ((field − world) / 600): field = mean SJELO of the best 30 on the start list of the qualification (without one: of the 1st round), world = mean SJELO of the best 30 jumpers of the same SJELO list (the Sunday before the competition) who jumped in the last 10 weeks with jumping: 100 for the win when the best 30 of the world all start, {} to {} for most World Cups of the men; whole points per competition¦Faktor = 10 ^ ((Feld − Welt) / 600): Feld = mittleres SJELO der besten 30 der Startliste der Quali (ohne Quali: des 1. Durchgangs), Welt = mittleres SJELO der besten 30 Springer der gleichen SJELO-Liste (Sonntag vor dem Wettkampf), die in den letzten 10 Springwochen sprangen: 100 für den Sieg, wenn die besten 30 der Welt alle starten, {} bis {} bei den meisten Weltcups der Männer; ganze Punkte pro Wettkampf¦Faktor = 10 ^ ((Fäld − Wält) / 600): Fäld = mittlers SJELO vo de beschte 30 vo de Startlischte vo de Quali (ohni Quali: vom 1. Durchgang), Wält = mittlers SJELO vo de beschte 30 Springer vo de gliiche SJELO-Lischte (Sunntig vor em Wettkampf), wo i de letschte 10 Springwuche gsprunge sind: 100 für de Siig, wänn di beschte 30 vo de Wält alli started, {} bis {} bi de meischte Wältcups vo de Manne; ganzi Pünkt pro Wettkampf
Backtest {} (the competitions of the next # weeks): # % of the pairs right for men (SJELO # %), # % for women (SJELO # %); rank changes per week in the top #: # (men) and # (women), SJELO # and #¦Rückblick-Test {} (Wettkämpfe der nächsten # Wochen): # % der Paare richtig bei den Männern (SJELO # %), # % bei den Frauen (SJELO # %); Rangwechsel pro Woche in den Top #: # (Männer) und # (Frauen), SJELO # und #¦Ruckblick-Tescht {} (Wettkämpf vo de nöchschte # Wuche): # % vo de Paar richtig bi de Manne (SJELO # %), # % bi de Fraue (SJELO # %); Rangwächsel pro Wuche i de Top #: # (Manne) und # (Fraue), SJELO # und #
SJELO: how strong a jumper is now; SJP52: what he achieved in a year, easy to explain¦SJELO: wie stark ein Springer jetzt ist; SJP52: was er in einem Jahr erreicht hat, einfach zu erklären¦SJELO: wie starch en Springer jetzt isch; SJP52: was er imene Jahr erreicht hät, eifach z erchläre
replaced by this season: does not count¦von dieser Saison ersetzt: zählt nicht¦vo dere Saison ersetzt: zellt nöd
replaced, does not count¦ersetzt, zählt nicht¦ersetzt, zellt nöd
replaced¦ersetzt
SJP (Ski Jump Points) of the competition: points of the final rank × field strength¦SJP (Ski Jump Points) des Wettkampfs: Punkte des Schlussrangs × Feldstärke¦SJP (Ski Jump Points) vom Wettkampf: Pünkt vom Schlussrang × Fäldstärchi
Field strength # %¦Feldstärke # %¦Fäldstärchi # %
Field strength = # %¦Feldstärke = # %¦Fäldstärchi = # %
Points for rank # = # (win = #)¦Punkte für Rang # = # (Sieg = #)¦Pünkt für Rang # = # (Siig = #)
SJP points: {}¦SJP-Punkte: {}¦SJP-Pünkt: {}
SJELO list of # (the Sunday before the competition)¦SJELO-Liste vom # (Sonntag vor dem Wettkampf)¦SJELO-Lischte vom # (Sunntig vor em Wettkampf)
Mean SJELO of the best # starters¦Mittleres SJELO der besten # Starter¦Mittlers SJELO vo de beschte # Starter
Mean SJELO of the world's top #¦Mittleres SJELO der Top # der Welt¦Mittlers SJELO vo de Top # vo de Wält
# % = the world's best # all start; # SJELO less = # %¦# % = Die besten # der Welt starten alle; # SJELO weniger = # %¦# % = Di beschte # vo de Wält started alli; # SJELO weniger = # %
World's top: only who jumped a competition or qualification in the # weeks with jumping before, or starts here¦Welt-Top: nur wer in den # Springwochen davor Wettkampf oder Quali sprang oder hier startet¦Wält-Top: nume wer i de # Springwuche devor Wettkampf oder Quali gsprunge isch oder da startet
SJP52: field of the competitions¦SJP52: Feld der Wettkämpfe¦SJP52: Fäld vo de Wettkämpf
Points per rank: SJP and World Cup¦Punkte pro Rang: SJP und Weltcup¦Pünkt pro Rang: SJP und Wältcup
Points per rank: SJP when the best 30 of the world start, against the World Cup points¦Punkte pro Rang: SJP, wenn die besten 30 der Welt starten, gegenüber den Weltcup-Punkten¦Pünkt pro Rang: SJP, wänn di beschte 30 vo de Wält started, gägenüber de Wältcup-Pünkt
SJP when the best 30 of the world all start¦SJP, wenn die besten 30 der Welt alle starten¦SJP, wänn di beschte 30 vo de Wält alli started
bold: the largest difference¦fett: die grösste Differenz¦fett: di gröscht Differänz
after rank # the World Cup gives #, SJP¦nach Rang # gibt der Weltcup #, SJP¦nach Rang # git de Wältcup #, SJP
World Cup points¦Weltcup-Punkte¦Wältcup-Pünkt
Points per rank¦Punkte pro Rang¦Pünkt pro Rang
best field¦bestes Feld¦beschts Fäld
# competitions shown¦# Wettkämpfe gezeigt¦# Wettkämpf zeigt
competitions from #¦Wettkämpfe ab #¦Wettkämpf ab #
// documents, links, ski length
Document¦Dokument¦Dokumänt
Beginning of the document¦Anfang des Dokuments¦Aafang vom Dokumänt
From¦Von¦Vo
Size¦Grösse¦Grössi
Size of the file¦Grösse der Datei¦Grössi vo de Datei
# documents, # versions¦# Dokumente, # Fassungen¦# Dokumänt, # Fassige
# versions¦# Fassungen¦# Fassige
last check {}¦letzte Prüfung {}¦letschti Prüefig {}
Show all versions¦Alle Fassungen zeigen¦Alli Fassige zeige
Hide older versions¦Ältere Fassungen ausblenden¦Älteri Fassige usblände
Show the older versions¦Ältere Fassungen zeigen¦Älteri Fassige zeige
Hide the older versions¦Ältere Fassungen ausblenden¦Älteri Fassige usblände
Show # more¦# weitere zeigen¦# wiiteri zeige
Only the newest #¦Nur die neusten #¦Nume di neuschte #
last # months, the newest first¦letzte # Monate, das neuste zuoberst¦letschti # Mönet, s neuschte zoberscht
No document found¦Kein Dokument gefunden¦Kes Dokumänt gfunde
No documents yet: they come with the next update.¦Noch keine Dokumente: Sie kommen mit dem nächsten Update.¦Na kei Dokumänt: Si chömed mit em nöchschte Update.
Name of the document; + the older versions¦Name des Dokuments; + ältere Fassungen¦Name vom Dokumänt; + älteri Fassige
When the FIS put this version online (copies of web.archive.org without a date: the day of the copy)¦Wann die FIS diese Fassung online gestellt hat (Kopien von web.archive.org ohne Datum: Tag der Kopie)¦Wänn d FIS die Fassig online gstellt hät (Kopie vo web.archive.org ohni Datum: Tag vo de Kopie)
First lines of the document: the name of the file often has an older season¦Erste Zeilen des Dokuments: Der Dateiname nennt oft eine ältere Saison¦Erschti Ziile vom Dokumänt: De Dateiname hät vil en älteri Saison
FIS: fetched there; web.archive.org: an older edition from the Internet Archive¦FIS: dort geholt; web.archive.org: ältere Ausgabe aus dem Internet Archive¦FIS: det gholt; web.archive.org: älteri Usgab us em Internet Archive
Documents of the FIS for ski jumping, on fis-ski.com (as listed there on {}) · older editions: list «Documents archive»¦Dokumente der FIS fürs Skispringen, auf fis-ski.com (Stand {}) · ältere Ausgaben: Liste «Dokumenten-Archiv»¦Dokumänt vo de FIS fürs Skispringe, uf fis-ski.com (Stand {}) · älteri Usgabe: Lischte «Dokumänte-Archiv»
Equipment and sanctions¦Material und Sanktionen¦Material und Sanktione
Calendars¦Kalender¦Kaländer
Officials¦Funktionäre¦Funktionär
Pages and data¦Seiten und Daten¦Siite und Date
All ski jumping documents¦Alle Skisprung-Dokumente¦Alli Skisprung-Dokumänt
Calendar and results¦Kalender und Resultate¦Kaländer und Resultat
Sanctions list (yellow and red cards, xlsx)¦Sanktionsliste (gelbe und rote Karten, xlsx)¦Sanktionslischte (gäli und roti Charte, xlsx)
International Competition Rules (ICR)¦Internationales Wettkampfreglement (ICR)¦Internationals Wettkampfreglemänt (ICR)
{}: page # (PDF of the FIS)¦{}: Seite # (PDF der FIS)¦{}: Siite # (PDF vo de FIS)
World Cup rules men¦Weltcup-Reglement Männer¦Wältcup-Reglemänt Manne
World Cup rules women¦Weltcup-Reglement Frauen¦Wältcup-Reglemänt Fraue
Continental Cup rules men¦Continental-Cup-Reglement Männer¦Continental-Cup-Reglemänt Manne
InterContinental Cup rules women¦InterContinental-Cup-Reglement Frauen¦InterContinental-Cup-Reglemänt Fraue
FIS Cup rules¦FIS-Cup-Reglement¦FIS-Cup-Reglemänt
Specifications for competition equipment¦Vorschriften für das Wettkampfmaterial¦Vorschrifte fürs Wettkampfmaterial
Sanction system for equipment violations¦Sanktionssystem bei Materialverstössen¦Sanktionssyschtem bi Materialverstöss
Annex #: sanction and status guide¦Annex #: Sanktions- und Statusführer¦Annex #: Sanktions- und Statusfüehrer
Annex #: jury decisions ski jumping¦Annex #: Jury-Entscheide Skispringen¦Annex #: Jury-Entscheid Skispringe
Yellow and red cards: start list procedures¦Gelbe und rote Karten: Ablauf bei den Startlisten¦Gäli und roti Charte: Ablauf bi de Startlischte
Fabric registration list¦Liste der registrierten Stoffe¦Lischte vo de registrierte Stoff
Equipment control requirements¦Anforderungen an die Materialkontrolle¦Aaforderige a d Materialkontrolle
World Cup quota men¦Weltcup-Quote Männer¦Wältcup-Quote Manne
World Cup quota women¦Weltcup-Quote Frauen¦Wältcup-Quote Fraue
World Cup quota women, joint events¦Weltcup-Quote Frauen, gemeinsame Events¦Wältcup-Quote Fraue, gmeinsami Events
Continental Cup quota¦Continental-Cup-Quote
National group and quota start list regulations¦Startlisten: Regeln für nationale Gruppe und Quote¦Startlischte: Regle für nationali Gruppe und Quote
World Cup men¦Weltcup Männer¦Wältcup Manne
World Cup women¦Weltcup Frauen¦Wältcup Fraue
Summer Grand Prix¦Sommer-Grand-Prix¦Summer-Grand-Prix
COC, ICOC and FIS Cup¦COC, ICOC und FIS-Cup
Nominations TD, TD assistants and judges¦Nominationen TD, TD-Assistenten und Richter¦Nominatione TD, TD-Assistänte und Richter
Guidelines for technical delegates¦Richtlinien für Technische Delegierte¦Richtlinie für Technischi Delegierti
Guidelines for judges¦Richtlinien für Sprungrichter¦Richtlinie für Sprungrichter
Judging style guidelines¦Richtlinien Haltungsnoten¦Richtlinie Haltigsnote
Video distance measurement¦Video-Weitenmessung¦Video-Wiitemässig
Construction norm for jumping hills¦Baunormen für Sprungschanzen (Englisch)¦Baunorme für Sprungschanze (Änglisch)
Bau-Normen für Sprungschanzen (German)¦Bau-Normen für Sprungschanzen (Deutsch)¦Bau-Normen für Sprungschanzen (Dütsch)
Plastic covered jumping hills¦Mattenschanzen¦Matteschanze
Guideline wind protection¦Richtlinie Windschutz
Infrastructure matrix¦Infrastruktur-Matrix
Body height¦Körpergrösse¦Körpergrössi
Weight¦Gewicht¦Gwicht
Body height in cm¦Körpergrösse in cm¦Körpergrössi i cm
Longest ski¦Längster Ski¦Längschte Ski
Longest ski: # % of the body height from a BMI of # (weight in kg ÷ height in m squared), women and men¦Längster Ski: # % der Körpergrösse ab einem BMI von # (Gewicht in kg ÷ Grösse in m im Quadrat), Frauen und Männer¦Längschte Ski: # % vo de Körpergrössi ab eme BMI vo # (Gwicht i kg ÷ Grössi i m im Quadrat), Fraue und Manne
# % of the body height¦# % der Körpergrösse¦# % vo de Körpergrössi
# % of the body height (youth: without the BMI)¦# % der Körpergrösse (Jugend: ohne BMI)¦# % vo de Körpergrössi (Jugend: ohni BMI)
BMI # or more: # % of the body height¦BMI # oder mehr: # % der Körpergrösse¦BMI # oder meh: # % vo de Körpergrössi
Below BMI #: # % less for each # of BMI, down to # % at BMI # (end of the table)¦Unter BMI #: # % weniger pro # BMI, bis # % bei BMI # (Ende der Tabelle)¦Under BMI #: # % weniger pro # BMI, bis # % bi BMI # (Ändi vo de Tabälle)
Maximum ski length = body height × (# % − # % × steps), rounded to whole cm; steps = (# − BMI) ÷ #, rounded up (none from BMI #, at most #)¦Maximale Skilänge = Körpergrösse × (# % − # % × Stufen), auf ganze cm gerundet; Stufen = (# − BMI) ÷ #, aufgerundet (keine ab BMI #, höchstens #)¦Maximali Skilängi = Körpergrössi × (# % − # % × Stufe), uf ganzi cm grundet; Stufe = (# − BMI) ÷ #, ufgrundet (keini ab BMI #, höchschtens #)
Example with # cm and # kg: BMI #, (# − #) ÷ # = #, so # steps: # cm × # % = #, so # cm¦Beispiel mit # cm und # kg: BMI #, (# − #) ÷ # = #, also # Stufen: # cm × # % = #, also # cm¦Biispiil mit # cm und # kg: BMI #, (# − #) ÷ # = #, also # Stufe: # cm × # % = #, also # cm
Least weight of a step = its BMI × body height in m squared, rounded to # kg¦Mindestgewicht einer Stufe = ihr BMI × Körpergrösse in m im Quadrat, auf # kg gerundet¦Mindeschtgwicht vonere Stufe = ire BMI × Körpergrössi i m im Quadrat, uf # kg grundet
Weighed in the ski jumping underwear, without helmet, goggles, gloves, boots, wedges, suit and bib¦Gewogen in der Skisprung-Unterwäsche, ohne Helm, Brille, Handschuhe, Schuhe, Keile, Anzug und Startnummer¦Gwoge i de Skisprung-Underwösch, ohni Helm, Brülle, Händsche, Schue, Chiil, Aazug und Startnummere
Youth competitions: # % of the body height, without the BMI¦Jugendwettkämpfe: # % der Körpergrösse, ohne BMI¦Jugendwettkämpf: # % vo de Körpergrössi, ohni BMI
Youth competition¦Jugendwettkampf
The table with these rounded weights counts; with the BMI not rounded, exactly the least weight sometimes gives # cm less¦Es gilt die Tabelle mit diesen gerundeten Gewichten; wer mit dem ungerundeten BMI rechnet, kommt beim genauen Mindestgewicht manchmal auf # cm weniger¦Es gilt d Tabälle mit dene grundete Gwicht; wer mit em ungrundete BMI rächnet, chunt bim gnaue Mindeschtgwicht mängisch uf # cm weniger
Table: the longest ski in cm, small the least weight in kg for it; marked: the height and weight above; on a field: the binding position; a click on a field: its height and weight above¦Tabelle: längster Ski in cm, klein das nötige Mindestgewicht in kg; markiert: Grösse und Gewicht von oben; auf einem Feld: die Bindungsposition; Klick auf ein Feld: seine Grösse und sein Gewicht oben eintragen¦Tabälle: längschte Ski i cm, chlii s nötige Mindeschtgwicht i kg; markiert: Grössi und Gwicht vo obe; uf emene Feld: d Bindigsposition; Klick ufs Feld: sini Grössi und sis Gwicht obe iiträge
Table¦Tabelle¦Tabälle
Specifications for Competition Equipment: page # (PDF of the FIS)¦Specifications for Competition Equipment: Seite # (PDF der FIS)¦Specifications for Competition Equipment: Siite # (PDF vo de FIS)
Around the values above: weight ± # kg, ski ± # cm, a line per body height ± # cm · click lines or names on the right to compare them (again: release)¦Rund um die Werte von oben: Gewicht ± # kg, Ski ± # cm, eine Linie pro Körpergrösse ± # cm · Klick auf Linien oder Namen rechts: vergleichen (nochmals: loslassen)¦Rund um d Wärt vo obe: Gwicht ± # kg, Ski ± # cm, e Linie pro Körpergrössi ± # cm · Klick uf Linie oder Näme rächts: vergliiche (namal: loslah)
Weight in kg ÷ height in m squared¦Gewicht in kg ÷ Grösse in m im Quadrat¦Gwicht i kg ÷ Grössi i m im Quadrat
Ski length # cm¦Skilänge # cm¦Skilängi # cm
Least weight at body height¦Mindestgewicht bei Körpergrösse¦Mindeschtgwicht bi Körpergrössi
Longest ski over the weight¦Längster Ski nach Gewicht¦Längschte Ski nach Gwicht
Weight [kg]¦Gewicht [kg]¦Gwicht [kg]
Ski length [cm]¦Skilänge [cm]¦Skilängi [cm]
binding: at most # cm from the ski tip to the shoe cap (# %)¦Bindung: höchstens # cm von der Skispitze bis zur Schuhspitze (# %)¦Bindig: höchschtens # cm vo de Skispitze bis zur Schuehspitze (# %)
Binding: at most # % of the ski length from the ski tip to the shoe cap (leather part), rounded to whole cm; for a shorter ski # % of its own length¦Bindung: höchstens # % der Skilänge von der Skispitze bis zur Schuhspitze (Lederteil), auf ganze cm gerundet; bei einem kürzeren Ski # % seiner eigenen Länge¦Bindig: höchschtens # % vo de Skilängi vo de Skispitze bis zur Schuehspitze (Läderteil), uf ganzi cm grundet; bi eme chürzere Ski # % vo sinere eigete Längi
the full # % (# cm) from # kg¦die vollen # % (# cm) ab # kg¦di volle # % (# cm) ab # kg
the full length¦die volle Länge¦di voll Längi
# cm from # kg¦# cm ab # kg
# cm from # kg (+# kg)¦# cm ab # kg (+# kg)
Height in whole cm from {}¦Grösse in ganzen cm ab {}¦Grössi i ganze cm ab {}
below the table, which ends at BMI #¦unterhalb der Tabelle, die bei BMI # endet¦underhalb vo de Tabälle, wo bi BMI # ufhört
{} - cancelled¦{} - abgesagt¦{} - abgseit
Following his fall in the final round¦Nach seinem Sturz im Finaldurchgang¦Nach sim Sturz im Finaldurchgang
Individual¦Einzel
Men Individual Large Hill¦Männer Einzel Grossschanze¦Manne Einzel Grossschanze
Men Individual Normal Hill¦Männer Einzel Normalschanze¦Manne Einzel Normalschanze
Men Individual Flying Hill¦Männer Einzel Flugschanze¦Manne Einzel Flugschanze
Women Individual Large Hill¦Frauen Einzel Grossschanze¦Fraue Einzel Grossschanze
Women Individual Normal Hill¦Frauen Einzel Normalschanze¦Fraue Einzel Normalschanze
Women Individual Flying Hill¦Frauen Einzel Flugschanze¦Fraue Einzel Flugschanze
{} HS# {} Men¦{} HS# {} Männer¦{} HS# {} Manne
{} HS# {} Women¦{} HS# {} Frauen¦{} HS# {} Fraue
{} HS# {} Men + Team¦{} HS# {} Männer + Team¦{} HS# {} Manne + Team
// ---------- pieces
m reserve on {}¦m Vorsprung auf {}¦m Vorsprung uf {}
in, # m reserve on {}¦dabei, # m Vorsprung auf {}¦debii, # m Vorsprung uf {}
+# m: #. (+#) · reaches {}¦+# m: #. (+#) · erreicht {}¦+# m: #. (+#) · erreicht {}
reaches {}¦erreicht {}
#. of # born #¦#. von # mit Jahrgang #¦#. vo # mit Jahrgang #
#T Training¦#T Training
#T Training #¦#T Training #
#T Training # # – #¦#T Training # # – #
#T Training # #¦#T Training # #
D+G − median [m]¦W+G − Median [m]
D+W − median [m]¦W+W − Median [m]
DGW − median [m]¦DGW − Median [m]
DGW = distance¦DGW = Weite¦DGW = Wiiti
Distance # m¦Weite # m¦Wiiti # m
Distance # m (#%)¦Weite # m (#%)¦Wiiti # m (#%)
Distance − K¦Weite − K¦Wiiti − K
Judges +# m¦Richter +# m
Judges -# m¦Richter -# m
Dist -#m¦Weite -#m¦Wiiti -#m
Dist +#m¦Weite +#m¦Wiiti +#m
Edition #/#¦Ausgabe #/#¦Usgab #/#
FIS cup standings¦Cup-Wertungen der FIS¦Cup-Wertige vo de FIS
FIS sanctions list¦Sanktionsliste der FIS¦Sanktionslischte vo de FIS
Grand Prix points or Continental Cup points¦Grand-Prix-Punkte oder Continental-Cup-Punkte¦Grand-Prix-Pünkt oder Continental-Cup-Pünkt
Individual competitions¦Einzelwettkämpfe¦Einzelwettkämpf
May–April¦Mai–April
Open now¦Jetzt offen¦Jetzt offe
a red card now: the second one (# competitions)¦eine rote Karte jetzt: die zweite (# Wettkämpfe)¦e roti Charte jetzt: di zweiti (# Wettkämpf)
World Cup Team¦Weltcup-Team¦Wältcup-Team
Speed vs the fastest¦Speed zum Schnellsten¦Speed zum Schnällschte
Speed vs the #th fastest¦Speed zum #.-Schnellsten¦Speed zum #.-Schnällschte
Wind vs median¦Wind zum Median
Temp °C¦Temp. °C
again¦nochmals¦namal
athl.¦Athl.
contr.¦Kontr.
control¦Kontrolle
compare¦vergleichen¦vergliiche
release¦loslassen¦loslah
gain¦Gewinn¦Gwünn
not¦nicht¦nöd
who¦wer
times¦mal
inside to outside¦innen nach aussen¦ine nach usse
the back part¦der hintere Teil¦de hinder Teil
the rear trouser and the sleeves¦die Hose hinten und die Ärmel¦d Hose hine und d Ärmel
in the newest SJELO list among the jumpers born #¦in der neusten SJELO-Liste unter den Springern mit Jahrgang #¦i de neuschte SJELO-Lischte under de Springer mit Jahrgang #
the cup with the most competition and qualification rounds of the last year¦der Cup mit den meisten Wettkampf- und Quali-Durchgängen des letzten Jahres¦de Cup mit de meischte Wettkampf- und Quali-Durchgäng vom letschte Jahr
points in the list of {}¦Punkte in der Liste vom {}¦Pünkt i de Lischte vom {}
this or the last season¦diese oder letzte Saison¦die oder di letscht Saison
trend over # weeks¦Trend über # Wochen¦Trend über # Wuche
the best rank in the weekly lists since # (the first list with it; # pts then)¦der beste Rang in den Wochenlisten seit # (die erste Liste damit; damals # Pkt)¦de bescht Rang i de Wuchelischte sit # (di erscht Lischte demit; dezmal # Pkt)
the most points in the weekly lists since # (rank # then)¦die meisten Punkte in den Wochenlisten seit # (damals Rang #)¦di meischte Pünkt i de Wuchelischte sit # (dezmal Rang #)
gate points + wind points¦Gate-Punkte + Windpunkte¦Gate-Pünkt + Windpünkt
gate #¦Gate #
wind and judges points¦Wind und Haltungspunkte¦Wind und Haltigspünkt
+ myTeam¦+ myTeam
Coach Request¦Coach Request
SJP points for the win¦SJP-Punkte für den Sieg¦SJP-Pünkt für de Siig
Bib # {}¦Bib # {}
Source: {}¦Quelle: {}¦Quälle: {}
±Trend: the speed less the gate trend of the competition, in km/h.¦±Trend: Speed minus Gate-Trend des Wettkampfs, in km/h.¦±Trend: Speed minus Gate-Trend vom Wettkampf, i km/h.
The trend: how much faster per gate higher (from all rounds), the level of the round: its median.¦Der Trend: wie viel schneller pro höheres Gate (aus allen Durchgängen), Niveau des Durchgangs: sein Median.¦De Trend: wie vill schnäller pro höchers Gate (us allne Durchgäng), Niveau vom Durchgang: sin Median.
+ green: faster than expected from his gate, − red: slower.¦+ grün: schneller als bei seinem Gate erwartet, − rot: langsamer.¦+ grüen: schnäller als bi sim Gate erwartet, − rot: langsamer.
points of the round less the #st of the round ÷ meter value [m]¦Punkte des Durchgangs minus der #. des Durchgangs ÷ Meterwert [m]¦Pünkt vom Durchgang minus de #. vom Durchgang ÷ Meterwärt [m]
points of the round less the #th of the round ÷ meter value [m]¦Punkte des Durchgangs minus der #. des Durchgangs ÷ Meterwert [m]¦Pünkt vom Durchgang minus de #. vom Durchgang ÷ Meterwärt [m]
difference to the #st of the round¦Differenz zum #. des Durchgangs¦Differänz zum #. vom Durchgang
difference to the #th of the round¦Differenz zum #. des Durchgangs¦Differänz zum #. vom Durchgang
all corrected with the gate trend¦alle mit dem Gate-Trend korrigiert¦alli mit em Gate-Trend korrigiert
Speed of all¦Speed von allen¦Speed vo allne
# behind¦# dahinter¦# dehinder
# m behind¦# m dahinter¦# m dehinder
# m behind #¦# m hinter #¦# m hinder #
# m ahead of #¦# m vor #
# m missing to #¦# m fehlen auf #¦# m fähled uf #
# m reserve on #¦# m Vorsprung auf #¦# m Vorsprung uf #
# m shorter¦# m kürzer¦# m chürzer
# points behind¦# Punkte dahinter¦# Pünkt dehinder
points behind¦Punkte dahinter¦Pünkt dehinder
full at # m/s¦voll bei # m/s¦voll bi # m/s
at least # jumps¦mindestens # Sprünge¦mindeschtens # Sprüng
green to the right¦grün nach rechts¦grüen nach rächts
red to the left¦rot nach links
grey italic¦grau kursiv
no gate in the list¦kein Gate in der Liste¦kei Gate i de Lischte
the distance¦die Weite¦d Wiiti
down¦unten¦une
up¦oben¦obe
in a round¦in einem Durchgang¦imene Durchgang
more headwind¦mehr Aufwind¦meh Ufwind
more tailwind¦mehr Rückenwind¦meh Ruggewind
longest of the round¦Weitester des Durchgangs¦Wiitischte vom Durchgang
better in the competition¦im Wettkampf besser
better¦besser
the first list with it¦die erste Liste damit¦di erscht Lischte demit
rank # then¦damals Rang #¦dezmal Rang #
# pts then¦damals # Pkt¦dezmal # Pkt
// ---------- SJ Ranking: the rules on the right
projection: the list after the period before with the points there are¦Hochrechnung: die Liste nach der Periode davor mit den vorhandenen Punkten¦Hochrächnig: d Lischte nach de Periode devor mit de Pünkt, wo s git
grey: projection¦grau: Hochrechnung¦grau: Hochrächnig
projection: the list after the period before with the points there are (what drops out of the # periods drops, nothing new comes; JWSC places after the next JWSC: #)¦Hochrechnung: die Liste nach der Periode davor mit den vorhandenen Punkten (was aus den # Perioden fällt, fällt weg, nichts Neues kommt dazu; JWSC-Plätze nach der nächsten JWSC: #)¦Hochrächnig: d Lischte nach de Periode devor mit de Pünkt, wo s git (was us de # Periode gheit, gheit wäg, nüt Neus chunnt dezue; JWSC-Plätz nach de nöchschte JWSC: #)
Every competition and qualification round of all cups on hills from HS # on in the # weeks before the day of the list compares each pair of jumpers in it¦Jeder Wettkampf- und Qualifikationsdurchgang aller Cups auf Schanzen ab HS # in den # Wochen vor dem Tag der Liste vergleicht jedes Springerpaar darin¦Jede Wettkampf- und Qualifikationsdurchgang vo allne Cups uf Schanze ab HS # i de # Wuche vor em Tag vo de Lischte vergliicht jedes Springerpaar drin
The points difference gives a soft win: P = Φ(diff / (σ√2)), σ = # points: one point ahead ≈ half a win, # points almost a full one¦Die Punktedifferenz gibt einen weichen Sieg: P = Φ(diff / (σ√2)), σ = # Punkte: ein Punkt Vorsprung ≈ ein halber Sieg, # Punkte fast ein voller¦D Punktedifferänz git en weiche Siig: P = Φ(diff / (σ√2)), σ = # Pünkt: ein Punkt Vorsprung ≈ en halbe Siig, # Pünkt fascht en volle
Each round weighs # ^ (age / #), the age in weeks with jumping: a week without jumping does not age (no change in the spring break); every jump counts the same¦Jeder Durchgang zählt # ^ (Alter / #), das Alter in Springwochen: eine Woche ohne Springen altert nicht (keine Änderung in der Frühlingspause); jeder Sprung zählt gleich¦Jede Durchgang zellt # ^ (Alter / #), s Alter i Springwuche: e Wuche ohni Springe alteret nöd (kei Änderig i de Früeligspause); jede Sprung zellt gliich
SJELO: on the chess scale (# more = # : # per jump), place # of the list = #; ± standard error¦SJELO: auf der Schachskala (# mehr = # : # pro Sprung), Platz # der Liste = #; ± Standardfehler¦SJELO: uf de Schachskala (# meh = # : # pro Sprung), Platz # vo de Lischte = #; ± Standardfähler
SJELO on the chess scale: # more = odds # : # per jump; #: place # of the list (men), # (women)¦SJELO auf der Schachskala: # mehr = Chancen # : # pro Sprung; #: Platz # der Liste (Männer), # (Frauen)¦SJELO uf de Schachskala: # meh = Chance # : # pro Sprung; #: Platz # vo de Lischte (Manne), # (Fraue)
▲▼ and Δ SJELO: against the list of {}¦▲▼ und Δ SJELO: gegenüber der Liste vom {}¦▲▼ und Δ SJELO: gägenüber de Lischte vom {}
pts: expected points per jump against the first (linear model points = jumper + round)¦pts: erwartete Punkte pro Sprung gegen den Ersten (lineares Modell Punkte = Springer + Durchgang)¦pts: erwarteti Pünkt pro Sprung gäge de Erscht (linears Modäll Pünkt = Springer + Durchgang)
A, then B beside two jumpers: the head-to-head of both¦A, dann B neben zwei Springern: das Direktduell der beiden¦A, dänn B näbed zwei Springer: s Direktduell vo beidne
The charts: the same list of each Sunday¦Die Grafiken: die gleiche Liste von jedem Sonntag¦D Grafike: di gliich Lischte vo jedem Sunntig
Default chosen by a backtest (the lists since July # against the competitions of the next # weeks, # million pairs)¦Standard aus einem Rückblick-Test (die Listen seit Juli # gegen die Wettkämpfe der nächsten # Wochen, # Millionen Paare)¦Standard us eme Ruckblick-Tescht (d Lischte sit Juli # gäge d Wettkämpf vo de nöchschte # Wuche, # Millione Paar)
weeks with jumping, half-life #, better than # calendar days for men (# % of the pairs right), the same for women (# %), steadier (summer: a third of the rank changes)¦Springwochen, Halbwertszeit #, bei den Männern besser als # Kalendertage (# % der Paare richtig), bei den Frauen gleich gut (# %), ruhiger (Sommer: ein Drittel der Rangwechsel)¦Springwuche, Halbwärtsziit #, bi de Manne besser als # Kaländertäg (# % vo de Paar richtig), bi de Fraue gliich guet (# %), rüebiger (Summer: en Drittel vo de Rangwächsel)
training and trial changed less than # %¦Training und Probe änderten weniger als # %¦Training und Prob händ weniger als # % gänderet
Head-to-head: A¦Direktduell: A
Head-to-head against A: opens H2H¦Direktduell gegen A: öffnet H2H¦Direktduell gäge A: tuet H2H uf
on average¦im Mittel
on average +# points¦im Mittel +# Punkte¦im Mittel +# Pünkt
on average −# points¦im Mittel −# Punkte¦im Mittel −# Pünkt
on average # points¦im Mittel # Punkte¦im Mittel # Pünkt
soft wins # % (weighted)¦weiche Siege # % (gewichtet)¦weichi Siig # % (gwichtet)
the last # on the right¦die letzten # rechts¦di letschte # rächts
Median SJELO {}¦Median SJELO {}
Level {}¦Stufe {}
# rounds in all¦# Durchgänge total¦# Durchgäng total
GP # rounds¦GP # Durchgänge¦GP # Durchgäng
WC # rounds¦WC # Durchgänge¦WC # Durchgäng
COC # rounds¦COC # Durchgänge¦COC # Durchgäng
FC # rounds¦FC # Durchgänge¦FC # Durchgäng
AC # rounds¦AC # Durchgänge¦AC # Durchgäng
JWSC # rounds¦JWSC # Durchgänge¦JWSC # Durchgäng
WSC # rounds¦WSC # Durchgänge¦WSC # Durchgäng
Points of a competition (SJP): factor × # × # ^ (rank − #): #st #, #th #, #th #, #th #; qualification only: a competition with # points¦Punkte eines Wettkampfs (SJP): Faktor × # × # ^ (Rang − #): #. #, #. #, #. #, #. #; nur Qualifikation: ein Wettkampf mit # Punkten¦Pünkt vomene Wettkampf (SJP): Faktor × # × # ^ (Rang − #): #. #, #. #, #. #, #. #; nume Qualifikation: en Wettkampf mit # Pünkt
the best # starters against the best # of the world¦die besten # Starter gegen die besten # der Welt¦di beschte # Starter gäge di beschte # vo de Wält
#: all of them start¦#: alle davon starten¦#: alli devo started
the world's best # all start¦die besten # der Welt starten alle¦di beschte # vo de Wält started alli
# SJELO less¦# SJELO weniger
win¦Sieg¦Siig
another field¦ein anderes Feld¦es anders Fäld
× its points for the win ÷ #¦× dessen Punkte für den Sieg ÷ #¦× däm sini Pünkt für de Siig ÷ #
each rank # % less than the one before¦jeder Rang # % weniger als der davor¦jede Rang # % weniger als dä devor
after the day of this list¦nach dem Tag dieser Liste¦nach em Tag vo dere Lischte
# after the day of this list¦# nach dem Tag dieser Liste¦# nach em Tag vo dere Lischte
# already replaced¦# schon ersetzt¦# scho ersetzt
do not count¦zählen nicht¦zelled nöd
SJELO points¦SJELO-Punkte¦SJELO-Pünkt
List of {}¦Liste vom {}¦Lischte vom {}
list of {}¦Liste vom {}¦Lischte vom {}
world #¦Welt #¦Wält #
against the list of {}¦gegenüber der Liste vom {}¦gägenüber de Lischte vom {}
against¦gegen¦gäge
beats¦schlägt¦schlaht
in one jump¦in einem Sprung¦imene Sprung
days before¦Tage davor¦Täg devor
off¦aus¦us
before¦davor¦devor
back¦zurück¦zrugg
front¦vorne
summer¦Sommer¦Summer
winter¦Winter
Rank #¦Rang #
Rank # · SJELO # ±#¦Rang # · SJELO # ±#
rank # the World Cup gives #¦Rang # gibt der Weltcup #¦Rang # git de Wältcup #
# more¦# mehr¦# meh
# starters¦# Starter
# per nation¦# pro Nation
+# since #¦+# seit #¦+# sit #
−# since #¦−# seit #¦−# sit #
# since #¦# seit #¦# sit #
Rank by the sum¦Rang nach der Summe¦Rang nach de Summe
Equal sums: equal rank¦Gleiche Summe: gleicher Rang¦Gliichi Summe: gliiche Rang
Period¦Periode
Period #/#¦Periode #/#
top #¦Top #
ICRL places¦ICRL-Plätze¦ICRL-Plätz
+# for the nation¦+# für die Nation¦+# für d Nation
+# for the COC quota of the next period¦+# für die COC-Quote der nächsten Periode¦+# für d COC-Quote vo de nöchschte Periode
the best of the first # nations, +# for the nation¦der Beste der ersten # Nationen, +# für die Nation¦de Bescht vo de erschte # Natione, +# für d Nation
individual # {}¦Einzel # {}
FIS Sanctions Ski Jumping: the current list of the FIS (xlsx)¦FIS Sanctions Ski Jumping: die aktuelle Liste der FIS (xlsx)¦FIS Sanctions Ski Jumping: di aktuell Lischte vo de FIS (xlsx)
for the yellow card¦für die gelbe Karte¦für di gäl Charte
the card¦die Karte¦d Charte
# comp¦# Wettk.
# comp. {}¦# Wettk. {}
, # red¦, # rot
# red¦# rot
running¦läuft¦lauft
The¦Die¦D
beyond the preview: the list of the period before lies more than one year ahead¦jenseits der Vorschau: Die Liste der Periode davor liegt mehr als ein Jahr voraus¦über d Vorschau use: D Lischte vo de Periode devor liit meh als es Jahr voruus
σ of one jump #¦σ eines Sprungs #¦σ vomene Sprung #
expected points per jump against the first¦erwartete Punkte pro Sprung gegen den Ersten¦erwarteti Pünkt pro Sprung gäge de Erscht
the best of the first # nations¦der Beste der ersten # Nationen¦de Bescht vo de erschte # Natione
Mixed Team¦Mixed-Team
Men's {}¦Männer {}¦Manne {}
Women's {}¦Frauen {}¦Fraue {}
Individual Large Hill¦Einzel Grossschanze
Individual Normal Hill¦Einzel Normalschanze
Individual Flying Hill¦Einzel Flugschanze
Team Large Hill¦Team Grossschanze
Team Normal Hill¦Team Normalschanze
Team Flying Hill¦Team Flugschanze
# Jumps¦# Sprünge¦# Sprüng
# to #¦# bis #
-# to +# m/s¦-# bis +# m/s
-# to -# m/s¦-# bis -# m/s
+# to +# m/s¦+# bis +# m/s
−# to +# m/s¦−# bis +# m/s
−# to −# m/s¦−# bis −# m/s
at #¦am #
Trend¦Trend
After each period its results replace those of the same period a season before¦Nach jeder Periode ersetzen ihre Resultate die der gleichen Periode der Vorsaison¦Nach jedere Periode ersetzed iri Resultat die vo de gliiche Periode vo de Saison devor
{}; grey: {}¦{}; grau: {}
all corrected with the gate trend [km/h¦alle mit dem Gate-Trend korrigiert [km/h¦alli mit em Gate-Trend korrigiert [km/h
all of them start¦alle davon starten¦alli devo started
the #st round¦der #. Durchgang¦de #. Durchgang
the last World Cup period¦die letzte Weltcup-Periode¦di letscht Wältcup-Periode
the last World Cup period (#)¦die letzte Weltcup-Periode (#)¦di letscht Wältcup-Periode (#)
with the dates of the rules #/#¦mit den Daten aus dem Reglement #/#¦mit de Date us em Reglemänt #/#
World Cup Quota period {}¦Weltcup-Quote Periode {}¦Wältcup-Quote Periode {}
# of # COC and # of # FC events in P#¦# von # COC- und # von # FC-Events in P#¦# vo # COC- und # vo # FC-Events i P#
// Open points
Result list¦Resultatliste¦Resultatlischte
Discard¦Verwerfen¦Verwärfe
Open points¦Offene Punkte¦Offeni Pünkt
Open point¦Offener Punkt¦Offene Punkt
Open points to check: #¦Offene Punkte zu prüfen: #¦Offeni Pünkt zum Prüefe: #
Differences found by the update: publish or discard them¦Vom Update gefundene Differenzen: freigeben oder verwerfen¦Vom Update gfundeni Differänze: freigä oder verwärfe
{} in the result list, but # points in the cup standings¦{} in der Resultatliste, aber # Punkte in der Cup-Wertung¦{} i de Resultatlischte, aber # Pünkt i de Cup-Wertig
{} in the result list, but # point in the cup standings¦{} in der Resultatliste, aber # Punkt in der Cup-Wertung¦{} i de Resultatlischte, aber # Punkt i de Cup-Wertig
Rank # in the result list: # points, but # points in the cup standings¦Rang # in der Resultatliste: # Punkte, aber # Punkte in der Cup-Wertung¦Rang # i de Resultatlischte: # Pünkt, aber # Pünkt i de Cup-Wertig
Rank # in the result list: # point, but # points in the cup standings¦Rang # in der Resultatliste: # Punkt, aber # Punkte in der Cup-Wertung¦Rang # i de Resultatlischte: # Punkt, aber # Pünkt i de Cup-Wertig
Rank # in the result list: # points, but # point in the cup standings¦Rang # in der Resultatliste: # Punkte, aber # Punkt in der Cup-Wertung¦Rang # i de Resultatlischte: # Pünkt, aber # Punkt i de Cup-Wertig
Next check: {}¦Nächste Prüfung: {}¦Nächschti Prüefig: {}
Click: list «Open points»¦Klick: Liste «Offene Punkte»¦Klick: Lischte «Offeni Pünkt»
To check¦Zu prüfen¦Zum Prüefe
only admins see these¦nur für Admins sichtbar¦nur für Admins sichtbar
Solved¦Gelöst¦Glööst
Solved…¦Gelöst…¦Glööst…
Dismissed¦Verworfen¦Verworfe
Publish¦Freigeben¦Freigä
Reopen¦Wieder öffnen¦Wider uuftue
# open¦# offen
No open points¦Keine offenen Punkte¦Kei offeni Pünkt
Cup standings¦Cup-Wertung¦Cup-Wertig
# more jumpers have other points than the rank gives¦# weitere Springer haben andere Punkte als nach dem Rang¦# witeri Springer händ anderi Pünkt als nach em Rang
# more jumper has other points than the rank gives¦# weiterer Springer hat andere Punkte als nach dem Rang¦# witere Springer hät anderi Pünkt als nach em Rang
Final rank in the FIS result list¦Schlussrang in der Resultatliste der FIS¦Schlussrang i de Resultatlischte vo de FIS
Points for this rank¦Punkte für diesen Rang¦Pünkt für de Rang
Points in the FIS cup standings¦Punkte in der Cup-Wertung der FIS¦Pünkt i de Cup-Wertig vo de FIS
by rank¦nach Rang¦nach Rang
standings¦Wertung¦Wertig
solved {}¦gelöst {}¦glööst {}
The cup standings match the result list again¦Die Cup-Wertung stimmt wieder mit der Resultatliste überein¦D Cup-Wertig stimmt wider mit de Resultatlischte überii
with every update¦bei jedem Update¦bi jedem Update
Case¦Fall¦Fall
New case¦Neuer Fall¦Neue Fall
+ New case¦+ Neuer Fall¦+ Neue Fall
Jumper and competition¦Springer und Wettkampf¦Springer und Wettkampf
What does not match¦Was nicht stimmt¦Was nöd stimmt
Difference between the result list and the cup standings of the FIS¦Differenz zwischen Resultatliste und Cup-Wertung der FIS¦Differänz zwüsche Resultatlischte und Cup-Wertig vo de FIS
Consequences¦Folgen¦Folge
Other jumpers with points in the cup standings that do not fit their rank¦Andere Springer, deren Punkte in der Cup-Wertung nicht zum Rang passen¦Anderi Springer, wo iri Pünkt i de Cup-Wertig nöd zum Rang passed
The documents of the FIS¦Die Dokumente der FIS¦D Dokumänt vo de FIS
Day the case was found or written¦Tag, an dem der Fall gefunden oder erfasst wurde¦Tag, wo de Fall gfunde oder erfasst worde isch
Next check¦Nächste Prüfung¦Nächschti Prüefig
Day we look at it again; found by the comparison: also with every update¦Tag, an dem wir wieder nachschauen; beim Vergleich gefundene Fälle auch bei jedem Update¦Tag, wo mir wider nachelueged; bim Vergliich gfundeni Fäll au bi jedem Update
Only admins see these buttons¦Nur Admins sehen diese Knöpfe¦Nur Admins gsehnd die Chnöpf
Every update compares the final ranks of the result lists with the cup standings of the FIS (individual competitions from #/#)¦Jedes Update vergleicht die Schlussränge der Resultatlisten mit den Cup-Wertungen der FIS (Einzelwettkämpfe ab #/#)¦Jedes Update vergliicht d Schlussräng vo de Resultatlischte mit de Cup-Wertige vo de FIS (Einzelwettkämpf ab #/#)
Our lists show the points of the cup standings unchanged; ⚠ marks the place¦Unsere Listen zeigen die Punkte der Cup-Wertung unverändert; ⚠ markiert die Stelle¦Öiseri Lischte zeiged d Pünkt vo de Cup-Wertig unveränderet; ⚠ markiert d Stell
A case is solved by itself when the cup standings match the result list again¦Ein Fall gilt von selbst als gelöst, sobald die Cup-Wertung wieder mit der Resultatliste übereinstimmt¦En Fall gilt vo sälber als glööst, sobald d Cup-Wertig wider mit de Resultatlischte überiistimmt
How was it solved?¦Wie wurde es gelöst?¦Wie isch es glööst worde?
Codex (#JP#)¦Codex (#JP#)
FIS code of the jumper¦FIS-Code des Springers¦FIS-Code vom Springer
Really delete?¦Wirklich löschen?¦Würkli lösche?
FIS result lists and FIS cup standings, compared by every update¦Resultatlisten und Cup-Wertungen der FIS, von jedem Update verglichen¦Resultatlischte und Cup-Wertige vo de FIS, vo jedem Update vergliche
The day of the next check is not a date.¦Der Tag der nächsten Prüfung ist kein Datum.¦De Tag vo de nächschte Prüefig isch keis Datum.
This open point does not exist any more.¦Diesen offenen Punkt gibt es nicht mehr.¦De offe Punkt git's nüme.
A case and what does not match are needed.¦Es braucht den Fall und was nicht stimmt.¦Es bruucht de Fall und was nöd stimmt.
The FIS code is a number.¦Der FIS-Code ist eine Zahl.¦De FIS-Code isch e Zahl.
The codex looks like #JP#.¦Der Codex sieht so aus: #JP#.¦De Codex gseht so uus: #JP#.
Only cases written by hand can be deleted.¦Nur von Hand erfasste Fälle lassen sich löschen.¦Nur vo Hand erfassti Fäll chönd glöscht wärde.
// Lists › Judges deductions (judging.js)
Judges deductions¦Abzüge der Sprungrichter¦Abzüg vo de Sprungrichter
Style Judging Guidelines of the FIS¦Richtlinien der FIS zur Bewertung der Haltungsnoten¦Richtlinie vo de FIS zur Bewärtig vo de Haltigsnote
Style Judging Guidelines of the FIS (15.06.2024)¦Richtlinien der FIS zur Bewertung der Haltungsnoten (15.06.2024)¦Richtlinie vo de FIS zur Bewärtig vo de Haltigsnote (15.06.2024)
Each of the five judges starts at 20 and takes off points for flight, landing and outrun, in steps of 0.5¦Jeder der fünf Sprungrichter beginnt bei 20 und zieht für Flug, Landung und Ausfahrt Punkte ab, in Schritten von 0.5¦Jede vo de föif Sprungrichter fangt bi 20 aa und zieht für Flug, Landig und Uusfahrt Pünkt ab, i Schritt vo 0.5
The highest and the lowest of the five marks do not count; the other three together: at most 60 points¦Die höchste und die tiefste der fünf Noten zählen nicht; die anderen drei zusammen: höchstens 60 Punkte¦Di höchscht und di tüüfscht vo de föif Note zelled nöd; di andere drüü zäme: höchschtens 60 Pünkt
Several faults of a part add up, but never to more than its maximum¦Mehrere Fehler eines Teils werden zusammengezählt, aber nie über sein Maximum hinaus¦Mehreri Fähler vomene Teil wärded zämezellt, aber nie über sis Maximum use
Checked against:¦Verglichen mit:¦Vergliche mit:
International Competition Rules, October 2026, art. 431¦Internationales Reglement (ICR), Oktober 2026, Art. 431¦Internationals Reglemänt (ICR), Oktober 2026, Art. 431
Shortened in our own words; the PDF of the FIS is binding¦Gekürzt und in eigenen Worten; massgebend ist das PDF der FIS¦Kürzt und i eigene Wort; massgäbend isch s PDF vo de FIS
at most 5.0¦höchstens 5.0¦höchschtens 5.0
at most 7.0¦höchstens 7.0¦höchschtens 7.0
Deduction¦Abzug¦Abzug
Fault¦Fehler¦Fähler
Points off for¦Abzug für¦Abzug für
Without a fault¦Ohne Fehler¦Ohni Fähler
Points one judge takes off for this fault, depending on how large it is¦Punkte, die ein Sprungrichter für diesen Fehler abzieht, je nach Grösse¦Pünkt, wo en Sprungrichter für de Fähler abzieht, je nach Grössi
What the judge looks at¦Worauf der Sprungrichter schaut¦Uf was de Sprungrichter lueget
What counts as this fault¦Was als dieser Fehler zählt¦Was als de Fähler zellt
What it looks like without a deduction¦Wie es ohne Abzug aussieht¦Wie's ohni Abzug uusgseht
Flight¦Flug¦Flug
Landing¦Landung¦Landig
Outrun phase¦Ausfahrt¦Uusfahrt
From the takeoff to the start of the landing movement¦Vom Absprung bis zum Einleiten der Landung¦Vom Absprung bis zum Iileite vo de Landig
From the start of the landing movement until the whole weight is on the hill¦Vom Einleiten der Landung, bis das ganze Gewicht auf dem Hang ist¦Vom Iileite vo de Landig, bis s ganz Gwicht uf em Hang isch
From the landing to the fall line¦Von der Landung bis zur Sturzgrenze¦Vo de Landig bis zur Sturzgränze
Flight position¦Flugposition¦Flugposition
Body and skis do not form a dynamic flight position¦Mit Körper und Ski keine dynamische Flughaltung¦Mit Körper und Schii kei dynamischi Flughaltig
Too aggressive or too passive¦Zu aggressiv oder zu passiv¦Z aggressiv oder z passiv
No aesthetic overall impression¦Kein ästhetischer Gesamteindruck¦Kein ästhetische Gsamtiidruck
Dynamic takeoff, smooth change into an aerodynamic flight position¦Dynamischer Absprung, fliessender Übergang in eine aerodynamische Flugposition¦Dynamische Absprung, flüssige Übergang in e aerodynamischi Flugposition
Keeps the speed forwards and gets the most lift¦Behält das Tempo nach vorne und erzeugt am meisten Auftrieb¦Bhaltet s Tempo nach vorne und erzüügt am meischte Uuftriib
Balance¦Balance¦Balance
Unsteady¦Unsicher¦Unsicher
Too many or unnecessary movements of the body¦Zu viele oder unnötige Körperbewegungen¦Z vil oder unnötigi Körperbewegige
Stable flight¦Stabiler Flug¦Stabile Flug
Arms and legs¦Arme und Beine¦Ärm und Bei
Arms or legs not symmetrical¦Arme oder Beine nicht symmetrisch¦Ärm oder Bei nöd symmetrisch
Knees bent¦Knie gebeugt¦Chnü poge
Arms, legs and hips symmetrical during the whole flight¦Arme, Beine und Hüfte im ganzen Flug symmetrisch¦Ärm, Bei und Hüft im ganze Flug symmetrisch
Legs stretched¦Beine gestreckt¦Bei gstreckt
Skis¦Ski¦Schii
Skis not symmetrical (not in the same plane)¦Ski nicht symmetrisch (nicht auf einer Ebene)¦Schii nöd symmetrisch (nöd uf einere Ebeni)
Skis symmetrical¦Ski symmetrisch¦Schii symmetrisch
Approach to landing¦Landeanflug¦Landeaaflug
Knees bent too early or too much¦Knie zu früh oder zu stark gebeugt¦Chnü z früe oder z starch poge
Arms rotate¦Arme rudern¦Ärm ruedered
Upper body does not come up¦Oberkörper richtet sich nicht auf¦Oberkörper richtet sich nöd uuf
Hips too far back or too far forward¦Hüfte zu weit hinten oder zu weit vorne¦Hüft z wiit hine oder z wiit vorne
Skis not symmetrical or not brought together¦Ski nicht symmetrisch oder nicht zusammengeführt¦Schii nöd symmetrisch oder nöd zämegfüert
Knees slightly bent¦Knie leicht gebeugt¦Chnü liecht poge
Arms and legs symmetrical¦Arme und Beine symmetrisch¦Ärm und Bei symmetrisch
Upper body comes up, hips move forward¦Oberkörper richtet sich auf, Hüfte geht nach vorne¦Oberkörper richtet sich uuf, Hüft gaat füre
Skis symmetrical, brought together until parallel¦Ski symmetrisch, parallel zusammengeführt¦Schii symmetrisch, parallel zämegfüert
Telemark with faults¦Telemark mit Fehlern¦Telemark mit Fähler
Step already too large at touchdown¦Schrittstellung schon beim Aufsetzen zu gross¦Schrittstellig scho bim Uufsetze z gross
Step after touchdown too small for a full Telemark, or too large¦Schrittstellung nach dem Aufsetzen zu klein für einen vollen Telemark oder zu gross¦Schrittstellig nach em Uufsetze z chlii für en volle Telemark oder z gross
Legs too stiff: the pressure is not absorbed¦Beine zu steif: Landedruck nicht abgefedert¦Bei z stiif: Landedruck nöd abgfäderet
Upper body bent over the front foot, or the weight mostly on one foot¦Oberkörper über den vorderen Fuss gebeugt oder Gewicht vor allem auf einem Fuss¦Oberkörper über de vorder Fuess poge oder Gwicht vor allem uf eim Fuess
Telemark not held long enough¦Telemark nicht lange genug gehalten¦Telemark nöd lang gnueg ghalte
Small step just before or at touchdown¦Leichte Schrittstellung kurz vor oder beim Aufsetzen¦Liechti Schrittstellig churz vor oder bim Uufsetze
Then a larger step to the full Telemark: about the length of a foot, knees clearly bent¦Dann grösser bis zum vollen Telemark: etwa eine Fusslänge, Knie deutlich gebeugt¦Dänn grösser bis zum volle Telemark: öppe e Fuesslängi, Chnü dütlich poge
Upper body upright, weight equal on both feet¦Oberkörper aufrecht, Gewicht gleichmässig auf beiden Füssen¦Oberkörper uufrächt, Gwicht gliichmässig uf beidne Füess
Held long enough to show full control¦Lange genug gehalten, um volle Kontrolle zu zeigen¦Lang gnueg ghalte, zum volli Kontrolle zeige
No Telemark¦Kein Telemark¦Kein Telemark
Feet parallel at touchdown¦Füsse beim Aufsetzen parallel¦Füess bim Uufsetze parallel
Also when the step comes afterwards (too late)¦Auch wenn die Schrittstellung erst danach kommt (zu spät)¦Au wänn d Schrittstellig erscht nachher chunt (z spaat)
Instead of the deduction for a Telemark with faults¦Statt des Abzugs für einen Telemark mit Fehlern¦Statt em Abzug für en Telemark mit Fähler
It stays at 3.0 with:¦Es bleibt bei 3.0 mit:¦Es bliibt bi 3.0 mit:
Knees bent only a little to absorb the pressure¦Knie nur leicht gebeugt, um den Druck abzufedern¦Chnü nur liecht poge, zum de Druck abfädere
Upper body upright, quickly up again¦Oberkörper aufrecht, schnell wieder oben¦Oberkörper uufrächt, schnäll wider obe
Arms, legs and hips¦Arme, Beine und Hüfte¦Ärm, Bei und Hüft
Used to keep the balance¦Zum Halten des Gleichgewichts gebraucht¦Zum s Gliichgwicht halte bruucht
Arms not symmetrical after the landing¦Arme nach der Landung nicht symmetrisch¦Ärm nach de Landig nöd symmetrisch
Upper body or hips too far forward or back¦Oberkörper oder Hüfte zu weit vorne oder hinten¦Oberkörper oder Hüft z wiit vorne oder hine
Squat, above all without a Telemark: the deeper and longer, the more¦Hocke, vor allem ohne Telemark: je tiefer und länger, desto mehr¦Hocki, vor allem ohni Telemark: je tüüfer und länger, desto meh
Calm and symmetrical, up again after the landing¦Ruhig und symmetrisch, nach der Landung wieder aufgerichtet¦Rueig und symmetrisch, nach de Landig wider uufgrichtet
Not parallel at or after touchdown¦Beim oder nach dem Aufsetzen nicht parallel¦Bim oder nach em Uufsetze nöd parallel
Do not touch down at the same time¦Setzen nicht gleichzeitig auf¦Setzed nöd gliichziitig uuf
More than two ski widths apart¦Mehr als zwei Skibreiten auseinander¦Meh als zwei Schiibreitene usenand
One or both skis on edge¦Ein oder beide Ski aufgekantet¦Ein oder beid Schii uufkantet
Skis further apart than the step is long¦Skiabstand grösser als die Schrittstellung¦Schiiabstand grösser als d Schrittstellig
Parallel, at most two ski widths apart¦Parallel, höchstens zwei Skibreiten auseinander¦Parallel, höchschtens zwei Schiibreitene usenand
Flat on the hill¦Vollflächig aufgesetzt¦Vollflächig uufgsetzt
Minor faults¦Leichte Fehler¦Liechti Fähler
Unsteady for a short time¦Kurze Zeit unsicher¦Churzi Ziit unsicher
Skis not flat or not parallel¦Ski nicht vollflächig aufgesetzt oder nicht parallel¦Schii nöd vollflächig uufgsetzt oder nöd parallel
Slightly off the straight line down¦Leicht neben der Fall-Linie (nicht geradeaus)¦Liecht näbet de Fall-Linie (nöd graduus)
Body not upright before braking¦Körper vor dem Bremsen nicht aufgerichtet¦Körper vor em Brämse nöd uufgrichtet
Up from the landing, body almost upright, knees slightly bent¦Nach der Landung aufgerichtet, Körper fast senkrecht, Knie leicht gebeugt¦Nach de Landig uufgrichtet, Körper fascht sänkrächt, Chnü liecht poge
Straight down the middle of the hill¦Geradeaus der Fall-Linie nach¦Graduus de Fall-Linie naa
Skis parallel, at most two ski widths apart, or in a snowplough¦Ski parallel, höchstens zwei Skibreiten auseinander, oder im Schneepflug¦Schii parallel, höchschtens zwei Schiibreitene usenand, oder im Schneepflueg
Weight equal on both skis¦Gewicht gleichmässig auf beiden Ski¦Gwicht gliichmässig uf beidne Schii
Arms and legs relaxed until past the fall line¦Arme und Beine entspannt bis über die Sturzgrenze¦Ärm und Bei entspannt bis über d Sturzgränze
Significant faults¦Deutliche Fehler¦Dütlichi Fähler
Clearly unsteady or out of balance¦Deutlich unsicher oder aus dem Gleichgewicht¦Dütlich unsicher oder us em Gliichgwicht
Far off the straight line down¦Weit neben der Fall-Linie¦Wiit näbet de Fall-Linie
Major faults¦Schwere Fehler¦Schwääri Fähler
Very unsteady, or danger of a fall before or at the fall line¦Sehr unsicher oder Sturzgefahr vor oder an der Sturzgrenze¦Sehr unsicher oder Sturzgfaar vor oder a de Sturzgränze
One hand touches the hill or a ski (landing or outrun)¦Eine Hand berührt den Hang oder einen Ski (Landung oder Ausfahrt)¦E Hand berüert de Hang oder en Schii (Landig oder Uusfahrt)
Loss of control¦Kontrollverlust¦Kontrollverluscht
Both hands, the back or the bottom touch the hill or the skis (landing or outrun)¦Beide Hände, Rücken oder Gesäss berühren den Hang oder die Ski (Landung oder Ausfahrt)¦Beid Händ, Rugge oder Gsäss berüered de Hang oder d Schii (Landig oder Uusfahrt)
Fall¦Sturz¦Sturz
Fall before or on the fall line¦Sturz vor oder auf der Sturzgrenze¦Sturz vor oder uf de Sturzgränze
// Lists › Rankings (all_rankings.py)
Rankings¦Rankings¦Rankings
Rank in the ranking the list is sorted by¦Rang in der Rangliste, nach der sortiert ist¦Rang i de Ranglischte, wo dernaa sortiert isch
SJELO: how strong a jumper is now¦SJELO: wie stark ein Springer jetzt ist¦SJELO: wie starch en Springer jetzt isch
SJP52: points of the last 52 weeks¦SJP52: Punkte der letzten 52 Wochen¦SJP52: Pünkt vo de letschte 52 Wuche
World Cup standings¦Weltcup-Stand¦Wältcup-Stand
World Ranking List: World Cup and Grand Prix of 7 periods, the running one up to this day¦World Ranking List: Weltcup und Grand Prix von 7 Perioden, die laufende bis zu diesem Tag¦World Ranking List: Wältcup und Grand Prix vo 7 Periode, di laufend bis zu dem Tag
Grand Prix standings¦Grand-Prix-Stand¦Grand-Prix-Stand
Continental Cup standings, summer and winter (women: ICOC)¦Continental-Cup-Stand, Sommer und Winter (Frauen: ICOC)¦Continental-Cup-Stand, Summer und Winter (Fraue: ICOC)
Continental Cup standings, winter only (women: ICOC)¦Continental-Cup-Stand, nur Winter (Frauen: ICOC)¦Continental-Cup-Stand, nume Winter (Fraue: ICOC)
Continental Ranking List: Continental Cup of 7 periods, the running one up to this day (women: ICRL)¦Continental Ranking List: Continental Cup von 7 Perioden, die laufende bis zu diesem Tag (Frauen: ICRL)¦Continental Ranking List: Continental Cup vo 7 Periode, di laufend bis zu dem Tag (Fraue: ICRL)
FIS Cup standings¦FIS-Cup-Stand¦FIS-Cup-Stand
FESA Alpencup standings¦Stand im FESA Alpencup¦Stand im FESA Alpencup
{}: rank by SJELO among the jumpers born in # or later¦{}: Rang nach SJELO unter den Springern mit Jahrgang # oder jünger¦{}: Rang nach SJELO under de Springer mit Jahrgang # oder jünger
Points and rank (Rk) in every ranking as it stood on this day: each Sunday or the last update (‹ › or the keys ← →)¦Punkte und Rang (Rk) in jeder Rangliste, wie sie an diesem Tag stand: jeder Sonntag oder das letzte Update (‹ › oder die Tasten ← →)¦Pünkt und Rang (Rk) i jedere Ranglischte, wie si a dem Tag gstande isch: jede Sunntig oder s letschte Update (‹ › oder d Taschte ← →)
Click a head: sort by this ranking¦Klick auf einen Kopf: nach dieser Rangliste sortieren¦Klick uf en Chopf: nach dere Ranglischte sortiere
Cups: the season of the day with the competitions held up to then; before the first competition of a season the final standings of the season before (the season stands below the name)¦Cups: die Saison des Tages mit den Wettkämpfen bis dahin; vor dem ersten Wettkampf einer Saison der Schlussstand der Saison davor (die Saison steht unter dem Namen)¦Cups: d Saison vom Tag mit de Wettkämpf bis dänn; vor em erschte Wettkampf vonere Saison de Schlussstand vo de Saison devor (d Saison staat under em Name)
U23 to U16: the rank by SJELO among the jumpers of this age; below the name: born in this year or later (as the FIS counts it)¦U23 bis U16: der Rang nach SJELO unter den Springern dieses Alters; unter dem Namen: ab diesem Jahrgang (wie die FIS zählt)¦U23 bis U16: de Rang nach SJELO under de Springer vo dem Alter; under em Name: ab dem Jahrgang (wie d FIS zellt)
Name of the jumper¦Name des Springers¦Name vom Springer
// SwissSki selection guidelines (swiss-ski.js)
SwissSki selection guidelines squads¦SwissSki Selektionsrichtlinien Kader¦SwissSki Selektionsrichtlinie Kader
SwissSki selection guidelines World Championships¦SwissSki Selektionsrichtlinien WM¦SwissSki Selektionsrichtlinie WM
SwissSki selection guidelines JWSC¦SwissSki Selektionsrichtlinien JWM¦SwissSki Selektionsrichtlinie JWM
squads 2027/28¦Kader 2027/28¦Kader 2027/28
SwissSki squad status¦SwissSki Kaderstatus¦SwissSki Kaderstatus
Swiss Olympic Card (ski jumping)¦Swiss Olympic Card (Skispringen)¦Swiss Olympic Card (Skispringe)
SwissSki selection guidelines Ski Flying World Championships¦SwissSki Selektionsrichtlinien Skiflug-WM¦SwissSki Selektionsrichtlinie Skiflug-WM
SwissSki selection guidelines Olympic Winter Games¦SwissSki Selektionsrichtlinien Olympische Winterspiele¦SwissSki Selektionsrichtlinie Olympischi Winterspiel
SwissSki selection guidelines youth games (EYOF, YOG)¦SwissSki Selektionsrichtlinien Jugendspiele (EYOF, YOG)¦SwissSki Selektionsrichtlinie Jugendspiel (EYOF, YOG)
results from {} to {}¦Resultate vom {} bis {}¦Resultat vom {} bis {}
JWSC¦JWM¦JWM
OWG / WSC¦OWS / WM¦OWS / WM
overall¦Gesamtwertung¦Gsamtwertig
team¦Team¦Team
team / mixed¦Team / Mixed¦Team / Mixed
mixed¦Mixed¦Mixed
in winter¦im Winter¦im Winter
met¦erfüllt¦erfüllt
met as it stands now¦nach heutigem Stand erfüllt¦nach hütigem Stand erfüllt
met in part¦teilweise erfüllt¦teilwiis erfüllt
#/# met in part¦#/# teilweise erfüllt¦#/# teilwiis erfüllt
met (#/#)¦erfüllt (#/#)¦erfüllt (#/#)
met as it stands now (#/#)¦nach heutigem Stand erfüllt (#/#)¦nach hütigem Stand erfüllt (#/#)
met in part (#/#)¦teilweise erfüllt (#/#)¦teilwiis erfüllt (#/#)
Further results:¦Weitere Resultate:¦Wiiteri Resultat:
At most one result of the summer counts¦Höchstens ein Resultat vom Sommer zählt¦Höchschtens eis Resultat vom Summer zellt
National team¦Nationalmannschaft¦Nationalmannschaft
A squad¦A-Kader¦A-Kader
B squad¦B-Kader¦B-Kader
C squad¦C-Kader¦C-Kader
Squad 26/27¦Kader 26/27¦Kader 26/27
Squad of the season 2026/27 (selection of 15.04.2026)¦Kader der Saison 2026/27 (Selektion vom 15.04.2026)¦Kader vo de Saison 2026/27 (Selektion vom 15.04.2026)
Highest squad with a criterion met; ◔ as the overall standings stand now¦Höchstes Kader mit einem erfüllten Kriterium; ◔ nach heutigem Stand der Gesamtwertungen¦Höchschts Kader mit emene erfüllte Kriterium; ◔ nach hütigem Stand vo de Gsamtwertige
as the overall standings stand now¦nach heutigem Stand der Gesamtwertungen¦nach hütigem Stand vo de Gsamtwertige
✓ at least one criterion is met¦✓ mindestens ein Kriterium ist erfüllt¦✓ mindeschtens eis Kriterium isch erfüllt
Criterion of the guidelines; one is enough¦Kriterium der Richtlinien; eines genügt¦Kriterium vo de Richtlinie; eis gnüegt
No jumper meets a criterion yet.¦Noch erfüllt niemand ein Kriterium.¦No erfüllt niemer es Kriterium.
One criterion of a squad is enough¦Ein Kriterium eines Kaders genügt¦Eis Kriterium vomene Kader gnüegt
One criterion is enough¦Ein Kriterium genügt¦Eis Kriterium gnüegt
Overall standings count at the end of the season; until then they are shown as they stand now¦Gesamtwertungen zählen am Ende der Saison; bis dahin gilt hier der heutige Stand¦Gsamtwertige zelled am Änd vo de Saison; bis dänn gilt da de hütig Stand
National team: medal winners of the Olympics and World Championships stay for two years if they are in the top 30 of the World Cup overall¦Nationalmannschaft: Wer an Olympia oder WM eine Medaille gewinnt, bleibt zwei Jahre drin, sofern in den Top 30 des Gesamtweltcups¦Nationalmannschaft: Wer a Olympia oder WM e Medaille günnt, bliibt zwei Jahr dine, sofern i de Top 30 vom Gsamtwältcup
Several results of the Continental Cup, FIS Cup or Alpencup in one criterion: at most one of them from the summer¦Mehrere Resultate im Continental Cup, FIS Cup oder Alpencup in einem Kriterium: höchstens eines davon vom Sommer¦Mehreri Resultat im Continental Cup, FIS Cup oder Alpencup i eim Kriterium: höchschtens eis devo vom Summer
C squad: only for jumpers worth supporting; their development counts too¦C-Kader: nur für Förderungswürdige; die Leistungsentwicklung zählt mit¦C-Kader: nume für Förderigswürdigi; d Leischtigsentwicklig zellt mit
At most # women and # men; at most # per event¦Höchstens # Frauen und # Männer; pro Wettkampf höchstens #¦Höchschtens # Fraue und # Manne; pro Wettkampf höchschtens #
Results of January and February count more¦Resultate vom Januar und Februar zählen stärker¦Resultat vom Januar und Februar zelled stärcher
Selection: men #, women #¦Selektion: Männer #, Frauen #¦Selektion: Manne #, Fraue #
Selection: #¦Selektion: #¦Selektion: #
The guidelines say «until the beginning of February»: here until #¦In den Richtlinien steht «bis Anfang Februar»: hier bis #¦I de Richtlinie staht «bis Aafang Februar»: da bis #
Born # to #¦Jahrgänge # bis #¦Jahrgäng # bis #
Teams¦Teams¦Teams
Women team¦Team Frauen¦Team Fraue
Men team¦Team Männer¦Team Manne
# with a criterion met, at least # needed¦# mit erfülltem Kriterium, nötig sind mindestens #¦# mit erfülltem Kriterium, nötig sind mindeschtens #
at least # of each needed¦nötig sind je mindestens #¦nötig sind je mindeschtens #
best World Cup team result (Top 8 needed)¦bestes Teamresultat im Weltcup (nötig: Top 8)¦beschts Teamresultat im Wältcup (nötig: Top 8)
Selection guidelines of Swiss-Ski (PDF)¦Selektionsrichtlinien von Swiss-Ski (PDF)¦Selektionsrichtlinie vo Swiss-Ski (PDF)
Meeting a criterion is no selection: the selection committee decides¦Ein erfülltes Kriterium ist keine Selektion: Es entscheidet die Selektionskommission¦Es erfüllts Kriterium isch kei Selektion: Es entscheidet d Selektionskommission
A better rank counts too: a 5th place also for «2× 9–15»¦Ein besserer Rang zählt auch: ein 5. Platz auch für «2× 9–15»¦En bessere Rang zellt au: en 5. Platz au für «2× 9–15»
Summer: until the end of October; winter: from the end of October¦Sommer: bis Ende Oktober; Winter: ab Ende Oktober¦Summer: bis Ändi Oktober; Winter: ab Ändi Oktober
Not in our data: Ski Flying World Championships and ski flying overall standings¦Nicht in unseren Daten: Skiflug-WM und Skiflug-Gesamtwertung¦Nöd i eusne Date: Skiflug-WM und Skiflug-Gsamtwertig
// ---------- event: SJELO
Result against the SJELO¦Resultat gegenüber dem SJELO¦Resultat gägenüber em SJELO
dot: SJELO before the event (list of {}) · column: to the SJELO that belongs to his place in this field (5th = the 5th best SJELO)¦Punkt: SJELO vor dem Anlass (Liste vom {}) · Säule: bis zum SJELO, das zu seinem Rang in diesem Feld gehört (5. = das fünftbeste SJELO)¦Punkt: SJELO vor em Aalass (Lischte vom {}) · Süüle: bis zum SJELO, wo zu sim Rang i dem Fäld ghört (5. = s füftbescht SJELO)
better than expected¦besser als erwartet¦besser als erwartet
worse¦schlechter¦schlächter
click a jumper: pick him¦Springer anklicken: hervorheben¦Springer aaklicke: füreheebe
below: rank by SJELO · name · rank¦unten: Rang nach SJELO · Name · Rang¦unde: Rang nach SJELO · Name · Rang
of those with SJELO¦von denen mit SJELO¦vo dene mit SJELO
without SJELO, left out¦ohne SJELO, weggelassen¦ohni SJELO, wägglaa
No individual competition with a result yet.¦Noch kein Einzelwettkampf mit Resultat.¦No kei Einzelwettkampf mit Resultat.
dot: SJELO before the event · bar: to the SJELO that belongs to his place in this field¦Punkt: SJELO vor dem Anlass · Balken: bis zum SJELO, das zu seinem Rang in diesem Feld gehört¦Punkt: SJELO vor em Aalass · Balke: bis zum SJELO, wo zu sim Rang i dem Fäld ghört
From his SJELO to the SJELO that belongs to his place in this field (5th = the 5th best SJELO); number: difference¦Von seinem SJELO bis zum SJELO, das zu seinem Rang in diesem Feld gehört (5. = das fünftbeste SJELO); Zahl: Differenz¦Vo sim SJELO bis zum SJELO, wo zu sim Rang i dem Fäld ghört (5. = s füftbescht SJELO); Zahl: Differänz
// ---------- event: team
Team¦Team
Compared with¦Verglichen mit¦Vergliche mit
30th¦Rang 30¦Rang 30
mean of the best 10 of the round¦Mittel der besten 10 des Durchgangs¦Mittel vo de beschte 10 vom Durchgang
mean of the places 28 to 32 of the round¦Mittel der Plätze 28 bis 32 des Durchgangs¦Mittel vo de Plätz 28 bis 32 vom Durchgang
Field strength, places and cards¦Feldstärke, Startplätze und Karten¦Fäldstärchi, Startplätz und Charte
What stands out¦Auffälliges¦Was uffallt
Nothing special.¦Nichts Besonderes.¦Nüt Bsunders.
Where are the metres?¦Wo liegen die Meter?¦Wo sind d Meter?
DGW over the rounds¦DGW über die Durchgänge¦DGW über d Durchgäng
DGW of the best four, behind the best nation in m¦DGW der besten vier, Rückstand auf die beste Nation in m¦DGW vo de beschte vier, Rückstand uf di bescht Nation in m
bands: DGW of the ranks¦Bänder: DGW der Ränge¦Bänder: DGW vo de Räng
click lines, balls or names to compare them (again: release)¦Linien, Kugeln oder Namen anklicken zum Vergleichen (nochmals: loslassen)¦Linie, Chugele oder Näme aaklicke zum Vergliiche (nomal: loslaa)
rank of the round¦Rang im Durchgang¦Rang im Durchgang
speed ± gate trend in km/h¦Speed ± Gate-Trend in km/h¦Speed ± Gate-Trend in km/h
Speed ± gate trend {} km/h¦Speed ± Gate-Trend {} km/h¦Speed ± Gate-Trend {} km/h
Rank # / #¦Rang # / #¦Rang # / #
Exp.¦Erw.¦Erw.
Wind and gate are taken out¦Wind und Gate sind ausgeglichen¦Wind und Gate sind usgliche
Jump: the rest, take-off, flight and equipment together¦Sprung: der Rest, Absprung, Flug und Material zusammen¦Sprung: de Rescht, Absprung, Flug und Material zäme
1 km/h = # m: estimated from the gates of this event¦1 km/h = # m: geschätzt aus den Gates dieses Anlasses¦1 km/h = # m: gschätzt us de Gates vo dem Aalass
1 km/h = # m: usual for this hill size, no usable value from the gates here¦1 km/h = # m: üblich für diese Schanzengrösse, die Gates geben hier keinen brauchbaren Wert¦1 km/h = # m: üeblich für die Schanzegrössi, d Gates gänd da kein bruuchbare Wärt
Not enough jumpers or values for this comparison.¦Zu wenig Springer oder Werte für diesen Vergleich.¦Z wenig Springer oder Wärt für dä Vergliich.
No DGW in the rounds shown.¦Kein DGW in den gezeigten Durchgängen.¦Kei DGW i de zeigte Durchgäng.
Choose your team with the star ★ at the top right: a nation or myTeam.¦Team mit dem Stern ★ oben rechts wählen: eine Nation oder myTeam.¦Team mit em Stern ★ obe rächts wähle: e Nation oder myTeam.
No jumper of your team in this event.¦Kein Springer deines Teams an diesem Anlass.¦Kei Springer vo dim Team a dem Aalass.
Place expected: by SJELO before the event (list of {}) in the start list of the qualification¦Erwarteter Platz: nach SJELO vor dem Anlass (Liste vom {}) in der Startliste der Quali¦Erwartete Platz: nach SJELO vor em Aalass (Lischte vom {}) i de Startlischte vo de Quali
Place expected: by SJELO before the event in the start list of the qualification¦Erwarteter Platz: nach SJELO vor dem Anlass in der Startliste der Quali¦Erwartete Platz: nach SJELO vor em Aalass i de Startlischte vo de Quali
Place expected: by SJELO before the event (list of {}) in the start list of the #st round¦Erwarteter Platz: nach SJELO vor dem Anlass (Liste vom {}) in der Startliste des #. Durchgangs¦Erwartete Platz: nach SJELO vor em Aalass (Lischte vom {}) i de Startlischte vom #. Durchgang
Place expected: by SJELO before the event in the start list of the #st round¦Erwarteter Platz: nach SJELO vor dem Anlass in der Startliste des #. Durchgangs¦Erwartete Platz: nach SJELO vor em Aalass i de Startlischte vom #. Durchgang
Place expected: by SJELO before the event (list of {}) among the jumpers of the last round¦Erwarteter Platz: nach SJELO vor dem Anlass (Liste vom {}) unter den Springern des letzten Durchgangs¦Erwartete Platz: nach SJELO vor em Aalass (Lischte vom {}) under de Springer vom letschte Durchgang
Place expected: by SJELO before the event among the jumpers of the last round¦Erwarteter Platz: nach SJELO vor dem Anlass unter den Springern des letzten Durchgangs¦Erwartete Platz: nach SJELO vor em Aalass under de Springer vom letschte Durchgang
Final rank of the competition; ▲▼ places better or worse than expected (from 3 places on)¦Schlussrang des Wettkampfs; ▲▼ Plätze besser oder schlechter als erwartet (ab 3 Plätzen)¦Schlussrang vom Wettkampf; ▲▼ Plätz besser oder schlächter als erwartet (ab 3 Plätz)
{}: missed the final round by # points¦{}: Finaldurchgang um # Punkte verpasst¦{}: Finaldurchgang um # Pünkt verpasst
better than expected: {} instead of #.¦besser als erwartet: {} statt #.¦besser als erwartet: {} statt #.
worse than expected: {} instead of #.¦schlechter als erwartet: {} statt #.¦schlächter als erwartet: {} statt #.
{}: # m more from the jump than {}, at the same speed¦{}: # m mehr aus dem Sprung als {}, bei gleichem Speed¦{}: # m meh us em Sprung als {}, bi gliichem Speed
{}: # m less from the jump than {}, at the same speed¦{}: # m weniger aus dem Sprung als {}, bei gleichem Speed¦{}: # m weniger us em Sprung als {}, bi gliichem Speed
speed # km/h below the gate trend, costs about # m¦Speed # km/h unter dem Gate-Trend, kostet rund # m¦Speed # km/h under em Gate-Trend, choschtet rund # m
speed # km/h above the gate trend, brings about # m¦Speed # km/h über dem Gate-Trend, bringt rund # m¦Speed # km/h über em Gate-Trend, bringt rund # m
Mean of the team¦Mittel des Teams¦Mittel vom Team
speed # km/h below the gate trend, # of # jumpers: rather skis or wax¦Speed # km/h unter dem Gate-Trend, # von # Springern: eher Ski oder Wachs¦Speed # km/h under em Gate-Trend, # vo # Springer: ehner Ski oder Wachs
only {} is slow ({} km/h), the others are not: rather the inrun¦nur {} ist langsam ({} km/h), die anderen nicht: eher die Anfahrt¦nur {} isch langsam ({} km/h), die andere nöd: ehner d Aafahrt
judges points # lower than usual at this distance¦Noten # Punkte tiefer als bei dieser Weite üblich¦Note # Pünkt tüüfer als bi dere Wiiti üeblich
training clearly better than the competition: # m¦Training klar besser als Wettkampf: # m¦Training klar besser als Wettkampf: # m
competition clearly better than the training: # m¦Wettkampf klar besser als Training: # m¦Wettkampf klar besser als Training: # m
good wind luck: about {} m per jump¦gutes Windglück: rund {} m pro Sprung¦guets Windglück: rund {} m pro Sprung
bad wind luck: about {} m per jump¦schlechtes Windglück: rund {} m pro Sprung¦schlächts Windglück: rund {} m pro Sprung
+: the wind helped more than the compensation took¦+: der Wind half mehr, als die Kompensation abzog¦+: de Wind hät meh ghulfe, als d Kompensation abzoge hät
Form¦Form¦Form
starting places, cards, selection¦Startplätze, Karten, Selektion¦Startplätz, Charte, Selektion
± 4 weeks¦± 4 Wochen¦± 4 Wuche
This period¦Diese Periode¦Die Periode
Next period¦Nächste Periode¦Nächschti Periode
World Cup or Continental Cup and nation¦Weltcup oder Continental Cup und Nation¦Weltcup oder Continental Cup und Nation
Starting places valid in the period of the event¦Startplätze, gültig in der Periode des Anlasses¦Startplätz, gültig i de Periode vom Aalass
Starting places of the next period, from the list as it stands at the end of this period or today¦Startplätze der nächsten Periode, nach der Liste am Ende dieser Periode oder von heute¦Startplätz vo de nächschte Periode, nach de Lischte am Änd vo dere Periode oder vo hüt
Last in the list¦Letzter in der Liste¦Letschte i de Lischte
The last jumper of the nation in the list and his points ahead of the first one outside¦Der letzte Springer der Nation in der Liste und sein Vorsprung in Punkten auf den ersten ausserhalb¦De letscht Springer vo de Nation i de Lischte und sin Vorsprung i Pünkt uf de erscht usserhalb
Next one, points missing¦Nächster, fehlende Punkte¦Nächschte, fehlendi Pünkt
The next jumper of the nation and the points he lacks for a place; –: the nation has its most places from the list, or nobody with points¦Der nächste Springer der Nation und die Punkte, die ihm für einen Platz fehlen; –: die Nation hat schon die meisten Plätze aus der Liste, oder niemand hat Punkte¦De nächscht Springer vo de Nation und d Pünkt, wo ihm für en Platz fehled; –: d Nation hät scho di meischte Plätz us de Lischte, oder niemert hät Pünkt
quota cut from a red card¦Quotenkürzung wegen einer roten Karte¦Quotechürzig wäge ere rote Charte
No open card.¦Keine offene Karte.¦Kei offeni Charte.
yellow card, open until {}: the next one is red¦gelbe Karte, offen bis {}: die nächste ist rot¦gäli Charte, offe bis {}: di nächscht isch rot
red card, valid until {}¦rote Karte, gültig bis {}¦roti Charte, gültig bis {}
red card, not yet in the list of the FIS, valid until {}¦rote Karte, noch nicht in der Liste der FIS, gültig bis {}¦roti Charte, no nöd i de Lischte vo de FIS, gültig bis {}
suspended, may start again from {}¦gesperrt, startberechtigt wieder ab {}¦gsperrt, startberächtigt wider ab {}
in part¦teilweise¦teilwiis
SJELO on the last day of the event¦SJELO am letzten Tag des Anlasses¦SJELO am letschte Tag vom Aalass
Jumper by jumper¦Springer für Springer¦Springer für Springer
in 4 weeks¦in 4 Wochen¦i 4 Wuche
Speed of the inrun compared with the usual one from the same gate. Trend: the level of the round (median) and km/h per gate from all rounds of the event. + green: faster. Mean: over his rounds.¦Geschwindigkeit in der Anlaufspur, verglichen mit dem Üblichen vom gleichen Gate. Trend: Niveau des Durchgangs (Median) und km/h pro Gate aus allen Durchgängen des Anlasses. + grün: schneller. Mittel: über seine Durchgänge.¦Gschwindigkeit i de Aalaufspur, vergliche mit em Üebliche vom gliiche Gate. Trend: Niveau vom Durchgang (Median) und km/h pro Gate us allne Durchgäng vom Aalass. + grüen: schnäller. Mittel: über sini Durchgäng.
How many metres the wind gave (+) or cost (−) him after the compensation, against the median of the round. (his wind − median) × metres per m/s of this event + (his wind points − median) ÷ meter value. An estimate.¦Wie viele Meter ihm der Wind nach der Kompensation gebracht (+) oder gekostet (−) hat, gegenüber dem Median des Durchgangs. (sein Wind − Median) × Meter pro m/s dieses Anlasses + (seine Windpunkte − Median) ÷ Meterwert. Eine Schätzung.¦Wie vill Meter dass ihm de Wind nach de Kompensation bracht (+) oder kostet (−) hät, gägenüber em Median vom Durchgang. (sin Wind − Median) × Meter pro m/s vo dem Aalass + (sini Windpünkt − Median) ÷ Meterwärt. E Schätzig.
Distance corrected for gate and wind: distance + (gate points + wind points) ÷ meter value. So jumps with another gate and wind can be compared. Red line: the DGW; pink: judges points in metres.¦Weite, korrigiert um Gate und Wind: Weite + (Gate-Punkte + Windpunkte) ÷ Meterwert. So sind Sprünge mit anderem Gate und Wind vergleichbar. Rote Linie: die DGW; rosa: Haltungspunkte in Metern.¦Wiiti, korrigiert um Gate und Wind: Wiiti + (Gate-Pünkt + Windpünkt) ÷ Meterwärt. So sind Sprüng mit anderem Gate und Wind vergliichbar. Roti Linie: d DGW; rosa: Haltigspünkt i Meter.
His judges points minus the usual ones at this distance. Trend: line through the judges points of all jumpers over the distance, per round. + green: better marks than usual. Bold: his judges points.¦Seine Haltungspunkte minus das Übliche bei dieser Weite. Trend: Linie durch die Haltungspunkte aller Springer über der Weite, pro Durchgang. + grün: bessere Noten als üblich. Fett: seine Haltungspunkte.¦Sini Haltigspünkt minus s Üebliche bi dere Wiiti. Trend: Linie dur d Haltigspünkt vo allne Springer über de Wiiti, pro Durchgang. + grüen: besseri Note als üeblich. Fett: sini Haltigspünkt.
Ski Jump Elo: the strength now, from comparing all jumpers in pairs in every round of qualification and competition. 100 more: about 64 % chance to be ahead. Rounds 4 weeks of jumping ago count half. A list every Sunday and on the last day of the event.¦Ski Jump Elo: die aktuelle Stärke, aus dem Vergleich aller Springer paarweise in jedem Durchgang von Quali und Wettkampf. 100 mehr: etwa 64 % Chance, vorne zu sein. Durchgänge vor 4 Springwochen zählen halb. Eine Liste jeden Sonntag und am letzten Tag des Anlasses.¦Ski Jump Elo: di aktuell Stärchi, us em Vergliich vo allne Springer paarwiis i jedem Durchgang vo Quali und Wettkampf. 100 meh: öppe 64 % Chance, vorne z sii. Durchgäng vor 4 Springwuche zelled halb. E Lischte jede Sunntig und am letschte Tag vom Aalass.
Ski Jump Points: the sum of his points of the competitions of the last 52 weeks. Points of a competition: by rank (win = 100) × field strength.¦Ski Jump Points: die Summe seiner Punkte aus den Wettkämpfen der letzten 52 Wochen. Punkte eines Wettkampfs: nach Rang (Sieg = 100) × Feldstärke.¦Ski Jump Points: d Summe vo sine Pünkt us de Wettkämpf vo de letschte 52 Wuche. Pünkt vomene Wettkampf: nach Rang (Siig = 100) × Fäldstärchi.
last 10 weeks¦letzte 10 Wochen¦letschti 10 Wuche
Median wind of # others, gate #¦Medianwind von # anderen, Gate #¦Medianwind vo # andere, Gate #
25 to 75 %¦25 bis 75 %¦25 bis 75 %
Others with this gate¦Andere mit diesem Gate¦Anderi mit dem Gate
His wind in m/s: + green headwind, − red tailwind. On the left the gate he jumped from. Black line: the median of the other jumpers with the same gate in the round; grey: half of them (25 to 75 %).¦Sein Wind in m/s: + grün Aufwind, − rot Rückenwind. Links das Gate, von dem er sprang. Schwarzer Strich: der Median der anderen Springer mit dem gleichen Gate im Durchgang; grau: die Hälfte von ihnen (25 bis 75 %).¦Sin Wind in m/s: + grüen Ufwind, − rot Ruggewind. Links s Gate, vo dem er gsprunge isch. Schwarze Strich: de Median vo de andere Springer mit em gliiche Gate im Durchgang; grau: d Hälfti vo ine (25 bis 75 %).
Not rated in these weeks.¦In diesen Wochen nicht eingestuft.¦I dene Wuche nöd iigstuft.
No jumps.¦Keine Sprünge.¦Kei Sprüng.
judges: the points and ± the usual at this distance in the round¦Noten: die Punkte und ± das Übliche bei dieser Weite im Durchgang¦Note: d Pünkt und ± s Üebliche bi dere Wiiti im Durchgang
Speed ± trend [km/h]¦Speed ± Trend [km/h]¦Speed ± Trend [km/h]
Judges points ± trend¦Noten ± Trend¦Note ± Trend
Judges ± trend¦Noten ± Trend¦Note ± Trend
Mean #¦Mittel #¦Mittel #
// ---------- Event: result, two jumpers, course
Course¦Verlauf¦Verlauf
Course of the rounds¦Verlauf der Durchgänge¦Verlauf vo de Durchgäng
in start order¦in Startreihenfolge¦i de Startreihefolg
balls: colour of the gate¦Kugeln: Farbe des Gates¦Chugle: Farb vom Gate
dashed: the jury changed the gate¦gestrichelt: die Jury hat das Gate geändert¦gstrichlet: d Jury hät s Gate gänderet
blue line: the lead at that moment¦blaue Linie: die Führung in diesem Moment¦blaui Linie: d Füehrig i dem Momänt
No qualification or competition round shown.¦Kein Durchgang der Quali oder des Wettkampfs eingeblendet.¦Kein Durchgang vo de Quali oder vom Wettkampf iiblendet.
Gate of the jury (coach requests: not a change)¦Gate der Jury (Coach Requests zählen nicht als Wechsel)¦Gate vo de Jury (Coach Requests zelled nöd als Wächsel)
Start order from – to¦Startreihenfolge von – bis¦Startreihefolg vo – bis
Jumps with this gate¦Sprünge mit diesem Gate¦Sprüng mit dem Gate
Median wind of these jumps in m/s (+ headwind, − tailwind)¦Medianwind dieser Sprünge in m/s (+ Aufwind, − Rückenwind)¦Medianwind vo dene Sprüng i m/s (+ Ufwind, − Ruggewind)
Median speed in km/h¦Median des Speeds in km/h¦Median vom Speed i km/h
Median distance in m¦Median der Weite in m¦Median vo de Wiiti i m
Longest¦Weiteste¦Wiitischti
Longest distance in m¦Grösste Weite in m¦Gröscht Wiiti i m
Jumps of # % of the hill size (# m) or more¦Sprünge mit # % der Hillsize (# m) oder mehr¦Sprüng mit # % vo de Hillsize (# m) oder meh
Median DGW in m: the distance corrected for gate and wind¦Median der DGW in m: die Weite, korrigiert um Gate und Wind¦Median vo de DGW i m: d Wiiti, korrigiert um Gate und Wind
No competition yet.¦Noch kein Wettkampf.¦No kein Wettkampf.
Open the results¦Resultate öffnen¦Resultat ufmache
Compare him with the first, round by round¦Mit dem Ersten vergleichen, Durchgang für Durchgang¦Mit em Erschte vergliiche, Durchgang für Durchgang
Next¦Als Nächstes¦Als Nächschts
time at the place¦Ortszeit¦Ortsziit
Favourites by SJELO¦Favoriten nach SJELO¦Favorite nach SJELO
No comparison for this round.¦Für diesen Durchgang gibt es keinen Vergleich.¦Für de Durchgang gits kein Vergliich.
They have no round in common.¦Sie sind in keinem Durchgang beide gesprungen.¦Si sind i keim Durchgang beidi gsprunge.
ahead by¦vorne mit¦vorne mit
only the rounds both jumped¦nur die Durchgänge, in denen beide gesprungen sind¦nur d Durchgäng, wo beidi gsprunge sind
up: A gains, down: B gains¦nach oben: A gewinnt dazu, nach unten: B¦ufe: A gwünnt dezue, abe: B
Speed is an estimate¦Speed ist eine Schätzung¦Speed isch e Schätzig
Judges: from the list. Speed: difference to the gate trend × metres per km/h × meter value, an estimate. Jump: the rest.¦Richter: aus der Liste. Speed: Differenz zum Gate-Trend × Meter pro km/h × Meterwert, eine Schätzung. Sprung: der Rest.¦Richter: us de Lischte. Speed: Differänz zum Gate-Trend × Meter pro km/h × Meterwärt, e Schätzig. Sprung: de Räscht.
Lead of A [points]¦Vorsprung von A [Punkte]¦Vorsprung vo A [Pünkt]
lead of A¦Vorsprung von A¦Vorsprung vo A
not measured, part of the jump¦nicht gemessen, steckt im Sprung¦nöd gmässe, steckt im Sprung
Swap A and B¦A und B tauschen¦A und B tuusche
Jumper A¦Springer A¦Springer A
Jumper B¦Springer B¦Springer B
Round and jumper¦Durchgang und Springer¦Durchgang und Springer
Speed less the gate trend of the competition, in km/h¦Speed minus Gate-Trend des Wettkampfs, in km/h¦Speed minus Gate-Trend vom Wettkampf, i km/h
Distance corrected for gate and wind, in m¦Weite, korrigiert um Gate und Wind, in m¦Wiiti, korrigiert um Gate und Wind, i m
Points behind the first (total; before there is one: points of the round).¦Punkte Rückstand auf den Ersten (Total; solange es keines gibt: Punkte des Durchgangs).¦Pünkt Ruckstand uf de Erscht (Total; solang s keis git: Pünkt vom Durchgang).
Click: compare him with the first, round by round¦Klick: mit dem Ersten vergleichen, Durchgang für Durchgang¦Klick: mit em Erschte vergliiche, Durchgang für Durchgang
The same in metres: points behind ÷ meter value of the hill¦Das Gleiche in Metern: Rückstand in Punkten ÷ Meterwert der Schanze¦S Gliiche i Meter: Ruckstand i Pünkt ÷ Meterwärt vo de Schanze
Places won (▲) or lost (▼) in this round; in brackets the rank before it¦In diesem Durchgang gewonnene (▲) oder verlorene (▼) Plätze; in Klammern der Rang davor¦I dem Durchgang gwunneni (▲) oder verloreni (▼) Plätz; i Chlammere de Rang devor
Speed ±Trend: difference to the gate trend of the competition; Dist. ±Med: to the median of the same gate¦Speed ±Trend: Differenz zum Gate-Trend des Wettkampfs; Dist. ±Med: zum Median des gleichen Gates¦Speed ±Trend: Differänz zum Gate-Trend vom Wettkampf; Dist. ±Med: zum Median vom gliiche Gate
Gap: points behind the first (m: in metres, ÷ meter value); ▲▼: places won or lost in this round, in brackets the rank before it. A click on the gap compares him with the first¦Abstand: Punkte Rückstand auf den Ersten (m: in Metern, ÷ Meterwert); ▲▼: in diesem Durchgang gewonnene oder verlorene Plätze, in Klammern der Rang davor. Ein Klick auf den Abstand vergleicht ihn mit dem Ersten¦Abstand: Pünkt Ruckstand uf de Erscht (m: i Meter, ÷ Meterwärt); ▲▼: i dem Durchgang gwunneni oder verloreni Plätz, i Chlammere de Rang devor. En Klick uf de Abstand vergliicht en mit em Erschte
What the judges points did to the ranking¦Was die Haltungspunkte am Klassement ändern¦Was d Haltigspünkt am Klassemänt ändered
places against a ranking without judges points, as if everybody had the same marks; finalists and the others apart¦Plätze gegenüber einer Rangliste ohne Haltungspunkte, wie wenn alle die gleichen Noten hätten; Finalisten und die anderen getrennt¦Plätz gägenüber enere Ranglischte ohni Haltigspünkt, wie wänn all di gliiche Note hetted; Finalischte und di andere trännt
places won through the marks¦dank der Noten gewonnene Plätze¦dank de Note gwunneni Plätz
places lost¦verlorene Plätze¦verloreni Plätz
below: rank · name · rank without judges points¦unten: Rang · Name · Rang ohne Haltungspunkte¦une: Rang · Name · Rang ohni Haltigspünkt
In the final round only through the marks:¦Nur dank der Noten im Final:¦Nur dank de Note im Final:
Missed it because of the marks:¦Wegen der Noten verpasst:¦Wäge de Note verpasst:
Rank without judges points¦Rang ohne Haltungspunkte¦Rang ohni Haltigspünkt
Against the median of his group¦Gegenüber dem Median seiner Gruppe¦Gägenüber em Median vo sinere Gruppe
No individual competition with judges points yet.¦Noch kein Einzelwettkampf mit Haltungspunkten.¦No kein Einzelwettkampf mit Haltigspünkt.
How the field strength comes about¦Herleitung der Feldstärke¦Herleitig vo de Fäldstärchi
Best # of the start list¦Die besten # der Startliste¦Di beschte # vo de Startlischte
Best # of the world¦Die besten # der Welt (SJELO)¦Di beschte # vo de Wält (SJELO)
Calculation¦Rechnung¦Rächnig
Mean SJELO of the best # of the start list¦Mittleres SJELO der besten # der Startliste¦Mittlers SJELO vo de beschte # vo de Startlischte
Mean SJELO of the best # of the world¦Mittleres SJELO der besten # der Welt¦Mittlers SJELO vo de beschte # vo de Wält
100 %: the best # of the world all start. # SJELO less: 10 %.¦100 %: Die besten # der Welt starten alle. # SJELO weniger: 10 %.¦100 %: Di beschte # vo de Wält started all. # SJELO weniger: 10 %.
SJP points¦SJP-Punkte¦SJP-Pünkt
Rank 1 gets # points, each further rank # % less:¦Rang 1 gibt # Punkte, jeder weitere Rang # % weniger:¦Rang 1 git # Pünkt, jede witeri Rang # % weniger:
Who counts¦Wer zählt¦Wer zellt
# of them in the world's top #¦# davon in den Top # der Welt¦# devo i de Top # vo de Wält
# without SJELO, not counted¦# ohne SJELO, nicht gezählt¦# ohni SJELO, nöd zellt
SJELO list of {}, the Sunday before the competition¦SJELO-Liste vom {}, dem Sonntag vor dem Wettkampf¦SJELO-Lischte vom {}, em Sunntig vor em Wettkampf
World: who jumped a competition or qualification in the # weeks with jumping before, or starts here¦Welt: wer in den # Springwochen davor einen Wettkampf oder eine Quali gesprungen ist oder hier startet¦Wält: wer i de # Springwuche devor en Wettkampf oder e Quali gsprunge isch oder da startet
As good, but not active:¦Gleich gut, aber nicht aktiv:¦Gliich guet, aber nöd aktiv:
Result #¦Resultat #¦Resultat #
# competitions: # better, # worse, mean {}¦# Wettkämpfe: # besser, # schlechter, Mittel {}¦# Wettkämpf: # besser, # schlächter, Mittel {}
# rounds: # better, # worse, mean {}¦# Durchgänge: # besser, # schlechter, Mittel {}¦# Durchgäng: # besser, # schlächter, Mittel {}
dot: SJELO before the event · bar: to the SJELO that belongs to his rank in this field (5th = the 5th best SJELO)¦Punkt: SJELO vor dem Anlass · Balken: bis zum SJELO, das zu seinem Rang in diesem Feld gehört (5. = das fünftbeste SJELO)¦Punkt: SJELO vor em Aalass · Balke: bis zum SJELO, wo zu sim Rang i dem Fäld ghört (5. = s füftbescht SJELO)
No round with a SJELO before the event.¦Kein Durchgang mit einem SJELO vor dem Anlass.¦Kein Durchgang mit eme SJELO vor em Aalass.
Rank of the round; result: final rank of the competition¦Rang des Durchgangs; Resultat: Schlussrang des Wettkampfs¦Rang vom Durchgang; Resultat: Schlussrang vom Wettkampf
Places better (▲) or worse (▼) than expected¦Plätze besser (▲) oder schlechter (▼) als erwartet¦Plätz besser (▲) oder schlächter (▼) als erwartet
The SJELO that belongs to his place: 5th = the 5th best SJELO of the field¦Das SJELO, das zu seinem Platz gehört: 5. = das fünftbeste SJELO des Feldes¦S SJELO, wo zu sim Platz ghört: 5. = s füftbescht SJELO vom Fäld
That SJELO less his own before the event¦Dieses SJELO minus sein eigenes vor dem Anlass¦Das SJELO minus sis eigene vor em Aalass
Round of the event; «=»: the result of a competition¦Durchgang des Anlasses; «=»: das Resultat eines Wettkampfs¦Durchgang vom Aalass; «=»: s Resultat vomene Wettkampf
SJELO: dot his own before the event, bar to the one that belongs to his rank¦SJELO: Punkt = sein eigenes vor dem Anlass, Balken bis zu dem, das zu seinem Rang gehört¦SJELO: Punkt = sis eigene vor em Aalass, Balke bis zu dem, wo zu sim Rang ghört
Rank in the SJELO list; who is not active has a rank there too, but does not count here¦Rang in der SJELO-Liste; wer nicht aktiv ist, hat dort auch einen Rang, zählt hier aber nicht¦Rang i de SJELO-Lischte; wer nöd aktiv isch, hät det au en Rang, zellt da aber nöd
Place by SJELO among the # who count here¦Platz nach SJELO unter den #, die hier zählen¦Platz nach SJELO under de #, wo da zelled
The place his SJELO stands for in the field of the competition; in the #nd round also with those who missed it: he beat them in the #st. Without those disqualified or without a SJELO¦Der Platz, für den sein SJELO im Feld des Wettkampfs steht; im #. Durchgang auch mit denen, die ihn verpassten: Er hat sie im #. geschlagen. Ohne Disqualifizierte und ohne die ohne SJELO¦De Platz, wo sis SJELO im Fäld vom Wettkampf defür staht; im #. Durchgang au mit dene, wo en verpasst händ: Er hät si im #. gschlage. Ohni Disqualifizierti und ohni die ohni SJELO
Over time¦Verlauf¦Verlauf
SJELO, weekly¦SJELO, wöchentlich¦SJELO, wüchentlich
column per competition: from the SJELO before the event to the one that belongs to his final rank¦Säule pro Wettkampf: vom SJELO vor dem Anlass bis zu dem, das zu seinem Schlussrang gehört¦Süüle pro Wettkampf: vom SJELO vor em Aalass bis zu dem, wo zu sim Schlussrang ghört
Rank over time¦Rang im Verlauf¦Rang im Verlauf
SJELO and SJP52 rank over time¦SJELO- und SJP52-Rang im Verlauf¦SJELO- und SJP52-Rang im Verlauf
column per competition: from the SJELO rank before the event to the one that belongs to his final rank¦Säule pro Wettkampf: vom SJELO-Rang vor dem Anlass bis zu dem, der zu seinem Schlussrang gehört¦Süüle pro Wettkampf: vom SJELO-Rang vor em Aalass bis zu dem, wo zu sim Schlussrang ghört
The others of the start list (not in the mean)¦Die übrigen der Startliste (nicht im Mittel)¦Die übrige vo de Startlischte (nöd im Mittel)
No SJELO yet.¦Noch kein SJELO.¦No kei SJELO.
upright lines: end of a World Cup period¦senkrechte Linien: Ende einer Weltcup-Periode¦senkrächti Linie: Ändi vonere Wältcup-Periode
Influence¦Einfluss¦Iifluss
What the wind did¦Was der Wind bewirkte¦Was de Wind bewürkt hät
metres won by the wind alone¦Meter gewonnen, nur durch den Wind¦Meter gwunne, nume dur de Wind
metres lost¦Meter verloren¦Meter verlore
what is left after the wind points¦was nach den Windpunkten übrig bleibt¦was nach de Windpünkt übrig bliibt
each against the median of the round¦jeweils gegenüber dem Median des Durchgangs¦jewiils gegenüber em Median vom Durchgang
By influence¦Nach Einfluss¦Nach Iifluss
calm¦ruhig¦ruhig
usual¦normal¦normal
unsettled¦unruhig¦unruhig
very unsettled¦sehr unruhig¦sehr unruhig
ranks ±#¦Ränge ±#¦Räng ±#
More unsettled than # % of all rounds¦Unruhiger als # % aller Durchgänge¦Unruhiger als # % vo allne Durchgäng
Calmer than # % of all rounds¦Ruhiger als # % aller Durchgänge¦Ruhiger als # % vo allne Durchgäng
Click: the chart of this round¦Klick: die Grafik dieses Durchgangs¦Klick: d Grafik vo dem Durchgang
Variation [m/s]¦Schwankung [m/s]¦Schwankig [m/s]
Jump to jump [m/s]¦Sprung zu Sprung [m/s]¦Sprung zu Sprung [m/s]
most¦höchstens¦höchschtens
σ against all rounds since 2018, all cups: calm = the calmest quarter, unsettled = the top quarter, very unsettled = the top tenth.¦σ verglichen mit allen Durchgängen seit 2018, alle Cups: ruhig = das ruhigste Viertel, unruhig = das oberste Viertel, sehr unruhig = das oberste Zehntel.¦σ vergliche mit allne Durchgäng sit 2018, alli Cups: ruhig = s ruhigste Viertel, unruhig = s oberschte Viertel, sehr unruhig = s oberschte Zähntel.
How far the wind spreads in the whole round (standard deviation). Line: lowest to highest wind; box: average ± σ; black: median; dashed: no wind.¦Wie stark der Wind im ganzen Durchgang streut (Standardabweichung). Linie: tiefster bis höchster Wind; Balken: Durchschnitt ± σ; schwarz: Median; gestrichelt: kein Wind.¦Wie starch de Wind im ganze Durchgang streut (Standardabwiichig). Linie: tüüfschte bis höchschte Wind; Balke: Durchschnitt ± σ; schwarz: Median; gstrichlet: kei Wind.
Median change from one jumper to the next. Large = gusts; small beside a large σ = the wind turned slowly.¦Median der Änderung von einem Springer zum nächsten. Gross = Böen; klein neben einem grossen σ = der Wind drehte langsam.¦Median vo de Änderig vo eim Springer zum nächschte. Gross = Böe; chlii näb eme grosse σ = de Wind hät langsam dräit.
Places between the ranking of the round with and without the wind points: dark the average, light the most.¦Plätze zwischen der Rangliste des Durchgangs mit und ohne Windpunkte: dunkel der Durchschnitt, hell die meisten.¦Plätz zwüsched de Ranglischte vom Durchgang mit und ohni Windpünkt: dunkel de Durchschnitt, hell di meischte.
Variation σ¦Schwankung σ¦Schwankig σ
Jump to jump¦Sprung zu Sprung¦Sprung zu Sprung
Ranks moved¦Ränge verschoben¦Räng verschobe
σ of the wind: # m/s¦σ des Winds: # m/s¦σ vom Wind: # m/s
The wind points moved a jumper by # places on average¦Die Windpunkte verschoben einen Springer um durchschnittlich # Plätze¦D Windpünkt händ en Springer um durchschnittlich # Plätz verschobe
Click: Wind · Influence¦Klick: Wind · Einfluss¦Klick: Wind · Iifluss
No round with wind and points shown.¦Kein Durchgang mit Wind und Punkten eingeblendet.¦Kein Durchgang mit Wind und Pünkt iiblendet.
Too few jumps to compare or almost the same wind for all: no metres.¦Zu wenige vergleichbare Sprünge oder fast gleicher Wind für alle: keine Meter.¦Z wenig verglichbari Sprüng oder fasch gliiche Wind für alli: kei Meter.
Median of the round¦Median des Durchgangs¦Median vom Durchgang
Metres¦Meter¦Meter
Metres by the wind alone¦Meter nur durch den Wind¦Meter nume dur de Wind
Left after the wind points¦Übrig nach den Windpunkten¦Übrig nach de Windpünkt
Rank by the points¦Rang nach Punkten¦Rang nach Pünkt
Rank without the wind points¦Rang ohne Windpunkte¦Rang ohni Windpünkt
`);
