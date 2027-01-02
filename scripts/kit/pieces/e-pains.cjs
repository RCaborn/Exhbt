// What bothers students and graduates when they look for work, and what Exhbt does about it. Six pictures with no CV strip: the drawing has all the room from the headline to the closing line.
const { dice, curve, poly, f1, MARK, EG, SAYS } = require("../frame.cjs");
const SERIF = "'Liberation Serif','Times New Roman',serif", BRICO = "Bricolage", MINT = "#4fe9b4", JADE = "#00755d", WASH = "#e3fcf0", INK = "#0e0f12";
/** A word: x, y, what, and how (size, font, weight, fill, anchor, opacity, letter spacing). */
const T = (x, y, s, { size = 24, font = "Inter", weight = 500, fill, a = "start", op = 1, ls = 0 } = {}) => `<text x="${f1(x)}" y="${f1(y)}" text-anchor="${a}" style="font:${weight} ${size}px ${font};${fill ? `fill:${fill};` : ""}opacity:${op};letter-spacing:${ls}em">${s}</text>`;
/** Says that the readings are invented: 26 px at full strength, in the ground's quiet colour. */
const eg = (x, y, t, a = "end", size = 26) => T(x, y, EG, { size, a, fill: t.sub });
const P = (d, stroke, width = 2, more = "") => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" ${more}/>`;

