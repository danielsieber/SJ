"use strict";
// Page «Lists» (state.page "rankings"): ranking lists of the FIS
// (/api/ranking, sie/rankings.py). Above Men · Women, below the lists:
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

const RANKING_TABS = {
  M: [[["wc", "WC"], ["gp", "GP"], ["wc45", "WC Q"], ["wrl", "WRL"]],
      [["cocwin", "COC W"], ["cocsum", "COC S"], ["cocall", "COC"], ["cocq", "COC Q"], ["coc", "CRL"]],
      [["fc", "FC"], ["fcq", "FC Q"]], [["ac", "AC"]], [["cards", "YC"]], [["tournament", "SJ Ranking"]]],
  W: [[["wc", "WC"], ["gp", "GP"], ["wc45", "WC Q 45"], ["wc35", "WC Q 35"], ["wrl", "WRL"]],
      [["cocwin", "ICOC W"], ["cocsum", "ICOC S"], ["cocall", "ICOC"], ["icocq", "ICOC Q"], ["icoc", "ICRL"]],
      [["fc", "FC"]], [["ac", "AC"]], [["cards", "YC"]], [["tournament", "SJ Ranking"]]],
};
// season standings by periods: cup and periods (/api/ranking?list=cupseason)
const CUP_SEASONS = { wc: ["WC", "win"], gp: ["GP", "sum"], cocall: ["COC", "all"], cocwin: ["COC", "win"], cocsum: ["COC", "sum"] };
const RANKING_TITLES = {
  wrl: "World Ranking List: World Cup and Grand Prix points of the last 7 periods",
  wc45: "World Cup quota: allocation list, top 45 of the WRL, at most 5 per nation",
  wc35: "World Cup allocation list for joint events (men and women): top 35 of the WRL, at most 5 per nation",
  coc: "Continental Ranking List: COC points of the last 7 periods, COC quota of the next period",
  icoc: "Inter-Continental Ranking List: ICOC points of the last 7 periods",
  cocq: "One COC period: the best of the first 3 nations get a World Cup place in the next period",
  icocq: "One ICOC period: the best of the first 3 nations get a World Cup place in the next period",
  fc: "FIS Cup standings of a season",
  fcq: "One FIS Cup period: the best of the first 3 nations, +1 for the COC quota of the nation",
  ac: "Alpen Cup standings of a season",
  wc: "World Cup of a season: periods III–VII, every season from 0",
  gp: "Grand Prix of a season: periods I–II, every season from 0",
  cocall: "Continental Cup of a season: all 7 periods, every season from 0",
  cocwin: "Continental Cup winter of a season: periods III–VII, every season from 0",
  cocsum: "Continental Cup summer of a season: periods I–II, every season from 0",
  cards: "Yellow and red cards of the season (FIS sanctions list): suspensions, quota cuts, cards per nation and rule",
  tournament: "SJ Ranking: SJELO (Ski Jump Elo) and SJWP (Ski Jump World Points). Overall rating of all cups from the pairwise comparisons of every round (Bradley-Terry, chess Elo scale)",
};
// the same list for the other gender
const RANKING_SWAP = { coc: "icoc", icoc: "coc", cocq: "icocq", icocq: "cocq", wc35: "wc45", fcq: "fc" };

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
    case "tournament": return tournamentQuery();
    case "wc": case "gp": case "cocall": case "cocwin": case "cocsum": {
      const [cup, part] = CUP_SEASONS[key];
      return `list=cupseason&cup=${gender === "W" && cup === "COC" ? "ICOC" : cup}&part=${part}${when}`;
    }
    default: return "list=crl";
  }
}

function renderRankingTabs() {
  const groups = RANKING_TABS[state.rankingGender];
  const tabs = groups.flat();
  if (!tabs.some(([key]) => key === state.rankingList)) state.rankingList = RANKING_SWAP[state.rankingList] || tabs[0][0];
  const nav = $("#tabs");
  nav.replaceChildren();
  const group = document.createElement("div");
  group.className = "tab-group";
  for (const [g, name] of [["M", "Men"], ["W", "Women"]]) {
    const button = document.createElement("button");
    button.textContent = name;
    if (g === state.rankingGender) button.classList.add("active");
    button.addEventListener("click", () => {
      state.rankingGender = g;
      renderRankingTabs();
      renderWorkspace();
    });
    group.append(button);
  }
  nav.append(group);
  // the lists in groups (rounded like Men · Women): WC ┃ COC ┃ FC ┃ AC ┃ JWSC
  for (const lists of groups) {
    const box = document.createElement("div");
    box.className = "tab-group";
    for (const [key, name] of lists) {
      const button = document.createElement("button");
      button.textContent = name;
      button.title = RANKING_TITLES[key];
      if (key === state.rankingList) button.classList.add("active");
      button.addEventListener("click", () => { state.rankingList = key; renderRankingTabs(); renderWorkspace(); });
      box.append(button);
    }
    nav.append(box);
  }
  const bar = $("#subtabs");
  bar.replaceChildren();
  bar.hidden = true;
}

