/**
 * Reads the points back out of the graphs in a PDF, from the drawing commands. No AI, no picture reading.
 *
 *   node extract.mjs file.pdf [--all] [--json]
 *   import { extractGraphs } from "./extract.mjs"; await extractGraphs(pdfDocumentProxy, OPS)
 *
 * The core is plain ESM with no Node calls, so it runs in a browser with the pdf.js build in `unpdf`.
 *
 * How it works, per page:
 *   1. replay the operator list to get every painted shape in page points, y upwards (shapesOf)
 *   2. join the text into runs with a position and a direction (runsOf)
 *   3. find boxes that could be a plot area: clips, rectangles, sets of grid lines, axis lines (framesOf)
 *   4. for each, fit tick positions to tick labels; a graph needs both axes to fit (axisOf)
 *   5. sort the shapes inside into grid, legend, bars, markers, lines, error bars and "can't explain" (marksOf)
 *   6. anything that doesn't add up becomes a blocker, in words, and the graph is "not sure"
 *
 * pdf.js 6.4 packs a path as constructPath [paintOp, [Float32Array], minMax]; in the array
 * 0 = move x y, 1 = line x y, 2 = curve x1 y1 x2 y2 x y, 3 = quadratic x1 y1 x y, 4 = close.
 */

export const GATE = 0.75;
/** A page with more drawn shapes than this isn't read: it would take too long, and a graph like that is a cloud. */
const MOST = 20000;

// ---------- small helpers ----------
const mul = (m, n) => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
const ap = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
const near = (a, b, t) => Math.abs(a - b) <= t;
const median = (a) => { const s = [...a].sort((p, q) => p - q); return s.length ? s[s.length >> 1] : 0; };
const sig = (v, n = 6) => (v === 0 || !Number.isFinite(v) ? v : Number(v.toPrecision(n)));
const uniq = (a) => [...new Set(a)];
/** Groups numbers that sit within `tol` of each other; returns [{v, n}] biggest first. */
function clusters(values, tol) {
  const s = [...values].sort((a, b) => a - b), out = [];
  for (const v of s) { const c = out[out.length - 1]; if (c && v - c.last <= tol) { c.last = v; c.sum += v; c.n++; } else out.push({ last: v, sum: v, n: 1 }); }
  return out.map((c) => ({ v: c.sum / c.n, n: c.n })).sort((a, b) => b.n - a.n);
}

// ---------- 1. shapes ----------
function codesOf(OPS) {
  const s = (...n) => new Set(n.map((k) => OPS[k]).filter((v) => typeof v === "number"));
  return {
    OPS,
    stroke: s("stroke", "closeStroke", "fillStroke", "eoFillStroke", "closeFillStroke", "closeEOFillStroke"),
    fill: s("fill", "eoFill", "fillStroke", "eoFillStroke", "closeFillStroke", "closeEOFillStroke"),
    image: s("paintImageXObject", "paintInlineImageXObject", "paintImageMaskXObject", "paintInlineImageXObjectGroup", "paintImageXObjectRepeat", "paintImageMaskXObjectRepeat", "paintImageMaskXObjectGroup", "paintJpegXObject", "paintSolidColorImageMask"),
  };
}

export function shapesOf(ops, codes, base, dots = new Set()) {
  const { OPS } = codes, shapes = [], images = [], clips = [];
  let g = { m: base, fill: "#000000", stroke: "#000000", lw: 1, dash: false, fa: 1, sa: 1, clip: null };
  const stack = [];
  let pending = false, odd = 0, tm = [1, 0, 0, 1, 0, 0], font = null, fs = 1, mode = 0, lead = 0;
  const { fnArray, argsArray } = ops;
  for (let i = 0; i < fnArray.length; i++) {
    const f = fnArray[i], a = argsArray[i];
    if (f === OPS.save) stack.push({ ...g });
    else if (f === OPS.restore) { if (stack.length) g = stack.pop(); }
    else if (f === OPS.transform) g.m = mul(g.m, a);
    else if (f === OPS.paintFormXObjectBegin) {
      stack.push({ ...g });
      if (a?.[0]) g.m = mul(g.m, a[0]);
      if (a?.[1]) { const b = a[1]; g.clip = cut(g.clip, boxOf([ap(g.m, b[0], b[1]), ap(g.m, b[2], b[1]), ap(g.m, b[2], b[3]), ap(g.m, b[0], b[3])])); }
    } else if (f === OPS.paintFormXObjectEnd) { if (stack.length) g = stack.pop(); }
    else if (f === OPS.setLineWidth) g.lw = a[0];
    else if (f === OPS.setDash) g.dash = dashOf(a[0]);
    else if (f === OPS.setFillRGBColor) g.fill = colour(a);
    else if (f === OPS.setStrokeRGBColor) g.stroke = colour(a);
    else if (f === OPS.setFillColorN) g.fill = "pattern";
    else if (f === OPS.setStrokeColorN) g.stroke = "pattern";
    else if (f === OPS.setFillTransparent) g.fill = "none";
    else if (f === OPS.setStrokeTransparent) g.stroke = "none";
    else if (f === OPS.setGState) {
      for (const [k, v] of a[0] ?? []) { if (k === "CA") g.sa = v; else if (k === "ca") g.fa = v; else if (k === "LW") g.lw = v; else if (k === "D") g.dash = dashOf(v?.[0]); }
    } else if (f === OPS.clip || f === OPS.eoClip) pending = true;
    // older R draws round points as the letter "l" of the Dingbats font, which is a filled circle
    else if (f === OPS.beginText) tm = [1, 0, 0, 1, 0, 0];
    else if (f === OPS.setTextMatrix) tm = [...(a.length === 6 ? a : a[0])];
    else if (f === OPS.moveText || f === OPS.setLeadingMoveText) { tm = mul(tm, [1, 0, 0, 1, a[0], a[1]]); if (f === OPS.setLeadingMoveText) lead = -a[1]; }
    else if (f === OPS.setLeading) lead = a[0];
    else if (f === OPS.nextLine) tm = mul(tm, [1, 0, 0, 1, 0, -lead]);
    else if (f === OPS.setFont) { font = a[0]; fs = a[1]; }
    else if (f === OPS.setTextRenderingMode) mode = a[0];
    else if (f === OPS.showText && dots.has(font)) {
      let x = 0;
      for (const ch of a[0]) {
        if (typeof ch === "number") { x -= (ch / 1000) * fs; continue; }
        if (ch.originalCharCode === 108 || ch.unicode === "\u25cf") {
          const m = mul(g.m, tm), c = ap(m, x + 0.396 * fs, 0.347 * fs), q = ap(m, x + 0.757 * fs, 0.347 * fs), R = Math.hypot(q[0] - c[0], q[1] - c[1]), pts = [...Array(8)].map((_, k) => [c[0] + R * Math.cos((k * Math.PI) / 4), c[1] + R * Math.sin((k * Math.PI) / 4)]);
          shapes.push({ pts, closed: true, curved: 4, box: [c[0] - R, c[1] - R, c[0] + R, c[1] + R], w: 2 * R, h: 2 * R, fill: mode === 1 ? null : g.fill, stroke: mode === 1 || mode === 2 ? g.stroke : null, lw: g.lw, dash: false, fa: g.fa, sa: g.sa, clip: g.clip, seq: i, subs: 1, rect: false });
        }
        x += ((ch.width ?? 0) / 1000) * fs;
      }
    }
    else if (codes.image.has(f)) images.push({ box: unitBox(g.m, a, f, OPS), clip: g.clip, seq: i });
    else if (f === OPS.shadingFill) { if (g.clip) images.push({ box: g.clip, clip: g.clip, seq: i, shading: true }); }
    else if (f === OPS.constructPath) {
      const [paint, data] = a, buf = data?.[0];
      if (buf && !(buf instanceof Float32Array) && !Array.isArray(buf)) { odd++; continue; }
      if (!buf) { pending = false; continue; }
      const subs = readPath(buf, g.m);
      if (pending) {
        const b = boxOf(subs.flatMap((s) => s.pts));
        if (b) { g.clip = cut(g.clip, b); if (subs.length === 1 && isRect(subs[0])) clips.push(b); }
        pending = false;
      }
      const st = codes.stroke.has(paint) && g.sa > 0.01 && g.stroke !== "none", fi = codes.fill.has(paint) && g.fa > 0.01 && g.fill !== "none";
      if (!st && !fi) continue;
      const k = Math.sqrt(Math.abs(g.m[0] * g.m[3] - g.m[1] * g.m[2])) || 1;
      for (const s of subs) {
        if (s.pts.length < 2) continue;
        const b = boxOf(s.pts);
        shapes.push({ pts: s.pts, closed: s.closed, curved: s.curved, dev: s.dev, anchors: s.anchors, box: b, w: b[2] - b[0], h: b[3] - b[1], fill: fi ? g.fill : null, stroke: st ? g.stroke : null, lw: g.lw * k, dash: g.dash, fa: g.fa, sa: g.sa, clip: g.clip, seq: i, subs: subs.length, rect: isRect(s) });
      }
    }
  }
  return { shapes, images, clips, odd };
}
/** false for a solid line, or a name for the pattern that doesn't change with the line's width. */
const dashOf = (d) => { if (!d?.length || !d.some((v) => v > 0)) return false; const v = [...d]; if (v.length === 2 && v[1] === 0) return false; const m = Math.max(...v) || 1; return v.map((q) => Math.round((q / m) * 10)).join(",") + "|" + Math.round(Math.log2(m) * 2); };
const colour = (a) => (typeof a[0] === "string" ? a[0].toLowerCase() : "#" + [a[0], a[1], a[2]].map((v) => Math.round(v).toString(16).padStart(2, "0")).join(""));
function readPath(d, m) {
  const subs = []; let s = null;
  for (let i = 0; i < d.length;) {
    const op = d[i++];
    if (op === 0) { s = { pts: [ap(m, d[i], d[i + 1])], closed: false, curved: 0 }; subs.push(s); i += 2; }
    else if (op === 1) { s?.pts.push(ap(m, d[i], d[i + 1])); i += 2; }
    else if (op === 2) { if (s) { bez(s, ap(m, d[i], d[i + 1]), ap(m, d[i + 2], d[i + 3]), ap(m, d[i + 4], d[i + 5])); } i += 6; }
    else if (op === 3) { if (s) { s.pts.push(ap(m, d[i + 2], d[i + 3])); s.curved++; } i += 4; }
    else if (op === 4) { if (s) { s.closed = true; const p = s.pts[0]; subs.push((s = { pts: [p], closed: false, curved: 0 })); } }
    else break;
  }
  for (const q of subs) { // a path that returns to its start is closed; drop the repeated point
    const n = q.pts.length;
    if (n > 3 && near(q.pts[0][0], q.pts[n - 1][0], 0.02) && near(q.pts[0][1], q.pts[n - 1][1], 0.02)) { q.closed = true; q.pts.pop(); }
  }
  return subs.filter((q) => q.pts.length > 1);
}
/** Adds a curve's end, with its middle point so that the box is close to the true outline. */
function bez(s, c1, c2, e) {
  const p = s.pts[s.pts.length - 1];
  const at = (t) => { const u = 1 - t; return [0, 1].map((k) => u * u * u * p[k] + 3 * u * u * t * c1[k] + 3 * u * t * t * c2[k] + t * t * t * e[k]); };
  const q = at(0.5), far = (t, a, b) => { const o = at(t), L = Math.hypot(b[0] - a[0], b[1] - a[1]); return L < 1e-6 ? 0 : Math.abs((o[0] - a[0]) * (b[1] - a[1]) - (o[1] - a[1]) * (b[0] - a[0])) / L; };
  s.dev = Math.max(s.dev ?? 0, far(0.25, p, q), far(0.75, q, e)); (s.anchors ??= [p]).push(e);
  s.pts.push(q, e); s.curved++;
}
function boxOf(p) {
  if (!p.length) return null;
  let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
  for (const [x, y] of p) { if (x < a) a = x; if (x > c) c = x; if (y < b) b = y; if (y > d) d = y; }
  return [a, b, c, d];
}
const cut = (a, b) => (!a ? b : !b ? a : [Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.min(a[2], b[2]), Math.min(a[3], b[3])]);
function unitBox(m, a, f, OPS) {
  if (f === OPS.paintImageXObjectRepeat || f === OPS.paintImageMaskXObjectRepeat) {
    const pos = f === OPS.paintImageXObjectRepeat ? a[3] : a[5], sx = a[1], sy = f === OPS.paintImageXObjectRepeat ? a[2] : a[4], p = [];
    for (let i = 0; pos && i < pos.length; i += 2) p.push(ap(m, pos[i], pos[i + 1]), ap(m, pos[i] + sx, pos[i + 1] + sy));
    if (p.length) return boxOf(p);
  }
  return boxOf([ap(m, 0, 0), ap(m, 1, 0), ap(m, 1, 1), ap(m, 0, 1)]);
}
function isRect(s) {
  if (s.curved || s.pts.length !== 4) return false;
  const p = s.pts, t = 0.05;
  return ((near(p[0][0], p[1][0], t) && near(p[2][0], p[3][0], t) && near(p[1][1], p[2][1], t) && near(p[3][1], p[0][1], t)) || (near(p[0][1], p[1][1], t) && near(p[2][1], p[3][1], t) && near(p[1][0], p[2][0], t) && near(p[3][0], p[0][0], t)));
}

// ---------- 2. text ----------
/** Text joined into runs: str, start x y, direction (dx dy), length w, font size fs. Superscript powers are folded in as "10^3". */
export function runsOf(items, base) {
  const raw = [];
  for (const it of items) {
    if (!it.str || !it.str.trim() || !it.transform) continue;
    const m = mul(base, it.transform), l = Math.hypot(m[0], m[1]) || 1, fs = Math.hypot(m[2], m[3]) || l;
    raw.push({ str: it.str, x: m[4], y: m[5], dx: m[0] / l, dy: m[1] / l, w: it.width, fs, n: 1 });
  }
  const runs = [];
  for (const r of raw) {
    const p = runs[runs.length - 1];
    if (p && near(p.dx, r.dx, 0.01) && near(p.dy, r.dy, 0.01) && near(p.fs, r.fs, 0.05 * p.fs)) {
      const vx = r.x - p.x, vy = r.y - p.y, along = vx * p.dx + vy * p.dy - p.w, off = -vx * p.dy + vy * p.dx;
      if (Math.abs(off) < 0.15 * p.fs && along > -0.3 * p.fs && along < 0.36 * p.fs && !(along > 0.13 * p.fs && parseNumber(p.str) && parseNumber(r.str))) {
        p.str += (along > 0.13 * p.fs && !/\s$/.test(p.str) ? " " : "") + r.str; p.w = vx * p.dx + vy * p.dy + r.w; continue;
      }
    }
    runs.push({ ...r });
  }
  // 10 followed by a small raised number is a power, never "101"
  for (let i = 0; i < runs.length; i++) {
    const a = runs[i];
    if (!/(^|[×x·*\s])10$/.test(a.str.trim())) continue;
    for (const j of [i + 1, i + 2, i - 1]) {
      const b = runs[j]; if (!b || b.fs > 0.88 * a.fs || !near(a.dx, b.dx, 0.01)) continue;
      const vx = b.x - a.x, vy = b.y - a.y, along = vx * a.dx + vy * a.dy - a.w, off = -vx * a.dy + vy * a.dx;
      if (along > -0.15 * a.fs && along < 0.35 * a.fs && off > 0.15 * a.fs && off < 0.85 * a.fs && /^[-−–+]?\s?\d+$/.test(b.str.trim())) {
        a.str = a.str.trim() + "^" + b.str.trim().replace(/\s/g, ""); a.w = vx * a.dx + vy * a.dy + b.w; a.power = true; b.gone = true; break;
      }
    }
  }
  const out = runs.filter((r) => !r.gone);
  for (const r of out) {
    r.str = r.str.replace(/\s+/g, " ").trim();
    const up = 0.36 * r.fs, P = (t) => [r.x + r.dx * r.w * t - r.dy * up, r.y + r.dy * r.w * t + r.dx * up];
    r.start = P(0); r.mid = P(0.5); r.end = P(1);
    const c = [];
    for (const t of [0, 1]) for (const u of [-0.22, 0.75]) c.push([r.x + r.dx * r.w * t - r.dy * u * r.fs, r.y + r.dy * r.w * t + r.dx * u * r.fs]);
    r.box = boxOf(c);
    r.flat = Math.abs(r.dy) < 0.02 && r.dx > 0; r.upright = Math.abs(r.dx) < 0.02;
  }
  return out;
}

