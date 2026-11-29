"use strict";
// SIE competition page: top bar, competition picker, tabs and the Gate tab.

const FIXED_TABS = ["Info", "Gate", "Speed", "Wind", "Distance", "DGW", "Jury", "Points"];
const GATE_COLORS = ["#f28c28", "#22c3d6", "#e040e0", "#7b2fd6", "#2e9d57", "#3a6fd8",
                     "#c9a400", "#8c564b", "#ff6f91", "#17becf", "#7f7f7f", "#bcbd22"];
const FAVOURITE = "#e00000";
const SETTINGS_KEY = "sie.settings";

const state = {
  competitions: [],
  comp: null,
  tab: "Gate",
  genders: new Set(["M", "W", "A"]),
  favNsa: "SUI",
  hiddenRounds: new Set(),   // round tabs ('03W') not shown in the chart tabs
  charts: [],
};

const $ = (selector) => document.querySelector(selector);

// ---------- settings (browser storage) ----------
function loadSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}");
    if (Array.isArray(saved.genders)) state.genders = new Set(saved.genders);
    if (saved.favNsa) state.favNsa = saved.favNsa;
    if (saved.tab) state.tab = saved.tab;
    return saved;
  } catch {
    return {};
  }
}

function saveSettings() {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify({
    genders: [...state.genders], favNsa: state.favNsa, tab: state.tab,
    compId: state.comp ? state.comp.comp_id : null,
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
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || data.error || response.statusText);
  return data;
}

// ---------- competition picker ----------
function filteredCompetitions() {
  const words = $("#search").value.toLowerCase().split(/\s+/).filter(Boolean);
  const season = $("#season").value;
  const category = $("#category").value;
  return state.competitions.filter((c) =>
    state.genders.has(c.gender) &&
    (!season || String(c.season) === season) &&
    (!category || c.category === category) &&
    words.every((word) => c.name.toLowerCase().includes(word)));
}

function renderPicker() {
  const list = $("#competition-list");
  const items = filteredCompetitions();
  list.replaceChildren();
  if (!items.length) {
    const li = document.createElement("li");
    li.className = "empty";
    li.textContent = "No competition found";
    list.append(li);
    return;
  }
  for (const c of items.slice(0, 400)) {
    const li = document.createElement("li");
    li.textContent = c.name;
    li.dataset.id = c.id;
    li.setAttribute("role", "option");
    if (state.comp && c.id === state.comp.comp_id) li.classList.add("selected");
    li.addEventListener("click", () => { closePanels(); selectCompetition(c.id); });
    list.append(li);
  }
}

function fillFilters() {
  const seasons = [...new Set(state.competitions.map((c) => c.season))].sort((a, b) => b - a);
  const categories = [...new Set(state.competitions.map((c) => c.category))].sort();
  for (const season of seasons) $("#season").append(new Option(season, season));
  for (const category of categories) $("#category").append(new Option(category, category));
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

// ---------- gender toggles ----------
function renderGenders() {
  document.querySelectorAll("#genders .toggle").forEach((button) => {
    button.setAttribute("aria-pressed", state.genders.has(button.dataset.gender));
  });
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
  const nsas = new Set();
  state.comp.rounds.forEach((r) => r.jumps.forEach((j) => j.nsa && nsas.add(j.nsa)));
  $("#nsa-list").replaceChildren(...[...nsas].sort().map((n) => new Option(n)));
  const tabs = new Set([...FIXED_TABS, ...state.comp.rounds.map((r) => r.tab)]);
  if (!tabs.has(state.tab)) state.tab = "Gate";
  history.replaceState(null, "", `#comp=${id}&tab=${state.tab}`);
  saveSettings();
  renderTabs();
  renderWorkspace();
}

// ---------- tabs ----------
function renderTabs() {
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
  if (!state.comp) {
    workspace.innerHTML = '<p class="placeholder">Choose a competition.</p>';
    return;
  }
  if (state.tab === "Gate") {
    renderGateTab(workspace);
  } else {
    const p = document.createElement("p");
    p.className = "placeholder";
    p.textContent = `${state.tab}: coming soon.`;
    workspace.append(p);
  }
}

function roundChips(workspace) {
  const chips = document.createElement("div");
  chips.className = "round-chips";
  chips.innerHTML = '<span class="label">Rounds</span>';
  for (const r of state.comp.rounds) {
    const chip = document.createElement("button");
    chip.className = "chip";
    chip.textContent = `${r.tab} ${r.label}`;
    chip.setAttribute("aria-pressed", !state.hiddenRounds.has(r.tab));
    chip.addEventListener("click", () => {
      if (state.hiddenRounds.has(r.tab)) state.hiddenRounds.delete(r.tab);
      else state.hiddenRounds.add(r.tab);
      renderWorkspace();
    });
    chips.append(chip);
  }
  workspace.append(chips);
}

function isFavourite(jump) {
  return state.favNsa && jump.nsa === state.favNsa.toUpperCase();
}

function fmt(value, digits = 1) {
  return value === null || value === undefined ? "–" : Number(value).toFixed(digits);
}

function tooltip(jump) {
  const coach = jump.coach_gate ? ` (coach request, jury gate ${jump.gate_jury ?? "–"})` : "";
  return `<b>${jump.name_pdf ?? ""}</b> ${jump.nsa ?? ""}<br>` +
    `Start ${jump.order} (start list ${jump.start_order}) · Bib ${jump.bib ?? "–"}<br>` +
    `Gate ${jump.gate ?? "–"}${coach}<br>` +
    `Speed ${fmt(jump.speed)} km/h · Distance ${fmt(jump.distance)} m<br>` +
    `Wind ${fmt(jump.wind, 2)} m/s` +
    (jump.status ? `<br>${jump.status}${jump.dsq_reason ? `: ${jump.dsq_reason}` : ""}` : "");
}

function pointStyle(jump, gateColor) {
  const favourite = isFavourite(jump);
  return {
    value: null,
    jump,
    symbol: jump.coach_gate ? "diamond" : "circle",
    symbolSize: jump.coach_gate ? 15 : 11,
    itemStyle: {
      color: favourite ? FAVOURITE : gateColor(jump.gate),
      borderColor: "#222", borderWidth: 0.8,
    },
    label: favourite ? {
      show: true, formatter: jump.short, position: "top", rotate: 90, align: "left",
      verticalAlign: "middle", distance: 6, color: FAVOURITE, fontSize: 11,
    } : undefined,
  };
}

function baseOption(xName, yName) {
  return {
    animation: false,
    grid: { left: 52, right: 18, top: 18, bottom: 46 },
    tooltip: { trigger: "item", formatter: (p) => (p.data && p.data.jump ? tooltip(p.data.jump) : "") },
    xAxis: { type: "value", name: xName, nameLocation: "middle", nameGap: 28,
             nameTextStyle: { fontWeight: 600 }, scale: true },
    yAxis: { type: "value", name: yName, nameLocation: "middle", nameGap: 36,
             nameTextStyle: { fontWeight: 600 }, minInterval: 1 },
    dataZoom: [{ type: "inside", xAxisIndex: 0, filterMode: "none" },
               { type: "inside", yAxisIndex: 0, filterMode: "none" }],
    toolbox: { right: 6, top: 0, feature: { restore: { title: "Reset zoom" },
               saveAsImage: { title: "Save as PNG" } } },
  };
}

function renderGateTab(workspace) {
  const rounds = state.comp.rounds;
  const gates = [...new Set(rounds.flatMap((r) => r.jumps.map((j) => j.gate))
    .filter((g) => g !== null && g !== undefined))].sort((a, b) => a - b);
  const colorOf = new Map(gates.map((gate, i) => [gate, GATE_COLORS[i % GATE_COLORS.length]]));
  const gateColor = (gate) => colorOf.get(gate) || "#bbbbbb";
  const gateMin = gates.length ? gates[0] - 1 : 0;
  const gateMax = gates.length ? gates[gates.length - 1] + 1 : 1;
  const maxStart = Math.max(1, ...rounds.flatMap((r) => r.jumps.map((j) => j.order || 0)));

  roundChips(workspace);
  const legend = document.createElement("div");
  legend.className = "legend";
  legend.innerHTML =
    gates.map((g) => `<span><i style="background:${gateColor(g)}"></i>Gate ${g}</span>`).join("") +
    `<span><i style="background:${FAVOURITE}"></i>${state.favNsa || "–"} (favourite NSA)</span>` +
    '<span><i class="diamond" style="background:#fff"></i>Coach request</span>' +
    '<span><i class="line"></i>Jury gate</span>';
  workspace.append(legend);

  for (const round of rounds) {
    if (state.hiddenRounds.has(round.tab)) continue;
    const jumps = round.jumps.filter((j) => j.gate !== null && j.order !== null);
    const row = document.createElement("section");
    row.className = "round-row";
    row.innerHTML = `<div class="round-title">${round.tab} ${round.label}` +
      `<span>${round.date || ""} · ${jumps.length} jumps</span></div>` +
      '<div class="charts"><div class="chart"></div><div class="chart"></div></div>';
    workspace.append(row);
    const [orderDiv, speedDiv] = row.querySelectorAll(".chart");
    if (!jumps.length) {
      orderDiv.innerHTML = speedDiv.innerHTML = '<p class="placeholder">No gate data.</p>';
      continue;
    }
    state.charts.push(gateByStartOrder(orderDiv, jumps, gateColor, gateMin, gateMax, maxStart));
    state.charts.push(gateBySpeed(speedDiv, jumps, gateColor, gateMin, gateMax));
  }
}

function gateByStartOrder(element, jumps, gateColor, gateMin, gateMax, maxStart) {
  const chart = echarts.init(element);
  const option = baseOption("Start order", "Gate");
  option.xAxis.min = 0;
  option.xAxis.max = maxStart + 1;
  option.xAxis.scale = false;
  option.xAxis.axisLabel = { showMaxLabel: false };
  Object.assign(option.yAxis, { min: gateMin, max: gateMax, interval: 1 });
  const jury = jumps.map((j) => [j.order, j.gate_jury ?? j.gate]);
  option.series = [
    { type: "line", step: "middle", data: jury, symbol: "none", silent: true, z: 1,
      lineStyle: { color: "#888", type: "dashed", width: 1.5 } },
    { type: "scatter", z: 3,
      data: jumps.map((j) => ({ ...pointStyle(j, gateColor), value: [j.order, j.gate] })) },
  ];
  chart.setOption(option);
  return chart;
}

function gateBySpeed(element, jumps, gateColor, gateMin, gateMax) {
  const chart = echarts.init(element);
  const option = baseOption("Speed [km/h]", "Gate");
  Object.assign(option.yAxis, { min: gateMin, max: gateMax, interval: 1 });
  // Equal speed and gate: stack the points upwards.
  const stack = new Map();
  const points = jumps.filter((j) => j.speed !== null).map((j) => {
    const key = `${j.gate}|${j.speed}`;
    const n = stack.get(key) || 0;
    stack.set(key, n + 1);
    return { ...pointStyle(j, gateColor), value: [j.speed, j.gate + Math.min(n, 6) * 0.13] };
  });
  option.series = [{ type: "scatter", data: points }];
  chart.setOption(option);
  return chart;
}

// ---------- start ----------
function bindEvents() {
  $("#picker-button").addEventListener("click", (event) => {
    event.stopPropagation();
    if ($("#picker-panel").hidden) openPicker(); else closePanels();
  });
  $("#picker-panel").addEventListener("click", (event) => event.stopPropagation());
  ["#search", "#season", "#category"].forEach((s) => $(s).addEventListener("input", renderPicker));
  $("#search").addEventListener("keydown", (event) => {
    if (event.key === "ArrowDown") { moveActive(1); event.preventDefault(); }
    if (event.key === "ArrowUp") { moveActive(-1); event.preventDefault(); }
    if (event.key === "Escape") closePanels();
    if (event.key === "Enter") {
      const li = $("#competition-list li.active") || $("#competition-list li[data-id]");
      if (li) { closePanels(); selectCompetition(Number(li.dataset.id)); }
    }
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
      if (!$("#picker-panel").hidden) renderPicker();
    });
  });

  $("#fav-nsa").value = state.favNsa;
  $("#fav-nsa").addEventListener("change", () => {
    state.favNsa = $("#fav-nsa").value.trim().toUpperCase();
    $("#fav-nsa").value = state.favNsa;
    saveSettings();
    renderWorkspace();
  });

  $("#refresh").addEventListener("click", async () => {
    try {
      const data = await getJson("/api/refresh", { method: "POST" });
      toast(data.message || "Database updated.");
    } catch (error) {
      toast(error.message);
    }
  });

  window.addEventListener("resize", () => state.charts.forEach((chart) => chart.resize()));
}

async function start() {
  const saved = loadSettings();
  bindEvents();
  renderGenders();
  renderTabs();
  try {
    const data = await getJson("/api/competitions");
    state.competitions = data.competitions;
    if (data.last_update) $("#refresh").title = `DB aktualisieren (last: ${data.last_update.replace("T", " ")})`;
  } catch (error) {
    toast(`Competitions could not be loaded: ${error.message}`);
    return;
  }
  fillFilters();
  const hash = new URLSearchParams(location.hash.slice(1));
  if (hash.get("tab")) state.tab = hash.get("tab");
  const wanted = Number(hash.get("comp")) || saved.compId;
  const first = state.competitions.find((c) => c.id === wanted) || filteredCompetitions()[0];
  if (first) await selectCompetition(first.id);
  else renderWorkspace();
}

start();
