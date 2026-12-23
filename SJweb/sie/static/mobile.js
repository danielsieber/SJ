// The page on a phone: charts with the finger, long press for explanations, back button. Styles: mobile.css.
// On a computer nothing of this is active (phone(), TOUCH).
const PHONE_MEDIA = matchMedia("(max-width: 760px), (max-height: 520px) and (pointer: coarse)");   // = index.html
const TOUCH = matchMedia("(pointer: coarse)");
const phone = () => PHONE_MEDIA.matches;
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
  if (TOUCH.matches) chartTouch(chart, element);
  if (phone()) bigButton(element);
  return chart;
};

// The phone turned (another width): the page drawn again at the same place. A big chart stays open, the page behind it
// is drawn again when it is closed.
let drawnWidth = window.innerWidth, drawLater = false;
function phoneTurned() {
  const big = document.querySelector(".maximized");
  if (big) {
    const chart = echarts.getInstanceByDom(big);
    if (chart) chart.resize();
    if (big.redraw) big.redraw();
    drawLater = true;
    return;
  }
  if (window.innerWidth === drawnWidth && !drawLater) return;   // only the height: the keyboard
  drawnWidth = window.innerWidth;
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
  if (!phone()) return;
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
      const active = phone() && nav.querySelector("button.active");
      if (!active) return;
      const at = active.getBoundingClientRect(), box = nav.getBoundingClientRect();
      nav.scrollLeft += at.left + at.width / 2 - box.left - box.width / 2;
    }).observe(nav, { childList: true });
  }

  // tooltips of the charts: away when the page scrolls or the finger touches something else
  document.addEventListener("scroll", () => { if (TOUCH.matches) hideChartTips(); }, { capture: true, passive: true });
  document.addEventListener("touchstart", (event) => {
    document.querySelector(".phone-title")?.remove();
    if (!event.target.closest("canvas")) hideChartTips();
  }, { capture: true, passive: true });

  // long press: the explanation a mouse gets by hovering (title)
  document.addEventListener("contextmenu", (event) => {
    if (!TOUCH.matches) return;
    const element = event.target.closest("[title]");
    if (!element || !element.title) return;
    event.preventDefault();
    document.querySelector(".phone-title")?.remove();
    const box = document.createElement("div");
    box.className = "phone-title";
    box.textContent = element.title;
    box.addEventListener("click", () => box.remove());
    document.body.append(box);
  });
});
