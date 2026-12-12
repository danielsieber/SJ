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
//   JWSC       individual result of the Junior World Championships
// A click on a column head sorts by it; «+» before a period shows its competitions.
// Loaded before app.js (uses its functions and state only when called).

const RANKING_TABS = {
  M: [[["wc", "WC"], ["gp", "GP"], ["wc45", "WC Quota"], ["wrl", "WRL"]],
      [["cocwin", "COC win"], ["cocsum", "COC sum"], ["cocall", "COC all"], ["cocq", "COC Quota"], ["coc", "CRL"]],
      [["fc", "FC"], ["fcq", "FC Quota"]], [["ac", "AC"]], [["jwsc", "JWSC"]]],
  W: [[["wc", "WC"], ["gp", "GP"], ["wc45", "WC Quota 45"], ["wc35", "WC Quota 35"], ["wrl", "WRL"]],
      [["cocwin", "ICOC win"], ["cocsum", "ICOC sum"], ["cocall", "ICOC all"], ["icocq", "ICOC Quota"], ["icoc", "ICRL"]],
      [["fc", "FC"]], [["ac", "AC"]], [["jwsc", "JWSC"]]],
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
  jwsc: "Junior World Championships, individual: the best of the first 3 nations, a World Cup place for the nation",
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
    case "jwsc": return `list=jwsc${season ? `&year=${season}` : ""}`;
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
    workspace.innerHTML = `<p class="placeholder">${key === "jwsc" ? "No individual JWSC competition of this gender in the database."
      : "No standings in the database (py -m sie.standings)."}</p>`;
    return;
  }
  if (data.kind === "crl" || data.kind === "wrl" || data.kind === "cupseason") renderWindowList(workspace, data, key);
  else if (data.kind === "period") renderPeriodList(workspace, data);
  else if (data.kind === "season") renderSeasonList(workspace, data);
  else if (data.kind === "jwsc") renderJwscList(workspace, data);
}

// ---------- shared pieces ----------

// The period after (season, period): «V 2027/28»; after VII: I of the next season.
const periodAfter = (season, period) => {
  const [s, p] = period < 7 ? [season, period + 1] : [season + 1, 1];
  return `${ROMAN_NUMERALS[p - 1]} ${s}/${String(s + 1).slice(2)}`;
};
const ROMAN_NUMERALS = ["I", "II", "III", "IV", "V", "VI", "VII"];
const seasonShort = (season) => `${String(season).slice(2)}/${String(season + 1).slice(2)}`;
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
  return `<th class="pts sortable event${e.future ? " future" : ""}${sortBy === `e:${e.key}` ? " down" : ""}" data-sort="e:${e.key}" ` +
    `title="${escapeHtml(e.place)} · ${e.date}${e.future ? " (still to come)" : ""} · click: sort">` +
    `${escapeHtml(headPlace(e.place))}<small>${shortDate(e.date)}</small>` +
    (e.pdf || e.round_id ? `<a class="rk-pdf" href="${escapeHtml(e.pdf || `/pdf/${e.round_id}/rl`)}" target="_blank" rel="noopener" ` +
      `title="FIS result list ${escapeHtml(shortPlace(e.place))} ${shortDate(e.date)}">PDF</a>` : "") + "</th>";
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
  const label = `${q.label} ${seasonShort(q.season ?? season)}`;
  const coc = q.coc || {};
  const cup = coc.cup || (gender === "W" ? "ICOC" : "COC");
  const anyCoc = q.quota.some((x) => x.coc);
  const anyJwsc = q.quota.some((x) => x.jwsc);
  const table = `<div><h4>WC quota period ${periodAfter(q.season ?? season, q.period)}</h4>${stateLine(label, q.progress)}` +
    `<table class="ranking-table crl-quota"><thead><tr><th>NSA</th>` +
    `<th class="num" title="Places in the allocation list (top ${q.rules.top}, at most ${q.rules.per_nation} per nation)">WRL</th>` +
    (anyCoc ? `<th class="num" title="+1: the best of the first 3 nations of the ${cup} period">${cup}</th>` : "") +
    (anyJwsc ? '<th class="num" title="+1: the best of the first 3 nations of the individual JWSC">JWSC</th>' : "") +
    `<th class="num" title="World Cup quota of the next period, at most ${q.rules.max}">Quota</th></tr></thead><tbody>` +
    q.quota.map((x) => `<tr class="${favClass(x.nsa)}"><td>${rankingFlag(x.nsa)}${x.nsa}</td><td class="num">${x.wrl}</td>` +
      (anyCoc ? `<td class="num">${x.coc ? `+${x.coc}` : ""}</td>` : "") + (anyJwsc ? `<td class="num">${x.jwsc ? `+${x.jwsc}` : ""}</td>` : "") +
      `<td class="num"><b>${x.total}</b></td></tr>`).join("") + "</tbody></table></div>";
  const cocLabel = `${coc.label || ""} ${seasonShort(q.season ?? season)}`;
  const cocBlock = `<div><h4>${cup} · period ${coc.label || ""} ${q.season ?? season}/${String((q.season ?? season) + 1).slice(2)}</h4>` + (coc.progress && !coc.progress.of ? noEvents(cocLabel)
    : `${stateLine(cocLabel, coc.progress)}<p class="crl-note">the best of the first 6 nations; green: the first 3, +1 for the World Cup quota of the nation</p>` +
      ((coc.shown || []).length ? sideTable(coc.shown, (a) => a.points) : '<p class="crl-note">no points yet</p>')) + "</div>";
  const j = q.jwsc || {};
  const jwscBlock = `<div><h4>JWSC</h4><p class="crl-note">${j.date ? `individual ${longDate(j.date)} ${escapeHtml(j.place || "")}: the best of the first 3 nations, +1 for the nation`
    : "no individual JWSC competition in the database"}</p>${(j.places || []).length ? sideTable(j.places, (a) => `${a.rank}.`) : ""}</div>`;
  return table + cocBlock + jwscBlock;
}

