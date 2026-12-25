import { telling, unknownName } from "./held";
import { alike, clash, sameWord, speaksOf, wordsOf, type Word } from "./alike";
import { linked, naming, placedIn, stacked, type Table } from "./leftout";
import { MONTH, monthOf, parseDay, squash } from "./num";
import type { Paper } from "./paper";
import { equal, type Hit, type Trace, type Tracer } from "./traced";
import { whenOf } from "./when";
import { written } from "./written";

/**
 * The names that nothing beside their numbers vouches for. The model may call "Jan" and "March" before and after, and
 * it may put the two the wrong way round. No word in the table says so then, and the order of things has to. A number
 * or a month in a name must be one the person gave, like every other number on the page.
 */
type Run = {
  at: number[];
  sort: "time" | "size" | "number";
  /** The numbers are sizes or times, and aren't there to name things: "Room 12". */ sure: boolean;
};
const TIME: RegExp[] = [
  /\b(?:before|pre|baseline|old|first|original|start|initial|early|earlier|previous|then)\b/i,
  /\b(?:during|mid|middle|half ?way|interim)\b/i,
  /\b(?:after|post|new|final|last|end|late|later|latest|follow.?up|since|now|current)\b/i,
];
const SIZE: RegExp[] = [
  /\b(?:lowest|low|lower|least|smallest|small|smaller|shortest|short|shorter|narrowest|narrow|lightest|weakest|weak|youngest|young|slowest|slow|fewest|coldest|cold|thinnest|thin|nearest)\b/i,
  /\b(?:middle|medium|mid|moderate)\b/i,
  /\b(?:highest|high|higher|most|largest|large|larger|biggest|big|longest|long|longer|widest|wide|heaviest|heavy|strongest|strong|oldest|fastest|fast|warmest|warm|hottest|hot|thickest|thick|furthest)\b/i,
];
const NAMES =
  /\b(?:group|class|site|room|plot|team|type|sample|model|set|condition|treatment|line|route|player|participant|case|school|area|zone|tank|pot|bed|batch|subject|number|no|run|fold|question|item|table|figure|coder|house|flat|ward|unit|bay|lane|gate|platform|bus|star|person|point|check|test)\.?\s*\d/i;
const distinct = (l: number[]) => new Set(l).size === l.length;
/** How far along each name stands in a list that runs in order: before and after, week 0 and week 6, low, middle and high. */
export function run(names: string[]): Run | null {
  if (names.length < 2 || names.some((n) => !n.trim())) return null;
  const when = names.map((n) => whenOf(n));
  if (when.every((w) => w && !w.round && !/^(?:Site|Point|Check|Test|Lap)$/.test(w.kind)) && distinct(when.map((w) => w!.at)))
    return { at: when.map((w) => w!.at), sort: "time", sure: true };
  for (const [sort, l] of [
    ["time", TIME],
    ["size", SIZE],
  ] as const) {
    const at = names.map((n) => {
      const k = l.flatMap((re, i) => (re.test(n) ? [i] : []));
      return k.length === 1 ? k[0]! : NaN;
    });
    if (at.every(Number.isFinite) && distinct(at)) return { at, sort, sure: true };
  }
  const n = names.map((x) => {
    const w = wordsOf(x),
      q = w.find((y) => y.n !== undefined || y.nth !== undefined);
    return q ? (q.n ?? q.nth!) : w.length === 1 && /^(?:none|no|zero|nil|control|start|baseline)$/.test(w[0]!.w) ? 0 : NaN;
  });
  return n.every(Number.isFinite) && distinct(n)
    ? { at: n, sort: "number", sure: !names.some((x) => NAMES.test(x) || /^[A-Za-z]{1,3}\s?\d/.test(x.trim())) }
    : null;
}
/** 1 when two lists run the same way, -1 when they don't, 0 when nobody can tell. */
export function follows(names: string[], labels: string[]): 1 | -1 | 0 {
  // "Second audit" over C1, and "First audit" over C2: the very same numbers, in another order.
  const n = (l: string[]) =>
      l.map((x) => {
        const w = wordsOf(x).filter((q) => q.n !== undefined || q.nth !== undefined);
        return w.length === 1 ? (w[0]!.n ?? w[0]!.nth!) : NaN;
      }),
    p = n(names),
    q = n(labels);
  if (names.length > 1 && [...p, ...q].every(Number.isFinite) && distinct(p) && distinct(q) && p.every((x) => q.includes(x)))
    return p.every((x, i) => x === q[i]) ? 1 : -1;
  const a = run(names),
    b = run(labels);
  if (!a || !b || (a.sort !== b.sort && a.sort !== "number" && b.sort !== "number") || !(a.sure && b.sure)) return 0;
  // "Weeks 9-16" isn't "Weeks 11-18", whatever the order.
  const nums = (s: string) => wordsOf(s).flatMap((w) => (w.n !== undefined ? [w.n] : [])),
    other = names.some((x, i) => {
      const s = nums(x),
        t = nums(labels[i]!);
      return s.length > 0 && t.length > 0 && !s.some((v) => t.includes(v)) && a.at[i] !== b.at[i];
    });
  return !names.every((_, i) => names.every((_, k) => Math.sign(a.at[i]! - a.at[k]!) === Math.sign(b.at[i]! - b.at[k]!))) ? -1 : other ? 0 : 1;
}

