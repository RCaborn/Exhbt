import { luckAgain } from "./luck-again";
import type { Checked } from "@/components/graphs/draw";
import { conditions, match } from "@/components/graphs/draw/slice";
import { Graph } from "@/components/graphs/draw/scene";
import { wholeAgain } from "@/components/graphs/draw/whole";
import { date, fill, number, sized, unit as withUnit } from "@/components/graphs/draw/text";
import type { Fact, PlotData } from "./recipe";
import { between } from "./num";
import { again, asWritten, places } from "./retell";
import { lineAgain } from "./lines-again";
import { mended } from "./mended";
import { quoted, stillChance } from "./still-chance";
import { newly, saidCant, type Cant } from "./cant";
import { formOf, read } from "./forms";
import type { Vouched } from "./forms/types";
import { about, portionAgain, callings, Ties, titleOf } from "./forms/kit";

/**
 * The same graph with its facts read off its rows again, so an edited cell changes the words that give it. A title
 * that gave a number with fewer decimals, without its minus or in words goes on doing so.
 */
const near = (a: number, b: number) => Math.abs(a - b) < 1e-9 * Math.max(1, Math.abs(a));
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
/** What an edit has done: the graph as it stands now, and each thing the person has to be told, a sentence or two each. */
export type Edited = {
  g: Checked;
  told: string[];
  /** The cells the edit has made impossible, each with its reason. A page keeps such a value from being saved: every other sentence is about a graph that can stand. */ cant: Cant[];
};
/** The lines that stand with a graph, each worked out again or let go. */
function lines(g: Checked, was: readonly Vouched[], now: readonly Vouched[], told: string[]): Checked {
  const r = { ...g.recipe },
    say = (what: string, q: ReturnType<typeof lineAgain>, line: string) => {
      const [from, to] = q.moved[0] ?? [];
      if (q.line === null)
        told.push(`${what} gave ${from}, which has changed, so it has been taken off: ${quoted(line)} Write it again with the number as it is now.`);
      else if (from) told.push(`${what} gave ${from} and now gives ${to}: ${quoted(q.line)} Is that right?`);
      if (q.doubt.length)
        told.push(
          `${what} says ${q.doubt[0]}, and a number of the graph that was ${q.doubt[0]} has changed. Check that it is still true: ${quoted(line)}`,
        );
    };
  if (r.tested) {
    const q = lineAgain(r.tested, was, now);
    say("The line under the graph", q, r.tested);
    if (q.line === null) delete r.tested;
    else r.tested = q.line;
  }
  if (r.note && /\d/.test(r.note.replace(/\{\w+\}/g, ""))) {
    // A number tied to the picture is worked out with it. One typed into the note is plain letters, as in the line on the test.
    const tied = r.note.match(/\{\w+\}/g) ?? [],
      back = (t: string) => {
        let k = 0;
        return t.replace(/\ue000/g, () => tied[k++]!);
      },
      q = lineAgain(r.note.replace(/\{\w+\}/g, "\ue000"), was, now),
      line = q.line === null ? null : back(q.line);
    say("The note", { ...q, line: line && fill(line, r) }, fill(r.note, r));
    if (line === null) {
      delete r.note;
      delete r.noteOn;
    } else r.note = line;
  }
  if (r.notes?.length) {
    const L = r.notes.map((t) => ({ t, q: lineAgain(t, was, now) }));
    for (const { t, q } of L) say("A note on how it was drawn", { ...q, doubt: [] }, t);
    r.notes = L.flatMap(({ q }) => (q.line === null ? [] : [q.line]));
    if (!r.notes.length) delete r.notes;
  }
  // A sentence of the write-up is a quotation: it is given as it was written or not at all.
  if (r.names.said && lineAgain(r.names.said, was, now).moved.length) {
    const { said: _s, ...names } = r.names;
    void _s;
    r.names = names;
  }
  const w = g.data?.cols.find((c) => c.name === "words" && c.levels),
    stale = (w?.levels ?? []).map((t) => lineAgain(t, was, now).moved.length > 0);
  if (!w || !stale.some(Boolean)) return { ...g, recipe: r };
  for (const [k, t] of w.levels!.entries())
    if (stale[k] && w.v!.includes(k))
      told.push(
        `A sentence from your write-up gives a number that has changed, so a press no longer shows it: ${quoted(t)} Change your write-up too.`,
      );
  return {
    ...g,
    recipe: r,
    data: { ...g.data!, cols: g.data!.cols.map((c) => (c === w ? { ...c, v: c.v!.map((k) => (k !== null && stale[k] ? null : k)) } : c)) },
  };
}
/**
 * A form of forms/ after an edit: its numbers are worked out again by their keys, a title the rows no longer bear out gives way to one of code's own, and so do the
 * lines under it. With `was`, the graph before the edit, every number the picture gave then is known. Without it only those its words used are.
 */
