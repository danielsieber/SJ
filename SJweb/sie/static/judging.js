// Lists › Judges deductions: what the judges take off for flight, landing and outrun.
// Numbers and faults: Style Judging Guidelines of the FIS (edition 15.06.2024, still the newest on 26.12.2026), checked against the
// ICR of October 2026 (art. 431.2: at most 5 / 5 / 7 points, no Telemark 3, outrun 0.5–3, 4–5, fall 7). Every season again.
// Addresses as in LINKS of documents.py. Loaded before app.js.

const JUDGING_GUIDELINES = "https://assets.fis-ski.com/f/252177/x/727b866905/judgingguidelines-2024-09-26.pdf";
const JUDGING_ICR = "https://assets.fis-ski.com/f/252177/x/c67426c343/icr-ski-jumping-2024_e_clean.pdf";

// [name, at most, from … to, rows [points, fault, points off for, without a fault (null: the cell above goes on)]]
const JUDGING = [
  ["Flight", "5.0", "From the takeoff to the start of the landing movement", [
    ["0.5 – 3.0", "Flight position", ["Body and skis do not form a dynamic flight position", "Too aggressive or too passive", "No aesthetic overall impression"],
      ["Dynamic takeoff, smooth change into an aerodynamic flight position", "Keeps the speed forwards and gets the most lift"]],
    ["0.5 – 1.0", "Balance", ["Unsteady", "Too many or unnecessary movements of the body"], ["Stable flight"]],
    ["0.5 – 1.0", "Arms and legs", ["Arms or legs not symmetrical", "Knees bent"], ["Arms, legs and hips symmetrical during the whole flight", "Legs stretched"]],
    ["0.5 – 1.0", "Skis", ["Skis not symmetrical (not in the same plane)"], ["Skis symmetrical"]],
  ]],
  ["Landing", "5.0", "From the start of the landing movement until the whole weight is on the hill", [
    ["0.5 – 1.5", "Approach to landing", ["Knees bent too early or too much", "Arms or legs not symmetrical", "Arms rotate", "Upper body does not come up",
      "Hips too far back or too far forward", "Skis not symmetrical or not brought together"],
      ["Knees slightly bent", "Arms and legs symmetrical", "Upper body comes up, hips move forward", "Skis symmetrical, brought together until parallel"]],
    ["0.5 – 1.5", "Telemark with faults", ["Step already too large at touchdown", "Step after touchdown too small for a full Telemark, or too large",
      "Legs too stiff: the pressure is not absorbed", "Upper body bent over the front foot, or the weight mostly on one foot", "Telemark not held long enough"],
      ["Small step just before or at touchdown", "Then a larger step to the full Telemark: about the length of a foot, knees clearly bent",
        "Upper body upright, weight equal on both feet", "Held long enough to show full control"]],
    ["3.0", "No Telemark", ["Feet parallel at touchdown", "Also when the step comes afterwards (too late)", "Instead of the deduction for a Telemark with faults"],
      ["It stays at 3.0 with:", "Knees bent only a little to absorb the pressure", "Upper body upright, quickly up again"]],
    ["0.5 – 1.5", "Arms, legs and hips", ["Used to keep the balance", "Arms not symmetrical after the landing", "Upper body or hips too far forward or back",
      "Squat, above all without a Telemark: the deeper and longer, the more"], ["Calm and symmetrical, up again after the landing"]],
    ["0.5 – 1.0", "Skis", ["Not parallel at or after touchdown", "Do not touch down at the same time", "More than two ski widths apart", "One or both skis on edge",
      "Skis further apart than the step is long"], ["Parallel, at most two ski widths apart", "Flat on the hill"]],
  ]],
  ["Outrun phase", "7.0", "From the landing to the fall line", [
    ["0.5 – 1.5", "Minor faults", ["Unsteady for a short time", "Skis not flat or not parallel", "Slightly off the straight line down", "Body not upright before braking"],
      ["Up from the landing, body almost upright, knees slightly bent", "Straight down the middle of the hill", "Skis parallel, at most two ski widths apart, or in a snowplough",
        "Weight equal on both skis", "Arms and legs relaxed until past the fall line"]],
    ["2.0 – 2.5", "Significant faults", ["Clearly unsteady or out of balance", "Skis not flat or not parallel", "Far off the straight line down"], null],
    ["3.0", "Major faults", ["Very unsteady, or danger of a fall before or at the fall line", "One hand touches the hill or a ski (landing or outrun)"], null],
    ["4.0 – 5.0", "Loss of control", ["Both hands, the back or the bottom touch the hill or the skis (landing or outrun)"], null],
    ["7.0", "Fall", ["Fall before or on the fall line"], null],
  ]],
];

function renderJudging(workspace) {
  const section = document.createElement("section");
  section.className = "ranking crl-page";
  const list = (items) => `<ul>${items.map((x) => `<li>${x}</li>`).join("")}</ul>`;
  const link = (url, text) => `<a href="${url}" target="_blank" rel="noopener">${text}</a>`;
  const table = ([name, most, phase, rows]) => {
    const body = rows.map(([points, fault, off, good], i) => {
      let span = 1;
      while (rows[i + span] && rows[i + span][3] === null) span += 1;
      return `<tr><td class="jd-points">${points}</td><td class="jd-fault">${fault}</td><td>${list(off)}</td>` +
        (good ? `<td class="jd-good"${span > 1 ? ` rowspan="${span}"` : ""}><small>Without a fault</small>${list(good)}</td>` : "") + "</tr>";
    }).join("");
    return `<h4 class="jd-title"><b>${name}</b><b class="jd-most">at most ${most}</b><span class="rk-note">${phase}</span></h4>` +
      '<table class="ranking-table judge-table"><thead><tr><th>Deduction</th><th>Fault</th><th>Points off for</th><th>Without a fault</th></tr></thead>' +
      `<tbody>${body}</tbody></table>`;
  };
  section.innerHTML = '<div class="rk-head"><h3>Judges deductions</h3><span class="rk-note">Style Judging Guidelines of the FIS</span></div>' +
    rankingInfo([
      "Each of the five judges starts at 20 and takes off points for flight, landing and outrun, in steps of 0.5",
      "The highest and the lowest of the five marks do not count; the other three together: at most 60 points",
      "Several faults of a part add up, but never to more than its maximum",
    ], [
      `<span>Source:</span> ${link(JUDGING_GUIDELINES, "Style Judging Guidelines of the FIS (15.06.2024)")}`,
      `<span>Checked against:</span> ${link(`${JUDGING_ICR}#page=65`, "International Competition Rules, October 2026, art. 431")}`,
      "Shortened in our own words; the PDF of the FIS is binding",
    ]) + JUDGING.map(table).join("");
  workspace.append(section);
  wireRankingSection(section);
}