type Stock = { n: Set<number>; months: Set<number>; /** Ranges, as "11-18". */ spans: Set<string>; words: Word[] };
const stocks = new WeakMap<Paper, Stock>(),
  NAMED = new RegExp(`\\b${MONTH}\\b`, "gi");
const RANGE = /(?<![\d.])(\d+(?:\.\d+)?)\s*[A-Za-z%°]{0,8}\s*(?:-|\u2013|\u2014|\bto\b|\band\b|\buntil\b)\s*£?(\d+(?:\.\d+)?)(?![\d]*[/.-]\d)/g,
  FROM = /\b(?:from|start|starts|begin|first|min|minimum|low|lower|open|opens)\b/i,
  UNTIL = /\b(?:to|until|end|ends|finish|last|max|maximum|high|upper|close|closes)\b/i;
/** The ranges in a text, with the words they are written in. "2024-25" is 2024 to 2025. */
function spansIn(s: string): { key: string; text: string }[] {
  return [...s.replace(/(\d),(?=\d{3}(?!\d))/g, "$1").matchAll(RANGE)].map((m) => {
    const a = Number(m[1]),
      b = Number(m[2]),
      year = a >= 1900 && a < 2100 && m[2]!.length === 2 && (a + 1) % 100 === b;
    return { key: `${a}-${year ? a + 1 : b}`, text: m[0] };
  });
}
/** Every number, month, range and word in what the person gave. */
function stock(paper: Paper): Stock {
  const had = stocks.get(paper);
  if (had) return had;
  const out: Stock = { n: new Set(), months: new Set(), spans: new Set(), words: [] },
    seen = new Map<string, Word>();
  // "may" is a word, and "May" is a month.
  const month = (s: string) => {
      for (const m of s.matchAll(NAMED)) if (!/^(?:may|mar|march)$/.test(m[0]) || s.trim() === m[0]) out.months.add(monthOf(m[0]));
    },
    add = (s: string) => {
      for (const w of wordsOf(s)) {
        seen.set(w.w, w);
        if (w.n !== undefined) out.n.add(w.n);
        if (w.nth !== undefined) out.n.add(w.nth);
      }
      month(s);
      for (const r of spansIn(s)) out.spans.add(r.key);
    };
  for (const l of paper.text.split("\n")) {
    add(l);
    for (const m of l.matchAll(/\b\d{1,4}[/.-]\d{1,2}[/.-]\d{1,4}\b/g)) {
      const d = parseDay(m[0]);
      if (d) out.months.add(new Date(d.d * 864e5).getUTCMonth());
    }
  }
  for (const g of [...paper.grids, ...paper.long]) {
    add(g.name);
    const at = g.cells[0]?.findIndex((h, c) => FROM.test(h ?? "") && UNTIL.test(g.cells[0]![c + 1] ?? "")) ?? -1;
    for (const r of g.cells) {
      if (at >= 0 && r[at]?.trim() && r[at + 1]?.trim()) add(`${r[at]} to ${r[at + 1]}`);
      for (const c of r) {
        if (!c || c.length > 400) continue;
        add(c);
        if (/\d[/-]\d/.test(c)) {
          const d = parseDay(c.trim());
          if (d) out.months.add(new Date(d.d * 864e5).getUTCMonth());
        }
      }
    }
  }
  for (const f of paper.facts) {
    add(f.words);
    add(f.text);
  }
  out.words = [...seen.values()];
  stocks.set(paper, out);
  return out;
}
/** The first number, month or range of a name that is nowhere in the material, and isn't in the label beside its numbers either. */
export function strange(name: string, label: string, paper: Paper): string | null {
  const typed = new Set((name.match(/\d+(?:\.\d+)?/g) ?? []).map(Number)),
    there = new Set(wordsOf(label).flatMap((w) => (w.n !== undefined ? [w.n] : []))),
    l = wordsOf(name).filter((w) => w.n !== undefined && !there.has(w.n) && [...typed].some((t) => t === w.n || t % 100 === w.n! % 100));
  for (const w of l) if (!stock(paper).n.has(w.n!)) return String(w.n);
  const m = [...name.matchAll(NAMED)].filter((x) => x[0] !== "may" && x[0] !== "mar");
  for (const x of m) {
    const k = monthOf(x[0]);
    if (!there.has(k + 1) && !stock(paper).months.has(k)) return x[0];
  }
  for (const r of spansIn(name)) if (!stock(paper).spans.has(r.key) && !r.key.split("-").every((n) => there.has(Number(n)))) return r.text;
  return null;
}
/** The name without what the material hasn't got, when it stands in brackets or is a year at one end: "Before the ruling (2003-2014)", "Jan 2024". */
function shorn(name: string, piece: string, paper: Paper): string | null {
  const m = [...name.matchAll(/\s*[([]([^()[\]]*)[)\]]/g)].find((x) => x[1]!.replace(/(\d),(?=\d{3})/g, "$1").includes(piece)),
    year = /^(?:19|20)\d\d$/.test(piece) ? new RegExp(`^${piece},?\\s+|,?\\s+(?:in\\s+)?${piece}$`) : null;
  const s = m ? squash(name.replace(m[0], " ")) : year?.test(name) ? squash(name.replace(year, "")) : "";
  return (/[A-Za-z]{2}/.test(s) || (m && /\d/.test(s))) && !strange(s, "", paper) ? s : null;
}
/** Words nobody could look up. */
const EMPTY = new Set([
  "come",
  "came",
  "go",
  "went",
  "gone",
  "get",
  "got",
  "give",
  "given",
  "take",
  "taken",
  "make",
  "made",
  "keep",
  "kept",
  "let",
  "put",
  "just",
  "own",
  "same",
  "other",
  "rest",
  "one",
  "way",
  "thing",
  "amp",
  "half",
]);
/** The first word of a name that is nowhere in the material, as the name writes it. The model is free to choose a plainer word, so this is only for the person to look at. */
export function unheard(name: string, label: string, paper: Paper): string | null {
  const { words, n } = stock(paper),
    beside = wordsOf(label),
    like = (a: string, b: string) => {
      let k = 0;
      while (k < a.length && a[k] === b[k]) k++;
      return k >= 4 && k >= Math.max(a.length, b.length) * 0.6;
    };
  for (const part of name.split(/[()[\]]/))
    for (const w of wordsOf(part)) {
      const t = part.split(/[\s/]+/).find((x) => wordsOf(x).some((q) => q.w === w.w));
      if (!t) continue;
      if (w.small || w.n !== undefined || w.nth !== undefined || w.w.length < 2 || EMPTY.has(w.w) || EMPTY.has(t.toLowerCase())) continue;
      const v = written(w.w)[0];
      if (v && n.has(v.v)) continue;
      if (
        !words.some((q) => sameWord(w, q) >= 0.6 || like(w.w, q.w)) &&
        !beside.some((q) => sameWord(w, q) >= 0.6 || (q.w.length <= 3 && w.w.startsWith(q.w)))
      )
        return t.replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9]+$/g, "");
    }
  return null;
}

