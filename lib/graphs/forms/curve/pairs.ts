import { pile } from "@/components/graphs/draw/marks";
import { low, number, say, squash } from "../kit";
import type { logTicks } from "@/components/graphs/draw/scale";
import { agrees, mean, saysOf } from "./shared";
import type { Spot } from "./spots";
import type { Material, Told } from "../types";

/** One thing measured twice along one scale, as two lines: which places print their two numbers, and which stray dot has the student's own words beside it. */
const mid = (v: readonly number[]): number => {
  const s = [...v].sort((a, b) => a - b),
    k = s.length >> 1;
  return s.length % 2 ? s[k]! : (s[k - 1]! + s[k]!) / 2;
};
const BUT = /\b(?:but|while|whereas|only|except|though|although|yet|barely|hardly|unchanged|stayed)\b/i;

/**
 * The place where the two stand furthest apart prints both its numbers. Where the title sets one part against another ("but hardly changed the coldest hour"), so does
 * the place where they stand closest. A place whose two numbers the write-up prints comes before one that has none of its own.
 */
export function pairSpots(
  X: readonly number[],
  Y: readonly number[],
  who: readonly string[],
  from: readonly string[] | null,
  told: Told,
  m: Material,
  o: { median: boolean; dp: number; unit?: string },
): Spot[] {
  const W = [...new Set(who)];
  if (W.length < 2 || W.length > 5) return [];
  const at = new Map<number, number[][]>();
  X.forEach((x, i) =>
    (at.get(x) ??
      at
        .set(
          x,
          W.map(() => []),
        )
        .get(x)!)[W.indexOf(who[i]!)]!.push(Y[i]!),
  );
  const mid1 = o.median ? mid : mean,
    said = saysOf(m).filter((w) => w.dp > 0 || Math.abs(w.v) >= 10),
    P = [...at]
      .filter(([, q]) => q.every((v) => v.length))
      .map(([x, q]) => {
        const v = q.map(mid1);
        return { x, d: Math.max(...v) - Math.min(...v), told: v.every((y) => said.some((w) => agrees(y, w))) };
      });
  if (P.length < 3) return [];
  const top = Math.max(...P.map((p) => p.d)),
    // A place the write-up prints stands in for the widest only where it is nearly as wide.
    far = [...P].filter((p) => p.told && p.d >= top * 0.75).sort((a, b) => b.d - a.d)[0] ?? P.find((p) => p.d === top)!,
    least = Math.min(...P.map((p) => p.d)),
    near = [...P].filter((p) => p.d <= Math.max(least * 1.5, top * 0.2)).sort((a, b) => Number(b.told) - Number(a.told) || a.d - b.d)[0],
    use = [far, ...(W.length === 2 && BUT.test(told.title) && near && near !== far && near.d < far.d * 0.4 ? [near] : [])],
    dp = (x: number) => (at.get(x)!.some((q) => q.length > 1 && !o.median) ? o.dp + 1 : o.dp),
    out: Spot[] = use.flatMap((p) =>
      W.map(
        (_, k): Spot => ({ kind: "at", at: p.x, axis: "y", dp: Math.min(dp(p.x), o.dp || 1), of: k, words: `at ${say(p.x, dpOf(p.x), o.unit)}` }),
      ),
    );
  // "20 cm, core 3": the one reading the student has a word for.
  const n = told.note;
  if (n?.text && n.on && from) {
    const key = (s: string) =>
        low(squash(s))
          .replace(/[^a-z0-9.]+/g, " ")
          .trim(),
      on = ` ${key(n.on)} `,
      hit = X.flatMap((x, i) => {
        const place = ` ${key(`${x}`)} `;
        return on.includes(place) && on.includes(` ${key(from[i]!)} `) ? [i] : [];
      }),
      // Of the same place in both, the one that strays from its fellows.
      off = (i: number) => Math.abs(Y[i]! - mid(at.get(X[i]!)![W.indexOf(who[i]!)]!)),
      best = hit.sort((a, b) => off(b) - off(a))[0];
    if (best !== undefined && off(best) > top * 0.5 && n.text.split(/\s+/).length <= 9)
      out.push({ kind: "row", at: best, axis: "y", dp: o.dp, of: W.indexOf(who[best]!), words: low(n.text).replace(/[.\s]+$/, "") });
  }
  return out;
}
const dpOf = (v: number): number => Math.min(3, String(v).split(".")[1]?.length ?? 0);
/** Whether the steps along a scale go up by times: 50, 100, 200, 400. */
export const steps = (X: readonly number[]): number[] | null => {
  const s = [...new Set(X)].sort((a, b) => a - b);
  // Rounded steps count as well: 31 to 63 isn't quite twice.
  return s.length >= 4 &&
    s.length <= 12 &&
    s[0]! > 0 &&
    s.every((v, i) => !i || Math.abs(v / s[i - 1]! / (s.at(-1)! / s[0]!) ** (1 / (s.length - 1)) - 1) < 0.04) &&
    s[1]! / s[0]! >= 1.4
    ? s
    : null;
};
/** Such steps are named themselves, every other one where they would run into each other. */
export function stepTicks(s: readonly number[], x: (v: number) => number, wide: (t: string) => number): ReturnType<typeof logTicks> {
  const full = s.map((v) => ({ v, text: number(v, dpOf(v)) })),
    k = s.map((v) => ({ v, text: v >= 1000 && v % 100 === 0 ? `${v / 1000}k` : number(v, dpOf(v)) }));
  let all = full;
  for (const [by, l] of [
    [1, full],
    [1, k],
    [2, full],
    [3, full],
  ] as const) {
    all = l;
    const T = all.filter((_, i) => (all.length - 1 - i) % by === 0);
    if (T.every((t, i) => !i || x(t.v) - x(T[i - 1]!.v) >= (wide(t.text) + wide(T[i - 1]!.text)) / 2 + 7)) return T;
  }
  return all.filter((_, i) => !i || i === all.length - 1);
}
/** How far each reading steps along so that all those at one place are seen. */
export function sideBySide(P: readonly { i: number; x: number; y: number }[], d: number): Map<number, number> {
  const at = new Map<number, (typeof P)[number][]>(),
    out = new Map<number, number>();
  for (const p of P) (at.get(Math.round(p.x)) ?? at.set(Math.round(p.x), []).get(Math.round(p.x))!).push(p);
  for (const q of at.values())
    pile(
      q.map((p) => p.y),
      d,
      14,
    ).forEach((o, k) => out.set(q[k]!.i, o));
  return out;
}
