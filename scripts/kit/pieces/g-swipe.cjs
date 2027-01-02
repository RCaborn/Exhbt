// Three swipe posts of six pictures. What makes people swipe is always the same: something real is cut by the right edge, and the next picture has the rest of it.
//   dissertation: one mint line. It leaves the 40 pages, strikes the title and four words out, is the graph, the path of the method, a snore, and ends under the address.
//   cvlines: scissors, a trolley, a bridge, the second counter and an arrow, each across an edge.
//   advert: the glasses, a pencil with a point at each end, an underline that turns into a tick, and two stacks of tins.
const { dice, curve, poly, f1, MARK, bar, vars, TONES, WHAT, COST, EG, SAYS } = require("../frame.cjs");
if (SAYS.words !== 200) throw new Error("cvlines: the fifth picture is a page of 200 words, and its line on the CV says so. Draw it anew.");
const W = 1080, H = 1350, INK = "#0e0f12", JADE = "#00755d", MINT = "#4fe9b4", WASH = "#e3fcf0", SERIF = `'Liberation Serif','Times New Roman',serif`;
const range = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const must = (what, is, want) => { if (is !== want) throw new Error(`${what}: ${is}, not ${want}`); };
const tx = (x, y, s, o = "", size = 24) => `<text x="${f1(x)}" y="${f1(y)}" style="font-size:${size}px;${o}">${s}</text>`;
/** "Made-up example", on every picture that shows a result we invented. */
const eg = (x, y, c, end = true) => tx(x, y, EG, `${end ? "text-anchor:end;" : ""}fill:${c}`, 26);
/** A number on a graph: the ground shows round it, so no grid line runs through its foot. */
const clear = (c) => `paint-order:stroke;stroke:${c};stroke-width:12px;stroke-linejoin:round;`;
const div = (x, y, w, style, inner, more = "") => `<div ${more} style="position:absolute;left:${x}px;top:${y}px;${w ? `width:${w}px;` : ""}${style}">${inner}</div>`;

const CSS = `
.s .top.small .ad { height: 46px; padding: 0 15px; border-radius: 10px; font-size: 29px; }
.s .top.small .logo { font-size: 36px; gap: 10px; } .s .top.small .logo svg { width: 39px; height: 39px; }
.s h1 { text-wrap: initial; white-space: nowrap; }
.s .big { font: 600 72px/1.04 Bricolage; letter-spacing: -.04em; white-space: nowrap; }
.s .ser { font-family: ${SERIF}; }
.s .strip { position: absolute; left: 0; right: 0; height: 122px; overflow: hidden; background: #fff; color: #55585f; font: 400 50px/1 ${SERIF}; box-shadow: 0 0 0 1px rgb(14 15 18 / .12), 0 22px 44px -22px rgb(14 15 18 / .5); }
.s .strip p { position: absolute; left: 112px; white-space: nowrap; } .s .strip p::before { content: "•"; position: absolute; left: -44px; }
.s .pen { position: relative; display: inline-block; white-space: nowrap; }
.s .pen > svg { position: absolute; overflow: visible; }
.s .job { position: absolute; left: 0; right: 0; font: 500 63px/74px Inter; letter-spacing: -.03em; white-space: nowrap; }
.s .job p { position: absolute; left: 122px; }
`;

/** The frame, with everything small on 2 to 5 and the foot on 6 alone. `art` lies under the words, `over` on top of them. */
function sheet({ tone, slide, h1 = "", size = 124, art = "", over = "", html = "", end, what = WHAT, cost = COST, costSize = 28, endSize = 70 }, link) {
  const small = slide > 1 && slide < 6, mint = tone === "mint";
  return `<div class="k s" id="k" style="width:${W}px;height:${H}px;${vars(tone)}">
<svg class="art" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${art}</svg>
<div class="top${small ? " small" : ""}" style="top:${small ? 46 : 52}px"><span class="ad">Ad</span><span class="logo">${MARK(mint ? INK : MINT, mint ? MINT : INK)}exhbt</span></div>
${h1 ? `<h1 style="left:62px;top:${small ? 122 : 146}px;font-size:${size}px">${h1}</h1>` : ""}${html}
${over ? `<svg class="art" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${over}</svg>` : ""}
${end ? `<div class="foot" style="top:1044px"><p class="end" style="font-size:${endSize}px;line-height:70px;white-space:nowrap">${end}</p><div style="height:24px"></div>${bar(link)}<p class="cost" style="margin-top:17px;padding-left:4px;font-size:${costSize}px">${what ? `<b>${what}</b><br>` : ""}${cost}</p></div>` : ""}
</div>`;
}

/* ---------- people: a head and shoulders, eight heads of hair, awake or asleep ---------- */
function person(x, y, k, { line, fill, hair = 0, asleep = false, top = fill, sw = 3 }) {
  const L = `stroke="${line}" stroke-width="${f1(sw / k)}" stroke-linecap="round" stroke-linejoin="round"`, tilt = asleep ? (hair % 2 ? 17 : -17) : 0;
  const hairs = [
    `<path d="M-23-4C-26-32 26-32 23-4C14-16-6-20-23-4z" fill="${line}"/>`,
    `<path d="M-23-2C-27-32 27-32 23-2C16-13-4-20-23-2z" fill="${line}"/>`,
    `${range(9, (i) => `<circle cx="${f1(-23 * Math.cos((Math.PI * i) / 8))}" cy="${f1(-8 - 21 * Math.sin((Math.PI * i) / 8))}" r="8.5" fill="${line}"/>`).join("")}`,
    `<circle cx="0" cy="-33" r="10" fill="${line}"/><path d="M-23-2C-27-32 27-32 23-2C12-17-12-17-23-2z" fill="${line}"/>`,
    `<path d="M0-26C-17-26-25-13-23 3C-13 0-3-8 0-19C3-8 13 0 23 3C25-13 17-26 0-26z" fill="${line}"/>`,
    `<path d="M-23-7H23C23-33-23-33-23-7z" fill="${line}"/><path d="M-26-7H34" fill="none" ${L}/>`,
    `<path d="M-23 0C-30-30-6-38 8-31C26-30 28-12 23 0C21-8 17-13 9-15C-2-9-14-8-19-10C-21-8-22-5-23 0z" fill="${line}"/>`,
    `<path d="M-23-3C-24-24-10-28 2-25C18-28 25-18 23-3C18-10 14-13 4-13C-8-13-16-14-23-3z" fill="${line}"/>`,
  ];
  const back = { 1: `<path d="M-26-4C-31-36 31-36 26-4L30 32Q0 42-30 32z" fill="${line}"/>`, 4: `<path d="M-26-4C-32-35 32-35 26-4C34 8 27 15 34 25C36 35 22 38 12 34H-12C-22 38-36 35-34 25C-27 15-34 8-26-4z" fill="${line}"/>` }[hair % 8] ?? "";
  const turn = `transform="translate(${asleep ? (hair % 2 ? 5 : -5) : 0} ${asleep ? 7 : 0}) rotate(${tilt})"`;
  const eyes = asleep ? `<path d="M-14 3q5 5 10 0M4 3q5 5 10 0" fill="none" ${L}/><path d="M-3 14h7" fill="none" ${L}/>` : `<circle cx="-8.5" cy="2" r="2.7" fill="${line}"/><circle cx="8.5" cy="2" r="2.7" fill="${line}"/><path d="M-6 13q6 4 12 0" fill="none" ${L}/>`;
  return `<g transform="translate(${f1(x)} ${f1(y)}) scale(${k})">${back ? `<g ${turn}>${back}</g>` : ""}<path d="M-9 18V32C-28 35-40 42-42 66H42C40 42 28 35 9 32V18z" fill="${top}" ${L}/><g ${turn}><ellipse cx="0" cy="0" rx="22" ry="25" fill="${fill}" ${L}/>${hairs[hair % 8]}${eyes}</g></g>`;
}

