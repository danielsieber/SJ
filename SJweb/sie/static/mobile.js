// The page on a phone: charts with the finger, long press for explanations, back button. Styles: mobile.css.
// A tablet (iPad) gets the page of a computer with the same fingers (touch.css). On a computer nothing of this is active.
const PHONE_MEDIA = matchMedia("(max-width: 760px), (max-height: 520px) and (pointer: coarse)");   // = index.html
const TOUCH = matchMedia("(pointer: coarse)");
const phone = () => PHONE_MEDIA.matches;
const touchUi = () => PHONE_MEDIA.matches || TOUCH.matches;   // phone or tablet
// Safari on iPad (names itself a Mac) and iPhone: no contextmenu by a long press
const IOS = /iPad|iPhone/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
// Opened from the home screen there: the system blurs the upper edge of the page (WebKit bug 301994), see .ios-app in touch.css
if (IOS) document.documentElement.classList.add("ios");
if (IOS && (navigator.standalone || matchMedia("(display-mode: standalone)").matches)) document.documentElement.classList.add("ios-app");
const BIG_CHARTS = ".chart, .fair-chart, .tm-hist-chart, .golf-points-chart, .golf-chart, .jov-chart";
const touchCharts = new Set();

const hideChartTips = () => touchCharts.forEach((chart) => {
  if (chart.isDisposed()) touchCharts.delete(chart);
  else chart.dispatchAction({ type: "hideTip" });
});

// ECharts takes every movement of the finger for itself (moving the zoomed chart), the page would not scroll over a
// chart. Here the finger scrolls the page; the chart gets it when it is big, and sideways on a zoom band (slider).
function chartTouch(chart, element) {
  touchCharts.add(chart);
  let from = null, own = null;
  element.addEventListener("touchstart", (event) => {
    from = event.touches[0]; own = null;
  }, { capture: true, passive: true });
  element.addEventListener("touchmove", (event) => {
    if (element.classList.contains("maximized")) return;
    if (own === null) {
      const x = Math.abs(event.touches[0].clientX - from.clientX), y = Math.abs(event.touches[0].clientY - from.clientY);
      own = x > y && (chart.getOption().dataZoom || []).some((zoom) => zoom.type === "slider" && zoom.show !== false);
    }
    if (own) event.preventDefault(); else event.stopPropagation();
  }, { capture: true, passive: false });
  // the browser scrolled: for the chart the finger is lifted
  element.addEventListener("touchcancel", () => chart.getZr().handler.trigger("mouseup", { which: 1 }), { passive: true });
}

// A tap on a chart: the tooltip of the ball nearest to the finger, in an own box that stays until the next touch. Not the
// tooltip of ECharts: that one depends on its simulated mouse and was mostly missing on the phone (Pixel 8 Pro).
const TAP_MOVE = 14, TAP_TIME = 800, TAP_REACH = 26;   // px, ms, px
let chartTip = null;
const closeChartTip = () => { if (chartTip) chartTip.forEach((part) => part.remove()); chartTip = null; };

function chartTap(chart, element) {
  let start = null, hit = null, last = 0;
  chart.on("mousedown", (params) => { if (params.componentType === "series") hit = params; });   // bars, boxes, lines
  element.addEventListener("touchstart", (event) => {
    hit = null; last = 0;
    start = event.touches.length === 1 ? { x: event.touches[0].clientX, y: event.touches[0].clientY, at: Date.now() } : null;
  }, { capture: true, passive: true });
  const tap = (event, x, y) => {
    if (event.target.tagName !== "CANVAS" || chart.isDisposed() || Date.now() - last < 600) return;
    last = Date.now();
    showChartTip(chart, element, x, y, hit);
  };
  element.addEventListener("touchend", (event) => {
    const at = event.changedTouches[0];
    if (start && Date.now() - start.at < TAP_TIME && Math.hypot(at.clientX - start.x, at.clientY - start.y) < TAP_MOVE) {
      tap(event, at.clientX, at.clientY);
    }
    start = null;
  }, { passive: true });
  element.addEventListener("click", (event) => tap(event, event.clientX, event.clientY));   // the browser saw a tap
}

// The ball (scatter, or the dot of a line) nearest to a point of the chart, as the params of ECharts, or null.
function nearestBall(chart, x, y) {
  let best = null, reach = TAP_REACH;
  (chart.getOption().series || []).forEach((series, seriesIndex) => {
    const dots = series.type === "scatter" || (series.type === "line" && series.showSymbol !== false && series.symbol !== "none");
    if (!dots || series.silent || (series.tooltip && series.tooltip.show === false)) return;
    (series.data || []).forEach((item, raw) => {
      let value = item && item.value !== undefined ? item.value : item;
      if (value === null || value === undefined || value === "-") return;
      if (!Array.isArray(value)) value = [raw, value];
      const at = chart.convertToPixel({ seriesIndex }, value);
      const far = at ? Math.hypot(at[0] - x, at[1] - y) : NaN;
      if (!(far < reach)) return;
      // zoomed: not the balls outside the window
      if (!chart.containPixel("grid", at) && !chart.containPixel("grid", [at[0] + Math.sign(x - at[0]) * 4, at[1] + Math.sign(y - at[1]) * 4])) return;
      best = { seriesIndex, raw, at };
      reach = far;
    });
  });
  if (!best) return null;
  const model = chart.getModel().getSeriesByIndex(best.seriesIndex);
  const index = model.getData().indexOfRawIndex(best.raw);
  return index < 0 ? null : { params: model.getDataParams(index), at: best.at };
}

