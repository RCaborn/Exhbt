/**
 * Signs that a PDF paints as small pictures and leaves out of its text.
 *
 * Matplotlib before 3.11 writes its letters in a font of 256 places. A sign outside them, the minus of every axis among them, is painted
 * as a shape beside the number, so the page's text says "30" where the graph says "−30". Here those shapes are put back into the words.
 */
import type { Matrix, Sign } from "./types";
import { ap } from "./small";

/** Stands for a painted letter we don't know, so that no name is taken from words with a hole in them. */
export const HOLE = "\uFFFD";

/** The signs of matplotlib's own font (DejaVu Sans, its slanted and its bold), in thousandths of the letter size: the sign, how far it moves on, its box, its outlines, and the mean of their corners. */
const KNOWN = [
  `−838,106,272,732,355,1,419,313 –500,49,239,451,309,1,250,274 ${String.fromCharCode(0x2014)}1000,49,239,951,309,1,500,274 α659,55,-12,611,559,2,379,224`,
  "β638,94,-208,566,766,2,301,303 γ592,16,-208,562,547,1,224,285 δ612,55,-14,557,742,2,304,384 ε541,65,-14,473,561,1,269,281",
  "ζ544,52,-210,496,760,1,331,194 η634,91,-208,549,560,1,314,317 θ612,55,-11,557,768,3,306,381 κ589,93,0,565,547,1,289,279 λ592,30,0,562,760,1,238,426",
  "μ636,85,-208,612,547,1,390,121 ν559,36,0,512,547,1,344,342 ξ558,52,-210,500,760,1,310,246 π602,36,-19,574,547,1,390,215 ρ635,91,-208,580,560,2,308,224",
  "σ634,55,-14,604,547,2,340,295 τ602,49,0,553,547,1,348,258 φ660,55,-208,602,551,2,328,243 χ578,29,-208,549,547,1,289,169 ψ660,55,-208,602,547,1,328,211",
  "ω837,66,-14,769,547,1,417,278 ϕ660,55,-208,602,760,3,328,273 ϵ615,55,-14,480,560,1,336,273 Γ557,98,0,552,729,1,282,458 Δ684,8,0,676,729,2,342,322",
  "Θ787,56,-14,731,742,3,394,369 Λ684,8,0,676,729,1,342,299 Ξ632,98,0,548,729,3,323,373 Π752,98,0,654,729,1,376,344 Σ632,98,0,568,729,1,321,369",
  "Φ787,56,0,731,729,3,394,364 Ψ787,56,0,732,729,1,394,420 Ω764,38,0,726,738,1,382,284 ≤838,106,0,732,582,2,462,245 ≥838,106,0,732,582,2,376,245",
  "≠838,106,19,732,608,1,419,313 ≈838,106,133,732,494,2,419,314 ∞833,107,112,726,487,3,417,299 √637,30,-20,637,811,1,326,450",
  "∂517,46,-14,471,662,2,259,302 ∑674,12,-192,654,719,1,323,264 →838,57,100,789,527,1,527,313 ←838,49,100,781,527,1,311,313 ↑838,205,0,632,732,1,419,470",
  "↓838,205,-3,632,729,1,419,259 ′227,20,547,203,729,1,97,638 ₀401,42,-7,366,416,2,204,204 ₁401,67,0,346,408,1,182,191 ₂401,46,0,338,416,1,175,231",
  "₃401,48,-7,350,416,1,196,211 ₄401,31,0,369,408,2,232,161 €636,0,-14,570,742,1,278,364 …1000,115,0,885,124,3,500,62 ’318,87,499,230,729,1,158,628",
  "‰1342,55,-14,1287,742,7,673,309 α659,45,-12,645,559,2,370,224 β638,-1,-208,577,766,2,305,303 γ592,74,-208,635,547,1,247,285",
  "δ612,29,-14,557,742,2,308,384 ε541,39,-14,505,561,1,270,278 ζ544,41,-210,590,760,1,315,194 η634,57,-208,587,560,1,342,317",
  "θ612,40,-11,573,768,3,306,381 κ589,40,0,584,547,1,290,279 λ592,-44,0,488,760,1,247,426 μ636,-13,-208,592,547,1,352,122 ν559,89,0,530,547,1,358,342",
  "ξ558,33,-210,563,760,1,305,246 π602,55,-19,615,547,1,380,215 ρ635,16,-208,608,560,2,318,224 σ634,48,-14,659,547,2,346,295 τ602,84,0,606,547,1,345,258",
  "φ660,66,-208,631,551,2,342,243 χ592,-44,-208,622,547,1,289,169 ψ660,59,-208,675,547,1,336,211 ω837,55,-14,778,547,1,420,278",
  "ϕ660,45,-208,610,760,3,328,273 ϵ615,47,-14,532,560,1,336,273 Γ557,27,0,623,729,1,300,458 Δ684,-63,0,605,729,2,334,322 Θ787,45,-14,742,742,3,395,369",
  "Λ684,-63,0,605,729,1,329,299 Ξ632,27,0,619,729,3,325,373 Π752,27,0,725,729,1,372,344 Σ632,27,0,630,729,1,321,369 Φ787,50,0,737,729,3,394,364",
  "Ψ787,78,0,803,729,1,405,420 Ω764,-34,0,731,738,1,365,284 ∂517,46,-14,471,662,2,259,302 −838,106,256,732,371,1,419,313 –500,54,211,446,337,1,250,274",
  "α687,48,-12,645,559,2,395,238 β716,84,-208,671,773,2,381,374 γ681,15,-208,667,547,1,254,299 δ687,43,-14,645,768,2,343,382",
  "ε557,54,-14,493,560,1,290,280 ζ591,43,-208,542,760,1,360,203 η712,84,-208,634,560,1,379,296 θ687,43,-11,645,768,3,344,380 κ710,84,0,655,547,1,339,281",
  "λ633,30,0,603,760,1,235,437 μ736,85,-209,704,547,1,452,136 ν681,15,0,635,547,1,403,342 ξ591,43,-208,542,760,1,342,257 π791,42,-19,732,547,1,476,221",
  "ρ716,84,-208,671,562,2,363,241 σ779,43,-14,727,547,2,389,292 τ638,21,-19,612,547,1,353,224 φ782,64,-208,725,552,2,396,265",
  "χ645,25,-208,620,547,1,323,169 ψ794,65,-208,724,547,1,395,267 ω869,43,-13,826,547,1,435,290 ϕ796,60,-208,729,760,3,395,275",
  "ϵ645,67,-14,550,560,1,396,273 Γ637,92,0,610,729,1,327,439 Δ774,5,0,769,729,2,387,329 Θ850,50,-14,800,742,3,425,367 Λ774,5,0,769,729,1,387,288",
  "Ξ632,98,0,548,729,3,323,370 Π837,92,0,745,729,1,418,329 Σ683,92,0,610,729,1,346,369 Φ850,50,0,800,729,3,425,364 Ψ850,56,0,795,729,1,425,441",
  "Ω850,27,0,823,742,1,425,295",
]
  .join(" ")
  .split(" ")
  .map((s) => ({ str: s[0]!, n: s.slice(1).split(",").map(Number) }));

