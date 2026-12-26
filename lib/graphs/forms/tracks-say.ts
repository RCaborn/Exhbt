import { bothMove } from "../both";
import { rowsAt } from "../moment";
import { tell } from "../safeguards";
import { CUT, cutsOf } from "./tracks-bode";
import { date, dateShow, type DateShow } from "@/components/graphs/draw/text";
import { cap, number, plainDp, say, set, titleOf } from "./kit";
import { lower as low, spokenAt, type As, type Way } from "./tracks-read";
import type { Graph, Vouched } from "./types";

/**
 * What stands on the strips, worked out from the graph's own rows each time: the readings of each, their highest and lowest, which of them a title is about and
 * which places on them it speaks of. The drawings, the words and the checks all ask here, so an edited cell changes every one of them together.
 */
export type Strip = {
  k: number;
  key: string;
  name: string;
  unit?: string;
  dp: number;
  way: Way;
  /** A value for each step along the line, null for a gap. */ v: (number | null)[];
  /** The other end of each reading, where a reading has two. */ end?: (number | null)[];
  place: number;
  thing: number;
  /** Readings the write-up calls false: drawn open and left out of every sum. */ out: Set<number>;
  levels: { v: number; name: string; side: 1 | -1; j: number }[];
  hi: number;
  lo: number;
};
export const as = (g: Graph): As => set<string>(g, "as", "strips") as As;
export const placesIn = (g: Graph): string[] => set<string[]>(g, "places", []);
/** How far along each row is: a number, a day, or the place of a month in its year. */
export const alongOf = (g: Graph): (number | null)[] => {
  const c = g.col("x");
  return !c?.v ? [] : c.type === "group" ? [...c.v] : c.type === "date" ? [...c.v] : g.val("x");
};
const show = (g: Graph): DateShow => dateShow(g.col("x")?.v ?? []);
export const dated = (g: Graph): boolean => g.col("x")?.type === "date";
/** A place on the line in words: "14:00", "18:12 on 3 March", "3 m", "Jan". `bare` is for where the day is told already. */
export function whereOf(g: Graph, i: number, bare = false): string {
  const c = g.col("x"),
    x = alongOf(g)[i];
  if (!c || x === null || x === undefined) return "";
  if (c.type === "group") return c.levels?.[x] ?? "";
  if (c.type === "date") {
    const s = show(g);
    if (s !== "moment") return date(x, s);
    const [d, t] = date(x, "moment").split(", ");
    return bare ? t! : `${t} on ${d!.replace(/ \d{4}$/, "")}`;
  }
  const v = say(x, plainDp([x], c.dp ?? 0) || (x % 1 ? (c.dp ?? 0) : 0), c.unit),
    w = counted(g);
  return w ? `${w} ${v}` : v;
}
/** "Day", "Week 1 to 18": a line that counts its steps is read by its own word, "day 9". A year is said by itself. */
const counted = (g: Graph): string => {
  const c = g.col("x");
  return c?.type === "number" && !c.unit
    ? (/^(day|week|month|hour|minute|night|season|session|visit)s?\b/i.exec(g.name("x"))?.[1]?.toLowerCase() ?? "")
    : "";
};

/** The same after the word for it: at 14:00, on 16 July, in 2024, in March. */
export function atOf(g: Graph, i: number, bare = false): string {
  const c = g.col("x"),
    w = whereOf(g, i, bare),
    how = c?.type === "date" ? show(g) : "";
  if (/^\d{1,2}:\d\d\b/.test(w)) return `at ${w}`;
  const n = counted(g);
  if (n || (c?.type === "number" && !c.unit && /^years?\b/i.test(g.name("x"))))
    return `${/^(?:day|night|visit)/.test(n) ? "on" : n === "hour" || n === "minute" ? "at" : "in"} ${w}`;
  return `${how === "moment" ? "at" : how === "day" ? "on" : how ? "in" : c?.type === "group" && /^(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*$/i.test(w) ? "in" : "at"} ${w}`;
}

