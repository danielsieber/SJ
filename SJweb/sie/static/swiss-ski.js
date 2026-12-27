// Lists › SwissSki selection guidelines: squads, World Championships, JWSC (sie/swiss_ski.py, /api/swiss-ski): the Swiss
// jumpers who meet the criteria of Swiss-Ski or a part of them, with the results that count. The criteria come from the server;
// the notes on this page (SWISS_LISTS) belong to the same guidelines: read them again every season.

const SWISS_LISTS = {
  swisssquads: {
    part: "squads", title: "SwissSki selection guidelines squads", sub: "squads 2027/28",
    rules: ["One criterion of a squad is enough", "Overall standings count at the end of the season; until then they are shown as they stand now",
      "National team: medal winners of the Olympics and World Championships stay for two years if they are in the top 30 of the World Cup overall",
      "Several results of the Continental Cup, FIS Cup or Alpencup in one criterion: at most one of them from the summer"],
    info: ["C squad: only for jumpers worth supporting; their development counts too"],
  },
  swisswsc: {
    part: "wsc", title: "SwissSki selection guidelines World Championships", sub: "Falun, 24.02.–07.03.2027",
    rules: ["At most 5 women and 6 men; at most 4 per event", "One criterion is enough", "Results of January and February count more",
      "Selection: men 15.02.2027, women 22.02.2027"],
    info: ["The guidelines say «until the beginning of February»: here until 07.02.2027"],
  },
  swissjwsc: {
    part: "jwsc", title: "SwissSki selection guidelines JWSC", sub: "Otepää, 18.–24.01.2027",
    rules: ["Born 2007 to 2011", "At most 5 women and 5 men; at most 4 per event", "One criterion is enough",
      "At most one result of the summer counts", "Selection: 11.01.2027"],
    info: [],
  },
};
const SWISS_STATES = { met: ["✓", "met"], now: ["◔", "met as it stands now"], part: ["", "met in part"] };
const SWISS_CUPS = { COC: ["ICOC", "COC"], WJC: ["JWSC", "JWSC"], WSC: ["OWG / WSC", "OWG / WSC"] };   // women, men

const swissCup = (cup, gender) => (SWISS_CUPS[cup] ? SWISS_CUPS[cup][gender === "W" ? 0 : 1] : cup);
const swissRange = (p) => (p.lo === 1 ? `Top ${p.hi}` : `${p.lo}–${p.hi}`);
// the words of a part of a criterion, each translated on its own: ["WC", "overall", "Top 15"]
const swissWords = (p, gender) => [p.cups.map((c) => swissCup(c, gender)).join(" / "), p.overall ? "overall" : "",
  p.event === "team" ? "team" : p.event === "mixed" ? "team / mixed" : "", p.winter ? "in winter" : "",
  p.overall ? swissRange(p) : `${p.n}× ${swissRange(p)}`].filter(Boolean);
const swissSpans = (words) => words.map((w) => `<span>${w}</span>`).join(" ");
const swissCriterion = (c, gender, plus = " + ") => c.parts.map((p) => `<span class="sw-part-text">${swissSpans(swissWords(p, gender))}</span>`).join(plus);

// The tooltip of a cell: the criterion, the results that count, further ones
function swissTip(item, criterion, gender) {
  const line = (r) => (r.standing ? `${r.rank}. · ${swissCup(r.cup, gender)} · overall · ${r.total} points`
    : `${r.rank}. · ${r.place} · ${longDate(r.date)} · ${r.category}${r.event === "single" ? "" : ` · ${r.event}`}`);
  const further = item.results.filter((r) => !r.standing && !r.used);
  return [criterion.parts.map((p) => swissWords(p, gender).join(" · ")).join(" · + · "),
    `${SWISS_STATES[item.state][1]} (${item.have}/${item.of})`,
    ...item.results.filter((r) => r.standing || r.used).map(line),
    ...(further.length ? ["Further results:", ...further.slice(0, 8).map(line)] : []),
    ...(criterion.summer === 1 && item.state === "part" ? ["At most one result of the summer counts"] : [])].join("\n");
}

const swissSign = (item) => `<b class="sw-sign">${item.state === "part" ? `${item.have}/${item.of}` : SWISS_STATES[item.state][0]}</b>`;
const swissResults = (item) => item.results.filter((r) => r.standing || r.used).map((r) => (r.standing ? `<span class="sw-res">${r.rank}.</span>`
  : `<a class="sw-res" href="#comp=${r.comp_id}" data-comp="${r.comp_id}">${r.rank}. ${escapeHtml(headPlace(r.place))}</a>`)).join(" ");

function swissCell(row, column, columns, gender, squads) {
  const cell = row.cells[column.key];
  if (!cell) return "<td></td>";
  const tip = (item) => escapeHtml(swissTip(item, column.criteria[item.criterion], gender));
  if (!squads) {
    const item = cell.items[0];
    return `<td class="sw-${item.state}" title="${tip(item)}"><div class="sw-item">${swissSign(item)} ${swissResults(item)}</div></td>`;
  }
  // below the squad reached: only the sign
  const at = (key) => columns.findIndex((c) => c.key === key);
  if (row.reached && at(column.key) > at(row.reached)) {
    return cell.state === "met" ? `<td class="sw-below" title="${tip(cell.items[0])}">✓</td>` : "<td></td>";
  }
  return `<td class="sw-${cell.state}">${cell.items.map((item) => `<div class="sw-item" title="${tip(item)}">${swissSign(item)}` +
    `<div>${swissCriterion(column.criteria[item.criterion], gender)} ${swissResults(item)}</div></div>`).join("")}</td>`;
}

