"use strict";
// Jumper page: «what» × «how» like the competition page. The bar «what» in
// groups (Jumps · Results ┃ ★ My charts · Form · Speed · Wind · Distance ·
// DGW · Judges · Points ┃ Hills · Equipment), below it «how»: the views of
// the section (All · vs 1st · vs 10th · vs 30th …). A view is «section.view»
// («speed.top10») or a section alone («jumps», «form»). Loaded before app.js
// (uses its functions and state only when called).

const J_SECTIONS = [["jumps", "Jumps"], ["results", "Results"], ["mycharts", "★ My charts"], ["form", "Form"],
                    ["speed", "Speed"], ["wind", "Wind"], ["distance", "Distance"], ["dgw", "DGW"], ["judges", "Judges"],
                    ["points", "Points"], ["hills", "Hills"], ["info", "Info"]];
const J_GROUPS = [["jumps", "results"], ["mycharts", "form", "speed", "wind", "distance", "dgw", "judges", "points"],
                  ["hills", "info"]];
const J_VIEW_NAMES = {
  all: "All", top1: "vs 1st", top10: "vs 10th", top30: "vs 30th", event: "Event", ranks: "Ranks", cup: "Cup points",
  gain: "Round gain", h2h: "Head-to-head", training: "Training → comp.", consistency: "Consistency",
  seasons: "Seasons", style: "Style bonus", luck: "Wind luck", start: "Start position", comps: "Competitions",
};
const J_SECTION_VIEWS = {
  results: ["ranks", "cup", "gain", "h2h"],
  speed: ["all", "top1", "top10", "top30"],
  wind: ["luck", "start"],
  distance: ["all", "top1", "top10", "top30"],
  dgw: ["event", "top1", "top10", "top30", "training", "consistency", "seasons"],
  judges: ["all", "style"],
  points: ["top1", "top10", "top30", "comps"],
  hills: ["top1", "top10", "top30"],
};
// the tabs of before (and the views of the first version)
const J_OLD = { Jumps: "jumps", Form: "form", Points: "points.top1", DGW: "dgw.event", Results: "results.ranks",
                Speed: "speed.all", Judges: "judges.all", Hills: "hills.top1", equipment: "info", Equipment: "info" };
const J_REF = { top1: "", top10: "_10", top30: "_30" };

const jumperName = () => `${state.jumper.jumper.surname || ""} ${state.jumper.jumper.firstname || ""}`;
const jSection = (view) => String(view || "").split(".")[0];

// Every view: draws into a container (the workspace or a block of My charts).
const J_RENDER = {
  jumps: (w) => renderJumpsTable(w),
  form: (w) => renderJumperForm(w),
  "results.ranks": (w) => { jumperLegend(w, false); renderResultsChart(w, jumperName()); },
  "results.cup": (w) => renderCupPoints(w),
  "points.comps": (w) => renderCupComps(w),
  "results.gain": (w) => renderRoundGain(w),
  "results.h2h": (w) => renderHeadToHead(w),
  "speed.all": (w) => renderJumperChart(w, "Speed", "all"),   // the legend: renderJumperChart
  "wind.luck": (w) => renderWindLuck(w),
  "wind.start": (w) => renderStartPosition(w),
  "distance.all": (w) => renderDistance(w, null),
  "dgw.event": (w) => renderJumperDgw(w),
  "dgw.training": (w) => renderTrainingComp(w),
  "dgw.consistency": (w) => renderConsistency(w),
  "dgw.seasons": (w) => renderSeasonBoxes(w),
  "judges.all": (w) => renderJumperChart(w, "Judges"),
  "judges.style": (w) => renderStyleBonus(w),
  info: (w) => renderJumperInfo(w),
};
for (const [view, ref] of Object.entries(J_REF)) {
  J_RENDER[`speed.${view}`] = (w) => renderJumperChart(w, "Speed", ref);
  J_RENDER[`distance.${view}`] = (w) => renderDistance(w, ref);
  J_RENDER[`dgw.${view}`] = (w) => renderDgwBehind(w, ref);
  J_RENDER[`points.${view}`] = (w) => renderJumperChart(w, "Points", ref);
  J_RENDER[`hills.${view}`] = (w) => {
    renderHillsTable(w, jumperName(), jumperJumps(), ref);
    // the reference is chosen in the bar «how»: the toggles of the table not needed
    w.querySelectorAll(".hills-head > .ref-toggles:not(.dgw-toggles)").forEach((t) => t.remove());
  };
}

// A valid view: old names mapped, a section to its last (or first) view.
function jumperView(view) {
  if (J_OLD[view]) return J_OLD[view];
  if (view === "mycharts" || J_RENDER[view]) return view;
  if (J_SECTION_VIEWS[view]) {
    const last = state.jumperLast[view];
    return J_RENDER[last] ? last : `${view}.${J_SECTION_VIEWS[view][0]}`;
  }
  return "jumps";
}

function jumperGo(view) {
  state.jumperBack = null;
  state.jumperTab = jumperView(view);
  state.jumperLast[jSection(state.jumperTab)] = state.jumperTab;
  state.jumperEdit = false;
  saveSettings();
  renderJumperTabs();
  renderWorkspace();
}

const jViewTitle = (view) => {
  const section = jSection(view);
  const what = (J_SECTIONS.find(([k]) => k === section) || [, section])[1];
  const how = view.includes(".") ? J_VIEW_NAMES[view.split(".")[1]] : "";
  return how ? `${what} · ${how}` : what;
};

