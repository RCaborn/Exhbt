import type { Form } from "./forms/types";
import type { Graph } from "@/components/graphs/draw/scene";
import { isMonth, wordsOf, type Word } from "./alike";
import { layout, rowsOf, type Checked } from "@/components/graphs/draw";
import { fill } from "@/components/graphs/draw/text";
import { stepsOf } from "@/components/graphs/draw/order";
import { formOf, read } from "./forms";
import { cap, inside } from "./laid";
import { normaliseUnit, parseDay, squash } from "./num";
import type { Cell, Copied, Plan } from "./plan";
import { fieldOf, masked, same } from "./said";
import { twice } from "./twice";
import { written } from "./written";

/**
 * Whether a finished picture means something. Everything before this checks that a graph is true; a graph can be true in
 * every number and still tell nobody anything: a line from one topic to another, a count of the sample under a title about
 * what came out, sixteen names in a heap. Each fault says which rule it breaks, in words for the log, and where the person
 * can put it right, with the question to ask them.
 *
 * A fault here keeps a graph off the page, so each one has to be sure. Where code can't tell, the second look is asked
 * (`marksOf` writes its line), and where neither can, the graph stands.
 */
export type Rule = "M1" | "M2" | "M3" | "M4" | "M5" | "M6" | "M7" | "M8" | "M9" | "M10" | "M11";
export type Fault = { rule: Rule; what: string; ask?: string };
/** What the check may use beside the picture: the copied rows it was drawn from, or the view of a file that was asked for. */
export type Around = { p?: Copied | null; file?: Plan["file"] | null; title?: string; finding?: string; measure?: string; text?: string };

const WIDTHS = [340, 720],
  content = (s: string) => wordsOf(s).filter((w) => !w.small && w.n === undefined && !w.code && w.w.length > 2);
const entity = (t: string): string =>
  t
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;|\u00a0/g, " ")
    .replace(/&amp;/g, "&");
/** Every piece of text on the drawing, in the order it was written; the large ones apart. */
function textOn(g: Checked, width: number): { all: string[]; large: string[]; said: string[] } {
  const l = layout(g, width),
    t = [...l.svg.matchAll(/<text\b([^>]*)>([\s\S]*?)<\/text>/g)].map((m) => ({
      cls: /class="([^"]*)"/.exec(m[1]!)?.[1] ?? "",
      t: entity(m[2]!.replace(/<[^>]+>/g, "")),
    }));
  return { all: t.map((x) => x.t), large: t.filter((x) => /\bgx-f\b/.test(x.cls)).map((x) => x.t), said: l.said };
}
const letters = (s: string): string =>
  s
    .toLowerCase()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[^\p{L}\d%]+/gu, "");

/* ---------------- M5: an exception ---------------- */

const EXCEPT = /\b(?:except(?:ed|ing)?(?:\s+for)?|apart from|aside from|other than|save for|bar)\s+(.+)$/i,
  ALL_BUT = /\b(?:all|every\w*|each|none|nobody|nothing|any\w*|no \w+)\b[^,;]*?\bbut\s+(?!not\b)(.+)$/i;
