"use strict";
// Event › Wind › Influence: how unsteady the wind of a round was, and whom it cost or gave how much, before and after the wind
// points. Overview › Short: a line per competition round (windShort). Loaded before app.js (uses its functions when called).

// σ of the wind within a round [m/s]: the 5th, 10th … 95th percentile of the 5404 rounds (training to competition, 20 jumps or more,
// all cups) from July 2018 to 2 January 2027. Calm: the calmest quarter; unsettled: the top quarter; very unsettled: the top tenth.
const WIND_SIGMAS = [0.139, 0.169, 0.194, 0.218, 0.237, 0.256, 0.273, 0.292, 0.309, 0.329, 0.350, 0.372, 0.393, 0.418, 0.447, 0.477, 0.515, 0.569, 0.665];
const WIND_WORDS = [[0.9, "very unsettled"], [0.75, "unsettled"], [0.25, "usual"], [0, "calm"]];
const WIND_GAIN = "#5b8fd0", WIND_LOSS = "#d9696b";
let windOrder = "start";   // start | influence

const windMedian = (values) => quantile([...values].sort((a, b) => a - b), 0.5);

// The wind of a round: { jumps: [{ jump, rank (by the points of this round: in a KO round not the one of the result list), without (the wind points) }], sigma, step (median change
// from one jump to the next), low, high, share (of all rounds: calmer than this one), word, moved, most }; null: fewer than 10 jumps
function windOfRound(round) {
  const jumps = jumpedOf(round).filter((j) => isNumber(j.wind) && isNumber(j.wpts) && isNumber(j.rpts) && isNumber(j.distance)).sort((a, b) => a.order - b.order);
  if (jumps.length < 10) return null;
  const winds = jumps.map((j) => j.wind), mean = winds.reduce((n, v) => n + v, 0) / winds.length;
  const sigma = Math.sqrt(winds.reduce((n, v) => n + (v - mean) ** 2, 0) / winds.length);
  const place = (value) => jumps.map((j) => 1 + jumps.filter((k) => value(k) > value(j) + 0.05).length);
  const [rank, without] = [place((j) => j.rpts), place((j) => j.rpts - j.wpts)];
  const share = WIND_SIGMAS.filter((v) => v < sigma).length * 0.05;
  const shifts = rank.map((r, i) => Math.abs(r - without[i]));
  return { jumps: jumps.map((jump, i) => ({ jump, rank: rank[i], without: without[i] })), sigma, mean, median: windMedian(winds), share,
    step: windMedian(winds.slice(1).map((v, i) => Math.abs(v - winds[i]))), low: Math.min(...winds), high: Math.max(...winds),
    word: WIND_WORDS.find(([from]) => share >= from - 1e-9)[1], moved: shifts.reduce((n, v) => n + v, 0) / shifts.length, most: Math.max(...shifts) };
}

// Short: the competition rounds of the event, a click opens the view
function windShort(comp) {
  return comp.rounds.filter((r) => r.round_type === "W").flatMap((round) => {
    const w = windOfRound(round);
    return w ? [[[`Wind <small data-no-i18n>${round.tab}</small>`, "lab"], [`<a href="#" class="wind-open" title="${escapeHtml(windShortTip(w))}"><b>${w.word}</b> · σ ${fmt(w.sigma, 2)} · ` +
      `<span>ranks ±${fmt(w.moved)}</span></a>`]]] : [];
  });
}
const windShortTip = (w) => `σ of the wind: ${fmt(w.sigma, 2)} m/s\n${windShareText(w)}\n` +
  `The wind points moved a jumper by ${fmt(w.moved)} places on average\nClick: Wind · Influence`;
const windShareText = (w) => (w.share >= 0.5 ? `More unsettled than ${Math.round(w.share * 100)} % of all rounds` : `Calmer than ${Math.round((1 - w.share) * 100)} % of all rounds`);

