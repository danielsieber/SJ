"use strict";
// Page «Lists» (state.page "rankings"): ranking lists of the FIS
// (/api/ranking, sie/rankings.py), chosen in the dropdown of the title bar (RANKING_LISTS):
//   WRL        World Ranking List: World Cup + Grand Prix points of the last 7 periods
//   WC 45/35   World Cup allocation list (top 45, women also 35 for joint events),
//              at most 5 per nation, the next one moves up; besides the places from COC and JWSC
//   WC, GP     World Cup (periods III–VII) / Grand Prix (I–II) of a season, from 0
//   CRL/ICRL   Continental Ranking List over 7 periods (men: COC quota of the next period)
//   COC all/win/sum  Continental Cup of a season: all periods, winter (III–VII), summer (I–II)
//   … Quota    one period of a cup: the best of the first 3 nations get a place
//              (COC/ICOC: in the World Cup, FC: +1 in the COC)
//   FC, AC     season standings
// A click on a column head sorts by it; «+» before a period shows its competitions.
// Loaded before app.js (uses its functions and state only when called).

// The lists in the dropdown (as for Competition and Jumper), in this order; first the men, then the women, then the
// pages for both. [key, view (cards, SJ Ranking), name men, name women (null: not for women), old short names: searched too]
const RANKING_LISTS = [
  ["rankings", "", "Rankings", "Rankings", "all overview points rank U23 U20 U18 U17 U16"],
  ["wc", "", "World Cup", "World Cup", "WC"],
  ["wc45", "", "World Cup Quota", "World Cup Quota", "WC Q 45"],
  ["wc35", "", null, "World Cup Quota 35 (joint events)", "WC Q 35"],
  ["wcu23", "", "World Cup U23", "World Cup U23", "WC U23"],
  ["wrl", "", "World Ranking List WRL", "World Ranking List WRL", ""],
  ["tournee", "", "Four Hills Tournament", "Four Hills Tournament", "Vierschanzentournee 4H Oberstdorf Garmisch Innsbruck Bischofshofen"],
  ["gp", "", "Grand Prix GP", "Grand Prix GP", ""],
  ["cocall", "", "COC", "ICOC", "Continental Cup"],
  ["cocq", "", "COC Quota WC", "ICOC Quota WC", "COC Q ICOC Q"],
  // women: the ICRL is no quota (ICOC: 8 per nation), so the name stays
  ["coc", "", "COC Quota COC (CRL)", "ICOC Ranking List ICRL", "Continental Ranking List Rangliste"],
  ["cocsum", "", "COC Summer", "ICOC Summer", "COC S ICOC S"],
  ["cocwin", "", "COC Winter", "ICOC Winter", "COC W ICOC W"],
  ["fc", "", "FIS Cup", "FIS Cup", "FC"],
  ["fcq", "", "FIS Cup Quota", null, "FC Q"],
  ["ac", "", "FESA Alpencup", "FESA Alpencup", "AC Alpen Cup"],
  ["cards", "list", "Cards List", "Cards List", "YC RC"],
  ["cards", "now", "Cards Suspended / open YC", "Cards Suspended / open YC", "RC"],
  ["cards", "timeline", "Cards Timeline", "Cards Timeline", "YC RC"],
  ["cards", "rules", "Cards Rules", "Cards Rules", "YC RC"],
  ["tournament", "elo", "SJELO", "SJELO", "SJ Ranking"],
  ["tournament", "levels", "SJELO Levels", "SJELO Levels", "SJ Ranking"],
  ["tournament", "field", "Field strength", "Field strength", "SJ Ranking"],
  ["tournament", "golf", "SJP52", "SJP52", "SJ Ranking"],
  ["tournament", "matrix", "Head to Head Matrix", "Head to Head Matrix", "SJ Ranking H2H"],
  ["tournament", "h2h", "Head to Head", "Head to Head", "SJ Ranking H2H"],
];
// without M / W: shown with both filters, after the lists of the women, in alphabetical order
const GENERAL_LISTS = [["calendar", "Calendar", "season events program schedule timeline M W"], ["documents", "Documents archive", "FIS rules quota calendar PDF"], ["fislinks", "FIS links", "documents rules"],
  ["openpoints", "Open points", "differences errors FIS standings DSQ"], ["calculation", "SJELO + SJP52 Calculation", "SJ Ranking"], ["skilength", "Ski length", "BMI"],
  ["swisssquads", "SwissSki selection guidelines squads", "Swiss-Ski Kader Selektion SUI"],
  ["swisswsc", "SwissSki selection guidelines World Championships", "Swiss-Ski WM WSC Selektion SUI Falun"],
  ["swissjwsc", "SwissSki selection guidelines JWSC", "Swiss-Ski JWM WJC Selektion SUI Otepää Junioren"],
  ["judging", "Judges deductions", "style points marks flight landing telemark outrun fall Haltungsnoten Punktrichter Sprungrichter"]]
  .sort((a, b) => I18N.tr(a[1]).localeCompare(I18N.tr(b[1])));
// the key used by the women's list, where it has one of its own
const WOMEN_KEYS = { coc: "icoc", cocq: "icocq" };
const RANKING_ITEMS = ["M", "W"].flatMap((gender) => RANKING_LISTS.filter((l) => l[gender === "M" ? 2 : 3])
  .map(([base, view, men, women, find]) => {
    const key = (gender === "W" && WOMEN_KEYS[base]) || base;
    return { id: `${gender}.${key}${view ? `.${view}` : ""}`, gender, key, view, find, text: `${gender} ${gender === "M" ? men : women}` };
  })).concat(GENERAL_LISTS.map(([key, text, find]) => ({ id: key, gender: "", key, view: "", find, text })));

// the list shown: gender, list and the view of cards / SJ Ranking
function rankingId() {
  const key = state.rankingList;
  if (GENERAL_LISTS.some(([k]) => k === key)) return key;
  const view = key === "cards" ? cardsUi().view : key === "tournament" ? tournamentSettings().view : "";
  return `${state.rankingGender}.${key}${view ? `.${view}` : ""}`;
}

// sets the state for a list of the dropdown; false: not known
function setRankingId(id) {
  id = id.replace(/^[MW]\.calendar$/, "calendar");   // one calendar per gender on 2026-12-23
  const item = RANKING_ITEMS.find((x) => x.id === id);
  if (!item) return false;
  if (item.gender) state.rankingGender = item.gender;
  state.rankingList = item.key;
  if (item.key === "cards") cardsUi().view = item.view;
  if (item.key === "tournament") { tournamentSettings().view = item.view; saveTournament(); }
  return true;
}

function selectRankingList(id) {
  if (!setRankingId(id)) return;
  renderRankingTabs();
  renderWorkspace();
  $("#workspace").scrollTo(0, 0);
}

// The dropdown: M / W filter (letters or buttons), every other word anywhere in the name or the old short name.
function filteredRankings() {
  const words = $("#search").value.toLowerCase().split(/\s+/).filter(Boolean);
  const letters = new Set(words.filter((w) => ["m", "w"].includes(w)).map((w) => w.toUpperCase()));
  const texts = words.filter((w) => !["m", "w"].includes(w));
  return RANKING_ITEMS.filter((x) => (!x.gender || (state.genders.has(x.gender) && (!letters.size || letters.has(x.gender)))) &&
    texts.every((word) => `${x.text} ${I18N.tr(x.text)} ${x.find}`.toLowerCase().includes(word)));
}

// season standings by periods: cup and periods (/api/ranking?list=cupseason)
const CUP_SEASONS = { wc: ["WC", "win"], gp: ["GP", "sum"], cocall: ["COC", "all"], cocwin: ["COC", "win"], cocsum: ["COC", "sum"] };
function rankingQuery(key, gender) {
  const sel = state.rankingSel[`${gender}.${key}`] || "";
  const [season, period] = sel.split("|");
  const when = season ? `&season=${encodeURIComponent(season)}` + (period ? `&period=${period}` : "") : "";
  switch (key) {
    case "wrl": case "wc45": return `list=wrl&top=45${when}`;
    case "wc35": return `list=wrl&top=35${when}`;
    case "coc": case "icoc": return `list=crl${when}`;
    case "cocq": return `list=period&cup=COC${when}`;
    case "icocq": return `list=period&cup=ICOC${when}`;
    case "fcq": return `list=period&cup=FC${when}`;
    case "fc": return `list=season&cup=FC${when}`;
    case "ac": return `list=season&cup=AC${when}`;
    case "cards": return `list=cards${when}`;
    case "tournee": return `list=tournee${when}`;
    case "calendar": return `list=calendar${when}`;
    case "tournament": return tournamentQuery();
    case "rankings": return `list=rankings${dayParam()}`;
    case "wcu23": return `list=cupseason&cup=WC&part=win&u23=1${when}`;
    case "wc": case "gp": case "cocall": case "cocwin": case "cocsum": {
      const [cup, part] = CUP_SEASONS[key];
      return `list=cupseason&cup=${gender === "W" && cup === "COC" ? "ICOC" : cup}&part=${part}${when}`;
    }
    default: return "list=crl";
  }
}

// No bars on this page: the dropdown of the title bar chooses the list; its name there and in the address.
function renderRankingTabs() {
  $("#tabs").replaceChildren();
  $("#subtabs").replaceChildren();
  $("#subtabs").hidden = true;
  const id = rankingId();
  const item = RANKING_ITEMS.find((x) => x.id === id);
  $("#picker-label").textContent = item ? item.text : "Choose a list …";
  history.replaceState(null, "", `#page=rankings&ranking=${id}`);
  saveSettings();
}

async function renderRankingsPage(workspace) {
  const gender = state.rankingGender;
  const key = state.rankingList;
  if (key !== "calendar" && GENERAL_LISTS.some(([k]) => k === key)) {
    workspace.replaceChildren();
    ({ fislinks: renderFisLinks, documents: renderDocuments, skilength: renderSkiLength, judging: renderJudging, openpoints: renderOpenPoints, calculation: renderCalculation,
      swisssquads: renderSwissSki, swisswsc: renderSwissSki, swissjwsc: renderSwissSki })[key](workspace);
    return;
  }
  const query = `gender=${gender}&${rankingQuery(key, gender)}`;
  if (!state.rankingData || state.rankingData.query !== query) {
    workspace.innerHTML = '<p class="placeholder">Loading …</p>';
    try {
      const data = await getJson(`/api/ranking?${query}`);
      state.rankingData = { query, data };
    } catch (error) {
      toast(`The list could not be loaded: ${error.message}`);
      return;
    }
    if (state.page !== "rankings" || state.rankingList !== key || state.rankingGender !== gender) return;
  }
  workspace.replaceChildren();
  const data = state.rankingData.data;
  if (!data.available || !data.available.length) {
    workspace.innerHTML = `<p class="placeholder">${key === "cards" ? "No cards in the database (py -m sie.sanctions, also part of every update)."
      : "No standings in the database (py -m sie.standings)."}</p>`;
    return;
  }
  if (data.kind === "crl" || data.kind === "wrl" || data.kind === "cupseason") renderWindowList(workspace, data, key);
  else if (data.kind === "period") renderPeriodList(workspace, data);
  else if (data.kind === "season") renderSeasonList(workspace, data);
  else if (data.kind === "tournee") renderTournee(workspace, data);
  else if (data.kind === "calendar") renderSeasonCalendar(workspace, data);
  else if (data.kind === "cards") {
    if (!state.regulations) await loadRegulations();   // the full article in the tooltips
    if (state.page === "rankings" && state.rankingList === key) renderCards(workspace, data);
  }
  else if (data.kind === "tournament") renderTournament(workspace, data);
  else if (data.kind === "rankings") renderAllRankings(workspace, data);
}

// ---------- shared pieces ----------

