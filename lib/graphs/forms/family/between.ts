import { tickSize } from "@/components/graphs/draw/plane";
import { plainName } from "../../num";
import { written } from "../../written";
import { answers, cap, fine, finish, footAxis, groups, leftAxis, low, made, number, plainScale, r1, say, set, titleOf, under } from "../kit";
import { big, count, nounsOf, ran, runsOf, spoken, tight, type Kin, type P } from "./shared";
import { longs, measured, overName, type Long } from "./long";
import type { Graph, Material, Table, Vouched } from "../types";

/**
 * One line measured twice, a river bed or a road before and after: both profiles, and between them a thin stroke wherever one is over the other, dark where it went down
 * and pale where it built up. The largest change stands where it happened. It is drawn only where the write-up's own largest change comes out of the two.
 */

const PLACE = /\b(?:lower down|the lower)\b/gi,
  /** A title about how much went against how much came: the two areas are its numbers, and not the two largest changes. */
  BOTH =
    /\b(?:moved|shifted|balanced?|net|overall|in all|(?:lost|gained|went|dropped|fell) (?:more|less) than|(?:more|less) \w+ (?:lost|gained|than))\b/i,
  DOWN = /\b(?:drop\w*|fell|fall\w*|lost|loss|erod\w*|erosion|lower\w*|cut|scour\w*|sank|thinn\w*|decreas\w*|cool\w*)\b/i,
  UP = /\b(?:ris\w*|rose|gain\w*|built|deposit\w*|accret\w*|higher|rais\w*|grew|thicken\w*|increas\w*|warm\w*)\b/i,
  ALONG = /\b(?:dist\w*|chainage|position|along|from (?:the )?\w+|metres?|offset|width|across|length)\b/i,
  WHERE = /^(?:mm|cm|m|km|ft|miles?|mi)$/i;
/** Whether two names are two times: "16 October" and "20 February", "Before" and "After", "Visit 1" and "Visit 2". Two paths, or two rivers, are two places: neither dropped to the other. */
const TIME =
  /\b(?:before|after|pre|post|start|end|baseline|original|initial|first|second|last|earlier|later|then|now|old|new|spring|summer|autumn|winter|jan\w*|feb\w*|mar(?:ch)?|apr\w*|may|june?|july?|aug\w*|sept?\w*|oct\w*|nov\w*|dec\w*|(?:1[89]|20)\d\d|(?:visit|survey|day|week|month|year|round|wave|time) ?\d+|\d{1,2}[/.-]\d{1,2}(?:[/.-]\d{2,4})?)\b/i;
