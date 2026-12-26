import { squash } from "./num";
import type { Col, Table } from "./table";

/**
 * One cell with several answers in it: "Email; Phone; In person", as a form hands over a question where people tick all that apply, or the themes that somebody typed
 * beside a comment. Each answer counts once for everybody who gave it, and the counts then add up to more than the people.
 */
export type Several = {
  sep: string;
  /** The answers of each row, each of them once and as most rows write it. */ of: string[][];
  /** Every answer with how many rows hold it, the most first. */ names: { name: string; n: number }[];
};
const fold = (s: string): string =>
  squash(s)
    .toLowerCase()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/\.$/, "");
export const YES = /^(?:y|yes|true|1|x|tick(?:ed)?|selected|checked|\u2713|\u2714|\u2611|\u2705|\u2022|\u25cf)\ufe0f?$/i,
  NO = /^(?:n|no|false|0|-|\u2013|not selected|unchecked|unticked)?$/i;

export function severalIn(c: Col): Several | null {
  if (c.made || c.num || c.type === "date" || c.type === "number") return null;
  const full = c.raw.filter((r) => squash(r)).length;
  for (const sep of [";", "|", "\n", ","]) {
    let of = c.raw.map((r) =>
      r
        .split(sep === "," ? /,(?!\d{3}(?!\d))/ : sep)
        .map(squash)
        .filter(Boolean),
    );
    of = joined(of, sep);
    if (of.filter((l) => l.length > 1).length < Math.max(2, full * 0.05)) continue;
    const typed = new Map<string, Map<string, number>>(),
      n = new Map<string, number>();
    of = of.map((l) => l.filter((p, k) => l.findIndex((x) => fold(x) === fold(p)) === k));
    for (const l of of)
      for (const p of l) {
        const as = typed.get(fold(p)) ?? typed.set(fold(p), new Map()).get(fold(p))!;
        as.set(p, (as.get(p) ?? 0) + 1);
        n.set(fold(p), (n.get(fold(p)) ?? 0) + 1);
      }
    const all = [...n.values()].reduce((a, b) => a + b, 0),
      again = [...n.values()].reduce((a, b) => a + (b >= 2 ? b : 0), 0),
      long = [...new Set(of.map((l) => l.length).filter(Boolean))];
    if (n.size < 2 || n.size > 60 || again < all * 0.8 || all < n.size * 2 || of.flat().some((p) => p.length > 80)) continue;
    // "1 = strongly disagree; 2 = disagree" is a key and nobody's answers.
    if ([...n.keys()].filter((k) => /^\S+ ?=/.test(k)).length > n.size / 2) continue;
    // "Leeds, UK" is one place and "Part-time, paid" one answer. A comma parts answers only where people gave one, two or more of them, in more ways than there are answers.
    if (
      sep === "," &&
      (n.size < 3 ||
        long.length < 2 ||
        !long.includes(1) ||
        Math.max(...n.values()) > full * 0.95 ||
        new Set(of.map((l) => [...l].sort().join("|"))).size <= n.size)
    )
      continue;
    const name = new Map([...typed].map(([k, as]) => [k, [...as].sort((a, b) => b[1] - a[1])[0]![0]]));
    return {
      sep,
      of: of.map((l) => l.map((p) => name.get(fold(p))!)),
      names: [...n].map(([k, m]) => ({ name: name.get(k)!, n: m })).sort((a, b) => b.n - a.n),
    };
  }
  return null;
}
/**
 * "Rent, bills and food" was one answer to tick, and "Investigation complete; no suspect identified" is one outcome: parts that never stand without each other are put
 * back together.
 */
export function joined(of: string[][], sep = ","): string[][] {
  const n = new Map<string, number>(),
    two = new Map<string, number>();
  for (const q of of)
    q.forEach((p, k) => {
      n.set(p, (n.get(p) ?? 0) + 1);
      if (k) {
        const key = `${q[k - 1]}\u0001${p}`;
        two.set(key, (two.get(key) ?? 0) + 1);
      }
    });
  const whole = new Set(
    [...two]
      .filter(([key, k]) => {
        const [a, b] = key.split("\u0001") as [string, string];
        return k >= (sep === "," ? 2 : 3) && (sep !== "," || /^[a-z]/.test(b)) && n.get(a) === k && n.get(b) === k;
      })
      .map(([key]) => key),
  );
  return whole.size
    ? of.map((q) =>
        q.reduce<string[]>((a, p) => {
          const last = a.at(-1),
            end = last?.split(`${sep} `).at(-1);
          if (last !== undefined && whole.has(`${end}\u0001${p}`)) a[a.length - 1] = `${last}${sep} ${p}`;
          else a.push(p);
          return a;
        }, []),
      )
    : of;
}
/** The table with a line for each answer. The rest of its row goes with every one of them, and a row with none keeps its one line. */
export function lineEach(t: Table, c: Col, s: Several): Table {
  const at = s.of.flatMap((l, i) => (l.length ? l : [""]).map((v) => ({ i, v }))),
    lines = new Map<number, number[]>();
  at.forEach((a, k) => lines.set(a.i, [...(lines.get(a.i) ?? []), k]));
  return {
    ...t,
    n: at.length,
    keep: Uint8Array.from(at, (a) => t.keep[a.i] ?? 1),
    left: t.left.flatMap((l) => (lines.get(l.row) ?? []).map((row) => ({ ...l, row }))),
    cols: t.cols.map((q): Col => {
      if (q === c) {
        const { num: _, lv: _1, levels: _2, ...rest } = q;
        return { ...rest, type: "label", raw: at.map((a) => a.v) };
      }
      return {
        ...q,
        raw: q.raw.length ? at.map((a) => q.raw[a.i] ?? "") : q.raw,
        ...(q.num ? { num: Float64Array.from(at, (a) => q.num![a.i]!) } : {}),
        ...(q.lv ? { lv: Int16Array.from(at, (a) => q.lv![a.i]!) } : {}),
        ...(q.work ? { work: { ...q.work, each: at.map((a) => q.work!.each[a.i]!) } } : {}),
      };
    }),
  };
}
/** A column with nothing but ticks: yes and no, 1 and 0, or a tick and an empty cell. */
export const ticksIn = (c: Col, rows: readonly number[]): boolean => {
  const v = rows.map((i) => squash(c.raw[i] ?? ""));
  return !c.made && c.type !== "date" && v.some((x) => YES.test(x)) && v.some((x) => !YES.test(x)) && v.every((x) => YES.test(x) || NO.test(x));
};
