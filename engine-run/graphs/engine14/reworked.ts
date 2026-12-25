import { has, type Col, type Table } from "./table";
import { book, monthOf, plainName } from "./num";
import type { Sentence } from "./text";
import { named, stretch, stretches } from "./likeness";

/**
 * Tables and columns worked out only to look behind a write-up's numbers, because write-ups work this way:
 * two sheets with the same headings read as one, a change from first to last for each person, whether a
 * guess was right, where a reading falls in a cycle, and the letters that begin a run of labels.
 * The person's own tables are never changed: each of these is a copy.
 */

/* ---------------- a column cut into sets ---------------- */

/** The rows of a table, sorted into sets by what one column says. -1 where it says nothing. */
export type Sorter = { col: Col; levels: string[]; lv: ArrayLike<number>; /** The levels as numbers, where they are. */ nums?: number[] };
export function sorter(t: Table, c: Col, most = 60): Sorter | null {
  if (c.lv && c.levels)
    return c.levels.length < 2 || c.levels.length > most
      ? null
      : {
          col: c,
          levels: c.levels,
          lv: c.lv,
          ...(c.levels.every((l) => /^[-\u2212]?\d+(?:\.\d+)?$/.test(l)) ? { nums: c.levels.map((l) => Number(l.replace("\u2212", "-"))) } : {}),
        };
  if (t.n < 4) return null;
  const seen = new Map<string | number, number>(),
    levels: string[] = [],
    lv = new Int32Array(t.n).fill(-1);
  let full = 0;
  for (let i = 0; i < t.n; i++) {
    if (!has(c, i)) continue;
    const k = c.num ? c.num[i]! : c.raw[i]!.trim().toLowerCase();
    let j = seen.get(k);
    if (j === undefined) {
      if (seen.size >= most) return null;
      j = seen.size;
      seen.set(k, j);
      levels.push(
        c.num ? (c.type === "date" ? new Date(Math.floor(c.num[i]!) * 864e5).toISOString().slice(0, 10) : String(c.num[i])) : c.raw[i]!.trim(),
      );
    }
    lv[i] = j;
    full++;
  }
  if ((levels.length < 2 && c.type !== "other") || !levels.length || full < levels.length * 1.5) return null;
  if (!c.num || c.type === "date") return { col: c, levels, lv };
  const v = levels.map(Number),
    to = v.map((_, k) => k).sort((a, b) => v[a]! - v[b]!),
    at = new Int32Array(to.length);
  to.forEach((k, j) => (at[k] = j));
  for (let i = 0; i < t.n; i++) if (lv[i]! >= 0) lv[i] = at[lv[i]!]!;
  return { col: c, levels: to.map((k) => levels[k]!), lv, nums: to.map((k) => v[k]!) };
}

/** Bands a column writes with numbers in them ("<18", "18+", "18-25"), read as the names they are. */
export function banded(t: Table): Col[] {
  return t.cols
    .filter((c) => c.type === "number" && !c.made && c.raw.length === t.n)
    .flatMap((c): Col[] => {
      const levels: string[] = [],
        lv = new Int16Array(t.n).fill(-1);
      let marks = 0;
      for (let i = 0; i < t.n; i++) {
        const r = c.raw[i]!.trim();
        if (!r) continue;
        let k = levels.findIndex((l) => l.toLowerCase() === r.toLowerCase());
        if (k < 0) {
          if (levels.length >= 12) return [];
          k = levels.length;
          levels.push(r);
          if (/[<>+\u2264\u2265]|\d\s*(?:-|\u2013|to)\s*\d/.test(r)) marks++;
        }
        lv[i] = k;
      }
      return levels.length >= 2 && marks >= levels.length / 2 && t.n >= levels.length * 3
        ? [group(`${plainName(c.name)}, as written`, levels, lv, `the bands "${c.name}" is written in`)]
        : [];
    });
}

/* ---------------- two sheets read as one ---------------- */