// Season lists (WC, GP, COC all/win/sum, FC): the quota per nation in each
// period of the season (rankings.season_quotas); the running period marked,
// periods not begun empty, below the places of all nations.
function quotaPerPeriod(q, gender) {
  if (!q || !q.periods.length) return "";
  const title = { WC: "WC quota per period",
    COC: gender === "W" ? "ICRL places (top 50) per period" : "COC quota per period",
    FC: "FIS Cup: +1 for the COC quota per period" }[q.kind];
  const note = { WC: "valid in the period: allocation list (WRL) + COC + JWSC after the period before",
    COC: gender === "W" ? "places in the top 50 of the ICRL after the period before (the quota itself: 8 per nation)"
      : "valid in the period: CRL + FIS Cup after the period before, at least 4, at most 7",
    FC: "the first 3 nations of the FIS Cup period: +1 for the COC quota of the next period" }[q.kind];
  const projected = q.projected || [];
  const projectionNote = "projection: the list after the period before with the points there are " +
    "(what drops out of the 7 periods drops, nothing new comes; JWSC places after the next JWSC: 0)";
  const cls = (i) => `num${i === q.current ? " current" : ""}${projected[i] ? " projected" : ""}`;
  const cell = (v, i) => `<td class="${cls(i)}"${projected[i] ? ` title="${projectionNote}"` : ""}>${v ?? ""}</td>`;
  const head = q.periods.map((p, i) => `<th class="${cls(i)}" title="Period ${p.label} ${seasonShort(p.season)}` +
    `${projected[i] ? ` · ${projectionNote}` : ""}">${p.label}</th>`).join("");
  return `<div><h4>${title}</h4><p class="crl-note">${note}${projected.some(Boolean)
    ? `; grey: ${projectionNote}` : ""}</p><table class="ranking-table crl-quota per-period"><thead><tr><th>NSA</th>${head}</tr></thead><tbody>` +
    q.rows.map((r) => `<tr class="${favClass(r.nsa)}"><td>${rankingFlag(r.nsa)}${r.nsa}</td>${r.values.map(cell).join("")}</tr>`).join("") +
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
  const periodLabel = `${last.label} ${seasonShort(last.season)}`;
  const firstHead = alloc
    ? `<th class="num" title="Place in the allocation list (grey «${data.rules.per_nation + 1}+»: beyond the ${data.rules.per_nation} of his nation)">Rk</th><th class="num" title="Rank in the World Ranking List">WRL</th>`
    : '<th class="num" title="Rank by the sum (equal sums: equal rank)">Rk</th>';
  const head = firstHead + "<th>Name</th><th>NSA</th>" +
    data.columns.map((c, i) => (isOpen(c) ? c.list.map((e) => eventHead(e, sortBy)).join("") : "") +
      `<th class="pts sortable period${sortBy === i ? " down" : ""}${c.season === data.season && !cupSeason ? " current" : ""}${isOpen(c) ? " opened" : ""}${blockEnd(i)}" data-sort="${i}" ` +
      `title="Period ${c.label} ${seasonShort(c.season)}: ${c.from} – ${c.to} · ${c.events} competitions · click: sort · ${isOpen(c) ? "−: hide" : "+: show"} the competitions">` +
      `${c.events ? `<button class="crl-toggle" data-open="${c.season}|${c.period}">${isOpen(c) ? "−" : "+"}</button>` : ""}${c.label}<small>${seasonShort(c.season)}</small></th>`).join("") +
    `<th class="num sortable${byTotal ? " down" : ""}" data-sort="total" title="Sum of the ${cupSeason ? "season" : "7 periods"} · click: sort">Sum</th>`;
  const body = rows.map((r, index) => {
    const out = (alloc && !r.alloc) || (quota && !r.quota) || (crl && !quota && r.rank > data.rules.top);
    const cls = favClass(r.nsa, [out ? "prev" : "", alloc && r.alloc ? "qualified" : "", index === lineAt ? "q-last" : ""].filter(Boolean).join(" "));
    const first = alloc
      ? `<td class="num">${r.alloc ? `${r.alloc}.` : r.over ? `<span class="over">${data.rules.per_nation + 1}+</span>` : ""}</td><td class="num wrl-rank">${r.rank}.</td>`
      : `<td class="num">${r.rank}.</td>`;
    return `<tr class="${cls}">${first}${nameCell(r)}${nsaCell(r)}` +
      data.columns.map((c, i) => (isOpen(c) ? c.list.map((e) => `<td class="pts event${sortBy === `e:${e.key}` ? " sorted" : ""}">${r.events[e.key] || ""}</td>`).join("") : "") +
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
    side = quotaPerPeriod(data.quotas, data.gender);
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
      info.unshift(`Rk: place in the allocation list (green), WRL: rank in the World Ranking List; grey «${data.rules.per_nation + 1}+»: beyond the ${data.rules.per_nation} of his nation; thick line after the last place`);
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
        `<div><h4>FIS Cup · period ${last.label} ${last.season}/${String(last.season + 1).slice(2)}</h4>` + (fcHeld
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
    data.events.map((e) => `<td class="pts event${sortBy === `e:${e.key}` ? " sorted" : ""}">${r.events[e.key] || ""}</td>`).join("") +
    `<td class="num total${sortBy === "total" ? " sorted" : ""}">${r.total}</td><td class="num diff">${diff(r)}</td></tr>`).join("");
  const periodLabel = `${data.label} ${seasonShort(data.season)}`;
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
    data.events.map((e) => `<td class="pts event${sortBy === `e:${e.key}` ? " sorted" : ""}">${r.events[e.key] || ""}</td>`).join("") +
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

function renderJwscList(workspace, data) {
  const body = data.rows.map((r) => `<tr class="${favClass(r.nsa, r.place ? "qualified" : "")}">` +
    `<td class="num">${r.rank}.</td>${nameCell(r, r.place ? " best" : "")}${nsaCell(r)}<td class="num">${r.total ?? ""}</td></tr>`).join("");
  const old = data.date < new Date(Date.now() - 400 * 864e5).toISOString().slice(0, 10);
  const section = document.createElement("section");
  section.className = "ranking crl-page";
  section.innerHTML = rankingHead(`Junior World Championships · ${data.gender === "W" ? "Women" : "Men"} · individual`,
    data.available, data.date.slice(0, 4), (a) => a.label, `${longDate(data.date)} ${escapeHtml(data.place)}`, "",
    old ? "the newest individual JWSC in the database; a newer one is missing" : "") +
    rankingLayout(`<table class="ranking-table results-table crl-table"><thead><tr><th class="num">Rk</th><th>Name</th><th>NSA</th>` +
      `<th class="num">Points</th></tr></thead><tbody>${body}</tbody></table>`, "",
      rankingInfo(["World Cup rules art. 4.1: the top 3 of the individual competition of the JWSC, at most one per nation, " +
        "a quota place for the nation (not the athlete), valid from the JWSC until the week before the next one"],
        ["Bold and green: the best of the first 3 nations", "The individual competition: the one with the most jumpers of the event (category WJC)",
          "‹ › or the keys ← →: the JWSC before / after"]));
  workspace.append(section);
  wireRankingSection(section);
}
