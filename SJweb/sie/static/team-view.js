"use strict";
// Event › Team: the event for a coach. The own jumpers (favourite NSA and myTeam) at a glance: what stands out, rank, DGW or
// speed in every round against the place expected, where the metres are lost, the wind luck, the nations, the DGW over the
// rounds; below (before the first competition: on top) form, starting places, cards and selection; at the bottom the charts of each jumper.
// Computed here from the jumps of the event; the final ranks, the SJELO and what lies beyond the event come from sie/team.py.

const TEAM_DATA = new Map();   // comp_id -> the request (emptied by dataUpdated)
const TEAM_MORE = new Map();   // event and jumpers -> the request of what lies beyond the event (emptied by dataUpdated)
const teamChoice = { cells: "rank", ref: "top" };   // shown in the table; the metres against
const TEAM_REFS = [["top", "Top 10", "mean of the best 10 of the round"], ["cut", "30th", "mean of the places 28 to 32 of the round"]];
const TEAM_CELLS = [["rank", "Rank"], ["speed", "Speed"], ["dgw", "DGW"], ["sjelo", "SJELO"]];
// metres per km/h by hill size [HS below, m], only where the gates of the event give no usable value: the medians of the
// 249 events from summer 2024 to December 2026 (HS 145 to 184: only 5 events, with the large hills)
const METRES_PER_KMH = [[105, 5.7], [125, 6.4], [185, 6.7], [Infinity, 12.5]];
// The colours of the ranks [to, strongest, lightest]: within each step the best rank the strongest; after 80 the same
const TEAM_RANKS = [[3, [245, 196, 0], [252, 232, 140]], [10, [76, 175, 80], [200, 232, 201]], [30, [84, 146, 230], [212, 227, 250]],
  [50, [241, 146, 50], [252, 222, 190]], [80, [229, 92, 92], [249, 212, 212]]];
const TEAM_THIN = 142;   // px: last results and SJELO in the row of a jumper
const TEAM_LUCK = 2;   // m: scale of the wind luck (95 % of the jumps of 2026 within)
const TEAM_JUDGES = 2;   // points: scale of the judges points ± trend (85 % of the jumps of winter 2026/27 within, beyond: ▲▼)
const TEAM_PARTS = [["speed", "Speed", "var(--c-speed)"], ["jump", "Jump", "var(--c-distance)"], ["judges", "Judges", "var(--c-judges)"]];

// Metres of 1 km/h: what a gate brings in metres ÷ what it brings in speed (gate trend of the event)
function metresPerKmh(comp) {
  const hill = comp.hill || {};
  const slope = comp.speed_slope;
  const value = hill.pts_gate_dgw && hill.pts_per_m && slope ? hill.pts_gate_dgw / hill.pts_per_m / slope : null;
  const ownTrend = slope >= 0.2 && slope <= 0.7 && value >= 3 && value <= 15;
  return ownTrend ? { value, own: true } : { value: METRES_PER_KMH.find(([below]) => (hill.hs || 140) < below)[1], own: false };
}

const teamMean = (values) => values.reduce((a, b) => a + b, 0) / values.length;
const teamSigned = (v) => (Math.abs(v) < 0.05 ? "0.0" : signed(v, 1));
const isNumber = (v) => v !== null && v !== undefined;

// The jumpers of a round the metres are measured against, best first by the points of the round (training: by DGW)
function teamReference(round, which) {
  const points = (j) => j.rpts;
  const usable = jumpedOf(round).filter((j) => isNumber(j.dgw) && isNumber(j.speed_dev));
  const judged = usable.length > 0 && usable.every((j) => isNumber(j.rpts) && isNumber(j.jpts));
  const list = usable.sort((a, b) => (judged ? b.rpts - a.rpts : b.dgw - a.dgw));
  const chosen = which === "top" ? list.slice(0, 10) : list.length >= 30 ? list.slice(27, 32) : [];
  if (!chosen.length) return null;
  const mean = (key) => teamMean(chosen.map((j) => j[key]));
  return { judged, dgw: mean("dgw"), speed: mean("speed_dev"), rpts: judged ? mean("rpts") : null, jpts: judged ? mean("jpts") : null };
}

// { total, speed, jump, judges } in metres behind (−) or ahead (+) of the reference; null: not measured
function teamMetres(comp, jump, reference) {
  const meter = comp.hill && comp.hill.pts_per_m;
  if (!reference || !meter || !isNumber(jump.dgw) || !isNumber(jump.speed_dev)) return null;
  const total = reference.judged ? (jump.rpts - reference.rpts) / meter : jump.dgw - reference.dgw;
  const judges = reference.judged ? (jump.jpts - reference.jpts) / meter : 0;
  const speed = (jump.speed_dev - reference.speed) * metresPerKmh(comp).value;
  return { total, speed, judges, jump: total - speed - judges };
}

// The first round of each competition; before the first one the qualification, else the last round jumped
function teamMainRounds(comp, ranks) {
  const jumped = comp.rounds.filter((r) => jumpedOf(r).length);
  const first = new Map();
  jumped.filter((r) => r.round_type === "W").forEach((r) => { if (!first.has(r.codex)) first.set(r.codex, r); });
  const single = [...first.values()].filter((r) => ranks[r.codex]);
  if (single.length) return single;
  if (first.size) return [...first.values()];
  const quali = jumped.filter((r) => r.round_type === "Q");
  return quali.length ? quali : jumped.slice(-1);
}

// The own jumpers with everything the page shows
function teamRows(comp, data, main) {
  const people = new Map();
  comp.rounds.forEach((r) => r.jumps.filter((j) => isFavourite(j) && j.fis_code).forEach((j) => {
    if (!people.has(j.fis_code)) people.set(j.fis_code, { fis: j.fis_code, name: shortName(j), nsa: j.country, born: j.birth_year, jumps: new Map() });
    people.get(j.fis_code).jumps.set(r, j);
  }));
  // the place expected: by SJELO in the start list of the qualification (data.field, sie/team.py), before any of them in the last round
  const field = new Set(data.field ? data.field.jumpers : (main.length ? main[0].jumps : []).map((j) => j.fis_code));
  const codexes = Object.keys(data.ranks);
  for (const row of people.values()) {
    const elo = data.elo[row.fis];
    row.elo = elo;
    row.expected = isNumber(elo) ? 1 + [...field].filter((fis) => fis !== row.fis && data.elo[fis] > elo).length : null;
    row.results = codexes.map((codex) => {
      const rank = data.ranks[codex][row.fis];
      if (rank) return { rank };
      const own = comp.rounds.filter((r) => r.codex === codex && row.jumps.has(r));
      const last = own[own.length - 1];
      if (last && NOT_JUMPED.includes(row.jumps.get(last).status)) return { status: row.jumps.get(last).status, date: last.date };
      return { status: [...row.jumps.values()].some((j) => j.status === "Not Qualified") ? "NQ" : "–" };
    });
    // before the first competition: the place in the qualification
    row.quali = codexes.length ? [] : main.filter((r) => r.round_type === "Q" && row.jumps.has(r))
      .map((r) => [r.tab, row.jumps.get(r).rank ?? row.jumps.get(r).rpts_rank]).filter(([, rank]) => isNumber(rank));
    row.metres = main.map((r) => (row.jumps.has(r) && jumpedOf(r).includes(row.jumps.get(r))
      ? teamMetres(comp, row.jumps.get(r), teamReference(r, teamChoice.ref)) : null));
    const measured = row.metres.filter(Boolean);
    row.mean = measured.length ? Object.fromEntries(["total", "speed", "jump", "judges"].map((k) => [k, teamMean(measured.map((m) => m[k]))])) : null;
  }
  // everywhere on the page: the best SJELO (before the event) first, those without one at the end
  return [...people.values()].sort((a, b) => (b.elo ?? -Infinity) - (a.elo ?? -Infinity) || a.name.localeCompare(b.name));
}

