const { dice, curve, poly, f1, EG } = require("../frame.cjs");
const tag = (x, y, t, anchor = "start", size = 24, more = "") => `<text x="${f1(x)}" y="${f1(y)}" text-anchor="${anchor}" style="font-size:${size}px;${more}">${t}</text>`;
const eg = (x, y, t, anchor = "end") => tag(x, y, EG, anchor, 26, `fill:${t.sub}`);
const line = (d, c, w, more = "") => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" ${more}/>`;
const must = (what, n, want) => { if (n !== want) throw new Error(`${what}: ${n}, not ${want}`); };
const bez = (a, b, c, d, n = 24) => Array.from({ length: n + 1 }, (_, i) => { const u = i / n, v = 1 - u; return [0, 1].map((k) => v ** 3 * a[k] + 3 * v * v * u * b[k] + 3 * v * u * u * c[k] + u ** 3 * d[k]); });

/* Business and marketing: two hundred people, standing where their answer puts them. */
const ANSWERS = [["size sold out", 23], ["just looking", 41], ["had to make an account", 52], ["delivery cost", 84]];
// One shopper, feet at 0,0, about a hundred high. `full` is a coat filled in; the others are drawn in line.
function shopper(r, c, bg, full) {
  const hem = -r.of(26, 48), sh = r.of(11.5, 14), flare = r.of(12, 18.5), puffy = r() < 0.2, kind = Math.floor(r() * 7), bag = r(), side = r() < 0.5 ? 1 : -1, sw = 3.1, inner = full ? bg : c; let s = "";
  const gap = r.of(4, 6.5);
  s += `<path d="M${-gap} ${f1(hem - 4)}V-3M${gap} ${f1(hem - 4)}V-3" stroke="${c}" stroke-width="6.4"/><path d="M${-gap - 5} -1.6H${-gap + 2.6}M${gap - 2.6} -1.6H${gap + 5}" stroke="${c}" stroke-width="4.6" stroke-linecap="round"/>`;
  if (bag > 0.8) s += `<path d="M${side * 9} -72h${side * 10}q${side * 4} 14 ${side * 2} 26h${side * -12}z" fill="${c}" stroke="${bg}" stroke-width="2"/>`; // a rucksack, seen past the shoulder
  const coat = `M-5.5 -83C${f1(-sh)} -81 ${f1(-sh - 2)} -76 ${f1(-sh - 2.6)} -64L${f1(-flare)} ${f1(hem)}Q0 ${f1(hem + 4)} ${f1(flare)} ${f1(hem)}L${f1(sh + 2.6)} -64C${f1(sh + 2)} -76 ${f1(sh)} -81 5.5 -83z`;
  s += `<path d="${coat}" fill="${full ? c : bg}" stroke="${full ? bg : c}" stroke-width="${full ? 2.6 : sw}" stroke-linejoin="round"/>`;
  s += `<path d="M${f1(-sh + 3)} -70L${f1(-sh + 1)} ${f1(Math.min(hem - 5, -46))}M${f1(sh - 3)} -70L${f1(sh - 1)} ${f1(Math.min(hem - 5, -46))}" stroke="${inner}" stroke-width="1.9" fill="none" stroke-linecap="round"/>`;
  if (puffy) for (let y = -72; y < hem - 5; y += 8.5) s += `<path d="M${f1(-sh + 3)} ${f1(y)}Q0 ${f1(y + 3.4)} ${f1(sh - 3)} ${f1(y)}" stroke="${inner}" stroke-width="1.9" fill="none"/>`;
  else s += `<path d="M0 -79V${f1(hem + 1)}M-5 -82L0 -72L5 -82" stroke="${inner}" stroke-width="1.9" fill="none" stroke-linejoin="round"/>`;
  // The head: seven ways to wear it.
  const face = `<circle cy="-91" r="8.2" fill="${bg}" stroke="${c}" stroke-width="2.8"/>`;
  if (kind === 1) s += `<path d="M-9.6 -92Q-12 -78 -8 -74H8Q12 -78 9.6 -92z" fill="${c}"/>`;
  if (kind === 5) s += `<circle cy="-93" r="12.4" fill="${c}" stroke="${bg}" stroke-width="1.6"/>`;
  s += face + ["<path d='M-9.4 -91Q-9 -101 0 -101T9.4 -91Q4 -96 -2 -95.500T-9.400 -91z'/>", "<path d='M-9.6 -86Q-11 -102 0 -102T9.6 -86Q8 -95 0 -96T-9.600 -86z'/>", "<path d='M-9.4 -92Q-9 -101 0 -101T9.4 -92Q0 -97 -9.4 -92z'/><circle cy='-104.500' r='4.600'/>", "<path d='M-10.4 -92Q-10 -105 0 -105T10.4 -92Q0 -95.500 -10.4 -92z'/>", "<path d='M-9.6 -88Q-12 -103 1 -102T9.6 -90Q3 -93 1 -97Q-4 -91 -9.6 -88z'/>", "", "<path fill-rule='evenodd' d='M0 -103Q12 -102 11 -86Q9 -78 0 -78T-11 -86Q-12 -102 0 -103zM0 -98Q-6.500 -98 -6.500 -90T0 -83T6.500 -90T0 -98z'/>"][kind].replaceAll("'", '"').replaceAll("<path", `<path fill="${c}"`).replaceAll("<circle", `<circle fill="${c}"`);
  // Nobody carries a shopping bag: these are the ones who bought nothing.
  if (bag >= 0.17 && bag < 0.32) s += `<path d="M${f1(-side * 8)} -80L${f1(side * (sh + 1))} -52" stroke="${full ? bg : c}" stroke-width="2.400"/><rect x="${f1(side * (sh + 1) - 6.5)}" y="-54" width="13" height="12" rx="2.500" fill="${full ? bg : c}" stroke="${c}" stroke-width="2.400"/>`;
  else if (bag >= 0.32 && bag < 0.4) s += `<path d="M-8 -82Q0 -76 8 -82M4 -79l2.500 15" stroke="${full ? bg : c}" stroke-width="5" fill="none" stroke-linecap="round"/>`;
  return s;
}
const shoppers = {
  id: "business", set: "course", name: "Business and marketing", alt: "Two hundred small shoppers standing in four crowds by why they left: delivery cost 84, had to make an account 52, just looking 41, size sold out 23.", tone: "mint", did: "You asked 200 shoppers why they left.", cv: "Communication skills", around: ["Presentations", "Social media"], end: "Show them what they said.", size: { post: 104, story: 104 },
  draw({ w, from, to, t }) {
    const r = dice(200), wide = [146, 196, 222, 336], roomy = to - from > 600, floor = to - (roomy ? 40 : 26), gapX = (w - 96 - wide.reduce((a, b) => a + b, 0)) / 3, dy = roomy ? 37 : 30.5, tall = roomy ? 85 : 73, heights = []; let s = "", x0 = 48, all = 0;
    must("answers", ANSWERS.reduce((a, b) => a + b[1], 0), 200);
    ANSWERS.forEach(([answer, n], k) => {
      const W = wide[k], cx = x0 + W / 2, dx = 32, H = (n * dx * dy) / (W * 0.87), at = [];
      for (let j = -30; j <= 30; j++) for (let i = -20; i <= 20; i++) { const x = (i + (j & 1 ? 0.5 : 0)) * dx, y = j * dy; at.push([x, y, Math.abs((2 * x) / W) ** 3.2 + Math.abs((2 * y) / H) ** 3.2 + r() * 0.03]); }
      const stand = at.sort((a, b) => a[2] - b[2]).slice(0, n).map(([x, y]) => [cx + x + r.of(-4.2, 4.2), y + r.of(-4, 4)]), low = Math.max(...stand.map((p) => p[1]));
      const people = stand.map(([x, y]) => ({ x, y: y - low + floor, z: (tall / 100) * r.of(0.9, 1.07) })).sort((a, b) => a.y - b.y);
      // Nobody may stand behind anybody: each head has to be clear of everyone nearer.
      people.forEach((a, i) => people.slice(i + 1).forEach((b) => { if (Math.abs(a.x - b.x) < 9 + 9 * b.z && a.y - 91 * a.z > b.y - 100 * b.z) throw new Error(`business: a head is hidden (${answer})`); }));
      people.forEach((p) => { s += `<g class="one" transform="translate(${f1(p.x)} ${f1(p.y)}) scale(${p.z.toFixed(3)})">${shopper(r, k < 3 ? t.mid : t.hot, t.bg, k === 3)}</g>`; }); all += people.length;
      const top = Math.min(...people.map((p) => p.y - 106 * p.z)); heights.push(floor - top); const left = Math.max(100, cx);
      s += `<g style="fill:${t.fg}">${tag(left, top - 16, answer, "middle", 26, "font-weight:600")}${tag(left, top - 51, n, "middle", k < 3 ? 54 : 84, "font-family:Bricolage;font-weight:600;letter-spacing:-.04em")}</g>`;
      x0 += W + gapX;
    });
    must("business", all, 200); if (heights.some((v, i) => i && v < heights[i - 1])) throw new Error("business: a smaller crowd stands taller than a larger one");
    return `${s}${eg(64, from + 34, t, "start")}`;
  },
};

