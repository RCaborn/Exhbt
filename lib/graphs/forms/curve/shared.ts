import { written, type Written } from "../../written";
import { normaliseUnit, plainName } from "../../num";
import { answers as reply, cap, headed, kept, low, number, r1, say, set, LEAD, type Axis } from "../kit";
import type { Around, Fault, Form, Made, Material, Offer, Readout, Scene, Shade, Sheet, Table, Told, Vouched } from "../types";
import type { Col } from "../../table";
import type { Box } from "@/components/graphs/draw/place";
import { Graph, type Layer, type Line } from "@/components/graphs/draw/scene";
import type { PlotData, Recipe } from "../../recipe";

/**
 * What the five pictures of `curve` share. Each is a Kind, and the recipe keeps which in `set.kind`: one reading along another (line), a straight
 * calibration line with the unknowns read off it (fit), who a test catches at every cut-off (roc), up to four measures on one clock or one depth (tracks), and paths of
 * two things that change together (plane). A Kind is given the form itself, for the pieces of the kit that ask for it.
 */
export interface Kind {
  offers(t: Table, m: Material): Offer[];
  made(f: Form, o: Offer, told: Told, m: Material): Made;
  facts(g: Graph): Vouched[];
  draw(f: Form, s: Scene, g: Graph): void;
  tile(f: Form, s: Scene, g: Graph): void;
  count(g: Graph, short: boolean): string;
  speak(g: Graph): string;
  table(g: Graph): Sheet;
  press(g: Graph, k: number): Readout;
  own(g: Graph): string;
  means(g: Graph, a: Around): Fault[];
  /** Whether a person has emptied so much that nothing of the picture is left. */
  gone?(g: Graph): boolean;
}
export type P = [number, number];

/* ---------------- what the write-up says ---------------- */

/** A number of the write-up with the sentence it stands in, and that sentence's place among the others. */
export type Say = Written & { s: string; k: number };
const SAID = new WeakMap<Material, Say[]>();
export function saysOf(m: Material): Say[] {
  const had = SAID.get(m);
  if (had) return had;
  const out = m.sentences.flatMap((q, k) => written(q.text).map((w) => ({ ...w, s: q.text, k })));
  SAID.set(m, out);
  return out;
}
export const wordsBy = (m: Material): string => m.wrote ?? m.text;
/** Whether a number of the data is the one written: the same at the precision it was written with. */
/** A number as it was printed, where the words beside it already say what it is: "nearly 3 points per hour" for 2.8. */
export const near = (v: number, w: { v: number; dp: number }): boolean => Math.abs(Math.abs(v) - Math.abs(w.v)) <= 0.5 * 10 ** -w.dp + 1e-9;
export const agrees = (v: number, w: { v: number; dp: number }): boolean => {
  const off = Math.abs(Math.abs(v) - Math.abs(w.v));
  return off <= 0.5 * 10 ** -w.dp + 1e-9 && (w.dp > 0 || off <= Math.abs(v) * 0.05 + 1e-9);
};
/** Units that could be one: the same, or one of them not given. */
export const alikeUnits = (a?: string, b?: string): boolean =>
  !a ||
  !b ||
  normaliseUnit(a).toLowerCase() === normaliseUnit(b).toLowerCase() ||
  normaliseUnit(b).toLowerCase().startsWith(normaliseUnit(a).toLowerCase());
const SMALL = /^(?:the|a|an|of|per|in|and|for|by|to|no|cm\d?|mm|m|s|pct|bpm|w|kn|mpa|v|ma|nm|average|mean|value|reading|level|total)$/i;
/** A column's own words, without its units: "heart_rate_bpm" is heart and rate. */
export const ownWords = (c: Pick<Col, "name">): string[] =>
  plainName(c.name)
    .replace(/[\u2080-\u2089]/g, (d) => String(d.charCodeAt(0) - 0x2080))
    .split(/[^\p{L}\d]+/u)
    .filter((w) => ((w.length > 2 && !/^\d+$/.test(w)) || /^[a-z]+\d+$/i.test(w) || /^(?:pH|EC|DO)$/.test(w)) && !SMALL.test(w))
    .map((w) => w.toLowerCase());
