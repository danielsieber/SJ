"use strict";
// Experiment: three other views of the distances (tabs D1, D2, D3), each with
// the zones of the hill in the background (P..K blue, without P K-(HS-K)..K, K..HS light red,
// beyond HS red). Loaded before app.js; uses its helpers when a tab is drawn.
//
//   D1  Rounds compared: every jump as a dot (placed by wind), box = middle half,
//       whiskers = 10 % .. 90 %, thick line = median; share beyond K and HS.
//   D2  Jumper over the rounds: one row per jumper, a dot per round (filled =
//       competition round), grey line = spread, best median on top.
//   P1  Like D1 with the round points, dots of a round placed by the wind.
//   DGW1 Like P1 with the DGW.
//   F1, F2  Field: how close together the jumpers were (DGW), see below.
//   D3  Ranking per round: a column per jumper (best right) in the colour of
//       the zone of his distance.

const DISTANCE_VIEWS = { D1: renderDistanceV1, D2: renderDistanceV2, D3: renderDistanceV3,
                         P1: renderPointsCompared, DGW1: renderDgwCompared,
                         F1: renderField1, F2: renderField2 };
const ROUND_COLORS = ["#4e79a7", "#f28e2b", "#59a14f", "#e15759", "#76b7b2",
                      "#edc948", "#b07aa1", "#ff9da7", "#9c755f", "#5f6b7a"];
const ZONE_COLORS = { short: "#9aa0aa", k: "#5b8fd9", hs: "#e07b7b", beyond: "#b71c1c" };

function distanceRounds() {
  return state.comp.rounds.filter((r) => !state.hiddenRounds.has(r.tab)
    && jumpedOf(r).some((j) => j.distance !== null && j.distance !== undefined));
}

function withDistance(round) {
  return jumpedOf(round).filter((j) => j.distance !== null && j.distance !== undefined);
}

function quantile(sorted, p) {
  if (!sorted.length) return null;
  const at = (sorted.length - 1) * p;
  const low = Math.floor(at);
  return sorted[low] + (sorted[Math.min(low + 1, sorted.length - 1)] - sorted[low]) * (at - low);
}

function zoneOf(distance) {
  const { k, hs } = state.comp.hill || {};
  if (!k || !hs) return "k";
  if (distance >= hs) return "beyond";
  if (distance >= k) return "hs";
  if (distance >= zoneStart()) return "k";   // from P (without P: K - (HS - K))
  return "short";
}

function share(list, test) {
  return list.length ? Math.round(list.filter(test).length / list.length * 100) : 0;
}

// «FORFANG J.» from «FORFANG Johann Andre»
function shortName(jump) {
  const words = String(jump.name_pdf || "").split(/\s+/).filter(Boolean);
  const upper = words.filter((w) => w === w.toUpperCase() && /\p{Lu}/u.test(w));
  const first = words.find((w) => !upper.includes(w));
  return upper.length ? `${upper.join(" ")}${first ? ` ${first[0]}.` : ""}` : words.join(" ");
}

// The rounds shown, a small legend (colour dot + tab) that wraps; which rounds
// are shown is chosen only in «Rounds» (all, none, comp, T/P/Q/C, each round).
const TYPE_LETTER = { T: "T", P: "P", Q: "Q", W: "C" };
function roundLegend(rounds, colorOf) {
  return `<span class="round-legend">${rounds.map((r) => `<span title="${escapeHtml(r.label)}">` +
    `<i class="dot" style="background:${colorOf(r)}"></i>${r.tab}</span>`).join("")}</span>`;
}

// «Do 10.12.»
const shortDay = (iso) => {
  if (!iso) return "";
  const [, m, d] = iso.split("-");
  return `${WEEKDAYS[new Date(`${iso}T12:00:00`).getDay()]} ${d}.${m}.`;
};

// Between two rounds shown: a change of day (solid line; with a new codex
// «Mi 09.12. · 0389», else the date) or of codex on the same day (dashed,
// «0389»). at = index of the later round. start: also the first round
// («Di 08.12. · 0388», no line).
function roundBreaks(rounds, start = false) {
  const codex = (r) => String(r.codex || "").slice(-4);
  const breaks = [];
  if (start && rounds.length) {
    breaks.push({ at: 0, start: true, day: true, text: [shortDay(rounds[0].date), codex(rounds[0])].filter(Boolean).join(" · ") });
  }
  rounds.forEach((r, i) => {
    const before = rounds[i - 1];
    if (!before) return;
    const newDay = Boolean(r.date && before.date && r.date !== before.date);
    const newCodex = Boolean(r.codex && before.codex && r.codex !== before.codex);
    if (newDay) breaks.push({ at: i, day: true, text: [shortDay(r.date), newCodex ? codex(r) : ""].filter(Boolean).join(" · ") });
    else if (newCodex) breaks.push({ at: i, day: false, text: codex(r) });
  });
  return breaks;
}

// The breaks as lines between two slots: new day solid grey, new codex on the
// same day dashed; the text in the area of the new day / codex (right of the
// line, or below it); labels false: lines only (F1). vertical: the rounds on
// the x axis (DGW3), else rows (D1, P1, DGW1, F1). other: any value of the
// other axis (only the slot axis is used).
function breakSeries(breaks, vertical, other = 0, labels = true) {
  return {
    type: "custom", z: 1, silent: true, clip: false, tooltip: { show: false },
    data: breaks.map((b) => (vertical ? [b.at, other] : [other, b.at])),
    encode: { x: 0, y: 1 },
    renderItem: (params, api) => {
      const b = breaks[params.dataIndex];
      const grid = params.coordSys;
      const pos = (i) => (vertical ? api.coord([i, other])[0] : api.coord([other, i])[1]);
      // the edge before the slot: between it and the one before (the first: half a slot before it)
      const at = b.at > 0 ? (pos(b.at) + pos(b.at - 1)) / 2 : pos(0) - (pos(1) - pos(0)) / 2;
      const children = [];
      if (!b.start) {
        const shape = vertical ? { x1: at, y1: grid.y, x2: at, y2: grid.y + grid.height }
          : { x1: grid.x, y1: at, x2: grid.x + grid.width, y2: at };
        children.push({ type: "line", shape, style: { stroke: "#8c8c94", lineWidth: b.day ? 1.3 : 1,
                                                       lineDash: b.day ? null : [5, 4] } });
      }
      if (labels && b.text) {
        children.push({ type: "text", x: vertical ? at + 4 : grid.x + grid.width - 3, y: vertical ? grid.y + 3 : at + 2,
          style: { text: b.text, fill: "#666", font: "600 10px sans-serif", align: vertical ? "left" : "right",
                   verticalAlign: "top", backgroundColor: "rgba(255,255,255,0.8)", padding: [1, 2] } });
      }
      return { type: "group", children };
    },
  };
}

// Lines of the favourite jumpers (favLines: fis -> { color, points: [[x, y]],
// slots: [slot] }): from ball to ball, dashed where he left out a round shown
// between them; a white edge (halo) under the line, so it stays visible on
// bands of its own colour.
function favSegments(favLines) {
  const segments = [];
  for (const [fis, line] of favLines) {
    line.points.forEach((p, i) => {
      const q = line.points[i + 1];
      if (!q) return;
      segments.push({ value: [...p, ...q], fis, color: line.color, dashed: line.slots[i + 1] - line.slots[i] > 1 });
    });
  }
  return {
    type: "custom", z: 4, data: segments, encode: { x: [0, 2], y: [1, 3] }, tooltip: { show: false }, clip: true,
    renderItem: (params, api) => {
      const [a, b] = [api.coord([api.value(0), api.value(1)]), api.coord([api.value(2), api.value(3)])];
      const seg = segments[params.dataIndex];
      const shape = { x1: a[0], y1: a[1], x2: b[0], y2: b[1] };
      return { type: "group", children: [
        { type: "line", shape, style: { stroke: "#fff", lineWidth: 4.5, lineCap: "round", opacity: 0.9 } },
        { type: "line", shape, style: { stroke: seg.color, lineWidth: 2, lineDash: seg.dashed ? [6, 4] : null } },
      ] };
    },
  };
}

function viewSection(workspace, title, subtitle, height) {
  const section = document.createElement("section");
  section.className = "round-row";
  section.innerHTML = `<div class="round-title">${title}<span>${subtitle}</span></div><div class="chart full"></div>`;
  workspace.append(section);
  const element = section.querySelector(".chart");
  element.style.width = `${workspace.clientWidth - 32}px`;
  element.style.height = `${height}px`;
  return element;
}