/* Fashion: the front of a bodice, eleven times. Everything in centimetres: x from the centre front out, y from the shoulder down. */
function bodice(o = {}) {
  const p = { neck: 7.4, neckW: 7, sh: 11.6, drop: 4.3, ux: 23.8, uy: 21.4, inn: 16.7, waist: 43, sx: 21.2, sy: 41.8, dx: 9.4, dw: 3, dy: 28.4, by: 24.6, bw: 2.9, bx: 12, bt: 25.9, ...o };
  const S = [p.neckW + p.sh, p.drop], N = [p.neckW, 0], len = Math.hypot(S[0] - N[0], S[1]), q = [-S[1] / len, (S[0] - N[0]) / len], M = [p.inn, p.drop + (p.uy - p.drop) * 0.53], U = [p.ux, p.uy];
  const neck = bez([0, p.neck], [3.7, p.neck], [N[0] + q[0] * 3.6, N[1] + q[1] * 3.6], N), arm = [...bez(S, [S[0] + q[0] * 3.2, S[1] + q[1] * 3.2], [M[0], M[1] - 3.2], M), ...bez(M, [M[0], M[1] + 4.4], [U[0] - 4.4, U[1] + 0.1], U).slice(1)];
  const sideAt = (y) => p.ux + ((p.sx - p.ux) * (y - p.uy)) / (p.sy - p.uy), tip = [p.bx, p.bt], a = [sideAt(p.by), p.by], leg = Math.hypot(a[0] - tip[0], a[1] - tip[1]);
  let b = [sideAt(p.by + p.bw), p.by + p.bw]; { const l = Math.hypot(b[0] - tip[0], b[1] - tip[1]); b = tip.map((v, i) => v + ((b[i] - v) * leg) / l); } // both legs of a dart are one length
  const bp = [(a[0] + b[0]) / 2 + 0.55, (a[1] + b[1]) / 2 + 0.1], hem = (x) => p.waist - (p.waist - p.sy) * (Math.max(0, x) / p.sx) ** 1.5, apex = [p.dx, p.dy], c = [p.dx + p.dw / 2, hem(p.dx + p.dw / 2)], d = [p.dx - p.dw / 2, hem(p.dx - p.dw / 2)]; d[1] = p.dy + Math.sqrt(Math.max(1, (c[0] - p.dx) ** 2 + (c[1] - p.dy) ** 2 - (d[0] - p.dx) ** 2));
  const run = (x1, x2) => Array.from({ length: 9 }, (_, i) => { const x = x1 + ((x2 - x1) * i) / 8; return [x, hem(x)]; });
  const seam = [...neck, S, ...arm.slice(1), a, bp, b, ...run(p.sx, c[0]), [p.dx, hem(p.dx) + 0.42], d, ...run(d[0], 0).slice(1)];
  return { seam, tip, a, b, apex, c, d, S, N, U, M, arm, p, hem };
}
// The cutting line: the seam moved out by its allowance, square at the fold.
function allow(seam, by) {
  const pts = seam.filter((p, i) => !i || Math.hypot(p[0] - seam[i - 1][0], p[1] - seam[i - 1][1]) > 0.02), out = [], n = pts.length, off = (p, q) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]), nx = (q[1] - p[1]) / l, ny = -(q[0] - p[0]) / l; return [[p[0] + nx * by, p[1] + ny * by], [q[0] + nx * by, q[1] + ny * by]]; };
  for (let i = 0; i < n; i++) {
    if (!i) { const e = off(pts[0], pts[1]); out.push([0, e[0][1]]); continue; } if (i === n - 1) { const e = off(pts[i - 1], pts[i]); out.push([0, e[1][1]]); continue; }
    const [a, b] = off(pts[i - 1], pts[i]), [c, d] = off(pts[i], pts[i + 1]), D = (b[0] - a[0]) * (d[1] - c[1]) - (b[1] - a[1]) * (d[0] - c[0]);
    if (Math.abs(D) < 1e-3) { out.push(b); continue; } const u = ((c[0] - a[0]) * (d[1] - c[1]) - (c[1] - a[1]) * (d[0] - c[0])) / D; out.push([a[0] + u * (b[0] - a[0]), a[1] + u * (b[1] - a[1])]);
  }
  return out;
}
const pattern = {
  id: "fashion", set: "course", name: "Fashion and textiles", alt: "The paper pattern for the front of a bodice drawn eleven times, ten in fine grey and the last in green with its darts, notches, grain line and seam allowance.", tone: "paper", did: "You cut the pattern eleven times.", cv: "Creative", around: ["Illustration", "Sewing machine"], end: "Show them the eleventh.", size: { post: 118, story: 126 },
  draw({ w, from, to, t }) {
    const r = dice(11), k = Math.min((to - 28 - from - 30) / 28.6, (w - 304) / 48), base = to - 28 - Math.min(44, (to - 58 - from - 28.6 * k) / 3), X0 = 44, P = ([x, y]) => [X0 + (y + 2) * k, base - x * k], path = (pts, z = "") => poly(pts.map(P)) + z; let old = "", count = 0, firstHem = 0;
    for (let i = 1; i <= 10; i++) {
      const f = ((11 - i) / 10) * 1.35, j = (m) => r.of(-m, m), b = bodice({ neck: 7.4 - 2.9 * f + j(0.1), neckW: 7 - 0.9 * f + j(0.06), sh: 11.6 + 2 * f + j(0.12), drop: 4.3 - 1.5 * f + j(0.1), ux: 23.8 + 2.1 * f + j(0.1), uy: 21.4 - 2.2 * f + j(0.25), inn: 16.7 + 1.9 * f + j(0.15), waist: 43 + 3.8 * f + j(0.1), sx: 21.2 + 2.6 * f + j(0.16), sy: 41.8 + 3.8 * f + j(0.12), dx: 9.4 + 1.8 * f + j(0.2), dw: 3 - 1.1 * f, dy: 28.4 - 1.6 * f + j(0.3), by: 24.6 - 1.8 * f + j(0.2), bw: 2.9 - 1.2 * f, bx: 12 + 1.2 * f + j(0.3), bt: 25.9 - 1.4 * f + j(0.2) });
      if (i === 1) firstHem = b.hem(5.2) + 1;
      old += `<g class="one">${line(path(allow(b.seam, 1)), t.fg, 1.7, `opacity=".5" stroke-linejoin="round"`)}${line(path([b.a, b.tip, b.b]) + path([b.c, b.apex, b.d]), t.fg, 1.2, 'opacity=".26"')}</g>`; count++;
    }
    const b = bodice(), cut = allow(b.seam, 1), g = b.p, hot = (d, sw, more = "") => line(d, t.hot, sw, more), dash = 'stroke-dasharray="11 6"'; count++;
    must("fashion", count, 11);
    const notch = (p, q) => { const l = Math.hypot(q[0], q[1]); return hot(path([[p[0] + q[0] / l, p[1] + q[1] / l], [p[0] + (q[0] / l) * 0.25, p[1] + (q[1] / l) * 0.25]]), 4); };
    const at = b.arm[31], an = [b.arm[32][1] - b.arm[30][1], -(b.arm[32][0] - b.arm[30][0])], hole = ([x, y]) => { const [a, c] = P([x, y]); return `<circle cx="${f1(a)}" cy="${f1(c)}" r="6" fill="${t.wash}" stroke="${t.hot}" stroke-width="2"/><path d="M${f1(a - 10)} ${f1(c)}h20M${f1(a)} ${f1(c - 10)}v20" stroke="${t.hot}" stroke-width="1.600"/>`; };
    const gl = [P([3.7, 12.5]), P([3.7, 38.5])], y = gl[0][1], fold = [P([0, 13]), P([0, 36])], fy = fold[0][1] - 24;
    const marks = [notch(at, an), notch(b.a, [1, 0.1]), notch(b.b, [1, 0.1]), notch(b.c, [0, 1]), notch(b.d, [0, 1]), notch([b.U[0] + ((g.sx - g.ux) * 14) / 20.4, 35.4], [1, 0.1])].join("");
    const words = `${tag((gl[0][0] + gl[1][0]) / 2, y - 17, "Front bodice, size 12. Cut 1 on the fold", "middle", 24, `fill:${t.hot};font-weight:600`)}`;
    const first = P([5.2, firstHem]), last = P([2.2, b.hem(2.2) + 1]), tx = first[0] + 26;
    return `<path d="${path(cut, "z")}" fill="${t.wash}"/>${old}<g class="one">${hot(path(b.seam), 2.4, `${dash} stroke-linejoin="round"`)}${hot(path([b.a, b.tip, b.b]) + path([b.c, b.apex, b.d]), 2.6, dash)}${hot(path([[(b.a[0] + b.b[0]) / 2, (b.a[1] + b.b[1]) / 2], b.tip]) + path([[g.dx, g.waist], b.apex]), 1.4, 'stroke-dasharray="3 6"')}${hot(path(cut, "z"), 6, 'stroke-linejoin="round"')}${marks}
      ${hole([b.tip[0] + 1.3, b.tip[1]])}${hole([b.apex[0], b.apex[1] + 1.3])}${hot(`M${f1(gl[0][0])} ${f1(y)}H${f1(gl[1][0])}m-15 -8l15 8l-15 8M${f1(gl[0][0] + 15)} ${f1(y - 8)}l-15 8l15 8`, 2.8, 'stroke-linejoin="round" stroke-linecap="round"')}${hot(`M${f1(fold[0][0])} ${f1(base - 9)}V${f1(fy)}H${f1(fold[1][0])}V${f1(base - 9)}M${f1(fold[0][0] - 7)} ${f1(base - 19)}l7 10l7 -10M${f1(fold[1][0] - 7)} ${f1(base - 19)}l7 10l7 -10`, 2.4, 'stroke-linejoin="round" stroke-linecap="round"')}</g>${words}
      ${line(`M${f1(first[0])} ${f1(first[1])}H${f1(tx)}`, t.fg, 1.8)}<circle cx="${f1(first[0])}" cy="${f1(first[1])}" r="4.500" fill="${t.fg}"/>${line(`M${f1(last[0])} ${f1(last[1])}H${f1(tx)}`, t.hot, 2.4)}<circle cx="${f1(last[0])}" cy="${f1(last[1])}" r="7" fill="${t.hot}"/>${tag(tx + 10, first[1] + 9, "First", "start", 26)}${tag(tx + 10, last[1] + 9, "Eleventh", "start", 26, `font-weight:600;fill:${t.hot}`)}`;
  },
};

