import {
  answers,
  cap,
  EDGE,
  finish,
  fitRows,
  groups,
  has,
  kept,
  LEAD,
  low,
  made,
  number,
  numbers,
  r1,
  set,
  squash,
  ticks,
  tickSize,
  titleOf,
  under,
} from "./kit";
import { rx, wrote } from "./cloud-kit";
import { plainName } from "../num";
import type { Col } from "../table";
import type { Line } from "@/components/graphs/draw/scene";
import type { Fault, Form, Graph, Mark, Material, Scene, Table, Told, Vouched } from "./types";

/**
 * One thing read all the way round a circle: how a microphone hears, how a loudspeaker or an aerial throws, how a lamp shines. Nought degrees is at the top and the
 * angle goes clockwise, as somebody turning it would see. The further from the middle, the more. Decibels are given from each line's own reading at the front.
 *
 * On the recipe: `db` that a line is given from its own front, `front` that the write-up speaks of a front and a back, `u` the unit.
 */
type P = { i: number; a: number; v: number };
type Curve = { k: number; name: string; pts: (P | null)[]; at: Map<number, number>; zero: number };
const ANGLE = /\b(?:angles?|azimuth|bearing|direction|degrees?|deg|theta|heading|orientation|rotation|turned)\b/i,
  NOT = /\b(?:crank|phase|hour|torsion|dihedral|knee|elbow|hip|joint|contact|incidence|wind|slope|hue|longitude|cam)\b/i,
  TOPIC =
    /\b(?:polar|directional\w*|directivity|pick-?up pattern|radiation pattern|beam ?width|(?:full|whole|complete) (?:circle|turn)|all (?:the way )?round|round (?:it|the \w+) in|turntable|on-?axis|off-?axis|main lobe|side ?lobes?)\b/i,
  BACK = /\b(?:behind|back|rear|directly behind)\b/i,
  SIDE = /\b(?:sides?|sideways|to the left|to the right)\b/i;
const headOf = (c: Col) => squash(c.name.replace(/[_]+/g, " "));
type Found = { angle: Col; vs: Col[]; by?: Col };
/** What a heading measures, with the part that tells one line from the next taken out: "1kHz_dBFS" is "dBFS". */
const unitIn = (c: Col): string =>
  /\bdB(?:\(?[A-Z]\)?|FS|u|V|i|m|d|SPL)?(?![a-z])/i.exec(headOf(c).replace(/(\d)(k?hz)/gi, "$1 $2"))?.[0] ?? c.unit ?? "";
/** Every angle read more than once: "three shots at each angle", "blew it twice at every place". */
const AGAIN =
  /\b(?:twice|(?:two|three|four|five|six|eight|ten|\d+) (?:times|[a-z]+s))\b[^.;]{0,40}\b(?:at|for|from) (?:each|every) (?:angle|bearing|direction|place|position|point|step|stop|one)\b|\b(?:at|for|from) (?:each|every) (?:angle|bearing|direction|place|position|point|step|stop)\b[^.;]{0,40}\b(?:twice|(?:two|three|four|five|six|eight|ten|\d+) (?:times|[a-z]+s))\b/i;
