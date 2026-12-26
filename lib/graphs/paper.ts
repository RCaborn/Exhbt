import { sought, type Sought } from "./sought";
import type { Copied } from "./plan";
import { cardOf, cardText, settle, type Settled } from "./card";
import type { F } from "./facts";
import type { Offer } from "./forms/types";
import { offered, offersOf } from "./offers";
import { PLAN_LIMITS, PLAN_RULES } from "./plan";
import { readAll, type Material } from "./read-all";
import type { Grid, InFile } from "./read";
import { tame } from "./text";

/**
 * What the model is sent: the write-up, then each small table cell by cell as it was typed, then a card
 * for each long file with the numbers code worked out from it. It copies from this and from nothing else,
 * so a number it copies can always be looked for here (copied.ts).
 */
export type Paper = {
  /** The write-up, whole. What was sent of it may be shorter (see `cut`). */
  text: string;
  /** Every table small enough to be typed out, and those in the write-up: where a copied number is looked for. */
  grids: Grid[];
  /** The first rows of each long file, which were sent as a card. */
  long: Grid[];
  /** The numbers on the cards, worked out by code. */
  facts: F[];
  /** What was sent about the long files, line by line. */
  cards: string[];
  /** What the forms could draw out of the tables, as the model was told of them (offers.ts). */
  offers?: Offer[];
  /** Everything the engine read, for the parts that come after. */
  m: Settled;
  /** What wasn't sent, in plain words. For the log. */
  cut: string[];
  /** A second look will read the words on the graph (look5.ts), so the follow-up asks only about the title's shape and never whether it is true. */
  looks?: boolean;
  /** The readings behind copied numbers, for the forms (sought.ts). */
  found?: (p: Copied) => Sought;
};

/** A closing tag typed into a file can't end the block it sits in. */
const inert = (s: string) =>
  s.replace(/<(\/?)\s*(write_up|small_tables|long_files|pictures|material|data_card|system|assistant|user|human)\b/gi, "‹$1$2");
const WRITE_UP_CHARS = 24_000;
/** The same file and the same sheet, however the engine shortened the name. */
const place = (f: { file: string; part?: string }) => `${tame(f.file).slice(0, 80)}|${f.part ?? ""}`;

/** A small table as the person typed it, one row to a line, with tabs between cells and nothing after the last filled one. */
export function typed(g: Grid): string {
  const body =
    g.lines ??
    g.cells.map((r) =>
      r
        .map((c) => c.replace(/[\t\r\n]+/g, " "))
        .join("\t")
        .trimEnd(),
    );
  return [g.name.replace(/\s+/g, " "), ...body].join("\n");
}

export async function planOf(files: InFile[]): Promise<{ system: string; user: string; paper: Paper }> {
  return paperOf(await readAll(files));
}

/** A typed-out table with this many rows can hold the records behind a finding, and a plan may point at it by its mark. */
const MARKED = 10;