function showChartTip(chart, element, clientX, clientY, hit) {
  closeChartTip();
  const area = (element.querySelector("canvas") || element).getBoundingClientRect();   // inside the border of the chart
  const x = clientX - area.left, y = clientY - area.top;
  const option = [].concat(chart.getOption().tooltip || [])[0];
  if (!option || option.show === false) return;
  if (option.trigger === "axis") { chart.dispatchAction({ type: "showTip", x, y }); return; }
  if (typeof option.formatter !== "function") return;
  const inside = [-14, 0, 14].some((dx) => [-14, 0, 14].some((dy) => chart.containPixel("grid", [x + dx, y + dy])));   // not from the symbols above
  const ball = inside ? nearestBall(chart, x, y) : null;
  const params = ball ? ball.params : hit;
  const html = params ? option.formatter(params) : "";
  if (!html) return;
  const point = ball ? [area.left + ball.at[0], area.top + ball.at[1]] : [clientX, clientY];
  const box = document.createElement("div");
  box.className = "phone-tip";
  box.innerHTML = html;
  const ring = document.createElement("div");   // which ball it is
  ring.className = "phone-tip-ring";
  ring.style.left = `${point[0]}px`;
  ring.style.top = `${point[1]}px`;
  chartTip = ball ? [box, ring] : [box];
  document.body.append(...chartTip);
  requestAnimationFrame(() => {   // translated by now (i18n.js): above the ball, without room there below it
    if (box.scrollWidth > box.clientWidth + 1 || box.scrollHeight > box.clientHeight + 1) {   // several jumps: swiped, a tap closes
      box.classList.add("swiped");
      box.addEventListener("click", closeChartTip);
    }
    const { width, height } = box.getBoundingClientRect();
    const top = point[1] - height - 20 >= 6 ? point[1] - height - 20 : Math.min(point[1] + 20, window.innerHeight - height - 6);
    box.style.left = `${Math.max(6, Math.min(point[0] - width / 2, pageWidth() - width - 6))}px`;
    box.style.top = `${Math.max(6, top)}px`;
    box.style.visibility = "visible";
  });
}

// ⤢ in the corner of a chart: over the whole screen (as the double click), there ✕
function bigButton(element) {
  if (!element.matches(BIG_CHARTS)) return;
  element.querySelector(":scope > .chart-big")?.remove();
  if (getComputedStyle(element).position === "static") element.style.position = "relative";
  const button = document.createElement("button");
  button.className = "chart-big";
  const show = () => {
    const on = element.classList.contains("maximized");
    button.textContent = on ? "✕" : "⤢";
    button.setAttribute("aria-label", on ? "Close" : "Enlarge");
  };
  button.addEventListener("click", (event) => {
    event.stopPropagation();
    element.dispatchEvent(new MouseEvent("dblclick"));
  });
  button.addEventListener("dblclick", (event) => event.stopPropagation());
  button.showState = show;
  show();
  element.append(button);
}

const echartsInit = echarts.init;
echarts.init = (element, ...rest) => {
  const chart = echartsInit(element, ...rest);
  if (TOUCH.matches) {
    chartTouch(chart, element);
    chartTap(chart, element);
    const setOption = chart.setOption;
    chart.setOption = function (option, ...more) {   // the tooltip of one ball comes from chartTap
      if (option && option.tooltip && option.tooltip.formatter && option.tooltip.trigger !== "axis") option.tooltip.triggerOn = "none";
      return setOption.call(this, option, ...more);
    };
  }
  if (touchUi()) bigButton(element);
  return chart;
};

// The phone turned (another width): the page drawn again at the same place. A big chart stays open, the page behind it
// is drawn again when it is closed.
// Not innerWidth: a tooltip beyond the right edge makes that one wider, the page was drawn again and the tooltip gone.
const pageWidth = () => document.documentElement.clientWidth;
let drawnWidth = pageWidth(), drawLater = false;
function phoneTurned() {
  const big = document.querySelector(".maximized");
  if (big) {
    const chart = echarts.getInstanceByDom(big);
    if (chart) chart.resize();
    if (big.redraw) big.redraw();
    drawLater = true;
    return;
  }
  if (pageWidth() === drawnWidth && !drawLater) return;   // only the height: the keyboard
  drawnWidth = pageWidth();
  drawLater = false;
  if (document.querySelector(".dgw-overlay") || !state.competitions) return;
  const workspace = document.getElementById("workspace");
  const at = workspace.scrollTop / workspace.scrollHeight;
  renderWorkspace();
  workspace.scrollTop = at * workspace.scrollHeight;
}

