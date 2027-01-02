import type { Laid } from "@/components/graphs/draw";
import type { Ring } from "@/lib/graph-maker/redraw";

/**
 * Theirs beside ours (decision 0058): where each reading stands on both pictures, and the one canvas over the two that
 * draws the rings, the readings on their way across and the one that is picked. No React here: the sheet hands it the
 * elements and asks for a frame.
 */

/** Our drawing's own widths, as the page's stylesheet names them (components/graphs/drawn.ts, WIDTHS). */
export const SIZES = ["phone", "mid", "wide"] as const;

export type Spot = { x: number; y: number };
/** For each of our widths, where each ring's reading stands in the drawing, in the drawing's own pixels. Null where ours has no mark of its own for it. */
export function oursOf(rings: readonly Ring[], drawings: readonly Pick<Laid, "scene">[]): (Spot | null)[][] {
  return drawings.map(({ scene }) => {
    const marks = scene.shown?.marks ?? [];
    const numbers = marks.flatMap((m) => (typeof m.at === "number" ? [m.at] : [])), span = numbers.length ? Math.max(...numbers) - Math.min(...numbers) : 0;
    const left = new Set(marks.keys());
    return rings.map((r) => {
      let best = -1, near = Infinity;
      for (const i of left) {
        const m = marks[i]!;
        if (m.set !== r.set || m.part !== r.part) continue;
        if (typeof r.at === "string" || typeof m.at === "string") {
          if (m.at !== r.at) continue;
          best = i;
          break;
        }
        const off = Math.abs(m.at - r.at);
        if (off < near && off <= 0.01 * span + 1e-9) [best, near] = [i, off];
      }
      if (best < 0) return null;
      left.delete(best);
      return { x: marks[best]!.x, y: marks[best]!.y };
    });
  });
}

/**
 * The drawing of ours that is on show: which of the three widths, and the way from a place in the drawing's own pixels to
 * its place on the screen. The browser is asked for that way (getScreenCTM), never worked out from the picture's box: a
 * drawing shown narrower than it was drawn keeps its height, and stands in the middle of a box that is taller than it,
 * so the box's top is not the drawing's.
 */
export function shownIn(ours: HTMLElement): { size: number; at(x: number, y: number): Spot } | null {
  for (const [size, name] of SIZES.entries()) {
    const svg = ours.querySelector<SVGSVGElement>(`.gx-plot[data-main] > [data-size="${name}"] svg`);
    const box = svg?.getBoundingClientRect(), m = svg?.getScreenCTM();
    if (svg && box && box.width > 0 && m) return { size, at: (x, y) => ({ x: m.a * x + m.c * y + m.e, y: m.b * x + m.d * y + m.f }) };
  }
  return null;
}

export type Rgb = [number, number, number];
/** The colour of their own mark at each ring, read from their picture: the strongest of the few pixels round the place, since a thin line is half paper. Null where it is all paper. */
export function coloursOf(img: HTMLImageElement, rings: readonly Ring[]): (Rgb | null)[] {
  const w = img.naturalWidth, h = img.naturalHeight;
  if (!w || !h) return rings.map(() => null);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return rings.map(() => null);
  try {
    ctx.drawImage(img, 0, 0);
    const reach = Math.max(1, Math.round(w / 500));
    return rings.map((r) => {
      const x = Math.round(r.x * w), y = Math.round(r.y * h), x0 = Math.max(0, x - reach), y0 = Math.max(0, y - reach);
      const side = Math.min(w - x0, 2 * reach + 1), tall = Math.min(h - y0, 2 * reach + 1);
      if (side < 1 || tall < 1) return null;
      const d = ctx.getImageData(x0, y0, side, tall).data;
      let best: Rgb | null = null, most = 40;
      for (let i = 0; i < d.length; i += 4) {
        const strength = 255 - Math.min(d[i]!, d[i + 1]!, d[i + 2]!);
        if (d[i + 3]! > 200 && strength > most) [best, most] = [[d[i]!, d[i + 1]!, d[i + 2]!], strength];
      }
      return best;
    });
  } catch {
    return rings.map(() => null);
  } finally {
    canvas.width = canvas.height = 0;
  }
}
/** One colour for a set: the one most of its marks have, since a mark under another set's line reads as that line's colour. */
export function commonest(all: readonly (Rgb | null)[]): Rgb | null {
  const groups = new Map<string, Rgb[]>();
  for (const c of all) {
    if (!c) continue;
    const key = c.map((v) => v >> 5).join(" ");
    groups.set(key, [...(groups.get(key) ?? []), c]);
  }
  const most = [...groups.values()].sort((a, b) => b.length - a.length)[0];
  if (!most) return null;
  const mean = (k: 0 | 1 | 2) => Math.round(most.reduce((sum, c) => sum + c[k], 0) / most.length);
  return [mean(0), mean(1), mean(2)];
}