function swissTable(data, gender, squads) {
  const { columns, rows } = data.genders[gender];
  const title = `<h4 class="sw-title">${gender === "W" ? "Women" : "Men"}</h4>`;
  if (!rows.length) return `${title}<p class="rk-empty">No jumper meets a criterion yet.</p>`;
  const names = { NM: "National team", A: "A squad", B: "B squad", C: "C squad" };
  const heads = columns.map((c) => (squads
    ? `<th title="${escapeHtml(c.criteria.map((x) => x.parts.map((p) => swissWords(p, gender).join(" · ")).join(" · + · ")).join("\n"))}">${names[c.key]}</th>`
    : `<th class="sw-crit" title="Criterion of the guidelines; one is enough">${swissCriterion(c.criteria[0], gender, "<br>+ ")}</th>`)).join("");
  const status = (r) => {
    if (!squads) return `<td class="sw-status">${r.state === "met" ? "✓" : ""}</td>`;
    const next = r.best.now && (!r.reached || columns.findIndex((c) => c.key === r.best.now) < columns.findIndex((c) => c.key === r.reached)) ? r.best.now : "";
    return `<td class="sw-status">${r.reached ? `<b>${r.reached}</b>` : ""}${next ? ` <small title="as the overall standings stand now">◔ ${next}</small>` : ""}</td>`;
  };
  return `${title}<table class="ranking-table sw-table${squads ? " sw-squads" : ""}"><thead><tr><th title="Jumper">Name</th><th title="Year of birth">YoB</th>` +
    `<th title="Squad of the season 2026/27 (selection of 15.04.2026)">Squad 26/27</th>` +
    `<th title="${squads ? "Highest squad with a criterion met; ◔ as the overall standings stand now" : "✓ at least one criterion is met"}">Met</th>${heads}</tr></thead><tbody>` +
    rows.map((r) => `<tr${inMyTeam(r.fis_code) ? ' class="favourite"' : ""}>${nameCell(r)}<td>${r.born ?? ""}</td><td class="sw-status">${r.squad || "–"}</td>${status(r)}` +
      columns.map((c) => swissCell(r, c, columns, gender, squads)).join("") + "</tr>").join("") + "</tbody></table>";
}

// World Championships and JWSC: what the guidelines say about the teams
function swissTeams(data, part) {
  const { W, M } = data.genders;
  const line = (name, ok, why) => `<li><b class="sw-sign">${ok ? "✓" : "–"}</b> <span>${name}</span>: ${why}</li>`;
  const count = (n, need) => `<span>${n} with a criterion met, at least ${need} needed</span>`;
  const team = (name, g) => {
    const best = g.teams[0];
    if (part === "jwsc") return line(name, g.met >= 3, count(g.met, 3));
    return line(name, g.met >= 2 || (best && best.rank <= 8), `${count(g.met, 2)}${best
      ? ` · <span>best World Cup team result (Top 8 needed)</span>: <a class="sw-res" href="#comp=${best.comp_id}" data-comp="${best.comp_id}">${best.rank}. ${escapeHtml(best.place)}</a>` : ""}`);
  };
  const need = part === "jwsc" ? 2 : 1;
  return `<h4 class="sw-title">Teams</h4><ul class="sw-teams">${team("Women team", W)}${team("Men team", M)}` +
    line("Mixed Team", W.met >= need && M.met >= need, `<span>at least ${need} of each needed</span>`) + "</ul>";
}

function renderSwissSki(workspace) {
  const list = SWISS_LISTS[state.rankingList];
  const section = document.createElement("section");
  section.className = "ranking crl-page swiss-page";
  section.innerHTML = `<div class="rk-head"><h3>${list.title}</h3><span class="rk-note">Loading …</span></div>`;
  workspace.append(section);
  getJson(`/api/swiss-ski?part=${list.part}`).then((data) => {
    if (!section.isConnected) return;
    const squads = list.part === "squads";
    section.querySelector(".rk-note").textContent = `${list.sub} · results from ${longDate(data.start)} to ${longDate(data.end)}`;
    const legend = '<p class="sw-legend"><span class="sw-met">✓ met</span>' + (squads ? '<span class="sw-now">◔ met as it stands now</span>' : "") +
      '<span class="sw-part">1/2 met in part</span></p>';
    section.insertAdjacentHTML("beforeend", rankingLayout(legend + ["M", "W"].map((g) => swissTable(data, g, squads)).join("") +
      (squads ? "" : swissTeams(data, list.part)), "", rankingInfo(list.rules, [
      `<a href="${escapeHtml(data.pdf)}" target="_blank" rel="noopener">Selection guidelines of Swiss-Ski (PDF)</a>`,
      "Meeting a criterion is no selection: the selection committee decides", ...list.info,
      "A better rank counts too: a 5th place also for «2× 9–15»", "Summer: until the end of October; winter: from the end of October",
      "Not in our data: Ski Flying World Championships and ski flying overall standings"])));
    section.querySelectorAll("a[data-comp]").forEach((link) => link.addEventListener("click", async (event) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey) return;
      event.preventDefault();
      await selectCompetition(Number(link.dataset.comp));
      await setPage("competition");
    }));
  }).catch((error) => { section.querySelector(".rk-note").textContent = error.message; });
}
