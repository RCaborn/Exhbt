import { thereOrNot } from "@/lib/graphs/forms/yes-no";
import type { PlotData, Recipe } from "@/lib/graphs/recipe";
import type { Shape } from "@/lib/graphs/limits";
import { PLOT_LIMITS } from "@/lib/graphs/limits";
import { marksOf, type Look, type Marks } from "./look";
import { paintOf, r1, shapePath } from "./marks";
import { CLOSE, EACH, NUMBER, Room, type Box } from "./place";
import {
  book,
  brief,
  commas,
  date,
  dated,
  dateShow,
  esc,
  fill,
  forEach,
  lineIs,
  number,
  own,
  plural,
  said,
  saysNumber,
  scaleName,
  raised,
  sized,
  unit,
  wrap,
  yearIn,
  type Measure,
  type Weight,
} from "./text";
import { CAUTION, doubtIn, onlyDoubt, saidAlready, saysChance } from "./doubt";
import type { Shown } from "./shown";
import { conditions, match } from "./slice";
import { worked, type Both, type Worked } from "./tells";
import { wordsOf } from "@/lib/graphs/alike";
import { saysUnit } from "@/lib/graphs/unit-said";

export const LAYERS = ["ground", "marks", "groups", "guides", "finding"] as const;
export type Step = (typeof LAYERS)[number];
/** Where a thing is drawn, back to front, and so the step it comes in with. "groups>marks" is drawn among the groups and is there from the marks on: the finished picture is the same, and the steps before it make sense. */
export type Layer = Step | `${Step}>${Step}`;
/** The step a thing comes in with. Until then its pale copy stands in for it, from the step `from` on: the one a mark has already, in the other grey where `quiet` says so, or `till`. */
export type Stepped = { step: Step; from?: Step; quiet?: boolean; till?: string };
export type Shade = "soft" | "strong" | "quiet" | "ink";
export type Readout = { title: string; rows: { shade?: Shade; text: string }[] };
/** What answers a pointer: where each mark is, what it says, and the order the arrow keys take. */
export type Hits = { x: number[]; y: number[]; shade: Shade[]; read: (i: number) => Readout; steps: number[] };
/** A graph with a window over a longer run: where the strip is and how to turn pixels into its values. */
export type Zoom = {
  strip: Box;
  plot: Box;
  lo: number;
  hi: number;
  window: [number, number];
  min: number;
  jumps: { name: string; at: number }[];
  say: (w: [number, number]) => string;
};

export type Line = {
  text: string;
  size?: number;
  weight?: Weight;
  tone?: "ink" | "muted";
  /** A number on a scale. */ tick?: boolean;
  /** The name of a row in a list of NAMED rows or fewer: it stays, as the numbers along a scale do. */ row?: boolean;
  /** Bold for the finding, though it stands with its mark from the start. */ late?: boolean;
  /** Bold from the start: the total among its parts. */ keep?: boolean;
  /** Words about no mark. */ apart?: boolean;
  /** The step this line comes in with, where it isn't that of the words it stands among. */ at?: Layer;
  /** The clear space over it, where it starts a sentence of its own. */ over?: number;
  /** One mark of this shade before it, so a group's name is told by its marks. */ dot?: Exclude<Shade, "ink">;
};
/** The words joined to the finding: its number large, a few words, and the caution a gap inside the scatter carries. */
export type Note = {
  big?: string;
  /** What the number counts, where that is part of `big`: "bird species" in "4 bird species". */ noun?: string;
  text: string;
  chance?: string;
  /** "Pay went from £1,400 to £2,100" beside a line of rent is about no mark, so no line joins it to one. */ apart?: boolean;
};
export const LEAD = 1.24;
/** Nothing is written closer than this to the right edge. */
export const EDGE = 4;
/**
 * The clear space between two pieces of writing that aren't one sentence, in heights of their letters. With no more between them than between two lines of one,
 * "77% of 1.32" and the note under it, "Missing energy is the loop", read as one. Where there is no room for it, the label goes.
 */
export const AIR = 0.6;
/** What the mark before a group's name takes. */
export const DOT = 14;
/** Headroom is added a little at a time, so a graph is never taller than its words need. */
const STEP = 20;