// «Su», «Mo»; two competitions on one day: with the end of the codex
function teamDays(rounds) {
  const day = (r) => (r.date ? weekdayDate(r.date).slice(0, 2) : r.tab);
  return rounds.map((r) => (rounds.filter((q) => day(q) === day(r)).length > 1 ? `${day(r)} ${String(r.codex || r.tab).slice(-4)}` : day(r)));
}

// ---------- what stands out: sentences by fixed rules, the serious ones first ----------
function teamNotes(comp, data, row, main, days) {
  const notes = [];
  const own = [...row.jumps];
  for (const [r, j] of own.filter(([, x]) => ["DSQ", "NPS"].includes(x.status))) {
    const card = (comp.cards || []).find((c) => c.fis_code === row.fis && c.race_date === r.date);
    notes.push([`${r.tab}: ${j.status}`, j.dsq_reason, card ? (card.card === "Red" ? "red card" : "yellow card") : ""].filter(Boolean).join(" · "));
  }
  // just missed the final round: by at most 3 points (not with knock-out pairs: there more points can be out)
  main.forEach((r, k) => {
    const next = comp.rounds.find((x) => x.codex === r.codex && x.round_type === "W" && x.round_no > r.round_no);
    const mine = row.jumps.get(r);
    if (!next || !mine || !isNumber(mine.rpts) || row.jumps.has(next) || NOT_JUMPED.includes(mine.status)) return;
    const finalists = new Set(next.jumps.map((j) => j.fis_code));
    const points = r.jumps.filter((j) => finalists.has(j.fis_code) && isNumber(j.rpts)).map((j) => j.rpts);
    const gap = points.length ? Math.min(...points) - mine.rpts : null;
    if (gap > 0 && gap <= 3) notes.push(`${days[k]}: missed the final round by ${fmt(gap)} points`);
  });
  const ranks = [...row.results.filter((r) => r.rank).map((r) => r.rank), ...row.quali.map(([, rank]) => rank)];
  if (isNumber(row.expected) && ranks.length) {
    const list = row.quali.length ? row.quali.map(([tab, rank]) => `${rank}. (${tab})`).join(" / ") : ranks.map((r) => `${r}.`).join(" / ");
    if (ranks.every((r) => row.expected - r >= 5)) notes.push(`better than expected: ${list} instead of ${row.expected}.`);
    if (ranks.every((r) => r - row.expected >= 5)) notes.push(`worse than expected: ${list} instead of ${row.expected}.`);
  }
  // from the first to the last competition: more or less out of the jump, at about the same speed (always against the Top 10)
  const metres = main.map((r) => (row.jumps.has(r) ? teamMetres(comp, row.jumps.get(r), teamReference(r, "top")) : null));
  const measured = metres.map((m, k) => [m, k]).filter(([m]) => m);
  if (measured.length > 1) {
    const [[a, i], [b, k]] = [measured[0], measured[measured.length - 1]];
    const change = b.jump - a.jump;
    if (Math.abs(change) >= 5 && Math.abs(b.speed - a.speed) < 3) {
      notes.push(`${days[k]}: ${Math.round(Math.abs(change))} m ${change > 0 ? "more" : "less"} from the jump than ${days[i]}, at the same speed`);
    }
  }
  const speeds = own.filter(([r, j]) => r.round_type === "W" && isNumber(j.speed_dev) && !NOT_JUMPED.includes(j.status)).map(([, j]) => j.speed_dev);
  if (speeds.length) {
    const mean = teamMean(speeds);
    const size = Math.round(Math.abs(mean) * metresPerKmh(comp).value);
    if (mean <= -0.5 && speeds.every((v) => v <= -0.3)) notes.push(`speed ${fmt(-mean)} km/h below the gate trend, costs about ${size} m`);
    if (mean >= 0.3 && speeds.every((v) => v >= 0.2)) notes.push(`speed ${fmt(mean)} km/h above the gate trend, brings about ${size} m`);
  }
  // the judges: all rounds of the competitions on the same side of what the others get at this distance
  const style = own.filter(([r, j]) => r.round_type === "W" && !NOT_JUMPED.includes(j.status)).map(([r, j]) => teamJudgesGap(r, j)).filter(isNumber);
  if (style.length > 1 && style.every((v) => v <= -1)) {
    const mean = teamMean(style);
    if (mean <= -1.5) notes.push(`judges points ${fmt(-mean)} lower than usual at this distance`);
  }
  const drop = teamTrainingGap(comp, row, main);
  if (drop >= 5) notes.push(`training clearly better than the competition: ${Math.round(drop)} m`);
  if (drop <= -5) notes.push(`competition clearly better than the training: ${Math.round(-drop)} m`);
  const luck = teamLuck(comp, data, row);
  if (luck && luck.rounds.length > 1 && Math.abs(luck.mean) >= 3) notes.push(`${luck.mean > 0 ? "good" : "bad"} wind luck: about ${signed(luck.mean, 1)} m per jump`);
  return notes;
}

// The judges points of a jump less those usual at its distance in the round (least squares over the round); null: not judged, a fall
function teamJudgesGap(round, jump) {
  if (round.teamJudges === undefined) {
    const points = jumpedOf(round).filter((j) => isNumber(j.jpts) && isNumber(j.distance) && j.jpts >= 45).map((j) => [j.distance, j.jpts]);
    const [mx, my] = points.length < 10 ? [0, 0] : [teamMean(points.map((p) => p[0])), teamMean(points.map((p) => p[1]))];
    const sxx = points.reduce((n, [x]) => n + (x - mx) ** 2, 0);
    const slope = points.reduce((n, [x, y]) => n + (x - mx) * (y - my), 0) / sxx;
    round.teamJudges = points.length < 10 || sxx / points.length < 1 ? null : (distance) => my + slope * (distance - mx);
  }
  return round.teamJudges && isNumber(jump.jpts) && isNumber(jump.distance) && jump.jpts >= 45 ? jump.jpts - round.teamJudges(jump.distance) : null;
}

// Metres of DGW better in the training rounds than in the first rounds of the competitions, both against the jumpers who
// were in the two rounds compared (not all jump in the training); null: fewer than two training rounds
function teamTrainingGap(comp, row, main) {
  const first = main.filter((r) => r.round_type === "W" && row.jumps.has(r) && jumpedOf(r).includes(row.jumps.get(r)));
  const training = comp.rounds.filter((r) => r.round_type === "T" && row.jumps.has(r) && jumpedOf(r).includes(row.jumps.get(r)));
  if (!first.length || training.length < 2) return null;
  const gaps = [];
  for (const t of training) for (const w of first) {
    const there = new Map(jumpedOf(w).filter((j) => isNumber(j.dgw)).map((j) => [j.fis_code, j.dgw]));
    const both = jumpedOf(t).filter((j) => isNumber(j.dgw) && there.has(j.fis_code));
    const mine = both.find((j) => j.fis_code === row.fis);
    if (!mine || both.length < 15) continue;
    gaps.push((mine.dgw - teamMean(both.map((j) => j.dgw))) - (there.get(row.fis) - teamMean(both.map((j) => there.get(j.fis_code)))));
  }
  return gaps.length > 1 ? teamMean(gaps) : null;
}

