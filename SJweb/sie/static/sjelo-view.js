"use strict";
// Event › SJELO · Jumpers (renderSjelo) and · Field strength (renderFieldStrength, below); Jumper › SJELO (renderJumperSjelo, at the end).
// Jumpers: how each jumper did against his SJELO: one chart, the individual competitions below each other. From left to right the jumpers by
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

// ---------- SJELO · Field strength: how it comes about ----------
// The best 30 of the start list beside the best 30 of the world, place by place, with the difference of their SJELO; the means, the gap
// and the formula; below the mean the rest of the start list. One competition at a time. Data: /api/ranking?list=golf&part=field (golf.field_detail).
const FIELD_DETAIL = new Map();   // comp_id -> the request
const fieldChoice = { comp: null, codex: null };

async function renderFieldStrength(workspace) {
  const comp = state.comp;
  const page = document.createElement("section");
  page.className = "fs-page";
  page.innerHTML = '<p class="placeholder">Loading …</p>';
  workspace.append(page);
  let data = { events: [] };
  if (["M", "W"].includes(comp.gender)) {
    if (!FIELD_DETAIL.has(comp.comp_id)) FIELD_DETAIL.set(comp.comp_id, getJson(`/api/ranking?gender=${comp.gender}&list=golf&part=field&comp=${comp.comp_id}`));
    try {
      data = await FIELD_DETAIL.get(comp.comp_id);
    } catch (error) {
      FIELD_DETAIL.delete(comp.comp_id);
      if (page.isConnected) page.innerHTML = `<p class="placeholder">${escapeHtml(error.message)}</p>`;
      return;
    }
  }
  if (!page.isConnected) return;   // another view opened meanwhile
  if (!data.events.length) {
    page.innerHTML = '<p class="placeholder">No field strength: only individual competitions of WC, GP, COC, FC and AC with a rated field</p>';
    return;
  }
  if (fieldChoice.comp !== comp.comp_id) Object.assign(fieldChoice, { comp: comp.comp_id, codex: null });
  drawFieldStrength(page, data);
}

