import { number, sized, unit as withUnit } from "@/components/graphs/draw/text";
import { afterNumber, measured } from "./measure";
import { isUnit, normaliseUnit, squash } from "./num";
import type { Cell, Copied } from "./plan";
import type { PlotData, Recipe } from "./recipe";
import { sortOf } from "./said";
import { wordsOf } from "./alike";

/**
 * The copied rows laid out as the columns a graph is drawn from, and the recipe without its words. What is drawn is
 * the rows, all of them and nothing else, and each number prints the way the source writes it.
 */
export type Column = PlotData["cols"][number];
/** A cell of the copied rows. For shares, `j` -1 is the share itself. */
export type Spot = { i: number; j: number };
export type Laid = {
  recipe: Recipe;
  data: PlotData;
  /** The slice that is one cell, in the grammar of Fact.where. `alone` picks between the two columns of a pair as well. */
  where: (s: Spot, alone?: boolean) => string;
  /** The column a cell is in. */
  col: (j: number) => string;
  by: string;
};
export const cap = (t: string): string => (/^p\s?[=<>\u2264\u2265]/.test(t) ? t : t.charAt(0).toUpperCase() + t.slice(1));
export const low = (t: string): string => (/^[A-Z][a-z]/.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t);
const EVERYDAY =
    /^(?:before|after|with|without|first|second|third|last|final|old|new|start|end|pre|post|control|baseline|yes|none|all|other|boys?|girls?|men|women|males?|females?|mornings?|afternoons?|evenings?|days?|weeks?|months?|years?|terms?|rounds?|runs?|under|over|less|more|both|rested|spring|summer|autumn|winter|school|half|big|small|hot|cold|warm|wet|dry|left|right|top|bottom|standard|average|mean|median|total|number|count|share|people|students|pupils)\b/i,
  DATED =
    /^(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?|(?:mon|tues?|wed(?:nes)?|thu(?:rs)?|fri|sat(?:ur)?|sun)(?:day)?)\b/i;
/** A name in the middle of a line: "before", and "January" and "Kingston" as they are. A word the write-up has in small letters is an everyday one. */
export function inside(t: string, text = ""): string {
  const w = /^[A-Z][a-z]+/.exec(t)?.[0];
  return !w || DATED.test(t) || (!EVERYDAY.test(t) && !new RegExp(`(?<![A-Za-z])${w.toLowerCase()}(?![A-Za-z])`).test(text)) ? t : low(t);
}
/** Names that hold a comma or an "and" of their own go in quotation marks, so a list of them can be told apart. */
export const marked = (l: string[]): string[] => (l.some((n) => /,\s|\sand\s/.test(n)) ? l.map((n) => `\u201c${n}\u201d`) : l);
export const list = (l: string[]): string => (l.length > 1 ? `${l.slice(0, -1).join(", ")} and ${l.at(-1)}` : (l[0] ?? ""));

/* ---------------- how a number prints ---------------- */

const CLOCK = /\d+:\d\d(?::\d\d)?(?:\.\d{1,3})?/,
  POWER = /^([\d.,]+)\s?(?:[eE]([-+]?)0*(\d+)|[×x*]\s?10\s?\^?\s?([-\u2212\u207b]?)([\d\u2070\u00b9\u00b2\u00b3\u2074-\u2079]+))$/,
  HIGH = "\u2070\u00b9\u00b2\u00b3\u2074\u2075\u2076\u2077\u2078\u2079";