async function renderRankingsPage(workspace) {
  const gender = state.rankingGender;
  const key = state.rankingList;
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
  else if (data.kind === "cards") {
    if (!state.regulations) await loadRegulations();   // the full article in the tooltips
    if (state.page === "rankings" && state.rankingList === key) renderCards(workspace, data);
  }
  else if (data.kind === "tournament") renderTournament(workspace, data);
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
const progressText = (p) => (p && p.of && p.done < p.of ? `after ${p.done} of ${p.of} competitions` : "");
// The state of a period above its table: running brown and bold, complete black; no competitions: a note.
const stateLine = (label, p) => (!p || !p.of ? "" : p.done < p.of
  ? `<p class="rk-state running">period ${label}: after ${p.done} of ${p.of} competitions</p>`
  : `<p class="rk-state">period ${label}: complete</p>`);
const noEvents = (label, what = "no quota places from this period") =>
  `<p class="rk-empty">No competitions in period ${label}: ${what}.</p>`;
// list | tables | Rules/Info (narrow window: Rules/Info under the tables)
const rankingLayout = (table, side, info) => `<div class="crl-layout">${table}<div class="crl-right">` +
  `${side ? `<div class="crl-side">${side}</div>` : ""}${info}</div></div>`;
const favClass = (nsa, more = "") => [state.favNsas.has(nsa) ? "favourite" : "", more].filter(Boolean).join(" ");

function rankingSort() {
  const key = `${state.rankingGender}.${state.rankingList}`;
  return { get: () => state.rankingSort[key] ?? "total", set: (value) => { state.rankingSort[key] = value; } };
}

function eventHead(e, sortBy) {
  // red cards (FIS sanctions list): the jumpers suspended here, the nations with a quota cut here
  const suspended = e.suspended || [];
  const cuts = Object.entries(e.quota_cuts || {});
  const cardLines = suspended.map((c) => `${c.name} (${c.nsa}): suspended, red card ${shortDate(c.race_date)} ${c.category} ${c.place}` +
    ` – ${c.violation || ""}`).concat(cuts.map(([nsa, n]) => `${nsa}: quota −${n} (red card)`));
  const surname = (name) => { const last = String(name).split(" ")[0]; return last.length > 8 ? `${last.slice(0, 7)}.` : last; };
  return `<th class="pts sortable event${e.future ? " future" : ""}${sortBy === `e:${e.key}` ? " down" : ""}" data-sort="e:${e.key}" ` +
    `title="${escapeHtml(e.place)} · ${e.date}${e.future ? " (still to come)" : ""} · click: sort${cardLines.length ? `\n${escapeHtml(cardLines.join("\n"))}` : ""}">` +
    `${escapeHtml(headPlace(e.place))}<small>${shortDate(e.date)}</small>` +
    (e.pdf || e.round_id ? `<a class="rk-pdf" href="${escapeHtml(e.pdf || `/pdf/${e.round_id}/rl`)}" target="_blank" rel="noopener" ` +
      `title="FIS result list ${escapeHtml(shortPlace(e.place))} ${shortDate(e.date)}">PDF</a>` : "") +
    suspended.map((c) => `<span class="rk-card"><i class="card red-card"></i>${escapeHtml(surname(c.name))}</span>`).join("") +
    cuts.map(([nsa, n]) => `<span class="rk-cut">${nsa} −${n}</span>`).join("") + "</th>";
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
const CARD_BAND_TITLE = { yellow: "yellow window", red: "red window", "yellow-red": "yellow card in a red window",
  dark: "red card in a red window" };
function eventCell(r, e, sortBy, data) {
  const state = e.cards && e.cards[String(r.fis_code)];
  const suspended = (e.suspended || []).some((c) => String(c.fis_code) === String(r.fis_code));
  const cls = ["pts", "event", sortBy === `e:${e.key}` ? "sorted" : "", state && state.band ? `cb-${state.band}` : "",
    suspended ? "cb-suspended" : ""].filter(Boolean).join(" ");
  const card = state && state.card ? (state.card === "Yellow" ? '<i class="card yellow-card"></i>'
    : state.card === "Red2" ? '<i class="card red-card"></i><i class="card red-card"></i>' : '<i class="card red-card"></i>') : "";
  const title = [card ? `${state.card === "Yellow" ? "Yellow" : state.card === "Red2" ? "Second red" : "Red"} card here` : "",
    state && state.band ? CARD_BAND_TITLE[state.band] : "", suspended ? "suspended" : ""].filter(Boolean).join(" · ");
  const list = (data && data.card_list && data.card_list[String(r.fis_code)]) || [];
  // as the YC timeline: the cards of the jumper up to this day, in order (the first one: «became the red card of …»)
  const lines = state && list.length ? cardChainLines(list.filter((c) => c.race_date <= e.date)) : [];
  const tip = [title, ...lines].filter(Boolean).join("\n");
  return `<td class="${cls}"${tip ? ` title="${escapeHtml(tip)}"` : ""}>${card || r.events[e.key] || ""}</td>`;
}

function rankingInfo(rules, info) {
  const closed = JSON.parse(localStorage.getItem("sie.rankingInfoClosed") || "[]");
  const block = (key, title, items) => `<details data-info="${key}"${closed.includes(key) ? "" : " open"}><summary>${title}</summary>` +
    `<ul>${items.map((item) => `<li>${item}</li>`).join("")}</ul></details>`;
  return `<div class="rk-info">${rules.length ? block("rules", "Rules", rules) : ""}${block("info", "Info", info)}</div>`;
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

const sideTable = (list, value, cls = (a) => (a.place ? "wc-place" : "later")) =>
  `<table class="ranking-table crl-wc"><thead><tr><th class="num">#</th><th>Name</th><th>NSA</th><th class="num">Pts</th></tr></thead><tbody>` +
  list.map((a, i) => `<tr class="${favClass(a.nsa, cls(a))}"><td class="num">${i + 1}.</td>${nameCell(a)}` +
    `<td>${rankingFlag(a.nsa)}${a.nsa}</td><td class="num">${value(a)}</td></tr>`).join("") + "</tbody></table>";

// The World Cup quota for the next period (WC, GP, WC Quota, WRL): per nation
// the places of the allocation list, +1 from the COC period, +1 from the JWSC;
// below the COC period (the best of the first 6 nations) and the JWSC.
function wcQuotaSide(q, gender, season) {
  if (!q || !q.quota) return "";
  const label = `${seasonFull(q.season ?? season)} ${q.label}`;
  const coc = q.coc || {};
  const cup = coc.cup || (gender === "W" ? "ICOC" : "COC");
  const anyCoc = q.quota.some((x) => x.coc);
  const anyJwsc = q.quota.some((x) => x.jwsc);
  const table = `<div><h4>WC quota period ${periodAfter(q.season ?? season, q.period)}</h4>${stateLine(label, q.progress)}` +
    `<table class="ranking-table crl-quota"><thead><tr><th>NSA</th>` +
    `<th class="num" title="Places in the allocation list (top ${q.rules.top}, at most ${q.rules.per_nation} per nation)">WC Q</th>` +
    (anyCoc ? `<th class="num" title="+1: the best of the first 3 nations of the ${cup} period">${cup}</th>` : "") +
    (anyJwsc ? '<th class="num" title="+1: the best of the first 3 nations of the individual JWSC">JWSC</th>' : "") +
    `<th class="num" title="World Cup quota of the next period, at most ${q.rules.max}">Quota</th></tr></thead><tbody>` +
    q.quota.map((x) => `<tr class="${favClass(x.nsa)}"><td>${rankingFlag(x.nsa)}${x.nsa}</td><td class="num">${x.wrl}</td>` +
      (anyCoc ? `<td class="num">${x.coc ? `+${x.coc}` : ""}</td>` : "") + (anyJwsc ? `<td class="num">${x.jwsc ? `+${x.jwsc}` : ""}</td>` : "") +
      `<td class="num"><b>${x.total}</b></td></tr>`).join("") + "</tbody></table></div>";
  const cocLabel = `${seasonFull(q.season ?? season)} ${coc.label || ""}`;
  const cocBlock = `<div><h4>${cup} · period ${q.season ?? season}/${String((q.season ?? season) + 1).slice(2)} ${coc.label || ""}</h4>` + (coc.progress && !coc.progress.of ? noEvents(cocLabel)
    : `${stateLine(cocLabel, coc.progress)}<p class="crl-note">the best of the first 6 nations; green: the first 3, +1 for the World Cup quota of the nation</p>` +
      ((coc.shown || []).length ? sideTable(coc.shown, (a) => a.points) : '<p class="crl-note">no points yet</p>')) + "</div>";
  const j = q.jwsc || {};
  const jwscBlock = `<div><h4>JWSC</h4><p class="crl-note">${j.date ? `individual ${longDate(j.date)} ${escapeHtml(j.place || "")}: the best of the first 3 nations, +1 for the nation`
    : "no individual JWSC competition in the database"}</p>${(j.places || []).length ? sideTable(j.places, (a) => `${a.rank}.`) : ""}</div>`;
  return table + quotaCutBlock(q.quota_cuts) + cocBlock + jwscBlock;
}

// Quota cuts of the nations from red cards (FIS sanctions list): a World Cup yellow card in it
function quotaCutBlock(cuts) {
  if (!cuts || !cuts.length) return "";
  return `<div><h4>Quota cuts (red cards)</h4><table class="ranking-table crl-quota cuts"><tbody>` +
    cuts.map((c) => `<tr class="${favClass(c.nsa)}" title="${escapeHtml(`${c.name}, red card ${longDate(c.race_date)} ${c.category} ${c.place}: ${c.violation || ""}`)}">` +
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
      : "valid in the period, from the lists after the period before: places in the CRL top 50 (at most 6 per nation) + 1 for the first 3 nations of the FIS Cup period; at least 4, at most 7 per nation (COC rules art. 2.3)",
    FC: "the first 3 nations of the FIS Cup period: +1 for the COC quota of the next period" }[q.kind];
  const projected = q.projected || [];
  const projectionNote = "projection: the list after the period before with the points there are " +
    "(what drops out of the 7 periods drops, nothing new comes; JWSC places after the next JWSC: 0)";
  const cls = (i) => `num${i === q.current ? " current" : ""}${projected[i] ? " projected" : ""}`;
  const unknown = q.unknown || [];
  const unknownNote = "beyond the preview: the list of the period before lies more than one year ahead";
  const cell = (v, i) => (unknown[i] ? `<td class="${cls(i)}" title="${unknownNote}">–</td>`
    : `<td class="${cls(i)}"${projected[i] ? ` title="${projectionNote}"` : ""}>${v ?? ""}</td>`);
  const head = q.periods.map((p, i) => `<th class="${cls(i)}" title="Period ${seasonFull(p.season)} ${p.label}` +
    `${projected[i] ? ` · ${projectionNote}` : ""}">${p.label}</th>`).join("");
  return `<div><h4>${title}</h4>${stateHtml}<p class="crl-note">${note}${projected.some(Boolean)
    ? `; grey: ${projectionNote}` : ""}</p><table class="ranking-table crl-quota per-period"><thead><tr><th>NSA</th>${head}</tr></thead><tbody>` +
    q.rows.filter((r) => r.values.some((v, i) => v && !unknown[i])).map((r) => `<tr class="${favClass(r.nsa)}"><td>${rankingFlag(r.nsa)}${r.nsa}</td>${r.values.map(cell).join("")}</tr>`).join("") +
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
    const cls = favClass(r.nsa, [out ? "prev" : "", alloc && r.alloc ? "qualified" : "", index === lineAt ? "q-last" : ""].filter(Boolean).join(" "));
    const first = alloc
      ? `<td class="num">${r.alloc ? `${r.alloc}.` : r.next ? `${r.next}.` : r.over ? `<span class="over">${data.rules.per_nation + 1}+</span>` : ""}</td><td class="num wrl-rank">${r.rank}.</td>`
      : `<td class="num">${r.rank}.</td>`;
    return `<tr class="${cls}">${first}${nameCell(r)}${nsaCell(r)}` +
      data.columns.map((c, i) => (isOpen(c) ? c.list.map((e) => eventCell(r, e, sortBy, data)).join("") : "") +
        `<td class="pts${sortBy === i ? " sorted" : ""}${isOpen(c) ? " opened" : ""}${blockEnd(i)}">${r.points[i] || ""}</td>`).join("") +
      `<td class="num total${byTotal ? " sorted" : ""}">${r.total}</td></tr>`;
  }).join("");
  const names = { wrl: "World Ranking List", wc45: "World Cup Quota · allocation list top 45", wc35: "World Cup Quota · allocation list top 35",
    coc: "Continental Ranking List", icoc: "Inter-Continental Ranking List" };
  const cupNames = { WC: "World Cup", GP: "Grand Prix", COC: "Continental Cup", ICOC: "Inter-Continental Cup" };
  const partNames = { all: "", win: " winter", sum: " summer" };
  if (cupSeason) names[key] = `${cupNames[data.cup] || data.cup}${["WC", "GP"].includes(data.cup) ? "" : partNames[data.part]} ${data.part === "sum" ? data.season : seasonShort(data.season)}`;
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
    side = quotaPerPeriod(data.quotas, data.gender, run ? stateLine(`${seasonFull(run.season)} ${run.label}`, run) : "");
    info.push("Right: the quota per nation valid in each period (from the list after the period before)");
  } else if (data.kind === "wrl") {
    rules = ["WRL: World Cup points (100 … 1) of the last 5 winter periods and Grand Prix points of the 2 summer periods (World Cup rules art. 4.2.1)",
      "After each period its results replace those of the same period a season before"];
    info = ["Periods as the FIS lists give them (WCSL/WCAL); periods not yet listed: the dates of the rules 2026/27"];
    if (alloc) {
      rules.push(`Allocation list (art. 4.2.2): one place per athlete from the top of the WRL, at most ${data.rules.per_nation} per nation; ` +
        `a nation with ${data.rules.per_nation} is skipped and the next athlete moves up until ${data.rules.top} are reached; equal points on the last place: all of them`,
        data.top === 35 ? "Women: top 35 for joint events of men and women, top 45 for women's events (art. 4.1)" : "Plus the top 3 of the COC period and of the individual JWSC, one per nation (art. 4.1)",
        `At most ${data.gender === "W" ? 6 : 7} per nation with the additional quota (art. 4.1)`);
      info.unshift(`Rk: place in the allocation list (green), WRL: rank in the World Ranking List; grey «${data.rules.per_nation + 1}+»: beyond the ${data.rules.per_nation} of his nation; thick line after the last place, below it the places counted on (without green)`);
    }
    side = wcQuotaSide(data, data.gender, data.season);
  } else {
    const cup = data.cup === "COC" ? "COC" : "I-COC";
    rules = [`CRL: ${cup} points (100 … 1) of the last 7 periods (5 winter, 2 summer); after each period its results replace those of the same period a season before (${cup} rules art. 2.4)`,
      `The top ${data.rules.top} of the CRL are taken for the quota of the next period; it is valid for the whole period (art. 2.3, 2.4)`];
    if (quota) {
      rules.push(`Quota: the top ${data.rules.top} with at most ${data.rules.per_nation} per nation, +1 for the nations of the top ${data.rules.fc_top} of the FIS Cup period; ` +
        `at least ${data.rules.basic}, at most ${data.rules.max} per nation (art. 2.3)`);
    } else {
      rules.push(`The quota itself is fixed: ${data.rules.fixed} per nation (I-COC rules art. 2.2)`);
    }
    rules.push("Periods 2026/27 (art. 2.5): I 20.07.–13.09., II 14.09.–25.10., III 26.10.–20.12., IV 21.12.–10.01., V 11.01.–31.01., VI 01.02.–21.02., VII 22.02.–21.03.");
    info = [`Thick line after rank ${data.rules.top}`];
    if (quota) {
      info.push(`Grey: does not count (beyond rank ${data.rules.top}, or beyond the ${data.rules.per_nation} of his nation in the top ${data.rules.top}: nobody moves up, as the FIS quota lists)`,
        "FIS Cup: one per nation (as the FIS does it; the rules say only «top three»)");
    }
    info.push("Older seasons: the periods with the dates of the rules 2026/27 (their own dates are not known)");
    if (quota) {
      const fcHeld = data.fc_progress && data.fc_progress.of;   // no FIS Cup competitions in the period: no +1
      side = `<div><h4>COC quota period ${periodAfter(data.season, data.period)}</h4>${stateLine(periodLabel, data.progress)}<table class="ranking-table crl-quota"><thead><tr><th>NSA</th>` +
        `<th class="num" title="Athletes in the top ${data.rules.top} of the CRL, at most ${data.rules.per_nation}">CRL</th>` +
        (fcHeld ? `<th class="num" title="+1 for the nations of the best ${data.rules.fc_top} of the FIS Cup period (one per nation)">FC</th>` : "") +
        `<th class="num" title="Starting quota of the next period: at least ${data.rules.basic}, at most ${data.rules.max}">Quota</th></tr></thead><tbody>` +
        data.quota.filter((x) => x.total > data.rules.basic || x.fc).map((x) => `<tr class="${favClass(x.nsa)}"><td>${rankingFlag(x.nsa)}${x.nsa}</td>` +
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
      data.progress.of ? "" : "no competitions in this season")
    : rankingHead(`${names[key]} · ${data.gender === "W" ? "Women" : "Men"}`, [...data.available].reverse(),
    `${data.season}|${data.period}`, (a) => `after ${a.label}`, `${longDate(last.from)} – ${longDate(last.to)}`,
    !blocks && progressText(data.progress) ? `period ${last.label}: ${progressText(data.progress)}` : "",
    last.events ? "" : "no competitions in this period")) +
    rankingLayout(`<table class="ranking-table results-table crl-table"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`,
      side, rankingInfo(rules, info));
  workspace.append(section);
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
  const body = rows.map((r) => `<tr class="${favClass(r.nsa, r.place ? "qualified" : "")}">` +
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
  wireRankingSection(section);
}

// ---------- season standings (FC, AC) ----------

function renderSeasonList(workspace, data) {
  const sort = rankingSort();
  const sortBy = String(sort.get()).startsWith("e:") || sort.get() === "total" ? sort.get() : "total";
  const rows = sortRows(data.rows, sortBy);
  const head = '<th class="num">Rk</th><th>Name</th><th>NSA</th>' + data.events.map((e) => eventHead(e, sortBy)).join("") +
    `<th class="num sortable${sortBy === "total" ? " down" : ""}" data-sort="total" title="Sum of the season · click: sort">Sum</th>`;
  const body = rows.map((r) => `<tr class="${favClass(r.nsa)}"><td class="num">${r.rank}.</td>${nameCell(r)}${nsaCell(r)}` +
    data.events.map((e) => eventCell(r, e, sortBy, data)).join("") +
    `<td class="num total${sortBy === "total" ? " sorted" : ""}">${r.total}</td></tr>`).join("");
  const section = document.createElement("section");
  section.className = "ranking crl-page";
  section.innerHTML = rankingHead(`${data.cup === "FC" ? "FIS Cup" : "Alpen Cup"} · ${data.gender === "W" ? "Women" : "Men"}`,
    data.available, data.season, (a) => a.label, "", progressText(data.progress)) +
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
    let view = "list";
    try { view = JSON.parse(localStorage.getItem("sie.cards") || "{}").view || "list"; } catch { view = "list"; }
    state.cardsUi = { view, sort: { key: "date", up: false }, filter: { card: "", what: "", cup: "", nsa: "", status: "", q: "" } };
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
    const kind = second ? "dark" : yellow && window.length ? "yellow-red" : yellow ? "yellow" : window.length ? "red" : "";
    const lastSeg = segments[segments.length - 1];
    if (lastSeg && lastSeg.kind === kind && lastSeg.b === a) lastSeg.b = b;   // one piece: no hairline between equal parts
    else if (kind) segments.push({ kind, a, b });
  }
  const suspended = reds.filter((r) => r.start_from).map((r) =>
    `<span class="ct-suspended" style="left:${x(r.race_date)}%;width:${Math.max(x(r.start_from) - x(r.race_date), 0.4)}%"></span>`);
  const marks = list.map((c) => `<span class="ct-mark" style="left:${x(c.race_date)}%">${c.card === "Red"
    ? ((c.red_number || 1) >= 2 ? '<i class="card red-card"></i><i class="card red-card"></i>' : '<i class="card red-card"></i>')
    : '<i class="card yellow-card"></i>'}</span>`);
  return segments.map((g) => `<span class="ct-seg ${g.kind}" style="left:${x(g.a)}%;width:${x(g.b) - x(g.a)}%"></span>`).join("") +
    suspended.join("") + `<span class="ct-today" style="left:${x(today)}%"></span>` + marks.join("");
}

const supersededDay = (c) => {
  const found = /of (\d{2})\.(\d{2})\.(\d{4})/.exec(c.superseded_by || "");
  return found ? `${found[3]}-${found[2]}-${found[1]}` : null;
};
function cardStatus(c, today) {
  if (c.card === "Red") return c.start_from && c.start_from > today ? "suspended" : "served";
  if (supersededDay(c)) return "→ red";
  return c.valid_until >= today ? "open" : "expired";
}
// The cards of a jumper in order: «1. YC 19.09.2026 COC Stams – … – Yellow window ends 18.09.2027»,
// «2. RC 09.12.2026 COC Lahti – … – Red window ends 08.12.2027», then the counted competitions of the
// suspension of the card hovered (newest first) and its rule.
// one line per card of a jumper, oldest first (YC timeline and the list cells)
const cardChainLines = (cards) => cards.map((c, i) => `${i + 1}. ${c.card === "Red" ? "RC" : "YC"} ${cardDayLong(c.race_date)} ${c.category} ${c.place} – ` +
  `${c.violation || ""}${c.remark ? ` (${c.remark})` : ""}${c.card === "Red" ? ` – Red window ends ${cardDayLong(c.valid_until)}`
    : supersededDay(c) ? ` – became the red card of ${cardDayLong(supersededDay(c))}` : ` – Yellow window ends ${cardDayLong(c.valid_until)}`}`);
function cardChainTip(card, byJumper) {
  const parts = [`${card.name} (${card.nsa}):\n${cardChainLines(byJumper.get(card.fis_code) || [card]).join("\n")}`];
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
  const icon = (c) => `<i class="card ${c.card === "Red" ? "red-card" : "yellow-card"}"></i>`;
  const red = all.filter((c) => c.card === "Red").length;
  const section = document.createElement("section");
  section.className = "ranking crl-page cards-page";
  const sub = `<nav class="tm-sub">${[["list", "List"], ["now", "Suspended / open YC"], ["rules", "Rules"], ["timeline", "Timeline"]]
    .map(([v, text]) => `<button data-view="${v}" class="${ui.view === v ? "on" : ""}">${text}</button>`).join("")}</nav>`;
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
    `${options("status", ["open", "suspended", "served", "→ red", "expired"], "State")}` +
    `<label>Search <input type="search" data-filter="q" value="${escapeHtml(ui.filter.q)}" placeholder="name, place, reason"></label></div>`;
  const matches = (c) => {
    const f = ui.filter;
    const q = f.q.trim().toLowerCase();
    return (!f.card || c.card === f.card) && (!f.what || c.sanction === f.what) && (!f.cup || c.category === f.cup) &&
      (!f.nsa || c.nsa === f.nsa) && (!f.status || c.status === f.status) &&
      (!q || `${c.name} ${c.place} ${c.violation} ${c.remark || ""}`.toLowerCase().includes(q));
  };
  const finish = (html) => {
    section.innerHTML = sub + head + html;
    workspace.append(section);
    section.querySelectorAll(".tm-sub button").forEach((b) => b.addEventListener("click", () => {
      ui.view = b.dataset.view;
      localStorage.setItem("sie.cards", JSON.stringify({ view: ui.view }));
      renderWorkspace();
    }));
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
      if (c.card === "Red") return `${c.suspension_count || ""} comp.${c.suspension_level ? ` ${c.suspension_level}` : ""} · start from ${cardDayShort(c.start_from)}` +
        `${c.status === "suspended" ? " · <b>suspended</b>" : " · served"}${c.quota_cut ? ` · ${c.nsa} −${c.quota_cut} quota` : ""}` +
        ` · red window until ${cardDayShort(c.valid_until)}${c.valid_until.slice(2, 4)}`;
      if (c.status === "→ red") return `→ red card ${cardDayShort(supersededDay(c))}`;
      return `${c.status} until ${cardDayShort(c.valid_until)}${c.valid_until.slice(2, 4)}`;
    };
    const row = (c) => `<tr class="${favClass(c.nsa)}" title="${escapeHtml(cardChainTip(c, byJumper))}"><td>${cardDayShort(c.race_date)}</td>` +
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
      `<tr class="${favClass(c.nsa)}" title="${escapeHtml(cardChainTip(c, byJumper))}">${nameCell(c).replace("<td", `<td data-v="${escapeHtml(c.name)}"`)}` +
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
      perNation.map((n) => `<tr class="${favClass(n.nsa)}"><td data-v="${n.nsa}" title="${nationTip(n, "all")}">${rankingFlag(n.nsa)}${n.nsa}</td>` +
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
      return `<div class="ct-row ${favClass(c.nsa)}" title="${escapeHtml(cardChainTip(c, byJumper))}">` +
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

// ---------- From and To as World Cup periods (list=elo_periods), newest first ----------
// From: the first day of the period (begin), To: its last jump (day, the list); the period
// running is the newest
async function eloPeriods(gender) {
  state.eloPeriods = state.eloPeriods || {};
  if (!state.eloPeriods[gender]) state.eloPeriods[gender] = getJson(`/api/ranking?gender=${gender}&list=elo_periods`);
  return state.eloPeriods[gender];
}
// the period of a day: the newest one beginning on or before it
const periodOf = (periods, day) => periods.find((p) => p.begin <= day) || periods[periods.length - 1];
async function fillPeriodSelects(box, gender, from, to, onChange) {
  const fromSel = box.querySelector('[data-period="from"]');
  const toSel = box.querySelector('[data-period="to"]');
  if (!fromSel || !toSel) return;
  let info;
  try { info = await eloPeriods(gender); } catch { return; }
  const periods = info.periods;
  if (!periods.length || !fromSel.isConnected) return;
  const fromP = periodOf(periods, from || info.default_from);
  const toP = to ? periods.find((p) => p.day <= to) || periods[0] : periods[0];
  const option = (p, value, chosen, mark) => `<option value="${value}"${chosen ? " selected" : ""}>${p.label}` +
    `${p.complete ? "" : " (running)"}${mark ? " (default)" : ""}</option>`;
  const defaultFrom = periodOf(periods, info.default_from);
  fromSel.innerHTML = periods.map((p) => option(p, p.begin, p === fromP, p === defaultFrom)).join("");
  toSel.innerHTML = periods.map((p, k) => option(p, k ? p.day : "", p === toP, k === 0)).join("");
  const changed = (key) => {
    let f = fromSel.value;
    let t = toSel.value;
    // From after To: To becomes the period of From
    const tDay = t || periods[0].day;
    if (f > tDay) {
      const p = periods.find((x) => x.begin === f);
      t = p === periods[0] ? "" : p.day;
    }
    onChange(f === info.default_from ? "" : f, t, key);
  };
  fromSel.addEventListener("change", () => changed("from"));
  toSel.addEventListener("change", () => changed("to"));
}
const periodControls = () => '<label class="tm-ctl" title="The World Cup period the window begins with">From ' +
  '<select data-period="from"><option>…</option></select></label>' +
  '<label class="tm-ctl" title="The list at the last jump of this period (the newest: the last update)">To ' +
  '<select data-period="to"><option>…</option></select></label>';

// ---------- Tournament: overall rating from the pairwise comparisons (sie/tournament.py) ----------

// the default since 2026-12-14 (backtest rating-test/training.py): weeks with jumping, half-life 4, only
// competition and qualification, no cap;
// ageing, half-life and window start with it on every visit, only view, best and ▲▼ are kept
const TOURNAMENT_DEFAULT = { mode: "weeks", half_life: 4, from: "", top: 30, compare: 7, until: "", view: "list", types: "WQ" };
const HALF_LIFE_DEFAULT = { days: 30, weeks: 4 };
const tournamentSettings = () => {
  if (!state.tournament) {
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem("sie.tournament") || "{}"); } catch { saved = {}; }
    const keep = Object.fromEntries(["view", "top", "compare"].filter((k) => k in saved).map((k) => [k, saved[k]]));
    state.tournament = { ...TOURNAMENT_DEFAULT, ...keep };
    state.h2h = {};
  }
  return state.tournament;
};
const saveTournament = () => {
  const { view, top, compare } = tournamentSettings();
  localStorage.setItem("sie.tournament", JSON.stringify({ view, top, compare }));
};
const tournamentParams = () => {
  const t = tournamentSettings();
  return `mode=${t.mode}&half_life=${t.half_life}${t.from ? `&from=${t.from}` : ""}${t.until ? `&until=${t.until}` : ""}` +
    `&types=${t.types}`;
};
// T/P/Q/C: the round types compared (List, Matrix, Levels, Over time, Head-to-head; default Q + C, not kept)
const ELO_TYPES = [["T", "Training"], ["P", "Trial"], ["Q", "Qualification"], ["W", "Competition"]];
const eloTypeNames = (types) => ELO_TYPES.filter(([k]) => types.includes(k)).map(([, name]) => name.toLowerCase());
function eloTypeButtons() {
  const t = tournamentSettings();
  return '<span class="tm-seg tm-types" title="Rounds compared (default: Q and C)">' + ELO_TYPES.map(([k, name]) =>
    `<button data-tmtype="${k}" class="${t.types.includes(k) ? "on" : ""}" title="${name}` +
    `${TOURNAMENT_DEFAULT.types.includes(k) ? " (default on)" : " (default off)"}">${TYPE_LETTER[k]}</button>`).join("") + "</span>";
}
// a click switches the type on or off (one stays on); then onChange (draw again)
function wireEloTypes(root, onChange) {
  root.querySelectorAll("button[data-tmtype]").forEach((b) => b.addEventListener("click", () => {
    const t = tournamentSettings();
    const k = b.dataset.tmtype;
    const next = t.types.includes(k) ? t.types.replace(k, "") : t.types + k;
    if (!next) return;
    t.types = ELO_TYPES.map(([x]) => x).filter((x) => next.includes(x)).join("");
    onChange();
  }));
}
function tournamentQuery() {
  const t = tournamentSettings();
  return `list=tournament&${tournamentParams()}&top=${t.top}&compare=${t.compare}`;
}
const TOURNAMENT_CHOICES = {
  mode: [["days", "calendar days"], ["weeks", "weeks with jumping"]],
  half_life_days: [[15, "15 days"], [21, "21 days"], [30, "30 days"], [60, "60 days"], [90, "90 days"], [180, "180 days"],
    [365, "1 year"], [0, "none"]],
  half_life_weeks: [[2, "2 weeks"], [3, "3 weeks"], [4, "4 weeks"], [6, "6 weeks"], [8, "8 weeks"], [0, "none"]],
  days: [[180, "180 days"], [365, "1 year"], [730, "2 years"]],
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

function renderTournament(workspace, data) {
  const t = tournamentSettings();
  const gender = data.gender === "W" ? "Women" : "Men";
  const select = (key, label, choices = key, title = "") => `<label class="tm-ctl"${title ? ` title="${title}"` : ""}>${label} <select data-tm="${key}">` +
    TOURNAMENT_CHOICES[choices].map(([v, text]) => `<option value="${v}"${String(t[key]) === String(v) ? " selected" : ""}>${text}` +
      `${v === TOURNAMENT_DEFAULT[key] || (key === "half_life" && v === HALF_LIFE_DEFAULT[t.mode]) ? " (default)" : ""}</option>`).join("") +
    "</select></label>";
  const head = `<div class="rk-head"><h3>SJELO · ${gender}</h3><div class="tm-ctls">` +
    periodControls() + (t.view === "golf" ? "" : eloTypeButtons()) +
    select("mode", "Ageing", "mode", "How the age of a round is counted: calendar days, or only weeks with jumping (no ageing in the spring break)") +
    select("half_life", "Half-life", `half_life_${t.mode}`) + select("compare", "▲▼ against") + "</div>" +
    (data.rows.length ? `<span class="rk-note">${data.start ? longDate(data.start) : ""} – ${longDate(data.until)} · ${data.rounds} rounds · ` +
      `${data.jumpers} jumpers · σ ${data.sigma} pts per jump</span>` : "") + "</div>";
  const section = document.createElement("section");
  section.className = "ranking crl-page tournament";
  const sub = `<nav class="tm-sub">${[["list", "List"], ["matrix", "Matrix"], ["history", "Over time"], ["levels", "Levels"], ["golf", "SJWP"], ["info", "Calculation"]].map(([v, text]) =>
    `<button data-view="${v}" class="${t.view === v ? "on" : ""}">${text}</button>`).join("")}</nav>`;
  const wireSub = () => section.querySelectorAll(".tm-sub button").forEach((b) => b.addEventListener("click", () => {
    t.view = b.dataset.view;
    saveTournament();
    renderWorkspace();
  }));
  if (t.view === "info") {
    section.innerHTML = sub + ELO_INFO;
    workspace.append(section);
    wireSub();
    return;
  }
  if (t.view === "history") {
    section.innerHTML = sub + '<div class="tm-history"></div>';
    workspace.append(section);
    wireSub();
    renderEloHistory(section.querySelector(".tm-history"), data.gender);
    return;
  }
  if (!data.rows.length) {
    section.innerHTML = sub + head + '<p class="placeholder">No jumps in this window.</p>';
    workspace.append(section);
    wireSub();
    wireTournament(section, data);
    return;
  }
  const info = rankingInfo([], [
    `Every round of all cups of the types chosen (${eloTypeNames(t.types).join(", ")}; default: competition and qualification) ` +
      "compares each pair of jumpers in it; all types weigh the same",
    `The points difference gives a soft win: P = Φ(diff / (σ√2)), σ = ${data.sigma} points: one point ahead ≈ half a win, 20 points almost a full one`,
    `Each round weighs 0.5 ^ (age / half-life) (age in ${data.mode === "weeks" ? "weeks with jumping" : "days"}); ` +
      `window From – To: ${data.window_from ? longDate(data.window_from) : ""} – ${longDate(data.until)} (${data.days} days); ` +
      "weeks with jumping: a week without jumping does not age (no change in the spring break); every jump counts the same",
    "Bradley-Terry on the soft wins: a strength per jumper, also for pairs that never met (through the jumpers in between)",
    "SJELO: on the chess scale (400 more = 10 : 1 per jump), median of the list 1500; ± standard error",
    `▲▼ and Δ SJELO: against the list of ${data.compare ? longDate(data.compare_until) : "–"} (same settings)`,
    "pts: expected points per jump against the first (linear model points = jumper + round)",
    `Matrix: per pair (observed soft wins + ${data.k} × model) / (comparisons + ${data.k}); never met: the model`,
    "Default chosen by a backtest (the lists since July 2023 against the competitions of the next 8 weeks, 1.3 million pairs): " +
      "weeks with jumping, half-life 4, better than 30 calendar days for men (77.3 % of the pairs right), the same for women (80 %), " +
      "steadier (summer: a third of the rank changes); training, trial and a cap of 20 jumps per period changed less than 0.1 %",
  ]);
  if (t.view === "golf") {
    section.innerHTML = sub + head + '<div class="golf-box"><p class="crl-note">Loading the golf list …</p></div>';
    workspace.append(section);
    wireTournament(section, data);
    wireSub();
    renderGolf(section.querySelector(".golf-box"), data.gender);
    return;
  }
  if (t.view === "levels") {
    section.innerHTML = sub + head +
      '<div class="tm-hist-pair"><div class="tm-hist-chart" data-chart="rank"></div><div class="tm-hist-chart" data-chart="box"></div></div>' +
      eloLevelsText(data);
    workspace.append(section);
    section.querySelectorAll("details[data-info]").forEach((details) => details.addEventListener("toggle", () => {
      const closed = new Set(JSON.parse(localStorage.getItem("sie.rankingInfoClosed") || "[]"));
      if (details.open) closed.delete(details.dataset.info); else closed.add(details.dataset.info);
      localStorage.setItem("sie.rankingInfoClosed", JSON.stringify([...closed]));
    }));
    wireTournament(section, data);
    wireSub();
    drawEloLevels(section, data);
    return;
  }
  if (t.view === "matrix") {
    const side = '<div class="tm-h2h"></div>' + tournamentVotes(data);
    const main = `<div><h4>Tournament of the best ${data.matrix.fis.length} ${select("top", "Matrix: best")}</h4>` +
      '<p class="rk-note">Chance that the row beats the column in one jump · click a field: head-to-head</p><div class="tm-matrix"></div></div>';
    section.innerHTML = sub + head + rankingLayout(main, side, info);
    workspace.append(section);
    wireRankingSection(section);
    wireTournament(section, data);
    wireSub();
    drawTournamentMatrix(section.querySelector(".tm-matrix"), data);
    startHeadToHead(section, data);
    return;
  }
  const cups = (r) => Object.entries(r.cups).map(([c, n]) => `${c} ${n}`).join(" · ");
  const body = data.rows.map((r) => `<tr class="${favClass(r.nsa)}" data-fis="${r.fis_code}"><td class="num">${r.rank}.</td>` +
    `${moveCell(r)}${nameCell(r)}${nsaCell(r)}<td class="num tm-elo">${r.elo}</td><td class="num tm-se">±${r.se}</td>` +
    (data.compare ? `<td class="num tm-delta ${r.elo_change > 0 ? "up" : r.elo_change < 0 ? "down" : ""}">${signed(r.elo_change)}</td>` : "") +
    `<td class="num">${pct(r.p_first)}</td><td class="num">${signed(r.theta, 1)}</td>` +
    `<td class="num">${r.rounds}</td><td class="tm-cups">${cups(r)}</td><td class="num">${r.last ? shortDate(r.last) : ""}</td>` +
    `<td class="tm-pick"><button data-pick="a" title="Head-to-head: A">A</button><button data-pick="b" title="Head-to-head: B">B</button></td></tr>`).join("");
  const table = '<table class="ranking-table results-table crl-table tm-table"><thead><tr>' +
    '<th class="num">Rk</th><th title="Against the list of «▲▼ against» days before">▲▼</th><th>Name</th><th>NSA</th>' +
    '<th class="num" title="SJELO on the chess scale: 400 more = odds 10 : 1 per jump; median of the list 1500">SJELO</th>' +
    '<th class="num" title="Standard error">±</th>' +
    (data.compare ? `<th class="num" title="SJELO change against ${longDate(data.compare_until)}">Δ SJELO</th>` : "") +
    '<th class="num" title="Chance to be ahead of the first in one jump">vs 1st</th>' +
    '<th class="num" title="Expected points per jump against the first (linear model)">pts</th>' +
    '<th class="num" title="Rounds in the window">Rds</th><th>Cups (rounds)</th><th class="num">Last</th>' +
    '<th title="Choose two jumpers for the head-to-head">H2H</th></tr></thead>' + `<tbody>${body}</tbody></table>`;
  section.innerHTML = sub + head + rankingLayout(table, '<div class="tm-h2h"></div>', info);
  workspace.append(section);
  wireRankingSection(section);
  wireTournament(section, data);
  wireSub();
  startHeadToHead(section, data);
}

function startHeadToHead(section, data) {
  const rows = data.rows;
  const h = state.h2h[data.gender] || {};
  if (!h.a || !rows.some((r) => r.fis_code === h.a)) h.a = rows[0].fis_code;
  if (!h.b || !rows.some((r) => r.fis_code === h.b) || h.b === h.a) h.b = rows[1] ? rows[1].fis_code : rows[0].fis_code;
  state.h2h[data.gender] = h;
  renderHeadToHead(section, data);
}

function tournamentVotes(data) {
  const l = data.votes;
  const m = data.matrix;
  const name = (fis) => (data.rows.find((r) => r.fis_code === fis) || {}).name || fis;
  const copeland = l.copeland.map((c, k) => [c, k]).sort((a, b) => b[0] - a[0]).slice(0, 5)
    .map(([c, k]) => `${escapeHtml(m.names[k])} ${c}`).join(" · ");
  return `<div class="tm-votes"><h4>Voting rules <small>matrix best ${m.fis.length}</small></h4>` +
    `<p class="rk-note">${l.condorcet ? `Condorcet winner: <b>${escapeHtml(name(l.condorcet))}</b> (ahead of each other one head to head)`
      : "No Condorcet winner: nobody is ahead of every other one"} · ` +
    `cycles A&gt;B&gt;C&gt;A: ${l.cycles} of ${l.triads} triads<br>Copeland (duels won): ${copeland}</p></div>`;
}

async function renderHeadToHead(section, data) {
  const box = section.querySelector(".tm-h2h");
  if (!box) return;
  const h = state.h2h[data.gender];
  const options = (current) => data.rows.map((r) => `<option value="${r.fis_code}"${r.fis_code === current ? " selected" : ""}>` +
    `${r.rank}. ${escapeHtml(r.name)} (${escapeHtml(r.nsa || "")})</option>`).join("");
  box.innerHTML = `<h4>Head-to-head</h4><div class="tm-h2h-pick"><span class="tm-tag a">A</span><select data-h2h="a">${options(h.a)}</select>` +
    `<span class="tm-tag b">B</span><select data-h2h="b">${options(h.b)}</select></div><div class="tm-h2h-out">Loading …</div>`;
  box.querySelectorAll("select[data-h2h]").forEach((sel) => sel.addEventListener("change", () => {
    h[sel.dataset.h2h] = Number(sel.value);
    renderHeadToHead(section, data);
  }));
  let r;
  try {
    r = await getJson(`/api/ranking?gender=${data.gender}&list=h2h&a=${h.a}&b=${h.b}&${tournamentParams()}`);
  } catch (error) {
    box.querySelector(".tm-h2h-out").textContent = `Not loaded: ${error.message}`;
    return;
  }
  const out = box.querySelector(".tm-h2h-out");
  if (!out || state.h2h[data.gender] !== h || h.a !== r.a || h.b !== r.b) return;
  if (r.error) { out.textContent = r.error; return; }
  const [a, b] = r.names.map((n) => escapeHtml(n.split(" ")[0]));
  const bar = (p) => `<span class="tm-duel"><span style="width:${(100 * p).toFixed(1)}%"></span></span>`;
  const meetings = r.meetings.slice(0, 12).map((m) => `<tr><td>${shortDate(m.date)}</td><td>${escapeHtml(shortPlace(m.place))}</td>` +
    `<td>${m.cup} ${m.type}</td><td><a class="rk-pdf" href="/pdf/${m.round_id}/rl" target="_blank" rel="noopener" title="FIS result list">PDF</a></td>` +
    `<td class="ctr${m.a > m.b ? " win" : ""}">${m.a.toFixed(1)}</td><td class="ctr${m.b > m.a ? " win" : ""}">${m.b.toFixed(1)}</td></tr>`).join("");
  out.innerHTML = `<table class="tm-h2h-table"><tr><th></th><th class="num">${a}</th><th class="num">${b}</th></tr>` +
    `<tr><td>ahead in one jump</td><td class="num"><b>${pct(r.p_jump)}</b></td><td class="num">${pct(1 - r.p_jump)}</td></tr>` +
    `<tr><td colspan="3">${bar(r.p_jump)}</td></tr>` +
    `<tr><td>ahead after two jumps</td><td class="num"><b>${pct(r.p_comp)}</b></td><td class="num">${pct(1 - r.p_comp)}</td></tr>` +
    `<tr><td>SJELO difference</td><td class="num" colspan="2">${signed(r.elo_diff)} ± ${r.elo_se}</td></tr>` +
    `<tr><td>expected points per jump</td><td class="num" colspan="2">${signed(r.points, 1)} (σ of one jump ${r.sigma})</td></tr></table>` +
    (r.count ? `<p class="rk-note">Met in ${r.count} rounds of the window: ${a} ahead ${r.ahead}×, ${b} ${r.count - r.ahead}× · ` +
      `on average ${signed(r.mean_diff, 1)} points · soft wins ${pct(r.soft)} (weighted)</p>` +
      `<table class="tm-meet"><tr><th>Date</th><th>Place</th><th>Round</th><th>RL</th><th class="ctr">${a}</th><th class="ctr">${b}</th></tr>${meetings}</table>`
      : '<p class="rk-note">Never met in the window: the prediction comes from the jumpers both met (Bradley-Terry).</p>');
}

function wireTournament(section, data) {
  const t = tournamentSettings();
  wireEloTypes(section, () => renderWorkspace());
  fillPeriodSelects(section, data.gender, t.from || data.window_from, t.until, (from, to) => {
    t.from = from;
    t.until = to;
    renderWorkspace();
  });
  section.querySelectorAll("[data-tm]").forEach((el) => el.addEventListener("change", () => {
    const key = el.dataset.tm;
    t[key] = key === "until" ? (el.value && el.value < data.until ? el.value : "") : key === "mode" ? el.value : Number(el.value);
    if (key === "mode") t.half_life = HALF_LIFE_DEFAULT[t.mode];
    saveTournament();
    renderWorkspace();
  }));
  section.querySelectorAll("button[data-pick]").forEach((button) => button.addEventListener("click", () => {
    const h = state.h2h[data.gender];
    const fis = Number(button.closest("tr").dataset.fis);
    h[button.dataset.pick] = fis;
    renderHeadToHead(section, data);
    section.querySelector(".tm-h2h").scrollIntoView({ block: "nearest" });
  }));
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
        // the window of the list: «the last 12 months» (or before the date chosen)
        const window_ = `${data.window_from ? longDate(data.window_from) : ""} – ${longDate(data.until)}`;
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
    state.h2h[data.gender] = { a: m.fis[i], b: m.fis[j] };
    renderHeadToHead(element.closest("section"), data);
  });
}


