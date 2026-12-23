// Lists › Calendar: every event of a season on a horizontal time line (/api/ranking?list=calendar, sie/season_calendar.py).
// Men on top, women below; under it a band with the time shown (scBand). Per gender: periods of the World Cup, World Cup level, black line,
// periods of COC / FIS Cup, COC and JWSC, FIS Cup and EYOF, black line, Alpen Cup. A bar is an event in the colour of
// its cup: strong on the days of a competition, pale on days with only training or qualification.
const SC_MIN_DAYS = 7;   // the shortest time shown
const SC_MONTHS = { en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
  de: ["Jan", "Feb", "März", "Apr", "Mai", "Juni", "Juli", "Aug", "Sep", "Okt", "Nov", "Dez"],
  gsw: ["Jan", "Feb", "März", "Apr", "Mai", "Juni", "Juli", "Aug", "Sep", "Okt", "Nov", "Dez"] };
const SC_CUPS = { WSC: "WSC", OWG: "OWG", SFWC: "SFWC", WJC: "JWSC", AC: "AC", CHI: "Children" };
const scCupName = (cup) => SC_CUPS[cup] || cup;
const scColor = (cup) => ({ WSC: GROUP_COLORS.WM, OWG: GROUP_COLORS.WM, SFWC: GROUP_COLORS.WM, WJC: GROUP_COLORS.WM,
  WC: CUP_COLORS.WC, GP: CUP_COLORS.GP, COC: CUP_COLORS.COC, ICOC: CUP_COLORS.ICOC, UVS: CUP_COLORS.COC, FC: CUP_COLORS.FC }[cup]
  || GROUP_COLORS.AC);
const scDay = (iso) => Date.parse(`${iso}T00:00:00Z`) / 86400000;
const scWeekday = (iso) => I18N.WEEKDAYS[new Date(`${iso}T12:00:00`).getDay()];