export type Doubted = {
  /** Names that aren't the ones beside their numbers, with the name that is, when the source has one. */ wrong: {
    i: number;
    there: string;
    /** The person's material hasn't got it at all. */ foreign?: string;
    /** It stood in brackets, and the name does without. */ cut?: true;
  }[];
  /** What nobody can tell, in words. */ unsure?: string;
  /** A word that isn't in the material, and the names that have it. */ words?: { word: string; names: string[] };
};
/** Holds the names of one side of the graph to the material. `done` are the ones already judged. */
export function vouch(
  T: Tracer,
  from: Table[],
  tr: Trace[][],
  names: string[],
  dim: "row" | "across",
  done: Set<number>,
  paper: Paper,
  /** A sentence says otherwise of these names. */ told = new Set<number>(),
): Doubted {
  const tables = [...from, ...placedIn(T, tr)],
    of = dim === "row" ? "i" : "j",
    cells = names.map((_, x) => (dim === "row" ? tr[x]! : tr.map((r) => r[x]!))),
    few = (l: string[]) => (l.length > 1 ? `${l.slice(0, -1).join(", ")} and ${l.at(-1)}` : (l[0] ?? "")),
    all = names.map((_, x) => x);
  // What each table calls them, where it calls one thing by one name.
  const beside = tables.map((t) => {
      const way = dim === "row" ? t.things : t.points,
        both = stacked(t),
        name = both ? (dim === "row" ? both.thing : both.point) : way ? naming(T, t, way === "down" ? "r" : "c") : null;
      return names.map((_, x) => {
        const l = [...new Set(t.used.filter((u) => u[of] === x).map((u) => squash(name?.(u.p) ?? "")))];
        return l.length === 1 ? l[0]! : "";
      });
    }),
    label = (x: number) => beside.map((l) => l[x]!).find(Boolean) ?? "";

  const wrong: Doubted["wrong"] = [];
  for (const [i, n] of names.entries()) {
    if (done.has(i) || !cells[i]!.some((t) => t.hit)) continue;
    const code = strange(n, beside.map((l) => l[i]).join(" "), paper),
      f = code ?? unknownName(n, paper);
    if (!f) continue;
    // A name in words of the answer's own, where the table has one: a short code there ("PS") may well be what it spells out, and only the person can say.
    if (!code) {
      const own = label(i);
      if (own && own.toLowerCase() === n.toLowerCase()) continue;
      if (own && /^[A-Z\d][A-Za-z\d./-]{0,4}$/.test(own) && own.toLowerCase() !== n.toLowerCase()) continue;
      wrong.push({ i, there: own, foreign: f });
      continue;
    }
    const s = shorn(n, f, paper);
    wrong.push(
      s && !names.some((x, k) => k !== i && x.toLowerCase() === s.toLowerCase())
        ? { i, there: s, foreign: f, cut: true }
        : { i, there: label(i), foreign: f },
    );
  }
  // One name along the bottom that isn't there: the table's own do for them all, so that they stay of one kind.
  if (wrong.some((w) => !w.cut)) {
    if (dim === "across" && all.every(label) && distinct(all.map((i) => all.findIndex((k) => label(k) === label(i)))))
      for (const i of all) {
        const had = wrong.find((w) => w.i === i);
        if (had) {
          had.there = label(i);
          delete had.cut;
        } else if (label(i).toLowerCase() !== names[i]!.toLowerCase()) wrong.push({ i, there: label(i) });
      }
  }
  const lost =
      names.length > 1
        ? all.flatMap((i) => {
            const word = done.has(i) || wrong.some((w) => w.i === i) ? null : unheard(names[i]!, beside.map((l) => l[i]).join(" "), paper);
            return word ? [{ word, name: names[i]! }] : [];
          })
        : [],
    words = lost.length
      ? { words: { word: lost[0]!.word, names: lost.filter((x) => x.word.toLowerCase() === lost[0]!.word.toLowerCase()).map((x) => x.name) } }
      : {};
  if (wrong.some((w) => !w.cut) || names.length < 2) return { wrong, ...words };

  // "Desk 1" and "Desk 2" over two rows that are only called desk: they are told apart by the order they stand in.
  const seat = (l: number[]): number[] | null => {
    const t = tables.find((q) => l.every((x) => q.used.some((u) => u[of] === x))),
      side = t && (dim === "row" ? t.things : t.points);
    return t && side ? l.map((x) => t.used.find((u) => u[of] === x)!.p[side === "down" ? "r" : "c"]) : null;
  };
  const order = (l: number[]): 1 | -1 | 0 => {
    const own = run(l.map((x) => names[x]!)),
      at = seat(l);
    if (!own || !at) return 0;
    const steps = l.slice(1).map((_, k) => Math.sign((own.at[k + 1]! - own.at[k]!) * (at[k + 1]! - at[k]!)));
    return steps.every((s) => s > 0) ? 1 : steps.every((s) => s < 0) ? -1 : 0;
  };
  const twins = [...new Set(all.map((x) => label(x).toLowerCase()).filter((l, x, l2) => l && l2.indexOf(l) !== x))]
    .map((l) => all.filter((x) => label(x).toLowerCase() === l && !done.has(x)))
    .find((l) => l.length > 1 && run(l.map((x) => names[x]!)) && order(l) < 1 && !(l.length > 2 && order(l) < 0));
  if (twins)
    return {
      wrong,
      ...words,
      unsure: `The source calls them all ${label(twins[0]!)}, and they don't stand there in the order of ${few(twins.slice(0, 4).map((x) => names[x]!))}.`,
    };

  // Every table that holds a number is asked, and one that calls it by another of these names speaks louder than one that says nothing.
  const fits = names.map((_, x) =>
      T.found.flatMap((r, i) =>
        r.flatMap((l, j) =>
          (dim === "row" ? i : j) === x ? l.flatMap((h) => (h && h.fit[dim === "row" ? "across" : "row"] >= 0 ? [h.fit[dim]] : [])) : [],
        ),
      ),
    ),
    sup = cells.map((l, x) => Math.max(-1, ...fits[x]!, ...l.flatMap((t) => (t.hit ? [t.hit.fit[dim]] : []))));
  const loose = all.filter((x) => cells[x]!.some((t) => t.hit) && sup[x]! < 0.35 && !done.has(x));
  if (loose.some((x) => told.has(x)) && all.every(label))
    return { wrong: all.filter((i) => label(i).toLowerCase() !== names[i]!.toLowerCase()).map((i) => ({ i, there: label(i) })) };
  if (loose.length < 2) return { wrong, ...words };
  // The place of the one speaks for the other.
  const meant = (x: number, y: number) =>
    T.found.some((r, i) =>
      r.some(
        (l, j) => (dim === "row" ? i : j) === x && l.some((h) => h?.spot && T.fit(h.spot, dim === "row" ? y : i, dim === "row" ? j : y)[dim] >= 0.35),
      ),
    );
  const against = loose.filter((x) => fits[x]!.filter((f) => f <= -0.15).length >= Math.max(1, cells[x]!.filter((t) => t.hit).length * 0.6));
  if (against.length === 2 && loose.length === 2 && meant(against[0]!, against[1]!) && meant(against[1]!, against[0]!))
    return {
      wrong: [
        { i: against[0]!, there: names[against[1]!]! },
        { i: against[1]!, there: names[against[0]!]! },
      ],
    };
  let way = 0;
  for (const l of beside) {
    const on = all.filter((x) => l[x]);
    if (loose.some((x) => !l[x])) continue;
    way ||=
      follows(
        on.map((x) => names[x]!),
        on.map((x) => l[x]!),
      ) ||
      follows(
        loose.map((x) => names[x]!),
        loose.map((x) => l[x]!),
      );
    if (way < 0) return { wrong: loose.map((i) => ({ i, there: l[i]! })) };
  }
  // The labels run the same way, some row of a key holds both names, or they stand in the order they happened, as columns do.
  if (
    way > 0 ||
    tables.some((t, k) => loose.some((x) => beside[k]![x] && linked(T, t, paper, names[x]!, beside[k]![x]!))) ||
    order(all) > 0 ||
    (names.length > 2 && order(all) < 0)
  )
    return { wrong, ...words };
  const l = loose.slice(0, 4),
    theirs = l.map(label);
  return {
    wrong,
    ...words,
    unsure:
      theirs.every(Boolean) && distinct(theirs.map((x) => theirs.indexOf(x)))
        ? `The source calls them ${few(theirs)}, and nothing there says that ${few(l.map((x) => names[x]!))} are the same.`
        : `Nothing in the source says which numbers are for ${few(l.map((x) => names[x]!))}.`,
  };
}

