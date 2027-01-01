"use strict";
// Event: who won and why.
//   Overview › Result    the podium of every competition and the own jumpers; before it the next start and the favourites
//   Points · Jumpers     two jumpers against each other: where the points between them come from, round by round
//   Judges · Ranking     the places each jumper won or lost through the judges points
//   Course               each round in start order: gate, wind and the lead, and what every gate brought
// Computed here from the jumps of the event; final ranks, SJELO and the next starts come from sie/team.py (teamData).

const duelChoice = { comp: null, race: null, a: null, b: null };   // the competition and the two jumpers compared
const COURSE_LEAD = "#1f5fd6";

// The competitions (and qualifications) of the event: { key, type, codex, rounds, team }, rounds with jumps only
function eventRaces(comp, types) {
  const races = new Map();
  comp.rounds.filter((r) => types.includes(r.round_type) && jumpedOf(r).length).forEach((r) => {
    const key = `${r.round_type}${r.codex || r.tab}`;
    if (!races.has(key)) races.set(key, { key, type: r.round_type, codex: r.codex, rounds: [], team: false });
    races.get(key).rounds.push(r);
    if (r.jumps.some((j) => TEAM_BIB.test(String(j.bib || "")))) races.get(key).team = true;
  });
  return [...races.values()];
}

// Everybody of a competition by the points: who jumped in more rounds first. team: the sum of the jumpers of a team (bib «7-2»).
// [{ key, jump (the last one), points, rounds, place }]; the same points: the same place
function raceField(race) {
  const field = new Map();
  race.rounds.forEach((r, n) => jumpedOf(r).filter((j) => isNumber(j.rpts)).forEach((j) => {
    const key = race.team ? String(j.bib).split("-")[0] : j.fis_code;
    const row = field.get(key) || { key, points: 0 };
    field.set(key, { ...row, jump: j, rounds: n + 1, points: row.points + j.rpts });
  }));
  // a DSQ in the last round: no place (the rules of the list: sie/api.py, here only for the choice)
  const out = new Set(race.team ? [] : race.rounds.flatMap((r) => r.jumps.filter((j) => ["DSQ", "NPS"].includes(j.status)).map((j) => j.fis_code)));
  const list = [...field.values()].filter((x) => !out.has(x.key)).sort((a, b) => b.rounds - a.rounds || b.points - a.points);
  list.forEach((x, i) => { x.place = i && list[i - 1].rounds === x.rounds && Math.abs(list[i - 1].points - x.points) < 0.05 ? list[i - 1].place : i + 1; });
  return list;
}

const raceName = (race) => `${weekdayDate(race.rounds[0].date)} · ${String(race.codex || "").slice(-4)}`;

// ---------- Overview › Result ----------
function renderResultBlock(page) {
  const comp = state.comp;
  const section = document.createElement("section");
  section.className = "info-tab";
  section.innerHTML = '<div class="info-block"><div class="info-title">Result</div><div class="event-results"></div></div>';
  page.append(section);
  const box = section.querySelector(".event-results");
  const draw = (data) => {
    const races = eventRaces(comp, "W");
    const today = new Date().toLocaleDateString("sv");   // «2027-01-01»
    const next = data ? data.upcoming.filter((u) => u.date >= today) : [];
    box.innerHTML = races.map((race) => resultCard(comp, race, data)).join("") + (next.length ? nextCard(comp, next, data) : "") ||
      '<p class="muted">No competition yet.</p>';
    box.querySelectorAll("[data-duel]").forEach((a) => a.addEventListener("click", (event) => {
      event.preventDefault();
      openDuel(a.dataset.codex, "W", Number(a.dataset.duel));
    }));
    box.querySelectorAll("[data-round]").forEach((a) => a.addEventListener("click", (event) => {
      event.preventDefault();
      goTo(`results.${a.dataset.round}`);
    }));
  };
  draw(null);
  teamData(comp).then((data) => { if (section.isConnected) draw(data); }).catch(() => { /* the podium stays, without ranks of the others */ });
}

// The first three, then the own jumpers: rank, name, total, behind the first
function resultCard(comp, race, data) {
  const field = raceField(race);
  if (!field.length) return "";
  const meter = comp.hill && comp.hill.pts_per_m;
  const ranks = data && data.ranks[race.codex];   // as in the result list (DSQ and DNS in the final round)
  const rankOf = (x) => (!race.team && ranks && ranks[x.key]) || x.place;
  const list = field.map((x) => ({ ...x, rank: rankOf(x) })).sort((a, b) => a.rank - b.rank);
  const podium = list.filter((x) => x.rank <= 3);
  const others = list.filter((x) => x.rank > 3 && (race.team ? state.favNsas.has(x.jump.country) : isFavourite(x.jump)));
  const first = list[0];
  const row = (x, line) => {
    const name = race.team ? escapeHtml(x.jump.country || "") : jumperLink(x.key, escapeHtml(shortName(x.jump)));
    // out after the first round: behind the winner with both rounds, as in the result list of the FIS; no metres
    const all = x.rounds === first.rounds, gap = first.points - x.points;
    const behind = x === first ? "" : !all || race.team ? `−${fmt(gap)}`
      : `<a href="#" data-duel="${x.key}" data-codex="${escapeHtml(race.codex || "")}" title="Compare him with the first, round by round">−${fmt(gap)}</a>`;
    return `<tr class="${[isFavourite(x.jump) ? "own" : "", line ? "line" : ""].join(" ").trim()}"><td class="num">${x.rank}.</td><td>${flagIcon(x.jump.country)} ${name}</td>` +
      `<td class="num">${fmt(x.points)}</td><td class="num">${behind}</td><td class="num metres">${behind && all && meter ? `−${fmt(gap / meter)} m` : ""}</td></tr>`;
  };
  const last = race.rounds[race.rounds.length - 1];
  return `<table class="event-result"><caption><a href="#" data-round="${last.tab}" title="Open the results">${raceName(race)}</a>` +
    `<small>${race.team ? `<span>${shortKindOf(race)}</span> · ` : ""}<span>${race.rounds.length} ${race.rounds.length > 1 ? "rounds" : "round"}</span></small></caption><tbody>` +
    podium.map((x) => row(x)).join("") + others.map((x, i) => row(x, !i)).join("") + "</tbody></table>";
}

