import {
  answers,
  cap,
  EDGE,
  fine,
  finish,
  fitRows,
  footAxis,
  groups,
  has,
  kept,
  LEAD,
  leftAxis,
  low,
  made,
  nice,
  number,
  numbers,
  plainScale,
  r1,
  say,
  scale,
  set,
  squash,
  tickSize,
  ticks,
  titleOf,
  under,
  word,
} from "./kit";
import { Graph as Graph1 } from "@/components/graphs/draw/scene";
import { timesOff } from "../gates";
import type { Box } from "@/components/graphs/draw/place";
import type { Col } from "../table";
import type { Fault, Form, Graph, Mark, Offer, Scene, Shade, Table, Told, Vouched } from "./types";

/**
 * The energy at each stage of a reaction: a short level for every stage at its own height, dashes from one to the next, and a path for each way of doing it. All the paths
 * start at one end and finish at the other, however many stages each has. What a path has to climb is marked: from its lowest stage before the peak up to the peak, since a
 * reaction that first falls into a dip has the dip to climb out of as well. On a phone the paths run down the page, a row for each stage.
 */
type Stage = { i: number; k: number; name: string; v: number };
type Path = { k: number; name: string; at: Stage[]; /** The steepest climb: from which stage to which. */ lo: Stage; hi: Stage; climb: number };
const ENERGY = /\b(?:energy|energies|enthalp\w*|gibbs|free energy|potential|\u0394?[GHE])\b/i,
  UNIT = /^(?:kJ|kcal|J|cal)(?:\/mol| ?mol(?:-1|\u207b\u00b9)|\u00b7mol\S*)?$|^(?:eV|meV|hartree|Eh|cm-1|cm\u207b\u00b9)$/i,
  /** What only somebody who worked out a path of energies writes. A food test burns "dairy products" and has a reaction too. */ REACT =
    /\b(?:transition states?|ts ?\d+|activation|barriers?|(?:reaction|folding|energy) (?:profile|coordinate|path\w*|diagram)|energy landscape|saddle points?)\b/i,
  /** A stage nobody has but a path: its top, a halt on the way, or, of a short one, both its ends by name. */ PEAK =
    /\btransition\b|^ts\b|\bts ?\d|\bsaddle\b|\bintermediates?\b|\bactivated\b|\u2021/i,
  ENDS = [/^(?:reactants?|reagents?|substrates?|starting materials?|initial state)\b/i, /^(?:products?|final state)\b/i];