/** What a title sets apart from the rest, in its own words: "the flailed one", "Elm Grove". Null where it names nothing, or only says how many. */
export function exceptionIn(title: string): { words: string; whole: string } | null {
  const t = squash(title).replace(/[.!]$/, ""),
    m = EXCEPT.exec(t) ?? ALL_BUT.exec(t);
  if (!m) return null;
  const whole = m[1]!.replace(/[,;].*$/, "").trim(),
    words = whole
      .replace(/^(?:the|a|an|its|their|our|my|for|in|at|on)\s+/i, "")
      .replace(/\s+ones?$/i, "")
      .trim();
  return !words || !content(words).length || /^(?:one|two|three|four|five|six|a few|few|some|\d+)\b/i.test(words) || words.split(" ").length > 5
    ? null
    : { words, whole };
}
const escaped = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const has = (text: string, words: string): boolean => {
  const t = wordsOf(text);
  return content(words).every((w) => t.some((x) => same(x, w)));
};
/** The row the write-up says it of: the one a sentence names beside those words, or the one the finding is about. */
function setApart(p: Copied, words: string, text: string): { i: number; quote: string } | null {
  const S = squash(text).split(/(?<=[.!?])\s+/),
    named = p.rows.map((r) =>
      S.filter((s) => has(s, words) && has(s, r.name) && new RegExp(`(?<![\\p{L}\\d])${escaped(r.name)}(?![\\p{L}\\d])`, "iu").test(s)),
    ),
    hit = named.flatMap((l, i) => (l.length ? [i] : [])),
    strong = p.rows.findIndex((r) => r.name === p.strong[0]);
  const i = p.strong.length === 1 && hit.includes(strong) ? strong : hit.length === 1 ? hit[0]! : -1;
  return i < 0
    ? null
    : { i, quote: named[i]!.find((s) => new RegExp(`${escaped(p.rows[i]!.name)}\\s+(?:was|were|is|had|has|got)\\s`, "i").test(s)) ?? named[i]![0]! };
}
/**
 * "Wider hedges had more birds, except the flailed one", over dots called H01 to H12. The dot it speaks of gets the words the write-up has for
 * it, "Flailed hard in March", or else the title's own. Rows whose names say it already, and a graph with a note of its own there, stay as they are.
 */
