import { dayText, normaliseUnit, plainName, round, unitFactor } from "./num";
import { has, numeric, sayCol, type Col, type Table } from "./table";
import type { Said, Sentence } from "./text";

/**
 * Tables of a few rows, where each row is a thing of its own: a mix, a room, a year. A cloud or a row
 * of dots would leave most of the picture empty, so these have four drawings of their own:
 *   names   one name and one number a row: a labelled dot each
 *   pair    one name and two numbers in one unit: two dots joined by a line
 *   run     an ordered or dated column: every point, and the line through them
 *   points  two number columns: the points, named
 * And wide tables, a row a thing and a column for each month or year, turned round so each thing is a line.
 */
export const SMALLS = ["names", "pair", "run", "points"] as const;
export type Small = (typeof SMALLS)[number];
/** The most rows drawn this way, the fewest each needs, and the most lines a run holds. */
export const SMALL = { rows: 12, points: 9, lines: 9, min: { names: 3, pair: 3, run: 4, points: 4 } as Record<Small, number> };

const kept = (t: Table) => Array.from({ length: t.n }, (_, i) => i).filter((i) => t.keep[i]);
/** Ten rows or more with two different things measured are already a cloud, and are drawn as one. */
const twoThings = (t: Table) => {
  const q = t.cols.filter((c) => c.type === "number" && !c.made);
  return new Set(q.map((c) => c.unit ?? c.name)).size > 1 && !t.cols.some((c) => c.type === "date" || c.type === "order");
};
export const isSmall = (t: Table) =>
  !t.turned && !t.turnedInto && (!t.made || !!t.summary) && t.n >= 3 && (t.n <= SMALL.points || (t.n <= SMALL.rows && !twoThings(t)));
const once = (t: Table, c: Col) => {
  const s = new Set<string>();
  for (const i of kept(t)) {
    if (!has(c, i)) return false;
    const k = keyOf(c, i).toLowerCase();
    if (s.has(k)) return false;
    s.add(k);
  }
  return s.size > 2;
};
/** What a condition on this row's own cell says: its name, its number or its day. */
export const keyOf = (c: Col, i: number): string =>
  c.lv && c.levels
    ? (c.levels[c.lv[i]!] ?? "")
    : c.type === "date"
      ? new Date(Math.floor(c.num![i]!) * 864e5).toISOString().slice(0, 10)
      : c.num
        ? String(c.num[i])
        : (c.raw[i] ?? "");
/** The same, as a person would say it: "Cafe corner", "2015", "day 3", "40 °C". */
export function keySaid(t: Table, c: Col, i: number): string {
  if (c.type === "date") return dayText(c.num![i]!, c.grain === "time" ? "day" : (c.grain ?? "day"));
  if (c.lv && c.levels) return c.levels[c.lv[i]!] ?? "";
  if (!c.num) return c.raw[i] ?? "";
  const n = String(c.num[i]).replace("-", "\u2212"),
    w = plainName(c.name).toLowerCase().split(" ")[0]!;
  return c.unit ? `${n}${/^(?:%|°$)/.test(c.unit) ? "" : " "}${c.unit}` : `${w} ${n}`;
  void t;
}
/** The column that names each row once. */
export const nameCol = (t: Table): Col | undefined =>
  t.cols.find((c) => !c.made && c.type === "label" && once(t, c)) ?? t.cols.find((c) => !c.made && c.type === "group" && !c.num && once(t, c));
/** The column the rows run along: a date, a count of days, or the first column when its numbers only go one way. */
export function runCol(t: Table): Col | undefined {
  const own = t.cols.filter((c) => !c.made && c.num),
    c = own.find((q) => (q.type === "date" || q.type === "order") && once(t, q));
  if (c) return c;
  const f = t.cols[0];
  if (!f?.num || !numeric(f) || t.n < 4 || !once(t, f)) return undefined;
  const v = kept(t).map((i) => f.num![i]!),
    up = v.every((x, i) => !i || x > v[i - 1]!),
    down = v.every((x, i) => !i || x < v[i - 1]!);
  return up || down ? f : undefined;
}
/** What each row is called by, for a fact about one row. */
export const rowKey = (t: Table) => (isSmall(t) ? (nameCol(t) ?? runCol(t)) : undefined);