// A layer over the page (big chart, DGW overlay): the back button of the phone closes it instead of leaving the page.
let layerClose = null;
function phoneLayer(close) {
  if (!touchUi()) return;
  if (close) {
    if (!layerClose) history.pushState({ layer: true }, "");
    layerClose = close;
  } else if (drawLater) setTimeout(phoneTurned, 0);
  if (!close && layerClose) {   // closed on the page: its step of the history away
    layerClose = null;
    if (history.state && history.state.layer) history.back();
  }
}
window.addEventListener("popstate", () => {
  const close = layerClose;
  layerClose = null;
  if (close) close();
});

document.addEventListener("DOMContentLoaded", () => {
  // the chosen tab in sight when the bars are drawn again
  for (const nav of document.querySelectorAll("#tabs, #subtabs")) {
    new MutationObserver(() => {
      const active = touchUi() && nav.querySelector("button.active");
      if (!active) return;
      const at = active.getBoundingClientRect(), box = nav.getBoundingClientRect();
      nav.scrollLeft += at.left + at.width / 2 - box.left - box.width / 2;
    }).observe(nav, { childList: true });
  }

  // tooltips of the charts: away with the next touch or when the finger scrolls (not with every scroll event: a tap can
  // move the page by a pixel)
  let down = null;
  document.addEventListener("touchmove", (event) => {
    if (event.target.closest && event.target.closest(".phone-tip")) return;
    const at = event.touches[0];
    if (down && Math.hypot(at.clientX - down.clientX, at.clientY - down.clientY) > TAP_MOVE) { down = null; hideChartTips(); }
  }, { capture: true, passive: true });
  document.addEventListener("touchstart", (event) => {
    down = event.touches[0];
    if (event.target.closest(".phone-tip")) return;
    closeChartTip();
    document.querySelector(".phone-title")?.remove();
    if (!event.target.closest("canvas")) hideChartTips();
  }, { capture: true, passive: true });

  // long press: the explanation a mouse gets by hovering (title)
  const explain = (target) => {
    const element = target.closest && target.closest("[title]");
    if (!element || !element.title) return false;
    document.querySelector(".phone-title")?.remove();
    const box = document.createElement("div");
    box.className = "phone-title";
    box.textContent = element.title;
    box.addEventListener("click", () => box.remove());
    document.body.append(box);
    return true;
  };
  document.addEventListener("contextmenu", (event) => {
    if (TOUCH.matches && !IOS && explain(event.target)) event.preventDefault();
  });
  if (IOS) fingersOfSafari(explain);
});

// Safari has no contextmenu for a long press, and a double tap does not always become a dblclick (big charts, DGW)
const LONG_PRESS = 550, DOUBLE_TAP = 330;   // ms
function fingersOfSafari(explain) {
  let timer = null, from = null, shown = false, before = null, native = 0, made = 0;
  document.addEventListener("dblclick", (event) => {
    if (!event.isTrusted) return;
    native = Date.now();
    if (native - made < 700) event.stopImmediatePropagation();   // came late: the double tap is done already
  }, true);
  document.addEventListener("touchstart", (event) => {
    clearTimeout(timer);
    shown = false;
    from = event.touches.length === 1 ? event.touches[0] : null;
    const target = event.target;
    if (from && !target.closest(".phone-title")) timer = setTimeout(() => { shown = explain(target); }, LONG_PRESS);
  }, { capture: true, passive: true });
  document.addEventListener("touchmove", (event) => {
    const at = event.touches[0];
    if (from && Math.hypot(at.clientX - from.clientX, at.clientY - from.clientY) > TAP_MOVE) { clearTimeout(timer); from = null; }
  }, { capture: true, passive: true });
  document.addEventListener("touchcancel", () => { clearTimeout(timer); from = null; }, { capture: true, passive: true });
  document.addEventListener("touchend", (event) => {
    clearTimeout(timer);
    if (shown) { event.preventDefault(); event.stopPropagation(); shown = false; before = null; return; }   // only the explanation, no click
    if (!from) { before = null; return; }
    const tap = { x: from.clientX, y: from.clientY, at: Date.now(), target: event.target };
    if (before && tap.target === before.target && tap.at - before.at < DOUBLE_TAP && Math.hypot(tap.x - before.x, tap.y - before.y) < 24) {
      before = null;
      if (tap.target.closest("button, input, select, a")) return;
      setTimeout(() => {
        if (native < tap.at && tap.target.isConnected) {
          made = Date.now();
          tap.target.dispatchEvent(new MouseEvent("dblclick", { bubbles: true, cancelable: true, clientX: tap.x, clientY: tap.y }));
        }
      }, 120);
    } else before = tap;
  }, { capture: true, passive: false });
}
