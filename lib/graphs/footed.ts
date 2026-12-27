import { cellNumber, isGap, squash } from "./num";

/**
 * What a sheet works out under its own rows: "SD", "Min", "Max" and "n" beneath a class's marks, an "AVG" with an arrow, or a sum that nobody gave a name. Read as rows they
 * would be five more runners. A name alone proves nothing, since a runner can be called Max: the numbers in the row have to come out of the ones over it.
 */
type Kind = "mean" | "sum" | "median" | "sd" | "se" | "min" | "max" | "n" | "range";
const NAMES: [Kind, RegExp][] = [
    ["mean", /^(?:mean|average|avg|ave|av|x\u0304|x bar|\u03bc)$/i],
    ["sum", /^(?:(?:grand |sub ?-?)?totals?|sum|overall|\u03a3)$/i],
    ["median", /^(?:median|med)$/i],
    ["sd", /^(?:s\.?d|st(?:d|\.)?\.? ?dev(?:iation)?|std|standard deviation|stdevp?|\u03c3)$/i],
    ["se", /^(?:s\.?e(?:\.?m)?|std\.? ?err(?:or)?|standard error)$/i],
    ["min", /^(?:min|minimum|lowest)$/i],
    ["max", /^(?:max|maximum|highest|peak)$/i],
    ["n", /^(?:n|count|number|responses)$/i],
    ["range", /^range$/i],
  ],
  WORK: Record<Kind, (v: number[]) => number[]> = {
    mean: (v) => [avg(v)],
    sum: (v) => [v.reduce((a, b) => a + b, 0)],
    median: (v) => [mid(v)],
    sd: (v) => [spread(v, 1), spread(v, 0)],
    se: (v) => [spread(v, 1) / Math.sqrt(v.length), spread(v, 0) / Math.sqrt(v.length)],
    min: (v) => [Math.min(...v)],
    max: (v) => [Math.max(...v)],
    n: (v) => [v.length],
    range: (v) => [Math.max(...v) - Math.min(...v)],
  };
const avg = (v: number[]): number => v.reduce((a, b) => a + b, 0) / v.length,
  mid = (v: number[]): number => {
    const s = [...v].sort((a, b) => a - b),
      k = s.length >> 1;
    return s.length % 2 ? s[k]! : (s[k - 1]! + s[k]!) / 2;
  },
  spread = (v: number[], less: 0 | 1): number => {
    const m = avg(v);
    return Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / Math.max(1, v.length - less));
  };
/** "<- mean", "Mean:" and "St. dev." without what stands round them. */
const plain = (s: string): string => squash(s.replace(/^[\s<>=\u2190\u2192\u2191*-]+|[\s:=.*<>\u2190\u2192-]+$/g, ""));
const kindOf = (s: string): Kind | undefined => {
  const w = plain(s);
  return w ? NAMES.find(([, r]) => r.test(w))?.[0] : undefined;
};
export type Foot = { rows: string[][]; out: string[][]; notes: string[] };
/**
 * "Total food" under the pies, the cakes and the teas: the sum of the rows since the last one like it. Its name has the word, and its numbers have to add up. A "Total solids"
 * that somebody measured doesn't.
 */
