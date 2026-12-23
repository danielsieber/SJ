// Lists › Open points (sie/open_points.py): where the result list and the cup standings of the FIS contradict each other,
// and the sign ⚠ at the places concerned (cup lists, Results, jumper page). Admins see new cases first and publish them.

async function loadOpenPoints() {
  try {
    state.openPoints = await getJson("/api/open-points");
  } catch (error) {
    state.openPoints = state.openPoints || { items: [], edit: false };
  }
  const waiting = state.openPoints.items.filter((p) => p.status === "new").length;
  const button = $("#open-points-button");
  button.hidden = !waiting;
  button.textContent = `Open points to check: ${waiting}`;
  return state.openPoints;
}

const openCases = () => ((state.openPoints && state.openPoints.items) || []).filter((p) => p.status === "open");
const pointCauses = (p) => p.jumpers.filter((j) => j.cause);

// What does not match, one line per jumper [jumper, text]
const pointsWord = (n) => `${n} ${n === 1 ? "point" : "points"}`;
function pointText(j) {
  if (j.status) return `${j.status} in the result list, but ${pointsWord(j.listed)} in the cup standings`;
  if (!j.rank) return `No rank in the result list, but ${pointsWord(j.listed)} in the cup standings`;
  return `Rank ${j.rank} in the result list: ${pointsWord(j.points)}, but ${pointsWord(j.listed)} in the cup standings`;
}

// The sign for a jumper in a competition (codex «2027JP0396»); all: also for those whose points only follow from the case
function pointMark(codex, fisCode, all = false) {
  if (!codex || !fisCode) return "";
  const concerned = (p) => (p.source === "manual" ? p.fis_code === Number(fisCode)
    : p.jumpers.some((j) => j.fis_code === Number(fisCode) && (all || j.cause)));
  return openCases().filter((p) => p.codex === codex && concerned(p)).map((p) => pointSign(p, fisCode)).join("");
}
// The same for a cell of a cup list: the event of the standings («FC|2026/2027|17»)
function pointMarkEvent(key, gender, fisCode) {
  return openCases().filter((p) => p.gender === gender && `${p.cup}|${p.season}|${p.event_no}` === key
    && p.jumpers.some((j) => j.cause && j.fis_code === Number(fisCode))).map((p) => pointSign(p, fisCode)).join("");
}
function pointSign(p, fisCode) {
  const j = p.jumpers.find((x) => x.fis_code === Number(fisCode));
  const lines = ["Open point", j ? pointText(j) : p.text, p.check_on ? `Next check: ${longDate(p.check_on)}` : "", "Click: list «Open points»"];
  return `<a class="point-mark" href="#page=rankings&ranking=openpoints" data-point="${p.id}" title="${escapeHtml(lines.filter(Boolean).join("\n"))}">⚠</a>`;
}

document.addEventListener("click", async (event) => {
  const sign = event.target.closest && event.target.closest("a[data-point]");
  if (!sign || event.ctrlKey || event.metaKey || event.shiftKey || event.button) return;
  event.preventDefault();
  event.stopPropagation();
  state.pointShown = Number(sign.dataset.point);
  setRankingId("openpoints");
  await setPage("rankings");
}, true);   // before the clicks of the tables (sort, mark a row)

// ---------- the list ----------
const POINT_GROUPS = [["new", "To check", "only admins see these"], ["open", "Open", ""], ["solved", "Solved", ""],
  ["dismissed", "Dismissed", "only admins see these"]];
const POINT_LINKS = { RL: ["Result list", "FIS result list"], EQCR: ["EQCR", "FIS Equipment Control Report"], standings: ["Cup standings", "FIS cup standings (PDF)"] };

function renderOpenPoints(workspace) {
  const section = document.createElement("section");
  section.className = "ranking crl-page";
  section.innerHTML = '<div class="rk-head"><h3>Open points</h3><span class="rk-note">Loading …</span></div>';
  workspace.append(section);
  loadOpenPoints().then((data) => { if (section.isConnected) drawOpenPoints(section, data); });
}

