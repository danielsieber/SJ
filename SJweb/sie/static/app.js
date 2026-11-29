"use strict";
// SIE competition page: top bar, competition picker, tabs and the Gate tab.

const FIXED_TABS = ["Info", "Gate", "Speed", "Wind", "Distance", "DGW", "Jury", "Points"];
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
  tab: "Gate",
  genders: new Set(["M", "W", "A"]),
  favNsa: "SUI",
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
  // A single M, W or A is the gender; every other word is searched anywhere in the name.
  const letters = new Set(words.filter((w) => ["m", "w", "a"].includes(w)).map((w) => w.toUpperCase()));
  const texts = words.filter((w) => !["m", "w", "a"].includes(w));
  return state.competitions.filter((c) =>
    state.genders.has(c.gender) &&
    (!letters.size || letters.has(c.gender)) &&
    texts.every((word) => c.name.toLowerCase().includes(word)));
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
async function updateDatabase() {
  closePanels();
  const dialog = $("#update-dialog");
  const status = $("#update-status");
  const body = $("#update-log tbody");
  body.replaceChildren();
  $("#update-summary").textContent = "";
  status.className = "";
  status.textContent = "Checking FIS for new PDFs …";
  dialog.showModal();
  try {
    const data = await getJson("/api/refresh", { method: "POST" });
    status.textContent = data.message || "Done.";
    for (const item of data.items || []) {
      const row = body.insertRow();
      row.insertCell().textContent = item.codex;
      row.insertCell().textContent = item.list;
      const steps = row.insertCell();
      steps.textContent = (item.steps || []).join(" → ") + (item.error ? ` · ${item.error}` : "");
      if (item.error) steps.className = "error";
    }
    $("#update-summary").textContent = data.summary || "";
  } catch (error) {
    status.className = "error";
    status.textContent = error.message;
  }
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
  renderRoundChips();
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

// «Rounds 7/7» in the title bar (chart tabs only): a list to show or hide rounds.
function renderRoundChips() {
  const shown = Boolean(state.comp) && CHART_TABS.includes(state.tab);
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
  return state.favNsa && jump.country === state.favNsa.toUpperCase();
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

function rankText(rank) {
  return rank === null || rank === undefined ? "" : `${rank}.`;
}

function nsaText(jump) {
  return jump.country && jump.country !== jump.nsa ? `${jump.nsa} (${jump.country})` : (jump.nsa || "");
}

function tooltip(jump, round) {
  const hill = state.comp.hill || {};
  const rows = [];
  const row = (label, pts = "", rank = "", cls = "") =>
    rows.push(`<tr class="${cls}"><td>${label}</td><td class="pts">${pts}</td><td class="rank">${rank}</td></tr>`);

  if (jump.speed !== null) row(`Speed ${fmt(jump.speed)} km/h`, "", rankText(jump.speed_rank));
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
    row(`Wind ${fmt(jump.wind, 2)} m/s`, fmt(jump.wpts), rankText(jump.wind_rank));
  }
  if (jump.distance !== null) {
    const share = hill.hs ? ` (${fmt(jump.distance / hill.hs * 100)}%)` : "";
    row(`Distance ${fmt(jump.distance)} m${share}`, fmt(jump.dpts), rankText(jump.distance_rank));
  }
  if (jump.jpts !== null) {
    const judges = [jump.j_a, jump.j_b, jump.j_c, jump.j_d, jump.j_e]
      .filter((v) => v !== null).map((v) => fmt(v)).join(" ");
    row(`Jury <span class="judges">${judges}</span>`, fmt(jump.jpts), rankText(jump.jury_rank));
  }
  if (jump.rpts !== null) row("Roundpoints", fmt(jump.rpts), rankText(jump.round_rank), "total");
  if (jump.dgw !== null) {
    rows.push('<tr class="gap"><td colspan="3"></td></tr>');
    row("DGW", fmt(jump.dgw), rankText(jump.dgw_rank));
  }
  if (jump.status) row(escapeHtml(jump.status), escapeHtml(jump.dsq_reason || ""), "", "status");

  const start = `Start ${jump.order ?? "–"} (start list ${jump.start_order ?? "–"}) · Bib ${escapeHtml(jump.bib ?? "–")}`;
  return `<table class="tip">` +
    `<tr class="head"><td colspan="3"><b>${escapeHtml(jump.name_pdf)}</b> ${escapeHtml(nsaText(jump))}</td></tr>` +
    `<tr><td colspan="3">${start}</td></tr>${rows.join("")}</table>`;
}

// ---------- charts ----------
function baseOption(xName, yName) {
  return {
    animation: false,
    grid: { left: 52, right: 18, top: 30, bottom: 46 },
    tooltip: { trigger: "item", borderColor: "#e06666", padding: [6, 10],
               formatter: (p) => (p.data && p.data.jump ? tooltip(p.data.jump, p.data.round) : "") },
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

// Gate axis left, gate points of the round right ('-4.8P').
function gateAxes(option, round, gateMin, gateMax) {
  Object.assign(option.yAxis, { min: gateMin, max: gateMax, interval: 1 });
  const points = round.gate_points || {};
  const right = {
    type: "value", min: gateMin, max: gateMax, interval: 1, position: "right",
    splitLine: { show: false },
    axisLabel: { color: "#6b6b70", formatter: (gate) => {
      const pts = points[gate];
      return pts === undefined ? "" : `${pts > 0 ? "+" : ""}${pts.toFixed(1)}P`;
    } },
  };
  option.yAxis = [option.yAxis, right];
  option.grid.right = Object.keys(points).length ? 58 : 18;
  option.dataZoom[1].yAxisIndex = [0, 1];
}

function renderGateTab(workspace) {
  const rounds = state.comp.rounds;
  const started = rounds.flatMap((r) => r.jumps.filter((j) => j.order !== null));
  const gates = [...new Set(started.map(shownGate).filter((g) => g !== null && g !== undefined))]
    .sort((a, b) => a - b);
  const gateMin = gates.length ? gates[0] - 1 : 0;
  const gateMax = gates.length ? gates[gates.length - 1] + 1 : 1;
  const maxStart = Math.max(1, ...started.map((j) => j.order));

  const legend = document.createElement("div");
  legend.className = "legend";
  const swatch = (color) => `background:radial-gradient(circle at 35% 30%, ${mix(color, "#ffffff", 0.75)}, ${color} 45%, ${mix(color, "#000000", 0.5)})`;
  const fav = state.favNsa || "–";
  const favIcon = state.flags.has(fav)
    ? `<i class="flag" style="background-image:url('/flags/${fav}.svg')"></i>`
    : `<i style="${swatch(FAVOURITE)}"></i>`;
  legend.innerHTML =
    [...new Set(gates)].map((g) => `<span><i style="${swatch(gateColor(g))}"></i>Gate ${g}</span>`).join("") +
    `<span>${favIcon}${escapeHtml(fav)} (favourite NSA)</span>` +
    '<span><i class="dotted"></i>Coach request &ge; HS 95 %</span>' +
    '<span><i class="dotted red"></i>Coach request &lt; HS 95 %</span>' +
    '<span><i class="diamond" style="background:#fff"></i>NPS</span>' +
    '<span><i class="triangle"></i>DSQ</span>' +
    '<span><i class="line"></i>Jury gate</span>';
  workspace.append(legend);

  for (const round of rounds) {
    if (state.hiddenRounds.has(round.tab)) continue;
    const jumps = round.jumps.filter((j) => j.order !== null && shownGate(j) !== null);
    const row = document.createElement("section");
    row.className = "round-row";
    row.innerHTML = `<div class="round-title">${round.tab} ${round.label}` +
      `<span>${round.date || ""} · ${jumps.filter((j) => !NOT_JUMPED.includes(j.status)).length} jumps</span></div>` +
      '<div class="charts"><div class="chart"></div><div class="chart"></div></div>';
    workspace.append(row);
    const [orderDiv, speedDiv] = row.querySelectorAll(".chart");
    if (!jumps.length) {
      orderDiv.innerHTML = speedDiv.innerHTML = '<p class="placeholder">No gate data.</p>';
      continue;
    }
    state.charts.push(gateByStartOrder(orderDiv, round, jumps, gateMin, gateMax, maxStart));
    state.charts.push(gateBySpeed(speedDiv, round, jumps, gateMin, gateMax));
  }
}

// Zoom snaps to whole steps (gates 1, start order 1, speed 0.5 km/h).
function snapZoom(chart, steps) {
  chart.on("datazoom", () => {
    steps.forEach(([zoomIndex, axis, step]) => {
      const extent = chart.getModel().getComponent(axis, 0).axis.scale.getExtent();
      const start = Math.floor(extent[0] / step + 1e-9) * step;
      const end = Math.max(Math.ceil(extent[1] / step - 1e-9) * step, start + step);
      if (Math.abs(start - extent[0]) > 1e-9 || Math.abs(end - extent[1]) > 1e-9) {
        chart.dispatchAction({ type: "dataZoom", dataZoomIndex: zoomIndex, startValue: start, endValue: end });
      }
    });
  });
}

// Click on a ball: its tooltip stays (several possible); click on it closes it.
function pinOnClick(chart, element) {
  chart.on("click", (params) => {
    if (!params.data || !params.data.jump) return;
    const workspace = $("#workspace");
    const box = document.createElement("div");
    box.className = "pinned-tip";
    box.title = "Click to close";
    box.innerHTML = `<div class="round">${params.data.round.tab} ${params.data.round.label}</div>` +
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

function gateByStartOrder(element, round, jumps, gateMin, gateMax, maxStart) {
  const chart = echarts.init(element);
  const option = baseOption("Start order", "Gate");
  option.xAxis.min = 0;
  option.xAxis.max = maxStart + 1;
  option.xAxis.scale = false;
  option.xAxis.axisLabel = { showMaxLabel: false };
  gateAxes(option, round, gateMin, gateMax);
  const jury = jumps.map((j) => [j.order, j.gate_now]);
  option.series = [
    { type: "line", step: "middle", data: jury, symbol: "none", silent: true, z: 1,
      lineStyle: { color: "#888", type: "dashed", width: 1.5 } },
    ...scatterSeries(jumps, round, (j) => [j.order, shownGate(j)]),
  ];
  chart.setOption(option);
  snapZoom(chart, [[0, "xAxis", 1], [1, "yAxis", 1]]);
  pinOnClick(chart, element);
  return chart;
}

function gateBySpeed(element, round, jumps, gateMin, gateMax) {
  const chart = echarts.init(element);
  const option = baseOption("Speed [km/h]", "Gate");
  gateAxes(option, round, gateMin, gateMax);
  // Equal speed and gate: stack the points upwards.
  const stack = new Map();
  const offset = new Map();
  const withSpeed = jumps.filter((j) => j.speed !== null && j.gate !== null);
  for (const j of withSpeed) {
    const key = `${j.gate}|${j.speed}`;
    const n = stack.get(key) || 0;
    stack.set(key, n + 1);
    offset.set(j, Math.min(n, 6) * 0.13);
  }
  option.series = scatterSeries(withSpeed, round, (j) => [j.speed, j.gate + offset.get(j)]);
  option.xAxis.min = (extent) => Math.floor(extent.min * 2) / 2 - 0.5;
  option.xAxis.max = (extent) => Math.ceil(extent.max * 2) / 2 + 0.5;
  chart.setOption(option);
  snapZoom(chart, [[0, "xAxis", 0.5], [1, "yAxis", 1]]);
  pinOnClick(chart, element);
  return chart;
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
      if (li) { closePanels(); selectCompetition(Number(li.dataset.id)); }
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

  $("#fav-nsa").value = state.favNsa;
  $("#fav-nsa").addEventListener("change", () => {
    state.favNsa = $("#fav-nsa").value.trim().toUpperCase();
    $("#fav-nsa").value = state.favNsa;
    saveSettings();
    renderWorkspace();
  });

  $("#refresh").addEventListener("click", updateDatabase);
  $("#update-close").addEventListener("click", () => $("#update-dialog").close());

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
    state.flags = new Set(data.flags || []);
    state.lastUpdate = data.last_update;
    showLastUpdate();
    setInterval(showLastUpdate, 60000);
  } catch (error) {
    toast(`Competitions could not be loaded: ${error.message}`);
    return;
  }
  const hash = new URLSearchParams(location.hash.slice(1));
  if (hash.get("tab")) state.tab = hash.get("tab");
  const wanted = Number(hash.get("comp")) || saved.compId;
  const first = state.competitions.find((c) => c.id === wanted) || filteredCompetitions()[0];
  if (first) await selectCompetition(first.id);
  else renderWorkspace();
}

start();