/** The same from material already read. With `marks`, a small table that code can read row by row is headed as a long one is, "Table T1, 58 rows, from …", so that a plan can point at it. */
export function paperOf(from: Material | Settled, { marks = false } = {}): { system: string; user: string; paper: Paper } {
  const m = "shown" in from ? from : settle(from),
    // Only a plan that can point at a table has a use for the line that says two of them can be read as one.
    all = (m.grids ?? []).filter((g) => !g.joined || (marks && m.tables.some((t) => t.n >= MARKED && place(t.from) === place(g.from)))),
    cut: string[] = [];
  let words = (m.wrote ?? m.text).trim();
  // A table lost with the middle of a long write-up is typed out with the small ones.
  const lost: Grid[] = [];
  if (words.length > WRITE_UP_CHARS) {
    const a = words.slice(0, WRITE_UP_CHARS * 0.7),
      b = words.slice(-WRITE_UP_CHARS * 0.3),
      seen = `${a}\n${b}`.replace(/\s+/g, " ");
    for (const g of all) if (g.inText && !g.cells.slice(1).every((r) => r.every((c) => !c || seen.includes(c)))) lost.push(g);
    words = `${a}\n[…]\n${b}`;
    cut.push(
      `The middle of the write-up, ${((m.wrote ?? m.text).trim().length - WRITE_UP_CHARS).toLocaleString("en-GB")} characters of it, wasn't sent.`,
    );
  }
  const files = all.filter((g) => !g.inText),
    small = [...files.filter((g) => g.lines || g.n <= PLAN_LIMITS.typedRows), ...lost],
    long = files.filter((g) => !small.includes(g));
  for (const g of small) if (g.lines && g.n > g.lines.length) cut.push(`Only the first ${g.lines.length} lines of ${g.name} were sent.`);

  const cards = (gs: Grid[], most: number): { text: string; facts: F[]; bare: Grid[] } => {
    const at = new Set(gs.map((g) => place(g.from))),
      tables = m.tables.filter(
        (t) =>
          !t.turnedInto &&
          at.has(place(t.from)) &&
          (t.n > PLAN_LIMITS.typedRows || gs.some((g) => place(g.from) === place(t.from) && t.n >= g.n * 0.75)),
      );
    // A figure read out of a PDF has no sheet of cells of its own, and its card says what it holds.
    const has = new Set(tables.map((t) => place(t.from))),
      bare = gs.filter((g) => !has.has(place(g.from)));
    if (!tables.length) return { text: "", facts: [], bare };
    const ids = new Set(tables.map((t) => t.id)),
      facts = m.shown.filter((f) => ids.has(f.table)),
      own: Settled = { ...m, tables, shown: facts, views: [], ready: [], stated: [] };
    let card = { ...cardOf(own), views: [], stated: [], lines: [] },
      text = cardText(own, card);
    for (let k = card.facts.length; text.length > most && k > 4; k -= 4) {
      card = { ...card, facts: card.facts.slice(0, k - 4) };
      text = cardText(own, card);
    }
    const sent = new Set([...text.matchAll(/^ {2}(F\d+) /gm)].map((q) => q[1]!));
    return {
      text: text.replace(/^Facts, worked out by code$/m, "Facts, worked out by code from the long files"),
      facts: facts.filter((f) => sent.has(f.id)),
      bare,
    };
  };
  // The longest small tables become cards first, until everything about the files fits.
  const marked = (g: Grid): string => {
      const own = g.inText || !marks ? [] : m.tables.filter((t) => !t.turnedInto && !t.made && place(t.from) === place(g.from));
      // The headings and the lines over them are no records.
      return own.length === 1 && own[0]!.n >= MARKED && own[0]!.n >= (g.n - 1 - (own[0]!.over?.length ?? 0) - Number(!!own[0]!.above)) * 0.75
        ? typed({ ...g, name: `Table ${own[0]!.id}, ${own[0]!.n} rows, from ${g.name}` })
        : typed(g);
    },
    list = small.map((g) => ({ g, s: marked(g) })),
    size = (x: { s: string }[]) => x.reduce((a, q) => a + q.s.length + 2, 0);
  let made = cards(long, PLAN_LIMITS.filesChars);
  while (size(list) + made.text.length > PLAN_LIMITS.filesChars && list.length) {
    const i = list.reduce((a, q, k) => (q.s.length > list[a]!.s.length ? k : a), 0),
      over = size(list) + made.text.length - PLAN_LIMITS.filesChars,
      one = list[i]!;
    // When the cards alone are what is long, they give way before a table of any size does.
    if (made.text.length > PLAN_LIMITS.filesChars / 2 && over < made.text.length / 2) {
      made = cards(long, made.text.length - over);
      if (size(list) + made.text.length <= PLAN_LIMITS.filesChars) break;
    }
    const wider = one.g.lines ? null : cards([...long, one.g], PLAN_LIMITS.filesChars);
    if (wider && !wider.bare.includes(one.g) && wider.text.length < made.text.length + one.s.length * 0.8) {
      long.push(one.g);
      list.splice(i, 1);
      made = wider;
      cut.push(`${one.g.name} was sent as a card, because the tables together are long.`);
      continue;
    }
    // No card can stand for it: its first rows are sent.
    const lines = one.s.split("\n"),
      keep = Math.max(1, Math.floor(lines.length * Math.max(0.2, 1 - over / one.s.length)) - 1);
    if (keep >= lines.length - 1) break;
    list[i] = { g: one.g, s: `${lines.slice(0, keep + 1).join("\n")}\n[… ${lines.length - 1 - keep} more rows]` };
    cut.push(`Only the first ${keep} rows of ${one.g.name} were sent.`);
    if (size(list) + made.text.length > PLAN_LIMITS.filesChars && list.every((q) => /more rows\]$/.test(q.s))) break;
  }
  // A long list that the engine made no table of still shows its first rows.
  for (const g of made.bare) {
    const some = { ...g, cells: g.cells.slice(0, 12), lines: undefined },
      s = `${typed(some)}\n[… ${g.n - some.cells.length} more rows]`;
    if (size(list) + made.text.length + s.length <= PLAN_LIMITS.filesChars) {
      list.push({ g: some, s });
      cut.push(`Only the first 12 rows of ${g.name} were sent.`);
    } else cut.push(`${g.name} wasn't sent.`);
  }

  const offers = offersOf(m),
    pictures = offered(offers, m),
    user = [
      `<write_up>\n${inert(words)}\n</write_up>`,
      ...(list.length ? [`<small_tables>\n${inert(list.map((q) => q.s).join("\n\n"))}\n</small_tables>`] : []),
      ...(made.text ? [`<long_files>\n${inert(made.text)}\n</long_files>`] : []),
      ...(pictures ? [`<pictures>\n${inert(pictures)}\n</pictures>`] : []),
    ].join("\n\n");
  return {
    system: PLAN_RULES,
    user,
    paper: {
      found: (p) => sought(p, m),
      text: m.wrote ?? m.text,
      grids: all.filter((g) => g.inText || g.lines || g.n <= PLAN_LIMITS.typedRows),
      long: all.filter((g) => !g.inText && !g.lines && g.n > PLAN_LIMITS.typedRows),
      facts: made.facts,
      cards: made.text ? made.text.split("\n") : [],
      ...(offers.length ? { offers } : {}),
      m,
      cut,
    },
  };
}