// The period after (season, period): «V 2027/28»; after VII: I of the next season.
const periodAfter = (season, period) => {
  const [s, p] = period < 7 ? [season, period + 1] : [season + 1, 1];
  return `${s}/${String(s + 1).slice(2)} ${ROMAN_NUMERALS[p - 1]}`;
};
const ROMAN_NUMERALS = ["I", "II", "III", "IV", "V", "VI", "VII"];
const seasonShort = (season) => `${String(season).slice(2)}/${String(season + 1).slice(2)}`;
const seasonFull = (season) => `${season}/${String(season + 1).slice(2)}`;   // periods: «2026/27 III»
// «Lahti, FIN (HS100)» -> «Lahti»; «2026-12-08» -> «08.12.»
const shortPlace = (place) => String(place || "").split(",")[0].replace(/\s*\(.*$/, "");
// in the column heads: more than 7 letters -> 6 and a dot («Lillehammer» -> «Lilleh.»)
const headPlace = (place) => { const p = shortPlace(place); return p.length > 7 ? `${p.slice(0, 6)}.` : p; };
const shortDate = (day) => `${day.slice(8, 10)}.${day.slice(5, 7)}.`;
const longDate = (day) => `${day.slice(8, 10)}.${day.slice(5, 7)}.${day.slice(0, 4)}`;
const rankingFlag = (nsa) => (state.flags.has(nsa) ? `<img class="crl-flag" src="${flatFlag(nsa)}" alt="">` : "");
const nsaCell = (r) => `<td class="nsa-cell">${rankingFlag(r.nsa)}${escapeHtml(r.nsa || "")}` +
  `${r.nsa_rank ? `<span class="nsa-rank" title="Rank within the nation">${r.nsa_rank}</span>` : ""}</td>`;
const nameCell = (r, extra = "") => `<td class="name${extra}">${r.fis_code
  ? `<a href="#jumper=${r.fis_code}" data-jumper="${r.fis_code}">${escapeHtml(r.name)}</a>` : escapeHtml(r.name)}</td>`;
const progressText = (p) => [p && p.of && p.done < p.of && !p.over ? `after ${p.done} of ${p.of} competitions` : "",
  p && p.provisional ? `${p.provisional} provisional` : ""].filter(Boolean).join(" · ");
// over (the next period has begun): the competitions without points were cancelled, nothing is open any more
const heldText = (p) => (p && p.over && p.of && p.done < p.of ? `${p.done} of ${p.of} competitions held` : "");
// a competition whose cup standing the FIS has not published yet: the points from the ranks of the result list
const PROVISIONAL_TIP = "Provisional: from the ranks of the result list, until the cup standing of the FIS is there";
const provisionalSum = (r, events) => events.reduce((sum, e) => sum + (e.provisional ? r.events[e.key] || 0 : 0), 0);
const provisionalSumTip = (n) => (n ? ` title="of these ${n} provisional"` : "");
// The state of a period above its table: running brown and bold, complete black (also with cancelled competitions); no competitions: a note.
const stateLine = (label, p) => (!p || !p.of ? "" : p.done < p.of && !p.over
  ? `<p class="rk-state running">period ${label}: after ${p.done} of ${p.of} competitions</p>`
  : `<p class="rk-state">period ${label}: complete${heldText(p) ? `, ${heldText(p)}` : ""}</p>`);
const noEvents = (label, what = "no quota places from this period") =>
  `<p class="rk-empty">No competitions in period ${label}: ${what}.</p>`;
// list | tables | Rules/Info (narrow window: Rules/Info under the tables)
const rankingLayout = (table, side, info) => `<div class="crl-layout"><div class="crl-left">${table}</div><div class="crl-right">` +
  `${side ? `<div class="crl-side">${side}</div>` : ""}${info}</div></div>`;
// a row of a favourite NSA or of myTeam (row: an object with nsa and fis_code, or the NSA)
const favClass = (row, more = "") => {
  const nsa = typeof row === "object" && row ? row.nsa : row;
  const fav = state.favNsas.has(nsa) || (typeof row === "object" && row && inMyTeam(row.fis_code));
  return [fav ? "favourite" : "", more].filter(Boolean).join(" ");
};

function rankingSort() {
  const key = `${state.rankingGender}.${state.rankingList}`;
  return { get: () => state.rankingSort[key] ?? "total", set: (value) => { state.rankingSort[key] = value; } };
}

// options.strength (SJP52): the field strength under the date, its calculation in the tooltip, no cards
function eventHead(e, sortBy, options = {}) {
  if (options.strength) e = { ...e, suspended: [], quota_cuts: {} };
  // red cards (FIS sanctions list): the jumpers suspended here, the nations with a quota cut here
  const suspended = e.suspended || [];
  const cuts = Object.entries(e.quota_cuts || {});
  const cardLines = suspended.map((c) => `${c.name} (${c.nsa}): suspended, red card ${shortDate(c.race_date)} ${c.category} ${c.place}` +
    ` – ${c.violation || ""}`).concat(cuts.map(([nsa, n]) => `${nsa}: quota −${n} (red card)`));
  const surname = (name) => { const last = String(name).split(" ")[0]; return last.length > 8 ? `${last.slice(0, 7)}.` : last; };
  return `<th class="pts sortable event${e.future ? " future" : ""}${e.replaced || e.later ? " replaced" : ""}${sortBy === `e:${e.key}` ? " down" : ""}" data-sort="e:${e.key}" ` +
    `title="${escapeHtml(e.place)} · ${e.date}${e.future ? " (still to come)" : ""}${e.cup_label ? ` · ${e.cup_label} ${e.codex} · ${e.winner} SJP points for the win` : ""}` +
    `${e.replaced ? " · replaced by this season: does not count" : e.later ? " · after the day of this list: does not count" : ""} · click: sort${cardLines.length ? `\n${escapeHtml(cardLines.join("\n"))}` : ""}">` +
    (e.cup_label ? `<small class="cup" style="color:${golfColor(e.cup_label)}">${e.cup_label}</small>` : "") +
    `${escapeHtml(headPlace(e.place))}<small>${shortDate(e.date)}</small>` +
    (e.provisional ? `<small class="rk-prov" title="${PROVISIONAL_TIP}">prov.</small>` : "") +
    (options.strength ? `<small class="rk-strength" title="${escapeHtml(strengthTip(e))}">${e.field == null ? "–" : e.strength.toFixed(2)}</small>` : "") +
    (e.pdf || e.round_id ? `<a class="rk-pdf" href="${escapeHtml(e.pdf || `/pdf/${e.round_id}/rl`)}" target="_blank" rel="noopener" ` +
      `title="FIS result list ${escapeHtml(shortPlace(e.place))} ${shortDate(e.date)}">PDF</a>` : "") +
    suspended.map((c) => `<span class="rk-card"><i class="card red-card"></i>${escapeHtml(surname(c.name))}</span>`).join("") +
    cuts.map(([nsa, n]) => `<span class="rk-cut">${nsa} −${n}</span>`).join("") + "</th>";
}

// The calculation of a field strength (SJP52), as the tooltip of its number in the head.
function strengthTip(e) {
  if (e.field == null) return "Field strength: too few starters with SJELO (under 10): no points";
  const n = e.rated;
  return `Field strength ${e.strength.toFixed(2)} %\n` +
    `Start list: ${e.starters} jumpers, ${e.top_in} of them in the world's top ${n}\n` +
    `SJELO list of ${longDate(e.elo_date)} (the Sunday before the competition)\n` +
    `Mean SJELO of the best ${n} starters: ${e.field}\n` +
    `Mean SJELO of the world's top ${n}: ${e.world}\n` +
    `Gap: ${e.field} − ${e.world} = ${signed(Math.round(e.gap)) || 0}\n` +
    `10^(${e.gap.toFixed(1).replace("-", "−")} / 600) = ${e.strength.toFixed(2)} %   (100 % = the world's best ${n} all start; 600 SJELO less = 10 %)\n` +
    "World's top: only who jumped a competition or qualification in the 10 weeks with jumping before, or starts here";
}

// The head of a list: the title, ‹ the period (or season) › with its dates, the state in brown.
function rankingHead(title, available, current, label, dates, progress, note = "") {
  const options = available.map((a) => {
    const value = a.period ? `${a.season}|${a.period}` : String(a.season ?? a.year);
    return `<option value="${escapeHtml(value)}"${value === current ? " selected" : ""}>${escapeHtml(label(a))}</option>`;
  }).join("");
  const index = available.findIndex((a) => (a.period ? `${a.season}|${a.period}` : String(a.season ?? a.year)) === current);
  // the options are the newest first: ‹ = older (next option), › = newer
  return `<div class="rk-head"><h3>${title}</h3><div class="rk-period">` +
    `<button class="rk-step" data-step="1" title="Older (←)"${index >= available.length - 1 ? " disabled" : ""}>‹</button>` +
    `<select class="crl-period">${options}</select>` +
    `<button class="rk-step" data-step="-1" title="Newer (→)"${index <= 0 ? " disabled" : ""}>›</button>` +
    `${dates ? `<small>${dates}</small>` : ""}</div>` +
    `${progress ? `<b class="crl-virtual">${progress}</b>` : ""}${note ? `<span class="rk-note">${note}</span>` : ""}</div>`;
}

// The block «Rules» (what the FIS rules say) and «Info» (how to read the list).
// A competition cell of a list: the cup points; the card given there instead (DSQ: no points), a thin band
// at the bottom while a card is valid (as the timeline of YC), hatched where the jumper was suspended.
const CARD_WAITING = "provisional: red card after the second yellow one, confirmation by the FIS sanctions list outstanding";
const CARD_BAND_TITLE = { yellow: "yellow window", red: "red window", "yellow-red": "yellow card in a red window",
  dark: "red card in a red window", prov: CARD_WAITING };
function eventCell(r, e, sortBy, data) {
  const state = e.cards && e.cards[String(r.fis_code)];
  const suspended = (e.suspended || []).some((c) => String(c.fis_code) === String(r.fis_code));
  const cls = ["pts", "event", sortBy === `e:${e.key}` ? "sorted" : "", state && state.band ? `cb-${state.band}` : "",
    suspended ? "cb-suspended" : "", e.replaced || e.later ? "replaced" : "",
    e.provisional ? "provisional" : ""].filter(Boolean).join(" ");
  const card = state && state.card ? (state.card === "Yellow" ? '<i class="card yellow-card"></i>'
    : state.card === "Prov" ? '<i class="card red-card prov-card"></i>' : state.card === "Red2" ? '<i class="card red-card"></i><i class="card red-card"></i>' : '<i class="card red-card"></i>') : "";
  const title = [card ? `${state.card === "Yellow" ? "Yellow" : state.card === "Red2" ? "Second red" : "Red"} card here` : "",
    state && state.band ? CARD_BAND_TITLE[state.band] : "", suspended ? "suspended" : ""].filter(Boolean).join(" · ");
  const list = (data && data.card_list && data.card_list[String(r.fis_code)]) || [];
  // as the YC timeline: the cards of the jumper up to this day, in order (the first one: «became the red card of …»)
  const lines = state && list.length ? cardChainLines(list.filter((c) => c.race_date <= e.date)) : [];
  // SJP52: the rank behind the points (a card does not hide the points there)
  const started = r.ranks && e.key in r.ranks;
  const rank = started && r.ranks[e.key];
  const result = started ? `${rank ? `Rank ${rank}` : "Qualification only: 0 points"}${e.replaced ? " · replaced, does not count" : e.later ? " · after the day of this list, does not count" : ""}` : "";
  // how the points come about (the sum takes whole points)
  const perRank = rank ? golfPoints(rank, data.rules.decay) : 0;
  const sum = rank ? [`Points for rank ${rank} = ${perRank.toFixed(2)} (win = 100)`, `Field strength = ${e.strength.toFixed(2)} %`,
    `SJP points: ${e.strength.toFixed(2)} % × ${perRank.toFixed(2)} = ${(e.strength * perRank / 100).toFixed(2)} → ${r.events[e.key]}`] : [];
  const tip = [result, ...sum, e.provisional && r.events[e.key] ? PROVISIONAL_TIP : "", title, ...lines].filter(Boolean).join("\n");
  // an open point (result list and standings differ): the points of the standings also beside a card, with ⚠
  const mark = started || !data ? "" : pointMarkEvent(e.key.includes("|") ? e.key : `${data.cup}|${data.season}|${e.key}`, data.gender, r.fis_code);
  if (mark) return `<td class="${cls}"${tip ? ` title="${escapeHtml(tip)}"` : ""}>${card}${r.events[e.key] || 0}${mark}</td>`;
  return `<td class="${cls}"${tip ? ` title="${escapeHtml(tip)}"` : ""}>${started ? `${card}${r.events[e.key]}` : card || r.events[e.key] || ""}</td>`;
}

function rankingInfo(rules, info) {
  const closed = JSON.parse(localStorage.getItem("sie.rankingInfoClosed") || "[]");
  const block = (key, title, items) => `<details data-info="${key}"${closed.includes(key) ? "" : " open"}><summary>${title}</summary>` +
    `<ul>${items.map((item) => `<li>${item}</li>`).join("")}</ul></details>`;
  return `<div class="rk-info">${rules.length ? block("rules", "Rules", rules) : ""}${block("info", "Info", info)}</div>`;
}

// «art. 4.1» in the rules and notes of a list: links to the FIS rules, on the page of the article (address as in LINKS of
// documents.py; the pages of the editions 2026/27, checked 2026-12-23: every season again). Art. 4.x: World Cup, 2.x: COC / ICOC.
const FIS_RULES = {
  WC_M: { url: "x/2d9d6fc3b4/wcrglj-men-2024-e_markedup.pdf", name: "World Cup rules men", pages: { 4.1: 6, "4.2.1": 7, "4.2.2": 7 } },
  WC_W: { url: "x/4faa6fd6e0/wcrglj-women-2024-e_clean.pdf", name: "World Cup rules women", pages: { 4.1: 6, "4.2.1": 7, "4.2.2": 7 } },
  COC_M: { url: "x/898b0ee5d6/cocj-men-2024-e_clean.pdf", name: "Continental Cup rules men", pages: { 2.3: 2, 2.4: 3, 2.5: 3 } },
  COC_W: { url: "x/24508acdb0/i-cocj-women-2023-e_clean.pdf", name: "InterContinental Cup rules women", pages: { 2.2: 2, 2.3: 2, 2.4: 3, 2.5: 3 } },
};
const STARTING_PLACES_PAGE = 7;   // art. 4.1 goes on there: the additional quota by the type of event
function linkArticles(section, gender) {
  I18N.now(section);   // the texts are translated whole, the links come after that
  section.querySelectorAll(".rk-info li, .crl-note").forEach((box) => {
    const walker = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    for (const node of nodes) {
      const parts = [];
      let end = 0;
      for (const m of node.data.matchAll(/\bart\. \d(?:\.\d)+(?:, \d(?:\.\d)+)*/gi)) {
        for (const a of m[0].matchAll(/(?:art\. )?(\d(?:\.\d)+)/gi)) {
          const rules = FIS_RULES[`${a[1][0] === "4" ? "WC" : "COC"}_${gender}`];
          const page = box.querySelector(".rk-places") ? STARTING_PLACES_PAGE : rules.pages[a[1]];
          if (!page) continue;
          const link = document.createElement("a");
          link.href = `https://assets.fis-ski.com/f/252177/${rules.url}#page=${page}`;
          link.target = "_blank";
          link.rel = "noopener";
          link.title = I18N.tr(`${rules.name}: page ${page} (PDF of the FIS)`);
          link.textContent = a[0];
          parts.push(node.data.slice(end, m.index + a.index), link);
          end = m.index + a.index + a[0].length;
        }
      }
      if (!parts.length) continue;
      box.dataset.noI18n = "";
      node.replaceWith(...parts, node.data.slice(end));
    }
  });
}

function wireRankingSection(section) {
  // sideways: the columns up to NSA stay (as in Results)
  const table = section.querySelector(".crl-table");
  if (table && table.tHead) {
    const nsa = [...table.tHead.rows[0].cells].findIndex((th) => th.textContent.trim() === "NSA");
    if (nsa >= 0) freezeColumns(table, nsa + 1);
  }
  const sort = rankingSort();
  const select = section.querySelector(".crl-period");
  const choose = (value) => {
    state.rankingSel[`${state.rankingGender}.${state.rankingList}`] = value;
    renderWorkspace();
  };
  if (select) {
    select.addEventListener("change", (event) => choose(event.target.value));
    section.querySelectorAll(".rk-step").forEach((button) => button.addEventListener("click", () => {
      const option = select.options[select.selectedIndex + Number(button.dataset.step)];
      if (option) choose(option.value);
    }));
  }
  section.querySelectorAll(".crl-toggle").forEach((button) => button.addEventListener("click", (event) => {
    event.stopPropagation();
    const key = button.dataset.open;
    if (state.crlOpen.has(key)) state.crlOpen.delete(key); else state.crlOpen.add(key);
    if (String(sort.get()).startsWith("e:") && !state.crlOpen.size) sort.set("total");
    renderWorkspace();
  }));
  // the PDF link in a column head opens the list, it does not sort
  section.querySelectorAll("a.rk-pdf").forEach((a) => a.addEventListener("click", (event) => event.stopPropagation()));
  section.querySelectorAll("th[data-sort]").forEach((th) => th.addEventListener("click", () => {
    const key = th.dataset.sort;
    sort.set(key === "total" || key.startsWith("e:") ? key : Number(key));
    renderWorkspace();
  }));
  section.querySelectorAll("a[data-jumper]").forEach((a) => a.addEventListener("click", async (event) => {
    event.preventDefault();
    await selectJumper(Number(a.dataset.jumper));
    await setPage("jumper");
  }));
  // Rules / Info folded: kept in the browser
  section.querySelectorAll("details[data-info]").forEach((details) => details.addEventListener("toggle", () => {
    const closed = new Set(JSON.parse(localStorage.getItem("sie.rankingInfoClosed") || "[]"));
    if (details.open) closed.delete(details.dataset.info); else closed.add(details.dataset.info);
    localStorage.setItem("sie.rankingInfoClosed", JSON.stringify([...closed]));
  }));
}

// ← / →: the period before / after (not while typing or in a select)
document.addEventListener("keydown", (event) => {
  if (state.page !== "rankings" || event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
  if (event.target.closest && event.target.closest("input, textarea, select, [contenteditable]")) return;
  const button = document.querySelector(`.rk-step[data-step="${event.key === "ArrowLeft" ? 1 : -1}"]`);
  if (button && !button.disabled) { event.preventDefault(); button.click(); }
});

function sortRows(rows, sortBy) {
  const value = (row) => (sortBy === "total" ? row.total
    : String(sortBy).startsWith("e:") ? row.events[sortBy.slice(2)] || 0 : row.points[sortBy]);
  return [...rows].sort((a, b) => value(b) - value(a) || b.total - a.total || (a.rank - b.rank) || a.name.localeCompare(b.name));
}

// value null: without the last column, # = the rank of the row (JWSC)
const sideTable = (list, value, cls = (a) => (a.place ? "wc-place" : "later")) =>
  `<table class="ranking-table crl-wc"><thead><tr><th class="num">#</th><th>Name</th><th>NSA</th>${value ? '<th class="num">Pts</th>' : ""}</tr></thead><tbody>` +
  list.map((a, i) => `<tr class="${favClass(a, cls(a))}"><td class="num">${value ? i + 1 : a.rank}.</td>${nameCell(a)}` +
    `<td>${rankingFlag(a.nsa)}${a.nsa}</td>${value ? `<td class="num">${value(a)}</td>` : ""}</tr>`).join("") + "</tbody></table>";

// The World Cup quota for the next period (WC, GP, WC Quota, WRL): per nation
// the places of the allocation list, +1 from the COC period, +1 from the JWSC;
// below the COC period (the best of the first 6 nations) and the JWSC.
// (women before 2026/27: no quota by a list, a fixed number per nation)
const fixedQuota = (n) => `<p class="crl-note">${n} per nation, no quota by a ranking list yet (it exists since the season 2026/27)</p>`;
function wcQuotaSide(q, gender, season) {
  if (!q || !q.quota) return "";
  const label = `${seasonFull(q.season ?? season)} ${q.label}`;
  if (q.fixed) {
    return `<div><h4>WC quota period ${periodAfter(q.season ?? season, q.period)}</h4>${fixedQuota(q.fixed)}</div>` + quotaCutBlock(q.quota_cuts);
  }
  const coc = q.coc || {};
  const cup = coc.cup || (gender === "W" ? "ICOC" : "COC");
  const anyCoc = q.quota.some((x) => x.coc);
  const anyJwsc = q.quota.some((x) => x.jwsc);
  const table = `<div><h4>WC quota period ${periodAfter(q.season ?? season, q.period)}</h4>${stateLine(label, q.progress)}` +
    `<table class="ranking-table crl-quota"><thead><tr><th>NSA</th>` +
    `<th class="num" title="Places in the allocation list (top ${q.rules.top}, at most ${q.rules.per_nation} per nation)">WC Q</th>` +
    (anyCoc ? `<th class="num" title="+1: the best of the first 3 nations of the ${cup} period">${cup}</th>` : "") +
    (anyJwsc ? '<th class="num" title="+1: the first 3 of the individual JWSC, at most one place per nation">JWSC</th>' : "") +
    `<th class="num" title="World Cup quota of the next period, at most ${q.rules.max}">Quota</th></tr></thead><tbody>` +
    q.quota.map((x) => `<tr class="${favClass(x)}"><td>${rankingFlag(x.nsa)}${x.nsa}</td><td class="num">${x.wrl}</td>` +
      (anyCoc ? `<td class="num">${x.coc ? `+${x.coc}` : ""}</td>` : "") + (anyJwsc ? `<td class="num">${x.jwsc ? `+${x.jwsc}` : ""}</td>` : "") +
      `<td class="num"><b>${x.total}</b></td></tr>`).join("") + "</tbody></table></div>";
  const cocLabel = `${seasonFull(q.season ?? season)} ${coc.label || ""}`;
  const cocBlock = `<div><h4>${cup} · period ${q.season ?? season}/${String((q.season ?? season) + 1).slice(2)} ${coc.label || ""}</h4>` + (coc.progress && !coc.progress.of ? noEvents(cocLabel)
    : `${stateLine(cocLabel, coc.progress)}<p class="crl-note">the best of the first 6 nations; green: the first 3, +1 for the World Cup quota of the nation</p>` +
      ((coc.shown || []).length ? sideTable(coc.shown, (a) => a.points) : '<p class="crl-note">no points yet</p>')) + "</div>";
  const j = q.jwsc || {};
  // the places are valid until the week before the next JWSC (World Cup rules art. 4.1); then none until its result is there
  const line = (text) => `<p class="crl-note">${text}</p>`;
  const where = j.next ? `${longDate(j.next)}${j.next_place ? ` ${escapeHtml(j.next_place)}` : ""}` : "";
  const jwscBlock = "<div><h4>JWSC</h4>" + (j.since ? line(`no places: they exist since the season ${j.since}`) : !j.date ? line("no individual JWSC competition in the database")
    : j.over ? line(where ? `no places: they come from the next JWSC, ${where}` : "no places: they come from the next JWSC")
      : line(`individual ${longDate(j.date)} ${escapeHtml(j.place || "")}; green: the first 3, +1 for the nation, at most one place per nation`) +
        line(`valid until ${longDate(j.until)}` + (where ? ` (the week before the next JWSC, ${where})` : "")) + sideTable(j.shown || j.places, null)) + "</div>";
  return table + quotaCutBlock(q.quota_cuts) + cocBlock + jwscBlock;
}

// The starting places of a nation by the type of event (World Cup rules men / women 2026/27 art. 4.1 and 4.2.2: places in the
// allocation list + additional quota, 0 = basic quota). Checked 2026-12-23, the men also with the FIS quota list for period IV
// (Four Hills). Every season: compare with the new rules (Lists › Documents archive).
const STARTING_PLACES = {
  M: [["Single events", [5, 4, 4, 4, 3, 2]], ["Joint events men and women", [5, 4, 4, 4, 2, 1]], ["Four Hills Tournament", [5, 4, 3, 3, 2, 1]]],
  W: [["Single events (top 45)", [5, 4, 3, 3, 2, 1]], ["Joint events men and women (top 35)", [5, 4, 3, 2, 2, 1]]],
};
function startingPlaceRules(gender) {
  const women = gender === "W";
  const row = ([name, places], tag = "td") => `<tr><${tag}>${name}</${tag}>${places.map((n) => `<${tag} class="num">${n}</${tag}>`).join("")}</tr>`;
  return [`Starting places of a nation in 2026/27, by its places in the allocation list (World Cup rules art. 4.1)` +
    `<table class="ranking-table rk-places"><thead>${row(["Places in the list", [5, 4, 3, 2, 1, 0]], "th")}</thead>` +
    `<tbody>${STARTING_PLACES[gender].map((r) => row(r)).join("")}</tbody></table>`,
    `Each time plus the places from the ${women ? "ICOC" : "COC"} and the JWSC; at most ${women ? 6 : 7} per nation`,
    "0 places in the list: only nations with at least one point (individual or team) in this or the last season",
    "Joint events: Wisla, Titisee-Neustadt, Engelberg, Sapporo, Willingen, Oslo; all others and the Grand Prix as single events",
    women ? "Four Hills Tournament: only the best 40 of the allocation list, at most 5 per nation, no additional places"
      : "Four Hills Tournament: Oberstdorf, Garmisch-Partenkirchen, Innsbruck, Bischofshofen"];
}

// Quota cuts of the nations from red cards (FIS sanctions list): a World Cup yellow card in it
function quotaCutBlock(cuts) {
  if (!cuts || !cuts.length) return "";
  return `<div><h4>Quota cuts (red cards)</h4><table class="ranking-table crl-quota cuts"><tbody>` +
    cuts.map((c) => `<tr class="${favClass(c)}" title="${escapeHtml(`${c.name}, red card ${longDate(c.race_date)} ${c.category} ${c.place}: ${c.violation || ""}`)}">` +
      `<td>${rankingFlag(c.nsa)}${c.nsa}</td><td class="num"><b>−${c.quota_cut}</b></td><td>${escapeHtml(c.quota_events || "")}</td></tr>`).join("") +
    "</tbody></table></div>";
}

// Season lists (WC, GP, COC all/win/sum, FC): the quota per nation in each
// period of the season (rankings.season_quotas); the running period marked,
// periods not begun empty, below the places of all nations.
function quotaPerPeriod(q, gender, stateHtml = "") {
  if (!q || !q.periods.length) return "";
  const title = { WC: "WC quota per period",
    COC: gender === "W" ? "ICRL places (top 50) per period" : "COC quota per period",
    FC: "FIS Cup: +1 for the COC quota per period" }[q.kind];
  const note = { WC: "valid in the period: allocation list (WRL) + COC + JWSC after the period before",
    COC: gender === "W" ? "places in the top 50 of the ICRL after the period before (the quota itself: 8 per nation)"
      : "valid in the period, from the lists after the period before: places in the CRL top 50 (at most 6, at least 4 per nation) + 1 for the first 3 nations of the FIS Cup period; at most 7 per nation (COC rules art. 2.3)",
    FC: "the first 3 nations of the FIS Cup period: +1 for the COC quota of the next period" }[q.kind];
  const fixed = q.fixed || [];
  if (fixed.length && fixed.every(Boolean)) return `<div><h4>${title}</h4>${fixedQuota(fixed[0])}</div>`;
  const projected = q.projected || [];
  const projectionNote = "projection: the list after the period before with the points there are " +
    "(what drops out of the 7 periods drops, nothing new comes; JWSC places after the next JWSC: 0)";
  const cls = (i) => `num${i === q.current ? " current" : ""}${projected[i] ? " projected" : ""}`;
  const unknown = q.unknown || [];
  const unknownNote = "beyond the preview: the list of the period before lies more than one year ahead";
  const cell = (v, i) => (fixed[i] ? `<td class="${cls(i)}">${fixed[i]}</td>` : unknown[i] ? `<td class="${cls(i)}" title="${unknownNote}">–</td>`
    : `<td class="${cls(i)}"${projected[i] ? ` title="${projectionNote}"` : ""}>${v ?? ""}</td>`);
  const head = q.periods.map((p, i) => `<th class="${cls(i)}" title="Period ${seasonFull(p.season)} ${p.label}` +
    `${projected[i] ? ` · ${projectionNote}` : ""}">${p.label}</th>`).join("");
  return `<div><h4>${title}</h4>${stateHtml}<p class="crl-note">${note}${projected.some(Boolean)
    ? `; grey: ${projectionNote}` : ""}</p><table class="ranking-table crl-quota per-period"><thead><tr><th>NSA</th>${head}</tr></thead><tbody>` +
    q.rows.filter((r) => r.values.some((v, i) => v && !unknown[i])).map((r) => `<tr class="${favClass(r)}"><td>${rankingFlag(r.nsa)}${r.nsa}</td>${r.values.map(cell).join("")}</tr>`).join("") +
    (q.other ? `<tr><td>Other</td>${q.periods.map((p, i) => cell(q.other, i)).join("")}</tr>` : "") +
    `<tr class="sum"><td>Total</td>${q.total.map((v, i) => cell(`<b>${v}</b>`, i)).join("")}</tr></tbody></table></div>`;
}

// ---------- WRL, WC 45/35, COC/ICOC: 7 periods ----------

function renderWindowList(workspace, data, key) {
  const sort = rankingSort();
  const sortBy = sort.get();
  const rows = sortRows(data.rows, sortBy);
  const alloc = key === "wc45" || key === "wc35";
  const quota = data.kind === "crl" && data.gender === "M";
  const crl = data.kind === "crl";
  const cupSeason = data.kind === "cupseason";
  const byTotal = sortBy === "total";
  // the thick line: allocation lists after the last place, the CRL after rank 50 (sorted by the sum only)
  const lineAt = !byTotal ? -1 : alloc ? rows.reduce((at, r, i) => (r.alloc ? i : at), -1)
    : crl ? rows.reduce((at, r, i) => (r.rank <= data.rules.top ? i : at), -1) : -1;
  const isOpen = (c) => state.crlOpen.has(`${c.season}|${c.period}`);
  // a period open: a line at the end of each period (its competitions, then its sum)
  const anyOpen = data.columns.some(isOpen);
  const blockEnd = () => (anyOpen ? " block-end" : "");
  const last = data.columns[data.columns.length - 1];
  const periodLabel = `${seasonFull(last.season)} ${last.label}`;
  const firstHead = alloc
    ? `<th class="num" title="Place in the allocation list (grey «${data.rules.per_nation + 1}+»: beyond the ${data.rules.per_nation} of his nation)">Rk</th><th class="num" title="Rank in the World Ranking List">WRL</th>`
    : '<th class="num" title="Rank by the sum (equal sums: equal rank)">Rk</th>';
  const head = firstHead + "<th>Name</th><th>NSA</th>" +
    data.columns.map((c, i) => (isOpen(c) ? c.list.map((e) => eventHead(e, sortBy)).join("") : "") +
      `<th class="pts sortable period${sortBy === i ? " down" : ""}${c.season === data.season && !cupSeason ? " current" : ""}${isOpen(c) ? " opened" : ""}${blockEnd(i)}" data-sort="${i}" ` +
      `title="Period ${seasonFull(c.season)} ${c.label}: ${c.from} – ${c.to} · ${c.events} competitions · click: sort · ${isOpen(c) ? "−: hide" : "+: show"} the competitions">` +
      `${c.events ? `<button class="crl-toggle" data-open="${c.season}|${c.period}">${isOpen(c) ? "−" : "+"}</button>`
        : '<span class="crl-toggle-space"></span>'}<small>${seasonShort(c.season)}</small> ${c.label}</th>`).join("") +
    `<th class="num sortable${byTotal ? " down" : ""}" data-sort="total" title="Sum of the ${cupSeason ? "season" : "7 periods"} · click: sort">Sum</th>`;
  const body = rows.map((r, index) => {
    const out = (alloc && !r.alloc && !r.next) || (quota && !r.quota) || (crl && !quota && r.rank > data.rules.top);
    const cls = favClass(r, [out ? "prev" : "", alloc && r.alloc ? "qualified" : "", index === lineAt ? "q-last" : ""].filter(Boolean).join(" "));
    const first = alloc
      ? `<td class="num">${r.alloc ? `${r.alloc}.` : r.next ? `${r.next}.` : r.over ? `<span class="over">${data.rules.per_nation + 1}+</span>` : ""}</td><td class="num wrl-rank">${r.rank}.</td>`
      : `<td class="num">${r.rank}.</td>`;
    return `<tr class="${cls}">${first}${nameCell(r)}${nsaCell(r)}` +
      data.columns.map((c, i) => (isOpen(c) ? c.list.map((e) => eventCell(r, e, sortBy, data)).join("") : "") +
        `<td class="pts${sortBy === i ? " sorted" : ""}${isOpen(c) ? " opened" : ""}${blockEnd(i)}"${provisionalSumTip(provisionalSum(r, c.list))}>${r.points[i] || ""}</td>`).join("") +
      `<td class="num total${byTotal ? " sorted" : ""}"${provisionalSumTip(provisionalSum(r, data.columns.flatMap((c) => c.list)))}>${r.total}</td></tr>`;
  }).join("");
  const names = { wrl: "World Ranking List", wc45: `World Cup Quota · ${data.rules && data.rules.skip === false ? "World Ranking List" : "allocation list"} top ${data.rules ? data.rules.top : 45}`, wc35: "World Cup Quota · allocation list top 35",
    coc: "Continental Ranking List", icoc: "Inter-Continental Ranking List" };
  const cupNames = { WC: "World Cup", GP: "Grand Prix", COC: "Continental Cup", ICOC: "Inter-Continental Cup" };
  const partNames = { all: "", win: " winter", sum: " summer" };
  if (cupSeason) names[key] = `${cupNames[data.cup] || data.cup}${["WC", "GP"].includes(data.cup) ? "" : partNames[data.part]} ${data.part === "sum" ? data.season : seasonShort(data.season)}`;
  if (data.under) names[key] = `World Cup U23 ${seasonShort(data.season)}`;
  const navInfo = ["Click a period: sort by it; <b>+ / −</b> before a period: its competitions (also those to come, grey)",
    "‹ › or the keys ← →: the period before / after (up to one year ahead: a preview with the points of the period still empty)",
    "The small number after the NSA: rank within the nation", "Name: opens the jumper page"];
  let rules, info, side = "";
  if (cupSeason) {
    const span = `${last === data.columns[0] ? "" : `${data.columns[0].label}–`}${last.label}`;
    rules = [`Standings of the season: the points (100 … 1) of periods ${span}; every season starts at 0`];
    info = [`Periods ${["WC", "GP"].includes(data.cup) ? "as the FIS lists give them (WCSL/WCAL); not yet listed: " : ""}with the dates of the rules 2026/27`,
      "Equal sums: equal rank"];
    navInfo[1] = "‹ › or the keys ← →: the season before / after";
    const run = data.running;
    if (data.under) {
      rules.push(`Only the jumpers under 23, as the U23 standings of the FIS: born ${data.born_from} or later (season ${seasonFull(data.season)})`);
      info.push("The FIS has these standings since 2026/27; the seasons before: the same rule, computed by SIE");
    } else side = quotaPerPeriod(data.quotas, data.gender, run ? stateLine(`${seasonFull(run.season)} ${run.label}`, run) : "");
    if (!data.under) info.push("Right: the quota per nation valid in each period (from the list after the period before)");
  } else if (data.kind === "wrl") {
    rules = ["WRL: World Cup points (100 … 1) of the last 5 winter periods and Grand Prix points of the 2 summer periods (World Cup rules art. 4.2.1)",
      "After each period its results replace those of the same period a season before"];
    info = ["Periods as the FIS lists give them (WCSL/WCAL); periods not yet listed: the dates of the rules 2026/27"];
    if (alloc) {
      if (data.rules.skip === false) {
        rules.push(`Quota before the season 2021/22: one place per athlete in the top ${data.rules.top} of the WRL, at most ${data.rules.per_nation} per nation; nobody moves up`,
          "Plus the top 3 of the COC period, one per nation");
      } else rules.push(`Allocation list (art. 4.2.2): one place per athlete from the top of the WRL, at most ${data.rules.per_nation} per nation; ` +
        `a nation with ${data.rules.per_nation} is skipped and the next athlete moves up until ${data.rules.top} are reached; equal points on the last place: all of them`,
        data.top === 35 ? "Women: top 35 for joint events of men and women, top 45 for women's events (art. 4.1)" : (data.jwsc && data.jwsc.since) ? "Plus the top 3 of the COC period, one per nation" : "Plus the top 3 of the COC period and of the individual JWSC, one per nation (art. 4.1)");
      info.unshift(`Rk: place in the allocation list (green), WRL: rank in the World Ranking List; grey «${data.rules.per_nation + 1}+»: beyond the ${data.rules.per_nation} of his nation; thick line after the last place, below it the places counted on (without green)`);
    }
    rules.push(...startingPlaceRules(data.gender));
    side = wcQuotaSide(data, data.gender, data.season);
  } else {
    const cup = data.cup === "COC" ? "COC" : "I-COC";
    rules = [`CRL: ${cup} points (100 … 1) of the last 7 periods (5 winter, 2 summer); after each period its results replace those of the same period a season before (${cup} rules art. 2.4)`,
      `The top ${data.rules.top} of the CRL are taken for the quota of the next period; it is valid for the whole period (art. 2.3, 2.4)`];
    if (quota) {
      rules.push(`Quota: the top ${data.rules.top} with at most ${data.rules.per_nation} per nation, at least ${data.rules.basic} (basic quota), +1 for the nations of the top ${data.rules.fc_top} of the FIS Cup period; ` +
        `at most ${data.rules.max} per nation (art. 2.3; the basic quota + 1 as the FIS quota lists)`);
    } else {
      rules.push(`The quota itself is fixed: ${data.rules.fixed} per nation (I-COC rules art. 2.2)`);
    }
    rules.push("Periods 2026/27 (art. 2.5): I 20.07.–13.09., II 14.09.–25.10., III 26.10.–20.12., IV 21.12.–10.01., V 11.01.–31.01., VI 01.02.–21.02., VII 22.02.–21.03.");
    info = [`Thick line after rank ${data.rules.top}`];
    if (quota) {
      info.push(`Grey: does not count (beyond rank ${data.rules.top}, or beyond the ${data.rules.per_nation} of his nation in the top ${data.rules.top}: nobody moves up, as the FIS quota lists)`,
        "FIS Cup: one per nation (as the FIS does it; the rules say only «top three»)");
    }
    info.push("Periods with the dates of the rules of each season (2024/25 on); before: the dates of 2026/27");
    if (quota) {
      const fcHeld = data.fc_progress && data.fc_progress.of;   // no FIS Cup competitions in the period: no +1
      side = `<div><h4>COC quota period ${periodAfter(data.season, data.period)}</h4>${stateLine(periodLabel, data.progress)}<table class="ranking-table crl-quota"><thead><tr><th>NSA</th>` +
        `<th class="num" title="Athletes in the top ${data.rules.top} of the CRL, at most ${data.rules.per_nation}">CRL</th>` +
        (fcHeld ? `<th class="num" title="+1 for the nations of the best ${data.rules.fc_top} of the FIS Cup period (one per nation)">FC</th>` : "") +
        `<th class="num" title="Starting quota of the next period: at least ${data.rules.basic}, at most ${data.rules.max}">Quota</th></tr></thead><tbody>` +
        data.quota.filter((x) => x.total > data.rules.basic || x.fc).map((x) => `<tr class="${favClass(x)}"><td>${rankingFlag(x.nsa)}${x.nsa}</td>` +
          `<td class="num">${x.crl}</td>${fcHeld ? `<td class="num">${x.fc ? `+${x.fc}` : ""}</td>` : ""}<td class="num"><b>${x.total}</b></td></tr>`).join("") +
        `<tr><td>Other</td><td></td>${fcHeld ? "<td></td>" : ""}<td class="num"><b>${data.rules.basic}</b></td></tr></tbody></table></div>` +
        `<div><h4>FIS Cup · period ${last.season}/${String(last.season + 1).slice(2)} ${last.label}</h4>` + (fcHeld
          ? `${stateLine(periodLabel, data.fc_progress)}<p class="crl-note">the best of the first 6 nations; green: the first ${data.rules.fc_top}, +1 for the COC quota of the nation</p>` +
            (data.fc_top.length ? sideTable(data.fc_top, (a) => a.points) : '<p class="crl-note">no points yet</p>')
          : noEvents(periodLabel, "no +1 for the COC quota from the FIS Cup")) + "</div>";
    }
  }
  info.push(...navInfo);
  const blocks = Boolean(side);   // the state stands above the tables on the right
  const section = document.createElement("section");
  section.className = "ranking crl-page";
  section.innerHTML = (cupSeason
    ? rankingHead(`${names[key]} · ${data.gender === "W" ? "Women" : "Men"}`, data.available, String(data.season),
      (a) => a.label, `${longDate(data.from)} – ${longDate(data.to)}`,
      progressText(data.progress) ? `season: ${progressText(data.progress)}` : "",
      data.progress.of ? heldText(data.progress) : "no competitions in this season")
    : rankingHead(`${names[key]} · ${data.gender === "W" ? "Women" : "Men"}`, [...data.available].reverse(),
    `${data.season}|${data.period}`, (a) => `after ${a.label}`, `${longDate(last.from)} – ${longDate(last.to)}`,
    !blocks && progressText(data.progress) ? `period ${last.label}: ${progressText(data.progress)}` : "",
    last.events ? (blocks ? "" : heldText(data.progress)) : "no competitions in this period")) +
    rankingLayout(`<table class="ranking-table results-table crl-table"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`,
      side, rankingInfo(rules, info));
  workspace.append(section);
  linkArticles(section, data.gender);
  wireRankingSection(section);
}

// ---------- one period (COC/ICOC/FC Quota) ----------

function renderPeriodList(workspace, data) {
  const sort = rankingSort();
  const sortBy = String(sort.get()).startsWith("e:") || sort.get() === "total" ? sort.get() : "total";
  const rows = sortBy === "total" ? data.rows : sortRows(data.rows, sortBy);
  const fc = data.cup === "FC";
  const cupName = { COC: "Continental Cup", ICOC: "Inter-Continental Cup", FC: "FIS Cup" }[data.cup] || data.cup;
  // Diff: the qualified ahead of the first who is not, the others behind the last qualified
  const places = data.rows.filter((r) => r.place);
  const lastIn = places[places.length - 1];
  const firstOut = data.rows.find((r) => r.best && !r.place);
  // a second or later of a nation: behind the best of his nation (grey)
  const bestOf = Object.fromEntries(data.rows.filter((r) => r.best).map((r) => [r.nsa, r.total]));
  const diff = (r) => {
    if (r.place) return firstOut ? `+${r.total - firstOut.total}` : "";
    if (!r.best) return `<span class="muted">−${bestOf[r.nsa] - r.total}</span>`;
    if (!lastIn) return "";
    const d = r.total - lastIn.total;   // a second of a nation may have more than the last place
    return `<span class="${r.best ? "" : "muted"}">${d > 0 ? `+${d}` : `−${-d}`}</span>`;
  };
  const head = '<th class="num" title="Rank in the period (equal points: more victories, then better ranks)">Rk</th><th>Name</th><th>NSA</th>' +
    data.events.map((e) => eventHead(e, sortBy)).join("") +
    `<th class="num sortable${sortBy === "total" ? " down" : ""}" data-sort="total" title="Sum of period ${data.label} · click: sort">${data.label}</th>` +
    `<th class="num" title="The ${data.rules.places} places: ahead of the best of the first nation without a place; the best of the other nations: behind the last place; grey: behind the best of his nation">Diff</th>`;
  const body = rows.map((r) => `<tr class="${favClass(r, r.place ? "qualified" : "")}">` +
    `<td class="num">${r.rank}.</td>${nameCell(r, r.best ? " best" : "")}${nsaCell(r)}` +
    data.events.map((e) => eventCell(r, e, sortBy, data)).join("") +
    `<td class="num total${sortBy === "total" ? " sorted" : ""}">${r.total}</td><td class="num diff">${diff(r)}</td></tr>`).join("");
  const periodLabel = `${seasonFull(data.season)} ${data.label}`;
  const side = `<div><h4>${fc ? "COC quota +1" : "World Cup Quota"} period ${periodAfter(data.season, data.period)}</h4>` + (data.progress.of
    ? `${stateLine(periodLabel, data.progress)}<p class="crl-note">the best of each of the first 6 nations; green: the first ${data.rules.places}, ` +
      `${fc ? "+1 for the COC quota of the nation" : "a place in the World Cup of the next period"}</p>` +
      (data.wc.length ? sideTable(data.wc, (a) => a.points) : '<p class="crl-note">no points yet</p>')
    : noEvents(periodLabel)) + "</div>";
  const rules = fc
    ? ["COC rules art. 2.3: the top 3 of each FIS Cup period count for the COC quota of the nation (+1 each, at most 7 per nation)",
      "One per nation: as the FIS does it (the rules say only «top three»)"]
    : [`World Cup rules art. 4.1: the top ${data.rules.places} of the ${data.cup === "COC" ? "COC" : "I-COC"} period get a quota place in the World Cup of the next period, at most one per nation`,
      "Equal points at the end of the period: the more victories, then the better ranks in the competitions"];
  const info = ["Bold: the best of each nation; green: the first 3 of them",
    `Diff: the ${data.rules.places} places ahead of the best of the 4th nation; the best of the other nations behind the 3rd place; grey: the others of a nation behind its best`,
    "‹ › or the keys ← →: the period before / after (up to one year ahead)",
    "The small number after the NSA: rank within the nation; competitions still to come: grey"];
  const section = document.createElement("section");
  section.className = "ranking crl-page";
  section.innerHTML = rankingHead(`${cupName} · ${data.gender === "W" ? "Women" : "Men"}`, [...data.available].reverse(),
    `${data.season}|${data.period}`, (a) => `period ${a.label}`, `${longDate(data.from)} – ${longDate(data.to)}`, "",
    data.events.length ? "" : "no competitions in this period") +
    rankingLayout(`<table class="ranking-table results-table crl-table"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`,
      side, rankingInfo(rules, info));
  workspace.append(section);
  linkArticles(section, data.gender);
  wireRankingSection(section);
}

// ---------- season standings (FC, AC) ----------

// Four Hills Tournament: the sum and the gap to the leader (first, as in the list of the FIS), a column per competition round (two each).
// data.events[i].states[n]: held | canceled | open; sort keys «e:<competition>.<round>».
function renderTournee(workspace, data) {
  const sort = rankingSort();
  const rounds = data.events.flatMap((e, i) => e.states.map((state, n) => ({ e, i, n, state, key: `e:${i}.${n}` })));
  const sortBy = rounds.some((c) => c.key === sort.get() && c.state === "held") ? sort.get() : "total";
  const jumpOf = (r, c) => r.events[c.i] && r.events[c.i].rounds[c.n];
  const chosen = rounds.find((c) => c.key === sortBy);
  const value = (r) => { const jump = chosen && jumpOf(r, chosen); return jump && !jump.status ? jump.points ?? -1 : -1; };
  const rows = chosen ? [...data.rows].sort((a, b) => value(b) - value(a) || a.rank - b.rank) : data.rows;
  const edge = (c) => (c.n ? " block-end" : "");
  const roundName = (n) => (n ? "2nd round" : "1st round");
  const headOf = (c) => `<th class="pts event${edge(c)}${c.state === "held" ? " sortable" : ""}${c.state === "open" ? " future" : ""}${sortBy === c.key ? " down" : ""}"` +
    `${c.state === "held" ? ` data-sort="${c.key}"` : ""} title="${escapeHtml(c.e.place)} · ${longDate(c.e.date)} · ${roundName(c.n)}">${escapeHtml(headPlace(c.e.place))}` +
    `<small>${shortDate(c.e.date)}</small><small>${roundName(c.n)}</small>` +
    (c.state === "canceled" ? '<small class="rk-canceled">canceled</small>' : "") +
    (!c.n && c.e.round_id ? `<a class="rk-pdf" href="${escapeHtml(c.e.pdf || `/pdf/${c.e.round_id}/rl`)}" target="_blank" rel="noopener" ` +
      `title="FIS result list ${escapeHtml(c.e.place)} ${shortDate(c.e.date)}">PDF</a>` : "") + "</th>";
  const cellOf = (r, c) => {
    const jump = jumpOf(r, c), event = r.events[c.i];
    const cls = `pts event${edge(c)}${sortBy === c.key ? " sorted" : ""}${event && !event.counts ? " replaced" : ""}`;
    if (!jump) return `<td class="${cls}"></td>`;
    const tip = [`${c.e.place} · ${roundName(c.n)}${jump.rank && !jump.status ? ` · Rank ${jump.rank}` : ""}`,
      jump.distance ? `Distance ${jump.distance.toFixed(1)} m` : "",
      event.rank ? `Competition: ${event.total.toFixed(1)} points, rank ${event.rank}` : "Without a rank in the competition: no points"].filter(Boolean).join("\n");
    return `<td class="${cls}" title="${escapeHtml(tip)}">${jump.status || jump.points == null ? `<span class="rk-status">${jump.status || ""}</span>` : jump.points.toFixed(1)}</td>`;
  };
  const head = '<th class="num">Rk</th><th>Name</th><th>NSA</th>' +
    `<th class="num sortable${sortBy === "total" ? " down" : ""}" data-sort="total" title="Sum of all competition rounds · click: sort">Total</th>` +
    '<th class="num block-end" title="Points behind the leader">Gap</th>' + rounds.map(headOf).join("");
  const body = rows.map((r) => `<tr class="${favClass(r)}"><td class="num">${r.rank}.</td>${nameCell(r)}${nsaCell(r)}` +
    `<td class="num total${sortBy === "total" ? " sorted" : ""}">${r.total.toFixed(1)}</td><td class="num block-end">${r.gap ? r.gap.toFixed(1).replace("-", "−") : ""}</td>` +
    `${rounds.map((c) => cellOf(r, c)).join("")}</tr>`).join("");
  const official = data.events.filter((e) => e.standing);
  const section = document.createElement("section");
  section.className = "ranking crl-page";
  section.innerHTML = rankingHead(`Four Hills Tournament · ${data.gender === "W" ? "Women" : "Men"}`, data.available, String(data.season), (a) => a.label,
    `${longDate(data.events[0].date)} – ${longDate(data.events[data.events.length - 1].date)}`, progressText(data.progress)) +
    rankingLayout(`<table class="ranking-table results-table crl-table tournee-table"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`, "",
      rankingInfo(["The points of all competition rounds are added up; the qualification does not count",
        "A disqualification in the 2nd round from 2025/26: the points of the 1st round are lost too (grey)"],
      [...(official.length ? [`FIS standings: ${official.map((e) => `<a href="${escapeHtml(e.standing)}" target="_blank" rel="noopener">${escapeHtml(e.place)}</a>`).join(" · ")}`] : []),
        "Point at a cell: distance, rank of the round and result of the competition", "Click a round: sort by it; rounds still to come: grey",
        "‹ › or the keys ← →: the season before / after", "The small number after the NSA: rank within the nation"]));
  workspace.append(section);
  wireRankingSection(section);
}

function renderSeasonList(workspace, data) {
  const sort = rankingSort();
  const sortBy = String(sort.get()).startsWith("e:") || sort.get() === "total" ? sort.get() : "total";
  const rows = sortRows(data.rows, sortBy);
  const head = '<th class="num">Rk</th><th>Name</th><th>NSA</th>' + data.events.map((e) => eventHead(e, sortBy)).join("") +
    `<th class="num sortable${sortBy === "total" ? " down" : ""}" data-sort="total" title="Sum of the season · click: sort">Sum</th>`;
  const body = rows.map((r) => `<tr class="${favClass(r)}"><td class="num">${r.rank}.</td>${nameCell(r)}${nsaCell(r)}` +
    data.events.map((e) => eventCell(r, e, sortBy, data)).join("") +
    `<td class="num total${sortBy === "total" ? " sorted" : ""}"${provisionalSumTip(provisionalSum(r, data.events))}>${r.total}</td></tr>`).join("");
  const section = document.createElement("section");
  section.className = "ranking crl-page";
  section.innerHTML = rankingHead(`${data.cup === "FC" ? "FIS Cup" : "Alpen Cup"} · ${data.gender === "W" ? "Women" : "Men"}`,
    data.available, data.season, (a) => a.label, "", progressText(data.progress), heldText(data.progress)) +
    rankingLayout(`<table class="ranking-table results-table crl-table"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`,
      quotaPerPeriod(data.quotas, data.gender),
      rankingInfo([], ["Standings of the season as the FIS lists them", "Click a competition: sort by it; competitions still to come: grey",
        "‹ › or the keys ← →: the season before / after", "The small number after the NSA: rank within the nation"]));
  workspace.append(section);
  wireRankingSection(section);
}

// ---------- JWSC ----------

// ---------- Cards: yellow and red cards of the season (FIS sanctions list, sie/sanctions.py) ----------
// Sub tabs List (sort, filter) · Suspended / open YC · Rules · Timeline (a bar per jumper).
const CARD_RULES = [
  "Every voluntary equipment DSQ or NPS (qualification, PCR, competition): a yellow card (YC), valid 12 months; involuntary (decided by the jury): none",
  "A second yellow card within 12 months: a red card (RC), out of that competition and the next 2; the jury may give a red card directly",
  "A second red card within 12 months of the first (its «red window»): out for 4 competitions",
  "Counted: competitions of the level of the suspension (WC, COC, FC) and a PCR; a cancelled competition counts, a mixed team does not",
  "With a World Cup yellow card in it: the nation has one quota place less at the next World Cup stage (the next two after a second red card)",
  "Major events (OWG, WSC, SFWSC, JWSC): no pending yellow cards; a sanction there counts for that event only, cup suspensions rest meanwhile",
  "The FIS reset all cards for 2026/27; cards exist from 2025/26 (YC/RC in the result lists), the list holds the current season",
];
const CARD_INFO = [
  "From the sanctions list of the FIS, fetched by every update (www.fis-ski.com › Ski Jumping › Documents › Equipment › Sanctions)",
  "Hover a row or bar: the cards of the jumper (newest first, the red window of a red card), the counted competitions of a suspension, the rule",
  "Timeline: yellow = yellow window (12 months); a red card ends the yellow window of the card before (both make the red card); " +
    "red = red window (12 months); half yellow half red = a yellow card in a red window (until the red window ends, then yellow); " +
    "dark red = a red card in a red window (4 competitions); hatched = suspended",
];
const cardsUi = () => {
  if (!state.cardsUi) {
    state.cardsUi = { view: "list", sort: { key: "date", up: false }, filter: { card: "", what: "", cup: "", nsa: "", status: "", q: "" } };
  }
  return state.cardsUi;
};
const cardDayLong = (iso) => (iso ? `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}` : "");
const cardDayShort = (iso) => (iso ? `${iso.slice(8, 10)}.${iso.slice(5, 7)}.` : "");
// one bar of the card timeline (Lists › YC › Timeline, Jumper › Equipment): yellow window, red window,
// yellow card in a red window (half/half), red card in a red window (dark), suspension hatched, the cards;
// x maps a day (ISO) to a percent of the track
const CARD_TIMELINE_LEGEND = '<div class="ct-legend"><span><i class="ct-key yellow"></i>yellow window (12 months)</span>' +
  '<span><i class="ct-key red"></i>red window after a red card (12 months: a second red card means 4 competitions)</span>' +
  '<span><i class="ct-key yellow-red"></i>yellow card in a red window</span><span><i class="ct-key dark"></i>red card in a red window</span>' +
  `<span title="${CARD_WAITING}"><i class="ct-key prov"></i>provisional red card</span>` +
  '<span><i class="ct-key suspended"></i>suspended</span><span><i class="card yellow-card"></i><i class="card red-card"></i>the card</span>' +
  '<span><i class="ct-key today"></i>today</span></div>';

// the highest cup of a jumper's cards (Lists › YC › Timeline)
const CARD_CUP_ORDER = ["OWG", "WSC", "SFWC", "WC", "GP", "COC", "ICOC", "FC", "WJC", "AC", "OPA"];
// QUA (a qualification of the FIS list): World Cup in winter, Grand Prix in summer (May to October)
const cardCup = (c) => (c.category === "QUA" ? (/-(0[5-9]|10)-/.test(c.race_date || "") ? "GP" : "WC") : c.category);
const topCup = (list) => list.map(cardCup).filter(Boolean)
  .sort((a, b) => ((CARD_CUP_ORDER.indexOf(a) + 1) || 99) - ((CARD_CUP_ORDER.indexOf(b) + 1) || 99))[0];

function cardTimelineBar(list, x, today) {
  // the state between two days where something changes
  const days = [...new Set(list.flatMap((c) => [c.race_date, c.valid_until, supersededDay(c)]).filter(Boolean))].sort();
  const reds = list.filter((c) => c.card === "Red");
  const yellowActive = (c, d) => c.card === "Yellow" && c.race_date <= d && d < c.valid_until && !(supersededDay(c) && supersededDay(c) <= d);
  const segments = [];
  for (let i = 0; i < days.length - 1; i++) {
    const [a, b] = [days[i], days[i + 1]];
    const window = reds.filter((r) => r.race_date <= a && a < r.valid_until);
    const second = window.some((r) => (r.red_number || 1) >= 2);
    const yellow = list.some((c) => yellowActive(c, a));
    const kind = window.some((r) => r.provisional) ? "prov" : second ? "dark" : yellow && window.length ? "yellow-red" : yellow ? "yellow" : window.length ? "red" : "";
    const lastSeg = segments[segments.length - 1];
    if (lastSeg && lastSeg.kind === kind && lastSeg.b === a) lastSeg.b = b;   // one piece: no hairline between equal parts
    else if (kind) segments.push({ kind, a, b });
  }
  const suspended = reds.filter((r) => r.start_from).map((r) =>
    `<span class="ct-suspended" style="left:${x(r.race_date)}%;width:${Math.max(x(r.start_from) - x(r.race_date), 0.4)}%"></span>`);
  const marks = list.map((c) => `<span class="ct-mark" style="left:${x(c.race_date)}%">${c.card === "Red"
    ? `<i class="card ${cardClass(c)}"></i>`.repeat((c.red_number || 1) >= 2 ? 2 : 1)
    : '<i class="card yellow-card"></i>'}</span>`);
  return segments.map((g) => `<span class="ct-seg ${g.kind}" style="left:${x(g.a)}%;width:${x(g.b) - x(g.a)}%"></span>`).join("") +
    suspended.join("") + `<span class="ct-today" style="left:${x(today)}%"></span>` + marks.join("");
}

const supersededDay = (c) => {
  const found = /of (\d{2})\.(\d{2})\.(\d{4})/.exec(c.superseded_by || "");
  return found ? `${found[3]}-${found[2]}-${found[1]}` : null;
};
function cardStatus(c, today) {
  if (c.provisional) return "provisional";
  if (c.card === "Red") return c.start_from && c.start_from > today ? "suspended" : "served";
  if (supersededDay(c)) return "→ red";
  return c.valid_until >= today ? "open" : "expired";
}
// The cards of a jumper in order: «1. YC 19.09.2026 COC Stams – … – Yellow window ends 18.09.2027»,
// «2. RC 09.12.2026 COC Lahti – … – Red window ends 08.12.2027», then the counted competitions of the
// suspension of the card hovered (newest first) and its rule.
// one line per card of a jumper, oldest first (YC timeline and the list cells)
const cardChainLines = (cards) => cards.map((c, i) => `${i + 1}. ${c.card === "Red" ? "RC" : "YC"} ${cardDayLong(c.race_date)} ${c.category} ${c.place} – ` +
  `${c.violation || ""}${c.remark ? ` (${c.remark})` : ""}${c.card === "Red" ? ` – Red window ends ${cardDayLong(c.valid_until)}${c.provisional ? ` – ${CARD_WAITING}` : ""}`
    : supersededDay(c) ? ` – became the red card of ${cardDayLong(supersededDay(c))}` : ` – Yellow window ends ${cardDayLong(c.valid_until)}`}`);
// The windows of a jumper's cards, oldest first: «Red window from 06.12.2026 to 05.12.2027», «Yellow window from …»;
// both when a yellow card follows a red one. A yellow card that became a red card has no window of its own; ended: «(ended)»
function cardWindowLines(cards) {
  const today = new Date().toISOString().slice(0, 10);
  return cards.filter((c) => c.card === "Red" || !supersededDay(c)).map((c) => `${c.card === "Red" ? "Red" : "Yellow"} window from ` +
    `${cardDayLong(c.valid_from || c.race_date)} to ${cardDayLong(c.valid_until)}${c.valid_until < today ? " (ended)" : ""}`);
}
function cardChainTip(card, byJumper) {
  const cards = byJumper.get(card.fis_code) || [card];
  const parts = [`${card.name} (${card.nsa}):\n${cardChainLines(cards).join("\n")}`, cardWindowLines(cards).join("\n")].filter(Boolean);
  if (card.card === "Red" && card.suspended) {
    let games = card.suspended.split("\n").filter(Boolean);
    if (games.some((g) => /counted/.test(g))) games = games.filter((g) => /counted/.test(g));
    games = games.map((g) => g.replace(/\s*[–-]\s*counted \d+ of \d+\s*$/, "")).reverse();
    parts.push(`Suspended (${card.suspension_count || games.length} competitions, start from ${cardDayLong(card.start_from)}):\n${games.join("\n")}`);
  }
  if (typeof articleText === "function" && card.violation) parts.push(articleText(card.violation));
  return parts.join("\n\n");
}

// A small table sorted by a click on a head (numbers by value, else text; again: the other way)
function sortSmallTable(table) {
  const heads = [...table.tHead.rows[0].cells];
  heads.forEach((th, i) => {
    th.classList.add("sortable");
    th.title = "Click: sort";
    th.addEventListener("click", () => {
      // the state of this head: up (A–Z, low first), down, or not sorted yet
      const up = th.classList.contains("down") ? false : th.classList.contains("up") ? true : null;
      const value = (tr) => { const cell = tr.cells[i]; return cell.dataset.v ?? cell.textContent.trim(); };
      const rows = [...table.tBodies[0].rows];
      const numeric = rows.every((tr) => value(tr) === "" || !Number.isNaN(Number(value(tr))));
      // first click: numbers high first, text A–Z; then the other way
      const ascending = up === null ? !numeric : !up;
      rows.sort((a, b) => (numeric ? Number(value(a) || 0) - Number(value(b) || 0) : String(value(a)).localeCompare(String(value(b)))) * (ascending ? 1 : -1));
      heads.forEach((h) => h.classList.remove("up", "down"));
      th.classList.add(ascending ? "up" : "down");
      table.tBodies[0].append(...rows);
    });
  });
}

function renderCards(workspace, data) {
  const ui = cardsUi();
  const today = data.today;
  const all = data.cards.map((c) => ({ ...c, status: cardStatus(c, today) }));
  const byJumper = new Map();
  for (const c of [...all].sort((a, b) => a.race_date.localeCompare(b.race_date))) {
    if (!byJumper.has(c.fis_code)) byJumper.set(c.fis_code, []);
    byJumper.get(c.fis_code).push(c);
  }
  const icon = (c) => `<i class="card ${cardClass(c)}"></i>`;
  const red = all.filter((c) => c.card === "Red").length;
  const section = document.createElement("section");
  section.className = "ranking crl-page cards-page";
  // the season: ‹ › (2025/26 from the DSQ/NPS of the result lists, sie.cards)
  const source = data.derived
    ? '<span title="2025/26: every DSQ/NPS (not training) counts as a yellow card, the next one as a red card; windows to the end of period VII">from the DSQ/NPS of the result lists</span>'
    : `<a href="https://www.fis-ski.com/DB/v2/download/sanctions/jp" target="_blank" rel="noopener" ` +
      `title="FIS Sanctions Ski Jumping: the current list of the FIS (xlsx)">FIS sanctions list of ${longDate((data.fetched || "").slice(0, 10))}</a>`;
  const head = rankingHead(`Cards · ${data.gender === "W" ? "Women" : "Men"}`, data.available.map((season) => ({ season })),
    String(data.season), (a) => `${a.season - 1}/${String(a.season).slice(2)}`,
    `<span class="cards-count">${all.length} cards</span>, ${red} red · ${source}`, "");
  // the filters (List and Timeline)
  const options = (key, values, label) => `<label>${label} <select data-filter="${key}"><option value="">all</option>${values.map((v) =>
    `<option${ui.filter[key] === v ? " selected" : ""}>${escapeHtml(v)}</option>`).join("")}</select></label>`;
  const uniq = (get) => [...new Set(all.map(get).filter(Boolean))].sort();
  const filters = `<div class="cards-filters">${options("card", ["Yellow", "Red"], "Card")}${options("what", uniq((c) => c.sanction), "What")}` +
    `${options("cup", uniq((c) => c.category), "Cup")}${options("nsa", uniq((c) => c.nsa), "NSA")}` +
    `${options("status", ["open", "suspended", "provisional", "served", "→ red", "expired"], "State")}` +
    `<label>Search <input type="search" data-filter="q" value="${escapeHtml(ui.filter.q)}" placeholder="name, place, reason"></label></div>`;
  const matches = (c) => {
    const f = ui.filter;
    const q = f.q.trim().toLowerCase();
    return (!f.card || c.card === f.card) && (!f.what || c.sanction === f.what) && (!f.cup || c.category === f.cup) &&
      (!f.nsa || c.nsa === f.nsa) && (!f.status || c.status === f.status) &&
      (!q || `${c.name} ${c.place} ${c.violation} ${c.remark || ""}`.toLowerCase().includes(q));
  };
  const finish = (html) => {
    section.innerHTML = head + html;
    workspace.append(section);
    wireRankingSection(section);
  };
  const wireFilters = (draw) => section.querySelectorAll("[data-filter]").forEach((el) => el.addEventListener(el.tagName === "INPUT" ? "input" : "change", () => {
    ui.filter[el.dataset.filter] = el.value;
    draw();
  }));
  const setCount = (n) => { section.querySelector(".cards-count").textContent = n === all.length ? `${all.length} cards` : `${n} of ${all.length} cards`; };

  if (ui.view === "list") {
    const columns = [["date", "Date", (c) => c.race_date], ["name", "Name", (c) => c.name], ["nsa", "NSA", (c) => c.nsa],
      ["card", "Card", (c) => `${c.card}${c.red_number || ""}`], ["what", "What", (c) => c.sanction], ["cup", "Cup", (c) => c.category],
      ["place", "Place", (c) => c.place], ["reason", "Reason", (c) => c.violation], ["state", "State", (c) => `${c.status} ${c.start_from || c.valid_until}`]];
    const stateText = (c) => {
      if (c.provisional) return `<span title="${CARD_WAITING}">provisional</span> · red window until ${cardDayShort(c.valid_until)}${c.valid_until.slice(2, 4)}`;
      if (c.card === "Red") return `${c.suspension_count || ""} comp.${c.suspension_level ? ` ${c.suspension_level}` : ""} · start from ${cardDayShort(c.start_from)}` +
        `${c.status === "suspended" ? " · <b>suspended</b>" : " · served"}${c.quota_cut ? ` · ${c.nsa} −${c.quota_cut} quota` : ""}` +
        ` · red window until ${cardDayShort(c.valid_until)}${c.valid_until.slice(2, 4)}`;
      if (c.status === "→ red") return `→ red card ${cardDayShort(supersededDay(c))}`;
      return `${c.status} until ${cardDayShort(c.valid_until)}${c.valid_until.slice(2, 4)}`;
    };
    const row = (c) => `<tr class="${favClass(c)}" title="${escapeHtml(cardChainTip(c, byJumper))}"><td>${cardDayShort(c.race_date)}</td>` +
      `${nameCell(c)}${nsaCell(c)}<td>${icon(c)}${c.card === "Red" ? `Red${c.red_number ? ` (${c.red_number}.)` : ""}` : "Yellow"}</td>` +
      `<td>${escapeHtml(c.sanction || "")}</td><td>${escapeHtml(c.category || "")}</td><td>${escapeHtml(c.place || "")}</td>` +
      `<td class="violation">${escapeHtml(c.violation || "")}${c.remark ? ` <span class="muted">· ${escapeHtml(c.remark)}</span>` : ""}</td>` +
      `<td>${stateText(c)}</td></tr>`;
    const headRow = () => columns.map(([key, text]) => `<th class="sortable${ui.sort.key === key ? (ui.sort.up ? " up" : " down") : ""}" ` +
      `data-csort="${key}" title="Click: sort">${text}</th>`).join("");
    finish(filters + `<table class="ranking-table results-table cards-table"><thead><tr>${headRow()}</tr></thead><tbody></tbody></table>`);
    const draw = () => {
      const get = columns.find(([key]) => key === ui.sort.key)[2];
      const rows = all.filter(matches).sort((a, b) => String(get(a) ?? "").localeCompare(String(get(b) ?? ""), undefined, { numeric: true }) *
        (ui.sort.up ? 1 : -1) || b.race_date.localeCompare(a.race_date));
      section.querySelector(".cards-table tbody").innerHTML = rows.map(row).join("") ||
        `<tr><td colspan="${columns.length}" class="muted">no card with these filters</td></tr>`;
      section.querySelectorAll(".cards-table tbody a[data-jumper]").forEach((a) => a.addEventListener("click", async (event) => {
        event.preventDefault();
        await selectJumper(Number(a.dataset.jumper));
        await setPage("jumper");
      }));
      setCount(rows.length);
    };
    section.querySelector(".cards-table thead").addEventListener("click", (event) => {
      const th = event.target.closest("th[data-csort]");
      if (!th) return;
      const key = th.dataset.csort;
      ui.sort = { key, up: ui.sort.key === key ? !ui.sort.up : ["name", "nsa", "place", "cup", "what", "reason"].includes(key) };
      section.querySelector(".cards-table thead tr").innerHTML = headRow();
      draw();
    });
    wireFilters(draw);
    draw();
    return;
  }

  if (ui.view === "now") {
    const suspended = all.filter((c) => c.status === "suspended");
    const open = all.filter((c) => c.status === "open");
    // small tables with heads; a click on a head sorts (data-v: the value to sort by)
    const small = (rows, columns) => (rows.length ? `<table class="ranking-table crl-quota cards-small sortable-small"><thead><tr>` +
      `<th>Name</th><th>NSA</th>${columns.map(([head]) => `<th>${head}</th>`).join("")}</tr></thead><tbody>${rows.map((c) =>
      `<tr class="${favClass(c)}" title="${escapeHtml(cardChainTip(c, byJumper))}">${nameCell(c).replace("<td", `<td data-v="${escapeHtml(c.name)}"`)}` +
      `<td data-v="${c.nsa}">${rankingFlag(c.nsa)}${c.nsa}</td>${columns.map(([, value, text]) => `<td data-v="${escapeHtml(String(value(c) ?? ""))}">${text(c)}</td>`).join("")}</tr>`)
      .join("")}</tbody></table>` : '<p class="crl-note">none</p>');
    const nations = new Map();
    for (const c of all) {
      const n = nations.get(c.nsa) || { nsa: c.nsa, yellow: 0, red: 0, cards: [] };
      n[c.card === "Red" ? "red" : "yellow"] += 1;
      n.cards.push(c);
      nations.set(c.nsa, n);
    }
    // tooltip: the cards of the nation, red first, each by date: «09.12.2026 COC Lahti – NAME – rule»
    const nationTip = (n, which) => {
      const line = (c) => `${c.card === "Red" ? "RC" : "YC"} ${cardDayLong(c.race_date)} ${c.category} ${c.place} – ${c.name} – ${c.violation || ""}`;
      const group = (card) => n.cards.filter((c) => c.card === card).sort((a, b) => a.race_date.localeCompare(b.race_date)).map(line);
      const red = group("Red"), yellow = group("Yellow");
      const parts = [];
      if (which !== "yellow" && red.length) parts.push(`Red cards ${n.nsa} (${red.length}):\n${red.join("\n")}`);
      if (which !== "red" && yellow.length) parts.push(`Yellow cards ${n.nsa} (${yellow.length}):\n${yellow.join("\n")}`);
      return escapeHtml(parts.join("\n\n"));
    };
    const perNation = [...nations.values()].sort((a, b) => b.yellow + b.red - a.yellow - a.red || b.red - a.red || a.nsa.localeCompare(b.nsa));
    const article = (v) => (/^(SCE C [\d.]+|ICR [\d.]+)/.exec(v || "") || [, v || "?"])[1];
    const rules = new Map();
    for (const c of all) {
      const key = article(c.violation);
      const r = rules.get(key) || { key, n: 0, text: c.violation };
      r.n += 1;
      rules.set(key, r);
    }
    const perRule = [...rules.values()].sort((a, b) => b.n - a.n || a.key.localeCompare(b.key));
    finish(`<div class="cards-now">` +
      `<div><h4>Suspended now (${suspended.length})</h4>${small(suspended, [["Card", (c) => c.race_date, (c) => cardDayShort(c.race_date)], ["Cup", (c) => c.category, (c) => escapeHtml(c.category)],
        ["Until", (c) => c.suspension_until, (c) => `${cardDayShort(c.suspension_until)}${(c.suspension_until || "").slice(2, 4)}`]])}</div>` +
      `<div><h4>Open yellow card (${open.length})</h4><p class="crl-note">the next card is red</p>` +
      `${small(open, [["Card", (c) => c.race_date, (c) => cardDayShort(c.race_date)], ["Cup", (c) => c.category, (c) => escapeHtml(c.category)],
        ["Until", (c) => c.valid_until, (c) => `${cardDayShort(c.valid_until)}${c.valid_until.slice(2, 4)}`]])}</div>` +
      `<div><h4>Cards per nation</h4><table class="ranking-table crl-quota cards-small sortable-small"><thead><tr><th>NSA</th>` +
      `<th class="ctr"><i class="card yellow-card"></i></th><th class="ctr"><i class="card red-card"></i></th></tr></thead><tbody>` +
      perNation.map((n) => `<tr class="${favClass(n)}"><td data-v="${n.nsa}" title="${nationTip(n, "all")}">${rankingFlag(n.nsa)}${n.nsa}</td>` +
        `<td class="ctr" data-v="${n.yellow}"${n.yellow ? ` title="${nationTip(n, "yellow")}"` : ""}>${n.yellow || ""}</td>` +
        `<td class="ctr" data-v="${n.red}"${n.red ? ` title="${nationTip(n, "red")}"` : ""}>${n.red || ""}</td></tr>`).join("") + "</tbody></table></div>" +
      `<div><h4>Cards per rule</h4><table class="ranking-table crl-quota cards-small sortable-small"><thead><tr><th>Rule</th><th>Text</th>` +
      `<th class="num">Cards</th></tr></thead><tbody>${perRule.map((r) =>
        `<tr title="${escapeHtml(typeof articleText === "function" ? articleText(r.text) : r.text)}"><td>${escapeHtml(r.key)}</td>` +
        `<td>${escapeHtml((r.text || "").replace(/^(SCE C [\d.]+|ICR [\d.]+)\s*-\s*/, "").slice(0, 44))}</td><td class="num" data-v="${r.n}">${r.n}</td></tr>`).join("")}` +
      "</tbody></table></div></div>");
    section.querySelectorAll("table.sortable-small").forEach(sortSmallTable);
    return;
  }

  if (ui.view === "rules") {
    finish(`<div class="cards-rules"><h4>Rules</h4><ul>${CARD_RULES.map((r) => `<li>${r}</li>`).join("")}</ul>` +
      `<h4>Info</h4><ul>${CARD_INFO.map((r) => `<li>${r}</li>`).join("")}</ul>` +
      `<p class="crl-note">Sources: FIS «Sanction system for equipment violation in ski jumping and Nordic combined», ` +
      `annex 1 (sanction guide) and annex 2 (standard jury decision table), 2026/27.</p></div>`);
    return;
  }

  // Timeline: one bar per jumper from his first card to the end of the last window; beside it a table
  // Name · NSA · Place · Card (of his newest card), Cup: the highest cup of his cards; the heads sort (again: the other way)
  const legend = CARD_TIMELINE_LEGEND;
  finish(filters + legend + '<div class="cards-timeline"></div>');
  const box = section.querySelector(".cards-timeline");
  if (!ui.tlSort) ui.tlSort = { key: "date", up: false };
  const tlColumns = [["name", "Name", (l) => l[l.length - 1].name], ["nsa", "NSA", (l) => l[l.length - 1].nsa],
    ["cup", "Cup", (l) => String(((CARD_CUP_ORDER.indexOf(topCup(l)) + 1) || 99) + 100)], ["place", "Place", (l) => l[l.length - 1].place], ["date", "Card", (l) => l[l.length - 1].race_date]];
  const draw = () => {
    const get = tlColumns.find(([key]) => key === ui.tlSort.key)[2];
    const jumpers = [...byJumper.values()].filter((list) => list.some(matches))
      .sort((a, b) => String(get(a)).localeCompare(String(get(b))) * (ui.tlSort.up ? 1 : -1) ||
        b[b.length - 1].race_date.localeCompare(a[a.length - 1].race_date));
    setCount(jumpers.reduce((n, list) => n + list.length, 0));
    if (!jumpers.length) { box.innerHTML = '<p class="crl-note">no card with these filters</p>'; return; }
    const ms = (iso) => Date.parse(`${iso}T00:00:00Z`);
    // the whole season and 12 months after it (a card of the last competition: its window to the end):
    // July of the season to April two years later; 2025/26 (from the DSQ/NPS): the windows end with period VII
    const first = all.reduce((m, c) => (c.race_date < m ? c.race_date : m), today);
    const last = all.reduce((m, c) => (c.valid_until > m ? c.valid_until : m), today);
    const begin = `${data.season - 1}-07-01`;
    const end = data.derived ? `${data.season}-05-01` : `${data.season + 1}-05-01`;
    const from = ms(first < begin ? `${first.slice(0, 7)}-01` : begin);
    const lastMonth = new Date(ms(last));
    const to = Math.max(ms(end), Date.UTC(lastMonth.getUTCFullYear(), lastMonth.getUTCMonth() + 1, 1));
    const x = (iso) => ((ms(iso) - from) / (to - from)) * 100;
    const ticks = [];
    for (let d = new Date(from); d.getTime() < to; d.setUTCMonth(d.getUTCMonth() + 1)) {
      ticks.push({ at: ((d.getTime() - from) / (to - from)) * 100, text: d.getUTCMonth() === 0 || !ticks.length
        ? `${String(d.getUTCMonth() + 1).padStart(2, "0")}.${String(d.getUTCFullYear()).slice(2)}` : String(d.getUTCMonth() + 1).padStart(2, "0") });
    }
    const heads = tlColumns.map(([key, text]) => `<span class="ct-col ct-${key} sortable${ui.tlSort.key === key ? (ui.tlSort.up ? " up" : " down") : ""}" ` +
      `data-tsort="${key}" title="Click: sort">${text}</span>`).join("");
    const axis = `<div class="ct-row ct-axis">${heads}<div class="ct-track">${ticks.map((t) =>
      `<span class="ct-tick" style="left:${t.at}%">${t.text}</span>`).join("")}</div></div>`;
    const bar = (list) => cardTimelineBar(list, x, today);
    box.innerHTML = axis + jumpers.map((list) => {
      const c = list[list.length - 1];
      return `<div class="ct-row ${favClass(c)}" title="${escapeHtml(cardChainTip(c, byJumper))}">` +
        `<span class="ct-col ct-name"><a href="#jumper=${c.fis_code}" data-jumper="${c.fis_code}">${escapeHtml(c.name)}</a></span>` +
        `<span class="ct-col ct-nsa">${rankingFlag(c.nsa)}${c.nsa}</span><span class="ct-col ct-cup">${escapeHtml(topCup(list) || "")}</span>` +
        `<span class="ct-col ct-place">${escapeHtml(c.place || "")}</span><span class="ct-col ct-date">${cardDayShort(c.race_date)}</span>` +
        `<div class="ct-track">${bar(list)}</div></div>`;
    }).join("");
    box.querySelectorAll("a[data-jumper]").forEach((a) => a.addEventListener("click", async (event) => {
      event.preventDefault();
      await selectJumper(Number(a.dataset.jumper));
      await setPage("jumper");
    }));
    box.querySelectorAll("[data-tsort]").forEach((el) => el.addEventListener("click", () => {
      const key = el.dataset.tsort;
      ui.tlSort = { key, up: ui.tlSort.key === key ? !ui.tlSort.up : key !== "date" };
      draw();
    }));
  };
  wireFilters(draw);
  draw();
}

// ---------- Tournament: overall rating from the pairwise comparisons (sie/tournament.py) ----------

// SJELO: fixed since 2026-12-20 (52 weeks, competition and qualification, half-life 4 weeks with jumping; backtest
// rating-test/training.py); kept in the browser: the view, the size of the matrix and ▲▼
const SJ_VIEWS = ["elo", "golf", "field", "levels", "h2h", "matrix"];
const TOURNAMENT_DEFAULT = { top: 30, compare: 7, view: "elo" };
const tournamentSettings = () => {
  if (!state.tournament) {
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem("sie.tournament") || "{}"); } catch { saved = {}; }
    const keep = Object.fromEntries(["view", "top", "compare"].filter((k) => k in saved).map((k) => [k, saved[k]]));
    state.tournament = { ...TOURNAMENT_DEFAULT, ...keep };
    // before 2026-12-20: «list» and «history»
    if (!SJ_VIEWS.includes(state.tournament.view)) state.tournament.view = "elo";
  }
  return state.tournament;
};
const saveTournament = () => {
  const { view, top, compare } = tournamentSettings();
  localStorage.setItem("sie.tournament", JSON.stringify({ view, top, compare }));
};
const dayParam = () => (state.sjDay ? `&until=${state.sjDay}` : "");
function tournamentQuery() {
  const t = tournamentSettings();
  if (["golf", "field"].includes(t.view)) return "list=elo_days";   // they load their own data
  return `list=tournament${dayParam()}&top=${t.top}&compare=${t.compare}`;
}
const TOURNAMENT_CHOICES = {
  compare: [[0, "off"], [7, "7 days"], [14, "14 days"], [30, "30 days"], [90, "90 days"]],
  top: [[10, "10"], [20, "20"], [30, "30"], [40, "40"]],
};
const pct = (p, digits = 0) => `${(100 * p).toFixed(digits)} %`;

