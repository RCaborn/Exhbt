import { Names, speaksOf, wordsOf } from "./alike";
import { shapeFault, titleFault } from "./headline";
import { headingAlong, headingOf, limitThere, opens, otherUnit, stepsCalled, telling, UNCALLED, unitThere, unknownName } from "./held";
import { middleIn } from "@/components/graphs/draw/text";
import { marked } from "./laid";
import { named, others, tablesOf, wrongColumn, wrongNames, type Table } from "./leftout";
import { mend, type Answer } from "./mend";
import { dayText, headingUnit, isGap, isStep, isUnit, normaliseUnit, outOf, parseDay, sizeIn, sizeOf, squash, unitFactor, type Grain } from "./num";
import type { Paper } from "./paper";
import { promised } from "./promised";
import { PLAN_LIMITS, type Cell, type Copied, type Kind, type Place } from "./plan";
import type { Source } from "./recipe";
import type { Spot } from "./stands";
import { sentences } from "./text";
import { didOf, didThere, sortsOf } from "./dates";
import { between, sharesOf } from "./between";
import { spreadThere } from "./spread";
import { meanings, Tracer, type Trace } from "./traced";
import { measured, wholeUnit } from "./measure";
import { timesIn } from "./when";
import { twice as twiceDone } from "./twice";
import { deniedWhole, follows, onlyNames, strange, turnedShares, vouch } from "./vouch";
import { cellNumbers, clockOf, wordNumber, written, type Clock, type Written } from "./written";

/**
 * Reads the model's answer and holds every number in it to the source. A number found under its own names is kept as
 * the source writes it. One that stands beside another name, or that isn't there, never reaches the graph as given:
 * its place holds the source's own number when the table leaves no doubt, and is a gap when it does.
 */
export type Miss = {
  id: "bent" | "none" | "file" | "shape" | "swap" | "number" | "unsure" | "name" | "left" | "title" | "limit" | "sign" | "unit" | "strong" | "note";
  what: string;
};
/** What to ask the model to put right, once. again5.ts puts it in words. */
export type Ask = {
  /** Numbers that stand beside another name in the source, or that aren't in it. */
  numbers: {
    row: string;
    at?: string;
    text: string;
    /** It is in the source, and belongs to another name. */ moved?: boolean;
    under?: string;
    /** Its cell in the plan: which row, and which name across. */ i?: number;
    j?: number;
  }[];
  /** Names that aren't the ones beside their numbers. */
  names: { name: string; there: string }[];
  /** Named in the title and not on the graph. */
  title: string[];
  /** What was compared and wasn't copied, when that is most of it. */
  left: string[];
  /** What the answer as a whole lacks: its rows, a second group to compare, the names over the numbers, one unit, the right column. */
  shape?: "empty" | "one" | "across" | "units" | "column" | "many";
  /** The heading the measure names, when the numbers came from under another. */
  column?: string;
  /** A word of the measure that the source never uses, and what the table calls these numbers, when it says. */
  measure?: { word: string; there?: string };
  /** What is wrong with the title, when the rows deny it or are about something else. In words for the model. */
  words?: string;
};
/** What nobody can tell from the files. The person is asked, once the model has had its say. */
export type Doubt = {
  /** The write-up has one number for this and the table beside it another. */
  differs: { row: string; at?: string; wrote: string; there: string }[];
  /** The source has a bare number or a code where the graph has a name. */
  names: { name: string; there: string }[];
  /** Names in words the material hasn't got, with nothing beside their numbers to take instead. */
  unheard: string[];
  /** Numbers of the source that were given twice, though code finds another name beside them. Only the second look can say whose they are. */
  twice: { row: string; at?: string; text: string }[];
  /** Numbers found in the sentences alone, where nothing says whose they are. The person looks at them. */
  loose: string[];
  /** What the answer calls the numbers or the scale along the bottom, where the source has no name for them. The page points to it when it asks whether the graph is right. */
  ours?: string;
};
/** Two sides are read as the pairs they are typed as: which number is whose, and which way the title goes, is the same question. Only the drawing differs. */
export const readAs = (p: Copied): Copied => (p.kind === "sides" ? { ...p, kind: "pairs" } : p);
export type Read = { plan: Copied | null; misses: Miss[]; ask?: Ask; doubt?: Doubt };

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** A heading as a name: "21 Oct, thin cloud (W)" is 21 Oct, thin cloud. */
const bare = (s: string): string => (headingUnit(s).unit ? squash(s.replace(/\s*(?:\([^()]*\)|[%£€$])\s*$/, "")) || s : s);
const listed = (names: string[], most = 6): string => {
  const l = marked(names),
    a = l.slice(0, l.length > most + 1 ? most : l.length),
    more = l.length - a.length;
  return more ? `${a.join(", ")} and ${more} more` : a.length > 1 ? `${a.slice(0, -1).join(", ")} and ${a.at(-1)}` : (a[0] ?? "");
};

/** A measure without the words that say how its times are written: "Time to soak in (mm:ss)", "Finish, hours and minutes". */
export const unclocked = (name: string): string =>
  name.replace(
    /[\s,(]+(?:in )?(?:h:mm(?::ss)?|m{1,2}:ss|(?:hours?|mins?|minutes?)(?:(?:,| and|:)\s*(?:mins?|minutes?|secs?|seconds?)){0,2})\)?$/i,
    "",
  );
