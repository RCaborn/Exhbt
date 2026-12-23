import type { Fact } from "@/lib/graphs/recipe";
import { r1 } from "./marks";
import type { Box } from "./place";
import { footAxis, frame, leftAxis, leftRoom, order, seg, tickSize } from "./plane";
import { mean, nice, scale, ticks, dateTicks, type Scale, startsAt } from "./scale";
import type { Graph, Line, Scene, Shade } from "./scene";
import { asYears, cell, date, dateShow, forEach, number, unit, wrap } from "./text";
import { match } from "./slice";

/**
 * Tables of a few rows. Every row is a thing with a name, so every row is named, drawn large and has
 * its number printed. One is strong. Nothing is smoothed and nothing is left to a key.
 */
export function small(s: Scene, g: Graph) {
  if (g.r.small === "names") names(s, g);
  else if (g.r.small === "pair") pair(s, g);
  else if (g.r.small === "run") run(s, g);
  else points(s, g);
}

type Pt = [number, number];
const short = (t: string) =>
  t
    .replace(/,(?!\d).*$/, "")
    .replace(/\s*\([^)]*\)\s*$/, "")
    .trim();
const cap = (t: string) => (/^[a-z][A-Z]/.test(t) ? t : t.charAt(0).toUpperCase() + t.slice(1));
const R = (s: Scene) => (s.look.dot / 2) * (s.phone ? 4.4 : 5);
const BIG = (s: Scene) => (s.phone ? 21 : 25);
const path = (p: Pt[]) => p.map(([a, b], i) => `${i ? "L" : "M"}${r1(a)} ${r1(b)}`).join("");
const held = (s: Scene, a: Pt, b: Pt) => {
  for (const [x, y] of seg(a, b, Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 5)))) s.room.hold({ x: x - 2, y: y - 2, w: 4, h: 4 }, "line");
};
/** The rows a fact names. For a difference, the second row of the two is the one it is about, so it comes last. */
function rowsOf(g: Graph, f?: Fact): number[][] {
  if (!f) return [];
  const of = (q?: Fact) => {
    const m = q?.where ? match(g.data, q.where) : null;
    return m && !m.every(Boolean) ? m.flatMap((v, i) => (v ? [i] : [])) : [];
  };
  if (f.kind === "past") return [of(g.fact(f.parts?.[0]) ?? undefined)];
  return f.parts?.length === 2 ? f.parts.map((id) => of(g.fact(id))) : [of(f)];
}
const ends = (f?: Fact) => !!f && ["diff", "ratio", "percent"].includes(f.kind) && f.parts?.length === 2;
/** Whether a fact is the smallest, the largest or one row's own value, so that exactly one row is it. */
function topRow(g: Graph, f: Fact | undefined, V: (number | null)[]): number {
  const q = f?.kind === "past" ? g.fact(f.parts?.[0]) : f;
  if (!q || !["min", "max", "value"].includes(q.kind)) return -1;
  const m = q.where ? match(g.data, q.where) : null;
  let k = -1;
  V.forEach((v, i) => {
    if (v !== null && (!m || m[i]) && Math.abs(v - q.value) < 1e-6 * Math.max(1, Math.abs(v))) k = k < 0 ? i : k;
  });
  return k;
}

/* ---------------- one name and one number, or two ---------------- */

type Frame = {
  /** Names that stand over their rows, which no upright line may cross. */ over: Box[];
  side: boolean;
  left: number;
  right: number;
  at: number[];
  x: Scale;
  lo: number;
  foot: number;
  top: number;
};
/** The rows' names down the left, or over each row on a phone, and the scale they share. */
function rowsFrame(
  s: Scene,
  g: Graph,
  rows: number[],
  all: number[],
  tail: { v: number; w: number; left?: boolean }[],
  loose: number,
  heads: (y: number) => number,
): Frame {
  const by = g.col(g.r.by)!,
    z = tickSize(s),
    label = (i: number) => (i < 0 ? "Average" : g.called(by.levels![by.v![i]!]!, by.name)),
    wide = s.words ? Math.max(...rows.map((i) => s.m(label(i), s.tag, "b"))) : 0;
  const side = !s.words || wide < s.w * (s.phone ? 0.3 : 0.36),
    edge = side && s.words ? wide + 18 : 0;
  let lo0 = Math.min(...all),
    hi0 = Math.max(...all);
  const tight = lo0 > 0 && lo0 > hi0 * loose;
  // Values close together are shown close up. Every value is printed beside its dot, and the graph says the scale is cut.
  const pad = (hi0 - lo0) * 0.18;
  if (!tight) {
    lo0 = Math.min(0, lo0);
    hi0 = Math.max(0, hi0);
  }
  if (tight && s.words) s.said.push("The scale starts above zero");
  const [lo, hi] = tight ? [lo0 - pad, hi0] : [lo0, hi0],
    part = (v: number) => (v - lo) / (hi - lo || 1);
  // As wide as it can be with every number still inside the picture.
  let left = edge + (tight ? 2 : 5),
    right = s.w - 10;
  for (let go = 0; go < 6; go++) {
    for (const t of tail)
      if (t.left) {
        const p = part(t.v);
        if (p < 0.98) left = Math.max(left, (edge + t.w - right * p) / (1 - p));
      } else {
        const p = part(t.v);
        if (p > 0.02) right = Math.min(right, left + (s.w - left - t.w) / p);
      }
  }
  const x = scale(lo, hi, left, right);
  let y = heads(s.head);
  const top = y,
    pitch = s.tall ? Math.max(16, (s.tall - y - 8) / rows.length) : side ? (s.phone ? 36 : rows.length > 8 ? 36 : 42) : 56,
    at: number[] = [],
    over: Box[] = [];
  for (const i of rows) {
    const c = y + (side ? pitch / 2 : pitch - 16);
    at.push(c);
    if (s.words) {
      const b = s.write("marks", [{ text: label(i), weight: "b" }], 0, side ? c - s.tag * 0.62 : c - R(s) - 5 - s.tag * 1.24);
      if (!side) over.push({ x: -4, y: b.y - 2, w: b.x + b.w + 9, h: b.h + 3 });
    }
    y += pitch;
  }
  void z;
  return { over, side, left, right, at, x, lo, foot: y, top };
}
const signed = (g: Graph, y: string, v: number) => {
  const c = g.col(y)!;
  return unit(number(v, c.dp ?? 0), c.unit);
};