// ▲ 3 green, ▼ 2 red, «new» blue, no change grey
function moveCell(r) {
  if (!("move" in r)) return "";
  if (r.move === null) return '<td class="tm-move new" title="Not rated before">new</td>';
  if (!r.move) return '<td class="tm-move same">–</td>';
  return `<td class="tm-move ${r.move > 0 ? "up" : "down"}" title="${r.move > 0 ? "Up" : "Down"} ${Math.abs(r.move)} ` +
    `place${Math.abs(r.move) > 1 ? "s" : ""}">${r.move > 0 ? "▲" : "▼"} ${Math.abs(r.move)}</td>`;
}
const signed = (x, digits = 0) => (x === null || x === undefined ? "" : `${x > 0 ? "+" : x < 0 ? "−" : ""}${Math.abs(x).toFixed(digits)}`);

// The head of a list: the title, ‹ the day › (each Sunday and the last update; the same for SJELO, SJP52, Levels, H2H
// and Matrix, state.sjDay, «» = the latest; not kept), the controls and a note.
function dayHead(title, dates, until, controls = "", note = "") {
  const days = [...dates].reverse();   // the newest first: ‹ = older (next option), as in the other lists
  const at = Math.max(0, days.findIndex((d) => d <= until));
  return `<div class="rk-head"><h3>${title}</h3><div class="rk-period">` +
    `<button class="rk-step" data-step="1" title="One week older (←)"${at >= days.length - 1 ? " disabled" : ""}>‹</button>` +
    `<select class="sj-day" title="The list of this day: each Sunday, and the last update">${days.map((d, i) =>
      `<option value="${i ? d : ""}"${i === at ? " selected" : ""}>${longDate(d)}${i ? "" : " (latest)"}</option>`).join("")}</select>` +
    `<button class="rk-step" data-step="-1" title="One week newer (→)"${at <= 0 ? " disabled" : ""}>›</button></div>` +
    `${controls ? `<div class="tm-ctls">${controls}</div>` : ""}<span class="rk-note">${note}</span></div>`;
}
function wireDay(root, onChange) {
  const select = root.querySelector(".sj-day");
  if (!select) return;
  const choose = () => {
    state.sjDay = select.value;
    root.querySelector(".rk-head .rk-note").textContent = "Loading …";
    onChange();
  };
  select.addEventListener("change", choose);
  root.querySelectorAll(".rk-step").forEach((b) => b.addEventListener("click", () => {
    const next = select.selectedIndex + Number(b.dataset.step);
    if (next < 0 || next >= select.options.length) return;
    select.selectedIndex = next;
    choose();
  }));
}
const tournamentSelect = (key, label) => `<label class="tm-ctl">${label} <select data-tm="${key}">` +
  TOURNAMENT_CHOICES[key].map(([v, text]) => `<option value="${v}"${String(tournamentSettings()[key]) === String(v) ? " selected" : ""}>${text}` +
    `${v === TOURNAMENT_DEFAULT[key] ? " (default)" : ""}</option>`).join("") + "</select></label>";
