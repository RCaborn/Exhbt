/** What the picture tests share: a picture off the disk as plain pixels, and answers made up from the truth, right ones and spoilt ones, to stand in for Haiku's. */
import { createRequire } from "node:module";
import type { PictureAnswer } from "../picture/ask";
import type { Pixels } from "../picture/pixels";
const sharp = createRequire(import.meta.url)("sharp") as typeof import("sharp").default;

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
    unsure: "",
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
  return Math.max(...y) - Math.min(...y, t.kind.includes("bars") ? 0 : Infinity) || 1;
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
  for (const b of a.boxes) [b.low, b.lowerQuarter, b.middle, b.upperQuarter, b.high] = [v(b.low), v(b.lowerQuarter), v(b.middle), v(b.upperQuarter), v(b.high)];
  return a;
}
