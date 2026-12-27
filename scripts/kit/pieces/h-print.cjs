/* What a student or a society needs on paper and in a lecture room: a notice with strips, the general poster, flyers, a stand-up card, two slides and a newsletter header. */
const { MARK, dice, curve, poly, f1, qr, vars, fit, WHAT, COST, EG, TONES, SAYS } = require("../frame.cjs");
const SERIF = "'Liberation Serif', 'Times New Roman', serif", MINT = "#4fe9b4", JADE = "#00755d", INK = "#0e0f12";
const at = (x, y, z, inner, a = 0) => `<g transform="translate(${f1(x)} ${f1(y)})${a ? ` rotate(${a})` : ""}${z === 1 ? "" : ` scale(${z.toFixed(4)})`}">${inner}</g>`;
const say = (x, y, t, o = {}) => `<text x="${f1(x)}" y="${f1(y)}" text-anchor="${o.a ?? "start"}" style="font:${o.w ?? 500} ${o.s ?? 24}px ${o.f ?? "Inter"};${o.ls ? `letter-spacing:${o.ls};` : ""}fill:${o.c ?? INK};opacity:${o.o ?? 1}">${t}</text>`;
/** A pen: one colour, its ground, and a width that all its lines follow. */
const pen = (c, bg, sw = 2.6) => ({
  c, bg, sw,
  l: (d, w = 1, o = 1, more = "") => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${f1(sw * w)}" stroke-linecap="round" stroke-linejoin="round" opacity="${o}" ${more}/>`,
  b: (d, w = 1, o = 1) => `<path d="${d}" fill="${bg}" stroke="${c}" stroke-width="${f1(sw * w)}" stroke-linecap="round" stroke-linejoin="round" opacity="${o}"/>`,
  f: (d, o = 1) => `<path d="${d}" fill="${c}" opacity="${o}"/>`,
  o: (x, y, r, w = 1, o = 1, fill = "none") => `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(r)}" fill="${fill}" stroke="${c}" stroke-width="${f1(sw * w)}" opacity="${o}"/>`,
  dot: (x, y, r, o = 1) => `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(r)}" fill="${c}" opacity="${o}"/>`,
});
const ring = (n, fn) => Array.from({ length: n + 1 }, (_, i) => fn(i / n));

/** A welly, from (x, y0) down to the ground at b; z = 1 is a boot 128 high. */
const welly = (x, y0, b, z, { bg, line, hot, w = 4.4, sole = line }) => {
  const H = (b - y0) / z, k = H - 128, s = `stroke="${line}" stroke-width="${f1(w / z)}" stroke-linejoin="round" stroke-linecap="round"`;
  return `<g transform="translate(${f1(x)} ${f1(y0)}) scale(${z})">${k > 4 ? `<path d="M-40 0C-40 ${f1(k / 2)} -36 ${f1(k / 2)} -31 ${f1(k)}H31C36 ${f1(k / 2)} 40 ${f1(k / 2)} 40 0z" fill="${bg}" ${s}/>` : ""}
<path d="M-37 ${f1(k)}H37L33 ${f1(H - 52)}C34 ${f1(H - 38)} 52 ${f1(H - 38)} 72 ${f1(H - 30)}Q86 ${f1(H - 22)} 84 ${f1(H - 12)}H-31z" fill="${hot}" ${s}/><path d="M-34 ${f1(H - 12)}H87V${f1(H)}H20l-9 -6H-6V${f1(H)}H-34z" fill="${sole}"/><path d="M-36 ${f1(k + 17)}H36" stroke="${hot === line ? bg : line}" stroke-width="${f1((w * 0.8) / z)}"/></g>`;
};
/** A leg in a wader, from (x, y0) down to the ground at b, the wader's top at `cuff`: all of it that can be in the water is `hot`. z = 1 is a boot 128 high. */
const leg = (x, y0, b, z, { bg, line, hot, w = 4.4, sole = line, cuff = y0 }) => {
  const H = (b - y0) / z, c = Math.max(0, (cuff - y0) / z), k = c + (H - c) * 0.52, n = f1, s = `stroke="${hot === line ? bg : line}" stroke-width="${f1(w / z)}" stroke-linejoin="round" stroke-linecap="round"`, q = `stroke="${line}" stroke-width="${f1(w / z)}" stroke-linejoin="round" stroke-linecap="round"`, in1 = hot === line ? bg : line;
  return `<g transform="translate(${n(x)} ${n(y0)}) scale(${z})">${c > 2 ? `<path d="M-37 0V${n(c + 8)}H37V0z" fill="${bg}" ${q}/>` : ""}
<path d="M-43 ${n(c)}H43C42 ${n(c + (k - c) * 0.6)} 33 ${n(k - 20)} 35 ${n(k)}C38 ${n(k + 40)} 33 ${n(H - 92)} 31 ${n(H - 58)}C33 ${n(H - 40)} 52 ${n(H - 39)} 72 ${n(H - 31)}Q88 ${n(H - 23)} 86 ${n(H - 11)}H-32L-31 ${n(H - 58)}C-34 ${n(H - 92)} -42 ${n(k + 36)} -36 ${n(k)}C-33 ${n(k - 24)} -44 ${n(c + (k - c) * 0.6)} -43 ${n(c)}z" fill="${hot}" ${s}/>
<path d="M-35 ${n(H - 12)}H89V${n(H)}H22l-9 -6H-6V${n(H)}H-35z" fill="${sole}"/><path d="M-41 ${n(c + 15)}H41M-28 ${n(H - 62)}Q-2 ${n(H - 52)} 20 ${n(H - 60)}M-30 ${n(H - 44)}Q-6 ${n(H - 35)} 14 ${n(H - 42)}M35 ${n(k - 4)}Q16 ${n(k + 8)} 2 ${n(k + 4)}" fill="none" stroke="${in1}" stroke-width="${f1((w * 0.7) / z)}" stroke-linecap="round"/></g>`;
};
/** A river's bed from bank to bank, 0 to 1 deep: a steep bank, a shelf, the deep part, a bench of gravel. The shelf and the deep part are level enough to stand on. */
const BED = [[0, 0], [0.07, 0.34], [0.14, 0.66], [0.2, 0.79], [0.29, 0.815], [0.38, 0.83], [0.45, 0.93], [0.52, 0.985], [0.6, 1], [0.67, 0.985], [0.74, 0.85], [0.81, 0.62], [0.88, 0.5], [0.94, 0.3], [1, 0]];
const riverBed = (u) => { u = Math.min(1, Math.max(0, u)); const n = BED.length, i = Math.min(n - 2, BED.findLastIndex(([a]) => a <= u)), [p1, p2] = [BED[i], BED[i + 1]], p0 = BED[i - 1] ?? p1, p3 = BED[i + 2] ?? p2, L = p2[0] - p1[0], f = (u - p1[0]) / L, m1 = ((p2[1] - p0[1]) / (p2[0] - p0[0])) * L, m2 = ((p3[1] - p1[1]) / (p3[0] - p1[0])) * L; return (2 * f ** 3 - 3 * f * f + 1) * p1[1] + (f ** 3 - 2 * f * f + f) * m1 + (3 * f * f - 2 * f ** 3) * p2[1] + (f ** 3 - f * f) * m2; };
/** Where a boot can stand: the highest the ground comes under its sole. `bed(x)` gives the ground's y. */
const stand = (bed, x, z) => Math.min(...Array.from({ length: 21 }, (_, i) => bed(x + z * (-34 + 6 * i))));

/** A pen's cut into a dark shape, thin at both ends: `f(u)` runs from 0 to 1, `w` is its widest. */
const burin = (f, w, c, o = 0.55) => { const n = 28, a = [], b = []; for (let i = 0; i <= n; i++) { const u = i / n, [x, y] = f(u), [p, q] = f(Math.max(0, u - 0.01)), [r, s] = f(Math.min(1, u + 0.01)), L = Math.hypot(r - p, s - q) || 1, k = (w / 2) * Math.sin(Math.PI * u) ** o; a.push([x - ((s - q) / L) * k, y + ((r - p) / L) * k]); b.unshift([x + ((s - q) / L) * k, y - ((r - p) / L) * k]); } return `<path d="${poly(a.concat(b))}z" fill="${c}"/>`; };
const bez = (a, b, c, d) => (u) => { const v = 1 - u, g = [v * v * v, 3 * v * v * u, 3 * v * u * u, u * u * u]; return [0, 1].map((k) => g[0] * a[k] + g[1] * b[k] + g[2] * c[k] + g[3] * d[k]); };
/**
 * A male stag beetle from above, about 360 wide and 480 high round 0, 0, cut as in a wood block: ink with white lines in it, so that a laser prints it cleanly and it can be seen from the far end of a corridor.
 */
