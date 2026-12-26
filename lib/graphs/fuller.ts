import { rowsOf, type Checked } from "@/components/graphs/draw";
import { formOf, read } from "./forms";
import { normaliseUnit } from "./num";
import type { Material } from "./read-all";
import type { Fact } from "./recipe";

/**
 * Two or three dots say less than the file they came from. Where every number of a small plain picture stands on a picture of the file as well, under the same title, the
 * file's own picture is the one to show: a kiln's whole firing with its limit across it, and not the two numbers at the end of the page.
 */
type Num = { v: number; dp: number; unit?: string };
/** The numbers of a plain picture, its limit's among them, where it has two or three of them. */
export function fewNumbers(g: Checked): Num[] | null {
  const r = g.recipe;
  if (r.form !== "few" && !(r.small && ["names", "pair", "sides"].includes(r.small))) return null;
  const level = r.guide?.kind === "level" ? [...r.facts, ...r.stated].find((f) => f.id === r.guide!.at) : undefined,
    digits = (t: string) => /\.(\d+)/.exec(t)?.[1]!.length ?? 0,
    line: Num[] = level ? [{ v: level.value, dp: digits(level.text) }] : [];
  const d = rowsOf(g),
    own: Num[] =
      r.form === "few"
        ? r.y.flatMap((id) => {
            const f = [...r.facts, ...r.stated].find((q) => q.id === id);
            return f ? [{ v: f.value, dp: digits(f.text) }] : [];
          })
        : d.cols
            .filter((c) => r.y.includes(c.name) && c.v && !c.levels)
            .flatMap((c) =>
              c.v!.flatMap((v) => (v === null ? [] : [{ v: v / 10 ** (c.dp ?? 0), dp: c.dp ?? 0, ...(c.unit ? { unit: c.unit } : {}) }])),
            ),
    all = [...own, ...line];
  return all.length >= 2 && all.length <= 3 ? all : null;
}
/** Whether a picture of a file vouches for every one of these numbers, to the digits they were written with. Two small whole numbers turn up anywhere, and are no proof. */
export function holdsAll(g: Checked, nums: readonly Num[]): boolean {
  const f = formOf(g.recipe.form);
  if (!f || !nums.some((n) => n.dp > 0 || Math.abs(n.v) >= 20)) return false;
  const F = f.facts(read(g)),
    is = (n: Num) =>
      F.some(
        (q) =>
          Math.abs(Math.abs(q.value) - Math.abs(n.v)) <= 0.5001 * 10 ** -n.dp &&
          (!n.unit || !q.unit || normaliseUnit(n.unit) === normaliseUnit(q.unit)),
      );
  return nums.every(is);
}
/**
 * The commonest file a student has: one thing read over and over, by the clock or the date. Where a small picture is its highest or lowest reading beside a limit, the readings
 * themselves are the picture, with the limit across them. Given only where exactly one column has that reading at its end, and one row is one moment.
 */
export type RunHeld = { table: string; x: string; y: string; fact: Fact; limit: { value: string; name: string; on: string } };
export function runHolding(g: Checked, m: Material): RunHeld | null {
  const n = fewNumbers(g),
    r = g.recipe,
    level = r.guide?.kind === "level" ? [...r.facts, ...r.stated].find((f) => f.id === r.guide!.at) : undefined;
  // A number and its limit. Two numbers that were both measured are a comparison, and stay one.
  if (!n || n.length !== 2 || !level || !r.guide || r.guide.kind !== "level" || !r.guide.name) return null;
  const own = n[0]!;
  if (!(own.dp > 0 || Math.abs(own.v) >= 20) || own.v === level.value) return null;
  const over = own.v > level.value,
    found = m.tables.flatMap((t) => {
      const rows = t.made ? [] : Array.from({ length: t.n }, (_, i) => i).filter((i) => t.keep[i] !== 0),
        x = t.cols.find((c) => c.type === "date" && !c.made && new Set(rows.map((i) => c.num?.[i])).size > rows.length * 0.95);
      if (rows.length < 12 || !x) return [];
      return t.cols.flatMap((c) => {
        const f =
          c === x || c.made || c.type !== "number" || (own.unit && c.unit && normaliseUnit(own.unit) !== normaliseUnit(c.unit))
            ? undefined
            : m.facts.find(
                (q) => q.table === t.id && q.kind === (over ? "max" : "min") && q.cols.length === 1 && q.cols[0] === c.name && !q.conds.length,
              );
        return f && Math.abs(f.value - own.v) <= 0.5001 * 10 ** -own.dp ? [{ t, x, c, f }] : [];
      });
    });
  if (found.length !== 1) return null;
  const { t, x, c, f } = found[0]!;
  return {
    table: t.id,
    x: x.name,
    y: c.name,
    fact: { id: f.id, kind: f.kind, table: t.id, cols: [c.name], value: f.value, text: f.text, from: "all" },
    limit: { value: level.text, name: r.guide.name, on: "values" },
  };
}