function renderSeasonCalendar(workspace, data) {
  closeCalendarTip();
  const order = ["M", "W"];
  const events = order.flatMap((g) => data.genders[g].events);
  const section = document.createElement("section");
  section.className = "ranking sc-page";
  const seasons = data.available.map((season) => ({ season }));
  section.innerHTML = rankingHead("Calendar", seasons, String(data.season), (a) => seasonFull(a.season), "", "") +
    '<div class="sc-bar"><span class="sc-zoom"><button type="button" data-zoom="-1" title="Smaller">−</button>' +
    '<button type="button" data-zoom="1" title="Larger">+</button></span><button type="button" class="sc-now">Today</button>' +
    `<span class="sc-legend" data-no-i18n>${scLegend(events)}</span></div><div class="sc-scroll"></div><div class="sc-band"></div>`;
  workspace.append(section);
  wireRankingSection(section);
  const scroll = section.querySelector(".sc-scroll");
  if (!events.length) { section.querySelector(".sc-band").remove(); scroll.innerHTML = '<p class="placeholder">No competitions in this season</p>'; return; }

  // whole months, the same axis for men and women
  const first = events.map((e) => e.start).sort()[0];
  const last = events.map((e) => e.end).sort().pop();
  const from = scDay(`${first.slice(0, 7)}-01`);
  const end = new Date(`${last.slice(0, 7)}-01T00:00:00Z`);
  end.setUTCMonth(end.getUTCMonth() + 1);
  const days = end.getTime() / 86400000 - from;
  const label = phone() ? 62 : 104;
  const todayIn = scDay(data.today) >= from && scDay(data.today) < from + days;

  // the days shown (from the first day of the axis): at first 3 months from two weeks ago, an older season as a whole
  const months3 = () => {
    if (!todayIn) return { a: 0, b: days };
    const start = new Date((scDay(data.today) - 14) * 86400000);
    const stop = new Date(start);
    stop.setUTCMonth(stop.getUTCMonth() + 3);
    const length = Math.min((stop - start) / 86400000, days);
    const a = Math.min(Math.max(start / 86400000 - from, 0), days - length);
    return { a, b: a + length };
  };
  if (!state.scWindow || state.scWindow.season !== data.season) state.scWindow = { season: data.season, ...months3() };
  const span = state.scWindow;
  const track = () => scroll.clientWidth - label;
  const perDay = () => track() / (span.b - span.a);
  let drawn = 0, setting = -1;
  const draw = () => {
    const px = perDay();
    if (Math.abs(px - drawn) > 1e-6) {   // only moved: the drawing stays
      drawn = px;
      scroll.innerHTML = `<div class="sc-inner" style="width:${label + days * px}px;--label:${label}px">` + scAxis(from, days, px) +
        order.map((g) => scGender(g, data.genders[g], from, px)).join("") +
        (todayIn ? `<span class="sc-today" style="left:${label + (scDay(data.today) - from + 0.5) * px}px"></span>` : "") + "</div>";
      I18N.now(scroll);
    }
    scroll.scrollLeft = span.a * px;
    setting = scroll.scrollLeft;
    section.querySelector('[data-zoom="-1"]').disabled = span.b - span.a >= days - 0.01;
    section.querySelector('[data-zoom="1"]').disabled = span.b - span.a <= SC_MIN_DAYS;
  };
  const band = scBand(section.querySelector(".sc-band"), events, from, days, label, span, () => { closeCalendarTip(); draw(); });
  const view = (a, b) => {
    const length = Math.min(Math.max(b - a, SC_MIN_DAYS), days);
    span.a = Math.min(Math.max((a + b - length) / 2, 0), days - length);
    span.b = span.a + length;
    closeCalendarTip();
    draw();
    band.set();
  };
  draw();
  band.set();
  section.querySelector(".sc-now").hidden = !todayIn;
  section.querySelector(".sc-now").addEventListener("click", () => { const w = months3(); view(w.a, w.b); });
  section.querySelectorAll("[data-zoom]").forEach((button) => button.addEventListener("click", () => {
    const grow = (span.b - span.a) * (button.dataset.zoom === "1" ? -1 / 6 : 1 / 4);
    view(span.a - grow, span.b + grow);
  }));
  // moved with the finger or the wheel: the band follows
  scroll.addEventListener("scroll", () => {
    if (Math.abs(scroll.scrollLeft - setting) < 1.5) return;
    setting = -1;
    closeCalendarTip();
    const length = span.b - span.a;
    span.a = Math.min(Math.max(scroll.scrollLeft / drawn, 0), days - length);
    span.b = span.a + length;
    band.set();
  }, { passive: true });
  let width = scroll.clientWidth;
  const resized = new ResizeObserver(() => {
    if (!section.isConnected) { resized.disconnect(); return; }
    if (Math.abs(scroll.clientWidth - width) < 2) return;
    width = scroll.clientWidth;
    draw();
  });
  resized.observe(scroll);

  // tooltip: under the mouse (or the focus); a click keeps it open with the links, on a phone a tap
  const eventOf = (target) => {
    const bar = target.closest && target.closest(".sc-event");
    return bar && { bar, gender: bar.dataset.gender, event: data.genders[bar.dataset.gender].events[Number(bar.dataset.event)] };
  };
  const show = (target, pinned) => {
    const hit = eventOf(target);
    if (hit) openCalendarTip(hit, data, pinned);
  };
  scroll.addEventListener("pointerover", (e) => { if (e.pointerType === "mouse" && !calendarTipPinned()) show(e.target, false); });
  scroll.addEventListener("pointerout", (e) => { if (e.pointerType === "mouse" && !calendarTipPinned()) closeCalendarTip(); });
  scroll.addEventListener("click", (e) => show(e.target, true));
}