function stag(ink, bg) {
  const both = (f) => f(-1) + f(1), m2 = (m) => (d) => d.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, a, b) => `${f1(a * m)} ${b}`), fill = (d, sw = 5) => `<path d="${d}" fill="${ink}" stroke="${bg}" stroke-width="${sw}" stroke-linejoin="round"/>`; let s = "";
  // Six legs, from the hip out: thigh, shin with its thorns, five joints of a foot and two claws.
  const limb = (m, [a, b, c, d], w) => {
    const X = (q) => [q[0] * m, q[1]], tap = (p, q, w0, w1, bulge = 0) => { const L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = [-(q[1] - p[1]) / L, (q[0] - p[0]) / L], M = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], wm = (w0 + w1) / 2 + bulge, at2 = (o, k) => `${f1(o[0] + n[0] * k)} ${f1(o[1] + n[1] * k)}`; return `M${at2(p, w0)}Q${at2(M, wm * 1.25)} ${at2(q, w1)}L${at2(q, -w1)}Q${at2(M, -wm * 1.25)} ${at2(p, -w0)}z`; };
    const A = X(a), B = X(b), C = X(c), D = X(d); let g = fill(tap(A, B, w * 0.8, w * 0.72, w * 0.18), 3);
    const L = Math.hypot(C[0] - B[0], C[1] - B[1]), n = [(-(C[1] - B[1]) / L) * m, ((C[0] - B[0]) / L) * m], T = [(C[0] - B[0]) / L, (C[1] - B[1]) / L], side = c[1] < b[1] ? 1 : -1;
    g += fill(tap(B, C, w * 0.42, w * 0.62), 2.4);
    for (const u of [0.42, 0.62, 0.82, 1]) { const q = [B[0] + (C[0] - B[0]) * u, B[1] + (C[1] - B[1]) * u], k = -side * 1; g += `<path d="${poly([[q[0] - T[0] * 7, q[1] - T[1] * 7], [q[0] + n[0] * k * (u === 1 ? 15 : 13) + T[0] * 5, q[1] + n[1] * k * (u === 1 ? 15 : 13) + T[1] * 5], [q[0] + T[0] * 1, q[1] + T[1] * 1]])}z" fill="${ink}"/>`; }
    for (let i = 0; i < 5; i++) { const at3 = (u) => [C[0] + (D[0] - C[0]) * u + 5 * m * Math.sin(u * Math.PI), C[1] + (D[1] - C[1]) * u], p = at3(i / 5 + 0.03), q = at3((i + 1) / 5 - (i < 4 ? 0.02 : 0)); g += `<path d="${tap(p, q, 1.7, i < 4 ? 3.9 : 2.4)}" fill="${ink}"/>`; }
    const v = [D[0] - C[0], D[1] - C[1]], K = Math.hypot(...v), e = [v[0] / K, v[1] / K], f = [-e[1], e[0]]; for (const k of [-1, 1]) g += `<path d="M${f1(D[0])} ${f1(D[1])}q${f1(e[0] * 6 + f[0] * k * 7)} ${f1(e[1] * 6 + f[1] * k * 7)} ${f1(e[0] * 13 + f[0] * k * 5)} ${f1(e[1] * 13 + f[1] * k * 5)}" fill="none" stroke="${ink}" stroke-width="2.800" stroke-linecap="round"/>`;
    return g + burin((u) => [A[0] + (B[0] - A[0]) * (0.2 + 0.7 * u), A[1] + (B[1] - A[1]) * (0.2 + 0.7 * u) - w * 0.28], 2.6, bg) + burin((u) => [B[0] + (C[0] - B[0]) * (0.12 + 0.76 * u), B[1] + (C[1] - B[1]) * (0.12 + 0.76 * u)], 2, bg);
  };
  s += both((m) => limb(m, [[52, -30], [116, -52], [150, -112], [160, -168]], 13) + limb(m, [[56, 34], [124, 44], [164, 98], [174, 152]], 13) + limb(m, [[50, 66], [118, 112], [150, 172], [161, 222]], 13));
  // Feelers: a long first joint, an elbow, small joints, and a club of four plates.
  s += both((m) => { const q = m2(m), l = (d, w) => `<path d="${q(d)}" fill="none" stroke="${ink}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`; return l("M54 -100L88 -128", 4.6) + l("M88 -128L98 -154", 3.4) + l("M91 -137L103 -134M94 -145L107 -143M97 -153L111 -153M98 -160L112 -164", 4.2); });
  // Jaws like antlers: one great tooth inside, a forked tip, and the small teeth between.
  s += both((m) => fill(m2(m)("M14 -106C32 -118 44 -134 47 -152L26 -161C36 -167 44 -168 50 -167C51 -173 51 -178 50 -183L42 -186L49 -191C47 -199 42 -205 36 -209C28 -207 21 -207 13 -210C21 -213 28 -217 32 -222C30 -229 26 -235 19 -241C46 -239 70 -215 75 -184C79 -154 68 -126 50 -100z"), 4) + burin(((f) => (u) => { const [x, y] = f(u); return [x * m, y]; })(bez([54, -114], [70, -140], [76, -186], [48, -222])), 5.4, bg));
  // Head and shield.
  s += fill("M-20 -112Q0 -104 20 -112L36 -110C52 -114 66 -106 69 -93C71 -80 66 -70 60 -62Q0 -50 -60 -62C-66 -70 -71 -80 -69 -93C-66 -106 -52 -114 -36 -110z");
  s += both((m) => { const g = (a, b, c, d, w) => burin(((f) => (u) => { const [x, y] = f(u); return [x * m, y]; })(bez(a, b, c, d)), w, bg); return g([16, -100], [30, -95], [46, -95], [60, -100], 4.4) + g([12, -90], [28, -85], [46, -84], [62, -88], 3.2) + g([10, -80], [28, -75], [46, -74], [60, -77], 2) + `<ellipse cx="${62 * m}" cy="-93" rx="4.500" ry="6.500" fill="${bg}"/><ellipse cx="${62.5 * m}" cy="-92.500" rx="2.200" ry="3.800" fill="${ink}"/>`; });
  s += fill("M-66 -64Q0 -48 66 -64C80 -52 82 -24 71 -8Q0 8 -71 -8C-82 -24 -80 -52 -66 -64z");
  s += both((m) => [[-51, 5], [-43.5, 4.2], [-36, 3.2], [-28.5, 2.3], [-21, 1.6]].map(([y, w], i) => burin((u) => [m * (8 + (58 - i * 1.5) * u), y - 5.5 * u * u + 1], w, bg)).join(""));
  // Wing cases: the light runs down each, and a line follows its edge.
  s += fill("M-68 -6Q0 10 68 -6C84 40 82 112 62 160C48 190 22 206 0 212C-22 206 -48 190 -62 160C-82 112 -84 40 -68 -6z");
  const edge = bez([68, -4], [86, 60], [80, 176], [6, 210]);
  s += both((m) => Array.from({ length: 9 }, (_, i) => { const k = 0.12 + i * 0.093, w = 1.5 + 4.6 * Math.exp(-(((k - 0.5) / 0.17) ** 2)) + (i === 8 ? 0.8 : 0), a = 0.07 + Math.abs(k - 0.5) * 0.12, b = 0.93 - Math.abs(k - 0.45) * 0.2; return burin((u) => { const [x, y] = edge(a + (b - a) * u); return [m * x * k, y + 6 * (1 - k)]; }, w, bg, 0.75); }).join(""));
  s += `<path d="M0 22V206" stroke="${bg}" stroke-width="3.200"/><path d="M-15 1Q0 5 15 1Q10 17 0 25Q-10 17 -15 1z" fill="${ink}" stroke="${bg}" stroke-width="3.200" stroke-linejoin="round"/>`;
  return s;
}

