import type { Copied } from "@/lib/graphs/plan";
import type { InFile } from "@/lib/graphs/read";
import { rng, type Rng } from "./round5-random";
import type { Way } from "./round5-ways";
/** The made-up projects of round5-ways.ts again, with headings, answers, names and the order of the rows as people really have them. The same rows still stand behind the same numbers. */
const dec = (f: InFile) => new TextDecoder().decode(f.bytes),
  enc = (name: string, t: string): InFile => ({ name, bytes: new TextEncoder().encode(t) });
const split = (l: string) => {
    const out: string[] = [];
    let q = false,
      s = "";
    for (const c of l) {
      if (c === '"') q = !q;
      else if (c === "," && !q) {
        out.push(s);
        s = "";
      } else s += c;
    }
    out.push(s);
    return out;
  },
  join = (a: string[]) => a.map((x) => (/[",]/.test(x) ? `"${x}"` : x)).join(",");
const some = (n: number, f: (i: number) => string) => Array.from({ length: n }, (_, i) => f(i)),
  UNIT = /\b(min|km|cm|mm|kN|dB|bpm|s|N|mAh)\)?$/;
export type Dress = {
  head?: (h: string, i: number) => string;
  cell?: (c: string, r: Rng, h: string) => string;
  extra?: (n: number, r: Rng) => [string, string[]][];
  /** The rows dealt out in any order, or sorted by the column at this place. */ order?: "any" | number;
  name?: (n: string, k: number) => string;
  measure?: (m: string) => string;
};
export const DRESS: Record<string, Dress> = {
  "headings joined up": {
    head: (h) =>
      h
        .toLowerCase()
        .replace(/[^a-z0-9<>+%£]+/g, "_")
        .replace(/^_|_$/g, ""),
  },
  "headings in capitals": { head: (h) => h.toUpperCase() },
  "Headings With Capitals": { head: (h) => h.replace(/\b[a-z]/g, (c) => c.toUpperCase()) },
  "numbered questions": { head: (h, i) => `Q${i + 1}. ${h}` },
  "headings that end in a day": { head: (h) => `${h} a day` },
  "headings that begin with the": { head: (h) => `the ${h}` },
  "headings cut short": { head: (h) => h.replace(/[A-Za-z]{6,}/g, (w) => w.slice(0, 4)) },
  "a colon after each heading": { head: (h) => `${h}: ` },
  "more columns than the write-up speaks of": {
    extra: (n, r) => [
      ["#", some(n, (i) => String(i + 1))],
      ["entered", some(n, (i) => `2025-03-${String(1 + (i % 28)).padStart(2, "0")}`)],
      ["temp C", some(n, () => (18 + 4 * r()).toFixed(1))],
      ["checked by", some(n, () => ["JP", "AK", "LM"][Math.floor(r() * 3)]!)],
      ["notes", some(n, () => (r() < 0.05 ? "bit windy" : ""))],
    ],
  },
  "rows in any order": { order: "any" },
  "rows sorted by the second column": { order: 1 },
  "rows sorted by the last column": { order: -1 },
  "answers in any case": {
    cell: (c, r) => (/^[A-Za-z][A-Za-z ]+$/.test(c) && r() < 0.15 ? (r() < 0.5 ? c.toUpperCase() : `${c.toLowerCase()} `) : c),
  },
  "a unit in every cell": {
    cell: (c, _, h) => {
      const u = UNIT.exec(h.replace(/_/g, " "))?.[1];
      return u && /^-?[\d.]+$/.test(c) ? `${c} ${u}` : c;
    },
  },
  "names with their count": { name: (n, k) => `${n} (n = ${23 + 6 * k})` },
  "names with the": { name: (n) => `The ${n.charAt(0).toLowerCase()}${n.slice(1)}` },
  "names with group": { name: (n) => `${n} group` },
  "names in capitals": { name: (n) => n.toUpperCase() },
  "names in small letters": { name: (n) => n.toLowerCase() },
  "a measure that doesn't say average": { measure: (m) => m.replace(/^(?:Mean|Average|Median|Total) /, "").replace(/^./, (c) => c.toUpperCase()) },
};
export function dressed(w: Way, d: Dress, seed: number): { files: InFile[]; copied: Copied } {
  const r = rng(seed),
    files = w.files.map((f) => {
      if (!/\.csv$/.test(f.name)) return f;
      const [h, ...rows] = dec(f).split("\n").map(split) as [string[], ...string[][]],
        idx = rows.map((_, i) => i),
        more = d.extra?.(rows.length, r) ?? [];
      if (d.order === "any")
        for (let i = idx.length - 1; i > 0; i--) {
          const j = Math.floor(r() * (i + 1));
          [idx[i], idx[j]] = [idx[j]!, idx[i]!];
        }
      else if (d.order !== undefined) {
        const j = (d.order + h.length) % h.length,
          num = rows.every((q) => !Number.isNaN(Number(q[j])));
        idx.sort((a, b) => {
          const x = rows[a]![j]!,
            y = rows[b]![j]!;
          return num ? Number(x) - Number(y) : x < y ? -1 : x > y ? 1 : 0;
        });
      }
      return enc(
        f.name,
        [
          join([...h.map((x, i) => d.head?.(x, i) ?? x), ...more.map((e) => e[0])]),
          ...idx.map((i, k) => join([...rows[i]!.map((c, j) => d.cell?.(c, r, h[j]!) ?? c), ...more.map((e) => e[1][k]!)])),
        ].join("\n"),
      );
    });
  return {
    files,
    copied: {
      ...w.copied,
      measure: d.measure?.(w.copied.measure) ?? w.copied.measure,
      rows: w.copied.rows.map((q, k) => ({ ...q, name: d.name?.(q.name, k) ?? q.name })),
    },
  };
}