const RUN = /^(?:run|rep\w*|trial|no\.?|id|index|turn|order)\b/i;
/** Whether a column of numbers is what was set and not what was read: two to six of them, each met at nearly every angle. */
function setting(t: Table, c: Col, angle: Col): boolean {
  const by = new Map<number, Set<number>>(),
    A = new Set<number>();
  for (const i of kept(t)) {
    if (!has(c, i) || !has(angle, i)) continue;
    by.set(c.num![i]!, (by.get(c.num![i]!) ?? new Set()).add(angle.num![i]!));
    A.add(angle.num![i]!);
  }
  return by.size > 1 && by.size <= 6 && [...by.values()].every((s) => s.size >= A.size * 0.7);
}
/** Whether a column only numbers the readings taken at one place: 1, 2 and 3 at every angle, for each line. */
function countsUp(t: Table, c: Col, angle: Col, by?: Col): boolean {
  const at = new Map<string, number[]>();
  for (const i of kept(t)) {
    if (!has(c, i) || !has(angle, i)) continue;
    const k = `${angle.num![i]}|${by ? squash(by.raw[i] ?? "") : ""}`;
    at.set(k, [...(at.get(k) ?? []), c.num![i]!]);
  }
  const L = [...at.values()];
  return (
    L.some((l) => l.length > 1) && L.every((l) => new Set(l).size === l.length && l.every((v) => Number.isInteger(v) && v > 0 && v <= l.length + 1))
  );
}
/** A circle comes back to where it began. Something wound up by turning, a dial or a screw, climbs all the way round and then falls off a cliff, and it is no picture of a circle. */
function closes(t: Table, angle: Col, vs: readonly Col[], by?: Col): boolean {
  return vs.every((c) => {
    const L = new Map<string, Map<number, number>>();
    for (const i of kept(t)) {
      if (!has(c, i) || !has(angle, i)) continue;
      const k = by ? squash(by.raw[i] ?? "") : "";
      L.set(k, (L.get(k) ?? new Map<number, number>()).set(angle.num![i]!, c.num![i]!));
    }
    return [...L.values()].every((M) => {
      const Q = [...M].sort((a, b) => a[0] - b[0]).map((q) => q[1]);
      if (Q.length < 8) return true;
      const step = Math.max(...Q.slice(1).map((v, i) => Math.abs(v - Q[i]!))),
        range = Math.max(...Q) - Math.min(...Q);
      return Math.abs(Q.at(-1)! - Q[0]!) <= Math.max(step * 2, range * 0.4);
    });
  });
}
/** What each line is called where a column of numbers tells them apart: "500 Hz", or "8 kHz" where the write-up says it so. */
function named(by: Col, text: string): (i: number) => string {
  const u = by.unit ?? /\b(hz|khz|mm|cm|m|km|v|w)$/i.exec(headOf(by))?.[1] ?? "";
  return (i) => {
    const v = by.num![i]!,
      k = v / 1000;
    if (/^hz$/i.test(u))
      return v >= 1000 && new RegExp(`(?<![\\d.])${String(k).replace(".", "\\.")}\\s?khz`, "i").test(text)
        ? `${number(k, k % 1 ? 1 : 0)} kHz`
        : `${number(v, 0)} Hz`;
    return u ? `${number(v, by.dp)} ${u}` : `${cap(low(headOf(by)))} ${number(v, by.dp)}`;
  };
}
function find(t: Table, m: Material): Found | null {
  if (t.n < 8 || t.n > 2000 || t.made) return null;
  const C = numbers(t, 6),
    angle = C.find((c) => (ANGLE.test(headOf(c)) || c.unit === "\u00b0") && !NOT.test(headOf(c)));
  if (!angle || !(TOPIC.test(wrote(m)) || /azimuth/i.test(headOf(angle)))) return null;
  const by =
      t.cols.find((c) => !c.num && !c.made && c !== angle && (c.levels?.length ?? 0) > 1 && c.levels!.length <= 6) ??
      // A setting written as a number, "500" and "2000" down a column of hertz, tells one line from the next too: every angle comes round again for each.
      // Where the write-up says that each angle was read three times, 1, 2 and 3 down a column number the readings and are no three lines. A fan's speeds 1, 2 and 3 are.
      C.find((c) => c !== angle && !RUN.test(headOf(c)) && setting(t, c, angle) && !(AGAIN.test(wrote(m)) && countsUp(t, c, angle))),
    A = kept(t)
      .filter((i) => has(angle, i))
      .map((i) => angle.num![i]!),
    D = [...new Set(A)].sort((a, b) => a - b),
    gaps = D.slice(1).map((d, i) => d - D[i]!);
  if (
    D.length < 8 ||
    D[0]! < -180 ||
    D.at(-1)! > 360 ||
    D.at(-1)! - D[0]! < 300 ||
    // One angle missed leaves a gap, and two together leave no circle.
    Math.min(...gaps) > 46 ||
    Math.max(...gaps) > 61 ||
    Math.max(...gaps) > 3.1 * Math.min(...gaps)
  )
    return null;
  const other = C.filter((c) => c !== angle && c !== by && !RUN.test(headOf(c)) && !countsUp(t, c, angle, by));
  if (!other.length) return null;
  const u = unitIn(other[0]!),
    vs = by ? [other[0]!] : other.filter((c) => unitIn(c) === u).slice(0, 5);
  // Two measures of two kinds aren't two lines round one circle.
  if (vs.length > 1 && !u) return null;
  if (!closes(t, angle, vs, by)) return null;
  return { angle, vs, ...(by ? { by } : {}) };
}
/** "250Hz_dBFS" and "1kHz_dBFS" are "250 Hz" and "1 kHz": what they share is the measure. */
function namesFor(vs: Col[]): string[] {
  const W = vs.map((c) =>
      headOf(c)
        .replace(/(\d)\s?(k|M|G)?hz\b/gi, (_, d: string, k = "") => `${d}\u00a0${k.toLowerCase() === "k" ? "k" : k.toUpperCase()}Hz`)
        .split(/\s+/),
    ),
    same = W[0]!.filter((w) => vs.length > 1 && W.every((l) => l.includes(w)));
  return W.map((l, i) => {
    const t = l
      .filter((w) => !same.includes(w))
      .join(" ")
      .replace(/\u00a0/g, " ");
    return cap(plainName(t || headOf(vs[i]!)));
  });
}
const db = (g: Graph) => set(g, "db", false),
  /** A sound is louder or quieter, and what an aerial picks up is stronger or weaker. */ up = (g: Graph) =>
    set(g, "air", false) ? "stronger" : "louder",
  down = (g: Graph) => (set(g, "air", false) ? "weaker" : "quieter"),
  /** How many readings each dot averages, the least and the most of them. */ behind = (g: Graph): [number, number] => {
    const [A, V, K] = [g.val("a"), g.val("v"), g.col("by")?.v],
      n = new Map<string, number>();
    A.forEach((a, i) => {
      if (a !== null && V[i] !== null && V[i] !== undefined) n.set(`${a}|${K?.[i] ?? 0}`, (n.get(`${a}|${K?.[i] ?? 0}`) ?? 0) + 1);
    });
    return [Math.min(...n.values()), Math.max(...n.values())];
  },
  unitOf = (g: Graph) => set(g, "u", ""),
  shown = (g: Graph, v: number, dp = g.col("v")?.dp ?? 1) => {
    const t = number(v, dp),
      u = unitOf(g);
    return !u ? t : /^[%\u00b0]/.test(u) ? `${t}${u}` : `${t} ${u}`;
  },
  round360 = (a: number) => (((Math.round(a * 10) / 10) % 360) + 360) % 360;
