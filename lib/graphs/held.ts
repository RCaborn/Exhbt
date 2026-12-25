import { wordsOf, type Word } from "./alike";
import { headingUnit, isStep, isUnit, normaliseUnit, squash, unitFactor } from "./num";
import type { Paper } from "./paper";
import type { Cell } from "./plan";
import { same } from "./said";
import type { Spot } from "./stands";
import { sentences } from "./text";
import type { Table } from "./leftout";
import type { Trace, Tracer } from "./traced";
import { measured, unitIn } from "./measure";
import { cellNumbers, written, type Written } from "./written";

/**
 * What the answer calls its numbers, held to the source: what was measured, who each row is, the unit, and the limit.
 * A number can be right and still be drawn as something it isn't.
 */
/** Words any measure may be named with, whatever the source calls it. */
const ANY =
  /^(?:mean|average|median|total|number|count|counts|rate|share|percentage|percent|proportion|figure|change|amount|level|score|value|size|time|times|difference|people|result|results|measure|measured|each|every|per|out|all|by|from|to|over|before|after|between|first|last|day|week|month|year|part|parts|whole|group|groups|set|sets|name|row|rows|item|items|unit|units|scale|date|dates|when|period|type|kind|sort|pattern|series|sery|together|both|way|order|stage|step|phase|case|class|category|version|option|method|condition|place|other|rest|only|same|came|come|went|go|made|make|own|max|min|maximum|minimum|highest|lowest|peak)$/;
/** Short forms that are the same thing as their words. */
const SPELT: Record<string, string> = {
  co2: "carbon dioxide",
  h2o: "water",
  o2: "oxygen",
  vo2: "oxygen",
  no2: "nitrogen dioxide",
  so2: "sulphur sulfur dioxide",
  ch4: "methane",
  o3: "ozone",
  nh3: "ammonia",
  nacl: "salt sodium chloride",
  bpm: "beats pulse heart",
  rpm: "revolutions turns spin",
  wpm: "words",
  kwh: "energy electricity power",
  mph: "speed miles",
  bmi: "body mass",
  gdp: "gross domestic product",
  temp: "temperature",
  temps: "temperature",
  hr: "heart hours",
  rh: "humidity",
  ph: "acidity",
};
/** "CO\u2082" is "CO2". */
const flatDigits = (s: string) =>
  s
    .replace(/[\u2080-\u2089]/g, (c) => String(c.charCodeAt(0) - 0x2080))
    .replace(/\u00b2/g, "2")
    .replace(/\u00b3/g, "3");
const spelt = (s: string): string => [...flatDigits(s).matchAll(/[A-Za-z]+\d?/g)].flatMap((m) => SPELT[m[0].toLowerCase()] ?? []).join(" ");
const stocked = new WeakMap<Paper, Word[]>();
/** Every word of the material: the write-up, the tables' cells and headings, and the files' names. */
function stock(paper: Paper): Word[] {
  let l = stocked.get(paper);
  if (l) return l;
  const seen = new Map<string, Word>(),
    put = (s: string) => {
      for (const w of wordsOf(s)) if (!seen.has(w.w)) seen.set(w.w, w);
    },
    add = (s: string) => {
      put(s);
      const x = spelt(s);
      if (x) put(x);
    };
  add(paper.text);
  for (const c of paper.cards) add(c);
  for (const f of paper.facts) add(f.text);
  for (const g of [...paper.grids, ...paper.long]) {
    add(g.name);
    add(g.from.file.replace(/[_.-]+/g, " "));
    if (g.from.part) add(g.from.part);
    const n = new Set<string>();
    for (const [k, r] of g.cells.entries())
      for (const c of r)
        if (c && c.length < 200 && (k < 4 || /[A-Za-z]/.test(c)) && !n.has(c) && n.size < 4000) {
          n.add(c);
          add(c);
        }
  }
  l = [...seen.values()];
  stocked.set(paper, l);
  return l;
}
/** "LN" for Lane, "RD" for Road: its first letter and others of it in order, with no vowel among them. */
const clipped = (s: string, w: string): boolean =>
  /^[b-df-hj-np-tv-z]{2,3}$/.test(s) && s[0] === w[0] && new RegExp(`^${s.split("").join("[a-z]*")}`).test(w);