function drawOpenPoints(section, { items, edit }) {
  const open = items.filter((p) => p.status === "open").length;
  section.querySelector(".rk-note").textContent = open ? `${open} open` : "No open points";
  const columns = edit ? 7 : 6;
  const own = (text) => `<span data-no-i18n>${escapeHtml(text)}</span>`;   // written by hand: not translated
  const what = (p) => (p.source === "manual" ? `<div>${own(p.text)}</div>`
    : pointCauses(p).map((j) => `<div>${pointCauses(p).length > 1 ? `${jumperLink(j.fis_code, escapeHtml(j.name))}: ` : ""}` +
      `${(p.cards || {})[j.fis_code] ? `<i class="card ${p.cards[j.fis_code] === "Red" ? "red-card" : "yellow-card"}"></i> ` : ""}<span>${escapeHtml(pointText(j))}</span></div>`).join("")) +
    (p.note ? `<div class="point-note">${own(p.note)}</div>` : "");
  const follow = (p) => {
    const others = p.jumpers.filter((j) => !j.cause);
    if (!others.length) return "–";
    return `<details><summary>${others.length === 1 ? "1 more jumper has" : `${others.length} more jumpers have`} other points than the rank gives</summary>` +
      `<table class="point-follow"><thead><tr><th title="Jumper">Name</th><th title="Final rank in the FIS result list">Rk</th>` +
      `<th title="Points for this rank">by rank</th><th title="Points in the FIS cup standings">standings</th></tr></thead><tbody>` +
      others.map((j) => `<tr><td>${jumperLink(j.fis_code, escapeHtml(j.name))}</td><td>${j.rank ?? "–"}</td><td>${j.points}</td><td>${j.listed}</td></tr>`).join("") +
      "</tbody></table></details>";
  };
  const today = new Date().toLocaleDateString("sv");
  const next = (p) => (p.status === "solved" ? `<div>solved ${longDate(p.solved)}</div>` +
      (p.result ? `<div>${own(p.result)}</div>` : "<div>The cup standings match the result list again</div>")
    : p.check_on ? `<span class="${p.check_on <= today ? "point-due" : ""}">${longDate(p.check_on)}</span>` : "with every update");
  const buttons = (p) => ({ new: [["publish", "Publish"], ["dismiss", "Discard"]], open: [["solve", "Solved…"], ["dismiss", "Discard"]],
    solved: [["reopen", "Reopen"]], dismissed: [["publish", "Publish"]] })[p.status].concat([["edit", "Edit…"]])
    .map(([key, text]) => `<button data-action="${key}" data-id="${p.id}">${text}</button>`).join(" ");
  const row = (p) => {
    const cause = pointCauses(p)[0];
    const name = cause ? jumperLink(cause.fis_code, escapeHtml(cause.name)) : p.fis_code ? jumperLink(p.fis_code, escapeHtml(p.title)) : own(p.title);
    const comp = p.competition ? `<br><a href="#comp=${p.comp_id}" data-comp="${p.comp_id}" data-no-i18n>${escapeHtml(p.competition)}</a><br><small>${p.day ? `${longDate(p.day)} · ` : ""}${p.codex}</small>`
      : p.codex ? `<br><small>${p.codex}</small>` : "";
    return `<tr id="point-${p.id}" class="point-${p.status}"><td>${name}${comp}</td><td>${what(p)}</td><td>${follow(p)}</td>` +
      `<td>${p.links.map((l) => `<a href="${escapeHtml(l.url)}" target="_blank" rel="noopener" title="${POINT_LINKS[l.kind][1]}">${POINT_LINKS[l.kind][0]}</a>`).join("<br>") || "–"}</td>` +
      `<td>${longDate(p.created)}</td><td>${next(p)}</td>${edit ? `<td class="point-actions">${buttons(p)}</td>` : ""}</tr>`;
  };
  section.querySelectorAll(".doc-tools, table, .rk-info").forEach((x) => x.remove());
  section.insertAdjacentHTML("beforeend", (edit ? '<div class="doc-tools"><button data-action="create">+ New case</button></div>' : "") +
    '<table class="ranking-table doc-table point-table"><thead><tr><th title="Jumper and competition">Case</th>' +
    '<th title="Difference between the result list and the cup standings of the FIS">What does not match</th>' +
    '<th title="Other jumpers with points in the cup standings that do not fit their rank">Consequences</th>' +
    '<th title="The documents of the FIS">Sources</th><th title="Day the case was found or written">Since</th>' +
    `<th title="Day we look at it again; found by the comparison: also with every update">Next check</th>${edit ? '<th title="Only admins see these buttons">Admin</th>' : ""}</tr></thead><tbody>` +
    POINT_GROUPS.map(([status, title, note]) => {
      const list = items.filter((p) => p.status === status);
      return list.length ? `<tr class="doc-group"><th colspan="${columns}">${title}${note ? ` <small>${note}</small>` : ""}</th></tr>${list.map(row).join("")}` : "";
    }).join("") + "</tbody></table>" +
    rankingInfo([], ["Every update compares the final ranks of the result lists with the cup standings of the FIS (individual competitions from 2025/26)",
      "Our lists show the points of the cup standings unchanged; ⚠ marks the place",
      "A case is solved by itself when the cup standings match the result list again"]));
  section.querySelectorAll("a[data-comp]").forEach((link) => link.addEventListener("click", async (event) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    await selectCompetition(Number(link.dataset.comp));
    await setPage("competition");
  }));
  section.querySelectorAll("button[data-action]").forEach((button) => button.addEventListener("click", () => {
    const item = items.find((p) => p.id === Number(button.dataset.id));
    const action = button.dataset.action;
    if (["create", "edit", "solve"].includes(action)) pointDialog(section, action, item);
    else changePoint(section, { action, id: item.id }).catch((error) => toast(error.message));
  }));
  const shown = state.pointShown && section.querySelector(`#point-${state.pointShown}`);
  state.pointShown = null;
  if (shown) {
    shown.classList.add("point-shown");
    shown.scrollIntoView({ block: "center" });
  }
}