/* Law: 86 decided cases in order, and an arc from each to the earlier ones it relies on. */
const cases = {
  id: "law", set: "course", name: "Law", alt: "Eighty-six cases as dots along a line in the order they were decided, joined by arcs to the earlier cases they rely on; one case near the start is green, with every arc that leads to it.", tone: "ink", did: "You read 86 cases to find the one that mattered.", cv: "Research and analysis", around: ["Mooting", "Word processing"], end: "Show them the case.", size: { post: 112, story: 122 },
  draw({ w, from, to, t }) {
    const r = dice(86), N = 86, one = 19, y0 = to - 76, x0 = 30, air = 13, g = (w - 60 - 2 * air) / (N - 1), X = (i) => x0 + i * g + (i > one ? 2 * air : i === one ? air : 0), H = y0 - from - 30, links = new Map(), cited = Array(N).fill(0);
    const add = (a, b) => { if (a > b && b >= 0 && !links.has(`${a}-${b}`)) { links.set(`${a}-${b}`, [a, b]); cited[b]++; } };
    for (let a = 1; a < N; a++) {
      if (a > one && (r() < 0.42 || a === N - 1 || a === one + 1)) add(a, one);
      const m = 1 + Math.floor(r() * 3); for (let k = 0; k < m; k++) { let b = a - 1 - Math.floor(r() ** 2.2 * a * 0.9); if (b === one) continue; if (r() < 0.3) for (let q = 0; q < 6; q++) { const c = Math.floor(r() * a); if (c !== one && cited[c] > cited[b]) b = c; } add(a, b); }
    }
    const long = N - 1, arc = ([a, b]) => { const rx = (X(a) - X(b)) / 2, ry = H * ((a - b) / long) ** 0.74; return `M${f1(X(b))} ${f1(y0)}A${f1(rx)} ${f1(ry)} 0 0 1 ${f1(X(a))} ${f1(y0)}`; };
    const all = [...links.values()], to1 = all.filter((l) => l[1] === one), rest = all.filter((l) => l[1] !== one); must("law, arcs to the one", to1.length, cited[one]);
    let dots = "", n = 0; for (let i = 0; i < N; i++) { if (i === one) { n++; continue; } dots += `<circle class="one" cx="${f1(X(i))}" cy="${f1(y0)}" r="4.300" fill="${to1.some((l) => l[0] === i) ? t.hot : t.fg}"/>`; n++; } must("law", n, 86);
    const ox = X(one);
    return `${rest.map((l) => line(arc(l), t.fg, 1.3, 'opacity=".3"')).join("")}${to1.map((l) => line(arc(l), t.hot, 2.4)).join("")}${dots}<circle class="one" cx="${f1(ox)}" cy="${f1(y0)}" r="15" fill="${t.hot}"/>
      ${tag(30, y0 + 44, "Oldest", "start", 24)}${tag(ox, y0 + 48, `${to1.length} later cases rely on this one`, "start", 26, `font-weight:600;fill:${t.hot}`)}${tag(w - 30, y0 + 44, "Newest", "end", 24)}${eg(w - 64, from + 22, t)}`;
  },
};