function zoneLegend(workspace, extra = "") {
  const { k, hs } = state.comp.hill || {};
  const element = document.createElement("div");
  element.className = "legend";
  const band = (color, text) => `<span><i class="band" style="background:${color}"></i>${text}</span>`;
  const p = hillP();   // rounded half up: 79.5 -> 80
  element.innerHTML = (k && hs
    ? band("#e4efff", p ? `${Math.round(p)}–${k} m (P to K)` : `${k - (hs - k)}–${k} m (to K)`) +
      band("#fde3e3", `${k}–${hs} m (K to HS)`) +
      band("#f6c4c4", `beyond HS ${hs} m`)
    : "") + extra;
  workspace.append(element);
}

// Legend without the zones of the hill (P1, DGW1).
function plainLegend(workspace, html) {
  const element = document.createElement("div");
  element.className = "legend";
  element.innerHTML = html;
  workspace.append(element);
}

function noDistances(workspace) {
  workspace.innerHTML = '<p class="placeholder">No distances in the rounds shown.</p>';
}

function roundTip(jump, round) {
  return `<div class="round">${round.tab} ${escapeHtml(round.label)}</div>${tooltip(jump, round)}`;
}

// ---------- V1: rounds compared (D1 distance, P2 round points) ----------
const BOX_LEGEND =
  '<span><i class="band" style="background:rgba(60,60,80,.14)"></i>middle half of the jumps</span>' +
  '<span><i class="line solid" style="border-top:3px solid #222"></i>median</span>' +
  '<span><i class="line solid"></i>10 % – 90 %</span><span>dot colour: gate</span>';
// The jumps of a jumper of a favourite NSA joined: one colour per jumper by
// age (favouriteColors), his short name in the legend.
const windLegend = (favs) => "<span>&uarr; headwind &middot; &darr; tailwind</span>" +
  [...favs.values()].map((fav) => `<span><i class="line solid" style="border-top:2px solid ${fav.color}"></i>` +
    `${escapeHtml(fav.short)}</span>`).join("");

function renderDistanceV1(workspace) {
  const { k, hs } = state.comp.hill || {};
  renderCompared(workspace, {
    value: (j) => j.distance, axis: "Distance [m]", step: 5, empty: "No distances in the rounds shown.",
    title: "Distance: rounds compared",
    subtitle: "each dot a jump · in a round: up = more headwind, down = more tailwind (per round, no scale) · " +
      "left: median, share of jumps at least K and at least HS",
    stats: (d) => `Med ${fmt(quantile(d, 0.5))} m` +
      (k && hs ? ` · ≥K ${share(d, (v) => v >= k)} % · ≥HS ${share(d, (v) => v >= hs)} %` : ""),
    legend: (favs) => zoneLegend(workspace, BOX_LEGEND + windLegend(favs)), bands: true,
  });
}

// P1: like D1 with the round points, no zones; DGW1: with the DGW. In all, inside a round the
// dots are placed by the wind of the jump: top = most headwind of the round,
// bottom = most tailwind (scaled per round, no scale); the jumps of a jumper
// of a favourite NSA are joined by a thin line (zigzag from round to round).
// DGW1: like P1 with the DGW (distance corrected for gate and wind), no zones.
function renderDgwCompared(workspace) {
  renderCompared(workspace, {
    value: (j) => j.dgw, axis: "DGW [m]", step: 5, empty: "No DGW in the rounds shown.",
    title: "DGW: rounds compared",
    subtitle: "each dot a jump · in a round: up = more headwind, down = more tailwind (per round, no scale)",
    stats: (d) => `Med ${fmt(quantile(d, 0.5))} m · best ${fmt(d[d.length - 1])} m`,
    legend: (favs) => plainLegend(workspace, BOX_LEGEND + windLegend(favs)), bands: false,
  });
}

function renderPointsCompared(workspace) {
  renderCompared(workspace, {
    value: (j) => j.rpts, axis: "Round points", step: 10, empty: "No round points in the rounds shown.",
    title: "Round points: rounds compared",
    subtitle: "each dot a jump · in a round: up = more headwind, down = more tailwind (per round, no scale)",
    stats: (d) => `Med ${fmt(quantile(d, 0.5))} · best ${fmt(d[d.length - 1])}`,
    legend: (favs) => plainLegend(workspace, BOX_LEGEND + windLegend(favs)),
    bands: false,
  });
}

function renderCompared(workspace, cfg) {
  const has = (j) => cfg.value(j) !== null && cfg.value(j) !== undefined;
  const rounds = state.comp.rounds.filter((r) => !state.hiddenRounds.has(r.tab) && jumpedOf(r).some(has));
  if (!rounds.length) {
    workspace.innerHTML = `<p class="placeholder">${cfg.empty}</p>`;
    return;
  }
  const listOf = (r) => jumpedOf(r).filter(has);
  const favs = favouriteColors(rounds);
  cfg.legend(favs);
  const height = Math.max(380, Math.min(rounds.length * 90 + 70, workspace.clientHeight - 80));
  const element = viewSection(workspace, cfg.title, cfg.subtitle, height);
  const [min, max] = stepRange(rounds.flatMap(listOf).map(cfg.value), cfg.step);

  const option = baseOption(cfg.axis, "");
  option.grid = { left: 210, right: 24, top: 28, bottom: 40 };
  Object.assign(option.xAxis, { min, max });
  stepAxis(option.xAxis, cfg.step, false);
  const labels = rounds.map((r) => {
    const d = listOf(r).map(cfg.value).sort((a, b) => a - b);
    return `{b|${r.tab} ${r.label}}\n{s|${cfg.stats(d)}}`;
  });
  Object.assign(option.yAxis, {
    min: -0.6, max: rounds.length - 0.4, inverse: true, name: "", splitLine: { show: false },
    axisTick: { show: false }, axisLine: { show: false },
    axisLabel: { formatter: (v) => (Number.isInteger(v) ? labels[v] : ""), align: "right", lineHeight: 15,
                 rich: { b: { fontWeight: 600, fontSize: 12, color: "#222" }, s: { fontSize: 11, color: "#666" } } },
    minInterval: 1, maxInterval: 1,
  });

  const dot = 10;
  const series = [];
  const boxes = [];
  const favLines = new Map();   // fis_code -> { color, points: [[value, y], ...], slots: [round index] }
  rounds.forEach((r, i) => {
    const list = listOf(r).sort((a, b) => cfg.value(a) - cfg.value(b));
    const winds = list.map((j) => j.wind).filter((w) => w !== null && w !== undefined);
    const [wLow, wHigh] = winds.length ? [Math.min(...winds), Math.max(...winds)] : [0, 0];
    const items = [];
    for (const j of list) {
      // y inverse: negative offset = up = headwind
      const offset = j.wind === null || j.wind === undefined || wHigh === wLow
        ? 0 : -((j.wind - wLow) / (wHigh - wLow) - 0.5) * 0.8;
      const item = point(j, r, [cfg.value(j), i + offset]);
      item.symbolSize = dot;
      item.label = undefined;
      item.tip = roundTip(j, r);
      items.push(item);
      if (isFavourite(j)) {
        if (!favLines.has(j.fis_code)) favLines.set(j.fis_code, { color: favs.get(j.fis_code).color, points: [], slots: [] });
        favLines.get(j.fis_code).points.push(item.value);
        favLines.get(j.fis_code).slots.push(i);
      }
    }
    series.push({ type: "scatter", z: 3, data: items });
    const d = list.map(cfg.value);
    boxes.push([i, quantile(d, 0.25), quantile(d, 0.5), quantile(d, 0.75), quantile(d, 0.1), quantile(d, 0.9)]);
  });
  series.push(favSegments(favLines));   // dashed where a round shown was left out
  series.push(breakSeries(roundBreaks(rounds, true), false, min));   // start, day and codex changes
  series.unshift({
    type: "custom", z: 2, silent: true, data: boxes, encode: { x: [1, 2, 3, 4, 5], y: 0 },
    renderItem: (params, api) => {
      const i = api.value(0);
      const at = (k2) => api.coord([api.value(k2), i]);
      const [q1, med, q3, p10, p90] = [1, 2, 3, 4, 5].map(at);
      const h = Math.min(Math.abs(api.size([0, 1])[1]) * 0.8, 70);
      const box = { x: q1[0], y: q1[1] - h / 2, width: q3[0] - q1[0], height: h };
      return { type: "group", children: [
        { type: "line", shape: { x1: p10[0], y1: med[1], x2: q1[0], y2: med[1] }, style: { stroke: "#777", lineWidth: 1 } },
        { type: "line", shape: { x1: q3[0], y1: med[1], x2: p90[0], y2: med[1] }, style: { stroke: "#777", lineWidth: 1 } },
        { type: "rect", shape: box, style: { fill: "rgba(60,60,80,0.10)", stroke: "#999", lineWidth: 1 } },
        { type: "line", shape: { x1: med[0], y1: med[1] - h / 2, x2: med[0], y2: med[1] + h / 2 },
          style: { stroke: "#222", lineWidth: 3 } },
      ] };
    },
  });
  if (cfg.bands) series.push(distanceBands("x", [min, max], "start"));   // y upside down: letters on top
  option.series = series;
  option.dataZoom = [{ type: "inside", xAxisIndex: 0, filterMode: "none" }];
  favHover(makeChart(element, option), series, favLines);
}