/** The graph's data with the sums every form needs: values as real numbers, and which rows are picked out. */
export class Graph {
  readonly n: number;
  readonly r: Recipe;
  /** Fewer words: what can wait for a press is left to it. Set where a page would pass its forty words. */
  brief = false;
  /** The page is still over its words: a number that found no place on the picture waits behind the press. */
  thrift = false;
  /** Still over them after that: the line over the graph no longer says which marks are the strongest. */
  scant = false;
  /** How many words too many the page has, for a long list to give up. */
  over = 0;
  /** The title's own share or change stands beside the numbers it comes from. Not where the page has no words left for it. */
  sums = true;
  /** Every one of them this drawing was told to write, whether or not it found room for it. */
  hopes: string[] = [];
  /** One and the same for every try at a drawing, so that what is read from the rows and the title alone is read once: a log can hold thousands of rows, and a phone's drawing takes a hundred tries. */
  same: object = this;
  /** Labels print each number the short way; the table and the press read the recipe's own. */
  constructor(
    r: Recipe,
    readonly data: PlotData,
    /** Every row there is, when a small screen draws fewer: counts and averages are taken from here. */ readonly whole: PlotData = data,
  ) {
    this.n = data.rows;
    const short = <T extends { text: string; say?: string }>(q: T): T => (q.say ? { ...q, text: q.say } : q);
    const known = [...r.facts, ...r.stated],
      neat = <T extends { id: string; text: string; value: number; say?: string }>(q: T): T => {
        const t = short(q);
        return { ...t, text: q.value < 1400 && (yearIn(r.title, q.id) || yearIn(r.note, q.id)) ? t.text : commas(t.text, [q]) };
      };
    this.r = {
      ...r,
      facts: r.facts.map(neat),
      stated: r.stated.map(neat),
      ...(r.guide?.name ? { guide: { ...r.guide, name: commas(r.guide.name, known) } } : {}),
    };
  }
  col(name?: string) {
    return name ? this.data.cols.find((c) => c.name === name) : undefined;
  }
  /** Every value of a measure in one group, whether or not a small screen draws them all. */
  every(name: string, level: number | null): number[] {
    const c = this.whole.cols.find((q) => q.name === name),
      by = level === null ? undefined : this.whole.cols.find((q) => q.name === this.r.by),
      k = 10 ** (c?.dp ?? 0);
    return (c?.v ?? []).flatMap((v, i) => (v !== null && (!by || by.v![i] === level) ? [v / k] : []));
  }
  /** A column's real values. */
  val(name: string): (number | null)[] {
    const c = this.col(name);
    if (!c?.v) return new Array(this.n).fill(null);
    const k = 10 ** (c.dp ?? 0);
    return c.levels || c.type === "date" ? c.v : c.v.map((v) => (v === null ? null : v / k));
  }
  name(col?: string) {
    return col ? headSaid(own(this.r.names, col) ?? col) : "";
  }
  /** The unit is in the name already in "Rain, mm"; otherwise it follows a comma. A new name for "10 swings" still says 10 swings. */
  title(col: string, ruled = false) {
    const n = this.name(col),
      c = this.col(col),
      many = c?.unit ? /\b\d+ [a-z]{3,}s\b/i.exec(col)?.[0] : undefined;
    return `${this.heading(col, ruled || this.r.form !== "marks")}${many && !n.includes(many.split(" ")[0]!) ? `, ${many}` : ""}`;
  }
  private heading(col: string, ruled: boolean) {
    return this.headed(this.name(col), this.col(col)?.unit, ruled);
  }
  /** Words over a scale, with its unit unless they give it. "640K" and "1.4M" at the dots say their own size, so only a scale with figures of its own (`ruled`) says "thousands". */
  headed(n: string, u?: string, ruled = this.r.form !== "marks"): string {
    return raised(this.unitSaid(n, sized(u) ? (ruled ? { k: "thousands", M: "millions", bn: "billions" }[u!] : undefined) : u), true);
  }
  private unitSaid(n0: string, u0?: string): string {
    const n = scaleName(n0),
      u = u0 && /^(?:[Nn]umber|[Cc]ount|[Nn]o\.?|n|#)$/.test(u0) ? undefined : u0;
    if (!n) return u === "°" ? "" : (u ?? "");
    if (/^£(?:k|m|bn)$/.test(u ?? "")) {
      const s = n.replace(/[,\s(]*£\s?(?:'?000s?|k|thousands?|m|millions?|bn|billions?)\)?$/i, "");
      if (s && s !== n) return `${s}, ${u}`;
    }
    return !u || saysUnit(n, u) ? n : `${n}, ${u === "p" ? "pence" : u}`;
  }
  words(t?: string) {
    return t ? fill(t, this.r) : "";
  }
  /** What the one scale measures and what it is measured of, to tell the title's own gap from another. */
  scaleOf(): string {
    const r = this.r;
    return r.y.length === 1 ? [r.y[0], r.by, r.x].join(" ") : "";
  }
  /** The note as it stands beside the mark. A marked number that no title, note or label prints is printed here. */
  note(): Note | null {
    const r = this.r,
      f = this.fact(r.mark),
      lead = /^\{([FS]\d+)\}[\s,:;]*(.*)$/.exec(r.note ?? ""),
      v = lead ? this.value(lead[1]) : undefined,
      all = `${r.title} ${r.note ?? ""}`;
    const slope = (q: { kind?: string; step?: number }, t: string, rest: string) => {
      const u = q.kind === "slope" && r.x ? this.col(r.x)?.unit : undefined,
        k = q.step ?? 1;
      return q.kind === "slope" && (u || k !== 1) && !/^(?:more |less )?(?:per|for (?:each|every)|a|an|each|every)\b/.test(rest)
        ? k === 1
          ? `${t}/${u}`
          : `${t} ${forEach(k, u).replace("for each", "per")}`
        : t;
    };
    let big: string | undefined,
      noun = "",
      text = this.words(r.note);
    if (lead && v) {
      big = slope(
        v as { kind?: string },
        fill(`{${lead[1]}}${lead[2] ? ` ${lead[2].split(" ")[0]}` : ""}`, r).replace(lead[2] ? ` ${fill(lead[2].split(" ")[0], r)}` : /$^/, ""),
        lead[2],
      );
      text = fill(lead[2], r);
    }
    // A number in the title is still printed at its marks, so the title can be seen in the picture.
    else if (
      f &&
      this.beside() &&
      !`${r.note ?? ""}`.includes(`{${f.id}}`) &&
      !r.stated.some((s) => (r.note ?? "").includes(`{${s.id}}`) && (f.agrees === s.id || s.text === f.text)) &&
      ((r.form === "time" && !r.small && r.title.includes(`{${f.id}}`) && (f.kind === "min" || f.kind === "max")) ||
        (r.form === "cloud" &&
          (f.kind === "min" ||
            f.kind === "max" ||
            f.kind === "change" ||
            (!r.small && !!this.picked() && ["mean", "median", "value"].includes(f.kind)))) ||
        r.form === "dated" ||
        r.form === "calendar" ||
        r.form === "tail")
    ) {
      const n = this.name(f.cols[0]).replace(/,(?!\d).*$/, "");
      noun =
        r.form === "cloud" && !this.col(f.cols[0])?.unit && n.split(" ").length < 4 && things(n)
          ? ` ${/^[A-Z][a-z]/.test(n) ? n.charAt(0).toLowerCase() + n.slice(1) : n}`
          : "";
      big = fill(`{${f.id}}`, r) + noun;
      if (!text && r.form === "dated") {
        const d = [...(f.where ?? "").matchAll(/(\d{4}-\d\d-\d\d)/g)].map((q) => Date.parse(q[1]) / 864e5),
          show = dateShow(this.col(r.x)?.v ?? []) === "year" ? "year" : "month";
        if (d.length === 2) text = `${date(d[0], show)} to ${date(d[1], show)}`;
        else if (d.length === 1) text = />=/.test(f.where!) ? `from ${date(d[0], show)} on` : `up to ${date(d[0], show)}`;
      }
    }
    // With no number over it the note is a sentence of its own, and starts like one.
    if (!big && /^[a-z][a-z]+ /.test(text)) text = text.charAt(0).toUpperCase() + text.slice(1);
    // A note that says no more than "This gap could be chance" goes where the title or the line under the graph says so.
    const title = this.words(r.title),
      told = r.chance || doubtIn(r.tested, title, this.scaleOf());
    if (text && (saysChance(title) || told) && onlyDoubt(text, title, true)) text = "";
    // Our own doubt, or the write-up's: said here unless the words over the graph, beside the mark or under it have said it of this very gap.
    const chance = r.unclear && !told && !saidAlready(title, this.words(r.note), this.scaleOf()) ? CAUTION : undefined;
    const apart = !big && !!r.note && !r.note.includes("{") && / went from \S+ to /.test(r.note);
    return big || text || chance
      ? { ...(big ? { big } : {}), ...(noun ? { noun: noun.trim() } : {}), ...(apart ? { apart } : {}), text, ...(chance ? { chance } : {}) }
      : null;
  }
  /** Whether the note stands by the marked rows themselves: its number is only printed over words that are about it. */
  private beside(): boolean {
    const at = this.noted()?.rows,
      p = this.picked(),
      f = this.fact(this.r.mark);
    if (!at) return true;
    // The smallest or largest is one row's number, and is never printed beside another's.
    if (f && ["min", "max", "value"].includes(f.kind) && this.col(f.cols[0])?.v) {
      const V = this.val(f.cols[0]!),
        m = f.where ? match(this.data, f.where) : null;
      return at.some((i) => (!m || m[i]) && V[i] !== null && Math.abs(V[i]! - f.value) <= 1e-6 * Math.max(1, Math.abs(f.value)));
    }
    return !p || at.some((i) => p[i]);
  }
  /** The title's own numbers that the picture prints nowhere and that come from two it does: "21% less" beside the second of them. `also` is what this drawing prints besides its note, its limit and its names. */
  worked(col: string, pairs: readonly Both[], also: readonly string[] = []): Worked[] {
    if (!this.sums) return [];
    const r = this.r,
      note = this.note(),
      names = [
        ...[r.by, r.x].flatMap((n) => {
          const c = this.col(n);
          return c?.levels ? c.levels.map((l) => this.called(l, n)) : [];
        }),
        ...r.y.map((n) => this.name(n)),
      ];
    const all = worked(this.words(r.title), pairs, {
      name: `${this.title(col)} ${r.names.scale ?? ""}`.trim(),
      unit: this.col(col)?.unit,
      names: [...names, r.names.row ?? "", r.names.rows ?? ""],
      said: [note?.big ?? "", note?.text ?? "", r.guide ? this.limit() : "", ...names, ...also],
    });
    this.hopes.push(...all.map((q) => q.text));
    return all;
  }
  fact(id?: string) {
    return this.r.facts.find((f) => f.id === id);
  }
  stated(id?: string) {
    return this.r.stated.find((s) => s.id === id);
  }
  /** Where the level line stands: one place, or both sides of nothing. */
  lines(): number[] {
    const d = this.r.guide,
      v = d?.kind === "level" ? this.value(d.at)?.value : undefined;
    return v === undefined ? [] : d!.side === "both" ? [-v, v] : d!.side === "below" ? [-v] : [v];
  }
  value(id?: string) {
    return this.fact(id) ?? this.stated(id);
  }
  /** Rows the marked fact means, when its slice names some but not all. */
  picked(): boolean[] | null {
    const f = this.fact(this.r.mark),
      m = f?.where ? match(this.data, f.where) : null;
    return m && m.some(Boolean) && !m.every(Boolean) ? m : null;
  }
  /** The slice's group in the `by` column, when it names one. */
  group(where?: string): number | null {
    const c = this.col(this.r.by);
    if (!c?.levels) return null;
    const q = conditions(
      where,
      this.data.cols.map((k) => k.name),
    )?.find((k) => k.col === c.name && k.op === "=");
    return q ? c.levels.findIndex((l) => l.toLowerCase() === q.value.toLowerCase()) : null;
  }
  /**
   * Whether the title speaks of the marked point: its number, or its row and its step by name, or it says which was the most.
   * A point that only the note is about is marked and never printed as the largest thing in the picture.
   */
  loud(): boolean {
    const r = this.r,
      f = this.fact(r.mark),
      t = this.words(r.title);
    if (!f || !t || r.strong || r.strongs?.length) return true;
    if (/\b(?:[a-z]{2,}est|most|least|best|worst|only|peak\w*|top|except|overt\w+|first|last)\b/i.test(t)) return true;
    // The note stands by another point, so this one was marked for the title: where the line ends up.
    const on = r.noteOn ? this.noted()?.rows : undefined,
      mine = on?.length ? this.picked() : null;
    if (mine && !on!.some((i) => mine[i])) return true;
    const said = [...t.matchAll(/[\d,]*\.?\d+/g)].map((m) => ({
        v: Number(m[0].replace(/,/g, "")),
        dp: (m[0].split(".")[1] ?? "").length,
        after:
          t
            .slice(m.index + m[0].length)
            .trimStart()
            .split(/[\s,;:]/)[0] ?? "",
      })),
      told = wordsOf(t),
      values = [
        f,
        ...(f.parts ?? []).flatMap((p) => {
          const q = this.fact(p);
          return q ? [q] : [];
        }),
      ].map((q) => Math.abs(q.value));
    if (values.some((v) => said.some((q) => q.v > 0 && Math.abs(Number(v.toFixed(Math.min(q.dp, 6))) - q.v) < 1e-9))) return true;
    const p = this.picked();
    if (!p) return true;
    const rows = p.flatMap((x, i) => (x ? [i] : []));
    let seen = 0;
    for (const n of [r.by, r.x]) {
      const c = this.col(n);
      if (!c?.v) continue;
      const at = [...new Set(rows.map((i) => c.v![i]))];
      if (at.length !== 1 || at[0] === null || at[0] === undefined) continue;
      if (c.levels && c.levels.length < 2) continue;
      seen++;
      if (c.levels) {
        if (n === r.by && /\b(?:both|all|each|every)\b/i.test(t)) continue;
        const all = c.levels.map((l) => wordsOf(this.called(l, c.name)).filter((w) => !w.small)),
          own = all[at[0]]!.filter((w) => !all.every((l) => l.some((q) => q.w === w.w)));
        if (
          own.length &&
          !own.some((w) =>
            told.some((q) =>
              w.n !== undefined
                ? q.n === w.n
                : q.n === undefined && (q.w === w.w || (w.w.length > 2 && q.w.length > 2 && (q.w.startsWith(w.w) || w.w.startsWith(q.w)))),
            ),
          )
        )
          return false;
      } else {
        const unit = c.unit ?? "";
        if (
          !said.some((q) => Math.abs(q.v - at[0]!) < 1e-9 && (!unit || !q.after || /^[a-z]{4,}$/.test(q.after) || q.after.startsWith(unit))) &&
          !told.some((w) => w.n === at[0] && !said.some((q) => q.v === w.n))
        )
          return false;
      }
    }
    return seen > 0 || true;
  }
  /** Whether the title calls this row by a word of its own. */
  names(one: string, all: string[]): boolean {
    const t = wordsOf(this.words(this.r.title)),
      rest = all.filter((x) => x !== one).map((x) => wordsOf(x));
    return wordsOf(one).some(
      (w) =>
        !w.small &&
        !rest.some((l) => l.some((q) => q.w === w.w)) &&
        t.some((q) =>
          w.n !== undefined
            ? q.n === w.n
            : q.n === undefined && (q.w === w.w || (w.w.length > 3 && q.w.length > 3 && (q.w.startsWith(w.w) || w.w.startsWith(q.w)))),
        ),
    );
  }
  /** The group drawn strong: the one the title is about when the recipe says so, none when it says "", and otherwise the one the mark is in. */
  lead(k: number | null, col = this.r.by): number | null {
    const w = this.r.strong;
    if (w === undefined) return k;
    if (!w) return null;
    const i = this.col(col)?.levels?.findIndex((l) => l.toLowerCase() === w.toLowerCase()) ?? -1;
    return i < 0 ? null : i;
  }
  /** The one or two rows, lines or shares the recipe itself draws strong, by name. None when it says nobody is, null when it leaves it to the mark. */
  leads(col = this.r.by): number[] | null {
    const L = this.col(col)?.levels,
      at = (w: string) => L!.findIndex((l) => l.toLowerCase() === w.toLowerCase());
    if (!L) return null;
    if (this.r.strongs?.length) return [...new Set(this.r.strongs.map(at))].filter((i) => i >= 0);
    return this.r.strong === undefined ? null : this.r.strong ? [at(this.r.strong)].filter((i) => i >= 0) : [];
  }
  /**
   * The rows the note stands by, and which of a row's two numbers when it names one of the measures. A slice that holds a value
   * since edited still finds its row by its names. Null when the recipe doesn't say, or names nothing that is here.
   */
  noted(): { rows: number[]; col?: string } | null {
    const w = this.r.noteOn?.trim();
    if (!w) return null;
    const cs = conditions(
        w,
        this.data.cols.map((k) => k.name),
      ),
      hold = (qs: NonNullable<typeof cs>) => {
        const ms = qs.map((q) => match(this.data, `${q.col} ${q.op} ${q.value}`));
        return ms.length && ms.every((m) => m) ? Array.from({ length: this.n }, (_, i) => i).filter((i) => ms.every((m) => m![i])) : [];
      };
    if (cs?.length) {
      const all = hold(cs),
        rows = all.length ? all : hold(cs.filter((q) => this.col(q.col)?.levels || q.col === this.r.x)),
        col = cs.find((q) => this.r.y.includes(q.col))?.col;
      if (rows.length) return { rows, ...(col ? { col } : {}) };
    }
    // A name on its own is a row's.
    for (const n of [this.r.by, this.r.x]) {
      const c = this.col(n),
        k = c?.levels?.findIndex((l) => l.toLowerCase() === w.toLowerCase()) ?? -1,
        rows = k < 0 ? [] : c!.v!.flatMap((v, i) => (v === k ? [i] : []));
      if (rows.length) return { rows };
    }
    return null;
  }
  /** The one row the marked number belongs to, where it is the smallest, the largest or a single value: its words point at that row and at no other. */
  tip(rows: readonly number[], name = this.r.y[0]!): number | undefined {
    const f = this.fact(this.r.mark);
    if (!f || !["min", "max", "value"].includes(f.kind) || f.cols[0] !== name || !this.col(name)?.v) return undefined;
    const V = this.val(name),
      p = this.picked();
    return rows.find((i) => (!p || p[i]) && V[i] !== null && Math.abs(V[i]! - f.value) <= 1e-6 * Math.max(1, Math.abs(f.value)));
  }
  /** True when every number drawn is a fall or a loss already and below nothing: "a loss of \u22124" says it twice, so they are drawn and printed without the minus. */
  get drops(): boolean {
    return (this.dropped ??= !!this.r.small && this.r.form !== "cloud" && this.r.y.length > 0 && this.r.y.every((n) => this.falls(n)));
  }
  private dropped?: boolean;
  private falls(name: string): boolean {
    const v = this.col(name)?.v,
      t = `${this.name(name)} ${name} ${this.r.names.scale ?? ""}`;
    return (
      !!v &&
      !this.col(name)!.levels &&
      v.some((q) => q !== null && q < 0) &&
      v.every((q) => q === null || q <= 0) &&
      /\b(?:fall|fell|drop|dropped|loss|losses|lost|decrease|decline|reduction|shortfall|slowdown|saving|saved)s?\b/i.test(t) &&
      !/\b(?:gain|gains|profit|profits|rise|rises|growth|change|changes)\b/i.test(t)
    );
  }
  /** One value as it prints: the way the source writes it where the recipe kept that ("600+", "<0.1"), and with its unit unless the axis has said it. */
  print(name: string, i: number, bare = false): string {
    const c = this.col(name),
      v = c?.v?.[i];
    if (!c || v === null || v === undefined) return "";
    if (c.levels) return this.called(c.levels[v]!, name);
    if (c.type === "date") return dated(c, i);
    if (c.say?.[i] && sized(c.unit)) return c.say[i]!;
    const t = c.say?.[i]?.trim() || number(v / 10 ** (c.dp ?? 0), c.dp ?? 0);
    return said(this.drops && this.r.y.includes(name) ? t.replace(/^([<>~\u2264\u2265]?\s?)[\u2212-]/, "$1") : t, bare ? undefined : c.unit);
  }
  /** The whole cell as it was typed, "21.4 ± 1.2 cm", where the picture prints only its first number: for a pressed mark and the hidden table. A number somebody has changed since has no spread. */
  typed(name: string, i: number): string {
    const c = this.col(name),
      t = c?.typed?.[i],
      v = c?.v?.[i],
      n = Number(/\d[\d,]*(?:\.\d+)?|\.\d+/.exec(t ?? "")?.[0].replace(/,/g, ""));
    return t && v !== null && v !== undefined && Math.abs(Math.abs(v) / 10 ** (c!.dp ?? 0) - n) < 1e-9 * Math.max(1, n)
      ? said(t.replace(/^-/, "\u2212").replace(/\+\s?\/?\s?[-\u2212\u2013]/, "\u00b1"), c!.unit)
      : this.print(name, i);
  }
  /** The limit in words: its name, with its number unless the name gives it: "Design strength 40", "Formula angle 45, nearest setting", "Accepted value of g, 9.81", "Design strength (28 day) 40". */
  limit(): string {
    const d = this.r.guide,
      v = d?.kind === "level" ? this.value(d.at) : undefined;
    if (!d || !v) return d?.name ?? "";
    // A sign (%, £, °C) goes with every number, and a short unit with this one: "Login time limit 250 ms".
    const on = d.axis === "x" && this.r.form !== "marks" ? this.r.x : this.r.y[0],
      u = this.col(on)?.unit ?? (d.axis === "x" ? /,\s([^\s,\d]{1,4}(?: \S{1,3})?(?:\/\S{1,4})?)$/.exec(this.name(on))?.[1] : undefined),
      t = u && (/^[%£$€°]/.test(u) || brief(u) || /^\S{1,4}(?: \S{1,3})?\/\S{1,4}$/.test(u)) ? said(v.text, u) : v.text;
    if (!d.name) return t;
    if (saysNumber(d.name, v.value, v.text)) return d.name;
    if (/, about$/.test(d.name)) return `${d.name} ${t}`;
    // Halfway between race 3 and race 4 there is no race 3.5 to name.
    if (d.axis === "x" && v.value % 1 === 0.5 && this.val(this.r.x!).every((q) => q === null || q % 1 === 0)) return d.name;
    // "Formula angle 45", but "Expected gain without scheme, 3": after "without", "of" or "for" the number would belong to the wrong word.
    const cut = /^[^,(]{3,}?(?=\s*[,(])/.exec(d.name)?.[0];
    return cut
      ? /^\s*,\s*\d/.test(d.name.slice(cut.length))
        ? `${cut} (${d.name.slice(cut.length).replace(/^\s*,\s*/, "")}) ${t}`
        : `${cut} ${t}${d.name.slice(cut.length)}`
      : `${d.name}${/\S (?:of|for|in|with|without|by|at|on|from|to|per|before|after|between|under|over|across|during)\s+\S/i.test(d.name) ? "," : ""} ${t}`;
  }
  /** Whether a column's groups are amounts ("List size 16384", "20000 steps") and not the numbers things go by ("Batch 120325"): its heading counts something, or its numbers have a unit. */
  private counted(col = this.r.by): boolean {
    const l = (this.col(col)?.levels ?? []).filter(Boolean);
    return (
      l.length > 0 &&
      l.every((v) => /^\d+$/.test(v.trim())) &&
      (!!(this.col(col)?.unit ?? inHead(col)) ||
        /\b(?:sizes?|numbers? of|amounts?|counts?|totals?|lengths?|distances?|prices?|costs?|income|salar(?:y|ies)|populations?|steps|people|users|items|rows|words|dos(?:e|es|age)|pressures?|speeds?|altitudes?|depths?|heights?|weights?|loads?)\b/i.test(
          this.name(col),
        ))
    );
  }
  /** A group's name as words a reader can use alone: "1" is "Day 1", "yes" says what of, "no_cache" loses its underscore. */
  called(level: string, col = this.r.by): string {
    const t = level.replace(/_+/g, " ").trim(),
      n = this.name(col)
        .replace(/,(?!\d).*$/, "")
        .trim(),
      of = n.charAt(0).toUpperCase() + n.slice(1);
    if (/^year$/i.test(n) && /^\d{4}$/.test(t)) return t;
    // "Posters 0" and "Posters 1" are "No posters" and "Posters".
    const there = n && /^[01]$/.test(t) && !this.col(col)?.unit && !inHead(col) ? thereOrNot(n, this.col(col)?.levels ?? []) : null;
    if (there) return there[t as "0" | "1"];
    if (n && /^[-\u2212]?[\d.,]+\s?%?$/.test(t)) {
      const u = this.col(col)?.unit ?? inHead(col),
        shown = this.counted(col) ? commas(t, [{ value: Number(t) }]) : t;
      return `${of} ${u && !/%$/.test(t) && !takes(of, u) ? unit(shown, u) : shown}`;
    }
    if (n && /^(yes|no|y|n|true|false)$/i.test(t) && !(this.col(col)?.levels ?? []).some((l) => l && !/^(yes|no|y|n|true|false)$/i.test(l.trim())))
      return `${of}: ${/^(y|yes|true)$/i.test(t) ? "yes" : "no"}`;
    return /^[a-z][a-z]+( |$)/.test(t) ? t.charAt(0).toUpperCase() + t.slice(1) : t;
  }
  /** What one mark is, in the plural, for a sentence under the graph: "waits", "requests". */
  many(): string {
    const n = this.r.names;
    return n.rows ?? (n.row ? plural(n.row, 2) : "readings");
  }
  /** Rows picked out by their own names, where a row is a name and no column groups them. */
  chosen(): Set<number> | null {
    const want = (this.r.strongs?.length ? this.r.strongs : this.r.strong ? [this.r.strong] : []).map((w) => w.toLowerCase()),
      hit = want.length ? Array.from({ length: this.n }, (_, i) => i).filter((i) => want.includes(this.label(i).toLowerCase())) : [];
    return hit.length ? new Set(hit) : null;
  }
  /** One row's label, when the person has switched row names on. */
  label(i: number) {
    return this.data.cols.find((c) => c.type === "label" && c.text)?.text?.[i] ?? "";
  }
  /** What a dated event did, in a few words. */
  did(i: number) {
    return this.data.cols.filter((c) => c.type === "label" && c.text)[1]?.text?.[i] ?? "";
  }
}

/** A spreadsheet's short heading for a run of time, as a word: "Wk no." is "Week". */
const SPAN: Record<string, string> = book({
  wk: "Week",
  wks: "Weeks",
  week: "Week",
  yr: "Year",
  yrs: "Years",
  year: "Year",
  mth: "Month",
  month: "Month",
  hrs: "Hours",
  day: "Day",
  term: "Term",
});
const headSaid = (t: string): string => {
  const m = /^(wks?|yrs?|mth|hrs)\.?$|^(wk|yr|mth|week|year|month|day|term)\.?[\s_]*(?:no\b\.?|num(?:ber)?\b\.?|#)$/i.exec(t.trim());
  return m ? (SPAN[(m[1] ?? m[2])!.toLowerCase()] ?? t) : t;
};
/** The unit in a heading's brackets: "Oven setting (\u00b0C)". */
const inHead = (col?: string) => {
  const u = /\(([^()]{1,12})\)\s*$/.exec(col ?? "")?.[1]?.trim();
  return u && (u in LONG_UNIT || /^(?:\u00b0[CF]|K|m\/s|mph|km\/h|g\/l|mol\/l|lux|pH)$/.test(u)) ? u : undefined;
};
/** "Week 3" and "Day 3" say their unit already. */
/** A measure whose name counts things ("Orchids in a plot"), so a number can be read straight on into it. "Score" and "Magnitude" can't. */
const things = (name: string) =>
  /(?:^|\s)(?:people|children|men|women|staff|fish|sheep|[a-z]+(?<![siu])s)$/i.test(
    name.split(/\s+(?:in|of|at|per|on|for|from|after|before|by|with|over|an?|each|every)\s+/i)[0]!,
  );
const takes = (name: string, u: string) => {
  const w = name.toLowerCase().split(/\s+/).pop()!,
    long = LONG_UNIT[u];
  return (!!long && w.replace(/s$/, "") === long.replace(/s$/, "")) || u.toLowerCase().replace(/s$/, "") === w.replace(/s$/, "");
};
/** Units as people write them out: "Wait, minutes" doesn't need "min" after it. */
export const LONG_UNIT: Record<string, string> = book({
  min: "minutes",
  s: "seconds",
  h: "hours",
  ms: "milliseconds",
  mm: "millimetres",
  cm: "centimetres",
  m: "metres",
  km: "kilometres",
  g: "grams",
  kg: "kilograms",
  l: "litres",
  ml: "millilitres",
  dB: "decibels",
  "\u00b0C": "degrees",
  "%": "per cent",
  "\u00a3": "pounds",
  N: "newtons",
  V: "volts",
  p: "pence",
  W: "watts",
});

export class Scene {
  readonly room: Room;
  readonly parts: Record<Step, string[]> = { ground: [], marks: [], groups: [], guides: [], finding: [] };
  /** Lines that lie behind every mark, each still shown with the step of the story it belongs to: an average runs behind its own readings. */
  readonly under: Record<Step, string[]> = { ground: [], marks: [], groups: [], guides: [], finding: [] };
  readonly defs: string[] = [];
  /** The rows of a list, in the order they are drawn, and those the title picks out: a tile too low for all of them shows some (index.ts). */
  list?: {
    rows: number[];
    /** Every row of the file that stands in the same line as this one, itself among them. */ all?: (i: number) => number[];
    dark: (i: number) => boolean;
  };
  /** Words that found no clear place, printed under the graph. */
  readonly below: string[] = [];
  /** The title doesn't speak of the marked point: its number is printed no larger than the rest. */
  mute = false;
  /** Set where a group's name found no place: the drawing is then made again with a key over the plot (`keys`). */
  wantKey = false;
  keys = false;
  /** Things the reader must be told: a cut axis, a log scale, marks on the edge. */
  readonly said: string[] = [];
  /** Those of them that stay in view whatever else has to go. */
  readonly keep: string[] = [];
  /** Words that say what the page has already, left to the press where the picture has no room for them. */
  readonly asides: string[] = [];
  /** For wholes: each part of each line, from where to where and how high up, for the small drawing kept with a project. */
  readonly strips: { x0: number; x1: number; y: number; shade: Shade | "pale" }[] = [];
  hits: Hits = { x: [], y: [], shade: [], read: () => ({ title: "", rows: [] }), steps: [] };
  zoom?: Zoom;
  /** What stands where, written down by a drawing that has to keep the shape of another (shown.ts). */
  shown?: Shown;
  /** More headroom asked for by a label that didn't fit. */
  want = 0;
  /** How many labels asked. */
  asks = 0;
  /** The title's own shares and changes that stand beside the numbers they come from: "21% less". */
  readonly sums: string[] = [];
  /** Those it was told to write, with the ones it has no room for. */
  hopes: readonly string[] = [];
  /** The shapes its own rows are drawn with, so that the page can say what a mark is. */
  readonly shapes = new Set<Shape>();
  /** What its larger marks are, where they stand among the readings they are of: "averages", or "medians". */
  large = "";
  /** Each average has its spread drawn through it, and the line under the title says so. */
  whisk = false;
  h = 0;
  /** What stands in for the dark marks until their step, by its place in `parts.marks`: written last, when the sizes of the marks around it are known. */
  private readonly tills = new Map<number, { for: Step; tone?: "quiet"; put: (sizes: readonly number[], as: "soft" | "quiet") => string }>();
  /** Which of `tills` stands in for a mark, by "<layer><its place>". */
  private readonly twins = new Map<string, number>();
  private readonly sizes = new Set<number>();
  private uses = 0;
  /** Each path of marks, once, with its id. */ private paths = new Map<string, string>();
  readonly phone: boolean;
  readonly tag: number;
  constructor(
    readonly w: number,
    readonly look: Look,
    readonly m: Measure,
    readonly words: boolean,
    readonly id: string,
    readonly head: number,
    readonly last: boolean,
    readonly tall?: number,
  ) {
    this.phone = w < 480;
    this.tag = this.phone ? 14 : 15;
    this.room = new Room(w, 2000);
  }
  /** Which of `parts` and `under` come in with another step than their layer's, by "<layer><its place>" (Layer). */
  private readonly early = new Map<string, Step>();
  private push(from: Record<Step, string[]>, key: string, to: Layer, s: string) {
    const [on, step] = to.split(">") as [Step, Step?],
      at = `${key}${on}${from[on].length}`;
    if (step && step !== on) this.early.set(at, step);
    else this.early.delete(at);
    from[on].push(s);
  }
  /**
   * A fine line of the finding's shade is a record like the rest: it is there with the marks, soft until the finding's step (css.ts), and only its shade changes
   * then. A line that nobody has seen before the finding is drawn on "finding>finding".
   */
  add(layer: Layer, s: string) {
    const dark = (layer === "groups" || layer === "guides" || layer === "finding") && /^<path class="[^"]*\bgx-s-strong\b/.test(s);
    this.push(this.parts, "", dark ? `${layer as Step}>marks` : layer, s);
  }
  behind(layer: Layer, d: string, cls: string) {
    if (d) this.push(this.under, "under ", layer, `<path class="gx-l ${cls}" d="${d}"/>`);
  }
  line(layer: Layer, d: string, cls: string) {
    this.add(layer, `<path class="gx-l ${cls}" d="${d}"/>`);
  }

  /** What its marks are called: "dot", or what the theme draws in place of one. */
  marked(): Marks {
    return { ...marksOf(this.shapes, this.look), ...(this.large ? { large: this.large } : {}), ...(this.whisk ? { whisk: true as const } : {}) };
  }
  /**
   * One shade of marks. `on` is the layer it belongs to. When that is later than `marks`, a copy in
   * the soft shade stands in its place until then, so the same dots are on show from the first step.
   */
  marks(
    on: Layer,
    shade: Exclude<Shade, "ink">,
    pts: [number, number][],
    r: number,
    o: {
      halo?: boolean;
      /** No copy of it stands in the steps before. */ sole?: boolean;
      /** An average, and no row of its own. */ mean?: boolean;
      /** A row the title doesn't name: its shape is kept and its shade is one of two greys, the darker for what would have been strong. */ grey?: boolean;
    } = {},
  ) {
    if (!pts.length) return;
    if (!o.sole && !o.mean) this.shapes.add(this.look[shade]);
    const put = (as: Exclude<Shade, "ink">, rad: number, halo: boolean) => {
      const shape: Shape = this.look[as],
        paint = paintOf(shape),
        tone = !o.grey ? as : as === "strong" ? "quiet" : "pale",
        d = shapePath(shape, pts, rad),
        had = this.paths.get(d),
        id = had ?? `${this.id}p${this.uses++}`;
      if (!had) {
        this.paths.set(d, id);
        this.defs.push(`<path id="${id}" d="${d}"/>`);
      }
      const stamp = (cls: string, w: number) => `<use href="#${id}" class="${cls}" style="--w:${r1(w)}px"/>`;
      const width = paint === "dot" || paint === "block" || paint === "ring" ? 2 * rad : 0;
      const cap = paint === "block" ? "gx-block" : "gx-dot";
      let s = "";
      if (halo) s += stamp(`gx-m ${paint === "fill" ? "gx-fill " : ""}${cap} gx-under`, width ? width + 2.4 : 3.6);
      if (paint === "fill") s += stamp(`gx-fill gx-${tone}`, 0);
      else if (paint === "line") s += stamp(`gx-m gx-${tone}`, Math.max(1, rad * 0.62));
      else s += stamp(`gx-m ${cap} gx-${tone}`, width);
      if (paint === "ring") s += stamp(`gx-m ${cap} gx-under`, Math.max(0.6, width - 2.1));
      return s;
    };
    const [at, step = at] = on.split(">") as [Step, Step?];
    if (shade !== "strong" && step === "marks" && !o.sole && !o.mean) this.sizes.add(r);
    if ((step === "groups" || step === "finding") && !o.sole) {
      const till = this.parts.marks.length;
      this.tills.set(till, {
        for: step,
        put: (sizes, as) => {
          // It is as large as the marks it stands among, or its own size where they are.
          const like = sizes.includes(r) ? r : sizes.find((q) => q < r && q > r / 1.7);
          return put(shade === "strong" ? as : shade, shade === "strong" ? (like ?? r / 1.25) : r, false);
        },
      });
      this.add("marks", "");
      this.twins.set(`${at}${this.parts[at].length}`, till);
    }
    this.add(at === step ? at : on, put(shade, r, !!o.halo));
  }
  /**
   * Settles the step each thing comes in with, once the whole picture stands (stages-steps.ts). Where a thing is drawn stays as it is, so the finished picture is
   * the same; only what is hidden before then changes. What `to` has no answer for keeps the step it has.
   */
  stepped(to: (on: Step, html: string) => Stepped | null) {
    const stand: { step: Step; html: string }[] = [],
      numbers = this.parts.groups.flatMap((h) =>
        /^<text class="(?![^"]*gx-nm)[^"]*"[^>]*>[^\p{L}<]*\d/u.test(h) ? [/^<text class="[^"]* gx-mute\b/.test(h)] : [],
      ),
      grey = numbers.length > 0 && numbers.every(Boolean);
    for (const on of LAYERS)
      this.parts[on].forEach((html, i) => {
        const at = `${on}${i}`,
          q = html ? to(on, html) : null;
        if (!q) return;
        if (q.step === on) this.early.delete(at);
        else this.early.set(at, q.step);
        // Bold words that come before the finding are plain until then, and a number among grey ones is as grey.
        if (on === "finding" && q.step !== on && /^<text class="gx-t[^"]* gx-[bf]\b/.test(html) && !/ gx-late\b/.test(html))
          this.parts[on][i] = html.replace(/^<text class="gx-t/, `$& gx-late${grey && !/ gx-nm\b/.test(html) ? " gx-dim" : ""}`);
        const twin = this.twins.get(at),
          till = twin === undefined ? undefined : this.tills.get(twin);
        if (twin !== undefined && till) {
          if (q.step === (q.from ?? "marks")) this.tills.delete(twin);
          else {
            till.for = q.step;
            if (q.quiet) till.tone = "quiet";
            if (q.from) this.early.set(`marks${twin}`, q.from);
          }
        }
        if (q.till) stand.push({ step: q.from ?? "marks", html: `<g class="gx-till-${q.step}">${q.till}</g>` });
      });
    for (const { step, html } of stand) this.push(this.parts, "", `marks>${step}`, html);
  }
  ring(layer: Layer, x: number, y: number, r: number) {
    this.add(
      layer,
      `<circle class="gx-ring-back" cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}"/><circle class="gx-ring" cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}"/>`,
    );
  }

  /** One outline round a whole column of picked-out marks. */
  capsule(layer: Layer, b: Box) {
    const r = r1(Math.min(b.w, b.h) / 2),
      at = `x="${r1(b.x)}" y="${r1(b.y)}" width="${r1(b.w)}" height="${r1(b.h)}" rx="${r}"`;
    this.add(layer, `<rect class="gx-ring-back" ${at}/><rect class="gx-ring" ${at}/>`);
    this.room.hold({ x: b.x - 2, y: b.y - 2, w: b.w + 4, h: b.h + 4 }, "mark");
  }

  size(lines: Line[]) {
    let w = 0,
      h = 0;
    const by = lines.some((l) => l.dot) ? DOT : 0;
    for (const l of lines) {
      const s = l.size ?? this.tag;
      w = Math.max(w, by + this.m(l.text, s, l.weight ?? "r"));
      h += (l.over ?? 0) + s * LEAD;
    }
    return { w: Math.ceil(w) + 1, h: Math.ceil(h) };
  }
  /** The names the finding is about, in small letters. */
  hot: readonly string[] = [];
  /** The clear space between a label and a sentence under or over it. */
  get air(): number {
    return this.tag * AIR;
  }
  /** Lines that start a sentence of their own, clear of the words over them. */
  apart(lines: Line[]): Line[] {
    return lines.map((l, i) => (i ? l : { ...l, over: this.air }));
  }
  /** Writes lines into a box that is already known to be clear, and holds the space. */
  write(
    layer: Layer,
    lines: Line[],
    x: number,
    y: number,
    anchor: "start" | "middle" | "end" = "start",
    o: { halo?: boolean; hold?: boolean } = {},
  ): Box {
    // A row's name comes in with its mark, whichever layer it is drawn in.
    const on: Layer = !layer.includes(">") && layer !== "ground" && lines.some((l) => l.row) ? `${layer as Step}>marks` : layer;
    // What the finding prints bold or large and shows from an earlier step is as light as its neighbours until then: see `level`.
    const late = on.startsWith("finding>") || lines.some((l) => l.late);
    const s = this.size(lines);
    // The last number of a scale, with its unit, stands under the end of the line and half of it reaches past. It is moved in, and never cut.
    if (anchor === "middle" && lines.every((l) => l.tick) && s.w < this.w / 3) x = Math.max(s.w / 2, Math.min(x, this.w - 2 - s.w / 2));
    const left = anchor === "start" ? x : anchor === "end" ? x - s.w : x - s.w / 2;
    if (!this.words) return { x: left, y, w: 0, h: 0 };
    let top = y;
    const by = !lines.some((l) => l.dot) ? 0 : anchor === "start" ? DOT : anchor === "middle" ? DOT / 2 : 0;
    for (const l of lines) {
      const z = l.size ?? this.tag;
      top += l.over ?? 0;
      if (l.dot) {
        const w = this.m(l.text, z, l.weight ?? "r");
        this.marks(on, l.dot, [[(anchor === "start" ? x : anchor === "end" ? x - w - DOT : x - w / 2 - DOT / 2) + 4.5, top + z * 0.64]], 4.2, {
          halo: !!o.halo,
          sole: true,
        });
      }
      this.add(
        l.at ?? on,
        `<text class="gx-t${l.weight === "b" ? " gx-b" : l.weight === "f" ? " gx-f" : ""}${l.tone === "muted" ? " gx-mute" : ""}${l.tick ? " gx-tk" : ""}${l.row ? " gx-nm" : ""}${o.halo ? " gx-halo" : ""}${late && (l.weight === "b" || l.weight === "f" || !on.endsWith(">marks")) ? " gx-late" : ""}${l.keep ? " gx-keep" : ""}" x="${r1(x + by)}" y="${r1(top + z * 0.97)}" font-size="${z}"${anchor === "start" ? "" : ` text-anchor="${anchor}"`}>${esc(l.text)}</text>`,
      );
      top += z * LEAD;
    }
    const b = { x: left, y, w: s.w, h: s.h };
    if (o.hold !== false) this.room.hold(b, "label");
    return b;
  }

  /** The note joined to the finding: its number is printed large, the words under it. With `small` the number is a step down at 1. At 2 what it counts is left to the words, or it goes down one step more. */
  noteLines(n: Note, max: number, small = 0): Line[] {
    const apart = small > 1 && !!n.noun && n.big!.endsWith(n.noun),
      big = apart ? n.big!.slice(0, -n.noun!.length).trimEnd() : n.big,
      text = apart
        ? [n.noun, n.text.replace(/^(?:The|A|An|In|At|On|After|Before|With|Without)\b/, (w) => w.toLowerCase())].filter(Boolean).join(", ")
        : n.text;
    const size = apart ? (this.phone ? 25 : 30) : this.phone ? [25, 21, 18][small]! : [30, 24, 19][small]!,
      reg = (t: string): Line[] => wrap(t, max, this.tag, "r", this.m).map((text) => ({ text }));
    return [
      ...(big
        ? [{ text: big, size, weight: "f" as Weight }, ...(text ? reg(text) : [])]
        : text
          ? wrap(text, max, this.tag, "b", this.m).map((text) => ({ text, weight: "b" as Weight, ...(n.apart ? { apart: true } : {}) }))
          : []),
      ...(n.chance ? reg(n.chance) : []),
    ];
  }

  /** A name on one line, or on two where the line is long. It stands by a mark of its own, or a line leads it to one: a mark beside the name itself would read as one more reading. */
  named(name: string): Line[][] {
    const cut = wrap(name, Math.max(56, this.m(name, this.tag, "b") * 0.62), this.tag, "b", this.m);
    return (cut.length === 2 ? [[name], cut] : [[name]]).map((v) => v.map((text) => ({ text, weight: "b" as Weight })));
  }

  /**
   * The finding's words. They are set before any others, beside their point: on one more line, on the other side of it or a size down
   * before they go any further off, over it in room made for them, and only then with a longer line, which crosses no other.
   */
  tell(
    make: (max: number, small: number) => Line[],
    max: number,
    at: { x: number; y: number; r: number } | { x: number; y: number; r: number }[],
    within: Box,
    o: { near?: number; far?: number; pad?: number; line?: boolean; /** What goes under the graph where nothing is clear. */ say?: string } = {},
  ): Box | null {
    // A gap or a jump has more than one place to stand by. Each is tried before the words get any smaller.
    const all = Array.isArray(at) ? at : [at],
      to = all[0]!;
    const near = o.near ?? 8,
      pad = o.pad ?? 8,
      forms = (small: number, narrow = false) => {
        const seen = new Set<string>();
        return [1, 0.72, 1.5, 0.55, ...(narrow ? [0.42] : [])]
          .map((k) => make(max * k, small))
          .filter((v) => {
            const t = v.map((l) => l.text).join("|");
            return !seen.has(t) && !!seen.add(t);
          });
      };
    // A point near the top gets more room over it before its words go off to one side. Lower down, more room at the top wouldn't help.
    const over = Math.min(...all.map((q) => q.y)) - within.y - this.head;
    for (const [far, short] of [
      [32, 60],
      [80, 150],
    ] as const) {
      for (const small of [0, 1, 2])
        for (const q of all) {
          const b = this.callout("finding", forms(small), q, within, { ...o, near, pad, far, only: true, strict: true });
          if (b) return b;
        }
      // In a tight spot they stand closer in, on one line more, before they ask for more room or go further off.
      for (const small of [0, 1, 2])
        for (const q of all) {
          const b = this.callout("finding", forms(small, true), q, within, { ...o, near: Math.min(near, 3), pad: 5, far, only: true, strict: true });
          if (b) return b;
        }
      if (!this.last && this.words && over < short) {
        this.want = STEP;
        this.asks++;
        return null;
      }
    }
    if (all.length > 1)
      for (const only of [true, false])
        for (const small of [0, 1])
          for (const q of all) {
            const b = this.callout("finding", forms(small), q, within, { ...o, near, pad, far: o.far ?? 330, only, strict: true });
            if (b) return b;
          }
    return this.callout("finding", forms(0), to, within, { ...o, near, pad, far: o.far ?? 330, must: true });
  }

  /** Words to the left of their point end at it. Words over or under it hang from it: from their middle, or from the end that is nearer. */
  hang(b: Box, x: number): [number, "start" | "middle" | "end"] {
    const at = (x - b.x) / b.w;
    return at > 0.72 ? [b.x + b.w, "end"] : at > 0.28 ? [b.x + b.w / 2, "middle"] : [b.x, "start"];
  }
  /** Puts words near a point with a hairline to it, or asks for more room, or leaves them for the line under the graph. */
  callout(
    layer: Layer,
    variants: Line[][],
    to: { x: number; y: number; r: number },
    within: Box,
    o: {
      far?: number;
      near?: number;
      prefer?: [number, number];
      line?: boolean;
      must?: boolean;
      loose?: boolean;
      /** Clear of every mark, or not at all. */ only?: boolean;
      /** One short name: it may stand as near to other marks as it can without touching. */ close?: boolean;
      pad?: number;
      say?: string;
      strict?: boolean | "guides";
      /** Its line stands upright. */ upright?: boolean;
      /** What it costs to lie across a line of the grid. */ grid?: number;
      others?: readonly (readonly [number, number])[];
      /** Nearer to their own mark than to any of `others`, with a pointer too. */ nearest?: boolean;
      /** How far their line keeps from the middle of every other mark. */ wide?: number;
      off?: boolean | "hung" | -1 | 1;
    } = {},
  ): Box | null {
    if (variants[0]?.some((l) => l.apart)) o = { ...o, line: false };
    if (!this.words) return null;
    const sizes = variants.map((v) => this.size(v)),
      clean = this.room.place(sizes, to, within, { line: true, ...o, clean: o.close ? "close" : true });
    // Clear of every mark if it can be. A finding asks for more headroom before it covers one, and never covers more than a few faint ones: then it goes under the graph.
    // Among few marks each one is somebody's, and the finding's words never lie over any.
    const spot =
      clean ??
      (o.only || (o.must && !o.loose && !this.last) || (layer === "finding" && this.room.marks <= EACH)
        ? null
        : this.room.place(sizes, to, within, { line: true, ...o, ...(layer === "finding" ? { most: 5 } : {}) }));
    if (!spot) {
      if (o.must) {
        if (this.last) this.below.push(o.say ?? variants[0].map((l) => l.text).join(" "));
        else {
          this.want = STEP;
          this.asks++;
        }
      }
      return null;
    }
    const lines = variants[spot.size]!;
    if (o.line !== false && spot.long > 9) {
      this.line(layer, `M${r1(spot.from[0])} ${r1(spot.from[1])}L${r1(spot.end[0])} ${r1(spot.end[1])}`, "gx-lead");
      // The line itself is held too, so a later label can't be written across it.
      this.room.line(spot.from, spot.end, 1);
    }
    if (o.line === false) return this.write(layer, lines, spot.x, spot.y, "start", { halo: true });
    const [x, anchor] = this.hang(spot, to.x);
    return this.write(layer, lines, x, spot.y, anchor, { halo: true });
  }

  /**
   * A level line has its name at the line itself, over it or under it: on one line of words wherever along it that fits, or else on two. The short
   * bar of an average that ends beside the words is a reason to look further along the line, and none to leave it: its own line is nearer.
   * Only where no part of the line has room do the words stand off it, with a pointer to a part of the line that nothing else stands at. They keep
   * clear of the grid there, whose name they would seem to be. With no place at all the line is named under the graph.
   * With `first`, only a place for one line of words is looked for, and the answer is false when there is none.
   */
  lineName(text: string, pts: [number, number][], within: Box, gap = 5, first = false): boolean {
    if (!this.words || !text || !pts.length) return true;
    const one: Line[] = [{ text }],
      cut = wrap(text, this.m(text, this.tag, "r") - 1, this.tag, "r", this.m),
      two = cut.length === 2 ? cut.map((t): Line => ({ text: t })) : null,
      off = 12,
      y = pts.at(-1)![1],
      edge = this.w - EDGE;
    // Words that end past the line's own end stand clear of a bar they would otherwise touch.
    const wide = { ...within, w: Math.max(within.w, edge - within.x) },
      long: [number, number][] = [...pts, [edge, y]],
      at = (lines: Line[], gap: number, apart: true | number, grid: 0 | 1 | 2, end: "end" | undefined = "end") =>
        this.along("guides", lines, apart === true ? pts : long, apart === true ? within : wide, { gap, end, clean: true, apart, grid });
    if (at(one, gap, true, 2) ?? at(one, off, true, 1, undefined) ?? at(one, gap, 2 * gap, 2) ?? at(one, off, 2 * off, 1)) return true;
    if (first) return false;
    if (two && (at(two, gap, true, 0) ?? at(two, gap, 2 * gap, 0) ?? at(two, off, true, 0) ?? at(two, gap, true, 1))) return true;
    // Among thousands of marks no place is clear of them all, and a name on its line is worth a few faint ones.
    const full = this.room.marks > 900;
    if (full && this.along("guides", one, pts, within, { gap, end: "end" })) return true;
    // The nearest place wins, whichever part of the line its pointer goes to. An end with wide space round it is worth a slightly longer one, and so is an upright one, which can only be followed one way.
    const three = wrap(text, 120, this.tag, "r", this.m).map((t): Line => ({ text: t })),
      forms = two && three.length > 2 ? [one, two, three] : [one, three],
      sizes = forms.map((v) => this.size(v)),
      o = { near: 10, far: 84, grid: 45, upright: true, prefer: [0, -1] as [number, number] },
      half = pts.length >> 1;
    let to = pts[half]!,
      stand: true | "hung" | -1 | 1 = true,
      cost = Infinity;
    const aim = (p: [number, number], i: number, how: true | "hung" | -1 | 1, more: number) => {
        const q = this.room.place(sizes, { x: p[0], y: p[1], r: 2 }, within, { ...o, line: true, clean: true, off: how }),
          c = q ? q.cost + Math.abs(i - half) * 0.1 + more : Infinity;
        if (c < cost) {
          cost = c;
          to = p;
          stand = how;
        }
      },
      some = pts.flatMap((p, i) => ((i - half) % 4 ? [] : [[p, i] as const]));
    // Where more headroom hasn't helped, a long pointer that stands upright and crosses nothing is better than a name under the graph.
    for (const far of this.last ? [84, 200] : [84]) {
      if (cost < Infinity) break;
      o.far = far;
      for (const [p, i] of some)
        if (this.room.open(p[0], p[1], 14)) {
          const wide = this.room.open(p[0], p[1], 24) ? 0 : 15;
          aim(p, i, "hung", wide);
          aim(p, i, true, wide + 15);
        }
      // Other words may stand over the only free part of it. From under it the pointer still goes to nothing else.
      if (cost === Infinity)
        for (const [p, i] of some) for (const how of [-1, 1] as const) if (this.room.open(p[0], p[1], 14, how)) aim(p, i, how, 0);
    }
    // No part of it is both open and within reach of the words: more headroom may help, and a pointer to where a dot stands would name the dot.
    if (cost === Infinity && !full) {
      if (this.last) this.below.push(lineIs(text, "line across"));
      else {
        this.want = STEP;
        this.asks++;
      }
      return true;
    }
    this.callout("guides", forms, { x: to[0], y: to[1], r: 2 }, within, {
      ...o,
      off: stand,
      must: true,
      only: !full,
      say: lineIs(text, "line across"),
    });
    return true;
  }
  /** The best clear place for a few words along a line: over it or under it, wherever there are fewest marks. */
  along(
    layer: Layer,
    lines: Line[],
    pts: [number, number][],
    within: Box,
    o: {
      side?: "over" | "under" | "both";
      gap?: number;
      end?: "start" | "end";
      clean?: boolean;
      /** Never where the words would run on into another level line, and best where no other words stand close by on their row. With a number, the short bar of an average may stand at least that far from them. */ apart?:
        | boolean
        | number;
      /** How free the words are to lie across a line of the grid: 0 never, 1 not beside that line's own number, 2 anywhere, at a cost. */ grid?:
        | 0
        | 1
        | 2;
    } = {},
  ): Box | null {
    if (!this.words) return null;
    const s = this.size(lines),
      gap = o.gap ?? 5;
    let best: Box | null = null,
      cost = Infinity;
    // A line of thousands of readings is tried at some hundreds of them, and only the part of it that a place is over is held against that place.
    const long = pts.length > PLOT_LIMITS.slim,
      step = long ? Math.ceil(pts.length / 300) : 1,
      over = long ? [...pts].sort((a, b) => a[0] - b[0]) : pts,
      from = (x: number): number => {
        let [lo, hi] = [0, over.length];
        while (lo < hi) {
          const mid = (lo + hi) >> 1;
          if (over[mid]![0] > x) hi = mid;
          else lo = mid + 1;
        }
        return lo;
      },
      crosses = (b: Box): boolean => {
        for (let k = long ? from(b.x - 2) : 0; k < over.length; k++) {
          const [px, py] = over[k]!;
          if (px >= b.x + b.w + 2) {
            if (long) return false;
          } else if (px > b.x - 2 && py > b.y - 2 && py < b.y + b.h + 2) return true;
        }
        return false;
      };
    pts.forEach(([x, y], i) => {
      if ((pts.length - 1 - i) % step) return;
      for (const side of o.side === "over" ? [-1] : o.side === "under" ? [1] : [-1, 1])
        for (const ax of [0, 0.5, 1]) {
          const b = { x: x - s.w * ax, y: side < 0 ? y - gap - s.h : y + gap, w: s.w, h: s.h };
          if (b.x < within.x || b.y < within.y || b.x + b.w > within.x + within.w || b.y + b.h > within.y + within.h || !this.room.free(b, 5))
            continue;
          // Clear of the line it names, all the way along the words.
          if (crosses(b)) continue;
          const marks = this.room.under({ x: b.x - 4, y: b.y - 4, w: b.w + 8, h: b.h + 8 });
          if (o.clean && marks && !this.room.clear(b)) continue;
          if (
            (o.apart && this.room.beside(b, undefined, o.apart === true ? undefined : o.apart)) ||
            ((o.grid ?? 2) < 2 && this.room.onGrid(b, o.grid ? 0 : 4, o.grid ? NUMBER : undefined))
          )
            continue;
          const near = this.room.beside(b);
          let c =
            (o.grid !== undefined && this.room.onGrid(b) ? (this.room.onGrid(b, 0, NUMBER) ? 40 : 6) : 0) +
            marks * 9 +
            (marks && o.clean ? CLOSE : 0) +
            (o.end === "end" ? pts.length - i : o.end === "start" ? i : 0) * 0.35 +
            (side > 0 ? 1 : 0) +
            near * 1.5;
          if (o.apart && c < cost) c += this.room.abreast(b) * 0.3;
          if (c < cost) {
            cost = c;
            best = b;
          }
        }
    });
    if (!best) return null;
    const b = best as Box;
    return this.write(layer, lines, b.x, b.y, "start", { halo: true });
  }

  /** Whether these words are written on the picture, on one line or over several. */
  says(words: string): boolean {
    return LAYERS.some((l) =>
      this.parts[l]
        .filter((t) => t.startsWith("<text"))
        .map((t) => t.replace(/<[^>]+>/g, ""))
        .join(" ")
        .toLowerCase()
        .includes(esc(words).toLowerCase()),
    );
  }
  /** `box` fits the drawing, kept in proportion, into a set width and height: the tile and the small preview. */
  svg(at: Step, label: string, box?: { w: number; h: number }): string {
    const last = LAYERS.indexOf(at),
      sizes = [...this.sizes].sort((a, b) => b - a);
    for (const [i, till] of this.tills) this.parts.marks[i] = `<g class="gx-till-${till.for}">${till.put(sizes, till.tone ?? "soft")}</g>`;
    this.tills.clear();
    const body = level(
      [this.parts, this.under, this.parts].flatMap((from, k) =>
        LAYERS.slice(k === 2 ? 1 : 0, k ? LAYERS.length : 1).flatMap((l) => {
          const runs: { step: Step; html: string }[] = [];
          from[l].forEach((html, i) => {
            const step = this.early.get(`${from === this.under ? "under " : ""}${l}${i}`) ?? l;
            if (!html) return;
            if (runs.at(-1)?.step === step) runs.at(-1)!.html += html;
            else runs.push({ step, html });
          });
          return runs.filter((r) => LAYERS.indexOf(r.step) <= last).map((r) => `<g data-layer="${r.step}">${r.html}</g>`);
        }),
      ),
      this.hot,
    );
    const defs = this.defs.filter((d) => body.includes(`#${/ id="([^"]+)"/.exec(d)?.[1]}"`)).join("");
    return `<svg class="gx" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${r1(this.w)} ${r1(this.h)}" width="${r1(box?.w ?? this.w)}" height="${r1(box?.h ?? this.h)}" data-at="${at}" role="img" aria-label="${esc(label)}">${defs ? `<defs>${defs}</defs>` : ""}${body}</svg>`;
  }
}
/**
 * The names and numbers in the steps before the finding, no louder than each other. A name printed bold among plain ones is the finding's, or one of a few it is
 * about, so it carries "gx-hush" and is plain until the finding (css.ts). So does what comes in early for the finding ("gx-late"). Where every name is bold they are headings, and stay as they are.
 */
function level(runs: string[], hot: readonly string[]): string {
  const TEXT = /<text class="(gx-t[^"]*)"([^>]*)>([^<]+)</g,
    kind = (cls: string, text: string) =>
      (hot.includes(text.toLowerCase()) || /^\d+ (?:day|week|month|year|hour|minute|degree)s?$/.test(text)) && !/gx-tk\b/.test(cls)
        ? "name"
        : /gx-mute\b/.test(cls) || (/gx-tk\b/.test(cls) && !/\p{L}{2}/u.test(text))
          ? ""
          : /^[^\p{L}]*\d/u.test(text) || / gx-f\b/.test(cls)
            ? "number"
            : /\p{L}{2}/u.test(text)
              ? "name"
              : "",
    about = (text: string) => hot.some((h) => h.includes(text.toLowerCase()) || text.toLowerCase().startsWith(h));
  /* Pale names that stand by rows, "Year 7" among them. The finding's own is as pale until then. */
  const pale = (cls: string, text: string) => /gx-mute\b/.test(cls) && /gx-nm\b/.test(cls) && !/gx-tk\b/.test(cls) && /\p{L}{2}/u.test(text),
    early = runs
      .filter((r) => /^<g data-layer="(?:marks|groups|guides)">/.test(r))
      .flatMap((r) => [...r.matchAll(TEXT)].map((q) => ({ cls: q[1]!, text: q[3]! }))),
    pales = early.filter((q) => pale(q.cls, q.text)).length,
    /* Names in ordinary ink that stand by rows. */ inks = early.filter(
      (q) => kind(q.cls, q.text) === "name" && /gx-nm\b/.test(q.cls) && !/ gx-b\b/.test(q.cls),
    ).length;
  /* What stands on the picture from the start: a strip's own name, or the number of a place along the bottom, bold among plain ones. */
  runs = runs.map((r) => {
    if (!/^<g data-layer="(?:ground|marks|groups)">/.test(r)) return r;
    const all = [...r.matchAll(TEXT)].map((q) => q[1]!),
      ticks = all.filter((c) => /gx-tk\b/.test(c)),
      thin = ticks.filter((c) => !/ gx-b\b/.test(c));
    return r.replace(TEXT, (whole, cls: string, rest: string, text: string) =>
      / gx-b\b/.test(cls) &&
      text !== "N" &&
      (/gx-tk\b/.test(cls) ? thin.length > ticks.length / 2 : / gx-late\b/.test(cls) && r.startsWith('<g data-layer="ground">'))
        ? `<text class="${cls} gx-hush${/gx-tk\b/.test(cls) && thin.every((c) => /gx-mute\b/.test(c)) ? " gx-dim" : ""}"${rest}>${text}<`
        : whole,
    );
  });
  for (const step of ["marks", "groups", "guides"]) {
    const on = (r: string) => r.startsWith(`<g data-layer="${step}">`),
      all = runs.filter(on).flatMap((r) => [...r.matchAll(TEXT)].map((q) => ({ cls: q[1]!, text: q[3]!, is: kind(q[1]!, q[3]!) }))),
      names = all.filter((q) => q.is === "name"),
      bold = names.filter((q) => / gx-b\b/.test(q.cls) && !/ gx-keep\b/.test(q.cls)),
      plain = names.length - bold.length,
      others = all.filter((q) => q.is === "number" && !/ gx-late\b/.test(q.cls)),
      /* "7 days" beside "28 days": names that begin with a number. */ coded = all.some(
        (q) => !/ gx-[bf]\b/.test(q.cls) && (/gx-nm\b/.test(q.cls) ? /^[^\p{L}]*\d/u : /^\d+(?:\.\d+)? ?\p{L}|^\d+ °/u).test(q.text),
      ),
      few = step === "marks" ? 0 : others.filter((q) => / gx-[bf]\b/.test(q.cls)).length,
      /* Half of them count: the second of two columns is bold in every row. */ heavy =
        others.length > 0 && others.filter((q) => / gx-[bf]\b/.test(q.cls)).length * 2 >= others.length;
    if (!bold.length && !few && !all.some((q) => / gx-late\b/.test(q.cls))) continue;
    runs = runs.map((r) =>
      !on(r)
        ? r
        : r.replace(TEXT, (_, cls: string, rest: string, text: string) => {
            const is = kind(cls, text),
              was = / gx-late\b/.test(cls),
              dim = is === "name" && was && / gx-b\b/.test(cls) && /gx-nm\b/.test(cls) && pales > inks,
              late =
                is === "name" && / gx-b\b/.test(cls)
                  ? !/ gx-keep\b/.test(cls) &&
                    (/^[^\p{L}]*\d/u.test(text)
                      ? coded
                      : dim || (was && inks > 0) || (plain > 0 && (was || bold.length < plain || bold.length === 1 || about(text))))
                  : was || (is === "number" && / gx-[bf]\b/.test(cls) && few < 3 && few < others.length);
            return `<text class="${cls}${late ? ` gx-hush${is === "number" && heavy && / gx-[bf]\b/.test(cls) ? " gx-heavy" : dim ? " gx-dim" : ""}` : ""}"${rest}>${text}<`;
          }),
    );
  }
  return runs.join("");
}
export const LIMITS = PLOT_LIMITS;