/* ---- Twenty specimens. Each is drawn in a box 160 wide and 120 high around 0, 0, by one pen. ---- */
const S = {
  river(p) {
    const top = -18, bed = (u) => riverBed(u) * 72, X = (u) => -80 + 160 * u;
    let s = p.l(poly(ring(70, (u) => [X(u), top + bed(u)])), 1.25);
    [0.8, 0.58, 0.36].forEach((k, i) => (s += p.l(poly(ring(60, (u) => [X(0.6 + (u - 0.6) * k), top + (bed(u) * k + 64 * Math.sin(Math.PI * u) ** 0.8 * (1 - k)) * k ** 0.85])), 0.6 + i * 0.12, 0.65 + i * 0.15)));
    
    const g = { bg: p.bg, line: p.c, hot: p.c, w: p.sw * 0.8, cuff: -44 }, ground = (x) => top + bed((x + 80) / 160) - p.sw * 0.4;
    s += [-39, 6].map((x) => leg(x, -56, stand(ground, x, 0.215), 0.215, g)).join("");
    return s + p.l(curve(ring(26, (u) => [X(u), top + 1.7 * Math.sin(u * 47)]), 1), 1.1);
  },
  /* A stag beetle from above: jaws, head, shield, wing cases, six jointed legs. */
  beetle(p) {
    let s = "";
    for (const m of [-1, 1]) {
      const q = (d) => d.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, a, b) => `${f1(a * m)} ${b}`);
      s += p.l(q("M12 -18L32 -30L42 -48M42 -48L47 -53M15 6L41 4L55 18M55 18L62 21M13 24L35 38L38 54M38 54L43 59"), 1.25);
      s += p.b(q("M4 -34C10 -36 17 -42 19 -50C20 -56 16 -60 11 -62C14 -57 14 -53 11 -50L6 -53L8 -47C6 -44 2 -42 1 -39z"), 1);
      s += p.l(q("M14 -34C22 -36 24 -42 30 -44M30 -44L35 -42M31 -45L35 -48M29 -45L31 -51"), 0.8);
    }
    s += p.b("M-15 -36Q0 -44 15 -36L17 -25Q0 -20 -17 -25z") + p.b("M-20 -25Q0 -19 20 -25C25 -18 24 -11 20 -7Q0 -2 -20 -7C-24 -11 -25 -18 -20 -25z");
    s += p.b("M-19 -5Q0 1 19 -5C27 8 25 34 14 48Q6 57 0 58Q-6 57 -14 48C-25 34 -27 8 -19 -5z") + p.l("M0 -1V58", 0.9) + p.l("M-5 -1L0 7L5 -1", 0.8);
    for (const m of [-1, 1]) for (let i = 1; i < 4; i++) s += p.l(`M${m * i * 5.2} 4C${f1(m * i * 6.4)} 18 ${f1(m * i * 6)} 36 ${f1(m * i * 3)} ${50 - i * 3}`, 0.5, 0.8);
    s += p.dot(-11, -32, 1.9) + p.dot(11, -32, 1.9);
    return s;
  },
  /* A beam on two supports, its load, and how far it bent, with the crack where one starts. */
  beam(p) {
    const y = (x) => 24 * (1 - (x / 66) ** 2), up = ring(30, (u) => [-74 + 148 * u, -8 + y(-74 + 148 * u)]), lo = up.map(([a, b]) => [a, b + 15]).reverse();
    let s = p.l("M-74 -8H74", 0.6, 0.75, 'stroke-dasharray="5 5"') + p.b(poly(up.concat(lo)) + "z", 1.1);
    for (const k of [5, 10]) s += p.l(poly(up.map(([a, b]) => [a, b + k])), 0.4, 0.7);
    s += p.b("M-66 9L-78 30H-54z") + p.o(66, 18, 8.6) + p.l("M52 30H80M-84 30H-48", 1.1);
    for (let i = 0; i < 6; i++) s += p.l(`M${-82 + i * 6} 31l-5 7M${54 + i * 5} 31l-5 7`, 0.5, 0.8);
    s += p.b("M-15 -50H15V-34H-15z") + p.l("M-15 -45H15M-15 -39H15", 0.5, 0.7) + p.l("M0 -34V11M-6 3L0 12L6 3", 1.3) + p.l("M0 31L-2 26L2 23L-1 19", 0.9);
    return s + p.l("M30 -8V11M27 -4L30 -8L33 -4M27 7L30 11.500L33 7", 0.6, 0.9);
  },
  button(p) {
    let s = p.o(0, -6, 45, 1.2) + p.o(0, -6, 40, 0.5, 0.8) + p.o(0, -6, 29, 1) + p.o(0, -6, 26, 0.5, 0.6);
    for (let i = 0; i < 64; i++) { const a = (i / 64) * 2 * Math.PI, lit = Math.cos(a - 2.4); if (lit < 0.1) s += p.l(`M${f1(31 * Math.cos(a))} ${f1(-6 + 31 * Math.sin(a))}L${f1((33 - 6 * lit) * Math.cos(a))} ${f1(-6 + (33 - 6 * lit) * Math.sin(a))}`, 0.5, 0.8); }
    for (const [x, y] of [[-8, -14], [8, -14], [-8, 2], [8, 2]]) s += p.o(x, y, 4.6, 0.9);
    s += p.l("M-7 -13L7 1M7 -13L-7 1", 0.8);
    return s + p.l("M-30 50H30V55H-30z", 0.6) + p.f("M-30 50H-10V55H-30zM10 50H30V55H10z");
  },
  proof(p) {
    let s = ""; const n = 8, g = 14.6, x0 = -g * 3.5, y0 = -g * 3.5;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = Math.max(i, n - 1 - j); s += k % 2 ? p.dot(x0 + i * g, y0 + j * g, 5.1) : p.o(x0 + i * g, y0 + j * g, 4.3, 0.7); }
    return s;
  },
  /* A slice, with the crumb a baker would look at. */
  loaf(p) {
    const r = dice(41), out = "M-46 52C-52 52 -54 48 -53 42L-51 -4C-66 -8 -70 -24 -60 -36C-44 -56 44 -56 60 -36C70 -24 66 -8 51 -4L53 42C54 48 52 52 46 52z", ins = (x, y) => (y > -15 ? Math.abs(x) < 43 && y < 43 : (x / 53) ** 2 + ((y + 19) / 22) ** 2 < 1);
    let s = p.b(out, 1.2) + p.l("M-43 46C-46 46 -47 44 -47 40L-45 -8C-58 -12 -62 -22 -54 -32C-40 -48 40 -48 54 -32C62 -22 58 -12 45 -8L47 40C47 44 46 46 43 46z", 0.5, 0.8); const holes = [];
    for (let i = 0; i < 1500 && holes.length < 58; i++) { const x = r.of(-56, 56), y = r.of(-42, 42), a = 1.4 + r() ** 2.6 * 8; if (!ins(x - a - 1, y) || !ins(x + a + 1, y) || !ins(x, y - a - 1) || !ins(x, y + a + 1) || holes.some((h) => Math.hypot(h[0] - x, h[1] - y) < h[2] + a + 1.6)) continue; holes.push([x, y, a]); s += `<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="${f1(a)}" ry="${f1(a * r.of(0.55, 0.9))}" transform="rotate(${f1(r.of(-40, 40))} ${f1(x)} ${f1(y)})" fill="none" stroke="${p.c}" stroke-width="${f1(p.sw * (a > 4 ? 0.7 : 0.5))}" opacity=".9"/>`; }
    return s;
  },
  /* A pipistrelle over its own call: each sweep falls, flattens, and they come faster as it closes in. */
  bat(p) {
    let s = "";
    for (const m of [-1, 1]) {
      const q = (d) => d.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, a, b) => `${f1(a * m)} ${b}`);
      s += p.l(q("M3 -47C10 -47 16 -52 24 -57L30 -55C44 -56 60 -50 74 -32C66 -36 58 -35 53 -28C47 -34 38 -33 33 -25C27 -31 18 -29 13 -21C11 -18 7 -16 4 -18"), 1.1) + p.l(q("M29 -55L53 -29M29 -55L33 -26M29 -55L15 -36L3 -40"), 0.55, 0.8);
      s += p.l(q("M1 -52L4 -60L7 -51L4 -46"), 0.9) + p.dot(m * 2.4, -48.500, 1);
    }
    s += p.l("M-4 -46C-7 -36 -6 -22 0 -16C6 -22 7 -36 4 -46", 1) + p.l("M-1.500 -20L0 -12L1.500 -20", 0.7);
    const x = [-74, -44, -17, 6, 25, 40, 51, 59, 65, 70, 74];
    x.forEach((a, i) => { const w = Math.max(2.4, 15 - i * 1.5), h = 46 - i * 2.4, y = 2 + i * 1; s += p.l(`M${a} ${y}C${f1(a + 1.2)} ${f1(y + h * 0.7)} ${f1(a + w * 0.3)} ${f1(y + h)} ${f1(a + w)} ${f1(y + h)}`, i < 5 ? 1.5 : 1.1); });
    return s + p.l("M-80 57H80", 0.8) + ring(16, (u) => p.l(`M${f1(-80 + 160 * u)} 57v3`, 0.5, 0.8)).join("");
  },
  /* A flight of stairs, drawn as an architect draws one, with its rail. */
  stairs(q0) {
    const p = pen(q0.c, q0.bg, q0.sw / 0.8);
    const iso = (x, y, z) => [(x - y) * 0.866, (x + y) * 0.5 - z], n = 7, d = 11.8, h = 9.4, W = 48, o = [-59, 16]; let s = "";
    const P = (...a) => { const [x, y] = iso(...a); return [x + o[0], y + o[1]]; }, face = (...q) => poly(q.map((a) => P(...a))) + "z";
    // Climbing away to the right: the far steps first.
    for (let i = n - 1; i >= 0; i--) { const x = 0, y = -i * d; s += p.b(face([x, y, i * h], [x + W, y, i * h], [x + W, y, (i + 1) * h], [x, y, (i + 1) * h]), 0.9) + p.b(face([x, y, (i + 1) * h], [x + W, y, (i + 1) * h], [x + W, y - d, (i + 1) * h], [x, y - d, (i + 1) * h]), 0.9) + p.l(poly([P(x, y - 2, (i + 1) * h), P(x + W, y - 2, (i + 1) * h)]), 0.4, 0.6); }
    const side = [[W, 0, 0]]; for (let i = 0; i < n; i++) side.push([W, -i * d, (i + 1) * h], [W, -(i + 1) * d, (i + 1) * h]); side.push([W, -n * d, 0]);
    s += p.b(face(...side), 1); for (let i = 1; i < 15; i++) { const y = -(i * n * d) / 15, z = Math.floor(-y / d + 1) * h; s += p.l(poly([P(W, y, 0), P(W, Math.max(-n * d, y - z * 0.5), Math.min(z, (y + n * d) * 2)*0.98)]), 0.35, 0.7); }
    for (let i = 0; i < n; i++) s += p.l(poly([P(0, -(i + 0.5) * d, (i + 1) * h), P(0, -(i + 0.5) * d, (i + 1) * h + 20)]), 0.6);
    return at(0, 30, 0.8, s + p.l(poly([P(0, 0, h * 0.5 + 20), P(0, -n * d, (n + 0.5) * h + 20)]), 1.4));
  },
  /* The heart's trace on its paper: each square is a fifth of a second, so a beat every 1.07 s, about 56 a minute. */
  heart(p) {
    let s = ""; for (let i = 0; i <= 16; i++) s += p.l(`M${-80 + i * 10} -50V50`, 0.34, 0.6); for (let i = 0; i <= 10; i++) s += p.l(`M-80 ${-50 + i * 10}H80`, 0.34, 0.6);
    const bump = (u, c, w, h) => h * Math.exp(-(((u - c) / w) ** 2)), beat = (u) => bump(u, 0.2, 0.045, 7) + bump(u, 0.62, 0.075, 13), pts = [];
    for (let b = 0; b < 3; b++) { const x0 = -80 + b * 53.33, X = (u) => x0 + u * 53.33; for (let i = 0; i <= 40; i++) { const u = i / 40; if (u > 0.33 && u < 0.45) { if (pts.at(-1)[2] !== b) pts.push([X(0.33), 18, b], [X(0.35), 23, b], [X(0.385), -40, b], [X(0.42), 32, b], [X(0.45), 18, b]); continue; } pts.push([X(u), 18 - beat(u)]); } }
    return s + p.l(poly(pts), 1.5);
  },
  /* An old letter: stamp, postmark, a hand nobody could read at first. */
  letter(p) {
    const r = dice(12); let s = p.b("M-72 -46H72V48H-72z", 1.2), perf = "M42 -38";
    for (let i = 0; i < 6; i++) perf += "q2 3 4 0"; for (let i = 0; i < 7; i++) perf += "q-3 2 0 4"; for (let i = 0; i < 6; i++) perf += "q-2 -3 -4 0"; for (let i = 0; i < 7; i++) perf += "q3 -2 0 -4";
    s += p.b(perf + "z", 0.8) + p.l("M46 -33H62V-15H46z", 0.5, 0.8) + p.l("M51 -17C49 -22 51 -24 51 -27C51 -31 57 -31 57 -27C57 -24 59 -22 57 -17", 0.7) + p.o(28, -22, 14, 0.8) + p.o(28, -22, 9, 0.5) + p.l("M22 -24H34M23 -20H33", 0.6);
    for (let i = 0; i < 4; i++) s += p.l(curve(ring(12, (u) => [42 + 26 * u, -32 + i * 6 + 1.6 * Math.sin(u * 12)]), 1), 0.55, 0.85);
    [[-34, 62], [-26, 54], [-34, 48], [-20, 34]].forEach(([x, w], i) => { const pts = []; for (let a = 0; a < w; a += 2.5) pts.push([x + a + 8 + r.of(-0.8, 0.8), 6 + i * 11 + (Math.round(a / 2.5) % 2 ? -1 : 1) * r.of(0.8, r() < 0.2 ? 6 : 2.8)]); s += p.l(curve(pts, 1.2), 0.75); });
    return at(0, 0, 1, s + p.l("M-72 -46L-66 -51L-40 -49L-12 -52L20 -50L48 -52L72 -46", 0.8), -5);
  },
  maze(p) {
    const r = dice(77), W = 14, H = 10, g = 11, x0 = (-W * g) / 2, y0 = (-H * g) / 2, open = new Set(), seen = new Set(["0,0"]), from = {}, st = [[0, 0]], key = (a, b) => [a, b].sort().join("|");
    while (st.length) { const [x, y] = st.at(-1), c = `${x},${y}`, to = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => [x + a, y + b]).filter(([a, b]) => a >= 0 && b >= 0 && a < W && b < H && !seen.has(`${a},${b}`)); if (!to.length) { st.pop(); continue; } const [a, b] = to[Math.floor(r() * to.length)], k = `${a},${b}`; seen.add(k); from[k] = c; open.add(key(c, k)); st.push([a, b]); }
    let s = ""; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { if (x < W - 1 && !open.has(key(`${x},${y}`, `${x + 1},${y}`))) s += `M${x0 + (x + 1) * g} ${y0 + y * g}v${g}`; if (y < H - 1 && !open.has(key(`${x},${y}`, `${x},${y + 1}`))) s += `M${x0 + x * g} ${y0 + (y + 1) * g}h${g}`; }
    const way = []; for (let k = `${W - 1},${H - 1}`; k; k = from[k]) { const [x, y] = k.split(",").map(Number); way.push([x0 + (x + 0.5) * g, y0 + (y + 0.5) * g]); }
    way.unshift([x0 + W * g + 6, way[0][1]]); way.push([x0 - 6, way.at(-1)[1]]);
    return p.l(`${s}M${x0} ${y0 + g}V${y0 + H * g}H${x0 + W * g}M${x0} ${y0}H${x0 + W * g}V${y0 + (H - 1) * g}`, 0.7, 0.8) + p.l(poly(way), 1.8);
  },
  /* A bodice front: neck, shoulder, armhole, dart, grain line and notches. */
  pattern(p) {
    const out = "M-46 -34C-38 -33 -27 -40 -26 -56L10 -48C6 -28 14 -14 34 -12C36 6 34 26 30 50L6 53L0 20L-8 54L-46 56z";
    let s = p.b(out, 1.2) + p.l("M-41 -29C-31 -30 -22 -39 -21 -50L4 -44C2 -24 12 -9 29 -7C31 8 29 26 26 45M-14 49L-41 51z", 0.55, 0.85, 'stroke-dasharray="4 3.500"');
    s += p.l("M-32 -14V38M-35 -8L-32 -15L-29 -8M-35 32L-32 39L-29 32", 0.8) + p.dot(0, 14, 2) + p.l("M13 -19L6 -17M22 -13L19 -7M33 14L27 14", 0.9);
    // The sleeve that goes into it.
    return at(-13, 0, 1, s + p.b("M44 56L41 2C45 -4 48 -22 58 -22C68 -22 71 -4 76 2L72 56z", 1.2) + p.l("M58 -10V44M55 -4L58 -11L61 -4M55 38L58 45L61 38", 0.8) + p.l("M50 -15L54 -10M66 -15L62 -10", 0.9) + p.l("M45 50L72 50", 0.5, 0.8, 'stroke-dasharray="4 3.500"'));
  },
  /* A planet crossing its star, and the light it takes away. */
  transit(p) {
    const r = dice(9); let s = p.o(0, -22, 36, 1.2) + p.o(0, -22, 31.500, 0.4, 0.6) + p.l("M-76 -14H76", 0.6, 0.8, 'stroke-dasharray="2 5"');
    for (const x of [-60, -36, 36, 60]) s += p.o(x, -14, 6.4, 0.6, 0.8, p.bg); s += p.dot(8, -14, 7.4) + p.l("M66 -19L73 -14L66 -9", 0.8);
    const dip = (x) => { const a = Math.abs(x); return a > 42 ? 0 : a > 28 ? (42 - a) / 14 : 1 + 0.12 * (1 - (a / 28) ** 2); };
    s += p.l(poly(ring(80, (u) => [-78 + 156 * u, 28 + 21 * dip(-78 + 156 * u)])), 1.2); for (let i = 0; i < 40; i++) { const x = -76 + i * 3.9; s += p.dot(x, 28 + 21 * dip(x) + r.n(0, 2.1), 1.2, 0.75); }
    return s + p.l("M-80 59H80", 0.6);
  },
  seats(p) {
    let s = ""; for (let k = 0; k < 6; k++) { const R = 26 + k * 10, m = Math.round((Math.PI * R) / 9.4); for (let i = 0; i <= m; i++) { const a = Math.PI * (i / m), x = -R * Math.cos(a), y = 40 - R * Math.sin(a); if (i / m < 0.53) s += p.dot(x, y, 3.9); else s += p.o(x, y, 3.2, 0.6); } }
    return s + p.l("M-10 40V32H10V40M-14 40H14", 0.9) + p.l("M0 20V-22", 0, 0);
  },
  /* Caffeine, every bond in its place. */
  molecule(p) {
    const R = 25, cx = -17, cy = 2, a = (d) => [cx + R * Math.cos((d * Math.PI) / 180), cy + R * Math.sin((d * Math.PI) / 180)], C5 = a(-30), C4 = a(30), N3 = a(90), C2 = a(150), N1 = a(210), C6 = a(270), e = Math.hypot(C5[0] - C4[0], C5[1] - C4[1]), N7 = [C5[0] + e * 0.951, C5[1] - e * 0.309], N9 = [C4[0] + e * 0.951, C4[1] + e * 0.309], C8 = [C4[0] + e * 1.539, cy];
    const out = (q, d, l = 22) => [q[0] + l * Math.cos((d * Math.PI) / 180), q[1] + l * Math.sin((d * Math.PI) / 180)], O6 = out(C6, 270), O2 = out(C2, 150), M1 = out(N1, 210), M3 = out(N3, 90), M7 = out(N7, -72), bond = (q, w) => p.l(poly([q, w]), 1), two = (q, w, k = 3) => { const L = Math.hypot(w[0] - q[0], w[1] - q[1]), x = (-(w[1] - q[1]) / L) * k, y = ((w[0] - q[0]) / L) * k; return p.l(poly([[q[0] + x, q[1] + y], [w[0] + x, w[1] + y]]), 1) + p.l(poly([[q[0] - x, q[1] - y], [w[0] - x, w[1] - y]]), 1); };
    let s = bond(N1, C2) + bond(C2, N3) + bond(N3, C4) + two(C4, C5, 2.4) + bond(C5, C6) + bond(C6, N1) + bond(C5, N7) + bond(N7, C8) + two(C8, N9, 2.4) + bond(N9, C4) + two(C6, O6, 2.4) + two(C2, O2, 2.4) + bond(N1, M1) + bond(N3, M3) + bond(N7, M7);
    for (const [q, t] of [[N1, "N"], [N3, "N"], [N7, "N"], [N9, "N"], [O6, "O"], [O2, "O"]]) s += `<circle cx="${f1(q[0])}" cy="${f1(q[1])}" r="8.6" fill="${p.bg}"/>` + say(q[0], q[1] + 5.4, t, { a: "middle", s: 15, w: 600, c: p.c });
    return at(0, 0, 1.12, s);
  },
  /* One bar of four beats: two groups of four semiquavers, then a minim. */
  music(p) {
    let s = ""; for (let i = 0; i < 5; i++) s += p.l(`M-80 ${-20 + i * 10}H80`, 0.5, 0.85); s += p.l("M80 -20V20M-80 -20V20", 0.8) + `<text x="-77" y="13" style="font:400 62px FreeSerif;fill:${p.c}">\u{1D11E}</text>`;
    const y = (k) => 20 - k * 5, head = (x, k, o) => `<ellipse cx="${x}" cy="${y(k)}" rx="5.800" ry="4.300" transform="rotate(-22 ${x} ${y(k)})" fill="${o ? p.bg : p.c}" stroke="${p.c}" stroke-width="${o ? f1(p.sw * 0.8) : 0}"/>`;
    const run = (q, up) => { const m = up ? 5.1 : -5.1, e = up ? Math.min(...q.map((n) => y(n[1]))) - 30 : Math.max(...q.map((n) => y(n[1]))) + 30, sl = (q.at(-1)[1] - q[0][1]) * -1.4, top = (x) => e + (sl * (x - q[0][0])) / (q.at(-1)[0] - q[0][0]); return q.map(([x, k]) => head(x, k) + p.l(`M${x + m} ${y(k)}V${f1(top(x))}`, 0.7)).join("") + [0, 7].map((d) => p.f(`M${q[0][0] + m} ${f1(top(q[0][0]) + (up ? d : -d))}L${q.at(-1)[0] + m} ${f1(top(q.at(-1)[0]) + (up ? d : -d))}v${up ? 4 : -4}L${q[0][0] + m} ${f1(top(q[0][0]) + (up ? d : -d) + (up ? 4 : -4))}z`)).join(""); };
    s += run([[-37, 1], [-25, 3], [-13, 2], [-1, 4]], true) + run([[16, 7], [28, 6], [40, 8], [52, 7]], false) + head(68, 5, true) + p.l(`M62.900 ${y(5)}V${y(5) + 32}`, 0.7);
    return s + p.l("M-39 33Q-20 47 2 29", 0.8);
  },
  /* An ammonite: four turns and their ribs. */
  ammonite(p) {
    const T = 8.4 * Math.PI, b = 0.083, R = (th) => 57 * Math.exp(b * (th - T)), k = Math.exp(-b * 2 * Math.PI), P = (th, m = 1) => [-3 + R(th) * m * Math.cos(th - 0.35), 1 + R(th) * m * Math.sin(th - 0.35)]; let s = "";
    s += p.l(poly(ring(500, (u) => P(u * T))), 1.15);
    // Ribs lean forward as they reach the edge, and there are as many to a turn as a hand could draw.
    for (let th = 1.6 * Math.PI, i = 0; th < T - 0.06; i++, th += 0.15 + 0.05 * Math.max(0, 1 - th / T)) s += p.l(curve([[k * 1.05, 0], [0.76, -0.035], [0.9, -0.02], [0.985, 0.05]].map(([m, d]) => P(th + d, m)), 1), R(th) > 30 ? 0.85 : 0.55, 0.95) + (i % 2 && R(th) > 38 ? p.l(curve([[0.8, -0.03], [0.9, 0.045], [0.985, 0.115]].map(([m, d]) => P(th + d, m)), 1), 0.7, 0.95) : "");
    const e = P(T), i = P(T, k); return s + p.b(`M${f1(e[0])} ${f1(e[1])}Q${f1((e[0] + i[0]) / 2 + 9)} ${f1((e[1] + i[1]) / 2 + 12)} ${f1(i[0])} ${f1(i[1])}Q${f1((e[0] + i[0]) / 2 - 3)} ${f1((e[1] + i[1]) / 2 - 7)} ${f1(e[0])} ${f1(e[1])}z`, 1.1);
  },
  /* The star you trace while you can only see your hand in a mirror. */
  mirror(p) {
    const r = dice(31), star = (R, q) => Array.from({ length: 11 }, (_, i) => { const a = (-90 + i * 36) * (Math.PI / 180), m = i % 2 ? R * q : R; return [m * Math.cos(a), 6 + m * Math.sin(a)]; });
    let s = p.l(poly(star(65, 0.47)) + "z", 0.7, 0.75) + p.l(poly(star(43, 0.42)) + "z", 0.7, 0.75); const c = star(54, 0.45), pts = [];
    for (let i = 0; i < 10; i++) for (let j = 0; j < 9; j++) { const u = j / 9, w = (j ? 1 : 0.4) * (i > 1 && i < 6 ? 6.200 : 3); pts.push([c[i][0] + (c[i + 1][0] - c[i][0]) * u + r.of(-w, w), c[i][1] + (c[i + 1][1] - c[i][1]) * u + r.of(-w, w)]); }
    return s + p.l(curve(pts, 1), 1.15) + p.dot(c[0][0], c[0][1], 3.6);
  },
  /* One stride, seven exposures. */
  runner(p) {
    let s = ""; const rad = Math.PI / 180, go = (q, a, l) => [q[0] + l * Math.sin(a * rad), q[1] + l * Math.cos(a * rad)];
    for (let i = 0; i < 7; i++) {
      const f = (i / 6) * 1.0, x = -62 + i * 20.4, hip = [x, 2 + 3 * Math.cos(f * 4 * Math.PI)], neck = go(hip, 180 - 11, 31), hd = go(neck, 180 - 16, 10.500), o = i === 6 ? 1 : 0.5 + i * 0.05, w = i === 6 ? 1.7 : 0.7; let d = "";
      for (const m of [0, 0.5]) { const u = (f + m + 0.1) * 2 * Math.PI, th = 8 + 40 * Math.sin(u), kn = 16 + 84 * Math.max(0, Math.cos(u + 0.35)) ** 1.3, K = go(hip, th, 24), A = go(K, th - kn, 24), F = go(A, th - kn + 82, 8); d += poly([hip, K, A, F]); const au = u + Math.PI, sh = go(neck, -11, 3), E = go(sh, 46 * Math.sin(au), 15), Hn = go(E, 46 * Math.sin(au) + 88, 14); d += poly([sh, E, Hn]); }
      s += p.l(poly([hip, neck]) + d, w, o) + p.o(hd[0], hd[1], 7.2, w, o, i === 6 ? p.c : "none");
    }
    return s + p.l("M-80 56H80", 0.8) + ring(10, (u) => p.l(`M${f1(-80 + 160 * u)} 56v4`, 0.5, 0.8)).join("");
  },
  /* Where the tongue goes for each vowel. */
  vowels(p) {
    const A = [-62, -46], B = [58, -46], C = [58, 44], D = [-8, 44], mix = (q, w, u) => [q[0] + (w[0] - q[0]) * u, q[1] + (w[1] - q[1]) * u]; let s = p.l(poly([A, B, C, D]) + "z", 1);
    for (const u of [1 / 3, 2 / 3]) s += p.l(poly([mix(A, D, u), mix(B, C, u)]), 0.6, 0.85); s += p.l(poly([mix(A, B, 0.5), mix(D, C, 0.5)]), 0.6, 0.85);
    const put = (q, t, side) => { const x = q[0] + (side < 0 ? -11 : 11); s += p.dot(q[0], q[1], 3.2) + `<circle cx="${f1(x)}" cy="${f1(q[1] - 0.5)}" r="8.500" fill="${p.bg}"/>` + say(x, q[1] + 5, t, { a: "middle", s: 18, f: "FreeSerif", w: 600, c: p.c }); };
    put(A, "i", -1); put(mix(A, D, 1 / 3), "e", -1); put(mix(A, D, 2 / 3), "ɛ", -1); put(D, "a", -1); put(B, "u", 1); put(mix(B, C, 1 / 3), "o", 1); put(mix(B, C, 2 / 3), "ɔ", 1); put(C, "ɑ", 1); put(mix(mix(A, D, 0.5), mix(B, C, 0.5), 0.5), "ə", 1);
    return s + p.l("M-5 35C-9 10 2 -14 36 -27M27 -28L36.500 -27.200L32 -19", 1.1);
  },
};
/* What each one is called on a CV. */
const SHEET = [
  ["river", "Teamwork"], ["beetle", "Attention to detail"], ["beam", "Problem solving"], ["button", "Works well outdoors"], ["proof", "Numerate"],
  ["loaf", "Time management"], ["bat", "Good listener"], ["stairs", "Meets deadlines"], ["heart", "Calm under pressure"], ["letter", "Research skills"],
  ["maze", "IT literate"], ["pattern", "Creative"], ["transit", "Data entry"], ["seats", "Communication"], ["molecule", "Lab experience"],
  ["music", "Interests: music"], ["ammonite", "Full driving licence"], ["mirror", "People person"], ["runner", "Team player"], ["vowels", "Good phone manner"],
];