const heard = (w: Word, l: Word[]) =>
  l.some(
    (q) =>
      q.n === undefined &&
      (same(q, w) ||
        (w.w.length > 3 && q.w.length > 3 && (q.w.startsWith(w.w) || w.w.startsWith(q.w))) ||
        (w.w.length > 5 && q.w.length > 5 && q.w.slice(0, 5) === w.w.slice(0, 5))),
  );
export const telling = (s: string): Word[] => wordsOf(s).filter((w) => !w.small && w.n === undefined && w.w.length > 1 && !ANY.test(w.w));

/** The word of a name that the material never uses, when at least half its telling words are like that; for a measure or a scale (`fuller`), when more than half are: "Water temperature" of a pond is only a fuller name for it. A number in figures stands for itself. */
export function unknownName(name: string, paper: Paper, fuller = false): string | null {
  const l = telling(name),
    l0 = stock(paper),
    odd = l.filter(
      (w) =>
        !heard(w, l0) &&
        !(l0.some((q) => q.w.length > 1 && q.w.length <= 3 && (w.w.startsWith(q.w) || clipped(q.w, w.w))) && w.w.length > 3 && l.length > 1),
    );
  if (!l.length || (fuller ? odd.length * 2 <= l.length : odd.length * 2 < l.length) || wordsOf(spelt(name)).some((w) => heard(w, l0))) return null;
  return name.split(/[^A-Za-z\u00c0-\u024f'-]+/).find((x) => wordsOf(x).some((q) => q.w === odd[0]!.w)) ?? odd[0]!.w;
}

/** What the table itself calls these numbers: the heading they all stand under, or the title over them. */
export function headingOf(tr: Trace[][], dots: boolean): string | null {
  const p = tr.flat().flatMap((t) => (t.hit?.spot ? [t.hit.spot] : []));
  if (!p.length || p.length < tr.flat().filter((t) => t.hit).length || new Set(p.map((s) => s.g)).size > 1) return null;
  const all = (f: (s: Spot) => string | undefined) => {
    const v = f(p[0]!);
    return v && /[A-Za-z]{3}/.test(v) && v.length < 70 && p.every((s) => f(s) === v) ? squash(v) : null;
  };
  return (dots ? all((s) => s.heads[0]) : null) ?? all((s) => s.block) ?? all((s) => s.titles[0]);
}

/** The heading over the names of the steps, or of the rows, when they run down the side of their table. */
export function headingAlong(T: Tracer, tables: Table[], of: "points" | "things" = "points"): string | null {
  const t = tables[0];
  if (!t || t[of] !== "down") return null;
  const g = T.sheets[t.g]!.g,
    p = t.used[0]!.p,
    name = p.side[0],
    row = g.cells[p.r] ?? [],
    c = name ? row.findIndex((x) => squash(x) === squash(name)) : -1,
    head = p.heads[0];
  if (c < 0 || !head) return null;
  for (let r = p.r - 1; r >= 0; r--)
    if (squash(g.cells[r]?.[p.c] ?? "") === squash(head)) {
      const h = squash(g.cells[r]![c] ?? "");
      return /[A-Za-z]{2}/.test(h) && h.length < 60 ? h : null;
    }
  return null;
}
/** What the steps are called where the answer doesn't say: the heading of the column they stand in, or, where they are headings themselves, what the corner cell has after its stroke, "Minutes" of "Cup / minutes". A corner that names only the rows says nothing of the steps, and "km/h" is a unit. */
export function stepsCalled(T: Tracer, tables: Table[]): string {
  const own = headingAlong(T, tables);
  if (own) return own;
  const t = tables[0];
  if (!t || t.points === "down" || !t.used[0]) return "";
  const g = T.sheets[t.g]!.g,
    p = t.used[0].p,
    c = p.side[0] ? (g.cells[p.r] ?? []).findIndex((x) => squash(x) === squash(p.side[0]!)) : -1;
  if (c < 0 || !p.heads[0]) return "";
  for (let r = p.r - 1; r >= 0; r--)
    if (squash(g.cells[r]?.[p.c] ?? "") === squash(p.heads[0])) {
      const m = /^([^/()]*[A-Za-z]{3}[^/()]*?)\s*\/\s*([A-Za-z]{4}[^/]*)$/.exec(squash(g.cells[r]![c] ?? ""));
      return m && !isUnit(m[1]!.trim().split(/\s+/).at(-1)!) ? m[2]!.charAt(0).toUpperCase() + m[2]!.slice(1) : "";
    }
  return "";
}
/** The unit written with the numbers, or over them, or on the file's own column, or beside the same numbers in the write-up. Null when they don't say, or don't agree. */
export function unitThere(
  tr: Trace[][],
  own: Map<Cell, string>,
  cells: (Cell | null)[][],
  paper: Paper,
  column?: string,
  /** The unit in the corner of a table with steps along its top. */ corner?: string,
): string | null {
  const most = (n: Map<string, number>, all: number): string | null => {
      const top = [...n].sort((a, b) => b[1] - a[1])[0];
      return top && top[1] * 2 > all ? top[0] : null;
    },
    plain = (u: string) => unitIn(u)?.unit ?? normaliseUnit(u),
    add = (n: Map<string, number>, u: string) => n.set(plain(u), (n.get(plain(u)) ?? 0) + 1);
  const n = new Map<string, number>();
  let all = 0;
  for (const [i, r] of tr.entries())
    for (const [j, t] of r.entries()) {
      const c = cells[i]![j];
      if (!c || !t.hit) continue;
      all++;
      const p = t.hit.spot,
        up = p
          ? ([...p.heads, ...p.titles.slice(0, 1), ...(p.block ? [p.block] : [])]
              // "Decay extrapolated to 60 dB" is an amount in a line over the table, and no unit of the numbers under it.
              .filter((h) => !/\d\s?[^\s\d()]{1,6}$/.test(h.trim()))
              .map((h) => headingUnit(h).unit ?? measured(h).unit ?? opens(h))
              .find(Boolean) ?? (p.heads[0] && isStep(p.heads[0]) ? corner : undefined))
          : undefined,
        u = own.get(c) ?? t.hit.w.unit ?? up;
      if (u) add(n, u);
    }
  const here = most(n, all);
  if (here) return here;
  const col = column ? (headingUnit(column).unit ?? opens(column)) : undefined;
  if (col) return normaliseUnit(col);
  // "The 95th percentile fell from 1,207 ms to 296 ms": the write-up's words beside the numbers that are drawn. A round "5" is anybody's.
  const drawn = tr.flat().flatMap((t) => (t.hit && t.hit.w.text.replace(/\D/g, "").length > 2 ? [Math.abs(t.hit.w.v)] : [])),
    m = new Map<string, number>();
  let found = 0;
  for (const w of written(paper.text))
    if (
      w.unit &&
      w.text.replace(/\D/g, "").length > 2 &&
      drawn.some((v) => Math.abs(v - Math.abs(w.v)) < 1e-9 || (w.dp < 1 && Math.abs(w.v) > 99 && Math.round(v) === Math.abs(w.v)))
    ) {
      found++;
      add(m, w.unit);
    }
  /* Under steps the headings can't say, so one sentence with one of the numbers in it is enough. */ return found >
    (tr.flat().some((t) => t.hit?.spot?.heads[0] && isStep(t.hit.spot.heads[0])) ? 0 : 1)
    ? most(m, found)
    : null;
}
/** The answer's unit isn't the one beside the numbers: seconds over a column in ms. */
export const otherUnit = (mine: string, there: string): boolean => {
  const a = normaliseUnit(mine),
    b = normaliseUnit(there),
    known = (u: string) => isUnit(u) || /^(?:days?|weeks?|months?|years?)$/i.test(u);
  if (a.toLowerCase() === b.toLowerCase() || a.replace(/s$/, "") === b.replace(/s$/, "")) return false;
  const f = unitFactor(b, a);
  return f === null ? known(a) && known(b) : f !== 1;
};
/** "Minutes waited", "Hours of sun": a heading that opens with its unit. */
export const opens = (s: string): string | undefined => {
  const w =
    /^\s*(milliseconds|seconds|minutes|hours|days|weeks|months|years|millimetres|centimetres|metres|kilometres|grams|kilograms|pounds|pence|litres|millilitres)\b(?=\s+\S)/i.exec(
      s,
    )?.[1];
  return w ? (unitIn(w)?.unit ?? w.toLowerCase()) : undefined;
};

/** Words that make a number a line to be held against. */
const LINE =
  /\b(?:limits?|targets?|threshold|cut-?off|guidelines?|guidance|ask(?:s|ed) for|(?:fell|falls?|dropp?(?:ed|s)?|dipp?(?:ed|s)?|sank|stay(?:s|ed)|kept|went|rose|climbed) (?:below|under|above|over|past)|minimum|maximum|at least|at most|no (?:more|less|fewer|higher|lower) than|pass mark|standards?|goal|should|must|need(?:s|ed)?|legal|safe|safety|recommend\w*|expect\w*|benchmark|plan(?:ned)?|designed (?:for|to)|design (?:strength|value|load|limit|stress|temperature|figure|speed)|rated|rating|stop(?:s|ped)?|gave up|required|requirement|timetable|advertised|allowed|chance|guess\w*|predict\w*|theor\w*|accepted|textbook|true value|brief|capacity|promised?|claims?|budget|break[- ]?even|warning|danger|national average|working stress|too (?:hot|cold|cool|high|low|slow|loud|bright|dark|much|many)|or (?:more|less|fewer|higher|lower|above|below|over|under) (?:counts?|means?|is|are|was|were|passe[sd]|shows?|suggests?|taken|classed|considered|treated|judged|seen))\b/i;
const KIND =
  /\b(?:limit|target|threshold|cut-?off|guideline|minimum|maximum|standard|goal|pass mark|benchmark|planned|required|timetable|expected|rated|capacity|budget)\b/i;
/** The one reason that is about words alone: the number is there, and none of the words above stands by it. The second look can read whether it is a limit; code can't. */
export const UNCALLED = "nothing in the source calls it a limit";
/** Why a limit can't be drawn on this scale, or null. It has to stand in the source as a limit, of this measure, in this unit. */
export function limitThere(w: Written, name: string, measure: string, unit: string | undefined, paper: Paper): string | null {
  const is = (x: Written) =>
      Math.abs(Math.abs(x.v) - Math.abs(w.v)) < 1e-9 ||
      (!!x.unit && !!unit && Math.abs(Math.abs(x.v) * (unitFactor(x.unit, unit) ?? NaN) - Math.abs(w.v)) < 1e-9),
    of = telling(measure),
    mine = telling(name).filter((k) => !of.some((q) => same(q, k))),
    basis = /\bas\s+([A-Za-z]\w*)/i.exec(`${measure} ${unit ?? ""}`)?.[1];
  let why = UNCALLED,
    /* It stands somewhere as a number of this scale: the "50 rpm" in another sentence is another matter. */ free = false;
  /** The unit at the end of a list is the unit of each: "20, 40 and 60 s". */
  const listUnit = (x: Written, after: string): string | undefined =>
    x.unit ??
    (/^\s*(?:,|and|or|to|-|\u2013)\s*\d/i.test(after)
      ? written(after)
          .slice(0, 4)
          .find((q) => q.unit)?.unit
      : undefined);
  const fits = (x: Written, after: string, whole: string): string | null => {
    const u = listUnit(x, after);
    if (u && unit && normaliseUnit(u) !== normaliseUnit(unit) && unitFactor(u, unit) === null) return `it is in ${u}, and the scale is in ${unit}`;
    if (u && !unit && !/^[%°]/.test(u) && !measure.toLowerCase().includes(u.toLowerCase())) return `it is in ${u}, and the numbers aren't`;
    if (u === "%" && !unit && !/%|per ?cent|share|rate|proportion/i.test(measure)) return "it is a percentage, and the numbers aren't";
    if (w.unit === "%" && !u && !/%|per ?cent|percentage/i.test(whole)) return `the source has ${x.text} there with no %`;
    // "56 pupils", "20 watts": a count, or another kind of thing.
    const next = /^\s*([a-z]{3,})/i.exec(after)?.[1];
    if (!x.unit && next === "times") return `the source has ${x.text} times`;
    if (!x.unit && next && /(?:s|people|children)$/i.test(next) && !/^(?:is|was|as|has|this|its|less|across|plus|minus|does|ous)$/i.test(next)) {
      const q = wordsOf(next)[0];
      if (q && ![...of, ...wordsOf(`${measure} ${unit ?? ""}`), ...mine].some((k) => k.n === undefined && same(k, q)))
        return `the source has ${x.text} ${next}`;
    }
    return null;
  };
  const lines = sentences(paper.text),
    cells = [...paper.grids, ...paper.long.slice(0, 2)]
      .flatMap((g) => g.cells.slice(0, 400).flatMap((row, r) => row.map((cell, c) => ({ g, row, r, cell, c }))))
      .filter((c) => /\d/.test(c.cell));
  // "50 mg/l nitrate = 11.3 mg/l as N": of two limits, the one the source gives in those units is this scale's.
  if (basis) {
    const own = (s: string, x: Written) =>
        new RegExp(`\\bas ${basis}\\b`, "i").test(s.slice(x.end, x.end + 40).split(/[=;(]|\d/)[0]!) ||
        /\b(?:those|these) units\b/i.test(s.slice(0, x.at)),
      said = [...lines.map((s) => s.text), ...cells.filter((c) => /[A-Za-z]/.test(c.cell)).map((c) => c.cell)]
        .filter((s) => /\b(?:limit|target|guideline|threshold|standard)\b/i.test(s) || own(s, w))
        .flatMap((s) => written(s).map((x) => ({ x, own: own(s, x) })))
        .filter((q) => q.own);
    if (said.length && !said.some((q) => is(q.x))) return `the scale is as ${basis}, and the source gives this one as something else`;
  }
  // "600+", "> 600": where the measuring stopped is a line of its own.
  const cut = (s: string, x: Written) => /^\s*\+/.test(s.slice(x.end)) || /(?:>|\u2265|\u003e=)\s*$/.test(s.slice(0, x.at));
  if (
    cells.some(
      ({ cell, g }) =>
        cell.length < 24 &&
        cellNumbers(cell, g.comma).some((x) => is(x) && /^[>\u2265]?\s*[\d.,]+\s*\+?$/.test(cell.trim()) && /[>\u2265+]/.test(cell)),
    ) ||
    lines.some((s) => written(s.text).some((x) => is(x) && cut(s.text, x)))
  )
    return null;
  for (const s of lines)
    for (const x of written(s.text).filter(is)) {
      const bad = fits(x, s.text.slice(x.end), s.text),
        words = wordsOf(s.text);
      if (bad) {
        why = bad;
        continue;
      }
      if (
        LINE.test(s.text.slice(Math.max(0, x.at - 90), x.end + 60)) ||
        (mine.length && mine.filter((k) => words.some((q) => q.n === undefined && same(q, k))).length >= Math.max(1, mine.length * 0.6))
      )
        return null;
      free = true;
    }
  for (const { g, row, r, cell, c } of cells)
    for (const x of cellNumbers(cell, g.comma).concat(/[A-Za-z]/.test(cell) ? written(cell) : [])) {
      if (!is(x)) continue;
      const near = [cell, ...row.filter((k) => /[A-Za-z]/.test(k)), ...g.cells.slice(0, Math.min(r + 1, 4)).map((l) => l[c] ?? ""), g.name].join(
        " | ",
      );
      if (KIND.test(near) || (mine.length && mine.every((k) => wordsOf(near).some((q) => q.n === undefined && same(q, k))))) {
        const bad = fits(x, cell.slice(x.end), near);
        if (!bad) return null;
        why = bad;
      }
    }
  for (const f of paper.facts) if (Math.abs(f.value - w.v) < 1e-9 && LINE.test(f.text)) return null;
  return free ? UNCALLED : why;
}