function wireTournament(root, onChange) {
  root.querySelectorAll("[data-tm]").forEach((el) => el.addEventListener("change", () => {
    tournamentSettings()[el.dataset.tm] = Number(el.value);
    saveTournament();
    onChange();
  }));
}
function openSjView(view) {
  selectRankingList(`${state.rankingGender}.tournament.${view}`);
}

function renderTournament(workspace, data) {
  const t = tournamentSettings();
  const gender = data.gender === "W" ? "Women" : "Men";
  const section = document.createElement("section");
  section.className = "ranking crl-page tournament";
  section.innerHTML = '<div class="sj-view"></div>';
  workspace.append(section);
  const view = section.querySelector(".sj-view");
  if (t.view === "golf" || t.view === "field") {
    view.innerHTML = '<p class="crl-note">Loading …</p>';
    (t.view === "field" ? renderGolfField : renderGolf)(view, data.gender);
    return;
  }
  const titles = { levels: "SJELO Levels", h2h: "Head to Head", matrix: "Head to Head Matrix" };
  const head = dayHead(`${titles[t.view] || "SJELO"} · ${gender}`, data.dates, data.until,
    t.view === "elo" ? tournamentSelect("compare", "▲▼ against") : t.view === "matrix" ? tournamentSelect("top", "Best") : "",
    data.rows.length ? `${data.start ? longDate(data.start) : ""} – ${longDate(data.until)} · ${data.rounds} rounds · ${data.rows.length} jumpers` : "");
  const draw = (html) => {
    view.innerHTML = head + html;
    wireDay(view, renderWorkspace);
    wireTournament(view, renderWorkspace);
  };
  if (!data.rows.length) { draw('<p class="placeholder">No list: too few jumps in the 52 weeks before this day.</p>'); return; }
  const duel = startHeadToHead(data);
  if (t.view === "h2h") {
    draw('<div class="tm-h2h"></div>');
    renderEloDuel(view, data);
    return;
  }
  if (t.view === "levels") {
    draw('<div class="tm-hist-pair"><div class="tm-hist-chart" data-chart="rank"></div><div class="tm-hist-chart" data-chart="box"></div></div>' +
      eloLevelsText(data));
    wireRankingSection(view.querySelector(".tm-levels-info"));
    drawEloLevels(view, data);
    return;
  }
  if (t.view === "matrix") {
    draw(rankingLayout('<div><p class="rk-note">Chance that the row beats the column in one jump · click a field: head-to-head</p><div class="tm-matrix"></div></div>',
      tournamentVotes(data), rankingInfo([], [
        `Per pair (observed soft wins + ${data.k} × model) / (comparisons + ${data.k}); never met in the 52 weeks: the model`,
        "Model: Bradley-Terry, the strength of both jumpers in SJELO", "Condorcet winner: ahead of each other one in the matrix",
      ])));
    wireRankingSection(view.querySelector(".crl-layout"));
    drawTournamentMatrix(view.querySelector(".tm-matrix"), data);
    return;
  }
  const info = rankingInfo([], [
    "Every competition and qualification round of all cups on hills from HS 85 on in the 52 weeks before the day of the list compares each pair of jumpers in it",
    `The points difference gives a soft win: P = Φ(diff / (σ√2)), σ = ${data.sigma} points: one point ahead ≈ half a win, 20 points almost a full one`,
    "Each round weighs 0.5 ^ (age / 4), the age in weeks with jumping: a week without jumping does not age (no change in the spring break); every jump counts the same",
    "Bradley-Terry on the soft wins: a strength per jumper, also for pairs that never met (through the jumpers in between)",
    `SJELO: on the chess scale (400 more = 10 : 1 per jump), place ${data.gender === "W" ? 80 : 200} of the list = 1500; ± standard error`,
    `▲▼ and Δ SJELO: against the list of ${data.compare ? longDate(data.compare_until) : "–"} `,
    "pts: expected points per jump against the first (linear model points = jumper + round)",
    "Not in the list: fewer than 25 weighted comparisons, or a group that has met nobody else yet (the Alpen Cup at the start of a season)",
    "A, then B beside two jumpers: the head-to-head of both",
    "The charts: the same list of each Sunday",
    "Default chosen by a backtest (the lists since July 2023 against the competitions of the next 8 weeks, 1.3 million pairs): " +
      "weeks with jumping, half-life 4, better than 30 calendar days for men (77.3 % of the pairs right), the same for women (80 %), " +
      "steadier (summer: a third of the rank changes); training and trial changed less than 0.1 %",
  ]);
  const cups = (r) => Object.entries(r.cups).map(([c, n]) => `${c} ${n}`).join(" · ");
  const body = data.rows.map((r) => `<tr class="${favClass(r)}" data-fis="${r.fis_code}"><td class="num">${r.rank}.</td>` +
    `${moveCell(r)}${nameCell(r)}${nsaCell(r)}<td class="num tm-elo">${r.elo}</td><td class="num tm-se">±${r.se}</td>` +
    (data.compare ? `<td class="num tm-delta ${r.elo_change > 0 ? "up" : r.elo_change < 0 ? "down" : ""}">${signed(r.elo_change)}</td>` : "") +
    `<td class="num">${pct(r.p_first)}</td><td class="num">${signed(r.theta, 1)}</td>` +
    `<td class="num" title="${cups(r)}">${r.rounds}</td><td class="num">${r.last ? shortDate(r.last) : ""}</td>` +
    `<td class="tm-pick"><button data-pick="a" class="${r.fis_code === duel.a ? "on" : ""}" title="Head-to-head: A">A</button><button data-pick="b" title="Head-to-head against A: opens H2H">B</button></td></tr>`).join("");
  const table = '<table class="ranking-table results-table crl-table tm-table"><thead><tr>' +
    '<th class="num">Rk</th><th title="Against the list of «▲▼ against» days before">▲▼</th><th>Name</th><th>NSA</th>' +
    '<th class="num" title="SJELO on the chess scale: 400 more = odds 10 : 1 per jump; 1500: place 200 of the list (men), 80 (women)">SJELO</th>' +
    '<th class="num" title="Standard error">±</th>' +
    (data.compare ? `<th class="num" title="SJELO change against ${longDate(data.compare_until)}">Δ SJELO</th>` : "") +
    '<th class="num" title="Chance to be ahead of the first in one jump">vs 1st</th>' +
    '<th class="num" title="Expected points per jump against the first (linear model)">pts</th>' +
    '<th class="num" title="Rounds in the 52 weeks (point at a number: per cup)">Rds</th><th class="num">Last</th>' +
    '<th title="A: the first jumper, B: the second one and open H2H">H2H</th></tr></thead>' + `<tbody>${body}</tbody></table>`;
  draw(rankingLayout(table, '<div class="golf-lines"></div>', info));
  const layout = view.querySelector(".crl-layout");
  layout.classList.add("golf-layout");
  wireRankingSection(layout);
  view.querySelectorAll("button[data-pick]").forEach((button) => button.addEventListener("click", () => {
    duel[button.dataset.pick] = Number(button.closest("tr").dataset.fis);
    if (button.dataset.pick === "b") openSjView("h2h");
    else view.querySelectorAll('button[data-pick="a"]').forEach((b) => b.classList.toggle("on", b === button));
  }));
  renderLines(view.querySelector(".golf-lines"), data.gender, "elo", { day: data.until, from: yearBefore(data.until) });
}
const yearBefore = (day) => jovIso(jovMs(day) - 364 * 86400000);   // the 52 weeks of a list