// Hover on a ball or line of a favourite jumper: his whole line drawn thick and
// rings around all his balls (like the gate line in P1), until the pointer leaves.
function favHover(chart, series, favLines) {
  const zr = chart.getZr();
  let overlay = null;
  const off = () => {
    if (overlay) zr.remove(overlay);
    overlay = null;
  };
  chart.on("mouseover", (params) => {
    off();
    const data = params.data;
    const fis = (data && data.jump && data.jump.fis_code) ?? (data && data.fis)
      ?? (series[params.seriesIndex] || {}).fis ?? (data && !Array.isArray(data) ? undefined
        : (((series[params.seriesIndex] || {}).data || [])[params.dataIndex] || {}).fis);
    const line = fis === undefined ? null : favLines.get(fis);
    if (!line || chart.isDisposed()) return;
    const px = line.points.map((v) => chart.convertToPixel({ gridIndex: 0 }, v));
    overlay = new echarts.graphic.Group({ silent: true });
    if (px.length > 1) {   // white edge, then the line (dashed where a round was left out)
      overlay.add(new echarts.graphic.Polyline({ silent: true, z: 100, shape: { points: px },
        style: { stroke: "#fff", lineWidth: 7, fill: null, lineCap: "round", lineJoin: "round" } }));
      px.slice(1).forEach((b, k) => overlay.add(new echarts.graphic.Line({ silent: true, z: 100,
        shape: { x1: px[k][0], y1: px[k][1], x2: b[0], y2: b[1] },
        style: { stroke: line.color, lineWidth: 3.5,
                 lineDash: line.slots && line.slots[k + 1] - line.slots[k] > 1 ? [8, 5] : null } })));
    }
    px.forEach(([x, y]) => overlay.add(new echarts.graphic.Circle({ silent: true, z: 101,
      shape: { cx: x, cy: y, r: 9 }, style: { fill: null, stroke: line.color, lineWidth: 2.5 } })));
    zr.add(overlay);
  });
  chart.on("mouseout", off);
  chart.on("globalout", off);
  chart.on("datazoom", off);
}

// ---------- V2: jumper over the rounds (D2; DGW in DGW3, Judges, Speed) ----------
// One row per jumper, a dot per round (filled = competition round, ring =
// training, trial, qualification), grey line = spread, tick = median; sorted
// by the median of the rounds shown (so the order changes with them). Above:
// a small legend of the rounds shown (chosen in «Rounds»).
const JUMPER_ROUNDS = {
  Distance: { what: "Distance", value: (j) => j.distance, axis: "Distance [m]", step: 5, bands: true,
              text: (v) => v.toFixed(1), unit: "distance" },
  DGW: { what: "DGW", value: (j) => j.dgw, axis: "DGW [m]", step: 5, text: (v) => v.toFixed(1), unit: "DGW" },
  Judges: { what: "Judges", value: (j) => j.jpts, axis: "Judges points", step: 1, text: (v) => v.toFixed(1),
            unit: "judges points" },
  Speed: { what: "Speed", value: (j) => j.speed_dev, axis: "Speed ± gate trend [km/h]", step: 0.5,
           text: (v) => `${v > 0 ? "+" : ""}${v.toFixed(2)}`, unit: "speed ± gate trend" },
};

function renderDistanceV2(workspace) {
  renderJumperRounds(workspace, JUMPER_ROUNDS.Distance, true);
}

// Label of a jumper: «1. WOLNY J. 🇵🇱 92.4» (rich text, the flag as image;
// without a flag the NSA code), favourite red.
function jumperLabel(jump, place, value, rich) {
  const nsa = jump.country || "";
  let flag = "";
  if (nsa && state.flags.has(nsa)) {
    rich[`g${nsa}`] = flagRich(nsa);   // flat flag
    flag = `{g${nsa}|}`;
  } else if (nsa) flag = nsa;
  const name = `${place ? `${place}. ` : ""}${shortName(jump)}`.replace(/[{}|]/g, "");
  return `{${isFavourite(jump) ? "f" : "n"}|${name}} ${flag}${value ? ` {v|${value}}` : ""}`;
}

function renderJumperRounds(workspace, cfg, alone = false) {
  const has = (j) => cfg.value(j) !== null && cfg.value(j) !== undefined;
  const withValue = state.comp.rounds.filter((r) => jumpedOf(r).some(has));
  if (!withValue.length) { if (alone) noDistances(workspace); return; }
  const colorOf = (r) => ROUND_COLORS[withValue.indexOf(r) % ROUND_COLORS.length];
  const rounds = withValue.filter((r) => !state.hiddenRounds.has(r.tab));
  const jumpers = new Map();
  rounds.forEach((r) => jumpedOf(r).filter(has).forEach((j) => {
    if (!jumpers.has(j.fis_code)) jumpers.set(j.fis_code, { jump: j, entries: [] });
    jumpers.get(j.fis_code).entries.push({ round: r, jump: j });
  }));
  const people = [...jumpers.values()];
  people.forEach((p) => { p.median = median(p.entries.map((e) => cfg.value(e.jump))); });
  people.sort((a, b) => b.median - a.median || shortName(a.jump).localeCompare(shortName(b.jump)));
  if (alone && cfg.bands) zoneLegend(workspace);
  const rowPx = 19;
  const element = viewSection(workspace, `${cfg.what}: jumper over the rounds`,
    `${people.length} jumpers · sorted by the median ${cfg.unit} of the rounds shown · filled = competition round, ` +
    "ring = training, trial, qualification · grey = lowest to highest · tick = median", Math.max(160, people.length * rowPx + 70));
  const bar = document.createElement("div");
  bar.className = "chart-bar";
  bar.style.width = element.style.width;
  bar.innerHTML = roundLegend(rounds, colorOf);
  element.before(bar);
  if (!people.length) {
    element.outerHTML = '<p class="placeholder">No round shown.</p>';
    return;
  }
  const all = people.flatMap((p) => p.entries.map((e) => cfg.value(e.jump)));
  const [min, max] = stepRange(all, cfg.step);

  const option = baseOption(cfg.axis, "");
  option.grid = { left: 210, right: 24, top: 54, bottom: 20 };
  Object.assign(option.xAxis, { min, max, position: "top", name: "" });
  stepAxis(option.xAxis, cfg.step, false);
  option.xAxis.axisLabel.margin = 20;   // above the letters P, K, 95, HS of the zones
  const rich = { n: { fontSize: 11, color: "#333" }, f: { color: FAVOURITE, fontWeight: 700, fontSize: 11 },
                 v: { fontSize: 11, color: "#333" } };
  const labels = people.map((p, i) => jumperLabel(p.jump, i + 1, cfg.text(p.median), rich));
  Object.assign(option.yAxis, {
    min: -0.5, max: people.length - 0.5, inverse: true, name: "",
    axisTick: { show: false }, axisLine: { show: false },
    splitLine: { show: true, lineStyle: { color: "#f0f0f3" } },
    axisLabel: { formatter: (v) => (Number.isInteger(v) && labels[v] ? labels[v] : ""), fontSize: 11, rich },
    minInterval: 1, maxInterval: 1,
  });
  const spread = people.map((p, i) => {
    const d = p.entries.map((e) => cfg.value(e.jump));
    return [i, Math.min(...d), Math.max(...d), p.median];
  });
  option.series = [{
    type: "custom", z: 2, silent: true, data: spread, encode: { x: [1, 2, 3], y: 0 },
    renderItem: (params, api) => {
      const [a, b, m] = [1, 2, 3].map((k) => api.coord([api.value(k), api.value(0)]));
      return { type: "group", children: [
        { type: "line", shape: { x1: a[0], y1: a[1], x2: b[0], y2: b[1] }, style: { stroke: "#b5b5bd", lineWidth: 3, lineCap: "round" } },
        { type: "line", shape: { x1: m[0], y1: m[1] - 7, x2: m[0], y2: m[1] + 7 }, style: { stroke: "#222", lineWidth: 2 } },
      ] };
    },
  }];
  // Equal values of a jumper in several rounds: the dots a little apart (±4 px) in his row.
  people.forEach((p) => {
    const same = new Map();
    p.entries.forEach((e) => { const v = cfg.value(e.jump); if (!same.has(v)) same.set(v, []); same.get(v).push(e); });
    same.forEach((list) => list.forEach((e, k) => { e.shift = (k - (list.length - 1) / 2) * 0.22; }));
  });
  rounds.forEach((r) => {
    const color = colorOf(r);
    const filled = r.round_type === "W";
    option.series.push({
      name: `${r.tab} ${r.label}`, type: "scatter", z: 3, symbolSize: 10,
      symbol: filled ? "circle" : "emptyCircle",
      itemStyle: { color, borderColor: filled ? "#333" : color, borderWidth: filled ? 1.4 : 1.2 },
      data: people.flatMap((p, i) => p.entries.filter((e) => e.round === r)
        .map((e) => ({ value: [cfg.value(e.jump), i + (e.shift || 0)], jump: e.jump, round: r, tip: roundTip(e.jump, r) }))),
    });
  });
  if (cfg.bands) option.series.push(distanceBands("x", [min, max], "start"));   // y upside down: letters on top
  option.dataZoom = [{ type: "inside", xAxisIndex: 0, filterMode: "none" }];
  rowHover(makeChart(element, option), people.length);
}