// The whole team: is the speed a matter of all (rather skis or wax) or of one (rather the inrun)?
function teamSpeedNote(rows) {
  const means = rows.map((row) => {
    const speeds = [...row.jumps].filter(([r, j]) => r.round_type === "W" && isNumber(j.speed_dev) && !NOT_JUMPED.includes(j.status)).map(([, j]) => j.speed_dev);
    return speeds.length ? { row, mean: teamMean(speeds) } : null;
  }).filter(Boolean);
  if (means.length < 3) return null;
  const mean = teamMean(means.map((m) => m.mean));
  const slow = means.filter((m) => m.mean < -0.1);
  if (mean <= -0.3 && slow.length >= 0.75 * means.length) return `speed ${fmt(-mean)} km/h below the gate trend, ${slow.length} of ${means.length} jumpers: rather skis or wax`;
  const low = means.filter((m) => m.mean <= -0.5);
  const others = means.filter((m) => m !== low[0]);
  if (low.length === 1 && teamMean(others.map((m) => m.mean)) > -0.2) return `only ${low[0].row.name} is slow (${signed(low[0].mean, 1)} km/h), the others are not: rather the inrun`;
  return null;
}

// Wind luck of a jump in m: what the wind gave against the median of the round + what the wind points gave; the metres per m/s:
// one value for the event, each jumper compared with himself (team.wind)
function teamLuck(comp, data, row) {
  const all = teamLuckRounds(comp, data, row);
  const wanted = all.some((x) => x.round.round_type === "W") ? "W" : "Q";
  const rounds = all.filter((x) => x.round.round_type === wanted);
  return rounds.length ? { rounds, mean: teamMean(rounds.map((r) => r.value)) } : null;
}

// every round of his with wind and wind points, training and trial round too
function teamLuckRounds(comp, data, row) {
  const meter = comp.hill && comp.hill.pts_per_m;
  if (!meter || !data.wind) return [];
  return [...row.jumps].filter(([r, j]) => data.wind[r.round_id] && isNumber(j.wind) && isNumber(j.wpts) && !NOT_JUMPED.includes(j.status)).map(([round, jump]) => {
    const m = data.wind[round.round_id];
    return { round, jump, median: m.wind, value: (jump.wind - m.wind) * m.slope + (jump.wpts - m.wpts) / meter };
  });
}

// ---------- the parts of the page ----------
function teamRankColor(rank) {
  if (!isNumber(rank)) return "";
  let from = 1;
  for (const [to, strong, light] of TEAM_RANKS) {
    if (rank <= to || to === 80) {
      const t = Math.min(1, (rank - from) / (to - from));
      return `rgb(${strong.map((v, i) => Math.round(v + t * (light[i] - v))).join(",")})`;
    }
    from = to + 1;
  }
  return "";
}

// Speed ± gate trend as a bar from the middle of the cell: + to the right green, − to the left red; the whole half: 1 km/h
function teamSpeedBar(v) {
  const width = 50 * Math.min(1, Math.abs(v));
  const [a, b] = v < 0 ? [50 - width, 50] : [50, 50 + width];
  const color = v < 0 ? "rgba(229,72,72,.6)" : "rgba(56,168,82,.6)";
  return ` style="background:linear-gradient(90deg,transparent ${a}%,${color} ${a}% ${b}%,transparent ${b}%) center/100% 66% no-repeat,` +
    `linear-gradient(#888,#888) top/1px 4px no-repeat,linear-gradient(#888,#888) bottom/1px 4px no-repeat"`;   // the middle: not through the number
}

const teamName = (row) => jumperLink(row.fis, escapeHtml(row.name));

// the card for this DSQ or NPS: its symbol beside the status, the tooltip as in the lists
function teamDsqCard(comp, fis, status, day) {
  const card = ["DSQ", "NPS"].includes(status) && (comp.cards || []).find((c) => c.fis_code === fis && c.race_date === day);
  return card ? `<i class="card name-card ${cardClass(card)}" title="${escapeHtml(cardChainLines([card]).join("\n"))}"></i>` : "";
}

function teamCell(comp, round, jump) {
  if (!jump) return "<td></td>";
  if (NOT_JUMPED.includes(jump.status)) return `<td class="off">${jump.status}${teamDsqCard(comp, jump.fis_code, jump.status, round.date)}</td>`;
  const rank = jump.round_rank ?? jump.rpts_rank ?? jump.dgw_rank;
  const of = jumpedOf(round).length;
  const title = escapeHtml([`${round.tab} ${round.label}`, isNumber(rank) ? `Rank ${rank} / ${of}` : "", isNumber(jump.distance) ? `${fmt(jump.distance)} m` : "",
    isNumber(jump.dgw) ? `DGW ${fmt(jump.dgw)} m` : "", isNumber(jump.speed_dev) ? `Speed ± gate trend ${signed(jump.speed_dev, 1)} km/h` : ""].filter(Boolean).join("\n"));
  const kind = teamChoice.cells;
  const value = kind === "rank" ? rank : kind === "dgw" ? jump.dgw : jump.speed_dev;
  if (!isNumber(value)) return `<td title="${title}">–</td>`;
  if (kind === "speed") return `<td title="${title}"${teamSpeedBar(value)}>${signed(value, 1)}</td>`;
  const color = teamRankColor(kind === "dgw" ? jump.dgw_rank : rank);   // the colour goes with the number shown
  return `<td title="${title}"${color ? ` style="background-color:${color}"` : ""}>${kind === "dgw" ? fmt(value) : value}</td>`;
}

// The columns of teamTable for SJELO instead of the rounds, one per individual competition: { heads, cells(row), axis } (as Event › SJELO,
// sjeloField, but the bars lie: right and green better, left and red worse; the same scale in all). null: no competition yet
function teamSjelo(comp, rows, data) {
  const codexes = Object.keys(data.ranks);
  const fields = codexes.map((codex) => new Map(sjeloField(data.ranks[codex], data.elo).map((x) => [x.fis, x])));
  const values = rows.flatMap((row) => fields.map((f) => f.get(row.fis)).filter(Boolean).flatMap((x) => [x.elo, x.reached]));
  if (!values.length) return null;
  const least = Math.min(...values), most = Math.max(...values);
  const step = [50, 100, 200].find((s) => (most - least) / s <= 4) || 500;
  const low = Math.floor(least / step) * step, high = Math.max(low + step, Math.ceil(most / step) * step);
  const at = (v) => (100 * (v - low)) / (high - low);
  const ticks = Array.from({ length: Math.round((high - low) / step) + 1 }, (_, i) => low + i * step);
  const lines = ticks.map((t) => `<s style="left:${at(t)}%"></s>`).join("");
  return {
    heads: codexes.map((codex) => {
      const round = comp.rounds.find((r) => r.codex === codex && r.round_type === "W");
      return `<th class="line" title="From his SJELO to the SJELO that belongs to his place in this field (5th = the 5th best SJELO); number: difference">` +
        `${weekdayDate(round.date)} · ${escapeHtml(String(codex).slice(-4))}</th>`;
    }).join(""),
    cells: (row) => fields.map((f) => {
      const x = f.get(row.fis);
      if (!x) return `<td class="line sjelo"><div>${lines}</div></td>`;
      const diff = x.reached - x.elo, from = at(Math.min(x.elo, x.reached));
      return `<td class="line sjelo" title="SJELO ${x.expected}. ${x.elo}\nRank ${x.rank}. ${x.reached}"><div>${lines}` +
        `<i style="left:${from}%;width:${at(Math.max(x.elo, x.reached)) - from}%;background:${diff < 0 ? SJELO_DOWN : SJELO_UP}"></i>` +
        `<b style="left:${at(x.elo)}%"></b><em class="${diff < 0 ? "minus" : "plus"}" style="left:${at(x.reached)}%">${diff < 0 ? "−" : ""}${Math.abs(diff)}</em></div></td>`;
    }).join(""),
    axis: (rest) => `<tr class="sjelo-axis"><td class="name muted">SJELO</td>${fields.map(() =>
      `<td class="line sjelo"><div>${ticks.map((t) => `<span style="left:${at(t)}%">${t}</span>`).join("")}</div></td>`).join("")}<td class="line" colspan="${rest}"></td></tr>`,
  };
}