/** "6m 12s" and "5 hours 12 minutes" print as they were typed. */
const SPOKEN = /^\d{1,3}\s?(?:h|m)[a-z]{0,6}\s?\d{1,2}(?:\.\d+)?\s?(?:(?:m|s)[a-z]{0,6})?(?:\s?\d{1,2}(?:\.\d+)?\s?s[a-z]{0,6})?$/i;
/** The number alone: no sign, no brackets, no bound, no word about how sure it is, and not the column's own unit. */
function bareText(c: Cell, unit?: string): string {
  let t = squash(c.text)
    .replace(/[()\u2212+<>~\u2264\u2265]/g, "")
    .replace(/^-/, "")
    .trim();
  if (unit) t = t.replace(unit, "").trim();
  return t.replace(/^\u00b1|\s*(?:approx\.?|about|est\.?|\*+)$/i, "").trim();
}
/** "7.5E-07" and "7.5 x 10^-7" are 7.5 × 10⁻⁷. */
function powerOf(t: string): string | null {
  const m = POWER.exec(t);
  if (!m) return null;
  const digits = [...(m[3] ?? m[5]!)].map((d) => (HIGH.includes(d) ? d : HIGH[Number(d)]!)).join("");
  return `${m[1]} × 10${m[2] === "-" || m[4] ? "\u207b" : ""}${digits}`;
}
/** Units that belong to another size of the same thing: pence beside pounds, thousands beside pounds. */
const otherSize = (c: Cell, unit?: string): boolean => {
  if (!unit || sized(unit) || CLOCK.test(c.text)) return false;
  const t = bareText(c, unit);
  return /[A-Za-z£$€%°]/.test(t) && !powerOf(t);
};
/** How a cell prints where that isn't what its column would print: "600+", "<0.1", "7:42", "39p", "3.0" in a column of hundredths. With no `dp`, how it prints in any case. */
export function sayOf(c: Cell, dp: number | null, unit?: string, whole = false): string {
  const clock = CLOCK.exec(c.text)?.[0],
    other = otherSize(c, unit),
    power = powerOf(bareText(c, unit)),
    minus = c.v < 0 ? "\u2212" : "",
    b = c.bound ?? "";
  const typed = SPOKEN.test(c.text.trim()) ? squash(c.text) : sized(unit) ? squash(c.text).replace(/^[-\u2212]/, "") : "";
  if (typed) return dp !== null && typed === withUnit(number(c.v, dp), unit) ? "" : `${minus}${typed}`;
  let t = clock ?? power ?? (other ? bareText(c) : number(Math.abs(c.v), c.dp));
  if (whole && unit && !other && !clock) t = withUnit(t, unit);
  // A sign that stands before the number would come after the "<": "<£5".
  if (b && b !== "+" && unit && /^[£$€]/.test(unit) && !t.includes(unit)) t = withUnit(t, unit);
  t = b === "+" ? `${minus}${t}+` : `${minus}${b}${t}`;
  return dp !== null && t === number(c.v, dp) ? "" : t;
}
/** A cell in full, as a sentence prints it: "£447.83", "48.8 MPa", "600+". */
export function printed(c: Cell, unit?: string): string {
  const t = sayOf(c, null, unit);
  return unit && !sized(unit) && !otherSize(c, unit) && !t.includes(unit) ? withUnit(t, unit) : t;
}
/** A stored value is a whole number, except where the decimals drawn can't hold it: 8:49 is 8.8167 minutes. */
const whole = (x: number): number => {
  const r = Math.round(x);
  return Math.abs(r - x) < 1e-6 * Math.max(1, Math.abs(x)) ? r : Number(x.toPrecision(12));
};
function column(name: string, cells: (Cell | null)[], unit?: string): Column {
  const one = cells.find((c) => c)?.out,
    mixed = cells.some((c) => c && otherSize(c, unit)),
    dp = Math.min(6, Math.max(0, ...cells.map((c) => c?.dp ?? 0))),
    say = cells.map((c) => (c ? sayOf(c, dp, unit, mixed) : ""));
  return {
    name,
    type: "number",
    dp,
    ...(unit && !mixed ? { unit } : {}),
    v: cells.map((c) => (c ? whole(c.v * 10 ** dp) : null)),
    ...(say.some(Boolean) ? { say } : {}),
    ...(cells.some((c) => c?.typed) ? { typed: cells.map((c) => c?.typed ?? "") } : {}),
    ...(one && cells.every((c) => !c || c.out)
      ? {
          out: {
            kind: one.kind,
            ...(one.conf ? { conf: one.conf } : {}),
            below: cells.map((c) => c?.out?.below ?? null),
            above: cells.map((c) => c?.out?.above ?? null),
          },
        }
      : {}),
  };
}