const isPath = (N: readonly string[]): boolean => N.some((n) => PEAK.test(n)) || ENDS.every((re) => N.some((n) => re.test(n)));
type Found = { stage: Col; y: Col[]; rows: { i: number; path: string; c: Col }[] };
function find(t: Table, text: string): Found | null {
  if (t.n < 4 || t.n > 60 || t.made || !REACT.test(text)) return null;
  const N = numbers(t, 3);
  let E = N.filter((c) => (c.unit && UNIT.test(c.unit)) || (ENERGY.test(c.name) && /\b(?:kJ|kcal|eV)\b/i.test(`${c.name} ${t.caption ?? ""}`)));
  // Headed by the routes alone, "uncat" and "cat": the names down the side say what they are, from the reactants over a top to the products, and the write-up in what they are counted.
  if (!E.length && /\b(?:kJ|kcal|eV)\b/i.test(text) && N.length && N.length < 5 && N.every((c) => !c.unit)) {
    const down = t.cols.find((c) => !c.made && !c.num && [...ENDS, PEAK].every((re) => c.raw.some((r) => re.test(squash(r ?? "")))));
    if (down) E = N;
  }
  if (!E.length) return null;
  const words = t.cols.filter((c) => !c.made && !c.num && c.raw.some((r) => /[a-z]/i.test(r ?? ""))),
    stage = words.find((c) => /\b(?:stages?|species|structures?|states?|steps?|points?|geometry|label|name)\b/i.test(c.name)) ?? words[0];
  if (!stage || !isPath(stage.raw.map((r) => squash(r ?? "")))) return null;
  const route = words.find((c) => c !== stage && new Set(c.raw.filter(Boolean)).size <= 4 && new Set(c.raw.filter(Boolean)).size > 1),
    all = kept(t),
    rows: Found["rows"] = [];
  if (E.length > 1) {
    if (E.length > 4 || route || new Set(E.map((c) => c.unit ?? "")).size > 1) return null;
    for (const c of E)
      for (const i of all) if (has(c, i)) rows.push({ i, path: cap(squash((c.say ?? c.name).replace(/\([^)]*\)/g, " ").replace(/_/g, " "))), c });
  } else {
    // A row with a name and no number is a heading over the stages under it.
    let over = "";
    for (const i of all) {
      const w = squash(stage.raw[i] ?? "");
      if (!has(E[0]!, i)) {
        if (w) over = w;
        continue;
      }
      rows.push({ i, path: route ? squash(route.raw[i] ?? "") : over, c: E[0]! });
    }
  }
  const P = [...new Set(rows.map((r) => r.path))];
  if (P.length > 4 || (P.length > 1 && P.some((p) => !p)) || P.some((p) => rows.filter((r) => r.path === p).length < 3)) return null;
  // Every path has something to climb and somewhere to go after it.
  if (
    P.some((p) => {
      const V = rows.filter((r) => r.path === p).map((r) => r.c.num![r.i]!),
        top = V.indexOf(Math.max(...V));
      return top === 0 || top === V.length - 1;
    })
  )
    return null;
  return { stage, y: E, rows };
}
/** "Wild type energy" and "Mutant energy" are the wild type and the mutant: a word every one of them ends or starts with is the measure's. */
function plainNames(N: string[]): string[] {
  const W = N.map((n) => n.split(" "));
  for (const at of [0, -1])
    while (
      W.every((w) => w.length > 1 && w.at(at)!.toLowerCase() === W[0]!.at(at)!.toLowerCase() && /energ|enthalp|gibbs|relative|free/i.test(w.at(at)!))
    )
      for (const w of W) w.splice(at, 1);
  return W.map((w) => cap(w.join(" ")));
}
function pathsOf(g: Graph): Path[] {
  const Y = g.val("y"),
    K = g.col("name")?.v,
    L = g.col("name")?.levels ?? [""];
  return L.flatMap((name, k) => {
    const at = Y.flatMap((v, i) => (v === null || (K && K[i] !== k) ? [] : [{ i, k, name: word(g, "stage", i), v }]));
    if (at.length < 2) return [];
    let lo = at[0]!,
      best = { lo: at[0]!, hi: at[1]!, climb: at[1]!.v - at[0]!.v };
    for (const s of at) {
      if (s.v - lo.v > best.climb) best = { lo, hi: s, climb: s.v - lo.v };
      if (s.v < lo.v) lo = s;
    }
    return [{ k, name, at, ...best }];
  });
}
const WITHOUT = /\b(?:without|no|un[a-z]+ed|none|bare|absence)\b/i,
  content = (s: string) =>
    s
      .toLowerCase()
      .match(/[a-z]{4,}/g)
      ?.filter((w) => !/^(?:with|without|route|path|pathway|reaction|energy|barrier)$/.test(w)) ?? [];
/** The path the title is about: the one it names, and of a pair told apart by "with" and "without" the one with, unless it says without. */
function leadOf(g: Graph, P = pathsOf(g)): number {
  if (P.length < 2) return P[0]?.k ?? -1;
  const t = titleOf(g),
    strong = P.filter((p) => (g.r.strongs ?? []).includes(p.name)),
    T = t.toLowerCase(),
    /* "L16A protein" beside "normal protein" is told apart by L16A. */ tokens = (p: Path): string[] =>
      p.name.toLowerCase().match(/[a-z0-9]{3,}/g) ?? [],
    own = (p: Path) =>
      tokens(p).filter((w) => !/^(?:with|without)$/.test(w) && !P.some((q) => q !== p && tokens(q).includes(w)) && new RegExp(`\\b${w}\\b`).test(T))
        .length,
    n = P.map((p) => ({ p, n: content(p.name).filter((w) => T.includes(w.slice(0, 6))).length + own(p), out: WITHOUT.test(p.name) })),
    top = Math.max(...n.map((q) => q.n)),
    best = n.filter((q) => q.n === top && top > 0);
  if (n.some((q) => q.out) && n.some((q) => !q.out && q.n) && !WITHOUT.test(t)) return n.filter((q) => !q.out).sort((a, b) => b.n - a.n)[0]!.p.k;
  return best.length === 1 ? best[0]!.p.k : strong.length === 1 ? strong[0]!.k : P.reduce((a, p) => (p.climb < a.climb ? p : a)).k;
}
const unitOf = (g: Graph) => g.col("y")?.unit,
  dpOf = (g: Graph) => g.col("y")?.dp ?? 0,
  val = (g: Graph, v: number, u = true) => say(v, dpOf(g), u ? unitOf(g) : undefined);
