const { dice, curve, poly, f1, EG } = require("../frame.cjs");
const tag = (x, y, t, anchor = "start", size = 24, more = "") => `<text x="${f1(x)}" y="${f1(y)}" text-anchor="${anchor}" style="font-size:${size}px;${more}">${t}</text>`;
/** "Made-up example", big and dark enough to be found on a phone. */
const eg = (x, y, t, anchor = "end") => tag(x, y, EG, anchor, 26, `fill:${t.sub}`);
/** Words that a fine line may run up to but never through: a rim of the ground round the letters. */
const rim = (c, px = 12) => `paint-order:stroke;stroke:${c};stroke-width:${px}px;stroke-linejoin:round`;
/** A drawing that says a number has that many of it, or it isn't drawn at all. */
const must = (what, is, says) => { if (is !== says) throw new Error(`${what}: ${is} drawn, ${says} said`); };

/* Geography: a river's cross-section, the lines of equal speed in tenths of a metre a second, a sounding every so often, and somebody in waders with a flow meter. */
const river = {
  id: "geography", set: "course", name: "Geography", alt: "A cross-section of a river with lines of equal speed. Somebody in green waders stands on its bed beside a rod with a small propeller on its end, which measures the flow.", tone: "ink", did: "You stood in a river in February.", cv: "Teamwork", end: "Show them the river.",
  draw({ w, from, to, t }) {
    const r = dice(7), room = to - from, top = from + 184 + (room - 475) * 0.3, deep = to - top - 28 - (room - 475) * 0.08, n = 18, L = -30, W = w + 60;
    const bedAt = (u) => { const a = Math.sin(Math.PI * Math.min(1, Math.max(0, u))) ** 0.62; return a * (0.66 + 0.26 * Math.sin(u * 5.1 - 0.7) + 0.05 * Math.sin(u * 23) + 0.03 * Math.sin(u * 47)); };
    const max = Math.max(...Array.from({ length: 200 }, (_, i) => bedAt(i / 199))), bed = (u) => (bedAt(u) / max) * deep;
    const X = (u) => L + u * W, U = (x) => (x - L) / W, pts = Array.from({ length: 121 }, (_, i) => [X(i / 120), top + bed(i / 120)]);
    // Speed: fastest just under the surface over the deepest part, none at the bed.
    const speed = (u, d) => { const D = bed(u); if (D < 4 || d >= D) return 0; return (D / deep) ** 0.6 * (1 - d / D) ** 0.24 * (1 - 0.25 * Math.exp(-((d / D) * 7))) * (0.82 + 0.18 * Math.cos((u - 0.62) * 5)); };
    const nx = 220, ny = 90, grid = Array.from({ length: ny + 1 }, (_, j) => Array.from({ length: nx + 1 }, (_, i) => speed(i / nx, (j / ny) * deep)));
    let iso = "";
    [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8].forEach((v, k) => {
      let d = "";
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
        const c = [grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]], P = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], cut = [];
        for (let e = 0; e < 4; e++) { const a = c[e], b = c[(e + 1) % 4]; if (a > v !== b > v) { const f = (v - a) / (b - a), p = P[e], q = P[(e + 1) % 4]; cut.push([X((p[0] + (q[0] - p[0]) * f) / nx), top + ((p[1] + (q[1] - p[1]) * f) / ny) * deep]); } }
        for (let e = 0; e + 1 < cut.length; e += 2) d += `M${f1(cut[e][0])} ${f1(cut[e][1])}L${f1(cut[e + 1][0])} ${f1(cut[e + 1][1])}`;
      }
      iso += `<path d="${d}" fill="none" stroke="${t.hot}" stroke-width="${k > 6 ? 4.6 : 2.2}" stroke-linecap="round" opacity="${f1(0.4 + (0.6 * k) / 7)}"/>`;
    });
    // The fifth reading is behind the left leg. The meter hangs on one of the verticals, six-tenths of the way down like every other reading.
    const at = 3, mx = X(at / n), my = top + bed(at / n) * 0.6, now = speed(at / n, bed(at / n) * 0.6);
    let staff = "";
    for (let i = 1; i < n; i++) { const u = i / n, D = bed(u); if (D < 26) continue; staff += `<path d="M${f1(X(u))} ${f1(top - 15)}V${f1(top + D)}" stroke="${t.fg}" stroke-width="1.8" stroke-dasharray="2 7" opacity=".6"/>${i === at || i === 5 ? "" : `<circle cx="${f1(X(u))}" cy="${f1(top + D * 0.6)}" r="6.5" fill="${t.bg}" stroke="${t.fg}" stroke-width="2.6"/>`}`; }
    let bank = ""; for (let i = 0; i < 260; i++) { const u = r(), y = bed(u) + 9 + r() ** 1.7 * 70, x = X(u) + r.of(-4, 4), a = r.of(2, 9), b = r.of(1.6, 5); if (x > w - 280 && top + y > to - 56) continue; bank += `<ellipse cx="${f1(x)}" cy="${f1(top + y)}" rx="${f1(a)}" ry="${f1(b)}" fill="none" stroke="${t.fg}" stroke-width="1.6" opacity="${f1(0.55 - ((y - bed(u)) / 90) * 0.4)}"/>`; }
    // A leg in a thigh wader: rubber from above the water to the sole, and the sole flat on the bed however the bed slopes.
    const topY = from + 40, brim = top - 62;
    const leg = (x, lean, bend) => {
      const sole = x + lean, h = sole - 34, e = sole + 82, hy = top + bed(U(h)), ey = top + bed(U(e)), a = Math.atan2(ey - hy, e - h), c = Math.cos(a), q = Math.sin(a), lift = 5;
      const P = (u, v) => `${f1(h + u * c + v * q)} ${f1(hy - lift + u * q - v * c)}`, knee = (brim + hy) / 2 - 24, line = `stroke="${t.fg}" stroke-width="4.4" stroke-linejoin="round" stroke-linecap="round"`;
      const shape = `M${x - 47} ${f1(brim)}C${x - 47} ${f1(brim + 40)} ${x - 41 + bend} ${f1(knee - 30)} ${x - 40 + bend} ${f1(knee)}S${f1(sole - 33)} ${f1(hy - 110)} ${P(0, 58)}L${P(-3, 11)}H0`.replace("H0", "") + `L${P(116, 11)}C${P(120, 30)} ${P(104, 37)} ${P(84, 41)}C${P(68, 45)} ${P(62, 54)} ${P(60, 70)}C${f1(sole + 30)} ${f1(hy - 120)} ${x + 40 + bend} ${f1(knee + 40)} ${x + 40 + bend} ${f1(knee)}S${x + 47} ${f1(brim + 40)} ${x + 47} ${f1(brim)}z`;
      const fold = (y, k, s = 1) => `<path d="M${f1(x + bend + (s > 0 ? -38 : 38))} ${f1(y)}q${f1(s * k * 0.5)} 11 ${f1(s * k)} 3" fill="none" stroke="${t.bg}" stroke-width="4" stroke-linecap="round"/>`;
      return `<path d="M${x - 41} ${f1(topY)}V${f1(brim + 6)}H${x + 41}V${f1(topY)}" fill="${t.bg}" ${line}/><path d="M${x - 14} ${f1(topY + 10)}q-3 22 2 ${f1(brim - topY - 24)}" fill="none" stroke="${t.fg}" stroke-width="2.4" stroke-linecap="round" opacity=".7"/><path d="M${x + 27} ${f1(topY)}V${f1(brim + 6)}" stroke="${t.hot}" stroke-width="13"/>
        <path d="${shape}" fill="${t.hot}" ${line}/><path d="M${P(-4, 12)}L${P(118, 12)}L${P(117, -4)}L${P(50, -4)}L${P(44, 1)}L${P(30, 1)}L${P(26, -4)}L${P(-4, -4)}z" fill="${t.fg}"/>
        <path d="M${x - 47} ${f1(brim + 15)}H${x + 47}" stroke="${t.bg}" stroke-width="4"/>${fold(knee - 8, 44)}${fold(knee + 12, 32)}${fold(knee + 2, 30, -1)}`;
    };
    const wave = curve(Array.from({ length: 60 }, (_, i) => [(-20 + (i * (w + 40)) / 59), top + 3.4 * Math.sin(i * 1.9) * (0.5 + r() * 0.8)]), 1);
    const boxY = from + 40, blade = [0, 120, 240].map((d) => `<path d="M0 0C-9-4-9-15 0-19C5-14 5-6 0 0z" transform="rotate(${d + 20})" fill="${t.fg}"/>`).join("");
    const meter = `<path d="M${f1(mx)} ${f1(boxY + 40)}V${f1(my - 22)}" stroke="${t.bg}" stroke-width="13"/><path d="M${f1(mx)} ${f1(boxY + 40)}V${f1(my - 22)}" stroke="${t.fg}" stroke-width="6"/>
      <g transform="translate(${f1(mx)} ${f1(my)})"><circle r="26" fill="${t.bg}"/><circle r="22" fill="none" stroke="${t.fg}" stroke-width="3.6"/>${blade}<circle r="4" fill="${t.bg}"/></g>
      <rect x="${f1(mx - 66)}" y="${f1(boxY)}" width="132" height="52" rx="12" fill="${t.bg}" stroke="${t.fg}" stroke-width="4"/>${tag(mx, boxY + 35, `${now.toFixed(2)} m/s`, "middle", 26, "font-weight:600")}`;
    // The pointer ends well inside the 0.8 line, at its right-hand end.
    let tip = null; for (let u = 0.8; u > 0.4 && !tip; u -= 0.002) if (speed(u, deep * 0.2) > 0.825) tip = u; if (!tip) throw new Error("nothing faster than 0.8");
    const px = X(tip), py = top + deep * 0.2;
    return `${bank}<path d="${poly(pts)}" fill="none" stroke="${t.fg}" stroke-width="5" stroke-linejoin="round"/>${iso}${staff}${leg(316, 3, 2)}${leg(462, 4, 3)}
      <path d="${wave}" fill="none" stroke="${t.hot}" stroke-width="5"/>${meter}${tag(w - 64, top - 40, "Over 0.8 m/s here", "end", 28)}<path d="M${w - 230} ${f1(top - 28)}L${f1(px)} ${f1(py)}" stroke="${t.fg}" stroke-width="2.6"/><circle cx="${f1(px)}" cy="${f1(py)}" r="6" fill="${t.fg}"/>${eg(w - 40, to - 22, t)}`;
  },
};

