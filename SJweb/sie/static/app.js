"use strict";
// SIE competition page: top bar, competition picker, tabs and the Gate tab.

const FIXED_TABS = ["Info", "Gate", "Speed", "Wind", "Distance", "DGW1", "DGW2", "Jury", "Points"];
const CHART_TABS = FIXED_TABS.filter((tab) => tab !== "Info");
// Resistor colour code by the last digit of the gate: 0 black, 1 brown, 2 red …
const GATE_COLORS = ["#111111", "#8b4513", "#e00000", "#ff8c00", "#ffd800",
                     "#1e9e3a", "#1f5fd6", "#8a2be2", "#8c8c8c", "#ffffff"];
const FAVOURITE = "#e00000";
const NOT_JUMPED = ["DNS", "NPS", "DSQ"];
const SETTINGS_KEY = "sie.settings";

const state = {
  competitions: [],
  flags: new Set(),          // NSAs with a flag (/flags/SUI.svg)
  comp: null,
  page: "competition",       // competition / jumper
  jumpers: null,             // jumper picker list (loaded on the first visit)
  jumper: null,              // the jumper shown: {jumper, events}
  jumperTab: "Jumps",        // tab of the jumper page
  listKind: "jumpers",       // lists page: jumpers / hills
  lists: {},                 // loaded lists {jumpers: [...], hills: [...]}
  listSearch: "",
  user: null,                // logged in (may edit the lists)
  hiddenTypes: new Set(),    // round types (T, P, Q, W) hidden on the jumper page
  hiddenGroups: new Set(),   // competition levels (AC, FC, COC, WC, WM) hidden on the jumper page
  hillsRef: "",              // Hills, Form: behind the 1st (""), 10th ("_10") or 30th ("_30") of the round
  formRef: "",
  speedRef: "all",           // Speed: ±Med of the gate ("all") or behind the 1st / 10th / 30th fastest
  hillsOpen: new Set(),      // Hills: rows opened (hill, hill|year, hill|year|event)
  tab: "Gate",
  genders: new Set(["M", "W", "A"]),
  favNsas: new Set(),        // favourite NSAs (star in the title bar), none by default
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
    if (saved.tab) state.tab = saved.tab;
    if (saved.page === "jumper") state.page = "jumper";
    state.lastJumperId = saved.jumperId || null;   // shown again when switching to the jumper page
    return saved;
  } catch {
    return {};
  }
}

function saveSettings() {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify({
    genders: [...state.genders], favNsas: [...state.favNsas], tab: state.tab,
    compId: state.comp ? state.comp.comp_id : null, page: state.page,
    jumperId: state.jumper ? state.jumper.jumper.fis_code : state.lastJumperId || null,
  }));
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
const jumperText = (p) => `${p.nsa || "–"} ${p.surname || ""} ${p.firstname || ""} (${p.fis_code})`.replace(/\s+/g, " ");

function filteredJumpers() {
  const words = $("#search").value.toLowerCase().split(/\s+/).filter(Boolean);
  const letters = new Set(words.filter((w) => ["m", "w"].includes(w)).map((w) => w.toUpperCase()));
  const texts = words.filter((w) => !["m", "w"].includes(w));
  const found = (state.jumpers || []).filter((p) =>
    (!p.gender || state.genders.has(p.gender)) &&
    (!letters.size || letters.has(p.gender)) &&
    texts.every((word) => jumperText(p).toLowerCase().includes(word)));
  const fav = (p) => (state.favNsas.has(p.nsa) ? 0 : 1);
  return found.sort((a, b) => fav(a) - fav(b));   // stable: NSA, name as from the API
}

const pickerItems = () => (state.page === "jumper"
  ? filteredJumpers().map((p) => ({ id: p.fis_code, text: jumperText(p),
                                    selected: state.jumper && state.jumper.jumper.fis_code === p.fis_code }))
  : filteredCompetitions().map((c) => ({ id: c.id, text: c.name,
                                         selected: state.comp && c.id === state.comp.comp_id })));

function selectItem(id) {
  if (state.page === "jumper") selectJumper(id); else selectCompetition(id);
}