// ---------- Elo over time: one list a month, chained (tournament.elo_history) ----------
const ELO_HISTORY_VARIANTS = [
  ["weeks", "half-life 4 weeks with jumping (default)"],
  ["days", "half-life 30 days"],
  ["freeze", "half-life 30 days from the last round"],
  ["active", "7 months with competitions, half-life 3"],
  ["periods", "7 WC periods, half-life 3"],
];
const ELO_HISTORY_MAX = 10;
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
    `(competition, qualification) in the window: ${levels.join(" · ")}` +
    `${data.gender === "W" ? " (no FC for women)" : ""}; «other»: none of them (e.g. only Grand Prix, the summer World Cup)`,
    "Left: every rated jumper by rank and SJELO, coloured by the level. Right: SJELO per level " +
    "(box: the middle half, line: the median, dots: the jumpers)",
    `Median SJELO ${levels.map((l) => `${l} <b>${Math.round(med[l])}</b>`).join(" · ")}: ${steps.join("; ")}`,
    `Best of the level in the overall list: ${levels.slice(1).map((l) => `${l} rank ${best[l]}`).join(", ")}`,
    "The model can only compare the levels through jumpers in the same rounds (COC jumpers in the World Cup, " +
    "World Cup jumpers in the COC, the summer Grand Prix)"];
  return `<div class="rk-info tm-levels-info">${rankingInfo([], items).replace(/^<div class="rk-info">|<\/div>$/g, "")}</div>`;
}

