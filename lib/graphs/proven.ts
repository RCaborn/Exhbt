import { counts, drawn, plural, rowsOf, speak, type Checked } from "@/components/graphs/draw";
import { singularOf } from "./forms/ones";
import { personLike } from "./person";
import { wordNumber } from "./written";
import type { Material } from "./read-all";
import type { Table } from "./table";
import { aboutOf, bareTitle, chanceOf } from "./lifted";
import { chanceSaid } from "./chance";
import { fill, number } from "@/components/graphs/draw/text";
import type { Drawn } from "./plan";

/**
 * Nothing is said under a picture that isn't proven. A count and its noun, "143 students, one dot each", is a claim about the project: it stands only when
 * a column of the file tells those things apart and has exactly that many, or the write-up gives that number for that very word. Otherwise the marks are
 * called readings, which every one of them is, or nothing is said of how many there are.
 */

/** What any row may be called without proof, and what is drawn may be. */
const PLAIN = /^(?:reading|measurement|observation|record|result|value|event|row|entry|point|number|figure|average|mean|median|line|series)$/;
/** A step of time is told apart by a column of dates as well as by one of its own. */
const TIME = /^(?:hour|day|night|date|week|month|quarter|year)$/;

const words = (s: string): string[] =>
  s
    .toLowerCase()
    .replace(/[_\u2019']+/g, " ")
    .match(/[a-z]+/g) ?? [];
/** The word that says what a thing is: "ticket" of "support tickets", "staff" of "staff members". */
const head = (noun: string): string => {
  const w = words(noun);
  return (w.length > 1 && /^(?:members?|people|person)$/.test(w.at(-1)!) ? w.at(-2) : w.at(-1)) ?? "";
};
/** Whether two words are one but for a plural: "corrie" and "corries". */
const same = (a: string, b: string): boolean =>
  !!a && !!b && (a === b || plural(a, 2) === b || plural(b, 2) === a || singularOf(a) === singularOf(b));

/** How many different things a column of the file with this name tells apart, among the rows in use, for every such column. */
function toldApart(noun: string, m: Material): { things: Set<string>; rows: number }[] {
  const w = head(noun);
  return m.tables.flatMap((t: Table) => {
    const rows = Array.from({ length: t.n }, (_, i) => i).filter((i) => t.keep[i] !== 0);
    return t.cols
      .filter((c) => !c.made)
      .filter((c) => {
        const name = words(c.name.replace(/[,(].*$/, "")).filter((q) => !/^(?:id|no|num|number|code|ref|name)$/.test(q));
        return same(name.at(-1) ?? "", w) || (personLike(w) && personLike(c.name)) || (TIME.test(singularOf(w)) && c.type === "date");
      })
      .map((c) => ({ things: new Set(rows.map((i) => (c.raw[i] ?? "").trim()).filter(Boolean)), rows: rows.length }));
  });
}
const safe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** Whether the write-up counts this many of them itself, in one number, "143 students" or "students (n = 143)", or in the parts of one sentence: "53 limpets from the exposed shore and 43 from the sheltered one". */
export function writtenCount(noun: string, n: number, text: string): boolean {
  const w = head(noun);
  if (!w) return false;
  const worth = (q: string) => (/^\d/.test(q) ? Number(q.replace(/,/g, "")) : (wordNumber(q) ?? NaN));
  return text.split(/(?<=[.!?])\s+|\n+/).some((line) => {
    const t = line.replace(/\s+/g, " "),
      all = words(t);
    if (!all.some((q) => same(q, w))) return false;
    if (new RegExp(`\\bn ?= ?${n}\\b`, "i").test(t)) return true;
    const hits: number[] = [];
    // Each number is tried with every word that may be what it counts, so a match doesn't use its sentence up.
    for (const at of t.matchAll(/(?<![\w.,])(?:\d[\d,]*|[a-z]+(?:-[a-z]+)?) /gi)) {
      const v = worth(at[0].trim());
      if (Number.isNaN(v)) continue;
      const after = words(t.slice(at.index + at[0].length).split(/[.,;:()]| (?:of|in|for|per|with|and|or|to|from|at|on|by) /)[0]!).slice(0, 4);
      if (after.some((q) => same(q, w)) && !/^[^.,;:()]*\b(?:each|per|every)\b/i.test(t.slice(at.index + at[0].length))) hits.push(v);
    }
    if (hits.includes(n)) return true;
    const parts = [...t.matchAll(/(?<![\w.,\u2212-])\d[\d,]*(?![\d.%])\b/g)].map((q) => worth(q[0]));
    return hits.length > 0 && parts.length > 1 && parts.reduce((a, b) => a + b, 0) === n;
  });
}
/** Whether there are exactly this many of them on the picture. Where each row of the file is one of them, so is each row that was drawn. */
export function countProven(noun: string, n: number, g: Checked, m: Material): boolean {
  if (PLAIN.test(singularOf(head(noun)))) return true;
  const files = toldApart(noun, m),
    drawnNames = rowsOf(g).cols.map((c) => [...new Set((c.v ?? []).flatMap((v) => (v === null || !c.levels ? [] : [c.levels[v]!])))]);
  return (
    files.some((c) => c.things.size === n || (c.things.size === c.rows && n <= c.rows)) ||
    files.some((c) => drawnNames.some((l) => l.length === n && l.every((name) => c.things.has(name.trim())))) ||
    writtenCount(noun, n, m.text) ||
    m.tables.some((t) => !t.made && t.n > n && writtenCount(noun, t.n, m.text))
  );
}

/* ---------------- the nouns a picture counts by ---------------- */

/** Where a recipe keeps the words it counts by: its own two, and those of the forms that call their cases by another name. */
const NOUNS = ["row", "rows", "ones", "who", "what", "of", "noun"] as const;
/** The numbers a picture gives of these things, in any of its sentences. A dot that "is one student" speaks of as many students as there are dots. */
function claimed(noun: string, sentences: readonly string[], dots: number): number[] {
  const w = safe(noun.toLowerCase().trim()),
    forms = [...new Set([w, safe(plural(noun.toLowerCase().trim(), 2))])].join("|"),
    counted = new RegExp(`(?<![\\d.,])(\\d[\\d,]*) (?:${forms})\\b`, "gi"),
    each = new RegExp(`\\b(?:dot|dash|mark|line)s? (?:is|for|per|a)(?: one| each| a| an)? (?:${forms})\\b`, "i");
  const given = sentences.flatMap((s) => [...s.matchAll(counted)].map((q) => Number(q[1]!.replace(/,/g, ""))));
  return given.length ? given : sentences.some((s) => each.test(s)) ? [dots] : [];
}
/** "14 swimmers" in the write-up, and a column of the file that tells 14 people apart: what each of the 14 marks of a picture is. */
function whoAre(n: number, m: Material): string {
  for (const at of m.text.matchAll(new RegExp(`(?<![\\d.,])(?:${n}|${number(n, 0)}) ((?:[a-z-]+ ){0,3}[a-z-]+)`, "gi")))
    for (const w of at[1]!.toLowerCase().split(" ")) {
      const one = singularOf(w);
      if (one !== w && personLike(one) && toldApart(one, m).some((c) => c.things.size === n)) return one;
    }
  return "";
}
/** Forms that count answers and draw no measured number. */
const counting = (g: Checked): boolean => g.recipe.form === "within" || (g.recipe.form === "grid" && g.recipe.set?.kind === "count");
/** The same picture, with whatever it counts by a word that isn't proven called readings. The rows of a small table have their names beside them, so there nothing is said in its place. */
export function rightNouns(g: Checked, m: Material): Checked {
  const dots = drawn(g),
    title = speak(g).split(". ")[0]!,
    said = [counts(g, dots), counts(g, dots, true), counts(g, dots, "least"), speak(g).slice(title.length)],
    // Two readings of one thing are no reading.
    pairs = g.recipe.form === "agree" && /^(?:two|raters)$/.test(String(g.recipe.set?.kind ?? "")),
    wrong = (v: unknown): v is string =>
      typeof v === "string" &&
      /^[a-z]/i.test(v) &&
      // The rows of a small table have their names printed beside them, and each is a group of whatever was measured.
      !(g.recipe.small && g.recipe.small !== "points" && /^groups?$/i.test(v)) &&
      ((pairs && /^readings?$/i.test(v)) || claimed(v, said, dots).some((n) => !countProven(v, n, g, m))),
    r = g.recipe,
    names: Record<string, string> = { ...r.names },
    set: Record<string, unknown> = { ...r.set };
  const bad = NOUNS.some((k) => wrong(names[k])) || NOUNS.some((k) => wrong(set[k]));
  const unheld = !!r.holds && !holdsProven(r.holds, g, m);
  if (!bad && !unheld) return g;
  // An answer that is a word is a record of the file, a number is a reading, two readings of one thing are a pair, and a line through many of them is a line.
  const who = whoAre(dots, m);
  const one = counting(g)
    ? "record"
    : g.recipe.form === "agree" && who
      ? who
      : g.recipe.form === "agree"
        ? "pair"
        : said.some((s) => /\b(?:an?|one) line each\b/i.test(s))
          ? "line"
          : "reading";
  if (wrong(names.row) || wrong(names.rows)) {
    if (r.small && r.small !== "points") {
      delete names.row;
      delete names.rows;
    } else {
      names.row = one;
      names.rows = `${one}s`;
    }
  }
  // The people who gave the answers are named only where they are counted; an answer is an answer without them.
  if (wrong(set.ones) && !counting(g) && g.recipe.form === "scale") delete set.ones;
  for (const k of NOUNS) if (wrong(set[k])) set[k] = singularOf(words(set[k]).at(-1)!) === words(set[k]).at(-1) ? one : `${one}s`;
  const { holds, ...rest } = r;
  return { ...g, recipe: { ...rest, ...(holds && !unheld ? { holds } : {}), names, ...(r.set ? { set } : {}) } as Checked["recipe"] };
}
/** "31 leaflets" of "31 leaflets in 3 groups": a count and its noun like any other. */
function holdsProven(holds: string, g: Checked, m: Material): boolean {
  const q = /^(\d[\d,]*) (.+)$/.exec(holds);
  return !q || countProven(q[2]!, Number(q[1]!.replace(/,/g, "")), g, m);
}

/* ---------------- chance ---------------- */

/** Whether the write-up itself says that the gap in this title could be chance: in words, by a p-value that settled nothing, or by a range that has no gap at all inside it. */
function doubtWritten(g: Checked, m: Material): boolean {
  const title = fill(g.recipe.title, g.recipe),
    given = chanceOf(`${title} ${Object.values(g.recipe.names).join(" ")}`, m.sentences);
  // Error bars that overlap are what the student saw, and no word of theirs on chance.
  return !!given.p || !!given.range || m.sentences.some((s) => chanceSaid(s.text.replace(/\boverlap\w*/gi, "meet"), title, aboutOf(g)) === "could");
}
const ASKED = /^Your (?:write-up says|numbers say) (?:the|this) gap could be chance\b/;
/** The same picture with no doubt that the write-up hasn't: our own sum of how far the readings scatter is no part of the student's work. */
function rightDoubt(g: Checked, m: Material): Checked {
  if (doubtWritten(g, m)) return g;
  const { unclear: _u, chance: _c, tested, ...rest } = g.recipe,
    line = tested && !m.sentences.some((s) => chanceSaid(s.text) === "could") ? unsaidDoubt(tested) : tested;
  return { ...g, recipe: { ...rest, ...(line ? { tested: line } : {}) } };
}
/** The line about the test without the clause that says it could be chance: "Two floors over six weeks; the fall could be chance". */
const unsaidDoubt = (tested: string): string =>
  tested
    .split(/(?<=[;.,])\s+/)
    .filter((s) => chanceSaid(s) !== "could")
    .join(" ")
    .replace(/[;,\s]+$/, "");

/** One picture with nothing said on it that isn't proven. What one line or row of a picture drawn as asked is called is the planner's own word, and its names are printed: only the dots of a cloud, which have none, are counted by it. */
export const rightWords = (g: Checked, m: Material): Checked =>
  (g.recipe.form as string) === "asked" && g.recipe.set?.shape !== "cloud" ? rightDoubt(g, m) : rightNouns(rightDoubt(g, m), m);
/** Both pictures of a finished graph with nothing said on them that isn't proven, and the person asked nothing that rests on such a doubt. */
export function proven(d: Drawn, m: Material): Drawn {
  const next: Drawn = { ...d };
  for (const k of ["plain", "every"] as const) {
    const g = d[k];
    if (!g) continue;
    // "…, maybe by chance" at the end of a title was put there for the doubt, and goes with it.
    const title = doubtWritten(g, m) ? null : bareTitle(g.recipe.title);
    next[k] = rightWords(title ? { ...g, recipe: { ...g.recipe, title } } : g, m);
  }
  const shown = next.every ?? next.plain;
  if (!shown || doubtWritten(shown, m)) return next;
  next.questions = d.questions.filter((q) => !ASKED.test(q));
  if (d.first && ASKED.test(d.first)) delete next.first;
  return next;
}