/* Sport science: 22 sprinters over 60 metres, the quickest at the top, a dot where each was after every second; and over the quickest one's dots the sprinter as they were then. */
// One leg through a stride, as [part of the stride, thigh from the vertical, bend of the knee]. The foot is down from 0 to 0.25.
const STRIDE = [[0, 26, 20], [0.12, 4, 34], [0.25, -24, 14], [0.38, -16, 78], [0.52, 22, 124], [0.68, 66, 100], [0.82, 58, 50], [0.92, 40, 20], [1, 26, 20]];
const legAt = (u) => { const q = ((u % 1) + 1) % 1, i = STRIDE.findIndex((k, j) => STRIDE[j + 1] && q >= k[0] && q <= STRIDE[j + 1][0]), a = STRIDE[i], b = STRIDE[i + 1], v = (q - a[0]) / (b[0] - a[0]), e = v * v * (3 - 2 * v); return [a[1] + (b[1] - a[1]) * e, a[2] + (b[2] - a[2]) * e]; };
// A sprinter about a hundred high, running to the right, lowest foot at y = 0 (or `up` above it in flight), hips over x = 0.
function sprinter(phase, lean, up, c, bg) {
  const rad = Math.PI / 180, go = (q, a, l) => [q[0] + l * Math.sin(a * rad), q[1] + l * Math.cos(a * rad)];
  // A limb: two circles and the straight sides between them.
  const limb = (p, q, a, b) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]), nx = -(q[1] - p[1]) / l, ny = (q[0] - p[0]) / l; return `M${f1(p[0] + nx * a)} ${f1(p[1] + ny * a)}L${f1(q[0] + nx * b)} ${f1(q[1] + ny * b)}A${b} ${b} 0 0 0 ${f1(q[0] - nx * b)} ${f1(q[1] - ny * b)}L${f1(p[0] - nx * a)} ${f1(p[1] - ny * a)}A${a} ${a} 0 0 0 ${f1(p[0] + nx * a)} ${f1(p[1] + ny * a)}z`; };
  const hip = [0, 0], neck = go(hip, 180 - lean, 31), sh = go(hip, 180 - lean, 27), head = go(neck, 180 - lean * 0.8, 9.5);
  const leg = (u) => { const [th, kn] = legAt(u), K = go(hip, th, 25), A = go(K, th - kn, 24), toe = go(A, th - kn + (kn > 60 ? 62 : 72), 9.5); return { K, A, toe, d: limb(hip, K, 6.2, 4) + limb(K, A, 4.2, 2.1) + limb(A, toe, 2.3, 1.6) }; };
  const arm = (u) => { const [th] = legAt(u), a = th > 0 ? -Math.min(74, th * 1.18) : -th * 1.7 + 6, E = go(sh, a, 15.5), H = go(E, a + (a < 0 ? 66 : 98), 14.5); return limb(sh, E, 3.5, 2.6) + limb(E, H, 2.6, 2); };
  const near = leg(phase), far = leg(phase + 0.5), low = Math.max(near.A[1], near.toe[1], far.A[1], far.toe[1]) + 2;
  const part = (d) => `<path d="${d}" fill="${c}" stroke="${bg}" stroke-width="1.800" paint-order="stroke" stroke-linejoin="round"/>`, tail = go(head, 268 - lean * 0.4, 6);
  return `<g transform="translate(0 ${f1(-low - up)})">${part(arm(phase + 0.5))}${part(far.d)}${part(limb(hip, sh, 5.8, 6.6))}${part(near.d)}${part(limb(sh, go(neck, 180 - lean, 3), 3, 2.6))}<circle cx="${f1(head[0])}" cy="${f1(head[1])}" r="6.600" fill="${c}"/><path d="M${f1(tail[0])} ${f1(tail[1])}q-6 -3 -11 2q5 0 11 2z" fill="${c}" stroke="${c}" stroke-width="1.600" stroke-linejoin="round"/>${part(arm(phase))}</g>`;
}
const sprint = {
  id: "sport", set: "course", name: "Sport science", alt: "Twenty-two runs over 60 metres, one line for each sprinter with the quickest at the top and a dot for every second, seven dots on the quickest line with a sprinter in mid-stride over each, and rain falling across it.", tone: "mint", did: "You timed 22 sprinters in the rain.", cv: "Motivated", around: ["First aid", "Teamwork"], end: "Show them the times.", size: { post: 118, story: 118 },
  draw({ w, from, to, t }) {
    const r = dice(22), n = 22, white = t.bg === "#ffffff", wet = white ? "rgb(14 15 18 / .34)" : "#fff", x0 = 64, x1 = w - 64, tall = Math.min(1.35, (to - from) / 486), top = from + 18, y0 = top + 58 + 98 * tall, y1 = to - 52, first = 30, g = (y1 - y0 - first) / (n - 1), m = (x1 - x0) / 60;
    const run = (v, tau, s0) => (sec) => { const u = sec - s0; return u <= 0 ? 0 : v * (u - tau * (1 - Math.exp(-u / tau))); }, over = (f) => { let a = 0; while (f(a) < 60) a += 0.01; return a; };
    const men = Array.from({ length: n }, (_, i) => (i ? run(r.of(8.7, 9.4), r.of(1.18, 1.3), r.of(0.16, 0.22)) : run(9.55, 1.18, 0.16))).map((f) => ({ f, time: over(f) })).sort((a, b) => a.time - b.time), best = men[0];
    must("sport, runners", men.length, 22); if (best.time.toFixed(2) !== "7.63" || men[1].time - best.time < 0.05 || men[21].time > 8.6) throw new Error(`sport: ${best.time.toFixed(2)}, ${men[1].time.toFixed(2)} to ${men[21].time.toFixed(2)} s`);
    let rows = "", dots = "", figures = "", secs = "", n1 = 0;
    men.forEach(({ f }, i) => {
      const y = i ? y0 + first + (i - 0.5) * g : y0 + first / 2, at = []; for (let k = 1; f(k) < 60; k++) at.push(x0 + f(k) * m);
      rows += line(`M${x0} ${f1(y)}H${x1}`, i ? t.mid : t.hot, i ? 1.2 : 5, i ? 'opacity=".45"' : "");
      dots += at.map((x) => `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(i ? Math.min(5.4, g * 0.41) : 9.5)}" fill="${i ? t.mid : t.hot}"/>`).join("");
      if (!i) at.forEach((x, k) => { n1++; figures += `<g class="one" transform="translate(${f1(x)} ${f1(y0 - 5)}) scale(${tall.toFixed(3)})">${sprinter(...STROBE[k], t.hot, t.bg)}</g>`; secs += tag(x + (k ? 6 : 10) * tall, top + 40, k ? k + 1 : "1 s", "middle", 26, "font-weight:600"); });
    });
    must("sport, seconds on the quickest line", n1, 7);
    const label = `60 m in ${best.time.toFixed(2)} s`, words = [[x0, y1 + 8, x1, to], [x1 - 220, top - 34, x1 + 10, top + 8], [x0, top + 14, x1 - 60, top + 48]]; let rain = "";
    for (let i = 0; i < 130; i++) { const l = r.of(34, 96), x = r.of(-10, w + 40), y = r.of(from + 4, to - 20); if (words.some(([a, b, c, d]) => x > a - 6 && x - l * 0.3 < c + 6 && y + l > b - 4 && y < d + 4)) continue; rain += `M${f1(x)} ${f1(y)}l${f1(-l * 0.3)} ${f1(l)}`; }
    return `<rect x="-5" y="${f1(y0)}" width="${w + 10}" height="${f1(y1 - y0)}" fill="${t.wash}"/>${line(rain, wet, 2.4, `stroke-linecap="round" opacity="${white ? 1 : 0.8}"`)}${rows}${line(`M0 ${f1(y0)}H${w}`, white ? t.fg : "#fff", 4)}${line(`M${x0} ${f1(y0)}V${f1(y1)}`, white ? t.fg : "#fff", 6)}${line(`M${x1} ${f1(top + 18)}V${f1(y1)}`, white ? t.fg : "#fff", 6)}${dots}${figures}${secs}
      ${tag(x1, top + 4, label, "end", 30, "font-weight:600")}${tag(x0, y1 + 36, "One line each, a dot every second", "start", 26, "font-weight:600")}${eg(x1, y1 + 36, t)}`;
  },
};
// How the quickest one looks at each second: where in the stride, how far forward they lean, how far off the ground.
const STROBE = [[0.2, 34, 0], [0.31, 24, 3], [0.23, 16, 0], [0.4, 12, 5], [0.25, 9, 0], [0.33, 8, 4], [0.24, 8, 0]];