function drawEloLevels(section, data) {
  const levels = levelsOf(data);
  const tip = (r) => `<b>${escapeHtml(r.name)}</b> ${escapeHtml(r.nsa || "")}<br>Rank ${r.rank} · SJELO ${r.elo} ±${r.se}<br>` +
    `Level ${levelName(r.level)} · ${Object.entries(r.cups).map(([c, n]) => `${c} ${n}`).join(" · ")} rounds`;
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
        .concat([helpLines(lines(10, data.rows.length, 10, "xAxis"))]),
    },
    box: {
      title: { text: "SJELO per level", left: 0, top: 0, textStyle: { fontSize: 13 } },
      grid, tooltip: { trigger: "item", formatter: (p) => (p.seriesType === "boxplot"
        ? `<b>${p.name}</b><br>Median ${Math.round(p.data[3])}<br>Middle half ${Math.round(p.data[2])} – ${Math.round(p.data[4])}` +
          `<br>Range ${Math.round(p.data[1])} – ${Math.round(p.data[5])}`
        : tip(p.data.r)) },
      xAxis: { type: "category", data: levels.map((l) => `${levelName(l)} (${data.rows.filter((r) => r.level === l).length})`) },
      yAxis: { type: "value", scale: true, ...axis },
      series: [helpLines(), { type: "boxplot", z: 3, boxWidth: ["40%", "55%"], itemStyle: { color: "transparent", borderColor: "#555", borderWidth: 1.5 },
        data: levels.map((l) => quartiles(data.rows.filter((r) => r.level === l).map((r) => r.elo))) },
      { type: "scatter", symbolSize: 5, z: 2,
        // spread sideways (golden ratio of the rank), so the dots of one level do not cover each other
        data: data.rows.map((r) => ({ value: [levels.indexOf(r.level) + (((r.rank * 0.618034) % 1) - 0.5) * 0.5, r.elo], r,
          itemStyle: { color: LEVEL_COLORS[r.level], opacity: 0.75 } })) }],
    },
  };
  section.querySelectorAll(".tm-hist-chart[data-chart]").forEach((element) => {
    const option = options[element.dataset.chart];
    tooltipInWindow(option, element);
    const chart = echarts.init(element);
    chart.setOption(option);
    state.charts.push(chart);
    new ResizeObserver(() => chart.resize()).observe(element);
    element.addEventListener("dblclick", () => toggleMaximized(element));
  });
}

