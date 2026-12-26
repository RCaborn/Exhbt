import type { Checked } from "@/components/graphs/draw";
import { counts, drawn, rowsOf, table } from "@/components/graphs/draw/core";
import type { Marks } from "@/components/graphs/draw/look";
import { Graph, type Scene } from "@/components/graphs/draw/scene";
import { mean, median } from "@/components/graphs/draw/scale";
import { number, plural } from "@/components/graphs/draw/text";
import { formOf } from "./forms";
import { inside, list } from "./laid";
import type { Piece, Step } from "./stages";

/** What the lines of a graph's stages are made from (stages-words.ts, stages-forms.ts): its rows, the line that says what a mark is, and what each step of its drawing holds. */
export const STAGE_WORDS = 14,
  STAGE_CHARS = 100;
/** The lines a step could have, best first. The first that is short enough and holds no number but the graph's own is the one it gets. */
export type Lines = readonly unknown[];
export type Says = Partial<Record<Step, Lines>>;
/** A label as it stands on the picture, its lines put together again. `big` is the one printed largest. */
export type Label = { text: string; lines: string[]; big: boolean; x: number; y: number };
/** One thing drawn strong, as a press on it says: its name or its number, and what stands under that. */
export type Bold = { title: string; rows: string[] };

const plain = (t: string): string =>
  t
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&amp;/g, "&");
/** The labels a step brings, each with its lines joined: a name on two lines is one name, and a number over its words is one label with them. */
export function labelsOf(ps: readonly Piece[]): Label[] {
  const out: (Label & { size: number; end: string; loud: boolean })[] = [];
  for (const p of ps) {
    if (p.tag !== "text" || !p.text?.trim()) continue;
    const at = (k: string) => new RegExp(` ${k}="([^"]*)"`).exec(p.html)?.[1] ?? "",
      x = Number(at("x")),
      y = Number(at("y")),
      size = Number(at("font-size")),
      end = at("text-anchor"),
      loud = /\bgx-b\b/.test(p.cls),
      was = out.at(-1),
      t = plain(p.text).trim();
    if (
      was &&
      !(loud && !was.loud && !was.big) &&
      Math.abs(was.x - x) < 0.6 &&
      was.end === end &&
      y - was.y > 6 &&
      y - was.y < Math.max(size, was.size) * 1.45
    ) {
      was.text += ` ${t}`;
      was.lines.push(t);
      was.y = y;
      was.size = size;
      was.loud = loud;
      was.big ||= size > 20;
    } else out.push({ text: t, lines: [t], big: size > 20, x, y, size, end, loud });
  }
  return out.map(({ text, lines, big, x, y }) => ({ text, lines, big, x, y }));
}
/** A label that is a number: "4.4", "−£8,100", "33%", "12 min". */
export const isNumber = (t: string): boolean => /^[+−~<>≥≤-]?[£$€]?[+−-]?\d[\d.,]*(?:\s?[%°×k]|\s\S{1,8}(?:\/\S{1,5})?)?$/.test(t);

