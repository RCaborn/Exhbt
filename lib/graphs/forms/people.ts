import type { Line } from "@/components/graphs/draw/scene";
import {
  apart,
  behindThem,
  fromParts,
  gather,
  headOf,
  measures,
  middleOf,
  personIn,
  splits,
  themselves,
  together,
  type One,
  type People,
} from "./people-read";
import {
  answers,
  cap,
  doubts,
  dots,
  fine,
  finish,
  fitRows,
  footAxis,
  groups,
  has,
  kept,
  leftAxis,
  low,
  made,
  mean,
  median,
  number,
  plainScale,
  plural,
  r1,
  say,
  scale,
  set,
  squash,
  titleOf,
  under,
  word,
  EDGE,
  LEAD,
} from "./kit";
import type { Form, Graph, Made, Material, Offer, Scene, Sheet, Table, Told, Vouched } from "./types";

/**
 * Everybody who took part, and what they came to together. Where the same people were in every condition each of them is a thin line from one to the
 * next, with the average dark over them, so that a reader sees how many went the way the average did. Where they were different people each is a dot, in a
 * column for the condition they were in. One panel for each set where the project had two.
 *
 * A person is a number here, and it is never written or read out: no name, no code and no age.
 *
 * On the recipe: `set.as` is "lines" or "dots", `set.xs` where the conditions stand on a scale, `set.mid` the average or the median drawn over them,
 * `set.of` that each point is a person's own average of several goes, `set.dp` how finely the averages are said.
 */
type Panel = { b: number; name: string; ones: One[]; mids: (number | null)[] };
const unitOf = (g: Graph) => g.col("v")?.unit,
  asLines = (g: Graph) => set<string>(g, "as", "dots") === "lines",
  dpOf = (g: Graph) => set(g, "dp", 1),
  mid = (g: Graph) => (set<string>(g, "mid", "mean") === "median" ? ("median" as const) : ("mean" as const)),
  midSaid = (g: Graph) => (mid(g) === "median" ? "median" : "average"),
  ats = (g: Graph) => g.col("at")?.levels ?? [],
  who = (g: Graph, n: number) => (n === 1 ? (g.r.names.row ?? "person") : (g.r.names.rows ?? "people")),
  fineOf = (g: Graph) => set(g, "fine", g.col("v")?.dp ?? 0),
  /** Typed as a stopwatch shows them, 7:25.6: minutes underneath, and written back the same way. */ clocked = (g: Graph) => set(g, "clock", -1) >= 0,
  clock = (v: number, d: number): string => {
    const all = Math.round(v * 60 * 10 ** d) / 10 ** d,
      m = Math.floor(all / 60 + 1e-9),
      q = (all - m * 60).toFixed(d);
    return `${m}:${/^\d(?:\.|$)/.test(q) ? "0" : ""}${q}`;
  },
  avg = (g: Graph, v: number, u = unitOf(g)) => (clocked(g) ? clock(v, set(g, "clock", 0)) : say(v, dpOf(g), u)),
  one1 = (g: Graph, v: number) => (clocked(g) ? clock(v, set(g, "clock", 0)) : say(v, fineOf(g), unitOf(g)));

function onesOf(g: Graph): One[] {
  const K = g.val("who"),
    V = g.val("v"),
    A = ats(g),
    B = g.col("by")?.levels ?? [];
  return V.flatMap((v, i) => {
    const at = A.indexOf(word(g, "at", i)),
      by = B.length ? B.indexOf(word(g, "by", i)) : 0;
    return v === null || at < 0 || by < 0 || K[i] === null || K[i] === undefined ? [] : [{ k: K[i]!, at, by, v }];
  });
}
function panels(g: Graph): Panel[] {
  const O = onesOf(g),
    B = g.col("by")?.levels ?? [""];
  return B.map((name, b) => {
    const ones = O.filter((o) => o.by === b);
    return { b, name, ones, mids: ats(g).map((_, a) => middleOf(ones, a, b, mid(g))) };
  }).filter((p) => p.ones.length);
}
type Life = { k: number; pts: (number | null)[]; way: number };
/** Each person's own line, and which way it goes from the first condition to the last. */
function lives(p: Panel, n: number): Life[] {
  const by = new Map<number, (number | null)[]>();
  for (const o of p.ones) (by.get(o.k) ?? by.set(o.k, Array<number | null>(n).fill(null)).get(o.k)!)[o.at] = o.v;
  return [...by].map(([k, pts]) => {
    const a = pts[0],
      b = pts[n - 1];
    return { k, pts, way: a === null || a === undefined || b === null || b === undefined ? NaN : Math.sign(b - a) };
  });
}
type Ways = { up: number; down: number; level: number; n: number; /** The way the average goes. */ way: number };
function ways(p: Panel, n: number): Ways {
  const L = lives(p, n).filter((l) => !Number.isNaN(l.way));
  return {
    up: L.filter((l) => l.way > 0).length,
    down: L.filter((l) => l.way < 0).length,
    level: L.filter((l) => l.way === 0).length,
    n: L.length,
    way: Math.sign((p.mids[n - 1] ?? 0) - (p.mids[0] ?? 0)),
  };
}
/** Whether a person went another way than the average did. */
const against = (l: Life, w: Ways): boolean => !Number.isNaN(l.way) && w.way !== 0 && l.way !== w.way;
const two = (g: Graph): boolean => asLines(g) && ats(g).length === 2;

