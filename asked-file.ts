import type { Numbers } from "./asked-numbers";
import { type AskedPlan, bare, type Cant, isCant, listed, meant } from "./asked-plan";
import { has } from "./col";
import { mean, median } from "./draw/scale";
import { plainName, squash } from "./num";
import type { Paper } from "./paper";
import type { Col, Table } from "./table";

/** Readings drawn behind an average, at most. With more than this the averages stand alone. */
const READINGS = 600,
  SPLIT = 8;

/** The numbers code works out of a long file, as `file` asks: the rows left out, the step of a date, the split, and the sum. */
export function fromFile(p: AskedPlan, paper: Paper): Numbers | Cant {
  // One whole split into parts has nothing but its parts: they are the same whether they came as x or as by.
  const q = p.kind === "whole" && !p.file.x ? { ...p.file, x: p.file.by, by: "" } : p.file,
    t = tableOf(paper.m.tables, q.table);
  if (!t) return { cant: `There is no table called "${q.table}".` };
  const col = (said: string, part: string): Col | Cant => {
    const c = columnOf(t, said);
    return (
      c ?? {
        cant: `The file has no column called "${said}", given for ${part}. Its columns are ${listed(
          t.cols.filter((x) => !x.made).map((x) => x.name),
          12,
        )}.`,
      }
    );
  };
  const how = q.how || (q.y ? "each" : "count"),
    Y = q.y ? col(q.y, "y") : null,
    X = q.x ? col(q.x, "x") : null,
    B = q.by ? col(q.by, "by") : null;
  for (const c of [Y, X, B]) if (c && isCant(c)) return c;
  const y = Y as Col | null,
    x = X as Col | null,
    by = B as Col | null;
  if (!y && how !== "count") return { cant: `"${how}" needs a column in y.` };
  if (["lines", "cloud", "dates"].includes(p.kind) && !x) return { cant: `"${p.kind}" needs a column in x.` };
  if (y && !["count", "share"].includes(how) && !y.num)
    return { cant: `The column "${y.name}" holds words, so it has no ${how === "each" ? "numbers to draw" : how}.` };

  const kept = leftIn(t, q.leaveOut);
  if (isCant(kept)) return kept;
  // What names each row of the picture, and what runs across it.
  const across = ["lines", "pairs", "sides", "whole", "cloud", "dates"].includes(p.kind) ? x : null,
    named = by ?? (across ? null : x),
    N = named ? levelsOf(named, kept, [...p.strong, p.note.on, p.title]) : { names: [""], of: () => 0, inOrder: true };
  if (isCant(N)) return N;
  if (p.kind === "lines" && N.names.length > SPLIT)
    return { cant: `The column "${named!.name}" has ${N.names.length} values, and lines are split into ${SPLIT} at most.` };
  // With a mark for each row of the file there is no step to gather them by.
  const A = across
    ? p.kind === "lines" || p.kind === "cloud" || p.kind === "dates"
      ? placesIn(across, how === "each" ? "" : q.step, kept)
      : stepsIn(across, kept, [...p.strong, p.title])
    : null;
  if (A && isCant(A)) return A;
  if (p.kind === "cloud" && x && !x.num) return { cant: `The column "${x.name}" holds words, and a cloud needs numbers both ways.` };

  const rows = kept.flatMap((i) => {
      const row = N.of(i),
        at = A ? A.of(i) : 0;
      return row < 0 || at === null ? [] : [{ i, row, at }];
    }),
    value = (i: number): number | null => (y?.num && has(y, i) ? y.num[i]! : null),
    base = {
      names: N.names,
      inOrder: N.inOrder,
      from: t.from,
      ...(y?.unit && how !== "count" && how !== "share" ? { column: y.unit } : {}),
      called: { ...(x ? { at: headed(x) } : {}), ...(y ? { v: headed(y) } : {}) },
      notes: [...(t.recast ?? []), ...(q.leaveOut.length ? [`Left out: ${listed(q.leaveOut.map((l) => `${l.column} ${listed(l.values)}`))}.`] : [])],
    },
    place = (v: number[]) => (A ? { at: { v, dp: A.dp, ...(A.date ? { date: true } : {}), ...(A.steps ? { steps: A.steps } : {}) } } : {});
  if (!rows.length) return { cant: "Nothing is left in the file once those rows are left out." };
  const cells = groupsOf(rows);

  if (how === "each") {
    const twice = p.kind === "cloud" || p.kind === "dates" ? undefined : cells.find((c) => c.is.length > 1);
    if (twice)
      return {
        cant: `Several rows of the file share one place (${cells.filter((c) => c.is.length > 1).length} times), so one mark can't be drawn for each. Ask for "average", "median" or "sum".`,
      };
    return { ...base, row: rows.map((r) => r.row), ...place(rows.map((r) => r.at)), v: rows.map((r) => value(r.i)), dp: y!.dp };
  }
  if (how === "average" || how === "median") {
    const read = rows.filter((r) => value(r.i) !== null),
      several = cells.some((c) => c.is.length > 1);
    if (read.length <= READINGS)
      return {
        ...base,
        row: rows.map((r) => r.row),
        ...place(rows.map((r) => r.at)),
        v: rows.map((r) => value(r.i)),
        dp: y!.dp,
        ...(several ? { how } : {}),
      };
    return {
      ...base,
      row: cells.map((c) => c.row),
      ...place(cells.map((c) => c.at)),
      v: cells.map((c) => {
        const l = c.is.map(value).filter((v): v is number => v !== null);
        return l.length ? (how === "median" ? median(l) : mean(l)) : null;
      }),
      dp: Math.min(y!.dp + 2, 6),
    };
  }
  if (how === "sum" || how === "count") {
    const v = cells.map((c) => (how === "count" ? c.is.filter((i) => !y || has(y, i)).length : c.is.reduce((a, i) => a + (value(i) ?? 0), 0)));
    return { ...base, row: cells.map((c) => c.row), ...place(cells.map((c) => c.at)), v, dp: how === "count" ? 0 : y!.dp };
  }
  const want = answersIn(y!, kept, q.values);
  if (isCant(want)) return want;
  return {
    ...base,
    row: cells.map((c) => c.row),
    ...place(cells.map((c) => c.at)),
    v: cells.map((c) => c.is.filter((i) => want.has(bare(y!.raw[i] ?? "")) || want.has(bare(wordOf(y!, i)))).length),
    of: cells.map((c) => c.is.filter((i) => has(y!, i) || !!squash(y!.raw[i] ?? "")).length),
    dp: 0,
  };
}