// Rank, Speed, DGW: a column per round, as wide in all three (table.rounds); SJELO: the bars, the place expected and the final ranks
function teamTable(comp, rows, rounds, days, data) {
  // before the first competition: the place expected only
  const sjelo = teamChoice.cells === "sjelo" ? teamSjelo(comp, rows, data) || { heads: "", cells: () => "", axis: () => "" } : null;
  const line = (r, i) => (i === 0 || (r.date !== rounds[i - 1].date) ? " line" : "");
  const day = (comp.rounds.find((r) => r.date) || {}).date;
  const elo = data.elo_date ? ` (list of ${longDate(data.elo_date)})` : "";
  return `<table class="team-table${sjelo ? "" : " rounds"}"${sjelo ? "" : ` style="--rounds:${rounds.length}"`}><thead><tr><th class="name">Name</th>` +
    (sjelo ? sjelo.heads : rounds.map((r, i) => `<th class="${line(r, i)}" title="${escapeHtml(`${r.label} · ${weekdayDate(r.date)}`)}">${r.tab}</th>`).join("")) +
    (!sjelo ? "" : `<th class="line" title="Place expected: by SJELO before the event${elo} ${!data.field ? "among the jumpers of the last round" : data.field.kind === "Q" ? "in the start list of the qualification" : "in the start list of the 1st round"}">Exp.</th>` +
    days.map((d) => `<th title="Final rank of the competition; ▲▼ places better or worse than expected (from 3 places on)">${d}</th>`).join("")) + "</tr></thead><tbody>" +
    rows.map((row) => `<tr data-fis="${row.fis}"><td class="name">${teamName(row)}${cardMark(row.fis, day)}</td>` +
      (sjelo ? sjelo.cells(row) : rounds.map((r, i) => teamCell(comp, r, row.jumps.get(r)).replace("<td", `<td data-c="${line(r, i).trim()}"`)).join("")) +
      (!sjelo ? "" : `<td class="line exp"${row.elo ? ` title="SJELO ${row.elo}"` : ""}>${row.expected ?? "–"}</td>` +
      row.results.map((r) => {
        if (!r.rank) return `<td class="off">${r.status}${teamDsqCard(comp, row.fis, r.status, r.date)}</td>`;
        const better = isNumber(row.expected) ? row.expected - r.rank : 0;
        return `<td class="final" style="background-color:${teamRankColor(r.rank)}">${r.rank}${Math.abs(better) >= 3 ? `<small class="${better > 0 ? "up" : "down"}">${better > 0 ? "▲" : "▼"}${Math.abs(better)}</small>` : ""}</td>`;
      }).join("")) + "</tr>").join("") + (sjelo ? sjelo.axis(days.length + 1) : "") + (teamChoice.cells === "speed" && rows.length > 1 ? teamSpeedRow(rows, rounds, line) : "") + "</tbody></table>";
}

// The mean speed of the own jumpers per round
function teamSpeedRow(rows, rounds, line) {
  return `<tr class="mean"><td class="name">Mean of the team</td>` + rounds.map((r, i) => {
    const speeds = rows.map((row) => row.jumps.get(r)).filter((j) => j && isNumber(j.speed_dev) && !NOT_JUMPED.includes(j.status)).map((j) => j.speed_dev);
    return `<td data-c="${line(r, i).trim()}"${speeds.length > 1 ? `${teamSpeedBar(teamMean(speeds))}>${teamSigned(teamMean(speeds))}` : ">"}</td>`;
  }).join("") + "</tr>";
}

function teamMetreBars(rows, days) {
  const shown = rows.filter((r) => r.mean);
  if (!shown.length) return '<p class="muted">Not enough jumpers or values for this comparison.</p>';
  const side = (row, sign) => TEAM_PARTS.reduce((n, [key]) => n + Math.max(0, sign * row.mean[key]), 0);
  const low = Math.max(5, ...shown.map((r) => side(r, -1))), high = Math.max(2, ...shown.map((r) => side(r, 1)));
  const x = (v) => (100 * (v + low)) / (low + high);
  const step = low + high > 30 ? 10 : 5;
  const ticks = [];
  for (let v = -Math.floor(low / step) * step; v <= high; v += step) ticks.push(v);
  const grid = ticks.map((v) => `<i class="tick${v ? "" : " zero"}" style="left:${x(v)}%"></i>`).join("");
  return `<div class="team-legend">${TEAM_PARTS.map(([, name, color]) => `<span><i style="background:${color}"></i>${name}</span>`).join("")}</div>` +
    '<div class="team-bars">' + shown.map((row) => {
      let [left, right] = [0, 0];
      const parts = TEAM_PARTS.map(([key, , color]) => {
        const v = row.mean[key];
        const from = v < 0 ? (left += v) : (right += v) - v;
        return `<b style="left:${x(from)}%;width:${(100 * Math.abs(v)) / (low + high)}%;background:${color}"></b>`;
      }).join("");
      const lines = [["", row.mean], ...(row.metres.length > 1 ? row.metres.map((m, k) => [`${days[k]}: `, m]) : [])].filter(([, m]) => m)
        .map(([d, m]) => `${d}${signed(m.total, 1)} m · ${TEAM_PARTS.map(([key, name]) => `${name} ${signed(m[key], 1)} m`).join(" · ")}`);
      const part = row.metres.length > 1 && row.metres.some((m) => !m);
      return `<div class="team-bar" data-fis="${row.fis}" title="${escapeHtml(lines.join("\n"))}"><span class="name">${teamName(row)}` +
        `${part ? ` <small>${days.filter((d, k) => row.metres[k]).join(", ")}</small>` : ""}</span><span class="track">${grid}${parts}</span>` +
        `<span class="sum">${signed(row.mean.total, 1)}</span></div>`;
    }).join("") + `<div class="team-bar axis"><span class="name"></span><span class="track">${ticks.map((v) =>
      `<em style="left:${x(v)}%">${v ? signed(v) : "0"}</em>`).join("")}</span><span class="sum">m</span></div></div>`;
}

// ---------- beyond the event: form, starting places, cards, selection (sie/team.py, more) ----------
// The SJELO on the last day of the event and its change over 4 weeks
function teamElo(row, form) {
  const values = form.elo[row.fis] || [];
  const last = values[values.length - 1];
  const day = form.dates.length ? jovMs(form.dates[form.dates.length - 1]) - 28 * 86400000 : 0;
  const before = values[form.dates.findLastIndex((d) => jovMs(d) <= day)];
  return { last: last ?? null, change: isNumber(last) && isNumber(before) ? last - before : null };
}
const teamChange = (change) => (change === null ? "" : change ? signed(change) : "0");
const teamTrend = (change) => (change >= 10 ? "up" : change <= -10 ? "down" : "");

function teamPlaces(places) {
  if (!places.length) return "";
  const person = (p, sign) => (p ? `<span data-no-i18n>${jumperLink(p.fis_code, escapeHtml(p.name))}</span> <small>${sign}${p.gap}</small>` : "–");
  return `<table class="team-table team-more"><thead><tr><th class="name team-sub" title="World Cup or Continental Cup and nation">Quota</th><th title="Starting places valid in the period of the event">This period</th>` +
    `<th title="Starting places of the next period, from the list as it stands at the end of this period or today">Next period</th>` +
    `<th class="left" title="The last jumper of the nation in the list and his points ahead of the first one outside">Last in the list</th>` +
    `<th class="left" title="The next jumper of the nation and the points he lacks for a place; –: the nation has its most places from the list, or nobody with points">Next one, points missing</th></tr></thead><tbody>` +
    places.map((p) => p.rows.map((r) => `<tr><td class="name">${rankingFlag(r.nsa)}${escapeHtml(r.nsa)} ${p.kind} <small>${p.label}</small></td><td>${r.now}</td>` +
      `<td class="${r.then > r.now ? "up" : r.then < r.now ? "down" : ""}"><b>${r.then}</b></td><td class="left">${person(r.last, "+")}</td><td class="left">${person(r.next, "−")}</td></tr>`).join("")).join("") +
    "</tbody></table>";
}

