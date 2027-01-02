const { dice, curve, poly, f1, course, LINK, EG, SAYS, tied } = require("../frame.cjs");
// What bothers people who look for work, and what is left to do in the year: ten drawings, no CV strip.
const MINT = "#4fe9b4", JADE = "#00755d", WASH = "#e3fcf0", PALE = "#a9f5dc", INK = "#0e0f12", WHITE = "#ffffff";

/* Small tools. */
const ADV = { // advance widths of Inter and Bricolage per 100 px, from a space to a tilde, so a line can be drawn under a word and nowhere else
  i5: [27,30,49,64,65,99,65,31,37,37,52,67,30,46,30,37,65,42,62,63,66,60,63,57,63,63,30,32,67,67,67,53,98,71,66,73,72,60,59,75,74,27,58,69,57,91,76,77,64,77,65,65,65,74,71,100,70,70,64,37,37,37,48,46,34,57,62,58,62,59,38,62,60,25,25,56,25,89,60,60,62,62,39,54,34,60,57,83,56,58,56,44,35,44,67],
  i6: [25,32,52,64,65,100,66,33,37,37,54,67,32,47,32,38,66,42,62,64,67,61,64,58,64,64,32,33,67,67,67,54,100,73,66,74,72,61,59,75,75,28,58,70,57,92,76,77,65,77,65,65,66,74,73,102,72,71,65,37,38,37,48,47,35,57,62,58,62,59,39,63,61,26,26,57,26,90,61,61,62,62,40,55,35,61,59,84,57,59,57,45,36,45,67],
};
const wide = (s, size, k = "i5") => [...s].reduce((a, c) => a + (ADV[k][c.charCodeAt(0) - 32] ?? 30), 0) * size / 100;
const T = (x, y, s, o = {}) => `<text x="${f1(x)}" y="${f1(y)}" text-anchor="${o.at ?? "start"}"${o.op ? ` opacity="${o.op}"` : ""}${o.turn ? ` transform="rotate(${o.turn} ${f1(x)} ${f1(y)})"` : ""} style="font:${o.w ?? 500} ${o.size ?? 24}px ${o.font ?? "Inter"};${o.ls ? `letter-spacing:${o.ls}em;` : ""}${o.fill ? `fill:${o.fill};` : ""}white-space:pre">${s}</text>`;
const P = (d, stroke, sw = 2, o = {}) => `<path d="${d}" fill="${o.fill ?? "none"}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="${o.join ?? "round"}" stroke-linecap="${o.cap ?? "round"}"${o.dash ? ` stroke-dasharray="${o.dash}"` : ""}${o.op ? ` opacity="${o.op}"` : ""}/>`;
const F = (d, fill, op) => `<path d="${d}" fill="${fill}"${op ? ` opacity="${op}"` : ""}/>`;
const R = (x, y, w, h, fill, o = {}) => `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}" rx="${o.r ?? 0}" fill="${fill}"${o.stroke ? ` stroke="${o.stroke}" stroke-width="${o.sw ?? 2}"` : ""}${o.op ? ` opacity="${o.op}"` : ""}/>`;
const C = (x, y, r, fill, stroke, sw = 2, op) => `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(r)}" fill="${fill}"${stroke ? ` stroke="${stroke}" stroke-width="${sw}"` : ""}${op ? ` opacity="${op}"` : ""}/>`;
const G = (x, y, a, inner, s = 1, op) => `<g transform="translate(${f1(x)} ${f1(y)}) rotate(${f1(a)}) scale(${s})"${op ? ` opacity="${op}"` : ""}>${inner}</g>`;
const eg = (x, y, t, at = "end") => T(x, y, EG, { at, size: 26, fill: t.sub });
/** Fine slanted lines inside a box, for a shadow: the kit has no gradients. */
let ids = 0;
const hatch = (d, box, stroke, gap = 7, sw = 1.6, op = 0.5) => { const id = "ha" + ids++, [x, y, w, h] = box; let l = ""; for (let i = -h; i < w; i += gap) l += `M${f1(x + i)} ${f1(y + h)}l${f1(h)} ${f1(-h)}`; return `<clipPath id="${id}"><path d="${d}"/></clipPath><g clip-path="url(#${id})">${P(l, stroke, sw, { op })}</g>`; };
const box = (x, y, w, h) => `M${f1(x)} ${f1(y)}h${f1(w)}v${f1(h)}h${f1(-w)}z`;

/* One address, lit: it ends the sentence of the headline, so the headline is two parts, the words and the sign. The others are what is left: the same sign with its bulbs out. */
const name = {
  id: "name", set: "pain", name: "Only one of you", tone: "ink", did: "Only one Ella Marsh gets ella-marsh.exhbt.co.uk.", end: "Reserve yours.", cost: `Free to reserve. A page online is ${SAYS.premium}, until\u00a0you\u00a0cancel.`, size: { post: 118, story: 118 },
  alt: "A sign ringed with lit bulbs reads ella-marsh.exhbt.co.uk. Under it, unlit, stand the names that are left for the next Ella Marsh: ella-marsh-2, ellamarsh98, the-real-ella-marsh, ella-marsh-uk and notthatellamarsh.",
  html: (shape, link = LINK) => course({ ...name, did: "Only one Ella\u00a0Marsh gets" }, shape, link, 2),
  draw({ w, from, to, t }) {
    const r = dice(12), cx = w / 2, W = 944, H = 132, cy = from + 134 + (to - from > 700 ? 26 : 0), dark = t.bg === INK, lamp = dark ? MINT : JADE; let s = "";
    const ring = (W, H, n) => { const R = H / 2, L = W - H, per = 2 * L + 2 * Math.PI * R; return Array.from({ length: n }, (_, i) => { let d = (per * i) / n; if (d < L) return [-L / 2 + d, -R, -90]; d -= L; if (d < Math.PI * R) { const a = -90 + (d / R) * 180 / Math.PI; return [L / 2 + R * Math.cos(a * Math.PI / 180), R * Math.sin(a * Math.PI / 180), a]; } d -= Math.PI * R; if (d < L) return [L / 2 - d, R, 90]; d -= L; const a = 90 + (d / R) * 180 / Math.PI; return [-L / 2 + R * Math.cos(a * Math.PI / 180), R * Math.sin(a * Math.PI / 180), a]; }); };
    // Light: a fine ray from every bulb and one between, long and short in turn.
    ring(W, H, 172).forEach(([x, y, a], i) => { const k = Math.cos(a * Math.PI / 180), q = Math.sin(a * Math.PI / 180), l = i % 4 === 0 ? 32 : i % 2 ? 15 : 23, d = 22; s += P(`M${f1(cx + x + k * d)} ${f1(cy + y + q * d)}l${f1(k * l)} ${f1(q * l)}`, lamp, i % 4 === 0 ? 2.6 : 2, { op: i % 4 === 0 ? 0.85 : 0.5 }); });
    s += R(cx - W / 2 - 12, cy - H / 2 - 12, W + 24, H + 24, t.bg, { r: H / 2 + 12, stroke: lamp, sw: 2.5 });
    ring(W, H, 86).forEach(([x, y]) => { s += dark ? C(cx + x, cy + y, 7.4, MINT) + C(cx + x - 1.6, cy + y - 2, 2.3, WHITE) : C(cx + x, cy + y, 6.4, MINT, INK, 2); });
    s += R(cx - W / 2 + 16, cy - H / 2 + 16, W - 32, H - 32, WHITE, { r: H / 2 - 16, ...(dark ? {} : { stroke: INK, sw: 2.5 }) });
    s += T(cx, cy + 26, `<tspan style="fill:${INK}">ella-marsh</tspan><tspan style="fill:${JADE}">.exhbt.co.uk</tspan>`, { at: "middle", size: 78, w: 600, ls: -0.03 });
    // The leftovers: the same sign with its bulbs out and some of them gone. The last is the joke, so it is the largest.
    const y0 = cy + H / 2 + 98; s += T(64, y0, "Left for the next Ella Marsh", { size: 31, w: 600, fill: t.fg }) + eg(w - 64, y0, t);
    const left = [["ella-marsh-2", 48, 258, 0, -1.4], ["ellamarsh98", 48, 786, 0, 1.6], ["the-real-ella-marsh", 46, 330, 1, 1.2], ["ella-marsh-uk", 46, 822, 1, -1.8], ["notthatellamarsh", 60, 520, 2, -1.6]], room = to - y0 - 24; let bars = "";
    left.forEach(([n, z, x, row, turn], i) => {
      const last = i === 4, c = last ? t.fg : t.sub, bw = wide(n, z) + z * 1.5, bh = z * 1.4, y = y0 + 26 + room * [0.135, 0.465, 0.83][row]; let g = "";
      ring(bw, bh, Math.round((bw + bh) * 2 / 27)).forEach(([p, q]) => { const gone = r() < 0.09 + i * 0.03; g += gone ? P(`M${f1(p - 3)} ${f1(q)}h6`, t.bg, 5) : C(p, q, 5.4, t.bg, c, 2.2);  });
      bars += G(x, y, turn, R(-bw / 2, -bh / 2, bw, bh, t.bg, { r: bh / 2, stroke: c, sw: 2.4 }) + g + T(0, z * 0.34, n, { at: "middle", size: z, w: last ? 600 : 500, fill: c }));
    });
    if (left.length !== 5) throw new Error("name: five names");
    return s + bars;
  },
};