/** Whether the parts and the wholes were measured and not counted: they have a unit, or decimals. "12 of 40 minutes" is an amount too, and "12 of 40 people" isn't. */
function amounts(values: (Written | null)[][], measure: string): boolean {
  const all = values.flat().filter((v): v is Written => !!v),
    { unit, tail } = measured(measure);
  if (all.length < 3) return false;
  return (
    all.some((v) => v.dp > 0 && v.unit !== "%") ||
    all.filter((v) => v.unit && v.unit !== "%").length * 2 > all.length ||
    (!!unit && unit !== "%") ||
    (!!tail && isUnit(tail))
  );
}
/** Which cell of an answer a number is, as the follow-up names it. */
export const cellKey = (n: { row: string; at?: string; text: string }): string => `${n.row}|${n.at ?? ""}|${n.text}`;
/** `twice`: numbers given again after the source was read once more. Each is in the source, and code can't tell whose it is. */
export function copied(raw: unknown, paper: Paper, twice?: Set<string>): Read {
  const misses: Miss[] = [],
    miss = (id: Miss["id"], what: string) => {
      if (!misses.some((m) => m.id === id && m.what === what)) misses.push({ id, what });
    },
    ask: Ask = { numbers: [], names: [], title: [], left: [] },
    unsettled: Doubt = { differs: [], names: [], unheard: [], twice: [], loose: [] };
  const done = (plan: Copied | null): Read => {
    // The title is held against the rows as they now stand. With most of them missing, it can't be.
    const fault =
      plan && !ask.title.length && !ask.left.length && !ask.shape
        ? paper.looks
          ? shapeFault(plan)
          : (titleFault(readAs(plan), paper) ?? promised(readAs(plan), paper))
        : null;
    if (fault) {
      ask.words = fault.ask;
      miss("title", `The title doesn't fit the graph: ${fault.why}.`);
    }
    return {
      plan,
      misses,
      ...(ask.numbers.length || ask.names.length || ask.title.length || ask.left.length || ask.shape || ask.words || ask.measure ? { ask } : {}),
      ...(unsettled.differs.length ||
      unsettled.names.length ||
      unsettled.unheard.length ||
      unsettled.twice.length ||
      unsettled.loose.length ||
      unsettled.ours
        ? { doubt: unsettled }
        : {}),
    };
  };
  const a = mend(raw);
  if (!a) {
    miss("shape", "The answer can't be read.");
    ask.shape = "empty";
    return done(null);
  }
  a.bent.forEach((b) => miss("bent", b));
  // "none" is an answer only where it was said: an object with no kind and no rows says nothing.
  if (a.kind === "none" && a.bent.includes("kind was missing")) {
    miss("shape", "The answer has no kind and no rows.");
    ask.shape = "empty";
    return done(null);
  }
  if (a.kind === "none") {
    miss("none", "The answer says no number proves the finding.");
    return done(null);
  }
  if (!a.rows.length) {
    if (a.file) miss("file", `The answer gives a view of ${a.file.table} and no rows.`);
    else {
      miss("shape", "The answer has no rows.");
      ask.shape = "empty";
    }
    return done(null);
  }
  // Far more than was asked for, and than any graph of rows can hold. Each number is looked for in the whole source, so this is said before the looking starts.
  const wide = Math.max(...a.rows.map((r) => r.values.length));
  if (a.rows.length > PLAN_LIMITS.typedRows || wide > 2 * PLAN_LIMITS.across || a.rows.length * wide > PLAN_LIMITS.rows * PLAN_LIMITS.across) {
    miss("shape", `The answer has ${a.rows.length} rows of ${wide}.`);
    ask.shape = "many";
    return done(null);
  }
  if (a.kind === "dates") return dated(a, paper, miss, ask, done);

  const clock = clockOf(
      a.rows.flatMap((r) => r.values),
      a.measure,
    ),
    q = shaped(
      a,
      miss,
      paper.grids.some((g) => g.comma),
      clock,
    );
  if (typeof q === "string") {
    miss("shape", q === "units" ? "The numbers for each thing are in two units." : "There are no names over the numbers.");
    ask.shape = q;
    return done(null);
  }
  const { kind, rows, values } = q;
  let across = q.across;
  const m0 = measured(a.measure),
    m = clock ? { name: unclocked(m0.name), tail: clock === "h" ? "hours" : "minutes" } : m0,
    given = values.flat().filter(Boolean).length;
  const words = [a.measure, a.title, a.finding].join(" "),
    T = new Tracer(
      {
        rows: rows.map((name, i) => ({ name, values: values[i]! })),
        across,
        measure: a.measure,
        shares: kind === "shares",
        mixed: kind === "cloud",
        ...(clock ? { clock } : {}),
      },
      paper.grids,
      paper.text,
      paper.facts,
      meanings(paper.grids, paper.text),
    ),
    tr = T.all();

  const tables = tablesOf(T),
    told = { row: new Set<number>(), across: new Set<number>() },
    right = onlyNames(T, tables, tr);
  if (right)
    for (const u of right.used)
      if (tr[u.i]![u.j]!.is === "swap") {
        tr[u.i]![u.j] = { is: "line", hit: T.found[u.i]![u.j]![right.g]! };
        told.row.add(u.i);
        told.across.add(u.j);
      }

  // Each number as the source writes it.
  const own = new Map<Cell, string>(),
    lossy = (p?: Spot) =>
      LOSSY.test(`${words} ${p ? [...p.heads, ...p.titles, ...T.sheets[p.g]!.place, p.block ?? ""].join(" ") : ""}`) || BRACKETS.test(paper.text);
  const worked =
    kind === "shares" || kind === "cloud"
      ? []
      : (across.length ? across : [""]).map((_, j) =>
          between(
            rows,
            values.map((r) => r[j] ?? null),
            paper.m.tables,
          ),
        );
  /** The cell an answer left empty, where its own row and its own column cross in the table the numbers beside it came from. */
  function crossing(i: number, j: number): Spot | null {
    const on = (k: number, q: number) => (tr[k]?.[q]?.is === "swap" || tr[k]?.[q]?.is === "nowhere" ? undefined : tr[k]?.[q]?.hit?.spot),
      mine = across.flatMap((_, q) => (q !== j ? [on(i, q)] : [])).filter((x): x is Spot => !!x),
      theirs = rows.flatMap((_, k) => (k !== i ? [on(k, j)] : [])).filter((x): x is Spot => !!x),
      g = mine[0]?.g;
    if (!mine.length || theirs.length < 2 || [...mine, ...theirs].some((p) => p.g !== g)) return null;
    const one = (l: number[]) => (new Set(l).size === 1 ? l[0]! : -1),
      down = [one(mine.map((p) => p.r)), one(theirs.map((p) => p.c))],
      along = [one(theirs.map((p) => p.r)), one(mine.map((p) => p.c))];
    const [r, c] = down.every((x) => x >= 0) ? down : along;
    return r! < 0 || c! < 0 ? null : (T.sheets[g!]!.spots.find((p) => p.r === r && p.c === c && !p.sum && p.w.length === 1) ?? null);
  }
  const parts =
    values.flat().some((v) => !v) && (measured(a.measure).unit === "%" || values.flat().some((v) => v && /%/.test(v.text)))
      ? sharesOf(rows, across, values, paper.m.tables)
      : null;
  const cells = rows.map((name, i) =>
    values[i]!.map((v, j): Cell | null => {
      const sum = worked[j]?.[i] ?? parts?.[i]?.[j];
      if (sum) {
        if (!v) miss("number", `${called(name, across[j])}: the answer left out ${sum.text}, and the table gives it.`);
        return sum;
      }
      if (!v) {
        const p = crossing(i, j);
        if (!p) return null;
        miss("number", `${called(name, across[j])}: the answer left out ${p.w[0]!.text}, and the table has it.`);
        return cellIn(p.w[0]!, p, placeOf(T, p));
      }
      const t = tr[i]![j]!,
        at = across[j],
        its = t.own;
      const held = t.is === "swap" && !!t.hit && !!twice?.has(cellKey({ row: name, ...(at ? { at } : {}), text: v.text }));
      if (held) unsettled.twice.push({ row: name, ...(at ? { at } : {}), text: v.text });
      if ((t.is === "swap" || t.is === "nowhere") && !held) {
        miss(
          t.is === "swap" ? "swap" : "number",
          `${called(name, at)}: ${v.text} ${t.is === "swap" ? (t.under ? `stands beside ${t.under}` : "belongs to another name") : "isn't in the source"}${its ? `, and ${its.w[0]!.text} is there` : ""}.`,
        );
        ask.numbers.push({
          row: name,
          ...(at ? { at } : {}),
          text: v.text,
          ...(t.is === "swap" ? { moved: true, ...(t.under ? { under: t.under } : {}) } : {}),
          i,
          j,
        });
        return its ? cellIn(its.w[0]!, its, placeOf(T, its)) : null;
      }
      // "The survey cost £15" isn't how long the east desk took, and the table has the east desk's own number under this very measure.
      const theirs = t.is === "unsure" && !t.there && !t.hit?.spot ? ownCell(T, tr, name, at, a!.measure, j) : null;
      if (theirs && !stated(theirs.w[0]!, v)) {
        miss("swap", `${called(name, at)}: ${v.text} is in the write-up, for something else, and the table has ${theirs.w[0]!.text}.`);
        ask.numbers.push({ row: name, ...(at ? { at } : {}), text: v.text, moved: true, i, j });
        return cellIn(theirs.w[0]!, theirs, placeOf(T, theirs));
      }
      if (t.is === "unsure" && !t.there && !t.hit?.spot) unsettled.loose.push(`${called(name, at)}: ${v.text}`);
      if (t.is === "unsure" && t.there) unsettled.differs.push({ row: name, ...(at ? { at } : {}), wrote: v.text, there: t.there.text });
      if (t.is === "unsure")
        miss(
          "unsure",
          t.there
            ? `${called(name, at)}: the write-up says ${v.text}, and the table has ${t.there.text}.`
            : `${called(name, at)}: ${v.text} is in the source, and nothing there says it is its own.`,
        );
      const h = t.hit!;
      return cellIn(
        h.loose || !h.w.text ? { ...h.w, text: v.text, dp: v.dp } : h.w,
        h.spot,
        { ...h.place, ...(h.place.file ? {} : { file: written1(paper) }) },
        v,
      );
    }),
  );
  // Two rows that hold each other's numbers: the second is as wrong as the first, whichever of them the source gave away.
  for (const n of ask.numbers.filter((q) => q.moved && q.i !== undefined && q.j !== undefined)) {
    const its = tr[n.i!]![n.j!]!.own;
    if (!its) continue;
    for (const [k, name] of rows.entries()) {
      const v = values[k]![n.j!],
        h = tr[k]![n.j!]!.hit?.spot;
      if (k === n.i || !v || !h || h.g !== its.g || h.r !== its.r || h.c !== its.c || ask.numbers.some((q) => q.i === k && q.j === n.j)) continue;
      miss("swap", `${called(name, across[n.j!])}: ${v.text} stands beside ${n.row}.`);
      ask.numbers.push({ row: name, ...(across[n.j!] ? { at: across[n.j!]! } : {}), text: v.text, moved: true, under: n.row, i: k, j: n.j! });
      cells[k]![n.j!] = null;
    }
  }
  /** Its sign: the source's own, brackets below nothing where the table is about money, a change or a loss. */
  function cellIn(w: Written, p: Spot | undefined, place: Place, v?: Written): Cell {
    let n = Math.abs(w.v);
    const alone = !!w.held && (!p || p.w.length === 1),
      /* In a sentence, brackets are an aside unless the answer has them too or the write-up says what they mean. */ low =
        w.v < 0 || (alone && lossy(p) && (!!p || (!!v && (v.v < 0 || !!v.held)) || BRACKETS.test(paper.text))),
      text = /\d/.test(w.text) ? w.text : String(w.v);
    if (low) n = -n;
    else if (v && v.v < 0 && !w.held) {
      if (!p && place.quote && falls(place.quote, w)) n = -n;
      else miss("sign", `${v.text} has a minus sign in the answer and none in the source.`);
    } else if (!p && v && place.quote && /\bchange|\bdifference/i.test(a!.measure) && falls(place.quote, w)) n = -n;
    const cell: Cell = {
      v: n,
      dp: w.dp,
      text: low || !alone ? text : text.replace(/[()]/g, ""),
      ...(w.bound ? { bound: w.bound } : {}),
      ...(w.typed ? { typed: w.typed } : {}),
      place,
    };
    if (w.unit) own.set(cell, w.unit);
    return cell;
  }
  // Names that aren't the ones beside their numbers. "Lowest starters" and "Highest starters" over 0 to 15 and 26 or more: the order says which is which.
  const called1 = new Map<number, string>(),
    off = wrongNames(T, tables, rows, paper, tr),
    doubts = off.filter((w) => w.from === "doubt"),
    way =
      doubts.length > 1
        ? follows(
            doubts.map((w) => rows[w.i]!),
            doubts.map((w) => w.there),
          )
        : 0;
  for (const w of off) {
    const n = rows[w.i]!,
      own = bare(w.there),
      odd = w.from === "doubt" ? strange(n, w.there, paper) : null;
    if (w.from === "doubt" && way > 0) continue;
    if (odd && way >= 0) {
      miss("name", `${odd === n ? n : `${odd} in ${n}`} isn't in the source: the table calls it ${w.there}.`);
      called1.set(w.i, own);
      continue;
    }
    if (w.from === "doubt" && !way) {
      miss("unsure", `${n} isn't a name the source gives to ${w.there}, where its numbers stand.`);
      unsettled.names.push({ name: n, there: w.there });
      called1.set(w.i, n);
      continue;
    }
    // Words of the model's own, and a second look that can say whether they are fair ones.
    if (paper.looks && w.from === "nowhere" && unsettled.names.length < ASKED) {
      miss("unsure", `${n} isn't in the source, where it is called ${w.there}.`);
      unsettled.names.push({ name: n, there: w.there });
      called1.set(w.i, n);
      continue;
    }
    miss(
      "name",
      w.from === "nowhere" ? `${n} isn't in the source: the table calls it ${w.there}.` : `${n} isn't the name beside its numbers: ${w.there} is.`,
    );
    if (w.from !== "nowhere") ask.names.push({ name: n, there: w.there });
    called1.set(w.i, own);
  }
  // Names that nothing beside their numbers vouches for, down the side and then across.
  const doubt = (l: string[], dim: "row" | "across", done: Set<number>): Map<number, string> => {
    const v = vouch(T, tables, tr, l, dim, done, paper, told[dim]),
      out = new Map<number, string>(),
      foreign = v.wrong.some((w) => w.foreign && !w.cut);
    if (v.unsure) miss("unsure", v.unsure);
    if (v.words) miss("unsure", `Nothing in the source says "${v.words.word}": ${listed(v.words.names)}.`);
    for (const w of v.wrong) {
      const n = l[w.i]!;
      /* "No number given" for the slip a table calls "C no first question": whether that is a fair name is a question of meaning, and the look can be asked. */ if (
        paper.looks &&
        dim === "row" &&
        w.foreign &&
        w.there &&
        !w.cut &&
        unsettled.names.length < ASKED
      ) {
        miss("unsure", `${w.foreign} in ${n} isn't in the source, where it is called ${w.there}.`);
        unsettled.names.push({ name: n, there: w.there });
        out.set(w.i, n);
        continue;
      }
      miss(
        "name",
        w.foreign
          ? `${w.foreign === n ? n : `${w.foreign} in ${n}`} isn't in the source${w.cut ? ", so it's left off" : w.there ? `: the table calls it ${w.there}` : ""}.`
          : `${n} isn't the name beside its numbers: ${w.there} is.`,
      );
      if (!w.there || (!w.foreign && !foreign)) ask.names.push({ name: n, there: w.there });
      if (w.there) out.set(w.i, bare(w.there));
      else if (w.foreign) unsettled.unheard.push(n);
    }
    return out;
  };
  for (const [i, n] of doubt(rows, "row", new Set(called1.keys()))) called1.set(i, n);
  if (kind === "shares" && turnedShares(tr, across, a.measure)) {
    miss("name", `${across[0]} is the name of the whole, and it stands over the parts.`);
    ask.names.push({ name: across[0]!, there: across[1]! }, { name: across[1]!, there: across[0]! });
    across = [across[1]!, across[0]!];
  } else if (kind === "shares") {
    const own = deniedWhole(tr, across);
    if (own) {
      miss("name", `${across[1]} isn't the name of the whole: the source has ${own} there.`);
      ask.names.push({ name: across[1]!, there: own });
    }
  } else if (kind !== "dots" && across.length > 1) {
    const to = doubt(across, "across", new Set());
    across = across.map((n, j) => to.get(j) ?? n);
  }
  const names = distinct(
    rows.map((n, i) => called1.get(i) ?? n),
    T,
  );

  const middle = middleThere(T, tr, cells, paper.text);
  // What stands in the same table and wasn't copied.
  const left = leftOut(T, tables, kind, a),
    spoken = named(a.title, [...left.rows, ...(kind === "lines" ? left.points : [])], [...names, ...across]);
  if (spoken.length) {
    ask.title.push(...spoken);
    miss("title", `${listed(spoken)} is in the title and wasn't copied.`);
  }
  if (left.most) {
    ask.left = left.most;
    miss("left", `Fewer than half were copied: ${listed(left.most)} left out.`);
  }
  if (kind === "shares" && rows.length < 2) {
    ask.shape = "one";
    miss("shape", "There is one share and nothing to compare it with.");
  }
  // "In June the main desk was quickest", over the numbers of the March table.
  const away = otherTable(T, tr, rows, `${a.measure} ${a.title}`);
  if (away) {
    ask.shape = "column";
    ask.column = away;
    miss("unit", `The words are about ${away}, and the numbers come from another table.`);
  }
  const should = kind === "dots" && !away ? wrongColumn(T, tables, a.measure) : null;
  if (should) {
    ask.shape = "column";
    ask.column = should;
    miss("unit", `The numbers don't stand under ${should}, which is what the measure names.`);
  }

  // A step the table has between two that were copied keeps its place, and the line breaks there. Its numbers wait beside it, for the title to be held to.
  const skipped = new Map<string, (Cell | null)[]>();
  if (kind === "lines" && !q.turned && left.steps.length && left.steps.length <= PLAN_LIMITS.across && tables[0]) {
    const t = tables[0],
      dim = t.points === "along" ? "c" : "r",
      cross = dim === "c" ? "r" : "c",
      most = (l: number[]) => {
        const n = new Map<number, number>();
        for (const x of l) n.set(x, (n.get(x) ?? 0) + 1);
        return [...n].sort((x, y) => y[1] - x[1])[0]?.[0];
      },
      at = across.map((_, j) => most(t.used.filter((u) => u.j === j).map((u) => u.p[dim]))),
      line = rows.map((_, i) => most(t.used.filter((u) => u.i === i).map((u) => u.p[cross]))),
      run = at.every((x, j) => x !== undefined && (!j || x > at[j - 1]!)),
      add = left.steps
        .map((s) => ({ s, at: s.spots[0]![dim] }))
        .filter((x) => run && x.at > at[0]! && x.at < at.at(-1)!)
        .sort((x, y) => x.at - y.at);
    if (add.length && line.every((x) => x !== undefined)) {
      const order = [...across.map((name, j) => ({ name, at: at[j]!, j })), ...add.map((x) => ({ name: x.s.name, at: x.at, j: -1, s: x.s }))].sort(
        (x, y) => x.at - y.at,
      ) as { name: string; at: number; j: number; s?: { spots: Spot[] } }[];
      if (new Set(order.map((o) => o.name.toLowerCase())).size === order.length) {
        for (const r of cells) r.splice(0, r.length, ...order.map((o) => (o.j < 0 ? null : (r[o.j] ?? null))));
        for (const n of ask.numbers) if (n.j !== undefined) n.j = order.findIndex((o) => o.j === n.j);
        for (const o of order)
          if (o.s)
            skipped.set(
              o.name,
              line.map((x) => {
                const p = o.s!.spots.find((y) => y[cross] === x);
                return p ? cellIn(p.w[0]!, p, placeOf(T, p)) : null;
              }),
            );
        across = order.map((o) => o.name);
      }
    }
  }
  const kept = cells.flat().filter(Boolean).length;
  if (kept < Math.max(1, given * 0.5) || kept < 2) {
    miss("shape", "Too few of the numbers are in the source.");
    return done(null);
  }
  // A letter nobody can read among thousands and millions: whatever was drawn would have that one at the wrong size.
  if (kind !== "cloud" && [...own.values()].some((u) => sizeOf(u))) {
    const odd = rows.flatMap((_, i) => values[i]!.flatMap((v, j) => (v && cells[i]?.[j] ? [tr[i]?.[j]?.hit?.spot?.raw ?? ""] : []))).find(unsized);
    if (odd) {
      miss("shape", `Nobody can say what ${odd} is worth beside the others.`);
      return done(null);
    }
  }
  // What was measured, in a word the source never uses: a heading over the numbers that says something takes its place. With none, the word is the answer's own, and the person says whether it is right.
  const invented = kind === "cloud" ? null : unknownName(m.name, paper, true);
  let called2 = m.name;
  if (invented) {
    const there = headingOf(tr, kind === "dots"),
      h = there && telling(there).length ? measured(there) : null;
    if (h) {
      miss("name", `Nothing in the source says "${invented}", which is what the measure is called: the table says ${h.name}.`);
      ask.measure = { word: invented, there: h.name };
      called2 = h.name;
    } else unsettled.ours = m.name;
  }
  // Marks typed "18/20" all the way down: the most there is belongs to the scale, unless the measure has it.
  const tops =
      kind === "cloud" || kind === "shares" || clock
        ? []
        : cells.flatMap((r, i) =>
            r.flatMap((c, j) => {
              const t = c ? (tr[i]?.[j]?.hit?.spot?.raw ?? "") : "";
              return c ? [parseFloat(t) === Math.abs(c.v) ? outOf(t) : undefined] : [];
            }),
          ),
    top = tops.length > 1 && tops.every((x) => x === tops[0]) ? tops[0] : undefined;
  if (top && !new RegExp(`(?<![\\d.])${top}(?![\\d.])`).test(called2)) called2 = `${called2}, out of ${top}`;
  // The unit beside the numbers, or over them, is theirs, whatever the answer calls it.
  const first = (m.unit ?? m.tail) ? undefined : opens(m.name),
    beside =
      kind === "cloud" || kind === "shares" || clock
        ? null
        : unitThere(tr, own, cells, paper, a.file?.table ? a.file.x : undefined, cornerUnit(T, tr)),
    wrongUnit = !!beside && !!(m.unit ?? m.tail ?? first) && otherUnit((m.unit ?? m.tail ?? first)!, beside);
  if (wrongUnit) miss("unit", `The answer is in ${m.unit ?? m.tail ?? first}, and the source has ${beside} there.`);
  if (wrongUnit && first) {
    const h = headingOf(tr, kind === "dots");
    called2 = h && telling(h).length ? measured(h).name : "Time";
  }
  const unit =
      kind === "cloud" || kind === "shares"
        ? undefined
        : oneUnit(
            cells,
            own,
            wrongUnit ? beside! : (m.unit ?? sameUnit(values, tr) ?? (!m.tail && !first && steps(tr) ? (beside ?? undefined) : undefined)),
            COUNTS.test(
              `${a.measure} ${tr
                .flat()
                .flatMap((t) => t.hit?.spot?.heads ?? [])
                .join(" ")}`,
            ),
          ),
    tail = wrongUnit ? undefined : m.tail;
  const foreignAcross = a.acrossName ? unknownName(a.acrossName, paper, true) : null;
  if (foreignAcross) {
    const own = headingAlong(T, tables);
    if (own && telling(own).length) {
      miss("name", `Nothing in the source says "${foreignAcross}", which is what the scale along the bottom is called: the table has ${own}.`);
      ask.names.push({ name: a.acrossName, there: own });
      a.acrossName = own;
    } else unsettled.ours ??= a.acrossName;
  }
  if (!a.acrossName && kind === "lines") a.acrossName = stepsCalled(T, tables);
  for (const k of ["rowIs", "rowsAre"] as const) {
    const f = a[k] ? unknownName(a[k], paper, true) : null;
    if (!f) continue;
    /* The table has its own word for them, so a word nobody wrote isn't used. */ if (telling(headingAlong(T, tables, "things") ?? "").length)
      a[k] = "";
    else unsettled.ours ??= a[k];
  }
  const alongside = a.acrossName && kind === "lines" ? measured(a.acrossName) : null,
    where = kind === "lines" ? points(across) : {},
    acrossUnit = (alongside ? wholeUnit(alongside) : undefined) ?? where.unit;
  const divided = kind === "whole",
    lead = divided
      ? [
          ...new Set(
            a.strong.flatMap((s) => {
              const k = match(s, across, q.across);
              return k < 0 ? [] : [across[k]!];
            }),
          ),
        ].slice(0, 8)
      : [],
    strong = [
      ...new Set(
        a.strong.flatMap((s) => {
          const k = match(s, names, rows);
          if (k < 0 && !(divided && match(s, across, q.across) >= 0)) miss("strong", `${s} isn't one of the rows.`);
          return k < 0 ? [] : [names[k]!];
        }),
      ),
    ].slice(0, 2);
  const limit = limitIn(
      a,
      paper,
      { ...m, ...(unit ? { unit } : {}) },
      alongside ? { ...alongside, ...(alongside.unit ? {} : { unit: where.unit }) } : where.unit ? { unit: where.unit } : null,
      kind,
      cells,
      miss,
    ),
    on = a.note.text ? match(a.note.on, names, rows) : -1,
    at = a.note.at ? match(a.note.at, across, q.across) : -1,
    turned = q.turned && a.note.at ? match(a.note.at, names, rows) : -1;
  // The rows of the same table that weren't copied, with their numbers under the same headings.
  const col = tables[0]
      ? values[0]!.map((_, j) => {
          const n = new Map<number, number>();
          for (const u of tables[0]!.used) if (u.j === j) n.set(u.p.c, (n.get(u.p.c) ?? 0) + 1);
          return [...n].sort((x, y) => y[1] - x[1])[0]?.[0];
        })
      : [],
    beyond = q.turned
      ? []
      : left.rest
          .map((o) => ({
            name: o.name,
            cells: col.map((c) => {
              const p = o.spots.find((x) => x.c === c);
              return p ? cellIn(p.w[0]!, p, placeOf(T, p)) : null;
            }),
          }))
          .filter((o) => o.cells.some(Boolean));
  // Twelve rowers, and the table's own "Mean" under them: the size of the finding, when it is the mean of the rows that are drawn.
  const average =
    kind === "pairs" && !q.turned && names.length > 3 && tables[0]
      ? averageRow(T.sheets[tables[0].g]!.spots, col, cells, (p) => cellIn(p.w[0]!, p, placeOf(T, p)), clock)
      : null;
  if (a.note.text && on < 0 && turned < 0 && names.length > 1) miss("note", `The note is about ${a.note.on || "no row"}.`);
  const out: Copied = {
    kind,
    measure: called2 || cap(a.rowIs || "Value"),
    ...(unit ? { unit } : {}),
    ...(tail && tail !== unit ? { tail } : {}),
    across: across.map((name, j) => ({ name, ...(where.at ? { at: where.at[j]! } : {}) })),
    ...(alongside?.name ? { acrossName: alongside.name } : {}),
    ...(acrossUnit ? { acrossUnit } : {}),
    rows: names.map((name, i) => ({ name, cells: cells[i]! })),
    rowIs: q.turned ? "" : a.rowIs,
    rowsAre: q.turned ? "" : a.rowsAre || (a.rowIs ? plural(a.rowIs) : ""),
    strong,
    ...(limit ? { limit } : {}),
    title: cap(a.title),
    ...(a.note.text
      ? {
          note: {
            text: a.note.text,
            on: turned >= 0 ? names[turned]! : on >= 0 ? names[on]! : names.length === 1 ? names[0]! : "",
            ...(at >= 0 && !q.turned ? { at: across[at]! } : {}),
          },
        }
      : {}),
    ...(a.tested ? { tested: a.tested } : {}),
    ...(middle ? { middle } : {}),
    from: sourceOf(tr, paper),
    leftOut: left.said,
    ...(average ? { average } : {}),
    ...(beyond.length ? { others: beyond } : {}),
    ...(skipped.size ? { skipped: across.map((n) => skipped.get(n) ?? null) } : {}),
    ...(lead.length ? { lead } : {}),
  };
  // A line may join two numbers only when they are one thing measured twice (twice.ts), whatever the answer calls them.
  if (kind === "pairs" && !twiceDone(out, paper.text)) out.kind = "sides";
  spreadThere(T.sheets, out, paper.text, paper.m.tables);
  return done(out);
}
/** "mean ± SD": the words that say what the number typed before a ± is. */
const WITH_SPREAD = String.raw`\b(?:means?|averages?|medians?)(?:\s+values?)?\s*[(,]?\s*(?:±|\+/-|(?:(?:with|and)\s+(?:(?:one|the|its|their)\s+)?)?(?:standard\s+(?:dev|err)|s\.?\s?[de]\.?(?:m\.?)?s?\b))`;
const OF_TYPED = new RegExp(WITH_SPREAD, "i"),
  OF_ALL_TYPED = new RegExp(
    String.raw`\b(?:values?|results?|data|figures|numbers|readings|measurements|all)\b[^.;|]{0,30}\b(?:is|are|was|were|as)\b[^.;|]{0,24}?${WITH_SPREAD}`,
    "i",
  );
