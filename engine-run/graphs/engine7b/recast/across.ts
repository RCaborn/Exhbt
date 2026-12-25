import { isUnit, normaliseUnit } from "../num";
import { saysOf } from "../forms/curve/shared";
import type { Material } from "../read-all";
import type { Reading } from "../recast";
import type { Col, Table } from "../table";
import { at, overSays, own, text, usable, wordsIn } from "./shared";

/**
 * Times, doses or distances that stand across the top of a table: "0 min, 15 min, 30 min", "t0, t15, t30", "5 mg, 10 mg, 20 mg". A row is one vessel or one
 * person, and its cells are one curve. Each cell becomes a reading along that scale, with the row's group beside it, so that every reading is drawn and the
 * average of each group runs through them.
 */
type Steps = { cols: Col[]; v: number[]; unit?: string; name: string };
const CLOCKS: Record<string, string> = {
  s: "s",
  sec: "s",
  secs: "s",
  second: "s",
  seconds: "s",
  min: "min",
  mins: "min",
  minute: "min",
  minutes: "min",
  h: "h",
  hr: "h",
  hrs: "h",
  hour: "h",
  hours: "h",
  d: "days",
  day: "days",
  days: "days",
  wk: "weeks",
  week: "weeks",
  weeks: "weeks",
  month: "months",
  months: "months",
};
const HEAD =
  /^(t|time|days?|d|weeks?|wk|months?|hours?|h|hr|min|mins|minutes?|dose|conc|depth|distance)?[\s_.+-]*(\d+(?:\.\d+)?)[\s_]*\(?([A-Za-z\u00b5\u03bc\u00b0%][A-Za-z\u00b5\u03bc\u00b0%/]{0,8})?\)?$/i;

/** The unit the write-up gives such a list of steps: "at 15, 30, 45, 60, 90 and 120 minutes". */
function unitSaid(v: readonly number[], m: Material): string | undefined {
  const list = /((?:\d+(?:\.\d+)?\s*(?:,|and|,\s*and|to)\s*){2,}\d+(?:\.\d+)?)\s*([A-Za-z\u00b5\u03bc\u00b0%/]+)/g;
  for (const q of text(m).matchAll(list)) {
    const n = [...q[1]!.matchAll(/\d+(?:\.\d+)?/g)].map((x) => Number(x[0])),
      u = q[2]!.toLowerCase();
    if (n.filter((x) => v.includes(x)).length >= 3 && (CLOCKS[u] || isUnit(q[2]!))) return CLOCKS[u] ?? normaliseUnit(q[2]!);
  }
  return undefined;
}
function stepsOf(t: Table, m: Material): Steps | null {
  const got = t.cols
      .filter((c) => !c.made && !!c.num && c.type !== "date")
      .flatMap((c) => {
        const q = HEAD.exec(c.name.trim());
        if (!q) return [];
        const pre = (q[1] ?? "").toLowerCase(),
          post = q[3] ?? "";
        return [{ c, v: Number(q[2]), pre, post, key: `${pre}|${post.toLowerCase()}` }];
      }),
    key = got.map((g) => g.key).find((k) => got.filter((g) => g.key === k || g.v === 0).length >= 4);
  if (!key) return null;
  const on = got.filter((g) => g.key === key || g.v === 0),
    v = on.map((g) => g.v);
  if (on.length < 4 || v.some((x, k) => k > 0 && x <= v[k - 1]!) || v.every((x) => x >= 1500 && x <= 2100 && Number.isInteger(x))) return null;
  const { pre, post } = got.find((g) => g.key === key)!,
    clock = CLOCKS[post.toLowerCase()] ?? (pre !== "t" && pre !== "time" ? CLOCKS[pre] : undefined),
    unit = clock ?? (post && isUnit(post) ? normaliseUnit(post) : undefined) ?? (!post ? unitSaid(v, m) : undefined);
  // Bare numbers over the columns are steps only where the write-up lists them with what they are in. "Q1 to Q5" and "2, 3, 4" are other things.
  if (!unit) return null;
  const timed = Object.values(CLOCKS).includes(unit),
    named = /\b(depth|distance|height|dose|concentration|temperature|speed|frequency|age|pressure|load)\b/i.exec(
      `${pre === "conc" ? "concentration" : pre} ${text(m)}`,
    )?.[1];
  return {
    cols: on.map((g) => g.c),
    v,
    unit,
    name: timed ? "Time" : named ? named.charAt(0).toUpperCase() + named.slice(1).toLowerCase() : "Amount",
  };
}
/** Whether the write-up speaks of what happens along the steps, and not of one of them alone. */
const RUNS =
  /\b(?:curves?|profiles?|time[- ]?course|over (?:time|the (?:first|next|last|whole)|\w+ (?:minutes|hours|days|weeks|months))|along|by (?:minute|hour|day|week|month)|at (?:the )?\d+(?:\.\d+)? ?(?:s|min|mins|minutes?|h|hours?|days?|weeks?|m[gM]|cm|m)\b|rose|rise[ns]?|peak\w*|released?|faster|slower|flatter|steeper|decay\w*|half[- ]?life|dose[- ]response|grew|growth)\b/i;