/* An advert, its nine things ticked off with a pen: six ticks, three rings. */
const missing = {
  id: "missing", set: "pain", name: "What am I missing?", tone: "paper", did: "You’ve got six of the nine things that job wants.", end: "Paste the advert and see.", what: "The skills roadmap shows what’s missing.", cost: `It’s free. A page online is ${SAYS.premium}, until\u00a0you\u00a0cancel.`, size: { post: 112, story: 112 },
  alt: "A job advert for a junior data analyst lists nine things. Six have a big tick. Three have an empty ring, and a line leads from each to its name, written large: dashboards, SQL and forecasting.",
  draw({ w, from, to, t }) {
    const top = from + 36, H = to - top, X = 64, W = 560, head = 88, gap = (H - head - 14) / 9, z = Math.min(37, gap * 0.76), r = dice(33), lx = 704; let s = "", th = "", big = "", have = 0, lack = 0;
    const list = [["Cleaning data", 1], ["Dashboards", 0], ["Charts", 1], ["Spreadsheets", 1], ["SQL", 0], ["Statistics", 1], ["Forecasting", 0], ["Writing reports", 1], ["Presenting", 1]];
    s += hatch(box(X + 14, top + 14, W, H - 14), [X + 14, top + 14, W, H], INK, 8, 1.8, 0.4) + P(`M${X} ${f1(top)}H${X + W - 44}l44 44V${f1(top + H)}H${X}zM${X + W - 44} ${f1(top)}v44h44`, INK, 3, { fill: WHITE });
    s += T(X + 30, top + 60, "Junior data analyst", { size: 46, w: 600, font: "Bricolage", ls: -0.03 });
    list.forEach(([m, ok], i) => {
      const y = top + head + gap * (i + 0.5), x0 = X + 98, x1 = x0 + wide(m, z, "i6"); let bars = "", x = x1 + 22;
      while (x < X + W - 62) { const l = Math.min(r.of(24, 74), X + W - 34 - x); bars += `M${f1(x)} ${f1(y)}h${f1(l)}`; x += l + 13; }
      if (ok) { have++; s += P(bars, INK, 7, { cap: "butt", op: 0.2 }) + P(`M${X + 28} ${f1(y - 1 + r.of(-2, 2))}q9 5 14 ${f1(gap * 0.33)}q11 -30 31 ${f1(-gap * 0.72)}`, INK, 7); }
      else {
        const yb = top + H * [0.24, 0.5, 0.76][lack]; lack++; big += C(lx, yb, 23, WHITE, JADE, 8) + T(lx + 44, yb + 17, m, { size: 49, w: 600, font: "Bricolage", fill: JADE, ls: -0.03 });
        s += R(x0 - 9, y - gap * 0.46, x1 - x0 + 18, gap * 0.92, PALE, { r: 5 }) + C(X + 50, y, Math.min(17, gap * 0.36), WHITE, JADE, 6);
        const d = `M${f1(x1 + 18)} ${f1(y)}H${X + W - 24}C${X + W + 40} ${f1(y)} ${lx - 80} ${f1(yb)} ${lx - 27} ${f1(yb)}`; th += P(d, WHITE, 14, { cap: "butt" }) + P(d, JADE, 5) + C(x1 + 18, y, 6.5, JADE);
      }
      s += T(x0, y + z * 0.36, m, { size: f1(z), w: 600, fill: INK });
    });
    if (have !== 6 || lack !== 3) throw new Error("missing: six of nine");
    return s + th + big + eg(w - 64, top + 26, t);
  },
};