/* Architecture: a section through a stair. In millimetres: 14 risers of 186, goings of 250, a landing after the seventh. */
const stair = {
  id: "architecture", set: "course", name: "Architecture", alt: "A section through a concrete staircase of 14 risers with a landing halfway, its balusters and green handrail beyond the cut, with its sizes in millimetres, and a person with a drawing tube standing at the bottom.", tone: "paper", did: "You drew one staircase for three weeks.", cv: "CAD (intermediate)", around: ["3D modelling", "Model making"], end: "Show them the stairs.", size: { post: 104, story: 104 }, wide: 996,
  draw({ w, from, to, t }) {
    const r = dice(14), R = 186, G = 250, n = 14, L = 1000, y0 = to - 62, k = Math.min(0.16, (y0 - (from - 92)) / (n * R + 900)), x1 = 962 - 4000 * k, X = (mm) => x1 + mm * k, Y = (mm) => y0 - mm * k, pt = (a, b) => `${f1(X(a))} ${f1(Y(b))}`, path = (pts) => "M" + pts.map((p) => pt(...p)).join("L");
    const riser = Array.from({ length: n }, (_, i) => i * G + (i > 6 ? L - G : 0)), F = 30, left = (-20 - x1) / k, right = (w + 20 - x1) / k, up = n * R, half = 7 * R, slope = R / G, waist = 165 / Math.cos(Math.atan(slope));
    // Concrete: floor slab, the two flights and the landing between them in one piece, the floor above.
    const steps = []; riser.forEach((x, i) => steps.push([x, i * R - F], [x, (i + 1) * R - F]));
    const under1 = (x) => -F - waist + x * slope, under2 = (x) => half - F - waist + (x - riser[7]) * slope, meet = (y, g, x0) => x0 + (y - g(x0)) / slope, sl = 230;
    const top = [[left, -F], ...steps, [right, up - F]], a0 = meet(-F, under1, 0), a1 = meet(half - sl, under1, 0), a2 = meet(half - sl, under2, riser[7]), a3 = meet(up - sl, under2, riser[7]);
    const body = [...top, [right, up - sl], [a3, up - sl], [a2, half - sl], [a1, half - sl], [a0, -F], [right, -F], [right, -sl], [left, -sl]];
    let hatch = ""; for (let x = left - 3400; x < right; x += 62) hatch += `M${pt(x, -300)}L${pt(x + 3400, 3100)}`;
    let grit = ""; for (let i = 0; i < 620; i++) { const x = X(r.of(left, right)), y = Y(r.of(-sl, up)), q = r.of(2.4, 5); grit += r() < 0.4 ? `<path d="M${f1(x)} ${f1(y - q)}l${f1(q)} ${f1(q * 1.6)}h${f1(-2 * q)}z" fill="#fff" stroke="${t.fg}" stroke-width="1.200"/>` : `<circle cx="${f1(x)}" cy="${f1(y)}" r="1.300" fill="${t.fg}"/>`; }
    // Boards on top, each with its nosing 20 mm proud of the riser below.
    const boards = riser.map((x, i) => { const end = i === n - 1 ? right : riser[i + 1], y = (i + 1) * R; return `<path class="one" d="M${pt(x - 22, y)}H${f1(X(end))}V${f1(Y(y - F))}H${f1(X(x - 22))}z" fill="#fff" stroke="${t.fg}" stroke-width="2.200" stroke-linejoin="round"/>`; });
    must("architecture, risers", riser.length, 14); must("architecture, height", up, 2604); must("architecture, goings between the landing and the top", riser.slice(8).filter((x, i) => x - riser[7 + i] === G).length, 6); must("architecture, landing", riser[7] - riser[6], 1000);
    // Beyond the cut: balusters three to a tread, newels, the handrail 900 above the nosings.
    const rail = (x) => (x < -G ? 0 : x < riser[6] ? (x + G) * slope : x < riser[7] - G ? half : x < riser[13] ? half + (x - riser[7] + G) * slope : up) + 900, floorAt = (x) => riser.filter((v) => v - 22 <= x).length * R;
    let bal = ""; const gapB = G / 3; for (let x = -G - 40; x < right; x += gapB) bal += `M${pt(x, floorAt(x))}V${f1(Y(rail(x) - 10))}`;
    const newel = (x) => `<path d="M${pt(x - 32, floorAt(x))}V${f1(Y(Math.min(rail(x - 32), rail(x + 32)) - 25))}H${f1(X(x + 32))}V${f1(Y(floorAt(x)))}" fill="#fff" stroke="${t.fg}" stroke-width="1.800"/>`;
    const hand = [[-G - 330, 900], [-G, 900], [riser[6], half + 900], [riser[7] - G, half + 900], [riser[13], up + 900], [right, up + 900]];
    // The dimension: a slash at every riser.
    const dx = 80, slash = (x, y) => `M${f1(x - 7)} ${f1(y + 7)}l14 -14`; let ticks = ""; for (let i = 0; i <= n; i++) ticks += slash(dx, Y(i * R)); must("architecture, slashes", ticks.split("M").length - 1, 15);
        const flat = (a, b, y, words) => `${line(`M${pt(a, y)}H${f1(X(b))}`, t.fg, 1.5)}${line(slash(X(a), Y(y)) + slash(X(b), Y(y)), t.fg, 2.6)}${tag(X((a + b) / 2), Y(y) - 10, words, "middle", 25)}`;
    const level = (x, y, words) => `<path d="M${f1(x)} ${f1(y)}l-9 -14h18z" fill="${t.fg}"/>${line(`M${f1(x - 9)} ${f1(y - 14)}h30`, t.fg, 1.6)}${tag(x + 26, y - 8, words, "start", 25)}`;
    // Somebody at the bottom of it, 1,680 tall, looking up.
    const px = X(-925), z = (1680 * k) / 168, man = `<g transform="translate(${f1(px)} ${f1(y0)}) scale(${z.toFixed(3)})" stroke="${t.fg}" stroke-width="${f1(2 / z)}" stroke-linejoin="round" stroke-linecap="round" fill="#fff"><path d="M-11 -62L-9.500 -5H-1L0 -58L2 -5H10.500L11 -62z"/><path d="M-10 -5Q-15 -3 -17 0H-1V-5zM2 -5V0H18Q16 -3 10.500 -5z" fill="${t.fg}"/><path d="M-7 -142C-17 -140 -21 -135 -22 -122L-25 -84Q-25 -78 -20 -78L-17 -98L-17 -54Q0 -49 17 -54L17 -98L20 -78Q25 -78 25 -84L22 -122C21 -135 17 -140 7 -142z"/><path d="M-17 -98L-15.500 -122M17 -98L15.500 -122M0 -128V-52" fill="none" stroke-width="${f1(1.4 / z)}"/><path d="M-8 -142Q0 -134 8 -142L6 -148H-6z"/><path d="M0 -168C-11 -168 -12 -158 -11 -150Q-10 -144 -7 -143Q0 -140 7 -143Q10 -144 11 -150C12 -158 11 -168 0 -168z" fill="${t.fg}"/><path d="M13 -140L-15 -92" stroke-width="${f1(3 / z)}"/><g transform="rotate(38 0 -106)"><rect x="-5.500" y="-146" width="11" height="74" rx="3" fill="${t.wash}"/><path d="M-5.500 -138h11M-5.500 -80h11"/></g></g>`;
    return `<defs><clipPath id="stairs"><path d="${path(body)}z"/></clipPath></defs>
      ${line(`M0 ${f1(Y(up))}H${f1(X(riser[13]) - 10)}`, t.fg, 1.4, 'stroke-dasharray="16 6 3 6" opacity=".55"')}
      ${line(bal, t.fg, 1.5, 'opacity=".72"')}${newel(-G - 40)}${newel(riser[6] + 60)}${newel(riser[7] - G - 40)}${newel(riser[13] + 60)}
      ${line(path(hand), t.hot, 11, 'stroke-linejoin="round" stroke-linecap="round"')}
      <path d="${path(body)}z" fill="#fff"/><g clip-path="url(#stairs)">${line(hatch, t.fg, 1.1, 'opacity=".5"')}${grit}</g><path d="${path(body)}z" fill="none" stroke="${t.fg}" stroke-width="5" stroke-linejoin="round"/>
      <path d="M${pt(left, 0)}H${f1(X(0))}V${f1(Y(-F))}H${f1(X(left))}z" fill="#fff" stroke="${t.fg}" stroke-width="2.200"/><path d="M${pt(a0 + 45, 0)}H${f1(X(right))}V${f1(Y(-F))}H${f1(X(a0))}z" fill="#fff" stroke="${t.fg}" stroke-width="2.200"/>${boards.join("")}
      ${man}${line(`M${dx} ${f1(Y(-0))}V${f1(Y(up))}`, t.fg, 1.6)}${line(ticks, t.fg, 2.8)}${level(w - 190, y0, "±0.000")}${level(dx + 34, Y(up), `+${(up / 1000).toFixed(3)}`)}${tag(dx + 24, Y(up) + 36, `${n} risers at ${R}`, "start", 26, "font-weight:600")}
      ${flat(riser[6], riser[7], 400, "1000")}${flat(riser[7], riser[13], 400, "6 goings at 250")}${line([riser[6], riser[7], riser[13]].map((x) => `M${f1(X(x))} ${f1(Y(400) - 16)}v28`).join(""), t.fg, 1.2)}`;
  },
};

