import { cellNumber, colOf, has, kept, namer, sayCol, squash } from "./kit";
import { said } from "./cross";
import type { Material, Table } from "./types";
import type { Col } from "../table";

/** Answers on a scale, read out of a table in any of the shapes people keep them: a column for each statement as a form gives them back, in words or in codes; a line for each answer; or a finished table of how many gave each. */
export type Answers = {
  /** The statements, in the file's order, and what each is called there. */
  names: string[];
  /** How many gave each step, or what share did, lowest step first. */ n: number[][];
  steps: string[];
  /** The step that is neither, or -1. */ mid: number;
  /** The words for the two sides: "disagreed" and "agreed". */ left: string;
  right: string;
  middle: string;
  /** Shares alone, with no numbers of people. */ share: boolean;
  /** Everyone who answered at least one, where the file says. */ people?: number;
  notes: string[];
};
export type Kindred = "agree" | "satisfied" | "likely" | "often" | "important" | "confident" | "good" | "easy" | "support" | "helpful" | "true";

/* ---------------- what an answer means ---------------- */

const FAMILY: [Kindred, RegExp, RegExp][] = [
  ["agree", /\bdisagree/i, /\bagree/i],
  ["satisfied", /\b(?:dis|un)satisf|\bunhappy\b/i, /\bsatisf|\bhappy\b/i],
  ["likely", /\bunlikely\b|\bnot (?:at all )?likely\b/i, /\blikely\b/i],
  [
    "often",
    /\b(?:never|rarely|seldom|hardly ever|almost never|not (?:very )?often)\b/i,
    /\b(?:often|usually|always|frequently|most of the time|nearly always|regularly|every (?:day|time))\b/i,
  ],
  ["important", /\bunimportant\b|\bnot (?:at all |very |so )?important\b/i, /\bimportant\b/i],
  ["confident", /\bunconfident\b|\bnot (?:at all |very |so )?confident\b/i, /\bconfident\b/i],
  ["easy", /\b(?:difficult|hard)\b/i, /\beasy\b/i],
  ["support", /\b(?:oppose|against)\b/i, /\b(?:support|in favour|favour)\b/i],
  ["helpful", /\bunhelpful\b|\bnot (?:at all |very |so )?(?:help|use)ful\b/i, /\b(?:help|use)ful\b/i],
  ["true", /\buntrue\b|\bnot (?:at all )?true\b|\bfalse\b/i, /\btrue\b/i],
  ["good", /\b(?:poor|bad|terrible|awful)\b/i, /\b(?:good|excellent|great)\b/i],
];
const NEITHER =
  /^(?:neither\b.*|neutral|undecided|unsure|not sure|no opinion|in between|average|ok(?:ay)?|fair|sometimes|occasionally|now and then|moderate(?:ly)?|about half(?: the time)?|either|mixed|indifferent)$/i;
/** Words that are no answer at all. */
export const SKIPPED =
  /^(?:n\/?a|not applicable|not answered|no (?:answer|response|reply)|prefer not to (?:say|answer)|skipped|blank|missing|don'?t know|can'?t say|does not apply|refused)\b/i;
const VERY = /\b(?:strongly|very|extremely|completely|totally|fully|highly|never|always|excellent|terrible|awful|at all|definitely)\b/i,
  SLIGHTLY = /\b(?:slightly|somewhat|tend to|fairly|a little|partly|quite|mostly|rather)\b/i;
