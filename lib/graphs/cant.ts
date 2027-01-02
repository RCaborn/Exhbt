import type { Graph } from "@/components/graphs/draw/scene";
import { number } from "@/components/graphs/draw/text";
import { list } from "./laid";

/**
 * The values a graph can't hold, each with the reason in one plain sentence an editor puts beside the cell: "The low end is above the high end."
 * A form draws what it is given, so a range that ends before it starts would be drawn backwards, and a row with nothing to place it by would go without a word.
 *
 * `cant(g)` finds them all. `newly(was, now)` finds the ones an edit has brought in, since a file can come with a slip of its own that nobody has just made.
 */
export type Cant = {
  row: number;
  /** The column of the cell to look at. */ part: string;
  /** What the row is called, where it has a name. */ name: string;
  /** One sentence for the person editing. */ why: string;
  /** The row isn't in the picture while the value stands. */ gone?: true;
  /** Nearly every column like this one holds no such number, and one read from a file can still be right: a price that fell below nought, a target dated ahead. Typed in it is asked about, and a file's own is let be. */ odd?: true;
  /** What the row's parts come to, where it is their sum that is wrong. They are typed one at a time, so no single one of them can be refused for it. */ sum?: number;
};

type Rule = (g: Graph, today: number) => Omit<Cant, "name">[];
type Num = number | null | undefined;
/** A rule about what a column nearly always holds, which a file's own numbers may break and be right. */
const nearly =
  (rule: Rule): Rule =>
  (g, today) =>
    rule(g, today).map((c) => ({ ...c, odd: true as const }));
const has = (v: Num): v is number => v !== null && v !== undefined,
  each = (g: Graph, f: (i: number) => Omit<Cant, "name" | "row"> | null | undefined | false): Omit<Cant, "name">[] =>
    Array.from({ length: g.n }, (_, i) => i).flatMap((i) => {
      const c = f(i);
      return c ? [{ row: i, ...c }] : [];
    }),
  setting = <T,>(g: Graph, k: string, or: T): T => (g.r.set?.[k] ?? or) as T,
  /** A person's word for a column, small, without its unit. */
  called = (g: Graph, c: string): string => {
    // A column nobody has named is never called by its code's own letter.
    const t = (g.name(c) === c ? (UNNAMED[c] ?? c) : g.name(c) || "number").replace(/\s*\([^)]*\)$/, "").replace(/,\s[^,]{1,12}$/, "");
    return /^[A-Z][a-z]/.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t;
  };

/** What starts a sentence about one number: "The rent", and "This number" where the column's name is a sentence of its own, "How often each word was heard". */
const subject = (g: Graph, c: string): string => {
  const t = called(g, c);
  if (g.r.form === "scale" && /^s\d+$/.test(c)) return setting(g, "share", false) ? "A share" : "A number of answers";
  return t.split(/\s+/).length > 4 || /^(?:how|what|which|who|where|when|why|if|whether)\b/i.test(t) ? "This number" : `The ${t}`;
};
const UNNAMED: Record<string, string> = { n: "count", v: "value", people: "number of people", words: "sentence" };
/** No number of these columns can be below nought. A column that had such numbers from the start is let be. */
const floor =
  (...parts: string[]): Rule =>
  (g) =>
    parts.flatMap((p) => {
      if (!g.col(p) || g.col(p)!.levels) return [];
      const v = g.val(p),
        below = v.filter((x) => has(x) && x < 0).length;
      return below && below < v.filter(has).length / 2 + 1
        ? each(g, (i) => has(v[i]) && v[i]! < 0 && { part: p, why: `${subject(g, p)} can't be below nought.` })
        : [];
    });
/** These columns stand in order, the lowest first: `[column, what its number is called]`. */
const order =
  (...parts: [string, string][]): Rule =>
  (g) => {
    const P = parts.filter(([c]) => g.col(c)),
      V = P.map(([c]) => g.val(c));
    return each(g, (i) => {
      for (let a = 0; a < P.length; a++)
        for (let b = P.length - 1; b > a; b--)
          if (has(V[a]![i]) && has(V[b]![i]) && V[a]![i]! > V[b]![i]! + 1e-9) {
            // Three in a row: which of them is the one in the wrong place is the one the other two agree about.
            return { part: P[b]![0], why: `The ${P[a]![1]} is above the ${P[b]![1]}.` };
          }
      return null;
    });
  };