/* ---------------- drawing ---------------- */

/** Dots of one column, side by side where they would touch. */
function swarm(v: { v: number; k: number }[], y: (v: number) => number, r: number, half: number): { x: number; y: number; k: number }[] {
  const out: { x: number; y: number; k: number }[] = [],
    gap = 2 * r + 0.8,
    s = [...v].sort((a, b) => a.v - b.v);
  let at = 0;
  while (at < s.length) {
    let to = at + 1;
    while (to < s.length && s[to]!.v === s[at]!.v) to++;
    // People on the same number stand in one level row, from the middle outwards.
    const row = s.slice(at, to),
      py = y(s[at]!.v),
      near = out.filter((q) => Math.abs(q.y - py) < gap - 0.01),
      free = (x: number) => near.every((q) => Math.hypot(q.x - x, q.y - py) >= gap - 0.01);
    const step = Math.min(gap, (2 * half) / Math.max(1, row.length));
    if (!near.length || step < gap) row.forEach((q, j) => out.push({ x: (j - (row.length - 1) / 2) * step, y: py, k: q.k }));
    else
      for (const q of row) {
        let x = 0;
        for (let d = 0; d <= half * 2; d += r / 3) {
          if (free(d)) {
            x = d;
            break;
          }
          if (free(-d)) {
            x = -d;
            break;
          }
        }
        x = Math.max(-half, Math.min(half, x));
        out.push({ x, y: py, k: q.k });
        near.push(out.at(-1)!);
      }
    at = to;
  }
  return out;
}
/** Where the average turns: the highest or the lowest, where neither end is it. */
function turn(M: readonly (number | null)[], span = 0): number {
  const v = M.map((q) => q ?? NaN),
    hi = v.indexOf(Math.max(...v.filter((q) => !Number.isNaN(q)))),
    lo = v.indexOf(Math.min(...v.filter((q) => !Number.isNaN(q)))),
    // A wobble in the middle is no turn: it has to stand off both ends by a fifth of what the averages run over.
    inner = (k: number) => k > 0 && k < v.length - 1 && [v[0]!, v.at(-1)!].every((q) => !(Math.abs(v[k]! - q) < span * 0.2));
  return inner(hi) ? hi : inner(lo) ? lo : -1;
}
function reach(g: Graph, P: Panel[]): [number, number] {
  const v = P.flatMap((p) => p.ones.map((o) => o.v));
  return [Math.min(...v), Math.max(...v)];
}
/** Where the scale's own name says from what to what an answer can go, "1 to 7", it runs from there to there and no further. */
function axisOf(g: Graph, lo: number, hi: number, a: number, b: number) {
  if (clocked(g)) {
    const step = [1 / 12, 1 / 6, 0.25, 0.5, 1, 2, 5, 10, 20, 60].find((q) => (hi - lo) / q <= 5) ?? 120,
      L = Math.floor(lo / step + 1e-9) * step,
      n = Math.ceil((hi - L) / step - 1e-9);
    return { at: scale(L, L + n * step, a, b), ticks: Array.from({ length: n + 1 }, (_, k) => ({ v: L + k * step, text: clock(L + k * step, 0) })) };
  }
  const m = /\b(\d{1,2})\s?(?:to|-|\u2013)\s?(\d{1,2})\b/.exec(g.name("v")),
    [L, H] = m ? [Number(m[1]), Number(m[2])] : [0, 0];
  if (!m || L >= H || lo < L || hi > H || H - L > 10 || hi - lo < (H - L) / 3) return plainScale(lo, hi, a, b, { n: 5, unit: unitOf(g) });
  const step = (H - L) % 2 || H - L < 5 ? 1 : 2,
    ticks = Array.from({ length: Math.floor((H - L) / step) + 1 }, (_, k) => ({ v: L + k * step, text: String(L + k * step) }));
  return { at: scale(L, H, a, b), ticks };
}
function draw(s: Scene, g: Graph): void {
  const P = panels(g),
    A = ats(g),
    z = s.tag,
    big = s.phone ? 21 : 25,
    lines = asLines(g),
    X = set<number[]>(g, "xs", []),
    pair = two(g);
  if (!P.length || A.length < 2) {
    s.h = 60;
    return;
  }
  const [lo, hi] = reach(g, P),
    H = s.phone ? 270 : 300,
    gap = P.length > 1 ? (s.phone ? 14 : 34) : 0,
    size0 = P.length > 1 && s.phone ? z + 2 : big,
    probe = axisOf(g, lo, hi, 1, 0),
    left = Math.max(...probe.ticks.map((t) => s.m(t.text, s.phone ? 13 : 14, "r"))) + 12,
    pw = (s.w - EDGE - left - gap * (P.length - 1)) / P.length,
    wide = (f: (v: number) => string, z1: number) =>
      Math.max(...P.flatMap((p) => p.mids.map((v) => (v === null ? 0 : s.size([{ text: f(v), size: z1, weight: "f" }]).w)))),
    bare = (v: number) => (clocked(g) ? avg(g, v) : say(v, dpOf(g), /^[£$€%°]/.test(unitOf(g) ?? "") ? unitOf(g) : undefined)),
    // A long unit is on the scale already: it leaves the numbers where the lines between them would have no room.
    // So do the numbers over two panels, where the last of one would run into the first of the next, "1,267 ms 700 ms".
    told = (pair ? 2 * wide((v) => avg(g, v), size0) + 20 > pw * 0.62 : lines && P.length > 1) ? bare : (v: number) => avg(g, v),
    size = pair && 2 * wide(told, size0) + 20 > pw * 0.72 ? z : size0,
    allMids = P.flatMap((p) => p.mids.filter((v) => v !== null)),
    span = Math.max(...allMids) - Math.min(...allMids),
    numW = wide(told, size),
    name = g.name("v");
  // The scale's own name, then the panels' names, then the averages of each column where they can't stand at a line's end.
  const nameH = s.words && name ? fitRows(s, name, s.w - EDGE, "r", 2).length * (s.phone ? 13 : 14) * LEAD + 12 : 0,
    heads = P.map((p) => (p.name ? fitRows(s, p.name, pw, "b", 2) : [])),
    headH = Math.max(0, ...heads.map((h) => h.length)) * z * LEAD + (heads.some((h) => h.length) ? 6 : 0),
    rowH = pair ? 8 : size * LEAD + 8,
    top = nameH + headH + rowH,
    foot = top + H,
    axis = axisOf(g, lo, hi, foot - 6, top + 6),
    y = axis.at;
  leftAxis(s, y, axis.ticks, left, s.w - EDGE, name, 0, { grid: true });
  const marks: { x: number; y: number; k: number; shade: "soft" | "strong" | "quiet" }[] = [],
    O = onesOf(g),
    first = new Map<string, number>();
  g.val("v").forEach((_, i) => first.set(`${g.val("who")[i]}|${word(g, "at", i)}|${word(g, "by", i)}`, i));
  const rowOf = (k: number, a: number, p: Panel) => first.get(`${k}|${A[a]}|${p.name}`) ?? 0,
    many = O.length / A.length / P.length;
  let footMost = 0;
  P.forEach((p, c) => {
    const x0 = left + c * (pw + gap),
      x1 = x0 + pw,
      side = lines ? (pair ? numW + 10 : Math.min(numW / 2, 26) + 4) : pw / A.length / 2,
      a0 = x0 + side,
      a1 = x1 - side,
      spread = X.length === A.length ? X[X.length - 1]! - X[0]! : 0,
      xs = A.map((_, k) => (spread ? a0 + ((X[k]! - X[0]!) / spread) * (a1 - a0) : a0 + (k / (A.length - 1)) * (a1 - a0)));
    if (heads[c]!.length)
      s.write(
        "groups",
        heads[c]!.map((text) => ({ text, weight: "b" as const, row: true })),
        pair ? (a0 + a1) / 2 : (x0 + x1) / 2,
        nameH,
        "middle",
      );
    if (lines) {
      const w = ways(p, A.length),
        L = lives(p, A.length),
        r = Math.max(1.6, Math.min(3.4, 60 / Math.max(8, many) + 1)),
        put = { soft: [] as [number, number][], quiet: [] as [number, number][] },
        d = { soft: "", quiet: "" };
      for (const l of L) {
        const shade = pair && against(l, w) ? "quiet" : "soft";
        let on = false;
        l.pts.forEach((v, k) => {
          if (v === null) {
            on = false;
            return;
          }
          d[shade] += `${on ? "L" : "M"}${r1(xs[k]!)} ${r1(y(v))}`;
          on = true;
          put[shade].push([xs[k]!, y(v)]);
          marks.push({ x: xs[k]!, y: y(v), k: rowOf(l.k, k, p), shade });
        });
      }
      const thin = Math.max(0.7, Math.min(1.5, 26 / Math.max(14, many)));
      fine(s, "marks", "soft", d.soft, thin);
      fine(s, "marks", "quiet", d.quiet, thin + 0.3);
      if (put.soft.length) s.marks("marks", "soft", put.soft, r, { halo: false });
      if (put.quiet.length) s.marks("marks", "quiet", put.quiet, r, { halo: false });
      const mids = p.mids.flatMap((v, k) => (v === null ? [] : [[xs[k]!, y(v)] as [number, number]]));
      const path = mids.map(([a, b], k) => `${k ? "L" : "M"}${r1(a)} ${r1(b)}`).join("");
      s.line("finding>finding", path, "gx-under gx-halo");
      fine(s, "finding>finding", "strong", path, 3.4);
      s.marks("finding", "strong", mids, 5, { halo: true, sole: true });
      if (pair)
        p.mids.forEach((v, k) => {
          if (v === null) return;
          const t: Line[] = [{ text: told(v), size, weight: "f" }];
          s.write("finding", t, k ? xs[k]! + 10 : xs[k]! - 10, y(v) - s.size(t).h / 2, k ? "start" : "end", { halo: true });
        });
    } else {
      const slot = pw / A.length,
        half = slot * 0.4,
        r = Math.max(2.1, Math.min(s.phone ? 3.6 : 4.4, 150 / Math.sqrt(Math.max(1, O.length)) / 2.6));
      A.forEach((_, a) => {
        const S = swarm(
            p.ones.filter((o) => o.at === a).map((o) => ({ v: o.v, k: rowOf(o.k, a, p) })),
            y,
            r,
            half,
          ),
          shade = a === 0 && A.length === 2 ? ("strong" as const) : ("soft" as const);
        if (!S.length) return;
        s.marks(
          "marks",
          shade,
          S.map((q) => [xs[a]! + q.x, q.y]),
          r,
          { halo: false },
        );
        for (const q of S) {
          marks.push({ x: xs[a]! + q.x, y: q.y, k: q.k, shade });
          s.room.dot(xs[a]! + q.x, q.y);
        }
        const v = p.mids[a]!;
        s.line("finding>guides", `M${r1(xs[a]! - half)} ${r1(y(v))}H${r1(xs[a]! + half)}`, "gx-under gx-halo");
        fine(s, "finding>guides", "ink", `M${r1(xs[a]! - half)} ${r1(y(v))}H${r1(xs[a]! + half)}`, 2.6);
      });
    }
    if (!pair) {
      // The averages stand in one row over their columns, clear of everybody's marks. The turn of a line is the largest of them.
      const T = lines ? turn(p.mids, span) : -1,
        room = Math.min(...xs.slice(1).map((v, k) => v - xs[k]!)),
        W = p.mids.map((v) => (v === null ? 0 : s.size([{ text: told(v), size: z, weight: "b" }]).w)),
        all = Math.max(...W) + 6 <= room,
        mid1 = T > 0 && [0, A.length - 1].every((k) => Math.abs(xs[k]! - xs[T]!) >= (W[k]! + W[T]!) / 2 + 6),
        want = new Set(all ? A.map((_, k) => k) : [0, ...(mid1 ? [T] : []), A.length - 1]);
      p.mids.forEach((v, k) => {
        if (v === null || !want.has(k)) return;
        const loud = !lines || k === T || (T < 0 && (k === 0 || k === A.length - 1)),
          mine = s.size([{ text: told(v), size, weight: "f" }]).w,
          own = [...want].every((q) => q === k || q < 0 || Math.abs(xs[q]! - xs[k]!) >= (mine + (lines ? W[q]! : mine)) / 2 + 8),
          t: Line[] = [{ text: told(v), size: loud && own ? size : z, weight: loud && own ? "f" : "b" }],
          half = s.size(t).w / 2;
        s.write(lines ? "finding" : "finding>guides", t, Math.max(left - 6 + half, Math.min(s.w - half, xs[k]!)), top - 6 - s.size(t).h, "middle", {
          halo: true,
        });
      });
    }
    const names = X.length === A.length && !pair;
    if (names)
      footMost = Math.max(
        footMost,
        footAxis(
          s,
          scale(X[0]!, X[X.length - 1]!, a0, a1),
          X.map((v, k) => ({ v, text: `${A[k]!}${set(g, "deg", false) && /^[-\d.]+$/.test(A[k]!) ? "\u00b0" : ""}` })),
          foot,
          x0,
          x1,
          c === P.length - 1 ? g.name("at") : "",
        ) + 4,
      );
    else {
      const each = pair ? pw / 2 - 5 : Math.min(pw / A.length, (xs.at(-1)! - xs[0]!) / (A.length - 1)) - 6,
        F = A.map((n) => {
          const f = fitRows(s, n, each, "b", 3);
          return f.some((q) => q.endsWith("\u2026")) && n.includes(",") ? fitRows(s, n.split(",")[0]!, each, "b", 3) : f;
        }),
        W = F.map((f) => Math.max(...f.map((q) => s.m(q, z, "b")))),
        // Two names that would touch are moved apart, each still under its own end.
        off = pair ? Math.max(0, (W[0]! + W[1]!) / 2 + 10 - (xs[1]! - xs[0]!)) / 2 : 0;
      F.forEach((f, k) => {
        const px = Math.max(x0 + W[k]! / 2, Math.min(x1 - W[k]! / 2, xs[k]! + (k ? off : -off)));
        s.write(
          "groups",
          f.map((text) => ({ text, weight: "b" as const, row: true })),
          px,
          foot + 10,
          "middle",
        );
        footMost = Math.max(footMost, foot + 10 + f.length * z * LEAD);
      });
    }
  });
  s.h = Math.max(s.h, footMost, foot + 8);
  if (pair && !g.brief && P.length === 1) {
    const w = ways(P[0]!, 2);
    under(s, waysSaid(g, w));
  }
  const of = set<string>(g, "of", "");
  if (of)
    under(
      s,
      `Each point is one ${who(g, 1)}\u2019s own ${of}, and the ${lines ? "thick line" : "line across a column"} is the ${midSaid(g)} of those.`,
      true,
    );
  answers(s, people, g, marks);
}
/** "15 of the 16 went down, and 1 went up." */
function waysSaid(g: Graph, w: Ways): string {
  const with1 = w.way > 0 ? w.up : w.down,
    other = w.way > 0 ? w.down : w.up,
    a = w.way > 0 ? "up" : "down",
    b = w.way > 0 ? "down" : "up";
  if (with1 === w.n) return `All ${w.n} went ${a}.`;
  return `${with1} of the ${w.n} went ${a}${other ? `, ${other} went ${b}` : ""}${w.level ? `${other ? " and" : ","} ${w.level} stayed level` : ""}${other || w.level ? " (grey)" : ""}.`;
}