const shortKindOf = (race) => (Math.max(...race.rounds[0].jumps.map((j) => Number(String(j.bib).split("-")[1]) || 0)) <= 2 ? "Super Team" : "Team");

// The next starts; the best three of the field by SJELO and the own jumpers with the place expected
function nextCard(comp, next, data) {
  const people = new Map();
  comp.rounds.forEach((r) => r.jumps.forEach((j) => people.set(j.fis_code, j)));
  const field = (data.field ? data.field.jumpers : []).filter((fis) => isNumber(data.elo[fis]) && people.has(fis)).sort((a, b) => data.elo[b] - data.elo[a]);
  const rows = field.map((fis, i) => ({ fis, rank: i + 1, jump: people.get(fis) })).filter((x) => x.rank <= 3 || isFavourite(x.jump));
  const single = next.some((u) => !u.team);
  return `<table class="event-result"><caption>Next<small>time at the place</small></caption><tbody>` +
    next.map((u) => `<tr><td colspan="4"><b>${weekdayDate(u.date)}${u.time ? ` ${u.time}` : ""}</b> · ${u.codex.slice(-4)}${u.team ? " · <span>Team</span>" : ""}</td></tr>`).join("") +
    (single && rows.length ? `<tr class="line"><td colspan="3" class="muted">Favourites by SJELO</td><td class="num muted">SJELO</td></tr>` + rows.map((x) =>
      `<tr class="${isFavourite(x.jump) ? "own" : ""}"><td class="num">${x.rank}.</td><td colspan="2">${flagIcon(x.jump.country)} ${jumperLink(x.fis, escapeHtml(shortName(x.jump)))}</td>` +
      `<td class="num">${data.elo[x.fis]}</td></tr>`).join("") : "") + "</tbody></table>";
}

// ---------- Points · Jumpers: two jumpers against each other ----------
function openDuel(codex, type, fis) {
  const race = eventRaces(state.comp, "QW").find((r) => r.codex === codex && r.type === type);
  const first = race && raceField(race).find((x) => x.key !== fis);
  if (!first) { toast("No comparison for this round."); return; }
  Object.assign(duelChoice, { comp: state.comp.comp_id, race: race.key, a: first.key, b: fis });
  goTo("points.jumpers");
}

// The points between the two in a round: { total, speed, jump, judges }. Judges: from the list; speed: the difference to the
// gate trend × metres per km/h × meter value (an estimate); jump: the rest. speed null: not measured, part of the jump.
function duelParts(comp, a, b) {
  const total = a.rpts - b.rpts;
  const judges = isNumber(a.jpts) && isNumber(b.jpts) ? a.jpts - b.jpts : 0;
  const meter = comp.hill && comp.hill.pts_per_m;
  const speed = meter && isNumber(a.speed_dev) && isNumber(b.speed_dev) ? (a.speed_dev - b.speed_dev) * metresPerKmh(comp).value * meter : null;
  return { total, speed, judges, jump: total - judges - (speed || 0) };
}