// The band below the calendar, as below the time charts of SJ Ranking: drag it or its ends. Its shape: the events of a week.
function scBand(box, events, from, days, label, span, changed) {
  const chart = echarts.init(box);
  state.charts.push(chart);
  const date = (day) => { const d = new Date(Math.round(from + day) * 86400000).toISOString(); return `${d.slice(8, 10)}.${d.slice(5, 7)}.${d.slice(2, 4)}`; };
  const shape = Array.from({ length: days + 1 }, (_, day) => [day, events.filter((e) =>
    scDay(e.start) - from <= day + 3 && scDay(e.end) - from >= day - 3).length]);
  chart.setOption({
    animation: false, grid: { left: label, right: 8, top: 0, height: 1 },
    xAxis: { type: "value", min: 0, max: days, show: false }, yAxis: { type: "value", show: false },
    series: [{ type: "line", data: shape, showSymbol: false, silent: true, lineStyle: { opacity: 0 } }],
    dataZoom: [{ type: "slider", xAxisIndex: 0, filterMode: "none", minValueSpan: SC_MIN_DAYS, startValue: span.a, endValue: span.b,
                 left: label, right: 8, top: 4, height: phone() ? 34 : 26, brushSelect: false, labelFormatter: date }],
  });
  let pending = false, own = false;
  chart.on("datazoom", () => {
    if (own || pending) return;
    pending = true;
    requestAnimationFrame(() => {
      pending = false;
      if (chart.isDisposed()) return;
      const z = chart.getOption().dataZoom[0];
      span.a = days * z.start / 100;
      span.b = days * z.end / 100;
      changed();
    });
  });
  new ResizeObserver(() => { if (!chart.isDisposed()) chart.resize(); }).observe(box);
  return { set() {
    own = true;
    chart.dispatchAction({ type: "dataZoom", start: span.a / days * 100, end: span.b / days * 100 });
    own = false;
  } };
}

function scLegend(events) {
  const cups = ["WC", "GP", "WSC", "OWG", "SFWC", "COC", "ICOC", "UVS", "WJC", "FC", "EYOF", "YOG", "AC", "OPA", "CHI", "JUN"]
    .filter((cup) => events.some((e) => e.cup === cup));
  // cups in the same colour: one entry
  const colors = [...new Set(cups.map(scColor))];
  return colors.map((color) => `<span><i style="background:${color}"></i>${cups.filter((c) => scColor(c) === color)
    .map((c) => escapeHtml(I18N.tr(scCupName(c)))).join(" · ")}</span>`).join("") +
    `<span><i class="pale"></i>${escapeHtml(I18N.tr("only training / qualification"))}</span>`;
}

// months; from 11 px a day also the Mondays, from 22 px every day
function scAxis(from, days, px) {
  const months = [], ticks = [];
  for (let day = 0; day < days; day += 1) {
    const d = new Date((from + day) * 86400000);
    if (d.getUTCDate() === 1) months.push(`<span class="sc-month" style="left:${day * px}px;width:${new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate() * px}px"><b>${SC_MONTHS[I18N.lang][d.getUTCMonth()]}` +
      `${d.getUTCMonth() === 0 || !months.length ? ` ${d.getUTCFullYear()}` : ""}</b></span>`);
    if (px >= 22 || (px >= 11 && d.getUTCDay() === 1)) ticks.push(`<span class="sc-tick${[0, 6].includes(d.getUTCDay()) ? " weekend" : ""}" ` +
      `style="left:${day * px}px;width:${px >= 22 ? px : 7 * px}px">${d.getUTCDate()}</span>`);
  }
  return `<div class="sc-row sc-axis${ticks.length ? "" : " low"}" data-no-i18n><span class="sc-label"></span><div class="sc-track">${months.join("")}${ticks.join("")}</div></div>` +
    `<div class="sc-grid">${months.map((m) => m.replace(/<b>.*<\/b>/, "")).join("")}</div>`;
}

