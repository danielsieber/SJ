"use strict";
// Experiment: three other views of the distances (tabs D1, D2, D3), each with
// the zones of the hill in the background (K-(HS-K)..K blue, K..HS light red,
// beyond HS red). Loaded before app.js; uses its helpers when a tab is drawn.
//
//   D1  Rounds compared: every jump as a dot (placed by wind), box = middle half,
//       whiskers = 10 % .. 90 %, thick line = median; share beyond K and HS.
//   D2  Jumper over the rounds: one row per jumper, a dot per round (filled =
//       competition round), grey line = spread, best mean on top.
//   P1  Like D1 with the round points, dots of a round placed by the wind.
//   DGW1 Like P1 with the DGW.
//   Density  How close together the jumpers were per round, four views 2 x 2.
//   D3  Ranking per round: bar = distance in the colour of its zone, black tick
//       = DGW (distance corrected for gate and wind): tick right of the bar =
//       the conditions were against him, left = they helped.

const DISTANCE_VIEWS = { D1: renderDistanceV1, D2: renderDistanceV2, D3: renderDistanceV3,
                         P1: renderPointsCompared, DGW1: renderDgwCompared, Density: renderDensity };
const ROUND_COLORS = ["#4e79a7", "#f28e2b", "#59a14f", "#e15759", "#76b7b2",
                      "#edc948", "#b07aa1", "#ff9da7", "#9c755f", "#5f6b7a"];
// Thin line joining the jumps of a jumper of a favourite NSA: one colour per NSA
// in the order of the gate colours: 1st NSA brown, 2nd red, 3rd orange …
const favLineColor = (nsa) => {
  const i = Math.max(0, [...state.favNsas].sort().indexOf(nsa));
  return GATE_COLORS[(i + 1) % GATE_COLORS.length];
};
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
  if (distance >= k - (hs - k)) return "k";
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
  element.innerHTML = (k && hs
    ? band("#e4efff", `${k - (hs - k)}–${k} m (to K)`) + band("#fde3e3", `${k}–${hs} m (K to HS)`) +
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
const windLegend = () => "<span>&uarr; headwind &middot; &darr; tailwind</span>" +
  [...state.favNsas].sort().map((nsa) => `<span><i class="line solid" style="border-top:2px solid ${favLineColor(nsa)}"></i>` +
    `${escapeHtml(nsa)}: jumps of a jumper joined</span>`).join("");

function renderDistanceV1(workspace) {
  const { k, hs } = state.comp.hill || {};
  renderCompared(workspace, {
    value: (j) => j.distance, axis: "Distance [m]", step: 5, empty: "No distances in the rounds shown.",
    title: "Distance: rounds compared",
    subtitle: "each dot a jump · in a round: up = more headwind, down = more tailwind (per round, no scale) · " +
      "left: median, share of jumps at least K and at least HS",
    stats: (d) => `Med ${fmt(quantile(d, 0.5))} m` +
      (k && hs ? ` · ≥K ${share(d, (v) => v >= k)} % · ≥HS ${share(d, (v) => v >= hs)} %` : ""),
    legend: () => zoneLegend(workspace, BOX_LEGEND + windLegend()), bands: true,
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
    legend: () => plainLegend(workspace, BOX_LEGEND + windLegend()), bands: false,
  });
}

function renderPointsCompared(workspace) {
  renderCompared(workspace, {
    value: (j) => j.rpts, axis: "Round points", step: 10, empty: "No round points in the rounds shown.",
    title: "Round points: rounds compared",
    subtitle: "each dot a jump · in a round: up = more headwind, down = more tailwind (per round, no scale)",
    stats: (d) => `Med ${fmt(quantile(d, 0.5))} · best ${fmt(d[d.length - 1])}`,
    legend: () => plainLegend(workspace, BOX_LEGEND + windLegend()),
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
  cfg.legend();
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
  const favLines = new Map();   // fis_code -> { color, points: [[value, y], ...] round by round }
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
        if (!favLines.has(j.fis_code)) favLines.set(j.fis_code, { color: favLineColor(j.country), points: [] });
        favLines.get(j.fis_code).points.push(item.value);
      }
    }
    series.push({ type: "scatter", z: 3, data: items });
    const d = list.map(cfg.value);
    boxes.push([i, quantile(d, 0.25), quantile(d, 0.5), quantile(d, 0.75), quantile(d, 0.1), quantile(d, 0.9)]);
  });
  for (const [fis, line] of favLines) {
    if (line.points.length > 1) {
      series.push({ type: "line", z: 2, symbol: "none", data: line.points, fis, triggerLineEvent: true,
                    tooltip: { show: false }, lineStyle: { color: line.color, width: 1.2, opacity: 0.9 } });
    }
  }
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
  if (cfg.bands) series.push(distanceBands("x", [min, max]));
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
    const fis = (params.data && params.data.jump && params.data.jump.fis_code) ?? (series[params.seriesIndex] || {}).fis;
    const line = fis === undefined ? null : favLines.get(fis);
    if (!line || chart.isDisposed()) return;
    const px = line.points.map((v) => chart.convertToPixel({ gridIndex: 0 }, v));
    overlay = new echarts.graphic.Group({ silent: true });
    if (px.length > 1) {
      overlay.add(new echarts.graphic.Polyline({ silent: true, z: 100, shape: { points: px },
        style: { stroke: line.color, lineWidth: 3.5, fill: null } }));
    }
    px.forEach(([x, y]) => overlay.add(new echarts.graphic.Circle({ silent: true, z: 101,
      shape: { cx: x, cy: y, r: 9 }, style: { fill: null, stroke: line.color, lineWidth: 2.5 } })));
    zr.add(overlay);
  });
  chart.on("mouseout", off);
  chart.on("globalout", off);
  chart.on("datazoom", off);
}