/* Engineering: thirty beams bent until they broke, one that didn't, and what one of them looked like afterwards. */
const beams = {
  id: "engineering", set: "course", name: "Engineering", alt: "A graph of load against deflection for 31 beams. Thirty lines end in a cross where the beam broke, and a thick one, beam 31, is still holding. Under them, a beam on two supports has snapped in the middle.", tone: "mint", did: "You broke 30 beams to find out why.", cv: "Problem solving", end: "Show them the one that held.", size: { post: 116, story: 116 }, around: ["Teamwork", "3D modelling"],
  draw({ w, from, to, t }) {
    const r = dice(21), x0 = 64, y0 = to - 50, H = y0 - from - 80, W = w + 10 - x0, N = 31, bx = 850, by = y0 - 88, half = 172; let s = "", x = "", broke = 0;
    for (let k = 1; k <= 5; k++) s += `<path d="M${x0} ${f1(y0 - (H * k) / 5)}H${Math.abs(y0 - (H * k) / 5 - by) < 46 ? bx - half - 24 : w}" stroke="${t.hair}" stroke-width="2"/>`;
    for (let i = 0; i < N; i++) {
      const best = i === N - 1, k = best ? 1.02 : r.of(0.7, 1.1), yieldAt = best ? 0.52 : r.of(0.24, 0.42), end = best ? 0.93 : yieldAt + r.of(0.08, 0.36), hard = best ? 0.42 : r.of(0.05, 0.3), pts = [];
      for (let j = 0; j <= 60; j++) { const e = (end * j) / 60, el = e < yieldAt ? e * k : yieldAt * k + hard * (e - yieldAt) * k * (1 - 0.5 * ((e - yieldAt) / (end - yieldAt))); pts.push([x0 + e * W * 0.985, y0 - el * 1.44 * H]); }
      const [ex, ey] = pts[60]; s += `<path d="${poly(pts)}" fill="none" stroke="${best ? t.hot : t.mid}" stroke-width="${best ? 10 : 2.8}" stroke-linejoin="round" opacity="${best ? 1 : 0.8}"/>`;
      if (best) x += `<circle cx="${f1(ex)}" cy="${f1(ey)}" r="14" fill="${t.hot}"/>${tag(ex + 10, ey + H * 0.17, `Beam ${N}, still holding`, "end", 30, `font-weight:600;${rim(t.bg, 8)}`)}`;
      else { broke++; x += `<path d="M${f1(ex - 9)} ${f1(ey - 9)}l18 18m0-18l-18 18" stroke="${t.fg}" stroke-width="4" stroke-linecap="round"/>`; }
    }
    must("beams", broke, 30);
    // One of the thirty: a rectangular beam on a pin and a roller, loaded in the middle until it went.
    const d = 26, tilt = 9, ink = `stroke="${t.fg}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"`;
    const part = (m) => `<g transform="translate(${bx + m * (half - 24)} ${by}) scale(${m} 1) rotate(${-tilt})"><path d="M24 ${-d}H${-half + 28}l9 8l-7 5l11 6L${-half + 36} 0H24z" fill="${t.bg}" ${ink}/><path d="M10 ${-d / 2}H${-half + 64}" stroke="${t.fg}" stroke-width="2.4" opacity=".6"/></g>`;
    const mid = by - d + Math.sin((tilt * Math.PI) / 180) * (half - 28);
    const snapped = `${part(-1)}${part(1)}<path d="M${bx - half + 24} ${by + 4}l-18 30h36z" fill="${t.bg}" ${ink}/><circle cx="${bx + half - 24}" cy="${by + 18}" r="15" fill="${t.bg}" ${ink}/><path d="M${bx - half - 10} ${by + 36}h68M${bx + half - 58} ${by + 36}h68" ${ink}/><path d="M${bx} ${f1(mid - 72)}V${f1(mid - 9)}m-13-16l13 16l13-16" fill="none" ${ink}/>`;
    return `${s}${x}${snapped}<path d="M${x0} ${f1(from + 30)}V${y0}H${w}" fill="none" stroke="${t.fg}" stroke-width="4"/>${tag(x0 + 16, from + 54, "Load", "start", 28)}${eg(x0, y0 + 36, t, "start")}${tag(w - 64, y0 + 36, "Deflection", "end", 28)}`;
  },
};

