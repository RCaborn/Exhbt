import type { Checked } from "@/components/graphs/draw";
import { conditions, match } from "@/components/graphs/draw/slice";
import { Graph } from "@/components/graphs/draw/scene";
import { wholeAgain } from "@/components/graphs/draw/whole";
import { date, number, sized, unit as withUnit } from "@/components/graphs/draw/text";
import type { Fact, PlotData } from "./recipe";
import { between } from "./num";
import { wordNumber } from "./written";
import { formOf, read } from "./forms";
import { about, portionAgain, Ties, titleOf } from "./forms/kit";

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
const CLOCK = /^(\d{1,3}):([0-5]\d)(?::([0-5]\d))?(\.\d{1,3})?$/;
/** "25 min 2 s" for 25:02 is "24 min 50 s" once it is 24:50: the same words, in the units they were said in. Null for anything but a length of time. */
function lengthAgain(say: string, was: string, now: string): string | null {
  const a = CLOCK.exec(was),
    b = CLOCK.exec(now),
    in1 = (u: string) => new RegExp(`\\d\\s*${u}\\b`).test(say);
  if (!a || !b || (!in1("h") && !in1("min") && !in1("s"))) return null;
  // "26 min" is 26:00, or 0:26 where the first number is hours.
  const u = b[3] !== undefined ? ["h", "min", "s"] : in1("h") || (!in1("s") && !Number(a[1])) ? ["h", "min"] : ["min", "s"],
    part = [b[1], b[2], b[3]].slice(0, u.length).map(Number),
    last = u.length - 1;
  return (
    u.flatMap((w, k) => (part[k] || (k === last && b[4]) ? [`${part[k]}${k === last ? (b[4] ?? "") : ""}\u00a0${w}`] : [])).join("\u00a0") ||
    `0\u00a0${u[last]}`
  );
}
/** What everybody in a column comes to: "104 animals taken in". With a group beside it, what each group comes to where they all come to the same: "84 people asked" of a line of answers. */
export function totalOf(data: PlotData, [name, by]: string[]): number | null {
  const c = data.cols.find((q) => q.name === name),
    g = by === undefined ? undefined : data.cols.find((q) => q.name === by);
  if (!c?.v || c.levels || c.type === "date" || (by !== undefined && !g?.levels)) return null;
  const each = new Map<number | null, number>();
  c.v.forEach((v, i) => {
    const k = g ? g.v![i]! : 0;
    each.set(k, (each.get(k) ?? 0) + (v ?? 0));
  });
  const all = [...new Set(each.values())];
  return all.length === 1 ? all[0]! / 10 ** (c.dp ?? 0) : null;
}
/** A form of forms/ after an edit: its numbers are worked out again by their keys, and a title the rows no longer bear out gives way to one of code's own. */
function formAgain(g: Checked): Checked {
  const f = formOf(g.recipe.form)!,
    G = read(g),
    now = new Map(f.facts(G).map((v) => [v.key, v]));
  let gone = false;
  const facts = g.recipe.facts.map((x): Fact => {
      const v = x.key ? now.get(x.key) : undefined;
      if (x.key && !v) gone = gone || g.recipe.title.includes(`{${x.id}}`);
      return !v || near(v.value, x.value)
        ? x
        : (() => {
            const part = portionAgain(x.text, v, g.recipe.title.includes(`{${x.id}} of `));
            if (part === null) gone = gone || g.recipe.title.includes(`{${x.id}}`);
            return { ...x, value: v.value, text: part ?? again(x.text, v.value, x.value) };
          })();
    }),
    next: Checked = { ...g, recipe: { ...g.recipe, facts } },
    N = read(next);
  if (!gone && !f.means(N, { title: titleOf(N) }).length) return next;
  const names = N.col(g.recipe.by)?.levels ?? [],
    title = f.own(N),
    ties = new Ties(f.facts(N), "", g.recipe.table),
    t = ties.tie(title),
    strongs = about(names, title),
    { strongs: _s, note: _n, noteOn: _o, ...rest } = next.recipe;
  return { ...g, recipe: { ...rest, origin: "code", title: t.words, ...(strongs.length ? { strongs } : {}), facts: ties.facts, stated: [] } };
}
export function recounted(g: Checked): Checked {
  if (formOf(g.recipe.form))
    try {
      return formAgain(g);
    } catch {
      return g;
    } // Every cell of a column emptied: the page says there is nothing to draw.
  const data = g.data ?? (g.recipe.data && "in" in g.recipe.data ? g.recipe.data.in : undefined);
  if (!data) return g;
  const names = data.cols.map((c) => c.name),
    col = (n?: string) => data.cols.find((c) => c.name === n);
  const cells = g.recipe.facts.map((f): Fact => {
    // A share of a whole, or what some of its parts come to, is added up again from the rows.
    if (g.recipe.form === "whole" && !f.parts && ["share", "sum", "count"].includes(f.kind)) {
      const a = wholeAgain(new Graph(g.recipe, data), f.where, f.kind),
        value = a ? a.value * (f.step ?? 1) : f.value;
      return !a || near(value, f.value)
        ? f
        : { ...f, value, ...(f.kind === "share" ? { of: a.of } : {}), text: again(f.text, value), ...(f.say ? { say: again(f.say, value) } : {}) };
    }
    if ((f.kind !== "value" && f.kind !== "share") || !f.where || !conditions(f.where, names)) return f;
    const rows = match(data, f.where)?.flatMap((k, i) => (k ? [i] : [])) ?? [],
      c = col(f.cols[0]),
      i = rows[0]!,
      v = rows.length === 1 ? c?.v?.[i] : undefined;
    if (!c || v === null || v === undefined || c.levels) return f;
    if (c.type === "date") return v === f.value ? f : { ...f, value: v, text: c.say?.[i]?.trim() || date(v, "day") };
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
      text = c.unit && !(c.say?.[i] && sized(c.unit)) && !t.includes(c.unit) ? withUnit(t, c.unit) : t;
    return { ...f, value, text, ...(f.say ? { say: lengthAgain(f.say, f.text, text) ?? again(f.say, value, f.value) } : {}) };
  });
  // What was worked out from two of them, or from a whole column, is worked out again.
  const facts = cells.map((f): Fact => {
    const [a, b] = (f.parts ?? []).map((id) => cells.find((q) => q.id === id)),
      total = f.kind === "count" && !f.where && !f.parts ? totalOf(data, f.cols) : null,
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
            : total;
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