export function exceptNamed(p: Copied, text: string): Copied {
  const e = exceptionIn(p.title);
  if (!e || p.kind === "dates" || p.kind === "whole" || p.rows.length < 3) return p;
  if (p.rows.some((r) => has(r.name, e.words)) || p.across.some((a) => has(a.name, e.words)) || (p.note?.text && has(p.note.text, e.words))) return p;
  const at = setApart(p, e.words, text);
  if (!at) return p;
  const name = p.rows[at.i]!.name,
    rest = new RegExp(`(?:^|[^\\p{L}\\d])${escaped(name)}\\s+(?:was|were|is|had been|has been|got)\\s+(.+)$`, "iu").exec(
      at.quote.replace(/[.!?]$/, ""),
    ),
    cut = rest?.[1]!.split(/,|;|\s[-\u2013\u2014]\s|\s\(|\s(?:and|but|so|because|which|when|while|before|after)\s/)[0]!.trim() ?? "";
  const said =
    cut && has(cut, e.words) && cut.split(" ").length <= 7 && !/\{|\}/.test(cut)
      ? cut
      : `the ${e.words}${/\bones?$/i.test(e.whole) && p.rowIs && !has(e.words, p.rowIs) ? ` ${p.rowIs.toLowerCase()}` : ""}`;
  return {
    ...p,
    note: {
      text: cap(inside(said, text)),
      on: name,
      ...(p.kind === "pairs" || p.kind === "sides"
        ? { at: p.across.at(-1)!.name }
        : p.kind === "lines"
          ? { at: p.across.filter((_, j) => p.rows[at.i]!.cells[j]).at(-1)?.name }
          : {}),
    },
  };
}

/* ---------------- M11: how many of them, over a picture of how much ---------------- */

const SHARE =
    /\b(?:(half|most|a third|a quarter|two thirds|three quarters|few|hardly any)|(\d+(?:\.\d+)?) ?%|(\d+) (?:of|out of|in) (?:the |all )?(\d+))\s+(?:of\s+)?(?:the\s+|all\s+|its\s+)?((?:[a-z-]+\s+){1,6}?)(?:reach|pass|meet|met|clear|exceed|miss|stay|fell|fall|go(?:t|es)?\b|had|ha(?:s|ve)|were|was|are|is|beat)\w*/i,
  UNDER = /\b(?:under|below|less than|short of|miss(?:ed|es)?|fail\w*|too (?:low|dark|cold|little|slow|dry))\b/i,
  NEARLY: Record<string, [number, number]> = {
    half: [0.4, 0.6],
    most: [0.5, 1],
    "a third": [0.27, 0.4],
    "a quarter": [0.19, 0.31],
    "two thirds": [0.6, 0.73],
    "three quarters": [0.69, 0.81],
    few: [0, 0.3],
    "hardly any": [0, 0.15],
  };
/** More readings than anybody counts by eye. */
const MANY = 30;
/** "About half the desk points reached 2%", over sixteen lines of readings: the title counts the readings on each side of a limit, and no line shows a count. */
export function countsReadings(p: Copied): { what: string; under: boolean; of: (share: number, n: number, k: number) => boolean } | null {
  const l = p.limit,
    m = SHARE.exec(p.title);
  if (
    !m ||
    !l ||
    l.on !== "values" ||
    (p.kind !== "lines" && p.kind !== "pairs" && p.kind !== "sides") ||
    p.rows.flatMap((r) => r.cells).filter(Boolean).length < MANY
  )
    return null;
  const f = fieldOf(p);
  if (f && masked(f, p.title.slice(0, m.index)).ents.some((e) => e.of === "row")) return null;
  const what = squash(m[5]!);
  if (!content(what).length) return null;
  const near = m[1] ? NEARLY[m[1].toLowerCase()]! : null;
  return {
    what,
    under: UNDER.test(p.title),
    of: (share, n, k) =>
      near ? share >= near[0] && share <= near[1] : m[2] ? Math.abs(share * 100 - Number(m[2])) < 1.5 : Number(m[3]) === k && Number(m[4]) === n,
  };
}
/** Every reading as one mark, those that reach the limit first and dark: one whole in two parts. Null where the count isn't what the title says. */
export function tallied(p: Copied): Copied | null {
  const c = countsReadings(p);
  if (!c) return null;
  const l = p.limit!,
    V = p.rows
      .flatMap((r) => r.cells)
      .filter((x): x is Cell => !!x)
      .map((x) => x.v),
    over = V.filter((v) => v >= l.v).length,
    under = V.length - over,
    k = c.under ? under : over;
  if (!k || k === V.length || !c.of(k / V.length, V.length, k)) return null;
  const unit = p.unit && !l.text.includes(p.unit) ? (/^[%\u00b0]/.test(p.unit) ? p.unit : `\u00a0${p.unit}`) : "",
    at = `${l.text.trim()}${unit}`,
    up = `${at} or more`,
    down = `Under ${at}`,
    count = (v: number): Cell => ({ v, dp: 0, text: String(v) }),
    both = c.under ? [down, up] : [up, down];
  const { limit: _l, note: _n, unit: _u, tail: _t, acrossName: _a, acrossUnit: _b, others: _o, skipped: _s, average: _v, ...rest } = p;
  return {
    ...rest,
    kind: "whole",
    measure: cap(c.what),
    across: both.map((name) => ({ name })),
    rows: [{ name: cap(c.what), cells: both.map((n) => count(n === up ? over : under)) }],
    rowIs: "",
    rowsAre: c.what,
    strong: [],
    lead: [both[0]!],
    leftOut: [],
  };
}

/* ---------------- the other forms of the same numbers ---------------- */

/** Which of the names across the title is about: the one whose words it uses, or the one that holds its numbers. */
function columnOf(p: Copied): number {
  const T = content(p.title),
    score = p.across.map((a) => {
      const w = content(a.name);
      return w.length ? w.filter((x) => T.some((t) => same(t, x))).length / w.length : 0;
    }),
    top = Math.max(...score),
    n = score.filter((s) => s === top).length;
  if (top > 0.4 && n === 1) return score.indexOf(top);
  const nums = [...p.title.matchAll(/\d[\d,]*(?:\.\d+)?/g)].map((m) => Number(m[0].replace(/,/g, ""))).filter((v) => v !== p.limit?.v),
    held = p.across.map((_, j) => nums.filter((v) => p.rows.some((r) => r.cells[j] && Math.abs(Math.abs(r.cells[j]!.v) - v) < 1e-9)).length),
    most = Math.max(...held);
  return most && held.filter((x) => x === most).length === 1 ? held.indexOf(most) : -1;
}
/** Only the numbers the title is about, one for each thing: one topic's share on every channel. Null where nothing says which they are. */
export function onlyTitle(p: Copied): Copied | null {
  if ((p.kind !== "pairs" && p.kind !== "sides" && p.kind !== "whole" && !(p.kind === "lines" && p.rows.length > 1)) || countsReadings(p))
    return null;
  const j = columnOf(p);
  if (j < 0) return null;
  const rows = p.rows.filter((r) => r.cells[j]);
  if (rows.length < 2) return null;
  const name = p.across[j]!.name,
    { others: _o, skipped: _s, average: _a, acrossName: _n, acrossUnit: _u, lead: _l, note, ...rest } = p,
    measure = has(p.measure, name) ? p.measure : `${p.measure}, ${inside(name)}`;
  return {
    ...rest,
    kind: "dots",
    measure,
    across: [],
    rows: rows.map((r) => ({ name: r.name, cells: [r.cells[j]!] })),
    ...(note && (!note.at || note.at === name) && rows.some((r) => r.name === note.on) ? { note: { text: note.text, on: note.on } } : {}),
  };
}

/* ---------------- M1 for a line of steps ---------------- */

const ORDERED =
    /\b(?:start|begin\w*|end|finish|before|during|after|early|mid(?:dle|way|day)?|late|low\w*|medium|moderate|high\w*|small\w*|large\w*|light|heavy|mild|severe|none|never|rarely|sometimes|often|always|first|second|third|fourth|fifth|last|final|morning|afternoon|evening|night|spring|summer|autumn|winter|mon\w*|tue\w*|wed\w*|thu\w*|fri\w*|sat\w*|sun\w*|primary|secondary|sixth|young\w*|old\w*|dry|damp|wet|cold|cool|warm|hot|near\w*|far\w*|top|bottom|upper|lower|agree|disagree|neutral)\b/i,
  SORTS =
    /\b(?:subject|topic|type|kind|sort|species|brand|make|country|county|town|city|school|gender|sex|category|activity|flavour|colour|genre|channel|shop|store|person|name)s?\b/i;
/** Steps with no order in them: Maths, English and Science under "Subject". The slope from one to the next would mean nothing. Only names that say so themselves are sure; the rest is for the second look. */
const unordered = (names: string[], along: string): boolean =>
  names.length > 2 &&
  SORTS.test(along) &&
  !names.some(
    (n) =>
      /\d/.test(n) ||
      ORDERED.test(n) ||
      isMonth(
        squash(n)
          .toLowerCase()
          .split(/[^a-z]/)[0]!,
      ) ||
      !!parseDay(n) ||
      /^[A-Z]$/.test(n.trim()),
  ) &&
  !stepsOf(names);

/* ---------------- M7: a picture of the sample ---------------- */

const SAMPLE = /^(?:the )?(?:number|count|total(?: number)?) of ([\p{L} -]+?)(?: (?:in|for|per|by|from) (?:each|every)\b.*)?$/iu,
  COUNTED =
    /\b(?:more|most|fewer|fewest|less|least|many|number|count\w*|half|twice|double|tripl\w*|only|majority|minority|rare\w*|common\w*|often|rose|fell|grew|dropped|share)\b|\d/i;
function sample(g: Checked, a: Around): string | null {
  const r = g.recipe,
    y = r.y.length === 1 ? (r.names[r.y[0]!] ?? r.y[0]!) : "",
    m = SAMPLE.exec(squash(y));
  if (!m || !["marks", "few"].includes(r.form)) return null;
  const told = a.title ?? fill(r.title, r),
    noun = m[1]!;
  if (a.measure && has(a.measure, noun)) return null;
  // Counted, and the finding is of how many: "More bikes passed". A title that code wrote for want of one says only what the numbers are.
  if (r.origin === "code" ? !(a.title && COUNTED.test(a.title) && has(a.title, noun)) : !COUNTED.test(told) || !has(told, noun))
    return `the picture counts the ${inside(noun)} that were collected, and the finding is what came out of them`;
  return null;
}

/* ---------------- the check ---------------- */

const askFor = (title: string): string => `Which columns of your files show \u201c${squash(title).replace(/[.]$/, "")}\u201d?`;
/** Every rule the finished picture breaks. None, and it may go on the page. */
export function means(g: Checked, a: Around = {}): Fault[] {
  const own = formOf(g.recipe.form);
  if (own) return ofForm(own, g, a);
  const out: Fault[] = [],
    r = g.recipe,
    { p } = a,
    title = fill(r.title, r),
    add = (rule: Rule, what: string, ask?: string) => {
      out.push({ rule, what, ...(ask ? { ask } : {}) });
    },
    at = WIDTHS.map((w) => textOn(g, w)),
    wide = at.at(-1)!;
  // M1
  if (r.small === "pair") {
    const two = r.y.map((y) => r.names[y] ?? y);
    if (p ? p.kind !== "pairs" : !twice({ across: two.map((name) => ({ name })), rowIs: r.names.row ?? "" }))
      add("M1", `a line joins ${two.join(" to ")}, which aren't one thing measured twice`);
  }
  if (
    p?.kind === "lines" &&
    r.small === "run" &&
    unordered(
      p.across.map((x) => x.name),
      p.acrossName ?? "",
    )
  )
    add(
      "M1",
      `a line runs through ${p.across
        .slice(0, 3)
        .map((x) => x.name)
        .join(", ")}, which have no order`,
    );
  // M4
  if (p && p.rows.length > 1 && ["dots", "pairs", "sides", "lines"].includes(p.kind) && r.mark && !r.steps) {
    const mark = r.facts.find((f) => f.id === r.mark),
      used = r.facts.filter((f) => r.title.includes(`{${f.id}}`) && f.kind === "value"),
      row = (f?: { where?: string }) => p.rows.findIndex((q) => f?.where?.split(" and ").some((c) => c.endsWith(` = ${q.name}`)));
    if (
      mark?.kind === "value" &&
      used.length &&
      used.every((f) => row(f) >= 0) &&
      !used.some((f) => f.id === mark.id || row(f) === row(mark)) &&
      row(mark) >= 0 &&
      !r.strongs?.some((n) => used.some((f) => p.rows[row(f)]!.name === n))
    )
      add("M4", `${mark.text} is printed large for ${p.rows[row(mark)]!.name}, and the title gives ${used.map((f) => f.text).join(" and ")}`);
  }
  // M5: an exception, the rows the title names, and what it is about.
  const e = exceptionIn(title),
    names = [...wide.all, ...Object.values(r.names), ...(r.note ? [fill(r.note, r)] : [])].join(" ");
  if (e && !has(names, e.words) && p && p.rows.length > 2)
    add("M5", `the title sets "${e.whole}" apart, and nothing on the picture is called that`, `Which ${p.rowIs || "one"} is \u201c${e.whole}\u201d?`);
  const f = p ? fieldOf(p) : null;
  if (p && f && p.kind !== "dates") {
    const seen = at.map((t) => letters(t.all.join("")));
    for (const i of new Set(
      masked(f, title)
        .ents.filter((q) => q.of === "row" && q.ks.length === 1)
        .map((q) => q.ks[0]!),
    )) {
      const n = letters(p.rows[i]!.name.replace(/\([^)]*\)/g, " ")),
        first = letters(p.rows[i]!.name.split(/\s+/).slice(0, 1).join(""));
      if (p.rows.length > 1 && p.kind !== "whole" && !seen.every((s) => s.includes(n) || (first.length > 1 && s.includes(first))))
        add("M5", `the title names ${p.rows[i]!.name}, and it has no name on the picture`);
    }
  }
  // A view of a file, or code's own pick, was chosen by a column's name, so the words of the answer say whether it is the right one. Copied rows are held to the title number by number elsewhere.
  if (!p && a.title) {
    const about = content(`${a.title} ${a.measure ?? ""}`),
      shown = content(
        `${names} ${wide.said.join(" ")} ${rowsOf(g)
          .cols.flatMap((c) => c.levels ?? [])
          .slice(0, 60)
          .join(" ")}`.replace(title, " "),
      );
    if (about.length > 1 && !about.some((w) => shown.some((x) => same(x, w))))
      add(
        "M5",
        `the finding is about ${about
          .slice(0, 3)
          .map((w) => w.w)
          .join(", ")}, and nothing on the picture has any of its words`,
        askFor(a.title),
      );
  }
  if (a.file && a.file.y.length && a.title) {
    const on = r.y.map((y) => y.toLowerCase()),
      missing = a.file.y.filter((y) => !on.includes(y.toLowerCase()));
    if (missing.length === a.file.y.length && !a.file.y.some((y) => r.x?.toLowerCase() === y.toLowerCase()))
      add("M5", `${a.file.y.join(" and ")} was asked for, and the picture is of ${r.y.map((y) => r.names[y] ?? y).join(" and ")}`, askFor(a.title));
  }
  // M7
  const s = sample(g, a);
  if (s) add("M7", s, "Which numbers came out of it, one for each group? Copy them into a small table.");
  // M8
  if (p?.kind === "lines" && p.rows.length > 6) {
    const on = at.map((t) => {
      const all = letters(t.all.join(""));
      return p.rows.filter((q) => all.includes(letters(q.name))).length;
    });
    if (Math.max(...on) > 6) add("M8", `${Math.max(...on)} names stand beside the lines`);
  }
  // M11
  if (p && r.form !== "whole" && r.form !== "tail") {
    const c = countsReadings(p);
    if (c)
      add(
        "M11",
        `the title says how many of the ${c.what} are ${c.under ? "under" : "past"} ${p.limit!.text}, and the picture shows how much each one was`,
        `How many of the ${c.what} are ${c.under ? "under" : "at or over"} ${p.limit!.text}${p.unit && !p.limit!.text.includes(p.unit) ? (/^[%\u00b0]/.test(p.unit) ? p.unit : ` ${p.unit}`) : ""}, and how many are there?`,
      );
  }
  return out;
}

