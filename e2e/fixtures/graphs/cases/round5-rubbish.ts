import type { Copied } from "@/lib/graphs/plan";
import type { InFile } from "@/lib/graphs/read";
import type { Rng } from "./round5-random";
/** Files and answers bent every way I can think of: headings that are signs, half a table, a number that isn't one, rows longer than the names over them. Nothing may throw on them. */
const enc = (s: string) => new TextEncoder().encode(s);
const CELL = [
  "",
  " ",
  "-",
  "n/a",
  "NaN",
  "Infinity",
  "-Infinity",
  "1e308",
  "1e-320",
  "0",
  "-0",
  "1,000",
  "1.000,5",
  "12.5 kg",
  "£1.2k",
  "(3.4)",
  "50%",
  "3/4",
  "2024-02-30",
  "31/12/2023",
  "13:45",
  "yes",
  "no",
  "Y",
  "N",
  "TRUE",
  "\u202e12",
  "\ud83d\ude00",
  "'",
  '"',
  "=SUM(A1)",
  "__proto__",
  "constructor",
  "toString",
  "hasOwnProperty",
  "a and b",
  "a = b",
  "x|y",
  "\\",
  "$&",
  "$1",
  "[",
  "(",
  "*",
  "^",
  "null",
  "undefined",
  "9".repeat(40),
  "z".repeat(400),
];
const NAME = [
  ...CELL,
  "score",
  "score",
  "Score ",
  "group",
  "day",
  "Q1. score",
  "mean",
  "n",
  "total",
  "row",
  "%",
  "T1",
  "F1",
  "{F1}",
  "1",
  "2",
  "3",
  "0 to 15",
  "15 to 0",
  "over 30",
  "26 or more",
  "weeks 11 to 18",
  "before",
  "after",
  "A (n = 3)",
];
export function rubbish(r: Rng): { file: () => InFile; answer: (c?: Copied) => Copied; pick: <T>(l: T[]) => T } {
  const pick = <T,>(l: T[]) => l[Math.floor(r() * l.length)]!;
  const num = () =>
    pick([() => String(Math.round(100 * r())), () => (10 * r()).toFixed(2), () => (1e6 * r()).toFixed(0), () => String(-r()), () => pick(CELL)])();
  const rubbishFile = (): InFile => {
    const cols = Math.floor(r() * 7),
      rows = Math.floor(r() * pick([1, 3, 30, 200])),
      sep = pick([",", ";", "\t", ",", ","]),
      nl = pick(["\n", "\r\n", "\r", "\n"]),
      kind = Array.from({ length: cols }, () => pick(["n", "g", "x", "n"]));
    const cell = (k: string) => (k === "n" ? num() : k === "g" ? pick(["a", "b", "c", ""]) : pick(CELL)),
      q = (s: string) => (r() < 0.9 && s.includes(sep) ? `"${s.replace(/"/g, r() < 0.8 ? '""' : '"')}"` : s);
    return {
      name: pick(["a.csv", "b.csv", "data.txt", "x.md", "report.md", "", ".csv", "a.xlsx"]),
      bytes: enc(
        [kind.map(() => pick(NAME)), ...Array.from({ length: rows }, () => kind.map(cell).slice(0, r() < 0.05 ? 1 : undefined))]
          .map((l) => l.map(q).join(sep))
          .join(nl),
      ),
    };
  };
  const V = () =>
    pick([() => Math.round(100 * r()), () => Number((10 * r()).toFixed(2)), () => NaN, () => Infinity, () => -0, () => 1e300, () => -5, () => 0])();
  const rubbishCopied = (c?: Copied): Copied => {
    const R = pick([0, 1, 2, 3, 5, 8, 30]),
      C = pick([0, 1, 1, 2, 3, 12]),
      cell = () =>
        r() < 0.1
          ? null
          : (() => {
              const v = V();
              return {
                v,
                dp: pick([0, 1, 2, 9, 40, -1]),
                text: pick([String(v), "", "x", `(${v})`, `${v}%`]),
                ...(r() < 0.1 ? { bound: pick(["<", ">", "~", "+"]) as never } : {}),
              };
            })();
    const base: Copied =
      c && r() < 0.7
        ? structuredClone(c)
        : ({
            kind: pick(["dots", "pairs", "lines", "shares", "cloud", "dates"]),
            measure: pick(NAME),
            across: Array.from({ length: C }, () => ({ name: pick(NAME), ...(r() < 0.3 ? { at: V() } : {}) })),
            rows: Array.from({ length: R }, () => ({
              name: pick(NAME),
              cells: Array.from({ length: Math.max(0, C + pick([0, 0, 0, 1, -1])) }, cell),
            })),
            rowIs: pick(NAME),
            rowsAre: pick(NAME),
            strong: Array.from({ length: pick([0, 1, 2, 5]) }, () => pick(NAME)),
            title: pick(NAME),
            from: "",
          } as never);
    if (c)
      for (let k = 0; k < 3; k++)
        pick([
          () => {
            base.rows[0] && (base.rows[0].cells = []);
          },
          () => {
            base.rows = base.rows.concat(base.rows);
          },
          () => {
            base.across = [];
          },
          () => {
            base.title = pick(NAME);
          },
          () => {
            base.unit = pick(NAME);
          },
          () => {
            base.limit = { v: V(), text: pick(CELL), name: pick(NAME), on: pick(["across", "", "x"]) } as never;
          },
          () => {
            base.note = { text: pick(NAME), on: pick([...NAME, base.rows[0]?.name ?? ""]), at: pick([...NAME, base.across[0]?.name ?? ""]) };
          },
          () => {
            base.strong = base.rows.map((q) => q.name);
          },
          () => {
            for (const q of base.rows) q.name = pick(NAME);
          },
          () => {
            base.kind = pick(["dots", "pairs", "lines", "shares", "cloud", "dates"]);
          },
          () => {
            for (const q of base.across) q.at = V();
          },
          () => {
            base.measure = pick(NAME);
          },
          () => {
            const q = pick(base.rows);
            if (q) q.cells = q.cells.map(cell);
          },
          () => {
            base.tail = pick(NAME);
            base.acrossName = pick(NAME);
            base.acrossUnit = pick(NAME);
          },
        ])();
    return base;
  };
  return { file: rubbishFile, answer: rubbishCopied, pick };
}
