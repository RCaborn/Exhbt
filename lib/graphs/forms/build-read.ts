import { cellNumber, headingUnit, isUnit, normaliseUnit, parseDay } from "../num";
import { about, cap, squash } from "./kit";
import type { Material, Table } from "./types";

/**
 * Reading a table for `build`: the cells as a person sees them, with the totals and headings the table's own reader leaves out, since here they are what
 * everything has to add up to. A total is never taken on trust: every row between has to come to it, or `gap` says by how much it misses.
 */
export type Step = {
  name: string;
  v: number;
  /** Before and after, and whether more of it adds or takes away, where the file compares two states. */ x?: number;
  y?: number;
  way?: 1 | -1;
  /** A total on the way: "Gross profit". */ stop?: boolean;
};
export type Way = {
  kind: "states" | "list";
  from: string;
  to: string;
  a: number;
  b: number;
  steps: Step[];
  /** The order the rows came in is part of what they say. */ own: boolean;
  dp: number;
  unit?: string;
  /** The unit of the levels, where the steps have another: dBm and dB. */ level?: string;
  /** What is counted: "profit", "people". */ what: string;
  noun?: string;
  gap: number;
  notes: string[];
  col: string;
  rowName: string;
};

export type Cells = { heads: string[]; body: string[][]; unit: (c: number) => string | undefined };
const low1 = (t: string) => squash(t).toLowerCase();
/** Headings on two lines, "YE Mar" twice and the years under it: the second line is words and years, and no amount. */
function twoRows(heads: string[], body: string[][]): [string[], string[][]] {
  const r = body[0]?.map(squash) ?? [],
    years = r.flatMap((v, c) => (/^(?:19|20)\d\d(?:[/-]\d\d)?$/.test(v) ? [c] : []));
  if (
    years.length < 2 ||
    body.length < 5 ||
    new Set(years.map((c) => r[c])).size < years.length ||
    r.some((v, c) => /^[^a-z]*\d/i.test(v) && !years.includes(c))
  )
    return [heads, body];
  // A year is an amount in a column of years. Under two of them stand amounts of another size.
  if (body.slice(1).some((q) => years.some((c) => /^(?:19|20)\d\d$/.test(squash(q[c] ?? ""))))) return [heads, body];
  return [
    heads.map((h, c) => (years.includes(c) ? squash(`${/^Column \d+$/i.test(h) ? "" : h.replace(/ \d$/, "")} ${r[c]}`) : r[c] || h)),
    body.slice(1),
  ];
}
/** The table's rows as they stand in the file, totals and headings and all. */
export function cellsOf(t: Table, m: Material): Cells {
  const same = (m.grids ?? []).find((q) => q.from.file === t.from.file && q.from.part === t.from.part && q.from.kind === t.from.kind),
    own = t.cols.filter((c) => !c.made),
    wants = own.map((c) => low1(c.name)),
    over = same?.cells[0]?.filter(Boolean).length === 1 ? same.cells[0].join(" ") : "";
  const at =
    same && !t.turned
      ? same.cells.slice(0, 12).findIndex((r) => {
          const l = r.map(low1);
          return (
            wants.filter((w) => l.some((c) => c && (c === w || c.startsWith(w) || w.startsWith(c)))).length >=
            Math.max(2, Math.ceil(wants.length * 0.6))
          );
        })
      : -1;
  let heads = (at < 0 ? own.map((c) => c.name) : same!.cells[at]!.map(squash)).map((h) => h.replace(/_/g, " ")),
    body =
      at < 0
        ? [...Array.from({ length: t.n }, (_, i) => own.map((c) => c.raw[i] ?? "")), ...(t.sums ?? [])]
        : same!.cells.slice(at + 1).filter((r) => r.some(Boolean));
  [heads, body] = twoRows(heads, body);
  // Headings that look like numbers ("\u00a3000", "-20%") are taken for a row by the table's own reader.
  const lost =
    heads.every((h) => /^Column \d+$/i.test(h)) &&
    body.length > 3 &&
    /[a-z]{3}/i.test(body[0]![0] ?? "") &&
    body[0]!.slice(1).every((c) => c && !/^[-+\u2212]?\d[\d,.]*$/.test(c));
  if (lost) {
    heads = body[0]!.map((h) => squash(h));
    body = body.slice(1);
    const H = heads;
    return {
      heads,
      body,
      unit: (c) =>
        body.map((r) => cellNumber(r[c] ?? "", false, true)?.unit).find(Boolean) ??
        (/^[-+\u2212\u00b1]?\d+(?:\.\d+)?\s?%$/.test(H[c] ?? "")
          ? undefined
          : /^[\u00a3$\u20ac]\s?'?000s?$/.test(H[c] ?? "")
            ? `${H[c]![0]}k`
            : headingUnit(H[c] ?? "").unit),
    };
  }
  const said = [...heads, over, t.caption ?? "", ...(t.over ?? [])].map(
    (h) => /[(,]\s?([£$€](?:k|m|bn|'?000s?)?|[a-zA-Z%°/]{1,8})\)?\s*$/.exec(squash(h))?.[1],
  );
  const adverse = (u?: string) => (u && /^[AF]$/.test(u) ? undefined : u);
  return {
    heads,
    body,
    unit: (c) =>
      adverse(
        own.find((q) => low1(q.name.replace(/_/g, " ")) === low1(heads[c] ?? ""))?.unit ??
          own.map((q) => q.unit).find((u) => u && /^[£$€]/.test(u)) ??
          body.map((r) => cellNumber(r[c] ?? "", false, true)?.unit).find(Boolean) ??
          [said[c], ...said]
            .filter(Boolean)
            .map((u) => u!)
            .find((u) => /^[£$€]/.test(u) || /^(?:kWh|MWh|GJ|MJ|kJ|W|kW|dB|dBm|kg|t|MtCO2e|tCO2e|min|s|h|mm|cm|m|km|ml|l|g|mg)$/.test(u)),
      ),
  };
}
/** The same amounts in full, for a file in thousands and a title that says \u00a3410,000. */
export const inFull = <T extends { key: string; value: number; dp: number; unit?: string; says: string }>(l: T[]): T[] => {
  const seen = new Set<string>();
  return [
    ...l,
    ...l.flatMap((f) => {
      const u = /^([\u00a3$\u20ac])(k|m|bn)$/.exec(f.unit ?? "");
      if (!u || seen.size > 60) return [];
      seen.add(f.key);
      return [{ ...f, key: `full:${f.key}`, value: Math.round(f.value * { k: 1e3, m: 1e6, bn: 1e9 }[u[2] as "k" | "m" | "bn"]), dp: 0, unit: u[1] }];
    }),
  ];
};
/** "Heat pumps cut more than flights did": what a title sets against another has to be the larger of the two, or the smaller where it says less. */
export function against(t: string, names: readonly string[], size: (n: string) => number): string | null {
  const m = /\b(more|further|bigger|larger|longer|less|fewer|smaller)\b[^,;]{0,30}?\bthan\b/i.exec(t);
  if (!m) return null;
  const a = about(names, t.slice(0, m.index)),
    b = about(names, t.slice(m.index + m[0].length)).filter((n) => !a.includes(n)),
    sum = (l: string[]) => Math.abs(l.reduce((x, n) => x + size(n), 0));
  if (!a.length || !b.length) return null;
  return (/less|fewer|smaller/i.test(m[1]!) ? sum(a) < sum(b) : sum(a) > sum(b))
    ? null
    : `the title sets ${a.join(" and ")} against ${b.join(" and ")} the wrong way round`;
}
/** The unit the write-up gives one of these numbers, where the file gives none: "\u00a311,650" for a cell that says 11,650. */
export const unitSaid = (m: Material, vals: readonly number[]): string | undefined => {
  const V = new Set(vals.map((v) => Math.abs(v)).filter((v) => v >= 10)),
    U = new Set(
      m.said
        .filter((q) => V.has(Math.abs(q.value)))
        .map((q) => (q.cell && /^[AF]$/.test(q.unit ?? "") ? "" : q.unit))
        .filter((u) => u && u !== "%" && u !== "x"),
    );
  return U.size === 1 ? [...U][0] : undefined;
};
/** What a heading counts, or nothing where it is a unit or a word for any number. */
const counted = (h: string): string => {
  const w = low1(h.replace(/[(,].*$/, ""));
  return !w ||
    /[\u00a3$\u20ac\d]/.test(w) ||
    isUnit(h.trim().split(/\s+/)[0]!) ||
    /^(?:amount|value|figure|number|total|result|quantity|sum|count)s?$/.test(w)
    ? ""
    : w;
};
export type Num = { v: number; dp: number; tail?: string };
/** A cell as a number: "(2,300)" is a loss, and "9,300 A" is adverse. */
export const num = (raw: string | undefined): Num | null => {
  const s = squash(raw ?? "").replace(/^\+/, ""),
    f = /^(.*?\d[\d,.]*\)?)\s*\(?(A|F|adv(?:erse)?|fav(?:ourable)?)\.?\)?$/i.exec(s),
    c = cellNumber(f ? f[1]! : s, false, true);
  return c ? { v: c.v, dp: c.dp, ...(f ? { tail: f[2]![0]!.toUpperCase() } : {}) } : null;
};

const INCOME = /\b(?:incomes?|revenues?|sales|turnover|receipts?|funding|fundraising|takings|money in|inflows?|gains?|earnings)\b/i,
  COST = /\b(?:costs?|expen[sd]\w*|overheads?|outgoings?|spend(?:ing)?|payments?|money out|outflows?|purchases|wages)\b/i;
export const SUM =
  /^(?:(?:grand |sub-?\s?)?totals?\b|gross (?:profit|margin|surplus)|(?:net |operating |pre-?tax |overall |final |retained )?(?:profit|surplus|deficit|loss|result|balance|margin|income after|cash ?flow)\b|contribution$|net (?:total|change|position|movement|assets|worth)|overall\b|EBITDA|EBIT\b|sum\b|bottom line)/i;
/** "Before 5pm" and "After 5pm" are two parts of one day, and no change from one to the other. */
const BEFORE =
    /\b(?:budget(?:ed)?|plan(?:ned)?|forecast|target|expected|estimated?|standard|last year|previous|prior|before(?!\s+(?:\d{1,2}(?:[:.]\d\d)?\s?[ap]\.?m\b|\d{1,2}:\d\d|noon\b|midday\b|midnight\b|lunch\b|dark\b))|baseline|old|start|opening|was|first)\b/i,
  AFTER =
    /\b(?:actuals?|outturn|spent|this year|current|now|after(?!\s+(?:\d{1,2}(?:[:.]\d\d)?\s?[ap]\.?m\b|\d{1,2}:\d\d|noon\b|midday\b|midnight\b|lunch\b|dark\b))|new|end|closing|latest|final|last|second|follow-?up)\b/i;
const DIFF = /\b(?:variances?|effects?|impact|change|difference|diff|movement|variation|contribution|gap|delta|over|under|\+\/-)\b|^\u0394/i,
  FLAG =
    /^(?:f\s?\/\s?a|a\s?\/\s?f|fav.*adv.*|adv.*fav.*|favourable\??|adverse\??|direction|in ?\/ ?out|sign|\+ ?\/ ?[-\u2212]|type|kind|category|section|add or (?:less|take away))$/i;
const year = (h: string): number | null => {
  const m = /\b((?:19|20)\d\d)(?:\s?[/\u2013-]\s?\d\d(?:\d\d)?)?\b/.exec(h);
  // "FY24" and "Y/E 25" are years, and so are "Year 1" and "Year 2" beside one another.
  const s = m ? null : /^(?:(?:FY|YE|Y\/E) ?['\u2019]?(\d\d)|(?:year|yr) ?([1-9]))$/i.exec(h.replace(/_/g, " ").trim());
  return m ? Number(m[1]) : s ? Number(s[1] ?? s[2]) : null;
};

/** The one way of adding and taking away that brings every set of numbers to its total, or null where there is none, or more than one. */
export function signs(sets: readonly number[][], totals: readonly number[], tol: number, fixed: readonly (1 | -1 | 0)[] = []): (1 | -1)[] | null {
  const n = sets[0]?.length ?? 0,
    free = Array.from({ length: n }, (_, i) => i).filter((i) => !fixed[i] && sets.some((s) => s[i] !== 0));
  if (free.length > 14 || !n) return null;
  let got: (1 | -1)[] | null = null;
  for (let q = 0; q < 1 << free.length; q++) {
    const w = Array.from({ length: n }, (_, i): 1 | -1 => (fixed[i] ? (fixed[i] as 1 | -1) : 1));
    free.forEach((i, k) => {
      if ((q >> k) & 1) w[i] = -1;
    });
    if (sets.every((s, k) => Math.abs(s.reduce((a, v, i) => a + v * w[i]!, 0) - totals[k]!) <= tol)) {
      if (got) return null;
      got = w;
    }
  }
  // With many free signs some sum or other lands on any total: the numbers have to be fine enough that it can't be luck.
  const fine = sets.reduce((p, s) => p * Math.max(1, s.reduce((a, v) => a + Math.abs(v), 0) / Math.max(tol, 1e-9)), 1);
  return got && fine > 25 * 2 ** free.length ? got : null;
}
const tolOf = (dp: number, n: number) => 0.5 * 10 ** -dp * (n + 1) + 1e-9,
  sum = (l: readonly number[]) => l.reduce((a, b) => a + b, 0);
const dpIn = (l: readonly (Num | null)[]) => Math.max(0, ...l.map((q) => q?.dp ?? 0));
const saysAll = (text: string, vs: readonly number[]) => {
  const t = text.replace(/(\d),(?=\d{3}\b)/g, "$1");
  return vs.every((v) => new RegExp(`(?:^|[^\\d.])${String(Math.abs(Number(v.toFixed(3)))).replace(".", "\\.")}(?![\\d]|\\.\\d)`).test(t));
};
const listed = (heads: string[], body: string[][]) =>
  heads.map((_, c) => ({ c, n: body.filter((r) => num(r[c])).length, words: body.filter((r) => squash(r[c] ?? "") && !num(r[c])).length }));
const bareYear = (h: string) => squash(h.replace(/\b(?:19|20)\d\d\b/g, "").replace(/\b(?:in|at|for|of|on)\s*$/i, "")).toLowerCase();
const DONE = /^(?:budget|plan|forecast|target)$/i,
  state = (h: string, thing: string): string => {
    const q = squash(h.replace(/\s*[(,]?\s?[£$€](?:k|m|'?000s?)?\)?\s*$/, "")),
      y = year(q);
    return y && thing === "Total" && plainNoun(bareYear(q))
      ? q[0]!.toUpperCase() + q.slice(1)
      : y && q.length < 9
        ? `${thing}, ${q}`
        : DONE.test(q)
          ? `${{ budget: "Budgeted", plan: "Planned", forecast: "Forecast", target: "Target" }[q.toLowerCase()]} ${thing.toLowerCase()}`
          : /^(?:actuals?|outturn)$/i.test(q)
            ? `Actual ${thing.toLowerCase()}`
            : y && /^[A-Z]{2}/.test(q)
              ? `${thing}, ${q}`
              : `${thing}, ${q.toLowerCase()}`;
  };

/** A line for each thing in two states, budget and actual or one year and the next, with the total of each. */
function states(t: Table, m: Material, C: Cells): Way | null {
  const { heads, body } = C,
    L = listed(heads, body),
    lab = L.find((q) => q.words >= 3 && q.words > q.n)?.c;
  if (lab === undefined) return null;
  const N = L.filter(
    (q) =>
      q.c > lab && q.n >= 3 && !DIFF.test(heads[q.c]!) && !/%|\bper ?cent|\bshare\b|\brank\b|^(?:code|nominal|nom|ref|id|a\/c)\b/i.test(heads[q.c]!),
  ).map((q) => q.c);
  let pair: [number, number] | null = null;
  for (const a of N)
    for (const b of N) {
      if (pair || a === b) continue;
      const A = heads[a]!,
        B = heads[b]!,
        ya = year(A),
        yb = year(B);
      if (ya && yb ? ya < yb && N.length === 2 : BEFORE.test(A) && AFTER.test(B) && !AFTER.test(A.replace(BEFORE, ""))) pair = [a, b];
    }
  if (!pair) return null;
  const [X, Y] = pair;
  const kind = heads.findIndex(
    (h, c) =>
      c !== lab &&
      c !== X &&
      c !== Y &&
      body.filter((r) => INCOME.test(r[c] ?? "") || COST.test(r[c] ?? "") || /^(?:in|out|\+|-|\u2212|cr|dr)$/i.test(squash(r[c] ?? ""))).length >=
        3 &&
      !num(body.find((r) => r[c])?.[c]),
  );
  type R = { name: string; x: Num; y: Num; way: 1 | -1 | 0; sum: boolean };
  let part = "";
  const rows: R[] = [];
  for (const r of body) {
    const name = squash(r[lab] ?? ""),
      x = num(r[X]),
      y = num(r[Y]);
    if (!name) continue;
    if (!x || !y) {
      if (!x && !y) part = name;
      continue;
    }
    const of = kind >= 0 ? squash(r[kind] ?? "") : part,
      way =
        /^(?:in|\+|cr)$/i.test(of) || (INCOME.test(of) && !COST.test(of))
          ? 1
          : /^(?:out|-|\u2212|dr)$/i.test(of) || (COST.test(of) && !INCOME.test(of))
            ? -1
            : 0;
    rows.push({ name, x, y, way, sum: SUM.test(name) });
  }
  const lines = rows.filter((r) => !r.sum),
    last = rows.at(-1),
    end = last?.sum && !/^(?:sub-?\s?)?totals? (?:incomes?|costs?|expen|revenue|spend)/i.test(last.name) ? last : undefined;
  if (lines.length < 3 || lines.length > 40) return null;
  const xs = lines.map((r) => r.x.v),
    ys = lines.map((r) => r.y.v),
    dp = dpIn(rows.flatMap((r) => [r.x, r.y])),
    tol = tolOf(dp, lines.length),
    typed = lines.every((r) => r.way),
    plus = lines.map(() => 1 as const),
    notes: string[] = [];
  let way: (1 | -1)[] | null = null,
    a = 0,
    b = 0,
    gap = 0,
    thing = "";
  const comes = (w: readonly number[], l: number[]) => sum(l.map((v, i) => v * w[i]!));
  if (end) {
    a = end.x.v;
    b = end.y.v;
    const owes = /\b(?:deficit|loss)\b/i.test(end.name) && a > 0 && b > 0 ? -1 : 1;
    a *= owes;
    b *= owes;
    // "NET PROFIT before tax" is a heading's way to write it.
    thing = owes < 0 ? "Result" : /\b[A-Z]{3,} [A-Z]{3,}\b/.test(end.name) ? cap(end.name.toLowerCase()) : end.name;
    const T = typed ? lines.map((r) => r.way as 1 | -1) : null,
      near = (w: readonly number[]) => Math.abs(comes(w, xs) - a) <= tol && Math.abs(comes(w, ys) - b) <= tol;
    way =
      T && near(T)
        ? T
        : near(plus)
          ? plus
          : (signs(
              [xs, ys],
              [a, b],
              tol,
              lines.map((r) => r.way),
            ) ?? T);
    // One state adds up and the other doesn't: the lines are read from the first, and the person is asked about the second.
    if (!way && !/^(?:total|sum|overall)\b/i.test(end.name))
      way =
        signs(
          [xs],
          [a],
          tol,
          lines.map((r) => r.way),
        ) ??
        signs(
          [ys],
          [b],
          tol,
          lines.map((r) => r.way),
        );
    if (!way) return null;
    gap = b - a - comes(way, ys) + comes(way, xs);
    if (Math.abs(comes(way, xs) - a) > tol && Math.abs(gap) <= tol) gap = comes(way, xs) - a;
  } else {
    way = typed && new Set(lines.map((r) => r.way)).size === 2 ? lines.map((r) => r.way as 1 | -1) : plus;
    a = comes(way, xs);
    b = comes(way, ys);
    const text = m.wrote ?? m.text;
    if (!saysAll(text, [a, b])) return null;
    thing = way === plus ? "Total" : /\bsurplus\b/i.test(text) ? "Surplus" : /\bprofit\b/i.test(text) ? "Profit" : "Balance";
    notes.push(`The file gives no total, so both are added up from its ${lines.length} lines.`);
  }
  if (/^(?:total|overall|sum)$/i.test(thing)) thing = "Total";
  if (Math.abs(b - a) <= tol || [X, Y].some((c) => C.unit(c) === "%")) return null;
  const own = lines.every((r) => /^\s*(?:\d+[.)]|stage|step|phase)\b/i.test(r.name));
  const steps = lines.map((r, i): Step => ({ name: r.name, x: r.x.v, y: r.y.v, way: way![i]!, v: way![i]! * (r.y.v - r.x.v) }));
  const noun = bareYear(heads[X]!) === bareYear(heads[Y]!) && thing === "Total" ? plainNoun(bareYear(heads[X]!)) : undefined;
  return {
    kind: "states",
    from: state(heads[X]!, thing),
    to: state(heads[Y]!, thing),
    a,
    b,
    steps,
    own,
    dp,
    unit: C.unit(X) ?? C.unit(Y),
    ...(noun ? { noun } : {}),
    what: thing === "Total" ? "the total" : thing.toLowerCase(),
    gap: Math.abs(gap) <= tol ? 0 : gap,
    notes,
    col: heads[Y]!,
    rowName: t.rowName,
  };
}

const START =
    /\b(?:start(?:ing)?|open(?:ing|ed)|begin(?:ning|s)?|initial|first|original|baseline|budget(?:ed)?|before|population|balance|input|intake|put in(?:to)?|entering|supplied|delivered|burned|launched?|transmit(?:ter|ted)|sales|revenue|turnover|gross|total|brought forward|in stock|stock|(?:19|20)\d\d)\b/i,
  TAKES =
    /\b(?:less|minus|deaths?|died|left|leavers?|leav\w+|lost|loss(?:es)?|leak\w*|losing|out|outflows?|emigra\w+|moved away|withdrawn|sold|used|spent|cost\w*|cancel\w*|expired|removed|paid|tax(?:es)?|expenses?|wages|rent|escap\w+|waste[d]?|attenuation|write-?offs?|refunds?)\b/i,
  GIVES =
    /\b(?:plus|add(?:ed)?|births?|born|join\w*|(?:moved|let|paid|carried|brought) in|^in|in$|inflows?|immigra\w+|arriv\w+|new|hired|gain(?:s|ed)?|received|bought|delivered|income|grants?|donations?|amplifier|returned)\b/i;
const YEARS = /\b(?:19|20)\d\d\b/,
  plainNoun = (h: string) => {
    const as = squash(h.replace(/_/g, " "));
    if (
      /^(?:[A-Za-z\u00b3\u00b2\d]{1,10} (?:an?|per) (?:second|minute|hour|day|week|month|year|person|head)|(?:kt|Mt|t|kg|g|tonnes) ?CO2e?)$/.test(as)
    )
      return as;
    const w = low1(h.replace(/[(,].*$/, ""));
    return /^(?:people|persons?|residents|students|members|pupils|staff|employees|households|animals|birds|fish|trees|items|books|patients|users|customers|units|jobs|homes|cells|cases|cattle|cows|sheep|pigs|hens|beds|cars|bikes|volunteers|subscribers|followers|visitors|tenants|houses|shops|loans|copies|species)$/.test(
      w,
    )
      ? w
      : undefined;
  };
const thingOf = (names: [string, string], head: string): string => {
  const w = (n: string) =>
      new Set(
        low1(n)
          .replace(/[^a-z\s]/g, " ")
          .split(/\s+/)
          .filter(
            (q) =>
              q.length > 3 &&
              !/^(?:start|starting|opening|closing|ending|final|initial|from|with|begin|beginning|years?|months?|weeks?|days?|term|season|quarter|after|before)$/.test(
                q,
              ),
          ),
      ),
    a = w(names[0]),
    b = w(names[1]),
    both = [...a].filter((q) => b.has(q));
  return both.length
    ? both.join(" ")
    : (/\b(?:effect|impact|change|contribution|variance)s? (?:on|to|in) (.+)$/i
        .exec(head)?.[1]
        ?.toLowerCase()
        .replace(/[(,].*$/, "")
        .trim() ?? "");
};

/** A day, a month or a bare number: a run over time, whose order is the point, belongs to a line. */
const dated = (n: string) => parseDay(n) !== null || /^(?:(?:day|week|month|year|period|quarter|q)\s?)?\d+$/i.test(n);
/** A list that opens with a total, takes away and adds, and closes on another: a population between two counts, energy through a house, sales down to profit. */
function chain(t: Table, m: Material, C: Cells): Way | null {
  const { heads, body } = C,
    L = listed(heads, body),
    lab = L.find((q) => q.words >= 4 && q.words > q.n)?.c;
  if (lab === undefined || body.length < 4 || body.length > 30) return null;
  const flag = heads.findIndex((h, c) => c !== lab && FLAG.test(h) && !num(body[1]?.[c]));
  const cols = L.filter((q) => q.c > lab && q.n >= 4 && !/%|\bper ?cent|\bshare\b|^(?:no|number|year|order)\.?$/i.test(heads[q.c]!)).map((q) => q.c);
  if (!cols.length || cols.length > 3) return null;
  // The change at each step with where it leaves you: the one column has to follow from the other all the way down.
  for (const c of cols)
    for (const l of cols) {
      if (c === l) continue;
      const R = body.map((r) => ({ name: squash(r[lab] ?? ""), c: num(r[c]), l: num(r[l]) })).filter((r) => r.name && r.l);
      if (R.length < 4 || R.length > 16 || R.filter((r) => dated(r.name)).length > 1) continue;
      const dp = dpIn(R.flatMap((r) => [r.c, r.l])),
        at = R.findIndex((r) => r.c && r.c.v !== 0);
      if (at < 0 || !R.slice(1).every((r, i) => Math.abs(R[i]!.l!.v + (r.c?.v ?? 0) - r.l!.v) <= 1.6 * 10 ** -dp) || !R.some((r) => r.c && r.c.v < 0))
        continue;
      const open = !R[0]!.c || R[0]!.c.v === 0 || Math.abs(R[0]!.c.v - R[0]!.l!.v) < 1e-9,
        rest = open ? R.slice(1) : R,
        tail = rest.at(-1)!,
        ends = !tail.c || tail.c.v === 0,
        st = (ends ? rest.slice(0, -1) : rest).filter((r) => r.c),
        a = open ? R[0]!.l!.v : R[0]!.l!.v - R[0]!.c!.v,
        thing = thingOf([R[0]!.name, tail.name], heads[c]!) || counted(heads[l]!),
        u1 = C.unit(c),
        u2 = C.unit(l);
      if (st.length < 3) continue;
      return {
        kind: "list",
        from: open ? R[0]!.name : "At the start",
        to: ends ? tail.name : "At the end",
        a,
        b: tail.l!.v,
        steps: st.map((r) => ({ name: r.name, v: r.c!.v })),
        own: true,
        dp,
        unit: u1 ?? u2,
        ...(u1 && u2 && u1 !== u2 ? { level: u2 } : {}),
        what: thing,
        gap: 0,
        notes: [],
        col: heads[l]!,
        rowName: t.rowName,
      };
    }
  for (const c of cols) {
    if (cols.length > 1 && !DIFF.test(heads[c]!)) continue;
    const R = body
      .map((r) => ({ name: squash(r[lab] ?? ""), n: num(r[c]), flag: flag >= 0 ? squash(r[flag] ?? "") : "" }))
      .filter((r) => r.name && r.n);
    if (R.length < 4 || R.length > 26 || R.slice(1, -1).filter((r) => dated(r.name)).length > 1) continue;
    const dp = dpIn(R.map((r) => r.n)),
      first = R[0]!,
      last = R.at(-1)!,
      mid = R.slice(1, -1),
      signed = R.some((r) => r.n!.v < 0),
      noun = plainNoun(heads[c]!),
      unit = C.unit(c);
    if (unit === "%" || mid.length < 2) continue;
    const tol = tolOf(dp, mid.length),
      wayOf = (r: (typeof R)[number]): 1 | -1 | 0 => {
        const f = r.flag || r.name;
        return /^(?:in|\+|add|plus|f|fav.*|cr)$/i.test(r.flag) || r.n!.tail === "F"
          ? 1
          : /^(?:out|-|\u2212|less|minus|a|adv.*|dr)$/i.test(r.flag) || r.n!.tail === "A"
            ? -1
            : TAKES.test(f) && !GIVES.test(f)
              ? -1
              : GIVES.test(f) && !TAKES.test(f)
                ? 1
                : 0;
      };
    // Totals on the way ("Gross profit") are no steps of their own.
    const make = (ways: readonly (1 | -1)[] | null): { steps: Step[]; gap: number } => {
      let at = first.n!.v;
      const steps: Step[] = [];
      mid.forEach((r, i) => {
        const v = ways ? ways[i]! * Math.abs(r.n!.v) : r.n!.v;
        if (SUM.test(r.name) && Math.abs(r.n!.v - at) <= tol) steps.push({ name: r.name, v: r.n!.v, stop: true });
        else {
          steps.push({ name: r.name, v });
          at += v;
        }
      });
      return { steps, gap: last.n!.v - at };
    };
    const total = /^(?:(?:grand |sub-?\s?)?totals?|sum|overall|net (?:change|effect|total|movement))\b/i,
      kin = thingOf([first.name, last.name], ""),
      opens =
        (!total.test(last.name) && (START.test(first.name) || (!!kin && kin !== "total"))) ||
        (START.test(first.name) && !TAKES.test(first.name) && Math.abs(first.n!.v) > Math.max(...mid.map((r) => Math.abs(r.n!.v))) && signed);
    const left =
        /\b(?:left|remain\w*|net|clos\w+|end(?:ing|s)?|final\w*|useful|useable|usable|kept|after|reach\w*|delivered|carried forward|(?:19|20)\d\d)\b/i.test(
          last.name,
        ),
      spoken = mid.filter((r) => SUM.test(r.name) || wayOf(r)).length * 2 >= mid.length;
    // A whole and its parts comes out even too, whichever part stands last: with no sign typed, the words have to say that something was taken away.
    if (!signed && !spoken && !left && !kin) continue;
    let q = signed || !mid.some((r) => TAKES.test(r.name) || r.flag) ? make(null) : { steps: [] as Step[], gap: NaN };
    if (opens && !signed && !mid.some((r) => r.flag || r.n!.tail || wayOf(r) > 0) && mid.some((r) => wayOf(r) < 0)) {
      const all = make(mid.map((r) => (SUM.test(r.name) ? 1 : -1)));
      if (Math.abs(all.gap) < 1e-9) q = all;
    }
    if (opens && !signed && !(Math.abs(q.gap) <= tol)) {
      const sums = mid.map((r) => SUM.test(r.name)),
        body1 = mid.filter((_, i) => !sums[i]),
        fixed = body1.map(wayOf),
        W = fixed.every(Boolean)
          ? (fixed as (1 | -1)[])
          : (signs([body1.map((r) => Math.abs(r.n!.v))], [last.n!.v - first.n!.v], tol, fixed) ??
            signs([body1.map((r) => Math.abs(r.n!.v))], [last.n!.v - first.n!.v], tol));
      if (W) {
        let k = 0;
        const w = mid.map((_, i) => (sums[i] ? 1 : W[k++]!));
        q = make(w);
      }
    }
    const real = q.steps.filter((s) => !s.stop);
    if (
      real.length < 2 ||
      Number.isNaN(q.gap) ||
      (!opens &&
        !(
          signed &&
          Math.abs(q.gap) <= tol &&
          !total.test(last.name) &&
          first.n!.v > 0 &&
          mid.every((r) => Math.abs(r.n!.v) < first.n!.v) &&
          mid.some((r) => r.n!.v < 0) &&
          String(Math.round(first.n!.v * 10 ** dp)).length > 2
        ))
    ) {
      const w = loose(t, m, R, heads[c]!, unit, dp);
      if (w) return w;
      continue;
    }
    if (Math.abs(q.gap) > tol && !(signed && kin && Math.abs(q.gap) < 0.5 * Math.max(...real.map((s) => Math.abs(s.v))))) continue;
    if (first.n!.v === last.n!.v || (!real.some((s) => s.v < 0) && !kin)) continue;
    return {
      kind: "list",
      from: first.name,
      to: last.name,
      a: first.n!.v,
      b: last.n!.v,
      steps: q.steps,
      own: true,
      dp,
      unit,
      what: kin || thingOf([first.name, last.name], heads[c]!) || (noun ? "" : counted(heads[c]!)),
      ...(noun ? { noun } : {}),
      gap: Math.abs(q.gap) <= tol ? 0 : q.gap,
      notes: [],
      col: heads[c]!,
      rowName: t.rowName,
    };
  }
  return null;
}
/** The effects alone, whose two totals only the write-up gives: the one pair of its numbers that far apart. */
function loose(t: Table, m: Material, R: { name: string; n: Num | null }[], head: string, unit: string | undefined, dp: number): Way | null {
  if (!DIFF.test(head) || !R.some((r) => r.n!.v < 0) || !R.some((r) => r.n!.v > 0)) return null;
  const rows = R.filter((r) => !SUM.test(r.name)),
    S = sum(rows.map((r) => r.n!.v)),
    tot = R.at(-1)!,
    tol = tolOf(dp, rows.length);
  if (rows.length < 3 || (SUM.test(tot.name) && Math.abs(tot.n!.v - S) > tol) || Math.abs(S) <= tol) return null;
  const said = m.said
      .filter((q) => (q.unit ?? "") === (unit ?? "") || (!unit && q.unit !== "%"))
      .map((q) => ({ v: q.value, text: m.sentences.find((s) => s.text.includes(q.text))?.text ?? "" }))
      .filter((q) => !rows.some((r) => Math.abs(Math.abs(r.n!.v) - q.v) < 1e-9)),
    pairs = said.flatMap((p, i) =>
      said.flatMap((q, k) => (i !== k && Math.abs(q.v - p.v - S) <= tol && Math.min(p.v, q.v) > 0 ? [[p, q] as const] : [])),
    ),
    one = [...new Map(pairs.map((p) => [`${p[0].v}|${p[1].v}`, p])).values()];
  if (one.length !== 1 || String(Math.round(one[0]![0].v)).length < 3) return null;
  const [p, q] = one[0]!,
    thing = thingOf(["", ""], head),
    T = thing ? thing[0]!.toUpperCase() + thing.slice(1) : "Total",
    plan = /\b(?:budget|plann?|forecast|target)/i.exec(p.text),
    ys = [YEARS.exec(p.text)?.[0], YEARS.exec(q.text)?.[0]],
    names: [string, string] = plan
      ? [
          state(/budget/i.test(plan[0]) ? "Budget" : /plan/i.test(plan[0]) ? "Plan" : /target/i.test(plan[0]) ? "Target" : "Forecast", T),
          `Actual ${T.toLowerCase()}`,
        ]
      : ys[0] && ys[1] && ys[0] !== ys[1]
        ? [`${T}, ${ys[0]}`, `${T}, ${ys[1]}`]
        : [`${T} at first`, `${T} in the end`];
  return {
    kind: "list",
    from: names[0],
    to: names[1],
    a: p.v,
    b: q.v,
    steps: rows.map((r) => ({ name: r.name, v: r.n!.v })),
    own: false,
    dp,
    unit,
    what: thing || "the total",
    gap: 0,
    notes: ["The two totals are the write-up's own numbers."],
    col: head,
    rowName: t.rowName,
  };
}
/** One row that runs from a total to a total along its columns: the same list, turned round. */
const along = (C: Cells): Cells | null => {
  const r = C.body.filter((q) => q.filter((c) => num(c)).length > 3);
  if (r.length !== 1 || C.heads.length < 5) return null;
  const on = C.heads.map((_, c) => c).filter((c) => num(r[0]![c]) && !/^(?:year|id|no)$/i.test(C.heads[c]!));
  return { heads: ["Step", "Amount"], body: on.map((c) => [C.heads[c]!, r[0]![c]!]), unit: () => on.map((c) => C.unit(c)).find(Boolean) };
};

export function wayOf(t: Table, m: Material): Way | null {
  if (t.made || t.n > 40 || t.cols.length > 14) return null;
  const C = cellsOf(t, m);
  if (C.body.length > 60) return null;
  const turned = along(C);
  const w = turned ? chain(t, m, turned) : (states(t, m, C) ?? chain(t, m, C));
  if (!w) return null;
  const names = w.steps.map((s) => s.name.toLowerCase());
  return new Set(names).size === names.length
    ? {
        ...w,
        ...((w.unit ?? unitSaid(m, [w.a, w.b, w.b - w.a, ...w.steps.map((s) => s.v)]))
          ? { unit: normaliseUnit((w.unit ?? unitSaid(m, [w.a, w.b, w.b - w.a, ...w.steps.map((s) => s.v)]))!) }
          : {}),
      }
    : null;
}