/** How long each part of the crossing takes, in milliseconds: the rings from left to right, a breath, the readings setting off in the same order, and ours coming up under them. */
export const TIMES = { sweep: 850, pop: 170, wait: 700, spread: 620, fly: 820, settle: 320 } as const;
export const LAND = TIMES.wait + TIMES.spread + TIMES.fly;
export const END = LAND + TIMES.settle;

const ease = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2), clamp = (v: number) => Math.max(0, Math.min(1, v));

export type Frame = {
  canvas: HTMLCanvasElement;
  /** The box both pictures stand in, their picture, and ours. */
  pair: HTMLElement;
  theirs: HTMLElement;
  ours: HTMLElement;
  rings: readonly Ring[];
  at: readonly (Spot | null)[][];
  colours: readonly (Rgb | null)[];
  /** The colour a reading has become when it lands on ours, and the ground it lands on. */
  soft: Rgb;
  paper: string;
  /** Milliseconds since the readings set off; past END everything is at rest. */
  t: number;
  /** The reading that is picked, or -1. */
  picked: number;
  /** Whether every reading has a mark of its own on ours to fly to. */
  flies: boolean;
};

/** Where each ring stands on the two pictures, in the pair's own pixels: on theirs, and on ours where it has a mark. */
export function placesOf(f: Pick<Frame, "pair" | "theirs" | "ours" | "rings" | "at">): { a: Spot; b: Spot | null }[] {
  const o = f.pair.getBoundingClientRect(), a = f.theirs.getBoundingClientRect(), shown = shownIn(f.ours);
  return f.rings.map((r, i) => {
    const m = shown ? f.at[shown.size]?.[i] : null, on = m && shown ? shown.at(m.x, m.y) : null;
    return { a: { x: a.left - o.left + r.x * a.width, y: a.top - o.top + r.y * a.height }, b: on ? { x: on.x - o.left, y: on.y - o.top } : null };
  });
}

/** The ring nearest a point of the pair, on either picture, within a finger's reach; or -1. */
export function nearest(f: Pick<Frame, "pair" | "theirs" | "ours" | "rings" | "at">, clientX: number, clientY: number): number {
  const o = f.pair.getBoundingClientRect(), x = clientX - o.left, y = clientY - o.top;
  let best = -1, d = 26 * 26;
  placesOf(f).forEach((p, i) => {
    for (const q of [p.a, p.b]) {
      if (!q) continue;
      const far = (q.x - x) ** 2 + (q.y - y) ** 2;
      if (far < d) [best, d] = [i, far];
    }
  });
  return best;
}