/* ───── 1. Ten thousand words, one mark each, on the pages of a dissertation. Nine of them are in the CV. */
const words = {
  id: "words", set: "pain", name: "10,000 words", tone: "ink", did: "You wrote 10,000 words. Your CV used nine.", end: "Show them the rest.", wide: 972, size: { post: 100, story: 100 },
  alt: "The pages of a dissertation side by side, 10,000 small marks for its words, and nine green threads from nine of them to the one line a CV gives it.",
  draw({ w, from, to, t, shape }) {
    const N = 10000, print = shape === "a4", cols = 8, gap = 12, strip = 92, sy = to - strip - (to > 1100 ? 14 : 4), top = from + (print ? 84 : 52), room = sy - 46 - top, rows = room > 600 ? 4 : 3, pw = Math.min((w - (print ? 112 : 72) - gap * 7) / 8, (room - gap * (rows - 1)) / rows / 1.414), ph = pw * 1.414, left = (w - pw * 8 - gap * 7) / 2, pages = cols * rows;
    const px = pw * 0.09, py = pw * 0.1, tw = pw - px * 2;
    // How long English words are: about 4.7 letters, seldom over 12.
    const LEN = [0.03, 0.18, 0.21, 0.16, 0.11, 0.08, 0.08, 0.055, 0.04, 0.028, 0.015, 0.012];
    const lay = (u) => {
      const r = dice(11), len = () => { let x = r(), i = 0; while (i < 11 && (x -= LEN[i]) > 0) i++; return i + 1; }, out = [], figs = [], pitch = u * 4.75;
      const line = (x0, x1, y, page, last, bold) => { const ws = []; let x = 0; for (;;) { const l = len() * u; if (x + l > x1 - x0) break; ws.push([x, l]); x += l + u * 1.55; } const end = ws.length ? ws[ws.length - 1][0] + ws[ws.length - 1][1] : 0; const cut = last ? Math.max(1, Math.floor(ws.length * r.of(0.2, 0.85))) : ws.length, add = last || ws.length < 2 ? 0 : (x1 - x0 - end) / (ws.length - 1); ws.slice(0, cut).forEach(([a, l], i) => out.push({ x: x0 + a + add * i, y, l, page, bold, n: Math.round(l / u), first: i === 0 && x0 < left + (page % cols) * (pw + gap) + px + 1, last: !last && !bold && i === ws.length - 1 && x1 > left + (page % cols) * (pw + gap) + pw - px - 1 })); };
      for (let p = 0; p < pages && out.length < N; p++) {
        const X = left + (p % cols) * (pw + gap), Y = top + Math.floor(p / cols) * (ph + gap), x0 = X + px, x1 = x0 + tw, yEnd = Y + ph - py; let y = Y + py + pitch * 0.4;
        if (p === 0) { for (const [dy, a] of [[0.3, 0.13], [0.345, 0.24]]) line(x0 + tw * a, x1 - tw * a, Y + ph * dy, p, false, true); line(x0 + tw * 0.32, x1 - tw * 0.32, Y + ph * 0.52, p); line(x0 + tw * 0.26, x1 - tw * 0.26, Y + ph * 0.8, p); continue; }
        if (p === 1) { line(x0, x0 + tw * 0.4, y, p, false, true); y += pitch * 2; for (let k = 0; y < yEnd - pitch * 4; k++, y += pitch * 1.6) { const s = k % 4 ? tw * 0.1 : 0; line(x0 + s, x0 + tw * r.of(0.42, 0.74), y, p); figs.push(P(`M${f1(x1 - 4)} ${f1(y)}h4`, "f")); } continue; }
        const refs = p >= pages - 2, chap = [2, 5, 9, 14, 18, pages - 2].includes(p); if (chap) { y += pitch * 1.6; line(x0, x0 + tw * 0.62, y, p, false, true); y += pitch * 2.2; }
        const fig = { 7: 0.16, 11: 0.5, 12: 0.08, 15: 0.3 }[p]; let figY = fig ? Y + ph * fig : Infinity;
        while (y < yEnd) {
          if (y > figY) { const h = ph * 0.27, a = y + pitch * 0.2, b = a + h; figs.push({ x0: x0 + tw * 0.1, x1: x1 - tw * 0.06, a, b, p }); y = b + pitch * 1.5; line(x0 + tw * 0.08, x1 - tw * 0.08, y, p, true); y += pitch * 2; figY = Infinity; continue; }
          const n = refs ? 2 + Math.floor(r() * 2) : 5 + Math.floor(r() * 6);
          for (let i = 0; i < n && y < yEnd && y <= figY; i++, y += pitch) line(refs && i ? x0 + tw * 0.08 : x0, x1, y, p, i === n - 1);
          y += pitch * (refs ? 0.35 : 0.75);
          if (!refs && r() < 0.14 && y < yEnd - pitch * 5) { y += pitch * 0.5; line(x0, x0 + tw * 0.4, y, p, false, true); y += pitch * 1.5; }
        }
      }
      return { out, figs, pitch };
    };
    // The largest type at which all the words fit and the last of them stands on the last page, a good way down it.
    let u = 2, set; for (; u > 0.5; u *= 0.996) { set = lay(u); const last = set.out[N - 1]; if (last && last.page === pages - 1 && last.y > top + (rows - 1) * (ph + gap) + ph * 0.55) break; }
    const { out, figs, pitch } = set, marks = out.slice(0, N); if (marks.length !== N) throw new Error("words: " + marks.length);
    // The nine: each is a mark as long as the word it stands for, in the same order from left to right, so that no two threads cross.
    const nine = [["Dissertation:", 511, 12], ["Sleep", 222, 5], ["and", 144, 3], ["memory", 333, 6], ["in", 78, 2], ["first-year", 366, 10], ["students.", 353, 8], ["Grade:", 272, 5], ["68", 100, 2]], size = 34.5, space = (w - 128 - 23.79 * size) / 8, base = sy + 57;
    let x = 64; const at = nine.map(([s, m]) => { const o = { s, x, w: (m * size) / 100 }; x += o.w + space; return o; });
    const deep = [0.34, 0.66, 0.16, 0.5, 0.86, 0.27, 0.74, 0.1, 0.56], H = rows * ph + (rows - 1) * gap, hot = new Map(), lane = (i) => left - gap / 2 + i * (pw + gap);
    nine.forEach((_, i) => { let best = null, bd = 1e9; marks.forEach((m, k) => { const col = m.page % cols; if (m.page < 1 || !((m.first && col === i) || (m.last && col === i - 1)) || m.bold || hot.has(k)) return; const d = Math.abs(m.y - top - deep[i] * H) + Math.abs(m.n - nine[i][2]) * 22; if (d < bd) { bd = d; best = k; } }); hot.set(best, i); });
    if (hot.size !== 9) throw new Error("nine: " + hot.size);
    let plain = "", bold = "", sheet = "", threads = "", hots = "", fig = "";
    marks.forEach((m, k) => { const d = `M${m.x.toFixed(2)} ${m.y.toFixed(2)}h${m.l.toFixed(2)}`; if (hot.has(k)) return; if (m.bold) bold += d; else plain += d; });
    for (let p = 0; p < pages; p++) sheet += `<rect x="${f1(left + (p % cols) * (pw + gap))}" y="${f1(top + Math.floor(p / cols) * (ph + gap))}" width="${f1(pw)}" height="${f1(ph)}" fill="rgb(255 255 255 / .075)" stroke="${print ? t.sub : t.hair}" stroke-width="${print ? 2 : 1.5}"/>`;
    const r = dice(4); figs.forEach((g, k) => { if (typeof g === "string") return; fig += P(`M${f1(g.x0)} ${f1(g.a)}V${f1(g.b)}H${f1(g.x1)}`, t.fg, 1.6, 'opacity=".8"'); const W = g.x1 - g.x0, h = g.b - g.a; if (k % 2) for (let i = 0; i < 5; i++) { const y = h * [0.35, 0.5, 0.44, 0.72, 0.9][i]; fig += `<rect x="${f1(g.x0 + W * (0.08 + i * 0.18))}" y="${f1(g.b - y)}" width="${f1(W * 0.11)}" height="${f1(y)}" fill="${t.fg}" opacity=".6"/>`; } else for (let i = 0; i < 26; i++) { const u = r.of(0.06, 0.96); fig += `<circle cx="${f1(g.x0 + W * u)}" cy="${f1(g.b - h * (0.12 + 0.62 * u + r.n(0, 0.09)))}" r="1.7" fill="${t.fg}" opacity=".75"/>`; } });
    const sw = pitch * 0.54;
    for (const [k, i] of hot) { const m = marks[k], o = at[i], X = lane(i), ox = o.x + o.w / 2, left0 = m.x > X, sx = left0 ? m.x : m.x + m.l, q = 5, y1 = base - 39, yb = top + H + 4; threads += P(`M${f1(sx)} ${f1(m.y)}H${f1(X + (left0 ? q : -q))}Q${f1(X)} ${f1(m.y)} ${f1(X)} ${f1(m.y + q)}V${f1(yb)}C${f1(X)} ${f1(yb + (sy - yb) * 0.75)} ${f1(ox)} ${f1(sy - (sy - yb) * 0.55)} ${f1(ox)} ${f1(sy + 2)}V${f1(y1)}`, t.hot, 3.2); hots += `<path d="M${f1(m.x)} ${f1(m.y)}h${f1(m.l)}" stroke="${t.hot}" stroke-width="${f1(sw + 1.8)}"/>`; }
    return `${eg(left + 8 * pw + 7 * gap, top - 15, t)}${sheet}<path d="${plain}" stroke="${t.fg}" stroke-width="${f1(sw)}" opacity=".84"/><path d="${bold}" stroke="${t.fg}" stroke-width="${f1(sw + 1.1)}"/>${fig}<rect y="${f1(sy)}" width="${w}" height="${strip}" fill="#fff"/>${print ? P(`M0 ${f1(sy)}H${w}M0 ${f1(sy + strip)}H${w}`, INK, 3) : ""}${at.map((o) => `<rect x="${f1(o.x - 3)}" y="${f1(base - 39)}" width="${f1(o.w + 6)}" height="54" fill="${MINT}"/>`).join("")}${threads}${hots}${at.map((o) => T(o.x, base, o.s, { size, font: SERIF, weight: 400, fill: INK })).join("")}`;
  },
};