async function renderWindInfluence(workspace) {
  const comp = state.comp;
  const page = document.createElement("section");
  page.className = "course-page wind-page";
  page.innerHTML = '<p class="placeholder">Loading …</p>';
  workspace.append(page);
  let medians = {};
  try {
    medians = (await teamData(comp)).wind || {};   // the medians of each round and the metres per m/s of the event (team.wind)
  } catch (error) {
    if (page.isConnected) toast(error.message);   // without them: no metres, the rest stays
  }
  if (!page.isConnected) return;
  const rounds = comp.rounds.filter((r) => !state.hiddenRounds.has(r.tab)).map((round) => ({ round, w: windOfRound(round) })).filter((x) => x.w);
  if (!rounds.length) { page.innerHTML = '<p class="placeholder">No round with wind and points shown.</p>'; return; }
  const meter = (comp.hill || {}).pts_per_m;
  page.innerHTML = windTable(rounds) + '<div class="sjelo-head"><b>What the wind did</b>' +
    `<span class="key"><i style="background:${WIND_GAIN}"></i><span>metres won by the wind alone</span></span>` +
    `<span class="key"><i style="background:${WIND_LOSS}"></i><span>metres lost</span></span>` +
    '<span class="key"><i class="wind-dot"></i><span>what is left after the wind points</span></span>' +
    '<span class="muted">each against the median of the round</span>' +
    `<span class="wind-order">${[["start", "Start order"], ["influence", "By influence"]].map(([key, name]) => `<button class="toggle" data-order="${key}" aria-pressed="${windOrder === key}">${name}</button>`).join("")}</span></div>` +
    rounds.map(({ round, w }) => `<div class="course-round" data-round="${round.round_id}"><div class="round-title"><b style="color:${roundTitleColor(round)}">${round.tab} ${round.label}</b><span>${weekdayDate(round.date)} · ${w.jumps.length} jumps</span></div>` +
      `<div class="chart"></div>${medians[round.round_id] && meter ? "" : '<p class="muted">Too few jumps to compare or almost the same wind for all: no metres.</p>'}</div>`).join("");
  page.querySelectorAll(".wind-table tr[data-to]").forEach((row) => row.addEventListener("click", () =>
    page.querySelector(`.course-round[data-round="${row.dataset.to}"]`).scrollIntoView({ behavior: "smooth", block: "start" })));
  page.querySelectorAll("[data-order]").forEach((button) => button.addEventListener("click", () => { windOrder = button.dataset.order; renderWorkspace(); }));
  page.querySelectorAll(".chart").forEach((element, i) => {
    const { round, w } = rounds[i], m = medians[round.round_id];
    element.style.width = `${workspace.clientWidth - 32}px`;
    element.style.height = `${m && meter ? (phone() ? 500 : 560) : 330}px`;
    windChart(element, w, m && meter ? { ...m, meter } : null);
  });
}

// The rounds one under the other, all graphics of a column on one scale; on the right what the columns mean
function windTable(rounds) {
  const all = rounds.map((x) => x.w), low = Math.min(0, ...all.map((w) => w.low)), high = Math.max(0, ...all.map((w) => w.high));
  const at = (v) => `${(((v - low) / (high - low || 1)) * 100).toFixed(1)}%`, wide = (v) => `${((v / (high - low || 1)) * 100).toFixed(1)}%`;
  const [steps, most] = [Math.max(...all.map((w) => w.step)) || 1, Math.max(...all.map((w) => w.most)) || 1];
  const part = (v, of) => `${((v / of) * 100).toFixed(1)}%`;
  const row = ({ round, w }) => {
    const from = Math.max(w.low, w.mean - w.sigma), to = Math.min(w.high, w.mean + w.sigma);
    return `<tr data-to="${round.round_id}" title="Click: the chart of this round"><td><b style="color:${roundTitleColor(round)}">${round.tab}</b> <span class="wind-label">${round.label}</span></td>` +
      `<td><b>${w.word}</b><small>${windShareText(w)}</small></td>` +
      `<td class="num"><b>${fmt(w.sigma, 2)}</b></td><td class="num muted">${signedText(w.low, 2)}</td>` +
      `<td><div class="wind-range"><i class="zero" style="left:${at(0)}"></i><i class="span" style="left:${at(w.low)};width:${wide(w.high - w.low)}"></i>` +
      `<i class="band" style="left:${at(from)};width:${wide(to - from)}"></i><i class="mid" style="left:${at(w.median)}"></i></div></td><td class="num muted">${signedText(w.high, 2)}</td>` +
      `<td class="num"><b>${fmt(w.step, 2)}</b></td><td><div class="wind-bar"><i style="width:${part(w.step, steps)}"></i></div></td>` +
      `<td class="num"><b>±${fmt(w.moved)}</b></td><td><div class="wind-bar ranks"><u style="width:${part(w.most, most)}"></u><i style="width:${part(w.moved, most)}"></i></div></td><td class="num muted">${w.most}</td></tr>`;
  };
  const about = (name, text) => `<dt>${name}</dt><dd>${text}</dd>`;
  return '<div class="wind-top"><div class="wind-scroll"><table class="wind-table"><thead><tr><th>Round</th><th>Wind</th><th class="num">σ</th><th class="num">min</th><th>Variation [m/s]</th><th class="num">max</th>' +
    '<th colspan="2">Jump to jump [m/s]</th><th colspan="2">Ranks moved</th><th class="num">most</th></tr></thead>' +
    `<tbody>${rounds.map(row).join("")}</tbody></table></div><dl class="wind-info">` +
    about("Wind", "σ against all rounds since 2018, all cups: calm = the calmest quarter, unsettled = the top quarter, very unsettled = the top tenth.") +
    about("Variation σ", "How far the wind spreads in the whole round (standard deviation). Line: lowest to highest wind; box: average ± σ; black: median; dashed: no wind.") +
    about("Jump to jump", "Median change from one jumper to the next. Large = gusts; small beside a large σ = the wind turned slowly.") +
    about("Ranks moved", "Places between the ranking of the round with and without the wind points: dark the average, light the most.") + "</dl></div>";
}