/** Where an answer stands: below nothing on the one side, above it on the other, 0 for neither. null when it is no such answer. */
export function standing(raw: string): { at: number; of?: Kindred } | null {
  const s = squash(raw)
    .replace(/^\d{1,2}\s*[-.:=)]\s*/, "")
    .replace(/\s*\(?\d{1,2}\)?$/, "")
    .trim();
  if (!s || s.length > 44 || SKIPPED.test(s)) return null;
  const both = FAMILY.find(([, a, b]) => a.test(s) && b.test(s.replace(a, "")) && !/^neither/i.test(s));
  if (both) return null;
  if (NEITHER.test(s))
    return {
      at: 0,
      ...(FAMILY.find(([, a, b]) => a.test(s) || b.test(s))
        ? { of: FAMILY.find(([, a, b]) => a.test(s) || b.test(s))![0] }
        : /sometimes|occasionally|now and then|half/i.test(s)
          ? { of: "often" as const }
          : {}),
    };
  for (const [of, a, b] of FAMILY) {
    const no = a.test(s);
    if (!no && !b.test(s)) continue;
    if (/[.!?]/.test(s) || s.split(" ").length > 6) return null;
    const far = SLIGHTLY.test(s) ? 1 : VERY.test(s) && !(of === "often" && /almost|nearly/i.test(s)) ? 3 : 2;
    return { at: no ? -far : far, of };
  }
  return null;
}
const SIDES: Record<Kindred, [string, string]> = {
  agree: ["disagreed", "agreed"],
  satisfied: ["dissatisfied", "satisfied"],
  likely: ["unlikely", "likely"],
  often: ["rarely or never", "often or always"],
  important: ["not important", "important"],
  confident: ["not confident", "confident"],
  good: ["poor", "good"],
  easy: ["difficult", "easy"],
  support: ["opposed", "in favour"],
  helpful: ["not helpful", "helpful"],
  true: ["untrue", "true"],
};

/** The steps of one scale out of the answers seen, lowest first, and which kind of scale it is. null when they are no scale. */
function ladder(words: readonly string[]): { steps: string[]; mid: number; of: Kindred } | null {
  const seen = [...new Map(words.map((w) => [squash(w).toLowerCase(), squash(w)])).values()].map((w) => ({ w, s: standing(w) })),
    ok = seen.filter((q): q is { w: string; s: { at: number; of?: Kindred } } => !!q.s);
  if (ok.length < 3 || ok.length > 9) return null;
  const of = ok.find((q) => q.s.of && q.s.at)?.s.of;
  if (!of || ok.some((q) => q.s.of && q.s.of !== of)) return null;
  ok.sort((a, b) => a.s.at - b.s.at);
  if (ok.some((q, i) => i > 0 && q.s.at === ok[i - 1]!.s.at) || ok[0]!.s.at >= 0 || ok.at(-1)!.s.at <= 0) return null;
  return { steps: ok.map((q) => q.w), mid: ok.findIndex((q) => q.s.at === 0), of };
}
const sided = (l: { steps: string[]; mid: number; of: Kindred }) => {
  const mid = l.mid >= 0 ? l.steps[l.mid]! : "";
  return { steps: l.steps, mid: l.mid, left: SIDES[l.of][0], right: SIDES[l.of][1], middle: /^neither/i.test(mid) ? "neither" : mid.toLowerCase() };
};

/* ---------------- codes and their key ---------------- */