function drawFieldStrength(page, data) {
  const e = data.events.find((x) => x.codex === fieldChoice.codex) || data.events[data.events.length - 1];
  const n = e.rated, { scale, decay, active } = data.rules;
  const mean = (list) => list.reduce((sum, x) => sum + x.elo, 0) / n;
  const [own, world] = [mean(e.start_list), mean(e.best)];
  const minus = (v, digits = 1) => `${v < 0 ? "−" : ""}${Math.abs(v).toFixed(digits)}`;
  const favourite = (x) => isFavourite({ fis_code: x.fis, country: x.nsa });
  const who = (x, both) => `<td class="name${both ? " both" : ""}${favourite(x) ? " own" : ""}" data-fis="${x.fis}">${flagIcon(x.nsa)} ${jumperLink(x.fis, escapeHtml(shortName({ name_pdf: x.name })))}</td>` +
    `<td class="num${both ? " both" : ""}" data-fis="${x.fis}">${x.elo === null ? "–" : x.elo.toFixed(0)}</td><td class="num world${both ? " both" : ""}" data-fis="${x.fis}">${x.rank ? `${x.rank}.` : ""}</td>`;
  const rows = e.start_list.map((a, i) => {
    const b = e.best[i];
    return `<tr><td class="num place">${i + 1}.</td>${who(a, a.place <= n)}` +   // place: among the active ones, rank: in the SJELO list
      `<td class="num diff">${minus(Math.round(a.elo) - Math.round(b.elo), 0)}</td>${who(b, b.starts)}</tr>`;
  }).join("");
  // below the mean: the rest of the start list, which does not count
  const others = !e.others.length ? "" : `<tbody class="fs-others"><tr><td></td><td colspan="3" class="name fs-title">The others of the start list (not in the mean)</td><td class="diff"></td><td colspan="3"></td></tr>` +
    e.others.map((x, i) => `<tr><td class="num place">${x.elo === null ? "" : `${n + i + 1}.`}</td>${who(x, false)}<td class="diff"></td><td colspan="3"></td></tr>`).join("") + "</tbody>";
  const head = '<th class="name">Jumper</th><th class="num">SJELO</th><th class="num world" title="Rank in the SJELO list; who is not active has a rank there too, but does not count here">Rank</th>';
  const win = e.strength, points = (rank) => win * decay ** (rank - 1);
  const names = (list) => list.map((x) => `<span data-no-i18n>${x.rank}. ${escapeHtml(shortName({ name_pdf: x.name }))} ${x.elo.toFixed(0)}</span>`).join(", ");
  page.innerHTML = `<div class="sjelo-head"><b>How the field strength comes about</b>` +
    `<div class="ref-toggles">${data.events.map((x) => `<button data-codex="${escapeHtml(x.codex)}" class="${x === e ? "on" : ""}">${weekdayDate(x.date)} · ${escapeHtml(x.codex.slice(-4))} · <b>${x.strength.toFixed(1)} %</b></button>`).join("")}</div>` +
    `<span class="muted">${FIELD_SOURCES[e.source]}</span></div><div class="fs-columns"><table class="fs-table"><thead>` +
    `<tr><th></th><th colspan="3">Best ${n} of the start list</th><th></th><th colspan="3">Best ${n} of the world</th></tr>` +
    `<tr><th class="num"></th>${head}<th class="num">Diff</th>${head}</tr></thead>` +
    `<tbody>${rows}</tbody><tbody class="fs-mean"><tr><td></td><td class="name">Mean</td><td class="num">${own.toFixed(1)}</td><td></td><td class="num diff">${minus(own - world)}</td>` +
    `<td class="name">Mean</td><td class="num">${world.toFixed(1)}</td><td></td></tr></tbody>${others}</table>` +
    `<div class="fs-sum"><h4>Calculation</h4><ol><li><span>Mean SJELO of the best ${n} of the start list</span><b>${own.toFixed(1)}</b></li>` +
    `<li><span>Mean SJELO of the best ${n} of the world</span><b>${world.toFixed(1)}</b></li>` +
    `<li><span>Gap</span> <small data-no-i18n>${own.toFixed(1)} − ${world.toFixed(1)}</small><b>${minus(own - world)}</b></li>` +
    `<li class="result"><span>Field strength</span> <small data-no-i18n>10<sup>${minus(own - world)} / ${scale}</sup></small><b>${e.strength.toFixed(1)} %</b></li></ol>` +
    `<p class="muted">100 %: the best ${n} of the world all start. ${scale} SJELO less: 10 %.</p>` +
    `<h4>SJP points</h4><p><span>Rank 1 gets ${win.toFixed(1)} points, each further rank ${Math.round((1 - decay) * 100)} % less:</span></p>` +
    `<table class="fs-points"><tr>${[1, 2, 3, 10, 20, 30].map((r) => `<th>${r}.</th>`).join("")}</tr><tr>${[1, 2, 3, 10, 20, 30].map((r) => `<td>${Math.round(points(r))}</td>`).join("")}</tr></table>` +
    `<h4>Who counts</h4><ul><li><span>${e.starters} starters</span>, <span>${e.top_in} of them in the world's top ${n}</span> <i class="fs-key"></i></li>` +
    (e.unrated ? `<li>${e.unrated} without SJELO, not counted</li>` : "") +
    `<li>SJELO list of ${longDate(e.elo_date)}, the Sunday before the competition</li>` +
    `<li>World: who jumped a competition or qualification in the ${active} weeks with jumping before, or starts here</li>` +
    (e.absent.length ? `<li><span>As good, but not active:</span> ${names(e.absent)}</li>` : "") + "</ul></div></div>";
  page.querySelectorAll("[data-codex]").forEach((button) => button.addEventListener("click", () => {
    fieldChoice.codex = button.dataset.codex;
    drawFieldStrength(page, data);
  }));
  // pointer on a jumper: yellow in both tables
  const table = page.querySelector(".fs-table");
  const mark = (fis) => table.querySelectorAll("td[data-fis]").forEach((td) => td.classList.toggle("hot", td.dataset.fis === fis));
  table.addEventListener("mouseover", (event) => { const td = event.target.closest("td[data-fis]"); mark(td ? td.dataset.fis : null); });
  table.addEventListener("mouseleave", () => mark(null));
}