const teamCuts = (cuts) => cuts.map((c) => `<p class="team-foot"><b class="down">${escapeHtml(c.nsa)} −${c.quota_cut}</b> <span>quota cut from a red card</span>: ` +
  `<span data-no-i18n>${escapeHtml(c.quota_events || "")} · ${jumperLink(c.fis_code, escapeHtml(c.name))}</span></p>`).join("");

function teamCards(rows, cards) {
  const found = rows.filter((row) => cards[row.fis]);
  if (!found.length) return '<p class="muted">No open card.</p>';
  return `<ul class="team-notes">${found.map((row) => {
    const c = cards[row.fis];
    const lines = [];
    if (c.suspended) lines.push(c.suspended.from ? `suspended, may start again from ${longDate(c.suspended.from)}` : "suspended");
    if (c.red) lines.push(`${c.provisional ? "red card, not yet in the list of the FIS" : "red card"}, valid until ${longDate(c.red)}`);
    if (c.yellow) lines.push(`yellow card, open until ${longDate(c.yellow)}: the next one is red`);
    return `<li data-fis="${row.fis}">${teamName(row)}<ul>${lines.map((l) => `<li>${l}</li>`).join("")}</ul></li>`;
  }).join("")}</ul>`;
}

function teamNations(main, days, own) {
  return main.map((r, k) => {
    const by = new Map();
    jumpedOf(r).filter((j) => isNumber(j.dgw) && j.country).forEach((j) => by.set(j.country, [...(by.get(j.country) || []), j]));
    const list = [...by].filter(([, jumps]) => jumps.length >= 4).map(([nsa, jumps]) => {
      const best = jumps.sort((a, b) => b.dgw - a.dgw).slice(0, 4);
      return { nsa, best, value: teamMean(best.map((j) => j.dgw)) };
    }).sort((a, b) => b.value - a.value);
    if (list.length < 2) return "";
    const most = Math.max(list[0].value - list[list.length - 1].value, 5);
    return `<div class="team-nation"><h4>${main.length > 1 ? days[k] : `${r.tab} ${r.label}`}</h4>` + list.map((n, i) => {
      const gap = list[0].value - n.value;
      return `<div class="team-bar nation${own.has(n.nsa) ? " own" : ""}" title="${escapeHtml(n.best.map((j) => `${fmt(j.dgw)} m · ${shortName(j)}`).join("\n"))}">` +
        `<span class="rank">${i + 1}.</span><span class="nsa">${rankingFlag(n.nsa)}${escapeHtml(n.nsa)}</span>` +
        `<span class="track"><b style="left:0;width:${(100 * gap) / most}%"></b></span><span class="sum">${i ? `−${fmt(gap)}` : fmt(n.value)}</span></div>`;
    }).join("") + "</div>";
  }).join("");
}

// DGW over the rounds: a line per own jumper, names on the right, hover and click as in the other charts (favSelect).
// Behind them, pale, the bands of the ranks as in DGW · Compare rounds (dgwBandSeries), cut off below
// the scale of the own jumpers. paint: the rows of the tables follow.
function teamCourse(element, rounds, paint) {
  const slots = rounds.filter((r) => jumpedOf(r).some((j) => isNumber(j.dgw)));
  const lines = new Map();
  const make = (fis, base) => {
    const points = slots.flatMap((r, slot) => jumpedOf(r).filter((j) => j.fis_code === fis && isNumber(j.dgw)).map((jump) => ({ slot, jump, round: r })));
    return points.length ? { ...base, points } : null;
  };
  for (const [fis, fav] of favouriteColors(slots)) {
    const line = make(fis, { short: fav.short, color: fav.color });
    if (line) lines.set(fis, line);
  }
  if (!lines.size) { element.outerHTML = '<p class="muted">No DGW in the rounds shown.</p>'; return; }
  const cfg = { value: (j) => j.dgw };
  const at = cfg.value;
  const favLines = new Map();
  const sync = () => {
    favFocus.sync(lines, (fis, color) => { const line = make(fis, { color }); return line && { ...line, short: line.points[0].jump.short }; });
    favLines.clear();
    for (const [fis, line] of lines) favLines.set(fis, { color: line.color, points: line.points.map((p) => [p.slot, at(p.jump)]), slots: line.points.map((p) => p.slot) });
  };
  sync();
  const sorted = slots.map((r) => jumpedOf(r).map(at).filter(isNumber).sort((a, b) => b - a));
  const bands = dgwBandSeries(sorted, slots.map((r) => r.tab), undefined, undefined, BANDS_PALE).map((s) => ({ ...s, z: 1 }));
  const range = () => {
    const values = [...sorted.map((list) => list[0]), ...[...lines.values()].flatMap((l) => l.points.map((p) => at(p.jump)))];
    const step = Math.max(...values) - Math.min(...values) > 35 ? 10 : 5;
    return { min: Math.floor((Math.min(...values) - 1) / step) * step, max: Math.ceil((Math.max(...values) + 1) / step) * step, interval: step };
  };
  const balls = () => [...lines].sort(([a], [b]) => favFocus.has(a) - favFocus.has(b)).flatMap(([fis, line]) => line.points.map((p) => ({
    value: [p.slot, at(p.jump)], jump: p.jump, round: p.round, symbolSize: phone() ? 11 : 14,
    itemStyle: { color: sphere(line.color), borderColor: "#fff", borderWidth: 1.5, opacity: favFocus.has(fis) ? 1 : 0.2 } })));
  const right = () => dgw3Right(lines, slots.length - 1, cfg);
  const option = {
    animation: false,
    grid: { left: 60, right: right(), top: 40, bottom: 30 },
    legend: { type: "scroll", top: 6, left: 60, width: element.clientWidth - 100, itemWidth: 12, itemHeight: 9, itemGap: 10, textStyle: { fontSize: 11 }, selectedMode: false,
              data: DGW_BANDS.map(([name]) => name).filter((name) => bands.some((s) => s.name === name && s.data.some(Boolean))) },
    tooltip: { trigger: "item", borderColor: "#e06666", padding: [6, 10], formatter: (p) => (p.data && p.data.tip ? p.data.tip
      : p.data && p.data.jump ? tooltip(p.data.jump, p.data.round) : "") },
    xAxis: { type: "category", data: slots.map((r) => r.tab), axisTick: { show: false }, axisLabel: { fontSize: phone() ? 9 : 12, interval: 0 } },
    yAxis: { type: "value", name: "DGW [m]", nameLocation: "middle", nameGap: 44, nameTextStyle: { fontWeight: 600, fontSize: 12 },
             axisLabel: { fontSize: 11, formatter: "{value} m" }, ...range() },
    toolbox: { right: 4, top: 0, itemSize: 12, feature: { saveAsImage: { title: "Save as PNG" } } },
    series: [...bands, favSegments(favLines), breakSeries(roundBreaks(slots, true), true, range().max),
      { id: "favBalls", type: "scatter", z: 6, symbol: "circle", data: balls() }],
  };
  const chart = makeChart(element, option);
  let names = [];
  const update = () => { if (!chart.isDisposed()) names = dgw3Names(chart, lines, slots.length - 1, cfg, at); };
  favSelect(chart, favLines, () => {
    sync();
    chart.setOption({ grid: { right: right() }, yAxis: range(), series: [{ id: "favBalls", data: balls() }] });
    update();
    paint();
  }, (x, y) => { const hit = names.find(([, x1, x2, h]) => x >= x1 && x <= x2 && Math.abs(y - h) <= 7); return hit ? hit[0] : null; });
  new ResizeObserver(() => requestAnimationFrame(update)).observe(element);
}