/** A form of forms/ answers for its own marks, under the title that stands on it. What every picture owes the finding is asked here: that it is about the same thing, by the file's own words and not by those the answer put on it. */
/** Every word on the picture of a form: what it counts, its names and headings, its rows, and what its numbers are of ("proof stress"). `not`: words that are the answer's own. */
const onIt = (f: Form, q: Graph, names: Record<string, string>, not: (s: string) => boolean = () => false) => {
  const t = f.table(q);
  return content(
    [
      f.count(q, false),
      ...[...Object.values(names), ...t.heads].filter((s) => !not(s)),
      ...t.rows.slice(0, 60).flat(),
      ...f.facts(q).map((v) => v.says),
    ].join(" "),
  );
};
/** Whether a picture the answer didn't name shows what its title says: a number of the picture's own stands in the title, or most of what the title is about can be read off it. */
export function bears(g: Checked, title: string): boolean {
  const f = formOf(g.recipe.form);
  if (!f) return false;
  const shown = onIt(f, read(g), g.recipe.names),
    about = content(title),
    n = about.filter((w) => shown.some((x) => same(x, w))).length;
  return n >= Math.max(1, about.length * (/\{F\d+\}/.test(g.recipe.title) ? 0.25 : 0.6));
}
/** The title gives a heading by its symbol, "pH" or "CO2", which is too short to count as a word. */
const symbolled = (title: string, g: Checked): boolean => {
  const heads =
    Object.values(g.recipe.names)
      .join(" ")
      .match(/\b(?=[a-z\d]*[A-Z])[A-Za-z][A-Za-z\d]{1,3}\b/g) ?? [];
  return heads.some((h) => /[a-z][A-Z]|[A-Z]{2}|[A-Z][a-z]?\d/.test(h) && new RegExp(`(?:^|[^\\w])${h}(?![\\w])`).test(title));
};
/** The title gives a place on the picture's own scale, in its own unit: "above about 160 Hz" of a file of readings along Hz. */
const united = (title: string, g: Checked): boolean =>
  written(title).some(
    (w) =>
      !!w.unit &&
      !/^(?:%|\u00a3|\$|\u20ac)$/.test(w.unit) &&
      (g.data?.cols ?? []).some((c) => {
        if (!c.unit || !c.v || normaliseUnit(c.unit) !== normaliseUnit(w.unit!)) return false;
        const v = c.v.filter((q): q is number => q !== null).map((q) => q / 10 ** (c.dp ?? 0));
        return w.v >= Math.min(...v) && w.v <= Math.max(...v);
      }),
  );
