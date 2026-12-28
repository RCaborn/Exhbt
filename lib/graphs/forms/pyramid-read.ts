import { cap, has, kept, made, groups, sayCol, squash } from "./kit";
import type { Material, Table } from "./types";
import type { Column } from "./types";
import type { Col } from "../table";
import type { Recipe } from "../recipe";

/**
 * Finding a table that counts two groups down the same ordered steps, in any of the shapes such a table comes in: two columns side by side, a column of
 * groups, a row for each person, or two dates of both. The steps are ages, grades, bands of pay, stretches of a match or answers from no to yes.
 */
export type Kind = "age" | "band" | "grade" | "answer";
/** `lo` is where the step starts and `hi` where the next one does. An open end has no number of its own. */
export type Step = { name: string; lo: number; hi: number; open?: "up" | "down" };
export type Read = {
  steps: Step[];
  kind: Kind;
  head: string;
  sides: [string, string];
  a: (number | null)[];
  b: (number | null)[];
  then?: { a: (number | null)[]; b: (number | null)[]; name: string; now: string };
  /** The sides are names, as two towns are. */ places?: boolean;
  /** The numbers are shares: of the side, or of everybody. */
  share?: "side" | "all";
  dp: number;
  notes: string[];
  parts: Record<string, string>;
};

const N = "(?:[\u00a3$\u20ac]\\s?)?(\\d[\\d,]*(?:\\.\\d+)?)\\s?(k)?",
  num = (t: string, k?: string) => Number(t.replace(/,/g, "")) * (k ? 1000 : 1);
const FROM = new RegExp(`^${N}\\s*(?:-|\u2013|\u2014|to|/|_|\\bto under\\b)\\s*${N}$`, "i"),
  UP = new RegExp(`^${N}\\s*(?:\\+|plus|(?:and|or|&) (?:over|above|older|more|up|upwards))$|^(?:over|above|>|\u2265|>=|more than)\\s*${N}$`, "i"),
  DOWN = new RegExp(`^(?:under|below|less than|<|\u2264|<=|up to)\\s*${N}$|^${N}\\s*(?:and|or|&) (?:under|below|younger|less)$`, "i"),
  ONE = /^\d{1,3}$/;
const GRADE = /^(?:(?:pay |nhs )?(?:band|grade|level|year|yr|scale|spine|tier|class|form|stage|step|key stage|l|g|b|sfia))\s?-?(\d{1,2})([a-d])?$/i;
/** Answers that run one way, the lowest first. */
const ANSWERS = [
    "strongly disagree|disagree strongly",
    "tend to disagree|slightly disagree|disagree",
    "neither(?: agree nor disagree)?|neutral|not sure|unsure|don't know",
    "tend to agree|slightly agree|agree",
    "strongly agree|agree strongly",
  ],
  SCALES = [
    ANSWERS,
    [
      "very dissatisfied",
      "(?:fairly |quite )?dissatisfied",
      "neither(?: satisfied nor dissatisfied)?|neutral",
      "(?:fairly |quite )?satisfied",
      "very satisfied",
    ],
    ["never", "rarely|hardly ever", "sometimes|occasionally", "often|usually", "always|all the time"],
    ["very unlikely", "(?:fairly )?unlikely", "neither(?: likely nor unlikely)?|not sure", "(?:fairly )?likely", "very likely"],
    ["very poor", "poor", "fair|average|ok(?:ay)?", "good", "very good|excellent"],
  ];
