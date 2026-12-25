import { captionUnit, sentenceUnit } from "./units";
import { dayText, plainName, round, unitFactor, withUnit } from "./num";
import { bound, has, numeric, sayCol, type Col, type Table } from "./table";
import type { Said, Sentence } from "./text";
import { timesIn, whenOf, type When } from "./when";
import { inWords, many, nounOf } from "./reader";
import { cap } from "./simple";
export { whenOf };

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
  !t.turned && !t.turnedInto && (!t.made || !!t.summary || !!t.few) && t.n >= 3 && (t.n <= SMALL.points || (t.n <= SMALL.rows && !twoThings(t)));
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

const FOLK =
  /^(?:ppts?|pp|pps|participants?|subjects?|subj|respondents?|persons?|people|students?|pupils?|children|child|patients?|volunteers?|players?|users?|adults?|runners?|drivers?|riders?|swimmers?|testers?|households?|houses?|homes?|plants?|trees?|pots?|dogs?|cats?|birds?)(?: (?:id|no\.?|number|code))?$/i;
type Asked = { form: string; x?: string; y: string[]; by?: string };
export type SmallView = { small: Small; form: "marks" | "time" | "cloud"; x?: string; y: string[]; by?: string };
/** How a small or a turned table is drawn when these columns are asked for, or null when its rows are drawn like any others. */
export function smallView(t: Table, v: Asked, pairs: { diff: string; a: string; b: string }[] = [], sloped = false): SmallView | null {
  if (t.turned) {
    const { thing, when, value } = t.turned;
    return t.cols.find((c) => c.name === thing)!.levels!.length <= SMALL.lines
      ? { small: "run", form: "time", x: when, y: [value], by: thing }
      : null;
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
  // People numbered 1 to 10 are ten people, and a line from one to the next says nothing.
  const folk = R && R.type === "order" && !R.unit && !L && FOLK.test(plainName(R.name)) && ![x, by].some((c) => c && c !== R) ? R : undefined;
  if (folk && n >= SMALL.min.pair)
    return ys.length > 1 && (ys[0]!.unit ?? "") === (ys[1]!.unit ?? "")
      ? { small: "pair", form: "marks", y: file(ys.slice(0, 2)), by: folk.name }
      : { small: "names", form: "marks", y: [ys[0]!.name], by: folk.name };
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

/** What the cells of a wide table measure, where the write-up says so: "Mean height in cm", "Sales in £m", or "mean grip" over a file called grip. */
function measured(all: Sentence[], unit: string | undefined, file: string): string {
  const no =
      /^(totals?|figures?|numbers?|values?|results?|data|amounts?|readings?|all|are|is|was|were|given|measured|recorded|everything|it|them|each|table|graph)$/i,
    base = file.replace(/\.[a-z]+$/i, "").toLowerCase();
  if (unit)
    for (const s of all) {
      const m = new RegExp(
        `(?:^|\\s)([a-z][a-z-]{2,})\\s+(?:is |are |was |were )?in\\s+${unit.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![a-z])`,
        "i",
      ).exec(s.text);
      if (m && !no.test(m[1]!)) return m[1]!.charAt(0).toUpperCase() + m[1]!.slice(1).toLowerCase();
    }
  if (/^[a-z]{3,14}$/.test(base) && !no.test(base) && all.some((s) => new RegExp(`\\b(?:mean|average|total) ${base}\\b`).test(s.low)))
    return base.charAt(0).toUpperCase() + base.slice(1);
  return "";
}
/** A column for each month, year or stage becomes three columns: the thing, when, and the value. */
export function turned(t: Table, id: string, said: Said[], all: Sentence[] = []): Table | null {
  if ((t.made && !t.few) || t.n < 2 || t.n > 5000) return null;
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
    if (down.length === 1 && set[set.length - 1]!.w.at < set[0]!.w.at)
      set = set.map((q, k) => (k >= down[0]! ? { ...q, w: { ...q.w, at: q.w.at + 12 } } : q));
  }
  // Two rows are two things as well, as long as they have two names: the group that trained and the one that didn't.
  const two = (c: Col) => t.n === 2 && !!c.raw[0]?.trim() && !!c.raw[1]?.trim() && c.raw[0]!.toLowerCase() !== c.raw[1]!.toLowerCase(),
    thing =
      t.cols.find((c) => !c.made && c.type === "label" && (once(t, c) || two(c))) ??
      t.cols.find((c) => !c.made && c.type === "group" && !c.num && (once(t, c) || two(c)));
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
      .map((q, k) => (q.w.kind === "Term" || set!.some((z) => z.w.loose) ? { ...q, w: { ...q.w, at: k } } : q)),
    few = t.n <= SMALL.lines,
    rows: { i: number; k: number }[] = [];
  const live = kept(t).filter((i) => col.some((q) => has(q.c, i))),
    empty = kept(t).filter((i) => !live.includes(i));
  for (const i of live)
    col.forEach((q, k) => {
      if (has(q.c, i)) rows.push({ i, k });
    });
  if (rows.length < 4) return null;
  const first = col[0]!,
    dp = Math.max(...col.map((q) => q.c.dp));
  let unit = first.c.unit;
  // The file gives no unit, and the write-up does wherever it quotes a cell.
  if (!unit)
    unit = sentenceUnit(
      said,
      rows.map((r) => ({ v: col[r.k]!.c.num![r.i]!, of: thing && kept(t).length > 1 ? [keyOf(thing, r.i)] : [] })),
    );
  const over = captionUnit(t.caption).name,
    what = first.w.rest || measured(all, unit, t.from.file) || (over && over.split(" ").length <= 4 ? over : ""),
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
        levels: live.map((i) => keyOf(thing, i)),
        lv: Int16Array.from(rows, (r) => live.indexOf(r.i)),
        num: undefined,
        ordered: false,
        gaps: 0,
      }
    : {
        name: free("Row"),
        short: "Row",
        type: "group",
        dp: 0,
        raw: rows.map(() => "All"),
        levels: ["All"],
        lv: new Int16Array(rows.length),
        gaps: 0,
      };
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
    levels: col.map((q) => q.w.said),
    lv: Int16Array.from(rows, (r) => r.k),
    ordered: true,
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
  // A cell with nothing in it leaves a hole in its line. The reader is told which.
  const lost = few ? col.flatMap((q) => live.filter((i) => !has(q.c, i)).map((i) => ({ i, k: q, low: bound(q.c.raw[i] ?? "") }))) : [],
    gaps2 = new Set(lost.map((q) => q.k)).size,
    who = [...new Set(lost.map((q) => q.i))],
    low = lost[0]?.low;
  // Six months with a hole in each are one thing to say, and "<0.1" was read, though it can't be placed.
  const summed =
    gaps2 < 3
      ? null
      : low && lost.every((q) => q.low?.way === low.way && q.low.than === low.than)
        ? `${who.length === 1 && thing ? keyOf(thing, who[0]!) : `${cap(inWords(lost.length))} readings`} read ${low.way} than ${withUnit(low.than, unit)}${who.length === 1 && thing ? ` in ${inWords(gaps2)} ${many(first.w.kind.toLowerCase())}` : ""} and ${who.length === 1 && thing ? "isn't" : "aren't"} drawn there.`
        : who.length === 1 && thing
          ? `${keyOf(thing, who[0]!)} has no number for ${inWords(gaps2)} ${many(first.w.kind.toLowerCase())}.`
          : `${cap(inWords(lost.length))} readings are missing.`;
  const holes = summed
      ? [summed]
      : few
        ? col.flatMap((q) => {
            const gone = live.filter((i) => !has(q.c, i));
            return gone.length
              ? [`${q.w.said} is missing for ${gone.length === 1 ? `one ${t.rowName}` : `${inWords(gone.length)} ${many(t.rowName)}`}.`]
              : [];
          })
        : [],
    notes = t.notes.filter((n) => !holes.length || !/ has no number where the file says /.test(n));
  return {
    id,
    from: t.from,
    ...(t.caption ? { caption: t.caption } : {}),
    n: rows.length,
    cols: [T, W, V],
    left: [],
    keep: new Uint8Array(rows.length).fill(1),
    notes: [
      ...notes,
      ...(thing ? empty.slice(0, 3).map((i) => `${keyOf(thing, i)} is missing: its row has no values.`) : []),
      ...holes,
      `The table is turned round: one row for each ${t.rowName} and ${first.w.kind.toLowerCase()}.`,
    ],
    rowName: few ? t.rowName : "reading",
    made: true,
    ...(few ? { turned: { thing: T.name, when: W.name, value: V.name } } : {}),
  };
}
export { sayCol, unitFactor };
/** A list with a row for each thing at each time, "Q1, Cakes, 120", is the same run already turned round: a line for each thing. */
export function alreadyTurned(t: Table): void {
  if (t.made || t.turned || t.turnedInto || t.n < 6 || t.n > 200) return;
  const own = t.cols.filter((c) => !c.made && !(c.type === "label" && once(t, c))),
    V = own.filter((c) => c.type === "number"),
    T = own.filter((c) => c.type === "group" && c.levels && !c.ordered),
    W = own.filter((c) => c.type === "group" && c.levels && c.ordered && !!timesIn(c.raw, (q) => !q.trim()));
  // Years down the side come as dates or whole numbers: two clubs over five years are two lines.
  const Y = own.find(
      (c) =>
        c.num &&
        !c.unit &&
        (c.type === "date"
          ? c.grain === "year" || c.grain === "month"
          : (c.type === "number" || c.type === "order") &&
            /^(?:year|month|week|day|term|round|visit|stage|session|wave)s?(?: (?:no\.?|number))?$/i.test(plainName(c.name))),
    ),
    n2 = V.filter((c) => c !== Y),
    g = T[0];
  if (
    Y &&
    own.length === 3 &&
    n2.length === 1 &&
    T.length === 1 &&
    (t.n < 12 || g!.levels!.length > 2) &&
    g!.levels!.length >= 2 &&
    g!.levels!.length <= SMALL.lines
  ) {
    const rows = kept(t),
      at2 = [...new Set(rows.map((i) => Y.num![i]!))].sort((a, b) => a - b),
      key = new Set(rows.map((i) => `${g!.lv![i]}|${Y.num![i]}`));
    if (
      at2.length >= 2 &&
      at2.length <= 13 &&
      key.size === rows.length &&
      rows.length >= g!.levels!.length * 2 &&
      rows.every((i) => has(g!, i) && has(Y, i))
    ) {
      const said = at2.map((v) => (Y.type === "date" ? dayText(v, Y.grain ?? "year") : String(v)));
      Object.assign(Y, {
        type: "order",
        levels: said,
        lv: Int16Array.from(Y.num!, (v) => at2.indexOf(v)),
        num: Float64Array.from(Y.num!, (v) => (Y.type === "date" && Y.grain === "year" ? new Date(v * 864e5).getUTCFullYear() : v)),
        grain: undefined,
      });
      t.turned = { thing: g!.name, when: Y.name, value: n2[0]!.name };
      if (!t.rowSaid || t.rowName === "row") t.rowName = nounOf(plainName(g!.name).toLowerCase());
      return;
    }
  }
  if (
    own.length !== 3 ||
    V.length !== 1 ||
    T.length !== 1 ||
    W.length !== 1 ||
    T[0]!.levels!.length < 2 ||
    T[0]!.levels!.length > SMALL.lines ||
    W[0]!.levels!.length > 13
  )
    return;
  const seen = new Set<string>();
  for (const i of kept(t)) {
    if (!has(T[0]!, i) || !has(W[0]!, i)) return;
    const k = `${T[0]!.lv![i]}|${W[0]!.lv![i]}`;
    if (seen.has(k)) return;
    seen.add(k);
  }
  if (seen.size < T[0]!.levels!.length * 2) return;
  const at = timesIn(W[0]!.raw, (q) => !q.trim())!;
  if (at.levels.length !== W[0]!.levels!.length) return;
  Object.assign(W[0]!, { type: "order", levels: at.levels, lv: at.lv, num: Float64Array.from(at.lv, (k) => at.at[k]!) });
  t.turned = { thing: T[0]!.name, when: W[0]!.name, value: V[0]!.name };
  t.rowName = nounOf(plainName(T[0]!.name).toLowerCase());
}