function renderDuel(workspace) {
  const comp = state.comp;
  const races = eventRaces(comp, "QW").filter((r) => !r.team && raceField(r).length >= 2);
  const page = document.createElement("section");
  page.className = "duel-page";
  workspace.append(page);
  if (!races.length) { page.innerHTML = '<p class="placeholder">No individual competition with a result yet.</p>'; return; }
  if (duelChoice.comp !== comp.comp_id) Object.assign(duelChoice, { comp: comp.comp_id, race: null, a: null, b: null });
  const race = races.find((r) => r.key === duelChoice.race) || races[races.length - 1];
  const field = raceField(race);
  // at first: the winner and the best own jumper, else the second
  const a = field.find((x) => x.key === duelChoice.a) || field.find((x) => x.key !== duelChoice.b);
  const b = field.find((x) => x.key === duelChoice.b && x !== a) || field.find((x) => x !== a && isFavourite(x.jump)) || field.find((x) => x !== a);
  Object.assign(duelChoice, { race: race.key, a: a.key, b: b.key });
  const both = race.rounds.map((r) => {
    const of = (x) => jumpedOf(r).find((j) => j.fis_code === x.key && isNumber(j.rpts));
    return { round: r, a: of(a), b: of(b) };
  }).filter((x) => x.a && x.b).map((x) => ({ ...x, parts: duelParts(comp, x.a, x.b) }));
  const sum = (key) => both.reduce((n, x) => n + (x.parts[key] || 0), 0);
  const total = sum("total"), meter = comp.hill && comp.hill.pts_per_m;
  const names = [a, b].map((x) => shortName(x.jump));
  const options = (chosen) => field.map((x) => `<option value="${x.key}"${x === chosen ? " selected" : ""} data-no-i18n>${x.place}. ${escapeHtml(shortName(x.jump))} ${escapeHtml(x.jump.country || "")}</option>`).join("");
  page.innerHTML = `<div class="duel-head"><div class="ref-toggles">${races.map((r) =>
    `<button data-race="${r.key}" class="${r === race ? "on" : ""}">${r.type === "Q" ? "<span>Quali</span> " : ""}${raceName(r)}</button>`).join("")}</div>` +
    `<label><b>A</b><select data-side="a" aria-label="Jumper A">${options(a)}</select></label><button class="duel-swap" title="Swap A and B">⇄</button>` +
    `<label><b>B</b><select data-side="b" aria-label="Jumper B">${options(b)}</select></label></div>` +
    (both.length ? `<p class="duel-sum"><b data-no-i18n>${escapeHtml(names[total >= 0 ? 0 : 1])}</b> <span>ahead by</span> <b>${fmt(Math.abs(total))}</b> <span>points</span>` +
      `${meter ? ` <span class="muted">(${fmt(Math.abs(total) / meter)} m)</span>` : ""}` +
      `${both.length < race.rounds.length ? ` <span class="muted">· <span>only the rounds both jumped</span>: ${both.map((x) => x.round.tab).join(", ")}</span>` : ""}</p>` +
      `<div class="team-legend">${TEAM_PARTS.map(([key, name, color]) => `<span><i style="background:${color}"></i><span>${name}</span> <b>${teamSigned(sum(key))}</b></span>`).join("")}` +
      `<span title="Judges: from the list. Speed: difference to the gate trend × metres per km/h × meter value, an estimate. Jump: the rest.">up: A gains, down: B gains · Speed is an estimate</span></div>` +
      '<div class="chart"></div>' + duelTable(both, names) : '<p class="placeholder">They have no round in common.</p>');
  page.querySelectorAll("[data-race]").forEach((button) => button.addEventListener("click", () => { duelChoice.race = button.dataset.race; renderWorkspace(); }));
  page.querySelectorAll("select").forEach((select) => select.addEventListener("change", () => {
    const fis = Number(select.value), side = select.dataset.side, other = side === "a" ? "b" : "a";
    if (duelChoice[other] === fis) duelChoice[other] = duelChoice[side];   // the one of the other side: swap
    duelChoice[side] = fis;
    renderWorkspace();
  }));
  page.querySelector(".duel-swap").addEventListener("click", () => { Object.assign(duelChoice, { a: b.key, b: a.key }); renderWorkspace(); });
  if (!both.length) return;
  const element = page.querySelector(".chart");
  element.style.width = `${Math.min(1100, workspace.clientWidth - 32)}px`;
  element.style.height = `${phone() ? 320 : 400}px`;
  duelChart(element, both, names);
}

// The lead of A step by step: speed, jump and judges of each round, after it where the two stand
function duelChart(element, both, names) {
  const color = (key) => getComputedStyle(document.documentElement).getPropertyValue(TEAM_PARTS.find(([k]) => k === key)[2].slice(4, -1)).trim();
  let lead = 0;
  const bars = both.flatMap(({ round, parts }) => [...TEAM_PARTS.map(([key, name]) => {
    const from = lead;
    lead += parts[key] || 0;
    return { name, from, to: lead, value: parts[key], color: color(key), round };
  }), { name: both.length > 1 ? `after ${round.tab}` : "Total", from: 0, to: lead, value: lead, color: "#444", round, sum: true }]);
  const ends = bars.flatMap((x) => [x.from, x.to, 0]);
  const pad = Math.max(1, (Math.max(...ends) - Math.min(...ends)) * 0.1), step = Math.max(...ends) - Math.min(...ends) > 50 ? 10 : Math.max(...ends) - Math.min(...ends) > 12 ? 5 : 2;
  const text = (v) => (v === null ? "–" : teamSigned(v));
  const chart = makeChart(element, {
    animation: false,
    grid: { left: 52, right: 14, top: 34, bottom: phone() ? 54 : 34 },   // phone: the button of the full window below
    tooltip: { trigger: "axis", axisPointer: { type: "none" }, formatter: (items) => {
      const x = bars[items[0].dataIndex];
      return `<b>${x.round.tab} · ${x.name}</b><br>${x.value === null ? "not measured, part of the jump" : `${text(x.value)} points`}` +
        `${x.sum ? "" : `<br><span class="muted">lead of A: ${text(x.from)} → ${text(x.to)}</span>`}`;
    } },
    xAxis: { type: "category", data: bars.map((x) => x.name), axisTick: { show: false }, axisLabel: { interval: 0, fontSize: phone() ? 9 : 12 }, axisLine: { onZero: false } },
    yAxis: { type: "value", name: "Lead of A [points]", nameLocation: "middle", nameGap: 36, nameTextStyle: { fontWeight: 600, fontSize: 12 },
             min: Math.floor((Math.min(...ends) - pad) / step) * step, max: Math.ceil((Math.max(...ends) + pad) / step) * step, interval: step, axisLabel: { fontSize: 11 }, splitLine: { lineStyle: { color: "#ececf0" } } },
    toolbox: { right: 4, top: 0, itemSize: 12, feature: { saveAsImage: { title: "Save as PNG" } } },
    title: { text: names.map((name, i) => `${"AB"[i]}: ${name}`).join("   "), left: 52, top: 6, textStyle: { fontSize: 12, fontWeight: 600, color: "#333" } },
    series: [{ type: "custom", data: bars.map((x, i) => [i, x.from, x.to]), encode: { x: 0, y: [1, 2] },
      markLine: { silent: true, symbol: "none", label: { show: false }, lineStyle: { color: "#555", type: "solid", width: 1 }, data: [{ yAxis: 0 }] },
      renderItem: (params, api) => {
        const x = bars[params.dataIndex], [cx, y1] = api.coord([params.dataIndex, x.from]), y2 = api.coord([params.dataIndex, x.to])[1];
        const slot = api.size([1, 0])[0], wide = Math.min(64, slot * 0.66), up = x.to >= x.from;
        const parts = [{ type: "rect", shape: { x: cx - wide / 2, y: Math.min(y1, y2), width: wide, height: Math.max(1, Math.abs(y2 - y1)) }, style: { fill: x.color } },
          { type: "text", style: { text: text(x.value), x: cx, y: up ? Math.min(y1, y2) - 4 : Math.max(y1, y2) + 4, align: "center", verticalAlign: up ? "bottom" : "top",
            fontSize: phone() ? 10 : 12, fontWeight: x.sum ? 700 : 400, fill: "#333" } }];
        // the level goes on to the next column
        if (params.dataIndex < bars.length - 1) parts.push({ type: "line", shape: { x1: cx + wide / 2, y1: y2, x2: cx + slot - wide / 2, y2 }, style: { stroke: "#9a9aa4", lineWidth: 1, lineDash: [3, 3] } });
        return { type: "group", children: parts };
      } }],
  });
  columnHover([{ chart, ids: bars.map((x, i) => i) }]);
}