/* A dissertation on its side, and one page a nan would read, against her teapot. */
const nan = {
  id: "nan", set: "pain", name: "Explain it to your nan", tone: "paper", did: "Could your nan explain your dissertation?", end: `Get it down to ${SAYS.words} words.`, size: { post: 118, story: 120 },
  alt: `A thick bound dissertation lying on a table with sticky notes in it. Next to it one sheet with a title, ${SAYS.words} words and a graph leans on a teapot in a knitted cosy.`,
  draw({ w, from, to, t }) {
    const r = dice(41), floor = to - 30, tall = floor - from > 580; let s = "";
    s += P(`M0 ${floor}H${w}`, INK, 4);
    // The dissertation, seen from the open side: a cover, every page a line, a cover.
    const dh = tall ? 480 : 392, x2 = 384, y0 = floor - dh; let pages = "";
    for (let y = y0 + 19; y < floor - 17; y += 3.05) { const e = x2 - 20 + 5 * Math.sin((y - y0) / dh * Math.PI) + r.of(-2.5, 1.5); pages += `M-10 ${f1(y)}C120 ${f1(y + r.of(-1, 1))} 280 ${f1(y + r.of(-1, 1))} ${f1(e)} ${f1(y)}`; }
    const notes = [[0.1, 62, MINT, "l22 0"], [0.19, 44, WHITE], [0.27, 74, PALE], [0.38, 50, MINT], [0.47, 38, WHITE], [0.55, 66, MINT], [0.66, 46, PALE], [0.74, 72, WHITE], [0.86, 52, MINT]];
    notes.forEach(([k, l, c], i) => { const y = y0 + dh * k, b = r.of(-9, 11), v = 17 + (i % 3) * 3, m = x2 + l * 0.42; s += P(`M${x2 - 30} ${f1(y)}C${f1(m)} ${f1(y)} ${f1(m)} ${f1(y + b)} ${f1(x2 + l * 0.86)} ${f1(y + b)}v${v}C${f1(m)} ${f1(y + b + v)} ${f1(m)} ${f1(y + v)} ${x2 - 30} ${f1(y + v)}z`, INK, 2.4, { fill: c }) + P(`M${f1(x2 + l * 0.38)} ${f1(y + b * 0.7 + v * 0.5)}q5 -4 9 0t9 0`, INK, 1.8, { op: l > 45 ? 0.6 : 0.01 }); });
    s += F(`M-10 ${y0 + 14}H${x2 - 18}Q${x2 - 10} ${y0 + dh / 2} ${x2 - 18} ${floor - 14}H-10z`, WHITE) + P(pages, INK, 1.15, { op: 0.62 }) + P(`M${x2 - 16} ${y0 + 14}Q${x2 - 8} ${y0 + dh / 2} ${x2 - 16} ${floor - 14}`, INK, 2);
    s += P(`M-20 ${y0 + 2}H${x2 - 2}q7 0 7 7t-7 7H-20zM-20 ${floor - 17}H${x2 - 2}q7 0 7 7t-7 7H-20z`, INK, 3, { fill: JADE });
    s += R(38, y0 + dh * 0.4, 284, 128, WHITE, { stroke: INK, sw: 3, r: 4 }) + ["Headway variance", "on high-frequency", "urban bus corridors"].map((q, i) => T(56, y0 + dh * 0.4 + 41 + i * 33, q, { size: 26, w: 500, font: "'Liberation Serif',serif", fill: INK })).join("");
    // Somebody's reading glasses, folded, on top.
    s += G(196, y0 - 34, -2, P("M-98-20C-98-34-24-34-24-20C-24 12-40 30-62 30S-98 12-98-20zM98-20C98-34 24-34 24-20C24 12 40 30 62 30S98 12 98-20z", INK, 5.4, { fill: WHITE }) + P("M-24-16C-14-28 14-28 24-16M-98-22l-13-5M98-22l13-5", INK, 5.4) + P("M-86 26C-30 36 40 38 112 31M86 26C40 33-20 38-108 33", INK, 3) + P("M-80-12l16 24M-68-14l12 18M44-12l16 24M56-14l12 18", INK, 1.8, { op: 0.4 }));
    // The teapot in its cosy: stitches in rows, two bands of pattern.
    const tx = 888, tw = 124, th = tall ? 330 : 286, ty = floor - 12, id = "cosy" + ids++, dome = `M${tx - tw} ${ty}C${tx - tw - 12} ${ty - th * 0.62} ${tx - tw * 0.72} ${ty - th} ${tx} ${ty - th}S${tx + tw + 12} ${ty - th * 0.62} ${tx + tw} ${ty}z`;
    s += P(`M${tx + tw - 26} ${ty - 84}C${tx + tw + 22} ${ty - 90} ${tx + tw - 2} ${ty - 186} ${tx + tw + 26} ${ty - 216}l27 15C${tx + tw + 40} ${ty - 150} ${tx + tw + 48} ${ty - 40} ${tx + tw - 26} ${ty - 30}z`, INK, 4, { fill: WHITE }) + P(`M${tx + tw + 24} ${ty - 212}l29 16`, INK, 7);
    let knit = ""; const sw = 15.4, sh = 13.2; let row = 0;
    for (let y = ty + 4; y > ty - th - 8; y -= sh, row++) for (let i = -13; i <= 13; i++) {
      const q = row % 12, c = q === 3 || q === 7 ? ((i + 40) % 2 ? INK : JADE) : q === 5 ? ((i + 40) % 4 === 0 ? INK : MINT) : q === 4 || q === 6 ? ((i + 40) % 4 === 1 || (i + 40) % 4 === 3 ? MINT : JADE) : q > 7 && q < 12 ? MINT : JADE, x = tx + i * sw;
      knit += `<path d="M${f1(x)} ${f1(y)}q-9-3-7.6-12.6q8.4 2.4 7.6 12.6q9-3 7.6-12.6q-8.4 2.4-7.6 12.6z" fill="${c}"/>`;
    }
    s += `<clipPath id="${id}"><path d="${dome}"/></clipPath><path d="${dome}" fill="${WASH}"/><g clip-path="url(#${id})">${knit}</g>${P(dome, INK, 4)}${P(`M${tx - tw + 10} ${ty + 2}H${tx + tw - 10}v10H${tx - tw + 10}z`, INK, 3, { fill: WHITE })}`;
    let pom = ""; for (let i = 0; i < 90; i++) { const a = r.of(0, 6.283), l = r.of(20, 33); pom += `M${f1(tx + Math.cos(a) * 5)} ${f1(ty - th - 20 + Math.sin(a) * 5)}L${f1(tx + Math.cos(a) * l)} ${f1(ty - th - 20 + Math.sin(a) * l)}`; }
    s += C(tx, ty - th - 20, 23, MINT) + P(pom, JADE, 2.4) ;
    for (const [dx, k] of [[-22, 1], [10, 1]]) { const sx = tx + tw + 30 + dx * 0.9, sy = ty - 236; s += P(curve(Array.from({ length: 25 }, (_, i) => [sx + k * (4 + i * 0.36) * Math.sin(i * 0.4), sy - i * (tall ? 6.4 : 4.7) - dx * 0.8]), 1), INK, 2.6, { op: 0.42 }); }
    // The one page.
    const sW = tall ? 322 : 306, sH = tall ? 540 : 462, g = []; const pad = 28; let words = 0, yy = 98, xx = pad, marks = "";
    g.push(P(`M0 0H${sW}V${sH}H0z`, INK, 4, { fill: WHITE }), T(pad, 58, "Why the 42 is late", { size: 31, w: 600, font: "Bricolage", ls: -0.03, fill: INK }));
    const lh = tall ? 13 : 12; while (words < 200) { const ww = 5 + Math.min(4, Math.max(0, r.n(1.5, 1.1))) * 5.2; if (xx + ww > sW - pad || (words > 0 && words % 67 === 0 && xx > pad)) { yy += words % 67 === 0 ? lh * 1.55 : lh; xx = pad; } marks += `M${f1(xx)} ${f1(yy)}h${f1(ww)}`; xx += ww + 5.6; words++; }
    if ((marks.match(/M/g) || []).length !== SAYS.words) throw new Error("nan: the sheet has 200 small words drawn on it. Draw it anew.");
    g.push(P(marks, INK, 4.4, { cap: "butt", op: 0.72 }));
    const gy = sH - 34, gt = yy + 28, gh = gy - gt, bars = [0.24, 0.3, 0.36, 0.93, 0.42, 0.28]; g.push(P(`M${pad} ${gy}H${sW - pad}`, INK, 3));
    bars.forEach((v, i) => g.push(R(pad + 8 + i * ((sW - 66) / 6), gy - gh * v - 1.5, 29, gh * v, i === 3 ? JADE : PALE)));
    s += hatch(`M772 ${floor}V${floor - 60}L870 ${floor}z`, [740, floor - 100, 140, 100], INK, 7, 1.4, 0.3);
    s += G(474, floor - 15 - sH, 0, `<g transform="rotate(2.4 0 ${sH})">${g.join("")}</g>`);
    return s + eg(w - 64, to + 6, t);
  },
};