/* ---- One line, drawn right across the page: a river bed, a flight of stairs, a curve over its counts, a loaf, a tremor, and then flat. ---- */
function ribbon({ x = 0, y, segs, t, lw = 7, fine = 2.4, says = "Teamwork", size = 52, seed = 4 }) {
  const r = dice(seed); let d = `M${f1(x - 20)} ${f1(y)}L${f1(x)} ${f1(y)}`, back = "", front = "";
  const thin = (q, w = 1, o = 0.8, more = "") => `<path d="${q}" fill="none" stroke="${t.fg}" stroke-width="${f1(fine * w)}" stroke-linecap="round" stroke-linejoin="round" opacity="${o}" ${more}/>`, line = (ps) => ps.forEach((q) => (d += `L${f1(q[0])} ${f1(q[1])}`));
  for (const [kind, W, H, o = {}] of segs) {
    const X = x, Y = y;
    if (kind === "river") {
      const bed = (u) => (riverBed(u) + 0.012 * Math.sin(u * 61) * Math.sin(Math.PI * u)) * H, w = Y + H * 0.05;
      line(ring(160, (u) => [X + u * W, Y + bed(u)]));
      [0.86, 0.73, 0.6, 0.47, 0.34, 0.21].forEach((k, i) => (back += `<path d="${poly(ring(80, (u) => [X + W * (0.58 + (u - 0.58) * k), w + (bed(u) * k + H * 0.92 * Math.sin(Math.PI * u) ** 0.8 * (1 - k) - H * 0.05) * k ** 0.8]).filter((q) => q[1] >= w))}" fill="none" stroke="${t.hot}" stroke-width="${f1(fine * (0.9 + i * 0.12))}" opacity="${f1(0.4 + i * 0.11)}"/>`));
      for (let i = 1; i < o.n; i++) { const u = i / o.n, D = bed(u); if (D > H * 0.5 && !o.feet.some((q) => X + u * W > X + W * q - 44 * o.z - fine * 3 && X + u * W < X + W * q + 90 * o.z + fine * 3)) back += thin(`M${f1(X + u * W)} ${f1(w - H * 0.05)}V${f1(Y + D)}`, 0.7, 0.6, `stroke-dasharray="${f1(fine * 0.8)} ${f1(fine * 3)}"`) + `<circle cx="${f1(X + u * W)}" cy="${f1(w + (D - H * 0.05) * 0.6)}" r="${f1(fine * 2.5)}" fill="${t.bg}" stroke="${t.fg}" stroke-width="${f1(fine)}"/>`; }
      for (let i = 0; i < o.stones; i++) { const u = r.of(0.03, 0.97), q = r() ** 1.6 * H * 0.26; back += `<ellipse cx="${f1(X + u * W)}" cy="${f1(Y + bed(u) + lw * 1.5 + q)}" rx="${f1(r.of(0.8, 3.6) * fine)}" ry="${f1(r.of(0.7, 2) * fine)}" fill="none" stroke="${t.fg}" stroke-width="${f1(fine * 0.55)}" opacity="${f1(0.6 - (q / H) * 1.7)}"/>`; }
      const z = o.z, ground = (q) => Y + bed((q - X) / W) - lw * 0.45, L = { bg: t.bg, line: t.fg, hot: t.hot === t.fg ? t.bg : t.hot, w: lw * 0.62, cuff: Y - H * 0.28 }; front += o.feet.map((u) => leg(X + W * u, Y - H * 0.42, stand(ground, X + W * u, z), z, L)).join("");
      front += thin(curve(ring(Math.round(W / 13), (u) => [X + W * (0.012 + 0.976 * u), w + fine * 0.9 * Math.sin(u * W * 0.13) * (0.6 + 0.4 * Math.sin(u * 9))]), 1), 1.4, 1);
    }
    if (kind === "stairs") {
      const n = o.n, a = W / n, h = H / n, ps = []; for (let i = 0; i < n; i++) ps.push([X + (i + 1) * a, Y + i * h], [X + (i + 1) * a, Y + (i + 1) * h]); line(ps); y = Y + H;
      const g0 = [X + a * 0.55, Y + h * 1.9], g1 = [X + W - a * 0.95, Y + H + h * 0.4]; back += thin(`M${f1(X + a * 0.55)} ${f1(Y + h * 0.35)}L${f1(g0[0])} ${f1(g0[1])}L${f1(g1[0])} ${f1(g1[1])}H${f1(X + W)}`, 1, 0.9);
      for (let i = 0; i < n * 5 - 3; i++) { const q = (i + 0.6) / (n * 5 - 3), bx = g0[0] + (g1[0] - g0[0]) * q, by = g0[1] + (g1[1] - g0[1]) * q; back += thin(`M${f1(bx)} ${f1(by)}L${f1(bx + a * 0.42)} ${f1(by - h * 0.72)}`, 0.6, 0.55); }
      for (let i = 0; i < n; i++) back += thin(`M${f1(X + (i + 0.5) * a)} ${f1(Y + i * h)}v${f1(-o.rail)}`, 0.9, 0.85); back += thin(`M${f1(X + a * 0.1)} ${f1(Y - o.rail - h * 0.4)}L${f1(X + (n - 0.2) * a)} ${f1(Y + (n - 0.7) * h - o.rail)}q${f1(a * 0.5)} ${f1(h * 0.5)} ${f1(a * 0.42)} ${f1(h * 0.95)}`, 1.8, 1);
    }
    if (kind === "bell") {
      const g = (u) => H * Math.exp(-(((u - 0.5) / 0.175) ** 2) / 1.0), n = o.n, a = W / n; line(ring(90, (u) => [X + u * W, Y - g(u)]));
      for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, k = Math.floor((Math.min(g(u - 0.36 / n), g(u + 0.36 / n)) - lw * 1.2) / a + 0.1); for (let j = 0; j < k; j++) back += `<circle cx="${f1(X + (i + 0.5) * a)}" cy="${f1(Y - lw * 0.9 - (j + 0.5) * a)}" r="${f1(a * 0.35)}" fill="none" stroke="${t.fg}" stroke-width="${f1(fine * 0.9)}" opacity=".85"/>`; }
      back += thin(`M${f1(X + W * 0.06)} ${f1(Y)}H${f1(X + W * 0.94)}`, 1, 0.8);
    }
    if (kind === "loaf") {
      const q = (a, b) => `${f1(X + a * W)} ${f1(Y - b * H)}`; d += `L${q(0.09, 0)}C${q(0.05, 0.02)} ${q(0.05, 0.3)} ${q(0.065, 0.46)}C${q(-0.03, 0.55)} ${q(-0.01, 0.76)} ${q(0.12, 0.88)}C${q(0.32, 1.05)} ${q(0.68, 1.05)} ${q(0.88, 0.88)}C${q(1.01, 0.76)} ${q(1.03, 0.55)} ${q(0.935, 0.46)}C${q(0.95, 0.3)} ${q(0.95, 0.02)} ${q(0.91, 0)}L${q(1, 0)}`;
      const holes = [], ins = (a, b) => (b < 0.5 ? a > 0.12 && a < 0.88 && b > 0.1 : ((a - 0.5) / 0.42) ** 2 + ((b - 0.5) / 0.38) ** 2 < 1);
      for (let i = 0; i < 4000 && holes.length < o.holes; i++) { const a = r(), b = r(), s = (0.008 + r() ** 2.8 * 0.05) * W; if (!ins(a - s / W, b) || !ins(a + s / W, b) || !ins(a, b + s / H) || !ins(a, b - s / H)) continue; const hx = X + a * W, hy = Y - b * H; if (holes.some((h) => Math.hypot(h[0] - hx, h[1] - hy) < h[2] + s + fine * 1.3)) continue; holes.push([hx, hy, s]); back += `<ellipse cx="${f1(hx)}" cy="${f1(hy)}" rx="${f1(s)}" ry="${f1(s * r.of(0.55, 0.9))}" transform="rotate(${f1(r.of(-40, 40))} ${f1(hx)} ${f1(hy)})" fill="none" stroke="${t.fg}" stroke-width="${f1(fine * (s > 6 ? 1 : 0.75))}" opacity=".85"/>`; }
      back += thin(`M${q(0.14, 0)}H${f1(X + W * 0.86)}`, 1, 0.8);
    }
    if (kind === "tremor") { const n = Math.round(W / o.step); line(ring(n, (u) => { const i = Math.round(u * n), e = u < 0.12 ? 0.05 : u < 0.3 ? 0.2 : Math.exp(-(u - 0.3) * 4.6) * (1 - Math.exp(-(u - 0.28) * 60)); return [X + u * W, Y + (i % 2 ? -1 : 1) * e * H * 0.5 * r.of(0.55, 1) * (i === 0 || i === n ? 0 : 1)]; })); }
    if (kind === "flat") { d += `L${f1(X + W)} ${f1(Y)}`; if (o.says) front += `<circle cx="${f1(X + size * 0.55)}" cy="${f1(Y - size * 0.62)}" r="${f1(size * 0.1)}" fill="${t.fg}"/>` + say(X + size * 0.95, Y - size * 0.36, says, { s: size, f: SERIF, w: 400, c: t.fg }); }
    x = X + W;
  }
  return `${back}<path d="${d}" fill="none" stroke="${t.hot}" stroke-width="${lw}" stroke-linejoin="round" stroke-linecap="round"/>${front}`;
}

