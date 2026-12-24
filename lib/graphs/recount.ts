import type { Checked } from "@/components/graphs/draw";
import { conditions, match } from "@/components/graphs/draw/slice";
import { number, unit as withUnit } from "@/components/graphs/draw/text";
import type { Fact } from "./recipe";
import { between } from "./slots";
import { wordNumber } from "./written";

/**
 * The same graph with its facts read off its rows again, so an edited cell changes the words that give it. A title
 * that gave a number with fewer decimals, without its minus or in words goes on doing so.
 */
const FIRST = /[-\u2212]?\d[\d,]*(?:\.\d+)?/,
  SMALL = ["nought", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"],
  places = (t: string): number => /\.(\d+)/.exec(t)?.[1]!.length ?? 0,
  near = (a: number, b: number) => Math.abs(a - b) < 1e-9 * Math.max(1, Math.abs(a));
function again(text: string, now: number, was?: number): string {
  // "£42,000" over a column in £k goes on in pounds.
  const n = wordNumber(text),
    had = Number((FIRST.exec(text)?.[0] ?? "").replace(/,/g, "").replace("\u2212", "-")),
    k = n === null && was && had ? Math.log10(Math.abs(had / was)) : 0,
    value = now * 10 ** ([3, 6, -3, -6].find((z) => Math.abs(k - z) < 0.02) ?? 0);
  if (n === null) return text.replace(FIRST, number(/[-\u2212]\d/.test(text) ? value : Math.abs(value), places(text)));
  const w = SMALL[Math.round(Math.abs(value))],
    t = w && Math.abs(value) % 1 === 0 ? w : number(Math.abs(value), Math.abs(value) % 1 ? 1 : 0);
  return /^[A-Z]/.test(text) ? t.charAt(0).toUpperCase() + t.slice(1) : t;
}
export function recounted(g: Checked): Checked {
  const data = g.data ?? (g.recipe.data && "in" in g.recipe.data ? g.recipe.data.in : undefined);
  if (!data) return g;
  const names = data.cols.map((c) => c.name),
    col = (n?: string) => data.cols.find((c) => c.name === n);
  const cells = g.recipe.facts.map((f): Fact => {
    if ((f.kind !== "value" && f.kind !== "share") || !f.where || !conditions(f.where, names)) return f;
    const rows = match(data, f.where)?.flatMap((k, i) => (k ? [i] : [])) ?? [],
      c = col(f.cols[0]),
      i = rows[0]!,
      v = rows.length === 1 ? c?.v?.[i] : undefined;
    if (!c || v === null || v === undefined || c.levels) return f;
    if (c.type === "date") return v === f.value ? f : { ...f, value: v, text: c.say?.[i]?.trim() || f.text };
    const value = v / 10 ** (c.dp ?? 0);
    if (f.kind === "share") {
      const w = col(g.recipe.y[1]),
        whole = w?.v?.[i];
      if (!whole) return f;
      const of = whole / 10 ** (w!.dp ?? 0),
        pct = (100 * value) / of;
      return near(pct, f.value) ? f : { ...f, value: pct, of, text: again(f.text, pct), ...(f.say ? { say: again(f.say, pct) } : {}) };
    }
    if (near(value, f.value)) return f;
    const t = c.say?.[i]?.trim() || number(value, c.dp ?? 0),
      text = c.unit && !t.includes(c.unit) ? withUnit(t, c.unit) : t;
    return { ...f, value, text, ...(f.say ? { say: again(f.say, value, f.value) } : {}) };
  });
  // What was worked out from two of them, or from a whole column, is worked out again.
  const facts = cells.map((f): Fact => {
    const [a, b] = (f.parts ?? []).map((id) => cells.find((q) => q.id === id)),
      sum = f.kind === "count" && !f.where && !f.parts && f.cols.length === 1 ? col(f.cols[0]) : undefined,
      mid = f.kind === "mean" && !f.where && f.cols.length === 1 ? col(f.cols[0]) : undefined,
      some = (mid?.v ?? []).filter((v): v is number => v !== null);
    // An average stands until a row changes, since the rows were rounded before it was.
    if (mid && some.length) {
      const m = some.reduce((n, v) => n + v, 0) / some.length / 10 ** (mid.dp ?? 0),
        step = 10 ** -places(f.text);
      return Math.abs(m - f.value) <= step * 1.01 || (/:/.test(f.text) && Math.abs(m - f.value) <= 0.02)
        ? f
        : { ...f, value: m, text: /:/.test(f.text) ? f.text : again(f.text, m, f.value) };
    }
    const line = f.kind === "past" && a && !b ? g.recipe.stated.find((s) => s.id === f.against)?.value : undefined,
      value =
        line !== undefined
          ? a!.value - line
          : a && b
            ? f.kind === "count"
              ? a.value + b.value
              : f.kind === "diff"
                ? col(f.cols[0])?.type === "date"
                  ? between(a.value, b.value, f.step ?? 1)
                  : (b.value - a.value) * (f.step ?? 1)
                : f.kind === "percent"
                  ? (100 * (b.value - a.value)) / a.value
                  : f.kind === "ratio"
                    ? Math.max(a.value / b.value, b.value / a.value)
                    : null
            : sum?.v
              ? sum.v.reduce<number>((n, v) => n + (v ?? 0), 0) / 10 ** (sum.dp ?? 0)
              : null;
    return value === null || !Number.isFinite(value) || near(value, f.value) ? f : { ...f, value, text: again(f.text, value, f.value) };
  });
  // The line on the test is typed out, so its own numbers are changed in it one by one.
  let tested = g.recipe.tested;
  for (const [k, f] of facts.entries()) {
    const was = g.recipe.facts[k]!,
      from = was.say ?? was.text,
      to = f.say ?? f.text;
    if (tested && /^N\d+$/.test(f.id) && from !== to)
      tested = tested.replace(new RegExp(`(?<![\\w.,])${from.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\w]|[.,]\\d)`), () => to);
  }
  return { ...g, recipe: { ...g.recipe, facts, ...(tested ? { tested } : {}) } };
}