/* The receipt, in the bar code of Code 39, and nine coins. */
const C39 = { "*": "nwnnwnwnn", A: "wnnnnwnnw", E: "wnnnwwnnn", H: "wnnnnwwnn", L: "nnwnnnnww", M: "wnwnnnnwn", R: "wnnnnnwwn", S: "nnwnnnwwn", "-": "nwnnnnwnw" };
const price = {
  id: "price", set: "pain", name: SAYS.premium, tone: "mint", did: `Your coursework on its own page, for ${tied(SAYS.premium)}.`, end: "See it before you pay.", cost: `Renews each year until you cancel. ${SAYS.days}\u00a0days\u00a0to\u00a0change\u00a0your\u00a0mind.`, size: { post: 101, story: 101 }, wide: 560,
  alt: "A long till receipt: one page for employers, £9.00, with up to four projects and a graph from your own file included. Total £9.00, paid today, renews in a year. Beside it stands a stack of nine pound coins.",
  draw({ from, to, shape }) {
    if (SAYS.premium !== "£9 a year" || SAYS.projects !== 4) throw new Error("price: the receipt says £9.00 and four projects, and nine coins stand beside it. Draw it anew.");
    const X = 622, W = 402, top = { post: 146, story: 372, a4: 164 }[shape] - 2, bot = to + 2, mono = "'JetBrains Mono','Liberation Mono',monospace"; let s = "";
    const tooth = 13, n = Math.round(W / tooth), edge = (y, dir) => Array.from({ length: n * 2 - 1 }, (_, i) => [X + ((i + 1) * W) / (n * 2), y + (i % 2 ? 0 : -9 * dir)]);
    const side = (x, a, down) => { const m = Array.from({ length: 13 }, (_, i) => [x + a * Math.sin(i * 0.55 + 0.4), top + ((bot - top) * i) / 12]); return down ? m : m.reverse(); };
    const right = side(X + W, 5, true), left = side(X, 5, false), d = poly([left[12], ...edge(top, 1), right[0]]) + curve(right, 1).replace(/^M/, "L") + "L" + poly(edge(bot, -1).reverse()).slice(1) + curve(left, 1).replace(/^M/, "L") + "z";
    const sh = 18; s += `<g transform="translate(${-sh} ${sh})">${hatch(d, [X - 20, top - 20, W + 40, bot - top + 10], JADE, 7, 2, 0.6)}</g>`;
    s += P(d, INK, 2.6, { fill: WHITE });
    const L = X + 27, E = X + W - 27, k = (bot - top) / 866, z = 27; let y = top + 64 * k; const row = (a, b, o = {}) => { s += T(L, y, a, { font: mono, size: o.size ?? z, w: o.w ?? 500, fill: INK }) + (b ? T(E, y, b, { font: mono, size: o.size ?? z, w: o.w ?? 700, fill: INK, at: "end" }) : ""); y += (o.gap ?? 38) * k; }, rule = () => { s += P(`M${L} ${f1(y - 24 * k)}H${E}`, INK, 2.8, { dash: "9 7", cap: "butt" }); y += 26 * k; };
    s += T((L + E) / 2, y, "EXHBT", { at: "middle", font: mono, size: 50, w: 800, fill: INK, ls: 0.12 }); y += 40 * k;
    s += T((L + E) / 2, y, "exhbt.co.uk", { at: "middle", font: mono, size: z, fill: INK }); y += 60 * k;
    rule(); row("1 page for", "£9.00", { w: 700 }); row("employers", "", { w: 700, gap: 56 }); row("Up to 4", "INCL."); row("projects", "", { gap: 56 }); row("Graph from", "INCL."); row("your file", "", { gap: 60 });
    rule(); y += 24 * k; row("TOTAL", "£9.00", { size: 50, w: 800, gap: 62 }); rule(); row("Paid", "TODAY"); row("Renews", "IN A YEAR", { gap: 58 });
    // Read it with a scanner and it says ELLA-MARSH.
    const code = "*ELLA-MARSH*"; let x = L; const bh = bot - 70 - y + 20, nar = (E - L) / (code.length * (6 + 3 * 2.5) + code.length - 1);
    for (const c of code) { [...C39[c]].forEach((q, i) => { const v = q === "w" ? nar * 2.5 : nar; if (i % 2 === 0) s += R(x, y - 24, v, bh, INK); x += v; }); x += nar; }
    s += T((L + E) / 2, bot - 27, EG, { at: "middle", size: 26, fill: "#3e4044" }); s = `<g transform="rotate(1.2 ${X + W / 2} ${(top + bot) / 2})">${s}</g>`;
    // Nine coins with twelve sides each; the edge is milled on every other side.
    const cw = 146, cx = 262, base = to - 14, ch = Math.min(38, (base - 92 - (from + 34)) / 9); let coins = 0; const V = (cx, y, f = 1) => Array.from({ length: 12 }, (_, i) => { const a = ((i + 0.5) * Math.PI) / 6; return [cx + cw * f * Math.cos(a), y + cw * 0.3 * f * Math.sin(a)]; });
    s += hatch(poly([...V(cx - 22, base - 40, 1.04)]) + "z", [cx - 200, base - 110, 380, 140], JADE, 7, 2, 0.6);
    for (let i = 0; i < 9; i++) {
      const x = cx + [0, 5, -3, 4, 9, 2, -4, 3, 0][i], yb = base - 46 - i * ch, a = V(x, yb), b = V(x, yb - ch);
      s += P(poly([...[0, 1, 2, 3, 4, 5].map((j) => a[j]), ...[5, 4, 3, 2, 1, 0].map((j) => b[j])]) + "z", INK, 2.6, { fill: i % 2 ? PALE : WHITE });
      for (let j = 0; j < 5; j++) { const p = a[j], q = a[j + 1]; s += P(`M${f1(p[0])} ${f1(p[1])}v${f1(-ch)}`, INK, 1.8); if ((j + i) % 2 === 0) { let m = ""; for (let u = 1; u < 9; u++) m += `M${f1(p[0] + ((q[0] - p[0]) * u) / 9)} ${f1(p[1] + ((q[1] - p[1]) * u) / 9 - 4)}v${f1(-ch + 8)}`; s += P(m, INK, 1.6, { op: 0.75 }); } }
      coins++;
      if (i === 8) { s += P(poly(b) + "z", INK, 3, { fill: WHITE }) + `<ellipse cx="${x}" cy="${f1(yb - ch)}" rx="${cw * 0.7}" ry="${cw * 0.21}" fill="${PALE}" stroke="${INK}" stroke-width="2.4"/>` + `<g transform="translate(${x} ${f1(yb - ch)}) scale(1 .3)">${T(0, 32, "£1", { at: "middle", size: 92, w: 600, font: "Bricolage", fill: INK })}</g>`; }
    }
    if (coins !== 9) throw new Error("price: nine coins");
    return s;
  },
};

/* Five pages by one biologist, and the project each opens with, as graphs a student can have (lib/exhbt/charts.ts). A drawing gets the width and height it has to fill. */
const lead = [
  ["Lab technician", (w, h) => { const pt = Array.from({ length: 12 }, (_, i) => { const x = i / 11; return [x * w, h * (0.94 - 0.8 / (1 + Math.exp(-(x - 0.62) * 17)) - x * 0.08)]; }); return P(poly(pt), INK, 5) + pt.map((p) => C(p[0], p[1], 6.4, WHITE, INK, 3.4)).join(""); }],
  ["Data analyst", (w, h) => { const r = dice(77); let s = ""; for (let i = 0; i < 30; i++) { const u = (i + r()) / 30, one = i === 24, x = 8 + u * (w - 16), y = h - 9 - (h - 18) * Math.min(1, Math.max(0, one ? 0.24 : u * 0.8 + 0.1 + r.n(0, 0.09))); s += one ? C(x, y, 10, JADE, INK, 5) : C(x, y, 7, JADE); } return s; }],
  ["Science writer", (w, h) => T(-4, h * 0.62, "17%", { size: 118, w: 600, font: "Bricolage", fill: INK, ls: -0.05 }) + T(0, h - 4, "linked to the study", { size: 26, w: 600, fill: INK, ls: -0.01 })],
  ["Field ecologist", (w, h) => [12, 31, 58, 44, 23, 9].map((v, i) => { const k = (h * v) / 60, x = (w / 6) * i + 5; return R(x, h - k, w / 6 - 10, k, i === 2 ? INK : JADE); }).join("") + P(`M0 ${h}H${w}`, INK, 3)],
  ["Policy assistant", (w, h) => [[0.62, 0.22], [0.5, 0.27], [0.31, 0.4], [0.2, 0.34]].map(([a, b], i) => { const y = (h / 4) * i + 4, k = h / 4 - 12; return R(0, y, w, k, "none", { stroke: INK, sw: 2.4 }) + R(0, y, w * a, k, INK) + R(w * a, y, w * b, k, JADE); }).join("")],
];
const fivejobs = {
  id: "fivejobs", set: "pain", name: "Five jobs, five pages", tone: "ink", did: "You sent five employers the same page.", end: "Give each one its own.", what: "A page for each job, with the projects that fit it.", cost: `Part of Max, ${SAYS.max} until you cancel.`, size: { post: 106, story: 106 },
  alt: "Five pages by the same person, each for another job and each opening with another project: a titration curve for a lab technician, a scatter graph for a data analyst, one large number for a science writer, a shore survey’s bars for a field ecologist, stacked bars for a policy assistant.",
  draw({ w, from, to, t }) {
    const cw = 332, top = from + 44, ch = (to - top - 6) / 2; let s = "", n = 0;
    const page = ([job, graph], x, y, a, h, more) => {
      const x0 = -cw / 2 + 22, gh = ch - 122; n++;
      return G(x, y, a, hatch(box(-cw / 2 - 11, 11, cw, h), [-cw / 2 - 11, 11, cw, h], t.fg, 8, 1.8, 0.4) + R(-cw / 2, 0, cw, h, WHITE, { r: 14, stroke: INK, sw: 4 }) + T(x0, 50, job, { size: 41, w: 600, font: "Bricolage", fill: INK, ls: -0.035 }) + R(-cw / 2 + 12, 70, cw - 24, gh + 38, MINT, { r: 9 }) + `<g transform="translate(${x0 + 6} 89)">${graph(cw - 56, gh)}</g>`
        + (more ? P([0, 1].map((i) => `M${x0} ${f1(ch + 12 + i * 22)}H${cw / 2 - (i ? 110 : 24)}`).join(""), INK, 6, { op: 0.25, cap: "butt" }) : ""));
    };
    s += [186, 540, 894].map((x, i) => page(lead[i], x, top + [6, 0, 5][i], [-1, 0.5, 1.2][i], ch + 56, true)).join("");
    s += page(lead[3], 268, to - ch - 2, 0.9, ch, false) + page(lead[4], 622, to - ch - 6, -0.8, ch, false) + eg(w - 40, to - 6, t);
    if (n !== 5) throw new Error("fivejobs: five pages");
    return s;
  },
};