/* ---- What goes in and what comes out. Both hold the same six readings. ---- */
const SITE = [[1, 0.21, 0.31], [2, 0.34, 0.52], [3, 0.47, 0.69], [4, 0.58, 0.78], [5, 0.41, 0.6], [6, 0.22, 0.33]];
{ const top = SITE.reduce((a, b) => (b[2] > a[2] ? b : a)), deep = SITE.reduce((a, b) => (b[1] > a[1] ? b : a)); if (SITE.length !== 6 || top[0] !== 4 || top[2] !== 0.78 || deep[0] !== 4) throw new Error("the page and the list say six points, 0.78 m/s and 4 m"); }
/** Figures by hand: each a stroke or two in a box 10 wide and 16 high. */
const HAND = { 0: [[5, 0.5], [1, 5], [1.4, 12], [5, 15.500], [8.800, 11], [8.600, 4.500], [5, 0.500], [3.500, 1.500]], 1: [[3, 3], [6, 0.500], [5.300, 15.500]], 2: [[1.500, 4], [4.500, 0.500], [8, 3.500], [5.500, 9], [1, 15], [5, 14.300], [9.500, 15.200]], 3: [[1.500, 2], [5.500, 0.500], [7.800, 4], [4, 7.300], [8.300, 10.500], [6, 15], [1, 13.800]], 4: [[6, 0.500], [1, 10], [9.500, 9.600]], 5: [[8.500, 1], [2.600, 1.200], [2.200, 7], [6.500, 6.600], [8.600, 11], [5, 15.500], [1, 14]], 6: [[7.500, 0.500], [2.600, 6], [1.500, 12], [5, 15.500], [8.300, 11.500], [5, 8.300], [2, 11]], 7: [[1, 1.200], [8.800, 1], [4, 15.500]], 8: [[7.500, 2.500], [4.500, 0.500], [2, 3.500], [7.800, 11], [5, 15.500], [1.600, 12], [7.300, 4.500], [7.500, 2.500]], 9: [[7.800, 4], [4.500, 0.500], [1.600, 4.500], [4.500, 8], [7.800, 4], [6.500, 15.500]] };
const hand = (x, y, t, z, c, w) => { let s = "", X = x; for (const ch of t) { if (ch === ".") { s += `<circle cx="${f1(X + 2.5 * z)}" cy="${f1(y - 0.8 * z)}" r="${f1(w * 0.75)}" fill="${c}"/>`; X += 5.5 * z; continue; } const q = HAND[ch].map(([a, b]) => [X + a * z, y + (b - 16) * z]); s += `<path d="${"47".includes(ch) ? poly(q) : curve(q, 1)}${ch === "4" ? `M${f1(X + 7.2 * z)} ${f1(y - 11 * z)}L${f1(X + 6 * z)} ${f1(y)}` : ""}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`; X += 11.5 * z; } return s; };
const bedAt = (u) => { const q = [[0, 0], ...SITE.map(([a, b]) => [a / 7, b / 0.62]), [1, 0]], i = Math.min(6, Math.floor(u * 7)), f = u * 7 - i, m = (1 - Math.cos(f * Math.PI)) / 2; return q[i][1] + (q[i + 1][1] - q[i][1]) * m; };