async function changePoint(section, data) {
  await getJson("/api/open-points", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
  const fresh = await loadOpenPoints();
  if (section.isConnected) drawOpenPoints(section, fresh);
}

// New case, edit (found by the comparison: only the note and the day), solved
function pointDialog(section, action, item) {
  const manual = action === "create" || (action === "edit" && item.source === "manual");
  const fields = action === "solve" ? [["result", "How was it solved?", "area"]]
    : [...(manual ? [["title", "Case"], ["text", "What does not match", "area"], ["codex", "Codex (2027JP0396)"], ["fis_code", "FIS code of the jumper"]] : []),
       ["note", "Note", "area"], ["check_on", "Next check", "date"]];
  const dialog = document.createElement("dialog");
  dialog.className = "point-dialog";
  dialog.innerHTML = `<header><span>${action === "create" ? "New case" : action === "solve" ? "Solved" : "Edit"}</span></header><form>` +
    fields.map(([key, label, kind]) => `<label>${label}${kind === "area" ? `<textarea name="${key}" rows="3"></textarea>`
      : `<input name="${key}" type="${kind || "text"}">`}</label>`).join("") +
    '<p class="dialog-error"></p><div class="dialog-buttons">' +
    `${action === "edit" && manual ? '<button type="button" class="danger">Delete</button>' : ""}<span class="spacer"></span>` +
    '<button type="button" class="point-cancel">Cancel</button><button type="submit" class="primary">Save</button></div></form>';
  const form = dialog.querySelector("form");
  if (item) fields.forEach(([key]) => { form.elements[key].value = item[key] ?? ""; });
  const send = async (data) => {
    try {
      await changePoint(section, data);
      dialog.close();
    } catch (error) { dialog.querySelector(".dialog-error").textContent = error.message; }
  };
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    send({ action: action === "solve" ? "solve" : "save", id: item && item.id, ...Object.fromEntries(new FormData(form)) });
  });
  dialog.querySelector(".point-cancel").addEventListener("click", () => dialog.close());
  const remove = dialog.querySelector(".danger");
  if (remove) remove.addEventListener("click", () => {
    if (remove.dataset.sure) send({ action: "delete", id: item.id });
    remove.dataset.sure = "1";
    remove.textContent = "Really delete?";
  });
  dialog.addEventListener("close", () => dialog.remove());
  document.body.append(dialog);
  dialog.showModal();
}
