import { book, isGap, parseDay, squash } from "./num";
import { tidied } from "./measure";
import { isOffer } from "./offers";
import { KINDS, PICTURE, type Kind } from "./plan";
import { cellNumbers, written } from "./written";

/**
 * The model's answer put straight before anything in it is checked: a field left out, "none" over a full list of
 * rows, a quoted "\"\"", "&amp;" for "&", values given as numbers or as one string, rows given as a map. Only the
 * shape is mended here. No number and no name is changed.
 */
export type Answer = {
  kind: Kind;
  finding: string;
  measure: string;
  across: string[];
  acrossName: string;
  rows: { name: string; values: string[] }[];
  rowIs: string;
  rowsAre: string;
  strong: string[];
  limit: { value: string; name: string; on: "values" | "across" | "" };
  title: string;
  note: { text: string; on: string; at: string };
  tested: string;
  /** A view of one long file, when the answer gives one. */
  file: { table: string; form: string; x: string; y: string[]; by: string } | null;
  /** What was put straight, for the log. */
  bent: string[];
};

const MARKS: Record<string, string> = book({
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  pound: "£",
  euro: "€",
  deg: "°",
  micro: "µ",
  ndash: "\u2013",
  mdash: "\u2014",
  minus: "\u2212",
  times: "×",
  plusmn: "±",
  sup2: "²",
  sup3: "³",
  frac12: "½",
  hellip: "…",
  lsquo: "\u2018",
  rsquo: "\u2019",
  ldquo: "\u201c",
  rdquo: "\u201d",
  middot: "·",
  le: "≤",
  ge: "≥",
});
const ENTITY = /&(?:#(\d{1,6})|#x([\da-f]{1,5})|([a-z]{2,6}\d?\d?));/gi;
const decoded = (s: string) =>
  s.replace(ENTITY, (all, d?: string, h?: string, n?: string) => {
    const k = d ? Number(d) : h ? parseInt(h, 16) : 0;
    return k > 31 && k < 0x110000 ? String.fromCodePoint(k) : (n && MARKS[n.toLowerCase()]) || all;
  });
/** No answer has a sentence longer than this. What is over it is noise, and slow to look for. */
const LONGEST = 600;
/** Plain words and numbers with one space between them: nothing in them to put straight. Nearly every name and every number of an answer is one. */
const CLEAN = /^[A-Za-z\d.,%]+(?: [A-Za-z\d.,%]+)*$/;
/** Any value as the words it holds, without the characters a database refuses: half of a pair, and the ones nobody can see. */
export function said(v: unknown): string {
  if (typeof v === "number") return Number.isFinite(v) ? String(v) : "";
  if (typeof v !== "string") return "";
  if (v.length <= LONGEST && CLEAN.test(v)) return v;
  let s = decoded(decoded(v.slice(0, LONGEST)))
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u200b-\u200f\u2060\ufeff]/g, "")
    .replace(/[\ud800-\udfff]/gu, "");
  s = squash(s.replace(/<\/?(?:b|i|em|strong|sub|sup|br|p|span)\b[^>]*>/gi, " "));
  for (let k = 0; k < 2; k++) {
    const q = /^(?:"([\s\S]*)"|'([\s\S]*)'|\u201c([\s\S]*)\u201d|\u2018([\s\S]*)\u2019|`([\s\S]*)`|\*\*([\s\S]*)\*\*|\\"([\s\S]*)\\")$/.exec(s),
      t = q?.slice(1).find((x) => x !== undefined);
    if (t === undefined || new RegExp(`[${s[0]!.replace(/[\\*]/g, "\\$&")}]`).test(t)) break;
    s = t.trim();
  }
  return s;
}
const NOTHING = /^(?:none|n\/?a|null|undefined|nil|empty|not applicable|no (?:limit|note)|-+|[\u2013\u2014]|\[\]|\{\})$/i;
/** The same for a field that may be left empty. */
const some = (v: unknown): string => {
  const s = said(v);
  return NOTHING.test(s) ? "" : s;
};
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : v === null || v === undefined || v === "" ? [] : [v]);
const isMap = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const nameIn = (v: unknown): string => (isMap(v) ? said(v.name ?? v.label ?? v.row ?? v.title ?? "") : said(v));

