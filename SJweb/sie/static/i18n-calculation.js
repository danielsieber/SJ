// Lists › SJELO + SJP52 Calculation in German and Swiss German (English: ELO_INFO in ranking-views.js; change all three).
I18N.blocks = { calculation: { de: `
<div class="elo-info">
<section><h4>Schnell</h4>
<p><b>SJELO</b> (Ski Jump Elo): Jeder Sprung ist ein kleines Duell gegen alle anderen im gleichen Durchgang. Wer vor jemandem landet, nimmt
ihm Punkte ab, wer dahinter landet, gibt welche ab. Einen starken Springer zu schlagen bringt viel, einen schwachen wenig.
Alte Sprünge zählen immer weniger. SJELO sagt: <i>Wie stark ist er gerade jetzt?</i></p>
<p><b>SJP52</b> (Ski Jump Points über 52 Wochen): wie die Golf-Weltrangliste. Jeder Wettkampf gibt Punkte nach Rang (SJP), ein starkes Feld mehr als ein
schwaches: ein Weltcupsieg gegen alle Besten 100 Punkte, ein Sieg im Continental Cup vielleicht 30. Die Liste ist die Summe der
letzten 52 Wochen. SJP52 sagt: <i>Was hat er in einem Jahr erreicht, und gegen wen?</i></p>
<p class="elo-info-sum">SJELO misst die Stärke aus allen Duellen; SJP52 zählt Resultate, gewichtet mit der Stärke des Feldes.</p>
</section>
<section><h4>Im Detail</h4>
<p><b>SJELO</b></p>
<ul>
<li><b>Welche Sprünge</b>: jeder Quali- und Wettkampfdurchgang aller Cups (WC, GP, COC, FC, AC) auf Schanzen ab HS 85 (Normal-, Gross- und
Flugschanzen); Training und Probe nicht. Die letzten 52 Wochen vor dem Tag der Liste.</li>
<li><b>Paare</b>: In jedem Durchgang wird jeder Springer mit jedem anderen verglichen. Die Punktedifferenz macht daraus einen <i>weichen</i>
Sieg: 1 Punkt Vorsprung ist kaum mehr als ein Unentschieden, 20 Punkte sind fast ein voller Sieg. Eine glückliche Böe entscheidet nicht alles.</li>
<li><b>Alterung</b>: Das Gewicht eines Durchgangs halbiert sich alle 4 Springwochen. Wochen ohne Springen zählen nicht, in der
Frühlingspause verblasst also nichts.</li>
<li><b>Eine Skala für alle Cups</b>: Springer, die sich nie trafen, werden über jene verglichen, die beide getroffen haben. So stehen ein COC-Springer
und ein Weltcup-Springer auf der gleichen Skala. Eine Gruppe, die noch niemanden sonst getroffen hat (der Alpencup zu Beginn einer Saison),
wird nicht eingestuft, bis jemand sie verbindet.</li>
<li><b>Schachskala</b>: 400 mehr bedeutet 10 : 1 pro Sprung. 1500 hat, wer auf Platz 200 der Liste steht (Männer) oder auf Platz 80 (Frauen).</li>
</ul>
<p><b>SJP52</b></p>
<ol>
<li><b>Feldstärke</b>: pro Wettkampf das mittlere SJELO der besten 30 der Startliste der Quali
(also auch wer dort ausschied; ohne Quali: des 1. Durchgangs), verglichen mit den besten 30 der Welt in
der gleichen SJELO-Liste. Zur Welt gehört nur, wer in den letzten 10 Springwochen gestartet ist (keine Verletzten).</li>
<li><b>SJP für den Sieg</b>: 100, wenn die besten 30 der Welt alle starten; je 600 SJELO weniger im Feld teilen durch 10.
Weltcup Männer meist 80–99, COC etwa 30.</li>
<li><b>SJP pro Rang</b>: jeder Rang 8 % weniger als der davor: 10. 47 % des Siegers, 30. 9 %, 50. 1.7 %.</li>
<li><b>Liste SJP52</b>: die <i>Summe</i> der SJP aller Wettkämpfe von 52 Wochen, alle voll. Ein Wettkampf ersetzt einen des gleichen Cups in der
gleichen Woche vor einem Jahr, egal wo: Engelberg 2026 tritt an die Stelle von Engelberg 2025. Über den Sommer verblasst nichts,
und ein schwacher Grand Prix kostet nie Punkte. Die Kehrseite: Wer oft startet, sammelt mehr, wer verletzt war, hat weniger.</li>
</ol>
<p>SJP52 ist unsere eigene Liste: nicht die Weltrangliste (WRL) der FIS und nicht die Weltcup-Punkte.</p>
</section>
<section><h4>Für Mathematiker</h4>
<p><b>SJELO = Bradley-Terry auf weichen Resultaten</b></p>
<ul>
<li><b>Weicher Sieg</b> von i über j im Durchgang r mit den Punkten x<sub>i</sub>, x<sub>j</sub>:
s<sub>ij</sub> = Φ((x<sub>i</sub> − x<sub>j</sub>) / (σ√2)), σ ≈ 12.7 Punkte, die Standardabweichung eines Sprungs aus dem
linearen Modell <i>Punkte = Springer + Durchgang</i>. Also s<sub>ij</sub> = P(i vor j), wenn beide Sprünge normalverteilt
um ihre Stärke streuen.</li>
<li><b>Gewichte</b>: w<sub>r</sub> = 0.5<sup>a<sub>r</sub> / h</sup>, Halbwertszeit h = 4, das Alter a<sub>r</sub> nur in
Springwochen gezählt.</li>
<li><b>Modell</b>: P(i vor j) = 1 / (1 + e<sup>−(θ<sub>i</sub> − θ<sub>j</sub>)</sup>); die θ maximieren die
gewichtete Log-Likelihood mit den s<sub>ij</sub> als Zielwerten (Kreuzentropie mit weichen Labels). Der Vergleichsgraph ist
zusammenhängend, darum sind auch Paare bestimmt, die sich nie trafen.</li>
<li><b>SJELO</b> = 1500 + (400 / ln 10) · (θ − θ<sub>Platz 200</sub>) bei den Männern, θ<sub>Platz 80</sub> bei den Frauen, mit ± Standardfehler; eingestuft ab 25 gewichteten Vergleichen.</li>
<li><b>Matrix</b>: zieht die beobachteten Paare zum Modell hin: P<sub>ij</sub> = (W<sub>ij</sub> + K · P<sub>Modell</sub>)
/ (N<sub>ij</sub> + K), K = 10.</li>
<li><b>Parameter</b> aus einem Rückblick-Test seit 07.2023: Jede Liste sagt die Paare der Wettkämpfe der nächsten 8 Wochen voraus
(Log-Loss, Anteil richtig); etwa 77 % der Paare richtig (Männer).</li>
</ul>
<p><b>SJP52 = Summe mit einem Feldfaktor</b></p>
<ul>
<li><b>Feldfaktor</b> des Wettkampfs e, gegen die SJELO-Liste L vom Sonntag vor dem Wettkampf (alle Sprünge bis und mit diesem Tag):
Abstand<sub>e</sub> = mittleres SJELO (Top 30 Starter) − mittleres SJELO (Top 30 Aktive von L), f<sub>e</sub> = 10<sup>Abstand<sub>e</sub> / 600</sup> ≤ 1.
Die gleiche Liste ist wichtig: Das ganze SJELO-Niveau sinkt über den Sommer; mit dem absoluten SJELO gab das gleiche Feld im
November weniger Punkte als im März.</li>
<li><b>SJP</b>: p<sub>e</sub>(Rang) = 100 · f<sub>e</sub> · 0.92<sup>Rang − 1</sup>.</li>
<li><b>Liste</b>: G = Σ p<sub>e</sub> über die Wettkämpfe von 52 Kalenderwochen (Montag bis Sonntag), p<sub>e</sub> in ganzen Punkten. In der
laufenden Woche ersetzt der k-te Wettkampf eines Cups den k-ten der gleichen Woche vor einem Jahr. G wächst mit der Zahl der Starts.</li>
<li><b>Eigenschaften</b>: im Rückblick-Test bei der Vorhersage von Paaren etwas schwächer als SJELO (74 % gegen 77 %), aber mit weniger
Rangwechseln von Woche zu Woche (Top 50 der Männer 0.7 Plätze, SJELO 1.5) und ohne Statistik erklärbar: Es belohnt Resultate, nicht die Stärke dahinter.</li>
</ul>
</section>
<section><h4>Verglichen mit den Originalen</h4>
<p><b>SJELO und Schach-Elo</b>. Gleich: die Skala (400 mehr = 10 : 1) und die logistische Kurve.</p>
<table class="elo-info-table"><thead><tr><th></th><th>Schach-Elo</th><th>SJELO</th></tr></thead><tbody>
<tr><td>Berechnung</td><td>ein Schritt nach jeder Partie: neu = alt + K · (Resultat − Erwartung)</td><td>die ganze Liste jedes Mal neu geschätzt aus allen Durchgängen des Zeitraums</td></tr>
<tr><td>Reihenfolge</td><td>zählt: die gleichen Partien in anderer Reihenfolge geben andere Zahlen</td><td>spielt keine Rolle</td></tr>
<tr><td>Resultat</td><td>Sieg, Remis, Niederlage (1, ½, 0)</td><td>weicher Sieg aus der Punktedifferenz</td></tr>
<tr><td>Gegner</td><td>einer pro Partie</td><td>alle im Durchgang: 50 Springer = 49 Duelle pro Sprung</td></tr>
<tr><td>Vergessen</td><td>nie; alte Partien verblassen nur, weil spätere sie überschreiben</td><td>mit Absicht: Halbwertszeit 4 Springwochen</td></tr>
<tr><td>Eine Pause</td><td>die Zahl bleibt eingefroren, auch über Jahre</td><td>wer nicht springt, verliert Gewicht und fällt aus der Liste</td></tr>
<tr><td>Mitte der Skala</td><td>driftet über die Jahre</td><td>Platz 200 (Frauen 80) immer 1500</td></tr>
</tbody></table>
<p class="elo-info-sum">Schach-Elo ist ein laufendes Konto; SJELO eine Momentaufnahme, aus den letzten Monaten neu geschätzt.</p>
<p><b>SJP52 und die Golf-Weltrangliste (OWGR)</b>. Gleich: Punkte nach Rang, mehr bei starkem Feld.
Die volle Summe über ein Jahr ist die Idee aus dem Tennis (ATP).</p>
<table class="elo-info-table"><thead><tr><th></th><th>OWGR (Golf)</th><th>SJP52</th></tr></thead><tbody>
<tr><td>Zeitraum</td><td>2 Jahre, etwa die ersten 13 Wochen voll</td><td>52 Wochen, alle voll</td></tr>
<tr><td>Liste</td><td>Durchschnitt, geteilt durch mindestens etwa 40, höchstens etwa 52 Turniere</td><td>Summe aller Wettkämpfe</td></tr>
<tr><td>Feldstärke</td><td>aus der eigenen Rangliste, über das ganze Feld</td><td>aus SJELO: die besten 30 Starter gegen die besten 30 der Welt</td></tr>
<tr><td>Höchstens für einen Sieg</td><td>ein Major gibt mehr als 100</td><td>100, wenn die besten 30 der Welt alle starten</td></tr>
</tbody></table>
<p class="elo-info-sum">Der Hauptunterschied: Die OWGR misst das Feld mit sich selbst; SJP52 misst es mit SJELO, einem Massstab,
der nicht selbst die Resultate belohnt.</p>
</section>
</div>`, gsw: `
<div class="elo-info">
<section><h4>Schnäll</h4>
<p><b>SJELO</b> (Ski Jump Elo): Jede Sprung isch es chliises Duell gäge alli andere im gliiche Durchgang. Wer vor öpperem landet, nimmt
em Pünkt ab, wer dehinder landet, git weli ab. En starche Springer schlah bringt vill, en schwache wenig.
Alti Sprüng zelled immer weniger. SJELO seit: <i>Wie starch isch er grad jetzt?</i></p>
<p><b>SJP52</b> (Ski Jump Points über 52 Wuche): wie d Golf-Wältranglischte. Jede Wettkampf git Pünkt nach Rang (SJP), es starchs Fäld meh als es
schwachs: en Wältcupsiig gäge alli Beschte 100 Pünkt, en Siig im Continental Cup villicht 30. D Lischte isch d Summe vo de
letschte 52 Wuche. SJP52 seit: <i>Was hät er imene Jahr erreicht, und gäge wer?</i></p>
<p class="elo-info-sum">SJELO misst d Stärchi us allne Duell; SJP52 zellt Resultat, gwichtet mit de Stärchi vom Fäld.</p>
</section>
<section><h4>Im Detail</h4>
<p><b>SJELO</b></p>
<ul>
<li><b>Weli Sprüng</b>: jede Quali- und Wettkampfdurchgang vo allne Cups (WC, GP, COC, FC, AC) uf Schanze ab HS 85 (Normal-, Gross- und
Flugschanze); Training und Prob nöd. Di letschte 52 Wuche vor em Tag vo de Lischte.</li>
<li><b>Paar</b>: I jedem Durchgang wird jede Springer mit jedem andere vergliche. D Punktedifferänz macht drus en <i>weiche</i>
Siig: 1 Punkt Vorsprung isch chuum meh als es Unentschide, 20 Pünkt sind fascht en volle Siig. E glücklichi Böe entscheidet nöd alles.</li>
<li><b>Alterig</b>: S Gwicht vomene Durchgang halbiert sich all 4 Springwuche. Wuche ohni Springe zelled nöd, i de
Früeligspause verblasst also nüt.</li>
<li><b>Ei Skala für alli Cups</b>: Springer, wo sich nie troffe händ, wärded über die vergliche, wo beidi troffe händ. So stönd en COC-Springer
und en Wältcup-Springer uf de gliiche Skala. E Gruppe, wo na niemer anders troffe hät (de Alpecup am Aafang vonere Saison),
wird nöd iigstuft, bis öpper si verbindet.</li>
<li><b>Schachskala</b>: 400 meh heisst 10 : 1 pro Sprung. 1500 hät, wer uf Platz 200 vo de Lischte staht (Manne) oder uf Platz 80 (Fraue).</li>
</ul>
<p><b>SJP52</b></p>
<ol>
<li><b>Fäldstärchi</b>: pro Wettkampf s mittlere SJELO vo de beschte 30 vo de Startlischte vo de Quali
(also au wer det usgschiden isch; ohni Quali: vom 1. Durchgang), vergliche mit de beschte 30 vo de Wält i
de gliiche SJELO-Lischte. Zur Wält ghört nume, wer i de letschte 10 Springwuche gstartet isch (kei Verletzti).</li>
<li><b>SJP für de Siig</b>: 100, wänn di beschte 30 vo de Wält alli started; je 600 SJELO weniger im Fäld teiled dur 10.
Wältcup Manne meischtens 80–99, COC öppe 30.</li>
<li><b>SJP pro Rang</b>: jede Rang 8 % weniger als dä devor: 10. 47 % vom Sieger, 30. 9 %, 50. 1.7 %.</li>
<li><b>Lischte SJP52</b>: d <i>Summe</i> vo de SJP vo allne Wettkämpf vo 52 Wuche, alli voll. En Wettkampf ersetzt eine vom gliiche Cup i de
gliiche Wuche vor eme Jahr, egal wo: Engelberg 2026 chunnt a d Stell vo Engelberg 2025. Über de Summer verblasst nüt,
und en schwache Grand Prix choschtet nie Pünkt. D Cheersiite: Wer vil startet, sammlet meh, wer verletzt gsi isch, hät weniger.</li>
</ol>
<p>SJP52 isch öisi eigeti Lischte: nöd d Wältranglischte (WRL) vo de FIS und nöd d Wältcup-Pünkt.</p>
</section>
<section><h4>Für Mathematiker</h4>
<p><b>SJELO = Bradley-Terry uf weiche Resultat</b></p>
<ul>
<li><b>Weiche Siig</b> vo i über j im Durchgang r mit de Pünkt x<sub>i</sub>, x<sub>j</sub>:
s<sub>ij</sub> = Φ((x<sub>i</sub> − x<sub>j</sub>) / (σ√2)), σ ≈ 12.7 Pünkt, d Standardabwiichig vomene Sprung us em
lineare Modäll <i>Pünkt = Springer + Durchgang</i>. Also s<sub>ij</sub> = P(i vor j), wänn beidi Sprüng normalverteilt
um iri Stärchi streued.</li>
<li><b>Gwicht</b>: w<sub>r</sub> = 0.5<sup>a<sub>r</sub> / h</sup>, Halbwärtsziit h = 4, s Alter a<sub>r</sub> nume i
Springwuche zellt.</li>
<li><b>Modäll</b>: P(i vor j) = 1 / (1 + e<sup>−(θ<sub>i</sub> − θ<sub>j</sub>)</sup>); d θ maximiered di
gwichtet Log-Likelihood mit de s<sub>ij</sub> als Ziilwärt (Chrüüzentropie mit weiche Labels). De Vergliichsgraph hanget
zäme, drum sind au Paar bestimmt, wo sich nie troffe händ.</li>
<li><b>SJELO</b> = 1500 + (400 / ln 10) · (θ − θ<sub>Platz 200</sub>) bi de Manne, θ<sub>Platz 80</sub> bi de Fraue, mit ± Standardfähler; iigstuft ab 25 gwichtete Vergliich.</li>
<li><b>Matrix</b>: zieht di beobachtete Paar zum Modäll ane: P<sub>ij</sub> = (W<sub>ij</sub> + K · P<sub>Modäll</sub>)
/ (N<sub>ij</sub> + K), K = 10.</li>
<li><b>Parameter</b> us eme Ruckblick-Tescht sit 07.2023: Jedi Lischte seit d Paar vo de Wettkämpf vo de nöchschte 8 Wuche voruus
(Log-Loss, Aateil richtig); öppe 77 % vo de Paar richtig (Manne).</li>
</ul>
<p><b>SJP52 = Summe mit eme Fäldfaktor</b></p>
<ul>
<li><b>Fäldfaktor</b> vom Wettkampf e, gäge d SJELO-Lischte L vom Sunntig vor em Wettkampf (alli Sprüng bis und mit dem Tag):
Abstand<sub>e</sub> = mittlers SJELO (Top 30 Starter) − mittlers SJELO (Top 30 Aktivi vo L), f<sub>e</sub> = 10<sup>Abstand<sub>e</sub> / 600</sup> ≤ 1.
Di gliich Lischte isch wichtig: S ganze SJELO-Niveau sinkt über de Summer; mit em absolute SJELO hät s gliiche Fäld im
Novämber weniger Pünkt ggä als im März.</li>
<li><b>SJP</b>: p<sub>e</sub>(Rang) = 100 · f<sub>e</sub> · 0.92<sup>Rang − 1</sup>.</li>
<li><b>Lischte</b>: G = Σ p<sub>e</sub> über d Wettkämpf vo 52 Kaländerwuche (Mäntig bis Sunntig), p<sub>e</sub> i ganze Pünkt. I de
laufende Wuche ersetzt de k-ti Wettkampf vomene Cup de k-ti vo de gliiche Wuche vor eme Jahr. G wachst mit de Zahl vo de Starts.</li>
<li><b>Eigeschafte</b>: im Ruckblick-Tescht bi de Vorhersag vo Paar öppis schwächer als SJELO (74 % gäge 77 %), aber mit weniger
Rangwächsel vo Wuche zu Wuche (Top 50 vo de Manne 0.7 Plätz, SJELO 1.5) und ohni Statistik erchlärbar: Es belohnt Resultat, nöd d Stärchi dehinder.</li>
</ul>
</section>
<section><h4>Vergliche mit de Original</h4>
<p><b>SJELO und Schach-Elo</b>. Gliich: d Skala (400 meh = 10 : 1) und di logistisch Kurve.</p>
<table class="elo-info-table"><thead><tr><th></th><th>Schach-Elo</th><th>SJELO</th></tr></thead><tbody>
<tr><td>Berächnig</td><td>en Schritt nach jedere Partie: neu = alt + K · (Resultat − Erwartig)</td><td>di ganz Lischte jedes Mal neu gschätzt us allne Durchgäng vom Ziitruum</td></tr>
<tr><td>Reihefolg</td><td>zellt: di gliiche Partie i anderer Reihefolg gänd anderi Zahle</td><td>spillt kei Rolle</td></tr>
<tr><td>Resultat</td><td>Siig, Remis, Niderlag (1, ½, 0)</td><td>weiche Siig us de Punktedifferänz</td></tr>
<tr><td>Gägner</td><td>eine pro Partie</td><td>alli im Durchgang: 50 Springer = 49 Duell pro Sprung</td></tr>
<tr><td>Vergässe</td><td>nie; alti Partie verblassed nume, wil spöteri si überschriibed</td><td>mit Absicht: Halbwärtsziit 4 Springwuche</td></tr>
<tr><td>E Pause</td><td>d Zahl blibt iigfrore, au über Jahr</td><td>wer nöd springt, verlüürt Gwicht und gheit us de Lischte</td></tr>
<tr><td>Mitti vo de Skala</td><td>driftet über d Jahr</td><td>Platz 200 (Fraue 80) immer 1500</td></tr>
</tbody></table>
<p class="elo-info-sum">Schach-Elo isch es laufends Konto; SJELO e Momäntufnahm, us de letschte Mönet neu gschätzt.</p>
<p><b>SJP52 und d Golf-Wältranglischte (OWGR)</b>. Gliich: Pünkt nach Rang, meh bi starchem Fäld.
Di voll Summe über es Jahr isch d Idee us em Tennis (ATP).</p>
<table class="elo-info-table"><thead><tr><th></th><th>OWGR (Golf)</th><th>SJP52</th></tr></thead><tbody>
<tr><td>Ziitruum</td><td>2 Jahr, öppe di erschte 13 Wuche voll</td><td>52 Wuche, alli voll</td></tr>
<tr><td>Lischte</td><td>Durchschnitt, teilt dur mindeschtens öppe 40, höchschtens öppe 52 Turnier</td><td>Summe vo allne Wettkämpf</td></tr>
<tr><td>Fäldstärchi</td><td>us de eigete Ranglischte, über s ganze Fäld</td><td>us SJELO: di beschte 30 Starter gäge di beschte 30 vo de Wält</td></tr>
<tr><td>Höchschtens für en Siig</td><td>es Major git meh als 100</td><td>100, wänn di beschte 30 vo de Wält alli started</td></tr>
</tbody></table>
<p class="elo-info-sum">De Hauptunderschiid: D OWGR misst s Fäld mit sich sälber; SJP52 misst s mit SJELO, eme Massstab,
wo nöd sälber d Resultat belohnt.</p>
</section>
</div>` } };