const between =
  (part: string, lo: number, hi: number, why: string): Rule =>
  (g) => {
    if (!g.col(part) || g.col(part)!.levels) return [];
    const v = g.val(part);
    return each(g, (i) => has(v[i]) && (v[i]! < lo - 1e-9 || v[i]! > hi + 1e-9) && { part, why });
  };
/** A row has to have these to be placed. */
const needs =
  (...parts: string[]): Rule =>
  (g) =>
    parts.flatMap((p) => {
      const c = g.col(p);
      if (!c) return [];
      const v = g.val(p);
      return v.every((x) => !has(x))
        ? []
        : each(g, (i) => !has(v[i]) && { part: p, why: `There is no number under ${called(g, p)}, so this row isn't drawn.`, gone: true as const });
    });
/** The parts of a whole have to come to it. `off` is what rounding allows. A table whose rows never did is let be. */
const adds =
  (parts: (g: Graph) => string[], whole: number, off: number, why: (sum: string) => string, gone?: true): Rule =>
  (g) => {
    const P = parts(g).filter((p) => g.col(p)),
      V = P.map((p) => g.val(p));
    if (P.length < 2) return [];
    const sums = Array.from({ length: g.n }, (_, i) => (V.every((v) => has(v[i])) ? V.reduce((a, v) => a + v[i]!, 0) : null)),
      ok = sums.filter((x) => has(x) && Math.abs(x - whole) <= off + 1e-6).length;
    return ok < sums.filter(has).length / 2
      ? []
      : each(
          g,
          (i) =>
            has(sums[i]) &&
            Math.abs(sums[i]! - whole) > off + 1e-6 && {
              part: P[P.length - 1]!,
              sum: sums[i]!,
              why: why(number(sums[i]!, sums[i]! % 1 ? 1 : 0)),
              ...(gone ? { gone } : {}),
            },
        );
  };
/** These columns count things, so where every other number is a whole one this has to be. */
const things =
  (...parts: string[]): Rule =>
  (g) =>
    parts.flatMap((p) => {
      if (!g.col(p) || g.col(p)!.levels || g.col(p)!.unit) return [];
      const v = g.val(p),
        part = v.filter((x) => has(x) && Math.abs(x - Math.round(x)) > 1e-9).length;
      return part === 1 && v.filter(has).length > 2
        ? each(
            g,
            (i) =>
              has(v[i]) &&
              Math.abs(v[i]! - Math.round(v[i]!)) > 1e-9 && {
                part: p,
                why: `${subject(g, p)} has to be a whole number, as in every other row.`,
                odd: true as const,
              },
          )
        : [];
    });
const TIMED = /^(?:s|secs?|seconds?|ms|min|mins|minutes?|h|hr|hrs|hours?|days?|weeks?|wk|months?|years?|yrs?)$/i,
  TIME = /\b(?:time|duration|minutes|hours|days|weeks|months|years|age)\b/i;
/** Time counted from a start can't be below nought. */
const time: Rule = nearly((g) =>
  ["x", "time"]
    .filter(
      (p) => g.col(p) && !g.col(p)!.levels && g.col(p)!.type !== "date" && (p === "time" || TIMED.test(g.col(p)!.unit ?? "") || TIME.test(g.name(p))),
    )
    .flatMap((p) => {
      const v = g.val(p),
        below = v.filter((x) => has(x) && x < 0).length;
      return below === 1 ? each(g, (i) => has(v[i]) && v[i]! < 0 && { part: p, why: "A time can't be below nought." }) : [];
    }),
);
const DAY = 86_400_000;
/** What has already happened can't be dated after today. A list that looks ahead is let be. */
const past =
  (
    part: string,
    of: (g: Graph) => "day" | "year" | null,
    why: string,
    /** The file says that this column is what was done, whatever else is dated ahead. */ sure = false,
  ): Rule =>
  (g, today) => {
    const k = of(g);
    if (!k || !g.col(part)) return [];
    const v = g.val(part),
      now = k === "day" ? today / DAY : new Date(today).getUTCFullYear() + 0.9999,
      ahead = v.filter((x) => has(x) && x > now).length;
    return (ahead === 1 || (sure && ahead)) && v.filter(has).length > 1
      ? each(g, (i) => has(v[i]) && v[i]! > now && { part, why, ...(sure ? {} : { odd: true as const }) })
      : [];
  };