const stemOf = (f: string) => f.replace(/\.[a-z]{2,5}$/i, "").trim();
/** Tables with the same headings, one under the other, with a column that says which each row came from. */
const together = (l: string[]) => {
  const a = [...new Set(l.filter(Boolean))],
    n = a.length > 4 ? 3 : a.length - 1;
  return a.length < 2 ? (a[0] ?? "") : `${a.slice(0, n).join(", ")} and ${a.length > 4 ? `${a.length - n} more` : a[n]}`;
};
export function stacked(ts: Table[]): Table[] {
  const sets = new Map<string, Table[]>(),
    own = (t: Table) => t.cols.filter((c) => !c.made);
  for (const t of ts) {
    if (t.made || t.turned || t.from.kind === "pdf-figure" || t.from.kind === "picture" || t.n < 3) continue;
    const k = own(t)
      .filter((c) => c.num || c.type === "group" || c.type === "label")
      .map((c) => c.name.toLowerCase())
      .sort()
      .join("|");
    (sets.get(k) ?? sets.set(k, []).get(k)!).push(t);
  }
  const out: Table[] = [];
  for (const q of sets.values()) {
    if (q.length < 2 || q.length > 12) continue;
    const n = q.reduce((s, t) => s + t.n, 0),
      a = q[0]!,
      cols: Col[] = [];
    if (n > 60_000) continue;
    for (const c of a.cols) {
      const all = q.map((t) => t.cols.find((d) => d.name.toLowerCase() === c.name.toLowerCase()));
      if (!all.every((d): d is Col => !!d)) continue;
      const raw = all.flatMap((d, k) => (d.raw.length ? d.raw : new Array<string>(q[k]!.n).fill("")));
      if (all.every((d) => d.num)) {
        const num = new Float64Array(n);
        let o = 0;
        all.forEach((d, k) => {
          num.set(d.num!, o);
          o += q[k]!.n;
        });
        cols.push({
          name: c.name,
          short: c.short,
          type: all.some((d) => d.type === "date") ? "date" : all.every((d) => d.type === "order") ? "order" : "number",
          ...(all.find((d) => d.unit) ? { unit: all.find((d) => d.unit)!.unit } : {}),
          dp: Math.max(...all.map((d) => d.dp)),
          raw,
          num,
          ...(c.grain ? { grain: c.grain } : {}),
          gaps: all.reduce((s, d) => s + d.gaps, 0),
          ...(c.made ? { made: c.made } : {}),
        });
      } else if (all.every((d) => d.lv && d.levels)) {
        const levels: string[] = [],
          lv = new Int16Array(n).fill(-1);
        let o = 0;
        all.forEach((d, k) => {
          const to = d.levels!.map((l) => {
            let j = levels.findIndex((m) => m.toLowerCase() === l.toLowerCase());
            if (j < 0) {
              j = levels.length;
              levels.push(l);
            }
            return j;
          });
          for (let i = 0; i < q[k]!.n; i++) lv[o + i] = d.lv![i]! < 0 ? -1 : to[d.lv![i]!]!;
          o += q[k]!.n;
        });
        cols.push({
          name: c.name,
          short: c.short,
          type: "group",
          dp: 0,
          raw,
          lv,
          levels,
          ...(c.ordered ? { ordered: true } : {}),
          gaps: all.reduce((s, d) => s + d.gaps, 0),
          ...(c.made ? { made: c.made } : {}),
        });
      } else if (!c.made)
        cols.push({
          name: c.name,
          short: c.short,
          type: all.every((d) => d.type === "label") ? "label" : "other",
          dp: 0,
          raw,
          gaps: all.reduce((s, d) => s + d.gaps, 0),
        });
    }
    const sheets = q.map((t) => t.from.part ?? stemOf(t.from.file));
    if (new Set(sheets).size < sheets.length || !cols.some((c) => c.num)) continue;
    const lv = new Int16Array(n),
      keep = new Uint8Array(n),
      left: Table["left"] = [];
    let o = 0;
    q.forEach((t, k) => {
      lv.fill(k, o, o + t.n);
      keep.set(t.keep, o);
      left.push(...t.left.map((l) => ({ ...l, row: l.row + o })));
      o += t.n;
    });
    let name = q[0]!.from.part ? "Sheet" : "File";
    for (let k = 2; cols.some((c) => c.name.toLowerCase() === name.toLowerCase()); k++) name = `Sheet ${k}`;
    cols.push({
      name,
      short: name,
      type: "group",
      dp: 0,
      raw: [],
      lv,
      levels: sheets,
      gaps: 0,
      made: `which ${q[0]!.from.part ? "sheet" : "file"} each row came from`,
    });
    out.push({
      ...a,
      id: q.map((t) => t.id).join("+"),
      from: { ...a.from, file: together(q.map((t) => t.from.file)), ...(a.from.part ? { part: together(q.map((t) => t.from.part ?? "")) } : {}) },
      n,
      cols,
      left,
      keep,
      notes: [...new Set(q.flatMap((t) => t.notes))],
      made: true,
      turnedInto: undefined,
      foldedInto: undefined,
    });
  }
  return out;
}