type Asked = { form: string; x?: string; y: string[]; by?: string };
export type SmallView = { small: Small; form: "marks" | "time" | "cloud"; x?: string; y: string[]; by?: string };
/** How a small or a turned table is drawn when these columns are asked for, or null when its rows are drawn like any others. */
export function smallView(t: Table, v: Asked, pairs: { diff: string; a: string; b: string }[] = [], sloped = false): SmallView | null {
  if (t.turned) {
    const { thing, when, value } = t.turned;
    return t.cols.find((c) => c.name === thing)!.levels!.length <= SMALL.lines ? { small: "run", form: "time", x: when, y: [value], by: thing } : null;
  }
  if (!isSmall(t) || ["shares", "dated", "calendar", "few"].includes(v.form)) return null;
  const col = (n?: string) => (n ? t.cols.find((c) => c.name === n) : undefined),
    x = col(v.x),
    by = col(v.by),
    n = kept(t).length;
  // Groups that hold several rows each are drawn as groups.
  if ([x, by].some((c) => c && c.levels && !once(t, c))) return null;
  if ([x, by].some((c) => c && c.made && c.levels)) return null;
  const own = [x, by].find((c) => c && !c.num && once(t, c)),
    L = own ?? nameCol(t),
    R = runCol(t),
    joined = pairs.find((p) => p.diff === v.y[0]);
  const ys = (joined ? [joined.b, joined.a] : v.y).map(col).filter((c): c is Col => !!c && numeric(c) && c !== x),
    file = (cs: Col[]) =>
      cs
        .slice()
        .sort((a, b) => t.cols.indexOf(a) - t.cols.indexOf(b))
        .map((c) => c.name);
  if (!ys.length) return null;
  const across = x?.num ? x : by?.num ? by : undefined,
    along = across && (across === R || across.type === "date" || across.type === "order") ? across : undefined;
  if (ys.length > 1 && (ys[0]!.unit ?? "") === (ys[1]!.unit ?? "") && !across) {
    if (L && n >= SMALL.min.pair) return { small: "pair", form: "marks", y: file(ys.slice(0, 2)), by: L.name };
    if (R && n >= SMALL.min.run) return { small: "run", form: "time", x: R.name, y: file(ys.slice(0, 2)) };
  }
  const y = ys[0]!.name;
  if (
    across &&
    n >= SMALL.min.points &&
    n <= SMALL.points &&
    (across !== along || (sloped && across.type === "number") || (L && v.form === "cloud" && across.type === "number"))
  )
    return { small: "points", form: "cloud", x: across.name, y: [y], ...(L ? { by: L.name } : {}) };
  if (along && n >= SMALL.min.run && (!L || own === undefined))
    return n < 12 || !!L ? { small: "run", form: "time", x: along.name, y: ys.slice(0, 2).map((c) => c.name) } : null;
  if (across && n > SMALL.points && !L) return null;
  if (L) return { small: "names", form: "marks", y: [y], by: L.name };
  if (R && R.name !== y && n >= SMALL.min.run && n < 12)
    return sloped && R.type === "number" && n <= SMALL.points
      ? { small: "points", form: "cloud", x: R.name, y: [y] }
      : { small: "run", form: "time", x: R.name, y: [y] };
  if (R && R.name !== y && n === 3) return { small: "names", form: "marks", y: [y], by: R.name };
  return null;
}