/** What the source calls every one of the copied numbers: "Mean firmness" over them, beside them or over their block. Of a number typed with its spread the caption says it too, "Mean of 5 bars, ± one standard deviation", or a line of its own on the sheet, "mean ± SD, n = 6", or the write-up, "Values are means ± one standard error". A caption alone may be about another of its columns. */
function middleThere(T: Tracer, tr: Trace[][], cells: (Cell | null)[][], text: string): Copied["middle"] {
  const all = OF_ALL_TYPED.exec(text)?.[0],
    lines = (g: number) =>
      T.sheets[g]!.g.cells.flatMap((r) => {
        const f = r.filter((s) => s.trim());
        return f.length === 1 && OF_TYPED.test(f[0]!) ? f : [];
      });
  const is = cells.flatMap((r, i) =>
    r.flatMap((c, j) => {
      if (!c) return [];
      const p = tr[i]?.[j]?.hit?.spot,
        /* "512 (38)": what stands in brackets is a spread where the words say so. */ held =
          !c.typed && !!p && /\d\s*\(\s*\d[\d.,]*\s*\)/.test(p.raw),
        over =
          c.typed || held
            ? [...(p ? [...p.titles, ...T.sheets[p.g]!.place, ...lines(p.g)] : []), all].filter((s) => c.typed || OF_TYPED.test(s ?? ""))
            : [];
      return [[...(p ? [...p.heads, p.side[0], p.block] : []), ...over].map((s) => middleIn(s?.replace(/_/g, " "))).find(Boolean)];
    }),
  );
  return is.every((k) => k === is[0]) ? is[0] : undefined;
}
/** How many names the second look is asked about. */
export const ASKED = 3;
/** The row a table calls its mean, in every column that was copied, and only when it comes out as the mean of the copied rows. */
function averageRow(spots: Spot[], col: (number | undefined)[], cells: (Cell | null)[][], cellOf: (p: Spot) => Cell, clock?: Clock): Cell[] | null {
  const rows = [
    ...new Set(
      spots
        .filter(
          (p) =>
            p.sum &&
            /^(?:(?:overall|group|the) )?(?:means?|averages?|avg\.?)\b/i.test(p.side[0] ?? "") &&
            !/\b(?:diff\w*|change|gap|sd|error)\b/i.test(p.side[0] ?? ""),
        )
        .map((p) => p.r),
    ),
  ];
  if (!col.length || cells.some((r) => r.some((c) => !c))) return null;
  for (const r of rows) {
    const l = col.map((c) => spots.find((p) => p.r === r && p.c === c && p.w.length === 1));
    if (!l.every((p): p is Spot => !!p)) continue;
    const got = l.map(cellOf);
    // A whole step of its last printed place, since the rows were rounded too.
    const step = (c: Cell) =>
      clock
        ? 10 ** -(/\.(\d+)/.exec(c.text)?.[1]?.length ?? 0) / (clock === "h" && !/:.*:/.test(c.text) ? 60 : clock === "h" ? 3600 : 60)
        : 10 ** -c.dp;
    if (got.every((c, j) => Math.abs(cells.reduce((n, row) => n + row[j]!.v, 0) / cells.length - c.v) <= step(c) * 1.01)) return got;
  }
  return null;
}
/** The same number, as far as the shorter of the two goes. */
const stated = (a: Written, b: Written): boolean => {
  const dp = Math.min(a.dp, b.dp);
  return Math.abs(Math.abs(a.v) - Math.abs(b.v)) < 0.51 * 10 ** -dp;
};
/** The one number a table gives for this row under this measure, when every table that has it agrees: by the row's own name, in the column the others stand in or the one the measure names. */
function ownCell(T: Tracer, tr: Trace[][], row: string, at: string | undefined, measure: string, j: number): Spot | null {
  const low = (s: string) => squash(s).toLowerCase(),
    says = low(measured(at ?? measure).name),
    lane = tr.flatMap((r) => {
      const p = r[j]?.is !== "unsure" ? r[j]?.hit?.spot : undefined;
      return p ? [p] : [];
    });
  const l = T.sheets.flatMap((s) =>
    s.spots.filter(
      (p) =>
        !p.sum &&
        p.w.length === 1 &&
        low(p.side[0] ?? "") === low(row) &&
        (lane.some((q) => q.g === p.g && q.c === p.c) || p.heads.some((h) => low(measured(h).name) === says)),
    ),
  );
  return l.length && l.every((p) => stated(p.w[0]!, l[0]!.w[0]!)) ? l[0]! : null;
}
/**
 * The table the words name, when the numbers all come from another just like it: the same rows, one line each, under the
 * same heading, with other numbers in them. Null when the words name both, or neither.
 */