/* ---------------- a change for each ---------------- */

export const CHANGE =
  /\b(?:chang(?:e|ed|es)|gain(?:s|ed)?|drop(?:s|ped)?|falls?|fell|rises?|rose|slow(?:ed|er|down)|increas(?:e|ed|es)|decreas(?:e|ed|es)|improv(?:e|ed|ement)|loss|lost|los(?:e|es)|growth|grew|gr[eo]w|differences?)\b/i;
const col = (name: string, v: number[], unit: string | undefined, dp: number, made: string): Col => {
  const num = Float64Array.from(v, (q) => (Number.isFinite(q) ? Number(q.toPrecision(12)) : NaN));
  return { name, short: name, type: "number", ...(unit ? { unit } : {}), dp, raw: [], num, gaps: v.filter((q) => !Number.isFinite(q)).length, made };
};
const same = (c: Col, i: number, j: number) =>
  c.lv ? c.lv[i] === c.lv[j] : c.num ? c.num[i] === c.num[j] || (Number.isNaN(c.num[i]!) && Number.isNaN(c.num[j]!)) : c.raw[i] === c.raw[j];
/** One row for each pair of rows `[a, b]`: what stays the same in both, and how far each measure went. */
function between(t: Table, id: string, pairs: [number, number][], groups: number[][], not: Col[], how: (c: Col) => string): Table | null {
  const cols: Col[] = [];
  let some = false;
  for (const c of t.cols) {
    if (not.includes(c)) continue;
    if ((!c.num || c.type === "group") && c.type !== "other" && groups.every((g) => g.every((i) => same(c, i, g[0]!)))) {
      cols.push({
        ...c,
        raw: c.raw.length ? pairs.map(([a]) => c.raw[a]!) : [],
        ...(c.num ? { num: Float64Array.from(pairs, ([a]) => c.num![a]!) } : {}),
        ...(c.lv ? { lv: Int16Array.from(pairs, ([a]) => c.lv![a]!) } : {}),
        gaps: 0,
      });
      continue;
    }
    if (c.type !== "number" || c.made) continue;
    const x = pairs.map(([a]) => c.num![a]!),
      y = pairs.map(([, b]) => c.num![b]!),
      short = plainName(c.name),
      d = x.map((v, k) => y[k]! - v);
    if (d.filter((v) => !Number.isNaN(v)).length < 6) continue;
    some = true;
    cols.push(col(`${short} change`, d, c.unit === "%" ? "points" : c.unit, c.dp, how(c)));
    if (x.every((v) => Number.isNaN(v) || v > 0))
      cols.push(
        col(
          `${short} change, %`,
          d.map((v, k) => (100 * v) / x[k]!),
          "%",
          1,
          `${how(c)}, as a percentage of where it began`,
        ),
      );
  }
  return some
    ? {
        ...t,
        id,
        n: pairs.length,
        cols,
        left: [],
        keep: Uint8Array.from(pairs, ([a, b]) => (t.keep[a] && t.keep[b] ? 1 : 0)),
        holds: undefined,
        made: true,
      }
    : null;
}
/** Whether a column's values come round again, as the steps of many runs do. */
function repeats(o: Col, n: number): boolean {
  const s = new Set<number>();
  for (const v of o.num!) if (!Number.isNaN(v) && s.size <= n / 6) s.add(v);
  return s.size > 1 && s.size <= n / 6;
}
/** What may say which run a row is of: its name, or its name and one group. */
function keys(t: Table, o: Col): Col[][] {
  const who = t.cols.find((c) => c.type === "label" && !c.made);
  return who
    ? [
        [who],
        ...t.cols
          .filter((c) => c !== o && !c.made && c.type === "group" && c.lv)
          .slice(0, 6)
          .map((c) => [who, c]),
      ]
    : [];
}
/** The rows that share these, in order along the column. Nothing where one place holds two rows. */
function shared(t: Table, o: Col, by: Col[]): number[][] {
  const at = new Map<string, number[]>();
  for (let i = 0; i < t.n; i++) {
    if (Number.isNaN(o.num![i]!) || by.some((c) => !has(c, i))) continue;
    const k = by.map((c) => (c.lv ? c.lv[i] : c.raw[i]!.trim().toLowerCase())).join("|");
    (at.get(k) ?? at.set(k, []).get(k)!).push(i);
  }
  const runs = [...at.values()].map((r) => r.sort((a, b) => o.num![a]! - o.num![b]!));
  return runs.some((r) => r.some((i, k) => k > 0 && o.num![i] === o.num![r[k - 1]!])) ? [] : runs;
}
/** One row for each run of readings along an ordered column (a player's ten sprints), or for each person with a row before and a row after. */
export function changes(t: Table): Table[] {
  const out: Table[] = [];
  if (t.n < 12 || t.n > 20_000 || (t.made && !t.turned)) return out;
  for (const o of t.cols) {
    if (out.length >= 2 || o.made || !o.num || o.type === "other" || o.type === "label") continue;
    // Every run starts and ends at the same place, or "from first to last" means nothing.
    const ends = (runs: number[][]) => {
      if (runs.length < 6 || t.n / runs.length < 2 || t.n / runs.length > 400) return null;
      const from = o.num![runs[0]![0]!]!,
        to = o.num![runs[0]![runs[0]!.length - 1]!]!,
        whole = runs.filter((r) => o.num![r[0]!] === from && o.num![r[r.length - 1]!] === to);
      return whole.length < runs.length * 0.8 || from === to ? null : { from, to, whole };
    };
    // Runs: the rows between one step down and the next, as a file is written. In another order, the rows that share a name, or a name and a group.
    const runs: number[][] = [];
    let last = Infinity;
    for (let i = 0; i < t.n; i++) {
      const v = o.num[i]!;
      if (Number.isNaN(v)) continue;
      if (v <= last) runs.push([]);
      runs[runs.length - 1]!.push(i);
      last = v;
    }
    let got = ends(runs);
    if (!got && repeats(o, t.n)) for (const by of keys(t, o)) if ((got = ends(shared(t, o, by)))) break;
    if (!got) continue;
    const { from, to, whole } = got;
    const q = between(
      t,
      `${t.id}:${out.length + 1}`,
      whole.map((r) => [r[0]!, r[r.length - 1]!]),
      whole,
      [o],
      (c) => `how far "${c.name}" went from ${plainName(o.name).toLowerCase()} ${from} to ${to}, for each run`,
    );
    if (q) out.push(q);
  }
  for (const g of t.cols) {
    if (out.length >= 4 || !g.lv || g.levels?.length !== 2) continue;
    const who = t.cols.find((c) => c.type === "label" && !c.made);
    if (!who) break;
    const at = new Map<string, [number, number]>();
    let twice = 0;
    for (let i = 0; i < t.n; i++) {
      if (g.lv[i]! < 0 || !has(who, i)) continue;
      const k = who.raw[i]!.trim().toLowerCase(),
        e = at.get(k) ?? at.set(k, [-1, -1]).get(k)!;
      if (e[g.lv[i]!]! >= 0) twice++;
      e[g.lv[i]!] = i;
    }
    const both = [...at.values()].filter(([a, b]) => a >= 0 && b >= 0);
    if (twice || both.length < 6 || both.length < at.size * 0.7) continue;
    const q = between(
      t,
      `${t.id}:${g.name}`,
      both,
      both,
      [g],
      (c) => `"${c.name}" at ${g.levels![1]} less ${g.levels![0]}, for each ${plainName(who.name).toLowerCase()}`,
    );
    if (q) out.push(q);
  }
  return out;
}
/** Later minus earlier as a percentage of the earlier, for two readings that stand side by side. */
export function sideChanges(t: Table, pairs: { diff: string; a: string; b: string }[]): Col[] {
  return pairs.slice(0, 3).flatMap((p): Col[] => {
    const a = t.cols.find((c) => c.name === p.a),
      b = t.cols.find((c) => c.name === p.b);
    if (!a?.num || !b?.num || a.unit === "%") return [];
    const num = new Float64Array(t.n).fill(NaN);
    let gaps = 0;
    for (let i = 0; i < t.n; i++) {
      const v = (100 * (a.num[i]! - b.num[i]!)) / b.num[i]!;
      if (Number.isFinite(v)) num[i] = Number(v.toPrecision(12));
      else gaps++;
    }
    return [
      {
        name: `${plainName(a.name)} change, %`,
        short: `${plainName(a.name)} change, %`,
        type: "number",
        unit: "%",
        dp: 1,
        raw: [],
        num,
        gaps,
        made: `"${a.name}" against "${b.name}", as a percentage, for each ${t.rowName}`,
      },
    ];
  });
}

