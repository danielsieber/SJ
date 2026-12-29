"use strict";
// Event › Team: the event for a coach. The own jumpers (favourite NSA and myTeam) at a glance: what stands out, rank, DGW or
// speed in every round against the place expected, where the metres are lost, the wind luck, the nations, the DGW over the
// rounds; below (before the first competition: on top) form, hill, starting places, cards and selection of these jumpers.
// Computed here from the jumps of the event; the final ranks, the SJELO and what lies beyond the event come from sie/team.py.

const TEAM_DATA = new Map();   // comp_id -> the request (emptied by dataUpdated)
const TEAM_MORE = new Map();   // event and jumpers -> the request of what lies beyond the event (emptied by dataUpdated)
const teamChoice = { cells: "rank", ref: "top" };   // shown in the table; the metres against
const TEAM_REFS = [["top", "Top 10", "mean of the best 10 of the round"], ["cut", "30th", "mean of the places 28 to 32 of the round"]];
const TEAM_CELLS = [["rank", "Rank"], ["dgw", "DGW"], ["speed", "Speed"]];
// metres per km/h by hill size [HS below, m], only where the gates of the event give no usable value: the medians of the
// 249 events from summer 2024 to December 2026 (HS 145 to 184: only 5 events, with the large hills)
const METRES_PER_KMH = [[105, 5.7], [125, 6.4], [185, 6.7], [Infinity, 12.5]];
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
  // the place expected: by SJELO in the field of the first competition
  const field = new Set((main.length ? main[0].jumps : []).map((j) => j.fis_code));
  const codexes = Object.keys(data.ranks);
  for (const row of people.values()) {
    const elo = data.elo[row.fis];
    row.elo = elo;
    row.expected = isNumber(elo) ? 1 + [...field].filter((fis) => fis !== row.fis && data.elo[fis] > elo).length : null;
    row.results = codexes.map((codex) => {
      const rank = data.ranks[codex][row.fis];
      if (rank) return { rank };
      const own = comp.rounds.filter((r) => r.codex === codex && row.jumps.has(r)).map((r) => row.jumps.get(r));
      const last = own.length ? own[own.length - 1].status : null;
      if (NOT_JUMPED.includes(last)) return { status: last };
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
  const place = (row) => {
    const ranks = [...row.results.filter((r) => r.rank).map((r) => r.rank), ...row.quali.map(([, rank]) => rank)];
    return ranks.length ? teamMean(ranks) : 1000 + (row.expected ?? 999);
  };
  return [...people.values()].sort((a, b) => place(a) - place(b) || a.name.localeCompare(b.name));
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
  const meter = comp.hill && comp.hill.pts_per_m;
  if (!meter || !data.wind) return null;
  const all = [...row.jumps].filter(([r, j]) => data.wind[r.round_id] && isNumber(j.wind) && isNumber(j.wpts) && !NOT_JUMPED.includes(j.status));
  const wanted = all.some(([r]) => r.round_type === "W") ? ["W"] : ["Q"];
  const rounds = all.filter(([r]) => wanted.includes(r.round_type)).map(([round, jump]) => {
    const m = data.wind[round.round_id];
    return { round, jump, median: m.wind, value: (jump.wind - m.wind) * m.slope + (jump.wpts - m.wpts) / meter };
  });
  return rounds.length ? { rounds, mean: teamMean(rounds.map((r) => r.value)) } : null;
}

// ---------- the parts of the page ----------
const teamName = (row) => jumperLink(row.fis, escapeHtml(row.name));

function teamCell(round, jump) {
  if (!jump) return "<td></td>";
  if (NOT_JUMPED.includes(jump.status)) return `<td class="off">${jump.status}</td>`;
  const rank = jump.round_rank ?? jump.rpts_rank ?? jump.dgw_rank;
  const of = jumpedOf(round).length;
  const title = escapeHtml([`${round.tab} ${round.label}`, isNumber(rank) ? `Rank ${rank} / ${of}` : "", isNumber(jump.distance) ? `${fmt(jump.distance)} m` : "",
    isNumber(jump.dgw) ? `DGW ${fmt(jump.dgw)} m` : "", isNumber(jump.speed_dev) ? `Speed ± gate trend ${signed(jump.speed_dev, 1)} km/h` : ""].filter(Boolean).join("\n"));
  const kind = teamChoice.cells;
  const value = kind === "rank" ? rank : kind === "dgw" ? jump.dgw : jump.speed_dev;
  if (!isNumber(value)) return `<td title="${title}">–</td>`;
  if (kind === "speed") {
    const strength = Math.min(0.5, Math.abs(value) * 0.5).toFixed(2);
    return `<td title="${title}" style="background-color:rgba(${value < 0 ? "214,48,49" : "37,125,224"},${strength})">${signed(value, 1)}</td>`;
  }
  const shade = rank <= 10 ? 0.5 : rank <= 20 ? 0.33 : rank <= 30 ? 0.17 : 0;
  return `<td title="${title}"${shade ? ` style="background-color:rgba(37,125,224,${shade})"` : ""}>${kind === "dgw" ? fmt(value) : value}</td>`;
}

function teamTable(comp, rows, rounds, days, data) {
  const line = (r, i) => (i === 0 || (r.date !== rounds[i - 1].date) ? " line" : "");
  const day = (comp.rounds.find((r) => r.date) || {}).date;
  const elo = data.elo_date ? ` (list of ${longDate(data.elo_date)})` : "";
  return `<table class="team-table"><thead><tr><th class="name">Name</th>` +
    rounds.map((r, i) => `<th class="${line(r, i)}" title="${escapeHtml(`${r.label} · ${weekdayDate(r.date)}`)}">${r.tab}</th>`).join("") +
    `<th class="line" title="Place expected: by SJELO before the event${elo} in the field of the first competition">Exp.</th>` +
    days.map((d) => `<th title="Final rank of the competition; ▲▼ places better or worse than expected (from 3 places on)">${d}</th>`).join("") + "</tr></thead><tbody>" +
    rows.map((row) => `<tr data-fis="${row.fis}"><td class="name">${teamName(row)}${cardMark(row.fis, day)}</td>` +
      rounds.map((r, i) => teamCell(r, row.jumps.get(r)).replace("<td", `<td data-c="${line(r, i).trim()}"`)).join("") +
      `<td class="line exp"${row.elo ? ` title="SJELO ${row.elo}"` : ""}>${row.expected ?? "–"}</td>` +
      row.results.map((r) => {
        if (!r.rank) return `<td class="off">${r.status}</td>`;
        const better = isNumber(row.expected) ? row.expected - r.rank : 0;
        return `<td class="final">${r.rank}${Math.abs(better) >= 3 ? `<small class="${better > 0 ? "up" : "down"}">${better > 0 ? "▲" : "▼"}${Math.abs(better)}</small>` : ""}</td>`;
      }).join("") + "</tr>").join("") + (teamChoice.cells === "speed" && rows.length > 1 ? teamSpeedRow(rows, rounds, line, days.length + 1) : "") + "</tbody></table>";
}

// The mean speed of the own jumpers per round
function teamSpeedRow(rows, rounds, line, rest) {
  return `<tr class="mean"><td class="name">Mean of the team</td>` + rounds.map((r, i) => {
    const speeds = rows.map((row) => row.jumps.get(r)).filter((j) => j && isNumber(j.speed_dev) && !NOT_JUMPED.includes(j.status)).map((j) => j.speed_dev);
    return `<td data-c="${line(r, i).trim()}">${speeds.length > 1 ? teamSigned(teamMean(speeds)) : ""}</td>`;
  }).join("") + `<td class="line" colspan="${rest}"></td></tr>`;
}

function teamMetreBars(rows, days) {
  const shown = rows.filter((r) => r.mean).sort((a, b) => b.mean.total - a.mean.total);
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

// Wind luck: a bar per jumper from the middle, + to the right
function teamLuckBars(comp, data, rows) {
  const shown = rows.map((row) => ({ row, luck: teamLuck(comp, data, row) })).filter((x) => x.luck).sort((a, b) => b.luck.mean - a.luck.mean);
  if (!shown.length) return "";
  const most = Math.max(3, ...shown.map((x) => Math.abs(x.luck.mean)));
  const count = Math.max(...shown.map((x) => x.luck.rounds.length));
  return '<div class="team-bars">' + shown.map(({ row, luck }) => {
    const width = (50 * Math.abs(luck.mean)) / most;
    const title = luck.rounds.map((x) => `${x.round.tab}: ${teamSigned(x.value)} m · Wind ${signed(x.jump.wind, 2)} m/s · Median ${signed(x.median, 2)} m/s`).join("\n");
    return `<div class="team-bar luck" data-fis="${row.fis}" title="${escapeHtml(title)}"><span class="name">${teamName(row)}` +
      `${luck.rounds.length < count ? ` <small>${luck.rounds.map((x) => x.round.tab).join(", ")}</small>` : ""}</span>` +
      `<span class="track"><i class="tick zero" style="left:50%"></i><b class="${luck.mean < 0 ? "bad" : "good"}" style="left:${luck.mean < 0 ? 50 - width : 50}%;width:${width}%"></b></span>` +
      `<span class="sum">${teamSigned(luck.mean)}</span></div>`;
  }).join("") + "</div>";
}

// ---------- beyond the event: form, hill, starting places, cards, selection (sie/team.py, more) ----------
const teamYear = (day) => day.slice(0, 4);
function teamResult(r, small) {
  const title = [longDate(r.date), r.place, r.hill, r.category].filter(Boolean).join(" · ");
  return `<a class="team-result" href="#comp=${r.comp_id}&tab=team" data-comp="${r.comp_id}" title="${escapeHtml(title)}">` +
    `${r.rank ? `<b>${r.rank}.</b>` : `<span class="off">${r.status}</span>`}<small>${small}</small></a>`;
}

function teamForm(rows, form) {
  const curves = rows.map((row) => (form.elo[row.fis] || []).filter(isNumber));
  const span = Math.max(40, ...curves.filter((c) => c.length).map((c) => Math.max(...c) - Math.min(...c)));
  const [w, h] = [120, 26];
  const curve = (row) => {
    const values = form.elo[row.fis] || [];
    const known = values.map((v, i) => [i, v]).filter(([, v]) => isNumber(v));
    if (known.length < 2) return "";
    const low = Math.min(...known.map(([, v]) => v)), high = Math.max(...known.map(([, v]) => v));
    const x = (i) => 3 + (i * (w - 6)) / (form.dates.length - 1);
    const y = (v) => h / 2 - ((v - (low + high) / 2) * (h - 6)) / span;
    const [i, last] = known[known.length - 1];
    return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><polyline points="${known.map(([k, v]) => `${x(k).toFixed(1)},${y(v).toFixed(1)}`).join(" ")}"/>` +
      `<circle cx="${x(i)}" cy="${y(last)}" r="2.5"/></svg>`;
  };
  return `<table class="team-table team-more"><thead><tr><th class="name">Name</th><th title="SJELO of the last Sunday before the event">SJELO</th>` +
    `<th class="curve" title="SJELO of the last 12 weeks; the same scale for all">SJELO 12 weeks</th><th title="Change of the SJELO in the last 4 weeks">± 4 weeks</th>` +
    `<th class="left" title="Final ranks of the last individual competitions before the event, the newest first; NQ: not qualified">Last results</th></tr></thead><tbody>` +
    rows.map((row) => {
      const values = form.elo[row.fis] || [];
      const last = values[values.length - 1], before = values[values.length - 5];
      const change = isNumber(last) && isNumber(before) ? last - before : null;
      return `<tr data-fis="${row.fis}"><td class="name">${teamName(row)}</td><td>${isNumber(last) ? last : "–"}</td><td class="curve">${curve(row)}</td>` +
        `<td class="${change >= 10 ? "up" : change <= -10 ? "down" : ""}">${change === null ? "" : change ? signed(change) : "0"}</td>` +
        `<td class="left">${(form.results[row.fis] || []).map((r) => teamResult(r, r.category)).join("")}</td></tr>`;
    }).join("") + "</tbody></table>";
}

function teamHill(rows, hill) {
  const known = rows.filter((row) => (hill.results[row.fis] || []).length || hill.best[row.fis]);
  const first = rows.filter((row) => !known.includes(row));
  if (!hill.events.length && !known.length) return '<p class="muted">No earlier event on this hill in the database.</p>';
  const people = known.length ? `<table class="team-table team-more"><thead><tr><th class="name">Name</th><th title="Longest jump here before this event, all rounds">Longest</th>` +
    `<th class="left" title="Final ranks of the earlier individual competitions here, the newest first; NQ: not qualified">Earlier results here</th></tr></thead><tbody>` +
    known.map((row) => `<tr data-fis="${row.fis}"><td class="name">${teamName(row)}</td><td>${hill.best[row.fis] ? `${fmt(hill.best[row.fis])} m` : "–"}</td>` +
      `<td class="left">${(hill.results[row.fis] || []).map((r) => teamResult(r, `${r.category} ${teamYear(r.date).slice(2)}`)).join("")}</td></tr>`).join("") + "</tbody></table>" : "";
  const none = first.length ? `<p class="muted team-foot"><span>First time here:</span> <span data-no-i18n>${first.map((r) => escapeHtml(r.name)).join(", ")}</span></p>` : "";
  const range = (low, high, digits) => (!isNumber(low) ? "–" : low === high ? fmt(low, digits) : `${digits ? signed(low, digits) : low} … ${digits ? signed(high, digits) : high}`);
  const events = hill.events.length ? `<h4>Gates and wind of the last events here</h4><table class="team-table team-more"><thead><tr><th class="name" title="Last day of the event">Date</th>` +
    `<th title="Category of the event">Cup</th><th title="Lowest and highest gate in the competition rounds">Gates</th><th title="Lowest and highest wind in the competition rounds; −: tailwind">Wind [m/s]</th></tr></thead><tbody>` +
    hill.events.map((e) => `<tr><td class="name"><a href="#comp=${e.comp_id}&tab=team" data-comp="${e.comp_id}">${longDate(e.date)}</a></td><td>${e.category || ""}</td>` +
      `<td>${range(e.gate_low, e.gate_high, 0)}</td><td>${range(e.wind_low, e.wind_high, 1)}</td></tr>`).join("") + "</tbody></table>" : "";
  return people + none + events;
}

function teamPlaces(places) {
  if (!places.length) return "";
  const person = (p, sign) => (p ? `<span data-no-i18n>${jumperLink(p.fis_code, escapeHtml(p.name))}</span> <small>${sign}${p.gap}</small>` : "–");
  return `<table class="team-table team-more"><thead><tr><th class="name" title="World Cup or Continental Cup and nation">Quota</th><th title="Starting places valid in the period of the event">This period</th>` +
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

const TEAM_SELECTIONS = { squads: ["Squad 27/28", "Highest squad with a criterion met, as of today"], wsc: ["WSC Falun", "Criteria of Swiss-Ski for the World Championships in Falun, as of today"],
  jwsc: ["JWSC Otepää", "Criteria of Swiss-Ski for the JWSC in Otepää, as of today; –: not born 2007 to 2011"] };
function teamSelections(rows, lists) {
  const swiss = rows.filter((row) => row.nsa === "SUI");
  if (!lists.length || !swiss.length) return "";
  const cell = (row, list) => {
    const s = list.jumpers[row.fis];
    if (list.born && !(row.born >= list.born[0] && row.born <= list.born[1])) return '<td class="off">–</td>';
    if (!s) return "<td></td>";
    const text = list.part === "squads" && s.squad ? s.squad : s.state === "part" ? "in part" : SWISS_STATES[s.state][0];
    return `<td class="sw-${list.part === "squads" && s.squad ? "met" : s.state}" title="${SWISS_STATES[list.part === "squads" && s.squad ? "met" : s.state][1]}">${text}</td>`;
  };
  return `<h4>Selection criteria of Swiss-Ski</h4><table class="team-table team-more"><thead><tr><th class="name">Name</th>` +
    lists.map((l) => `<th title="${TEAM_SELECTIONS[l.part][1]}">${TEAM_SELECTIONS[l.part][0]}</th>`).join("") + "</tr></thead><tbody>" +
    swiss.map((row) => `<tr data-fis="${row.fis}"><td class="name">${teamName(row)}</td>${lists.map((l) => cell(row, l)).join("")}</tr>`).join("") + "</tbody></table>";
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

// DGW over the rounds: a line per own jumper, names on the right, hover and click as in the other charts (favSelect); the dashed
// grey line: the comparison chosen. paint: the rows of the tables follow.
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
  const references = slots.map((r) => (teamReference(r, teamChoice.ref) || { dgw: null }).dgw);
  const range = () => {
    const values = [...references.filter(isNumber), ...[...lines.values()].flatMap((l) => l.points.map((p) => at(p.jump)))];
    const step = Math.max(...values) - Math.min(...values) > 35 ? 10 : 5;
    return { min: Math.floor((Math.min(...values) - 1) / step) * step, max: Math.ceil((Math.max(...values) + 1) / step) * step, interval: step };
  };
  const balls = () => [...lines].sort(([a], [b]) => favFocus.has(a) - favFocus.has(b)).flatMap(([fis, line]) => line.points.map((p) => ({
    value: [p.slot, at(p.jump)], jump: p.jump, round: p.round, symbolSize: phone() ? 11 : 14,
    itemStyle: { color: sphere(line.color), borderColor: "#fff", borderWidth: 1.5, opacity: favFocus.has(fis) ? 1 : 0.2 } })));
  const right = () => dgw3Right(lines, slots.length - 1, cfg);
  const option = {
    animation: false,
    grid: { left: 60, right: right(), top: 34, bottom: 30 },
    tooltip: { trigger: "item", borderColor: "#e06666", padding: [6, 10], formatter: (p) => (p.data && p.data.jump ? tooltip(p.data.jump, p.data.round) : "") },
    xAxis: { type: "category", data: slots.map((r) => (phone() ? r.tab : `${r.tab} ${r.label}`)), axisTick: { show: false }, axisLabel: { fontSize: phone() ? 9 : 12, interval: 0 } },
    yAxis: { type: "value", name: "DGW [m]", nameLocation: "middle", nameGap: 44, nameTextStyle: { fontWeight: 600, fontSize: 12 },
             axisLabel: { fontSize: 11, formatter: "{value} m" }, ...range() },
    toolbox: { right: 4, top: 0, itemSize: 12, feature: { saveAsImage: { title: "Save as PNG" } } },
    series: [favSegments(favLines), breakSeries(roundBreaks(slots, true), true, range().max),
      { id: "reference", type: "line", z: 2, silent: true, symbol: "none", data: references, tooltip: { show: false }, lineStyle: { color: "#777", width: 1.5, type: "dashed" } },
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
  if (!TEAM_DATA.has(comp.comp_id)) TEAM_DATA.set(comp.comp_id, getJson(`/api/competition/${comp.comp_id}/team`));
  let data;
  try {
    data = await TEAM_DATA.get(comp.comp_id);
  } catch (error) {
    TEAM_DATA.delete(comp.comp_id);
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
  const cellNotes = { rank: "rank of the round", dgw: "distance corrected for gate and wind", speed: "speed ± gate trend in km/h" };
  const whole = teamSpeedNote(rows);
  const luck = teamLuckBars(comp, data, rows);
  const luckRounds = main.some((r) => r.round_type === "W") ? "all rounds of the competitions" : "qualification";
  const before = !main.some((r) => r.round_type === "W");   // before the first competition: form, hill and places on top
  const later = (key, name, note) => `<div class="team-block" data-more="${key}"><h3>${name}<span>${note}</span></h3><div class="team-scroll"><p class="muted">Loading …</p></div></div>`;
  const blocks = {
    notes: `<div class="team-block"><h3>What stands out</h3>${notes.length || whole ? `<ul class="team-notes">${whole ? `<li><b>Team</b><ul><li>${escapeHtml(whole)}</li></ul></li>` : ""}${notes.map(([row, list]) =>
      `<li data-fis="${row.fis}">${teamName(row)}<ul>${list.map((n) => `<li>${escapeHtml(n)}</li>`).join("")}</ul></li>`).join("")}</ul>`
      : '<p class="muted">Nothing special.</p>'}</div>`,
    jumpers: `<div class="team-block"><h3>Jumpers ${toggles(TEAM_CELLS, teamChoice.cells, "cells")}<span>${cellNotes[teamChoice.cells]}</span></h3>` +
    `<div class="team-scroll">${teamTable(comp, rows, rounds, finals, data)}</div></div>`,
    metres: `<div class="team-block"><h3>Where are the metres?<span>${mainNames} · ${versus[2]}</span></h3>${teamMetreBars(rows, days)}` +
    `<p class="muted team-foot"><span>Wind and gate are taken out</span> · <span>${speedNote}</span> · <span>${rest}</span></p></div>`,
    luck: (luck ? `<div class="team-block"><h3>Wind luck<span>mean per jump in m, ${luckRounds}</span></h3>${luck}` +
      '<p class="muted team-foot"><span>+: the wind helped more than the compensation took</span> · <span>against the median of the round, an estimate</span></p></div>' : ""),
    course: `<div class="team-block wide"><h3>DGW over the rounds<span><span>dashed grey: ${versus[2]}</span> · <span>click lines, balls or names to compare them (again: release)</span></span></h3>` +
    '<div class="chart full team-chart"></div></div>',
    nations: nations ? `<div class="team-block"><h3>Nations<span>DGW of the best four, behind the best nation in m</span></h3><div class="team-nations">${nations}</div></div>` : "",
    form: later("form", "Form", "before this event"),
    hill: later("hill", "Hill", "before this event"),
    places: later("places", "Places and risk", "starting places, cards, selection"),
  };
  // two columns above and below the chart; order: on narrow screens (one column, app.css)
  const order = before ? ["form", "hill", "places", "notes", "jumpers", "metres", "luck", "course", "nations"]
    : ["notes", "jumpers", "metres", "luck", "course", "nations", "places", "form", "hill"];
  order.forEach((key, n) => { blocks[key] = blocks[key].replace("<div ", `<div style="--order:${n}" `); });
  const [top, bottom] = before ? [[["form", "places", "luck", "nations"], ["hill", "notes", "jumpers", "metres"]], null]
    : [[["notes", "metres"], ["jumpers", "luck"]], [["nations", "form"], ["places", "hill"]]];
  const columns = (pair) => pair.map((keys) => `<div class="team-col">${keys.map((key) => blocks[key]).join("")}</div>`).join("");
  page.innerHTML =
    `<div class="team-head"><h2>Team <span data-no-i18n>${escapeHtml(team)}</span></h2><span class="muted">${rows.length} jumpers</span>` +
    `<label>Compared with ${toggles(TEAM_REFS, teamChoice.ref, "ref")}</label></div>` +
    `<div class="team-grid">${columns(top)}${blocks.course}${bottom ? columns(bottom) : ""}</div>`;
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
  drawTeamMore(page, comp, rows, follow);
  const element = page.querySelector(".team-chart");
  element.style.height = `${phone() ? 360 : Math.max(380, Math.min(560, rows.length * 22 + 240))}px`;
  teamCourse(element, rounds, paint);
}

// Form, hill, places and risk: a request of its own, the event itself is shown before
async function drawTeamMore(page, comp, rows, follow) {
  const grid = page.querySelector(".team-grid");
  const fis = rows.map((r) => r.fis).sort((a, b) => a - b).join(",");
  const nsas = [...new Set([...state.favNsas, ...rows.map((r) => r.nsa)])].filter((n) => rows.some((r) => r.nsa === n)).sort().join(",");
  const address = `/api/competition/${comp.comp_id}/team/more?fis=${fis}&nsa=${nsas}`;
  if (!TEAM_MORE.has(address)) TEAM_MORE.set(address, getJson(address));
  const fill = (key, html) => { grid.querySelector(`[data-more="${key}"] .team-scroll`).innerHTML = html; };
  let more;
  try {
    more = await TEAM_MORE.get(address);
  } catch (error) {
    TEAM_MORE.delete(address);
    for (const key of ["form", "hill", "places"]) fill(key, `<p class="muted">${escapeHtml(error.message)}</p>`);
    return;
  }
  if (!grid.isConnected) return;
  fill("form", teamForm(rows, more.form));
  fill("hill", teamHill(rows, more.hill));
  fill("places", `${teamPlaces(more.places)}${teamCuts(more.cuts)}<h4>Cards</h4>${teamCards(rows, more.cards)}${teamSelections(rows, more.selections)}`);
  const blocks = grid.querySelectorAll("[data-more]");
  blocks.forEach((block) => {
    I18N.now(block);
    follow(block);
    block.querySelectorAll("a[data-comp]").forEach((link) => link.addEventListener("click", async (event) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey) return;
      event.preventDefault();
      await selectCompetition(Number(link.dataset.comp));
      await setPage("competition");
    }));
  });
}