/* Maths: the sum of the first n odd numbers is n squared, the proof that needs no words. */
const proof = {
  id: "maths", set: "course", name: "Maths", alt: "The sum 1 + 3 + 5 + … + (2n − 1) = n², and beside it the picture that proves it: a square of 196 dots, 14 by 14, built from L-shaped rows of 1, 3, 5 and so on.", tone: "paper", did: "You proved it for every number there is.", cv: "Numerate", end: "Show them the proof.", size: { post: 108, story: 108 }, around: ["Spreadsheets", "Time management"],
  draw({ w, from, to, t }) {
    const n = 14, room = to - from, air = 44 + Math.max(0, room - 498) * 0.1, side = Math.min(room - air - 78, 500), g = side / n, x0 = w - 64 - side, y0 = from + air, s = []; let l = "";
    for (let k = 0; k < n; k++) for (let i = 0; i <= k; i++) for (const [a, b] of i === k ? [[k, k]] : [[k, i], [i, k]]) { const cx = x0 + side - (a + 0.5) * g, cy = y0 + side - (b + 0.5) * g; s.push(`<circle cx="${f1(cx)}" cy="${f1(cy)}" r="${f1(g * 0.36)}" fill="${k === n - 1 ? t.hot : k % 2 ? "#ffffff" : "#4fe9b4"}" stroke="${t.hot}" stroke-width="${k === n - 1 ? 0 : 2.6}"/>`); }
    must("dots", s.length, n * n); must("the last row", 2 * n - 1, 27);
    for (let k = 0; k < n - 1; k++) { const e = (k + 1) * g; l += `<path d="M${f1(x0 + side)} ${f1(y0 + side - e)}H${f1(x0 + side - e)}V${f1(y0 + side)}" fill="none" stroke="${t.hair}" stroke-width="2"/>`; }
    // The sum stands as tall as the square; its last term has the colour of the last row.
    const it = `<tspan style="font-style:italic">n</tspan>`, z = Math.min(100, side / 4.3), step = (side - z * 0.73 - 3) / 3, y = (i) => y0 + z * 0.73 + i * step;
    const sum = [["1 + 3 + 5"], ["+ 7 + …"], [`+ (2${it} − 1)`, `fill:${t.hot};font-weight:600`], [`= ${it}²`, "font-weight:600"]].map(([v, more], i) => tag(60, y(i), v, "start", z, `letter-spacing:-.02em;${more ?? ""}`)).join("");
    const yn = y(3), e = Math.round(z * 0.36);
    return `${l}${s.join("")}${sum}<rect x="${f1(64 + z * 2.45)}" y="${f1(yn - e)}" width="${e}" height="${e}" fill="${t.fg}"/>${tag(w - 64, y0 + side + 42, `Drawn for ${it} = ${n}`, "end", 26, `fill:${t.sub}`)}`;
  },
};