/* ---------------- whether two columns agree ---------------- */

/** "Was the guess right?": yes where two columns that hold the same answers say the same. */
export function agreed(t: Table): Col[] {
  const g = t.cols.filter((c) => !c.made && c.lv && c.levels && !c.num && c.levels.length >= 2).slice(0, 8),
    out: Col[] = [];
  for (let i = 0; i < g.length; i++)
    for (let j = i + 1; j < g.length; j++) {
      const a = g[i]!,
        b = g[j]!,
        A = a.levels!.map((l) => l.toLowerCase()),
        B = b.levels!.map((l) => l.toLowerCase()),
        both = A.filter((l) => B.includes(l)).length;
      if (both < 2 || both < Math.max(A.length, B.length) * 0.75) continue;
      const to = A.map((l) => B.indexOf(l)),
        lv = new Int16Array(t.n);
      let gaps = 0;
      for (let k = 0; k < t.n; k++) {
        const x = a.lv![k]!,
          y = b.lv![k]!;
        lv[k] = x < 0 || y < 0 ? -1 : to[x] === y ? 1 : 0;
        if (lv[k]! < 0) gaps++;
      }
      out.push({
        name: `${a.name} is ${b.name}`,
        short: `${a.name} is ${b.name}`,
        type: "group",
        dp: 0,
        raw: [],
        lv,
        levels: ["no", "yes"],
        gaps,
        made: `yes where "${a.name}" and "${b.name}" say the same`,
      });
    }
  return out.slice(0, 12);
}

