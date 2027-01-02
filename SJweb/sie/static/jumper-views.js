"use strict";
// Jumper page: «what» × «how» like the competition page. The bar «what» in
// groups (Jumps · Results ┃ ★ My charts · Form · Speed · Wind · Distance ·
// DGW · Judges · Points ┃ Hills · Equipment), below it «how»: the views of
// the section (All · vs 1st · vs 10th · vs 30th …). A view is «section.view»
// («speed.top10») or a section alone («jumps», «form»). Loaded before app.js
// (uses its functions and state only when called).

const J_SECTIONS = [["overview", "Overview"], ["jumps", "Jumps"], ["results", "Results"], ["mycharts", "★ My charts"], ["form", "Form"],
                    ["speed", "Speed"], ["wind", "Wind"], ["distance", "Distance"], ["dgw", "DGW"], ["judges", "Judges"],
                    ["points", "Points"], ["sjelo", "SJELO"], ["hills", "Hills"]];
const J_GROUPS = [["overview", "jumps", "results"], ["mycharts", "form", "speed", "wind", "distance", "dgw", "judges", "points", "sjelo"],
                  ["hills"]];
const J_VIEW_NAMES = {
  all: "All", top1: "vs 1st", top10: "vs 10th", top30: "vs 30th", event: "Event", ranks: "Ranks", cup: "Cup points",
  gain: "Round gain", h2h: "Head-to-head", training: "Training → comp.", consistency: "Consistency",
  seasons: "Seasons", style: "Style bonus", luck: "Wind luck", start: "Start position", comps: "Competitions", weekends: "Per weekend", time: "Over time", rank: "Rank over time",
};
const J_SECTION_VIEWS = {
  results: ["ranks", "cup", "gain", "h2h"],
  speed: ["weekends", "all", "top1", "top10", "top30"],
  wind: ["luck", "start"],
  distance: ["all", "top1", "top10", "top30"],
  dgw: ["event", "top1", "top10", "top30", "training", "consistency", "seasons"],
  judges: ["all", "style"],
  points: ["top1", "top10", "top30", "comps"],
  sjelo: ["comps", "time", "rank"],
  hills: ["top1", "top10", "top30"],
};
// Views that take fixed round types: only these buttons T/P/Q/C act (the others grey).
const J_TYPES_USED = { "results.gain": "", "points.comps": "", "dgw.training": "", "dgw.consistency": "W", "sjelo.comps": "QW", "sjelo.time": "", "sjelo.rank": "" };
// the tabs of before (and the views of the first version)
const J_OLD = { Jumps: "jumps", Form: "form", Points: "points.top1", DGW: "dgw.event", Results: "results.ranks",
                Speed: "speed.all", Judges: "judges.all", Hills: "hills.top1", equipment: "overview", Equipment: "overview",
                info: "overview" };   // Info: now in Overview (2026-12-17)
const J_REF = { top1: "", top10: "_10", top30: "_30" };

const jumperName = () => `${state.jumper.jumper.surname || ""} ${state.jumper.jumper.firstname || ""}`;
const jSection = (view) => String(view || "").split(".")[0];