// ---------- Jumper › SJELO: the same for one jumper, all his events ----------
// A table like Jumper › Jumps: per event his qualification and competition rounds and, for each individual competition, a row with the final rank. The bar starts at his SJELO
// before the event (dot) and ends at the SJELO that belongs to his rank in that field. Data: /api/jumper/<fis>/sjelo (sie/jumper_sjelo.py).
const JUMPER_SJELO = new Map();   // fis_code -> the request

function loadJumperSjelo(fis) {
  if (!JUMPER_SJELO.has(fis)) {
    JUMPER_SJELO.set(fis, getJson(`/api/jumper/${fis}/sjelo`).catch((error) => { JUMPER_SJELO.delete(fis); throw error; }));
  }
  return JUMPER_SJELO.get(fis);
}

// draw: the table (drawJumperSjelo) or the chart over the time (drawSjeloTime)
async function renderJumperSjelo(workspace, draw) {
  const person = state.jumper.jumper, fis = person.fis_code;
  const section = document.createElement("section");
  section.className = "ranking jumper-sjelo-page";
  section.innerHTML = '<p class="placeholder">Loading …</p>';
  workspace.append(section);
  let data;
  try {
    data = await loadJumperSjelo(fis);
  } catch (error) {
    if (section.isConnected) section.innerHTML = `<p class="placeholder">${escapeHtml(error.message)}</p>`;
    return;
  }
  if (section.isConnected) draw(section, data, workspace);   // else: another view opened meanwhile
}