// ---------- the view ----------
// The final ranks, SJELO and wind of the event (sie/team.py), also for Event › SJELO
async function teamData(comp) {
  if (!TEAM_DATA.has(comp.comp_id)) TEAM_DATA.set(comp.comp_id, getJson(`/api/competition/${comp.comp_id}/team`));
  try {
    return await TEAM_DATA.get(comp.comp_id);
  } catch (error) {
    TEAM_DATA.delete(comp.comp_id);
    throw error;
  }
}

async function renderTeam(workspace) {
  const comp = state.comp;
  const chosen = [...state.favNsas].sort();
  if (!chosen.length && !(state.myTeam.on && state.myTeam.members.length)) {
    workspace.innerHTML = '<p class="placeholder">Choose your team with the star ★ at the top right: a nation or myTeam.</p>';
    return;
  }
  if (!comp.rounds.some((r) => r.jumps.some(isFavourite))) {
    workspace.innerHTML = '<p class="placeholder">No jumper of your team in this event.</p>';
    return;
  }
  const page = document.createElement("section");
  page.className = "team-page";
  page.innerHTML = '<p class="placeholder">Loading …</p>';
  workspace.append(page);
  let data;
  try {
    data = await teamData(comp);
  } catch (error) {
    if (page.isConnected) page.innerHTML = `<p class="placeholder">${escapeHtml(error.message)}</p>`;
    return;
  }
  if (page.isConnected) drawTeam(page, comp, data);   // else: another view opened meanwhile
}

function drawTeam(page, comp, data) {
  const main = teamMainRounds(comp, data.ranks);
  const rows = teamRows(comp, data, main);
  const days = teamDays(main);
  const finals = teamDays(Object.keys(data.ranks).map((codex) => comp.rounds.find((r) => r.codex === codex && r.round_type === "W")));
  const rounds = comp.rounds.filter((r) => !state.hiddenRounds.has(r.tab) && jumpedOf(r).length);
  const team = [state.myTeam.on && state.myTeam.members.length ? "myTeam" : "", ...[...state.favNsas].sort()].filter(Boolean).join(" · ");
  const notes = rows.map((row) => [row, teamNotes(comp, data, row, main, days)]).filter(([, list]) => list.length);
  const toggles = (list, on, name) => `<div class="ref-toggles" data-choice="${name}">` + list.map(([key, label, title]) =>
    `<button data-key="${key}"${title ? ` title="${title}"` : ""} class="${key === on ? "on" : ""}">${label}</button>`).join("") + "</div>";
  const kmh = metresPerKmh(comp);
  const speedNote = `1 km/h = ${fmt(kmh.value)} m: ${kmh.own ? "estimated from the gates of this event" : "usual for this hill size, no usable value from the gates here"}`;
  const rest = "Jump: the rest, take-off, flight and equipment together";
  const versus = TEAM_REFS.find(([key]) => key === teamChoice.ref);
  const mainNames = main.map((r) => r.tab).join(" + ");
  const nations = teamNations(main, days, new Set(rows.map((r) => r.nsa)));
  const cellNotes = { rank: "rank of the round", dgw: "distance corrected for gate and wind", speed: "speed ± gate trend in km/h",
    sjelo: !finals.length ? "No individual competition with a result yet." : "dot: SJELO before the event · bar: to the SJELO that belongs to his place in this field" };
  const whole = teamSpeedNote(rows);
  const before = !main.some((r) => r.round_type === "W");   // before the first competition: field and places on top
  const blocks = {
    notes: `<div class="team-block"><h3>What stands out</h3>${notes.length || whole ? `<ul class="team-notes">${whole ? `<li><b>Team</b><ul><li>${escapeHtml(whole)}</li></ul></li>` : ""}${notes.map(([row, list]) =>
      `<li data-fis="${row.fis}">${teamName(row)}<ul>${list.map((n) => `<li>${escapeHtml(n)}</li>`).join("")}</ul></li>`).join("")}</ul>` : '<p class="muted">Nothing special.</p>'}</div>`,
    jumpers: `<div class="team-block"><h3>Jumpers ${toggles(TEAM_CELLS, teamChoice.cells, "cells")}<span>${cellNotes[teamChoice.cells]}</span></h3>` +
    `<div class="team-scroll">${teamTable(comp, rows, rounds, finals, data)}</div></div>`,
    metres: `<div class="team-block"><h3>Where are the metres?<span>${mainNames} · ${versus[2]}</span></h3>${teamMetreBars(rows, days)}` +
    `<p class="muted team-foot"><span>Wind and gate are taken out</span> · <span>${speedNote}</span> · <span>${rest}</span></p></div>`,
    course: `<div class="team-block"><h3>DGW over the rounds<span><span>bands: DGW of the ranks</span> · <span>click lines, balls or names to compare them (again: release)</span></span></h3>` +
    '<div class="chart full team-chart"></div></div>',
    nations: nations ? `<div class="team-block"><h3>Nations<span>DGW of the best four, behind the best nation in m</span></h3><div class="team-nations">${nations}</div></div>` : "",
    places: `<div class="team-block"><h3>Field strength, places and cards</h3><ul class="team-notes"><li><b class="team-sub">Field strength</b><div><span class="team-field muted">…</span> <span class="muted">SJP points for the win</span></div></li></ul>` +
      '<div class="team-scroll" data-more="places"><p class="muted">Loading …</p></div></div>',
  };
  // two columns; order: on narrow screens (one column, app.css)
  const order = before ? ["places", "notes", "jumpers", "metres", "course", "nations"] : ["notes", "jumpers", "places", "course", "nations", "metres"];
  order.forEach((key, n) => { blocks[key] = blocks[key].replace("<div ", `<div style="--order:${n}" `); });
  const pair = before ? [["places", "notes", "metres"], ["jumpers", "course", "nations"]] : [["notes", "places", "nations"], ["jumpers", "course", "metres"]];
  page.innerHTML =
    `<div class="team-head"><h2>Team <span data-no-i18n>${escapeHtml(team)}</span></h2><span class="muted">${rows.length} jumpers</span>` +
    `<label>Compared with ${toggles(TEAM_REFS, teamChoice.ref, "ref")}</label></div>` +
    `<div class="team-grid">${pair.map((keys) => `<div class="team-col">${keys.map((key) => blocks[key]).join("")}</div>`).join("")}</div>` +
    `<div class="team-people"><h3>Jumper by jumper${dgwToggles()}<span>judges: the points and ± the usual at this distance in the round</span></h3>` +
    rows.map((row) => `<section class="team-block team-card" data-card="${row.fis}"><h3>${teamName(row)}<span class="facts"></span></h3><div class="team-charts"></div></section>`).join("") + "</div>";
  I18N.now(page);
  page.querySelectorAll("[data-choice]").forEach((box) => box.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;
    teamChoice[box.dataset.choice] = button.dataset.key;
    const own = state.charts.filter((c) => page.contains(c.getDom()));
    own.forEach((c) => c.dispose());
    state.charts = state.charts.filter((c) => !own.includes(c));
    drawTeam(page, comp, data);
  }));
  // pointer on a jumper anywhere on the page: the others pale, as in the chart; a click on the name opens him
  const paint = () => page.querySelectorAll("[data-fis]").forEach((el) => el.classList.toggle("pale", !favFocus.has(Number(el.dataset.fis))));
  const follow = (part) => {
    if (touchUi()) return;
    part.querySelectorAll("[data-fis]").forEach((el) => {
      el.addEventListener("mouseenter", () => favFocus.hover(Number(el.dataset.fis)));
      el.addEventListener("mouseleave", () => favFocus.hover(null));
    });
  };
  follow(page);
  shortGolf(page.querySelector(".team-field"), comp);   // with the tooltip of Overview › Short
  const more = drawTeamMore(page, comp, rows, follow);
  teamPeople(page, comp, data, rows, more);
  const element = page.querySelector(".team-chart");
  element.style.height = `${Math.max(320, Math.min(480, rows.length * 20 + 180))}px`;
  teamCourse(element, rounds, paint);
}