// The values behind it: A, B and the difference per round
const DUEL_COLUMNS = [["Speed", "speed", 1, "Speed in km/h"], ["±Trend", "speed_dev", 1, "Speed less the gate trend of the competition, in km/h"],
  ["Gate", "gate", 0, "Gate jumped"], ["Gpts", "gate_pts", 1, "Gate points"], ["Wind", "wind", 2, "Wind in m/s (+ headwind, − tailwind)"], ["Wpts", "wpts", 1, "Wind points"],
  ["Dist.", "distance", 1, "Distance in m"], ["DGW", "dgw", 1, "Distance corrected for gate and wind, in m"], ["Jpts", "jpts", 1, "Judges points"], ["Rpts", "rpts", 1, "Points of the round"]];
function duelTable(both, names) {
  const value = (j, key) => (key === "gate_pts" && isNumber(j.gate) ? j[key] ?? 0 : j[key]);
  return '<div class="duel-scroll"><table class="duel-table"><thead><tr><th class="name" title="Round and jumper">Round</th>' +
    DUEL_COLUMNS.map(([name, , , title]) => `<th title="${title}">${name}</th>`).join("") + "</tr></thead>" +
    both.map(({ round, a, b }) => `<tbody>${[a, b].map((j, i) => `<tr><td class="name"><b style="color:${roundTitleColor(round)}">${round.tab}</b> ${jumperLink(j.fis_code, escapeHtml(names[i]))}</td>` +
      DUEL_COLUMNS.map(([, key, digits]) => `<td>${isNumber(value(j, key)) ? fmt(value(j, key), digits) : ""}</td>`).join("") + "</tr>").join("")}` +
      `<tr class="diff"><td class="name">A − B</td>${DUEL_COLUMNS.map(([, key, digits]) => `<td>${isNumber(value(a, key)) && isNumber(value(b, key))
        ? signed(value(a, key) - value(b, key), digits) : ""}</td>`).join("")}</tr></tbody>`).join("") + "</table></div>";
}

// ---------- Course: gate, wind and lead in start order ----------
const courseGate = (j) => j.gate_jury ?? j.gate;   // of the jury: without the coach requests

function renderCourse(workspace) {
  const rounds = state.comp.rounds.filter((r) => ["Q", "W"].includes(r.round_type) && !state.hiddenRounds.has(r.tab) && jumpedOf(r).length >= 2);
  const page = document.createElement("section");
  page.className = "course-page";
  workspace.append(page);
  if (!rounds.length) { page.innerHTML = '<p class="placeholder">No qualification or competition round shown.</p>'; return; }
  page.innerHTML = '<div class="sjelo-head"><b>Course of the rounds</b><span class="muted">in start order · balls: colour of the gate · dashed: the jury changed the gate · ' +
    "blue line: the lead at that moment</span></div>";
  rounds.forEach((round) => {
    const box = document.createElement("div");
    box.className = "course-round";
    box.innerHTML = `<div class="round-title"><b style="color:${roundTitleColor(round)}">${round.tab} ${round.label}</b><span>${weekdayDate(round.date)} · ${jumpedOf(round).length} jumps</span></div>` +
      '<div class="chart"></div>' + courseTable(round);
    page.append(box);
    const element = box.querySelector(".chart");
    element.style.width = `${workspace.clientWidth - 32}px`;
    element.style.height = `${phone() ? 430 : 500}px`;
    courseChart(element, round);
  });
}

// The blocks of jumps with the same gate of the jury, in start order: [{ gate, jumps }]
function courseBlocks(round) {
  const blocks = [];
  [...jumpedOf(round)].sort((a, b) => a.order - b.order).filter((j) => isNumber(courseGate(j))).forEach((j) => {
    const last = blocks[blocks.length - 1];
    if (last && last.gate === courseGate(j)) last.jumps.push(j);
    else blocks.push({ gate: courseGate(j), jumps: [j] });
  });
  return blocks;
}

