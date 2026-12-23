// The languages of the page: English (as written in the code), German and Swiss German.
// The code writes English only. This file translates what is shown: the texts of the page (a MutationObserver, before the
// browser paints), their tooltips (title), and the texts the charts draw on the canvas. The words: i18n-texts.js.
// Loaded before every other script. A new text in the code: add it to i18n-texts.js, otherwise it stays English
// (tests/test_i18n.py checks the file; I18N.collect() in the console lists the texts without a translation).

const I18N = (() => {
  const KEY = "sie.lang";
  const LANGUAGES = [["gsw", "Schwiizertütsch", "SUI"], ["de", "Deutsch", "GER"], ["en", "English", "GBR"]];
  const DEFAULT = "gsw";
  let lang = DEFAULT;
  try { lang = localStorage.getItem(KEY) || DEFAULT; } catch { /* no storage: the default */ }
  if (!LANGUAGES.some(([k]) => k === lang)) lang = DEFAULT;
  lang = document.documentElement.dataset.language || lang;   // a page with a fixed language (login)
  document.documentElement.lang = lang;

  const NUMBER = /\d+(?:[.,:]\d+)*/g;
  const squeeze = (text) => text.replace(/[ \t\r\n\u00a0]+/g, " ").trim();
  const exact = new Map();     // English → translation («#» in the key: any number)
  const patterns = [];         // keys with «{}»: any text there, itself translated
  const cache = new Map();
  let misses = null;           // Set: texts without a translation (I18N.collect)

  function load(texts) {
    if (lang === "en") return;
    const column = lang === "de" ? 1 : 2;
    for (const line of texts.split("\n")) {
      if (!line || line.startsWith("//")) continue;
      const entry = line.split("¦");
      const key = squeeze(entry[0]);
      const value = entry[column] ?? entry[1] ?? entry[0];
      if (key.includes("{}") || (key.includes("#") && /\d/.test(key))) {
        const parts = key.split(/(\{\}|#)/);   // text, sign, text, sign … text
        const texts = parts.filter((p, i) => i % 2 === 0);
        const source = parts.map((p, i) => (i % 2 === 0 ? p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
          : p === "#" ? "(\\d+(?:[.,:]\\d+)*)" : "(.*?)")).join("");
        patterns.push({ test: new RegExp(`^${source}$`, "s"), value, size: texts.join("").length,
                        signs: parts.filter((p, i) => i % 2), probe: texts.reduce((a, b) => (b.length > a.length ? b : a)) });
      } else exact.set(key, value);
    }
    patterns.sort((a, b) => b.size - a.size);   // the most precise first
  }

  const hasWord = /[A-Za-zÀ-ÿ]{2}/;
  // where a text is cut into parts: lines first, then the large signs, sentences, the small signs
  const LINES = /(\n+)(?! )/;
  const SEPARATORS = [/( · | \| | ┃ )/, /(\. )(?=[A-Z±Δ])/, /( – | — |; )/, /(: )/, /( \(|\)|«|»|, | \/ | → | = )/];

  // a text listed as a whole, with its numbers or with «#»
  function listed(key) {
    if (exact.has(key)) return exact.get(key);
    const numbers = key.match(NUMBER);
    const hit = numbers ? exact.get(key.replace(NUMBER, "#")) : undefined;
    if (hit === undefined) return null;
    let i = 0;
    return hit.replace(/#/g, () => numbers[i++] ?? "");
  }

  // the translation of a text without the spaces around it; null: none
  function find(text, depth = 0) {
    const key = squeeze(text);
    if (!hasWord.test(key)) return text;
    const whole = listed(key);
    if (whole !== null) return whole;
    // the first letter large instead of small or the other way round (not «WC», «m»)
    const first = key[0];
    const other = first === first.toLowerCase() ? first.toUpperCase() : first.toLowerCase();
    if (other !== first && /^.[a-zà-ÿ]/.test(key)) {
      const hit = listed(other + key.slice(1));
      if (hit !== null) return first < other ? hit[0].toUpperCase() + hit.slice(1) : hit;
    }
    if (LINES.test(text)) return cut(text, LINES, depth);
    for (const p of patterns) {
      if (!key.includes(p.probe)) continue;
      const m = p.test.exec(key);
      if (!m) continue;
      const found = { "#": [], "{}": [] };
      p.signs.forEach((sign, i) => found[sign].push(m[i + 1]));
      return p.value.replace(/\{\}|#/g, (sign) => (sign === "#" ? found[sign].shift() : part(found[sign].shift(), depth + 1)));
    }
    if (depth > 6) return null;
    // the end of a sentence, a sign before the text
    let m = /^([^A-Za-zÀ-ÿ0-9]+)(.+)$/s.exec(text);
    if (m) { const x = find(m[2], depth + 1); return x === null ? null : m[1] + x; }
    m = /^(.*[A-Za-zÀ-ÿ0-9%)])([^A-Za-zÀ-ÿ0-9)%]+)$/s.exec(text);
    if (m) { const x = find(m[1], depth + 1); return x === null ? null : x + m[2]; }
    const separator = SEPARATORS.find((s) => s.test(text));
    return separator ? cut(text, separator, depth) : null;
  }

  function cut(text, separator, depth) {
    const parts = text.split(separator);
    let any = false;
    let out = "";
    for (let i = 0; i < parts.length; i += 1) {
      const p = parts[i];
      if (i % 2 || !hasWord.test(p)) { out += p; continue; }
      // several parts listed together: the most of them
      let last = parts.length - 1;
      let x = null;
      for (; last > i; last -= 2) {
        x = listed(squeeze(parts.slice(i, last + 1).join("")));
        if (x !== null) break;
      }
      if (x !== null) { out += x; i = last; any = true; continue; }
      x = find(p.trim(), depth + 1);
      if (x === null) { miss(p.trim()); out += p; continue; }
      any = true;
      out += /^\s*/.exec(p)[0] + x + /\s*$/.exec(p)[0];
    }
    return any ? out : null;
  }

  function part(text, depth) {
    const x = find(text, depth);
    if (x === null) miss(text.trim());
    return x === null ? text : x;
  }

  function miss(text) { if (misses) misses.add(text); }

  function tr(text) {
    if (lang === "en" || typeof text !== "string" || !hasWord.test(text)) return text;
    let out = cache.get(text);
    if (out === undefined) {
      const lead = /^\s*/.exec(text)[0];
      const tail = /\s*$/.exec(text)[0];
      const x = find(text.trim());
      if (x === null) miss(squeeze(text));
      out = x === null ? text : lead + x + tail;
      if (cache.size > 60000) cache.clear();
      cache.set(text, out);
    }
    return out;
  }

  // ---------- the page ----------
  const written = new WeakMap();        // text node → what was put there
  const ATTRIBUTES = ["title", "placeholder", "aria-label"];
  const SKIP = "script, style, textarea, pre, a[data-jumper], [data-no-i18n]";

  function textNode(node) {
    if (written.get(node) === node.data) return;
    const parent = node.parentElement;
    if (!parent || parent.closest(SKIP)) return;
    const out = tr(node.data);
    if (out !== node.data) { written.set(node, out); node.data = out; }
  }
  function attributes(element) {
    for (const name of ATTRIBUTES) {
      const value = element.getAttribute(name);
      if (!value || element.closest("[data-no-i18n]")) continue;
      let done = written.get(element);
      if (!done) written.set(element, done = {});
      if (done[name] === value) continue;
      const out = tr(value);
      done[name] = out;
      if (out !== value) element.setAttribute(name, out);
    }
  }
  function translate(root) {
    if (lang === "en" || !root) return;
    if (root.nodeType === 3) { textNode(root); return; }
    if (root.nodeType !== 1 && root.nodeType !== 9) return;
    if (root.nodeType === 1) attributes(root);
    root.querySelectorAll("[title], [placeholder], [aria-label]").forEach(attributes);
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) textNode(node);
  }

  if (lang !== "en") {
    new MutationObserver((records) => {
      // the tooltips of the table heads go by the English head (head-info.js)
      if (typeof explainHeads === "function") explainHeads();
      for (const r of records) {
        if (r.type === "childList") r.addedNodes.forEach(translate);
        else if (r.type === "characterData") textNode(r.target);
        else attributes(r.target);
      }
    }).observe(document.documentElement, { childList: true, characterData: true, subtree: true,
                                           attributes: true, attributeFilter: ATTRIBUTES });
    // the charts: every text passes here, also when its width is measured
    const canvas = CanvasRenderingContext2D.prototype;
    for (const name of ["fillText", "strokeText", "measureText"]) {
      const own = canvas[name];
      canvas[name] = function (text, ...rest) { return own.call(this, tr(text), ...rest); };
    }
    for (const name of ["alert", "confirm", "prompt"]) {
      const own = window[name].bind(window);
      window[name] = (text, ...rest) => own(tr(text), ...rest);
    }
  }

  function set(next) {
    try { localStorage.setItem(KEY, next); } catch { return; }
    location.reload();
  }

  // the buttons with flags (menu): every element with data-languages
  document.addEventListener("DOMContentLoaded", () => {
    document.querySelectorAll("[data-languages]").forEach((box) => {
      box.dataset.noI18n = "";
      box.replaceChildren(...LANGUAGES.map(([key, name, nsa]) => {
        const button = document.createElement("button");
        button.type = "button";
        const flag = document.createElement("img");
        flag.src = `/static/flags/4x3/${nsa}.svg`;
        flag.alt = name;
        button.append(flag);
        button.title = name;
        button.lang = key;
        button.className = key === lang ? "active" : "";
        button.setAttribute("aria-pressed", String(key === lang));
        button.addEventListener("click", () => { if (key !== lang) set(key); });
        return button;
      }));
    });
    translate(document.documentElement);
  });

  // before the page measures a part of itself: translated now, not after the script
  function now(root) {
    if (lang === "en" || !root) return;
    if (typeof explainHeads === "function") explainHeads(root);
    translate(root);
  }

  // Sunday … Saturday
  const WEEKDAYS = { en: ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"], de: ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"],
                     gsw: ["Su", "Mä", "Zi", "Mi", "Du", "Fr", "Sa"] }[lang];

  return { get lang() { return lang; }, WEEKDAYS, load, tr, now, set,
           collect() { if (!misses) { misses = new Set(); cache.clear(); } return [...misses]; } };
})();