/* Five people, eleven steps, one report: a rope for each. Yours is black and its three steps are marked. */
const group = {
  id: "group", set: "pain", name: "Group project", tone: "mint", did: "Five names on the report. Which part was yours?", end: "Mark your part.", size: { post: 117, story: 117 },
  alt: "Five ropes, one for each person, run through eleven steps into one report. Yours is the black one, and its three steps, the survey, the statistics and the graphs, are each marked Mine.",
  draw({ w, from, to, t }) {
    const who = [["Priya", [["Reading", 300], ["Introduction", 540]]], ["Tom", [["Interviews", 360], ["References", 600]]], ["You", [["Survey", 250], ["Statistics", 470], ["Graphs", 690]]], ["Sam", [["Discussion", 300], ["Slides", 540]]], ["Aisha", [["Photos", 360], ["Formatting", 600]]]];
    const n = who.reduce((a, q) => a + q[1].length, 0); if (n !== 11 || who[2][1].length !== 3) throw new Error("group: eleven steps, three of them yours");
    const k0 = (to - from) / 522, Y = [70, 145, 256, 396, 470].map((v) => from + v * k0), mid = Y[2], rx = 922, ry = mid, rh = 214; let s = "";
    const along = (p, x) => { const e = Math.max(0, Math.min(1, (x - 800) / (rx - 800))), k = e * e * (3 - 2 * e), y1 = ry + (p - 2) * 24; return Y[p] + (y1 - Y[p]) * k + 5 * Math.sin(x / 74 + p * 1.7) * (1 - e); };
    who.forEach((_, p) => {
      const me = p === 2, a = me ? 15 : 8.5, line = []; for (let x = -12; x <= rx + 4; x += 3) line.push([x, along(p, x)]); let run = 0, ply = "";
      s += P(poly(line), t.bg, a * 2 + 9, { cap: "butt" }) + P(poly(line), me ? INK : JADE, a * 2, { cap: "butt" });
      for (let k = 1; k < line.length; k++) { const dx = line[k][0] - line[k - 1][0], dy = line[k][1] - line[k - 1][1], l = Math.hypot(dx, dy); run += l; if (run > (me ? 16 : 11)) { run = 0; const [x, y] = line[k], nx = -dy / l, ny = dx / l, e = a * 0.95, c = me ? 9 : 6.5; ply += `M${f1(x + nx * e - ny * c)} ${f1(y + ny * e + nx * c)}Q${f1(x + nx * 2)} ${f1(y + ny * 2)} ${f1(x - nx * e + ny * c)} ${f1(y - ny * e - nx * c)}`; } }
      s += P(ply, me ? MINT : t.bg, me ? 2 : 2.2, { cap: "butt" });
    });
    who.forEach(([q, jobs], p) => {
      const me = p === 2; s += T(64, along(p, 90) - (me ? 34 : 22), q, { size: me ? 42 : 29, w: 600, font: me ? "Bricolage" : "Inter", fill: INK, ls: me ? -0.03 : 0 });
      jobs.forEach(([job, x]) => { const y = along(p, x);
        if (me) s += C(x, y, 38, t.bg) + C(x, y, 32, INK) + P(`M${x - 13} ${f1(y + 1)}l9 9.5l17-20`, MINT, 7) + T(x + 44, y - 32, job, { size: 34, w: 600, fill: INK, at: "start" }) + R(x + 42, y + 26, 98, 48, INK, { r: 24 }) + T(x + 91, y + 60, "Mine", { at: "middle", size: 30, w: 600, fill: MINT });
        else s += C(x, y, 22, t.bg) + C(x, y, 16, WHITE, JADE, 4.4) + T(x + 24, y - 25, job, { size: 26, fill: INK }); });
    });
    // The report they end in, with five names on it.
    s += hatch(box(rx - 10, ry - rh / 2 + 12, 116, rh), [rx - 12, ry - rh / 2, 130, rh + 14], JADE, 7, 2, 0.6) + P(`M${rx} ${f1(ry - rh / 2)}h116v${rh}h-116z`, INK, 4, { fill: WHITE }) + P(`M${rx + 12} ${f1(ry - rh / 2)}v${rh}`, INK, 2.4) + T(rx + 24, ry - 66, "Report", { size: 24.5, w: 600, fill: INK, ls: -0.02 }) + who.map(([q], k) => T(rx + 25, ry - 22 + k * 28, q, { size: 23, w: k === 2 ? 600 : 500, fill: INK })).join("");
    return s + eg(w - 64, to + 4, t);
  },
};

/* A year's finished work, as large as it will go, and a small January beside it with nine closing dates. */
const january = {
  id: "january", set: "season", name: "January", tone: "paper", did: "Some applications close in January. Your\u00a0coursework’s already done.", end: "Send it with the form.", size: { post: 96, story: 98 },
  alt: "A tall pile of last year’s work with large labels: a group report, a lab book, a survey write-up and field notes. A small desk calendar for January stands beside it with nine closing dates ringed.",
  draw({ w, from, to, t }) {
    const r = dice(31), floor = to - 32, pile = floor - from - 40; let s = "", things = 0;
    // The pile, from the bottom. Each: x, width, share of the height, words on it, kind.
    const it = [["Group report, May", 44, 640, 0.255, "bound"], ["Lab book", 92, 520, 0.225, "book"], ["", 66, 586, 0.075, "loose"], ["Survey write-up", 96, 540, 0.23, "ring"], ["Field notes", 128, 470, 0.215, "book"]]; let y = floor;
    s += P(`M0 ${floor}H${w}`, INK, 4);
    it.forEach(([n, x, bw, k, kind], i) => {
      const h = pile * k, y1 = y - h, e = x + bw; let lines = "";
      const label = () => { if (!n) return ""; things++; const z = Math.min(44, h * 0.46), lw = wide(n, z, "i6") + 40; return R(x + 50, y1 + h / 2 - z * 0.74, lw, z * 1.48, WHITE, { r: 6, stroke: INK, sw: 3 }) + T(x + 70, y1 + h / 2 + z * 0.36, n, { size: f1(z), w: 600, fill: INK }); };
      if (kind === "book") s += P(`M${x + 16} ${f1(y1)}H${e}v${f1(h)}H${x + 16}q-17 ${f1(-h / 2)} 0 ${f1(-h)}z`, INK, 3.4, { fill: JADE }) + P(`M${x + 34} ${f1(y1)}v${f1(h)}M${e - 26} ${f1(y1)}v${f1(h)}`, INK, 2.6) + (i === 1 ? P(`M${e - 60} ${f1(y - 3)}v26q9 -8 18 0v-26`, INK, 2.6, { fill: MINT }) : P(`M${e - 74} ${f1(y1)}v${f1(h)}h20v${f1(-h)}`, INK, 2.6, { fill: PALE })) + label() + (i === 1 ? P(`M${e} ${f1(y1 + h / 2 - 9)}h38l24 9l-24 9h-38z`, INK, 2.8, { fill: MINT }) + P(`M${e} ${f1(y1 + h / 2)}h38`, INK, 1.8) + F(`M${e + 50} ${f1(y1 + h / 2 - 4.5)}l12 4.5l-12 4.5z`, INK) : "");
      else {
        for (let q = y1 + 7; q < y - 5; q += 4.4) lines += `M${f1(x + 6 + r.of(0, kind === "loose" ? 9 : 3))} ${f1(q)}H${f1(e - 5 - r.of(0, kind === "loose" ? 16 : 4))}`;
        s += P(`M${x} ${f1(y1 + 2)}H${e}V${f1(y - 1)}H${x}z`, "none", 0, { fill: WHITE }) + P(lines, INK, 1.5, { op: 0.55 });
        if (kind === "bound") s += P(`M${x - 6} ${f1(y1)}H${e}q8 0 8 7t-8 7H${x - 6}zM${x - 6} ${f1(y - 14)}H${e}q8 0 8 7t-8 7H${x - 6}zM${x - 6} ${f1(y1)}h32v${f1(h)}h-32z`, INK, 3.2, { fill: MINT });
        if (kind === "ring") { s += P(`M${x - 4} ${f1(y1)}H${e + 4}v8H${x - 4}zM${x - 4} ${f1(y - 8)}H${e + 4}v8H${x - 4}z`, INK, 2.8, { fill: PALE }); for (const [k2, l, c] of [[0.2, 40, MINT], [0.42, 26, WHITE], [0.62, 48, PALE], [0.78, 32, MINT]]) s += P(`M${e - 8} ${f1(y1 + h * k2)}h${l}q6 6 0 14h${-l}z`, INK, 2.4, { fill: c }); }
        if (kind === "loose") s += P(`M${x + 24} ${f1(y1 + h / 2)}m0 -5h-40q-11 0 -11 -6t11 -6h20M${x + 24} ${f1(y1 + h / 2)}m0 5h-40q-11 0 -11 6t11 6h20`, INK, 3) + P(`M${x - 6} ${f1(y1 + h / 2 - 6)}L${x + 34} ${f1(y1 - 3)}V${f1(y + 3)}L${x - 6} ${f1(y1 + h / 2 + 6)}z`, INK, 2.6, { fill: INK });
        s += label();
      }
      y = y1;
    });
    if (things !== 4) throw new Error("january: four things");
    // The month. The first is a Friday, as in 2027.
    const mw = 322, mx = 722, sheet = 384, my = floor - sheet, hd = 74, cw = (mw - 14) / 7, rh = (sheet - hd - 92) / 5, close = [5, 8, 11, 14, 20, 22, 25, 28, 31]; let rings = 0;
    s += P(`M${mx + mw - 6} ${my + 6}L${mx + mw + 24} ${floor}H${mx + mw - 8}z`, INK, 3, { fill: JADE }) + P(box(mx, my, mw, sheet), INK, 3.6, { fill: WHITE }) + P(box(mx, my, mw, 58), INK, 3.6, { fill: PALE });
    for (let i = 0; i < 11; i++) { const x = mx + mw * (i + 0.5) / 11; s += C(x, my + 10, 3.6, INK) + P(`M${f1(x)} ${f1(my + 10)}v-17q-5 -7 -9 0v4`, INK, 2.4); }
    s += T(mx + 18, my + 47, "January", { size: 38, w: 600, font: "Bricolage", ls: -0.03 });
    "MTWTFSS".split("").forEach((c, i) => { s += T(mx + 7 + cw * (i + 0.5), my + hd + 11, c, { at: "middle", size: 23, w: 600, fill: "#55585e" }); });
    for (let d = 1; d <= 31; d++) { const q = d + 3, cx = mx + 7 + cw * ((q % 7) + 0.5), cy = my + hd + 22 + rh * (Math.floor(q / 7) + 0.5), on = close.includes(d); s += T(cx, cy + 8.5, d, { at: "middle", size: 24, w: on ? 600 : 500, fill: on ? INK : "#6b6e74" });
      if (on) { rings++; const a = r.of(-0.5, 0.5), p = Array.from({ length: 27 }, (_, i) => { const v = a - 1.9 + i * 0.268, m = 1 + 0.004 * i + r.of(-0.02, 0.02); return [cx + 18.4 * m * Math.cos(v), cy + rh * 0.44 * m * Math.sin(v)]; }); s += P(curve(p, 1), JADE, 3.8); } }
    if (rings !== 9) throw new Error("january: nine dates");
    s += P(`M${mx} ${f1(my + sheet - 58)}H${mx + mw}`, INK, 2) + T(mx + mw / 2, my + sheet - 20, `${rings} closing dates`, { size: 28, w: 600, at: "middle", fill: JADE });
    return s + eg(w - 64, to + 2, t);
  },
};

