/** What the picture tests share: a picture off the disk as plain pixels, and answers made up from the truth, right ones and spoilt ones, to stand in for Haiku's. */
import { createRequire } from "node:module";
import { join } from "node:path";
import type { PictureAnswer } from "@/lib/graphs/picture/ask";
import type { Pixels } from "@/lib/graphs/picture/pixels";
const sharp = createRequire(join(process.cwd(), "x.js"))("sharp") as typeof import("sharp").default;

export async function load(file: string): Promise<Pixels> {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { width: info.width, height: info.height, data: new Uint8Array(data) };
}
type Tick = { says: string; px?: number; py?: number };
export type TruthMark = { set: number; x: string | number; y: number; px: number; py: number; low?: number; high?: number; l?: number; r?: number };
export type TruthBox = { x: string; px: number; low: number; q1: number; middle: number; q3: number; high: number; loose: number[]; ps: number[] };
export type Truth = {
  from: string;
  file: string;
  kind: string;
  title: string;
  size: [number, number];
  sideways?: boolean;
  smooth?: boolean;
  trap?: string;
  errors?: string;
  y2?: Tick[];
  x: { type: string; title: string; ticks: Tick[] };
  y: { type: string; title: string; ticks: Tick[] };
  sets: { name: string; colour: string; drawn: string; key?: { px: number; py: number } }[];
  marks: TruthMark[];
  boxes?: TruthBox[];
};

/** The answer a perfect reader would give, in the picture's own pixels. A trap is answered as if nothing were wrong with it, unless `honest`. */
export function answerOf(t: Truth, honest = false): PictureAnswer {
  const type = (s: string) => (s === "a scale of tens" ? "scale of tens" : s) as PictureAnswer["bottom"]["type"],
    axis = (a: Truth["x"], k: "px" | "py") => ({ type: type(a.type), title: a.title, ticks: a.ticks.map((q) => ({ says: q.says, at: q[k] ?? 0 })) }),
    many = t.marks.length > 40 ? Math.ceil(t.marks.length / 40) : 1;
  return {
    kind: t.kind as PictureAnswer["kind"],
    photo: honest && /photo/.test(t.trap ?? ""),
    cut: honest && /cut/.test(t.trap ?? ""),
    secondScale: honest && /axes/.test(t.trap ?? ""),
    title: t.title,
    bottom: t.sideways ? axis(t.y, "px") : axis(t.x, "px"),
    side: t.sideways ? axis(t.x, "py") : axis(t.y, "py"),
    sets: t.sets.map((s) => ({ name: s.name, colour: s.colour, drawn: s.drawn as "bars", keyX: s.key?.px ?? null, keyY: s.key?.py ?? null })),
    marks: t.marks.filter((_, k) => k % many === 0).map((m) => ({ set: m.set + 1, at: String(m.x), value: m.y, x: m.px, y: m.py, printed: "" })),
    boxes: (t.boxes ?? []).map((b) => ({ at: b.x, low: b.low, lowerQuarter: b.q1, middle: b.middle, upperQuarter: b.q3, high: b.high })),
    errorBars: t.errors ?? "",
  };
}

