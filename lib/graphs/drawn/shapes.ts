/**
 * The page's drawing commands replayed: every painted shape in page points, y upwards.
 *
 * pdf.js 6.4 packs a path as constructPath [paintOp, [Float32Array], minMax]; in the array
 * 0 = move x y, 1 = line x y, 2 = curve x1 y1 x2 y2 x y, 3 = quadratic x1 y1 x y, 4 = close.
 */
import type { Box, Matrix, Picture, Pt, Shape, Shapes, Sign } from "./types";
import { signOf } from "./signs";
import { ap, boxOf, cut, mul, near } from "./small";

/** pdf.js's list of commands. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Ops = { fnArray: number[]; argsArray: any[] };
export type OpNames = Record<string, number>;
export type Codes = { OPS: OpNames; stroke: Set<number>; fill: Set<number>; image: Set<number> };
type Sub = { pts: Pt[]; closed: boolean; curved: number; dev?: number; anchors?: Pt[] };

export function codesOf(OPS: OpNames): Codes {
  const s = (...n: string[]) => new Set(n.map((k) => OPS[k]).filter((v) => typeof v === "number"));
  return {
    OPS,
    stroke: s("stroke", "closeStroke", "fillStroke", "eoFillStroke", "closeFillStroke", "closeEOFillStroke"),
    fill: s("fill", "eoFill", "fillStroke", "eoFillStroke", "closeFillStroke", "closeEOFillStroke"),
    image: s(
      "paintImageXObject",
      "paintInlineImageXObject",
      "paintImageMaskXObject",
      "paintInlineImageXObjectGroup",
      "paintImageXObjectRepeat",
      "paintImageMaskXObjectRepeat",
      "paintImageMaskXObjectGroup",
      "paintJpegXObject",
      "paintSolidColorImageMask",
    ),
  };
}

export function shapesOf(ops: Ops, codes: Codes, base: Matrix, dots = new Set<string>()): Shapes {
  const { OPS } = codes,
    shapes: Shape[] = [],
    images: Picture[] = [],
    clips: Box[] = [],
    signs: Sign[] = [];
  type Pen = { m: Matrix; fill: string; stroke: string; lw: number; dash: string | false; fa: number; sa: number; clip: Box | null };
  let g: Pen = { m: base, fill: "#000000", stroke: "#000000", lw: 1, dash: false, fa: 1, sa: 1, clip: null };
  const stack: Pen[] = [];
  let pending = false,
    odd = 0,
    tm: Matrix = [1, 0, 0, 1, 0, 0],
    font = "",
    fs = 1,
    mode = 0,
    lead = 0;
  const { fnArray, argsArray } = ops;
  for (let i = 0; i < fnArray.length; i++) {
    const f = fnArray[i],
      a = argsArray[i];
    if (f === OPS.save) stack.push({ ...g });
    else if (f === OPS.restore) {
      if (stack.length) g = stack.pop()!;
    } else if (f === OPS.transform) g.m = mul(g.m, a);
    else if (f === OPS.paintFormXObjectBegin) {
      stack.push({ ...g });
      if (a?.[0]) g.m = mul(g.m, a[0]);
      if (a?.[1]) {
        const b = a[1];
        g.clip = cut(g.clip, boxOf([ap(g.m, b[0], b[1]), ap(g.m, b[2], b[1]), ap(g.m, b[2], b[3]), ap(g.m, b[0], b[3])]));
      }
    } else if (f === OPS.paintFormXObjectEnd) {
      if (stack.length) g = stack.pop()!;
    } else if (f === OPS.setLineWidth) g.lw = a[0];
    else if (f === OPS.setDash) g.dash = dashOf(a[0]);
    else if (f === OPS.setFillRGBColor) g.fill = colour(a);
    else if (f === OPS.setStrokeRGBColor) g.stroke = colour(a);
    else if (f === OPS.setFillColorN) g.fill = "pattern";
    else if (f === OPS.setStrokeColorN) g.stroke = "pattern";
    else if (f === OPS.setFillTransparent) g.fill = "none";
    else if (f === OPS.setStrokeTransparent) g.stroke = "none";
    else if (f === OPS.setGState) {
      for (const [k, v] of a[0] ?? []) {
        if (k === "CA") g.sa = v;
        else if (k === "ca") g.fa = v;
        else if (k === "LW") g.lw = v;
        else if (k === "D") g.dash = dashOf(v?.[0]);
      }
    } else if (f === OPS.clip || f === OPS.eoClip) pending = true;
    // older R draws round points as the letter "l" of the Dingbats font, which is a filled circle
    else if (f === OPS.beginText) tm = [1, 0, 0, 1, 0, 0];
    else if (f === OPS.setTextMatrix) tm = [...(a.length === 6 ? a : a[0])];
    else if (f === OPS.moveText || f === OPS.setLeadingMoveText) {
      tm = mul(tm, [1, 0, 0, 1, a[0], a[1]]);
      if (f === OPS.setLeadingMoveText) lead = -a[1];
    } else if (f === OPS.setLeading) lead = a[0];
    else if (f === OPS.nextLine) tm = mul(tm, [1, 0, 0, 1, 0, -lead]);
    else if (f === OPS.setFont) {
      font = a[0];
      fs = a[1];
    } else if (f === OPS.setTextRenderingMode) mode = a[0];
    else if (f === OPS.showText && dots.has(font)) {
      let x = 0;
      for (const ch of a[0]) {
        if (typeof ch === "number") {
          x -= (ch / 1000) * fs;
          continue;
        }
        if (ch.originalCharCode === 108 || ch.unicode === "\u25cf") {
          const m = mul(g.m, tm),
            c = ap(m, x + 0.396 * fs, 0.347 * fs),
            q = ap(m, x + 0.757 * fs, 0.347 * fs),
            R = Math.hypot(q[0] - c[0], q[1] - c[1]),
            pts = [...Array(8)].map((_, k): Pt => [c[0] + R * Math.cos((k * Math.PI) / 4), c[1] + R * Math.sin((k * Math.PI) / 4)]);
          shapes.push({
            pts,
            closed: true,
            curved: 4,
            box: [c[0] - R, c[1] - R, c[0] + R, c[1] + R],
            w: 2 * R,
            h: 2 * R,
            fill: mode === 1 ? null : g.fill,
            stroke: mode === 1 || mode === 2 ? g.stroke : null,
            lw: g.lw,
            dash: false,
            fa: g.fa,
            sa: g.sa,
            clip: g.clip,
            seq: i,
            subs: 1,
            rect: false,
          });
        }
        x += ((ch.width ?? 0) / 1000) * fs;
      }
    } else if (codes.image.has(f)) images.push({ box: unitBox(g.m, a, f, OPS), clip: g.clip, seq: i });
    else if (f === OPS.shadingFill) {
      if (g.clip) images.push({ box: g.clip, clip: g.clip, seq: i, shading: true });
    } else if (f === OPS.constructPath) {
      const [paint, data] = a,
        buf = data?.[0];
      if (buf && !(buf instanceof Float32Array) && !Array.isArray(buf)) {
        odd++;
        continue;
      }
      if (!buf) {
        pending = false;
        continue;
      }
      // a form that holds one filled path and nothing else can be a letter
      if (
        !pending &&
        fnArray[i - 1] === OPS.paintFormXObjectBegin &&
        fnArray[i + 1] === OPS.paintFormXObjectEnd &&
        codes.fill.has(paint) &&
        !codes.stroke.has(paint)
      ) {
        const s = signOf(g.m, argsArray[i - 1]?.[1], buf);
        if (s) {
          signs.push(s);
          continue;
        }
      }
      const subs = readPath(buf, g.m);
      if (pending) {
        const all = subs.flatMap((s) => s.pts);
        if (subs.length) {
          const b = boxOf(all);
          g.clip = cut(g.clip, b);
          if (subs.length === 1 && isRect(subs[0])) clips.push(b);
        }
        pending = false;
      }
      const st = codes.stroke.has(paint) && g.sa > 0.01 && g.stroke !== "none",
        fi = codes.fill.has(paint) && g.fa > 0.01 && g.fill !== "none";
      if (!st && !fi) continue;
      const k = Math.sqrt(Math.abs(g.m[0] * g.m[3] - g.m[1] * g.m[2])) || 1;
      for (const s of subs) {
        if (s.pts.length < 2) continue;
        const b = boxOf(s.pts);
        shapes.push({
          pts: s.pts,
          closed: s.closed,
          curved: s.curved,
          dev: s.dev,
          anchors: s.anchors,
          box: b,
          w: b[2] - b[0],
          h: b[3] - b[1],
          fill: fi ? g.fill : null,
          stroke: st ? g.stroke : null,
          lw: g.lw * k,
          dash: g.dash,
          fa: g.fa,
          sa: g.sa,
          clip: g.clip,
          seq: i,
          subs: subs.length,
          rect: isRect(s),
        });
      }
    }
  }
  return { shapes, images, clips, signs, odd };
}
/** false for a solid line, or a name for the pattern that doesn't change with the line's width. */
const dashOf = (d: number[] | undefined): string | false => {
  if (!d?.length || !d.some((v) => v > 0)) return false;
  const v = [...d];
  if (v.length === 2 && v[1] === 0) return false;
  const m = Math.max(...v) || 1;
  return v.map((q) => Math.round((q / m) * 10)).join(",") + "|" + Math.round(Math.log2(m) * 2);
};
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const colour = (a: any[]): string =>
  typeof a[0] === "string" ? a[0].toLowerCase() : "#" + [a[0], a[1], a[2]].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