function courseChart(element, round) {
  const jumps = [...jumpedOf(round)].sort((a, b) => a.order - b.order);
  const team = jumps.some((j) => TEAM_BIB.test(String(j.bib || "")));
  const total = (j) => j.total ?? j.rpts;
  const windy = jumps.filter((j) => isNumber(j.wind)), gated = jumps.filter((j) => isNumber(courseGate(j))), scored = jumps.filter((j) => isNumber(total(j)));
  // the leads: who takes it, until the next one
  const leads = [];
  scored.forEach((j) => { if (!leads.length || total(j) > total(leads[leads.length - 1])) leads.push(j); });
  const end = jumps[jumps.length - 1].order;
  const perPixel = end / Math.max(200, parseFloat(element.style.width) - 70);
  // the changes of the gate; close together: one text for all of them («17→16→15»)
  const blocks = courseBlocks(round);
  const changes = blocks.slice(1).map((block, i) => ({ x: block.jumps[0].order - 0.5, text: `${blocks[i].gate}→${block.gate}` }));
  for (let i = changes.length - 1; i > 0; i--) {
    if ((changes[i].x - changes[i - 1].x) / perPixel > 48) continue;
    changes[i - 1].text += changes[i].text.slice(changes[i].text.indexOf("→"));
    changes[i].text = "";
  }
  const marks = (labels) => ({ silent: true, symbol: "none", lineStyle: { color: "#8a8a94", type: "dashed", width: 1 },
    data: changes.map((c) => ({ xAxis: c.x, label: { show: labels && Boolean(c.text), formatter: c.text, position: "end", fontSize: 11, color: "#333" } })) });
  const gates = gated.map(courseGate).concat(gated.map((j) => j.gate).filter(isNumber));
  const winds = windy.map((j) => j.wind), points = scored.map(total);
  const top = 30, gap = 18, bottom = 34, left = 56, right = 14;
  const grids = () => {
    const free = element.clientHeight - top - bottom - 2 * gap, heights = [0.2, 0.3, 0.5].map((x) => x * free);
    return heights.map((height, i) => ({ left, right, height, top: top + i * gap + heights.slice(0, i).reduce((a, b) => a + b, 0) }));
  };
  const axis = (index, name, more) => ({ gridIndex: index, type: "value", name, nameLocation: "middle", nameGap: 38, nameTextStyle: { fontWeight: 600, fontSize: 11 },
    axisLabel: { fontSize: 11 }, splitLine: { lineStyle: { color: "#ececf0" } }, ...more });
  const on = (index, list) => list.map((s) => ({ ...s, xAxisIndex: index, yAxisIndex: index }));
  const line = (data, color, more = {}) => ({ type: "line", silent: true, symbol: "none", data, lineStyle: { color, width: 1.5 }, z: 1, ...more });
  const low = points.length ? Math.min(...points) : 0, high = points.length ? Math.max(...points) : 1;
  const lowest = Math.floor(low / 10) * 10, highest = Math.ceil((high + 4) / 10) * 10;
  const names = leadNames(leads, scored.map((j) => ({ jump: j, x: j.order / perPixel, y: (highest - total(j)) / (highest - lowest) * grids()[2].height })), end / perPixel);
  makeChart(element, {
    animation: false, grid: grids(),
    tooltip: { trigger: "item", borderColor: "#e06666", padding: [6, 10], formatter: (p) => (p.data && p.data.jump ? tooltip(p.data.jump, round) : "") },
    toolbox: { right: 4, top: 0, itemSize: 12, feature: { saveAsImage: { title: "Save as PNG" } } },
    xAxis: [0, 1, 2].map((i) => ({ gridIndex: i, type: "value", min: 0, max: end + 1, minInterval: 1, splitLine: { show: false }, axisLine: { onZero: false },
      axisLabel: { show: i === 2, fontSize: 11, showMaxLabel: false }, axisTick: { show: i === 2 }, ...(i === 2 ? { name: "Start order", nameLocation: "middle", nameGap: 20, nameTextStyle: { fontWeight: 600, fontSize: 11 } } : {}) })),
    yAxis: [axis(0, "Gate", { min: gates.length ? Math.min(...gates) - 1 : 0, max: gates.length ? Math.max(...gates) + 1 : 1, minInterval: 1 }),
      axis(1, "Wind [m/s]", { min: winds.length ? Math.floor(Math.min(0, ...winds) * 2 - 0.2) / 2 : 0, max: winds.length ? Math.ceil(Math.max(0, ...winds) * 2 + 0.2) / 2 : 1 }),
      axis(2, isNumber(scored[0] && scored[0].total) ? "Total" : "Round points", { min: lowest, max: highest })],
    series: [
      ...on(0, [line(gated.map((j) => [j.order, courseGate(j)]), "#c9962e", { step: "middle", markLine: marks(true) }), ...scatterSeries(gated.filter((j) => isNumber(j.gate)), round, (j) => [j.order, j.gate])
        .map((s) => ({ ...s, data: s.data.map((d) => ({ ...d, label: { show: false } })) }))]),
      ...on(1, [line([], "#999", { markLine: marks(false) }), line([[0, 0], [end + 1, 0]], "#555", { lineStyle: { color: "#555", width: 1 } }), line(windy.map((j) => [j.order, j.wind]), "#72bf82"),
        ...scatterSeries(windy, round, (j) => [j.order, j.wind])]),
      ...on(2, [line([], "#999", { markLine: marks(false) }), ...(team ? [] : [line([...leads.map((j) => [j.order, total(j)]), ...(leads.length ? [[end + 1, total(leads[leads.length - 1])]] : [])], COURSE_LEAD, { step: "end", lineStyle: { color: COURSE_LEAD, width: 2 } }),
        { type: "scatter", silent: true, symbolSize: 1, z: 5, itemStyle: { color: "transparent" }, data: names.map(({ jump: j, label }) => ({ value: [j.order, total(j)],
          label: { show: true, formatter: shortName(j), fontSize: 11, color: COURSE_LEAD, ...label } })) }]),
        line(scored.map((j) => [j.order, total(j)]), "#b9b9c2", { lineStyle: { color: "#b9b9c2", width: 1 }, z: 0 }),
        ...scatterSeries(scored, round, (j) => [j.order, total(j)])]),
    ],
  });
}