function tableOf(all: readonly Table[], said: string): Table | undefined {
  const own = all.filter((t) => !t.made),
    id = said.trim().toUpperCase();
  return (
    all.find((t) => t.id === id) ??
    own[
      meant(
        own.map((t) => [t.from.file, t.from.part].filter(Boolean).join(" ")),
        said,
      )
    ]
  );
}
/** A column by its heading, by what the write-up calls it, or by the code it has in the file. */
function columnOf(t: Table, said: string): Col | undefined {
  const same = t.cols.find((c) => c.name === said);
  if (same) return same;
  for (const names of [t.cols.map((c) => c.name), t.cols.map((c) => c.say ?? ""), t.cols.map((c) => c.code ?? c.alias ?? "")]) {
    const k = meant(
      names.map((n) => n.replace(/_/g, " ")),
      said.replace(/_/g, " "),
    );
    if (k >= 0) return t.cols[k];
  }
  return undefined;
}
/** A column's heading in words, with its unit: "Time, min". */
const headed = (c: Col): string => {
  const name = squash((c.say ?? plainName(c.name)).replace(/_/g, " "));
  return c.unit && !name.includes(c.unit) ? `${name}, ${c.unit}` : name;
};
const wordOf = (c: Col, i: number): string => (c.levels && c.lv ? (c.levels[c.lv[i]!] ?? "") : squash(c.raw[i] ?? ""));