/* ---------------- the columns of each kind ---------------- */

/** Names a slice can be written with: all different, none a word the recipe keeps for itself, none that a value is called too, and none that a value might hold after "and". */
function callable(want: string[], values: string[]): string[] {
  const out: string[] = [],
    held = values.map((v) => v.toLowerCase());
  for (const w of want) {
    const base = squash(w).replace(/[=<>!]+/g, " ") || "Value";
    let n = /^(?:row|rows|scale|lead)$/.test(base) ? cap(base) : base;
    for (
      let k = 2;
      out.some((o) => o.toLowerCase() === n.toLowerCase()) || held.some((v) => v === n.toLowerCase() || v.includes(` and ${n.toLowerCase()}`));
      k++
    )
      n = `${base} (${k})`;
    out.push(n);
  }
  return out;
}
/** "Pupils who gave no answer in six lessons": the measure's own words, where they say what is counted and of whom. Nothing where they don't, and the drawing puts the two names side by side. */
function counted(p: Copied): string {
  const M = squash(p.measure),
    cut = /^(.+?),?\s+out of\s+(.+)$/i.exec(M),
    first = (cut?.[1] ?? M)
      .replace(/,\s*(?:count|number|total|per ?cent(?:age)?|%|share|by\b.*|in each\b.*)$/i, "")
      .replace(/,\s*(?:count|number|total|per ?cent(?:age)?|%|share|by\b.*)$/i, "")
      .trim(),
    stems = (t: string) =>
      wordsOf(t)
        .filter((w) => !w.small && w.n === undefined && w.w.length > 3)
        .map((w) => w.w.replace(/(?<!s)s$/, "")),
    mine = stems(first),
    [a, b] = p.across.map((x) => x.name.toLowerCase());
  return mine.length > 1 &&
    first.length <= 70 &&
    !(b ?? "").includes(a ?? "") &&
    [...stems(cut?.[2] ?? ""), ...stems(b ?? "")].some((w) => mine.includes(w))
    ? cap(first)
    : "";
}
const LENGTH = /^(\d{1,3}):([0-5]\d)(?::([0-5]\d))?(\.\d{1,3})?$/,
  OCLOCK = /\bo'?clock\b|\btime of (?:day|night)|\b(?:sun|moon)(?:rise|set)\b|\b(?:bed|wak\w*|arriv\w*|start|finish) ?time/i;