/* ───── 2. The folder everybody has. */
const filename = {
  id: "filename", set: "pain", name: "final_FINAL_v7", tone: "paper", did: "Your best work is called final_FINAL_v7.docx.", end: "Give it a proper address.", size: { post: 108, story: 108 },
  alt: "A folder window with seven files, from dissertation.docx to final_FINAL_v7.docx, do not open.docx and graph real one.xlsx, each with its date and size.",
  draw({ w, from, to, t, story, shape }) {
    const files = [["dissertation.docx", "12 Nov", "10:05", "18 KB"], ["dissertation_final.docx", "27 Mar", "16:40", "2.1 MB"], ["dissertation_FINAL2.docx", "9 Apr", "23:12", "2.3 MB"], ["final_FINAL_v5 (1).docx", "28 Apr", "02:47", "3.9 MB"], ["final_FINAL_v7.docx", "30 Apr", "03:56", "4.1 MB"], ["do not open.docx", "30 Apr", "04:02", "6 KB"], ["graph real one.xlsx", "30 Apr", "04:31", "212 KB"]];
    const top = from + (story ? 44 : 30), print = shape === "a4", end = story ? 20 : 14, bar = 54, head = 42, big = story ? 96 : 90, air = 9, row = (to - end - top - bar - head - big - air - 7) / 6, size = print ? 32 : 30, x0 = 64, x1 = w - 64, cx = { icon: x0 + 34, name: x0 + 78, date: 640, time: 772, size: x1 - 30 }; let s = "", y = top;
    const icon = (x, y, k, kind, on) => { const c = on ? INK : t.fg, W = 24 * k, H = 31 * k, e = 8 * k; let d = `<path d="M${f1(x)} ${f1(y - H / 2)}h${f1(W - e)}l${f1(e)} ${f1(e)}v${f1(H - e)}h${f1(-W)}z" fill="#fff" stroke="${c}" stroke-width="${f1(2.2 * Math.sqrt(k))}" stroke-linejoin="round"/><path d="M${f1(x + W - e)} ${f1(y - H / 2)}v${f1(e)}h${f1(e)}" fill="none" stroke="${c}" stroke-width="${f1(2 * Math.sqrt(k))}" stroke-linejoin="round"/>`; const l = (a, b, q, r2) => { d += `<path d="M${f1(x + a * k)} ${f1(y + b * k)}L${f1(x + q * k)} ${f1(y + r2 * k)}" stroke="${kind === "x" ? t.hot : c}" stroke-width="${f1(1.7 * Math.sqrt(k))}"/>`; }; if (kind === "x") { l(5, -2, 19, -2); l(5, 4, 19, 4); l(5, 10, 19, 10); l(5, -2, 5, 10); l(12, -2, 12, 10); l(19, -2, 19, 10); } else { l(5, -2, 19, -2); l(5, 3.5, 19, 3.5); l(5, 9, 13, 9); } if (on) d = d.replace(/<path d="M[^"]*L[^"]*"[^>]*>/g, "") + P(`M${f1(x + 5 * k)} ${f1(y - 5 * k)}V${f1(y + 10 * k)}H${f1(x + 19.5 * k)}`, c, 3) + P(`M${f1(x + 7 * k)} ${f1(y + 6 * k)}l${f1(3.5 * k)} ${f1(-3 * k)}l${f1(3 * k)} ${f1(1.4 * k)}l${f1(5 * k)} ${f1(-7.6 * k)}`, JADE, 3.6); return d; };
    const H = to - end - top;
    s += `${print ? "" : `<rect x="${x0 + 12}" y="${f1(top + 12)}" width="${x1 - x0}" height="${f1(H)}" rx="18" fill="${t.fg}" opacity=".1"/>`}<rect x="${x0}" y="${f1(top)}" width="${x1 - x0}" height="${f1(H)}" rx="18" fill="#fff"/><path d="M${x0} ${f1(top + bar)}V${f1(top + 18)}a18 18 0 0 1 18 -18H${x1 - 18}a18 18 0 0 1 18 18V${f1(top + bar)}z" fill="${WASH}"/>`;
    const by = top + bar / 2; s += P(`M${x0 + 34} ${f1(by - 7)}l-8 7l8 7M${x0 + 60} ${f1(by - 7)}l8 7l-8 7`, t.fg, 3) + eg(x1 - 68, by + 9, t) + T(x0 + 96, by + 9, "uni  ›  third year  ›  dissertation", { size: 25, weight: 600 }) + P(`M${x1 - 44} ${f1(by - 8)}l16 16m0 -16l-16 16`, t.fg, 3);
    y = top + bar; s += T(cx.name, y + head / 2 + 9, "Name", { size: 23, op: 0.62 }) + T(cx.date, y + head / 2 + 9, "Changed", { size: 23, op: 0.62 }) + P(`M${cx.date + 112} ${f1(y + head / 2 + 4)}l6 -6l6 6`, t.fg, 2.4, 'opacity=".62"') + T(cx.size, y + head / 2 + 9, "Size", { size: 23, a: "end", op: 0.62 }); y += head;
    let on = "";
    files.forEach(([n, d, h, z], i) => {
      if (n === "final_FINAL_v7.docx") {
        const m = y + big / 2, k = story ? 1.06 : 1; on = `<rect x="33" y="${f1(y + 7)}" width="${w - 60}" height="${f1(big)}" rx="16" fill="${t.fg}"/><rect x="26" y="${f1(y)}" width="${w - 60}" height="${f1(big)}" rx="16" fill="${MINT}" stroke="${t.fg}" stroke-width="4"/>${icon(54, m, 1.75 * k, "d", true)}${T(116, m + 17 * k, n, { size: 48 * k, font: BRICO, weight: 600, ls: -0.03 })}${T(cx.date, m + 10, d, { size: 28, weight: 600 })}${T(cx.time, m + 10, h, { size: 28, weight: 600 })}${T(cx.size, m + 10, z, { size: 28, a: "end", weight: 600 })}`; y += big + air;
      } else { const m = y + row / 2; s += (!i || i === files.length - 2 ? "" : P(`M${x0 + 22} ${f1(y)}H${x1 - 22}`, print ? t.faint : t.hair, print ? 2 : 1.5)) + icon(cx.icon, m, 1.02, n.endsWith("xlsx") ? "x" : "d") + T(cx.name, m + 10, n, { size }) + T(cx.date, m + 10, d, { size: 27, fill: t.sub }) + T(cx.time, m + 10, h, { size: 27, fill: t.sub }) + T(cx.size, m + 10, z, { size: 27, a: "end", fill: t.sub }); y += row; }
    });
    return `${s}<rect x="${x0}" y="${f1(top)}" width="${x1 - x0}" height="${f1(H)}" rx="18" fill="none" stroke="${t.fg}" stroke-width="4"/><path d="M${x0} ${f1(top + bar)}H${x1}" stroke="${t.fg}" stroke-width="2.6"/>${on}`;
  },
};

