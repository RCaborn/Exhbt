import { rowsOf, type Checked } from "./draw";
import { formOf, read } from "./forms";
import { normaliseUnit } from "./num";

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