// Pointer on a name or in the row of a jumper: the whole row (name and dots)
// gets a yellow band, so name and graphic belong together. onRow(row): instead
// of drawing here (D3: the same jumper in all rounds). Returns show(row|null).
function rowHover(chart, rows, onRow = null) {
  const zr = chart.getZr();
  let band = null;
  let shown = null;
  const centre = (row) => chart.convertToPixel({ yAxisIndex: 0 }, row);
  const show = (row) => {
    if (row === shown || chart.isDisposed()) return;
    if (band) zr.remove(band);
    band = null;
    shown = row;
    if (row === null || row < 0 || row >= rows) return;
    const grid = chart.getModel().getComponent("grid").coordinateSystem.getRect();
    const height = rows > 1 ? Math.abs(centre(1) - centre(0)) : grid.height;
    band = new echarts.graphic.Rect({
      silent: true, z: 1,
      shape: { x: 2, y: centre(row) - height / 2, width: grid.x + grid.width - 2, height },
      style: { fill: "rgba(255, 205, 40, 0.28)", stroke: "rgba(220, 160, 0, 0.6)", lineWidth: 1 },
    });
    zr.add(band);
  };
  const pick = (row) => (onRow ? onRow(row) : show(row));
  zr.on("mousemove", (event) => {
    if (chart.isDisposed()) return;
    const grid = chart.getModel().getComponent("grid").coordinateSystem.getRect();
    const inside = event.offsetY >= grid.y && event.offsetY <= grid.y + grid.height && event.offsetX <= grid.x + grid.width;
    const row = inside ? Math.round(chart.convertFromPixel({ yAxisIndex: 0 }, event.offsetY)) : null;
    pick(row >= 0 && row < rows ? row : null);
  });
  zr.on("globalout", () => pick(null));
  chart.on("datazoom", () => { const row = shown; shown = undefined; show(row); });   // redraw
  return show;
}

// ---------- V3: ranking per round (D3; DGW in DGW3) ----------
// One chart per round over the whole width: a column per jumper, the best
// right; under it his name and flag (favourite red), the value above it.
// Distance: the column in the colour of its zone, the zones behind; DGW: one
// colour. Hover on a jumper: marked in all rounds.
const RANKINGS = {
  Distance: { what: "Distance", value: (j) => j.distance, axis: "Distance [m]", zones: true },
  DGW: { what: "DGW", value: (j) => j.dgw, axis: "DGW [m]", zones: false },
};

function renderDistanceV3(workspace) {
  renderRanking(workspace, RANKINGS.Distance, true);
}

function renderRanking(workspace, cfg, alone = false) {
  const has = (j) => cfg.value(j) !== null && cfg.value(j) !== undefined;
  const rounds = state.comp.rounds.filter((r) => !state.hiddenRounds.has(r.tab) && jumpedOf(r).some(has));
  if (!rounds.length) { if (alone) noDistances(workspace); return; }
  if (alone && cfg.zones) {
    const colorBox = (zone, text) => `<span><i class="band" style="background:${ZONE_COLORS[zone]}"></i>${text}</span>`;
    zoneLegend(workspace, '<span class="legend-gap"></span>' + colorBox("k", hillP() ? "landed P to K" : "landed to K") +
      colorBox("hs", "K to HS") + colorBox("beyond", "beyond HS") + colorBox("short", hillP() ? "short of P" : "short"));
  }
  const all = rounds.flatMap((r) => jumpedOf(r).filter(has)).map(cfg.value);
  let [min, max] = stepRange(all, 5);
  if (cfg.zones) {
    const start = zoneStart();
    if (start) min = Math.max(min, Math.floor(start / 5) * 5 - 10);   // very short jumps: cut, value written
  }
  const section = document.createElement("section");
  section.className = "round-row";
  section.innerHTML = `<div class="round-title">${cfg.what}: ranking per round` +
    `<span>a column per jumper, the best right${cfg.zones ? " · colour = zone" : ""}</span></div>` +
    '<div class="charts"></div>';
  workspace.append(section);
  const box = section.querySelector(".charts");
  box.style.flexDirection = "column";
  const linked = [];   // the charts of the rounds: hover on a jumper marks him in all of them
  const width = workspace.clientWidth - 32;
  for (const r of rounds) {
    const list = jumpedOf(r).filter(has).sort((a, b) => cfg.value(a) - cfg.value(b)
      || (a.dgw ?? 0) - (b.dgw ?? 0));   // the best last = right
    const element = document.createElement("div");
    element.className = "chart";
    element.style.width = `${width}px`;
    element.style.height = "380px";
    box.append(element);
    const option = baseOption("", cfg.axis);
    option.title = { text: `${r.tab} ${r.label}`, left: 60, top: 4, textStyle: { fontSize: 13, fontWeight: 600 } };
    // Under each column its flat flag upright, below it the name turned (two rows
    // of labels); the room below from the longest name.
    const names = list.map((j) => shortName(j).replace(/[{}|]/g, ""));
    const longest = Math.max(6, ...names.map((n) => n.length));
    option.grid = { left: 60, right: 30, top: 34, bottom: Math.ceil(longest * 6.6) + 34 };
    Object.assign(option.yAxis, { min, max });
    stepAxis(option.yAxis, 5, false);
    const flags = { c: { fontSize: 9, color: "#333" } };
    list.forEach((j) => { if (state.flags.has(j.country)) flags[`g${j.country}`] = flagRich(j.country); });
    const flagText = (j) => (state.flags.has(j.country) ? `{g${j.country}|}` : `{c|${j.country || ""}}`);
    const rich = { n: { fontSize: 10, color: "#333" }, f: { color: FAVOURITE, fontWeight: 700, fontSize: 10 } };
    const narrow = (width - 90) / list.length < 26;
    const ids = list.map((j) => j.fis_code);
    option.xAxis = [
      { type: "category", data: ids, axisTick: { show: false },
        axisLabel: { interval: 0, margin: 5, rich: flags, formatter: (v, i) => flagText(list[i]) } },
      { type: "category", data: ids, position: "bottom", offset: 22, axisLine: { show: false }, axisTick: { show: false },
        axisLabel: { interval: 0, rotate: 90, fontSize: 10, rich, margin: 4, hideOverlap: false,
                     formatter: (v, i) => `{${isFavourite(list[i]) ? "f" : "n"}|${names[i]}}` } },
    ];
    option.dataZoom = [];
    option.series = [
      { type: "bar", barWidth: "70%", z: 2,
        label: { show: true, position: "top", fontSize: 9, color: "#333", rotate: narrow ? 90 : 0,
                 align: narrow ? "left" : "center", verticalAlign: "middle", distance: narrow ? 4 : 5,
                 formatter: (p) => fmt(p.data.real) },
        emphasis: { itemStyle: { borderColor: "#e0a800", borderWidth: 2 } },
        data: list.map((j) => {
          const v = cfg.value(j);
          const color = cfg.zones ? ZONE_COLORS[zoneOf(v)] : isFavourite(j) ? FAVOURITE : "#4a78c2";
          return { value: Math.max(v, min), real: v, jump: j, round: r, tip: roundTip(j, r), itemStyle: { color } };
        }) },
    ];
    if (cfg.zones) option.series.push(distanceBands("y", [min, max]));
    const chart = makeChart(element, option);
    const entry = { list, chart };
    chart.on("mouseover", (p) => {
      if (p.seriesIndex !== 0) return;
      const fis = list[p.dataIndex].fis_code;
      linked.forEach((e) => {
        if (e.chart.isDisposed()) return;
        e.chart.dispatchAction({ type: "downplay", seriesIndex: 0 });
        const i = e.list.findIndex((j) => j.fis_code === fis);
        if (i >= 0) e.chart.dispatchAction({ type: "highlight", seriesIndex: 0, dataIndex: i });
      });
    });
    chart.on("mouseout", () => linked.forEach((e) => !e.chart.isDisposed() && e.chart.dispatchAction({ type: "downplay", seriesIndex: 0 })));
    linked.push(entry);
  }
}