/* Archaeology: a trench wall in five layers, six weeks of it, and one button, drawn to the same scale as the rest and then close to. */
const trench = {
  id: "archaeology", set: "course", name: "Archaeology", alt: "The side of a dug trench in five numbered layers, with a scale bar of 50 centimetres. A tiny button in layer 104 is ringed and shown again close to.", tone: "paper", did: "You dug for six weeks and found a button.", cv: "Works well outdoors", end: "Show them the button.", size: { post: 106, story: 106 }, around: ["Full clean driving licence", "Teamwork"],
  draw({ w, from, to, t }) {
    const r = dice(5), top = from + 54, H = to - top + 6, edge = (d, a, k) => Array.from({ length: 41 }, (_, i) => [(-10 + (i * (w + 20)) / 40), top + d * H + a * Math.sin(i * 0.31 + k) + a * 0.45 * Math.sin(i * 0.93 + k * 2.1)]);
    const beds = [edge(0, 5, 0.4), edge(0.14, 8, 1.3), edge(0.32, 13, 2.6), edge(0.53, 11, 4.4), edge(0.78, 12, 5.2)], fill = ["#ffffff", "#e3fcf0", "#f6f7f8", "#c9f7e6", "#ffffff"]; let s = "", marks = "";
    beds.forEach((b, i) => { s += `<path d="${curve(b, 1)}V${to + 20}H-10z" fill="${fill[i]}" stroke="${t.fg}" stroke-width="${i ? 2.8 : 4.6}"/>`; });
    const yAt = (b, x) => { const i = Math.min(39, Math.max(0, Math.floor(((x + 10) / (w + 20)) * 40))), f = ((x + 10) / (w + 20)) * 40 - i; return b[i][1] + (b[i + 1][1] - b[i][1]) * f; };
    // What has to stay clear of soil and stones: the numbers, the button, its close-up and the words.
    const cx = 512, roof = yAt(beds[2], cx), R = Math.min(92, (yAt(beds[4], cx) - roof) / 2 - 13), cy = (yAt(beds[4], cx) + roof) / 2, bx = 330, by = yAt(beds[3], bx) + (yAt(beds[4], bx) - yAt(beds[3], bx)) * 0.46, nx = w - 104, ny = [0, 1, 2, 3].map((i) => (yAt(beds[i], nx) + yAt(beds[i + 1], nx)) / 2 + 10).concat(to - 34), ly = (yAt(beds[3], cx + R + 150) + yAt(beds[4], cx + R + 150)) / 2 + 4, clear = [];
    ny.forEach((y) => clear.push([nx - 58, y - 34, nx + 58, y + 16])); clear.push([cx + R + 6, ly - 34, cx + R + 292, ly + 18], [bx - 26, by - 26, bx + 26, by + 26], [40, to - 60, 390, to], [430, to - 66, 690, to]);
    const ok = (x, y, m = 0) => Math.hypot(x - cx, y - cy) > R + 10 + m && !clear.some(([a, b, c, d]) => x > a - m && x < c + m && y > b - m && y < d + m);
    for (let i = 0; i < 46; i++) { const x = r.of(0, w); marks += `<path d="M${f1(x)} ${f1(yAt(beds[0], x))}q${f1(r.of(-6, 6))} ${f1(-r.of(10, 24))} ${f1(r.of(-9, 9))} ${f1(-r.of(16, 32))}" fill="none" stroke="${t.hot}" stroke-width="2.6" stroke-linecap="round"/>`; }
    const inBed = (k, x, m) => { const a = yAt(beds[k], x) + m, b = (k < 4 ? yAt(beds[k + 1], x) : to + 10) - m; return b > a ? r.of(a, b) : null; };
    for (let i = 0; i < 110; i++) { const x = r.of(4, w - 4), y = inBed(1, x, 9); if (y && ok(x, y, 8)) marks += `<path d="M${f1(x)} ${f1(y)}l${f1(r.of(5, 11))} ${f1(r.of(-3, 3))}" stroke="${t.fg}" stroke-width="2.2" opacity=".55"/>`; }
    const lie = []; for (let i = 0; i < 900 && lie.length < 74; i++) { const a = r.of(6, 20), b = a * r.of(0.5, 0.85), x = r.of(4, w - 4), y = inBed(2, x, b + 5); if (!y || !ok(x, y, a + 3) || lie.some(([X, Y, A]) => Math.hypot(x - X, (y - Y) * 1.25) < a + A + 3)) continue; lie.push([x, y, a]); marks += `<path d="M${f1(x - a)} ${f1(y)}q${f1(a * 0.2)} ${f1(-b)} ${f1(a)} ${f1(-b)}t${f1(a)} ${f1(b * 0.9)}q${f1(-a * 0.3)} ${f1(b * 0.9)} ${f1(-a)} ${f1(b * 0.8)}t${f1(-a)} ${f1(-b * 0.7)}z" fill="#fff" stroke="${t.fg}" stroke-opacity=".78" stroke-width="2.4"/>`; }
    for (let i = 0; i < 330; i++) { const x = r.of(4, w - 4), y = inBed(3, x, 8); if (y && ok(x, y, 3)) marks += `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(r.of(1.3, 2.8))}" fill="${t.fg}" opacity=".6"/>`; }
    for (let i = 0; i < 110; i++) { const x = r.of(-10, w), y = inBed(4, x, 14); if (y && ok(x, y, 4) && ok(x + 22, y - 9, 4)) marks += `<path d="M${f1(x)} ${f1(y)}l22 -9" stroke="${t.fg}" stroke-width="2" opacity=".42"/>`; }
    ny.forEach((y, i) => { marks += tag(nx, y, `(${101 + i})`, "middle", 28, "font-weight:600"); });
    // 200 px are 50 cm, so a button of two and a half centimetres is 10 px across.
    const a = Math.atan2(cy - by, cx - bx), D = Math.hypot(cx - bx, cy - by), q = Math.acos((R - 20) / D), side = (m) => { const z = a + Math.PI + m * q; return `M${f1(bx + 20 * Math.cos(z))} ${f1(by + 20 * Math.sin(z))}L${f1(cx + R * Math.cos(z))} ${f1(cy + R * Math.sin(z))}`; }, B = R * 0.68;
    marks += `<path d="${side(1)}${side(-1)}" stroke="${t.fg}" stroke-width="2.6"/><circle cx="${bx}" cy="${f1(by)}" r="20" fill="#fff" stroke="${t.fg}" stroke-width="3"/><circle cx="${bx}" cy="${f1(by)}" r="5" fill="${t.hot}"/>
      <circle cx="${cx}" cy="${f1(cy)}" r="${f1(R)}" fill="#fff" stroke="${t.fg}" stroke-width="4"/><g transform="translate(${cx} ${f1(cy)}) rotate(-17) scale(${(B / 60).toFixed(3)})"><circle r="60" fill="#4fe9b4" stroke="${t.fg}" stroke-width="4.5"/><circle r="47" fill="none" stroke="${t.fg}" stroke-width="2.6"/>${[[-15, -15], [15, -15], [-15, 15], [15, 15]].map(([u, v]) => `<circle cx="${u}" cy="${v}" r="7.500" fill="#fff" stroke="${t.fg}" stroke-width="4"/>`).join("")}</g>
      ${tag(cx + R + 18, ly, "The button, in (104)", "start", 28)}`;
    const sx = 64, sy = to - 34; marks += `<rect x="${sx}" y="${sy}" width="200" height="14" fill="#fff" stroke="${t.fg}" stroke-width="2.6"/><rect x="${sx}" y="${sy}" width="100" height="14" fill="${t.fg}"/>${tag(sx, sy - 9, "0", "middle", 26)}${tag(sx + 200, sy - 9, "50 cm", "middle", 26)}${eg(446, to - 20, t, "start")}`;
    return s + marks;
  },
};