// ---------- numbers, dates ----------
const MINUS = /[−–‒]/g;
export function parseNumber(str) {
  let s = str.replace(MINUS, "-").replace(/ | /g, " ").trim(), neg = 1, mult = 1, unit = "";
  let m = s.match(/^([-+]?)\s*(?:([\d.]+)\s*[×x·*]\s*)?10\^([-+]?\d+)$/);
  if (m) return { v: (m[1] === "-" ? -1 : 1) * (m[2] ? +m[2] : 1) * 10 ** +m[3], unit: "" };
  m = s.match(/^([-+]?)\s*([£$€¥])\s*([-+]?)(.+)$/); if (m) { unit = m[2]; if (m[1] === "-" || m[3] === "-") neg = -1; s = m[4].trim(); }
  if (/^[-+]?(\d+\.?\d*|\.\d+)[eE][-+]?\d+$/.test(s)) return { v: neg * Number(s), unit };
  m = s.match(/^([-+]?)([\d.,  ]*\d)\s*([%‰°]|°?[CF]|[kKMBT]|bn|[a-zA-Zµ]{1,3})?$/);
  if (!m) return null;
  if (m[1] === "-") neg = -neg;
  let d = m[2].trim(); const tail = m[3] ?? "";
  if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(d) && !/^0,/.test(d)) d = d.replace(/,/g, "");
  else if (/^\d{1,3}( \d{3})+(\.\d+)?$/.test(d)) d = d.replace(/ /g, "");
  else if (/^\d+,\d+$/.test(d)) d = d.replace(",", ".");
  if (!/^(\d+\.?\d*|\.\d+)$/.test(d)) return null;
  if (tail === "k" || tail === "K") mult = 1e3; else if (tail === "M") mult = 1e6; else if (tail === "B" || tail === "bn") mult = 1e9; else if (tail === "T") mult = 1e12; else if (tail) unit += tail;
  return { v: neg * Number(d) * mult, unit, mult };
}
const MON = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const mon = (s) => { const k = s.slice(0, 3).toLowerCase(), full = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"]; const i = MON.indexOf(k); return i >= 0 && (s.length === 3 || full[i].startsWith(s.toLowerCase()) || s.toLowerCase() === "sept") ? i : -1; };
const yr = (s) => (s.length === 2 ? (+s < 70 ? 2000 + +s : 1900 + +s) : +s);
/** All the ways a label can be read as a date: [{d: days since 1970, mo: months since 1970, day: has a day}] keyed by format. */
export function parseDate(str) {
  const s = str.trim(), out = {}; let m;
  const put = (k, y, mo, d) => { if (mo >= 0 && mo < 12 && (d ?? 1) >= 1 && (d ?? 1) <= 31) { const D = new Date(Date.UTC(y, mo, d ?? 1)); if (D.getUTCMonth() === mo) out[k] = { d: D.getTime() / 864e5, mo: (y - 1970) * 12 + mo + ((d ?? 1) - 1) / 31, day: d != null }; } };
  if ((m = s.match(/^(\d{4})[-/.](\d{1,2})$/))) put("ym", +m[1], +m[2] - 1);
  if ((m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/))) put("ymd", +m[1], +m[2] - 1, +m[3]);
  if ((m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})$/))) { put("dmy", yr(m[3]), +m[2] - 1, +m[1]); put("mdy", yr(m[3]), +m[1] - 1, +m[2]); }
  if ((m = s.match(/^([A-Za-z]{3,9})\.?[-\s']+(\d{4}|\d{2})$/))) put("My", yr(m[2]), mon(m[1]));
  if ((m = s.match(/^(\d{1,2})[-\s]([A-Za-z]{3,9})[-\s,]+(\d{4}|\d{2})$/))) put("dMy", yr(m[3]), mon(m[2]), +m[1]);
  if ((m = s.match(/^([A-Za-z]{3,9})\s(\d{1,2}),?\s(\d{4})$/))) put("Mdy", +m[3], mon(m[1]), +m[2]);
  return out;
}

// ---------- fitting ----------
/** Straight-line fit of value on position by least squares; resid is the worst miss, in points. */
function line(pos, val) {
  const n = pos.length, mx = pos.reduce((a, b) => a + b, 0) / n, my = val.reduce((a, b) => a + b, 0) / n;
  let sxy = 0, sxx = 0;
  for (let i = 0; i < n; i++) { sxy += (pos[i] - mx) * (val[i] - my); sxx += (pos[i] - mx) ** 2; }
  if (!sxx || !sxy) return null;
  const k = sxy / sxx, c = my - k * mx;
  return { k, c, resid: Math.max(...pos.map((p, i) => Math.abs((val[i] - c) / k - p))) };
}
/** Tries number (linear, log) and date scales. Returns the one that fits, or null. */
function fitScale(ticks, tol) {
  const pos = ticks.map((t) => t.pos), tries = [];
  const nums = ticks.map((t) => parseNumber(t.str));
  if (nums.every(Boolean)) {
    const units = uniq(nums.map((n) => n.unit).filter(Boolean)), v = nums.map((n) => n.v);
    if (units.length <= 1) {
      const l = line(pos, v); if (l) tries.push({ scale: "linear", ...l, unit: units[0] ?? "", vals: v });
      if (v.every((x) => x > 0)) { const g = Math.max(...v) > 1.02 * Math.min(...v) && line(pos, v.map(Math.log10)); if (g) tries.push({ scale: "log", ...g, unit: units[0] ?? "", vals: v }); }
    }
  }
  const ds = ticks.map((t) => parseDate(t.str)), keys = uniq(ds.flatMap((d) => Object.keys(d))).filter((k) => ds.every((d) => d[k]));
  for (const k of keys) {
    const a = line(pos, ds.map((d) => d[k].d)); if (a) tries.push({ scale: "date", by: "day", format: k, ...a, coarse: !ds[0][k].day });
    if (!ds[0][k].day) { const b = line(pos, ds.map((d) => d[k].mo)); if (b) tries.push({ scale: "date", by: "month", format: k, ...b, coarse: true }); }
  }
  tries.sort((a, b) => a.resid - b.resid);
  const best = tries[0]; if (!best || best.resid > tol) return null;
  // another reading only matters if it fits as well and would give different values
  const lo = Math.min(...pos), hi = Math.max(...pos), pad = (hi - lo) * 0.15, rb = reader(best), num = (v) => (typeof v === "string" ? Date.parse(v) : v), span = Math.abs(num(rb(hi)) - num(rb(lo)));
  for (const t of tries) {
    if (t === best || t.resid > tol || (t.scale === "date" && best.scale === "date" && t.format === best.format)) continue;
    if (t.scale !== "date" && best.scale !== "date" && t.resid > 6 * Math.max(best.resid, 0.02)) continue;
    const rt = reader(t), worst = t.scale === "date" !== (best.scale === "date") ? 1 : Math.max(...[lo - pad, lo, (3 * lo + hi) / 4, (lo + hi) / 2, hi, hi + pad].map((p) => Math.abs(num(rb(p)) - num(rt(p))) / span));
    if (worst > 0.004) best.ambiguous = `${t.scale}${t.format ? " " + t.format : ""}`;
  }
  return best;
}
function reader(fit) { // position -> value
  const f = (p) => fit.k * p + fit.c, add = fit.add ?? 0, mult = fit.mult ?? 1;
  if (fit.scale === "linear") return (p) => f(p) * mult + add;
  if (fit.scale === "log") return (p) => 10 ** f(p) * mult;
  return (p) => { if (fit.by === "day") return new Date(Math.round(f(p) * 1440) * 60000).toISOString().slice(0, 16).replace("T00:00", ""); const m = Math.round(f(p)); return new Date(Date.UTC(1970, m, 1)).toISOString().slice(0, 7); };
}

/** The same, rounded to a millionth of the axis (or six figures on a log axis), so that nought reads 0. */
function tidy(fit, a, b) {
  const r = reader(fit); if (fit.scale === "date") return r; if (fit.scale === "log") return (p) => sig(r(p), 6);
  const step = 10 ** (Math.floor(Math.log10(Math.abs(r(b) - r(a)))) - 5); return (p) => { const v = Math.round(r(p) / step) * step; return Number(v.toPrecision(12)) || 0; };
}

// ---------- 3. frames ----------
const straight = (s) => s.pts.length === 2 && (s.w < 0.15 || s.h < 0.15);
function segsOf(shapes) {
  const v = [], h = [];
  const add = (x0, y0, x1, y1, s) => {
    const o = { x0: Math.min(x0, x1), x1: Math.max(x0, x1), y0: Math.min(y0, y1), y1: Math.max(y0, y1), s };
    if (near(x0, x1, 0.15) && o.y1 - o.y0 > 0.8) v.push({ ...o, at: (x0 + x1) / 2, len: o.y1 - o.y0 }); else if (near(y0, y1, 0.15) && o.x1 - o.x0 > 0.8) h.push({ ...o, at: (y0 + y1) / 2, len: o.x1 - o.x0 });
  };
  for (const s of shapes) {
    if (s.pts.length === 2 && s.stroke) add(...s.pts[0], ...s.pts[1], s);
    else if (s.rect && s.fill && Math.min(s.w, s.h) < 1.6 && Math.max(s.w, s.h) > 2.5) { // a thin filled rectangle used as a line
      const cx = (s.box[0] + s.box[2]) / 2, cy = (s.box[1] + s.box[3]) / 2; if (s.w < s.h) add(cx, s.box[1], cx, s.box[3], s); else add(s.box[0], cy, s.box[2], cy, s);
    } else if (!s.closed && s.stroke && s.pts.length <= 5 && s.w > 40 && s.h > 40 && !s.curved) // an L or U drawn in one go
      for (let i = 1; i < s.pts.length; i++) add(...s.pts[i - 1], ...s.pts[i], s);
  }
  return { v, h };
}
function framesOf(sh, segs, page) {
  const out = [], W = page.w, H = page.h;
  const push = (b, why) => {
    if (!b || b[2] - b[0] < 36 || b[3] - b[1] < 36) return;
    const f = out.find((o) => o.box.every((v, i) => near(v, b[i], 1.2)));
    if (f) { f.why.add(why); return; }
    out.push({ box: b, why: new Set([why]) });
  };
  for (const c of sh.clips) if (!(c[2] - c[0] > 0.97 * W && c[3] - c[1] > 0.97 * H)) push(c, "clip");
  for (const s of sh.shapes) if (s.rect && s.w > 36 && s.h > 36 && !(s.w > 0.97 * W && s.h > 0.97 * H)) push(s.box, "rect");
  const fam = (list, lo, hi) => {
    const m = new Map();
    for (const s of list) if (s.len > 36) { const k = Math.round(s[lo]) + ":" + Math.round(s[hi]); if (!m.has(k)) m.set(k, []); m.get(k).push(s); }
    return [...m.values()].filter((g) => clusters(g.map((q) => q.at), 0.5).length >= 3);
  };
  const hs = fam(segs.h, "x0", "x1"), vs = fam(segs.v, "y0", "y1");
  const span = (g) => [Math.min(...g.map((q) => q.at)), Math.max(...g.map((q) => q.at))];
  for (const g of hs) {
    const [a, b] = span(g), x0 = median(g.map((q) => q.x0)), x1 = median(g.map((q) => q.x1));
    const axis = segs.v.filter((q) => q.len > 36 && q.at > x0 - 1.5 && q.at < x1 + 1.5 && q.y0 < a + 1.5 && q.y1 > b - 1.5 && q.len < (b - a) * 1.5);
    push([x0, Math.min(a, ...axis.map((q) => q.y0)), x1, Math.max(b, ...axis.map((q) => q.y1))], "grid");
  }
  for (const g of vs) {
    const [a, b] = span(g), y0 = median(g.map((q) => q.y0)), y1 = median(g.map((q) => q.y1));
    const axis = segs.h.filter((q) => q.len > 36 && q.at > y0 - 1.5 && q.at < y1 + 1.5 && q.x0 < a + 1.5 && q.x1 > b - 1.5 && q.len < (b - a) * 1.5);
    push([Math.min(a, ...axis.map((q) => q.x0)), y0, Math.max(b, ...axis.map((q) => q.x1)), y1], "grid");
  }
  const LV = segs.v.filter((q) => q.len > 36).slice(0, 400), LH = segs.h.filter((q) => q.len > 36).slice(0, 400);
  if (LV.length * LH.length < 40000) for (const a of LV) for (const b of LH)
    if ((near(a.at, b.x0, 18) || near(a.at, b.x1, 18)) && (near(b.at, a.y0, 18) || near(b.at, a.y1, 18))) push([Math.min(a.at, b.x0), Math.min(b.at, a.y0), Math.max(b.x1, a.at), Math.max(a.y1, b.at)], "spines");
  // one axis line with ticks and nothing else (R's barplot and hist): the box is the line by whatever is drawn beside it
  const spines = [...LV.map((s) => ({ ...s, vert: true })), ...LH.map((s) => ({ ...s, vert: false }))];
  for (const s of spines) {
    const t = (s.vert ? segs.h : segs.v).filter((q) => q.len < 14 && q.at > (s.vert ? s.y0 : s.x0) - 0.6 && q.at < (s.vert ? s.y1 : s.x1) + 0.6 && (s.vert ? q.x0 < s.at + 0.6 && q.x1 > s.at - 0.6 : q.y0 < s.at + 0.6 && q.y1 > s.at - 0.6));
    if (clusters(t.map((q) => q.at), 0.5).length < 3) continue;
    const near2 = sh.shapes.filter((q) => (q.w > 3 || q.h > 3) && q.pts.length > 2 && (s.vert ? q.box[0] > s.at - 1 && q.box[1] > s.y0 - 0.15 * s.len && q.box[3] < s.y1 + 0.3 * s.len : q.box[1] > s.at - 1 && q.box[0] > s.x0 - 0.15 * s.len && q.box[2] < s.x1 + 0.3 * s.len));
    const b = boxOf(near2.flatMap((q) => [[q.box[0], q.box[1]], [q.box[2], q.box[3]]]));
    if (b) push(s.vert ? [Math.min(b[0], s.at), Math.min(s.y0, b[1]), b[2], Math.max(s.y1, b[3])] : [Math.min(s.x0, b[0]), Math.min(b[1], s.at), Math.max(s.x1, b[2]), b[3]], "axis line");
  }
  return out;
}

// ---------- 4. axes ----------
/**
 * One side of a box. Works in "along" (the axis's own direction) and "away" (distance out from the box).
 * Returns { ticks:[{pos,str}], fit, from: "tick marks"|"grid lines"|"labels", cats } or null.
 */
function sideOf(box, side, runs, segs) {
  const isX = side === "bottom" || side === "top", lo = isX ? box[0] : box[1], hi = isX ? box[2] : box[3], size = hi - lo;
  const edge = side === "bottom" ? box[1] : side === "top" ? box[3] : side === "left" ? box[0] : box[2], out = side === "bottom" || side === "left" ? -1 : 1;
  const away = (p) => ((isX ? p[1] : p[0]) - edge) * out, al = (p) => (isX ? p[0] : p[1]);
  const cand = [];
  for (const r of runs) {
    const c = [[r.box[0], r.box[1]], [r.box[2], r.box[3]]], a = c.map(away), nearEdge = Math.min(...a), farEdge = Math.max(...a);
    if (nearEdge < -3 || nearEdge > 62) continue;
    const slanted = !r.flat && !r.upright;
    const pts = isX ? (slanted ? [away(r.start) < away(r.end) ? r.start : r.end, r.mid] : [r.mid]) : [r.mid];
    if (al(pts[0]) < lo - 8 || al(pts[0]) > hi + 8) continue;
    cand.push({ r, str: r.str, nearEdge, farEdge, slanted, at: al(pts[0]), alt: pts[1] ? al(pts[1]) : null, base: isX ? (slanted ? away(pts[0]) : r.flat ? r.y : r.box[0] * 0 + nearEdge) : 0 });
  }
  if (cand.length < 2) return null;
  // the row or column nearest the box
  const rows = [];
  for (const c of cand.sort((a, b) => a.nearEdge - b.nearEdge)) {
    const row = rows.find((q) => (isX && c.r.flat && q[0].r.flat ? near(q[0].r.y, c.r.y, 1.2) : isX ? near(q[0].nearEdge, c.nearEdge, 2.5) : near(q[0].nearEdge, c.nearEdge, 2.5) || near(q[0].r.mid[0], c.r.mid[0], 1.5)) && near(q[0].r.fs, c.r.fs, 0.6) && q[0].slanted === c.slanted);
    if (row) row.push(c); else rows.push([c]);
  }
  const long = segsAlong(segs, isX, edge, out, lo, hi, size);
  const tries = [];
  for (const row of rows.slice(0, 5)) {
    if (row.length < 2) continue;
    row.sort((a, b) => a.at - b.at);
    const numeric = row.every((c) => parseNumber(c.str)), dated = !numeric && row.every((c) => Object.keys(parseDate(c.str)).length);
    const res = { row, numeric, dated, cats: null, fit: null, from: null, ticks: null, runs: row.map((c) => c.r) };
    for (const [from, marks] of [["tick marks", long.ticks], ["grid lines", long.grid]]) {
      if (marks.length < row.length) continue;
      const t = row.map((c) => { const tol = Math.max(2.2, 0.32 * c.r.fs) * (c.slanted ? 2 : 1); const m = marks.reduce((b, q) => (Math.abs(q - c.at) < Math.abs(b - c.at) ? q : b), Infinity); return Math.abs(m - c.at) <= tol ? { pos: m, str: c.str } : null; });
      if (t.some((q) => !q) || uniq(t.map((q) => q.pos)).length !== t.length) continue;
      res.from = from; res.ticks = t; break;
    }
    if (!res.ticks) { res.from = "labels"; res.ticks = row.map((c) => ({ pos: c.at, str: c.str })); }
    if ((numeric || dated) && row.length >= 3) {
      const tol = res.from === "labels" ? Math.max(0.8, 0.004 * size) : Math.max(0.3, 0.0015 * size);
      res.fit = fitScale(res.ticks, tol);
      if (!res.fit) res.misfit = true;
    }
    if (!res.fit) {
      // names: evenly spaced labels (lines under the first are part of the same name)
      const names = row.map((c) => { let s = c.str; for (const o of rows) if (o !== row) for (const q of o) if (isX && q.r.flat && c.r.flat && near(q.r.mid[0], c.r.mid[0], 1.5) && q.nearEdge > c.nearEdge && near(q.r.fs, c.r.fs, 0.03 * c.r.fs) && q.nearEdge - c.nearEdge < 1.4 * c.r.fs && o.length <= row.length) s += " " + q.str; return s; });
      const at = res.ticks.map((q) => q.pos), gaps = at.slice(1).map((v, i) => v - at[i]), gm = median(gaps);
      if (uniq(names).length === names.length && gaps.every((g) => near(g, gm, Math.max(1.5, 0.03 * gm)))) res.cats = names.map((s, i) => ({ name: s, pos: at[i] }));
    }
    res.marks = long.ticks.length; res.grid = long.grid.length; res.touch = long.ticks;
    tries.push(res);
  }
  if (!tries.length) return null;
  const score = (t) => (t.fit ? 10 : 0) + (t.fit && t.from !== "labels" ? 5 : 0) + (t.cats && !t.fit ? 4 : 0) + (t.from !== "labels" ? 2 : 0) - tries.indexOf(t) * 1.1 + Math.min(t.row.length, 6) * 0.2;
  const best = tries.sort((a, b) => score(b) - score(a))[0];
  best.side = side; return best;
}
/** Tick marks touching an edge and grid lines crossing the box, as positions along the edge. */
function segsAlong(segs, isX, edge, out, lo, hi, size) {
  const list = isX ? segs.v : segs.h, a0 = isX ? "y0" : "x0", a1 = isX ? "y1" : "x1", t = [], g = [];
  for (const s of list) {
    if (s.at < lo - 1.5 || s.at > hi + 1.5) continue;
    const near1 = Math.min(Math.abs(s[a0] - edge), Math.abs(s[a1] - edge));
    if (s.len < 14 && (near1 < 1.5 || ((s[a0] + s[a1]) / 2 - edge) * out > 0 && ((s[a0] + s[a1]) / 2 - edge) * out < 26)) t.push(s.at);
    else if (s.len >= 36 && s[a0] <= edge + 2 && s[a1] >= edge - 2) g.push(s.at);
  }
  const u = (a) => clusters(a, 0.12).map((c) => c.v).sort((p, q) => p - q);
  return { ticks: u(t), grid: u(g) };
}

/** 1e6, ×10^3 or +2.5e3 printed at the end of an axis changes every tick. */
function offsetOf(box, isX, runs, taken) {
  for (const r of runs) {
    if (taken.has(r) || !r.flat) continue;
    const okPlace = isX ? r.box[2] > box[2] - 60 && r.box[0] < box[2] + 30 && r.box[3] < box[1] && r.box[3] > box[1] - 45 : r.box[0] > box[0] - 45 && r.box[0] < box[0] + 40 && r.box[1] > box[3] - 2 && r.box[1] < box[3] + 22;
    if (!okPlace) continue;
    const s = r.str.replace(MINUS, "-").replace(/\s/g, "");
    let m;
    if ((m = s.match(/^[×x]?1e([+-]?\d+)$/)) || (m = s.match(/^[×x]10\^([+-]?\d+)$/))) return { mult: 10 ** +m[1], run: r };
    if ((m = s.match(/^[·⋅∙•*]10\^\{?([+-]?\d+)\}?$/))) return { mult: 10 ** +m[1], run: r };
    if (/^[·⋅∙•*×]./.test(s)) return { odd: r.str, run: r };
    if (/^[×x]?1e[+-]?\d+[+-]/.test(s) || /^[+-]\d[\d.]*(e[+-]?\d+)?$/.test(s) || /^[×x]10/.test(s)) return { odd: r.str, run: r };
    if (/^\(?[×x]?\s?(thousands?|millions?|billions?)\)?$/i.test(r.str)) return { word: r.str, run: r };
  }
  return null;
}

// ---------- 5. marks ----------
const inside = (b, f, pad) => b[0] >= f[0] - pad && b[2] <= f[2] + pad && b[1] >= f[1] - pad && b[3] <= f[3] + pad;
const overlap = (a, b) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
const lum = (c) => (/^#[0-9a-f]{6}$/.test(c ?? "") ? (parseInt(c.slice(1, 3), 16) * 0.299 + parseInt(c.slice(3, 5), 16) * 0.587 + parseInt(c.slice(5, 7), 16) * 0.114) / 255 : 0);
const cx = (s) => (s.box[0] + s.box[2]) / 2, cy = (s) => (s.box[1] + s.box[3]) / 2;

/** Names a small shape, with the point it marks, or null when it isn't a marker anyone uses. */
function markerShape(s) {
  const { w, h, pts } = s, big = Math.max(w, h), c = [cx(s), cy(s)];
  if (big > 60 || big < 0.4) return null;
  if (!s.closed && !s.fill) return null;
  if (s.curved >= 3) { if (near(w, h, 0.06 * big + 0.1) && round(s, c)) return { shape: "circle", c }; return big < 14 && Math.min(w, h) > 0.4 * big && oval(s, c) ? { shape: "circle", c } : null; }
  if (s.curved) return null;
  if (pts.length > 6 && near(w, h, 0.08 * big + 0.1) && round(s, c)) return { shape: "circle", c }; // a many-sided circle
  if (big > 26) return null;
  const P = dedupe(pts);
  if (P.length === 4) {
    if (s.rect) return near(w, h, 0.12 * big + 0.1) ? { shape: "square", c } : null;
    const onSide = P.filter((p) => near(p[0], c[0], 0.08 * big) || near(p[1], c[1], 0.08 * big)).length;
    return onSide === 4 ? { shape: "diamond", c } : null;
  }
  if (P.length === 3) {
    const flatEdge = [[1, 0], [0, 1]].flatMap(([a, k]) => [0, 1, 2].map((i) => { const p = P[i], q = P[(i + 1) % 3], r = P[(i + 2) % 3]; return near(p[a], q[a], 0.03 * big + 0.03) && near(r[k], (p[k] + q[k]) / 2, 0.05 * big + 0.03); })).some(Boolean);
    if (!flatEdge) return null;
    const sides = P.map((p, i) => Math.hypot(p[0] - P[(i + 1) % 3][0], p[1] - P[(i + 1) % 3][1])), eq = near(Math.min(...sides), Math.max(...sides), 0.03 * big);
    return { shape: "triangle", c: eq ? [(P[0][0] + P[1][0] + P[2][0]) / 3, (P[0][1] + P[1][1] + P[2][1]) / 3] : c };
  }
  if ([8, 10, 12].includes(P.length) && near(w, h, 0.12 * big + 0.1)) return { shape: "star or cross", c: P.length === 10 ? [P.reduce((a, p) => a + p[0], 0) / 10, P.reduce((a, p) => a + p[1], 0) / 10] : c };
  return null;
}
const dedupe = (p) => p.filter((q, i) => { const o = p[(i + 1) % p.length]; return Math.hypot(q[0] - o[0], q[1] - o[1]) > 0.02; });
/** A circle stretched when the page was laid out. */
function oval(s, c) { const a = s.w / 2, b = s.h / 2; return s.pts.every((p) => near(Math.hypot((p[0] - c[0]) / a, (p[1] - c[1]) / b), 1, 0.06)); }
function round(s, c) { const r = s.pts.map((p) => Math.hypot(p[0] - c[0], p[1] - c[1])), m = Math.max(...r); return Math.min(...r) > 0.9 * m; }

function marksOf(F, sh, runs, segs, used, X, Y) {
  const ticksX = X?.ticks?.map((t) => t.pos) ?? [], ticksY = Y?.ticks?.map((t) => t.pos) ?? [], ends = (a, b, t) => t.length > 1 && near(a, Math.min(...t), 0.3) && near(b, Math.max(...t), 0.3);
  const [X0, Y0, X1, Y1] = F, W = X1 - X0, H = Y1 - Y0, notes = [], blockers = [], unexplained = [];
  const zone = [X0 - 2, Y0 - 2, X1 + 2, Y1 + 2];
  let pool = [];
  for (const s of sh.shapes) {
    const b = s.clip ? cut(s.box, s.clip) : s.box;
    if (b[2] < b[0] || b[3] < b[1]) continue; // clipped away entirely
    if (b[0] > zone[2] || b[2] < zone[0] || b[1] > zone[3] || b[3] < zone[1]) continue;
    const clippedToPlot = s.clip && inside(s.clip, F, 3);
    if (!clippedToPlot && !inside(s.box, F, 14)) continue; // belongs to something bigger
    if (s.box[0] > X1 - 0.6 || s.box[2] < X0 + 0.6 || s.box[1] > Y1 - 0.6 || s.box[3] < Y0 + 0.6) { if (!(near(s.box[1], Y0, 0.6) && s.h < 0.4) && !markerShape(s)) continue; } // wholly outside: a panel's title strip or the like
    pool.push(s);
  }
  // pictures inside the plot
  for (const im of sh.images) { const b = im.clip ? cut(im.box, im.clip) : im.box, a = overlap(b, F); if (b[2] > b[0] && b[3] > b[1] && a > 0.02 * W * H) blockers.push(im.shading ? "part of the graph is a colour blend, not separate marks" : "part of the graph is a picture, so its points can't be read"); }

  // backgrounds, frame, grid, ticks
  const rules = [];
  pool = pool.filter((s) => {
    if (s.w > 0.95 * W && s.h > 0.95 * H && (s.rect || s.pts.length <= 5)) return false;
    if (!s.fill && s.pts.length <= 5 && !(s.pts.length === 2 && s.w > 0.15 && s.h > 0.15) && !s.curved && s.pts.every((p, i) => { const q = s.pts[(i + 1) % s.pts.length]; return [[0, X0], [0, X1], [1, Y0], [1, Y1]].some(([k, e]) => near(p[k], e, 1.2) && near(q[k], e, 1.2)); }) && (s.w > 0.9 * W || s.h > 0.9 * H) ) return false;
    if (s.pts.length === 2 && s.stroke && ((s.h < 0.15 && (near(s.box[1], Y0, 0.6) || near(s.box[1], Y1, 0.6)) && ends(s.box[0], s.box[2], ticksX)) || (s.w < 0.15 && (near(s.box[0], X0, 0.6) || near(s.box[0], X1, 0.6)) && ends(s.box[1], s.box[3], ticksY)))) return false; // an axis line
    const thin = (s.pts.length === 2 && s.stroke) || (s.rect && s.fill && Math.min(s.w, s.h) < 1.6);
    if (thin && ((s.h < 0.2 || (s.rect && s.h < 1.6)) && s.w > 0.96 * W || (s.w < 0.2 || (s.rect && s.w < 1.6)) && s.h > 0.96 * H)) { rules.push(s); return false; }
    if (s.pts.length === 2 && (s.w < 0.15 || s.h < 0.15) && Math.max(s.w, s.h) < 14) { // tick on an edge
      const v = s.w < 0.15; if (v ? near(s.box[1], Y0, 1.5) || near(s.box[3], Y0, 1.5) || near(s.box[1], Y1, 1.5) || near(s.box[3], Y1, 1.5) : near(s.box[0], X0, 1.5) || near(s.box[2], X0, 1.5) || near(s.box[0], X1, 1.5) || near(s.box[2], X1, 1.5)) return false;
      if (!inside(s.box, F, 0.5)) return false;
    }
    return true;
  });

  // a shape filled in one command and outlined in the next is one mark
  const keep = [];
  for (const s of pool) {
    const p = keep[keep.length - 1];
    if (p && p.pts.length === s.pts.length && p.box.every((v, i) => near(v, s.box[i], 0.06)) && ((p.fill && !p.stroke && s.stroke && !s.fill) || (s.fill && !s.stroke && p.stroke && !p.fill))) { p.fill ??= s.fill; p.stroke ??= s.stroke; p.closed ||= s.closed; continue; }
    keep.push({ ...s });
  }
  pool = keep;

  // ---- legend ----
  const texts = runs.filter((r) => !used.has(r) && r.flat && r.box[0] < X1 + 190 && r.box[2] > X0 - 10 && r.mid[1] > Y0 - 75 && r.mid[1] < Y1 + 60 && r.str.length < 60);
  const around = sh.shapes.filter((s) => s.w < 60 && s.h < 26 && s.box[0] > X0 - 40 && s.box[2] < X1 + 190 && s.box[1] > Y0 - 80 && s.box[3] < Y1 + 65);
  const styleOf = (s) => [s.fill ?? "-", s.stroke ?? "-"].join("/");
  const entriesOn = (right) => {
    const out = [];
    for (const t of texts) {
      const y = t.mid[1], fs = t.fs, edge = right ? t.box[2] : t.box[0];
      const keys = around.filter((s) => (right ? s.box[0] >= edge - 0.5 && s.box[0] < edge + 9 * fs && s.box[2] < edge + 14 * fs : s.box[2] <= edge + 0.5 && s.box[2] > edge - 2.4 * fs && s.box[0] > edge - 5.5 * fs) && Math.abs(cy(s) - y) < 0.55 * fs && s.h < 2.2 * fs && !texts.some((o) => o !== t && Math.abs(o.mid[1] - y) < 0.4 * fs && (right ? o.box[0] > edge && o.box[2] <= s.box[0] + 0.5 : o.box[2] < edge && o.box[0] >= s.box[2] - 0.5)));
      if (!keys.length) continue;
      const k0 = Math.min(...keys.map((s) => s.box[0])), k1 = Math.max(...keys.map((s) => s.box[2]));
      if (k1 - k0 > (right ? 7 : 5) * fs) continue;
      out.push({ name: t.str, t, keys, kx: (k0 + k1) / 2, y, in: inside([k0, y, k1, y], F, 0) });
    }
    return out;
  };
  const keyStyle = (e) => { const k = e.keys.filter((s) => lum(s.fill) < 0.93 || s.stroke); return uniq(k.map((s) => (s.fill && lum(s.fill) < 0.97 ? s.fill : s.stroke))).join("+") + "|" + uniq(k.map((s) => (s.pts.length === 2 ? (s.dash ? "dash" + s.dash : "line") : markerShape(s)?.shape ?? "box"))).join("+"); };
  const groupOf = (entries, right) => {
    const col = entries.map((e) => entries.filter((o) => (near(o.t.box[0], e.t.box[0], 1.5) || near(o.t.box[2], e.t.box[2], 1.5)) && near(o.kx, e.kx, 1.5) && near(o.t.fs, e.t.fs, 0.3))), rowE = entries.map((e) => entries.filter((o) => near(o.y, e.y, 1) && near(o.t.fs, e.t.fs, 0.3)));
    const gs = [...col, ...rowE].filter((g) => g.length > 1 && uniq(g.map(keyStyle)).length === g.length).sort((a, b) => b.length - a.length);
    // several columns of the same legend
    const g = gs[0]; if (!g) return null;
    const whole = entries.filter((e) => g.includes(e) || (g.some((o) => near(o.y, e.y, 1)) && near(e.t.fs, g[0].t.fs, 0.3)));
    return uniq(whole.map(keyStyle)).length === whole.length ? whole : g;
  };
  let entries = entriesOn(false); const entriesR = entriesOn(true);
  let legend = groupOf(entries, false); const legendR = groupOf(entriesR, true);
  if (legendR && (!legend || legendR.length >= legend.length)) {
    if (!legend || legendR.length > legend.length) legend = legendR;
    else { // both sides line up: the layout starts with whichever comes first
      const tx = Math.min(...[...legend, ...legendR].map((e) => e.t.box[0])), kx0 = Math.min(...[...legend, ...legendR].flatMap((e) => e.keys.map((k) => k.box[0])));
      if (tx < kx0) legend = legendR;
    }
  }
  const boxes = sh.shapes.filter((s) => s.closed && s.w > 14 && s.h > 7 && s.w < 0.9 * W && s.pts.length >= 4 && (s.fill ? lum(s.fill) > 0.9 : true));
  if (!legend && Math.max(entries.length, entriesR.length) > 1) { const lined = (en) => en.some((e) => en.some((o) => o !== e && near(o.kx, e.kx, 1.5) && near(o.t.fs, e.t.fs, 0.3) && Math.abs(o.y - e.y) < 3 * e.t.fs && !parseNumber(o.name) && !parseNumber(e.name) && o.keys.concat(e.keys).every((k) => k.pts.length === 2 || k.rect))); if (lined(entries) || lined(entriesR)) blockers.push("there's a key, but two of its lines look the same"); }
  if (!legend && entries.length === 1) {
    const named = entries.filter((q) => !parseNumber(q.name)), e = named.filter((q) => boxes.some((b) => inside(q.t.box, b.box, 1.5) && q.keys.every((k) => inside(k.box, b.box, 0.5) && k !== b))) [0] ?? named.find((q) => !q.in && q.keys.some((k) => k.pts.length === 2 || (k.rect && near(k.w, k.h, 1))));
    if (e) legend = [e];
  }
  const keySeqs = new Set();
  if (legend) {
    for (const e of legend) for (const k of e.keys) keySeqs.add(k.seq + ":" + k.box.join());
    const lb = boxOf(legend.flatMap((e) => [[e.t.box[0], e.t.box[1]], [e.t.box[2], e.t.box[3]], ...e.keys.flatMap((k) => [[k.box[0], k.box[1]], [k.box[2], k.box[3]]])]));
    pool = pool.filter((s) => {
      if (keySeqs.has(s.seq + ":" + s.box.join())) return false;
      if (s.closed && inside(lb, s.box, 2) && s.w < lb[2] - lb[0] + 60 && s.h < lb[3] - lb[1] + 60) return false; // the legend's own box
      return true;
    });
    legend.forEach((e) => used.add(e.t));
  }

  // ---- sort what is left ----
  const bars = [], marks = [], lines = [], bits = [], areas = [], multi = new Set(pool.filter((s) => s.subs > 1 && s.pts.length > 2 && !s.closed && s.stroke && !s.fill).map((s) => s.seq));
  for (const s of pool) {
    const ms = markerShape(s);
    if (s.rect && s.fill && Math.min(s.w, s.h) >= 0.4 && !(ms && ms.shape === "square" && Math.max(s.w, s.h) < 9)) { bars.push(s); continue; }
    if (s.rect && !s.fill && s.stroke && Math.max(s.w, s.h) > 10) { bars.push(s); continue; }
    if (s.rect && s.h < 0.4 && s.w > 2) { bars.push(s); continue; } // a bar of nought
    if (s.w < 0.05 && s.h < 0.05 && !s.fill) { unexplained.push(s); continue; } // a dot made of a line with no length
    if (ms) { marks.push({ s, ...ms }); continue; }
    if (s.pts.length === 2 && s.stroke && !(s.subs > 1 && multi.has(s.seq))) { bits.push(s); continue; }
    if (s.fill && (s.closed || !s.stroke)) { areas.push(s); continue; }
    if (s.stroke && s.closed) { areas.push(s); continue; }
    if (s.stroke) { lines.push(s); continue; }
    unexplained.push(s);
  }

  if (bars.length) for (let i = marks.length - 1; i >= 0; i--) { const m = marks[i]; if (m.shape === "square" && m.s.fill && bars.some((b) => b.fill === m.s.fill && b.stroke === m.s.stroke && (near(b.box[1], m.s.box[1], 0.3) || near(b.box[0], m.s.box[0], 0.3)))) { bars.push(m.s); marks.splice(i, 1); } }

  // + and x markers are two crossing strokes
  const cross = [];
  for (let i = 0; i < bits.length; i++) {
    const a = bits[i]; if (a.used || Math.max(a.w, a.h) > 16) continue;
    for (let j = i + 1; j < Math.min(bits.length, i + 4); j++) {
      const b = bits[j]; if (b.used || Math.max(b.w, b.h) > 16 || !near(cx(a), cx(b), 0.08) || !near(cy(a), cy(b), 0.08)) continue;
      const da = Math.atan2(a.pts[1][1] - a.pts[0][1], a.pts[1][0] - a.pts[0][0]), db = Math.atan2(b.pts[1][1] - b.pts[0][1], b.pts[1][0] - b.pts[0][0]);
      const la = Math.hypot(a.w, a.h), lb = Math.hypot(b.w, b.h);
      if (Math.abs(Math.sin(da - db)) < 0.9 || !near(la, lb, 0.15 * la)) continue;
      a.used = b.used = true; cross.push({ s: a, shape: a.w < 0.15 || a.h < 0.15 ? "plus" : "cross", c: [cx(a), cy(a)] }); break;
    }
  }
  marks.push(...cross);
  let rest = bits.filter((b) => !b.used);
  return { pool, bars, marks, lines, bits: rest, areas, legend, rules, notes, blockers, unexplained, styleOf, keyStyle };
}

// ---------- 6. one graph ----------
function build(F, frame, X, Y, sh, runs, segs, pageNo) {
  const g = { page: pageNo, box: F.map((v) => sig(v, 5)), blockers: [], notes: [], series: [] };
  const used = new Set([...(X?.runs ?? []), ...(Y?.runs ?? [])]);
  const ox = X?.fit ? offsetOf(F, true, runs, used) : null, oy = Y?.fit ? offsetOf(F, false, runs, used) : null;
  for (const [ax, o, nm] of [[X, ox, "x"], [Y, oy, "y"]]) if (o) {
    used.add(o.run);
    if (o.mult) { ax.fit = { ...ax.fit, mult: o.mult }; g.notes.push(`${nm} values multiplied by ${o.mult.toExponential(0)}, printed at the end of the axis`); }
    else if (o.word) g.notes.push(`${nm} axis is in ${o.word}`);
    else g.blockers.push(`"${o.odd}" by the ${nm} axis changes its values in a way we can't work out`);
  }
  for (const [A, nm] of [[X, "x"], [Y, "y"]]) if (A?.fit && A.runs.length > 1) {
    const joined = A.runs.filter((r) => runs.some((o) => o !== r && !A.runs.includes(o) && o.flat && /^[-−–]?\d+$/.test(o.str.replace(/\s/g, "")) && Math.abs(o.box[2] - r.box[0]) < 0.35 * o.fs && Math.min(o.box[3], r.box[3]) - Math.max(o.box[1], r.box[1]) > 0.2 * r.fs)).length;
    if (joined > 0.4 * A.runs.length) g.blockers.push(`the numbers on the ${nm} axis look like powers, printed in two pieces`);
  }
  const M = marksOf(F, sh, runs, segs, used, X, Y);
  g.blockers.push(...uniq(M.blockers)); g.notes.push(...M.notes);
  const [X0, Y0, X1, Y1] = F, W = X1 - X0, H = Y1 - Y0;
  const vx = X?.fit ? tidy(X.fit, X0, X1) : null, vy = Y?.fit ? tidy(Y.fit, Y0, Y1) : null;
  const nice = (v) => (typeof v === "number" ? sig(v, 12) : v);

  // ---- bars ----
  let barInfo = null;
  if (M.bars.length) {
    barInfo = readBars(M.bars, F, X, Y, vx, vy, g);
  }
  // ---- markers ----
  const dataMarks = [];
  let off = 0;
  for (const m of M.marks) { const [x, y] = m.c; if (x < X0 - 1 || x > X1 + 1 || y < Y0 - 1 || y > Y1 + 1) { off++; continue; } dataMarks.push(m); }
  const key = (m) => [m.shape, m.s.fill ?? "-", m.s.stroke ?? "-"].join("|");
  let mg = new Map();
  for (const m of dataMarks) { const k = key(m); if (!mg.has(k)) mg.set(k, []); mg.get(k).push(m); }
  const legendN = M.legend?.length ?? 0;
  if (mg.size > 6 && mg.size > legendN && uniq(M.lines.map((l) => l.stroke)).length < 3) { // coloured by a third value
    const by = new Map(); for (const m of dataMarks) { if (!by.has(m.shape)) by.set(m.shape, []); by.get(m.shape).push(m); }
    mg = by; g.notes.push("points are coloured by another value, which isn't read"); g.manyColours = true;
  }
  const colourOf = (s) => (s.fill && s.fill !== "none" && lum(s.fill) < 0.97 ? s.fill : s.stroke ?? s.fill);
  const series = [];
  for (const [, list] of mg) series.push({ kind: "points", colour: g.manyColours ? null : colourOf(list[0].s), shape: list[0].shape, size: median(list.map((m) => Math.max(m.s.w, m.s.h))), at: list.map((m) => m.c), sizes: uniq(list.map((m) => Math.round(Math.max(m.s.w, m.s.h) * 4))).length, seq: list[0].s.seq });
  if (series.some((s) => s.sizes > 3 && s.at.length > 6)) g.notes.push("points differ in size; the sizes aren't read");

  for (let i = series.length - 1; i > 0; i--) { const s = series[i], t = series.slice(0, i).find((q) => q.at.length === s.at.length && s.at.length > 1 && q.colour === s.colour && shared(q.at, s.at, 0.1) === q.at.length); if (t && t.colour === s.colour) series.splice(i, 1); }
  // an asterisk is a + and an x in one place
  for (let i = series.length - 1; i >= 0; i--) { const s = series[i]; if (s.shape !== "plus" && s.shape !== "cross") continue; const t = series.find((q) => q !== s && q.colour === s.colour && (q.shape === "plus" || q.shape === "cross") && q.at.length >= s.at.length && s.at.length > 1 && shared(s.at, q.at, 0.15) >= 0.95 * s.at.length); if (t) { t.shape = "star or cross"; series.splice(i, 1); } }
  // tiles, not markers: squares that touch one another in both directions
  for (const s of series) if (s.shape === "square" && s.at.length > 24) { const some = s.at.length > 600 ? s.at.filter((_, i) => i % Math.ceil(s.at.length / 300) === 0) : s.at, touch = (k) => some.filter((p) => s.at.some((q) => near(q[1 - k], p[1 - k], 0.1) && q[k] > p[k] + 0.1 && q[k] - p[k] < s.size * 1.35)).length; if (touch(0) > 0.5 * some.length && touch(1) > 0.5 * some.length) g.blockers.push("a grid of coloured tiles; its values are in the colours"); }

  // ---- lines ----
  const lineS = [];
  for (const s of M.lines) {
    if (Math.max(s.w, s.h) < 4 && s.pts.length < 6) { M.unexplained.push(s); continue; }
    lineS.push({ colour: s.stroke, dash: s.dash, pts: s.pts, curved: s.curved, dev: s.dev, anchors: s.anchors, seq: s.seq, subs: s.subs, lw: s.lw });
  }
  // straight two-point lines: joins between markers, error bars, fit lines, or unknown
  const errs = [], loose = [];
  const barMids = barInfo?.mids ?? [];
  for (const b of M.bits) {
    const v = b.w < 0.15, h = b.h < 0.15;
    if ((v || h) && !(v && h)) { errs.push(b); continue; }
    loose.push(b);
  }
  const joinsTwo = (b, s) => { const [p, q] = b.pts, L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; let n = 0; for (const c of s.at) { const t = ((c[0] - p[0]) * (q[0] - p[0]) + (c[1] - p[1]) * (q[1] - p[1])) / L, d = Math.abs((c[0] - p[0]) * (q[1] - p[1]) - (c[1] - p[1]) * (q[0] - p[0])) / L, r = s.size * 1.6 + 5; if (d < 0.7 && ((t > -r && t < 1.5) || (t > L - 1.5 && t < L + r))) n++; } return n >= 2; };
  const stray = [];
  for (const b of loose) {
    const s = series.find((q) => q.colour === b.stroke && joinsTwo(b, q)) ?? series.find((q) => joinsTwo(b, q));
    if (s && Math.hypot(b.w, b.h) < 0.6 * Math.hypot(W, H)) { (s.joins ??= []).push(b); continue; }
    stray.push(b);
  }
  for (const s of series) if (s.joins) { if (s.joins.length >= Math.max(1, 0.5 * (s.at.length - 1))) s.kind = "line"; else stray.push(...s.joins); }
  // error bars: a vertical (or sideways) stroke through a marker or a bar's end, with caps
  const caps = [];
  for (const b of errs) {
    const v = b.w < 0.15; let hit = false;
    if (series.some((s) => s.at.filter((c) => (v ? near(c[0], cx(b), 0.4) && c[1] >= b.box[1] - 0.6 && c[1] <= b.box[3] + 0.6 : near(c[1], cy(b), 0.4) && c[0] >= b.box[0] - 0.6 && c[0] <= b.box[2] + 0.6)).length > 2)) { caps.push(b); continue; } // a level line with readings on it
    for (const s of series) for (let i = 0; i < s.at.length && !hit; i++) {
      const c = s.at[i];
      if (v ? near(c[0], cx(b), 0.4) && c[1] >= b.box[1] - 0.6 && c[1] <= b.box[3] + 0.6 : near(c[1], cy(b), 0.4) && c[0] >= b.box[0] - 0.6 && c[0] <= b.box[2] + 0.6) {
        if (Math.max(b.w, b.h) <= s.size * 1.02 && v === false && false) continue;
        const slot = (s[v ? "ey" : "ex"] ??= [])[i]; s[v ? "ey" : "ex"][i] = slot ? [Math.min(slot[0], v ? b.box[1] : b.box[0]), Math.max(slot[1], v ? b.box[3] : b.box[2])] : v ? [b.box[1], b.box[3]] : [b.box[0], b.box[2]]; hit = true;
      }
    }
    if (!hit && barInfo) for (const m of barMids) if (m.vert === v && near(m.at, v ? cx(b) : cy(b), 0.6) && (v ? b.box[1] <= m.end + 0.6 && b.box[3] >= m.end - 0.6 : b.box[0] <= m.end + 0.6 && b.box[2] >= m.end - 0.6)) { m.err = m.err ? [Math.min(m.err[0], v ? b.box[1] : b.box[0]), Math.max(m.err[1], v ? b.box[3] : b.box[2])] : v ? [b.box[1], b.box[3]] : [b.box[0], b.box[2]]; hit = true; break; }
    if (!hit) caps.push(b);
  }
  { // short upright and level strokes that meet end to end away from any marker are a step line drawn in pieces
    const V = errs.filter((b) => b.w < 0.15), L = errs.filter((b) => b.h < 0.15); let meet = 0;
    for (const v of V) for (const l of L) for (const x of [l.box[0], l.box[2]]) for (const y of [v.box[1], v.box[3]]) if (near(x, cx(v), 0.12) && near(y, cy(l), 0.12)) meet++;
    if (meet >= 3) g.blockers.push("lines at right angles meet in the graph, so they may be steps or guides");
    for (const s of series) for (const [k, e0, i] of [["ey", Y0, 1], ["ex", X0, 0]]) if (s[k]) { const e = s[k].map((q, j) => q && [q, s.at[j]]).filter(Boolean); const foot = e.length > 2 ? e[0][0][0] : e0; if (e.length && (e.every(([q]) => near(q[0], e0, 1.2)) || (e.every(([q]) => near(q[0], foot, 0.3)) && uniq(e.map(([, c]) => Math.round(c[i] * 5))).length > 0)) && e.every(([q, c]) => near(q[1], c[i], 1.2) && q[1] - q[0] > 1)) { delete s[k]; g.notes.push("lines from the axis up to the points aren't error bars, so they're left out"); } }
  }
  { const tips = series.flatMap((s) => [...(s.ey ?? []).flatMap((e, i) => (e ? e.map((v) => [s.at[i][0], v, s]) : [])), ...(s.ex ?? []).flatMap((e, i) => (e ? e.map((v) => [v, s.at[i][1], s]) : []))]);
    if (tips.length > 3) for (const s of series) if (s.at.length < 400 && s.at.filter((c) => tips.some((t) => t[2] !== s && near(t[0], c[0], 0.6) && near(t[1], c[1], 1.2))).length > 0.7 * s.at.length) g.blockers.push("a set of marks sits on the ends of the error bars, so it isn't data"); }
  for (const s of series) for (const k of ["ey", "ex"]) if (s[k]) { const n = s[k].filter(Boolean).length; if (n < 0.5 * s.at.length && s.at.length > 3) g.blockers.push("a few marks have lines through them and most don't, so they may not be error bars"); }
  const ends = [];
  for (const s of series) { (s.ey ?? []).forEach((e, i) => e && ends.push([s.at[i][0], e[0], 1, s], [s.at[i][0], e[1], 1, s])); (s.ex ?? []).forEach((e, i) => e && ends.push([e[0], s.at[i][1], 0, s], [e[1], s.at[i][1], 0, s])); }
  for (const m of barMids) if (m.err) ends.push(...m.err.map((e) => (m.vert ? [m.at, e, 1] : [e, m.at, 0])));
  for (const b of caps) {
    const flat = b.h < 0.15;
    if (Math.max(b.w, b.h) < 26 && ends.some(([x, y, vert]) => !!vert === flat && near(cx(b), x, 0.5) && near(cy(b), y, 0.5))) continue;
    // a part-width rule at the bars' base, or a leader, or something we can't name
    if (flat && barInfo && near(cy(b), barInfo.basePx, 0.8)) continue;
    stray.push(b);
  }
  for (const b of stray) {
    if (Math.hypot(b.w, b.h) > 0.25 * Math.hypot(W, H) || (b.w > 0.3 * W)) lineS.push({ colour: b.stroke, dash: b.dash, pts: b.pts, curved: 0, seq: b.seq, subs: 1, lw: b.lw, two: true });
    else M.unexplained.push(b);
  }

  // an arrow: a shaft whose end meets the tip of a small open or solid head. It points at something; it isn't data.
  const arrows = [];
  const tips = lineS.filter((l) => l.pts.length === 3 && Math.max(...boxOf(l.pts).slice(2).map((v, i) => v - boxOf(l.pts)[i])) < 16);
  for (const t of tips) { const sh2 = lineS.find((l) => l !== t && l.pts.length <= 3 && l.colour === t.colour && [l.pts[0], l.pts[l.pts.length - 1]].some((e) => Math.hypot(e[0] - t.pts[1][0], e[1] - t.pts[1][1]) < 3)); if (sh2) { arrows.push(t.pts, sh2.pts); lineS.splice(lineS.indexOf(t), 1); lineS.splice(lineS.indexOf(sh2), 1); g.notes.push("an arrow in the graph points at something and isn't read as data"); } else { lineS.splice(lineS.indexOf(t), 1); M.unexplained.push({ box: boxOf(t.pts) }); } }
  const wordsIn = runs.filter((q) => !used.has(q) && q.flat && inside(q.box, F, 1));
  for (const l of lineS) if (l.pts.length <= 3 && wordsIn.some((w) => [l.pts[0], l.pts[l.pts.length - 1]].some(([x, y]) => x > w.box[0] - 0.8 * w.fs && x < w.box[2] + 0.8 * w.fs && y > w.box[1] - 0.8 * w.fs && y < w.box[3] + 0.8 * w.fs))) g.blockers.push("a line that starts at some words could be a pointer or data");
  // one line cut into pieces by the top or bottom of the axes, each piece its own path
  const onEdge = (p) => near(p[1], Y0, 0.06) || near(p[1], Y1, 0.06);
  lineS.sort((a, b) => a.seq - b.seq);
  for (let i = 1; i < lineS.length; i++) { const a = lineS[i - 1], b = lineS[i]; if (a.colour === b.colour && a.dash === b.dash && near(a.lw, b.lw, 0.01) && onEdge(a.pts[a.pts.length - 1]) && onEdge(b.pts[0]) && b.pts[0][0] > a.pts[a.pts.length - 1][0]) { b.join = a.join ?? "j" + a.seq; a.join = b.join; } }
  // join a line to the markers that sit on it; broken pieces of one path are one series
  let cutLine = 0; const byPath = new Map();
  for (const l of lineS) { const k = l.join ?? (l.subs > 1 ? "p" + l.seq : "s" + l.seq + ":" + byPath.size); if (!byPath.has(k)) byPath.set(k, { ...l, pieces: [l.pts] }); else byPath.get(k).pieces.push(l.pts); }
  const styles = new Map();
  for (const l of byPath.values()) {
    const all = l.pieces.flat();
    let host = null;
    for (const s of series) {
      if (s.hostOf || s.at.length < 2) continue;
      const on = s.at.filter((c) => all.some((p) => near(p[0], c[0], 0.35) && near(p[1], c[1], 0.35))).length;
      if (on >= 0.95 * s.at.length && all.length > 2 && s.at.length >= 0.3 * Math.min(all.length, 60)) { host = s; break; }
    }
    if (host) {
      host.kind = "line"; host.hostOf = true; host.line = l.colour; host.dash = l.dash;
      const extra = all.filter((p) => p[0] > X0 - 1 && p[0] < X1 + 1 && p[1] > Y0 - 1 && p[1] < Y1 + 1 && !host.at.some((c) => near(p[0], c[0], 0.35) && near(p[1], c[1], 0.35))).length;
      if (extra) host.smoothed = true;
      host.path = l.pieces;
      const anch = l.anchors ?? all; const bare = anch.filter((p) => p[0] > X0 + 0.5 && p[0] < X1 - 0.5 && p[1] > Y0 + 0.5 && p[1] < Y1 - 0.5 && !host.at.some((c) => near(p[0], c[0], 0.35) && near(p[1], c[1], 0.35))).length;
      if (bare && anch.length < 60) g.blockers.push("a line has readings with no marker on them, so some may be hidden");
      const gone = l.pieces.flatMap((p) => [p[0], p[p.length - 1]]).filter((p) => p[1] < Y0 - 0.8 || p[1] > Y1 + 0.8 || p[0] < X0 - 0.8 || p[0] > X1 + 0.8).length + (l.pieces.length === 1 ? all.filter((p) => p[1] < Y0 - 0.8 || p[1] > Y1 + 0.8).length * 2 : 0);
      if (gone && !off) cutLine += Math.max(1, Math.ceil(gone / 2));
      continue;
    }
    const k = [l.colour, l.dash].join(); styles.set(k, (styles.get(k) ?? 0) + 1);
    series.push({ kind: "line", colour: l.colour, dash: l.dash, at: all, pieces: l.pieces, curved: l.curved, bare: true, two: all.length === 2, seq: l.seq, lw: l.lw, path: l.pieces, dev: l.dev });
  }

  series.forEach((q) => { if (q.bare && q.dev > 0.8) g.blockers.push("a curve bends too much between its known points to trace"); });
  { const sl = series.filter((q) => q.two && !q.name).map((q) => ({ c: q.colour, a: Math.atan2(q.at[1][1] - q.at[0][1], q.at[1][0] - q.at[0][0]) })).map((q) => ({ ...q, a: ((q.a % Math.PI) + Math.PI) % Math.PI })).filter((q) => Math.min(q.a, Math.PI - q.a, Math.abs(q.a - Math.PI / 2)) > 0.03);
    if (sl.some((q) => sl.filter((o) => o.c === q.c && near(o.a, q.a, 0.01)).length > 2)) g.blockers.push("sloping parallel lines, as in a 3-D graph"); }
  // ---- areas ----
  for (const a of M.areas) {
    if (a.w < 0.12 * W && a.h < 0.12 * H) { M.unexplained.push(a); continue; }
    if (a.stroke && !a.fill && series.some((q) => (q.kind === "line" || q.bare) && (q.line ?? q.colour) === a.stroke)) g.blockers.push("a closed outline in the graph may be part of a line");
    if (a.stroke && !a.fill && a.pts.length > 12) g.blockers.push("a closed line drawn over the graph isn't a shape we can read");
    g.area = (g.area ?? 0) + 1;
  }
  if (g.area) g.notes.push(`${g.area} shaded ${g.area > 1 ? "areas" : "area"} in the graph ${g.area > 1 ? "aren't" : "isn't"} read`);

  // ---- names from the legend ----
  const all = [...series, ...(barInfo?.series ?? [])];
  if (M.legend) {
    const hit = new Set();
    for (const e of M.legend) {
      const ks = e.keys, col = uniq(ks.flatMap((k) => [k.fill, k.stroke]).filter((c) => c && lum(c) < 0.97)), hasLine = ks.some((k) => k.pts.length === 2 || (k.pts.length === 3 && k.h < 0.2)), dash = ks.find((k) => k.dash)?.dash ?? false, shp = ks.map((k) => (k.pts.length === 2 ? null : markerShape(k)?.shape)).filter(Boolean)[0] ?? (ks.length >= 2 && ks.every((k) => k.pts.length === 2) ? crossShape(ks) : null);
      let c = all.filter((s) => !hit.has(s) && (col.includes(s.colour) || (s.line && col.includes(s.line))));
      if (c.length > 1) { const byShape = c.filter((s) => (shp ? s.shape === shp : s.bare || s.kind === "bars")); if (byShape.length) c = byShape; }
      if (c.length > 1) { const near1 = (q) => c.filter(q), a1 = near1((s) => (s.dash || false) === dash), a2 = near1((s) => String(s.dash || "").split("|")[0] === String(dash || "").split("|")[0]), a3 = near1((s) => !!s.dash === !!dash); c = a1.length ? a1 : a2.length ? a2 : a3.length ? a3 : c; }
      if (c.length === 1 && !!c[0].dash !== !!dash && ks.every((k) => k.pts.length === 2) && c[0].bare) c = [];
      if (c.length === 1) { c[0].name = e.name; hit.add(c[0]); }
      else if (c.length > 1) { if (!g.manyColours) g.blockers.push(`the key "${e.name}" matches ${c.length} sets of marks`); }
      else if (!(g.area && ks.some((k) => k.rect))) g.blockers.push(`the key "${e.name}" has no marks that match it`);
    }
    g.legend = M.legend.map((e) => e.name);
  }

  // small marks drawn on the ends of the error bars belong to the bars
  for (let i = series.length - 1; i >= 0; i--) { const s = series[i]; if (s.kind !== "points" || s.name || s.at.length < 4) continue; if (s.at.filter((p) => ends.some(([x, y, v, own]) => own !== s && (v ? near(x, p[0], 0.5) && near(y, p[1], s.size) : near(y, p[1], 0.5) && near(x, p[0], s.size)))).length >= 0.95 * s.at.length) series.splice(i, 1); }

  // ---- values ----
  let clipped = off + cutLine, total = 0;
  const cat = X?.cats && !X.fit ? X.cats : null, catGap = cat ? median(cat.slice(1).map((c, i) => c.pos - cat[i].pos)) : 0;
  for (const s of series) {
    if (s.two) { const c = clipTo(s.at, F); if (!c) continue; s.at = c; }
    const inn = [], o = { name: s.name ?? null, kind: s.kind, colour: s.colour };
    if (s.shape) o.shape = s.shape; if (s.dash) o.dashed = true;
    if (s.bare && s.pieces && !s.two) { // a line cut at the edge of the axes ends where it was cut, not at a reading
      const tk = Y?.ticks?.map((t) => t.pos) ?? [], cutAt = new Set(), n = s.pieces.length;
      s.pieces.forEach((p, k) => [p[0], p[p.length - 1]].forEach((q, e) => { for (const edge of [Y0, Y1]) if (near(q[1], edge, 0.06) && ((n > 1 && !(k === 0 && e === 0) && !(k === n - 1 && e === 1)) || !tk.some((t) => near(t, edge, 0.3)))) cutAt.add(q); }));
      if (n === 1 && !cutAt.size && s.at.length > 3 && !(vy && [0].includes(nice(vy(s.at[0][1]))))) for (const q of [s.at[0], s.at[s.at.length - 1]]) if (onEdge(q)) {
        const rest = s.at.filter((o) => o !== q), gaps = rest.slice(1).map((o, i) => o[0] - rest[i][0]), gm = median(gaps), next = Math.abs(q[0] - (q === s.at[0] ? rest[0] : rest[rest.length - 1])[0]);
        if (vy && nice(vy(q[1])) === 0) continue;
        if (gaps.every((o) => near(o, gm, 0.02 * Math.abs(gm) + 0.05))) { if (!near(next, Math.abs(gm), 0.02 * Math.abs(gm) + 0.05)) cutAt.add(q); } else g.blockers.push("a line ends on the edge of the axes and may be cut off there");
      }
      if (cutAt.size) { s.at = s.at.filter((q) => !cutAt.has(q)); clipped += Math.max(1, Math.floor(cutAt.size / 2)); }
    }
    s.at.forEach((p, i) => { if (p[0] < X0 - 0.8 || p[0] > X1 + 0.8 || p[1] < Y0 - 0.8 || p[1] > Y1 + 0.8) { if (s.bare) clipped++; } else inn.push([p, i]); });
    if (!inn.length) { if (s.name) g.blockers.push(`"${s.name}" is drawn outside the axes`); continue; }
    total += inn.length;
    if (cat && vy) {
      const c = inn.map(([p]) => { const q = cat.reduce((b, k) => (Math.abs(k.pos - p[0]) < Math.abs(b.pos - p[0]) ? k : b)); return { q, d: Math.abs(q.pos - p[0]), p }; });
      const good = c.filter((k) => k.d < Math.max(0.6, 0.02 * catGap));
      if (good.length === c.length && uniq(c.map((k) => k.q.name)).length === c.length) o.points = c.map((k) => [k.q.name, nice(vy(k.p[1]))]);
      else if (s.kind === "line" && (s.curved || s.smoothed || s.at.length > 5 * cat.length) && uniq(good.map((k) => k.q.name)).length === good.length && good.length >= cat.length && good.length >= 3) { o.points = good.map((k) => [k.q.name, nice(vy(k.p[1]))]); o.smoothed = true; }
      else if (good.length === c.length) o.points = c.map((k) => [k.q.name, nice(vy(k.p[1]))]); // several readings under one name
      else g.blockers.push("points don't line up with the names on the x axis");
      if (o.points && uniq(good.map((k) => k.q.name)).length < cat.length && s.kind === "line") g.notes.push(`${s.name ?? "a line"} has no reading for some names`);
    } else if (vx && vy) {
      const steps = s.bare && !s.two ? stepOf(s.at) : null;
      if (steps?.some((t, i) => i && !near(t[0], steps[i - 1][1], 0.3))) g.blockers.push("a line goes up and down too finely to tell its steps from its readings");
      if (steps) { o.kind = "steps"; o.steps = steps.map((t) => [nice(vx(t[0])), nice(vx(t[1])), nice(vy(t[2]))]); }
      else {
        o.points = inn.map(([p]) => [nice(vx(p[0])), nice(vy(p[1]))]);
        if (s.bare && (s.curved || s.at.length > 120)) { o.kind = "curve"; o.about = "the shape of the line; the file doesn't show which places on it were readings"; }
        else if (s.bare && s.at.length > 12 && dense(s.at)) { o.kind = "curve"; o.about = "the line was smoothed or has very many readings, so single readings can't be told apart"; }
        if (s.two) { o.kind = "straight line"; }
      }
    }
    for (const k of ["ey", "ex"]) if (s[k]) { const v = k === "ey" ? vy : vx; if (v) o[k === "ey" ? "errorY" : "errorX"] = inn.map(([, i]) => (s[k][i] ? s[k][i].map((q) => nice(v(q))) : null)); }
    if (s.smoothed) o.smoothed = true;
    if (inn.length === s.at.length && o.points?.length === s.at.length) s.out = o; else if (o.points) { s.at = inn.map(([p]) => p); if (o.points.length === s.at.length) s.out = o; }
    if (o.points?.length || o.steps?.length) g.series.push(o);
  }
  if (barInfo) for (const s of barInfo.series) { total += s.out.length; const o = { name: s.name ?? null, kind: barInfo.hist ? "histogram" : "bars", colour: s.colour }; if (barInfo.hist) o.bins = s.out.map((b) => [nice(b.a), nice(b.b), nice(b.v)]); else o.bars = s.out.map((b) => [nice(b.k), nice(b.v)]); const e = s.out.map((b) => (b.m?.err ? b.m.err.map((q) => nice((barInfo.vert ? vy : vx)(q))) : null)); if (e.some(Boolean)) o.error = e; g.series.push(o); }

  if (clipped) { g.offAxis = clipped; g.notes.push(`at least ${clipped} ${clipped > 1 ? "readings run" : "reading runs"} off the edge of the axes, so ${clipped > 1 ? "they are" : "it is"} left out`); }
  // ---- things we can't name ----
  const un = M.unexplained.filter((s) => { const c = [cx(s), cy(s)]; return c[0] > X0 - 1 && c[0] < X1 + 1 && c[1] > Y0 - 1 && c[1] < Y1 + 1; });
  if (un.length) g.blockers.push(`${un.length} ${un.length > 1 ? "marks" : "mark"} in the graph we can't name`);
  g.unexplained = un.length; g.total = total;
  // a mark level with loose text inside the plot might be a key, not a reading
  const inText = runs.filter((r) => !used.has(r) && r.flat && inside(r.box, F, 1));
  const beside = [];
  for (const t of inText) for (const s of series) if (s.shape && s.at.some((c) => near(c[1], t.mid[1], 0.3 * t.fs) && ((c[0] < t.box[0] && t.box[0] - c[0] < 3.2 * t.fs) || (c[0] > t.box[2] && c[0] - t.box[2] < 3.2 * t.fs)))) beside.push(t);
  if (beside.length >= 4 && clusters(beside.map((t) => t.box[0]), 2).length > 0.7 * beside.length) g.notes.push("words beside the points look like their names, which aren't read"); else if (beside.length) g.maybeKey = beside[0].str;
  if (g.maybeKey) g.blockers.push(`a mark beside the words "${g.maybeKey}" could be a key or a reading`);
  const spots = [...series.flatMap((s) => (s.shape ? s.at : [])), ...(barInfo?.mids ?? []).map((m) => (m.vert ? [m.at, m.end] : [m.end, m.at]))];
  const chars = inText.filter((t) => t.str.length <= 2 && !spots.some((c) => Math.abs(c[0] - t.mid[0]) < 2.6 * t.fs && Math.abs(c[1] - t.mid[1]) < 2 * t.fs));
  if (chars.length >= 3) g.blockers.push(`${chars.length} letters or symbols in the graph may be data points`);
  if (M.legend && g.series.some((s) => !s.name)) g.notes.push("some sets of marks aren't in the key, so they have no name");
  if (!M.legend && g.series.filter((s) => s.kind !== "straight line").length > 1) g.notes.push("no legend was found, so the sets have no names");
  for (const r of M.rules) if (r.stroke || r.fill) { const h = r.w > r.h, at = h ? cy(r) : cx(r), T = (h ? Y : X)?.ticks?.some((t) => near(t.pos, at, 1)); const c = r.stroke ?? r.fill, like = M.rules.filter((o) => (o.w > o.h) === h && (o.stroke ?? o.fill) === c && (o.dash || false) === (r.dash || false) && near(o.lw, r.lw, 0.05)).length; if ((like <= 3 && (!T || M.rules.some((o) => o !== r && (o.stroke ?? o.fill) === c && (o.dash || false) === (r.dash || false) && near(o.lw, r.lw, 0.05) && (o.w > o.h) === h && !(h ? Y : X)?.ticks?.some((t) => near(t.pos, h ? cy(o) : cx(o), 1))) || (like === 1 && saturated(c))))  && lum(c) < 0.8 && (h ? vy : vx) && (h ? at > Y0 + 1 && at < Y1 - 1 : at > X0 + 1 && at < X1 - 1)) (g.rules ??= []).push({ [h ? "y" : "x"]: nice((h ? vy : vx)(at)), colour: c }); }
  if (g.rules) g.notes.push(`${g.rules.length} straight ${g.rules.length > 1 ? "lines run" : "line runs"} right across the graph, listed apart from the data`);
  roundTrip(g, F, sh, M, series, barInfo, arrows, errs);
  return g;
}
/**
 * The last check: lay what was read back over the page. Every sloping line drawn inside the axes has to be under
 * something that was read, and every joined pair of readings has to have a drawn line under it.
 */
function roundTrip(g, F, sh, M, series, barInfo, arrows, errs) {
  const C = 6, box = (cells, p, q, tag) => { const L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.ceil(L / 3) || 1, seg = [p, q, tag]; let last = ""; for (let i = 0; i <= n; i++) { const a = Math.floor((p[0] + ((q[0] - p[0]) * i) / n) / C), b = Math.floor((p[1] + ((q[1] - p[1]) * i) / n) / C), k = a + "," + b; if (k === last) continue; last = k; if (!cells.has(k)) cells.set(k, []); cells.get(k).push(seg); } };
  const hit = (cells, p, tol) => { const a = Math.floor(p[0] / C), b = Math.floor(p[1] / C); for (let i = a - 1; i <= a + 1; i++) for (let j = b - 1; j <= b + 1; j++) for (const [u, v] of cells.get(i + "," + j) ?? []) { const dx = v[0] - u[0], dy = v[1] - u[1], L = dx * dx + dy * dy, t = L ? Math.max(0, Math.min(1, ((p[0] - u[0]) * dx + (p[1] - u[1]) * dy) / L)) : 0; if (Math.hypot(p[0] - u[0] - t * dx, p[1] - u[1] - t * dy) <= tol) return true; } return false; };
  const inF = (p, m) => p[0] > F[0] + m && p[0] < F[2] - m && p[1] > F[1] + m && p[1] < F[3] - m;
  const ink = new Map(), read = new Map(), told = [];
  const add = (cells, pts) => { for (let i = 1; i < pts.length; i++) box(cells, pts[i - 1], pts[i]); };
  for (const s of series) {
    if (s.kind !== "line" && !s.bare) continue;
    const own = s.path?.length ? s.path : (s.joins ?? []).map((b) => b.pts);
    own.forEach((p) => add(ink, p));
    // where a line leaves the axes, its last stretch has no reading at the far end
    const out = (p) => !inF(p, 0.8); for (const p of own) for (let i = 1; i < p.length; i++) if (out(p[i - 1]) !== out(p[i])) box(read, p[i - 1], p[i]);
    if (s.smoothed) { own.forEach((p) => add(read, p)); told.push([s, true]); } else { add(read, s.at); told.push([s, false]); }
  }
  // 1. every joined pair has ink under it
  let gaps = 0;
  for (const [s, smooth] of told) if (!smooth) {
    const joined = !s.path?.length, cut = joined ? s.size * 1.2 + 4 : 0; // a line that stops short of its markers
    for (let i = 1; i < s.at.length; i++) { const p = s.at[i - 1], q = s.at[i], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < 1.5 || L < 2 * cut) continue; for (const t of [0.35, 0.5, 0.65]) { const m = [p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])]; if (!hit(ink, m, 0.8)) { (s.breaks ??= []).push(i); break; } } }
    if (s.breaks) { const fwd = s.at.every((p, i) => !i || p[0] >= s.at[i - 1][0] - 0.1), few = s.breaks.length <= Math.max(2, 0.34 * s.at.length) || (g.offAxis && s.breaks.length < s.at.length); if (fwd && few && s.out) { s.out.breaks = s.breaks.filter((i) => i > 0); g.notes.push("a line has gaps, so the readings on each side of a gap aren't joined"); } else gaps++; }
  } else if (s.path?.length > 1) { // a curve in pieces
    const e = s.path; for (let i = 1; i < e.length; i++) { const p = e[i - 1][e[i - 1].length - 1], q = e[i][0]; if (Math.hypot(p[0] - q[0], p[1] - q[1]) > 1.5 && inF(p, 1) && inF(q, 1)) gaps++; } }
  if (gaps) g.gaps = gaps;
  // 2. every sloping stroke inside the axes is under something that was read
  for (const p of arrows) add(read, p);
  for (const e of M.legend ?? []) for (const k of e.keys) add(read, k.closed ? [...k.pts, k.pts[0]] : k.pts);
  const marksAt = new Map(); for (const m of M.marks) { const k = Math.floor(m.c[0] / 30) + "," + Math.floor(m.c[1] / 30); if (!marksAt.has(k)) marksAt.set(k, []); marksAt.get(k).push(m); }
  const inMark = (p) => { const a = Math.floor(p[0] / 30), b = Math.floor(p[1] / 30); for (let i = a - 1; i <= a + 1; i++) for (let j = b - 1; j <= b + 1; j++) for (const m of marksAt.get(i + "," + j) ?? []) if (Math.abs(p[0] - m.c[0]) <= m.s.w / 2 + 0.6 && Math.abs(p[1] - m.c[1]) <= m.s.h / 2 + 0.6) return true; return false; };
  let lost = 0; const D = Math.hypot(F[2] - F[0], F[3] - F[1]);
  for (const s of sh.shapes) {
    if (!s.stroke || s.fill || s.closed || s.rect || lum(s.stroke) > 0.97) continue;
    if (s.w < 0.15 || s.h < 0.15) continue;
    const v = s.clip ? cut(s.clip, F) : F; if (v[2] <= v[0] || v[3] <= v[1] || overlap(s.box, v) <= 0) continue;
    if (!(s.clip && inside(s.clip, F, 3)) && !inside(s.box, F, 14)) continue;
    let bad = 0;
    for (let i = 1; i < s.pts.length; i++) { const p = s.pts[i - 1], q = s.pts[i], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (!L) continue; const n = Math.min(60, Math.ceil(L / 4)); for (let k = 0; k < n; k++) { const t = (k + 0.5) / n, m = [p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])]; if (m[0] > v[0] + 1 && m[0] < v[2] - 1 && m[1] > v[1] + 1 && m[1] < v[3] - 1 && !hit(read, m, 1) && !inMark(m)) bad += L / n; } }
    lost += bad;
  }
  if (g.gaps) g.blockers.push("what we read joins points that the page doesn't join, so a line has gaps or isn't one line");
  if (lost > 0.03 * D) g.blockers.push("part of a line drawn in the graph isn't in what we read");
  delete g.gaps;
}
/** How many of `a`'s points have one of `b`'s within `tol`. */
function shared(a, b, tol) {
  const m = new Map(), k = (x, y) => x + "," + y; for (const p of b) { const q = k(Math.floor(p[0]), Math.floor(p[1])); if (!m.has(q)) m.set(q, []); m.get(q).push(p); }
  let n = 0; for (const p of a) { let ok = false; for (let i = Math.floor(p[0] - tol); i <= Math.floor(p[0] + tol) && !ok; i++) for (let j = Math.floor(p[1] - tol); j <= Math.floor(p[1] + tol) && !ok; j++) ok = (m.get(k(i, j)) ?? []).some((q) => near(q[0], p[0], tol) && near(q[1], p[1], tol)); if (ok) n++; }
  return n;
}
const saturated = (c) => { if (!/^#[0-9a-f]{6}$/.test(c ?? "")) return false; const v = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)); return Math.max(...v) - Math.min(...v) > 60 || Math.max(...v) < 70; };
const crossShape = (ks) => (ks.some((k) => k.w < 0.15 || k.h < 0.15) ? "plus" : "cross");
/** More line than graph: vertices so close together that a smooth curve was drawn. */
function dense(p) { const d = p.slice(1).map((q, i) => Math.hypot(q[0] - p[i][0], q[1] - p[i][1])); let turn = 0; for (let i = 2; i < p.length; i++) { const a = Math.atan2(p[i - 1][1] - p[i - 2][1], p[i - 1][0] - p[i - 2][0]), b = Math.atan2(p[i][1] - p[i - 1][1], p[i][0] - p[i - 1][0]); let t = Math.abs(a - b); if (t > Math.PI) t = 2 * Math.PI - t; if (t < 0.35) turn++; } return median(d) < 7 && turn > 0.75 * (p.length - 2); }
/** Right-angled all the way and at least three levels: a step line. */
function stepOf(p) {
  if (p.length < 6) return null; const out = []; let jumps = 0, at = p[0];
  for (let i = 1; i < p.length; i++) {
    const dx = Math.abs(p[i][0] - p[i - 1][0]), dy = Math.abs(p[i][1] - p[i - 1][1]);
    if (dy > 0.05 && dx > 0.05) return null; // a slope
    if (dy > 0.05) { if (i > 1 && Math.abs(p[i - 1][1] - p[i - 2][1]) > 0.05 && Math.abs(p[i - 1][0] - p[i - 2][0]) <= 0.05 && (p[i][1] - p[i - 1][1]) * (p[i - 1][1] - p[i - 2][1]) < 0) return null; jumps++; at = p[i]; continue; } // up and straight back down is a spike, not a step
    if (dx > 0.05 && dy > 0.004) return null; // a curve that is nearly flat
    const l = out[out.length - 1]; if (l && near(l[2], p[i][1], 0.004)) l[1] = p[i][0]; else out.push([p[i - 1][0], p[i][0], p[i][1]]);
  }
  return out.length >= 3 && jumps >= 2 ? out : null;
}

/** The part of a straight line inside the box. */
function clipTo([a, b], F) {
  let t0 = 0, t1 = 1; const d = [b[0] - a[0], b[1] - a[1]];
  for (const k of [0, 1]) for (const [e, s] of [[F[k], -1], [F[k + 2], 1]]) { const p = s * d[k], q = s * (e - a[k]); if (Math.abs(p) < 1e-9) { if (q < -0.8) return null; } else { const t = q / p; if (p < 0) t0 = Math.max(t0, t); else t1 = Math.min(t1, t); } }
  return t1 - t0 < 0.02 ? null : [t0, t1].map((t) => [a[0] + t * d[0], a[1] + t * d[1]]);
}

function readBars(bars, F, X, Y, vx, vy, g) {
  const [X0, Y0, X1, Y1] = F, W = X1 - X0, H = Y1 - Y0;
  const real = bars.filter((b) => { // full-height or full-width bands behind the graph
    if (b.fa < 0.6 && (b.h > 0.97 * H || b.w > 0.97 * W)) { g.notes.push("a shaded band behind the graph isn't read"); return false; } return true; });
  if (!real.length) return null;
  const seen = real.map((b) => cut(b.box, F)); if (seen.every((b) => b[2] - b[0] > 0.97 * W) || seen.every((b) => b[3] - b[1] > 0.97 * H)) { g.blockers.push("boxes run right across the graph, so they aren't bars"); return null; }
  const fail = (m) => { g.blockers.push(m); return null; };
  const share = (vals) => { const c = clusters(vals, 0.25); return { v: c[0].v, p: c[0].n / vals.length }; };
  // stacked bars: chains of touching boxes with the same sides
  const cols = (vert) => { const m = new Map(); for (const b of real) { const k = vert ? Math.round(b.box[0] * 4) + ":" + Math.round(b.box[2] * 4) : Math.round(b.box[1] * 4) + ":" + Math.round(b.box[3] * 4); const kk = [...m.keys()].find((q) => { const [a, c] = q.split(":").map(Number), [d, e] = k.split(":").map(Number); return near(a, d, 1) && near(c, e, 1); }) ?? k; if (!m.has(kk)) m.set(kk, []); m.get(kk).push(b); } return [...m.values()]; };
  const view = (vert) => {
    const lo = vert ? 1 : 0, hi = vert ? 3 : 2, val = vert ? Y : X, name = vert ? X : Y;
    if (!val?.fit || val.fit.scale === "date" || !(name?.fit || name?.cats)) return null;
    const zero = val.fit.scale === "linear" ? (0 - (val.fit.add ?? 0) - val.fit.c) / val.fit.k : null;
    const groups = cols(vert), stacked = groups.some((c) => c.length > 1);
    const edges = real.flatMap((b) => [b.box[lo], b.box[hi]]);
    const c = clusters(edges, 0.25), maxN = c[0].n;
    // the base: the edge most bars share; prefer nought when it's as common
    let base = c.filter((k) => k.n >= Math.min(maxN, groups.length) * 0.999).sort((a, b) => (zero == null ? 0 : Math.abs(a.v - zero) - Math.abs(b.v - zero)))[0].v;
    const onBase = groups.filter((q) => q.some((b) => near(b.box[lo], base, 0.4) || near(b.box[hi], base, 0.4))).length / groups.length;
    const widths = groups.map((q) => (vert ? q[0].w : q[0].h)), even = Math.max(...widths) - Math.min(...widths) < 0.06 * Math.max(...widths) + 0.3;
    return { vert, lo, hi, base, zero, groups, stacked, onBase, even, val, name };
  };
  const vs = [view(true), view(false)].filter((v) => v && v.onBase === 1);
  if (!vs.length) return fail("boxes in the graph don't share a starting line, so they aren't plain bars");
  let v = vs[0];
  if (vs.length === 2) {
    const s = (q) => (q.name.cats && !q.name.fit ? 4 : 0) + (q.even ? 2 : 0) + (q.zero != null && near(q.base, q.zero, 0.6) ? 2 : 0) + (q.vert ? 0.1 : 0) - (q.stacked ? 1 : 0);
    if (Math.abs(s(vs[0]) - s(vs[1])) < 0.5) return fail("the boxes could be upright or sideways bars");
    v = s(vs[0]) > s(vs[1]) ? vs[0] : vs[1];
  }
  const { vert, lo, hi, base, zero, groups, val, name } = v, read = vert ? vy : vx, f0 = vert ? Y0 : X0, f1 = vert ? Y1 : X1;
  // a table of coloured tiles stacks too: every box the same height, filling the plot
  if (v.stacked && real.length > 8) { const hs = real.map((b) => (vert ? b.h : b.w)); if (Math.max(...hs) - Math.min(...hs) < 0.02 * Math.max(...hs) + 0.1) return fail("a grid of coloured tiles; its values are in the colours"); }
  const parts = [], mids = [];
  for (const q of groups) {
    const up = q.filter((b) => (b.box[lo] + b.box[hi]) / 2 >= base).sort((a, b) => a.box[lo] - b.box[lo]), dn = q.filter((b) => !up.includes(b)).sort((a, b) => b.box[hi] - a.box[hi]);
    for (const [list, s, e] of [[up, lo, hi], [dn, hi, lo]]) { let at = base; list.forEach((b, i) => {
      if (!near(b.box[s], at, 0.45)) { if (i && list.every((o) => near(o.box[s], base, 0.45))) parts.overlay = true; else parts.gap = true; }
      parts.push({ b, from: b.box[s], to: b.box[e], level: i, mid: vert ? cx(b) : cy(b), a: vert ? b.box[0] : b.box[1], z: vert ? b.box[2] : b.box[3] }); at = b.box[e]; }); }
  }
  if (parts.gap) return fail("some boxes float, so they aren't plain bars");
  if (parts.overlay) return fail("bars are drawn on top of one another");
  const cutOff = parts.filter((p) => p.to > f1 + 0.8 || p.to < f0 - 0.8);
  if (cutOff.length) return fail(`${cutOff.length} ${cutOff.length > 1 ? "bars run" : "bar runs"} off the edge of the axes`);
  const bv = read(base), range = Math.abs(read(f1) - read(f0));
  if (val.fit.scale === "linear" && Math.abs(bv) > 0.01 * range) { if (near(base, f0, 1)) g.notes.push(`the bars start at ${sig(bv, 4)}, so their lengths can't be compared`); else return fail(`the bars start at ${sig(bv, 4)}, which is neither nought nor the edge of the graph`); }
  else if (zero != null && read(f0) > 0.01 * range && val.fit.scale === "linear") g.notes.push(`the axis starts at ${sig(read(f0), 4)}, so the bars' lengths can't be compared`);
  // colours -> series
  const col = (b) => (b.fill && lum(b.fill) < 0.995 ? b.fill : b.stroke ?? b.fill);
  const by = new Map(); for (const p of parts) { const k = col(p.b); if (!by.has(k)) by.set(k, []); by.get(k).push(p); }
  let sets = [...by.entries()];
  const slot = (p) => { if (name.cats && !name.fit) return name.cats.reduce((b, k) => (Math.abs(k.pos - p.mid) < Math.abs(b.pos - p.mid) ? k : b)); return null; };
  // one bar per place in many colours is one set, coloured in
  if (sets.length > 1 && !v.stacked) { const sp = clusters(parts.map((p) => p.mid), 0.3), names = name.cats && !name.fit ? parts.map((p) => slot(p).name) : null; const alone = names ? uniq(names).length === parts.length && parts.every((p) => near(p.mid, slot(p).pos, Math.max(1.2, 0.08 * (p.z - p.a)))) : sp.length === parts.length && sets.every(([, l]) => l.length === 1); if (alone) { sets = [[null, parts]]; g.notes.push("bars have different colours but are read as one set"); } }
  // touching bars on a number axis are a histogram
  const sorted = [...parts].sort((a, b) => a.a - b.a), touch = sorted.slice(1).filter((p, i) => near(p.a, sorted[i].z, 0.02 * (p.z - p.a) + 0.15)).length;
  const hist = !!name.fit && sets.length === 1 && !v.stacked && parts.length > 2 && touch >= 0.6 * (parts.length - 1);
  if (name.fit && sets.length > 1 && !hist && !v.stacked) { // grouped bars round a number: use the group's middle
    const labels = name.ticks, gap = median(labels.slice(1).map((t, i) => Math.abs(t.pos - labels[i].pos))); name.cats = labels.map((t) => ({ name: t.str, pos: t.pos })); name.gapUsed = gap;
  }
  const useCats = name.cats && (!name.fit || name.gapUsed) && !hist;
  if (useCats) {
    const per = new Map(); for (const p of parts) { p.slot = name.cats.reduce((b, k) => (Math.abs(k.pos - p.mid) < Math.abs(b.pos - p.mid) ? k : b)); if (!per.has(p.slot)) per.set(p.slot, []); per.get(p.slot).push(p); }
    const gap = median(name.cats.slice(1).map((c, i) => Math.abs(c.pos - name.cats[i].pos))), full = Math.max(...[...per.values()].map((l) => l.length));
    for (const [s, l] of per) { const m = (Math.min(...l.map((p) => p.a)) + Math.max(...l.map((p) => p.z))) / 2; if (l.length === full && Math.abs(m - s.pos) > 0.12 * gap) return fail("bars don't line up with the names on the axis"); if (Math.max(...l.map((p) => p.z)) - Math.min(...l.map((p) => p.a)) > gap * 1.05) return fail("there are more bars than names on the axis"); }
    for (const [, l] of sets) { const n = l.map((p) => p.slot.name); if (uniq(n).length !== n.length) return fail("a set has two bars under one name"); }
    if (per.size < name.cats.length) g.notes.push(`${name.cats.length - per.size} of the names on the axis ${name.cats.length - per.size > 1 ? "have" : "has"} no bar`);
  }
  const rn = name.fit ? (vert ? vx : vy) : null;
  const series = sets.map(([c, l]) => ({ kind: "bars", colour: c, out: l.sort((a, b) => a.mid - b.mid).map((p) => { const m = { vert, at: p.mid, end: p.to }; if (!v.stacked) mids.push(m); return { k: useCats ? p.slot.name : rn(p.mid), a: rn ? rn(p.a) : null, b: rn ? rn(p.z) : null, v: p.level || v.stacked ? read(p.to) - read(p.from) : near(p.to, base, 0.02) && val.fit.scale === "linear" ? bv : read(p.to), m }; }) }));
  if (name.fit && parts.length < 3 && !hist && uniq(parts.map((p) => col(p.b))).length > 1) return fail("too few boxes to be sure they're bars");
  if (v.stacked && val.fit.scale === "log") return fail("stacked bars on a log axis");
  if (v.stacked) g.notes.push("stacked bars: each value is the length of its own piece");
  return { series, hist, vert, mids, basePx: base };
}

// ---------- words round the graph ----------
function wordsFor(F, g, X, Y, runs) {
  const [X0, Y0, X1, Y1] = F, taken = new Set([...(X?.runs ?? []), ...(Y?.runs ?? [])]), legend = new Set(g.legend ?? []);
  const free = runs.filter((r) => !taken.has(r) && !legend.has(r.str) && r.str.length > 1 && !/^(fig(ure)?|chart|graph|table)\.?\s*\d/i.test(r.str));
  const low = Math.min(Y0, ...(X?.runs ?? []).map((r) => r.box[1])), left = Math.min(X0, ...(Y?.side === "left" ? Y.runs : []).map((r) => r.box[0]));
  const xl = free.filter((r) => r.flat && r.box[3] < low + 2 && r.box[3] > low - 26 && r.mid[0] > X0 && r.mid[0] < X1 && Math.abs(r.mid[0] - (X0 + X1) / 2) < 0.3 * (X1 - X0) && r.w < X1 - X0 + 20).sort((a, b) => b.box[3] - a.box[3])[0];
  const yl = free.filter((r) => r.upright && r.box[2] < left + 2 && r.box[2] > left - 40 && r.mid[1] > Y0 && r.mid[1] < Y1).sort((a, b) => b.box[2] - a.box[2])[0];
  const tt = free.filter((r) => r.flat && r !== xl && r.box[1] > Y1 - 1 && r.box[1] < Y1 + 45 && r.mid[0] > X0 - 40 && r.mid[0] < X1 + 40 && r.w < (X1 - X0) * 1.25 && !parseNumber(r.str) && (Math.abs(r.mid[0] - (X0 + X1) / 2) < 0.12 * (X1 - X0) || near(r.box[0], X0, 6)) && !runs.some((o) => o !== r && o.flat && near(o.fs, r.fs, 0.3) && o.w > 0.8 * (X1 - X0) && Math.abs(o.y - r.y) < 2 * r.fs && Math.abs(o.y - r.y) > 0.5 * r.fs)).sort((a, b) => b.fs - a.fs || a.box[1] - b.box[1])[0];
  return { xLabel: xl?.str ?? null, yLabel: yl?.str ?? null, title: tt?.str ?? null };
}
function captionFor(F, runs) {
  const flat = runs.filter((r) => r.flat).sort((a, b) => b.y - a.y || a.x - b.x), lines = [];
  for (const r of flat) { const l = lines.find((q) => near(q.y, r.y, 1.5) && r.x - q.x1 < 2.5 * r.fs && r.x >= q.x1 - 3); if (l) { l.str += " " + r.str; l.x1 = r.x + r.w; } else lines.push({ y: r.y, x0: r.x, x1: r.x + r.w, fs: r.fs, str: r.str }); }
  let best = null;
  for (const l of lines) {
    if (!/^(fig(ure)?s?|chart|graph|plot)\.?\s*[A-Z]?\d+/i.test(l.str)) continue;
    if (l.x0 > F[2] + 10 || l.x1 < F[0] - 40) continue;
    const below = F[1] - l.y, above = l.y - F[3], d = below > 0 ? below : above > 0 ? above + 40 : Infinity;
    if (d < 170 && (!best || d < best.d)) best = { d, l };
  }
  if (!best) return null;
  let { str, y, x0, fs } = best.l;
  for (const l of lines.filter((q) => q.y < y - 1).sort((a, b) => b.y - a.y).slice(0, 4)) { if (y - l.y > 1.6 * fs || !near(l.fs, fs, 0.5) || !near(l.x0, x0, 30) || str.length > 400) break; str += " " + l.str; y = l.y; }
  return str;
}

// ---------- confidence ----------
function judge(g, F, X, Y) {
  const axis = (A, len) => { if (!A) return null; if (A.fit) return { scale: A.fit.scale, ticks: A.ticks.length, from: A.from, missPt: sig(A.fit.resid, 2), missShare: sig(A.fit.resid / len, 2), unit: A.fit.unit || undefined, by: A.fit.by, inherited: A.inherited || undefined, min: null, max: null }; if (A.cats) return { scale: "category", names: A.cats.map((c) => c.name), from: A.from }; return { scale: null }; };
  const W = F[2] - F[0], H = F[3] - F[1];
  g.x = axis(X, W); g.y = axis(Y, H);
  if (X?.fit) { const r = tidy(X.fit, F[0], F[2]); g.x.min = r(F[0]); g.x.max = r(F[2]); } if (Y?.fit) { const r = tidy(Y.fit, F[1], F[3]); g.y.min = r(F[1]); g.y.max = r(F[3]); }
  for (const A of [g.x, g.y]) for (const k of ["min", "max"]) if (typeof A?.[k] === "number") A[k] = sig(A[k], 5);
  for (const [A, n] of [[X, "x"], [Y, "y"]]) if (A?.fit?.ambiguous) g.blockers.push(`the ${n} labels can be read two ways (${A.fit.scale} or ${A.fit.ambiguous})`);
  if (X?.fit?.coarse) g.notes.push("the x axis shows months, so dates are good to the month");
  if (!g.series.length && !g.blockers.length) g.blockers.push("no marks we can read");
  const n = g.series.reduce((a, s) => a + (s.points ?? s.bars ?? s.bins ?? s.steps ?? []).length, 0);
  if (g.series.length && n < 2) g.blockers.push("too few marks to be sure it's a graph");
  let c = 1; const why = [];
  for (const [A, len, nm] of [[X, W, "x"], [Y, H, "y"]]) if (A?.fit) {
    if (A.from === "labels") { c *= 0.9; why.push(`${nm} axis has no tick marks or grid lines, so its scale comes from where the labels sit`); }
    if (A.ticks.length === 3) c *= 0.95;
    c *= 1 - Math.min(0.5, (A.fit.resid / len) * 40);
    if (A.inherited) c *= 0.95;
  } else c *= 0.97;
  if (!g.legend && g.series.length > 1) c *= 0.95;
  if (g.area) c *= 0.95;
  if (g.series.some((s) => s.kind === "curve")) c *= 0.95;
  if (g.offAxis) c *= 0.93;
  if (g.series.length > 1 && g.series.some((s) => s.kind === "points" && s.points.length === 1 && !s.name)) g.blockers.push("a mark on its own could be a pointer or a reading");
  if (g.series.length > 8) c *= 0.85;
  if (g.blockers.length) c = Math.min(c, 0.4) / g.blockers.length;
  g.confidence = sig(c, 2); g.why = why; g.blockers = uniq(g.blockers); g.notes = uniq(g.notes);
  g.status = g.blockers.length || c < GATE ? "not sure" : "read";
  delete g.unexplained; delete g.maybeKey; delete g.manyColours; delete g.area; delete g.total;
  return g;
}

/** Which side's labels to use. Numbers on the usual side that don't fit are never swapped for the far side's. */
function pick(s) {
  const ok = (a) => a && (a.fit || a.cats), odd = (a) => a?.misfit && a.from !== "labels";
  const one = (a, b) => (ok(a) && !(a.cats && !a.fit && a.misfit && b?.fit) ? a : ok(b) && b.fit && !odd(a) ? b : a ?? null);
  return { X: one(s.bottom, s.top), Y: one(s.left, s.right) };
}
/** Labels between two graphs belong to the nearer one. */
function sortOut(cands) {
  const key = (rs) => rs.map((r) => r.str + "@" + Math.round(r.x) + "," + Math.round(r.y)).join("|"), owners = new Map(), gap = (c, side, rs) => Math.min(...rs.map((r) => (side === "left" ? c.box[0] - r.box[2] : side === "right" ? r.box[0] - c.box[2] : side === "bottom" ? c.box[1] - r.box[3] : r.box[1] - c.box[3])));
  for (const c of cands) for (const side of ["left", "right", "top", "bottom"]) { const a = c.s[side]; if (!a) continue; for (const r of a.runs) { const d = Math.max(0, gap(c, side, a.runs)), o = owners.get(r); if (!o || d < o.d - 0.5) owners.set(r, { d, side, box: c.box }); } }
  const flip = { left: "right", right: "left", top: "bottom", bottom: "top" };
  for (const c of cands) { let moved = false; for (const side of ["left", "right", "top", "bottom"]) { const a = c.s[side]; if (!a) continue; const d = Math.max(0, gap(c, side, a.runs)); if (a.runs.some((r) => { const o = owners.get(r); return o.side === flip[side] && o.d < d - 1.5 && overlap(o.box, c.box) === 0; })) { c.s[side] = null; moved = true; } } if (moved) Object.assign(c, pick(c.s)); }
}

// ---------- a page ----------
async function readPage(page, pageNo, codes, turn = 0) {
  const ops = await page.getOperatorList();
  const [vx0, vy0, vx1, vy1] = page.view, w = vx1 - vx0, h = vy1 - vy0, rot = ((((page.rotate ?? 0) + turn) % 360) + 360) % 360;
  const base = rot === 90 ? [0, -1, 1, 0, -vy0, vx1] : rot === 180 ? [-1, 0, 0, -1, vx1, vy1] : rot === 270 ? [0, 1, -1, 0, vy1, -vx0] : [1, 0, 0, 1, -vx0, -vy0];
  const pg = rot % 180 ? { w: h, h: w } : { w, h };
  const dots = new Set();
  for (let i = 0; i < ops.fnArray.length; i++) if (ops.fnArray[i] === codes.OPS.setFont) { const n = ops.argsArray[i][0]; if (!dots.has(n)) try { if (/dingbats/i.test(page.commonObjs.get(n)?.name ?? "")) dots.add(n); } catch { /* not loaded */ } }
  { // the same font when its name has been lost: a font that writes nothing on the page but single "l"s
    const only = new Map(); let f = null;
    for (let i = 0; i < ops.fnArray.length; i++) { const o = ops.fnArray[i]; if (o === codes.OPS.setFont) f = ops.argsArray[i][0]; else if (o === codes.OPS.showText) { const gl = ops.argsArray[i][0].filter((c) => typeof c === "object" && c), e = only.get(f) ?? { n: 0, bad: false }; if (gl.length !== 1 || gl[0].originalCharCode !== 108) e.bad = true; e.n++; only.set(f, e); } }
    for (const [n, e] of only) if (!e.bad && e.n > 2) try { if (page.commonObjs.get(n)?.missingFile) dots.add(n); } catch { /* not loaded */ }
  }
  const sh = shapesOf(ops, codes, base, dots), out = { graphs: [], pictures: [], turned: rot };
  for (const im of sh.images) { const b = im.clip ? cut(im.box, im.clip) : im.box; if (b && b[2] - b[0] > 90 && b[3] - b[1] > 60) out.pictures.push({ page: pageNo, box: b.map((v) => sig(v, 4)), wholePage: b[2] - b[0] > 0.9 * pg.w && b[3] - b[1] > 0.9 * pg.h }); }
  if (sh.odd) out.unreadable = true;
  if (sh.shapes.length < 5) return out;
  if (sh.shapes.length > MOST) { out.tooMany = sh.shapes.length; return out; }
  const text = await page.getTextContent(), runs = runsOf(text.items.filter((t) => !dots.has(t.fontName)), base);
  if (runs.length < 3) return out;
  const segs = segsOf(sh.shapes), frames = framesOf(sh, segs, pg).slice(0, 400);
  // axes for every box
  const cands = [];
  for (const f of frames) {
    const s = {}; for (const side of ["bottom", "left", "top", "right"]) s[side] = sideOf(f.box, side, runs, segs);
    const { X, Y } = pick(s);
    cands.push({ f, box: f.box, X, Y, s });
  }
  sortOut(cands);
  // a box with no labels of its own can share a neighbour's, if its ticks or grid lines sit at the same places
  const own = (c) => (c.X?.fit || c.X?.cats) && (c.Y?.fit || c.Y?.cats);
  for (const c of cands) for (const [ax, i, j, isX] of [["X", 0, 2, true], ["Y", 1, 3, false]]) {
    if (c[ax]?.fit || (c[ax]?.cats && c[ax].from !== "labels") || (isX ? [c.s.bottom, c.s.top] : [c.s.left, c.s.right]).some((q) => q?.misfit && q.from !== "labels")) continue;
    const other = isX ? c.Y : c.X;
    const donor = cands.filter((d) => d !== c && d[ax]?.fit && !d[ax].inherited && near(d.box[i], c.box[i], 0.6) && near(d.box[j], c.box[j], 0.6) && overlap(d.box, c.box) === 0).sort((a, b) => (isX ? Math.abs(a.box[1] - c.box[1]) - Math.abs(b.box[1] - c.box[1]) : Math.abs(a.box[0] - c.box[0]) - Math.abs(b.box[0] - c.box[0])))[0];
    if (!donor) continue;
    const L = segsAlong(segs, isX, isX ? c.box[1] : c.box[0], -1, c.box[i], c.box[j]), want = donor[ax].ticks.map((t) => t.pos);
    if ([L.ticks, L.grid].some((m) => want.every((p) => m.some((q) => near(p, q, 0.3))))) c[ax] = { ...donor[ax], inherited: true, runs: [] };
  }
  const strong = (A) => (!A ? 0 : A.fit ? (A.from === "labels" ? 3 : 6) + Math.min(A.ticks.length, 8) * 0.1 : A.cats ? (A.from === "labels" ? 1.2 : 2) : A.misfit && A.from !== "labels" ? 1.5 : 0);
  for (const c of cands) c.score = strong(c.X) + strong(c.Y) + (c.f.why.has("clip") ? 0.5 : 0) + (c.f.why.has("grid") ? 0.3 : 0) + (c.f.why.has("axis line") ? -0.4 : 0) - (c.f.why.size === 1 && c.f.why.has("spines") ? 0.1 : 0);
  // a graph needs a number axis with evidence behind it, and something on the other axis
  let good = cands.filter((c) => (c.X?.fit || c.Y?.fit || (c.X?.misfit && c.X.from !== "labels") || (c.Y?.misfit && c.Y.from !== "labels")) && c.score >= 3.4);
  good.sort((a, b) => b.score - a.score || (b.box[2] - b.box[0]) * (b.box[3] - b.box[1]) - (a.box[2] - a.box[0]) * (a.box[3] - a.box[1]));
  const kept = [];
  const area = (b) => (b[2] - b[0]) * (b[3] - b[1]);
  for (const c of good) {
    const clash = kept.find((k) => overlap(k.box, c.box) > 0.3 * Math.min(area(k.box), area(c.box)));
    if (clash) { if (clash.box.every((v, i) => near(v, c.box[i], 2.5))) continue; continue; }
    const r = (c.box[2] - c.box[0]) / (c.box[3] - c.box[1]); if (r > 12 || r < 1 / 12) continue; // a colour bar
    kept.push(c);
  }
  for (const c of kept) {
    const g = build(c.box, c.f, c.X, c.Y, sh, runs, segs, pageNo);
    if (!c.X?.fit && !c.X?.cats) g.blockers.push(c.X?.misfit ? "the numbers along the x axis don't fit an even or a log scale" : "no labels we can read along the x axis");
    if (!c.Y?.fit && !c.Y?.cats) g.blockers.push(c.Y?.misfit ? "the numbers up the y axis don't fit an even or a log scale" : "no labels we can read up the y axis");
    if (c.Y?.cats && !c.Y.fit && !g.series.some((s) => s.bars)) g.blockers.push(c.Y.misfit ? "the numbers up the y axis don't fit an even or a log scale" : "the y axis has names, not numbers");
    if (c.X?.cats && c.X.misfit) g.notes.push("the numbers under the x axis aren't on an even scale, so they're used as names");
    if (c.box[0] < -0.05 * pg.w || c.box[2] > 1.05 * pg.w || c.box[1] < -0.05 * pg.h || c.box[3] > 1.05 * pg.h) g.blockers.push("the axes we found run off the page, so they may not be the graph's own");
    if (c.X?.from === "labels" && c.X.runs?.length && c.X.runs.every((q) => q.box[1] > c.box[3] - 1) && !c.X.inherited) g.blockers.push("the only numbers along x are above the graph with no tick marks, so they may be titles");
    // a second, different scale on the other side
    for (const [a, b, n] of [[c.s.left, c.s.right, "y"], [c.s.bottom, c.s.top, "x"]]) if (a?.fit && b?.fit && (b.from !== "labels" || (b.ticks.length > 2 && Math.min(...b.runs.map((r) => (n === "y" ? r.box[0] - c.box[2] : r.box[1] - c.box[3]))) < 18))) { const r1 = reader(a.fit), r2 = reader(b.fit), p = n === "y" ? c.box[1] : c.box[0], q = n === "y" ? c.box[3] : c.box[2]; const same = a.fit.scale === b.fit.scale && (a.fit.scale === "date" || (Math.abs(r1(p) - r2(p)) < 0.01 * Math.abs(r1(q) - r1(p)) && Math.abs(r1(q) - r2(q)) < 0.01 * Math.abs(r1(q) - r1(p)))); if (!same) g.blockers.push(`two ${n} axes with different scales, and nothing says which marks use which`); }
    Object.assign(g, wordsFor(c.box, g, c.X, c.Y, runs)); g.caption = captionFor(c.box, runs);
    judge(g, c.box, c.X, c.Y);
    const marked = g.series.length || g.blockers.some((b) => !/^no |don't fit/.test(b));
    if (!marked && !(c.X?.from !== "labels" && c.Y?.from !== "labels")) continue;
    if (!marked && !c.X?.fit && !c.Y?.fit) continue;
    out.graphs.push(g);
  }
  out.graphs.sort((a, b) => b.box[3] - a.box[3] || a.box[0] - b.box[0]);
  out.flatText = runs.filter((r) => r.flat).reduce((a, r) => a + r.str.length, 0); out.sidewaysText = runs.filter((r) => r.upright).reduce((a, r) => a + r.str.length, 0);
  out.sideways = runs.filter((r) => r.upright && parseNumber(r.str)).length;
  return out;
}

/** Every graph in a PDF. `pdf` is a pdf.js document, `OPS` its operator codes. */
export async function extractGraphs(pdf, OPS, opts = {}) {
  const codes = codesOf(OPS), graphs = [], pictures = [], errors = [];
  for (let i = 1; i <= Math.min(pdf.numPages, opts.maxPages ?? 400); i++) {
    const page = await pdf.getPage(i);
    try {
      let r = await readPage(page, i, codes);
      if (!r.graphs.some((g) => g.status === "read") && (r.sideways ?? 0) >= 6 && r.sidewaysText > r.flatText) for (const t of [90, 270]) { const q = await readPage(page, i, codes, t); if (q.graphs.some((g) => g.status === "read")) { q.graphs.forEach((g) => (g.turned = t)); r = { ...q, pictures: r.pictures }; break; } }
      graphs.push(...r.graphs); pictures.push(...r.pictures); if (r.tooMany) errors.push({ page: i, error: `${r.tooMany} drawn shapes on one page, which is more than this reader takes on` }); if (r.unreadable) errors.push({ page: i, error: "path data in a form this reader doesn't know" });
    } catch (e) { errors.push({ page: i, error: String(e?.message ?? e) }); if (opts.debug) throw e; }
    page.cleanup?.();
  }
  return { pages: pdf.numPages, graphs, pictures, errors };
}

// ---------- command line ----------
if (typeof process !== "undefined" && process.argv?.[1] && import.meta.url.endsWith(process.argv[1].split("/").pop())) {
  const { readFileSync } = await import("node:fs");
  const { getDocumentProxy, getResolvedPDFJS } = await import("/home/user/Exhbt/.claude/worktrees/words/node_modules/unpdf/dist/index.mjs");
  const { OPS } = await getResolvedPDFJS(), files = process.argv.slice(2).filter((a) => !a.startsWith("--")), json = process.argv.includes("--json");
  for (const f of files) {
    const t = performance.now(), pdf = await getDocumentProxy(new Uint8Array(readFileSync(f))), r = await extractGraphs(pdf, OPS, { debug: true });
    if (json) { console.log(JSON.stringify(r, null, 1)); continue; }
    console.log(`${f.split("/").pop()}: ${r.pages} pages, ${Math.round(performance.now() - t)} ms, ${r.pictures.length} pictures`);
    for (const g of r.graphs) { console.log(`  p${g.page} [${g.box}] ${g.status} ${g.confidence}  x:${g.x?.scale}/${g.x?.ticks ?? g.x?.names?.length}/${g.x?.from} y:${g.y?.scale}/${g.y?.ticks ?? g.y?.names?.length}/${g.y?.from}  ${[g.title, g.xLabel, g.yLabel].join(" | ")}`); for (const s of g.series) console.log(`     ${s.kind} ${s.name ?? "-"} ${s.colour} n=${(s.points ?? s.bars ?? s.bins ?? s.steps).length} ${JSON.stringify((s.points ?? s.bars ?? s.bins ?? s.steps).slice(0, 3))}`); if (g.caption) console.log("     caption:", g.caption); for (const b of g.blockers) console.log("     ? " + b); for (const b of g.notes) console.log("     . " + b); }
  }
}