// The names of the leads, the last one first: above the ball, else left of it or higher, where nothing else is (balls, the
// letters of the own jumpers, other names). balls: [{ jump, x, y }] in pixels. An own jumper only as the last lead: he has his letters.
function leadNames(leads, balls, width) {
  const taken = balls.flatMap(({ jump, x, y }) => [[x - 6, y - 6, x + 6, y + 6], ...(isFavourite(jump) ? [[x - 7, y - 40, x + 7, y]] : [])]);
  const hits = (a) => a[0] < 0 || taken.some((b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]);
  const names = [];
  [...leads].reverse().forEach((jump, i) => {
    if (i && isFavourite(jump)) return;
    const { x, y } = balls.find((b) => b.jump === jump), w = shortName(jump).length * 6.8;
    const right = x + w / 2 > width + 10;
    const places = [[right ? [x - w, y - 23, x, y - 9] : [x - w / 2, y - 23, x + w / 2, y - 9], { position: "top", distance: 9, align: right ? "right" : "center" }],
      [[x - w - 9, y - 7, x - 9, y + 7], { position: "left", distance: 9 }],
      [[x - w, y - 23, x + 4, y - 9], { position: "top", distance: 9, align: "right" }],
      [[x - w / 2, y - 37, x + w / 2, y - 23], { position: "top", distance: 23, align: "center" }]];
    const place = places.find(([box]) => !hits(box)) || (i ? null : places[0]);
    if (!place) return;
    taken.push(place[0]);
    names.push({ jump, label: place[1] });
  });
  return names;
}

// What every gate brought: the jumps, the wind, the speed and the distance of its block
function courseTable(round) {
  const blocks = courseBlocks(round);
  if (!blocks.length) return "";
  const hill = state.comp.hill || {};
  const middle = (list) => { const s = list.filter(isNumber).sort((a, b) => a - b); return s.length ? (s[(s.length - 1) >> 1] + s[s.length >> 1]) / 2 : null; };
  const cell = (v, digits) => `<td>${v === null ? "" : fmt(v, digits)}</td>`;
  return '<table class="course-table"><thead><tr><th title="Gate of the jury (coach requests: not a change)">Gate</th><th title="Start order from – to">St.</th><th title="Jumps with this gate">Jumps</th>' +
    '<th title="Median wind of these jumps in m/s (+ headwind, − tailwind)">Wind</th><th title="Median speed in km/h">Speed</th><th title="Median distance in m">Distance</th>' +
    `<th title="Longest distance in m">Longest</th>${hill.hs ? `<th title="Jumps of 95 % of the hill size (${hill.hs} m) or more">≥ 95 % HS</th>` : ""}<th title="Median DGW in m: the distance corrected for gate and wind">DGW</th></tr></thead><tbody>` +
    blocks.map(({ gate, jumps }, i) => {
      const before = i ? gate - blocks[i - 1].gate : 0, far = jumps.map((j) => j.distance).filter(isNumber);
      return `<tr><td><b>${gate}</b>${before ? ` <small>${before > 0 ? "▲" : "▼"}${Math.abs(before)}</small>` : ""}</td><td>${jumps[0].order}–${jumps[jumps.length - 1].order}</td><td>${jumps.length}</td>` +
        cell(middle(jumps.map((j) => j.wind)), 2) + cell(middle(jumps.map((j) => j.speed)), 1) + cell(middle(far), 1) + cell(far.length ? Math.max(...far) : null, 1) +
        (hill.hs ? `<td>${far.filter((d) => d >= hill.hs * 0.95).length}</td>` : "") + cell(middle(jumps.map((j) => j.dgw)), 1) + "</tr>";
    }).join("") + "</tbody></table>";
}

// ---------- Judges · Ranking: what the judges points did to the ranking ----------
// Everybody with a rank in the order of the result list: { fis, jump, rank, points, judges, marks (per round), without (his rank without judges
// points), moved (places won through them) }. Without judges points = everybody with the median mark for each of his jumps. Compared only within his group: the
// finalists, who was out before, and in a KO round the winners and the losers (a new group where the points rise from one rank to the next).
function judgesRanks(race, ranks) {
  const people = new Map();
  race.rounds.forEach((r) => jumpedOf(r).filter((j) => isNumber(j.rpts) && !["DSQ", "NPS", "DNS"].includes(j.status) && ranks[j.fis_code]).forEach((j) => {
    const x = people.get(j.fis_code) || { fis: j.fis_code, rank: ranks[j.fis_code], points: 0, judges: 0, marks: [], complete: true };
    Object.assign(x, { jump: j, points: x.points + j.rpts, judges: x.judges + (j.jpts || 0), complete: x.complete && isNumber(j.jpts) });
    x.marks.push(j.jpts);
    people.set(j.fis_code, x);
  }));
  const list = [...people.values()].filter((x) => x.complete).sort((a, b) => a.rank - b.rank || b.points - a.points);
  // a finalist: on the list of the last round (with one jump too: not started, disqualified). From «out» on nobody is.
  const final = new Set(race.rounds[race.rounds.length - 1].jumps.map((j) => j.fis_code));
  const out = list.length - [...list].reverse().findIndex((x) => final.has(x.fis));
  const mark = quantile(list.flatMap((x) => x.marks).sort((a, b) => a - b), 0.5);
  list.forEach((x, i) => {
    const before = list[i - 1];
    x.group = !before ? 0 : before.group + (i === out || x.points > before.points + 0.05 ? 1 : 0);
  });
  const ahead = (x, value) => list.filter((y) => y.group === x.group && value(y) > value(x) + 0.05).length;
  list.forEach((x) => {
    x.moved = ahead(x, (y) => y.points - y.judges + y.marks.length * mark) - ahead(x, (y) => y.points);
    x.without = x.rank + x.moved;
    const marks = list.filter((y) => y.group === x.group).map((y) => y.judges).sort((a, b) => a - b);
    x.usual = quantile(marks, 0.5);
  });
  return list;
}