// ---------- F1, F2 (Field): how close together the jumpers were, per round ----------
// Views of the DGW (distance corrected for gate and wind).
// F1: three charts over all rounds:
//   left (double height)  Behind the best by rank: one line per round in the
//                         colour code (1st round brown, 2nd red …); favourite
//                         NSA: flag. Shown down to 50 % of HS behind the best,
//                         the rest by zooming out.
//   top right             DGW bands per round lying, right-aligned on the best
//                         (0 m), behind him to the left, in the colours of DGW3.
//   bottom right          Jumpers close to the best, lying and right-aligned:
//                         0-5, 5-10, 10-15 m (green) and 15-20, 20-25, 25-30 m
//                         (blue), the closest right.
// F2: four charts per round, see renderField2. Places for a few metres: per
//     rank how many places the jumper would have won with 2, 5 or 10 m more
//     (green, up) or lost with as much less (red, down); the jumpers as balls
//     on the 0 line; hover: yellow band on the rank and whom he would have reached.
const FIELD_NEAR = [[25, 30, "#c0d3ef"], [20, 25, "#85a9dd"], [15, 20, "#4a78c2"],
                    [10, 15, "#b6e0c4"], [5, 10, "#79c095"], [0, 5, "#3f9a6b"]];
const FIELD_METRES = [[2, "#a8dcb9", "#f3a5a0"], [5, "#4fae7a", "#e0605a"], [10, "#1f6f45", "#a8231d"]];

const hasDgw = (j) => j.dgw !== null && j.dgw !== undefined;
// The jumps of a round with a DGW, best first.
const fieldRanked = (r) => jumpedOf(r).filter(hasDgw).sort((a, b) => b.dgw - a.dgw);
const fieldTitle = (text) => ({ text, left: 8, top: 4, textStyle: { fontSize: 13, fontWeight: 600 } });
const fieldLegend = { top: 26, left: 60, right: 16, itemWidth: 14, itemHeight: 8, textStyle: { fontSize: 11 } };
const fieldHead = (r) => `<b>${r.tab} ${escapeHtml(r.label)}</b>`;
const fieldWho = (j) => `${escapeHtml(j.name_pdf || "")} ${escapeHtml(j.country || "")}`;

function fieldRounds(workspace) {
  const rounds = state.comp.rounds.filter((r) => !state.hiddenRounds.has(r.tab) && jumpedOf(r).some(hasDgw));
  if (!rounds.length) workspace.innerHTML = '<p class="placeholder">No DGW in the rounds shown.</p>';
  return rounds;
}

// Reference of the right charts of F1: the 1st, 10th or 30th of the round.
const FIELD_REFS = [["", "Top 1", 1], ["_10", "Top 10", 10], ["_30", "Top 30", 30]];
// Jumpers ahead of the reference (Top 10 / 30), right of 0: gold.
const FIELD_AHEAD = [[0, 5, "#f2b84b"], [5, 10, "#e09a2a"], [10, 15, "#c47d12"], [15, 20, "#9e6208"],
                     [20, 25, "#7a4a05"], [25, 30, "#5a3604"]];

// The three charts of Field · All rounds, each with its own ☆ for My charts (id field.all.<which>).
const FIELD1_CHARTS = [["rank", "Behind the best by rank"], ["bands", "DGW of the ranks"], ["near", "Jumpers close to the best"]];