// The two jumpers of the head-to-head (kept while the page is open); not in the list: the first two.
function startHeadToHead(data) {
  const rows = data.rows;
  state.eloDuel = state.eloDuel || {};
  const h = state.eloDuel[data.gender] = state.eloDuel[data.gender] || {};
  if (!rows.some((r) => r.fis_code === h.a)) h.a = rows[0].fis_code;
  if (!rows.some((r) => r.fis_code === h.b) || h.b === h.a) h.b = (rows.find((r) => r.fis_code !== h.a) || rows[0]).fis_code;
  return h;
}

function tournamentVotes(data) {
  const l = data.votes;
  const m = data.matrix;
  const name = (fis) => (data.rows.find((r) => r.fis_code === fis) || {}).name || fis;
  const copeland = l.copeland.map((c, k) => [c, k]).sort((a, b) => b[0] - a[0]).slice(0, 5)
    .map(([c, k]) => `${escapeHtml(m.names[k])} ${c}`).join(" · ");
  return `<div class="tm-votes"><h4>Voting rules <small>best ${m.fis.length}</small></h4>` +
    `<p class="rk-note">${l.condorcet ? `Condorcet winner: <b>${escapeHtml(name(l.condorcet))}</b> (ahead of each other one head to head)`
      : "No Condorcet winner: nobody is ahead of every other one"} · ` +
    `cycles A&gt;B&gt;C&gt;A: ${l.cycles} of ${l.triads} triads<br>Copeland (duels won): ${copeland}</p></div>`;
}

async function renderEloDuel(section, data) {
  const box = section.querySelector(".tm-h2h");
  if (!box) return;
  const h = state.eloDuel[data.gender];
  box.innerHTML = `<div class="tm-h2h-pick"><span class="tm-tag a">A</span><span data-h2h="a"></span>` +
    `<span class="tm-tag b">B</span><span data-h2h="b"></span></div><div class="tm-h2h-out">Loading …</div>`;
  box.querySelectorAll("[data-h2h]").forEach((slot) => slot.replaceWith(duelCombo(data.rows, h[slot.dataset.h2h], (fis) => {
    h[slot.dataset.h2h] = fis;
    renderEloDuel(section, data);
  })));
  let r, golf;
  try {
    [r, golf] = await Promise.all([getJson(`/api/ranking?gender=${data.gender}&list=h2h&a=${h.a}&b=${h.b}${dayParam()}`),
      duelGolf(data.gender).catch(() => null)]);
  } catch (error) {
    box.querySelector(".tm-h2h-out").textContent = `Not loaded: ${error.message}`;
    return;
  }
  const out = box.querySelector(".tm-h2h-out");
  if (!out || !out.isConnected || h.a !== r.a || h.b !== r.b) return;
  if (r.error) { out.textContent = r.error; return; }
  const [a, b] = r.names.map((n) => escapeHtml(n.split(" ")[0]));
  const bar = (p) => `<span class="tm-duel"><span style="width:${(100 * p).toFixed(1)}%"></span></span>`;
  const meetings = r.meetings.map((m) => `<tr><td>${shortDate(m.date)}</td><td>${escapeHtml(shortPlace(m.place))}</td>` +
    `<td>${m.cup}</td><td>${m.round}</td><td><a class="rk-pdf" href="/pdf/${m.round_id}/rl" target="_blank" rel="noopener" title="FIS result list">PDF</a></td>` +
    `<td class="ctr${m.a > m.b ? " win" : ""}">${m.a.toFixed(1)}</td><td class="ctr${m.b > m.a ? " win" : ""}">${m.b.toFixed(1)}</td>` +
    `<td class="num ${m.a > m.b ? "a" : m.b > m.a ? "b" : ""}">${signed(m.a - m.b, 1)}</td></tr>`).join("");
  out.innerHTML = `<div><table class="tm-h2h-table"><tr><th></th><th class="num">${a}</th><th class="num">${b}</th></tr>` +
    `<tr><td>ahead in one jump</td><td class="num"><b>${pct(r.p_jump)}</b></td><td class="num">${pct(1 - r.p_jump)}</td></tr>` +
    `<tr><td colspan="3">${bar(r.p_jump)}</td></tr>` +
    `<tr><td>ahead after two jumps</td><td class="num"><b>${pct(r.p_comp)}</b></td><td class="num">${pct(1 - r.p_comp)}</td></tr>` +
    `<tr><td>SJELO difference</td><td class="num" colspan="2">${signed(r.elo_diff)} ± ${r.elo_se}</td></tr>` +
    `<tr><td>expected points per jump</td><td class="num" colspan="2">${signed(r.points, 1)} (σ of one jump ${r.sigma})</td></tr>` +
    duelStanding("SJELO", data.rows, "elo", h) + duelStanding("SJP52", golf && golf.rows, "total", h) + "</table>" +
    (r.count ? `<p class="rk-note">Met in ${r.count} rounds of the 52 weeks: ${a} ahead ${r.ahead}×, ${b} ${r.count - r.ahead}× · ` +
      `on average ${signed(r.mean_diff, 1)} points · soft wins ${pct(r.soft)} (weighted)${r.count > r.meetings.length ? ` · the last ${r.meetings.length} on the right` : ""}</p></div>` +
      `<table class="ranking-table results-table crl-table tm-meet"><thead><tr><th>Date</th><th>Place</th><th>Cup</th><th>Round</th><th>RL</th>` +
      `<th class="ctr a">${a}</th><th class="ctr b">${b}</th><th class="num" title="Round points ${a} − ${b}: blue ${a} ahead, red ${b} ahead">Difference</th></tr></thead>` +
      `<tbody>${meetings}</tbody></table>`
      : '<p class="rk-note">Never met in the 52 weeks: the prediction comes from the jumpers both met (Bradley-Terry).</p></div>');
}

// H2H: SJELO and SJP52 of A and B on the day of the list: «1652 · 64.»
function duelStanding(label, rows, key, h) {
  const of = (fis) => {
    const row = (rows || []).find((x) => x.fis_code === fis);
    return row ? `${row[key]} <small>· ${row.rank}.</small>` : rows ? "–" : "…";
  };
  return `<tr title="${label} on the day of the list: value · rank"><td>${label}</td><td class="num">${of(h.a)}</td><td class="num">${of(h.b)}</td></tr>`;
}
// the SJP52 list of the day (the same request as the tab SJP52, so mostly cached)
const DUEL_GOLF = new Map();
function duelGolf(gender) {
  const url = `/api/ranking?gender=${gender}&list=golf&part=list&compare=${tournamentSettings().compare}${dayParam()}`;
  if (!DUEL_GOLF.has(url)) DUEL_GOLF.set(url, getJson(url).catch((error) => { DUEL_GOLF.delete(url); throw error; }));
  return DUEL_GOLF.get(url);
}

// H2H: a jumper chosen with a search, like the competition and jumper picker: words in any order
// (name, NSA, rank), ↑ ↓ Enter, Escape
function duelCombo(rows, current, pick) {
  const text = (r) => `${r.rank}. ${r.name} (${r.nsa || ""})`;
  const wrap = document.createElement("span");
  wrap.className = "duel-combo";
  const chosen = rows.find((r) => r.fis_code === current);
  wrap.innerHTML = `<button type="button" class="duel-combo-button"><span>${escapeHtml(chosen ? text(chosen) : "…")}</span>` +
    `<span class="caret">&#9662;</span></button><div class="duel-combo-panel" hidden><input type="search" ` +
    `placeholder="Name, NSA or rank" autocomplete="off"><ul role="listbox"></ul></div>`;
  const [button, panel, input, list] = ["button", ".duel-combo-panel", "input", "ul"].map((s) => wrap.querySelector(s));
  const fill = () => {
    const words = input.value.toLowerCase().split(/\s+/).filter(Boolean);
    const found = rows.filter((r) => words.every((w) => text(r).toLowerCase().includes(w)));
    list.innerHTML = found.length ? found.map((r) => `<li data-fis="${r.fis_code}"${r.fis_code === current ? ' class="selected"' : ""}>` +
      `${escapeHtml(text(r))}</li>`).join("") : '<li class="empty">No jumper found</li>';
    const first = list.querySelector("li.selected") || list.querySelector("li[data-fis]");
    if (first) { first.classList.add("active"); first.scrollIntoView({ block: "nearest" }); }
  };
  const close = () => { panel.hidden = true; document.removeEventListener("mousedown", outside); };
  const outside = (event) => { if (!wrap.contains(event.target)) close(); };
  button.addEventListener("click", () => {
    if (!panel.hidden) { close(); return; }
    panel.hidden = false;
    input.value = "";
    fill();
    input.focus();
    document.addEventListener("mousedown", outside);
  });
  input.addEventListener("input", () => { fill(); list.scrollTop = 0; });
  input.addEventListener("keydown", (event) => {
    const items = [...list.querySelectorAll("li[data-fis]")];
    let i = items.findIndex((li) => li.classList.contains("active"));
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      items.forEach((li) => li.classList.remove("active"));
      i = Math.max(0, Math.min(items.length - 1, i + (event.key === "ArrowDown" ? 1 : -1)));
      if (items[i]) { items[i].classList.add("active"); items[i].scrollIntoView({ block: "nearest" }); }
    } else if (event.key === "Enter" && items[i]) {
      close();
      pick(Number(items[i].dataset.fis));
    } else if (event.key === "Escape") {
      close();
      button.focus();
    }
  });
  list.addEventListener("click", (event) => {
    const li = event.target.closest("li[data-fis]");
    if (li) { close(); pick(Number(li.dataset.fis)); }
  });
  return wrap;
}

function drawTournamentMatrix(element, data) {
  if (!element) return;
  const m = data.matrix;
  const n = m.fis.length;
  const cell = n > 30 ? 13 : n > 20 ? 16 : 20;
  element.style.width = `${n * cell + 110}px`;
  element.style.height = `${n * cell + 100}px`;
  const values = [];
  for (let i = 0; i < n; i += 1) for (let j = 0; j < n; j += 1) if (i !== j) values.push([j, i, m.p[i][j]]);
  const option = {
    animation: false,
    grid: { left: 100, top: 90, right: 10, bottom: 10 },
    xAxis: { type: "category", data: m.names, position: "top", axisLabel: { rotate: 90, fontSize: 10, interval: 0 },
      axisTick: { show: false }, splitArea: { show: false } },
    yAxis: { type: "category", data: m.names, inverse: true, axisLabel: { fontSize: 10, interval: 0 }, axisTick: { show: false } },
    visualMap: { show: false, min: 0, max: 1, dimension: 2,
      inRange: { color: ["#b2182b", "#ef8a62", "#fddbc7", "#f7f7f7", "#d1e5f0", "#67a9cf", "#2166ac"] } },
    tooltip: {
      formatter: (p) => {
        const [j, i, v] = p.value;
        const obs = m.observed[i][j];
        const window_ = `${longDate(data.start)} – ${longDate(data.until)}`;
        return `<b>${escapeHtml(m.names[i])}</b> beats <b>${escapeHtml(m.names[j])}</b> in one jump: <b>${pct(v)}</b><br>` + (m.meetings[i][j]
          ? `direct duels: ${pct(obs)} (${m.meetings[i][j]} rounds, ${window_})`
          : `never met ${window_}: from the jumpers both met`);
      },
    },
    series: [{ type: "heatmap", data: values, itemStyle: { borderColor: "#fff", borderWidth: 1 },
      emphasis: { itemStyle: { borderColor: "#222", borderWidth: 1 } } }],
  };
  tooltipInWindow(option, element);   // whole tooltip in the window, also at the left edge of the column
  const chart = echarts.init(element);
  chart.setOption(option);
  state.charts.push(chart);   // disposed with the page (its tooltip hangs at the body)
  chart.on("click", (p) => {
    const [j, i] = p.value;
    state.eloDuel[data.gender] = { a: m.fis[i], b: m.fis[j] };
    openSjView("h2h");
  });
}


// Levels: every rated jumper by the cup of most of their competition rounds (W, Q) in the window
const LEVEL_COLORS = { WC: "#257de0", COC: "#f47230", FC: "#00b894", AC: "#9b6fd6", other: "#9c9c9c" };
const levelsOf = (data) => ["WC", "COC", "FC", "AC", "other"]
  .filter((l) => data.rows.some((r) => r.level === l));
const levelName = (l) => (l === "other" ? "other" : l);
const eloAhead = (d) => 1 / (1 + 10 ** (-d / 400));   // chance to be ahead in one jump

function eloLevelsText(data) {
  const levels = levelsOf(data).filter((l) => l !== "other");
  const med = Object.fromEntries(levels.map((l) => [l, median(data.rows.filter((r) => r.level === l).map((r) => r.elo))]));
  const best = Object.fromEntries(levels.map((l) => [l, (data.rows.find((r) => r.level === l) || {}).rank]));
  const steps = levels.slice(1).map((l, k) => `a typical ${levels[k]} jumper is ahead of a typical ${l} jumper in ` +
    `<b>${pct(eloAhead(med[levels[k]] - med[l]))}</b> of the jumps`);
  const items = ["The <b>level</b> of a jumper is the cup of most of their competition rounds " +
    `(competition, qualification) in the 52 weeks: ${levels.join(" · ")}` +
    `${data.gender === "W" ? " (no FC for women)" : ""}; «other»: none of them (e.g. only Grand Prix, the summer World Cup)`,
    "Left: every rated jumper by rank and SJELO, coloured by the level. Right: SJELO per level " +
    "(box: the middle half, line: the median, short lines: the 10th, 30th and 50th of the level, dots: the jumpers)",
    "Right, point at a jumper: the line shows his SJELO across all levels, the tooltip the position it means in each",
    `Median SJELO ${levels.map((l) => `${l} <b>${Math.round(med[l])}</b>`).join(" · ")}: ${steps.join("; ")}`,
    `Best of the level in the overall list: ${levels.slice(1).map((l) => `${l} rank ${best[l]}`).join(", ")}`,
    "The model can only compare the levels through jumpers in the same rounds (COC jumpers in the World Cup, " +
    "World Cup jumpers in the COC, the summer Grand Prix)"];
  return `<div class="rk-info tm-levels-info">${rankingInfo([], items).replace(/^<div class="rk-info">|<\/div>$/g, "")}</div>`;
}

// The cups in the tooltips of the levels, always in this order
const LEVEL_CUPS = ["WC", "COC", "GP", "FC", "AC"];

function drawEloLevels(section, data) {
  const levels = levelsOf(data);
  const cups = levels.filter((l) => l !== "other");
  const elosOf = Object.fromEntries(levels.map((l) => [l, data.rows.filter((r) => r.level === l).map((r) => r.elo).sort((a, b) => b - a)]));
  // both charts: per cup the rank his SJELO means there, the jumpers of the level and his rounds; bold: the cup of his level,
  // grey: cups without a round of his; GP, JWSC … have no level, so only the rounds
  const tip = (r) => {
    const shown = [...LEVEL_CUPS.filter((l) => cups.includes(l) || r.cups[l]), ...Object.keys(r.cups).filter((l) => !LEVEL_CUPS.includes(l))];
    const rows = shown.map((l) => {
      const n = cups.includes(l) ? elosOf[l].length : 0;
      const at = n && 1 + elosOf[l].filter((e) => e > r.elo).length;
      return `<tr class="${l === r.level ? "own" : r.cups[l] ? "" : "none"}"><td><i style="background:${n ? LEVEL_COLORS[l] : "transparent"}"></i>${l}</td>` +
        `<td>${!n ? "–" : at > n ? `&gt; ${n}` : at}</td><td>${n || "–"}</td><td>${r.cups[l] || "–"}</td></tr>`;
    }).join("");
    return `<b>${escapeHtml(r.name)}</b>${r.nsa ? ` (${escapeHtml(r.nsa)})` : ""}<br>SJELO ${r.elo} ±${r.se}<br><span>Rank ${r.rank}</span>` +
      `<table class="lv-pos"><tr><th>Cup</th><th>Rank</th><th>Total</th><th>Rounds</th></tr>${rows}</table>`;
  };
  // the favourites (NSA, myTeam): a ball in the colour of the level with the flag
  const asJump = (r) => ({ fis_code: r.fis_code, country: r.nsa });
  const favourites = data.rows.filter((r) => isFavourite(asJump(r)));
  const ballSeries = (valueOf) => [
    { type: "scatter", z: 5, symbolSize: 18, data: favourites.map((r) => ({ value: valueOf(r), r,
      itemStyle: { color: sphere(LEVEL_COLORS[r.level]), borderColor: isMyTeam(asJump(r)) ? RING_COLOR : "#333",
        borderWidth: isMyTeam(asJump(r)) ? 2.4 : 0.6, borderType: isMyTeam(asJump(r)) ? "dashed" : "solid" } })) },
    { type: "scatter", z: 6, silent: true, symbolSize: 13, data: favourites.filter((r) => hasFlag(asJump(r)))
      .map((r) => ({ value: valueOf(r), r, symbol: flagSymbol(asJump(r)) })) }];
  const PLACES = [10, 30, 50];   // short lines in the box chart: half as long as those of the first and the last
  const BOX = 0.55;              // width of the boxes, share of the band
  const places = levels.flatMap((l, i) => PLACES.filter((n) => n <= elosOf[l].length).map((n) => [i, elosOf[l][n - 1], n]));
  const grid = { left: 56, right: 16, top: 56, bottom: 36 };
  const axis = { splitLine: { lineStyle: { color: "#e6e6e6" } } };
  // help lines without a label: every 100 Elo (both charts), every 10 ranks (left)
  const elos = data.rows.map((r) => r.elo);
  const lines = (from, to, step, key) => {
    const out = [];
    for (let v = Math.ceil(from / step) * step; v <= to; v += step) out.push({ [key]: v });
    return out;
  };
  const helpLines = (extra = []) => ({ type: "line", data: [], silent: true, markLine: { silent: true, symbol: "none",
    label: { show: false }, lineStyle: { color: "#d0d0d0", type: "solid", width: 1 },
    data: [...lines(Math.min(...elos), Math.max(...elos), 100, "yAxis"), ...extra] } });
  const options = {
    rank: {
      title: { text: "Rank × SJELO", left: 0, top: 0, textStyle: { fontSize: 13 } },
      legend: { top: 24, left: 0, data: levels.map(levelName) },
      grid, tooltip: { trigger: "item", formatter: (p) => tip(p.data.r) },
      xAxis: { type: "value", min: 0, max: data.rows.length, name: "Rank", nameLocation: "middle", nameGap: 24, ...axis },
      yAxis: { type: "value", scale: true, ...axis },
      series: levels.map((l) => ({ name: levelName(l), type: "scatter", symbolSize: 7,
        itemStyle: { color: LEVEL_COLORS[l], borderColor: "#fff", borderWidth: 1 },
        data: data.rows.filter((r) => r.level === l).map((r) => ({ value: [r.rank, r.elo], r })) }))
        .concat([helpLines(lines(10, data.rows.length, 10, "xAxis"))], ballSeries((r) => [r.rank, r.elo])),
    },
    box: {
      title: { text: "SJELO per level", left: 0, top: 0, textStyle: { fontSize: 13 } },
      grid, tooltip: { trigger: "item", triggerOn: "none", formatter: (p) => (p.data && p.data.r ? tip(p.data.r) : "") },
      // second axis (hidden): places between the middles of the bands, for the balls side by side
      xAxis: [{ type: "category", data: levels.map((l) => `${levelName(l)} (${elosOf[l].length})`) },
              { type: "value", show: false, min: -0.5, max: levels.length - 0.5 }],
      yAxis: { type: "value", scale: true, axisLine: { show: false }, axisTick: { show: false }, ...axis },
      series: [helpLines(), { type: "boxplot", z: 3, silent: true, boxWidth: [`${BOX * 100}%`, `${BOX * 100}%`], itemStyle: { color: "transparent", borderColor: "#555", borderWidth: 1.5 },
        data: levels.map((l) => quartiles(elosOf[l])) },
      { type: "custom", z: 4, silent: true, xAxisIndex: 1, data: places, renderItem: (params, api) => {
        const [x, y] = api.coord([api.value(0), api.value(1)]);
        const half = api.size([1, 0])[0] * BOX / 4;
        return { type: "group", children: [
          { type: "line", shape: { x1: x - half, y1: y, x2: x + half, y2: y }, style: { stroke: "#555", lineWidth: 1.5 } },
          { type: "text", x: x + half + 3, y, style: { text: `${api.value(2)}.`, fontSize: 10, fill: "#555", verticalAlign: "middle",
            backgroundColor: "rgba(247,247,249,0.9)", padding: [0, 1] } }] };
      } },
      { type: "scatter", symbolSize: 5, z: 2, xAxisIndex: 1, data: data.rows.map((r) => ({ value: [levels.indexOf(r.level), r.elo], r,
          itemStyle: { color: LEVEL_COLORS[r.level], opacity: 0.75 } })) },
      ...ballSeries((r) => [levels.indexOf(r.level), r.elo]).map((s) => ({ ...s, xAxisIndex: 1 }))],
    },
  };
  section.querySelectorAll(".tm-hist-chart[data-chart]").forEach((element) => {
    const option = options[element.dataset.chart];
    tooltipInWindow(option, element);
    const chart = echarts.init(element);
    chart.setOption(option);
    state.charts.push(chart);
    const pointer = element.dataset.chart === "box" ? levelPointer(chart, option, levels, favourites) : null;
    if (pointer) pointer.spread();
    new ResizeObserver(() => { if (chart.isDisposed()) return; chart.resize(); if (pointer) pointer.spread(); }).observe(element);
    element.addEventListener("dblclick", () => toggleMaximized(element));
  });
}