// Every view: draws into a container (the workspace or a block of My charts).
const J_RENDER = {
  jumps: (w) => renderJumpsTable(w),
  form: (w) => renderJumperForm(w),
  "sjelo.comps": (w) => renderJumperSjelo(w, drawJumperSjelo),   // sjelo-view.js
  "sjelo.time": (w) => renderJumperSjelo(w, drawSjeloTime),
  "sjelo.rank": (w) => renderJumperSjelo(w, drawSjeloRank),
  "results.ranks": (w) => { jumperLegend(w, false); renderResultsChart(w, jumperName()); },
  "results.cup": (w) => renderCupPoints(w),
  "points.comps": (w) => renderCupComps(w),
  "results.gain": (w) => renderRoundGain(w),
  "results.h2h": (w) => renderHeadToHead(w),
  "speed.all": (w) => renderJumperChart(w, "Speed", "all"),   // the legend: renderJumperChart
  "speed.weekends": (w) => renderSpeedWeekends(w),
  "wind.luck": (w) => renderWindLuck(w),
  "wind.start": (w) => renderStartPosition(w),
  "distance.all": (w) => renderDistance(w, null),
  "dgw.event": (w) => renderJumperDgw(w),
  "dgw.training": (w) => renderTrainingComp(w),
  "dgw.consistency": (w) => renderConsistency(w),
  "dgw.seasons": (w) => renderSeasonBoxes(w),
  "judges.all": (w) => renderJumperChart(w, "Judges"),
  "judges.style": (w) => renderStyleBonus(w),
  overview: (w) => renderJumperInfo(w),
  info: (w) => renderJumperInfo(w),   // My charts saved with Info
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

// ---------- Speed per weekend ----------
// One row per weekend (event), the newest first: a column per round, his speed less the gate trend (speed_dev), in the
// colours of Speed · All. The same scale in every row; the few columns beyond it are cut (▲▼), their value is written.
const SW = { step: 40, bar: 28, left: 34, half: 44, label: 13, foot: 15 };   // px
function speedWeekendSvg(items, limit) {
  const zero = SW.label + SW.half;
  const height = zero + SW.half + SW.label + SW.foot;
  const width = SW.left + items.length * SW.step + 6;
  const y = (v) => zero - v / limit * SW.half;
  const line = (v) => `<line x1="${SW.left}" x2="${width}" y1="${y(v)}" y2="${y(v)}" class="${v ? "" : "zero"}"/>` +
    `<text x="${SW.left - 5}" y="${y(v) + 3}" class="scale">${v ? signedText(v, limit % 1 ? 2 : 1) : "0"}</text>`;
  let out = line(limit) + line(0) + line(-limit);
  items.forEach((x, i) => {
    const left = SW.left + i * SW.step;
    const middle = left + SW.step / 2;
    if (i && x.date !== items[i - 1].date) out += `<line x1="${left}" x2="${left}" y1="4" y2="${height}" class="day"/>`;   // another day
    const v = x.jump.speed_dev ?? null;
    if (v === null) {
      out += `<text x="${middle}" y="${zero - 4}" class="none">–</text>`;
    } else {
      const top = y(Math.min(limit, Math.max(v, 0)));
      const bottom = y(Math.max(-limit, Math.min(v, 0)));
      const cut = Math.abs(v) > limit ? (v > 0 ? "▲" : "▼") : "";
      out += `<rect x="${middle - SW.bar / 2}" width="${SW.bar}" y="${top}" height="${Math.max(1, bottom - top)}" fill="${TYPE_COLORS[x.round.round_type]}"/>` +
        `<text x="${middle}" y="${v < 0 ? bottom + 11 : top - 3}" class="value">${signedText(v, 2)}${cut}</text>`;
    }
    out += `<text x="${middle}" y="${height - 3}" class="round">${escapeHtml(x.round.tab)}</text>` +
      `<rect x="${left}" width="${SW.step}" y="0" height="${height}" class="hit" data-jump="${x.index}"/>`;
  });
  return `<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${out}</svg>`;
}

// 11.–13.12.2026, 30.12.2026–01.01.2027
function daysText(from, to) {
  const [a, b] = [from, to].map((d) => d.split("-").reverse());
  if (from === to) return a.join(".");
  if (a[2] !== b[2]) return `${a.join(".")}–${b.join(".")}`;
  return `${a[0]}.${a[1] === b[1] ? "" : `${a[1]}.`}–${b.join(".")}`;
}

// The tooltip of the columns (data-jump: the place in items) in table
function speedTips(section, table, items, valueOf = null) {
  // the tooltip of the jump, as in the charts; by touch: a tap
  const tip = document.createElement("div");
  tip.className = "jump-tip";
  tip.hidden = true;
  section.append(tip);
  const show = (event) => {
    const hit = event.target.closest("[data-jump]");
    tip.hidden = !hit;
    if (!hit) return;
    const x = items[Number(hit.dataset.jump)];
    const v = x.jump.speed_dev ?? null;
    tip.innerHTML = jumpTip(x, valueOf ? valueOf(x) : ["Speed ±Trend", v === null ? "–" : `${signedText(v, 2)} km/h`]);
    const place = () => {
      const box = hit.getBoundingClientRect();
      const { width, height } = tip.getBoundingClientRect();
      const page = document.documentElement;
      tip.style.left = `${Math.max(6, Math.min(box.left + box.width / 2 - width / 2, page.clientWidth - width - 6))}px`;
      tip.style.top = `${box.bottom + height + 10 <= page.clientHeight ? box.bottom + 4 : Math.max(6, box.top - height - 4)}px`;
    };
    place();
    requestAnimationFrame(place);   // translated by now (i18n.js)
  };
  table.addEventListener("mouseover", show);
  table.addEventListener("click", show);
  table.addEventListener("mouseleave", () => { tip.hidden = true; });
}

function renderSpeedWeekends(w) {
  const items = jumperJumps();
  items.forEach((x, i) => { x.index = i; });
  const weekends = [];
  for (const event of new Set(items.map((x) => x.event))) {
    const jumps = items.filter((x) => x.event === event);
    const values = jumps.map((x) => x.jump.speed_dev).filter((v) => v !== null && v !== undefined);
    if (!values.length) continue;
    const days = jumps.map((x) => x.date).sort();
    weekends.push({ event, jumps, mean: jMean(values), from: days[0], to: days[days.length - 1] });
  }
  if (!weekends.length) { jPlaceholder(w, "No jumps with a measured speed."); return; }
  weekends.sort((a, b) => b.to.localeCompare(a.to));
  const sizes = weekends.flatMap((x) => x.jumps.map((j) => j.jump.speed_dev)).filter((v) => v !== null && v !== undefined)
    .map(Math.abs).sort((a, b) => a - b);
  const limit = Math.max(0.5, Math.ceil(sizes[Math.floor((sizes.length - 1) * 0.97)] * 4) / 4);
  const legend = document.createElement("div");
  legend.className = "legend";
  legend.innerHTML = ["T", "P", "Q", "W"].map((t) => `<span><i class="band" style="background:${TYPE_COLORS[t]}"></i>${TYPE_NAMES[t]}</span>`).join("");
  const section = document.createElement("section");
  section.className = "ranking";
  section.innerHTML = `<div class="round-title">Speed per weekend · ${escapeHtml(jumperName())}` +
    "<span>speed ± gate trend of the competition [km/h] per round · the same scale in every row (▲▼: beyond it) · dashed line: another day</span></div>" +
    '<table class="ranking-table speed-weekends"><thead><tr><th>Weekend</th><th>Speed ± gate trend per round</th></tr></thead><tbody>' +
    weekends.map((x, i) => `<tr class="${weekends[i + 1] && jSeason(weekends[i + 1].to) !== jSeason(x.to) ? "season-end" : ""}">` +
      `<td><b>${escapeHtml(placeOf(x.event))}</b><div><i class="cup-dot" style="background:${cupColor(x.event.category)}"></i>${escapeHtml(x.event.category)} · ` +
      `${daysText(x.from, x.to)}</div><div class="mean">Mean <b>${signedText(x.mean, 2)}</b> km/h</div></td>` +
      `<td><div class="sw-chart">${speedWeekendSvg(x.jumps, limit)}</div></td></tr>`).join("") + "</tbody></table>";
  w.append(legend, section);
  speedTips(section, section.querySelector("table"), items);
  w.addEventListener("scroll", () => { section.querySelector(".jump-tip").hidden = true; }, { passive: true });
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
// Speed vs 1st / 10th / 30th: a wrong measurement of the fastest puts all others far behind (more than 6 km/h off the
// gate trend: left out by the server, api.add_speed_deviation)
const SPEED_SCALE = 3;
function clampLow(option, min, max = Infinity) {
  for (const series of option.series) {
    if (series.type === "scatter") {
      series.data.forEach((d) => {
        if (d.value && d.value[1] < min) Object.assign(d, { value: [d.value[0], min], symbol: "triangle", symbolRotate: 180,
                                                                     itemStyle: { color: "#c62828", borderColor: "#7a1414" } });
        else if (d.value && d.value[1] > max) Object.assign(d, { value: [d.value[0], max], symbol: "triangle",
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
// Luck [m] = what the wind gave (his wind less the median of the round × the metres per m/s of the event, api.wind_slope: each
// jumper compared with himself) + what the compensation gave (his wind points less the median ÷ meter value). Exact
// compensation: 0; +: lucky. The same values as Event › Team (teamLuck).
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
    jPlaceholder(w, "No wind luck: no event with wind, wind points and enough jumps " +
      "(or the server still runs the old version).");
    return;
  }
  jumperLegend(w, true, "Mean per event");
  const mean = jMean(values);
  const element = jChart(w, "Wind luck", "estimate [m]: (his wind − median wind of the round) × metres per m/s of the event " +
    "(each jumper compared with himself over the rounds) + (his wind points − median) ÷ meter value · " +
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
const SJELO_COLOR = "#d93025", SJP_COLOR = "#222";   // SJELO red, SJP and SJP52 black in every chart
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
  option.grid.right = 68;   // the rank behind the last point («100./103»)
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
    if (last) last.label = { show: true, position: "right", fontSize: 12, color: CUP_COLORS[c.cup],
                             formatter: `${c.rank}.${c.ranked ? `{of|/${c.ranked}}` : ""}`,
                             rich: { of: { fontSize: 9, color: "#888" } } };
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
      `<td class="num">${rankHtml(`${c.rank}.${c.ranked ? `/${c.ranked}` : ""}`)}</td><td class="num">${c.total}</td><td class="num">${c.leader ?? ""}</td>` +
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
      results.push({ event, cup, codex: round.codex, day: round.date || event.date, final, of: first.rank_of, team, ranked, match: null,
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
      rows.push({ day: r.day, cup: r.cup, codex: r.codex, points, name: `${r.day}${r.event.name.slice(10)}`, rank: r.final, of: r.of, pdf: r.pdf, source: r.source,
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
      `<td><i class="cup-dot" style="background:${CUP_COLORS[r.cup]}"></i>${escapeHtml(r.name)}${pointMark(r.codex, state.jumper.jumper.fis_code, true)}</td>` +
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
      if (round.round_type !== "W") continue;
      if (rounds.length && rounds[0].codex !== round.codex) rounds = [];   // another competition before (team, out after its 1st round)
      rounds.push(round);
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
  option.grid = { left: 56, right: 24, top: 30, bottom: 104 };
  // «Engelb. 28.12.26» upright, the oldest left; too many for the width: not every one (zoom in)
  option.xAxis = { type: "category", data: rows.map((r, i) => String(i)), axisTick: { show: false }, axisLabel: { rotate: 90, margin: 6,
    formatter: (v) => `{p|${headPlace(resultPlace(rows[v].event))}} {d|${shortDate(rows[v].date)}${rows[v].date.slice(2, 4)}}`,
    rich: { p: { fontSize: 11, fontWeight: 600, color: "#333" }, d: { fontSize: 11, color: "#777" } } } };
  // on the whole column and the name below, also where no place was won or lost
  option.tooltip = { ...option.tooltip, trigger: "axis", axisPointer: { type: "none" }, formatter: (items) => (items.length ? items[0].data.tip : "") };
  option.series = [{ type: "bar", barMaxWidth: 18, data: rows.map((r) => ({
    value: r.gain,
    itemStyle: { color: r.gain > 0 ? "#2e8b3d" : r.gain < 0 ? "#c62828" : "#999", borderColor: GROUP_COLORS[groupOf(r.event)], borderWidth: 1 },
    tip: `<div class="round">${escapeHtml(r.event.name)}</div><div>${r.date}</div>` +
         `<div>after the 1st round <b>${r.after1}.</b> · final <b>${r.final}.</b></div><div>gain <b>${signedText(r.gain, 0)}</b></div>`,
  })) }];
  columnHover([{ chart: makeChart(element, option), ids: rows.map((r, i) => i) }]);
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
  // the card: the FIS list, else the report, else «YC/RC» of the result list (cards from 2025/26)
  const cardColour = (r) => (r.card ? (r.card.card === "Red" ? "red-card" : "yellow-card")
    : r.eqcr && r.eqcr.card ? cardOf(r.eqcr.card).colour : r.listCard);
  const cell = (r) => {
    const colour = cardColour(r);
    const open = r.card && r.card.provisional;
    return colour ? `<i class="card ${colour}${open ? " prov-card" : ""}" title="${open ? CARD_PROVISIONAL : `${colour === "red-card" ? "Red" : "Yellow"} card`}"></i>` : "";
  };
  const cardLines = (r) => {
    const c = r.card;
    if (!c) return r.eqcr && r.eqcr.card ? [cardOf(r.eqcr.card).text] : [];
    const parts = [`${c.card}${c.red_number ? ` (${c.red_number}.)` : ""} · valid ${cardDay(c.valid_from)}–${cardDay(c.valid_until)}`];
    const superseded = /of (\d{2})\.(\d{2})\.(\d{4})/.exec(c.superseded_by || "");
    if (c.provisional) parts.push(CARD_PROVISIONAL);
    if (superseded) parts.push(`→ red card ${superseded[1]}.${superseded[2]}.`);
    if (c.card === "Red" && c.suspension_count)
      parts.push(`suspended ${c.suspension_count} comp.${c.suspension_level ? ` (${c.suspension_level})` : ""}, start from ${cardDay(c.start_from)}` +
        `${c.suspension_status ? ` · ${c.suspension_status.toLowerCase()}` : ""}`);
    if (c.quota_cut) parts.push(`${c.nsa} −${c.quota_cut} quota: ${c.quota_events || ""}`);
    return parts;
  };
  const cardText = (r) => cardLines(r).map(escapeHtml).join("<br>");
  const reasonPlain = (r) => {
    const violation = (r.card && r.card.violation) || (r.eqcr && r.eqcr.violation) || r.reason;
    const remark = r.card && r.card.remark ? ` · ${r.card.remark}` : "";
    return `${violation || ""}${remark}`;
  };
  const reasonText = (r) => escapeHtml(reasonPlain(r));
  // tooltip: the suspended competitions, the remark of the report, the full article
  const tip = (r) => {
    const suspended = r.card && r.card.suspended ? `Suspended competitions:\n${r.card.suspended}` : "";
    const remarks = r.eqcr && r.eqcr.remarks && r.eqcr.remarks.length ? `Equipment Control Report: ${r.eqcr.remarks.join(" ")}` : "";
    const violation = (r.card && r.card.violation) || (r.eqcr && r.eqcr.violation) || r.reason;
    return [suspended, remarks, typeof articleText === "function" ? articleText(violation) : violation].filter(Boolean).join("\n\n");
  };
  // tooltip of a number in the table per season: its cases (when, where, reason, card); a single one with the rule
  const casesTip = (list) => list.map((r) => [
    `${r.what} ${longDate(r.date)} · ${r.event.replace(/^\d{4}-\d{2}-\d{2}\s+([MWA]\s+)?/, "")} · ${r.round}`,
    reasonPlain(r) ? `Reason: ${reasonPlain(r)}` : "Reason: not given",
    ...cardLines(r), ...(list.length === 1 && tip(r) !== reasonPlain(r) && tip(r) ? ["", tip(r)] : [])].join("\n")).join("\n\n");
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
          `<td class="what">${escapeHtml(r.what)} ${cell(r)}${pointMark(r.codex, state.jumper.jumper.fis_code)}</td><td>${escapeHtml(r.event)}</td><td>${escapeHtml(r.round)}</td>` +
          `${links(r)}<td class="card-text">${cardText(r)}</td><td class="violation">${reasonText(r)}</td></tr>`).join("")}</tbody></table>`
      : '<p class="placeholder">No disqualification or sanction.</p>');
  const page = document.createElement("div");
  page.className = "info-page jumper-info jumper-overview";
  page.innerHTML = `<div class="round-title">Overview · ${escapeHtml(name)}</div>` + personalBlocks(periods) +
    '<div class="info-block jov-ranking"><div class="info-title">Ranking</div><div class="jinfo-body"><div class="jinfo-state"></div>' +
    '<div class="jov-charts"><div class="jov-chart last10"></div><div class="jov-chart lists"></div><div class="jov-chart ranks"></div>' +
    '<div class="jov-chart points"></div><div class="jov-zoom" title="Drag or widen: the time of the three charts"></div></div></div></div>' +
    `<div class="info-block"><div class="info-title">Disquali-<br>fications<br><small>${rows.length}</small></div><div class="jinfo-body">${dsqSummary(rows, jumps, cardColour, casesTip)}${disq}</div></div>`;
  w.append(page);
  syncInfoColumns(page);
  sizeCardTimeline(page);
  page.querySelectorAll("a[data-jumper]").forEach((link) => link.addEventListener("click", async (event) => {
    event.preventDefault();
    await selectJumper(Number(link.dataset.jumper));
  }));
  drawLastResults(page.querySelector(".last10"));
  drawPeriodLists(page.querySelector(".ranks"), page.querySelector(".lists"), page.querySelector(".points"),
                  page.querySelector(".jov-zoom"));
  loadFormHistory().then((data) => fillPersonalRanks(page, data));
  fillBestJump(page);
}

// Info › Personal: the person, the spellings and nations of the result lists, ski brands, personal best,
// the jumps and competitions in the database per cup (columns as the Overview of a competition).
// Personal: person, names, career, teammates; 2nd row without a title: jumps in the database, results, records, hills
function personalBlocks(periods) {
  const career = careerColumns();
  const j = state.jumper.jumper;
  const p = state.jumper.personal || { names: [], nations: [], cups: [] };
  const day = (iso) => (iso ? longDate(iso) : "");
  const span = (a, b) => (a === b ? day(a) : `${day(a)} – ${day(b)}`);
  const born = j.dob ? `${day(j.dob)} (${Math.floor((Date.now() - Date.parse(j.dob)) / 31557600000)})` : (j.birth_year || "");
  const c0 = [[["Name", "lab"], [escapeHtml(`${j.surname || ""} ${j.firstname || ""}`)]],
    [["NSA", "lab"], [`${rankingFlag(j.nsa)}${escapeHtml(j.nsa || "")}`]], [["FIS code", "lab"], [String(j.fis_code)]],
    [["Born", "lab"], [born]], [["Club", "lab"], [escapeHtml(j.club || "")]],
  ];
  // column 3: the bests; SJELO and SJP52 filled when the weekly lists are loaded (fillPersonalRanks, fillBestJump); the longest jumps: Records
  const sj = (what, name) => [[[name, "lab"], [`<span class="jp-rank" data-what="${what}" data-kind="now">…</span>`]],
    [["best rank", "lab jp-lab"], [`<span class="jp-rank" data-what="${what}" data-kind="best"></span>`]],
    [["max points", "lab jp-lab"], [`<span class="jp-rank" data-what="${what}" data-kind="max"></span>`]]];
  const cb = [[["Bests", "lab", 2]],
    ...sj("elo", "SJELO"), [["best jump", "lab jp-lab"], ['<span class="jp-jump"></span>']], ...sj("golf", "SJP52")];
  const c1 = [[["Names in the result lists", "lab", 3]],
    ...p.names.map((n) => [[escapeHtml(n.name)], [span(n.from, n.to)], [String(n.jumps), "num"]])];
  if (p.nations.length > 1) {
    c1.push([["Nations (from the first jump)", "lab", 3]],
      ...p.nations.map((n) => [[`${rankingFlag(n.nsa)}${escapeHtml(n.nsa)}`], [span(n.from, n.to)], [String(n.jumps), "num"]]));
  }
  c1.push([["Ski brands", "lab", 3]], ...(periods.length ? [...periods].reverse().map((b) => [[escapeHtml(b.brand)], [span(b.from, b.to)], [String(b.n), "num"]])
    : [[["none in the result lists"], [""], [""]]]));
  const total = p.cups.reduce((t, c) => { ["T", "P", "Q", "W", "jumps", "comps"].forEach((k) => { t[k] = (t[k] || 0) + (c[k] || 0); }); return t; }, {});
  const years = (c) => [...new Set([c.from.slice(0, 4), c.to.slice(0, 4)])].join("–");
  const statRow = (c, label) => [[label, "lab"], ...["comps", "T", "P", "Q", "W", "jumps"].map((k) => [String(c[k] || 0), "num"]),
    [c.from ? years(c) : ""]];
  const about = (text, title) => `<span title="${title}">${text}</span>`;
  const c2 = [[["Jumps in the database", "lab", 8]],
    [["Cup", "lab"], [about("Events", "Events with a competition jump: a weekend at one hill, often with several competitions"), "lab num"],
     ["Train.", "lab num"], ["Trial", "lab num"], ["Quali", "lab num"],
     [about("Comp.", "Jumps in competition rounds (up to two per competition)"), "lab num"], ["Jumps", "lab num"], ["Years", "lab"]],
    ...p.cups.map((c) => statRow(c, escapeHtml(c.cup))), statRow(total, "Total")];
  return infoBlock("Personal", [c0, c1, cb, career.milestones, career.mates], { names: ["jp0", "jp1", "jpb", "jp2", "jp3"] }) +
    // the 2nd row of the group Personal: a grey line from column 2 (between groups black)
    infoBlock("", [career.records, c2, career.results, career.hills], { names: ["jc0", "jc1", "jc2", "jc3"] })
      .replace('<div class="info-block">', '<div class="info-block info-cont">');
}

// ---------- Info: his results, records, the state, the form charts ----------

// his individual final results (no team events): {day, cup, final, of, event, hs, codex}
function jumperFinals(person = state.jumper) {
  const out = [];
  for (const event of person.events) {
    (event.result_rounds || []).forEach((roundId, i) => {
      const final = (event.results || [])[i];
      const round = event.rounds.find((r) => r.round_id === roundId);
      if (!round || !Number.isInteger(final)) return;
      if (event.gender === "A" || ["LAD", "NAT", "MIX"].includes(round.jump.nsa)) return;
      out.push({ day: round.date || event.date, cup: event.category, final, event, hs: event.hill && event.hill.hs, codex: round.codex });
    });
  }
  return out.sort((a, b) => a.day.localeCompare(b.day));
}
const eventPlace = (event) => String(event.name || "").replace(/^\d{4}-\d{2}-\d{2}\s+[MWA]\s+\S+\s+/, "");
const ageAt = (day) => {
  const dob = state.jumper.jumper.dob;
  if (!dob) return "";
  const years = (Date.parse(day) - Date.parse(dob)) / 31557600000;
  return `${Math.floor(years)}`;
};
const hillClass = (hs) => (!hs ? "" : hs >= 185 ? "FH" : hs >= 110 ? "LH" : "NH");

// Personal: career milestones, best per cup, records, hills, teammates (columns for personalBlocks)
function careerColumns() {
  const finals = jumperFinals();
  const day = (iso) => (iso ? longDate(iso) : "");
  const where = (r) => [[day(r.day)], [escapeHtml(eventPlace(r.event))], [r.day ? `(${ageAt(r.day)})` : "", "num"]];
  const jumps = state.jumper.events.flatMap((event) => event.rounds.map((round) => ({ event, round, j: round.jump, day: round.date || event.date })))
    .sort((a, b) => a.day.localeCompare(b.day));
  const wc = finals.filter((r) => r.cup === "WC");
  const firstOf = (list, test) => list.find(test);
  const milestones = [["First jump in the database", jumps[0] && { day: jumps[0].day, event: jumps[0].event }],
    ["First World Cup start", firstOf(wc, () => true)], ["First World Cup points", firstOf(wc, (r) => r.final <= 30)],
    ["First World Cup podium", firstOf(wc, (r) => r.final <= 3)], ["First World Cup win", firstOf(wc, (r) => r.final === 1)]];
  const c0 = [[["Career (age)", "lab", 4]], ...milestones.map(([label, r]) => [[label], ...(r ? where(r) : [["–"], [""], [""]])])];
  // best per cup
  const cups = {};
  for (const r of finals) {
    const c = cups[r.cup] || (cups[r.cup] = { starts: 0, wins: 0, podiums: 0, best: r });
    c.starts += 1; c.wins += r.final === 1; c.podiums += r.final <= 3;
    if (r.final < c.best.final) c.best = r;
  }
  const order = ["WC", "GP", "OWG", "WSC", "SFWC", "COC", "ICOC", "FC", "AC", "OPA", "WJC"];
  const cupKeys = Object.keys(cups).sort((a, b) => ((order.indexOf(a) + 1) || 99) - ((order.indexOf(b) + 1) || 99));
  const c1 = [[["Results", "lab", 7]], [["Cup", "lab"], ["Starts", "lab mid"], ["Wins", "lab mid"], ["Podiums", "lab mid"], ["Best", "lab num"], ["", "lab"], ["", "lab"]],
    ...cupKeys.map((k) => { const c = cups[k]; return [[k, "lab"], [String(c.starts), "mid"], [String(c.wins), "mid"], [String(c.podiums), "mid"],
      [`${c.best.final}.`, "num"], [day(c.best.day)], [escapeHtml(eventPlace(c.best.event))]]; })];
  // records: personal best per hill size (competition rounds), the longest training jump, top speed, best judges points
  const made = jumps.filter((x) => x.j && x.j.distance != null && !["DSQ", "NPS", "DNS"].includes(x.j.status));
  const longest = (list) => list.reduce((b, x) => (!b || x.j.distance > b.j.distance || (x.j.distance === b.j.distance && !x.j.fall && b.j.fall) ? x : b), null);
  const rec = (x, value) => (x ? [[value], [day(x.day)], [escapeHtml(eventPlace(x.event))]] : [["–"], [""], [""]]);
  const c2 = [[["Records", "lab", 4]]];
  for (const size of ["NH", "LH", "FH"]) {
    const x = longest(made.filter((y) => y.round.round_type === "W" && hillClass(y.event.hill && y.event.hill.hs) === size));
    if (x) c2.push([[`Personal best ${size}`, "lab"], ...rec(x, `<b>${x.j.distance} m</b>${x.j.fall ? " (fall)" : ""}`)]);
  }
  const training = longest(made.filter((y) => y.round.round_type === "T"));
  if (training) c2.push([["Longest training jump", "lab"], ...rec(training, `${training.j.distance} m${training.j.fall ? " (fall)" : ""}`)]);
  const fastest = jumps.filter((x) => x.j && x.j.speed).reduce((b, x) => (!b || x.j.speed > b.j.speed ? x : b), null);
  if (fastest) c2.push([["Top speed", "lab"], ...rec(fastest, `${fastest.j.speed} km/h`)]);
  // the strongest head- and tailwind of all his jumps (wind points in brackets)
  const windy = jumps.filter((x) => x.j && x.j.wind != null && !["DNS"].includes(x.j.status));
  const windText = (x) => `${x.j.wind > 0 ? "+" : "−"}${Math.abs(x.j.wind).toFixed(2)} m/s` +
    (x.j.wpts != null ? ` <span class="muted">(${x.j.wpts > 0 ? "+" : x.j.wpts < 0 ? "−" : ""}${Math.abs(x.j.wpts).toFixed(1)} pts)</span>` : "");
  const head = windy.reduce((b, x) => (x.j.wind > 0 && (!b || x.j.wind > b.j.wind) ? x : b), null);
  const tail = windy.reduce((b, x) => (x.j.wind < 0 && (!b || x.j.wind < b.j.wind) ? x : b), null);
  if (head) c2.push([["Max. headwind", "lab"], ...rec(head, windText(head))]);
  if (tail) c2.push([["Max. tailwind", "lab"], ...rec(tail, windText(tail))]);
  const style = jumps.filter((x) => x.j && x.j.jpts != null && x.round.round_type === "W").reduce((b, x) => (!b || x.j.jpts > b.j.jpts ? x : b), null);
  if (style) c2.push([["Best judges points", "lab"], ...rec(style, `${style.j.jpts}`)]);
  // hills: mean final rank, at least 3 results
  const hills = {};
  for (const r of finals) {
    const key = eventPlace(r.event);
    (hills[key] || (hills[key] = [])).push(r.final);
  }
  const mean = Object.entries(hills).filter(([, v]) => v.length >= 3).map(([k, v]) => [k, v.reduce((a, b) => a + b, 0) / v.length, v.length])
    .sort((a, b) => a[1] - b[1]);
  const c3 = [[["Hills (mean rank, ≥ 3 results)", "lab", 3]], ...mean.slice(0, 3).map(([k, m, n]) => [[escapeHtml(k)], [m.toFixed(1), "num"], [`${n}×`, "num"]])];
  if (mean.length > 3) c3.push([["worst", "lab", 3]], ...mean.slice(-Math.min(3, mean.length - 3)).reverse().map(([k, m, n]) => [[escapeHtml(k)], [m.toFixed(1), "num"], [`${n}×`, "num"]]));
  const mates = (state.jumper.info && state.jumper.info.teammates) || [];
  const c4 = [[["Teammates (year ± 1, active)", "lab", 3]], ...(mates.length ? mates.map((m) => [[`<a href="#jumper=${m.fis_code}" data-jumper="${m.fis_code}">` +
    `${escapeHtml(`${m.surname} ${m.firstname}`)}</a>`], [String(m.birth_year || ""), "num"], [""]]) : [[["none"], [""], [""]]])];
  return { milestones: c0, results: c1, records: c2, hills: c3, mates: c4 };
}

// the cards open today: «Yellow window to …», «Red window to …»
function openWindowsText(cards) {
  const today = new Date().toISOString().slice(0, 10);
  const reds = cards.filter((c) => c.card === "Red" && c.valid_until >= today);
  const yellows = cards.filter((c) => c.card === "Yellow" && c.valid_until >= today && !(supersededDay(c) && supersededDay(c) <= today));
  const parts = [];
  for (const c of yellows) parts.push(`<i class="card yellow-card"></i>Yellow window to ${longDate(c.valid_until)} (${longDate(c.race_date)} ${escapeHtml(c.place || "")})`);
  for (const c of reds) parts.push(`<i class="card ${cardClass(c)}"></i>Red window to ${longDate(c.valid_until)} (${longDate(c.race_date)} ${escapeHtml(c.place || "")})${c.provisional ? ` · ${CARD_PROVISIONAL}` : ""}`);
  if (yellows.length) parts.push("<b>the next yellow card is a red card</b>");
  if (reds.length && !yellows.length) parts.push("a red card now: the second one (4 competitions)");
  return parts.length ? parts.join(" · ") : "no open card";
}

// DSQ, NPS and cards per season (May–April; every season with a jump, the newest first), counted from the rows of
// the table below; green: a season without DSQ and NPS. Cards exist from 2025/26 («–» before).
const FIRST_CARD_SEASON = 2026;
function dsqSeasons(rows, jumps, cardColour) {
  const seasonOf = (day) => Number(String(day).slice(0, 4)) + (Number(String(day).slice(5, 7)) >= 5 ? 1 : 0);
  const seasons = new Map();
  const at = (day) => {
    const s = seasonOf(day);
    if (!seasons.has(s)) seasons.set(s, { DSQ: [], NPS: [], YC: [], RC: [] });
    return seasons.get(s);
  };
  jumps.filter((x) => x.date).forEach((x) => at(x.date));
  for (const r of rows.filter((x) => x.date)) {
    const season = at(r.date);
    if (r.what === "DSQ" || r.what === "NPS") season[r.what].push(r);
    const colour = cardColour(r);
    if (colour) season[colour === "red-card" ? "RC" : "YC"].push(r);
  }
  return [...seasons].sort((a, b) => b[0] - a[0]).map(([season, n]) => ({ season, ...n }));
}
function dsqSeasonTable(seasons, casesTip) {
  if (!seasons.length) return "";
  const number = (cases, cls = "") => (cases.length ? `<td class="some${cls}" title="${escapeHtml(casesTip(cases))}">${cases.length}</td>` : '<td class="none">0</td>');
  const card = (s, cases, cls) => (s.season < FIRST_CARD_SEASON && !cases.length ? '<td class="none">–</td>' : number(cases, cls));
  const table = (part) => `<table class="ranking-table dsq-seasons"><thead><tr><th>Season</th><th>DSQ</th><th>NPS</th><th>YC</th><th>RC</th></tr></thead><tbody>${
    part.map((s) => `<tr class="${s.DSQ.length + s.NPS.length ? "" : "clean"}"><td>${s.season - 1}/${String(s.season).slice(2)}</td>` +
      `${number(s.DSQ)}${number(s.NPS)}${card(s, s.YC, " yc")}${card(s, s.RC, " rc")}</tr>`).join("")}</tbody></table>`;
  // blocks of 5 seasons side by side
  const blocks = [];
  for (let i = 0; i < seasons.length; i += 5) blocks.push(table(seasons.slice(i, i + 5)));
  return `<div class="dsq-blocks">${blocks.join("")}</div>`;
}

// The open cards, DSQ and cards per season, the reasons
function dsqSummary(rows, jumps, cardColour, casesTip) {
  // the section of the equipment rules (SCE 1 skis, 2 bindings, 3 boots, 4 suit, 10–12 helmet, goggles, gloves), else words
  const SCE = { 1: "skis", 2: "binding", 3: "boots", 4: "suit", 10: "helmet, goggles, gloves", 11: "helmet, goggles, gloves",
    12: "helmet, goggles, gloves" };
  const reasonOf = (text) => {
    const section = /S\.?C\.?E\.?\s*(?:C\s*)?(\d+)/i.exec(String(text || ""));
    if (section && SCE[Number(section[1])]) return SCE[Number(section[1])];
    const t = String(text || "").toLowerCase();
    return /suit|anzug|leg length|crotch|waist|permeab/.test(t) ? "suit" : /binding|wedge/.test(t) ? "binding" : /ski/.test(t) ? "skis"
      : /boot|shoe/.test(t) ? "boots" : /helmet|goggle|glove/.test(t) ? "helmet, goggles, gloves" : /late|start|gate|signal/.test(t) ? "start"
      : /bib/.test(t) ? "bib" : t ? "other" : "not given";
  };
  const reasons = {};
  for (const r of rows.filter((x) => ["DSQ", "NPS"].includes(x.what))) {
    const key = reasonOf((r.card && r.card.violation) || (r.eqcr && r.eqcr.violation) || r.reason);
    reasons[key] = (reasons[key] || 0) + 1;
  }
  const reasonText = Object.entries(reasons).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join(" · ");
  return `<div class="jinfo-sum"><div><b>Open now</b> ${openWindowsText(state.jumper.cards || [])}</div>` +
    (reasonText ? `<div><b>Reasons</b> ${reasonText}</div>` : "") + `</div>${dsqSeasonTable(dsqSeasons(rows, jumps, cardColour), casesTip)}`;
}

// ---------- Overview › Ranking: the last 10 results, SJELO/SJP52 and the ranking lists of the last 6 months ----------
const JOV_HEIGHT = 330;   // room for the vertical place names below
const cupColor = (cup) => CUP_COLORS[cup] || CUP_COLORS[{ OWG: "WC", WSC: "WC", SFWC: "WC", WJC: "FC", ICOC: "ICOC" }[cup]] || "#999";
// «Lahti HS100» -> «Lahti» (the place as in the heads of Lists)
const resultPlace = (event) => eventPlace(event).replace(/\s+(HS\s?\d+|[NLF]H|K\d+)$/i, "");
const jovChart = (box) => {   // double-click: big (Escape or double-click again: back)
  if (!box.style.height) box.style.height = `${JOV_HEIGHT}px`;
  const chart = echarts.init(box);
  new ResizeObserver(() => chart.resize()).observe(box);
  box.addEventListener("dblclick", () => toggleMaximized(box));
  return chart;
};
const jovTitle = (text) => ({ text, left: 0, top: 0, textStyle: { fontSize: 13, fontWeight: 600 } });

// The last 10 final results (individual competitions, all cups): rank over the competitions, the points in cup colours
// thin: a low chart (Event › Team): only the places, upright, no name at the axis
function drawLastResults(box, finals = jumperFinals().slice(-10), thin = false) {
  if (!finals.length) { box.innerHTML = '<p class="placeholder">No results.</p>'; return; }
  const chart = jovChart(box);
  const worst = Math.max(...finals.map((r) => r.final));
  const cups = [...new Set(finals.map((r) => r.cup))];
  chart.setOption({
    animation: false,
    title: jovTitle("Last 10 results"),
    grid: thin ? { left: 24, right: 8, top: 34, bottom: 44 } : { left: 50, right: 12, top: 50, bottom: 92 },
    legend: { ...(thin ? { top: 0, right: touchUi() ? 34 : 0 } : { top: 20, left: 0 }), itemWidth: 10, itemHeight: 10, data: cups.map((c) => ({ name: c, icon: "circle", itemStyle: { color: cupColor(c) } })),
      selectedMode: false },
    tooltip: { trigger: "item", formatter: (p) => {
      if (p.seriesType !== "scatter") return "";
      const r = finals[p.dataIndex];
      return `${longDate(r.day)} ${r.cup} ${escapeHtml(eventPlace(r.event))}<br>Rank <b>${r.final}</b>${r.final <= 30 && ["WC", "GP", "COC", "FC", "AC"].includes(r.cup) ? ` (${CUP_POINTS[r.final - 1]} cup points)` : ""}`;
    } },
    xAxis: { type: "category", data: finals.map((r) => `{p|${headPlace(resultPlace(r.event))}}${thin ? "" : ` {d|${shortDate(r.day)}}`}`),
      axisTick: { alignWithLabel: true }, axisLabel: { interval: 0, rotate: 90, rich: { p: { fontSize: thin ? 9 : 11, fontWeight: 600 },
        d: { fontSize: thin ? 9 : 10, color: "#777" } } } },
    yAxis: { type: "value", inverse: true, min: 1, max: worst <= 10 ? 10 : worst <= 30 ? 30 : Math.ceil(worst / 10) * 10,
      name: thin ? "" : "Rank", nameLocation: "middle", nameGap: 34, splitNumber: thin ? 2 : 5, axisLabel: { fontSize: thin ? 10 : 12 }, splitLine: { lineStyle: { color: "#eee" } } },
    series: [
      // a fine line in the cup colour only between results of the same cup: solid from one to the next,
      // dashed over results of other cups in between (COC – WC – COC)
      ...cups.flatMap((c) => {
        const at = finals.map((r, i) => (r.cup === c ? i : -1)).filter((i) => i >= 0);
        const solid = { name: c, type: "line", data: finals.map((r) => (r.cup === c ? r.final : null)), connectNulls: false,
          showSymbol: false, silent: true, z: 1, lineStyle: { color: cupColor(c), width: 1.2 }, itemStyle: { color: cupColor(c) } };
        const gaps = at.slice(1).map((j, k) => [at[k], j]).filter(([i, j]) => j - i > 1).map(([i, j]) => ({
          name: c, type: "line", data: finals.map((r, x) => (x === i || x === j ? r.final : null)), connectNulls: true,
          showSymbol: false, silent: true, z: 1, lineStyle: { color: cupColor(c), width: 1.2, type: "dashed" }, itemStyle: { color: cupColor(c) } }));
        return [solid, ...gaps];
      }),
      // the results: points in the cup colour, the rank above (white halo, moved apart when they touch)
      { name: "Rank", type: "scatter", z: 3, data: finals.map((r) => ({ value: r.final, itemStyle: { color: cupColor(r.cup) } })),
        symbolSize: 9, label: { show: true, position: "top", distance: 4, fontSize: 10, color: "#333",
          textBorderColor: "#fff", textBorderWidth: 3 }, labelLayout: { moveOverlap: "shiftY" } }],
  });
  return chart;
}

// Weekly over the last 6 months at first (periodSpan; as Info › Ranking): the SJELO and SJP52 ranks, WRL/CRL/cup
// standings, the SJELO and SJP52 points. The value at the end of each period is a bigger filled point.
async function drawPeriodLists(rankBox, listBox, pointBox, zoomBox) {
  rankBox.innerHTML = '<p class="placeholder">Loading SJELO and SJP52 …</p>';
  const data = await loadFormHistory();
  if (!rankBox.isConnected) return;
  rankBox.innerHTML = "";
  const state_ = rankBox.closest(".jinfo-body") && rankBox.closest(".jinfo-body").querySelector(".jinfo-state");
  if (state_ && data) state_.innerHTML = formStateHtml(data);
  if (!data || !data.dates || !data.dates.length) {
    rankBox.innerHTML = '<p class="placeholder">No lists.</p>';
    if (zoomBox) zoomBox.remove();
    return;
  }
  const span = periodSpan(data);
  const ELO = SJELO_COLOR, WP = SJP_COLOR;
  const endLabel = (color) => ({ show: true, fontSize: 12, fontWeight: 600, color,
    formatter: (p) => (p.value[1] == null ? "" : `${p.value[1]}`) });
  const weekly = (name, values, color, extra = {}) => ({ name, type: "line", color, symbolSize: 2, connectNulls: false,
    lineStyle: { width: 1.5 }, data: data.dates.map((d, i) => [jovMs(d), values[i] ?? null]),
    endLabel: endLabel(color), labelLayout: { moveOverlap: "shiftY" }, ...extra, weekly: true });
  const charts = [];
  charts.push(jovTimeChart(rankBox, "SJELO and SJP52 rank (weekly)", span,
    [weekly("SJELO", data.elo || [], ELO), weekly("SJP52", data.golf || [], WP)]));
  // WRL, CRL after each period, the cup standings after each event (a gap between seasons)
  const listed = (name, pairs, color, extra = {}) => ({ name, type: "line", color, symbolSize: 3, step: "end",
    lineStyle: { width: 1.5, ...(extra.lineStyle || {}) }, endLabel: endLabel(color), labelLayout: { moveOverlap: "shiftY" },
    data: pairs });
  // a standing counts to the end of its season (or the start of the next one), then no value
  const seasonGaps = (list) => list.flatMap((x, i) => {
    const point = [jovMs(x[0]), x[1]], next = list[i + 1];
    if (next && next[2] === x[2]) return [point];
    const end = Math.min(standingEnd(x[2]), next ? jovMs(next[0]) - 1 : Infinity);
    return [point, [Math.max(end, point[0] + 1), null]];
  });
  charts.push(jovTimeChart(listBox, "WRL, CRL and cup standings", span, [
    listed("WRL", (data.wrl || []).map(([d, r]) => [jovMs(d), r]), "#222"),
    listed("CRL", (data.crl || []).map(([d, r]) => [jovMs(d), r]), "#8b5a2b", { lineStyle: { type: "dashed" } }),
    ...Object.entries(data.cups || {}).map(([cup, list]) => listed(cup, seasonGaps(list), cupColor(cup)))]
    .filter((x) => x.data.some(([, v]) => v != null))));
  // the points: SJELO on the left axis, SJP52 on the right one (its numbers further out: the last values stand between)
  charts.push(jovTimeChart(pointBox, "SJELO and SJP52 points (weekly)", span,
    [weekly("SJELO", data.elo_points || [], ELO), weekly("SJP52", data.golf_points || [], WP, { yAxisIndex: 1 })],
    { points: true, yAxis: [
      { type: "value", scale: true, name: "SJELO", nameTextStyle: { color: ELO }, axisLabel: { color: ELO }, splitLine: { lineStyle: { color: "#eee" } } },
      { type: "value", scale: true, name: "SJP52", nameTextStyle: { color: WP, align: "left", padding: [0, 0, 0, 34] }, axisTick: { show: false },
        axisLabel: { color: WP, margin: 44 }, splitLine: { show: false } }] }));
  jovZoomBand(zoomBox, span, charts.filter(Boolean), data.dates.map((d, i) => [jovMs(d), (data.elo_points || [])[i] ?? null]));
}

const jovMs = (iso) => Date.parse(`${iso}T00:00:00Z`);
const jovIso = (ms) => new Date(ms).toISOString().slice(0, 10);
// The day after the season of a cup standing: summer «2026» 1 November, winter or whole year «2026/2027» 1 May
// (as _season_key in sie/standings.py)
const standingEnd = (season) => (season.length > 4 ? jovMs(`${season.slice(5, 9)}-05-01`) : jovMs(`${season}-11-01`));
// The whole history (first … end, for the band) and the window shown at first: the last 6 months up to the
// newest list
const JOV_MONTHS = 6;
function periodSpan(data) {
  const ends = data.period_ends || [];
  const last = data.dates[data.dates.length - 1];
  const back = new Date(jovMs(last));
  back.setUTCMonth(back.getUTCMonth() - JOV_MONTHS);
  const first = jovMs(data.dates[0]);
  return { first, start: Math.max(first, back.getTime()), end: jovMs(last), last, periods: ends };
}

// The value of a line at the end of a period: weekly lists the first week from the end on (as Lists), a standing
// (step line) the last value up to the end
function periodValue(line, end) {
  if (line.weekly) return line.data.find(([t, v]) => v != null && t >= end && t <= end + 10 * 86400000) || null;
  // a cup standing after its season (seasonGaps) has no value
  const before = line.data.filter(([t]) => t <= end);
  const value = before.length ? before[before.length - 1][1] : null;
  return value == null ? null : [end, value];
}

// A line cut to the window: weekly values inside it; a standing (step line) also from the window start on with the
// value it had then
function jovClip(line, from, to) {
  const inside = line.data.filter(([t]) => t >= from && t <= to);
  if (line.weekly) return inside;
  const before = line.data.filter(([t]) => t < from);
  const held = before.length ? before[before.length - 1][1] : null;
  return held == null ? inside : [[from, held], ...inside];
}

// The ends of the World Cup periods in a window as lines with their label below the axis (position: «start» on a
// points axis, «end» on the rank axis, 1 on top); many periods (more than most, about a season and a half): only the
// season ends (VII), labelled with the season; «now» or the last day at the right end.
function periodMarks(span, from, to, position, most = 9) {
  const label = (text) => ({ show: true, position, distance: 6, formatter: text, fontSize: 10, color: "#666", lineHeight: 12 });
  const all = span.periods.filter(([d]) => jovMs(d) >= from && jovMs(d) <= to);
  const crowded = all.length > most;
  const inside = crowded ? all.filter(([, l]) => String(l).endsWith(" VII")) : all;
  // the winter periods lie close together in time: the season only under the first period and under I
  const marks = inside.map(([d, l], k) => {
    const [season, roman] = String(l).split(" ");
    const short = season ? `${season.slice(2, 4)}/${season.slice(5, 7)}` : "";
    // many seasons: about 5 labels, counted from the newest
    const step = Math.ceil(inside.length / 5);
    // a period end close to the right end: its line, no label (it would lie on «now»)
    const nearEnd = to - jovMs(d) < (to - from) * 0.05;
    const text = nearEnd ? "" : crowded ? ((inside.length - 1 - k) % step === 0 ? `{p|${short}}` : "")
      : `{p|${roman || ""}}${season && (k === 0 || roman === "I") ? `\n${short}` : ""}`;
    return { xAxis: jovMs(d), lineStyle: { color: roman === "VII" ? "#888" : "#d8d8d8", width: roman === "VII" ? 1.5 : 1, type: "solid" },
             label: label(text) };
  });
  const atEnd = to >= span.end - 86400000;
  marks.push({ xAxis: to, lineStyle: { color: "transparent" },
               label: label(atEnd ? `{p|now}\n${shortDate(span.last)}` : shortDate(jovIso(to))) });
  return { inside, crowded, markLine: { silent: true, symbol: "none", data: marks,
    label: { rich: { p: { fontSize: 11, fontWeight: 600, color: "#333", lineHeight: 14 } } } } };
}

// A chart over a window of the history (moved by the band below, jovZoomBand): rank axis (1 on top; log beyond 60),
// or the given axes (points); a line at each period end, labelled below the axis (many periods: only the season at
// VII), «now» at the right end; the values at the period ends as bigger filled points (same name: legend and tooltip
// as the line); double-click: big. Returns { draw(from, to) } or null.
function jovTimeChart(box, title, span, lines, options = {}) {
  if (!lines.length) { box.innerHTML = '<p class="placeholder">No ranking lists.</p>'; return null; }
  box.style.height = `${JOV_HEIGHT}px`;
  const chart = echarts.init(box);
  let selected = {};   // legend choices survive moving the window
  chart.on("legendselectchanged", (e) => { selected = e.selected; });
  const draw = (from, to) => {
    const { inside, crowded, markLine } = periodMarks(span, from, to, options.yAxis ? "start" : "end");
    // lines without a value in the window (a cup of earlier seasons) are left out, also of the legend
    const all = lines.map((x) => ({ ...x, data: jovClip(x, from, to) }));
    const filled = all.filter((x) => x.data.some(([, v]) => v != null));
    const clipped = filled.length ? filled : all.slice(0, 1);
    const series = clipped.map((x, k) => ({ ...x, weekly: undefined, ...(k ? {} : { markLine }) }));
    const ends = inside.map(([d]) => jovMs(d));
    for (const x of lines) {
      const dots = ends.map((e) => periodValue(x, e)).filter(Boolean);
      if (dots.length) series.push({ name: x.name, type: "scatter", color: x.color, yAxisIndex: x.yAxisIndex || 0, z: 4,
        symbolSize: crowded ? 6 : 8, itemStyle: { borderColor: "#fff", borderWidth: 1.5 }, data: dots, tooltip: { show: false },
        emphasis: { disabled: true } });
    }
    // ranks up to 60 on a linear axis, beyond (weaker jumpers, WRL) a log axis
    const worst = Math.max(1, ...clipped.flatMap((x) => x.data.filter(([, v]) => v != null).map(([, v]) => v)));
    const rankAxis = { ...(worst > 60 ? { type: "log", logBase: 10 } : { type: "value", minInterval: 1 }), inverse: true, min: 1,
      name: "Rank", nameLocation: "middle", nameGap: 36, splitLine: { lineStyle: { color: "#eee" } } };
    chart.setOption({
      animation: false, title: jovTitle(title),
      legend: { top: 20, left: 0, type: "scroll", data: clipped.map((x) => x.name), selected },
      grid: { left: 52, right: options.points ? 82 : 40, top: options.points ? 72 : 50, bottom: 92 },
      tooltip: { trigger: "axis", formatter: (items) => {
        const seen = new Set();
        const shown = items.filter((p) => p.seriesType === "line" && p.value && p.value[1] != null && !seen.has(p.seriesName) && seen.add(p.seriesName));
        return shown.length ? `${longDate(jovIso(items[0].axisValue))}<br>` +
          shown.map((p) => `${p.marker}${p.seriesName} <b>${p.value[1]}</b>`).join("<br>") : "";
      } },
      xAxis: { type: "time", min: from, max: to, axisLabel: { show: false }, axisTick: { show: false }, splitLine: { show: false } },
      yAxis: options.yAxis || rankAxis,
      series,
    }, true);
  };
  draw(span.start, span.end);
  new ResizeObserver(() => chart.resize()).observe(box);
  box.addEventListener("dblclick", () => toggleMaximized(box));
  return { draw };
}

// One band below the time charts: drag or widen it, all of them show the same time (at first span.start to span.to,
// default the end)
function jovZoomBand(box, span, charts, shadow) {
  if (!box) return;
  if (!charts.length || span.first >= span.end) { box.remove(); return; }
  const chart = echarts.init(box);
  const day = (ms) => { const d = jovIso(ms); return `${d.slice(8, 10)}.${d.slice(5, 7)}.${d.slice(2, 4)}`; };
  chart.setOption({
    animation: false, grid: { left: 60, right: 60, top: 0, height: 1 },
    xAxis: { type: "time", min: span.first, max: span.end, show: false }, yAxis: { type: "value", scale: true, show: false },
    series: [{ type: "line", data: shadow, showSymbol: false, silent: true, lineStyle: { opacity: 0 } }],
    dataZoom: [{ type: "slider", xAxisIndex: 0, filterMode: "none", startValue: span.start, endValue: span.to ?? span.end,
                 left: 60, right: 60, top: 4, height: 24, brushSelect: false, labelFormatter: (v) => day(v) }],
  });
  new ResizeObserver(() => chart.resize()).observe(box);
  let pending = false;
  chart.on("datazoom", () => {
    if (pending) return;
    pending = true;
    requestAnimationFrame(() => {
      pending = false;
      const z = chart.getOption().dataZoom[0];
      const width = span.end - span.first;
      const from = span.first + width * z.start / 100, to = span.first + width * z.end / 100;
      for (const c of charts) c.draw(from, to);
    });
  });
}

// the weekly SJELO/SJP52 history of the jumper (shared by Overview and Info › Ranking); one request for all asking
async function loadFormHistory() {
  const j = state.jumper.jumper;
  const key = `${j.gender || "M"}.${j.fis_code}`;
  if (!FORM_HISTORY[key]) {
    FORM_HISTORY[key] = fetch(`/api/ranking?list=form&fis=${j.fis_code}&gender=${j.gender || "M"}`)
      .then((response) => response.json()).catch(() => { delete FORM_HISTORY[key]; return null; });
  }
  return FORM_HISTORY[key];
}

// Overview › Personal: SJELO and SJP52 now (rank, points) and best (the best rank with its date and points;
// the most points with their date) over the weekly lists since 2015
function fillPersonalRanks(page, data) {
  page.querySelectorAll(".jp-rank").forEach((span) => {
    const ranks = (data && data[span.dataset.what]) || [];
    const points = (data && data[`${span.dataset.what}_points`]) || [];
    const dates = (data && data.dates) || [];
    let now = -1, best = -1, most = -1;
    ranks.forEach((r, i) => {
      if (r == null) return;
      now = i;
      if (best < 0 || r < ranks[best]) best = i;
    });
    points.forEach((p, i) => { if (p != null && ranks[i] != null && (most < 0 || p > points[most])) most = i; });
    const name = span.dataset.what === "elo" ? "SJELO" : "SJP52";
    const kind = span.dataset.kind;
    if (now < 0) { span.textContent = kind === "now" ? "not ranked" : ""; return; }
    const pts = (i) => (points[i] == null ? "" : `${Math.round(points[i])} pts`);
    const day = (i) => ` <small class="jp-date">${longDate(dates[i])}</small>`;
    if (kind === "best") {   // the best rank, the first list with it
      span.innerHTML = `<b>${ranks[best]}.</b>${day(best)}`;
      span.title = `${name}: the best rank in the weekly lists since 2015 (the first list with it; ${pts(best)} then)`;
    } else if (kind === "max") {   // the most points, not always on the day of the best rank
      span.innerHTML = most < 0 ? "" : `<b>${pts(most)}</b>${day(most)}`;
      span.title = most < 0 ? "" : `${name}: the most points in the weekly lists since 2015 (rank ${ranks[most]} then)`;
    } else {
      span.innerHTML = `<b>${ranks[now]}.</b> · ${pts(now)}${now === ranks.length - 1 ? "" : day(now)}`;
      span.title = `${name}: rank · points in the list of ${longDate(dates[now])}`;
    }
  });
}

// Overview › Bests: the qualification or competition round with the highest SJELO that belongs to his rank in it (the number of SJELO › Competitions)
async function fillBestJump(page) {
  const person = state.jumper, span = page.querySelector(".jp-jump");
  const data = span && await loadJumperSjelo(person.jumper.fis_code).catch(() => null);   // sjelo-view.js
  if (!data || !span.isConnected) return;
  let best = null;
  for (const event of person.events) {
    for (const [id, found] of Object.entries((data.events[event.comp_id] || {}).rounds || {})) {
      const round = event.rounds.find((r) => r.round_id === Number(id));
      const day = round && (round.date || event.date);
      if (round && (!best || found.reached > best.found.reached || (found.reached === best.found.reached && day < best.day))) best = { event, round, found, day };
    }
  }
  if (!best) return;
  // points (they choose the jump) · their rank in the list; below where it was
  span.innerHTML = `<b>${best.found.reached} pts</b> · ${best.found.reached_rank}. <small class="jp-date" data-no-i18n>${longDate(best.day)}</small>` +
    `<br><small class="jp-date jp-where" data-no-i18n>${escapeHtml(`${best.event.category || ""} ${eventPlace(best.event)} ${best.round.tab}`)}</small>`;
  span.title = `${best.round.tab}: ${best.found.place}. of ${best.found.of} with a SJELO. The points are the SJELO that belongs to this place, the rank is its rank in the SJELO list`;
}

const FORM_HISTORY = {};

// Overview › Ranking: the state at a glance above the charts (SJELO/SJP52 with the trend over 4 weeks, WRL, CRL,
// cup standings, level, FIS status, best SJELO rank, rank among his year of birth)
function formStateHtml(data) {
  const info = state.jumper.info || {};
  const last = (list) => { for (let i = list.length - 1; i >= 0; i--) if (list[i] != null) return [list[i], i]; return [null, -1]; };
  const trend = (now, before) => (now == null || before == null || now === before ? "" : now < before
    ? `<span class="up" title="was ${before}">▲${before - now}</span>` : `<span class="down" title="was ${before}">▼${now - before}</span>`);
  const weekly = (list, label, title) => {
    const [r, i] = last(list || []);
    if (r == null) return `${label} –`;
    return `<span title="${title}">${label} <b>${r}</b>${trend(r, (list || [])[i - 4])}</span>`;
  };
  const listed = (pairs, label) => {
    if (!pairs || !pairs.length) return "";
    const [, r] = pairs[pairs.length - 1];
    const before = pairs.length > 1 ? pairs[pairs.length - 2][1] : null;
    return `<span title="after the last World Cup period (${longDate(pairs[pairs.length - 1][0])})">${label} <b>${r}</b>${trend(r, before)}</span>`;
  };
  const cups = Object.entries(data.cups || {}).map(([cup, list]) => {
    const [dayOf, r, season] = list[list.length - 1];
    const current = list.filter((x) => x[2] === season);
    const before = current.length > 1 ? current[current.length - 2][1] : null;
    return { cup, dayOf, text: `<span title="standing after ${longDate(dayOf)}">${cup} ${season.length > 4 ? `${season.slice(2, 4)}/${season.slice(7, 9)}` : season} <b>${r}.</b>${trend(r, before)}</span>` };
  }).sort((x, y) => y.dayOf.localeCompare(x.dayOf)).slice(0, 3).map((c) => c.text);
  const status = info.status || {};
  const parts = [weekly(data.elo, "SJELO", "SJELO rank, trend over 4 weeks"), weekly(data.golf, "SJP52", "SJP52 rank, trend over 4 weeks"),
    listed(data.wrl, "WRL"), listed(data.crl, "CRL"), ...cups,
    status.level ? `<span title="the cup with the most competition and qualification rounds of the last year">level <b>${status.level}</b></span>` : "",
    status.fis ? `<span title="FIS status (Sanction & Status Guide 2026/27): ${escapeHtml(status.why || "")}">FIS status <b>${status.fis}</b></span>` : "",
    data.best_elo ? `<span>best SJELO rank <b>${data.best_elo.rank}</b> (${longDate(data.best_elo.date)})</span>` : "",
    data.peers ? `<span title="in the newest SJELO list among the jumpers born ${data.peers.year}">${data.peers.rank}. of ${data.peers.of} born ${data.peers.year}</span>` : ""];
  return parts.filter(Boolean).join('<span class="sep">·</span>');
}