const ALL = new WeakMap<Graph, Curve[]>();
/** Each line's readings in order round the circle, a gap where one is missing, given from its own front where it is in decibels. */
function curves(g: Graph): Curve[] {
  const had = ALL.get(g);
  if (had) return had;
  const A = g.val("a"),
    V = g.val("v"),
    K = g.col("by"),
    steps = [...new Set(A.filter((a): a is number => a !== null))].sort((a, b) => a - b),
    out = (K?.levels ?? [""]).map((name, k): Curve => {
      const own = A.map((a, i) => ({ i, a, v: V[i] })).filter((q) => q.a !== null && (K?.v?.[q.i] ?? 0) === k),
        front = own.filter((q) => q.a === 0 && q.v !== null && q.v !== undefined).map((q) => q.v!),
        zero = db(g) && front.length ? front.reduce((s, v) => s + v, 0) / front.length : 0,
        pts = steps.map((a): P | null => {
          const q = own.filter((p) => p.a === a && p.v !== null && p.v !== undefined);
          return q.length ? { i: q[0]!.i, a, v: q.reduce((s, p) => s + p.v!, 0) / q.length - zero } : null;
        }),
        at = new Map(pts.flatMap((p): [number, number][] => (p && !(p.a === 360 && steps[0] === 0 && pts[0]) ? [[round360(p.a), p.v]] : [])));
      return { k, name, pts, at, zero };
    });
  const live = out.filter((c) => c.pts.some(Boolean));
  ALL.set(g, live);
  return live;
}
/** The lines a title names, in the order it names them. */
const namedIn = (g: Graph, t = titleOf(g)): Curve[] =>
  curves(g)
    .map((c) => ({ c, at: c.name ? t.search(new RegExp(`(?<![\\w.])${rx(c.name).replace(/\s|\u00a0/g, "\\s?")}(?!\\w)`, "i")) : -1 }))
    .filter((q) => q.at >= 0)
    .sort((a, b) => a.at - b.at)
    .map((q) => q.c);
/** The angle a title speaks of: one it gives, or the back, or the sides. */
function angleIn(g: Graph, t = titleOf(g)): { a: number; said: string } | null {
  const C = curves(g),
    near = (a: number) => [...(C[0]?.at.keys() ?? [])].find((q) => Math.abs(q - a) < 0.6),
    own = /(-?\d+(?:\.\d+)?)\s?(?:\u00b0|degrees?\b)/i.exec(t),
    a = own ? near(round360(Number(own[1]))) : undefined;
  if (a !== undefined) return { a, said: a === 180 && set(g, "front", false) ? "behind" : `at ${number(a, 0)}\u00b0` };
  if (BACK.test(t) && near(180) !== undefined) return { a: 180, said: "behind" };
  if (SIDE.test(t) && near(90) !== undefined) return { a: 90, said: "at the side" };
  return null;
}
/** The line with the deepest reading behind, or anywhere where there is none behind: the one code's own title is about. */
const deepest = (g: Graph): Curve | null => {
  const C = curves(g),
    back = db(g) ? C.filter((c) => c.at.has(180)) : [],
    low1 = (c: Curve) => (back.length ? c.at.get(180)! : Math.min(...c.at.values()));
  return (back.length ? back : C).reduce<Curve | null>((a, b) => (!a || low1(b) < low1(a) ? b : a), null);
};
const lead = (g: Graph): Curve | null => namedIn(g)[0] ?? (curves(g).length === 1 ? curves(g)[0]! : g.r.origin === "code" ? deepest(g) : null);