/** What the scale counts in, as a reader says it: 13:08 is minutes and seconds, 7:42 with an hour in it hours and minutes, and 22:41 a time of day. */
export function tailSaid(p: Copied): string | undefined {
  const c = p.rows.flatMap((r) => r.cells.flatMap((q) => (q ? [q.text.trim()] : [])));
  /* "5h 12m" at every number says what it is in. A line has a scale beside it, and that has to say. */ if (
    p.tail &&
    c.length &&
    (p.kind === "dots" || p.kind === "pairs" || p.kind === "sides") &&
    c.every((t) => SPOKEN.test(t))
  )
    return undefined;
  if (!p.tail || !c.length || !c.every((t) => LENGTH.test(t))) return p.tail;
  /* "Finish time" over 1:39:05 is how long the race took: a clock shows no seconds. */ return OCLOCK.test(p.measure) &&
    !c.some((t) => LENGTH.exec(t)![3])
    ? "24-hour clock"
    : c.some((t) => LENGTH.exec(t)![3])
      ? "hours, minutes and seconds"
      : p.tail === "hours"
        ? "hours and minutes"
        : "minutes and seconds";
}
/** "07:20.4" for a row of seven minutes reads as a time of day: a length loses its leading nought. A time of day keeps it. */
export function lengthText(p: Copied, text: string): string {
  return p.tail && tailSaid(p) !== p.tail && tailSaid(p) !== "24-hour clock" ? text.replace(/^0(?=\d:)/, "") : text;
}
/** "13:08" in a sentence could be a time of day, so a length is said out there: "13 min 8 s". Empty for anything else. */
export function lengthSaid(p: Copied, text: string): string {
  const m = LENGTH.exec(text.trim()),
    unit = tailSaid(p);
  if (!m || !unit || unit === p.tail || unit === "24-hour clock") return "";
  const long = unit.startsWith("hours"),
    part = [m[1], m[2], m[3]].map((q) => Number(q ?? 0)),
    u = long ? ["h", "min", "s"] : ["min", "s"],
    last = m[3] !== undefined ? 2 : 1;
  return (
    u.flatMap((w, k) => (part[k] || (k === last && m[4]) ? [`${part[k]}${k === last ? (m[4] ?? "") : ""}\u00a0${w}`] : [])).join("\u00a0") ||
    `0\u00a0${u.at(-1)}`
  );
}
const MORE =
    /\b(?:more|most|greater|greatest|higher|highest|larger|largest|bigger|biggest|stronger|strongest|further|hotter|hottest)\b|\b(?:gave|giving|gives|given) (?:out|off)\b|\breleased?\b|\b(?:rose|risen|ris(?:es?|ing)|gr[eo]w(?:s|n|ing)?|increas\w*|climb\w*|w(?:ent|as) up)\b/i,
  LESS =
    /\b(?:less|least|lower|lowest|smaller|smallest|fewer|fewest|weaker|fell|fall|falls|falling|drop\w*|shrank|cold\w*|cool\w*|froze|frozen|nearer|closer)\b/i;
/** Where below nothing is truly lower, or poorer: degrees, depths and money. */
const BELOW =
    /\b(?:temperature|temp|depth|height|elevation|altitude|profit|loss|balance|total|net|money|cash|cost|takings|change|difference|score)\b|\u00b0|[\u00a3$\u20ac]/i,
  first = (r: RegExp, t: string): number => {
    const k = t.search(r);
    return k < 0 ? Infinity : k;
  };
