import { again5, END as AGAIN_END } from "./again5";
import { above, asks, behind } from "./behind";
import { byCode, TITLE_ASK } from "./check";
import { cellKey, copied, readAs, unclocked, type Ask, type Read } from "./copied";
import { aimed } from "./aimed";
import { layout, type Checked } from "./draw";
import { uncoded } from "./coded";
import { again, doubtThere, ownTitle, spotOf, sureOf, titled } from "./headline";
import { laid, lengthSaid, tailSaid } from "./laid";
import { linesOf, lookedAt, lookOf, type Line, type Looked, type Seen } from "./look5";
import { measured, wholeUnit } from "./measure";
import { wayOf } from "./worked";
import { Slots } from "./slots";
import { fill } from "./draw/text";
import { formOf, LIST } from "./forms/all";
import type { Made, Told } from "./forms/types";
import { isOffer, named } from "./offers";
import { denied, othersOf } from "./denies";
import { behindLong, crossed, entire, lessMost, ofOne, ofTwo } from "./entire";
import { withRecasts } from "./recast";
import { anothers } from "./anothers";
import { deep, fromFile, saidLarge, onlyHere, unseen } from "./every";
import { withLevels } from "./stretches";
import { withOut } from "./out";
import { bears, exceptNamed, marksOf, means, onlyTitle, tallied, type Around, type Fault } from "./means";
import { mend } from "./mend";
import { paperOf, planOf as sent, type Paper } from "./paper";
import { plain, spoken } from "./plain";
import type { Behind, Copied, Drawn } from "./plan";
import type { InFile } from "./read";
import { about } from "./likeness";
import { headingUnit, normaliseUnit, parseDay, unitFactor } from "./num";
import { isMonth, sameWord, wordsOf, type Word } from "./alike";
import { bounded } from "./bounds";
import { asWhole, wholeFile, wholeIn, wholeOf } from "./wholes";
import { leaves } from "./titled";
import { twice } from "./twice";
import { written } from "./written";
import { couldBeChance } from "./sure";
import { readAll, type Material } from "./read-all";
import { PLOT_LIMITS, RecipeSchema } from "./recipe";
import { against, runOf, testedOf, type Run } from "./runs";
import { averaged } from "./draw/columns";
import { noRange, shareScale, worthy } from "./worthy";
import { doubtsDown } from "./lifted";
import { askLuck } from "./luckily";
import { gainsaid } from "./gainsaid";
import { runView } from "./run-view";
import { allEqual, atLevel } from "./gates";
import { onlyNamesSized, rightlyCounted } from "./mark-noun";
import { limitApart } from "./ceiling";
import { faced } from "./facing";
import { fewNumbers, holdsAll, runHolding } from "./fuller";
import { halvings, tooSoon } from "./halved";
import { measureMissing } from "./subject-measure";
import { settled } from "./settled";
import { stepsSaid } from "./steps-said";
import { split } from "./splitting";
import { ownDoubt, warned } from "./trust";
import { kept } from "./twin";
import { noFinding } from "./no-finding";
import { swapped, tell } from "./safeguards";
import { middleOf } from "./undrawn";
import { Graph } from "./draw/scene";
import { match } from "./draw/slice";

/**
 * Round five from end to end.
 *
 *   const { system, user, paper } = await planOf(files);     // what the model is sent, and what code checks it against
 *   const more = askAgain(answer, paper);                      // the one follow-up, or null when the answer can stand
 *   const look = lookAt(paper, answer, second);                // the second look: are the words on it true?
 *   const drawn = graphOf(paper.m, paper, answer, second, looked); // the graph, both ways, and what to ask the person
 *
 * The model reads and code checks. An answer that can't be used after the follow-up gives way to the graph code
 * chooses for itself, when a number the write-up says it found comes back from a table (`byCode`), and otherwise to
 * no graph and one question. Nothing handed to these three makes them throw.
 */
type Message = { system: string; user: string; paper: Paper };

/** What the model is sent. A file that breaks the reading is left out, and `paper.cut` and `paper.m.problems` say so. */
export async function planOf(files: InFile[]): Promise<Message> {
  try {
    return await sent(files);
  } catch {
    /* one of them, or two together: found below */
  }
  const good: InFile[] = [],
    bad: string[] = [];
  for (const f of Array.isArray(files) ? files : []) {
    try {
      await sent([...good, f]);
      good.push(f);
    } catch {
      bad.push(String((f as { name?: unknown } | null)?.name ?? "A file"));
    }
  }
  const out = good.length ? await sent(good) : paperOf(await readAll([]));
  for (const n of bad) {
    const s = `${n} can't be read.`;
    out.paper.cut.push(s);
    out.paper.m.problems.push(s);
  }
  return out;
}

/** The one follow-up message, or null when the answer can stand. Only the first answer is ever sent back. */
export function askAgain(answer: unknown, paper: Paper): string | null {
  try {
    const why = safe<string[]>([], "what is asked again", () => reAsked(answer, paper), []),
      base = offerIn(answer, paper) ? null : again5(copied(answer, paper)),
      both = [...why, base ?? AGAIN_END].join(" ");
    return !why.length ? base : both.split(/\s+/).length <= PLOT_LIMITS.againWords ? both : [...why, AGAIN_END].join(" ");
  } catch {
    return null;
  }
}
/** What only the finished picture shows to be wrong, in words for the model: a title that says the end was reached in the time to halve, and one about a measure that isn't drawn. */
function reAsked(answer: unknown, paper: Paper): string[] {
  const a = mend(answer);
  if (!a?.title || a.kind === "none") return [];
  const soon = tooSoon(a.title, paper.text, halvings(paper.m)),
    empty = noFinding(a.title),
    out = [
      ...(soon ? [SOON[soon.kind]] : []),
      ...(empty ? [`Your title says nothing a reader can learn: ${empty}. Say what came out, and of which one.`] : []),
    ];
  /* Rows that were copied can be the wrong measure's as easily as a picture that was named. */ {
    const d = graphOf(paper.m, paper, answer),
      g = d.show === "none" ? undefined : d[d.show],
      not = d.misses.map((m) => /the title is about (.+), which the files measure/.exec(m.what)?.[1]).find(Boolean);
    if (not && (!g || g.recipe.origin === "code"))
      out.push(
        `Your title is about ${short(not, 60)}, and ${a.file ? "the picture you named doesn't draw that" : "the numbers in your rows aren't that"}. ${a.file ? "Name a picture or a view that does, or copy its rows" : "Copy those numbers, or name a picture that draws them"}.`,
      );
  }
  return out;
}
const SOON = {
  halve: "Your title says it was gone in the time it took to fall by half. Say that it halved in that time.",
  double: "Your title says it was full in the time it took to double. Say that it doubled in that time.",
  constant: "Your title says it was over after one time constant, when about a third is still to go. Say how far it had got by then.",
};

/** What the second look is sent about the answer that will be drawn, or null when no rows of it can be. */
export function lookAt(paper: Paper, answer: unknown, second?: unknown): { system: string; user: string; lines: Line[] } | null {
  answer = inWordsOf(answer, paper);
  second = inWordsOf(second, paper);
  try {
    if (offerIn(second, paper) ?? offerIn(answer, paper)) return null;
    const r = better(paper, answer, second, []).best?.r,
      p = r?.plan && r.ask?.shape !== "column" ? gapped(r.plan, r.ask?.numbers ?? []) : null;
    if (!p) return null;
    const d = safe<Drawn | null>([], "the marks", () => graphOf(paper.m, paper, answer, second), null),
      g = d && d.show !== "none" ? d[d.show] : undefined;
    return lookOf(
      p,
      paper,
      r!.doubt,
      g ? marksOf(g, d!.show === "plain" || (p.kind === "shares" && g.recipe.form === "shares") ? p : null, p) : undefined,
    );
  } catch {
    return null;
  }
}

/** The picture of forms/ an answer took, by the code it was listed under. Its rows are never copied, so there is nothing to send back, and nothing in them for the second look to hold the words against. */
function offerIn(answer: unknown, paper: Paper): { a: NonNullable<ReturnType<typeof mend>>; list: ReturnType<typeof named> } | null {
  if (answer === undefined || !paper?.offers?.length) return null;
  let a: ReturnType<typeof mend> = null;
  try {
    a = mend(answer);
  } catch {
    return null;
  }
  if (!a?.file || !isOffer(a.file.form) || (a.kind === "none" && !a.bent.includes("kind was missing"))) return null;
  const list = named(a.file, paper.offers);
  return list.length ? { a, list } : null;
}

type Misses = Drawn["misses"];
const reason = (e: unknown): string => (e instanceof Error ? e.message : String(e)).slice(0, 200);
/** The step's own value, or `other` when it throws: the next way is then taken, and the log says where it broke. */
function safe<T>(misses: Misses, where: string, step: () => T, other: T): T {
  try {
    return step();
  } catch (e) {
    misses.push({ id: "broke", what: `${where}: ${reason(e)}` });
    return other;
  }
}

/* ---------------- which of two answers ---------------- */

/** How far an answer is from one that can be drawn as it stands. A number that isn't the source's weighs most. */
export function faults(r: Read): number {
  if (!r.plan) return r.misses.some((m) => m.id === "file") ? 1 : r.misses.some((m) => m.id === "none") ? 50 : 100;
  const a = r.ask;
  return a
    ? 2 +
        a.numbers.length * 3 +
        a.names.length * 2 +
        a.title.length +
        (a.left.length ? 1 : 0) +
        (a.shape ? 4 : 0) +
        (a.words ? 1 : 0) +
        (a.measure ? 2 : 0)
    : 0;
}

/* ---------------- numbers that never came right ---------------- */