// ---------- Elo › Golf: a list like the golf world ranking (sie/golf.py) ----------
const GOLF_CUPS = ["WC", "GP", "COC", "FC", "AC"];
const golfColor = (cup) => (typeof CUP_COLORS !== "undefined" && CUP_COLORS[cup]) || LEVEL_COLORS[cup] || "#888";

async function renderGolf(box, gender) {
  const t = tournamentSettings();
  let data;
  try {
    data = await getJson(`/api/ranking?gender=${gender}&list=golf${t.from ? `&from=${t.from}` : ""}${t.until ? `&until=${t.until}` : ""}`);
  } catch (error) {
    box.innerHTML = `<p class="placeholder">Not loaded: ${escapeHtml(error.message)}</p>`;
    return;
  }
  if (!box.isConnected) return;
  const r = data.rules;
  const best = data.events.reduce((m, e) => (!m || e.winner > m.winner ? e : m), null);
  const bestText = best ? `${escapeHtml(best.place)} ${longDate(best.date)} (${best.category}), ${best.winner.toFixed(1)} points` : "–";
  const perNsa = {};   // the rank within the nation, as in the other lists
  data.rows.forEach((x) => { x.nsa_rank = perNsa[x.nsa] = (perNsa[x.nsa] || 0) + 1; });
  const rows = data.rows.map((x) => `<tr class="${favClass(x.nsa)}"><td class="num">${x.rank}.</td>${nameCell(x)}${nsaCell(x)}` +
    `<td class="num"><b>${x.points.toFixed(2)}</b></td><td class="num" title="Weight of the competitions (1 = in the last ${r.full} weeks with jumping)">${x.weight.toFixed(1)}</td>` +
    `<td class="num">${x.events}</td>` +
    (x.best ? `<td class="num gb-first">${x.best.points.toFixed(1)}</td><td class="num">${x.best.rank ? `${x.best.rank}.` : "Q"}</td><td>${x.best.cup}</td>` +
      `<td>${escapeHtml(shortPlace(x.best.place))}</td><td class="num">${shortDate(x.best.date)}</td>` : '<td class="gb-first" colspan="5"></td>') + "</tr>").join("");
  const table = `<table class="ranking-table results-table crl-table golf-table"><thead><tr><th class="num">Rk</th><th>Name</th><th>NSA</th>` +
    `<th class="num" title="Average points per competition (weighted)">Points</th><th class="num" title="Weight of the competitions: divisor at least ${r.min_div}, at most ${r.max_div}">Weight</th>` +
    `<th class="num" title="Competitions in the window">Comp.</th><th class="gb-first" colspan="5" title="Points · rank (Q: only the qualification) · cup · place · date">Best competition</th></tr></thead><tbody>${rows}</tbody></table>`;
  const side = '<div><h4>Field of the competitions</h4><p class="crl-note">points for the win: the best ' + r.field +
    ` starters against the best ${r.field} of the world (100: all of them start) · best field: <b>${bestText}</b> · double-click: big</p><div class="golf-chart"></div></div>` + golfPointsHtml(r.decay);
  const info = rankingInfo([
    `Points of a competition: factor × 100 × ${r.decay} ^ (rank − 1): 1st 100, 10th 47, 30th 8.9, 50th 1.7; qualification only: a competition with 0 points`,
    `Factor = 10 ^ ((field − world) / ${r.scale}): field = mean SJELO of the best ${r.field} starters, world = mean SJELO of the best ${r.field} jumpers of the same SJELO list (the end of the World Cup period before) who jumped in the last ${r.active} weeks with jumping: 100 for the win when the best ${r.field} of the world all start, 80 to 99 for most World Cups of the men`,
    `Window: the last ${r.window} weeks with jumping (from ${longDate(data.window_start)}), weight 1 up to ${r.full} weeks, then less; a week without jumping does not age`,
    `List: the average, sum of weight × points ÷ weight (at least ${r.min_div}, at most ${r.max_div}): strength, not the number of competitions`,
  ], [
    "Like the golf world ranking (OWGR): points by the rank and the strength of the field, rolling, the average per competition",
    "Backtest 2023-07 … 2026-12 (the competitions of the next 8 weeks): 75 % of the pairs right for men (SJELO 77 %), 78 % for women (SJELO 80 %); half the rank changes of SJELO",
    "SJELO: how strong a jumper is now; SJWP: what he achieved, in points per competition, easy to explain",
  ]);
  box.innerHTML = `<p class="rk-note">List of ${longDate(data.until)} · ${data.rows.length} jumpers · ${data.events.length} competitions in the chart</p>` +
    rankingLayout(table, side, info);
  box.querySelectorAll("a[data-jumper]").forEach((a) => a.addEventListener("click", async (event) => {
    event.preventDefault();
    await selectJumper(Number(a.dataset.jumper));
    await setPage("jumper");
  }));
  drawGolfFields(box.querySelector(".golf-chart"), data, best);
  drawGolfPoints(box.querySelector(".golf-points-chart"), r.decay);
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
  const head = '<th class="num">Rk</th><th class="num">SJWP</th><th class="num" title="World Cup points">WC</th><th class="num" title="SJWP − World Cup">Diff</th>';
  const rows = ranks.slice(0, half).map((k) => `<tr>${cells(k)}<td class="gap"></td>${k + half <= ranks.length ? cells(k + half) : '<td colspan="4"></td>'}</tr>`).join("");
  const later = [35, 40, 50].map((k) => `${k}th ${golfPoints(k, decay).toFixed(1)}`).join(", ");
  return `<div class="golf-points"><h4>Points per rank: SJWP and World Cup</h4><p class="crl-note">SJWP when the best 30 of the world all start ` +
    `(win = 100); another field: × its points for the win ÷ 100 · each rank ${Math.round((1 - decay) * 100)} % less than the one before` +
    ` · after rank 30 the World Cup gives 0, SJWP ${later} · bold: the largest difference</p>` +
    '<div class="golf-points-chart"></div>' +
    `<table class="ranking-table golf-points-table"><thead><tr>${head}<th class="gap"></th>${head}</tr></thead><tbody>${rows}</tbody></table></div>`;
}

