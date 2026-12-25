import { displayed, fmtValue, type Chart } from "./exhbt/charts";

/*
 * The figures in a person's own words, for the new themes (decision 0047): "41%" in a title takes the theme's colour, and
 * Gallery prints it as large as the wall allows. Read off what is written, never worked out from it. Pure.
 */

/** "41%", "£1,200", "2.6", "540": not a year, not a small count ("3 practices") and not part of a word ("10-minute"). */
const FIGURE = /(?<![\p{L}\p{N}.,:/–\u2060-])[£$€]?\d[\d,]*(?:\.\d+)?(?:\s?%|×|(?:bn|x|k|m)(?![\p{L}\p{N}]))?(?![\p{L}\p{N}:/–-]|\.\d|,\d)/gu;

const tells = (f: string) => {
  if (/[£$€%×.xkmn]/.test(f)) return true;
  const n = Number(f.replace(/,/g, ""));
  return n >= 100 && !/^(1[5-9]|20)\d\d$/.test(f);
};

/** Where the first figure worth showing is in some words, or null. */
export function figureIn(words: string): { text: string; at: number } | null {
  for (const m of words.matchAll(FIGURE)) {
    // A comma or full stop that ends the phrase isn't the number's.
    const text = m[0].replace(/[.,]+$/, "");
    if (tells(text)) return { text, at: m.index };
  }
  return null;
}

/** Every figure in some words, as the pieces between them and the figures in turn. */
export function byFigures(words: string): { text: string; figure: boolean }[] {
  const out: { text: string; figure: boolean }[] = [];
  let rest = words;
  for (let f = figureIn(rest); f; f = figureIn(rest)) {
    if (f.at > 0) out.push({ text: rest.slice(0, f.at), figure: false });
    out.push({ text: f.text, figure: true });
    rest = rest.slice(f.at + f.text.length);
  }
  return rest ? [...out, { text: rest, figure: false }] : out;
}

/**
 * The number a theme prints apart from the title (Drawing, Ledger and Logbook; Gallery when the title has none): the
 * first figure in the person's own summary, or the change on a before and after graph of one measure, exactly as that
 * graph prints it, or the bar a graph picks out. Never one the title already says, and null when there is none to show.
 */
export function resultOf({ title, summary, chart }: { title: string; summary: string; chart?: Chart | null }): string | null {
  const said = (n: string | null | undefined) => (n && !title.includes(n.replace(/^[−+]/, "")) ? n : null);
  // "from 7.9% to 6.5%": the result is where it ended.
  const [, from, to] = summary.match(/\bfrom (.+?) to (.+)$/) ?? [];
  const ended = from && figureIn(from) ? figureIn(to!) : null;
  return said(ended?.at === 0 ? ended.text : null) ?? said(figureIn(summary)?.text) ?? said(chart && (changeOn(chart) ?? pickedOn(chart)));
}

/**
 * What a number read off a graph counts, in the graph's own words: "Typical error: New way", "Uncovered shifts: 8 to 2". A
 * project's page prints it beside a number the person's summary doesn't say, so none stands there unexplained.
 */
export function countedBy(raw: Chart): string {
  const c = displayed(raw);
  const named = c.title.trim().replace(/\s*\([^()]*\)$/, "");
  const bar = c.kind === "bar" && c.highlight !== undefined ? c.rows[c.highlight]?.label.trim() : "";
  const change = c.kind === "beforeAfter" && !c.protect && c.rows[0] ? `${fmtValue(c.rows[0].before, c.unit)} to ${fmtValue(c.rows[0].after, c.unit)}` : "";
  return [named, bar || change].filter(Boolean).join(": ");
}

/** The change a before and after graph prints beside its one row (components/exhbt/BeforeAfterChart.tsx). */
function changeOn(raw: Chart): string | null {
  const c = displayed(raw);
  if (c.kind !== "beforeAfter" || c.rows.length !== 1) return null;
  const { before, after } = c.rows[0]!;
  if (c.protect === "change") return after === 0 ? null : fmtValue(after, c.unit, true);
  if (before === 0 || before === after) return null;
  return `${after < before ? "−" : "+"}${Math.round((Math.abs(after - before) / before) * 100)}%`;
}

/** The value on the bar a graph picks out, as it prints it. Not one shown as an index, which says nothing without its graph. */
function pickedOn(c: Chart): string | null {
  if (c.kind !== "bar" || c.protect || c.highlight === undefined) return null;
  const bar = c.rows[c.highlight];
  const text = bar && fmtValue(bar.value, c.unit);
  return text && tells(text) ? text : null;
}