/** Of the numbers given, how many may be wrong before the whole answer is given up. */
const BAD = 0.25;
/** A number that isn't the source's is left as a gap after the follow-up, and the person is asked for it. The number code thinks belongs there isn't drawn: it is another one now and then. */
function gapped(p: Copied, wrong: Ask["numbers"]): Copied | null {
  const at = wrong.filter((w) => w.i !== undefined && w.j !== undefined),
    given = p.rows.flatMap((r) => r.cells).filter(Boolean).length + at.filter((w) => !p.rows[w.i!]?.cells[w.j!]).length;
  if (!at.length) return p;
  if (at.length > Math.max(1, given * BAD)) return null;
  const rows = p.rows.map((r, i) => ({ ...r, cells: r.cells.map((c, j) => (at.some((w) => w.i === i && w.j === j) ? null : c)) })),
    left = rows.flatMap((r) => r.cells).filter(Boolean).length;
  return left < 2 || (p.kind === "shares" && rows.filter((r) => r.cells.every(Boolean)).length < 2) ? null : { ...p, rows };
}

/* ---------------- what the person is asked ---------------- */

const short = (s: string, most = 40): string => (s.length <= most ? s : `${s.slice(0, most - 1).replace(/[\s,;]+\S*$/, "")}\u2026`),
  where = (row: string, at?: string): string => `${short(row)}${at ? `, ${short(at, 24)}` : ""}`;
const wrongAsked = (w: Ask["numbers"][number]): string =>
  `Which number is right for ${where(w.row, w.at)}? We read ${short(w.text, 20)}, ${w.moved ? (w.under ? `which your files give for ${short(w.under)}` : "which your files give for something else") : "which isn't in your files"}.`;
const didAsk = (names: string[]): string =>
  `What did ${names.map((n) => `\u201c${short(n)}\u201d`).join(" and ")} change? A few words for ${names.length > 1 ? "each" : "it"} will do.`;
/** The one question when nothing can be drawn. */
export const FOUND_ASK = "What did you find, in one sentence with its number?";

/* ---------------- a graph the page can draw ---------------- */

const WIDTHS = [340, 720];
/** Characters a database refuses, in names that came straight from a file: nobody can see them, so they go. */
const ODD = /\u0000|[\ud800-\udfff]/gu;
function storable<T>(v: T): T {
  if (typeof v === "string") return v.replace(ODD, "") as T;
  if (Array.isArray(v)) return v.map((x) => (typeof x === "number" || x === null ? x : storable(x))) as T;
  return v && typeof v === "object" ? (Object.fromEntries(Object.entries(v).map(([k, x]) => [k.replace(ODD, ""), storable(x)])) as T) : v;
}
/** The words a column is known by: its heading, its unit apart. */
const heads = (paper: Paper, table: string, y: string): Word[] =>
  wordsOf(paper.m.tables.find((t) => t.id === table)?.cols.find((c) => c.name.toLowerCase() === y.toLowerCase())?.name ?? y).filter(
    (w) => !w.small && w.w.length > 2,
  );
type Door = Around & {
  /** The picture the second look refused. */ skip?: string;
  /** Code found this picture by itself among these files, so it has to hold everything the title names. */ found?: Material;
  /** The files, for what only they can tell: which of their measures the title speaks of. */ m?: Material;
  /** What has been refused so far, shared by every picture of one answer. */ kept: { failed: boolean; faults: Fault[] };
};
const keyOf = (g: Checked): string => `${g.recipe.form}/${g.recipe.small ?? ""}`;
/** Two numbers a row that aren't one thing measured twice stand as two sides from nothing, whoever chose to join them. */
const sided = (g: Checked, p?: Copied | null): Checked => {
  const r = g.recipe;
  return r.small === "pair" && (p ? p.kind === "sides" : !twice({ across: r.y.map((y) => ({ name: r.names[y] ?? y })), rowIs: r.names.row ?? "" }))
    ? { ...g, recipe: { ...r, small: "sides" } }
    : g;
};
/** The graph as it will be stored and drawn, or null when it can't be. */
function stands(
  g0: Checked | null | undefined,
  misses: Misses,
  what: string,
  /** What the picture is drawn from, and the last door: it has to mean something too. */ door?: Door,
): Checked | undefined {
  if (!g0) return undefined;
  const g = door?.m ? safe([], "what a mark is", () => swapped(7, `the marks of ${what}`, g0, rightlyCounted(g0, door.m!, door.text ?? "")), g0) : g0;
  if (door?.skip && door.skip === keyOf(g)) {
    misses.push({ id: "means", what: `${what}: the second look says these marks don't show it` });
    door.kept.failed = true;
    return undefined;
  }
  return safe(
    misses,
    what,
    () => {
      const ok = RecipeSchema.safeParse(g.recipe);
      if (!ok.success) {
        misses.push({ id: "shape", what: `${what}: ${ok.error.issues[0]?.path.join(".")} ${ok.error.issues[0]?.message}` });
        return undefined;
      }
      for (const w of WIDTHS)
        if (layout(g, w).said.some((t) => /^There are no rows to draw/.test(t))) {
          misses.push({ id: "shape", what: `${what}: there is nothing to draw` });
          return undefined;
        }
      const equal = door ? allEqual(g) : null,
        sized = door?.m ? onlyNamesSized(g, door.m) : null,
        /* A picture code gave a title of its own is still asked for the measure the answer's title was about. */ undrawn = door?.m
          ? measureMissing(g, g.recipe.origin !== "code" ? fill(g.recipe.title, g.recipe) : (door.p?.title ?? door.title ?? ""), door.m)
          : null,
        faults = door ? [...means(g, door), ...[equal, undrawn, sized].flatMap((f) => (f ? [f] : []))] : [];
      if (undrawn) tell(1, "stopped", `${what}: ${undrawn.what}`);
      if (sized) tell(10, "stopped", `${what}: ${sized.what}`);
      if (faults.length) {
        misses.push(...faults.map((f) => ({ id: "means", what: `${what}: ${f.rule}: ${f.what}` })));
        door!.kept.failed = true;
        door!.kept.faults.push(...faults);
        return undefined;
      }
      const gone = door?.found ? leaves(g, door.found) : [];
      if (gone.length) {
        misses.push({ id: "means", what: `${what}: the title names ${gone.slice(0, 3).join(" and ")}, and the picture doesn't show that` });
        return undefined;
      }
      return /\\u(?:0000|d[89a-f])/i.test(JSON.stringify([g.recipe, g.data?.cols.map((c) => [c.name, c.levels, c.text])])) ? storable(g) : g;
    },
    undefined,
  );
}
/** A form's own graph, through the same last door as every other. Where nothing else can be drawn either, its question is the one that is asked. */
function formed(make: () => Made | null, misses: Misses, what: string, door: Door): Checked | undefined {
  const d = safe<Made | null>(misses, what, make, null);
  if (!d) return undefined;
  if ("miss" in d) {
    misses.push({ id: "means", what: `${what}: ${d.miss}` });
    if (d.ask) door.kept.faults.push({ rule: "M7", what: d.miss, ask: d.ask });
    return undefined;
  }
  const g = stands(d.g, misses, what, door);
  if (g) misses.push(...g.recipe.misses.map((w) => ({ id: "words", what: w })));
  return g;
}
/** A length of time in the title or the note, said out. On the marks and in the table it stays as it was typed. */
function spelt(g: Checked, p: Copied): Checked {
  if (!p.tail) return g;
  const cells = new Set(p.rows.flatMap((r) => r.cells.flatMap((c) => (c ? [c.text.trim()] : [])))),
    r = g.recipe;
  const out = <T extends { text: string; say?: string; kind?: string; where?: string }>(q: T): T => {
      /* The average of all the rows stands on the graph, beside times written 7:20.4. */ const t =
        q.say || (q.kind === "mean" && !q.where) ? "" : lengthSaid(p, q.text);
      return t ? { ...q, say: t } : q;
    },
    typed = (s: string) => s.replace(/(?<![\d:])\d{1,3}(?::[0-5]\d){1,2}(?:\.\d{1,3})?(?![\d:])/g, (m) => (cells.has(m) && lengthSaid(p, m)) || m);
  return {
    ...g,
    recipe: { ...r, title: typed(r.title), ...(r.note ? { note: typed(r.note) } : {}), facts: r.facts.map(out), stated: r.stated.map(out) },
  };
}
/** "Strength (UTS)" is strength: a short form in brackets after the words it stands for tells a reader who doesn't know it nothing. */
const plainNames = (g: Checked): Checked => ({
  ...g,
  recipe: {
    ...g.recipe,
    names: Object.fromEntries(
      Object.entries(g.recipe.names).map(([k, v]) => [
        k,
        /[a-z]{4,}/.test(v) ? v.replace(/\s*\((?=[A-Z\d]*[A-Z]{2})[A-Z\d]{2,6}\)(?=\s*(?:,|$))/, "") : v,
      ]),
    ),
  },
});
/** What the scales are called: a share by the answer's own words for it, and no limits in a name that the scale doesn't reach. */
function scaled(g: Checked, p: Copied): Checked {
  const r = g.recipe,
    share = r.form === "shares" ? shareScale(p) : undefined,
    top = (y: string) => {
      const c = g.data?.cols.find((q) => q.name === y);
      return c?.v ? Math.max(...c.v.map((v) => (v === null ? 0 : Math.abs(v)))) / 10 ** (c.dp ?? 0) : Infinity;
    },
    out =
      r.form === "marks" && !r.small
        ? Object.fromEntries(
            r.y.flatMap((y) => {
              const n = r.names[y],
                now = n && noRange(n, top(y));
              return now && now !== n ? [[y, now]] : [];
            }),
          )
        : {};
  return share || Object.keys(out).length ? { ...g, recipe: { ...r, names: { ...r.names, ...out, ...(share ? { scale: share } : {}) } } } : g;
}
/** The same plan with the words that got through the checks: every reading is drawn under the very title the rows were given. */
function worded(p: Copied, g: Checked): Copied {
  const r = g.recipe,
    { note, tested, ...rest } = p,
    said = (s?: string) => (s ? fill(s, r).trim() : "");
  return {
    ...rest,
    title: said(r.title),
    ...(note && r.note ? { note: { ...note, text: said(r.note) } } : {}),
    ...(tested && r.tested ? { tested: said(r.tested) } : {}),
  };
}