/** Room round the pair for a ring that stands on its very edge. Less than the sheet's own padding, so the canvas never makes the sheet scroll sideways. */
const PAD = 14;
/** One frame of the canvas. */
export function paint(f: Frame): void {
  const o = f.pair.getBoundingClientRect(), ctx = f.canvas.getContext("2d");
  if (!o.width || !ctx) return;
  const dpr = Math.min(3, window.devicePixelRatio || 1), w = o.width + PAD * 2, h = o.height + PAD * 2;
  if (f.canvas.width !== Math.round(w * dpr) || f.canvas.height !== Math.round(h * dpr)) {
    f.canvas.width = Math.round(w * dpr);
    f.canvas.height = Math.round(h * dpr);
    f.canvas.style.cssText = `left:${-PAD}px;top:${-PAD}px;width:${w}px;height:${h}px`;
  }
  ctx.setTransform(dpr, 0, 0, dpr, PAD * dpr, PAD * dpr);
  ctx.clearRect(-PAD, -PAD, w, h);
  const P = placesOf(f), small = o.width < 600, { t, picked } = f;
  const xs = f.rings.map((r) => r.x), first = Math.min(...xs), last = Math.max(...xs), along = xs.map((x) => (last > first ? (x - first) / (last - first) : 0));

  // The rings on theirs, from left to right.
  const r0 = small ? 4.3 : 5.6;
  P.forEach((p, i) => {
    const q = clamp((t - along[i]! * TIMES.sweep) / TIMES.pop);
    if (!q || picked === i) return;
    ctx.globalAlpha = picked < 0 ? 1 : 0.32;
    ctx.beginPath();
    ctx.arc(p.a.x, p.a.y, r0 + (1 - q) * 7, 0, 7);
    ctx.strokeStyle = "rgba(255,255,255,.85)";
    ctx.lineWidth = small ? 2.8 : 3.4;
    ctx.stroke();
    ctx.strokeStyle = "#0e0f12";
    ctx.lineWidth = small ? 1.1 : 1.3;
    ctx.stroke();
  });
  ctx.globalAlpha = 1;

  // The readings on their way from theirs to ours: straight across, since both stand on the same scales.
  if (f.flies && t < END)
    P.forEach((p, i) => {
      const q = clamp((t - TIMES.wait - along[i]! * TIMES.spread) / TIMES.fly);
      if (!q || !p.b) return;
      const e = ease(q), from = f.colours[i] ?? f.soft, c = from.map((v, j) => Math.round(v + (f.soft[j]! - v) * e));
      const x = p.a.x + (p.b.x - p.a.x) * e, y = p.a.y + (p.b.y - p.a.y) * e, r = (small ? 2.4 : 3.1) * (1 + 0.35 * Math.sin(Math.PI * e));
      // Landed, it gives way to our own mark as that comes up under it.
      ctx.globalAlpha = t > LAND ? 1 - clamp((t - LAND) / TIMES.settle) : 1;
      ctx.beginPath();
      ctx.arc(x, y, r + 0.9, 0, 7);
      ctx.fillStyle = f.paper;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x, y, r, 0, 7);
      ctx.fillStyle = `rgb(${c.join(",")})`;
      ctx.fill();
    });
  ctx.globalAlpha = 1;

  // The one that is picked, on both.
  const one = picked >= 0 ? P[picked] : undefined;
  if (one)
    for (const q of [one.a, one.b]) {
      if (!q) continue;
      ctx.beginPath();
      ctx.arc(q.x, q.y, small ? 8.5 : 10, 0, 7);
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 5;
      ctx.stroke();
      ctx.strokeStyle = "#0e0f12";
      ctx.lineWidth = 2.4;
      ctx.stroke();
    }
}

/** A colour of the page as three numbers, whatever way the stylesheet wrote it. */
export function rgbOf(colour: string, fallback: Rgb): Rgb {
  if (!colour.trim()) return fallback;
  const probe = document.createElement("canvas");
  probe.width = probe.height = 1;
  const ctx = probe.getContext("2d");
  if (!ctx) return fallback;
  ctx.fillStyle = "#000";
  ctx.fillStyle = colour.trim();
  ctx.fillRect(0, 0, 1, 1);
  const d = ctx.getImageData(0, 0, 1, 1).data;
  return [d[0]!, d[1]!, d[2]!];
}
