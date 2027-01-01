"use strict";
// SIE competition page: top bar, competition picker, tabs and the Gate tab.

// Navigation (renderTabs): below «what» (a measure, or My charts, Overview,
// Results, Field, Fair), above it «how» (the views of the measure, the rounds
// of Results). A view is a key «measure.view» («dgw.compare»), see VIEWS.
const MEASURES = [["speed", "Speed"], ["gate", "Gate"], ["wind", "Wind"], ["distance", "Distance"],
                  ["dgw", "DGW"], ["judges", "Judges"], ["points", "Points"]];
const MEASURE_KEYS = new Set(MEASURES.map(([key]) => key));
const VIEW_NAMES = [["round", "Per round"], ["compare", "Compare rounds"], ["jumpers", "Jumpers"],
                    ["ranking", "Ranking"], ["groups", "Groups"]];
const SECTIONS = [["info", "Overview"], ["results", "Results"], ["team", "Team"], ["mycharts", "\u2605 My charts"],
                  ...MEASURES, ["sjelo", "SJELO"], ["course", "Course"], ["field", "Field"]];
// The groups of the bar, with a gap between them: the competition, the charts, the field.
const SECTION_GROUPS = [["info", "results", "team"], ["mycharts", ...MEASURES.map(([key]) => key), "sjelo"], ["course", "field"]];
const FIELD_VIEWS = [["field.all", "All rounds"], ["field.round", "Per round"]];
// Old tab names (saved settings, links) and the view they are now.
const OLD_TABS = { Info: "info", F1: "field.all", F2: "field.round", Gate: "gate.round", Speed: "speed.round",
                   Wind: "wind.round", Distance: "distance.round", D1: "distance.compare", D2: "distance.jumpers",
                   D3: "distance.ranking", DGW1: "dgw.compare", DGW2: "dgw.round", DGW3: "dgw.compare",
                   DGW4: "dgw.groups", Fair: "info", fair: "info", Judges: "judges.round", P1: "points.compare",
                   P2: "points.round" };
// One colour per kind of value, everywhere: [strong for bars and graphics,
// light for tabs]. Also set as CSS variables (--c-wind, --c-wind-light …).
const CATEGORY = {
  distance: ["#6f9fd8", "#d6e8fb"],
  gate:     ["#f0cd55", "#fff3c4"],
  sync:     ["#c9962e", "#f3e2b8"],   // gate sync: a darker gate
  speed:    ["#f39c55", "#ffe1c7"],
  wind:     ["#72bf82", "#d9f2dc"],
  judges:   ["#e486b0", "#fadbe8"],
  points:   ["#45b3a5", "#d3f0ec"],
  dgw:      ["#9a83d6", "#e6dcf7"],
  field:    ["#c0956a", "#f3e6d6"],
};
for (const [key, [strong, light]] of Object.entries(CATEGORY)) {
  document.documentElement.style.setProperty(`--c-${key}`, strong);
  document.documentElement.style.setProperty(`--c-${key}-light`, light);
}
// Tabs of one kind in the same pastel colour (app.css, #tabs button[data-group]).
const TAB_GROUPS = { Gate: "gate", Speed: "speed", Wind: "wind", DGW: "dgw",
                     gate: "gate", speed: "speed", wind: "wind", distance: "distance", judges: "judges",
                     points: "points", dgw: "dgw", field: "field", fair: "dgw",
                     Distance: "distance", D1: "distance", D2: "distance", D3: "distance",
                     DGW1: "dgw", DGW2: "dgw", DGW3: "dgw", DGW4: "dgw", Fair: "dgw", Judges: "judges", P1: "points", P2: "points", Points: "points",
                     F1: "field", F2: "field" };
// Resistor colour code by the last digit of the gate: 0 black, 1 brown, 2 red …
const GATE_COLORS = ["#111111", "#8b4513", "#e00000", "#ff8c00", "#ffd800",
                     "#1e9e3a", "#1f5fd6", "#8a2be2", "#8c8c8c", "#ffffff"];
const FAVOURITE = "#e00000";
const NOT_JUMPED = ["DNS", "NPS", "DSQ"];
// DSQ (triangle) and NPS (diamond) lila, DNS (pentagon) light lila: 3D like the balls.
// DSQ and NPS (rule violations, yellow card): white with a red frame like a
// warning triangle; DNS (no violation): white with a green frame; rounded
// corners and a light shadow. STATUS_STYLE also draws the legend icons.
const PENTAGON = "path://M50,0 L100,38 L81,100 L19,100 L0,38 Z";
const STATUS_MARK = {
  DSQ: { symbol: "triangle", size: 15, border: "#d01818" },
  NPS: { symbol: "diamond", size: 15, border: "#d01818" },
  DNS: { symbol: PENTAGON, size: 14, border: "#2e9e4f" },
};
const statusStyle = (status) => ({ color: "#ffffff", borderColor: STATUS_MARK[status].border, borderWidth: 2.4,
  borderJoin: "round", shadowBlur: 2, shadowColor: "rgba(0,0,0,0.35)", shadowOffsetY: 1 });
// The same as a small inline SVG (legend, lists).
const STATUS_SVG = {
  DSQ: "M8,2.5 L14,13.5 L2,13.5 Z", NPS: "M8,1.8 L14.2,8 L8,14.2 L1.8,8 Z",
  DNS: "M8,1.8 L14.2,6.5 L11.9,14 L4.1,14 L1.8,6.5 Z",
};
const statusIcon = (status) => (STATUS_MARK[status] ? `<svg class="status-icon" viewBox="0 0 16 16" width="14" height="14">` +
  `<path d="${STATUS_SVG[status]}" fill="#fff" stroke="${STATUS_MARK[status].border}" stroke-width="2.2" ` +
  'stroke-linejoin="round"/></svg>' : "");
// The card a DSQ/NPS jump gave (FIS list; 2025/26: every DSQ/NPS, sie.cards): same jumper, day and codex
function jumpCard(jump, round) {
  if (!jump || !round || !["DSQ", "NPS"].includes(jump.status) || !state.comp || !(state.comp.cards || []).length) return null;
  const code = (c) => String(c || "").slice(-4);
  const card = state.comp.cards.find((c) => c.fis_code === jump.fis_code && c.race_date === round.date
    && (!c.codex || !round.codex || code(c.codex) === code(round.codex)));
  return card ? (card.provisional ? "Provisional" : card.card) : null;
}
// a card as a chart symbol (upright rectangle) and as an icon in lists
const CARD_FILL = { Yellow: "#f2c200", Red: "#d01818", Provisional: "#f49ab5" };
// a red card the FIS list does not have yet (sie.cards): pink; also «red-card», so that it counts as one
const CARD_PROVISIONAL = CARD_WAITING;   // ranking-views.js
const cardClass = (c) => (c.card === "Red" ? `red-card${c.provisional ? " prov-card" : ""}` : "yellow-card");
const cardIconHtml = (card, title = "") => `<i class="card ${card === "Provisional" ? "red-card prov-card" : card === "Red" ? "red-card" : "yellow-card"}"` +
  `${title ? ` title="${escapeHtml(title)}"` : ""}></i>`;
const SETTINGS_KEY = "sie.settings";

const state = {
  competitions: [],
  flags: new Set(),          // NSAs with a flag (/flags/SUI.svg)
  comp: null,
  page: "competition",       // competition / jumper
  jumpers: null,             // jumper picker list (loaded on the first visit)
  jumper: null,              // the jumper shown: {jumper, events}
  jumperTab: "jumps",        // view of the jumper page («speed.top10», jumper-views.js)
  jumperLast: {},            // jumper page: per section the view last shown
  rankingGender: "M",        // page Lists (rankings, ranking-views.js): Men / Women
  rankingList: "coc",        // the list shown (RANKING_LISTS)
  rankingSel: {},            // per "M.coc": the period ("2026|3") or season chosen, else the newest
  rankingSort: {},           // per "M.coc": "total", a period column (index) or a competition ("e:<key>")
  crlOpen: new Set(),        // periods shown with their competitions ("2026|3")
  rankingData: null,
  listKind: "jumpers",       // lists page: jumpers / hills
  lists: {},                 // loaded lists {jumpers: [...], hills: [...]}
  listSearch: "",
  user: null,                // logged in (may edit the lists)
  hiddenTypes: new Set(),    // round types (T, P, Q, W) hidden on the jumper page
  roundPick: new Set(),      // Field · All rounds: the rounds compared (fieldSelect)
  resultMark: null,          // Results: the jumper whose row is marked {fis, scroll} (opened from a round on his page)
  teamHighlight: new Set(),  // competition page: jumpers of the favourite NSA picked with the quick buttons
  hiddenGroups: new Set(),   // competition levels (AC, FC, COC, WC, WM) and SF (ski flying, HS 185+) hidden on the jumper page
  formLast: 30,              // Form: the last 10 / 30 / 50 / 100 competitions
  formDgwRef: "",            // Form: DGW Δ to the 1st (""), 10th ("_10") or 30th ("_30") of the round
  hillsRef: "",              // Hills, Points: behind the 1st (""), 10th ("_10") or 30th ("_30") of the round
  formRef: "",
  dgwEvent: null,            // jumper DGW: the event shown (comp_id), else the newest
  dgwParts: new Set(["distance", "gate", "sync", "wind", "judges"]),   // jumper DGW: parts shown
  speedRef: "all",           // Speed: ± gate trend ("all") or behind the 1st / 10th / 30th fastest
  hillsOpen: new Set(),      // Hills: rows opened (hill, hill|year, hill|year|event)
  tab: "gate.round",          // the view shown (VIEWS key, «results.01T», «info», «mycharts»)
  lastView: {},              // per section the view last shown (dgw: "dgw.compare")
  myCharts: { items: [], rounds: "TPQW", start: "last", jumper: { items: [], start: "last" } },   // My charts (server or browser); jumper: My charts of the jumper page
  myStored: "browser",       // where My charts are kept: server (logged in) or browser
  myEdit: false,             // My charts: edit mode (order, remove)
  genders: new Set(["M", "W", "A"]),
  favNsas: new Set(),        // favourite NSAs (star in the title bar), none by default
  myTeam: { on: false, members: [] },   // myTeam: own jumpers {fis, name, nsa}; on = a favourite like an NSA
  myTeamEdit: false,         // star panel: the members and the search shown
  hiddenRounds: new Set(),   // round tabs ('03W') not shown in the chart tabs
  charts: [],
};

const $ = (selector) => document.querySelector(selector);
const escapeHtml = (text) => String(text ?? "").replace(/[&<>"]/g,
  (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

// ---------- settings (browser storage) ----------
function loadSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}");
    if (Array.isArray(saved.genders)) state.genders = new Set(saved.genders);
    if (Array.isArray(saved.favNsas)) state.favNsas = new Set(saved.favNsas);
    else if (saved.favNsa) state.favNsas = new Set([saved.favNsa.toUpperCase()]);   // older setting
    if (saved.myTeam && Array.isArray(saved.myTeam.members)) state.myTeam = cleanMyTeam(saved.myTeam);
    if (saved.tab) state.tab = saved.tab;   // normalised in selectCompetition (old names)
    if (saved.lastView && typeof saved.lastView === "object") state.lastView = saved.lastView;
    if (saved.page === "jumper") state.page = "jumper";
    if (saved.ranking) setRankingId(saved.ranking);   // the list last shown on the page Lists
    if (saved.jumperTab) state.jumperTab = saved.jumperTab;   // normalised in renderJumperTabs (old names)
    if (saved.jumperLast && typeof saved.jumperLast === "object") state.jumperLast = saved.jumperLast;
    state.lastJumperId = saved.jumperId || null;   // shown again when switching to the jumper page
    return saved;
  } catch {
    return {};
  }
}

function saveSettings() {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify({
    genders: [...state.genders], favNsas: [...state.favNsas], myTeam: state.myTeam, tab: state.tab, lastView: state.lastView,
    page: state.page,
    jumperId: state.jumper ? state.jumper.jumper.fis_code : state.lastJumperId || null,
    jumperTab: state.jumperTab, jumperLast: state.jumperLast, ranking: rankingId(),
  }));
  try { sessionStorage.setItem(ADDRESS_KEY, JSON.stringify({ hash: location.hash, time: Date.now() })); } catch { /* no storage */ }
}

// The address this tab wrote itself hours ago (tab left open or restored by the browser): not a link,
// the page starts with the newest event. A reload soon after keeps the event.
const ADDRESS_KEY = "sie.address";
const ADDRESS_HOURS = 3;
function oldAddress() {
  try {
    const own = JSON.parse(sessionStorage.getItem(ADDRESS_KEY) || "null");
    return !!own && own.hash === location.hash && Date.now() - own.time > ADDRESS_HOURS * 3600000;
  } catch {
    return false;
  }
}

function toast(message) {
  const element = $("#toast");
  element.textContent = message;
  element.hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => { element.hidden = true; }, 3500);
}

async function getJson(url, options) {
  const response = await fetch(url, options);
  if (response.status === 401 && state.loginRequired && url !== "/api/login") {
    location.href = "/login";   // session expired
    throw new Error("Please log in.");
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || data.error || response.statusText);
  return data;
}

// ---------- competition picker ----------
function filteredCompetitions() {
  const words = $("#search").value.toLowerCase().split(/\s+/).filter(Boolean);
  // A single M, W or A is the gender; every other word is searched anywhere in the name.
  const letters = new Set(words.filter((w) => ["m", "w", "a"].includes(w)).map((w) => w.toUpperCase()));
  const texts = words.filter((w) => !["m", "w", "a"].includes(w));
  return state.competitions.filter((c) =>
    state.genders.has(c.gender) &&
    (!letters.size || letters.has(c.gender)) &&
    texts.every((word) => c.name.toLowerCase().includes(word)));
}

// Jumper picker: "SUI SIEBER Marius (8072)"; jumpers of the favourite NSAs first.
// Only the NSA of today is shown; the search also finds the other NSAs of the result lists (a change
// of nation, neutral athletes AIN).
const jumperText = (p) => `${p.nsa || "–"} ${p.surname || ""} ${p.firstname || ""} (${p.fis_code})`.replace(/\s+/g, " ");
const jumperSearchText = (p) => `${jumperText(p)} ${p.pdf_nsas || ""}`.toLowerCase();

function filteredJumpers() {
  const words = $("#search").value.toLowerCase().split(/\s+/).filter(Boolean);
  const letters = new Set(words.filter((w) => ["m", "w"].includes(w)).map((w) => w.toUpperCase()));
  const texts = words.filter((w) => !["m", "w"].includes(w));
  const found = (state.jumpers || []).filter((p) =>
    (!p.gender || state.genders.has(p.gender)) &&
    (!letters.size || letters.has(p.gender)) &&
    texts.every((word) => jumperSearchText(p).includes(word)));
  const fav = (p) => (state.favNsas.has(p.nsa) || inMyTeam(p.fis_code) ? 0 : 1);
  return found.sort((a, b) => fav(a) - fav(b));   // stable: NSA, name as from the API
}

const pickerItems = () => (state.page === "rankings"
  ? filteredRankings().map((x) => ({ id: x.id, text: x.text, selected: x.id === rankingId() }))
  : state.page === "jumper"
  ? filteredJumpers().map((p) => ({ id: p.fis_code, text: jumperText(p),
                                    selected: state.jumper && state.jumper.jumper.fis_code === p.fis_code }))
  : filteredCompetitions().map((c) => ({ id: c.id, text: c.name,
                                         selected: state.comp && c.id === state.comp.comp_id })));

function selectItem(id) {
  if (state.page === "rankings") selectRankingList(id);
  else if (state.page === "jumper") selectJumper(Number(id));
  else selectCompetition(Number(id));
}

// The list is drawn in parts of 400: the next part when scrolled near the end (or with ↓ at the end).
const PICKER_PART = 400;
let pickerRest = [];

function morePicker() {
  const list = $("#competition-list");
  for (const item of pickerRest.splice(0, PICKER_PART)) {
    const li = document.createElement("li");
    li.textContent = item.text;
    li.dataset.id = item.id;
    li.setAttribute("role", "option");
    if (item.selected) li.classList.add("selected");
    li.addEventListener("click", () => { closePanels(); selectItem(item.id); });
    list.append(li);
  }
}

function renderPicker() {
  const list = $("#competition-list");
  const items = pickerItems();
  pickerRest = [];
  list.replaceChildren();
  list.scrollTop = 0;
  list.onscroll = () => {
    if (pickerRest.length && list.scrollTop + list.clientHeight > list.scrollHeight - 600) morePicker();
  };
  if (!items.length) {
    const li = document.createElement("li");
    li.className = "empty";
    li.textContent = state.page === "jumper" ? (state.jumpers ? "No jumper found" : "Loading …")
      : state.page === "rankings" ? "No list found" : "No event found";
    list.append(li);
    return;
  }
  pickerRest = items;
  morePicker();
}

function openPicker() {
  $("#menu-panel").hidden = true;
  $("#picker-panel").hidden = false;
  renderPicker();
  $("#search").focus();
  $("#search").select();
}

function closePanels() {
  $("#picker-panel").hidden = true;
  $("#menu-panel").hidden = true;
  $("#rounds-panel").hidden = true;
  $("#fav-panel").hidden = true;
  $("#info-panel").hidden = true;
}

function moveActive(step) {
  let items = [...document.querySelectorAll("#competition-list li[data-id]")];
  if (!items.length) return;
  let index = items.findIndex((li) => li.classList.contains("active"));
  if (index + step >= items.length && pickerRest.length) {
    morePicker();
    items = [...document.querySelectorAll("#competition-list li[data-id]")];
  }
  items.forEach((li) => li.classList.remove("active"));
  index = Math.max(0, Math.min(items.length - 1, index + step));
  items[index].classList.add("active");
  items[index].scrollIntoView({ block: "nearest" });
}

function renderGenders() {
  document.querySelectorAll("#genders .toggle").forEach((button) => {
    button.setAttribute("aria-pressed", state.genders.has(button.dataset.gender));
  });
}

// ---------- update database (popup) ----------
// Age of a time: 12' (minutes), 3h (hours), 4d (days).
function age(isoTime, now = new Date()) {
  const minutes = Math.max(0, Math.floor((now - new Date(isoTime)) / 60000));
  if (minutes < 60) return `${minutes}'`;
  if (minutes < 24 * 60) return `${Math.floor(minutes / 60)}h`;
  return `${Math.floor(minutes / (24 * 60))}d`;
}

function showLastUpdate() {
  if (!state.lastUpdate) return;
  $("#last-update").textContent =
    `Last update: ${state.lastUpdate.replace("T", " ")} (${age(state.lastUpdate)})`;
}
// «Update week» and «Update season»: FIS calendar → new PDFs → workbooks → import, as a job on the
// server (sie/update.py). The popup follows its steps and output; a running
// job is shown again when the popup is opened later.
const STEP_ICONS = { waiting: "○", running: "◐", done: "✓", error: "✗" };

async function updateDatabase(kind = "short") {
  closePanels();
  $("#update-title").textContent = { homologation: "Update homologations", season: "Update season", today: "Update today" }[kind] || "Update week";
  $("#update-status").className = "";
  $("#update-status").textContent = "Starting …";
  $("#update-steps").replaceChildren();
  $("#update-output").textContent = "";
  $("#update-missing").replaceChildren();
  $("#update-runs").replaceChildren();
  $("#update-dialog").classList.remove("history");
  $("#update-dialog").showModal();
  try {
    showUpdate(await getJson(`/api/refresh?kind=${kind}`, { method: "POST" }));
  } catch (error) {
    $("#update-status").className = "error";
    $("#update-status").textContent = error.message;
  }
}

function showUpdate(job) {
  clearTimeout(state.updateTimer);
  const status = $("#update-status");
  const others = job.user && job.user !== state.user ? ` (started by ${job.user})` : "";
  status.className = job.running ? "" : (job.ok ? "ok" : "error");
  if (job.title) $("#update-title").textContent = job.title;
  const day = (iso) => `${iso.slice(8, 10)}.${iso.slice(5, 7)}.`;
  const what = job.kind === "homologation" ? "Homologations"
    : job.window ? (job.window[0] === job.window[1] ? `Competitions of ${day(job.window[0])}`
      : `Events ${day(job.window[0])} – ${day(job.window[1])}`) : `Season ${job.season}`;
  status.textContent = job.running
    ? `${what}: running since ${(job.started || "").slice(11, 16)}${others} …`
    : (job.summary || "Done.");
  $("#update-steps").replaceChildren(...(job.steps || []).map((step) => {
    const li = document.createElement("li");
    li.className = step.state;
    li.innerHTML = `<span class="icon">${STEP_ICONS[step.state] || ""}</span> ${step.label}` +
      (step.seconds !== null && step.seconds !== undefined ? ` <small>${step.seconds} s</small>` : "");
    return li;
  }));
  const output = $("#update-output");
  const atBottom = output.scrollTop + output.clientHeight >= output.scrollHeight - 8;
  output.textContent = (job.log || []).join("\n");
  if (atBottom) output.scrollTop = output.scrollHeight;
  renderMissingJumpers(job.missing || []);
  if (job.running) {
    state.updateTimer = setTimeout(async () => {
      if (!$("#update-dialog").open) return;
      try { showUpdate(await getJson("/api/refresh")); } catch (error) { status.textContent = error.message; }
    }, 1500);
  } else {
    if (job.finished && state.updateRunsShown !== job.finished) {   // finished: the history with this run
      state.updateRunsShown = job.finished;
      loadUpdateRuns();
    }
    if (job.ok && job.kind === "homologation") {
      delete state.lists.hills;   // the hill list shows the homologations
      if (state.page === "lists" && state.listKind === "hills") loadList("hills", true);
    } else if (job.ok) {
      reloadCompetitions();
    }
  }
}

// The last updates (table update_run): page and nightly timer; warnings in orange below the summary.
async function loadUpdateRuns() {
  const box = $("#update-runs");
  let runs = [];
  try { runs = (await getJson("/api/update-runs")).runs || []; } catch (error) { box.textContent = error.message; return; }
  if (!runs.length) { box.innerHTML = '<h4>Last updates</h4><p class="muted">No update stored yet.</p>'; return; }
  const day = (iso) => (iso ? `${I18N.WEEKDAYS[new Date(iso).getDay()]} ${iso.slice(8, 10)}.${iso.slice(5, 7)}. ${iso.slice(11, 16)}` : "");
  const short = (iso) => (iso ? `${iso.slice(8, 10)}.${iso.slice(5, 7)}.` : "");
  const rows = runs.map((run) => {
    const steps = (run.steps || []).map((s) => `${s.label}: ${s.seconds ?? "–"} s (${s.state})`).join("\n");
    const late = (run.late || []).map(([d, codex, what]) => `${codex} ${short(d)} ${what}`).join("\n");
    const warnings = run.warnings || [];
    const result = run.ok === null ? "…" : run.ok ? '<span class="ok">✓</span>' : '<span class="bad">✗</span>';
    return `<tr><td>${result}</td><td>${day(run.started)}</td>` +
      `<td>${escapeHtml({ today: "today", short: "week", season: "season", homologation: "homol." }[run.kind] || run.kind || "")}</td>` +
      `<td>${escapeHtml(run.user || "terminal")}</td>` +
      `<td${late ? ` class="warn" title="${escapeHtml(`Late documents (window from their day):\n${late}`)}"` : ""}>${run.window_start ? `${short(run.window_start)} – ${short(run.window_end)}` : "season"}</td>` +
      `<td title="${escapeHtml(steps)}">${run.seconds === null || run.seconds === undefined ? "–" : duration(run.seconds)}</td>` +
      `<td>${run.new_pdfs ?? "–"}</td>` +
      `<td class="sum">${escapeHtml(run.summary || "")}` +
      (warnings.length ? `<ul class="warn-list">${warnings.map((w) => `<li>${escapeHtml(w)}</li>`).join("")}</ul>` : "") + "</td></tr>";
  });
  box.innerHTML = '<h4>Last updates</h4><table><thead><tr><th></th><th>Started</th><th>Kind</th><th>By</th><th>Window</th>' +
    `<th>Time</th><th>PDFs</th><th>Result</th></tr></thead><tbody>${rows.join("")}</tbody></table>`;
}

// 85 s -> 1'25"
const duration = (seconds) => `${Math.floor(seconds / 60)}'${String(seconds % 60).padStart(2, "0")}"`;

// ☰ › Update history: the last runs (and a running one), without starting an update.
async function showUpdateHistory() {
  closePanels();
  const dialog = $("#update-dialog");
  dialog.classList.add("history");
  $("#update-title").textContent = "Update history";
  $("#update-status").className = "";
  $("#update-status").textContent = "";
  $("#update-missing").replaceChildren();
  dialog.showModal();
  try {
    const job = await getJson("/api/refresh");
    if (job.running) { dialog.classList.remove("history"); showUpdate(job); }
  } catch (error) { /* only the history */ }
  loadUpdateRuns();
}

function renderMissingJumpers(missing) {
  const box = $("#update-missing");
  box.replaceChildren();
  if (!missing.length) return;
  const title = document.createElement("p");
  title.textContent = `${missing.length} jumper${missing.length > 1 ? "s" : ""} not in the list – click to add (☰ › Lists › Jumpers):`;
  const list = document.createElement("ul");
  for (const jumper of missing) {
    const li = document.createElement("li");
    li.textContent = `${jumper.nsa || "?"} ${jumper.name || "?"} (${jumper.fis_code}) · ${jumper.jumps} jumps · ${jumper.last || ""}`;
    li.addEventListener("click", () => addMissingJumper(jumper));
    list.append(li);
  }
  box.append(title, list);
}

async function addMissingJumper(jumper) {
  $("#update-dialog").close();
  state.listKind = "jumpers";
  state.listSearch = "";
  await setPage("lists");
  // PDF names are "SURNAME Firstname": the words in capitals are the surname.
  const words = (jumper.name || "").split(/\s+/).filter(Boolean);
  const upper = words.filter((w) => w === w.toUpperCase() && /\p{L}/u.test(w));
  openListItem(null, {
    fis_code: jumper.fis_code, nsa: jumper.nsa || "",
    surname: upper.join(" "), firstname: words.filter((w) => !upper.includes(w)).join(" "),
  });
}

async function reloadCompetitions() {
  state.updateChecked = Date.now();
  try {
    const data = await getJson("/api/competitions");
    const changed = data.last_update !== state.lastUpdate;
    state.competitions = data.competitions;
    state.lastUpdate = data.last_update;
    showLastUpdate();
    if (changed) await dataUpdated();
  } catch (error) { /* the next page load shows them */ }
}

// New data in the DB (an update here, in another window or at night): forget what the page
// remembers and load the open competition and jumper again, without leaving the view.
async function dataUpdated() {
  JUMPER_CACHE.clear();
  GOLF_EVENTS.clear();
  TEAM_DATA.clear();
  TEAM_MORE.clear();
  SJP_STRENGTHS.clear();
  state.rankingData = null;
  state.h2hData = null;
  await loadOpenPoints();
  if (state.jumpers) state.jumpers = (await getJson("/api/jumpers")).jumpers;
  const shown = state.comp, person = state.jumper && state.jumper.jumper;
  if (shown) {
    // during a weekend the event gets the date of its last day with results, and a new id
    const sameEvent = (c) => c.name.slice(10) === shown.name.slice(10)
      && Math.abs(new Date(c.name.slice(0, 10)) - new Date(shown.name.slice(0, 10))) < 8 * 864e5;
    const now = state.competitions.find((c) => c.id === shown.comp_id) || state.competitions.find(sameEvent);
    const comp = now && await getJson(`/api/competition/${now.id}`);
    if (comp && state.comp === shown) state.comp = comp;
  }
  if (person) {
    const jumper = structuredClone(await jumperData(person.fis_code));
    if (state.jumper && state.jumper.jumper.fis_code === person.fis_code) {
      state.jumper = jumper;
      if (!jumper.jumper.nsa) jumper.jumper.nsa = person.nsa;
    }
  }
  if (state.page === "competition" && state.comp) {
    $("#picker-label").textContent = state.comp.name;
    history.replaceState(null, "", `#comp=${state.comp.comp_id}&tab=${state.tab}`);
    saveSettings();
  }
  if (["competition", "jumper", "rankings"].includes(state.page)) {
    renderFavourites();
    renderTabs();
    renderWorkspace();
  }
}

// ---------- competition ----------
async function selectCompetition(id) {
  try {
    state.comp = await getJson(`/api/competition/${id}`);
  } catch (error) {
    toast(`Event could not be loaded: ${error.message}`);
    return;
  }
  state.hiddenRounds.clear();
  state.teamHighlight.clear();
  state.roundPick.clear();
  state.resultMark = null;
  $("#picker-label").textContent = state.comp.name;
  renderFavourites();
  // a new competition: what My charts says to open with (a link keeps its view)
  const start = state.myCharts.start;
  if (!state.keepTab && start === "mycharts" && state.myCharts.items.length) state.tab = "mycharts";
  else if (!state.keepTab && start === "info") state.tab = "info";
  state.keepTab = false;
  state.tab = normalTab(state.tab);
  if (state.tab === "mycharts") applyMyRounds();
  history.replaceState(null, "", `#comp=${id}&tab=${state.tab}`);
  saveSettings();
  renderTabs();
  renderWorkspace();
}

// A round on the jumper page: its results on the event page, the row of the jumper marked and in sight.
async function openRoundResults(compId, roundId, fis) {
  state.keepTab = true;   // not the view My charts says to open with
  await selectCompetition(compId);
  state.keepTab = false;
  const round = state.comp && state.comp.comp_id === compId && state.comp.rounds.find((r) => r.round_id === roundId);
  if (!round) return;   // not loaded: the message is shown, the jumper page stays
  state.tab = `results.${round.tab}`;
  state.lastView.results = state.tab;
  state.resultsOf = compId;
  state.resultMark = { fis, scroll: true };
  await setPage("competition");
}

// ---------- pages: Competition / Jumper ----------
async function setPage(page) {
  state.page = page;
  document.querySelectorAll("#pages button").forEach((b) => b.classList.toggle("active", b.dataset.page === page));
  $("#picker").hidden = page === "lists" || page === "compare" || page === "admin";
  if (page === "rankings") {
    document.querySelector('#genders [data-gender="A"]').hidden = true;
    $("#search").placeholder = "Search (World Cup, COC, cards, SJELO … · M / W)";
    $("#search").value = "";
    renderTabs();   // also the name in the dropdown, the address and the settings
    renderWorkspace();
    return;
  }
  if (page === "admin") {
    renderTabs();
    history.replaceState(null, "", "#page=admin");
    renderWorkspace();
    return;
  }
  if (page === "compare") {
    renderTabs();
    history.replaceState(null, "", "#page=compare");
    renderWorkspace();
    return;
  }
  if (page === "lists") {
    renderTabs();
    history.replaceState(null, "", `#list=${state.listKind}`);
    renderFavourites();
    renderWorkspace();
    loadList(state.listKind);
    if (state.listKind !== "todo") loadList("todo").then(() => { if (state.page === "lists") renderListTabs(); });   // the count on the tab
    return;
  }
  const jumperPage = page === "jumper";
  renderTabs();
  document.querySelector('#genders [data-gender="A"]').hidden = jumperPage;
  $("#search").placeholder = jumperPage ? "Search (NSA, name, FIS code · M / W)"
    : "Search (place, date, WC, HS … · M / W / A)";
  $("#search").value = "";
  if (jumperPage) {
    $("#picker-label").textContent = state.jumper ? jumperText(state.jumper.jumper) : "Choose a jumper …";
    history.replaceState(null, "", state.jumper ? `#jumper=${state.jumper.jumper.fis_code}` : "#page=jumper");
    if (!state.jumpers) {
      try {
        state.jumpers = (await getJson("/api/jumpers")).jumpers;
      } catch (error) {
        toast(`Jumpers could not be loaded: ${error.message}`);
      }
      if (!$("#picker-panel").hidden) renderPicker();
    }
    if (!state.jumper && state.lastJumperId) {
      await selectJumper(state.lastJumperId);
      if (state.page !== "jumper") return;   // switched back meanwhile
    }
  } else {
    $("#picker-label").textContent = state.comp ? state.comp.name : "…";
    if (state.comp) history.replaceState(null, "", `#comp=${state.comp.comp_id}&tab=${state.tab}`);
  }
  saveSettings();
  renderFavourites();
  renderWorkspace();
}

// The jumper pages loaded (and those of the quick buttons, loaded ahead in
// the background): fis_code -> promise of the data; the newest 24 kept.
const JUMPER_CACHE = new Map();
function jumperData(fisCode) {
  if (!JUMPER_CACHE.has(fisCode)) {
    const promise = getJson(`/api/jumper/${fisCode}`);
    promise.catch(() => JUMPER_CACHE.delete(fisCode));
    JUMPER_CACHE.set(fisCode, promise);
    while (JUMPER_CACHE.size > 24) JUMPER_CACHE.delete(JUMPER_CACHE.keys().next().value);
  }
  return JUMPER_CACHE.get(fisCode);
}

// The jumpers of the quick buttons ahead, one after the other.
let prefetching = false;
async function prefetchJumpers(codes) {
  if (prefetching) return;
  prefetching = true;
  try {
    for (const code of codes) {
      if (!JUMPER_CACHE.has(code)) await jumperData(code).catch(() => null);
    }
  } finally {
    prefetching = false;
  }
}

async function selectJumper(fisCode) {
  try {
    // a copy: the page adds to the data (round of each jump …)
    state.jumper = structuredClone(await jumperData(fisCode));
  } catch (error) {
    toast(`Jumper could not be loaded: ${error.message}`);
    return;
  }
  const person = state.jumper.jumper;
  if (!person.nsa && state.jumpers) Object.assign(person, state.jumpers.find((p) => p.fis_code === fisCode) || {});
  $("#picker-label").textContent = jumperText(person);
  const start = state.myCharts.jumper.start;
  if (start === "mycharts" || start === "jumps") state.jumperTab = start;
  state.h2hData = null;
  renderTabs();
  history.replaceState(null, "", `#jumper=${fisCode}`);
  saveSettings();
  renderWorkspace();
}

// ---------- tabs ----------
// (the bars of the jumper page: jumper-views.js, renderJumperTabs)

function renderTabs() {
  if (state.page === "jumper") { renderJumperTabs(); return; }
  if (state.page === "rankings") { renderRankingTabs(); return; }
  if (state.page === "lists") { $("#subtabs").hidden = true; renderListTabs(); return; }
  if (state.page === "compare" || state.page === "admin") {
    $("#tabs").replaceChildren();
    $("#subtabs").hidden = true;
    return;
  }
  const nav = $("#tabs");
  nav.replaceChildren();
  const section = sectionOf(state.tab);
  for (const keys of SECTION_GROUPS) {
    const group = document.createElement("div");
    group.className = "tab-group";
    for (const key of keys) {
      const button = document.createElement("button");
      button.textContent = SECTIONS.find(([k]) => k === key)[1];
      if (key === section) button.classList.add("active");
      button.addEventListener("click", () => goTo(sectionStart(key)));
      group.append(button);
    }
    nav.append(group);
  }
  renderSubtabs();
}

const sectionOf = (tab) => String(tab || "").split(".")[0];

// Results: the last round with jumps (the one everybody looks for), not the first training; a trial only without any other
function latestResults() {
  const rounds = state.comp ? state.comp.rounds : [];
  const jumped = rounds.filter((r) => jumpedOf(r).length);
  const round = jumped.filter((r) => r.round_type !== "P").pop() || jumped.pop() || rounds[0];
  return round ? `results.${round.tab}` : "info";
}

// The view of a section when it is clicked: the last one shown there, else the first. Results: the last one of this
// event only (resultsOf), in another event its last round.
function sectionStart(key) {
  const last = key === "results" && (!state.comp || state.resultsOf !== state.comp.comp_id) ? null : state.lastView[key];
  if (last && normalTab(last) === last && sectionOf(last) === key) return last;
  if (key === "results") return latestResults();
  if (key === "field") return "field.all";
  if (MEASURE_KEYS.has(key)) return `${key}.${VIEW_NAMES.find(([v]) => VIEWS[`${key}.${v}`])[0]}`;
  return key;
}

// A valid view: old tab names and round tabs («01T») mapped, unknown ones to Gate.
function normalTab(tab) {
  const rounds = state.comp ? state.comp.rounds.map((r) => r.tab) : [];
  if (!tab) return "gate.round";
  if (OLD_TABS[tab]) return OLD_TABS[tab];
  if (rounds.includes(tab)) return `results.${tab}`;
  if (tab.startsWith("results.")) return rounds.includes(tab.slice(8)) ? tab : latestResults();
  if (VIEWS[tab]) return tab;
  if (MEASURE_KEYS.has(tab) || tab === "results" || tab === "field") return sectionStart(tab);
  return "gate.round";
}

function goTo(tab) {
  state.myBack = null;   // the way back from «open» ends with any other choice
  state.tab = normalTab(tab);
  state.lastView[sectionOf(state.tab)] = state.tab;
  if (state.comp && sectionOf(state.tab) === "results") state.resultsOf = state.comp.comp_id;
  state.myEdit = false;
  if (state.tab === "mycharts") applyMyRounds();
  if (state.comp) history.replaceState(null, "", `#comp=${state.comp.comp_id}&tab=${state.tab}`);
  saveSettings();
  renderTabs();
  renderWorkspace();
}

// The row above the measures: the views of the measure (grey: none for it),
// the rounds of Results, Field all / per round; on the right the star of a
// whole view (My charts) or the controls of My charts.
function renderSubtabs() {
  const bar = $("#subtabs");
  bar.replaceChildren();
  const section = sectionOf(state.tab);
  const rounds = state.comp ? state.comp.rounds : [];
  let items = [];
  if (MEASURE_KEYS.has(section)) {
    items = VIEW_NAMES.map(([v, name]) => [`${section}.${v}`, name, !VIEWS[`${section}.${v}`]]);
  } else if (section === "field") {
    items = FIELD_VIEWS.map(([key, name]) => [key, name, false]);
  } else if (section === "results") {
    items = rounds.map((r) => [`results.${r.tab}`, r.tab, false, `${r.label} · ${r.date || ""}`]);
  }
  for (const [key, name, off, title] of items) {
    const button = document.createElement("button");
    button.textContent = name;
    if (title) button.title = title;
    if (off) {
      button.disabled = true;
      button.title = `${name}: not for ${SECTIONS.find(([k]) => k === section)[1]}`;
    }
    if (key === state.tab) button.classList.add("active");
    button.addEventListener("click", () => goTo(key));
    bar.append(button);
  }
  const right = document.createElement("div");
  right.className = "subtabs-right";
  teamButtons(right, "competition");
  if (state.myBack && state.myBack.view === state.tab) {
    const back = document.createElement("button");
    back.className = "my-back";
    back.textContent = "\u2039 Back to My charts";
    back.title = "Back to the same place in My charts";
    const index = state.myBack.index;
    back.addEventListener("click", () => {
      goTo("mycharts");   // the charts are drawn when seen: to the block, the browser keeps it in place
      // the charts above drawn now (drawn later they would push it down), then to the block
      const blocks = [...$("#workspace").querySelectorAll(".my-item")];
      blocks.slice(0, index + 1).forEach((block) => {
        if (block.dataset.drawn) return;
        block.dataset.drawn = "1";
        state.myObserver.unobserve(block);
        block.draw();
      });
      if (blocks[index]) blocks[index].scrollIntoView({ block: "start" });
    });
    right.append(back);
  }
  if (section === "mycharts") myChartsControls(right);
  else if (WHOLE_VIEWS.has(state.tab)) {
    const on = state.myCharts.items.includes(state.tab);
    const star = document.createElement("button");
    star.className = `my-star${on ? " on" : ""}`;
    star.textContent = on ? "★ In My charts" : "☆ My charts";
    star.title = on ? "Remove this view from My charts" : "Add this view to My charts";
    star.addEventListener("click", () => toggleMyChart(state.tab));
    right.append(star);
  } else if (PER_ROUND_VIEWS.has(state.tab)) {
    right.insertAdjacentHTML("beforeend", '<span class="hint">☆ in a chart: add it to My charts</span>');
  }
  if (right.children.length) bar.append(right);
  bar.hidden = !bar.children.length;
}

// ---------- quick buttons: the jumpers of the favourite NSA ----------
// The jumpers of the favourite NSA in the competition chosen (any round, a
// training too), grouped by NSA, oldest first; each a small ball in the
// colour of his line (DGW, Compare rounds) with his short name.
// Jumper page: a click opens him (same view). Competition page: a click
// picks him out (others pale) and again puts him back.
function teamOf() {
  if (!state.comp) return [];
  const rounds = state.comp.rounds || [];
  const colors = favouriteColors(rounds);
  const nsaOf = new Map();
  rounds.forEach((r) => (r.jumps || []).filter(isFavourite).forEach((j) => nsaOf.set(j.fis_code, isMyTeam(j) && !state.favNsas.has(j.country) ? "myTeam" : j.country)));
  const nsas = ["myTeam", ...state.favNsas];
  return [...colors.entries()].map(([fis, fav]) => ({ fis, ...fav, nsa: nsaOf.get(fis) }))
    // oldest first: the year, then the date of birth (same year: the older first), then the name
    .sort((a, b) => nsas.indexOf(a.nsa) - nsas.indexOf(b.nsa) || (a.birth ?? 9999) - (b.birth ?? 9999)
                    || (a.dob || "9999").localeCompare(b.dob || "9999") || a.name.localeCompare(b.name));
}

function teamButtons(container, page) {
  const team = teamOf();
  if (page === "competition" && state.teamHighlight.size) {
    const all = document.createElement("button");
    all.textContent = `Show all (${state.teamHighlight.size} compared)`;
    all.title = "Release the jumpers picked out";
    all.addEventListener("click", favFocus.clear);
    container.prepend(all);
  }
  if (!team.length) return;
  const box = document.createElement("div");
  box.className = "team-buttons";
  const current = page === "jumper" ? state.jumper && state.jumper.jumper.fis_code : null;
  let lastNsa = null;
  for (const fav of team) {
    if (lastNsa !== null && fav.nsa !== lastNsa) box.insertAdjacentHTML("beforeend", '<i class="team-gap"></i>');
    lastNsa = fav.nsa;
    const on = page === "jumper" ? fav.fis === current : state.teamHighlight.has(fav.fis);
    const button = document.createElement("button");
    button.className = `team-ball${on ? " on" : ""}`;
    button.style.setProperty("--c", fav.color);
    button.textContent = fav.short || "";
    button.setAttribute("aria-label", fav.name);
    // hover: «Marius SIEBER», the letters of the short name bold (teamTip)
    const hint = page === "jumper" ? "" : on ? "click: show all again" : "click: pick out";
    // a finger has no hover (Safari would take the first tap for it): the name by a long press
    if (TOUCH.matches) button.title = fav.name;
    else button.addEventListener("mouseenter", () => teamTip(button, fav, hint));
    button.addEventListener("mouseleave", () => teamTip(null));
    button.addEventListener("click", () => {
      teamTip(null);
      if (page === "jumper") {
        if (fav.fis !== current) selectJumper(fav.fis);
        return;
      }
      favFocus.toggle(fav.fis);
    });
    box.append(button);
  }
  container.append(box);
  if (page === "jumper") setTimeout(() => prefetchJumpers(team.map((fav) => fav.fis)), 300);
}

// The hover of a quick button: first name and SURNAME, the letters of the
// short name bold (first letter of the first name, first two of the surname).
function teamTip(button, fav, hint) {
  let tip = document.querySelector(".team-tip");
  if (!button) { if (tip) tip.hidden = true; return; }
  if (!tip) {
    tip = document.createElement("div");
    tip.className = "team-tip";
    document.body.append(tip);
  }
  const words = String(fav.name || "").split(/\s+/).filter(Boolean);
  const upper = words.filter((w) => w === w.toUpperCase() && /\p{Lu}/u.test(w));
  const first = words.filter((w) => !upper.includes(w)).join(" ");
  const surname = upper.join(" ");
  const bold = (text, n) => `<b>${escapeHtml(text.slice(0, n))}</b>${escapeHtml(text.slice(n))}`;
  tip.innerHTML = `${first ? `${bold(first, 1)} ` : ""}${bold(surname, 2)}` +
    `${fav.nsa ? ` <small>· ${escapeHtml(fav.nsa)}</small>` : ""}${hint ? `<div class="hint">${hint}</div>` : ""}`;
  tip.hidden = false;
  const box = button.getBoundingClientRect();
  tip.style.top = `${box.bottom + 6}px`;
  tip.style.left = `${Math.max(6, Math.min(box.left + box.width / 2 - tip.offsetWidth / 2, window.innerWidth - tip.offsetWidth - 6))}px`;
}

// ---------- workspace ----------
function disposeCharts() {
  favFocus.hovered = null;
  document.body.classList.remove("has-maximized");
  state.charts.forEach((chart) => chart.dispose());
  state.charts = [];
}

function renderWorkspace() {
  disposeCharts();
  closeFieldTip();
  const workspace = $("#workspace");
  workspace.replaceChildren();
  renderRoundChips();
  // charts in a row of this view: fewer than fit share the width
  const perRow = state.page !== "competition" ? null : TAB_CHARTS[state.tab] ? TAB_CHARTS[state.tab].length
    : state.tab === "gate.round" ? GATE_CHARTS.length : state.tab === "field.round" ? FIELD2_CHARTS.length : null;
  chartSize(perRow);
  // beside the competition picker: the event on the FIS website (sie/api.py fis_event_url)
  const fisUrl = state.page === "competition" && state.comp ? state.comp.fis_url : null;
  $("#fis-link").hidden = !fisUrl;
  if (fisUrl) $("#fis-link").href = fisUrl;
  renderMyTeamToggle();
  const jumperShown = state.page === "jumper" && Boolean(state.jumper);
  const myShown = state.page === "competition" && Boolean(state.comp) && state.tab === "mycharts";
  $("#types").hidden = !(myShown || jumperShown && !["results.ranks", "results.cup", "info", "overview"].includes(state.jumperTab));
  // SJ Ranking › SJP52: the cups filter the competition columns of the opened periods (not the sums)
  const sjpShown = state.page === "rankings" && state.rankingList === "tournament" && tournamentSettings().view === "golf";
  $("#groups").hidden = !(jumperShown || sjpShown);
  // grey where the view takes fixed round types (J_TYPES_USED): a click would do nothing
  const usedTypes = jumperShown && Object.hasOwn(J_TYPES_USED, state.jumperTab) ? J_TYPES_USED[state.jumperTab] : "TPQW";
  document.querySelectorAll("#types .toggle").forEach((b) => {
    b.setAttribute("aria-pressed", !state.hiddenTypes.has(b.dataset.type));
    b.disabled = !usedTypes.includes(b.dataset.type);
    b.title = TYPE_NAMES[b.dataset.type] + (b.disabled ? " (not used in this view)" : "");
    if (myShown) {   // My charts of the competition: on when a round of the type is shown
      const of = state.comp.rounds.filter((r) => r.round_type === b.dataset.type);
      b.disabled = !of.length;
      b.setAttribute("aria-pressed", of.length ? of.some((r) => !state.hiddenRounds.has(r.tab))
        : state.myCharts.rounds.includes(b.dataset.type));
      b.title = TYPE_NAMES[b.dataset.type] + (of.length ? " (saved for My charts)" : " (not in this event)");
    }
  });
  document.querySelectorAll("#groups .toggle").forEach((b) => b.setAttribute("aria-pressed", !state.hiddenGroups.has(b.dataset.group)));
  if (state.page === "jumper") {
    renderJumperPage(workspace);
    return;
  }
  if (state.page === "rankings") {
    renderRankingsPage(workspace);
    return;
  }
  if (state.page === "lists") {
    renderListsPage(workspace);
    return;
  }
  if (state.page === "compare") {
    renderHillCompare(workspace);
    return;
  }
  if (state.page === "admin") {
    renderAdminPage(workspace);
    return;
  }
  if (!state.comp) {
    workspace.innerHTML = '<p class="placeholder">Choose an event.</p>';
    return;
  }
  const round = state.tab.startsWith("results.") && state.comp.rounds.find((r) => r.tab === state.tab.slice(8));
  if (round) renderRoundTab(workspace, round);
  else if (VIEWS[state.tab]) VIEWS[state.tab](workspace);
  else workspace.innerHTML = `<p class="placeholder">${escapeHtml(state.tab)}: not found.</p>`;
}

// The views: «measure.view» and the sections without views.
const VIEWS = {
  "speed.round": (w) => renderChartTab(w, "speed.round"),
  "speed.jumpers": (w) => renderJumperRounds(w, JUMPER_ROUNDS.Speed, true),
  "speed.groups": (w) => renderChartTab(w, "speed.groups"),
  "gate.round": (w) => renderGateTab(w),
  "wind.round": (w) => renderChartTab(w, "wind.round"),
  "wind.compare": (w) => renderFairCheckSection(w),
  "distance.round": (w) => renderChartTab(w, "distance.round"),
  "distance.compare": (w) => renderDistanceV1(w),
  "distance.jumpers": (w) => renderDistanceV2(w),
  "distance.ranking": (w) => renderDistanceV3(w),
  "distance.groups": (w) => renderChartTab(w, "distance.groups"),
  "judges.round": (w) => renderChartTab(w, "judges.round"),
  "judges.compare": (w) => renderDgw3(w, BANDS_JUDGES),
  "judges.jumpers": (w) => renderJumperRounds(w, JUMPER_ROUNDS.Judges, true),
  "points.round": (w) => renderChartTab(w, "points.round"),
  "points.compare": (w) => renderPointsCompared(w),
  "dgw.round": (w) => renderChartTab(w, "dgw.round"),
  "dgw.compare": (w) => { renderDgw3(w); renderDgwCompared(w); renderFairCheckSection(w); },
  "dgw.jumpers": (w) => renderJumperRounds(w, JUMPER_ROUNDS.DGW, true),
  "dgw.ranking": (w) => renderRanking(w, RANKINGS.DGW, true),
  "dgw.groups": (w) => renderChartTab(w, "dgw.groups"),
  "field.all": (w) => renderField1(w),
  "field.round": (w) => renderField2(w),
  info: (w) => renderInfoTab(w),
  team: (w) => renderTeam(w),
  sjelo: (w) => renderSjelo(w),
  course: (w) => renderCourse(w),
  "points.jumpers": (w) => renderDuel(w),
  mycharts: (w) => renderMyCharts(w),
};
// Views with charts per round (a star in each chart) and whole views (a star in the bar).
const PER_ROUND_VIEWS = new Set(["gate.round", "speed.round", "speed.groups", "wind.round", "distance.round",
  "distance.groups", "judges.round", "points.round", "dgw.round", "dgw.groups", "field.round"]);
const WHOLE_VIEWS = new Set(Object.keys(VIEWS).filter((key) => !PER_ROUND_VIEWS.has(key)
  && !["info", "mycharts"].includes(key)));

// «Rounds 7/7» in the title bar (chart tabs only): a list to show or hide rounds.
function renderRoundChips() {
  const shown = state.page === "competition" && Boolean(state.comp) && !state.tab.startsWith("results.")
    && state.tab !== "info";
  $("#rounds").hidden = !shown;
  if (!shown) { $("#rounds-panel").hidden = true; return; }
  const rounds = state.comp.rounds;
  const visible = rounds.filter((r) => !state.hiddenRounds.has(r.tab)).length;
  $("#rounds-label").textContent = `Rounds ${visible}/${rounds.length}`;
  // T, P, Q, C (the types present): all rounds of the type on / off
  const types = $("#rounds-types");
  types.replaceChildren();
  for (const t of ["T", "P", "Q", "W"].filter((type) => rounds.some((r) => r.round_type === type))) {
    const of = rounds.filter((r) => r.round_type === t);
    const anyOn = of.some((r) => !state.hiddenRounds.has(r.tab));
    const button = document.createElement("button");
    button.textContent = TYPE_LETTER[t];
    button.title = `${TYPE_NAMES[t]}: all on / off`;
    button.classList.toggle("on", anyOn);
    button.addEventListener("click", () => {
      of.forEach((r) => (anyOn ? state.hiddenRounds.add(r.tab) : state.hiddenRounds.delete(r.tab)));
      renderWorkspace();
    });
    types.append(button);
  }
  types.hidden = !types.children.length;
  const list = $("#rounds-list");
  list.replaceChildren();
  for (const r of rounds) {
    const li = document.createElement("li");
    li.textContent = r.tab;
    li.title = `${r.label} · ${r.date || ""}`;
    li.classList.toggle("off", state.hiddenRounds.has(r.tab));
    li.addEventListener("click", () => {
      if (state.hiddenRounds.has(r.tab)) state.hiddenRounds.delete(r.tab);
      else state.hiddenRounds.add(r.tab);
      renderWorkspace();
    });
    list.append(li);
  }
}

// Favourite NSAs: star beside the settings (empty: none, full: at least one); the
// list shows the NSAs of the competition and the chosen ones, click toggles.
function renderFavourites() {
  const star = $("#fav-button");
  const favs = [...state.favNsas].sort();
  const team = state.myTeam.on && state.myTeam.members.length > 0;
  star.textContent = favs.length || team ? "\u2605" : "\u2606";
  star.classList.toggle("on", favs.length > 0 || team);
  star.title = `Favourite NSA: ${[team ? "myTeam" : "", ...favs].filter(Boolean).join(", ") || "none"}`;
  renderMyTeamBox();
  renderMyTeamToggle();
  const nsas = new Set(state.favNsas);
  if (state.page === "jumper" && state.jumpers) state.jumpers.forEach((p) => p.nsa && nsas.add(p.nsa));
  else if (state.comp) state.comp.rounds.forEach((r) => r.jumps.forEach((j) => j.country && nsas.add(j.country)));
  const list = $("#fav-list");
  list.replaceChildren();
  for (const nsa of [...nsas].sort()) {
    const li = document.createElement("li");
    li.classList.toggle("on", state.favNsas.has(nsa));
    li.innerHTML = (state.flags.has(nsa) ? `<i style="background-image:url('/flags/${nsa}.svg')"></i>` : "<i></i>") +
      escapeHtml(nsa);
    li.addEventListener("click", () => {
      if (state.favNsas.has(nsa)) state.favNsas.delete(nsa); else state.favNsas.add(nsa);
      saveSettings();
      favouritesChanged();
    });
    list.append(li);
  }
}

// A jumper name as a link to his page (as in Lists); the click: one handler for the whole page (jumperLinkClicks)
function jumperLink(fis, html) {
  return fis ? `<a href="#jumper=${fis}" data-jumper="${fis}">${html}</a>` : html;
}

// Lists: the bars and the head above a wide table move with the sideways scroll of the workspace (stay in place);
// sticky would stop at the width of the section
const HOLD_LEFT = "section.ranking > .rk-head, section.ranking > .sj-view > .rk-head";
function holdHeads() {
  const workspace = $("#workspace");
  const place = () => {
    const x = workspace.scrollLeft;
    workspace.querySelectorAll(HOLD_LEFT).forEach((el) => {
      el.classList.add("hold-left");
      el.style.transform = x ? `translateX(${x}px)` : "";
    });
  };
  workspace.addEventListener("scroll", place, { passive: true });
  new MutationObserver(place).observe(workspace, { childList: true, subtree: true });
}

function jumperLinkClicks() {
  document.addEventListener("click", async (event) => {
    const link = event.target.closest && event.target.closest("a[data-jumper]");
    // handled by the page itself (Lists), or opened in a new tab (Ctrl/middle click)
    if (!link || event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.button) return;
    event.preventDefault();
    await selectJumper(Number(link.dataset.jumper));
    await setPage("jumper");
  });
}

// ---------- myTeam: own jumpers, chosen like an NSA (star panel), added on the jumper page ----------
function cleanMyTeam(saved) {
  const members = (saved.members || []).filter((m) => m && Number.isInteger(m.fis))
    .map((m) => ({ fis: m.fis, name: String(m.name || m.fis), nsa: String(m.nsa || "") }));
  return { on: Boolean(saved.on), members: [...new Map(members.map((m) => [m.fis, m])).values()] };
}

async function saveMyTeam() {
  saveSettings();   // the browser copy (also without a login)
  if (state.myStored !== "server") return;
  try {
    await getJson("/api/prefs", { method: "POST", headers: { "Content-Type": "application/json" },
                                  body: JSON.stringify({ key: "myteam", value: state.myTeam }) });
  } catch (error) {
    toast(`myTeam could not be saved on the server: ${error.message}`);
  }
}

// after a change of the favourites: the quick buttons (tab bar) and the page
function favouritesChanged() {
  renderFavourites();
  if (state.page === "competition" && state.comp) renderSubtabs();
  else if (state.page === "jumper" && state.jumper) renderJumperTabs();
  renderWorkspace();
}

function myTeamChanged() {
  saveMyTeam();
  favouritesChanged();
}

const personName = (p) => `${p.surname || ""} ${p.firstname || ""}`.replace(/\s+/g, " ").trim() || String(p.fis_code);

function toggleMyTeamMember(person) {
  const members = state.myTeam.members;
  const at = members.findIndex((m) => m.fis === person.fis_code);
  if (at >= 0) members.splice(at, 1);
  else {
    members.push({ fis: person.fis_code, name: personName(person), nsa: person.nsa || "" });
    state.myTeam.on = true;   // adding a jumper: myTeam shown
  }
  myTeamChanged();
}

// Star panel: myTeam on top (purple flag, on/off like an NSA), «Edit»: the members (× removes) and a search to add
function renderMyTeamBox() {
  const box = $("#myteam-box");
  if (!box) return;
  const { on, members } = state.myTeam;
  box.innerHTML = `<div class="mt-on${on ? " on" : ""}"><i class="myteam-dot"></i>myTeam<small>${members.length}</small></div>` +
    `<button class="mt-edit">${state.myTeamEdit ? "Done" : "Edit…"}</button>` +
    (state.myTeamEdit
      ? `<ul class="mt-members">${members.map((m) => `<li data-fis="${m.fis}">${escapeHtml(m.nsa)} ${escapeHtml(m.name)}` +
          `<button title="Remove from myTeam">×</button></li>`).join("") || "<li>no jumper yet</li>"}</ul>` +
        '<input type="search" placeholder="Add: name or FIS code"><ul class="mt-found"></ul>'
      : "");
  box.querySelector(".mt-on").addEventListener("click", () => {
    if (!members.length) { state.myTeamEdit = true; renderMyTeamBox(); return; }
    state.myTeam.on = !on;
    myTeamChanged();
  });
  box.querySelector(".mt-edit").addEventListener("click", () => { state.myTeamEdit = !state.myTeamEdit; renderMyTeamBox(); });
  box.querySelectorAll(".mt-members li[data-fis] button").forEach((button) => button.addEventListener("click", () => {
    const fis = Number(button.parentElement.dataset.fis);
    state.myTeam.members = members.filter((m) => m.fis !== fis);
    myTeamChanged();
  }));
  const input = box.querySelector("input");
  if (!input) return;
  const found = box.querySelector(".mt-found");
  // the jumper list comes with the jumper page: from a competition page load it here (else the search finds nobody)
  if (!state.jumpers && !state.jumpersLoading) {
    state.jumpersLoading = getJson("/api/jumpers")
      .then((data) => { state.jumpers = data.jumpers; })
      .catch((error) => toast(`Jumpers could not be loaded: ${error.message}`))
      .finally(() => {
        state.jumpersLoading = null;
        const now = $("#myteam-box input");
        if (now && now.value) now.dispatchEvent(new Event("input"));
      });
  }
  input.addEventListener("input", () => {
    if (!state.jumpers) { found.innerHTML = "<li>loading the jumpers …</li>"; return; }
    const words = input.value.toLowerCase().split(/\s+/).filter(Boolean);
    const have = new Set(members.map((m) => m.fis));
    const hits = words.length ? (state.jumpers || []).filter((p) => !have.has(p.fis_code) &&
      words.every((w) => `${p.fis_code} ${p.nsa || ""} ${personName(p)}`.toLowerCase().includes(w))).slice(0, 12) : [];
    found.innerHTML = hits.map((p) => `<li data-fis="${p.fis_code}">${escapeHtml(p.nsa || "")} ${escapeHtml(personName(p))}` +
      ` <small>${p.gender || ""} ${p.birth_year || ""}</small></li>`).join("");
    found.querySelectorAll("li").forEach((li) => li.addEventListener("click", () => {
      const person = hits.find((p) => p.fis_code === Number(li.dataset.fis));
      if (person) toggleMyTeamMember(person);
      setTimeout(() => { const next = $("#myteam-box input"); if (next) next.focus(); });
    }));
  });
}

// Header, right of the jumper picker: «+ myTeam» / «✓ myTeam»
function renderMyTeamToggle() {
  const button = $("#myteam-toggle");
  if (!button) return;
  const person = state.page === "jumper" && state.jumper ? state.jumper.jumper : null;
  button.hidden = !person;
  if (!person) return;
  const member = state.myTeam.members.some((m) => m.fis === person.fis_code);
  button.classList.toggle("on", member);
  button.innerHTML = `<i class="myteam-dot"${member ? "" : ' style="opacity:.35"'}></i>${member ? "✓" : "+"} myTeam`;
  button.title = member ? "In myTeam: click to remove" : "Add to myTeam";
  button.onclick = () => toggleMyTeamMember(person);
}

function setRounds(which) {
  state.hiddenRounds = new Set(state.comp.rounds
    .filter((r) => (which === "none") || (which === "comp" && r.round_type !== "W"))
    .map((r) => r.tab));
  renderWorkspace();
}

// ---------- points: colours, spheres, symbols ----------
function gateColor(gate) {
  if (gate === null || gate === undefined) return "#bbbbbb";
  return GATE_COLORS[((Math.round(gate) % 10) + 10) % 10];
}

function mix(color, other, share) {
  const parse = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const [a, b] = [parse(color), parse(other)];
  return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * share)).join(",")})`;
}

function sphere(color) {
  return new echarts.graphic.RadialGradient(0.35, 0.3, 0.75, [
    { offset: 0, color: mix(color, "#ffffff", 0.75) },
    { offset: 0.45, color },
    { offset: 1, color: mix(color, "#000000", 0.5) },
  ]);
}

// myTeam: own jumpers, a favourite like an NSA; a favourite NSA wins (its flag), else the purple flag
const myTeamSet = () => new Set(state.myTeam.on ? state.myTeam.members.map((m) => m.fis) : []);
let MYTEAM_CACHE = { key: null, set: new Set() };
function inMyTeam(fis) {
  const key = state.myTeam.on ? state.myTeam.members.map((m) => m.fis).join(",") : "";
  if (MYTEAM_CACHE.key !== key) MYTEAM_CACHE = { key, set: myTeamSet() };
  return MYTEAM_CACHE.set.has(fis);
}
// myTeam: his flag with a thin purple ring (also within a favourite NSA)
const isMyTeam = (jump) => inMyTeam(jump.fis_code);

function isFavourite(jump) {
  return state.favNsas.has(jump.country) || isMyTeam(jump);
}

function hasFlag(jump) {
  return isFavourite(jump) && (state.flags.has(jump.country) || isMyTeam(jump));
}

// myTeam without a flag of his NSA: a purple disc with a white rim
const MYTEAM_COLOR = "#8e3fbf";
const MYTEAM_FLAG = "image://data:image/svg+xml;base64," + btoa('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20">' +
  `<circle cx="10" cy="10" r="9" fill="${MYTEAM_COLOR}" stroke="#fff" stroke-width="1.6"/></svg>`);
// ring: the purple ring on the flag itself (charts without the gate ball behind the flag); else the plain flag and the
// purple ring goes around the gate ball (flagRing)
function flagSymbol(jump, ring = false) {
  if (!isMyTeam(jump)) return `image:///flags/${jump.country}.svg`;
  if (!state.flags.has(jump.country)) return MYTEAM_FLAG;
  return `image:///flags/${jump.country}.svg${ring ? "?myteam=1" : ""}`;
}

const COACH_COLORS = { true: "#138a36", false: FAVOURITE, null: "#8c8c8c" };

// Gate drawn: the gate jumped, NPS and DSQ (no gate) at the jury gate of the moment.
function shownGate(jump) {
  return jump.gate ?? jump.gate_now;
}

// My charts «All rounds»: the colour and the round of each jump (else gate colour).
let POINT_OVERRIDE = null;

function point(jump, round, value) {
  if (POINT_OVERRIDE) round = POINT_OVERRIDE.roundOf.get(jump) || round;
  const color = POINT_OVERRIDE ? POINT_OVERRIDE.colorOf.get(jump) || "#999" : gateColor(shownGate(jump));
  const item = { value, jump, round, symbol: "circle", symbolSize: 12,
                 itemStyle: { color: sphere(color), borderColor: "#333", borderWidth: 0.6 } };
  const card = jumpCard(jump, round);
  if (card) {
    item.symbol = "roundRect";
    item.symbolSize = [10, 14];
    item.itemStyle = { color: CARD_FILL[card], borderColor: "#333", borderWidth: 0.8,
      shadowBlur: 2, shadowColor: "rgba(0,0,0,0.35)", shadowOffsetY: 1 };
  } else if (STATUS_MARK[jump.status]) {
    item.symbol = STATUS_MARK[jump.status].symbol;
    item.symbolSize = STATUS_MARK[jump.status].size;
    item.itemStyle = statusStyle(jump.status);
  } else if (hasFlag(jump)) {
    item.symbol = flagSymbol(jump);
    item.symbolSize = 13;
    item.itemStyle = {};
  }
  if (!hasFlag(jump) && isFavourite(jump) && !NOT_JUMPED.includes(jump.status)) {
    item.itemStyle.color = sphere(FAVOURITE);   // favourite NSA without flag
  }
  if (isFavourite(jump)) {
    item.label = { show: true, formatter: jump.short, position: "top", rotate: 90, align: "left",
                   verticalAlign: "middle", distance: 7, color: FAVOURITE, fontSize: 11 };
  }
  return teamStyle(item, jump);
}

// Quick buttons (competition page): the jumpers picked stand out, all others pale.
function teamStyle(item, jump) {
  if (!state.teamHighlight.size || state.page !== "competition") return item;
  if (state.teamHighlight.has(jump.fis_code)) {
    item.symbolSize = (item.symbolSize || 12) + 4;
    item.z = 10;
    if (item.label) item.label = { ...item.label, fontWeight: 700, fontSize: 12 };
  } else {
    item.itemStyle = { ...item.itemStyle, opacity: 0.18 };
    if (item.label) item.label = { ...item.label, show: false };
  }
  return item;
}

// Behind a flag: a ring in the gate colour.
function flagRing(jump, round, value) {
  if (POINT_OVERRIDE) round = POINT_OVERRIDE.roundOf.get(jump) || round;
  const color = POINT_OVERRIDE ? POINT_OVERRIDE.colorOf.get(jump) || "#999" : gateColor(shownGate(jump));
  return teamStyle({ value, jump, round, symbol: "circle", symbolSize: 18,
                     itemStyle: { color: sphere(color), borderColor: "#333", borderWidth: 0.6 } }, jump);
}

// Rings tight around the ball (the gate ball behind a flag, else the point): coach request dotted (green successful,
// >= HS 95 %, red not, grey unknown); myTeam black dashed, 6 dashes, twice as wide; both: dashes alternately black and
// the coach colour (two dashed rings, the second shifted by one dash).
const RING_COLOR = "#000";
function jumpRings(jump, round, value) {
  if (POINT_OVERRIDE) round = POINT_OVERRIDE.roundOf.get(jump) || round;
  const team = isMyTeam(jump);
  const coach = Boolean(jump.coach_gate);
  if (!team && !coach) return [];
  const base = hasFlag(jump) ? 18 : 12;
  const width = team ? 3.2 : 2;
  const step = Math.PI * (base + width) / 6;   // 6 dashes around
  const ring = (color, type, offset = 0) => teamStyle({ value, jump, round, symbol: "circle", symbolSize: base + width,
    itemStyle: { color: "rgba(0,0,0,0)", borderColor: color, borderWidth: width, borderType: type, borderDashOffset: offset } }, jump);
  const coachColor = COACH_COLORS[jump.coach_success === undefined ? null : jump.coach_success];
  if (team && coach) return [ring(RING_COLOR, [step / 2, step / 2]), ring(coachColor, [step / 2, step / 2], step / 2)];
  if (team) return [ring(RING_COLOR, [step * 0.62, step * 0.38])];
  return [ring(coachColor, "dotted")];
}

function scatterSeries(items, round, valueOf) {
  const jumped = items.filter((j) => !NOT_JUMPED.includes(j.status));
  return [
    { type: "scatter", z: 2, data: jumped.filter(hasFlag).map((j) => flagRing(j, round, valueOf(j))) },
    { type: "scatter", z: 3, data: items.map((j) => point(j, round, valueOf(j))) },
    { type: "scatter", z: 4, silent: true,
      data: jumped.flatMap((j) => jumpRings(j, round, valueOf(j))) },
  ];
}

// ---------- tooltip ----------
function fmt(value, digits = 1) {
  return value === null || value === undefined ? "" : Number(value).toFixed(digits);
}

function rankText(rank, of) {
  if (rank === null || rank === undefined) return "";
  return of ? `${escapeHtml(rank)}<span class="of">/${escapeHtml(of)}</span>` : `${escapeHtml(rank)}.`;
}

// «8/48» as HTML: the rank (bold in a competition round), «/48» normal and smaller
function rankHtml(text, bold = false) {
  const [rank, of] = String(text).split("/");
  const number = bold ? `<b>${escapeHtml(rank)}</b>` : escapeHtml(rank);
  return of === undefined ? number : `${number}<span class="of">/${escapeHtml(of)}</span>`;
}

function nsaText(jump) {
  return jump.country && jump.country !== jump.nsa ? `${jump.nsa} (${jump.country})` : (jump.nsa || "");
}

// head: rows on top instead of name and start (jumper page: event, round, the
// value of the chart); hill: of the event (jumper page) or of the competition.
function tooltip(jump, round, hill = null, head = null) {
  hill = hill || (state.comp && state.comp.hill) || {};
  const rows = [];
  const row = (label, pts = "", rank = "", cls = "") =>
    rows.push(`<tr class="${cls}"><td>${label}</td><td class="pts">${pts}</td><td class="rank">${rank}</td></tr>`);

  if (jump.speed !== null) row(`Speed ${fmt(jump.speed)} km/h`, "", rankText(jump.speed_gate_rank, jump.speed_gate_rank_of));
  if (jump.speed_dev !== null && jump.speed_dev !== undefined) {   // the speed less the gate trend of the competition
    row(`<span class="muted">Speed ± gate trend ${jump.speed_dev > 0 ? "+" : jump.speed_dev < 0 ? "−" : ""}` +
        `${fmt(Math.abs(jump.speed_dev), 2)} km/h</span>`);
  }
  if (jump.coach_gate && jump.gate_jury !== null) {
    row(`Gate ${jump.gate_jury} (Jury)`, fmt(jump.jury_gate_pts));
    const missed = jump.coach_missed !== undefined && jump.coach_missed !== null
      ? ` <span class="red">${fmt(jump.coach_missed)}</span>` : "";
    const pts = jump.coach_success ? `<span class="green">${fmt(jump.coach_pts)}</span>` : fmt(jump.coach_pts);
    row(`Gate ${jump.gate} (Coach Request${missed})`, pts, "", "bold");
  } else if (jump.gate !== null) {
    const hasGatePoints = Object.keys(round.gate_points || {}).length > 0;
    row(`Gate ${jump.gate}`, fmt(jump.gate_pts ?? (hasGatePoints ? 0 : null)));
  }
  if (jump.wind !== null || jump.wpts !== null) {
    row(`Wind ${fmt(jump.wind, 2)} m/s`, fmt(jump.wpts), rankText(jump.wind_rank, jump.wind_rank_of));
  }
  if (jump.distance !== null) {
    const share = hill.hs ? ` (${fmt(jump.distance / hill.hs * 100)}%)` : "";
    row(`Distance ${fmt(jump.distance)} m${share}`, fmt(jump.dpts), rankText(jump.distance_gate_rank, jump.distance_gate_rank_of));
  }
  if (jump.jpts !== null) {
    // marks low to high; with 5 judges the lowest and highest grey (not counted)
    const marks = [jump.j_a, jump.j_b, jump.j_c, jump.j_d, jump.j_e]
      .filter((v) => v !== null && v !== undefined).sort((a, b) => a - b);
    const judges = marks.map((v, i) => (marks.length === 5 && (i === 0 || i === 4)
      ? `<span class="dropped">${fmt(v)}</span>` : fmt(v))).join(" ");
    row(`Judges <span class="judges">${judges}</span>`, fmt(jump.jpts), rankText(jump.jury_rank, jump.jury_rank_of));
  }
  if (jump.rpts !== null) row("Roundpoints", fmt(jump.rpts), rankText(jump.round_rank ?? jump.rpts_rank, jump.rpts_rank_of), "total");
  if (jump.dgw !== null) {
    rows.push('<tr class="gap"><td colspan="3"></td></tr>');
    row("DGW", fmt(jump.dgw), rankText(jump.dgw_rank, jump.dgw_rank_of));
  }
  // the corrected distances of the charts (m): without the wind, without the gate
  if (jump.dg !== null && jump.dg !== undefined) row('<span class="muted">Distance + gate</span>', `<span class="muted">${fmt(jump.dg)}</span>`);
  if (jump.dw !== null && jump.dw !== undefined) row('<span class="muted">Distance ± wind</span>', `<span class="muted">${fmt(jump.dw)}</span>`);
  if (jump.status) row(escapeHtml(jump.status), escapeHtml(jump.dsq_reason || ""), "", "status");

  const start = `Start ${jump.order ?? "–"} (start list ${jump.start_order ?? "–"}) · Bib ${escapeHtml(jump.bib ?? "–")}`;
  return `<table class="tip">` + (head ||
    `<tr class="head"><td colspan="3"><b>${escapeHtml(jump.name_pdf)}</b> ${escapeHtml(nsaText(jump))}</td></tr>` +
    `<tr><td colspan="3">${start}</td></tr>`) + `${rows.join("")}</table>`;
}

// ---------- charts ----------
// Chart size from the window: 3 per row, 3 rows per screen (at least 470 x 220).
// One round per row. The wheel zooms both axes around the mouse pointer; labels
// and grid lines only on whole steps (gates, start order 1, speed 0.5 km/h).

const QUANTITIES = {
  order:    { name: "Start order", value: (j) => j.order, step: 1 },
  gate:     { name: "Gate", value: (j) => shownGate(j), step: 1, fixed: true },
  speed:    { name: "Speed [km/h]", value: (j) => j.speed, step: 0.5, fixed: true },
  tas:      { name: "True Air Speed (TAS) [km/h]", value: (j) => j.tas, step: 1 },
  distance: { name: "Distance [m]", value: (j) => j.distance, step: 5 },
  wind:     { name: "Wind [m/s]", value: (j) => j.wind, step: 0.5 },
  dg:       { name: "Distance + Gate [m]", value: (j) => j.dg, step: 5 },
  dw:       { name: "Distance ± wind [m]", value: (j) => j.dw, step: 5 },
  dgw:      { name: "DGW [m]", value: (j) => j.dgw, step: 5 },
  jpts:     { name: "Judges points", value: (j) => j.jpts, step: 1 },
  rpts:     { name: "Round points", value: (j) => j.rpts, step: 5 },
};

// Charts of the tabs: [x, y, options] per chart of a round.
// trend: trend line, slope / unit: its slope written in the chart (y per x);
// sigma: σ of the change from jump to jump (unit); median: per category.
// The charts of the views per round: [x, y, options]; all: an aggregate of all
// rounds makes sense (My charts: «All rounds» before 01T).
const TAB_CHARTS = {
  "speed.round": [["order", "speed", { connect: "gate" }], ["speed", "wind", { all: true }],
                  ["speed", "distance", { trend: true, slope: "Distance/Speed", unit: "m per km/h" }],
                  ["tas", "wind", { trend: true, slope: "Wind/TAS", unit: "m/s per km/h", all: true }]],
  "speed.groups": [["group", "nsa", { all: true }], ["group", "ski", { all: true }]],
  "wind.round": [["order", "wind", { connect: true, sigma: "m/s" }],
                 ["distance", "wind", { trend: true, inverse: true, slope: "Distance/Wind", unit: "m per m/s" }],
                 ["dg", "wind", { trend: true, inverse: true, slope: "(D+G)/Wind", unit: "m per m/s", all: true }]],
  "distance.round": [["order", "distance", { connect: true }], ["points", "lines"],
                     ["dw", "speed", { trend: true, inverse: true, slope: "(D±W)/Speed", unit: "m per km/h", bands: "x", all: true }]],
  "distance.groups": [["distance", "nsa", { median: true }], ["distance", "year", { median: true }]],
  "dgw.round": [["order", "dgw"], ["dgw", "wind", { trend: true, inverse: true, slope: "DGW/Wind", unit: "m per m/s", all: true }]],
  "dgw.groups": [["dgw", "nsa", { median: true, bands: "x", all: true }],
                 ["dgw", "year", { trend: true, slope: "DGW/Age", unit: "m per year older", bands: "x", all: true }],
                 ["dgw", "ski", { median: true, bands: "x", all: true }]],
  "points.round": [["order", "rpts"]],
  "judges.round": [["order", "jpts"],
                   ["distance", "jpts", { trend: true, slope: "Judges/Distance", unit: "points per m", all: true }],
                   ["wind", "jpts", { trend: true, slope: "Judges/Wind", unit: "points per m/s", all: true }]],
};

const TITLE_HEIGHT = 30;   // round title above a row of charts
const ROW_GAP = 14;

// 3 x 3 charts per screen on a large screen, 2 x 2 on a laptop (14" at 175 %:
// about 1650 x 1030 CSS pixels); the third chart of a row: scroll sideways.
// Charts in 16:10; per row 2 (laptop) or 3 (large screen) plus a third of
// the next one, so a chart further right is seen. A row with fewer charts
// than that: the charts share the width (perRow, at most 16:10 in the height).
function chartSize(perRow) {
  const workspace = $("#workspace");
  const free = workspace.clientWidth - 32;
  const columns = (free >= 1800 ? 3 : 2) + 0.35;
  let width = Math.max(420, Math.floor((free - Math.floor(columns) * 10) / columns));
  if (perRow && perRow <= columns) width = Math.max(420, Math.floor((free - (perRow - 1) * 10) / perRow));
  let height = Math.round(width / 1.6);
  if (phone() && workspace.clientWidth < 600) {   // upright: one chart, a bit of the next one, less flat
    const full = workspace.clientWidth - 16;
    width = perRow === 1 ? full : full - 24;
    height = Math.round(width / 1.3);
  }
  workspace.style.setProperty("--chart-width", `${width}px`);
  workspace.style.setProperty("--chart-height", `${Math.min(height, Math.max(260, workspace.clientHeight - 90))}px`);
}

// A label only on whole steps (16.296 or 90.417 at the edge of a zoom: none).
function stepLabel(step, text = (v) => String(v)) {
  return (value) => (Math.abs(value / step - Math.round(value / step)) < 1e-6 ? text(value) : "");
}

function baseOption(xName, yName) {
  return {
    animation: false,
    grid: { left: 48, right: 16, top: 28, bottom: 38 },
    tooltip: { trigger: "item", borderColor: "#e06666", padding: [6, 10],
               formatter: (p) => (p.data && p.data.tip ? p.data.tip
                 : p.data && p.data.jump ? tooltip(p.data.jump, p.data.round) : "") },
    // axis lines at the edge of the chart, never on the 0 of the other axis
    // (else a line through the first row of NSA, year … charts)
    xAxis: { type: "value", name: xName, nameLocation: "middle", nameGap: 24, axisLine: { onZero: false },
             nameTextStyle: { fontWeight: 600, fontSize: 11 }, axisLabel: { fontSize: 10 } },
    yAxis: { type: "value", name: yName, nameLocation: "middle", nameGap: 34, axisLine: { onZero: false },
             nameTextStyle: { fontWeight: 600, fontSize: 11 }, axisLabel: { fontSize: 10 } },
    dataZoom: [{ type: "inside", xAxisIndex: 0, filterMode: "none" },
               { type: "inside", yAxisIndex: 0, filterMode: "none" }],
    toolbox: { right: 4, top: 0, itemSize: 12,
               feature: { restore: { title: "Reset zoom" }, saveAsImage: { title: "Save as PNG" } } },
  };
}

// Grid on whole steps: a fixed step (gate 1, speed 0.5) or at least the step.
function stepAxis(axis, step, fixed, text) {
  axis.minInterval = step;
  if (fixed) axis.maxInterval = step;
  axis.axisLabel = { ...(axis.axisLabel || {}), formatter: stepLabel(step, text) };
}

// Axis range on whole steps around the values (one step of space on each side).
function stepRange(values, step) {
  const shown = values.filter((v) => v !== null && v !== undefined);
  if (!shown.length) return [0, step];
  const low = Math.floor(Math.min(...shown) / step + 1e-9) * step;
  const high = Math.ceil(Math.max(...shown) / step - 1e-9) * step;
  return [low - step, high + step];
}

// The axis ends on whole divisions (wind -2 .. 4, not .. 3.5): the step
// ECharts takes for 5 divisions (1, 2, 3, 5 × 10^n, at least minInterval),
// min and max widened to it.
function niceStep(value) {
  const power = 10 ** Math.floor(Math.log10(value));
  const f = value / power;
  return (f < 1.5 ? 1 : f < 2.5 ? 2 : f < 4 ? 3 : f < 7 ? 5 : 10) * power;
}

function alignAxis(axis) {
  if (typeof axis.min !== "number" || typeof axis.max !== "number" || axis.max <= axis.min) return;
  let [min, max] = [axis.min, axis.max];
  let step = null;
  for (let i = 0; i < 6; i++) {   // until min, max and the step fit together
    step = Math.max(axis.minInterval || 0, niceStep((max - min) / 5));
    // only a little below 0 (the space of stepRange): from 0 (round points 0, 30 … 150)
    const low = min < 0 && min > -step / 2 ? 0 : min;
    const next = [Math.floor(low / step + 1e-9) * step, Math.ceil(max / step - 1e-9) * step]
      .map((v) => Math.round(v * 100) / 100);
    if (next[0] === min && next[1] === max) break;
    [min, max] = next;
  }
  Object.assign(axis, { min, max, interval: step });
  axis.axisLabel = { ...(axis.axisLabel || {}), showMinLabel: true, showMaxLabel: true };
}

// Click on a ball: its tooltip stays (several possible); click on it closes it.
// Tooltips of all charts: in the page (not cut off by the chart or the
// workspace), beside the mouse and always inside the window.
function tooltipInWindow(option, element) {
  if (!option.tooltip) return;
  option.tooltip.appendTo = "body";
  delete option.tooltip.confine;
  option.tooltip.position = (point, params, dom, rect, size) => {
    const area = element.getBoundingClientRect();
    const [width, height] = size.contentSize;
    let left = area.left + point[0] + 16;
    if (left + width > document.documentElement.clientWidth - 6) left = area.left + point[0] - width - 16;
    let top = area.top + point[1] - height / 2;
    top = Math.max(6, Math.min(top, window.innerHeight - height - 6));
    return [Math.max(6, left) - area.left, top - area.top];
  };
}

// All jumps (balls) lying where the pointer is (within 3 px of the one under
// it): their tooltips side by side, one column per jump.
function itemsAt(chart, params) {
  if (!Array.isArray(params.value)) return [params.data];
  const at = chart.convertToPixel({ seriesIndex: params.seriesIndex }, params.value);
  if (!at) return [params.data];
  const found = [];
  (chart.getOption().series || []).forEach((series, index) => {
    if (series.type !== "scatter") return;
    (series.data || []).forEach((item) => {
      if (!item || !(item.jump || item.tip) || !Array.isArray(item.value)) return;
      const px = chart.convertToPixel({ seriesIndex: index }, item.value);
      // the same jump only once (the favourite marker lies on its ball; getOption gives copies)
      const key = jumpKey(item);
      if (px && Math.abs(px[0] - at[0]) <= 3 && Math.abs(px[1] - at[1]) <= 3
          && !found.some((f) => f === item || (key && jumpKey(f) === key))) found.push(item);
    });
  });
  return found.length ? found : [params.data];
}

function jumpKey(item) {
  const j = item && item.jump;
  if (!j) return null;
  const r = item.round || {};
  return `${r.round_id ?? r.tab ?? r.label ?? ""}|${j.fis_code ?? j.name ?? ""}|${j.bib ?? ""}`;
}

// withRound: the round on top also for one jump (charts of all rounds)
function multiTip(items, one, withRound = false) {
  if (items.length < 2) {
    const item = items[0];
    return withRound && item && item.round && !item.tip
      ? `<div class="round">${item.round.tab} ${escapeHtml(item.round.label)}</div>${one(item)}` : one(item);
  }
  return `<div class="tip-multi">${items.map((item) => `<div>${item.tip || !item.round ? one(item)
    : `<div class="round">${item.round.tab} ${escapeHtml(item.round.label)}</div>${one(item)}`}</div>`).join("")}</div>`;
}

function pinOnClick(chart, element) {
  chart.on("click", (params) => {
    if (touchUi()) return;   // the tooltip stays until the next touch
    if (chart.noPin || (chart.favPaint && !chart.pinClicks)) return;   // Compare rounds, Field: a click picks (favSelect, fieldSelect)
    if (!params.data || !(params.data.jump || params.data.tip)) return;
    const workspace = $("#workspace");
    const box = document.createElement("div");
    box.className = "pinned-tip";
    box.title = "Click to close";
    box.innerHTML = multiTip(itemsAt(chart, params), (data) => data.tip
      || `<div class="round">${data.round.tab} ${data.round.label}</div>` + tooltip(data.jump, data.round));
    const area = element.getBoundingClientRect();
    const frame = workspace.getBoundingClientRect();
    box.style.left = `${area.left - frame.left + params.event.offsetX + 14}px`;
    box.style.top = `${area.top - frame.top + workspace.scrollTop + params.event.offsetY + 14}px`;
    box.addEventListener("click", () => box.remove());
    workspace.append(box);
    const overflow = box.getBoundingClientRect().right - frame.right + 8;
    if (overflow > 0) box.style.left = `${parseFloat(box.style.left) - overflow}px`;
  });
}

// Double-click on a chart: full window; again (or Escape): back to normal.
function toggleMaximized(element) {
  const on = element.classList.toggle("maximized");
  document.body.classList.toggle("has-maximized", on);
  const chart = echarts.getInstanceByDom(element);
  if (chart) chart.resize();
  element.querySelector(":scope > .chart-big")?.showState();
  phoneLayer(on ? () => { if (element.classList.contains("maximized")) { toggleMaximized(element); if (element.redraw) element.redraw(); } } : null);
}

document.addEventListener("keydown", (event) => {
  const open = document.querySelector(".chart.maximized, .fair-chart.maximized, .hill-profile.maximized, .tm-hist-chart.maximized, .golf-points-chart.maximized, .golf-chart.maximized, .jov-chart.maximized");
  if (event.key === "Escape" && open) {
    toggleMaximized(open);
    if (open.redraw) open.redraw();
  }
});

// ---------- zoom with the wheel / touchpad ----------
// ECharts zooms a fixed step per wheel event: on a touchpad a small pinch is
// already full zoom. Here the zoom follows the size of the movement (finer).
// Zooming in first cuts the empty space, the balls stay in the window: both
// axes until one of them is filled by the balls, then only the other one until
// it is filled too; only then around the pointer in both directions. Zooming
// out: around the pointer, at most to the full scale (the same for all rounds).
// Charts zoomed only sideways (lists): see listLike in wheelZoom.
const WHEEL_STEP = 0.0015;   // mouse wheel / two-finger scroll, per pixel
const PINCH_STEP = 0.01;     // touchpad pinch (wheel with ctrlKey), per pixel

// The inside dataZooms of the option: wheel off (done here), [{ index, dim }].
function ownWheelZoom(option) {
  const axes = [];
  (option.dataZoom || []).forEach((zoom, index) => {
    if (zoom.type !== "inside") return;
    zoom.zoomOnMouseWheel = false;
    zoom.moveOnMouseWheel = false;
    if (zoom.xAxisIndex !== undefined) axes.push({ index, dim: 0 });
    else if (zoom.yAxisIndex !== undefined) axes.push({ index, dim: 1 });
  });
  return axes;
}

// Values of the scatter points (balls, diamonds …) per dimension: [min, max].
function scatterExtent(option, dim) {
  const values = (option.series || []).filter((s) => s.type === "scatter").flatMap((s) => (s.data || [])
    .map((d) => (Array.isArray(d) ? d : d && d.value)).filter(Array.isArray).map((v) => v[dim]))
    .filter((v) => typeof v === "number" && Number.isFinite(v));
  return values.length ? [Math.min(...values), Math.max(...values)] : null;
}

// The points of one axis with a little room, inside the full scale, or null.
function paddedExtent(extent, full) {
  if (!extent) return null;
  const pad = Math.max((extent[1] - extent[0]) * 0.04, (full[1] - full[0]) * 0.015);
  return [Math.max(full[0], extent[0] - pad), Math.min(full[1], extent[1] + pad)];
}

// New windows [start, end] of the axes for one wheel step. now, full, extent
// (padded or null) and at (pointer value) per axis; factor < 1 zooms in.
// null: this axis stays as it is.
function zoomWindows(now, full, extent, at, factor) {
  const n = now.length;
  const width = (i) => now[i][1] - now[i][0];
  const around = (i, w) => {   // around the pointer, inside the full scale
    const [a, b] = now[i];
    const p = Math.max(a, Math.min(b, at[i]));
    const start = p - (p - a) * (w / (b - a));
    return Math.max(full[i][0], Math.min(full[i][1] - w, start));
  };
  const limit = (i, w) => Math.min(full[i][1] - full[i][0], Math.max((full[i][1] - full[i][0]) / 1000, w));
  const empty = (i) => factor < 1 && extent[i] && width(i) - (extent[i][1] - extent[i][0]) > width(i) * 0.005;
  const result = [];
  const anyEmpty = [...Array(n).keys()].some(empty);
  for (let i = 0; i < n; i++) {
    if (anyEmpty && !empty(i)) { result.push(null); continue; }   // filled: waits for the others
    if (anyEmpty) {   // cut empty space, keep all points
      const [lo, hi] = extent[i];
      const w = Math.max(hi - lo, width(i) * factor);
      const start = Math.max(hi - w, Math.min(lo, around(i, w)));
      result.push([start, start + w]);
      continue;
    }
    const w = limit(i, width(i) * factor);
    const start = around(i, w);
    result.push([start, start + w]);
  }
  return result;
}

function wheelZoom(chart, element, option, axes) {
  const finder = (dim) => (dim === 0 ? { xAxisIndex: 0 } : { yAxisIndex: 0 });
  const windowOf = (dim) => {
    const r = chart.getModel().getComponent("grid").coordinateSystem.getRect();
    const ends = dim === 0 ? [r.x, r.x + r.width] : [r.y + r.height, r.y];
    const [a, b] = ends.map((px) => chart.convertFromPixel(finder(dim), px));
    return [Math.min(a, b), Math.max(a, b)];
  };
  // The whole scale: min .. max of the axis where both are set (a chart may start
  // zoomed in, F1: down to 50 % of HS), else what is shown at the start.
  const fixed = (dim) => {
    const axis = [].concat(dim === 0 ? option.xAxis : option.yAxis)[0] || {};
    return typeof axis.min === "number" && typeof axis.max === "number" ? [axis.min, axis.max] : null;
  };
  let full;
  try { full = axes.map((axis) => fixed(axis.dim) || windowOf(axis.dim)); } catch (error) { return; }
  if (full.some((w) => !w.every(Number.isFinite))) return;
  const extents = axes.map((axis, i) => paddedExtent(scatterExtent(option, axis.dim), full[i]));
  // Charts zoomed only sideways (D1, D2, D3, P2, jumper page): lists that are
  // often taller than the screen. There two fingers up / down scroll the page,
  // sideways move the zoomed chart; pinch (or Ctrl + wheel) zooms.
  const listLike = axes.every((axis) => axis.dim === 0);
  element.addEventListener("wheel", (event) => {
    if (chart.isDisposed()) return;
    const sideways = Math.abs(event.deltaX) > Math.abs(event.deltaY);
    if (listLike && !event.ctrlKey) {
      if (!sideways || !panX(event)) scrollPage(element, event);
      return;
    }
    if (!event.ctrlKey && sideways) { scrollPage(element, event); return; }   // sideways: scroll the page
    event.preventDefault();
    const delta = event.deltaY * (event.deltaMode === 1 ? 33 : event.deltaMode === 2 ? 400 : 1);
    const factor = Math.max(0.5, Math.min(2, Math.exp(delta * (event.ctrlKey ? PINCH_STEP : WHEEL_STEP))));
    const box = element.getBoundingClientRect();
    const pointer = [event.clientX - box.left, event.clientY - box.top];
    const now = axes.map((axis) => windowOf(axis.dim));
    const at = axes.map((axis) => chart.convertFromPixel(finder(axis.dim), pointer[axis.dim]));
    const batch = zoomWindows(now, full, extents, at, factor)
      .map((w, i) => (w ? { dataZoomIndex: axes[i].index, startValue: w[0], endValue: w[1] } : null))
      .filter(Boolean);
    if (batch.length) chart.dispatchAction({ type: "dataZoom", batch });
  }, { passive: false, capture: true });   // capture: ECharts stops the wheel event inside the chart

  // Move a zoomed x axis by the sideways movement; false: not zoomed.
  function panX(event) {
    const i = axes.findIndex((axis) => axis.dim === 0);
    const [a, b] = windowOf(0);
    const [lo, hi] = full[i];
    if (b - a >= (hi - lo) * 0.999) return false;
    event.preventDefault();
    const r = chart.getModel().getComponent("grid").coordinateSystem.getRect();
    const delta = event.deltaX * (event.deltaMode === 1 ? 33 : 1) * (b - a) / r.width;
    const start = Math.max(lo, Math.min(hi - (b - a), a + delta));
    chart.dispatchAction({ type: "dataZoom", dataZoomIndex: axes[i].index, startValue: start, endValue: start + (b - a) });
    return true;
  }
}

// ECharts swallows the wheel inside a chart: scroll the page (the nearest
// scrolling box around the chart) ourselves.
function scrollPage(element, event) {
  event.preventDefault();
  const unit = event.deltaMode === 1 ? 33 : event.deltaMode === 2 ? 400 : 1;
  let box = element.parentElement;
  while (box && box !== document.body) {
    const style = getComputedStyle(box);
    const canY = /(auto|scroll)/.test(style.overflowY) && box.scrollHeight > box.clientHeight;
    const canX = /(auto|scroll)/.test(style.overflowX) && box.scrollWidth > box.clientWidth;
    if ((event.deltaY && canY) || (event.deltaX && canX)) break;
    box = box.parentElement;
  }
  (box && box !== document.body ? box : document.scrollingElement)
    .scrollBy({ left: event.deltaX * unit, top: event.deltaY * unit });
}

function makeChart(element, option) {
  // Round («01T») in every chart of a row (also the first one, 2026-12-17): the
  // round title above the row is gone when the row is scrolled sideways.
  // titleExtra (slope, σ): in the chart after the round, so it is also in the
  // full window and the PNG.
  const row = element.closest(".round-row");
  const extra = option.titleExtra;
  delete option.titleExtra;
  const inRow = row && row.dataset.round;
  if ((inRow || extra) && !option.title) {
    // «\n» in the extra text: a second line (each line its own rich block)
    const lines = extra ? extra.split("\n").map((line) => `{s|${line}}`).join("\n") : "";
    const text = [inRow ? row.dataset.round : "", lines].filter(Boolean).join("  ");
    option.title = { text, left: option.grid.left, top: 4,
                     textStyle: { fontSize: 12, fontWeight: 600, color: "#333",
                                  rich: { s: { fontSize: 11, fontWeight: 400, color: "#444" } } } };
  }
  const chartId = element.dataset.chartId;
  if (chartId && option.toolbox) option.toolbox.feature = { myStar: starFeature(chartId), ...option.toolbox.feature };
  const zoomAxes = ownWheelZoom(option);
  tooltipInWindow(option, element);
  const chart = echarts.init(element);
  // several jumps at the same place: all of them in the tooltip
  const one = option.tooltip && option.tooltip.formatter;
  if (typeof one === "function" && (!option.tooltip.trigger || option.tooltip.trigger === "item")) {
    const allRounds = !!POINT_OVERRIDE;   // drawAllRounds: name the round of each jump
    option.tooltip.formatter = (params) => (params.data && (params.data.jump || params.data.tip)
      ? multiTip(itemsAt(chart, params), (data) => one({ ...params, data, value: data.value }), allRounds)
      : one(params));
  }
  chart.setOption(option);
  fitAxisName(chart, option);
  if (zoomAxes.length) wheelZoom(chart, element, option, zoomAxes);
  pinOnClick(chart, element);
  element.addEventListener("dblclick", () => { toggleMaximized(element); if (element.redraw) element.redraw(); });
  state.charts.push(chart);
  return chart;
}

// Title of the left axis 8 px before its widest label (measured), the chart
// as far left as the title needs (labels of NSA, ski brand, years differ).
function fitAxisName(chart, option) {
  const axis = [].concat(option.yAxis || [])[0];
  if (!axis || !axis.name || axis.nameLocation !== "middle" || axis.position === "right" || !option.grid) return;
  if (Array.isArray(option.grid)) return;   // several grids above each other (Event › Course): one fixed left edge
  const grid = chart.getModel().getComponent("grid").coordinateSystem.getRect();
  let left = Infinity;
  let nameHeight = 14;
  chart.getZr().storage.getDisplayList(true).forEach((element) => {
    // labels: texts and the flags in them (images of rich text)
    if (!element.style) return;
    const isText = typeof element.style.text === "string" && element.style.text !== "";
    if (!isText && !element.style.image) return;
    const rect = element.getBoundingRect().clone();
    const matrix = element.getComputedTransform();
    if (matrix) rect.applyTransform(matrix);
    if (element.style.text === axis.name) { nameHeight = Math.min(rect.width, rect.height) || nameHeight; return; }
    if (rect.x + rect.width > grid.x - 1 || rect.y + rect.height < grid.y - 8 || rect.y > grid.y + grid.height + 8) return;
    left = Math.min(left, rect.x);
  });
  if (!Number.isFinite(left)) return;
  const nameGap = Math.round(grid.x - left + 8);
  const gridLeft = Math.max(Math.round(nameGap + nameHeight + 6), 30);
  if (Math.abs(nameGap - (axis.nameGap || 0)) < 2 && Math.abs(gridLeft - grid.x) < 2) return;
  const yAxis = [].concat(option.yAxis).map((a, i) => (i === 0 ? { nameGap } : {}));
  const update = { grid: { left: gridLeft }, yAxis };
  if (option.title && !Array.isArray(option.title) && option.title.left === option.grid.left) update.title = { left: gridLeft };
  chart.setOption(update);
}

// Gate axis left, gate points of the round right ('-4.8P').
function gateAxes(option, round, gateMin, gateMax) {
  Object.assign(option.yAxis, { min: gateMin, max: gateMax });
  stepAxis(option.yAxis, 1, true);
  const points = round.gate_points || {};
  const right = {
    type: "value", min: gateMin, max: gateMax, position: "right", splitLine: { show: false },
    axisLabel: { color: "#6b6b70", fontSize: 10 },
  };
  stepAxis(right, 1, true, (gate) => {
    const pts = points[gate];
    return pts === undefined ? "" : `${pts > 0 ? "+" : ""}${pts.toFixed(1)}P`;
  });
  option.yAxis = [option.yAxis, right];
  option.grid.right = Object.keys(points).length ? 52 : 16;
  option.dataZoom[1].yAxisIndex = [0, 1];
}

// last: true = jury gate line, "trend" = trend line, false = none, a string = own entries (P2).
function legend(workspace, gates, last) {
  const element = document.createElement("div");
  element.className = "legend";
  const swatch = (color) => `background:radial-gradient(circle at 35% 30%, ${mix(color, "#ffffff", 0.75)}, ${color} 45%, ${mix(color, "#000000", 0.5)})`;
  const favIcon = (nsa) => (state.flags.has(nsa)
    ? `<i class="flag" style="background-image:url('/flags/${nsa}.svg')"></i>`
    : `<i style="${swatch(FAVOURITE)}"></i>`);
  const favs = [...state.favNsas].sort();
  element.innerHTML =
    gates.map((g) => `<span><i style="${swatch(gateColor(g))}"></i>Gate ${g}</span>`).join("") +
    (favs.length ? `<span>${favs.map((n) => favIcon(n) + escapeHtml(n)).join(" ")} (favourite NSA)</span>` : "") +
    (state.myTeam.on && state.myTeam.members.length ? '<span><i class="myteam-dot"></i>myTeam</span>' : "") +
    '<span><i class="dotted"></i>Coach request &ge; HS 95 %</span>' +
    '<span><i class="dotted red"></i>Coach request &lt; HS 95 %</span>' +
    `<span>${statusIcon("NPS")}NPS</span><span>${statusIcon("DSQ")}DSQ</span>` +
    `<span title="DSQ/NPS with a yellow / red card (FIS list; 2025/26: every DSQ/NPS)">${cardIconHtml("Yellow")}YC ${cardIconHtml("Red")}RC</span>` +
    `<span>${statusIcon("DNS")}DNS</span>` +
    (last === "trend" ? '<span><i class="line solid"></i>Trend</span>'
      : typeof last === "string" ? last
        : last === true ? '<span><i class="line"></i>Jury gate</span>' : "");
  workspace.append(element);
}

function competitionGates() {
  const started = state.comp.rounds.flatMap((r) => r.jumps.filter((j) => j.order !== null));
  return [...new Set(started.map(shownGate).filter((g) => g !== null && g !== undefined))]
    .sort((a, b) => a - b);
}

function roundRow(workspace, round, count, charts) {
  const row = document.createElement("section");
  row.className = "round-row";
  row.dataset.round = round.tab;
  row.innerHTML = `<div class="round-title"><b style="color:${roundTitleColor(round)}">${round.tab} ${round.label}</b>` +
    `<span>${round.date || ""} · ${count} jumps</span></div>` +
    `<div class="charts">${'<div class="chart"></div>'.repeat(charts)}</div>`;
  workspace.append(row);
  return [...row.querySelectorAll(".chart")];
}

// The row «All rounds» above the rounds: its title with the colour of each round.
function allRoundsRow(workspace, rounds, charts) {
  const withValue = state.comp.rounds.filter((r) => jumpedOf(r).length);
  const row = document.createElement("section");
  row.className = "round-row all-rounds";
  row.dataset.round = "All";
  row.innerHTML = `<div class="round-title"><b>All rounds</b><span>${rounds.length} rounds · ` +
    `${rounds.flatMap(jumpedOf).length} jumps</span><span class="my-keys">` + rounds.map((r) =>
      `<i style="background:${ROUND_COLORS[withValue.indexOf(r) % ROUND_COLORS.length]}"></i>${escapeHtml(r.tab)}`).join(" ") +
    `</span></div><div class="charts">${'<div class="chart"></div>'.repeat(charts)}</div>`;
  workspace.append(row);
  return [...row.querySelectorAll(".chart")];
}

// The colour of a round title, as the bars of the timeline (Overview):
// competition dark green, qualification lighter green, trial grey, training light grey.
const ROUND_TITLE_COLORS = { W: "#2e8b3d", Q: "#6cae77", P: "#8a8a8e", T: "#a9a9ad" };
const roundTitleColor = (round) => ROUND_TITLE_COLORS[round.round_type] || "#8a8a8e";

const jumpedOf = (round) => round.jumps.filter((j) => j.order !== null && !NOT_JUMPED.includes(j.status));

// The DNS of a round at their place in the start list (between the jumpers
// before and after: order + 0.5), on the jury gate of the moment.
function dnsJumps(round) {
  const out = [];
  let last = 0;
  let gate = null;
  for (const j of round.jumps) {   // in the order of the start list
    if (j.order !== null && j.order !== undefined) {
      last = j.order;
      gate = j.gate_now ?? gate;
      out.filter((d) => d.gate_now === null).forEach((d) => { d.gate_now = j.gate_now ?? null; });
    } else if (j.status === "DNS") {
      out.push({ ...j, order: last + 0.5, gate_now: gate });
    }
  }
  return out;
}

// DSQ, NPS and DNS of a round on start order charts: at their start, on the bottom line.
const outOfRound = (round) => [...round.jumps.filter((j) => j.order !== null && NOT_JUMPED.includes(j.status)),
                               ...dnsJumps(round)];

// ---------- Gate tab ----------
function renderGateTab(workspace) {
  const gates = competitionGates();
  const gateMin = gates.length ? gates[0] - 1 : 0;
  const gateMax = gates.length ? gates[gates.length - 1] + 1 : 1;
  const maxStart = Math.max(1, ...state.comp.rounds.flatMap((r) => r.jumps.map((j) => j.order || 0)));
  legend(workspace, gates, true);
  const distanceRange = axisSpec("distance", state.comp.rounds.flatMap(jumpedOf), true).range;
  // All rounds on top: Gate × Speed with the gate trend of the competition; the others per round only
  const shown = state.comp.rounds.filter((r) => !state.hiddenRounds.has(r.tab) && jumpedOf(r).length);
  if (shown.length > 1) {
    const elements = allRoundsRow(workspace, shown, GATE_CHARTS.length);
    GATE_CHARTS.forEach(([which], i) => {
      if (which === "speed") {
        elements[i].dataset.chartId = `gate.round.${which}`;
        drawAllRounds(elements[i], shown, null, { kind: "gate", which });
      } else {
        elements[i].className = "chart-note";
        elements[i].textContent = which === "order" ? "Per round only: each round has its own start order."
          : "Per round only: across the rounds the wind would mix into the gates.";
      }
    });
  }
  for (const round of state.comp.rounds) {
    if (state.hiddenRounds.has(round.tab)) continue;
    const jumps = round.jumps.filter((j) => j.order !== null && shownGate(j) !== null);
    const divs = roundRow(workspace, round, jumpedOf(round).length, 3);
    if (!jumps.length) {
      divs.forEach((d) => { d.innerHTML = '<p class="placeholder">No gate data.</p>'; });
      continue;
    }
    GATE_CHARTS.forEach(([which], i) => {
      divs[i].dataset.chartId = `gate.round.${which}`;
      drawGateChart(divs[i], round, which, { gateMin, gateMax, maxStart, distanceRange });
    });
  }
}

const GATE_CHARTS = [["order", "Gate × Start order"], ["speed", "Gate × Speed"], ["distance", "Gate × Distance"]];
function gateContext() {
  const gates = competitionGates();
  return { gateMin: gates.length ? gates[0] - 1 : 0, gateMax: gates.length ? gates[gates.length - 1] + 1 : 1,
           maxStart: Math.max(1, ...state.comp.rounds.flatMap((r) => r.jumps.map((j) => j.order || 0))),
           distanceRange: axisSpec("distance", state.comp.rounds.flatMap(jumpedOf), true).range };
}
function drawGateChart(element, round, which, ctx) {
  const jumps = round.jumps.filter((j) => j.order !== null && shownGate(j) !== null);
  if (!jumps.length) { element.innerHTML = '<p class="placeholder">No gate data.</p>'; return; }
  if (which === "order") {
    gateByStartOrder(element, round, jumps, ctx.gateMin, ctx.gateMax, ctx.maxStart, dnsJumps(round).filter((j) => j.gate_now !== null));
  } else {
    gateByValue(element, round, jumps, ctx.gateMin, ctx.gateMax, which, which === "distance" ? ctx.distanceRange : undefined);
  }
}

function gateByStartOrder(element, round, jumps, gateMin, gateMax, maxStart, dns = []) {
  const option = baseOption("Start order", "Gate");
  Object.assign(option.xAxis, { min: 0, max: maxStart + 1 });
  stepAxis(option.xAxis, 1, false);
  gateAxes(option, round, gateMin, gateMax);
  option.series = [
    { type: "line", step: "middle", data: jumps.map((j) => [j.order, j.gate_now]), symbol: "none",
      silent: true, z: 1, lineStyle: { color: "#888", type: "dashed", width: 1.5 } },
    // DSQ, NPS and DNS half a gate below the gate in effect (the balls stay in one row)
    ...scatterSeries([...jumps, ...dns], round, (j) => [j.order,
      STATUS_MARK[j.status] ? (j.gate_now ?? shownGate(j)) - 0.5 : shownGate(j)]),
  ];
  makeChart(element, option);
}

// Gate by speed or distance; equal value and gate: the points stacked upwards.
function gateByValue(element, round, jumps, gateMin, gateMax, key, range) {
  const q = QUANTITIES[key];
  const option = baseOption(q.name, "Gate");
  gateAxes(option, round, gateMin, gateMax);
  const stack = new Map();
  const offset = new Map();
  // The favourite NSAs on top of each stack (their short name stays free).
  const shown = jumps.filter((j) => q.value(j) !== null && q.value(j) !== undefined && j.gate !== null)
    .sort((a, b) => isFavourite(a) - isFavourite(b));
  for (const j of shown) {
    const id = `${j.gate}|${q.value(j)}`;
    const n = stack.get(id) || 0;
    stack.set(id, n + 1);
    offset.set(j, Math.min(n, 6) * 0.13);
  }
  const [min, max] = range || stepRange(shown.map(q.value), q.step);
  Object.assign(option.xAxis, { min, max });
  stepAxis(option.xAxis, q.step, q.fixed);
  option.series = scatterSeries(shown, round, (j) => [q.value(j), j.gate + offset.get(j)]);
  option.series.push(medianSeries(groupValues(shown, (j) => j.gate, q.value), (gate) => gate, gateColor));
  if (key === "distance") option.series.push(distanceBands("x", [min, max]));
  if (key === "speed") {   // the gate trend: km/h per gate, line through the median level
    const slope = round.tab === "All" ? state.comp.speed_slope : gateSpeedSlope([shown]);
    const gates = [...new Set(shown.map((j) => j.gate))].sort((a, b) => a - b);
    if (slope !== null && slope !== undefined && gates.length > 1) {
      const level = median(shown.map((j) => j.speed - slope * j.gate));
      option.series.unshift({ type: "line", data: [gates[0], gates[gates.length - 1]].map((g) => [level + slope * g, g]),
                              symbol: "none", silent: true, z: 1, lineStyle: { color: "#555", width: 1 } });
      option.titleExtra = slopeText("Speed/Gate", slope, "km/h per gate", true) + (round.tab === "All" ? " (competition)" : "");
    }
  }
  makeChart(element, option);
}

// Speed per gate as api.add_speed_deviation: per round (a list of jumps) the
// median speed of each gate, between two gates the slope, their median weighted
// by the jumps of both gates (temperature and track of the rounds stay out).
function gateSpeedSlope(rounds) {
  const pairs = [];
  for (const jumps of rounds) {
    const byGate = new Map();
    for (const j of jumps) {
      if (j.speed === null || j.speed === undefined || j.gate === null) continue;
      if (!byGate.has(j.gate)) byGate.set(j.gate, []);
      byGate.get(j.gate).push(j.speed);
    }
    const gates = [...byGate.keys()].sort((a, b) => a - b);
    gates.forEach((low, i) => gates.slice(i + 1).forEach((high) => pairs.push(
      [(median(byGate.get(high)) - median(byGate.get(low))) / (high - low), byGate.get(low).length * byGate.get(high).length])));
  }
  pairs.sort((a, b) => a[0] - b[0]);
  const total = pairs.reduce((sum, [, w]) => sum + w, 0);
  if (!total) return null;
  let running = 0;
  for (const [slope, weight] of pairs) {
    running += weight;
    if (running >= total / 2) return slope;
  }
  return pairs[pairs.length - 1][0];
}

// ---------- median markers ----------
// A short upright line just below the line of a group (gate, NSA, year ...) at
// the median (the triangle is the DSQ).
function median(values) {
  const s = [...values].sort((a, b) => a - b);
  if (!s.length) return null;
  return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
}

function groupValues(jumps, groupOf, valueOf) {
  const groups = new Map();
  for (const j of jumps) {
    const g = groupOf(j);
    const v = valueOf(j);
    if (g === null || g === undefined || v === null || v === undefined) continue;
    if (!groups.has(g)) groups.set(g, []);
    groups.get(g).push(v);
  }
  return groups;
}

function medianSeries(groups, lineOf, colorOf) {
  const data = [...groups].map(([g, values]) => {
    const color = colorOf ? colorOf(g) : "#333";
    return { value: [median(values), lineOf(g) - 0.3],
             itemStyle: { color: color === "#ffffff" ? "#bbb" : color, borderColor: "#333", borderWidth: 0.4 } };
  });
  return { type: "scatter", symbol: "rect", symbolSize: [3, 11], silent: true, z: 4, data };
}

// ---------- Speed, Wind, Distance, DGW2, Judges ----------
function renderChartTab(workspace, tab) {
  // One scale for all rounds of the competition, so the rounds can be compared.
  const all = state.comp.rounds.flatMap(jumpedOf);
  const lines = TAB_CHARTS[tab].some(([x]) => x === "points") ? pointsLines(all) : null;
  const specs = TAB_CHARTS[tab].filter(([x]) => x !== "points" || lines);
  legend(workspace, competitionGates(), lines ? lines.legend
    : specs.some(([, , options]) => options && options.trend) ? "trend" : false);
  const used = specs.filter(([, y]) => y !== "ski" || all.some((j) => j.ski_brand));
  // All rounds on top (the charts where an aggregate makes sense: options.all): the dots in the
  // colour of their round, one trend or median over all; the other charts: per round only.
  const shown = state.comp.rounds.filter((r) => !state.hiddenRounds.has(r.tab) && jumpedOf(r).length &&
    (!tab.startsWith("judges") || jumpedOf(r).some((j) => j.jpts !== null)));
  if (shown.length > 1 && used.some(([, , options]) => options && options.all)) {
    const elements = allRoundsRow(workspace, shown, used.length);
    used.forEach(([x, y, options], i) => {
      if (options && options.all) {
        elements[i].dataset.chartId = `${tab}.${x}-${y}`;
        drawAllRounds(elements[i], shown, all, { kind: "round", x, y, options });
      } else {
        elements[i].className = "chart-note";
        elements[i].textContent = x === "order" ? "Per round only: each round has its own start order."
          : "Per round only: across the rounds the gate would mix into the trend.";
      }
    });
  }
  for (const round of state.comp.rounds) {
    if (state.hiddenRounds.has(round.tab)) continue;
    const jumps = jumpedOf(round);
    if (tab.startsWith("judges") && !jumps.some((j) => j.jpts !== null)) continue;   // training: no judges
    const elements = roundRow(workspace, round, jumps.length, used.length);
    used.forEach(([x, y, options], i) => {
      elements[i].dataset.chartId = `${tab}.${x}-${y}`;   // the star: My charts
      drawRoundChart(elements[i], round, jumps, all, x, y, options || {}, lines);
    });
  }
}

function drawRoundChart(element, round, jumps, all, x, y, options, lines) {
  if (x === "group") groupSpeedChart(element, round, jumps, all, y);
  else if (x === "points") p2Chart(element, round, jumps, lines.xRange, lines.y);
  else scatterChart(element, round, jumps, all, x, y, options);
}

// Category axes: NSA, year of birth, ski brand.
const CATEGORY_OF = { nsa: (j) => j.country, year: (j) => j.birth_year, ski: (j) => j.ski_brand };
const CATEGORY_NAME = { nsa: "NSA", year: "Year of birth", ski: "Ski brand" };

// Category axis: values are the index in the list. sortBy (NSA, ski brand):
// by the median of that value, the highest median on top.
function categories(all, key, sortBy = null) {
  const of = CATEGORY_OF[key];
  const values = [...new Set(all.map(of).filter((v) => v !== null && v !== undefined && v !== ""))];
  if (key !== "year" && sortBy) {
    const medians = new Map([...groupValues(all, of, sortBy)].map(([g, v]) => [g, median(v)]));
    return values.sort((a, b) => (medians.get(a) ?? -Infinity) - (medians.get(b) ?? -Infinity) || b.localeCompare(a));
  }
  // The highest index is on top: NSA A..Z from the top, the oldest year on top.
  return key === "year" ? values.sort((a, b) => b - a) : values.sort().reverse();
}

// Label of a category with its median: NSA the flag (without a flag: the
// code), ski brand the name; then the median (rich text, the flags as images).
const signed1 = (v) => `${v > 0 ? "+" : ""}${v.toFixed(1)}`;
const signed2 = (v) => `${v > 0 ? "+" : ""}${v.toFixed(2)}`;
// Flat 4:3 flag of an NSA for labels (the balls stay for the markers).
const flatFlag = (nsa) => `/static/flags/4x3/${nsa}.svg`;
const flagRich = (nsa) => ({ backgroundColor: { image: flatFlag(nsa) }, width: 16, height: 12,
                             borderColor: "#c4c4cc", borderWidth: 0.5 });
// Width of a category label in px: flag or name, a space, the median.
const labelWidth = (key, list) => (key === "nsa" ? 16 : Math.max(0, ...list.map((g) => String(g).length)) * 6.2) + 44;
function categoryLabels(key, list, medians, digits = (v) => signed1(v)) {
  const rich = { v: { fontSize: 10, color: "#333", align: "right", width: 38 } };
  // all flags now: ECharts copies the option, later entries would be lost
  if (key === "nsa") list.filter((g) => state.flags.has(g)).forEach((g) => { rich[`f${g}`] = flagRich(g); });
  const text = (i) => {
    const g = list[i];
    if (g === undefined) return "";
    const m = medians && medians.get(g);
    const value = m === null || m === undefined ? "" : `{v|${digits(m)}}`;
    if (key === "nsa" && state.flags.has(g)) return `{f${g}|}${value}`;
    return `${String(g).replace(/[{}|]/g, "")}${value ? ` ${value}` : ""}`;
  };
  return { text, rich };
}

function axisSpec(key, all, across, sortBy = null, continuous = false) {
  if (CATEGORY_OF[key]) {
    let list = categories(all, key, sortBy);
    if (key === "year" && continuous && list.length) {   // every year, also those without a jumper
      list = [];
      for (let y = Math.max(...categories(all, key)); y >= Math.min(...categories(all, key)); y--) list.push(y);
    }
    const index = new Map(list.map((v, i) => [v, i]));
    return {
      name: CATEGORY_NAME[key], step: 1, fixed: true, text: (v) => list[v] ?? "", list,
      value: (j) => index.get(CATEGORY_OF[key](j)) ?? null,
      range: [-1, list.length],
    };
  }
  const q = QUANTITIES[key];
  const range = key === "order" ? [0, Math.max(...all.map((j) => j.order), 1) + 1]
    : stepRange(all.map(q.value), q.step);
  // Speed upright: 0.5 km/h would be too dense, at least 0.5 only.
  return { ...q, fixed: q.fixed && (across || key !== "speed"), range };
}

function trendLine(points) {
  if (points.length < 3) return null;
  const n = points.length;
  const mx = points.reduce((s, p) => s + p[0], 0) / n;
  const my = points.reduce((s, p) => s + p[1], 0) / n;
  const sxx = points.reduce((s, p) => s + (p[0] - mx) ** 2, 0);
  if (!sxx) return null;
  const slope = points.reduce((s, p) => s + (p[0] - mx) * (p[1] - my), 0) / sxx;
  const xs = points.map((p) => p[0]);
  const [x1, x2] = [Math.min(...xs), Math.max(...xs)];
  const line = [[x1, my + slope * (x1 - mx)], [x2, my + slope * (x2 - mx)]];
  line.slope = slope;
  return line;
}

// Text of a slope in the chart: «Distance/Speed: 0.85 m per km/h».
// signed: always with + or − (DGW/Age: + = the older, the further).
const slopeText = (name, slope, unit, signed = false, digits = 2) =>
  `${name}: ${slope >= 0 ? (signed ? "+" : "") : "−"}${Math.abs(slope).toFixed(digits)} ${unit}`;

// Standard deviation of the change from jump to jump (in the order of the
// start, jumps without a value left out).
function changeSigma(values) {
  const steps = values.slice(1).map((v, i) => v - values[i]);
  if (steps.length < 2) return null;
  const mean = steps.reduce((s, v) => s + v, 0) / steps.length;
  return Math.sqrt(steps.reduce((s, v) => s + (v - mean) ** 2, 0) / (steps.length - 1));
}

function scatterChart(element, round, jumps, all, xKey, yKey, options) {
  const x = axisSpec(xKey, all, true);
  // NSA and ski brand with medians: only the groups of this round, sorted by their median in it.
  const byRound = options.median && (yKey === "nsa" || yKey === "ski");
  const y = byRound
    ? axisSpec(yKey, jumps.filter((j) => x.value(j) !== null && x.value(j) !== undefined), false, x.value)
    : axisSpec(yKey, all, false, null, options.trend && yKey === "year");
  const option = baseOption(x.name, y.name);
  Object.assign(option.xAxis, { min: x.range[0], max: x.range[1] });
  Object.assign(option.yAxis, { min: y.range[0], max: y.range[1] });
  stepAxis(option.xAxis, x.step, x.fixed, x.text);
  stepAxis(option.yAxis, y.step, y.fixed, y.text);
  if (!y.fixed && !y.list) alignAxis(option.yAxis);   // upright axis: ends on a whole division
  const shown = jumps.filter((j) => x.value(j) !== null && x.value(j) !== undefined
                                 && y.value(j) !== null && y.value(j) !== undefined);
  option.series = scatterSeries(shown, round, (j) => [x.value(j), y.value(j)]);
  const extra = [];   // written in the chart, after the round (slope, σ)
  if (options.median && byRound) {   // NSA: flag and median, ski brand: name and median
    const medians = new Map([...groupValues(shown, CATEGORY_OF[yKey], x.value)].map(([g, v]) => [g, median(v)]));
    const labels = categoryLabels(yKey, y.list, medians, (v) => v.toFixed(1));
    option.yAxis.axisLabel = { ...option.yAxis.axisLabel, formatter: (v) => (Number.isInteger(v) ? labels.text(v) : ""),
                               rich: labels.rich };
    const width = labelWidth(yKey, y.list);
    option.grid.left = width + 26;
    option.yAxis.nameGap = width + 14;   // the title left of the labels
  } else if (yKey === "nsa") {
    option.grid.left = 52;
  }
  if (yKey === "year") {   // little room per year: only every second year written
    const rows = y.list.length + 1;
    const plot = (element.clientHeight || 220) - option.grid.top - option.grid.bottom;
    if (plot / rows < 12) {
      const text = y.text;
      option.yAxis.axisLabel.formatter = (v) => (Number.isInteger(v) && v % 2 === 0 ? text(v) : "");
    }
  }
  if (options.trend && yKey === "year") {
    // x (DGW) over the year of birth: the line through the years of the axis
    // (every year on the axis: straight); the slope per year of age (+ = the older, the further).
    const points = shown.map((j) => [j.birth_year, x.value(j)]);
    const fit = trendLine(points);
    if (fit) {
      const at = (year) => fit[0][1] + fit.slope * (year - fit[0][0]);
      const years = [fit[0][0], fit[1][0]];
      option.series.unshift({ type: "line", data: years.map((year) => [at(year), y.value({ birth_year: year })]),
                              symbol: "none", silent: true, z: 1, lineStyle: { color: "#555", width: 1 } });
      if (options.slope) extra.push(slopeText(options.slope, -fit.slope, options.unit, true));
    }
  } else if (options.trend && options.inverse) {
    // the effect of y on x (wind on distance): x over y fitted, drawn in the chart's axes
    const fit = trendLine(shown.map((j) => [y.value(j), x.value(j)]));
    if (fit) {
      option.series.unshift({ type: "line", data: fit.map(([yv, xv]) => [xv, yv]), symbol: "none", silent: true, z: 1,
                              lineStyle: { color: "#555", width: 1 } });
      if (options.slope) extra.push(slopeText(options.slope, fit.slope, options.unit, true, 1));
    }
  } else if (options.trend) {
    const line = trendLine(shown.map((j) => [x.value(j), y.value(j)]));
    if (line) {
      option.series.unshift({ type: "line", data: line, symbol: "none", silent: true, z: 1,
                              lineStyle: { color: "#555", width: 1 } });
      if (options.slope) extra.push(slopeText(options.slope, line.slope, options.unit));
    }
  }
  if (options.connect) {   // in the order of the start list, like the jury gate line
    const line = [];   // connect "gate": interrupted where the gate (the colour of the balls) changes
    [...shown].sort((a, b) => a.order - b.order).forEach((j, i, list) => {
      if (options.connect === "gate" && i && shownGate(j) !== shownGate(list[i - 1])) line.push([x.value(j), null]);
      line.push([x.value(j), y.value(j)]);
    });
    option.series.unshift({ type: "line", data: line, symbol: "none", connectNulls: false,
                            silent: true, z: 1, lineStyle: { color: "#999", width: 1 } });
  }
  if (options.sigma) {   // how restless: σ of the change from jump to jump
    const sigma = changeSigma([...shown].sort((a, b) => a.order - b.order).map(y.value));
    if (sigma !== null) extra.push(`σ Δ ${sigma.toFixed(2)} ${options.sigma}`);
  }
  if (options.median) {   // median of x per category (NSA, year, ski brand): gates mixed, so dark grey
    option.series.push(medianSeries(groupValues(shown, y.value, x.value), (i) => i));
  }
  // Start order: DSQ, NPS and DNS (no value) at their start on the bottom line.
  if (xKey === "order") {
    const out = outOfRound(round).filter((j) => j.order !== null && j.order !== undefined);
    if (out.length) option.series.push({ type: "scatter", z: 3, data: out.map((j) => point(j, round, [j.order, option.yAxis.min])) });
  }
  if (xKey === "distance" || options.bands === "x") option.series.push(distanceBands("x", [option.xAxis.min, option.xAxis.max]));
  if (yKey === "distance") {
    const letters = xKey !== "speed";
    option.series.push(distanceBands("y", [option.yAxis.min, option.yAxis.max], letters));
    if (letters) option.grid.right = Math.max(option.grid.right, 34);   // room for P, K, 95, HS
  }
  if (extra.length) option.titleExtra = extra.join(" · ");
  const chart = makeChart(element, option);
  // Rows of NSA, year or ski brand: the row under the pointer with a yellow band (label and balls).
  if (y.list && chart && typeof rowHover === "function") rowHover(chart, y.list.length);
}

// ---------- P2: points on the wind / distance chart ----------
// Like Wind / Distance, plus blue lines of equal points (distance + wind points,
// every 10 points, the value written at the top). Gate points as a hollow
// diamond in the gate colour: shifted by gate points ÷ meter value (right =
// gate points received, left = deducted), with a line to the ball; read on the
// blue lines it gives the round points without judges. Balls grey, only the
// favourite NSAs in colour.
const P2_LINE = "#2f5bd3";

// Wind points per m/s of the round from its jumps (head and tail wind apart),
// without data: the factor of the other side (tail = head × 1.5).
function windFactors(jumps) {
  const per = (test) => median(jumps.filter((j) => j.wind !== null && j.wind !== undefined && j.wpts !== null
    && j.wpts !== undefined && Math.abs(j.wind) >= 0.2 && test(j.wind)).map((j) => -j.wpts / j.wind));
  let head = per((w) => w > 0);
  let tail = per((w) => w < 0);
  if (head === null && tail !== null) head = tail / 1.5;
  if (tail === null && head !== null) tail = head * 1.5;
  return head === null ? null : { head, tail };
}

const gateShift = (j, meter) => (j.gate_pts ? j.gate_pts / meter : 0);

// Wind × distance with the lines of equal distance + wind points (Distance tab,
// 2nd chart): the scales and the legend; null without K or meter value.
function pointsLines(all) {
  const hill = state.comp.hill || {};
  if (!hill.k || !hill.pts_per_m) return null;
  const base = hill.k >= 170 ? 120 : 60;
  const meter = hill.pts_per_m;
  // Distance axis with room for the diamonds.
  const xRange = stepRange(all.flatMap((j) => (j.distance === null || j.distance === undefined
    ? [] : [j.distance, j.distance + gateShift(j, meter)])), 5);
  return { xRange, y: axisSpec("wind", all, false),
           legend: `<span><i class="line p1"></i>Distance + wind points (${base} = K at 0 m/s)</span>` +
             '<span><i class="diamond p1"></i>With gate points (gate points ÷ meter value), line in the gate colour</span>' };
}

function p2Chart(element, round, jumps, xRange, y) {
  const hill = state.comp.hill;
  const meter = hill.pts_per_m;
  const option = baseOption("Distance [m]", y.name);
  Object.assign(option.xAxis, { min: xRange[0], max: xRange[1] });
  Object.assign(option.yAxis, { min: y.range[0], max: y.range[1] });
  stepAxis(option.xAxis, 5, false);
  stepAxis(option.yAxis, y.step, y.fixed);
  const shown = jumps.filter((j) => j.distance !== null && j.distance !== undefined
                                 && j.wind !== null && j.wind !== undefined);
  const grey = (item) => {
    if (!isFavourite(item.jump)) item.itemStyle = { ...item.itemStyle, color: sphere("#b4b4b4") };
    return item;
  };
  const series = scatterSeries(shown, round, (j) => [j.distance, j.wind]);
  series[1].data = series[1].data.map(grey);

  // Gate points: line from the ball and hollow diamond, both in the gate colour.
  const gated = shown.filter((j) => j.gate_pts);
  const lines = gated.map((j) => ({
    type: "line", silent: true, z: 2, symbol: "none", jump: j,
    data: [[j.distance, j.wind], [j.distance + gateShift(j, meter), j.wind]],
    lineStyle: { color: gateColor(shownGate(j)), width: 1.2 },
  }));
  const diamonds = {
    type: "scatter", z: 3,
    data: gated.map((j) => ({
      value: [j.distance + gateShift(j, meter), j.wind], jump: j, round, symbol: "diamond", symbolSize: 9,
      itemStyle: { color: "#ffffff", borderColor: gateColor(shownGate(j)), borderWidth: 1.5 },
    })),
  };
  series[0].z = 4;
  series[1].z = 5;
  series[2].z = 6;
  const iso = isoGeometry(jumps);
  const isoSeries = iso ? isoLines(iso, xRange, y.range) : [];
  option.series = [...isoSeries, ...lines, diamonds, ...series, distanceBands("x", xRange)];
  const chart = makeChart(element, option);
  if (iso) {
    // Pointer on a blue line: it and its value bold, the other lines faded.
    let hot = null;
    const update = () => { if (!chart.isDisposed()) isoLabels(chart, iso, hot); };
    const highlight = (value) => {
      if (value === hot || chart.isDisposed()) return;
      hot = value;
      chart.setOption({ series: isoSeries.map((line) => ({ id: line.id, lineStyle: {
        width: line.iso === hot ? 2.5 : 1, opacity: hot === null ? 0.8 : line.iso === hot ? 1 : 0.25 } })) });
      update();
    };
    chart.getZr().on("mousemove", (event) => {
      if (chart.isDisposed()) return;
      const at = [event.offsetX, event.offsetY];
      if (!chart.containPixel({ gridIndex: 0 }, at)) { highlight(null); return; }
      const [d, w] = chart.convertFromPixel({ gridIndex: 0 }, at);
      const value = Math.round(iso.points(d, w) / 10) * 10;
      const [lx] = chart.convertToPixel({ gridIndex: 0 }, [iso.distance(value, w), w]);
      highlight(Math.abs(lx - event.offsetX) <= 5 && isoSeries.some((line) => line.iso === value) ? value : null);
    });
    chart.getZr().on("globalout", () => highlight(null));
    update();
    chart.on("datazoom", update);
    chart.on("restore", update);
    new ResizeObserver(() => requestAnimationFrame(update)).observe(element);
  }
  linkHover(chart, meter);
}

// Hover on a ball or diamond: the ball, its diamond and the line between them
// are highlighted together, drawn on top as one overlay (ring around the ball,
// thick line, large diamond) and removed when the pointer leaves.
function linkHover(chart, meter) {
  const zr = chart.getZr();
  let overlay = null;
  const off = () => {
    if (overlay) zr.remove(overlay);
    overlay = null;
  };
  chart.on("mouseover", (params) => {
    const jump = params.data && params.data.jump;
    off();
    if (!jump || chart.isDisposed()) return;
    const color = gateColor(shownGate(jump));
    const ball = chart.convertToPixel({ gridIndex: 0 }, [jump.distance, jump.wind]);
    overlay = new echarts.graphic.Group({ silent: true, z: 100 });
    overlay.add(new echarts.graphic.Circle({ silent: true, z: 100, shape: { cx: ball[0], cy: ball[1], r: 11 },
      style: { fill: "none", stroke: color === "#ffffff" ? "#555" : color, lineWidth: 2.5 } }));
    if (jump.gate_pts) {
      const [dx, dy] = chart.convertToPixel({ gridIndex: 0 }, [jump.distance + gateShift(jump, meter), jump.wind]);
      const r = 8;
      overlay.add(new echarts.graphic.Line({ silent: true, z: 100,
        shape: { x1: ball[0], y1: ball[1], x2: dx, y2: dy }, style: { stroke: color, lineWidth: 3.5 } }));
      overlay.add(new echarts.graphic.Polygon({ silent: true, z: 101,
        shape: { points: [[dx, dy - r], [dx + r, dy], [dx, dy + r], [dx - r, dy]] },
        style: { fill: "#ffffff", stroke: color, lineWidth: 2.5 } }));
    }
    zr.add(overlay);
  });
  chart.on("mouseout", off);
  chart.on("globalout", off);
  chart.on("datazoom", off);
}

// Distance + wind points of a round: distance = K + (P - base - windpoints) / meter.
function isoGeometry(jumps) {
  const hill = state.comp.hill;
  const factors = windFactors(jumps);
  if (!factors) return null;
  const meter = hill.pts_per_m;
  const base = hill.k >= 170 ? 120 : 60;
  const windPts = (w) => -(w >= 0 ? factors.head : factors.tail) * w;
  return {
    points: (d, w) => base + (d - hill.k) * meter + windPts(w),
    distance: (p, w) => hill.k + (p - base - windPts(w)) / meter,
  };
}

// Point values from 0 in steps of 10 that cross the window x0..x1 × y0..y1.
function isoValues(iso, [x0, x1], [y0, y1]) {
  const low = Math.max(0, Math.ceil(Math.min(iso.points(x0, y0), iso.points(x0, y1)) / 10) * 10);
  const high = Math.floor(Math.max(iso.points(x1, y0), iso.points(x1, y1)) / 10) * 10;
  const values = [];
  for (let p = low; p <= high; p += 10) values.push(p);
  return values;
}

// The blue lines, clipped to the chart.
function isoLines(iso, xRange, yRange) {
  const [y0, y1] = yRange;
  return isoValues(iso, xRange, yRange).map((p) => {
    const corners = [y0, ...(y0 < 0 && y1 > 0 ? [0] : []), y1].map((w) => [iso.distance(p, w), w]);
    return { id: `iso${p}`, iso: p, type: "line", silent: true, z: 1, symbol: "none", data: clipLine(corners, ...xRange),
             lineStyle: { color: P2_LINE, width: 1, opacity: 0.8 } };
  }).filter((s) => s.data.length >= 2);
}

// The point values written on the lines, parallel to them, in the upper part
// of the visible window (the balls are mostly near 0 m/s); again after every
// zoom, so they stay visible. hot: the value under the pointer (bold, the others faded).
function isoLabels(chart, iso, hot = null) {
  const grid = chart.getModel().getComponent("grid").coordinateSystem.getRect();
  const [xa, ya] = chart.convertFromPixel({ gridIndex: 0 }, [grid.x, grid.y + grid.height]);
  const [xb, yb] = chart.convertFromPixel({ gridIndex: 0 }, [grid.x + grid.width, grid.y]);
  const margin = (xb - xa) * 0.03;
  const height = yb - ya;
  const elements = [];
  for (const p of isoValues(iso, [xa, xb], [ya, yb])) {
    let at = null;
    for (let share = 0.08; share <= 0.92 && !at; share += 0.06) {
      const w = yb - height * share;
      const d = iso.distance(p, w);
      if (d > xa + margin && d < xb - margin) at = [d, w];
    }
    if (!at) continue;
    const [px, py] = chart.convertToPixel({ gridIndex: 0 }, at);
    const w2 = at[1] + height * 0.05;
    const [qx, qy] = chart.convertToPixel({ gridIndex: 0 }, [iso.distance(p, w2), w2]);
    elements.push({
      type: "text", x: px, y: py, rotation: Math.atan2(py - qy, qx - px), silent: true, z: 2,
      style: { text: String(p), fill: P2_LINE, font: p === hot ? "800 13px sans-serif" : "600 11px sans-serif",
               opacity: hot === null || p === hot ? 1 : 0.35, align: "center",
               verticalAlign: "bottom", padding: [0, 0, 1, 0] },
    });
  }
  chart.setOption({ graphic: elements }, { replaceMerge: ["graphic"] });
}

// Part of a polyline with x0 <= x <= x1 (x rises along the line).
function clipLine(points, x0, x1) {
  const out = [];
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    const inside = p[0] >= x0 && p[0] <= x1;
    if (i > 0) {
      const q = points[i - 1];
      for (const edge of [x0, x1]) {
        if ((q[0] - edge) * (p[0] - edge) < 0) {
          const t = (edge - q[0]) / (p[0] - q[0]);
          out.push([edge, q[1] + t * (p[1] - q[1])]);
        }
      }
    }
    if (inside) out.push(p);
  }
  return out;
}

// P of the hill: from the certificate of the competition, else none.
function hillP() {
  if (!state.comp) return null;
  const { profile } = competitionCertificates(state.comp);
  const p = profile && profile.p;
  const { k } = state.comp.hill || {};
  return p && k && p < k ? p : null;
}

// Start of the blue zone: P of the certificate, without it K - (HS - K).
function zoneStart() {
  const { k, hs } = state.comp.hill || {};
  return hillP() ?? (k && hs ? k - (hs - k) : null);
}

// Background of a distance axis: P..K light blue (without P: K-(HS-K)..K),
// K..HS light red, from HS darker red; dashed red line at HS 95 %; "P", "K",
// "95" and "HS" written at the top (right on an upright axis); labels false:
// none (Speed); "start": at the other end of the lines (upside-down y axis, D1, D2).
function distanceBands(dim, range, labels = true) {
  const hill = state.comp.hill || {};
  const { k, hs } = hill;
  const hs95 = hill.hs95 || (hs ? Math.floor(hs * 0.95 * 2) / 2 : null);
  if (!k || !hs || hs <= k) return { type: "scatter", data: [], silent: true };
  const key = dim === "x" ? "xAxis" : "yAxis";
  const clip = (v) => Math.max(range[0], Math.min(range[1], v));
  const band = (from, to, color) => [{ [key]: clip(from), itemStyle: { color } }, { [key]: clip(to) }];
  const p = hillP();
  // Distance across (x): P, K, 95, HS inside the chart under its top edge, at
  // the start of their zone (the line above the chart is for the round and
  // the slope); otherwise (y; D1, D2: "start") at the end of the lines.
  const inside = dim === "x" && labels === true;
  const label = (text, color = "#555") => (labels && !inside ? { formatter: text, color } : { show: false });
  const inRange = (v) => v !== null && v !== undefined && v >= range[0] && v < range[1];
  const named = (area, text, value, color = "#555") => {
    if (!inside || !inRange(value)) return area;
    area[0].name = text;
    area[0].label = { show: true, position: "insideTopLeft", distance: 3, color, fontSize: 10, fontWeight: 600,
                      textBorderColor: "#fff", textBorderWidth: 2 };
    return area;
  };
  return {
    type: "scatter", data: [], silent: true, z: 0,
    // Half transparent, so the grid lines stay visible (on white the same
    // colours as before: #e4efff, #fde3e3, #f6c4c4).
    markArea: { silent: true, data: [named(band(zoneStart(), k, "rgba(201,223,255,0.5)"), p ? "P" : "", p),
                                      named(band(k, hs, "rgba(251,199,199,0.5)"), "K", k),
                                      named(band(hs, range[1], "rgba(240,157,157,0.6)"), "HS", hs),
                                      ...(inside && inRange(hs95)
                                        ? [named(band(hs95, hs95, "rgba(0,0,0,0)"), "95", hs95, "#d02020")] : [])] },
    markLine: { silent: true, symbol: "none", lineStyle: { color: "rgba(0,0,0,0)" },
                label: { position: labels === "start" ? "start" : "end", color: "#555", fontSize: 10, fontWeight: 600 },
                data: [...(p ? [{ [key]: p, label: label("P") }] : []),
                       { [key]: k, label: label("K") }, { [key]: hs, label: label("HS") },
                       { [key]: hs95, label: label("95", "#d02020"),
                         lineStyle: { color: "#d02020", type: "dashed", width: 1.2 } }] },
  };
}

// Speed per NSA or ski brand, independent of the gate: the difference to the
// gate trend (speed_dev, sie/api.py); only the groups of this round, sorted by
// their median in the round (fastest on top), the median as a short line.
function groupSpeedChart(element, round, jumps, all, group) {
  const groupOf = (j) => (group === "nsa" ? j.country : j.ski_brand) || null;
  const byGroup = new Map();
  for (const j of jumps) {
    if (j.speed_dev === null || j.speed_dev === undefined || !groupOf(j)) continue;
    if (!byGroup.has(groupOf(j))) byGroup.set(groupOf(j), []);
    byGroup.get(groupOf(j)).push(j.speed_dev);
  }
  const list = [...byGroup.keys()].sort((a, b) => median(byGroup.get(a)) - median(byGroup.get(b)));
  const index = new Map(list.map((g, i) => [g, i]));
  const range = stepRange(all.map((j) => j.speed_dev), 0.5);
  const option = baseOption("Speed ± gate trend [km/h]", group === "nsa" ? "NSA" : "Ski brand");
  Object.assign(option.xAxis, { min: range[0], max: range[1] });
  Object.assign(option.yAxis, { min: -1, max: list.length });
  stepAxis(option.xAxis, 0.5, true);
  // Labels: NSA the flag and the median, ski brand the name and the median.
  const medians = new Map(list.map((g) => [g, median(byGroup.get(g))]));
  const labels = categoryLabels(group, list, medians, signed2);   // km/h: two digits
  stepAxis(option.yAxis, 1, true, labels.text);
  option.yAxis.axisLabel.rich = labels.rich;
  // As wide as the longest name (ski brand: «Stiebel-Eltron»), the title left of it.
  const width = labelWidth(group, list);
  option.grid.left = width + 26;
  option.yAxis.nameGap = width + 14;
  const shown = jumps.filter((j) => j.speed_dev !== null && j.speed_dev !== undefined && index.has(groupOf(j)));
  option.series = scatterSeries(shown, round, (j) => [j.speed_dev, index.get(groupOf(j))]);
  option.series.push(medianSeries(groupValues(shown, groupOf, (j) => j.speed_dev), (g) => index.get(g), null));
  if (state.comp.speed_slope !== null && state.comp.speed_slope !== undefined) {
    option.titleExtra = `gate trend ${state.comp.speed_slope.toFixed(2)} km/h per gate`;
  }
  option.series.push({ type: "line", silent: true, symbol: "none", data: [],
                       markLine: { silent: true, symbol: "none", lineStyle: { color: "#888", type: "dashed" },
                                   label: { show: false }, data: [{ xAxis: 0 }] } });
  const chart = makeChart(element, option);
  if (chart && typeof rowHover === "function") rowHover(chart, list.length);
}

// ---------- Fair: are wind and gate compensated fairly? ----------
// All rounds shown together. Each jump against the median DGW of the same
// jumper in the competition (jumpers with at least 3 jumps), so his strength
// drops out: «how much further than usual». Fair when a m/s or a gate costs in
// reality as many metres as the points give back (points ÷ meter value).
//   Wind: wind × (D+G − median): dashed the compensation, bent at 0 (head /
//         tail factor), the measured line bent at 0 too; between them orange
//         where under-compensated (real more than comp), violet over.
//   Gate: gate × (distance + wind metres − median), slope within the rounds.
//   Check: wind × (DGW − median): flat when fair.
// Slopes with ± (standard error) and the number of jumps.

// Least squares y = X·b: { b, se, n } (se from the residuals), null if singular.
function leastSquares(X, y) {
  const n = X.length;
  const k = X[0] ? X[0].length : 0;
  if (n <= k) return null;
  const A = Array.from({ length: k }, (_, p) => [...Array.from({ length: k }, (_, q) => X.reduce((s, x) => s + x[p] * x[q], 0)),
    ...Array.from({ length: k }, (_, q) => (p === q ? 1 : 0))]);
  for (let i = 0; i < k; i++) {   // Gauss-Jordan: A -> [I | inverse]
    let m = i;
    for (let r = i + 1; r < k; r++) if (Math.abs(A[r][i]) > Math.abs(A[m][i])) m = r;
    if (Math.abs(A[m][i]) < 1e-9) return null;
    [A[i], A[m]] = [A[m], A[i]];
    const f = A[i][i];
    A[i] = A[i].map((v) => v / f);
    for (let r = 0; r < k; r++) if (r !== i) { const g = A[r][i]; A[r] = A[r].map((v, c) => v - g * A[i][c]); }
  }
  const inv = A.map((row) => row.slice(k));
  const Xty = Array.from({ length: k }, (_, p) => X.reduce((s, x, i) => s + x[p] * y[i], 0));
  const b = inv.map((row) => row.reduce((s, v, q) => s + v * Xty[q], 0));
  const rss = X.reduce((s, x, i) => s + (y[i] - x.reduce((t, v, q) => t + v * b[q], 0)) ** 2, 0);
  const sigma2 = rss / (n - k);
  return { b, se: inv.map((row, p) => Math.sqrt(Math.max(0, row[p] * sigma2))), n };
}

// The data and the fits of Fair for some rounds: { error } or the factors,
// the jumps (list: each with its jumper's median DGW «base»), the wind fits on
// D+G (wind) and on DGW (check) and the gate fit.
function fairData(comp, rounds) {
  const hill = comp.hill || {};
  const pdf = comp.pdf_hill || {};
  const cert = competitionCertificates(comp).used || {};
  const pick = (...values) => values.find((v) => v !== null && v !== undefined && v !== "") ?? null;
  const has = (v) => v !== null && v !== undefined;
  const meter = pick(pdf.meter_value, hill.pts_per_m);
  const headPts = pick(cert.head_pts, pdf.headwind, hill.headwind);
  const tailPts = pick(cert.tail_pts, pdf.tailwind, hill.tailwind, headPts !== null ? headPts * 1.5 : null);
  if (!meter || headPts === null) return { error: "no meter value or wind factors for this hill" };
  // Points per gate (not the gate factor, which is per metre of inrun height):
  // the step of the gate points of the rounds (Lahti 4.6 = 7 pts/m × 0.66 m);
  // without gate points in the competition: the DGW value of the hill list.
  const steps = comp.rounds.flatMap((r) => {
    const list = Object.entries(r.gate_points || {}).map(([g, v]) => [Number(g), v]).sort((x, y) => x[0] - y[0]);
    return list.slice(1).map(([g, v], i) => Math.abs((v - list[i][1]) / (g - list[i][0])));
  }).filter((v) => v > 0);
  const gatePts = steps.length ? median(steps) : pick(hill.pts_gate_dgw);
  const headM = headPts / meter;
  const tailM = tailPts / meter;
  const gateM = gatePts !== null ? gatePts / meter : null;
  // D+G and DGW with the same points per gate everywhere (base gate 10 as the DGW)
  const dgOf = (j) => j.distance + (gatePts !== null ? (10 - j.gate) * gatePts / meter : 0);
  const dgwOf = (j) => dgOf(j) + (j.wpts || 0) / meter;
  const entries = rounds.flatMap((r) => jumpedOf(r).filter((j) => has(j.gate) && has(j.wind) && has(j.distance))
    .map((j) => ({ j, r })));
  const byJumper = new Map();
  entries.forEach(({ j }) => { if (!byJumper.has(j.fis_code)) byJumper.set(j.fis_code, []); byJumper.get(j.fis_code).push(dgwOf(j)); });
  const list = entries.filter(({ j }) => byJumper.get(j.fis_code).length >= 3)
    .map((e) => ({ ...e, base: median(byJumper.get(e.j.fis_code)) }));
  if (list.length < 10) return { error: "too few jumps (jumpers with at least 3 jumps)" };
  const tails = list.filter((e) => e.j.wind < 0).length;
  const withTail = tails >= 8;   // fewer tailwind jumps: no tail slope
  // Wind: bent at 0 (head and tail apart): y = a + head·max(w, 0) + tail·min(w, 0)
  const windFit = (yOf) => leastSquares(list.map((e) => (withTail ? [1, Math.max(e.j.wind, 0), Math.min(e.j.wind, 0)]
    : [1, Math.max(e.j.wind, 0)])), list.map(yOf));
  // Gate: slope within the rounds (each round its own level)
  const used = [...new Set(list.map((e) => e.r))];
  const yGate = (e) => e.j.distance + (e.j.wpts || 0) / meter - e.base;
  const gateLevels = new Set(list.map((e) => `${e.r.tab}|${e.j.gate}`));
  const gateFit = gateLevels.size > used.length
    ? leastSquares(list.map((e) => [...used.map((r) => (r === e.r ? 1 : 0)), e.j.gate]), list.map(yGate)) : null;
  return { meter, headPts, tailPts, gatePts, headM, tailM, gateM, dgOf, dgwOf, list, used, tails, withTail, yGate,
           wind: windFit((e) => dgOf(e.j) - e.base), check: windFit((e) => dgwOf(e.j) - e.base),
           gate: gateFit && { slope: gateFit.b[used.length], se: gateFit.se[used.length], n: gateFit.n },
           jumpers: new Set(list.map((e) => e.j.fis_code)).size };
}

// One factor as a calculation in points (Fair tab and Info): comp, real and
// diff each «pts ÷ meter value = m», diff from the values shown (so that it
// adds up), ± in metres; fair when the diff is within the ±.
// what: «Headwind» …, unit: «m/s» / «gate»; compPts, realM, se: from fairData.
// kind: head, tail or gate (who profits from a diff).
// brief (Overview › Short): only the bars, small, with n.
function fairValues(data, what, unit, compPts, realM, se, scale, kind, n, brief = false) {
  // real: the metres rounded to 0.1 m, the points from them (2.7 m × 2 = 5.4 pts)
  const r = (v, d = 1) => Math.round(v * 10 ** d) / 10 ** d;
  const comp = r(compPts, 2);
  const real = r(r(realM) * data.meter, 2);
  const diff = r(real - comp, 2);
  const meter = data.meter.toFixed(1);
  const sePts = r(se) * data.meter;
  // one decimal, two where one value needs them (4.25 pts ÷ 2 = 2.13 m): then
  // all points (and all metres) with two, the decimal points below each other
  const needs2 = (values) => values.some((v) => Math.abs(v * 10 - Math.round(v * 10)) > 1e-6);
  const dPts = needs2([comp, real, diff, sePts]) ? 2 : 1;
  const dM = needs2([comp, real, diff].map((v) => v / data.meter)) ? 2 : 1;
  const fmtD = (digits) => (v, signed) => {
    if (Math.abs(v) < 0.5 * 10 ** -digits) return (0).toFixed(digits);
    return signed ? signedText(v, digits) : v.toFixed(digits);
  };
  const fmt = fmtD(dPts);
  const fmtM = fmtD(dM);
  const diffM = diff / data.meter;
  const fair = Math.abs(diffM) <= se + 1e-9;
  // diff +: the points make up for less than it costs (under-compensated, orange),
  // diff −: for more (over-compensated, violet); who profits depends on the factor
  const tone = fair ? "" : diff > 0 ? "under" : "over";
  const verdict = fair ? '<b class="fair">fair</b> <span class="muted">(diff within ±)</span>'
    : `<b class="${tone}">${tone}-compensated</b>`;
  if (brief) {
    return fairBars(comp, real, sePts, tone, scale, fmt, 110, n);   // Short: narrow (as wide as the timeline)
  }
  const amount = `${fmt(Math.abs(diff))} pts per ${unit}`;
  const who = { head: "Jumpers with headwind", tail: "Jumpers with tailwind", gate: "Jumpers after a lower gate" }[kind];
  const effect = fair ? `Within ± ${fmt(sePts)} pts: no clear advantage or disadvantage.`
    : kind === "head"
      ? (diff > 0 ? `${who} keep an advantage of ${amount}.` : `${who} lose ${amount} too many.`)
      : (diff > 0 ? `${who} are short changed by ${amount}.` : `${who} get ${amount} too many.`);
  const line = (label, pts, extra, signed = false) =>
    `<tr><td class="lab">${label}</td><td class="num">${fmt(pts, signed)} pts</td><td class="op">÷</td>` +
    `<td class="num">${meter} pts/m</td><td class="op">=</td><td class="num">${fmtM(pts / data.meter, signed)} m</td><td>${extra}</td></tr>`;
  // ± in points from the metres shown (± 0.5 m × 2 = ± 1.0 pts)
  return fairBars(comp, real, sePts, tone, scale, fmt) +
    '<table class="info-table fair-values"><tbody>' +
    line("comp", comp, "") +
    line("real", real, `<span class="muted">± ${fmtM(r(se))} m</span>`) +
    line("diff", diff, verdict, true) + "</tbody></table>" +
    `<p class="fair-effect ${tone || "fair"}">${effect}</p>` +
    `<p class="fair-sum">${what} compensation was ${fmt(comp)} pts per ${unit}, real it was ${fmt(real)} pts.<br>` +
    `<span class="fair-n">n ${n} ${{ head: "jumps with headwind", tail: "jumps with tailwind", gate: "jumps" }[kind]}</span></p>`;
}

// The bars above the calculation: comp (grey, dashed) and real (blue, ± as a
// whisker), the part between them red / green when not fair; scale: the
// points at the right end (the same for all factors).
function fairBars(comp, real, sePts, tone, scale, fmt, width = 250, n = null) {
  const left = 36;
  const x = (v) => left + Math.max(0, Math.min(v, scale)) / scale * width;
  const label = (y, text) => `<text x="0" y="${y}" class="lab">${text}</text>`;
  const value = (y, v, extra = "") => `<text x="${x(Math.max(comp, real + sePts)) + 6}" y="${y}">${fmt(v)}${extra}</text>`;
  const [lo, hi] = [Math.min(comp, real), Math.max(comp, real)];
  const color = { under: FAIR_UNDER_COLOR, over: FAIR_OVER_COLOR }[tone];
  return `<svg class="fair-bars" width="${left + width + 70}" height="32">` +
    label(11, "comp") + label(27, "real") +
    `<rect x="${left}" y="2" width="${x(comp) - left}" height="11" class="comp"/>` +
    `<rect x="${left}" y="18" width="${x(real) - left}" height="11" class="real"/>` +
    (color && hi > lo ? `<rect x="${x(lo)}" y="18" width="${x(hi) - x(lo)}" height="11" fill="${color}"/>` : "") +
    (sePts > 0 ? `<path d="M${x(real - sePts)},23.5H${x(real + sePts)}M${x(real - sePts)},20V27M${x(real + sePts)},20V27" class="se"/>` : "") +
    value(11, comp, " pts") + value(27, real, ` ± ${fmt(sePts)}${n === null ? "" : ` · n ${n}`}`) + "</svg>";
}

// The three factors of fairData: [{ name, unit, html }] (html: the values or why not).
function fairFactors(data, brief = false) {
  const w = data.wind;
  const g = data.gate;
  // one scale for all bars: the largest comp or real + ±, up to whole 2 pts
  const tops = [];
  if (w) tops.push(data.headPts, (w.b[1] + w.se[1]) * data.meter);
  if (w && data.withTail) tops.push(data.tailPts, (w.b[2] + w.se[2]) * data.meter);
  if (g && data.gateM !== null) tops.push(data.gatePts, (g.slope + g.se) * data.meter);
  const scale = Math.max(2, Math.ceil(Math.max(...tops, 0) / 2) * 2);
  const none = (text) => `<p class="muted">${text}</p>`;
  const heads = data.list.filter((e) => e.j.wind > 0).length;
  return [
    { name: "Headwind", unit: "per m/s",
      html: w ? fairValues(data, "Headwind", "m/s", data.headPts, w.b[1], w.se[1], scale, "head", heads, brief) : none("no fit") },
    { name: "Tailwind", unit: "per m/s",
      html: w && data.withTail ? fairValues(data, "Tailwind", "m/s", data.tailPts, w.b[2], w.se[2], scale, "tail", data.tails, brief)
        : none(`too few tailwind jumps (${data.tails}, at least 8)`) },
    { name: "Gate", unit: "per gate",
      html: g && data.gateM !== null ? fairValues(data, "Gate", "gate", data.gatePts, g.slope, g.se, scale, "gate", g.n, brief)
        : none(data.gateM === null ? "no gate points" : "only one gate per round") },
  ];
}

// Fairness, row Check: DGW (wind and gate compensated) over the wind; fair
// when flat: the slopes head / tail in m per m/s with ±, 0 within ± = fair.
function fairCheck(data) {
  const c = data.check;
  if (!c) return '<p class="muted">no fit</p>';
  const part = (name, b, se) => {
    const fair = Math.abs(b) <= se;
    const text = Math.abs(b).toFixed(2);
    const sign = Number(text) === 0 ? "" : b > 0 ? "+" : "−";
    return `<b>${name}</b> ${sign}${text} ± ${se.toFixed(2)} m per m/s ` +
      `<span class="${fair ? "fair-ok" : "fair-off"}">${fair ? "flat: fair" : "not flat"}</span>`;
  };
  return `<p>${part("Headwind", c.b[1], c.se[1])}<br>` +
    (data.withTail ? part("Tailwind", c.b[2], c.se[2]) : `<span class="muted">Tailwind: too few jumps</span>`) + "</p>" +
    '<p class="muted">The DGW (distance with the gate and wind metres of the points) against the wind: when the ' +
    "points give back what the wind costs, the line is flat. Rising: headwind still helps (under-compensated), " +
    "falling: over-compensated.</p>";
}

// The colour of a round in Fair (as in the DGW charts).
function fairColors(comp) {
  const withValue = comp.rounds.filter((r) => jumpedOf(r).some(hasDgw));
  return (r) => ROUND_COLORS[withValue.indexOf(r) % ROUND_COLORS.length];
}

function fairDot(e, value, colorOf, size = 8) {
  return { value, jump: e.j, round: e.r, symbolSize: size, tip: roundTip(e.j, e.r),
           itemStyle: { color: colorOf(e.r), borderColor: "#333", borderWidth: 0.5, opacity: 0.85 } };
}

function fairYAxis(option, values) {
  Object.assign(option.yAxis, { min: Math.floor(Math.min(...values) / 5) * 5, max: Math.ceil(Math.max(...values) / 5) * 5 });
  alignAxis(option.yAxis);
}

// Wind: the measured line bent at 0; with compare: the compensation (dashed)
// and the area between them. range: the wind shown (Info: head or tail only).
// view: the part shown (Info: head or tail only; full screen: all of range).
function fairWindChart(element, data, colorOf, { yOf, yName, fit, compare, title, range, view = range, size = 8 }) {
  const { list } = data;
  const option = baseOption("Wind [m/s]  (+ headwind)", yName);
  Object.assign(option.xAxis, { min: view[0], max: view[1] });
  stepAxis(option.xAxis, 0.5, false);
  fairYAxis(option, list.map(yOf));
  option.series = [{ type: "scatter", z: 3, data: list.map((e) => fairDot(e, [e.j.wind, yOf(e)], colorOf, size)) }];
  if (fit) {
    const a = fit.b[0];
    const measured = (w) => a + fit.b[1] * Math.max(w, 0) + (data.withTail ? fit.b[2] * Math.min(w, 0) : 0);
    const from = data.withTail ? range[0] : Math.max(range[0], 0);
    const xs = [from, Math.min(Math.max(0, from), range[1]), range[1]];
    option.series.push({ type: "line", name: FAIR_REAL, z: 4, symbol: "none", silent: true, data: xs.map((w) => [w, measured(w)]),
                         lineStyle: { color: "#2f5bd3", width: 2 }, itemStyle: { color: "#2f5bd3" } });
    if (compare) {
      const fair = (w) => a + data.headM * Math.max(w, 0) + data.tailM * Math.min(w, 0);
      const zero = Math.min(Math.max(0, range[0]), range[1]);
      option.series.push({ type: "line", name: FAIR_COMP, z: 4, symbol: "none", silent: true,
                           data: [range[0], zero, range[1]].map((w) => [w, fair(w)]),
                           lineStyle: { color: "#555", width: 1.5, type: "dashed" }, itemStyle: { color: "#555" } });
      // between the lines: orange = under-compensated (real steeper than comp), violet = over
      const area = (lo, hi) => Array.from({ length: 25 }, (_, i) => {
        const w = lo + (hi - lo) * i / 24;
        return [w, measured(w), fair(w)];
      });
      const parts = [area(from, Math.max(from, zero)), area(Math.max(zero, range[0]), range[1])]
        .filter((part) => part[0][0] < part[part.length - 1][0]);
      option.series.push({ type: "custom", z: 2, silent: true, clip: true, data: parts.map((_, i) => [i]), encode: { x: 0, y: 0 },
        renderItem: (params, api) => {
          const part = parts[params.dataIndex];
          // measured above the compensation: further than the points take away (head) or
          // less short than they give back (tail): an advantage on both sides
          const above = part.reduce((sum, [, mv, fv]) => sum + (mv - fv), 0) > 0;
          // headwind side (w ≥ 0): real above comp = steeper = under; tailwind side: the other way
          const head = part[part.length - 1][0] > 0;
          const under = head ? above : !above;
          const poly = [...part.map(([w, mv]) => api.coord([w, mv])), ...[...part].reverse().map(([w, , fv]) => api.coord([w, fv]))];
          return { type: "polygon", shape: { points: poly },
                   style: { fill: under ? FAIR_UNDER_AREA : FAIR_OVER_AREA } };
        } });
      // only for the legend: the colours of the areas
      option.series.push({ type: "scatter", name: FAIR_UNDER, data: [], itemStyle: { color: FAIR_UNDER_COLOR } },
                         { type: "scatter", name: FAIR_OVER, data: [], itemStyle: { color: FAIR_OVER_COLOR } });
    }
  }
  option.titleExtra = title;
  option.legend = fairLegend(Boolean(fit), compare && "areas");
  const chart = makeChart(element, option);
  // full screen (double click): the legend; Info: the whole wind range, back: the part again
  element.redraw = () => {
    const full = element.classList.contains("maximized");
    const [min, max] = full || view === range ? range : view;
    const show = full && Boolean(fit);
    chart.setOption({ xAxis: { min, max }, legend: [{ show }, { show }],
                      title: { text: `{s|${full && view !== range ? "Headwind and tailwind" : title}}` } });
  };
}

// The names of the lines and the legend in the full window (small: none).
const FAIR_REAL = "real: measured (each jump against the median DGW of the jumper)";
const FAIR_COMP = "comp: what the points give back (points ÷ meter value)";
const FAIR_UNDER = "under-compensated (real more than comp)";
const FAIR_OVER = "over-compensated (real less than comp)";
const FAIR_UNDER_COLOR = "rgba(230,126,0,0.75)";    // orange
const FAIR_OVER_COLOR = "rgba(122,63,181,0.7)";     // violet
const FAIR_UNDER_AREA = "rgba(230,126,0,0.22)";
const FAIR_OVER_AREA = "rgba(122,63,181,0.2)";
function fairLegend(lines, compare = true) {
  // two legends: the lines (thin icons: solid, dashed), below them the areas
  const base = { show: false, left: 70, orient: "vertical", textStyle: { fontSize: 12 },
                 backgroundColor: "rgba(255,255,255,0.85)" };
  if (!lines) return [{ ...base, data: [] }, { ...base, data: [] }];
  return [
    { ...base, top: 26, itemWidth: 28, itemHeight: 3,
      data: [{ name: FAIR_REAL, icon: "rect" },
             ...(compare ? [{ name: FAIR_COMP, icon: "path://M0,0H7V2H0Z M10,0H17V2H10Z M20,0H27V2H20Z" }] : [])] },
    { ...base, top: 62, itemWidth: 28, itemHeight: 10,
      data: compare === "areas" ? [{ name: FAIR_UNDER, icon: "rect" }, { name: FAIR_OVER, icon: "rect" }] : [] },
  ];
}

// Gate: the slope within the rounds (blue) and the compensation (dashed).
function fairGateChart(element, data, colorOf, { title, size = 8, yName = "Distance + wind metres − median DGW [m]" }) {
  const { list } = data;
  const option = baseOption("Gate", yName);
  const gateValues = list.map((e) => e.j.gate);
  Object.assign(option.xAxis, { min: Math.min(...gateValues) - 1, max: Math.max(...gateValues) + 1 });
  stepAxis(option.xAxis, 1, true);
  const ys = list.map(data.yGate);
  fairYAxis(option, ys);
  // the rounds side by side at each gate (a little apart)
  option.series = [{ type: "scatter", z: 3, data: list.map((e) => fairDot(e,
    [e.j.gate + (data.used.indexOf(e.r) - (data.used.length - 1) / 2) * 0.08, data.yGate(e)], colorOf, size)) }];
  if (data.gate && data.gateM !== null) {
    const [mg, my] = [gateValues.reduce((sum, v) => sum + v, 0) / gateValues.length, ys.reduce((sum, v) => sum + v, 0) / ys.length];
    const ends = [option.xAxis.min + 0.5, option.xAxis.max - 0.5];
    option.series.push({ type: "line", name: FAIR_REAL, z: 4, symbol: "none", silent: true,
                         data: ends.map((g) => [g, my + data.gate.slope * (g - mg)]),
                         lineStyle: { color: "#2f5bd3", width: 2 }, itemStyle: { color: "#2f5bd3" } });
    option.series.push({ type: "line", name: FAIR_COMP, z: 4, symbol: "none", silent: true,
                         data: ends.map((g) => [g, my + data.gateM * (g - mg)]),
                         lineStyle: { color: "#555", width: 1.5, type: "dashed" }, itemStyle: { color: "#555" } });
    // between the lines (they cross at the mean): orange = under-compensated
    // (real steeper than comp), violet = over-compensated
    const fill = data.gate.slope > data.gateM ? FAIR_UNDER_AREA : FAIR_OVER_AREA;
    const triangles = [[ends[0], mg], [mg, ends[1]]];
    option.series.push({ type: "custom", z: 2, silent: true, clip: true, data: triangles.map((_, i) => [i]), encode: { x: 0, y: 0 },
      renderItem: (params, api) => {
        const [a, b] = triangles[params.dataIndex];
        const end = a === mg ? b : a;
        const points = [[mg, my], [end, my + data.gate.slope * (end - mg)], [end, my + data.gateM * (end - mg)]];
        return { type: "polygon", shape: { points: points.map((pt) => api.coord(pt)) }, style: { fill } };
      } });
    option.series.push({ type: "scatter", name: FAIR_UNDER, data: [], itemStyle: { color: FAIR_UNDER_COLOR } },
                       { type: "scatter", name: FAIR_OVER, data: [], itemStyle: { color: FAIR_OVER_COLOR } });
  }
  option.titleExtra = title;
  option.legend = fairLegend(Boolean(data.gate && data.gateM !== null), "areas");
  const chart = makeChart(element, option);
  element.redraw = () => {
    const show = element.classList.contains("maximized") && Boolean(data.gate);
    chart.setOption({ legend: [{ show }, { show }] });
  };
}


// ---------- DGW3: all rounds in one chart over the whole workspace ----------
// Bands of the DGW of the ranks (podium, top 10 … top 80; hover: the round and
// the DGW at the upper and lower rank of the band); a change of codex: a grey
// line with «0389 · Do 10.12.», a change of day: dotted with the date.
// Jumpers of the favourite NSA: large balls in the colour code by age (oldest
// brown, then red, orange …) joined from round to round (white edge),
// dashed where he left out a round; his name and last DGW on the right; hover: his whole
// line in full colour, the others pale (favSelect). All other jumpers: small white balls, side by side where the DGW
// is (nearly) the same.
// From Top 60 red: rank 51 and worse, beyond the qualification of the World Cup (50).
const DGW_BANDS = [
  ["Podium", 3, "#f2b84b"], ["Top 10", 10, "#3f9a6b"], ["Top 20", 20, "#79c095"],
  ["Top 30", 30, "#b6e0c4"], ["Top 40", 40, "#85a9dd"], ["Top 50", 50, "#c0d3ef"],
  ["Top 60", 60, "#e8875a"], ["Top 70", 70, "#f5bd9e"], ["Top 80", 80, "#fbe0d2"],
];
const DGW3_NAMES = 130;    // least room for the names right of the last column

// The jumpers of the favourite NSAs in the rounds, each with a colour by age:
// the oldest brown, then red, orange … (year unknown: last). Up to violet as the gate colours, then turquoise, pink and
// black (not the grey and white of the gates: hardly different); more than 13: from the beginning again.
const FAV_COLORS = [1, 2, 3, 4, 5, 6, 7].map((i) => GATE_COLORS[i]).concat(["#00b8d4", "#ff6fb5", "#000000", "#9ccc00", "#8a8a8a", "#1a237e"]);
// Map fis_code -> { short, color }.
function favouriteColors(rounds) {
  const found = new Map();
  rounds.forEach((r) => jumpedOf(r).filter(isFavourite).forEach((j) => {
    if (!found.has(j.fis_code)) found.set(j.fis_code, { short: j.short || j.name_pdf, birth: j.birth_year, dob: j.dob || "", name: j.name_pdf || "" });
  }));
  [...found.values()].sort((a, b) => (a.birth ?? 9999) - (b.birth ?? 9999) || a.name.localeCompare(b.name))
    .forEach((fav, i) => { fav.color = FAV_COLORS[i % FAV_COLORS.length]; });
  return found;
}

// Stacked bars of the DGW bands, one bar per list (DGW of a round, best
// first): an invisible base up to the last rank, then the bands between the
// DGW of the ranks n (last), 80, 70 … 10, 3 and 1. A band is named by the group
// of its lower rank (37 jumpers: rank 37-30 = Top 40); hover: the round and the
// DGW at the upper and lower rank of the band. DGW3 upright, F1 lying.
// text(value, slot): the value in the tooltip (F1: the lists are shifted). opacity: BANDS_PALE behind lines and balls.
const BANDS_PALE = 0.45;
function dgwBandSeries(lists, tabs, barWidth = "55%", text = (v) => `DGW ${fmt(v)} m`, opacity = 1) {
  const at = (list, rank) => list[rank - 1];
  const rankName = (rank, n) => (rank === 1 ? "1st"
    : rank === n && ![3, 10, 20, 30, 40, 50, 60, 70, 80].includes(rank) ? `Last (${n}.)`
      : rank === 3 ? "Top 3" : `Top ${rank}`);
  const heights = new Map([["base", []], ...[...DGW_BANDS].reverse().map(([name]) => [name, []])]);
  lists.forEach((list, slot) => {
    heights.forEach((data) => data.push(null));
    const n = list.length;
    if (!n) return;
    const bounds = [n, ...[80, 70, 60, 50, 40, 30, 20, 10, 3].filter((r) => r < n), 1];
    const base = heights.get("base");
    base[base.length - 1] = at(list, n);
    for (let k = 0; k + 1 < bounds.length; k += 1) {
      const [low, high] = [bounds[k], bounds[k + 1]];
      const band = DGW_BANDS.find(([, rank]) => rank >= low) || DGW_BANDS[DGW_BANDS.length - 1];
      const data = heights.get(band[0]);
      const last = data[data.length - 1];
      const height = round1((last ? last.value : 0) + at(list, high) - at(list, low));
      // A band of two pieces (more than 80 jumpers: n-80 and 80-70 are Top 80): both together.
      const [top, bottom] = last ? [Math.min(last.top, high), last.bottom] : [high, low];
      const tip = `<b>${tabs[slot]}</b><br>${rankName(top, n)}: ${text(at(list, top), slot)}` +
        `<br>${rankName(bottom, n)}: ${text(at(list, bottom), slot)}`;
      data[data.length - 1] = { value: height, tip, top, bottom };
    }
  });
  const series = [{ name: "base", type: "bar", stack: "dgw", barWidth, silent: true,
                    itemStyle: { color: "transparent" }, data: heights.get("base") }];
  for (const [name, , color] of [...DGW_BANDS].reverse()) {
    // thin white line between the bands
    series.push({ name, type: "bar", stack: "dgw", barWidth, itemStyle: { color, borderColor: "#fff", borderWidth: 1, opacity },
                  emphasis: { disabled: true },
                  data: heights.get(name) });
  }
  return series;
}

// The same chart for another value (Judges · Compare rounds). low: values far below the others (falls) are drawn as a red ▼ at
// the bottom, so they do not press the scale together.
const BANDS_DGW = { what: "DGW", value: (j) => j.dgw, step: 5, axis: "DGW [m]", unit: " m" };
const BANDS_JUDGES = { what: "Judges points", value: (j) => j.jpts, step: 1, axis: "Judges points", unit: "", low: true };

function renderDgw3(workspace, cfg = BANDS_DGW) {
  const hasValue = (j) => cfg.value(j) !== null && cfg.value(j) !== undefined;
  // rounds without judges left out
  const shown = state.comp.rounds.filter((r) => !state.hiddenRounds.has(r.tab) && (cfg === BANDS_DGW || jumpedOf(r).some(hasValue)));
  const slots = shown;   // the categories; codex and day changes: lines between them
  const sorted = slots.map((r) => (r ? jumpedOf(r).filter(hasValue).map(cfg.value).sort((a, b) => b - a) : []));
  if (!sorted.some((list) => list.length)) {
    workspace.innerHTML = `<p class="placeholder">No ${cfg.what} in ${cfg === BANDS_DGW ? "this competition" : "the rounds shown"}.</p>`;
    return;
  }
  const section = document.createElement("section");
  section.className = "round-row";
  section.innerHTML = `<div class="round-title">${cfg.what} of all rounds<span>bands: ${cfg.what} of the ranks · ` +
    'balls joined: favourite NSA (dashed: round left out) · white: the others · ' +
    'click lines, balls (white too) or names to compare them (again: release)' + (cfg.low ? " · red ▼: below the scale (fall)" : "") + "</span></div>" +
    '<div class="chart full"></div>';
  workspace.append(section);
  const element = section.querySelector(".chart");
  element.style.width = `${workspace.clientWidth - 32}px`;
  element.style.height = `${Math.max(380, workspace.clientHeight - TITLE_HEIGHT - 24)}px`;

  const series = dgwBandSeries(sorted, slots.map((r) => (r ? r.tab : "")), "55%", (v) => `${cfg.what} ${fmt(v)}${cfg.unit}`, BANDS_PALE);
  const values = sorted.flat().sort((a, b) => a - b);
  // low: down to 2 below the worst 5 % of the jumps
  const lowest = cfg.low ? Math.max(values[0], quantile(values, 0.05) - 2) : values[0];
  const [yMin, yMax] = [Math.floor(lowest / cfg.step) * cfg.step - cfg.step, Math.ceil(values[values.length - 1] / cfg.step) * cfg.step + (cfg.low ? cfg.step : 0)];
  const isLow = (j) => cfg.value(j) < yMin;
  const at = (j) => (isLow(j) ? yMin + (yMax - yMin) * 0.015 : cfg.value(j));   // the height in the chart
  const lowMark = (item) => (isLow(item.jump) ? { ...item, symbol: "triangle", symbolRotate: 180, symbolSize: Math.max(10, item.symbolSize - 2),
    itemStyle: { ...item.itemStyle, color: "#d22" } } : item);
  // Pixels per metre (about), for spreading balls of the same DGW side by side.
  const perMetre = (Math.max(380, workspace.clientHeight - TITLE_HEIGHT - 24) - 76) / (yMax - yMin);

  // Favourite NSA: one colour per jumper by age (favouriteColors); the others
  // white balls, balls of (nearly) the same DGW side by side (beeswarm).
  const favs = favouriteColors(shown);
  const favourites = new Map();   // fis_code -> { short, color, points: [{ slot, jump, round }] }
  const others = [];
  slots.forEach((r, slot) => {
    if (!r) return;
    const placed = [];   // [dy px, dx px] of the balls in this column
    // judges points: many jumps with the same value, so the white balls beside the large ones of the favourites
    if (cfg.low) jumpedOf(r).filter((j) => hasValue(j) && isFavourite(j)).forEach((j) => [0, -7, 7].forEach((dx) => placed.push([at(j) * perMetre, dx])));
    jumpedOf(r).filter(hasValue).sort((a, b) => cfg.value(b) - cfg.value(a)).forEach((j) => {
      if (isFavourite(j)) {
        if (!favourites.has(j.fis_code)) favourites.set(j.fis_code, { ...favs.get(j.fis_code), points: [] });
        favourites.get(j.fis_code).points.push({ slot, jump: j, round: r });
        return;
      }
      const y = at(j) * perMetre;
      const near = placed.filter(([py]) => Math.abs(py - y) < 6.5);
      let dx = 0;
      for (let k = 1; near.some(([, px]) => px === dx); k += 1) dx = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 7;
      placed.push([y, dx]);
      others.push(lowMark({ value: [slot, at(j)], jump: j, round: r, symbolSize: 6, symbolOffset: [dx, 0],
                            itemStyle: { color: "#fff", borderColor: "#333", borderWidth: 0.8 } }));
    });
  });
  // Lines from ball to ball (white edge): dashed where a round lies between (left out).
  const favLines = new Map();   // fis_code -> { color, points, slots }
  // the picked jumpers of other NSAs (a click on a white ball) are drawn like the favourites
  const sync = () => {
    favFocus.sync(favourites, (fis, color) => {
      const points = slots.flatMap((r, slot) => jumpedOf(r).filter((j) => j.fis_code === fis && hasValue(j)).map((jump) => ({ slot, jump, round: r })));
      return points.length ? { short: points[0].jump.short || points[0].jump.name_pdf, color, points } : null;
    });
    favLines.clear();
    for (const [fis, fav] of favourites) {
      favLines.set(fis, { color: fav.color, points: fav.points.map((p) => [p.slot, at(p.jump)]), slots: fav.points.map((p) => p.slot) });
    }
  };
  sync();
  const white = () => others.filter((item) => !favourites.has(item.jump.fis_code));
  series.push(favSegments(favLines));
  series.push(breakSeries(roundBreaks(slots, true), true, yMax));
  series.push({ id: "others", type: "scatter", z: 3, symbol: "circle", data: white() });
  // favourites with the same value in a round: their balls 9 px apart
  const beside = (fis, p) => {
    const same = [...favourites].filter(([, fav]) => fav.points.some((q) => q.slot === p.slot && at(q.jump) === at(p.jump))).map(([key]) => key);
    return (same.indexOf(fis) - (same.length - 1) / 2) * 9;
  };
  // (the names on the right: dgw3Names, as graphics)
  // (the pale ones first: under the others)
  const balls = () => [...favourites].sort(([a], [b]) => favFocus.has(a) - favFocus.has(b)).flatMap(([fis, fav]) => fav.points.map((p) => lowMark({
    value: [p.slot, at(p.jump)], jump: p.jump, round: p.round, symbolSize: 16, symbolOffset: [beside(fis, p), 0],
    itemStyle: { color: sphere(fav.color), borderColor: "#fff", borderWidth: 1.5, opacity: favFocus.has(fis) ? 1 : 0.2 } })));
  series.push({ id: "favBalls", type: "scatter", z: 6, symbol: "circle", data: balls() });

  const option = {
    animation: false,
    // DGW axis on the left, the names of the jumpers on the right (as in SJELO over time)
    grid: { left: 60, right: dgw3Right(favourites, slots.length - 1, cfg), top: 40, bottom: 36 },
    tooltip: { trigger: "item", borderColor: "#e06666", padding: [6, 10],
               formatter: (p) => (p.data && p.data.tip ? p.data.tip
                 : p.data && p.data.jump ? tooltip(p.data.jump, p.data.round) : "") },
    legend: { top: 6, left: 60, right: 60, itemWidth: 14, itemHeight: 10, itemGap: 12,
              textStyle: { fontSize: 12 }, data: DGW_BANDS.map(([n]) => n) },
    xAxis: { type: "category", data: slots.map((r) => `${r.tab} ${r.label}`),
             axisTick: { show: false }, axisLabel: { fontSize: 12, interval: 0 } },
    yAxis: { type: "value", name: cfg.axis, nameLocation: "middle", nameGap: 44,
             nameTextStyle: { fontWeight: 600, fontSize: 12 }, axisLabel: { fontSize: 11, formatter: `{value}${cfg.unit}` },
             min: yMin, max: yMax, ...(cfg.low ? { interval: yMax - yMin > 20 ? 2 : 1 } : {}) },
    toolbox: { right: 4, top: 0, itemSize: 12, feature: { saveAsImage: { title: "Save as PNG" } } },
    series,
  };
  const chart = makeChart(element, option);
  let names = [];   // the places of the names: [fis_code, left, right, y]
  const update = () => { if (!chart.isDisposed()) names = dgw3Names(chart, favourites, slots.length - 1, cfg, at); };
  favSelect(chart, favLines, () => { sync(); chart.setOption({ grid: { right: dgw3Right(favourites, slots.length - 1, cfg) }, series: [{ id: "others", data: white() }, { id: "favBalls", data: balls() }] }); update(); },
    (x, y) => { const hit = names.find(([, x1, x2, at]) => x >= x1 && x <= x2 && Math.abs(y - at) <= 7); return hit ? hit[0] : null; });
  new ResizeObserver(() => requestAnimationFrame(update)).observe(element);
}

// The names on the right like SJELO over time: «DESCHWANDEN G. 124.4» (the DGW of his last round shown; with the round where
// it is not the last one: «WASSER Y. 103.5 · 06C»), at the height of the last ball, moved apart where too close, a thin line
// in his colour from the ball. Pale: favFocus. Returns the places [fis_code, left, right, y].
const dgw3Label = (fav, lastSlot, cfg) => {
  const last = fav.points[fav.points.length - 1];
  return `${shortName(last.jump)} ${fmt(cfg.value(last.jump))}${last.slot < lastSlot ? ` · ${last.round.tab}` : ""}`;
};
const dgw3Right = (favourites, lastSlot, cfg) => Math.max(DGW3_NAMES,
  ...[...favourites.values()].map((fav) => Math.ceil(dgw3Label(fav, lastSlot, cfg).length * 6.6) + 38));

function dgw3Names(chart, favourites, lastSlot, cfg, at) {
  const grid = chart.getModel().getComponent("grid").coordinateSystem.getRect();
  const gap = 14;
  const edge = grid.x + grid.width;
  const ends = [...favourites].map(([fis, fav]) => {
    const last = fav.points[fav.points.length - 1];
    const [x, y] = chart.convertToPixel({ xAxisIndex: 0, yAxisIndex: 0 }, [last.slot, at(last.jump)]);
    return { fis, fav, x, y, at: y };
  }).sort((p, q) => p.y - q.y);
  ends.forEach((end, i) => { if (i) end.at = Math.max(end.at, ends[i - 1].at + gap); });   // push down where too close …
  for (let i = ends.length - 1; i >= 0; i--) {   // … and back up at the bottom
    ends[i].at = Math.min(ends[i].at, i === ends.length - 1 ? grid.y + grid.height - 6 : ends[i + 1].at - gap);
  }
  const elements = [];
  const places = ends.map(({ fis, fav, x, y, at: height }) => {
    const opacity = favFocus.has(fis) ? 1 : 0.2;
    elements.push({ type: "polyline", silent: true, z: 3, shape: { points: [[x, y], [edge, y], [edge + 18, height]] },
      style: { stroke: fav.color, lineWidth: 1, fill: null, opacity: 0.6 * opacity } });
    elements.push({ type: "text", silent: true, z: 7, x: edge + 22, y: height,
      style: { text: dgw3Label(fav, lastSlot, cfg), fill: "#222", font: "11px sans-serif", opacity, align: "left", verticalAlign: "middle" } });
    return [fis, edge + 18, chart.getWidth(), height];
  });
  chart.setOption({ graphic: elements }, { replaceMerge: ["graphic"] });
  return places;
}

function round1(value) {
  return Math.round(value * 10) / 10;
}

// ---------- round tabs: ranking table ----------
// [header, value, kind, options]; group: vertical line after the column;
// bar: bar length in the column (full = best of the round, empty = so far behind).
const TABLE_COLUMNS = [
  ["Rk", (j) => j.rank, "num", { bold: true, title: "Rank (2nd round: also the jumpers of the 1st round only, grey, ranked " +
    "after the finalists by their points; a DSQ in the 2nd round loses the 1st round too)" }], ["Bib", (j) => j.bib, "num"],
  ["Start", (j) => j.order, "num", { label: "St.", title: "Start order" }], ["Name", (j) => j.name_pdf, "name"],
  ["NSA", (j) => nsaText(j), "text"], ["YoB", (j) => j.birth_year, "num", { group: true }],
  // a rank at the end of its section (the same as in the tooltip): speed of the
  // same gate «3/28», the others of all («Rk /57» in the head)
  ["Speed", (j) => j.speed, "num1", { title: "Speed in km/h (under 50 km/h or more than 6 km/h off the gate trend: not measured, left out)" }],
  ["±Trend", (j) => j.speed_dev, "dev", { title: "±Trend: the speed less the gate trend of the competition, in km/h.\n" +
    "The trend: how much faster per gate higher (from all rounds), the level of the round: its median.\n" +
    "+ green: faster than expected from his gate, − red: slower." }],
  ["SpRk", (j) => ofText(j.speed_gate_rank, j.speed_gate_rank_of), "rk", { group: true, label: "Rk", title: "Speed rank of the same gate" }],
  ["Dist.", (j) => j.distance, "num1", { bold: true, bar: 30, title: "Distance in m · bar: full = longest of the round, " +
    "empty = 30 m shorter" }],
  ["±Med", (j) => j.distance_dev, "dev", { title: "±Med: distance less the median of the jumpers of the same gate, in m" }],
  ["Dpts", (j) => j.dpts, "num1", { bold: true, title: "Distance points (from the list, or K point and meter value)" }],
  ["DRk", (j) => j.distance_rank, "rk", { group: true, label: "Rk", of: true, title: "Distance rank of the round" }],
  ["Wind", (j) => j.wind, "num2", { diverging: 3, title: "Wind in m/s (+ headwind, − tailwind).\n" +
    "Bar from the middle line: green to the right = headwind, red to the left = tailwind, full at 3 m/s." }],
  ["Wpts", (j) => j.wpts, "num1", { bold: true, title: "Wind points (− for headwind, + for tailwind)" }],
  ["WRk", (j) => j.wind_rank, "rk", { group: true, label: "Rk", of: true, title: "Wind rank of the round (as in the tooltip)" }],
  ["Gate", (j) => j.gate, "gate", { title: "Gate jumped · «9 (10)»: coach request, in brackets the jury gate; " +
    "green: reached 95 % of HS (points kept), red: not" }],
  ["Gpts", (j) => j.gate_pts, "num1", { group: true, bold: true, title: "Gate points (+ lower gate than the base, − higher)" }],
  ["A", (j) => j.j_a, "num1"], ["B", (j) => j.j_b, "num1"], ["C", (j) => j.j_c, "num1"],
  ["D", (j) => j.j_d, "num1"], ["E", (j) => j.j_e, "num1"], ["Jpts", (j) => j.jpts, "num1", { bold: true }],
  ["JRk", (j) => j.jury_rank, "rk", { group: true, label: "Rk", of: true, title: "Judges rank of the round" }],
  ["Rpts", (j) => j.rpts, "num1", { bold: true, bar: 60, title: "Points of the round · bar: full = best, empty = 60 points behind" }],
  ["Rd Rk", (j) => j.round_rank, "num", { group: true, title: "Rank of the round (this round alone)" }],
  ["Total", (j) => j.total, "num1", { bar: 120, group: true, bold: true, title: "Total points · bar: full = best, empty = 120 behind" }],
  ["DGW", (j) => j.dgw, "num1", { bar: 30, title: "DGW: the distance corrected for gate and wind, in m:\n" +
    "distance + (gate points + wind points) ÷ meter value. Bar: full = best, empty = 30 m behind." }],
  ["DGW Rk", (j) => j.dgw_rank, "num", { group: true, title: "Rank by DGW in the round" }],
  ["Time", (j) => (j.time ? String(j.time).slice(0, 5) : null), "text", { title: "Time of the jump: not exact, " +
    "interpolated between the times printed in the lists (start of the round, some jumps)" }],
  ["Status", (j) => [j.status === "Not Qualified" ? null : j.status, j.status_round, j.dsq_reason].filter(Boolean).join(" "), "text",
    { title: "DSQ, NPS (red), DNS (blue); in the 2nd round with the round it happened in" }],
];

// One cell of a ranking table; best: best value of the round (bar columns).
function tableCell(j, [, get, kind, options = {}], best, codex = null) {
  const classes = [options.group ? "group" : "", options.bold ? "bold" : ""];
  const v = get(j);
  let style = "";
  if (options.bar && typeof v === "number" && Number.isFinite(best)) {
    const share = Math.max(0, Math.min(1, (options.bar - (best - v)) / options.bar));
    style = ` style="background-image:linear-gradient(to right, #b9d3f0 ${share * 100}%, transparent ${share * 100}%)"`;
  }
  if (options.diverging && typeof v === "number") {
    // zero in the middle of the cell: negative red to the left, positive green to the right (full at ±diverging)
    const half = Math.min(1, Math.abs(v) / options.diverging) * 50;
    const [from, to, color] = v < 0 ? [50 - half, 50, "#f3b8b8"] : [50, 50 + half, "#b8deb2"];
    style = ` style="background-image:linear-gradient(to right, transparent ${from}%, ${color} ${from}%, ${color} ${to}%, transparent ${to}%),` +
      `linear-gradient(to right, transparent calc(50% - 0.5px), #c8c8d0 calc(50% - 0.5px), #c8c8d0 calc(50% + 0.5px), transparent calc(50% + 0.5px))"`;
  }
  if (kind === "gate" && j.coach_gate) {
    classes.push("num", j.coach_success ? "green" : j.coach_success === false ? "red" : "");
    return `<td class="${classes.join(" ")}" title="Coach request, jury gate ${j.gate_jury ?? "–"}">${j.gate ?? ""} (${j.gate_jury ?? "–"})</td>`;
  }
  if (kind === "behind" && typeof v === "number") {   // a click: he against the first (Points · Jumpers)
    const text = v ? `−${fmt(v)}` : "0.0";
    return `<td class="${classes.join(" ")} num">${options.link ? `<a href="#" data-duel="${j.fis_code}">${text}</a>` : text}</td>`;
  }
  if (kind === "move" && typeof v === "number") {
    return `<td class="${classes.join(" ")} num ${v > 0 ? "green" : v < 0 ? "red" : ""}">${v ? `${v > 0 ? "▲" : "▼"}${Math.abs(v)}` : "="} <small>(${j.rank + v})</small></td>`;
  }
  if (kind === "sjp") {   // data-sjp: filled in when the field strengths are here (loadSjp)
    const tip = v && [`Points for rank ${v.rank} = ${v.perRank.toFixed(2)} (win = 100)`, `Field strength = ${v.strength.toFixed(2)} %`,
      `SJP points: ${v.strength.toFixed(2)} % × ${v.perRank.toFixed(2)} = ${(v.strength * v.perRank / 100).toFixed(2)} → ${v.points}`].join("\n");
    return `<td class="${classes.join(" ")} num sjp"${j.final_rank ? ` data-sjp="${j.round.round_id}"` : ""}` +
      `${v ? ` title="${escapeHtml(tip)}">${v.points}` : ">"}</td>`;
  }
  if (v === null || v === undefined || v === "") return `<td class="${classes.join(" ")}${kind === "html" ? " dgw-parts" : ""}"></td>`;
  if (kind === "text") return `<td class="${classes.join(" ")}">${escapeHtml(v)}</td>`;
  if (kind === "daytime") {   // «Mo 13:51»
    const day = j.round && j.round.date;
    return `<td class="${classes.join(" ")} num">${day ? `<span class="wd">${weekdayDate(day).split(" ")[0]}</span> ` : ""}${escapeHtml(v)}</td>`;
  }
  if (kind === "round") return `<td class="${classes.join(" ")}"><a href="#comp=${j.round.comp_id}&tab=results.${j.round.tab}" data-round="${j.round.round_id}">${escapeHtml(v)}</a></td>`;
  if (kind === "name") return `<td class="${classes.join(" ")}">${jumperLink(j.fis_code, escapeHtml(v))}${cardMark(j.fis_code, (j.round && j.round.date) || j.date || (state.comp && state.comp.date))}${pointMark(codex, j.fis_code)}</td>`;
  if (kind === "html") return `<td class="${classes.join(" ")} dgw-parts">${v}</td>`;   // built here, escaped
  if (kind === "pdf") {
    // straight to FIS when the link is known (pdf_link), else through the server
    const href = j.round.rl_url || `/pdf/${v}/rl`;
    return `<td class="${classes.join(" ")} pdf"><a href="${escapeHtml(href)}" target="_blank" rel="noopener" ` +
      `title="FIS result list ${escapeHtml(j.round.source_rl)}">PDF</a></td>`;
  }
  // «8/48»: the rank bold only in a competition round (compBold), «/48» smaller
  const compRound = options.compBold && j.round && j.round.round_type === "W";
  if (kind === "rank") return `<td class="${classes.join(" ")} num">${rankHtml(v, compRound)}</td>`;
  if (kind === "rk") return `<td class="${classes.join(" ")} num rk">${rankHtml(v)}</td>`;   // small, grey
  if (kind === "dev") {
    classes.push("num", v > 0 ? "green" : v < 0 ? "red" : "");
    return `<td class="${classes.join(" ")}">${v > 0 ? "+" : ""}${fmt(v)}</td>`;
  }
  classes.push("num");
  const digits = kind === "num2" ? 2 : kind === "num1" ? 1 : 0;
  return `<td class="${classes.join(" ")}"${style}>${digits ? fmt(v, digits) : escapeHtml(v)}</td>`;
}

// The rows of a ranking table: the jumpers of the round (sorted by the
// column), then in a later competition round (2nd round) the jumpers of the
// earlier ones only (grey, by their points after the finalists: a DSQ of the
// 2nd round loses his 1st round too, so the others move up), at the end DSQ,
// NPS and DNS of all these rounds with the round they happened in.
function roundTableRows(round) {
  const rounds = state.comp.rounds;
  const earlier = round.round_type === "W"
    ? rounds.slice(0, rounds.indexOf(round)).filter((r) => r.round_type === "W" && r.codex === round.codex) : [];
  const nth = (r) => ["1st", "2nd", "3rd", "4th"][earlier.indexOf(r) < 0 ? earlier.length : earlier.indexOf(r)] + " round";
  const outOf = (j, r) => ({ ...j, status_round: earlier.length ? nth(r) : null });
  const main = round.jumps.filter((j) => j.order !== null && !NOT_JUMPED.includes(j.status));
  const out = round.jumps.filter((j) => NOT_JUMPED.includes(j.status)).map((j) => outOf(j, round));
  const here = new Set(round.jumps.map((j) => j.fis_code));
  const last = new Map();   // the last earlier jump of a jumper not in this round
  for (const r of earlier) for (const j of r.jumps) if (!here.has(j.fis_code)) last.set(j.fis_code, { j, r });
  const points = (j) => j.total ?? j.rpts ?? null;
  const prevAll = [...last.values()];
  const prev = prevAll.filter(({ j }) => !NOT_JUMPED.includes(j.status) && points(j) !== null)
    .map(({ j }) => j).sort((a, b) => points(b) - points(a));
  const base = main.filter((j) => j.rank !== null && j.rank !== undefined).length;
  const prevRows = prev.map((j) => ({ ...j, prev: true, total: points(j),   // total: his points of the 1st round
                                      rank: base + 1 + prev.filter((o) => points(o) > points(j)).length }));
  const prevOut = prevAll.filter(({ j }) => NOT_JUMPED.includes(j.status)).map(({ j, r }) => outOf(j, r));
  const order = { DSQ: 0, NPS: 1, DNS: 2 };
  const outRows = [...out, ...prevOut].sort((a, b) => order[a.status] - order[b.status]
    || String(a.status_round || "").localeCompare(String(b.status_round || "")) || (a.order ?? 999) - (b.order ?? 999));
  return { main, prevRows, outRows };
}

const PREV_COLUMNS = ["Rk", "Bib", "Name", "NSA", "YoB", "Total", "Cup", "Time", "Status"];

// Cup points of the final rank (ranks 1-30, equal ranks the same points), in
// the final round of a cup competition; not at championships (WSC, WJC, OWG,
// YOG, EYOF, Universiade …) and team events.
const CUP_POINTS = [100, 80, 60, 50, 45, 40, 36, 32, 29, 26, 24, 22, 20, 18, 16, 15, 14, 13, 12, 11,
                    10, 9, 8, 7, 6, 5, 4, 3, 2, 1];
const CUP_CATEGORIES = ["WC", "GP", "COC", "ICOC", "FC", "OPA", "AC"];
function cupOf(round) {
  const comp = state.comp;
  if (!CUP_CATEGORIES.includes(comp.category) || round.round_type !== "W") return null;
  if (comp.gender === "A" || comp.rounds.some((r) => r.jumps.some((j) => ["LAD", "NAT", "MIX"].includes(j.nsa)))) return null;
  const finals = comp.rounds.filter((r) => r.round_type === "W" && r.codex === round.codex);
  return finals[finals.length - 1] === round ? comp.category : null;   // the final round of the codex
}
const cupColumn = (cup) => ["Cup", (j) => (Number.isInteger(j.rank) && j.rank <= 30 && !NOT_JUMPED.includes(j.status)
  ? CUP_POINTS[j.rank - 1] : null), "num", { group: true, bold: true, label: cup,
  title: `${cup} points of the final rank: 100, 80, 60, 50, 45, 40, 36, 32, 29, 26 … 1 for the ranks 1–30` }];

// The first n columns stay when the table is scrolled sideways (freeze panes):
// sticky, each at the width of the columns before it. A phone: only the column Name.
// only: the index of the one column that stays, on every screen (Jumps: «01T»).
// Rows with cells over several columns (bars, gaps) stay as they are.
function freezeColumns(table, n, only = null) {
  if (!table || n <= 0) return;
  const name = only ?? (phone()
    ? [...table.tHead.rows[0].cells].slice(0, n).findIndex((cell) => cell.textContent.trim().startsWith("Name")) : -1);
  I18N.now(table);
  const widths = [...table.tHead.rows[0].cells].slice(0, n).map((cell) => cell.getBoundingClientRect().width);
  // the scroll area has a padding on the left: stick at its very edge, nothing shows through left of it
  // (Lists in a wide window: the list scrolls in its own box, .crl-left)
  const own = table.closest(".crl-left");
  const area = own && getComputedStyle(own).overflowX !== "visible" ? own : $("#workspace");
  const pad = area === own ? 1 : parseFloat(getComputedStyle(area).paddingLeft) || 0;   // 1: the border of the table
  const lefts = widths.map((_, i) => widths.slice(0, i).reduce((sum, w) => sum + w, 0) - pad);
  if (name >= 0) { lefts[name] = -pad; n = name + 1; }
  for (const row of table.rows) {
    if (row.cells[0] && row.cells[0].colSpan > 1) continue;
    [...row.cells].slice(0, n).forEach((cell, i) => {
      if (name >= 0 && i !== name) return;
      cell.classList.add("frozen");
      if (i === n - 1) cell.classList.add("frozen-last");
      cell.style.left = `${lefts[i]}px`;
    });
  }
}

// After Total: the points behind the first, also in metres; after Rk: in a later competition round the places won or lost in it.
// Not for teams (the points are those of the jumper). Earlier points: the total before the round, among all of that round.
function gapColumns(round, jumps) {
  if (jumps.some((j) => TEAM_BIB.test(String(j.bib || "")))) return [];
  const points = (j) => (NOT_JUMPED.includes(j.status) || j.prev ? null : j.total ?? j.rpts ?? null);
  const best = Math.max(...jumps.map(points).filter((v) => v !== null));
  const meter = state.comp.hill && state.comp.hill.pts_per_m;
  const behind = (j) => (points(j) === null ? null : Math.max(0, best - points(j)));
  const duel = ["Q", "W"].includes(round.round_type);
  const columns = [["Behind", behind, "behind", { bold: true, label: "Gap", title: "Points behind the first (total; before there is one: points of the round)." +
    (duel ? "\nClick: compare him with the first, round by round" : ""), link: duel }],
    ["Behind m", (j) => (behind(j) === null || !meter ? null : -behind(j) / meter), "num1", { label: "m", group: true, title: "The same in metres: points behind ÷ meter value of the hill" }]];
  const before = round.round_type === "W" && state.comp.rounds.slice(0, state.comp.rounds.indexOf(round))
    .filter((r) => r.round_type === "W" && r.codex === round.codex).pop();
  if (before) {
    const then = new Map(jumpedOf(before).filter((j) => points(j) !== null).map((j) => [j.fis_code, points(j)]));
    const move = (j) => (then.has(j.fis_code) && Number.isInteger(j.rank) && points(j) !== null
      ? 1 + [...then.values()].filter((p) => p > then.get(j.fis_code)).length - j.rank : null);
    columns.push(["Move", move, "move", { label: "▲▼", title: "Places won (▲) or lost (▼) in this round; in brackets the rank before it" }]);
  }
  return columns;
}

// Phone: rank, name and what everybody looks for first; the rest behind, bib, start order and year of birth last.
function phoneColumns(columns) {
  const total = columns.find(([name]) => name === "Total"), named = (names) => names.map((n) => columns.find(([name]) => name === n)).filter(Boolean);
  const judged = state.comp.rounds.some((r) => `results.${r.tab}` === state.tab && r.jumps.some((j) => total[1](j) !== null));
  const first = named(["Rk", "Name", "Dist.", judged ? "Total" : "Rpts", "Behind", "Move", "NSA", "Cup"]), last = named(["Bib", "Start", "YoB"]);
  const plain = ([name, get, kind, options = {}], i) => [name, get, kind, { ...options, group: i === first.length - 1 }];
  return [...first.map(plain), ...columns.filter((c) => !first.includes(c) && !last.includes(c)), ...last];
}

function renderRoundTab(workspace, round) {
  const { main: jumps, prevRows, outRows } = roundTableRows(round);
  const all = [...jumps, ...prevRows, ...outRows];
  let columns = TABLE_COLUMNS.filter(([name, value]) => name !== "Time" || all.some((j) => value(j)));
  const cup = cupOf(round);
  if (cup) columns.splice(columns.findIndex(([name]) => name === "Total") + 1, 0, cupColumn(cup));
  const gaps = gapColumns(round, jumps);
  columns.splice(columns.findIndex(([name]) => name === "Total") + 1, 0, ...gaps.slice(0, 2));
  columns.splice(1, 0, ...gaps.slice(2));
  if (phone()) columns = phoneColumns(columns);
  const sortKey = state.tableSort && state.tableSort.column < columns.length ? state.tableSort : { column: 0, up: true };
  const [, value] = columns[sortKey.column];
  const rankOf = (j) => j.rank ?? j.round_rank;
  jumps.sort((a, b) => {
    const [va, vb] = sortKey.column === 0 ? [rankOf(a), rankOf(b)] : [value(a), value(b)];
    if (va === vb) return (a.order ?? 999) - (b.order ?? 999);
    if (va === null || va === undefined || va === "") return 1;   // empty always last
    if (vb === null || vb === undefined || vb === "") return -1;
    const order = typeof va === "number" ? va - vb : String(va).localeCompare(String(vb));
    return sortKey.up ? order : -order;
  });
  // Best value of the round for the bars.
  const best = columns.map(([, get, , options]) => (options && options.bar
    ? Math.max(...jumps.map(get).filter((v) => typeof v === "number")) : null));
  // the jumpers of the earlier round only: as in the result list (no values of the round)
  const cell = (j, column, i) => (j.prev && !PREV_COLUMNS.includes(column[0])
    ? `<td class="${column[3] && column[3].group ? "group" : ""}"></td>` : tableCell(j, column, best[i], round.round_type === "W" ? round.codex : null));
  const count = (get) => jumps.filter((j) => { const v = get(j); return v !== null && v !== undefined && v !== ""; }).length;
  const head = columns.map(([name, get, , options = {}], i) =>
    `<th data-column="${i}" class="${options.group ? "group" : ""} ${i === sortKey.column ? (sortKey.up ? "up" : "down") : ""}"` +
    `${options.title ? ` title="${escapeHtml(options.title)}"` : ""}>${options.label || name}` +
    `${options.of && count(get) ? `<small>/${count(get)}</small>` : ""}</th>`).join("");
  // sorted: only the jumpers of the round; then the earlier ones (grey), then DSQ, NPS (red), DNS (blue)
  const marked = (j) => Boolean(state.resultMark) && j.fis_code === state.resultMark.fis;
  const rowClass = (j) => [isFavourite(j) ? "favourite" : "", marked(j) ? "marked" : "", j.prev ? "prev" : "",
    NOT_JUMPED.includes(j.status) ? `out ${j.status === "DNS" ? "dns" : "red"}` : ""].join(" ");
  const body = [...jumps, ...prevRows, ...outRows].map((j) => `<tr class="${rowClass(j)}">` +
    columns.map((column, i) => cell(j, column, i)).join("") + "</tr>").join("");
  const section = document.createElement("section");
  section.className = "ranking";
  const pdfs = [["rl", "RL", "result list", round.source_rl, round.rl_url], ["sl", "SL", "start list", round.source_sl, round.sl_url]]
    .filter(([, , , source]) => source)
    .map(([kind, text, what, source, url]) => `<a class="pdf-button" href="${escapeHtml(url || `/pdf/${round.round_id}/${kind}`)}" target="_blank" ` +
      `rel="noopener" title="FIS ${what} ${escapeHtml(source)}">PDF ${text}</a>`).join("");
  section.innerHTML = `<div class="round-title"><b style="color:${roundTitleColor(round)}">${round.tab} ${round.label}</b>${pdfs}<span>${round.date || ""} · ` +
    `${jumpedOf(round).length} jumps</span></div>` +
    `<table class="ranking-table results-table"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;
  workspace.append(section);
  freezeColumns(section.querySelector("table"), columns.findIndex(([name]) => name === (phone() ? "Name" : "YoB")) + 1);
  section.querySelectorAll("a[data-duel]").forEach((a) => a.addEventListener("click", (event) => {
    event.preventDefault();
    openDuel(round.codex, round.round_type, Number(a.dataset.duel));
  }));
  const row = section.querySelector("tr.marked");
  if (row && state.resultMark.scroll) {
    row.scrollIntoView({ block: "center" });
    workspace.scrollLeft = 0;
  }
  if (state.resultMark) state.resultMark.scroll = false;   // once: sorting and the other rounds stay where they are
  section.querySelectorAll("th").forEach((th) => th.addEventListener("click", () => {
    const column = Number(th.dataset.column);
    const current = state.tableSort || { column: 0, up: true };
    const kind = columns[column][2];
    state.tableSort = { column, up: current.column === column ? !current.up : column === 0 || kind === "text" || kind === "name" };
    renderWorkspace();
  }));
}

// ---------- jumper page ----------
// All jumps of a jumper as one table: one header (fixed at the top), per event
// a grey bar (newest first), below it his rounds in ascending order.
const ofText = (rank, of) => (rank === null || rank === undefined ? null : of ? `${rank}/${of}` : String(rank));
const BEST_OF = { "Dist.": "distance", DGW: "dgw", Rpts: "rpts", Total: "total" };
// SJP of a competition (as in the SJP52 list): field strength × points of the final rank, whole points. The strengths of
// all competitions come with the first table (golf.strengths, of the last night), newer ones per event (GOLF_EVENTS).
const SJP_TITLE = "SJP (Ski Jump Points) of the competition: points of the final rank × field strength";
const SJP_STRENGTHS = new Map();   // gender -> the request
let sjpData = null;                // {gender, decay, last, strengths: {codex: %}}
function sjpOf(j) {
  const rank = parseInt(j.final_rank, 10);   // «29/61»; DSQ, DNQ: none
  const strength = sjpData && sjpData.strengths[j.round.codex];
  if (!rank || strength === undefined || strength === null) return null;
  const perRank = golfPoints(rank, sjpData.decay);
  return { rank, strength, perRank, points: Math.round(strength * perRank / 100) };
}

// The field strength in the bar of an event: «28.0 / 27.3 %», one per individual competition.
function eventField(compId) {
  const held = ((sjpData && sjpData.events[compId]) || []).filter((e) => sjpData.strengths[e.codex] != null);
  if (!held.length) return "";
  const tip = held.map((e) => {
    const strength = sjpData.strengths[e.codex], part = sjpData.parts[e.codex];
    if (!part) return `${weekdayDate(e.date)}: ${strength.toFixed(2)} %`;
    const values = Object.fromEntries(sjpData.part_names.map((name, i) => [name, part[i]]));
    return `${weekdayDate(e.date)}\n${strengthTip({ ...values, strength, gap: 600 * Math.log10(strength / 100) })}`;
  }).join("\n\n");
  return ` · <i title="${escapeHtml(tip)}"><i>Field strength</i> <i>${held.map((e) => sjpData.strengths[e.codex].toFixed(1)).join(" / ")} %</i></i>`;
}

async function loadSjp(gender, events, section) {
  if (!SJP_STRENGTHS.has(gender)) SJP_STRENGTHS.set(gender, getJson(`/api/ranking?gender=${gender}&list=golf&part=strengths`));
  let data;
  try { data = await SJP_STRENGTHS.get(gender); } catch { SJP_STRENGTHS.delete(gender); return; }
  const fill = () => {
    if (!section.isConnected) return;
    sjpData = data;
    const column = JUMPER_COLUMNS.find(([name]) => name === "SJP");
    const jumps = new Map(events.flatMap(({ rounds }) => rounds.map((r) => [String(r.round_id), r.jump])));
    section.querySelectorAll("td[data-sjp]").forEach((td) => { td.outerHTML = tableCell(jumps.get(td.dataset.sjp), column, null); });
    section.querySelectorAll("[data-field]").forEach((span) => { span.innerHTML = eventField(span.dataset.field); });
  };
  if (sjpData !== data) fill();
  // results since the last night: the field strength of the event itself
  const since = new Date(new Date(data.last) - 14 * 864e5).toISOString().slice(0, 10);
  const missing = events.filter(({ event, rounds }) => event.date >= since && (!data.events[event.comp_id]
    || rounds.some((r) => parseInt(r.jump.final_rank, 10) && !(r.codex in data.strengths)))).map(({ event }) => event.comp_id);
  if (!missing.length) return;
  await Promise.all(missing.map(async (id) => {
    if (!GOLF_EVENTS.has(id)) GOLF_EVENTS.set(id, getJson(`/api/ranking?gender=${gender}&list=golf&part=events&comp=${id}`));
    try {
      const fresh = (await GOLF_EVENTS.get(id)).events.filter((e) => !e.provisional);
      fresh.forEach((e) => {
        if (e.codex in data.strengths) return;
        data.strengths[e.codex] = e.strength;
        data.parts[e.codex] = data.part_names.map((name) => e[name]);
      });
      data.events[id] = fresh.map(({ codex, date }) => ({ codex, date }));
    } catch { GOLF_EVENTS.delete(id); }
  }));
  fill();
}

const JUMPER_TIME = TABLE_COLUMNS.filter(([name]) => name === "Time").map((c) => [c[0], c[1], "daytime", { ...c[3], group: true }]);
const JUMPER_COLUMNS = [
  ["PDF", (j) => (j.round.source_rl ? j.round.round_id : null), "pdf"],   // FIS result list
  ...JUMPER_TIME,
  ["Round", (j) => `${j.round.tab} ${j.round.label}`, "round"],   // a link to the results of the round
  // the rank of this round alone (07C: 45/96), not the total after it; the final rank: column Rank and the event bar
  ["Rk", (j) => (j.round_rank ?? j.rpts_rank ?? null) === null ? ofText(j.rank, j.round.rank_of)
    : ofText(j.round_rank ?? j.rpts_rank, j.rpts_rank_of ?? j.round.rank_of), "rank", { compBold: true, title: "Rank of the round (this round alone)" }],
  ["Bib", (j) => j.bib, "num", { group: true }],
  // after the DGW its parts (bars), then Status at the end; Time stands before the round (JUMPER_TIME)
  ...(() => {
    const columns = TABLE_COLUMNS.filter(([name]) => !["Rk", "Bib", "Start", "Name", "NSA", "YoB", "SpRk", "DRk", "WRk", "JRk"].includes(name)).map((column) => {
      if (column[0] === "Rd Rk") return ["Rd Rk", (j) => ofText(j.round_rank ?? j.rpts_rank, j.rpts_rank_of), "rank", { group: true }];
      if (column[0] === "DGW Rk") return ["DGW Rk", (j) => ofText(j.dgw_rank, j.dgw_rank_of), "rank", { group: true }];
      // the rank columns with the line are left out here: the line after the last value of the section
      if (["±Trend", "Dpts", "Wpts", "Jpts"].includes(column[0])) return [column[0], column[1], column[2], { ...column[3], group: true }];
      return column;
    });
    // after Total: the final rank of the competition, in the row of the jump it comes from
    const total = columns.findIndex(([name]) => name === "Total");
    columns.splice(total + 1, 0, ["Rank", (j) => j.final_rank ?? null, "rank",
      { compBold: true, group: true, title: "Final rank of the competition (rank / ranked jumpers)" }],
      ["SJP", (j) => sjpOf(j), "sjp", { group: true, title: SJP_TITLE }]);
    const late = columns.filter(([name]) => name === "Status").map((c) => [c[0], c[1], c[2], { group: true }]);
    const rest = columns.filter(([name]) => !["Time", "Status"].includes(name));
    return [...rest, ["DGW graphic", (j) => j.dgw_svg || null, "html", { parts: true, group: true }], ...late];
  })(),
];

// Averages of the event in the bar: Speed = mean of ±Trend, Jpts = mean of the
// judges points / 3, Dist = mean distance of the round points to the best of
// the round in metres (points / meter value).
function eventSummary(event) {
  const mean = (values) => (values.length ? values.reduce((s, v) => s + v, 0) / values.length : null);
  const jumps = event.rounds.map((r) => r.jump);
  const speed = mean(jumps.map((j) => j.speed_dev).filter((v) => v !== null && v !== undefined));
  const judges = mean(jumps.map((j) => j.jpts).filter((v) => v !== null && v !== undefined));
  const meter = event.hill && event.hill.pts_per_m;
  const behind = mean(event.rounds.map((r) => behindBest(event, r)).filter((v) => v !== null));
  const sign = (v) => (v > 0 ? "+" : "");
  return [speed !== null ? `Speed ${sign(speed)}${fmt(speed, 1)}` : null,
          judges !== null ? `Jpts ${fmt(judges / 3, 1)}` : null,
          behind !== null ? `<i title="${escapeHtml(behindTip(event))}">Dist ${sign(behind)}${fmt(behind, 1)}m</i>` : null]
    .filter(Boolean).map((text) => ` · ${text}`).join("");
}

// How «Dist −20.6m» comes about: one line per round of the event.
function behindTip(event) {
  const meter = event.hill.pts_per_m;
  const lines = event.rounds.filter((r) => behindBest(event, r) !== null).map((r) =>
    `${r.tab}: (${fmt(r.jump.points, 1)} − ${fmt(r.best.points, 1)}) ÷ ${meter} = ${fmt(behindBest(event, r), 1)} m`);
  return ["Mean distance to the best of the round, from the points of the round (Rpts) ÷ meter value",
    "Wind and gate are in it, in the competition also the judges points; all rounds of the event", ...lines].join("\n");
}

// The final rank of each competition on the jump it comes from: «11/30»
// (of: the ranked jumpers of the first competition round of the codex); DSQ, DNQ as text.
function finalRanks(events) {
  events.forEach(({ event }) => {
    event.rounds.forEach((r) => { r.jump.final_rank = null; });
    (event.result_rounds || []).forEach((roundId, i) => {
      const round = event.rounds.find((r) => r.round_id === roundId);
      const value = (event.results || [])[i];
      if (!round || value === null || value === undefined) return;
      const first = event.rounds.find((r) => r.round_type === "W" && r.codex === round.codex) || round;
      round.jump.final_rank = typeof value === "number" ? ofText(value, first.rank_of) : String(value);
    });
  });
}

// Points of the round behind the best of the round, in metres (÷ meter value).
function behindBest(event, round, reference = "points") {
  const meter = event.hill && event.hill.pts_per_m;
  const points = round.jump.points;
  const best = round.best[reference];
  if (!meter || points === null || points === undefined || best === null || best === undefined) return null;
  return Math.round((points - best) / meter * 10) / 10;
}

// His value minus the 1st / 10th / 30th of the round (suffix "", "_10", "_30").
function behindValue(round, key, suffix = "") {
  const value = round.jump[key];
  const reference = round.best[key + suffix];
  if (value === null || value === undefined || reference === null || reference === undefined) return null;
  return Math.round((value - reference) * 100) / 100;
}

const REFS = [["", "Top 1"], ["_10", "Top 10"], ["_30", "Top 30"]];
const refName = (suffix) => ({ "": "1st", _10: "10th", _30: "30th" }[suffix]);

// Toggle buttons (one chosen) in a title line.
function refToggles(refs, current) {
  return `<span class="ref-toggles">${refs.map(([key, text]) =>
    `<button data-ref="${key}" class="${key === current ? "on" : ""}">${text}</button>`).join("")}</span>`;
}

// ---------- competition levels ----------
const GROUP_OF = { WSC: "WM", WJC: "WM", OWG: "WM", SFWM: "WM", WC: "WC", GP: "WC", SFWC: "WC",
                   COC: "COC", ICOC: "COC", UVS: "COC", FC: "FC",
                   AC: "AC", OPA: "AC", YOG: "AC", EYOF: "AC", FESA: "AC", CHI: "AC", JUN: "AC" };
const GROUP_BACKGROUND = { WM: "#e2edfb", WC: "#fde3e3", COC: "#efe4d6", FC: "#fdead3", AC: "#ebf3d2" };
const GROUP_COLORS = { WM: "#1f5fd6", WC: "#d93025", COC: "#8b5a2b", FC: "#f08c00", AC: "#6aa31a" };
const groupOf = (event) => GROUP_OF[event.category] || "AC";
// SF: the competitions on a ski flying hill (HS 185 and more, as FIS), shown or hidden on top of their level.
const flying = (event) => Boolean(event.hill && event.hill.hs >= 185);
const eventShown = (event) => !state.hiddenGroups.has(groupOf(event)) && !(state.hiddenGroups.has("SF") && flying(event));
// "2026-08-02 M GP Wisla HS134" -> "Wisla HS134"
const placeOf = (event) => event.name.split(" ").slice(3).join(" ");

// The table of all his jumps (jumper page, Jumps).
function renderJumpsTable(workspace) {
  const { jumper: person } = state.jumper;
  // Events of the levels shown, with the rounds of the types shown; empty events left out.
  const events = state.jumper.events.filter(eventShown)
    .map((event) => ({ event, rounds: event.rounds.filter((r) => !state.hiddenTypes.has(r.round_type)) }))
    .filter((e) => e.rounds.length);
  const jumps = events.flatMap((e) => e.rounds.map((r) => Object.assign(r.jump, { round: Object.assign(r, { comp_id: e.event.comp_id }) })));
  finalRanks(events);
  const gender = events.length && ["M", "W"].includes(events[0].event.gender) ? events[0].event.gender : null;
  if (sjpData && sjpData.gender !== gender) sjpData = null;
  dgwCells(events);
  // the round in two columns: «01T» stays when scrolled sideways, «Training 1» scrolls away
  const columns = JUMPER_COLUMNS.filter(([name, value]) => name !== "Time" || jumps.some((j) => value(j)))
    .flatMap((column) => (column[0] === "Round"
      ? [["", (j) => j.round.tab, "round"], ["Round", (j) => j.round.label, "round"]] : [column]));
  const head = columns.map(([name, , , options = {}]) => `<th class="${options.group ? "group" : ""}"` +
    `${options.title ? ` title="${escapeHtml(options.title)}"` : ""}>${name}</th>`).join("");
  const upToDgw = columns.findIndex(([name]) => name === "DGW graphic") + 1;
  // Between the events a gap: the block above casts a soft shadow into it.
  const gap = `<tr class="gap"><td colspan="${columns.length}"></td></tr>`;
  const body = events.map(({ event, rounds }, index) => {
    // HS is in the name already; at the right the final ranks (two competitions: 12./7.).
    const hill = (event.hill && event.hill.k ? ` · K${fmt(event.hill.k, 0)}` : "") +
      `<span data-field="${event.comp_id}">${eventField(event.comp_id)}</span>` + eventSummary(event);
    const results = (event.results || []).map((r) => (typeof r === "number" ? `${r}.` : r)).join("/");
    // the bar up to the DGW graphic (the ranks at its right end), its text stays in view when scrolled sideways
    const bar = `<tr class="event g-${groupOf(event)}"><td colspan="${upToDgw}"><div class="event-text">${escapeHtml(event.name)}<span>${hill}</span></div>` +
      (results ? `<b class="result" title="Final rank per competition (DNQ: not qualified)">${results}</b>` : "") + `</td><td colspan="${columns.length - upToDgw}"></td></tr>`;
    // a black line under the last jump of a day (not under the last of the event)
    const dayEnd = (r, i) => (i + 1 < rounds.length && (rounds[i + 1].date || event.date) !== (r.date || event.date) ? "day-end" : "");
    return (index ? gap : "") + bar + rounds.map((r, i) => `<tr class="${r.round_type === "W" ? "comp" : i % 2 ? "zebra" : ""} ${NOT_JUMPED.includes(r.jump.status) ? "out" : ""} ${dayEnd(r, i)}" data-comp="${event.comp_id}">` +
      columns.map((column) => tableCell(r.jump, column, r.best[BEST_OF[column[0]]])).join("") + "</tr>").join("");
  }).join("") + gap;
  const flag = state.flags.has(person.nsa) ? `<img class="title-flag" src="/flags/${person.nsa}.svg" alt="">` : "";
  const section = document.createElement("section");
  section.className = "ranking jumper-ranking";   // as wide as the table: the toggles above the DGW graphic
  section.innerHTML = `<div class="round-title">${flag}${escapeHtml(person.surname || "")} ${escapeHtml(person.firstname || "")}` +
    `<span>${[person.nsa, person.birth_year, `FIS ${person.fis_code}`, `${jumps.length} jumps`, `${events.length} events`]
      .filter(Boolean).join(" · ")} · ranks: rank/of · bars: full = best of the round</span>${dgwToggles()}</div>` +
    `<table class="ranking-table jumper-table"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;
  workspace.append(section);
  section.querySelectorAll("a[data-round]").forEach((a) => a.addEventListener("click", (event) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey) return;   // a new tab
    event.preventDefault();
    openRoundResults(Number(a.closest("tr").dataset.comp), Number(a.dataset.round), person.fis_code);
  }));
  const table = section.querySelector("table");
  const tab = columns.findIndex(([name]) => name === "");
  freezeColumns(table, tab + 1, tab);
  // the toggles above the DGW graphic, not above Status
  const late = [...table.tHead.rows[0].cells].slice(upToDgw).reduce((sum, cell) => sum + cell.getBoundingClientRect().width, 0);
  section.querySelector(".dgw-toggles").style.marginRight = `${late}px`;
  if (gender) loadSjp(gender, events, section);
  wireDgwToggles(section);
  // double-click on a DGW graphic: the DGW chart of its event in a big window
  section.querySelectorAll("tr[data-comp] td.dgw-parts").forEach((td) => {
    td.title = "Double-click: the DGW chart of this event";
    td.addEventListener("dblclick", () => openDgwOverlay(Number(td.parentElement.dataset.comp)));
  });
  refreshDgwOverlay();
}

// ---------- jumper charts ----------
const TYPE_COLORS = { W: "#2e8b57", Q: "#1f5fd6", P: "#a0a0a8", T: "#c8c8d0" };
const TYPE_NAMES = { W: "Competition", Q: "Qualification", P: "Trial", T: "Training" };

// His jumps (not DNS, NPS, DSQ) of the round types shown.
function jumperJumps() {
  return state.jumper.events.filter(eventShown).flatMap((event) => event.rounds
    .filter((round) => !NOT_JUMPED.includes(round.jump.status) && !state.hiddenTypes.has(round.round_type))
    .map((round) => ({ event, round, jump: round.jump, date: round.date || event.date })));
}

function jumpTip({ event, round, jump }, value = null) {
  const rank = ofText(jump.rank ?? jump.round_rank, round.rank_of);
  const head = `<tr class="head"><td colspan="3"><b>${escapeHtml(event.name)}</b></td></tr>` +
    `<tr><td colspan="3">${round.tab} ${round.label} · ${round.date || event.date}` +
    `${rank ? ` · Rk ${rankHtml(rank, round.round_type === "W")}` : ""} · Bib ${escapeHtml(jump.bib ?? "–")}${jump.ski_brand ? ` · ${escapeHtml(jump.ski_brand)}` : ""}</td></tr>` +
    (value ? `<tr class="bold chart-value"><td>${value[0]}</td><td class="pts">${value[1]}</td><td></td></tr>` : "");
  return tooltip(jump, round, event.hill, head);
}

function fullChart(workspace, title, info, toggles) {
  const section = document.createElement("section");
  section.className = "round-row";
  section.innerHTML = `<div class="round-title">${title}${toggles ? refToggles(toggles.refs, toggles.current) : ""}` +
    `<span>${info}</span></div><div class="chart full"></div>`;
  workspace.append(section);
  if (toggles) {
    section.querySelectorAll(".ref-toggles button").forEach((button) => button.addEventListener("click", () => {
      toggles.change(button.dataset.ref);
      renderWorkspace();
    }));
  }
  const element = section.querySelector(".chart");
  element.style.width = `${workspace.clientWidth - 32}px`;
  const legendHeight = workspace.querySelector(".legend") ? workspace.querySelector(".legend").offsetHeight : 0;
  element.style.height = `${Math.max(380, workspace.clientHeight - legendHeight - TITLE_HEIGHT - 24)}px`;
  return element;
}

// Legend of the jumper charts, fixed at the top: round types (with the line
// per event) and / or the levels (background colours).
function jumperLegend(workspace, withTypes, lineName) {
  const element = document.createElement("div");
  element.className = "legend";
  const ball = (color) => `<i style="background:radial-gradient(circle at 35% 30%, ${mix(color, "#ffffff", 0.75)}, ${color} 45%, ${mix(color, "#000000", 0.5)})"></i>`;
  const band = (group) => `<i class="band" style="background:${GROUP_BACKGROUND[group]}"></i>`;
  const levels = { AC: "AC", FC: "FC", COC: "COC", WC: "WC (GP)", WM: "WM" };
  element.innerHTML =
    (withTypes ? ["T", "P", "Q", "W"].map((t) => `<span>${ball(TYPE_COLORS[t])}${TYPE_NAMES[t]}</span>`).join("") +
                 `<span><i class="line solid"></i>${lineName}</span>`
      : ["AC", "FC", "COC", "WC", "WM"].map((g) => `<span>${ball(GROUP_COLORS[g])}${levels[g]}</span>`).join("")) +
    `<span class="legend-gap"></span>` +
    ["AC", "FC", "COC", "WC", "WM"].map((g) => `<span>${band(g)}${levels[g]}</span>`).join("");
  workspace.append(element);
}

function timeOption(yName) {
  const option = baseOption("", yName);
  option.xAxis = { type: "time", axisLabel: { fontSize: 10 }, splitLine: { show: true, lineStyle: { color: "#eeeef2" } } };
  option.grid = { left: 56, right: 24, top: 130, bottom: 30 };   // legend: fixed above the chart
  option.tooltip.confine = true;   // big tooltip: kept inside the chart
  // Zoom only along the time; the time axis ends today.
  option.dataZoom = [{ type: "inside", xAxisIndex: 0, filterMode: "none" }];
  const today = new Date();
  option.xAxis.max = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 23, 59).getTime();
  return option;
}

// Per event a background band in the colour of its level (first to last day)
// and the hill written upright above the chart; overlapping names hidden
// (zoom in to see them all).
function eventBands(option, events) {
  const day = (date, add = 0) => new Date(new Date(`${date}T00:00:00Z`).getTime() + add * 86400000).toISOString().slice(0, 10);
  const span = (event) => {
    const dates = event.rounds.map((r) => r.date).filter(Boolean).sort();
    return [dates[0] || event.date, day(dates[dates.length - 1] || event.date, 1)];
  };
  option.series.push({
    type: "scatter", data: [], silent: true, z: 0,
    markArea: { silent: true, data: events.map((event) => {
      const [from, to] = span(event);
      return [{ xAxis: from, itemStyle: { color: GROUP_BACKGROUND[groupOf(event)] } }, { xAxis: to }];
    }) },
  });
  option.yAxis = [option.yAxis, { type: "value", min: 0, max: 1, show: false }];
  option.series.push({
    type: "scatter", yAxisIndex: 1, symbolSize: 1, silent: true, z: 1, itemStyle: { color: "transparent" },
    labelLayout: { hideOverlap: true },
    data: events.map((event) => ({
      value: [span(event)[0], 0.999],
      label: { show: true, formatter: placeOf(event), position: "top", rotate: 90, align: "left",
               verticalAlign: "middle", distance: 4, fontSize: 10, color: "#666" },
    })),
  });
}

// Balls per round type over the time and the mean (or median) per event as a line.
const signedText = (v, digits = 1) => `${v > 0 ? "+" : ""}${fmt(v, digits)}`;

// low, high: values beyond count as these in the mean (a wrong measurement; the balls: clampLow).
function timeSeries(option, items, valueOf, useMedian = false, tipValue = null, low = -Infinity, high = Infinity) {
  for (const type of ["T", "P", "Q", "W"]) {
    const data = items.filter((x) => x.round.round_type === type && valueOf(x) !== null)
      .map((x) => ({ value: [x.date, valueOf(x)], tip: jumpTip(x, tipValue && tipValue(valueOf(x))) }));
    if (!data.length) continue;
    option.series.push({ name: TYPE_NAMES[type], type: "scatter", symbolSize: 8, z: type === "W" ? 4 : 3,
                         itemStyle: { color: sphere(TYPE_COLORS[type]), borderColor: "#333", borderWidth: 0.4 },
                         data });
  }
  const byEvent = new Map();
  for (const x of items) {
    const v = valueOf(x);
    if (v === null) continue;
    if (!byEvent.has(x.event)) byEvent.set(x.event, []);
    byEvent.get(x.event).push(Math.min(high, Math.max(low, v)));
  }
  const means = [...byEvent].map(([event, values]) => [event.date, useMedian ? median(values)
    : values.reduce((a, b) => a + b, 0) / values.length])
    .sort((a, b) => a[0].localeCompare(b[0]));
  option.series.push({ name: useMedian ? "Median per event" : "Mean per event", type: "line", data: means, symbol: "none", silent: true, z: 2,
                       lineStyle: { color: "#555", width: 1.2 }, itemStyle: { color: "#555" } });
  option.series.push({ type: "line", data: [], silent: true,
                       markLine: { silent: true, symbol: "none", label: { show: false },
                                   lineStyle: { color: "#888", type: "dashed" }, data: [{ yAxis: 0 }] } });
}

function renderJumperChart(workspace, tab, ref = "") {
  if (tab === "DGW") { renderJumperDgw(workspace); return; }
  if (tab === "Form") { renderJumperForm(workspace); return; }
  const items = jumperJumps();
  const name = `${state.jumper.jumper.surname || ""} ${state.jumper.jumper.firstname || ""}`;
  if (tab === "Results") {
    jumperLegend(workspace, false);
  } else if (tab !== "Hills") {
    jumperLegend(workspace, true, tab === "Judges" ? "Median per event" : "Mean per event");
  }
  if (tab === "Points") {
    const element = fullChart(workspace, `Points · ${escapeHtml(name)}`,
      `Δ = points of the round less the ${refName(ref)} of the round ÷ meter value [m] · line: mean per event`);
    const option = timeOption(`Δ to the ${refName(ref)} [m]`);
    option.series = [];
    timeSeries(option, items, (x) => behindBest(x.event, x.round, `points${ref}`), false,
               (v) => [`Δ to the ${refName(ref)}`, `${signedText(v)} m`]);
    eventBands(option, [...new Set(items.map((x) => x.event))]);
    makeChart(element, option);
  } else if (tab === "Speed") {
    const element = fullChart(workspace, `Speed · ${escapeHtml(name)}`,
      (ref === "all" ? "speed ± gate trend of the competition [km/h]"
        : `speed behind the ${ref === "" ? "fastest" : `${refName(ref)} fastest`} of the round, all corrected with the gate trend [km/h]`) +
      " · line: mean per event · vertical lines: ski brand" +
      (ref === "all" ? "" : ref === "" ? " · red ▼: below −3 (mostly a wrong measurement), at the bottom, counts as −3 in the line"
        : " · red ▲▼: beyond ±3 (mostly a wrong measurement), at the edge, counts as ±3 in the line"));
    const option = timeOption(ref === "all" ? "Speed ±Trend [km/h]"
      : `Speed vs the ${ref === "" ? "fastest" : `${refName(ref)} fastest`} [km/h]`);
    option.series = [];
    timeSeries(option, items, (x) => (ref === "all" ? x.jump.speed_dev ?? null : behindValue(x.round, "speed_dev", ref)), false,
               (v) => [ref === "all" ? "Speed ±Trend" : `Speed vs the ${ref === "" ? "fastest" : `${refName(ref)} fastest`}`,
                       `${signedText(v, 2)} km/h`], ref === "all" ? -Infinity : -SPEED_SCALE, ref === "all" ? Infinity : SPEED_SCALE);
    if (ref === "") clampLow(option, -SPEED_SCALE);
    else if (ref !== "all") {
      clampLow(option, -SPEED_SCALE, SPEED_SCALE);
      Object.assign(option.yAxis, { min: -SPEED_SCALE, max: SPEED_SCALE });   // the same scale for everyone
    }
    // A vertical line where the ski brand changes.
    const marks = [];
    let brand = null;
    for (const x of [...items].sort((a, b) => a.date.localeCompare(b.date))) {
      if (x.jump.ski_brand && x.jump.ski_brand !== brand) {
        brand = x.jump.ski_brand;
        marks.push({ xAxis: x.date, label: { formatter: brand } });
      }
    }
    option.series.push({ type: "line", data: [], silent: true,
                         markLine: { silent: true, symbol: "none", lineStyle: { color: "#7b2fd6", type: "dotted" },
                                     label: { position: "insideEndTop", fontSize: 10, color: "#7b2fd6" }, data: marks } });
    eventBands(option, [...new Set(items.map((x) => x.event))]);
    makeChart(element, option);
  } else if (tab === "Judges") {
    const element = fullChart(workspace, `Judges · ${escapeHtml(name)}`,
      "judges points ÷ 3 (mean mark of a judge) · line: median per event");
    const option = timeOption("Jpts ÷ 3");
    option.series = [];
    timeSeries(option, items.filter((x) => x.jump.jpts !== null), (x) => Math.round(x.jump.jpts / 3 * 10) / 10, true,
               (v) => ["Jpts ÷ 3", fmt(v)]);
    option.series.pop();   // no zero line
    option.yAxis.scale = true;
    eventBands(option, [...new Set(items.filter((x) => x.jump.jpts !== null).map((x) => x.event))]);
    makeChart(element, option);
  } else if (tab === "Results") {
    renderResultsChart(workspace, name);
  } else if (tab === "Hills") {
    renderHillsTable(workspace, name, items);
  }
}

// ---------- Form: the last 10 / 30 / 50 / 100 competitions ----------
// Laid out like the Info tab: the title «Form» on the left, then four charts
// side by side (Speed, DGW, Judges, Rank). x = number of the competition (not
// the time); one line per level in its colour; vertical lines: a new season
// (solid, with its name), the end of the summer season (dashed).
const FORM_LAST = [[10, "Last 10"], [30, "Last 30"], [50, "Last 50"], [100, "Last 100"]];
const FORM_GROUPS = ["WM", "WC", "COC", "FC", "AC"];

// His competitions, oldest first: per event one per codex with a competition
// round or a final result; trainings, trials and a qualification of their own
// codex go with the next competition of the event (the last one if none).
function formCompetitions() {
  const list = [];
  for (const event of state.jumper.events.filter(eventShown)) {
    const results = event.results || [];
    const resultRounds = event.result_rounds || [];
    const byCodex = new Map();
    for (const round of event.rounds) {
      if (!byCodex.has(round.codex)) byCodex.set(round.codex, []);
      byCodex.get(round.codex).push(round);
    }
    const lastDate = (rounds) => rounds.map((r) => r.date).filter(Boolean).sort().pop() || event.date;
    const comps = [];
    const others = [];
    for (const rounds of byCodex.values()) {
      const index = resultRounds.findIndex((id) => rounds.some((r) => r.round_id === id));
      if (index >= 0 || rounds.some((r) => r.round_type === "W")) {
        comps.push({ event, rounds: [...rounds], result: index >= 0 ? results[index] : null, date: lastDate(rounds) });
      } else {
        others.push(rounds);
      }
    }
    if (!comps.length) continue;
    comps.sort((a, b) => a.date.localeCompare(b.date));
    for (const rounds of others) {
      (comps.find((c) => c.date >= lastDate(rounds)) || comps[comps.length - 1]).rounds.push(...rounds);
    }
    list.push(...comps);
  }
  list.sort((a, b) => a.date.localeCompare(b.date) || a.event.date.localeCompare(b.event.date));
  return list;
}

function renderJumperForm(workspace) {
  const person = state.jumper.jumper;
  const name = `${person.surname || ""} ${person.firstname || ""}`;
  const comps = formCompetitions().slice(-state.formLast);
  const legend = document.createElement("div");
  legend.className = "legend";
  legend.innerHTML = FORM_GROUPS.map((g) => `<span><i style="background:${GROUP_COLORS[g]}"></i>${g === "WC" ? "WC (GP)" : g}</span>`).join("") +
    '<span class="legend-gap"></span><span><i class="line solid" style="border-top:2px solid #444"></i>new season</span>' +
    '<span><i class="line" style="border-top:2px dashed #444"></i>end of the summer season</span>' +
    '<span class="legend-gap"></span><span><i class="line solid" style="border-top:3px solid #222"></i>median of the winter</span>' +
    '<span><i class="line" style="border-top:3px dashed #222"></i>median of the summer (per level, in its colour)</span>';
  workspace.append(legend);
  const page = document.createElement("div");
  page.className = "info-page form-page";
  const dgwRef = state.formDgwRef;
  page.innerHTML = `<div class="round-title">Form · ${escapeHtml(name)}` +
    refToggles(FORM_LAST.map(([n, t]) => [String(n), t]), String(state.formLast)).replace("ref-toggles", "ref-toggles form-last") +
    `<small class="form-label">DGW Δ to</small>` + refToggles(REFS, dgwRef).replace("ref-toggles", "ref-toggles form-dgw") +
    `<span>per competition: mean of his jumps (round types shown) · x: number of the competition, the newest on the right</span></div>` +
    `<div class="info-block"><div class="info-title">Form</div>${'<div class="form-col"><div class="chart"></div></div>'.repeat(4)}</div>`;
  workspace.append(page);
  page.querySelectorAll(".form-last button").forEach((button) => button.addEventListener("click", () => {
    state.formLast = Number(button.dataset.ref);
    renderWorkspace();
  }));
  page.querySelectorAll(".form-dgw button").forEach((button) => button.addEventListener("click", () => {
    state.formDgwRef = button.dataset.ref;
    renderWorkspace();
  }));
  if (!comps.length) {
    page.querySelector(".info-block").innerHTML = '<p class="placeholder">No competitions.</p>';
    return;
  }
  const columns = [...page.querySelectorAll(".form-col .chart")];
  const width = Math.max(300, Math.floor((workspace.clientWidth - 32 - 110 - 4 * 17) / 4));
  const height = Math.round(width * 1.25);   // upright: 125 % of the width
  columns.forEach((c) => { c.style.width = `${width}px`; c.style.height = `${height}px`; });

  const mean = (values) => (values.length ? values.reduce((s, v) => s + v, 0) / values.length : null);
  const jumped = (c) => c.rounds.filter((r) => !NOT_JUMPED.includes(r.jump.status) && !state.hiddenTypes.has(r.round_type));
  const valuesOf = (c, get) => jumped(c).map(get).filter((v) => v !== null && v !== undefined);
  const numeric = comps.map((c) => c.result).filter((r) => typeof r === "number");
  const out = Math.ceil((Math.max(30, ...numeric) + 5) / 10) * 10;   // level of DNQ / DSQ
  const charts = [
    { title: "Speed ±Trend [km/h]", digits: 2, zero: true,
      value: (c) => mean(valuesOf(c, (r) => r.jump.speed_dev)), text: (v) => `${signedText(v, 2)} km/h` },
    { title: `DGW Δ to the ${refName(dgwRef)} [m]`, digits: 1, zero: true,
      value: (c) => mean(valuesOf(c, (r) => behindValue(r, r.no_gate ? "distance" : "dgw", dgwRef))), text: (v) => `${signedText(v)} m` },
    { title: "Judges: Jpts ÷ 3", digits: 1,
      value: (c) => { const m = mean(valuesOf(c, (r) => r.jump.jpts)); return m === null ? null : m / 3; }, text: (v) => fmt(v) },
    { title: "Final rank", rank: true,
      value: (c) => (c.result === null || c.result === undefined ? null : typeof c.result === "number" ? c.result : out),
      text: (v, c) => (typeof c.result === "number" ? `${c.result}.` : String(c.result)) },
  ];

  // Season (May to April) and its parts: summer (May to October), winter.
  const seasonOf = (date) => { const y = Number(date.slice(0, 4)); const m = Number(date.slice(5, 7)); return m >= 5 ? y : y - 1; };
  const summer = (date) => { const m = Number(date.slice(5, 7)); return m >= 5 && m <= 10; };
  const seasonName = (s) => `${String(s).slice(2)}/${String(s + 1).slice(2)}`;
  // runs of competitions with the same key: [key, first index, last index]
  const runs = (keyOf) => comps.reduce((list, c, i) => {
    const key = keyOf(c);
    if (list.length && list[list.length - 1][0] === key) list[list.length - 1][2] = i;
    else list.push([key, i, i]);
    return list;
  }, []);
  const seasons = runs((c) => seasonOf(c.date));
  const parts = runs((c) => `${seasonOf(c.date)}|${summer(c.date) ? "S" : "W"}`);
  // vertical lines between two competitions: solid at a new season, dashed after the summer
  const marks = [];
  comps.forEach((c, i) => {
    if (!i) return;
    const before = comps[i - 1].date;
    if (seasonOf(c.date) !== seasonOf(before)) {
      marks.push({ xAxis: i + 0.5, label: { show: false }, lineStyle: { color: "#444", type: "solid", width: 1.2 } });
    } else if (summer(before) && !summer(c.date)) {
      marks.push({ xAxis: i + 0.5, label: { show: false }, lineStyle: { color: "#444", type: "dashed", width: 1.2 } });
    }
  });

  charts.forEach((spec, k) => {
    const option = baseOption("Competition", "");
    option.title = { text: spec.title, left: 8, top: 2, textStyle: { fontSize: 13, fontWeight: 600 } };
    option.grid = { left: 44, right: 14, top: 40, bottom: 38 };
    Object.assign(option.xAxis, { min: 0.5, max: comps.length + 0.5, nameGap: 22 });
    stepAxis(option.xAxis, 1, false);
    option.dataZoom = [{ type: "inside", xAxisIndex: 0, filterMode: "none" }];
    if (spec.rank) {
      Object.assign(option.yAxis, { inverse: true, min: 0, max: out, interval: 10, name: "",
        axisLabel: { fontSize: 10, formatter: (v) => (v === out ? "DNQ" : v === 0 ? "1" : v) } });
    } else {
      Object.assign(option.yAxis, { scale: true, name: "" });
    }
    // Median of the summer (dashed) and of the winter (solid) of each season,
    // per level in its colour; the rank: numeric ranks only (no DNQ). The
    // lines do not react to the mouse (the balls have priority); the median
    // is in the tooltip of each ball instead.
    const medianOf = new Map();   // "part index|level" -> text
    const medians = parts.flatMap(([key, from, to], p) => FORM_GROUPS.map((group) => {
      const values = comps.slice(from, to + 1).filter((c) => groupOf(c.event) === group)
        .map((c) => (spec.rank ? (typeof c.result === "number" ? c.result : null) : spec.value(c)))
        .filter((v) => v !== null && v !== undefined && !Number.isNaN(v));
      if (!values.length) return null;
      const m = median(values);
      const dashed = key.endsWith("S");
      medianOf.set(`${p}|${group}`, `Median ${group} ${dashed ? "summer" : "winter"} ${seasonName(Number(key.split("|")[0]))}: ` +
                                    `${spec.rank ? fmt(m, 0) : fmt(m, spec.digits)}`);
      return [{ coord: [from + 1 - 0.4, m], lineStyle: { color: GROUP_COLORS[group], width: 3, type: dashed ? "dashed" : "solid" } },
              { coord: [to + 1 + 0.4, m] }];
    })).filter(Boolean);
    const partOf = (i) => parts.findIndex(([, from, to]) => i >= from && i <= to);
    option.series = FORM_GROUPS.map((group) => {
      const data = comps.map((c, i) => ({ c, i, v: spec.value(c) }))
        .filter(({ c, v }) => groupOf(c.event) === group && v !== null && !Number.isNaN(v))
        .map(({ c, i, v }) => ({
          value: [i + 1, spec.rank ? v : Math.round(v * 100) / 100],
          symbol: spec.rank && typeof c.result !== "number" ? "diamond" : "circle",
          tip: `<div class="round">${escapeHtml(c.event.name)}</div>` +
               `<div>Competition ${i + 1} · ${c.date}</div><div>${spec.title}: <b>${spec.text(v, c)}</b></div>` +
               (medianOf.has(`${partOf(i)}|${group}`) ? `<div class="muted">${medianOf.get(`${partOf(i)}|${group}`)}</div>` : ""),
        }));
      return { name: group, type: "line", data, symbolSize: 7, z: 3,
               lineStyle: { color: GROUP_COLORS[group], width: 1.6 },
               itemStyle: { color: GROUP_COLORS[group], borderColor: "#333", borderWidth: 0.4 } };
    }).filter((s) => s.data.length);
    option.series.push({ type: "line", data: [], silent: true, z: 1,
      markLine: { silent: true, symbol: "none", label: { show: false },
                  data: [...marks, ...(spec.zero ? [{ yAxis: 0, lineStyle: { color: "#999", type: "dotted" } }] : [])] } });
    option.series.push({ type: "line", data: [], silent: true, z: 2,
      markLine: { silent: true, symbol: "none", label: { show: false }, data: medians } });
    // the name of each season on top, over its middle
    option.yAxis = [option.yAxis, { type: "value", min: 0, max: 1, show: false }];
    option.series.push({ type: "scatter", yAxisIndex: 1, symbolSize: 1, silent: true, itemStyle: { color: "transparent" },
      data: seasons.map(([s, from, to]) => ({ value: [(from + to) / 2 + 1, 1],
        label: { show: true, formatter: seasonName(s), position: "bottom", distance: 2, fontSize: 10, fontWeight: 600, color: "#444" } })) });
    option.grid.top = 44;
    makeChart(columns[k], option);
  });
}

// Final rank per competition over the time, rank 1 on top; DNQ / DSQ below.
function renderResultsChart(workspace, name) {
  const element = fullChart(workspace, `Results · ${escapeHtml(name)}`,
    "final rank per competition, colour: level (AC, FC, COC, WC, WM) · DNQ: not qualified");
  const events = state.jumper.events.filter(eventShown);
  const entries = events.flatMap((event) => (event.results || []).map((result, i) => ({
    event, result, date: `${event.date}T${String(8 + i * 8).padStart(2, "0")}:00`,
    round: event.rounds.find((r) => r.round_id === (event.result_rounds || [])[i]),
  })));
  const ranks = entries.map((e) => e.result).filter((r) => typeof r === "number");
  const worst = Math.max(30, ...ranks);
  const out = Math.ceil((worst + 5) / 10) * 10;   // level of DNQ / DSQ
  const option = timeOption("Final rank");
  Object.assign(option.yAxis, { inverse: true, min: 0, max: out, interval: 10,
                                axisLabel: { fontSize: 10, formatter: (v) => (v === out ? "DNQ" : v === 0 ? "1" : v) } });
  option.series = [];
  for (const group of ["AC", "FC", "COC", "WC", "WM"]) {
    const data = entries.filter((e) => groupOf(e.event) === group).map((e) => ({
      value: [e.date, typeof e.result === "number" ? e.result : out],
      symbol: typeof e.result === "number" ? "circle" : "diamond",
      // The tooltip of the jump the result comes from (last competition round, DNQ: qualification).
      tip: e.round ? jumpTip({ event: e.event, round: e.round, jump: e.round.jump },
                             ["Final rank", typeof e.result === "number" ? `${e.result}.` : e.result])
        : `<div class="round">${escapeHtml(e.event.name)}</div><div>Final rank: <b>${typeof e.result === "number" ? `${e.result}.` : e.result}</b></div>`,
    }));
    if (!data.length) continue;
    option.series.push({ name: group, type: "scatter", symbolSize: 10,
                         itemStyle: { color: sphere(GROUP_COLORS[group]), borderColor: "#333", borderWidth: 0.4 }, data });
  }
  option.series.push({ type: "line", data: [], silent: true,
                       markLine: { silent: true, symbol: "none", lineStyle: { color: "#999", type: "dashed" },
                                   label: { position: "insideStartTop", fontSize: 10, color: "#777" },
                                   data: [10, 30, 50].filter((r) => r < out).map((r) => ({ yAxis: r + 0.5, label: { formatter: `Top ${r}` } })) } });
  eventBands(option, [...new Set(entries.map((e) => e.event))]);
  makeChart(element, option);
}

// Hills: per hill an expandable row; level 1 the years, 2 the competitions,
// 3 the jumps. Events / rank, the mean distance, points and DGW behind the 1st,
// 10th or 30th of the round, the mean DGW, at the end the parts of the DGW (one scale per hill).
function renderHillsTable(workspace, name, items, ref = state.hillsRef) {
  // Rounds without gate and wind in the list: everybody under the same
  // conditions, DGW behind = distance behind (shown grey and italic).
  const behindDgw = (x) => behindValue(x.round, x.round.no_gate ? "distance" : "dgw", ref);
  const behindPoints = (x) => behindValue(x.round, "points", ref);
  const shown = items.filter((x) => behindDgw(x) !== null || behindPoints(x) !== null);
  const mean = (list) => list.reduce((s, v) => s + v, 0) / list.length;
  const groupBy = (list, keyOf) => {
    const map = new Map();
    for (const x of list) {
      const key = keyOf(x);
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(x);
    }
    return map;
  };
  const size = (hs) => (!hs ? "#8c8c8c" : hs >= 185 ? "#1f4e79" : hs >= 110 ? "#5b9bd5" : "#9dc3e6");
  // Behind Pts and DGW: a scale with 0 at 70 %, behind red to the left (full =
  // 60 points, 30 m), ahead green to the right, both sides the same scale.
  const divergingBar = (v, full) => {
    if (v === null) return "";
    const length = Math.min(1, Math.abs(v) / full) * 70;
    const from = v < 0 ? 70 - length : 70;
    const to = v > 0 ? Math.min(100, 70 + length) : 70;
    const color = v < 0 ? "#d9534f" : "#5aa02c";
    return `background-image:linear-gradient(to right, transparent 69.6%, #888 69.6%, #888 70.2%, transparent 70.2%),` +
      `linear-gradient(to right, transparent ${from}%, ${color} ${from}%, ${color} ${to}%, transparent ${to}%)`;
  };
  const meanOf = (list, valueOf) => {
    const values = list.map(valueOf).filter((v) => v !== null && v !== undefined);
    return values.length ? mean(values) : null;
  };
  const signed = (v) => (v === null ? "" : `${v > 0 ? "+" : ""}${fmt(v)}`);
  // G / W: gate and wind of a jump (rows of a hill, year or competition: empty)
  const gateWind = (list, level) => {
    if (level < 3) return "";
    const { gate, wind } = list[0].jump;
    const none = (v) => v === null || v === undefined;
    if (none(gate) && none(wind)) return "";
    return `G${none(gate) ? "–" : gate} / ${none(wind) ? "–" : fmt(wind, 2)}`;
  };
  // the parts of the DGW: one scale per hill (all its jumps)
  const partsOf = (x) => (x.jump.distance === null || x.jump.distance === undefined ? null : dgwParts(x.jump, x.event.hill));
  const stackOf = (list) => {
    const parts = list.map(partsOf).filter(Boolean);
    return parts.length ? { parts: meanParts(parts), stack: dgwStack(meanParts(parts)) } : null;
  };
  let scale = null;
  const graphic = (cell, before = null, after = null) =>
    (cell && scale ? `<td class="dgw-parts">${dgwCellSvg(cell.stack, cell.parts, scale, before, after)}</td>` : '<td class="dgw-parts"></td>');
  const row = (level, key, label, list, extra = "", cell = null, rowClass = "", pdf = "") => {
    const dgw = meanOf(list, behindDgw);
    const estimated = list.every((x) => x.round.no_gate);
    const someEstimated = !estimated && list.some((x) => x.round.no_gate && behindDgw(x) !== null);
    const points = meanOf(list, behindPoints);
    const meanDistance = meanOf(list, (x) => x.jump.distance);
    const dgwValue = meanOf(list, (x) => x.jump.dgw);
    const openable = level < 3;
    const open = state.hillsOpen.has(key);
    const caret = openable ? `<span class="caret-toggle">${open ? "&#9662;" : "&#9656;"}</span>` : "";
    return `<tr class="l${level}${openable ? " open-able" : ""}${rowClass}" data-key="${escapeHtml(key)}" ` +
      `data-rounds="${list.map((x) => x.round.round_id).join(",")}">` +
      `<td>${caret}${label}</td><td class="hill-pdf-cell">${pdf}</td><td class="num group">${list.length}</td><td class="group">${extra}</td>` +
      `<td class="num group">${gateWind(list, level)}</td>` +
      `<td class="num group">${meanDistance === null ? "" : fmt(meanDistance)}</td>` +
      `<td class="num"><b>${signed(points)}</b></td><td class="bar group" style="${divergingBar(points, 60)}"></td>` +
      `<td class="num${estimated ? " estimated" : ""}"${estimated || someEstimated
        ? ' title="No gate and wind in the list (no compensation): DGW behind = distance behind"' : ""}>` +
      `<b>${signed(dgw)}${someEstimated ? "*" : ""}</b></td><td class="bar group" style="${divergingBar(dgw, 30)}"></td>` +
      `<td class="num group">${dgwValue === null ? "" : fmt(dgwValue)}</td>` +
      `${graphic(cell === null ? stackOf(list) : cell.own, cell && cell.before, cell && cell.after)}</tr>`;
  };
  // Biggest hill (HS) on top; below the newest year, competition first.
  const hsOf = (list) => (list[0].event.hill && list[0].event.hill.hs) || 0;
  const hills = [...groupBy(shown, (x) => x.event.hill_id || placeOf(x.event))]
    .map(([hill, list]) => ({ hill, list }))
    .sort((a, b) => hsOf(b.list) - hsOf(a.list) || a.hill.localeCompare(b.hill));
  let body = "";
  for (const { hill, list } of hills) {
    const { hs, k } = list[0].event.hill || {};
    const jumpStacks = list.map(partsOf).filter(Boolean).map(dgwStack);
    scale = jumpStacks.length ? dgwScale(jumpStacks) : null;
    body += row(0, hill, `<i class="hs-dot" style="background:${size(hs)}"></i>${escapeHtml(hill)}` +
                (k ? `<span class="k"> · K${fmt(k, 0)}</span>` : ""), list,
                (({ size }) => `${size} event${size === 1 ? "" : "s"}`)(new Set(list.map((x) => x.event))));
    if (!state.hillsOpen.has(hill)) continue;
    for (const [year, yearList] of [...groupBy(list, (x) => x.date.slice(0, 4))].sort().reverse()) {
      const yearKey = `${hill}|${year}`;
      body += row(1, yearKey, year, yearList);
      if (!state.hillsOpen.has(yearKey)) continue;
      for (const [event, eventList] of [...groupBy(yearList, (x) => x.event)].sort((a, b) => b[0].date.localeCompare(a[0].date))) {
        const eventKey = `${yearKey}|${event.comp_id}`;
        const results = (event.results || []).map((r) => (typeof r === "number" ? `${r}.` : r)).join("/");
        // the result list of the competition: of the round of its final result, else of its last round
        const finalRound = (event.result_rounds || []).length
          ? eventList.find((x) => x.round.round_id === event.result_rounds[event.result_rounds.length - 1]) : null;
        const pdfRound = (finalRound || [...eventList].reverse().find((x) => x.round.source_rl) || {}).round;
        body += row(2, eventKey, escapeHtml(event.name), eventList, results ? `Final ${results}` : "", null,
                    ` event g-${groupOf(event)}`, hillPdf(pdfRound));
        if (!state.hillsOpen.has(eventKey)) continue;
        // the jumps of a competition: the red line joined from row to row
        const cells = eventList.map((x) => stackOf([x]));
        eventList.forEach((x, i) => {
          body += row(3, `${eventKey}|${x.round.round_id}`, `${x.round.tab} ${x.round.label} · ${x.date}`, [x],
                      `Rk ${rankHtml(ofText(x.jump.rank ?? x.jump.round_rank, x.round.rank_of) ?? "–")}`,
                      { own: cells[i], before: cells[i] && cells[i - 1] ? cells[i - 1].stack : null,
                        after: cells[i] && cells[i + 1] ? cells[i + 1].stack : null }, "", hillPdf(x.round));
        });
      }
    }
  }
  const section = document.createElement("section");
  section.className = "ranking";
  section.innerHTML = `<div class="round-title hills-head">Hills · ${escapeHtml(name)}${refToggles(REFS, ref)}` +
    `<span title="Bars: 0 at the grey line, red = behind the reference (full: 60 points, 30 m), green = ahead of it">Δ = difference to the ${refName(ref)} of the round: points, DGW [m] · bars: red = behind, green = ahead · ` +
    `grey italic / *: no gate in the list, DGW = distance · click a row: years › competitions › jumps · ` +
    `dot: normal / large / flying hill</span>${dgwToggles()}</div>` +
    `<table class="hills-table"><thead><tr><th>Hill / year / competition / jump</th><th title="FIS result list">RL</th><th class="num group">Jumps</th>` +
    `<th class="group">Events / rank</th>` +
    `<th class="num group" title="Gate / wind [m/s] of the jump">G / W</th><th class="num group">Ø Dist. [m]</th>` +
    `<th class="num" title="Difference to the ${refName(ref)} of the round: points">Ø Δ Pts</th><th class="group"></th>` +
    `<th class="num" title="Difference to the ${refName(ref)} of the round: DGW [m]">Ø Δ DGW [m]</th><th class="group"></th>` +
    `<th class="num group">Ø DGW [m]</th><th>DGW graphic</th></tr></thead><tbody>${body}</tbody></table>`;
  workspace.append(section);
  section.querySelectorAll(".ref-toggles:not(.dgw-toggles) button").forEach((button) => button.addEventListener("click", () => {
    state.hillsRef = button.dataset.ref;
    renderWorkspace();
  }));
  wireDgwToggles(section);
  section.querySelectorAll("tr.open-able").forEach((tr) => tr.addEventListener("click", (event) => {
    if (event.target.closest("td.dgw-parts") || event.target.closest("a.hill-pdf")) return;   // the graphic: double-click opens the big chart
    const key = tr.dataset.key;
    if (state.hillsOpen.has(key)) state.hillsOpen.delete(key); else state.hillsOpen.add(key);
    const scroll = workspace.scrollTop;
    renderWorkspace();
    workspace.scrollTop = scroll;
  }));
  // double-click on a DGW graphic: the jumps of all open competitions big (else those of the row)
  section.querySelectorAll("td.dgw-parts").forEach((td) => {
    td.title = "Double-click: the DGW of the jumps of all open competitions (else of this row) big";
    td.addEventListener("dblclick", () => {
      const open = [...section.querySelectorAll("tr.l3")].map((tr) => tr.dataset.rounds);
      const ids = (open.length ? open : td.parentElement.dataset.rounds.split(",")).map(Number);
      openDgwOverlay({ rounds: ids });
    });
  });
  refreshDgwOverlay();
}

// The PDF link of a round's result list in Hills (through the server to the FIS)
function hillPdf(round) {
  return round && round.source_rl ? `<a class="hill-pdf" href="/pdf/${round.round_id}/rl" target="_blank" rel="noopener" ` +
    `title="FIS result list ${escapeHtml(round.source_rl)}">PDF</a>` : "";
}

// ---------- login ----------
// The menu by the role: admins update, edit the lists and manage the users.
const isAdmin = () => state.role === "admin";
function showUser() {
  $("#login-button").textContent = state.user ? `Logout (${state.user})` : "Login";
  document.querySelectorAll("#menu-panel .admin-only").forEach((element) => {
    element.hidden = !(isAdmin() || (state.local && element.classList.contains("local-too")));
  });
  document.querySelectorAll("#menu-panel .local-only").forEach((element) => { element.hidden = !state.local; });
  document.querySelectorAll("#menu-panel .user-only").forEach((element) => { element.hidden = !state.user; });
}

// Own password; forced (no closing) while a start password is in use.
function openPassword(forced = false) {
  closePanels();
  ["password-old", "password-new", "password-new2"].forEach((id) => { $(`#${id}`).value = ""; });
  $("#password-error").textContent = "";
  $("#password-title").textContent = forced ? "Choose your password" : "Change password";
  $("#password-note").textContent = forced
    ? "You are logged in with a start password. Choose your own password (at least 10 characters)." : "";
  $("#password-dialog").dataset.forced = forced ? "1" : "";
  $("#password-dialog .dialog-close").hidden = forced;
  $("#password-dialog").showModal();
  $("#password-old").focus();
}

async function savePassword() {
  const [old, next, again] = ["password-old", "password-new", "password-new2"].map((id) => $(`#${id}`).value);
  if (next !== again) { $("#password-error").textContent = "The new passwords differ."; return; }
  try {
    await getJson("/api/password", { method: "POST", headers: { "Content-Type": "application/json" },
                                    body: JSON.stringify({ old, new: next }) });
    const forced = $("#password-dialog").dataset.forced === "1";
    $("#password-dialog").close();
    toast("Password changed (other sessions are logged out)");
    if (forced) location.reload();
  } catch (error) {
    $("#password-error").textContent = error.message;
  }
}

function openLogin() {
  $("#login-error").textContent = "";
  $("#login-password").value = "";
  $("#login-dialog").showModal();
  $("#login-name").focus();
}

async function login() {
  try {
    const data = await getJson("/api/login", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: $("#login-name").value, password: $("#login-password").value }),
    });
    state.user = data.user;
    state.role = data.role;
    $("#login-dialog").close();
    showUser();
    if (data.must_change) { openPassword(true); return; }
    toast(`Logged in as ${state.user}`);
    if (state.page === "lists") renderWorkspace();
  } catch (error) {
    $("#login-error").textContent = error.message;
  }
}

async function logout() {
  await getJson("/api/logout", { method: "POST" }).catch(() => null);
  if (state.loginRequired) { location.href = "/login"; return; }
  state.user = null;
  state.role = null;
  showUser();
  toast("Logged out");
  if (state.page === "lists") renderWorkspace();
}

// ---------- lists: jumpers and hills (☰ › Lists) ----------
// Read for everybody; new, change and delete after login. The database is
// then the master of the lists (no longer SJ-Listen.xlsm).
const LIST_KINDS = { jumpers: "Jumpers", hills: "Hills", todo: "ToDo" };
const LIST_COLUMNS = {
  jumpers: [["FIS code", "fis_code"], ["NSA", "nsa"], ["Surname", "surname"], ["First name", "firstname"],
            ["G", "gender"], ["DoB", "dob"], ["YoB", "birth_year"], ["Club", "club"], ["Skis", "skis"],
            ["Other names", (x) => x.aliases.join(" · "), "aliases"], ["Jumps", "jumps", "num"]],
  hills: [["SchanzenID", "hill_id"], ["HS", "hs", "num"], ["HS 95 %", "hs95", "num"], ["K", "k", "num"],
          ["Pts./m", "pts_per_m", "num"], ["Headwind", "headwind", "num"], ["Tailwind", "tailwind", "num"],
          ["Gate factor", "gate_factor", "num"], ["Pts / Gate DGW", "pts_gate_dgw", "num"],
          ["UTC summer", "utc_summer", "num"], ["UTC winter", "utc_winter", "num"],
          ["Spellings of the PDFs", (x) => x.aliases.map((a) => a.name_pdf).join(" · "), "aliases"],
          ["Competitions", "competitions", "num"],
          ["FIS homologation", (x) => fisHomologations(x), "fis", (x) => fisLinks(x)],
          ["Valid till", (x) => (winterHomologation(x) || {}).valid_till || "", "fis"]],
  // ToDo (sie/auto_lists.py): jumpers and hills an update put into the list, with
  // the fields still empty; a click opens the jumper or hill
  todo: [["List", (x) => (x.list === "jumper" ? "Jumper" : "Hill")], ["Jumper / hill", "label"],
         ["Still empty", (x) => x.fields.join(", ")], ["Note", "note"],
         ["Since", (x) => (x.created || "").slice(0, 10)],
         ["Done", (x) => (x.done || "").slice(0, 10), "", (x) => (x.done ? escapeHtml(x.done.slice(0, 10))
           : isAdmin() ? `<button class="todo-dismiss" data-id="${x.id}" title="Remove from the list without filling in">Dismiss</button>` : "")]],
};
const LIST_FIELDS = {
  jumpers: [["fis_code", "FIS code", "number", "key"], ["nsa", "NSA", "text"], ["surname", "Surname", "text"],
            ["firstname", "First name", "text"], ["gender", "Gender", "select:,M,W"], ["dob", "Date of birth", "date"],
            ["birth_year", "Year of birth", "number"], ["club", "Club", "text"], ["skis", "Skis", "text"],
            ["aliases", "Other names", "lines", "one per line: NSA NAME FIRSTNAME (AUT EDER LISA) or FIS 7863 (second FIS code)"]],
  hills: [["hill_id", "SchanzenID", "text", "key", "place and hill size, e.g. Einsiedeln HS117"], ["hs", "HS", "number"],
          ["hs95", "HS 95 %", "number", "", "empty: HS × 0.95, down to 0.5 m"], ["k", "K", "number"],
          ["pts_per_m", "Pts./m", "number"], ["headwind", "Headwind Pts./m/s", "number"],
          ["tailwind", "Tailwind Pts./m/s", "number", "", "empty: headwind × 1.5"],
          ["gate_factor", "Gate factor Pts./m", "number"], ["pts_gate_dgw", "Pts / Gate DGW", "number"],
          ["utc_summer", "UTC summer", "number"], ["utc_winter", "UTC winter", "number"],
          ["aliases", "Spellings of the PDFs", "spellings", "one per line: spelling ; Pts / Gate DGW (empty: the hill's)"]],
};

function renderListTabs() {
  const nav = $("#tabs");
  nav.replaceChildren();
  for (const [kind, name] of Object.entries(LIST_KINDS)) {
    const button = document.createElement("button");
    const open = kind === "todo" && state.lists.todo ? state.lists.todo.filter((x) => !x.done).length : 0;
    button.textContent = open ? `${name} (${open})` : name;
    if (kind === state.listKind) button.classList.add("active");
    button.addEventListener("click", () => {
      state.listKind = kind;
      state.listSearch = "";
      history.replaceState(null, "", `#list=${kind}`);
      renderListTabs();
      renderWorkspace();
      loadList(kind);
    });
    nav.append(button);
  }
}

async function loadList(kind, force = false) {
  if (state.lists[kind] && !force) return;
  try {
    const data = await getJson(`/api/lists/${kind}`);
    state.lists[kind] = data.items;
    if (kind === "hills") state.unmatchedHomologations = data.unmatched || [];
    if (kind === "todo" && state.page === "lists") renderListTabs();   // the count on the tab
  } catch (error) {
    toast(`List could not be loaded: ${error.message}`);
  }
  if (state.page === "lists" && state.listKind === kind) renderWorkspace();
}

function listValue(item, [, key]) {
  const value = typeof key === "function" ? key(item) : item[key];
  return value === null || value === undefined ? "" : value;
}

function renderListsPage(workspace) {
  const kind = state.listKind;
  const items = state.lists[kind];
  const section = document.createElement("section");
  section.className = "ranking";
  const columns = LIST_COLUMNS[kind];
  const words = state.listSearch.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = (items || []).filter((item) => {
    const text = columns.map((c) => listValue(item, c)).join(" ").toLowerCase();
    return words.every((word) => text.includes(word));
  });
  const limit = 500;
  section.innerHTML = `<div class="lists-head round-title">${LIST_KINDS[kind]}` +
    `<input id="list-search" type="search" placeholder="Search (any column)" value="${escapeHtml(state.listSearch)}">` +
    (isAdmin() && kind !== "todo" ? `<button id="list-new">+ New</button>` : "") +
    `<span class="count">${items ? `${shown.length} of ${items.length}${shown.length > limit ? `, first ${limit} shown` : ""}` : "Loading …"}` +
    `${isAdmin() ? "" : " · editing: admins only"}</span></div>` +
    `<table class="ranking-table lists-table"><thead><tr>${columns.map(([name, , cls]) =>
      `<th class="${cls === "num" ? "num" : ""}">${name}</th>`).join("")}</tr></thead><tbody>` +
    shown.slice(0, limit).map((item, i) => `<tr data-index="${items.indexOf(item)}">` + columns.map((column) => {
      // Hills: values that differ from the FIS homologation in red, the FIS value as tooltip.
      const fis = item.fis_diff && typeof column[1] === "string" ? item.fis_diff[column[1]] : undefined;
      const mark = fis === undefined ? "" : ` fis-diff" title="FIS: ${fis}`;
      // column[3]: the cell as HTML (links to the certificates)
      const html = column[3] ? column[3](item) : escapeHtml(listValue(item, column));
      return `<td class="${column[2] || ""}${mark}">${html}</td>`;
    }).join("") + "</tr>").join("") +
    "</tbody></table>" + (kind === "hills" ? unmatchedHomologations() : "");
  workspace.append(section);
  const search = section.querySelector("#list-search");
  search.addEventListener("input", () => {
    state.listSearch = search.value;
    renderWorkspace();
    const again = $("#list-search");
    again.focus();
    again.setSelectionRange(again.value.length, again.value.length);
  });
  const add = section.querySelector("#list-new");
  if (add) add.addEventListener("click", () => openListItem(null));
  // A click on a row opens it; a link (certificate) only opens the link.
  section.querySelectorAll("tbody tr[data-index]").forEach((tr) => tr.addEventListener("click", (event) => {
    if (event.target.closest("a")) return;
    const item = items[Number(tr.dataset.index)];
    const dismiss = event.target.closest(".todo-dismiss");
    if (dismiss) dismissTodo(item);
    else if (kind === "todo") openTodo(item);
    else openListItem(item);
  }));
}

// A ToDo item: its jumper or hill in the editor (tab Jumpers / Hills).
async function openTodo(todo) {
  const kind = todo.list === "jumper" ? "jumpers" : "hills";
  await loadList(kind);
  const item = (state.lists[kind] || []).find((x) => String(kind === "jumpers" ? x.fis_code : x.hill_id) === todo.key);
  if (!item) { toast(`${todo.label}: not in the list (any more).`); return; }
  state.listKind = kind;
  state.listSearch = "";
  history.replaceState(null, "", `#list=${kind}`);
  renderListTabs();
  renderWorkspace();
  openListItem(item);
}

async function dismissTodo(todo) {
  if (!confirm(`Remove «${todo.label}» from the ToDo list without filling in ${todo.fields.join(", ")}?`)) return;
  try {
    await getJson(`/api/lists/todo/${todo.id}`, { method: "DELETE" });
    await loadList("todo", true);
    renderListTabs();
  } catch (error) {
    toast(error.message);
  }
}

// ---------- FIS homologations of a hill (sie/homologation.py) ----------
const FIS_CERTIFICATE = (id) => `https://www.fis-ski.com/DB/v2/download/homologation/${id}/certificate`;
const PROFILE_NAMES = [["hs", "HS"], ["k", "K"], ["p", "P"], ["l", "L"], ["hn", "h/n", ""], ["v0", "V0", "m/s"],
  ["e1", "e1"], ["e2", "e2"], ["es", "es"], ["t", "t"], ["gamma", "γ", "°"], ["alpha", "α", "°"], ["r1", "r1"],
  ["h", "h"], ["n", "n"], ["s", "s"], ["l1", "l1"], ["l2", "l2"], ["a", "a"], ["beta0", "β0", "°"],
  ["betap", "βP", "°"], ["beta", "β", "°"], ["betal", "βL", "°"], ["rl", "rL"], ["r2l", "r2L"], ["r2", "r2"],
  ["zu", "zU"], ["b1", "b1"], ["bk", "bK"], ["bu", "bU"], ["d", "d"], ["q", "q"]];

const winterHomologation = (hill) => (hill.homologations || []).find((h) => !h.mat);
const fisHomologations = (hill) => (hill.homologations || []).map((h) => h.hom_no).join(" · ");
const fisLinks = (hill) => (hill.homologations || []).map((h) => `<a href="${FIS_CERTIFICATE(h.certificate)}" ` +
  `target="_blank" rel="noopener" title="Certificate (PDF, FIS)">${escapeHtml(h.hom_no)}</a>`).join(" · ");
const expired = (date) => date && date < new Date().toISOString().slice(0, 10);

// The homologations of a hill in its dialog: winter and mat with the link to
// the certificate, where the hill differs from the FIS, the profile.
function homologationDetails(hill) {
  const list = hill.homologations || [];
  if (!list.length) return '<p class="dialog-note">No FIS homologation found for this hill (☰ › Update homologations).</p>';
  const cell = (v) => (v === null || v === undefined ? "" : escapeHtml(String(v)));
  const rows = list.map((h) => `<tr><td><a href="${FIS_CERTIFICATE(h.certificate)}" target="_blank" rel="noopener">` +
    `${cell(h.hom_no)}</a></td><td>${h.mat ? "mat" : "winter"}</td><td>${cell(h.issued)}</td>` +
    `<td class="${expired(h.valid_till) ? "red" : ""}">${cell(h.valid_till)}</td><td class="num">${cell(h.hs)}</td>` +
    `<td class="num">${cell(h.k)}</td><td class="num">${cell(h.gate_pts)}</td><td class="num">${cell(h.head_pts)}</td>` +
    `<td class="num">${cell(h.tail_pts)}</td><td class="num">${cell(h.hn)}</td></tr>`).join("");
  const diff = Object.entries(hill.fis_diff || {});
  const withProfile = list.find((h) => h.profile);
  const profile = withProfile ? `<p class="fis-profile-head">Profile of the certificate ${cell(withProfile.hom_no)}` +
    `${withProfile.gate_text ? ` · ${cell(withProfile.gate_text)}` : ""}</p><div class="fis-profile">` +
    PROFILE_NAMES.filter(([key]) => withProfile.profile[key] !== undefined).map(([key, name, u]) =>
      `<span><b>${name}</b> ${cell(withProfile.profile[key])}${u === undefined ? " m" : u ? ` ${u}` : ""}</span>`).join("") +
    "</div>" : '<p class="dialog-note">Profile: the certificate is a scan, its values are not read.</p>';
  const inspection = list.find((h) => h.inspector);
  return `<p class="fis-profile-head">FIS homologations</p>` +
    `<table class="ranking-table fis-table"><thead><tr><th>No.</th><th></th><th>Issued</th><th>Valid till</th>` +
    `<th class="num">HS</th><th class="num">K</th><th class="num">Gate</th><th class="num">Head</th>` +
    `<th class="num">Tail</th><th class="num">h/n</th></tr></thead><tbody>${rows}</tbody></table>` +
    (diff.length ? `<p class="dialog-note red">Different from the FIS: ${diff.map(([k, v]) => `${k} ${v}`).join(", ")}</p>` : "") +
    (inspection ? `<p class="dialog-note">Inspection: ${cell(inspection.inspector)} (${cell(inspection.inspection)})</p>` : "") +
    profile;
}

// Below the hill list: winter homologations of the FIS without a hill in the list.
function unmatchedHomologations() {
  const list = state.unmatchedHomologations || [];
  if (!list.length) return "";
  return `<div class="round-title">FIS homologations without a hill in the list<span>${list.length} · winter</span></div>` +
    `<table class="ranking-table lists-table"><thead><tr><th>No.</th><th>Place</th><th>NSA</th><th>Hill</th>` +
    `<th class="num">HS</th><th class="num">K</th><th>Valid till</th></tr></thead><tbody>` +
    list.map((h) => `<tr><td><a href="${FIS_CERTIFICATE(h.certificate)}" target="_blank" rel="noopener">` +
      `${escapeHtml(h.hom_no)}</a></td><td>${escapeHtml(h.place || "")}</td><td>${escapeHtml(h.nation || "")}</td>` +
      `<td>${escapeHtml(h.name || "")}</td><td class="num">${h.hs ?? ""}</td><td class="num">${h.k ?? ""}</td>` +
      `<td>${escapeHtml(h.valid_till || "")}</td></tr>`).join("") + "</tbody></table>";
}

// ---------- Info tab: the hill from its FIS certificate ----------
// Summer (mats): May to October.
const isSummer = (iso) => { const month = Number((iso || "").slice(5, 7)); return month >= 5 && month <= 10; };
const validOn = (h, day) => (!h.issued || h.issued <= day) && (!h.valid_till || day <= h.valid_till);

// The certificates valid on the date of the competition: winter and mat;
// `used` gives the factors (mats in summer), the profile comes from the
// winter certificate (or one of the same day with a profile).
function competitionCertificates(comp) {
  const list = comp.homologations || [];
  const day = comp.date || "";
  const winter = list.find((h) => !h.mat && validOn(h, day)) || null;
  const mat = list.find((h) => h.mat && validOn(h, day)) || null;
  const used = isSummer(day) ? mat : winter;
  const withProfile = [winter, used].find((h) => h && h.profile) ||
    list.find((h) => h.profile && used && h.issued === used.issued);
  return { winter, mat, used, summer: isSummer(day), profile: withProfile ? withProfile.profile : null };
}

const swissDate = (iso) => (iso ? iso.split("-").reverse().join(".") : "");
// «Sa 12.09.2026»
const WEEKDAYS = I18N.WEEKDAYS;
const weekdayDate = (iso) => (iso ? `${WEEKDAYS[new Date(`${iso}T12:00:00`).getDay()]} ${swissDate(iso)}` : "");

// A number with at least `min` decimals (more where the certificate has them).
function certNumber(value, min = 1) {
  if (value === null || value === undefined) return "?";
  const decimals = (String(value).split(".")[1] || "").length;
  return Number(value).toFixed(Math.max(min, decimals));
}

// «30 gates à 70cm; à 39/57cm» -> ["30", "70cm (39/57cm)"]; other texts as they are.
function gateInfo(cert) {
  const text = ((cert && cert.gate_text) || "").replace(/[èáö]/g, "à");
  // the spacing may be a range: «57 gates à = 55-59cm»
  const found = text.match(/(\d+)\s*gates?\D*?(\d+(?:[.,]\d+)?(?:\s*-\s*\d+)?)\s*cm?\b[^\d]*(\d+\s*\/\s*\d+)?/i);
  if (!found) return [(cert && cert.gates) ?? "", escapeHtml(text)];
  return [found[1], `${found[2]}cm${found[3] ? ` (${found[3].replace(/\s/g, "")}cm)` : ""}`];
}

// Sketch of the profile from the certificate, true to scale: inrun (gate
// section, curve r1, table), landing hill (P, K, L) and outrun. Zoomable
// (mouse wheel, drag, double click: back); zoomed in it shows the values.
const PROFILE_NEED = ["h", "n", "s", "t", "alpha", "gamma", "e1", "r1", "betap", "beta", "betal", "l1", "l2"];

function profileGeometry(p) {
  if (PROFILE_NEED.some((key) => p[key] === undefined)) return null;
  const beta0 = p.beta0 ?? p.alpha;   // not on every certificate: about the slope of the table
  const rad = (d) => (d * Math.PI) / 180;
  const add = (a, d, len) => [a[0] + d[0] * len, a[1] + d[1] * len];
  const up = (deg) => [-Math.cos(rad(deg)), Math.sin(rad(deg))];      // back up the inrun
  const down = (deg) => [Math.cos(rad(deg)), -Math.sin(rad(deg))];    // down the landing hill
  // Inrun from the edge T back up: table, curve r1 (as a Bézier), straight part.
  const T = [0, 0];
  const E = add(T, up(p.alpha), p.t);
  const curve = p.r1 * rad(p.gamma - p.alpha);
  const C1 = add(E, up(p.alpha), curve / 2);
  const F = add(C1, up(p.gamma), curve / 2);
  const S = add(F, up(p.gamma), Math.max(0, p.e1 - p.t - curve));
  // the gate section: es from the highest gate (or e1 - e2)
  const zone = p.es ?? (p.e2 !== undefined ? p.e1 - p.e2 : null);
  const G = zone ? add(S, down(p.gamma), Math.max(0, zone)) : null;
  // Landing hill: O below the edge, P, K, L; outrun with r2 to the flat.
  const O = [0, -p.s];
  const K = [p.n, -p.h];
  const P = add(K, up(p.beta), p.l1);
  const L = add(K, down(p.betal), p.l2);
  const cross = (a, da, b, db) => {   // intersection of two tangents (control point)
    const det = da[0] * db[1] - da[1] * db[0];
    if (Math.abs(det) < 1e-9) return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const t = ((b[0] - a[0]) * db[1] - (b[1] - a[1]) * db[0]) / det;
    return add(a, da, t);
  };
  const C2 = cross(O, down(beta0), P, down(p.betap));
  const transition = (p.r2 || p.r2l || 100) * rad(p.betal);
  const C3 = add(L, down(p.betal), transition / 2);
  const U = [C3[0] + transition / 2, C3[1]];
  const end = [U[0] + Math.min(p.a || 40, 120), U[1]];
  // Middle of a curve (quadratic Bézier a-c-b) and the centre of its radius:
  // on the side away from the control point (the curves are concave).
  const centre = (a, c, b, r) => {
    const m = [(a[0] + 2 * c[0] + b[0]) / 4, (a[1] + 2 * c[1] + b[1]) / 4];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    let n = [-(b[1] - a[1]) / len, (b[0] - a[0]) / len];
    if (n[0] * (c[0] - m[0]) + n[1] * (c[1] - m[1]) > 0) n = [-n[0], -n[1]];
    return [m, add(m, n, r)];
  };
  return { T, E, C1, F, S, G, O, K, P, L, C2, C3, U, end, mid: add(F, up(p.gamma), Math.max(0, p.e1 - p.t - curve) / 2),
    r1: centre(E, C1, F, p.r1), r2: p.r2 || p.r2l ? centre(L, C3, U, p.r2 || p.r2l) : null };
}

// The placeholder in the page; initProfiles draws it (the values as JSON).
function profileSvg(p) {
  if (!profileGeometry(p)) return "";
  return `<div class="hill-profile" data-profile="${escapeHtml(JSON.stringify(p))}" ` +
    'title="Mouse wheel: zoom · drag: move · double click: back"></div>';
}

function initProfiles(root) {
  root.querySelectorAll(".hill-profile[data-profile]").forEach((box) => {
    const p = JSON.parse(box.dataset.profile);
    const g = profileGeometry(p);
    const points = [g.T, g.E, g.F, g.S, g.O, g.P, g.K, g.L, g.C3, g.U, g.end];
    const minX = Math.min(...points.map((q) => q[0])) - 14, maxX = Math.max(...points.map((q) => q[0])) + 4;
    const minY = Math.min(...points.map((q) => q[1])) - 6, maxY = Math.max(...points.map((q) => q[1])) + 14;
    const view = { z: 1, x: 0, y: 0 };
    const num = (v, d = 1) => (v === undefined || v === null ? "?" : Number(v).toFixed(d));
    const draw = () => {
      // 420 px wide; full screen (double click): the whole frame, centred
      const full = box.classList.contains("maximized");
      const wide = !full && box.classList.contains("wide");   // hill compare: the whole width
      const width = full || wide ? box.clientWidth : 420;
      const base = full ? Math.min(width / (maxX - minX), (box.clientHeight - 14) / (maxY - minY)) : width / (maxX - minX);
      const height = full ? box.clientHeight : Math.round((maxY - minY) * base) + 14;
      const left = full ? (width - (maxX - minX) * base) / 2 : 0;
      // the level of the details: the scale against the normal 420 px (full screen: more at once)
      const level = (base * view.z) / (420 / (maxX - minX));
      const X = (q) => ((q[0] - minX) * base * view.z + view.x + left * view.z).toFixed(1);
      const Y = (q) => ((maxY - q[1]) * base * view.z + view.y).toFixed(1);
      const pt = (q) => `${X(q)},${Y(q)}`;
      const inrun = `M${pt(g.S)} L${pt(g.F)} Q${pt(g.C1)} ${pt(g.E)} L${pt(g.T)}`;
      const landing = `M${pt(g.T)} L${pt(g.O)} Q${pt(g.C2)} ${pt(g.P)} L${pt(g.K)} L${pt(g.L)} Q${pt(g.C3)} ` +
        `${pt(g.U)} L${pt(g.end)}`;
      const ground = `${landing} L${X(g.end)},${height * 4} L${X(g.O)},${height * 4} Z`;
      const label = (q, dx, dy, text, cls = "") =>
        `<text class="${cls}" x="${(Number(X(q)) + dx).toFixed(1)}" y="${(Number(Y(q)) + dy).toFixed(1)}">${text}</text>`;
      const mark = (q, name, cls = "") => `<g class="${cls}"><circle cx="${X(q)}" cy="${Y(q)}" r="4.8"/>` +
        label(q, 0, -9, name) + "</g>";
      // An angle as on the certificates: a horizontal reference line, an arc
      // from it to the slope, the value at the arc. side: "down" (landing
      // hill, to the right and down) or "up" (inrun and table, up to the left).
      // below: the value under the reference line (α: the table is too short above)
      const angle = (q, deg, side, name, below = false) => {
        if (deg === undefined || deg === null) return "";
        const x = Number(X(q)), y = Number(Y(q)), r = 26, a = (deg * Math.PI) / 180, s = side === "down" ? 1 : -1;
        const end = [x + s * r * Math.cos(a), y + s * r * Math.sin(a)];
        const at = below ? [x + s * (r - 4), y + 14]
          : [x + s * (r + 5) * Math.cos(a / 2), y + s * (r + 5) * Math.sin(a / 2) + (side === "down" ? 6 : -4)];
        return `<path class="angle-ref" d="M${x},${y} h${s * (r + 14)}"/>` +
          `<path class="angle-arc" d="M${x + s * r},${y} A${r},${r} 0 0 1 ${end[0].toFixed(1)},${end[1].toFixed(1)}"/>` +
          `<text class="value ${side === "down" ? "start" : "end"}" x="${at[0].toFixed(1)}" ` +
          `y="${at[1].toFixed(1)}">${name} ${num(deg)}°</text>`;
      };
      // A point of the inrun at a distance from the edge T along it (table,
      // curve r1, straight part), for labels in the middle of e2.
      const inrunAt = (d) => {
        const curve = p.r1 * ((p.gamma - p.alpha) * Math.PI / 180);
        const along = (a, b, f) => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
        if (d <= p.t) return along(g.T, g.E, d / p.t);
        if (d <= p.t + curve) {
          const f = (d - p.t) / curve;
          return along(along(g.E, g.C1, f), along(g.C1, g.F, f), f);
        }
        const rest = Math.hypot(g.S[0] - g.F[0], g.S[1] - g.F[1]) || 1;
        return along(g.F, g.S, Math.min(1, (d - p.t - curve) / rest));
      };
      // A height as h/n: a horizontal and a vertical line (grey, dotted), the
      // value at the vertical one. from: the high point, to: the low one.
      // across: first the horizontal line from the high point, the vertical one at the low point.
      const heightLine = (from, to, text, side = "start", across = false) => {
        const corner = across ? [to[0], from[1]] : [from[0], to[1]];
        const x = across ? to[0] : from[0];
        return `<path class="help-dotted" d="M${pt(from)} L${pt(corner)} L${pt(to)}"/>` +
          label([x, (from[1] + to[1]) / 2], side === "start" ? 5 : -5, 3, text, `value ${side}`);
      };
      // A radius: dashed line from the middle of its curve to the centre, the
      // value in the middle of the line.
      const radius = ([m, c], text) => {
        const half = [m[0] + (c[0] - m[0]) / 3, m[1] + (c[1] - m[1]) / 3];   // a third: near the curve
        return `<path class="radius" d="M${pt(m)} L${pt(c)}"/><circle class="centre" cx="${X(c)}" cy="${Y(c)}" r="4"/>` +
          label(half, 6, 4, text, "value start");
      };
      // zU: the height from the edge T down to U, as on the certificate: the
      // line at the height of T on, a dashed line down to the outrun (as h).
      const zU = () => {
        if (p.zu === undefined || p.zu === null) return "";
        // 20 % of the outrun a after U
        const x = Number(X([g.U[0] + 0.2 * (p.a || 40), 0])), top = Number(Y(g.T)), bottom = Number(Y(g.U));
        return `<path class="help-dotted" d="M${X([g.K[0], 0])},${top} H${x + 10} M${x},${top} V${bottom}"/>` +
          `<text class="value start" x="${x + 6}" y="${((top + bottom) / 2 + 4).toFixed(1)}">z<tspan class="index" dy="3">U</tspan>` +
          `<tspan dy="-3"> ${num(p.zu, 2)} m</tspan></text>`;
      };
      // HS 95 % (coach request): a grey point on the landing hill between K and
      // L (distances along it: K = k, L = l), the value on the left like P, K
      // and L, below the label of K when it would be too close; a thin grey
      // line from the point to it.
      const hs95Mark = () => {
        const hs = p.hs ?? p.l;
        if (!hs || p.k === undefined || p.l === undefined) return "";
        const d = Math.floor(hs * 0.95 * 2) / 2;
        const [a, b, from, to] = d >= p.k ? [g.K, g.L, p.k, p.l] : [g.P, g.K, p.p ?? p.k, p.k];
        const f = to > from ? Math.min(1, Math.max(0, (d - from) / (to - from))) : 0;
        const q = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
        const x = Number(X(q)), y = Number(Y(q));
        const yK = Number(Y(g.K)) + 12, yL = Number(Y(g.L)) + 12;
        let ly = y + 12;
        if (Math.abs(ly - yK) < 15) ly = yK + 15;
        if (Math.abs(ly - yL) < 15 && ly < yL) ly = yL - 15;
        const lx = x - 12;
        return `<g class="hs95"><path d="M${x - 4},${y + 2} L${lx + 2},${(ly - 4).toFixed(1)}"/>` +
          `<circle cx="${x}" cy="${y}" r="4.8"/>` +
          `<text class="value end" x="${(lx - 2).toFixed(1)}" y="${ly.toFixed(1)}">HS95% ${num(d)} m</text></g>`;
      };
      let details = "";
      if (level >= 1.6) {   // h and n from the edge to K, the angle of the inrun
        const corner = [g.K[0], g.T[1]];
        details += `<path class="help-hn" d="M${pt(g.T)} L${pt(corner)} L${pt(g.K)}"/>` +
          label([(g.T[0] + g.K[0]) / 2, g.T[1]], 0, -4, `n ${num(p.n, 2)} m`, "value") +
          label([g.K[0], (g.T[1] + g.K[1]) / 2], 6, 3, `h ${num(p.h, 2)} m`, "value start") +
          angle(g.mid, p.gamma, "up", "γ") +
          label([g.K[0], g.T[1]], -6, 14, `h/n ${num(p.hn ?? p.h / p.n, 3)}`, "value end");   // inside, at the corner
      }
      if (level >= 2) {   // table, speed, inrun lengths, the angles of the landing hill, outrun
        details +=
          angle(g.P, p.betap, "down", "βP") + angle(g.K, p.beta, "down", "β") + angle(g.L, p.betal, "down", "βL") +
          // the speed at the edge: well above the table, V with the index 0
          `<text class="value" x="${((Number(X(g.T)) + Number(X(g.E))) / 2).toFixed(1)}" ` +
          `y="${(Math.min(Number(Y(g.T)), Number(Y(g.E))) - 46).toFixed(1)}">V<tspan class="index" dy="3">0</tspan>` +
          `<tspan dy="-3"> ${num(p.v0)} m/s (${p.v0 ? (p.v0 * 3.6).toFixed(1) : "?"} km/h)</tspan></text>` +
          label(g.S, 6, -22, `e1 ${num(p.e1, 2)} m`, "value start") +
          // e2 in the middle of its length (lowest gate to the edge), below the inrun
          (g.G && p.e2 !== undefined ? label(inrunAt(p.e2 / 2), -6, 16, `e2 ${num(p.e2, 2)} m`, "value end") : "") +
          // the gate section: number and spacing above the highest gate, es in the middle of the blue part
          (g.G && p.gate_info ? label(g.S, 6, -8, p.gate_info, "value start") : "") +
          // (above the line, to the right: the inrun falls away to the right)
          (g.G && p.es !== undefined ? label([(g.S[0] + g.G[0]) / 2, (g.S[1] + g.G[1]) / 2], 8, -6,
            `es ${num(p.es, 2)} m`, "value start") : "") +
          // the heights of the highest and the lowest gate over the edge T, below the inrun:
          // one vertical line under the highest gate, a short line to it at the lowest gate
          heightLine(g.S, g.T, `Gate top ${num(g.S[1] - g.T[1], 2)} m`, "start") +
          // Gate bottom: the line at the lowest gate, the value under «Gate top»
          (g.G ? `<path class="help-dotted" d="M${pt(g.G)} L${pt([g.S[0], g.G[1]])}"/>` +
            label([g.S[0], (g.S[1] + g.T[1]) / 2], 5, 17, `Gate bottom ${num(g.G[1] - g.T[1], 2)} m`, "value start") : "") +
          // the height of K over U
          heightLine(g.K, g.U, `K–U ${num(g.K[1] - g.U[1], 2)} m`, "start", true) +
          radius(g.r1, `r1 ${num(p.r1)} m`) + (g.r2 ? radius(g.r2, `r2 ${num(p.r2 ?? p.r2l)} m`) : "") +
          label(g.P, -6, 12, `P ${num(p.p, 2)} m`, "value end") +
          label(g.K, -6, 12, `K ${num(p.k, 2)} m`, "value end") +
          label(g.L, -6, 12, `L ${num(p.l, 2)} m (HS ${num(p.hs, 0)})`, "value end") +
          hs95Mark() +
          // the outrun a: in the middle of the outrun
          label([(g.U[0] + g.end[0]) / 2, g.U[1]], 0, 16, `a ${num(p.a)} m`, "value") +
          zU();
      }
      if (level >= 2) {
        // The table: its length below it, α as an arc below the table (as γ);
        // s right of the edge: a second horizontal line at the start of the
        // landing hill and a dimension line between it and the n line.
        const tx = Number(X(g.T)), ty = Number(Y(g.T)), oy = Number(Y(g.O)), dx = tx + 34;
        // t above the table, a line to the middle of the table
        const mx = (tx + Number(X(g.E))) / 2, my = (ty + Number(Y(g.E))) / 2;
        details += `<path class="leader" d="M${mx.toFixed(1)},${(my - 3).toFixed(1)} L${(mx - 14).toFixed(1)},${(my - 20).toFixed(1)}"/>` +
          `<text class="value end" x="${(mx - 16).toFixed(1)}" y="${(my - 23).toFixed(1)}">t ${num(p.t, 2)} m</text>` +
          angle(g.T, p.alpha, "up", "α", true) +
          `<path class="help" d="M${tx},${oy} H${dx + 16}"/>` +
          `<path class="dimension" d="M${dx},${ty} V${oy} M${dx - 4},${ty} H${dx + 4} M${dx - 4},${oy} H${dx + 4}"/>` +
          `<text class="value start" x="${dx + 6}" y="${((ty + oy) / 2 + 4).toFixed(1)}">s ${num(p.s, 2)} m</text>`;
      }
      if (p.t * base * view.z >= 120 && p.beta0 !== undefined) {   // zoomed in: β0 at the start of the landing
        details += angle(g.O, p.beta0, "down", "β0");
      }
      box.innerHTML = `<svg viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" ` +
        `aria-label="Profile of the hill (to scale)"><path class="ground" d="${ground}"/>` +
        `<path class="line" d="${landing}"/><path class="line" d="${inrun}"/>` +
        `<path class="table" d="M${pt(g.E)} L${pt(g.T)}"/>` +
        (g.G ? `<path class="gates" d="M${pt(g.S)} L${pt(g.G)}"/>` : "") + details +
        mark(g.T, "T") + mark(g.P, "P") + mark(g.K, "K", "k") + mark(g.L, "L") + mark(g.U, "U") +
        // the name of the hill in the free space below the inrun (fixed while zooming)
        // in lines: the hill in black, its name and the certificate in grey
        (() => {
          const lines = (p.hill_lines || [p.hill_name || ""]).filter(Boolean);
          const size = full ? 22 : wide ? 18 : 13;
          const first = height - 12 - (lines.length - 1) * size * 1.25;
          return `<text class="hill-name" x="12" y="${first.toFixed(1)}">` + lines.map((line, i) =>
            `<tspan x="12"${i ? ` dy="1.25em" class="name-sub"` : ""}>${escapeHtml(line)}</tspan>`).join("") + "</text>";
        })() + "</svg>" +
        (view.z > 1 ? '<button class="zoom-reset" title="Back to the whole hill">1:1</button>'
          : `<span class="zoom-hint">zoom: mouse wheel · double click: ${full ? "back" : "full screen"}</span>`);
    };
    // Zoom around the mouse, move by dragging, double click: back.
    box.addEventListener("wheel", (event) => {
      event.preventDefault();
      const rect = box.getBoundingClientRect();
      const mx = event.clientX - rect.left, my = event.clientY - rect.top;
      const z = Math.min(12, Math.max(1, view.z * (event.deltaY < 0 ? 1.25 : 0.8)));
      view.x = mx - ((mx - view.x) * z) / view.z;
      view.y = my - ((my - view.y) * z) / view.z;
      view.z = z;
      if (z === 1) { view.x = 0; view.y = 0; }
      draw();
    }, { passive: false });
    let drag = null;
    box.addEventListener("pointerdown", (event) => {
      if (event.target.closest(".zoom-reset")) return;
      drag = { x: event.clientX - view.x, y: event.clientY - view.y };
      box.setPointerCapture(event.pointerId);
    });
    box.addEventListener("pointermove", (event) => {
      if (!drag || view.z === 1) return;
      view.x = event.clientX - drag.x;
      view.y = event.clientY - drag.y;
      draw();
    });
    box.addEventListener("pointerup", () => { drag = null; });
    // Double click: full screen like the charts (again or Escape: back); 1:1 resets the zoom.
    box.addEventListener("dblclick", () => { Object.assign(view, { z: 1, x: 0, y: 0 }); toggleMaximized(box); draw(); });
    box.addEventListener("click", (event) => {
      if (event.target.closest(".zoom-reset")) { Object.assign(view, { z: 1, x: 0, y: 0 }); draw(); }
    });
    box.redraw = draw;   // after Escape
    draw();
  });
}

// ---------- Info tab: timeline of the rounds ----------
const minutesOf = (hhmm) => { const [h, m] = (hhmm || "").split(":").map(Number); return h * 60 + m; };
const clock = (minutes) => `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

// Per day a bar for each round (competition green, others dark grey) on a
// time axis (the same scale on all days) and below it a short table.
function renderTimeline(workspace) {
  const rounds = state.comp.rounds;
  const section = document.createElement("section");
  section.className = "info-tab";
  const days = new Map();
  rounds.forEach((r) => { if (!days.has(r.date)) days.set(r.date, []); days.get(r.date).push(r); });
  const timed = (r) => r.times && r.times.start && r.times.end;
  // One axis for all days: from the full hour before the first start to the
  // one after the last end; positions in % (the width: columns 2-4, set by
  // syncInfoColumns).
  const all = rounds.filter(timed);
  const from = all.length ? Math.floor(Math.min(...all.map((r) => minutesOf(r.times.start))) / 60) * 60 : 0;
  const to = all.length ? Math.ceil(Math.max(...all.map((r) => minutesOf(r.times.end))) / 60) * 60 : 60;
  const pct = (minutes) => `${(((minutes - from) / Math.max(60, to - from)) * 100).toFixed(3)}%`;
  const count = (r, status) => r.jumps.filter((j) => j.status === status).length || "";
  // Tooltip of Falls, DNS, NPS, DSQ: who («Kramer J. SLO»), one per line.
  const byStatus = (r, status) => r.jumps.filter((j) => j.status === status);
  const who = (jumps) => jumps.map((j) => {
    // «HEROLA Ilkka» -> «HEROLA I.»: the surname (capitals) and the initial of the first name
    const words = (j.name_pdf || String(j.fis_code)).split(/\s+/);
    const surname = words.filter((w) => w === w.toUpperCase());
    const first = words.find((w) => w !== w.toUpperCase());
    return `Bib ${j.bib ?? "?"}  ${surname.join(" ")}${first ? ` ${first[0]}.` : ""} ${j.nsa || ""}`.trim();
  }).join("\n");
  // The gates of the whole competition: the same columns on all days.
  const allGates = [...new Set(rounds.flatMap((r) => r.jumps).filter((j) => !["DNS", "NPS"].includes(j.status))
    .map((j) => j.gate).filter((g) => g !== null && g !== undefined))].sort((a, b) => a - b);
  // Track temperature 0 in every round: not measured (most PDFs below the World Cup).
  const noTrack = rounds.every((r) => !r.times || !r.times.temp_track);
  const html = [...days.entries()].map(([day, list]) => {
    let bars = "";
    if (list.some(timed)) {
      const ticks = [];
      for (let t = from; t <= to; t += 30) {
        ticks.push(`<span class="tick${t % 60 ? "" : " hour"}" style="left:${pct(t)}">${t % 60 ? "" : clock(t)}</span>`);
      }
      const items = list.filter(timed).map((r) => {
        const start = minutesOf(r.times.start), end = minutesOf(r.times.end);
        const jumps = r.jumps.length - (count(r, "DNS") || 0) - (count(r, "NPS") || 0);
        const place = `left:${pct(start)};width:calc(${pct(end)} - ${pct(start)})`;
        return `<div class="tl-jumps" style="${place}">${jumps} Jumps</div>` +
          `<div class="tl-bar ${{ W: "comp", Q: "qual", T: "training" }[r.round_type] || "trial"}" style="${place}" title="${r.tab} ` +
          `${escapeHtml(r.label)} ${r.times.start} – ${r.times.end}"><b>${r.tab}</b><span> ${escapeHtml(r.label)}</span></div>`;
      }).join("");
      bars = `<div class="tl-track">${ticks.join("")}${items}</div>`;
    }
    const rows = list.map((r) => {
      const t = r.times || {};
      const degrees = (v) => (v === null || v === undefined ? "" : `${Number(v).toFixed(Number.isInteger(v) ? 0 : 1)}°`);
      const jumps = r.jumps.length - (count(r, "DNS") || 0) - (count(r, "NPS") || 0);
      // Wind (m/s), gates and falls from the jumps of the round.
      const jumped = r.jumps.filter((j) => !["DNS", "NPS"].includes(j.status));
      const winds = jumped.map((j) => j.wind).filter((v) => v !== null && v !== undefined);
      const wind = (v) => (winds.length ? v.toFixed(2) : "");
      // Per gate: the jumpers of the round from it, a column for the share (full height: all).
      const withGate = jumped.filter((j) => j.gate !== null && j.gate !== undefined);
      const gateCells = allGates.map((g, i) => {
        const n = withGate.filter((j) => j.gate === g).length;
        const share = withGate.length ? (100 * n) / withGate.length : 0;
        return [n ? `<i style="height:${share.toFixed(1)}%"></i><span>${n}</span>` : "",
          `gate${i === allGates.length - 1 ? " line" : ""}`];
      });
      const falls = jumped.filter((j) => j.fall).length || "";
      const cells = [
        [`<b>${r.tab}</b>`], [escapeHtml(r.label)],
        [t.start ? `${t.start} – ${t.end || ""}` : "", "center line"],
        [degrees(t.temp_air), "num"], [noTrack ? "" : degrees(t.temp_track), "num"],
        [t.humidity === null || t.humidity === undefined ? "" : Math.round(t.humidity), "num"],
        [escapeHtml(t.weather || ""), "line"],
        [wind(Math.min(...winds)), "num"], [wind(winds.reduce((a, b) => a + b, 0) / (winds.length || 1)), "num"],
        [wind(Math.max(...winds)), "num line"],
        ...gateCells,
        [r.jumps.length || "", "num"], [jumps || "", "num"], [falls, "num line", who(jumped.filter((j) => j.fall))],
        [count(r, "DNS"), "num", who(byStatus(r, "DNS"))], [count(r, "NPS"), "num", who(byStatus(r, "NPS"))],
        [count(r, "DSQ"), "num", who(byStatus(r, "DSQ"))],
      ];
      return `<tr>${cells.map(([html, cls = "", title]) =>
        `<td class="${cls}${title && html ? " who" : ""}"${title && html ? ` title="${escapeHtml(title).replace(/\n/g, "&#10;")}"` : ""}>${html}</td>`)
        .join("")}</tr>`;
    }).join("");
    const head = [["", ""], ["", ""], ["Time", "center line"], ["Air", "num"], ["Track", "num"], ["%", "num"],
      ["Weather", "line"], ["min", "num"], ["Ø", "num"], ["max", "num line"],
      ...allGates.map((g, i) => [String(g), `gate${i === allGates.length - 1 ? " line" : ""}`]),
      ["SL", "num", "Athletes in the start list"], ["Jumps", "num"], ["Falls", "num line"],
      ["DNS", "num"], ["NPS", "num"], ["DSQ", "num"]];
    const table = `<table class="info-table timeline-table"><thead>` +
      `<tr class="group"><th colspan="2"></th><th class="line"></th><th colspan="2" class="center">Temp °C</th>` +
      `<th class="num" title="Humidity">Hum.</th><th class="line"></th><th colspan="3" class="center line">Wind m/s</th>` +
      (allGates.length ? `<th colspan="${allGates.length}" class="center line">Gates</th>` : "") +
      `<th colspan="3" class="line"></th><th colspan="3"></th></tr>` +
      `<tr>${head.map(([text, cls, title]) => `<th class="${cls}"${title ? ` title="${title}"` : ""}>${text}</th>`).join("")}` +
      `</tr></thead><tbody>${rows}</tbody></table>`;
    return `<div class="tl-day"><div class="tl-date"><b>${weekdayDate(day)}</b></div>${bars}${table}</div>`;
  }).join("");
  section.innerHTML = `<div class="info-block"><div class="info-title">Timeline</div><div class="timeline">${html}` +
    (rounds.some(timed) ? "" : '<p class="dialog-note">No times of the rounds (sheet Daten of the result PDFs).</p>') +
    "</div></div>";
  workspace.append(section);
}

// Info tab: timeline, equipment control, hill data.
function renderInfoTab(workspace) {
  const page = document.createElement("div");   // scrolls sideways in a narrow window
  page.className = "info-page";
  workspace.append(page);
  for (const [key, , render] of INFO_BLOCKS) {
    const before = page.children.length;
    render(page);
    [...page.children].slice(before).forEach((el, i) => {
      el.dataset.block = key;
      if (i === 0) infoStar(el, `info.${key}`);
    });
  }
  syncInfoColumns(page);
  initProfiles(page);
  if (!state.regulations && !state.regulationsLoading) { state.regulationsLoading = true; loadRegulations(); }
}

// The blocks of Overview: key, name (My charts), how drawn.
const INFO_BLOCKS = [["result", "Result", (page) => renderResultBlock(page)],
                     ["short", "Short", (page) => renderShort(page)],
                     ["timeline", "Timeline", (page) => renderTimeline(page)],
                     ["equipment", "Equipment control", (page) => renderEquipmentControl(page)],
                     ["fairness", "Fairness", (page) => renderFairness(page)],
                     ["hill", "Hill data", (page) => renderHillData(page)]];

// ☆ in the title of a block of Overview: the block into My charts.
function infoStar(section, id) {
  const title = section.querySelector(".info-title, .fair-title");
  if (!title) return;
  const on = state.myCharts.items.includes(id);
  const star = document.createElement("button");
  star.className = `info-star${on ? " on" : ""}`;
  star.dataset.starId = id;
  star.textContent = on ? "\u2605" : "\u2606";
  star.title = on ? "In My charts (click: remove)" : "Add this block to My charts";
  star.addEventListener("click", (event) => { event.stopPropagation(); toggleMyChart(id); });
  title.append(star);
}

// A block of Overview alone (My charts): its own page, columns as in Overview.
function renderInfoBlock(workspace, key) {
  const page = document.createElement("div");
  page.className = "info-page";
  workspace.append(page);
  INFO_BLOCKS.find(([k]) => k === key)[2](page);
  syncInfoColumns(page);
  initProfiles(page);
}

// Short (Overview, at the top): the event in a few numbers; on the right the wind and
// the gates (range, then comp / real as in Fairness, all rounds).
// Men · Women · Mixed, with «Team» / «Super Team» only for a team competition (bibs «7-2»; two per team: Super Team);
// individual and team codices in one folder: «Men + Super Team»
const TEAM_BIB = /^\d+-\d+$/;
function shortKind(comp) {
  const gender = ({ M: "Men", W: "Women", A: "Mixed" })[comp.gender] || "";
  const finals = comp.rounds.filter((r) => r.round_type === "W");
  const teamBib = (j) => TEAM_BIB.test(String(j.bib || ""));
  const team = finals.filter((r) => r.jumps.some(teamBib));
  if (!team.length) return gender;
  const perTeam = Math.max(...team.flatMap((r) => r.jumps.filter(teamBib).map((j) => Number(String(j.bib).split("-")[1]))));
  const kind = perTeam <= 2 ? "Super Team" : "Team";
  return team.length < finals.length ? `${gender} + ${kind}` : `${gender} ${kind}`;
}

function renderShort(page) {
  const comp = state.comp;
  const jumps = comp.rounds.flatMap((r) => r.jumps);
  // as the timeline and the equipment control: without DNS and NPS
  const jumped = jumps.filter((j) => !["DNS", "NPS"].includes(j.status));
  const status = (s) => jumps.filter((j) => j.status === s);
  const [nps, dsq] = [status("NPS"), status("DSQ")];
  const names = [...nps, ...dsq].map((j) => `${j.status}  ${j.name_pdf || j.fis_code} ${j.nsa || ""}`.trim()).join("\n");
  const reports = comp.equipment || [];
  const nations = aggregateNations(reports.map(nationsOf));   // the total of «Aggregate»
  const sum = (key) => nations.reduce((n, x) => n + (x[key] || 0), 0);
  const [controls, checked] = [sum("controls"), sum("jumps")];
  const range = (key) => {
    const values = jumped.map((j) => j[key]).filter((v) => v !== null && v !== undefined);
    return values.length ? [Math.min(...values), Math.max(...values)] : null;
  };
  const [wind, gates] = [range("wind"), range("gate")];
  const L = (html) => [html, "lab"];
  const none = '<span class="muted">–</span>';
  // the nations with their jumpers (tooltip), the most first
  const nsas = new Map();
  jumped.forEach((j) => {
    const nsa = j.country || j.nsa;
    if (nsa) nsas.set(nsa, (nsas.get(nsa) || new Set()).add(j.fis_code));
  });
  const perNation = [...nsas].sort((a, b) => b[1].size - a[1].size || a[0].localeCompare(b[0]));
  // coach requests of the qualification and the competition: successful (distance at least HS 95 %) / all
  const coach = comp.rounds.filter((r) => ["Q", "W"].includes(r.round_type))
    .flatMap((r) => r.jumps.filter((j) => j.coach_gate && !["DNS", "NPS"].includes(j.status)).map((j) => ({ ...j, tab: r.tab })));
  const success = coach.filter((j) => j.coach_success === true).length;
  const known = coach.some((j) => j.coach_success === true || j.coach_success === false);
  const coachNames = coach.map((j) => `${j.coach_success === true ? "✓" : j.coach_success === false ? "✗" : "?"}  ${j.tab} ` +
    `${j.name_pdf || j.fis_code} ${j.nsa || ""} · gate ${j.gate ?? "?"} (${j.gate_jury ?? "?"}) · ${j.distance ?? "–"} m`).join("\n");
  const left = [
    [[`<b>${escapeHtml(`${comp.place} ${comp.hill_label || ""} ${comp.category || ""} ${shortKind(comp)}`.trim())}</b>`, "", 2]],
    [L('Field strength <small>SJP points for the win</small>'), ['<span class="short-golf muted">…</span>']],
    [L("Jumpers / Jumps"), [`${new Set(jumped.map((j) => j.fis_code)).size} / ${jumped.length}`]],
    [L("Nations"), [`<span title="${escapeHtml(perNation.map(([nsa, set]) => `${nsa} ${set.size}`).join("\n"))}">${perNation.length}</span>`]],
    [L("Coach requests successful"), [`<span title="${escapeHtml(coachNames)}">${coach.length && !known ? "?" : success} / ${coach.length}</span>` +
      (known ? ` <b>${Math.round((100 * success) / coach.length)}%</b>` : "")]],
    [L("Equipment control"), [reports.length ? `${controls} / ${checked}` +
      (checked ? ` <b>${Math.round((100 * controls) / checked)}%</b>` : "") : '<span class="muted">no EQCR</span>']],
    [L("NPS / DSQ"), [`<span title="${escapeHtml(names)}"${names ? ' class="red"' : ""}>${nps.length} / ${dsq.length}</span>`]],
  ];
  const data = fairData(comp, comp.rounds);
  const factors = data.error ? [] : fairFactors(data, true);
  const factor = (i, label) => (factors[i] ? [[L(`${label} <small>${factors[i].unit}</small>`), [factors[i].html]]] : []);
  // column 3 the wind, column 4 the gate; each factor with its metres below,
  // a fine line between the groups (sep)
  const effects = shortEffects(comp, data);
  const sep = (rows) => rows.map((row, i) => (i ? row : row.map(([html, cls = "", span]) => [html, `${cls} sep`, span])));
  const windCol = [
    [L("Wind"), [wind ? `${signedText(wind[0], 2)} to ${signedText(wind[1], 2)} m/s` : none]],
    ...factor(0, "Headwind"), ...effects.head,
    ...sep([...factor(1, "Tailwind"), ...effects.tail]),
    ...(data.error ? [[L("comp / real"), [`<span class="muted">${escapeHtml(data.error)}</span>`]]] : []),
  ];
  const gateCol = [
    [L("Gates"), [gates ? (gates[0] === gates[1] ? `${gates[0]}` : `${gates[0]} to ${gates[1]}`) : none]],
    ...factor(2, "Gate"),
    ...effects.speed,
    ...effects.judges,
  ];
  const section = document.createElement("section");
  section.className = "info-tab";
  section.innerHTML = infoBlock("Short", [left, windCol, gateCol], { names: ["short-main", "short-conditions", "short-conditions"] });
  // the rows with bars are higher: no empty rows below them
  if (factors.length) section.querySelectorAll(".short-conditions tr").forEach((tr) => { if (!tr.textContent) tr.remove(); });
  page.append(section);
  shortGolf(section.querySelector(".short-golf"), comp);
}

// Short: what one m/s and one gate bring, in metres (2026-12-17). Wind and gate:
// the real slopes of Fairness (the other taken out; tailwind per m/s of tailwind);
// speed: the gate trend of the competition (speed_slope, as «Speed ± gate trend»);
// distance per km/h: distance per gate ÷ speed per gate (the speed a gate gives).
function shortEffects(comp, data) {
  const L = (html) => [html, "lab"];
  const has = (v) => v !== null && v !== undefined && Number.isFinite(v);
  const line = (label, value, title) => [[L(`Distance <small>${label}</small>`), [`<span title="${title}">${value}</span>`]]];
  const w = !data.error && data.wind;
  const speed = comp.speed_slope;
  const metres = !data.error && data.gate && data.gateM !== null ? data.gate.slope : null;
  const out = { head: [], tail: [], gate: [], speed: [], judges: [] };
  if (w && has(w.b[1])) out.head = line("per m/s headwind", `${signedText(w.b[1], 1)} m`, "The real headwind slope of Fairness in metres (gate taken out)");
  if (w && data.withTail && has(w.b[2])) out.tail = line("per m/s tailwind", `${signedText(-w.b[2], 1)} m`, "The real tailwind slope of Fairness in metres (gate taken out)");
  if (has(metres)) out.gate = line("per gate", `${signedText(metres, 1)} m`, "The real gate slope of Fairness in metres (wind taken out)");
  out.speed.push(...out.gate);   // distance and speed of a gate, then their ratio
  if (has(speed)) {
    out.speed.push([L("Speed <small>per gate</small>"), [`<span title="Median speed of each gate per round, the slope between two gates, their weighted median (all rounds)">${signedText(speed, 2)} km/h</span>`]]);
    if (has(metres) && Math.abs(speed) >= 0.05) {
      out.speed.push(...line("per km/h", `${signedText(metres / speed, 1)} m`, "Distance per gate ÷ speed per gate: the metres of the speed a gate gives"));
    }
  }
  // judge points per metre of distance (2026-12-18): within each round (its level taken out), all judged rounds
  // together; in metres: ÷ the meter value of the hill (what a metre more brings in style, as distance)
  const judged = judgesPerMetre(comp);
  if (judged) {
    const meter = (comp.pdf_hill || {}).meter_value ?? (comp.hill || {}).pts_per_m;
    const inMetres = meter ? ` <small>(${(judged.b / meter).toFixed(2)} m/m)</small>` : "";
    out.judges.push([L("Judge points <small>per m</small>"), [`<span title="Slope of the judge points (sum of the 3 counted) over the distance, within each round, ${judged.n} judged jumps in ${judged.rounds} round${judged.rounds > 1 ? "s" : ""}${meter ? `; in metres ÷ ${meter} pts/m` : ""}">${judged.b.toFixed(2)} pts/m${inMetres}</span>`]]);
  }
  return out;
}

// Judge points over the distance: least squares within each round (pooled), rounds with at least 10 judged jumps
function judgesPerMetre(comp) {
  let sxy = 0, sxx = 0, n = 0, rounds = 0;
  for (const r of comp.rounds) {
    const points = r.jumps.filter((j) => !["DNS", "NPS"].includes(j.status) && j.jpts != null && j.distance != null);
    if (points.length < 10) continue;
    const mx = points.reduce((a, j) => a + j.distance, 0) / points.length;
    const my = points.reduce((a, j) => a + j.jpts, 0) / points.length;
    const xx = points.reduce((a, j) => a + (j.distance - mx) ** 2, 0);
    if (xx / points.length < 1) continue;   // (almost) the same distance for all
    sxx += xx;
    sxy += points.reduce((a, j) => a + (j.distance - mx) * (j.jpts - my), 0);
    n += points.length;
    rounds += 1;
  }
  return sxx ? { b: sxy / sxx, n, rounds } : null;
}

// The field strength of the event (golf.field_strengths): the SJP points for the win (100: the best 30 of the
// world all start), per individual competition; provisional from the start list of the training, final from the
// one of the qualification, without one of the 1st round. Hover (touch: a tap) on the row: the points of every rank.
// SJP: the points of one competition; SJP52: their sum over 52 weeks, the list.
const FIELD_SOURCES = { T: "Provisional: start list of the training", Q: "Final: start list of the qualification",
  R1: "Final: start list of the 1st round" };
const GOLF_EVENTS = new Map();   // comp_id -> the request
async function shortGolf(element, comp) {
  let data = null;
  if (["M", "W"].includes(comp.gender)) {
    if (!GOLF_EVENTS.has(comp.comp_id)) {
      GOLF_EVENTS.set(comp.comp_id, getJson(`/api/ranking?gender=${comp.gender}&list=golf&part=events&comp=${comp.comp_id}`));
    }
    try { data = await GOLF_EVENTS.get(comp.comp_id); } catch { GOLF_EVENTS.delete(comp.comp_id); }
  }
  const events = data ? data.events : [];
  if (!events.length) {
    element.textContent = "–";
    element.title = "No field strength: only individual competitions of WC, GP, COC, FC and AC with a rated field";
    return;
  }
  // several competitions: each with its weekday («Sa 98.5 · So 100.0»)
  element.classList.remove("muted");
  element.innerHTML = events.map((e) => (events.length > 1 ? `${weekdayDate(e.date).slice(0, 2)} ` : "") +
    `<b>${e.winner.toFixed(1)}</b>`).join(" · ") + (events[0].provisional ? " <small>provisional</small>" : "");
  const row = element.closest("tr, li");   // Overview › Short, Event › Team
  row.classList.add("field-row");
  row.addEventListener("pointerenter", (event) => { if (event.pointerType === "mouse") fieldTip(row, events, data.rules); });
  row.addEventListener("pointerleave", (event) => { if (event.pointerType === "mouse") closeFieldTip(); });
  row.addEventListener("click", () => (document.querySelector(".field-tip") ? closeFieldTip() : fieldTip(row, events, data.rules)));
}

const closeFieldTip = () => document.querySelector(".field-tip")?.remove();
document.addEventListener("click", (event) => { if (!event.target.closest(".field-row")) closeFieldTip(); });

function fieldTip(row, events, rules) {
  closeFieldTip();
  const last = Math.max(...events.map((e) => e.points.length));
  const blocks = phone() ? 3 : 4, high = Math.ceil(last / blocks);
  const several = events.length > 1;
  const names = events.map((e) => (several ? weekdayDate(e.date).slice(0, 2) : "SJP"));
  const range = (n) => [...Array(n).keys()];
  const head = range(blocks).map(() => `<th>Rank</th>${names.map((n) => `<th>${n}</th>`).join("")}`).join("");
  const body = range(high).map((i) => `<tr>${range(blocks).map((b) => {
    const rank = b * high + i + 1;
    return rank > last ? `<td colspan="${1 + events.length}"></td>`
      : `<td class="rank">${rank}.</td>${events.map((e) => `<td><b>${e.points[rank - 1] || 0}</b></td>`).join("")}`;
  }).join("")}</tr>`).join("");
  const notes = events.map((e) => `<p>${several ? `<b>${weekdayDate(e.date)}</b> ` : ""}` +
    `<span>${FIELD_SOURCES[e.source]}</span>, <span>${e.starters} starters</span><br>` +
    `<span>Mean SJELO of the best ${e.rated} starters: ${e.field}</span> · <span>best ${e.rated} of the world: ${e.world}</span><br>` +
    `<span>SJELO list of ${longDate(e.elo_date)}</span></p>`).join("");
  const box = document.createElement("div");
  box.className = "field-tip";
  box.innerHTML = `<h4>SJP points for the SJP52 list per rank</h4><table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>${notes}` +
    `<p class="muted">100 points for the win: the best ${rules.field} of the world all start</p>`;
  document.body.append(box);
  I18N.now(box);
  // below the row, above it where there is no room
  const at = row.getBoundingClientRect(), size = box.getBoundingClientRect();
  const wide = document.documentElement.clientWidth, tall = window.innerHeight;
  box.style.left = `${Math.max(6, Math.min(at.left, wide - size.width - 6))}px`;
  box.style.top = `${Math.max(6, at.bottom + 6 + size.height <= tall - 6 ? at.bottom + 6 : tall - size.height - 6)}px`;
}

// Fairness (Info): one row each for headwind, tailwind and gate: the values
// with an explanation and an example, then the chart (all rounds).
function renderFairness(page) {
  const comp = state.comp;
  const data = fairData(comp, comp.rounds);
  const section = document.createElement("section");
  section.className = "info-tab";
  page.append(section);
  if (data.error) {
    section.innerHTML = `<div class="info-block"><div class="info-title">Fairness</div>` +
      `<p class="dialog-note">${escapeHtml(data.error)}.</p></div>`;
    return;
  }
  const w = data.wind;
  const windAll = stepRange(data.list.map((e) => e.j.wind), 0.5);
  const [head, tail, gate] = fairFactors(data);

  const rows = [
    { ...head, body: head.html,
      chart: (el, colorOf) => fairWindChart(el, data, colorOf, { yOf: (e) => data.dgOf(e.j) - e.base, yName: "D+G − median [m]",
        fit: w, compare: true, title: "Headwind", range: windAll, view: [0, windAll[1]], size: 6 }) },
    { ...tail, body: tail.html,
      chart: (el, colorOf) => fairWindChart(el, data, colorOf, { yOf: (e) => data.dgOf(e.j) - e.base, yName: "D+G − median [m]",
        fit: w, compare: true, title: "Tailwind", range: windAll, view: [windAll[0], 0], size: 6 }) },
    { ...gate, body: gate.html,
      chart: (el, colorOf) => fairGateChart(el, data, colorOf, { title: "Gate", size: 6, yName: "D+W − median [m]" }) },
    { name: "Check", unit: "DGW over wind", body: fairCheck(data),
      chart: (el, colorOf) => fairWindChart(el, data, colorOf, { yOf: (e) => data.dgwOf(e.j) - e.base,
        yName: "DGW − median [m]", fit: data.check, compare: false, title: "Check: DGW over wind (fair: flat)",
        range: windAll, size: 6 }) },
  ];
  section.innerHTML = '<div class="fair-grid">' + rows.map((row, i) =>
    `<div class="fair-title">${i === 0 ? "Fairness" : ""}</div>` +
    `<div class="fair-name${i ? " sep" : ""}">${row.name} <small>${row.unit}</small></div>` +
    `<div class="fair-body${i ? " sep" : ""}">${row.body}</div>` +
    `<div class="fair-chart-cell${i ? " sep" : ""}"><div class="fair-chart"></div></div>`).join("") +
    '<div></div><div class="fair-foot" style="grid-column: 2 / 5">' +
    `${data.list.length} jumps of ${data.jumpers} jumpers with at least 3 jumps, ${data.used.length} rounds. ` +
    'real: what it costs in metres, each jump against the median DGW of the same jumper (D+G: distance and gate ' +
    'metres without the wind; gate: distance and wind metres) · ± : standard error · diff + : under-compensated ' +
    '(orange: the points make up for less than it costs), diff − : over-compensated (violet) · dashed: compensation, ' +
    'blue: measured</div></div>';
  const colorOf = fairColors(comp);
  section.querySelectorAll(".fair-chart").forEach((el, i) => rows[i].chart(el, colorOf));
}

// The check of Fairness as a chart of its own (Wind and DGW · Compare rounds):
// the DGW of each jump against the median DGW of the same jumper over the
// wind, all rounds; flat = fair. Not per round: it needs 3 jumps per jumper.
function renderFairCheckSection(workspace) {
  const comp = state.comp;
  const rounds = comp.rounds.filter((r) => !state.hiddenRounds.has(r.tab));
  const data = fairData(comp, rounds);
  const section = document.createElement("section");
  section.className = "round-row";
  section.innerHTML = '<div class="round-title">Check: DGW over wind<span>fair: flat · each jump against the median ' +
    "DGW of the same jumper (at least 3 jumps), all rounds shown · colour: round</span></div>";
  workspace.append(section);
  if (data.error) {
    section.insertAdjacentHTML("beforeend", `<p class="placeholder">${escapeHtml(data.error)}.</p>`);
    return;
  }
  section.insertAdjacentHTML("beforeend", `<div class="fair-check-row"><div class="fair-check-text">${fairCheck(data)}` +
    `<p class="muted">${data.list.length} jumps of ${data.jumpers} jumpers, ${data.used.length} rounds</p></div>` +
    '<div class="chart fair-check-chart"></div></div>');
  const element = section.querySelector(".fair-check-chart");
  element.style.width = `${Math.min(1000, Math.max(480, workspace.clientWidth - 32 - 380))}px`;
  element.style.height = `${Math.max(320, Math.min(520, workspace.clientHeight - TITLE_HEIGHT - 40))}px`;
  const windAll = stepRange(data.list.map((e) => e.j.wind), 0.5);
  fairWindChart(element, data, fairColors(comp), { yOf: (e) => data.dgwOf(e.j) - e.base, yName: "DGW − median [m]",
    fit: data.check, compare: false, title: "Check: DGW over wind (fair: flat)", range: windAll, size: 8 });
}

// ---------- My charts: the favourite charts as a report ----------
// Items: ids of charts per round («wind.round.dg-wind», «gate.round.speed»)
// or of whole views («dgw.compare»). Kept on the server per login
// (/api/prefs «mycharts»), without a login in the browser.
const MY_KEY = "sie.mycharts";
const STAR_PATH = "path://M12,2 L14.9,8.6 L22,9.3 L16.6,14 L18.2,21 L12,17.3 L5.8,21 L7.4,14 L2,9.3 L9.1,8.6 Z";
const KEY_NAMES = { order: "Start order", wind: "Wind", distance: "Distance", dg: "D+G", dw: "D±W", dgw: "DGW", speed: "Speed",
                    tas: "TAS", jpts: "Judges", rpts: "Round points", nsa: "NSA", year: "Year of birth", ski: "Ski brand" };

async function loadMyCharts() {
  let prefs = null;
  try { prefs = (await getJson("/api/prefs")).prefs; } catch { prefs = null; }
  state.myStored = prefs ? "server" : "browser";
  if (prefs && prefs.myteam) state.myTeam = cleanMyTeam(prefs.myteam);
  let saved = prefs ? prefs.mycharts : null;
  if (!prefs) {
    try { saved = JSON.parse(localStorage.getItem(MY_KEY) || "null"); } catch { saved = null; }
  }
  if (saved && Array.isArray(saved.items)) {
    const items = saved.items.filter((id) => typeof id === "string").map((id) => (id === "fair" ? "info.fairness" : id));
    const jumper = saved.jumper && Array.isArray(saved.jumper.items) ? saved.jumper : {};
    state.myCharts = { items: [...new Set(items)], rounds: myRoundTypes(saved.rounds),
                       start: saved.start || "last",
                       jumper: { items: [...new Set((jumper.items || []).filter((id) => typeof id === "string"))],
                                 start: jumper.start || "last" } };
  }
}

async function saveMyCharts() {
  if (state.myStored === "server") {
    try {
      await getJson("/api/prefs", { method: "POST", headers: { "Content-Type": "application/json" },
                                    body: JSON.stringify({ key: "mycharts", value: state.myCharts }) });
      return;
    } catch (error) {
      toast(`My charts could not be saved on the server: ${error.message}`);
    }
  }
  localStorage.setItem(MY_KEY, JSON.stringify(state.myCharts));
}

function toggleMyChart(id) {
  const items = state.myCharts.items;
  const at = items.indexOf(id);
  if (at >= 0) items.splice(at, 1); else items.push(id);
  saveMyCharts();
  toast(at >= 0 ? "Removed from My charts" : "Added to My charts");
  // the stars of the charts with this id, the bar
  document.querySelectorAll(`[data-chart-id="${CSS.escape(id)}"]`).forEach((element) => {
    const chart = echarts.getInstanceByDom(element);
    if (chart) chart.setOption({ toolbox: { feature: { myStar: starFeature(id) } } });
  });
  document.querySelectorAll(`.info-star[data-star-id="${CSS.escape(id)}"]`).forEach((star) => {
    const on = state.myCharts.items.includes(id);
    star.classList.toggle("on", on);
    star.textContent = on ? "\u2605" : "\u2606";
    star.title = on ? "In My charts (click: remove)" : "Add this block to My charts";
  });
  renderSubtabs();
}

function starFeature(id) {
  const on = state.myCharts.items.includes(id);
  return { show: true, title: on ? "In My charts (click: remove)" : "Add to My charts", icon: STAR_PATH,
           iconStyle: { color: on ? "#f2b400" : "rgba(0,0,0,0)", borderColor: on ? "#b07d00" : "#666" },
           onclick: () => toggleMyChart(id) };
}

// The round types of My charts, saved as letters of "TPQW" (also for a new competition);
// saved before 2026-12-16: "all" or "comp".
function myRoundTypes(saved) {
  if (saved === "comp") return "W";
  return [..."TPQW"].filter((t) => String(saved || "").includes(t)).join("") || "TPQW";
}
function applyMyRounds() {
  if (!state.comp) return;
  const off = (r) => "TPQW".includes(r.round_type) && !state.myCharts.rounds.includes(r.round_type);
  const hidden = state.comp.rounds.filter(off);
  // a competition with none of the chosen types: all rounds instead of an empty page
  state.hiddenRounds = new Set(hidden.length < state.comp.rounds.length ? hidden.map((r) => r.tab) : []);
}
// T, P, Q, C in the title bar on My charts: the type on / off, saved; one stays on.
function toggleMyType(type) {
  const of = state.comp.rounds.filter((r) => r.round_type === type);
  const on = of.some((r) => !state.hiddenRounds.has(r.tab));
  if (on && !state.comp.rounds.some((r) => r.round_type !== type && !state.hiddenRounds.has(r.tab))) return;
  of.forEach((r) => (on ? state.hiddenRounds.add(r.tab) : state.hiddenRounds.delete(r.tab)));
  // saved as the buttons stand; a type this competition does not have keeps its choice
  state.myCharts.rounds = [..."TPQW"].filter((t) => {
    const rounds = state.comp.rounds.filter((r) => r.round_type === t);
    return rounds.length ? rounds.some((r) => !state.hiddenRounds.has(r.tab)) : state.myCharts.rounds.includes(t);
  }).join("");
  saveMyCharts();
  renderWorkspace();
}

// What an item is: { kind: "round", view, x, y, options, title } (a chart per
// round) or { kind: "view", view, title } (a whole view); null: unknown id.
function myItem(id) {
  const info = INFO_BLOCKS.find(([key]) => `info.${key}` === id);
  if (info) return { kind: "info", view: "info", block: info[0], title: info[1], options: {} };
  if (WHOLE_VIEWS.has(id)) {
    const section = sectionOf(id);
    const what = (SECTIONS.find(([k]) => k === section) || [, section])[1];
    const how = id.includes(".") ? ((VIEW_NAMES.find(([v]) => `${section}.${v}` === id)
      || FIELD_VIEWS.find(([k]) => k === id) || [, ""])[1]) : "";
    return { kind: "view", view: id, title: how ? `${what} · ${how}` : what };
  }
  const gate = GATE_CHARTS.find(([which]) => `gate.round.${which}` === id);
  if (gate) return { kind: "gate", view: "gate.round", which: gate[0], title: gate[1], options: { all: gate[0] === "speed" } };
  const field1 = FIELD1_CHARTS.find(([which]) => `field.all.${which}` === id);
  if (field1) return { kind: "field1", view: "field.all", which: field1[0], title: `Field · ${field1[1]}`, options: {} };
  const field = FIELD2_CHARTS.find(([which]) => `field.round.${which}` === id);
  if (field) return { kind: "field", view: "field.round", which: field[0], title: field[1], options: {} };
  for (const [view, specs] of Object.entries(TAB_CHARTS)) {
    for (const [x, y, options = {}] of specs) {
      if (`${view}.${x}-${y}` !== id) continue;
      const title = x === "group" ? `Speed ± trend × ${KEY_NAMES[y]}` : x === "points" ? "Wind × Distance (points lines)"
        : `${KEY_NAMES[x] || x} × ${KEY_NAMES[y] || y}`;
      return { kind: "round", view, x, y, options, title };
    }
  }
  return null;
}

function renderMyCharts(workspace) {
  if (state.myObserver) state.myObserver.disconnect();
  const items = state.myCharts.items.map((id) => [id, myItem(id)]).filter(([, item]) => item);
  if (state.myEdit) { renderMyEdit(workspace, items); return; }
  if (!items.length) {
    workspace.innerHTML = '<p class="placeholder">No charts yet. Choose a view and click ☆ in a chart ' +
      '(charts per round) or ☆ My charts in the bar above (whole views); they come here in that order, ' +
      'for every event.</p>';
    return;
  }
  if (items.some(([, item]) => item.kind !== "view")) legend(workspace, competitionGates(), "trend");
  chartSize();
  const rounds = state.comp.rounds.filter((r) => !state.hiddenRounds.has(r.tab));
  const all = state.comp.rounds.flatMap(jumpedOf);
  let lines = null;
  let gateCtx = null;
  // drawn when scrolled into view (a report has many charts)
  state.myObserver = new IntersectionObserver((entries) => entries.forEach((entry) => {
    if (!entry.isIntersecting || entry.target.dataset.drawn) return;
    entry.target.dataset.drawn = "1";
    state.myObserver.unobserve(entry.target);
    entry.target.draw();
  }), { rootMargin: "400px 0px" });
  items.forEach(([id, item], index) => {
    const block = document.createElement("section");
    block.className = "my-item";
    block.innerHTML = `<div class="my-title"><b>${index + 1}. ${escapeHtml(item.title)}</b>` +
      `<a href="#" class="my-open" title="Open the view">${item.kind === "view" ? "open"
        : item.kind === "info" ? "Overview" : escapeHtml(myViewName(item.view))} ›</a></div>` +
      '<div class="my-body"></div>';
    block.querySelector(".my-open").addEventListener("click", (event) => {
      event.preventDefault();
      goTo(item.view);
      state.myBack = { view: state.tab, index };   // «‹ Back to My charts»: to this chart
      if (item.kind === "info") {   // Overview: to the block
        const target = $("#workspace").querySelector(`[data-block="${item.block}"]`);
        if (target) target.scrollIntoView({ block: "start" });
      }
      renderSubtabs();
    });
    const body = block.querySelector(".my-body");
    block.draw = () => {
      if (item.kind === "view") { VIEWS[item.view](body); return; }
      if (item.kind === "field1") { renderField1(body, item.which); return; }
      if (item.kind === "info") { renderInfoBlock(body, item.block); return; }
      if (item.kind === "round" && item.x === "points" && !lines) lines = pointsLines(all);
      if (item.kind === "gate" && !gateCtx) gateCtx = gateContext();
      body.classList.add("my-row");
      let shown = rounds;
      if (item.view.startsWith("judges")) shown = shown.filter((r) => jumpedOf(r).some((j) => j.jpts !== null));
      let fieldCtx = null;
      if (item.kind === "field") {
        shown = shown.filter((r) => jumpedOf(r).some(hasDgw));
        if (shown.length) fieldCtx = field2Context(shown);
      }
      if (item.options.all && shown.length > 1) {
        const cell = myCell(body, `All rounds · n ${shown.flatMap(jumpedOf).length}`, true, id);
        const withValue = state.comp.rounds.filter((r) => jumpedOf(r).length);
        cell.previousElementSibling.insertAdjacentHTML("beforeend", '<span class="my-keys">' + shown.map((r) =>
          `<i style="background:${ROUND_COLORS[withValue.indexOf(r) % ROUND_COLORS.length]}"></i>${escapeHtml(r.tab)}`).join(" ") +
          "</span>");
        drawAllRounds(cell, shown, all, item);
        body.insertAdjacentHTML("beforeend", '<div class="my-sep"></div>');
      }
      for (const round of shown) {
        const cell = myCell(body, `${round.tab} ${round.label}`, false, id, round);
        if (item.kind === "gate") drawGateChart(cell, round, item.which, gateCtx);
        else if (item.kind === "field") drawField2(cell, fieldCtx.data.find((d) => d.r === round), item.which, fieldCtx);
        else drawRoundChart(cell, round, jumpedOf(round), all, item.x, item.y, item.options, lines);
      }
      if (!shown.length) body.innerHTML = '<p class="placeholder">No rounds shown.</p>';
    };
    workspace.append(block);
    state.myObserver.observe(block);
  });
}

function myViewName(view) {
  const section = sectionOf(view);
  const what = (SECTIONS.find(([k]) => k === section) || [, view])[1];
  const how = (VIEW_NAMES.find(([v]) => `${section}.${v}` === view) || FIELD_VIEWS.find(([k]) => k === view) || [, ""])[1];
  return how ? `${what} · ${how}` : what;
}

// A chart of a row of My charts: the round above it; «All rounds» wider and tinted.
function myCell(body, title, aggregate, id, round) {
  const cell = document.createElement("div");
  cell.className = `my-cell${aggregate ? " all" : ""}`;
  const color = round ? ` style="color:${roundTitleColor(round)}"` : "";
  cell.innerHTML = `<div class="my-round"${color}>${escapeHtml(title)}</div><div class="chart"></div>`;
  body.append(cell);
  const chart = cell.querySelector(".chart");
  chart.dataset.chartId = id;
  return chart;
}

// All rounds in one chart: the dots in the colour of their round, one trend over all.
function drawAllRounds(element, rounds, all, item) {
  const withValue = state.comp.rounds.filter((r) => jumpedOf(r).length);
  const colorOf = new Map();
  const roundOf = new Map();
  const jumps = rounds.flatMap((r) => jumpedOf(r).map((j) => {
    colorOf.set(j, ROUND_COLORS[withValue.indexOf(r) % ROUND_COLORS.length]);
    roundOf.set(j, r);
    return j;
  }));
  const pseudo = { tab: "All", label: "All rounds", jumps, round_type: "W" };
  POINT_OVERRIDE = { colorOf, roundOf };
  try {
    if (item.kind === "gate") drawGateChart(element, pseudo, item.which, gateContext());
    else drawRoundChart(element, pseudo, jumps, all, item.x, item.y, item.options, null);
  } finally {
    POINT_OVERRIDE = null;
  }
}

// The controls of My charts in the bar: edit, what a competition opens with.
function myChartsControls(right) {
  const edit = document.createElement("button");
  edit.textContent = state.myEdit ? "Done" : "Edit";
  edit.title = state.myEdit ? "Back to the report" : "Order and remove the charts";
  edit.addEventListener("click", () => { state.myEdit = !state.myEdit; renderSubtabs(); renderWorkspace(); });
  const start = document.createElement("label");
  start.innerHTML = 'Open events with <select><option value="last">the last view</option>' +
    '<option value="mycharts">My charts</option><option value="info">Overview</option></select>';
  const startSelect = start.querySelector("select");
  startSelect.value = state.myCharts.start;
  startSelect.addEventListener("change", () => { state.myCharts.start = startSelect.value; saveMyCharts(); });
  const where = document.createElement("span");
  where.className = "hint";
  where.textContent = state.myStored === "server" ? "saved for your login" : "saved in this browser";
  right.append(edit, start, where);
}

// Edit: drag to order (or ↑ ↓), ✕ removes.
function renderMyEdit(workspace, items) {
  const list = document.createElement("ol");
  list.className = "my-edit";
  if (!items.length) list.innerHTML = '<li class="empty">No charts yet.</li>';
  items.forEach(([id, item], index) => {
    const li = document.createElement("li");
    li.draggable = true;
    li.dataset.index = index;
    li.innerHTML = `<span class="grip" title="Drag">≡</span><span class="name">${escapeHtml(item.title)}` +
      ` <small>${item.kind === "view" ? "whole view" : item.kind === "info" ? "Overview"
        : escapeHtml(myViewName(item.view))}</small></span>` +
      '<button data-move="-1" title="Up">↑</button><button data-move="1" title="Down">↓</button>' +
      '<button data-remove title="Remove">✕</button>';
    li.addEventListener("click", (event) => {
      const button = event.target.closest("button");
      if (!button) return;
      const list = state.myCharts.items;
      const at = list.indexOf(id);
      if (button.dataset.remove !== undefined) list.splice(at, 1);
      else moveItem(list, at, at + Number(button.dataset.move));
      saveMyCharts();
      renderWorkspace();
    });
    li.addEventListener("dragstart", (event) => { event.dataTransfer.setData("text/plain", id); li.classList.add("dragging"); });
    li.addEventListener("dragend", () => li.classList.remove("dragging"));
    li.addEventListener("dragover", (event) => { event.preventDefault(); li.classList.add("over"); });
    li.addEventListener("dragleave", () => li.classList.remove("over"));
    li.addEventListener("drop", (event) => {
      event.preventDefault();
      const list = state.myCharts.items;
      moveItem(list, list.indexOf(event.dataTransfer.getData("text/plain")), list.indexOf(id));
      saveMyCharts();
      renderWorkspace();
    });
    list.append(li);
  });
  workspace.append(list);
}

function moveItem(list, from, to) {
  if (from < 0 || to < 0 || to >= list.length || from === to) return;
  const [item] = list.splice(from, 1);
  list.splice(to, 0, item);
}

// A block of the Info tab: the title (same width everywhere), then each
// column as a table of its own (rows padded to the same number, a line
// between the columns). columns: lists of rows of cells [html, class, colspan].
function infoBlock(title, columns, { closed = false, extra = "", names = [], before = "" } = {}) {
  const count = Math.max(...columns.map((c) => c.length));
  const width = (column) => (column[0] || []).reduce((n, c) => n + (c[2] || 1), 0);
  const cell = ([html, cls = "", span]) => `<td class="${cls}"${span ? ` colspan="${span}"` : ""}>${html}</td>`;
  const tables = columns.map((column, c) => {
    const rows = [...column];
    while (rows.length < count) rows.push(Array(width(column)).fill([""]));
    return `<table class="info-col ${names[c] || `c${c}`}"><tbody>` +
      rows.map((row) => `<tr>${row.map(cell).join("")}</tr>`).join("") + "</tbody></table>";
  });
  return `<div class="info-block${closed ? " closed" : ""}"><div class="info-title">${title}</div>` +
    `${before}${tables.join("")}${extra}</div>`;
}

// Columns 2 and 3 as wide in all blocks (the third column starts below the
// one of Hill data).
function syncInfoColumns(workspace) {
  I18N.now(workspace);
  for (const c of [0, 1]) {
    const tables = [...workspace.querySelectorAll(`.info-col.c${c}`)];
    const widest = Math.max(0, ...tables.map((t) => t.offsetWidth));
    tables.forEach((t) => { t.style.width = `${widest}px`; });
  }
  // The time axis of the timeline: as wide as columns 2-4 of Hill data.
  const hill = workspace.querySelector(".info-block.closed");
  const width = hill ? [...hill.querySelectorAll(".info-col")].reduce((n, t) => n + t.offsetWidth, 0) : 760;
  workspace.querySelectorAll(".tl-track").forEach((track) => { track.style.width = `${width}px`; });
  // The tables of the days: each column as wide as the widest (the lines below each other).
  const dayTables = [...workspace.querySelectorAll(".timeline-table")];
  const heads = dayTables.map((t) => [...t.querySelectorAll("thead tr:last-child th")]);
  const widths = (heads[0] || []).map((_, i) => Math.max(...dayTables.map((t) =>
    Math.max(0, ...[...t.querySelectorAll("tr:not(.group)")].map((tr) => (tr.children[i] || {}).offsetWidth || 0)))));
  heads.forEach((row) => row.forEach((th, i) => { th.style.width = `${widths[i]}px`; }));
  // Short bars: only the round («01T»), without «Training 1».
  workspace.querySelectorAll(".tl-bar").forEach((bar) => {
    if (bar.scrollWidth > bar.clientWidth) bar.querySelector("span").remove();
  });
}

// The FIS rules for the tooltips of the sanctions (sie/regulations.py).
async function loadRegulations() {
  try {
    state.regulations = await getJson("/static/regulations.json");
  } catch (error) {
    state.regulations = { articles: {}, decisions: {} };
    return;
  }
  if (state.page === "competition" && state.tab === "info") renderWorkspace();
}

// Tooltip of a sanction: the article of part C of the specifications
// (or the article above it) and the standard jury decision.
function articleText(violation) {
  const regulations = state.regulations;
  const found = /SCE\s*C\.?\s*(\d+(?:\.\d+)*)/.exec(violation || "");
  if (!regulations || !found) return violation || "";
  const parts = found[1].split(".");
  let number = null;
  while (parts.length && !regulations.articles[parts.join(".")]) parts.pop();
  if (parts.length) number = parts.join(".");
  const article = number ? regulations.articles[number] : null;
  const text = article ? (article.text.length > 900 ? `${article.text.slice(0, 900)} …` : article.text) : "";
  const decision = regulations.decisions[`SCE C ${found[1]}`] || (number ? regulations.decisions[`SCE C ${number}`] : null);
  return [`SCE C ${number || found[1]}${article ? ` ${article.title}` : ""}`, text,
    decision ? `Standard jury decision: ${decision.join("; ")}` : "",
    regulations.edition ? `FIS Specifications for Competition Equipment, ${regulations.edition}` : ""]
    .filter(Boolean).join("\n\n");
}

// Hill data in 4 columns (title · hill and certificate · inrun and factors ·
// landing hill) and the profile. Red: the result PDF of the competition
// differs from the certificate (FIS value as tooltip).
function renderHillData(workspace) {
  const comp = state.comp;
  const hill = comp.hill || {};
  const pdf = comp.pdf_hill || {};
  const { winter, mat, used, summer, profile } = competitionCertificates(comp);
  const section = document.createElement("section");
  section.className = "info-tab";
  if (!used && !winter) {
    const list = (comp.homologations || []).map((h) => `${escapeHtml(h.hom_no)} ` +
      `${swissDate(h.issued) || "?"} – ${swissDate(h.valid_till)}`).join(" · ");
    section.innerHTML = '<div class="info-block"><div class="info-title">Hill data</div><p class="dialog-note">' +
      `No FIS certificate valid on ${swissDate(comp.date)}` +
      `${list ? ` (${list})` : " (Lists › Hills, ☰ › Update homologations)"}.</p></div>`;
    workspace.append(section);
    return;
  }
  const cert = used || {};
  // Values of the FIS list where the certificate gives none (a scan).
  const fromList = Object.fromEntries([["k", cert.k ?? winter?.k], ["beta", cert.beta ?? winter?.beta],
    ["alpha", cert.alpha ?? winter?.alpha]].filter(([, v]) => v !== null && v !== undefined));
  const p = { ...fromList, ...(profile || {}) };
  const sub = (text) => `<small>${text}</small>`;
  const grey = (text) => (text ? `<span class="muted">${text}</span>` : "");
  const m = (key, min = 1) => (p[key] === undefined ? "?" : `${certNumber(p[key], min)} m`);
  const deg = (key, min = 1) => (p[key] === undefined ? "" : `${certNumber(p[key], min)}°`);
  const pts = (v) => (v === null || v === undefined ? "?" : certNumber(v, 2));
  // The value of the certificate, red where the result PDF has another one.
  const checked = (html, certValue, pdfValue, what) => {
    if (certValue === null || certValue === undefined || pdfValue === null || pdfValue === undefined ||
        Math.abs(certValue - pdfValue) < 0.006) return html;
    return `<span class="red" title="${what}: competition PDF ${pdfValue}, certificate ${certValue}">${html}</span>`;
  };
  // Number of the certificate (bold: its factors are shown) and the PDF button.
  const link = (h) => (h ? `<span${h === used ? ' class="used" title="Factors of this certificate"' : ""}>` +
    `${escapeHtml(h.hom_no)}</span>${pdfButton(FIS_CERTIFICATE(h.certificate), `Certificate ${h.hom_no}`)}` : "–");
  const [gates, gateSize] = gateInfo(winter || cert);
  const meter = pdf.meter_value ?? hill.pts_per_m;
  const hs95 = pdf.hs95 ?? hill.hs95;
  // DGW: points per gate of the list (2 digits like the gate factor), in metres (÷ meter value)
  const dgwPts = hill.pts_gate_dgw ? `${hill.pts_gate_dgw.toFixed(2)} pts` : "?";
  const dgwM = hill.pts_gate_dgw && meter ? `(${(hill.pts_gate_dgw / meter).toFixed(2)} m)` : "";
  const metres = (a, b) => (a === null || a === undefined ? ""
    : `(${certNumber(a, 2)}${b !== undefined ? ` / ${certNumber(b, 2)}` : ""} m)`);
  // Wind and gate factor: the certificate (red where the result list differs),
  // else the result list (one is enough; «RL»), else Listen.xlsm («List»).
  const source = (certValue, pdfValue, listValue, what) => {
    const has = (v) => v !== null && v !== undefined;
    if (has(certValue)) return { value: certValue, html: checked(pts(certValue), certValue, pdfValue, what) };
    if (has(pdfValue)) return { value: pdfValue, html: pts(pdfValue), mark: "RL", what };
    if (has(listValue)) return { value: listValue, html: pts(listValue), mark: "List", what };
    return { value: null, html: "?" };
  };
  const inMetres = (v) => (v !== null && v !== undefined && meter ? Math.round(v / meter * 100) / 100 : null);
  const head = source(cert.head_pts, pdf.headwind, hill.headwind, "Headwind");
  const tail = source(cert.tail_pts, pdf.tailwind, hill.tailwind, "Tailwind");
  const gateF = source(cert.gate_pts, pdf.gate_factor, hill.gate_factor, "Gate factor");
  // one mark per source, its tooltip names the values
  const SOURCE_TEXT = { RL: "from the result list (not in the certificate)",
                        List: "from Listen.xlsm (not in the certificate nor the result list)" };
  const marks = (...list) => ["RL", "List"].map((mark) => {
    const of = list.filter((x) => x.mark === mark).map((x) => x.what);
    return of.length ? `<small class="src" title="${of.join(", ")}: ${SOURCE_TEXT[mark]}">${mark}</small>` : "";
  }).join("");
  const windM = inMetres(head.value) ?? cert.head_m;
  const tailM = inMetres(tail.value) ?? cert.tail_m;
  // Speed in the competition: median and fastest of all jumps.
  const speeds = comp.rounds.flatMap((r) => r.jumps.map((j) => j.speed)).filter((v) => v > 0).sort((a, b) => a - b);
  const median = speeds.length ? speeds[Math.floor(speeds.length / 2)] : null;
  const L = (html) => [html, "lab"];
  const V = (html) => [html, "num"];
  const T = (html, span) => [html, "", span];
  const E = [""];
  const angle = (name, key, min = 1) => (p[key] === undefined ? [E, E] : [[name, "ang"], V(deg(key, min))]);
  const hn = cert.hn ?? p.hn;
  const columns = [
    [[[`<b>${escapeHtml(comp.hill_id || "")}</b>`, "", 2]], [T(escapeHtml(cert.name || winter?.name || ""), 2)],
      [L("Certificate"), V(`${link(winter)} ${winter ? sub(escapeHtml(winter.slope || "")) : ""}`)],
      [L("Certificate mat"), V(link(mat))],
      [L("Season"), V(summer ? "summer (mat)" : "winter")],
      [L("Date of issue"), V(swissDate(cert.issued) || "?")],
      [L("Valid till"), [swissDate(cert.valid_till), `num${expired(cert.valid_till) ? " red" : ""}`]],
      [L("Meter value"), V(meter ? `${certNumber(meter)} pts / m` : "?")],
      [L(`Wind ${sub("per m/s")}`), V(`${head.html} / ${tail.html} pts ${grey(metres(windM, tailM ?? undefined))} ` +
        marks(head, tail))]],
    [[L(`Gates ${gates}`), V(gateSize), E, E],
      [L(`Gate factor ${sub("per m")}`), V(`${gateF.html} pts`),
        T(`${grey(metres(inMetres(gateF.value) ?? cert.gate_m))} ${marks(gateF)}`, 2)],
      [L(`DGW value ${sub("per gate")}`), V(dgwPts), T(grey(dgwM), 2)],
      [L("Inrun"), V(p.e1 === undefined ? "?" : p.e2 === undefined ? m("e1") : `${m("e1")} – ${m("e2")}`),
        ...angle("γ", "gamma")],
      [L("Clothoid r<sub>1</sub>"), V(m("r1")), E, E],
      [L("Speed"), V(p.v0 === undefined ? "?" : `${certNumber(p.v0)} m/s`),
        T(grey(p.v0 === undefined ? "" : `(${(p.v0 * 3.6).toFixed(1)} km/h)`), 2)],
      [L(`Speed ${sub("competition")}`), V(median ? `${median.toFixed(1)} km/h` : "?"),
        T(grey(speeds.length ? `(max ${speeds[speeds.length - 1].toFixed(1)})` : ""), 2)],
      [L("Table length"), V(m("t")), ...angle("α", "alpha")],
      [L("Table height"), V(m("s", 2)), ...angle("β<sub>0</sub>", "beta0", 2)]],
    // h, n and h/n in one row: «h/n (T to K)  42.92 m / 78.60 m = 0.546»
    [[L(`h/n ${sub("(T to K)")}`), T(`${m("h", 2)} / ${m("n", 2)} = ${hn === null || hn === undefined ? "?" : Number(hn).toFixed(3)}`, 3)],
      [L("P"), V(m("p", 2)), ...angle("β<sub>P</sub>", "betap")],
      [L("K"), V(checked(m("k", 2), cert.k, pdf.k, "K")), ...angle("β<sub>K</sub>", "beta")],
      [L("HS 95%"), V(hs95 ? `${certNumber(hs95)} m` : "?"), E, E],
      [L(`L ${sub(`(HS ${checked(certNumber(cert.hs, 0), cert.hs, pdf.hs, "HS")})`)}`), V(m("l", 2)),
        ...angle("β<sub>L</sub>", "betal")],
      [L(`r<sub>L</sub> ${sub("(P–K)")}`), V(m("rl")), E, E],
      [L(`r<sub>2L</sub> ${sub("(L)")}`), V(m("r2l")), E, E],
      [L(`r<sub>2</sub> ${sub("(U)")}`), V(m("r2")), E, E],
      [L("Outrun"), V(m("a")), E, E]],
  ];
  const notes = [];
  if (!used) notes.push(`No ${summer ? "mat" : "winter"} certificate valid on ${swissDate(comp.date)}: factors and dates of the winter certificate.`);
  if (!profile) notes.push("The certificate is a scan: only K, α and β (FIS list).");
  if (!comp.pdf_hill) notes.push("No hill values of the result PDFs (sheet Daten): nothing compared.");
  if (gates) p.gate_info = `${gates} gates${gateSize ? ` · ${gateSize}` : ""}`.replace(/<[^>]*>/g, "");
  p.hill_name = comp.hill_id || "";
  const certOf = profile ? (used || winter) : null;   // the certificate of the profile
  if (certOf) p.hill_lines = [comp.hill_id || "", certOf.name || "", `certificate (${certOf.hom_no}) ${certOf.issued || "?"}`];
  section.innerHTML = infoBlock("Hill data", columns, { closed: true, extra: profileSvg(p) }) +
    notes.map((n) => `<p class="dialog-note info-note">${n}</p>`).join("");
  workspace.append(section);
}

// A small «PDF» button (as at the rounds) opening `url` in a new tab.
const pdfButton = (url, title) => (url ? `<a class="pdf-button" href="${escapeHtml(url)}" target="_blank" ` +
  `rel="noopener" title="${escapeHtml(title || "")}">PDF</a>` : "");

const flagIcon = (nsa) => (state.flags.has(nsa) ? `<i class="flag" style="background-image:url('/flags/${nsa}.svg')"></i>` : "");

// «Yellow Card - Disqualification - (…)» -> class and short text.
// The FIS card of a jumper at the day of a round (Lists › Cards): an open yellow card (the next
// one is red) or an active red card; a card of the same day belongs to that jump.
function cardMark(fisCode, day) {
  if (!day || !state.comp || !(state.comp.cards || []).length) return "";
  const mine = state.comp.cards.filter((c) => c.fis_code === fisCode && c.valid_from < day && c.valid_until >= day);
  const supersededBefore = (c) => {
    const found = /of (\d{2})\.(\d{2})\.(\d{4})/.exec(c.superseded_by || "");
    return found && `${found[3]}-${found[2]}-${found[1]}` < day;
  };
  const red = mine.find((c) => c.card === "Red");
  const yellow = mine.find((c) => c.card === "Yellow" && !supersededBefore(c));
  const card = red || yellow;
  if (!card) return "";
  // the tooltip as in the lists: the state, then the cards of the jumper up to this day in order
  const status = red && yellow ? "yellow card in a red window" : red ? ((red.red_number || 1) >= 2 ? "red card in a red window" : "red window")
    : "yellow window · the next card is red";
  const before = state.comp.cards.filter((c) => c.fis_code === fisCode && c.race_date < day);
  const lines = typeof cardChainLines === "function" ? cardChainLines(before)
    : [`${card.card} card ${card.race_date} ${card.category} ${card.place}: ${card.violation || ""}`];
  return `<i class="card name-card ${cardClass(card)}" title="${escapeHtml([status, ...lines].join("\n"))}"></i>`;
}

function cardOf(card) {
  const parts = (card || "").split(" - ").map((x) => x.trim());
  const colour = /^red/i.test(parts[0]) ? "red-card" : /^yellow/i.test(parts[0]) ? "yellow-card" : "";
  const what = (parts[1] || "").replace(/\s*,.*$/, "");
  return { colour, text: `${parts[0] || ""}${what ? ` · ${what}` : ""}` };
}

// Per nation of a report: controls of the report, jumps and athletes from the
// qualification and competition rounds of its competition (codex, without
// DNS/NPS; the report counts no training or trial jumps); nations that jumped
// without a control get 0 controls.
function nationsOf(report) {
  const jumpsOf = new Map(), athletesOf = new Map();
  state.comp.rounds.filter((r) => r.codex === report.codex && ["Q", "W"].includes(r.round_type)).flatMap((r) => r.jumps)
    .filter((j) => !["DNS", "NPS"].includes(j.status) && j.nsa)
    .forEach((j) => {
      jumpsOf.set(j.nsa, (jumpsOf.get(j.nsa) || 0) + 1);
      if (!athletesOf.has(j.nsa)) athletesOf.set(j.nsa, new Set());
      athletesOf.get(j.nsa).add(j.fis_code);
    });
  const listed = new Map(report.nations.map(([nsa, athletes, controls]) => [nsa, { athletes, controls }]));
  return [...new Set([...listed.keys(), ...jumpsOf.keys()])].map((nsa) => ({
    nsa,
    controls: (listed.get(nsa) || {}).controls || 0,
    jumps: jumpsOf.get(nsa) || 0,
    athletes: (listed.get(nsa) || {}).athletes ?? (athletesOf.get(nsa) || new Set()).size,
    jumpers: athletesOf.get(nsa) || new Set(),
  }));
}

// The whole event: controls and jumps added up, the athletes once.
function aggregateNations(lists) {
  const all = new Map();
  lists.flat().forEach((n) => {
    const a = all.get(n.nsa) || { nsa: n.nsa, controls: 0, jumps: 0, jumpers: new Set(), listed: 0 };
    a.controls += n.controls;
    a.jumps += n.jumps;
    n.jumpers.forEach((code) => a.jumpers.add(code));
    a.listed = Math.max(a.listed, n.athletes || 0);
    all.set(n.nsa, a);
  });
  return [...all.values()].map((a) => ({ ...a, athletes: a.jumpers.size || a.listed }));
}

// Rows of a nations table: % = controls / jumps, the most first, then more
// athletes, then the NSA; in groups of `per` rows beside each other.
function nationTable(list, per, title, bars = false) {
  const sub = (text) => `<small>${text}</small>`;
  const nations = list.map((n) => ({ ...n, share: n.jumps ? Math.round((100 * n.controls) / n.jumps) : 0 }))
    .sort((a, b) => b.share - a.share || b.athletes - a.athletes || a.nsa.localeCompare(b.nsa));
  const groups = [];
  for (let i = 0; i < nations.length; i += per) groups.push(nations.slice(i, i + per));
  const head = groups.flatMap((g, i) => [[i === 0 ? title : "", `lab${i ? " group noline" : ""}`],   // the line starts at the first nation
    [i === 0 ? sub("contr.") : "", "lab num"], [i === 0 ? sub("jumps") : "", "lab num"],
    [i === 0 ? sub("%") : "", "lab num"], [i === 0 ? sub("athl.") : "", "lab num"]]);
  // Below the last nation: the total.
  const sum = (key) => nations.reduce((n, x) => n + (x[key] || 0), 0);
  const total = { total: true, controls: sum("controls"), jumps: sum("jumps"), athletes: sum("athletes") };
  total.share = total.jumps ? Math.round((100 * total.controls) / total.jumps) : 0;
  if (!groups.length) groups.push([]);
  groups[groups.length - 1].push(total);
  const count = Math.max(per, ...groups.map((g) => g.length));
  const rows = [head];
  for (let r = 0; r < count; r++) {
    rows.push(groups.flatMap((g, i) => {
      const n = g[r];
      // the line between the groups: through every row with a nation or the total, not below
      const line = i && groups.some((x) => x[r]) ? "group" : i ? "group noline" : "";
      if (!n) return [["", line], [""], [""], [""], [""]];
      // the total; nations without a control (0 %) in grey
      const t = n.total ? " total" : n.controls ? "" : " zero";
      return [[n.total ? "Total" : `${flagIcon(n.nsa)}${escapeHtml(n.nsa)}`, `${line}${t}`],
        // the aggregate: a red bar under the % (as the gates of the timeline, horizontal; 100 % = the whole cell)
        [n.controls, `num${t}`], [n.jumps || "", `num${t}`],
        [!n.jumps ? "" : bars ? `<span class="share-bar" style="--p:${n.share}%">${n.share}%</span>` : `${n.share}%`, `num share${t}`],
        [n.athletes, `num muted${t}`]];
    }));
  }
  while (rows.length > 1 && rows[rows.length - 1].every((c) => !c[0])) rows.pop();
  return rows;
}

// Without an EQCR: the DSQ, NPS and DNS of the result lists, one list sorted
// by round and bib, with the whole reason of the list.
function statusList() {
  // DSQ and NPS only: rule violations (yellow card); DNS is none
  const rows = state.comp.rounds.flatMap((r, ri) => r.jumps.filter((j) => j.status === "DSQ" || j.status === "NPS")
    .map((j) => ({ r, ri, j })));
  if (!rows.length) return '<p class="dialog-note">No DSQ or NPS in the result lists.</p>';
  const bib = (j) => (Number.isFinite(Number(j.bib)) ? Number(j.bib) : 9999);
  rows.sort((a, b) => a.ri - b.ri || bib(a.j) - bib(b.j));
  return '<table class="info-table sanctions"><tbody>' + rows.map(({ r, j }) =>
    `<tr class="sanction"><td><b>${r.tab}</b> ${escapeHtml(r.label)}</td>` +
    `<td>${(() => { const card = jumpCard(j, r); return card ? cardIconHtml(card, card === "Provisional" ? CARD_PROVISIONAL : `${card} card`) : statusIcon(j.status); })()}` +
    `${escapeHtml(j.status)}</td>` +
    `<td class="num">${escapeHtml(j.bib ?? "")}</td><td><b>${jumperLink(j.fis_code, escapeHtml(j.name_pdf || ""))}</b></td>` +
    `<td>${flagIcon(j.country)}${escapeHtml(j.country || j.nsa || "")}</td><td class="num">${j.fis_code}</td>` +
    `<td class="violation">${escapeHtml(j.dsq_reason || "")}</td></tr>`).join("") + "</tbody></table>";
}

// Equipment control: the report of each competition (codex) of the event,
// in the columns of Hill data (summary · controls by nation)
// and the sanctions below.
function renderEquipmentControl(workspace) {
  // In the order of the event: by the first round of each competition (codex).
  // by day, then the first qualification/competition round (a qualification before the competition of its day)
  const firstRound = (codex) => Math.min(...state.comp.rounds.filter((r) => r.codex === codex && ["Q", "W"].includes(r.round_type))
    .map((r) => r.round_no), 999);
  const reports = [...(state.comp.equipment || [])].sort((a, b) => (a.date || "").localeCompare(b.date || "")
    || firstRound(a.codex) - firstRound(b.codex));
  const section = document.createElement("section");
  section.className = "info-tab";
  if (!reports.length) {
    section.innerHTML = `<div class="equipment-report equipment-top">${infoBlock("Equipment<br>control", [], { before: equipmentCardsHtml() })}</div>` +
      '<div class="info-block"><div class="info-title"></div>' +
      `<div class="equipment-details"><p class="dialog-note">No Equipment Control Report (EQCR) in the PDF archive` +
      ` · from the result lists:</p>${statusList()}</div></div>`;
    workspace.append(section);
    drawCardPie(section.querySelector(".eq-card-pie"));
    return;
  }
  const sub = (text) => `<small>${text}</small>`;
  const L = (html) => [html, "lab"];
  const V = (html) => [html, "num"];
  const T = (html, span) => [html, "", span];
  const E = [""];
  const blocks = reports.map((report, index) => {
    const summary = [
      [[`<b>${weekdayDate(report.date)}</b>` + pdfButton(report.url, `Equipment Control Report ${report.codex}`), "", 2]],
      // team events: «World Cup Team» (also Super Team, Mixed Team; from the event of the report)
      [T(`${escapeHtml(report.cup || "")}${(/(super |mixed )?team/i.exec(report.event || "") || [""])[0].replace(/^./, (c) => ` ${c.toUpperCase()}`)}` +
        ` ${sub(escapeHtml(report.codex.slice(-4)))}`, 2)],
      [L("Rounds"), V(report.rounds ?? "?")],
      [L("Competitors / Nations"), V(`${report.competitors ?? "?"} / ${report.nation_count ?? "?"}`)],
      [L("Jumps"), V(report.jumps ?? "?")],
      [L("Total controls"), V(report.controls ?? "?")],
      [L("Disqualifications"), [report.disqualifications ?? "?", `num${report.disqualifications ? " red" : ""}`]],
    ];
    const per = Math.max(summary.length - 1, 5);
    // the jumpers suspended in this competition (red card; a qualification: those of the competition of its day)
    const banned = ((state.comp.card_effects || {}).suspended || {})[String(report.codex).slice(-4)] || [];
    // before the disqualifications (their red cards follow below the block)
    summary.splice(summary.length - 1, 0, [L("Suspended"), [banned.length, `num${banned.length ? " red" : ""}`]],
      ...banned.map((x) => [[`<span title="${escapeHtml(`red card ${longDate(x.race_date)} ${x.category} ${x.place}: ${x.violation || ""}`)}">` +
        `<i class="card red-card"></i><b>${jumperLink(x.fis_code, escapeHtml(x.name || ""))}</b> ${flagIcon(x.nsa)}${escapeHtml(x.nsa || "")}</span>`, "", 2]]));
    const nationRows = nationTable(nationsOf(report), per, "Nation");
    // Each sanction, below it its remarks (smaller, indented); the general remarks at the end.
    const sanctions = report.sanctions.length ? '<table class="info-table sanctions"><tbody>' +
      report.sanctions.map((x) => {
        const card = cardOf(x.card);
        return `<tr class="sanction" title="${escapeHtml(articleText(x.violation))}">` +
          `<td title="${escapeHtml(x.card || "")}"><i class="card ${card.colour}"></i>${escapeHtml(card.text)}</td>` +
          `<td class="num">${x.bib}</td><td><b>${jumperLink(x.fis_code, escapeHtml(x.name))}</b></td><td>${flagIcon(x.nsa)}${escapeHtml(x.nsa)}</td>` +
          `<td class="num">${x.fis_code}</td><td class="violation">${escapeHtml(x.violation)}</td></tr>` +
          // the remark starts under the violation (SCE …)
          (x.remarks && x.remarks.length ? `<tr class="sanction-remark"><td colspan="5"></td><td>` +
            `${escapeHtml(x.remarks.join(" "))}</td></tr>` : "");
      }).join("") + "</tbody></table>" : '<p class="dialog-note">No sanctions recorded.</p>';
    const notes = [["Sanction remarks", report.sanction_remarks], ["General remarks", report.remarks]]
      .filter(([, lines]) => lines && lines.length)
      .map(([what, lines]) => `<p class="dialog-note"><b>${what}:</b> ${escapeHtml(lines.join(" "))}</p>`).join("");
    return `<div class="equipment-report">${infoBlock("", [summary, nationRows], { names: ["c0", "nations"] })}` +
      `<div class="equipment-details">${sanctions}${notes}</div></div>`;
  });
  // at the top: the red cards at the event (left, above the summaries) and the aggregate of all reports
  // (right, above the nations of each competition)
  const per = 6;
  const aggregate = reports.length > 1 ? [nationTable(aggregateNations(reports.map(nationsOf)), per, "Aggregate", true)] : [];
  const top = `<div class="equipment-report equipment-top">${infoBlock("Equipment<br>control", aggregate,
    { names: ["nations aggregate"], before: equipmentCardsHtml() })}</div>`;
  section.innerHTML = top + blocks.join("");
  drawCardPie(section.querySelector(".eq-card-pie"));
  workspace.append(section);
}

// The jumpers of the event by their card at the last competition day: none, open yellow (yellow window), red window
function eventCardCounts() {
  const rounds = state.comp.rounds.filter((r) => ["W", "Q"].includes(r.round_type) && r.date);
  const day = rounds.reduce((m, r) => (r.date > m ? r.date : m), "");
  const codes = new Set(state.comp.rounds.flatMap((r) => r.jumps.map((j) => j.fis_code)).filter(Boolean));
  const counts = { none: 0, yellow: 0, red: 0 };
  const names = { yellow: [], red: [] };   // the jumpers with a card: name, NSA, their cards up to the day
  const who = new Map();
  state.comp.rounds.forEach((r) => r.jumps.forEach((j) => { if (j.fis_code && !who.has(j.fis_code)) who.set(j.fis_code, j); }));
  codes.forEach((code) => {
    const mark = day ? cardMark(code, day) : "";
    const kind = /red-card/.test(mark) ? "red" : /yellow-card/.test(mark) ? "yellow" : "none";
    counts[kind] += 1;
    if (kind !== "none") {
      const j = who.get(code);
      // his cards still valid at the day, oldest first
      const cards = state.comp.cards.filter((c) => c.fis_code === code && c.race_date < day && c.valid_until >= day)
        .sort((x, y) => x.race_date.localeCompare(y.race_date))
        .map((c) => `${c.card === "Red" ? "RC" : "YC"} ${longDate(c.race_date)} ${c.category || ""} ${c.place || ""}`);
      names[kind].push({ name: j.name_pdf || "", nsa: j.country || j.nsa || "", cards });
    }
  });
  names.yellow.sort((a, b) => a.name.localeCompare(b.name));
  names.red.sort((a, b) => a.name.localeCompare(b.name));
  return { day, counts, names };
}

// Overview › Equipment control, at the top left: the quota cuts and suspended jumpers of the event (red cards)
// and a pie of the jumpers with a yellow or red card
function equipmentCardsHtml() {
  const effects = state.comp.card_effects || { suspended: {}, quota_cuts: [] };
  const red = '<i class="card red-card"></i>';
  const cuts = effects.quota_cuts.length ? '<table class="info-table eq-cards-table"><tbody>' + effects.quota_cuts.map((c) =>
    `<tr title="${escapeHtml(`${c.name}, red card ${longDate(c.race_date)} ${c.category} ${c.place}: ${c.violation || ""}\n${c.quota_events || ""}`)}">` +
    `<td>${red}${flagIcon(c.nsa)}${escapeHtml(c.nsa)}</td><td class="num"><b>−${c.quota_cut}</b></td>` +
    `<td>${jumperLink(c.fis_code, escapeHtml(c.name || ""))}</td></tr>`).join("") +
    "</tbody></table>" : '<p class="dialog-note">none</p>';
  return `<div class="eq-cards"><div class="eq-cards-lists"><div class="eq-cards-head">Quota cuts</div>${cuts}</div><div class="eq-card-pie"></div></div>`;
}

function drawCardPie(box) {
  if (!box || typeof echarts === "undefined") return;
  const { day, counts, names } = eventCardCounts();
  const data = [{ name: "no card", value: counts.none, itemStyle: { color: "#d9d9d9" } },
    { name: "yellow card", value: counts.yellow, itemStyle: { color: "#e8c340" } },
    { name: "red card", value: counts.red, itemStyle: { color: "#c8372d" } }].filter((d) => d.value);
  const chart = echarts.init(box, null, { width: 200, height: 170 });
  chart.setOption({ animation: false,
    title: { text: "Jumpers with a card", subtext: day ? `at ${longDate(day)}` : "", left: "center", top: 0,
      textStyle: { fontSize: 12 }, subtextStyle: { fontSize: 11 }, itemGap: 2 },
    tooltip: { trigger: "item", confine: true, formatter: (p) => {
      const list = names[{ "yellow card": "yellow", "red card": "red" }[p.name]] || [];
      return `${p.name}: <b>${p.value}</b> (${p.percent}%)` + list.map((x) => `<br>${flagIcon(x.nsa)}<b>${escapeHtml(x.name)}</b> ` +
        `${escapeHtml(x.nsa)} <span style="color:#777">${escapeHtml(x.cards.join(" · "))}</span>`).join("");
    } },
    series: [{ type: "pie", radius: ["0%", "58%"], center: ["50%", "62%"], data, label: { formatter: "{c}", fontSize: 11 },
      labelLine: { length: 4, length2: 4 }, itemStyle: { borderColor: "#fff", borderWidth: 1 } }] });
}

// The edit dialog of a jumper or hill (item null: a new one).
function openListItem(item, prefill) {
  const kind = state.listKind;
  const isNew = !item;
  state.editing = { kind, isNew, item };
  const editable = isAdmin();
  $("#edit-title").textContent = isNew ? `New ${kind === "jumpers" ? "jumper" : "hill"}`
    : (kind === "jumpers" ? item.label || `${item.surname} ${item.firstname || ""}` : item.hill_id);
  const fields = $("#edit-fields");
  fields.replaceChildren();
  for (const [key, label, type, flag, hint] of LIST_FIELDS[kind]) {
    const id = `edit-${key}`;
    const text = document.createElement("label");
    text.htmlFor = id;
    text.textContent = label;
    let input;
    let value = item ? item[key] : (prefill && prefill[key] !== undefined ? prefill[key] : "");
    if (type === "lines") {
      input = document.createElement("textarea");
      value = (value || []).join("\n");
    } else if (type === "spellings") {
      input = document.createElement("textarea");
      value = (value || []).map((a) => (a.pts_gate_dgw === null || a.pts_gate_dgw === undefined
        ? a.name_pdf : `${a.name_pdf} ; ${a.pts_gate_dgw}`)).join("\n");
    } else if (type.startsWith("select:")) {
      input = document.createElement("select");
      for (const option of type.slice(7).split(",")) input.append(new Option(option || "–", option));
    } else {
      input = document.createElement("input");
      input.type = type === "number" ? "text" : type;
      if (type === "number") input.inputMode = "decimal";
    }
    input.id = id;
    input.value = value === null || value === undefined ? "" : value;
    input.disabled = !editable || (flag === "key" && !isNew);
    fields.append(text, input);
    if (hint) {
      const small = document.createElement("small");
      small.textContent = hint;
      fields.append(small);
    }
  }
  const uses = item ? (kind === "jumpers" ? `${item.jumps} jumps` : `${item.competitions} competitions`) : "";
  $("#edit-note").textContent = editable
    ? (isNew ? "" : `${uses} · deleting is only possible without ${kind === "jumpers" ? "jumps" : "competitions"}`)
    : "Read only: login to edit (☰ › Login).";
  $("#edit-homologations").innerHTML = kind === "hills" && item ? homologationDetails(item) : "";
  $("#edit-error").textContent = "";
  $("#edit-save").disabled = !editable;
  $("#edit-delete").hidden = !editable || isNew;
  $("#edit-dialog").showModal();
}

function editedItem() {
  const { kind } = state.editing;
  const item = {};
  for (const [key, , type] of LIST_FIELDS[kind]) {
    const value = $(`#edit-${key}`).value;
    if (type === "lines") item[key] = value.split("\n").map((v) => v.trim()).filter(Boolean);
    else if (type === "spellings") {
      item[key] = value.split("\n").map((v) => v.trim()).filter(Boolean).map((line) => {
        const [name, dgw] = line.split(";").map((v) => v.trim());
        return { name_pdf: name, pts_gate_dgw: dgw || null };
      });
    } else item[key] = value.trim();
  }
  return item;
}

async function saveListItem() {
  const { kind, isNew } = state.editing;
  try {
    const data = await getJson(`/api/lists/${kind}`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ item: editedItem(), new: isNew }),
    });
    $("#edit-dialog").close();
    toast(`Saved: ${kind === "jumpers" ? data.item.label : data.item.hill_id}`);
    delete state.lists.todo;   // filled fields leave the ToDo list
    await loadList(kind, true);
  } catch (error) {
    $("#edit-error").textContent = error.message;
  }
}

async function deleteListItem() {
  const { kind, item } = state.editing;
  const key = kind === "jumpers" ? item.fis_code : item.hill_id;
  if (!confirm(`Delete ${kind === "jumpers" ? item.label : item.hill_id}?`)) return;
  try {
    await getJson(`/api/lists/${kind}/${encodeURIComponent(key)}`, { method: "DELETE" });
    $("#edit-dialog").close();
    toast(`Deleted: ${key}`);
    await loadList(kind, true);
  } catch (error) {
    $("#edit-error").textContent = error.message;
  }
}

// ---------- start ----------
function bindEvents() {
  $("#picker-button").addEventListener("click", (event) => {
    event.stopPropagation();
    if ($("#picker-panel").hidden) openPicker(); else closePanels();
  });
  $("#picker-panel").addEventListener("click", (event) => event.stopPropagation());
  $("#search").addEventListener("input", renderPicker);
  $("#search").addEventListener("keydown", (event) => {
    if (event.key === "ArrowDown") { moveActive(1); event.preventDefault(); }
    if (event.key === "ArrowUp") { moveActive(-1); event.preventDefault(); }
    if (event.key === "Escape") closePanels();
    if (event.key === "Enter") {
      const li = $("#competition-list li.active") || $("#competition-list li[data-id]");
      if (li) { closePanels(); selectItem(li.dataset.id); }
    }
  });
  $("#rounds-button").addEventListener("click", (event) => {
    event.stopPropagation();
    const open = $("#rounds-panel").hidden;
    closePanels();
    $("#rounds-panel").hidden = !open;
  });
  $("#rounds-panel").addEventListener("click", (event) => event.stopPropagation());
  document.querySelectorAll("#rounds-panel [data-rounds]").forEach((button) => {
    button.addEventListener("click", () => setRounds(button.dataset.rounds));
  });
  $("#menu-button").addEventListener("click", (event) => {
    event.stopPropagation();
    const open = $("#menu-panel").hidden;
    closePanels();
    $("#menu-panel").hidden = !open;
  });
  $("#menu-panel").addEventListener("click", (event) => event.stopPropagation());
  document.addEventListener("click", closePanels);

  document.querySelectorAll("#genders .toggle").forEach((button) => {
    button.addEventListener("click", () => {
      const gender = button.dataset.gender;
      if (state.genders.has(gender)) state.genders.delete(gender); else state.genders.add(gender);
      renderGenders();
      saveSettings();
      renderPicker();
      $("#search").focus();
    });
  });

  document.querySelectorAll("#types .toggle").forEach((button) => {
    button.addEventListener("click", () => {
      const type = button.dataset.type;
      if (state.page === "competition") { toggleMyType(type); return; }
      if (state.hiddenTypes.has(type)) state.hiddenTypes.delete(type); else state.hiddenTypes.add(type);
      renderWorkspace();
    });
  });
  document.querySelectorAll("#groups .toggle").forEach((button) => {
    button.addEventListener("click", () => {
      const group = button.dataset.group;
      if (state.hiddenGroups.has(group)) state.hiddenGroups.delete(group); else state.hiddenGroups.add(group);
      renderWorkspace();
    });
  });
  $("#info-button").addEventListener("click", (event) => {
    event.stopPropagation();
    const open = $("#info-panel").hidden;
    closePanels();
    // Only the sections (and lines) that apply to the page shown.
    document.querySelectorAll("#info-panel [data-pages]").forEach((element) => {
      element.hidden = !element.dataset.pages.split(" ").includes(state.page);
    });
    $("#info-panel").hidden = !open;
  });
  $("#info-panel").addEventListener("click", (event) => event.stopPropagation());
  $("#fav-button").addEventListener("click", (event) => {
    event.stopPropagation();
    const open = $("#fav-panel").hidden;
    closePanels();
    $("#fav-panel").hidden = !open;
  });
  $("#fav-panel").addEventListener("click", (event) => event.stopPropagation());
  $("#fav-clear").addEventListener("click", () => {
    state.favNsas.clear();
    if (state.myTeam.on) { state.myTeam.on = false; saveMyTeam(); }
    saveSettings();
    favouritesChanged();
  });
  renderFavourites();
  jumperLinkClicks();
  holdHeads();

  document.querySelectorAll("#pages button").forEach((button) => {
    button.addEventListener("click", () => { if (state.page !== button.dataset.page) setPage(button.dataset.page); });
  });

  document.querySelectorAll("#menu-panel [data-list]").forEach((button) => button.addEventListener("click", () => {
    closePanels();
    state.listKind = button.dataset.list;
    state.listSearch = "";
    setPage("lists");
  }));
  $("#open-points-button").addEventListener("click", () => { closePanels(); setRankingId("openpoints"); setPage("rankings"); });
  $("#hill-compare-button").addEventListener("click", () => {
    closePanels();
    setPage("compare");
  });
  $("#password-button").addEventListener("click", () => openPassword());
  $("#password-form").addEventListener("submit", (event) => { event.preventDefault(); savePassword(); });
  $("#password-dialog").addEventListener("cancel", (event) => {   // Escape: not while forced
    if ($("#password-dialog").dataset.forced === "1") event.preventDefault();
  });
  $("#admin-button").addEventListener("click", () => { closePanels(); setPage("admin"); });
  $("#login-button").addEventListener("click", () => {
    closePanels();
    if (state.user) logout(); else openLogin();
  });
  $("#login-form").addEventListener("submit", (event) => { event.preventDefault(); login(); });
  $("#edit-form").addEventListener("submit", (event) => { event.preventDefault(); saveListItem(); });
  $("#edit-delete").addEventListener("click", deleteListItem);
  document.querySelectorAll("dialog .dialog-close, dialog .dialog-cancel").forEach((button) =>
    button.addEventListener("click", () => button.closest("dialog").close()));

  $("#refresh").addEventListener("click", () => updateDatabase("season"));
  $("#refresh-short").addEventListener("click", () => updateDatabase("short"));
  $("#refresh-today").addEventListener("click", () => updateDatabase("today"));
  $("#refresh-homologations").addEventListener("click", () => updateDatabase("homologation"));
  $("#update-history").addEventListener("click", showUpdateHistory);
  $("#cards-download").addEventListener("click", () => {
    closePanels();
    window.open("https://www.fis-ski.com/DB/v2/download/sanctions/jp", "_blank", "noopener");
    toast("The FIS list downloads in this browser. Then ☰ › Import FIS cards list.");
  });
  $("#cards-import").addEventListener("click", () => { closePanels(); $("#cards-file").click(); });
  $("#cards-file").addEventListener("change", async (event) => {
    const file = event.target.files[0];
    event.target.value = "";
    if (!file) return;
    toast(`Reading ${file.name} …`);
    const response = await fetch("/api/sanctions", { method: "POST", body: file });
    const data = await response.json().catch(() => ({}));
    toast(response.ok ? `FIS cards ${data.season}: ${data.count} cards (${data.red} red)` : `FIS cards: ${data.error || response.status}`);
  });
  $("#server-db").addEventListener("click", async () => {
    closePanels();
    if (!confirm("Copy the database of the server to this PC? The local one goes to db\\backups.")) return;
    toast("Getting the server DB … (about half a minute)");
    const response = await fetch("/api/server-db", { method: "POST" });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) { toast(`Server DB: ${data.error || response.status}`); return; }
    toast(`Server DB here: ${data.summary}`);
    setTimeout(() => location.reload(), 2500);
  });
  $("#update-close").addEventListener("click", () => $("#update-dialog").close());

  // Back on this page after a while: new data since (nightly update, another computer)?
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && state.lastUpdate && Date.now() - (state.updateChecked || 0) > 60000) reloadCompetitions();
  });

  // New window size: charts drawn again in the new size (3 x 3 per screen).
  let resizeTimer = null;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (TOUCH.matches) phoneTurned();
      else if (state.comp && state.page === "competition") renderWorkspace();
    }, 200);
  });
}

async function start() {
  const saved = loadSettings();
  bindEvents();
  renderGenders();
  renderTabs();
  try {   // who is logged in; a start password is changed first
    const me = await getJson("/api/me");
    state.user = me.user; state.role = me.role; state.loginRequired = !!me.login_required; state.local = !!me.local;
    showUser();
    if (me.must_change) { openPassword(true); return; }
  } catch (error) { /* the competitions below report the problem */ }
  await loadOpenPoints();   // the signs ⚠
  await loadMyCharts();   // My charts: from the server (login) or the browser
  try {
    const data = await getJson("/api/competitions");
    state.competitions = data.competitions;
    state.flags = new Set(data.flags || []);
    state.lastUpdate = data.last_update;
    showLastUpdate();
    setInterval(showLastUpdate, 60000);
  } catch (error) {
    toast(`Events could not be loaded: ${error.message}`);
    return;
  }
  const hash = new URLSearchParams(location.hash.slice(1));
  if (hash.get("tab")) { state.tab = hash.get("tab"); state.keepTab = true; }
  if (hash.get("comp")) state.page = "competition";
  if (hash.get("jumper") || hash.get("page") === "jumper") state.page = "jumper";
  const page = state.page;
  // the event of a link, otherwise the newest one (not the one looked at last)
  const wanted = oldAddress() ? null : Number(hash.get("comp"));
  const first = state.competitions.find((c) => c.id === wanted) || filteredCompetitions()[0];
  state.page = "competition";
  if (first) await selectCompetition(first.id);
  else renderWorkspace();
  if (page === "jumper") {
    const jumperId = Number(hash.get("jumper")) || saved.jumperId;
    if (jumperId) await selectJumper(jumperId);
    state.page = "competition";
    await setPage("jumper");
  }
  if (hash.get("page") === "compare") await setPage("compare");
  if (hash.get("page") === "rankings") {
    if (hash.get("ranking")) setRankingId(hash.get("ranking"));
    await setPage("rankings");
  }
  if (hash.get("page") === "admin" && isAdmin()) await setPage("admin");
  if (LIST_KINDS[hash.get("list")]) {
    state.listKind = hash.get("list");
    await setPage("lists");
  }
}

start();

// ---------- jumper DGW: the parts of a jump per round of one event ----------
// Stacked bars in metres (points ÷ meter value): left of 0 the negative
// parts (hatched), right of it the distance less these (so negatives +
// distance bar = the distance), then the positive parts; the bar ends at the
// sum. A red line joins the sums without the judges. Gate sync: the gate compensation of
// the DGW (all jumps on gate 10), gate: the official gate points.
const DGW_PARTS = [
  ["distance", "Distance", CATEGORY.distance[0]],
  ["gate", "Gate", CATEGORY.gate[0]],
  ["sync", "Gate sync", CATEGORY.sync[0]],
  ["wind", "Wind", CATEGORY.wind[0]],
  ["judges", "Judges", CATEGORY.judges[0]],
];
const DGW_COLOR = Object.fromEntries(DGW_PARTS.map(([key, , color]) => [key, color]));
const DGW_NAME = Object.fromEntries(DGW_PARTS.map(([key, name]) => [key, name]));
const HATCH = { symbol: "rect", symbolSize: 1, dashArrayX: [1, 0], dashArrayY: [2, 3], rotation: -Math.PI / 4,
                color: "rgba(0, 0, 0, 0.6)" };

// The parts of a jump [m]; null where unknown (no meter value, gate or DGW).
function dgwParts(jump, hill) {
  const meter = hill && hill.pts_per_m;
  const per = (points) => (meter && points !== null && points !== undefined ? points / meter : null);
  return {
    distance: jump.distance ?? null,
    gate: per(jump.gate_pts ?? (jump.gate !== null && jump.gate !== undefined ? 0 : null)),
    sync: jump.dg !== null && jump.dg !== undefined && jump.distance !== null ? jump.dg - jump.distance : null,
    wind: per(jump.wpts),
    judges: per(jump.jpts),
  };
}

// The parts as drawn: with the gate shown too, the gate sync less the gate
// (the DGW holds the gate sync only: gate + rest = gate sync, not twice).
function dgwDrawn(parts) {
  const both = state.dgwParts.has("gate") && state.dgwParts.has("sync") && parts.gate !== null && parts.sync !== null;
  return both ? { ...parts, sync: parts.sync - parts.gate } : parts;
}

// Jumps table: a double-click on a DGW graphic shows the chart of the DGW tab
// for that event over the whole window; a double-click (or Escape) closes it.
// The event list and the part toggles in it work as in the tab.
// Hills table: the same with the jumps of the competitions open in the table ({ rounds: [round_id …] }).
function openDgwOverlay(what) {
  closeDgwOverlay();
  if (typeof what === "number") state.dgwEvent = what;
  else state.dgwRounds = what.rounds;
  const overlay = document.createElement("div");
  overlay.className = "dgw-overlay";
  if (touchUi()) {
    phoneLayer(closeDgwOverlay);
    const close = document.createElement("button");
    close.className = "dgw-close";
    close.textContent = "✕";
    close.addEventListener("click", closeDgwOverlay);
    document.body.append(close);
  } else overlay.title = "Double-click: close";
  // capture: before the double-click of the chart itself (full size)
  overlay.addEventListener("dblclick", (event) => {
    if (event.target.closest("select, button")) return;
    event.stopPropagation();
    closeDgwOverlay();
  }, true);
  document.body.append(overlay);
  refreshDgwOverlay();
}

function refreshDgwOverlay() {
  const overlay = document.querySelector(".dgw-overlay");
  if (!overlay) return;
  if (state.page !== "jumper" || !state.jumper) { closeDgwOverlay(); return; }
  overlay.querySelectorAll(".chart").forEach((element) => {
    const chart = echarts.getInstanceByDom(element);
    if (chart) { state.charts = state.charts.filter((c) => c !== chart); chart.dispose(); }
  });
  overlay.replaceChildren();
  if (state.dgwRounds) renderHillsDgw(overlay); else renderJumperDgw(overlay);
}

function closeDgwOverlay() {
  state.dgwRounds = null;
  const overlay = document.querySelector(".dgw-overlay");
  if (!overlay) return;
  overlay.querySelectorAll(".chart").forEach((element) => {
    const chart = echarts.getInstanceByDom(element);
    if (chart) { state.charts = state.charts.filter((c) => c !== chart); chart.dispose(); }
  });
  overlay.remove();
  document.querySelector(".dgw-close")?.remove();
  phoneLayer(null);
}

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") closeDgwOverlay();
});

// The jumps of the rows open in the Hills table, one bar each (no bars of a year or competition).
function renderHillsDgw(workspace) {
  const byId = new Map();
  for (const event of state.jumper.events) {
    for (const round of event.rounds) byId.set(round.round_id, { round, event });
  }
  const items = state.dgwRounds.map((id) => byId.get(id))
    .filter((x) => x && !NOT_JUMPED.includes(x.round.jump.status) && !state.hiddenTypes.has(x.round.round_type)
                   && x.round.jump.distance !== null)
    .map(({ round, event }) => ({ round, event,
      label: `${(round.date || event.date).slice(8, 10)}.${(round.date || event.date).slice(5, 7)}.${(round.date || event.date).slice(2, 4)} ${placeOf(event).replace(/ HS\d+$/, "")} ${round.tab} ${round.label}` }));
  if (!items.length) {
    workspace.innerHTML = '<p class="placeholder">No jumps with a distance in these rows.</p>';
    return;
  }
  const name = `${state.jumper.jumper.surname || ""} ${state.jumper.jumper.firstname || ""}`;
  const section = document.createElement("section");
  section.className = "round-row";
  section.innerHTML = `<div class="round-title">DGW · ${escapeHtml(name)} · ${items.length} jumps of the open rows${dgwToggles()}` +
    `<span>parts of the jump [m] (points ÷ meter value) · hatched: negative, left of 0, taken from the distance · ` +
    `red line: sum without the judges · double-click or Esc: close</span></div><div class="chart full"></div>`;
  workspace.append(section);
  wireDgwToggles(section);
  drawDgwBars(section, workspace, items);
}

function renderJumperDgw(workspace) {
  const events = state.jumper.events.filter(eventShown)
    .map((event) => ({ event, rounds: event.rounds.filter((r) => !state.hiddenTypes.has(r.round_type)
                                                              && !NOT_JUMPED.includes(r.jump.status)
                                                              && r.jump.distance !== null) }))
    .filter((e) => e.rounds.length);
  if (!events.length) {
    workspace.innerHTML = '<p class="placeholder">No jumps of the round types and levels shown.</p>';
    return;
  }
  const chosen = events.find((e) => e.event.comp_id === state.dgwEvent) || events[0];
  const { event, rounds } = chosen;
  const name = `${state.jumper.jumper.surname || ""} ${state.jumper.jumper.firstname || ""}`;
  const options = events.map(({ event: e }) => `<option value="${e.comp_id}"${e === event ? " selected" : ""}>` +
    `${escapeHtml(e.name)}</option>`).join("");   // the name begins with the date
  const toggles = dgwToggles();
  const section = document.createElement("section");
  section.className = "round-row";
  section.innerHTML = `<div class="round-title">DGW · ${escapeHtml(name)}` +
    `<select class="dgw-event">${options}</select>${toggles}` +
    `<span>parts of the jump [m] (points ÷ meter value) · hatched: negative, left of 0, taken from the distance · ` +
    `red line: sum without the judges · gate sync: gate compensation of the DGW (gate 10), drawn less the gate when both are on</span></div><div class="chart full"></div>`;
  workspace.append(section);
  section.querySelector(".dgw-event").addEventListener("change", (e) => {
    state.dgwEvent = Number(e.target.value);
    renderWorkspace();
  });
  wireDgwToggles(section);
  drawDgwBars(section, workspace, rounds.map((round) => ({ round, event, label: `${round.tab} ${round.label}` })));
}

// The DGW bars of jumps (one row per jump, items: {round, event, label}), in the chart of the section.
function drawDgwBars(section, workspace, items) {
  const shown = (key) => state.dgwParts.has(key);
  const rows = items.map((item) => ({ ...item, parts: dgwParts(item.round.jump, item.event.hill) }));
  const signed = ["wind", "gate", "sync"];   // order of the negatives from 0, reversed for the positives
  const data = Object.fromEntries(["distance", "judges", ...signed.flatMap((k) => [`${k}-`, `${k}+`])].map((k) => [k, []]));
  const totals = [];
  const withoutJudges = [];
  for (const { parts: raw } of rows) {
    const parts = dgwDrawn(raw);
    let negative = 0;
    let total = shown("distance") ? parts.distance : 0;
    for (const key of signed) {
      const v = shown(key) ? parts[key] : null;
      data[`${key}-`].push(v !== null && v < 0 ? v : 0);
      data[`${key}+`].push(v !== null && v > 0 ? v : 0);
      if (v !== null) total += v;
      if (v !== null && v < 0) negative -= v;
    }
    data.distance.push(shown("distance") ? Math.max(0, parts.distance - negative) : 0);
    const judges = shown("judges") ? parts.judges : null;
    data.judges.push(judges || 0);
    withoutJudges.push(total);
    totals.push(total + (judges || 0));
  }
  const tip = (index) => {
    const { round, event, parts: raw } = rows[index];
    const parts = dgwDrawn(raw);   // as drawn: gate sync less the gate when both are on
    const gateNo = round.jump.gate;   // the gate he jumped from, after «Gate»
    const name = (key) => (key === "gate" && gateNo !== null && gateNo !== undefined ? `Gate ${gateNo}` : DGW_NAME[key]);
    const line = (key) => `<tr><td>${name(key)}</td><td class="pts">${parts[key] === null ? "–" :
      (key === "distance" ? fmt(parts.distance) : signedText(parts[key]))} m</td></tr>`;
    return `<table class="tip"><tr class="head"><td colspan="2"><b>${round.tab} ${escapeHtml(round.label)}</b> · ` +
      `${escapeHtml(round.date || event.date || "")}</td></tr>` +
      DGW_PARTS.map(([key]) => line(key)).join("") +
      (parts !== raw ? `<tr><td>Gate + Gate sync (DGW)</td><td class="pts">${signedText(raw.sync)} m</td></tr>` : "") +
      `<tr class="bold"><td>Shown</td><td class="pts">${fmt(totals[index])} m</td></tr>` +
      (round.jump.dgw !== null && round.jump.dgw !== undefined
        ? `<tr><td>DGW</td><td class="pts">${fmt(round.jump.dgw)} m</td></tr>` : "") + "</table>";
  };
  const bar = (key, values, negative) => ({
    name: DGW_NAME[key.replace(/[+-]$/, "")], type: "bar", stack: "jump", barWidth: "58%", data: values,
    itemStyle: { color: DGW_COLOR[key.replace(/[+-]$/, "")], borderColor: "#fff", borderWidth: 0.5,
                 ...(negative ? { decal: HATCH } : {}) },
    emphasis: { disabled: true },
  });
  const series = [
    ...signed.map((k) => bar(`${k}-`, data[`${k}-`], true)),
    bar("distance", data.distance),
    ...[...signed].reverse().map((k) => bar(`${k}+`, data[`${k}+`])),
    // judges: the sum without them (the red line, the DGW when all parts are
    // on) written in the left end of the judges bar
    { ...bar("judges", data.judges),
      label: { show: true, position: "insideLeft", distance: 10, fontSize: 11, fontWeight: 600, color: "#333",
               formatter: (p) => (data.judges[p.dataIndex] ? `${fmt(withoutJudges[p.dataIndex])} m` : "") } },
    // the sum of the parts shown, at the end of the bar
    { type: "bar", stack: "jump", data: rows.map(() => 0), silent: true, itemStyle: { color: "transparent" },
      label: { show: true, position: "right", distance: 10, formatter: (p) => `${fmt(totals[p.dataIndex])} m`,
               fontSize: 11, fontWeight: 600, color: "#333" } },
  ];
  // Red line at the sum without the judges: straight over each bar, from
  // its lower end to the upper end of the next bar.
  // a thick line between the competitions (the big chart of the Hills table has several)
  const breaks = rows.map((r, i) => i).filter((i) => i > 0 && rows[i].event !== rows[i - 1].event);
  if (breaks.length) {
    series.push({ type: "custom", silent: true, z: 6, data: breaks.map((i) => [0, i]),
      renderItem: (params, api) => {
        const y = (api.coord([0, api.value(1)])[1] + api.coord([0, api.value(1) - 1])[1]) / 2;
        const { x, width } = params.coordSys;
        return { type: "line", shape: { x1: x - 130, y1: y, x2: x + width, y2: y }, style: { stroke: "#333", lineWidth: 3 } };
      } });
  }
  series.push({ type: "custom", silent: true, z: 5,
    // joined only within a competition (the big chart of the Hills table has several)
    data: withoutJudges.map((v, i) => [v, i, rows[i + 1] && rows[i + 1].event === rows[i].event ? withoutJudges[i + 1] : null]),
    renderItem: (params, api) => {
      const [x, y] = api.coord([api.value(0), api.value(1)]);
      const half = api.size([0, 1])[1] * 0.58 / 2 + 3;
      const points = [[x, y - half], [x, y + half]];
      const next = api.value(2);
      if (next !== null && !Number.isNaN(next)) {
        const [nx, ny] = api.coord([next, api.value(1) + 1]);
        points.push([nx, ny - half]);
      }
      return { type: "polyline", shape: { points }, style: { stroke: "#d62020", lineWidth: 3, fill: "none", lineJoin: "round" } };
    } });
  // K and HS: only when all jumps are on one hill
  const hillOf = (r) => r.event.hill_id || placeOf(r.event);
  const hill = rows.every((r) => hillOf(r) === hillOf(rows[0])) ? rows[0].event.hill : null;
  const k = hill && hill.k;
  const hs = hill && hill.hs;
  if ((k || hs) && !shown("sync")) {   // with the gate sync the bars are no distances on this hill
    series[3].markLine = { silent: true, symbol: "none", label: { position: "start", fontSize: 10, color: "#888" },
      lineStyle: { color: "#999", type: "dashed" },
      data: [k ? { xAxis: k, name: "K", label: { formatter: `K ${fmt(k, 0)}` } } : null,
             hs ? { xAxis: hs, name: "HS", label: { formatter: `HS ${fmt(hs, 0)}` } } : null].filter(Boolean) };
  }
  const element = section.querySelector(".chart");
  element.style.width = `${workspace.clientWidth - 32}px`;
  element.style.height = `${Math.min(Math.max(240, rows.length * 56 + 80), workspace.clientHeight - TITLE_HEIGHT - 24)}px`;
  const option = {
    animation: false,
    grid: { left: Math.max(140, 7 * Math.max(...rows.map((r) => r.label.length)) + 16), right: 70, top: 30, bottom: 36 },
    tooltip: { trigger: "axis", axisPointer: { type: "shadow" }, borderColor: "#e06666", padding: [6, 10],
               formatter: (items) => tip(items[0].dataIndex) },
    xAxis: { type: "value", name: "m", nameLocation: "end", interval: 10,
             min: (v) => Math.min(0, Math.floor(v.min / 10) * 10), max: (v) => Math.ceil(v.max / 10) * 10, axisLabel: { fontSize: 10 },
             splitLine: { lineStyle: { color: "#eeeef2" } } },
    yAxis: { type: "category", inverse: true, data: rows.map((r) => r.label),
             axisLabel: { fontSize: 12, fontWeight: 600, color: "#333" }, axisTick: { show: false } },
    series,
  };
  tooltipInWindow(option, element);
  const chart = echarts.init(element);
  chart.setOption(option);
  state.charts.push(chart);
}

function dgwToggles() {
  return `<span class="ref-toggles dgw-toggles">${DGW_PARTS.map(([key, text, color]) =>
    `<button data-part="${key}" class="${state.dgwParts.has(key) ? "on" : ""}"><i style="background:${color}"></i>${text}</button>`).join("")}</span>`;
}

function wireDgwToggles(root) {
  root.querySelectorAll(".dgw-toggles button").forEach((button) => button.addEventListener("click", () => {
    const part = button.dataset.part;
    if (state.dgwParts.has(part)) state.dgwParts.delete(part); else state.dgwParts.add(part);
    renderWorkspace();
  }));
}

// The parts shown as segments [key, from, to, negative] (as in the DGW tab):
// negatives left of 0, the distance less them from 0, then the positives.
function dgwStack(raw) {
  const parts = dgwDrawn(raw);
  const shown = (key) => state.dgwParts.has(key) && parts[key] !== null;
  const segments = [];
  let left = 0;
  for (const key of ["wind", "gate", "sync"]) {
    if (shown(key) && parts[key] < 0) { segments.push([key, left + parts[key], left, true]); left += parts[key]; }
  }
  let right = shown("distance") ? Math.max(0, parts.distance + left) : 0;
  if (right > 0) segments.push(["distance", 0, right, false]);
  for (const key of ["sync", "gate", "wind"]) {
    if (shown(key) && parts[key] > 0) { segments.push([key, right, right + parts[key], false]); right += parts[key]; }
  }
  const withoutJudges = right;
  if (shown("judges") && parts.judges > 0) { segments.push(["judges", right, right + parts.judges, false]); right += parts.judges; }
  return { segments, left, right, withoutJudges };
}

// Jumps table: per jump a small bar (one scale per event) and the
// red line of the sums without the judges, joined from row to row within an
// event. Sets jump.dgw_svg.
const DGW_CELL = 240;   // width [px]
function dgwCells(events) {
  const stacks = new Map();
  for (const { event, rounds } of events) {
    for (const r of rounds) {
      r.jump.dgw_svg = null;
      if (NOT_JUMPED.includes(r.jump.status) || r.jump.distance === null || r.jump.distance === undefined) continue;
      stacks.set(r, dgwStack(dgwParts(r.jump, event.hill)));
    }
  }
  for (const { rounds } of events) {
    // one scale per event (a ski flying hill would squeeze the others)
    const own = rounds.map((r) => stacks.get(r)).filter(Boolean);
    if (!own.length) continue;
    const x = dgwScale(own);
    rounds.forEach((r, i) => {
      const stack = stacks.get(r);
      if (!stack) return;
      const parts = dgwParts(r.jump, events.find((e) => e.rounds.includes(r)).event.hill);
      r.jump.dgw_svg = dgwCellSvg(stack, parts, x, stacks.get(rounds[i - 1]), stacks.get(rounds[i + 1]));
    });
  }
}

// The scale of DGW cells over stacks: x(value) -> 0 … DGW_CELL.
function dgwScale(stacks) {
  const low = Math.min(0, ...stacks.map((s) => s.left));
  const high = Math.max(1, ...stacks.map((s) => s.right)) * 1.03;
  return (v) => ((v - low) / (high - low)) * DGW_CELL;
}

// One DGW cell: the bar of the parts and the red line at the sum without
// the judges, from the middle towards the row before (top) to the middle
// towards the row after (bottom); before / after: their stacks, if joined.
function dgwCellSvg(stack, parts, x, before = null, after = null) {
  const end = x(stack.withoutJudges);
  const bars = stack.segments.map(([key, from, to, negative]) =>
    `<rect x="${x(from).toFixed(1)}" y="20" width="${Math.max(0, x(to) - x(from)).toFixed(1)}" height="60" ` +
    `fill="${DGW_COLOR[key]}"/>` +
    (negative ? `<rect x="${x(from).toFixed(1)}" y="20" width="${Math.max(0, x(to) - x(from)).toFixed(1)}" height="60" fill="url(#dgw-hatch)"/>` : "")).join("");
  const points = [];
  if (before) points.push([(x(before.withoutJudges) + end) / 2, 0]);
  points.push([end, 20], [end, 80]);
  if (after) points.push([(x(after.withoutJudges) + end) / 2, 100]);
  const line = `<polyline points="${points.map(([a, b]) => `${a.toFixed(1)},${b}`).join(" ")}" fill="none" stroke="#d62020" ` +
    `stroke-width="2.5" vector-effect="non-scaling-stroke" stroke-linejoin="round"/>`;
  const zero = `<line x1="${x(0).toFixed(1)}" y1="0" x2="${x(0).toFixed(1)}" y2="100" stroke="#888" stroke-width="1" vector-effect="non-scaling-stroke"/>`;
  const drawn = dgwDrawn(parts);
  const title = DGW_PARTS.map(([key, name]) => `${name} ${drawn[key] === null ? "–" : key === "distance" ? fmt(drawn[key]) : signedText(drawn[key])} m`).join(" · ") +
    (drawn !== parts ? ` · Gate + Gate sync (DGW) ${signedText(parts.sync)} m` : "");
  return `<svg viewBox="0 0 ${DGW_CELL} 100" preserveAspectRatio="none"><title>${escapeHtml(title)}</title>${zero}${bars}${line}</svg>`;
}

// The mean of the parts of several jumps (a hill, a year, a competition).
function meanParts(list) {
  const result = {};
  for (const [key] of DGW_PARTS) {
    const values = list.map((p) => p[key]).filter((v) => v !== null && v !== undefined);
    result[key] = values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;
  }
  return result;
}

// The hatching of the negative parts (once in the page, used by the cells).
document.body.insertAdjacentHTML("beforeend",
  '<svg width="0" height="0" style="position:absolute"><defs><pattern id="dgw-hatch" width="5" height="5" ' +
  'patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="5" stroke="rgba(0,0,0,0.6)" ' +
  'stroke-width="1.6"/></pattern></defs></svg>');

// ---------- hill compare (☰ › Hill compare) ----------
// Two or three certificates: left the profiles laid over each other at T
// (to scale) and below how much higher (+) or lower (−) each landing hill
// lies than the one of the reference; right the values with the deviation
// from the reference and the range of all certificates of the size class.
const COMPARE_COLORS = [["#2a78d6", ""], ["#eb6834", "7 4"], ["#1baf7a", "2 3"]];
const COMPARE_ROWS = [
  ["Size"], ["HS", "hs", 0, "m"], ["K", "k", 0, "m"], ["h/n", "hn", 3, ""], ["V₀", "v0", 1, "m/s"],
  ["Inrun"], ["γ", "gamma", 1, "°"], ["α", "alpha", 1, "°"], ["r₁", "r1", 1, "m"], ["e₁", "e1", 2, "m"],
  ["e₂", "e2", 2, "m"], ["eₛ (gates)", "es", 2, "m"], ["t (table)", "t", 2, "m"],
  ["Landing hill"], ["s", "s", 2, "m"], ["h", "h", 2, "m"], ["n", "n", 2, "m"], ["β₀", "beta0", 1, "°"],
  ["βP", "betap", 1, "°"], ["β (K)", "beta", 1, "°"], ["βL", "betal", 1, "°"], ["l₁ (P–K)", "l1", 2, "m"],
  ["l₂ (K–L)", "l2", 2, "m"], ["rL", "rl", 1, "m"], ["r₂L", "r2l", 1, "m"],
  ["Outrun"], ["r₂", "r2", 1, "m"], ["zU", "zu", 2, "m"], ["a", "a", 1, "m"],
  ["Widths, judges"], ["b₁", "b1", 2, "m"], ["bK", "bk", 2, "m"], ["bU", "bu", 2, "m"], ["d", "d", 2, "m"], ["q", "q", 2, "m"],
];
const NEED_NAMES = { h: "h", n: "n", s: "s", t: "t", alpha: "α", gamma: "γ", e1: "e₁", r1: "r₁", betap: "βP",
                        beta: "β", betal: "βL", l1: "l₁", l2: "l₂" };
const COMPARE_ABSOLUTE = new Set(["hn", "v0", "gamma", "alpha", "beta0", "betap", "beta", "betal", "b1"]);
const sizeClass = (k) => (k >= 100 ? 2 : k >= 75 ? 1 : 0);   // large, normal, medium / small

const compareLabel = (h) => `${h.place} ${h.name || ""} HS${fmt(h.hs, 0)} (${h.hom_no}) · ${h.issued || "?"}` +
  (h.last ? ` · last ${h.last.slice(0, 7)}` : "");

async function renderHillCompare(workspace) {
  if (!state.hillProfiles) {
    workspace.innerHTML = '<p class="placeholder">Loading the certificates …</p>';
    try {
      state.hillProfiles = (await getJson("/api/hill-profiles")).hills;
    } catch (error) {
      workspace.innerHTML = `<p class="placeholder">Certificates could not be loaded: ${escapeHtml(error.message)}</p>`;
      return;
    }
    if (state.page !== "compare") return;
    workspace.replaceChildren();
  }
  const hills = state.hillProfiles;
  const byCert = new Map(hills.map((h) => [String(h.certificate), h]));
  if (!state.compare) {
    // the hill of the competition shown first (its newest certificate)
    const own = state.comp && state.comp.hill_id && hills.find((h) => h.hill_id === state.comp.hill_id);
    state.compare = [own ? String(own.certificate) : null, null, null];
    state.compareRef = 0;
  }
  const chosen = state.compare.map((c) => (c ? byCert.get(c) : null));
  const options = (selected) => '<option value="">–</option>' + hills.map((h) =>
    `<option value="${h.certificate}"${String(h.certificate) === selected ? " selected" : ""}>${escapeHtml(compareLabel(h))}</option>`).join("");
  const pickers = chosen.map((h, i) => `<label class="compare-pick">` +
    `<svg width="26" height="10"><line x1="0" y1="5" x2="26" y2="5" stroke="${COMPARE_COLORS[i][0]}" stroke-width="2.5" stroke-dasharray="${COMPARE_COLORS[i][1]}"/></svg>` +
    `<select data-slot="${i}">${options(state.compare[i])}</select>` +
    `<span class="compare-ref"><input type="radio" name="compare-ref" value="${i}"${state.compareRef === i ? " checked" : ""}> ref</span></label>`).join("");
  const section = document.createElement("section");
  section.className = "compare-page";
  section.innerHTML = `<div class="round-title">Hill compare<span>certificates of the FIS (profile read from the PDF) · ` +
    `${hills.length} with a profile</span></div><div class="compare-pickers">${pickers}</div>` +
    '<div class="compare-body"><div class="compare-graphic"></div><div class="compare-table"></div></div>';
  workspace.append(section);
  section.querySelectorAll("select[data-slot]").forEach((select) => select.addEventListener("change", () => {
    state.compare[Number(select.dataset.slot)] = select.value || null;
    renderWorkspace();
  }));
  section.querySelectorAll('input[name="compare-ref"]').forEach((radio) => radio.addEventListener("change", () => {
    state.compareRef = Number(radio.value);
    renderWorkspace();
  }));
  const shown = chosen.map((h, i) => (h ? { h, i, g: profileGeometry(h.profile) } : null)).filter(Boolean);
  if (!shown.length) {
    section.querySelector(".compare-graphic").innerHTML = '<p class="placeholder">Choose two or three hills.</p>';
    return;
  }
  const ref = shown.find((x) => x.i === state.compareRef) || shown[0];
  section.querySelector(".compare-graphic").innerHTML = compareGraphic(shown, ref) +
    '<button class="png-button" data-png="overlay" title="Save as PNG">PNG</button>';
  section.querySelector(".compare-table").innerHTML = compareTable(shown, ref, hills);
  // below: each hill as on its certificate, large, the whole width
  const sketches = document.createElement("div");
  sketches.className = "compare-sketches";
  sketches.innerHTML = shown.map(({ h, i, g }) => {
    const title = `${h.place} ${h.name || ""} HS${fmt(h.hs, 0)} (${h.hom_no}) · certificate ${h.issued || "?"}`;
    const head = `<div class="compare-sketch-head"><span style="color:${COMPARE_COLORS[i][0]}">${escapeHtml(title)}</span>` +
      (g ? `<button class="png-button" data-png="sketch" title="Save as PNG">PNG</button>` : "") + "</div>";
    return `<div class="compare-sketch" data-name="${escapeHtml(title)}">${head}` +
      (g ? profileSvg({ ...h.profile, hill_name: title,
                        hill_lines: [`${h.place} HS${fmt(h.hs, 0)}`, h.name || "", `certificate (${h.hom_no}) ${h.issued || "?"}`] })
        .replace('class="hill-profile"', 'class="hill-profile wide"')
        : '<p class="compare-note">Profile not complete: no sketch.</p>') + "</div>";
  }).join("");
  section.append(sketches);
  initProfiles(sketches);
  section.querySelectorAll(".png-button").forEach((button) => button.addEventListener("click", () => {
    const holder = button.closest(".compare-sketch") || button.closest(".compare-graphic");
    const svg = holder.querySelector("svg.compare-svg, .hill-profile svg");
    const name = button.dataset.png === "overlay"
      ? `hill-compare ${shown.map(({ h }) => `${h.place} HS${fmt(h.hs, 0)}`).join(" - ")}`
      : holder.dataset.name;
    saveSvgAsPng(svg, name);
  }));
}

// An SVG drawn with the classes of app.css as a PNG (2x, white background):
// the computed styles are written into a copy, which a canvas draws.
function saveSvgAsPng(svg, name) {
  const copy = svg.cloneNode(true);
  const props = ["fill", "stroke", "stroke-width", "stroke-dasharray", "stroke-linecap", "stroke-linejoin",
                 "font-size", "font-weight", "font-family", "text-anchor", "opacity", "fill-opacity"];
  const source = [svg, ...svg.querySelectorAll("*")], target = [copy, ...copy.querySelectorAll("*")];
  source.forEach((element, n) => {
    const style = getComputedStyle(element);
    target[n].setAttribute("style", props.map((prop) => `${prop}:${style.getPropertyValue(prop)}`).join(";"));
  });
  const box = svg.viewBox.baseVal;
  const width = box && box.width ? box.width : svg.clientWidth, height = box && box.height ? box.height : svg.clientHeight;
  copy.setAttribute("width", width);
  copy.setAttribute("height", height);
  copy.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  const image = new Image();
  image.onload = () => {
    const canvas = document.createElement("canvas");
    canvas.width = width * 2;
    canvas.height = height * 2;
    const context = canvas.getContext("2d");
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const link = document.createElement("a");
    link.download = `${name.replace(/[\/:*?"<>|·]+/g, " ").replace(/\s+/g, " ").trim()}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  };
  image.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(new XMLSerializer().serializeToString(copy));
}

// Landing hill as points (T, O, curve to P, K, L, curve to U, outrun).
function landingPoints(g) {
  const bezier = (a, c, b, n = 40) => Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    return [(1 - t) ** 2 * a[0] + 2 * (1 - t) * t * c[0] + t * t * b[0], (1 - t) ** 2 * a[1] + 2 * (1 - t) * t * c[1] + t * t * b[1]];
  });
  return [g.T, g.O, ...bezier(g.O, g.C2, g.P), g.K, ...bezier(g.L, g.C3, g.U), g.end];
}
function heightAt(points, x) {
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]];
    if (a[0] <= x && x <= b[0] && b[0] > a[0]) return a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]);
  }
  return null;
}

function compareGraphic(shown, ref) {
  const drawn = shown.filter((x) => x.g);
  const missing = shown.filter((x) => !x.g).map((x) => escapeHtml(`${x.h.place} HS${fmt(x.h.hs, 0)}`) +
    ` (${PROFILE_NEED.filter((key) => x.h.profile[key] === undefined).map((key) => NEED_NAMES[key] || key).join(", ")} missing)`);
  if (!drawn.length) return `<p class="placeholder">No complete profile: ${missing.join(", ")}.</p>`;
  const all = drawn.flatMap(({ g }) => [g.S, g.F, g.T, g.O, g.P, g.K, g.L, g.U, g.end]);
  const minX = Math.min(...all.map((q) => q[0])) - 6, maxX = Math.max(...all.map((q) => q[0])) + 6;
  const minY = Math.min(...all.map((q) => q[1])) - 6, maxY = Math.max(...all.map((q) => q[1])) + 8;
  const W = 760, scale = (W - 50) / (maxX - minX), top = Math.round((maxY - minY) * scale) + 10;
  const X = (x) => (40 + (x - minX) * scale).toFixed(1), Y = (y) => (6 + (maxY - y) * scale).toFixed(1);
  const pt = (q) => `${X(q[0])},${Y(q[1])}`;
  let out = `<line x1="${X(minX)}" y1="${Y(0)}" x2="${X(maxX)}" y2="${Y(0)}" class="cmp-axis"/>` +
    `<line x1="${X(0)}" y1="${Y(minY)}" x2="${X(0)}" y2="${Y(maxY)}" class="cmp-axis"/>`;
  for (const { g, i } of drawn) {
    const [color, dash] = COMPARE_COLORS[i];
    const style = `fill="none" stroke="${color}" stroke-width="2" stroke-dasharray="${dash}" stroke-linejoin="round"`;
    out += `<path d="M${pt(g.S)} L${pt(g.F)} Q${pt(g.C1)} ${pt(g.E)} L${pt(g.T)}" ${style}/>` +
      `<path d="M${pt(g.T)} L${pt(g.O)} Q${pt(g.C2)} ${pt(g.P)} L${pt(g.K)} L${pt(g.L)} Q${pt(g.C3)} ${pt(g.U)} L${pt(g.end)}" ${style}/>` +
      ["P", "K", "L", "U"].map((m) => `<circle cx="${X(g[m][0])}" cy="${Y(g[m][1])}" r="3" fill="${color}"/>`).join("");
  }
  // an incomplete profile: K at least (from h and n), where it is known
  for (const { h, i, g } of shown) {
    if (g || h.profile.n === undefined || h.profile.h === undefined) continue;
    const [color] = COMPARE_COLORS[i];
    const k = [h.profile.n, -h.profile.h];
    out += `<path d="M${pt([0, 0])} L${pt([0, -(h.profile.s || 0)])}" stroke="${color}" stroke-width="2"/>` +
      `<circle cx="${X(k[0])}" cy="${Y(k[1])}" r="4.5" fill="none" stroke="${color}" stroke-width="2"/>` +
      `<text x="${Number(X(k[0])) - 8}" y="${Number(Y(k[1])) + 16}" class="cmp-label" style="fill:${color}">K</text>`;
  }
  const g0 = ref.g || drawn[0].g;
  out += `<text x="${Number(X(0)) + 5}" y="${Number(Y(0)) - 6}" class="cmp-label">T</text>` +
    ["P", "K", "L", "U"].map((m) => `<text x="${Number(X(g0[m][0])) + 6}" y="${Number(Y(g0[m][1])) - 6}" class="cmp-label">${m}</text>`).join("");
  // the height difference of the landing hills to the reference [m]
  const refPoints = ref.g ? landingPoints(ref.g) : null;
  const end = ref.g ? ref.g.end[0] : 0;
  const curves = drawn.filter((x) => x !== ref && refPoints).map(({ g, i }) => {
    const points = landingPoints(g);
    const values = [];
    for (let x = 0; x <= end; x += 1) {
      const a = heightAt(points, x), b = heightAt(refPoints, x);
      if (a !== null && b !== null) values.push([x, a - b]);
    }
    return { i, values };
  });
  const most = Math.max(2, ...curves.flatMap((c) => c.values.map(([, v]) => Math.abs(v))));
  const step = most > 20 ? 10 : most > 8 ? 5 : 2;
  const limit = Math.ceil(most / step) * step;
  const height = 170, mid = top + 30 + height / 2, dy = (height / 2) / limit;
  let diff = `<text x="40" y="${top + 18}" class="cmp-title">Landing hill: height difference to the reference [m]</text>`;
  for (let v = -limit; v <= limit; v += step) {
    diff += `<line x1="${X(0)}" y1="${(mid - v * dy).toFixed(1)}" x2="${X(Math.min(maxX, end))}" y2="${(mid - v * dy).toFixed(1)}" class="${v === 0 ? "cmp-zero" : "cmp-grid"}"/>` +
      `<text x="${Number(X(0)) - 6}" y="${(mid - v * dy + 4).toFixed(1)}" class="cmp-tick" text-anchor="end">${v > 0 ? "+" : ""}${v}</text>`;
  }
  for (const m of ["K", "L", "U"]) {
    const x = X(ref.g ? ref.g[m][0] : 0);
    diff += `<line x1="${x}" y1="${mid - height / 2}" x2="${x}" y2="${mid + height / 2}" class="cmp-grid"/><text x="${x}" y="${mid + height / 2 + 14}" class="cmp-tick" text-anchor="middle">${m}</text>`;
  }
  for (const { i, values } of curves) {
    const [color, dash] = COMPARE_COLORS[i];
    diff += `<path d="${values.map(([x, v], n) => `${n ? "L" : "M"}${X(x)},${(mid - v * dy).toFixed(1)}`).join(" ")}" fill="none" stroke="${color}" stroke-width="2" stroke-dasharray="${dash}"/>`;
  }
  if (!curves.length) diff += `<text x="${X(0)}" y="${mid - 8}" class="cmp-tick">choose a second hill</text>`;
  const total = mid + height / 2 + 24;
  return `<svg viewBox="0 0 ${W} ${total.toFixed(0)}" class="compare-svg">${out}${diff}</svg>` +
    (missing.length ? `<p class="compare-note">Profile not complete, only K drawn (circle): ${missing.join("; ")}</p>` : "");
}

function compareTable(shown, ref, hills) {
  const k = ref.h.profile.k || ref.h.k;
  const peers = hills.filter((h) => sizeClass(h.profile.k || h.k) === sizeClass(k));
  const className = ["medium and small", "normal", "large"][sizeClass(k)];
  const head = shown.map(({ h, i }) => `<th style="color:${COMPARE_COLORS[i][0]}">${escapeHtml(h.place)}<br><small>HS${fmt(h.hs, 0)}${h === ref.h ? " · ref" : ""}</small></th>`).join("");
  const body = COMPARE_ROWS.map(([name, key, digits, unit]) => {
    if (!key) return `<tr class="cmp-group"><td colspan="${shown.length + 2}">${name}</td></tr>`;
    const relative = !COMPARE_ABSOLUTE.has(key);
    const own = (h) => h.profile[key] ?? null;
    const scaled = (h) => (own(h) === null ? null : relative ? own(h) / (h.profile.k || h.k) : own(h));
    const refValue = own(ref.h);
    const cells = shown.map(({ h }) => {
      const v = own(h);
      if (v === null) return "<td>–</td>";
      const delta = h !== ref.h && refValue !== null ? v - refValue : null;
      const tag = delta === null || Math.abs(delta) < 0.005 ? ""
        : `<small class="${delta > 0 ? "cmp-up" : "cmp-down"}">${delta > 0 ? "+" : ""}${fmt(delta, digits)}</small>`;
      return `<td>${fmt(v, digits)}${tag}</td>`;
    }).join("");
    // range of the size class (lengths relative to K), the hills as marks
    const values = peers.map(scaled).filter((v) => v !== null).sort((a, b) => a - b);
    let range = "";
    if (values.length >= 3) {
      const [lo, hi, med] = [values[0], values[values.length - 1], values[Math.floor(values.length / 2)]];
      const pad = (hi - lo) * 0.08 || 1, a = lo - pad, b = hi + pad, w = 120;
      const X = (v) => (((Math.max(a, Math.min(b, v)) - a) / (b - a)) * w).toFixed(1);
      const marks = shown.map(({ h, i }) => {
        const v = scaled(h);
        if (v === null) return "";
        const [color] = COMPARE_COLORS[i], x = Number(X(v));
        return i === 0 ? `<circle cx="${x}" cy="7" r="4" fill="${color}"/>`
          : i === 1 ? `<rect x="${x - 3.5}" y="3.5" width="7" height="7" fill="${color}"/>`
            : `<path d="M${x},2.5 L${x + 4.5},11 L${x - 4.5},11 Z" fill="${color}"/>`;
      }).join("");
      const tip = `${className} hills: ${values.length} certificates · ${relative ? `${name} ÷ K` : name} ` +
        `${fmt(lo, 3)} – ${fmt(hi, 3)}, median ${fmt(med, 3)}`;
      range = `<svg width="${w}" height="14"><title>${escapeHtml(tip)}</title><rect x="${X(lo)}" y="4" width="${(X(hi) - X(lo)).toFixed(1)}" height="6" rx="3" class="cmp-range"/>` +
        `<line x1="${X(med)}" y1="1" x2="${X(med)}" y2="13" class="cmp-median"/>${marks}</svg>`;
    }
    return `<tr><td>${name}${unit ? ` <span class="cmp-unit">${unit}</span>` : ""}</td>${cells}<td class="cmp-range-cell">${range}</td></tr>`;
  }).join("");
  return `<table class="compare-values"><thead><tr><th></th>${head}<th>range of the ${className} hills<br><small>lengths ÷ K · line: median</small></th></tr></thead>` +
    `<tbody>${body}</tbody></table>`;
}

// ---------- ☰ › Admin: the users (admins only) ----------
// Admins: updates, lists, users; users: read. New users and resets get a
// start password, shown once here, to be changed at the first login.
async function renderAdminPage(workspace, shownPassword = null) {
  if (!isAdmin()) {
    workspace.innerHTML = '<p class="placeholder">Only for admins.</p>';
    return;
  }
  let list;
  try {
    list = (await getJson("/api/users")).users;
  } catch (error) {
    workspace.innerHTML = `<p class="placeholder">Users could not be loaded: ${escapeHtml(error.message)}</p>`;
    return;
  }
  if (state.page !== "admin") return;
  const when = (iso) => (iso ? iso.replace("T", " ").slice(0, 16) : "–");
  const rows = list.map((u) => `<tr data-name="${escapeHtml(u.name)}"><td><b>${escapeHtml(u.name)}</b>` +
    `${u.name === state.user ? " <small>(you)</small>" : ""}</td>` +
    `<td><select data-action="role"${u.name === state.user ? " disabled" : ""}>` +
    ["admin", "user"].map((r) => `<option${r === u.role ? " selected" : ""}>${r}</option>`).join("") + "</select></td>" +
    `<td>${when(u.last_login)}</td><td>${when(u.created)}</td>` +
    `<td class="${u.failed_24h ? "red" : ""}">${u.failed_24h || ""}</td>` +
    `<td>${u.must_change ? "start password" : ""}</td>` +
    `<td><button data-action="reset">New start password</button>` +
    (u.name === state.user ? "" : ` <button data-action="delete">Delete</button>`) + "</td></tr>").join("");
  const section = document.createElement("section");
  section.className = "admin-page";
  section.innerHTML = `<div class="round-title">Users<span>admin: updates, lists, users · user: read · ` +
    `5 failed logins: locked 15 minutes</span></div>` +
    (shownPassword ? `<div class="admin-password">Start password for <b>${escapeHtml(shownPassword.name)}</b>: ` +
      `<code>${escapeHtml(shownPassword.password)}</code> <button data-copy>Copy</button>` +
      `<small>shown only now · to be changed at the first login</small></div>` : "") +
    `<table class="ranking-table admin-table"><thead><tr><th>Name</th><th>Role</th><th>Last login</th><th>Created</th>` +
    `<th title="Failed logins in the last 24 hours">Failed 24 h</th><th></th><th></th></tr></thead><tbody>${rows}</tbody></table>` +
    `<form class="admin-new"><b>New user</b> <input name="name" placeholder="Name" required pattern="[A-Za-z0-9._@\\-]{2,40}">` +
    `<select name="role"><option value="user">user</option><option value="admin">admin</option></select> <button type="submit">Create</button></form>`;
  workspace.replaceChildren(section);
  const call = async (path, options, done) => {
    try {
      const data = await getJson(path, { headers: { "Content-Type": "application/json" }, ...options });
      renderAdminPage(workspace, data.password ? data : null);
      if (done) toast(done);
    } catch (error) {
      toast(error.message);
    }
  };
  section.querySelector(".admin-new").addEventListener("submit", (event) => {
    event.preventDefault();
    const form = new FormData(event.target);
    call("/api/users", { method: "POST", body: JSON.stringify({ action: "create", name: form.get("name"), role: form.get("role") }) });
  });
  section.querySelectorAll("tr[data-name]").forEach((row) => {
    const name = row.dataset.name, path = `/api/users/${encodeURIComponent(name)}`;
    row.querySelector('[data-action="role"]').addEventListener("change", (event) =>
      call(path, { method: "POST", body: JSON.stringify({ action: "role", role: event.target.value }) }, `${name}: ${event.target.value}`));
    row.querySelector('[data-action="reset"]').addEventListener("click", () => {
      if (confirm(`New start password for ${name}? The old password stops working and ${name} is logged out.`)) {
        call(path, { method: "POST", body: JSON.stringify({ action: "reset" }) });
      }
    });
    const remove = row.querySelector('[data-action="delete"]');
    if (remove) remove.addEventListener("click", () => {
      if (confirm(`Delete ${name}?`)) call(path, { method: "DELETE" }, `${name} deleted`);
    });
  });
  const copy = section.querySelector("[data-copy]");
  if (copy) copy.addEventListener("click", () => navigator.clipboard.writeText(shownPassword.password).then(() => toast("Copied")));
}