/** A heading that names no measure: a number, a letter or two, a word that would do for anything. */
const nameless = (name: string, shares: boolean): boolean =>
  !/[A-Za-z\u00c0-\u024f]{3}/.test(name) ||
  (!shares && /^(?:values?|counts?|numbers?|totals?|figures?|n|col(?:umn)?\s*\d*|unnamed.*)$/i.test(name.trim()));

/**
 * "0 m" and "160 m" say how far, not how loud. The unit in the name of a step was taken for the unit of the numbers under it, so they get back the one the
 * answer gave them. One of them written with that unit, or a heading in it over them, and it is their own: a shadow of "12.1 cm" stays in cm, whatever the answer says.
 */
function ofTheStep(p: Copied, a: unknown, paper: Paper): Copied {
  if (!p.unit || p.kind === "cloud" || p.kind === "shares") return p;
  const own = measured(mend(a)?.measure ?? ""),
    is = (u?: string) => !!u && normaliseUnit(u) === normaliseUnit(p.unit!);
  const num = (t: string) => {
      const w = /^\D{0,14}?(\d[\d.,]*)\s*(\S{1,8})?$/.exec(t.trim());
      return w ? { v: Number(w[1]!.replace(/,/g, "")), u: w[2] } : null;
    },
    at = [p.across, p.rows].map((l) => l.map((x) => num(x.name))).find((l) => l.length > 1 && l.every((x) => is(x?.u)));
  if (!own.unit || is(own.unit) || !at) return p;
  const values = p.rows.flatMap((r) => r.cells.flatMap((c) => (c && !at.some((x) => x!.v === Math.abs(c.v)) ? [Math.abs(c.v)] : []))),
    one = (v?: number) => v !== undefined && values.some((x) => Math.abs(x - Math.abs(v)) < 1e-9);
  if (written(paper.text).some((w) => is(w.unit) && one(w.v))) return p;
  for (const { cells } of [...paper.grids, ...paper.long])
    for (const [r, row] of cells.entries())
      for (const [c, x] of row.entries()) {
        const n = num(x),
          alone = row.filter((y) => y.trim()).length === 1;
        if (
          is(n?.u)
            ? one(n!.v)
            : is(headingUnit(x).unit ?? measured(x).unit) && cells.slice(r + 1).some((l) => (alone ? l : [l[c] ?? ""]).some((y) => one(num(y)?.v)))
        )
          return p;
      }
  // Two lengths, or two times: the answer's has to be somewhere in the material, or it is a slip.
  const o = own.unit,
    mine = (u?: string) => !!u && normaliseUnit(u) === normaliseUnit(o);
  if (
    unitFactor(p.unit, o) !== null &&
    !written(paper.text).some((w) => mine(w.unit)) &&
    ![...paper.grids, ...paper.long].some((g) => g.cells.some((l) => l.some((x) => mine(headingUnit(x).unit ?? measured(x).unit)))) &&
    !(paper.text.match(/[([]\s*[^\s()[\]]{1,8}\s*[)\]]/g) ?? []).some((x) => mine(x.slice(1, -1).trim()))
  )
    return p;
  const { tail: _t, ...rest } = p;
  return { ...rest, unit: o, ...(own.tail ? { tail: own.tail } : {}) };
}

/* ---------------- the whole of it ---------------- */

/** How many numbers given twice the look is asked about, at most. */
const HELD = 6;
/** The better of the two answers. `strict` takes no number that stands nearer another name. */
function better(
  paper: Paper,
  answer: unknown,
  second: unknown,
  misses: Misses,
  strict = false,
): { best: { a: unknown; r: Read; first: boolean } | null; many: boolean } {
  const reads: { a: unknown; r: Read; first: boolean }[] = [second, answer].flatMap((a, k) => {
    if (a === undefined) return [];
    const r = safe<Read | null>(misses, "the answer", () => copied(a, paper), null);
    return r ? [{ a, r, first: k === 1 }] : [];
  });
  // A number that comes back the same after a second reading, and is in the source, may be right: code knows only that another name stands nearer. The look is asked.
  const [b, a] = reads,
    moved = (q?: { r: Read }) => (q?.r.ask?.numbers ?? []).filter((n) => n.moved).map(cellKey),
    twice = !strict && paper?.looks && a && b ? new Set(moved(b).filter((k) => moved(a).includes(k))) : null;
  if (twice?.size && twice.size <= HELD) {
    const r = safe<Read | null>(misses, "the answer", () => copied(second, paper, twice), null);
    if (r?.plan && r.doubt?.twice.length) reads.unshift({ a: second, r, first: false });
  }
  const best = reads.reduce<(typeof reads)[number] | null>((b, q) => (!b || faults(q.r) < faults(b.r) ? q : b), null),
    one = reads.find((q) => q.first)?.r.plan;
  if (best && !best.first && best.r.plan && one) best.r.plan = { ...best.r.plan, title: again(one, best.r.plan) };
  return { best, many: reads.length > 1 };
}

/** What the look put right among the names: what the numbers are, what runs along the bottom, what the limit is. Each one is marked for the person, like any it couldn't bear out. */
function righted(p: Copied, paper: Paper, look: Looked, misses: Misses, marked: string[], names: { name: string; there: string }[] = []): Copied {
  let q = p;
  const wrong = (what: string, s: Seen) => misses.push({ id: "words", what: `${what}: ${s.wrong || "the second look says it isn't true"}` }),
    slots = new Slots(p, laid(p), paper),
    /* A number nobody wrote is no mending. */ fits = (s: string, most: number) =>
      !!s && s.split(" ").length <= most && s.length <= PLOT_LIMITS.nameChars * 2 && !slots.unsaid(s).length;
  if (look.measure?.answer === "false") {
    wrong("measure", look.measure);
    if (p.kind !== "cloud" && fits(look.measure.better, 14)) {
      const { name, unit, tail } = measured(look.measure.better),
        clock = tailSaid(p) !== p.tail;
      q = clock ? { ...q, measure: unclocked(name) } : { ...q, measure: name, unit: unit ?? undefined, tail: tail ?? undefined }; // 13:08 is minutes and seconds whatever the words say.
      if (!q.unit) delete q.unit;
      if (!q.tail) delete q.tail;
    }
    marked.push(q.measure);
  } else if (look.measure?.answer === "unsure") marked.push(p.measure);
  if (p.acrossName && look.across?.answer === "false") {
    wrong("across", look.across);
    if (fits(look.across.better, 12)) {
      const own = measured(look.across.better),
        unit = wholeUnit(own);
      q = { ...q, acrossName: own.name, acrossUnit: unit };
      if (!unit) delete q.acrossUnit;
    }
    marked.push(q.acrossName!);
  } else if (p.acrossName && look.across?.answer === "unsure") marked.push(p.acrossName);
  if (p.limit && look.limit?.answer === "false") {
    wrong("limit", look.limit);
    if (fits(look.limit.better, 5) && !/\d/.test(look.limit.better)) {
      q = { ...q, limit: { ...p.limit, name: look.limit.better } };
      marked.push(look.limit.better);
    } else {
      q = { ...q };
      delete q.limit;
    }
  } else if (p.limit && look.limit?.answer === "unsure") marked.push(p.limit.name);
  // A row called something it isn't takes back the table's own name, without the code in front of it: "C no number given".
  for (const n of names) {
    const s = look.names?.find((x) => x.name === n.name)?.seen,
      own = n.there.replace(/^[B-Z]\s+(?=[a-z])/, ""),
      to = own.charAt(0).toUpperCase() + own.slice(1);
    if (s?.answer !== "false" || !to || q.rows.some((r) => r.name === to)) continue;
    wrong("name", s);
    const as = (x: string) => (x === n.name ? to : x);
    q = {
      ...q,
      rows: q.rows.map((r) => ({ ...r, name: as(r.name) })),
      strong: q.strong.map(as),
      ...(q.note ? { note: { ...q.note, on: as(q.note.on) } } : {}),
    };
  }
  return q;
}