/* ---------------- wide tables, turned round ---------------- */

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const STAGE = /^(.*?)\b(week|wk|day|visit|month|year|yr|session|round|stage|term|wave|phase|hour|lap|test|point|check|site)[ _.-]*(\d+)\b(.*)$/i;
type When = { kind: string; at: number; said: string; rest: string; round?: boolean };
/** Whether a heading is a time or a stage: "Jan", "FY2023", "2021/22", "Q3", "Week 4", "Visit 2 (kg)". */
export function whenOf(head: string): When | null {
  const h = head
    .replace(/\([^)]*\)|\[[^\]]*\]/g, " ")
    .replace(/_/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  let q = /^([a-z]{3,9})\.?(?:[ -]?'?(\d{4}|\d{2}))?$/i.exec(h);
  if (q) {
    const k = MONTHS.indexOf(q[1]!.slice(0, 3).toLowerCase()),
      full = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"][k];
    if (k >= 0 && full!.startsWith(q[1]!.toLowerCase().replace(/^sept$/, "sep"))) {
      const y = q[2] ? Number(q[2]) + (q[2].length === 2 ? 2000 : 0) : 0;
      return { kind: "Month", at: y * 12 + k, said: `${full!.charAt(0).toUpperCase()}${full!.slice(1, 3)}${y ? ` ${y}` : ""}`, rest: "" };
    }
  }
  // Days of the week and terms have no first one everywhere, so without a year they keep the file's order.
  q = /^(mon|tue|tues|wed|weds|thu|thur|thurs|fri|sat|sun|monday|tuesday|wednesday|thursday|friday|saturday|sunday)$/i.exec(h);
  if (q) return { kind: "Day", at: 0, said: h, rest: "", round: true };
  q = /^(spring|summer|autumn|fall|winter|michaelmas|hilary|lent|trinity|easter)(?: (?:term|semester))?(?: '?(\d{4}|\d{2}))?$/i.exec(h);
  if (q) {
    const y = q[2] ? Number(q[2]) + (q[2].length === 2 ? 2000 : 0) : 0,
      k = { spring: 1, lent: 1, hilary: 1, easter: 2, summer: 3, trinity: 3, autumn: 4, fall: 4, michaelmas: 4, winter: 5 }[q[1]!.toLowerCase()]!;
    return y ? { kind: "Term", at: y * 6 + k, said: h, rest: "" } : { kind: "Term", at: 0, said: h, rest: "", round: true };
  }
  q = /^(.*?)\b(?:(FY|AY|CY)\s?'?)?((?:19|20)\d\d)(?:\s?[/\u2013-]\s?(?:\d{4}|\d{2}))?$/i.exec(h);
  if (q && (q[1]!.trim() === "" || /[a-z]{3}/i.test(q[1]!)))
    return { kind: "Year", at: Number(q[3]), said: h.slice(q[1]!.length).replace(/^FY\s?/i, ""), rest: q[1]!.trim() };
  q = /^q([1-4])(?:\s?'?(\d{4}|\d{2}))?$/i.exec(h);
  if (q) {
    const y = q[2] ? Number(q[2]) + (q[2].length === 2 ? 2000 : 0) : 0;
    return { kind: "Quarter", at: y * 4 + Number(q[1]) - 1, said: `Q${q[1]}${y ? ` ${y}` : ""}`, rest: "" };
  }
  q = STAGE.exec(h);
  if (q && !q[4]!.trim()) {
    const w = q[2]!.toLowerCase().replace(/^wk$/, "week").replace(/^yr$/, "year"),
      W = w.charAt(0).toUpperCase() + w.slice(1);
    return { kind: W, at: Number(q[3]), said: `${W} ${q[3]}`, rest: q[1]!.trim() };
  }
  return null;
}
/** What the cells of a wide table measure, where the write-up says so: "Mean height in cm", "Sales in £m", or "mean grip" over a file called grip. */
function measured(all: Sentence[], unit: string | undefined, file: string): string {
  const no =
      /^(totals?|figures?|numbers?|values?|results?|data|amounts?|readings?|all|are|is|was|were|given|measured|recorded|everything|it|them|each|table|graph)$/i,
    base = file.replace(/\.[a-z]+$/i, "").toLowerCase();
  if (unit)
    for (const s of all) {
      const m = new RegExp(`(?:^|\\s)([a-z][a-z-]{2,})\\s+(?:is |are |was |were )?in\\s+${unit.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![a-z])`, "i").exec(
        s.text,
      );
      if (m && !no.test(m[1]!)) return m[1]!.charAt(0).toUpperCase() + m[1]!.slice(1).toLowerCase();
    }
  if (/^[a-z]{3,14}$/.test(base) && !no.test(base) && all.some((s) => new RegExp(`\\b(?:mean|average|total) ${base}\\b`).test(s.low)))
    return base.charAt(0).toUpperCase() + base.slice(1);
  return "";
}
/** A column for each month, year or stage becomes three columns: the thing, when, and the value. */
export function turned(t: Table, id: string, said: Said[], all: Sentence[] = []): Table | null {
  if (t.made || t.n < 2 || t.n > 5000) return null;
  const nums = t.cols.filter((c) => c.num && !c.made && (c.type === "number" || c.type === "group")),
    by = new Map<string, { c: Col; w: When }[]>();
  for (const [n, c] of nums.entries()) {
    const h = whenOf(c.name),
      w = h?.round ? { ...h, at: n } : h;
    if (w) {
      const k = `${w.kind}|${w.rest.toLowerCase()}|${c.unit ?? ""}`;
      (by.get(k) ?? by.set(k, []).get(k)!).push({ c, w });
    }
  }
  let set = [...by.values()].filter((s) => s.length >= 3 && new Set(s.map((q) => q.w.at)).size === s.length).sort((a, b) => b.length - a.length)[0];
  // A winter runs November to March: months with no year that turn over once keep the file's order.
  if (set?.every((q) => q.w.kind === "Month" && q.w.at < 12)) {
    const down = set.flatMap((q, k) => (k && q.w.at < set![k - 1]!.w.at ? [k] : []));
    if (down.length === 1 && set[set.length - 1]!.w.at < set[0]!.w.at) set = set.map((q, k) => (k >= down[0]! ? { ...q, w: { ...q.w, at: q.w.at + 12 } } : q));
  }
  const thing = t.cols.find((c) => !c.made && c.type === "label" && once(t, c)) ?? t.cols.find((c) => !c.made && c.type === "group" && !c.num && once(t, c));
  if (!set) {
    // No heading says when, but five columns or more share a unit: the stages of one thing.
    const same = new Map<string, Col[]>();
    for (const c of nums) if (c.unit && c.type === "number") (same.get(c.unit) ?? same.set(c.unit, []).get(c.unit)!).push(c);
    const s = [...same.values()].filter((q) => q.length >= 5).sort((a, b) => b.length - a.length)[0];
    if (!s || !thing || t.n > SMALL.lines) return null;
    set = s.map((c, i) => ({ c, w: { kind: "Stage", at: i, said: plainName(c.name), rest: "" } }));
  }
  if (!thing && t.n > 1) return null;
  // Terms stand one step apart whatever the calendar between them.
  const col = set
      .slice()
      .sort((a, b) => a.w.at - b.w.at)
      .map((q, k) => (q.w.kind === "Term" ? { ...q, w: { ...q.w, at: k } } : q)),
    few = t.n <= SMALL.lines,
    rows: { i: number; k: number }[] = [];
  for (const i of kept(t))
    col.forEach((q, k) => {
      if (has(q.c, i)) rows.push({ i, k });
    });
  if (rows.length < 4) return null;
  const gap = col[1]!.w.at - col[0]!.w.at,
    even = col.every((q, k) => !k || q.w.at - col[k - 1]!.w.at === gap),
    first = col[0]!,
    dp = Math.max(...col.map((q) => q.c.dp));
  const cellsAre = (s: Said) => rows.some((r) => col[r.k]!.c.num![r.i] === s.value),
    units = new Map<string, number>();
  let unit = first.c.unit;
  // The file gives no unit, and the write-up does wherever it quotes a cell.
  if (!unit) {
    for (const s of said) if (s.unit && s.figs > 1 && cellsAre(s) && s.unit !== "x" && s.unit !== "points") units.set(s.unit, (units.get(s.unit) ?? 0) + 1);
    const top = [...units].sort((a, b) => b[1] - a[1])[0];
    if (top) unit = normaliseUnit(top[0]);
  }
  const what = first.w.rest || measured(all, unit, t.from.file) || (t.caption && t.caption.split(" ").length <= 4 ? t.caption : ""),
    names = new Set([thing?.name.toLowerCase()]),
    free = (n: string) => {
      let s = n;
      for (let k = 2; names.has(s.toLowerCase()); k++) s = `${n} ${k}`;
      names.add(s.toLowerCase());
      return s;
    };
  const T: Col = thing
    ? {
        ...thing,
        name: free(`${thing.name}`),
        type: "group",
        raw: rows.map((r) => thing.raw[r.i] ?? keyOf(thing, r.i)),
        levels: kept(t).map((i) => keyOf(thing, i)),
        lv: Int16Array.from(rows, (r) => kept(t).indexOf(r.i)),
        num: undefined,
        ordered: false,
        gaps: 0,
      }
    : { name: free("Row"), short: "Row", type: "group", dp: 0, raw: rows.map(() => "All"), levels: ["All"], lv: new Int16Array(rows.length), gaps: 0 };
  if (thing) {
    T.name = thing.name;
  }
  const W: Col = {
    name: free(first.w.kind),
    short: first.w.kind,
    type: few ? "order" : "group",
    dp: 0,
    raw: rows.map((r) => col[r.k]!.w.said),
    num: Float64Array.from(rows, (r) => col[r.k]!.w.at),
    gaps: 0,
    ...(even || !few ? { levels: col.map((q) => q.w.said), lv: Int16Array.from(rows, (r) => r.k), ordered: true } : {}),
  };
  if (!few) W.num = undefined;
  const V: Col = {
    name: free(what ? plainName(what) : "Value"),
    short: what || "Value",
    type: "number",
    unit,
    dp,
    raw: rows.map((r) => col[r.k]!.c.raw[r.i] ?? ""),
    num: Float64Array.from(rows, (r) => round(col[r.k]!.c.num![r.i]!, dp)),
    gaps: 0,
  };
  t.turnedInto = id;
  return {
    id,
    from: t.from,
    ...(t.caption ? { caption: t.caption } : {}),
    n: rows.length,
    cols: [T, W, V],
    left: [],
    keep: new Uint8Array(rows.length).fill(1),
    notes: [...t.notes, `The table is turned round: one row for each ${t.rowName} and ${first.w.kind.toLowerCase()}.`],
    rowName: few ? t.rowName : "reading",
    made: true,
    ...(few ? { turned: { thing: T.name, when: W.name, value: V.name } } : {}),
  };
}
export { sayCol, unitFactor };