function drawGolfPoints(element, decay) {
  if (!element) return;
  const ranks = Array.from({ length: 50 }, (_, i) => i + 1);
  const line = (name, color, type, valueOf) => ({ name, type: "line", symbol: "none", lineStyle: { width: 2, color, type },
    itemStyle: { color }, data: ranks.map((k) => [k, valueOf(k)]) });
  const option = {
    legend: { top: 0, left: 0, data: ["SJWP", "World Cup"] },
    grid: { left: 40, right: 16, top: 34, bottom: 36 },
    tooltip: { trigger: "axis", formatter: (items) => `<b>Rank ${items[0].value[0]}</b>` +
      items.map((p) => `<br>${p.marker}${p.seriesName}: <b>${p.seriesName === "SJWP" ? p.value[1].toFixed(1) : p.value[1]}</b>`).join("") },
    xAxis: { type: "value", min: 1, max: 50, interval: 1, name: "Rank", nameLocation: "middle", nameGap: 22, splitLine: { show: false },
             axisTick: { show: false }, axisLabel: { formatter: (v) => (v === 1 || v % 5 === 0 ? v : "") } },
    yAxis: { type: "value", min: 0, max: 100, splitLine: { lineStyle: { color: "#e6e6e6" } } },
    series: [line("SJWP", "#257de0", "solid", (k) => golfPoints(k, decay)),
             line("World Cup", golfColor("WC"), "dashed", (k) => CUP_POINTS[k - 1] || 0)],
  };
  tooltipInWindow(option, element);
  const chart = echarts.init(element);
  chart.setOption(option);
  state.charts.push(chart);
  new ResizeObserver(() => chart.resize()).observe(element);
  element.addEventListener("dblclick", () => toggleMaximized(element));
}

function drawGolfFields(element, data, best) {
  if (!element) return;
  const cups = GOLF_CUPS.filter((c) => data.events.some((e) => e.cup === c));
  const tip = (e) => `<b>${escapeHtml(e.place)}</b> ${longDate(e.date)} · ${e.category}<br>Points for the win: <b>${e.winner.toFixed(1)}</b>` +
    `<br>Field (best ${data.rules.field}): ${e.field} · world ${e.world} (SJELO ${longDate(e.elo_date)})<br>${e.starters} starters`;
  const option = {
    legend: { top: 0, left: 0, data: cups },
    grid: { left: 40, right: 16, top: 48, bottom: 32 },
    tooltip: { trigger: "item", formatter: (p) => tip(p.data.e || best) },
    xAxis: { type: "time", splitLine: { show: false } },
    yAxis: { type: "value", min: 0, max: 100, splitLine: { lineStyle: { color: "#e6e6e6" } } },
    series: cups.map((cup) => ({
      name: cup, type: "line", symbolSize: 5, showSymbol: true, connectNulls: false,
      lineStyle: { width: 1.5, color: golfColor(cup) }, itemStyle: { color: golfColor(cup) },
      data: data.events.filter((e) => e.cup === cup).map((e) => ({ value: [e.date, e.winner], e })),
      markPoint: best && best.cup === cup ? { symbol: "pin", symbolSize: 34, itemStyle: { color: golfColor(cup) },
        label: { fontSize: 9, formatter: "best" },
        data: [{ coord: [best.date, best.winner], value: best.winner }] } : undefined,
    })),
  };
  tooltipInWindow(option, element);
  const chart = echarts.init(element);
  chart.setOption(option);
  state.charts.push(chart);
  new ResizeObserver(() => chart.resize()).observe(element);
  element.addEventListener("dblclick", () => toggleMaximized(element));
}