/** The words were read against the copied rows already, and against every step in runs.ts. */
const TOLD: Seen = { answer: "true", wrong: "", better: "" };
/** More readings to an average than this and the dots behind it run together into a block: at 80 the line is hard to find on a phone. */
const THICK = 40;
/** The same run over the readings its averages are of, where every step has several of them and the engine's own picture of them all holds. */
function over(run: Run, q: Copied, flat: Checked, material: Material): Checked | null {
  const b = run.b,
    cells = q.rows.flatMap((r) => r.cells);
  if (!b || !/^(?:mean|median)$/.test(b.stat) || cells.length > PLOT_LIMITS.facts || cells.some((c) => !c) || b.n > run.given.length * THICK)
    return null;
  const d = deep(q, b, material, flat.recipe),
    g = d.every,
    r = g?.recipe;
  if (
    !g?.data ||
    !r ||
    d.show !== "every" ||
    r.form !== "cloud" ||
    r.small ||
    fill(r.title, r) !== fill(flat.recipe.title, flat.recipe) ||
    !!r.note !== !!flat.recipe.note
  )
    return null;
  // The copied averages are the ones marked and printed. Each is found again by the line and the step its rows stand at.
  const x = g.data.cols.find((c) => c.name === r.x),
    by = g.data.cols.find((c) => c.name === r.by);
  if ((x?.v?.length ?? 0) > cells.length * THICK) return null;
  const facts = r.facts.flatMap((f) => {
    const i = f.kind === b.stat ? (match(g.data!, f.where)?.indexOf(true) ?? -1) : -1;
    return i < 0 ? [] : [{ id: f.id, x: x?.v?.[i] ?? NaN, k: by?.levels?.[by.v?.[i] ?? -1] ?? "" }];
  });
  const steps = run.given.map((s) => {
    const a = q.across[s.j]!,
      at = (a.at ?? Number(a.name)) * 10 ** (x?.dp ?? 0),
      own = facts.filter((f) => Math.abs(f.x - at) < 1e-6 && (!by || f.k.toLowerCase() === q.rows[s.i]!.name.toLowerCase()));
    return own.length === 1 ? own[0]!.id : "";
  });
  if (steps.some((id) => !id)) return null;
  const all: Checked = {
    ...g,
    recipe: {
      ...r,
      steps,
      ...(flat.recipe.origin === "code" ? { origin: "code" as const, misses: flat.recipe.misses } : {}),
      notes: [...new Set([...q.leftOut, ...(r.notes ?? [])])].slice(0, 8),
    },
  };
  return averaged(new Graph(all.recipe, g.data)) ? all : null;
}
/** The whole run the copied numbers are two or more points of, or nothing where the file holds none, or where the title isn't true of all of it. */
function wholeRun(
  p: Copied,
  r: Checked["recipe"],
  b: Behind | null,
  material: Material,
  paper: Paper,
  misses: Misses,
  door: Door,
): Checked | undefined {
  const { run, why } = runOf(p, b, material, paper),
    no = (what: string) => {
      misses.push({ id: "run", what });
      return undefined;
    };
  if (!run) return no(`no run: ${why}`);
  // A title of code's own names what is drawn, so the whole run gets one of its own.
  const code = r.origin === "code",
    at = run.p.note ? spotOf(run.p) : null,
    words = (code ? null : against(run, run.p.title, paper)) ?? (at ? against(run, run.p.note!.text, paper, at) : null);
  if (words) return no(`the run isn't drawn: ${words}`);
  const { tested: how, ...bare } = run.p,
    tested = how ? testedOf(run, p, how) : "",
    q: Copied = {
      ...bare,
      ...(tested ? { tested } : {}),
      ...(code ? { title: ownTitle(run.p, paper) } : {}),
      /* A title of code's own names no line: the dark one is the one the first picture has. */ ...(code &&
      p.strong.length !== 1 &&
      r.strongs?.length === 2 &&
      run.p.rows.length === 2 &&
      run.p.rows.every((o) => r.strongs!.includes(o.name))
        ? { strong: r.strongs }
        : {}),
    },
    g = plain(q, paper, { title: TOLD, note: TOLD, tested: TOLD }, run.given);
  const is = safe(misses, "the averages", () => middleOf(run.b, q, material), undefined);
  if (is) g.recipe.each = is;
  if (code) {
    g.recipe.origin = "code";
    g.recipe.misses = r.misses;
  }
  if (how && !tested) misses.push({ id: "words", what: `tested: "${how}" says fewer steps than are drawn` });
  const flat = stands(spelt(g, q), misses, "the run", { ...door, p: q }),
    whole = flat ? safe([], "the run's readings", () => over(run, q, g, material), null) : null;
  return (whole && stands(whole, [], "the run's readings")) || flat;
}

/** The write-up says there were this many of them in all: "30 visits", "on each of 30 visits". "Three dips at each depth" are many more dips than three, and three sessions or seven days may be so many for each person or week, so only a count past a dozen is read as all of them. */
const counted = (text: string, noun: string, n: number): boolean => {
  if (n <= 12) return false;
  const said = new RegExp(
    `(?<![\\d.,])${n}\\s+(?:[a-z-]+\\s+)?${noun.replace(/[^a-z ]/g, "")}s\\b(?!\\s+(?:[a-z]+\\s+)?(?:each|every|per|an?)\\b)`,
    "i",
  );
  return text.split(/(?<=[.!?])\s+|\n+/).some((x) => said.test(x) && !/\b(?:each|every|per)\b(?!\s+of\b)/i.test(x));
};
/** Twenty readings at seven distances are not "20 distances": where the places along the foot are what a row is called by, and several rows stand at one place, each is a reading. */
export function byReading(g: Checked, m?: Material): void {
  const r = g.recipe,
    w = (r.names.rows ?? r.names.row ?? "").toLowerCase().replace(/s$/, ""),
    x = g.data?.cols.find((c) => c.name === r.x),
    /* "Visit 4" at each of eight places is eight readings, and none of them is a visit of its own. */ own = m?.tables
      .find((t) => t.id === r.table)
      ?.cols.find((c) => c.name.replace(/_/g, " ").trim().toLowerCase() === w && !c.made);
  if (own && w.length > 2 && !/^(?:reading|measurement|test|trial)$/.test(w)) {
    const seen = own.raw.map((q) => q.trim()).filter(Boolean);
    const kinds = new Set(seen).size;
    // The write-up counts them itself, "30 visits", and there are 231 dots. Where it says nothing, a night in each of six weeks is a night of its own.
    if (kinds * 1.5 <= seen.length && counted(m!.text, w, kinds)) {
      r.names.row = "reading";
      r.names.rows = "readings";
      return;
    }
  }
  if (
    !x ||
    w.length < 3 ||
    /^(?:reading|measurement|test|trial)$/.test(w) ||
    !new RegExp(`\\b${w.replace(/[^a-z ]/g, "")}s?\\b`, "i").test(`${r.x} ${r.names[r.x!] ?? ""}`)
  )
    return;
  const v = (x.v ?? []).filter((q) => q !== null);
  if (new Set(v.map(String)).size * 1.5 <= v.length) {
    r.names.row = "reading";
    r.names.rows = "readings";
  }
}
/** Kept in one place so that a test can put a stand-in where a whole is looked for. */
export const WHOLES = { wholeOf, asWhole, wholeIn, wholeFile };
/* ---------------- the whole behind the numbers ---------------- */

const low = (s: string): string => s.trim().toLowerCase();
/** Steps along a scale: years, months, terms, doses. Six months of sales come to half a year, and what is asked of them is which way they went. */
const alongRun = (names: string[]): boolean =>
  names.length > 1 &&
  names.every(
    (n) =>
      /^[<>\u2264\u2265~]?\s*-?[\d.,]+\s*(?:[a-z\u00b0%\u00b5/]{1,8})?$/i.test(n.trim()) ||
      /\b(?:1[5-9]|20)\d\d\b/.test(n) ||
      /^(?:week|day|month|year|term|hour|minute|quarter|q|visit|round|session|lap)\b\.?\s*\d+$/i.test(n.trim()) ||
      isMonth(low(n).split(/[^a-z]/)[0]!) ||
      /^(?:mon|tue|wed|thu|fri|sat|sun)(?:[a-z]*day)?$/i.test(n.trim()) ||
      /^(?:spring|summer|autumn|winter)\b/i.test(n.trim()) ||
      !!parseDay(n),
  );
/** Amounts that can be added up. Percentages are parts only when they come to a hundred, and averages, rates and scores never are. */
const adds = (q: Copied): boolean =>
  !/\b(?:mean|average|median|rates?|scores?|ratings?|per|each|temperature|speed|prices?|ratio|index|density)\b/i.test(q.measure) &&
  !/[/\u00b0]/.test(q.unit ?? "") &&
  (q.unit !== "%" || q.rows.every((r) => Math.abs(r.cells.reduce((n, c) => n + (c?.v ?? 0), 0) - 100) <= 0.5 * q.across.length + 0.5));
/** The same of a whole out of a file: every percentage of one year, a country each, comes to nothing at all. */
function addsUp(g: Checked): boolean {
  const c = g.data?.cols.find((q) => q.name === g.recipe.y[0]),
    by = g.data?.cols.find((q) => q.name === g.recipe.by);
  if (g.recipe.form !== "whole" || c?.unit !== "%" || !c.v) return true;
  const sums = new Map<unknown, number>();
  c.v.forEach((v, i) => {
    const k = by?.v?.[i] ?? 0;
    if (typeof v === "number") sums.set(k, (sums.get(k) ?? 0) + v / 10 ** (c.dp ?? 0));
  });
  return [...sums.values()].every((v) => Math.abs(v - 100) <= 3);
}
/** The number printed large is the one the title gives, wherever the two are of different rows. */
function largeOf(g: Checked, p: Copied): Checked {
  const r = g.recipe,
    row = (f?: { where?: string }) => p.rows.findIndex((q) => f?.where?.split(" and ").some((c) => c.endsWith(` = ${q.name}`))),
    f = r.facts.find((q) => q.id === r.mark),
    used = r.facts.filter((q) => q.kind === "value" && r.title.includes(`{${q.id}}`)),
    rows = [...new Set(used.map(row))];
  if (
    p.rows.length < 2 ||
    !["names", "pair", "sides", "run"].includes(r.small ?? "") ||
    f?.kind !== "value" ||
    row(f) < 0 ||
    rows.length !== 1 ||
    rows[0]! < 0 ||
    rows[0] === row(f) ||
    r.strongs?.includes(p.rows[rows[0]!]!.name)
  )
    return g;
  return { ...g, recipe: { ...r, mark: used.at(-1)!.id, strong: p.rows[rows[0]!]!.name } };
}
/** The parts a whole is about: those the answer picks out, those the title names, or the largest, and never all of them. */
function led(q: Copied, p: Copied): Copied | null {
  const names = q.across.map((a) => a.name),
    of = (l: string[]) => names.filter((n) => l.some((x) => low(x) === low(n))),
    ok = (l: string[]) => l.length > 0 && l.length < names.length;
  if (names.length < 2) return null;
  const by = [q.lead ?? [], of([...(p.lead ?? []), ...p.strong]), of(safe([], "the parts", () => spoken({ ...p, kind: "dots" }, p.title), []))].find(
      ok,
    ),
    row = q.rows.find((r) => p.strong.includes(r.name)) ?? q.rows[0],
    top = row ? row.cells.reduce((b, c, j) => ((c?.v ?? -1) > (row.cells[b]?.v ?? -1) ? j : b), 0) : 0;
  return { ...q, lead: by ?? [names[top]!], strong: q.strong.filter((n) => q.rows.some((r) => r.name === n)) };
}
/** Whether the parts that were given are all there is: percentages that come to a hundred. */
const fills = (p: Copied): boolean =>
  p.kind === "whole" &&
  p.rows.every((r) => r.cells.every(Boolean)) &&
  (p.unit === "%"
    ? p.rows.every((r) => Math.abs(r.cells.reduce((n, c) => n + c!.v, 0) - 100) <= 0.6 * p.across.length + 0.5)
    : p.rows.every((r) => r.cells.every((c) => c!.v >= 0)));