/** The same numbers every run. */
export function luck(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const span = (t: Truth): number => {
  const y = [...t.marks.map((m) => m.y), ...(t.boxes ?? []).flatMap((b) => [b.low, b.high])];
  return (
    Math.max(...y) - Math.min(...y, t.kind.includes("bars") ? Math.max(0, Math.min(...t.y.ticks.map((q) => labelNumber(q.says) ?? 0))) : Infinity) ||
    1
  );
};
/** Every place moved by up to `px` pixels and every reading by up to `part` of the axis. */
export function shaken(t: Truth, seed: number, px = 8, part = 0.02): PictureAnswer {
  const r = luck(seed),
    a = answerOf(t),
    p = () => (r() * 2 - 1) * px,
    tens = t.y.type === "a scale of tens",
    s = span(t),
    v = (y: number) => (tens ? y * 10 ** ((r() * 2 - 1) * part * 5) : y + (r() * 2 - 1) * part * s);
  for (const x of [a.bottom, a.side]) for (const q of x.ticks) q.at += p();
  for (const q of a.sets) if (q.keyX !== null && q.keyY !== null) [q.keyX, q.keyY] = [q.keyX + p(), q.keyY + p()];
  for (const m of a.marks) {
    [m.x, m.y, m.value] = [m.x + p(), m.y + p(), v(m.value)];
    if (/^[\d.]+$/.test(m.at) && t.x.type === "numbers") m.at = String(Number(m.at));
  }
  for (const b of a.boxes)
    [b.low, b.lowerQuarter, b.middle, b.upperQuarter, b.high] = [v(b.low), v(b.lowerQuarter), v(b.middle), v(b.upperQuarter), v(b.high)];
  return a;
}

/* ---------------- how right a reading is ---------------- */
import { labelDay, labelNumber } from "@/lib/graphs/picture/axes";
import type { Read } from "@/lib/graphs/picture/measure";
export type Score = {
  read: boolean;
  of: number;
  right: number;
  worst: number;
  missed: number;
  made: number;
  wrong: number;
  ends: number;
  endsRight: number;
  endsOf: number;
  /** Sets whose name in the table is another's. */ names: number;
};

/**
 * A mark is right when it stands within 1% of the axis, or one pixel, of the true one on both axes. A line drawn without marks is right where
 * the reading of it passes a true point that close. A reading with no true mark near it is made up; one near but not right is wrong.
 */
export function score(t: Truth, read: Read, a?: PictureAnswer): Score {
  // Haiku may list the sets in another order than we do, so they are matched by name. A name given to another's marks counts as wrong marks.
  const plain = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ""),
    one = (sets: { drawn: string }[]) => sets.filter((s) => s.drawn !== "fitted line").length === 1,
    to = (a?.sets ?? []).map((s) =>
      one(t.sets) && one(a!.sets) ? t.sets.findIndex((q) => q.drawn !== "fitted line") : t.sets.findIndex((q) => plain(q.name) === plain(s.name)),
    ),
    label = (x: string) => t.marks.map((m) => String(m.x)).find((m) => plain(m) === plain(x)) ?? x,
    got: Read = {
      ...read,
      readings: read.readings.map((r) => ({ ...r, set: a ? (to[r.set] ?? -1) : r.set, x: t.x.type === "names" ? label(r.x) : r.x })),
    };
  const none = {
    read: false,
    of: t.marks.length + (t.boxes?.length ?? 0) * 5,
    right: 0,
    worst: 0,
    missed: 0,
    made: 0,
    wrong: 0,
    ends: 0,
    endsRight: 0,
    endsOf: 0,
    names: 0,
  };
  if (!got.sure) return none;
  none.names = a ? new Set(read.readings.map((r) => r.set).filter((k) => (to[k] ?? -1) < 0)).size : 0;
  const tens = t.y.type === "a scale of tens",
    f = (v: number) => (tens ? Math.log10(v) : v),
    side = t.sideways ? "px" : "py",
    yT = t.y.ticks.map((q) => ({ v: f(labelNumber(q.says)!), p: q[side]! })),
    ySpan = Math.abs(yT[yT.length - 1]!.v - yT[0]!.v),
    yPx = ySpan / Math.abs(yT[yT.length - 1]!.p - yT[0]!.p),
    yOk = Math.max(0.01 * ySpan, yPx) * 1.0001,
    out: Score = { ...none, read: true };
  const errs: number[] = [],
    note = (e: number) => {
      errs.push(e / ySpan);
      if (e <= yOk) out.right++;
      else if (e <= 0.05 * ySpan) out.wrong++;
      return e <= 0.05 * ySpan;
    };
  if (t.boxes) {
    for (const b of t.boxes) {
      const g = got.boxes.find((q) => plain(q.name) === plain(b.x));
      if (!g) {
        out.missed += 5;
        continue;
      }
      [b.low, b.q1, b.middle, b.q3, b.high].forEach((v, k) => note(Math.abs(v - g.values[k]!)) || out.missed++);
      for (const v of b.loose) {
        out.endsOf++;
        if (g.out.some((o) => Math.abs(o - v) <= yOk)) out.endsRight++;
      }
      out.made += Math.max(0, g.out.length - b.loose.length);
    }
    out.worst = Math.max(...errs, 0);
    return out;
  }
  const names = t.x.type === "names" || t.kind === "histogram",
    num = (s: string | number) => (t.x.type === "dates" ? labelDay(String(s))! : Number(s)),
    xT = t.x.ticks.map((q) => ({ v: names ? 0 : t.x.type === "dates" ? labelDay(q.says)! : labelNumber(q.says)!, p: q.px ?? q.py! })),
    xSpan = Math.abs(xT[xT.length - 1]!.v - xT[0]!.v) || 1,
    xOk = Math.max(0.01 * xSpan, xSpan / Math.abs(xT[xT.length - 1]!.p - xT[0]!.p)) * 1.0001,
    line = t.sets.some((s) => s.drawn === "line");
  const used = new Set<number>();
  for (const m of t.marks) {
    const own = got.readings.map((r, k) => ({ r, k })).filter((q) => q.r.set === m.set);
    if (names) {
      const g = own.find((q) => q.r.x === String(m.x));
      if (g) used.add(g.k);
      // A stretch with nothing in it at the very ends of a histogram can't be seen.
      if (!g && t.kind === "histogram" && m.y === 0) out.of--;
      else if (!g || !note(Math.abs(f(g.r.y) - f(m.y)))) out.missed++;
      if (g && m.low !== undefined) endsScore(g.r, m);
      continue;
    }
    if (line) {
      const s = own.sort((a, b) => num(a.r.x) - num(b.r.x)),
        x = num(m.x),
        k = s.findIndex((q) => num(q.r.x) >= x - xOk);
      let y: number | null = null;
      if (k >= 0 && Math.abs(num(s[k]!.r.x) - x) <= xOk) y = s[k]!.r.y;
      else if (k > 0) y = s[k - 1]!.r.y + ((s[k]!.r.y - s[k - 1]!.r.y) * (x - num(s[k - 1]!.r.x))) / (num(s[k]!.r.x) - num(s[k - 1]!.r.x));
      if (y === null || !note(Math.abs(y - m.y))) out.missed++;
      continue;
    }
    let best = { k: -1, d: Infinity };
    for (const q of own) {
      if (used.has(q.k)) continue;
      const d = Math.hypot((num(q.r.x) - num(m.x)) / xSpan, (f(q.r.y) - f(m.y)) / ySpan);
      if (d < best.d) best = { k: q.k, d };
    }
    if (best.k < 0 || best.d > 0.05) {
      out.missed++;
      continue;
    }
    used.add(best.k);
    const r = got.readings[best.k]!,
      ex = Math.abs(num(r.x) - num(m.x));
    if (ex > xOk) {
      out.wrong++;
      errs.push(ex / xSpan);
    } else note(Math.abs(f(r.y) - f(m.y)));
    if (m.low !== undefined) endsScore(r, m);
  }
  function endsScore(r: Read["readings"][number], m: TruthMark) {
    out.endsOf += 2;
    if (r.low !== undefined && Math.abs(r.low - m.low!) <= yOk) out.endsRight++;
    if (r.high !== undefined && Math.abs(r.high - m.high!) <= yOk) out.endsRight++;
  }
  if (line && !names)
    for (const r of got.readings) {
      const s = t.marks.filter((m) => m.set === r.set),
        x = num(r.x),
        k = s.findIndex((m) => num(m.x) >= x - xOk),
        a = s[k - 1],
        b = s[k];
      if (!b) out.made++;
      else {
        const y = !a || Math.abs(num(b.x) - x) <= xOk ? b.y : a.y + ((b.y - a.y) * (x - num(a.x))) / (num(b.x) - num(a.x));
        if (Math.abs(y - r.y) > 0.02 * ySpan) out.made++;
      }
    }
  else out.made = got.readings.length - used.size;
  out.worst = Math.max(...errs, 0);
  return out;
}