/** The rows that stay once `leaveOut` is done. Every value it names has to be in the file. */
function leftIn(t: Table, leave: AskedPlan["file"]["leaveOut"]): number[] | Cant {
  let rows = Array.from({ length: t.n }, (_, i) => i);
  for (const l of leave) {
    const c = columnOf(t, l.column);
    if (!c) return { cant: `The file has no column called "${l.column}", named in leaveOut.` };
    const gone = answersIn(c, rows, l.values);
    if (isCant(gone)) return gone;
    rows = rows.filter((i) => !gone.has(bare(c.raw[i] ?? "")) && !gone.has(bare(wordOf(c, i))));
  }
  return rows;
}
/** The answers in a column that somebody lists, as the file writes them. A year stands for every day in it. */
function answersIn(c: Col, rows: readonly number[], said: readonly string[]): Set<string> | Cant {
  const all = [...new Set(rows.flatMap((i) => [squash(c.raw[i] ?? ""), wordOf(c, i)]).filter(Boolean))],
    out = new Set<string>(),
    lost: string[] = [];
  for (const s of said) {
    const n = Number(s),
      hit = all.filter((a) => bare(a) === bare(s) || (s.trim() !== "" && Number.isFinite(n) && a !== "" && Number(a) === n)),
      year = !hit.length && c.type === "date" && /^\d{4}$/.test(s.trim()) ? all.filter((a) => new RegExp(`(?<!\\d)${s.trim()}(?!\\d)`).test(a)) : [],
      near = hit.length || year.length ? -1 : meant(all, s);
    if (!hit.length && !year.length && near < 0) lost.push(s);
    for (const a of [...hit, ...year, ...(near >= 0 ? [all[near]!] : [])]) out.add(bare(a));
  }
  return lost.length
    ? {
        cant: `The column "${c.name}" has no ${listed(lost.map((s) => `"${s}"`))}. Its values are ${listed(
          all.map((a) => `"${a}"`),
          8,
        )}.`,
      }
    : out;
}

/**
 * The values a column splits the rows into, by the names the plan uses for them. A file writes "A" under "Steel" where a person says "Steel A", and "5" under
 * "band, GHz" for "5 GHz". The naming that most of the plan's own words agree with is the one a reader sees.
 */