function names(s: Scene, g: Graph) {
  const r = g.r,
    yn = r.y[0]!,
    V = g.val(yn),
    by = g.col(r.by)!,
    f = g.fact(r.mark),
    rows: number[] = [];
  for (let i = 0; i < g.n; i++) if (V[i] !== null) rows.push(i);
  // Names that carry their own order (20 °C, 30 °C) keep it. The rest go from most to least.
  const own = rows.map((i) => Number(/-?\d+(?:\.\d+)?/.exec(by.levels![by.v![i]!]!.replace(/\u2212/g, "-"))?.[0] ?? NaN)),
    ordered = own.every((v, i) => !i || v > own[i - 1]!) || own.every((v, i) => !i || v < own[i - 1]!);
  // So do days, months and seasons, which a reader looks for in their own order.
  const dated = by.levels!.every((l) =>
    /^(?:mon|tues?|wed(?:nes)?|thu(?:rs?)?|fri|sat(?:ur)?|sun)(?:day)?s?$|^(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?|spring|summer|autumn|winter)(?: (?:term|\d{4}))?$/i.test(
      l.trim(),
    ),
  );
  if (!ordered && !dated) rows.sort((a, b) => V[b]! - V[a]!);
  const pair = ends(f)
      ? rowsOf(g, f)
          .map((q) => q[0])
          .filter((i): i is number => i !== undefined)
      : [],
    one = topRow(g, f, V),
    picked = f && !["mean", "median"].includes(f.kind) ? g.picked() : null;
  const hot = new Set(pair.length === 2 ? pair : one >= 0 ? [one] : picked ? rows.filter((i) => picked[i]) : []),
    main = pair.length === 2 ? pair[1]! : one;
  const mids = r.facts.filter((q) => ["mean", "median"].includes(q.kind) && !q.where && q.cols[0] === yn && q.id === r.mark),
    levels = g.lines(),
    text = (i: number) => signed(g, yn, V[i]!),
    bits = (i: number) =>
      levels.length && s.words && i !== main && /^ ?[a-z]/i.test(text(i).replace(/^[\u2212\d.,]+/, "")) ? number(V[i]!, g.col(yn)!.dp ?? 0) : text(i);
  const vals = rows.map((i) => V[i]!),
    big = BIG(s),
    wid = (i: number) => s.m(bits(i), i === main ? big : s.tag, i === main ? "f" : hot.has(i) ? "b" : "r") + R(s) + 9;
  const neg = Math.min(...vals) < 0,
    all = [...vals, ...levels, ...mids.map((q) => q.value)];
  // Room at the right for each number after its own dot, no more than the longest needs.
  const axis = s.words ? wrap(g.title(yn), s.w, tickSize(s), "r", s.m) : [];
  const line = levels.length
    ? (r.guide!.name ?? g.value(r.guide!.at)!.text)
    : mids[0]
      ? `${mids[0].kind === "mean" ? "Average" : "Middle one"} ${mids[0].text}`
      : "";
  const F = rowsFrame(
    s,
    g,
    rows,
    all,
    s.words ? rows.map((i) => ({ v: V[i]!, w: wid(i) + 1, left: neg && V[i]! < 0 })) : [],
    /^(?:number|share|total|count)\b/i.test(yn) ? 1 : 0.75,
    (y) => {
      if (axis.length)
        s.write(
          "ground",
          axis.map((t) => ({ text: t, size: tickSize(s), tone: "muted" as const })),
          0,
          0,
        );
      return y + axis.length * tickSize(s) * 1.24 + (axis.length ? 8 : 4) + (line && s.words ? s.tag * 1.24 + 6 : 0);
    },
  );
  const spot = (i: number, j: number) => {
    const h = i === main ? big : s.tag;
    return clear(
      s,
      pts[j]![0],
      wid(i) - R(s) - 9,
      h,
      V[i]! >= 0,
      levels.map((v) => x(v)),
      zero ?? F.left,
    );
  };
  const { x, at } = F,
    zero = F.lo > 0 ? undefined : x(0),
    rad = R(s),
    pts = rows.map((i, k): Pt => [x(V[i]!), at[k]!]),
    idx = (i: number) => rows.indexOf(i);
  if (zero !== undefined) s.line("ground", upTo(zero, F.top, F.foot, F.over), "gx-axis");
  // A thin stem from nothing says how much; where the scale is cut there is no nothing to start from, so a rule shows the row instead.
  const stem = (ks: number[], cls: string, layer: "marks" | "groups") =>
    s.line(layer, ks.map((k) => `M${r1(zero ?? F.left)} ${r1(at[k]!)}H${r1(pts[k]![0] - (pts[k]![0] >= (zero ?? 0) ? rad : -rad))}`).join(""), cls);
  if (zero !== undefined)
    stem(
      rows.map((_, k) => k),
      "gx-hair gx-s-soft",
      "marks",
    );
  else s.line("ground", at.map((y) => `M${r1(F.left)} ${r1(y)}H${r1(F.right)}`).join(""), "gx-grid");
  // The average stops for any number written across it. A limit never has one to stop for.
  const taken = s.words
    ? rows.map((i, j) => {
        const w = wid(i) - R(s) - 9,
          l = V[i]! < 0 ? pts[j]![0] - rad - 8 - w : pts[j]![0] + rad + 8,
          h = i === main ? big : s.tag;
        return { x: l - 4, y: at[j]! - h * 0.62, w: w + 8, h: h * 1.1 };
      })
    : [];
  for (const v of [...levels, ...mids.map((q) => q.value)])
    s.line("guides", upTo(x(v), F.top - 4, F.foot, [...F.over, ...(levels.length ? [] : taken)]), mids.length ? "gx-mean" : "gx-guide");
  if (line && s.words) {
    const px = x((levels.at(-1) ?? mids[0]?.value)!),
      w = s.m(line, s.tag, "r");
    s.write("guides", [{ text: line }], Math.max(w / 2, Math.min(s.w - w / 2, px)), F.top - 6 - s.tag * 1.24, "middle");
  }
  const k = idx(main);
  if (f?.kind === "past" && k >= 0) {
    const v = g.value(f.against)?.value ?? levels.at(-1);
    if (v !== undefined) s.line("finding", `M${r1(x(v))} ${r1(at[k]!)}H${r1(pts[k]![0])}`, "gx-run gx-s-strong gx-span");
  }
  if (pair.length === 2) {
    const a = pts[idx(pair[0]!)]!,
      b = pts[k]!;
    s.line("guides", `M${r1(a[0])} ${r1(a[1] + Math.sign(b[1] - a[1]) * (rad + 2))}V${r1(b[1])}`, "gx-gap");
    s.line("finding", `M${r1(a[0])} ${r1(b[1])}H${r1(b[0])}`, "gx-run gx-s-strong gx-span");
  }
  s.marks(
    "marks",
    "soft",
    pts.filter((_, j) => !hot.has(rows[j]!)),
    rad,
  );
  s.marks(
    "finding",
    "strong",
    pts.filter((_, j) => hot.has(rows[j]!)),
    rad * 1.12,
    { halo: true },
  );
  if (s.words)
    rows.forEach((i, j) => {
      const [px, py] = pts[j]!,
        m = i === main,
        h = m ? big : s.tag,
        w: Line = { text: bits(i), size: h, weight: m ? "f" : hot.has(i) ? "b" : "r" },
        p = spot(i, j);
      // A number that would sit on the line goes on the other side of its dot.
      s.write(hot.has(i) ? "finding" : "marks", [w], p.x, py + p.dy, p.anchor, { halo: true });
      s.room.hold({ x: Math.min(px, zero ?? px) - rad, y: py - rad, w: Math.abs(px - (zero ?? px)) + 2 * rad, h: 2 * rad }, "mark");
    });
  s.h = Math.max(s.h, F.foot + 4);
  beside(s, g, k >= 0 ? pts[k]! : undefined, { x: F.side ? F.left : 0, y: F.top, w: s.w - (F.side ? F.left : 0), h: F.foot - F.top });
  s.hits = {
    x: pts.map((p) => p[0]),
    y: pts.map((p) => p[1]),
    shade: rows.map((i) => (hot.has(i) ? "strong" : "soft")),
    steps: order(
      pts.map((_, j) => j),
      rows.flatMap((i, j) => (hot.has(i) ? [j] : [])),
      pts.map((p) => p[1]),
      pts.map((p) => p[0]),
    ),
    read: (j) => ({ title: text(rows[j]!), rows: [{ text: g.called(by.levels![by.v![rows[j]!]!]!, by.name) }] }),
  };
}
/** Where a number goes so that a limit line never runs through it: beside its dot, else back along its own stem, else over the dot on its own side of the line. */
function clear(
  s: Scene,
  px: number,
  w: number,
  h: number,
  away: boolean,
  limits: number[],
  inner?: number,
): { x: number; dy: number; anchor: "start" | "end" } {
  const gap = R(s) + 8,
    cut = (l: number) => limits.some((q) => q > l - 3 && q < l + w + 3),
    out = away ? px + gap : px - gap - w;
  if (!cut(out)) return { x: away ? out : px - gap, dy: -h * 0.62, anchor: away ? "start" : "end" };
  const back = away ? px - gap - w : px + gap;
  if (inner !== undefined && !cut(back) && (away ? back > inner + 4 : back + w < inner - 4))
    return { x: away ? px - gap : back, dy: -h * 0.62, anchor: away ? "end" : "start" };
  const near = limits.reduce((a, b) => (Math.abs(b - px) < Math.abs(a - px) ? b : a)),
    l = px <= near ? Math.min(px - w / 2, near - 5 - w) : Math.max(px + w / 2, near + 5 + w) - w,
    off = px <= near && inner !== undefined && l < inner + 4 && inner + 4 + w < near - 4 ? inner + 4 : l;
  return { x: off, dy: -R(s) - 3 - h * 1.02, anchor: "start" };
}
/** An upright line with a break wherever words lie across it. */
function upTo(px: number, from: number, to: number, words: Box[]): string {
  let d = "",
    y = from;
  for (const b of words.filter((q) => px > q.x && px < q.x + q.w).sort((a, q) => a.y - q.y)) {
    if (b.y > y + (y === from ? 20 : 0)) d += `M${r1(px)} ${r1(y)}V${r1(b.y)}`;
    y = Math.max(y, b.y + b.h);
  }
  return y < to ? `${d}M${r1(px)} ${r1(y)}V${r1(to)}` : d;
}
/** The note, near its row where there is clear space and otherwise under the graph. */
function beside(s: Scene, g: Graph, to: Pt | undefined, box: Box) {
  const n = g.note();
  if (!n || !s.words) return;
  const max = Math.min(230, s.w * 0.44),
    lines = n.big && !n.text ? [] : s.noteLines({ ...n }, max);
  if (!lines.length) return;
  if (
    to &&
    !s.phone &&
    s.callout("finding", [lines, s.noteLines(n, max * 1.4)], { x: to[0], y: to[1], r: R(s) + 3 }, box, { near: 12, far: 230, pad: 8, prefer: [0.8, 0.5] })
  )
    return;
  const all = [n.big, n.text, n.chance]
    .filter(Boolean)
    .join(n.big && !n.chance ? " " : ". ")
    .replace(/\.\. /g, ". ");
  const under = wrap(all, s.w, s.tag, "b", s.m).map((text) => ({ text, weight: "b" as const }));
  s.write("finding", under, 0, s.h + 10);
  s.h += 12 + under.length * s.tag * 1.24;
}