const areTimes = (n: readonly string[]): boolean => n.every((q) => TIME.test(q.replace(/_/g, " ")));
const APART = /\b(?:apart|gap|between|differ\w*|under|over|above|below|deeper|shallower|taller)\b/i;
type Pair = {
  x: string;
  y: string;
  xs: [number[], number[]];
  ys: [number[], number[]];
  names: [string, string];
  xu?: string;
  yu?: string;
  dx: number;
  dy: number;
  /** Two places read on one line, and not one line read twice. */ apart: boolean;
};
type Diff = { x: number; d: number };
const inter = (X: readonly number[], Y: readonly number[], x: number): number => {
  let k = X.findIndex((v) => v >= x);
  if (k <= 0) k = k < 0 ? X.length - 1 : X[0]! >= x ? 1 : 1;
  const [a, b] = [X[k - 1]!, X[k]!];
  return Y[k - 1]! + ((Y[k]! - Y[k - 1]!) * (x - a)) / (b - a || 1);
};
/** How far the second stands over the first at every place either was read, inside what both cover. */
function diffs(X: readonly [readonly number[], readonly number[]], Y: readonly [readonly number[], readonly number[]]): Diff[] {
  const lo = Math.max(X[0][0]!, X[1][0]!),
    hi = Math.min(X[0].at(-1)!, X[1].at(-1)!);
  return [...new Set([...X[0], ...X[1]])]
    .filter((x) => x >= lo && x <= hi)
    .sort((a, b) => a - b)
    .map((x) => ({ x, d: inter(X[1], Y[1], x) - inter(X[0], Y[0], x) }));
}
/** The area lost and the area gained between the two, straight lines from reading to reading. */
function areas(D: readonly Diff[]): { lost: number; gained: number; turn: number | null } {
  let lost = 0,
    gained = 0,
    best = 0,
    turn: number | null = null;
  const runs: { from: number; area: number }[] = [{ from: D[0]?.x ?? 0, area: 0 }];
  const add = (v: number) => {
    if (v < 0) lost -= v;
    else gained += v;
    runs.at(-1)!.area += v;
  };
  for (let i = 1; i < D.length; i++) {
    const [a, b] = [D[i - 1]!, D[i]!],
      w = b.x - a.x;
    if (a.d * b.d < 0) {
      const at = a.x + (w * a.d) / (a.d - b.d);
      add((a.d * (at - a.x)) / 2);
      runs.push({ from: at, area: 0 });
      add((b.d * (b.x - at)) / 2);
    } else add(((a.d + b.d) * w) / 2);
  }
  // Where the great loss turns into the great gain: the crossing with the most on both of its sides.
  for (let i = 1; i < runs.length; i++) {
    const side = (r: { area: number }[]) => r.reduce((n, q) => n + q.area, 0),
      s = Math.min(Math.abs(side(runs.slice(0, i))), Math.abs(side(runs.slice(i))));
    if (side(runs.slice(0, i)) * side(runs.slice(i)) < 0 && s > best) {
      best = s;
      turn = runs[i]!.from;
    }
  }
  return { lost, gained, turn };
}
/** The words that stand over each of two blocks of columns side by side, on the line over their headings. */
function overBlocks(t: Table, m: Material, a: string, b: string): [string, string] | null {
  const bare = (s: string) => s.replace(/ 2$/, "").trim().toLowerCase();
  for (const g of m.grids ?? []) {
    if (g.from.file !== t.from.file) continue;
    for (let r = 1; r < Math.min(g.cells.length, 30); r++) {
      const at = g.cells[r]!.flatMap((c, i) => (c.trim().toLowerCase() === bare(a) ? [i] : []));
      if (at.length !== 2 || bare(a) !== bare(b)) continue;
      const over = g.cells[r - 1]!,
        from = (lo: number, hi: number) =>
          over
            .slice(lo, hi)
            .find((c) => c.trim())
            ?.trim() ?? "",
        left = from(at[0]!, at[1]!),
        right = from(at[1]!, over.length);
      if (left && right && left !== right && left.length < 40 && right.length < 40) return [left, right];
    }
  }
  return null;
}
function pairOf(t: Table, m: Material): Pair | null {
  if (t.from.kind === "doc-table") return null;
  const nums = t.cols.filter((c) => !c.made && c.num && c.type !== "date"),
    out: Pair[] = [],
    take = (x: Long["x"], y: NonNullable<Long["y"]>, names: [string, string], A: P[], B: P[], ys: Long["cols"] = [y], own = false) => {
      const mx = measured(x, m),
        my = measured(y, m);
      if (!ALONG.test(plainName(x.name)) || !WHERE.test(mx.unit ?? "") || /\bdepth\b/i.test(plainName(y.name)) || A.length < 5 || B.length < 5)
        return;
      const s = (p: P[]) => [...p].sort((q, r) => q[0] - r[0]);
      [A, B] = [s(A), s(B)];
      if ([A, B].some((p) => new Set(p.map((q) => q[0])).size < p.length)) return;
      out.push({
        x: mx.name,
        y: own ? (overName(t)?.name ?? "") : my.name,
        xs: [A.map((p) => p[0]), B.map((p) => p[0])],
        ys: [A.map((p) => p[1]), B.map((p) => p[1])],
        names,
        ...(mx.unit ? { xu: mx.unit } : {}),
        ...(my.unit ? { yu: my.unit } : {}),
        dx: x.dp,
        dy: Math.max(...ys.map((c) => c.dp)),
        apart: !areTimes(names),
      });
    };
  // Two visits side by side, each with its own distances.
  for (const x of nums)
    for (const y of nums) {
      const x2 = nums.find((c) => c.name === `${x.name} 2`),
        y2 = nums.find((c) => c.name === `${y.name} 2`);
      if (x === y || !x2 || !y2 || / 2$/.test(x.name + y.name)) continue;
      const names = overBlocks(t, m, x.name, x2.name),
        pts = (p: typeof x, q: typeof y) =>
          Array.from({ length: t.n }, (_, i): P => [p.num![i]!, q.num![i]!]).filter(
            (q2, i) => t.keep[i] !== 0 && q2.every((v) => Number.isFinite(v)),
          );
      if (names) take(x, y, names, pts(x, y), pts(x2, y2));
    }
  for (const l of longs(t, m, 2)) {
    const side = (k: number) => l.rows.filter((r) => r.k === k).map((r): P => [r.x, r.y]);
    take(l.x, l.y ?? l.cols[0]!, [cap(l.names[0]!), cap(l.names[1]!)], side(0), side(1), l.cols, !l.y);
  }
  for (const p of out) {
    const D = diffs(p.xs, p.ys);
    if (D.length < 5) continue;
    const drop = Math.max(0, ...D.map((q) => -q.d)),
      rise = Math.max(0, ...D.map((q) => q.d)),
      told = m.sentences.flatMap((q) =>
        written(q.text)
          .filter((w) => (w.dp > 0 || Math.abs(w.v) > 9) && w.unit === p.yu && w.v !== 0)
          .map((w) => ({ v: Math.abs(w.v), dp: w.dp, down: DOWN.test(q.text), up: UP.test(q.text), far: APART.test(q.text) })),
      ),
      is = (v: number, w: { v: number; dp: number }) => Math.abs(v - w.v) <= 0.5 * 10 ** -w.dp + 1e-9,
      asIs = told.some((w) => w.down && is(drop, w)) || told.some((w) => w.up && is(rise, w)),
      other = told.some((w) => w.down && is(rise, w)) || told.some((w) => w.up && is(drop, w)),
      first = p.names.map((n) => /\b(?:before|pre|start|baseline)\b/i.test(n));
    if (p.apart) {
      if (told.some((w) => (w.far || w.up || w.down) && (is(drop, w) || is(rise, w)))) return p;
      continue;
    }
    if (!asIs && !other) continue;
    // The names say which came first, and where they don't the write-up's "drop" does.
    if (first[1] || (!first[0] && !asIs && other)) return { ...p, xs: [p.xs[1], p.xs[0]], ys: [p.ys[1], p.ys[0]], names: [p.names[1], p.names[0]] };
    return p;
  }
  return null;
}