// ---------- V2: jumper over the rounds ----------
function renderDistanceV2(workspace) {
  const rounds = distanceRounds();
  if (!rounds.length) { noDistances(workspace); return; }
  const jumpers = new Map();
  rounds.forEach((r, ri) => withDistance(r).forEach((j) => {
    if (!jumpers.has(j.fis_code)) jumpers.set(j.fis_code, { jump: j, entries: [] });
    jumpers.get(j.fis_code).entries.push({ round: r, ri, jump: j });
  }));
  const mean = (p) => p.entries.reduce((s, e) => s + e.jump.distance, 0) / p.entries.length;
  const people = [...jumpers.values()].sort((a, b) => mean(b) - mean(a));
  people.forEach((p) => { p.mean = mean(p); });
  zoneLegend(workspace, '<span>filled = competition round, ring = training, trial, qualification</span>' +
    '<span><i class="line solid" style="border-top:3px solid #b5b5bd"></i>shortest to longest</span>' +
    '<span><i class="line solid" style="border-top:2px solid #222;width:2px"></i>mean</span>' +
    '<span>click a round in the legend to hide it</span>');
  const rowPx = 19;
  const element = viewSection(workspace, "Distance: jumper over the rounds",
    `${people.length} jumpers · sorted by the mean distance of the rounds shown`, people.length * rowPx + 90);
  const all = people.flatMap((p) => p.entries.map((e) => e.jump.distance));
  const [min, max] = stepRange(all, 5);

  const option = baseOption("Distance [m]", "");
  option.grid = { left: 170, right: 24, top: 78, bottom: 40 };
  Object.assign(option.xAxis, { min, max, position: "top", name: "" });
  stepAxis(option.xAxis, 5, false);
  const label = (p, i) => {
    const text = `${i + 1}. ${shortName(p.jump)} ${p.jump.country || ""}`;
    return isFavourite(p.jump) ? `{f|${text}}` : text;
  };
  Object.assign(option.yAxis, {
    min: -0.5, max: people.length - 0.5, inverse: true, name: "",
    axisTick: { show: false }, axisLine: { show: false },
    splitLine: { show: true, lineStyle: { color: "#f0f0f3" } },
    axisLabel: { formatter: (v) => (Number.isInteger(v) && people[v] ? label(people[v], v) : ""), fontSize: 11,
                 rich: { f: { color: FAVOURITE, fontWeight: 700, fontSize: 11 } } },
    minInterval: 1, maxInterval: 1,
  });
  option.legend = { top: 4, left: 170, right: 60, itemWidth: 12, itemHeight: 10, textStyle: { fontSize: 11 },
                    data: rounds.map((r) => `${r.tab} ${r.label}`) };
  const spread = people.map((p, i) => {
    const d = p.entries.map((e) => e.jump.distance);
    return [i, Math.min(...d), Math.max(...d), p.mean];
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
  rounds.forEach((r, ri) => {
    const color = ROUND_COLORS[ri % ROUND_COLORS.length];
    const filled = r.round_type === "W";
    option.series.push({
      name: `${r.tab} ${r.label}`, type: "scatter", z: 3, symbolSize: 10,
      symbol: filled ? "circle" : "emptyCircle",
      itemStyle: { color, borderColor: filled ? "#333" : color, borderWidth: filled ? 0.6 : 2 },
      data: people.flatMap((p, i) => p.entries.filter((e) => e.ri === ri)
        .map((e) => ({ value: [e.jump.distance, i], jump: e.jump, round: r, tip: roundTip(e.jump, r) }))),
    });
  });
  option.series.push(distanceBands("x", [min, max]));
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

// ---------- V3: ranking per round ----------
function renderDistanceV3(workspace) {
  const rounds = distanceRounds();
  if (!rounds.length) { noDistances(workspace); return; }
  const colorBox = (zone, text) => `<span><i class="band" style="background:${ZONE_COLORS[zone]}"></i>${text}</span>`;
  zoneLegend(workspace, '<span class="legend-gap"></span>' + colorBox("k", "landed to K") + colorBox("hs", "K to HS") +
    colorBox("beyond", "beyond HS") + colorBox("short", "short") +
    '<span><i class="line solid" style="border-top:0;border-left:2px solid #111;height:11px;width:0"></i>' +
    'DGW: right of the bar = conditions against him, left = they helped</span>');
  const all = rounds.flatMap(withDistance);
  let [min, max] = stepRange([...all.map((j) => j.distance), ...all.map((j) => j.dgw)], 5);
  const { k, hs } = state.comp.hill || {};
  if (k && hs) min = Math.max(min, Math.floor((k - (hs - k)) / 5) * 5 - 10);   // very short jumps: label only
  const section = document.createElement("section");
  section.className = "round-row";
  section.innerHTML = '<div class="round-title">Distance: ranking per round' +
    '<span>bar = distance, colour = zone · black tick = DGW (distance corrected for gate and wind)</span></div>' +
    '<div class="charts wrap"></div>';
  workspace.append(section);
  const box = section.querySelector(".charts");
  const linked = [];   // the charts of the rounds: hover on a jumper marks him in all of them
  const width = Math.max(420, Math.floor((workspace.clientWidth - 32 - 2 * 10) / 3));
  for (const r of rounds) {
    const list = withDistance(r).sort((a, b) => b.distance - a.distance || (b.dgw ?? 0) - (a.dgw ?? 0));
    const element = document.createElement("div");
    element.className = "chart";
    element.style.width = `${width}px`;
    element.style.height = `${list.length * 15 + 80}px`;
    box.append(element);
    const option = baseOption("Distance [m]", "");
    option.title = { text: `${r.tab} ${r.label}`, left: 8, top: 4, textStyle: { fontSize: 13, fontWeight: 600 } };
    option.grid = { left: 128, right: 40, top: 46, bottom: 16 };
    Object.assign(option.xAxis, { min, max, position: "top", name: "" });
    stepAxis(option.xAxis, 5, false);
    option.yAxis = {
      type: "category", inverse: true, data: list.map((j, i) => `${i + 1}. ${shortName(j)}`),
      axisTick: { show: false }, axisLine: { show: false },
      axisLabel: { fontSize: 10, interval: 0,
                   formatter: (text, i) => (isFavourite(list[i]) ? `{f|${text}}` : text),
                   rich: { f: { color: FAVOURITE, fontWeight: 700, fontSize: 10 } } },
    };
    option.dataZoom = [{ type: "inside", xAxisIndex: 0, filterMode: "none" }];
    option.series = [
      { type: "bar", barWidth: "45%", z: 2,
        label: { show: true, position: "right", fontSize: 9, color: "#444", formatter: (p) => fmt(p.value) },
        data: list.map((j) => ({ value: j.distance, jump: j, round: r, tip: roundTip(j, r),
                                 itemStyle: { color: ZONE_COLORS[zoneOf(j.distance)] } })) },
      { type: "scatter", z: 4, symbol: "rect", symbolSize: [2.5, 11],
        itemStyle: { color: "#111" },
        data: list.map((j, i) => (j.dgw === null || j.dgw === undefined ? null
          : { value: [j.dgw, i], jump: j, round: r, tip: roundTip(j, r) })).filter(Boolean) },
      distanceBands("x", [min, max]),
    ];
    const chart = makeChart(element, option);
    const entry = { list, show: null };
    entry.show = rowHover(chart, list.length, (row) => {
      const fis = row === null ? null : list[row].fis_code;
      linked.forEach((e) => e.show(fis === null ? null : e.list.findIndex((j) => j.fis_code === fis)));   // -1: none
    });
    linked.push(entry);
  }
}

// ---------- Density: how close together the jumpers were, per round ----------
// Four views of the DGW (distance corrected for gate and wind), 2 x 2:
//   top left      Places for a few metres (one round, chosen above the chart):
//                 per rank how many places the jumper would have won with 2, 5
//                 or 10 m more (green, up) or lost with as much less (red,
//                 down); the jumpers as balls on the 0 line; hover: yellow
//                 band on the rank and whom he would have reached.
//   top right     DGW bands per round lying, right-aligned on the best (0 m),
//                 behind him to the left, in the colours of DGW3 (top 3, tens).
//   bottom left   Behind the best by rank: one line per round in the colour
//                 code (1st round brown, 2nd red …); favourite NSA: flag.
//   bottom right  Jumpers close to the best, lying and right-aligned like top
//                 right: within 2 m right, then 2-5 m, 5-10 m (green) and
//                 10-15, 15-20, 20-25 m (blue) to the left.
const DENSITY_NEAR = [[20, 25, "#c0d3ef"], [15, 20, "#85a9dd"], [10, 15, "#4a78c2"],
                      [5, 10, "#b6e0c4"], [2, 5, "#79c095"], [0, 2, "#3f9a6b"]];
const DENSITY_METRES = [[2, "#a8dcb9", "#f3a5a0"], [5, "#4fae7a", "#e0605a"], [10, "#1f6f45", "#a8231d"]];

function renderDensity(workspace) {
  const rounds = state.comp.rounds.filter((r) => !state.hiddenRounds.has(r.tab)
    && jumpedOf(r).some((j) => j.dgw !== null && j.dgw !== undefined));
  if (!rounds.length) {
    workspace.innerHTML = '<p class="placeholder">No DGW in the rounds shown.</p>';
    return;
  }
  // The jumps of a round with a DGW, best first.
  const ranked = (r) => jumpedOf(r).filter((j) => j.dgw !== null && j.dgw !== undefined)
    .sort((a, b) => b.dgw - a.dgw);
  const dgws = (r) => ranked(r).map((j) => j.dgw);
  if (!rounds.some((r) => r.tab === state.densityRound)) state.densityRound = rounds[rounds.length - 1].tab;
  const chosen = rounds.find((r) => r.tab === state.densityRound);

  const section = document.createElement("section");
  section.className = "round-row";
  section.innerHTML = '<div class="round-title">Density of the rounds' +
    '<span>DGW (distance corrected for gate and wind) · the closer together, the denser</span></div>' +
    '<div class="density-grid">' +
    '<div><div class="density-head">' + rounds.map((r) =>
      `<button class="${r === chosen ? "on" : ""}" data-tab="${r.tab}" title="${escapeHtml(r.label)}">${r.tab}</button>`)
      .join("") + '</div><div class="chart"></div></div>' +
    '<div><div class="density-head"></div><div class="chart"></div></div>'.repeat(3) + "</div>";
  workspace.append(section);
  section.querySelectorAll(".density-head button").forEach((b) => b.addEventListener("click", () => {
    state.densityRound = b.dataset.tab;
    renderWorkspace();
  }));
  const [c4, c3, c1, c2] = section.querySelectorAll(".chart");
  const width = `${Math.max(420, Math.floor((workspace.clientWidth - 32 - 10) / 2))}px`;
  const height = `${Math.max(300, Math.floor((workspace.clientHeight - TITLE_HEIGHT - 2 * 30 - 30) / 2))}px`;
  [c1, c2, c3, c4].forEach((c) => { c.style.width = width; c.style.height = height; });
  const roundColor = (i) => GATE_COLORS[(i + 1) % GATE_COLORS.length];
  const visible = (color) => (color === "#ffffff" ? "#b0b0b8" : color);
  const title = (text) => ({ text, left: 8, top: 4, textStyle: { fontSize: 13, fontWeight: 600 } });
  const legend = { top: 26, left: 60, right: 16, itemWidth: 14, itemHeight: 8, textStyle: { fontSize: 11 } };
  const head = (r) => `<b>${r.tab} ${escapeHtml(r.label)}</b>`;
  const who = (j) => `${escapeHtml(j.name_pdf || "")} ${escapeHtml(j.country || "")}`;
  const lyingRounds = { type: "category", inverse: true, data: rounds.map((r) => r.tab),
                        axisTick: { show: false }, axisLabel: { fontSize: 11, fontWeight: 600 } };

  // ----- top left: places for a few metres, one round -----
  const list = ranked(chosen);
  const values = list.map((j) => j.dgw);
  const n = list.length;
  // With +m: new rank 1 + others above v + m; with -m: 1 + others above v - m.
  const moves = list.map((j, k) => DENSITY_METRES.map(([m]) => {
    const others = values.filter((_, i) => i !== k);
    const up = 1 + others.filter((o) => o > j.dgw + m).length;
    const down = 1 + others.filter((o) => o > j.dgw - m).length;
    return { m, up, down, won: Math.max(0, k + 1 - up), lost: Math.max(0, down - (k + 1)) };
  }));
  const o4 = baseOption("Rank (DGW)", "Places");
  o4.title = title(`Places for a few metres · ${chosen.tab} ${chosen.label}`);
  o4.grid = { left: 60, right: 16, top: 56, bottom: 40 };
  o4.legend = legend;
  Object.assign(o4.xAxis, { min: 0.5, max: n + 0.5 });
  stepAxis(o4.xAxis, 1, false);
  o4.yAxis.minInterval = 1;
  o4.series = [];
  DENSITY_METRES.forEach(([m, green, red], mi) => {
    o4.series.push({ name: `+${m} m`, type: "line", step: "middle", symbol: "none", z: 2,
      lineStyle: { color: green, width: 1.8 }, itemStyle: { color: green },
      data: moves.map((mv, k) => [k + 1, mv[mi].won]) });
    o4.series.push({ name: `−${m} m`, type: "line", step: "middle", symbol: "none", z: 2,
      lineStyle: { color: red, width: 1.8 }, itemStyle: { color: red },
      data: moves.map((mv, k) => [k + 1, -mv[mi].lost]) });
  });
  o4.series.push({ type: "scatter", z: 4, data: list.map((j, k) => {
    const item = point(j, chosen, [k + 1, 0]);
    item.label = undefined;
    item.symbolSize = hasFlag(j) ? 12 : 9;
    return item;
  }) });
  // Hover anywhere on a rank: yellow band (axis pointer one rank wide), tooltip
  // with the jumper and whom he would have reached or fallen behind.
  const tipOf = (k) => {
    const j = list[k];
    const rows = moves[k].map(({ m, up, won }) => (won
      ? `+${m} m: ${up}. (+${won}) · reaches ${who(list[up - 1])}` : `+${m} m: no place won`));
    const down = moves[k].map(({ m, down: d, lost }) => (lost
      ? `−${m} m: ${d}. (−${lost}) · behind ${who(list[d - 1])}` : `−${m} m: no place lost`));
    return `${head(chosen)}<br><b>${k + 1}. ${who(j)}</b> · DGW ${fmt(j.dgw)} m<br>` +
      `<span class="green">${rows.join("<br>")}</span><br><span class="red">${down.join("<br>")}</span>`;
  };
  o4.tooltip = { trigger: "axis", borderColor: "#e06666", padding: [6, 10],
    axisPointer: { type: "line", snap: true, lineStyle: { color: "rgba(255, 205, 40, 0.45)", width: 10 } },
    formatter: (params) => {
      const p = params.find((q) => q.value && q.value[0] !== undefined) || params[0];
      const k = Math.round(p.value[0]) - 1;
      return k >= 0 && k < n ? tipOf(k) : "";
    } };
  const chart4 = makeChart(c4, o4);
  const band = () => {   // the yellow band as wide as one rank (also after a zoom)
    if (chart4.isDisposed()) return;
    const [a] = chart4.convertToPixel({ gridIndex: 0 }, [1, 0]);
    const [b] = chart4.convertToPixel({ gridIndex: 0 }, [2, 0]);
    chart4.setOption({ tooltip: { axisPointer: { lineStyle: { width: Math.max(2, Math.abs(b - a)) } } } });
  };
  band();
  chart4.on("datazoom", band);
  new ResizeObserver(() => requestAnimationFrame(band)).observe(c4);

  // ----- top right: DGW bands lying, right-aligned on the best (0), behind him to the left -----
  const o3 = baseOption("Behind the best (DGW) [m]", "");
  o3.title = title("DGW of the ranks");
  o3.grid = { left: 60, right: 24, top: 56, bottom: 40 };
  o3.legend = { ...legend, data: DGW_BANDS.map(([name]) => name) };
  o3.yAxis = lyingRounds;
  o3.dataZoom = [{ type: "inside", xAxisIndex: 0, filterMode: "none" }];
  // Metres behind the best, shifted by «shift» so all values are >= 0 (bars
  // stack only from 0 upwards); the axis is labelled -50 m … 0 all the same.
  const bests = rounds.map((r) => dgws(r)[0]);
  const behind = rounds.map((r, i) => dgws(r).map((v) => v - bests[i]));
  const shift = -Math.floor(Math.min(...behind.flat()) / 10) * 10;
  Object.assign(o3.xAxis, { min: 0, max: shift, interval: 10 });
  o3.xAxis.axisLabel = { fontSize: 10, formatter: (v) => (v === shift ? "0" : `${round1(v - shift)} m`) };
  o3.series = dgwBandSeries(behind.map((list) => list.map((v) => round1(v + shift))), rounds.map((r) => r.tab),
    "60%", (v, slot) => `DGW ${fmt(v - shift + bests[slot])} m (${fmt(v - shift)} m)`);
  makeChart(c3, o3);

  // ----- bottom left: behind the best by rank -----
  const o1 = baseOption("Rank (DGW)", "Behind the best [m]");
  o1.title = title("Behind the best by rank");
  o1.grid = { left: 60, right: 16, top: 56, bottom: 40 };
  o1.legend = legend;
  const maxN = Math.max(...rounds.map((r) => ranked(r).length));
  Object.assign(o1.xAxis, { min: 1, max: Math.max(2, maxN) });
  stepAxis(o1.xAxis, 1, false);
  o1.yAxis.inverse = true;
  o1.yAxis.min = 0;
  o1.series = rounds.map((r, i) => {
    const jumps = ranked(r);
    const color = visible(roundColor(i));
    return { name: r.tab, type: "line", showSymbol: true, z: 3,
      lineStyle: { width: 1.6, color }, itemStyle: { color, borderColor: "#333", borderWidth: 0.5 },
      data: jumps.map((j, k) => {
        const item = { value: [k + 1, round1(jumps[0].dgw - j.dgw)], symbol: "circle", symbolSize: 4,
          tip: `${head(r)}<br>${k + 1}. ${who(j)}<br>DGW ${fmt(j.dgw)} m · ${fmt(jumps[0].dgw - j.dgw)} m behind the best` };
        if (isFavourite(j)) {   // favourite NSA: the flag (or a red ball), a little larger
          Object.assign(item, state.flags.has(j.country)
            ? { symbol: `image:///flags/${j.country}.svg`, symbolSize: 12 }
            : { symbolSize: 10, itemStyle: { color: sphere(FAVOURITE) } });
        }
        return item;
      }) };
  });
  makeChart(c1, o1);

  // ----- bottom right: jumpers close to the best, lying, the closest right -----
  const o2 = baseOption("Jumpers", "");
  o2.title = title("Jumpers close to the best");
  o2.grid = { left: 60, right: 24, top: 56, bottom: 40 };
  o2.legend = legend;
  o2.yAxis = lyingRounds;
  o2.xAxis.inverse = true;   // right-aligned: 0 right, the bars grow to the left
  o2.xAxis.minInterval = 1;
  o2.dataZoom = [];
  o2.series = [...DENSITY_NEAR].reverse().map(([from, to, c]) => ({   // within 2 m first = right
    name: from ? `${from}–${to} m` : `within ${to} m`, type: "bar", stack: "near", barWidth: "60%",
    itemStyle: { color: c, borderColor: "#fff", borderWidth: 1 },
    label: { show: true, fontSize: 10, color: "#222", formatter: (p) => (p.value ? p.value : "") },
    data: rounds.map((r) => {
      const behind = dgws(r).map((v, i, l) => l[0] - v);
      const count = behind.filter((b) => (from ? b > from : true) && b <= to).length;
      const total = behind.filter((b) => b <= to).length;
      return { value: count, tip: `${head(r)}<br>${count} jumpers ${from ? `${from}–${to} m` : `within ${to} m`} ` +
        `behind the best<br>${total} of ${behind.length} within ${to} m (best DGW ${fmt(dgws(r)[0])} m)` };
    }),
  }));
  makeChart(c2, o2);
}