const ELO_COLORS = ["#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac", "#008a17", "#6a4ce2", "#ec4647"];
const eloHistorySettings = () => {
  if (!state.eloHistory) {
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem("sie.eloHistory") || "{}"); } catch { saved = {}; }
    // ageing, raster, From and To start with the default on every visit; the jumpers chosen are kept
    state.eloHistory = { variant: "weeks", step: "period",
      own: { M: false, W: false, ...(saved.own || {}) }, picks: { M: [], W: [], ...(saved.picks || {}) } };
  }
  return state.eloHistory;
};
// only the jumpers chosen are kept: a new start shows the default over the last year (quick)
const saveEloHistory = () => {
  const { own, picks } = state.eloHistory;
  localStorage.setItem("sie.eloHistory", JSON.stringify({ own, picks }));
};

async function renderEloHistory(box, gender) {
  const h = eloHistorySettings();
  const token = (h.token = (h.token || 0) + 1);   // only the last request draws
  const picks = h.picks[gender] || (h.picks[gender] = []);
  const favs = [...state.favNsas];
  const own = h.own[gender] && picks.length > 0;
  const step = h.step;
  // From and To shared with List and Matrix (tournamentSettings)
  const span = tournamentSettings();
  const range = `from=${span.from || ""}&until=${span.until || ""}&step=${step}&types=${span.types}`;
  box.innerHTML = '<div class="rk-head"><h3>SJELO over time</h3><div class="tm-ctls">' +
    periodControls() + eloTypeButtons() +
    `<label class="tm-ctl">Every <select data-eh="step">` + [["period", "WC period (last jump) (default)"], ["month", "month (1st)"], ["week", "week (Monday)"]]
      .map(([v, text]) => `<option value="${v}"${step === v ? " selected" : ""}>${text}</option>`).join("") + "</select></label>" +
    `<label class="tm-ctl">Ageing <select data-eh="variant">${ELO_HISTORY_VARIANTS.map(([v, t]) =>
      `<option value="${v}"${v === h.variant ? " selected" : ""}>${t}</option>`).join("")}</select></label>` +
    `<span class="tm-seg"><button data-eh="fav" class="${own ? "" : "on"}">${favs.length ? `Favourite NSA (${favs.join(", ")})` : "Best 10"}</button>` +
    `<button data-eh="own" class="${own ? "on" : ""}">My choice (${picks.length}/${ELO_HISTORY_MAX})</button></span>` +
    '<button data-eh="play" title="Play again">▶</button></div></div>' +
    '<div class="tm-picks"></div><p class="rk-note tm-hist-note">Loading …</p>' +
    '<div class="tm-hist-pair"><div class="tm-hist-chart" data-chart="elo"></div><div class="tm-hist-chart" data-chart="rank"></div></div>';
  const nsa = favs.join(",");
  const reload = () => { saveEloHistory(); renderEloHistory(box, gender); };
  box.querySelector('[data-eh="variant"]').addEventListener("change", (e) => {
    h.variant = e.target.value;
    reload();
  });
  box.querySelector('[data-eh="step"]').addEventListener("change", (e) => { h.step = e.target.value; reload(); });
  wireEloTypes(box, reload);
  box.querySelector('[data-eh="fav"]').addEventListener("click", () => { h.own[gender] = false; reload(); });
  box.querySelector('[data-eh="own"]').addEventListener("click", () => { h.own[gender] = true; reload(); });
  const note = box.querySelector(".tm-hist-note");
  let data;
  try {
    // first the estimate: lists × seconds per list measured on the server
    const e = await getJson(`/api/ranking?gender=${gender}&list=elo_estimate&variant=${h.variant}&${range}`);
    if (token !== h.token) return;
    fillPeriodSelects(box, gender, e.start, span.until || "", (from, to) => { span.from = from; span.until = to; reload(); });
    const time = (sec) => (sec < 90 ? `${sec} s` : `${(sec / 60).toFixed(1)} min`);
    note.textContent = e.cached ? "Loading …" : `Calculating ${e.points - e.stored} of ${e.points} lists` +
      `${e.stored ? ` (${e.stored} stored)` : ""} … about ${time(e.seconds)} ` +
      `(${e.seconds_per_list} s per list on the server${e.measured ? "" : ", a guess until the first run"}; ` +
      `the more points, the longer${e.points > e.max_points ? `; only the last ${e.max_points}` : ""})`;
    data = await getJson(`/api/ranking?gender=${gender}&list=elo_history&variant=${h.variant}&${range}&nsa=${nsa}&fis=${picks.join(",")}`);
  } catch (error) {
    if (token !== h.token) return;
    box.querySelector(".tm-hist-note").textContent = `Not loaded: ${error.message}`;
    fillPeriodSelects(box, gender, span.from, span.until, (from, to) => { span.from = from; span.until = to; reload(); });   // to correct it
    return;
  }
  if (!box.isConnected || token !== h.token) return;
  if (!data.dates.length) { note.textContent = "No lists in this range."; return; }
  const last = data.dates.length - 1;
  const byFis = new Map(data.jumpers.map((j) => [j.fis_code, j]));
  let shown;
  if (own) shown = picks.map((f) => byFis.get(f)).filter(Boolean);
  else {
    const pool = data.jumpers.filter((j) => (favs.length ? state.favNsas.has(j.nsa) : (j.rank[last] || 99) <= 10));
    // rated in the last month (retired jumpers keep their old line only in «My choice»)
    shown = pool.filter((j) => j.elo[last] !== null).sort((a, b) => b.elo[last] - a.elo[last]).slice(0, ELO_HISTORY_MAX);
  }
  // picker: up to 10 own jumpers (chips), names of every rated jumper
  const names = new Map(data.index.map(([f, n, c]) => [f, `${n} (${c || ""})`]));
  const pickBox = box.querySelector(".tm-picks");
  pickBox.innerHTML = picks.map((f) => `<span class="tm-chip" data-fis="${f}">${escapeHtml(names.get(f) || String(f))}` +
    '<button title="Remove">×</button></span>').join("") +
    (picks.length < ELO_HISTORY_MAX ? `<input list="tm-eh-list-${gender}" placeholder="Add a jumper …" class="tm-eh-add">` +
      `<datalist id="tm-eh-list-${gender}">${[...data.index].sort((a, b) => (b[3] || 0) - (a[3] || 0))
        .map(([f, n, c]) => `<option value="${escapeHtml(`${n} (${c || ""})`)}"></option>`).join("")}</datalist>` : "");
  pickBox.querySelectorAll(".tm-chip button").forEach((b) => b.addEventListener("click", () => {
    const f = Number(b.parentElement.dataset.fis);
    h.picks[gender] = picks.filter((x) => x !== f);
    reload();
  }));
  const add = pickBox.querySelector(".tm-eh-add");
  if (add) add.addEventListener("change", () => {
    const hit = data.index.find(([f, n, c]) => `${n} (${c || ""})` === add.value);
    if (!hit || picks.includes(hit[0])) return;
    picks.push(hit[0]);
    h.own[gender] = true;
    reload();
  });
  const variantText = (ELO_HISTORY_VARIANTS.find(([v]) => v === data.variant) || [, ""])[1];
  const ends = data.labels ? `${data.labels[0]} (${longDate(data.dates[0])}) – ${data.labels[last]} (${longDate(data.dates[last])})`
    : `${longDate(data.dates[0])} – ${longDate(data.dates[last])}`;
  box.querySelector(".tm-hist-note").innerHTML = `${ends}, ${data.dates.length} lists: ` +
    (data.step === "period" ? "the last jump of each World Cup period (the one running: the last update) · "
      : `on the first day, ${data.step === "week" ? "every Monday" : "on the 1st of each month"} and on the last day · `) +
    `${escapeHtml(variantText)} · lists chained (median change of the jumpers rated in both 0, the last one as in the list) · ` +
    `mean change of the best 50 from one list to the next: <b>${data.jaggedness}</b> SJELO · gap: not rated (too few jumps)` +
    (data.seconds ? ` · calculated in ${data.seconds} s` : "");
  if (own && !shown.length) { box.querySelector(".tm-hist-note").textContent = "Add jumpers with the field above."; return; }
  const draw = (animate) => {
    drawEloHistory(box.querySelector('[data-chart="elo"]'), data, shown, "elo", animate);
    drawEloHistory(box.querySelector('[data-chart="rank"]'), data, shown, "rank", animate);
  };
  draw(true);
  box.querySelector('[data-eh="play"]').addEventListener("click", () => draw(true));
}

