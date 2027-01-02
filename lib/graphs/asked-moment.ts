import type { Numbers } from "./asked-numbers";
import { bare } from "./asked-plan";
import { MONTH, parseDay, squash } from "./num";

/**
 * Where a moment stands among points that are years or months. "Station reopens" at 2021 stood on the point for 2021, and the station opened on 12 December. The day
 * is looked for in the write-up, in a sentence with the words of the moment's own name, and the line then stands where that day falls between the points. A point for
 * a year is all of that year's, so it is the middle of it that stands over its number: 12 December is nearly half way to the next.
 */
const DAY = new RegExp(
    `(?<![\\d/])(?:\\d{1,2}(?:st|nd|rd|th)?\\s(?:of\\s)?${MONTH}[a-z]*\\.?,?\\s\\d{4}|${MONTH}[a-z]*\\.?\\s\\d{1,2}(?:st|nd|rd|th)?,?\\s\\d{4}|\\d{4}-\\d{2}-\\d{2}|\\d{1,2}[/.]\\d{1,2}[/.]\\d{4})(?![\\d/])`,
    "gi",
  ),
  NAMES = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"],
  /** Words that every moment has. */
  PLAIN = /^(?:the|and|was|were|for|from|new|date|day|start(?:s|ed)?|begins?|began|change[ds]?|line|year|month)$/;
export type Moment = { at: number; said: string; kind: "year" | "month" };

/** What the points along the bottom are, where they are plain years or months: the place of a day among them. */
function among(n: Numbers, name: string): { kind: "year" | "month"; of: (d: Date) => number | null } | null {
  const real = n.at?.v.filter((v): v is number => v !== null) ?? [],
    share = (d: Date, from: number, to: number) => (+d - from) / (to - from) - 0.5,
    year = (d: Date) => share(d, Date.UTC(d.getUTCFullYear(), 0, 1), Date.UTC(d.getUTCFullYear() + 1, 0, 1)),
    month = (d: Date) => share(d, Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1), Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1));
  if (!n.at || !real.length) return null;
  if (n.at.steps) {
    const at = n.at.steps.map((s) => NAMES.indexOf(bare(s).slice(0, 3)));
    // "October" to "March" with no year is one run of months, and a day in it has one place.
    return n.at.steps.every((s) => new RegExp(`^${MONTH}[a-z]*\\.?$`, "i").test(squash(s))) && new Set(at).size === at.length
      ? { kind: "month", of: (d) => (at.includes(d.getUTCMonth()) ? at.indexOf(d.getUTCMonth()) + month(d) : null) }
      : null;
  }
  if (n.at.date) {
    const days = real.map((v) => new Date(Math.round(v) * 864e5));
    if (!days.every((d, i) => real[i]! % 1 === 0 && d.getUTCDate() === 1)) return null;
    if (days.every((d) => d.getUTCMonth() === 0)) return { kind: "year", of: (d) => Date.UTC(d.getUTCFullYear(), 0, 1) / 864e5 + year(d) * 365 };
    return { kind: "month", of: (d) => Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1) / 864e5 + month(d) * 30 };
  }
  // A financial or a school year starts in another month, and nothing here says which.
  const plain =
    real.every((v) => v % 1 === 0 && v >= 1400 && v < 2200) && !/\b(?:financial|tax|school|academic|fiscal|season)\b|\bF\.?Y\b/i.test(name);
  return plain && (n.at.said ?? []).every((t) => /^\d{4}$/.test(squash(t))) ? { kind: "year", of: (d) => d.getUTCFullYear() + year(d) } : null;
}
const words = (t: string): string[] => (bare(t).match(/\p{L}{3,}/gu) ?? []).filter((w) => !PLAIN.test(w) && !NAMES.includes(w)),
  alike = (a: string, b: string) =>
    a === b ||
    (a.length > 3 &&
      b.length > 3 &&
      a.slice(0, Math.max(4, Math.min(a.length, b.length) - 2)) === b.slice(0, Math.max(4, Math.min(a.length, b.length) - 2)));

/** The moment's own day: the plan's where it gives one, or the one the write-up gives it. `at` is where it was asked to stand. Null leaves it there. */
export function momentOf(n: Numbers, name: string, said: string, at: number, text: string, axis: string): Moment | null {
  const how = among(n, axis);
  if (!how) return null;
  const put = (d: Date): Moment | null => {
    const v = how.of(d);
    return v === null
      ? null
      : { at: v, said: d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }), kind: how.kind };
  };
  const day = (t: string): Date | null => {
    const d = DAY.test(t)
      ? parseDay(
          squash(t)
            .replace(/(\d)(?:st|nd|rd|th)\b/i, "$1")
            .replace(/\bof\s/i, ""),
        )
      : null;
    DAY.lastIndex = 0;
    return d && d.grain === "day" ? new Date(d.d * 864e5) : null;
  };
  const own = day(said);
  if (own) return put(own);
  const mine = words(name),
    seen = new Map<string, { d: Date; much: number }>();
  if (!mine.length) return null;
  for (const s of text.split(/\n|(?<=[.!?;])\s+(?=[A-Z(])/))
    for (const m of s.matchAll(new RegExp(DAY.source, "gi"))) {
      const d = day(m[0]),
        v = d && how.of(d);
      // In the very year or month it was asked to stand at.
      if (!d || v === null || Math.abs(v - at) > (how.kind === "month" && n.at?.date ? 16 : n.at?.date ? 184 : 0.51)) continue;
      const there = words(s),
        much = mine.filter((w) => there.some((o) => alike(w, o))).length,
        had = seen.get(String(+d));
      if (much) seen.set(String(+d), { d, much: Math.max(much, had?.much ?? 0) });
    }
  const l = [...seen.values()].sort((a, b) => b.much - a.much);
  // Two days that fit as well leave it where it was asked for.
  return l.length && (l.length === 1 || l[0]!.much > l[1]!.much) ? put(l[0]!.d) : null;
}