function build(t: Table, f: Found, told: Told, text: string) {
  const P = [...new Set(f.rows.map((r) => r.path))],
    said = plainNames(P),
    c = f.y[0]!;
  return finish(
    levels,
    {
      t,
      data: {
        rows: f.rows.length,
        cols: [
          ...(P.length > 1
            ? [
                groups(
                  "name",
                  f.rows.map((r) => (P.length > 1 ? said[P.indexOf(r.path)]! : "")),
                  said,
                ),
              ]
            : []),
          groups(
            "stage",
            f.rows.map((r) => squash(f.stage.raw[r.i] ?? "")),
          ),
          made(
            "y",
            f.rows.map((r) => r.c.num![r.i]!),
            Math.max(...f.y.map((q) => q.dp)),
            c.unit,
          ),
        ],
      },
      names: {
        ...(P.length > 1 ? { name: "Route" } : {}),
        stage: "Stage",
        y:
          f.y.length > 1
            ? cap(squash(told.measure?.replace(/,\s*[^,]{1,12}$/, "") || "Energy"))
            : cap(squash((c.say ?? c.name).replace(/\([^)]*\)/g, " ").replace(/_/g, " "))),
        row: "stage",
        rows: "stages",
      },
      y: ["y"],
    },
    told,
    text,
  );
}

/* ---------------- drawing ---------------- */

/** "TS1 (proton transfer)" is TS1 on the drawing: what it stands for is behind a press, and in the table. */
const brief1 = (n: string) => squash(n.replace(/\s*\([^)]*\)/g, " ")) || n;
/** Whether a line from one point to another passes within two pixels of a box. */
function meets(x1: number, y1: number, x2: number, y2: number, b: Box): boolean {
  let a = 0,
    z = 1;
  for (const [p, d, lo, hi] of [
    [x1, x2 - x1, b.x - 2, b.x + b.w + 2],
    [y1, y2 - y1, b.y, b.y + b.h],
  ] as const) {
    if (!d) {
      if (p < lo || p > hi) return false;
      continue;
    }
    const u = (lo - p) / d,
      v = (hi - p) / d;
    a = Math.max(a, Math.min(u, v));
    z = Math.min(z, Math.max(u, v));
  }
  return a <= z;
}
const forIt = (n: string) => (low1(n) !== n ? low1(n) : `for ${low(n)}`);
const low1 = (n: string) => (/^(?:In|With|Without|On|By|No)\b/.test(n) ? low(n) : n);
const dash = "gx-run gx-gap",
  shadeOf = (on: boolean): Exclude<Shade, "ink"> => (on ? "strong" : "soft");