/* ---------------- answers spoilt in one way ---------------- */
export const SPOILS = {
  "a mark on the wrong line": (a: PictureAnswer) => {
    if (a.sets.length < 2 || !a.marks.length) return false;
    const m = a.marks[Math.floor(a.marks.length / 3)]!;
    m.set = (m.set % a.sets.filter((s) => s.drawn !== "fitted line").length) + 1;
    return a.sets.filter((s) => s.drawn !== "fitted line").length > 1;
  },
  "a mark left out": (a: PictureAnswer) => a.marks.splice(Math.floor(a.marks.length / 2), 1).length > 0,
  "a mark too many": (a: PictureAnswer) => {
    const m = a.marks[0];
    if (!m) return false;
    const k = a.marks[a.marks.length - 1]!;
    a.marks.push({ ...m, x: (m.x + k.x) / 2 + 11, y: (m.y + k.y) / 2 - 17, value: (m.value + k.value) / 2 });
    return true;
  },
  "two ticks swapped": (a: PictureAnswer) => {
    const t = (a.side.type === "names" ? a.bottom : a.side).ticks;
    [t[1]!.says, t[2]!.says] = [t[2]!.says, t[1]!.says];
    return true;
  },
  "a colour named wrongly": (a: PictureAnswer) => {
    const s = a.sets[0]!;
    s.colour = s.colour === "green" ? "red" : "green";
    return true;
  },
  "every number one label up": (a: PictureAnswer) => {
    const x = a.side.type === "names" ? a.bottom : a.side,
      says = x.ticks.map((t) => t.says);
    x.ticks = x.ticks.slice(0, -1).map((t, k) => ({ says: says[k + 1]!, at: t.at }));
    return x.ticks.length >= 3;
  },
  "two sets' names swapped": (a: PictureAnswer) => {
    if (a.sets.length < 2 || a.sets.some((s) => s.drawn === "fitted line")) return false;
    const [x, y] = [a.sets[0]!, a.sets[1]!];
    [x.name, y.name] = [y.name, x.name];
    return true;
  },
  "two sets' colours swapped": (a: PictureAnswer) => {
    if (a.sets.length < 2 || a.sets.some((s) => s.drawn === "fitted line")) return false;
    const [x, y] = [a.sets[0]!, a.sets[1]!];
    [x.colour, y.colour] = [y.colour, x.colour];
    return true;
  },
  "two names along the axis swapped": (a: PictureAnswer) => {
    const x = a.bottom.type === "names" ? a.bottom : a.side.type === "names" ? a.side : null;
    if (!x || x.ticks.length < 3) return false;
    [x.ticks[0]!.says, x.ticks[1]!.says] = [x.ticks[1]!.says, x.ticks[0]!.says];
    return true;
  },
  "a tick left out": (a: PictureAnswer) => a.side.ticks.length > 4 && a.side.ticks.splice(2, 1).length > 0,
  "no key given": (a: PictureAnswer) => {
    if (!a.sets.some((s) => s.keyX !== null)) return false;
    for (const s of a.sets) [s.keyX, s.keyY] = [null, null];
    return true;
  },
} satisfies Record<string, (a: PictureAnswer) => boolean>;