/* Three things to keep: the numbers, the graph of those numbers, and the sentence those numbers allow. */
const handin = {
  id: "handin", set: "season", name: "Hand-in", tone: "ink", did: "Before you hand it\u00a0in, save three things.", end: "You’ll want them when you apply.", size: { post: 109, story: 109 },
  alt: "Three things, numbered. One, the data: how tall cress grew at five strengths of salt. Two, the graph drawn from it, a straight line falling. Three, what was found, typed on a strip: 1 g/l more salt, 4 mm less height.",
  draw({ w, from, to, t }) {
    const r = dice(18), salt = [0, 2, 4, 6, 8], tall = [60, 52, 45, 36, 28], n = 5, mx = salt.reduce((a, b) => a + b) / n, my = tall.reduce((a, b) => a + b) / n, slope = salt.reduce((a, x, i) => a + (x - mx) * (tall[i] - my), 0) / salt.reduce((a, x) => a + (x - mx) ** 2, 0);
    if (Math.abs(slope + 4) > 1e-9) throw new Error("handin: slope " + slope);
    const air = to - from > 700 ? 20 : 0, top = from + 94 + air, strip = 108, H = to - top - strip - 90 - air, X = 64, W = 316; let s = "", things = 0;
    const lab = (x, y, q) => { things++; return C(x + 23, y - 15, 23, t.hot) + T(x + 23, y - 3, things, { at: "middle", size: 34, w: 600, fill: t.bg }) + T(x + 60, y, q, { size: 47, w: 600, font: "Bricolage", ls: -0.03, fill: t.fg }); }, edge = { stroke: INK, sw: 3 };
    // The data: two columns, five rows, as large as a phone needs.
    const rh = H / 6; s += lab(X, top - 22, "The data") + hatch(box(X + 13, top + 13, W, H - 5), [X + 13, top + 13, W, H], t.fg, 8, 1.8, 0.4) + R(X, top, W, H, WHITE, edge) + R(X + W / 2, top, W / 2, H, MINT, edge);
    ["Salt, g/l", "Cress, mm"].forEach((c, k) => { s += T(X + W / 2 * (k + 1) - 16, top + rh / 2 + 9, c, { at: "end", size: 26, w: 600, fill: INK }); });
    for (let i = 0; i < 5; i++) s += P(`M${X} ${f1(top + rh * (i + 1))}h${W}`, INK, 2, { op: i ? 0.3 : 1, cap: "butt" }) + [salt[i], tall[i]].map((v, k) => T(X + W / 2 * (k + 1) - 18, top + rh * (i + 1.5) + 14, v, { at: "end", size: 41, w: k ? 600 : 500, fill: INK })).join("");
    // The graph of those five.
    const gx = X + W + 48, gw = w - 64 - gx; s += lab(gx, top - 22, "The graph") + hatch(box(gx + 13, top + 13, gw, H - 5), [gx + 13, top + 13, gw, H], t.fg, 8, 1.8, 0.4) + R(gx, top, gw, H, WHITE, edge);
    const ax = gx + 76, ay = top + H - 62, aw = gw - 104, ah = H - 62 - 58, px = (v) => ax + 26 + ((aw - 40) * v) / 8, py = (v) => ay - (ah * v) / 62;
    for (const v of [0, 20, 40, 60]) s += (v ? P(`M${ax} ${f1(py(v))}h${f1(aw)}`, INK, 2, { op: 0.2 }) : "") + T(ax - 14, py(v) + 9, v, { at: "end", size: 26, fill: INK });
    for (const v of [0, 4, 8]) s += P(`M${f1(px(v))} ${f1(ay)}v9`, INK, 3) + T(px(v), ay + 40, v, { at: "middle", size: 26, fill: INK });
    s += T((px(4) + px(8)) / 2, ay + 40, "Salt, g/l", { at: "middle", size: 26, fill: INK }) + T(gx + 20, top + 38, "Cress, mm", { size: 26, fill: INK });
    s += P(`M${f1(px(0))} ${f1(py(my - slope * mx))}L${f1(px(8))} ${f1(py(my + slope * (8 - mx)))}`, MINT, 14) + P(`M${ax} ${f1(ay - ah)}V${f1(ay)}H${f1(ax + aw)}`, INK, 3.6) + salt.map((v, i) => C(px(v), py(tall[i]), 13, JADE, WHITE, 3.4)).join("");
    // The sentence, typed on a strip of paper with torn ends.
    const sy = to - strip - 2, tear = (x, d) => Array.from({ length: 9 }, (_, i) => [x + (i % 2 ? 8 : 0) * d + r.of(-3, 3), sy + (strip * i) / 8]);
    s += lab(X, sy - 22, "What you found") + P(poly([...tear(X, 1), ...tear(w - 64, -1).reverse()]) + "z", INK, 3, { fill: WHITE });
    const say = `${salt[1] - salt[0] - 1} g/l more salt, ${Math.round(-slope)} mm less height.`, z = 43, step = z * 0.6, x0 = w / 2 - (say.length * step) / 2;
    [...say].forEach((c, i) => { if (c !== " ") s += T(x0 + i * step, sy + strip / 2 + 14 + r.of(-1.3, 1.3), c, { size: z, w: 700, font: "'Liberation Mono',monospace", fill: INK, op: f1(r.of(0.9, 1)) }); });
    if (things !== 3) throw new Error("handin: three things");
    return s + eg(w - 64, sy - 24, t);
  },
};

