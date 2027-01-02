// The heads of all tables: point at one, its tooltip says how the column is computed and where the data come from.
// One place for every page: a head with its own title (written where the table is built) keeps it and gets the
// source below; a head without one gets the text here. explainHeads runs on every change of the page.

const HEAD_SOURCES = {
  rl: "FIS result list (PDF), read by SJpdf into the database",
  rlRank: "FIS result list; where the list has no rank, SIE ranks the round by the points",
  rlHead: "head of the FIS result list (times, weather), read by SJpdf",
  rlCount: "FIS result list, counted by SIE",
  sie: "computed by SIE from the FIS result lists",
  rank: "FIS result list, ranked by SIE after the cut (DSQ in the final round from 2025/26: no rank)",
  time: "SIE: interpolated between the times printed in the FIS result list",
  standings: "FIS cup standings (PDF)",
  cupPoints: "final rank from the FIS result list, points from the FIS cup points table (1st 100 … 30th 1)",
  eqcr: "FIS result list (DSQ, NPS) and FIS Equipment Control Report (PDF)",
  cards: "FIS sanctions list (xlsx); 2025/26: SIE counts every DSQ/NPS as a card (yellow, the next one red)",
  lists: "computed by SIE from the FIS result lists with the FIS rules (cup points, periods, quotas); checked against the FIS lists",
  elo: "computed by SIE (SJELO): every competition and qualification round of the 52 weeks, pair by pair",
  sjp: "computed by SIE (SJP52): final ranks of 52 weeks × field strength from SJELO",
  fis: "FIS cup points table and SIE (SJP)",
  text: "description by SIE",
  hills: "FIS homologation certificates and SIE lists",
  documents: "documents archive of SIE (assets.fis-ski.com, web.archive.org), checked by every update",
  points: "FIS result lists and FIS cup standings, compared by every update",
  judging: "Style Judging Guidelines of the FIS (15.06.2024)",
  skis: "FIS Specifications for Competition Equipment 2026/27, table for ski length and weight",
};