/** A field sheet, 300 × 400: six readings by hand, a pencil sketch of the bed, the ring of a mug. */
function sheet(sw = 2.6) {
  const p = pen(INK, "#fff", sw), g = "#6c6f75"; let s = `<path d="M0 0H268L300 32V400H0z" fill="#fff" stroke="${INK}" stroke-width="${sw}" stroke-linejoin="round"/><path d="M268 0V32H300" fill="#eef0f1" stroke="${INK}" stroke-width="${sw}" stroke-linejoin="round"/>`;
  s += say(24, 44, "River, site 3", { s: 25, w: 600 }) + say(24, 68, "9 February, 4 °C, rain", { s: 15, c: g });
  s += p.l("M24 84H276M24 116H276M104 84V278M182 84V278M24 278H276M24 84V278M276 84V278", 0.6, 0.8); ["Dist. (m)", "Depth (m)", "Vel. (m/s)"].forEach((n, i) => (s += say([64, 143, 229][i], 105, n, { s: 14, w: 600, a: "middle" })));
  SITE.forEach(([a, b, c], i) => { const y = 137 + i * 27; if (i) s += p.l(`M24 ${y - 21}H276`, 0.35, 0.5); s += hand(56 + (i % 3) * 2, y, String(a), 1.02, INK, 2) + hand(122 + (i % 2) * 3, y + 0.5, b.toFixed(2), 1.02, INK, 2) + hand(208 - (i % 2) * 2, y, c.toFixed(2), 1.02, INK, 2); });
  s += p.l("M28 304C90 302 200 307 272 303", 0.8) + p.l(curve(ring(28, (u) => [30 + 240 * u, 304 + 72 * bedAt(u) + 1.4 * Math.sin(u * 40)]), 1), 0.9);
  for (let i = 0; i < 6; i++) s += p.l(`M${f1(30 + (240 * (i + 1)) / 7)} 304v${f1(70 * bedAt((i + 1) / 7))}`, 0.45, 0.7);
  return s + `<path d="M196 318a40 40 0 1 1-62 40M130 344a42 42 0 0 1 58 -32" fill="none" stroke="${MINT}" stroke-width="5" opacity=".75" stroke-linecap="round"/>`;
}
/** The page that comes out of it, 300 × 400, with the same six readings as its graph. `marks` puts a tick by each number. */
function pageOut(sw = 2.6, { shade = true } = {}) {
  const g = "#6c6f75", X = (m) => 36 + (m / 7) * 228, Y = (v) => 246 - (v / 0.8) * 100, pts = [[X(0), Y(0)], ...SITE.map(([m, , v]) => [X(m), Y(v)]), [X(7), Y(0)]];
  let s = `${shade ? `<rect x="7" y="9" width="300" height="400" rx="20" fill="${INK}" opacity=".9"/>` : ""}<rect width="300" height="400" rx="20" fill="#fff" stroke="${INK}" stroke-width="${sw}"/><rect x="18" y="15" width="264" height="32" rx="16" fill="#e3fcf0"/>` + say(150, 36.500, "your-name.exhbt.co.uk", { a: "middle", s: 16.500, w: 600 });
  s += say(24, 82, "The river runs", { s: 28, f: "Bricolage", w: 600, ls: "-.035em" }) + say(24, 110, "fastest 4 m out", { s: 28, f: "Bricolage", w: 600, ls: "-.035em" });
  s += `<path d="M24 246H276" stroke="${INK}" stroke-width="2"/><path d="${curve(pts, 0.55)}" fill="none" stroke="#2aaf89" stroke-width="4.500" stroke-linejoin="round"/>` + pts.slice(1, -1).map(([a, b], i) => `<path d="M${f1(a)} 246V${f1(b)}" stroke="#2aaf89" stroke-width="1.400" stroke-dasharray="2 5"/><circle cx="${f1(a)}" cy="${f1(b)}" r="${i === 3 ? 8 : 4.6}" fill="${i === 3 ? JADE : "#fff"}" stroke="${JADE}" stroke-width="2.400"/>`).join("");
  s += say(X(4) + 14, Y(0.78) - 7, "0.78 m/s", { s: 18, w: 600, c: JADE });
  for (let i = 0; i <= 7; i++) s += `<path d="M${f1(X(i))} 246v5" stroke="${INK}" stroke-width="1.500"/>`; s += say(36, 268, "0", { a: "middle", s: 13, c: g }) + say(264, 268, "7 m across", { a: "end", s: 13, c: g });
  let x = 24; for (const [n, w] of [["Fieldwork", 88], ["Hydrology", 92], ["Graphs", 70]]) { s += `<rect x="${x}" y="284" width="${w - 6}" height="27" rx="8" fill="#e3fcf0"/>` + say(x + (w - 6) / 2, 302.500, n, { a: "middle", s: 14, w: 600 }); x += w; }
  return s + [[252, 334], [238, 349], [246, 364], [142, 379]].map(([w, y]) => `<path d="M26 ${y}H${w + 20}" stroke="${INK}" stroke-width="4" stroke-linecap="round" opacity=".17"/>`).join("");
}

/* ---- Words and frames ---- */
const logo = (tone, h = 46) => `<span class="logo" style="font-size:${h}px;gap:${f1(h * 0.28)}px"><span style="display:block;width:${Math.round(h * 1.09)}px">${MARK(tone === "mint" ? INK : MINT, tone === "mint" ? MINT : INK).replace("<svg ", '<svg style="width:100%;height:auto" ')}</span>exhbt</span>`;
const ad = (h = 60) => `<span class="ad" style="height:${h}px;padding:0 ${f1(h / 3)}px;border-radius:${f1(h / 5)}px;font-size:${f1(h * 0.633)}px">Ad</span>`;
const box = (tone, w, h, inner, css = "") => `<div class="k" id="k" style="width:${w}px;height:${h}px;${vars(tone)}${css}">${inner}</div>`;
/** The address in its bar, at any size. The bar keeps its width whatever the name, since the website writes the address into an empty one: `h` its height, `most` the largest its letters get, `room` what a long name may take. */
const addr = (link, room, h = 92, most = 42, more = "box-shadow:0 0 0 2px #0e0f12;") => `<div class="bar" style="width:${Math.round(room + h * 1.31)}px;height:${h}px;border-radius:${h / 2}px;gap:${f1(h * 0.2)}px;padding:0 ${f1(h * 0.34)}px 0 ${f1(h * 0.23)}px;${more}"><span style="display:block;flex:none;width:${Math.round(h * 0.54)}px">${MARK().replace("<svg ", '<svg style="width:100%;height:auto" ')}</span><span data-slot="link" data-room="${room}" style="display:block;min-width:0;white-space:nowrap;font-size:${fit(link, room, most)}px">${link}</span></div>`;
const put = (x, y, inner, css = "") => `<div style="position:absolute;left:${x}px;top:${y}px;${css}">${inner}</div>`;
const h1 = (x, y, size, t, w) => `<h1 data-t style="left:${x}px;top:${y}px;font-size:${size}px;text-wrap:initial;white-space:nowrap${w ? `;width:${w}px` : ""}">${t}</h1>`;
const svg = (w, h, inner) => `<svg class="art" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${inner}</svg>`;
/** What it is and what it costs, under the address. */
const says = (s, css = "") => `<p class="cost" style="font-size:${s}px;white-space:nowrap;${css}"><b>${WHAT}</b><br>${COST}</p>`;
const LINE = "You did the work.<br>Your CV gives it<br>one line.";