/* ---------------- where in a cycle ---------------- */

const EVERY: Record<string, number> = book({ day: 1, hour: 1 / 24, minute: 1 / 1440, second: 1 / 86400, week: 7, year: 365.25 });
/** Readings laid over one another as if they came from a single cycle: "0.0 to 0.1" of a 5.37-day cycle. */
export function cycled(t: Table, names: string[], said: string, all: Sentence[]): Col[] {
  const s = stretches(names);
  if (!s) return [];
  const lo = Math.min(...s.at.map((q) => q.lo)),
    hi = Math.max(...s.at.map((q) => q.hi)),
    whole = lo === 0 && (hi === 1 || hi === 100 || hi === 360) ? hi : 0;
  if (!whole) return [];
  const of = (q: string) => {
    const m =
      /(\d+(?:\.\d+)?)[\s-]*(day|hour|minute|second|week|year)s?\b[^.;]{0,24}\b(?:cycle|period|phase|orbit|rotation|tide)/i.exec(q) ??
      /\b(?:cycle|period|phase|orbit|rotation|tide)\b[^.;\d]{0,24}(\d+(?:\.\d+)?)[\s-]*(day|hour|minute|second|week|year)s?\b/i.exec(q);
    return m ? { p: Number(m[1]), u: m[2]!.toLowerCase() } : null;
  };
  if (!/\b(?:cycle|period|phase|orbit|rotation|tide)/i.test(said)) return [];
  const c = of(said) ?? all.map((q) => of(q.text)).find(Boolean);
  if (!c || !(c.p > 0)) return [];
  const out: Col[] = [];
  for (const x of t.cols) {
    if (!x.num || x.made || !(x.type === "number" || x.type === "date" || x.type === "order")) continue;
    const u = x.unit && book<string>({ s: "second", min: "minute", h: "hour", hr: "hour" })[x.unit],
      p = x.type === "date" ? c.p * EVERY[c.u]! : u ? (c.p * EVERY[c.u]!) / EVERY[u]! : c.p;
    let a = Infinity,
      b = -Infinity,
      up = 0,
      n = 0,
      last = NaN;
    for (const v of x.num) {
      if (Number.isNaN(v)) continue;
      if (v < a) a = v;
      if (v > b) b = v;
      if (!(v < last)) up++;
      n++;
      last = v;
    }
    if (n < 20 || b - a < p * 2 || up < n * 0.9) continue;
    // Counted from a time the write-up gives, or from nothing.
    const starts = new Set<number>();
    for (const q of all)
      for (const m of q.text.matchAll(/(?<![\d.])\d{2,}(?:\.\d+)?/g)) {
        const v = Number(m[0]);
        if (v >= a - p && v <= b + p && starts.size < 6) starts.add(v);
      }
    starts.add(0);
    for (const e of starts) {
      const num = new Float64Array(t.n).fill(NaN);
      let gaps = 0;
      for (let i = 0; i < t.n; i++) {
        const v = x.num[i]!;
        if (Number.isNaN(v)) {
          gaps++;
          continue;
        }
        const q = (v - e) / p;
        num[i] = Number(((q - Math.floor(q)) * whole).toFixed(6));
      }
      out.push({
        name: `Part of the cycle${out.length ? ` ${out.length + 1}` : ""}`,
        short: "Part of the cycle",
        type: "number",
        dp: 3,
        raw: [],
        num,
        gaps,
        made: `"${x.name}" laid over a ${c.p}-${c.u} cycle${e ? `, counted from ${e}` : ""}`,
      });
    }
  }
  return out.slice(0, 12);
}