// only: one of FIELD1_CHARTS alone (My charts), with the round legend and Top 1/10/30
function renderField1(workspace, only = null) {
  const withDgw = state.comp.rounds.filter((r) => jumpedOf(r).some(hasDgw));
  // Colour of a round: by its place among all rounds (stays when others are hidden).
  const roundColor = (r) => { const c = GATE_COLORS[(withDgw.indexOf(r) + 1) % GATE_COLORS.length]; return c === "#ffffff" ? "#b0b0b8" : c; };
  const rounds = withDgw.filter((r) => !state.hiddenRounds.has(r.tab));
  const ref = state.fieldRef || "";
  const [, refText, refRank] = FIELD_REFS.find(([key]) => key === ref);
  const refName = refRank === 1 ? "the best" : `the ${refRank}th`;
  const dgws = (r) => fieldRanked(r).map((j) => j.dgw);
  const section = document.createElement("section");
  section.className = "round-row";
  section.innerHTML = (only ? "" : '<div class="round-title">Field: how close together the jumpers were' +
    '<span>DGW (distance corrected for gate and wind) · the closer together, the denser</span></div>') +
    `<div class="field-bars"><div class="chart-bar">${roundLegend(rounds, roundColor)}</div>` +
    `<div class="chart-bar">${refToggles(FIELD_REFS.map(([key, text]) => [key, text]), ref)}</div></div>` +
    '<div class="field-grid">' + '<div class="chart"></div>'.repeat(only ? 1 : 3) + "</div>";
  workspace.append(section);
  section.querySelectorAll(".ref-toggles button").forEach((button) => button.addEventListener("click", () => {
    state.fieldRef = button.dataset.ref;
    renderWorkspace();
  }));
  const found = [...section.querySelectorAll(".chart")];
  const [c1, c3, c2] = only ? ["rank", "bands", "near"].map((w) => (w === only ? found[0] : null)) : found;
  [[c1, "rank"], [c3, "bands"], [c2, "near"]].forEach(([c, w]) => { if (c) c.dataset.chartId = `field.all.${w}`; });
  const gap = 10;
  const width = only ? Math.max(420, Math.min(workspace.clientWidth - 32, 1000))
    : Math.max(420, Math.floor((workspace.clientWidth - 32 - gap) / 2));
  const height = only ? 380 : Math.max(300, Math.floor((workspace.clientHeight - TITLE_HEIGHT - 64 - gap) / 2));
  section.querySelectorAll(".chart-bar").forEach((bar) => { bar.style.width = only ? "auto" : `${width}px`; });
  [c1, c2, c3].filter(Boolean).forEach((c) => { c.style.width = `${width}px`; c.style.height = `${height}px`; });
  if (c1) c1.style.height = `${only ? 560 : 2 * height + gap}px`;
  if (!rounds.length) {
    section.querySelector(".field-grid").innerHTML = '<p class="placeholder">No DGW in the rounds shown.</p>';
    return;
  }
  const lyingRounds = { type: "category", inverse: true, data: rounds.map((r) => r.tab),
                        axisTick: { show: false }, axisLabel: { fontSize: 11, fontWeight: 600 } };

  // ----- left, double height: behind the best by rank -----
  const o1 = baseOption("Rank (DGW)", "Behind the best [m]");
  o1.title = fieldTitle("Behind the best by rank");
  o1.grid = { left: 60, right: 16, top: 40, bottom: 40 };
  const maxN = Math.max(...rounds.map((r) => fieldRanked(r).length));
  Object.assign(o1.xAxis, { min: 1, max: Math.max(2, maxN) });
  stepAxis(o1.xAxis, 1, false);
  o1.yAxis.inverse = true;
  o1.yAxis.min = 0;
  // Shown down to 50 % of HS (rounded down to 5 m); the rest by zooming out.
  const behindMax = Math.max(...rounds.map((r) => { const l = dgws(r); return l[0] - l[l.length - 1]; }));
  o1.yAxis.max = Math.max(10, Math.ceil(behindMax / 10) * 10);
  const hs = state.comp.hill && state.comp.hill.hs;
  const limit = hs ? Math.floor(hs * 0.5 / 5) * 5 : null;
  if (limit && limit < o1.yAxis.max) Object.assign(o1.dataZoom[1], { startValue: 0, endValue: limit });
  o1.series = rounds.map((r) => {
    const jumps = fieldRanked(r);
    const color = roundColor(r);
    return { name: r.tab, type: "line", showSymbol: true, z: 3,
      lineStyle: { width: 1.6, color }, itemStyle: { color, borderColor: "#333", borderWidth: 0.5 },
      data: jumps.map((j, k) => {
        const item = { value: [k + 1, round1(jumps[0].dgw - j.dgw)], symbol: "circle", symbolSize: 4,
          tip: `${fieldHead(r)}<br>${k + 1}. ${fieldWho(j)}<br>DGW ${fmt(j.dgw)} m · ${fmt(jumps[0].dgw - j.dgw)} m behind the best` };
        if (isFavourite(j)) {   // favourite NSA: the flag (or a red ball), a little larger
          Object.assign(item, state.flags.has(j.country)
            ? { symbol: `image:///flags/${j.country}.svg`, symbolSize: 12 }
            : { symbolSize: 10, itemStyle: { color: sphere(FAVOURITE) } });
        }
        return item;
      }) };
  });
  if (c1) makeChart(c1, o1);

  // ----- top right: DGW bands lying, right-aligned on the best (0), behind him to the left -----
  const o3 = baseOption("Behind the best (DGW) [m]", "");
  o3.title = fieldTitle("DGW of the ranks");
  o3.grid = { left: 60, right: 24, top: 56, bottom: 40 };
  // the legend in the order of the bars from left to right: Top 80 … Podium
  o3.legend = { ...fieldLegend, data: [...DGW_BANDS].reverse().map(([name]) => name) };
  o3.yAxis = lyingRounds;
  o3.dataZoom = [{ type: "inside", xAxisIndex: 0, filterMode: "none" }];
  // Metres to the reference (the 1st, 10th or 30th of the round), shifted by
  // «shift» so all values are >= 0 (bars stack only from 0 upwards); the axis
  // is labelled -50 m … 0 … +10 m all the same, every 5 m.
  const refs = rounds.map((r) => { const l = dgws(r); return l[Math.min(refRank, l.length) - 1]; });
  const behind = rounds.map((r, i) => dgws(r).map((v) => v - refs[i]));
  const shift = -Math.floor(Math.min(...behind.flat()) / 5) * 5;
  const ahead = Math.max(0, Math.ceil(Math.max(...behind.flat()) / 5) * 5);
  o3.xAxis.name = refRank === 1 ? "Behind the best (DGW) [m]" : `Behind the ${refRank}th (DGW) [m]`;
  Object.assign(o3.xAxis, { min: 0, max: shift + ahead, interval: 5 });
  o3.xAxis.axisLabel = { fontSize: 10, formatter: (v) => (v === shift ? "0" : `${v > shift ? "+" : ""}${round1(v - shift)} m`) };
  o3.series = dgwBandSeries(behind.map((list) => list.map((v) => round1(v + shift))), rounds.map((r) => r.tab),
    "60%", (v, slot) => `DGW ${fmt(v - shift + refs[slot])} m (${v - shift > 0 ? "+" : ""}${fmt(v - shift)} m)`);
  if (ahead) {   // the reference: a line at 0
    o3.series.push({ type: "line", silent: true, symbol: "none", data: [],
      markLine: { silent: true, symbol: "none", label: { show: false }, lineStyle: { color: "#333", width: 1.2, type: "solid" },
                  data: [{ xAxis: shift }] } });
  }
  o3.series.push(breakSeries(roundBreaks(rounds), false, 0, false));   // day and codex changes, lines only
  if (c3) makeChart(c3, o3);

  // ----- bottom right: jumpers close to the reference, lying; behind it to the
  // left of 0 (the closest next to 0), ahead of it right of 0 (gold) -----
  const o2 = baseOption("Jumpers", "");
  o2.title = fieldTitle(refRank === 1 ? "Jumpers close to the best" : `Jumpers close to the ${refRank}th`);
  o2.grid = { left: 60, right: 24, top: 56, bottom: 40 };
  // the legend in the order of the bars from left to right: 25–30 m … within 5 m, ahead 0–5 m …
  const nearName = (from, to, sign) => (sign === 1 ? (from ? `${from}–${to} m` : `within ${to} m`) : `ahead ${from}–${to} m`);
  o2.legend = { ...fieldLegend, data: [...FIELD_NEAR.map(([from, to]) => nearName(from, to, 1)),
                                       ...FIELD_AHEAD.map(([from, to]) => nearName(from, to, -1))] };
  o2.yAxis = lyingRounds;
  o2.xAxis.minInterval = 1;
  o2.xAxis.axisLabel = { fontSize: 10, formatter: (v) => String(Math.abs(v)) };
  o2.dataZoom = [];
  const bucket = (list, i, from, to, sign) => {   // jumpers from .. to metres behind (sign 1) / ahead (-1)
    const back = list.map((v) => sign * (refs[i] - v));
    return back.filter((b) => (from ? b > from : b >= 0 && (sign === 1 || b > 0)) && b <= to).length;
  };
  const near = (from, to, color, sign) => {
    const name = sign === 1 ? (from ? `${from}–${to} m` : `within ${to} m`) : `ahead ${from}–${to} m`;
    const data = rounds.map((r, i) => {
      const count = bucket(dgws(r), i, from, to, sign);
      return { value: sign === 1 ? -count : count,
               tip: `${fieldHead(r)}<br>${count} jumpers ${name} ${sign === 1 ? "behind" : "of"} ${refName}` +
                    `<br>(${refText}: DGW ${fmt(refs[i])} m)` };
    });
    return data.some((d) => d.value) || sign === 1 ? {
      name, type: "bar", stack: "near", barWidth: "60%",
      itemStyle: { color, borderColor: "#fff", borderWidth: 1 },
      label: { show: true, fontSize: 10, color: "#222", formatter: (p) => (p.value ? Math.abs(p.value) : "") },
      data } : null;
  };
  o2.series = [...[...FIELD_NEAR].reverse().map(([from, to, c]) => near(from, to, c, 1)),   // within 5 m next to 0
               ...FIELD_AHEAD.map(([from, to, c]) => near(from, to, c, -1))].filter(Boolean);
  o2.legend.data = o2.legend.data.filter((name) => o2.series.some((x) => x.name === name));
  o2.series.push({ type: "line", silent: true, symbol: "none", data: [],
    markLine: { silent: true, symbol: "none", label: { show: false }, lineStyle: { color: "#333", width: 1.2, type: "solid" },
                data: [{ xAxis: 0 }] } });
  o2.series.push(breakSeries(roundBreaks(rounds), false, 0, false));   // day and codex changes, lines only
  if (c2) makeChart(c2, o2);
}

// F2: one row per round, four charts as large as in Gate (sideways: scroll),
// the same scales in all rounds:
//   Places for a few metres  see above.
//   Gap to the one ahead     per rank a bar: metres to the jumper one rank
//                            higher (0-10 m); gaps and packs at a glance.
//   Metres to the limit      per rank the metres missing (+) to the podium,
//                            the top 10, 30 and 50 (more than 50 ranked),
//                            or the reserve (-) above it.
//   DGW distribution         smoothed density of the DGW behind the best (0,
//                            jumpers per metre), the jumpers as balls below;
//                            dashed: the limits.
// Order in the row: distribution, gap, places, limit.
// Gap to the one ahead: one scale for all rounds of the competition, up to
// the 95 % percentile of all gaps rounded up to a whole metre (at least 1 m);
// bars mid blue, favourite NSA mid green, above the scale black (cut at its
// top, the metres written over it).
const FIELD_GAPS = [["Gap", "#4a78c2"], ["Favourite NSA", "#3f9a6b"], ["over", "#111111"]];

function gapScale() {
  const gaps = state.comp.rounds.flatMap((r) => {
    const values = fieldRanked(r).map((j) => j.dgw);
    return values.slice(1).map((v, k) => values[k] - v);
  }).sort((a, b) => a - b);
  return gaps.length ? Math.max(1, Math.ceil(quantile(gaps, 0.95) - 1e-9)) : 10;
}
const FIELD_LIMITS = [["Podium", 3, "#f2b84b"], ["Top 10", 10, "#3f9a6b"], ["Top 30", 30, "#4a78c2"],
                      ["Top 50", 50, "#85a9dd"]];

function renderField2(workspace) {
  const rounds = fieldRounds(workspace);
  if (!rounds.length) return;
  const ctx = field2Context(rounds);
  const head = document.createElement("section");
  head.className = "round-row";
  head.innerHTML = '<div class="round-title">Field per round<span>DGW (distance corrected for gate and wind) · ' +
    "distribution, gap to the one ahead, places for a few metres, metres to the limit</span></div>";
  workspace.append(head);
  ctx.data.forEach((d) => {   // charts as large as in Gate
    const elements = roundRow(workspace, d.r, d.list.length, FIELD2_CHARTS.length);
    FIELD2_CHARTS.forEach(([which], i) => {
      elements[i].dataset.chartId = `field.round.${which}`;   // the star: My charts
      drawField2(elements[i], d, which, ctx);
    });
  });
}