/** What the title is about is a word the file never uses, and the write-up ties the two: "the cover of each seaweed every 5 m" stands beside a file of cover along metres. */
const bridged = (about: Word[], shown: Word[], text: string): boolean =>
  text.split(/(?<=[.!?])\s+|\n+/).some((s) => {
    const w = content(s),
      on = new Set(
        w.flatMap((x) =>
          shown
            .filter((y) => same(x, y))
            .slice(0, 1)
            .map((y) => y.w),
        ),
      );
    return on.size >= 3 && w.some((x) => about.some((y) => same(x, y)));
  });
function ofForm(f: Form, g: Checked, a: Around): Fault[] {
  const q = read(g),
    now = fill(g.recipe.title, g.recipe),
    out = f.means(q, { ...a, title: now });
  if (out.length || !a.title) return out;
  const theirs = (s: string) => !!a.measure && a.measure.startsWith(s);
  const shown = onIt(f, q, g.recipe.names, theirs),
    about = content(`${a.title} ${a.finding ?? ""}`);
  if (
    about.length < 2 ||
    about.some((w) => shown.some((x) => same(x, w))) ||
    symbolled(a.title, g) ||
    united(a.title, g) ||
    bridged(about, shown, a.text ?? "")
  )
    return [];
  return [
    {
      rule: "M5",
      what: `the finding is about ${about
        .slice(0, 3)
        .map((w) => w.w)
        .join(", ")}, and nothing on the picture has any of its words`,
      ask: askFor(a.title),
    },
  ];
}