/* Biology: 43 by 28 is 1,204. */
const beetles = {
  id: "biology", set: "course", name: "Biology", alt: "Rows of 1,204 small beetles. The 31 green ones are of one species, and one of those is ringed and seen close to through a lens.", tone: "ink", did: "You counted 1,204 beetles.", cv: "Attention to detail", end: "Show them the beetles.", size: { post: 132, story: 140 }, around: ["Word processing", "Teamwork"],
  draw({ w, from, to, t, shape }) {
    // None is hidden: the places under the lens are left out, so whoever counts them gets 1,204 and the one in the lens is one of them, seen close to.
    const r = dice(3), N = 1204, top = from + 44, H = to - top - 62, lens = { x: w - 232, y: top + H * 0.5, R: Math.min(190, H * 0.46) }, free = (g) => { const at = []; for (let y = top + g / 2; y < top + H; y += g) for (let x = 12 + g / 2; x < w - 12; x += g) if (Math.hypot(x - lens.x, y - lens.y) > lens.R + g * 0.7) at.push([x, y]); return at; };
    let g = 40; while (free(g).length < N) g -= 0.02;
    const spare = free(g), out = new Set([...spare].sort((a, b) => Math.hypot(a[0] - lens.x, a[1] - lens.y) - Math.hypot(b[0] - lens.x, b[1] - lens.y)).slice(0, spare.length - N)), places = spare.filter((p) => !out.has(p)), rare = new Set(); while (rare.size < 31) rare.add(Math.floor(r() * N));
    const bug = (x, y, a, z, c, o) => `<g transform="translate(${f1(x)} ${f1(y)}) rotate(${f1(a)}) scale(${(z / 10).toFixed(3)})" opacity="${o}"><path d="M-3-5l-5-4M-5-1h-6M-5 2l-5 6M3-5l5-4M5-1h6M5 2l5 6" stroke="${c}" stroke-width="1.5" fill="none"/><ellipse cy="2" rx="6" ry="8" fill="${c}"/><circle cy="-7.4" r="3.5" fill="${c}"/><path d="M0-5V10" stroke="${t.bg}" stroke-width="1.3"/></g>`;
    let s = ""; places.forEach(([x, y], n) => { const hot = rare.has(n); s += bug(x + r.of(-1.4, 1.4), y + r.of(-1.4, 1.4), r.of(-32, 32) + (r() < 0.5 ? 180 : 0), g * 0.5 * r.of(0.86, 1.06) * (hot ? 1.2 : 1), hot ? t.hot : t.fg, hot ? 1 : shape === "a4" ? 0.42 : 0.6); });
    must("beetles", (s.match(/<g /g) ?? []).length, 1204); must("green beetles", (s.match(new RegExp(`fill="${t.hot}"/><circle`, "g")) ?? []).length, 31);
    // One of them, close to: a ground beetle, its wing cases ridged and pitted.
    const { x, y, R } = lens, k = R / 172, el = (d, o = "") => `<path d="${d}" fill="none" stroke="${t.bg}" stroke-width="2.4" stroke-linecap="round" ${o}/>`; let ridges = "";
    for (const m of [-1, 1]) for (let i = 1; i <= 5; i++) { const q = i * 7.6 * m; ridges += el(`M${f1(q * 0.72)}-22C${f1(q * 1.12)} 4 ${f1(q * 1.1)} 44 ${f1(q * 0.42)} ${f1(88 - i * 4.5)}`, `stroke-dasharray="${i % 2 ? "1 6" : "none"}"`); }
    const legs = [[-1, -34, -92, -74, -118, -104], [-1, -12, -94, -6, -134, 20], [-1, 16, -88, 54, -102, 121], [1, -34, 92, -74, 118, -104], [1, -12, 94, -6, 134, 20], [1, 16, 88, 54, 102, 121]].map(([m, y0, x1, y1, x2, y2]) => `<path d="M${m * 26} ${y0}L${x1} ${y1}L${x2} ${y2}" fill="none" stroke="${t.hot}" stroke-width="8" stroke-linejoin="round" stroke-linecap="round"/><path d="M${x1} ${y1}L${x2} ${y2}" stroke="${t.hot}" stroke-width="4" stroke-linecap="round" stroke-dasharray="1 9"/>`).join("");
    const big = `<g transform="translate(${f1(x)} ${f1(y)}) scale(${k.toFixed(3)}) rotate(14)">${legs}<path d="M-12-86C-34-118-52-128-70-130M12-86C34-118 52-128 70-130" fill="none" stroke="${t.hot}" stroke-width="5" stroke-linecap="round" stroke-dasharray="7 4"/><path d="M-10-96l-9-15M10-96l9-15" stroke="${t.hot}" stroke-width="7" stroke-linecap="round"/><circle cy="-80" r="21" fill="${t.hot}"/><circle cx="-14" cy="-84" r="5" fill="${t.bg}"/><circle cx="14" cy="-84" r="5" fill="${t.bg}"/><path d="M-31-64Q0-74 31-64L35-34Q0-24-35-34z" fill="${t.hot}"/><path d="M0-27C44-30 58 6 50 42C44 70 22 92 0 98C-22 92-44 70-50 42C-58 6-44-30 0-27z" fill="${t.hot}"/>${el("M0-27V98", 'stroke-width="3"')}${ridges}</g>`;
    // Which of them it is: a green one a little to the left of the lens.
    const [px, py] = [...rare].map((n) => places[n]).filter(([a, b]) => a < x && Math.hypot(a - x, b - y) > R + 60).sort((a, b) => Math.hypot(a[0] - x, a[1] - y) - Math.hypot(b[0] - x, b[1] - y))[0], D = Math.hypot(px - x, py - y), z = Math.atan2(py - y, px - x), q = Math.acos((R - 18) / D), side = (m) => `M${f1(px + 18 * Math.cos(z + m * q))} ${f1(py + 18 * Math.sin(z + m * q))}L${f1(x + R * Math.cos(z + m * q))} ${f1(y + R * Math.sin(z + m * q))}`;
    return `${s}<path d="${side(1)}${side(-1)}" stroke="${t.fg}" stroke-width="2.6"/><circle cx="${f1(px)}" cy="${f1(py)}" r="18" fill="none" stroke="${t.fg}" stroke-width="3.6"/><circle cx="${f1(x)}" cy="${f1(y)}" r="${R}" fill="${t.bg}"/><circle cx="${f1(x)}" cy="${f1(y)}" r="${R}" fill="none" stroke="${t.hot}" stroke-width="5"/>${big}${tag(64, to - 20, `${shape === "a4" ? "Darker" : "Green"}: ${rare.size} of one species`, "start", 28, `font-weight:600;fill:${t.hot}`)}${eg(w - 64, to - 20, t)}`;
  },
};

module.exports = [river, beams, proof, trench, beetles];