function renderJumperTabs() {
  state.jumperTab = jumperView(state.jumperTab);
  const nav = $("#tabs");
  nav.replaceChildren();
  const section = jSection(state.jumperTab);
  for (const keys of J_GROUPS) {
    const group = document.createElement("div");
    group.className = "tab-group";
    for (const key of keys) {
      const button = document.createElement("button");
      button.textContent = J_SECTIONS.find(([k]) => k === key)[1];
      if (key === section) button.classList.add("active");
      button.addEventListener("click", () => jumperGo(key));
      group.append(button);
    }
    nav.append(group);
  }
  // «how»: the views of the section; on the right the star (My charts)
  const bar = $("#subtabs");
  bar.replaceChildren();
  for (const view of J_SECTION_VIEWS[section] || []) {
    const button = document.createElement("button");
    button.textContent = J_VIEW_NAMES[view];
    if (`${section}.${view}` === state.jumperTab) button.classList.add("active");
    button.addEventListener("click", () => jumperGo(`${section}.${view}`));
    bar.append(button);
  }
  const right = document.createElement("div");
  right.className = "subtabs-right";
  teamButtons(right, "jumper");
  if (state.jumperBack && state.jumperBack.view === state.jumperTab) {
    const back = document.createElement("button");
    back.className = "my-back";
    back.textContent = "‹ Back to My charts";
    const index = state.jumperBack.index;
    back.addEventListener("click", () => {
      jumperGo("mycharts");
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
  if (section === "mycharts") {
    myJumperControls(right);
  } else if (state.jumper) {
    const mine = state.myCharts.jumper.items;
    const on = mine.includes(state.jumperTab);
    const star = document.createElement("button");
    star.className = `my-star${on ? " on" : ""}`;
    star.textContent = on ? "★ In My charts" : "☆ My charts";
    star.title = on ? "Remove this view from My charts (jumpers)" : "Add this view to My charts (jumpers)";
    star.addEventListener("click", () => {
      const at = mine.indexOf(state.jumperTab);
      if (at >= 0) mine.splice(at, 1); else mine.push(state.jumperTab);
      saveMyCharts();
      toast(at >= 0 ? "Removed from My charts" : "Added to My charts");
      renderJumperTabs();
    });
    right.append(star);
  }
  if (right.children.length) bar.append(right);
  bar.hidden = !bar.children.length;
}

function renderJumperPage(workspace) {
  if (!state.jumper) {
    workspace.innerHTML = '<p class="placeholder">Choose a jumper.</p>';
    return;
  }
  const view = jumperView(state.jumperTab);
  if (view === "mycharts") { renderMyJumperCharts(workspace); return; }
  J_RENDER[view](workspace);
}

// ---------- My charts of the jumper page ----------
function myJumperControls(right) {
  const edit = document.createElement("button");
  edit.textContent = state.jumperEdit ? "Done" : "Edit";
  edit.title = state.jumperEdit ? "Back to the report" : "Order and remove the charts";
  edit.addEventListener("click", () => { state.jumperEdit = !state.jumperEdit; renderJumperTabs(); renderWorkspace(); });
  const start = document.createElement("label");
  start.innerHTML = 'Open jumpers with <select><option value="last">the last view</option>' +
    '<option value="mycharts">My charts</option><option value="jumps">Jumps</option></select>';
  const select = start.querySelector("select");
  select.value = state.myCharts.jumper.start;
  select.addEventListener("change", () => { state.myCharts.jumper.start = select.value; saveMyCharts(); });
  const where = document.createElement("span");
  where.className = "hint";
  where.textContent = state.myStored === "server" ? "saved for your login" : "saved in this browser";
  right.append(edit, start, where);
}

function renderMyJumperCharts(workspace) {
  if (state.myObserver) state.myObserver.disconnect();
  const items = state.myCharts.jumper.items.filter((id) => J_RENDER[id]);
  if (state.jumperEdit) {
    const list = document.createElement("ol");
    list.className = "my-edit";
    if (!items.length) list.innerHTML = '<li class="empty">No charts yet.</li>';
    items.forEach((id) => {
      const li = document.createElement("li");
      li.innerHTML = `<span class="name">${escapeHtml(jViewTitle(id))}</span>` +
        '<button data-move="-1" title="Up">↑</button><button data-move="1" title="Down">↓</button>' +
        '<button data-remove title="Remove">✕</button>';
      li.addEventListener("click", (event) => {
        const button = event.target.closest("button");
        if (!button) return;
        const mine = state.myCharts.jumper.items;
        const at = mine.indexOf(id);
        if (button.dataset.remove !== undefined) mine.splice(at, 1);
        else moveItem(mine, at, at + Number(button.dataset.move));
        saveMyCharts();
        renderWorkspace();
      });
      list.append(li);
    });
    workspace.append(list);
    return;
  }
  if (!items.length) {
    workspace.innerHTML = '<p class="placeholder">No charts yet. Choose a view and click ☆ My charts in the bar above; ' +
      'the views come here in that order, for every jumper.</p>';
    return;
  }
  state.myObserver = new IntersectionObserver((entries) => entries.forEach((entry) => {
    if (!entry.isIntersecting || entry.target.dataset.drawn) return;
    entry.target.dataset.drawn = "1";
    state.myObserver.unobserve(entry.target);
    entry.target.draw();
  }), { rootMargin: "400px 0px" });
  items.forEach((id, index) => {
    const block = document.createElement("section");
    block.className = "my-item my-jumper";
    block.innerHTML = `<div class="my-title"><b>${index + 1}. ${escapeHtml(jViewTitle(id))}</b>` +
      '<a href="#" class="my-open" title="Open the view">open ›</a></div><div class="my-body"></div>';
    block.querySelector(".my-open").addEventListener("click", (event) => {
      event.preventDefault();
      jumperGo(id);
      state.jumperBack = { view: id, index };
      renderJumperTabs();
    });
    const body = block.querySelector(".my-body");
    block.draw = () => J_RENDER[id](body);
    workspace.append(block);
    state.myObserver.observe(block);
  });
}

// ---------- helpers ----------
// Season: May to April («25/26»); summer May to October.
const jSeason = (date) => { const y = Number(date.slice(0, 4)); const m = Number(date.slice(5, 7)); return m >= 5 ? y : y - 1; };
const jSeasonName = (s) => `${String(s).slice(2)}/${String(s + 1).slice(2)}`;
const jMean = (values) => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : null);
function jStd(values) {
  if (values.length < 2) return null;
  const m = jMean(values);
  return Math.sqrt(values.reduce((a, v) => a + (v - m) ** 2, 0) / (values.length - 1));
}
function quartiles(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const q = (p) => {
    const at = (sorted.length - 1) * p;
    const lo = Math.floor(at);
    return sorted[lo] + (sorted[Math.min(lo + 1, sorted.length - 1)] - sorted[lo]) * (at - lo);
  };
  return [sorted[0], q(0.25), q(0.5), q(0.75), sorted[sorted.length - 1]].map((v) => Math.round(v * 100) / 100);
}
// DGW of the round less the 1st / 10th / 30th; rounds without gate in the list: the distance.
const dgwBehind = (round, ref) => behindValue(round, round.no_gate ? "distance" : "dgw", ref);
const jPlaceholder = (w, text) => w.insertAdjacentHTML("beforeend", `<p class="placeholder">${text}</p>`);
// A plain chart of a whole width (no legend of the round types).
function jChart(w, title, info, height) {
  const element = fullChart(w, `${title} · ${escapeHtml(jumperName())}`, info);
  if (height) element.style.height = `${height}px`;
  return element;
}

// ---------- Distance ----------
// All: distance less the K point (comparable over the hills); vs 1st / 10th / 30th of the round.
function renderDistance(w, ref) {
  jumperLegend(w, true, "Mean per event");
  const element = jChart(w, "Distance", ref === null
    ? "distance less the K point of the hill [m] · line: mean per event"
    : `distance less the ${refName(ref)} longest of the round [m] · line: mean per event`);
  const option = timeOption(ref === null ? "Distance − K [m]" : `Distance vs the ${refName(ref)} [m]`);
  option.series = [];
  const items = jumperJumps().filter((x) => x.jump.distance !== null && x.jump.distance !== undefined);
  const value = (x) => (ref === null ? (x.event.hill && x.event.hill.k ? Math.round((x.jump.distance - x.event.hill.k) * 10) / 10 : null)
    : behindValue(x.round, "distance", ref));
  timeSeries(option, items, value, false, (v) => [ref === null ? "Distance − K" : `Δ to the ${refName(ref)}`, `${signedText(v)} m`]);
  eventBands(option, [...new Set(items.map((x) => x.event))]);
  makeChart(element, option);
}

// ---------- DGW vs the 1st / 10th / 30th ----------
function renderDgwBehind(w, ref) {
  jumperLegend(w, true, "Mean per event");
  const element = jChart(w, "DGW", `DGW of the round less the ${refName(ref)} of the round [m] ` +
    "(no gate in the list: the distance) · line: mean per event");
  const option = timeOption(`DGW Δ to the ${refName(ref)} [m]`);
  option.series = [];
  const items = jumperJumps();
  timeSeries(option, items, (x) => dgwBehind(x.round, ref), false, (v) => [`DGW Δ to the ${refName(ref)}`, `${signedText(v)} m`]);
  eventBands(option, [...new Set(items.filter((x) => dgwBehind(x.round, ref) !== null).map((x) => x.event))]);
  makeChart(element, option);
}

// ---------- Judges: style bonus ----------
// His judges points less the trend of the round at his distance (longer jumps
// get higher marks), per judge (÷ 3). +: better marks than his distance gives.
function styleBonus(x) {
  const t = x.round.jpts_trend;
  if (!t || x.jump.jpts === null || x.jump.jpts === undefined || x.jump.distance === null || x.jump.distance === undefined) return null;
  return Math.round((x.jump.jpts - (t.a + t.b * x.jump.distance)) / 3 * 10) / 10;
}

// A fall is far below the others: the scale ends at −4, lower values as a
// triangle at the bottom (the tooltip keeps the real value).
const STYLE_MIN = -4;
function clampLow(option, min) {
  for (const series of option.series) {
    if (series.type === "scatter") {
      series.data.forEach((d) => {
        if (d.value && d.value[1] < min) Object.assign(d, { value: [d.value[0], min], symbol: "triangle", symbolRotate: 180,
                                                                     itemStyle: { color: "#c62828", borderColor: "#7a1414" } });
      });
    } else if (series.type === "line") {
      series.data = series.data.map((d) => (Array.isArray(d) && d[1] < min ? [d[0], min] : d));
    }
  }
  option.yAxis.min = (extent) => Math.max(min, Math.floor(extent.min));
}

function renderStyleBonus(w) {
  const items = jumperJumps();
  if (!items.some((x) => styleBonus(x) !== null)) {
    jPlaceholder(w, "No style bonus: no round with at least 10 judged jumps (or the server still runs the old version).");
    return;
  }
  jumperLegend(w, true, "Mean per event");
  const element = jChart(w, "Style bonus", "judges points less the trend of the round at his distance, ÷ 3 = per judge " +
    "(trend: least squares of the judges points over the distance, at least 10 judged jumps; " +
    "+: the judges gave him more than his distance gives) · line: mean per event · red ▼: below −4 (a fall), at the bottom");
  const option = timeOption("Jpts ÷ 3 vs trend");
  option.series = [];
  timeSeries(option, items, styleBonus, false, (v) => ["Style bonus (per judge)", signedText(v)]);
  clampLow(option, STYLE_MIN);
  eventBands(option, [...new Set(items.filter((x) => styleBonus(x) !== null).map((x) => x.event))]);
  makeChart(element, option);
}

// ---------- Wind: luck and start position ----------
// Luck [m] = what the wind gave (his wind less the median of the round × the
// metres per m/s of the round) + what the compensation gave (his wind points
// less the median ÷ meter value). Exact compensation: 0; +: lucky.
function windLuck(x) {
  const m = x.round.median;
  const meter = x.event.hill && x.event.hill.pts_per_m;
  if (!m || m.wind === null || m.wpts === null || x.round.wind_slope === null || x.round.wind_slope === undefined
      || x.jump.wind === null || x.jump.wpts === null || !meter) return null;
  return Math.round(((x.jump.wind - m.wind) * x.round.wind_slope + (x.jump.wpts - m.wpts) / meter) * 10) / 10;
}

function renderWindLuck(w) {
  const items = jumperJumps();
  const values = items.map(windLuck).filter((v) => v !== null);
  if (!values.length) {
    jPlaceholder(w, "No wind luck: no round with wind, wind points and at least 10 jumps " +
      "(or the server still runs the old version).");
    return;
  }
  jumperLegend(w, true, "Mean per event");
  const mean = jMean(values);
  const element = jChart(w, "Wind luck", "estimate [m]: (his wind − median wind of the round) × metres per m/s of the round " +
    "(distance with the gate points as metres over the wind, least squares) + (his wind points − median) ÷ meter value · " +
    `+: the wind helped more than the compensation took · ${values.length} jumps, mean ${mean === null ? "–" : `${signedText(mean)} m`}`);
  const option = timeOption("Wind luck [m]");
  option.series = [];
  timeSeries(option, items, windLuck, false, (v) => ["Wind luck", `${signedText(v)} m`]);
  eventBands(option, [...new Set(items.filter((x) => windLuck(x) !== null).map((x) => x.event))]);
  makeChart(element, option);
}

function renderStartPosition(w) {
  const items = jumperJumps().filter((x) => x.jump.start_order && x.round.median && x.round.median.count
                                       && x.jump.wind !== null && x.round.median.wind !== null);
  if (!items.length) {
    jPlaceholder(w, "No start positions with wind (or the server still runs the old version).");
    return;
  }
  jumperLegend(w, true, "Mean per 10 % of the start list");
  const element = jChart(w, "Start position", "x: his place in the start list of the round (0 % first, 100 % last) · " +
    "y: his wind less the median wind of the round [m/s] (+: more headwind) · line: mean per 10 %");
  const option = baseOption("Start position [%]", "Wind vs median [m/s]");
  option.grid = { left: 56, right: 24, top: 30, bottom: 40 };
  Object.assign(option.xAxis, { min: 0, max: 100 });
  option.series = [];
  const at = (x) => Math.min(100, Math.round((x.jump.start_order - 1) / Math.max(1, x.round.median.count - 1) * 100));
  const value = (x) => Math.round((x.jump.wind - x.round.median.wind) * 100) / 100;
  for (const type of ["T", "P", "Q", "W"]) {
    const data = items.filter((x) => x.round.round_type === type)
      .map((x) => ({ value: [at(x), value(x)], tip: jumpTip(x, ["Wind vs median", `${signedText(value(x), 2)} m/s`]) }));
    if (data.length) option.series.push({ name: TYPE_NAMES[type], type: "scatter", symbolSize: 7,
      itemStyle: { color: sphere(TYPE_COLORS[type]), borderColor: "#333", borderWidth: 0.4 }, data });
  }
  const bins = Array.from({ length: 10 }, (_, i) => items.filter((x) => Math.min(9, Math.floor(at(x) / 10)) === i).map(value));
  option.series.push({ type: "line", silent: true, symbol: "circle", symbolSize: 5, lineStyle: { color: "#555", width: 1.6 },
                       itemStyle: { color: "#555" },
                       data: bins.map((b, i) => (b.length ? [i * 10 + 5, Math.round(jMean(b) * 100) / 100] : null)).filter(Boolean) });
  option.series.push({ type: "line", data: [], silent: true, markLine: { silent: true, symbol: "none", label: { show: false },
                       lineStyle: { color: "#888", type: "dashed" }, data: [{ yAxis: 0 }] } });
  makeChart(element, option);
}

// ---------- DGW: training → competition, consistency, seasons ----------
function renderTrainingComp(w) {
  const ref = "_10";
  const rows = [];
  for (const event of state.jumper.events.filter(eventShown)) {
    const of = (types) => event.rounds.filter((r) => types.includes(r.round_type) && !NOT_JUMPED.includes(r.jump.status))
      .map((r) => dgwBehind(r, ref)).filter((v) => v !== null);
    const training = of(["T", "P"]);
    const comp = of(["W"]);
    if (training.length && comp.length) rows.push({ event, training: jMean(training), comp: jMean(comp), n: [training.length, comp.length] });
  }
  w.insertAdjacentHTML("beforeend", `<div class="legend">${["AC", "FC", "COC", "WC", "WM"].map((g) =>
    `<span><i style="background:${GROUP_COLORS[g]}"></i>${g === "WC" ? "WC (GP)" : g}</span>`).join("")}` +
    '<span class="legend-gap"></span><span><i class="line"></i>the same in training and competition</span></div>');
  const better = rows.filter((r) => r.comp > r.training).length;
  const element = jChart(w, "Training → competition",
    `per event: mean DGW Δ to the 10th of the round in training and trial (x) and in the competition (y) [m] · ` +
    `above the line: better in the competition · ${rows.length} events, ${better} better in the competition`);
  if (!rows.length) { element.parentElement.remove(); jPlaceholder(w, "No event with training (or trial) and competition."); return; }
  const option = baseOption("Training and trial: DGW Δ to the 10th [m]", "Competition: DGW Δ to the 10th [m]");
  option.grid = { left: 60, right: 24, top: 30, bottom: 44 };
  const all = rows.flatMap((r) => [r.training, r.comp]);
  const lo = Math.floor(Math.min(...all) - 1);
  const hi = Math.ceil(Math.max(...all) + 1);
  Object.assign(option.xAxis, { min: lo, max: hi });
  Object.assign(option.yAxis, { min: lo, max: hi });
  option.series = ["AC", "FC", "COC", "WC", "WM"].map((group) => ({
    name: group, type: "scatter", symbolSize: 10,
    itemStyle: { color: sphere(GROUP_COLORS[group]), borderColor: "#333", borderWidth: 0.4 },
    data: rows.filter((r) => groupOf(r.event) === group).map((r) => ({
      value: [Math.round(r.training * 10) / 10, Math.round(r.comp * 10) / 10],
      tip: `<div class="round">${escapeHtml(r.event.name)}</div><div>Training and trial: <b>${signedText(r.training)} m</b> (${r.n[0]} jumps)</div>` +
           `<div>Competition: <b>${signedText(r.comp)} m</b> (${r.n[1]} jumps)</div>`,
    })),
  })).filter((s) => s.data.length);
  option.series.push({ type: "line", silent: true, symbol: "none", data: [[lo, lo], [hi, hi]],
                       lineStyle: { color: "#888", type: "dashed" } });
  makeChart(element, option);
}

function renderConsistency(w) {
  const ref = "_10";
  const window = 10;
  const items = jumperJumps().filter((x) => x.round.round_type === "W" && dgwBehind(x.round, ref) !== null)
    .sort((a, b) => a.date.localeCompare(b.date) || a.round.round_no - b.round.round_no);
  const element = jChart(w, "Consistency", `σ (standard deviation) of the DGW Δ to the 10th [m] over his last ${window} competition jumps ` +
    "(the smaller, the steadier) · grey bars: σ of the season");
  if (items.length < window) { element.parentElement.remove(); jPlaceholder(w, `Fewer than ${window} competition jumps.`); return; }
  const option = timeOption(`σ of the last ${window} [m]`);
  option.grid.top = 40;
  option.series = [];
  const data = [];
  for (let i = window - 1; i < items.length; i += 1) {
    const values = items.slice(i - window + 1, i + 1).map((x) => dgwBehind(x.round, ref));
    const s = Math.round(jStd(values) * 100) / 100;
    data.push({ value: [items[i].date, s], tip: jumpTip(items[i], [`σ of the last ${window}`, `${fmt(s, 2)} m`]) });
  }
  option.series.push({ name: "σ", type: "line", data, symbolSize: 5, lineStyle: { color: "#1f5fd6", width: 1.6 },
                       itemStyle: { color: "#1f5fd6" } });
  const seasons = new Map();
  for (const x of items) {
    const s = jSeason(x.date);
    if (!seasons.has(s)) seasons.set(s, []);
    seasons.get(s).push(x);
  }
  option.series.push({ type: "line", data: [], silent: true, z: 1, markArea: { silent: true, itemStyle: { color: "rgba(0,0,0,0.05)" },
    data: [...seasons].filter(([, list]) => list.length >= 3).map(([s, list]) => {
      const sd = jStd(list.map((x) => dgwBehind(x.round, ref)));
      return [{ xAxis: list[0].date, yAxis: 0, label: { show: true, position: "insideTop", fontSize: 10, color: "#555",
                                                       formatter: `${jSeasonName(s)}: σ ${fmt(sd, 1)} m (${list.length})` } },
              { xAxis: list[list.length - 1].date, yAxis: Math.round(sd * 100) / 100 }];
    }) } });
  makeChart(element, option);
}

function renderSeasonBoxes(w) {
  const items = jumperJumps();
  const seasons = [...new Set(items.map((x) => jSeason(x.date)))].sort();
  const element = jChart(w, "Seasons", "per season the spread of his DGW Δ to the 10th and to the 30th of the round [m] " +
    "(box: middle half, line: median, whiskers: smallest and largest) · round types and levels shown");
  const option = baseOption("Season", "DGW Δ [m]");
  option.grid = { left: 56, right: 24, top: 46, bottom: 40 };
  option.legend = { top: 4, left: "center", data: ["vs 10th", "vs 30th"] };
  option.xAxis = { type: "category", data: seasons.map(jSeasonName), name: "Season", nameLocation: "middle", nameGap: 26,
                   axisLabel: { fontSize: 10 }, nameTextStyle: { fontWeight: 600, fontSize: 11 } };
  option.dataZoom = [];
  option.tooltip = { trigger: "item", formatter: (p) => {
    const [, min, q1, med, q3, max] = p.value;
    return `<div class="round">${p.name} · ${p.seriesName}</div><div>n ${p.data.n}</div>` +
      `<div>median <b>${signedText(med)} m</b></div><div>middle half ${signedText(q1)} … ${signedText(q3)} m</div>` +
      `<div>range ${signedText(min)} … ${signedText(max)} m</div>`;
  } };
  option.series = [["_10", "vs 10th", "#1f5fd6"], ["_30", "vs 30th", "#2e8b3d"]].map(([ref, name, color]) => ({
    name, type: "boxplot", itemStyle: { color: mix(color, "#ffffff", 0.75), borderColor: color },
    data: seasons.map((s) => {
      const values = items.filter((x) => jSeason(x.date) === s).map((x) => dgwBehind(x.round, ref)).filter((v) => v !== null);
      return values.length ? { value: quartiles(values), n: values.length } : { value: [], n: 0 };
    }),
  }));
  option.series.push({ type: "line", data: [], silent: true, markLine: { silent: true, symbol: "none", label: { show: false },
                       lineStyle: { color: "#888", type: "dashed" }, data: [{ yAxis: 0 }] } });
  makeChart(element, option);
}

// ---------- Results: cup points, round gain, head-to-head ----------
const CUP_COLORS = { WC: "#d93025", GP: "#f06b5b", COC: "#8b5a2b", ICOC: "#b98a5a", FC: "#f08c00", OPA: "#6aa31a", AC: "#3f7d0e" };
const CUP_NAMES = { WC: "World Cup", GP: "Grand Prix", COC: "Continental Cup", ICOC: "Inter-Continental Cup",
                    FC: "FIS Cup", OPA: "OPA Cup", AC: "Alpen Cup" };
// «2026/2027» or «2026» (summer)
const cupSeasonName = (season) => (season.includes("/") ? `${season.slice(2, 4)}/${season.slice(7, 9)}` : `S ${season}`);

function renderCupPoints(w) {
  const cups = state.jumper.cups || [];
  if (!cups.length) {
    jPlaceholder(w, "No cup standings for him in the archive (World Cup, Grand Prix, COC, FIS Cup, OPA, Alpen Cup).");
    return;
  }
  const seasons = [...new Set(cups.map((c) => c.season))].sort((a, b) => b.localeCompare(a));
  const shown = state.cupSeason && (state.cupSeason === "all" || seasons.includes(state.cupSeason)) ? state.cupSeason : "all";
  const list = cups.filter((c) => shown === "all" || c.season === shown);
  const section = document.createElement("section");
  section.className = "round-row";
  section.innerHTML = `<div class="round-title">Cup points · ${escapeHtml(jumperName())}` +
    `<select class="cup-season"><option value="all">all seasons</option>${seasons.map((s) =>
      `<option value="${s}"${s === shown ? " selected" : ""}>${cupSeasonName(s)}</option>`).join("")}</select>` +
    "<span>his points added up over the events of each cup and season (from the cup standings PDFs, also events " +
    "without a result list here) · dot: an event with points · at the end: rank in the cup</span></div><div class=\"chart full\"></div>";
  w.append(section);
  section.querySelector(".cup-season").addEventListener("change", (event) => { state.cupSeason = event.target.value; renderWorkspace(); });
  const element = section.querySelector(".chart");
  element.style.width = `${w.clientWidth - 32}px`;
  element.style.height = `${Math.max(380, w.clientHeight - TITLE_HEIGHT - 150)}px`;
  const option = timeOption("Cup points");
  option.grid.top = 40;
  option.legend = { top: 4, left: "center", data: [...new Set(list.map((c) => CUP_NAMES[c.cup]))] };
  option.series = list.map((c) => {
    let sum = 0;
    const data = c.events.filter((e) => e.date).map((e) => {
      sum += e.points;
      return { value: [e.date, sum], symbolSize: e.points ? 6 : 0,
               tip: `<div class="round">${escapeHtml(CUP_NAMES[c.cup])} ${cupSeasonName(c.season)} · event ${e.no}</div>` +
                    `<div>${escapeHtml(e.place)} · ${e.date}</div><div>Points <b>${e.points}</b> · sum <b>${sum}</b></div>` };
    });
    const last = data[data.length - 1];
    if (last) last.label = { show: true, position: "right", fontSize: 10, color: CUP_COLORS[c.cup],
                             formatter: `${c.rank}.${c.ranked ? `/${c.ranked}` : ""}` };
    return { name: CUP_NAMES[c.cup], type: "line", step: "end", data, symbol: "circle",
             lineStyle: { color: CUP_COLORS[c.cup], width: 2 }, itemStyle: { color: CUP_COLORS[c.cup] } };
  });
  delete option.xAxis.max;
  makeChart(element, option);
  // the table: per season and cup rank, points, the leader
  const table = document.createElement("table");
  table.className = "ranking-table cup-table";
  table.innerHTML = "<thead><tr><th>Season</th><th>Cup</th><th class=\"num\">Rank</th><th class=\"num\">Points</th>" +
    "<th class=\"num\">Leader</th><th class=\"num\">Events with points</th></tr></thead><tbody>" +
    [...cups].sort((a, b) => b.season.localeCompare(a.season) || a.cup.localeCompare(b.cup)).map((c) =>
      `<tr><td>${cupSeasonName(c.season)}</td><td><i class="cup-dot" style="background:${CUP_COLORS[c.cup]}"></i>${escapeHtml(CUP_NAMES[c.cup])}</td>` +
      `<td class="num">${c.rank}.${c.ranked ? ` / ${c.ranked}` : ""}</td><td class="num">${c.total}</td><td class="num">${c.leader ?? ""}</td>` +
      `<td class="num">${c.events.filter((e) => e.points).length} / ${c.events.length}</td></tr>`).join("") + "</tbody>";
  w.append(table);
}

// Points › Competitions: one row per competition with cup points, newest first;
// per season (May–April) a bar with the totals on top, a thick line below.
// Points of the final rank (1–30: 100, 80 … 1; not mixed teams); the events of
// the cup standings with points but no result here are added (grey).
const COMP_CUPS = ["WC", "COC", "FC", "AC"];   // always shown; GP, ICOC, OPA only with points
function cupCompRows() {
  const standings = [];   // the events of the cup standings {cup, day, points, place}
  for (const c of state.jumper.cups || []) {
    for (const e of c.events.filter((x) => x.date)) standings.push({ cup: c.cup, day: e.date, points: e.points, place: e.place });
  }
  const results = [];     // his final results in cup competitions
  for (const event of state.jumper.events) {
    const cup = event.category;
    if (!CUP_CATEGORIES.includes(cup)) continue;
    (event.result_rounds || []).forEach((roundId, i) => {
      const final = (event.results || [])[i];
      const round = event.rounds.find((r) => r.round_id === roundId);
      if (!round) return;
      const first = event.rounds.filter((r) => r.round_type === "W" && r.codex === round.codex)
        .sort((a, b) => a.round_no - b.round_no)[0] || round;
      const team = event.gender === "A" || ["LAD", "NAT", "MIX"].includes(round.jump.nsa);
      const ranked = !team && Number.isInteger(final) && final <= 30 ? CUP_POINTS[final - 1] : null;
      results.push({ event, cup, day: round.date || event.date, final, of: first.rank_of, team, ranked, match: null,
                     pdf: round.source_rl ? `/pdf/${round.round_id}/rl` : null, source: round.source_rl });
    });
  }
  // Each result to one event of the standings of its cup, the standings date some events a
  // day off: same day and his points first, then within 2 days, then any of the same day.
  const days = (a, b) => Math.abs(Date.parse(a) - Date.parse(b)) / 864e5;
  const passes = [(r, e) => e.day === r.day && e.points === (r.ranked || 0),
                  (r, e) => days(e.day, r.day) <= 2 && e.points === (r.ranked || 0),
                  (r, e) => e.day === r.day,
                  (r, e) => days(e.day, r.day) <= 2 && !e.points];
  for (const pass of passes) {
    for (const r of results.filter((x) => !x.match)) {
      const e = standings.find((x) => !x.used && x.cup === r.cup && pass(r, x));
      if (e) { e.used = true; r.match = e; }
    }
  }
  const rows = [];
  for (const r of results) {
    // the points of his final rank (standings not yet updated show 0); no rank: of the standings
    const points = r.ranked || (!Number.isInteger(r.final) && !r.team && r.match ? r.match.points : null);
    if (points) {
      rows.push({ day: r.day, cup: r.cup, points, name: `${r.day}${r.event.name.slice(10)}`, rank: r.final, of: r.of, pdf: r.pdf, source: r.source,
                  differs: r.match && r.match.points !== points ? r.match.points : null });
    }
  }
  // events of the standings with points and no result here
  for (const e of standings.filter((x) => !x.used && x.points)) {
    rows.push({ day: e.day, cup: e.cup, points: e.points, name: `${e.day} ${e.cup} ${e.place}`, rank: null, of: null,
                standingsOnly: true });
  }
  return rows.sort((a, b) => b.day.localeCompare(a.day) || b.name.localeCompare(a.name));
}

function renderCupComps(w) {
  const rows = cupCompRows();
  if (!rows.length) { jPlaceholder(w, "No competitions with cup points (World Cup, Grand Prix, COC, FIS Cup, OPA, Alpen Cup)."); return; }
  // in the order WC, GP, COC, ICOC, FC, OPA, AC: GP, ICOC and OPA only with points
  const cups = CUP_CATEGORIES.filter((c) => COMP_CUPS.includes(c) || rows.some((r) => r.cup === c));
  const seasonOf = (day) => {   // May–April, as the season boxplot
    const y = Number(day.slice(0, 4));
    return Number(day.slice(5, 7)) >= 5 ? `${y}/${String(y + 1).slice(2)}` : `${y - 1}/${String(y).slice(2)}`;
  };
  const cells = (list) => {
    const sum = (cup) => list.filter((r) => !cup || r.cup === cup).reduce((t, r) => t + r.points, 0);
    return cups.map((c) => `<td class="num">${sum(c) || ""}</td>`).join("");
  };
  // bar at the end: points in the colour of the cup, full at 100
  const bar = (r) => {
    const color = CUP_COLORS[r.cup] || "#999";
    const to = Math.min(100, r.points);
    return `<td class="cup-bar"><i style="width:${to}%;background:${color}${r.standingsOnly ? ";opacity:.35" : ""}"></i></td>`;
  };
  let body = "";
  const bySeason = new Map();
  for (const r of rows) {
    const key = seasonOf(r.day);
    if (!bySeason.has(key)) bySeason.set(key, []);
    bySeason.get(key).push(r);
  }
  for (const [season, list] of bySeason) {
    const total = list.reduce((t, r) => t + r.points, 0);
    body += `<tr class="season-bar"><td>Season ${season} <span class="season-total">(Total ${total} Points)</span></td><td></td><td class="num">${list.length} comp.</td>${cells(list)}<td></td></tr>`;
    body += list.map((r, i) => `<tr class="${i === list.length - 1 ? "season-end" : ""}${r.standingsOnly ? " standings-only" : ""}"` +
      `${r.standingsOnly ? ' title="From the cup standings only: no result list here"'
        : r.differs !== null ? ` title="Points of the final rank; the cup standings show ${r.differs} for this day"` : ""}>` +
      `<td><i class="cup-dot" style="background:${CUP_COLORS[r.cup]}"></i>${escapeHtml(r.name)}</td>` +
      `<td class="pdf">${r.pdf ? `<a href="${escapeHtml(r.pdf)}" target="_blank" rel="noopener" title="FIS result list ${escapeHtml(r.source)}">PDF</a>` : ""}</td>` +
      `<td class="num">${r.rank === null ? "" : rankHtml(`${r.rank}${r.of ? `/${r.of}` : ""}`, true)}</td>${cells([r])}${bar(r)}</tr>`).join("");
  }
  const section = document.createElement("section");
  section.className = "ranking";
  section.innerHTML = `<div class="round-title">Cup points per competition · ${escapeHtml(jumperName())}` +
    `<span>${rows.length} competitions with points · points of the final rank ` +
    `(100, 80, 60 … 1 for 1–30) · blue row: totals of the season (May–April) · bars: points, full at 100 · ` +
    `grey and italic: only in the cup standings (no result list here, so no PDF and no rank) · no team competitions (their points count for the nations)</span></div>` +
    `<table class="ranking-table cup-comps"><thead><tr><th>Competition</th><th>RL</th><th class="num">Rank/of</th>` +
    cups.map((c) => `<th class="num" title="${escapeHtml(CUP_NAMES[c])}">${c}</th>`).join("") +
    `<th class="cup-bar">Points (100 = full)</th></tr></thead><tbody>${body}</tbody></table>`;
  w.append(section);
}

// The competitions with two competition rounds he jumped: rank after the 1st
// round and the final rank (of the result list). A competition: the
// competition rounds up to the round of its final result (event.result_rounds).
function roundGains() {
  const out = [];
  for (const event of state.jumper.events.filter(eventShown)) {
    const ends = event.result_rounds || [];
    let rounds = [];
    for (const round of [...event.rounds].sort((a, b) => a.round_no - b.round_no)) {
      if (round.round_type === "W") rounds.push(round);
      const at = ends.indexOf(round.round_id);
      if (at < 0) continue;
      const final = (event.results || [])[at];
      if (rounds.length >= 2 && typeof final === "number") {
        const first = rounds[0];
        const last = rounds[rounds.length - 1];
        const after1 = first.jump.rank ?? first.jump.round_rank;
        if (after1 && !NOT_JUMPED.includes(first.jump.status) && !NOT_JUMPED.includes(last.jump.status)) {
          out.push({ event, first, last, after1, final, gain: after1 - final, date: last.date || event.date });
        }
      }
      rounds = [];
    }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

function renderRoundGain(w) {
  const rows = roundGains();
  const up = rows.filter((r) => r.gain > 0).length;
  const down = rows.filter((r) => r.gain < 0).length;
  const mean = jMean(rows.map((r) => r.gain));
  const element = jChart(w, "Round gain", "per competition with two rounds: rank after the 1st round less the final rank " +
    `(+: places won in the 2nd round) · ${rows.length} competitions: ${up} better, ${down} worse` +
    (mean === null ? "" : `, mean ${signedText(mean)}`));
  if (!rows.length) { element.parentElement.remove(); jPlaceholder(w, "No competition with two rounds."); return; }
  const option = baseOption("Competition", "Places won in the 2nd round");
  option.grid = { left: 56, right: 24, top: 30, bottom: 40 };
  option.xAxis = { type: "category", data: rows.map((r, i) => i + 1), name: "Competition (oldest left)", nameLocation: "middle",
                   nameGap: 26, axisLabel: { fontSize: 10 }, nameTextStyle: { fontWeight: 600, fontSize: 11 } };
  option.series = [{ type: "bar", barMaxWidth: 18, data: rows.map((r) => ({
    value: r.gain,
    itemStyle: { color: r.gain > 0 ? "#2e8b3d" : r.gain < 0 ? "#c62828" : "#999", borderColor: GROUP_COLORS[groupOf(r.event)], borderWidth: 1 },
    tip: `<div class="round">${escapeHtml(r.event.name)}</div><div>${r.date}</div>` +
         `<div>after the 1st round <b>${r.after1}.</b> · final <b>${r.final}.</b></div><div>gain <b>${signedText(r.gain, 0)}</b></div>`,
  })) }];
  makeChart(element, option);
}

// Head-to-head: the rounds both jumped; his points less the other's.
async function renderHeadToHead(w) {
  const me = state.jumper.jumper;
  const others = (state.jumpers || []).filter((p) => p.fis_code !== me.fis_code && (!me.gender || !p.gender || p.gender === me.gender));
  const section = document.createElement("section");
  section.className = "round-row";
  const current = state.h2h && state.h2h !== me.fis_code ? others.find((p) => p.fis_code === state.h2h) : null;
  section.innerHTML = `<div class="round-title">Head-to-head · ${escapeHtml(jumperName())} vs ` +
    `<input class="h2h-input" list="h2h-list" placeholder="another jumper (name, NSA)" value="${current ? escapeHtml(jumperText(current)) : ""}">` +
    `<datalist id="h2h-list">${others.map((p) => `<option value="${escapeHtml(jumperText(p))}">`).join("")}</datalist>` +
    "<span>the rounds both jumped (round types and levels shown): his points less the other's, in metres (÷ meter value)</span></div>";
  w.append(section);
  const input = section.querySelector(".h2h-input");
  input.addEventListener("change", () => {
    const found = others.find((p) => jumperText(p) === input.value);
    if (!found) return;
    state.h2h = found.fis_code;
    state.h2hData = null;
    renderWorkspace();
  });
  if (!current) { jPlaceholder(w, "Choose another jumper."); return; }
  if (!state.h2hData || state.h2hData.jumper.fis_code !== current.fis_code) {
    try {
      state.h2hData = await getJson(`/api/jumper/${current.fis_code}`);
    } catch (error) {
      toast(`Jumper could not be loaded: ${error.message}`);
      return;
    }
    if (!w.isConnected) return;
  }
  const theirs = new Map(state.h2hData.events.flatMap((e) => e.rounds.map((r) => [r.round_id, r.jump])));
  const rows = jumperJumps().filter((x) => theirs.has(x.round.round_id) && !NOT_JUMPED.includes(theirs.get(x.round.round_id).status))
    .map((x) => {
      const other = theirs.get(x.round.round_id);
      const meter = x.event.hill && x.event.hill.pts_per_m;
      const diff = meter && x.jump.points !== null && other.points !== null ? Math.round((x.jump.points - other.points) / meter * 10) / 10 : null;
      return { ...x, other, diff };
    }).filter((x) => x.diff !== null).sort((a, b) => a.date.localeCompare(b.date));
  const wins = rows.filter((x) => x.diff > 0).length;
  const losses = rows.filter((x) => x.diff < 0).length;
  // the final ranks of the competitions both have
  let compWins = 0, compLosses = 0;
  for (const event of state.jumper.events.filter(eventShown)) {
    const other = state.h2hData.events.find((e) => e.comp_id === event.comp_id);
    if (!other) continue;
    (event.results || []).forEach((r, i) => {
      const o = (other.results || [])[i];
      if (typeof r === "number" && typeof o === "number") { if (r < o) compWins += 1; else if (o < r) compLosses += 1; }
      else if (typeof r === "number" && o !== undefined && o !== null) compWins += 1;
      else if (typeof o === "number" && r !== undefined && r !== null) compLosses += 1;
    });
  }
  section.querySelector("span").insertAdjacentHTML("beforeend",
    ` · rounds <b>${wins} : ${losses}</b> · competitions (final rank) <b>${compWins} : ${compLosses}</b>`);
  if (!rows.length) { jPlaceholder(w, "No round both jumped."); return; }
  jumperLegend(w, true, "Mean per event");
  w.append(section);   // the legend above the title
  const chart = document.createElement("div");
  chart.className = "chart full";
  section.append(chart);
  chart.style.width = `${w.clientWidth - 32}px`;
  chart.style.height = `${Math.max(380, w.clientHeight - TITLE_HEIGHT - 70)}px`;
  const option = timeOption(`Δ points vs ${current.surname || ""} [m]`);
  option.series = [];
  timeSeries(option, rows, (x) => x.diff, false, (v) => [`vs ${escapeHtml(current.surname || "")}`, `${signedText(v)} m`]);
  eventBands(option, [...new Set(rows.map((x) => x.event))]);
  makeChart(chart, option);
}

// ---------- Equipment: ski brands, disqualifications, sanctions ----------
// «YC …» / «RC …» at the start of the DSQ reason of a result list (from 2025/26)
function cardFromReason(reason) {
  const found = /^\s*(YC|RC)\b/.exec(reason || "");
  return found ? (found[1] === "RC" ? "red-card" : "yellow-card") : "";
}
const cardDay = (iso) => (iso ? `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(2, 4)}` : "");
// the cards of the jumper on one bar, as Lists › YC › Timeline: from 01.06.2025 (the card system, 2025/26 from
// the DSQ/NPS of the result lists) to today + 365 days, rounded up to the next month: every window to its end.
// 36 months on the width (a month at least 30 px), scrolls sideways when narrower, then to the right end.
const CARD_SYSTEM_START = "2025-06-01";
function cardTimelineHtml(cards) {
  if (!cards.length) return "";
  const today = new Date().toISOString().slice(0, 10);
  const ms = (iso) => Date.parse(`${iso}T00:00:00Z`);
  const ahead = new Date(ms(today) + 365 * 86400000);
  const from = ms(CARD_SYSTEM_START);
  const to = Date.UTC(ahead.getUTCFullYear(), ahead.getUTCMonth() + 1, 1);
  const x = (iso) => Math.min(100, ((ms(iso) - from) / (to - from)) * 100);
  const ticks = [];
  for (let d = new Date(from); d.getTime() < to; d.setUTCMonth(d.getUTCMonth() + 1)) {
    ticks.push({ at: ((d.getTime() - from) / (to - from)) * 100, text: d.getUTCMonth() === 0 || !ticks.length
      ? `${String(d.getUTCMonth() + 1).padStart(2, "0")}.${String(d.getUTCFullYear()).slice(2)}` : String(d.getUTCMonth() + 1).padStart(2, "0") });
  }
  const list = [...cards].sort((a, b) => a.race_date.localeCompare(b.race_date));
  const tip = cardChainLines(list).join("\n");
  return CARD_TIMELINE_LEGEND + `<div class="cards-timeline jumper-timeline" data-months="${ticks.length}"><div class="ct-scroll">` +
    `<div class="ct-row ct-axis"><div class="ct-track">${ticks.map((t) =>
      `<span class="ct-tick" style="left:${t.at}%">${t.text}</span>`).join("")}</div></div>` +
    `<div class="ct-row" title="${escapeHtml(tip)}"><div class="ct-track">${cardTimelineBar(list, x, today)}</div></div></div></div>`;
}
// after the layout: the width of the months (36 on the width, at least 30 px), the right end in view
function sizeCardTimeline(root) {
  const timeline = root.querySelector(".jumper-timeline");
  if (!timeline) return;
  const months = Number(timeline.dataset.months);
  const scroll = timeline.querySelector(".ct-scroll");
  scroll.style.width = `${Math.max(timeline.clientWidth / 36, 30) * months}px`;
  timeline.scrollLeft = timeline.scrollWidth;
}

function renderJumperInfo(w) {
  if (!state.regulations && !state.regulationsLoading) {   // the full article in the tooltips
    state.regulationsLoading = true;
    loadRegulations().then(() => { if (state.page === "jumper") renderWorkspace(); });
  }
  const name = jumperName();
  const jumps = state.jumper.events.filter(eventShown).flatMap((event) => event.rounds.map((round) => ({ event, round, jump: round.jump,
    date: round.date || event.date }))).sort((a, b) => a.date.localeCompare(b.date));
  // ski brands: periods of the same brand
  const periods = [];
  for (const x of jumps) {
    const brand = x.jump.ski_brand;
    if (!brand) continue;
    const last = periods[periods.length - 1];
    if (last && last.brand === brand) { last.to = x.date; last.n += 1; } else periods.push({ brand, from: x.date, to: x.date, n: 1 });
  }
  // One row per disqualification (DSQ/NPS of the result list), with the sanction of its Equipment
  // Control Report (EQCR) and the card of the FIS sanctions list (same codex); a report or card
  // without a DSQ here gets its own row.
  const rows = [];
  const byCodex = new Map();
  for (const x of jumps.filter((x) => ["DSQ", "NPS"].includes(x.jump.status))) {
    const row = { date: x.date, what: x.jump.status, event: x.event.name, round: `${x.round.tab} ${x.round.label}`,
                  codex: x.round.codex, reason: x.jump.dsq_reason || "", listCard: cardFromReason(x.jump.dsq_reason),
                  rl: x.round.source_rl ? { href: `/pdf/${x.round.round_id}/rl`, title: `FIS result list ${x.round.source_rl}` } : null };
    rows.push(row);
    if (!byCodex.has(row.codex)) byCodex.set(row.codex, row);
  }
  const codexOf = new Map(jumps.map((x) => [x.round.codex, x]));
  const rowFor = (codex, date, sanction) => {
    if (byCodex.has(codex)) return byCodex.get(codex);
    const x = codexOf.get(codex);
    const row = { date: x ? x.date : (date || ""), what: sanction || "EQCR", event: x ? x.event.name : "", round: codex,
                  codex, reason: "", rl: x && x.round.source_rl ? { href: `/pdf/${x.round.round_id}/rl`,
                  title: `FIS result list ${x.round.source_rl}` } : null };
    rows.push(row);
    byCodex.set(codex, row);
    return row;
  };
  for (const s of state.jumper.sanctions || []) {
    const row = rowFor(s.codex, s.date, null);
    if (!row.event) row.event = `${s.place || ""} ${s.event || ""}`.trim();
    row.eqcr = s;
  }
  for (const c of state.jumper.cards || []) {
    const row = rowFor(c.codex, c.race_date, c.sanction);
    if (!row.event) row.event = `${c.race_date} ${c.category} ${c.place}`;
    row.card = c;
  }
  rows.sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const cell = (r) => {
    // the card: the FIS list, else the report, else «YC/RC» of the result list (cards from 2025/26)
    const colour = r.card ? (r.card.card === "Red" ? "red-card" : "yellow-card")
      : r.eqcr && r.eqcr.card ? cardOf(r.eqcr.card).colour : r.listCard;
    return colour ? `<i class="card ${colour}" title="${colour === "red-card" ? "Red" : "Yellow"} card"></i>` : "";
  };
  const cardText = (r) => {
    const c = r.card;
    if (!c) return r.eqcr && r.eqcr.card ? escapeHtml(cardOf(r.eqcr.card).text) : "";
    const parts = [`${c.card}${c.red_number ? ` (${c.red_number}.)` : ""} · valid ${cardDay(c.valid_from)}–${cardDay(c.valid_until)}`];
    const superseded = /of (\d{2})\.(\d{2})\.(\d{4})/.exec(c.superseded_by || "");
    if (superseded) parts.push(`→ red card ${superseded[1]}.${superseded[2]}.`);
    if (c.card === "Red" && c.suspension_count)
      parts.push(`suspended ${c.suspension_count} comp.${c.suspension_level ? ` (${c.suspension_level})` : ""}, start from ${cardDay(c.start_from)}` +
        `${c.suspension_status ? ` · ${c.suspension_status.toLowerCase()}` : ""}`);
    if (c.quota_cut) parts.push(`${c.nsa} −${c.quota_cut} quota: ${c.quota_events || ""}`);
    return parts.map(escapeHtml).join("<br>");
  };
  const reasonText = (r) => {
    const violation = (r.card && r.card.violation) || (r.eqcr && r.eqcr.violation) || r.reason;
    const remark = r.card && r.card.remark ? ` · ${r.card.remark}` : "";
    return escapeHtml(`${violation || ""}${remark}`);
  };
  // tooltip: the suspended competitions, the remark of the report, the full article
  const tip = (r) => {
    const suspended = r.card && r.card.suspended ? `Suspended competitions:\n${r.card.suspended}` : "";
    const remarks = r.eqcr && r.eqcr.remarks && r.eqcr.remarks.length ? `Equipment Control Report: ${r.eqcr.remarks.join(" ")}` : "";
    const violation = (r.card && r.card.violation) || (r.eqcr && r.eqcr.violation) || r.reason;
    return [suspended, remarks, typeof articleText === "function" ? articleText(violation) : violation].filter(Boolean).join("\n\n");
  };
  // RL and EQCR in their own columns: the buttons stand one under the other
  const links = (r) => `<td class="pdf">${r.rl ? `<a href="${escapeHtml(r.rl.href)}" target="_blank" rel="noopener" title="${escapeHtml(r.rl.title)}">RL</a>` : ""}</td>` +
    `<td class="pdf">${r.eqcr && r.eqcr.url ? `<a href="${escapeHtml(r.eqcr.url)}" target="_blank" rel="noopener" title="FIS Equipment Control Report ${escapeHtml(r.eqcr.codex)}">EQCR</a>` : ""}</td>`;
  const disq = `<div class="jinfo-note">disqualifications (DSQ, NPS) of the result lists with the sanction of the Equipment Control ` +
    "Report and the card (FIS sanctions list from 2026/27; 2025/26: every DSQ/NPS a yellow card, the next one a red card, to the end " +
    "of period VII) · hover a row: suspended competitions, remark, rule</div>" +
    cardTimelineHtml(state.jumper.cards || []) + (rows.length
      ? `<table class="ranking-table equipment-table"><thead><tr><th>Date</th><th>What</th><th>Event</th><th>Round / codex</th><th>RL</th><th>EQCR</th><th>Card</th><th>Reason</th></tr></thead><tbody>${
        rows.map((r) => `<tr class="${[["DSQ", "NPS"].includes(r.what) ? "out red" : "",
          r.card ? (r.card.card === "Red" ? "card-rc" : "card-yc") : ""].filter(Boolean).join(" ")}" title="${escapeHtml(tip(r))}"><td>${escapeHtml(r.date)}</td>` +
          `<td class="what">${escapeHtml(r.what)} ${cell(r)}</td><td>${escapeHtml(r.event)}</td><td>${escapeHtml(r.round)}</td>` +
          `${links(r)}<td class="card-text">${cardText(r)}</td><td class="violation">${reasonText(r)}</td></tr>`).join("")}</tbody></table>`
      : '<p class="placeholder">No disqualification or sanction.</p>');
  const page = document.createElement("div");
  page.className = "info-page jumper-info";
  page.innerHTML = `<div class="round-title">Info · ${escapeHtml(name)}</div>` + personalBlock(periods) +
    '<div class="info-block jinfo-form"><div class="info-title">Form</div><div class="jinfo-body"><div class="jinfo-chart"></div></div></div>' +
    `<div class="info-block"><div class="info-title">Disquali-<br>fications<br><small>${rows.length}</small></div><div class="jinfo-body">${disq}</div></div>`;
  w.append(page);
  sizeCardTimeline(page);
  drawJumperFormRanks(page.querySelector(".jinfo-chart"));
}

// Info › Personal: the person, the spellings and nations of the result lists, ski brands, personal best,
// the jumps and competitions in the database per cup (columns as the Overview of a competition).
function personalBlock(periods) {
  const j = state.jumper.jumper;
  const p = state.jumper.personal || { names: [], nations: [], cups: [] };
  const day = (iso) => (iso ? longDate(iso) : "");
  const span = (a, b) => (a === b ? day(a) : `${day(a)} – ${day(b)}`);
  const born = j.dob ? `${day(j.dob)} (${Math.floor((Date.now() - Date.parse(j.dob)) / 31557600000)})` : (j.birth_year || "");
  const best = p.best ? `${p.best.distance} m${p.best.fall ? " (fall)" : ""}` : "";
  const bestWhere = p.best ? `${day(p.best.date)} ${p.best.category} ${p.best.place}${p.best.hs ? ` HS${Math.round(p.best.hs)}` : ""}` : "";
  const c0 = [[["Name", "lab"], [escapeHtml(`${j.surname || ""} ${j.firstname || ""}`)]],
    [["NSA", "lab"], [`${rankingFlag(j.nsa)}${escapeHtml(j.nsa || "")}`]], [["FIS code", "lab"], [String(j.fis_code)]],
    [["Born", "lab"], [born]], [["Club", "lab"], [escapeHtml(j.club || "")]],
    [["Personal best", "lab"], [`<b>${best}</b>`]], [["", "lab"], [escapeHtml(bestWhere)]]];
  const c1 = [[["Names in the result lists", "lab", 3]],
    ...p.names.map((n) => [[escapeHtml(n.name)], [span(n.from, n.to)], [String(n.jumps), "num"]])];
  if (p.nations.length > 1) {
    c1.push([["Nations (from the first jump)", "lab", 3]],
      ...p.nations.map((n) => [[`${rankingFlag(n.nsa)}${escapeHtml(n.nsa)}`], [span(n.from, n.to)], [String(n.jumps), "num"]]));
  }
  c1.push([["Ski brands", "lab", 3]], ...(periods.length ? [...periods].reverse().map((b) => [[escapeHtml(b.brand)], [span(b.from, b.to)], [String(b.n), "num"]])
    : [[["none in the result lists"], [""], [""]]]));
  const total = p.cups.reduce((t, c) => { ["T", "P", "Q", "W", "jumps", "comps"].forEach((k) => { t[k] = (t[k] || 0) + (c[k] || 0); }); return t; }, {});
  const statRow = (c, label) => [[label, "lab"], ...["T", "P", "Q", "W", "jumps", "comps"].map((k) => [String(c[k] || 0), "num"]),
    [c.from ? `${c.from.slice(0, 4)}–${c.to.slice(0, 4)}` : ""]];
  const c2 = [[["Jumps in the database", "lab", 8]],
    [["Cup", "lab"], ["Train.", "lab num"], ["Trial", "lab num"], ["Quali", "lab num"], ["Comp.", "lab num"], ["Jumps", "lab num"],
     ["Comps", "lab num"], ["Years", "lab"]],
    ...p.cups.map((c) => statRow(c, escapeHtml(c.cup))), statRow(total, "Total")];
  return infoBlock("Personal", [c0, c1, c2], { names: ["jp0", "jp1", "jp2"] });
}

// Info › Form: his Elo rank and Golf rank each week of the last year (list=form; the first time up to a minute)
const FORM_RANKS = {};
async function drawJumperFormRanks(element) {
  const j = state.jumper.jumper;
  const key = `${j.gender || "M"}.${j.fis_code}`;
  if (!FORM_RANKS[key]) {
    element.innerHTML = '<p class="placeholder">Computing the weekly Elo and Golf lists (the first time up to a minute) …</p>';
    try {
      FORM_RANKS[key] = await (await fetch(`/api/ranking?list=form&fis=${j.fis_code}&gender=${j.gender || "M"}`)).json();
    } catch (error) {
      element.innerHTML = '<p class="placeholder">Form: not loaded.</p>';
      return;
    }
    if (!element.isConnected) return;
  }
  const data = FORM_RANKS[key];
  if (!data.dates || !data.dates.length) { element.innerHTML = '<p class="placeholder">No lists.</p>'; return; }
  element.innerHTML = "";
  element.style.height = "320px";
  const chart = echarts.init(element);
  const pairs = (ranks) => data.dates.map((d, i) => [d, ranks[i] ?? null]);
  const ends = (data.period_ends || []).map(([d, label]) => ({ xAxis: d, label: { formatter: label.split(" ").pop() },
    lineStyle: { color: /VII$/.test(label) ? "#555" : "#c8c8c8", width: /VII$/.test(label) ? 2 : 1, type: "solid" } }));
  const shown = [...data.elo, ...data.golf].filter((r) => r != null);
  chart.setOption({
    animation: false,
    grid: { left: 48, right: 24, top: 34, bottom: 28 },
    legend: { top: 0, right: 24, data: ["Elo rank", "Golf rank"] },
    tooltip: { trigger: "axis", formatter: (items) => {
      const i = data.dates.indexOf(items[0].axisValue) >= 0 ? data.dates.indexOf(items[0].axisValue) : items[0].dataIndex;
      return `${longDate(data.dates[i])}<br>Elo rank <b>${data.elo[i] ?? "–"}</b> of ${data.rated[i]}` +
        `<br>Golf rank <b>${data.golf[i] ?? "–"}</b> of ${data.golf_rated[i]}`;
    } },
    xAxis: { type: "time", min: data.dates[0], max: data.dates[data.dates.length - 1], splitLine: { show: false } },
    yAxis: { type: "value", inverse: true, min: 1, max: shown.length ? Math.max(10, Math.ceil(Math.max(...shown) / 10) * 10) : 10,
      name: "Rank", nameLocation: "middle", nameGap: 32, splitLine: { lineStyle: { color: "#eee" } } },
    series: [
      { name: "Elo rank", type: "line", data: pairs(data.elo), symbolSize: 6, connectNulls: false, color: "#2f6fb5",
        markLine: { silent: true, symbol: "none", data: ends, label: { fontSize: 10, color: "#777", position: "start" } } },
      { name: "Golf rank", type: "line", data: pairs(data.golf), symbolSize: 6, connectNulls: false, color: "#2e8b57" },
    ],
  });
}