// Form, places and cards: a request of its own, the event itself is shown before; returns the answer (null: failed)
async function drawTeamMore(page, comp, rows, follow) {
  const grid = page.querySelector(".team-grid");
  const fis = rows.map((r) => r.fis).sort((a, b) => a - b).join(",");
  const nsas = [...new Set([...state.favNsas, ...rows.map((r) => r.nsa)])].filter((n) => rows.some((r) => r.nsa === n)).sort().join(",");
  const address = `/api/competition/${comp.comp_id}/team/more?fis=${fis}&nsa=${nsas}`;
  if (!TEAM_MORE.has(address)) TEAM_MORE.set(address, getJson(address));
  const places = grid.querySelector('[data-more="places"]');
  let more;
  try {
    more = await TEAM_MORE.get(address);
  } catch (error) {
    TEAM_MORE.delete(address);
    places.innerHTML = `<p class="muted">${escapeHtml(error.message)}</p>`;
    return null;
  }
  if (!grid.isConnected) return null;
  places.innerHTML = `${teamPlaces(more.places)}${teamCuts(more.cuts)}<h4 class="team-sub">Cards</h4>${teamCards(rows, more.cards)}`;
  I18N.now(places);
  follow(places);
  return more;
}

// ---------- jumper by jumper: seven charts each, drawn when they come into sight ----------
function teamPeople(page, comp, data, rows, more) {
  const drawn = [];
  const draw = async (card) => {
    const row = rows.find((r) => r.fis === Number(card.dataset.card));
    const box = card.querySelector(".team-charts");
    box.innerHTML = '<p class="muted">Loading …</p>';
    try {
      const [person, beyond] = await Promise.all([jumperData(row.fis), more]);
      if (!card.isConnected) return;
      drawn.push(teamCharts(card, box, comp, data, row, person, beyond));
    } catch (error) {
      if (card.isConnected) box.innerHTML = `<p class="muted">${escapeHtml(error.message)}</p>`;
    }
  };
  const observer = new IntersectionObserver((entries) => {
    if (!page.isConnected) { observer.disconnect(); return; }
    entries.filter((e) => e.isIntersecting).forEach((e) => { observer.unobserve(e.target); draw(e.target); });
  }, { rootMargin: "300px 0px" });
  page.querySelectorAll(".team-card").forEach((card) => observer.observe(card));
  // the parts of the DGW shown: the same choice as on the jumper page
  page.querySelectorAll(".team-people .dgw-toggles button").forEach((button) => button.addEventListener("click", () => {
    const part = button.dataset.part;
    if (state.dgwParts.has(part)) state.dgwParts.delete(part); else state.dgwParts.add(part);
    button.classList.toggle("on", state.dgwParts.has(part));
    drawn.forEach((again) => again());
  }));
}

// The charts of one jumper; returns the function that draws speed and DGW again
function teamCharts(card, box, comp, data, row, person, more) {
  const lastDay = comp.rounds.map((r) => r.date).filter(Boolean).sort().pop() || comp.date;
  if (more) {
    const elo = teamElo(row, more.form);
    const [rank, sjp] = [more.form.rank[row.fis], more.form.sjp[row.fis]];
    card.querySelector(".facts").innerHTML = [isNumber(elo.last) ? `<span><span title="${TEAM_HEADS.elo}">SJELO</span> ${rank ? `<b>${rank}.</b> ` : ""}<small>${elo.last} <span>pts</span></small>` +
        `${elo.change === null ? "" : ` <span class="${teamTrend(elo.change)}"><b>${teamChange(elo.change)}</b> <span>in 4 weeks</span></span>`}</span>` : "",
      sjp ? `<span><span title="${TEAM_HEADS.sjp}">SJP52</span> <b>${sjp[0]}.</b> <small>${sjp[1]} <span>pts</span></small></span>` : "",
      ...more.cups.filter((c) => c.jumpers[row.fis]).map((c) => `<span class="${c.provisional ? "prov" : ""}"><span>${c.label}</span> <b>${c.jumpers[row.fis][0]}.</b> <small>${c.jumpers[row.fis][1]}</small></span>`)]
      .filter(Boolean).join("");
  }
  const luck = new Map(teamLuckRounds(comp, data, row).map((x) => [x.round.round_id, x.value]));
  const jumps = teamJumps(comp, row, person).map((x) => ({ ...x, luck: luck.get(x.round.round_id) ?? null }));
  const speeds = jumps.map((x) => x.jump.speed_dev).filter(isNumber);
  const lucks = jumps.map((x) => x.luck).filter(isNumber);
  const gaps = jumps.map((x) => x.gap).filter(isNumber);
  const winds = jumps.map((x) => x.jump.wind).filter(isNumber);
  const windMost = Math.max(1, Math.ceil(2 * Math.max(0, ...jumps.flatMap((x) => [x.jump.wind, ...(x.others ? [x.others.low, x.others.median, x.others.high] : [])]).filter(isNumber).map(Math.abs))) / 2);   // m/s: full steps of 0.5
  const head = (name, tip, values, digits) => `<h4 title="${tip}">${name}${values.length ? ` <span>Mean ${signedText(Number(teamMean(values).toFixed(digits)) || 0, digits)}</span>` : ""}</h4>`;
  // speed, wind, wind luck, DGW and judges: a row per round, the same rounds at the same height
  box.innerHTML = `<div class="speed">${head("Speed ± trend [km/h]", TEAM_HEADS.speed, speeds, 2)}${teamBarRows(jumps, 1, 2, (x) => x.jump.speed_dev)}</div>` +
    `<div class="wind">${head("Wind [m/s]", TEAM_HEADS.wind, winds, 2)}${teamBarRows(jumps, windMost, 2, (x) => x.jump.wind, null,
      { label: (x) => (isNumber(x.jump.gate) ? `G${x.jump.gate}` : "–"), mark: (x) => x.others && x.others.median, range: (x) => x.others && [x.others.low, x.others.high] })}</div>` +
    `<div class="luck">${head("Wind luck [m]", TEAM_HEADS.luck, lucks, 1)}${teamBarRows(jumps, TEAM_LUCK, 1, (x) => x.luck)}</div>` +
    `<div><h4 title="${TEAM_HEADS.dgw}">DGW [m]</h4><div class="team-lines dgw"></div></div>` +
    `<div class="judges">${head("Judges ± trend", TEAM_HEADS.judges, gaps, 1)}${teamBarRows(jumps, TEAM_JUDGES, 1, (x) => x.gap, (x) => x.jump.jpts)}</div>` +
    `<div class="wide first"><div class="jov-chart last"></div></div><div class="wide end"><h4 title="${TEAM_HEADS.elo}">SJELO<span>last 10 weeks</span></h4><div class="jov-chart elo"></div></div>`;
  const again = () => { const part = box.querySelector(".team-lines.dgw"); part.innerHTML = teamDgwRows(jumps); I18N.now(part); };
  again();
  speedTips(box, box.querySelector(".speed"), jumps);
  speedTips(box, box.querySelector(".wind"), jumps, (x) => (x.others && isNumber(x.jump.wind)
    ? [`Median wind of ${x.others.count} others, gate ${x.jump.gate}<br><small>25 to 75 %</small>`,
      `${signedText(x.others.median, 2)} m/s (${signedText(x.jump.wind - x.others.median, 2)})<br><small>${signedText(x.others.low, 2)} … ${signedText(x.others.high, 2)}</small>`] : ["Others with this gate", "–"]));
  speedTips(box, box.querySelector(".luck"), jumps, (x) => ["Wind luck", isNumber(x.luck) ? `${signedText(x.luck)} m` : "–"]);
  speedTips(box, box.querySelector(".judges"), jumps, (x) => ["Judges ± trend", isNumber(x.gap) ? signedText(x.gap) : "–"]);
  const [last, elo] = [box.querySelector(".last"), box.querySelector(".elo")];
  last.style.height = `${TEAM_THIN}px`;
  elo.style.height = `${TEAM_THIN - 20}px`;   // its title is above it
  const charts = [drawLastResults(last, jumperFinals(person).filter((r) => r.day <= lastDay).slice(-10), true), more && teamEloChart(elo, comp, row, more.form)];
  state.charts.push(...charts.filter(Boolean));
  I18N.now(card);
  return again;
}