/* ---------------- asking the graph ---------------- */

type Read = { D: Diff[]; low: Diff; high: Diff; lost: number; gained: number; turn: number | null; X: [number[], number[]]; Y: [number[], number[]] };
const READS = new WeakMap<Graph, Read | null>();
function readOf(g: Graph): Read | null {
  if (READS.has(g)) return READS.get(g)!;
  const R = runsOf(g),
    ok = R.length === 2 && R.every((r) => r.pts.length > 1);
  let out: Read | null = null;
  if (ok) {
    const X = R.map((r) => r.pts.map((p) => p.x)) as [number[], number[]],
      Y = R.map((r) => r.pts.map((p) => p.y)) as [number[], number[]],
      D = diffs(X, Y);
    if (D.length > 1) out = { D, X, Y, low: D.reduce((a, b) => (b.d < a.d ? b : a)), high: D.reduce((a, b) => (b.d > a.d ? b : a)), ...areas(D) };
  }
  READS.set(g, out);
  return out;
}
/** 6 and not 6.0, 8.5 where it is a half. */
const plainAt = (v: number, dp: number) => number(v, [...Array(dp + 1).keys()].find((d) => Math.abs(v - Number(v.toFixed(d))) < 1e-9) ?? dp);
const isApart = (g: Graph): boolean => set<boolean>(g, "apart", false);
const dy = (g: Graph) => g.col("y")?.dp ?? 0;
/** Whether the finding is the building up: then its strokes are the dark ones. */
const rising = (g: Graph): boolean => {
  const t = titleOf(g);
  const q = readOf(g),
    has = (v: number) => new RegExp(`(?<![\\d.])${number(Math.abs(v), dy(g)).replace(".", "\\.")}(?![\\d.]*\\d)`).test(t);
  // The change whose own number the title says; else the one it speaks of first. "Lower down" is a place.
  if (q && has(q.high.d) !== has(q.low.d)) return has(q.high.d);
  const [u, d] = [UP, DOWN].map((r) => t.replace(PLACE, (m) => " ".repeat(m.length)).search(r)) as [number, number];
  return u >= 0 && (d < 0 || u < d);
};
const area = (g: Graph) => (g.col("y")?.unit === g.col("x")?.unit && g.col("x")?.unit ? `${g.col("x")!.unit}\u00b2` : undefined);