function scGender(gender, data, from, px) {
  const coc = gender === "W" ? "ICOC" : "COC";
  const row = (cls, name, tip, height, inner) => `<div class="sc-row ${cls}"><span class="sc-label" title="${tip}">${name}</span>` +
    `<div class="sc-track" style="height:${height}px">${inner}</div></div>`;
  const periods = (list, name, tip) => row("sc-periods", name, tip, 18, list.map((p) => {
    const left = (scDay(p.start) - from) * px, width = (scDay(p.end) - scDay(p.start) + 1) * px;
    return `<span class="sc-period" style="left:${left}px;width:${width}px" title="${escapeHtml(`Period ${p.label}: ${longDate(p.start)} – ${longDate(p.end)}`)}"><b>${p.label}</b></span>`;
  }).join(""));
  const bars = (number, name, tip) => {
    const { height, html } = scBars(gender, data.events, number, from, px);
    return row("sc-events", name, tip, height, html);
  };
  const line = '<div class="sc-line"></div>';
  return `<div class="sc-gender"><h4>${gender === "W" ? "Women" : "Men"}</h4></div>` +
    periods(data.periods.wc, "WC", "Periods of the World Cup and Grand Prix") +
    bars(1, phone() ? "GP WC WSC OWG" : "GP WC WSC SFWC OWG", "Grand Prix, World Cup, World Championships, Olympic Games, Ski Flying World Championships") + line +
    periods(data.periods.coc, `${coc} FC`, "Periods of the COC / ICOC and the FIS Cup") +
    bars(2, `${coc} JWSC`, "Continental Cup / Inter-Continental Cup, Junior World Championships") +
    bars(3, "FC EYOF", "FIS Cup, European Youth Olympic Festival") + line +
    bars(4, "AC", "Alpen Cup, children, juniors");
}

// The bars of a row; events at the same time below each other. The place under the bar; where it would run into the
// one before, a line lower.
function scBars(gender, events, number, from, px) {
  const ends = [], placed = [];
  events.forEach((event, index) => {
    if (event.row !== number) return;
    const start = scDay(event.start), end = scDay(event.end);
    let lane = ends.findIndex((e) => e < start);
    if (lane < 0) lane = ends.length;
    ends[lane] = end;
    placed.push({ event, index, lane, start, end });
  });
  const tops = [];
  let height = 2;
  ends.forEach((_, lane) => {
    const free = [-1e9, -1e9];   // the end of the last name on the two lines
    const mine = placed.filter((p) => p.lane === lane);
    mine.forEach((p) => {
      const x = (p.start - from) * px;
      p.line = x >= free[0] || free[0] <= free[1] ? 0 : 1;
      free[p.line] = x + scTextWidth(shortPlace(p.event.place)) + 4;
    });
    mine.forEach((p, i) => {
      const next = mine.slice(i + 1).find((q) => q.line === p.line);
      p.room = next ? (next.start - p.start) * px - 3 : 160;
    });
    tops.push(height);
    height += mine.some((p) => p.line) ? 43 : 31;
  });
  const html = placed.map((p) => {
    const width = (p.end - p.start + 1) * px - 1;
    const parts = p.event.days.map((d) => `<i class="${d.items.some((x) => x.type === "W") ? "" : "pale"}" ` +
      `style="left:${(scDay(d.date) - p.start) * px}px;width:${px + 0.3}px"></i>`).join("");
    const place = shortPlace(p.event.place);
    return `<button type="button" class="sc-event" data-gender="${gender}" data-event="${p.index}" data-no-i18n aria-label="${escapeHtml(`${scCupName(p.event.cup)} ${place} ${longDate(p.event.start)}`)}" ` +
      `style="left:${(p.start - from) * px}px;top:${tops[p.lane]}px;width:${width}px;--cup:${scColor(p.event.cup)}">` +
      `<span class="sc-days">${parts}</span><span class="sc-place${p.line ? " low" : ""}" style="max-width:${Math.max(p.room, width)}px">${escapeHtml(place)}</span></button>`;
  }).join("");
  return { height: Math.max(height, 33) + 1, html };
}
const scTextWidth = (text) => {
  const c = scTextWidth.context || (scTextWidth.context = document.createElement("canvas").getContext("2d"));
  c.font = `10.5px ${getComputedStyle(document.body).fontFamily}`;
  return c.measureText(text).width;
};

// ---------- tooltip ----------
let calendarTip = null;
const calendarTipPinned = () => Boolean(calendarTip && calendarTip.pinned);
function closeCalendarTip() {
  if (!calendarTip) return;
  calendarTip.box.remove();
  calendarTip.bar.classList.remove("on");
  calendarTip = null;
}