function formAgain(g: Checked, was?: Checked): Omit<Edited, "cant"> {
  const f = formOf(g.recipe.form)!,
    told: string[] = [],
    G = read(g),
    F = f.facts(G),
    now = new Map(F.map((v) => [v.key, v]));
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
    old = was
      ? f.facts(read(was))
      : g.recipe.facts.flatMap((x) => (x.key ? [{ key: x.key, value: x.value, dp: places(x.text), says: now.get(x.key)?.says ?? "" }] : [])),
    next: Checked = lines({ ...g, recipe: { ...g.recipe, facts } }, old, F, told),
    N = read(next),
    // The whole reason comes before the title: "the steps no longer come to the last total" is put right in the rows, and no other title would mend it.
    wrong = f.means(N, { title: titleOf(N) });
  told.push(...wrong.flatMap((w) => (w.ask ? [w.ask] : [])));
  if (!gone && !wrong.length) return { g: next, told };
  const names = N.col(g.recipe.by)?.levels ?? [],
    title = f.own(N),
    ties = new Ties(f.facts(N), "", g.recipe.table, callings(g.data)),
    t = ties.tie(title),
    strongs = about(names, title),
    { strongs: _s, note: _n, noteOn: _o, ...rest } = next.recipe,
    done: Checked = {
      ...next,
      recipe: { ...rest, origin: "code", title: t.words, ...(strongs.length ? { strongs } : {}), facts: ties.facts, stated: [] },
    },
    a = fill((was ?? g).recipe.title, (was ?? g).recipe),
    b = fill(done.recipe.title, done.recipe);
  if (a !== b)
    told.push(`The title said \u201c${a}\u201d, and the numbers no longer show that. It now reads \u201c${b}\u201d. What does the graph show now?`);
  if (next.recipe.note && title !== next.recipe.title) told.push(`The note went with it: ${quoted(fill(next.recipe.note, next.recipe))}`);
  return { g: done, told };
}
/**
 * A graph after somebody has changed its rows, with everything that hangs on them put right or asked about: totals that were the sum of the rows, the numbers in its
 * words, a title that no longer holds, the lines under it, and values that can't be. Hand the page's own sentences in `told` to the person who made the edit.
 * `today` is there for a test.
 */
export function editedAgain(was: Checked, now: Checked, today?: number): Edited {
  const e = editedOnce(was, now, today),
    l = e.g.recipe.luck ? luckAgain(was, e.g) : { g: e.g };
  return { ...e, g: l.g, told: l.told ? [...e.told, l.told] : e.told };
}
function editedOnce(was: Checked, now: Checked, today?: number): Edited {
  if (!formOf(now.recipe.form)) {
    const c = stillChance(was, now);
    return { g: recounted(c.g), told: c.told, cant: [] };
  }
  try {
    const m = mended(was, now),
      c = stillChance(was, m.g),
      q = formAgain(c.g, was),
      no = newly(read(was), read(m.g), today);
    // What is wrong with a cell is said once, and not again as a question about its row.
    return {
      g: q.g,
      cant: no,
      told: [
        ...new Set([
          ...m.told,
          ...c.told,
          ...saidCant(no),
          ...q.told.filter((t) => !(t.endsWith("?") || /^Which/.test(t)) || !no.some((c) => c.name && t.includes(` for ${c.name}?`))),
        ]),
      ],
    };
  } catch {
    return { g: now, told: [], cant: [] };
  }
}
export function recounted(g: Checked, was?: Checked): Checked {
  if (formOf(g.recipe.form))
    try {
      return formAgain(g, was).g;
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
    const t = c.say?.[i]?.trim() || asWritten(f.text, number(value, c.dp ?? 0)),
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