function readPath(d: ArrayLike<number>, m: Matrix): Sub[] {
  const subs: Sub[] = [];
  let s: Sub | null = null;
  for (let i = 0; i < d.length; ) {
    const op = d[i++];
    if (op === 0) {
      s = { pts: [ap(m, d[i], d[i + 1])], closed: false, curved: 0 };
      subs.push(s);
      i += 2;
    } else if (op === 1) {
      s?.pts.push(ap(m, d[i], d[i + 1]));
      i += 2;
    } else if (op === 2) {
      if (s) {
        bez(s, ap(m, d[i], d[i + 1]), ap(m, d[i + 2], d[i + 3]), ap(m, d[i + 4], d[i + 5]));
      }
      i += 6;
    } else if (op === 3) {
      if (s) {
        s.pts.push(ap(m, d[i + 2], d[i + 3]));
        s.curved++;
      }
      i += 4;
    } else if (op === 4) {
      if (s) {
        s.closed = true;
        const p: Pt = s.pts[0];
        subs.push((s = { pts: [p], closed: false, curved: 0 }));
      }
    } else break;
  }
  for (const q of subs) {
    // a path that returns to its start is closed; drop the repeated point
    const n = q.pts.length;
    if (n > 3 && near(q.pts[0][0], q.pts[n - 1][0], 0.02) && near(q.pts[0][1], q.pts[n - 1][1], 0.02)) {
      q.closed = true;
      q.pts.pop();
    }
  }
  return subs.filter((q) => q.pts.length > 1);
}
/** Adds a curve's end, with its middle point so that the box is close to the true outline. */
function bez(s: Sub, c1: Pt, c2: Pt, e: Pt) {
  const p = s.pts[s.pts.length - 1];
  const at = (t: number) => {
    const u = 1 - t;
    return [0, 1].map((k) => u * u * u * p[k] + 3 * u * u * t * c1[k] + 3 * u * t * t * c2[k] + t * t * t * e[k]) as Pt;
  };
  const q = at(0.5),
    far = (t: number, a: Pt, b: Pt) => {
      const o = at(t),
        L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      return L < 1e-6 ? 0 : Math.abs((o[0] - a[0]) * (b[1] - a[1]) - (o[1] - a[1]) * (b[0] - a[0])) / L;
    };
  s.dev = Math.max(s.dev ?? 0, far(0.25, p, q), far(0.75, q, e));
  (s.anchors ??= [p]).push(e);
  s.pts.push(q, e);
  s.curved++;
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function unitBox(m: Matrix, a: any[], f: number, OPS: OpNames): Box {
  if (f === OPS.paintImageXObjectRepeat || f === OPS.paintImageMaskXObjectRepeat) {
    const pos = f === OPS.paintImageXObjectRepeat ? a[3] : a[5],
      sx = a[1],
      sy = f === OPS.paintImageXObjectRepeat ? a[2] : a[4],
      p: Pt[] = [];
    for (let i = 0; pos && i < pos.length; i += 2) p.push(ap(m, pos[i], pos[i + 1]), ap(m, pos[i] + sx, pos[i + 1] + sy));
    if (p.length) return boxOf(p);
  }
  return boxOf([ap(m, 0, 0), ap(m, 1, 0), ap(m, 1, 1), ap(m, 0, 1)]);
}
function isRect(s: Sub) {
  if (s.curved || s.pts.length !== 4) return false;
  const p = s.pts,
    t = 0.05;
  return (
    (near(p[0][0], p[1][0], t) && near(p[2][0], p[3][0], t) && near(p[1][1], p[2][1], t) && near(p[3][1], p[0][1], t)) ||
    (near(p[0][1], p[1][1], t) && near(p[2][1], p[3][1], t) && near(p[1][0], p[2][0], t) && near(p[3][0], p[0][0], t))
  );
}
