import type { Fact, Recipe } from "./recipe";
import type { Table } from "./table";
import { plainNumber, round } from "./num";

/**
 * How a number is read aloud on the page: £448, 1,207 ms, 81.3%. The fewest figures that keep its
 * meaning, the same for every number beside it. A figure the student states keeps their decimals
 * under a hundred. The hidden table and the press keep every decimal the sums gave.
 */
type Num = { value: number; text: string; say?: string };
const dpOf = (t: string) => /\.(\d+)/.exec(t)?.[1]!.length ?? 0;
const put = (q: Num, dp: number) => q.text.replace(/[\d,]*\.?\d+/, plainNumber(Math.abs(q.value), dp));
/** Decimals worth reading for one value on its own. */
export function readDp(v: number, own: number): number {
  const a = Math.abs(v);
  return Math.min(own, a >= 100 || a === 0 ? 0 : a >= 10 ? 1 : 2);
}
export function readable(r: Recipe, t?: Table): void {
  const said = new Map(r.stated.map((s) => [s.id, s])),
    sets = new Map<string, { q: Num; want: number; own: number }[]>();
  const level = (f: Fact) => ["mean", "median", "min", "max", "p95"].includes(f.kind);
  const add = (k: string, q: Num, want: number) => {
    const own = dpOf(q.text),
      big = Math.abs(q.value) >= 100;
    (sets.get(`${k}|${big}`) ?? sets.set(`${k}|${big}`, []).get(`${k}|${big}`)!).push({ q, want: Math.min(own, want), own });
  };
  for (const f of r.facts) {
    if (
      !/\d/.test(f.text) ||
      f.kind === "count" ||
      f.kind === "rows" ||
      f.kind === "tail" ||
      (f.cols.length === 1 && /[a-z]{3} \d{4}|\d{4} Q/i.test(f.text))
    )
      continue;
    const s = f.agrees ? said.get(f.agrees) : undefined,
      unit = f.text.replace(/[\d.,\u2212-]/g, "").trim(),
      same = s && Math.abs(Math.abs(s.value) - Math.abs(f.value)) <= Math.abs(f.value) * 0.02 + 1e-9,
      col = t?.cols.find((c) => c.name === f.cols[0]);
    // An average of whole numbers reads as a whole number from ten up.
    const counts = !!col?.num && col.num.every((v) => !Number.isFinite(v) || Number.isInteger(v)),
      own = readDp(f.value, dpOf(f.text)),
      whole = level(f) && Math.abs(f.value) >= 10 && col?.dp === 0 ? 0 : own;
    add(
      `${level(f) ? "level" : f.kind === "diff" || f.kind === "change" ? "gap" : f.id}|${f.cols[0]}|${unit}`,
      f,
      Math.abs(f.value) >= 100 || (counts && Number.isInteger(f.value))
        ? 0
        : same &&
            !(
              f.kind === "value" &&
              r.facts.some(
                (o) =>
                  o !== f &&
                  o.kind === "value" &&
                  o.cols[0] === f.cols[0] &&
                  o.value !== f.value &&
                  round(o.value, dpOf(s.text)) === round(f.value, dpOf(s.text)),
              )
            )
          ? dpOf(s.text)
          : Number.isInteger(f.value) || (Math.abs(f.value) >= 10 && (f.kind === "diff" || f.kind === "change"))
            ? 0
            : whole,
    );
  }
  for (const s of r.stated) if (/\d/.test(s.text) && s.of === undefined) add(s.id, s, Math.abs(s.value) >= 100 ? 0 : dpOf(s.text));
  for (const l of sets.values()) {
    const own = Math.max(...l.map((q) => q.own));
    let dp = Math.max(...l.map((q) => q.want));
    while (dp < own && new Set(l.map((q) => round(q.q.value, own))).size !== new Set(l.map((q) => round(q.q.value, dp))).size) dp++;
    for (const { q, own: mine } of l) {
      const v = put(q, Math.min(dp, mine));
      if (v !== q.text) q.say = v;
      else delete q.say;
    }
  }
}
