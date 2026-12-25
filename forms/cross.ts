import { isQuestion, ladder } from "./answers";
import { sameWord, wordsOf } from "../alike";
import { wordNumber, written } from "../written";
import { cap, cellNumber, colOf, has, kept, namer, numbers, sayCol, short, squash } from "./kit";
import type { Material, Table } from "./types";
import type { Col } from "../table";

/** Two lists crossed, read out of a table in any of the shapes people keep it: a line for each record, a line for each pair, a square of cells, or times to be sorted into hours and weekdays. */
export type Cross = {
  R: string[];
  C: string[];
  /** A cell for each row and column; null where the file has nothing. */
  cell: (number | null)[][];
  dp: number;
  unit?: string;
  /** What was left out of the count, and why. */
  notes: string[];
};
export type Kind = "count" | "tick" | "value" | "link";

/* ---------------- words ---------------- */

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
  MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const dayOf = (s: string): number => {
  const m = /^(mon|tue|wed|thu|fri|sat|sun)(?:s|rs|nes|r|ur)?(?:days?)?\.?$/i.exec(s.trim());
  return m ? DAYS.findIndex((d) => d.toLowerCase().startsWith(m[1]!.toLowerCase())) : -1;
};
export const monthAt = (s: string): number =>
  /^(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?$/i.test(s.trim())
    ? MONTHS.findIndex((d) => s.trim().toLowerCase().startsWith(d.toLowerCase()))
    : -1;
/** "6 am", "noon", "9 pm". */
export const hourName = (h: number): string =>
  h === 0 || h === 24 ? "midnight" : h === 12 ? "noon" : `${h % 12 || 12}\u00a0${h < 12 ? "am" : "pm"}`;
/** The hour in "18", "18:00", "6 pm", "18h", "0600", "9-10". -1 for anything else. */
export function hourOf(s: string): number {
  const m =
    /^(\d{1,2})(?:[:.h]([0-5]\d)?)?(?::\d\d)?\s*([ap])?\.?m?\.?(?:\s*(?:-|\u2013|to)\s*\d{1,2}(?:[:.]\d\d)?\s*(?:[ap]m)?)?$/i.exec(s.trim()) ??
    /^([01]\d|2[0-3])([0-5]\d)$/.exec(s.trim());
  if (!m) return -1;
  const h = Number(m[1]),
    pm = m[3]?.toLowerCase();
  return h > 24 || (pm && h > 12) ? -1 : pm === "p" && h < 12 ? h + 12 : pm === "a" && h === 12 ? 0 : h % 24;
}
/** The time of day in a cell that has a date too: "05/02/2025 13:31", "2025-02-05T13:31:00Z", "5 Feb 1:31 pm". */
export const timeAt = (s: string): number => {
  const m = /(?:^|[\sT])(\d{1,2}):([0-5]\d)(?::[0-5]\d(?:\.\d+)?)?\s*([ap]m)?/i.exec(s);
  return m ? hourOf(`${m[1]}:${m[2]}${m[3] ? ` ${m[3]}` : ""}`) : -1;
};

type Named = { k: number; at: number };
/** Which of these names a sentence says, in the order it says them. A name in quotes wins over any that isn't, so that "had" is a word of the test only where it stands in them. */
export function said(names: readonly string[], text: string): Named[] {
  const plain = (s: string) =>
      squash(s)
        .toLowerCase()
        .replace(/[\u2018\u2019]/g, "'"),
    t = plain(text),
    quoted = [...t.matchAll(/[\u201c"]([^\u201d"]+)[\u201d"]|(?<![\w])'([^']+(?:'\w[^']*)?)'(?!\w)/g)].flatMap((m) => {
      const k = names.findIndex((n) => plain(n) === (m[1] ?? m[2]));
      return k < 0 ? [] : [{ k, at: m.index }];
    });
  if (quoted.length) return quoted;
  const T = wordsOf(text),
    out: Named[] = [],
    used = new Set<number>(),
    W = names.map((n) => wordsOf(short(n)).filter((w) => !w.small)),
    order = names.map((_, k) => k).sort((a, b) => W[b]!.length - W[a]!.length),
    live = T.map((w, i) => ({ w, i })).filter((q) => !q.w.small);
  for (const k of order) {
    const w = W[k]!;
    if (!w.length) continue;
    for (let i = 0; i + w.length <= live.length; i++) {
      const run = live.slice(i, i + w.length);
      if (run.some((q) => used.has(q.i)) || !run.every((q, j) => q.w.w === w[j]!.w || (w[j]!.w.length > 2 && sameWord(q.w, w[j]!) >= 0.8))) continue;
      run.forEach((q) => used.add(q.i));
      out.push({ k, at: run[0]!.i });
    }
  }
  // "Cost" is enough for "Cost of the bus" where no other name has the word.
  for (const k of order) {
    if (out.some((q) => q.k === k)) continue;
    const own = W[k]!.filter((w) => w.n === undefined && w.w.length > 3 && !W.some((o, j) => j !== k && o.some((x) => x.w === w.w))),
      q = live.find((x) => !used.has(x.i) && own.some((w) => w.w === x.w.w || sameWord(w, x.w) >= 0.9));
    if (q) {
      used.add(q.i);
      out.push({ k, at: q.i });
    }
  }
  return out.sort((a, b) => a.at - b.at);
}
/** What the write-up calls this many of something: "791 sherds", "ten people". Plural. */
export function counted(text: string, n: number): string | undefined {
  const tally = new Map<string, number>();
  for (const w of written(text)) {
    if (w.v !== n || w.unit === "%") continue;
    const m = /^\s+((?:[a-z]+\s)?)([a-z]{3,})\b/.exec(text.slice(w.end));
    if (!m) continue;
    const noun = [m[2]!, m[1]!.trim()].find(
      (x) =>
        /(?:[^su]s|ses|people|children|men|women|staff)$/.test(x) &&
        !/^(?:times|was|is|were|has|does|this|minutes|hours|days|weeks|months|years|others|percents?|points?)$/.test(x),
    );
    if (noun) tally.set(noun, (tally.get(noun) ?? 0) + 1);
  }
  return [...tally].sort((a, b) => b[1] - a[1])[0]?.[0];
}
export const single = (w: string): string =>
  w === "people"
    ? "person"
    : w === "children"
      ? "child"
      : w === "men"
        ? "man"
        : w === "women"
          ? "woman"
          : /[^aeiou]ies$/.test(w)
            ? `${w.slice(0, -3)}y`
            : /(?:ss|sh|ch|x)es$/.test(w)
              ? w.slice(0, -2)
              : /[^s]s$/.test(w)
                ? w.slice(0, -1)
                : w;

/* ---------------- order ---------------- */

/** Names that have an order of their own: weekdays, months, hours, the answers of a scale, "House 1" to "House 12", bands. null when they have none. */
export function natural(names: readonly string[]): string[] | null {
  for (const f of [dayOf, monthAt]) {
    const v = names.map(f);
    if (v.every((x) => x >= 0)) return [...names].sort((a, b) => f(a) - f(b));
  }
  const m = names.map((n) => /^(.*?)\s*[-_]?(\d+(?:\.\d+)?)(\D*)$/.exec(n));
  if (m.every((x) => x && x[1] === m[0]![1]))
    return [...names]
      .sort((a, b) => names.indexOf(a) - names.indexOf(b))
      .sort((a, b) => Number(/(\d+(?:\.\d+)?)\D*$/.exec(a)![1]) - Number(/(\d+(?:\.\d+)?)\D*$/.exec(b)![1]));
  const w = names.map((n) => wordNumber(n));
  return w.every((x) => x !== null) ? [...names].sort((a, b) => wordNumber(a)! - wordNumber(b)!) : ladder(names);
}
/** The order in which the write-up lists them all, one after another: "heed, hid, head, had". */
export function listed(names: readonly string[], text: string): string[] | null {
  const t = text.toLowerCase().replace(/[\u2018\u2019]/g, "'"),
    at = names.map((n) => {
      const w = n.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      return [...t.matchAll(new RegExp(`(?<![\\w'])${w}(?![\\w'])`, "g"))].map((m) => m.index);
    });
  if (names.length < 3 || at.some((a) => !a.length)) return null;
  const room = names.reduce((n, w) => n + w.length + 14, 0);
  for (const start of at.flat().sort((a, b) => a - b)) {
    const first = at.map((a) => a.find((x) => x >= start && x < start + room));
    if (first.every((x) => x !== undefined)) return [...names].sort((a, b) => first[names.indexOf(a)]! - first[names.indexOf(b)]!);
  }
  return null;
}
/** Rows put so that each stands by the ones most like it: along the line that tells them apart best, then any stretch turned round while that brings neighbours nearer. The same rows always come out the same way. */
export function alongside(V: readonly (readonly number[])[]): number[] {
  const n = V.length,
    d = (a: number, b: number) => Math.sqrt(V[a]!.reduce((s, x, k) => s + (x - V[b]![k]!) ** 2, 0)),
    m = V[0]!.map((_, k) => V.reduce((s, v) => s + v[k]!, 0) / n),
    X = V.map((v) => v.map((x, k) => x - m[k]!));
  let w = m.map((_, k) => 1 + k / 100);
  for (let go = 0; go < 60; go++) {
    const s = X.map((x) => x.reduce((a, v, k) => a + v * w[k]!, 0)),
      next = m.map((_, k) => X.reduce((a, x, i) => a + x[k]! * s[i]!, 0)),
      len = Math.hypot(...next);
    if (len < 1e-12) break;
    w = next.map((v) => v / len);
  }
  const score = V.map((v) => v.reduce((a, x, k) => a + x * w[k]!, 0)),
    sum = V.map((v) => v.reduce((a, x) => a + x, 0)),
    up = score.reduce((a, s, i) => a + s * sum[i]!, 0) >= 0 ? -1 : 1,
    out = V.map((_, i) => i).sort((a, b) => up * (score[a]! - score[b]!) || a - b);
  for (let go = 0, better = true; better && go < 40; go++) {
    better = false;
    for (let i = 0; i < n - 1; i++)
      for (let j = i + 1; j < n; j++) {
        const a = out[i - 1],
          b = out[j + 1],
          now = (a === undefined ? 0 : d(a, out[i]!)) + (b === undefined ? 0 : d(out[j]!, b)),
          then = (a === undefined ? 0 : d(a, out[j]!)) + (b === undefined ? 0 : d(out[i]!, b));
        if (then < now - 1e-9) {
          out.splice(i, j - i + 1, ...out.slice(i, j + 1).reverse());
          better = true;
        }
      }
  }
  return out;
}

/* ---------------- reading ---------------- */

export const TOTAL = /^(?:grand |sub ?|row |column )?(?:totals?|sum|overall|all|n|count|mean|average|avg|median)\b/i,
  ASIDE = /^(?:notes?|comments?|remarks?|p|sig\.?|p[\s-]?val(?:ue)?)$/i;
/** The word that columns share: "Trench" in "Trench A" and "Trench B". */
export function stemOf(names: readonly string[]): string | undefined {
  const m = names.map((n) => /^([A-Za-z][A-Za-z ]*?)\s*[-_]?\s*(?:\d+|[A-Z]|[ivx]+)$/.exec(n.trim())?.[1]);
  return m[0] && m[0].length > 2 && m.every((x) => x === m[0]) ? m[0] : undefined;
}
/** The columns of a square of cells: everything beside the names that isn't a total or a note. */
export function wideCols(t: Table, name: Col): Col[] {
  return t.cols.filter((c) => !c.made && c !== name && !TOTAL.test(c.name) && !ASIDE.test(c.name.trim()));
}
/** A column of ticks, read by the table as yes and no. */
export const ticked = (c: Col): boolean =>
  c.type === "group" && !!c.levels && c.levels.length === 2 && /^(?:no|false|n|0)$/i.test(c.levels[0]!) && /^(?:yes|true|y|1)$/i.test(c.levels[1]!);

const count = (R: string[], C: string[], pairs: [string, string][]): number[][] => {
  const r = new Map(R.map((n, i) => [n, i])),
    c = new Map(C.map((n, i) => [n, i])),
    out = R.map(() => C.map(() => 0));
  for (const [a, b] of pairs) {
    const i = r.get(a),
      j = c.get(b);
    if (i !== undefined && j !== undefined) out[i]![j]!++;
  }
  return out;
};
export const levelsOf = (c: Col, rows: readonly number[]): string[] => {
  const seen = new Set<string>();
  for (const i of rows) if (has(c, i)) seen.add(wordAt(c, i));
  const own = c.levels?.filter((l) => seen.has(l));
  return own?.length === seen.size && c.ordered ? own : [...seen];
};
export const wordAt = (c: Col, i: number): string => (c.levels && c.lv ? (c.levels[c.lv[i]!] ?? "") : squash(c.raw[i] ?? ""));

/** Records counted by two columns of words. */
export function byPair(t: Table, a: Col, b: Col, noun: string): Cross {
  const all = kept(t),
    rows = all.filter((i) => has(a, i) && has(b, i)),
    gone = all.length - rows.length,
    pairs = rows.map((i): [string, string] => [wordAt(a, i), wordAt(b, i)]),
    R = levelsOf(a, rows),
    C = levelsOf(b, rows);
  return {
    R,
    C,
    cell: count(R, C, pairs),
    dp: 0,
    notes: gone
      ? [
          `${gone} ${gone === 1 ? single(noun) : noun} ${gone === 1 ? "has" : "have"} no answer ${[a, b]
            .filter((c) => all.some((i) => !has(c, i)))
            .map((c) => sayCol(t, c.name))
            .map((n) => (isQuestion(n) ? `to \u201c${n}\u201d` : `under ${n}`))
            .join(" or ")}, so ${gone === 1 ? "it isn't" : "they aren't"} counted.`,
        ]
      : [],
  };
}
/** Records counted by the weekday and the hour of their time. Hours at either end of the day with nothing in them are left off, and said. */
export function byClock(t: Table, at: Col | undefined, day: Col | undefined, hour: Col | undefined, noun: string): Cross {
  const all = kept(t),
    when = all.flatMap((i): [number, number][] => {
      const h = at ? timeAt(at.raw[i] ?? "") : hourOf(hour!.raw[i] ?? ""),
        d = at ? (has(at, i) ? (Math.floor(at.num![i]!) + 3) % 7 : -1) : dayOf(day!.raw[i] ?? "");
      return h < 0 || d < 0 ? [] : [[d, h]];
    }),
    gone = all.length - when.length;
  const seen = [...new Set(when.map((q) => q[1]))].sort((a, b) => a - b),
    lo = seen[0]!,
    hi = seen.at(-1)!,
    H = Array.from({ length: hi - lo + 1 }, (_, k) => lo + k),
    D = [0, 1, 2, 3, 4, 5, 6].filter((d) => d < 5 || when.some((q) => q[0] > 4)),
    cell = D.map(() => H.map(() => 0));
  for (const [d, h] of when) cell[D.indexOf(d)]![h - lo]!++;
  return {
    R: D.map((d) => DAYS[d]!),
    C: H.map(hourName),
    cell,
    dp: 0,
    notes: [
      ...(gone
        ? [
            `${gone} ${gone === 1 ? single(noun) : noun} ${gone === 1 ? "has" : "have"} no time in the file, so ${gone === 1 ? "it isn't" : "they aren't"} counted.`,
          ]
        : []),
      ...(lo > 0 || hi < 23 ? [`There are none before ${hourName(lo)} or after ${hourName((hi + 1) % 24)}.`] : []),
    ],
  };
}
/** One value for each pair, a line each. */
export function byLong(t: Table, a: Col, b: Col, v: Col): Cross {
  const rows = kept(t).filter((i) => has(a, i) && has(b, i)),
    R = levelsOf(a, rows),
    C = levelsOf(b, rows),
    cell = R.map(() => C.map((): number | null => null));
  for (const i of rows) if (has(v, i)) cell[R.indexOf(wordAt(a, i))]![C.indexOf(wordAt(b, i))] = v.num![i]!;
  return { R, C, cell, dp: v.dp, ...(v.unit ? { unit: v.unit } : {}), notes: [] };
}
/** A square of cells. An empty one is nought in a count, where the noughts were left blank, and nothing at all among measured values. */
export function byWide(t: Table, name: Col, cs: readonly Col[], kind: Kind): Cross {
  const rows = kept(t).filter((i) => squash(name.raw[i] ?? "")),
    empty = kind === "count" && cs.some((c) => c.gaps) && !cs.some((c) => c.num && rows.some((i) => c.num![i] === 0));
  return {
    R: rows.map((i) => squash(name.raw[i]!)),
    C: cs.map((c) => short(cap(sayCol(t, c.name)))),
    cell: rows.map((i) =>
      cs.map((c) =>
        kind === "tick"
          ? ticked(c)
            ? c.lv![i] === 1
              ? 1
              : 0
            : /^(?:1|yes|y|x|true|\u2713|\u2714)$/i.test(c.raw[i]!.trim())
              ? 1
              : 0
          : has(c, i)
            ? c.num![i]!
            : empty
              ? 0
              : null,
      ),
    ),
    dp: kind === "tick" ? 0 : Math.max(...cs.map((c) => c.dp)),
    ...(cs[0]!.unit ? { unit: cs[0]!.unit } : {}),
    notes: empty ? ["An empty cell in the file is read as none."] : [],
  };
}
export type { Material };
export { colOf, namer, numbers, cellNumber };