/**
 * A share says little without the rest of its whole. Where a file has every item, or the table has the other parts, the whole of it is drawn. Numbers
 * that are surely one thing measured twice keep their line, unless some of their whole was never copied.
 */
function whole(p: Copied, paper: Paper, material: Material, misses: Misses): { every?: Checked; plain?: Copied } | null {
  if (p.kind === "cloud" || p.kind === "dates" || p.kind === "lines") return null;
  const held = new Set([...p.across.map((a) => a.name), ...p.rows.map((r) => r.name)].map(low)),
    more = (parts: string[]) => p.kind !== "pairs" || parts.some((n) => !held.has(low(n)));
  const w = safe(misses, "the whole", () => WHOLES.wholeOf(p, material), null),
    g = w ? safe(misses, "the whole", () => WHOLES.asWhole(p, w, material), null) : null;
  if (
    w &&
    g &&
    addsUp(g) &&
    !alongRun(g.data?.cols.find((c) => c.name === g.recipe.x)?.levels ?? []) &&
    (p.kind !== "shares" ||
      p.rows.every(
        (r) => w.wholes.length > 1 && (g.data?.cols.find((c) => c.name === g.recipe.by)?.levels ?? []).some((n) => low(n) === low(r.name)),
      )) &&
    more(g.data?.cols.find((c) => c.name === g.recipe.x)?.levels ?? [])
  )
    return { every: g };
  /* "261 of 8,823" has its whole already: how-to posts' share of all the clicks is another thing. */ const apart = (names: string[]) =>
    p.kind !== "shares" || p.rows.every((r) => names.some((n) => low(n) === low(r.name)));
  const q = safe(misses, "the whole", () => WHOLES.wholeIn(p, material), null),
    l = q && adds(q) && !alongRun(q.across.map((a) => a.name)) && apart(q.rows.map((r) => r.name)) ? led(q, p) : null;
  if (l && more(l.across.map((a) => a.name))) return { plain: l };
  if (fills(p)) {
    const own = led(p, p);
    if (own) return { plain: own };
  }
  return null;
}

/** Everything about one project's graph. `second` is the model's answer to the one follow-up, when there was one, and `looked` the second look's, when it was made. */
/** An answer with the write-up's shorthand put into words, and otherwise as it came. */
const inWordsOf = (a: unknown, paper: Paper): unknown => {
  if (a === undefined || a === null) return a;
  const m = safe<ReturnType<typeof mend>>([], "the names", () => mend(a), null),
    n = m && safe([], "the names", () => uncoded(m, paper.m.sentences), m);
  return n && n !== m ? n : a;
};
export function graphOf(material: Material, paper: Paper, answer: unknown, second?: unknown, looked?: unknown): Drawn {
  answer = runView(inWordsOf(answer, paper), paper, material);
  second = runView(inWordsOf(second, paper), paper, material);
  const first1 =
      safe([], "the opposite", () => unlike(material, paper, answer, second, looked), null) ?? graphed(material, paper, answer, second, looked),
    d = safe(
      first1.misses,
      "the file\u2019s own picture",
      () => swapped(2, "the file\u2019s picture stands first", first1, fuller(material, paper, answer, second, first1)),
      first1,
    );
  const finding =
    [second, answer]
      .map((a) => (a === undefined ? "" : (safe<ReturnType<typeof mend>>([], "the answer", () => mend(a), null)?.finding ?? "")))
      .find(Boolean) ?? "";
  for (const k of ["plain", "every"] as const)
    if (d[k]) d[k] = safe(d.misses, "the place it is about", () => atLevel(aimed(d[k]!, finding, material)), d[k]) ?? d[k];
  if (d.every) byReading(d.every, material);
  for (const k of ["plain", "every"] as const) if (d[k]) d[k] = stepsSaid(withOut(d[k]!, material, d.behind)!);
  // The reader of tables sets a row of totals aside, and a picture of ranges draws it at its foot: "left out" would be false of it.
  for (const g of [d.plain, d.every])
    if (g && formOf(g.recipe.form) && g.recipe.set?.all && g.recipe.notes)
      g.recipe.notes = g.recipe.notes.filter((s) => !/^The "[^"]+" row is left out\.$/.test(s));
  safe(d.misses, "the doubt", () => settled(d, titlesOf([answer, second])), d);
  const done = safe(d.misses, "the doubt", () => doubtsDown(d, material.sentences), d);
  return safe(done.misses, "whether it could be luck", () => askLuck(done, material), done);
}
/** Two or three dots give way to a picture of the file that has the same numbers on it and bears the same title out. The dots stay as the plainer of the two. */
function fuller(material: Material, paper: Paper, answer: unknown, second: unknown, d: Drawn): Drawn {
  const nums = d.show === "plain" && d.plain && !d.every && d.plain.recipe.origin !== "code" ? fewNumbers(d.plain) : null;
  if (!nums || !d.plain) return d;
  const title = fill(d.plain.recipe.title, d.plain.recipe),
    a = [second, answer]
      .map((q) => (q === undefined ? null : safe<ReturnType<typeof mend>>([], "the answer", () => mend(q), null)))
      .find((q) => q?.title);
  for (const o of a ? (paper.offers ?? []) : []) {
    if (o.view || !o.id) continue;
    const next = graphed(material, paper, {
        ...a,
        title,
        kind: "picture",
        rows: [],
        across: [],
        measure: "",
        file: { table: o.table, form: o.id, x: "", y: [], by: "" },
      }),
      g = next.every;
    if (g?.recipe.form !== o.form || g.recipe.origin === "code" || !holdsAll(g, nums)) continue;
    return {
      ...d,
      every: g,
      show: "every",
      misses: [
        ...d.misses,
        { id: "show", what: `${o.id}, ${o.form} has every number of the plain picture and the rest of the file, so it comes first` },
      ],
    };
  }
  const run = a ? runHolding(d.plain, material) : null;
  if (a && run) {
    const next = graphed(material, paper, {
        ...a,
        title,
        kind: "lines",
        rows: [],
        across: [],
        acrossName: "",
        limit: run.limit,
        note: { text: "", on: "", at: "" },
        file: { table: run.table, form: "time", x: run.x, y: [run.y], by: "" },
      }),
      g = next.every,
      r = g?.recipe;
    // The same title over the same limit, or it isn't the same picture.
    if (g && r && r.form === "time" && !r.small && r.guide?.kind === "level" && r.origin !== "code" && fill(r.title, r) === title) {
      const said = {
          ...g,
          recipe: {
            ...r,
            facts: [...r.facts.filter((f) => f.id !== run.fact.id), run.fact],
            mark: run.fact.id,
            note: `{${run.fact.id}}`,
            noteOn: run.fact.id,
          },
        },
        every = r.note ? g : (stands(said, d.misses, "the file\u2019s run") ?? g);
      return {
        ...d,
        every,
        show: "every",
        misses: [...d.misses, { id: "show", what: "every reading of the file, with the same limit, comes before its highest alone" }],
      };
    }
  }
  return d;
}
/** The picture as it comes out, and drawn again with no title from the answer where it plainly shows the opposite of the one it was given: code writes one, and the person is asked. */
function unlike(material: Material, paper: Paper, answer: unknown, second: unknown, looked: unknown): Drawn {
  const d = graphed(material, paper, answer, second, looked),
    g = d.show === "none" ? undefined : d[d.show],
    title = g ? fill(g.recipe.title, g.recipe) : "",
    against = g && g.recipe.origin !== "code" ? safe([], "the opposite", () => gainsaid(g, title), null) : null,
    soon =
      g && !against && g.recipe.origin !== "code"
        ? safe([], "the time to halve", () => tooSoon(title, paper.text, halvings(material, g)), null)
        : null,
    empty = g && !against && !soon && g.recipe.origin !== "code" ? noFinding(title) : null,
    why = against
      ? `the title says the opposite of the picture: ${against}`
      : soon
        ? `the title says the end was reached too soon: ${soon.why}`
        : empty
          ? `the title says nothing: ${empty}`
          : null;
  if (soon) tell(4, "stopped", title);
  if (!why) return d;
  const bare = (a: unknown) => {
      const m = a === undefined || a === null ? null : safe<ReturnType<typeof mend>>([], "the title", () => mend(a), null);
      return m ? { ...m, title: "" } : a;
    },
    next = graphed(material, paper, bare(answer), bare(second), looked);
  next.misses.unshift({ id: "words", what: `M11: ${why}` });
  return next.show === "none" ? d : next;
}
/** The titles as the answers gave them, before any check put a word in. */
const titlesOf = (l: unknown[]): (string | undefined)[] =>
  l.map((a) =>
    a === undefined || a === null ? undefined : (safe<ReturnType<typeof mend>>([], "the titles", () => mend(a), null)?.title ?? undefined),
  );
