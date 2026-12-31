"use strict";
// Event › SJELO: how each jumper did against his SJELO: one chart, the individual competitions below each other. From left to right the jumpers by
// their SJELO before the event (the same list and order for all competitions of the event). A column starts at the SJELO of the jumper and
// ends at the SJELO that belongs to his place in this field: 5th = the 5th best SJELO of the field. Green: better, red: worse.
// One name per jumper at the bottom, with the rank by SJELO before it and his ranks after it; no place in a competition: nothing there. Data: /api/competition/<id>/team (sie/team.py).

const SJELO_UP = "#5aa96a", SJELO_DOWN = "#d9696b", SJELO_HOVER = "#fff4c8";   // --row-hover

// The field of a competition: the jumpers with a place and a SJELO, best SJELO first: { fis, rank, elo, expected, place, reached }.
// rank: in the result list (shown); place: among them, so without those who have no SJELO; the same rank: the same place.
function sjeloField(ranks, elo) {
  const field = Object.entries(ranks).map(([fis, rank]) => ({ fis: Number(fis), rank, elo: elo[fis] })).filter((x) => isNumber(x.elo))
    .sort((a, b) => b.elo - a.elo || a.fis - b.fis);
  field.forEach((x) => { x.expected = 1 + field.filter((y) => y.elo > x.elo).length; });
  field.forEach((x) => {
    x.place = 1 + field.filter((y) => y.rank < x.rank).length;
    x.reached = field[x.place - 1].elo;
  });
  return field;
}

async function renderSjelo(workspace) {
  const comp = state.comp;
  const page = document.createElement("section");
  page.className = "sjelo-page";
  page.innerHTML = '<p class="placeholder">Loading …</p>';
  workspace.append(page);
  let data;
  try {
    data = await teamData(comp);
  } catch (error) {
    if (page.isConnected) page.innerHTML = `<p class="placeholder">${escapeHtml(error.message)}</p>`;
    return;
  }
  if (page.isConnected) drawSjelo(page, workspace, comp, data);   // else: another view opened meanwhile
}

function drawSjelo(page, workspace, comp, data) {
  const fields = Object.entries(data.ranks).map(([codex, ranks]) => ({
    round: comp.rounds.find((r) => r.codex === codex && r.round_type === "W"), ranks, field: sjeloField(ranks, data.elo) }))
    .filter((x) => x.round && x.field.length >= 2);
  if (!fields.length) {
    page.innerHTML = '<p class="placeholder">No individual competition with a result yet.</p>';
    return;
  }
  const people = new Map();   // fis_code -> a jump of him (name, NSA)
  comp.rounds.forEach((r) => r.jumps.forEach((j) => { if (j.fis_code && !people.has(j.fis_code)) people.set(j.fis_code, j); }));
  // the x axis: everybody of all the fields, the weakest on the left
  const elos = new Map(fields.flatMap((x) => x.field.map((y) => [y.fis, y.elo])));
  const order = [...elos.keys()].sort((a, b) => elos.get(a) - elos.get(b) || b - a);
  const values = [...elos.values()];
  const step = Math.max(...values) - Math.min(...values) > 800 ? 200 : 100;
  // the weakest and the best, to full steps with room for the rank below and above
  const range = [Math.floor((Math.min(...values) - 40) / step) * step, Math.ceil((Math.max(...values) + 20) / step) * step, step];
  const missing = new Set(fields.flatMap((x) => Object.keys(x.ranks).filter((fis) => !isNumber(data.elo[fis])))
    .map((fis) => people.get(Number(fis))).filter(Boolean).map(shortName));
  page.innerHTML = '<div class="sjelo-head"><b>Result against the SJELO</b><span class="muted">dot: SJELO before the event' +
    `${data.elo_date ? ` (list of ${longDate(data.elo_date)})` : ""} · column: to the SJELO that belongs to his place in this field ` +
    `(5th = the 5th best SJELO)</span><span class="key"><i style="background:${SJELO_UP}"></i><span>better than expected</span></span>` +
    `<span class="key"><i style="background:${SJELO_DOWN}"></i><span>worse</span></span><span class="muted">below: rank by SJELO · name · rank</span>` +
    `<span class="muted">click a jumper: pick him</span>${missing.size ? `<span class="muted"><span>without SJELO, left out</span>: ${escapeHtml([...missing].join(", "))}</span>` : ""}</div>` +
    '<div class="chart"></div>';
  const element = page.querySelector(".chart");
  element.style.width = `${workspace.clientWidth - 32}px`;
  const names = phone() ? 186 : 200;   // px below the lowest axis
  element.style.height = `${Math.max(names + fields.length * (phone() ? 190 : 210), workspace.clientHeight - page.querySelector(".sjelo-head").offsetHeight - 56)}px`;
  sjeloChart(element, fields, order, people, range, names);
}

