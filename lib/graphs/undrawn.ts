import { apart, readings, type Apart } from "./behind";
import { conditions, type Condition } from "@/components/graphs/draw/slice";
import { dayText, plainNumber, withUnit, plainName } from "./num";
import type { Behind, Copied, Split } from "./plan";
import type { Material } from "./read-all";
import { countedAs, many, nightOf, single } from "./reader";
import type { Recipe } from "./recipe";
import { has, sayCol, type Col, type Table } from "./table";

/**
 * What one mark is, which part of the file is drawn, and every row and reading that isn't, by the words the file has for
 * them. A line of headings, a blank line and the file's own averages were never readings, so nobody is told they are missing.
 */

const cap = (s: string) => (/^[a-z][A-Z]/.test(s) ? s : s.charAt(0).toUpperCase() + s.slice(1)),
  low = (s: string) => (/^[A-Z][a-z]/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s);
const spaced = (s: string) => s.replace(/_+/g, " ").replace(/\s+/g, " ").trim(),
  bare = (s: string) => /^[-\u2212]?[\d.,]+\s*%?$/.test(s.trim());
export const listed = (l: string[], most = 5) => {
  const a = l.length > most + 1 ? l.slice(0, most) : l,
    more = l.length - a.length;
  return more ? `${a.join(", ")} and ${more} more` : a.length > 1 ? `${a.slice(0, -1).join(", ")} and ${a.at(-1)}` : (a[0] ?? "");
};
/** A column's heading as words: "Autumn /40" is "Autumn, out of 40". */
export const heading = (t: Table, c: Col) =>
  cap(spaced(/\/\s*\d+/.test(c.name) ? c.name : sayCol(t, c.name)).replace(/\s*\/\s*(\d+)\b/, ", out of $1"));

/** A line of a file isn't a thing, and nor is the word over its numbers. */
const LINE =
  /^(?:row|line|entry|record|value|time|datum|data|cell|number|item|case|name|reading|date|index|id|who|whom|code|label|key|ref|initial|unit)s?$/i;