/** Where each stage stands along the way, from 0 to 1: the ends in line, and a stage of a shorter path never over one of the longest. */
function along(P: Path[]): Map<number, number> {
  const L = P.reduce((a, p) => (p.at.length > a.at.length ? p : a)),
    n = L.at.length - 1,
    out = new Map<number, number>();
  L.at.forEach((s, i) => out.set(s.i, i / n));
  const used = [...out.values()];
  // Paths of as many stages stand a little apart between their ends, so that one peak isn't under the other.
  const twins = P.filter((p) => p.at.length === L.at.length);
  if (twins.length > 1)
    twins.forEach((p, j) => p.at.forEach((s, i) => out.set(s.i, i && i < n ? (i + 0.46 * (j / (twins.length - 1) - 0.5)) / n : i / n)));
  for (const p of P.filter((q) => q !== L && q.at.length !== L.at.length)) {
    const m = p.at.length - 1;
    p.at.forEach((s, i) => {
      let x = i / m;
      if (i && i < m) {
        // Its peak stands beside the other's peak, half a step on, so that the two climbs are side by side.
        const peak = p.hi === s ? out.get(L.hi.i)! : x,
          free = Array.from({ length: n }, (_, k) => (k + 0.5) / n).filter((v) => used.every((u) => Math.abs(u - v) > 0.3 / n));
        x = free.length ? free.reduce((a, v) => (Math.abs(v - peak - 0.01) < Math.abs(a - peak - 0.01) ? v : a)) : x;
        used.push(x);
      }
      out.set(s.i, x);
    });
  }
  return out;
}
function draw(s: Scene, g: Graph): void {
  const P = pathsOf(g),
    lead = leadOf(g, P);
  if (!P.length) {
    s.h = 60;
    return;
  }
  const V = P.flatMap((p) => p.at.map((q) => q.v)),
    z = tickSize(s),
    marks: Mark[] = [],
    order = [...P].sort((a, b) => Number(a.k === lead) - Number(b.k === lead)),
    name = g.headed(g.name("y"), unitOf(g));
  if (s.phone) {
    // Down the page: a row for each stage, its level at its energy, and each path under its own name.
    const left = 122,
      A = plainScale(Math.min(...V), Math.max(...V), left + 6, s.w - EDGE - 34, { zero: true, n: 3 });
    let y = 8;
    const top = 8;
    for (const p of [...order].reverse()) {
      const on = p.k === lead,
        sh = shadeOf(on);
      if (P.length > 1) {
        s.write(on ? "finding" : "groups", [{ text: p.name, weight: "b" as const, row: true }], 0, y);
        const c = [
            { text: number(p.climb, dpOf(g)), size: on ? 21 : s.tag, weight: on ? ("f" as const) : ("b" as const) },
            { text: `${unitOf(g) ?? ""} to climb`.trim() },
          ],
          q = s.size([c[0]!]);
        s.write(on ? "finding>guides" : "groups>guides", [c[0]!], s.w - EDGE - s.size([c[1]!]).w - 5, y - (on ? 6 : 0), "end");
        s.write(on ? "finding>guides" : "groups>guides", [c[1]!], s.w - EDGE, y, "end");
        y += Math.max(q.h, 20) + 8;
      }
      let was: [number, number] | null = null;
      for (const q of p.at) {
        const L = fitRows(s, brief1(q.name), left - 10, "r", 4),
          h = Math.max(32, L.length * s.tag * 1.24 + 8),
          cy = y + h / 2,
          x = A.at(q.v);
        s.write(
          on ? "finding" : "groups",
          L.map((text) => ({ text, row: true })),
          0,
          cy - (L.length * s.tag * 1.24) / 2,
        );
        if (was) s.line(on ? "finding" : "marks", `M${r1(was[0])} ${r1(was[1] + 9)}L${r1(x)} ${r1(cy - 9)}`, `${dash} gx-s-${sh}`);
        s.line(on ? "finding" : "marks", `M${r1(x)} ${r1(cy - 9)}V${r1(cy + 9)}`, `gx-run gx-span gx-s-${sh}`);
        const end = q === p.hi || q === p.lo;
        s.write(
          on ? "finding>marks" : "groups>marks",
          [{ text: val(g, q.v, false), weight: end ? ("b" as const) : ("r" as const) }],
          x + 7,
          cy - s.tag * 0.62,
          "start",
          { halo: true },
        );
        marks.push({ x, y: cy, k: q.i, shade: sh });
        was = [x, cy];
        y += h;
      }
      y += 16;
    }
    const foot = y - 8;
    s.line("ground", A.ticks.map((t) => `M${r1(A.at(t.v))} ${top + 26}V${r1(foot)}`).join(""), "gx-grid");
    s.h = footAxis(s, A.at, A.ticks, foot, left, s.w - EDGE, name, {});
  } else {
    const [L, H] = nice(Math.min(0, ...V), Math.max(...V), 5),
      T = ticks(L, H, 5),
      left = Math.ceil(Math.max(...T.map((t) => s.m(t.text, z, "r")))) + 16,
      over = z * 1.24 + 14,
      top = over + 34,
      foot = top + 330,
      y = scale(L, H, foot, top),
      X0 = along(P),
      n = Math.max(...P.map((p) => p.at.length)) - 1,
      slot = (s.w - EDGE - left - 20) / (n + 0.86),
      half = Math.min(24, slot * 0.24),
      x = (q: Stage) => left + 10 + slot * (0.43 + X0.get(q.i)! * n),
      bold = "gx-run gx-span";
    leftAxis(s, y, T, left, s.w - EDGE, name, 0, { grid: true });
    const lines: [number, number, number, number][] = [],
      clear = (b: Box) =>
        !lines.some(([x1, y1, x2, y2]) => meets(x1, y1, x2, y2, b)) &&
        !s.room.held.some((h) => h.kind !== "line" && b.x + b.w > h.x - 1 && b.x < h.x + h.w + 1 && b.y < h.y + h.h && b.y + b.h > h.y);
    for (const p of order) {
      const on = p.k === lead,
        sh = shadeOf(on),
        lay = on ? ("finding" as const) : ("marks" as const);
      p.at.forEach((q, i) => {
        const to = p.at[i + 1];
        if (to) s.line(lay, `M${r1(x(q) + half)} ${r1(y(q.v))}L${r1(x(to) - half)} ${r1(y(to.v))}`, `${dash} gx-s-${sh}`);
        s.line(lay, `M${r1(x(q) - half)} ${r1(y(q.v))}H${r1(x(q) + half)}`, `${bold} gx-s-${sh}`);
        if (to) lines.push([x(q) + half, y(q.v), x(to) - half, y(to.v)]);
        s.room.hold({ x: x(q) - half, y: y(q.v) - 3, w: 2 * half, h: 6 }, "mark");
        marks.push({ x: x(q), y: y(q.v), k: q.i, shade: sh });
      });
    }
    // The climb: level with the lowest stage before it, and up to the peak.
    const arrows = [...order].reverse().map((p) => {
      const /* Two peaks side by side: the arrows stand on their far sides, so that each has room for its words. */ mate = P.find(
          (q) => q !== p && Math.abs(x(q.hi) - x(p.hi)) < 130,
        ),
        side = mate ? Math.sign(x(p.hi) - x(mate.hi)) || (p.k === lead ? -1 : 1) : 0,
        cx = x(p.hi) + side * (half - 1),
        a = y(p.lo.v),
        b = y(p.hi.v) + 3;
      fine(s, "guides", "ink", `M${r1(x(p.lo) + half)} ${r1(a)}H${r1(cx + 5)}`, 1.2);
      fine(s, "guides", "ink", `M${r1(cx)} ${r1(a)}V${r1(b)}M${r1(cx - 4)} ${r1(b + 7)}L${r1(cx)} ${r1(b)}L${r1(cx + 4)} ${r1(b + 7)}`, 1.2);
      lines.push([x(p.lo) + half, a, cx + 5, a], [cx, a, cx, b]);
      return { p, cx, a, b, side: side || 1 };
    });
    let keyed = 0;
    for (const { p, cx, a, b, side } of arrows) {
      const on = p.k === lead,
        num = { text: number(p.climb, dpOf(g)), size: on ? 25 : s.tag + 2, weight: on ? ("f" as const) : ("b" as const) },
        lay = on ? "finding>guides" : "groups>guides",
        tries = (P.length > 1 ? [118, 70] : [60]).map((m) => [
          num,
          ...(P.length > 1 ? fitRows(s, p.name, m, "b", 3).map((text) => ({ text, weight: "b" as const })) : [{ text: "to climb" }]),
        ]),
        mid = (a + b) / 2;
      const spot = tries
        .flatMap((L) => {
          const q = s.size(L);
          return [1, -1].flatMap((d) =>
            Array.from({ length: Math.max(1, Math.floor((a - b - q.h) / 6)) }, (_, k) => ({
              L,
              box: { x: d * (P.length > 1 ? 1 : side) > 0 ? cx + 7 : cx - 7 - q.w, y: b + 4 + k * 6, w: q.w, h: q.h },
              bad: (d < 0 ? 30 : 0) + Math.abs(b + 4 + k * 6 + q.h / 2 - mid) + (L.length > 3 ? 20 : 0),
            })),
          );
        })
        .filter((c) => c.box.y + c.box.h < a - 2 && clear(c.box))
        .sort((c, d) => c.bad - d.bad)[0];
      // With no room beside its arrow, a path's name and its climb stand over the peak of it that is furthest from every other path's levels.
      const over1 = [{ text: p.name, weight: "b" as const, row: true }, { text: `${val(g, p.climb, false)} to climb` }],
        q1 = s.size(over1),
        named = (q: Stage) => s.tag * LEAD * (1 + fitRows(s, brief1(q.name), 76, "r", 4).length),
        alone = (q: Stage) =>
          Math.min(
            300,
            ...P.filter((r) => r !== p).flatMap((r) =>
              r.at.map((o) => Math.hypot(x(o) - x(q), y(o.v) - named(q) / 2 - (y(q.v) - named(q) - q1.h / 2))),
            ),
          ),
        up1 = p.at
          .filter((q, i) => i > 0 && i < p.at.length - 1 && q.v >= p.at[i - 1]!.v && q.v >= p.at[i + 1]!.v)
          .map((q) => ({ far: alone(q), x: x(q) - q1.w / 2, y: y(q.v) - 10 - named(q) - q1.h, w: q1.w, h: q1.h }))
          .filter((c) => c.far > 60 + q1.w / 2 && c.y > 14 && c.x > 0 && c.x + c.w < s.w && clear(c))
          .sort((c, d) => d.far - c.far)[0];
      if (spot) s.write(lay, spot.L, spot.box.x, spot.box.y, "start", { halo: true });
      else if (P.length > 1 && up1) s.write(lay, over1, up1.x + up1.w / 2, up1.y, "middle", { halo: true });
      else {
        // No room beside its arrow: a line over the drawing, at the right.
        const w = [{ text: P.length > 1 ? low1(p.name) : "to climb", weight: P.length > 1 ? ("b" as const) : ("r" as const) }],
          q = s.size([num]),
          at = keyed;
        s.write(lay, w, s.w - EDGE, at + q.h - s.tag * 1.3, "end");
        s.write(lay, [num], s.w - EDGE - s.size(w).w - 7, at, "end");
        keyed += Math.max(q.h, s.tag * LEAD) + 2;
      }
    }
    // Every stage by name and number: over a peak, under a dip, and one name where two paths stand on one level.
    const done: { x: number; v: number }[] = [];
    for (const p of [...order].reverse())
      [...p.at]
        .sort((a, b) => Number(b === p.hi || b === p.lo) - Number(a === p.hi || a === p.lo))
        .forEach((q) => {
          if (done.some((d) => Math.abs(d.x - x(q)) < 1 && Math.abs(y(d.v) - y(q.v)) < 6)) return;
          done.push({ x: x(q), v: q.v });
          const i = p.at.indexOf(q),
            twin = P.flatMap((r) => r.at)
              .filter((r) => Math.abs(x(r) - x(q)) < 1 && Math.abs(y(r.v) - y(q.v)) < 6)
              .sort((a, b) => a.name.length - b.name.length)[0]!,
            on = p.k === lead && (q === p.hi || q === p.lo),
            up = q.v > (p.at[i - 1]?.v ?? q.v) && q.v >= (p.at[i + 1]?.v ?? q.v) && i > 0 && i < p.at.length - 1,
            weight = on ? ("b" as const) : ("r" as const),
            v = { text: val(g, q.v, false), weight: "b" as const };
          const widest =
              Math.max(
                ...brief1(twin.name)
                  .split(" ")
                  .map((w) => s.m(w, s.tag, weight)),
              ) + 3,
            spot = [Math.max(widest, 76, slot - 4), Math.max(widest, 74), 0]
              .flatMap((m, t) => {
                const L = [...(m ? fitRows(s, brief1(twin.name), m, weight, 4) : []).map((text) => ({ text, weight, row: true })), v],
                  z1 = s.size(L);
                return [0, 1].flatMap((flip) =>
                  [0, 10, -10, 20, -20, 32, -32, 46, -46].flatMap((dx) =>
                    [0, 8, 18, 30].map((dy) => {
                      const over1 = up !== !!flip,
                        bx = Math.max(0, Math.min(s.w - z1.w, x(q) - z1.w / 2 + dx));
                      return {
                        L,
                        w: z1.w,
                        box: { x: bx, y: over1 ? y(q.v) - 5 - dy - z1.h : y(q.v) + 5 + dy, w: z1.w, h: z1.h },
                        bad: flip * 25 + Math.abs(dx) + dy * 1.6 + (m ? t * 6 : 90),
                      };
                    }),
                  ),
                );
              })
              .filter((c) => c.box.y > 18 && clear(c.box))
              .sort((a, b) => a.bad - b.bad)[0];
          if (spot) s.write(p.k === lead ? "finding>marks" : "groups>marks", spot.L, spot.box.x + spot.w / 2, spot.box.y, "middle", { halo: true });
        });
    s.h = Math.max(foot + 8, ...s.room.held.map((h) => h.y + h.h)) + 4;
  }
  under(s, "The climb is from the lowest stage before the peak.", true);
  answers(
    s,
    levels,
    g,
    marks,
    marks.filter((m) => m.shade === "strong").map((m) => m.k),
  );
}