function build(f: Found, told: Told, t: Table, m: Material) {
  const text = wrote(m),
    u0 = unitIn(f.vs[0]!),
    dB = /^dB/i.test(u0),
    rows = kept(t).filter((i) => has(f.angle, i)),
    names = f.by ? [] : namesFor(f.vs),
    call = f.by?.num ? named(f.by, text) : null,
    cells = f.by
      ? rows.map((i) => ({
          a: f.angle.num![i]!,
          v: has(f.vs[0]!, i) ? f.vs[0]!.num![i]! : null,
          k: (call && has(f.by!, i) ? call(i) : squash(f.by!.raw[i] ?? "")) || null,
        }))
      : f.vs.flatMap((c, k) => rows.map((i) => ({ a: f.angle.num![i]!, v: has(c, i) ? c.num![i]! : null, k: names[k]! }))),
    air = dB && (/^dB(?:m|i|d)$/i.test(u0) || /\b(?:aerials?|antennas?|antennae|radio|wi-?fi|rssi)\b/i.test(`${headOf(f.vs[0]!)} ${text}`)),
    twice = new Set(cells.filter((c) => c.a === 0 && c.v !== null).map((c) => c.k)).size < cells.filter((c) => c.a === 0 && c.v !== null).length,
    fronted = dB && cells.some((c) => c.a === 0 && c.v !== null),
    many = f.by ? new Set(cells.map((c) => c.k)).size > 1 : f.vs.length > 1;
  const measure = squash((told.measure || "").split(/[,;(]/)[0]!) || (dB ? "Level" : cap(low(f.vs[0]!.say ?? plainName(headOf(f.vs[0]!)))));
  return finish(
    round,
    {
      t,
      y: ["v"],
      by: "by",
      names: { a: "Angle", v: measure, ...(many ? { by: "Line" } : {}), row: "reading", rows: "readings" },
      data: {
        rows: cells.length,
        cols: [
          ...(many
            ? [
                groups(
                  "by",
                  cells.map((c) => c.k),
                  f.by
                    ? call
                      ? [
                          ...new Set(
                            rows
                              .filter((i) => has(f.by!, i))
                              .sort((a, b) => f.by!.num![a]! - f.by!.num![b]!)
                              .map(call),
                          ),
                        ]
                      : undefined
                    : names,
                ),
              ]
            : []),
          made(
            "a",
            cells.map((c) => c.a),
            Math.min(1, f.angle.dp),
            "\u00b0",
          ),
          made(
            "v",
            cells.map((c) => c.v),
            Math.min(3, Math.max(...f.vs.map((c) => c.dp))),
            dB ? "dB" : u0 || undefined,
          ),
        ],
      },
      set: {
        ...(fronted ? { db: true } : {}),
        ...(air ? { air: true } : {}),
        ...(BACK.test(text) && /\b(?:front|facing|on-?axis|forwards?)\b/i.test(text) ? { front: true } : {}),
        ...(dB ? { u: "dB" } : u0 ? { u: u0 } : {}),
      },
      notes: [
        ...(fronted
          ? [`Each line starts from its own ${twice ? "average" : "reading"} at 0\u00b0, so 0 dB is as ${air ? "strong" : "loud"} as from the front.`]
          : []),
      ],
    },
    { ...told, rowIs: "reading", rowsAre: "readings" },
    text,
  );
}

/* ---------------- drawing ---------------- */

type Ring = { cx: number; cy: number; R: number; lo: number; hi: number; T: number[] };
function ring(g: Graph, cx: number, cy: number, R: number): Ring {
  const V = curves(g).flatMap((c) => c.pts.flatMap((p) => (p ? [p.v] : []))),
    top = Math.max(...V),
    foot = Math.min(...V);
  if (!db(g)) {
    const lo = foot < 0 ? foot : 0,
      T = ticks(lo, top * 1.02, 4).map((q) => q.v);
    return { cx, cy, R, lo, hi: Math.max(top, T.at(-1) ?? top), T };
  }
  const span = -foot,
    step = span > 32 ? 10 : span > 9 ? 5 : span > 4 ? 2 : 1,
    lo = -Math.ceil((span + step * 0.2) / step) * step,
    T: number[] = [];
  for (let v = 0; v > lo; v -= step) T.push(v);
  return { cx, cy, R, lo, hi: Math.max(0, top), T: T.reverse() };
}
const spot = (r: Ring, a: number, v: number): [number, number] => {
  const d = (Math.max(0, v - r.lo) / (r.hi - r.lo || 1)) * r.R,
    q = ((a - 90) * Math.PI) / 180;
  return [r.cx + d * Math.cos(q), r.cy + d * Math.sin(q)];
};
function lines(s: Scene, g: Graph, r: Ring, rad: number): { p: P; x: number; y: number; c: Curve; hot: boolean }[] {
  const C = curves(g),
    named = namedIn(g),
    first = lead(g),
    hot = (c: Curve) => c === first,
    shade = (c: Curve): "strong" | "soft" | "quiet" =>
      hot(c) ? "strong" : named.length && !named.includes(c) && named.length > 1 ? "quiet" : "soft",
    out: { p: P; x: number; y: number; c: Curve; hot: boolean }[] = [];
  for (const c of [...C].sort((a, b) => Number(hot(a)) - Number(hot(b)))) {
    const n = c.pts.length,
      closed = round360(c.pts[n - 1]?.a ?? 1) === round360(c.pts[0]?.a ?? 0);
    let d = "",
      pen = false;
    for (const p of c.pts) {
      if (!p) {
        pen = false;
        continue;
      }
      const [x, y] = spot(r, p.a, p.v);
      d += `${pen ? "L" : "M"}${r1(x)} ${r1(y)}`;
      pen = true;
      out.push({ p, x, y, c, hot: hot(c) });
    }
    if (!closed && pen && c.pts[0]) {
      const [x, y] = spot(r, c.pts[0].a, c.pts[0].v);
      d += `L${r1(x)} ${r1(y)}`;
    }
    const layer = hot(c) ? ("finding" as const) : ("marks" as const);
    s.line(layer, d, `gx-run gx-s-${shade(c)}`);
    s.marks(
      layer,
      shade(c),
      out.filter((q) => q.c === c).map((q) => [q.x, q.y]),
      hot(c) ? rad * 1.15 : rad,
      { halo: true },
    );
  }
  for (const q of out) s.room.dot(q.x, q.y);
  for (const c of C) {
    const l = out.filter((q) => q.c === c);
    for (let i = 1; i < l.length; i++) if (l[i]!.p.a - l[i - 1]!.p.a < 50) s.room.line([l[i - 1]!.x, l[i - 1]!.y], [l[i]!.x, l[i]!.y], 1);
  }
  return out;
}
const web = (s: Scene, r: Ring, words: boolean): void => {
  for (const v of r.T) {
    const d = r1(((v - r.lo) / (r.hi - r.lo || 1)) * r.R);
    if (Number(d) > 1) s.add("ground", `<circle class="gx-l gx-grid" cx="${r1(r.cx)}" cy="${r1(r.cy)}" r="${d}"/>`);
  }
  let d = "";
  for (let a = 0; a < 360; a += words ? 45 : 90) {
    const [x, y] = spot(r, a, r.hi);
    d += `M${r1(r.cx)} ${r1(r.cy)}L${r1(x)} ${r1(y)}`;
  }
  s.line("ground", d, "gx-grid");
};
function draw(s: Scene, g: Graph): void {
  const C = curves(g);
  if (!C.length) {
    s.h = 60;
    return;
  }
  const sz = tickSize(s),
    z = s.tag,
    rimW = s.m("270\u00b0", sz, "r") + 12,
    // The number stands beside the circle where there is room for its words, and under it where there isn't.
    slim = s.w < 2 * 196 + 2 * rimW + 180,
    R = s.phone ? Math.min(136, s.w / 2 - rimW) : Math.min(196, s.w / 2 - rimW),
    front = set(g, "front", false),
    top = sz * LEAD + 6,
    cx = slim ? s.w / 2 : R + rimW,
    cy = top + R + 2,
    r = ring(g, cx, cy, R),
    named = namedIn(g),
    A = angleIn(g),
    H = lead(g);
  web(s, r, true);
  const P = lines(s, g, r, s.phone ? 2.4 : 3);
  // What stands where round the outside.
  const rim = (a: number, text: string) => {
    const [x, y] = spot(r, a, r.hi),
      w: Line[] = [{ text, size: sz, tone: "muted", tick: true }];
    if (a === 0) s.write("ground", w, x, 0, "middle");
    else if (a === 180) s.write("ground", w, x, y + 5, "middle");
    else s.write("ground", w, a === 90 ? x + 7 : x - 7, y - sz * 0.62, a === 90 ? "start" : "end");
  };
  rim(0, front ? "0\u00b0, in front" : "0\u00b0");
  rim(90, "90\u00b0");
  rim(180, front ? "180\u00b0, behind" : "180\u00b0");
  rim(270, "270\u00b0");
  // The rings' numbers go up the line to the front, where every reading of a thing that points stands far out.
  const T = r.T.filter((v) => v < r.hi - 1e-9 || !db(g)),
    clear = (a: number) =>
      T.reduce((n, v) => {
        const [x, y] = spot(r, a, v);
        return n + (s.room.free({ x: x - 14, y: y - sz * 0.6, w: 28, h: sz * 1.2 }, 1) ? 0 : 1);
      }, 0),
    way = [0, 45, 315, 135, 225, 90, 270].map((a) => ({ a, n: clear(a) })).sort((a, b) => a.n - b.n)[0]!.a;
  // A ring's number that a reading covers can't be read, and the rings either side of it say it.
  const wide = (v: number) => s.m(shown(g, v, Number.isInteger(v) ? 0 : 1), sz, "r"),
    kept1: number[] = [];
  const seen = T.filter((v) => {
    const [x, y] = spot(r, way, v),
      w = s.m(shown(g, v, Number.isInteger(v) ? 0 : 1), sz, "r");
    return (
      (v - r.lo) / (r.hi - r.lo) >= 0.12 &&
      s.room.free({ x: x - w / 2, y: y - sz * 0.62, w, h: sz * 1.2 }, 1) &&
      !P.some((q) => Math.abs(q.x - x) < w / 2 + 4 && Math.abs(q.y - y) < sz * 0.8)
    );
  });
  // Along a level line two numbers can run into each other on a phone. The outermost stays, and each further in where it has room.
  for (const v of [...seen].reverse()) {
    const [x, y] = spot(r, way, v),
      last = kept1[0] === undefined ? null : spot(r, way, kept1[0]);
    if (!last || Math.abs(last[1] - y) > sz * 1.1 || Math.abs(last[0] - x) > (wide(v) + wide(kept1[0]!)) / 2 + 4) kept1.unshift(v);
  }
  for (const v of kept1) {
    const [x, y] = spot(r, way, v),
      t = v === kept1.at(-1) || (db(g) && v === kept1[0]) ? shown(g, v, Number.isInteger(v) ? 0 : 1) : number(v, Number.isInteger(v) ? 0 : 1);
    s.write("ground", [{ text: t, size: sz, tone: "muted", tick: true }], x, y - sz * 0.62, "middle", { halo: true });
  }
  // The place the title speaks of, on the line it names, and on the ones it compares it with.
  const within = { x: s.phone ? 0 : 0, y: 0, w: s.w, h: cy + R + 4 },
    big = s.phone ? 25 : 30,
    at = (c: Curve, a: number) => P.find((q) => q.c === c && round360(q.p.a) === a),
    foot = cy + R + sz * LEAD + 8;
  s.h = foot;
  if (A && H) {
    const q = at(H, A.a);
    if (q) {
      s.ring("finding", q.x, q.y, s.phone ? 7 : 8.5);
      const v = q.p.v,
        val = db(g) ? shown(g, Math.abs(v)) : shown(g, v),
        what = db(g) ? `${v <= 0 ? down(g) : up(g)} ${A.said}${front ? " than in front" : " than at 0\u00b0"}` : A.said,
        of = C.length > 1 ? `, at ${low(H.name) === H.name.toLowerCase() ? H.name : H.name}` : "",
        make = (w: number): Line[] => [{ text: val, size: big, weight: "f" }, ...fitRows(s, `${what}${of}`, w, "r", 4).map((text) => ({ text }))];
      if (slim) {
        s.write("finding", make(s.w), 0, s.h + 2);
        s.h += 2 + s.size(make(s.w)).h;
      } else {
        const L = make(s.w - (cx + R + rimW + 12)),
          b = s.size(L),
          x = cx + R + rimW + 12,
          y = Math.min(cy + R - b.h + 4, Math.max(cy + 30, q.y - b.h / 2 + 40));
        s.write("finding", L, x, y, "start");
      }
      // The same place on the lines that aren't the title's: the comparison a reader makes next.
      const rest = C.filter((c) => c !== H && at(c, A.a));
      if (rest.length && rest.length < 4 && !g.brief)
        under(
          s,
          `${cap(A.said)} at ${rest.map((c) => `${c.name}: ${db(g) ? shown(g, Math.abs(at(c, A.a)!.p.v)) : shown(g, at(c, A.a)!.p.v)}`).join("; ")}.`,
          true,
        );
    }
  }
  if (C.length > 1) {
    // Names stand where a line is furthest from the others, on the clear side.
    const order = [...C].sort((a, b) => Number(b === H) - Number(a === H)),
      loose: Curve[] = [];
    for (const c of order) {
      const own = P.filter((q) => q.c === c && Math.abs(((round360(q.p.a) + 180) % 360) - 180) > 40),
        far = own
          .map((q) => ({
            q,
            d:
              Math.min(...P.filter((o) => o.c !== c).map((o) => Math.hypot(o.x - q.x, o.y - q.y)), 40) -
              (q.p.a > 180 && !slim ? 12 : 0) +
              ((q.p.v - r.lo) / (r.hi - r.lo)) * 8,
          }))
          .sort((a, b) => b.d - a.d)
          .slice(0, 6),
        bold = c === H;
      let done = false;
      for (const { q } of far) {
        const dx = q.x - cx,
          dy = q.y - cy,
          l = Math.hypot(dx, dy) || 1;
        if (
          s.callout(
            bold ? "finding>marks" : "groups>marks",
            [[{ text: c.name, weight: bold ? "b" : "r" }]],
            { x: q.x, y: q.y, r: 4 },
            { x: cx - R, y: top, w: 2 * R, h: 2 * R },
            { far: 46, only: true, prefer: [dx / l, dy / l] },
          )
        ) {
          done = true;
          break;
        }
      }
      if (!done) loose.push(c);
    }
    if (loose.length) {
      const K: Line[] = loose.map((c) => ({
        text: c.name,
        dot: c === H ? ("strong" as const) : named.length > 1 && !named.includes(c) ? ("quiet" as const) : ("soft" as const),
      }));
      s.write("groups>marks", K, 0, s.h + 6);
      s.h += 6 + s.size(K).h;
    }
  }
  void z;
  void EDGE;
  answers(
    s,
    round,
    g,
    P.map((q): Mark => ({ x: q.x, y: q.y, k: q.p.i, shade: q.hot ? "strong" : "soft" })),
    P.filter((q) => q.hot).map((q) => q.p.i),
  );
}

export const round: Form = {
  id: "round",
  offers(t, m) {
    const f = find(t, m);
    if (!f) return [];
    const n = f.by ? new Set(f.by.raw.map(squash).filter(Boolean)).size : f.vs.length;
    return [
      {
        form: "round",
        table: t.id,
        parts: { a: f.angle.name, ...Object.fromEntries(f.vs.map((c, k) => [`v${k || ""}`, c.name])), ...(f.by ? { by: f.by.name } : {}) },
        says: `${low(squash(plainName(headOf(f.angle)).replace(/\bdeg(?:rees)?\b/i, ""))) || "angle"} right round a circle, further out for more${n > 1 ? `, ${n} lines` : ""}`,
      },
    ];
  },
  fromFile(o, told, m) {
    const t = m.tables.find((q) => q.id === o.table),
      f = t && find(t, m);
    return t && f ? build(f, told, t, m) : { miss: "no readings right round a circle", ask: "Which column has the angle and which the reading?" };
  },
  facts(g) {
    const C = curves(g),
      A = angleIn(g),
      H = lead(g),
      dp = g.col("v")?.dp ?? 1,
      out: Vouched[] = [],
      put = (c: Curve, a: number, v: number) =>
        out.push({
          key: `at:${c.name || "it"}:${number(a, 0)}`,
          value: db(g) ? Math.abs(v) : v,
          dp,
          unit: unitOf(g) || undefined,
          says: `${c.name} at ${number(a, 0)} degrees ${a === 180 ? "behind back rear down quieter rejected" : a === 90 || a === 270 ? "side sides down quieter" : "down"} ${low(g.name("v"))}`,
        });
    if (A && H?.at.has(A.a)) put(H, A.a, H.at.get(A.a)!);
    for (const c of C) {
      if (c.at.has(90) && c.at.has(270))
        out.push({
          key: `sides:${c.name || "it"}`,
          value: db(g) ? Math.abs((c.at.get(90)! + c.at.get(270)!) / 2) : (c.at.get(90)! + c.at.get(270)!) / 2,
          dp,
          unit: unitOf(g) || undefined,
          says: `${c.name} average of the two sides at the sides`,
        });
      const l = [...c.at].sort((a, b) => a[1] - b[1])[0];
      if (l)
        out.push({
          key: `least:${c.name || "it"}`,
          value: db(g) ? Math.abs(l[1]) : l[1],
          dp,
          unit: unitOf(g) || undefined,
          says: `${c.name} lowest quietest deepest weakest`,
        });
      if (l) out.push({ key: `leastAt:${c.name || "it"}`, value: l[0], dp: 0, unit: "\u00b0", says: `${c.name} angle where it was lowest quietest` });
      for (const [a, v] of c.at) if (!out.some((q) => q.key === `at:${c.name || "it"}:${number(a, 0)}`)) put(c, a, v);
    }
    out.push(
      { key: "n", value: g.val("v").filter((v, i) => v !== null && g.val("a")[i] !== null).length, dp: 0, says: "readings in all" },
      { key: "lines", value: C.length, dp: 0, says: "lines tones settings in all" },
    );
    return out;
  },
  draw,
  tile(s, g) {
    s.h = s.tall ?? s.w * 0.75;
    if (!curves(g).length) return;
    const r = ring(g, s.w / 2, s.h / 2, Math.min(s.w, s.h) / 2 - 8);
    web(s, r, false);
    const P = lines(s, g, r, 2.6);
    answers(
      s,
      round,
      g,
      P.map((q) => ({ x: q.x, y: q.y, k: q.p.i, shade: q.hot ? ("strong" as const) : ("soft" as const) })),
      [],
    );
  },
  count(g, short) {
    const n = curves(g).reduce((k, c) => k + c.pts.filter(Boolean).length, 0),
      more = db(g) ? up(g) : "more",
      [lo, hi] = behind(g);
    if (hi > 1)
      return `Each dot averages ${lo === hi ? hi : `${lo} to ${hi}`} readings at its angle. ${short ? "Further out" : "Further from the middle"} is ${more}.`;
    return short
      ? `${n} readings, a dot each. Further out is ${more}.`
      : `${n} readings, one dot each, at the angle it was taken. Further from the middle is ${more}.`;
  },
  speak(g) {
    const C = curves(g);
    return `${cap(low(g.name("v")))} right round a circle. ${C.map((c) => {
      const l = [...c.at].sort((a, b) => a[1] - b[1])[0]!,
        b = c.at.get(180);
      return `${c.name || "It"}: ${b === undefined ? "" : `${shown(g, b)} at 180\u00b0, `}lowest ${shown(g, l[1])} at ${number(l[0], 0)}\u00b0`;
    }).join("; ")}.`;
  },
  table(g) {
    const C = curves(g),
      A = [...new Set(C.flatMap((c) => [...c.at.keys()]))].sort((a, b) => a - b).slice(0, 72);
    return {
      heads: ["Angle", ...C.map((c) => c.name || g.name("v"))],
      rows: A.map((a) => [`${number(a, 0)}\u00b0`, ...C.map((c) => (c.at.has(a) ? shown(g, c.at.get(a)!) : "no reading"))]),
    };
  },
  press(g, k) {
    const c = curves(g).find((q) => q.pts.some((p) => p?.i === k))!,
      p = c.pts.find((q) => q?.i === k)!;
    return {
      title: `${c.name ? `${c.name}, ` : ""}${number(p.a, 0)}\u00b0`,
      rows: [
        {
          shade: "strong" as const,
          text: db(g)
            ? Math.abs(p.v) < 0.05
              ? `As ${up(g) === "louder" ? "loud" : "strong"} as in front`
              : `${shown(g, Math.abs(p.v))} ${p.v < 0 ? down(g) : up(g)} than at 0\u00b0`
            : `${g.name("v")} ${shown(g, p.v)}`,
        },
        ...(db(g) ? [{ text: `${shown(g, p.v + c.zero)} as read` }] : []),
      ],
    };
  },
  own(g) {
    const C = curves(g);
    if (!C.length) return "There are no readings to show";
    const back = C.filter((c) => c.at.has(180));
    if (db(g) && back.length) {
      const c = deepest(g)!,
        v = c.at.get(180)!;
      return `It was ${C.length > 1 && /\d/.test(c.name) ? "up to " : ""}${shown(g, Math.abs(v))} ${v < 0 ? down(g) : up(g)} ${set(g, "front", false) ? "behind than in front" : "half way round than at the start"}${c.name && !/\d/.test(c.name) ? `, ${low(c.name)}` : ""}`;
    }
    const c = deepest(g)!,
      l = [...c.at].sort((a, b) => a[1] - b[1])[0]!;
    return `${c.name && !/\d/.test(c.name) ? `${c.name} was` : "It was"} lowest at ${number(l[0], 0)}\u00b0, ${shown(g, l[1])}`;
  },
  means(g, a): Fault[] {
    const t = a.title ?? titleOf(g),
      C = curves(g),
      bad = (what: string): Fault[] => [{ rule: "M11", what }];
    if (!C.length || C[0]!.at.size < 8)
      return [{ rule: "M7", what: "too few angles to go round a circle", ask: "What was the reading at each angle, all the way round?" }];
    if (g.r.origin === "code") return [];
    const A = angleIn(g, t),
      N = namedIn(g, t),
      no = /\b(?:not|no|never|n't|hardly|barely)\b|n't\b/i.test(t),
      less = /\b(?:reject\w*|quieter|weaker|less|lower|softer|dimmer|drop\w*|fell|falls|down|block\w*|ignor\w+|cut)\b/i.test(t),
      more = /\b(?:louder|stronger|more|higher|brighter|picks? up|let in|leak\w*|spill\w*)\b/i.test(t);
    if (no) return [];
    // "Threw 500 Hz forwards but 8,000 Hz everywhere": the one that goes everywhere falls away the least.
    if (N.length > 1) {
      const fall = (c: Curve) => Math.max(...c.at.values()) - Math.min(...c.at.values()),
        tell = (re: RegExp) =>
          t
            .split(/[;,](?!\d)|\b(?:but|while|whereas|and)\b/)
            .flatMap((q) => (re.test(q) && namedIn(g, q).length === 1 ? [namedIn(g, q)[0]!] : []))[0],
        slim = tell(/\b(?:forwards?|narrow\w*|beam(?:ed|s)?|straight ahead|to the front|in front only)\b/i),
        wide = tell(/\b(?:everywhere|all round|all around|evenly|every (?:way|direction|angle)|all (?:ways|directions|angles)|wide\w*)\b/i);
      if (slim && wide && slim !== wide && fall(slim) < fall(wide)) return bad(`${slim.name} fell away less round the circle than ${wide.name}`);
    }
    if (!A) return [];
    const [l1, l2] = [t.split(/\bthan\b/i)[0]!, t.split(/\bthan\b/i)[1] ?? ""].map((q) => namedIn(g, q));
    if (l1!.length === 1 && l2!.length === 1 && l1![0] !== l2![0] && less !== /\b(?:louder|stronger|brighter)\b/i.test(t)) {
      const [p, q] = [l1![0]!.at.get(A.a), l2![0]!.at.get(A.a)];
      if (p !== undefined && q !== undefined && (less ? p > q : p < q)) return bad(`${A.said} it was the other way round`);
    }
    const v = (c: Curve) => c.at.get(A.a),
      f = (c: Curve) => c.at.get(0);
    if (N.length === 1 && less && !more && v(N[0]!) !== undefined && f(N[0]!) !== undefined && v(N[0]!)! > f(N[0]!)!)
      return bad(`the title says it was less ${A.said}, and it was more`);
    const H = N.length === 1 ? N[0]! : C.length === 1 ? C[0]! : null;
    if (H && v(H) !== undefined) {
      const l = [...H.at.values()],
        lo = Math.min(...l),
        up = (v(H)! - lo) / (Math.max(...l) - lo || 1),
        front = f(H);
      if (
        /\bthan (?:it was )?(?:in|at|from) (?:the )?front\b/i.test(t) &&
        front !== undefined &&
        more !== less &&
        (more ? v(H)! < front : v(H)! > front)
      )
        return bad(`the title has it the wrong way round: ${A.said} it was ${more ? "less" : "more"}`);
      if (C.length === 1 && /\b(?:most|loudest|strongest|highest|brightest|best)\b/i.test(t) && up < 0.5)
        return bad(`it was near its least ${A.said}`);
      if (C.length === 1 && /\b(?:least|quietest|weakest|lowest|dimmest|worst)\b/i.test(t) && up > 0.5) return bad(`it was near its most ${A.said}`);
    }
    // "Picks up more from behind at 250 Hz": more than at the others.
    if (
      N.length === 1 &&
      C.length > 1 &&
      /\b(?:more|most|louder|loudest)\b/i.test(t) &&
      !less &&
      C.some((c) => c !== N[0] && (v(c) ?? -Infinity) > (v(N[0]!) ?? Infinity))
    )
      return bad(`another line stands higher ${A.said}`);
    if (
      N.length === 1 &&
      C.length > 1 &&
      /\b(?:best|most|least|lowest|quietest)\b/i.test(t) &&
      less &&
      C.some((c) => c !== N[0] && (v(c) ?? Infinity) < (v(N[0]!) ?? -Infinity))
    )
      return bad(`another line stands lower ${A.said}`);
    return [];
  },
};