/** "Before the weir came out" and "After the weir came out" are "Before" and "After" where there is little room. */
function shortened(names: string[]): string[] {
  const W = names.map((n) => n.split(" "));
  let k = 0;
  while (W.every((w) => w.length > k + 1) && new Set(W.map((w) => w[w.length - 1 - k])).size === 1) k++;
  return k > 1 ? W.map((w) => w.slice(0, w.length - k).join(" ")) : names;
}

export const between: Kin = {
  offers(t, m) {
    const p = pairOf(t, m);
    return p
      ? [
          {
            form: "family",
            table: t.id,
            parts: { x: p.x, y: p.y },
            set: { kind: "between" },
            says: `${p.y ? `${low(p.y)} along ${low(p.x)}` : p.apart ? "two lines side by side" : "one line surveyed twice"}, ${p.names.join(" and ")}, and the ${p.apart ? "gap" : "change"} between`,
          },
        ]
      : [];
  },
  made(f, o, told, m) {
    const t = m.tables.find((q) => q.id === o.table)!,
      p = pairOf(t, m);
    if (!p) return { miss: "the two lines don't give the write-up's change" };
    // "The west path runs lower than the east": the one the sentence is about is the black one, held against the other.
    if (p.apart && spoken(p.names, told.title)[0] === p.names[0]) {
      p.names = [p.names[1], p.names[0]];
      p.xs = [p.xs[1], p.xs[0]];
      p.ys = [p.ys[1], p.ys[0]];
    }
    const rows = [0, 1].flatMap((k) => p.xs[k as 0 | 1].map((x, i) => ({ k, x, y: p.ys[k as 0 | 1][i]! }))),
      [one, many] = nounsOf({ ...told, rowIs: "reading", rowsAre: "readings" }, "");
    return finish(
      f,
      {
        t,
        data: {
          rows: rows.length,
          cols: [
            groups(
              "name",
              rows.map((r) => p.names[r.k]!),
              p.names,
            ),
            made(
              "x",
              rows.map((r) => r.x),
              p.dx,
              p.xu,
            ),
            made(
              "y",
              rows.map((r) => r.y),
              p.dy,
              p.yu,
            ),
          ],
        },
        names: {
          name: p.apart ? "Line" : "Visit",
          x: p.x,
          y: p.y || cap((told.measure ?? "").split(/,(?!\d)/)[0]!.trim()) || "Height",
          row: one,
          rows: many,
        },
        set: { kind: "between", ...(p.apart ? { apart: true } : {}) },
        y: ["y"],
        notes: ["Between two readings the line is taken to run straight."],
      },
      { ...told, strong: [] },
      m.wrote ?? m.text,
    );
  },
  facts(g) {
    const q = readOf(g),
      out: Vouched[] = [],
      put = (key: string, value: number, dp: number, says: string, unit?: string) => out.push({ key, value, dp, says, ...(unit ? { unit } : {}) });
    if (!q) return out;
    const [yu, xu] = [g.col("y")?.unit, g.col("x")?.unit];
    if (q.low.d < 0) {
      put(
        "drop",
        -q.low.d,
        dy(g),
        isApart(g) ? `${runsOf(g)[1]!.name} lower below under by most largest gap apart` : "most largest biggest drop fall lost lowered",
        yu,
      );
      put("dropAt", q.low.x, g.col("x")?.dp ?? 0, "where the largest drop is", xu);
    }
    if (q.high.d > 0) {
      put(
        "rise",
        q.high.d,
        dy(g),
        isApart(g) ? `${runsOf(g)[1]!.name} higher above over by most largest gap apart` : "most largest biggest rise gain built up",
        yu,
      );
      put("riseAt", q.high.x, g.col("x")?.dp ?? 0, "where the largest gain is", xu);
    }
    // Centimetres against metres make an area nobody has a name for.
    if (area(g) && !isApart(g)) {
      put("lost", q.lost, 1, "area lost went between the lines", area(g));
      put("gained", q.gained, 1, "area gained came between the lines", area(g));
      put("net", q.gained - q.lost, 1, "net change overall", area(g));
    }
    if (q.turn !== null) put("turn", q.turn, 0, isApart(g) ? "where the two cross" : "where loss turns to gain", xu);
    put("n", g.n, 0, "readings in all");
    return out;
  },
  draw(f, s, g) {
    const q = readOf(g),
      R = runsOf(g),
      z = tickSize(s);
    if (!q) {
      s.h = 60;
      return;
    }
    const [X, Y] = [q.X, q.Y],
      ys = [...Y[0], ...Y[1]],
      xs = [...X[0], ...X[1]],
      yu = g.col("y")?.unit,
      xu = g.col("x")?.unit,
      top = z * 1.24 + 20,
      foot = top + (s.phone ? 260 : 300),
      YS = tight(Math.min(...ys), Math.max(...ys), foot, top, { n: 5, air: 0.06 }),
      y = YS.at,
      left = Math.ceil(Math.max(...YS.ticks.map((t) => s.m(t.text, z, "r")))) + 12,
      right = s.w - 10,
      XS = tight(Math.min(...xs), Math.max(...xs), left + 6, right, { n: s.phone ? 4 : 8, ...(xu ? { unit: xu } : {}) }),
      x = XS.at,
      up = rising(g),
      gap = s.phone ? 5 : 6;
    leftAxis(s, y, YS.ticks, left, right, `${g.name("y")}${yu ? `, ${yu}` : ""}`, 0, { grid: true });
    // A thin stroke at every few steps along, from the one profile to the other.
    const lines = { strong: "", soft: "" },
      [lo, hi] = [q.D[0]!.x, q.D.at(-1)!.x];
    for (let px = x(lo); px <= x(hi) + 0.1; px += gap) {
      const v = lo + ((px - x(lo)) / (x(hi) - x(lo) || 1)) * (hi - lo),
        [a, b] = [inter(X[0], Y[0], v), inter(X[1], Y[1], v)],
        down = b < a;
      if (Math.abs(y(a) - y(b)) < 2.4) continue;
      lines[down !== up ? "strong" : "soft"] += `M${r1(px)} ${r1(y(a))}V${r1(y(b))}`;
      s.room.line([px, y(a)], [px, y(b)], 1.4);
    }
    if (lines.soft) fine(s, "marks", "soft", lines.soft, 1.6);
    if (lines.strong) fine(s, "finding", "strong", lines.strong, 1.9);
    const P0 = X[0].map((v, i): P => [x(v), y(Y[0][i]!)]),
      P1 = X[1].map((v, i): P => [x(v), y(Y[1][i]!)]);
    ran(s, "marks", "quiet", P0, 1.8);
    ran(s, "finding>groups", "ink", P1, 1.8);
    const box = { x: left + 2, y: top - 16, w: right - left - 2, h: foot - top + 16 };
    const wide = area(g),
      whole = !!wide && q.lost > 0 && q.gained > 0 && BOTH.test(titleOf(g)) && !isApart(g);
    // The largest drop and the largest gain, each at its own place.
    for (const [d, word, key] of [
      [q.low, "lower", !up],
      [q.high, "higher", up],
    ] as const) {
      if (Math.abs(d.d) < Math.max(-q.low.d, q.high.d) * 0.2 || (word === "lower" ? d.d >= 0 : d.d <= 0)) continue;
      const [a, b] = [inter(X[0], Y[0], d.x), inter(X[1], Y[1], d.x)],
        px = x(d.x),
        t = say(Math.abs(d.d), dy(g), yu),
        way = { text: `${word}, ${plainAt(d.x, g.col("x")?.dp ?? 0)}${xu ? ` ${xu}` : ""} ${isApart(g) ? "along" : "out"}` },
        head = key ? big(s, t) : { text: t, weight: "b" as const };
      if (!whole) fine(s, "finding", "ink", `M${r1(px)} ${r1(y(a))}V${r1(y(b))}`, 2.4);
      const all = [big(s, say(word === "lower" ? q.lost : q.gained, 1, wide)), { text: word === "lower" ? "lost" : "gained" }];
      s.callout("finding", [whole ? all : [head, way]], { x: px, y: Math.min(y(a), y(b)), r: 3 }, box, {
        near: 14,
        far: 230,
        prefer: [0.6, -1],
        must: key || whole,
      });
    }
    // Which line is which, near an end where they stand apart.
    const clear = q.D.filter((d) => [q.low, q.high].every((e) => Math.abs(d.x - e.x) > (hi - lo) * 0.04)),
      wideAt = [...(clear.length ? clear : q.D)].sort((p, r) => Math.abs(r.d) - Math.abs(p.d)),
      // Where the two run together a name would point at both.
      far = wideAt.filter((d, i) => !i || Math.abs(d.d) >= Math.abs(wideAt[0]!.d) * 0.3),
      heads = s.phone ? shortened(R.map((r) => r.name)) : R.map((r) => r.name);
    for (const k of [0, 1] as const) {
      const name = heads[k]!,
        side = (d: Diff) => ((k === 0 ? -d.d : d.d) > 0 ? -1 : 1),
        o = { near: 10, far: 90, line: true, loose: true };
      let done = false;
      for (const d of far.slice(0, 16)) {
        const at = { x: x(d.x), y: y(inter(X[k], Y[k], d.x)), r: 2 };
        if (s.callout("groups", [[{ text: name, weight: k ? "b" : "f" }]], at, box, { ...o, prefer: [0.4, side(d)], only: true, strict: true })) {
          done = true;
          break;
        }
      }
      if (!done)
        s.callout("groups", [[{ text: name, weight: k ? "b" : "f" }]], { x: x(far[0]!.x), y: y(inter(X[k], Y[k], far[0]!.x)), r: 2 }, box, {
          must: true,
        });
    }
    s.h = footAxis(s, x, XS.ticks, foot, left, right, g.name("x"));
    if (yu && yu === xu) {
      const by = Math.abs((y(1) - y(0)) / (x(1) - x(0)));
      if (by > 1.6) under(s, `Heights are drawn ${number(by, 0)} times too steep.`, s.below.length > 0);
    }
    answers(
      s,
      f,
      g,
      R.flatMap((r, k) => r.pts.map((p) => ({ x: x(p.x), y: y(p.y), k: p.i, shade: k ? ("strong" as const) : ("soft" as const) }))),
      R[1]!.pts.filter((p) => p.x === (up ? q.high.x : q.low.x)).map((p) => p.i),
    );
  },
  tile(s, g) {
    const q = readOf(g),
      H = s.tall ?? 180;
    s.h = H;
    if (!q) return null;
    const ys = [...q.Y[0], ...q.Y[1]],
      xs = [...q.X[0], ...q.X[1]],
      x = plainScale(Math.min(...xs), Math.max(...xs), 8, s.w - 8).at,
      y = plainScale(Math.min(...ys), Math.max(...ys), H - 10, 10).at,
      up = rising(g);
    for (const d of [-1, 1]) {
      let p = "";
      for (let px = x(q.D[0]!.x); px < x(q.D.at(-1)!.x); px += 7) {
        const v = q.D[0]!.x + (px - x(q.D[0]!.x)) / (x(1) - x(0)),
          [a, b] = [inter(q.X[0], q.Y[0], v), inter(q.X[1], q.Y[1], v)];
        if ((b - a) * d > 0 && Math.abs(y(a) - y(b)) > 2) p += `M${r1(px)} ${r1(y(a))}V${r1(y(b))}`;
      }
      if (p) fine(s, d < 0 !== up ? "finding" : "marks", d < 0 !== up ? "strong" : "soft", p, 2.4);
    }
    for (const k of [0, 1] as const)
      ran(
        s,
        "marks",
        k ? "ink" : "quiet",
        q.X[k].map((v, i): P => [x(v), y(q.Y[k][i]!)]),
        2,
      );
    return [x, y];
  },
  count(g, short) {
    const R = runsOf(g),
      up = rising(g);
    if (R.length < 2) return count(g.n, "reading");
    if (isApart(g)) {
      const q = readOf(g)!,
        some = Math.max(-q.low.d, q.high.d) * 0.05,
        both = -q.low.d > some && q.high.d > some;
      return `${short ? "" : `${R[0]!.pts.length + R[1]!.pts.length} readings along two lines. `}Each stroke is the gap between the two${both ? `, bold where ${R[1]!.name} is ${up ? "higher" : "lower"}` : ""}.`;
    }
    return short
      ? `Bold where it ${up ? "rose" : "dropped"}, faint where it ${up ? "dropped" : "rose"}.`
      : `${R[0]!.pts.length + R[1]!.pts.length} readings along one line. Bold strokes show where it ${up ? "built up" : "went down"}, faint where it ${up ? "went down" : "built up"}.`;
  },
  speak(g) {
    const q = readOf(g),
      R = runsOf(g),
      u = g.col("y")?.unit,
      xu = g.col("x")?.unit;
    if (!q) return `${count(g.n, "reading")}.`;
    if (isApart(g)) {
      const at = (d: Diff) => `${say(Math.abs(d.d), dy(g), u)} at ${say(d.x, g.col("x")?.dp ?? 0, xu)}`;
      return `${g.name("y")} along ${low(g.name("x"))}, ${R[0]!.name} and ${R[1]!.name}. ${q.low.d < 0 ? `${R[1]!.name} is lower by as much as ${at(q.low)}. ` : ""}${q.high.d > 0 ? `${R[1]!.name} is higher by as much as ${at(q.high)}.` : ""}`.trim();
    }
    return `${g.name("y")} along ${low(g.name("x"))}, ${R[0]!.name} against ${R[1]!.name}. The largest drop was ${say(Math.max(0, -q.low.d), dy(g), u)} at ${say(q.low.x, g.col("x")?.dp ?? 0, xu)}, and the largest gain ${say(Math.max(0, q.high.d), dy(g), u)} at ${say(q.high.x, g.col("x")?.dp ?? 0, xu)}.${area(g) ? ` Between the two lines ${say(q.lost, 1, area(g))} went and ${say(q.gained, 1, area(g))} came.` : ""}`;
  },
  table(g) {
    const q = readOf(g),
      R = runsOf(g);
    const cell = (k: number, x: number) => {
      const p = R[k]?.pts.find((t) => t.x === x);
      return p ? number(p.y, dy(g)) : "";
    };
    return {
      heads: [g.name("x"), R[0]?.name ?? "Before", R[1]?.name ?? "After", isApart(g) ? "Gap" : "Change"],
      rows: (q?.D ?? []).map((d) => [number(d.x, g.col("x")?.dp ?? 0), cell(0, d.x), cell(1, d.x), say(d.d, dy(g))]),
    };
  },
  press(g, k) {
    const r = runsOf(g).find((q) => q.pts.some((p) => p.i === k)),
      p = r?.pts.find((q) => q.i === k),
      d = readOf(g)?.D.find((q) => q.x === p?.x);
    if (!r || !p) return { title: "", rows: [] };
    return {
      title: `${r.name}, ${say(p.x, g.col("x")?.dp ?? 0, g.col("x")?.unit)}`,
      rows: [
        { text: say(p.y, dy(g), g.col("y")?.unit) },
        ...(d
          ? [{ text: `${isApart(g) ? `Gap, ${runsOf(g)[1]?.name} less ${runsOf(g)[0]?.name}` : "Change"}: ${say(d.d, dy(g), g.col("y")?.unit)}` }]
          : []),
      ],
    };
  },
  own(g) {
    const q = readOf(g);
    if (!q) return g.name("y");
    const down = -q.low.d >= q.high.d;
    if (isApart(g))
      return `${runsOf(g)[1]!.name} is up to ${say(Math.abs((down ? q.low : q.high).d), dy(g), g.col("y")?.unit)} ${down ? "lower" : "higher"} than ${runsOf(g)[0]!.name}`;
    return `${g.name("y")} ${down ? "dropped" : "rose"} up to ${say(down ? -q.low.d : q.high.d, dy(g), g.col("y")?.unit)}, ${say((down ? q.low : q.high).x, g.col("x")?.dp ?? 0, g.col("x")?.unit)} out`;
  },
  means(g, a) {
    const q = readOf(g),
      t = a.title ?? titleOf(g);
    if (!q) return [{ rule: "M7", what: "only one line is left" }];
    if (isApart(g)) {
      // Said of the other one, lower is higher.
      const R = runsOf(g),
        turn =
          spoken(
            R.map((r) => r.name),
            t,
          )[0] === R[0]!.name,
        [under1, over] = turn ? [q.high.d, -q.low.d] : [-q.low.d, q.high.d],
        most = Math.max(under1, over) * 0.5,
        LOW = /\b(?:lower|below|under|deeper)\b/i,
        HIGH = /\b(?:higher|above|over|taller|shallower)\b/i;
      if (LOW.test(t) && !HIGH.test(t) && under1 < most) return [{ rule: "M11", what: "the line it speaks of is the higher one" }];
      if (HIGH.test(t) && !LOW.test(t) && over < most) return [{ rule: "M11", what: "the line it speaks of is the lower one" }];
      return [];
    }
    if (DOWN.test(t) && !UP.test(t) && q.low.d >= 0) return [{ rule: "M11", what: "nothing went down" }];
    if (UP.test(t) && !DOWN.test(t) && q.high.d <= 0) return [{ rule: "M11", what: "nothing went up" }];
    return [];
  },
};