function levelsOf(c: Col, rows: readonly number[], said: readonly string[]): { names: string[]; of: (i: number) => number; inOrder: boolean } | Cant {
  const raw = [...new Set(rows.map((i) => squash(c.raw[i] ?? "")).filter(Boolean))],
    first = new Map(rows.map((i) => [squash(c.raw[i] ?? ""), i] as const)),
    rank = (r: string) => (c.num && has(c, first.get(r)!) ? c.num[first.get(r)!]! : c.lv ? c.lv[first.get(r)!]! : 0),
    inOrder = !!c.ordered || (!!c.num && raw.every((r) => has(c, first.get(r)!)));
  if (!raw.length) return { cant: `The column "${c.name}" is empty in the rows that are left.` };
  if (inOrder || c.levels) raw.sort((a, b) => rank(a) - rank(b));
  const head = squash((c.say ?? c.name).replace(/_/g, " ").replace(/\s*[([].*$/, "")),
    headed1 = raw.map((r) => `${head.charAt(0).toUpperCase()}${head.slice(1)} ${r}`),
    ways = [raw.map((r) => wordOf(c, first.get(r)!) || r), raw, headed1, ...(c.unit ? [raw.map((r) => `${r} ${c.unit}`)] : [])],
    score = (names: string[]) =>
      said.filter((s) => s && names.some((n) => bare(n) === bare(s))).length * 10 +
      said.filter((s) => s && meant(names, s) >= 0).length +
      // "Class A lines" is nearer to "Class A" than to "A".
      said.filter((s) => s && names.some((n) => ` ${bare(s)} `.includes(` ${bare(n)} `) && bare(n).includes(" "))).length / 10,
    best = ways.reduce((a, w) => (score(w) > score(a) ? w : a)),
    // Where all but one of the plan's names and of the file's have found each other, the two left over are one: "Newspaper site" is the file's "Legacy".
    lost = said.slice(0, -2).filter((s) => s && meant(best, s) < 0),
    free = best.filter((n) => !said.slice(0, -2).some((s) => s && best[meant(best, s)] === n)),
    names = best.map((n) => {
      if (lost.length === 1 && free.length === 1 && free[0] === n && best.length > 1 && said.length - 2 === best.length) return squash(lost[0]!);
      // "Low anchor (9)" in the plan is the file's "low": the longer name says more. "Class A" says enough, beside "Class B" and "Class C".
      if (best === headed1) return n;
      const full = said.slice(0, -2).filter((s) => bare(s).length > bare(n).length && meant(best, s) === best.indexOf(n));
      return full.length === 1 ? squash(full[0]!) : n;
    }),
    // "Class A lines" beside "B" and "C" are "Class B lines" and "Class C lines" too: a letter or a number by itself says nothing.
    codes = best.every((n) => n.length < 3),
    full = codes ? names.findIndex((n, k) => n !== best[k] && !/[(),:;]/.test(n) && n.split(" ").length < 4 && n.split(" ").includes(best[k]!)) : -1,
    whole =
      full < 0
        ? names
        : best.map((n) =>
            names[full]!.split(" ")
              .map((w) => (w === best[full] ? n : w))
              .join(" "),
          ),
    at = new Map(raw.map((r, k) => [r, k]));
  return { names: whole, of: (i) => at.get(squash(c.raw[i] ?? "")) ?? -1, inOrder };
}
type Places = { of: (i: number) => number | null; dp: number; date?: boolean; steps?: string[] };
const stepsIn = (c: Col, rows: readonly number[], said: readonly string[]): Places | Cant => {
  const l = levelsOf(c, rows, [...said, ""]);
  return isCant(l) ? l : { of: (i) => (l.of(i) < 0 ? null : l.of(i)), dp: 0, steps: l.names };
};
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WEEK = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
/** Where each row stands along the bottom: to scale for numbers and days, in the file's own order for names. */
function placesIn(c: Col, step: string, rows: readonly number[]): Places | Cant {
  const gap = (i: number) => !c.num || !has(c, i);
  if (c.type === "date" && c.num) {
    const day = (i: number) => new Date(c.num![i]! * 864e5),
      put = (f: (d: Date) => number) => (i: number) => (gap(i) ? null : f(day(i)));
    if (step === "month of the year") return { of: put((d) => d.getUTCMonth()), dp: 0, steps: MONTHS };
    if (step === "weekday") return { of: put((d) => (d.getUTCDay() + 6) % 7), dp: 0, steps: WEEK };
    if (step === "hour of the day") return { of: put((d) => d.getUTCHours()), dp: 0 };
    const to = (d: Date) =>
      step === "year"
        ? Date.UTC(d.getUTCFullYear(), 0, 1)
        : step === "month"
          ? Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1)
          : step === "day"
            ? Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())
            : +d;
    return { of: put((d) => to(d) / 864e5), dp: 0, date: true };
  }
  if (step && step !== "year" && !(c.num && rows.every((i) => gap(i) || c.num![i]! % 1 === 0)))
    return { cant: `The column "${c.name}" holds no dates, so it has no "${step}".` };
  if (c.num && rows.some((i) => !gap(i))) return { of: (i) => (gap(i) ? null : c.num![i]!), dp: c.dp };
  const l = levelsOf(c, rows, ["", ""]);
  if (isCant(l)) return l;
  return { of: (i) => (l.of(i) < 0 ? null : l.of(i)), dp: 0, steps: l.names };
}
function groupsOf(rows: readonly { i: number; row: number; at: number }[]): { row: number; at: number; is: number[] }[] {
  const all = new Map<string, { row: number; at: number; is: number[] }>();
  for (const r of rows) {
    const key = `${r.row}|${r.at}`,
      had = all.get(key);
    if (had) had.is.push(r.i);
    else all.set(key, { row: r.row, at: r.at, is: [r.i] });
  }
  return [...all.values()].sort((a, b) => a.row - b.row || a.at - b.at);
}