/**
 * The sign that a form's one filled path is, or null when the form isn't a letter. `m` takes the form's own units to the page, `bbox` is
 * the form's box (for a letter, that of its whole font) and `d` the path as pdf.js packs it.
 */
export function signOf(m: Matrix, bbox: ArrayLike<number> | null | undefined, d: ArrayLike<number>): Sign | null {
  const k = Math.hypot(m[0]!, m[1]!),
    fs = 1000 * k;
  if (!bbox || fs < 2 || fs > 60 || Math.abs(Math.hypot(m[2]!, m[3]!) - k) > 0.02 * k) return null;
  if (bbox[3]! - bbox[1]! < 700 || bbox[2]! - bbox[0]! < 700) return null;
  const x: number[] = [],
    y: number[] = [];
  let outlines = 0,
    curves = 0,
    sx = 0,
    sy = 0;
  for (let i = 0; i < d.length; ) {
    const op = d[i++]!;
    if (op === 4) continue;
    if (op > 4) return null;
    const n = [2, 2, 6, 4][op]!;
    if (op === 0) outlines++;
    if (op > 1) curves++;
    const px = d[i + n - 2]!,
      py = d[i + n - 1]!;
    i += n;
    // an outline's way back to its start isn't another corner
    if (op === 0) [sx, sy] = [px, py];
    else if (px === sx && py === sy) continue;
    x.push(px);
    y.push(py);
  }
  if (x.length < 3) return null;
  const b = [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)],
    w = b[2]! - b[0]!,
    h = b[3]! - b[1]!,
    mean = (v: number[]) => v.reduce((a, q) => a + q, 0) / v.length;
  if (w > 2500 || h > 1600) return null;
  const said = [...b, outlines, mean(x), mean(y)],
    off = (n: number[]) => (n[5] === outlines ? Math.max(...said.map((v, i) => Math.abs(v - n[i + 1]!) / (i < 4 ? 1 : 3))) : Infinity),
    best = KNOWN.reduce((a, q) => (off(q.n) < off(a.n) ? q : a)),
    // in any other font a level bar at half height is a minus or a dash, and both mean the same before a number
    bar = !curves && outlines === 1 && w > 250 && w < 950 && h > 25 && h < 160 && b[1]! > 120 && b[3]! < 480,
    known = off(best.n) <= 5;
  const [ox, oy] = ap(m, 0, 0);
  return {
    str: known ? best.str : bar ? "\u2212" : HOLE,
    x: ox,
    y: oy,
    dx: m[0]! / k,
    dy: m[1]! / k,
    w: ((known ? best.n[0]! : b[2]! + Math.max(0, b[0]!)) * fs) / 1000,
    fs,
  };
}