/* ---------------- what the marks mean, for the second look ---------------- */

const and = (l: string[]): string => (l.length > 1 ? `${l.slice(0, -1).join(", ")} and ${l.at(-1)}` : (l[0] ?? ""));
const COUNTS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"],
  many = (n: number): string => COUNTS[n] ?? String(n);
/** Marks of their own for each of several things, by name. "One line for A and B" was read as a line that joins the two. */
const ofOwn = (names: string[], mark: string, more = "s"): string =>
  names.length > 6
    ? `Each of the ${names.length} has a ${mark} of its own`
    : names.length < 2
      ? `One ${mark}, for ${names[0] ?? "them all"}`
      : `${cap(many(names.length))} separate ${mark}${more}, ${names.length > 2 ? "none of them joined to another" : "not joined to each other"}: one for ${names.join(", another for ")}`;
/** One plain account of the picture, without its title: how many marks there are, whose each one is, and what its length or its place stands for, with one real reading. Written from the recipe, never by the model.
 * `above` is the plan whose numbers the reader has been given: where the picture draws the rows those numbers were worked out from, it says so first. */
export function marksOf(g: Checked, p?: Copied | null, above?: Copied): string {
  const r = g.recipe,
    n = (c?: string) => (c ? (r.names[c] ?? c) : ""),
    d = rowsOf(g),
    by = d.cols.find((c) => c.name === r.by),
    lv = by?.levels ?? [],
    one = p?.rowIs || r.names.row || "",
    what = p?.measure ? `${p.measure}${(p.unit ?? p.tail) ? `, ${p.unit ?? p.tail}` : ""}` : and(r.y.map(n)),
    group = lv.length > 6 ? `each of ${lv.length} ${p?.rowsAre || r.names.rows || "things"}` : lv.length ? and(lv) : one || "each one",
    ys = r.y.map(n);
  const f = formOf(r.form);
  if (f)
    return `${above && d.rows > above.rows.length * Math.max(1, above.across.length) ? "The file's own rows are drawn, and the numbers above are worked out from them. " : ""}${f.count(read(g), false)}`;
  const own = lv.length ? lv : (p?.rows.map((q) => q.name) ?? []),
    at = p?.rows.find((q) => p.strong.includes(q.name) && q.cells.some(Boolean)) ?? p?.rows.find((q) => q.cells.every(Boolean)),
    cell = (k: number) => at?.cells[k]?.text ?? "",
    eg = (say: string, ...k: number[]) => (at && k.every((q) => cell(q)) ? ` So ${say}.` : ""),
    first = ys[0] ?? "the first",
    second = ys[1] ?? "the second";
  switch (r.small ?? r.form) {
    case "names":
      return `${ofOwn(own, "dot")}. How far right a dot stands is ${what}. The names are listed one under another, so any two can be compared.${eg(`the dot for ${at?.name} stands at ${cell(0)}`, 0)}`;
    case "pair":
      return `${own.length > 6 ? `Each of the ${own.length} has a line of its own` : ofOwn(own, "line")}. A line joins two numbers of that same one: ${first}, and then ${second}. The scale is ${what}, and an arrow shows which way each one moved.${eg(`the line for ${at?.name} runs from ${cell(0)} to ${cell(1)}`, 0, 1)}`;
    case "sides":
      return `Each of ${group} has two lines side by side, each starting at nothing: one for ${first}, one for ${second}. No line joins two things. A line's length is ${what}, so the two can be compared within each, and from one to the next.${eg(`for ${at?.name} the ${first} line reaches ${cell(0)} and the ${second} line ${cell(1)}`, 0, 1)}`;
    case "run": {
      const n1 = p?.across.length ?? 0;
      return `${own.length > 1 ? ofOwn(own, "line") : "One line"}. Each line runs along ${n(r.x) || "the steps"}, from left to right, and its height at each step is ${what}.${own.length > 1 ? " The lines stand on one scale, so where one passes another can be seen." : ""}${n1 > 1 ? eg(`the line for ${at?.name} starts at ${cell(0)} (${p!.across[0]!.name}) and ends at ${cell(n1 - 1)} (${p!.across[n1 - 1]!.name})`, 0, n1 - 1) : ""}`;
    }
    case "points":
      return `One dot for each ${one || "thing"}, with its name. How far right it stands is ${n(r.x)}, and how high is ${n(r.y[0])}.`;
    case "whole": {
      const parts = d.cols.find((c) => c.name === r.x)?.levels ?? p?.across.map((a) => a.name) ?? [];
      return `${own.length > 1 ? ofOwn(own, "line") : `One line for ${group}`}, cut into ${parts.length > 6 ? `${parts.length} parts` : and(parts)}. A part's length is its share of the whole${what ? `: ${what}` : ""}. ${r.lead?.length ? `${and(r.lead)} ${r.lead.length > 1 ? "are" : "is"} dark.` : ""}`.trim();
    }
    case "shares": {
      const [part, all] = p?.kind === "shares" ? p.across.map((a) => a.name) : ys,
        share = at && at.cells[0] && at.cells[1]?.v ? Math.round((100 * at.cells[0].v) / at.cells[1].v) : null;
      return `${own.length > 1 ? ofOwn(own, "line") : `One line for ${group}`}. What is drawn is a share, worked out from two counts: how many out of every hundred ${all ? `${inside(all)} were "${part}"` : `were "${part}"`}. All stand on one scale from 0 to 100%, and a longer line is a larger share.${share === null ? "" : ` So the line for ${at!.name} is ${share}% long: ${cell(0)} of ${cell(1)}.`}`;
    }
    case "marks":
    case "nothing":
    case "tail":
      return `One dot for each ${r.names.row || "reading"}${lv.length > 1 ? `, in ${lv.length > 6 ? `a row for ${group}` : `${many(lv.length)} separate rows on one scale: ${lv.join("; ")}`}` : ""}. How far right it stands is ${ys[0]}.${lv.length > 1 ? ` A short bar marks each row's ${(r.centre ?? (r.facts.some((q) => q.kind === "mean" || q.kind === "diff") ? "mean" : "median")) === "mean" ? "average" : "median"}.` : ""}`;
    case "spreads":
      return `${lv.length > 1 ? ofOwn(lv, "curve") : ys.length > 1 ? ofOwn(ys, "curve") : `One curve for ${and(ys)}`}. Where it is high, many readings are close to that number of ${ys[0]}.`;
    case "cloud":
      return `One dot for each ${r.names.row || one || "reading"}. How far right it stands is ${n(r.x)}, and how high is ${ys[0]}.${lv.length > 1 ? ` The shades are ${group}.` : ""}`;
    case "time":
      return `${lv.length > 1 ? ofOwn(lv, "line") : ys.length > 1 ? ofOwn(ys, "line") : `One line for ${and(ys)}`}. It runs along ${n(r.x)}, from left to right, and its height is ${lv.length > 1 || ys.length < 2 ? and(ys) : "the number at each step"}.`;
    case "calendar":
      return `One thin line for each date along ${n(r.x)}. Its height is ${and(ys)}.`;
    case "dated":
      return `One dot for each ${one || "event"}, in order along a line of dates.`;
    default:
      return `One dot for each of ${and(ys)}, on one scale.`;
  }
}