// The box chart of the levels: the jumper at the pointer (a ball under it, else the nearest SJELO in the column) with
// his tooltip and a line over all levels; balls that would cover each other side by side (spread).
function levelPointer(chart, option, levels, favourites) {
  const BALLS = option.series.length - 2, DOTS = option.series.length - 3;
  const px = (seriesIndex, value) => chart.convertToPixel({ seriesIndex }, value);
  const zr = chart.getZr();
  let line = null, shown = null;
  const clear = () => {
    if (line && !chart.isDisposed()) zr.remove(line);
    line = shown = null;
  };
  const draw = (elo) => {
    clear();
    const y = px(DOTS, [0, elo])[1];
    line = new echarts.graphic.Line({ silent: true, z: 7, shape: { x1: px(DOTS, [-0.5, elo])[0], y1: y, x2: px(DOTS, [levels.length - 0.5, elo])[0], y2: y },
      style: { stroke: "#222", lineWidth: 1.2, lineDash: [5, 3] } });
    zr.add(line);
  };
  const hide = () => { clear(); if (!chart.isDisposed()) chart.dispatchAction({ type: "hideTip" }); };
  // a tap (chartTap in mobile.js) takes the text from the formatter: the line with it, away with the next touch
  const text = option.tooltip.formatter;
  const formatter = (p) => {
    if (TOUCH.matches && p.data && p.data.r) {
      draw(p.data.r.elo);
      document.addEventListener("touchstart", clear, { once: true, capture: true });
    }
    return text(p);
  };
  chart.setOption({ tooltip: { formatter } });
  const at = (x, y) => {
    const near = (seriesIndex, far) => option.series[seriesIndex].data.reduce((best, item, dataIndex) => {
      const d = far(px(seriesIndex, item.value), item);
      return d < best.d ? { d, seriesIndex, dataIndex, elo: item.r.elo } : best;
    }, { d: Infinity });
    const ball = near(BALLS, (p) => Math.hypot(p[0] - x, p[1] - y));
    if (ball.d <= 10) return ball;
    const column = Math.round(chart.convertFromPixel({ seriesIndex: DOTS }, [x, y])[0]);
    return near(DOTS, (p, item) => (item.value[0] === column ? Math.abs(p[1] - y) : Infinity));
  };
  if (!TOUCH.matches) {
    zr.on("mousemove", (event) => {
      const [x, y] = [event.offsetX, event.offsetY];
      const found = chart.containPixel({ gridIndex: 0 }, [x, y]) ? at(x, y) : null;
      if (!found || found.dataIndex === undefined) { if (shown) hide(); return; }
      const key = `${found.seriesIndex}|${found.dataIndex}`;
      if (key === shown) return;
      draw(found.elo);
      shown = key;
      chart.dispatchAction({ type: "showTip", seriesIndex: found.seriesIndex, dataIndex: found.dataIndex });
    });
    zr.on("globalout", hide);
  }
  const spread = () => {
    clear();
    const band = px(DOTS, [1, 0])[0] - px(DOTS, [0, 0])[0];
    const placed = [];
    const places = new Map();
    favourites.forEach((r) => {
      const [x, y] = px(DOTS, [levels.indexOf(r.level), r.elo]);
      // 0, +1, -1, +2, -2 … balls to the side until it is free
      let dx = 0;
      for (let k = 1; k < 30 && placed.some((p) => Math.hypot(p[0] - x - dx, p[1] - y) < 17); k += 1) {
        dx = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 17;
      }
      placed.push([x + dx, y]);
      places.set(r, levels.indexOf(r.level) + dx / band);
    });
    for (const series of option.series.slice(BALLS)) series.data.forEach((item) => { item.value = [places.get(item.r), item.r.elo]; });
    chart.setOption({ series: option.series.map((s, i) => (i < BALLS ? {} : { data: s.data })) });
  };
  return { spread };
}

// ---------- Elo › Golf: a list like the golf world ranking (sie/golf.py) ----------
const GOLF_CUPS = ["WC", "GP", "COC", "FC", "AC"];
const golfColor = (cup) => (typeof CUP_COLORS !== "undefined" && CUP_COLORS[cup]) || LEVEL_COLORS[cup] || "#888";

const dropCharts = (box) => {
  const old = [...box.querySelectorAll("[_echarts_instance_]")].map((x) => echarts.getInstanceByDom(x)).filter(Boolean);
  state.charts = state.charts.filter((c) => !old.includes(c));
  old.forEach((c) => c.dispose());
};

// The SJP52 list of a day (each Sunday or the last update), beside it the points and ranks over time.
async function renderGolf(box, gender) {
  const token = (state.golfToken = (state.golfToken || 0) + 1);   // only the last request draws
  let data;
  try {
    data = await getJson(`/api/ranking?gender=${gender}&list=golf&part=list&compare=${tournamentSettings().compare}${dayParam()}`);
  } catch (error) {
    if (token === state.golfToken) box.innerHTML = `<p class="placeholder">Not loaded: ${escapeHtml(error.message)}</p>`;
    return;
  }
  if (!box.isConnected || token !== state.golfToken) return;
  const r = data.rules;
  const perNsa = {};   // the rank within the nation, as in the other lists
  data.rows.forEach((x) => { x.nsa_rank = perNsa[x.nsa] = (perNsa[x.nsa] || 0) + 1; });
  const head = dayHead(`SJP52 · ${gender === "W" ? "Women" : "Men"}`, data.dates, data.until, tournamentSelect("compare", "▲▼ against"),
    `competitions from ${longDate(data.window_start)} · ${data.rows.length} jumpers`);
  const info = rankingInfo([
    `Points of a competition (SJP): factor × 100 × ${r.decay} ^ (rank − 1): 1st 100, 10th 47, 30th 8.9, 50th 1.7; qualification only: a competition with 0 points`,
    `Factor = 10 ^ ((field − world) / ${r.scale}): field = mean SJELO of the best ${r.field} on the start list of the qualification (without one: of the 1st round), world = mean SJELO of the best ${r.field} jumpers of the same SJELO list (the Sunday before the competition) who jumped in the last ${r.active} weeks with jumping: 100 for the win when the best ${r.field} of the world all start, 80 to 99 for most World Cups of the men; whole points per competition`,
    `List: the sum of all competitions of ${r.weeks} weeks, all in full: every start can only add points`,
    "A competition replaces one of the same cup in the same week a year ago, whatever the place (Engelberg 2026 the one of Engelberg 2025); what is not replaced drops out when the week is over",
  ], [
    "Like the golf world ranking (OWGR): points by the rank and the strength of the field; the sum over one year as in tennis (ATP), but of all competitions",
    "Backtest 2023-07 … 2026-12 (the competitions of the next 8 weeks): 74 % of the pairs right for men (SJELO 77 %), 75 % for women (SJELO 80 %); rank changes per week in the top 50: 0.7 (men) and 0.5 (women), SJELO 1.5 and 0.8",
    "SJELO: how strong a jumper is now; SJP52: what he achieved in a year, easy to explain",
    "List: of a Sunday or of the last night (‹ › or the keys ← →)" + (data.compare ? `; ▲▼ against the list of ${longDate(data.compare_until)}` : ""),
    "Columns: the World Cup periods up to the one of the list; grey, not in the sums: in the oldest the competitions already replaced, in the newest the ones after the day of the list",
    "Click a period: sort by it; <b>+ / −</b> before a period: its competitions (point at a cell: the rank); point at the sum: the number of competitions",
  ]);
  dropCharts(box);
  box.innerHTML = head + rankingLayout('<table class="golf-table"></table>', '<div class="golf-lines"></div>', info);
  box.querySelector(".crl-layout").classList.add("golf-layout");
  wireRankingSection(box.querySelector(".rk-info"));
  wireDay(box, () => renderGolf(box, gender));
  wireTournament(box, () => renderGolf(box, gender));
  drawGolfTable(box, data);
  // the lines at first over the 52 weeks of the table
  renderLines(box.querySelector(".golf-lines"), gender, "golf", { day: data.until, from: data.window_start });
}

// SJ Ranking › Field: the points for the win of every competition, the points per rank.
async function renderGolfField(box, gender) {
  let data;
  try {
    data = await getJson(`/api/ranking?gender=${gender}&list=golf&part=events&from=2015-01-01`);   // all, moved by the band
  } catch (error) {
    box.innerHTML = `<p class="placeholder">Not loaded: ${escapeHtml(error.message)}</p>`;
    return;
  }
  if (!box.isConnected) return;
  const r = data.rules;
  dropCharts(box);
  box.innerHTML = `<div class="rk-head"><h3>SJP52: field of the competitions · ${gender === "W" ? "Women" : "Men"}</h3></div><div class="tm-hist-pair golf-field">` +
    `<div><h4>SJP points for the win</h4><p class="crl-note">the best ${r.field} starters against the best ${r.field} of the world ` +
    '(100: all of them start) · drag or widen the band below · double-click: big<br><span class="golf-best"></span></p>' +
    `<div class="golf-chart"></div><div class="tm-zoom"></div></div>${golfPointsHtml(r.decay)}</div>`;
  if (data.events.length) drawGolfFields(box, data);
  drawGolfPoints(box.querySelector(".golf-points-chart"), r.decay);
}

// The SJP52 list as the season lists (World Cup 26/27): a column per World Cup period, + / − its competitions.
// Drawn again without loading: the open periods (state.crlOpen, «sjp|…») and the sorting (state.rankingSort).
// The cups of the title bar (#groups, as on the jumper page): a competition column shown? SF: HS 185 and more.
const cupShown = (e) => !state.hiddenGroups.has(GROUP_OF[e.category] || "AC") && !(state.hiddenGroups.has("SF") && e.hs >= 185);

function drawGolfTable(box, data) {
  const sortKey = `${data.gender}.sjp`;
  const sortBy = state.rankingSort[sortKey] ?? "total";
  const openKey = (c) => `sjp|${c.label}`;
  const isOpen = (c) => state.crlOpen.has(openKey(c));
  const blockEnd = data.columns.some(isOpen) ? " block-end" : "";
  const label = (c) => { const [season, period] = c.label.split(" "); return `<small>${season.slice(2)}</small> ${period}`; };
  const head = '<th class="num" title="Rank by the sum (equal sums: equal rank)">Rk</th>' +
    (data.compare ? `<th title="Against the list of ${longDate(data.compare_until)}">▲▼</th>` : "") + '<th>Name</th><th>NSA</th>' +
    data.columns.map((c, i) => {
      const replaced = c.list.filter((e) => e.replaced).length;
      const later = c.list.filter((e) => e.later).length;
      return (isOpen(c) ? c.list.filter(cupShown).map((e) => eventHead(e, sortBy, { strength: true })).join("") : "") +
        `<th class="pts sortable period${sortBy === i ? " down" : ""}${c.complete ? "" : " current"}${isOpen(c) ? " opened" : ""}${blockEnd}" data-sort="${i}" ` +
        `title="Period ${c.label}: ${longDate(c.from)} – ${longDate(c.to)}${c.complete ? "" : " (running)"} · ${c.list.length} competitions` +
        `${replaced ? `, ${replaced} already replaced (do not count)` : ""}${later ? `, ${later} after the day of this list (do not count)` : ""} · click: sort · ${isOpen(c) ? "−: hide" : "+: show"} the competitions">` +
        `${c.list.length ? `<button class="crl-toggle" data-open="${openKey(c)}">${isOpen(c) ? "−" : "+"}</button>`
          : '<span class="crl-toggle-space"></span>'}${label(c)}</th>`;
    }).join("") +
    `<th class="num sortable${sortBy === "total" ? " down" : ""}" data-sort="total" title="Sum of the competitions of ${data.rules.weeks} weeks · click: sort">Sum</th>`;
  const body = sortRows(data.rows, sortBy).map((r) => `<tr class="${favClass(r)}"><td class="num">${r.rank}.</td>${moveCell(r)}${nameCell(r)}${nsaCell(r)}` +
    data.columns.map((c, i) => (isOpen(c) ? c.list.filter(cupShown).map((e) => eventCell(r, e, sortBy, data)).join("") : "") +
      `<td class="pts${sortBy === i ? " sorted" : ""}${isOpen(c) ? " opened" : ""}${blockEnd}">${r.points[i] || ""}</td>`).join("") +
    `<td class="num total${sortBy === "total" ? " sorted" : ""}" title="${r.count} competitions${r.sum_change == null ? "" : ` · ${signed(r.sum_change) || 0} since ${longDate(data.compare_until)}`}">${r.total}</td></tr>`).join("");
  const table = document.createElement("table");
  table.className = "ranking-table results-table crl-table golf-table";
  table.innerHTML = `<thead><tr>${head}</tr></thead><tbody>${body}</tbody>`;
  box.querySelector("table.golf-table").replaceWith(table);
  freezeColumns(table, data.compare ? 4 : 3);
  table.querySelectorAll(".crl-toggle").forEach((button) => button.addEventListener("click", (event) => {
    event.stopPropagation();
    const key = button.dataset.open;
    if (state.crlOpen.has(key)) state.crlOpen.delete(key); else state.crlOpen.add(key);
    // sorted by a competition no longer shown: by the sum
    if (String(sortBy).startsWith("e:") && !data.columns.some((c) => isOpen(c) && c.list.some((e) => `e:${e.key}` === sortBy))) {
      state.rankingSort[sortKey] = "total";
    }
    drawGolfTable(box, data);
  }));
  table.querySelectorAll("a.rk-pdf").forEach((a) => a.addEventListener("click", (event) => event.stopPropagation()));
  table.querySelectorAll("th[data-sort]").forEach((th) => th.addEventListener("click", () => {
    const key = th.dataset.sort;
    state.rankingSort[sortKey] = key === "total" || key.startsWith("e:") ? key : Number(key);
    drawGolfTable(box, data);
  }));
  table.querySelectorAll("a[data-jumper]").forEach((a) => a.addEventListener("click", async (event) => {
    event.preventDefault();
    await selectJumper(Number(a.dataset.jumper));
    await setPage("jumper");
  }));
}

// Points per rank: Golf (the best field: the win 100) beside the World Cup points (CUP_POINTS).
const golfPoints = (rank, decay) => 100 * decay ** (rank - 1);
function golfPointsHtml(decay) {
  const diff = (k) => golfPoints(k, decay) - (CUP_POINTS[k - 1] || 0);
  const ranks = CUP_POINTS.map((_, i) => i + 1);
  const widest = ranks.reduce((m, k) => (diff(k) > diff(m) ? k : m), 1);
  const cells = (k) => `<td class="num">${k}.</td><td class="num"><b>${golfPoints(k, decay).toFixed(1)}</b></td>` +
    `<td class="num">${CUP_POINTS[k - 1]}</td><td class="num${k === widest ? " widest" : ""}">${k === 1 ? "0.0" : `+${diff(k).toFixed(1)}`}</td>`;
  const half = Math.ceil(ranks.length / 2);
  const head = '<th class="num">Rk</th><th class="num">SJP</th><th class="num" title="World Cup points">WC</th><th class="num" title="SJP − World Cup">Diff</th>';
  const rows = ranks.slice(0, half).map((k) => `<tr>${cells(k)}<td class="gap"></td>${k + half <= ranks.length ? cells(k + half) : '<td colspan="4"></td>'}</tr>`).join("");
  const later = [35, 40, 50].map((k) => `${k}th ${golfPoints(k, decay).toFixed(1)}`).join(", ");
  return `<div class="golf-points"><h4>Points per rank: SJP and World Cup</h4><p class="crl-note">SJP when the best 30 of the world all start ` +
    `(win = 100); another field: × its points for the win ÷ 100 · each rank ${Math.round((1 - decay) * 100)} % less than the one before` +
    ` · after rank 30 the World Cup gives 0, SJP ${later} · bold: the largest difference</p>` +
    '<div class="golf-points-chart"></div>' +
    `<table class="ranking-table golf-points-table"><thead><tr>${head}<th class="gap"></th>${head}</tr></thead><tbody>${rows}</tbody></table></div>`;
}

function drawGolfPoints(element, decay) {
  if (!element) return;
  const ranks = Array.from({ length: 50 }, (_, i) => i + 1);
  const line = (name, color, type, valueOf) => ({ name, type: "line", symbol: "none", lineStyle: { width: 2, color, type },
    itemStyle: { color }, data: ranks.map((k) => [k, valueOf(k)]) });
  const option = {
    legend: { top: 0, left: 0, data: ["SJP", "World Cup"] },
    grid: { left: 40, right: 16, top: 34, bottom: 36 },
    tooltip: { trigger: "axis", formatter: (items) => `<b>Rank ${items[0].value[0]}</b>` +
      items.map((p) => `<br>${p.marker}${p.seriesName}: <b>${p.seriesName === "SJP" ? p.value[1].toFixed(1) : p.value[1]}</b>`).join("") },
    xAxis: { type: "value", min: 1, max: 50, interval: 1, name: "Rank", nameLocation: "middle", nameGap: 22, splitLine: { show: false },
             axisTick: { show: false }, axisLabel: { formatter: (v) => (v === 1 || v % 5 === 0 ? v : "") } },
    yAxis: { type: "value", min: 0, max: 100, splitLine: { lineStyle: { color: "#e6e6e6" } } },
    series: [line("SJP", SJP_COLOR, "solid", (k) => golfPoints(k, decay)),
             line("World Cup", golfColor("WC"), "dashed", (k) => CUP_POINTS[k - 1] || 0)],
  };
  tooltipInWindow(option, element);
  const chart = echarts.init(element);
  chart.setOption(option);
  state.charts.push(chart);
  new ResizeObserver(() => chart.resize()).observe(element);
  element.addEventListener("dblclick", () => toggleMaximized(element));
}

function drawGolfFields(box, data) {
  const element = box.querySelector(".golf-chart");
  const cups = GOLF_CUPS.filter((c) => data.events.some((e) => e.cup === c));
  const tip = (e) => `<b>${escapeHtml(e.place)}</b> ${longDate(e.date)} · ${e.category}<br>SJP points for the win: <b>${e.winner.toFixed(1)}</b>` +
    `<br>SJELO${data.rules.field}: ${e.field} · world ${e.world} (list of ${longDate(e.elo_date)})<br>${e.starters} starters`;
  const last = data.until;
  const span = { first: jovMs(data.events[0].date), start: Math.max(jovMs(data.events[0].date), jovMs(yearBefore(last))), end: jovMs(last), last,
    periods: data.period_ends };
  const chart = echarts.init(element);
  state.charts.push(chart);
  let selected = {};   // legend choices survive moving the window
  chart.on("legendselectchanged", (e) => { selected = e.selected; });
  const draw = (from, to) => {
    const inside = data.events.filter((e) => jovMs(e.date) >= from && jovMs(e.date) <= to);
    const best = inside.reduce((m, e) => (!m || e.winner > m.winner ? e : m), null);
    box.querySelector(".golf-best").innerHTML = `${inside.length} competitions shown` + (best
      ? ` · best field: <b>${escapeHtml(best.place)} ${longDate(best.date)} (${best.category}), ${best.winner.toFixed(1)} points</b>` : "");
    const option = {
      animation: false,
      legend: { top: 0, left: 0, data: cups, selected },
      grid: { left: 40, right: 24, top: 48, bottom: 44 },
      tooltip: { trigger: "item", formatter: (p) => (p.data.e || best ? tip(p.data.e || best) : "") },
      xAxis: { type: "time", min: from, max: to, splitLine: { show: false }, axisLabel: { show: false }, axisTick: { show: false } },
      yAxis: { type: "value", min: 0, max: 100, splitLine: { lineStyle: { color: "#e6e6e6" } } },
      series: cups.map((cup, k) => ({
        name: cup, type: "line", symbolSize: 5, showSymbol: true, connectNulls: false,
        lineStyle: { width: 1.5, color: golfColor(cup) }, itemStyle: { color: golfColor(cup) },
        data: inside.filter((e) => e.cup === cup).map((e) => ({ value: [jovMs(e.date), e.winner], e })),
        ...(k ? {} : { markLine: { ...periodMarks(span, from, to, "start", 16).markLine, animation: false } }),
        markPoint: best && best.cup === cup ? { symbol: "pin", symbolSize: 34, itemStyle: { color: golfColor(cup) },
          label: { fontSize: 9, formatter: "best" }, data: [{ coord: [jovMs(best.date), best.winner], value: best.winner }] } : undefined,
      })),
    };
    tooltipInWindow(option, element);
    chart.setOption(option, true);
  };
  draw(span.start, span.end);
  const main = data.events.filter((e) => e.cup === cups[0]);
  jovZoomBand(box.querySelector(".tm-zoom"), span, [{ draw }], main.map((e) => [jovMs(e.date), e.winner]));
  new ResizeObserver(() => chart.resize()).observe(element);
  element.addEventListener("dblclick", () => toggleMaximized(element));
}

const ELO_COLORS = ["#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac", "#008a17", "#6a4ce2", "#ec4647"];
// ---------- SJELO and SJP52 over time: the weekly lists since 2015 (golf.lines), moved by the band below ----------
const LINES_MAX = 10;
// up to 20 lines: 8 colours, then the same dashed, then dotted
const lineType = (i) => ["solid", "dashed", "dotted"][Math.floor(i / 8)] || "dotted";
const linesSettings = () => {
  if (!state.eloHistory) {
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem("sie.eloHistory") || "{}"); } catch { saved = {}; }
    // the jumpers chosen (the same for SJELO and SJP52)
    const own = { M: false, W: false, ...(saved.own || {}) };
    // fav: the favourite NSA (or the best 10), own: my choice; both together possible (before 2026-12-22: one of them)
    state.eloHistory = { own, fav: { M: !own.M, W: !own.W, ...(saved.fav || {}) }, picks: { M: [], W: [], ...(saved.picks || {}) } };
  }
  return state.eloHistory;
};
const saveLines = () => {
  const { own, fav, picks } = state.eloHistory;
  localStorage.setItem("sie.eloHistory", JSON.stringify({ own, fav, picks }));
};

// what: «elo» or «golf»; window: {day, from} of the list beside: its best 10, at first its 52 weeks.
async function renderLines(box, gender, what, window = {}) {
  const h = linesSettings();
  const token = (box.linesToken = (box.linesToken || 0) + 1);   // only the last request draws
  const picks = h.picks[gender] || (h.picks[gender] = []);
  const favs = [...state.favNsas];
  const own = h.own[gender] && picks.length > 0;
  const best = h.fav[gender] || !own;   // one of the two is always shown
  const golf = what === "golf";
  dropCharts(box);
  box.innerHTML = `<div class="rk-head"><h3>${golf ? "SJP52" : "SJELO"} over time</h3><div class="tm-ctls">` +
    `<span class="tm-seg"><button data-eh="fav" class="${best ? "on" : ""}" title="Show or hide (both together possible)">${favs.length ? `Favourite NSA (${favs.join(", ")})` : "Best 10"}</button>` +
    `<button data-eh="own" class="${own ? "on" : ""}" title="Show or hide (both together possible)">My choice (${picks.length}/${LINES_MAX})</button></span>` +
    '<button data-eh="play" title="Draw the lines slowly">▶</button>' +
    '<button data-eh="unpin" hidden title="All lines in full colour again"></button></div></div>' +
    '<div class="tm-picks"></div><p class="rk-note tm-hist-note">Loading … (the first time after an update up to a minute)</p>' +
    `<div class="tm-hist-pair stacked"><div class="tm-hist-chart" data-chart="value"></div><div class="tm-hist-chart" data-chart="rank"></div></div>` +
    '<div class="tm-zoom"></div>';
  const reload = () => { saveLines(); renderLines(box, gender, what, window); };
  box.querySelector('[data-eh="fav"]').addEventListener("click", () => {
    if (best && !own) return;   // the only one shown stays
    h.fav[gender] = !best;
    reload();
  });
  box.querySelector('[data-eh="own"]').addEventListener("click", () => {
    if (!picks.length) { const input = box.querySelector(".tm-eh-add"); if (input) input.focus(); return; }
    if (own && !best) return;
    h.fav[gender] = best;
    h.own[gender] = !own;
    reload();
  });
  const note = box.querySelector(".tm-hist-note");
  let data;
  try {
    data = await getJson(`/api/ranking?gender=${gender}&list=lines&what=${what}&day=${window.day || ""}` +
      (best ? `&nsa=${favs.join(",")}` : "") + (own ? `&fis=${picks.join(",")}` : "") + (best && own ? "&both=1" : ""));
  } catch (error) {
    if (token === box.linesToken) note.textContent = `Not loaded: ${error.message}`;
    return;
  }
  if (!box.isConnected || token !== box.linesToken) return;
  // picker: up to 10 own jumpers (chips), the names of everybody with a value
  const names = new Map(data.index.map(([f, n, c]) => [f, `${n} (${c || ""})`]));
  const pickBox = box.querySelector(".tm-picks");
  pickBox.innerHTML = picks.map((f) => `<span class="tm-chip" data-fis="${f}">${escapeHtml(names.get(f) || String(f))}` +
    '<button title="Remove">×</button></span>').join("") +
    (picks.length < LINES_MAX ? `<input list="tm-eh-list-${gender}" placeholder="Add a jumper …" class="tm-eh-add">` +
      `<datalist id="tm-eh-list-${gender}">${data.index.map(([f]) => `<option value="${escapeHtml(names.get(f))}"></option>`).join("")}</datalist>` : "");
  pickBox.querySelectorAll(".tm-chip button").forEach((b) => b.addEventListener("click", () => {
    const f = Number(b.parentElement.dataset.fis);
    h.fav[gender] = best;
    h.picks[gender] = picks.filter((x) => x !== f);
    reload();
  }));
  const add = pickBox.querySelector(".tm-eh-add");
  if (add) add.addEventListener("change", () => {
    const hit = data.index.find(([f]) => names.get(f) === add.value);
    if (!hit || picks.includes(hit[0])) return;
    h.fav[gender] = best;   // the favourites stay
    picks.push(hit[0]);
    h.own[gender] = true;
    reload();
  });
  if (!data.jumpers.length) { note.textContent = own ? "Add jumpers with the field above." : "No jumpers in this list."; return; }
  const last = data.dates[data.dates.length - 1];
  const ends = data.period_ends;
  const span = { first: jovMs(data.dates[0]), start: Math.max(jovMs(window.from || last), jovMs(data.dates[0])), to: jovMs(window.day || last),
    end: jovMs(last), last, periods: ends };
  note.innerHTML = `The lists of each Sunday since ${longDate(data.dates[0])} · drag or widen the band below · ` +
    (golf ? "the sum of the 52 weeks before each day" : "dashed: not in the list (too few jumps)");
  if (data.jumpers.length > 1) note.innerHTML += " · click lines or names on the right to compare them (again: release)";
  // the lines in full colour, the same in both charts: the ones clicked (kept for this gender, SJELO and SJP52)
  // and the one under the pointer; none: all
  const pinned = ((state.linesPinned = state.linesPinned || {})[gender] = state.linesPinned[gender] || new Set());
  const unpin = box.querySelector('[data-eh="unpin"]');
  let hovered = null;
  const charts = [];
  const focus = {
    has: (fis) => { const p = data.jumpers.some((j) => pinned.has(j.fis_code)); return (!p && hovered === null) || pinned.has(fis) || hovered === fis; },
    hover: (fis) => { if (fis !== hovered) { hovered = fis; focus.show(); } },
    toggle: (fis) => { if (!pinned.delete(fis)) pinned.add(fis); focus.show(); },
    select: (selected) => charts.forEach((c) => c.select(selected)),
    show: () => {
      const n = data.jumpers.filter((j) => pinned.has(j.fis_code)).length;
      unpin.hidden = !n;
      unpin.textContent = `Show all (${n} compared)`;
      charts.forEach((c) => c.paint());
    },
  };
  unpin.addEventListener("click", () => { pinned.clear(); hovered = null; focus.show(); });
  charts.push(...["value", "rank"].map((key) => linesChart(box.querySelector(`[data-chart="${key}"]`), data, key, span, focus)));
  let shown = [span.start, span.to];
  const all = { draw: (from, to) => { shown = [from, to]; charts.forEach((c) => c.draw(from, to)); } };
  all.draw(...shown);
  focus.show();
  jovZoomBand(box.querySelector(".tm-zoom"), span, [all], data.dates.map((d, i) => [jovMs(d), data.jumpers[0].value[i]]));
  box.querySelector('[data-eh="play"]').addEventListener("click", () => charts.forEach((c) => c.draw(...shown, true)));
}