/** Every strip with a reading in it. */
export function stripsOf(g: Graph): Strip[] {
  const ways = set<string[]>(g, "ways", []),
    P = placesIn(g).length || 1,
    lv = set<number[]>(g, "lv", []),
    on = set<number[]>(g, "lvOn", []),
    side = set<number[]>(g, "lvSide", []),
    said = set<string[]>(g, "lvName", []),
    out = set<number[]>(g, "out", []),
    M = (g.data?.cols ?? []).filter((c) => /^m\d+$/.test(c.name)),
    per = Math.max(1, Math.round(M.length / P));
  return M.flatMap((c): Strip[] => {
    const k = Number(c.name.slice(1)),
      gone = new Set(out.flatMap((r, j) => (j % 2 && out[j - 1] === k ? [r] : []))),
      v = g.val(c.name),
      end = g.col(`e${k}`) ? g.val(`e${k}`) : undefined,
      real = v.filter((q, i): q is number => q !== null && !gone.has(i)),
      ends = (end ?? []).filter((q): q is number => q !== null);
    if (!real.length) return [];
    return [
      {
        k,
        key: c.name,
        name: P > 1 ? (set<string[]>(g, "things", [])[k % per] ?? g.name(c.name)) : g.name(c.name),
        ...(c.unit ? { unit: c.unit } : {}),
        dp: c.dp ?? 0,
        way: (ways[k] ?? "line") as Way,
        v,
        ...(end ? { end } : {}),
        place: P > 1 ? Math.floor(k / per) : 0,
        thing: P > 1 ? k % per : k,
        out: gone,
        levels: lv.flatMap((q, j) =>
          on[j] === k ? [{ v: q, name: said[j] ?? "Limit", side: turned(titleOf(g), (side[j] ?? 1) as 1 | -1), j }] : [],
        ),
        hi: Math.max(...real),
        lo: Math.min(...real, ...ends),
      },
    ];
  });
}
/** The first row that holds a strip's highest or lowest. */
export const rowOf = (s: Strip, v: number): number => s.v.findIndex((q, i) => q === v && !s.out.has(i));
export const dpOf = (s: Strip): number => Math.min(s.dp, plainDp([s.hi], s.dp) + (Math.abs(s.hi) < 100 && s.dp > 1 && Math.abs(s.hi) < 10 ? 1 : 0));
export const saidOf = (s: Strip, v: number): string => say(v, dpOf(s), s.unit);
/** A level as it was set: 55 °C, though the readings go to a tenth. */
export const levelSaid = (s: Strip, v: number): string => say(v, [0, 1, 2, 3].find((d) => Number(v.toFixed(d)) === v) ?? s.dp, s.unit);
/** The days a graph of dates runs over: "3 Feb 2024", or "8 Nov 2024 to 10 Nov 2024". */
export function daysOf(g: Graph): string {
  const V = dated(g) ? (g.col("x")?.v ?? []).filter((v): v is number => v !== null) : [];
  if (!V.length) return "";
  const [a, b] = [date(Math.min(...V), "day"), date(Math.max(...V), "day")];
  return a === b ? a : `${a} to ${b}`;
}
/** What all of it comes to, for what falls in an amount a step. */
export const sumOf = (s: Strip): number => s.v.reduce((n: number, q, i) => n + (q === null || s.out.has(i) ? 0 : q), 0);
/** Which side of a level a title speaks of: "fell below the 5 mg/L they need" is about the readings under it, whichever side the level was set for. */
const turned = (title: string, side: 1 | -1): 1 | -1 =>
  /\b(?:below|under|beneath|short of|less than|lower than)\b/i.test(title) &&
  !/\b(?:stay\w*|kept|keep|remain\w*|held|never|not|always)\b/i.test(title)
    ? -1
    : side;
const full = (g: Graph, s: Strip): string => (placesIn(g).length ? `${placesIn(g)[s.place]} ${low(s.name)}` : s.name);
export { full as fullName };

/* ---------------- what a title is about ---------------- */