/** Whether a sentence speaks of a column: with every word of its name, or with its first where that one is long. */
export const speaksOf = (s: string, c: Col): boolean => {
  const l = s.toLowerCase().replace(/[\u2080-\u2089]/g, (d) => String(d.charCodeAt(0) - 0x2080)),
    w = ownWords(c);
  return w.length > 0 && (w.every((q) => l.includes(q.slice(0, 6))) || (w[0]!.length > 5 && l.includes(w[0]!.slice(0, 7))));
};
/** How often the write-up speaks of a column, so that the measures it is about come before the rest of the file's. */
export const spoken = (c: Col, m: Material): number => m.sentences.reduce((n, q) => n + (speaksOf(q.text, c) ? 1 : 0), 0);
export const FALSE =
  /\b(?:can(?:'|\u2019)?t (?:be right|have)|cannot be|not real|false|glitch\w*|spikes?|drop-?outs?|faulty|artefacts?|artifacts?|outliers?|ignored?|left (?:it |them |that )?out|remov\w+|exclud\w+|discard\w*|bad reading|put (?:it|that|this) down to|slipped|error reading)\b/i;

/**
 * Readings that are no readings: one, or two together, that leap away from both neighbours and come straight back, where the write-up says that one was false. The leap
 * alone isn't enough. A real spike is what some people went looking for.
 */
export function strays(Y: readonly (number | null)[], m: Material): number[] {
  const told = m.sentences.filter((q) => FALSE.test(q.text));
  if (!told.length) return [];
  const at = Y.flatMap((v, i) => (v === null ? [] : [i])),
    v = at.map((i) => Y[i]!),
    sorted = [...v].sort((a, b) => a - b),
    range = sorted.at(-1)! - sorted[0]!,
    out: number[] = [],
    given = told.flatMap((q) => written(q.text));
  for (let k = 1; k < v.length - 1; k++) {
    const round = [-4, -3, -2, 2, 3, 4]
      .map((d) => v[k + d])
      .filter((q): q is number => q !== undefined)
      .sort((a, b) => a - b);
    if (round.length < 4) continue;
    const mid = (round[Math.floor((round.length - 1) / 2)]! + round[Math.ceil((round.length - 1) / 2)]!) / 2,
      own = Math.max(round.at(-1)! - round[0]!, range * 0.004),
      off = Math.abs(v[k]! - mid);
    if (
      (off > 6 * own && off > range * 0.12) ||
      (off > 2.5 * own && given.some((w) => w.v === v[k]) && (v[k] === sorted[0] || v[k] === sorted.at(-1)))
    )
      out.push(at[k]!);
  }
  return out.length && out.length <= Math.max(3, v.length * 0.01) ? out : [];
}
export const mean = (v: readonly number[]): number => v.reduce((a, b) => a + b, 0) / (v.length || 1);
/** Rows the picture leaves undrawn: kept in the data, so that a person can put one back, and named in `set.out`. */
export const outOf = (g: Graph, key = "out"): Set<number> => new Set(set<number[]>(g, key, []));

/** The readings alone, before there is a title: what the points and the stretches are looked for in. */
export const bare = (set: NonNullable<Recipe["set"]>, data: PlotData): Graph =>
  new Graph(
    {
      v: 1,
      form: "curve",
      table: "",
      y: [],
      names: {},
      title: "",
      minis: [],
      facts: [],
      stated: [],
      from: { kind: "typed", file: "" },
      origin: "ai",
      misses: [],
      set,
    },
    data,
  );

/* ---------------- columns ---------------- */

export const NOT_X =
  /\b(?:id|age|year|week|day|month|date|visit|lap|round|rank|index|no|number|participant|person|student|score|rating|total|count|price|cost)\b/i;
/** Whether a column runs one way down the rows given: forwards 1, back -1, or neither 0. A little noise is let by. */
export function runs(c: Col, rows: readonly number[]): 1 | -1 | 0 {
  let up = 0,
    down = 0,
    last = NaN;
  for (const i of rows) {
    const v = c.num![i]!;
    if (Number.isNaN(v)) continue;
    if (v > last) up++;
    else if (v < last) down++;
    last = v;
  }
  const n = up + down;
  return n < 4 ? 0 : up >= n * 0.9 ? 1 : down >= n * 0.9 ? -1 : 0;
}
/** The rows of each thing measured, where a column says whose they are: a name, or the number of a run or a sample. Null when no column does. */
export function splitBy(t: Table, most = 20): { col: Col; sets: number[][] } | null {
  const rows = kept(t);
  for (const c of t.cols) {
    if (c.made || c.type === "date" || c.type === "other") continue;
    const named = c.type === "label" || c.type === "group",
      run = /\b(?:run|sample|specimen|trial|test|cell|start|path|line|batch|replicate|series|curve|model)\b/i.test(plainName(c.name));
    if (!named && !run) continue;
    const by = new Map<string, number[]>();
    for (const i of rows) {
      const k = c.raw[i] ?? "";
      if (k) (by.get(k) ?? by.set(k, []).get(k)!).push(i);
    }
    const sets = [...by.values()];
    if (sets.length >= 2 && sets.length <= most && sets.every((q) => q.length >= 5)) return { col: c, sets };
  }
  return null;
}
/** The number columns a person measured, without the ones that only number the rows. */
export const measures = (t: Table): Col[] =>
  t.cols.filter(
    (c) =>
      !c.made &&
      !!c.num &&
      (c.type === "number" || (c.type === "order" && !c.levels)) &&
      t.n - c.gaps >= 5 &&
      !/^(?:id|no\.?|#|index|row|n|run|sample no\.?)$/i.test(plainName(c.name)),
  );
export { headed };

/** A column called "Minutes" or "Days" is a clock, and its name is its unit. */
export const clockUnit = (c: Col): string | undefined =>
  c.unit ??
  (
    { seconds: "s", second: "s", secs: "s", minutes: "min", minute: "min", mins: "min", hours: "h", hour: "h", hrs: "h", days: "days" } as Record<
      string,
      string
    >
  )[plainName(c.name).toLowerCase()];

/** Whether the write-up sets one measure against another: "stress against strain", "current-voltage". */
export const against = (y: string, x: string, m: Material): boolean => {
  const w = (n: string) =>
      plainName(n)
        .toLowerCase()
        .split(/[^\p{L}\d]+/u)
        .filter((q) => q.length > 3)[0],
    a = w(y),
    b = w(x);
  return (
    !!a &&
    !!b &&
    m.sentences.some((q) => {
      const s = q.text.toLowerCase(),
        i = s.indexOf(a),
        j = s.indexOf(b, i + 1);
      return i >= 0 && j > i && j - i < 60 && /\b(?:against|versus|vs|along|by)\b|^\S*\s?[-\u2013]\s?$/.test(s.slice(i, j));
    })
  );
};
/** The marks that answer a press, the finding's before the rest whatever was drawn first. */
export function answers(
  s: Scene,
  f: Form,
  g: Graph,
  marks: readonly { x: number; y: number; k: number; shade: "strong" | "soft" | "quiet" }[],
  first: readonly number[] = [],
): void {
  const on = (q: { shade: string }) => (q.shade === "strong" ? 0 : 1),
    all = [...marks].sort((a, b) => on(a) - on(b)),
    top = all[0];
  reply(
    s,
    f,
    g,
    all,
    first.length && top?.shade === "strong" && !all.some((q) => first.includes(q.k) && q.shade === "strong") ? [top.k, ...first] : first,
  );
}

/* ---------------- drawing ---------------- */

/** Dots too many to tell apart by shape: one path, one place each to half a pixel, always round, so that thousands stay quick to draw. */
export function specks(s: Scene, layer: Layer, shade: Exclude<Shade, "ink">, pts: readonly P[], r: number, o: { hold?: boolean } = {}): void {
  if (!pts.length) return;
  const seen = new Set<number>(),
    id = `${s.id}c${s.defs.length}`,
    d: string[] = [];
  for (const [x, y] of pts) {
    const k = Math.round(x * 2) * 8192 + Math.round(y * 2);
    if (seen.has(k)) continue;
    seen.add(k);
    d.push(`M${r1(x)} ${r1(y)}h.01`);
    if (o.hold !== false) s.room.dot(x, y);
  }
  s.defs.push(`<path id="${id}" d="${d.join("")}"/>`);
  s.add(layer, `<use href="#${id}" class="gx-m gx-dot gx-${shade}" style="--w:${r1(2 * r)}px"/>`);
}
export const joined = (pts: readonly P[]): string => (pts.length ? `M${pts.map(([a, b]) => `${r1(a)} ${r1(b)}`).join("L")}` : "");
/** The same line with fewer points: none it loses was further than `tol` pixels from what is left. For a tile, whose drawing is stored. */
export function slim(pts: readonly P[], tol: number): P[] {
  if (pts.length < 3) return [...pts];
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const todo: P[] = [[0, pts.length - 1]];
  while (todo.length) {
    const [a, b] = todo.pop()!,
      [ax, ay] = pts[a]!,
      [bx, by] = pts[b]!,
      dx = bx - ax,
      dy = by - ay,
      long = Math.hypot(dx, dy);
    let far = 0,
      at = -1;
    for (let i = a + 1; i < b; i++) {
      const [x, y] = pts[i]!,
        d = long ? Math.abs((x - ax) * dy - (y - ay) * dx) / long : Math.hypot(x - ax, y - ay);
      if (d > far) {
        far = d;
        at = i;
      }
    }
    if (far > tol && at > 0) {
      keep[at] = 1;
      todo.push([a, at], [at, b]);
    }
  }
  return pts.filter((_, i) => keep[i]);
}
/** A run of thousands as the middle of each few pixels of its own way, for a tile. Its two ends stay. */
export function thinned(pts: readonly P[], step = 3, tol = 0.5): P[] {
  const out: P[] = [];
  let q: P[] = [];
  const put = () => {
    if (q.length) out.push([mean(q.map((p) => p[0])), mean(q.map((p) => p[1]))]);
    q = [];
  };
  for (const p of pts) {
    if (q.length && Math.hypot(p[0] - q[0]![0], p[1] - q[0]![1]) > step) put();
    q.push(p);
  }
  put();
  if (pts.length > 1) {
    out[0] = pts[0]!;
    out[out.length - 1] = pts.at(-1)!;
  }
  return slim(out, tol);
}
/**
 * Thousands of readings as a line a small picture can hold: the middle of each few pixels across, with both ends of the climb kept where one is steep, as in the narrow
 * bands of a spectrum.
 */
export function binned(pts: readonly P[], wide: number, tol: number): P[] {
  const bins = new Map<number, P[]>();
  for (const p of pts) {
    const k = Math.floor(p[0] / wide);
    (bins.get(k) ?? bins.set(k, []).get(k)!).push(p);
  }
  const all = [...bins.values()].map((q) => {
      let lo = q[0]!,
        hi = q[0]!;
      for (const p of q) {
        if (p[1] < lo[1]) lo = p;
        if (p[1] > hi[1]) hi = p;
      }
      return { q, lo, hi, tall: hi[1] - lo[1] };
    }),
    usual = all.map((b) => b.tall).sort((a, b) => a - b)[Math.floor(all.length / 2)] ?? 0;
  return slim(
    all.flatMap((b): P[] =>
      b.tall > Math.max(usual * 2.2, 6)
        ? pts.indexOf(b.lo) < pts.indexOf(b.hi)
          ? [b.lo, b.hi]
          : [b.hi, b.lo]
        : [[mean(b.q.map((p) => p[0])), mean(b.q.map((p) => p[1]))]],
    ),
    tol,
  );
}
/** A picked-out point: a ring in ink with the page showing through it. */
export function pin(s: Scene, layer: Layer, x: number, y: number, r = s.phone ? 4.6 : 5): void {
  s.add(
    layer,
    `<circle class="gx-under gx-fill" cx="${r1(x)}" cy="${r1(y)}" r="${r1(r + 1.6)}"/><circle class="gx-ring" cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}"/>`,
  );
  s.room.hold({ x: x - r - 1, y: y - r - 1, w: 2 * r + 2, h: 2 * r + 2 }, "mark");
}
/** A finding's number and its words, one over the other or side by side. */
export const told = (s: Scene, big: string, words: string, loud: boolean): Line[][] => {
  const z = s.phone ? 21 : 25,
    one: Line = loud ? { text: big, size: z, weight: "f" } : { text: big, weight: "b" };
  return words ? [[one, { text: words }], ...(loud ? [] : [[{ text: `${big} ${words}`, weight: "b" as const }]])] : [[one]];
};
/** Heights for names in a column, each as near its own as it can be with `gap` between them. */
export function spread(at: readonly number[], gap: readonly number[], lo: number, hi: number): number[] {
  const order = at.map((_, i) => i).sort((a, b) => at[a]! - at[b]!),
    y = at.map((v) => v);
  for (let turn = 0; turn < 60; turn++) {
    let moved = false;
    for (let k = 1; k < order.length; k++) {
      const a = order[k - 1]!,
        b = order[k]!,
        need = (gap[a]! + gap[b]!) / 2,
        short = need - (y[b]! - y[a]!);
      if (short > 0.05) {
        y[a]! -= short / 2;
        y[b]! += short / 2;
        moved = true;
      }
    }
    if (order.length) {
      const f = order[0]!,
        l = order.at(-1)!;
      if (y[f]! < lo) {
        y[f] = lo;
        moved = true;
      }
      if (y[l]! > hi) {
        y[l] = hi;
        moved = true;
      }
    }
    if (!moved) break;
  }
  return y;
}
/** A box in the plot that nothing stands in, the first of `sizes` that has one, nearest to a point. */
export function clearing(s: Scene, within: Box, sizes: readonly [number, number][], to: P): Box | null {
  for (const [w, h] of sizes) {
    let best: Box | null = null,
      cost = Infinity;
    for (let y = within.y; y + h <= within.y + within.h; y += 8)
      for (let x = within.x; x + w <= within.x + within.w; x += 8) {
        const b = { x, y, w, h },
          c = Math.hypot(x + w / 2 - to[0], y + h / 2 - to[1]);
        if (c < cost && !s.room.under({ x: x - 8, y: y - 8, w: w + 16, h: h + 16 }) && s.room.free(b, 6)) {
          best = b;
          cost = c;
        }
      }
    if (best) return best;
  }
  return null;
}
/** A frame for a close-up, with the page's own colour under it. */
export function windowed(s: Scene, layer: Layer, b: Box): void {
  const r = 9,
    d = `M${r1(b.x + r)} ${r1(b.y)}H${r1(b.x + b.w - r)}q${r} 0 ${r} ${r}V${r1(b.y + b.h - r)}q0 ${r} ${-r} ${r}H${r1(b.x + r)}q${-r} 0 ${-r} ${-r}V${r1(b.y + r)}q0 ${-r} ${r} ${-r}z`;
  s.add(layer, `<rect class="gx-under gx-fill" x="${r1(b.x)}" y="${r1(b.y)}" width="${r1(b.w)}" height="${r1(b.h)}" rx="${r}"/>`);
  s.line(layer, d, "gx-grid");
}

/* ---------------- a clock ---------------- */

/** A step a clock would make. Seconds past ten minutes are said in minutes, and minutes past five hours in hours. */
const LONGER: Record<string, [number, string, string, number]> = {
  s: [60, "min", "minutes", 600],
  sec: [60, "min", "minutes", 600],
  seconds: [60, "min", "minutes", 600],
  min: [60, "h", "hours", 300],
  mins: [60, "h", "hours", 300],
  minutes: [60, "h", "hours", 300],
};
export type Clock = { by: number; unit?: string; word: string };
export const WORD: Record<string, string> = {
  s: "seconds",
  sec: "seconds",
  min: "minutes",
  mins: "minutes",
  h: "hours",
  hr: "hours",
  hrs: "hours",
  cm: "cm",
  d: "days",
};
export const clockOf = (unit: string | undefined, span: number): Clock => {
  const l = LONGER[unit ?? ""];
  return l && span >= l[3] ? { by: l[0], unit: l[1], word: l[2] } : { by: 1, unit, word: WORD[unit ?? ""] ?? unit ?? "" };
};
/** Ticks of a clock: 15 minutes, half an hour, an hour. */
export function clockTicks(lo: number, hi: number, c: Clock, few: boolean): Axis["ticks"] {
  const span = (hi - lo) / c.by,
    step = [1, 2, 5, 10, 15, 30, 60, 120, 240].find((q) => span / q <= (few ? 4.2 : 6.5)) ?? 480;
  return Array.from({ length: Math.floor(hi / c.by / step + 1e-6) + 1 }, (_, k) => k * step)
    .filter((v) => v * c.by >= lo - 1e-6)
    .map((v, k, all) => ({ v: v * c.by, text: k === all.length - 1 || (k && !few) ? say(v, 0, c.unit) : number(v, 0) }));
}

/** "Stress, MPa" as a sentence would have it. */
export const inWords = (g: Graph, part: string): string => low(g.name(part).replace(/,(?!\d).*$/, ""));
export const lineTall = (s: Scene): number => s.tag * LEAD;
export { cap };
