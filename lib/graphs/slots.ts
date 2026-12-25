import { fill, number } from "@/components/graphs/draw/text";
import { cap, printed, type Laid, type Spot } from "./laid";
import { afterNumber, measured, scaleOf, unitIn } from "./measure";
import { between, book, normaliseUnit, squash } from "./num";
import type { Paper } from "./paper";
import type { Copied } from "./plan";
import { PLOT_LIMITS, type Fact, type Stated } from "./recipe";
import { dirs, fieldOf, masked, same, type Field, type Masked } from "./said";
import { isSum } from "./stands";
import { isMonth, wordsOf } from "./alike";
import { opens, otherUnit } from "./held";
import { written, type Written } from "./written";

/**
 * The numbers in the words. Each one is tied to the cell, the limit or the sentence it came from, so an edit to the
 * rows changes the words too. One that two cells give when code works it out is code's own. One that nothing in the
 * material gives comes back as made up, whether it is typed in digits or said in words.
 */
type Told = {
  v: number;
  dp: number;
  quote: string;
  /** The word after it: "12 players" isn't said by "twelve weeks". */ next: string;
  /** The unit written with it, or as the word after it. */ unit?: string;
};
type Source = {
  said: Map<string, Told[]>;
  /** What the small tables count: their lines, the different names in a column, and whole columns added up. */ counts: Set<number>;
};
const nextWord = (t: string): string => /^[\s-]*([a-z\u00b0%]+)/i.exec(t)?.[1]?.toLowerCase().replace(/s$/, "") ?? "",
  key = (v: number) => String(Math.round(Math.abs(v) * 1e6) / 1e6),
  made = new WeakMap<Paper, Source>();

/** The unit that follows a number in words or in short: "4 hours", "a 4-hour wait", "296 ms". */
const unitAfter = (t: string): string | undefined => {
  const u = /^[\s-]*([A-Za-z\u00b5\u00b0%]+(?:\/[A-Za-z]+)?)/.exec(t)?.[1],
    q = u ? unitIn(u) : null;
  return q?.unit ?? q?.tail;
};