/** Words after which the second thing named is only what the first is held against. */
const HELD = /\b(?:than|after|before|behind|as|when|because|with|by|against|from|despite|once|over|under|past|to|of|down|up|along|across|where)\b/i;
export type About = { named: Strip[]; dark: Strip[]; /** Everything is meant: "each", "all". */ every: boolean };
/** The strips a title names, in the order it names them, and those of them it is about. "Ayr had more rain than Hull" is about Ayr's rain. */
export function aboutOf(g: Graph, S: readonly Strip[], title: string): About {
  const want = set<string[]>(g, "want", []),
    every = /\b(?:each|every|all|both|together)\b/i.test(title),
    P = placesIn(g);
  if (P.length) {
    const things = [...new Set(S.map((s) => s.name))],
      T = things.filter(
        (n) =>
          spokenAt(
            n,
            things.filter((q) => q !== n),
            title,
          ) >= 0,
      ),
      at = P.map((p, k) => ({ k, at: title.toLowerCase().indexOf(p.toLowerCase()) }))
        .filter((q) => q.at >= 0)
        .sort((a, b) => a.at - b.at),
      use = T.length ? T : [],
      named = at.flatMap((q) => S.filter((s) => s.place === q.k && use.includes(s.name)));
    if (!named.length && use.length) return { named: S.filter((s) => use.includes(s.name)), dark: S.filter((s) => use.includes(s.name)), every };
    return { named, dark: at.length ? named.filter((s) => s.place === at[0]!.k) : named, every };
  }
  const at = S.map((s) => ({
    s,
    at: spokenAt(
      s.name,
      S.filter((o) => o !== s).map((o) => o.name),
      title,
    ),
  }))
    .filter((q) => q.at >= 0)
    .sort((a, b) => a.at - b.at);
  // A cut-off is read off the gain, whatever else a title says of it.
  if (cutsOf(g) && (CUT.test(title) || !at.length)) return { named: [S[0]!], dark: [S[0]!], every };
  if (!at.length) {
    const w = S.filter((s) =>
      want.some(
        (n) =>
          spokenAt(
            s.name,
            S.filter((o) => o !== s).map((o) => o.name),
            n,
          ) >= 0,
      ),
    );
    if (w.length && w.length < S.length) return { named: w, dark: w, every };
    const lit = S.filter((s) => s.levels.length);
    return { named: [], dark: lit.length === 1 ? lit : [], every };
  }
  const dark = [at[0]!.s];
  for (let j = 1; j < at.length; j++)
    if (
      !HELD.test(title.slice(at[j - 1]!.at, at[j]!.at).replace(/^\w+/, "")) ||
      bothMove(title, { at: at[0]!.at, name: at[0]!.s.name }, { at: at[j]!.at, name: at[j]!.s.name })
    )
      dark.push(at[j]!.s);
  if (dark.length > 1) tell(6, "changed", `dark: ${dark.map((s) => s.name).join(", ")}`);
  return { named: at.map((q) => q.s), dark, every };
}

/** The strip and row a title speaks of, and why it is marked. */
export type Mark = { s: Strip; i: number; why: "max" | "min" | "over" | "at" };
export type Lag = { a: Mark; b: Mark; by: number; unit: string };
const WHEN = /\b(?:first|by|day|at \d+|within|after|hour|night|morning|evening|week|month|when)\b/i,
  PASSED = /\b(?:reach\w*|cross\w*|pass\w*|past|over|above|exceed\w*|broke|breach\w*|beyond|hit|fail\w*|below|under)\b/i,
  LOWEST = /\b(?:lowest|least|minimum|dropp?ed to|fell to|dip\w*|trough)\b/i,
  LATER = /\b(?:after|later than|behind|lagg\w*|before|ahead of|followed)\b/i;