/* The university's drive comes apart; the work gets out. */
const login = {
  id: "login", set: "season", name: "Graduation", tone: "mint", did: "Your uni login won’t last for\u00a0ever.", end: "Save it. Then make the page.", size: { post: 122, story: 122 },
  alt: "A graduation cap in the air over an open folder labelled Uni drive. The folder is crumbling away at one side while three pieces of work fly out of it.",
  draw({ from, to, t }) {
    const r = dice(64), q = 9, bx = 74, bw = 500, bh = 262, by = to - bh - 8, tall = to - from > 700; let s = "", grit = "";
    // Three pieces of work: an essay, a table, a report with a graph.
    const sheet = (kind, W, H) => { let g = P(`M0 0H${W - 30}l30 30V${H}H0zM${W - 30} 0v30h30`, INK, 4, { fill: WHITE }); const m = W * 0.13;
      if (kind === 0) { g += R(m, m * 1.1, W * 0.48, 15, INK) + P(Array.from({ length: 5 }, (_, i) => `M${m} ${f1(m * 1.1 + 38 + i * 15)}H${f1(W - m * (i === 4 ? 3 : 1))}`).join(""), INK, 4, { op: 0.55 }); const b = H - m, a = H - m - H * 0.42; g += P(`M${m} ${f1(a)}V${f1(b)}H${f1(W - m)}`, INK, 4) + P(curve([0.9, 0.82, 0.84, 0.6, 0.5, 0.24, 0.1].map((v, i) => [m + 8 + ((W - 2 * m - 16) * i) / 6, a + (b - a) * v]), 1), JADE, 8); }
      if (kind === 1) { const cw = (W - 2 * m) / 4, rh = (H - 2.6 * m) / 9; g += R(m + cw * 2, m * 1.6, cw, rh * 9, MINT); for (let i = 0; i <= 9; i++) g += P(`M${m} ${f1(m * 1.6 + i * rh)}H${W - m}`, INK, 2); for (let i = 0; i <= 4; i++) g += P(`M${f1(m + i * cw)} ${f1(m * 1.6)}v${f1(rh * 9)}`, INK, 2); const rr = dice(5); for (let i = 0; i < 9; i++) for (let k = 0; k < 4; k++) g += P(`M${f1(m + (k + 1) * cw - 6)} ${f1(m * 1.6 + (i + 0.5) * rh)}h${f1(-cw * rr.of(0.25, 0.65))}`, INK, 3.4, { op: 0.75 }); }
      if (kind === 2) { g += R(m, m * 1.1, W * 0.55, 12, INK) + P(Array.from({ length: 11 }, (_, i) => `M${m} ${f1(m * 1.1 + 32 + i * ((H - m * 2.6 - 32) / 10))}H${f1(W - m * (i % 5 === 4 ? 2.8 : 1))}`).join(""), INK, 3.6, { op: 0.55 }); }
      return g; };
    const fly = ([k, W, H, x, y, a]) => G(x, y, a, hatch(box(-12, 14, W, H), [-12, 14, W, H], JADE, 7, 2, 0.6) + sheet(k, W, H));
    // The folder's back with its tab, what is still inside it, then its front.
    const round = `M${bx} ${by + bh}V${by + 14}q0 -14 14 -14h150l26 -30h138q14 0 14 14v16h${bw - 356}q14 0 14 14V${by + bh}z`;
    s += P(round, INK, 5, { fill: JADE });
    s += fly([2, 206, 270, 298, by - 66, 7]);
    const fy = by + 62, front = `M${bx - 2} ${by + bh}L${bx + 26} ${fy + 12}q3 -12 16 -12H${bx + bw + 14}q15 0 12 14L${bx + bw + 2} ${by + bh}z`;
    s += P(front, INK, 5, { fill: PALE }) + T(bx + bw - 34, by + bh - 42, "Uni drive", { at: "end", size: 50, w: 600, font: "Bricolage", ls: -0.03, fill: INK });
    // It comes apart from the left in squares, which blow away.
    const eaten = bw * 0.49;
    for (let y = by - 36; y < by + bh + 5; y += q) for (let x = bx - 9; x < bx + eaten; x += q) {
      const u = (x - bx) / eaten + 0.1 * Math.sin(y / 31) + 0.07 * Math.sin(y / 11 + 2), p = Math.max(0, 1 - u) ** 0.85 * 1.25; if (r() > p) continue;
      s += R(x, y, q + 0.6, q + 0.6, t.bg);
      if (r() < 0.62 && y > by - 4) { const d = r() ** 1.4 * (30 + 210 * Math.max(0, 1 - u)), z = q * r.of(0.45, 1), xx = x - d * r.of(0.5, 1), yy = y - d * r.of(-0.1, 0.95); if (yy < to - 8 && yy > by - 130 && xx > -10) grit += R(xx, yy, z, z, r() < 0.3 ? INK : y < fy ? JADE : t.bg === WHITE ? MINT : WHITE); }
    }
    s += grit;
    // Two that are out, with their paths.
    s += P(`M562 ${by - 40}C588 ${by - 130} 640 ${by - 168} 722 ${by - 168}M594 ${by + 34}C618 ${by - 18} 656 ${by - 26} 692 ${by + 14}`, INK, 4, { dash: "1 12" });
    s += fly([1, 210, 272, 700, by - 6, -8]) + fly([0, 268, 350, 760, tall ? from + 60 : from + 34, 10]);
    // The cap, thrown.
    const cx = 326, cy = from + (tall ? 170 : 122), k = tall ? 1.3 : 1.18; let tas = ""; for (let i = 0; i < 19; i++) tas += `M0 0C${f1(-9 + i)} 22 ${f1(-15 + i * 1.6)} 44 ${f1(-20 + i * 2.2 + 4 * Math.sin(i * 2.1))} ${f1(78 + 5 * Math.sin(i * 1.7))}`;
    s += G(cx, cy, -13, P("M-96 18C-98 48-96 70-90 86C-40 112 40 112 90 86C96 70 98 48 96 18z", INK, 4, { fill: INK }) + P("M-88 62C-40 86 40 86 88 62", MINT, 2.4, { op: 0.8 }) + P("M0-66L214-4L0 62L-214-4z", INK, 5, { fill: INK }) + P("M-190-4L0 52L190-4", MINT, 2.4, { op: 0.9 }) + P("M-214-4L0 62L214-4v9L0 72L-214 5z", INK, 3, { fill: INK }) + (t.bg === WHITE ? P("M150 14C160 18 163 30 164 44", INK, 10) : "") + P("M0-4C50-20 104 2 150 14C160 18 163 30 164 44", WHITE, 5.4) + `<ellipse cx="0" cy="-5" rx="14" ry="8" fill="${WHITE}"/>` + G(165, 56, 20, (t.bg === WHITE ? P(tas, INK, 7) : "") + P(tas, WHITE, 2.6) + R(-10, -12, 20, 23, WHITE, { r: 5, stroke: INK, sw: 2.6 }) + P("M-8 3h16", INK, 2.2)), k);
    return s;
  },
};