/* ---------------- words ---------------- */

const LESS = /\b(?:lower(?:ed|s|ing)?|cut|cuts|reduc\w+|less|smaller|drop(?:ped|s)?|fell|eas(?:ier|ed)|halv\w+|short(?:er|ened))\b/i,
  MORE = /\b(?:rais\w+|higher|increas\w+|more|larger|bigger|steeper|harder)\b/i,
  WHAT = /\b(?:barriers?|activation|climb|hill|peak|energy (?:needed|required))\b/i,
  NOT = /\b(?:not|never|no|n[o'\u2019]t)\b|n['\u2019]t\b/i;
export const levels: Form = {
  id: "levels",
  offers(t, m) {
    const f = find(t, m.wrote ?? m.text);
    return f
      ? [
          {
            form: "levels",
            table: t.id,
            parts: { name: f.stage.name, y: f.y[0]!.name },
            says: `the energy at every stage of ${new Set(f.rows.map((r) => r.path)).size > 1 ? "each route" : "the reaction"}, with what it has to climb`,
          } satisfies Offer,
        ]
      : [];
  },
  fromFile(o, told, m) {
    const t = m.tables.find((q) => q.id === o.table),
      f = t && find(t, m.wrote ?? m.text);
    return t && f ? build(t, f, told, m.wrote ?? m.text) : { miss: "no stages of a reaction with an energy each" };
  },
  /** Two of the heights were copied, and the table has every stage they stand between. */
  fromCopied(p, paper) {
    const cells = p.rows.flatMap((r) => r.cells.flatMap((c) => (c ? [c] : [])));
    if (p.kind === "cloud" || p.kind === "dates" || cells.length < 2) return null;
    for (const t of paper.m.tables) {
      const text = paper.m.wrote ?? paper.m.text,
        f = find(t, text);
      if (!f) continue;
      const told: Told = {
          title: p.title,
          strong: p.strong,
          measure: p.measure,
          ...(p.note ? { note: p.note } : {}),
          ...(p.tested ? { tested: p.tested } : {}),
        },
        g = build(t, f, told, text);
      if (!("g" in g) || g.g.recipe.origin === "code") continue;
      const V = [...f.rows.map((r) => r.c.num![r.i]!), ...levels.facts(new Graph1(g.g.recipe, g.g.data!)).map((v) => v.value)];
      if (cells.every((c) => V.some((v) => Math.abs(v - c.v) <= 0.5 * 10 ** -c.dp + 1e-9))) return g;
    }
    return null;
  },
  facts(g) {
    const P = pathsOf(g),
      lead = leadOf(g, P),
      out: Vouched[] = [],
      u = unitOf(g),
      dp = dpOf(g),
      put = (key: string, value: number, says: string, more: Partial<Vouched> = {}) =>
        out.push({ key, value, dp, ...(u ? { unit: u } : {}), says, ...more });
    const O = [...P].sort((a, b) => Number(b.k === lead) - Number(a.k === lead)),
      n = (p: Path) => p.name || "It";
    for (const p of O) {
      put(`climb:${n(p)}`, p.climb, `${n(p)} barrier climb to from`);
      put(`top:${n(p)}`, p.hi.v, `${n(p)} highest peak ${p.hi.name}`);
      put(`end:${n(p)}`, p.at.at(-1)!.v, `${n(p)} ends at ${p.at.at(-1)!.name}`);
    }
    if (O.length > 1) {
      put("gap", Math.abs(O[1]!.climb - O[0]!.climb), "by lower less barrier than difference");
      put("peak", Math.abs(O[1]!.hi.v - O[0]!.hi.v), "by lower less highest than difference");
      const [a, b] = [O[0]!.climb, O[1]!.climb];
      if (Math.min(a, b) > 0) out.push({ key: "times", value: Math.max(a, b) / Math.min(a, b), dp: 1, says: "times half twice barrier" });
    }
    for (const p of O) for (const q of p.at) put(`at:${n(p)}, ${q.name}, ${p.at.indexOf(q) + 1}`, q.v, `${n(p)} ${q.name}`);
    for (const p of O) out.push({ key: `steps:${n(p)}`, value: p.at.length, dp: 0, says: `${n(p)} stages` });
    return out;
  },
  draw,
  tile(s, g) {
    const P = pathsOf(g),
      lead = leadOf(g, P),
      H = s.tall ?? s.w * 0.75,
      marks: Mark[] = [];
    s.h = H;
    if (!P.length) return;
    const V = P.flatMap((p) => p.at.map((q) => q.v)),
      y = scale(Math.min(...V), Math.max(...V), H - 12, 12),
      X0 = along(P),
      n = Math.max(...P.map((p) => p.at.length)) - 1,
      half = Math.min(12, ((s.w - 24) / (n + 1)) * 0.3),
      x = (q: Stage) => 12 + half + X0.get(q.i)! * (s.w - 24 - 2 * half);
    for (const p of [...P].sort((a, b) => Number(a.k === lead) - Number(b.k === lead))) {
      const sh = shadeOf(p.k === lead),
        lay = p.k === lead ? ("finding" as const) : ("marks" as const);
      p.at.forEach((q, i) => {
        const to = p.at[i + 1];
        if (to) s.line(lay, `M${r1(x(q) + half)} ${r1(y(q.v))}L${r1(x(to) - half)} ${r1(y(to.v))}`, `gx-run gx-s-${sh}`);
        s.line(lay, `M${r1(x(q) - half)} ${r1(y(q.v))}H${r1(x(q) + half)}`, `gx-run gx-span gx-s-${sh}`);
        marks.push({ x: x(q), y: y(q.v), k: q.i, shade: sh });
      });
    }
    answers(
      s,
      levels,
      g,
      marks,
      marks.filter((m) => m.shade === "strong").map((m) => m.k),
    );
  },
  key(g) {
    const P = pathsOf(g),
      p = P.find((q) => q.k === leadOf(g, P));
    return p ? [{ shade: "strong", name: p.name || "To climb", text: val(g, p.climb) }] : [];
  },
  count(g, short) {
    return short ? "Each level is a stage, at its energy." : "Each level is a stage, at its energy. Arrows show what there is to climb.";
  },
  speak(g) {
    const P = pathsOf(g);
    return P.length
      ? P.map(
          (p) =>
            `${p.name ? `${p.name}: ` : ""}${p.at.map((q) => `${q.name} ${val(g, q.v, false)}`).join(", ")}. It climbs ${val(g, p.climb)}, from ${low(p.lo.name)} to ${p.hi.name}.`,
        ).join(" ")
      : "No stages are left.";
  },
  table(g) {
    const P = pathsOf(g),
      many = P.length > 1;
    return {
      heads: [...(many ? ["Route"] : []), "Stage", g.headed(g.name("y"), unitOf(g))],
      rows: P.flatMap((p) => [
        ...p.at.map((q) => [...(many ? [p.name] : []), q.name, val(g, q.v, false)]),
        [...(many ? [p.name] : []), "To climb", val(g, p.climb, false)],
      ]),
    };
  },
  press(g, k) {
    const P = pathsOf(g),
      p = P.find((r) => r.at.some((q) => q.i === k)) ?? P[0]!,
      i = Math.max(
        0,
        p.at.findIndex((q) => q.i === k),
      ),
      q = p.at[i]!,
      was = p.at[i - 1];
    return {
      title: q.name || "Stage",
      rows: [
        { shade: shadeOf(p.k === leadOf(g, P)), text: val(g, q.v) },
        ...(was ? [{ text: `${val(g, Math.abs(q.v - was.v))} ${q.v >= was.v ? "up from" : "down from"} ${low(was.name)}` }] : []),
        ...(p.name ? [{ text: p.name }] : []),
      ],
    };
  },
  own(g) {
    // The lower climb first, whichever a title was about: the words can't depend on themselves.
    const [p, ...rest] = [...pathsOf(g)].sort((a, b) => a.climb - b.climb);
    if (!p) return "No stages are left";
    const o = rest.at(-1),
      t = o
        ? `The barrier was ${number(p.climb, dpOf(g))} ${forIt(p.name)} and ${val(g, o.climb)} ${forIt(o.name)}`
        : `The steepest climb is ${val(g, p.climb)}`;
    return t.split(/\s+/).length <= 13 ? t : `The barriers were ${number(p.climb, dpOf(g))} and ${val(g, o!.climb)}`;
  },
  means(g, a): Fault[] {
    const P = pathsOf(g),
      t = a.title ?? titleOf(g),
      bad = (what: string): Fault[] => [{ rule: "M11", what }];
    if (!P.length) return [{ rule: "M7", what: "no path has two stages" }];
    if (g.r.origin === "code") return t === levels.own(g) ? [] : bad("the energies have changed since this title was worked out");
    const p = P.find((q) => q.k === leadOf(g, P))!,
      o = P.filter((q) => q !== p);
    const off =
      WHAT.test(t) && !NOT.test(t) && o.length
        ? timesOff(
            t,
            p.climb,
            o.map((q) => q.climb),
          ) &&
          timesOff(
            t,
            p.hi.v,
            o.map((q) => q.hi.v),
          )
        : null;
    if (off) return bad(off);
    if (NOT.test(t) || !WHAT.test(t) || !o.length || LESS.test(t) === MORE.test(t)) return [];
    // Of the climbs, or of the highest points: either is what somebody calls the barrier.
    const by = (f: (q: Path) => number) => o.every((q) => (LESS.test(t) ? f(p) < f(q) : f(p) > f(q)));
    return by((q) => q.climb) || by((q) => q.hi.v) ? [] : bad("the title has the barrier going the other way");
  },
};
