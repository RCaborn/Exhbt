const { dice, curve, poly, f1, EG } = require("../frame.cjs");
const tag = (x, y, t, anchor = "start", size = 24, op = 1, more = "") => `<text x="${f1(x)}" y="${f1(y)}" text-anchor="${anchor}" style="font-size:${size}px;opacity:${op};${more}">${t}</text>`;
const eg = (x, y, anchor = "end") => tag(x, y, EG, anchor, 26, 1, "fill:var(--sub)");
const must = (what, is, want) => { if (is !== want) throw new Error(`${what}: ${is}, should be ${want}`); };
const sum = (a) => a.reduce((x, y) => x + y, 0);
const shuffled = (r, n) => { const a = Array.from({ length: n }, (_, i) => i); for (let i = n - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/* Education: one classroom twice. 14 pairs of desks are 28; a speech bubble's area is how often that child spoke. */
const talk = {
  id: "education", set: "course", name: "Education", alt: "The same classroom of 28 desks in week 1 and week 10, with a speech bubble on each desk that is larger the more often that child spoke. The quiet 14 are filled in: small dots in week 1, and in week 10 speech bubbles of all sizes, some still small.", tone: "mint", did: "You got the quiet half of the class talking.", cv: "Good with children", around: ["Safeguarding", "Teamwork"], end: "Show them week 10.", size: { post: 104, story: 112 },
  draw({ w, from, to, t, shape, story }) {
    const thin = shape === "a4" ? 2 : 1.7, r = dice(11), M = 44, gap = 40, W = (w - 2 * M - gap) / 2, top = from + (story ? 78 : 72), H = to - top - 52, front = 50, pad = 12, aisle = 13;
    const pw = (W - 2 * pad - 3 * aisle) / 4, sw = pw / 2, ph = (H - front - 4) / 4, places = [];
    for (let row = 0; row < 4; row++) for (let c = 0; c < 4; c++) { if ((row === 0 && c === 3) || (row === 3 && c === 0)) continue; for (const s of [0, 1]) places.push({ x: pad + c * (pw + aisle) + (s + 0.5) * sw, y: front + row * ph, row, c, s }); }
    must("desks", places.length, 28);
    const quiet = new Set([0, 3, 5, 6, 9, 10, 13, 15, 17, 18, 20, 23, 25, 26]); must("the quiet half", quiet.size, 14);
    // Real classes don't all come along at the same speed: two of the quiet ones hardly speak more than before, two speak more than anybody.
    const later = [7, 4, 8, 2, 6, 5, 9, 3, 7, 5, 2, 8, 4, 6], loud = [...quiet]; must("bubbles of the quiet half", later.length, 14);
    const said = places.map((_, i) => (quiet.has(i) ? [1, later[loud.indexOf(i)]] : [5 + Math.floor(r() * 5), 4 + Math.floor(r() * 4)]));
    if (later.some((n) => n < 2)) throw new Error("somebody quiet stayed as quiet");
    const most = Math.max(...said.flat()), big = Math.min(sw * 0.5 - 1, ph * 0.36), R = (n) => big * Math.sqrt(n / most);
    let drawn = 0;
    const room = (x0, wk) => {
      let desks = "", talkers = "";
      places.forEach((p, i) => {
        const dh = ph * 0.42, cy = p.y + ph * 0.8, hr = 7;
        if (p.s === 0) desks += `<rect x="${f1(p.x - sw / 2 + 1)}" y="${f1(p.y + ph * 0.16)}" width="${f1(pw - 2)}" height="${f1(dh)}" rx="4" fill="${t.wash}" stroke="${t.mid}" stroke-width="${thin}"/><path d="M${f1(p.x + sw / 2)} ${f1(p.y + ph * 0.16)}v${f1(dh)}" stroke="${t.mid}" stroke-width="${thin}"/>`;
        // The child from above: shoulders and a head, turned to the front.
        desks += `<ellipse cx="${f1(p.x)}" cy="${f1(cy + 2)}" rx="${f1(hr * 2.1)}" ry="${f1(hr * 0.95)}" fill="${t.bg}" stroke="${t.mid}" stroke-width="2"/><circle cx="${f1(p.x)}" cy="${f1(cy - 1)}" r="${hr}" fill="${t.bg}" stroke="${t.mid}" stroke-width="2"/>`;
        const n = said[i][wk], q = R(n), hot = quiet.has(i), by = p.y + ph * 0.37, m = p.s ? -1 : 1; drawn++;
        // A bubble: a circle and a short tail to one side, towards the child.
        const on = (a, z = q) => [p.x - m * z * Math.sin(a), by + z * Math.cos(a)], a1 = on(0.98), a2 = on(0.38), tip = on(0.62, q + Math.min(11, q * 0.6));
        const d = n === 1 ? `<circle cx="${f1(p.x)}" cy="${f1(by)}" r="${f1(q)}" ` : `<path d="M${f1(a1[0])} ${f1(a1[1])}A${f1(q)} ${f1(q)} 0 1 ${m > 0 ? 1 : 0} ${f1(a2[0])} ${f1(a2[1])}L${f1(tip[0])} ${f1(tip[1])}z" stroke-linejoin="round" `;
        talkers += d + (hot ? `fill="${t.hot}"/>` : `fill="${t.bg}" stroke="${t.mid}" stroke-width="2.6"/>`);
      });
      const tx = W * 0.36, tw = 120, th = front * 0.44, dx = pad + 3 * (pw + aisle), shelf = [pad, front + 3 * ph + ph * 0.3];
      let books = ""; for (let i = 0; i < 13; i++) books += `<path d="M${f1(shelf[0] + 8 + i * 6.6)} ${f1(shelf[1] + 4)}v${f1(ph * 0.4 - 8)}" stroke="${t.mid}" stroke-width="${i % 3 ? 2 : 3.4}"/>`;
      const wall = `<path d="M${f1(dx + 24)} 0H0V${f1(H)}H${f1(W)}V0H${f1(dx + 24 + 62)}" fill="none" stroke="${t.fg}" stroke-width="4"/><path d="M${f1(dx + 24)} 0v62A62 62 0 0 0 ${f1(dx + 86)} 0" fill="none" stroke="${t.fg}" stroke-width="2.4"/>
        <path d="M${f1(tx - 70)} 5h${tw + 140}" stroke="${t.fg}" stroke-width="5"/><rect x="${f1(tx)}" y="${f1(front * 0.34)}" width="${tw}" height="${f1(th)}" rx="4" fill="${t.bg}" stroke="${t.fg}" stroke-width="2.6"/><rect x="${f1(tx + 14)}" y="${f1(front * 0.34 + th * 0.24)}" width="${f1(th * 0.42)}" height="${f1(th * 0.52)}" fill="none" stroke="${t.fg}" stroke-width="1.8"/><circle cx="${f1(tx + tw - 18)}" cy="${f1(front * 0.34 + th / 2)}" r="${f1(th * 0.2)}" fill="none" stroke="${t.fg}" stroke-width="1.8"/>
        <rect x="${f1(shelf[0])}" y="${f1(shelf[1])}" width="${f1(pw - 8)}" height="${f1(ph * 0.4)}" fill="none" stroke="${t.mid}" stroke-width="2"/>${books}`;
      return `<g transform="translate(${f1(x0)} ${f1(top)})">${wall}${desks}${talkers}</g>`;
    };
    const s = room(M, 0) + room(M + W + gap, 1); must("children drawn", drawn, 56);
    return `${s}${tag(M - 1, top - 17, "Week 1", "start", 34, 1, "font-weight:600")}${tag(M + W + gap - 1, top - 17, "Week 10", "start", 34, 1, "font-weight:600")}${tag(M, to - 17, "A bigger bubble: that child spoke more. Filled in: the quiet 14", "start", 24)}${eg(w - M, to - 17)}`;
  },
};

/* Politics: 12 + 15 + 18 + 21 + 24 seats are 90; three wards of benches, two aisles, and the cord of the telephone up one of them. */
const chamber = {
  id: "politics", set: "course", name: "Politics", alt: "A council chamber from above with 90 seats in a half circle, 61 of them filled in green for the councillors who picked up, and a telephone in the middle with its coiled cord running up an aisle.", tone: "paper", did: "You rang 90 councillors.", cv: "Confident on the phone", around: ["Word processing", "French (basic)"], end: "Show them the 61.", size: { post: 128, story: 138 },
  draw({ w, from, to, t, story }) {
    const r = dice(5), cx = w / 2, cy = to - (story ? 40 : 30), out = Math.min(cy - from - (story ? 96 : 66), 484) - 20, inn = out * 0.43, rows = [12, 15, 18, 21, 24], step = (out - inn) / 4, lane = story ? 50 : 45, seats = [];
    must("seats", sum(rows), 90);
    rows.forEach((n, k) => { const R = inn + k * step, g = lane / 2 / R, each = n / 3; for (let s = 0; s < 3; s++) { const a0 = Math.PI * (1 + s / 3) + (s ? g : 0), a1 = Math.PI * (1 + (s + 1) / 3) - (s < 2 ? g : 0); for (let i = 0; i < each; i++) seats.push({ a: a0 + ((i + 0.5) * (a1 - a0)) / each, R, k, wide: ((a1 - a0) * R) / each, a0, a1 }); } });
    // Who didn't pick up: a few here and there, as it goes.
    const no = new Set(shuffled(r, 90).slice(0, 29)); must("picked up", 90 - no.size, 61);
    const seat = (yes, z) => { const c = yes ? t.hot : t.fg, f = yes ? t.hot : "none"; return `<rect x="${f1(-z * 0.36)}" y="${f1(-z * 0.3)}" width="${f1(z * 0.72)}" height="${f1(z * 0.56)}" rx="${f1(z * 0.16)}" fill="${f}" stroke="${c}" stroke-width="2"/><path d="M${f1(-z * 0.47)} ${f1(-z * 0.1)}V${f1(z * 0.2)}Q${f1(-z * 0.47)} ${f1(z * 0.47)} ${f1(-z * 0.2)} ${f1(z * 0.47)}H${f1(z * 0.2)}Q${f1(z * 0.47)} ${f1(z * 0.47)} ${f1(z * 0.47)} ${f1(z * 0.2)}V${f1(-z * 0.1)}" fill="none" stroke="${c}" stroke-width="${yes ? 4 : 2}" stroke-linecap="round"/>`; };
    let s = "", n = [0, 0];
    seats.forEach((q, i) => { const yes = !no.has(i), z = Math.min(q.wide * 0.84, step * 0.6); n[+yes]++; s += `<g transform="translate(${f1(cx + q.R * Math.cos(q.a))} ${f1(cy + q.R * Math.sin(q.a))}) rotate(${f1((q.a * 180) / Math.PI + 90)}) scale(1 -1)"><g transform="scale(1 -1)">${seat(yes, z)}</g></g>`; });
    must("seats that picked up", n[1], 61); must("seats that did not", n[0], 29);
    // The desks: one curved bench in front of each block.
    let bench = ""; const done = new Set();
    for (const q of seats) { const key = q.k + ":" + q.a0; if (done.has(key)) continue; done.add(key); const R = q.R - step * 0.46, p = (a) => `${f1(cx + R * Math.cos(a))} ${f1(cy + R * Math.sin(a))}`; bench += `<path d="M${p(q.a0 + 0.01)}A${f1(R)} ${f1(R)} 0 0 1 ${p(q.a1 - 0.01)}" fill="none" stroke="${t.fg}" stroke-width="2.4" stroke-linecap="round"/>`; }
    // The telephone from above, its receiver lifted off, and the cord.
    const z = inn / 190, base = `<g transform="translate(${f1(cx - 34 * z)} ${f1(cy - 62 * z)}) scale(${z.toFixed(3)})"><path d="M-66-50H66Q76-50 78-40L86 46Q87 58 75 58H-75Q-87 58-86 46L-78-40Q-76-50-66-50z" fill="#fff" stroke="${t.fg}" stroke-width="4" stroke-linejoin="round"/><path d="M-56-38H-34Q-28-38-29-30L-30-20Q-34 2-31 24L-30 36Q-29 45-38 45H-64Q-73 45-72 36L-70 24Q-60 2-61-20L-62-30Q-62-38-56-38z" fill="none" stroke="${t.fg}" stroke-width="3" stroke-linejoin="round"/><rect x="-10" y="-37" width="72" height="20" rx="3" fill="none" stroke="${t.fg}" stroke-width="3"/>${Array.from({ length: 12 }, (_, i) => `<rect x="${-10 + (i % 3) * 26}" y="${-7 + Math.floor(i / 3) * 14}" width="20" height="9" rx="3" fill="${t.fg}"/>`).join("")}</g>`;
    const hx = cx + 92 * z, hy = cy - 66 * z, hand = `<g transform="translate(${f1(hx)} ${f1(hy)}) rotate(74) scale(${z.toFixed(3)})"><path d="M-66-8Q-66-20-54-20H-34Q-24-20-22-10Q0-3 22-10Q24-20 34-20H54Q66-20 66-8V10Q66 22 54 22H-54Q-66 22-66 10z" transform="scale(1 -1)" fill="${t.hot}" stroke="${t.fg}" stroke-width="4" stroke-linejoin="round"/></g>`;
    // The cord: out of the receiver, up one aisle, round behind the back row and down the other to the telephone.
    const at = (deg, R) => [cx + R * Math.cos((deg * Math.PI) / 180), cy + R * Math.sin((deg * Math.PI) / 180)], back = out + (story ? 46 : 40);
    const path = [[hx - 14 * z, hy - 64 * z], at(300, inn * 0.88), at(300, inn + step), at(300, out - step), at(299.6, out - 4), at(297, back - 8), ...[291, 283, 275, 265, 257, 249].map((d) => at(d, back)), at(243, back - 8), at(240.4, out - 4), at(240, out - step), at(240, inn + step), at(240, inn * 0.94), [cx - 84 * z, cy - 114 * z]];
    return `${bench}${s}${base}${coil(path, story ? 10 : 8.5, 9, t.fg, 2.6)}${hand}${tag(60, from + (story ? 118 : 88), String(n[1]), "start", story ? 112 : 96, 1, `font-family:Bricolage;font-weight:600;letter-spacing:-.05em;fill:${t.hot}`)}${tag(64, from + (story ? 160 : 126), "picked up", "start", 30, 1, `font-weight:600;fill:${t.hot}`)}${tag(64, from + (story ? 204 : 166), `${n[0]} didn’t`, "start", 28)}${eg(w - 44, from + (story ? 60 : 44))}`;
  },
};
/** A coiled cord along a line. */
function coil(points, amp, pitch, colour, thick) {
  const line = []; for (let i = 0; i < points.length - 1; i++) { const p0 = points[i - 1] ?? points[i], p1 = points[i], p2 = points[i + 1], p3 = points[i + 2] ?? p2; for (let k = 0; k < 40; k++) { const u = k / 40, u2 = u * u, u3 = u2 * u; line.push([0, 1].map((d) => 0.5 * (2 * p1[d] + (p2[d] - p0[d]) * u + (2 * p0[d] - 5 * p1[d] + 4 * p2[d] - p3[d]) * u2 + (3 * p1[d] - p0[d] - 3 * p2[d] + p3[d]) * u3))); } } line.push(points.at(-1));
  const L = [0]; for (let i = 1; i < line.length; i++) L.push(L[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  const pts = []; let j = 1; for (let s = 0; s < L.at(-1); s += pitch / 14) { while (L[j] < s) j++; const f = (s - L[j - 1]) / (L[j] - L[j - 1] || 1), a = line[j - 1], b = line[j], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, T = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], th = (s / pitch) * 2 * Math.PI, e = Math.min(1, s / 26, 0.12 + (L.at(-1) - s) / 26), x = a[0] + (b[0] - a[0]) * f, y = a[1] + (b[1] - a[1]) * f; pts.push([x - T[1] * amp * e * Math.sin(th) + T[0] * amp * 0.55 * e * Math.cos(th), y + T[0] * amp * e * Math.sin(th) + T[1] * amp * 0.55 * e * Math.cos(th)]); }
  return `<path d="${poly(pts)}" fill="none" stroke="${colour}" stroke-width="${thick}" stroke-linejoin="round" stroke-linecap="round"/>`;
}

/* Film: twelve rows of forty-five are 540 minutes. A box of 154 by 100 holds each shot, cut to 154 by 83, which is 1.85 to 1. */
const film = {
  id: "film", set: "course", name: "Film and media", alt: "540 small frames, one for each minute of nine hours, four of them green, with lines down to an editing timeline of four shots and their sound: a woman walking to a house on a hill, the back of her head as she looks at it, her face, and somebody in a doorway.", tone: "ink", did: "You shot nine hours for four minutes.", cv: "Video editing", around: ["Own camera", "Sound editing"], end: "Show them the four minutes.", size: { post: 104, story: 108 }, wide: 980,
  draw({ w, from, to, t, shape, story }) {
    const sheet = shape === "a4", r = dice(21), cols = 45, rows = 12, M = 44, pitch = (w - 2 * M + 2.4) / cols, fw = pitch - 2.4, fh = fw * 0.54, room = to - from, foot = to - 20;
    const top = from + (story ? 52 : sheet ? 50 : 44), bw = (w - 2 * M - 9) / 4, bh = bw * 0.54, bx = (i) => M + i * (bw + 3), sound = sheet ? 56 : 42, sTop = foot - 36 - sound - 6 - bh, fly = sheet ? 62 : 48;
    const rowp = Math.min(fh + 12, (sTop - fly - top - fh) / (rows - 1)), X = (c) => M + c * pitch, Y = (k) => top + k * rowp, end = Y(rows - 1) + fh;
    if (rowp < fh + 1.5) throw new Error("the rows of film touch: " + room);
    const used = [[5, 2], [16, 7], [28, 4], [39, 9]]; must("minutes used", used.length, 4);
    // On the screen the drawing is dark on lit green; on paper the light parts are nearly white, so that a printer has little to fill.
    const ink = sheet ? t.fg : t.bg, sky = sheet ? "#dbfaee" : t.hot, mid = sheet ? "#8ed9bf" : t.mid, wall = sheet ? "#8ed9bf" : t.bg, floor = sheet ? "#dbfaee" : t.mid, trace = sheet ? ink : t.mid;
    // The shots, large. The same four stand, tiny, in the grid. She has the same long hair in all three she is in.
    const shots = [
      // Wide: a house on a hill, one window lit, her on the path.
      () => `<circle cx="118" cy="30" r="10" fill="${ink}" opacity=".16"/><path d="M0 78C28 72 44 56 74 54C104 52 124 66 154 60V100H0z" fill="${mid}"/><path d="M0 90C40 86 66 80 98 82C124 84 138 80 154 78V100H0z" fill="${ink}"/><path d="M62 56V38L74 28L86 38V55z" fill="${ink}"/><path d="M79 36v-12h4v16z" fill="${ink}"/><rect x="67" y="41" width="5" height="6" fill="${sky}"/><path d="M76 55C78 64 60 70 66 78C68 82 60 86 52 90" fill="none" stroke="${ink}" stroke-width="1.6"/><path d="M106 56v-17M106 45l-7-7M106 48l8-9M106 41l-4-7M106 39l3-6" stroke="${ink}" stroke-width="1.5" fill="none" stroke-linecap="round"/><g fill="${ink}"><path d="M40 63.500C36.500 63.500 36.200 67 36.200 69.500L35.200 75.500H44.800L43.800 69.500C43.800 67 43.500 63.500 40 63.500z"/><path d="M36.400 75H43.600L45.600 84.500H34.400z"/><path d="M37.600 84h1.600v5.500h-1.600zM41 84h1.600v5.500H41z"/></g>`,
      // From behind her, over the shoulder: the same house, nearer.
      () => `<path d="M0 84C50 78 104 74 154 66V100H0z" fill="${mid}"/><path d="M94 74V39L117 21L140 39V69z" fill="${ink}"/><path d="M126 32V14h7v24z" fill="${ink}"/><rect x="102" y="44" width="10" height="12" fill="${sky}"/><path d="M107 44v12M102 50h10" stroke="${ink}" stroke-width="1.2"/><path d="M121 50h9v20.300l-9 1.300z" fill="${mid}"/>
        <path d="M-2 100C0 82 14 76 30 73H66C82 76 95 82 97 100z" fill="${ink}"/><path d="M48 12C34 12 27 22 27 35C27 48 23 58 19 68C16 76 17 82 13 89C20 87 26 88 31 90.500C37 87 43 91 49 89.500C55 91.500 60 87.500 66 90C71 88 77 86.500 84 89C80 82 80 76 77 68C73 58 69 48 69 35C69 22 62 12 48 12z" fill="${mid}" stroke="${ink}" stroke-width="1.800" stroke-linejoin="round"/><path d="M48 13C49 18 48.500 23 48 27M44 21C34 32 37 54 27 76M41 40C40 56 37 66 34 82M52 21C62 32 59 54 69 76M55 40C56 56 59 66 61 82M48 36C46 52 49 66 47 82" stroke="${ink}" stroke-width="1.400" fill="none" stroke-linecap="round"/>`,
      // Close: her face from the side, the light on it.
      () => `<path d="M154 0V100H84C88 90 86 86 78 87C68 89 57 90 54 84C52 80 55 78 53 75C51 73 49 72 50 69C51 67 53 67 52 65C50 63 48 62 49 59C50 56 52 55 51 53C46 52 38 51 38 47C38 43 47 36 49 29C50 24 47 18 50 10C51 6 53 3 56 0z" fill="${ink}"/><path d="M57 0C62 12 82 10 92 24C102 38 96 58 104 76C107 84 106 92 104 100H154V0z" fill="${mid}"/><path d="M72 0C92 6 108 18 112 40C115 60 116 80 122 100M94 0C114 10 126 24 130 48C133 66 134 84 140 100M118 0C136 12 144 30 148 56" stroke="${ink}" stroke-width="1.5" fill="none"/><path d="M56.500 29.500C61 29 66 30 70 33.500C66 35.500 62 36.600 58 36.500C59.500 34 59 31.500 56.500 29.500z" fill="${sky}"/><ellipse cx="60.300" cy="33" rx="1.700" ry="3.500" fill="${ink}"/><path d="M54.500 28.500C60 26.500 67 28 71.500 33.500" stroke="${sky}" stroke-width="1.400" fill="none" stroke-linecap="round"/><path d="M55.500 28L51.500 26.500M58 27.300L55 24.500" stroke="${sky}" stroke-width="1" stroke-linecap="round"/><path d="M55 21C60 16.500 67 17 74 21.500" fill="none" stroke="${sky}" stroke-width="2.200" stroke-linecap="round"/><path d="M53 48.500C53.500 46 56.500 46 57 48.500" stroke="${sky}" stroke-width="1.100" fill="none" stroke-linecap="round"/><path d="M52.500 65.500C55 66.500 58 66.300 60.500 65" stroke="${sky}" stroke-width="1.200" fill="none" stroke-linecap="round"/>`,
      // The doorway, and the light across the floor.
      () => `<rect width="154" height="100" fill="${wall}"/><path d="M58 14H94V66H58z" fill="${sky}"/><path d="M58 66H94L128 100H20z" fill="${floor}"/><path d="M94 14L108 8.500V78L94 66z" fill="${sheet ? "#5cbfa0" : mid}" ${sheet ? "" : 'opacity=".55"'}/><g fill="${ink}"><circle cx="75" cy="27" r="5"/><path d="M66 50L68 35.500Q75 30.500 82 35.500L84 50H81L79.600 41V66H76L75 52L74 66H70.400V41L69 50z"/><path d="M70 66H80L90 100H56z" opacity="${sheet ? 0.45 : 0.85}"/></g><path d="M0 66H58M108 78L130 100" stroke="${trace}" stroke-width="1" opacity=".6"/><rect x="18" y="22" width="20" height="26" fill="none" stroke="${trace}" stroke-width="1.2" opacity=".7"/>`,
    ];
    // The rushes: a set-up is a slate and then its takes, so its frames look alike.
    const grey = (o) => (sheet ? `rgb(14 15 18 / ${o})` : `rgb(255 255 255 / ${o})`), g1 = grey(0.42), g3 = grey(0.82);
    const hints = [
      (v) => `<path d="M0 ${66 + v}H154V100H0z" fill="${g1}"/><circle cx="${42 + v * 3}" cy="42" r="14" fill="${g3}"/>`,
      (v) => `<circle cx="${74 + v}" cy="38" r="15" fill="${g3}"/><path d="M${48 + v} 100V78Q${74 + v} 48 ${100 + v} 78V100z" fill="${g3}"/>`,
      (v) => `<path d="M${40 + v} 100C${22 + v} 60 ${32 + v} 18 ${78 + v} 18C${124 + v} 18 ${128 + v} 60 ${110 + v} 100z" fill="${g3}"/>`,
      (v) => `<path d="M0 70H154V100H0z" fill="${g1}"/><path d="M${58 + v} 70V42L${84 + v} 20L${110 + v} 42V70z" fill="${g3}"/>`,
      (v) => `<circle cx="44" cy="${42 + v / 2}" r="14" fill="${g3}"/><path d="M20 100V80Q44 54 68 80V100z" fill="${g3}"/><circle cx="110" cy="${38 + v / 2}" r="14" fill="${g1}"/><path d="M86 100V76Q110 50 134 76V100z" fill="${g1}"/>`,
      (v) => `<path d="M${56 + v} 18H${98 + v}V74H${56 + v}z" fill="${g3}"/><path d="M${56 + v} 74H${98 + v}L${124 + v} 100H${30 + v}z" fill="${g1}"/>`,
    ];
    const slate = `<path d="M34 46H120V84H34z" fill="${g3}"/><path d="M32 36L116 14L120 27L36 44z" fill="${g3}"/>`, box = `x="0" y="8.500" width="154" height="83"`;
    let small = "", n = 0, left = 0, kind = 0, v = 0, was = -1; const hot = new Map(used.map(([c, k], i) => [k * cols + c, i]));
    // The set-up each used minute came from: 0 the wide, 1 from behind, 2 the face, 3 the door.
    const near = [3, 1, 2, 5];
    for (let m = 0; m < rows * cols; m++) {
      let isSlate = false; if (left === 0) { left = 4 + Math.floor(r() * 7); do kind = Math.floor(r() * hints.length); while (kind === was); was = kind; v = r.of(-8, 8); isSlate = true; } left--;
      const u = [...hot.entries()].find(([at]) => Math.abs(at - m) <= 3 && Math.floor(at / cols) === Math.floor(m / cols));
      const c = m % cols, k = Math.floor(m / cols), big = hot.get(m); n++;
      if (big != null) { small += `<rect x="${f1(X(c) - 1.6)}" y="${f1(Y(k) - 1.6)}" width="${f1(fw + 3.2)}" height="${f1(fh + 3.2)}" fill="${t.hot}"/>`; continue; }
      small += `<svg x="${f1(X(c))}" y="${f1(Y(k))}" width="${f1(fw)}" height="${f1(fh)}" viewBox="0 8.5 154 83" preserveAspectRatio="none"><rect ${box} fill="${grey(sheet ? 0.08 : 0.15)}"/>${u ? hints[near[u[1]]](u[1] * 3) : isSlate ? slate : hints[kind](v + r.of(-2, 2))}</svg>`;
    }
    must("minutes", n, 9 * 60);
    let lines = "", strip = "";
    used.forEach(([c, k], i) => { const a = X(c) - 1.1, b = X(c) + fw + 1.1, y = Y(k) + fh + 1.6, e = end + 8, L = bx(i), R = L + bw; lines += `<path d="M${f1(a)} ${f1(y)}V${f1(e)}L${f1(L)} ${f1(sTop - 1)}M${f1(R)} ${f1(sTop - 1)}L${f1(b)} ${f1(e)}V${f1(y)}" fill="none" stroke="${t.hot}" stroke-width="2.4" stroke-linejoin="round"/>`; });
    const wedge = used.map(([c], i) => `<path d="M${f1(X(c) - 1)} ${f1(end + 8)}L${f1(bx(i))} ${f1(sTop)}H${f1(bx(i) + bw)}L${f1(X(c) + fw + 1)} ${f1(end + 8)}z" fill="${t.wash}"/>`).join("");
    shots.forEach((d, i) => { strip += `<svg x="${f1(bx(i))}" y="${f1(sTop)}" width="${f1(bw)}" height="${f1(bh)}" viewBox="0 8.5 154 83" preserveAspectRatio="xMidYMid slice"><rect width="154" height="100" fill="${sky}"/>${d()}</svg>${sheet ? `<rect x="${f1(bx(i) + 1)}" y="${f1(sTop + 1)}" width="${f1(bw - 2)}" height="${f1(bh - 2)}" fill="none" stroke="${ink}" stroke-width="2"/>` : ""}`; });
    // The sound under each shot: wind on the hill, her steps, her breath, a door.
    const loud = [(u) => 0.3 + 0.16 * Math.sin(u * 9) + 0.1 * Math.sin(u * 23), (u) => 0.1 + 0.62 * Math.exp(-((((u * 6) % 1) - 0.2) ** 2) * 60), (u) => 0.08 + 0.34 * Math.max(0, Math.sin(u * 4 * Math.PI)), (u) => (u < 0.18 ? 0.07 : 0.07 + 0.9 * Math.exp(-(u - 0.18) * 5.5))], sy = sTop + bh + 6 + sound / 2; let wave = "";
    for (let i = 0; i < 4; i++) { wave += `<rect x="${f1(bx(i))}" y="${f1(sy - sound / 2)}" width="${f1(bw)}" height="${sound}" fill="${t.wash}"/>`; let d = ""; for (let x = 3; x < bw - 2; x += 4) { const a = Math.max(1.2, loud[i](x / bw) * r.of(0.55, 1) * (sound / 2 - 3)); d += `M${f1(bx(i) + x)} ${f1(sy - a)}V${f1(sy + a)}`; } wave += `<path d="${d}" stroke="${sheet ? t.hot : t.mid}" stroke-width="2.4"/>`; }
    return `${wedge}${small}${lines}${strip}${wave}${tag(M, foot, "Each small frame is one minute", "start", 24)}${eg(w - M, foot)}`;
  },
};

/* Ecology: a bat's calls up to 80 kHz, over four hours, and under them the bat. The tail of the call tells the two pipistrelles apart. */
const bats = {
  id: "ecology", set: "course", name: "Ecology", alt: "Bat calls from 10pm to 2am as a detector records them, in 15 groups, one for each pass. Each call is a steep sweep down with a flat tail: 11 passes of common pipistrelles at 45 kHz, and 4 of soprano pipistrelles at 55 kHz in heavier green. Under them flies a large green pipistrelle, its wings spread.", tone: "ink", did: "You counted bats until 2am.", cv: "Flexible", around: ["Own car", "Good timekeeping"], end: "Show them the bats.", size: { post: 124, story: 138, a4: 128 },
  draw({ w, from, to, t, shape, story }) {
    const sheet = shape === "a4", r = dice(9), L = 96, Rr = w - 40, foot = to - 20, top = from + (story ? 84 : sheet ? 78 : 60), bot = foot - 78, X = (h) => L + 26 + ((h - 22) / 4) * (Rr - L - 46), Y = (k) => bot - (k / 80) * (bot - top);
    let grid = "";
    for (const k of [0, 20, 40, 60, 80]) grid += `<path d="M${L} ${f1(Y(k))}H${w}" stroke="${t.hair}" stroke-width="2"/>${tag(L - 14, Y(k) + 8, String(k), "end", 23)}`;
    [["10pm", 22], ["11pm", 23], ["midnight", 24], ["1am", 25], ["2am", 26]].forEach(([n, h]) => { grid += `<path d="M${f1(X(h))} ${f1(bot)}v10" stroke="${t.fg}" stroke-width="2.4"/>${tag(X(h) + (h === 26 ? 20 : 0), bot + 35, n, h === 26 ? "end" : "middle", 24)}`; });
    // One call: a steep sweep down that bends into a flat tail, like a hockey stick.
    const call = (x, hi, tail, z, c, o, th) => { const a = [x, Y(hi)], b = [x + 2.6 * z, Y(tail + (hi - tail) * 0.42)], d = [x + 13 * z, Y(tail)]; return `<path d="M${f1(a[0])} ${f1(a[1])}C${f1(x + 0.6 * z)} ${f1(a[1] + (b[1] - a[1]) * 0.4)} ${f1(x + 1.5 * z)} ${f1(a[1] + (b[1] - a[1]) * 0.7)} ${f1(b[0])} ${f1(b[1])}C${f1(x + 3.6 * z)} ${f1(Y(tail + 2.4))} ${f1(x + 4.6 * z)} ${f1(Y(tail + 0.4))} ${f1(d[0])} ${f1(d[1])}" fill="none" stroke="${c}" stroke-width="${th}" stroke-linecap="round" stroke-linejoin="round" opacity="${o.toFixed(2)}"/>`; };
    const passes = []; let s = "";
    // Sixteen places in the night, a pass in each but one: before midnight the common one, after it both.
    for (let i = 0; i < 16; i++) { if (i === 7) continue; const hot = [8, 10, 13, 15].includes(i); passes.push({ h: 22 + (i + 0.5) / 4 + r.of(-0.02, 0.02), tail: hot ? r.of(54.6, 55.6) : r.of(44.5, 45.8), n: hot ? 4 : 3 + Math.floor(r() * 2), hot }); }
    for (const p of passes) { const gap = 12, x = X(p.h) - ((p.n - 1) * gap + 10) / 2; for (let i = 0; i < p.n; i++) { const e = Math.sin((Math.PI * (i + 0.8)) / (p.n + 0.6)); s += call(x + i * gap, p.tail + 6 + (p.hot ? 18 : 24) * e * r.of(0.88, 1), p.tail + r.of(-0.25, 0.25), 1, p.hot ? t.hot : t.fg, p.hot ? 1 : 0.62 + 0.24 * e, p.hot ? 4 : 2.4); } }
    must("passes", passes.length, 15); must("passes of the soprano", passes.filter((p) => p.hot).length, 4); must("all of them after midnight", passes.filter((p) => p.hot && p.h > 24).length, 4);
    // The bat has the room under the calls to itself.
    const low = Y(43) + 4, k = Math.min(0.98, (bot - 8 - low) / 250);
    return `${grid}${s}${bat(X(24), low + 114 * k, k, t)}${tag(L - 14, Y(80) + 36, "kHz", "end", 23)}${tag(L, Y(80) - 16, "Common pipistrelle, 45 kHz", "start", 25)}${tag(w - 40, Y(80) - 16, "Soprano pipistrelle, 55 kHz", "end", 25, 1, `font-weight:600;fill:${t.hot}`)}${tag(L, foot, "Each group is one pass, calls not to time", "start", 24)}${eg(w - 40, foot)}`;
  },
};
/** A pipistrelle from above, wings spread: arm, thumb, four long fingers, the skin between them, the tail inside its own skin. */
function bat(x, y, k, t) {
  const line = (d, o, th) => `<path d="${d}" fill="none" stroke="${t.hot}" stroke-width="${f1(th / k)}" stroke-linecap="round" stroke-linejoin="round" opacity="${o}"/>`;
  const edge = "M182-96C260-112 360-96 452-20C410-14 376 20 352 78C318 40 262 56 224 112C178 78 104 82 54 122C36 124 14 126 0 136", skin = "M0-40L20-40C60-62 120-66 182-96C260-112 360-96 452-20C410-14 376 20 352 78C318 40 262 56 224 112C178 78 104 82 54 122C36 124 14 126 0 136z";
  const bones = ["M182-96C240-86 330-70 452-20", "M182-96C244-60 316 0 352 78", "M182-96C204-30 220 46 224 112", "M13 62C26 74 40 98 54 122"];
  const along = (b, u) => [0, 1].map((d) => (1 - u) ** 3 * b[0][d] + 3 * (1 - u) ** 2 * u * b[1][d] + 3 * (1 - u) * u * u * b[2][d] + u ** 3 * b[3][d]);
  const joints = [[[182, -96], [240, -86], [330, -70], [452, -20]], [[182, -96], [244, -60], [316, 0], [352, 78]], [[182, -96], [204, -30], [220, 46], [224, 112]]].flatMap((b) => [0.4, 0.72].map((u) => along(b, u)));
  // The arm is the thickest bone: shoulder, elbow, wrist, and the thumb at the wrist.
  const half = `<path d="${skin}" fill="${t.bg}"/><path d="${skin}" fill="${t.hot}" opacity=".3"/>${line(edge, 1, 2.6)}${line("M20-40C60-62 120-66 182-96", 1, 2.6)}${bones.map((d) => line(d, 0.85, 2.2)).join("")}${line("M24-34C52-22 78-6 98 10L182-96C185-104 190-109 196-112", 1, 3.6)}${joints.map(([a, b]) => `<circle cx="${f1(a)}" cy="${f1(b)}" r="4" fill="${t.hot}"/>`).join("")}`;
  const shape = "M0-84C5-84 8-82 11-80C12-88 17-95 25-97C30-89 28-79 21-72C25-62 23-53 18-45C28-34 30 0 23 28C19 48 10 64 0 72C-10 64-19 48-23 28C-30 0-28-34-18-45C-23-53-25-62-21-72C-28-79-30-89-25-97C-17-95-12-88-11-80C-8-82-5-84 0-84z", fur = [];
  for (let row = 0; row < 7; row++) for (let i = -2; i <= 2; i++) { const yy = -32 + row * 13, half = 21 * Math.sqrt(Math.max(0, 1 - ((yy - 2) / 66) ** 2)), xx = (i + (row % 2 ? 0.4 : -0.1)) * (half / 2.6); fur.push(`M${f1(xx)} ${yy}l${f1(xx * 0.03)} 7`); }
  const body = `${line("M0 70V136", 0.85, 2.2)}<path d="${shape}" fill="${t.hot}" stroke="${t.bg}" stroke-width="${f1(3 / k)}" paint-order="stroke"/><path d="${fur.join("")}" stroke="${t.bg}" stroke-width="2.4" stroke-linecap="round" opacity=".6"/><path d="M-17-46C-10-40 10-40 17-46M15-80C17-85 20-88 23-90M-15-80C-17-85-20-88-23-90" fill="none" stroke="${t.bg}" stroke-width="2.4" stroke-linecap="round" opacity=".75"/><circle cx="-9" cy="-73" r="2.4" fill="${t.bg}"/><circle cx="9" cy="-73" r="2.400" fill="${t.bg}"/>`;
  return `<g transform="translate(${f1(x)} ${f1(y)}) scale(${k.toFixed(3)})">${half}<g transform="scale(-1 1)">${half}</g>${body}</g>`;
}

/* English: nine books from the top, every page a line, and the word where it stands. */
const word = {
  id: "english", set: "course", name: "English", alt: "Nine novels as nine bands with a fine line for every page, darker wherever one word stands, and a scrap of a page with the word alone ringed.", tone: "paper", did: "You chased one word through nine novels.", cv: "Written communication", around: ["Proofreading", "Word processing"], end: "Show them the word.", size: { post: 104, story: 108 }, wide: 980,
  draw({ w, from, to, t, story }) {
    const r = dice(31), x0 = 168, top = Math.round(from + (story ? 70 : 52)), pitch = Math.floor((to - top - (story ? 62 : 52)) / 9), H = Math.round(pitch * 0.66);
    // How long each is, and where the word crowds: a share of the way through, how tightly, how often.
    const books = [[416, [[0.5, 0.5, 18]]], [376, [[0.93, 0.07, 26], [0.4, 0.3, 7]]], [402, [[0.08, 0.1, 24], [0.5, 0.3, 6]]], [204, [[0.55, 0.3, 9]]], [186, [[0.9, 0.09, 24], [0.3, 0.2, 3]]], [222, [[0.15, 0.12, 13], [0.7, 0.2, 3]]], [352, [[0.35, 0.05, 15], [0.72, 0.06, 15], [0.5, 0.4, 5]]], [426, [[0.6, 0.4, 9]]], [390, [[0.96, 0.045, 30], [0.68, 0.16, 16], [0.3, 0.2, 5]]]];
    must("novels", books.length, 9);
    let s = "", target;
    books.forEach(([n, crowds], b) => {
      const y = top + b * pitch, on = new Set();
      for (const [at, sd, many] of crowds) for (let i = 0, tries = 0; i < many && tries < 900; tries++) { const p = Math.round(r.n(at, sd) * n); if (p >= 2 && p < n - 1 && !on.has(p)) { on.add(p); i++; } }
      let pages = "", hits = "", drawn = 0;
      for (let p = 0; p < n; p++) { const x = x0 + p * 2 + 0.5; drawn++; if (on.has(p)) hits += `M${x} ${y - 5}V${y + H + 5}`; else pages += `M${x} ${y}V${y + H}`; }
      must("pages", drawn, n);
      s += `<path d="${pages}" stroke="${t.fg}" stroke-width="1" opacity=".34"/><path d="${hits}" stroke="${t.hot}" stroke-width="3"/><path d="M${x0 - 5} ${y - 3}V${y + H + 3}M${x0 + n * 2 + 4} ${y - 3}V${y + H + 3}" stroke="${t.fg}" stroke-width="4"/>${tag(x0 - 20, y + H / 2 + 8, `Novel ${b + 1}`, "end", 24)}`;
      if (b === 4) target = [x0 + Math.max(...on) * 2 + 0.5, y + H / 2, x0 + n * 2 + 6];
    });
    // The scrap: a few lines as they are set, torn off, the word ringed.
    const sx = x0 + 222 * 2 + 54, sw = w - sx - 58, sy = top + 3 * pitch - 6, sh = 3 * pitch - (pitch - H) + 12, f = 28, lh = sh / 4.1;
    const rag = (x, a, b, dir) => { const p = []; for (let y = a; Math.abs(y - b) > 7; y += dir * 8) p.push([x + r.of(-4.5, 4.5), y]); return p; };
    const torn = [[sx, sy], [sx + sw, sy + 3], ...rag(sx + sw, sy + 10, sy + sh, 1), [sx + sw - 2, sy + sh - 2], [sx + 3, sy + sh], ...rag(sx, sy + sh - 8, sy, -1)];
    const set = ["in with the lamp and she", "was <tspan dx=\"11\">alone</tspan><tspan dx=\"11\"> on the step with</tspan>", "the whole winter still to"].map((l, i) => `<text x="${f1(sx + sw / 2)}" y="${f1(sy + lh * (i + 1) + f * 0.42)}" text-anchor="middle" style="font:400 ${f}px 'Liberation Serif',serif">${l}</text>`).join("");
    const wx = sx + sw / 2 - 66, wy = sy + lh * 2 + f * 0.16, ring = `<path d="M${f1(wx - 42)} ${f1(wy + 3)}C${f1(wx - 44)} ${f1(wy - 26)} ${f1(wx + 40)} ${f1(wy - 26)} ${f1(wx + 43)} ${f1(wy - 2)}C${f1(wx + 45)} ${f1(wy + 24)} ${f1(wx - 34)} ${f1(wy + 24)} ${f1(wx - 43)} ${f1(wy - 3)}" fill="none" stroke="${t.hot}" stroke-width="3.6" stroke-linecap="round"/>`;
    return `${s}<path d="${poly(torn)}z" fill="${t.wash}" stroke="${t.fg}" stroke-width="2.4" stroke-linejoin="round"/>${ring}${set}<path d="M${f1(target[2] + 4)} ${f1(target[1])}H${f1(sx - 12)}" stroke="${t.hot}" stroke-width="3"/>${tag(x0 - 6, to - 17, "A line for every page, darker where the word is", "start", 24)}${eg(w - 40, to - 17)}`;
  },
};

/* Linguistics: a vowel chart. F1 grows downwards and F2 from right to left, so the chart lies as the tongue does. */
const scone = {
  id: "linguistics", set: "course", name: "Linguistics", alt: "A vowel chart with 30 speakers in two ringed clouds: 17 who rhyme scone with gone, filled in green, and 13 who rhyme it with bone, with an arrow for the way that vowel moves as it is said. Along the foot, the sound wave of the word.", tone: "ink", did: "You recorded 30 people saying scone.", cv: "Good listener", around: ["Languages: English", "Teamwork"], end: "Show them the vowel.", size: { post: 104, story: 108 }, wide: 980,
  draw({ w, from, to, t, shape, story }) {
    const sheet = shape === "a4", r = dice(17), L = 44, R = w - 104, top = from + (story ? 96 : sheet ? 88 : 78), amp = story ? 38 : sheet ? 42 : 31, mid = to - 46 - amp, bot = mid - amp - 18, X = (f2) => R - ((f2 - 750) / (1550 - 750)) * (R - L), Y = (f1_) => top + ((f1_ - 370) / (710 - 370)) * (bot - top);
    let s = "";
    for (const v of [1400, 1200, 1000, 800]) s += `<path d="M${f1(X(v))} ${f1(top)}v13" stroke="${t.fg}" stroke-width="2.4"/>${tag(X(v), top - 16, String(v), "middle", 23)}`;
    for (const v of [400, 500, 600, 700]) s += `<path d="M${R - 13} ${f1(Y(v))}H${R}" stroke="${t.fg}" stroke-width="2.4"/>${tag(R + 14, Y(v) + 8, String(v), "start", 23)}`;
    s += `<path d="M${L} ${f1(top)}H${f1(R)}V${f1(bot)}" fill="none" stroke="${t.fg}" stroke-width="2.6"/>${tag(L, top - 16, "F2, Hz", "start", 23, 1, "font-weight:600")}${tag(R + 14, top + (Y(400) - top > 34 ? 8 : -16), "F1, Hz", "start", 23, 1, "font-weight:600")}`;
    // The word as sound, along the foot: hiss, the stop held shut, its burst, the vowel ringing, the hum of the n.
    const E = w - 292, wave = []; for (let x = L; x <= E; x += 1.2) { const u = (x - L) / (E - L); let a = 0; if (u < 0.27) a = 0.5 * Math.sin((Math.PI * u) / 0.27) ** 0.6 * r.of(-1, 1); else if (u < 0.36) a = 0.02 * r.of(-1, 1); else if (u < 0.395) a = 0.6 * Math.exp(-(u - 0.36) * 60) * r.of(-1, 1); else { const vow = u < 0.78, e = vow ? Math.min(1, (u - 0.395) / 0.05) * (1 - 0.42 * ((u - 0.395) / 0.385)) : 0.36 * Math.min(1, (1 - u) / 0.12), ph = ((u - 0.395) * 40) % 1; a = e * (vow ? Math.exp(-ph * 2.6) * Math.cos(ph * 2 * Math.PI * 3) : 0.9 * Math.sin(ph * 2 * Math.PI)); } wave.push([x, mid - a * amp]); }
    s += `<path d="${poly(wave)}" fill="none" stroke="${t.sub}" stroke-width="2" stroke-linejoin="round" opacity=".8"/>`;
    [["s", 0.135], ["c", 0.345], ["o", 0.585], ["ne", 0.89]].forEach(([c, u]) => { s += `<text x="${f1(L + u * (E - L))}" y="${f1(to - 18)}" text-anchor="middle" style="font:400 36px 'Liberation Serif',serif;fill:${t.sub}">${c}</text>`; });
    // The bone vowel moves as it is said: one arrow from the middle of its cloud, about 145 Hz in F2 and 70 in F1. The gone vowel stays where it is.
    const G = [985, 62, 612, 34, 0.25], B = [1290, 60, 478, 30, -0.2], go = [[X(1290), Y(478)], [X(1146), Y(410)]], gl = Math.hypot(go[1][0] - go[0][0], go[1][1] - go[0][1]), gu = [(go[1][0] - go[0][0]) / gl, (go[1][1] - go[0][1]) / gl];
    const off = ([x, y]) => { const a = Math.max(0, Math.min(gl, (x - go[0][0]) * gu[0] + (y - go[0][1]) * gu[1])); return Math.hypot(x - go[0][0] - a * gu[0], y - go[0][1] - a * gu[1]); };
    const cloud = (n, m2, s2, m1, s1, rho, clear = () => true) => { const at = []; for (let tries = 0; at.length < n; tries++) { if (tries > 9000) throw new Error("the cloud is too tight"); const a = r.n(), b = r.n(); if (Math.hypot(a, b) > 1.95) continue; const p = [X(m2 + s2 * a), Y(m1 + s1 * (rho * a + Math.sqrt(1 - rho * rho) * b))]; if (clear(p) && at.every((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) > 29)) at.push(p); } return at; };
    const ring = (m2, s2, m1, s1, rho, c) => `<path d="${curve(Array.from({ length: 49 }, (_, i) => { const th = (i / 48) * 2 * Math.PI, a = 2.45 * Math.cos(th), b = 2.45 * Math.sin(th); return [X(m2 + s2 * a), Y(m1 + s1 * (rho * a + Math.sqrt(1 - rho * rho) * b))]; }), 1)}z" fill="${c}" fill-opacity="${sheet ? 0.06 : 0.1}" stroke="${c}" stroke-width="3"/>`;
    const gone = cloud(17, ...G), bone = cloud(13, ...B, (p) => off(p) > 21); must("speakers", gone.length + bone.length, 30);
    s += ring(...B, t.fg) + ring(...G, t.hot);
    const tip = go[1], back = (a, b) => `${f1(tip[0] - gu[0] * a - gu[1] * b)} ${f1(tip[1] - gu[1] * a + gu[0] * b)}`;
    s += bone.map(([x, y]) => `<circle cx="${f1(x)}" cy="${f1(y)}" r="10" fill="${t.bg}" stroke="${t.fg}" stroke-width="3"/>`).join("") + gone.map(([x, y]) => `<circle cx="${f1(x)}" cy="${f1(y)}" r="12" fill="${t.hot}" stroke="${t.bg}" stroke-width="2"/>`).join("");
    s += `<path d="M${f1(go[0][0])} ${f1(go[0][1])}L${back(14, 0)}" stroke="${t.fg}" stroke-width="5" stroke-linecap="round"/><path d="M${f1(tip[0])} ${f1(tip[1])}L${back(24, 11)}L${back(24, -11)}z" fill="${t.fg}"/>`;
    // What the two clouds are, large enough for somebody who has never seen a vowel chart.
    const name = (x, y, n, as, v, anchor, c) => `${tag(x, y, `${n} rhyme it with`, anchor, 30, 1, `font-weight:600;fill:${c}`)}<text x="${f1(x)}" y="${f1(y + 62)}" text-anchor="${anchor}" style="font-size:70px;font-family:Bricolage;font-weight:600;letter-spacing:-.04em;fill:${c}">${as}<tspan style="font:400 40px 'Liberation Serif',serif;letter-spacing:0" dx="14">/${v}/</tspan></text>`;
    return `${s}${name(X(1118), Y(415) + 10, bone.length, "bone", "əʊ", "start", t.fg)}${name(X(1160), Y(640) - (story ? 0 : 6), gone.length, "gone", "ɒ", "end", t.hot)}${eg(w - 44, mid + 9)}`;
  },
};

module.exports = [talk, chamber, film, bats, word, scone];