export class Told {
  readonly r;
  readonly G: Graph;
  readonly n: number;
  /** The line under the title at its longest, a sentence at a time: what one mark is, how many there are, and what the lines are. */
  readonly count: string[];
  /** The title code would give it: the finding, in its own numbers. "" for the eleven older kinds. */
  readonly own: string;
  /** What its kind offers to say about it, each with a name and a number. */
  readonly offers: readonly { key: string; value: number; unit?: string }[];
  /** What the drawing itself says of its lines: "Lines join the averages". */
  readonly said: string[];
  private readonly by: Record<Step, Label[]>;
  private dark?: Bold[];
  /** Numbers a line works out from the rows itself, such as how many of them are bold. */
  readonly sure: string[] = [];
  constructor(
    readonly g: Checked,
    readonly steps: Record<Step, Piece[]>,
    readonly scene: Scene,
    readonly marks: Marks,
    /** The steps that bring something at every width the graph is drawn at. */ readonly on: readonly Step[] = [
      "marks",
      "groups",
      "guides",
      "finding",
    ],
  ) {
    this.r = g.recipe;
    this.G = new Graph(g.recipe, rowsOf(g));
    this.n = drawn(g);
    const f = formOf(g.recipe.form);
    this.count = sentences(counts(g, this.n, false, true, marks));
    this.own = f ? this.G.words(f.own(this.G)) : "";
    this.offers = f ? f.facts(this.G) : [];
    this.said = [...scene.said, ...scene.keep, ...scene.asides];
    this.by = Object.fromEntries(Object.entries(steps).map(([k, p]) => [k, labelsOf(p)])) as Record<Step, Label[]>;
  }
  /** The labels that come in with a step. */
  at(s: Step): Label[] {
    return this.by[s] ?? [];
  }
  texts(s: Step): string[] {
    return this.at(s).map((l) => l.text);
  }
  /** Every line of them on its own. */
  raw(s: Step): string[] {
    return this.at(s).flatMap((l) => l.lines);
  }
  numbers(s: Step): string[] {
    return this.raw(s).filter(isNumber);
  }
  has(s: Step, cls: RegExp): boolean {
    return this.steps[s].some((p) => cls.test(p.cls));
  }
  /** The names a step prints in bold, one line each. */
  loud(s: Step): string[] {
    return this.steps[s].filter((p) => p.tag === "text" && /\bgx-b\b/.test(p.cls) && p.text).map((p) => plain(p.text!));
  }
  /** The sentence of the count line that speaks of this, without its full stop. */
  of(re: RegExp): string {
    return (this.count.find((t) => re.test(t)) ?? "").replace(/\.$/, "");
  }
  /** What the drawing says of its own lines. */
  lines(re: RegExp): string {
    return (this.said.find((t) => re.test(t)) ?? "").replace(/\.$/, "");
  }
  /** What is drawn strong, each thing once, by its own words when pressed. */
  bold(): Bold[] {
    if (this.dark) return this.dark;
    const h = this.scene.hits,
      out = new Map<string, Bold>();
    h.shade.forEach((q, i) => {
      if (q !== "strong") return;
      const t = h.read(i);
      if (t.title && !out.has(t.title)) out.set(t.title, { title: plain(t.title), rows: t.rows.map((w) => plain(w.text)) });
    });
    return (this.dark = [...out.values()]);
  }
  private presses?: { strong: boolean; says: Set<string> }[];
  /** Whether any mark that goes by this name is drawn strong, or null where a press on the marks never says it. */
  isBold(name: string): boolean | null {
    const h = this.scene.hits;
    this.presses ??= h.shade.map((q, i) => {
      const t = h.read(i);
      return {
        strong: q === "strong",
        says: new Set([t.title, ...t.rows.map((w) => w.text)].flatMap((w) => [plain(w), ...plain(w).split(/, |: /)]).map((w) => w.toLowerCase())),
      };
    });
    const on = this.presses.filter((p) => p.says.has(name.toLowerCase()));
    return on.length ? on.some((p) => p.strong) : null;
  }
  /** The names of a column that are drawn strong. The marks say so themselves where a press names them; where none does, the recipe does. */
  boldIn(part?: string): string[] {
    const l = this.levels(part).map((q) => q.name),
      sure = l.filter((t) => this.isBold(t)),
      open = l.filter((t) => this.isBold(t) === null),
      want = (this.r.strongs ?? (this.r.strong ? [this.r.strong] : [])).map((t) => this.G.called(t, part).toLowerCase());
    return sure.length === l.length && l.length > 1
      ? []
      : [...sure, ...(open.length === l.length ? open.filter((t) => want.includes(t.toLowerCase())) : [])];
  }
  /** How the line a step rules across the picture looks, in a look that dashes it and in one that doesn't: "The upright line", "The dotted lines". */
  rule(s: Step, few = false): string {
    const l = this.steps[s].filter((p) => p.tag === "path" && /\bgx-(?:guide|gap|dots|mean)\b/.test(p.cls)),
      d = l.map((p) => / d="([^"]*)"/.exec(p.html)?.[1] ?? ""),
      n = d.join("").match(/M/g)?.length ?? 0,
      way = d.every((t) => /^(?:M[\d. -]+V[\d.-]+)+$/.test(t)) ? "upright" : "",
      flat = d.every((t) => /^(?:M[\d. -]+[Hh][\d.-]+)+$/.test(t)),
      made = l.length && l.every((p) => /gx-dots/.test(p.cls)) ? "dotted" : l.length && l.every((p) => /gx-gap/.test(p.cls)) ? "dashed" : "";
    return `The ${made || way ? `${made || way} ` : ""}line${n > 1 && !few ? "s" : ""}${flat && !made ? " across" : ""}`;
  }
  set<T>(k: string): T | undefined {
    return this.r.set?.[k] as T | undefined;
  }
  /** Whether a press on any mark says something like this. */
  says(re: RegExp): string[] {
    const h = this.scene.hits,
      out = new Set<string>();
    h.shade.forEach((_, i) => {
      const t = h.read(i);
      for (const q of [t.title, ...t.rows.map((w) => w.text)]) if (re.test(q)) out.add(plain(q));
    });
    return [...out];
  }
  /** Names in the order the picture has them at a step: from the left, and from the top. */
  asSeen(names: readonly string[], s: Step): string[] {
    const at = (n: string) => this.at(s).find((l) => l.text.toLowerCase().startsWith(n.toLowerCase()));
    return names.every(at) ? [...names].sort((a, b) => (Math.abs(at(a)!.y - at(b)!.y) > 6 ? at(a)!.y - at(b)!.y : at(a)!.x - at(b)!.x)) : [...names];
  }
  /** Two numbers of one measure as they stand on the picture. One that isn't printed there is given no more figures than one that is. */
  even(l: readonly string[]): string[] {
    const v = (t: string) => Number(t.replace(/−/g, "-").replace(/[^\d.-]/g, "")),
      dp = (t: string) => /\.(\d+)/.exec(t)?.[1]!.length ?? 0,
      on = (["finding", "guides", "groups", "marks"] as const).flatMap((s) => this.numbers(s)),
      print = l.map((t) => on.find((q) => v(q) === v(t))),
      least = Math.min(...print.flatMap((t) => (t ? [dp(t)] : [])), ...l.map(dp));
    return l.map((t, i) => {
      const n = print[i] ? /[\d,]+(?:\.\d+)?/.exec(print[i]!)![0] : number(Math.abs(v(t)), least);
      return t.replace(/[\d,]+(?:\.\d+)?/, n);
    });
  }
  /** A line with its numbers as the picture prints them: 7.66 where the line has 7.7 of it. */
  printed(t: string): string {
    const on = (["finding", "guides", "groups", "marks"] as const).flatMap((s) => this.numbers(s)).map((q) => /[\d,]+(?:\.\d+)?/.exec(q)![0]);
    return t.replace(/\d[\d,]*\.\d+/g, (m) => {
      const d = m.split(".")[1]!.length;
      return on.includes(m)
        ? m
        : (on.find((q) => (q.split(".")[1]?.length ?? 0) > d && Number(q.replace(/,/g, "")).toFixed(d) === m.replace(/,/g, "")) ?? m);
    });
  }
  /** The names in use in a column, with how many rows each has, in the order the page gives them. */
  levels(part?: string): { name: string; k: number; n: number; rows: number[] }[] {
    const c = this.G.col(part);
    return (c?.levels ?? []).flatMap((l, k) => {
      const rows = (c!.v ?? []).flatMap((v, i) => (v === k ? [i] : []));
      return rows.length ? [{ name: this.G.called(l, part), k, n: rows.length, rows }] : [];
    });
  }
  /** The middle of some rows of a measure, as the picture prints it. */
  middle(part: string, rows: readonly number[], how: "mean" | "median" = this.centre(), more = 0): string {
    const v = this.G.val(part),
      real = rows.flatMap((i) => (v[i] === null || v[i] === undefined ? [] : [v[i]!]));
    if (!real.length) return "";
    const m = (how === "mean" ? mean : median)(real),
      said = (["finding", "guides", "groups", "marks"] as const)
        .flatMap((s) => this.numbers(s))
        .find((t) => {
          const q = Number(t.replace(/−/g, "-").replace(/[^\d.-]/g, "")),
            dp = /\.(\d+)/.exec(t)?.[1]!.length ?? 0;
          return dp >= 1 && Math.abs(q - m) <= 0.5 * 10 ** -dp + 1e-9;
        });
    return said ?? this.unit(part, m, more);
  }
  unit(part: string, v: number, more = 0): string {
    const c = this.G.col(part),
      dp = (this.set<number>("dp") ?? c?.dp ?? 0) + more;
    return withU(number(v, dp), c?.unit);
  }
  centre(): "mean" | "median" {
    return this.r.centre ?? "median";
  }
  /** What a row is, for more than one of them: "fabrics". */
  many(n = 2): string {
    const r = this.r.names;
    return !r.row ? "" : n === 1 ? r.row : (r.rows ?? plural(r.row, n));
  }
  /** A name as it stands in the middle of a line. */
  in(t: string): string {
    return inside(t, `${this.r.title} ${this.r.tested ?? ""} ${this.r.note ?? ""}`);
  }
  /** Two or more names in the middle of a line, all in small letters or all as they are. */
  ins(l: readonly string[]): string[] {
    const low = l.map((t) => this.in(t));
    return low.every((t, i) => t !== l[i] || !/^\p{Lu}\p{Ll}/u.test(t)) ? low : [...l];
  }
  /** What a column is called, in the middle of a line: "distance from window". */
  what(part?: string): string {
    const t = this.G.name(part)
      .replace(/,(?!\d).*$/, "")
      .trim();
    return PROPER.test(t) ? t : low(t);
  }
  /** Rows left out, in a few words: "10 left out, as the write-up says." */
  left(): string {
    for (const t of this.r.notes ?? []) {
      const all = this.G.words(t).replace(/[.\s]+$/, ""),
        m = /^(\d[\d,]*) of [\d,]+ [^,.:]+ left out(, as the write-up says)?/.exec(all),
        one = /^\S+ not shown: ([^,]+)$/.exec(all);
      if (m) return `${m[1]} left out${m[2] ?? ""}.`;
      if (one) return `${one[1]} isn't shown.`;
      if (/\bleft out\b|\b(?:isn['’]t|aren['’]t) drawn\b/i.test(all)) return `${all}.`;
    }
    return "";
  }
  /** The limit a level line stands for, for the middle of a line: "the guideline lower depth, 50 mm". */
  limit(): string {
    const d = this.r.guide,
      t = d ? this.G.limit() : "";
    if (!d || !t) return "";
    // A name that is no plain thing to have a "the" before it is said as it stands on the picture: marks “Quiet enough to record”, 35.
    const v = d.kind === "level" ? this.G.value(d.at)?.text : undefined,
      /* "Level for electric light 2%" */ bare =
        v && t.endsWith(` ${v}`) && /\p{L}$/u.test(t.slice(0, -v.length - 1)) ? t.slice(0, -v.length - 1) : "";
    if (bare) return `the ${low(bare)}, ${v}`;
    const at = v ? t.indexOf(v) : -1,
      cut =
        at > 0 && !(d.name ?? "").includes(v!)
          ? t
              .slice(0, at)
              .replace(/\S*$/, "")
              .replace(/[\s,]+$/, "")
          : "",
      name = cut || t,
      own = /^(?:the|a|an|my|our|his|her|their)\s/i.test(name) || /^[\d£$€<>−+-]/.test(name),
      said = COMMON.test(name) ? low(name) : name,
      after = cut ? t.slice(cut.length).replace(/^[\s,]+/, "") : "",
      u = after
        ? v && / \p{L}{3}/u.test(v) && after.startsWith(v)
          ? v
          : (new RegExp(`^\\S*(?: (?:${(this.G.col(this.r.y[0])?.unit ?? "~").replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})(?![A-Za-z]))?`).exec(
              after,
            )?.[0] ?? after)
        : "";
    const odd = !own && said === name && /^\p{Lu}\p{Ll}/u.test(name) && !PROPER.test(name) && name === (d.name ?? "").slice(0, name.length);
    return `${own ? (/^\p{Lu}\p{Ll}/u.test(name) ? low(name) : name) : odd ? `“${name}”` : `the ${said}`}${u ? `, ${u.replace(/,$/, "")}` : ""}`;
  }
}
/** Words a limit's name can start with that are nobody's name, so they lose their capital in the middle of a line. */
const COMMON =
    /^(?:accepted|agreed|allowed|average|budget|ceiling|change|coin|cut-off|deadline|design|expected|formula|goal|guide|guideline|half|highest|launch|legal|level|limit|line|lower|lowest|maximum|mean|median|middle|minimum|national|new|normal|official|opening|overall|pass|planned|posters?|recommended|reference|required|rule|safe|safety|specified|standard|start|strike|target|test|theory|threshold|tolerance|tutor|typical|upper|usual|warning|word|zero)(?:['’]s)?\b/i,
  /** And a heading that is somebody's or somewhere's. */ PROPER =
    /^(?:english|french|german|spanish|welsh|scottish|irish|british|european|american|african|asian|chinese|indian|italian|latin|greek|roman|victorian|london|monday|tuesday|wednesday|thursday|friday|saturday|sunday|january|february|march|april|may|june|july|august|september|october|november|december|likert|celsius|instagram|tiktok|google|facebook)\b/i;
const low = (t: string): string => (/^\p{Lu}\p{Ll}/u.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t);
export const withU = (t: string, u?: string): string =>
  !u
    ? t
    : /^[£$€]$/.test(u)
      ? t.startsWith("−")
        ? `−${u}${t.slice(1)}`
        : `${u}${t}`
      : /^[%°×]/.test(u)
        ? `${t}${u.startsWith("°") && u.length > 1 ? ` ${u}` : u}`
        : `${t} ${u}`;
export const sentences = (t: string): string[] => t.split(/(?<=[.!?])\s+(?=[\p{Lu}\d“"£$])/u).filter(Boolean);
export const all = (l: readonly string[]): string => list([...l]);
export const end = (t: string): string => (t ? `${t.replace(/[.\s]+$/, "")}.` : "");
export const size = (t: string): number =>
  t
    .trim()
    .split(/\s+/)
    .filter((w) => /[\p{L}\d]/u.test(w)).length;

const digits = (t: string): string[] => (t.match(/\d[\d,]*(?:\.\d+)?/g) ?? []).map((w) => w.replace(/,/g, ""));
/** Every number the graph can answer for: its rows and what they add up to, as its own hidden table and its own lines say them, and what it was told. */
export function known(w: Told): Set<string> {
  const { g, r, G } = w,
    texts = [
      table(g).replace(/<[^>]+>/g, " "),
      counts(g, w.n, false, true, w.marks),
      w.own,
      G.words(r.title),
      ...(r.notes ?? []),
      r.note ?? "",
      r.tested ?? "",
      r.only ?? "",
      r.holds ?? "",
      ...Object.values(r.names),
      ...[...r.facts, ...r.stated].map((f) => f.text),
      G.limit(),
      JSON.stringify(r.set ?? {}),
      ...(["marks", "groups", "guides", "finding"] as const).flatMap((s) => w.texts(s)),
      ...w.said,
      ...w.sure,
      ...rowsOf(g).cols.flatMap((c) => [String(c.levels?.length ?? ""), ...(c.levels ?? [])]),
      ...rowsOf(g).cols.flatMap((c) => w.levels(c.name).map((l) => String(l.n))),
      String(w.n),
      String(w.bold().length),
      String(rowsOf(g).rows),
    ];
  const out = new Set(texts.flatMap(digits));
  for (const c of rowsOf(g).cols)
    if (!c.levels) for (const v of w.G.val(c.name)) if (v !== null) digits(number(Math.abs(v), c.dp ?? 0)).forEach((q) => out.add(q));
  return out;
}
/** Whether a line may stand under a stage: short, whole, and with no number in it that the graph can't answer for. */
export function fits(t: string, numbers: Set<string>): boolean {
  const n = size(t);
  return (
    n > 1 &&
    n <= STAGE_WORDS &&
    t.length <= STAGE_CHARS &&
    /[.”]$/.test(t) &&
    !/undefined|NaN|null|\{|\}|\s,|\s\.|\.\.|,,/.test(t) &&
    (t.match(/\d[\d,]*(?:\.\d+)?/g) ?? []).every((w) => numbers.has(w.replace(/,/g, "")))
  );
}

/** Whether a line that says "dashed" or "dotted" has such a line to speak of. Most looks draw a limit as one fine stroke. */
export const drawnSo = (line: string, cls: string): boolean =>
  (!/\bdashed\b/i.test(line) || /\bgx-gap\b|dasharray/.test(cls)) && (!/\bdotted\b/i.test(line) || /\bgx-dots\b/.test(cls));