/* 1. A year's work in a heap, and the CV beside it. */
function heap(x, base, W) {
  const p = pen(INK, "#fff", 3.4), r = dice(19); let y = base, s = "", hang = "";
  const slab = (dx, w, h, inner, fill = "#fff", rx = 5) => { y -= h; const X = x + dx; s += `<rect x="${f1(X)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}" rx="${rx}" fill="${fill}" stroke="${INK}" stroke-width="3.400"/>${inner(X, y, w, h)}`; };
  const sheets = (dx, w, n, g, tabs = []) => { const top = y - n * g; let q = "", tab = ""; for (let i = 0; i < n; i++) { const a = x + dx + r.n(0, 3.6), b = x + dx + w + r.n(0, 5), Y = y - (i + 0.5) * g; q += `M${f1(a)} ${f1(Y)}L${f1(b)} ${f1(Y + r.of(-0.9, 0.9))}`; if (tabs.includes(i)) tab += `<rect x="${f1(a - r.of(20, 34))}" y="${f1(Y - 5)}" width="40" height="10" fill="${MINT}" stroke="${INK}" stroke-width="2"/>`; } s += `${tab}<rect x="${f1(x + dx + 5)}" y="${f1(top)}" width="${f1(w - 10)}" height="${f1(n * g)}" fill="#fff"/>${p.l(q, 0.62)}`; y = top; };
  // From the desk up: box file, sheets, the dissertation, sheets with a graph sliding out, a sketchbook, the lab book, sheets, rolled drawings.
  slab(0, W, 78, (X, Y, w, h) => p.o(X + 70, Y + h / 2, 16) + p.o(X + 70, Y + h / 2, 10, 0.6) + p.l(`M${X + 112} ${Y + 15}h190v${h - 30}h-190z`, 0.7) + say(X + 130, Y + 49, "Year 3, spring", { s: 24 }) + p.l(`M${X + 26} ${Y}V${Y + h}M${X + w - 24} ${Y}V${Y + h}`, 0.7));
  sheets(24, W - 60, 12, 4.9, [3, 8]);
  slab(8, W - 34, 54, (X, Y, w, h) => p.l(`M${X + 22} ${Y}V${Y + h}M${X + 31} ${Y}V${Y + h}M${X + w - 22} ${Y}V${Y + h}M${X + w - 31} ${Y}V${Y + h}`, 0.7) + say(X + w / 2 - 78, Y + 37, "Dissertation", { a: "middle", s: 30, w: 600 }), MINT);
  const slip = y; sheets(30, W - 84, 14, 4.9, [4, 11]);
  slab(48, W - 120, 30, (X, Y, w, h) => { let q = ""; for (let a = 14; a < w - 8; a += 12.8) q += `M${f1(X + a)} ${Y + 8}c-7 0 -7 ${h - 10} 0 ${h - 10}c4 0 5 -5 2 -8`; return p.l(q, 0.7); });
  slab(18, W - 100, 44, (X, Y, w, h) => p.l([8, 15, 22, 29, 36].map((k) => `M${X + 8} ${Y + k}H${X + w - 12}`).join(""), 0.35, 0.8) + `<rect x="${X + w - 74}" y="${Y - 3}" width="13" height="${h + 6}" fill="${INK}"/>`);
  sheets(36, W - 112, 9, 4.9, [4]);
  // The sheet that slid out: a scatter and its line.
  { const X = x + W - 196, Y = slip - 62, d = dice(8), q = pen(INK, "#fff", 2.2); hang = `<path d="M${X} ${Y + 2}H${X + 150}L${X + 154} ${Y + 176}Q${X + 76} ${Y + 184} ${X + 2} ${Y + 174}z" fill="#fff"/>` + p.l(`M${X} ${Y + 2}L${X + 2} ${Y + 174}Q${X + 76} ${Y + 184} ${X + 154} ${Y + 176}L${X + 150} ${Y + 2}`) + p.l(`M${X - 14} ${Y + 2}H${X + 168}M${X - 10} ${Y - 3}H${X + 160}`, 0.62) + q.l(`M${X + 24} ${Y + 22}V${Y + 140}H${X + 134}`, 1.1); for (let i = 0; i < 26; i++) { const u = d(); hang += q.o(X + 30 + u * 98, Y + 128 - u * 84 + d.n(0, 9), 3.4, 0.8, 1, "#fff"); } hang += `<path d="M${X + 26} ${Y + 132}L${X + 132} ${Y + 38}" stroke="${JADE}" stroke-width="4.500" stroke-linecap="round"/>` + q.l(`M${X + 36} ${Y + 157}h84`, 1.4, 0.35); }
  return { s: s + hang, top: y };
}
const tearoff = {
  id: "tearoff", set: "print", name: "Notice with strips to tear off", shapes: ["a4"], alt: "A CV with one word marked, Teamwork, beside a tall heap of a year's coursework with wellies, a jar of brushes and a hard hat on top. Ten strips to tear off at the foot, each with the address and what it costs.",
  html(shape, link) {
    const w = 1080, h = 1527, base = 932, { s, top } = heap(494, base, 522), p = pen(INK, "#fff", 3.4), cut = 1176, side = 32, sw = (w - 2 * side) / 10; let art = s;
    // On top: rolled drawings, wellies, a jar of brushes, a hard hat.
    const X0 = 546, R = 18, L = 406, ry = top - R; art += `<path d="M${X0} ${ry - R}H${X0 + L}A9 ${R} 0 0 1 ${X0 + L} ${ry + R}H${X0}" fill="#fff" stroke="${INK}" stroke-width="3.400"/><ellipse cx="${X0}" cy="${ry}" rx="9" ry="${R}" fill="#fff" stroke="${INK}" stroke-width="3.400"/>` + p.l(curve(ring(40, (u) => { const a = u * 5.4 * Math.PI, q = 1 - u * 0.82; return [X0 + 7.5 * q * Math.cos(a), ry + R * 0.86 * q * Math.sin(a)]; }), 1), 0.55) + p.l(`M${X0 + 240} ${ry - R}q8 ${R} 0 ${2 * R}M${X0 + 252} ${ry - R}q8 ${R} 0 ${2 * R}`, 0.7);
    const y = ry - R, boot = { bg: "#fff", line: INK, hot: MINT, w: 3.6 }; art += welly(582, y - 116, y, 0.9, boot) + welly(662, y - 116, y, 0.9, boot);
    // Brushes and pencils in a jar.
    const J = 792; art += p.l(`M${J - 10} ${y - 52}L${J - 22} ${y - 108}M${J + 2} ${y - 52}V${y - 122}M${J + 12} ${y - 52}L${J + 26} ${y - 104}`, 1.6) + `<path d="M${J - 22} ${y - 106}c-9 -8 -12 -20 -9 -30c9 5 15 15 14 28z" fill="${JADE}" stroke="${INK}" stroke-width="2.400" stroke-linejoin="round"/><path d="M${J - 5} ${y - 120}h14v-20l-7 -11l-7 11z" fill="#fff" stroke="${INK}" stroke-width="2.600" stroke-linejoin="round"/><path d="M${J - 1} ${y - 144}l3 -7l3 7z" fill="${INK}"/><path d="M${J + 21} ${y - 104}l11 4c6 -9 8 -18 4 -28c-9 5 -15 13 -15 24z" fill="${MINT}" stroke="${INK}" stroke-width="2.400" stroke-linejoin="round"/>` + p.b(`M${J - 28} ${y - 68}H${J + 28}L${J + 25} ${y}H${J - 25}z`, 1) + p.l(`M${J - 27} ${y - 42}Q${J} ${y - 36} ${J + 27} ${y - 42}`, 0.7);
    // The hat: a shell with its three raised ribs, a brim all the way round and a short peak.
    const X = 894; art += `<path d="M${X - 58} ${y - 14}C${X - 60} ${y - 62} ${X - 34} ${y - 86} ${X} ${y - 86}C${X + 34} ${y - 86} ${X + 60} ${y - 62} ${X + 58} ${y - 14}z" fill="#fff" stroke="${INK}" stroke-width="3.600"/><path d="M${X - 11} ${y - 14}C${X - 13} ${y - 50} ${X - 12} ${y - 78} ${X - 9} ${y - 94}Q${X} ${y - 98} ${X + 9} ${y - 94}C${X + 12} ${y - 78} ${X + 13} ${y - 50} ${X + 11} ${y - 14}z" fill="#fff" stroke="${INK}" stroke-width="3.400" stroke-linejoin="round"/>` + p.l(`M${X - 34} ${y - 16}C${X - 37} ${y - 44} ${X - 32} ${y - 66} ${X - 24} ${y - 78}M${X - 25} ${y - 16}C${X - 28} ${y - 44} ${X - 24} ${y - 66} ${X - 17} ${y - 80}M${X + 34} ${y - 16}C${X + 37} ${y - 44} ${X + 32} ${y - 66} ${X + 24} ${y - 78}M${X + 25} ${y - 16}C${X + 28} ${y - 44} ${X + 24} ${y - 66} ${X + 17} ${y - 80}`, 0.7) + `<path d="M${X - 74} ${y - 3}Q${X - 72} ${y - 17} ${X - 58} ${y - 18}H${X + 58}Q${X + 72} ${y - 17} ${X + 74} ${y - 3}Q${X} ${y - 13} ${X - 74} ${y - 3}z" fill="${INK}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`;
    // The CV: grey bars, and the one line anybody can read.
    const cx = 64, cw = 344, ct = base - 446; art += `<rect x="${cx}" y="${ct}" width="${cw}" height="446" fill="#fff" stroke="${INK}" stroke-width="3.400"/>`; const gb = (x1, yy, l, k = 5, o = 0.2) => (art += `<path d="M${cx + x1} ${ct + yy}h${l}" stroke="${INK}" stroke-width="${k}" opacity="${o}"/>`);
    gb(28, 40, 150, 15, 0.5); gb(28, 62, 214, 5); [[100, 88], [206, 72]].forEach(([yy, l], i) => { gb(28, yy, l, 9, 0.4); gb(28, yy + 20, 278 - i * 26); gb(28, yy + 36, 246 + i * 18); gb(28, yy + 52, 262 - i * 40); gb(28, yy + 68, 150 + i * 60); });
    art += say(cx + 28, ct + 322, "Skills", { s: 27, f: SERIF, w: 700 }) + `<rect x="${cx + 44}" y="${ct + 366}" width="129" height="33" fill="${MINT}"/>`; ["Time management", "Teamwork", "Full clean driving licence"].forEach((n, i) => (art += `<circle cx="${cx + 34}" cy="${ct + 349 + i * 34}" r="3.200" fill="${INK}"/>` + say(cx + 50, ct + 357 + i * 34, n, { s: 27, f: SERIF, w: 400, c: i === 1 ? INK : "#55585e" })));
    art += `<path d="M0 ${base}H${w}" stroke="${INK}" stroke-width="5"/>`;
    // Ten strips, cut from the foot up to the line. Their words keep 6 mm from the paper's edges, because a laser prints nothing nearer.
    for (let i = 1; i < 10; i++) art += `<path d="M${f1(side + i * sw)} ${cut}V${h}" stroke="${INK}" stroke-width="2.400" stroke-dasharray="10 8"/>`; art += `<path d="M0 ${cut}H${w}" stroke="${INK}" stroke-width="2.400"/>`;
    // Each is 20 mm wide, and is read out of a pocket days later: it says it's an ad, where to go, what that is and what it costs. A long address goes over two lines (`two`).
    const down = (right, inner) => `<div style="position:absolute;right:${right}px;top:17px;height:300px;writing-mode:vertical-rl;text-orientation:sideways;white-space:nowrap">${inner}</div>`;
    const strip = (i) => put(f1(side + i * sw), cut, `${down(5, `<span data-slot="link" data-turned="90" data-room="300" data-two="15.5" style="display:block;font:600 ${fit(link, 300, 25.5)}px/1.2 Inter;letter-spacing:-.02em">${link}</span>`)}${down(37, `<p style="display:flex;align-items:center;gap:7px;font:600 15.5px/22px Inter"><b style="font-weight:600;background:${INK};color:#fff;border-radius:4px;padding:5px 1px;line-height:19px">Ad</b>${MARK().replace("<svg ", '<svg style="width:20px;height:20px;transform:rotate(90deg)" ')}Coursework in. Page out.</p>`)}${down(60, `<p style="font:500 15.5px/18px Inter">${COST.replace("it’s ", "it’s<br>")}</p>`)}`, `width:${f1(sw)}px;height:${h - cut}px`);
    return box("paper", w, h, `${svg(w, h, art)}<div class="top" style="top:44px">${ad()}${logo("paper")}</div>${h1(60, 124, 116, LINE)}
${put(64, 950, `<p class="end" style="font-size:56px">Show them the work.</p><div style="height:14px"></div>${addr(link, 600, 72, 38)}`)}${put(68, 1102, says(24))}${put(832, 948, qr(204))}${Array.from({ length: 10 }, (_, i) => strip(i)).join("")}`);
  },
};