export const across: Reading = (m) =>
  own(m).flatMap((t) => {
    const s = stepsOf(t, m);
    if (!s || !RUNS.test(text(m))) return [];
    const rest = t.cols.filter((c) => !c.made && !s.cols.includes(c)),
      { rows, note } = usable(t, m);
    // Depths down the side and months across the top: a value at every crossing of two scales, which is another picture.
    if (rest.some((c) => c.type === "number" && !!c.unit && new Set(rows.map((i) => c.num![i])).size === rows.length && rows.length > 5)) return [];
    const levels = (c: Col) => new Set(rows.map((i) => c.raw[i] ?? "").filter(Boolean)).size,
      spoken = (c: Col) =>
        [...new Set(rows.map((i) => (c.raw[i] ?? "").toLowerCase()))].filter((l) => l.length > 1 && text(m).toLowerCase().includes(l)).length,
      by = rest
        .filter(
          (c) => (c.type === "group" || c.type === "label") && levels(c) >= 2 && levels(c) <= 5 && (levels(c) < rows.length || rows.length <= 5),
        )
        .sort((a, b) => spoken(b) - spoken(a))[0];
    if (!by && rows.length > 80) return [];
    const over = overSays(t),
      y = `${over.name ? over.name.charAt(0).toUpperCase() + over.name.slice(1) : "Reading"}${over.unit ? ` (${over.unit})` : ""}`,
      x = `${s.name} (${s.unit})`,
      name = by ? wordsIn(by.name).replace(/^./, (q) => q.toUpperCase()) : "";
    const who = rest.find((c) => c !== by && levels(c) > 1),
      cells = rows
        .flatMap((i) =>
          s.cols.map((c, k) => [
            ...(by ? [(by.raw[i] ?? "").replace(/^[a-z]/, (q) => q.toUpperCase())] : []),
            who ? `${wordsIn(who.name)} ${who.raw[i]}` : `row ${i + 1}`,
            s.v[k]!,
            at(t, c, i),
          ]),
        )
        .filter((r) => r.at(-1) !== null && (!by || r[0]));
    if (cells.length < 8) return [];
    // The same numbers at every step, dealt out afresh, are lanes, seats or places: an average of them along the steps is the same for ever, and a height for each says nothing.
    const dealt = s.cols.map((c) =>
      rows
        .map((i) => at(t, c, i))
        .filter((v) => v !== null)
        .sort((a, b) => Number(a) - Number(b))
        .join(),
    );
    if (rows.length > 2 && new Set(dealt).size === 1 && new Set(rows.map((i) => at(t, s.cols[0]!, i))).size > 2) return [];
    const thing =
      over.name ??
      /\b(glucose|concentration|temperature|height|weight|absorbance|score|strength|growth|release|yield|pressure|speed|level|volume|length|activity|pain)\b/i
        .exec(saysOf(m).length ? text(m) : "")?.[1]
        ?.toLowerCase() ??
      "each reading";
    return [
      {
        from: t,
        head: [...(by ? [name] : []), "From", x, y],
        rows: cells,
        notes: [
          `The ${s.v.length} columns ${s.cols[0]!.name} to ${s.cols.at(-1)!.name} are one reading each along ${s.name.toLowerCase()}.`,
          ...note,
        ],
        rowName: "reading",
        offers: [
          {
            form: "curve",
            parts: { x, y, ...(by ? { name } : {}) },
            set: { kind: "line", ...(over.name ? {} : { say: true }) },
            says: `${thing.split(/\s+/).slice(-3).join(" ")} at every step of ${s.name.toLowerCase()}, a curve for each ${name ? name.toLowerCase() : "set"}`,
          },
        ],
      },
    ];
  });