const span =
  (a: string, b: string, first: string, last: string): Rule =>
  (g) => {
    if (!g.col(a) || !g.col(b)) return [];
    const A = g.val(a),
      B = g.val(b);
    return each(g, (i) => has(A[i]) && has(B[i]) && B[i]! < A[i]! && { part: b, why: `The ${last} is before the ${first}.` });
  };
const spanKind = (g: Graph) => (setting<string>(g, "kind", "") === "date" ? "day" : setting<string>(g, "kind", "") === "year" ? "year" : null),
  share = (g: Graph, p: string) => g.col(p)?.unit === "%",
  whole =
    (...parts: string[]): Rule =>
    (g) =>
      parts.filter((p) => share(g, p)).flatMap((p) => between(p, 0, 100, "A share has to be from 0 to 100%.")(g, 0));

const CIRCLE: Record<string, [string, number, number, string]> = {
  hour: ["at", 0, 24, "The time has to be from 0 to 24 hours."],
  month: ["at", 0, 12, "The month has to be from 1 to 12."],
  compass: ["at", 0, 360, "A direction has to be from 0 to 360°."],
  net: ["at", 0, 360, "A direction has to be from 0 to 360°."],
};
const CURVES: Record<string, Rule[]> = {
  roc: [
    (g) => {
      const top =
        Math.max(0, ...["fpr", "tpr"].flatMap((p) => (g.col(p) ? g.val(p).map((v) => v ?? 0) : []))) > 1.5 &&
        (share(g, "tpr") || g.val("tpr").filter((v) => has(v) && v > 1.5).length > 2)
          ? 100
          : 1;
      return ["fpr", "tpr"].flatMap((p) => between(p, 0, top, `A share has to be from 0 to ${top}${top === 100 ? "%" : ""}.`)(g, 0));
    },
  ],
  fit: [floor("x")],
  // Growth and decay are fitted through logs, which stop above nought: the whole line goes with one such reading.
  fitted: [
    (g) => {
      const fam = setting<string>(g, "fam", ""),
        off = (p: string, bad: (v: number) => boolean, why: string) =>
          each(g, (i) => has(g.val(p)[i]) && bad(g.val(p)[i]!) && { part: p, why, gone: true as const });
      return [
        ...(["exp", "arr", "power"].includes(fam)
          ? off("y", (v) => v <= 0, "This curve can't be fitted through a reading of nought or less, so it isn't drawn.")
          : []),
        ...(fam === "power" ? off("x", (v) => v <= 0, "This curve can't be fitted through a reading of nought or less, so it isn't drawn.") : []),
        ...(["rise", "sat", "sig"].includes(fam)
          ? off("x", (v) => v < 0, "This curve starts at nought, so a reading before that can't be on it.")
          : []),
      ];
    },
  ],
};
const RULES: Record<string, Rule[]> = {
  ranges: [
    order(["low", "low end"], ["high", "high end"]),
    (g) =>
      each(g, (i) => {
        const [v, a, b] = ["est", "low", "high"].map((p) => g.val(p)[i]);
        return (
          has(v) &&
          has(a) &&
          has(b) &&
          a <= b &&
          (v < a - 1e-9 || v > b + 1e-9) && { part: "est", why: `The estimate is ${v < a ? "below" : "above"} its own range.` }
        );
      }),
    (g) =>
      setting(g, "ratio", false)
        ? ["est", "low", "high"].flatMap((p) =>
            each(g, (i) => has(g.val(p)[i]) && g.val(p)[i]! <= 0 && { part: p, why: "A ratio has to be above nought." }),
          )
        : [],
    floor("n"),
    needs("est", "low", "high"),
  ],
  thirds: [
    (g) =>
      ["a", "b", "c"].flatMap((p) =>
        each(
          g,
          (i) =>
            has(g.val(p)[i]) &&
            (g.val(p)[i]! < 0
              ? { part: p, why: "A share can't be below nought, so this row isn't drawn.", gone: true as const }
              : g.val(p)[i]! > 100 + 2 && { part: p, why: "A share can't be over 100%, so this row isn't drawn.", gone: true as const }),
        ),
      ),
    adds(
      () => ["a", "b", "c"],
      100,
      2,
      (s) => `The three parts come to ${s}%, and they have to come to 100%, so this row isn't drawn.`,
      true,
    ),
    needs("a", "b", "c"),
  ],
  spans: [
    span("a0", "a1", "start", "end"),
    span("b0", "b1", "start", "end"),
    // What was planned can lie ahead. What was done can't.
    (g, t) =>
      g.col("b0")
        ? ["b0", "b1"].flatMap((p) =>
            past(p, spanKind, "This date is still to come, and the row says it has happened.", setting(g, "plan", false))(g, t),
          )
        : [],
    needs("a0"),
  ],
  stay: [time, needs("time")],
  clock: [
    (g, t) => {
      const c = CIRCLE[setting<string>(g, "kind", "")];
      return c ? between(...c)(g, t) : [];
    },
    (g, t) => (setting<string>(g, "kind", "") === "net" ? between("dip", 0, 90, "A dip has to be from 0 to 90°.")(g, t) : []),
    (g, t) => {
      if (setting<string>(g, "kind", "") !== "wheel") return floor("v", "n")(g, t);
      const lo = setting(g, "lo", NaN),
        hi = setting(g, "hi", NaN);
      return Number.isFinite(lo) && Number.isFinite(hi)
        ? between("v", lo, hi, `A score has to be from ${number(lo, 0)} to ${number(hi, 0)}.`)(g, t)
        : [];
    },
    // A reading of no wind has no direction, and is counted as calm.
    (g, t) => needs("at")(g, t).filter((c) => !g.col("v") || (g.val("v")[c.row] ?? 1) > 0),
  ],
  curve: [(g, t) => (CURVES[setting<string>(g, "kind", "")] ?? []).flatMap((r) => r(g, t)), time],
  events: [
    past("t", (g) => (g.col("t")?.type === "date" ? "day" : "year"), "This year is still to come, and the graph shows what has happened."),
    needs("t"),
  ],
  scale: [
    (g, t) => floor(...steps(g))(g, t),
    (g, t) => (setting(g, "share", false) ? [] : things(...steps(g))(g, t)),
    (g, t) =>
      steps(g).some((p) => share(g, p)) ? adds(steps, 100, 1.5, (s) => `The answers come to ${s}%, and they have to come to 100%.`)(g, t) : [],
  ],
  boxes: [
    order(["lo", "lowest"], ["q1", "lower edge of the box"], ["mid", "middle"], ["q3", "upper edge of the box"], ["hi", "highest"]),
    floor("sd", "n"),
    needs("mid"),
  ],
  band: [order(["lo", "low end"], ["mid", "middle"], ["hi", "high end"])],
  classes: [floor("n"), needs("n")],
  evens: [whole("x", "y"), floor("n")],
  volcano: [needs("x", "y")],
  skyline: [floor("x", "y"), needs("x", "y")],
  funnel: [
    (g) =>
      each(
        g,
        (i) =>
          (g.val("se")[i] ?? 1) <= 0 && { part: "se", why: "A standard error has to be more than 0, so this row isn't drawn.", gone: true as const },
      ),
    (g) =>
      setting(g, "ratio", false)
        ? each(
            g,
            (i) =>
              (g.val("est")[i] ?? 1) <= 0 && { part: "est", why: "A ratio has to be more than 0, so this row isn't drawn.", gone: true as const },
          )
        : [],
    floor("n"),
    needs("est", "se"),
  ],
  spots: [needs("x", "y")],
  round: [between("a", -180, 360, "An angle has to be from \u2212180\u00b0 to 360\u00b0."), needs("a")],
  stars: [
    (g, t) => (g.col("p") ? between("p", 0, 100, "A chance has to be from 0 to 1, or to 100%.")(g, t) : []),
    (g, t) => (setting(g, "heat", false) ? floor("c")(g, t) : []),
    needs("c", "v"),
  ],
  // Put on each speaker's own scale, a resonance has no unit and half of them are below nought.
  vowels: [(g, t) => (setting(g, "u", "Hz") ? floor("f1", "f2")(g, t) : []), needs("f1", "f2")],
  quarters: [
    (g, t) =>
      setting(g, "rated", false)
        ? (["x", "y"] as const).flatMap((p) => {
            const r = setting<number[]>(g, `${p}r`, []);
            return r.length === 2
              ? between(p, r[0]!, r[1]!, `${subject(g, p)} has to be from ${number(r[0]!, 0)} to ${number(r[1]!, 0)}.`)(g, t)
              : [];
          })
        : [],
    needs("x", "y"),
  ],
  pyramid: [floor("a", "b", "a0", "b0"), whole("a", "b")],
  control: [
    (g) => {
      const k = setting<string>(g, "kind", "");
      if (k !== "p" && k !== "u") return [];
      return each(g, (i) => {
        const n = g.val("n")[i],
          v = g.val("v")[i];
        return has(n) && n <= 0
          ? { part: "n", why: "There has to be at least one to take a share of, so this row isn't drawn.", gone: true as const }
          : k === "p" && has(n) && has(v) && v > n && { part: "v", why: `There are more ${called(g, "v")} than were checked.` };
      });
    },
    (g, t) => (["c", "p", "u"].includes(setting<string>(g, "kind", "")) ? floor("v")(g, t) : []),
    needs("v"),
  ],
  prices: [
    order(["l", "low"], ["h", "high"]),
    order(["l", "low"], ["o", "opening price"], ["h", "high"]),
    order(["l", "low"], ["c", "closing price"], ["h", "high"]),
    // Oil was sold for less than nothing in April 2020.
    nearly(floor("v", "o", "h", "l", "c")),
    needs("o", "h", "l", "c"),
  ],
  net: [
    nearly(floor("n")),
    (g) =>
      g.col("n")
        ? each(
            g,
            (i) =>
              g.val("n")[i] === 0 && {
                part: "n",
                why: "A link needs a number above nought. To take the link away, remove its row.",
                gone: true as const,
              },
          )
        : [],
  ],
  ranked: [
    nearly(floor("n")),
    (g) =>
      g.col("n")
        ? each(
            g,
            (i) =>
              g.val("n")[i] === 0 && {
                part: "n",
                why: "A row counted at nought has nothing to draw. To leave it out, remove the row.",
                gone: true as const,
              },
          )
        : [],
    (g, t) => {
      const of = setting(g, "of", 0) as unknown;
      return typeof of === "number" && of > 0 ? between("n", -Infinity, of, `This is more than the ${number(of, 0)} there are in all.`)(g, t) : [];
    },
  ],
  grid: [
    // A grid of counts, of marks out of something or of correlations: each has numbers it can't hold, and a grid of plain values holds any.
    (g, t) => {
      const k = setting<string>(g, "kind", "count");
      return k === "link" && !setting(g, "both", false)
        ? between("n", -1, 1, "A correlation has to be from \u22121 to 1.")(g, t)
        : k === "value"
          ? /\b(?:change|rise|fall|growth|difference|gain|loss)\b/i.test(`${g.name("n")} ${g.r.names.scale ?? ""}`)
            ? []
            : whole("n")(g, t)
          : [...floor("n")(g, t), ...things("n")(g, t)];
    },
  ],
  sift: [floor("n"), things("n"), needs("n")],
  tree: [floor("h")],
  places: [
    nearly(floor("n")),
    floor("people"),
    (g) =>
      g.col("people") ? each(g, (i) => g.val("people")[i] === 0 && { part: "people", why: "There has to be somebody to share it between." }) : [],
    needs("x", "y"),
  ],
  path: [
    order(["low", "low end"], ["high", "high end"]),
    (g) =>
      g.col("low")
        ? each(g, (i) => {
            const [v, a, b] = ["est", "low", "high"].map((p) => g.val(p)[i]);
            return (
              has(v) &&
              has(a) &&
              has(b) &&
              a <= b &&
              (v < a - 1e-9 || v > b + 1e-9) && { part: "est", why: `The estimate is ${v < a ? "below" : "above"} its own range.` }
            );
          })
        : [],
    (g, t) => (g.col("p") ? between("p", 0, 1, "A p value has to be from 0 to 1.")(g, t) : []),
  ],
  placed: [needs("x", "y")],
  field: [time, needs("x", "y")],
  panels: [time, needs("y")],
  piles: [needs("v")],
  orbit: [needs("x", "y")],
  agree: [needs("was", "now")],
  asked: [
    (g) => {
      if (setting<string>(g, "shape", "") !== "shares") return [];
      const pct = setting(g, "pct", false);
      return each(g, (i) => {
        const v = g.val("v")[i],
          of = g.val("of")[i];
        if (!pct && has(of) && of <= 0)
          return { part: "of", why: "There has to be at least one to take a share of, so this row isn't drawn.", gone: true as const };
        if (!has(v)) return null;
        if (v < 0) return { part: "v", why: "A share can't be below nought." };
        if (pct) return v > 100 && { part: "v", why: "A share can't be over 100%." };
        return has(of) && v > of && { part: "v", why: `This is more than the ${number(of)} it is a share of.` };
      });
    },
    (g) =>
      setting<string>(g, "shape", "") === "whole"
        ? each(g, (i) => has(g.val("v")[i]) && g.val("v")[i]! < 0 && { part: "v", why: "A part of a whole can't be below nought." })
        : [],
    (g) =>
      /^log/.test(setting(g, "log", ""))
        ? each(
            g,
            (i) =>
              has(g.val("v")[i]) && g.val("v")[i]! <= 0 && { part: "v", why: "This scale goes up in tens, and nought or less has no place on it." },
          )
        : [],
  ],
  build: [
    (g, t) => (g.col("a") && g.col("x") ? floor("x")(g, t) : []),
    // Which way a line goes is a sign and nothing else: a 2 there would count the line twice.
    (g) =>
      g.col("way")
        ? each(g, (i) => {
            const w = g.val("way")[i];
            return has(w) && Math.abs(w) !== 1 && { part: "way", why: "This has to be 1 for a line that adds, or \u22121 for one that takes away." };
          })
        : [],
  ],
};
function steps(g: Graph): string[] {
  return setting<string[]>(g, "steps", []).map((_, k) => `s${k + 1}`);
}