/* ---------- the study the first set takes apart: 40 people, 20 words, two rooms ---------- */
const study = (() => {
  const r = dice(29), score = (mean, sum) => { const a = range(20, () => Math.max(3, Math.min(19, Math.round(mean + 2.3 * r.n())))); let i = 0; while (a.reduce((x, y) => x + y) !== sum) { const d = Math.sign(sum - a.reduce((x, y) => x + y)), v = a[i % 20] + d; if (v > 2 && v < 20) a[i % 20] = v; i += 7; } return a; };
  const none = score(13, 260), phone = score(9, 180);
  const words = Array(20).fill(0), pull = range(20, (i) => 0.5 + 1.5 * Math.exp(-i / 2.4) + 2.4 * Math.exp(-(19 - i) / 2.2));
  [...none, ...phone].forEach((s) => { const left = new Set(range(20, (i) => i)); for (let k = 0; k < s; k++) { const at = [...left], all = at.reduce((x, i) => x + pull[i], 0); let p = r() * all, j = 0; while ((p -= pull[at[j]]) > 0 && j < at.length - 1) j++; left.delete(at[j]); words[at[j]]++; } });
  const tired = range(40, (i) => i % 2 === 0), slept = [...none, ...phone].map((_, i) => Math.max(1, (tired[i] ? 4.6 : 7.4) + 0.9 * r.n()));
  must("people", none.length + phone.length, 40); must("words forgotten more", (260 - 180) / 20, 4); must("recalls", words.reduce((x, y) => x + y), 440);
  return { none, phone, words, slept };
})();
const thread = (d, c = MINT, w = 9, o = "") => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${o}/>`;
/** A path of straight runs with round corners. */
const turns = (p, r) => { let d = `M${f1(p[0][0])} ${f1(p[0][1])}`; for (let i = 1; i < p.length - 1; i++) { const go = (q) => { const l = Math.hypot(q[0] - p[i][0], q[1] - p[i][1]), k = Math.min(r, l / 2) / l; return `${f1(p[i][0] + (q[0] - p[i][0]) * k)} ${f1(p[i][1] + (q[1] - p[i][1]) * k)}`; }; d += `L${go(p[i - 1])}Q${f1(p[i][0])} ${f1(p[i][1])} ${go(p[i + 1])}`; } const e = p[p.length - 1]; return d + `L${f1(e[0])} ${f1(e[1])}`; };
/** One dot a person, side by side where the scores are the same. */
const swarm = (scores, x, y, gap, r, a) => { const seen = {}; return scores.map((s) => { const n = (seen[s] = (seen[s] ?? 0) + 1), all = scores.filter((q) => q === s).length; return `<circle cx="${f1(x + (n - 1 - (all - 1) / 2) * gap)}" cy="${f1(y(s))}" r="${r}" ${a}/>`; }).join(""); };
// Where the line goes over each edge.
const E = { a: 456, b: 1262, c: 704, d: 1222, e: 826 };

/* 1. 40 pages, 10,000 words, each a small mark. */
function pages() {
  const r = dice(11), cols = 8, pw = 110, ph = 153, y0 = 540, px = 129, py = 160, x0 = 33;
  const kind = range(40, (i) => (i === 0 ? "title" : i === 1 ? "contents" : [11, 17, 22, 26, 30].includes(i) ? "graph" : i === 20 ? "table" : i >= 38 ? "refs" : "text"));
  const n = kind.map((k) => ({ title: 31, contents: 96, graph: 168, table: 176, refs: 236, text: 0 })[k]), texts = kind.filter((k) => k === "text").length, left = 10000 - n.reduce((a, b) => a + b); let t = 0;
  kind.forEach((k, i) => { if (k === "text") { n[i] = Math.floor(left / texts) + (t < left % texts ? 1 : 0); t++; } });
  let sheets = "", marks = "", count = 0; const at = [];
  kind.forEach((k, i) => {
    const x = x0 + (i % cols) * px, y = y0 + Math.floor(i / cols) * py, turn = r.of(-1.3, 1.3), tr = `transform="rotate(${f1(turn)} ${f1(x + pw / 2)} ${f1(y + ph / 2)})"`; at.push([x, y]);
    sheets += `<rect x="${x}" y="${y}" width="${pw}" height="${ph}" fill="#fff" ${tr}/>`;
    const put = (a, b, w) => { count++; return `M${f1(a)} ${f1(b)}h${f1(w)}`; };
    let d = "", extra = "", need = n[i];
    const flow = (X, Y, w, lines, lead, mean, ragged = 0) => { let b = Y; for (let l = 0; l < lines && need > 0; l++, b += lead) { let a = X; const end = X + w - (ragged && l % ragged === ragged - 1 ? r.of(0.3, 0.7) * w : 0); while (need > 0) { const q = Math.max(1.7, mean * r.of(0.4, 1.6)); if (a + q > end) break; d += put(a, b, q); need--; a += q + 1.7; } } return b; };
    const m = 10, w = pw - 2 * m;
    if (k === "title") { let b = y + 44; [5, 5, 4].forEach((c) => { let a = x + 18; range(c, () => { const q = r.of(8, 14); if (need-- > 0) { d += put(a, b, q); a += q + 3; } }); b += 8; }); b += 22; while (need > 0) { let a = x + 28; for (let q = 0; q < 6 && need > 0; q++) { const z = r.of(4, 8); d += put(a, b, z); need--; a += z + 2; } b += 6; } }
    else if (k === "contents") { let b = y + 17; while (need > 0) { let a = x + m + (r() < 0.6 ? 7 : 0); const c = Math.min(need - 1, 2 + Math.floor(r() * 4)); range(Math.max(0, c), () => { const q = r.of(3, 8); d += put(a, b, q); need--; a += q + 1.7; }); extra += `<path d="M${f1(a + 2)} ${f1(b)}H${x + pw - 18}" stroke="${INK}" stroke-width="1" stroke-dasharray="1 2.4" opacity=".6"/>`; if (need > 0) { d += put(x + pw - 14, b, 4); need--; } b += 6; } }
    else {
      let Y = y + 14;
      if (k === "graph" || k === "table") {
        const g = Y + 28, gh = 44; Y = flow(x + m, Y, w, 4, 5.6, 4.1);
        if (k === "graph") { const p = range(i === 22 ? 5 : 12, (q) => [x + 20 + (q * (w - 22)) / (i === 22 ? 4 : 11), g + gh - 5 - r.of(4, 33)]); extra += `<path d="M${x + 16} ${f1(g)}V${f1(g + gh)}H${x + pw - 12}" fill="none" stroke="${INK}" stroke-width="1.4"/>` + (i % 2 ? `<path d="${poly(p)}" fill="none" stroke="${JADE}" stroke-width="2.2"/>` : p.map((q) => `<rect x="${f1(q[0] - 3)}" y="${f1(q[1])}" width="${i === 22 ? 9 : 5}" height="${f1(g + gh - q[1])}" fill="${JADE}"/>`).join("")); }
        else extra += range(7, (q) => `<path d="M${x + 14} ${f1(g + 2 + q * 7)}H${x + pw - 14}" stroke="${INK}" stroke-width=".9"/>`).join("") + range(4, (q) => `<path d="M${f1(x + 14 + (q * (pw - 28)) / 3)} ${f1(g + 2)}V${f1(g + 44)}" stroke="${INK}" stroke-width=".9"/>`).join("");
        Y = g + gh + 9;
      } else if (k === "text" && i % 6 === 2) { d += put(x + m, Y, 26) + put(x + m + 29, Y, 17); need -= 2; Y += 8.5; }
      flow(x + m, Y, w, 40, k === "text" ? 5.55 : 5.45, k === "text" ? 4.0 : 3.8, k === "refs" ? 3 : 9);
    }
    must("page " + i, need, 0);
    marks += `<g ${tr}><path d="${d}" stroke="${INK}" stroke-width="${k === "title" ? 3.4 : 2.6}" fill="none" opacity=".88"/>${extra}</g>`;
  });
  must("words", count, 10000);
  // The line: it takes something from a page here and there and goes out beside the headline.
  const G = (i) => x0 + i * px - (px - pw) / 2, V = (row, v) => y0 + row * py + ph * v, [sx, sy] = [x0 + 16, V(4, 0.62)];
  const way = turns([[sx, sy], [G(3), sy], [G(3), V(3, 0.55)], [G(1), V(3, 0.55)], [G(1), V(2, 0.3)], [G(5), V(2, 0.3)], [G(5), V(3, 0.7)], [G(7), V(3, 0.7)], [G(7), V(1, 0.5)], [G(6), V(1, 0.5)], [G(6), V(0, 0.4)], [x0 + 7.62 * px, V(0, 0.4)], [x0 + 7.62 * px, E.a], [W + 40, E.a]], 44);
  const start = [sx, sy];
  return sheets + thread(way, INK, 17) + thread(way, MINT, 11) + `<circle cx="${f1(start[0])}" cy="${f1(start[1])}" r="12" fill="${MINT}" stroke="${INK}" stroke-width="4"/>` + marks;
}

/* 2. What you found, and the twenty words: 9 kept, 7 lost either way, 4 lost to the phone. */
const WORDS = [["button", 1], ["ladder", 0], ["marmalade", 1], ["pigeon", 1], ["envelope", 0], ["candle", 1], ["bicycle", 0], ["harbour", 0], ["walnut", 1], ["curtain", 0], ["trumpet", 1], ["gravel", 0], ["kettle", 1], ["pillow", 1], ["compass", 0], ["giraffe", 1], ["teapot", 2], ["orchard", 2], ["violin", 2], ["saddle", 2]];
[[1, 9], [0, 7], [2, 4]].forEach(([k, n]) => must("words of kind " + k, WORDS.filter((w) => w[1] === k).length, n));
function found() {
  const top = 380, X = [64, 322, 580, 838], y = (r) => 1006 + r * 64;
  const words = WORDS.map(([w, k], i) => tx(X[i % 4], y(Math.floor(i / 4)), w, `font:600 44px Bricolage;letter-spacing:-.02em;fill:${k ? "#fff" : "rgb(255 255 255 / .34)"}`, 44)).join("");
  const y1 = top + 60, y2 = top + 118;
  const way = `M-20 ${E.a}C10 ${E.a} 20 ${y1} 60 ${y1}H1000a29 29 0 0 1 0 58H60C34 ${y2} 26 ${y2 + 22} 26 ${y2 + 50}V${E.b - 42}C26 ${E.b - 12} 36 ${E.b - 14} 62 ${E.b - 14}H960C1010 ${E.b - 14} 1030 ${E.b} ${W + 20} ${E.b}`;
  return {
    art: `<rect x="0" y="${top}" width="${W}" height="178" fill="#fff"/><g style="font-family:${SERIF}">${tx(64, y1 + 11, "An investigation into the effects of smartphone", `font:400 45px ${SERIF};fill:#34363b`)}${tx(64, y2 + 11, "presence on recall in students", `font:400 45px ${SERIF};fill:#34363b`)}</g>${words}${eg(1016, 812, "#c9cbcf")}`,
    over: `<clipPath id="on"><rect x="0" y="${top}" width="${W}" height="178"/></clipPath>${thread(way)}<g clip-path="url(#on)">${thread(way, JADE)}</g>`,
    html: div(62, 596, 0, "", `With a phone in the room,<br>people forgot <span style="color:${MINT}">4 more<br>words in every 20.</span>`, 'class="big"') + div(64, 852, 952, "font:500 27px/1.34 Inter;color:#c9cbcf", "The 20 words, shuffled. The average person forgot seven of them (grey), and with a phone in the room four more (struck out)."),
  };
}

/* 3. The graph to keep, with one dot a person, and four of the same study that can go. */
function graphs() {
  const y = (v) => 968 - v * 29.3, a = 360, b = 770, g = "rgb(255 255 255 / .5)", hair = "rgb(255 255 255 / .16)"; must("line meets edge", Math.round(y(9)), E.c);
  const axis = [0, 5, 10, 15, 20].map((v) => `<path d="M112 ${f1(y(v))}H1016" stroke="${hair}" stroke-width="2"/>${tx(96, y(v) + 9, v, "text-anchor:end;fill:#c9cbcf", 25)}`).join("");
  const dots = swarm(study.none, a, y, 27, 9.5, `fill="none" stroke="#fff" stroke-width="3"`) + swarm(study.phone, b, y, 27, 9.5, `fill="none" stroke="#fff" stroke-width="3"`);
  const way = `M-20 ${E.b}C24 ${E.b} 28 ${E.b - 30} 28 ${E.b - 60}V${f1(y(13) + 50)}C28 ${f1(y(13) + 14)} 40 ${f1(y(13))} 76 ${f1(y(13))}H${a + 118}C${a + 200} ${f1(y(13))} ${b - 200} ${f1(y(9))} ${b - 118} ${f1(y(9))}H${W + 20}`;
  const lab = tx(a, y(20) + 34, "No phone", "text-anchor:middle;font-weight:600", 32) + tx(b, y(20) + 34, "Phone in the room", "text-anchor:middle;font-weight:600", 32) + tx(a + 128, y(13) - 20, "13", `${clear(INK)}text-anchor:middle;font:600 66px Bricolage;fill:${MINT}`) + tx(b + 170, y(9) - 20, "9", `${clear(INK)}text-anchor:middle;font:600 66px Bricolage;fill:${MINT}`) + tx(112, y(0) + 38, "Words remembered, one dot a person", "fill:#c9cbcf", 26) + eg(1016, y(0) + 38, "#c9cbcf");
  // The other four, from the same 40 people.
  const top = 1062, h = 148, w = 196, X = (i) => 76 + i * 246, bin = (s) => range(9, (i) => s.filter((v) => Math.floor((v - 2) / 2) === i).length), box = (i) => `<path d="M${X(i)} ${top}V${top + h}H${X(i) + w}" fill="none" stroke="${g}" stroke-width="2.4"/>`;
  const A = bin(study.none), B = bin(study.phone), top1 = Math.max(...A, ...B), hist = range(9, (i) => [[A, "fill:none"], [B, `fill:${g}`]].map(([s, f], k) => `<rect x="${f1(X(0) + 8 + i * 20.6 + k * 9)}" y="${f1(top + h - (s[i] / top1) * (h - 12))}" width="8.5" height="${f1((s[i] / top1) * (h - 12))}" style="${f}" stroke="${g}" stroke-width="1.6"/>`).join("")).join("");
  const ang = 2 * Math.PI * (440 / 800), cx = X(1) + w / 2, cy = top + h / 2, R = 72, pie = `<circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="${g}" stroke-width="2.4"/><path d="M${cx} ${cy}V${cy - R}A${R} ${R} 0 1 1 ${f1(cx + R * Math.sin(ang))} ${f1(cy - R * Math.cos(ang))}z" fill="${g}"/>`;
  const most = Math.max(...study.words), pos = study.words.map((n, i) => [X(2) + 10 + i * 9.6, top + h - (n / most) * (h - 12)]), line = `<path d="${poly(pos)}" fill="none" stroke="${g}" stroke-width="3"/>${pos.map((p) => `<circle cx="${f1(p[0])}" cy="${f1(p[1])}" r="3.6" fill="${g}"/>`).join("")}`;
  const all = [...study.none, ...study.phone], sc = study.slept.map((s, i) => `<circle cx="${f1(X(3) + ((s - 1) / 9) * w)}" cy="${f1(top + h - (all[i] / 20) * h)}" r="4.4" fill="${g}"/>`).join("");
  must("dots", all.length, 40);
  return axis + thread(way) + dots + lab + box(0) + hist + pie + box(2) + line + box(3) + sc + tx(76, 1288, "The same 40 people. These four can stay in the appendix.", "fill:#c9cbcf", 29);
}

/* 4. How, as a path. */
function steps() {
  const y1 = E.c, y2 = E.d, L = { line: "#fff", fill: INK };
  const way = `M-20 ${y1}H952a69 69 0 0 1 0 138H112a48 48 0 0 0 -48 48V${y2 - 60}a60 60 0 0 0 60 60H${W + 20}`;
  const people = range(40, (i) => person(94 + (i % 10) * 42, y1 - 238 + Math.floor(i / 10) * 60, 0.5, { ...L, hair: (i * 5 + Math.floor(i / 10) * 3) % 8, sw: 2 })).join("");
  let rooms = ""; let seats = 0;
  [0, 1].forEach((k) => {
    const x = 572 + k * 226, y = y1 - 250, w = 206, h = 222;
    rooms += `<path d="M${x + 58} ${y + h}H${x + w}V${y}H${x}V${y + h}H${x + 16}" fill="none" stroke="#fff" stroke-width="5"/><path d="M${x + 16} ${y + h}V${y + h - 40}A42 42 0 0 1 ${x + 58} ${y + h}" fill="none" stroke="#fff" stroke-width="2"/><rect x="${x + 63}" y="${y + 18}" width="80" height="38" rx="4" fill="none" stroke="#fff" stroke-width="3"/>`;
    range(20, (i) => { seats++; const a = x + 31 + (i % 5) * 36, b = y + 80 + Math.floor(i / 5) * 28; rooms += `<circle cx="${a}" cy="${b}" r="8" fill="#fff"/><path d="M${a - 10} ${b + 6}q10 10 20 0" fill="none" stroke="#fff" stroke-width="2.6"/>`; });
    if (k) rooms += `<rect x="${x + 94}" y="${y + 22}" width="18" height="30" rx="4" fill="${MINT}"/>`;
  });
  must("seats", seats, 40);
  // Twenty words, read out by somebody with a list.
  const r = dice(5); let said = 0, out = ""; range(5, (row) => range(4, (c) => { said++; const x = 312 + c * 54 + (row % 2) * 10, y = y2 - 222 + row * 34 + c * (row - 2) * 8; out += `<path d="M${x} ${f1(y)}h${f1(r.of(18, 38))}" stroke="#fff" stroke-width="8" stroke-linecap="round" opacity="${f1(1 - c * 0.17)}"/>`; })); must("said", said, 20);
  const reader = person(184, y2 - 182, 2.15, { ...L, hair: 3, sw: 4 }) + `<ellipse cx="184" cy="${y2 - 152}" rx="12" ry="15" fill="${INK}" stroke="#fff" stroke-width="4"/>` + `<path d="M214 ${y2 - 88}l58-10l10 70l-58 10z" fill="${INK}" stroke="#fff" stroke-width="4" stroke-linejoin="round"/>${range(5, (i) => `<path d="M${f1(227 + i * 1.6)} ${y2 - 74 + i * 11}l${36} -6" stroke="#fff" stroke-width="2.4"/>`).join("")}`;
  const tally = (x, y, n, c) => range(n, (i) => { const gate = Math.floor(i / 5), k = i % 5, X = x + gate * 104 + k * 19; return k === 4 ? `<path d="M${x + gate * 104 - 12} ${y + 56}L${x + gate * 104 + 70} ${y + 8}" stroke="${c}" stroke-width="7" stroke-linecap="round"/>` : `<path d="M${X} ${y}l${k % 2 ? 2 : -2} 64" stroke="${c}" stroke-width="7" stroke-linecap="round"/>`; }).join("");
  const count = tx(596, y2 - 268, "No phone", "fill:#c9cbcf", 27) + tally(604, y2 - 250, 13, "#fff") + tx(596, y2 - 128, "Phone in the room", "fill:#c9cbcf", 27) + tally(604, y2 - 110, 9, MINT);
  const say = (x, y, s) => tx(x, y, s, "font-weight:600;letter-spacing:-.03em", 38);
  return thread(way) + people + rooms + reader + out + count + say(64, y1 + 62, "Asked 40 people") + say(572, y1 + 62, "Sat them in two rooms") + say(96, y2 + 62, "Read out 20 words") + say(566, y2 + 62, "Counted what came back") + eg(1016, 331, "#c9cbcf");
}

/* 5. Forty people, twenty of them asleep. */
function sleepy() {
  const r = dice(41), n = 40, out = new Set(); while (out.size < 20) out.add(Math.floor(r() * n)); let s = "", nod = 0;
  range(4, (row) => range(10, (c) => { const i = row * 10 + c, z = out.has(i); if (z) nod++; s += person(110 + c * 98, 930 + row * 112, 0.98, { line: z ? MINT : "#a2a4a8", fill: INK, hair: (i * 3 + row * 2) % 8, asleep: z, sw: 3.2 }); }));
  must("asleep", nod, 20);
  // It breathes, and it snores.
  const breath = curve(range(39, (i) => [110 + i * 26, E.e + (i > 1 && i < 37 ? 13 * Math.sin((i - 1) * 0.698) : 0)]), 0.5).replace(/^M/, "L");
  const way = `M-20 ${E.d}C20 ${E.d} 26 ${E.d - 30} 26 ${E.d - 60}V${E.e + 50}C26 ${E.e + 14} 40 ${E.e} 76 ${E.e}${breath}L${W + 20} ${E.e}`;
  const z = (x, y, k) => thread(`M${x} ${y - 52 * k}h${46 * k}l${-50 * k} ${52 * k}h${52 * k}`, MINT, 9 + 4 * k);
  s += z(696, 776, 0.8) + z(768, 734, 1.25) + z(868, 676, 1.85);
  return s + thread(way) + eg(1016, 331, "#c9cbcf");
}

/* 6. The page: what was found, its graph, how, and what would change. The graph is one the site draws for everybody (lib/exhbt/charts.ts), so no dot for each person. */
function onepage() {
  const x = 112, y = 146, w = 856, h = 864, Y = (v) => 730 - v * 14.6, a = x + 160, b = x + 344, r = x + w;
  const inside = `M${x + 88} ${f1(Y(13))}H${a + 40}C${a + 80} ${f1(Y(13))} ${b - 80} ${f1(Y(9))} ${b - 40} ${f1(Y(9))}H${x + 456}`;
  const outside = `M-20 ${E.e}C60 ${E.e} 20 ${f1(Y(13))} ${x + 10} ${f1(Y(13))}` + `M${r - 10} ${f1(Y(9))}C1050 ${f1(Y(9))} 1046 480 1046 420V${y + 126}C1046 ${y + 96} 1032 ${y + 82} 1002 ${y + 82}H${r - 4}`;
  const X = x + 484, st = [["Asked 40 people", 0], ["Sat them in two rooms", 1], ["Read out 20 words", 2], ["Counted what came back", 3]];
  return `${thread(outside)}<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="22" fill="#fff"/><path d="M${x} ${y + 82}H${r}" stroke="rgb(14 15 18 / .14)" stroke-width="2"/>
  <g transform="translate(${x + 44} ${y + 20}) scale(.2)">${MARK().replace(/<\/?svg[^>]*>/g, "")}</g>${tx(x + 104, y + 54, "your-name.exhbt.co.uk", `font-weight:600;letter-spacing:-.02em;fill:${INK}`, 37)}
  ${thread(`M${r} ${y + 82}H${x + 104}`, JADE, 8)}<circle cx="${x + 104}" cy="${y + 82}" r="11" fill="${JADE}"/>
  ${["With a phone in the room, people", "forgot 4 more words in every 20."].map((s, i) => tx(x + 44, y + 149 + i * 57, s, `font:600 54px Bricolage;letter-spacing:-.04em;fill:${INK}`)).join("")}
  ${[0, 10, 20].map((v) => `<path d="M${x + 84} ${f1(Y(v))}H${x + 456}" stroke="rgb(14 15 18 / .15)" stroke-width="2"/>${tx(x + 74, Y(v) + 8, v, "text-anchor:end;fill:#3e4044", 24)}`).join("")}${tx(x + 44, Y(20) - 20, "Words remembered", "fill:#3e4044", 24)}
  ${[[a, 13, MINT], [b, 9, JADE]].map(([at, v, c]) => `<path d="M${at - 52} ${f1(Y(0))}V${f1(Y(v) + 6)}q0 -6 6 -6H${at + 46}q6 0 6 6V${f1(Y(0))}z" fill="${c}"/>`).join("")}${thread(inside, JADE, 7)}
  ${tx(a, Y(13) - 18, "13", `${clear("#fff")}text-anchor:middle;font:600 42px Bricolage;fill:${JADE}`)}${tx(b, Y(9) - 18, "9", `${clear("#fff")}text-anchor:middle;font:600 42px Bricolage;fill:${JADE}`)}
  ${tx(a, Y(0) + 32, "No phone", `text-anchor:middle;fill:${INK}`, 24)}${tx(b, Y(0) + 32, "Phone", `text-anchor:middle;fill:${INK}`, 24)}
  <path d="M${X} ${y + 310}V${y + 570}" stroke="${JADE}" stroke-width="5"/>${st.map(([s], i) => `<circle cx="${X}" cy="${y + 310 + i * 86.6}" r="10" fill="#fff" stroke="${JADE}" stroke-width="5"/>${tx(X + 26, y + 319 + i * 86.6, s, `fill:${INK};letter-spacing:-.01em`, 24.5)}`).join("")}
  <rect x="${x + 44}" y="${y + 646}" width="${w - 88}" height="180" rx="14" fill="${WASH}"/>${tx(x + 72, y + 691, "What I’d do differently", `font-weight:600;fill:${INK}`, 28)}${["Half of them told me later they’d hardly", "slept. Next time I’d ask first."].map((s, i) => tx(x + 72, y + 745 + i * 45, s, `font:600 36px Bricolage;letter-spacing:-.02em;fill:${INK}`)).join("")}${eg(r - 44, y + 54, "#3e4044")}`;
}

const D = (slide, name, alt, make) => ({ id: `dissertation-${slide}`, set: "swipe", of: "dissertation", slide, name: "One page from 10,000 words", alt, tone: "ink", shapes: ["post"], css: CSS, html: (shape, link) => sheet({ tone: "ink", slide, ...make(TONES.ink) }, link) });
const dissertation = [
  D(1, "", "Forty pages of a dissertation laid out in rows, 10,000 small marks for its words, and one green line drawn out of them.", () => ({ h1: "How to get<br>10,000 words<br>onto one page.", size: 130, art: pages() })),
  D(2, "", "A long dissertation title crossed out. Under it, in large letters, what a made-up study found: with a phone in the room, people forgot 4 more words in every 20. Below are the 20 words, seven of them grey and four struck through.", () => ({ h1: "Start with what<br>you found.", size: 126, ...found() })),
  D(3, "", "One large graph with a dot for each of 40 people and a green line falling from 13 words to 9. Four small grey graphs stand under it. A made-up example.", () => ({ h1: "Keep one graph.<br>The one that shows it.", size: 110, art: graphs() })),
  D(4, "", "A green path past four drawings: 40 people, two rooms with 20 seats each and a phone on the desk in one, somebody reading out 20 words, and tally marks for 13 and 9. A made-up example.", () => ({ h1: "Say how, in<br>four steps.", size: 126, art: steps() })),
  D(5, "", "Forty people in rows, 20 of them asleep, with a green line rising and falling above them and the letters zzz. The words say that half of them told me later they’d hardly slept.", () => ({ h1: "Say what you’d<br>do differently.", size: 126, art: sleepy(), html: div(62, 402, 0, "", "Half of them told me later<br>they’d hardly slept.<br>Next time I’d ask first.", 'class="big" ') })),
  D(6, "", "The finished page of the made-up study at its own address, with the finding, the graph, the four steps and what to do differently.", () => ({ art: onepage(), end: "Then give it an address." })),
];

/* ==================== Four lines to cut from your CV ==================== */
const strike = (x, y, w, c = INK) => `<path d="M${x} ${y + 9}C${x + w * 0.2} ${y - 3} ${x + w * 0.5} ${y + 5} ${x + w} ${y - 9}L${x + w - 3} ${y + 2}C${x + w * 0.55} ${y + 14} ${x + w * 0.2} ${y + 9} ${x + 3} ${y + 19}z" fill="${c}"/>`;
const strip = (says, w, around) => `<div class="strip" style="top:128px"><p style="top:-31px">${around[0]}</p><p style="top:36px">${says}</p><p style="top:103px">${around[1]}</p></div>`;

/** A pair of shears with the pivot at x, y: the blades point left, the rings are on the right. */
const shears = (x, y, open = 9) => {
  const half = (m) => `<g transform="scale(1 ${m}) rotate(${open})"><path d="M-372 3C-250-20-110-31 18-27C74-24 104 10 142 24L132 58C84 44 40 12 2 8C-120 6-250 6-372 3z" fill="#fff" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/><path d="M-352 2C-240-9-120-13-20-11" fill="none" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/><path fill-rule="evenodd" d="M112 12C150-14 238-20 288 18C322 48 300 98 240 104C176 110 122 82 106 50C102 36 104 22 112 12zM150 30C138 44 168 74 226 74C268 72 280 48 260 34C230 14 170 12 150 30z" fill="${JADE}" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/></g>`;
  return `<g transform="translate(${x} ${y}) scale(.9)">${half(1)}${half(-1)}<circle r="12" fill="#fff" stroke="${INK}" stroke-width="5"/><path d="M-6 5L6-5" stroke="${INK}" stroke-width="4"/></g>`;
};
const SHEARS = [1026, 1214];

/* 1. The CV itself, four slots cut out of it. */
function cutcv() {
  const f = (o = "") => `font:400 47px ${SERIF};fill:#34363b;${o}`, line = (y, s) => `<circle cx="78" cy="${y - 15}" r="5" fill="#34363b"/>${tx(112, y, s, f())}`;
  const slot = (y) => `<path d="M58 ${y - 50}H640V${y + 18}H58z" fill="${MINT}"/><path d="M58 ${y - 50}H640V${y - 40}H68V${y + 18}H58z" fill="${JADE}"/><path d="M58 ${y - 50}H640V${y + 18}H58z" fill="none" stroke="${INK}" stroke-width="2.5"/>`;
  const slip = (y, s, x, turn, w = 600) => `<g transform="translate(${x} ${y}) rotate(${turn})"><path d="M6-44H${w + 6}V28H6z" fill="${INK}" opacity=".16"/><path d="M0-50H${w}V18H0z" fill="#fff" stroke="${INK}" stroke-width="2.5"/><circle cx="24" cy="-15" r="5" fill="#34363b"/>${tx(54, 0, s, f("fill:" + INK))}</g>`;
  const Y = [680, 768, 856, 944, 1032, 1120, 1238];
  return `${tx(58, 592, "Skills", `font:700 47px ${SERIF};fill:#34363b`)}<path d="M58 612H1080" stroke="#34363b" stroke-width="2.5"/>
  ${line(Y[1], "First aid certificate")}${line(Y[4], "Full clean driving licence")}${slot(Y[0])}${slot(Y[2])}${slot(Y[3])}${slot(Y[6] - 0)}${line(Y[5], "Languages: GCSE French")}
  ${slip(Y[0] + 10, "Strong analytical skills", 408, 3.2)}${slip(Y[2] - 14, "Team player", 566, -3.4, 420)}${slip(Y[3] + 10, "Attention to detail", 330, 2.4, 520)}${slip(Y[6] - 4, "Good communicator", 58, 0, 582)}`;
}
/* 2. Two hundred trolleys, pushed together the way they stand outside a shop. */
function trolley(x, y, c, bg, k = 1) {
  return `<g transform="translate(${f1(x)} ${f1(y)}) scale(${k})" fill="none" stroke="${c}" stroke-linecap="round" stroke-linejoin="round"><path d="M18 18L96 28L86 66H30z" fill="${bg}" stroke-width="3.6"/><path d="M22 34L93 41M26 50L90 54M36 21L43 66M54 23L57 66M74 25L72 66" stroke-width="1.7"/><path d="M0 4H12L34 82H84" stroke-width="4.2"/><path d="M-3 4H8" stroke-width="7"/><circle cx="38" cy="93" r="6.5" fill="${bg}" stroke-width="3.4"/><circle cx="80" cy="93" r="6.5" fill="${bg}" stroke-width="3.4"/></g>`;
}
const TROLLEY = { y: 746, pitch: 23.4, x: 56 };
function trolleys() {
  let n = 0, hot = 0, s = ""; const row = (count, x, y, c, p = TROLLEY.pitch) => { range(count, (i) => { n++; if (c === JADE) hot++; s += trolley(x + i * p, y, c, "#fff"); }); };
  row(41, 40, 628, JADE); row(43, TROLLEY.x, TROLLEY.y, JADE); row(41, 40, 864, "#8b8e94"); row(41, 40, 982, "#8b8e94"); row(34, 258, 1100, "#8b8e94", 21.5);
  must("trolleys", n, 200); must("delivery cost", hot, 84); return s + tx(258, 1290, "One trolley for each shopper", "fill:#3e4044", 26) + eg(1016, 1290, "#3e4044");
}
/* 3. The bridge the others built, and the numbers. A Warren truss of six panels with 48 N hung in the middle; every force is worked out. */
const TR = { x: 420, y: 1130, p: 135, h: 180, n: 6 };
function truss(dx) {
  const P = 48, R = P / 2, B = (i) => [TR.x + i * TR.p - dx, TR.y], T = (i) => [TR.x + (i + 0.5) * TR.p - dx, TR.y - TR.h];
  const stick = (a, b, w = 13) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(-(b[1] - a[1]) / l) * (w / 2), ((b[0] - a[0]) / l) * (w / 2)]; return `<path d="M${f1(a[0] + u[0])} ${f1(a[1] + u[1])}L${f1(b[0] + u[0])} ${f1(b[1] + u[1])}L${f1(b[0] - u[0])} ${f1(b[1] - u[1])}L${f1(a[0] - u[0])} ${f1(a[1] - u[1])}z" fill="#fff" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`; };
  const num = (a, b, v) => { const x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2, t = String(Math.round(v)), w = 22 + t.length * 15; return `<rect x="${f1(x - w / 2)}" y="${f1(y - 18)}" width="${w}" height="36" rx="18" fill="${JADE}"/>${tx(x, y + 9, t, "text-anchor:middle;fill:#fff;font-weight:600", 25)}`; };
  let s = "", l = ""; const sin = TR.h / Math.hypot(TR.h, TR.p / 2);
  for (let i = 0; i < TR.n; i++) { s += stick(B(i), T(i)) + stick(T(i), B(i + 1)); if (i % 2 === 0 || i === 3) l += num(B(i), T(i), R / sin); }
  for (let i = 0; i < TR.n; i++) { const m = Math.min(i + 0.5, TR.n - i - 0.5); s += stick(B(i), B(i + 1), 15); l += num(B(i), B(i + 1), (R * m * TR.p) / TR.h); }
  for (let i = 0; i < TR.n - 1; i++) { const m = Math.min(i + 1, TR.n - i - 1); s += stick(T(i), T(i + 1), 15); l += num(T(i), T(i + 1), (R * m * TR.p) / TR.h); }
  const joint = [...range(TR.n + 1, B), ...range(TR.n, T)].map((p) => `<circle cx="${f1(p[0])}" cy="${f1(p[1])}" r="9" fill="#fff" stroke="${INK}" stroke-width="3"/><circle cx="${f1(p[0])}" cy="${f1(p[1])}" r="2.4" fill="${INK}"/>`).join("");
  const books = (x) => `<path d="M${x - 62} 1250h124v-34h-124zM${x - 54} 1216h112v-30h-112zM${x - 58} 1186h108v-40h-108z" fill="#fff" stroke="${INK}" stroke-width="3.4" stroke-linejoin="round"/><path d="M${x - 46} 1233h40M${x - 40} 1201h60M${x - 44} 1166h30" stroke="${INK}" stroke-width="3"/>`;
  const m = B(3), load = `<path d="M${m[0]} ${m[1] + 8}v22" stroke="${INK}" stroke-width="4"/><path d="M${m[0] - 26} ${m[1] + 30}h52l10 60h-72z" fill="${INK}"/>${tx(m[0], m[1] + 70, "48 N", "text-anchor:middle;fill:#fff;font-weight:600", 24)}`;
  return books(B(0)[0] - 8) + books(B(6)[0] + 8) + s + joint + load + l;
}
function model() {
  // Each of the four stands behind one panel of the bridge, their hands off it, so the forces are the ones in the bars.
  const L = { line: INK, fill: "#fff", sw: 3.6 }, others = [5, 4, 2, 7].map((h, i) => { const x = TR.x + (i + 1) * TR.p, y = 851; return `<path d="M${x - 62} 948V1250H${x + 62}V948z" fill="#edeff0"/>` + person(x, y, 1.5, { ...L, top: "#edeff0", hair: h }); }).join("");
  const me = person(196, 924, 2.75, { line: INK, fill: "#fff", top: WASH, hair: 1, sw: 5 });
  const nums = [["Top", "18", "36", "54"], ["Bottom", "9", "27", "45"], ["Sloped", "26", "26", "26"]];
  const page = `<path d="M44 1116h318l16 134H28z" fill="#fff" stroke="${INK}" stroke-width="3.6" stroke-linejoin="round"/>${nums.map((r, j) => r.map((c, i) => tx(56 + (i ? 60 + i * 60 : 0) - j * 4 + (i ? 14 : 0), 1153 + j * 38, c, `fill:${i ? JADE : INK};font-weight:600;${i ? "text-anchor:middle" : ""}`, 26)).join("")).join("")}`;
  return others + me + `<path d="M0 1252H${W}" stroke="${INK}" stroke-width="6"/>` + truss(0) + page + tx(64, 1310, "Top in compression, bottom in tension. Forces in newtons.", "fill:#3e4044;letter-spacing:-.01em", 25) + eg(1016, 1310, "#3e4044") + trolley(TROLLEY.x + 42 * TROLLEY.pitch - W, TROLLEY.y, JADE, "#fff");
}
/* 4. 1,204 beetles and the two counters. */
const CLICK = { y: 1108, R: 142 };
function clicker(x, y, R) {
  const k = R / 142, c = "#fff";
  return `<g transform="translate(${x} ${y}) scale(${k})"><path d="M36-150l14-46h44l8 60z" fill="${JADE}" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/><path d="M40-196h64" stroke="${INK}" stroke-width="13" stroke-linecap="round"/><path d="M136-34h22v68h-22z" fill="${c}" stroke="${INK}" stroke-width="5"/><path d="M147-24v48M154-24v48" stroke="${INK}" stroke-width="2"/><circle cy="164" r="26" fill="none" stroke="${INK}" stroke-width="8"/><circle r="142" fill="${c}" stroke="${INK}" stroke-width="7"/><circle r="124" fill="none" stroke="${INK}" stroke-width="2.4"/>${range(4, (i) => `<rect x="${-104 + i * 52}" y="-42" width="52" height="84" fill="${INK}" stroke="${c}" stroke-width="2.5"/>${tx(-78 + i * 52, 24, "1204"[i], `text-anchor:middle;font:600 68px Bricolage;fill:${MINT}`)}`).join("")}<path d="M-46 84q46 22 92 0" fill="none" stroke="${INK}" stroke-width="3"/><path d="M-60-76q60-34 120 0" fill="none" stroke="${INK}" stroke-width="3"/></g>`;
}
function beetles() {
  const r = dice(3), N = 1204, top = 566, one = [470, CLICK.y], two = [W, CLICK.y], end = TR.x + 6 * TR.p - W + 82;
  const open = (x, y, g) => [one, two].every(([a, b]) => Math.hypot(x - a, y - b) > CLICK.R + g * 0.75 && !(x > a + 24 - g / 2 && x < a + 116 + g / 2 && y > b - 214 && y < b) && !(x > a && x < a + 162 + g * 0.6 && Math.abs(y - b) < 38 + g * 0.6) && Math.hypot(x - a, y - b - 164) > 32 + g * 0.7) && !(x < end + g * 0.8 && y > TR.y - TR.h - 34);
  const free = (g) => { const at = []; for (let y = top + g / 2; y < 1290 - g / 2; y += g) for (let x = 10 + g / 2 + (Math.round((y - top) / g - 0.5) % 2) * g * 0.5; x < W - 17; x += g) if (open(x, y, g)) at.push([x, y]); return at; };
  let g = 34; while (free(g).length < N) g -= 0.02; const at = free(g).slice(0, N); must("beetles", at.length, N);
  const bug = ([x, y]) => `<g transform="translate(${f1(x + r.of(-1, 1))} ${f1(y + r.of(-1, 1))}) rotate(${f1(r.of(-62, 62) + (r() < 0.5 ? 180 : 0))}) scale(${((g * 0.485 * r.of(0.88, 1.06)) / 10).toFixed(3)})"><path d="M-5-3l-4-3M-6 1h-5M-5 5l-4 4M5-3l4-3M6 1h5M5 5l4 4" stroke="${INK}" stroke-width="1.5" fill="none"/><ellipse cy="2" rx="6" ry="8" fill="${INK}"/><circle cy="-7.4" r="3.5" fill="${INK}"/><path d="M0-5V10" stroke="#fff" stroke-width="1.3"/></g>`;
  return at.map(bug).join("") + `<path d="M0 1252H${end}V1350M${end - 26} 1252V1350" fill="none" stroke="${INK}" stroke-width="6"/>` + truss(W) + clicker(...one, CLICK.R) + clicker(...two, CLICK.R) + eg(1016, 1326, "#3e4044");
}
/* 5. The dissertation in 200 words, counted, and its graph. */
const TEXT = ["With a phone in the room, people forgot four more words in every twenty.", "I wanted to know whether a phone gets in the way of memory when nobody is using it. Forty students took part. I sat twenty of them in a room with a phone face down on the front desk, and twenty in the same kind of room with no phone. I read out the same list of twenty everyday words to both, and straight after that asked everybody to write down what they could remember.", "The group without a phone remembered thirteen words on average. The group with one remembered nine. Both groups did best on the first and last few words of the list and worst in the middle. I have also drawn one dot for each person to show how far the scores spread.", "The test was small and I ran it once. Half of the students told me that they had hardly slept the night before, but only after we had all finished. Next time I would ask about sleep before choosing who sits where, and I would try a phone that belongs to them, since the one on the desk was mine."];
must("words on the page", TEXT.join(" ").split(/\s+/).length, 200);
const ARROW = 742;
function twohundred() {
  const x = 64, y = 612, w = 952, Y = (v) => 880 - v * 10.9, a = 196, b = 346;
  return { art: `<rect x="${x + 5}" y="${y + 8}" width="${w}" height="800" fill="${INK}" opacity=".12"/><rect x="${x}" y="${y}" width="${w}" height="800" fill="#fff" stroke="${INK}" stroke-width="3"/>
    ${[0, 10, 20].map((v) => `<path d="M126 ${f1(Y(v))}H436" stroke="rgb(14 15 18 / .15)" stroke-width="2"/>${tx(114, Y(v) + 8, v, "text-anchor:end;fill:#3e4044", 22)}`).join("")}${tx(88, 641, "Words remembered, of 20", "fill:#3e4044", 22)}${swarm(study.none, a, Y, 12, 4.1, `fill="#fff" stroke="${INK}" stroke-width="2"`)}${swarm(study.phone, b, Y, 12, 4.1, `fill="#fff" stroke="${INK}" stroke-width="2"`)}${thread(`M130 ${f1(Y(13))}H${a + 30}C${a + 66} ${f1(Y(13))} ${b - 66} ${f1(Y(9))} ${b - 30} ${f1(Y(9))}H432`, JADE, 7)}
    ${tx(a + 62, Y(13) - 12, "13", `${clear("#fff")}text-anchor:middle;font:600 38px Bricolage;fill:${JADE}`)}${tx(b + 66, Y(9) - 12, "9", `${clear("#fff")}text-anchor:middle;font:600 38px Bricolage;fill:${JADE}`)}${tx(a, 916, "No phone", "text-anchor:middle", 23)}${tx(b + 6, 916, "Phone", "text-anchor:middle", 23)}${clicker(0, CLICK.y, CLICK.R)}${tx(300, 1126, "200", `text-anchor:middle;font:600 104px Bricolage;letter-spacing:-.04em;fill:${INK}`)}${tx(300, 1170, "words, counted", "text-anchor:middle", 26)}${eg(424, 1314, "#3e4044")}`,
    over: `<path d="M${W + 20} ${ARROW}H1002M1026 ${ARROW - 24}L1000 ${ARROW}L1026 ${ARROW + 24}" fill="none" stroke="${JADE}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>`,
    html: div(466, 636, 516, `font:400 24.6px/28.6px ${SERIF};color:#26282c`, TEXT.map((p, i) => `<p style="margin-bottom:12px;${i ? "" : "font-weight:700"}">${p}</p>`).join("")) };
}
/* 6. The CV again, mended, with the address at its head. */
function mended() {
  const now = ["Asked 200 shoppers why they left. 84 said delivery cost.", "Ran the numbers for a group of five. The others built the model.", "Counted 1,204 beetles. Twice.", "Explained my dissertation in 200 words and a graph."];
  const li = (s, hot) => `<p style="position:relative;margin-bottom:22px"><span style="position:absolute;left:-34px">•</span>${hot ? `<span style="padding:1px 0;background:#a9f5dc;box-shadow:6px 0 0 #a9f5dc,-6px 0 0 #a9f5dc;-webkit-box-decoration-break:clone;color:${INK}">${s}</span>` : s}</p>`;
  return { art: `<rect x="83" y="150" width="938" height="862" fill="${INK}" opacity=".12"/><rect x="78" y="142" width="938" height="862" fill="#fff" stroke="${INK}" stroke-width="3"/>${eg(976, 222, "#3e4044")}`,
    html: div(136, 170, 840, `font:700 66px/1 ${SERIF};color:${INK}`, "Your Name") + div(136, 250, 840, `font:400 51px/1 ${SERIF};color:${JADE};white-space:nowrap`, "your-name.exhbt.co.uk") + div(136, 356, 822, `font:700 42px/1 ${SERIF};color:#34363b;border-bottom:2.5px solid #34363b;padding-bottom:12px`, "Skills") + div(170, 434, 790, `font:400 39px/47px ${SERIF};color:#34363b`, li(now[0], 1) + li("First aid certificate") + li(now[1], 1) + li(now[2], 1) + li("Full clean driving licence") + li(now[3], 1)),
    over: `<path d="M-20 ${ARROW}C28 ${ARROW} 34 ${ARROW - 30} 34 ${ARROW - 70}V356C34 318 50 310 90 310H640" fill="none" stroke="${JADE}" stroke-width="9" stroke-linecap="round"/>` };
}
// The numbers on the bridge, the second counter and the graph are cut by the edge too.
const C = (slide, alt, make) => ({ id: `cvlines-${slide}`, set: "swipe", of: "cvlines", slide, bleeds: true, name: "Four lines to cut from your CV", alt, tone: "paper", shapes: ["post"], css: CSS, html: (shape, link) => sheet({ tone: "paper", slide, ...make() }, link) });
const old = (says, w, around, h1, size, art, more = "") => ({ html: strip(says, w, around) + `<h1 style="left:62px;top:288px;font-size:${size}px">${h1}</h1>` + more, art, over: strike(100, 187, w) });
const cvlines = [
  C(1, "A CV with four slots cut out of it. The strips lie across the page and read Strong analytical skills, Team player, Attention to detail and Good communicator. Scissors come in from the right.", () => ({ h1: "Four lines<br>to cut from<br>your CV.", size: 130, art: cutcv(), over: shears(...SHEARS) })),
  C(2, "Two hundred shopping trolleys pushed together in rows, 84 of them green. A made-up example.", () => old("Strong analytical skills", 494, ["First aid certificate", "Full clean driving licence"], "Asked 200 shoppers<br>why they left. 84 said<br>delivery cost.", 104, trolleys() + shears(SHEARS[0] - W, SHEARS[1]))),
  C(3, "Four people standing behind a model bridge with a weight of 48 newtons hung from it, and a fifth at the same table with the forces worked out on paper. The numbers are on the bars in green.", () => old("Team player", 262, ["Attention to detail", "Good timekeeping"], "Ran the numbers<br>for a group of five.<br>The others built<br>the model.", 116, model())),
  C(4, "Rows of 1,204 beetles and two hand counters. The first reads 1204, the second runs over the edge.", () => old("Attention to detail", 384, ["First aid certificate", "Team player"], "Counted 1,204<br>beetles. Twice.", 130, beetles())),
  C(5, "One page with 200 words about a made-up memory test and a graph that falls from 13 words remembered to 9.", () => { const p = twohundred(), o = old("Good communicator", 428, ["Full clean driving licence", "First aid certificate"], "Explained my<br>dissertation in 200<br>words and a graph.", 104, p.art, p.html); return { ...o, over: o.over + p.over }; }),
  C(6, "The same CV with four new lines in place of the old ones, and the address of the work under the name.", () => ({ ...mended(), end: "Then link to the work." })),
];