// The charts of Field per round (id field.round.<which>), the title in My charts.
const FIELD2_CHARTS = [["distribution", "DGW distribution"], ["gap", "Gap to the one ahead"],
                       ["places", "Places for a few metres"], ["limit", "Metres to the limit"]];

function drawField2(element, d, which, ctx) {
  if (which === "distribution") distributionChart(element, d, ctx.dgwRange, ctx.curves[ctx.data.indexOf(d)], ctx.peak);
  else if (which === "gap") gapChart(element, d, ctx.maxN, ctx.gapMax);
  else if (which === "places") placesChart(element, d, ctx.maxN, ctx.top, ctx.bottom);
  else limitChart(element, d, ctx.maxN, ctx.needRange);
}

// Data and common scales of Field per round for the rounds given.
function field2Context(rounds) {
  // Names: the cut of the 1st competition round of a codex, qualified in the qualification.
  const nameOf = (r, name, rank) => {
    const all = state.comp.rounds;
    const first = r.round_type === "W" && !all.slice(0, all.indexOf(r)).some((o) => o.round_type === "W" && o.codex === r.codex);
    return rank === 30 && first ? "Top 30 (cut)" : rank === 50 && r.round_type === "Q" ? "Top 50 (qualified)" : name;
  };
  const data = rounds.map((r, i) => {
    const list = fieldRanked(r);
    const values = list.map((j) => j.dgw);
    // Per rank: with +m new rank 1 + others above v + m; with -m 1 + others above v - m.
    const moves = list.map((j, k) => FIELD_METRES.map(([m]) => {
      const others = values.filter((_, o) => o !== k);
      const up = 1 + others.filter((o) => o > j.dgw + m).length;
      const down = 1 + others.filter((o) => o > j.dgw - m).length;
      return { m, up, down, won: Math.max(0, k + 1 - up), lost: Math.max(0, down - (k + 1)) };
    }));
    const limits = FIELD_LIMITS.filter(([, rank]) => rank < list.length)
      .map(([name, rank, color]) => [nameOf(r, name, rank), rank, color]);
    return { r, list, values, moves, limits };
  });

  // The same scales in all rounds.
  const maxN = Math.max(...data.map((d) => d.list.length));
  const moved = data.flatMap((d) => d.moves.flat());
  const ceil5 = (v) => Math.max(5, Math.ceil(v / 5) * 5);
  const top = ceil5(Math.max(...moved.map((mv) => mv.won)));
  const bottom = ceil5(Math.max(...moved.map((mv) => mv.lost)));
  const needs = data.flatMap((d) => d.limits.flatMap(([, rank]) => d.values.map((v, k) => limitMetres(d.values, rank, k))));
  const needRange = [Math.floor(Math.min(...needs) / 10) * 10, Math.ceil(Math.max(...needs) / 10) * 10];
  // Distribution: metres behind the best of the round (best 0, the others
  // negative); axis from a whole step of 10 or 20 m to 5 m right of the best.
  data.forEach((d) => { d.behind = d.values.map((v) => round1(v - d.values[0])); });
  const lo = Math.min(...data.flatMap((d) => d.behind)) - 3;
  const xStep = -lo > 60 ? 20 : 10;
  const dgwRange = [Math.floor(lo / xStep) * xStep, 5, xStep];
  const curves = data.map((d) => densityCurve(d.behind, dgwRange));
  const peak = Math.max(...curves.flat().map((p) => p[1]));
  return { data, maxN, top, bottom, needRange, dgwRange, curves, peak, gapMax: gapScale() };
}

// Metres the jumper on rank k + 1 needs to the DGW of rank «rank» (+: missing,
// -: reserve over the first one below the limit).
function limitMetres(values, rank, k) {
  return round1(k < rank ? values[rank] - values[k] : values[rank - 1] - values[k]);
}

// Smoothed density of the values (Gauss, bandwidth 1.5 m) in jumpers per metre.
function densityCurve(values, [lo, hi]) {   // lo .. hi in steps of 0.5 m
  const h = 1.5;
  const points = [];
  for (let x = lo; x <= hi + 1e-9; x += 0.5) {
    const y = values.reduce((sum, v) => sum + Math.exp(-0.5 * ((x - v) / h) ** 2), 0) / (h * Math.sqrt(2 * Math.PI));
    points.push([x, Math.round(y * 1000) / 1000]);
  }
  return points;
}

// The limits (top 3, 10, 30, 50) dashed between rank N and N + 1, the rank on top.
const limitMarks = (limits) => ({ type: "line", silent: true, symbol: "none", data: [],
  markLine: { silent: true, symbol: "none", label: { position: "end" },
              data: limits.map(([name, rank, color]) => ({ xAxis: rank + 0.5, name,
                lineStyle: { color, type: "dashed", width: 1.2 },
                label: { formatter: String(rank), color, fontSize: 10, fontWeight: 600 } })) } });

// Hover on a rank: a solid yellow band one rank wide (also after a zoom).
function rankBand(chart) {
  const band = () => {
    if (chart.isDisposed()) return;
    const [a] = chart.convertToPixel({ gridIndex: 0 }, [1, 0]);
    const [b] = chart.convertToPixel({ gridIndex: 0 }, [2, 0]);
    chart.setOption({ tooltip: { axisPointer: { lineStyle: { width: Math.max(2, Math.abs(b - a)) } } } });
  };
  band();
  chart.on("datazoom", band);
  new ResizeObserver(() => requestAnimationFrame(band)).observe(chart.getDom());
}
const rankPointer = { type: "line", snap: true,
                      lineStyle: { color: "rgba(255, 205, 40, 0.45)", width: 10, type: "solid" } };
const rankOf = (params) => {
  const p = params.find((q) => Array.isArray(q.value)) || params[0];
  return Math.round(Array.isArray(p.value) ? p.value[0] : p.axisValue);
};
const fieldBalls = (d, y) => ({ type: "scatter", z: 4, data: d.list.map((j, k) => {
  const item = point(j, d.r, y(j, k));
  item.label = undefined;
  item.symbolSize = hasFlag(j) ? 12 : 9;
  return item;
}) });

function placesChart(element, { r, list, moves }, maxN, top, bottom) {
  const n = list.length;
  const option = baseOption("Rank (DGW)", "Places");
  option.title = fieldTitle(`Places for a few metres · ${r.tab}`);
  option.grid = { left: 60, right: 16, top: 56, bottom: 40 };
  option.legend = fieldLegend;
  Object.assign(option.xAxis, { min: 0.5, max: maxN + 0.5 });
  stepAxis(option.xAxis, 1, false);
  Object.assign(option.yAxis, { min: -bottom, max: top, minInterval: 1 });
  option.series = [];
  // legend by size: +10, +5, +2, −2, −5, −10
  [...FIELD_METRES.map((f, mi) => [f, mi])].reverse().forEach(([[m, green], mi]) => {
    option.series.push({ name: `+${m} m`, type: "line", step: "middle", symbol: "none", z: 2,
      lineStyle: { color: green, width: 1.8 }, itemStyle: { color: green },
      data: moves.map((mv, k) => [k + 1, mv[mi].won]) });
  });
  FIELD_METRES.forEach(([m, , red], mi) => {
    option.series.push({ name: `−${m} m`, type: "line", step: "middle", symbol: "none", z: 2,
      lineStyle: { color: red, width: 1.8 }, itemStyle: { color: red },
      data: moves.map((mv, k) => [k + 1, -mv[mi].lost]) });
  });
  option.series.push(fieldBalls({ r, list }, (j, k) => [k + 1, 0]));
  // Tooltip: the jumper and whom he would have reached or fallen behind.
  const tipOf = (k) => {
    const j = list[k];
    const rows = [...moves[k]].reverse().map(({ m, up, won }) => (won
      ? `+${m} m: ${up}. (+${won}) · reaches ${fieldWho(list[up - 1])}` : `+${m} m: no place won`));
    const down = moves[k].map(({ m, down: d, lost }) => (lost
      ? `−${m} m: ${d}. (−${lost}) · behind ${fieldWho(list[d - 1])}` : `−${m} m: no place lost`));
    return `${fieldHead(r)}<br><b>${k + 1}. ${fieldWho(j)}</b> · DGW ${fmt(j.dgw)} m<br>` +
      `<span class="green">${rows.join("<br>")}</span><br><span class="red">${down.join("<br>")}</span>`;
  };
  option.tooltip = { trigger: "axis", borderColor: "#e06666", padding: [6, 10], axisPointer: rankPointer,
    formatter: (params) => { const k = rankOf(params) - 1; return k >= 0 && k < n ? tipOf(k) : ""; } };
  rankBand(makeChart(element, option));
}