type Key = {
  /** What each code stands for, where that is given. */ words: Map<number, string>;
  lo: number;
  hi: number;
  skip: Set<number>;
  of: Kindred;
  /** The low code is the agreeing end. */ turned: boolean;
};
/** What the codes mean: from a sheet that lists them, or from the write-up: "1 (strongly disagree) to 7 (strongly agree)", "from strongly disagree to strongly agree". */
function keyOf(m: Material, top: number, codes: readonly number[]): Key | null {
  const words = new Map<number, string>(),
    skip = new Set<number>(),
    put = (n: number, w: string): boolean => {
      if ((n < 0 && !SKIPPED.test(w)) || n > 999) return false;
      if (SKIPPED.test(w)) {
        skip.add(n);
        return true;
      }
      const s = standing(w);
      if (!s || n > 11) return false;
      if (!words.has(n)) words.set(n, squash(w));
      return true;
    };
  for (const g of m.grids ?? [])
    for (const r of g.cells)
      for (let c = 0; c + 1 < r.length; c++) {
        const n = /^-?\d{1,3}$/.test((r[c] ?? "").trim()) ? Number(r[c]) : NaN;
        if (!Number.isNaN(n) && /[a-z]/i.test(r[c + 1] ?? "")) put(n, r[c + 1]!);
      }
  const text = m.wrote ?? m.text;
  if (words.size < 2) {
    for (const x of text.matchAll(
      /(?<![\d.,%\u00a3$])(\d{1,2})\s*(?:=|:|-|\u2013|\(|\bis\b|\bwas\b|\bmeans?\b|\bmeaning\b|\bmeant\b|\bbeing\b|\bfor\b)\s*["\u201c'\u2018]?([a-z][a-z ]{2,30})/gi,
    )) {
      const w = squash(x[2]!).split(" ");
      for (let k = Math.min(4, w.length); k > 0; k--) if (put(Number(x[1]), w.slice(0, k).join(" "))) break;
    }
    for (const x of text.matchAll(/([a-z][a-z ]{3,40}?)\s*\(\s*=?\s*(\d{1,2})\s*\)/gi)) {
      const w = squash(x[1]!).split(" ");
      for (let k = Math.max(0, w.length - 4); k < w.length; k++) if (put(Number(x[2]), w.slice(k).join(" "))) break;
    }
  }
  // "From 1, strongly disagree, to 5, strongly agree", and "with 1 being strongly disagree and 5 strongly agree".
  const pair = (n: string, w: string): boolean => {
    const l = squash(w).split(" ");
    for (let k = Math.min(4, l.length); k > 0; k--) if (put(Number(n), l.slice(0, k).join(" "))) return true;
    return false;
  };
  if (words.size < 2)
    for (const x of text.matchAll(
      /(?<![\d.,%\u00a3$])(\d{1,2}),\s*([a-z][a-z ]{2,30}?),?\s+(?:to|and|through|up to)\s+(\d{1,2}),\s*([a-z][a-z ]{2,30})/gi,
    ))
      if (pair(x[1]!, x[2]!) && pair(x[3]!, x[4]!)) break;
  if (words.size === 1)
    for (const x of text.matchAll(/\b(?:and|to)\s+(\d{1,2})\s+([a-z][a-z ]{2,30})/gi)) if (!words.has(Number(x[1])) && pair(x[1]!, x[2]!)) break;
  let lo = 1,
    hi = top,
    turned = false,
    of: Kindred | undefined;
  const all = [...words].sort((a, b) => a[0] - b[0]);
  if (all.length > 1) {
    lo = all[0]![0];
    hi = Math.max(all.at(-1)![0], lo);
    const a = standing(all[0]![1])!,
      b = standing(all.at(-1)![1])!;
    if (a.at === b.at || Math.sign(a.at) === Math.sign(b.at)) return null;
    turned = a.at > b.at;
    of = a.of ?? b.of;
  } else {
    const x = /(?:\bfrom |[(,:\u2013\u2014-]\s*)["\u201c]?((?:[a-z]+ ){0,3}[a-z]+?)["\u201d]? to ["\u201c]?((?:[a-z]+ ){0,3}[a-z]+)/gi;
    for (const q of text.matchAll(x)) {
      const a = standing(q[1]!),
        b = standing(q[2]!) ?? standing(q[2]!.split(" ").slice(0, 2).join(" ")) ?? standing(q[2]!.split(" ")[0]!);
      if (a && b && a.at * b.at < 0) {
        turned = a.at > b.at;
        of = a.of ?? b.of;
        words.set(1, squash(q[1]!));
        words.set(top, squash(standing(q[2]!) ? q[2]! : q[2]!.split(" ").slice(0, 2).join(" ")));
        break;
      }
    }
  }
  if (!of) return null;
  for (const c of codes) if ((c > hi || c < lo) && (c === 0 || c < 0 || /^(?:9+|8+|7+)$/.test(String(c)))) skip.add(c);
  return { words, lo, hi, skip, of, turned };
}
const codesOf = (c: Col, rows: readonly number[]): number[] | null => {
  if (!c.num) return null;
  const vs = rows.filter((i) => has(c, i)).map((i) => c.num![i]!);
  return vs.length > rows.length * 0.5 && vs.every((v) => Number.isInteger(v)) ? [...new Set(vs)] : null;
};
const ABOUT =
  /^(?:id|age|year|gender|sex|group|level|class|stage|team|school|ward|site|faculty|course|cohort|resp\w*|participant|person|row|no|number|date|time\w*)$/i;

/* ---------------- what a statement is called ---------------- */

/** The statement behind a column's name: the whole heading, or the line for it in a key or in the write-up. A code with neither keeps its own letters. */
function statement(t: Table, m: Material, c: Col): string {
  const n = c.name
      .replace(/\u2026$/, "")
      .replace(/ \d$/, "")
      .toLowerCase(),
    code = (c.code ?? c.name).toLowerCase();
  const heads = new Set(t.cols.filter((q) => q !== c).map((q) => q.name.toLowerCase())); // the table's own row of headings tells nothing about any of them
  for (const g of m.grids ?? [])
    for (const r of g.cells) {
      if (r.some((x) => heads.has((x ?? "").trim().toLowerCase()))) continue;
      const k = r.findIndex((x) => (x ?? "").trim().toLowerCase() === code),
        w = k < 0 ? undefined : r.slice(k + 1).find((x) => /[a-z]{2,}.*\s.*[a-z]{2,}/i.test(x ?? ""));
      if (w && !r.some((x, j) => j !== k && ABOUT.test((x ?? "").trim())) && r.filter((x) => (x ?? "").trim()).length < 5) return squash(w);
    }
  if (/^[a-z]{1,4}_?\d{1,2}[a-z]?$/i.test(c.name)) {
    const q = new RegExp(`(?:^|[^\\w])${c.name}\\s*(?:[:=.)-]|\\u2013|was|is|asked)\\s*["\\u201c']?([^"\\u201d.;\\n]{6,90})`, "i").exec(
      m.wrote ?? m.text,
    );
    if (q) return squash(q[1]!);
  }
  if (c.name.endsWith("\u2026"))
    for (const g of m.grids ?? [])
      for (const r of g.cells.slice(0, 6)) {
        const h = r
          .map((x) => squash(x ?? ""))
          .map((x) => /\[([^\]]+)\]$/.exec(x)?.[1] ?? x)
          .find((x) => x.toLowerCase().startsWith(n));
        if (h) return h;
      }
  const s = squash(sayCol(t, c.name).replace(/_/g, " "));
  return s[0]!.toUpperCase() + s.slice(1);
}
const once = (names: string[]): string[] =>
  names.map((n, i) => {
    const k = names.slice(0, i).filter((x) => x === n).length;
    return k ? `${n} (${k + 1})` : n;
  });

/* ---------------- the shapes ---------------- */

/** SD, D, N, A and SA over the columns of a finished tally: what those letters stand for on every such form. SD alone is a standard deviation, so the four that disagree and agree all have to be there. */
const LETTERS: Record<string, string> = {
  sd: "Strongly disagree",
  d: "Disagree",
  n: "Neither",
  nd: "Neither",
  nn: "Neither",
  nad: "Neither",
  u: "Undecided",
  a: "Agree",
  sa: "Strongly agree",
};
/** The answer each column of a finished table is for: its own words, or what its letters stand for. */
function stepNames(t: Table, cols: readonly Col[]): (c: Col) => string {
  const l = new Set(cols.map((c) => squash(c.code ?? c.name).toLowerCase())),
    all = ["sd", "d", "a", "sa"].every((k) => l.has(k));
  return (c) => (all ? LETTERS[squash(c.code ?? c.name).toLowerCase()] : undefined) ?? sayCol(t, c.name);
}
/** The rows of a finished tally: a line under it that fills one column alone is of another list typed on the same sheet. */
const tallied = (cols: readonly Col[], rows: readonly number[]): number[] => rows.filter((i) => cols.filter((c) => has(c, i)).length > 1);
/** "S1. The room was warm." is called by its words, where every line has such a number. */
const unnumbered = (names: string[]): string[] => {
  const cut = names.map((n) => n.replace(/^(?:[A-Z]{1,2}\d{1,2}[a-z]?|\d{1,2})\s*[.):-]\s+(?=\S)/, ""));
  return names.length > 1 && cut.every((c, i) => c !== names[i] && c.length > 3) ? cut.map((c) => c.replace(/(?<=[a-z])\.$/, "")) : names;
};

export type Shape =
  | { shape: "raw"; cols: string[] }
  | { shape: "codes"; cols: string[] }
  | { shape: "long"; name: string; step: string; n?: string }
  | { shape: "counts"; name: string; cols: string[] }
  | { shape: "across"; name: string; cols: string[] };
/** In which shape a table holds answers to two statements or more, if it does. */
export function shapeOf(t: Table, m: Material): Shape | null {
  if (t.turned || t.made) return null;
  const rows = kept(t),
    mine = t.cols.filter((c) => !c.made && !c.errorOf);
  if (rows.length < 2) return null;
  // Answers in words, a column for each statement.
  if (rows.length >= 8) {
    const worded = mine
        .filter((c) => c.levels && !c.num && c.levels.length > 1)
        .filter((c) => {
          const own = c.levels!.map((l) => ({ l, s: standing(l) })),
            ok = own.filter((q) => q.s).length;
          return ok > 1 && own.every((q) => q.s || SKIPPED.test(q.l));
        }),
      by = new Map<Kindred, Col[]>();
    for (const c of worded) {
      const of = c.levels!.map((l) => standing(l)).find((s) => s?.of && s.at)?.of;
      if (of) (by.get(of) ?? by.set(of, []).get(of)!).push(c);
    }
    const best = [...by.values()].sort((a, b) => b.length - a.length)[0];
    if (best && best.length > 1 && ladder(best.flatMap((c) => c.levels!))) return { shape: "raw", cols: best.map((c) => c.name) };
    if (best?.length === 1 && ladder(best[0]!.levels!)) {
      const s = best[0]!,
        count = mine.find(
          (c) =>
            c.num && c.type === "number" && /\b(?:n|count|number|people|responses?|answers?|%|per ?cent|percentage|share|freq\w*)\b/i.test(c.name),
        ),
        names = mine.filter((c) => c !== s && c !== count && c.levels && c.levels.length > 1 && c.levels.length < 25 && !ABOUT.test(c.name.trim())),
        seen = (c: Col) => new Set(rows.map((i) => `${c.lv![i]}|${s.lv![i]}`)).size,
        name = names
          .map((c) => ({ c, n: rows.length / c.levels!.length }))
          .filter((q) => (count ? seen(q.c) === rows.length : q.n >= 8))
          .sort((a, b) => b.c.levels!.length - a.c.levels!.length)[0]?.c,
        folk = mine.some(
          (c) =>
            c !== s &&
            c !== name &&
            !!name &&
            new Set(rows.map((i) => c.raw[i])).size > 1 &&
            new Set(rows.map((i) => `${c.raw[i]}|${name.lv![i]}`)).size === rows.length,
        );
      if (name && (count || folk)) return { shape: "long", name: name.name, step: s.name, ...(count ? { n: count.name } : {}) };
    }
  }
  // Answers in codes, whose key is on another sheet or in the write-up.
  const every =
      rows.length >= 8
        ? mine
            .filter((c) => !ABOUT.test(c.name.trim()))
            .map((c) => ({ c, v: codesOf(c, rows) }))
            .filter((q): q is { c: Col; v: number[] } => !!q.v && q.v.length > 0 && q.v.length < 13)
        : [],
    coded = every.filter((q) => q.v.length > 2);
  if (coded.length > 1) {
    const stem = (n: string) => /^([a-z_ ]+?)_?\d+[a-z]?$/i.exec(n.trim())?.[1]?.toLowerCase(),
      groups = [...new Set(coded.map((q) => stem(q.c.name)).filter(Boolean))]
        .map((s) => coded.filter((q) => stem(q.c.name) === s))
        .sort((a, b) => b.length - a.length),
      wide = groups[0] && groups[0].length > 1 ? every.filter((q) => stem(q.c.name) === stem(groups[0]![0]!.c.name)) : null,
      /* a statement everybody answered in the same way or two is still one of the set */ set = wide ?? coded,
      vs = [...new Set(set.flatMap((q) => q.v))],
      real = vs.filter((v) => v > 0 && v < 11 && !(v === 9 && !vs.includes(8) && !vs.includes(7))),
      top = Math.max(...real, 0),
      key = top > 3 ? keyOf(m, top, vs) : null;
    if (key && key.hi - key.lo > 2 && key.hi - key.lo < 11) {
      // A codebook that gives two columns different answers says that they are no statements of one set.
      const told = (c: Col) => (c.levels?.some((l) => /[a-z]{3}/i.test(l)) ? c.levels.map((l) => squash(l).toLowerCase()).join("|") : "");
      if (new Set(set.map((q) => told(q.c)).filter(Boolean)).size > 1) return null;
      const fit = set.filter(
        (q) =>
          q.v.every((v) => key.skip.has(v) || (v >= key.lo && v <= key.hi)) &&
          (!!wide || q.v.filter((v) => !key.skip.has(v)).length >= (key.hi - key.lo + 1) * 0.6),
      );
      if (fit.length > 1 && fit.length < 25) return { shape: "codes", cols: fit.map((q) => q.c.name) };
    }
  }
  // A finished table: the steps along the top, or down the side.
  const name = namer(t),
    heads = mine.filter((c) => c !== name && c.num),
    saysOf = stepNames(t, heads),
    step = heads.filter((c) => standing(saysOf(c))),
    fullRows = tallied(step, rows);
  if (
    name &&
    step.length > 2 &&
    ladder(step.map(saysOf)) &&
    fullRows.length > 1 &&
    fullRows.length < 25 &&
    (fullRows.length === rows.length || (fullRows.length >= 3 && rows.every((i) => step.some((c) => has(c, i)))))
  )
    return { shape: "counts", name: name.name, cols: step.map((c) => c.name) };
  if (name && rows.length > 2 && rows.length < 12) {
    const L = rows.map((i) => name.raw[i]!),
      fine = L.filter((l) => standing(l) || SKIPPED.test(l));
    if (fine.length === L.length && ladder(L)) {
      const cs = heads.filter((c) => !/^(?:total|n|all|sum|overall|mean|average)\b/i.test(c.name) && c.unit === heads[0]!.unit);
      if (cs.length > 1 && cs.length < 25) return { shape: "across", name: name.name, cols: cs.map((c) => c.name) };
    }
  }
  return null;
}

/** "4 - Agree" is "Agree": the code is the form's, and the order already says it. */
const bare = (w: string): string => {
  const q = w.replace(/^\s*\d{1,2}\s*[-\u2013\u2014:=.)]\s*(?=[A-Za-z])/, "");
  return q === w ? w : q;
};
export function readAnswers(t: Table, m: Material, s: Shape): Answers | null {
  const A = answersOf(t, m, s);
  return A && { ...A, steps: A.steps.map(bare), middle: bare(A.middle) };
}
function answersOf(t: Table, m: Material, s: Shape): Answers | null {
  const rows = kept(t),
    notes: string[] = [],
    col = (n: string) => colOf(t, n)!,
    tally = (names: string[], steps: string[], of: (k: number, i: number) => number) =>
      names.map((_, k) => {
        const n = steps.map(() => 0);
        for (const i of rows) {
          const j = of(k, i);
          if (j >= 0) n[j]!++;
        }
        return n;
      });
  const gaps = (n: number[][]) => {
    const most = Math.max(...n.map((r) => r.reduce((a, b) => a + b, 0))),
      least = Math.min(...n.map((r) => r.reduce((a, b) => a + b, 0)));
    if (least < rows.length && s.shape !== "long")
      notes.push(`Some people gave no answer to some of these. Each share is out of those who did, from ${least} to ${most} of ${rows.length}.`);
  };
  if (s.shape === "raw") {
    const cs = s.cols.map(col),
      l = ladder(cs.flatMap((c) => c.levels!));
    if (!l) return null;
    const at = new Map(l.steps.map((w, i) => [w.toLowerCase(), i])),
      n = tally(s.cols, l.steps, (k, i) => (has(cs[k]!, i) ? (at.get(squash(cs[k]!.levels![cs[k]!.lv![i]!] ?? "").toLowerCase()) ?? -1) : -1));
    gaps(n);
    return { names: once(cs.map((c) => statement(t, m, c))), n, ...sided(l), share: false, people: rows.length, notes };
  }
  if (s.shape === "codes") {
    const cs = s.cols.map(col),
      vs = [...new Set(cs.flatMap((c) => codesOf(c, rows) ?? []))],
      key = keyOf(m, Math.max(...vs.filter((v) => v > 0 && v < 11 && !(v === 9 && !vs.includes(8) && !vs.includes(7)))), vs);
    if (!key) return null;
    const K = key.hi - key.lo + 1,
      ends = Array.from({ length: K }, (_, k) => key.words.get(key.lo + k)),
      told = ends.every(Boolean),
      at = (v: number) => (key.skip.has(v) || v < key.lo || v > key.hi ? -1 : key.turned ? key.hi - v : v - key.lo),
      steps = ends.map((w, k) => w ?? String(key.lo + k));
    if (key.turned) steps.reverse();
    const n = tally(s.cols, steps, (k, i) => (has(cs[k]!, i) ? at(cs[k]!.num![i]!) : -1)),
      mid = told ? steps.findIndex((w) => standing(w)?.at === 0) : K % 2 ? (K - 1) / 2 : -1,
      [left, right] = SIDES[key.of];
    gaps(n);
    notes.push(
      `${key.lo} is read as ${(key.words.get(key.lo) ?? "").toLowerCase()} and ${key.hi} as ${(key.words.get(key.hi) ?? "").toLowerCase()}${key.skip.size && vs.some((v) => key.skip.has(v)) ? `, and ${[...key.skip].filter((v) => vs.includes(v)).join(" and ")} as no answer` : ""}.`,
    );
    return {
      names: once(cs.map((c) => statement(t, m, c))),
      n,
      steps,
      mid,
      left,
      right,
      middle: told && mid >= 0 && !/^neither/i.test(steps[mid]!) ? steps[mid]!.toLowerCase() : "neither",
      share: false,
      people: rows.length,
      notes,
    };
  }
  if (s.shape === "long") {
    const a = col(s.name),
      b = col(s.step),
      v = s.n ? col(s.n) : undefined,
      l = ladder(b.levels!);
    if (!l) return null;
    const at = new Map(l.steps.map((w, i) => [w.toLowerCase(), i])),
      names = a.levels!.filter((_, k) => rows.some((i) => a.lv![i] === k)),
      n = names.map(() => l.steps.map(() => 0));
    for (const i of rows) {
      const k = names.indexOf(a.levels![a.lv![i]!] ?? ""),
        j = at.get(squash(b.levels![b.lv![i]!] ?? "").toLowerCase());
      if (k >= 0 && j !== undefined) n[k]![j]! += v ? (has(v, i) ? v.num![i]! : 0) : 1;
    }
    const share = shares(n, v?.unit);
    return {
      names: names.map((x) => squash(x)),
      n,
      ...sided(l),
      share,
      ...(v ? {} : { people: Math.max(...n.map((r) => r.reduce((x, y) => x + y, 0))) }),
      notes,
    };
  }
  const name = col(s.name),
    cs = s.cols.map(col),
    across = s.shape === "across",
    saysOf = stepNames(t, t.cols),
    mine = across ? rows : tallied(cs, rows),
    l = ladder(across ? rows.map((i) => name.raw[i]!) : cs.map(saysOf));
  if (!l) return null;
  const at = (w: string) => l.steps.findIndex((x) => x.toLowerCase() === squash(w).toLowerCase()),
    names = across ? cs.map((c) => statement(t, m, c)) : unnumbered(mine.map((i) => squash(name.raw[i]!))),
    n = names.map(() => l.steps.map(() => 0));
  mine.forEach((i, r) =>
    cs.forEach((c, k) => {
      const j = at(across ? name.raw[i]! : saysOf(c));
      if (j >= 0 && has(c, i)) n[across ? k : r]![j]! += c.num![i]!;
    }),
  );
  const share = shares(n, cs[0]!.unit),
    /* A column for those who left it blank says how many were asked. */ gap = across
      ? undefined
      : t.cols.find((c) => c.num && !cs.includes(c) && SKIPPED.test(squash(sayCol(t, c.name)))),
    asked = gap ? mine.map((i, r) => n[r]!.reduce((x, y) => x + y, 0) + (has(gap, i) ? gap.num![i]! : 0)) : [],
    people = !share && asked.length > 1 && new Set(asked).size === 1 ? asked[0]! : undefined;
  if (people && n.some((r) => r.reduce((x, y) => x + y, 0) < people))
    notes.push("Some people left a line blank. Each share is out of those who answered it.");
  return { names: once(names), n, ...sided(l), share, ...(people ? { people } : {}), notes };
}
/** Whether a finished table is of shares: per cent, or numbers that aren't whole. */
const shares = (n: number[][], unit?: string): boolean => unit === "%" || n.some((r) => r.some((v) => !Number.isInteger(v)));
export { cellNumber };

/** The statements with which agreeing is a complaint, by the write-up's own word. */
export function against(names: readonly string[], text: string): string[] {
  const out = new Set<string>();
  for (const s of text.split(/(?<=[.!?])\s+|\n+/))
    if (
      /\b(?:agreeing|agreement|to agree|saying (?:yes|often|always)|(?:a |the )?high(?:er)? scores?)\b.*\b(?:is|are|was|means?|counts?)\b.*\b(?:bad|worse|complaints?|against|negative\w*|unlike the other|not a good|revers\w+)\b|\b(?:reverse[- ]?(?:scored|coded)|scored in reverse|negatively worded|worded the other way)\b/i.test(
        s,
      )
    )
      for (const q of said(names, s).slice(0, 2)) out.add(names[q.k]!);
  return out.size < names.length ? [...out] : [];
}