/* ==================== How to read a job advert ==================== */
const pen = (s, how, over = 0) => {
  const line = { cross: `<svg style="left:0;top:0;width:100%;height:100%" viewBox="0 0 100 70" preserveAspectRatio="none"><path d="M0 44C24 34 60 40 100 27M3 53C40 44 70 46 98 38" fill="none" stroke="${INK}" stroke-width="8" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>`, under: `<svg style="left:0;top:0;width:${over ? `calc(100% + ${over}px)` : "100%"};height:100%" viewBox="0 0 100 70" preserveAspectRatio="none"><path d="M0 65C30 61 65 67 100 63" fill="none" stroke="${JADE}" stroke-width="9" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>` }[how];
  return `<span class="pen">${s}${line ?? ""}</span>`;
};
const ADV = 446;
/** The advert, in the same place on 1, 2 and 3, so that swiping only changes the marks on it. */
function advert(at, { fade = INK, pad = null, pay = null, padInk = null, payInk = null, sheetOn = true } = {}) {
  const P = (s) => `<span style="${padInk ? `color:${padInk}` : ""}">${pad ? pen(s, "cross") : s}</span>`, Q = (s, over) => `<span style="${payInk ? `color:${payInk};` : ""}">${pay ? pen(s, "under", over) : s}</span>`, y = (i) => 592 + i * 74;
  const lines = [`We’re a ${P("passionate,")} ${P("dynamic")}`, `team in the ${P("fast-paced")} world`, `of bathroom tiles. You’ll use`, `${Q("SQL")}, write the ${Q("weekly stock")}`, `${Q("report")}, ${Q("talk to the warehouse")}`, `and ${Q("explain it to people who", pay === 2 ? 300 : 0)}`, `${Q("don’t like numbers")}.`];
  return `<div class="job" style="top:0;height:${H}px;color:${fade}">${sheetOn ? `<div style="position:absolute;left:64px;right:64px;top:${ADV}px;height:960px;background:#fff;box-shadow:0 0 0 1px rgb(14 15 18 / .1),0 22px 44px -22px rgb(14 15 18 / .5)"></div>` : ""}<p style="top:486px;font:600 78px/90px Bricolage;letter-spacing:-.04em">Inventory analyst</p>${lines.map((l, i) => `<p style="top:${y(i)}px">${l}</p>`).join("")}<p style="top:1230px">Are you our next ${P("rockstar")}?</p></div>`;
}
/* 1. Glasses. */
const G = { y: 872, R: 226, a: 300, b: 848 };
function glasses(dx) {
  const { y, R } = G, a = G.a - dx, b = G.b - dx, rim = (x) => `<circle cx="${x}" cy="${y}" r="${R}" fill="none" stroke="${INK}" stroke-width="34"/><circle cx="${x}" cy="${y}" r="${R + 5}" fill="none" stroke="#fff" stroke-width="2.6" stroke-dasharray="190 2000" transform="rotate(200 ${x} ${y})"/>`;
  const hinge = (x, m) => `<path d="M${x + m * (R + 10)} ${y - 92}l${m * 40}-12v58l${m * -30} 8z" fill="${INK}" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/><circle cx="${x + m * (R + 32)}" cy="${y - 76}" r="4.4" fill="#fff"/>`;
  return `<path d="M${a + R * 0.93} ${y - 76}Q${(a + b) / 2} ${y - 168} ${b - R * 0.93} ${y - 76}" fill="none" stroke="${INK}" stroke-width="32"/>${hinge(a, -1)}${hinge(b, 1)}${rim(a)}${rim(b)}`;
}
/* 2 and 3. A pencil with an ink end and a green end, lying across the edge. */
const PEN = { x1: 906, y1: 1266, x2: W + 392, y2: 1142 };
function pencil(dx) {
  const { x1, y1, x2, y2 } = PEN, l = Math.hypot(x2 - x1, y2 - y1), an = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI, m = l / 2, h = 25;
  const end = (c, s) => `<g transform="translate(${s > 0 ? 0 : l} 0) scale(${s} 1)"><path d="M0 0L78 ${-h}Q70 ${-h / 2} 80 ${-h / 3}Q72 0 80 ${h / 3}Q70 ${h / 2} 78 ${h}z" fill="#fff" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><path d="M0 0L30 ${-h * 0.385}Q27 0 30 ${h * 0.385}z" fill="${c}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/></g>`;
  return `<g transform="translate(${x1 - dx} ${y1}) rotate(${an.toFixed(2)})"><path d="M78 ${-h}H${m}V${h}H78Q70 ${h / 2} 80 ${h / 3}Q72 0 80 ${-h / 3}Q70 ${-h / 2} 78 ${-h}z" fill="${INK}" stroke="${INK}" stroke-width="4"/><path d="M${m} ${-h}H${l - 78}Q${l - 70} ${-h / 2} ${l - 80} ${-h / 3}Q${l - 72} 0 ${l - 80} ${h / 3}Q${l - 70} ${h / 2} ${l - 78} ${h}H${m}z" fill="${JADE}" stroke="${INK}" stroke-width="4"/><path d="M82 ${-h / 3}H${l - 82}M82 ${h / 3}H${l - 82}" stroke="#fff" stroke-width="2.4" opacity=".55"/>${end(INK, 1)}${end(JADE, -1)}</g>`;
}
/* 4 to 6. Tins of tuna, counted on Sundays. */
const TIN = { w: 114, h: 49, shelf: 1030, weeks: [12, 10, 7, 5, 2, 11, 8], days: ["4 Oct", "11 Oct", "18 Oct", "25 Oct", "1 Nov", "8 Nov", "15 Nov"], pitch: 180 };
const tin = (x, y, hot) => { const { w, h } = TIN, a = x - w / 2, b = x + w / 2, c = hot ? INK : "#fff", l = hot ? MINT : INK; return `<path d="M${a} ${y - h + 7}V${y - 7}Q${x} ${y + 7} ${b} ${y - 7}V${y - h + 7}z" fill="${c}" stroke="${INK}" stroke-width="3.2" stroke-linejoin="round"/><path d="M${a + 1} ${y - 17}Q${x} ${y - 4} ${b - 1} ${y - 17}M${a + 1} ${y - h + 15}Q${x} ${y - h + 28} ${b - 1} ${y - h + 15}" fill="none" stroke="${l}" stroke-width="2"/><path d="M${x - 17} ${y - 12}q12-11 26-1l9-6v14l-9-6q-14 9-26-1z" fill="${l}"/><ellipse cx="${x}" cy="${y - h + 7}" rx="${w / 2}" ry="8.5" fill="${c}" stroke="${INK}" stroke-width="3.2"/><ellipse cx="${x}" cy="${y - h + 7}" rx="${w / 2 - 11}" ry="4.8" fill="none" stroke="${l}" stroke-width="1.8"/>`; };
const stack = (k, x) => { const n = TIN.weeks[k]; return range(n, (i) => tin(x, TIN.shelf - 6 - i * (TIN.h - 5), n < 3)).join(""); };
function shelf() {
  const top = (n) => TIN.shelf - 6 - n * (TIN.h - 5); let s = "", all = 0;
  TIN.weeks.forEach((n, k) => { const x = k * TIN.pitch; all += n; s += stack(k, x); if (k && k < 6) s += tx(x, (n < 3 ? top(3) - 6 : top(n)) - 22, n, `text-anchor:middle;font:600 62px Bricolage;letter-spacing:-.03em;fill:${INK}`) + tx(x, TIN.shelf + 46, TIN.days[k], "text-anchor:middle", 27); });
  must("tins", all, 55);
  const y = top(3) - 4;
  return `<path d="M0 ${TIN.shelf}H${W}" stroke="${INK}" stroke-width="11"/><path d="M0 ${y}H${W}" stroke="${INK}" stroke-width="4" stroke-dasharray="11 9"/>${s}`;
}
const tick = (x, y) => `<path d="M${x} ${y}C${x + 14} ${y + 14} ${x + 22} ${y + 28} ${x + 30} ${y + 44}C${x + 50} ${y + 2} ${x + 74} ${y - 34} ${x + 108} ${y - 66}" fill="none" stroke="${JADE}" stroke-width="15" stroke-linecap="round" stroke-linejoin="round"/>`;
function ticked() {
  const rows = [["Use SQL", "Second-year databases module:", "four years of library loans", 494], ["Talk to the warehouse", "Group project: asked six cafés", "for their waste figures", 716], ["Explain it to people who<br>don’t like numbers", "My statistics poster, for first-years", "", 938], ["Write the weekly<br>stock report", "Nothing yet", "", 1172]], X = 262;
  const text = rows.map(([a, b, c, y]) => div(X, y - 48, 0, `white-space:nowrap;font:600 ${a.includes("<br>") ? 50 : 56}px/1.02 Bricolage;letter-spacing:-.035em;color:${INK}`, a + `<span style="display:block;margin-top:13px;font:500 29px/1.28 Inter;letter-spacing:-.01em;color:#3e4044">${b}${c ? "<br>" + c : ""}</span>`)).join("");
  // Under the ticks, the coursework itself, small: a table, six bins, a poster.
  const T = `<g transform="translate(800 446)"><path d="M0 0H168V132H0z" fill="#fff" stroke="${INK}" stroke-width="3.4"/><path d="M0 0H168V26H0z" fill="${JADE}" stroke="${INK}" stroke-width="3.4"/><path d="M0 52.500H168M0 79H168M0 105.500H168M50 0V132M112 0V132" stroke="${INK}" stroke-width="2"/>${range(4, (r) => range(3, (c) => `<path d="M${[10, 60, 122][c]} ${39.5 + r * 26.5}h${[22, 24 + ((r * 13) % 20), 18 + ((r * 7) % 16)][c]}" stroke="${INK}" stroke-width="4" stroke-linecap="round" opacity=".6"/>`).join("")).join("")}</g>`;
  const full = [0.8, 0.35, 0.6, 0.95, 0.2, 0.5], bins = `<g transform="translate(806 672)">${range(6, (i) => { const x = (i % 3) * 58, y = Math.floor(i / 3) * 72, k = full[i], b = y + 60, t = b - 42 * k; return `<path d="M${f1(x + 5 + (1 - k) * 0 + 3 * (1 - k))} ${f1(t)}H${f1(x + 39 - 3 * (1 - k))}L${x + 36} ${b}H${x + 8}z" fill="${JADE}"/><path d="M${x + 4} ${y + 16}L${x + 8} ${b}H${x + 36}L${x + 40} ${y + 16}M${x} ${y + 15}H${x + 44}M${x + 16} ${y + 14}v-7h12v7" fill="none" stroke="${INK}" stroke-width="3.4" stroke-linejoin="round" stroke-linecap="round"/>`; }).join("")}</g>`;
  const pd = dice(9), pt = range(11, (i) => [872 + i * 8.4, 1004 - i * 4.6 + pd.of(-9, 9)]);
  const poster = `<path d="M846 888H978V1040H846z" fill="#fff" stroke="${INK}" stroke-width="3.4"/><path d="M860 906H942" stroke="${INK}" stroke-width="7" stroke-linecap="round"/><path d="M860 922H964" stroke="${INK}" stroke-width="3" opacity=".6"/><path d="M866 938V1012H964" fill="none" stroke="${INK}" stroke-width="2.6"/><path d="M868 1008L962 956" stroke="${JADE}" stroke-width="5"/>${pt.map((q) => `<circle cx="${f1(q[0])}" cy="${f1(q[1])}" r="3.4" fill="${INK}"/>`).join("")}<path d="M860 1027H904M914 1027H964" stroke="${INK}" stroke-width="3" opacity=".6"/><circle cx="846" cy="888" r="6" fill="${JADE}"/><circle cx="978" cy="888" r="6" fill="${JADE}"/>`;
  const rule = [606, 828, 1062].map((y) => `<path d="M122 ${y}H958" stroke="rgb(14 15 18 / .14)" stroke-width="2.4"/>`).join("");
  return { html: `<div style="position:absolute;left:64px;right:64px;top:400px;height:1000px;background:#fff;box-shadow:0 0 0 1px rgb(14 15 18 / .1),0 22px 44px -22px rgb(14 15 18 / .5)"></div>` + text,
    over: rule + T + bins + poster + eg(958, 1314, "#3e4044") + tick(118, 494) + tick(118, 716) + `<path d="M-20 1029C38 1029 62 950 104 952C126 954 138 978 147 1004C168 958 194 922 226 892" fill="none" stroke="${JADE}" stroke-width="15" stroke-linecap="round" stroke-linejoin="round"/>` + `<circle cx="172" cy="1178" r="46" fill="none" stroke="${INK}" stroke-width="7" stroke-dasharray="15 14"/>` + stack(0, W) + `<path d="M${W - 58} ${TIN.shelf}H${W}" stroke="${INK}" stroke-width="11"/>` };
}
/* 6. The advert goes in, the list comes out. */
function list() {
  const have = ["Use SQL", "Talk to the warehouse", "Explain it to people who don’t like numbers"], y = (i) => 548 + i * 84;
  const tk = (x, y) => `<path d="M${x} ${y}l13 15l27-34" fill="none" stroke="${JADE}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>`;
  return { art: "", html: `<div style="position:absolute;left:94px;right:64px;top:146px;height:246px;border-radius:24px;background:#fff;border:4px solid ${INK};padding:20px 36px;font:500 33px/45px Inter;letter-spacing:-.015em;color:${INK}"><b style="font:600 42px/48px Bricolage;letter-spacing:-.03em;display:block;margin-bottom:8px">Inventory analyst</b>We’re a passionate, dynamic team in the fast-paced world of bathroom tiles. You’ll use SQL, write the weekly stock report, talk to the<span style="display:inline-block;width:4px;height:36px;background:${JADE};vertical-align:-6px;margin-left:5px"></span></div>
  <div style="position:absolute;left:94px;right:64px;top:440px;height:566px;border-radius:24px;background:#fff;border:4px solid ${INK}"></div>${have.map((s, i) => div(202, y(i) - 24, 0, `font:600 37px/48px Inter;letter-spacing:-.025em;white-space:nowrap;color:${INK}`, s)).join("")}${div(134, 464, 844, "text-align:right;font:500 26px/40px Inter;color:#3e4044", EG)}${div(134, 464, 0, `font:600 30px/40px Inter;color:#3e4044`, "You have")}<div style="position:absolute;left:94px;right:64px;top:784px;height:222px;border-radius:0 0 24px 24px;background:${INK}"></div>${div(134, 804, 0, `font:600 30px/40px Inter;color:#fff`, "Missing")}${div(202, 850, 0, `font:600 37px/48px Inter;letter-spacing:-.025em;color:#fff`, "Write the weekly stock report")}${div(202, 906, 780, `font:500 30px/40px Inter;color:#fff`, "A project for it: count one shelf every Sunday<br>for seven weeks")}`,
    over: `${have.map((_, i) => tk(138, y(i))).join("")}` };
}
const A = (slide, alt, make) => ({ id: `advert-${slide}`, set: "swipe", of: "advert", slide, name: "How to read a job advert", alt, tone: "mint", shapes: ["post"], css: CSS, html: (shape, link) => sheet({ tone: "mint", slide, ...make() }, link) });
const lens = (o) => `<div style="position:absolute;inset:0;clip-path:path('${[G.a, G.b].map((x) => `M${x - G.R} ${G.y}a${G.R} ${G.R} 0 1 0 ${2 * G.R} 0a${G.R} ${G.R} 0 1 0 ${-2 * G.R} 0z`).join("")}')">${advert(1, o)}</div>`;
const adverts = [
  A(1, "A pair of glasses lying on a job advert. Through the lenses the words that matter are sharp and underlined; the rest is pale.", () => ({ h1: "How to read<br>a job advert.", size: 144, html: advert(1, { fade: "rgb(14 15 18 / .27)" }) + lens({ pay: 1 }), over: glasses(0) })),
  A(2, "The same advert with passionate, dynamic, fast-paced and rockstar crossed out in pencil.", () => ({ h1: "Cross out<br>the padding.", size: 148, html: advert(2, { pad: 1, padInk: "rgb(14 15 18 / .45)" }), over: glasses(W) + pencil(0) })),
  A(3, "The same advert with SQL, weekly stock report, talk to the warehouse and explain it to people who don’t like numbers underlined in green.", () => ({ h1: "Underline what they’ll<br>pay you to do.", size: 108, html: advert(3, { fade: "rgb(14 15 18 / .34)", pay: 2, payInk: INK }), over: pencil(W) })),
  A(4, "The four things from the advert as a list. Three are ticked, each with a piece of coursework; the weekly stock report is not.", () => ({ h1: "Tick what you’ve done.<br>Coursework counts.", size: 108, ...ticked() })),
  A(5, "Stacks of tuna tins on a shelf, counted on Sundays in October and November: 10, 7, 5, 2, then 11 again. A dashed line marks three.", () => ({ h1: "Pick one gap. Do a<br>small project on it.", size: 116, art: shelf() + eg(1016, 412, INK), html: div(64, 1120, 960, `font:600 53px/1.08 Bricolage;letter-spacing:-.035em;color:${INK}`, "Count the tuna every Sunday, buy more when it’s under three, and write it up as a weekly stock report.") })),
  A(6, "A job advert pasted into a box, and a list under it: three skills you have and one that is missing, with a project for it.", () => ({ ...list(), over: list().over + stack(6, 0), end: "Or paste the advert and get the list.", endSize: 62, cost: `The skills roadmap is free. A page online is ${SAYS.premium}, until you cancel.`, costSize: 26 })),
];

module.exports = [...dissertation, ...cvlines, ...adverts];