/* ───── 3. The answer, with the link in it. The graph is worked out from the fourteen days drawn: hires by the hour, weekdays twin-peaked, weekends one slow hill. */
const interview = {
  id: "interview", set: "pain", name: "Tell me about a project", tone: "mint", did: "“Tell me about a project.”", end: "Have it ready to send.", size: { post: 116, story: 116 },
  alt: "A large speech bubble that says I'll send you the link, with a small page inside: a title, one number, a graph of bikes hired by the hour on weekdays and at weekends, and the address your-name.exhbt.co.uk.",
  draw({ w, from, to, shape }) {
    // On paper the bubble is an outline: a sheet of solid black streaks in a library's printer.
    const print = shape === "a4", x0 = 64, x1 = w - 64, y0 = from + 42, y1 = to - 46, R = 52, r = dice(17);
    const hump = (h, m, s, a) => a * Math.exp(-(((h - m) / s) ** 2) / 2), day = (we, k) => Array.from({ length: 73 }, (_, i) => { const h = 5 + i / 4, z = we ? hump(h, 13.6, 3.5, 118) + hump(h, 19, 2.4, 26) : hump(h, 8.2, 0.85, 205) + hump(h, 17.4, 1.35, 232) + hump(h, 12.8, 2.6, 66) + hump(h, 20, 1.8, 40); return [h, Math.max(0, z * k.a * (1 + 0.05 * Math.sin(h * 2.3 + k.p) + 0.035 * Math.sin(h * 5.1 + k.q)) + 5)]; });
    const days = Array.from({ length: 14 }, (_, d) => ({ we: d % 7 > 4, pts: day(d % 7 > 4, { a: r.of(0.78, 1.16), p: r.of(0, 6), q: r.of(0, 6) }) })), mean = (we) => days[0].pts.map(([h], i) => { const g = days.filter((d) => d.we === we); return [h, g.reduce((s, d) => s + d.pts[i][1], 0) / g.length]; });
    const wk = mean(false), en = mean(true), i8 = wk.findIndex(([h]) => h === 8), times = wk[i8][1] / en[i8][1], num = times.toFixed(1) + "×";
    let s = `<path d="M${x0 + R} ${f1(y0)}H${x1 - R}a${R} ${R} 0 0 1 ${R} ${R}V${f1(y1 - R)}a${R} ${R} 0 0 1 -${R} ${R}H${x1 - 96}C${x1 - 88} ${f1(y1 + 20)} ${x1 - 62} ${f1(y1 + 36)} ${x1 - 22} ${f1(y1 + 43)}C${x1 - 96} ${f1(y1 + 51)} ${x1 - 160} ${f1(y1 + 33)} ${x1 - 186} ${f1(y1)}H${x0 + R}a${R} ${R} 0 0 1 -${R} -${R}V${f1(y0 + R)}a${R} ${R} 0 0 1 ${R} -${R}z" fill="${print ? "#fff" : INK}"${print ? ` stroke="${INK}" stroke-width="6" stroke-linejoin="round"` : ""}/>`;
    s += T(x0 + 36, y0 + 88, "“I’ll send you the link.”", { size: 72, font: BRICO, weight: 600, ls: -0.045, fill: print ? INK : "#fff" });
    const c = { x: x0 + 26, y: y0 + 120, X: x1 - 26, Y: y1 - 26 }, foot = 70, floor = c.Y - foot; s += `<rect x="${c.x}" y="${f1(c.y)}" width="${c.X - c.x}" height="${f1(c.Y - c.y)}" rx="28" fill="#fff"/>`;
    // The address, at the foot of the card.
    s += `<path d="M${c.x} ${f1(floor)}H${c.X}V${f1(c.Y - 28)}a28 28 0 0 1 -28 28H${c.x + 28}a28 28 0 0 1 -28 -28z" fill="${WASH}"/><svg x="${c.x + 28}" y="${f1(floor + 16)}" width="38" height="38" viewBox="0 0 220 220">${MARK().replace(/^<svg[^>]*>|<\/svg>$/g, "")}</svg>${T(c.x + 82, floor + foot / 2 + 11, "your-name.exhbt.co.uk", { size: 33, weight: 600, ls: -0.015 })}${T(c.X - 28, floor + foot / 2 + 9, EG, { size: 26, a: "end", fill: "#3e4044" })}`;
    if (print) s += `<rect x="${c.x}" y="${f1(c.y)}" width="${c.X - c.x}" height="${f1(c.Y - c.y)}" rx="28" fill="none" stroke="${INK}" stroke-width="3"/>`;
    s += T(c.x + 30, c.y + 58, "Who hires the", { size: 41, font: BRICO, weight: 600, ls: -0.035 }) + T(c.x + 30, c.y + 103, "bikes, and when", { size: 41, font: BRICO, weight: 600, ls: -0.035 });
    const ny = floor - 98; s += T(c.x + 25, ny, num, { size: print ? 150 : 128, font: BRICO, weight: 600, ls: -0.05, fill: JADE }) + T(c.x + 30, ny + 40, "the weekend’s hires,", { size: 26 }) + T(c.x + 30, ny + 73, "at 08:00 on a weekday", { size: 26 });
    const gx = c.x + 412, gX = c.X - 30, gy = c.y + 30, gY = floor - 50, X = (h) => gx + ((h - 5) / 18) * (gX - gx), Y = (v) => gY - (v / 292) * (gY - gy), soft = print ? "#2aaf89" : MINT;
    for (const v of [100, 200]) s += `<path d="M${gx} ${f1(Y(v))}H${gX}" stroke="${INK}" stroke-width="${print ? 2 : 1.5}" opacity="${print ? 0.3 : 0.14}"/>${T(gx - 8, Y(v) + 9, v, { size: 25, a: "end", fill: "#3e4044" })}`;
    for (const d of days) s += P(poly(d.pts.map(([h, v]) => [X(h), Y(v)])), d.we ? "#2aaf89" : JADE, 1.5, `opacity="${d.we ? 0.62 : 0.4}"`);
    s += P(poly(en.map(([h, v]) => [X(h), Y(v)])), soft, 7.5) + P(poly(wk.map(([h, v]) => [X(h), Y(v)])), JADE, 7.5) + P(`M${gx} ${f1(gY)}H${gX}`, INK, 2.6);
    for (const h of [6, 12, 18]) s += P(`M${f1(X(h))} ${f1(gY)}v8`, INK, 2.2) + T(X(h), gY + 36, `${String(h).padStart(2, "0")}:00`, { size: 25, a: "middle", fill: "#3e4044" });
    return s + P(`M${f1(X(8))} ${f1(Y(wk[i8][1]))}V${f1(Y(en[i8][1]))}`, INK, 3, 'stroke-dasharray="1 8"') + `<circle cx="${f1(X(8))}" cy="${f1(Y(wk[i8][1]))}" r="10" fill="${INK}"/><circle cx="${f1(X(8))}" cy="${f1(Y(en[i8][1]))}" r="10" fill="${INK}"/>` + T(gx, c.y + 36, "Hires an hour", { size: 25, fill: "#3e4044" }) + T(X(15.2), Y(222), "Weekdays", { size: 26, weight: 600, fill: JADE, a: "end" }) + T(X(12.2), Y(152), "Weekends", { size: 26, weight: 600, a: "middle" });
  },
};