// One chart (key «value» or «rank») of the lines; draw(from, to, slowly) shows a window of it.
// focus (renderLines): which lines are in full colour, shared by both charts. Not the emphasis of ECharts: that
// fades the period lines and labels too (they belong to the first series) and knows only one line.
function linesChart(element, data, key, span, focus) {
  const isRank = key === "rank";
  const unit = data.what === "golf" ? "SJP52" : "SJELO";
  const shown = data.jumpers;
  const times = data.dates.map(jovMs);
  const label = (j) => { const [s, f] = j.name.split(" "); return `${s} ${f ? `${f[0]}.` : ""}`; };
  // room on the right for the longest end label («TSCHOFENIG D. 2279»: about 6.5 px a letter at 11 px)
  const right = Math.max(60, ...shown.map((j) => Math.ceil((label(j).length + 6) * 6.5) + 14));
  // axis title above the scale, right-aligned with its labels (8 px before the axis)
  const axisTitle = (name, at) => ({ name, nameLocation: at, nameGap: 12,
    nameTextStyle: { align: "right", padding: [0, 8, 0, 0], color: "#6b6b6b" } });
  // the values inside each gap between two lists with a value, interpolated (rank: geometric, as on the
  // log axis); null elsewhere, so only the gaps are drawn
  const bridge = (values) => {
    const out = values.map(() => null);
    let before = -1;
    values.forEach((v, k) => {
      if (v === null) return;
      if (before >= 0 && k - before > 1) {
        const [a, b] = [values[before], v];
        for (let m = before; m <= k; m += 1) {
          const t = (m - before) / (k - before);
          out[m] = isRank ? Math.round(a * (b / a) ** t * 10) / 10 : Math.round(a + (b - a) * t);
        }
      }
      before = k;
    });
    return out;
  };
  const bridges = shown.map((j) => bridge(j[key]));
  const chart = echarts.init(element);
  state.charts.push(chart);
  let selected = {};   // legend choices survive moving the window
  chart.on("legendselectchanged", (e) => focus.select(e.selected));
  let window = null;
  let drawing = 0;   // ▶ until this time: not repainted meanwhile
  const pale = (j, normal = 1) => (focus.has(j.fis_code) ? normal : 0.12);
  const paint = () => {
    if (!window || Date.now() < drawing) return;
    chart.setOption({ animation: false, series: shown.map((j) => ({ lineStyle: { opacity: pale(j) }, endLabel: { opacity: pale(j) }, z: focus.has(j.fis_code) ? 3 : 2 }))
      .concat(shown.map((j) => ({ lineStyle: { opacity: pale(j, 0.6) } }))) });
  };
  // the jumper at a point of the chart: his name on the right or the line within 8 px
  const at = (x, y) => {
    const visible = shown.filter((j) => selected[j.name] !== false);
    const grid = chart.getModel().getComponent("grid").coordinateSystem.getRect();
    if (x > grid.x + grid.width) {
      for (const el of chart.getZr().storage.getDisplayList()) {
        const text = el.style && el.style.text;
        const j = text && visible.find((v) => String(text).startsWith(`${label(v)} `));
        if (!j) continue;
        const r = el.getBoundingRect().clone();
        if (el.transform) r.applyTransform(el.transform);
        if (x >= r.x - 3 && x <= r.x + r.width + 3 && y >= r.y - 1 && y <= r.y + r.height + 1) return j;
      }
      return null;
    }
    if (x < grid.x || y < grid.y || y > grid.y + grid.height) return null;
    const t = chart.convertFromPixel({ gridIndex: 0 }, [x, y])[0];
    const k = times.findIndex((v) => v >= t);
    if (k < 1) return null;
    let best = null;
    visible.forEach((j) => {
      const i = shown.indexOf(j);
      const ends = [k - 1, k].map((m) => [times[m], j[key][m] ?? bridges[i][m]]);
      if (ends.some((e) => e[1] === null)) return;
      const [[ax, ay], [bx, by]] = ends.map((e) => chart.convertToPixel({ gridIndex: 0 }, e));
      const u = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2 || 1)));
      const d = Math.hypot(x - ax - u * (bx - ax), y - ay - u * (by - ay));
      if (d <= 8 && (!best || d < best.d)) best = { j, d };
    });
    return best && best.j;
  };
  const zr = chart.getZr();
  let onLegend = false;
  zr.on("mousemove", (e) => {
    if (!window || onLegend || Date.now() < drawing) return;
    const j = at(e.offsetX, e.offsetY);
    if (j) zr.setCursorStyle("pointer");
    focus.hover(j ? j.fis_code : null);
  });
  zr.on("globalout", () => focus.hover(null));
  zr.on("click", (e) => {   // a double click (big chart) toggles twice: no change
    const j = window && at(e.offsetX, e.offsetY);
    if (j) focus.toggle(j.fis_code);
  });
  // over a name of the legend (the tooltip sends highlights too, without a series name)
  chart.on("highlight", (e) => {
    const j = e.seriesName && shown.find((v) => v.name === e.seriesName);
    if (j) { onLegend = true; focus.hover(j.fis_code); }
  });
  chart.on("downplay", (e) => { if (e.seriesName) { onLegend = false; focus.hover(null); } });
  const draw = (from, to, slowly = false) => {
    window = [from, to];
    drawing = slowly ? Date.now() + 8000 : 0;
    const { markLine } = periodMarks(span, from, to, isRank ? "end" : "start", 16);
    Object.assign(markLine.data[markLine.data.length - 1].label, { align: "right" });   // «now»: left of the names
    // legend rows (about 7 px a letter + 32 px icon and gap): the plot starts below them
    let legendRows = 1;
    let used = 0;
    shown.forEach((j) => {
      const w = j.name.length * 8 + 40;   // generous: an overlap is worse than a bit of space
      if (used && used + w > element.clientWidth - 10) { legendRows += 1; used = 0; }
      used += w;
    });
    const inside = times.map((t, k) => k).filter((k) => times[k] >= from && times[k] <= to);
    const cut = (values) => inside.map((k) => [times[k], values[k]]);
    const option = {
      animation: slowly, animationDuration: 8000, animationEasing: "linear",
      title: { text: isRank ? `${unit} rank` : `${unit} points`, left: 0, top: 0, textStyle: { fontSize: 13 } },
      legend: { top: 22, left: 0, itemWidth: 22, itemHeight: 3, data: shown.map((j) => j.name), selected },
      grid: { left: 52, right, top: 22 + 22 * legendRows + 30, bottom: 44 },
      tooltip: {
        trigger: "axis",
        formatter: (items) => {
          const k = inside[items[0].dataIndex];
          const rows = shown.map((j, i) => [j, i]).filter(([j]) => j[key][k] !== null)
            .sort((a, b) => (isRank ? a[0].rank[k] - b[0].rank[k] : b[0].value[k] - a[0].value[k]));
          const gaps = shown.map((j, i) => [j, i]).filter(([j], i) => j[key][k] === null && bridges[i][k] !== null);
          return `<b>List of ${longDate(data.dates[k])}</b> · ${data.rated[k]} jumpers<br>` + rows.map(([j, i]) =>
            `<span style="display:inline-block;width:14px;border-top:2px ${lineType(i)} ${ELO_COLORS[i % 8]};margin:0 6px 3px 0"></span>` +
            `<span style="display:inline-block;width:26px;margin-right:5px;text-align:right">${j.rank[k]}.</span>` +
            `${escapeHtml(j.name)} <b>${j.value[k]}</b>`).join("<br>") +
            gaps.map(([j, i]) => `<br><span style="display:inline-block;width:14px;border-top:1px dashed ${ELO_COLORS[i % 8]};` +
              `margin:0 6px 3px 0"></span><span style="color:#888">${escapeHtml(j.name)}: not in this list</span>`).join("");
        },
      },
      xAxis: { type: "time", min: from, max: to, splitLine: { show: false }, axisLabel: { show: false }, axisTick: { show: false } },
      yAxis: isRank
        ? { type: "log", inverse: true, min: 1, logBase: 10, ...axisTitle("Rank", "start"), splitLine: { lineStyle: { color: "#e6e6e6" } } }
        : { type: "value", scale: true, ...axisTitle(unit, "end"), axisLabel: { formatter: (v) => `${v}` }, splitLine: { lineStyle: { color: "#e6e6e6" } } },
      series: shown.map((j, i) => ({
        name: j.name, type: "line", data: cut(j[key]), connectNulls: false, symbol: "none",
        ...(i === 0 ? { markLine: { ...markLine, animation: false } } : {}),
        lineStyle: { width: 2, color: ELO_COLORS[i % 8], type: lineType(i), opacity: pale(j) },
        itemStyle: { color: ELO_COLORS[i % 8] },
        endLabel: { show: true, opacity: pale(j), fontSize: 11, distance: 6, valueAnimation: slowly,
          formatter: (p) => `${label(j)} ${(Array.isArray(p.value) ? p.value[1] : p.value) ?? ""}` },
        labelLayout: { moveOverlap: "shiftY" },
        emphasis: { disabled: true },
      })).concat(shown.map((j, i) => ({
        // a gap (not in the list) bridged with a fine dashed line; same name: the legend switches both
        name: j.name, type: "line", data: cut(bridges[i]), connectNulls: false,
        symbol: "none", silent: true, animation: false, z: 1,
        lineStyle: { width: 1.2, color: ELO_COLORS[i % 8], type: [4, 4], opacity: pale(j, 0.6) },
        itemStyle: { color: ELO_COLORS[i % 8] }, tooltip: { show: false }, emphasis: { disabled: true },
      }))),
    };
    tooltipInWindow(option, element);
    if (slowly) chart.clear();   // from the beginning again
    chart.setOption(option, true);
  };
  let width = element.clientWidth;
  new ResizeObserver(() => {
    chart.resize();
    if (element.clientWidth !== width && window) draw(...window);   // the legend rows change with the width
    width = element.clientWidth;
  }).observe(element);
  element.addEventListener("dblclick", () => {   // big (Esc or double click: back)
    chart.dispatchAction({ type: "hideTip" });   // an open tooltip would be shown again after the redraw: error in ECharts
    toggleMaximized(element);
  });
  const select = (value) => { selected = { ...value }; if (window) chart.setOption({ legend: { selected } }); };
  return { draw, paint, select };
}

// SJ Ranking › Calculation: SJELO and SJP52 explained three times, then against chess Elo and the golf ranking: quickly, in detail, for a mathematician
const ELO_INFO = `
<div class="elo-info">
<section><h4>Quickly</h4>
<p><b>SJELO</b> (Ski Jump Elo): every jump is a small duel against everybody else in the same round. Who lands ahead of someone takes
points from him, who lands behind gives some away. Beating a strong jumper brings a lot, beating a weak one little.
Old jumps count less and less. SJELO says: <i>how strong is he right now?</i></p>
<p><b>SJP52</b> (Ski Jump Points of 52 weeks): like the golf world ranking. Every competition gives points by the rank (SJP), a strong field more than a weak
one: a World Cup win against all the best 100 points, a Continental Cup win maybe 30. The list is the sum of the
last 52 weeks. SJP52 says: <i>what has he achieved in a year, and against whom?</i></p>
<p class="elo-info-sum">SJELO measures strength from all the duels; SJP52 counts results, weighted by the strength of the field.</p>
</section>
<section><h4>In detail</h4>
<p><b>SJELO</b></p>
<ul>
<li><b>Which jumps</b>: every qualification and competition round of all cups (WC, GP, COC, FC, AC) on hills from HS 85 on (normal, large and
flying hills); training and trial not. The last 52 weeks before the day of the list.</li>
<li><b>Pairs</b>: in each round every jumper is compared with every other one. The points difference makes a <i>soft</i>
win of it: 1 point ahead is hardly more than a draw, 20 points almost a full win. A lucky gust does not decide everything.</li>
<li><b>Ageing</b>: the weight of a round halves every 4 weeks with jumping. Weeks without jumping do not count, so nothing
fades in the spring break.</li>
<li><b>One scale for all cups</b>: jumpers who never met are compared through the ones both of them met, so a COC jumper
and a World Cup jumper stand on the same scale. A group that has met nobody else yet (the Alpen Cup at the start of a season)
is not rated until somebody links it.</li>
<li><b>Chess scale</b>: 400 more means 10 : 1 per jump. 1500 has the jumper at place 200 of the list (men) or 80 (women).</li>
</ul>
<p><b>SJP52</b></p>
<ol>
<li><b>Field strength</b>: per competition the mean SJELO of the best 30 on the start list of the qualification
(so also who was eliminated there; without a qualification: of the 1st round), against the best 30 of the world in
the same SJELO list. The world: only who started in the last 10 weeks with jumping (no injured).</li>
<li><b>SJP for the win</b>: 100 when the best 30 of the world all start; every 600 SJELO less in the field divides by 10.
World Cup men usually 80–99, COC about 30.</li>
<li><b>SJP per rank</b>: each rank 8 % less than the one before: 10th 47 % of the winner, 30th 9 %, 50th 1.7 %.</li>
<li><b>List SJP52</b>: the <i>sum</i> of the SJP of all competitions of 52 weeks, all in full. A competition replaces one of the same cup in the
same week a year ago, whatever the place: Engelberg 2026 takes the place of Engelberg 2025. Nothing fades over the summer,
and a weak Grand Prix never costs points. The other side: who starts often collects more, who was injured has less.</li>
</ol>
<p>SJP52 is our own list: not the World Ranking List (WRL) of the FIS and not World Cup points.</p>
</section>
<section><h4>For a mathematician</h4>
<p><b>SJELO = Bradley-Terry on soft results</b></p>
<ul>
<li><b>Soft win</b> of i over j in round r with points x<sub>i</sub>, x<sub>j</sub>:
s<sub>ij</sub> = Φ((x<sub>i</sub> − x<sub>j</sub>) / (σ√2)), σ ≈ 12.7 points, the standard deviation of one jump from the
linear model <i>points = jumper + round</i>. So s<sub>ij</sub> = P(i ahead of j) when both jumps scatter normally
around their strength.</li>
<li><b>Weights</b>: w<sub>r</sub> = 0.5<sup>a<sub>r</sub> / h</sup>, half-life h = 4, the age a<sub>r</sub> counted in
weeks with jumping only.</li>
<li><b>Model</b>: P(i ahead of j) = 1 / (1 + e<sup>−(θ<sub>i</sub> − θ<sub>j</sub>)</sup>); the θ maximise the
weighted log-likelihood with the s<sub>ij</sub> as targets (cross-entropy with soft labels). The comparison graph is
connected, so pairs that never met are defined too.</li>
<li><b>SJELO</b> = 1500 + (400 / ln 10) · (θ − θ<sub>place 200</sub>) for men, θ<sub>place 80</sub> for women, with ± standard error; rated from 25 weighted comparisons.</li>
<li><b>Matrix</b>: shrinks the observed pairs towards the model: P<sub>ij</sub> = (W<sub>ij</sub> + K · P<sub>model</sub>)
/ (N<sub>ij</sub> + K), K = 10.</li>
<li><b>Parameters</b> by a backtest since 07.2023: each list predicts the pairs of the competitions of the next 8 weeks
(log-loss, share right); about 77 % of the pairs right (men).</li>
</ul>
<p><b>SJP52 = sum with a field factor</b></p>
<ul>
<li><b>Field factor</b> of competition e, against the SJELO list L of the Sunday before the competition (all jumps up to this day):
gap<sub>e</sub> = mean SJELO (top 30 starters) − mean SJELO (top 30 active of L), f<sub>e</sub> = 10<sup>gap<sub>e</sub> / 600</sup> ≤ 1.
The same list matters: the whole SJELO level sinks over the summer; with the absolute SJELO the same field gave fewer
points in November than in March.</li>
<li><b>SJP</b>: p<sub>e</sub>(rank) = 100 · f<sub>e</sub> · 0.92<sup>rank − 1</sup>.</li>
<li><b>List</b>: G = Σ p<sub>e</sub> over the competitions of 52 calendar weeks (Monday to Sunday), p<sub>e</sub> in whole points. In the
running week the k-th competition of a cup replaces the k-th of the same week a year ago. G grows with the number of starts.</li>
<li><b>Properties</b>: in the backtest a bit weaker at predicting pairs than SJELO (74 % against 77 %), but with fewer
rank changes from week to week (top 50 of the men 0.7 places, SJELO 1.5), and explainable without statistics: it rewards results, not the strength behind them.</li>
</ul>
</section>
<section><h4>Against the originals</h4>
<p><b>SJELO and chess Elo</b>. The same: the scale (400 more = 10 : 1) and the logistic curve.</p>
<table class="elo-info-table"><thead><tr><th></th><th>Chess Elo</th><th>SJELO</th></tr></thead><tbody>
<tr><td>Calculation</td><td>a step after each game: new = old + K · (result − expected)</td><td>the whole list estimated anew each time from all rounds of the window</td></tr>
<tr><td>Order</td><td>matters: the same games in another order give other numbers</td><td>does not matter</td></tr>
<tr><td>Result</td><td>win, draw, loss (1, ½, 0)</td><td>a soft win from the points difference</td></tr>
<tr><td>Opponents</td><td>one per game</td><td>everybody in the round: 50 jumpers = 49 duels per jump</td></tr>
<tr><td>Forgetting</td><td>never; old games only fade because later ones overwrite them</td><td>on purpose: half-life 4 weeks with jumping</td></tr>
<tr><td>A break</td><td>the rating stays frozen, even for years</td><td>who does not jump loses weight and drops out of the list</td></tr>
<tr><td>Middle of the scale</td><td>drifts over the years</td><td>place 200 (women 80) always 1500</td></tr>
</tbody></table>
<p class="elo-info-sum">Chess Elo is a running account; SJELO a snapshot, estimated afresh from the last months.</p>
<p><b>SJP52 and the golf world ranking (OWGR)</b>. The same: points by rank, more for a strong field.
The sum over one year in full is the idea of tennis (ATP).</p>
<table class="elo-info-table"><thead><tr><th></th><th>OWGR (golf)</th><th>SJP52</th></tr></thead><tbody>
<tr><td>Window</td><td>2 years, about the first 13 weeks in full</td><td>52 weeks, all in full</td></tr>
<tr><td>List</td><td>the average, divided by at least about 40, at most about 52 events</td><td>the sum of all competitions</td></tr>
<tr><td>Field strength</td><td>from its own ranking, over the whole field</td><td>from SJELO: the best 30 starters against the best 30 of the world</td></tr>
<tr><td>Most for a win</td><td>a major gives more than 100</td><td>100, when the best 30 of the world all start</td></tr>
</tbody></table>
<p class="elo-info-sum">The main difference: the OWGR measures the field with itself; SJP52 measures it with SJELO, a yardstick
that does not reward the results themselves.</p>
</section>
</div>`;

function renderCalculation(workspace) {
  const section = document.createElement("section");
  section.className = "ranking crl-page tournament";
  section.innerHTML = `<div class="rk-head"><h3>SJELO + SJP52 Calculation</h3></div>${(I18N.blocks.calculation || {})[I18N.lang] || ELO_INFO}`;
  if (I18N.lang !== "en") section.querySelector(".elo-info").dataset.noI18n = "";
  workspace.append(section);
}