// Above: the wind of each jump, dashed the median; below (m: medians, metres per m/s, meter value): his metres against the median
// wind, without the wind points (column) and with them (dot); at the bottom the names.
function windChart(element, w, m) {
  const list = w.jumps.map((x) => {
    const alone = m ? (x.jump.wind - m.wind) * m.slope : null;
    return { ...x, alone, left: m ? alone + (x.jump.wpts - m.wpts) / m.meter : null };
  });
  if (windOrder === "influence") list.sort((a, b) => a.jump.wind - b.jump.wind || a.jump.order - b.jump.order);
  const median = m ? m.wind : windMedian(list.map((x) => x.jump.wind));
  const left = phone() ? 34 : 50, right = 12, top = 20, below = 150, height = parseFloat(element.style.height), upper = m ? 130 : height - top - below;
  const slot = (parseFloat(element.style.width) - left - right) / list.length;
  const all = (fis) => !state.teamHighlight.size || state.teamHighlight.has(fis);
  const own = (x) => isFavourite(x.jump);
  // narrow: only the names of the own jumpers and the picked ones (these first), none over another
  const narrow = () => list.map((x, i) => [x, i]).filter(([x]) => own(x) || state.teamHighlight.has(x.jump.fis_code))
    .sort(([a], [b]) => state.teamHighlight.has(b.jump.fis_code) - state.teamHighlight.has(a.jump.fis_code))
    .reduce((kept, [, i]) => ([...kept].some((k) => Math.abs(k - i) * slot < 11) ? kept : kept.add(i)), new Set());
  const nsas = [...new Set(list.map((x) => x.jump.country))].filter((nsa) => state.flags.has(nsa));
  const flags = Object.fromEntries(nsas.flatMap((nsa) => [[`f${nsa}`, flagRich(nsa)], [`p${nsa}`, { ...flagRich(nsa), borderWidth: 0, opacity: 0.25 }]]));
  const label = (on, shown = narrow()) => ({ rotate: 90, interval: 0, margin: 6, formatter: (_, i) => {
    if (slot < 11 && !shown.has(i)) return "";
    const x = list[i], lit = on(x.jump.fis_code), name = shortName(x.jump), nsa = x.jump.country;
    return `{${lit ? "rank" : "pale"}|${x.rank}. }${state.flags.has(nsa) ? `{${lit ? "f" : "p"}${nsa}|}` : ""}{${!lit ? "pale" : own(x) ? "own" : "name"}| ${name.length > 16 ? `${name.slice(0, 15)}…` : name}}`;
  }, rich: { ...flags, name: { fontSize: 11, color: "#333" }, own: { fontSize: 11, fontWeight: 700, color: "#d01818" }, rank: { fontSize: 11, fontWeight: 700, color: "#333" }, pale: { fontSize: 11, color: "#cfcfd4" } } });
  const dim = (on, x) => (on(x.jump.fis_code) ? 1 : 0.18);
  const winds = (on) => list.map((x) => ({ value: x.jump.wind, itemStyle: { color: own(x) ? "#d01818" : CATEGORY.wind[0], opacity: dim(on, x) } }));
  const bars = (on) => list.map((x) => ({ value: x.alone, itemStyle: { color: x.alone < 0 ? WIND_LOSS : WIND_GAIN, opacity: dim(on, x) } }));
  const dots = (on) => list.map((x) => ({ value: x.left, itemStyle: { color: "#222", opacity: dim(on, x) } }));
  const names = list.map((x) => String(x.jump.fis_code));
  const axisText = { fontSize: 11, formatter: (v) => (v > 0 ? `+${+v.toFixed(1)}` : v < 0 ? `−${+(-v).toFixed(1)}` : "0") };
  const yAxis = (name, more) => ({ type: "value", name: phone() ? "" : name, nameLocation: "middle", nameGap: 34, nameTextStyle: { fontSize: 11 }, axisLabel: axisText, splitLine: { lineStyle: { color: "#e6e6ea" } }, ...more });
  const reach = m ? Math.ceil(Math.max(2, ...list.flatMap((x) => [Math.abs(x.alone), Math.abs(x.left)]))) + 1 : 0;
  const lower = { show: Boolean(m), id: "names", gridIndex: 1, type: "category", data: names, axisTick: { show: false }, axisLine: { onZero: false, lineStyle: { color: "#999" } } };
  const line = (id, at, type) => ({ silent: true, symbol: "none", label: { show: false }, lineStyle: { color: "#555", width: 1, type }, data: [{ yAxis: at }] });
  const chart = makeChart(element, {
    animation: false,
    grid: [{ left, right, top, height: upper }, { left, right, top: top + upper + 22, bottom: below }].slice(0, m ? 2 : 1),
    axisPointer: { link: [{ xAxisIndex: "all" }] },
    tooltip: { trigger: "axis", padding: [6, 10], axisPointer: touchUi() ? { type: "shadow", shadowStyle: { color: "rgba(255, 205, 40, 0.28)" } } : { type: "none" }, formatter: (items) => (items.length ? windTip(list[items[0].dataIndex], median, m) : "") },
    xAxis: [{ id: m ? "upper" : "names", type: "category", data: names, axisTick: { show: false }, axisLine: { onZero: false, lineStyle: { color: "#999" } }, axisLabel: m ? { show: false } : label(all) },
      ...(m ? [{ ...lower, axisLabel: label(all) }] : [])],
    yAxis: [yAxis("Wind [m/s]", { scale: true, splitNumber: 3 }), ...(m ? [yAxis("Metres", { gridIndex: 1, min: -reach, max: reach, axisLabel: { ...axisText, showMinLabel: false, showMaxLabel: false } })] : [])],
    toolbox: { right: 4, top: 0, itemSize: 12, feature: { saveAsImage: { title: "Save as PNG" } } },
    series: [{ id: "wind", type: "line", data: winds(all), symbol: "circle", symbolSize: phone() ? 5 : 7, showAllSymbol: true, emphasis: { disabled: true }, lineStyle: { color: CATEGORY.wind[0], width: windOrder === "start" ? 1.5 : 0 },
      markLine: line("median", median, "dashed"), z: 3 },
      ...(m ? [{ id: "alone", type: "bar", xAxisIndex: 1, yAxisIndex: 1, data: bars(all), barWidth: "66%", barMaxWidth: 22, emphasis: { disabled: true }, markLine: line("zero", 0, "solid"), z: 3 },
        { id: "left", type: "scatter", xAxisIndex: 1, yAxisIndex: 1, data: dots(all), symbolSize: Math.max(5, Math.min(8, slot * 0.6)), emphasis: { disabled: true }, z: 4 }] : [])],
  });
  if (!touchUi()) columnHover([{ chart, ids: list.map((x, i) => i) }]);   // the yellow band, also over the name
  rowSelect(chart, (on) => chart.setOption({ xAxis: { id: "names", axisLabel: label(on) },
    series: [{ id: "wind", data: winds(on) }, ...(m ? [{ id: "alone", data: bars(on) }, { id: "left", data: dots(on) }] : [])] }), (x, y) => {
    // touch: the names only, a tap above shows the tooltip
    if (y < (touchUi() ? chart.getHeight() - below : top) || x < left || x > chart.getWidth() - right) return null;
    const at = list[chart.convertFromPixel({ xAxisIndex: m ? 1 : 0 }, x)];
    return at ? at.jump.fis_code : null;
  });
  return chart;
}

function windTip(x, median, m) {
  const j = x.jump, row = (label, value) => `<tr><td>${label}</td><td class="num">${value}</td></tr>`;
  return `<b data-no-i18n>${escapeHtml(shortName(j))}</b> <span class="muted" data-no-i18n>${escapeHtml(j.country || "")}</span><table class="sjelo-tip">` +
    row("Start order", j.order) + row("Wind", `${signedText(j.wind, 2)} m/s`) + row("Median of the round", `${signedText(median, 2)} m/s`) +
    (m ? row("Metres by the wind alone", `${teamSigned(x.alone)} m`) + row("Left after the wind points", `<b>${teamSigned(x.left)} m</b>`) : "") +
    row("Wind points", signedText(j.wpts)) + row("Rank by the points", `<b>${x.rank}.</b>`) + row("Rank without the wind points", `<b>${x.without}.</b>`) + row("Distance", `${fmt(j.distance)} m`) + "</table>";
}