function gapChart(element, { r, list, values, limits }, maxN, gapMax) {
  const n = list.length;
  const option = baseOption("Rank (DGW)", "Gap to the one ahead [m]");
  option.title = fieldTitle(`Gap to the one ahead · ${r.tab}`);
  // legend below the title, then room for the ranks of the limits above the chart
  option.grid = { left: 60, right: 16, top: 66, bottom: 40 };
  const names = FIELD_GAPS.map(([name], i) => (i === 2 ? `over ${gapMax} m` : name));
  option.legend = { ...fieldLegend, data: names };
  Object.assign(option.xAxis, { min: 0.5, max: maxN + 0.5 });
  stepAxis(option.xAxis, 1, false);
  // The balls below the 0 line (short bars stay visible), x axis at the bottom.
  const step = niceStep(gapMax / 5);
  Object.assign(option.yAxis, { min: -step, max: Math.ceil(gapMax / step) * step, interval: step });
  option.yAxis.axisLabel = { fontSize: 10, formatter: (v) => (v < 0 ? "" : String(v)) };
  option.xAxis.axisLine = { onZero: false };
  // One bar series per colour (for the legend), stacked: one bar per rank.
  const classOf = (gap, k) => (gap > gapMax ? 2 : isFavourite(list[k]) ? 1 : 0);
  option.series = FIELD_GAPS.map(([, color], ci) => ({
    name: names[ci], type: "bar", stack: "gap", barWidth: "70%", itemStyle: { color },
    // the black bars: the metres on top
    label: ci === 2 ? { show: true, position: "top", fontSize: 9, color: "#111",
                        formatter: (p) => (p.data.gap ? fmt(p.data.gap) : "") } : undefined,
    data: values.map((v, k) => {
      const gap = k ? round1(values[k - 1] - v) : null;
      return gap === null || classOf(gap, k) !== ci ? { value: [k + 1, null] }
        : { value: [k + 1, Math.min(gap, gapMax)], gap: ci === 2 ? gap : null };
    }),
  }));
  option.series.push(fieldBalls({ r, list }, (j, k) => [k + 1, -step / 2]));
  option.series.push({ type: "line", silent: true, symbol: "none", data: [],
    markLine: { silent: true, symbol: "none", label: { show: false }, lineStyle: { color: "#555", width: 1, type: "solid" },
                data: [{ yAxis: 0 }] } });
  option.series.push(limitMarks(limits));
  const tipOf = (k) => `${fieldHead(r)}<br><b>${k + 1}. ${fieldWho(list[k])}</b> · DGW ${fmt(values[k])} m<br>` +
    (k ? `${fmt(values[k - 1] - values[k])} m behind ${k}. ${fieldWho(list[k - 1])}` : "the best") +
    (k + 1 < n ? `<br>${fmt(values[k] - values[k + 1])} m ahead of ${k + 2}. ${fieldWho(list[k + 1])}` : "");
  option.tooltip = { trigger: "axis", borderColor: "#e06666", padding: [6, 10], axisPointer: rankPointer,
    formatter: (params) => { const k = rankOf(params) - 1; return k >= 0 && k < n ? tipOf(k) : ""; } };
  rankBand(makeChart(element, option));
}

function limitChart(element, { r, list, values, limits }, maxN, needRange) {
  const n = list.length;
  const option = baseOption("Rank (DGW)", "Metres to the limit");
  option.title = fieldTitle(`Metres to the limit · ${r.tab}`);
  option.grid = { left: 60, right: 16, top: 56, bottom: 40 };
  option.legend = fieldLegend;
  Object.assign(option.xAxis, { min: 0.5, max: maxN + 0.5 });
  stepAxis(option.xAxis, 1, false);
  // Whole scale for zooming out; shown at the start: 20 m reserve .. 30 m missing.
  Object.assign(option.yAxis, { min: needRange[0], max: needRange[1], axisLabel: { fontSize: 10, formatter: (v) => (v > 0 ? `+${v}` : `${v}`) } });
  const shown = [Math.max(needRange[0], -20), Math.min(needRange[1], 30)];
  if (shown[0] > needRange[0] || shown[1] < needRange[1]) {
    Object.assign(option.dataZoom[1], { startValue: shown[0], endValue: shown[1] });
  }
  option.series = limits.map(([name, rank, color]) => ({
    name, type: "line", step: "middle", symbol: "none", z: 2, lineStyle: { color, width: 1.8 }, itemStyle: { color },
    markLine: { silent: true, symbol: "none", label: { show: false },
                lineStyle: { color, type: "dashed", width: 1 }, data: [{ xAxis: rank + 0.5 }] },
    data: values.map((v, k) => [k + 1, limitMetres(values, rank, k)]),
  }));
  option.series.push({ type: "line", silent: true, symbol: "none", data: [],
    markLine: { silent: true, symbol: "none", label: { show: false }, lineStyle: { color: "#555", width: 1 },
                data: [{ yAxis: 0 }] } });
  option.series.push(fieldBalls({ r, list }, (j, k) => [k + 1, 0]));
  const tipOf = (k) => `${fieldHead(r)}<br><b>${k + 1}. ${fieldWho(list[k])}</b> · DGW ${fmt(values[k])} m<br>` +
    limits.map(([name, rank]) => {
      const m = limitMetres(values, rank, k);
      return k < rank ? `${name}: in, ${fmt(-m)} m reserve on ${rank + 1}. ${fieldWho(list[rank])}`
        : `${name}: ${fmt(m)} m missing to ${rank}. ${fieldWho(list[rank - 1])}`;
    }).join("<br>");
  option.tooltip = { trigger: "axis", borderColor: "#e06666", padding: [6, 10], axisPointer: rankPointer,
    formatter: (params) => { const k = rankOf(params) - 1; return k >= 0 && k < n ? tipOf(k) : ""; } };
  rankBand(makeChart(element, option));
}

function distributionChart(element, { r, list, behind, limits }, dgwRange, curve, peak) {
  const option = baseOption("Behind the best (DGW) [m]", "Jumpers per metre");
  option.title = fieldTitle(`DGW distribution · ${r.tab}`);
  option.grid = { left: 60, right: 16, top: 56, bottom: 40 };
  // Labels on whole steps only, none at the 5 m right of the best.
  Object.assign(option.xAxis, { min: dgwRange[0], max: dgwRange[1], interval: dgwRange[2] });
  option.xAxis.axisLabel = { fontSize: 10, showMaxLabel: false };
  option.xAxis.splitLine = { showMaxLine: false };
  const yStep = peak > 2 ? 1 : 0.5;
  // Up to the peak (3.2), labels and grid lines only on whole steps (3.0).
  const yMax = Math.ceil(peak * 10 - 1e-9) / 10;
  Object.assign(option.yAxis, { min: -yStep, max: yMax, interval: yStep });   // below 0: the balls
  option.yAxis.splitLine = { showMaxLine: false };
  option.yAxis.axisTick = { show: false };
  option.yAxis.axisLabel = { fontSize: 10, showMaxLabel: false,
                            formatter: (v) => (v < 0 || Math.abs(v / yStep - Math.round(v / yStep)) > 1e-6 ? "" : fmt(v)) };
  // The limits: dashed between the DGW of rank N and N + 1, the rank on top.
  const limitLines = limits.map(([name, rank, color]) => ({
    xAxis: round1((behind[rank - 1] + behind[rank]) / 2), name,
    lineStyle: { color, type: "dashed", width: 1.2 },
    label: { formatter: String(rank), color, fontSize: 10, fontWeight: 600 } }));
  option.series = [
    { type: "line", silent: true, symbol: "none", smooth: true, z: 2, data: curve,
      lineStyle: { color: "#4a78c2", width: 1.8 }, areaStyle: { color: "rgba(74, 120, 194, 0.18)" },
      markLine: { silent: true, symbol: "none", data: limitLines, label: { position: "end" } } },
    // The jumpers below the curve: favourites (flag) a little above the others.
    fieldBalls({ r, list }, (j, k) => [behind[k], (isFavourite(j) ? -0.35 : -0.7) * yStep]),
  ];
  makeChart(element, option);
}