// The final round: who was in it only through the marks of the first round, who missed it because of them. null: no cut by the points (KO).
function judgesCut(race) {
  if (race.rounds.length !== 2) return null;
  const [first, second] = race.rounds.map((r) => r.jumps);
  const inFinal = new Set(second.map((j) => j.fis_code));
  const list = first.filter((j) => isNumber(j.rpts) && isNumber(j.jpts) && !["DSQ", "NPS", "DNS"].includes(j.status));
  const [yes, no] = [list.filter((j) => inFinal.has(j.fis_code)), list.filter((j) => !inFinal.has(j.fis_code))];
  if (!yes.length || !no.length || Math.min(...yes.map((j) => j.rpts)) < Math.max(...no.map((j) => j.rpts)) - 0.05) return null;
  const bare = (j) => j.rpts - j.jpts;
  const place = (j) => 1 + list.filter((k) => bare(k) > bare(j) + 0.05).length;
  return { saved: yes.filter((j) => place(j) > yes.length), missed: no.filter((j) => place(j) <= yes.length) };
}

async function renderJudgesRanks(workspace) {
  const comp = state.comp;
  const page = document.createElement("section");
  page.className = "sjelo-page";
  page.innerHTML = '<p class="placeholder">Loading …</p>';
  workspace.append(page);
  let data;
  try {
    data = await teamData(comp);   // the ranks as in the result list
  } catch (error) {
    if (page.isConnected) page.innerHTML = `<p class="placeholder">${escapeHtml(error.message)}</p>`;
    return;
  }
  if (!page.isConnected) return;   // another view opened meanwhile
  const races = eventRaces(comp, "W").filter((r) => !r.team && data.ranks[r.codex])
    .map((race) => ({ race, list: judgesRanks(race, data.ranks[race.codex]), cut: judgesCut(race) })).filter((x) => x.list.length >= 2);
  if (!races.length) {
    page.innerHTML = '<p class="placeholder">No individual competition with judges points yet.</p>';
    return;
  }
  const names = (jumps) => jumps.map((j) => `<span data-no-i18n${isFavourite(j) ? ' class="own"' : ""}>${escapeHtml(shortName(j))}</span>`).join(", ");
  page.innerHTML = '<div class="sjelo-head"><b>What the judges points did to the ranking</b>' +
    '<span class="muted">places against a ranking without judges points, as if everybody had the same marks; finalists and the others apart</span>' +
    `<span class="key"><i style="background:${SJELO_UP}"></i><span>places won through the marks</span></span>` +
    `<span class="key"><i style="background:${SJELO_DOWN}"></i><span>places lost</span></span>` +
    '<span class="muted">below: rank · name · rank without judges points</span><span class="muted">click a jumper: pick him</span></div>' +
    races.map(({ race, cut }) => `<div class="judges-race"><b data-no-i18n>${raceName(race)}</b>` +
      (cut && cut.saved.length ? `<span><span class="muted">In the final round only through the marks:</span> ${names(cut.saved)}</span>` : "") +
      (cut && cut.missed.length ? `<span><span class="muted">Missed it because of the marks:</span> ${names(cut.missed)}</span>` : "") +
      '</div><div class="chart"></div>').join("");
  const below = phone() ? 186 : 170;   // px for the names
  const height = Math.max(below + 180, Math.min(520, (workspace.clientHeight - page.querySelector(".sjelo-head").offsetHeight - 30) / races.length - 50));
  // one tooltip for all the competitions, as in Event › SJELO
  const days = teamDays(races.map((x) => x.race.rounds[0]));
  const tip = (fis) => judgesRankTip(races.map((x) => x.list.find((y) => y.fis === fis)), days);
  columnHover([...page.querySelectorAll(".chart")].map((element, i) => {
    element.style.width = `${workspace.clientWidth - 32}px`;
    element.style.height = `${height}px`;
    return { chart: judgesRankChart(element, races[i].list, below, tip), ids: races[i].list.map((x) => x.fis) };
  }));
}

// A column per competition; list: his row in each of them (undefined: no rank)
function judgesRankTip(list, days) {
  const jump = list.find(Boolean).jump;
  const row = (label, cell) => `<tr><td>${label}</td>${list.map((x) => `<td class="num">${x ? cell(x) : "–"}</td>`).join("")}</tr>`;
  return `<b data-no-i18n>${escapeHtml(shortName(jump))}</b> <span class="muted" data-no-i18n>${escapeHtml(jump.country || "")}</span><table class="sjelo-tip">` +
    (list.length > 1 ? `<tr><td></td>${days.map((d) => `<td class="num muted">${d}</td>`).join("")}</tr>` : "") +
    row("Rank", (x) => `<b>${x.rank}.</b>`) + row("Rank without judges points", (x) => `<b>${x.without}.</b>`) + row("Total", (x) => fmt(x.points)) +
    row("Judges points", (x) => (x.marks.length > 1 ? `${x.marks.map((m) => fmt(m)).join(" + ")} = ` : "") + fmt(x.judges)) +
    row("Against the median of his group", (x) => teamSigned(x.judges - x.usual)) + "</table>";
}