function otherTable(T: Tracer, tr: Trace[][], rows: string[], words: string): string | null {
  const used = tr.flatMap((r, i) => r.flatMap((t) => (t.hit?.spot ? [{ p: t.hit.spot, row: squash(rows[i]!).toLowerCase() }] : []))),
    low = (s: string) => squash(s).toLowerCase(),
    count = (g: number) => used.filter((u) => u.p.g === g).length,
    main = used.map((u) => u.p.g).sort((a, b) => count(b) - count(a))[0];
  if (main === undefined || count(main) * 2 <= used.length) return null;
  const alike = T.sheets.map((s, g) => {
    if (g === main) return false;
    const l = used
      .filter((u) => u.p.g === main)
      .map((u) => ({ u, own: s.spots.filter((p) => low(p.side[0] ?? "") === u.row && !!p.heads[0] && low(p.heads[0]) === low(u.p.heads[0] ?? "")) }));
    return l.length > 1 && l.every((x) => x.own.length === 1) && l.some((x) => !stated(x.own[0]!.w[0]!, x.u.p.w[0]!));
  });
  if (!alike.some(Boolean)) return null;
  const names = T.sheets.map(
      ({ g }) =>
        new Set(
          wordsOf([g.from.file.replace(/\.\w+$/, "").replace(/[_.-]+/g, " "), g.from.part ?? "", g.name].join(" "))
            .filter((w) => !w.small && w.w.length > 2)
            .map((w) => w.w),
        ),
    ),
    said = wordsOf(words).map((w) => w.w),
    own = (g: number) => said.some((w) => names[g]!.has(w) && names.every((n, k) => k === g || (k !== main && !alike[k]) || !n.has(w)));
  if (own(main)) return null;
  const g = alike.findIndex((x, k) => x && own(k));
  if (g < 0) return null;
  const from = T.sheets[g]!.g.from;
  return from.part ?? from.file;
}
const called = (row: string, at?: string) => (at ? `${row}, ${at}` : row);
/** The write-up's own name, where a table in it gives one. */
const written1 = (p: Paper): string => p.grids.find((g) => g.inText)?.from.file ?? "";
const LOSSY =
    /[£$€]|\b(?:profit|loss|surplus|deficit|net|cash|margin|balance|budget|earning|income|takings|revenue|chang|differen|growth|gain|varian|return|swing|shift|elasticit|increas|decreas|rise|fall|drop|movement|anomal|surprise|over ?\/ ?under)\w*/i,
  BRACKETS = /\bbrackets?\b[^.]{0,60}\b(?:loss|negative|below|minus|fall|owed|deficit|decrease|under)|\bnegative\b[^.]{0,40}\bbrackets/i;