/** Every number stands in one table, each thing and each name across on a line of its own there, and only a sentence speaks against some of them: the numbers are right, and the names are what's wrong. */
export function onlyNames(T: Tracer, tables: Table[], tr: Trace[][]): Table | null {
  const l = tr.flat(),
    t = tables[0],
    n = T.q.rows.reduce((k, r) => k + r.values.filter(Boolean).length, 0);
  if (!t || n < 3 || t.used.length < n || !l.some((x) => x.is === "swap") || l.some((x) => x.is === "swap" && x.under)) return null;
  const line = (of: "i" | "j", way: Table["things"]) => {
    if (!way) return true;
    const k = way === "down" ? "r" : "c",
      at = new Map<number, number>();
    return (
      t.used.every((u) => {
        const had = at.get(u[of]);
        at.set(u[of], u.p[k]);
        return had === undefined || had === u.p[k];
      }) && distinct([...at.values()])
    );
  };
  // A name that stands somewhere in the table is a name of its own there, with a number of its own.
  const labels = [...new Set(T.sheets[t.g]!.spots.flatMap((p) => [...p.side, ...p.heads]))],
    there = (i: number, j: number, row: boolean) => labels.some((l) => (row ? T.named(t.g, [l], i) : T.across(t.g, [l], j)) >= 0.5),
    rows = T.q.rows.length > 1,
    across = T.q.across.length > 1;
  if (
    tr.some((r, i) =>
      r.some(
        (x, j) => x.is === "swap" && ((rows && there(i, j, true) && (!across || there(i, j, false))) || (!rows && across && there(i, j, false))),
      ),
    )
  )
    return null;
  return line("i", t.things) && line("j", t.points) && t.used.every((u) => T.about(u.p) >= 0.3 && equal(T.q.rows[u.i]!.values[u.j]!, u.p.w[0]!))
    ? t
    : null;
}