/** "Between 900 m and 1,300 m" in a title, where that is along the line itself: the readings of a strip from the one place to the other. */
export function stretchIn(g: Graph, s: Strip, title: string): number[] {
  const c = g.col("x");
  if (c?.type !== "number") return [];
  const N = "(-?\\d[\\d,]*(?:\\.\\d+)?)",
    u = (c.unit ?? "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
    q = new RegExp(`\\b(?:between|from) ${N} ?(${u || "(?!)"})? (?:and|to) ${N} ?(${u || "(?!)"})(?![A-Za-z/])`).exec(title);
  if (!q) return [];
  const [a, b] = [q[1]!, q[3]!].map((w) => Number(w.replace(/,/g, ""))).sort((x, y) => x - y) as [number, number],
    X = alongOf(g),
    half = X.length > 1 ? Math.abs(X.at(-1)! - X[0]!) / (X.length - 1) / 2 : 0,
    I = s.v
      .flatMap((v, i) => (v !== null && !s.out.has(i) && X[i] !== null && X[i]! >= a - half && X[i]! <= b + half ? [i] : []))
      .sort((i, j) => X[i]! - X[j]!);
  return I.length > 1 && I.length < s.v.length ? I : [];
}
const COUNT = ["one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
/** The readings past a level, in order along the line. */
export const pastOf = (s: Strip, l: Strip["levels"][number]): number[] =>
  s.v.flatMap((v, i) => (v !== null && !s.out.has(i) && (l.side > 0 ? v >= l.v : v <= l.v) ? [i] : []));
export function marksIn(g: Graph, S: readonly Strip[], A: About, title: string): { marks: Mark[]; lag: Lag | null } {
  if (cutsOf(g)) return { marks: [], lag: null };
  const top = (s: Strip): Mark => ({ s, i: rowOf(s, s.hi), why: "max" }),
    X = alongOf(g),
    two = A.named.length === 2 ? A.named : S.length === 2 && A.named.length ? [A.named[0]!, S.find((s) => s !== A.named[0])!] : null;
  // "Milk came 15 minutes after the feed": where the other thing goes by a name no heading has, it is the one strip that peaked just so long before or after.
  if (!two && A.named.length === 1 && !placesIn(g).length && LATER.test(title)) {
    const said =
        /\b(\d+(?:\.\d+)?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve) (minutes?|hours?|days?|weeks?|months?|years?|seconds?|m|km|cm|mm)\b/i.exec(
          title,
        ),
      by = said ? COUNT.indexOf(said[1]!.toLowerCase()) + 1 || Number(said[1]) : NaN,
      mine = top(A.named[0]!),
      way = /\b(?:before|ahead of)\b/i.test(title) ? -1 : 1,
      fit = S.filter((s) => {
        const d = s === A.named[0] ? 0 : (X[mine.i]! - X[rowOf(s, s.hi)]!) * way,
          q = d > 0 ? gapOf(g, d) : null;
        return !!q && q.by === by && one(1, q.unit) === one(1, said![2]!.toLowerCase());
      });
    if (fit.length === 1) {
      const b = mine,
        a = top(fit[0]!);
      return { marks: [a, b], lag: { a, b, ...gapOf(g, Math.abs(X[b.i]! - X[a.i]!)) } };
    }
  }
  if (two && !placesIn(g).length && LATER.test(title)) {
    // Of two readings as high as each other, the one nearest before what followed it is the one it followed.
    const b = top(two[0]!),
      s0 = two[1]!,
      ties = s0.v.flatMap((v, i) => (v === s0.hi && !s0.out.has(i) && X[i] !== null && X[i]! <= X[b.i]! ? [i] : [])),
      a = { ...top(s0), ...(ties.length ? { i: ties.at(-1)! } : {}) },
      d = X[b.i]! - X[a.i]!;
    if (d) return { marks: [a, b], lag: { a, b, ...gapOf(g, Math.abs(d)) } };
  }
  const out: Mark[] = [],
    c = g.col("x"),
    named = placesIn(g).length ? [] : rowsAt(title, { at: X, dated: dated(g), ...(c?.unit ? { unit: c.unit } : {}), name: g.name("x") });
  for (const s of A.dark) {
    // The reading at the moment the title names is the one it is about. The farthest one keeps its place after it.
    const here = named.find((i) => s.v[i] !== null && !s.out.has(i));
    if (here !== undefined) {
      const l = s.levels.find((q) => pastOf(s, q)[0] === here),
        far = top(s);
      tell(5, "changed", `${s.name} is marked where the title says`);
      out.push({ s, i: here, why: l ? "over" : here === far.i ? "max" : "at" });
      if (l && far.i !== here) out.push(far);
      continue;
    }
    const l = [...s.levels].reverse().find((q) => spokenAt(q.name, [], title) >= 0) ?? s.levels[0],
      past = l ? pastOf(s, l) : [];
    if (l && past.length && (PASSED.test(title) || !A.named.length)) {
      const far = past.reduce((a, b) => ((s.v[b]! - s.v[a]!) * l.side > 0 ? b : a));
      if (WHEN.test(title) && past[0] !== 0) out.push({ s, i: past[0]!, why: "over" });
      if (!out.some((q) => q.s === s && q.i === far)) out.push({ s, i: far, why: l.side > 0 ? "max" : "min" });
    } else if (LOWEST.test(title))
      out.push({
        s,
        i: rowOf(
          s,
          s.v.filter((q, i): q is number => q !== null && !s.out.has(i)).reduce((a, b) => Math.min(a, b)),
        ),
        why: "min",
      });
    else out.push(top(s));
  }
  return { marks: out, lag: null };
}
/** How far two places on the line are apart, in the words a person would use: 5 hours, 3 days, 12 m. */
export function gapOf(g: Graph, d: number): { by: number; unit: string } {
  if (dated(g)) {
    const h = Math.round(d * 1440) / 60;
    if (h < 1) return { by: Math.round(h * 60), unit: "minutes" };
    if (h % 1 && h < 4) return { by: Math.round(h * 60), unit: "minutes" };
    if (h <= 48 && show(g) !== "day" && show(g) !== "month") return { by: Math.round(h * 100) / 100, unit: "hours" };
    if (show(g) === "month" || show(g) === "quarter") return { by: Math.round(d / 30.4375), unit: "months" };
    if (show(g) === "year") return { by: Math.round(d / 365.25), unit: "years" };
    return { by: Math.round(d), unit: "days" };
  }
  const c = g.col("x");
  if (c?.type === "group") return { by: d, unit: "months" };
  const w = counted(g) || (c?.type === "number" && !c.unit && /^years?\b/i.test(g.name("x")) ? "year" : "");
  if (w) return { by: Number(d.toFixed(c?.dp ?? 0)), unit: `${w}s` };
  return { by: Number(d.toFixed(c?.dp ?? 0)), unit: LONGER[c?.unit ?? ""] ?? c?.unit ?? "" };
}
const LONGER: Record<string, string> = {
  h: "hours",
  hour: "hours",
  mins: "minutes",
  hours: "hours",
  min: "minutes",
  s: "seconds",
  days: "days",
  d: "days",
};
/** Rows where a strip is as high as anywhere. */
const tops = (s: Strip): number[] => s.v.flatMap((v, i) => (v === s.hi && !s.out.has(i) ? [i] : []));
/** A gap is measured from one highest reading to another. Where a strip was just as high somewhere else, that is said: "Rain was as high in July." */
export function asHigh(g: Graph, l: Pick<Lag, "a" | "b"> | null): string {
  if (!l) return "";
  const said = [l.a, l.b].flatMap((m) => {
    const o = tops(m.s).filter((i) => i !== m.i);
    return o.length ? [`${cap(low(m.s.name))} was as high ${o.length === 1 ? atOf(g, o[0]!) : `at ${o.length} others`}.`] : [];
  });
  return said.length ? ` ${said.join(" ")}` : "";
}
export const one = (n: number, u: string): string => (n === 1 ? u.replace(/s$/, "") : u);
/** "5 hours", "3 m". */
export const lagSaid = (l: Pick<Lag, "by" | "unit">): string => `${number(l.by, l.by % 1 ? 1 : 0)} ${one(l.by, l.unit)}`.trim();

/* ---------------- numbers it can vouch for ---------------- */

const near = (s: string): string => low(s).replace(/,/g, "");
export function stripFacts(g: Graph): Vouched[] {
  const S = stripsOf(g),
    X = alongOf(g),
    c = g.col("x"),
    out: Vouched[] = [];
  if (!S.length) return out;
  const title = titleOf(g),
    A = aboutOf(g, S, title),
    order = [...A.dark, ...S.filter((s) => !A.dark.includes(s))];
  const cut = cutsOf(g);
  if (cut?.cut) {
    const u = { dp: cut.cut >= 100 ? 0 : cut.cut >= 10 ? 1 : 2, unit: c?.unit ?? "Hz" };
    out.push({ key: "cut", value: cut.cut, ...u, says: "measured cut-off corner frequency 3 dB down" });
    out.push({ key: "design", value: cut.design, ...u, says: "calculated predicted theory design cut-off corner frequency" });
    out.push({
      key: "off",
      value: Math.abs(100 * (cut.cut / cut.design - 1)),
      dp: 0,
      unit: "%",
      says: "measured cut-off below above predicted calculated value differs by",
    });
  }
  const pairs = placesIn(g).length ? [] : S.flatMap((a) => S.flatMap((b) => (a.k < b.k ? [[a, b] as const] : [])));
  for (const [a, b] of pairs) {
    // Of readings as high as each other, the gap is between the two that stand nearest, as it is drawn.
    const [ta, tb] = [tops(a), tops(b)],
      far = ta.length + tb.length > 40 ? [X[tb[0]!]! - X[ta[0]!]!] : ta.flatMap((i) => tb.map((j) => X[j]! - X[i]!)),
      d = far.filter(Boolean).reduce((p, q) => (!p || Math.abs(q) < Math.abs(p) ? q : p), 0);
    if (!d) continue;
    const q = gapOf(g, Math.abs(d));
    out.push({
      key: `lag:${a.key}:${b.key}`,
      value: q.by,
      dp: q.by % 1 ? 1 : 0,
      says: `${q.unit} after later lag between peak ${near(a.name)} and peak ${near(b.name)}`,
      ...(q.unit === c?.unit ? { unit: q.unit } : {}),
    });
  }
  for (const s of order) {
    const n = near(full(g, s)),
      unit = s.unit ? { unit: s.unit } : {};
    if (s.way === "stem" || s.way === "hung")
      out.push({ key: `sum:${s.key}`, value: sumOf(s), dp: s.dp, ...unit, says: `total in all ${n} year fell` });
    for (const l of s.levels) {
      const past = pastOf(s, l);
      out.push({ key: `level:${l.j}`, value: l.v, dp: l.v % 1 ? s.dp : 0, ...unit, says: `${low(l.name)} limit level for ${n}` });
      if (past.length) {
        out.push({
          key: `first:${l.j}`,
          value: s.v[past[0]!]!,
          dp: s.dp,
          ...unit,
          says: `${n} first past ${low(l.name)} reached ${atOf(g, past[0]!)}`,
        });
        out.push({ key: `past:${l.j}`, value: past.length, dp: 0, says: `readings past ${low(l.name)}` });
      }
    }
    for (const [w, v, words] of [
      ["max", s.hi, "highest peak peaked most largest"],
      ["min", s.v.reduce((a: number, q, i) => (q === null || s.out.has(i) ? a : Math.min(a, q)), Infinity), "lowest least smallest fell to"],
    ] as const) {
      const i = rowOf(s, v);
      out.push({ key: `${w}:${s.key}`, value: v, dp: s.dp, ...unit, says: `${words} ${n}${c?.type === "number" ? "" : ` ${atOf(g, i)}`}` });
      if (c?.type === "number")
        out.push({ key: `${w}At:${s.key}`, value: X[i]!, dp: c.dp ?? 0, ...(c.unit ? { unit: c.unit } : {}), says: `where ${n} was ${words}` });
    }
    const at = s.v.flatMap((q, i) => (q === null || s.out.has(i) ? [] : [i]));
    out.push({ key: `from:${s.key}`, value: s.v[at[0]!]!, dp: s.dp, ...unit, says: `${n} at first start began from` });
    out.push({ key: `to:${s.key}`, value: s.v[at.at(-1)!]!, dp: s.dp, ...unit, says: `${n} at last end ended to` });
  }
  if (placesIn(g).length === 2)
    for (const s of S.filter((q) => q.place === 0 && (q.way === "stem" || q.way === "hung"))) {
      const o = S.find((q) => q.place === 1 && q.thing === s.thing);
      if (o && sumOf(o) > 0 && sumOf(s) > 0)
        out.push({
          key: `times:${s.thing}`,
          value: Math.max(sumOf(s), sumOf(o)) / Math.min(sumOf(s), sumOf(o)),
          dp: 1,
          says: `times as much ${near(s.name)}`,
        });
    }
  out.push({ key: "n", value: g.n, dp: 0, says: `${low(set<string>(g, "steps", "readings"))} in all` });
  out.push({ key: "strips", value: placesIn(g).length ? S.length / placesIn(g).length : S.length, dp: 0, says: "things measured measures strips" });
  return out;
}

/* ---------------- a title that says the opposite ---------------- */

const UP = /\b(?:rose|rises?|rising|risen|grew|grows?|climb\w*|increas\w*|gained|spread|expand\w*|returned)\b/i,
  DOWN = /\b(?:fell|falls?|falling|fallen|dropp\w*|drops?|declin\w*|shrank|decreas\w*|dwindl\w*|disappear\w*|gave way)\b/i;
const TURNS =
  /\b(?:not|never|no|neither|nearly|almost|hardly|barely|until|except|although|though|but|while|whereas|then|at first|between|from)\b|n['\u2019]t\b/i;
const third = (v: readonly (number | null)[], out: Set<number>, back: boolean): [number, number] | null => {
  let l = v.filter((q, i): q is number => q !== null && !out.has(i));
  if (l.length < 6) return null;
  if (back) l = l.reverse();
  const n = Math.max(2, Math.floor(l.length / 3)),
    m = (q: number[]) => q.reduce((a, b) => a + b, 0) / q.length;
  return [m(l.slice(0, n)), m(l.slice(-n))];
};
const q0 = (s: Pick<Strip, "v" | "out">): number[] => s.v.flatMap((v, i) => (v === null || s.out.has(i) ? [] : [v]));
const MOST =
    /\b(?:highest|most|maximum|peak\w*|(?!(?:west|east|test|rest|best|forest|nest|guest|harvest|request|interest|chest|crest)\b)[a-z]{3,}est)\b/i,
  LEAST =
    /\b(?:lowest|least|minimum|smallest|shallowest|narrowest|coldest|coolest|driest|slowest|weakest|lightest|darkest|quietest|thinnest|gentlest)\b/i;
/** "It was widest where the bank was steepest": both ends of it have to stand at one place, or at places next to each other. */
function elsewhere(g: Graph, title: string, S: readonly Strip[]): string | null {
  const q = /^(.*)\b(?:where|when)\b(.*)$/i.exec(title);
  if (!q || as(g) === "kite" || placesIn(g).length) return null;
  const end = (part: string): { s: Strip; i: number[] } | null => {
    if (!MOST.test(part)) return null;
    const N = S.filter(
      (s) =>
        spokenAt(
          s.name,
          S.filter((o) => o !== s).map((o) => o.name),
          part,
        ) >= 0,
    );
    if (N.length !== 1) return null;
    const s = N[0]!,
      l = q0(s),
      v = LEAST.test(part) ? l.reduce((a, b) => Math.min(a, b), Infinity) : l.reduce((a, b) => Math.max(a, b), -Infinity);
    // A slope that runs from minus to plus is steep at both ends, and which one is meant can't be told.
    if (Math.min(...l) < 0) return null;
    return { s, i: s.v.flatMap((w, i) => (w === v && !s.out.has(i) ? [i] : [])) };
  };
  const [a, b] = [end(q[1]!), end(q[2]!)];
  if (!a || !b || a.s === b.s || a.i.some((i) => b.i.some((j) => Math.abs(i - j) <= Math.max(1, g.n * 0.02)))) return null;
  return `${low(a.s.name)} was so ${atOf(g, a.i[0]!)}, and ${low(b.s.name)} ${atOf(g, b.i[0]!)}`;
}
/** What the strips show that a title says the other way round, or null. Only the few forms of words that can be read one way. */
export function against(
  g: Graph,
  title: string,
  S: readonly { name: string; v: (number | null)[]; out: Set<number>; levels?: Strip["levels"] }[],
  back = false,
): string | null {
  const real = S as readonly Strip[],
    A = as(g) === "strips" ? aboutOf(g, real, title) : null;
  if (A && !TURNS.test(title)) {
    const m = marksIn(g, real, A, title);
    if (m.lag) {
      const d = alongOf(g)[m.lag.b.i]! - alongOf(g)[m.lag.a.i]!,
        after = /\b(?:after|later than|behind|lagg\w*|followed)\b/i.test(title);
      if (after === d < 0) return `${low(m.lag.b.s.name)} was highest ${d < 0 ? "before" : "after"} ${low(m.lag.a.s.name)}`;
    }
    for (const s of A.dark)
      for (const l of s.levels.slice(0, 1)) {
        const past = pastOf(s, l).length;
        if (past && /\b(?:stayed|kept|remained|held)\b.{0,20}\b(?:under|below|within|inside)\b/i.test(title) && l.side > 0)
          return `${past} of its readings passed ${l.v}`;
        const under = q0(s).some((v) => v < l.v);
        if (!under && /\b(?:fell|fall\w*|dropp\w*|drops?|went|dipp\w*|sank)\b.{0,20}\b(?:below|under)\b/i.test(title))
          return `none of its readings were under ${l.v}`;
        if (!past && /\b(?:reached|crossed|passed|exceeded|broke|breached|went past|went over|past its|over its)\b/i.test(title))
          return `none of its readings reached ${l.v}`;
      }
    const [a, b] = [A.dark[0], A.named.find((s) => s.place !== A.dark[0]?.place)];
    if (a && b && placesIn(g).length && a.thing === b.thing) {
      const more = /\b(more|wetter|warmer|hotter|higher|greater)\b.*\bthan\b/i.test(title),
        less = /\b(less|fewer|drier|colder|cooler|lower)\b.*\bthan\b/i.test(title);
      if (more !== less) {
        const both = a.v.flatMap((v, i) => (v !== null && b.v[i] !== null && b.v[i] !== undefined ? [v - b.v[i]!] : [])),
          w = more ? 1 : -1;
        if (both.reduce((p, q) => p + q, 0) * w < 0) return `${placesIn(g)[b.place]} had ${more ? "more" : "less"} of it`;
        if (/\b(?:every|each|all)\b/i.test(title) && both.some((d) => d * w <= 0)) return `not in ${both.filter((d) => d * w <= 0).length} of them`;
      }
    }
    if (placesIn(g).length) return null;
  }
  if (TURNS.test(title)) return null;
  const apart = elsewhere(g, title, real);
  if (apart) return apart;
  const at = S.map((s) => ({
    s,
    at: spokenAt(
      s.name,
      S.filter((o) => o !== s).map((o) => o.name),
      title,
    ),
  }))
    .filter((q) => q.at >= 0)
    .sort((a, b) => a.at - b.at);
  for (const [j, q] of at.entries()) {
    const part = title.slice(q.at, at[j + 1]?.at ?? title.length),
      up = UP.exec(part),
      down = DOWN.exec(part),
      ends = third(q.s.v, q.s.out, back !== /\b(?:down the|with depth|deeper|downwards?)\b/i.test(title));
    if (!ends || !!up === !!down || /\b(?:after|when|as|at|in|by)\b/i.test(part)) continue;
    if ((up && ends[1] < ends[0]) || (down && ends[1] > ends[0])) return `${low(q.s.name)} went ${up ? "down" : "up"}`;
  }
  return null;
}
/** Two or three things in words, the first with a capital. */
export const opening = (s: string): string => cap(low(s));