/** Every number is below nothing, and the title says there was more of it further down: \u22121,511 kJ/mol is more heat given out than \u2212399. Its scale has the biggest minus at the top, so that more goes up as the title says. */
export function moreBelow(p: Copied): boolean {
  if (
    p.kind !== "lines" ||
    p.across.length < 3 ||
    !(first(MORE, p.title) < first(LESS, p.title)) ||
    BELOW.test(`${p.measure} ${p.unit ?? p.tail ?? ""}`) ||
    !p.rows.every((r) => r.cells.every((c) => !c || c.v < 0))
  )
    return false;
  const led = p.rows.filter((r) => p.strong.includes(r.name));
  return (led.length ? led : p.rows).every((r) => {
    const v = r.cells.flatMap((c) => (c ? [c.v] : []));
    return v.length > 1 && v.at(-1)! < v[0]!;
  });
}
export function laid(p: Copied): Laid {
  const l = built(p);
  for (const c of l.data.cols) if (c.say) c.say = c.say.map((t) => (t ? lengthText(p, t) : t));
  return l;
}
/** The unit a part or a whole says it is in: "Spent (£)" is £. "Under 7 hours" counts people and says none. */
const amountIn = (head = ""): string | undefined => {
  const u = /(?:[([]\s*|,\s+)(?:in )?([^()[\],]{1,12}?)\s*[)\]]?$/.exec(head)?.[1] ?? "";
  return isUnit(u) && normaliseUnit(u) !== "%" ? normaliseUnit(u) : undefined;
};
/** What the numbers count, where the measure's own words say: "Pupils by answers given", "Number of books". One of them, and more than one. */
export function thingsIn(measure: string): [string, string] | null {
  const w =
    /^(?:(?:the )?(?:number|count|total) of )?((?:[a-z-]+ )?(?:[a-z]+s|people|children|men|women))(?=$|,| \(| (?:by|who|that|which|in|with|at|per|giving|given|from|on|for|out|each|taken|sent|sold|read|made|[a-z]{2,}ed)\b)/i
      .exec(squash(measure))?.[1]
      ?.toLowerCase();
  if (
    !w ||
    /\b(?:shares?|hours?|minutes?|seconds?|marks|points|scores?|pounds|costs?|percentages?|litres?|metres?|results?|sales|earnings|its?|this|always|news|class|less)$/.test(
      w,
    )
  )
    return null;
  const one: Record<string, string> = { people: "person", children: "child", men: "man", women: "woman", species: "species", series: "series" },
    last = w.split(" ").at(-1)!,
    s = one[last] ?? (/ies$/.test(last) ? last.replace(/ies$/, "y") : /(?:ch|sh|x|ss)es$/.test(last) ? last.slice(0, -2) : last.slice(0, -1));
  return [w.replace(/\S+$/, s), w];
}
/** The parts a whole is told by: those the answer picked, else those its title names, else the largest of them. */
export function leadOf(p: Copied): string[] {
  const here = p.across.map((a) => a.name),
    given = [...(p.lead ?? []), ...p.strong].filter((n) => here.includes(n));
  if (given.length) return [...new Set(p.lead?.some((n) => here.includes(n)) ? p.lead.filter((n) => here.includes(n)) : given)].slice(0, 8);
  const told = here.filter((n) => new RegExp(`(?<![A-Za-z0-9])${n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![A-Za-z0-9])`, "i").test(p.title));
  if (told.length && told.length < here.length) return told.slice(0, 8);
  // "Cut silent pupils from 11 to 1": the part whose own numbers the title gives.
  const said = here.map(
      (_, j) =>
        p.rows.filter((r) => {
          const c = r.cells[j];
          return !!c && new RegExp(`(?<![\\d.,])${String(c.v).replace(".", "\\.")}(?![\\d]|[.,]\\d)`).test(p.title);
        }).length,
    ),
    top = Math.max(...said),
    one = said.filter((n) => n === top).length === 1 ? here[said.indexOf(top)] : undefined;
  if (one && top >= Math.min(2, p.rows.length)) return [one];
  if (p.note && here.includes(p.note.on)) return [p.note.on];
  const sum = (j: number) => p.rows.reduce((n, r) => n + (r.cells[j]?.v ?? 0), 0);
  return [here[here.map((_, j) => j).sort((a, b) => sum(b) - sum(a))[0] ?? 0]!];
}
function built(p: Copied): Laid {
  const names = p.rows.map((r) => r.name),
    across = p.across.map((a) => a.name),
    cells = p.rows.map((r) => r.cells),
    at = (j: number) => cells.map((r) => r[j] ?? null),
    /* The line at 1 says so itself. */ M =
      (/^no difference$/i.test(p.limit?.name ?? "")
        ? squash(p.measure.replace(/[,;(]\s*(?:where )?(?:1|one)\s*(?:=|is|means|being|for)\s*(?:no|the same)\b[^,;)]*\)?/i, ""))
        : p.measure) || "Value",
    tail = tailSaid(p),
    u = afterNumber(p),
    axis = tail ? `${M}, ${tail}` : M,
    who = cap(p.rowIs || "Name"),
    count = p.rowIs ? { row: p.rowIs, ...(p.rowsAre ? { rows: p.rowsAre } : {}) } : {},
    flip = /^(?:star|place)$/.test(sortOf(p.unit ?? p.tail, M) ?? "") || moreBelow(p) ? { flip: true } : {};
  const group = (name: string, levels = names): Column => ({ name, type: "group", levels, v: levels.map((_, i) => i) });
  const base = (r: Partial<Recipe> & Pick<Recipe, "form" | "y">): Recipe => ({
    v: 1,
    table: "T1",
    title: "",
    minis: [],
    facts: [],
    stated: [],
    from: p.from,
    origin: "ai",
    misses: [],
    ...r,
    names: { ...count, ...(r.names ?? {}) },
  });
  // "£1.40" beside "39p": each number says its own unit, and the scale says the one it is in.
  const scaled = (c: Column[], name: string) =>
    u && c.every((q) => !q.unit) && !new RegExp(`(^|[^A-Za-z])${u.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}($|[^A-Za-z])`).test(name)
      ? `${name}, ${u}`
      : name;
  if (p.kind === "dates") {
    const [by, x] = callable([who, M], names) as [string, string];
    const kind = p.sorts ? callable(["What it did"], [...names, ...p.sorts, by, x])[0]! : "",
      did = p.rows.some((r) => r.did) ? [{ name: "What it did", type: "label" as const, text: p.rows.map((r) => r.did ?? "") }] : [];
    return {
      recipe: base({ form: "dated", x, y: [], ...(kind ? { by: kind } : {}), names: { [x]: M } }),
      data: {
        rows: names.length,
        cols: [
          { name: by, type: "label", text: names },
          ...did,
          ...(p.sorts ? [{ name: kind, type: "group" as const, levels: [...p.sorts], v: p.rows.map((r) => r.sort ?? null) }] : []),
          { name: x, type: "date", v: at(0).map((c) => c?.v ?? null), say: at(0).map((c) => c?.text ?? "") },
        ],
      },
      where: (s) => `${by} = ${names[s.i]}`,
      col: () => x,
      by,
    };
  }
  if (p.kind === "shares") {
    const [by, a, b] = callable([who, across[0] ?? "Part", across[1] ?? "Whole"], names) as [string, string, string];
    return {
      recipe: base({
        form: "shares",
        x: by,
        y: [a, b],
        names: { [by]: who, [a]: across[0]!, [b]: across[1]!, ...(counted(p) ? { scale: counted(p) } : {}) },
      }),
      data: { rows: names.length, cols: [group(by), column(a, at(0), amountIn(across[0]!)), column(b, at(1), amountIn(across[1]!))] },
      where: (s) => `${by} = ${names[s.i]}`,
      col: (j) => (j === 1 ? b : a),
      by,
    };
  }
  if (p.kind === "cloud") {
    const two = across.map((a) => measured(a)),
      [by, a, b] = callable([who, two[0]!.name, two[1]!.name], names) as [string, string, string],
      title = (k: number) => (two[k]!.tail ? `${two[k]!.name}, ${two[k]!.tail}` : two[k]!.name);
    return {
      recipe: base({ form: "cloud", small: "points", x: a, y: [b], by, names: { [by]: who, [a]: title(0), [b]: title(1) } }),
      data: { rows: names.length, cols: [group(by), column(a, at(0), afterNumber(two[0]!)), column(b, at(1), afterNumber(two[1]!))] },
      where: (s) => `${by} = ${names[s.i]}`,
      col: (j) => (j ? b : a),
      by,
    };
  }
  // Two points and one thing are two numbers. Two points and several things are a pair for each.
  if (p.kind === "lines" && names.length === 1 && across.length === 2) {
    const [by, m] = callable([p.acrossName || "When", axis], across) as [string, string],
      c = column(m, cells[0]!, u);
    return {
      recipe: base({
        form: "marks",
        small: "names",
        y: [m],
        by,
        names: { [by]: cap(p.acrossName || "When"), [m]: scaled([c], axis), row: "", rows: "" },
        ...flip,
      }),
      data: { rows: 2, cols: [group(by, across), c] },
      where: (s) => `${by} = ${across[s.j]}`,
      col: () => m,
      by,
    };
  }
  // One row for each part of each whole. The rows are the wholes and `across` their parts.
  if (p.kind === "whole") {
    const [by, x, m] = callable([who, cap(p.acrossName || "Part"), axis], [...names, ...across]) as [string, string, string],
      rows = names.flatMap((_, i) => across.flatMap((_, j) => (cells[i]![j] ? [{ i, j }] : []))),
      c = column(
        m,
        rows.map((r) => cells[r.i]![r.j]!),
        u,
      ),
      of = thingsIn(M),
      scale = scaled([c], axis).replace(/,\s*(?:count|number|total)$/i, "");
    return {
      recipe: base({
        form: "whole",
        x,
        y: [m],
        by,
        lead: leadOf(p),
        names: { [by]: p.rowIs ? who : "", [x]: p.acrossName || "Part", [m]: scale, row: of?.[0] ?? "", rows: of?.[1] ?? "" },
      }),
      data: { rows: rows.length, cols: [{ ...group(by), v: rows.map((r) => r.i) }, { ...group(x, across), v: rows.map((r) => r.j) }, c] },
      where: (s) => `${by} = ${names[s.i]} and ${x} = ${across[s.j]}`,
      col: () => m,
      by,
    };
  }
  if (p.kind === "pairs" || p.kind === "sides" || (p.kind === "lines" && across.length === 2 && !p.swap)) {
    const [by, a, b] = callable([who, across[0]!, across[1]!], names) as [string, string, string],
      one = [column(a, at(0), u), column(b, at(1), u)];
    // One scale, so one way of printing: where either side has pence, both say their own unit.
    const both =
      u && one.some((c) => !c.unit) ? one.map(({ unit: _, ...c }, j) => ({ ...c, say: at(j).map((x) => (x ? sayOf(x, null, u, true) : "")) })) : one;
    return {
      recipe: base({
        form: "marks",
        small: p.kind === "sides" ? "sides" : "pair",
        y: [a, b],
        by,
        names: { [by]: who, [a]: across[0]!, [b]: across[1]!, scale: scaled(both, axis) },
        ...flip,
      }),
      data: { rows: names.length, cols: [group(by), ...both] },
      where: (s, alone) => `${by} = ${names[s.i]}${alone && cells[s.i]?.[s.j] ? ` and ${s.j ? b : a} = ${cells[s.i]![s.j]!.v}` : ""}`,
      col: (j) => (j ? b : a),
      by,
    };
  }
  if (p.kind === "lines" && (across.length > 2 || p.swap)) {
    const [by, x, m] = callable([who, p.acrossName || "When", axis], [...names, ...across]) as [string, string, string],
      rows = names.flatMap((_, i) => across.map((_, j) => ({ i, j }))),
      stand = p.across.map((a) => a.at),
      c = column(
        m,
        rows.map((r) => cells[r.i]![r.j] ?? null),
        u,
      );
    const cx: Column = {
      name: x,
      type: "order",
      levels: across,
      v: rows.map((r) => r.j),
      ...(stand.every((v) => v !== undefined) ? { at: stand as number[] } : {}),
      ...(p.acrossUnit ? { unit: p.acrossUnit } : {}),
    };
    return {
      recipe: base({ form: "time", small: "run", x, y: [m], by, names: { [by]: who, [x]: p.acrossName || "", [m]: scaled([c], axis) }, ...flip }),
      data: { rows: rows.length, cols: [{ ...group(by), v: rows.map((r) => r.i) }, cx, c] },
      where: (s) => `${by} = ${names[s.i]} and ${x} = ${across[s.j]}`,
      col: () => m,
      by,
    };
  }
  const [by, m] = callable([who, axis], names) as [string, string],
    c = column(m, at(0), u);
  return {
    recipe: base({ form: "marks", small: "names", y: [m], by, names: { [by]: who, [m]: scaled([c], axis) }, ...flip }),
    data: { rows: names.length, cols: [group(by), c] },
    where: (s) => `${by} = ${names[s.i]}`,
    col: () => m,
    by,
  };
}