/** Words that name everybody who was asked, or every case there was. */
const WHOLE =
  /^(?:n|base|out of|asked|all|total|overall|everyone\b.*|everybody\b.*|(?:(?:whole|full|entire) )?(?:group|class|sample|set|lot|batch)(?: size)?|(?:people|those|students|pupils|patients|adults|children|customers|visitors|participants|respondents|players|users)(?:\s+(?:asked|surveyed|in (?:the )?(?:group|survey|sample|total)))?|cases|claims|decisions|decided|attempts|tries|chances|opportunities)$/i;
/** What a name counts, without the words that say it is a count: "Number of misprints" says no more of part or whole than "misprints" does, and "All correct" no more than "correct". */
const COUNTS =
  /^(?:the )?(?:(?:total|overall|full) )?(?:(?:number|nr|count)\b|no\.?(?= of\b)|no\.|#) ?(?:of )?(?:the )?(?=\S)|^(?:all|total|every|overall|the) (?:of )?(?:the )?(?=\S)/i;
/** A name that says it is all of them: "All lids", "Total visits". */
const ALL = /^(?:the )?(?:all|total|overall|every|whole|full|entire)\b/i;
/** Whether a name is of things that are counted, "words checked" and "booked slots", and not of what became of them, "came back within two days". */
const things = (s: string): boolean => {
  const w = s.split(/\s+(?:a|an|the|its|their|of|in|on|at|to|by|for|from|with|within|after|before|than)\s/i)[0]!.split(/\s+/),
    many = (x: string) =>
      x.length > 3 && !/^(?:ones|this|always)$/i.test(x) && /(?:[^su]s|people|children|men|women|mice|teeth|feet|fish|sheep|staff)$/i.test(x);
  return many(w[0]!) || many(w.at(-1)!);
};
/** The words of a name that the other hasn't got: "late" of "Late trains" beside "Trains", and none of "Rides" beside "Riders". Nothing else tells the two apart. */
const only = (name: string, other: string): Word[] => {
  const l = wordsOf(other).filter((w) => !w.small);
  return wordsOf(name).filter((w) => !w.small && !l.some((q) => sameWord(w, q) >= 0.75));
};
/** The words that stand nearest a number in a sentence, up to the first small one: "late trains" in "12 late trains were counted". They come after it, or before it where none do. */
function beside(s: string, at: number, end: number): [after: string, before: string] {
  const near = (l: Word[]) => {
    const i = l.findIndex((w) => !w.small),
      rest = i < 0 ? [] : l.slice(i),
      j = rest.findIndex((w) => w.small);
    return (j < 0 ? rest : rest.slice(0, j)).map((w) => w.w);
  };
  return [
    near(wordsOf(/^[^\d.,;:!?()]*/.exec(s.slice(end).replace(/^\s*\([^)]*\)/, ""))![0])).join(" "),
    near(wordsOf(/[^\d.,;!?()]*$/.exec(s.slice(0, at))![0]).reverse())
      .reverse()
      .join(" "),
  ];
}
/** Which of two names the source itself gives a number, 1 for the first and -1 for the second: by what it stands under or, in a sentence, by the words beside it. A heading that is one of the names says so whatever they share. */
function called(h: Hit | undefined, one: string, two: string): number {
  const [p, q] = [only(one, two), only(two, one)].map((l) => l.map((w) => w.w).join(" ")) as [string, string],
    to = (f: (name: string) => number) => {
      const d = (p ? f(p) : 0) - (q ? f(q) : 0);
      return Math.abs(d) < 0.3 ? 0 : Math.sign(d);
    };
  if (h?.spot) {
    const l = [...h.spot.heads, ...h.spot.side, h.spot.block ?? ""].filter(Boolean),
      top = (name: string) => Math.max(0, ...l.map((x) => alike(x, name))),
      is1 = top(one) >= 0.99;
    return is1 !== top(two) >= 0.99 ? (is1 ? 1 : -1) : to(top);
  }
  const s = h?.place.quote ?? "",
    { at, end } = h?.w ?? { at: 0, end: 0 };
  if (!s || !h || !s.slice(at, end).includes(h.w.text)) return 0;
  const [after, before] = beside(s, at, end),
    said = to((name) => speaksOf(after, name));
  return said || telling(after).length ? said : to((name) => speaksOf(before, name));
}
/** "12 of the 310 pupils walk": what follows the second number is told of the first as well, the thing before what became of it. So it may bear the names out, and never doubts them. */
const OUT_OF = /^\s*(?:\([^)]*\)\s*)?(?:out )?of (?:(?:the|these|those|all|my|our|its|their) )*$/i;
/** How far the source bears out the name over the part and the name over the whole, in one row: 2 for both, and below nothing where it has them the other way round. */
function borne(a: Hit | undefined, b: Hit | undefined, part: string, whole: string): number {
  const s = a?.place.quote ?? "";
  if (!a || !b || a.spot || b.spot || !s || s !== b.place.quote || !OUT_OF.test(s.slice(a.w.end, b.w.at)))
    return called(a, part, whole) + called(b, whole, part);
  const l = wordsOf(/^[^\d.,;:!?()]*/.exec(s.slice(b.w.end))![0]),
    at = (d: Word[]) => l.flatMap((w, i) => (!w.small && d.some((q) => sameWord(w, q) >= 0.75) ? [i] : [])),
    p = at(only(part, whole)),
    q = at(only(whole, part)),
    thing = l.findIndex((w) => !w.small);
  return (p.length && q.length ? q[0]! < p[0]! : p.length ? p.at(-1)! > thing : q.length ? q.at(-1)! === thing : false) ? 1 : 0;
}
/**
 * The part and the whole of a share under each other's name: "Asked" over 5 and "Found it" over 6. What the source calls the
 * numbers says so first. Where it has other words for them, the names do: one is of everybody, or of all the things the other
 * is some of, "All lids" beside "Closed lids", or of things, "Number of lids", and the other of what became of some, "Stayed shut".
 */