const KIND: Record<string, Kind> = book({
  dot: "dots",
  "dot plot": "dots",
  bar: "dots",
  bars: "dots",
  point: "dots",
  points: "dots",
  number: "dots",
  numbers: "dots",
  pair: "pairs",
  paired: "pairs",
  "before and after": "pairs",
  side: "sides",
  "two sides": "sides",
  groups: "sides",
  wholes: "whole",
  stacked: "whole",
  "stacked bar": "whole",
  composition: "whole",
  breakdown: "whole",
  pie: "whole",
  line: "lines",
  time: "lines",
  run: "lines",
  trend: "lines",
  share: "shares",
  part: "shares",
  parts: "shares",
  proportion: "shares",
  proportions: "shares",
  percentages: "shares",
  scatter: "cloud",
  "scatter plot": "cloud",
  clouds: "cloud",
  date: "dates",
  timeline: "dates",
  "time line": "dates",
  events: "dates",
  nothing: "none",
  "": "none",
  null: "none",
});
const kindIn = (v: unknown): Kind | null => {
  const k = said(v).toLowerCase();
  return (KINDS as readonly string[]).includes(k) ? (k as Kind) : (KIND[k] ?? null);
};

/** One row, however it was given: { name, values }, ["Mug A", "5", "6"], or its values under the names across. */
function rowIn(r: unknown, across: string[]): { name: string; values: string[] } | null {
  if (Array.isArray(r)) return r.length > 1 ? { name: nameIn(r[0]), values: (Array.isArray(r[1]) ? r[1] : r.slice(1)).map(value) } : null;
  if (!isMap(r)) return null;
  const name = nameIn(r),
    v = r.values ?? r.value ?? r.cells ?? r.numbers ?? r.data;
  if (v !== undefined) return { name, values: many(v, across) };
  const keys = Object.keys(r),
    own = across.map((a) => keys.find((k) => said(k).toLowerCase() === a.toLowerCase()));
  return own.some(Boolean) ? { name, values: own.map((k) => (k ? value(r[k]) : "")) } : name ? { name, values: [] } : null;
}
const value = (v: unknown): string => {
  const s = isMap(v) ? said(v.value ?? v.text ?? v.v ?? "") : said(v);
  return isGap(s) || NOTHING.test(s) ? "" : s;
};
/** Values in a list, in one string with commas or bars between them, or by the names across. */
function many(v: unknown, across: string[]): string[] {
  if (Array.isArray(v)) return v.map(value);
  if (isMap(v)) {
    const keys = Object.keys(v),
      own = across.map((a) => keys.find((k) => said(k).toLowerCase() === a.toLowerCase()));
    return own.some(Boolean) ? own.map((k) => (k ? value(v[k]) : "")) : keys.map((k) => value(v[k]));
  }
  const s = said(v),
    n = Math.max(1, across.length),
    bits = s.split(/\s*[|;]\s*|,\s+/);
  return n > 1 && bits.length === n ? bits.map(value) : [value(s)];
}

function objectIn(raw: unknown): Record<string, unknown> | null {
  let v = raw;
  if (typeof v === "string") {
    const s = v.replace(/^\s*```(?:json)?\s*|\s*```\s*$/g, ""),
      a = s.indexOf("{"),
      b = s.lastIndexOf("}"),
      tries = [s, a >= 0 && b > a ? s.slice(a, b + 1) : "", a >= 0 && b > a ? s.slice(a, b + 1).replace(/,\s*([}\]])/g, "$1") : ""];
    v = null;
    for (const t of tries) {
      if (!t) continue;
      try {
        v = JSON.parse(t);
        break;
      } catch {
        /* the next way */
      }
    }
  }
  if (Array.isArray(v) && v.length === 1) v = v[0];
  if (!isMap(v)) return null;
  // The whole answer inside one field: { "graph": { … } }.
  const keys = Object.keys(v);
  if (keys.length === 1 && isMap(v[keys[0]!])) v = v[keys[0]!];
  return v as Record<string, unknown>;
}

/**
 * "Significant" is the word for a test of chance, and a reader hears "big". On a graph it is "clear": "no clear difference",
 * "did not clearly change". Significant figures stay what they are.
 */