// A column per competition: rank by SJELO, rank with the SJELO that belongs to it, difference
function sjeloTip(list, days, jump) {
  const cells = (cell) => list.map((x) => (x ? cell(x) : '<td></td><td class="num muted">–</td>')).join("");
  const row = (label, cell) => `<tr><td>${label}</td>${cells(cell)}</tr>`;
  const elo = list.find(Boolean).elo;
  return `<b data-no-i18n>${escapeHtml(shortName(jump))}</b> <span class="muted" data-no-i18n>${escapeHtml(jump.country || "")}</span>` +
    `<table class="sjelo-tip">${list.length > 1 ? `<tr><td></td>${days.map((d) => `<td colspan="2" class="num muted">${d}</td>`).join("")}</tr>` : ""}` +
    row("SJELO", (x) => `<td class="num">${x.expected}.</td><td class="num"><b>${elo}</b></td>`) +
    row("Rank", (x) => `<td class="num">${x.rank}.</td><td class="num"><b>${x.reached}</b></td>`) +
    (list.some((x) => x && x.place !== x.rank) ? row("of those with SJELO", (x) => `<td class="num muted">${x.place}.</td><td></td>`) : "") +
    row("Difference", (x) => {
      const places = x.expected - x.place, points = x.reached - x.elo;
      return `<td class="num">${places > 0 ? "▲" : places < 0 ? "▼" : ""}${Math.abs(places)}</td>` +
        `<td class="num"><b style="color:${points > 0 ? SJELO_UP : points < 0 ? SJELO_DOWN : "inherit"}">${points > 0 ? "+" : points < 0 ? "−" : ""}${Math.abs(points)}</b></td>`;
    }) + "</table>";
}