function renderPicker() {
  const list = $("#competition-list");
  const items = pickerItems();
  list.replaceChildren();
  if (!items.length) {
    const li = document.createElement("li");
    li.className = "empty";
    li.textContent = state.page === "jumper" ? (state.jumpers ? "No jumper found" : "Loading …")
      : "No competition found";
    list.append(li);
    return;
  }
  for (const item of items.slice(0, 400)) {
    const li = document.createElement("li");
    li.textContent = item.text;
    li.dataset.id = item.id;
    li.setAttribute("role", "option");
    if (item.selected) li.classList.add("selected");
    li.addEventListener("click", () => { closePanels(); selectItem(item.id); });
    list.append(li);
  }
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
  const items = [...document.querySelectorAll("#competition-list li[data-id]")];
  if (!items.length) return;
  let index = items.findIndex((li) => li.classList.contains("active"));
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
// «Update DB»: FIS calendar → new PDFs → workbooks → import, as a job on the
// server (sie/update.py). The popup follows its steps and output; a running
// job is shown again when the popup is opened later.
const STEP_ICONS = { waiting: "○", running: "◐", done: "✓", error: "✗" };

async function updateDatabase() {
  closePanels();
  $("#update-status").className = "";
  $("#update-status").textContent = "Starting …";
  $("#update-steps").replaceChildren();
  $("#update-output").textContent = "";
  $("#update-missing").replaceChildren();
  $("#update-dialog").showModal();
  try {
    showUpdate(await getJson("/api/refresh", { method: "POST" }));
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
  status.textContent = job.running
    ? `Season ${job.season}: running since ${(job.started || "").slice(11, 16)}${others} …`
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
  } else if (job.ok) {
    reloadCompetitions();
  }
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
  try {
    const data = await getJson("/api/competitions");
    state.competitions = data.competitions;
    state.lastUpdate = data.last_update;
    showLastUpdate();
  } catch (error) { /* the next page load shows them */ }
}

// ---------- competition ----------
async function selectCompetition(id) {
  try {
    state.comp = await getJson(`/api/competition/${id}`);
  } catch (error) {
    toast(`Competition could not be loaded: ${error.message}`);
    return;
  }
  state.hiddenRounds.clear();
  $("#picker-label").textContent = state.comp.name;
  renderFavourites();
  const tabs = new Set([...FIXED_TABS, ...state.comp.rounds.map((r) => r.tab)]);
  if (!tabs.has(state.tab)) state.tab = "Gate";
  history.replaceState(null, "", `#comp=${id}&tab=${state.tab}`);
  saveSettings();
  renderTabs();
  renderWorkspace();
}

// ---------- pages: Competition / Jumper ----------
async function setPage(page) {
  state.page = page;
  document.querySelectorAll("#pages button").forEach((b) => b.classList.toggle("active", b.dataset.page === page));
  $("#picker").hidden = page === "lists";
  if (page === "lists") {
    renderTabs();
    history.replaceState(null, "", `#list=${state.listKind}`);
    renderFavourites();
    renderWorkspace();
    loadList(state.listKind);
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

async function selectJumper(fisCode) {
  try {
    state.jumper = await getJson(`/api/jumper/${fisCode}`);
  } catch (error) {
    toast(`Jumper could not be loaded: ${error.message}`);
    return;
  }
  const person = state.jumper.jumper;
  if (!person.nsa && state.jumpers) Object.assign(person, state.jumpers.find((p) => p.fis_code === fisCode) || {});
  $("#picker-label").textContent = jumperText(person);
  history.replaceState(null, "", `#jumper=${fisCode}`);
  saveSettings();
  renderWorkspace();
}

// ---------- tabs ----------
const JUMPER_TABS = ["Jumps", "Form", "Results", "Speed", "Jury", "Hills"];

function renderJumperTabs() {
  const nav = $("#tabs");
  nav.replaceChildren();
  for (const name of JUMPER_TABS) {
    const button = document.createElement("button");
    button.textContent = name;
    if (name === state.jumperTab) button.classList.add("active");
    button.addEventListener("click", () => {
      state.jumperTab = name;
      renderJumperTabs();
      renderWorkspace();
    });
    nav.append(button);
  }
}

function renderTabs() {
  if (state.page === "jumper") { renderJumperTabs(); return; }
  if (state.page === "lists") { renderListTabs(); return; }
  const nav = $("#tabs");
  nav.replaceChildren();
  const rounds = state.comp ? state.comp.rounds : [];
  const add = (name, extraClass, title) => {
    const button = document.createElement("button");
    button.textContent = name;
    if (title) button.title = title;
    if (extraClass) button.classList.add(extraClass);
    if (name === state.tab) button.classList.add("active");
    button.addEventListener("click", () => {
      state.tab = name;
      if (state.comp) history.replaceState(null, "", `#comp=${state.comp.comp_id}&tab=${name}`);
      saveSettings();
      renderTabs();
      renderWorkspace();
    });
    nav.append(button);
  };
  FIXED_TABS.forEach((name) => add(name));
  rounds.forEach((r) => add(r.tab, "round-tab", `${r.label} · ${r.date || ""}`));
}

// ---------- workspace ----------
function disposeCharts() {
  state.charts.forEach((chart) => chart.dispose());
  state.charts = [];
}

function renderWorkspace() {
  disposeCharts();
  const workspace = $("#workspace");
  workspace.replaceChildren();
  renderRoundChips();
  chartSize();
  const jumperShown = state.page === "jumper" && Boolean(state.jumper);
  $("#types").hidden = !(jumperShown && state.jumperTab !== "Results");
  $("#groups").hidden = !jumperShown;
  document.querySelectorAll("#types .toggle").forEach((b) => b.setAttribute("aria-pressed", !state.hiddenTypes.has(b.dataset.type)));
  document.querySelectorAll("#groups .toggle").forEach((b) => b.setAttribute("aria-pressed", !state.hiddenGroups.has(b.dataset.group)));
  if (state.page === "jumper") {
    renderJumperPage(workspace);
    return;
  }
  if (state.page === "lists") {
    renderListsPage(workspace);
    return;
  }
  if (!state.comp) {
    workspace.innerHTML = '<p class="placeholder">Choose a competition.</p>';
    return;
  }
  const round = state.comp.rounds.find((r) => r.tab === state.tab);
  if (state.tab === "Gate") {
    renderGateTab(workspace);
  } else if (state.tab === "DGW1") {
    renderDgw1(workspace);
  } else if (TAB_CHARTS[state.tab]) {
    renderChartTab(workspace, state.tab);
  } else if (round) {
    renderRoundTab(workspace, round);
  } else {
    const p = document.createElement("p");
    p.className = "placeholder";
    p.textContent = `${state.tab}: coming soon.`;
    workspace.append(p);
  }
}

// «Rounds 7/7» in the title bar (chart tabs only): a list to show or hide rounds.
function renderRoundChips() {
  const shown = state.page === "competition" && Boolean(state.comp) && CHART_TABS.includes(state.tab);
  $("#rounds").hidden = !shown;
  if (!shown) { $("#rounds-panel").hidden = true; return; }
  const rounds = state.comp.rounds;
  const visible = rounds.filter((r) => !state.hiddenRounds.has(r.tab)).length;
  $("#rounds-label").textContent = `Rounds ${visible}/${rounds.length}`;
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

// Favourite NSAs: star left of «Rounds» (empty: none, full: at least one); the
// list shows the NSAs of the competition and the chosen ones, click toggles.
function renderFavourites() {
  const star = $("#fav-button");
  const favs = [...state.favNsas].sort();
  star.textContent = favs.length ? "\u2605" : "\u2606";
  star.classList.toggle("on", favs.length > 0);
  star.title = favs.length ? `Favourite NSA: ${favs.join(", ")}` : "Favourite NSA: none";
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
      renderFavourites();
      renderWorkspace();
    });
    list.append(li);
  }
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

function isFavourite(jump) {
  return state.favNsas.has(jump.country);
}

function hasFlag(jump) {
  return isFavourite(jump) && state.flags.has(jump.country);
}

const COACH_COLORS = { true: "#138a36", false: FAVOURITE, null: "#8c8c8c" };

// Gate drawn: the gate jumped, NPS and DSQ (no gate) at the jury gate of the moment.
function shownGate(jump) {
  return jump.gate ?? jump.gate_now;
}

function point(jump, round, value) {
  const color = gateColor(shownGate(jump));
  const item = { value, jump, round, symbol: "circle", symbolSize: 12,
                 itemStyle: { color: sphere(color), borderColor: "#333", borderWidth: 0.6 } };
  if (jump.status === "NPS") {
    item.symbol = "diamond";
    item.symbolSize = 15;
    item.itemStyle = { color: "#ffffff", borderColor: "#111", borderWidth: 1.2 };
  } else if (jump.status === "DSQ") {
    item.symbol = "triangle";
    item.symbolSize = 14;
  } else if (hasFlag(jump)) {
    item.symbol = `image:///flags/${jump.country}.svg`;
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
  return item;
}

// Behind a flag: a ring in the gate colour.
function flagRing(jump, round, value) {
  return { value, jump, round, symbol: "circle", symbolSize: 18,
           itemStyle: { color: sphere(gateColor(shownGate(jump))), borderColor: "#333", borderWidth: 0.6 } };
}

// Coach request: dotted circle, green successful (>= HS 95 %), red not, grey unknown.
function coachCircle(jump, round, value) {
  const success = jump.coach_success === undefined ? null : jump.coach_success;
  return { value, jump, round, symbol: "circle", symbolSize: hasFlag(jump) ? 25 : 21,
           itemStyle: { color: "rgba(0,0,0,0)", borderColor: COACH_COLORS[success],
                        borderWidth: 2, borderType: "dotted" } };
}

function scatterSeries(items, round, valueOf) {
  const jumped = items.filter((j) => !NOT_JUMPED.includes(j.status));
  return [
    { type: "scatter", z: 2, data: jumped.filter(hasFlag).map((j) => flagRing(j, round, valueOf(j))) },
    { type: "scatter", z: 3, data: items.map((j) => point(j, round, valueOf(j))) },
    { type: "scatter", z: 4, silent: true,
      data: jumped.filter((j) => j.coach_gate).map((j) => coachCircle(j, round, valueOf(j))) },
  ];
}

// ---------- tooltip ----------
function fmt(value, digits = 1) {
  return value === null || value === undefined ? "" : Number(value).toFixed(digits);
}

function rankText(rank, of) {
  if (rank === null || rank === undefined) return "";
  return of ? `${rank}/${of}` : `${rank}.`;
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
    const judges = [jump.j_a, jump.j_b, jump.j_c, jump.j_d, jump.j_e]
      .filter((v) => v !== null).map((v) => fmt(v)).join(" ");
    row(`Jury <span class="judges">${judges}</span>`, fmt(jump.jpts), rankText(jump.jury_rank, jump.jury_rank_of));
  }
  if (jump.rpts !== null) row("Roundpoints", fmt(jump.rpts), rankText(jump.round_rank ?? jump.rpts_rank, jump.rpts_rank_of), "total");
  if (jump.dgw !== null) {
    rows.push('<tr class="gap"><td colspan="3"></td></tr>');
    row("DGW", fmt(jump.dgw), rankText(jump.dgw_rank, jump.dgw_rank_of));
  }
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
  tas:      { name: "True Air Speed (TAS) [km/h]", value: (j) => j.tas, step: 0.5, fixed: true },
  distance: { name: "Distance [m]", value: (j) => j.distance, step: 5 },
  wind:     { name: "Wind [m/s]", value: (j) => j.wind, step: 0.5 },
  dg:       { name: "Distance + Gate [m]", value: (j) => j.dg, step: 5 },
  dgw:      { name: "DGW [m]", value: (j) => j.dgw, step: 5 },
  jpts:     { name: "Jury points", value: (j) => j.jpts, step: 1 },
  rpts:     { name: "Round points", value: (j) => j.rpts, step: 5 },
};

// Charts of the tabs: [x, y, options] per chart of a round.
const TAB_CHARTS = {
  Speed: [["speed", "wind"], ["speed", "distance", { trend: true }], ["tas", "wind", { scaleOf: "speed" }],
          ["group", "nsa"], ["group", "ski"]],
  Wind: [["order", "wind", { connect: true }], ["distance", "wind"], ["dg", "wind", { trend: true }]],
  Distance: [["order", "distance", { connect: true }], ["distance", "nsa", { median: true }],
             ["distance", "year", { median: true }]],
  DGW2: [["order", "dgw"], ["dgw", "wind"]],
  Jury: [["distance", "jpts", { trend: true, slope: "Jury/Distance", unit: "points per m" }], ["order", "jpts"]],
  Points: [["order", "rpts"], ["dgw", "rpts", { trend: true }]],
};

const TITLE_HEIGHT = 30;   // round title above a row of charts
const ROW_GAP = 14;

function chartSize() {
  const workspace = $("#workspace");
  const width = Math.max(470, Math.floor((workspace.clientWidth - 32 - 2 * 10) / 3));
  const legendHeight = 34;
  const height = Math.max(220, Math.floor((workspace.clientHeight - legendHeight - 3 * (TITLE_HEIGHT + ROW_GAP) - 10) / 3));
  workspace.style.setProperty("--chart-width", `${width}px`);
  workspace.style.setProperty("--chart-height", `${height}px`);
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
    xAxis: { type: "value", name: xName, nameLocation: "middle", nameGap: 24,
             nameTextStyle: { fontWeight: 600, fontSize: 11 }, axisLabel: { fontSize: 10 } },
    yAxis: { type: "value", name: yName, nameLocation: "middle", nameGap: 34,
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

// Click on a ball: its tooltip stays (several possible); click on it closes it.
function pinOnClick(chart, element) {
  chart.on("click", (params) => {
    if (!params.data || !(params.data.jump || params.data.tip)) return;
    const workspace = $("#workspace");
    const box = document.createElement("div");
    box.className = "pinned-tip";
    box.title = "Click to close";
    box.innerHTML = params.data.tip || `<div class="round">${params.data.round.tab} ${params.data.round.label}</div>` +
      tooltip(params.data.jump, params.data.round);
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

function makeChart(element, option) {
  const chart = echarts.init(element);
  chart.setOption(option);
  pinOnClick(chart, element);
  state.charts.push(chart);
  return chart;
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

function legend(workspace, gates, withJuryLine) {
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
    '<span><i class="dotted"></i>Coach request &ge; HS 95 %</span>' +
    '<span><i class="dotted red"></i>Coach request &lt; HS 95 %</span>' +
    '<span><i class="diamond" style="background:#fff"></i>NPS</span>' +
    '<span><i class="triangle"></i>DSQ</span>' +
    (withJuryLine ? '<span><i class="line"></i>Jury gate</span>' : '<span><i class="line solid"></i>Trend</span>');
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
  row.innerHTML = `<div class="round-title">${round.tab} ${round.label}` +
    `<span>${round.date || ""} · ${count} jumps</span></div>` +
    `<div class="charts">${'<div class="chart"></div>'.repeat(charts)}</div>`;
  workspace.append(row);
  return [...row.querySelectorAll(".chart")];
}

const jumpedOf = (round) => round.jumps.filter((j) => j.order !== null && !NOT_JUMPED.includes(j.status));

// ---------- Gate tab ----------
function renderGateTab(workspace) {
  const gates = competitionGates();
  const gateMin = gates.length ? gates[0] - 1 : 0;
  const gateMax = gates.length ? gates[gates.length - 1] + 1 : 1;
  const maxStart = Math.max(1, ...state.comp.rounds.flatMap((r) => r.jumps.map((j) => j.order || 0)));
  legend(workspace, gates, true);
  const distanceRange = axisSpec("distance", state.comp.rounds.flatMap(jumpedOf), true).range;
  for (const round of state.comp.rounds) {
    if (state.hiddenRounds.has(round.tab)) continue;
    const jumps = round.jumps.filter((j) => j.order !== null && shownGate(j) !== null);
    const divs = roundRow(workspace, round, jumpedOf(round).length, 3);
    if (!jumps.length) {
      divs.forEach((d) => { d.innerHTML = '<p class="placeholder">No gate data.</p>'; });
      continue;
    }
    gateByStartOrder(divs[0], round, jumps, gateMin, gateMax, maxStart);
    gateByValue(divs[1], round, jumps, gateMin, gateMax, "speed");
    gateByValue(divs[2], round, jumps, gateMin, gateMax, "distance", distanceRange);
  }
}

function gateByStartOrder(element, round, jumps, gateMin, gateMax, maxStart) {
  const option = baseOption("Start order", "Gate");
  Object.assign(option.xAxis, { min: 0, max: maxStart + 1 });
  stepAxis(option.xAxis, 1, false);
  gateAxes(option, round, gateMin, gateMax);
  option.series = [
    { type: "line", step: "middle", data: jumps.map((j) => [j.order, j.gate_now]), symbol: "none",
      silent: true, z: 1, lineStyle: { color: "#888", type: "dashed", width: 1.5 } },
    ...scatterSeries(jumps, round, (j) => [j.order, shownGate(j)]),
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
  const shown = jumps.filter((j) => q.value(j) !== null && q.value(j) !== undefined && j.gate !== null);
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
  makeChart(element, option);
}

// ---------- median markers ----------
// A flat triangle just below the line of a group (gate, NSA, year ...), tip up
// at the median, so the balls of the group sit on it like on a balance.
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

function medianSeries(groups, lineOf, colorOf, label) {
  const data = [...groups].map(([g, values]) => {
    const m = median(values);
    const point = { value: [m, lineOf(g) - 0.3],
                    itemStyle: { color: colorOf ? colorOf(g) : "#555", borderColor: "#333", borderWidth: 1 } };
    if (label) point.label = { show: true, position: "right", fontSize: 10, color: "#222", formatter: label(m) };
    return point;
  });
  return { type: "scatter", symbol: "triangle", symbolSize: [14, 7], silent: true, z: 4, data };
}

// ---------- Speed, Wind, Distance, DGW2, Jury, Points ----------
function renderChartTab(workspace, tab) {
  legend(workspace, competitionGates(), false);
  const specs = TAB_CHARTS[tab];
  // One scale for all rounds of the competition, so the rounds can be compared.
  const all = state.comp.rounds.flatMap(jumpedOf);
  for (const round of state.comp.rounds) {
    if (state.hiddenRounds.has(round.tab)) continue;
    const jumps = jumpedOf(round);
    if (tab === "Jury" && !jumps.some((j) => j.jpts !== null)) continue;   // training: no judges
    const used = specs.filter(([, y]) => y !== "ski" || all.some((j) => j.ski_brand));
    const elements = roundRow(workspace, round, jumps.length, used.length);
    used.forEach(([x, y, options], i) => (x === "group"
      ? groupSpeedChart(elements[i], round, jumps, all, y)
      : scatterChart(elements[i], round, jumps, all, x, y, options || {})));
  }
}

// Category axis (NSA, year of birth): values are the index in the list.
function categories(all, key) {
  const values = [...new Set(all.map((j) => (key === "nsa" ? j.country : j.birth_year))
    .filter((v) => v !== null && v !== undefined))];
  // The highest index is on top: NSA A..Z from the top, the oldest year on top.
  return key === "nsa" ? values.sort().reverse() : values.sort((a, b) => b - a);
}

function axisSpec(key, all, across) {
  if (key === "nsa" || key === "year") {
    const list = categories(all, key);
    const index = new Map(list.map((v, i) => [v, i]));
    return {
      name: key === "nsa" ? "NSA" : "Year of birth", step: 1, fixed: true, text: (v) => list[v] ?? "",
      value: (j) => index.get(key === "nsa" ? j.country : j.birth_year) ?? null,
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
  return [[x1, my + slope * (x1 - mx)], [x2, my + slope * (x2 - mx)]];
}

function scatterChart(element, round, jumps, all, xKey, yKey, options) {
  const x = axisSpec(xKey, all, true);
  const y = axisSpec(yKey, all, false);
  const option = baseOption(x.name, y.name);
  Object.assign(option.xAxis, { min: x.range[0], max: x.range[1] });
  Object.assign(option.yAxis, { min: y.range[0], max: y.range[1] });
  stepAxis(option.xAxis, x.step, x.fixed, x.text);
  stepAxis(option.yAxis, y.step, y.fixed, y.text);
  if (yKey === "nsa") option.grid.left = 52;
  const shown = jumps.filter((j) => x.value(j) !== null && x.value(j) !== undefined
                                 && y.value(j) !== null && y.value(j) !== undefined);
  option.series = scatterSeries(shown, round, (j) => [x.value(j), y.value(j)]);
  if (options.trend) {
    const line = trendLine(shown.map((j) => [x.value(j), y.value(j)]));
    if (line) {
      option.series.unshift({ type: "line", data: line, symbol: "none", silent: true, z: 1,
                              lineStyle: { color: "#555", width: 1 } });
      if (options.slope) {   // written in the title line of the round
        const slope = (line[1][1] - line[0][1]) / (line[1][0] - line[0][0]);
        const title = element.closest(".round-row").querySelector(".round-title");
        const info = document.createElement("small");
        info.textContent = ` · ${options.slope}: ${slope.toFixed(2)} ${options.unit}`;
        title.append(info);
      }
    }
  }
  if (options.connect) {   // in the order of the start list, like the jury gate line
    option.series.unshift({ type: "line", data: shown.map((j) => [x.value(j), y.value(j)]), symbol: "none",
                            silent: true, z: 1, lineStyle: { color: "#999", width: 1 } });
  }
  if (options.median) {   // median of x per category (NSA, year): gates mixed, so dark grey
    option.series.push(medianSeries(groupValues(shown, y.value, x.value), (i) => i));
  }
  if (xKey === "distance") option.series.push(distanceBands("x", x.range));
  if (yKey === "distance") option.series.push(distanceBands("y", y.range));
  if (options.scaleOf) {
    // Same km/h per pixel as the speed charts: the chart gets wider.
    const other = axisSpec(options.scaleOf, all, true).range;
    const plot = element.clientWidth - option.grid.left - option.grid.right;
    const factor = (x.range[1] - x.range[0]) / (other[1] - other[0]);
    element.style.width = `${Math.round(plot * factor + option.grid.left + option.grid.right)}px`;
  }
  makeChart(element, option);
}

// Background of a distance axis: K-(HS-K)..K light blue, K..HS light red, from HS
// darker red; "K" and "HS" written at the top (right on an upright axis).
function distanceBands(dim, range) {
  const hill = state.comp.hill || {};
  const { k, hs } = hill;
  if (!k || !hs || hs <= k) return { type: "scatter", data: [], silent: true };
  const key = dim === "x" ? "xAxis" : "yAxis";
  const clip = (v) => Math.max(range[0], Math.min(range[1], v));
  const band = (from, to, color) => [{ [key]: clip(from), itemStyle: { color } }, { [key]: clip(to) }];
  return {
    type: "scatter", data: [], silent: true, z: 0,
    markArea: { silent: true, data: [band(k - (hs - k), k, "#e4efff"), band(k, hs, "#fde3e3"),
                                      band(hs, range[1], "#f6c4c4")] },
    markLine: { silent: true, symbol: "none", lineStyle: { color: "rgba(0,0,0,0)" },
                label: { position: "end", color: "#555", fontSize: 10, fontWeight: 600 },
                data: [{ [key]: k, label: { formatter: "K" } }, { [key]: hs, label: { formatter: "HS" } }] },
  };
}

// Speed per NSA or ski brand, independent of the gate: the difference to the
// median of the same gate (±Med); groups sorted by their mean over the
// competition (fastest on top), the median of the round as a triangle.
function groupSpeedChart(element, round, jumps, all, group) {
  const groupOf = (j) => (group === "nsa" ? j.country : j.ski_brand) || null;
  const byGroup = new Map();
  for (const j of all) {
    if (j.speed_dev === null || j.speed_dev === undefined || !groupOf(j)) continue;
    if (!byGroup.has(groupOf(j))) byGroup.set(groupOf(j), []);
    byGroup.get(groupOf(j)).push(j.speed_dev);
  }
  const list = [...byGroup.keys()].sort((a, b) => median(byGroup.get(a)) - median(byGroup.get(b)));
  const index = new Map(list.map((g, i) => [g, i]));
  const range = stepRange(all.map((j) => j.speed_dev), 0.5);
  const option = baseOption("Speed ± median of the gate [km/h]", group === "nsa" ? "NSA" : "Ski brand");
  Object.assign(option.xAxis, { min: range[0], max: range[1] });
  Object.assign(option.yAxis, { min: -1, max: list.length });
  stepAxis(option.xAxis, 0.5, true);
  stepAxis(option.yAxis, 1, true, (v) => list[v] ?? "");
  option.grid.left = group === "nsa" ? 52 : 84;
  option.yAxis.nameGap = option.grid.left - 18;
  const shown = jumps.filter((j) => j.speed_dev !== null && j.speed_dev !== undefined && index.has(groupOf(j)));
  option.series = scatterSeries(shown, round, (j) => [j.speed_dev, index.get(groupOf(j))]);
  option.series.push(medianSeries(groupValues(shown, groupOf, (j) => j.speed_dev), (g) => index.get(g), null,
                                  (m) => `${m > 0 ? "+" : ""}${m.toFixed(1)}`));
  option.series.push({ type: "line", silent: true, symbol: "none", data: [],
                       markLine: { silent: true, symbol: "none", lineStyle: { color: "#888", type: "dashed" },
                                   label: { show: false }, data: [{ xAxis: 0 }] } });
  makeChart(element, option);
}

// ---------- DGW1: all rounds in one chart over the whole workspace ----------
// Bands of the DGW of the ranks (podium, top 10 … top 80) and the jumpers of
// the favourite NSA as lines; a gap between the rounds of two codexes.
const DGW_BANDS = [
  ["Podium", 3, "#ffc000"], ["Top 10", 10, "#70ad47"], ["Top 20", 20, "#a9d18e"],
  ["Top 30", 30, "#c5e0b4"], ["Top 40", 40, "#5b9bd5"], ["Top 50", 50, "#9dc3e6"],
  ["Top 60", 60, "#bdd7ee"], ["Top 70", 70, "#ed7d31"], ["Top 80", 80, "#f4b183"],
];
const FAVOURITE_SYMBOLS = ["circle", "diamond", "triangle", "rect", "roundRect", "arrow"];
const FAVOURITE_COLORS = ["#ff00ff", "#00c8e0", "#ff8c00", "#7b2fd6", "#ffd800", "#1e9e3a"];

function renderDgw1(workspace) {
  const shown = state.comp.rounds.filter((r) => !state.hiddenRounds.has(r.tab));
  // Categories: the rounds, an empty one at each change of codex (gap).
  const slots = [];
  shown.forEach((r, i) => {
    if (i > 0 && r.codex !== shown[i - 1].codex) slots.push(null);
    slots.push(r);
  });
  const sorted = slots.map((r) => (r ? jumpedOf(r).map((j) => j.dgw).filter((v) => v !== null)
    .sort((a, b) => b - a) : []));
  if (!sorted.some((list) => list.length)) {
    workspace.innerHTML = '<p class="placeholder">No DGW in this competition.</p>';
    return;
  }
  const section = document.createElement("section");
  section.className = "round-row";
  section.innerHTML = '<div class="round-title">DGW of all rounds<span>bands: DGW of the ranks · lines: favourite NSA</span></div>' +
    '<div class="chart full"></div>';
  workspace.append(section);
  const element = section.querySelector(".chart");
  element.style.width = `${workspace.clientWidth - 32}px`;
  element.style.height = `${Math.max(380, workspace.clientHeight - TITLE_HEIGHT - 24)}px`;

  // Bands between the DGW of the ranks n (last), 80, 70 … 10, 3 and 1: a band
  // is named by the group of its lower rank (37 jumpers: rank 37-30 = Top 40).
  const at = (list, rank) => list[rank - 1];
  const heights = new Map([["base", []], ...[...DGW_BANDS].reverse().map(([name]) => [name, []])]);
  for (const list of sorted) {
    heights.forEach((data) => data.push(null));
    const n = list.length;
    if (!n) continue;
    const bounds = [n, ...[80, 70, 60, 50, 40, 30, 20, 10, 3].filter((r) => r < n), 1];
    const base = heights.get("base");
    base[base.length - 1] = at(list, n);
    for (let k = 0; k + 1 < bounds.length; k += 1) {
      const low = bounds[k];
      const band = DGW_BANDS.find(([, rank]) => rank >= low) || DGW_BANDS[DGW_BANDS.length - 1];
      const data = heights.get(band[0]);
      data[data.length - 1] = round1((data[data.length - 1] || 0) + at(list, bounds[k + 1]) - at(list, low));
    }
  }
  // Invisible base up to the last rank, so the bands stand at their height.
  const series = [{ name: "base", type: "bar", stack: "dgw", barWidth: "55%", silent: true,
                    itemStyle: { color: "transparent" }, data: heights.get("base") }];
  for (const [name, , color] of [...DGW_BANDS].reverse()) {
    series.push({ name, type: "bar", stack: "dgw", silent: true, itemStyle: { color }, data: heights.get(name) });
  }
  // Favourite NSA: one line per jumper.
  const favourites = new Map();
  slots.forEach((r, i) => r && jumpedOf(r).filter(isFavourite).forEach((j) => {
    if (!favourites.has(j.short)) favourites.set(j.short, slots.map(() => null));
    favourites.get(j.short)[i] = { value: j.dgw, jump: j, round: r };
  }));
  [...favourites.entries()].forEach(([short, data], k) => series.push({
    name: short, type: "line", z: 5, connectNulls: false, symbolSize: 11,
    symbol: FAVOURITE_SYMBOLS[k % FAVOURITE_SYMBOLS.length],
    itemStyle: { color: FAVOURITE_COLORS[k % FAVOURITE_COLORS.length], borderColor: "#222", borderWidth: 1 },
    lineStyle: { color: "#222", width: 1 }, data,
  }));
  const values = sorted.flat();
  const option = {
    animation: false,
    grid: { left: 56, right: 120, top: 20, bottom: 36 },
    tooltip: { trigger: "item", borderColor: "#e06666", padding: [6, 10],
               formatter: (p) => (p.data && p.data.jump ? tooltip(p.data.jump, p.data.round) : "") },
    legend: { orient: "vertical", right: 4, top: 16, itemWidth: 14, itemHeight: 10, itemGap: 8,
              textStyle: { fontSize: 12 }, data: [...DGW_BANDS.map(([n]) => n), ...favourites.keys()] },
    xAxis: { type: "category", data: slots.map((r) => (r ? `${r.tab} ${r.label}` : "")),
             axisTick: { show: false }, axisLabel: { fontSize: 12, interval: 0 } },
    yAxis: { type: "value", name: "DGW [m]", nameLocation: "middle", nameGap: 40,
             nameTextStyle: { fontWeight: 600, fontSize: 12 }, axisLabel: { fontSize: 11, formatter: "{value} m" },
             min: Math.floor(Math.min(...values) / 5) * 5 - 5, max: Math.ceil(Math.max(...values) / 5) * 5 },
    toolbox: { right: 4, top: 0, itemSize: 12, feature: { saveAsImage: { title: "Save as PNG" } } },
    series,
  };
  makeChart(element, option);
}

function round1(value) {
  return Math.round(value * 10) / 10;
}

// ---------- round tabs: ranking table ----------
// [header, value, kind, options]; group: vertical line after the column;
// bar: bar length in the column (full = best of the round, empty = so far behind).
const TABLE_COLUMNS = [
  ["Rk", (j) => j.rank, "num", { bold: true }], ["Bib", (j) => j.bib, "num"], ["Name", (j) => j.name_pdf, "text"],
  ["NSA", (j) => nsaText(j), "text"], ["YoB", (j) => j.birth_year, "num", { group: true }],
  ["Speed", (j) => j.speed, "num1"], ["±Med", (j) => j.speed_dev, "dev", { group: true }],
  ["Dist.", (j) => j.distance, "num1", { bold: true, bar: 30 }], ["±Med", (j) => j.distance_dev, "dev"],
  ["Dpts", (j) => j.dpts, "num1", { group: true, bold: true }],
  ["Wind", (j) => j.wind, "num2"], ["Wpts", (j) => j.wpts, "num1", { bold: true }],
  ["Gate", (j) => j.gate, "gate"], ["Gpts", (j) => j.gate_pts, "num1", { group: true, bold: true }],
  ["A", (j) => j.j_a, "num1"], ["B", (j) => j.j_b, "num1"], ["C", (j) => j.j_c, "num1"],
  ["D", (j) => j.j_d, "num1"], ["E", (j) => j.j_e, "num1"], ["Jpts", (j) => j.jpts, "num1", { group: true, bold: true }],
  ["Rpts", (j) => j.rpts, "num1", { bold: true, bar: 60 }], ["Rd Rk", (j) => j.round_rank, "num", { group: true }],
  ["Total", (j) => j.total, "num1", { bar: 120, group: true, bold: true }],
  ["DGW", (j) => j.dgw, "num1", { bar: 30 }], ["DGW Rk", (j) => j.dgw_rank, "num", { group: true }],
  ["Time", (j) => (j.time ? String(j.time).slice(0, 5) : null), "text"],
  ["Status", (j) => [j.status, j.dsq_reason].filter(Boolean).join(" "), "text"],
];

// One cell of a ranking table; best: best value of the round (bar columns).
function tableCell(j, [, get, kind, options = {}], best) {
  const classes = [options.group ? "group" : "", options.bold ? "bold" : ""];
  const v = get(j);
  let style = "";
  if (options.bar && typeof v === "number" && Number.isFinite(best)) {
    const share = Math.max(0, Math.min(1, (options.bar - (best - v)) / options.bar));
    style = ` style="background-image:linear-gradient(to right, #b9d3f0 ${share * 100}%, transparent ${share * 100}%)"`;
  }
  if (kind === "gate" && j.coach_gate) {
    classes.push("num", j.coach_success ? "green" : j.coach_success === false ? "red" : "");
    return `<td class="${classes.join(" ")}" title="Coach request, jury gate ${j.gate_jury ?? "–"}">${j.gate ?? ""} (${j.gate_jury ?? "–"})</td>`;
  }
  if (v === null || v === undefined || v === "") return `<td class="${classes.join(" ")}"></td>`;
  if (kind === "text") return `<td class="${classes.join(" ")}">${escapeHtml(v)}</td>`;
  if (kind === "pdf") {
    return `<td class="${classes.join(" ")} pdf"><a href="/pdf/${v}/rl" target="_blank" rel="noopener" ` +
      `title="FIS result list ${escapeHtml(j.round.source_rl)}">PDF</a></td>`;
  }
  if (kind === "rank") return `<td class="${classes.join(" ")} num">${escapeHtml(v)}</td>`;
  if (kind === "dev") {
    classes.push("num", v > 0 ? "green" : v < 0 ? "red" : "");
    return `<td class="${classes.join(" ")}">${v > 0 ? "+" : ""}${fmt(v)}</td>`;
  }
  classes.push("num");
  const digits = kind === "num2" ? 2 : kind === "num1" ? 1 : 0;
  return `<td class="${classes.join(" ")}"${style}>${digits ? fmt(v, digits) : escapeHtml(v)}</td>`;
}

function renderRoundTab(workspace, round) {
  const jumps = round.jumps.filter((j) => j.order !== null);   // without DNS
  const columns = TABLE_COLUMNS.filter(([name, value]) => name !== "Time" || jumps.some((j) => value(j)));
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
  const cell = (j, column, i) => tableCell(j, column, best[i]);
  const head = columns.map(([name, , , options = {}], i) =>
    `<th data-column="${i}" class="${options.group ? "group" : ""} ${i === sortKey.column ? (sortKey.up ? "up" : "down") : ""}">${name}</th>`).join("");
  const body = jumps.map((j) => `<tr class="${isFavourite(j) ? "favourite" : ""} ${NOT_JUMPED.includes(j.status) ? "out" : ""}">` +
    columns.map((column, i) => cell(j, column, i)).join("") + "</tr>").join("");
  const section = document.createElement("section");
  section.className = "ranking";
  const pdfs = [["rl", "RL", "result list", round.source_rl], ["sl", "SL", "start list", round.source_sl]]
    .filter(([, , , source]) => source)
    .map(([kind, text, what, source]) => `<a class="pdf-button" href="/pdf/${round.round_id}/${kind}" target="_blank" ` +
      `rel="noopener" title="FIS ${what} ${escapeHtml(source)}">PDF ${text}</a>`).join("");
  section.innerHTML = `<div class="round-title">${round.tab} ${round.label}${pdfs}<span>${round.date || ""} · ` +
    `${jumpedOf(round).length} jumps · ±Med: difference to the median of the same gate · ` +
    `bars: full = best of the round, empty = 30 m (Dist., DGW), 60 (Rpts), 120 points (Total) behind</span></div>` +
    `<table class="ranking-table"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;
  workspace.append(section);
  section.querySelectorAll("th").forEach((th) => th.addEventListener("click", () => {
    const column = Number(th.dataset.column);
    const current = state.tableSort || { column: 0, up: true };
    const kind = columns[column][2];
    state.tableSort = { column, up: current.column === column ? !current.up : column === 0 || kind === "text" };
    renderWorkspace();
  }));
}

// ---------- jumper page ----------
// All jumps of a jumper as one table: one header (fixed at the top), per event
// a grey bar (newest first), below it his rounds in ascending order.
const ofText = (rank, of) => (rank === null || rank === undefined ? null : of ? `${rank}/${of}` : String(rank));
const BEST_OF = { "Dist.": "distance", DGW: "dgw", Rpts: "rpts", Total: "total" };
const JUMPER_COLUMNS = [
  ["PDF", (j) => (j.round.source_rl ? j.round.round_id : null), "pdf"],   // FIS result list
  ["Round", (j) => `${j.round.tab} ${j.round.label}`, "text"],
  ["Rk", (j) => ofText(j.rank ?? j.round_rank, j.round.rank_of), "rank", { bold: true }],
  ["Bib", (j) => j.bib, "num", { group: true }],
  ...TABLE_COLUMNS.filter(([name]) => !["Rk", "Bib", "Name", "NSA", "YoB"].includes(name)).map((column) => {
    if (column[0] === "Rd Rk") return ["Rd Rk", (j) => ofText(j.round_rank ?? j.rpts_rank, j.rpts_rank_of), "rank", { group: true }];
    if (column[0] === "DGW Rk") return ["DGW Rk", (j) => ofText(j.dgw_rank, j.dgw_rank_of), "rank", { group: true }];
    return column;
  }),
];

// Averages of the event in the bar: Speed = mean of ±Med, Jpts = mean of the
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
          behind !== null ? `Dist ${sign(behind)}${fmt(behind, 1)}m` : null]
    .filter(Boolean).map((text) => ` · ${text}`).join("");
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
const eventShown = (event) => !state.hiddenGroups.has(groupOf(event));
// "2026-08-02 M GP Wisla HS134" -> "Wisla HS134"
const placeOf = (event) => event.name.split(" ").slice(3).join(" ");

function renderJumperPage(workspace) {
  if (!state.jumper) {
    workspace.innerHTML = '<p class="placeholder">Choose a jumper.</p>';
    return;
  }
  if (state.jumperTab !== "Jumps") {
    renderJumperChart(workspace, state.jumperTab);
    return;
  }
  const { jumper: person } = state.jumper;
  // Events of the levels shown, with the rounds of the types shown; empty events left out.
  const events = state.jumper.events.filter(eventShown)
    .map((event) => ({ event, rounds: event.rounds.filter((r) => !state.hiddenTypes.has(r.round_type)) }))
    .filter((e) => e.rounds.length);
  const jumps = events.flatMap((e) => e.rounds.map((r) => Object.assign(r.jump, { round: r })));
  const columns = JUMPER_COLUMNS.filter(([name, value]) => name !== "Time" || jumps.some((j) => value(j)));
  const head = columns.map(([name, , , options = {}]) => `<th class="${options.group ? "group" : ""}">${name}</th>`).join("");
  // Between the events a gap: the block above casts a soft shadow into it.
  const gap = `<tr class="gap"><td colspan="${columns.length}"></td></tr>`;
  const body = events.map(({ event, rounds }, index) => {
    // HS is in the name already; at the right the final ranks (two competitions: 12./7.).
    const hill = (event.hill && event.hill.k ? ` · K${fmt(event.hill.k, 0)}` : "") + eventSummary(event);
    const results = (event.results || []).map((r) => (typeof r === "number" ? `${r}.` : r)).join("/");
    const bar = `<tr class="event g-${groupOf(event)}"><td colspan="${columns.length}">${escapeHtml(event.name)}<span>${hill}</span>` +
      (results ? `<b class="result" title="Final rank per competition (DNQ: not qualified)">${results}</b>` : "") + "</td></tr>";
    return (index ? gap : "") + bar + rounds.map((r, i) => `<tr class="${r.round_type === "W" ? "comp" : i % 2 ? "zebra" : ""} ${NOT_JUMPED.includes(r.jump.status) ? "out" : ""}">` +
      columns.map((column) => tableCell(r.jump, column, r.best[BEST_OF[column[0]]])).join("") + "</tr>").join("");
  }).join("") + gap;
  const flag = state.flags.has(person.nsa) ? `<img class="title-flag" src="/flags/${person.nsa}.svg" alt="">` : "";
  const section = document.createElement("section");
  section.className = "ranking";
  section.innerHTML = `<div class="round-title">${flag}${escapeHtml(person.surname || "")} ${escapeHtml(person.firstname || "")}` +
    `<span>${[person.nsa, person.birth_year, `FIS ${person.fis_code}`, `${jumps.length} jumps`, `${events.length} events`]
      .filter(Boolean).join(" · ")} · ranks: rank/of · bars: full = best of the round</span></div>` +
    `<table class="ranking-table jumper-table"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;
  workspace.append(section);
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
    `${rank ? ` · Rk ${rank}` : ""} · Bib ${escapeHtml(jump.bib ?? "–")}${jump.ski_brand ? ` · ${escapeHtml(jump.ski_brand)}` : ""}</td></tr>` +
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

function timeSeries(option, items, valueOf, useMedian = false, tipValue = null) {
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
    byEvent.get(x.event).push(v);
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

function renderJumperChart(workspace, tab) {
  const items = jumperJumps();
  const name = `${state.jumper.jumper.surname || ""} ${state.jumper.jumper.firstname || ""}`;
  if (tab === "Results") {
    jumperLegend(workspace, false);
  } else if (tab !== "Hills") {
    jumperLegend(workspace, true, tab === "Jury" ? "Median per event" : "Mean per event");
  }
  if (tab === "Form") {
    const ref = state.formRef;
    const element = fullChart(workspace, `Form · ${escapeHtml(name)}`,
      `points of the round behind the ${refName(ref)} of the round ÷ meter value [m] · line: mean per event`,
      { refs: REFS, current: ref, change: (value) => { state.formRef = value; } });
    const option = timeOption(`Behind the ${refName(ref)} [m]`);
    option.series = [];
    timeSeries(option, items, (x) => behindBest(x.event, x.round, `points${ref}`), false,
               (v) => [`Behind the ${refName(ref)}`, `${signedText(v)} m`]);
    eventBands(option, [...new Set(items.map((x) => x.event))]);
    makeChart(element, option);
  } else if (tab === "Speed") {
    const ref = state.speedRef;
    const element = fullChart(workspace, `Speed · ${escapeHtml(name)}`,
      (ref === "all" ? "speed ± median of the same gate [km/h]"
        : `speed behind the ${ref === "" ? "fastest" : `${refName(ref)} fastest`} of the round, all corrected to his gate with the gate medians [km/h]`) +
      " · line: mean per event · vertical lines: ski brand",
      { refs: [["all", "All"], ...REFS], current: ref, change: (value) => { state.speedRef = value; } });
    const option = timeOption(ref === "all" ? "Speed ±Med [km/h]"
      : `Speed vs the ${ref === "" ? "fastest" : `${refName(ref)} fastest`} [km/h]`);
    option.series = [];
    timeSeries(option, items, (x) => (ref === "all" ? x.jump.speed_dev ?? null : behindValue(x.round, "speed_dev", ref)), false,
               (v) => [ref === "all" ? "Speed ±Med" : `Speed vs the ${ref === "" ? "fastest" : `${refName(ref)} fastest`}`,
                       `${signedText(v, 2)} km/h`]);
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
  } else if (tab === "Jury") {
    const element = fullChart(workspace, `Jury · ${escapeHtml(name)}`,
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
// 3 the jumps. DGW and distance behind the 1st, 10th or 30th of the round [m].
function renderHillsTable(workspace, name, items) {
  const ref = state.hillsRef;
  // Rounds without gate and wind in the list: everybody under the same
  // conditions, DGW behind = distance behind (shown grey and italic).
  const behindDgw = (x) => behindValue(x.round, x.round.no_gate ? "distance" : "dgw", ref);
  const behindDistance = (x) => behindValue(x.round, "distance", ref);
  const shown = items.filter((x) => behindDgw(x) !== null || behindDistance(x) !== null);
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
  // Bar around 0 (at 70 %): behind to the left, ahead to the right; 30 m = full.
  // DGW in strong colours (the better measure), distance light.
  const bar = (v, strong) => {
    if (v === null) return "";
    const length = Math.min(1, Math.abs(v) / 30);
    const [from, to] = v < 0 ? [70 - length * 70, 70] : [70, 70 + length * 30];
    const color = v < 0 ? (strong ? "#5b8fd0" : "#cfe0f3") : (strong ? "#5aa02c" : "#cde6bd");
    return `background-image:linear-gradient(to right, transparent 69.6%, #888 69.6%, #888 70.2%, transparent 70.2%),` +
      `linear-gradient(to right, transparent ${from}%, ${color} ${from}%, ${color} ${to}%, transparent ${to}%)`;
  };
  const meanOf = (list, valueOf) => {
    const values = list.map(valueOf).filter((v) => v !== null && v !== undefined);
    return values.length ? mean(values) : null;
  };
  const signed = (v) => (v === null ? "" : `${v > 0 ? "+" : ""}${fmt(v)}`);
  const row = (level, key, label, list, extra = "") => {
    const dgw = meanOf(list, behindDgw);
    const estimated = list.every((x) => x.round.no_gate);
    const someEstimated = !estimated && list.some((x) => x.round.no_gate && behindDgw(x) !== null);
    const distance = meanOf(list, behindDistance);
    const meanDistance = meanOf(list, (x) => x.jump.distance);
    const openable = level < 3;
    const open = state.hillsOpen.has(key);
    const caret = openable ? `<span class="caret-toggle">${open ? "&#9662;" : "&#9656;"}</span>` : "";
    return `<tr class="l${level}${openable ? " open-able" : ""}" data-key="${escapeHtml(key)}">` +
      `<td>${caret}${label}</td><td class="num group">${list.length}</td>` +
      `<td class="num${estimated ? " estimated" : ""}"${estimated || someEstimated
        ? ' title="No gate and wind in the list (no compensation): DGW behind = distance behind"' : ""}>` +
      `<b>${signed(dgw)}${someEstimated ? "*" : ""}</b></td><td class="bar group" style="${bar(dgw, !estimated)}"></td>` +
      `<td class="num">${signed(distance)}</td><td class="bar" style="${bar(distance, false)}"></td>` +
      `<td class="num group">${meanDistance === null ? "" : fmt(meanDistance)}</td><td>${extra}</td></tr>`;
  };
  // Biggest hill (HS) on top; below the newest year, competition first.
  const hsOf = (list) => (list[0].event.hill && list[0].event.hill.hs) || 0;
  const hills = [...groupBy(shown, (x) => x.event.hill_id || placeOf(x.event))]
    .map(([hill, list]) => ({ hill, list }))
    .sort((a, b) => hsOf(b.list) - hsOf(a.list) || a.hill.localeCompare(b.hill));
  let body = "";
  for (const { hill, list } of hills) {
    const { hs, k } = list[0].event.hill || {};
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
        body += row(2, eventKey, escapeHtml(event.name), eventList, results ? `Final ${results}` : "");
        if (!state.hillsOpen.has(eventKey)) continue;
        for (const x of eventList) {
          body += row(3, `${eventKey}|${x.round.round_id}`, `${x.round.tab} ${x.round.label} · ${x.date}`, [x],
                      `Rk ${ofText(x.jump.rank ?? x.jump.round_rank, x.round.rank_of) ?? "–"}`);
        }
      }
    }
  }
  const section = document.createElement("section");
  section.className = "ranking";
  section.innerHTML = `<div class="round-title hills-head">Hills · ${escapeHtml(name)}${refToggles(REFS, ref)}` +
    `<span>behind the ${refName(ref)} DGW and distance of the round [m] · grey italic / *: no gate in the list, DGW = distance · ` +
    `click a row: years › competitions › jumps · dot: normal / large / flying hill</span></div>` +
    `<table class="hills-table"><thead><tr><th>Hill / year / competition / jump</th><th class="num group">Jumps</th>` +
    `<th class="num">Ø behind DGW</th><th class="group"></th><th class="num">Ø behind Dist.</th><th></th>` +
    `<th class="num group">Ø Dist. [m]</th><th></th></tr></thead><tbody>${body}</tbody></table>`;
  workspace.append(section);
  section.querySelectorAll(".ref-toggles button").forEach((button) => button.addEventListener("click", () => {
    state.hillsRef = button.dataset.ref;
    renderWorkspace();
  }));
  section.querySelectorAll("tr.open-able").forEach((tr) => tr.addEventListener("click", () => {
    const key = tr.dataset.key;
    if (state.hillsOpen.has(key)) state.hillsOpen.delete(key); else state.hillsOpen.add(key);
    const scroll = workspace.scrollTop;
    renderWorkspace();
    workspace.scrollTop = scroll;
  }));
}

// ---------- login ----------
function showUser() {
  $("#login-button").textContent = state.user ? `Logout (${state.user})` : "Login";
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
    $("#login-dialog").close();
    showUser();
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
  showUser();
  toast("Logged out");
  if (state.page === "lists") renderWorkspace();
}

// ---------- lists: jumpers and hills (☰ › Lists) ----------
// Read for everybody; new, change and delete after login. The database is
// then the master of the lists (no longer SJ-Listen.xlsm).
const LIST_KINDS = { jumpers: "Jumpers", hills: "Hills" };
const LIST_COLUMNS = {
  jumpers: [["FIS code", "fis_code"], ["NSA", "nsa"], ["Surname", "surname"], ["First name", "firstname"],
            ["G", "gender"], ["DoB", "dob"], ["YoB", "birth_year"], ["Club", "club"], ["Skis", "skis"],
            ["Other names", (x) => x.aliases.join(" · "), "aliases"], ["Jumps", "jumps", "num"]],
  hills: [["SchanzenID", "hill_id"], ["HS", "hs", "num"], ["HS 95 %", "hs95", "num"], ["K", "k", "num"],
          ["Pts./m", "pts_per_m", "num"], ["Headwind", "headwind", "num"], ["Tailwind", "tailwind", "num"],
          ["Gate factor", "gate_factor", "num"], ["Pts / Gate DGW", "pts_gate_dgw", "num"],
          ["UTC summer", "utc_summer", "num"], ["UTC winter", "utc_winter", "num"],
          ["Spellings of the PDFs", (x) => x.aliases.map((a) => a.name_pdf).join(" · "), "aliases"],
          ["Competitions", "competitions", "num"]],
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
    button.textContent = name;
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
    state.user = data.user;
    showUser();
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
    (state.user ? `<button id="list-new">+ New</button>` : "") +
    `<span class="count">${items ? `${shown.length} of ${items.length}${shown.length > limit ? `, first ${limit} shown` : ""}` : "Loading …"}` +
    `${state.user ? "" : " · login to edit (☰ › Login)"}</span></div>` +
    `<table class="ranking-table lists-table"><thead><tr>${columns.map(([name, , cls]) =>
      `<th class="${cls === "num" ? "num" : ""}">${name}</th>`).join("")}</tr></thead><tbody>` +
    shown.slice(0, limit).map((item, i) => `<tr data-index="${items.indexOf(item)}">` + columns.map((column) =>
      `<td class="${column[2] || ""}">${escapeHtml(listValue(item, column))}</td>`).join("") + "</tr>").join("") +
    "</tbody></table>";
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
  section.querySelectorAll("tbody tr").forEach((tr) => tr.addEventListener("click", () =>
    openListItem(items[Number(tr.dataset.index)])));
}

// The edit dialog of a jumper or hill (item null: a new one).
function openListItem(item, prefill) {
  const kind = state.listKind;
  const isNew = !item;
  state.editing = { kind, isNew, item };
  const editable = Boolean(state.user);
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
      if (li) { closePanels(); selectItem(Number(li.dataset.id)); }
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
    saveSettings();
    renderFavourites();
    renderWorkspace();
  });
  renderFavourites();

  document.querySelectorAll("#pages button").forEach((button) => {
    button.addEventListener("click", () => { if (state.page !== button.dataset.page) setPage(button.dataset.page); });
  });

  document.querySelectorAll("#menu-panel [data-list]").forEach((button) => button.addEventListener("click", () => {
    closePanels();
    state.listKind = button.dataset.list;
    state.listSearch = "";
    setPage("lists");
  }));
  $("#login-button").addEventListener("click", () => {
    closePanels();
    if (state.user) logout(); else openLogin();
  });
  $("#login-form").addEventListener("submit", (event) => { event.preventDefault(); login(); });
  $("#edit-form").addEventListener("submit", (event) => { event.preventDefault(); saveListItem(); });
  $("#edit-delete").addEventListener("click", deleteListItem);
  document.querySelectorAll("dialog .dialog-close, dialog .dialog-cancel").forEach((button) =>
    button.addEventListener("click", () => button.closest("dialog").close()));

  $("#refresh").addEventListener("click", updateDatabase);
  $("#update-close").addEventListener("click", () => $("#update-dialog").close());

  // New window size: charts drawn again in the new size (3 x 3 per screen).
  let resizeTimer = null;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => { if (state.comp && state.page === "competition") renderWorkspace(); }, 200);
  });
}

async function start() {
  const saved = loadSettings();
  bindEvents();
  renderGenders();
  renderTabs();
  try {
    const data = await getJson("/api/competitions");
    state.competitions = data.competitions;
    state.flags = new Set(data.flags || []);
    state.lastUpdate = data.last_update;
    showLastUpdate();
    setInterval(showLastUpdate, 60000);
  } catch (error) {
    toast(`Competitions could not be loaded: ${error.message}`);
    return;
  }
  getJson("/api/me").then((data) => {
    state.user = data.user; state.loginRequired = !!data.login_required; showUser();
  }).catch(() => null);
  const hash = new URLSearchParams(location.hash.slice(1));
  if (hash.get("tab")) state.tab = hash.get("tab");
  if (hash.get("comp")) state.page = "competition";
  if (hash.get("jumper") || hash.get("page") === "jumper") state.page = "jumper";
  const page = state.page;
  const wanted = Number(hash.get("comp")) || saved.compId;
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
  if (LIST_KINDS[hash.get("list")]) {
    state.listKind = hash.get("list");
    await setPage("lists");
  }
}

start();