function graphed(material: Material, paper: Paper, answer: unknown, second?: unknown, looked?: unknown): Drawn {
  const seen: { meant?: Seen } = {},
    d = drawnOnce(material, paper, answer, second, looked, seen),
    g = d.show === "none" ? undefined : d[d.show];
  if (!g || seen.meant?.answer !== "false" || d.swap) return d;
  // The look read what the marks stand for, and nobody would learn the title from them: the next form of the same numbers is tried, and then the other picture.
  const why = { id: "means", what: `M11: ${seen.meant.wrong || "the marks don't show what the title says"}` },
    next = drawnOnce(material, paper, answer, second, looked, {}, keyOf(g));
  next.misses.unshift(why);
  // One opinion never leaves the page empty, and never puts code's own pick, which nobody chose, over a picture that came through every check of code's: where no other form of these numbers stands, the first does.
  if (next.show === "none" || next.misses.some((m) => m.id === "code" && /code's own choice/.test(m.what))) {
    d.misses.unshift(why, {
      id: "means",
      what: "no other form of these numbers stands, and code's checks found nothing wrong with the first, so it stays",
    });
    return d;
  }
  return next;
}
function drawnOnce(
  material: Material,
  paper: Paper,
  answer: unknown,
  second: unknown,
  looked: unknown,
  seen0: { meant?: Seen },
  skip?: string,
): Drawn {
  const text = paper?.text ?? "",
    door: Door = { text, m: material, kept: { failed: false, faults: [] }, ...(skip ? { skip } : {}) },
    misses: Misses = [],
    none = (questions: string[] = [door.kept.faults.find((f) => f.ask)?.ask ?? FOUND_ASK]): Drawn => ({ show: "none", questions, misses }),
    told0 = () => {
      for (const a of [second, answer]) {
        const q = a === undefined ? null : safe<ReturnType<typeof mend>>([], "the answer", () => mend(a), null);
        if (q?.title) return { title: q.title, finding: q.finding, measure: q.measure };
      }
      return {};
    };
  let titleBad = false;
  /** Code's own choice, when a number the write-up says it found comes back from a table. */
  const lined = (g: Checked): Checked => {
    for (const a of [second, answer]) {
      const f = a === undefined ? null : safe<ReturnType<typeof mend>>([], "the answer", () => mend(a), null);
      if (f?.limit.value) return safe(misses, "the line it is judged by", () => bounded(g, f, paper, material), g) ?? g;
    }
    return g;
  };
  const own = (): Drawn => {
    const o = safe(
        misses,
        "code's own choice",
        () =>
          byCode(
            paper.m,
            [],
            undefined,
            titleBad
              ? []
              : [answer, second].flatMap((a) => {
                  const q = a === undefined ? null : mend(a);
                  return q?.title ? [{ title: q.title, values: q.rows.flatMap((r) => r.values).filter(Boolean) }] : [];
                }),
          ),
        null,
      ),
      g = o && !o.unsure ? stands(o.graph && sided(lined(o.graph)), misses, "code's own graph", { ...door, ...told0(), found: material }) : undefined;
    if (!o || !g) return none();
    // Two numbers lifted out of the sentences, and nobody to say they belong together: "Hours 80, turmeric 32.7".
    if (g.recipe.form === "few") {
      misses.push({ id: "code", what: "Code had only a few numbers from the sentences to go on, so nothing is drawn." });
      return none();
    }
    // Nobody has said what a column is, so its heading has to: "Value", "4", "F" and "s n" say nothing, and a bus's number isn't a measurement.
    const vague = g.recipe.y.find((y) => nameless(g.recipe.names?.[y] ?? y, g.recipe.form === "shares"));
    if (vague !== undefined || /^(?:the count|value)\b/i.test(g.recipe.title)) {
      misses.push({ id: "code", what: `Nothing says what "${vague ?? g.recipe.title}" measures, so code draws nothing by itself.` });
      return none();
    }
    // Where the model did say what was found, code's graph has to be of that: how many things were in each order says nothing about free delivery.
    const told = [answer, second]
        .flatMap((a) => {
          const q = a === undefined ? null : safe(misses, "the answer", () => mend(a), null);
          return q ? [q.finding, q.title, q.measure] : [];
        })
        .filter(Boolean)
        .join(" ; "),
      mark = g.recipe.facts.find((q) => q.id === g.recipe.mark)?.text.replace(/[^\d.,]/g, "") ?? "";
    if (
      told &&
      !g.recipe.y.some((y) => about(told, g.recipe.names?.[y] ?? y) >= 0.5) &&
      !(mark.replace(/\D/g, "").length > 1 && told.includes(mark))
    ) {
      misses.push({
        id: "code",
        what: `Code's own graph is of "${g.recipe.y.map((y) => g.recipe.names?.[y] ?? y).join(" and ")}", and the finding isn't, so nothing is drawn.`,
      });
      return none();
    }
    misses.push({ id: "code", what: "The graph is code's own choice." });
    return {
      ...(g.recipe.small ? { plain: g, show: "plain" as const } : { every: g, show: "every" as const }),
      questions: o.questions.slice(0, PLOT_LIMITS.questions),
      misses,
    };
  };
  /** The pictures code offered, in turn, under an answer's own words. `free`: where none bears them out, the first may stand under a title of code's own. */
  const under = (f: NonNullable<ReturnType<typeof mend>>, list: ReturnType<typeof named>, free: boolean, last: Door): Drawn | null => {
    const sure =
      safe(misses, "the title's doubt", () => sureOf(f.title, f.tested, 0, f), null) ??
      (() => {
        const asks = safe(misses, "the write-up's doubt", () => doubtThere(f.title, f.tested, f, material.sentences), undefined);
        return asks ? { title: f.title, asks } : null;
      })();
    const told: Told = {
      title: sure?.title ?? f.title,
      strong: f.strong,
      measure: f.measure,
      rowIs: f.rowIs,
      rowsAre: f.rowsAre,
      ...(f.note.text ? { note: { text: f.note.text, on: f.note.on } } : {}),
      ...(f.tested ? { tested: f.tested } : {}),
    };
    for (const o of list) {
      if (o.view) {
        // A plain view of a column code worked out. Its measure is known by the write-up's own word for it, so the answer's longer one is left alone.
        const file = { table: o.table, ...o.view },
          one = safe(
            misses,
            "the worked column",
            () =>
              fromFile(
                file,
                {
                  title: told.title,
                  ...(f.note.text ? { note: f.note.text } : {}),
                  ...(f.tested ? { tested: f.tested } : {}),
                  measure: f.measure,
                  across: [],
                  acrossName: "",
                },
                material,
              ),
            null,
          ),
          large = one?.every
            ? safe(
                misses,
                "the number printed large",
                () => withLevels(saidLarge(one.every!, [f.title, f.finding, f.note.text].join(". "), f.limit, material), material),
                one.every,
              )
            : null;
        if (large) {
          const y = large.recipe.y[0]!,
            way =
              o.view.form === "cloud" || o.view.form === "marks" || o.view.form === "spreads" || o.view.form === "time"
                ? wayOf(large.recipe.names[y] ?? y, f.measure, material.sentences)
                : "";
          if (way) large.recipe = { ...large.recipe, names: { ...large.recipe.names, [y]: `${large.recipe.names[y] ?? y}, ${way}` } };
        }
        const g =
          one &&
          stands(large && sided(large), misses, `${o.id}, ${o.view.form}`, { ...last, file, title: f.title, finding: f.finding, measure: f.measure });
        if (one) misses.push(...one.misses);
        if (g && !(g.recipe.origin === "code" && (!free || o !== list[0]))) {
          const ask = (sure?.asks && !one!.misses.some((m) => /^title:/.test(m.what)) ? sure.asks : undefined) ?? ownDoubt(g);
          return {
            every: warned(g, !!sure?.asks),
            show: "every",
            questions: [...(ask ? [ask] : []), ...one!.questions].slice(0, PLOT_LIMITS.questions),
            ...(ask ? { first: ask } : {}),
            misses,
          };
        }
        continue;
      }
      const g = formed(
          () => formOf(o.form)!.fromFile(o, anothers(told.measure, o, material) ? { ...told, measure: undefined } : told, withRecasts(material)),
          misses,
          `${o.id}, ${o.form}`,
          { ...last, title: f.title, finding: f.finding, measure: f.measure },
        ),
        code = g?.recipe.origin === "code";
      if (g && !(code && (!free || o !== list[0])))
        return {
          every: warned(g, !!sure?.asks),
          show: "every",
          questions: [...(sure?.asks ? [sure.asks] : []), ...(code ? [TITLE_ASK] : [])],
          ...(sure?.asks ? { first: sure.asks } : {}),
          misses,
        };
    }
    return null;
  };
  // The one that was named, or another of the same table that can stand under these very words.
  const took = offerIn(second, paper) ?? offerIn(answer, paper),
    named1 = took && under(took.a, split(took.list, took.a.title, material), true, door);
  if (named1) return named1;
  /** What an answer gave can't be drawn: every other picture code can draw of these files is held against its words, and only one that bears the title out is taken. Then code's own choice. */
  const last = (): Drawn => {
    const left = (paper?.offers ?? []).filter((o) => !took?.list.includes(o));
    if (left.length)
      for (const a of [second, answer]) {
        const f = a === undefined ? null : safe<ReturnType<typeof mend>>(misses, "the answer", () => mend(a), null),
          d = f?.title && f.kind !== "none" ? under(f, left, false, { ...door, found: material, kept: { failed: false, faults: [] } }) : null;
        if (d?.every && bears(d.every, f!.title)) {
          misses.push({ id: "offer", what: "what the answer gave can't be drawn, and a picture of the files bears its title out" });
          return d;
        }
      }
    return own();
  };
  let { best, many } = better(paper, answer, second, misses);
  // Numbers given twice stand only when the look finds each of them in the write-up under that very name.
  if (best?.r.doubt?.twice.length) {
    const seen =
      looked === undefined
        ? null
        : safe(
            misses,
            "the second look",
            () => lookedAt(looked, linesOf(gapped(best!.r.plan!, best!.r.ask?.numbers ?? []) ?? best!.r.plan!, best!.r.doubt, "marks")),
            null,
          );
    if (!seen?.cells?.length || seen.cells.some((c) => c.seen.answer !== "true")) {
      misses.push({ id: "again", what: "A number given twice isn't borne out." });
      ({ best, many } = better(paper, answer, second, misses, true));
    }
  }
  if (!best) return last();
  const { r, a } = best;
  misses.push(...r.misses);
  if (many && best.first) misses.push({ id: "again", what: "The first answer was the better of the two." });

  if (!r.plan) {
    if (r.misses.some((m) => m.id === "none")) return none([]);
    const f = r.misses.some((m) => m.id === "file") ? safe(misses, "the answer", () => mend(a), null) : null;
    if (!f?.file) return last();
    const sure =
        sureOf(f.title, f.tested, 0, f) ??
        (() => {
          const asks = doubtThere(f.title, f.tested, f, material.sentences);
          return asks ? { title: f.title, asks } : null;
        })(),
      parts =
        f.file.form === "whole"
          ? stands(
              safe(
                misses,
                "the file's whole",
                () =>
                  WHOLES.wholeFile(
                    f.file!,
                    {
                      title: sure?.title ?? f.title,
                      ...(f.note.text ? { note: f.note.text } : {}),
                      ...(f.tested ? { tested: f.tested } : {}),
                      strong: f.strong,
                    },
                    material,
                  ),
                null,
              ),
              misses,
              "the file's whole",
              door,
            )
          : undefined;
    if (parts)
      return {
        every: warned(parts, !!sure?.asks),
        show: "every",
        questions: sure?.asks ? [sure.asks] : [],
        ...(sure?.asks ? { first: sure.asks } : {}),
        misses,
      };
    // Two measures asked for where one can be drawn: the one the title speaks of first is drawn alone.
    const spokenAt = (y: string) => {
        const n = heads(paper, f.file!.table, y)
          .map((w) => wordsOf(f.title).findIndex((q) => sameWord(q, w) >= 0.85))
          .filter((i) => i >= 0);
        return n.length ? Math.min(...n) : 99;
      },
      views = [
        f.file,
        ...(f.file.y.length > 1 ? [...f.file.y].sort((c, d) => spokenAt(c) - spokenAt(d)).map((y) => ({ ...f.file!, y: [y], cut: true })) : []),
      ] as (typeof f.file & { cut?: boolean })[];
    const told = {
      title: sure?.title ?? f.title,
      ...(f.note.text ? { note: f.note.text } : {}),
      ...(f.tested ? { tested: f.tested } : {}),
      measure: f.measure,
      across: f.across,
      acrossName: f.acrossName,
    };
    let o: (ReturnType<typeof fromFile> & { /** What has to be known before it can be drawn at all. */ asks?: string }) | null = null,
      g: Checked | undefined;
    for (const file of views) {
      const one = safe(misses, "the file's view", () => fromFile(file, told, material), null),
        large = one?.every
          ? safe(
              misses,
              "the number printed large",
              () => withLevels(saidLarge(one.every!, [f.title, f.finding, f.note.text].join(". "), f.limit, material), material),
              one.every,
            )
          : null,
        stood =
          one &&
          stands(
            large && sided(safe(misses, "the line it is judged by", () => bounded(large, f, paper, material), large) ?? large),
            misses,
            "the file's view",
            { ...door, file, title: f.title, finding: f.finding, measure: f.measure },
          );
      if (one && (!o || stood)) o = one;
      if (stood) {
        g = stood;
        break;
      }
    }
    if (o) misses.push(...o.misses);
    if (o?.asks && !g) return none([o.asks]);
    if (!o || !g) return last();
    const ask = (sure?.asks && !o.misses.some((m) => /^title:/.test(m.what)) ? sure.asks : undefined) ?? ownDoubt(g);
    return {
      every: warned(g, !!sure?.asks),
      show: "every",
      questions: [...(ask ? [ask] : []), ...o.questions].slice(0, PLOT_LIMITS.questions),
      ...(ask ? { first: ask } : {}),
      misses,
    };
  }
  // The scale would be named for numbers that aren't on it.
  if (r.ask?.shape === "column") return last();
  let p = gapped(r.plan, r.ask?.numbers ?? []);
  if (!p) {
    misses.push({ id: "shape", what: "Too many of the numbers aren't the source's." });
    return last();
  }
  if (p.kind === "sides" && mend(a)?.kind === "pairs")
    misses.push({ id: "sides", what: `${p.across.map((q) => q.name).join(" and ")} aren't one thing measured twice, so no line joins them.` });
  p = ofTheStep(p, a, paper);
  const look = looked === undefined ? null : safe(misses, "the second look", () => lookedAt(looked, linesOf(p!, r.doubt, "marks")), null),
    marked: string[] = [...(r.doubt?.ours ? [r.doubt.ours] : []), ...(r.doubt?.loose ?? [])];
  if (look) p = righted(p, paper, look, misses, marked, r.doubt?.names);
  if (look?.meant) seen0.meant = look.meant;
  {
    const apart = swapped(3, "a limit became a line", p, limitApart(p));
    p = exceptNamed(swapped(8, "the pair compared stands together", apart, faced(apart)), text);
  }
  {
    const w = worthy(p, text);
    p = w.p;
    misses.push(...w.why.map((what) => ({ id: "words", what })));
  }
  if (p.limit?.loose && look?.limit?.answer !== "true") {
    misses.push({ id: "limit", what: `The limit ${p.limit.text} isn't drawn: nothing in the source calls it a limit.` });
    p = { ...p };
    delete p.limit;
  }

  titleBad = look?.title?.answer === "false";
  if (!p.strong.length) {
    const l = safe(misses, "the row it is about", () => spoken(readAs(p!), look?.title?.answer === "false" ? look.title.better : p!.title), []);
    if (l?.length) p = { ...p, strong: l };
  }
  let b = safe(misses, "the search", () => behind(readAs(p!), material) ?? behindLong(readAs(p!), material), null);
  if (b?.above) p = above(p);
  // Two rows of five say nothing of the other three: the table they stand in is drawn whole, and the title answers for all of it.
  const more = safe(
    misses,
    "the whole table",
    () => {
      const e = entire(p!, b, paper, material);
      /* Two weeks of a run that is all in the file: the run is drawn, with these two marked on it. */ return e?.added.length &&
        b &&
        !b.miss &&
        runOf(p!, b, material, paper).run
        ? null
        : e;
    },
    null,
  );
  let read = look;
  if (more) {
    const no = (t: string) =>
        safe(misses, "the title and the whole table", () => denied({ ...more.p, title: t }, t, { others: othersOf(more.p, paper) }), null),
      against = more.added.length ? no(more.p.title) : null,
      once1 = against ? lessMost(more.p.title) : null,
      // "Mattered most but were done worst" can have a word too many in either half.
      less = once1 && no(once1) ? lessMost(once1) : once1,
      own = less && !no(less) ? less : null;
    if (own) more.p.title = own;
    misses.push({
      id: "entire",
      what: [
        more.added.length ? `rows added: ${more.added.join(", ")}` : "",
        more.filled.length ? `filled: ${more.filled.join(", ")}` : "",
        against ? `the title isn't true of them all: ${against}${own ? `, and is without its "most" or "worst"` : ""}` : "",
      ]
        .filter(Boolean)
        .join("; "),
    });
    // The second look read the title over the few rows: what it said couldn't be seen may stand there now, and what it called true of those may not be.
    p = more.p;
    b = more.b ?? b;
    if (read && more.added.length) {
      const { shown: _s, title: _t, ...rest } = read;
      read = (against ? rest : { ...rest, ...(_t ? { title: _t } : {}) }) as Looked;
    }
  }
  p = ofOne(ofTwo(p), b);
  const is = safe(misses, "the averages", () => middleOf(b, readAs(p!), material), undefined);
  // The whole of what the numbers are parts of comes first; then the rows as they were given, and then the same numbers in another form, or only those the title is about, until one of them means something.
  const parts = whole(p, paper, material, misses),
    w1 = parts?.every ? stands(parts.every, misses, "the whole", door) : undefined;
  const drawRows = (q: Copied, what: string): { q: Copied; rows: Checked; flat?: Checked } | null => {
    const as = readAs(q),
      rows = safe(
        misses,
        what,
        () =>
          plain(
            as,
            paper,
            read,
            /* All four numbers of a swap are the finding, so each is printed. */ q.swap
              ? q.rows.flatMap((_, i) => q.across.map((_x, j) => ({ i, j })))
              : undefined,
          ),
        null,
      );
    if (!rows) return null;
    if (is && rows.recipe.form !== "whole" && what !== "how many of them") rows.recipe.each = is;
    if (q.kind === "whole" && rows.recipe.form !== "whole") {
      misses.push({ id: "shape", what: `${what}: this whole can't be drawn` });
      return null;
    }
    const flat = stands(plainNames(scaled(largeOf(spelt(sided(rows, q), as), q), q)), misses, what, { ...door, p: q, title: undefined });
    return { q, rows, ...(flat ? { flat } : {}) };
  };
  /** A few of the numbers can't be drawn under a title that was about more of them. */
  const same = (d: ReturnType<typeof drawRows>, what: string) =>
    d && what === "the title's numbers" && d.rows.recipe.origin === "code"
      ? (misses.push({ id: "means", what: `${what}: the title doesn't hold for these alone` }), null)
      : d;
  let got: ReturnType<typeof drawRows> = null;
  const forms: (() => [Copied | null, string])[] = [
      () => [parts?.plain ?? null, "the whole"],
      () => [p!.kind === "whole" ? null : p, "the rows"],
      () => [p!.kind === "pairs" ? { ...p!, kind: "sides" } : null, "two sides"],
      () => [tallied(p!), "how many of them"],
      () => [onlyTitle(p!), "the title's numbers"],
    ],
    given = p;
  for (const form of forms) {
    const had = door.kept.failed;
    door.kept.failed = false;
    const [q, what] = safe<[Copied | null, string]>(misses, "the next form", form, [null, ""]),
      one = q ? same(drawRows(q, what), what) : null;
    if (one && (!got || one.flat)) got = one;
    const meant = !door.kept.failed;
    door.kept.failed = had || !meant;
    if (one?.flat || (one && meant && what === "the rows")) break;
  }
  // Two things that swap places: two lines that cross. The rows of dots leave the reader to find the swap, so they are drawn only where the lines can't be.
  const far: Misses = [],
    two = safe(misses, "the crossing", () => crossed(given), null),
    /* January and August copied, and the file holds the whole year: the year is the picture, not two ends of it. */ longer =
      two && got?.flat
        ? safe(far, "the run", () => wholeRun(worded(readAs(given), got!.rows), got!.rows.recipe, b, material, paper, far, door), undefined)
        : undefined;
  const swap = longer ? null : two,
    crossing = swap ? drawRows(swap, "the crossing") : null;
  if (crossing?.flat && crossing.rows.recipe.origin !== "code") got = crossing;
  const rows = got?.rows ?? null,
    flat = got?.flat,
    wholeFlat = !!flat && got!.q.kind === "whole";
  if (rows) misses.push(...rows.recipe.misses.map((what) => ({ id: "words", what })));
  p = readAs(p.kind === "whole" && got ? got.q : p);
  const d = b && !b.miss ? safe(misses, "every reading", () => deep(rows ? worded(p!, rows) : p!, b, material, rows?.recipe), null) : null,
    every = d
      ? stands(d.every && plainNames(scaled(spelt(sided(d.every, given.kind === "sides" ? given : undefined), p), p)), misses, "every reading", {
          ...door,
          title: undefined,
        })
      : undefined;
  if (every) byReading(every);
  if (d) misses.push(...d.misses, { id: "show", what: d.why });
  // Two points of a run were copied and the file holds the whole of it: the lines are drawn first, and the copied rows stay behind them.
  // A form that has more to show of these very numbers comes before either: an estimate copied without its range.
  let form: Checked | undefined;
  for (const f of LIST) {
    if (form || !f.fromCopied) continue;
    form = formed(() => f.fromCopied!(rows && rows.recipe.origin !== "code" ? worded(given, rows) : { ...given, title: "" }, paper), misses, f.id, {
      ...door,
      title: undefined,
    });
  }
  const line =
    form ??
    w1 ??
    (flat && !got!.q.swap && !wholeFlat && got!.q.kind === given.kind
      ? safe(misses, "the run", () => wholeRun(worded(p!, rows!), rows!.recipe, b, material, paper, misses, door), undefined)
      : undefined);
  if (!flat && !every && !line) return last();

  // Every reading is on the picture, and the finding can't be said of every one: the rows that say it come first.
  const untold =
    !!flat && !!every && rows!.recipe.origin !== "code" && fill(every.recipe.title, every.recipe) !== fill(flat.recipe.title, flat.recipe);
  if (untold) misses.push({ id: "show", what: "the title is true of the rows and not of every reading" });
  // The numbers in the title are on the picture under it: where only the rows print them, the rows come first.
  const lost = flat && every ? safe(misses, "the title's numbers", () => unseen(every, flat), null) : null;
  if (lost) misses.push({ id: "show", what: `the title gives ${lost}, and only the rows print it` });
  const doubted =
    rows && rows.recipe.origin !== "code"
      ? safe(
          misses,
          "the title's question",
          () => titled(p!, new Slots(p!, laid(p!), paper), paper, undefined, read?.title, read?.shown, read?.tested).asks,
          undefined,
        )
      : undefined;
  // Our own doubt is asked about. A title of code's own isn't what they found.
  const top = line ?? every,
    /* A date alone says nothing of why it was picked out. */ did = p.untold?.length ? didAsk(p.untold) : undefined,
    ours = !top || rows?.recipe.origin === "code" || /^Your write-up says the gap/.test(doubted ?? "") ? undefined : ownDoubt(top),
    first = doubted ?? did ?? ours;
  // Until the title says it, both pictures do: our sum's doubt, the line's about the test, and one that only a sentence of the write-up has.
  const loose =
      !!top?.recipe.unclear ||
      [top, flat].some((g) => {
        const t = g && fill(g.recipe.title, g.recipe),
          line = g?.recipe.tested ?? "";
        return (
          !!t && !!safe(misses, "the write-up's doubt", () => couldBeChance(line, t, p!) || !!doubtThere(t, line, p!, material.sentences), false)
        );
      }),
    told1 = <T extends Checked | undefined>(g: T): T => (g && warned(g, loose)) as T;
  // A name the files don't have, and the look says is a fair one: nobody needs to be asked.
  const fair = new Set(
      (look?.names ?? [])
        .filter((n) => n.seen.answer === "true" || (n.seen.answer === "false" && !p!.rows.some((q) => q.name === n.name)))
        .map((n) => n.name),
    ),
    seen = new Set<string>(),
    questions = [
      ...(r.ask?.numbers ?? []).map((w) => ({ at: where(w.row, w.at), q: wrongAsked(w) })),
      // Nothing bears the title out, so the page waits for the person's word.
      ...(doubted ? [{ at: "", q: doubted }] : []),
      ...(did ? [{ at: "what it did", q: did }] : []),
      ...(ours ? [{ at: doubted ? "the gap" : "", q: ours }] : []),
      ...(b?.miss
        ? [
            {
              at: where(p.rows[b.miss.row]!.name, p.across.length > 1 ? p.across[b.miss.col]?.name : undefined),
              q: safe(misses, "the question", () => asks(b, p!, material), null),
            },
          ]
        : []),
      ...(r.doubt?.differs ?? []).map((x) => ({
        at: where(x.row, x.at),
        q: `Your write-up gives ${short(x.wrote, 20)} for ${where(x.row, x.at)}, and your table has ${short(x.there, 20)}. Which is right?`,
      })),
      ...(r.doubt?.unheard ?? [])
        .filter((x) => !fair.has(x))
        .slice(0, 1)
        .map((x) => ({ at: x, q: `We couldn\u2019t find \u201c${short(x)}\u201d in your work. What do you call it there?` })),
      ...(r.doubt?.names ?? [])
        .filter((x) => !fair.has(x.name))
        .slice(0, 1)
        .map((x) => ({
          at: x.name,
          q: `Is \u201c${short(x.name)}\u201d the right name for ${/^[\d\s.,-]+$/.test(x.there) ? "the row your file calls " : ""}\u201c${short(x.there)}\u201d?`,
        })),
      // The rows are right and the title is code's own, so nobody has said yet what they show.
      ...(rows?.recipe.origin === "code" || form?.recipe.origin === "code" ? [{ at: "", q: TITLE_ASK }] : []),
    ]
      .flatMap(({ at, q }) => (q && !seen.has(at) && seen.add(at) ? [q] : []))
      .slice(0, PLOT_LIMITS.questions);
  if (line)
    return {
      every: told1(line),
      ...(flat && form?.recipe.origin !== "code" ? { plain: told1(flat) } : {}),
      show: "every",
      ...(b ? { behind: b } : {}),
      questions,
      ...(first && questions.includes(first) ? { first } : {}),
      ...(marked.length ? { marked: [...new Set(marked)] } : {}),
      misses,
    };
  // Its gap is a hair on the scale, and the number the title gives for it stands on that picture alone: it stays first.
  const told =
    flat && every && d!.show !== "every" && !untold && !lost ? safe(misses, "the title's numbers", () => onlyHere(every, flat), null) : null;
  if (told) misses.push({ id: "show", what: `the title gives ${told}, and only the picture of every reading prints it` });
  const show =
      every && !wholeFlat && got?.q.swap
        ? "plain"
        : every && !wholeFlat && ((d!.show === "every" && !untold && !lost) || !flat || told)
          ? "every"
          : "plain",
    { one, ...both } = kept(told1(every), told1(flat ?? undefined), show);
  if (one) misses.push({ id: "show", what: "both pictures draw the same marks, so there is one" });
  return {
    ...both,
    show,
    ...(got?.q.swap && show === "plain" ? { swap: true as const } : {}),
    ...(b ? { behind: b } : {}),
    questions,
    ...(first && questions.includes(first) ? { first } : {}),
    ...(marked.length ? { marked: [...new Set(marked)] } : {}),
    misses,
  };
}