const FALLS =
  /\b(?:fell|fall|falls|fallen|down|dropped|drop|drops|lost|lose|loses|shrank|declined|decreased|reduced|lower|less|fewer|cut|slipped|loss of)\b[^.;,]{0,26}$/i;
const falls = (quote: string, w: Written): boolean => {
  const at = quote.indexOf(w.text);
  return at > 0 && FALLS.test(quote.slice(0, at));
};
const placeOf = (T: Tracer, p: Spot): Place => {
  const g = T.sheets[p.g]!.g;
  return { file: g.from.file, ...(g.from.part ? { part: g.from.part } : {}), row: g.at[p.r]!, col: p.c + 1 };
};

/** The answer as a grid: the kind that fits what was given, the names across, and every value read. */
type Shaped = {
  kind: Exclude<Kind, "none" | "dates">;
  rows: string[];
  across: string[];
  values: (Written | null)[][];
  /** Its one row was laid on its side. */ turned?: boolean;
};
function shaped(a: Answer, miss: (id: Miss["id"], what: string) => void, comma: boolean, clock?: Clock): Shaped | "across" | "units" {
  let kind = (a.kind === "sides" ? "pairs" : a.kind) as Shaped["kind"],
    across = a.across,
    rows = a.rows.map((r) => r.name),
    text = a.rows.map((r) => r.values);
  const say = (s: string) => miss("bent", s);
  // Two names given as rows and the things across.
  if (kind === "pairs" && across.length > 2 && rows.length === 2) {
    say("rows and names across were the wrong way round");
    [rows, across, text] = [across, rows, across.map((_, j) => text.map((r) => r[j] ?? ""))];
  }
  const wide = Math.max(...text.map((r) => r.length)),
    pct = /%|\bper ?cent/i.test(a.measure);
  if (kind === "whole") {
    // The parts given as the rows: one whole with a number for each, or the wholes across the top.
    const low = (l: string[]) => l.map((n) => squash(n).toLowerCase()),
      said = low(a.strong);
    if (wide === 1 && rows.length > 1 && across.length < 2) {
      say("the parts were given as rows");
      [across, rows, text] = [rows, [across[0] || (a.rowIs ? `Every ${a.rowIs}` : "All of them")], [text.map((r) => r[0] ?? "")]];
    } else if (said.length && !low(across).some((n) => said.includes(n)) && said.every((n) => low(rows).includes(n))) {
      say("rows and names across were the wrong way round");
      [rows, across, text] = [across, rows, across.map((_, j) => text.map((r) => r[j] ?? ""))];
    }
    const w = across.length;
    if (w < 2) {
      say("a whole with one part was read as dots");
      kind = "dots";
    } else return { kind, rows, across, values: text.map((r) => Array.from({ length: w }, (_, j) => valueIn(r[j] ?? "", comma, clock, pct))) };
  }
  // "8 of 41" in one cell is a part and its whole.
  if (kind === "shares" && wide === 1) {
    const two = text.map((r) => {
      const w = written(r[0] ?? "", comma);
      return w.length > 1 && /\d\s*(?:\/|(?:out )?of)\s*(?:the\s|all\s)?\d/i.test(r[0]!) ? w.slice(0, 2) : null;
    });
    if (two.every(Boolean))
      return {
        kind,
        rows,
        across:
          across.length === 2
            ? across
            : [a.measure.split(/[,(]/)[0]!.trim() || "Part", a.rowsAre && !/group/i.test(a.rowsAre) ? cap(a.rowsAre) : "All"],
        values: two as Written[][],
      };
    say("shares without their wholes were read as dots");
    kind = "dots";
  }
  let values = text.map((r) =>
    Array.from({ length: Math.max(wide, across.length) }, (_, j) =>
      valueIn(r[j] ?? "", comma, clock, pct || (kind !== "shares" && /%|\bper ?cent/i.test(across[j] ?? ""))),
    ),
  );
  if (kind === "shares" && values.some(([p, w]) => p?.unit === "%" && w && w.unit !== "%")) {
    say("the parts are percentages, so they were read as dots");
    return { kind: "dots", rows, across: [], values: values.map((r) => [r[0]!]) };
  }
  // 1.02 J of 1.32 J counts nobody: drawn as people it would be "1 of 1". It is two amounts on one scale, the whole and then what is left of it.
  if (kind === "shares" && wide === 2 && across.length === 2 && amounts(values, a.measure)) {
    say("the parts are amounts of something and no count, so they were read as pairs");
    return { kind: "pairs", rows, across: [across[1]!, across[0]!], values: values.map((r) => [r[1] ?? null, r[0] ?? null]) };
  }
  if (kind === "dots" && wide > 1) kind = wide === 2 ? "pairs" : "lines";
  if ((kind === "pairs" || kind === "lines" || kind === "cloud" || kind === "shares") && wide === 1 && across.length < 2) {
    say(`${kind} with one number each were read as dots`);
    kind = "dots";
  }
  if (kind === "dots") return { kind, rows, across: [], values: values.map((r) => [r[0] ?? null]) };
  if (across.length > wide && values.every((r) => r.slice(wide).every((v) => !v))) {
    across = across.slice(0, Math.max(wide, kind === "lines" ? across.length : 2));
  }
  if (across.length < wide) {
    if (across.length + 1 === wide && values.every((r) => !r[wide - 1])) values = values.map((r) => r.slice(0, -1));
    else return "across";
  }
  values = values.map((r) => r.slice(0, across.length));
  if (kind === "pairs" && across.length > 2) kind = "lines";
  if (kind === "lines" && across.length === 2 && rows.length > 1) kind = "pairs";
  // Two units can't share a scale.
  if (kind === "pairs" || kind === "shares") {
    const u = across.map((x) => measured(x)).map((x) => x.unit ?? x.tail),
      own = [0, 1].map((j) => {
        const l = values.flatMap((r) => (r[j] ? [r[j]!.unit ?? ""] : []));
        return l.length && l.every((x) => x === l[0]) ? l[0]! : "";
      });
    if ((u[0] && u[1] && normaliseUnit(u[0]) !== normaliseUnit(u[1])) || (own[0] && own[1] && own[0] !== own[1])) {
      if (kind === "pairs" && rows.length > 3) {
        say("pairs in two units were read as points");
        kind = "cloud";
      } else return "units";
    }
  }
  // One thing under two names is two things to compare.
  if ((kind === "pairs" || (kind === "lines" && across.length === 2)) && rows.length === 1) {
    say("one row under two names was read as two dots");
    return { kind: "dots", rows: across, across: [], values: across.map((_, j) => [values[0]![j] ?? null]), turned: true };
  }
  // A point no row has a number at, when the names are all that was given.
  return { kind, rows, across, values };
}
const valueIn = (v: string, comma: boolean, clock: Clock | undefined, pct: boolean): Written | null => {
  if (!v || isGap(v)) return null;
  const w = cellNumbers(v, comma, clock),
    all = w.length ? w : written(v, comma);
  if (!all.length) {
    const n = wordNumber(v);
    return n === null ? null : { v: n, dp: 0, text: String(n), at: 0, end: v.length };
  }
  return (pct && all.length > 1 ? all.find((x) => x.unit === "%") : undefined) ?? all[0]!;
};

/** Where each point along the bottom stands, when its name is a number or a date. Ranges and names stand evenly. */
function points(names: string[]): { at?: number[]; unit?: string } {
  const w = names.map((n) => {
      const l = cellNumbers(n);
      return l.length === 1 ? l[0]! : null;
    }),
    start =
      names.length > 2 &&
      !w[0] &&
      /^(?:start|baseline|outset|beginning|begin|control|none|before)\b/i.test(names[0]!) &&
      w.slice(1).every((x) => x && x.v > 0);
  const steps = (l: number[]) => l.every((v, i) => i === 0 || v > l[i - 1]!) || l.every((v, i) => i === 0 || v < l[i - 1]!);
  if (start) {
    const l = [0, ...w.slice(1).map((x) => x!.v)];
    return steps(l) ? { at: l } : {};
  }
  if (w.every(Boolean)) {
    const u = [...new Set(w.map((x) => x!.unit ?? ""))];
    if (u.length === 1 || (u.length === 2 && u.includes("") && w.some((x) => x!.v === 0 && !x!.unit))) {
      const l = w.map((x) => x!.v);
      return steps(l) ? { at: l, ...(u.find(Boolean) ? { unit: u.find(Boolean)! } : {}) } : {};
    }
    const to = u.find(Boolean)!,
      l = w.map((x) => x!.v * (unitFactor(x!.unit ?? to, to) ?? NaN));
    return l.every(Number.isFinite) && steps(l) ? { at: l, unit: to } : {};
  }
  const d = names.map((n) => parseDay(n));
  if (d.every(Boolean)) {
    const l = d.map((x) => x!.d);
    return steps(l) ? { at: l } : {};
  }
  const t = timesIn(names, isGap);
  return t && t.levels.length === names.length && [...t.lv].every((k, i) => k === i) ? { at: t.at } : {};
}

/** Every number stands under a step with a unit of its own: "10 min", "20 °C". */
const steps = (tr: Trace[][]): boolean => {
  const l = tr.flat().flatMap((t) => (t.hit?.spot ? [t.hit.spot.heads[0] ?? ""] : []));
  return l.length > 1 && l.every(isStep);
};
/** The unit in the corner of such a table, "Temperature (°C)" over the names, where it isn't the steps' own. */
function cornerUnit(T: Tracer, tr: Trace[][]): string | undefined {
  const p = tr.flat().find((t) => t.hit?.spot)?.hit?.spot;
  if (!p || !steps(tr)) return undefined;
  const cells = T.sheets[p.g]!.g.cells,
    row = cells
      .slice(0, p.r)
      .reverse()
      .find((r) => squash(r[p.c] ?? "") === p.heads[0]),
    said = row?.slice(0, p.c).find((x) => x.trim()) ?? "",
    u = headingUnit(said).unit;
  return u && !new RegExp(`\\d\\s?${u.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`).test(p.heads[0]!) ? u : titleUnit(T);
}
/** "Shadow length (cm)" on a line of its own, over the whole of a table that has these numbers. */
function titleUnit(T: Tracer): string | undefined {
  const l = T.found.flat().flatMap((q) =>
    q.flatMap((h) => {
      const p = h?.spot;
      if (!p || h.not) return [];
      const u = T.sheets[p.g]!.g.cells.slice(0, p.r)
        .filter((r) => r.length > 1 && r.filter((c) => c.trim()).length === 1)
        .map((r) => headingUnit(r.find((c) => c.trim())!).unit)
        .find(Boolean);
      return u ? [u] : [];
    }),
  );
  return l.length > 1 && new Set(l).size === 1 ? l[0] : undefined;
}
/** What is counted in thousands and never in kelvin. */
const COUNTS =
  /\b(?:views?|visits?|visitors|streams?|plays|downloads?|followers|subscribers|users|likes|clicks|shares|listeners|readers|viewers|people|population|residents|members|sales|sold|steps|words|copies|votes|requests|records|rows|homes|jobs|tickets|orders|salary|wages?|pay|price|cost|budget|income|revenue|number|count|total)\b/i;
/** A letter or a word after a number that might be its size, and that nobody here can read: "1.7T", "3 lakh". */
const unsized = (t: string): boolean => {
  const w = /\d\s?([A-Za-z]{1,2}|lakhs?|crores?|trillions?|mio|mln|mil)$/.exec(squash(t))?.[1];
  return !!w && w !== "k" && !sizeIn(w);
};
/** The one unit every number is written with, when the measure gives none. */
function sameUnit(values: (Written | null)[][], tr: Trace[][]): string | undefined {
  const l = values.flatMap((r, i) => r.flatMap((v, j) => (v ? [tr[i]![j]!.hit?.w.unit ?? v.unit ?? ""] : []))),
    u = new Set(l);
  return u.size === 1 && l[0] && l[0].length <= 5 ? measured(`x, ${l[0]}`).unit : undefined;
}
/** Every number on one scale: the measure's unit, or the one most of them have. "39p" beside "£1.40" is worth 0.39, and prints as it was typed. */
function oneUnit(cells: (Cell | null)[][], own: Map<Cell, string>, unit?: string, counts = false): string | undefined {
  const l = cells.flat().filter((c): c is Cell => !!c),
    sizes = l.map((c) => sizeOf(own.get(c)));
  // "860K" beside "1.9M" beside "950": thousands, millions and ones on one scale. A K with nothing to say it counts is kelvin.
  if (sizes.some(Boolean) && l.every((c, i) => sizes[i] || !own.has(c)) && (!unit || sizeOf(unit)) && (counts || l.some((c) => own.get(c) !== "K"))) {
    const most = (x: number) => sizes.filter((y) => y === x).length,
      big = [...new Set(sizes.filter((x): x is number => !!x))].sort((a, b) => most(b) - most(a) || b - a)[0]!;
    l.forEach((c, i) => {
      const f = (sizes[i] ?? 1) / big;
      if (f !== 1) {
        c.v = Number((c.v * f).toPrecision(12));
        c.dp = Math.max(0, c.dp - Math.round(Math.log10(f)));
      }
    });
    return big === 1e3 ? "k" : big === 1e6 ? "M" : "bn";
  }
  const u = l.map((c) => {
      const x = own.get(c);
      return x === "£" && /^£./.test(unit ?? "") ? undefined : x;
    }),
    kinds = [...new Set(u.filter((x): x is string => !!x))],
    many1 = (x: string) => u.filter((y) => y === x).length;
  if (!kinds.length || (!unit && u.filter(Boolean).length < l.length / 2)) return unit;
  // All in one unit, and the measure in another of its kind: the numbers' own.
  if (kinds.length === 1 && u.every(Boolean))
    return !unit || unitFactor(kinds[0], unit) !== null ? (unitFactor(kinds[0], unit) === 1 ? unit : kinds[0]!.length <= 5 ? kinds[0] : unit) : unit;
  const to = unit ?? kinds.sort((a, b) => many1(b) - many1(a))[0]!;
  l.forEach((c, i) => {
    const f = u[i] ? unitFactor(u[i], to) : null;
    if (!f || f === 1) return;
    c.v = Number((c.v * f).toPrecision(12));
    c.dp = Math.max(0, c.dp - Math.round(Math.log10(f)));
    if (!/[A-Za-z£$€%]/.test(c.text)) c.text = `${c.text}${u[i] === "p" ? "" : " "}${u[i]}`;
  });
  return to;
}
/** The row a name means: the same words, or else the one that is clearly closest. */
function match(s: string, names: string[], before: string[]): number {
  const low = squash(s).toLowerCase();
  if (!low) return -1;
  for (const l of [names, before]) {
    const k = l.findIndex((n) => squash(n).toLowerCase() === low);
    if (k >= 0) return k;
  }
  const f = new Names(names, names).of([s]),
    top = Math.max(...f);
  return top >= 0.55 && f.filter((x) => x > top - 0.1).length === 1 ? f.indexOf(top) : -1;
}
/** "mug" and "mugs", "stretch of the book" and "stretches of the book". */
const plural = (s: string): string => {
  const q = /^(.*?\S)(\s(?:of|in|at|on|for|to|with|from|per|by)\s.*)$/i.exec(s);
  return q ? `${many(q[1]!)}${q[2]}` : many(s);
};
const many = (s: string): string =>
  /(?:s|x|z|ch|sh)$/i.test(s) && !/(?:ies|ses|[^s]s)$/i.test(s)
    ? `${s}es`
    : /[^aeiou]y$/i.test(s)
      ? `${s.slice(0, -1)}ies`
      : /\b(?:person)$/i.test(s)
        ? s.replace(/person$/i, "people")
        : /\bchild$/i.test(s)
          ? `${s}ren`
          : /(?:wo)?man$/i.test(s)
            ? s.replace(/man$/i, "men")
            : /s$/i.test(s)
              ? s
              : `${s}s`;

/** The rows, points and columns of the same table that weren't copied, as the graph says it, and as the model is asked. */
function leftOut(
  T: Tracer,
  tables: Table[],
  kind: Shaped["kind"],
  a: Answer,
): {
  rows: string[];
  points: string[];
  most?: string[];
  said: string[];
  rest: { name: string; spots: Spot[] }[];
  steps: { name: string; spots: Spot[] }[];
} {
  const all = tables.map((t) => others(T, t)),
    join = (f: (o: (typeof all)[number]) => string[]) => [...new Set(all.flatMap(f))],
    rows = join((o) => o.things),
    points = join((o) => (kind === "lines" ? o.points : [])),
    more = join((o) => [...o.more, ...(kind === "lines" ? [] : o.points)]).filter((n) => /[A-Za-z]{2}/.test(n)),
    said: string[] = [];
  const things = a.rowsAre || (a.rowIs && plural(a.rowIs)) || "",
    word = things && things.split(" ").length < 3 ? cap(things) : "Rows";
  if (rows.length) said.push(`${word} not shown: ${listed(rows)}`);
  if (points.length)
    said.push(`Not shown: ${listed(points)}${points.every((p) => /^[\d.,\s\u2212-]+$/.test(p)) && a.acrossName ? ` (${a.acrossName})` : ""}`);
  if (more.length) said.push(`Also in the table: ${listed(more)}`);
  // Most of it was left out, and it would have fitted.
  const few = (left: number, had: number, room: number) => left > had && left + had <= room,
    o = all[0],
    most =
      o && few(o.things.length, o.had.things, PLAN_LIMITS.rows)
        ? o.things
        : o && kind === "lines" && few(o.points.length, o.had.points, PLAN_LIMITS.across)
          ? o.points
          : undefined;
  return { rows, points, ...(most ? { most } : {}), said, rest: all[0]?.rest ?? [], steps: all[0]?.steps ?? [] };
}
/** Two rows of one name are told apart by what else their lines are called. */
function distinct(names: string[], T: Tracer): string[] {
  return names.map((n, i) => {
    const same = names.flatMap((x, k) => (x.toLowerCase() === n.toLowerCase() ? [k] : []));
    if (same.length < 2) return n;
    const label = (k: number): string[] => {
        const p = T.found[k]?.flat().find((h) => h?.spot)?.spot;
        return p ? [...p.side, ...(p.block ? [p.block] : []), ...p.heads, ...p.titles] : [];
      },
      mine = label(i).find((l) => l.length < 30 && same.every((k) => k === i || !label(k).includes(l)));
    return mine ? `${n}, ${mine}` : same[0] === i ? n : `${n} (${same.indexOf(i) + 1})`;
  });
}
/** The limit, when the source gives it: in the unit of the numbers, on the scale it belongs to. */
/** "Highest possible score", "full marks": as far as the numbers can go. */
const TOP_NAME =
  /\b(?:(?:highest|maximum|max|top|best|most|lowest|minimum) (?:possible|available)|full marks|(?:maximum|max|top|highest) (?:score|marks?|points?|rating)|end of (?:the )?scale)\b/i;
/** What a level others are judged by is called. */
const LINE_NAME =
  /\b(?:limits?|targets?|ceilings?|floors?|thresholds?|cut-?offs?|guidelines?|minimum|maximum|min|max|pass mark|standards?|goals?|aims?|briefs?|specs?|specifications?|budgets?|benchmarks?|requirements?|recommend\w*|required|allowed|averages?|means?|medians?|typical|normal|usual|expected|accepted|rated|declared|label\w*|design|book|published|textbook|national|legal|safe|safety|trigger|baseline|chance|random|guess\w*)\b/i;
export const ABOUT = /^\s*(?:about|around|roughly|approximately|approx\.?|circa|~)\s/i;
const RATIO_CAPS = /\b(?:OR|HR|RR|IRR|aOR|aHR)s?\b/,
  RATIO = /\b(?:odds|risk|hazards?|(?:incidence |incident |mortality |event )?rate|prevalence)[- ]ratios?\b|\brelative risks?\b/i,
  LOGGED = /\b(?:log|ln)\b/i;
function limitIn(
  a: Answer,
  paper: Paper,
  m: { unit?: string; tail?: string },
  along: { unit?: string; tail?: string } | null,
  kind: Shaped["kind"],
  cells: (Cell | null)[][],
  miss: (id: Miss["id"], what: string) => void,
): Copied["limit"] {
  // Odds, risk, hazard and rate ratios have their "no difference" at 1 by what they are: no write-up has to call it a limit.
  if (
    kind !== "shares" &&
    kind !== "cloud" &&
    (RATIO.test(a.measure) || (RATIO_CAPS.test(a.measure) && !/[A-Z]{3} [A-Z]{3}/.test(a.measure))) &&
    !LOGGED.test(a.measure) &&
    (!a.limit.value || Number(a.limit.value.trim()) === 1) &&
    cells.flat().filter((c) => c && c.v > 0).length === cells.flat().filter(Boolean).length
  )
    return { v: 1, text: "1", name: "No difference", on: "values" };
  if (!a.limit.value) return undefined;
  const read = valueIn(
      a.limit.value,
      paper.grids.some((g) => g.comma),
      undefined,
      false,
    ),
    w = { ...read! };
  if (!read) {
    miss("limit", `The limit "${a.limit.value}" isn't a number.`);
    return undefined;
  }
  // "(£2,150)" is a loss where the rows' own brackets are losses.
  if (w.held && w.v > 0 && cells.some((r) => r.some((c) => c && c.v < 0 && /^\(/.test(c.text)))) w.v = -w.v;
  const same = (x: Written) => Math.abs(Math.abs(x.v) - Math.abs(w.v)) < 1e-9,
    there =
      sentences(paper.text).some((s) => written(s.text).some(same)) ||
      written(paper.text).some(same) ||
      paper.grids.some((g) => g.cells.some((r) => r.some((c) => cellNumbers(c, g.comma).some(same)))) ||
      paper.facts.some((f) => Math.abs(f.value - w.v) < 1e-9);
  if (!there) {
    miss("limit", `The limit ${w.text} isn't in the source.`);
    return undefined;
  }
  const fits = (u?: string) => (!w.unit || !u ? null : unitFactor(w.unit, u) !== null || normaliseUnit(w.unit) === normaliseUnit(u)),
    l = cells
      .flat()
      .filter((c): c is Cell => !!c)
      .map((c) => c.v),
    lo = Math.min(...l),
    hi = Math.max(...l),
    span = hi - lo || Math.abs(hi) || 1;
  let on = a.limit.on || "values";
  if (kind !== "lines" && kind !== "cloud") on = "values";
  else if (!a.limit.on) on = (fits(along?.unit) && !fits(m.unit)) || w.v < lo - span * 1.2 || w.v > hi + span * 1.2 ? "across" : "values";
  const unit = on === "across" ? along?.unit : m.unit;
  if (fits(unit) === false) {
    miss("limit", `The limit ${w.text} ${w.unit} isn't in the unit of the ${on === "across" ? "scale along the bottom" : "numbers"}.`);
    return undefined;
  }
  const bad = limitThere(w, a.limit.name, on === "across" ? a.acrossName : a.measure, unit ?? (on === "across" ? along?.tail : m.tail), paper);
  const loose = bad === UNCALLED && !!paper.looks && !!a.limit.name;
  if (bad && !loose) {
    miss("limit", `The limit ${w.text} isn't drawn: ${bad}.`);
    return undefined;
  }
  if (
    on === "values" &&
    (new RegExp(`\\b(?:out of|of|/)\\s*${String(w.v).replace(".", "\\.")}(?![\\d.]*\\d)`, "i").test(`${a.measure} ${m.tail ?? ""}`) ||
      TOP_NAME.test(a.limit.name))
  ) {
    miss("limit", `The limit ${w.text} isn't drawn: it is the end of the scale.`);
    return undefined;
  }
  // One of the numbers drawn is that number, and no line to judge the others by, unless its name says it is one.
  if (on === "values" && l.some((v) => Math.abs(v - w.v) < 1e-9) && !LINE_NAME.test(a.limit.name)) {
    miss("limit", `The limit ${w.text} isn't drawn: it is one of the numbers on the graph.`);
    return undefined;
  }
  const k = w.unit && unit ? (unitFactor(w.unit, unit) ?? 1) : 1,
    name = squash(a.limit.name);
  return {
    v: k === 1 ? w.v : Math.round(w.v * k * 1e6) / 1e6,
    text: k === 1 ? w.text : `${w.text} ${w.unit}`,
    name: name.length <= 40 ? name : name.slice(0, 41).replace(/[\s,]+\S*$/, ""),
    on,
    ...(ABOUT.test(a.limit.value) ? { about: true as const } : {}),
    ...(loose ? { loose } : {}),
  };
}
/** Where most of the numbers came from. */
function sourceOf(tr: Trace[][], paper: Paper): Source {
  const n = new Map<string, { k: number; from: Source }>(),
    words: Source = { kind: "typed", file: written1(paper) };
  for (const t of tr.flat()) {
    const p = t.hit?.spot,
      from = p ? paper.grids[p.g]!.from : words,
      k = `${from.kind}|${from.file}|${from.part ?? ""}`,
      had = n.get(k);
    if (!t.hit) continue;
    if (had) had.k++;
    else n.set(k, { k: 1, from });
  }
  return [...n.values()].sort((a, b) => b.k - a.k)[0]?.from ?? words;
}

/* Dates --------------------------------------------------------------------------------------- */

const MONTHS =
  "(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";
const DATE = new RegExp(
  `\\b\\d{4}-\\d\\d-\\d\\d\\b|\\b\\d{1,2}[/.]\\d{1,2}[/.]\\d{2,4}\\b|\\b(?:\\d{1,2}(?:st|nd|rd|th)?\\s+(?:of\\s+)?)?${MONTHS}\\.?,?\\s+\\d{4}\\b|\\b${MONTHS}\\s+\\d{1,2}(?:st|nd|rd|th)?,?\\s+\\d{4}\\b|\\bAD\\s?\\d{2,4}\\b|\\b\\d{2,4}\\s?(?:AD|CE)\\b|(?<![\\d,.£$€-])(?:1[0-9]|20)\\d\\d(?![\\d,]|\\.\\d)`,
  "gi",
);
type Day = { d: number; grain: Grain; text: string };
/** The first of January, for a year too early for the reader's own dates. */
const yearDay = (y: number): { d: number; grain: Grain } => {
  const t = new Date(0);
  t.setUTCFullYear(y, 0, 1);
  return { d: t.getTime() / 864e5, grain: "year" };
};
/** A date as people write it, with "of", a comma or the month first put in order. */
function dayIn(raw: string): Day | null {
  const s = squash(raw).replace(/^(?:c\.?|ca\.?|circa|about|around|in|by|early|late|mid)[\s-]*/i, ""),
    t = s
      .replace(/(\d)(?:st|nd|rd|th)\b/gi, "$1")
      .replace(/\bof\b/gi, " ")
      .replace(/,/g, " "),
    first = new RegExp(`^(${MONTHS})\\s+(\\d{1,2})\\s+(\\d{4})$`, "i").exec(squash(t)),
    old = /^(?:AD\s?(\d{2,4})|(\d{2,4})\s?(?:AD|CE)|(1[0-3]\d\d))$/i.exec(squash(t)),
    d = old ? yearDay(Number(old[1] ?? old[2] ?? old[3])) : parseDay(first ? `${first[2]} ${first[1]} ${first[3]}` : squash(t));
  if (d) return { ...d, text: squash(raw) };
  const span = new RegExp(DATE.source, "i").exec(s);
  return span && span[0].length < s.length
    ? (() => {
        const x = dayIn(span[0]);
        return x ? { ...x, text: squash(raw) } : null;
      })()
    : null;
}
const FINE: Record<Grain, number> = { year: 0, quarter: 1, month: 2, day: 3, time: 4 };
const sameDay = (a: Day, b: Day): boolean => {
  const g = FINE[a.grain] <= FINE[b.grain] ? a.grain : b.grain;
  return dayText(a.d, g) === dayText(b.d, g);
};
/** Dated events: each date is looked for in the write-up and the tables, in words that speak of its event. */
function dated(a0: Answer, paper: Paper, miss: (id: Miss["id"], what: string) => void, ask: Ask, done: (p: Copied | null) => Read): Read {
  const two = sortsOf(
      a0.rows.map((r) => r.name),
      a0.measure,
      a0.title,
      paper.text,
      paper.grids,
    ),
    called = (n: string) => two?.names.get(n) ?? n,
    a: Answer = two
      ? {
          ...a0,
          rows: a0.rows.map((r) => ({ ...r, name: called(r.name) })),
          strong: a0.strong.map(called),
          note: { ...a0.note, on: called(a0.note.on) },
        }
      : a0;
  // "It became law on 19 May 1884": what it is stands in the sentences before.
  const at: { days: Day[]; text: string; round: string }[] = [
    ...sentences(paper.text).map((s, i, all) => ({
      text: s.text,
      round: [s.under, ...all.slice(Math.max(0, i - 3), i + 1).map((q) => q.text)].join(" "),
    })),
    ...paper.grids.flatMap((g) => g.cells.map((r) => ({ text: r.filter(Boolean).join(" | "), round: "" }))),
  ]
    .map(({ text, round }) => ({
      text,
      round,
      days: [...text.matchAll(DATE)].flatMap((m) => {
        const d = dayIn(m[0]);
        return d ? [d] : [];
      }),
    }))
    .filter((x) => x.days.length);
  const names = a.rows.map((r) => r.name),
    got = a.rows.map((r, i): Cell | null => {
      const raw = r.values.find(Boolean) ?? "",
        d = dayIn(raw);
      if (!d) {
        if (raw) {
          miss("number", `${r.name}: ${raw} isn't a date.`);
          ask.numbers.push({ row: r.name, text: raw });
        }
        return null;
      }
      // As fine as the source gives it: a day where the source has only the year isn't in it.
      const here = at.filter((x) => x.days.some((y) => sameDay(d, y) && FINE[d.grain] <= FINE[y.grain])),
        about = (x: { text: string; round: string }, k: number) => {
          const o = names.filter((_, q) => q !== k);
          return Math.max(speaksOf(x.text, names[k]!, o), speaksOf(x.round, names[k]!, o) * 0.7);
        },
        best = Math.max(0, ...here.map((x) => about(x, i)));
      if (!here.length) {
        miss("number", `${r.name}: ${raw} isn't in the source.`);
        ask.numbers.push({ row: r.name, text: raw });
        return null;
      }
      const alone = (x: { text: string }, k: number) =>
          speaksOf(
            x.text,
            names[k]!,
            names.filter((_, q) => q !== k),
          ),
        mine = at.filter((x) => alone(x, i) >= 0.6 && !here.includes(x)),
        theirs = names.findIndex((_, k) => k !== i && here.some((x) => alone(x, k) >= Math.max(0.6, best + 0.3)));
      if (best < 0.3 && mine.length && theirs >= 0) {
        miss("swap", `${r.name}: ${raw} stands beside ${names[theirs]}.`);
        ask.numbers.push({ row: r.name, text: raw, moved: true, under: names[theirs]! });
        return null;
      }
      if (best < 0.3) miss("unsure", `${r.name}: ${raw} is in the source, and nothing there says it is its own.`);
      const say = here.find((x) => about(x, i) === best) ?? here[0]!;
      return { v: d.d, dp: 0, text: d.text, place: { file: written1(paper), quote: say.text.slice(0, 160) } };
    });
  const kept = got.filter(Boolean).length;
  if (kept < 3 || kept < a.rows.length * 0.5) {
    miss("shape", "Too few of the dates are in the source.");
    return done(null);
  }
  const on = a.note.text ? match(a.note.on, names, names) : -1,
    strong = [
      ...new Set(
        a.strong
          .map((s) => match(s, names, names))
          .filter((k) => k >= 0)
          .map((k) => names[k]!),
      ),
    ].slice(0, 2);
  const did = a.rows.map((r, i) => {
      const own = r.values.slice(1).find((v) => v && !dayIn(v)) ?? "",
        d = didOf(own, `${paper.text} ${a.title}`);
      if (d.why) miss("note", `${r.name}: ${d.why}.`);
      return (
        d.did ??
        (strong.includes(r.name) && !two
          ? didThere(
              r.name,
              got[i]?.text ?? "",
              names.filter((_, k) => k !== i),
              a.title,
            )
          : undefined)
      );
    }),
    untold = two ? [] : strong.filter((n) => got[names.indexOf(n)] && !did[names.indexOf(n)]);
  return done({
    kind: "dates",
    measure: a.measure || "Date",
    across: [],
    ...(two ? { sorts: two.sorts } : {}),
    ...(untold.length ? { untold } : {}),
    rows: names
      .map((name, i) => ({ name, cells: [got[i]!], ...(did[i] ? { did: did[i]! } : {}), ...(two ? { sort: two.of.get(name)! } : {}) }))
      .filter((r) => r.cells[0]),
    rowIs: a.rowIs,
    rowsAre: a.rowsAre || (a.rowIs ? plural(a.rowIs) : ""),
    strong,
    title: cap(a.title),
    ...(a.note.text ? { note: { text: a.note.text, on: on >= 0 ? names[on]! : "" } } : {}),
    ...(a.tested ? { tested: a.tested } : {}),
    from: { kind: "typed", file: written1(paper) },
    leftOut: [],
  });
}