const PART = /^(?:sub-? ?)?totals?\b[\s:,-]*\S|\S\s+(?:sub-? ?)?totals?$/i;
function between(rows: string[][], comma: boolean, loss: boolean): { rows: string[][]; out: string[][]; notes: string[] } | null {
  const num = (s?: string) => (s?.trim() && !isGap(s.trim()) ? cellNumber(s.trim(), comma, loss) : null),
    called = (r: string[]) => r.slice(0, 2).find((s) => s.trim() && !num(s) && PART.test(plain(s)) && plain(s).split(" ").length < 6);
  if (rows.length < 5 || rows.length > 5000 || !rows.some(called)) return null;
  const out: string[][] = [];
  let run: string[][] = [];
  for (const r of rows) {
    if (called(r) && run.length > 1) {
      let yes = 0,
        no = 0;
      r.forEach((s, c) => {
        const q = num(s),
          v = q ? run.flatMap((o) => num(o[c])?.v ?? []) : [];
        if (!q || !v.length) return;
        if (Math.abs(v.reduce((a, b) => a + b, 0) - q.v) <= 0.5001 * 10 ** -q.dp) yes++;
        else no++;
      });
      if (yes && !no) {
        out.push(r);
        run = [];
        continue;
      }
    }
    run.push(r);
  }
  // Accounts go on from their totals ("Gross profit", "Price per cup"), and there a total is a step of the sum that a reader may want. In a list every row is an item or a total.
  if (!out.length || run.length || out.length < rows.filter(called).length) return null;
  const list = out.slice(0, 4).map((r) => `"${plain(called(r)!).slice(0, 24)}"`);
  return {
    rows: rows.filter((r) => !out.includes(r)),
    out,
    notes: [
      out.length === 1
        ? `The ${list[0]} row adds up the rows over it and is left out.`
        : `${out.length > 4 ? `${out.length} rows such as ${list[0]} add` : `The ${list.slice(0, -1).join(", ")} and ${list.at(-1)} rows add`} up the rows over them and are left out.`,
    ],
  };
}
/** The rows without those worked out under them. `comma` is a decimal comma, and `under` counts the last rows that stood under a total: "SD" beneath "Mean" needs no proof. `loss` says that "(110)" is 110 under nothing. */
export function footed(all: string[][], comma = false, under = 0, loss = false): Foot {
  const parts = between(all, comma, loss),
    foot = footOf(parts?.rows ?? all, comma, under, loss);
  return parts ? { rows: foot.rows, out: [...parts.out, ...foot.out], notes: [...parts.notes, ...foot.notes] } : foot;
}
function footOf(rows: string[][], comma: boolean, under: number, loss: boolean): Foot {
  const none: Foot = { rows, out: [], notes: [] },
    wide = Math.max(0, ...rows.slice(0, 50).map((r) => r.length));
  if (rows.length < 4 || rows.length > 5000 || wide < 2) return none;
  const num = (r: string[], c: number): { v: number; dp: number } | null => {
      const s = (r[c] ?? "").trim();
      return s && !isGap(s) ? cellNumber(s, comma, loss) : null;
    },
    said = (r: string[]): { kind: Kind; at: number } | undefined => {
      for (let c = 0; c < r.length; c++) {
        const kind = (c < 3 || !r.slice(c + 1).some((x) => x.trim())) && (r[c] ?? "").trim() && !num(r, c) ? kindOf(r[c]!) : undefined;
        if (kind) return { kind, at: c };
      }
      return undefined;
    };
  /** Whether a row's numbers come out of the ones over it, by this sum in all of its columns that hold any. */
  const proven = (r: string[], over: string[][], kind: Kind, all: boolean): boolean => {
    let fine = 0,
      yes = 0,
      no = 0;
    for (let c = 0; c < wide; c++) {
      const q = num(r, c);
      if (!q) continue;
      const v = over.flatMap((o) => num(o, c)?.v ?? []);
      if (v.length < 3) continue;
      const near = Math.max(0.5001 * 10 ** -q.dp, Math.abs(q.v) * 1e-9);
      if (WORK[kind](v).some((w) => Math.abs(w - q.v) <= near)) {
        yes++;
        if (q.dp) fine++;
      } else no++;
    }
    // One whole number is a spread of the others by luck every so often: "SE" may be the south east.
    if ((kind === "sd" || kind === "se") && yes === 1 && !fine) return false;
    return yes > 0 && (all ? no === 0 : yes >= no);
  };
  // The block of them at the foot, from its first row on.
  let a = rows.length;
  while (a > 3 && said(rows[a - 1]!)) a--;
  while (a < rows.length && a < rows.length - under && !proven(rows[a]!, rows.slice(0, a), said(rows[a]!)!.kind, false)) a++;
  // "Max" may have run as fast as the fastest, "Med" may be the middle dose and "n" a no: one of those by itself says nothing, and neither does a word that other rows have too.
  const kinds = new Set(rows.slice(a).map((r) => said(r)!.kind)),
    lone = (r: string[]) => /^(?:n|count|number|responses|min|minimum|lowest|max|maximum|highest|peak|range|med)$/i.test(plain(r[said(r)!.at]!)),
    used = (r: string[]) => rows.slice(0, a).some((q) => squash(q[said(r)!.at] ?? "").toLowerCase() === squash(r[said(r)!.at]!).toLowerCase());
  let take = a < rows.length && !rows.slice(a).some(used) && (under > 0 || kinds.size > 1 || !rows.slice(a).every(lone));
  // A lone row of sums that nobody named: a blank where every other row has its name, and all of its numbers come out right.
  const last = rows.at(-1)!,
    named = rows.slice(0, -1).filter((r) => (r[0] ?? "").trim()).length === rows.length - 1;
  let bare: Kind | undefined;
  if (!take && named && !(last[0] ?? "").trim() && rows.length > 4) {
    const over = rows.slice(0, -1),
      n = Array.from({ length: wide }, (_, c) => c).filter((c) => num(last, c)).length;
    bare = (["sum", "mean"] as const).find((k) => n > 0 && proven(last, over, k, true));
    // One number of two figures can come out right by luck, and 250 among 240, 250 and 260 is a stall like the others. An average seldom comes out as round as they are.
    if (bare === "mean" && n === 1 && last.every((x, c) => !num(last, c) || num(last, c)!.dp <= Math.max(...over.map((o) => num(o, c)?.dp ?? 0))))
      bare = undefined;
    if (
      bare &&
      n === 1 &&
      last.map((x, c) => (num(last, c) ? x.replace(/\D/g, "").replace(/^0+/, "").length : 0)).reduce((p, q) => Math.max(p, q), 0) < 3
    )
      bare = undefined;
    if (bare) {
      a = rows.length - 1;
      take = true;
    }
  }
  if (!take) return none;
  const out = rows.slice(a),
    names = out.map((r) => (bare ? "" : plain(r[said(r)!.at]!).slice(0, 24))),
    list = names.map((s) => `"${s}"`),
    text = list.length > 1 ? `${list.slice(0, -1).join(", ")} and ${list.at(-1)}` : list[0]!;
  return {
    rows: rows.slice(0, a),
    out,
    notes: [
      bare
        ? `The last row has no name and ${bare === "sum" ? "adds up" : "is the average of"} the rows over it, so it is left out.`
        : `The ${text} ${out.length > 1 ? "rows are worked out from the rows over them and are" : "row is worked out from the rows over it and is"} left out.`,
    ],
  };
}