/** Every number the person's material gives, with the sentence or the cell it stands in. */
export function material(paper: Paper): Source {
  const had = made.get(paper);
  if (had) return had;
  const said: Source["said"] = new Map(),
    counts = new Set<number>(),
    all = [...paper.grids, ...paper.long];
  const add = (w: Pick<Written, "v" | "dp"> & { unit?: string }, quote: string, next = "", unit = w.unit) => {
    const k = key(w.v),
      l = said.get(k) ?? [];
    if (l.length < 12) said.set(k, [...l, { v: Math.abs(w.v), dp: w.dp, quote, next, ...(unit ? { unit } : {}) }]);
  };
  for (const w of written(paper.text)) {
    const after = paper.text.slice(w.end, w.end + 30);
    add(w, around(paper.text, w.at, w.end), nextWord(after), w.unit ?? unitAfter(after));
  }
  for (const g of all) for (const r of g.cells) for (const c of r) if (/\d/.test(c) && c.length < 200) for (const w of written(c, g.comma)) add(w, c);
  for (const f of paper.facts) add({ v: f.value, dp: 0 }, f.text);
  // "Year 9", "7-hour", "2.5D": digits that aren't measurements still stand in the text.
  for (const t of [paper.text, ...all.flatMap((g) => [g.name, ...g.cells.flat()])])
    for (const m of t.matchAll(/\d[\d,]*(?:\.\d+)?/g)) {
      const v = Number(m[0].replace(/,/g, "")),
        end = m.index + m[0].length;
      if (!said.has(key(v)))
        add({ v, dp: m[0].split(".")[1]?.length ?? 0 }, around(t, m.index, end), nextWord(t.slice(end, end + 30)), unitAfter(t.slice(end, end + 30)));
    }
  for (const g of paper.grids) {
    const lines = g.cells.filter((r) => r.some(Boolean) && !isSum(r.slice(0, 1))),
      wide = Math.max(0, ...g.cells.map((r) => r.length));
    counts.add(lines.length - 1);
    for (let j = 0; j < wide; j++) {
      const l = lines.map((r) => squash(r[j] ?? "")),
        n = l.flatMap((c) => (/^\d[\d,]*$/.test(c) ? [Number(c.replace(/,/g, ""))] : [])),
        names = new Set(l.slice(1).filter((c) => c && !/^[\d.,\s-]+$/.test(c)));
      if (n.length > 1) counts.add(n.reduce((a, b) => a + b, 0));
      if (names.size > 1) counts.add(names.size);
    }
  }
  const out = { said, counts };
  made.set(paper, out);
  return out;
}
/** The sentence round a number, cut to the length that is kept. */
function around(text: string, at: number, end: number): string {
  const before = text.slice(Math.max(0, at - 400), at),
    after = text.slice(end, end + 400),
    from = Math.max(before.lastIndexOf("\n"), ...[...before.matchAll(/[.!?]\s+(?=[A-Z"'(\d])/g)].map((m) => m.index + m[0].length - 1), -1) + 1,
    to = /[.!?](?=\s|$)|\n/.exec(after)?.index ?? after.length,
    whole = squash(`${before.slice(from)}${text.slice(at, end)}${after.slice(0, to + 1)}`);
  if (whole.length <= PLOT_LIMITS.quoteChars) return whole;
  const k = Math.max(0, squash(before.slice(from)).length - PLOT_LIMITS.quoteChars / 2);
  return whole.slice(k, k + PLOT_LIMITS.quoteChars).trim();
}
/** A typed number stands for another when it is that number, or that number with fewer decimals. */
const stands = (w: { v: number; dp: number }, x: { v: number; dp: number }): boolean => {
  const a = Math.abs(w.v),
    b = Math.abs(x.v);
  return Math.abs(a - b) <= 1e-9 * Math.max(1, b) || (w.dp < x.dp && a >= 10 && Math.abs(a - Number(b.toFixed(w.dp))) < 1e-9 * Math.max(1, b));
};
/** Where the material gives a typed number, the place that says it of the same thing first. */
function told(source: Source | null, w: Written, next: string): Told[] {
  if (!source) return [];
  const l = source.said.get(key(w.v)) ?? [...source.said.values()].flat().filter((x) => stands(w, x));
  return [...l].sort((a, b) => Number(b.next === next) - Number(a.next === next));
}

const PER = /\d\s?(?:%|per ?cent)/i,
  inWords = (w: Written): boolean => !/\d/.test(w.text),
  dist = (e: { at: number; end: number }, w: { at: number; end: number }) => (e.end <= w.at ? (w.at - e.end) * 1.2 : e.at - w.end);
/** Where a typed number ends with the sign that belongs to it: "75%", "45°". */
const endOf = (text: string, w: Written): number => {
  const x = /^\s?(?:%|°(?![CF]))/.exec(text.slice(w.end));
  return /[%°]$/.test(text.slice(w.at, w.end)) || !x ? w.end : w.end + x[0].length;
};
const LIMIT = /\b(?:limit|target|threshold|goal|standard|guideline|aim|design|level)\b/i,
  GAP =
    /\b(?:by|gap|difference|apart|between|than|times|up|down|more|less|fewer|extra|sav(?:ed|es|ing|ings)|add(?:ed|s|ing)|took|takes|shaved|knocked|lost|gained|ahead|behind|margin|lead|[a-z]{2,}er)\b/i,
  JOIN =
    /^\s*(?:in|from|over|between|by|to|at|since|during|after|as|when|on|and|but|while|off|before|for|or|across|within|if|with|than|until|through|throughout)\b/i;
/** Days in each, for the time between two dates. */
const STEP: Record<string, number> = book({ year: 365.25, month: 30.44, week: 7, day: 1 });

type Worked = { a: Spot; b: Spot; kind: "diff" | "percent" | "ratio"; value: number; step: number };
export class Slots {
  facts: Fact[] = [];
  stated: Stated[] = [];
  /** The cells the words speak of, in order. */ used: Spot[] = [];
  private f: Field | null;
  private source: Source | null;
  constructor(
    private p: Copied,
    private g: Laid,
    private paper?: Paper,
    /** The only cells the words can speak of: the copied ones, on a run with every step of the file in it. */ private only?: readonly Spot[],
  ) {
    this.f = fieldOf(p);
    this.source = paper ? material(paper) : null;
  }

  /** The fact for one cell, made once. */
  fact(s: Spot, say?: string): string {
    const { p, g } = this,
      where = g.where(s),
      col = g.col(s.j),
      share = s.j < 0,
      had = this.facts.find((f) => f.where === where && f.cols[0] === col && (f.kind === "share") === share && (!say || (f.say ?? f.text) === say));
    if (had) return had.id;
    const c = p.rows[s.i]!.cells[Math.max(0, s.j)]!,
      cols = [col, ...(g.recipe.small === "run" ? [g.recipe.x!] : []), g.by].slice(0, 3),
      whole = p.rows[s.i]!.cells[1]?.v ?? 0,
      value = share ? (100 * c.v) / whole : c.v,
      text = share ? `${number(value, whole < 200 ? 0 : 1)}%` : p.kind === "dates" ? c.text : printed(c, afterNumber(this.unit(s.j)));
    return this.add({
      kind: share ? "share" : "value",
      cols,
      where,
      value,
      text,
      ...(say && say !== text ? { say } : {}),
      ...(share ? { of: whole } : {}),
    });
  }
  /** The fact for the average of a whole column, as the table prints it. */
  mean(j: number, c: { v: number; text: string }): string {
    const { g } = this,
      col = g.col(j),
      had = this.facts.find((f) => f.kind === "mean" && !f.where && f.cols[0] === col);
    return had ? had.id : this.add({ kind: "mean", cols: [col], value: c.v, text: c.text });
  }
  private add(f: Omit<Fact, "id" | "table" | "from">): string {
    const id = `F${this.facts.length + 1}`;
    this.facts.push({ id, table: "T1", from: "all", ...f });
    return id;
  }
  say(text: string, value: number, quote: string): string {
    const had = this.stated.find((s) => s.text === text && s.quote === quote);
    if (had) return had.id;
    const id = `S${this.stated.length + 1}`;
    this.stated.push({ id, text, value, quote });
    return id;
  }
  /**
   * The line on how it was tested, which the drawing prints as it stands, so its numbers are typed out again. One that
   * is a drawn cell or a whole column added up keeps a fact of its own ("N1"), for the edit that changes it.
   */
  apart(
    text: string,
    /** How many readings the file has in all, or in each group: nobody has to have written that down. */ sizes: number[] = [],
  ): { text: string; bad: Written[] } {
    const own = new Slots(this.p, this.g, undefined, this.only);
    own.source =
      this.source && sizes.length
        ? {
            ...this.source,
            said: new Map([...sizes.map((v): [string, Told[]] => [key(v), [{ v, dp: 0, quote: "", next: "" }]]), ...this.source.said]),
          }
        : this.source;
    const t = own.tie(text, { tested: true });
    if (t.bad.length) return t;
    const mine = own.facts
      .filter((f) => t.text.includes(`{${f.id}}`) && !f.parts && f.cols.length > 0)
      .slice(0, Math.max(0, PLOT_LIMITS.facts - this.facts.length));
    this.facts.push(...mine.map((f, k) => ({ ...f, id: `N${k + 1}` })));
    return { text: fill(t.text, own), bad: [] };
  }
  /** The typed numbers in these words that nothing in the material says: code could work them out, but nobody wrote them. "100 g" doesn't say "100%". */
  unsaid(text: string): Written[] {
    return this.source
      ? written(text).filter((w) => !inWords(w) && (!told(this.source, w, "").length || (PER.test(text.slice(w.at, w.end + 9)) && !this.percent(w))))
      : [];
  }
  /** A percentage the person wrote, one in a column of percentages, or a share the graph prints itself. */
  private percent(w: Written): boolean {
    const n = Math.abs(w.v),
      near = (v: number) => Math.abs(v - n) <= 0.5 * 10 ** -w.dp + 1e-9;
    if (this.p.kind === "shares" && this.p.rows.some((r) => !!r.cells[0] && !!r.cells[1]?.v && near((100 * r.cells[0].v) / r.cells[1].v)))
      return true;
    const text = this.paper?.text ?? "",
      grids = this.paper ? [...this.paper.grids, ...this.paper.long] : [];
    if (written(text).some((x) => stands(w, x) && PER.test(text.slice(x.at, x.end + 9)))) return true;
    return grids.some((g) =>
      g.cells.some((r, i) =>
        r.some(
          (c, j) =>
            /\d/.test(c) &&
            c.length < 200 &&
            written(c, g.comma).some((x) => stands(w, x)) &&
            (PER.test(c) || g.cells.slice(0, Math.min(i, 3)).some((h) => /%|per ?cent/i.test(h[j] ?? ""))),
        ),
      ),
    );
  }
  private unit(j: number): { unit?: string; tail?: string } {
    const { p } = this;
    return p.kind === "cloud" ? measured(p.across[Math.max(0, j)]!.name) : p.kind === "shares" ? {} : p;
  }

  /** The words with each number tied to what it is. What the material doesn't hold comes back in `bad`. */
  tie(
    text: string,
    o: {
      at?: Spot | null;
      /** The line on how it was tested: its numbers are counts of people and weeks before they are readings. */ tested?: boolean;
    } = {},
  ): { text: string; bad: Written[] } {
    const { p, source } = this,
      m: Masked = this.f ? masked(this.f, text) : { raw: text, s: text, ents: [] },
      bad: Written[] = [],
      cells =
        p.kind === "dates"
          ? []
          : p.rows.flatMap((r, i) =>
              r.cells.flatMap((c, j) => (c && (!this.only || this.only.some((q) => q.i === i && q.j === j)) ? [{ i, j, c }] : [])),
            ),
      before = { f: this.facts.length, s: this.stated.length, u: this.used.length },
      was = new Map<string, string>();
    let out = text;
    for (const w of [...written(text)].reverse()) {
      const word = inWords(w);
      if (
        (word && w.v < 2) ||
        m.ents.some((e) => e.at <= w.at && e.end > w.at) ||
        (!word && /[A-Za-z]$/.test(text.slice(0, w.at)) && !/[£$€]/.test(w.text))
      )
        continue;
      const end = endOf(text, w),
        typed = text.slice(w.at, end),
        after = text.slice(end),
        full = this.facts.length >= PLOT_LIMITS.facts,
        near = (of: "row" | "pt") =>
          m.ents
            .filter((e) => e.of === of)
            .sort((a, b) => dist(a, w) - dist(b, w))
            .flatMap((e) => e.ks),
        rows = near("row"),
        pts = near("pt");
      const put = (id: string): boolean => {
          const t = `${out.slice(0, w.at)}{${id}}${out.slice(end)}`;
          if (fill(t, this) !== fill(out, this)) return false;
          out = t;
          was.set(id, typed);
          return true;
        },
        of = this.kindOf(w, typed, after);
      // A percentage over a part and a whole is the share itself.
      const share = p.kind === "shares" && /%/.test(typed),
        hits: Spot[] = share
          ? p.rows.flatMap((r, i) => {
              const [a, b] = r.cells;
              return a && b?.v && Math.abs((100 * a.v) / b.v - Math.abs(w.v)) <= 0.5 * 10 ** -w.dp + 1e-9 ? [{ i, j: -1 }] : [];
            })
          : cells
              .filter((x) => {
                const k = this.times1(w, x.j);
                return k === 1 ? stands(w, x.c) && of(x) !== false : stands(w, { v: x.c.v * k, dp: x.c.dp + 9 });
              })
              .map(({ i, j }) => ({ i, j })),
        stated = told(source, w, nextWord(after));
      // "4 hours" over 4 in a column of minutes, and nothing in the source says 4 hours: the number is a reading's, and its unit isn't. "On all four days" counts the days.
      if (this.misread(w, typed, after, cells, stated) && !this.spans(w, after, pts)) {
        bad.push(w);
        continue;
      }
      const part = p.kind === "shares" && !share ? this.ofWhole(text, w, rows) : null;
      const limit = p.limit && stands(w, { v: p.limit.v, dp: w.dp }) && !(hits.some((h) => h.i === rows[0]) && !LIMIT.test(after.slice(0, 24))),
        firm = p.strong.map((n) => p.rows.findIndex((r) => r.name === n)),
        rank = (l: number[], x: number) => (l.includes(x) ? l.indexOf(x) : 99);
      const pick = part
        ? part
        : o.at && hits.some((h) => h.i === o.at!.i && h.j === o.at!.j)
          ? o.at
          : hits.length < 2
            ? (hits[0] ?? null)
            : (hits
                .filter((h) => (rows.length ? rows.includes(h.i) : firm.includes(h.i)) && (!pts.length || pts.includes(h.j) || h.j < 0))
                .sort((a, b) => rank(rows, a.i) - rank(rows, b.i) || rank(firm, a.i) - rank(firm, b.i) || rank(pts, a.j) - rank(pts, b.j))[0] ??
              null);
      if (word) {
        // "Up from three" is a reading. "Six weeks" and "four plots" are what they say, and stay as they were typed.
        const lead = /\b(?:from|to|at|was|were|only)\s+$/i.test(text.slice(0, w.at)) && /^\s*(?:$|[.,;:)])/.test(after);
        if (lead && pick && !full && put(this.fact(pick, typed))) {
          this.used.unshift(pick);
          continue;
        }
        if (
          stated.length ||
          this.counted(w, text, !o.tested) ||
          this.spans(w, after, pts) ||
          this.ratio(w, text, rows) ||
          (!o.tested && /^\s*times\b/i.test(after))
        )
          continue;
        const q = full ? null : this.worked(text, w, typed, after, rows, pts, o.at ?? null);
        if (q) {
          if (w.at > 0) put(this.gap(q, typed));
          continue;
        }
        const from = full ? null : this.past(text, w, typed, rows, pts);
        if (from) {
          put(from);
          continue;
        }
        if (!this.total(w, typed, !!o.tested, false)) bad.push(w);
        continue;
      }
      const q = hits.length || limit || full ? null : this.worked(text, w, typed, after, rows, pts, o.at ?? null);
      if (q && put(this.gap(q, typed))) continue;
      const level = q || hits.length || limit || full ? null : (this.past(text, w, typed, rows, pts) ?? this.sumOf(text, w, typed, rows, pts));
      if (level && put(level)) continue;
      if (limit && put(this.say(squash(p.limit!.text) === squash(typed) ? p.limit!.text : typed, p.limit!.v, stated[0]?.quote ?? p.limit!.text)))
        continue;
      if (
        pick &&
        !full &&
        (!o.tested || !stated.length || (hits.length === 1 && (w.dp > 0 || (!!w.unit && of(pick) === true)))) &&
        put(this.fact(pick, typed))
      ) {
        this.used.unshift(pick);
        continue;
      }
      if (stated.length) {
        if (this.stated.length < PLOT_LIMITS.facts) put(this.say(typed, w.v, stated[0]!.quote));
        continue;
      }
      if (hits.length || this.counted(w, text, !o.tested) || this.spans(w, after, pts) || this.ratio(w, text, rows)) continue;
      const all = this.total(w, typed, !!o.tested, true);
      if (all && put(all)) continue;
      bad.push(w);
    }
    // Only what the words use is kept.
    if (!bad.length) this.keep(out, before);
    else {
      this.facts.length = before.f;
      this.stated.length = before.s;
      this.used.length = before.u;
      const there = (id: string) => this.facts.some((q) => q.id === id) || this.stated.some((q) => q.id === id);
      // A caller may keep the words all the same, so a number whose slot has gone goes back as it was typed: "fell from 410 mg to under 360 mg" printed "fell from to under 360 mg".
      out = out.replace(/\{([FS]\d+)\}/g, (all, id: string) => (there(id) ? all : (was.get(id) ?? all)));
    }
    return { text: out, bad: bad.reverse() };
  }
  /** Drops the slots made on the way that the words didn't take. */
  private keep(text: string, from: { f: number; s: number }): void {
    const held = (id: string) => text.includes(`{${id}}`) || this.facts.some((q) => q.parts?.includes(id) || q.against === id);
    while (this.facts.length > from.f && !held(this.facts.at(-1)!.id)) this.facts.pop();
    while (this.stated.length > from.s && !held(this.stated.at(-1)!.id)) this.stated.pop();
  }

  /** Whether a typed number is a reading of the graph with another unit put to it, one that nothing in the source gives it. */
  private misread(w: Written, typed: string, after: string, cells: (Spot & { c: { v: number; dp: number } })[], stated: Told[]): boolean {
    const { p } = this,
      mine = w.unit ?? unitAfter(`${inWords(w) ? "" : (/[A-Za-z]+$/.exec(typed)?.[0] ?? "")}${after}`);
    if (!mine || p.kind === "shares") return false;
    const next = wordsOf(after.slice(0, 40))[0],
      own = wordsOf([p.rowIs, p.rowsAre, p.acrossName ?? "", ...p.rows.map((r) => r.name), ...p.across.map((x) => x.name)].join(" "));
    if (next && own.some((x) => same(x, next))) return false;
    const at = cells.filter((x) => stands(w, x.c));
    if (
      !at.length ||
      !at.every((x) => {
        const own = this.unit(x.j),
          there = own.unit ?? own.tail ?? (p.kind === "cloud" ? undefined : opens(p.measure));
        return !!there && otherUnit(mine, there);
      })
    )
      return false;
    return !stated.some((s) => s.unit && !otherUnit(mine, s.unit));
  }
  /** "£42k" over a column in £k is itself, and "£42,000" is 1,000 times what stands there. */
  private times1(w: Written, j: number): number {
    return scaleOf(w.unit, this.unit(j).unit);
  }
  /** Whether a typed number is a reading by its unit: true when it says the graph's, false when it says another ("6 weeks"), null when it says none. */
  private kindOf(w: Written, typed: string, after: string): (s: Spot) => boolean | null {
    const sign = /^[£$€]/.test(w.unit ?? "") ? w.unit : (/[%£$€°]/.exec(typed)?.[0] ?? w.unit),
      next = /^\s*-?([A-Za-z]{3,}|[A-Za-z]{1,3}\/[A-Za-z]+)\b/.exec(after)?.[1],
      said = sign ? measured(`x, ${sign}`) : next ? (unitIn(next) ?? {}) : {},
      word = said.unit ?? said.tail;
    return (s) => {
      const own = this.unit(s.j),
        mine = [own.unit, own.tail].filter((x): x is string => !!x);
      if (!word) return null;
      if (!mine.length) return sign && /[%£$€°]/.test(sign) && this.p.kind !== "shares" ? false : null;
      return mine.some(
        (x) =>
          x === word ||
          x === sign ||
          normaliseUnit(x) === normaliseUnit(word) ||
          x.split(/\s+/).includes(word) ||
          (x === "%" && word === "points") ||
          (x === "°C" && word === "°"),
      );
    };
  }
  /**
   * A number the words may have worked out, worked out again from two cells of the rows: the gap between them, that gap
   * as a percentage, or how many times the one is the other. Then it is code's own, and an edit to either changes it.
   */
  private worked(text: string, w: Written, typed: string, after: string, rows: number[], pts: number[], at: Spot | null): Worked | null {
    const { p, f } = this;
    if (
      !f ||
      p.kind === "cloud" ||
      p.kind === "shares" ||
      !(dirs(f, text).length || GAP.test(text) || (p.kind === "dates" && /^\s*(?:years?|months?|weeks?|days?)\b/i.test(after)))
    )
      return null;
    const pct = /%/.test(typed) && p.unit !== "%",
      times = /^\s*times\b/i.test(after),
      whose = rows.length ? [...new Set(rows)] : at ? [at.i] : p.strong.map((n) => p.rows.findIndex((r) => r.name === n)).filter((i) => i >= 0),
      n = p.rows.length,
      wide = p.rows[0]!.cells.length,
      one = p.kind === "dots" || p.kind === "dates";
    const next = wordsOf(after.slice(0, 40)).slice(0, 2),
      tail = p.unit ?? p.tail,
      own = `${/[A-Za-z]+$/.exec(typed)?.[0] ?? ""} ${after}`.trimStart(),
      slow =
        (/^s(?:ec|\b)/i.test(own) && (tail === "minutes" || tail === "min")) || (/^min/i.test(own) && (tail === "hours" || tail === "h"))
          ? 60
          : this.times1(w, 0),
      of = this.kindOf(w, typed, after);
    // "10 days" is never the gap between two scores. The number says the unit, or what follows says which way it goes.
    if (
      !pct &&
      !times &&
      slow === 1 &&
      p.kind !== "dates" &&
      of({ i: 0, j: 0 }) !== true &&
      (of({ i: 0, j: 0 }) === false ||
        (/^\s*[a-z]/i.test(after) &&
          !JOIN.test(after) &&
          !/^\s*(?:more|less|fewer|higher|lower|up|down|apart|points?|marks?|degrees?|extra|[a-z]{2,}er)\b/i.test(after) &&
          !next.some((x) => f.subj.some((k) => same(k, x)))))
    )
      return null;
    // The one it starts from comes first: the row after "than", or the first point named.
    const told2 =
        one && whose.length > 1
          ? [
              ...new Set(
                masked(f, text)
                  .ents.filter((e) => e.of === "row")
                  .flatMap((e) => e.ks),
              ),
            ]
          : whose,
      l = [...new Set(pts)].sort((a, b) => a - b),
      a0 = l.length > 1 ? l[0]! : 0,
      b0 = l.length ? l.at(-1)! : wide - 1,
      any = p.kind === "dates" && !told2.length;
    // With one place named, it may be since the first, since the one before, or since the highest or the lowest before it.
    const since = (i: number): number[] => {
      if (l.length !== 1 || wide < 3 || b0 < 1) return [a0 === b0 ? 0 : a0];
      const r = p.rows[i]!.cells.slice(0, b0).map((c) => c?.v),
        v = r.filter((x): x is number => x !== undefined);
      return v.length ? [...new Set([0, b0 - 1, r.indexOf(Math.max(...v)), r.indexOf(Math.min(...v))])] : [];
    };
    const pairs: [Spot, Spot][] = !one
      ? (whose.length ? whose : p.rows.map((_, i) => i)).flatMap((i) =>
          since(i).map((a): [Spot, Spot] => [
            { i, j: a },
            { i, j: b0 },
          ]),
        )
      : told2.length > 1
        ? [
            [
              { i: told2[1]!, j: 0 },
              { i: told2[0]!, j: 0 },
            ],
          ]
        : told2.length
          ? p.rows.flatMap((_, i): [Spot, Spot][] =>
              i === told2[0]
                ? []
                : [
                    [
                      { i, j: 0 },
                      { i: told2[0]!, j: 0 },
                    ],
                  ],
            )
          : n === 2
            ? [
                [
                  { i: 0, j: 0 },
                  { i: 1, j: 0 },
                ],
              ]
            : any
              ? p.rows.flatMap((_, i) =>
                  p.rows.slice(i + 1).map((_1, k): [Spot, Spot] => [
                    { i, j: 0 },
                    { i: i + 1 + k, j: 0 },
                  ]),
                )
              : [];
    const is = (v: number) => w.v !== 0 && Number(Math.abs(v).toFixed(w.dp)) === Math.abs(w.v),
      fits: Worked[] = [];
    for (const [a, b] of pairs) {
      const x = p.rows[a.i]!.cells[a.j],
        y = p.rows[b.i]!.cells[b.j];
      if (!x || !y || (a.i === b.i && a.j === b.j)) continue;
      const d = y.v - x.v,
        fit = (kind: Worked["kind"], value: number, step = 1) => {
          if (is(value)) fits.push({ a, b, kind, value, step });
        };
      if (p.kind === "dates") {
        const step = STEP[/^\s*(year|month|week|day)s?\b/i.exec(after)?.[1]?.toLowerCase() ?? ""];
        if (step) fit("diff", between(x.v, y.v, step), step);
      } else if (pct) {
        if (x.v > 0) fit("percent", (100 * d) / x.v);
      } else if (times) {
        if (x.v > 0 && y.v > 0) fit("ratio", Math.max(x.v / y.v, y.v / x.v));
      } else fit("diff", d * slow, slow);
    }
    return fits.length && new Set(fits.map((q) => q.b.i)).size === 1 && !(any && fits.length > 1) ? fits[0]! : null;
  }
  /** "In five years", "over eight weeks": how far apart the first and last places are, or the two that are named. */
  private spans(w: Written, after: string, pts: number[]): boolean {
    const { p } = this,
      step = /^\s*-?(year|month|week|day|hour|minute|second|term|race|round|visit|session|season)s?\b/i.exec(after)?.[1]?.toLowerCase(),
      n = p.across.length;
    if (!step || w.dp || n < 2 || (p.kind !== "lines" && p.kind !== "pairs")) return false;
    const l = [...new Set(pts)].sort((a, b) => a - b),
      a = l.length > 1 ? l[0]! : 0,
      b = l.length > 1 ? l.at(-1)! : n - 1,
      names = p.across.map((x) => x.name),
      Y = names.map((x) => Number(/(?<!\d)((?:1[4-9]|20)\d\d)(?!\d)/.exec(x)?.[1] ?? NaN)),
      A = p.across[a]!.at,
      B = p.across[b]!.at;
    if (step === "year" && Y.every(Number.isFinite)) return Math.abs(Y[b]! - Y[a]!) === w.v;
    if (A !== undefined && B !== undefined && Math.abs(A) > 3000 && STEP[step] && names.some((x) => /[A-Za-z]{3}|[/.-]\d/.test(x)))
      return Math.abs(between(A, B, STEP[step]!)) === w.v;
    if (names.every((x) => wordsOf(x).some((q) => isMonth(q.w)))) return step === "month" && b - a === w.v;
    const num = (k: number) => p.across[k]!.at ?? Number(/-?\d+(?:\.\d+)?/.exec(names[k]!)?.[0] ?? NaN);
    return new RegExp(`\\b${step}`, "i").test([p.acrossName, p.acrossUnit, ...names].join(" ")) && Math.abs(num(b) - num(a)) === w.v;
  }
  /** "Food and the venue together cost £1,075". */
  private sumOf(text: string, w: Written, typed: string, rows: number[], pts: number[]): string | null {
    const { p, g } = this,
      S = [...new Set(rows)],
      j = pts.length ? pts[0]! : 0;
    if (
      S.length !== 2 ||
      !/\b(?:together|combined|between them|in all|in total|added up)\b/i.test(text) ||
      (p.kind !== "dots" && !((p.kind === "pairs" || p.kind === "sides") && new Set(pts).size === 1))
    )
      return null;
    const [a, b] = S.sort((x, y) => x - y).map((i) => p.rows[i]!.cells[j]);
    if (!a || !b || Math.abs(Number(((a.v + b.v) * this.times1(w, j)).toFixed(w.dp)) - w.v) > 1e-9 * Math.max(1, w.v)) return null;
    const parts = S.map((i) => this.fact({ i, j }));
    return this.add({ kind: "count", cols: [g.col(j), g.by], value: a.v + b.v, text: typed, parts });
  }
  /** "Within 0.02 of the accepted 9.81": how far one reading stands from the line on the graph. */
  private past(text: string, w: Written, typed: string, rows: number[], pts: number[]): string | null {
    const { p, g } = this,
      l = p.limit;
    if (
      !l ||
      l.on !== "values" ||
      !["dots", "lines", "pairs", "sides"].includes(p.kind) ||
      !/\b(?:within|short of|over|under|above|below|past|off|from|of|beat\w*|missed)\b/i.test(text) ||
      !(
        LIMIT.test(text) ||
        written(text).some((x) => stands(x, { v: l.v, dp: x.dp })) ||
        wordsOf(l.name).some((x) => !x.small && x.n === undefined && wordsOf(text).some((y) => same(x, y)))
      )
    )
      return null;
    const S = rows.length
        ? [...new Set(rows)]
        : p.rows.length === 1
          ? [0]
          : p.strong.map((n) => p.rows.findIndex((r) => r.name === n)).filter((i) => i >= 0),
      hits = S.flatMap((i) =>
        p.rows[i]!.cells.flatMap((c, j) =>
          c && (!pts.length || pts.includes(j)) && w.v !== 0 && Number(Math.abs(c.v - l.v).toFixed(w.dp)) === Math.abs(w.v) ? [{ i, j }] : [],
        ),
      );
    if (new Set(hits.map((h) => h.i)).size !== 1) return null;
    const s = hits[0]!,
      part = this.fact(s),
      against = this.say(squash(l.text), l.v, told(this.source, { v: l.v, dp: 0, text: l.text, at: 0, end: 0 }, "")[0]?.quote ?? l.text);
    return this.add({ kind: "past", cols: [g.col(s.j), g.by], value: p.rows[s.i]!.cells[s.j]!.v - l.v, text: typed, parts: [part], against });
  }
  /** "14 of 20": the row that has both, and which of the two this number is. */
  private ofWhole(text: string, w: Written, rows: number[]): Spot | null {
    const l = written(text),
      k = l.findIndex((x) => x.at === w.at),
      joined = (a?: Written, b?: Written) => !!a && !!b && /^\s+(?:out\s+)?of\s+(?:the\s+|all\s+|its\s+|their\s+)?$/i.test(text.slice(a.end, b.at)),
      [a, b, j] = joined(l[k - 1], l[k]) ? [l[k - 1]!, l[k]!, 1] : joined(l[k], l[k + 1]) ? [l[k]!, l[k + 1]!, 0] : [null, null, 0];
    if (!a || !b) return null;
    const S = this.p.rows.flatMap((r, i) => (r.cells[0]?.v === a.v && r.cells[1]?.v === b.v ? [i] : [])),
      i = S.length === 1 ? S[0]! : S.find((x) => rows.includes(x));
    return i === undefined ? null : { i, j };
  }
  private gap(q: Worked, typed: string): string {
    const parts = [this.fact(q.a), this.fact(q.b)];
    return this.add({
      kind: q.kind,
      cols: [this.g.col(q.b.j), this.g.by],
      value: q.value,
      text: typed,
      ...(q.step !== 1 || this.p.kind === "dates" ? { step: q.step } : {}),
      parts,
    });
  }
  /** A count of what is drawn: "five rooms" over five rows, "the other three". In a title that the rows have borne out, any count of them: "two stalls". */
  private counted(w: Written, text: string, held: boolean): boolean {
    const { p } = this,
      n = p.rows.length,
      before = text.slice(0, w.at),
      after = text.slice(w.end);
    if (w.dp || w.unit || w.v < 0) return false;
    if (w.v === n || w.v === p.across.length || w.v === p.rows.filter((r) => r.cells.every(Boolean)).length) return true;
    if (w.v === n - 1 && (/\b(?:others?|rest|remaining)\s+$/i.test(before) || /^\s+others?\b/i.test(after))) return true;
    const names = wordsOf([p.rowIs, p.rowsAre, ...(p.kind === "lines" ? [] : p.rows.map((r) => r.name))].join(" ")).filter(
      (x) => !x.small && x.n === undefined,
    );
    return (
      held &&
      w.v < n &&
      (/^\s+(?:out )?of\b/i.test(after) ||
        wordsOf(after.slice(0, 40))
          .filter((x) => !x.small)
          .slice(0, 3)
          .some((x) => names.some((y) => same(x, y))))
    );
  }
  /** "Two in three", over a share of 66%. */
  private ratio(w: Written, text: string, rows: number[]): boolean {
    const { p } = this,
      l = written(text),
      k = l.findIndex((x) => x.at === w.at),
      pair = (a?: Written, b?: Written) =>
        a && b && a.v < b.v && b.v <= 20 && /^\s+(?:in|of|out of)(?: every)?\s+$/i.test(text.slice(a.end, b.at)) ? (100 * a.v) / b.v : null,
      q = pair(l[k], l[k + 1]) ?? pair(l[k - 1], l[k]);
    return (
      q !== null &&
      p.kind === "shares" &&
      p.rows.some(
        (r, i) => (!rows.length || rows.includes(i)) && r.cells[0] && r.cells[1]?.v && Math.abs((100 * r.cells[0].v) / r.cells[1].v - q) <= 5,
      )
    );
  }
  /** Everybody counted: "104 animals taken in" over a column of animals, or "84 people asked" over a line of answers. In the line on the test, a table that isn't drawn will do. */
  private total(w: Written, typed: string, tested: boolean, keep: boolean): string | null {
    const { p, g } = this;
    if (w.dp || w.unit || this.facts.length >= PLOT_LIMITS.facts || p.kind === "dates") return null;
    const add = (cols: string[]) => (keep ? this.add({ kind: "count", cols, value: w.v, text: typed }) : "yes"),
      sum = (l: (typeof p.rows)[number]["cells"]) => l.reduce((n, c) => n + (c?.v ?? 0), 0),
      wide = p.rows[0]!.cells.length;
    const counts = !p.unit && p.kind !== "cloud" && p.rows.every((r) => r.cells.every((c) => !c || (!c.dp && c.v >= 0))),
      j =
        !counts || p.kind === "lines"
          ? undefined
          : (p.kind === "shares" ? [1, 0] : p.rows[0]!.cells.map((_, k) => k)).find((k) => sum(p.rows.map((r) => r.cells[k] ?? null)) === w.v);
    if (j !== undefined) return add([g.col(j)]);
    if (counts && wide > 2 && p.rows.every((r) => sum(r.cells) === w.v)) return add([g.col(0), g.by]);
    return tested && this.source?.counts.has(w.v) ? add([]) : null;
  }
}
export const typedBad = (l: Written[]): string => {
  const t = l.map((w) => w.text);
  return `${cap(t.length > 1 ? `${t.slice(0, -1).join(", ")} and ${t.at(-1)}` : t[0]!)} ${t.length > 1 ? "aren't" : "isn't"} in the material`;
};
