const { dice, curve, poly, f1, EG } = require("../frame.cjs");
const tag = (x, y, t, anchor = "start", size = 24, op = 1, more = "") => `<text x="${f1(x)}" y="${f1(y)}" text-anchor="${anchor}" style="font-size:${size}px;opacity:${op};${more}">${t}</text>`;
/** A straight arrow after a label, so that the words say which way is more. */
const arrow = (x, y, dx, dy, c) => `<path d="M${f1(x)} ${f1(y)}l${dx} ${dy}m${dx ? "-7 -6l7 6l-7 6" : "-6 7l6-7l6 7"}" fill="none" stroke="${c}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`;
/** Under everything we made up, at full strength: `t` gives the colour. */
const eg = (t, x, y, anchor = "end") => tag(x, y, EG, anchor, 26, 1, `fill:${t.sub}`);
const must = (is, want, what) => { if (is !== want) throw new Error(`${what}: ${is}, should be ${want}`); };
const apart = (pts, least, what) => { for (let i = 0; i < pts.length; i++) for (let j = 0; j < i; j++) { const d = Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]); if (d < least) throw new Error(`${what}: ${j} and ${i} are ${f1(d)} apart`); } };
const range = (n, f) => Array.from({ length: n }, (_, i) => f(i));

// Two hands washing, in line. Every part is a thick stroke in the line's colour with a thinner one in the ground's colour on top, so the parts join without seams.
const bend = (pts) => { const f = (v) => Math.round(v * 10) / 10; let d = `M${f(pts[0][0])} ${f(pts[0][1])}`; for (let i = 1; i < pts.length - 1; i++) { const e = i === pts.length - 2 ? pts[i + 1] : [(pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2]; d += `Q${f(pts[i][0])} ${f(pts[i][1])} ${f(e[0])} ${f(e[1])}`; } if (pts.length === 2) d += `L${f(pts[1][0])} ${f(pts[1][1])}`; return d; };
const hands = function(line, skin, foam, lw = 5) {
  const part = (list) => list.map(([w, ...p]) => `<path d="${bend(p)}" stroke="${line}" stroke-width="${w + lw}"/>`).join("") + list.map(([w, ...p]) => `<path d="${bend(p)}" stroke="${skin}" stroke-width="${w - lw}"/>`).join("");
  const under = [ // the right hand, palm up, its fingers coming out past the left one
    part([[30, [250, 150], [190, 166], [140, 150]]]), part([[31, [262, 128], [190, 136], [128, 116]]]), part([[30, [268, 108], [200, 106], [138, 82]]]),
    part([[74, [790, 474], [640, 330], [520, 215], [440, 150]], [92, [450, 158], [380, 130], [330, 122]], [40, [400, 100], [330, 100], [280, 118]]]),
  ];
  // A finger, then its root wiped clean so that it grows out of the hand.
  const finger = (w, root, ...p) => part([[w, ...p]]) + `<path d="${bend(root)}" stroke="${skin}" stroke-width="${w - lw}"/>`;
  const over = [ // the left hand, its back to us, laid across
    part([[76, [-210, 477], [-60, 330], [60, 212], [140, 160]], [104, [132, 164], [190, 134], [234, 126]]]),
    finger(29, [[226, 156], [262, 166]], [252, 162], [318, 176], [366, 204]), finger(33, [[226, 140], [268, 140]], [256, 139], [340, 146], [402, 176]), finger(34, [[226, 112], [270, 107]], [256, 109], [342, 104], [414, 134]), finger(32, [[216, 92], [262, 81]], [248, 85], [322, 72], [388, 92]),
    finger(34, [[128, 142], [166, 106]], [146, 122], [192, 78], [250, 48]),
  ];
  const nails = [[366, 204, 30], [402, 176, 26], [414, 134, 22], [388, 92, 16]].map(([x, y, a]) => `<path d="M-6-8h6a8 8 0 0 1 0 16h-6" transform="translate(${x} ${y}) rotate(${a})" stroke="${line}" stroke-width="2.6"/>`).join("");
  const knuckles = [[268, 80], [280, 106], [278, 138], [268, 164]].map(([x, y]) => `<path d="M${x - 6} ${y - 6}q8 5 2 13" stroke="${line}" stroke-width="2.6"/>`).join("");
  const froth = [[300, 50, 15], [328, 36, 21], [357, 48, 12], [298, 26, 8], [430, 104, 12], [452, 88, 18], [474, 106, 10], [104, 96, 16], [84, 118, 11], [112, 70, 9], [186, 212, 13], [207, 221, 8], [410, 226, 12], [390, 238, 8]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${foam}" stroke="${line}" stroke-width="3"/><path d="M${x - r * 0.5} ${y - r * 0.1}a${r * 0.5} ${r * 0.5} 0 0 1 ${r * 0.4}-${r * 0.42}" stroke="${line}" stroke-width="2"/>`).join("");
  return `<g fill="none" stroke-linecap="round" stroke-linejoin="round">${under.join("")}${over.join("")}${nails}${knuckles}${froth}</g>`;
};

/* Psychology: forty people, each a thin line between their two scores out of 20, and one thick line from the first average to the second. */
const psychology = {
  id: "psychology", set: "course", name: "Psychology", alt: "Forty thin grey lines, one for each person, from the words they remembered with their phone in the room to the words they remembered with it outside. A thick green line over them runs from an average of 9.2 words up to 11.9.", tone: "paper", did: "You took 40 people’s phones away.", cv: "Good with people", around: ["Word processing", "Teamwork"], end: "Show them all 40.", size: { post: 118, story: 118 },
  draw({ w, from, to, t, story, shape }) {
    const r = dice(40), seen = new Set(), all = [];
    const add = (up) => { for (;;) { const a = Math.round(Math.min(16, Math.max(4, r.n(8.6, 2.6)))), d = up ? 1 + Math.round(Math.abs(r.n(3.4, 2.6))) : -Math.round(Math.abs(r.n(0.8, 1.3))), b = a + d, key = `${a}-${b}`; if (b > 19 || b < 4 || seen.has(key)) continue; seen.add(key); all.push({ a, b, up }); return; } };
    for (let i = 0; i < 31; i++) add(true); for (let i = 0; i < 9; i++) add(false);
    must(all.filter((p) => p.b > p.a).length, 31, "people who rose"); must(all.filter((p) => p.b <= p.a).length, 9, "people who didn't"); must(all.length, 40, "people");
    const lo = 4, hi = 19, y1 = from + (story ? 146 : 122), y0 = to - (story ? 84 : 68), Y = (v) => y0 - ((v - lo) / (hi - lo)) * (y0 - y1), XL = 362, XR = 734, g = 17;
    // People with the same score stand side by side, going outwards; the flattest lines start nearest the middle so that no line runs through somebody else.
    for (const [k, side] of [["a", -1], ["b", 1]]) for (let v = 0; v <= 20; v++) all.filter((p) => p[k] === v).sort((p, q) => Math.abs(p.b - p.a) - Math.abs(q.b - q.a)).forEach((p, i) => { p["x" + k] = (k === "a" ? XL : XR) + side * i * g; });
    apart(all.map((p) => [p.xa, Y(p.a)]), 15, "left dots"); apart(all.map((p) => [p.xb, Y(p.b)]), 15, "right dots");
    const quiet = shape === "a4" ? "#85888e" : "#a3a6ab", dark = "#74777d", z = Math.min(1.1, (Y(4) - Y(5)) / 21.6); let s = "", n = 0;
    for (const p of all) { n++; s += `<path d="M${f1(p.xa)} ${f1(Y(p.a))}L${f1(p.xb)} ${f1(Y(p.b))}" stroke="${quiet}" stroke-width="2"/>`; } must(n, 40, "lines");
    for (const p of [...all].sort((p, q) => q.a - p.a)) s += `<g transform="translate(${f1(p.xa)} ${f1(Y(p.a))}) scale(${f1(z * 100) / 100})" stroke="#fff" stroke-width="4" paint-order="stroke" fill="${dark}"><path d="M-7.6 9.4V7a7.6 7.2 0 0 1 15.2 0V9.4z"/><circle cy="-5" r="4.9"/></g><circle cx="${f1(p.xb)}" cy="${f1(Y(p.b))}" r="${f1(6.6 * z)}" fill="${dark}" stroke="#fff" stroke-width="1.6"/>`;
    const mean = (k) => all.reduce((n, p) => n + p[k], 0) / 40, ma = mean("a"), mb = mean("b"), hy = from + (story ? 80 : 68);
    must(`${ma.toFixed(1)} ${mb.toFixed(1)}`, "9.2 11.9", "the averages in the alt text");
    // The averages, on the people's own scale: the line starts and ends just inside them, so that it covers nobody.
    const ax = XL + 34, bx = XR - 34, line = `M${ax} ${f1(Y(ma))}L${bx} ${f1(Y(mb))}`;
    s += `<g fill="none" stroke-linecap="round"><path d="${line}" stroke="#fff" stroke-width="25"/><path d="${line}" stroke="${t.hot}" stroke-width="14"/></g>${[[ax, ma], [bx, mb]].map(([x, v]) => `<circle cx="${x}" cy="${f1(Y(v))}" r="17" fill="${t.hot}" stroke="#fff" stroke-width="5"/>`).join("")}`;
    const big = (x, v, anchor) => `<text x="${x}" y="${f1(Y(v) + 14)}" text-anchor="${anchor}" style="font:600 88px/1 Bricolage;letter-spacing:-.045em;fill:${t.hot}">${v.toFixed(1)}</text>${tag(x, Y(v) + 48, "words", anchor, 27, 1, "font-weight:600")}${tag(x, Y(v) + 80, "remembered", anchor, 27, 1, "font-weight:600")}`;
    s += big(64, ma, "start") + big(w - 64, mb, "end");
    const phone = (x, y) => `<g transform="translate(${x} ${f1(y)})" fill="none" stroke="${t.fg}" stroke-width="3.4" stroke-linejoin="round" stroke-linecap="round"><rect width="30" height="54" rx="6" fill="#fff"/><path d="M12 6.5h6"/><rect x="6" y="15" width="18" height="11" rx="3" fill="${t.hot}" stroke="none"/></g>`;
    s += phone(64, hy - 36) + tag(110, hy, "Phone in the room", "start", 30) + tag(w - 178, hy, "Phone outside", "end", 30) + `<path d="M${w - 158} ${f1(hy + 18)}h94M${w - 150} ${f1(hy + 18)}v-62h40v62M${w - 119} ${f1(hy - 12)}v5" fill="none" stroke="${t.fg}" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>` + phone(w - 95, hy - 36) + eg(t, w - 64, to - 20) + tag(64, to - 20, "Out of 20 words. Thin: one person. Thick: the average.", "start", 26);
    return s;
  },
};

/* Nursing: 120 washes, each a stream of water as long as it ran, with a line at 20 seconds. */
const nursing = {
  id: "nursing", set: "course", name: "Nursing", alt: "120 streams of water in order of length, one for each hospital visitor's hand wash, with a line at 20 seconds. The 45 that reached it are darker, and two soapy hands wash below.", tone: "mint", did: "You timed 120 hand washes.", cv: "Observation skills", around: ["Basic life support", "Teamwork"], end: "Show them all 120.", size: { post: 128, story: 132 },
  draw({ w, from, to, t, story }) {
    const r = dice(120), secs = range(120, () => 0).map(() => { let v; do v = Math.exp(r.n(Math.log(16.5), 0.46)); while (v < 4 || v > 46); return Math.round(v * 10) / 10; }).sort((a, b) => a - b);
    must(secs.length, 120, "washes"); const got = secs.filter((v) => v >= 20).length;
    must(got, 45, "washes of 20 seconds, as the alt text says"); const top = from + (story ? 92 : 78), px = (to - 26 - top) / 46, x0 = 64, g = (w - 128) / 119; let s = "", drawn = 0;
    secs.forEach((v, i) => { const x = x0 + i * g, hot = v >= 20; drawn++; s += `<path d="M${f1(x)} ${f1(top)}V${f1(top + v * px)}" stroke="${hot ? t.hot : t.mid}" stroke-width="${hot ? 4.6 : 3.6}" stroke-linecap="round"/>`; });
    must(drawn, 120, "streams");
    const y20 = top + 20 * px;
    s += `<path d="M0 ${f1(y20)}H${w}" stroke="${t.fg}" stroke-width="3" stroke-dasharray="3 8"/><path d="M0 ${f1(top - 4)}H${w}" stroke="${t.fg}" stroke-width="9"/>`;
    s += tag(64, y20 - 14, "20 seconds", "start", 28, 1, "font-weight:600") + tag(64, y20 + 50, `${got} of 120 visitors reached it`, "start", 38, 1, "font-weight:600;letter-spacing:-.015em") + tag(64, top - 24, "One stream for each wash", "start", 28) + eg(t, w - 64, top - 24);
    // As large as the room under the words allows; the arms go on down behind the strip.
    const hy = y20 + 62, z = Math.min(0.93, (to - hy) / 250); s += `<clipPath id="basin"><rect width="${w}" height="${f1(to)}"/></clipPath><g clip-path="url(#basin)"><g transform="translate(84 ${f1(hy)}) scale(${f1(z * 100) / 100})">${hands(t.fg, t.bg, "#fff", 4.2 / z)}</g></g>`;
    return s;
  },
};

/* Computer science: forty training runs that failed, each ending in a cross, and the one that worked. */
const training = {
  id: "computer-science", set: "course", name: "Computer science", alt: "Forty faint training curves that stall, crash or collapse, each ending in a small cross, and a forty-first in green that climbs past all of them.", tone: "ink", did: "You broke it 40 times. Then it worked.", cv: "Python", around: ["SQL", "Git"], end: "Show them run 41.", size: { post: 110, story: 110 },
  draw({ w, from, to, t, story, shape }) {
    const r = dice(41), sheet = shape === "a4", x0 = 64, y0 = to - (story ? 72 : 62), y1 = from + (story ? 90 : 66), H = y0 - y1, X = (e) => x0 + e * (w - 128), Y = (a) => y0 - a * H;
    const good = (e) => 0.1 + 0.84 * (1 - Math.exp(-3.6 * e ** 1.5)) , ends = []; let s = "", x = "", n = 0;
    for (const a of [0.25, 0.5, 0.75]) s += `<path d="M${x0} ${f1(Y(a))}H${w}" stroke="${t.hair}" stroke-width="2"/>${tag(w - 64, Y(a) - 10, `${a * 100}%`, "end", 26, 1, `fill:${t.sub}`)}`;
    for (let i = 0; i < 40; i++) {
      const kind = i % 3; let pts, end;
      for (let tries = 0; ; tries++) {
        if (tries > 4000) throw new Error("no room for a cross");
        const e1 = kind === 1 ? r.of(0.07, 0.5) : r.of(0.24, 0.885), cap = r.of(0.16, 0.66), rate = r.of(3, 13), wob = r.of(0.004, 0.014), fall = r.of(0.35, 0.85), left = r.of(0.075, 0.125); let walk = 0;
        pts = range(91, (j) => { const e = (e1 * j) / 90; walk = walk * 0.86 + r.n(0, wob); let a = 0.1 + (cap - 0.1) * (1 - Math.exp(-rate * e)); if (kind === 2 && j / 90 > fall) a = left + (a - left) * Math.exp(-(j / 90 - fall) * 46); return [X(e), Y(Math.max(0.015, a + walk * (kind === 2 && j / 90 > fall ? 0.4 : 1)))]; });
        end = pts[90]; const e = e1; if (ends.every((q) => Math.hypot(q[0] - end[0], q[1] - end[1]) > 27) && end[1] > Y(good(e)) + 34 && end[1] < y0 - 12) break;
      }
      ends.push(end); n++;
      s += `<path d="${poly(pts)}" fill="none" stroke="${t.fg}" stroke-width="${sheet ? 2.3 : 1.9}" stroke-linejoin="round" opacity="${sheet ? ".42" : ".36"}"/>`;
      x += `<path d="M${f1(end[0] - 7)} ${f1(end[1] - 7)}l14 14m0-14l-14 14" stroke="${t.fg}" stroke-width="3.4" stroke-linecap="round"/>`;
    }
    must(n, 40, "runs that broke"); apart(ends, 24, "crosses");
    // The readings as they came, faint, and the smoothed line through them, as a training log shows them.
    let walk = 0; const raw = range(240, (j) => { const e = j / 239; walk = walk * 0.5 + r.n(0, 0.03 * (1 - 0.5 * e)); return [X(e), Y(good(e) + walk)]; }), smooth = range(80, (j) => [X(j / 79), Y(good(j / 79))]), [ex, ey] = smooth[79];
    s += `<path d="${curve(smooth, 0.5)}" fill="none" stroke="${t.bg}" stroke-width="17" opacity=".6"/><path d="${poly(raw)}" fill="none" stroke="${t.hot}" stroke-width="2" opacity=".6"/>`;
    return `${s}${x}<path d="${curve(smooth, 0.5)}" fill="none" stroke="${t.hot}" stroke-width="8" stroke-linecap="round"/><circle cx="${f1(ex)}" cy="${f1(ey)}" r="13" fill="${t.hot}"/>
      <path d="M${x0} ${f1(y1 - 8)}V${y0}H${w}" fill="none" stroke="${t.fg}" stroke-width="3.4"/>${tag(ex, ey - 28, "Run 41", "end", 34, 1, "font-weight:600")}${tag(x0 + 16, y1 + 14, "Validation accuracy", "start", 26)}${tag(x0, y0 + 38, "Epochs", "start", 26)}${eg(t, w - 64, y0 + 38)}`;
  },
};

/* Economics: sixty years, a dot a year, inflation against unemployment, as one thread. Most of it is a knot; six years when both went up are pulled out of it. */
const thread = {
  id: "economics", set: "course", name: "Economics", alt: "A thin line knotted over itself through 60 dots, a dot for each year, with inflation up the side and unemployment along the foot. One heavy stretch is pulled out of the knot: six years in a row when both went up.", tone: "mint", did: "You untangled 60&nbsp;years of inflation.", cv: "Good with spreadsheets", around: ["Team player", "Numerate"], end: "Show them the knot.", size: { post: 118, story: 120 },
  draw({ w, from, to, t, story }) {
    const r = dice(60), x0 = 64, y0 = to - (story ? 72 : 62), y1 = from + (story ? 80 : 54), W = w - 128, H = y0 - y1, P = ([x, y]) => [x0 + x * W, y0 - y * H];
    // Fewer people out of work, prices rise faster; then both turn: small loops, clockwise. In the middle of it six years when both climb, and the long way back down.
    const FIRST = 24, RISE = 6, out = [[0.36, 0.25], [0.425, 0.41], [0.495, 0.56], [0.575, 0.69], [0.66, 0.8], [0.75, 0.88], [0.845, 0.93], [0.925, 0.86], [0.955, 0.72], [0.94, 0.56], [0.89, 0.41], [0.815, 0.29], [0.725, 0.205], [0.63, 0.155]], LAST = 60 - FIRST - out.length;
    const go = (sd) => { const q = dice(sd), at = [], c0 = q.of(0.17, 0.24), p0 = q.of(0.3, 0.42), T = q.of(7.6, 10.4), c1 = q.of(0.24, 0.34), p1 = q.of(0.32, 0.4), T1 = q.of(7.6, 10.4), a1 = q.of(0.45, 0.7) * Math.PI;
      for (let i = 0; i < FIRST; i++) { const u = i / (FIRST - 1), a = 0.93 * Math.PI - ((FIRST - 1 - i) * 2 * Math.PI) / T, A = 0.1 + 0.07 * u; at.push(P([c0 + (0.5 - c0) * u + A * Math.cos(a), p0 + (0.25 - p0) * u - (0.24 - 0.05 * u) * Math.sin(a)])); }
      at.push(...out.map(P));
      for (let i = 0; i < LAST; i++) { const u = i / (LAST - 1), a = a1 + (i * 2 * Math.PI) / T1, k = Math.min(1, i / 5); at.push(P([0.44 + (c1 - 0.44) * k + (0.12 + 0.06 * u) * Math.cos(a), 0.36 + (p1 - 0.36) * k - 0.25 * Math.sin(a)])); }
      return at.map(([x, y], i) => (i >= FIRST && i < FIRST + out.length ? [x, y] : [x + q.n(0, 5), y + q.n(0, 5)])); };
    const pulled = (j) => j >= FIRST && j < FIRST + RISE, fixed = (i) => i >= FIRST && i < FIRST + out.length;
    const inside = (x, y) => x > x0 + 22 && x < w - 24 && y > y0 - 0.665 * H && y < y0 - 18, steps = [0.2, 0.35, 0.5, 0.65, 0.8];
    // How crowded one year is: by other years, and by stretches of the thread it isn't on (the heavy one needs more room).
    const crowd = (q, i) => { let near = 99, over = 99; for (let j = 0; j < 60; j++) { if (j !== i) near = Math.min(near, Math.hypot(q[i][0] - q[j][0], q[i][1] - q[j][1]) - (pulled(j) ? 7 : 0)); if (j < 59 && j !== i && j + 1 !== i) for (const v of steps) over = Math.min(over, Math.hypot(q[i][0] - q[j][0] - (q[j + 1][0] - q[j][0]) * v, q[i][1] - q[j][1] - (q[j + 1][1] - q[j][1]) * v) - (pulled(j) ? 9 : 0)); } return i % 59 ? Math.max(0, 27 - near) + Math.max(0, 18 - over) : 4 * (Math.max(0, 34 - near) + Math.max(0, 34 - over)); };
    const total = (q) => q.reduce((n, _, i) => n + crowd(q, i), 0);
    // The two names stand beside their own year, where the thread leaves room for them.
    const spot = (at, i, len) => { const cloud = range(590, (k) => { const j = Math.min(58, Math.floor(k / 10)), v = k / 10 - j; return [at[j][0] + (at[j + 1][0] - at[j][0]) * v, at[j][1] + (at[j + 1][1] - at[j][1]) * v]; }).filter((_, k) => (i ? k < 584 : k > 5)), [x, y] = at[i]; return [[-20 - len, 9], [20, 9], [-len / 2, 40], [-len / 2, -20]].map(([a, b]) => ({ l: x + a, y: y + b })).find(({ l, y }) => l > x0 + 12 && l + len < w - 30 && y < y0 - 10 && !cloud.some(([p, q]) => p > l - 11 && p < l + len + 11 && q > y - 33 && q < y + 15)); };
    // Of 2,400 such histories, the one whose years lie clearest of each other and of the thread, then a few years moved a little, so that all 60 can be counted.
    const ok = range(2400, (i) => go(60 + i)).filter((q) => q.every(([x, y], i) => fixed(i) || inside(x, y)) && spot(q, 0, 82) && spot(q, 59, 102)); if (!ok.length) throw new Error("no history fits");
    const at = ok.map((q) => [total(q), q]).reduce((a, b) => (b[0] < a[0] ? b : a))[1];
    const start = Math.round(total(at)); let now = total(at); for (let k = 0; k < 12000 && now > 0; k++) { const i = Math.floor(r() * 60), old = at[i]; if (fixed(i) || !crowd(at, i)) continue; at[i] = [old[0] + r.n(0, k % 4 ? 5 : 10), old[1] + r.n(0, k % 4 ? 5 : 10)]; const then = total(at); if (then < now && inside(...at[i]) && spot(at, 0, 82) && spot(at, 59, 102)) now = then; else at[i] = old; }
    if (process.env.TELL) console.log("thread", ok.length, start, now);
    must(at.length, 60, "years"); apart(at, 22, "years");
    for (const [x, y] of at) if (x < x0 + 10 || x > w - 20 || y < y1 - 10 || y > y0 - 10) throw new Error(`a year outside: ${f1(x)} ${f1(y)}`);
    // What the label says, read off the dots: both went up in each of those six years, and in no other six in a row.
    const both = range(59, (i) => at[i + 1][0] > at[i][0] && at[i + 1][1] < at[i][1]), runs = []; both.forEach((v, i) => { if (v) { if (i && both[i - 1]) runs[runs.length - 1][1]++; else runs.push([i, 1]); } });
    const long = runs.filter(([, n]) => n >= RISE); must(long.length, 1, "stretches of six years with both up"); must(long[0].join(), [FIRST, RISE].join(), "the stretch pulled out");
    const piece = (i) => `M${f1(at[i][0])} ${f1(at[i][1])}C${curve(at, 0.5).split("C")[i + 1]}`; let s = ""; // Each stretch passes over what is already there, so the eye can follow the thread.
    for (let i = 0; i < 59; i++) if (!pulled(i)) s += `<path d="${piece(i)}" fill="none" stroke="${t.bg}" stroke-width="12"/><path d="${piece(i)}" fill="none" stroke="${t.mid}" stroke-width="3.2" stroke-linecap="round"/>`;
    s += at.map(([x, y], i) => (i >= FIRST && i <= FIRST + RISE ? "" : `<circle cx="${f1(x)}" cy="${f1(y)}" r="${i % 59 ? 6 : 11}" fill="${i % 59 ? "#fff" : t.mid}" stroke="${t.mid}" stroke-width="2.6"/>`)).join("");
    const heavy = range(RISE, (k) => piece(FIRST + k)).join("");
    s += `<path d="${heavy}" fill="none" stroke="${t.bg}" stroke-width="28"/><path d="${heavy}" fill="none" stroke="${t.hot}" stroke-width="14" stroke-linecap="round"/>${at.slice(FIRST, FIRST + RISE + 1).map(([x, y]) => `<circle cx="${f1(x)}" cy="${f1(y)}" r="11" fill="#fff" stroke="${t.hot}" stroke-width="5"/>`).join("")}`;
    const name = (i, words, len) => { const p = spot(at, i, len); return tag(p.l, p.y, words, "start", 27, 1, "font-weight:600"); }, [lx, ly] = P([0.545, 0.9]);
    return `<path d="M${x0} ${f1(y1 - 6)}V${y0}H${w}" fill="none" stroke="${t.fg}" stroke-width="3.4"/>${s}${name(0, "Year 1", 82)}${name(59, "Year 60", 102)}${tag(lx, ly, "Both went up,", "end", 38, 1, "font-weight:600;letter-spacing:-.015em")}${tag(lx, ly + 43, "six years in a row", "end", 38, 1, "font-weight:600;letter-spacing:-.015em")}${tag(x0 + 16, y1 + 14, "Inflation", "start", 26)}${arrow(x0 + 142, y1 + 15, 0, -20, t.fg)}${tag(x0, y0 + 38, "Unemployment", "start", 26)}${arrow(x0 + 204, y0 + 29, 34, 0, t.fg)}${eg(t, w - 64, y0 + 38)}`;
  },
};

/* History: 300 letters by the month they were sent, and one of July's taken out of its pile. */
const letters = {
  id: "history", set: "course", name: "History", alt: "300 small envelopes stacked by month from January to December 1916, tallest in July with 48. One of July's is drawn large, marked On Active Service, with a field post office postmark of 14 July 1916.", tone: "paper", did: "You read 300 letters from 1916.", cv: "Research skills", around: ["Time management", "Word processing"], end: "Show them July.", size: { post: 122, story: 122 },
  draw({ w, from, to, t, story, shape }) {
    const sheet = shape === "a4", months = [14, 17, 19, 22, 24, 31, 48, 36, 29, 24, 20, 16], n = 3, M = 44, cell = (w - 2 * M) / 12, gap = 12, ew = (cell - gap) / n - 3, eh = ew * (sheet ? 0.79 : 0.72), pitch = eh + (sheet ? 4 : 3.6), base = to - (story ? 60 : 52); must(months.reduce((a, b) => a + b, 0), 300, "letters");
    const small = (x, y, hot) => { const c = hot ? t.hot : t.fg, X = (k) => f1(x + k * ew), Yy = (k) => f1(y + k * eh); return `<path d="M${X(0)} ${Yy(0)}H${X(1)}V${Yy(1)}H${X(0)}z" fill="${hot ? t.hot : "#fff"}" stroke="${c}" stroke-width="1.8" stroke-linejoin="round"/><path d="M${X(0.03)} ${Yy(0.05)}L${X(0.5)} ${Yy(0.58)}L${X(0.97)} ${Yy(0.05)}" fill="none" stroke="${hot ? "#fff" : c}" stroke-width="1.6" stroke-linejoin="round"/>`; };
    let s = "", count = 0, hole;
    months.forEach((m, k) => { const x = M + k * cell + gap / 2 + 1.5; for (let i = 0; i < m; i++) { const ex = x + (i % n) * (ew + 3), ey = base - (Math.floor(i / n) + 1) * pitch; if (k === 6 && i === 45) { hole = [ex, ey]; s += `<rect x="${f1(ex)}" y="${f1(ey)}" width="${f1(ew)}" height="${f1(eh)}" fill="none" stroke="${t.hot}" stroke-width="2" stroke-dasharray="4 3"/>`; } else s += small(ex, ey, k === 6); count++; } s += tag(M + (k + 0.5) * cell, base + 34, "JFMAMJJASOND"[k], "middle", 26, 1, k === 6 ? `font-weight:600;fill:${t.hot}` : ""); });
    // One of July's, taken out of its pile and turned over: its place is left empty, so there are still 300.
    must(count, 300, "letters, with the one taken out"); const low = (k) => base - Math.ceil(months[k] / n) * pitch;
    const r = dice(1916), Z = sheet ? 1.12 : 1, W = 374, H = 226, lx = 62, ly = from + 44, PX = 289, PY = 90;
    for (let k = 0; k < 6; k++) for (const e of [gap / 2, cell - gap / 2]) { const x = M + k * cell + e, a = (-3 * Math.PI) / 180, edge = ly + (107 + (x - lx - 168 * Z) / Z * Math.tan(a) + (H - 107) / Math.cos(a)) * Z; if (M + k * cell + gap / 2 < lx + W * Z + 10 && edge > low(k) - 2) throw new Error(`the big letter covers month ${k + 1}: ${f1(edge)} over ${f1(low(k))}`); }
    // A line of joined-up writing nobody can read: a pen going round and round as it moves along, with some letters tall and some hanging.
    const write = (x, y, words, size) => { let out = "", u = 0; for (const letters of words) { const p = []; for (let i = 0; i < letters; i++) { const kind = r(), up = kind < 0.24 ? 2.2 : 1, down = kind > 0.86 ? 1.1 : 0, wide = r.of(0.62, 0.98) * size, lean = 0.34 * size; for (let k = 0; k < 8; k++) { const a = (k / 8) * 2 * Math.PI, rise = (1 - Math.cos(a)) / 2, dip = down && k > 4 ? Math.sin(((k - 4) / 4) * Math.PI) * down : 0; p.push([x + u + (k / 8) * wide + rise * lean * up - Math.sin(a) * size * 0.26, y + u * 0.01 - rise * size * up + dip * size]); } u += wide; } out += `<path d="${curve(p, 0.5)}"/>`; u += size * 0.95; } return out; };
    s += `<path d="M${f1(hole[0] - 6)} ${f1(hole[1] + eh / 2)}C${f1(hole[0] - 50)} ${f1(hole[1] + 4)} ${f1(lx + W * Z + 60)} ${f1(ly + H * Z * 0.62)} ${f1(lx + W * Z + 14)} ${f1(ly + H * Z * 0.6)}" fill="none" stroke="${t.hot}" stroke-width="3" stroke-dasharray="2 8" stroke-linecap="round"/>`;
    s += `<g transform="translate(${lx} ${f1(ly)}) scale(${Z}) rotate(-3 168 107)"><rect width="${W}" height="${H}" rx="3" fill="${t.wash}" stroke="${t.fg}" stroke-width="4"/>
      <text x="22" y="42" style="font:italic 700 25px 'Liberation Serif',serif">On Active Service</text><path d="M24 50q90 5 176-1" fill="none" stroke="${t.fg}" stroke-width="2.4" stroke-linecap="round"/>
      <path id="rim" d="M${PX} ${PY + 52}a52 52 0 1 1 .1 0" fill="none"/><circle cx="${PX}" cy="${PY}" r="74" fill="none" stroke="${t.fg}" stroke-width="3.4"/><circle cx="${PX}" cy="${PY}" r="45" fill="none" stroke="${t.fg}" stroke-width="2.4"/><text style="font-size:19px;font-weight:600;letter-spacing:.06em" text-anchor="middle"><textPath href="#rim" startOffset="50%">FIELD POST OFFICE</textPath></text>
      <text x="${PX}" y="${PY - 1}" text-anchor="middle" style="font-size:26px;font-weight:600">14 JY</text><text x="${PX}" y="${PY + 26}" text-anchor="middle" style="font-size:26px;font-weight:600">16</text>
      <g fill="none" stroke="${t.fg}" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round">${write(30, 122, [2, 1, 6, 4], 9.6)}${write(52, 158, [3, 8, 5], 9.6)}${write(80, 194, [9, 3], 9.6)}</g></g>`;
    return `${s}<path d="M${M} ${f1(base + 3.5)}H${w - M}" stroke="${t.fg}" stroke-width="3"/>${tag(M + 6 * cell + gap / 2, base - 16 * pitch - 14, `${months[6]} in July`, "start", 34, 1, `font-weight:600;fill:${t.hot}`)}${eg(t, w - 64, from + 58)}`;
  },
};

/* Chemistry: nine proton spectra, 60 MHz, one in front of another. Run nine is ethyl 4-methoxybenzoate, and the small peak every tube has at 7.26 from the solvent. */
const spectra = {
  id: "chemistry", set: "course", name: "Chemistry", alt: "Nine NMR spectra one in front of another. Runs one to eight are crowded with extra peaks; run nine, at the front in green, has a few clean ones.", tone: "ink", did: "You got it on the ninth go.", cv: "Laboratory experience", around: ["Risk assessments", "Teamwork"], end: "Show them run nine.", size: { post: 122, story: 124 },
  draw({ w, from, to, t, story }) {
    const r = dice(9), MHz = 60, x0 = 162, x1 = w - 150, lean9 = 11, hi = 8.7, lo = 0.55, X = (p) => x0 + ((hi - p) / (hi - lo)) * (x1 - x0), rows = { 1: [1], 2: [1, 1], 3: [1, 2, 1], 4: [1, 3, 3, 1] };
    const group = (ppm, size, lines, J = 7.1, lean = 0, half = 0.9) => { const c = rows[lines], sum = c.reduce((a, b) => a + b); return c.map((v, i) => ({ at: ppm - ((i - (lines - 1) / 2) * J) / MHz, h: (size * v) / sum * (1 + lean * (i - (lines - 1) / 2)), half: half / MHz })); };
    const product = (k) => [...group(8.0, 2 * k, 2, 8.8, 0.26), ...group(6.9, 2 * k, 2, 8.8, -0.26), ...group(4.34, 2 * k, 4), ...group(3.84, 3 * k, 1), ...group(1.37, 3 * k, 3), ...group(7.26, 0.13, 1)];
    const mess = () => [...group(8.06, r.of(0.4, 1.6), 2, 8.8, 0.26), ...group(6.95, r.of(0.4, 1.6), 2, 8.8, -0.26), ...group(3.9, r.of(0.5, 1.7), 1), ...group(3.7, r.of(0.4, 1.6), 4), ...group(1.22, r.of(0.6, 2.2), 3), ...group(2.05, r.of(0.2, 1.5), 1), ...group(5.3, r.of(0, 1.4), 1), ...group(r.of(2.3, 3.2), r.of(0.2, 1.1), 1, 0, 0, r.of(1.6, 5)), ...group(r.of(5.6, 6.6), r.of(0.2, 0.8), 2, 7), ...group(r.of(7.2, 7.7), r.of(0.3, 1), 3, 7.4), ...group(r.of(4.6, 5.1), r.of(0.1, 0.7), 1, 0, 0, 3)];
    const front = to - (story ? 80 : 68), back = from + (story ? 190 : 160), step = (front - back) / 8, tall = story ? 104 : 88; let s = "", n = 0;
    for (let i = 1; i <= 9; i++) {
      const last = i === 9, y = back + step * (i - 1) - (last ? 0 : 14), peaks = last ? product(1) : [...product(r.of(0.05, 0.16) + i * 0.035), ...mess()], pts = [];
      for (let x = x0; x <= x1; x += 0.6) { const p = hi - ((x - x0) / (x1 - x0)) * (hi - lo); let v = 0; for (const k of peaks) v += k.h / (1 + ((p - k.at) / k.half) ** 2); pts.push([x + (9 - i) * lean9, y - v * tall + r.n(0, 0.55)]); }
      n++; if (last) s += `<path d="${poly(pts)}" fill="none" stroke="${t.bg}" stroke-width="10" stroke-linejoin="round"/>`; s += `<path d="${poly(pts)}V${f1(y + step + 40)}H${f1(pts[0][0])}z" fill="${t.bg}"/><path d="${poly(pts)}" fill="none" stroke="${last ? t.hot : t.fg}" stroke-width="${last ? 5 : 2}" stroke-linejoin="round" opacity="${last ? 1 : f1(0.42 + i * 0.03)}"/>`;
    }
    must(n, 9, "runs"); let axis = ""; for (const p of [8, 7, 6, 5, 4, 3, 2, 1]) axis += `<path d="M${f1(X(p))} ${f1(front + 14)}v9" stroke="${t.fg}" stroke-width="2.4" opacity=".7"/>${tag(X(p), front + 46, p, "middle", 26, 0.9)}`;
    return `${s}${axis}${tag(X(1) + 36, front + 46, `<tspan style="font:italic 31px 'Liberation Serif',serif">δ</tspan> / ppm`, "start", 26, 0.9)}${eg(t, w - 64, from + (story ? 34 : 16))}${tag(x0 + 8 * lean9 - 16, back - 6, "Run 1", "end", 30)}${tag(x0 - 16, front + 8, "Run 9", "end", 30, 1, `font-weight:600;fill:${t.hot}`)}`;
  },
};

/* Physics: a star's brightness over time, the dip as a planet crosses it, and the star above drawn to the same scale of time. */
const planet = {
  id: "physics", set: "course", name: "Physics", alt: "2,500 dots of a star's brightness over time with a shallow dip in the middle, and above it the star with a small planet crossing its face at three places.", tone: "ink", did: "You found a planet in the noise.", cv: "Analytical", around: ["Python", "Spreadsheets"], end: "Show them the planet.", size: { post: 128, story: 132 },
  draw({ w, from, to, t, story, shape }) {
    const r = dice(2500), k = 0.13, b = 0.28, cx = 524, deep = story ? 64 : 58, sd = deep * 0.38, far = 2.7 * sd, yb = to - 8 - far - deep, top = from + (story ? 60 : 38), R = Math.min(176, (yb - far - 10 - top) / 2), cy = top + (yb - far - 10 - top) / 2;
    // The dip, added up over the planet's face: how bright the star is behind each bit of it (a star is dimmer towards its edge).
    const light = (z) => { if (z >= 1) return 0; const m = 1 - Math.sqrt(1 - z * z); return 1 - 0.4 * m - 0.25 * m * m; }, bits = []; for (let i = -9.5; i < 10; i++) for (let j = -9.5; j < 10; j++) if (Math.hypot(i, j) < 10) bits.push([(i / 10) * k, (j / 10) * k]);
    const table = range(w + 1, (x) => (Math.abs(x - cx) > R * 1.3 ? 0 : bits.reduce((n, [p, q]) => n + light(Math.hypot((x - cx) / R + p, q - b)), 0) / bits.length)), dip = (x) => table[Math.min(w, Math.max(0, Math.round(x)))];
    const noise = () => { let v; do v = r.n(0, sd); while (Math.abs(v) > far); return v; };
    let s = "", n = 0; for (let i = 0; i < 2500; i++) { const x = (w * (i + r())) / 2500, y = yb + dip(x) * deep + noise(); n++; s += `<circle cx="${f1(x)}" cy="${f1(y)}" r="1.9"/>`; } must(n, 2500, "readings");
    const fit = range(361, (i) => [(i * w) / 360, yb + dip((i * w) / 360) * deep]), py = cy - b * R, reach = R * Math.sqrt(1 - b * b);
    // A star is dimmer towards its edge: a few lines crowding there, and none in the middle, so that they read as its shade and not as paths round it.
    const star = [1, 0.978, 0.94, 0.885].map((u, i) => `<circle cx="${cx}" cy="${f1(cy)}" r="${f1(R * u)}" fill="none" stroke="${t.fg}" stroke-width="${i ? 2 : 3}" opacity="${[0.9, 0.5, 0.32, 0.2][i]}"/>`).join("");
    const sy = cy + R * 0.4, spots = [cx - reach, cx, cx + reach].map((x, i) => `<path d="M${f1(x)} ${f1(py)}${i === 1 ? `V${f1(sy - 32)}M${f1(x)} ${f1(sy + 14)}` : ""}V${f1(yb + dip(x) * deep)}" stroke="${t.fg}" stroke-width="1.8" stroke-dasharray="2 7" opacity=".7"/><circle cx="${f1(x)}" cy="${f1(py)}" r="${f1(R * k)}" fill="${i === 1 ? t.hot : t.bg}" stroke="${t.hot}" stroke-width="3.4"/>`).join("");
    return `<circle cx="${cx}" cy="${cy}" r="${R}" fill="${t.fg}" opacity="${shape === "a4" ? 0.07 : 0.12}"/>${star}<path d="M${f1(cx - reach - R * 0.62)} ${f1(py)}H${f1(cx + reach)}" stroke="${t.hot}" stroke-width="2.4" stroke-dasharray="2 8" stroke-linecap="round"/><g fill="${t.fg}" opacity=".5">${s}</g><path d="${poly(fit)}" fill="none" stroke="${t.bg}" stroke-width="13" opacity=".6"/><path d="${poly(fit)}" fill="none" stroke="${t.hot}" stroke-width="6.5" stroke-linejoin="round"/>${spots}${tag(cx + reach + R * k + 20, py + 8, "the planet, passing", "start", 30, 1, `fill:${t.hot}`)}${tag(cx, sy, "the star", "middle", 30)}${tag(64, to - 20, "Brightness over time", "start", 26)}${eg(t, w - 64, to - 20)}`;
  },
};

module.exports = [psychology, nursing, training, thread, letters, spectra, planet];