/* ---------------- the letters that begin a run of labels ---------------- */

/** M1, M2, W1, W2: two sets, M and W. A heading said again part-way down the sheet is no label. */
export function lettered(t: Table): Col[] {
  return t.cols
    .filter((c) => c.type === "label" && !c.made)
    .flatMap((c): Col[] => {
      const own = c.name.trim().toLowerCase(),
        v = c.raw.map((r, i) =>
          has(c, i) && r.trim().toLowerCase() !== own
            ? (/^(.*?[A-Za-z)])[\s_#.-]*(?:(?:rep|run|trial|sample|pos(?:ition)?|no)\.?\s*)?\d{1,3}[a-z]?$/
                .exec(r.trim())?.[1]
                ?.replace(/[\s_#.-]+$/, "") ?? "")
            : null,
        ),
        full = v.filter((q) => q !== null),
        yes = full.filter(Boolean);
      if (yes.length < 4 || yes.length < full.length * 0.8) return [];
      const levels: string[] = [],
        lv = new Int16Array(t.n).fill(-1);
      v.forEach((q, i) => {
        if (!q) return;
        let k = levels.findIndex((l) => l.toLowerCase() === q.toLowerCase());
        if (k < 0) {
          k = levels.length;
          levels.push(q);
        }
        lv[i] = k;
      });
      if (levels.length < 2 || levels.length > 24 || yes.length < levels.length * 2) return [];
      return [group(`${plainName(c.name)} set`, levels, lv, `the letters "${c.name}" begins with`)];
    });
}
const group = (name: string, levels: string[], lv: Int16Array, made: string): Col => ({
  name,
  short: name,
  type: "group",
  dp: 0,
  raw: [],
  lv,
  levels,
  gaps: lv.reduce((n, v) => n + (v < 0 ? 1 : 0), 0),
  made,
});

/* ---------------- several answers under one name ---------------- */

const REST = /^(?:(?:all |the |any )?(?:others?|rest|remaining|remainder)\b|every(?:one|thing|body|where) else\b|(?:all|any) (?:the )?other )/i,
  DAYS = ["thu", "fri", "sat", "sun", "mon", "tue", "wed"];
const SEASON: [RegExp, number[]][] = [
  [/\bwinter\b/i, [11, 0, 1]],
  [/\bspring\b/i, [2, 3, 4]],
  [/\bsummer\b/i, [5, 6, 7]],
  [/\b(?:autumn|fall)\b/i, [8, 9, 10]],
];
/** Names that gather several of a column's answers: "Weekend", "Winter", "Everything else", or "Under 2 hours" where the file has four bands. */
export function gathered(t: Table, names: string[]): Col[] {
  if (names.length < 2 || names.length > 8) return [];
  const out: Col[] = [],
    k = names.length;
  const put = (c: Col, to: (i: number) => number, how: string) => {
    const lv = new Int16Array(t.n).fill(-1),
      n = new Array<number>(k).fill(0);
    for (let i = 0; i < t.n; i++) {
      const j = to(i);
      lv[i] = j;
      if (j >= 0) n[j]!++;
    }
    if (n.every((v) => v > 0)) out.push(group(`${plainName(c.name)}, grouped`, names, lv, how));
  };
  const by = (c: Col, of: number[], how: string) => {
    if (of.some((v) => v >= 0) && new Set(of.filter((v) => v >= 0)).size === k && of.filter((v) => v >= 0).length > k)
      put(c, (i) => (c.lv![i]! < 0 ? -1 : of[c.lv![i]!]!), how);
  };
  const end = names.findIndex((n) => /\bweek-?\s?ends?\b/i.test(n)),
    week = names.findIndex((n) => /\b(?:week-?\s?days?|(?:school|working|work) days?)\b/i.test(n)),
    day = (d: number) => (d === 2 || d === 3 ? end : week),
    pairOf = k === 2 && end >= 0 && week >= 0;
  const months = names.map((n) => SEASON.find(([re]) => re.test(n))?.[1]),
    season = months.every(Boolean) && new Set(months).size === k,
    inSeason = (m: number) => months.findIndex((q) => q!.includes(m)),
    rest = names.findIndex((n) => REST.test(n)),
    bands = stretches(names);
  for (const c of t.cols) {
    if (c.type === "date" && c.num) {
      if (pairOf)
        put(c, (i) => (Number.isNaN(c.num![i]!) ? -1 : day(((Math.floor(c.num![i]!) % 7) + 7) % 7)), `weekdays and weekends, from "${c.name}"`);
      if (season) put(c, (i) => (Number.isNaN(c.num![i]!) ? -1 : inSeason(new Date(c.num![i]! * 864e5).getUTCMonth())), `seasons, from "${c.name}"`);
      continue;
    }
    if (!c.lv || !c.levels || c.levels.length <= 2) continue;
    const L = c.levels;
    if (pairOf) {
      const at = L.map((l) => DAYS.findIndex((d) => l.toLowerCase().startsWith(d)));
      if (at.every((d) => d >= 0)) by(c, at.map(day), `weekdays and weekends, from "${c.name}"`);
    }
    if (season) {
      const at = L.map((l) => monthOf(l) ?? -1);
      if (at.every((m) => m >= 0)) by(c, at.map(inSeason), `seasons, from "${c.name}"`);
    }
    if (rest >= 0 && L.length > k) {
      const some = names.filter((_, i) => i !== rest),
        q = named(some, L, c.name);
      if (q && q.score >= 0.5) {
        const of = new Array<number>(L.length).fill(rest);
        q.at.forEach((l, i) => (of[l] = i >= rest ? i + 1 : i));
        by(c, of, `"${c.name}", with every other answer together`);
      }
    }
    if (bands && L.length > k) {
      const of = L.map((l) => {
        const s =
          stretch(l) ??
          (/^(?:none|never|zero)$/i.test(l.trim())
            ? { lo: 0, hi: 0 }
            : /^\d+(?:\.\d+)?\b[^\d]*$/.test(l.trim())
              ? { lo: parseFloat(l), hi: parseFloat(l) }
              : null);
        return s ? bands.at.findIndex((b) => (b.lo === -Infinity ? s.hi <= b.hi : s.lo >= b.lo && s.hi <= b.hi)) : -1;
      });
      if (of.every((v) => v >= 0)) by(c, of, `"${c.name}", with some answers together`);
    }
  }
  return out.slice(0, 4);
}