/* ───── 4. The same line on every CV, and one graph. */
const sameline = {
  id: "sameline", set: "pain", bleeds: true, name: "Strong analytical skills", tone: "paper", did: "Everyone’s CV says “strong analytical skills”.", end: "Show them the graph.", size: { post: 112, story: 112 },
  alt: "The line strong analytical skills, over and over in grey as it stands on CVs, and in the middle one graph in green: the weekly rent of 74 rooms, falling by about £17 for every kilometre from campus.",
  draw({ w, from, to, t, shape }) {
    const print = shape === "a4", r = dice(9), top = from + 34, n = Math.round((to - 4 - top) / 36), row = (to - 4 - top) / n, kn = n - 4, k0 = 2, bx = 232, bw = 616;
    // The faces CVs are really set in, and the ways people begin the line.
    const faces = [[SERIF, 32, 9.17], ["Carlito", 33, 9.0], ["'Liberation Sans'", 28.5, 10.2], ["Caladea", 29.5, 10], [SERIF, 32, 9.17], ["'Liberation Sans'", 28.5, 10.2], ["Carlito", 33, 9]], marks = ["•", "–", "•", "▪", "•"]; let s = "";
    for (let i = 0; i < n; i++) {
      const [font, size, em] = faces[(i * 3 + Math.floor(r() * 2)) % faces.length], m = marks[i % 5], word = `${m}&#160;&#160;Strong analytical skills`, y = top + row * i + 27, W = size * em + size * 1.75, op = print ? 0.62 : 0.54; const put = (x, a = "start") => { s += T(x, y, word, { size, font, weight: 400, op, a }); };
      if (i >= k0 && i < k0 + kn) { for (let x = bx - 26; x > -40; x -= W) put(x, "end"); for (let x = bx + bw + 26; x < w; x += W) put(x); } else for (let x = -r.of(0.1, 0.95) * W; x < w; x += W) put(x);
    }
    const y0 = top + row * k0, H = row * kn, gx = bx + 80, gX = bx + bw - 22, gy = y0 + 20, gY = y0 + H - 50, X = (v) => gx + (v / 6) * (gX - gx), Y = (v) => gY - ((v - 80) / 165) * (gY - gy), pts = [], q = dice(12);
    // Rent against how far the room is from campus: 74 rooms, the line that fits them best (by least squares on the points drawn) and its band.
    while (pts.length < 74) { const d = Math.min(5.85, Math.abs(q.n(0, 1)) * 1.9 + q() * 1.7 + 0.1), v = 197 - 17.5 * d + q.n(0, 10.5); if (v > 88 && v < 216 && pts.every(([a, c]) => Math.hypot((a - d) * 86, (c - v) * 1.57) > 11.5)) pts.push([d, v]); }
    const mx = pts.reduce((a, p) => a + p[0], 0) / 74, my = pts.reduce((a, p) => a + p[1], 0) / 74, sxx = pts.reduce((a, p) => a + (p[0] - mx) ** 2, 0), b = pts.reduce((a, p) => a + (p[0] - mx) * (p[1] - my), 0) / sxx, a0 = my - b * mx, se = Math.sqrt(pts.reduce((a, p) => a + (p[1] - a0 - b * p[0]) ** 2, 0) / 72), band = (d) => 1.993 * se * Math.sqrt(1 / 74 + (d - mx) ** 2 / sxx), ds = Array.from({ length: 31 }, (_, i) => 0.1 + (i / 30) * 5.75);
    let g = `<path d="${poly([...ds.map((d) => [X(d), Y(a0 + b * d + band(d))]), ...ds.toReversed().map((d) => [X(d), Y(a0 + b * d - band(d))])])}z" fill="${MINT}" opacity=".55"/>`;
    for (const v of [100, 150, 200]) g += `<path d="M${gx} ${f1(Y(v))}H${gX}" stroke="${t.hot}" stroke-width="${print ? 2 : 1.4}" opacity="${print ? 0.4 : 0.25}"/>${T(gx - 10, Y(v) + 9, "£" + v, { size: 26, a: "end", fill: t.hot })}`;
    g += pts.map(([d, v]) => `<circle cx="${f1(X(d))}" cy="${f1(Y(v))}" r="6" fill="#fff" fill-opacity=".7" stroke="${t.hot}" stroke-width="2.6"/>`).join("") + P(`M${f1(X(0.1))} ${f1(Y(a0 + b * 0.1))}L${f1(X(5.85))} ${f1(Y(a0 + b * 5.85))}`, t.hot, 6) + P(`M${gx} ${f1(gy - 6)}V${f1(gY)}H${gX}`, t.hot, 3);
    for (let v = 0; v <= 6; v += 2) g += P(`M${f1(X(v))} ${f1(gY)}v7`, t.hot, 2.4) + (T(v < 6 ? X(v) : gX + 6, gY + 36, v < 6 ? v : "6 km", { size: 26, a: v < 6 ? "middle" : "end", fill: t.hot }));
    // What the graph says is read off its own line.
    const less = Math.round(-b); if (pts.length !== 74 || less !== 17) throw new Error(`sameline: ${pts.length} rooms, £${-b} less`);
    const say = (k, words, size, weight, font, ls) => T(gX, gy + k, words, { size, weight, font, ls, a: "end", fill: t.hot });
    return s + g + say(20, `£&#8202;${less} a week less for every`, 38, 600, BRICO, -0.022) + say(59, "km from campus", 38, 600, BRICO, -0.022) + say(Y(200) - gy > 100 ? 93 : Y(200) - gy + 30, "Rent of 74 rooms", 25, 500, "Inter", 0) + eg(gx + 14, gY - 9, t, "start");
  },
};