// ---------- FIS links: the documents of the FIS (ski jumping), as listed on its documents page on 2026-12-22 ----------
// The FIS replaces the file behind the same address (the name in it is often an older season): every version is kept in the
// documents archive (sie/documents.py, LINKS there; the update fetches what changed).
const documentDate = (iso) => `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}`;
const documentSize = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1000))} kB`);

function documentsPage(workspace, title, draw) {
  const section = document.createElement("section");
  section.className = "ranking crl-page";
  section.innerHTML = `<div class="rk-head"><h3>${title}</h3><span class="rk-note">Loading …</span></div>`;
  workspace.append(section);
  getJson("/api/documents").then((data) => { if (section.isConnected) draw(section, data); })
    .catch((error) => { section.querySelector(".rk-note").textContent = `Not loaded: ${error.message}`; });
}

function renderFisLinks(workspace) {
  documentsPage(workspace, "FIS links", (section, data) => {
    section.querySelector(".rk-note").innerHTML = "Documents of the FIS for ski jumping, on fis-ski.com (as listed there on 22.12.2026) · " +
      "older editions: list «Documents archive»";
    section.insertAdjacentHTML("beforeend", '<div class="fis-links">' + data.groups.filter((g) => g.links.some((l) => l.url)).map((g) =>
      `<div><h4>${escapeHtml(g.title)}</h4><ul>${g.links.filter((l) => l.url).map((l) =>
        `<li><a href="${escapeHtml(l.url)}" target="_blank" rel="noopener">${escapeHtml(l.title)}</a></li>`).join("")}</ul></div>`).join("") + "</div>");
  });
}

// ---------- Documents archive: every version of the FIS documents, also those the FIS has replaced ----------
// On top «New»: the documents whose newest version is at most 3 months old, the newest first, 10 of them (the others: a button)
const NEW_DOCUMENTS = 10;
const NEW_MONTHS = 3;
function newSince() {
  const now = new Date();
  // the same day 3 months ago, at most the last of that month (31.05. → 28.02.)
  const day = Math.min(now.getDate(), new Date(now.getFullYear(), now.getMonth() - NEW_MONTHS + 1, 0).getDate());
  const d = new Date(now.getFullYear(), now.getMonth() - NEW_MONTHS, day);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function renderDocuments(workspace) {
  const ui = state.documentsUi = state.documentsUi || { find: "", open: new Set() };
  documentsPage(workspace, "Documents archive", (section, data) => {
    const all = data.groups.map((g) => ({ ...g, links: g.links.filter((l) => l.versions.length) })).filter((g) => g.links.length);
    const versions = all.flatMap((g) => g.links.flatMap((l) => l.versions));
    section.querySelector(".rk-note").textContent = versions.length
      ? `${all.reduce((n, g) => n + g.links.length, 0)} documents, ${versions.length} versions` +
        (data.checked ? ` · last check ${documentDate(data.checked)} ${data.checked.slice(11, 16)}` : "")
      : "No documents yet: they come with the next update.";
    if (!versions.length) return;
    section.insertAdjacentHTML("beforeend", '<div class="doc-tools"><input type="search" placeholder="Search (title, season, period …)">' +
      '<button data-doc="all"></button></div>' +
      '<table class="ranking-table doc-table"><thead><tr><th title="Name of the document; + the older versions">Document</th>' +
      '<th title="When the FIS put this version online (copies of web.archive.org without a date: the day of the copy)">Date</th>' +
      '<th title="First lines of the document: the name of the file often has an older season">Beginning of the document</th>' +
      '<th title="FIS: fetched there; web.archive.org: an older edition from the Internet Archive">From</th>' +
      '<th title="Size of the file">Size</th></tr></thead><tbody></tbody></table>');
    const input = section.querySelector("input");
    const toggleAll = section.querySelector('[data-doc="all"]');
    const body = section.querySelector("tbody");
    input.value = ui.find;
    const keys = all.flatMap((g) => g.links.filter((l) => l.versions.length > 1).map((l) => `${g.title}/${l.title}`));
    const cells = (v) => `<td class="num">${documentDate(v.date)}</td><td>${escapeHtml(v.about || "–")}</td>` +
      `<td>${escapeHtml(v.source)}</td><td class="num">${documentSize(v.size)}</td>`;
    const since = newSince();
    const fresh = all.flatMap((g) => g.links.map((l) => ({ group: g.title, title: l.title, v: l.versions[0] })))
      .filter((x) => x.v.date >= since).sort((a, b) => b.v.date.localeCompare(a.v.date));
    const newRows = () => {
      if (!fresh.length) return "";
      const more = fresh.length - NEW_DOCUMENTS;
      return `<tr class="doc-group doc-new"><th colspan="5">New <small>last ${NEW_MONTHS} months, the newest first</small></th></tr>` +
        (ui.allNew ? fresh : fresh.slice(0, NEW_DOCUMENTS)).map((x) =>
          `<tr><td><a href="/document/${x.v.id}" target="_blank" rel="noopener">${escapeHtml(x.title)}</a> <small>${escapeHtml(x.group)}</small></td>${cells(x.v)}</tr>`).join("") +
        (more > 0 ? `<tr><td colspan="5"><button data-new="1">${ui.allNew ? `Only the newest ${NEW_DOCUMENTS}` : `Show ${more} more`}</button></td></tr>` : "");
    };
    const show = () => {
      const words = ui.find.toLowerCase().split(/\s+/).filter(Boolean);
      const everything = keys.every((k) => ui.open.has(k));
      toggleAll.hidden = !keys.length;
      toggleAll.textContent = everything ? "Hide older versions" : "Show all versions";
      const rows = all.map((g) => {
        const lines = g.links.map((l) => {
          const key = `${g.title}/${l.title}`;
          const name = `${g.title} ${l.title}`.toLowerCase();
          const hits = l.versions.filter((v) => {
            const text = `${name} ${documentDate(v.date)} ${v.date} ${v.about || ""}`.toLowerCase();
            return words.every((x) => text.includes(x));
          });
          const shown = words.length || ui.open.has(key) ? hits : hits.slice(0, 1);
          return shown.map((v, i) => {
            const older = v !== l.versions[0];
            const more = !words.length && !i && l.versions.length > 1
              ? `<button data-doc="${escapeHtml(key)}" title="${ui.open.has(key) ? "Hide" : "Show"} the older versions">${ui.open.has(key) ? "−" : "+"}</button> ` : "";
            return `<tr class="${older ? "doc-old" : ""}"><td>${more}<a href="/document/${v.id}" target="_blank" rel="noopener">${escapeHtml(l.title)}</a>` +
              `${more ? ` <small>${l.versions.length} versions</small>` : ""}</td>${cells(v)}</tr>`;
          }).join("");
        }).join("");
        return lines && `<tr class="doc-group"><th colspan="5">${escapeHtml(g.title)}</th></tr>${lines}`;
      }).join("");
      body.innerHTML = (words.length ? "" : newRows()) + rows || '<tr><td colspan="5">No document found</td></tr>';
    };
    input.addEventListener("input", () => { ui.find = input.value; show(); });
    toggleAll.addEventListener("click", () => {
      const everything = keys.every((k) => ui.open.has(k));
      ui.open = new Set(everything ? [] : keys);
      show();
    });
    body.addEventListener("click", (event) => {
      if (event.target.closest("button[data-new]")) { ui.allNew = !ui.allNew; show(); return; }
      const button = event.target.closest("button[data-doc]");
      if (!button) return;
      if (!ui.open.delete(button.dataset.doc)) ui.open.add(button.dataset.doc);
      show();
    });
    show();
  });
}

// ---------- Rankings: every jumper with his points and rank in all rankings on a day (sie/all_rankings.py) ----------
const ALL_RANKINGS = {   // the tooltip of the heads
  SJELO: "SJELO: how strong a jumper is now",
  SJP52: "SJP52: points of the last 52 weeks",
  WC: "World Cup standings", WRL: "World Ranking List: World Cup and Grand Prix of 7 periods, the running one up to this day",
  GP: "Grand Prix standings", COC: "Continental Cup standings, summer and winter (women: ICOC)",
  "COC Winter": "Continental Cup standings, winter only (women: ICOC)",
  CRL: "Continental Ranking List: Continental Cup of 7 periods, the running one up to this day (women: ICRL)", FC: "FIS Cup standings", AC: "FESA Alpencup standings",
};

function renderAllRankings(workspace, data) {
  const sortKey = `${data.gender}.rankings`;
  const at = Math.max(0, data.columns.findIndex((c) => c.key === state.rankingSort[sortKey]));   // sorted by this ranking
  const section = document.createElement("section");
  section.className = "ranking crl-page";
  const young = (c) => c.born !== undefined;   // U23 … U16: only the rank, the points are those of SJELO
  const about = (c) => (young(c) ? `${c.key}: rank by SJELO among the jumpers born in ${c.born} or later`
    : `${ALL_RANKINGS[c.key]}${c.season ? ` · ${c.season}` : ""}`);
  const head = '<th class="num" title="Rank in the ranking the list is sorted by">Rk</th><th>Name</th><th>NSA</th>' + data.columns.map((c, i) => {
    const cls = `sortable${i === at ? " down" : ""}`;
    const title = `${about(c)} · ${c.count} jumpers · click: sort`;
    const name = c.key === "CRL" && data.gender === "W" ? "ICRL" : c.key;
    if (young(c)) return `<th class="pts ar-rank ${cls}" data-rank="${c.key}" title="${title}">${name}<small>${c.born}+</small></th>`;
    return `<th class="pts ar-points ${cls}" data-rank="${c.key}" title="${title}">${name}<small>${c.season ? c.season.replace(/^20(?=\d\d\/)/, "") : "Points"}</small></th>` +
      `<th class="pts ar-rank ${cls}" data-rank="${c.key}" title="Rank · ${title}">Rk</th>`;
  }).join("");
  const rankIn = (r) => (r.values[at] ? r.values[at][1] : Infinity);
  const rows = [...data.rows].sort((a, b) => (rankIn(a) === rankIn(b) ? 0 : rankIn(a) - rankIn(b)));   // equal: the order of SJELO
  const body = rows.map((r) => `<tr class="${favClass(r)}"><td class="num">${r.values[at] ? `${r.values[at][1]}.` : ""}</td>${nameCell(r)}${nsaCell(r)}` +
    data.columns.map((c, i) => {
      const v = r.values[i];
      const sorted = i === at ? " sorted" : "";
      return (young(c) ? "" : `<td class="pts ar-points${sorted}">${v ? v[0] : ""}</td>`) + `<td class="pts ar-rank${sorted}">${v ? v[1] : ""}</td>`;
    }).join("") + "</tr>").join("");
  section.innerHTML = dayHead(`Rankings · ${data.gender === "W" ? "Women" : "Men"}`, data.dates, data.until, "", `${data.rows.length} jumpers`) +
    rankingInfo([], [
      "Points and rank (Rk) in every ranking as it stood on this day: each Sunday or the last update (‹ › or the keys ← →)",
      "Click a head: sort by this ranking",
      "Cups: the season of the day with the competitions held up to then; before the first competition of a season the final standings of the season before (the season stands below the name)",
      "U23 to U16: the rank by SJELO among the jumpers of this age; below the name: born in this year or later (as the FIS counts it)",
    ]) + `<table class="ranking-table results-table crl-table all-rankings"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;
  workspace.append(section);
  wireRankingSection(section);
  wireDay(section, () => renderWorkspace());
  section.querySelectorAll("th[data-rank]").forEach((th) => th.addEventListener("click", () => {
    state.rankingSort[sortKey] = th.dataset.rank;
    renderWorkspace();
  }));
}

// ---------- Ski length: the longest ski allowed (Specifications for Competition Equipment 2026/27, C 1.2.1.1 and its table) ----------
// Table: columns of BMI 21 … 16 in steps of 0.125, each 0.5 % less from 145 to 125 %; the weight of a column to 0.1 kg, the ski
// to whole cm. Checked against all 2501 fields of the PDF. Whole numbers, so that the halves are rounded up as there.
const SKI = { from: 140, to: 200, steps: 41 };
const skiWeight = (h, k) => Math.floor(((168 - k) * h * h + 4000) / 8000) / 10;   // the least weight for column k
const skiLength = (h, k) => Math.floor((h * (290 - k) + 100) / 200);
const skiPercent = (k) => (145 - k / 2).toFixed(1);
// Binding (C 2.3.1.1): the front part, ski tip to shoe cap, at most 57 % of the ski, rounded to whole cm, as the table of the FIS (PDF page 47; 250 cm: 143)
const skiFront = (length) => Math.floor((57 * length + 50) / 100);
const skiFrontText = (length) => `binding: at most ${skiFront(length)} cm from the ski tip to the shoe cap (57 %)`;
// the PDF of the FIS (address as in LINKS of documents.py), on the page of the article; pages checked 2026-12-27: every season again
const SKI_RULES = "https://assets.fis-ski.com/f/252177/x/378627bb31/merged-specifications-for-cc_jp_nc_competiton-equipment_2025_26-marked-up.pdf";
const skiRule = (page, text) => ` <a href="${SKI_RULES}#page=${page}" target="_blank" rel="noopener" title="Specifications for Competition Equipment: page ${page} (PDF of the FIS)">${text}</a>`;

// Longest ski over the weight, only around the jumper of the calculator (all heights lie almost on one line): weight ± 3 kg,
// ski ± 5 cm, a line for each body height ± 2 cm, its name on the right. In full colour the ones chosen by a click (as SJELO over time; none: all), first the height of the calculator.
function skiWeightChart(element, unpin, calc) {
  const colors = ELO_COLORS.filter((c) => c !== "#00b894" && c !== "#008a17");   // green is the height of the calculator
  const colorOf = (x) => (x === calc.h ? "#1d7a3e" : colors[x % colors.length]);
  const near = { ski: 5, weight: 3, height: 2 };
  const box = 270;   // width of the tooltip: fixed, as it is measured before the translation and would jump sideways
  const columns = [...Array(SKI.steps).keys()];
  const stepAt = (x, kg) => columns.find((c) => kg >= skiWeight(x, c));   // column of the table; undefined: below BMI 16
  const curve = (x) => {
    const least = new Map();   // some steps give the same length: the lowest weight counts
    columns.forEach((k) => least.set(skiLength(x, k), skiWeight(x, k)));
    return [...least].map(([length, weight]) => [weight, length]).sort((a, b) => a[1] - b[1]);
  };
  const chart = echarts.init(element);
  state.charts.push(chart);
  new ResizeObserver(() => chart.resize()).observe(element);
  element.addEventListener("dblclick", () => toggleMaximized(element));
  let height = null, hovered = null, lines = [], right = 0;   // right: the weight at the right edge, where the names are
  const pinned = new Set();
  const strong = (x) => (!pinned.size && hovered === null) || pinned.has(x) || hovered === x;
  const paint = () => {
    const pale = (x, normal) => (strong(x) ? normal : 0.25);
    unpin.hidden = !pinned.size;
    unpin.textContent = `Show all (${pinned.size} compared)`;
    chart.setOption({ series: lines.flatMap((l) => [
      { id: `line${l.x}`, z: strong(l.x) ? 4 : 2, lineStyle: { opacity: pale(l.x, 1) }, itemStyle: { opacity: pale(l.x, 1) } },
      { id: `name${l.x}`, z: strong(l.x) ? 4 : 2, lineStyle: { opacity: pale(l.x, 0.7) }, endLabel: { opacity: strong(l.x) ? 1 : 0.4 } }]) });
  };
  const draw = () => {
    if (height !== calc.h) { height = calc.h; pinned.clear(); pinned.add(height); hovered = null; }
    const k = stepAt(height, calc.w);
    const ski = skiLength(height, k ?? SKI.steps - 1);
    const middle = Math.round(Math.max(skiWeight(height, SKI.steps - 1), Math.min(skiWeight(height, 0), calc.w)));   // the lines stay in sight
    const low = ski - near.ski, high = ski + near.ski;
    right = middle + near.weight;
    lines = [];
    for (let x = Math.max(SKI.from, height - near.height); x <= Math.min(SKI.to, height + near.height); x += 1) {
      const data = curve(x).filter(([, length]) => length >= low && length <= high);
      if (data.length) lines.push({ x, data, end: data[data.length - 1] });
    }
    // the names one above the other so that the lines to them do not cross, at least 0.45 cm apart, around the line ends
    const order = [...lines].sort((a, b) => a.end[1] - b.end[1] || b.end[0] - a.end[0] || a.x - b.x);
    order.forEach((l, i) => { l.name = i ? Math.max(l.end[1], order[i - 1].name + 0.45) : l.end[1]; });
    const shift = order.reduce((sum, l) => sum + l.name - l.end[1], 0) / order.length;
    const move = Math.max(low + 0.2 - (order[0].name - shift), Math.min(0, high + 0.8 - (order[order.length - 1].name - shift)));
    order.forEach((l) => { l.name += move - shift; });
    const option = {
      animation: false,
      grid: { left: 52, right: 62, top: 10, bottom: 62 },
      // level: a ski length, and the least weight for it at each body height (–: longer than 145 % or below BMI 16)
      tooltip: { trigger: "axis", axisPointer: { type: "line", axis: "y" }, transitionDuration: 0, extraCssText: `width:${box}px;box-sizing:border-box`, formatter: (items) => {
        const length = Math.max(low, Math.min(high, Math.round(items[0].axisValue)));
        const rows = [...lines].reverse().map(({ x }) => {
          const step = [...columns].reverse().find((k) => skiLength(x, k) === length);   // the lowest weight for this length
          return `<br><span style="display:inline-block;width:14px;border-top:2px solid ${colorOf(x)};margin:0 6px 3px 0"></span>` +
            `<span${x === height ? ' style="font-weight:bold"' : ""}>${x} cm</span>: <b>${step === undefined ? "–" : `${skiWeight(x, step).toFixed(1)} kg`}</b>${step === undefined ? "" : ` (BMI ${(168 - step) / 8})`}`;
        });
        return `<b>Ski length ${length} cm</b><br>Least weight at body height${rows.join("")}`;
      } },
      xAxis: { type: "value", min: middle - near.weight, max: right, interval: 0.2, name: "Weight [kg]", nameLocation: "middle", nameGap: 42,
               axisLabel: { rotate: 90, fontSize: 11, formatter: (v) => v.toFixed(1) }, splitLine: { lineStyle: { color: "#eee" } } },
      yAxis: { type: "value", min: low, max: high + 1, interval: 1, name: "Ski length [cm]", nameLocation: "middle", nameGap: 36,   // one more: room for the names
               axisPointer: { snap: true },
               axisLabel: { formatter: (v) => (v > high ? "" : String(v)) }, splitLine: { lineStyle: { color: "#e6e6e6" } } },
      series: lines.flatMap(({ x, data, end, name }) => {
        const color = colorOf(x);
        return [{ id: `line${x}`, type: "line", symbol: "circle", symbolSize: x === height ? 7 : 5, silent: true, data, lineStyle: { color, width: x === height ? 3 : 2 }, itemStyle: { color } },
          // dotted from the end of the line (or of the window) to its name
          { id: `name${x}`, type: "line", symbol: "none", silent: true, data: [end, [right, name]], tooltip: { show: false },
            lineStyle: { color, width: 1, type: "dotted" }, itemStyle: { color },
            endLabel: { show: true, formatter: `${x} cm`, color, distance: 6, fontWeight: x === height ? "bold" : "normal" } }];
      }).concat(calc.youth || k === undefined ? [] : { id: "point", type: "scatter", silent: true, z: 6, symbolSize: 15, data: [[calc.w, ski]],
        itemStyle: { color: "#1d7a3e", borderColor: "#fff", borderWidth: 2 },
        label: { show: true, position: "right", offset: [2, 16], formatter: `${ski} cm · ${calc.w} kg`, fontWeight: "bold", fontSize: 13, color: "#222",
                 textBorderColor: "#fff", textBorderWidth: 3 } }),
    };
    tooltipInWindow(option, element);
    // always at the bottom right of the chart, where there is never a line (higher when that is below the window)
    option.tooltip.position = (point, params, dom, rect, size) => {
      const area = element.getBoundingClientRect(), tall = size.contentSize[1];
      return [area.width - 66 - box, Math.max(6 - area.top, Math.min(area.height - 68 - tall, window.innerHeight - area.top - tall - 6))];
    };
    chart.setOption(option, true);
    paint();
  };
  // the height at a point of the chart: its name on the right or the line within 8 px
  const at = (px, py) => {
    const pixel = (p) => chart.convertToPixel({ gridIndex: 0 }, p);
    const names = lines.length && px > pixel([right, lines[0].name])[0];
    let best = null;
    for (const { x, data, name } of lines) {
      const points = data.map(pixel);
      const far = names ? Math.abs(pixel([right, name])[1] - py)
        : Math.min(...points.slice(1).map(([bx, by], i) => {
          const [ax, ay] = points[i];
          const u = Math.max(0, Math.min(1, ((px - ax) * (bx - ax) + (py - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2 || 1)));
          return Math.hypot(px - ax - u * (bx - ax), py - ay - u * (by - ay));
        }));
      if (far <= (names ? 14 : 8) && (!best || far < best.far)) best = { x, far };
    }
    return best && best.x;
  };
  const zr = chart.getZr();
  const hover = (x) => { if (x !== hovered) { hovered = x; paint(); } };
  zr.on("mousemove", (e) => {
    const x = at(e.offsetX, e.offsetY);
    if (x !== null) zr.setCursorStyle("pointer");
    hover(x);
  });
  zr.on("globalout", () => hover(null));
  zr.on("click", (e) => {
    const x = at(e.offsetX, e.offsetY);
    if (x === null) return;
    if (!pinned.delete(x)) pinned.add(x);
    paint();
  });
  unpin.addEventListener("click", () => { pinned.clear(); hovered = null; paint(); });
  return draw;
}

function renderSkiLength(workspace) {
  const calc = state.skiCalc = state.skiCalc || { h: 178, w: 60, youth: false };
  const columns = [...Array(SKI.steps).keys()];
  const heights = [...Array(SKI.to - SKI.from + 1).keys()].map((i) => SKI.to - i);   // the tallest on top
  const section = document.createElement("section");
  section.className = "ranking crl-page";
  section.innerHTML = `<div class="rk-head"><h3>Ski length</h3><span class="rk-note"><a href="${SKI_RULES}" target="_blank" rel="noopener">Specifications for Competition Equipment 2026/27</a></span></div>` +
    `<div class="ski-calc"><label>Body height <input type="number" data-ski="h" min="${SKI.from}" max="${SKI.to}" step="1" value="${calc.h}"> cm</label>` +
    `<label>Weight <input type="number" data-ski="w" min="30" max="120" step="0.1" value="${calc.w}"> kg</label><span class="ski-bmi" title="Weight in kg ÷ height in m squared"></span>` +
    `<label><input type="checkbox" data-ski="youth"${calc.youth ? " checked" : ""}> Youth competition</label><div class="ski-result"></div></div>` +
    rankingInfo([
      "Longest ski: 145 % of the body height from a BMI of 21 (weight in kg ÷ height in m squared), women and men" + skiRule(10, "Art. C 1.2.1.1"),
      "Below BMI 21: 0.5 % less for each 0.125 of BMI, down to 125 % at BMI 16 (end of the table)" + skiRule(53, "Table"),
      "Maximum ski length = body height × (145 % − 0.5 % × steps), rounded to whole cm; steps = (21 − BMI) ÷ 0.125, rounded up (none from BMI 21, at most 40)",
      "Example with 178 cm and 60 kg: BMI 18.94, (21 − 18.94) ÷ 0.125 = 16.5, so 17 steps: 178 cm × 136.5 % = 242.97, so 243 cm",
      "Least weight of a step = its BMI × body height in m squared, rounded to 0.1 kg",
      "The table with these rounded weights counts; with the BMI not rounded, exactly the least weight sometimes gives 1 cm less",
      "Youth competitions: 140 % of the body height, without the BMI" + skiRule(10, "Art. C 1.2.1.1"),
      "Binding: at most 57 % of the ski length from the ski tip to the shoe cap (leather part), rounded to whole cm; for a shorter ski 57 % of its own length" + skiRule(14, "Art. C 2.3.1.1") + " ·" + skiRule(47, "Table"),
      "Weighed in the ski jumping underwear, without helmet, goggles, gloves, boots, wedges, suit and bib" + skiRule(10, "Art. C 1.2.1.1.1"),
    ], ["Table: the longest ski in cm, small the least weight in kg for it; marked: the height and weight above; on a field: the binding position; a click on a field: its height and weight above"]) +
    '<div class="ski-pair"><div class="ski-scroll"><table class="ranking-table ski-table"><thead><tr><th title="Body height in cm">cm</th>' +
    columns.map((k) => `<th title="BMI ${(168 - k) / 8} or more: ${skiPercent(k)} % of the body height">${skiPercent(k)} %<small>${(168 - k) / 8}</small></th>`).join("") +
    "</tr></thead><tbody>" + heights.map((h) => `<tr data-h="${h}"><th title="Body height in cm">${h}</th>` +
      columns.map((k) => `<td title="${skiFrontText(skiLength(h, k))}">${skiLength(h, k)}<small>${skiWeight(h, k).toFixed(1)}</small></td>`).join("") + "</tr>").join("") + "</tbody></table></div>" +
    '<div class="ski-side"><h4 class="ski-chart-title">Longest ski over the weight <button type="button" class="ski-unpin" hidden></button></h4>' +
    '<p class="crl-note ski-chart-note">Around the values above: weight ± 3 kg, ski ± 5 cm, a line per body height ± 2 cm · click lines or names on the right to compare them (again: release)</p>' +
    '<div class="ski-chart"></div></div></div>';
  workspace.append(section);
  wireRankingSection(section);
  const draw = skiWeightChart(section.querySelector(".ski-chart"), section.querySelector(".ski-unpin"), calc);
  const show = (scroll) => {
    const out = section.querySelector(".ski-result");
    section.querySelectorAll(".ski-table .on").forEach((x) => x.classList.remove("on"));
    const { h, w, youth } = calc;
    const bmi = (w / (h / 100) ** 2).toFixed(2);
    const valid = Number.isInteger(h) && h >= SKI.from && h <= SKI.to && w > 0;
    section.querySelector(".ski-bmi").textContent = valid ? `BMI ${bmi}` : "";
    if (!valid) {
      out.innerHTML = `<span class="rk-note">Height in whole cm from ${SKI.from} to ${SKI.to}, and the weight.</span>`;
      return;
    }
    if (w >= 30 && w <= 120) draw();   // not while the weight is being typed
    if (youth) {
      out.innerHTML = `<b>${skiLength(h, 10)} cm</b><span>140 % of the body height (youth: without the BMI)</span><span>${skiFrontText(skiLength(h, 10))}</span>`;
      return;
    }
    const k = columns.find((c) => w >= skiWeight(h, c));
    if (k === undefined) {
      out.innerHTML = `<b>–</b><span>BMI ${bmi}: below the table, which ends at BMI 16 (${skiWeight(h, SKI.steps - 1).toFixed(1)} kg)</span>`;
      return;
    }
    // the next longer ski: some steps give the same length in whole cm
    const longer = k ? [...columns].reverse().find((c) => c < k && skiLength(h, c) > skiLength(h, k)) : undefined;
    out.innerHTML = `<b>${skiLength(h, k)} cm</b><span>${skiPercent(k)} %</span><span>${skiFrontText(skiLength(h, k))}</span>` +
      (longer === undefined ? "" : `<span>${skiLength(h, longer)} cm from ${skiWeight(h, longer).toFixed(1)} kg (+${(skiWeight(h, longer) - w).toFixed(1)} kg)</span>`) +
      (k ? `<span>the full 145 % (${skiLength(h, 0)} cm) from ${skiWeight(h, 0).toFixed(1)} kg</span>` : "<span>the full length</span>");
    const row = section.querySelector(`.ski-table tr[data-h="${h}"]`);
    row.classList.add("on");
    row.cells[k + 1].classList.add("on");
    if (scroll) {
      const box = section.querySelector(".ski-scroll");
      const cell = row.cells[k + 1];
      box.scrollTo(cell.offsetLeft - box.clientWidth / 2, cell.offsetTop - box.clientHeight / 2);
    }
  };
  section.querySelectorAll("[data-ski]").forEach((input) => input.addEventListener("input", () => {
    calc[input.dataset.ski] = input.type === "checkbox" ? input.checked : Number(input.value.replace(",", "."));
    show(true);
  }));
  // a click on a field: its height and least weight into the calculator, and so into the charts (the table stays where it is)
  section.querySelector(".ski-table tbody").addEventListener("click", (event) => {
    const cell = event.target.closest("td");
    if (!cell) return;
    calc.h = Number(cell.parentElement.dataset.h);
    calc.w = skiWeight(calc.h, cell.cellIndex - 1);
    calc.youth = false;   // the table is the one with the BMI
    section.querySelector('[data-ski="h"]').value = calc.h;
    section.querySelector('[data-ski="w"]').value = calc.w;
    section.querySelector('[data-ski="youth"]').checked = false;
    show(false);
  });
  show(true);
}