function drawEloHistory(element, data, shown, key, animate) {
  const old = echarts.getInstanceByDom(element);
  if (old) { old.dispose(); state.charts = state.charts.filter((c) => c !== old); }
  const isRank = key === "rank";
  const label = (j) => { const [s, f] = j.name.split(" "); return `${s} ${f ? `${f[0]}.` : ""}`; };
  // room on the right for the longest end label («TSCHOFENIG D. 2279»: about 6.5 px a letter at 11 px)
  const right = Math.max(60, ...shown.map((j) => Math.ceil((label(j).length + 6) * 6.5) + 14));
  // axis title above the scale, right-aligned with its labels (8 px before the axis)
  const axisTitle = (name, at) => ({ name, nameLocation: at, nameGap: 12,
    nameTextStyle: { align: "right", padding: [0, 8, 0, 0], color: "#6b6b6b" } });
  // legend rows (about 7 px a letter + 32 px icon and gap): the plot starts below them
  let legendRows = 1;
  let used = 0;
  shown.forEach((j) => {
    const w = j.name.length * 8 + 40;   // generous: an overlap is worse than a bit of space
    if (used && used + w > element.clientWidth - 10) { legendRows += 1; used = 0; }
    used += w;
  });
  const last = data.dates.length - 1;
  // the values inside each gap between two rated lists, interpolated (rank: geometric, as on the
  // log axis); null elsewhere, so only the gaps are drawn
  const inGap = (values, k) => values[k] === null && values.slice(0, k).some((v) => v !== null) &&
    values.slice(k + 1).some((v) => v !== null);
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
  // fine grey line after each World Cup period, stronger after VII (end of the season)
  const periodLines = { silent: true, symbol: "none", animation: false, label: { show: false },
    data: (data.period_ends || []).map(([d, l]) => ({ xAxis: d, name: l,
      lineStyle: l.endsWith(" VII") ? { color: "#8a8a8a", width: 1.5, type: "solid" } : { color: "#d0d0d0", width: 1, type: "solid" } })) };
  const option = {
    animationDuration: animate ? 8000 : 0, animationEasing: "linear",
    title: { text: isRank ? "Rank in the overall list" : "SJELO", left: 0, top: 0, textStyle: { fontSize: 13 } },
    legend: { top: 22, left: 0, itemWidth: 22, itemHeight: 3, data: shown.map((j) => j.name) },
    grid: { left: 52, right, top: 22 + 22 * legendRows + 30, bottom: 30 },
    tooltip: {
      trigger: "axis",
      formatter: (items) => {
        const k = items[0].dataIndex;
        const gaps = shown.map((j, i) => [j, i]).filter(([j]) => inGap(j[key], k));
        const rows = shown.map((j, i) => [j, i]).filter(([j]) => j[key][k] !== null)
          .sort((a, b) => (isRank ? a[0].rank[k] - b[0].rank[k] : b[0].elo[k] - a[0].elo[k]));
        const period = data.labels ? `${data.labels[k]} · ` : "";
        return `<b>${period}List of ${longDate(data.dates[k])}</b> · ${data.rated[k]} rated<br>` + rows.map(([j, i]) =>
          `<span style="display:inline-block;width:14px;border-top:2px ${i >= 8 ? "dashed" : "solid"} ${ELO_COLORS[i % 8]};margin:0 6px 3px 0"></span>` +
          `<span style="display:inline-block;width:26px;margin-right:5px;text-align:right">${j.rank[k]}.</span>` +
          `${escapeHtml(j.name)} <b>${j.elo[k]}</b>`).join("<br>") +
          gaps.map(([j, i]) => `<br><span style="display:inline-block;width:14px;border-top:1px dashed ${ELO_COLORS[i % 8]};` +
            `margin:0 6px 3px 0"></span><span style="color:#888">${escapeHtml(j.name)}: not rated (too few jumps in the window)</span>`).join("");
      },
    },
    // a time axis: the lists where they are, and the ends of the World Cup periods as lines
    xAxis: { type: "time", min: data.dates[0], max: data.dates[last], splitLine: { show: false },
      axisLabel: { hideOverlap: true }, axisTick: { show: false } },
    yAxis: isRank
      ? { type: "log", inverse: true, min: 1, logBase: 10, ...axisTitle("Rank", "start"), splitLine: { lineStyle: { color: "#e6e6e6" } } }
      : { type: "value", scale: true, ...axisTitle("SJELO", "end"), splitLine: { lineStyle: { color: "#e6e6e6" } } },
    series: shown.map((j, i) => ({
      name: j.name, type: "line", data: j[key].map((v, k) => [data.dates[k], v]), connectNulls: false, symbol: "none",
      ...(i === 0 ? { markLine: periodLines } : {}),
      lineStyle: { width: 2, color: ELO_COLORS[i % 8], type: i >= 8 ? "dashed" : "solid" },
      itemStyle: { color: ELO_COLORS[i % 8] },
      endLabel: { show: true, fontSize: 11, distance: 6, valueAnimation: true,
        formatter: (p) => `${label(j)} ${(Array.isArray(p.value) ? p.value[1] : p.value) ?? ""}` },
      labelLayout: { moveOverlap: "shiftY" },
      emphasis: { focus: "series" },
    })).concat(shown.map((j, i) => ({
      // a gap (not rated: too few jumps in the window) bridged with a fine dashed line; same name:
      // the legend switches both
      name: j.name, type: "line", data: bridge(j[key]).map((v, k) => [data.dates[k], v]), connectNulls: false,
      symbol: "none", silent: true, animation: false, z: 1,
      lineStyle: { width: 1.2, color: ELO_COLORS[i % 8], type: [4, 4], opacity: 0.6 },
      itemStyle: { color: ELO_COLORS[i % 8] }, tooltip: { show: false },
    }))),
  };
  tooltipInWindow(option, element);
  const chart = echarts.init(element);
  chart.setOption(option);
  state.charts.push(chart);
  new ResizeObserver(() => chart.resize()).observe(element);
  if (!element.dataset.big) {   // double click: big (Esc or double click: back)
    element.dataset.big = "1";
    element.addEventListener("dblclick", () => toggleMaximized(element));
  }
}

// SJ Ranking › Calculation: SJELO and SJWP explained three times, then against chess Elo and the golf ranking: quickly, in detail, for a mathematician
const ELO_INFO = `
<div class="elo-info">
<section><h4>Quickly</h4>
<p><b>SJELO</b> (Ski Jump Elo): every jump is a small duel against everybody else in the same round. Who lands ahead of someone takes
points from him, who lands behind gives some away. Beating a strong jumper brings a lot, beating a weak one little.
Old jumps count less and less. SJELO says: <i>how strong is he right now?</i></p>
<p><b>SJWP</b> (Ski Jump World Points): like the golf world ranking. Every competition gives points by the rank, a strong field more than a weak
one: a World Cup win against all the best 100 points, a Continental Cup win maybe 30. The list is the average of the
last months. SJWP says: <i>what has he achieved lately, and against whom?</i></p>
<p class="elo-info-sum">SJELO measures strength from all the duels; SJWP counts results, weighted by the strength of the field.</p>
</section>
<section><h4>In detail</h4>
<p><b>SJELO</b></p>
<ul>
<li><b>Which jumps</b>: every qualification and competition round of all cups (WC, GP, COC, FC, AC); training and trial
not (the buttons T/P/Q/C change that).</li>
<li><b>Pairs</b>: in each round every jumper is compared with every other one. The points difference makes a <i>soft</i>
win of it: 1 point ahead is hardly more than a draw, 20 points almost a full win. A lucky gust does not decide everything.</li>
<li><b>Ageing</b>: the weight of a round halves every 4 weeks with jumping. Weeks without jumping do not count, so nothing
fades in the spring break.</li>
<li><b>One scale for all cups</b>: jumpers who never met are compared through the ones both of them met, so a COC jumper
and a World Cup jumper stand on the same scale.</li>
<li><b>Chess scale</b>: 400 more means 10 : 1 per jump; the middle of the list is 1500.</li>
</ul>
<p><b>SJWP</b></p>
<ol>
<li><b>Field strength</b>: per competition the mean SJELO of the best 30 starters, against the best 30 of the world in
the same SJELO list. The world: only who started in the last 10 weeks with jumping (no injured).</li>
<li><b>Points for the win</b>: 100 when the best 30 of the world all start; every 600 SJELO less in the field divides by 10.
World Cup men usually 80–99, COC about 30.</li>
<li><b>Points per rank</b>: each rank 8 % less than the one before: 10th 47 % of the winner, 30th 9 %, 50th 1.7 %.</li>
<li><b>List</b>: the competitions of the last 40 weeks with jumping, the last 10 weeks in full, then less and less. The
list shows the <i>average</i>, not the sum, divided by at least 8 competitions: two wins alone do not make a leader.</li>
</ol>
<p>SJWP is our own list: not the World Ranking List (WRL) of the FIS and not World Cup points.</p>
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
<li><b>SJELO</b> = 1500 + (400 / ln 10) · (θ − median θ), with ± standard error; rated from 25 weighted comparisons.</li>
<li><b>Matrix</b>: shrinks the observed pairs towards the model: P<sub>ij</sub> = (W<sub>ij</sub> + K · P<sub>model</sub>)
/ (N<sub>ij</sub> + K), K = 10.</li>
<li><b>Parameters</b> by a backtest since 07.2023: each list predicts the pairs of the competitions of the next 8 weeks
(log-loss, share right); about 77 % of the pairs right (men).</li>
</ul>
<p><b>SJWP = weighted mean with a field factor</b></p>
<ul>
<li><b>Field factor</b> of competition e, against the SJELO list L at the end of the World Cup period before:
gap<sub>e</sub> = mean SJELO (top 30 starters) − mean SJELO (top 30 active of L), f<sub>e</sub> = 10<sup>gap<sub>e</sub> / 600</sup> ≤ 1.
The same list matters: the whole SJELO level sinks over the summer; with the absolute SJELO the same field gave fewer
points in November than in March.</li>
<li><b>Points</b>: p<sub>e</sub>(rank) = 100 · f<sub>e</sub> · 0.92<sup>rank − 1</sup>.</li>
<li><b>List</b>: weight v<sub>e</sub> = 1 up to 10 weeks with jumping, then linear to 0 at 40 weeks;
G = Σ v<sub>e</sub> p<sub>e</sub> / clamp(Σ v<sub>e</sub>, 8, 30). The lower bound punishes few starts, the upper
one keeps many starts from diluting.</li>
<li><b>Properties</b>: in the backtest a bit weaker at predicting pairs than SJELO (75 % against 77 %), but half the
changes from week to week, and explainable without statistics: it rewards results, not the strength behind them.</li>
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
<tr><td>Middle of the scale</td><td>drifts over the years</td><td>median always 1500</td></tr>
</tbody></table>
<p class="elo-info-sum">Chess Elo is a running account; SJELO a snapshot, estimated afresh from the last months.</p>
<p><b>SJWP and the golf world ranking (OWGR)</b>. The same: points by rank, more for a strong field, the average and not
the sum, older events first in full and then linearly less.</p>
<table class="elo-info-table"><thead><tr><th></th><th>OWGR (golf)</th><th>SJWP</th></tr></thead><tbody>
<tr><td>Window</td><td>2 years, about the first 13 weeks in full</td><td>40 weeks with jumping, the first 10 in full</td></tr>
<tr><td>Divisor</td><td>at least about 40, at most about 52 events</td><td>at least 8, at most 30 competitions</td></tr>
<tr><td>Field strength</td><td>from its own ranking, over the whole field</td><td>from SJELO: the best 30 starters against the best 30 of the world</td></tr>
<tr><td>Most for a win</td><td>a major gives more than 100</td><td>100, when the best 30 of the world all start</td></tr>
</tbody></table>
<p class="elo-info-sum">The main difference: the OWGR measures the field with itself; SJWP measures it with SJELO, a yardstick
that does not reward the results themselves.</p>
</section>
</div>`;