const SC_TYPES = { T: "Training", P: "Trial", Q: "Qualification", W: "Competition" };
function calendarTipHtml(event, gender, data, pinned) {
  const day = (d) => `${scWeekday(d)} ${shortDate(d)}`;
  const span = event.start === event.end ? `${scWeekday(event.start)} ${longDate(event.start)}`
    : `${day(event.start)} – ${scWeekday(event.end)} ${longDate(event.end)}`;
  const lists = data.genders[gender].periods;
  const period = (event.row === 1 && ["WC", "GP"].includes(event.cup) ? lists.wc : ["COC", "ICOC", "FC"].includes(event.cup) ? lists.coc : [])
    .find((p) => p.start <= event.end && event.start <= p.end);
  const item = (i) => `<tr class="${i.type}"><td class="time">${i.time || ""}</td><td><span>${SC_TYPES[i.type]}</span>` +
    (i.gender === "A" ? " · <span>Mixed Team</span>" : i.team ? " · <span>Team</span>" : "") +
    (i.type === "T" && i.rounds > 1 ? ` <small>${i.rounds} ×</small>` : "") + "</td></tr>";
  const rows = event.days.map((d) => `<tbody><tr class="day"><th colspan="2" data-no-i18n>${day(d.date)}</th></tr>${d.items.map(item).join("")}</tbody>`).join("");
  const sources = new Set(event.days.map((d) => d.source));
  const notes = [];
  if (sources.has("program")) notes.push(`Program of the FIS${event.updated ? ` (last update ${longDate(event.updated)})` : ""}, local times`);
  if (sources.has("results")) notes.push("Jumped: start of the rounds from the result lists, local times");
  if (sources.has("calendar")) notes.push(event.start < data.today ? "Without times: only in the FIS calendar" : event.updated
    ? "Without times: not yet in the program of the FIS" : "Program of the FIS not yet available");
  const links = [];
  if (event.comp) links.push(`<a href="#comp=${event.comp}" data-comp="${event.comp}">Open the competition</a>`);
  if (event.eventid) links.push(`<a href="https://www.fis-ski.com/DB/general/event-details.html?sectorcode=JP&eventid=${encodeURIComponent(event.eventid)}` +
    `&seasoncode=${data.season + 1}" target="_blank" rel="noopener">Event on the FIS website</a>`);
  return `<b data-no-i18n><i class="cup-dot" style="background:${scColor(event.cup)}"></i>${escapeHtml(`${I18N.tr(scCupName(event.cup))} ${I18N.tr(gender === "W" ? "Women" : "Men")} · ${event.place} ${event.hills.join(" / ")}`)}</b>` +
    `<div><span data-no-i18n>${span}</span>${period ? ` · <span>Period ${period.label}</span>` : ""}</div><table>${rows}</table>` +
    notes.map((n) => `<small class="note">${n}</small>`).join("") +
    (links.length ? pinned ? `<div class="links">${links.join("")}</div>` : '<small class="note">Click: links</small>' : "");
}

function openCalendarTip({ bar, gender, event }, data, pinned) {
  const again = pinned && calendarTipPinned() && calendarTip.bar === bar;
  closeCalendarTip();
  if (again) return;   // a second click closes it
  const box = document.createElement("div");
  box.className = `sc-tip${pinned ? " pinned" : ""}`;
  box.innerHTML = calendarTipHtml(event, gender, data, pinned);
  document.body.append(box);
  I18N.now(box);
  bar.classList.add("on");
  calendarTip = { box, bar, pinned };
  // below the bar, above it where there is no room
  const at = bar.getBoundingClientRect(), size = box.getBoundingClientRect();
  const wide = document.documentElement.clientWidth, high = window.innerHeight;
  const below = at.bottom + 6 + size.height <= high - 6;
  box.style.left = `${Math.max(6, Math.min(at.left, wide - size.width - 6))}px`;
  box.style.top = `${Math.max(6, below ? at.bottom + 6 : at.top - size.height - 6)}px`;
  box.querySelectorAll("a[data-comp]").forEach((a) => a.addEventListener("click", async (e) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    closeCalendarTip();
    await selectCompetition(Number(a.dataset.comp));
    await setPage("competition");
  }));
}
document.addEventListener("click", (event) => {
  if (calendarTip && !event.target.closest(".sc-tip, .sc-event")) closeCalendarTip();
});
document.addEventListener("keydown", (event) => { if (event.key === "Escape") closeCalendarTip(); });