export const plainly = (s: string): string => {
  const as = (m: string, w: string) => (/^[A-Z]/.test(m) ? w.charAt(0).toUpperCase() + w.slice(1) : w);
  return s
    .replace(/\b(?:statistically )?significantly\b/gi, (m) => as(m, "clearly"))
    .replace(
      /\b(?:statistically )?significant(?= (?:[a-z]+ ){0,2}(?:differences?|changes?|effects?|gaps?|rises?|falls?|increases?|decreases?|drops?|links?|relationships?|improvements?|reductions?|associations?)\b)/gi,
      (m) => as(m, "clear"),
    );
};
export function mend(raw: unknown): Answer | null {
  const o = objectIn(raw);
  if (!o) return null;
  const bent: string[] = [],
    note = (s: string) => {
      if (!bent.includes(s)) bent.push(s);
    };
  const across = list(o.across)
      .map(nameIn)
      .filter((s, i, all) => s || all.length === 2),
    taken = new RegExp(`^(?:a |the |one )?${PICTURE}s?\\b`, "i").test(said(o.kind)),
    kind0 = taken ? null : kindIn(o.kind),
    given = o.rows;
  let rows = (
    isMap(given)
      ? Object.entries(given).map(([k, v]) =>
          isMap(v) && (v.values ?? v.value) !== undefined
            ? rowIn({ ...v, name: said(v.name) || k }, across)
            : { name: said(k), values: many(v, across) },
        )
      : list(given).map((r) => rowIn(r, across))
  ).filter((r): r is { name: string; values: string[] } => !!r);
  if (isMap(given)) note("rows was a map");
  const filled = rows.filter((r) => r.name && r.values.some(Boolean));
  if (filled.length < rows.length) note(`${rows.length - filled.length} empty rows were taken out`);
  // A row with no numbers at all is a gap the person has, when its name is the only thing missing from the rest.
  rows = rows.filter((r) => r.name && (r.values.some(Boolean) || (filled.length > 1 && r.values.length === filled[0]!.values.length)));
  const seen = new Set<string>(),
    whole = rows.length;
  rows = rows.filter((r) => {
    const k = JSON.stringify([r.name.toLowerCase(), r.values]);
    return !seen.has(k) && !!seen.add(k);
  });
  if (rows.length < whole) note("a row given twice was taken once");
  const f0 = isMap(o.file) ? o.file : { form: o.file },
    /* Its code beside the wrong name: { table: "O2" }. */ f = !some(f0.form) && isOffer(some(f0.table)) ? { ...f0, form: f0.table, table: "" } : f0,
    file =
      some(f.form) && (some(f.table) || isOffer(some(f.form)))
        ? { table: some(f.table), form: some(f.form), x: some(f.x), y: list(f.y).map(some).filter(Boolean), by: some(f.by) }
        : null;
  const lim = isMap(o.limit) ? o.limit : { value: o.limit },
    on = some(lim.on).toLowerCase(),
    n = isMap(o.note) ? o.note : { text: o.note };
  for (const k of ["kind", "measure", "across", "rows", "title", "note", "limit"]) if (o[k] === undefined) note(`${k} was missing`);
  const wide = Math.max(0, ...rows.map((r) => r.values.length));
  /* "file", with a view of a long file and no rows */ let kind = kind0 ?? ((file && !rows.length) || (taken && !rows.length) ? "dots" : "none");
  if (taken && !file) note("a picture was taken and not named");
  if (kind === "none" && rows.length && !rows.every((r) => !r.values.some(Boolean))) {
    kind = guessed(rows, across, wide);
    note(`kind was "${said(o.kind)}" over ${rows.length} rows: read as ${kind}`);
  }
  if (kind !== "none" && !rows.length && !file) note("rows were empty");
  return {
    kind,
    finding: some(o.finding),
    measure: tidied(some(o.measure), across),
    across,
    acrossName: some(o.acrossName),
    rows,
    rowIs: some(o.rowIs),
    rowsAre: some(o.rowsAre),
    strong: list(o.strong)
      .map(nameIn)
      .filter((s) => s && !NOTHING.test(s)),
    limit: { value: some(lim.value), name: some(lim.name), on: on === "across" || on === "x" ? "across" : on ? "values" : "" },
    title: plainly(some(o.title)).replace(/\s*\.$/, ""),
    note: { text: plainly(some(n.text)).replace(/\s*\.$/, ""), on: some(n.on), at: some(n.at) },
    tested: plainly(some(o.tested)).replace(/\s*\.$/, ""),
    file: rows.length ? null : file,
    bent,
  };
}
/** The picture a list of rows makes, when the answer names none that is known. */
function guessed(rows: Answer["rows"], across: string[], wide: number): Kind {
  const all = rows.flatMap((r) => r.values).filter(Boolean);
  if (wide <= 1 && all.length > 2 && all.every((v) => !!parseDay(v))) return "dates";
  if (wide <= 1) return all.every((v) => /\d\s*(?:\/|(?:out )?of)\s*\d/i.test(v)) ? "shares" : "dots";
  if (wide > 2) return "lines";
  const [, b] = across,
    n = rows.map((r) => r.values.map((v) => (cellNumbers(v)[0] ?? written(v)[0])?.v ?? NaN));
  return b &&
    /^(?:all|total|n|out of|whole|everyone|base)\b|\b(?:total|asked|in all|altogether)$/i.test(b) &&
    n.every(([p, w]) => Number.isInteger(p!) && Number.isInteger(w!) && p! <= w!)
    ? "shares"
    : "pairs";
}