// His jumps of this event as on the jumper page; the speed as in the table above, gap: judges points ± trend (teamJudgesGap),
// others: the wind of the others with the same gate in the round { median, low, high, count }; low, high: 25 and 75 %
function teamJumps(comp, row, person) {
  const event = person.events.find((e) => e.comp_id === comp.comp_id);
  if (!event) return [];
  const here = new Map([...row.jumps].map(([r, j]) => [r.round_id, [r, j]]));
  return event.rounds.filter((r) => !NOT_JUMPED.includes(r.jump.status)).map((round, index) => {
    const [own, jump] = here.get(round.round_id) || [];
    const winds = jump && isNumber(jump.gate) ? jumpedOf(own).filter((j) => j.fis_code !== row.fis && j.gate === jump.gate && isNumber(j.wind)).map((j) => j.wind).sort((a, b) => a - b) : [];
    return { event, round, index, others: winds.length ? { median: quantile(winds, 0.5), low: quantile(winds, 0.25), high: quantile(winds, 0.75), count: winds.length } : null, date: round.date || event.date, jump: jump ? { ...round.jump, speed_dev: jump.speed_dev } : round.jump, gap: jump ? teamJudgesGap(own, jump) : null };
  });
}

// the explanations at the heads (title; by touch: a long press)
const TEAM_HEADS = {
  speed: "Speed of the inrun compared with the usual one from the same gate. Trend: the level of the round (median) and km/h per gate from all rounds of the event. + green: faster. Mean: over his rounds.",
  wind: "His wind in m/s: + green headwind, − red tailwind. On the left the gate he jumped from. Black line: the median of the other jumpers with the same gate in the round; grey: half of them (25 to 75 %).",
  luck: "How many metres the wind gave (+) or cost (−) him after the compensation, against the median of the round. (his wind − median) × metres per m/s of this event + (his wind points − median) ÷ meter value. An estimate.",
  dgw: "Distance corrected for gate and wind: distance + (gate points + wind points) ÷ meter value. So jumps with another gate and wind can be compared. Red line: the DGW; pink: judges points in metres.",
  judges: "His judges points minus the usual ones at this distance. Trend: line through the judges points of all jumpers over the distance, per round. + green: better marks than usual. Bold: his judges points.",
  elo: "Ski Jump Elo: the strength now, from comparing all jumpers in pairs in every round of qualification and competition. 100 more: about 64 % chance to be ahead. Rounds 4 weeks of jumping ago count half. A list every Sunday and on the last day of the event.",
  sjp: "Ski Jump Points: the sum of his points of the competitions of the last 52 weeks. Points of a competition: by rank (win = 100) × field strength.",
};

const teamDayLine = (jumps, i) => (i && jumps[i].date !== jumps[i - 1].date ? ' class="day"' : "");   // another day: a dashed line above

// A row per round: the bar from the middle, no middle line without a value (+ green to the right, − red to the left, the whole half: limit; ◂▸ beyond it), the value; points: written after it;
// label: the text on the left (else the round); mark: a value with a thin black line; range: [low, high] grey behind the bar
function teamBarRows(jumps, limit, digits, valueOf, points = null, { label = (x) => x.round.tab, mark = null, range = null } = {}) {
  if (!jumps.length) return '<p class="muted">No jumps.</p>';
  return `<div class="team-lines">${jumps.map((x, i) => {
    const raw = valueOf(x);
    const v = isNumber(raw) ? Number(raw.toFixed(digits)) || 0 : null;
    const width = v === null ? 0 : 50 * Math.min(1, Math.abs(v) / limit);
    const cut = v !== null && Math.abs(v) > limit ? (v > 0 ? "▸" : "◂") : "";
    const shown = points && !isNumber(points(x)) ? "" : v === null ? "–" : `${signedText(v, digits)}${cut}`;
    const other = mark ? mark(x) : null, span = range ? range(x) : null;
    const at = (value) => 50 + (50 * value) / limit;
    return `<div data-jump="${x.index}"${teamDayLine(jumps, i)}><span>${label(x)}</span><span class="cell bar${v === null ? " none" : ""}${range ? " ranged" : ""}">${span ? `<s style="left:${at(span[0])}%;width:${at(span[1]) - at(span[0])}%"></s>` : ""}${v ? `<i class="${v < 0 ? "minus" : "plus"}" style="left:${v < 0 ? 50 - width : 50}%;width:${width}%"></i>` : ""}${isNumber(other) ? `<u style="left:${at(other)}%"></u>` : ""}</span>` +
      `<em>${shown}</em>${points ? `<b>${isNumber(points(x)) ? fmt(points(x)) : ""}</b>` : ""}</div>`;
  }).join("")}<div class="axis"><span></span><span class="cell"><s style="left:0">−${limit}</s><s style="left:50%">0</s><s style="left:100%">+${limit}</s></span><em></em>${points ? "<b></b>" : ""}</div></div>`;
}

// The DGW as Jumper › DGW › Event, a thin row per round
function teamDgwRows(jumps) {
  if (!jumps.length) return '<p class="muted">No jumps.</p>';
  const rounds = jumps.map((x) => x.round);
  dgwCells([{ event: jumps[0].event, rounds }]);
  return rounds.map((r, i) => `<div${teamDayLine(jumps, i)}><span>${r.tab}</span><span class="cell">${r.jump.dgw_svg || ""}</span><b>${isNumber(r.jump.dgw) ? fmt(r.jump.dgw) : "–"}</b></div>`).join("");
}

// His SJELO of the last 10 weeks, the days of the event grey
function teamEloChart(box, comp, row, form) {
  const values = form.elo[row.fis] || [];
  if (values.filter(isNumber).length < 2) { box.innerHTML = '<p class="muted">Not rated in these weeks.</p>'; return null; }
  const days = comp.rounds.map((r) => r.date).filter(Boolean).sort();
  const chart = jovChart(box);
  chart.setOption({
    animation: false, grid: { left: 36, right: 40, top: 8, bottom: 20 },
    tooltip: { trigger: "axis", formatter: (items) => (items[0] ? `${longDate(jovIso(items[0].value[0]))}<br>SJELO <b>${items[0].value[1] ?? "–"}</b>` : "") },
    xAxis: { type: "time", splitNumber: 2, axisLabel: { fontSize: 10, hideOverlap: true, formatter: (t) => `${jovIso(t).slice(8, 10)}.${jovIso(t).slice(5, 7)}.` } },
    yAxis: { type: "value", scale: true, minInterval: 10, splitNumber: 2, axisLabel: { fontSize: 10, formatter: (v) => String(v) }, splitLine: { lineStyle: { color: "#eee" } } },
    series: [{ type: "line", color: SJELO_COLOR, symbolSize: 4, lineStyle: { width: 1.8 }, data: form.dates.map((d, i) => [jovMs(d), values[i] ?? null]),
      endLabel: { show: true, fontSize: 12, fontWeight: 600, color: SJELO_COLOR, formatter: (p) => `${p.value[1] ?? ""}` },
      markArea: { silent: true, itemStyle: { color: "rgba(0,0,0,.07)" }, data: [[{ xAxis: jovMs(days[0]) }, { xAxis: jovMs(days[days.length - 1]) }]] } }],
  });
  return chart;
}