/* ───── 5. A column of sent applications, and the one that was opened. */
const silence = {
  id: "silence", set: "pain", name: "Did anyone open it?", tone: "ink", did: "You sent it. Did anyone open it?", end: "See when it was opened.", what: "A link for each job, with the times it was opened.", cost: `Part of Max, ${SAYS.max} until you cancel. <span style="white-space:nowrap">It can’t say who opened it.</span>`, size: { post: 124, story: 128 },
  alt: "A long grey column of sent applications with a tick each, and one in green with two weeks of days under it: its link was copied on Thursday, then opened on Sunday at 16:35 and again on Monday at 09:10.",
  draw({ w, from, to, t, shape }) {
    // 2 November 2026 is a Monday: the link copied on Thursday the 5th, opened on Sunday the 8th and Monday the 9th.
    const above = [["9 Nov", "Research assistant, Leeds"], ["9 Nov", "Graduate scheme, Bristol"], ["7 Nov", "Junior analyst, Cardiff"], ["6 Nov", "Lab technician, Hull"], ["6 Nov", "Policy assistant, London"]], below = [["4 Nov", "Trainee planner, York"], ["3 Nov", "Data assistant, Glasgow"], ["1 Nov", "Graduate scheme, Leeds"], ["31 Oct", "Museum assistant, Derby"], ["30 Oct", "Junior buyer, Leicester"], ["28 Oct", "Field surveyor, Exeter"], ["27 Oct", "Research assistant, Belfast"], ["25 Oct", "Communications, Norwich"], ["24 Oct", "Graduate scheme, Reading"]];
    for (const [d, is] of [[5, 4], [8, 0], [9, 1]]) if (new Date(Date.UTC(2026, 10, d)).getUTCDay() !== is) throw new Error("silence: " + d + " November is another day");
    const print = shape === "a4", box = 288, top = from + 38, room = to - 6 - top - box - 22, n = Math.floor(room / 43), row = room / n, ups = Math.min(4, Math.floor(n / 2)), size = 28; let s = "", y = top;
    const tick = (x, y, c) => P(`M${f1(x)} ${f1(y - 8)}l7 7l13 -15`, c, 3.4);
    // Whole lines only, quieter the further they are from the green one. On paper they stay dark enough for a laser.
    const line = ([d, job], far, last) => { const op = print ? 0.66 : Math.max(0.34, 0.68 - far * 0.09); s += `<g opacity="${op.toFixed(2)}">${T(64, y + row / 2 + 10, d, { size })}${T(196, y + row / 2 + 10, job, { size })}${tick(w - 86, y + row / 2 + 8, t.fg)}</g>${last ? "" : `<path d="M64 ${f1(y + row)}H${w - 64}" stroke="${print ? t.faint : t.hair}" stroke-width="${print ? 2 : 1.5}"/>`}`; y += row; };
    above.slice(-ups).forEach((a, i) => line(a, ups - 1 - i, i === ups - 1));
    y += 11; const by = y; s += `<rect x="0" y="${f1(by)}" width="${w}" height="${box}" fill="${t.wash}"/><path d="M0 ${f1(by)}H${w}M0 ${f1(by + box)}H${w}" stroke="${t.hot}" stroke-width="3"/>${T(64, by + 50, "5 Nov", { size: 30, weight: 600 })}${T(196, by + 50, "Assistant ecologist, Sheffield", { size: 30, weight: 600 })}${T(64, by + 106, "Opened Sunday 16:35, and again Monday 09:10", { size: 42.5, weight: 600, fill: t.hot, ls: -0.022 })}`;
    const g = (w - 128) / 14, dy = by + 200, X = (i) => 64 + g * (i + 0.5);
    s += `<path d="M${f1(X(0))} ${f1(dy)}H${f1(X(13))}" stroke="${t.fg}" stroke-width="2" opacity=".28"/><path d="M${f1(X(3))} ${f1(dy)}H${f1(X(7))}" stroke="${t.hot}" stroke-width="5"/>`;
    for (let i = 0; i < 14; i++) { const on = i === 6 || i === 7, copied = i === 3; s += T(X(i), dy - 42, "MTWTFSS"[i % 7], { size: 25, a: "middle", weight: on || copied ? 600 : 500, fill: on || copied ? t.fg : t.sub, op: on || copied ? 1 : 0.75 }) + (on ? `<circle cx="${f1(X(i))}" cy="${f1(dy)}" r="25" fill="${t.hot}"/>` : copied ? `<circle cx="${f1(X(i))}" cy="${f1(dy)}" r="22.5" fill="${print ? "#fff" : "#1b2a27"}" stroke="${t.hot}" stroke-width="5"/>` : `<circle cx="${f1(X(i))}" cy="${f1(dy)}" r="5" fill="#8b918f"/>`); }
    s += T(X(3), dy + 64, "Link copied", { size: 28, a: "middle", weight: 600 }) + T((X(6) + X(7)) / 2, dy + 64, "Opened", { size: 28, a: "middle", weight: 600, fill: t.hot }) + eg(w - 64, dy + 64, t); y = by + box + 11;
    below.slice(0, n - ups).forEach((b, i, all) => line(b, i, i === all.length - 1));
    return s;
  },
};