/* ---------------- from a file ---------------- */

const CONDITION = /^(?:line|figure|average|mean|row|reading|value|number|measurement|score|group)s?$/i;
const own1 = (n: string): boolean => /^The ["\u201c](?:mean|average|median|total|sum|sd|max|min)\b[^"\u201d]*["\u201d] rows? /i.test(n);
function finishUp(
  q: People,
  told: Told,
  text: string,
  dp: number,
  unit: string | undefined,
  what: { v: string; at: string; by: string; deg?: boolean },
): Made {
  const ks = new Map<number, number>(),
    ones = [...q.ones].sort((a, b) => a.by - b.by || a.k - b.k || a.at - b.at),
    no = (k: number) => ks.get(k) ?? ks.set(k, ks.size + 1).get(k)!,
    lines = q.same;
  if (!lines && q.ats.length * Math.max(1, q.bys.length) > 9) return { miss: "more columns of people than a page holds" };
  const data = {
    rows: ones.length,
    cols: [
      made(
        "who",
        ones.map((o) => no(o.k)),
      ),
      groups(
        "at",
        ones.map((o) => q.ats[o.at]!),
        q.ats,
      ),
      made(
        "v",
        ones.map((o) => o.v),
        /* A third kept to one place would move the averages. */ q.of || q.y?.made ? 6 : q.fine,
        unit,
      ),
      ...(q.bys.length
        ? [
            groups(
              "by",
              ones.map((o) => q.bys[o.by]!),
              q.bys,
            ),
          ]
        : []),
    ],
  };
  const one = q.who,
    clockDp = q.clock;
  return finish(
    people,
    {
      /* The file's own row of averages is no person, and nobody was left out with it. */ t: { ...q.t, notes: q.t.notes.filter((n) => !own1(n)) },
      data,
      y: ["v"],
      by: q.bys.length ? "by" : "at",
      names: {
        who: "Person",
        at: what.at || "Condition",
        v: what.v,
        ...(q.bys.length ? { by: what.by || "Group" } : {}),
        row: one,
        rows: one === "person" ? "people" : plural(one, 2),
      },
      set: {
        ...(what.deg && q.xs ? { deg: true } : {}),
        as: lines ? "lines" : "dots",
        mid: q.mid,
        dp,
        fine: q.fine,
        ...(clockDp !== undefined ? { clock: clockDp } : {}),
        ...(q.xs ? { xs: q.xs } : {}),
        ...(q.of ? { of: q.of } : {}),
      },
      notes: [...q.t.notes.filter((n) => /left out/.test(n) && !own1(n)), ...q.notes],
    },
    told,
    text,
  );
}
/** What the scale is called: what was measured, without "mean", since each mark is a person's own. */
const measureSaid = (s: string, head: string): string =>
  cap(
    squash(
      s
        .replace(/^(?:group |overall )?(?:mean|average|median)s? (?:of )?/i, "")
        .replace(/,? ?\b(?:group )?(?:mean|average|median)s?\b(?=$|,)/gi, "")
        .replace(/\s*\((?:mean|average|median)\)/gi, ""),
    ) || head,
  );

export const people: Form = {
  id: "people",
  offers(t, m) {
    if (t.made || t.recast) return [];
    const P = personIn(t);
    if (!P) return [];
    const nums = numbersIn(m);
    const out: Offer[] = [];
    if (P.many) {
      for (const at of splits(t, kept(t), [P.c]).slice(0, 6))
        for (const v of measures(t, [P.c, at.c]).slice(0, 8))
          for (const mid of ["average", "median"] as const) {
            const { ones } = gather(t, P.c, v, at, null, mid);
            const each = !together(ones, at.levels.length);
            if (each && !apart(ones)) continue;
            const M = at.levels.map((_, k) => middleOf(ones, k, 0, "mean")!);
            // The write-up gives these very averages, so this is what the student worked out.
            if (
              M.filter((q) => givenBack(q, nums, t)).length < Math.max(2, Math.ceil(M.length * 0.6)) ||
              out.some((o) => o.parts.at === at.c.name && o.parts.v === v.name)
            )
              continue;
            out.push({
              form: "people",
              table: t.id,
              parts: { who: P.c.name, at: at.c.name, v: v.name },
              set: { of: mid },
              says: `${low(headOf(v))} by ${low(headOf(at.c))}: ${each ? "a dot for each person\u2019s own average" : "a thin line for each person, the average over them"}`
                .split(" ")
                .slice(0, 16)
                .join(" "),
            });
          }
      return out.slice(0, 2);
    }
    const Y = measures(t, [P.c]);
    for (const [i, a] of Y.entries())
      for (const b of Y.slice(i + 1)) {
        if (out.length || !alikeHeads(a.name, b.name) || (a.unit ?? "") !== (b.unit ?? "")) continue;
        const rows = kept(t).filter((k) => has(a, k) && has(b, k));
        if (rows.length < 5 || ![a, b].every((c) => givenBack(mean(rows.map((k) => c.num![k]!)), nums, t))) continue;
        out.push({
          form: "people",
          table: t.id,
          parts: { who: P.c.name, a: a.name, b: b.name },
          says: `${low(headOf(a))} and ${low(headOf(b))}: a line for each person, the average over them`,
        });
      }
    return out;
  },
  fromFile(o, told, m) {
    const t = m.tables.find((q) => q.id === o.table),
      q = t && fromParts(t, o.parts, (o.set ?? {}) as Record<string, unknown>, textOf(m));
    if (!t || !q) return { miss: "the people aren't in the file any more" };
    if (!together(q.ones, q.ats.length) && !apart(q.ones)) return { miss: "too few people were in every condition" };
    const y = q.y!,
      nums = numbersIn(m),
      dp = Math.max(...q.ats.map((_, k) => [2, 1, 0, 3].find((d) => nums.has(middleOf(q.ones, k, 0, "mean")!.toFixed(d))) ?? 0), y.dp),
      at = t.cols.find((c) => c.name === o.parts.at);
    return finishUp(q, told, textOf(m), dp, y.unit, {
      v: measureSaid(told.measure ?? "", headOf(y)),
      at: at ? `${cap(headOf(at))}${at.unit ? `, ${at.unit}` : ""}` : "",
      by: "",
    });
  },
  fromCopied(p, paper) {
    if (/^(?:whole|shares|dates|cloud)$/.test(p.kind)) return null;
    const m = paper.m,
      text = textOf(m),
      one = themselves(p, m, text),
      q = one ?? behindThem(p, m, paper);
    if (!q || new Set(q.ones.map((o) => o.k)).size < 5) return null;
    // A dozen people whose lines would all look level: each one's own change, longest first, is what shows it, and the pairs of dots do that already.
    if (one && one.ats.length === 2 && p.rows.length <= 20 && p.rows.every((r) => /\d/.test(r.name))) {
      const v = one.ones.map((o) => o.v),
        far = Math.max(...v) - Math.min(...v);
      if (Math.abs((middleOf(one.ones, 1, 0, "mean") ?? 0) - (middleOf(one.ones, 0, 0, "mean") ?? 0)) < far * 0.125) return null;
    }
    const cells = p.rows.flatMap((r) => r.cells).filter((c) => !!c),
      dps = Math.max(...cells.map((c) => c.dp)),
      long = p.across.length > 1,
      nums = numbersIn(m),
      // Copied people have no average of their own yet: it is said as the write-up says it, or one place finer than they are.
      dp = one
        ? Math.max(...q.ats.map((_, k) => [2, 1, 0].find((d) => d >= dps && nums.has(middleOf(q.ones, k, 0, q.mid)!.toFixed(d))) ?? dps + 1))
        : dps,
      flip = !!q.bys.length && q.bys[0] !== p.rows[0]?.name,
      rowIs = CONDITION.test(p.rowIs) ? "" : cap(p.rowIs),
      across = p.acrossName
        ? `${p.acrossName}${p.acrossUnit && p.acrossUnit !== "\u00b0" && !p.acrossName.includes(p.acrossUnit) ? `, ${p.acrossUnit}` : ""}`
        : "";
    // One of them by name is somebody's own story, and that is another picture.
    if (one && p.rows.some((r) => new RegExp(`\\b${r.name.replace(/[^\w ]/g, ".")}\\b`, "i").test(p.title))) return null;
    const told: Told = {
      title: p.title,
      strong: one ? [] : p.strong,
      measure: p.measure,
      rowIs: q.who,
      rowsAre: q.who === "person" ? "people" : plural(q.who, 2),
      ...(p.tested ? { tested: p.tested } : {}),
    };
    return finishUp(q, told, paper.text, dp, p.unit, {
      v: measureSaid(p.measure, q.y ? headOf(q.y) : "Score"),
      at: long && !flip ? across : rowIs,
      by: long && !flip ? rowIs : across,
      deg: p.acrossUnit === "\u00b0",
    });
  },
  facts(g) {
    const P = panels(g),
      A = ats(g),
      u = unitOf(g),
      dp = dpOf(g),
      out: Vouched[] = [],
      N = new Set(onesOf(g).map((o) => o.k)).size;
    for (const p of P) {
      const pre = p.name ? `${p.name}, ` : "";
      p.mids.forEach((v, k) => v !== null && out.push({ key: `mid:${p.name}:${A[k]}`, value: v, dp, unit: u, says: `${midSaid(g)} ${pre}${A[k]}` }));
    }
    if (two(g))
      for (const p of P) {
        const w = ways(p, 2),
          pre = p.name ? ` ${p.name}` : "";
        out.push(
          { key: `down:${p.name}`, value: w.down, dp: 0, of: w.n, says: `went down lower less fewer quicker faster fell${pre}` },
          { key: `up:${p.name}`, value: w.up, dp: 0, of: w.n, says: `went up higher more rose slower longer improved${pre}` },
          { key: `level:${p.name}`, value: w.level, dp: 0, of: w.n, says: `stayed the same${pre}` },
        );
      }
    out.push({ key: "n", value: N, dp: 0, says: `${who(g, 2)} in all` });
    for (const p of P) {
      const [a, b] = [p.mids[0], p.mids.at(-1)];
      if (a === null || a === undefined || b === null || b === undefined) continue;
      out.push({ key: `gap:${p.name}`, value: Math.abs(b - a), dp, unit: u, says: `difference gap more less by ${p.name}` });
      if (a > 0)
        out.push({
          key: `pct:${p.name}`,
          value: Math.abs(b / a - 1) * 100,
          dp: 0,
          unit: "%",
          says: `${b < a ? "lower less cut fell" : "higher more rose"} ${p.name}`,
        });
    }
    if (P.length > 1)
      P.forEach((p) => out.push({ key: `n:${p.name}`, value: new Set(p.ones.map((o) => o.k)).size, dp: 0, says: `${who(g, 2)} in ${p.name}` }));
    return out;
  },
  draw,
  tile(s, g) {
    const P = panels(g),
      A = ats(g),
      H = s.tall ?? s.w * 0.75,
      pad = 10;
    s.h = H;
    if (!P.length || A.length < 2) return;
    const [lo, hi] = reach(g, P),
      y = axisOf(g, lo, hi, H - pad, pad).at,
      gap = P.length > 1 ? 14 : 0,
      pw = (s.w - 2 * pad - gap * (P.length - 1)) / P.length,
      X = set<number[]>(g, "xs", []),
      V = g.val("who"),
      marks: { x: number; y: number; k: number; shade: "soft" | "strong" }[] = [];
    P.forEach((p, c) => {
      const x0 = pad + c * (pw + gap),
        lines = asLines(g),
        slot = pw / A.length,
        xs = A.map((_, k) =>
          lines
            ? X.length === A.length
              ? x0 + ((X[k]! - X[0]!) / (X.at(-1)! - X[0]! || 1)) * pw
              : x0 + (k / (A.length - 1)) * pw
            : x0 + slot * (k + 0.5),
        );
      if (lines) {
        fine(
          s,
          "marks",
          "soft",
          lives(p, A.length)
            .slice(0, 60)
            .map((l) => l.pts.flatMap((v, k) => (v === null ? [] : [`${r1(xs[k]!)} ${r1(y(v))}`])))
            .filter((q) => q.length > 1)
            .map((q) => `M${q.join("L")}`)
            .join(""),
          0.9,
        );
        const m = p.mids.flatMap((v, k) => (v === null ? [] : [[xs[k]!, y(v)] as [number, number]]));
        fine(s, "finding>finding", "strong", `M${m.map((q) => q.map(r1).join(" ")).join("L")}`, 3);
        s.marks("finding", "strong", m, 3.6, { halo: true, sole: true });
        m.forEach(([x, py]) => marks.push({ x, y: py, k: 0, shade: "strong" }));
      } else
        A.forEach((_, a) => {
          const r = Math.max(1.4, Math.min(3, slot / 14)),
            S = swarm(
              p.ones.filter((o) => o.at === a).map((o) => ({ v: o.v, k: V.indexOf(o.k) })),
              y,
              r,
              slot * 0.4,
            );
          const shade = a === 0 && A.length === 2 ? "strong" : "soft";
          s.marks(
            "marks",
            shade,
            S.map((q) => [xs[a]! + q.x, q.y]),
            r,
            { halo: false },
          );
          S.forEach((q) => marks.push({ x: xs[a]! + q.x, y: q.y, k: Math.max(0, q.k), shade }));
          const v = p.mids[a];
          if (v !== null && v !== undefined)
            fine(s, "finding>guides", "ink", `M${r1(xs[a]! - slot * 0.4)} ${r1(y(v))}H${r1(xs[a]! + slot * 0.4)}`, 2);
        });
    });
    answers(s, people, g, marks);
  },
  count(g, brief) {
    const n = new Set(onesOf(g).map((o) => o.k)).size,
      w = who(g, n),
      of = set<string>(g, "of", "");
    if (brief) {
      const W = two(g) ? panels(g).map((p) => ways(p, 2)) : [],
        up = W.some((q) => q.way > 0),
        grey = W.some((q) => (q.way > 0 ? q.up : q.down) < q.n) && !W.some((q) => q.way !== W[0]!.way);
      return `${number(n)} ${w} and their ${midSaid(g)}${asLines(g) ? "" : "s"}${grey ? `; grey didn\u2019t ${up ? "rise" : "fall"}` : ""}.`;
    }
    if (!asLines(g))
      return `${number(n)} ${w}, one dot each${of ? `, at their own ${of}` : ""}. The line across a column is ${of ? "the" : "its"} ${midSaid(g)}${of ? " of those" : ""}.`;
    return `${number(n)} ${w}, one thin line each${of ? `, through their own ${of}s` : ""}. ${panels(g).length > 1 ? `The thick lines are each group\u2019s ${midSaid(g)}` : `The thick line is the ${midSaid(g)} of them all`}.`;
  },
  speak(g) {
    const A = ats(g);
    return panels(g)
      .map((p) => {
        const w = two(g) ? ways(p, 2) : null;
        return `${p.name ? `${p.name}: ` : ""}${p.mids.flatMap((v, k) => (v === null ? [] : [`${A[k]} ${avg(g, v)}`])).join(", ")}${w ? `; ${w.up} went up, ${w.down} went down${w.level ? ` and ${w.level} stayed level` : ""}` : ""}.`;
      })
      .join(" ");
  },
  table(g): Sheet {
    const A = ats(g),
      P = panels(g),
      by = P.length > 1 || !!P[0]?.name,
      s2 = (n: number, v: (string | number)[]) => v.map(String);
    const rows = P.flatMap((p) => {
      const col = A.map((_, a) => p.ones.filter((o) => o.at === a).map((o) => o.v)),
        pre = by ? [p.name] : [];
      return [
        [cap(midSaid(g)), ...pre, ...col.map((v) => (v.length ? avg(g, (mid(g) === "median" ? median : mean)(v)) : ""))],
        ["Lowest", ...pre, ...col.map((v) => (v.length ? one1(g, Math.min(...v)) : ""))],
        ["Highest", ...pre, ...col.map((v) => (v.length ? one1(g, Math.max(...v)) : ""))],
        s2(0, [cap(who(g, 2)), ...pre, ...col.map((v) => number(v.length))]),
        ...(two(g)
          ? (() => {
              const w = ways(p, 2);
              return [
                ["Went up", ...pre, number(w.up), ""],
                ["Went down", ...pre, number(w.down), ""],
                ...(w.level ? [["Stayed level", ...pre, number(w.level), ""]] : []),
              ];
            })()
          : []),
      ];
    });
    return { heads: [g.name("v"), ...(by ? [g.name("by")] : []), ...A], rows };
  },
  press(g, k) {
    const O = onesOf(g),
      id = g.val("who")[k],
      A = ats(g),
      mine = O.filter((o) => o.k === id && (!g.col("by") || g.col("by")!.levels![o.by] === word(g, "by", k))),
      v = g.val("v")[k];
    return {
      title: `One ${who(g, 1)}`,
      rows: asLines(g)
        ? mine.sort((a, b) => a.at - b.at).map((o) => ({ shade: "soft" as const, text: `${A[o.at]}: ${one1(g, o.v)}` }))
        : [
            { shade: "soft" as const, text: v === null || v === undefined ? "" : one1(g, v) },
            { text: [word(g, "by", k), word(g, "at", k)].filter(Boolean).join(", ") },
          ],
    };
  },
  own(g) {
    const P = panels(g),
      A = ats(g),
      p = P[0];
    if (!p) return "Nobody to compare";
    if (P.length === 1 && two(g)) {
      const w = ways(p, 2);
      return `${w.way >= 0 ? w.up : w.down} of ${w.n} ${who(g, 2)} went ${w.way >= 0 ? "up" : "down"}`;
    }
    if (P.length === 1) {
      const v = p.mids.map((q) => q ?? NaN),
        hi = v.indexOf(Math.max(...v.filter((q) => !Number.isNaN(q))));
      const t = `The ${midSaid(g)} was highest at ${avg(g, v[hi]!)}, for ${low(A[hi]!)}`;
      return t.split(" ").length <= 12 && !/\d/.test(A[hi]!) ? t : `The highest ${midSaid(g)} was ${avg(g, v[hi]!)}`;
    }
    return `The ${midSaid(g)}s ran from ${avg(g, Math.min(...P.flatMap((q) => q.mids.map((v) => v ?? Infinity))))} to ${avg(g, Math.max(...P.flatMap((q) => q.mids.map((v) => v ?? -Infinity))))}`;
  },
  means(g, a) {
    const P = panels(g),
      t = a.title ?? titleOf(g),
      n = new Set(onesOf(g).map((o) => o.k)).size;
    if (n < 5) return [{ rule: "M7", what: "fewer than five people" }];
    if (two(g) && !doubts(t)) {
      const w = P.map((p) => ways(p, 2));
      if (
        new RegExp(`\\b(?:every|all|each)\\b(?: of the| the)?(?: \\d+)? (?:${who(g, 1)}|${who(g, 2)}|one)\\b`, "i").test(t) &&
        w.some((q) => (q.way > 0 ? q.up : q.down) < q.n)
      )
        return [
          {
            rule: "M11",
            what: `the title says every ${who(g, 1)} and ${w.map((q) => q.n - (q.way > 0 ? q.up : q.down)).join(" and ")} went another way`,
          },
        ];
    }
    return [];
  },
};

const textOf = (m: Material): string => m.sentences.map((s) => s.text).join("\n");
const NUMS = new WeakMap<Material, Set<string>>();
/** Every number the write-up gives, as it writes it. */
const numbersIn = (m: Material): Set<string> => {
  const had = NUMS.get(m);
  if (had) return had;
  const out = new Set<string>();
  for (const s of m.sentences) for (const q of s.text.matchAll(/(?<![\w.])\d[\d,]*(?:\.\d+)?/g)) out.add(q[0].replace(/,/g, ""));
  NUMS.set(m, out);
  return out;
};
const givenBack = (v: number, nums: Set<string>, _t: Table): boolean =>
  Number.isFinite(v) && [2, 1, 3, 0].some((d) => (d > 0 || Math.abs(v) >= 100) && nums.has(v.toFixed(d)));
/** "recall now (/30)" and "recall later (/30)", "A_time" and "B_time": one thing measured twice, by its headings. */
function alikeHeads(a: string, b: string): boolean {
  const w = (s: string) =>
      s
        .replace(/([a-z])([A-Z])/g, "$1 $2")
        .toLowerCase()
        .split(/[^a-z0-9%]+/)
        .filter(Boolean),
    A = w(a),
    B = w(b);
  const own = A.flatMap((q, k) => (q !== B[k] ? [q, B[k]!] : []));
  /* "A" and "B" tell a reader nothing, and the picture would have no other names. */ return (
    A.length === B.length && own.length === 2 && own.every((q) => q.length > 1 || (/\d/.test(q) && A.length > 1))
  );
}
