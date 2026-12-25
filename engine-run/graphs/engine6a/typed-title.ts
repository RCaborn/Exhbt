import type { F } from "./facts";
import { written } from "./written";

const PART: Record<string, number> = { half: 50, quarter: 25, "three quarters": 75, full: 100, fully: 100, whole: 100 };
/**
 * The student's title over a picture code chose, where the title types a number: "Half shade still averaged 12 cm". It is as true there as it was over theirs when that
 * number is one the picture prints and, where the title says at which step it stands, it is that step's own. Another number in it ("at 28 days") has to be in the material
 * with the word that follows it. The number is tied to the picture's, so an edit changes both. Null: some number in it isn't on the picture, or belongs to another step.
 */
export function tiedTitle(
  title: string,
  seen: readonly F[],
  axis: { name: string; unit?: string } | null,
  text: string,
): { title: string; rest: string; f: F } | null {
  const l = written(title).filter((w) => /\d/.test(w.text)),
    steps: number[] = [],
    share = !!axis && /%|percent/i.test(`${axis.unit ?? ""} ${axis.name}`),
    part = share ? /\b(half|quarter|three[- ]quarters|full|fully|whole)\b/i.exec(title)?.[1] : undefined;
  if (part) steps.push(PART[part.toLowerCase().replace("-", " ")]!);
  if (/[{}]/.test(title)) return null;
  /** "28 days" is no strength: the word after a number says what it counts. */
  const next = (w: (typeof l)[number]) => /^\s?[-\u2010]?\s?([A-Za-z%]+)/.exec(title.slice(w.at + w.text.length))?.[1] ?? "",
    SMALL = /^(?:at|in|by|for|with|and|after|on|to|of|per|from|than|when|while|against|before|over|under|but|as|or|until)$/i;
  const hit = (w: (typeof l)[number]) =>
    seen.filter((f) => {
      const after = next(w);
      if (f.unit && after && !SMALL.test(after) && !f.unit.toLowerCase().startsWith(after.toLowerCase())) return false;
      const v = Number(f.text.replace(/[^\d.\u2212-]/g, "").replace("\u2212", "-")),
        same = Math.abs(v - w.v) <= 0.5 * 10 ** -w.dp + 1e-9;
      return ["mean", "median", "value"].includes(f.kind) && same && (!w.unit || !f.unit || w.unit === f.unit);
    });
  const at = (f: F): number | null => {
    const c = axis ? f.conds.find((q) => q.col === axis.name && q.op === "=") : undefined;
    return c && /^-?[\d.]+\s?\D{0,12}$/.test(c.value) ? parseFloat(c.value) : null;
  };
  let out: { title: string; f: F } | null = null;
  const loose = [];
  for (const w of l) {
    const all = hit(w);
    if (!all.length) {
      if (axis && seen.some((f) => at(f) === w.v) && (!w.unit || !axis.unit || w.unit === axis.unit)) steps.push(w.v);
      else loose.push(w);
      continue;
    }
    if (out) return null;
    const own = all.filter((f) => at(f) !== null && steps.includes(at(f)!)),
      near = own.length ? own : steps.length ? all.filter((f) => at(f) === null) : all;
    if (!near.length) return null;
    const f = [...near].sort((a, b) => Number(b.kind === "mean") - Number(a.kind === "mean"))[0]!,
      typed = title.slice(w.at),
      unit = /^[£$€]?-?[\d.,]*\d(?:\s?(?:%|[A-Za-z\u00b0\u00b5/]+))?/.exec(typed)?.[0] ?? w.text;
    if (new Set(near.map((q) => at(q))).size > 1) return null;
    out = { title: `${title.slice(0, w.at)}{${f.id}}${title.slice(w.at + (f.unit && unit.endsWith(f.unit) ? unit : w.text).length)}`, f };
  }
  // A step named after the number still has to be its own.
  if (out && steps.length && at(out.f) !== null && !steps.includes(at(out.f)!)) return null;
  for (const w of loose) {
    const after = next(w);
    if (!after || !new RegExp(`(?<![\\d.])${w.text.replace(/[^\w.]/g, "\\$&")}[\\s-]?${after.replace(/s$/i, "")}`, "i").test(text)) return null;
  }
  // "Half shade" has been read as the step it is, so the check on shares and fractions has nothing left to say about it.
  return out && { ...out, rest: part && at(out.f) !== null ? out.title.replace(new RegExp(`\\b${part}\\s+`, "i"), "") : out.title };
}