/* Seven finished pieces from a first year, on one washing line that goes out of the picture and comes back. Each is drawn in a box of its own, hung by its top. */
const lines = (x, y, w, n, gap, c, o = {}) => P(Array.from({ length: n }, (_, i) => `M${x} ${y + i * gap}h${(i + 1) % (o.para ?? 5) === 0 || i === n - 1 ? w * 0.55 : w}`).join(""), c, o.sw ?? 3.4, { op: 0.45, cap: "butt" });
const words = (x, y, says, size = 27) => says.map((q, i) => T(x, y + i * size * 1.02, q, { size, w: 600, font: "Bricolage", ls: -0.03, fill: INK })).join("");
const ball = (x, y, r, fill) => C(x, y, r, fill, INK, 3.4) + P(`M${f1(x - r * 0.55)} ${f1(y - r * 0.2)}A${f1(r * 0.6)} ${f1(r * 0.6)} 0 0 1 ${f1(x - r * 0.05)} ${f1(y - r * 0.6)}`, fill === JADE ? WHITE : INK, 2.6, { op: fill === JADE ? 0.9 : 0.45 });
const hung = [
  { is: "an essay", w: 184, h: 226, draw: () => P("M0 0H146l38 38V226H0zM146 0v38h38", INK, 3.6, { fill: WHITE }) + words(18, 50, ["Is Hamlet", "ever mad?"]) + lines(18, 102, 146, 11, 10.6, INK) + P("M132 128q6 5 9 14q8-22 26-34M9 166q-6 20 0 44", JADE, 5) },
  { is: "a lab book", w: 178, h: 224, draw: () => P("M10 0H168q10 0 10 10V214q0 10-10 10H10q-10 0-10-10V10Q0 0 10 0z", INK, 3.6, { fill: MINT }) + P("M26 0V224M34 0V224", INK, 2.6) + R(54, 42, 104, 72, WHITE, { r: 4, stroke: INK, sw: 3 }) + words(66, 73, ["Lab", "book"]) + P("M146 224v20l9-8l9 8v-20", INK, 3, { fill: WHITE }) + P("M54 176h104M54 190h70", INK, 3, { op: 0.4 }) },
  { is: "a spreadsheet", w: 214, h: 200, draw: () => { const r = dice(8); let s = P("M0 0H214V200H0z", INK, 3.6, { fill: WHITE }) + R(118, 0, 48, 200, MINT) + R(0, 0, 214, 25, INK, { op: 0.12 }); for (let i = 1; i < 8; i++) s += P(`M0 ${i * 25}H214`, INK, 1.8, { op: 0.45 }); for (const x of [22, 70, 118, 166]) s += P(`M${x} 0V200`, INK, 1.8, { op: 0.45 }); for (let i = 1; i < 8; i++) for (const x of [70, 118, 166, 214]) { const l = r.of(12, 33); s += P(`M${x - 8} ${i * 25 + 13}h${f1(-l)}`, INK, 4.6, { cap: "butt", op: x === 166 ? 1 : 0.6 }); } return s + P("M118 1H166V199H118z", JADE, 4.4) + P("M0 0H214V200H0z", INK, 3.6); } },
  { is: "a model of ethanol", w: 204, h: 196, one: true, draw: () => { const C1 = [62, 116], C2 = [118, 84], O = [160, 126], H = [[20, 88], [36, 156], [80, 164], [104, 34], [142, 44], [190, 104]], on = [C1, C1, C1, C2, C2, O]; if (H.length !== 6) throw new Error("firstyear: ethanol"); const stick = (a, b) => P(`M${a}L${b}`, INK, 13) + P(`M${a}L${b}`, WHITE, 6.4); return stick(C1, C2) + stick(C2, O) + H.map((h, i) => stick(on[i], h)).join("") + H.map(([x, y]) => ball(x, y, 14.5, WHITE)).join("") + ball(...C1, 24, JADE) + ball(...C2, 24, JADE) + ball(...O, 22, MINT); }, hook: [104, 20] },
  { is: "a pendulum report", w: 190, h: 226, draw: () => { let s = P("M0 0H190V226H0z", INK, 3.6, { fill: WHITE }) + words(18, 54, ["Pendulum"], 32) + R(14, 68, 162, 100, PALE); const x = (v) => 36 + v * 128, y = (v) => 153 - v * 72; s += P("M34 76V155H170", INK, 3) + P(`M${x(0)} ${y(0)}L${x(1)} ${y(1)}`, JADE, 5); [0.16, 0.33, 0.5, 0.67, 0.84, 1].forEach((v, i) => { s += C(x(v), y(v + [0.05, -0.05, 0.03, -0.04, 0.04, -0.02][i]), 5.6, WHITE, INK, 3); }); return s + lines(18, 184, 154, 4, 10, INK, { para: 9 }); } },
  { is: "a map", w: 268, h: 206, draw: () => { let s = P("M0 0H268V206H0z", INK, 3.6, { fill: WHITE }); for (let k = 6; k > 0; k--) s += P(curve(Array.from({ length: 31 }, (_, i) => { const a = (i / 30) * 6.2832; return [156 + (k * 15.6 + 5 * Math.sin(a * 3 + k * 0.4)) * Math.cos(a), 92 + (k * 13 + 4.6 * Math.cos(a * 2 + 1)) * Math.sin(a)]; }), 1), JADE, k === 3 ? 4 : 2.2, { fill: k === 1 ? MINT : k === 6 ? WASH : "none" }); s += P("M0 150C50 132 56 176 104 182S150 202 160 206", INK, 8) + P("M0 150C50 132 56 176 104 182S150 202 160 206", WHITE, 3.4); s += [[90, 62], [156, 92], [208, 126], [40, 110]].map(([x, y]) => P(`M${x - 7} ${y - 7}l14 14m0-14l-14 14`, INK, 4.4)).join(""); return `<clipPath id="fymap"><path d="M0 0H268V206H0z"/></clipPath><g clip-path="url(#fymap)">${s}</g>` + P("M0 0H268V206H0z", INK, 3.6) + P("M244 190v-30m-8 9l8-11l8 11", INK, 3.4); } },
  { is: "a field notebook", w: 196, h: 224, draw: () => { let s = P("M10 0H196V224H10z", INK, 3.6, { fill: WHITE }); for (let i = 0; i < 13; i++) s += C(24, 14 + i * 16.4, 3.4, INK) + P(`M24 ${f1(14 + i * 16.4)}H4q-6 -7 2 -9`, INK, 2.6); s += P("M112 176C52 152 58 76 112 28C166 76 172 152 112 176z", INK, 3.4, { fill: MINT }) + P("M112 200V40", INK, 3.4); [[56, 15], [82, 29], [108, 36], [132, 32]].forEach(([y, l]) => { s += P(`M112 ${y + 22}L${112 - l} ${y}M112 ${y + 22}L${112 + l} ${y}`, INK, 2.4); }); return s + P("M141 60L151 42M154 124L158 146", INK, 2.4) + P("M150 40h34M152 146h34M40 208h44", INK, 3.4, { op: 0.5 }); } },
];
const firstyear = {
  id: "firstyear", set: "season", name: "First year", tone: "paper", did: "“First year doesn’t count.”", end: "Show them first year.", size: { post: 128, story: 128 },
  alt: "Seven finished pieces from a first year pegged on a washing line: an essay, a lab book, a spreadsheet, a model of a molecule, a pendulum report, a map and a field notebook.",
  draw({ w, from, to }) {
    const rows = [[0, 1, 2, 3], [4, 5, 6]], room = to - from, k = Math.min(1.1, (room - 150) / 460), sag = 22, y0 = from + 52 + (room > 720 ? 14 : 0), y1 = to - 14 - 226 * k - sag - 4, xl = -40, xr = w + 40; let s = "", out = "", n = 0;
    const L = (y, x) => y + sag * 4 * ((x - xl) / (xr - xl)) * (1 - (x - xl) / (xr - xl)), rope = (y) => Array.from({ length: 41 }, (_, i) => { const x = xl + ((xr - xl) * i) / 40; return [x, L(y, x)]; });
    s += P(curve(rope(y0), 1) + curve(rope(y1), 1), INK, 4.4);
    rows.forEach((row, i) => {
      const y = i ? y1 : y0, all = row.reduce((a, q) => a + hung[q].w * k, 0), side = i ? 64 : 44, gap = (w - side * 2 - all) / (row.length - 1); let x = side;
      row.forEach((q) => { const it = hung[q], cw = it.w * k, cx = x + cw / 2, yy = L(y, cx), turn = [-1.6, 1.4, -1, 0, 1.5, -1.2, 1.3][q], peg = (u) => P(`M${f1(u - 7)} -21h14l-2.6 44h-8.8z`, INK, 2.8, { fill: MINT }) + P(`M${f1(u - 7.4)} 2h14.8`, INK, 3); n++;
        out += G(cx, yy, turn, (it.one ? P(`M0 6V${f1(it.hook[1] * k + 12)}`, INK, 2.8) : "") + `<g transform="translate(${f1(it.one ? -it.hook[0] * k : -cw / 2)} ${it.one ? 14 : 7}) scale(${k})">${it.draw()}</g>` + (it.one ? peg(0) : peg(-cw * 0.32) + peg(cw * 0.32))); x += cw + gap; });
    });
    if (n !== 7) throw new Error("firstyear: seven pieces");
    return s + out;
  },
};

module.exports = [name, missing, nan, price, fivejobs, group, january, handin, login, firstyear];