function drawJumperSjelo(section, { events: known }) {
  const rankOf = JUMPER_COLUMNS.find(([name]) => name === "Rk")[1];   // as in Jumps
  const shown = (r) => !state.hiddenTypes.has(r.round_type);
  const blocks = state.jumper.events.filter(eventShown).map((event) => {
    const own = known[event.comp_id];
    if (!own) return null;
    const rows = [];
    event.rounds.filter(shown).forEach((r) => {
      if (own.rounds[r.round_id]) rows.push({ ...own.rounds[r.round_id], tab: r.tab, label: r.label, round: r.round_id, type: r.round_type, day: r.date || event.date, rank: rankOf({ ...r.jump, round: r }) });
      own.results.filter((x) => x.round_id === r.round_id).forEach((x) =>
        rows.push({ ...x, tab: "", label: `Result ${x.codex.slice(-4)}`, round: r.round_id, type: "result", day: r.date || event.date, rank: `${x.rank}.` }));
    });
    return rows.length ? { event, own, rows } : null;
  }).filter(Boolean);
  if (!blocks.length) {
    section.innerHTML = '<p class="placeholder">No round with a SJELO before the event.</p>';
    return;
  }
  // one scale for all rows: full steps, with room for the number at the end of a bar. A few far off (a bad day in a field with beginners) would
  // squeeze all the others: below the lowest 3 % the bar is cut at the edge (◂, its number beside the dot)
  const reached = blocks.flatMap((b) => b.rows.map((r) => r.reached)).sort((a, b) => a - b);
  const values = [...blocks.map((b) => b.own.elo), ...reached.slice(Math.floor(reached.length * 0.03))];
  const room = (Math.max(...values) - Math.min(...values)) * 0.06 + 20;
  const step = Math.max(...values) - Math.min(...values) > (phone() ? 400 : 1000) ? 200 : 100;
  const min = Math.floor((Math.min(...values) - room) / step) * step, max = Math.ceil((Math.max(...values) + room) / step) * step;
  const at = (v) => `${((v - min) / (max - min) * 100).toFixed(2)}%`;
  const ticks = Array.from({ length: (max - min) / step - 1 }, (_, i) => min + (i + 1) * step);
  const signed = (v) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v)}`;
  const tone = (v) => (v > 0 ? "up" : v < 0 ? "down" : "");
  const bar = (elo, value) => {
    const points = value - elo, cut = value < min, reached = Math.max(min, value), [from, to] = points < 0 ? [reached, elo] : [elo, reached];
    return `<td class="js-bar"><div><i class="${tone(points)}" style="left:${at(from)};width:calc(${at(to)} - ${at(from)})"></i><b style="left:${at(elo)}"></b>` +
      `<span class="${points < 0 && !cut ? "before" : "after"}" style="left:${at(cut ? elo : reached)}" data-no-i18n>${cut ? "◂ " : ""}${signed(points)}</span></div></td>`;
  };
  const line = (b, r, i) => {
    const places = r.expected - r.place, points = r.reached - b.own.elo;
    const next = b.rows[i + 1];
    return `<tr class="${r.type === "result" ? "result" : r.type === "W" ? "comp" : ""}${next && next.day !== r.day ? " day-end" : ""}">` +
      `<td class="js-tab"><a href="#" data-comp="${b.event.comp_id}" data-round="${r.round}">${r.tab || "="}</a></td><td class="js-label">${escapeHtml(r.label)}</td>` +
      `<td class="num">${r.type === "result" ? `<b>${r.rank}</b>` : rankHtml(r.rank, false)}</td><td class="num js-wide" title="Place by SJELO among the ${r.of} who count here">${r.expected}.</td>` +
      `<td class="num ${tone(places)}">${places > 0 ? "▲" : places < 0 ? "▼" : ""}${Math.abs(places)}</td><td class="num js-wide">${r.reached}</td>` +
      `<td class="num ${tone(points)} js-wide"><b>${signed(points)}</b></td>${bar(b.own.elo, r.reached)}</tr>`;
  };
  const columns = 8;
  const gap = `<tr class="gap"><td colspan="${columns}"></td></tr>`;
  const body = blocks.map((b, n) => (n ? gap : "") + `<tr class="event g-${groupOf(b.event)}"><td colspan="${columns}"><div class="event-text">${escapeHtml(b.event.name)}` +
    `<span> · SJELO <b>${b.own.elo}</b> / <b>${b.own.elo_rank}.</b> · list of ${longDate(b.own.elo_date)}</span></div></td></tr>` + b.rows.map((r, i) => line(b, r, i)).join("")).join("") + gap;
  // the sum of the rows shown: the results where there are any (competitions shown), else the rounds
  const all = blocks.flatMap((b) => b.rows.map((r) => ({ type: r.type, points: r.reached - b.own.elo })));
  const results = all.filter((r) => r.type === "result"), counted = results.length ? results : all;
  const mean = Math.round(counted.reduce((sum, r) => sum + r.points, 0) / counted.length);
  const better = counted.filter((r) => r.points > 0).length, worse = counted.filter((r) => r.points < 0).length;
  section.innerHTML = `<div class="sjelo-head"><b><span>Result against the SJELO</span> · <span data-no-i18n>${escapeHtml(jumperName())}</span></b>` +
    `<span class="muted">${results.length ? `${counted.length} competitions` : `${counted.length} rounds`}: ${better} better, ${worse} worse, mean ${signed(mean)}</span>` +
    `<span class="muted">dot: SJELO before the event · bar: to the SJELO that belongs to his rank in this field (5th = the 5th best SJELO)</span>` +
    `<span class="key"><i style="background:${SJELO_UP}"></i><span>better than expected</span></span><span class="key"><i style="background:${SJELO_DOWN}"></i><span>worse</span></span></div>` +
    '<table class="ranking-table jumper-table js-table"><thead><tr><th class="js-tab"></th><th class="js-label">Round</th><th class="num" title="Rank of the round; result: final rank of the competition">Rank</th>' +
    '<th class="num js-wide" title="The place his SJELO stands for in the field of the competition; in the 2nd round also with those who missed it: he beat them in the 1st. Without those disqualified or without a SJELO">Exp.</th>' +
    '<th class="num" title="Places better (▲) or worse (▼) than expected">▲▼</th><th class="num js-wide" title="The SJELO that belongs to his place: 5th = the 5th best SJELO of the field">SJELO</th>' +
    '<th class="num js-wide" title="That SJELO less his own before the event">Diff</th>' +
    `<th class="js-axis"><div>${ticks.map((t) => `<span style="left:${at(t)}" data-no-i18n>${t}</span>`).join("")}</div></th></tr></thead><tbody>${body}</tbody></table>`;
  const table = section.querySelector("table");
  table.style.setProperty("--step", `${100 * step / (max - min)}%`);
  table.addEventListener("click", (event) => {
    const link = event.target.closest("a[data-round]");
    if (!link) return;
    event.preventDefault();
    openRoundResults(Number(link.dataset.comp), Number(link.dataset.round), state.jumper.jumper.fis_code);
  });
}

// Over time: the black line is his SJELO (weekly lists; a list counts from the Monday on), per individual competition a column from the SJELO before the
// event to the one that belongs to his final rank. At first the last 4 months; the band below moves and widens the time.
// Upright lines: the ends of the World Cup periods (after VII stronger). Below the axis place and cup, as soon as they have room.
// form (drawSjeloRank): the same with the ranks: red his rank in the SJELO list, black in SJP52, the column to the rank that «reached» has in the SJELO list
async function drawSjeloRank(section, data, workspace) {
  const form = await loadFormHistory();   // jumper-views.js, shared with the Overview
  if (section.isConnected) drawSjeloTime(section, data, workspace, form || { dates: [], golf: [] });
}

function drawSjeloTime(section, { events, line, periods }, workspace, form = null) {
  const ranks = Boolean(form);
  const ms = (day, add = 0) => Date.parse(`${day}T00:00:00Z`) + add * 864e5;
  const comps = state.jumper.events.filter(eventShown).flatMap((event) => {
    const own = events[event.comp_id];
    return own ? own.results.map((r) => ({ ...r, event, elo: own.elo, from: ranks ? own.elo_rank : own.elo, to: ranks ? r.reached_rank : r.reached, elo_rank: own.elo_rank, day: (event.rounds.find((x) => x.round_id === r.round_id) || {}).date || event.date })) : [];
  }).sort((a, b) => a.day.localeCompare(b.day));
  const rated = line.filter(([, elo]) => elo !== null);
  if (!rated.length) {
    section.innerHTML = '<p class="placeholder">No SJELO yet.</p>';
    return;
  }
  const signed = (v) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v)}`;
  const colour = ranks ? SJELO_COLOR : "#222";   // alone black (the columns are red and green), beside SJP52 red as in every chart
  section.innerHTML = `<div class="sjelo-head"><b><span>${ranks ? "SJELO and SJP52 rank over time" : "SJELO over time"}</span> · <span data-no-i18n>${escapeHtml(jumperName())}</span></b>` +
    (ranks ? `<span class="key"><i style="background:${SJELO_COLOR};height:3px"></i><span>SJELO rank</span></span><span class="key"><i style="background:${SJP_COLOR};height:3px"></i><span>SJP52 rank</span></span>`
      : `<span class="key"><i style="background:#222;height:3px"></i><span>SJELO, weekly</span></span>`) +
    `<span class="key"><i style="background:${SJELO_UP}"></i><span>better than expected</span></span><span class="key"><i style="background:${SJELO_DOWN}"></i><span>worse</span></span>` +
    `<span class="muted">${ranks ? "column per competition: from the SJELO rank before the event to the one that belongs to his final rank" : "column per competition: from the SJELO before the event to the one that belongs to his final rank"}</span><span class="muted">upright lines: end of a World Cup period</span></div><div class="chart"></div>`;
  const element = section.querySelector(".chart");
  element.style.width = `${workspace.clientWidth - 32}px`;
  element.style.height = `${Math.max(phone() ? 460 : 380, workspace.clientHeight - section.querySelector(".sjelo-head").offsetHeight - 40)}px`;
  const now = new Date(), today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const end = Math.max(today, comps.length ? ms(comps[comps.length - 1].day) : 0) + 4 * 864e5;
  const first = ms(rated[0][0], -4), start = Math.max(first, end - 126 * 864e5);
  // a point per day, the last list until today: the line reaches the edges after a zoom and the pointer finds every day
  const daily = (list) => list.flatMap(([day, value], i) => {
    const from = ms(day, 1), to = i + 1 < list.length ? ms(list[i + 1][0]) : Math.max(from, today);
    return Array.from({ length: Math.round((to - from) / 864e5) + 1 }, (_, n) => [from + n * 864e5, value]);
  });
  const sjp = ranks ? form.dates.map((day, i) => [day, form.golf[i]]).filter(([day]) => day >= rated[0][0]) : [];
  const column = (params, api) => {
    const [middle, y1] = api.coord([api.value(0), api.value(1)]), y2 = api.coord([api.value(0), api.value(2)])[1];
    const day = api.size([864e5, 0])[0], count = api.value(4), diff = (api.value(2) - api.value(1)) * (ranks ? -1 : 1);   // better: up, in the ranks too
    // two competitions on a day: side by side
    const wide = Math.max(2, Math.min(16, day * 0.8 / count)), x = middle + (api.value(3) - (count - 1) / 2) * (wide + 1);
    const children = [{ type: "rect", shape: { x: x - wide / 2, y: Math.min(y1, y2) - (diff ? 0 : 1), width: wide, height: Math.max(2, Math.abs(y2 - y1)) },
      style: { fill: diff > 0 ? SJELO_UP : diff < 0 ? SJELO_DOWN : "#888" } }];
    if (day >= 5) children.push({ type: "circle", shape: { cx: x, cy: y1, r: 2.5 }, style: { fill: colour } });
    if (day / count >= 24) children.push({ type: "text", style: { text: signed(diff), x, y: diff < 0 ? y2 + 4 : y2 - 4, align: "center", verticalAlign: diff < 0 ? "top" : "bottom", fontSize: 11, fill: "#444" } });
    return { type: "group", children };
  };
  const compTip = (c) => {
    const places = c.expected - c.place, diff = c.reached - c.elo;
    const head = `<div class="round" data-no-i18n>${escapeHtml(c.event.name)}</div><div data-no-i18n>${weekdayDate(c.day)} · ${escapeHtml(c.codex.slice(-4))}</div>`;
    const up = c.from - c.to;
    if (ranks) return `${head}<table class="sjelo-tip"><tr><td>SJELO rank</td><td></td><td class="num"><b>${c.from}.</b></td></tr>` +
      `<tr><td>Rank</td><td class="num">${c.rank}.</td><td class="num"><b>${c.to}.</b></td></tr>` +
      `<tr><td>Difference</td><td></td><td class="num"><b style="color:${up > 0 ? SJELO_UP : up < 0 ? SJELO_DOWN : "inherit"}">${up > 0 ? "▲" : up < 0 ? "▼" : ""}${Math.abs(up)}</b></td></tr></table>`;
    return head +
      `<table class="sjelo-tip"><tr><td>SJELO</td><td class="num">${c.expected}.</td><td class="num"><b>${c.elo}</b></td></tr>` +
      `<tr><td>Rank</td><td class="num">${c.rank}.</td><td class="num"><b>${c.reached}</b></td></tr>` +
      `<tr><td>Difference</td><td class="num">${places > 0 ? "▲" : places < 0 ? "▼" : ""}${Math.abs(places)}</td>` +
      `<td class="num"><b style="color:${diff > 0 ? SJELO_UP : diff < 0 ? SJELO_DOWN : "inherit"}">${signed(diff)}</b></td></tr></table>`;
  };
  const listTip = (at) => {
    const list = line.filter(([day]) => ms(day, 1) <= at).pop();
    if (ranks) {
      const other = sjp.filter(([day]) => ms(day, 1) <= at).pop();
      if (!list && !other) return "";
      return `<div>${longDate((list || other)[0])}</div><table class="sjelo-tip"><tr><td>SJELO rank</td><td class="num"><b>${list && list[2] !== null ? `${list[2]}.` : "–"}</b></td></tr>` +
        `<tr><td>SJP52 rank</td><td class="num"><b>${other && other[1] !== null ? `${other[1]}.` : "–"}</b></td></tr></table>`;
    }
    return list && list[1] !== null ? `<div><span>SJELO list of ${longDate(list[0])}</span>: <b>${list[1]}</b> / ${list[2]}.</div>` : "";
  };
  const dayLabel = (v) => { const d = new Date(v).toISOString(); return d.slice(8, 10) === "01" ? `${d.slice(5, 7)}.${d.slice(0, 4)}` : shortDate(d); };
  const edge = { left: phone() ? 52 : 56, right: 20, top: 44 };
  const periodLines = (from, to) => {
    const inside = periods.map(([day, label]) => [ms(day, 1), String(label).split(" ")]).filter(([at]) => at > from && at < to);
    const many = inside.length > (phone() ? 8 : 16), shown = many ? inside.filter(([, [, roman]]) => roman === "VII") : inside;   // many: the seasons only
    return shown.map(([at, [season, roman]], k) => ({ xAxis: at, lineStyle: { color: roman === "VII" ? "#777" : "#c4c4cc", width: roman === "VII" ? 1.5 : 1, type: "solid" },
      label: { show: true, position: ranks ? "start" : "end", distance: 4, fontSize: 11, lineHeight: 13, color: "#666",
        formatter: many || k === 0 || roman === "I" ? `${roman}\n${season.slice(2)}` : `${roman}\n ` } }));
  };
  // «Engelb. COC» (cup in its colour) for each competition; less room: for the first of each event, without those too close to the one before; more than a quarter too close: nothing
  const placeNames = (from, to) => {
    const px = (element.clientWidth - edge.left - edge.right) / (to - from);
    const inside = comps.filter((c) => ms(c.day) >= from && ms(c.day) <= to);
    const room = (list) => list.every((c, i) => !i || (ms(c.day) - ms(list[i - 1].day)) * px >= 12);
    const days = inside.filter((c, i) => !i || inside[i - 1].day !== c.day), firsts = inside.filter((c, i) => !i || inside[i - 1].event !== c.event);
    if (room(days)) return days;
    const fitting = firsts.reduce((kept, c) => (room([...kept.slice(-1), c]) ? [...kept, c] : kept), []);
    return fitting.length >= firsts.length * 0.75 ? fitting : [];
  };
  const upright = (params, api) => {
    const c = comps[api.value(2)], { y, height } = params.coordSys;
    return { type: "text", x: api.coord([api.value(0), api.value(1)])[0], y: y + height + 26, rotation: Math.PI / 2, silent: true,
      style: { text: `{p|${headPlace(resultPlace(c.event))}} {c|${c.event.category || ""}}`, align: "right", verticalAlign: "middle",
        rich: { p: { fontSize: 11, fontWeight: 600, fill: "#333" }, c: { fontSize: 11, fontWeight: 600, fill: cupColor(c.event.category) } } } };
  };
  const chart = makeChart(element, {
    animation: false, useUTC: true, grid: { ...edge, bottom: 76 },
    tooltip: { trigger: "axis", confine: true, padding: [6, 10], axisPointer: { type: "line", lineStyle: { color: "#aaa" } }, formatter: (items) => {
      if (!items.length) return "";
      const at = items[0].axisValue;
      return comps.filter((c) => ms(c.day) === at).map(compTip).join("") || listTip(at);
    } },
    xAxis: { type: "time", min: first, max: end, axisLine: { onZero: false }, axisLabel: { fontSize: 11, hideOverlap: true, formatter: dayLabel }, splitLine: { show: true, lineStyle: { color: "#eeeef2" } } },
    yAxis: { type: "value", scale: true, inverse: ranks, name: ranks ? "Rank" : "SJELO",
      min: ranks ? ({ min, max }) => (min - 1 < (max - min) * 0.15 ? 0 : null) : null, nameLocation: "middle", nameGap: phone() ? (ranks ? 28 : 34) : 42, nameTextStyle: { fontWeight: 600, fontSize: 11 },
      axisLabel: { fontSize: 11, formatter: (v) => (ranks && v < 1 ? "" : String(v)) }, splitLine: { lineStyle: { color: "#e6e6ea" } } },
    dataZoom: [{ type: "slider", xAxisIndex: 0, filterMode: "weakFilter", startValue: start, endValue: end, minValueSpan: 14 * 864e5, bottom: 8, height: phone() ? 32 : 24,
      left: phone() ? 52 : 56, right: phone() ? 52 : 20, brushSelect: false, labelFormatter: (v) => longDate(new Date(v).toISOString().slice(0, 10)) },
      { type: "inside", xAxisIndex: 0, filterMode: "weakFilter", minValueSpan: 14 * 864e5 }],
    toolbox: { right: 4, top: 0, itemSize: 12, feature: { saveAsImage: { title: "Save as PNG" } } },
    series: [{ id: "competitions", type: "custom", renderItem: column, encode: { x: 0, y: [1, 2] }, clip: true, z: 3, data: comps.map((c) => {
        const same = comps.filter((x) => x.day === c.day);
        return [ms(c.day), c.from, c.to, same.indexOf(c), same.length];
      }) },
      { id: "sjelo", type: "line", step: "end", symbol: "none", lineStyle: { color: colour, width: 2 }, itemStyle: { color: colour }, z: 4, data: daily(line.map(([day, elo, rank]) => [day, ranks ? rank : elo])),
        markLine: { silent: true, symbol: "none", animation: false, z: 1, data: [] } },
      ...(ranks ? [{ id: "sjp52", type: "line", step: "end", symbol: "none", lineStyle: { color: SJP_COLOR, width: 2 }, itemStyle: { color: SJP_COLOR }, z: 4, data: daily(sjp) }] : []),
      { id: "places", type: "custom", renderItem: upright, encode: { x: 0, y: 1 }, clip: false, silent: true, data: [] }],
  });
  // what depends on the time shown: the period lines, the names and their room below
  const update = () => {
    const { startValue: from, endValue: to } = chart.getOption().dataZoom[0], names = placeNames(from, to);
    chart.setOption({ grid: { ...edge, bottom: names.length ? 156 : 76 }, series: [{ id: "sjelo", markLine: { data: periodLines(from, to) } },
      { id: "places", data: names.map((c) => [ms(c.day), c.from, comps.indexOf(c)]) }] });
  };
  let pending = false;
  const later = () => {
    if (pending) return;
    pending = true;
    requestAnimationFrame(() => { pending = false; if (!chart.isDisposed()) update(); });
  };
  chart.on("datazoom", later);
  new ResizeObserver(later).observe(element);
  update();
  return chart;
}