const RESULTS = ".results-table:not(.crl-table), .jumper-table";
// [where (CSS selector of the table), head text or pattern, text when the head has no title (null: keep it), source,
//  optional: a pattern its own title must match (the small «Rk» columns of one section)]
const HEAD_INFO = [
  [".wind-table", /./, null, "rl"],
  [".js-table", "Round", "Round of the event; «=»: the result of a competition", "rl"],
  [".js-table", "Rank", null, "rank"],
  [".js-table", /^(Exp\.|▲▼|SJELO|Diff)$/, null, "elo"],
  [".js-table", /^\d/, "SJELO: dot his own before the event, bar to the one that belongs to his rank", "elo"],
  [".all-rankings", "Rk", null, "lists"],
  [".all-rankings", "Name", "Name of the jumper", "lists"],
  [".all-rankings", "NSA", "Nation (national ski association)", "lists"],
  [".all-rankings", /^(SJELO|U\d\d)/, null, "elo"],
  [".all-rankings", /^SJP52/, null, "sjp"],
  [".all-rankings", /^(WC|WRL|GP|COC|I?CRL|FC|AC)/, null, "standings"],
  [".judge-table", "Deduction", "Points one judge takes off for this fault, depending on how large it is", "judging"],
  [".judge-table", "Fault", "What the judge looks at", "judging"],
  [".judge-table", "Points off for", "What counts as this fault", "judging"],
  [".judge-table", "Without a fault", "What it looks like without a deduction", "judging"],
  [RESULTS, /^Rk/, null, "sie", /^(Speed rank of the same gate|Wind rank|Judges rank)/],
  // the jumps of a round (Competition › Results, Jumper › Jumps)
  [RESULTS, /^Rk(\/\d+)?$/, "Rank", "rlRank"],
  [RESULTS, "Bib", "Start number (bib)", "rl"],
  [RESULTS, "St.", null, "rlCount"],
  [RESULTS, "Name", "Name as printed in the result list", "rl"],
  [RESULTS, "NSA", "Nation (national ski association)", "rl"],
  [RESULTS, "YoB", "Year of birth", "rl"],
  [RESULTS, "Speed", null, "rl"],
  [RESULTS, "±Trend", null, "sie"],
  [RESULTS, "Dist.", null, "rl"],
  [RESULTS, "±Med", null, "sie"],
  [RESULTS, "Dpts", null, "rl"],
  [RESULTS, "Wind", null, "rl"],
  [RESULTS, "Wpts", null, "rl"],
  [RESULTS, "Gate", null, "rl"],
  [RESULTS, "Gpts", null, "rl"],
  [RESULTS, /^[A-E]$/, "Style marks of one judge (A to E), 20 at most", "rl"],
  [RESULTS, "Jpts", "Judges points: the three middle marks added (the highest and the lowest do not count)", "rl"],
  [RESULTS, "Rpts", null, "rl"],
  [RESULTS, "Rd Rk", null, "rlRank"],
  [RESULTS, "Total", null, "rl"],
  [RESULTS, /^(Gap|m|▲▼)$/, null, "sie"],
  [RESULTS, "Rank", "Final rank of the competition (rank / ranked jumpers), in the row of the jump it comes from", "rank"],
  [RESULTS, /^(Cup|WC|GP|COC|ICOC|FC|AC)$/, "Cup points of the final rank (after Total in the last competition round)", "cupPoints"],
  [".jumper-table", "SJP", null, "sjp"],
  [RESULTS, "Time", null, "time"],
  [RESULTS, "Status", null, "rl"],
  [RESULTS, "DGW", null, "sie"],
  [RESULTS, "DGW Rk", null, "sie"],
  [RESULTS, "DGW graphic", "The DGW in its parts, in metres: distance, gate, wind and judges points; one scale per table", "sie"],
  [RESULTS, "PDF", "The FIS result list of the round (opens the PDF)", "rl"],
  [RESULTS, "Round", "The round: number, type (T training, P trial, Q qualification, C competition) and name", "rl"],
  // Competition › Overview › Timeline
  [".timeline-table", "Time", "Start and end of the round", "rlHead"],
  [".timeline-table", "Temp °C", "Temperature in °C", "rlHead"],
  [".timeline-table", "Air", "Air temperature in °C", "rlHead"],
  [".timeline-table", "Track", "Track temperature in °C (empty: not measured, 0 in every round)", "rlHead"],
  [".timeline-table", /^(Hum\.|%)$/, "Humidity in %", "rlHead"],
  [".timeline-table", "Weather", "Weather", "rlHead"],
  [".timeline-table", /^(Wind m\/s|min|Ø|max)$/, "Wind of the jumps of the round in m/s (+ headwind): lowest, mean, highest", "sie"],
  [".timeline-table", /^(Gates|\d+)$/, "Jumps per gate in the round (the column: share of the round)", "rlCount"],
  [".timeline-table", "SL", null, "rl"],
  [".timeline-table", "Jumps", "Jumps in the round (without DNS and NPS)", "rlCount"],
  [".timeline-table", "Falls", "Falls (point at the number: who)", "rlCount"],
  [".timeline-table", "DNS", "Did not start (point at the number: who)", "rl"],
  [".timeline-table", "NPS", "Not permitted to start (point at the number: who)", "rl"],
  [".timeline-table", "DSQ", "Disqualified (point at the number: who)", "rl"],
  // Jumper › Hills
  [".hills-table", "Hill / year / competition / jump", "Click a row to open it: hill › years › competitions › jumps", "sie"],
  [".hills-table", "RL", null, "rl"],
  [".hills-table", "Jumps", "Jumps counted", "rlCount"],
  [".hills-table", "Events / rank", "Competitions; in the row of a competition its final rank", "rank"],
  [".hills-table", "G / W", null, "rl"],
  [".hills-table", "Ø Dist. [m]", "Mean distance in m", "sie"],
  [".hills-table", "Ø DGW [m]", "Mean DGW in m: distance + (gate points + wind points) ÷ meter value", "sie"],
  [".hills-table", /^(Ø Δ|DGW graphic)/, null, "sie"],
  // Jumper › Results › Cup points, Points › Competitions, Overview › Disqualifications
  [".cup-table", "Season", "Season", "standings"],
  [".cup-table", "Cup", "Cup", "standings"],
  [".cup-table", "Rank", "Rank in the final (or the latest) cup standing / ranked jumpers", "standings"],
  [".cup-table", "Points", "Cup points of the jumper", "standings"],
  [".cup-table", "Leader", "Cup points of the leader", "standings"],
  [".cup-table", "Events with points", "Competitions in which he scored cup points", "standings"],
  [".speed-weekends", "Weekend", "Place, cup, days and the mean of his rounds; the newest first", "sie"],
  [".speed-weekends", /.*/, "His speed less the gate trend of the competition, one column per round; +: faster than the trend", "sie"],
  [".cup-comps", "Competition", "Individual competitions (no team events), newest first", "rl"],
  [".cup-comps", "RL", "The FIS result list (opens the PDF)", "rl"],
  [".cup-comps", "Rank/of", "Final rank / ranked jumpers", "rank"],
  [".cup-comps", /.*/, "Cup points of the final rank (100 = a win); grey: only in the FIS standings", "cupPoints"],
  [".dsq-seasons", "Season", "Season (May to April) with at least one jump; green: no DSQ and no NPS", "rl"],
  [".dsq-seasons", "DSQ", "Disqualifications of the season, all rounds", "rl"],
  [".dsq-seasons", "NPS", "Not permitted to start: of the season, all rounds", "rl"],
  [".dsq-seasons", "YC", "Yellow cards of the season (cards exist from 2025/26)", "cards"],
  [".dsq-seasons", "RC", "Red cards of the season (cards exist from 2025/26)", "cards"],
  [".equipment-table", "Date", "Day of the round", "rl"],
  [".equipment-table", "What", "DSQ, NPS or a card without a DSQ", "eqcr"],
  [".equipment-table", "Event", "Competition", "rl"],
  [".equipment-table", "Round / codex", "Round and FIS codex", "rl"],
  [".equipment-table", "RL", "The FIS result list (opens the PDF)", "rl"],
  [".equipment-table", "EQCR", "The FIS Equipment Control Report (opens the PDF)", "eqcr"],
  [".equipment-table", "Card", "Yellow or red card, its window and the suspension", "cards"],
  [".equipment-table", "Reason", "Rule broken (ICR article) and the remark of the report", "eqcr"],
  // Lists › SJ Ranking
  [".tm-table", "Rk", "Rank in SJELO", "elo"],
  [".tm-table", "Last", "Day of the last counted round", "elo"],
  [".tm-table", /^(Name|NSA)$/, "Jumper and nation (number: rank in the nation)", "elo"],
  [".tm-table", /.*/, null, "elo"],
  [".golf-table", /.*/, null, "sjp"],
  [".golf-points-table", /.*/, "Points per rank: SJP when the best 30 of the world start, against the World Cup points", "fis"],
  [".tm-h2h-table", /.*/, "Chances of the two jumpers from their SJELO", "elo"],
  [".tm-meet", "Date", "Day of the round", "rl"],
  [".tm-meet", "Place", "Place of the competition", "rl"],
  [".tm-meet", "Cup", "Cup of the competition", "rl"],
  [".tm-meet", "Round", "Number of the round and its type (T training, P trial, Q qualification, C competition), as in the results", "rl"],
  [".tm-meet", "RL", "The FIS result list (opens the PDF)", "rl"],
  [".tm-meet", "Difference", null, "sie"],
  [".tm-meet", /.*/, "Round points of this jumper", "rl"],
  [".elo-info-table", /.*/, "SJELO against chess Elo", "text"],
  // Lists: cards, quotas and the cup lists
  [".cards-table, .sanctions, .cards-small, .eq-cards-table", /.*/, null, "cards"],
  [".crl-wc", "#", "Place in the quota list", "lists"],
  [".crl-wc", "Pts", "Points of the list", "lists"],
  [".crl-wc, .crl-quota, .crl-table", "Rk", "Rank in the list", "lists"],
  [".crl-wc, .crl-quota, .crl-table", "Name", "Jumper", "lists"],
  [".crl-wc, .crl-quota, .crl-table", "NSA", "Nation (number: rank in the nation)", "lists"],
  [".crl-wc, .crl-quota, .crl-table", /.*/, null, "lists"],
  [".lists-table", /.*/, null, "hills"],
  [".ski-table", /.*/, null, "skis"],
  [".team-table", "Name", "Jumper", "rl"],
  [".team-table", "Exp.", null, "elo"],
  [".team-table", /^(SJELO|± 4 weeks)/, null, "elo"],
  [".team-table", /^(WC|GP|I?COC|FC|AC|Quota|This period|Next period|Last in the list|Next one)/, null, "lists"],
  [".team-table", /.*/, null, "sie"],
  [".duel-table, .course-table", /.*/, null, "sie"],
  [".point-table, .point-follow", /.*/, null, "points"],
  [".doc-table", /.*/, null, "documents"],
];

function explainHeads(root = document) {
  root.querySelectorAll("th:not([data-src])").forEach((th) => {
    th.dataset.src = "";
    // the text without the + / − of an opening head
    const text = th.textContent.replace(/\s+/g, " ").replace(/^[+−]\s*/, "").trim();
    if (!text) return;
    const own = th.title || (th.querySelector("[title]") || {}).title || "";
    const hit = HEAD_INFO.find(([where, match, , , title]) => th.closest(where)
      && (match instanceof RegExp ? match.test(text) : match === text) && (!title || title.test(own)));
    if (!hit) return;
    const [, , about, source] = hit;
    // a title on an element inside (a rank «Rk/96»): that one gets the source
    const target = (!th.title && th.querySelector("[title]")) || th;
    const base = target.title || about || "";
    target.title = `${base}${base ? "\n\n" : ""}Source: ${HEAD_SOURCES[source] || source}`;
  });
}

(() => {
  let pending = false;
  new MutationObserver(() => {
    if (pending) return;
    pending = true;
    requestAnimationFrame(() => { pending = false; explainHeads(); });
  }).observe(document.documentElement, { childList: true, subtree: true });
})();