/* ───── 6. Three years of work in a cardboard folder. */
const experience = {
  id: "experience", set: "pain", name: "Experience required", tone: "mint", did: "“Experience required.” It’s in a folder called uni.", end: "Get it out of there.", size: { post: 112, story: 112 },
  alt: "An open cardboard folder labelled uni, with a lab report, a spreadsheet, a drawing of a bridge, a field notebook and a group project standing out of it.",
  draw({ from, to, t, story, shape }) {
    const board = shape === "a4" ? WASH : MINT; // Solid mint is a grey raster out of a library's printer.
    const S = Math.min((to - from - (story ? 56 : 40)) / 556, 0.985), r = dice(31), ln = (d, sw = 2, op = 1) => P(d, INK, sw, `opacity="${op}"`), sheet = (W, H, inner, fill = "#fff") => `<rect x="${-W / 2}" y="${-H}" width="${W}" height="${H}" fill="${fill}" stroke="${INK}" stroke-width="3.2" stroke-linejoin="round"/>${inner(-W / 2, -H)}`;
    const put = (x, y, a, inner) => `<g transform="translate(${x} ${y}) rotate(${a})">${inner}</g>`, text = (x, y, W, n, pitch = 13, last = 0.6) => { let d = ""; for (let i = 0; i < n; i++) { let X = x; const end = x + W * (i === n - 1 ? last : 1); while (X < end - 8) { const l = Math.min(r.of(7, 30), end - X); d += `M${f1(X)} ${f1(y + i * pitch)}h${f1(l)}`; X += l + 6; } } return `<path d="${d}" stroke="${INK}" stroke-width="3" opacity=".5"/>`; };
    // A footbridge: elevation, dimensions, a title block.
    const bridge = sheet(420, 520, (x, y) => { let d = "", e = ""; const a = x + 38, b = x + 382, g = y + 152, n = 10, st = (b - a) / n, arch = (u) => g - 92 * Math.sin(Math.PI * u) ** 0.9; for (let i = 0; i <= n; i++) { const X = a + st * i, u = i / n; if (i && i < n) d += `M${f1(X)} ${f1(arch(u))}V${g}`; if (i < n) d += i < n / 2 ? `M${f1(X)} ${f1(arch(u))}L${f1(X + st)} ${g}` : `M${f1(X)} ${g}L${f1(X + st)} ${f1(arch(u + 1 / n))}`; } const ar = Array.from({ length: 41 }, (_, i) => [a + ((b - a) * i) / 40, arch(i / 40)]); for (let i = 0; i < 9; i++) e += `M${a - 14 + i * 7} ${g + 34}l-8 12M${b - 34 + i * 7} ${g + 34}l-8 12`; return ln(d, 2.2, 0.85) + ln(poly(ar), 4.4) + ln(`M${a - 16} ${g}H${b + 16}M${a - 16} ${g + 7}H${b + 16}`, 3) + ln(`M${a - 8} ${g + 8}l-10 26h36l-10 -26M${b - 8} ${g + 8}l-10 26h36l-10 -26`, 2.4) + ln(e, 1.6, 0.7) + ln(`M${a} ${g + 62}H${b}M${a} ${g + 54}v16M${b} ${g + 54}v16M${a} ${g + 62}l10 -4v8zM${b} ${g + 62}l-10 -4v8z`, 1.8) + T(x + 28, y + 47, "Footbridge", { size: 25, weight: 600 }) + ln(`M${x + 14} ${y + 14}H${x + 406}V${y + 506}H${x + 14}z`, 1.8, 0.7); });
    // A spreadsheet: letters, numbers, a grid.
    const cells = sheet(330, 500, (x, y) => { let d = "", s = `<rect x="${x + 1.6}" y="${y + 1.6}" width="326.8" height="34" fill="${WASH}"/><rect x="${x + 1.6}" y="${y + 1.6}" width="40" height="496" fill="${WASH}"/>`; for (let i = 1; i < 14; i++) d += `M${x} ${y + 3 + i * 33}h330`; for (const c of [42, 138, 234]) d += `M${x + c} ${y}v500`; s += ln(d, 1.6, 0.5); ["A", "B", "C"].forEach((c, i) => { s += T(x + 90 + i * 96, y + 27, c, { size: 23, a: "middle", op: 0.75 }); }); for (let i = 1; i < 13; i++) { s += T(x + 21, y + 27 + i * 33, i, { size: 21, a: "middle", op: 0.6 }); for (let c = 0; c < 3; c++) s += T(x + 128 + c * 96, y + 27 + i * 33, c ? r.of(3, c > 1 ? 98 : 30).toFixed(1) : i * 5, { size: 23, a: "end" }); } return s; });
    // A lab report with its graph: a rate that levels off, measured points with their error bars.
    const lab = sheet(306, 470, (x, y) => { const gx = x + 54, gX = x + 278, gy = y + 104, gY = y + 250, f = (u) => 1.16 * (u / (u + 0.24)), Y = (v) => gY - v * (gY - gy) * 0.98; let s = T(x + 28, y + 48, "Lab report 4", { size: 32, font: BRICO, weight: 600, ls: -0.03 }) + text(x + 28, y + 70, 250, 2, 13, 0.7); s += ln(`M${gx} ${gy}V${gY}H${gX}`, 3) + P(poly(Array.from({ length: 50 }, (_, i) => [gx + (i / 49) * (gX - gx), Y(f(i / 49))])), JADE, 5); [0.05, 0.11, 0.2, 0.32, 0.46, 0.62, 0.79, 0.95].forEach((u) => { const X = gx + u * (gX - gx), v = Y(f(u) + r.n(0, 0.03)), e = r.of(7, 13); s += ln(`M${f1(X)} ${f1(v - e)}v${f1(e * 2)}M${f1(X - 5)} ${f1(v - e)}h10M${f1(X - 5)} ${f1(v + e)}h10`, 2) + `<circle cx="${f1(X)}" cy="${f1(v)}" r="6" fill="${INK}"/>`; }); for (let i = 1; i < 5; i++) s += ln(`M${gx - 7} ${f1(gY - i * 32)}h7M${f1(gx + i * 50)} ${gY}v7`, 2); return s + text(x + 28, y + 284, 250, 11); });
    // A field notebook: wire, squared paper, a leaf in pencil, notes.
    const note = (() => { const W = 216, H = 400, x = -W / 2, y = -H; let grid = "", wire = "", s = `<rect x="${x + 8}" y="${y + 7}" width="${W}" height="${H}" rx="10" fill="${JADE}" stroke="${INK}" stroke-width="3"/><rect x="${x}" y="${y}" width="${W}" height="${H}" rx="8" fill="${WASH}" stroke="${INK}" stroke-width="3.2"/>`; for (let i = 1; i < 12; i++) grid += `M${x + i * 18} ${y + 30}V0`; for (let i = 2; i < 22; i++) grid += `M${x} ${y + i * 18}h${W}`; s += P(grid, JADE, 1, 'opacity=".3"'); for (let i = 0; i < 10; i++) { const X = x + 20 + i * 19.6; wire += `M${f1(X)} ${y + 15}C${f1(X - 9)} ${y - 14} ${f1(X + 9)} ${y - 18} ${f1(X + 6)} ${y + 13}`; s += `<circle cx="${f1(X + 3)}" cy="${y + 15}" r="4" fill="${INK}"/>`; } s += ln(wire, 3.2);
      const L = [[0, -118], [30, -84], [44, -40], [34, 6], [0, 40], [-34, 6], [-44, -40], [-30, -84], [0, -118]]; let v = "M0 -112V78"; for (let i = 0; i < 6; i++) { const Y = -84 + i * 21, k = [18, 32, 38, 38, 32, 18][i]; v += `M0 ${Y + 12}Q${k * 0.5} ${Y + 6} ${k} ${Y - 8}M0 ${Y + 12}Q${-k * 0.5} ${Y + 6} ${-k} ${Y - 8}`; } return s + `<g transform="translate(-36 ${y + 130}) rotate(-14) scale(.8)">${P(curve(L, 1) + "z", INK, 3)}${ln(v, 1.9, 0.85)}</g>` + ln(`M36 ${y + 84}q10 -8 18 0t18 0M36 ${y + 108}q8 -8 15 0t16 0M36 ${y + 132}q12 -8 20 0`, 2.2, 0.8) + text(x + 24, y + 268, 160, 6, 18); })();
    // A group project, with everybody's name on it.
    const group = sheet(286, 430, (x, y) => T(x + 26, y + 46, "Group project", { size: 32, font: BRICO, weight: 600, ls: -0.03 }) + ["Amira Khan", "Tom Reid", "Ella Marsh", "Josh Okoro", "Mei Lin"].map((n, i) => ln(`M${x + 30} ${y + 72 + i * 33}h9`, 2.4) + T(x + 50, y + 80 + i * 33, n, { size: 25 })).join("") + text(x + 26, y + 246, 230, 12));
    // The folder: back with its tab, front with a sagging lip, the board's thickness, scuffs, and a label somebody wrote with a pen.
    const back = `<path d="M-416 -20L-482 -300Q-484 -316 -468 -316H468Q484 -316 482 -300L416 -20z" fill="${board}" stroke="${INK}" stroke-width="4.6" stroke-linejoin="round"/>${ln("M-471 -298Q-472 -306 -464 -306H464Q472 -306 471 -298", 1.8, 0.6)}${ln("M-442 -206L-474 -296M442 -206L474 -296M-430 -206L-455 -276M430 -206L455 -276", 1.8, 0.55)}`;
    let scuff = ""; for (let i = 0; i < 70; i++) { const x = r.of(-420, 420), y = r() < 0.5 ? r.of(-34, -8) : r.of(-196, -150); scuff += `M${f1(x)} ${f1(y)}l${f1(r.of(5, 24))} ${f1(r.of(-2, 2))}`; }
    const lip = (x) => -190 - 16 * (Math.abs(x) / 442) ** 1.7; let flute = ""; for (let i = 0, x = -434; x <= 434; i++, x += 7) flute += `${i ? "L" : "M"}${x} ${f1(lip(x) + (i % 2 ? 2.5 : 11))}`;
    const front = `<path d="M-442 -206C-300 -196 -150 -190 0 -190S300 -196 442 -206L418 -16Q416 0 400 0H-400Q-416 0 -418 -16z" fill="${board}" stroke="${INK}" stroke-width="4.8" stroke-linejoin="round"/>${ln("M-440 -193C-300 -183 -150 -177 0 -177S300 -183 440 -193", 2.4, 0.9)}${ln(flute, 1.7, 0.8)}${ln("M-412 -40Q0 -33 412 -40M-408 -26Q0 -20 408 -26", 1.8, 0.5)}${P(scuff, INK, 1.5, 'opacity=".32"')}${ln("M442 -206l-38 34M434 -146l-15 12", 1.8, 0.55)}`;
    const label = `<g transform="translate(-66 0) rotate(-2 0 -110)"><rect x="-150" y="-164" width="300" height="112" rx="7" fill="#fff" stroke="${INK}" stroke-width="3.4"/>${ln("M-126 -72H126", 1.6, 0.35)}${P("M-88 -130C-92 -110 -94 -84 -74 -82C-56 -80 -44 -104 -40 -128C-42 -108 -44 -84 -34 -80C-26 -79 -20 -86 -16 -94M-6 -126C-8 -108 -10 -92 -10 -79C-6 -100 6 -128 24 -127C40 -126 32 -98 32 -84C33 -76 42 -78 48 -86M64 -122C61 -106 58 -80 69 -79C76 -79 82 -85 86 -92", INK, 8)}<circle cx="67" cy="-144" r="6" fill="${INK}"/></g>`;
    return `<g transform="translate(540 ${f1(to - (story ? 18 : shape === "a4" ? 30 : 8))}) scale(${S.toFixed(3)})">${back}<clipPath id="lip"><path d="M-700 -900H700V-206H442C300 -196 150 -190 0 -190S-300 -196 -442 -206H-700z"/></clipPath><g clip-path="url(#lip)">${put(196, 0, 5, bridge)}${put(-158, -46, -4, cells)}${put(-22, 8, 1.5, lab)}${put(270, 26, 10, note)}${put(-250, -14, -11, group)}</g>${front}${label}${eg(402, -64, t, "end", 26 / S)}</g>`;
  },
};

module.exports = [words, filename, interview, sameline, silence, experience];