const bare = (t: string): string =>
  squash(
    t
      .replace(/\([^)]*\)/g, " ")
      .replace(/^(?:aged?|ages)\s+(?=\d|under|over|up)/i, "")
      .replace(/\b(?:years?(?: old| of age)?|yrs?|y\/?o|mins?|minutes?|of age|per year|a year|pa|p\.a\.|hours?|hrs?|miles?|km)\b\.?/gi, " ")
      .replace(/^['\u2019"]|['\u2019"]$/g, "")
      .replace(/^(?:mins?|minutes?)\s/i, ""),
  );
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"],
  MON = "(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)",
  MANGLED = new RegExp(`^(?:(\\d{1,2})[- ]${MON}|${MON}[- ](\\d{1,2}))$`, "i");
/** One cell as a step, or nothing. */
export function step(raw: string): Step | null {
  const t = bare(raw);
  let m: RegExpExecArray | null;
  if ((m = GRADE.exec(squash(raw)))) {
    const v = Number(m[1]) + (m[2] ? (m[2].toLowerCase().charCodeAt(0) - 97) / 5 : 0);
    return { name: cap(squash(raw)), lo: v, hi: v + 1 };
  }
  // A spreadsheet reads "5-9" as the ninth of May and writes 05-Sep, and "10-14" as Oct-14.
  if ((m = MANGLED.exec(squash(raw)))) {
    const mon = (q: string) => MONTHS.indexOf(q.toLowerCase()) + 1,
      lo = m[1] ? Number(m[1]) : mon(m[3]!),
      end = m[1] ? mon(m[2]!) : Number(m[4]);
    return end > lo ? { name: "", lo, hi: end } : null;
  }
  if ((m = FROM.exec(t))) {
    const lo = num(m[1]!, m[2] ?? m[4]),
      end = num(m[3]!, m[4]);
    return end > lo ? { name: "", lo, hi: end } : null;
  }
  if ((m = UP.exec(t))) {
    const plain = m[1] !== undefined,
      lo = num(m[1] ?? m[3]!, m[2] ?? m[4]);
    return { name: "", lo: plain || !/^(?:over|above|>(?!=)|more)/i.test(t) || lo % 5 === 0 ? lo : lo + 1, hi: NaN, open: "up" };
  }
  if ((m = DOWN.exec(t))) {
    const v = num(m[1] ?? m[3]!, m[2] ?? m[4]);
    return { name: "", lo: NaN, hi: m[1] !== undefined && !/^(?:\u2264|<=|up to)/i.test(t) ? v : v + 1, open: "down" };
  }
  return ONE.test(t) ? { name: "", lo: Number(t), hi: Number(t) + 1 } : null;
}
const plainN = (v: number, money: string) => {
  const k = money && v >= 1000 && v % 1000 === 0;
  return `${money}${k ? `${v / 1000}k` : v >= 1000 ? v.toLocaleString("en-GB") : v}`;
};
/** All the cells of a column as steps in order, or null where they aren't one unbroken run of at least five. */
export function stepsIn(raws: readonly string[], head: string): { steps: Step[]; at: number[]; kind: Kind } | null {
  const cells = raws.map((r) => squash(r)),
    list = [...new Set(cells.map((c) => c.toLowerCase()))].filter(Boolean);
  if (list.length < 5 || list.length > 121) return null;
  for (const S of SCALES) {
    const k = list.map((c) => S.findIndex((w) => new RegExp(`^(?:${w})$`, "i").test(c)));
    if (k.every((q) => q >= 0) && new Set(k).size === k.length && k.length === S.length)
      return {
        kind: "answer",
        steps: S.map((_, i) => ({ name: cap(cells.find((c) => c.toLowerCase() === list[k.indexOf(i)])!), lo: i, hi: i + 1 })),
        at: cells.map((c) => k[list.indexOf(c.toLowerCase())] ?? -1),
      };
  }
  const S = list.map((c) => step(cells.find((q) => q.toLowerCase() === c)!));
  if (S.some((q) => !q) || list.filter((c) => MANGLED.test(c)).length > 3) return null;
  const P = S as Step[],
    money = /[\u00a3$\u20ac]/.exec(`${list.join("")}${head}`)?.[0] ?? "",
    graded = P.every((q) => q.name);
  if (!graded && P.some((q) => q.name)) return null;
  const age =
      /\bages?\b|\bold\b/i.test(head.replace(/[_-]/g, " ")) ||
      raws.some((r) => /\bage|\byears?\b|\byrs?\b/i.test(r)) ||
      (!money && P.some((q) => q.open === "up" && q.lo >= 60 && q.lo <= 100) && P.length > 6 && !/%|percent|mark|score|min/i.test(head)),
    kind: Kind = graded ? "grade" : age ? "age" : "band";
  // Loose numbers name nothing: a run of single ones is ages only where the heading says so.
  const ones = P.filter((q) => !q.open && !q.name && q.hi - q.lo === 1).length;
  if (ones > 1 && (kind !== "age" || ones < P.length - 2)) return null;
  // "0-4" ends where 5 starts and "10-20" where 20 does: which it is shows in the next step.
  const closed = P.filter((q) => !q.open),
    whole = closed.every((q) => q.lo % 1 === 0 && q.hi % 1 === 0),
    los = new Set(P.map((q) => q.lo));
  if (!graded && !ones) {
    const inclusive = whole && closed.filter((q) => los.has(q.hi)).length < closed.length / 2;
    if (inclusive) for (const q of closed) q.hi = los.has(q.hi + 1) || !money ? q.hi + 1 : q.hi + 1;
  }
  const order = P.map((_, i) => i).sort((i, j) => (P[i]!.open === "down" ? -1 : P[j]!.open === "down" ? 1 : P[i]!.lo - P[j]!.lo)),
    R = order.map((i) => P[i]!),
    n = R.length;
  if (R.slice(1, -1).some((q) => q.open) || R[0]!.open === "up" || R[n - 1]!.open === "down") return null;
  if (R[0]!.open === "down") R[0]!.lo = kind === "age" ? 0 : Math.max(0, R[0]!.hi - (R[1]!.hi - R[1]!.lo));
  const before = R[n - 2]!.hi - R[n - 2]!.lo,
    alike = R.slice(0, -1).every((q) => Math.abs(q.hi - q.lo - before) < 0.3 * before);
  if (R[n - 1]!.open === "up") R[n - 1]!.hi = R[n - 1]!.lo + (kind === "age" && !alike ? Math.max(5, 90 - R[n - 1]!.lo) : before);
  if (R.some((q, i) => !(q.hi > q.lo) || (i > 0 && q.lo < R[i - 1]!.hi - 1e-9 && !graded))) return null;
  if (!graded && R.some((q, i) => i > 0 && q.lo > R[i - 1]!.hi * 1.001 + (R[i - 1]!.hi - R[i - 1]!.lo) * 2)) return null;
  if (graded)
    R.forEach((q, i) => {
      q.lo = i;
      q.hi = i + 1;
    });
  if (!graded)
    for (const q of R) {
      const last =
        whole && q.hi - q.lo > 1 && !(money && q.hi % 1000 === 0) && !(los.has(q.hi) && !closed.some((c) => los.has(c.hi) && c !== q))
          ? q.hi - 1
          : q.hi;
      q.name =
        q.open === "up"
          ? `${plainN(q.lo, money)}+`
          : q.open === "down"
            ? `Under ${plainN(q.hi, money)}`
            : q.hi - q.lo === 1 && ones
              ? String(q.lo)
              : `${plainN(q.lo, money)}\u2013${plainN(last, money)}`;
    }
  const to = new Map(order.map((i, k) => [list[i]!, k]));
  return { steps: R, at: cells.map((c) => to.get(c.toLowerCase()) ?? -1), kind };
}

/* ---------------- the two sides ---------------- */

const PAIRS: [RegExp, RegExp][] = [
  [/^(?:females?|wom[ae]n|girls?|f|w)$/i, /^(?:males?|m[ae]n|boys?|m)$/i],
  [/^(?:for|scored|goals scored|points scored)$/i, /^(?:against|conceded|let in|goals conceded|points conceded)$/i],
  [/^home$/i, /^away$/i],
  [/^(?:yes)$/i, /^(?:no)$/i],
];
export const twins = (a: string, b: string): boolean => PAIRS.some(([p, q]) => (p.test(a) && q.test(b)) || (p.test(b) && q.test(a)));
export const sexes = (a: string, b: string): boolean => {
  const [p, q] = PAIRS[0]!;
  return (p.test(a) && q.test(b)) || (p.test(b) && q.test(a));
};
const YEAR = /\b(?:in )?((?:18|19|20)\d\d)\b/,
  FILLER =
    /\b(?:population|people|persons?|numbers?|counts?|totals?|n|no|percent(?:age)?|per cent|share|proportion|of|the|in|all|aged?|patients?|staff|employees?|residents?|pupils?|students?|members?|respondents?|registered|usual|census|survey|mid[- ]year|estimate[ds]?|goals(?= (?:for|against|scored|conceded)))\b|[%#()[\]:,.'\u2019*]/gi;
/** A heading without the words that say it is a count: "Male population, 2021" is male, in 2021. */
export function side(name: string): { word: string; year?: string } {
  const t = name.replace(/[_-]+/g, " "),
    y = YEAR.exec(t)?.[1],
    word = squash(t.replace(YEAR, " ").replace(FILLER, " "));
  return { word: word || squash(t.replace(YEAR, " ")), ...(y ? { year: y } : {}) };
}
/** Two columns that measure different things are no two groups, whatever they are counted down. */
const MEASURED =
  /\b(?:mean|average|median|sd|s\.?d|error|cost|price|spend|income|salary|height|weight|speed|time|score|rate|ratio|index|change|difference|diff|gap|rank|p|total|sum|before|after|pre|post|start|end|target|actual|expected|forecast|budget|min|max|low|high|lower|upper|temperature|distance|area|volume|revenue|profit|sales|hours|minutes)\b/i;
/** What happens to people is no second group of them. */
const EVENT =
  /^(?:new |total )?(?:cases|deaths|births|admissions|discharges|visits|arrivals|departures|calls|orders|arrests|convictions|injuries|recoveries|vaccinations|tests|positives?|applied|applications|offers|accepted|enrolled|completed)$/i;
const SMALL = 5;
const VALS = (c: Col, rows: readonly number[]) => rows.map((i) => (has(c, i) ? c.num![i]! : null));
const sum = (v: readonly (number | null)[]) => v.reduce<number>((a, x) => a + (x ?? 0), 0);

/** Its own words, less a count or a sign of one: "Day staff (n)" is day staff. */
const plainSide = (t: string): string => squash(t.replace(/[_]+/g, " ").replace(/\([^)]*\)|%|#|\b(?:number of|count of|share of|n)\b/gi, " "));
/** The words the write-up has for the two sides, where the file says only "female" and "male", or F and M. */
function called(a: string, b: string, text: string): [string, string] {
  if (!sexes(a, b)) return [cap(a), cap(b)];
  const first = /^(?:f|w|g)/i.test(a),
    pair =
      /\bwomen\b/i.test(text) && /\bmen\b/i.test(text)
        ? ["Women", "Men"]
        : /\bgirls\b/i.test(text) && /\bboys\b/i.test(text)
          ? ["Girls", "Boys"]
          : /^(?:girl|boy)/i.test(a)
            ? ["Girls", "Boys"]
            : /^(?:wom|men|man)/i.test(a)
              ? ["Women", "Men"]
              : ["Female", "Male"];
  return first ? [pair[0]!, pair[1]!] : [pair[1]!, pair[0]!];
}
/** Counts that a spreadsheet's trick made negative, whole numbers or shares: what a side's numbers must be. */
function settle(r: Omit<Read, "share" | "dp" | "notes"> & { notes?: string[]; dp?: number; unit?: string }): Read | null {
  const notes = [...(r.notes ?? [])],
    all = [r.a, r.b, ...(r.then ? [r.then.a, r.then.b] : [])],
    turned = all.filter((v) => v.some((x) => x !== null && x < 0));
  if (turned.length) {
    if (turned.some((v) => v.some((x) => x !== null && x > 0))) return null;
    for (const v of turned)
      v.forEach((x, i) => {
        if (x !== null) v[i] = Math.abs(x);
      });
    notes.push("The file has one side as numbers below nothing, which is how a spreadsheet draws it leftwards. They are read as plain counts.");
  }
  const A = sum(r.a),
    B = sum(r.b);
  if (!(A > 0) || !(B > 0) || r.a.filter((x, i) => x !== null && r.b[i] !== null).length < Math.max(SMALL, r.steps.length * 0.7)) return null;
  const near = (v: number, to: number) => Math.abs(v - to) <= 1.6,
    whole = all.every((v) => v.every((x) => x === null || Math.abs(x - Math.round(x)) < 1e-9)),
    pc = r.unit === "%" || !whole;
  const share = pc ? (near(A, 100) && near(B, 100) ? "side" : near(A + B, 100) ? "all" : null) : undefined;
  if (share === null || (!whole && !share)) return null;
  if (!share && (Math.max(A, B) > 40 * Math.min(A, B) || A + B < 20)) return null;
  return { ...r, ...(share ? { share } : {}), dp: share ? Math.min(2, r.dp ?? 1) : 0, notes };
}
/** One-year ages in fives, so that a hundred thin rows become twenty: the counts are added up and nothing is lost. */
function inFives(r: Read): Read {
  if (r.steps.length <= 30 || r.kind !== "age") return r;
  const by = 5,
    open = r.steps.at(-1)!.open === "up" ? r.steps.at(-1)! : undefined,
    keys = [...new Set(r.steps.map((q) => Math.floor(q.lo / by)))],
    add = (v: (number | null)[]) =>
      keys.map((k) => {
        const l = r.steps.flatMap((q, i) => (Math.floor(q.lo / by) === k && v[i] !== null ? [v[i]!] : []));
        return l.length ? sum(l) : null;
      });
  const steps = keys.map((k, j) => {
    const last = j === keys.length - 1 && open;
    return { name: last ? `${k * by}+` : `${k * by}\u2013${k * by + by - 1}`, lo: k * by, hi: k * by + by, ...(last ? { open: "up" as const } : {}) };
  });
  return {
    ...r,
    steps,
    a: add(r.a),
    b: add(r.b),
    ...(r.then ? { then: { ...r.then, a: add(r.then.a), b: add(r.then.b) } } : {}),
    notes: [...r.notes, `The file has ${r.steps.length} ages, a year each. They are added up in fives here.`],
  };
}

/** Neither side, and no third group: rows with nothing recorded. They are left out, and it is said. */
const BLANK =
  /^(?:unknown|not (?:known|stated|recorded|specified|given|disclosed)|(?:sex |gender )?(?:unspecified|undisclosed)|unspecified|undisclosed|missing|prefer not to say|not applicable|n\/?a|indeterminate|other|another|non[- ]?binary|other\/unknown|n\/?[skr]|no answer|not said|u|x|-|\?)$/i;
const leftOut = (said: string, n: number): string =>
  `${n.toLocaleString("en-GB")} recorded as \u201c${said}\u201d ${n === 1 ? "isn\u2019t" : "aren\u2019t"} drawn.`;
const SKIP = /^(?:id|code|no|row|index|#|ons code|area code)$/i,
  sided = (c: Col) => c.type === "group" || c.type === "label" || (c.type === "order" && !!c.levels);
/** Men's and women's marks, pay or turnout at each age are two measures and no two crowds, and the headings needn't say so. They are counts where the write-up gives one of their totals, or a heading says so, or nobody speaks of an average or a rate of them. */
const RATED =
  /\b(?:averages?|means?(?= (?!that|the|we|a\b|it|more|most|fewer|less))|median|rates?|percentages?|per ?cent|proportions?|scores?|marks?|out of (?:10|100|five|ten)|per (?:week|hour|day|year|month|\d[\d,]*|head|person)|salary|pay in|earn\w*|cm|kg|speed|minutes? each)\b|%/i;
function counts(r: Read, t: Table, text: string): boolean {
  if (r.share || r.kind === "answer") return true;
  const A = sum(r.a),
    B = sum(r.b),
    said = new Set(
      [...text.matchAll(/(?<![\d.,])\d{1,3}(?:,\d{3})+(?![\d,]|\.\d)|(?<![\d.,])\d+(?![\d,]|\.\d)/g)].map((q) => Number(q[0].replace(/,/g, ""))),
    );
  if ([A + B, A, B].some((v) => v >= 20 && said.has(Math.round(v)))) return true;
  const heads = [
    r.parts.n ?? "",
    r.parts.a ?? "",
    r.parts.b ?? "",
    ...(t.over ?? []),
    t.caption ?? "",
    ...Object.values(r.parts).map((p) => sayCol(t, p)),
  ]
    .join(" ")
    .replace(/_/g, " ");
  if (
    /\b(?:population|persons?|people|counts?|number of|registered|residents|patients|staff|members|pupils|goals|headcount)\b/i.test(heads) &&
    !RATED.test(heads)
  )
    return true;
  // The sums in the file say it too: a column that is both sides together.
  if (t.cols.some((c) => c.num && !c.made && /\b(?:total|all|both|persons?)\b/i.test(c.name))) return true;
  // Nothing over a hundred can be a percentage, so "62% of them were women" is said of the counts.
  const over = Math.max(...[...r.a, ...r.b].map((v) => v ?? 0)) > 100,
    rated = (q: string) => RATED.test(over ? q.replace(/%|\bper ?cent\b|\bpercentages?\b|\bproportions?\b/gi, " ") : q);
  return !text
    .replace(/\b(?:average|mean|median)(?: \w+)? ages?\b/gi, " ")
    .split(/(?<=[.!?])\s+|\n/)
    .some((q) => rated(q) && /\b(?:age|band|group|year|men|women|male|female|boys|girls|both|each|every)s?\b/i.test(q));
}
/** A column's steps, and the rows on them. The row of those who didn't say is on none: "n/s" under eight bands of age. */
function stepped(t: Table, c: Col, rows: readonly number[]): { got: ReturnType<typeof stepsIn>; on: readonly number[]; out: number[] } {
  const ask = (l: readonly number[]) =>
      c.type === "date"
        ? null
        : stepsIn(
            l.map((i) => c.raw[i] ?? ""),
            `${c.name} ${sayCol(t, c.name)}`,
          ),
    got = ask(rows);
  if (got) return { got, on: rows, out: [] };
  const out = rows.filter((i) => BLANK.test(squash(c.raw[i] ?? ""))),
    on = rows.filter((i) => !out.includes(i));
  return out.length && out.length < rows.length * 0.2 ? { got: ask(on), on, out } : { got: null, on: rows, out: [] };
}
/** Every way the table could be read so, the best first. */
export function read(t: Table, m: Material): Read | null {
  if (t.n < SMALL) return null;
  const rows = kept(t),
    text = m.wrote ?? m.text,
    S = t.cols
      .filter((c) => !c.made && !SKIP.test(c.name))
      .map((c) => ({
        c,
        head: `${c.name} ${sayCol(t, c.name)}`,
        ...stepped(t, c, rows),
      }))
      .filter((q) => q.got)
      .sort((p, q) => Number(q.got!.kind === "age") - Number(p.got!.kind === "age") || Number(!!p.c.num) - Number(!!q.c.num));
  for (const { c, got, on, out } of S) {
    const r = wide(t, c, got!, on, text) ?? long(t, c, got!, on, text);
    if (r && counts(r, t, text)) {
      const n = out.reduce(
        (a, i) => a + (r.parts.n ? [r.parts.n] : [r.parts.a, r.parts.b]).reduce((b, p) => b + (t.cols.find((q) => q.name === p)?.num?.[i] || 0), 0),
        0,
      );
      if (n > 0 && Number.isInteger(n)) r.notes.push(leftOut(squash(c.raw[out[0]!]!), n));
      const lost = [...new Set(rows.map((i) => squash(c.raw[i] ?? "")))].filter((w) => MANGLED.test(w));
      if (lost.length)
        r.notes.push(
          `A spreadsheet had turned ${lost.length > 1 ? "some of the steps" : "a step"} into a date (${lost.join(", ")}). ${lost.length > 1 ? "They are" : "It is"} read as ${lost
            .map((w) => {
              const q = step(w)!;
              return `${q.lo}\u2013${q.hi === Math.round(q.hi) ? q.hi : ""}`;
            })
            .join(" and ")}.`,
        );
      return inFives(r);
    }
  }
  const r = each(t, rows, text);
  return r ? inFives(r) : null;
}
const headOf = (t: Table, c: Col, kind: Kind) => (kind === "age" ? "Age" : cap(sayCol(t, c.name)));
function wide(t: Table, c: Col, S: NonNullable<ReturnType<typeof stepsIn>>, rows: readonly number[], text: string): Read | null {
  if (new Set(S.at).size !== S.at.length || S.at.includes(-1)) return null;
  const nums = t.cols
      .filter((q) => q !== c && !q.made && !!q.num && q.type !== "date")
      .map((q) => ({ q, ...side(sayCol(t, q.name) || q.name), raw: q.name }))
      .map((q) => ({ ...q, ...(PAIRS.some((p) => p.some((r) => r.test(side(q.raw).word))) ? side(q.raw) : {}) })),
    put = (q: Col) => {
      const v = VALS(q, rows),
        out: (number | null)[] = S.steps.map(() => null);
      S.at.forEach((k, i) => {
        out[k] = v[i]!;
      });
      return out;
    };
  const both = nums.flatMap((p, i) =>
      nums
        .slice(i + 1)
        .filter((q) => twins(p.word, q.word) && (p.year ?? "") === (q.year ?? ""))
        .map((q) => ({ p, q })),
    ),
    base = { steps: S.steps, kind: S.kind, head: headOf(t, c, S.kind) };
  if (both.length) {
    const years = [...new Set(both.map((x) => x.p.year).filter((y): y is string => !!y))].sort(),
      last = both.find((x) => x.p.year === years.at(-1) && (!x.p.q.unit || true)) ?? both[0]!,
      first = years.length > 1 ? both.find((x) => x.p.year === years[0]) : undefined,
      same = both.filter((x) => (x.p.year ?? "") === (last.p.year ?? ""));
    const use = same.find((x) => x.p.q.unit !== "%" && !/%|per ?cent|share/i.test(x.p.raw)) ?? last,
      ab = [put(use.p.q), put(use.q.q)] as const;
    // Twins of different years, or a difference beside them, change nothing: the two columns themselves are drawn.
    return settle({
      ...base,
      sides: called(use.p.word, use.q.word, text),
      a: ab[0],
      b: ab[1],
      ...(first
        ? {
            then: {
              a: put(first.p.word.toLowerCase() === use.p.word.toLowerCase() ? first.p.q : first.q.q),
              b: put(first.p.word.toLowerCase() === use.p.word.toLowerCase() ? first.q.q : first.p.q),
              name: years[0]!,
              now: years.at(-1)!,
            },
          }
        : {}),
      parts: { name: c.name, a: use.p.q.name, b: use.q.q.name },
      dp: use.p.q.dp,
      unit: use.p.q.unit ?? (/%|per ?cent/i.test(use.p.raw) ? "%" : undefined),
      notes: [
        ...nums
          .filter((x) => BLANK.test(x.word) && (x.year ?? "") === (use.p.year ?? ""))
          .flatMap((x) => {
            const n = sum(VALS(x.q, rows));
            return n > 0 && Number.isInteger(n) ? [leftOut(cap(x.word), n)] : [];
          }),
        ...(years.length > 2 ? [`The file has ${years.length} dates. The first and the last are drawn.`] : []),
      ],
    });
  }
  // Two groups by other names: counts of the same things and nothing else beside them but their sum.
  const rest = nums.filter((q) => !/^(?:total|all|both|sum|everyone|overall|persons?|)$/i.test(q.word) && !/\b(?:total|both|all)\b/i.test(q.raw));
  if (rest.length !== 2) return null;
  const [p, q] = rest as [(typeof rest)[0], (typeof rest)[0]];
  if (
    p.year ||
    q.year ||
    EVENT.test(p.word) ||
    EVENT.test(q.word) ||
    MEASURED.test(p.raw.replace(/_/g, " ")) ||
    MEASURED.test(q.raw.replace(/_/g, " ")) ||
    (p.q.unit !== q.q.unit && (p.q.unit || q.q.unit)) ||
    (p.q.unit && p.q.unit !== "%") ||
    /^[a-z]?\d*$/i.test(p.word) ||
    /^[a-z]?\d*$/i.test(q.word) ||
    p.q.dp > 1 ||
    (!new RegExp(`\\b${p.word.replace(/[^\w ]/g, ".")}`, "i").test(text) && S.kind !== "answer")
  )
    return null;
  if (
    S.kind === "band" &&
    !/\b(?:per cent|people|students?|pupils?|staff|patients?|customers?|members?|players?|runners?|visitors?|respondents?|households?|goals?|tries|points)\b|%/i.test(
      `${text} ${p.raw} ${q.raw}`,
    )
  )
    return null;
  return settle({
    ...base,
    sides: [cap(plainSide(p.raw)), cap(plainSide(q.raw))],
    a: put(p.q),
    b: put(q.q),
    parts: { name: c.name, a: p.q.name, b: q.q.name },
    dp: p.q.dp,
    unit: p.q.unit,
  });
}
/** Two columns of men and women, and the one that is their sum on every row, if there is one. */
function inTwo(t: Table, rows: readonly number[]): { sum?: Col } | null {
  const N = t.cols.filter((q) => !q.made && !!q.num && q.type !== "date");
  for (const a of N)
    for (const b of N)
      if (a !== b && sexes(side(a.name).word, side(b.name).word)) {
        const all = N.find((q) => q !== a && q !== b && rows.every((i) => q.num![i] === a.num![i]! + b.num![i]!));
        return all ? { sum: all } : {};
      }
  return null;
}
function long(t: Table, c: Col, S: NonNullable<ReturnType<typeof stepsIn>>, rows: readonly number[], text: string): Read | null {
  const words = t.cols.filter((q) => q !== c && !q.made && (sided(q) || q.type === "date" || q.type === "order" || q.type === "number")),
    sum0 = /^(?:all|both|total|persons?|people|everyone)(?: (?:sexes|persons|people|groups))?$/i;
  for (const g of words.filter(sided)) {
    const L0 = [...new Set(rows.map((i) => squash(g.raw[i] ?? "")).filter((w) => w && !sum0.test(w)))],
      none = L0.filter((w) => BLANK.test(w)),
      L = L0.length - none.length === 2 ? L0.filter((w) => !BLANK.test(w)) : L0;
    if (L.length !== 2) continue;
    const w = L.map((x) => side(x).word),
      known = twins(w[0]!, w[1]!),
      // Where men and women have a column each beside the two places, everybody is in the column of their sum.
      split = known ? null : inTwo(t, rows),
      n = t.cols.find(
        (q) =>
          (split === null || q === split.sum) &&
          q !== c &&
          q !== g &&
          !q.made &&
          !!q.num &&
          q.type !== "date" &&
          !YEAR.test(String(q.num[0])) &&
          !/\b(?:year|rank|code|id)\b/i.test(q.name) &&
          (known || !MEASURED.test(q.name.replace(/_/g, " "))) &&
          VALS(q, rows).filter((v) => v !== null).length >= rows.length * 0.7,
      );
    if (!n) continue;
    const y = t.cols.find((q) => q !== c && q !== g && q !== n && !q.made && /\b(?:year|date|census|when)\b/i.test(q.name)),
      yr = (i: number) => (y ? (YEAR.exec(y.raw[i] ?? "")?.[1] ?? "") : ""),
      years = [...new Set(rows.map(yr).filter(Boolean))].sort(),
      cell = (k: number, s: number, at: string) =>
        rows.filter((i, j) => S.at[j] === k && squash(g.raw[i] ?? "").toLowerCase() === L[s]!.toLowerCase() && yr(i) === at),
      now = years.at(-1) ?? "",
      v = VALS(n, rows),
      at = new Map(rows.map((i, j) => [i, v[j]!]));
    const grid = (when: string) => [0, 1].map((s) => S.steps.map((_, k) => cell(k, s, when))),
      G = grid(now),
      blank = none.flatMap((w) => {
        const n = rows.reduce((a, i) => a + (squash(g.raw[i] ?? "") === w && yr(i) === now ? (at.get(i) ?? 0) : 0), 0);
        return n > 0 && Number.isInteger(n) ? [leftOut(w, n)] : [];
      });
    if (G.flat().some((q) => q.length > 1) || G.flat().filter((q) => q.length).length < S.steps.length * 1.6) continue;
    const val = (q: number[][]) => q.map((l) => (l.length ? (at.get(l[0]!) ?? null) : null)),
      O = years.length > 1 ? grid(years[0]!) : null;
    const V = [val(G[0]!), val(G[1]!)],
      all = V.map(sum),
      // 318 people in one place and 146 in the other: their shapes are only alike or unlike as shares, and the write-up gives them so.
      part =
        !known &&
        !O &&
        !n.unit &&
        V.flat().every((v) => v === null || Number.isInteger(v)) &&
        Math.max(...all) > 1.25 * Math.min(...all) &&
        /%|\bper ?cent/i.test(text),
      /** Two places keep their capitals in a sentence. */ places =
        !known && (L.some((w) => new RegExp(`[a-z,] ${w.replace(/[^\\w ]/g, ".")}\\b`).test(text) && /^[A-Z]/.test(w)) || g.name === "sheet");
    if (part)
      return settle({
        steps: S.steps,
        kind: S.kind,
        head: headOf(t, c, S.kind),
        sides: [cap(L[0]!), cap(L[1]!)],
        a: V[0]!.map((v) => (v === null ? null : (100 * v) / all[0]!)),
        b: V[1]!.map((v) => (v === null ? null : (100 * v) / all[1]!)),
        parts: { name: c.name, by: g.name, n: n.name },
        ...(places ? { places: true } : {}),
        dp: 1,
        unit: "%",
        notes: [
          ...blank,
          `${cap(L[0]!)} has ${all[0]!.toLocaleString("en-GB")} in all and ${L[1]!} ${all[1]!.toLocaleString("en-GB")}, so each is drawn as shares of its own total.`,
        ],
      });
    return settle({
      steps: S.steps,
      kind: S.kind,
      head: headOf(t, c, S.kind),
      sides: known ? called(w[0]!, w[1]!, text) : [cap(L[0]!), cap(L[1]!)],
      a: V[0]!,
      b: V[1]!,
      ...(places ? { places: true } : {}),
      ...(O && !O.flat().some((q) => q.length > 1) ? { then: { a: val(O[0]!), b: val(O[1]!), name: years[0]!, now } } : {}),
      parts: { name: c.name, by: g.name, n: n.name },
      dp: n.dp,
      unit: n.unit ?? (/%|per ?cent/i.test(n.name) ? "%" : undefined),
      notes: [...blank, ...(years.length > 2 ? [`The file has ${years.length} dates. The first and the last are drawn.`] : [])],
    });
  }
  return null;
}
/** A row for each person, with an age and one of two groups. */
function each(t: Table, rows: readonly number[], text: string): Read | null {
  if (rows.length < 30) return null;
  const age = t.cols.find(
    (c) =>
      !c.made &&
      !!c.num &&
      c.type !== "date" &&
      /^(?:age|ages|age[ _](?:in[ _])?(?:years|yrs)|age[ _]at[ _]\w+|patient[ _]age)(?:\s*\(.*\))?$/i.test(squash(c.name)),
  );
  if (!age) return null;
  if (
    !/\bpyramid\b/i.test(text) &&
    !(
      t.cols.filter((c) => !c.made && c.type !== "label" && !SKIP.test(c.name)).length <= 3 &&
      /\bage (?:and|by|structure|profile|bands?|groups?)\b|\bages? of\b|\bolder\b|\byounger\b|\baged\b/i.test(text)
    )
  )
    return null;
  const by = t.cols.find((c) => {
    if (c.made || !sided(c)) return false;
    const L = [...new Set(rows.map((i) => squash(c.raw[i] ?? "").toLowerCase()).filter(Boolean))].filter(
      (w) => rows.filter((i) => squash(c.raw[i] ?? "").toLowerCase() === w).length > rows.length * 0.03,
    );
    return L.length === 2 && sexes(L[0]!, L[1]!);
  });
  if (!by) return null;
  const V = VALS(age, rows),
    L = [...new Set(rows.map((i) => squash(by.raw[i] ?? "").toLowerCase()).filter(Boolean))]
      .filter((w) => sexes(w, "f") || sexes(w, "m"))
      .filter((w, i, l) => l.findIndex((q) => q === w) === i)
      .slice(0, 2);
  if (L.length < 2) return null;
  const have = V.filter((v): v is number => v !== null);
  if (have.some((v) => v < 0 || v > 115)) return null;
  const w = Math.max(...have) - Math.min(...have),
    step1 = w <= 14 ? 1 : w / 5 < 5 ? 2 : rows.length < 80 && w > 45 ? 10 : 5;
  if (w < 5) return null;
  const a0 = Math.floor(Math.min(...have) / step1),
    a1 = Math.floor(Math.max(...have) / step1),
    steps: Step[] = Array.from({ length: a1 - a0 + 1 }, (_, k) => ({
      name: step1 === 1 ? String(a0 + k) : `${(a0 + k) * step1}\u2013${(a0 + k + 1) * step1 - 1}`,
      lo: (a0 + k) * step1,
      hi: (a0 + k + 1) * step1,
    }));
  if (steps.length < SMALL) return null;
  const side1 = (s: number) =>
      steps.map(
        (q) => rows.filter((i, j) => V[j] !== null && V[j]! >= q.lo && V[j]! < q.hi && squash(by.raw[i] ?? "").toLowerCase() === L[s]).length,
      ),
    gone = rows.filter((i, j) => V[j] === null || !L.includes(squash(by.raw[i] ?? "").toLowerCase())).length;
  return settle({
    steps,
    kind: "age",
    head: "Age",
    sides: called(L[0]!, L[1]!, text),
    a: side1(0),
    b: side1(1),
    parts: { name: age.name, by: by.name },
    notes: [
      ...(gone ? [`${gone} with no age or no sex in the file ${gone > 1 ? "are" : "is"} left out.`] : []),
      ...(step1 > 1 ? [`Their ages are put together in ${step1 === 2 ? "twos" : step1 === 5 ? "fives" : "tens"}.`] : []),
    ],
  });
}

/* ---------------- what is counted ---------------- */

const PEOPLE =
  "patients|people|residents|pupils|students|staff|employees|members|players|goals|points|tries|respondents|visitors|customers|voters|prisoners|workers|nurses|teachers|volunteers|runners|swimmers|users|passengers|clients|donors|participants|households|children|adults|deaths|cases|births|births|birds|deer|fish|trees|animals|doctors|academics|candidates|apprentices|graduates|answers";
/** "8,419 patients", in the write-up's own word for them. */
export function thing(r: Read, t: Table, m: Material, measure = ""): string {
  const text = `${m.wrote ?? m.text} `,
    all = Math.round(sum(r.a) + sum(r.b)),
    near = r.share ? null : new RegExp(`\\b${String(all).replace(/\B(?=(\d{3})+(?!\d))/g, ",?")} (?:[a-z]+ )?(${PEOPLE})\\b`, "i").exec(text),
    heads = [measure, r.parts.n ?? "", ...(t.over ?? []), t.caption ?? "", r.parts.a ?? ""].join(" "),
    said = new RegExp(`\\b(${PEOPLE})\\b`, "i").exec(heads);
  if (near) return near[1]!.toLowerCase();
  if (said && !(r.kind === "answer" && said[1]!.toLowerCase() === "staff")) return said[1]!.toLowerCase();
  const goals = /^(?:for|scored)$/i.test(r.sides[0]) || /^(?:for|scored)$/i.test(r.sides[1]);
  if (goals) return new RegExp("\\b(goals|points|tries)\\b", "i").exec(text)?.[1]?.toLowerCase() ?? "goals";
  if (r.kind === "answer") return new RegExp(`\\b(${PEOPLE.replace("answers", "xx")})\\b`, "i").exec(text)?.[1]?.toLowerCase() ?? "people";
  const many = [...text.matchAll(new RegExp(`\\b(${PEOPLE})\\b`, "gi"))]
      .map((q) => q[1]!.toLowerCase())
      .filter((w) => !/^(?:children|adults|cases|deaths|births)$/.test(w)),
    top = [...new Set(many)].sort((p, q) => many.filter((w) => w === q).length - many.filter((w) => w === p).length)[0];
  return top ?? "people";
}
/** The rows as the picture's own data and settings. */
export function laid(r: Read, what: string): { data: { rows: number; cols: Column[] }; set: NonNullable<Recipe["set"]> } {
  const unit = r.share ? "%" : undefined,
    col = (n: string, v: (number | null)[]) => made(n, v, r.dp, unit),
    T = r.then;
  return {
    data: {
      rows: r.steps.length,
      cols: [
        groups(
          "name",
          r.steps.map((q) => q.name),
        ),
        col("a", r.a),
        col("b", r.b),
        ...(T ? [col("a0", T.a), col("b0", T.b)] : []),
      ],
    },
    set: {
      kind: r.kind,
      what,
      left: r.sides[0],
      right: r.sides[1],
      lo: r.steps.map((q) => q.lo),
      hi: r.steps.map((q) => q.hi),
      ...(r.steps[0]!.open ? { from: true } : {}),
      ...(r.steps.at(-1)!.open ? { on: true } : {}),
      ...(r.share ? { share: r.share } : {}),
      ...(r.places ? { places: true } : {}),
      ...(T ? { then: T.name, now: T.now } : {}),
    },
  };
}