function judgesRankChart(element, list, below, tip) {
  const left = phone() ? 30 : 46, right = 12, top = 14;
  const slot = (parseFloat(element.style.width) - left - right) / list.length;
  const own = (x) => isFavourite(x.jump);
  const all = (fis) => !state.teamHighlight.size || state.teamHighlight.has(fis);
  // narrow: only the names of the own jumpers and the picked ones (these first), none over another
  const narrow = () => list.map((x, i) => [x, i]).filter(([x]) => own(x) || state.teamHighlight.has(x.fis))
    .sort(([a], [b]) => state.teamHighlight.has(b.fis) - state.teamHighlight.has(a.fis))
    .reduce((kept, [, i]) => ([...kept].some((k) => Math.abs(k - i) * slot < 11) ? kept : kept.add(i)), new Set());
  const nsas = [...new Set(list.map((x) => x.jump.country))].filter((nsa) => state.flags.has(nsa));
  const flags = Object.fromEntries(nsas.flatMap((nsa) => [[`f${nsa}`, flagRich(nsa)], [`p${nsa}`, { ...flagRich(nsa), borderWidth: 0, opacity: 0.25 }]]));
  const nameOf = (x, on) => {
    const name = shortName(x.jump), nsa = x.jump.country, style = (key) => (on(x.fis) ? key : "pale");
    return `{${style("rank")}|${x.rank}. }${state.flags.has(nsa) ? `{${on(x.fis) ? "f" : "p"}${nsa}|}` : ""}` +
      `{${style(own(x) ? "own" : "name")}| ${name.length > 16 ? `${name.slice(0, 15)}…` : name}}{${style("without")}| ${x.without}.}`;
  };
  const label = (on, shown = narrow()) => ({ rotate: 90, interval: 0, margin: 6, formatter: (_, i) => (slot < 11 && !shown.has(i) ? "" : nameOf(list[i], on)),
    rich: { ...flags, name: { fontSize: 11, color: "#333" }, own: { fontSize: 11, fontWeight: 700, color: "#d01818" }, rank: { fontSize: 11, fontWeight: 700, color: "#333" },
      without: { fontSize: 11, color: "#999" }, pale: { fontSize: 11, color: "#cfcfd4" } } });
  const bars = (on) => list.map((x) => ({ value: x.moved, itemStyle: { color: x.moved > 0 ? SJELO_UP : SJELO_DOWN, opacity: on(x.fis) ? 1 : 0.18 },
    label: { show: slot >= 13 && x.moved !== 0, position: x.moved > 0 ? "top" : "bottom", distance: 2, formatter: String(Math.abs(x.moved)), fontSize: 10, color: "#444", opacity: on(x.fis) ? 1 : 0.18 } }));
  const most = (sign) => Math.max(2, ...list.map((x) => sign * x.moved)) + 1;
  // a line between the groups (finalists ┊ the others)
  const edges = list.map((x, i) => i).filter((i) => i && list[i].group !== list[i - 1].group);
  const edge = (params, api) => {
    const x = api.coord([api.value(0), 0])[0] - api.size([1, 0])[0] / 2, box = params.coordSys;
    return { type: "line", shape: { x1: x, x2: x, y1: box.y, y2: box.y + box.height }, style: { stroke: "#999", lineWidth: 1, lineDash: [4, 3] } };
  };
  const chart = makeChart(element, {
    animation: false, grid: [{ left, right, top, bottom: below }, { left, right, height: below, bottom: 0 }],   // the second, empty: the tooltip over the names too
    axisPointer: { link: [{ xAxisIndex: "all" }] },
    tooltip: { trigger: "axis", padding: [6, 10], axisPointer: { type: "none" }, formatter: (items) => (items.length ? tip(list[items[0].dataIndex].fis) : "") },
    xAxis: [{ id: "x", type: "category", data: list.map((x) => String(x.fis)), axisTick: { show: false }, axisLine: { onZero: false, lineStyle: { color: "#999" } }, axisLabel: label(all), z: 2 },
      { id: "names", gridIndex: 1, type: "category", data: list.map((x) => String(x.fis)), show: false }],
    yAxis: [{ type: "value", min: -most(-1), max: most(1), minInterval: 1, name: phone() ? "" : "Places", nameLocation: "middle", nameGap: 28, nameTextStyle: { fontSize: 11 },
      axisLabel: { fontSize: 11, showMinLabel: false, showMaxLabel: false, formatter: (v) => (v > 0 ? `+${v}` : v < 0 ? `−${-v}` : "0") }, splitLine: { lineStyle: { color: "#e6e6ea" } } },
      { gridIndex: 1, type: "value", min: 0, max: 1, show: false }],
    toolbox: { right: 4, top: 0, itemSize: 12, feature: { saveAsImage: { title: "Save as PNG" } } },
    series: [{ id: "bars", type: "bar", barWidth: "66%", barMaxWidth: 22, data: bars(all), emphasis: { disabled: true }, z: 3,
      markLine: { silent: true, symbol: "none", label: { show: false }, lineStyle: { color: "#555", width: 1, type: "solid" }, data: [{ yAxis: 0 }] } },
      { id: "edges", type: "custom", silent: true, renderItem: edge, data: edges.map((i) => [i, 0]), tooltip: { show: false }, z: 2 },
      { id: "names", type: "scatter", silent: true, symbolSize: 0, xAxisIndex: 1, yAxisIndex: 1, data: list.map((_, i) => [i, 0.5]) }],
  });
  rowSelect(chart, (on) => chart.setOption({ xAxis: { id: "x", axisLabel: label(on) }, series: [{ id: "bars", data: bars(on) }] }), (x, y) => {
    // touch: the names only, a tap on a column shows the tooltip
    if (y < (touchUi() ? chart.getHeight() - below : top) || x < left || x > chart.getWidth() - right) return null;
    const at = list[chart.convertFromPixel({ xAxisIndex: 0 }, x)];
    return at ? at.fis : null;
  });
  return chart;
}