export function turnedShares(tr: Trace[][], across: string[], measure: string): boolean {
  const [a, b] = across.map((x) => squash(x));
  if (!a || !b) return false;
  const [A, B] = [a, b].map((x) => squash(x.replace(COUNTS, "")) || x) as [string, string];
  const said = tr.reduce((n, r) => n + borne(r[0]?.hit, r[1]?.hit, A, B), 0) / Math.max(1, tr.length);
  if (Math.abs(said) >= 0.6) return said < 0;
  // Cases of a court are the whole, and cases of an illness the part: beside other things that are counted, the word says neither.
  const either = (x: string, y: string) => /^(?:cases|claims)$/i.test(x) && things(y);
  if (WHOLE.test(A) !== WHOLE.test(B) && !either(A, B) && !either(B, A)) return WHOLE.test(A);
  const near = (x: string, y: string) => {
      const w = wordsOf(x).filter((z) => !z.small),
        v = wordsOf(y);
      return w.length ? w.filter((z) => v.some((k) => k.w === z.w)).length / w.length : 0;
    },
    all = ALL.test(a);
  if (all !== ALL.test(b) && things(all ? A : B) && (all ? near(A, B) : near(B, A)) >= 0.99) return all;
  if (A !== a && !COUNTS.test(b.replace(/^the /i, "")) && things(A) && !things(B)) return true;
  const q = /^(.*?)[,\s]+(?:out of|as a share of|of (?:all|the))\s+(.*)$/i.exec(measure);
  if (!q) return false;
  return near(A, q[2]!) >= 0.99 && near(B, q[1]!) >= 0.99 && near(A, q[1]!) < 0.5 && near(B, q[2]!) < 0.5;
}
/** The whole of a share under a name its own label says no to: "Non-expert" over all the expert parts. */
export function deniedWhole(tr: Trace[][], across: string[]): string | null {
  const w = wordsOf(across[1] ?? "");
  if (!w.length) return null;
  const l = tr.flatMap((r) => {
    const p = r[1]?.hit?.spot;
    if (!p) return [];
    const labels = [...p.heads, ...p.side, ...(p.block ? [p.block] : [])].filter(Boolean);
    return [labels.some((x) => speaksOf(x, across[1]!) >= 0.6 && !clash(wordsOf(x), w)) ? "" : (labels.find((x) => clash(wordsOf(x), w)) ?? "")];
  });
  return l.length > 1 && l.every(Boolean) ? l[0]! : null;
}