type Raw = { str: string; x: number; y: number; dx: number; dy: number; w: number; fs: number; n: number };
/** Puts the painted signs back among the words, each where it stands. */
export function withSigns<T extends Raw>(raw: T[], signs: Sign[]): (T | Raw)[] {
  const out: (T | Raw)[] = [...raw];
  for (const s of signs) {
    const on = (r: Raw) => Math.abs(r.dx - s.dx) < 0.01 && Math.abs(r.dy - s.dy) < 0.01 && Math.abs(r.fs - s.fs) < 0.05 * s.fs,
      at = (r: Raw) => (s.x - r.x) * s.dx + (s.y - r.y) * s.dy,
      off = (r: Raw) => Math.abs(-(s.x - r.x) * s.dy + (s.y - r.y) * s.dx);
    const same = out.map((r, i) => ({ r, i, a: at(r) })).filter(({ r }) => on(r) && off(r) < 0.04 * s.fs);
    const inside = same.find(({ r, a }) => a > 0.1 * s.fs && a + s.w < r.w - 0.1 * s.fs),
      sign: Raw = { str: s.str, x: s.x, y: s.y, dx: s.dx, dy: s.dy, w: s.w, fs: s.fs, n: 1 };
    if (inside) {
      // the text was joined across the hole the sign stands in: it goes into the space nearest its place
      const { r, a } = inside,
        want = ((a + s.w / 2) / r.w) * r.str.length,
        gaps = [...r.str.matchAll(/ +/g)].map((q) => q.index + q[0].length / 2),
        i = Math.round(gaps.length ? gaps.reduce((p, q) => (Math.abs(q - want) < Math.abs(p - want) ? q : p)) : want);
      r.str = `${r.str.slice(0, i)} ${s.str} ${r.str.slice(i)}`.replace(/ {2,}/g, " ");
      continue;
    }
    const after = same.filter(({ a }) => a <= 0.1 * s.fs && -a - s.w < 0.5 * s.fs).sort((p, q) => q.a - p.a)[0],
      before = same.filter(({ r, a }) => a > 0 && a - r.w > -0.2 * s.fs && a - r.w < 0.5 * s.fs).sort((p, q) => p.a - q.a)[0];
    if (after) out.splice(after.i, 0, sign);
    else if (before) out.splice(before.i + 1, 0, sign);
    else out.push(sign);
  }
  return out;
}