export type Rows = {
  /** What one mark is. */ row: string;
  /** The things measured, where each gave more than one mark: "24 areas". */ holds?: string;
  /** One of those things. */ thing: string;
};
/** Whether a column holds an average for each row already, by how the reader made it. */
const averaged = (t: Table, y: Col | null) => !!y && (/^the average "/.test(y.made ?? "") || (!y.made && t.notes.some((n) => FOLDED.test(n))));
const FOLDED = /^One line for each (.+), the average of its (.+)\.$/;
export function rowsSaid(s: Apart, m: Material, /** Every group's count is one the write-up gives. */ counted = false): Rows {
  // A table of one tank after another, day by day, names its lines: three tanks read for a week are 21 readings, not 21 tanks.
  const fits = (w: string) => !!w && !LINE.test(w),
    lines = !!s.t.turned && s.t.cols.some((c) => c.name === s.t.turned!.thing && (c.levels?.length ?? s.t.n) < s.t.n),
    rows = new Set(s.cells.flatMap((c) => c.rows)),
    /* Eleven swimmers timed in each of eight weeks are 88 readings, not 88 swimmers. Sessions numbered 1 to 3 for each player are sessions still. */ again =
      s.t.cols.some((c) => {
        const w = plainName(c.name).trim().toLowerCase();
        if ((c.type !== "label" && c.type !== "group") || c.made || c.raw.length !== s.t.n || (single(w) || w) !== s.t.rowName.toLowerCase())
          return false;
        const n = [...rows].map((i) => c.raw[i]!.trim().toLowerCase()).filter(Boolean);
        return n.some((x) => /[a-z]/.test(x)) && new Set(n).size <= n.length / 2;
      }),
    named = lines || again ? "" : s.t.rowName;
  const all = readings(s),
    used = rows.size,
    kept = s.t.keep.reduce((a, k) => a + k, 0),
    said =
      [all > used ? used : all, ...(all >= used ? [kept, s.t.n] : [])].map((n) => countedAs(n, m.sentences)).find(fits) ??
      (counted ? alike(s.cells.map((c) => countedAs(c.rows.length, m.sentences)).filter(fits)) : undefined),
    word = said ?? ((fits(named) ? named : "") || nightOf(s.t) || own(s.t, rows));
  // Measured more than once each, the marks are readings: 24 areas, before and after, are 48 of them.
  return all > used && word
    ? {
        row: s.cells.every((x) => averaged(s.t, x.y)) ? "average" : "reading",
        holds: `${plainNumber(used, 0)} ${used === 1 ? word : many(word)}`,
        thing: word,
      }
    : { row: word && all === used ? word : "reading", thing: word || "reading" };
}

/** The one word a list holds, however often: "166 hedgehog visits", "116 fox visits". */
const alike = (l: string[]): string | undefined => (new Set(l).size === 1 ? l[0] : undefined);
/** The heading over the names of the rows, where each has one of its own: under "Swatch", M1 to C3 are swatches. */
function own(t: Table, rows: Set<number>): string {
  const c = t.cols.find((q) => q.type === "label"),
    w = (c?.name.trim().toLowerCase() ?? "").replace(/^(?:who|initials?)$/, "person");
  if (!c || !/^[a-z]{3,14}$/.test(w) || LINE.test(w) || TIMED.test(w)) return "";
  const names = [...rows].map((i) => c.raw[i]?.trim().toLowerCase());
  return names.every(Boolean) && new Set(names).size === names.length ? single(w) || w : "";
}
const TIMED = /\b(?:time|day|week|month|year|hour|minute|second|date)s?\b/i;
/** The part of the file these numbers are about, in words that follow what a row is: "93 readings from 2,400 s on". `unit` is the measure's, for a column that has none of its own. */
export function onlySaid(b: Behind, t: Table, unit?: string): string | undefined {
  const l = t.left.length === 1 ? t.left[0]! : undefined,
    cs: Condition[] | null = b.only
      ? conditions(
          b.only,
          t.cols.map((c) => c.name),
        )
      : /* The one reading the write-up left out, known by its size. */ l?.col && b.y.includes(l.col)
        ? [{ col: l.col, op: "!=", value: String(t.cols.find((q) => q.name === l.col)!.num![l.row]!) }]
        : null;
  if (!cs?.length) return undefined;
  const out = cs
    .map((c) => {
      const g = t.cols.find((q) => q.name === c.col);
      if (!g) return "";
      const n = low(heading(t, g)),
        write = (u?: string) => withUnit(plainNumber(Number(c.value), (c.value.split(".")[1] ?? "").length), u),
        num = g.type === "date" ? dayText(Date.parse(c.value) / 864e5, g.grain ?? "day") : bare(c.value) ? write(g.unit) : spaced(c.value),
        named = g.type !== "date" && bare(c.value) ? `${n} ${num}` : num,
        timed = g.type === "date" || g.type === "order" || TIMED.test(g.name);
      // "interpreter = no" is the visits without one.
      const yes = /^(?:y|yes|true)$/i.test(c.value),
        no = /^(?:n|no|false)$/i.test(c.value);
      if (yes || no) return `${yes === (c.op === "=") ? "with" : "without"} ${n}`;
      // A column of noughts and ones is a mark somebody made against a row, so its heading is quoted: 282 clips marked "New".
      if (c.op === "=" && /^[01]$/.test(c.value) && g.levels?.length === 2 && g.levels.every((l) => /^[01]$/.test(l)))
        return `${c.value === "1" ? "" : "not "}marked "${spaced(g.name)}"`;
      // One reading by its size: "without the £980 basket", or "without the height of 97 cm". A run or a week is called by its number: "without run 3".
      if (c.op === "!=") {
        const u = g.unit ?? unit ?? l?.sign;
        return !b.y.includes(g.name) || !bare(c.value)
          ? `without ${named}`
          : /^[£$€]$/.test(u ?? "")
            ? `without the ${write(u)} ${n}`
            : !u && COUNTED_IN.test(n)
              ? `without the one of ${num0(c.value)} ${COUNTED_IN.exec(n)![0]}`
              : `without the ${n} of ${write(u)}`;
      }
      if (c.op === "=") return bare(c.value) || g.type === "date" ? `at ${named}` : `for ${num}`;
      return timed && c.op === ">="
        ? `from ${num} on`
        : timed && c.op === "<="
          ? `up to ${num}`
          : `with ${n} ${({ "<": "under", "<=": "up to", ">": "over", ">=": "from" } as const)[c.op]} ${num}`;
    })
    .filter(Boolean);
  return out.length ? out.join(", ") : undefined;
}
/** The heading ends in what its numbers count: "waiting days". One of them is so many days. */
const COUNTED_IN = /(?:seconds|minutes|hours|days|weeks|months|years|pounds|miles|metres|points|marks|steps|pages|words)$/,
  num0 = (s: string): string => plainNumber(Number(s), (s.split(".")[1] ?? "").length);
/** Whether a row is in a slice. A row with nothing in the column might have been, so it counts as in. */
function within(t: Table, c: Condition, i: number): boolean {
  const g = t.cols.find((q) => q.name === c.col);
  if (!g || !has(g, i)) return true;
  const n = g.type === "date" ? Date.parse(c.value) / 864e5 : Number(c.value);
  if (c.op === "=" || c.op === "!=")
    return (
      (c.op === "=") ===
      (g.levels && g.lv
        ? g.levels[g.lv[i]!]!.toLowerCase() === c.value.toLowerCase()
        : g.num
          ? g.num[i] === n
          : (g.raw[i] ?? "").toLowerCase() === c.value.toLowerCase())
    );
  return !g.num || ({ "<": g.num[i]! < n, "<=": g.num[i]! <= n, ">": g.num[i]! > n, ">=": g.num[i]! >= n } as const)[c.op];
}
const SUM =
  /^(?:the )?(?:means?|averages?|avg|totals?|sums?|sub ?totals?|medians?|max(?:imum)?|min(?:imum)?|s\.?d\.?|st(?:andard)? ?dev(?:iation)?|overall|grand|all)\b/i;

/** Rows and readings of the file that aren't in the picture, one short line each. */
export function lostRows(b: Behind, s: Apart, c: Copied, thing: string, measure: string): string[] {
  const t = s.t,
    splits = [b.rows, b.across].filter((q): q is Split => !!q),
    own = splits.flatMap((q) => (q.kind === "columns" ? q.cols : q.kind === "stats" ? [] : [q.col])),
    cols = [...new Set([...b.y, ...own])].flatMap((n) => t.cols.find((q) => q.name === n) ?? []),
    used = new Set(s.cells.flatMap((q) => q.rows)),
    cs = b.only
      ? (conditions(
          b.only,
          t.cols.map((q) => q.name),
        ) ?? [])
      : [],
    label = t.cols.find((q) => q.type === "label"),
    heads = t.cols.map((q) => q.name.toLowerCase().replace(/(?: \d+)+$/, ""));
  // A remark no drawn row has says why there is nothing to draw: "cloud", "ward closed, no audit". One with somebody's name in it stays in the file.
  const besides = t.cols.filter((q) => (q.type === "group" || q.type === "other") && !q.made && !cols.includes(q)),
    saying = (q: Col, i: number) => (q.levels && q.lv ? (q.levels[q.lv[i]!] ?? "") : (q.raw[i] ?? "")).trim().toLowerCase(),
    seen = besides.map((q) => new Set([...used].map((i) => saying(q, i)))),
    beside = (i: number) =>
      besides
        .flatMap((q, k) => {
          const w = spaced(q.raw[i] ?? "");
          return !/[a-z]{3}/i.test(w) ||
            w.length > 40 ||
            seen[k]!.has(saying(q, i)) ||
            (/[A-Z][a-z]/.test(w) && q.raw.filter((x) => x?.trim() === w).length < 2)
            ? []
            : [w];
        })
        .at(-1);
  const y0 = b.ofYes && b.yes ? t.cols.find((q) => q.name === b.y[0]) : undefined,
    count = new Map<string, number>(),
    add = (k: string) => count.set(k, (count.get(k) ?? 0) + 1),
    off = new Map<string, Set<string>>(),
    sums = new Map<string, number>(),
    sum = (w: string, n: number) => sums.set(w, (sums.get(w) ?? 0) + n);
  for (let i = 0; i < t.n; i++) {
    if (!t.keep[i] || used.has(i) || !cs.every((q) => within(t, q, i)) || (y0?.levels && has(y0, i) && !b.yes!.includes(y0.levels[y0.lv![i]!]!)))
      continue;
    const first = t.cols.map((q) => (q.made ? "" : (q.raw[i]?.trim() ?? ""))).find((w) => /[a-z]/i.test(w)) ?? "",
      gaps = cols.filter((q) => !has(q, i) && !q.spans),
      gap = gaps[0];
    if (gap && SUM.test(first)) {
      sum(spaced(first).slice(0, 40), 1);
      continue;
    }
    // A second line of headings has no name in it and not one number.
    if (gap && label && !label.raw[i]?.trim() && !t.cols.some((q) => q.num && has(q, i))) continue;
    if (gap) {
      // The word the file has in place of the number, in the column itself or in one beside it: a pupil marked "abs" in spring has no gain.
      const word = [...gaps, ...t.cols.filter((q) => q.type === "number" && !q.made && !has(q, i))]
        .map((q) => spaced(q.raw[i] ?? ""))
        .find((w) => /[a-z]/i.test(w));
      if (t.cols.some((q, k) => !!q.raw[i] && q.raw[i]!.trim().toLowerCase() === heads[k])) continue;
      const why = word ?? beside(i);
      if (why) {
        add(`marked "${why.slice(0, 40)}"`);
        continue;
      }
      if ((label && !label.raw[i]?.trim()) || cols.every((q) => !has(q, i))) continue;
      const head = low(heading(t, (gap.cut && t.cols.find((q) => q.name === gap.cut!.of)) || gap)),
        long = head.split(" ").length > 4,
        split = b.rows && "col" in b.rows && b.rows.col === gap.name ? c.rowIs : "";
      add(
        `with no ${split || ((b.stat === "mean" || b.stat === "median") && b.y.includes(gap.name) && (b.y.length === 1 || splits.some((q) => q.kind === "columns" && q.cols.includes(gap.name)))) ? split || measure : long ? "answer" : head}`,
      );
      continue;
    }
    for (const q of splits) {
      if (q.kind !== "levels" && q.kind !== "ranges") continue;
      const g = t.cols.find((z) => z.name === q.col)!;
      /* Weeks 1 and 10 of a column of numbers have no list of names to look in. */ if (
        q.kind === "levels" &&
        has(g, i) &&
        (g.levels && g.lv ? q.levels.includes(g.levels[g.lv[i]!]!) : q.levels.some((l) => Number(l) === g.num?.[i]))
      )
        continue;
      const x = g.spans ? (t.cols.find((z) => z.name === g.spans!.on) ?? g) : g,
        v = spaced(
          x.levels && x.lv
            ? x.levels[x.lv[i]!]!
            : x.type === "date"
              ? dayText(x.num![i]!, x.grain ?? "day")
              : x.num
                ? withUnit(plainNumber(x.num[i]!, x.dp), x.unit)
                : (x.raw[i] ?? ""),
        );
      if (!v) continue;
      // One left out from a numbered list goes by its name, where it has one.
      const name = x !== g && x.type !== "date" && label ? spaced(label.raw[i] ?? "").replace(/[*\u2020]+$/, "") : "";
      if (name && name.length <= 40) {
        (off.get("") ?? off.set("", new Set()).get("")!).add(name);
        break;
      }
      const k = x === g && q.kind === "levels" && v.length > 2 && !bare(v) ? "" : low(heading(t, x));
      (off.get(k) ?? off.set(k, new Set()).get(k)!).add(v);
      break;
    }
  }
  const drawn = (n: number, w: string) => `${plainNumber(n, 0)} ${n === 1 ? thing : many(thing)} ${w} ${n === 1 ? "isn't" : "aren't"} drawn.`;
  for (const n of t.notes) {
    const w = /^(?:The|(\d+)) "(.*)" rows? (?:is|are) left out/.exec(n);
    if (w) sum(w[2]!, Number(w[1] ?? 1));
  }
  const sumRows = [...sums.values()].reduce((a, n) => a + n, 0);
  return [
    ...t.notes.filter((n) => /left out, as the|marked as not used/.test(n)),
    ...[...off].map(([k, v]) =>
      k && v.size > 4
        ? drawn(v.size, `outside these ${c.rowsAre || "stretches"}`)
        : `Not shown: ${k ? `${k.replace(/^no\.?$/i, "no.")} ` : ""}${listed(k ? [...v] : [...v].map((w) => `"${w}"`))}.`,
    ),
    ...[...count].map(([w, n]) => drawn(n, w)),
    ...(sumRows
      ? [
          `The file's own ${listed(
            [...sums.keys()].map((w) => `"${w}"`),
            3,
          )} ${sumRows > 1 ? "rows aren't" : "row isn't"} drawn.`,
        ]
      : []),
    ...t.notes.filter((n) => /shown in|worked out from/.test(n) && cols.some((q) => n.includes(`"${q.name}"`))),
  ];
}

/** A mean for each row in the file's own words: "Mean roundness", "avg_ms". Then the scale says so too, for each mark is one. */
export function meanSaid(t: Table, y: string[]): string {
  const w = y.map((n) => /\b(?:(means?)|(averages?|avg|ave)|(medians?))\b/i.exec(spaced(t.cols.find((q) => q.name === n)?.name ?? ""))),
    k = (q: RegExpExecArray | null) => (!q ? "" : q[1] ? "Mean" : q[2] ? "Average" : "Median");
  return w.length && w.every((q) => k(q) && k(q) === k(w[0]!)) ? k(w[0]!) : "";
}
/** What each copied number is of the file's own rows: the average of several readings or their median, by our own sums, or by the name of a column that holds them worked out already. "unsure" where some are averages and the rest one reading each. Nothing for readings, totals and shares, and nothing for one number written on every row. */
export function middleOf(b: Behind | null | undefined, c: Copied, m: Material): Recipe["each"] {
  const s = b && !b.miss ? apart(b, c, m) : null,
    own = s?.cells.filter((q) => q.y && c.rows[q.i]?.cells[q.j]) ?? [];
  if (!s || !own.length) return undefined;
  const is = new Set(own.map((q) => q.stat));
  if (own.some((q) => q.rows.length > 1)) {
    const held = own.map((q) => new Set(q.rows.map((i) => q.y!.num?.[i]))),
      /* The average of noughts and ones is a share. */ share = held.every((h) => [...h].every((v) => v === 0 || v === 1));
    return is.size > 1 || share || !(is.has("mean") || is.has("median")) || held.every((h) => h.size < 2)
      ? undefined
      : own.some((q) => q.rows.length < 2)
        ? "unsure"
        : is.has("mean")
          ? "average"
          : "median";
  }
  const said = meanSaid(s.t, [...new Set(own.map((q) => q.y!.name))]);
  return said === "Median" ? "median" : said || own.every((q) => averaged(s.t, q.y)) ? "average" : undefined;
}
/** How each mark was worked out, where the file doesn't hold it as it is drawn: an average of several, one reading less another, answers counted together, dates laid over a cycle. */
export function workedOut(b: Behind, t: Table, c: Copied, measure: string, thing: string): string[] {
  const at = (n: string) => t.cols.find((q) => q.name === n),
    ys = b.y.flatMap((n) => at(n) ?? []),
    out: string[] = [],
    who = thing === "reading" ? "row" : thing,
    round = (s: string) =>
      (b.scale ?? 1) > 0
        ? s
        : s
            .replace(/^(".+") minus (".+"),/, "$2 minus $1,")
            .replace(/^(".+") at (.+) less (.+), for each/, "$1 at $3 less $2, for each")
            .replace(/^how far (".+") went from/, "how far $1 fell from")
            .replace(/^(".+") against (".+"), as a percentage/, "how far $1 is below $2, as a percentage")
            .replace(/^the change in/, "the fall in"),
    made = (q: Col) =>
      round(q.made ?? "").replace(/\bfor each ([a-z]+)$/, (all, w: string) =>
        LINE.test(w) ? `for each ${thing === "reading" ? "one" : thing}` : all,
      ),
    part = cap(c.kind === "shares" ? c.across[0]!.name : c.measure);
  const avg = ys.map((q) => /^the average "(.+)" for each (.+?), (.+) and (.+)$/.exec(q.made ?? "")),
    fold = t.notes.map((n) => FOLDED.exec(n)).find(Boolean);
  if (avg.length && avg.every(Boolean))
    out.push(
      `Each mark is one ${avg[0]![2]}'s average "${avg[0]![1]}", ${[...new Set(ys.map((q, k) => (/ after$/.test(q.name) ? avg[k]![4]! : avg[k]![3]!)))].join(" or ")}.`,
    );
  else if (fold && ys.every((q) => !q.made)) out.push(`Each mark is the average of one ${fold[1]}'s ${fold[2]}.`);
  else
    for (const q of ys)
      if (q.made && !b.cut) out.push(b.yes ? `"${part}" counts the ${many(who)} ${made(q).replace(/^yes /, "")}.` : `${cap(measure)} is ${made(q)}.`);
  // Several answers under one name, or one answer under another name.
  const y = ys[0],
    name = (s: string) =>
      s
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, " ")
        .trim();
  if (b.yes && y && !y.made && (b.yes.length > 1 || (!/^(?:y|yes|true|1)$/i.test(b.yes[0]!) && name(b.yes[0]!) !== name(part))))
    out.push(`"${part}" counts ${listed(b.yes.map((l) => `"${l}"`))}${b.yes.length > 1 ? "" : ` under "${spaced(y.name).slice(0, 60)}"`}.`);
  for (const q of [b.rows, b.across])
    if (q?.kind === "ranges") {
      const x = at(q.col);
      if (x?.made && !b.y.includes(q.col)) out.push(`${cap(c.acrossName && q === b.across ? c.acrossName : heading(t, x))} is ${made(x)}.`);
    }
  // A time that names the end of its stretch, or the nearest reading's place, says so: 07:00 is mostly the hour that starts then.
  for (const q of [b.rows, b.across])
    if (q?.kind === "levels" && at(q.col)?.odds !== undefined) {
      if (/, (?:up to|before) each time$/.test(q.col)) out.push("Each time covers the readings up to it.");
      else if (/, to the nearest$/.test(q.col)) out.push("Each reading is counted at the nearest time.");
    }
  return [...new Set(out)].slice(0, 3);
}