function pair(s: Scene, g: Graph) {
  const r = g.r,
    [an, bn] = r.y as [string, string],
    A = g.val(an),
    B = g.val(bn),
    by = g.col(r.by)!,
    f = g.fact(r.mark),
    rows: number[] = [];
  for (let i = 0; i < g.n; i++) if (A[i] !== null && B[i] !== null) rows.push(i);
  rows.sort((a, b) => Math.abs(B[b]! - A[b]!) * Math.sign(B[b]! - A[b]!) - Math.abs(B[a]! - A[a]!) * Math.sign(B[a]! - A[a]!));
  const down = mean(rows.map((i) => B[i]! - A[i]!)) < 0;
  if (down) rows.reverse();
  // The change may be held as either column less the other: "old minus new" is the same row as "new minus old".
  const gapOf = (way: 1 | -1) => B.map((b, i) => (b === null || A[i] === null ? null : way * (b - A[i]!)));
  const top1 = topRow(g, f, f && f.cols[0] === an ? A : f && f.cols[0] === bn ? B : topRow(g, f, gapOf(1)) >= 0 ? gapOf(1) : gapOf(-1)),
    picked = f && ["count", "share"].includes(f.kind) ? g.picked() : null,
    line = (r.guide?.kind === "level" ? (r.guide.name ?? g.value(r.guide.at)?.text) : "") ?? "";
  const one = f && (f.kind === "mean" || (ends(f) && g.fact(f.parts![0])?.kind === "mean")) ? -1 : top1 < 0 ? -2 : top1;
  // Six rows or more would print a unit in letters a dozen times over, and a long one such as MWh runs into the names on a phone: it is said once, with the two names.
  const u = g.col(an)!.unit ?? "",
    once = ((rows.length > 5 && /^[a-z]{2,}$/i.test(u)) || /^[a-z]{3,}$/i.test(u)) && u === g.col(bn)!.unit,
    signed = (g: Graph, y: string, v: number) => {
      const c = g.col(y)!;
      return unit(number(v, c.dp ?? 0), once ? undefined : c.unit);
    };
  const back = (i: number) => (i < 0 ? false : picked ? !picked[i] : false),
    big = BIG(s),
    ta = (i: number): string => (i < 0 ? as(avg![0]!) : signed(g, an, A[i]!)),
    tb = (i: number): string => (i < 0 ? as(avg![1]!) : signed(g, bn, B[i]!)),
    rad = R(s) * 0.94;
  // The average, where it is the result, has a row of its own under the rest.
  const isMean = f?.kind === "mean" || (ends(f) && g.fact(f!.parts![0])?.kind === "mean"),
    ma = r.facts.find((q) => q.kind === "mean" && q.cols[0] === an && !q.where),
    mb = r.facts.find((q) => q.kind === "mean" && q.cols[0] === bn && !q.where),
    avg = isMean && ma && mb ? [ma, mb] : null,
    AVG = -1;
  if (avg) rows.push(AVG);
  const av = (i: number) => (i < 0 ? avg![0]!.value : A[i]!),
    bv = (i: number) => (i < 0 ? avg![1]!.value : B[i]!),
    as = (q: Fact) => {
      const c = g.col(an)!.unit;
      return c && !q.text.includes(c) ? unit(q.text, c) : q.text;
    };
  const [wa, wb] = tidy(short(g.name(an)), short(g.name(bn))) as [string, string],
    all = [...rows.flatMap((i) => [av(i), bv(i)]), ...g.lines()];
  // A large number on the top row may have to stand over its dot, where the line has its name.
  const lift = big * 0.75,
    head = !s.words ? 0 : s.tag * 1.24 + 10 + (line ? s.tag * 1.24 + 6 : 0) + (line && rows[0] === one ? lift : 0),
    wide = (t: string, h: number, w: "r" | "f") => s.m(t, h, w) + rad + 9;
  const called = (i: number) => (i < 0 ? "Average" : g.called(by.levels![by.v![i]!]!, by.name));
  // "From 8.1 to 3.3": two readings of one column, each printed large where it stands.
  const cells = new Set(
    ends(f) && f!.parts!.every((p) => g.fact(p)?.kind === "value")
      ? f!.parts!.flatMap((p) => {
          const q = g.fact(p)!;
          return (rowsOf(g, q)[0] ?? []).slice(0, 1).map((i) => `${i}|${q.cols[0]}`);
        })
      : [],
  );
  const F = rowsFrame(
      s,
      g,
      rows,
      all,
      s.words
        ? rows.flatMap((i) => {
            const right = bv(i) >= av(i);
            return [
              { v: av(i), w: cells.has(`${i}|${an}`) ? wide(ta(i), big, "f") : wide(ta(i), s.tag, "r"), left: right },
              { v: bv(i), w: i === one || cells.has(`${i}|${bn}`) ? wide(tb(i), big, "f") : wide(tb(i), s.tag, "r"), left: !right },
            ];
          })
        : [],
      0.3,
      (y) => y + head,
    ),
    { x, at } = F;
  if (F.lo <= 0) s.line("ground", upTo(x(0), F.top, F.foot, F.over), "gx-axis");
  s.line("ground", at.map((y) => `M${r1(F.left)} ${r1(y)}H${r1(F.right)}`).join(""), "gx-grid");
  for (const v of g.lines()) s.line("guides", upTo(x(v), F.top - 4 - (line && s.words && rows[0] === one ? lift : 0), F.foot, F.over), "gx-guide");
  if (line && s.words && g.lines().length) {
    const px = x(g.lines().at(-1)!),
      lw = s.m(line, s.tag, "r");
    s.write("guides", [{ text: line }], Math.max(lw / 2, Math.min(s.w - lw / 2, px)), F.top - 6 - s.tag * 1.24 - (rows[0] === one ? lift : 0), "middle");
  }
  const P = rows.map((i, k) => ({ i, a: [x(av(i)), at[k]!] as Pt, b: [x(bv(i)), at[k]!] as Pt }));
  const bar = (q: typeof P) => q.map((p) => `M${r1(p.a[0])} ${r1(p.a[1])}H${r1(p.b[0])}`).join("");
  s.line("marks", bar(P.filter((p) => !back(p.i) && p.i !== one)), "gx-run gx-s-soft");
  s.line("marks", bar(P.filter((p) => back(p.i))), "gx-run gx-s-quiet");
  s.line("finding", bar(P.filter((p) => p.i === one)), "gx-run gx-s-strong gx-span");
  s.marks(
    "marks",
    "soft",
    P.filter((p) => !back(p.i)).map((p) => p.a),
    rad,
  );
  s.marks(
    "marks",
    "soft",
    P.filter((p) => back(p.i)).map((p) => p.a),
    rad,
  );
  s.marks(
    "groups",
    "strong",
    P.filter((p) => back(p.i)).map((p) => p.b),
    rad,
    { halo: true },
  ); // Each end keeps its shade, or nobody can tell which way it went.

  s.marks(
    "groups",
    "strong",
    P.filter((p) => !back(p.i)).map((p) => p.b),
    rad * 1.06,
    { halo: true },
  );
  if (s.words) {
    const ups = [...g.lines(), ...(F.lo < 0 ? [0] : [])].map(x);
    // What each shade is, said once over the rows.
    let lx = 0;
    const ly = s.head + 2 + s.tag * 0.6;
    (
      [
        ["soft", wa],
        ["strong", wb],
      ] as const
    ).forEach(([shade, t]) => {
      s.marks("groups", shade, [[lx + rad, ly]], rad);
      const b = s.write("groups", [{ text: t, weight: "b" }], lx + 2 * rad + 7, ly - s.tag * 0.62);
      lx = b.x + b.w + 20;
    });
    if (once) {
      const t = s.m(`Both in ${u}`, s.tag, "r") + lx <= s.w ? `Both in ${u}` : u;
      s.write("groups", [{ text: t, tone: "muted" }], lx, ly - s.tag * 0.62);
    }
    P.forEach((p) => {
      const right = p.b[0] >= p.a[0],
        hot = p.i === one,
        ink = (strong: boolean, col: string) =>
          cells.has(`${p.i}|${col}`)
            ? { size: big, weight: "f" as const }
            : strong && hot
              ? { size: big, weight: "f" as const }
              : { size: s.tag, weight: "r" as const },
        limits = ups,
        put = (at2: Pt, t: string, away: boolean, strong: boolean) => {
          const k = ink(strong, strong ? bn : an),
            q = clear(s, at2[0], s.m(t, k.size, k.weight), k.size, away, limits);
          if (q.dy < -k.size && lifted) q.dy = R(s) + 3;
          else if (q.dy < -k.size) lifted = true;
          return s.write(
            strong && hot ? "finding" : "marks",
            [{ text: t, ...k, ...(back(p.i) ? { tone: "muted" as const } : {}) }],
            q.x,
            at2[1] + q.dy,
            q.anchor,
            { halo: true },
          );
        };
      let lifted = false;
      put(p.a, ta(p.i), !right, false);
      put(p.b, tb(p.i), right, true);
      s.room.hold({ x: Math.min(p.a[0], p.b[0]) - rad, y: p.a[1] - rad, w: Math.abs(p.a[0] - p.b[0]) + 2 * rad, h: 2 * rad }, "mark");
    });
  }
  s.h = Math.max(s.h, F.foot + 4);
  const k = P.findIndex((p) => p.i === one);
  beside(s, g, k >= 0 ? P[k]!.b : undefined, { x: F.side ? F.left : 0, y: F.top, w: s.w - (F.side ? F.left : 0), h: F.foot - F.top });
  const H = P.flatMap((p) => [
    { i: p.i, p: p.a, n: an, t: ta(p.i), w: wa, sh: "soft" as Shade },
    { i: p.i, p: p.b, n: bn, t: tb(p.i), w: wb, sh: "strong" as Shade },
  ]);
  s.hits = {
    x: H.map((h) => h.p[0]),
    y: H.map((h) => h.p[1]),
    shade: H.map((h) => h.sh),
    steps: H.map((_, j) => j),
    read: (j) => ({ title: H[j]!.t, rows: [{ shade: H[j]!.sh, text: `${called(H[j]!.i)}, ${H[j]!.w.charAt(0).toLowerCase()}${H[j]!.w.slice(1)}` }] }),
  };
}
/** "Wait before" and "Wait after" become "Before" and "After" beside their dots: the shared words are in the title or the scale. */
function tidy(a: string, b: string): [string, string] {
  const p = a.split(" "),
    q = b.split(" ");
  let i = 0,
    j = 0;
  while (i < p.length - 1 && i < q.length - 1 && p[i]!.toLowerCase() === q[i]!.toLowerCase()) i++;
  while (j < p.length - i - 1 && j < q.length - i - 1 && p[p.length - 1 - j]!.toLowerCase() === q[q.length - 1 - j]!.toLowerCase()) j++;
  const cut = (v: string[]) => cap(v.slice(i, v.length - j).join(" ")),
    A = cut(p),
    B = cut(q);
  return i && /^(before|after|first|last|start|end|now|then|\d)/i.test(A) && !(/^\d{1,2}$/.test(B) && /^\d{1,2}$/.test(A))
    ? [`${p.slice(0, i).join(" ")} ${A.toLowerCase()}`, B]
    : [a, b];
}