export function cant(g: Graph, today = Date.now()): Cant[] {
  const c = g.col("name"),
    seen = new Set<string>(),
    // "Free first month" is what 77 members joined on and names no row of theirs.
    once = (k: number | null | undefined) => has(k) && c!.v!.filter((x) => x === k).length === 1;
  return (RULES[g.r.form] ?? [])
    .flatMap((r) => r(g, today))
    .filter((x) => !seen.has(`${x.row}|${x.why}`) && seen.add(`${x.row}|${x.why}`))
    .map((x) => ({ ...x, name: (c?.levels ? (once(c.v?.[x.row]) ? c.levels[c.v![x.row]!] : "") : c?.say?.[x.row]) ?? "" }));
}
/** What an edit has brought in that the graph didn't have before. Rows are told apart by what is in them, so one that has only moved up isn't new. */
export function newly(was: Graph, now: Graph, today = Date.now()): Cant[] {
  const old = new Map<string, number>(),
    id = (c: Cant) => `${c.name}|${c.why}`;
  for (const c of cant(was, today)) old.set(id(c), (old.get(id(c)) ?? 0) + 1);
  const found = cant(now, today).filter((c) => {
    const n = old.get(id(c)) ?? 0;
    old.set(id(c), n - 1);
    return n < 1;
  });
  // A cell that has been emptied takes something out of every picture, whatever the form makes of a gap.
  const names = now.col("name"),
    gaps = (g: Graph, c: string) => g.val(c).filter((v) => !has(v)).length,
    blank = (now.data?.cols ?? [])
      .filter((c) => c.v && !c.levels && was.col(c.name) && gaps(now, c.name) > gaps(was, c.name))
      .flatMap((c) =>
        now.val(c.name).flatMap((v, row): Cant[] =>
          has(v) || (was.n === now.n && !has(was.val(c.name)[row])) || found.some((f) => f.row === row && f.gone)
            ? []
            : [
                {
                  row,
                  part: c.name,
                  name: (names?.levels && names.v?.filter((x) => x === names.v?.[row]).length === 1 ? names.levels[names.v?.[row] ?? -1] : "") ?? "",
                  why: `There is no number under ${called(now, c.name)}, so what it gave isn't drawn.`,
                },
              ],
        ),
      );
  return [...found, ...(was.n === now.n ? blank : [])];
}
/** The same as one paragraph: "Final year: The low end is above the high end." */
export const saidCant = (l: readonly Cant[]): string[] => {
  const by = new Map<string, Cant[]>();
  for (const c of l) by.set(c.why, [...(by.get(c.why) ?? []), c]);
  return [...by].map(([why, C]) => {
    const n = [...new Set(C.map((c) => c.name || `Row ${c.row + 1}`))];
    return n.length > 3 ? `${list(n.slice(0, 2))} and ${n.length - 2} more: ${why}` : `${list(n)}: ${why}`;
  });
};