/* Food science: one recipe, eighteen loaves, a slice of each. */
const LOAVES = [[0.46, 0.05, 0, 26, 1.5], [0.56, 0.1, 0, 14, 3.4], [0.78, 0.3, 0, 40, 5, "cavern"], [0.56, 0.06, 0, 5, 2, "gum"], [0.74, 0.12, 0.42, 44, 5, "fell"], [0.66, 0.2, 0, 60, 3], [0.8, 0.34, 0, 34, 9], [0.62, 0.12, 0.1, 26, 4, "gum"], [0.72, 0.2, 0, 70, 3, "lean"], [0.86, 0.36, 0, 30, 6, "split"], [0.58, 0.08, 0.06, 90, 2], [0.76, 0.26, 0, 46, 6], [0.82, 0.2, 0.14, 40, 8], [0.7, 0.24, 0, 80, 3], [0.84, 0.3, 0, 34, 6, "lean"], [0.8, 0.28, 0, 60, 4.5], [0.88, 0.26, 0, 70, 5], [1, 0.3, 0, 96, 4.6]];
const bread = {
  id: "food", set: "course", name: "Food science", alt: "Eighteen slices of bread in rows, some flat, one collapsed and one with a cavern under its crust; the eighteenth is tall and even, with a thick dark crust.", tone: "mint", did: "You baked the same loaf 18 times.", cv: "Works well under pressure", around: ["Food hygiene level 2", "Teamwork"], end: "Show them the loaf.", size: { post: 118, story: 126 },
  draw({ w, from, to, t, story }) {
    const cols = 6, rows = 3, L = 40, cw = (w - 2 * L) / cols, y0 = from + 10, ch = (to - y0 - 16) / rows, sw = cw - 20, room = Math.min(ch - 40, sw * 1.06); let s = "", n = 0;
    LOAVES.forEach(([hh, dome, sag, holes, size, odd], i) => {
      const r = dice(900 + i), hot = i === 17, cx = L + cw * ((i % cols) + 0.5), base = y0 + ch * (Math.floor(i / cols) + 1) - 34, H = hh * room, W = sw * (hot ? 1 : r.of(0.92, 1)), side = H * (1 - dome), lean = odd === "lean" ? (i % 2 ? -1 : 1) * 0.13 : 0, ov = hh > 0.6 && !sag ? 0.035 : 0.01, pts = [], wob = r.of(0.3, 1.1);
      const put = (x, y) => pts.push([cx + x * W * 0.93, base - y - lean * x * H * (y / H)]);
      for (const [x, y] of [[0, 0], [-0.25, 0], [-0.44, 0], [-0.472, 1.6], [-0.488, 5], [-0.493, 10], [-0.489, side * 0.5], [-0.496, side * 0.86]]) put(x, y);
      for (let a = 0; a <= 26; a++) { const u = (a / 26) * 2 - 1, q = Math.max(0, 1 - Math.abs(u) ** 2.5) ** 0.62; put(u * (0.5 + ov) * (1 - 0.02 * q), side + (H - side) * q - sag * H * Math.exp(-((u / 0.42) ** 2)) + (hot ? 0 : wob * Math.sin(a * 0.9 + i) + 0.6 * wob * Math.sin(a * 1.9 + i * 2)) + (odd === "split" && u > 0.1 && u < 0.55 ? 9 * Math.sin(((u - 0.1) / 0.45) * Math.PI) : 0)); }
      for (const [x, y] of [[0.496, side * 0.86], [0.489, side * 0.5], [0.493, 10], [0.488, 5], [0.472, 1.6], [0.44, 0], [0.25, 0], [0, 0]]) put(x, y);
      const d = curve(pts, 1) + "z", c = hot ? t.hot : t.mid, crust = hot ? 10 : 6.5, edge = (x, y) => { let inside = false, near = 1e9; for (let a = 0, b = pts.length - 1; a < pts.length; b = a++) { const [x1, y1] = pts[a], [x2, y2] = pts[b]; if (y1 > y !== y2 > y && x < ((x2 - x1) * (y - y1)) / (y2 - y1) + x1) inside = !inside; const l = (x2 - x1) ** 2 + (y2 - y1) ** 2 || 1, u = Math.max(0, Math.min(1, ((x - x1) * (x2 - x1) + (y - y1) * (y2 - y1)) / l)); near = Math.min(near, Math.hypot(x - x1 - u * (x2 - x1), y - y1 - u * (y2 - y1))); } return inside ? near : -1; };
      const made = []; let inner = "";
      if (odd === "cavern") { const a = W * 0.34, y = base - side - (H - side) * 0.36; inner += `<path d="${curve([[cx - a, y + 9], [cx - a * 0.7, y - 7], [cx, y - 17], [cx + a * 0.66, y - 9], [cx + a, y + 7], [cx + a * 0.5, y + 13], [cx, y + 9], [cx - a * 0.5, y + 14], [cx - a, y + 9]], 1)}z" fill="${t.bg}" stroke="${c}" stroke-width="2.400"/>`; for (let q = -3; q <= 3; q++) made.push([cx + (q * a) / 3, y, 19]); }
      const low = odd === "gum" ? H * 0.32 : 0; if (low) { inner += `<path d="M${f1(cx - W / 2)} ${f1(base - low)}q${f1(W * 0.25)} -6 ${f1(W * 0.5)} 0t${f1(W * 0.5)} 0V${f1(base)}H${f1(cx - W / 2)}z" fill="${c}" opacity=".32"/>`; }
      for (let a = 0, tries = 0; a < holes && tries < 9000; tries++) { const q = Math.max(1.5, size * (hot ? r.of(0.55, 1.05) : r.of(0.3, 1) ** 1.6 * 1.7)) * (story ? 1.15 : 1), x = r.of(cx - W / 2, cx + W / 2), y = r.of(base - H - 10, base - low); if (edge(x, y) < crust + q + 2.5 || made.some((o) => Math.hypot(o[0] - x, o[1] - y) < o[2] + q + 2)) continue; made.push([x, y, q]); a++; inner += `<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="${f1(q)}" ry="${f1(q * r.of(0.7, 1.05))}" transform="rotate(${f1(r.of(-40, 40))} ${f1(x)} ${f1(y)})" fill="${t.bg}" ${q < 2.4 ? "" : `stroke="${c}" stroke-width="${hot ? 1.5 : 1.7}"`}/>`; }
      if (made.length < holes * 0.55) throw new Error(`food: loaf ${i + 1} has room for ${made.length} holes only`);
      s += `<g class="one"><clipPath id="loaf${i}"><path d="${d}"/></clipPath><path d="${d}" fill="#e3fcf0"/><g clip-path="url(#loaf${i})">${inner}<path d="${d}" fill="none" stroke="${c}" stroke-width="${crust * 2}"/></g></g>${tag(cx, base + 26, i + 1, "middle", hot ? 30 : 24, hot ? "font-weight:600" : `fill:${t.mid};font-weight:600`)}`; n++;
    });
    must("food", n, 18);
    return s;
  },
};

module.exports = [shoppers, pattern, cases, sprint, stair, bread];