/* 2. Twenty things people hand in, and what a CV calls each. One of them is large enough to stop somebody at the other end of a corridor. */
const poster = {
  id: "poster", set: "print", name: "Poster for any course", shapes: ["a4"], alt: "One large black stag beetle and nineteen small line drawings of coursework in a grid, from a river and a flight of stairs to a maze and a loaf, each with the dull words a CV would use for it. Under the beetle: Attention to detail.",
  html(shape, link) {
    const t = TONES.paper, w = 1080, h = 1527, x0 = 64, y0 = 494, cw = 190.4, ch = 141, n = 5, up = 392, bx = x0 + 3 * cw, bb = y0 + 3 * ch, big = "beetle", rest = SHEET.filter(([k]) => k !== big), line = (d) => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="2.400"/>`; let art = "";
    // The grid, and the beetle's own place: two columns wide, three rows high and up into the air beside the headline.
    const cells = []; for (let r = 0; r < n; r++) for (let c = 0; c < 5; c++) if (!(r < 3 && c > 2)) cells.push([x0 + c * cw, y0 + r * ch]);
    if (SHEET.length !== 20 || cells.length !== rest.length) throw new Error("specimens: " + SHEET.length + ", places: " + cells.length);
    for (let i = 0; i <= n; i++) art += line(`M${x0} ${y0 + i * ch}H${f1(i < 3 ? bx : x0 + 5 * cw)}`); for (let c = 0; c <= 5; c++) art += line(`M${f1(x0 + c * cw)} ${c < 3 ? y0 : c === 4 ? bb : up}V${y0 + n * ch}`); art += line(`M${f1(bx - 1.2)} ${up}H${f1(x0 + 5 * cw + 1.2)}`);
    rest.forEach(([k, name], i) => { const [x, y] = cells[i]; art += at(x + cw / 2, y + 57, 0.82, S[k](pen(INK, t.bg, 3))) + say(x + cw / 2, y + ch - 13, name, { a: "middle", s: 21, f: SERIF, w: 400 }); });
    const label = SHEET.find(([k]) => k === big)[1], mid = bx + cw;
    art += at(mid, up + 243, 0.95, stag(INK, t.bg)) + `<rect x="${f1(mid - 134)}" y="${bb - 50}" width="268" height="38" fill="#a9f5dc"/>` + say(mid, bb - 21, label, { a: "middle", s: 33, f: SERIF, w: 400 });
    return box("paper", w, h, `${svg(w, h, art)}<div class="top" style="top:44px">${ad()}${logo("paper")}</div>${h1(60, 124, 126, LINE)}${put(64, 1221, `<p class="end" style="font-size:62px">Show them the work.</p><div style="height:18px"></div>${addr(link, 566, 84, 42, "box-shadow:0 0 0 3px #0e0f12;")}`)}${put(70, 1400, says(26))}${put(796, 1214, qr(244))}`);
  },
};

/* 3. Four A6 flyers of two kinds on one sheet. */
const FW = 540, FH = 763.5;
const flyA = (link) => { const t = TONES.paper; return `<div style="position:absolute;inset:0;${vars("paper")};background:var(--bg);color:var(--fg);overflow:hidden">${svg(FW, FH, ribbon({ y: 326, t: { ...t, hot: JADE }, lw: 5, fine: 1.7, size: 26, segs: [["river", 194, 92, { n: 11, stones: 60, z: 0.25, feet: [0.262, 0.55] }], ["stairs", 80, 74, { n: 5, rail: 34 }], ["bell", 104, 98, { n: 12 }], ["flat", 162, 0, { says: true }]] }))}
<div class="top" style="left:36px;right:36px;top:32px">${ad(38)}${logo("paper", 32)}</div>${h1(34, 84, 58, LINE)}${foot(link)}</div>`; };
const flyB = (link) => `<div style="position:absolute;inset:0;${vars("paper")};background:var(--bg);color:var(--fg);overflow:hidden">${svg(FW, FH, at(54, 222, 0.5, sheet(4), -6) + at(312, 208, 0.54, pageOut(4), 4) + `<path d="M238 322h40m-15-15l15 15-15 15" fill="none" stroke="${INK}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>` + say(36, 458, EG, { s: 26, c: TONES.paper.sub }))}
<div class="top" style="left:36px;right:36px;top:32px">${ad(38)}${logo("paper", 32)}</div>${h1(34, 84, 58, "Coursework in.<br>Page out.")}${foot(link)}</div>`;
const foot = (link) => `${put(36, 474, addr(link, 384, 58, 32))}${put(36, 554, `<p class="end" style="font-size:43px">Show them<br>the work.</p>`)}${put(36, 652, `<p class="cost" style="font-size:17.500px;line-height:1.25;white-space:nowrap"><b>${WHAT.replace(" page", "<br>page")}</b><br>${COST.replace("it’s ", "it’s<br>")}</p>`)}${put(322, 544, qr(200))}`;
const flyers = {
  id: "flyers", set: "print", name: "Four flyers to cut out", shapes: ["a4"], alt: "One white sheet with four small flyers and the lines to cut along. Two show a line that runs through a river with somebody standing in it, a flight of stairs and a curve, and ends flat under the word Teamwork; two show a handwritten field sheet turning into a web page.",
  html(shape, link) {
    const tile = (x, y, f) => `<div style="position:absolute;left:${x}px;top:${y}px;width:${FW}px;height:${FH}px">${f(link)}</div>`;
    const line = `<path d="M540 0V1527M0 763.500H1080" stroke="${INK}" stroke-width="2" stroke-dasharray="10 8"/>`;
    return box("paper", 1080, 1527, `${tile(0, 0, flyA)}${tile(FW, 0, flyB)}${tile(0, FH, flyB)}${tile(FW, FH, flyA)}${svg(1080, 1527, line)}`);
  },
};

/* 4. A card for the stall's table. The upper half is upside down, so that it's upright on the far side once folded. */
const standup = {
  id: "standup", set: "print", name: "Stand-up card for a stall", shapes: ["a4-wide"], alt: "A white card to fold along the dashed line in the middle. Both sides say Coursework in, Page out, with a handwritten field sheet turning into a web page, and Ask me how.",
  html(shape, link) {
    const W = 1527, H = 540, face = (turn) => `<div style="position:absolute;left:0;top:${turn ? 0 : H}px;width:${W}px;height:${H}px;${turn ? "transform:rotate(180deg);" : ""}">${svg(W, H, at(708, 96, 0.9, sheet(3.4), -6) + at(928, 64, 0.97, pageOut(3.4), 3) + say(1467, 62, EG, { a: "end", s: 26, c: TONES.paper.sub }))}
<div class="top" style="left:60px;right:auto;top:34px;gap:26px">${ad(50)}${logo("paper", 42)}</div>${h1(57, 98, 104, "Coursework in.<br>Page out.")}${put(60, 308, `<p class="end" style="font-size:50px">Ask me how.</p>`)}${put(60, 369, addr(link, 520, 70, 38).replace('data-slot="link"', turn ? 'data-slot="link" data-turned="180"' : 'data-slot="link"'))}${put(64, 448, says(22))}${put(1243, 251, qr(248))}</div>`;
    return box("paper", W, 1080, `${face(true)}${face(false)}${svg(W, 1080, `<path d="M0 540H${W}" stroke="${INK}" stroke-width="2.400" stroke-dasharray="10 8"/>`)}`);
  },
};

/* 5. The last minute of a lecture. */
const slideWork = {
  id: "slide-work", set: "slide", name: "One slide for the end of a lecture", shapes: ["wide"], alt: "One bright line runs across the slide: a river bed with somebody standing on it in waders, a flight of stairs, a curve over its counts, a loaf, a tremor. Then it goes flat under the word Teamwork.",
  html(shape, link) {
    const t = TONES.ink, w = 1920, h = 1080;
    return box("ink", w, h, `${svg(w, h, ribbon({ y: 648, t, lw: 8, fine: 2.7, size: 57, segs: [["river", 590, 216, { n: 15, stones: 170, z: 0.74, feet: [0.262, 0.545] }], ["stairs", 224, 196, { n: 7, rail: 74 }], ["bell", 330, 230, { n: 21 }], ["loaf", 214, 156, { holes: 46 }], ["tremor", 222, 210, { step: 7 }], ["flat", 360, 0, { says: true }]] }))}
<div class="top" style="left:72px;right:auto;top:52px;gap:34px">${ad(62)}${logo("ink", 52)}</div>${h1(67, 140, 138, LINE)}${put(1438, 60, qr(410))}${put(72, 938, addr(link, 730, 104, 62))}${put(985, 943, says(33.5))}`);
  },
};

/* 6. How it works. */
const slideHow = {
  id: "slide-how", set: "slide", name: "How it works, on one slide", shapes: ["wide"], alt: "Three drawings: a handwritten field sheet being added, a list of its numbers being ticked, and a message with the link to the finished page.",
  html(shape, link) {
    const w = 1920, h = 1080, Y = 322, X = [72, 540, 1008], g = "#6c6f75"; let art = "";
    // Add a file: the sheet over the place it goes.
    art += `<rect x="${X[0]}" y="${Y}" width="396" height="426" rx="28" fill="#e3fcf0" stroke="${JADE}" stroke-width="4" stroke-dasharray="14 11"/>` + at(X[0] + 62, Y - 4, 0.98, sheet(3.4), 5);
    // Check every number: each with where it stands in the file, and the last one still to be ticked.
    art += `<rect x="${X[1]}" y="${Y}" width="396" height="426" rx="28" fill="#fff" stroke="${INK}" stroke-width="3.400"/>` + say(X[1] + 30, Y + 56, "Numbers to check", { s: 31, w: 600, f: "Bricolage", ls: "-.03em" });
    [["0.78 m/s", "at the fastest point", 1], ["4 m", "from the near bank", 1], ["6 points", "measured across", 0]].forEach(([n, wh, on], i) => { const y = Y + 84 + i * 110; art += `<path d="M${X[1] + 30} ${y}h336" stroke="${INK}" stroke-width="2" opacity=".16"/>` + say(X[1] + 30, y + 52, n, { s: 42, w: 600, ls: "-.02em" }) + say(X[1] + 30, y + 84, wh, { s: 22, c: g }) + `<rect x="${X[1] + 306}" y="${y + 25}" width="58" height="58" rx="15" fill="${on ? JADE : "#fff"}" stroke="${JADE}" stroke-width="4"/>` + (on ? `<path d="M${X[1] + 321} ${y + 55}l10 11 19-23" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>` : `<path d="M${X[1] + 338} ${y + 58}l4 56 14-14 12 25 13-6-12-25 20-2z" fill="${INK}" stroke="#fff" stroke-width="4" stroke-linejoin="round"/>`); });
    // Send the link: a message, the address in it, and the top of the page.
    art += `<rect x="${X[2]}" y="${Y}" width="396" height="426" rx="28" fill="#fff" stroke="${INK}" stroke-width="3.400"/>` + say(X[2] + 30, Y + 54, "To", { s: 24, c: g }) + `<path d="M${X[2] + 76} ${Y + 46}h176M${X[2] + 30} ${Y + 110}h330M${X[2] + 30} ${Y + 134}h290M${X[2] + 30} ${Y + 158}h312" stroke="${INK}" stroke-width="7" opacity=".17" stroke-linecap="round"/><path d="M${X[2]} ${Y + 78}h396" stroke="${INK}" stroke-width="2" opacity=".2"/>` + `<rect x="${X[2] + 24}" y="${Y + 184}" width="348" height="58" rx="14" fill="${MINT}"/>` + say(X[2] + 198, Y + 222, "your-name.exhbt.co.uk", { a: "middle", s: 28, w: 600, ls: "-.01em" }) + `<clipPath id="c"><rect x="${X[2] + 2}" y="${Y + 250}" width="392" height="174" rx="0"/></clipPath><g clip-path="url(#c)">${at(X[2] + 48, Y + 264, 1, pageOut(3.4, { shade: false }))}</g><path d="M${X[2]} ${Y + 398}a28 28 0 0 0 28 28h340a28 28 0 0 0 28-28" fill="none" stroke="${INK}" stroke-width="3.400"/>`;
    art += say(X[0], 297, EG, { s: 28, c: TONES.paper.sub });
    for (const x of [X[1], X[2]]) art += `<path d="M${x - 49} ${Y + 213}h26m-12-13l13 13-13 13" fill="none" stroke="${INK}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>`;
    const step = (i, a, b) => put(X[i], Y + 456, `<p class="end" style="font-size:44px;white-space:nowrap">${a}</p><p style="font:500 28px/1.3 Inter;color:var(--sub);margin-top:12px;white-space:nowrap">${b}</p>`);
    return box("paper", w, h, `${svg(w, h, art)}<div class="top" style="left:72px;right:72px;top:52px">${ad(62)}${logo("paper", 52)}</div>${h1(68, 134, 112, "How coursework becomes a page.")}${step(0, "Add a file.", "An AI drafts a page from it.")}${step(1, "Check every number.", "It’s your name on it.")}${step(2, "Send the link.", `At most ${SAYS.words} words and a graph.`)}${put(1482, Y, qr(366, "box-shadow:0 0 0 2px rgb(14 15 18 / .14)"))}${put(72, 936, addr(link, 730, 104, 62))}${put(985, 941, says(33.5))}`);
  },
};

/* 7. The top of a society's email. */
const header = {
  id: "header", set: "print", name: "Newsletter header", shapes: ["wide"], alt: "Five line drawings in a row: a river with somebody standing in it in waders, a beetle, a flight of stairs, an ammonite and a runner, under the words Show them the work.",
  html(shape, link) {
    const t = TONES.ink, w = 1200, h = 600; let art = ""; const y0 = 174, ch = 232, cw = 240;
    ["river", "beetle", "stairs", "ammonite", "runner"].forEach((k, i) => { art += at(i * cw + cw / 2 - (k === "runner" ? 6 : 0), y0 + ch / 2, 1.28, S[k](pen(i === 1 ? t.hot : t.fg, t.bg, 2.6))); if (i) art += `<path d="M${i * cw} ${y0}v${ch}" stroke="${t.hair}" stroke-width="2"/>`; });
    art += `<path d="M0 ${y0}H${w}M0 ${y0 + ch}H${w}" stroke="${t.hair}" stroke-width="2"/>`;
    return box("ink", w, h, `${svg(w, h, art)}${h1(158, 42, 104, "Show them the work.")}${put(56, 438, addr(link, 520, 84, 42))}${put(60, 538, `<p class="cost" style="font-size:27px"><b>${WHAT}</b></p>`)}${put(56, 62, ad(56))}${put(0, 455, `<div style="width:1144px;display:flex;justify-content:flex-end">${logo("ink", 46)}</div>`)}`);
  },
};

module.exports = [tearoff, poster, flyers, standup, slideWork, slideHow, header];
module.exports.S = S;