function sjeloChart(element, fields, order, people, [min, max, step], below) {
  const maps = fields.map((x) => new Map(x.field.map((y) => [y.fis, y])));
  const days = teamDays(fields.map((x) => x.round));
  const small = phone(), count = fields.length;
  const left = small ? 40 : 46, right = 12, top = 26, gap = 30;
  const grids = () => {
    const height = Math.max(60, (element.clientHeight - top - below - (count - 1) * gap) / count);
    // the last one, empty, over the names: the pointer and its yellow column there too
    return [...fields.map((_, n) => ({ left, right, top: top + n * (height + gap), height })), { left, right, top: element.clientHeight - below, height: below }];
  };
  const slot = (parseFloat(element.style.width) - left - right) / order.length;
  const own = (fis) => isFavourite(people.get(fis));
  // narrow: only the names of the own jumpers and the picked ones (these first), none over another
  const narrow = () => {
    const places = order.map((fis, i) => [fis, i]).filter(([fis]) => own(fis) || state.teamHighlight.has(fis))
      .sort(([a], [b]) => state.teamHighlight.has(b) - state.teamHighlight.has(a));
    return places.reduce((kept, [, i]) => ([...kept].some((k) => Math.abs(k - i) * slot < 11) ? kept : kept.add(i)), new Set());
  };
  // «25. [flag] SIEBER M. 19./15.»: the rank by SJELO (in the last competition with a place), then his ranks
  const nameOf = (fis, on) => {
    const list = maps.map((m) => m.get(fis)), name = shortName(people.get(fis)), nsa = people.get(fis).country;
    const style = (key) => (on(fis) ? key : "pale");
    return `{${style("expected")}|${list.filter(Boolean).pop().expected}. }${state.flags.has(nsa) ? `{${on(fis) ? "f" : "p"}${nsa}|}` : ""}` +
      `{${style(own(fis) ? "own" : "name")}| ${name.length > 16 ? `${name.slice(0, 15)}…` : name}}` +
      `{${style("rank")}| ${list.map((x) => (x ? `${x.rank}.` : "–")).join("/")}}`;
  };
  const flags = Object.fromEntries([...new Set(order.map((fis) => people.get(fis).country))].filter((nsa) => state.flags.has(nsa))
    .flatMap((nsa) => [[`f${nsa}`, flagRich(nsa)], [`p${nsa}`, { ...flagRich(nsa), borderWidth: 0, opacity: 0.25 }]]));   // f: shown, p: pale (with a border ECharts fades only that)
  const labels = (on, shown = narrow()) => ({ rotate: 90, interval: 0, margin: 6, formatter: (_, i) => (slot < 11 && !shown.has(i) ? "" : nameOf(order[i], on)),
    rich: { ...flags, name: { fontSize: 11, color: "#333" }, own: { fontSize: 11, fontWeight: 700, color: "#d01818" }, rank: { fontSize: 11, fontWeight: 700, color: "#333" },
      expected: { fontSize: 11, color: "#999" }, pale: { fontSize: 11, color: "#cfcfd4" } } });
  const xAxes = (on) => fields.map((_, n) => ({ id: `x${n}`, axisLabel: n === count - 1 ? labels(on) : { show: false } }));
  const column = (params, api) => {
    const [x, y1] = api.coord([api.value(0), api.value(1)]);
    const y2 = api.coord([api.value(0), api.value(2)])[1];
    const across = api.size([1, 0])[0];
    const wide = Math.max(2, Math.min(22, across * 0.66));
    const points = api.value(2) - api.value(1), better = points >= 0, opacity = api.value(3);
    const bar = { type: "rect", shape: { x: x - wide / 2, y: Math.min(y1, y2), width: wide, height: Math.abs(y2 - y1) },
      style: { fill: better ? SJELO_UP : SJELO_DOWN, opacity } };
    if (across < 16) return bar;
    const away = Math.abs(y2 - y1) < 4 ? 6 : 3;   // not on the dot
    return { type: "group", children: [bar, { type: "text", style: { text: `${points < 0 ? "−" : ""}${Math.abs(points)}`, x, y: better ? y2 - away : y2 + away,
      align: "center", verticalAlign: better ? "bottom" : "top", fontSize: across < 24 ? 9 : 10, fill: "#444", opacity } }] };
  };
  const series = (on) => fields.flatMap((_, n) => {
    const placed = order.map((fis, i) => [fis, i, maps[n].get(fis)]).filter(([, , x]) => x);
    return [{ id: `columns${n}`, data: placed.map(([fis, i, x]) => [i, x.elo, x.reached, on(fis) ? 1 : 0.18]) },
      { id: `dots${n}`, data: placed.map(([fis, i, x]) => ({ value: [i, x.elo], itemStyle: { opacity: on(fis) ? 1 : 0.2 } })) }];
  });
  const all = (fis) => !state.teamHighlight.size || state.teamHighlight.has(fis);
  const kinds = { columns: { type: "custom", renderItem: column, encode: { x: 0, y: [1, 2] }, clip: false, z: 3 },
    dots: { type: "scatter", symbolSize: Math.max(3, Math.min(6, slot * 0.4)), itemStyle: { color: "#222" }, z: 4 } };
  const titles = () => grids().slice(0, count).map((g, n) => ({ id: `day${n}`, left: left - 4, top: g.top - 22, text: `${weekdayDate(fields[n].round.date)} · ${String(fields[n].round.codex).slice(-4)}`,
    textStyle: { fontSize: 12, fontWeight: 600, color: "#333" } }));
  const chart = makeChart(element, {
    animation: false, grid: grids(), title: titles(),
    axisPointer: { link: [{ xAxisIndex: "all" }] },
    tooltip: { trigger: "axis", padding: [6, 10], axisPointer: { type: "shadow", z: 0, shadowStyle: { color: SJELO_HOVER, opacity: 1 } }, formatter: (items) => {
      const fis = items.length ? order[items[0].value[0]] : null;
      return fis ? sjeloTip(maps.map((m) => m.get(fis)), days, people.get(fis)) : "";
    } },
    xAxis: xAxes(all).map((x, n) => ({ ...x, gridIndex: n, type: "category", data: order.map(String), axisTick: { show: false }, z: 2 }))
      .concat({ id: "names", gridIndex: count, type: "category", data: order.map(String), show: false }),
    yAxis: fields.map((_, n) => ({ gridIndex: n, type: "value", min, max, interval: step, axisLabel: { fontSize: 11, formatter: (v) => String(v) },
      splitLine: { lineStyle: { color: "#e6e6ea" } } })).concat({ gridIndex: count, type: "value", min: 0, max: 1, show: false }),
    toolbox: { right: 4, top: 0, itemSize: 12, feature: { saveAsImage: { title: "Save as PNG" } } },
    series: series(all).map((x, i) => ({ ...kinds[i % 2 ? "dots" : "columns"], ...x, xAxisIndex: i >> 1, yAxisIndex: i >> 1 }))
      .concat({ id: "names", type: "scatter", silent: true, symbolSize: 0, xAxisIndex: count, yAxisIndex: count, data: order.map((_, i) => [i, 0.5]) }),
  });
  rowSelect(chart, (on) => chart.setOption({ xAxis: xAxes(on), series: series(on) }), (x, y) => {
    // touch: the names only, a tap on a column shows the tooltip
    if (y < (touchUi() ? chart.getHeight() - below : top) || x < left || x > chart.getWidth() - right) return null;
    return order[chart.convertFromPixel({ xAxisIndex: 0 }, x)] ?? null;
  });
  // the full window: the heights again
  new ResizeObserver(() => requestAnimationFrame(() => { if (!chart.isDisposed()) chart.setOption({ grid: grids(), title: titles() }); })).observe(element);
}