/* ---------------- an ordered column ---------------- */

function run(s: Scene, g: Graph) {
  const r = g.r,
    xc = g.col(r.x)!,
    X = g.val(r.x!).map((v) => (v === null || !xc.at ? v : (xc.at[v] ?? v))),
    by = g.col(r.by),
    f = g.fact(r.mark),
    lines: { name: string; at: { i: number; x: number; v: number }[]; k: number }[] = [];
  const y0 = g.col(r.y[0])!;
  if (by?.levels)
    by.levels.forEach((l, k) => {
      const V = g.val(r.y[0]!),
        at = Array.from({ length: g.n }, (_, i) => i)
          .filter((i) => by.v![i] === k && X[i] !== null && V[i] !== null)
          .map((i) => ({ i, x: X[i]!, v: V[i]! }))
          .sort((a, b) => a.x - b.x);
      if (at.length) lines.push({ name: by.levels!.length === 1 ? "" : g.called(l, by.name), at, k });
    });
  else
    r.y.slice(0, 2).forEach((n, k) => {
      const V = g.val(n),
        at = Array.from({ length: g.n }, (_, i) => i)
          .filter((i) => X[i] !== null && V[i] !== null)
          .map((i) => ({ i, x: X[i]!, v: V[i]! }))
          .sort((a, b) => a.x - b.x);
      lines.push({ name: r.y.length > 1 ? short(g.name(n)) : "", at, k });
    });
  // Another cell the title names is compared with the marked one, so it is marked and printed too.
  const told =
    f?.kind === "value"
      ? r.facts
          .filter((q) => q.kind === "value" && q.id !== f.id && r.title.includes(`{${q.id}}`))
          .flatMap((q) => rowsOf(g, q))
          .slice(0, 1)
      : [];
  const many = lines.length > 1,
    sets = [...told, ...rowsOf(g, f)],
    rowsHot = new Set(sets.flat());
  const overall =
      many &&
      by &&
      r.facts.filter((q) => q.kind === "mean" && q.where).length > 0 &&
      (f?.kind === "mean" || (ends(f) && g.fact(f!.parts![0])?.kind === "mean")),
    lvl = (i: number) => by?.v?.[i] ?? -1;
  // The line a number belongs to is strong. Where two are compared the second is drawn in the ink, and the rest are quiet.
  const named = f?.cols.includes(r.by ?? "") || by ? [...new Set(sets.map((q) => (q.length ? lvl(q[0]!) : -1)))].filter((k) => k >= 0) : [],
    lead = overall ? -1 : many ? (by ? (named.at(-1) ?? -1) : r.strong === "" ? -1 : f && r.y.includes(f.cols[0]!) ? r.y.indexOf(f.cols[0]!) : 1) : 0,
    second = named.length === 2 ? named[0]! : !by && many && lead >= 0 ? 1 - lead : -1;
  const spot = new Set<number>(
      overall
        ? []
        : one(
            lines.flatMap((l) => l.at),
            rowsHot,
            f,
            g,
          ),
    ),
    xs = [...new Set(lines.flatMap((l) => l.at.map((q) => q.x)))].sort((a, b) => a - b),
    all = lines.flatMap((l) => l.at.map((q) => q.v)),
    z = tickSize(s),
    big = BIG(s);
  const printed = s.words && !many && lines[0]!.at.length <= (s.phone ? 8 : 11),
    levels = g.lines(),
    show = xc.type === "date" ? dateShow(xc.v!) : null;
  let lo = Math.min(...all, ...levels),
    hi = Math.max(...all, ...levels);
  const cut = lo > 0 && lo > hi * 0.42;
  [lo, hi] = nice(lo > 0 && !cut ? 0 : lo - (cut ? (hi - lo) * 0.08 : 0), hi, s.phone ? 4 : 5);
  // Names that won't fit beside the graph give their codes, "R7" for "R7 Mill Lane", where each has one. The lines picked out keep their names whole.
  const yt = ticks(lo, hi, s.phone ? 4 : 5),
    left = printed ? 8 : leftRoom(s, yt),
    endName = many && s.words,
    limit = s.phone ? 92 : 170,
    short2 = fitNames(
      lines.map((l) => l.name),
      limit,
      s,
    ),
    codes =
      lines.reduce((n, l) => n + (short2.get(l.name)?.length ?? 1), overall ? 1 : 0) * s.tag * 1.24 > (s.tall ? s.tall - 120 : s.phone ? 260 : 320)
        ? codesOf(lines.map((l) => l.name))
        : null,
    cutName = (t: string, k: number) => (k !== lead && k !== second && codes ? [codes.get(t)!] : (short2.get(t) ?? [t])),
    nameW = endName
      ? Math.max(
          ...lines.map((l) => Math.max(...cutName(l.name, l.k).map((t) => s.m(t, s.tag, "b")))),
          overall ? s.m("Average", s.tag, "b") : 0,
          ...lines.flatMap((l) => l.at.filter((q) => spot.has(q.i) && q.x === xs.at(-1)).map((q) => s.m(signed(g, r.y[0]!, q.v), big, "f"))),
          ...(overall && f
            ? r.facts
                .filter((q) => q.kind === "mean")
                .map((q) => s.m(q.text.includes(y0.unit ?? "\u0000") || !y0.unit ? q.text : unit(q.text, y0.unit), big, "f"))
            : []),
        ) + 14
      : 0;
  const both = r.y.length > 1 && !by,
    title = both ? (r.names.scale ?? (g.col(r.y[1]!)?.unit === y0.unit ? y0.unit : undefined) ?? "") : g.title(r.y[0]!),
    measure = /^value$/i.test(title.replace(/,(?!\d).*$/, "")) ? (y0.unit ?? "") : title,
    right = s.w - Math.max(nameW, printed ? 14 : 8),
    titled = s.words && measure ? wrap(measure, s.w - 4, z, "r", s.m) : [],
    top = titled.length * z * 1.24 + (titled.length ? 12 : 4 + z * 0.7) + s.head + (printed ? big * 0.9 : 0);
  const high = s.tall ? s.tall - top - (s.words ? 52 : 6) : many ? (s.phone ? 260 : 320) : s.phone ? 210 : 250,
    foot = top + high,
    x = scale(xs[0]!, xs.at(-1)!, left + (s.phone ? 12 : 22), right - (s.phone ? 12 : 22)),
    y = scale(lo, hi, foot, top);
  if (printed) {
    s.line("ground", `M${r1(left)} ${r1(foot)}H${r1(right)}`, "gx-axis");
    if (s.words && titled.length)
      s.write(
        "ground",
        titled.map((text) => ({ text, size: z, tone: "muted" as const })),
        0,
        0,
      );
  } else {
    leftAxis(s, y, yt, left, right, measure, 0, { grid: true });
    frame(s, left, top, right, foot);
  }
  // Where a value is below nothing, nothing itself is the line to read from.
  if (lo < 0 && hi > 0) s.line("ground", `M${r1(left)} ${r1(y(0))}H${r1(right)}`, "gx-axis");
  if (cut)
    s.said.push(
      startsAt(`${measure && !both && !/^value$/i.test(short(g.name(r.y[0]!))) ? cap(short(g.name(r.y[0]!))) : "The scale"}`, lo, yt, (t) => unit(t, y0.unit)),
    );
  // Each point's own place is ticked while there is room for all of them.
  const said = xs.map((v) => ({
      v,
      text: show ? date(v, show) : xc.levels ? xc.levels[xc.at ? xc.at.indexOf(v) : v]! : asYears(xc, xs) ? String(v) : number(v, xc.dp ?? 0),
    })),
    plainEnd = said.every((t) => /^\S+ \d+$/.test(t.text) && t.text.split(" ")[0] === said[0]!.text.split(" ")[0]),
    tag = plainEnd ? said.map((t) => ({ ...t, text: t.text.split(" ")[1]! })) : said;
  const fits = (t: { v: number; text: string }[]) =>
      t.every((q, i) => !i || x(q.v) - x(t[i - 1]!.v) > (s.m(q.text, z, "r") + s.m(t[i - 1]!.text, z, "r")) / 2 + 8),
    every = [1, 2, 3, 4, 6].map((n) => tag.filter((_, i) => (tag.length - 1 - i) % n === 0)).find(fits),
    xt =
      every && xs.length <= 13
        ? every
        : show
          ? dateTicks(xs[0]!, xs.at(-1)!, s.phone ? 4 : 8, show)
          : ticks(xs[0]!, xs.at(-1)!, s.phone ? 4 : 8, xc.type === "order").map((t) => (asYears(xc, xs) ? { ...t, text: String(t.v) } : t));
  const end = footAxis(
    s,
    x,
    xt,
    foot,
    left,
    right,
    plainEnd
      ? said[0]!.text.split(" ")[0]!
      : show || (xs.every((v) => v > 1400 && v < 2100) && /^year$/i.test(short(g.name(r.x!)))) || (xc.levels && !/^[\d.]+$/.test(said[0]!.text))
        ? ""
        : g.title(r.x!),
    { gap: 4 },
  );
  const box = { x: left + 2, y: titled.length * z * 1.24 + 4, w: right - left - 2, h: foot - titled.length * z * 1.24 - 8 },
    rad = R(s) * (many ? (lines.length > 4 ? 0.62 : 0.74) : 0.96),
    pts = lines.flatMap((l) => l.at.map((q) => ({ ...q, k: l.k, p: [x(q.x), y(q.v)] as Pt }))),
    of = (k: number) => pts.filter((q) => q.k === k);
  const shade = (k: number): "strong" | "soft" | "quiet" =>
    !many ? "soft" : k === lead ? "strong" : k === second ? "soft" : overall || lead >= 0 ? "quiet" : "soft";
  for (const v of levels.filter((q) => q >= lo && q <= hi)) {
    const d = seg([left, y(v)], [right, y(v)]);
    s.line("guides", path(d as Pt[]), "gx-guide");
  }
  for (const l of [...lines].sort((a, b) => Number(a.k === second) + 2 * Number(a.k === lead) - Number(b.k === second) - 2 * Number(b.k === lead))) {
    const p = of(l.k).map((q) => q.p),
      sh = shade(l.k),
      layer = many && sh === "strong" ? "groups" : "marks";
    s.line(layer, path(p), `gx-run gx-s-${sh}`);
    p.forEach((b, j) => {
      if (j) held(s, p[j - 1]!, b);
    });
    s.marks(
      layer,
      sh,
      of(l.k)
        .filter((q) => !spot.has(q.i) || (many && by === undefined && l.k !== lead))
        .map((q) => q.p),
      sh === "quiet" ? rad * 0.8 : rad,
      { halo: sh === "strong" },
    );
  }
  const mids = overall ? xs.map((v): Pt => [x(v), y(mean(lines.flatMap((l) => l.at.filter((q) => q.x === v).map((q) => q.v))))]) : [];
  if (overall) {
    s.line("groups", path(mids), "gx-run gx-s-strong gx-span");
    s.marks("groups", "strong", mids, rad * 1.1, { halo: true });
    mids.forEach((b, j) => {
      if (j) held(s, mids[j - 1]!, b);
    });
  }
  const H = pts.filter((q) => spot.has(q.i) && (by || !many || q.k === lead));
  for (const q of pts) s.room.hold({ x: q.p[0] - rad, y: q.p[1] - rad, w: 2 * rad, h: 2 * rad }, "mark");
  if (f?.kind === "past" && H[0]) {
    const v = g.value(f.against)?.value;
    if (v !== undefined) s.line("finding", `M${r1(H[0].p[0])} ${r1(y(v))}V${r1(H[0].p[1])}`, "gx-run gx-s-strong gx-span");
  }
  s.marks(
    "finding",
    "strong",
    H.map((q) => q.p),
    rad * 1.3,
    { halo: true },
  );
  if (!s.words) {
    s.h = Math.max(s.h, end + 2);
    hits();
    return;
  }
  if (r.guide?.kind === "level" && levels.length) {
    const v = levels.at(-1)!,
      d = seg([left, y(v)], [right, y(v)]);
    s.lineName(r.guide.name ?? g.value(r.guide.at)!.text, d as Pt[], box);
  }
  // The two ends of a rise are what a reader looks for, so they are written large.
  const text = (q: { v: number }, k = 0) => signed(g, by || r.y.length < 2 ? r.y[0]! : r.y[k]!, q.v),
    write = (q: (typeof pts)[number], h: number, w: Line["weight"], layer: "marks" | "finding") => {
      const t = text(q, q.k),
        wd = s.m(t, h, w ?? "r"),
        tall = h * 1.24,
        over = q.p[1] - rad * 1.3 - 4 - tall,
        below = q.p[1] + rad * 1.3 + 3;
      // Over or under its point, moved to whichever side leaves the line clear.
      let best = { c: Infinity, x: q.p[0] - wd / 2, y: over };
      for (const [y1, side] of [
        [over, 0],
        [below, 2.5],
      ] as const)
        for (const [dx, off] of [
          [-wd / 2, 0],
          [-wd * 0.25, 1.2],
          [-wd * 0.75, 1.2],
          [rad, 3],
          [-wd - rad, 3],
        ] as const) {
          const b = { x: Math.max(0, Math.min(s.w - wd, q.p[0] + dx)), y: y1, w: wd, h: tall };
          if (b.y + b.h > foot - 1 || b.y < Math.min(top - big * 1.5, Math.max(0, top - big * 1.5 - 12))) continue;
          let c = side + off + (levels.some((v) => y(v) > b.y - 2 && y(v) < b.y + b.h + 1) ? 6 : 0);
          const l = of(q.k);
          for (let j = 1; j < l.length; j++)
            for (const [sx, sy] of seg(l[j - 1]!.p, l[j]!.p, 24)) if (sx > b.x - 3 && sx < b.x + b.w + 3 && sy > b.y && sy < b.y + b.h) c += 1.5;
          if (s.room.held.some((o) => o.kind !== "line" && o.x < b.x + b.w + 3 && b.x < o.x + o.w + 3 && o.y < b.y + b.h && b.y < o.y + o.h)) c += 40;
          if (c < best.c) best = { c, x: b.x, y: b.y };
        }
      if (best.c >= 40 && layer === "marks") return;
      s.write(layer, [{ text: t, size: h, weight: w }], best.x, best.y, "start", { halo: true });
    };
  // On a line that ends at its marked point, the number stands with the line's name.
  const last = xs.at(-1)!,
    ended = (k: number) => endName && H.some((q) => q.k === k && q.x === last),
    meanAt =
      overall && f
        ? (ends(f) ? f.parts!.map((id) => g.fact(id)!) : [f])
            .map((q) => ({
              q,
              j: xs.findIndex((v) => match(g.data, q.where)?.some((m, i) => m && X[i] === v)),
              t: q.text.includes(y0.unit ?? "\u0000") || !y0.unit ? q.text : unit(q.text, y0.unit),
            }))
            .filter((q) => q.j >= 0)
        : [];
  // Marked first, so the rest give way to them. A number that still sits on another is left to the picture and the hidden table.
  if (printed)
    for (const q of [...pts].sort((a, b) => Number(spot.has(b.i)) - Number(spot.has(a.i))))
      write(q, spot.has(q.i) ? big : s.tag, spot.has(q.i) ? "f" : "r", spot.has(q.i) ? "finding" : "marks");
  else
    for (const q of H.filter((h) => !ended(h.k) || h.x !== last).slice(0, 3))
      void (
        s.callout("finding", [[{ text: text(q, q.k), size: big, weight: "f" }]], { x: q.p[0], y: q.p[1], r: rad * 1.3 }, box, {
          near: 5,
          far: 70,
          must: true,
          prefer: [0, q.v < 0 || q.k === second ? 1 : -1],
        }) ??
        s.callout("finding", [[{ text: text(q, q.k), size: big, weight: "f" }]], { x: q.p[0], y: q.p[1], r: rad * 1.3 }, box, {
          near: 5,
          far: 170,
          must: true,
          loose: true,
        })
      );
  for (const q of meanAt)
    if (!(endName && xs[q.j] === last))
      s.callout("finding", [[{ text: q.t, size: big, weight: "f" }]], { x: mids[q.j]![0], y: mids[q.j]![1], r: rad * 1.3 }, box, {
        near: 5,
        far: 120,
        must: true,
        prefer: [0, -1],
      });
  if (endName) {
    // Each line is named where it ends. Names too close together are spread, in the order of their lines.
    const num = (k: number) => {
      const q = H.find((h) => h.k === k && h.x === last),
        m = k < 0 ? meanAt.find((v) => xs[v.j] === last) : undefined;
      return q ? text(q, q.k) : m?.t;
    };
    const tags = [
      ...lines.map((l) => ({ n: num(l.k), t: cutName(l.name, l.k), y: of(l.k).at(-1)!.p[1], from: of(l.k).at(-1)!.p, sh: shade(l.k) })),
      ...(overall ? [{ n: num(-1), t: ["Average"], y: mids.at(-1)![1], from: mids.at(-1)!, sh: "strong" as const }] : []),
    ]
      .sort((a, b) => a.y - b.y)
      .map((q) => ({ ...q, h: q.t.length * s.tag * 1.24 + (q.n ? big * 1.1 : 0) }));
    // Where they still don't fit, the quiet line whose name stands closest to another's is left for the table and the press.
    for (;;) {
      const quiet = tags
        .map((q, j) => ({ j, near: Math.min(j ? q.y - tags[j - 1]!.y : 1e9, j < tags.length - 1 ? tags[j + 1]!.y - q.y : 1e9), sh: q.sh }))
        .filter((q) => q.sh === "quiet");
      if (!quiet.length || tags.reduce((a, q) => a + q.h, 0) <= foot - top + 22) break;
      tags.splice(quiet.sort((a, b) => a.near - b.near)[0]!.j, 1);
    }
    for (let go = 0; go < 60; go++) {
      let moved = false;
      for (let j = 1; j < tags.length; j++) {
        const a = tags[j - 1]!,
          b = tags[j]!,
          gap = a.y + a.h / 2 + 1 - (b.y - b.h / 2);
        if (gap > 0.2) {
          a.y -= gap / 2;
          b.y += gap / 2;
          moved = true;
        }
      }
      if (!moved) break;
    }
    const over = Math.min(0, tags[0]!.y - tags[0]!.h / 2 - (top - 14));
    if (over < 0) {
      let from = top - 14;
      for (const q of tags) {
        q.y = Math.max(q.y, from + q.h / 2);
        from = q.y + q.h / 2;
      }
    }
    {
      const low = tags.at(-1)!,
        past = low.y + low.h / 2 - (foot + 8);
      if (past > 0) {
        let to = foot + 8;
        for (const q of [...tags].reverse()) {
          q.y = Math.min(q.y, to - q.h / 2);
          to = q.y - q.h / 2;
        }
      }
    }
    for (const q of tags) {
      if (Math.abs(q.y - q.from[1]) > 7) s.line("groups", `M${r1(q.from[0] + rad + 3)} ${r1(q.from[1])}L${r1(right + 5)} ${r1(q.y)}`, "gx-lead gx-faded");
      const ty = q.y - q.h / 2 + (q.n ? big * 1.1 : 0);
      if (q.n) s.write("finding", [{ text: q.n, size: big, weight: "f" }], right + 9, q.y - q.h / 2 - 2, "start", { halo: true });
      s.write(
        "groups",
        q.t.map((text) => ({ text, weight: q.sh === "quiet" ? ("r" as const) : ("b" as const), ...(q.sh === "quiet" ? { tone: "muted" as const } : {}) })),
        right + 9,
        ty,
        "start",
        { halo: true },
      );
    }
  }
  s.h = Math.max(s.h, end + 2);
  const n = g.note();
  if (n && (n.text || n.chance)) {
    const to = H.at(-1)?.p ?? (overall ? mids.at(-1) : undefined) ?? pts.at(-1)!.p,
      max = s.phone ? 150 : 220;
    s.callout(
      "finding",
      [s.noteLines(n, max), s.noteLines(n, max * 1.5), s.noteLines(n, max * 0.7)],
      { x: to[0], y: to[1], r: rad * 1.3 + 2 },
      { ...box, y: top - s.head + 2, h: foot - top + s.head - 6 },
      { must: true, far: 330, near: 8, pad: 8 },
    );
  }
  hits();
  function hits() {
    s.hits = {
      x: pts.map((q) => q.p[0]),
      y: pts.map((q) => q.p[1]),
      shade: pts.map((q) => (spot.has(q.i) ? "strong" : shade(q.k))),
      steps: order(
        pts.map((_, j) => j),
        H.map((q) => pts.indexOf(q)),
        pts.map((q) => q.p[0]),
        pts.map((q) => -q.p[1]),
      ),
      read: (j) => {
        const q = pts[j]!,
          l = lines.find((v) => v.k === q.k)!,
          when = said.find((t) => t.v === q.x)!.text;
        return {
          title: text(q, q.k),
          rows: [
            {
              ...(many ? { shade: shade(q.k) as Shade } : {}),
              text: [l.name, xc.type === "date" || (xc.levels && !/^[\d.]+$/.test(when)) ? when : `${short(g.name(r.x!))} ${cell(xc, q.i)}`]
                .filter(Boolean)
                .join(", "),
            },
          ],
        };
      },
    };
  }
}
/** Every name's own code, "R1" of "R1 Spring head", when each has one and no two are the same. */
const codesOf = (names: string[]): Map<string, string> | null => {
  const got = names.map((n) => /^(?:[A-Za-z]{1,3}[ -]?\d{1,3}[a-z]?|\d{1,3}[a-z]?)(?=[ ,:(-])/.exec(n)?.[0]);
  return got.every(Boolean) && new Set(got).size === got.length ? new Map(names.map((n, i) => [n, got[i]!])) : null;
};
/**
 * The names of the lines, each in as few rows of words as it takes. Names that share a part drop it when the
 * whole is too long, as long as they still differ, and what is left is never cut without a mark to say so.
 */
export function fitNames(names: string[], limit: number, s: { tag: number; m: Scene["m"] }): Map<string, string[]> {
  const lay = (t: string, k = limit) => wrap(t, k, s.tag, "b", s.m),
    out = new Map<string, string[]>(),
    all = [...new Set(names)],
    whole = all.map((n) => lay(n));
  if (whole.every((l) => l.length <= 2)) {
    all.forEach((n, i) => out.set(n, whole[i]!));
    return out;
  }
  // "Evening visitors, North Hall" and "Morning visitors, North Hall": a word every name has tells nobody anything.
  const parts = all.map((n) => n.split(/\s+/)),
    low = (w: string) => w.toLowerCase().replace(/[,;:]$/, ""),
    shared = (w: string) => all.length > 1 && parts.every((p) => p.some((q) => low(q) === low(w))) && !/^\d/.test(w);
  const cut = parts.map((p) => {
    const kept: string[] = [];
    p.forEach((w) => {
      if (!shared(w)) {
        kept.push(w);
        return;
      }
      if (/[,;:]$/.test(w) && kept.length)
        kept[kept.length - 1] = `${low(kept.at(-1)!) === kept.at(-1)!.toLowerCase() ? kept.at(-1)! : kept.at(-1)!.slice(0, -1)},`;
    });
    const t = kept.join(" ").replace(/^[,;:\s]+|[,;:\s]+$/g, "");
    return t && t.charAt(0).toUpperCase() + t.slice(1);
  });
  const good =
      cut.every((t) => t.length > 1) &&
      new Set(cut.map((t) => t.toLowerCase())).size === all.length &&
      !cut.some((t) => /^(?:of|in|on|at|the|a|an|and|for|with|to|by|from)$|\b(?:of|in|on|at|the|a|an|and|for|with|to|by|from)$/i.test(t)),
    use = good ? cut : all;
  const fit = use.map((t) => {
    const l = lay(t);
    if (l.length <= 3) return l;
    const q = l.slice(0, 3);
    q[2] = `${q[2]!.replace(/[,;:]$/, "")}\u2026`;
    return q;
  });
  // Cut to three rows, two names may still end up the same. Then every row of words is kept.
  const same = new Set(fit.map((l) => l.join(" ").toLowerCase())).size < use.length;
  all.forEach((n, i) => out.set(n, same ? lay(use[i]!) : fit[i]!));
  return out;
}
/** The points a fact is about: the rows it names, or the one that holds its value. */
function one(at: { i: number; v: number }[], hot: Set<number>, f: Fact | undefined, g: Graph): number[] {
  const q = f?.kind === "past" ? g.fact(f.parts?.[0]) : f;
  if (!q) return [];
  if (hot.size && hot.size < at.length) return [...hot];
  if (!["min", "max", "value"].includes(q.kind)) return [];
  const k = at.find((p) => Math.abs(p.v - q.value) < 1e-6 * Math.max(1, Math.abs(p.v)));
  return k ? [k.i] : [];
}

/* ---------------- two number columns ---------------- */

function points(s: Scene, g: Graph) {
  const r = g.r,
    xn = r.x!,
    yn = r.y[0]!,
    X = g.val(xn),
    Y = g.val(yn),
    xc = g.col(xn)!,
    yc = g.col(yn)!,
    by = g.col(r.by),
    f = g.fact(r.mark),
    z = tickSize(s),
    rad = R(s),
    rows: number[] = [];
  for (let i = 0; i < g.n; i++) if (X[i] !== null && Y[i] !== null) rows.push(i);
  const hot = new Set(
      [...rowsOf(g, f).flat(), topRow(g, f, f?.cols[0] === xn ? X : Y)].filter((i) => i >= 0 && f?.kind !== "slope" && f?.kind !== "link" && f?.kind !== "fit"),
    ),
    levels = g.lines(),
    fit = r.guide?.kind === "fit" ? g.fact(r.guide.at) : undefined;
  const span = (v: number[], n: number): [number, number] => {
    const lo = Math.min(...v),
      hi = Math.max(...v),
      cut = lo > 0 && lo > hi * 0.4;
    return nice(cut ? lo - (hi - lo) * 0.08 : Math.min(0, lo), hi, n);
  };
  const [xl, xh] = span(
      rows.map((i) => X[i]!),
      s.phone ? 4 : 7,
    ),
    [yl, yh] = span([...rows.map((i) => Y[i]!), ...levels], 5),
    yt = ticks(yl, yh, 5),
    left = leftRoom(s, yt),
    right = s.w - 10,
    titled = s.words ? wrap(g.title(yn), right, z, "r", s.m) : [],
    top = titled.length * z * 1.24 + 14 + s.head,
    high = s.tall ? s.tall - top - (s.words ? 52 : 6) : s.phone ? 270 : 340,
    foot = top + high;
  const x = scale(xl, xh, left + (xl === 0 ? 0 : 12), right - 8),
    y = scale(yl, yh, foot, top);
  leftAxis(s, y, yt, left, right, g.title(yn), 0, { grid: true });
  frame(s, left, top, right, foot);
  if (yl > 0) s.said.push(startsAt(cap(short(g.name(yn))), yl, yt, (t) => unit(t, yc.unit)));
  const end = footAxis(s, x, ticks(xl, xh, s.phone ? 4 : 7), foot, left, right, g.title(xn)),
    box = { x: left + 3, y: titled.length * z * 1.24 + 4, w: right - left - 3, h: foot - titled.length * z * 1.24 - 8 },
    P = rows.map((i): Pt => [x(X[i]!), y(Y[i]!)]);
  for (const p of P) s.room.hold({ x: p[0] - rad, y: p[1] - rad, w: 2 * rad, h: 2 * rad }, "mark");
  for (const v of levels) {
    const d = seg([left, y(v)], [right, y(v)]) as Pt[];
    s.line("guides", path(d), "gx-guide");
  }
  if (fit) {
    const mx = mean(rows.map((i) => X[i]!)),
      my = mean(rows.map((i) => Y[i]!)),
      sxx = rows.reduce((a, i) => a + (X[i]! - mx) ** 2, 0),
      b = rows.reduce((a, i) => a + (X[i]! - mx) * (Y[i]! - my), 0) / sxx,
      a0 = Math.min(...rows.map((i) => X[i]!)),
      a1 = Math.max(...rows.map((i) => X[i]!)),
      d = seg([x(a0), y(my + b * (a0 - mx))], [x(a1), y(my + b * (a1 - mx))]) as Pt[];
    s.line("guides", path(d), "gx-run gx-s-strong");
    held(s, d[0]!, d.at(-1)!);
    const step = fit.step ?? 1,
      u = yc.unit;
    if (s.words) {
      const t = `${unit(fit.text, u && !fit.text.includes(u) ? u : undefined)} ${forEach(step, xc.unit, true, xc.name)}`;
      s.callout(
        "finding",
        [[{ text: t, weight: "b" }], wrap(t, s.phone ? 110 : 150, s.tag, "b", s.m).map((text) => ({ text, weight: "b" as const }))],
        { x: d[36]![0], y: d[36]![1], r: 3 },
        box,
        { near: 16, far: 200, must: true, prefer: [0.7, 0.7 * Math.sign(b)] },
      );
    }
  }
  s.marks(
    "marks",
    "soft",
    P.filter((_, k) => !hot.has(rows[k]!)),
    rad,
  );
  s.marks(
    "finding",
    "strong",
    P.filter((_, k) => hot.has(rows[k]!)),
    rad * 1.15,
    { halo: true },
  );
  if (s.words) {
    if (r.guide?.kind === "level" && levels.length)
      s.lineName(r.guide.name ?? g.value(r.guide.at)!.text, seg([left, y(levels.at(-1)!)], [right, y(levels.at(-1)!)]) as Pt[], box);
    const named = (i: number) => (by?.levels ? g.called(by.levels[by.v![i]!]!, by.name) : ""),
      both = (i: number) => [signed(g, yn, Y[i]!), named(i)].filter(Boolean);
    const ord = rows.map((i, k) => ({ i, k })).sort((a, b) => Number(hot.has(b.i)) - Number(hot.has(a.i)));
    for (const { i, k } of ord) {
      const h = hot.has(i),
        t = both(i);
      if (!h && !named(i)) continue;
      const v: Line[][] = h
        ? [[{ text: t[0]!, size: BIG(s), weight: "f" }, ...t.slice(1).map((text) => ({ text, weight: "b" as const }))]]
        : [
            [{ text: named(i) }],
            ...(named(i).includes(" ")
              ? [
                  named(i)
                    .split(" ")
                    .reduce<string[]>((a, w, j, q) => {
                      const m = Math.ceil(q.length / 2);
                      if (j < m) a[0] = `${a[0] ?? ""} ${w}`.trim();
                      else a[1] = `${a[1] ?? ""} ${w}`.trim();
                      return a;
                    }, [])
                    .map((text) => ({ text })),
                ]
              : []),
          ];
      s.callout(h ? "finding" : "marks", v, { x: P[k]![0], y: P[k]![1], r: rad }, box, {
        near: 4,
        far: 60,
        must: h,
        pad: 3,
        prefer: [P[k]![0] > (left + right) / 2 ? -0.8 : 0.8, -0.2],
      });
    }
  }
  s.h = Math.max(s.h, end + 2);
  const n = g.note(),
    to = P[rows.findIndex((i) => hot.has(i))] ?? P[P.length >> 1]!;
  if (n && (n.text || n.chance))
    s.callout("finding", [s.noteLines(n, s.phone ? 140 : 210), s.noteLines(n, s.phone ? 200 : 320)], { x: to[0], y: to[1], r: rad + 2 }, box, {
      must: true,
      near: 10,
      far: 300,
      pad: 8,
    });
  s.hits = {
    x: P.map((p) => p[0]),
    y: P.map((p) => p[1]),
    shade: rows.map((i) => (hot.has(i) ? "strong" : "soft")),
    steps: order(
      P.map((_, k) => k),
      rows.flatMap((i, k) => (hot.has(i) ? [k] : [])),
      P.map((p) => p[0]),
      P.map((p) => -p[1]),
    ),
    read: (k) => ({
      title: signed(g, yn, Y[rows[k]!]!),
      rows: [
        {
          text: [by?.levels ? g.called(by.levels[by.v![rows[k]!]!]!, by.name) : "", `${short(g.name(xn))} ${signed(g, xn, X[rows[k]!]!)}`]
            .filter(Boolean)
            .join(", "),
        },
      ],
    }),
  };
}
