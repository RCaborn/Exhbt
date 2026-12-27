import { find, limits, normalAt, shared, FEWEST, type Pair } from "./agree-read";
import {
  answers,
  beside,
  cap,
  dark,
  EDGE,
  fine,
  finish,
  fitRows,
  footAxis,
  groups,
  inside,
  low,
  made,
  mean,
  number,
  plainDp,
  plural,
  r1,
  say,
  scale,
  set,
  short,
  squash,
  ticks,
  tickSize,
  titleOf,
  under,
  word,
  BIG,
  LEAD,
} from "./kit";
import { fitLine } from "../num";
import type { Line } from "@/components/graphs/draw/scene";
import type { Form, Graph, Made, Material, Offer, Scene, Shade, Table, Told, Vouched } from "./types";

/**
 * Two ways of measuring the same thing. A line for each case runs from "the same" to how much higher the second read, and stands where the average of the two is, so
 * a gap that grows with the size of the thing shows. The average gap and the two limits that hold 19 in 20 of them are worked out from the rows. For a model
 * the cases stand along what it said. How strongly the two go together is never drawn: people who bend further score higher on both, and that isn't agreeing.
 *
 * On the recipe: `set.a` and `set.b` are the two in a sentence, `set.kind`, and `set.far` how far apart is too far where the write-up says.
 */
type Case = { i: number; name: string; a: number; b: number; /** How much higher the second read. */ d: number; at: number };
const kind = (g: Graph) => set<string>(g, "kind", "two"),
  unitOf = (g: Graph) => g.col("now")?.unit,
  far = (g: Graph) => set(g, "far", 0),
  A = (g: Graph) => set(g, "a", low(g.name("was"))),
  B = (g: Graph) => set(g, "b", low(g.name("now")));
const CASES = new WeakMap<Graph, Case[]>(),
  casesOf = (g: Graph): Case[] => {
    const had = CASES.get(g);
    if (had) return had;
    const C = readCases(g);
    CASES.set(g, C);
    return C;
  };
function readCases(g: Graph): Case[] {
  const a = g.val("was"),
    b = g.val("now"),
    along = kind(g) === "model";
  return a.flatMap((v, i) => {
    const w = b[i];
    return v === null || w === null || w === undefined
      ? []
      : [
          {
            i,
            name: word(g, "name", i) || `${cap(g.r.names.row ?? "row")} ${i + 1}`,
            a: v,
            b: w,
            d: w - v,
            at: along ? w : kind(g) === "normal" ? v : (v + w) / 2,
          },
        ];
  });
}
const band = (g: Graph) => limits(casesOf(g).map((c) => c.d)),
  mood = (g: Graph): [string, string] =>
    kind(g) === "model" ? ["too high", "too low"] : kind(g) === "normal" ? ["higher than normal", "lower than normal"] : ["higher", "lower"];
/** Decimals enough for the limits to be read to a twentieth of what lies between them, and one more than the file has at most. */
const dpOf = (g: Graph): number => {
  const own = Math.max(g.col("was")?.dp ?? 0, g.col("now")?.dp ?? 0) - (kind(g) === "normal" ? 1 : 0),
    L = band(g),
    w = L.hi - L.lo;
  let d = 0;
  while (d < own + 1 && w < 20 * 10 ** -d) d++;
  return d;
};
const signed = (g: Graph, v: number, dp = dpOf(g)): string => {
    const t = say(v, dp, unitOf(g));
    return v > 0 && /[1-9]/.test(t) ? `+${t}` : t;
  },
  size = (g: Graph, v: number, dp = dpOf(g)): string => say(Math.abs(v), dp, unitOf(g));
const verb = (g: Graph): string =>
  kind(g) === "model" || kind(g) === "normal" ? "was" : kind(g) === "raters" ? (unitOf(g) ? "measured" : "scored") : "read";
/** The limit as the write-up has it: 5°, whatever the readings are kept to. */
const farOf = (g: Graph): string => size(g, far(g), (String(far(g)).split(".")[1] ?? "").length);
const beyond = (g: Graph, C = casesOf(g)): Case[] => C.filter((c) => Math.abs(c.d) > far(g) + 1e-9),
  out95 = (g: Graph, C = casesOf(g)): Case[] => {
    const L = band(g),
      Q = kind(g) === "normal" ? linesOf(g) : null;
    return C.filter((c) => (Q ? Math.abs(c.d) > Q.half(c.at) : c.d < L.lo || c.d > L.hi));
  };

/** "2.5° higher than the goniometer", "£40 too high". */
const gapSaid = (g: Graph, v: number, dp = dpOf(g), than = true): string =>
  `${size(g, v, dp)} ${mood(g)[v > 0 ? 0 : 1]}${than && !["model", "normal"].includes(kind(g)) ? ` than ${A(g)}` : ""}`;

/* ---------------- what the title is about ---------------- */

const UP =
    /\b(?:higher|over|above|more|longer|heavier|faster|warmer|hotter|bigger|larger|greater|generous\w*|kinder|ahead|over-?(?:read|estimat|stat|predict|scor|mark)\w*|too (?:high|wide|long|heavy|much)|high)\b/i,
  DOWN =
    /\b(?:lower|under|below|less|fewer|shorter|lighter|slower|cooler|colder|smaller|stricter|harsher|behind|under-?(?:read|estimat|stat|predict|scor|mark)\w*|too (?:low|small|short|light)|low)\b/i;
const GROWS =
    /\b(?:grew|grows?|growing|widen\w*|wider|worse|further|the \w+er (?:the|a|an|people|they|it)\b|(?:for|at|in|among) (?:the )?(?:\w+er|\w+est|cheap|dear|large|big|small|high|low|fast|slow|heavy|light|old|young|long|short|tall|top|bottom|hot|cold|bright|dark|deep|shallow|\w+y)\b)/i,
  WIDER = /\b(?:grew|grows?|widen\w*|wider|worse|scatter\w*|fan\w*|less (?:sure|accurate|reliable)|spread)\b/i;
/** A title about the low end of the scale: "too high for cheap flats". */
const LOW_END =
  /\b(?:cheap\w*|small\w*|low(?:er|est)? \w+s\b|slow\w*|light\w*|young\w*|short\w*|shallow\w*|quiet\w*|weak\w*|bottom|at (?:the )?low\w*)\b/i;
/** A number a title gives as a limit says nothing about which way: "more than 5 marks apart". */
const bare = (t: string): string =>
    t.replace(/\b(?:more than|over|under|less than|within|up to|by|as much as) (?=[\d£$€])/gi, (w) => "x".repeat(w.length - 1) + " "),
  wayIn = (t: string): RegExpExecArray | null => UP.exec(bare(t)) ?? DOWN.exec(bare(t));
type Point = "up" | "down" | "far" | "named" | "all";
/** One thing is dark. "How much higher" is the average and the side it lies on; "too far apart" is the cases beyond the line. */
function pointOf(g: Graph): Point {
  const t = titleOf(g),
    L = band(g),
    f = far(g);
  if (kind(g) === "normal") return "far";
  if (
    f &&
    (/\b(?:apart|swap\w*|interchang\w*|replac\w*|too far|trust|rely|agree\w*|disagree\w*|differ\w*|within|beyond|out)\b/i.test(t) ||
      (beyond(g).length > 0 && new RegExp(`\\b${beyond(g).length} (?:of|out of|in)\\b`).test(t)))
  )
    return "far";
  if (dark(g).some((i) => word(g, "name", i) && t.toLowerCase().includes(word(g, "name", i).toLowerCase()))) return "named";
  const way = wayIn(t);
  if (Math.abs(L.mid) > L.sd * 0.3) return way || Math.abs(L.mid) > L.sd * 0.5 ? (L.mid > 0 ? "up" : "down") : "all";
  return way ? (UP.test(way[0]) ? "up" : "down") : "all";
}
const shadeOf = (g: Graph): ((c: Case) => Exclude<Shade, "ink">) => {
  const p = pointOf(g),
    hot = dark(g);
  if (kind(g) === "normal") {
    const Q = linesOf(g);
    return (c) => (hot.includes(c.i) || Math.abs(c.d) > Q.half(c.at) ? "strong" : "soft");
  }
  return (c) =>
    hot.includes(c.i) || (p === "far" && Math.abs(c.d) > far(g) + 1e-9)
      ? "strong"
      : (p === "up" && c.d <= 0) || (p === "down" && c.d >= 0)
        ? "quiet"
        : "soft";
};
/** The average gap and how far either side of it 19 in 20 fall, at each place along the picture. Level lines, unless the title says that the gap or its spread changes and it does, or the gap changes so much that one average would mislead. */
type Lines = { mid: (x: number) => number; half: (x: number) => number; tilt: boolean; fan: boolean };
const LINES = new WeakMap<Graph, Lines>();
/** How far a reading strays by chance alone when the spread is normal: little in the middle, and more towards either end, where there are few. */
function normalLines(g: Graph): Lines {
  const C = casesOf(g),
    n = Math.max(1, C.length),
    L = limits(C.map((c) => c.b)),
    s = L.sd || 1,
    phi = (z: number) => Math.exp((-z * z) / 2) / Math.sqrt(2 * Math.PI),
    top = Math.abs(normalAt(0.5 / n)),
    P = (z: number): number => {
      let a = 0,
        b = 1;
      for (let k = 0; k < 40; k++) {
        const p = (a + b) / 2;
        if (normalAt(p) < z) a = p;
        else b = p;
      }
      return (a + b) / 2;
    };
  return {
    mid: () => 0,
    half: (x) => {
      const z = Math.max(-top, Math.min(top, (x - L.mid) / s)),
        p = P(z);
      return ((1.96 * s) / phi(z)) * Math.sqrt((p * (1 - p)) / n);
    },
    tilt: false,
    fan: true,
  };
}
function linesOf(g: Graph): Lines {
  const had = LINES.get(g);
  if (had) return had;
  if (kind(g) === "normal") {
    const out = normalLines(g);
    LINES.set(g, out);
    return out;
  }
  const C = casesOf(g),
    t = titleOf(g),
    q = fitLine(
      C.map((c) => c.at),
      C.map((c) => c.d),
    ),
    r = Math.abs(q?.r ?? 0),
    L = band(g),
    tilt = !!q && C.length > 9 && !/\baverage\b/i.test(t) && (r >= 0.6 || (r >= 0.3 && GROWS.test(t))),
    mid = tilt ? (x: number) => q!.start + q!.slope * x : () => L.mid;
  const off = C.map((c) => Math.abs(c.d - mid(c.at))),
    w = fitLine(
      C.map((c) => c.at),
      off,
    ),
    fan = !!w && C.length > 19 && w.r >= 0.25 && WIDER.test(t),
    flat = 1.96 * (tilt ? limits(C.map((c) => c.d - mid(c.at))).sd : L.sd),
    out: Lines = {
      mid,
      half: fan
        ? (x: number) =>
            Math.max(0, 1.96 * 1.2533 * (w!.start + w!.slope * x)) /* a normal spread's average distance is its standard deviation over 1.2533 */
        : () => flat,
      tilt,
      fan,
    };
  LINES.set(g, out);
  return out;
}

/* ---------------- from the files ---------------- */

const who = (t: Table): string => (/^(?:row|name|id|no|number)$/i.test(t.rowName) ? "case" : low(t.rowName));
const cut = (s: string, n: number) => s.split(" ").slice(0, n).join(" ");
function offers(t: Table, m: Material): Offer[] {
  return find(t, m).map((p) => ({
    form: "agree" as const,
    table: t.id,
    parts: p.parts,
    set: { kind: p.kind, ...(p.far ? { far: p.far } : {}) },
    says:
      p.kind === "normal"
        ? `how far each ${cut(low(p.b), 4)} strays from where a normal spread puts it`
        : `how much higher ${cut(low(p.b), 3)} ${p.kind === "raters" ? "scored" : p.kind === "model" ? "came" : "read"} than ${cut(low(p.a), 3)}, for each ${cut(who(t), 2)}`,
  }));
}
/** "The app minus the goniometer" names how far apart the two are: that is how far up a line reaches, and never where it stands along the bottom. */
const apartSaid = /\b(?:minus|differences?|gaps?|apart|bias|agreements?|errors?|less the)\b/i;
/** What the two are readings of, in the write-up's own words, where neither heading says: the thing whose average it gives as the average of either. */
function measuredIn(p: Pair, m: Material): string {
  const both = p.A.flatMap((v, i) => (v !== null && p.B[i] !== null ? [i] : [])),
    V = [p.A, p.B, both.map((i) => p.A[i]!), both.map((i) => p.B[i]!)].map((l) => l.filter((v): v is number => v !== null)).filter((l) => l.length),
    mid = V.flatMap((l) => {
      const q = [...l].sort((a, b) => a - b),
        h = q.length >> 1;
      return [mean(l), q.length % 2 ? q[h]! : (q[h - 1]! + q[h]!) / 2];
    });
  for (const s of m.sentences)
    for (const [, said, num] of s.text.matchAll(
      /\b(?:mean|average|median)\s+((?:[a-z][a-z-]*\s+){1,4}?)(?:was|were|of|came to|is)\s+[\u00a3$\u20ac]?(\d[\d,]*(?:\.\d+)?)/gi,
    )) {
      const dp = num!.split(".")[1]?.length ?? 0,
        v = Number(num!.replace(/,/g, ""));
      if (!apartSaid.test(said!) && mid.some((x) => Math.abs(x - v) <= 0.5 * 10 ** -dp + 1e-9))
        return squash(said!.replace(/^(?:the|a|an)\s+/i, "").replace(/\s+(?:score|reading|value)s?\s*$/i, ""));
    }
  return "";
}
function build(p: Pair, told: Told, t: Table, m: Material): Made {
  const unit = p.unit,
    rows = p.A.map((_, i) => i).filter((i) => p.A[i] !== null || p.B[i] !== null),
    one = rows.filter((i) => p.A[i] === null || p.B[i] === null),
    what =
      [
        apartSaid.test(told.measure ?? "") ? "" : squash(told.measure ?? ""),
        cap(p.kind === "normal" ? p.b : shared(t, p)),
        cap(measuredIn(p, m)),
      ].find(Boolean) ?? "Reading",
    row = told.rowIs && !/^(?:row|id)$/i.test(told.rowIs) ? low(told.rowIs) : who(t),
    names = p.names.some(Boolean) ? rows.map((i) => p.names[i] ?? null) : null;
  const data = {
    rows: rows.length,
    cols: [
      ...(names ? [groups("name", names)] : []),
      made(
        "was",
        rows.map((i) => p.A[i]!),
        p.dp,
        unit,
      ),
      made(
        "now",
        rows.map((i) => p.B[i]!),
        p.dp,
        unit,
      ),
    ],
  };
  const notes = [
    ...(one.length
      ? [
          `${one.length === 1 ? `${names ? (p.names[one[0]!] ?? "One") : "One"} has` : `${number(one.length)} have`} a reading from only one of the two, so there is no line for ${one.length === 1 ? "it" : "them"}.`,
        ]
      : []),
  ];
  return finish(
    agree,
    {
      t,
      data,
      y: ["now"],
      names: {
        ...(names ? { name: cap(row) } : {}),
        was: p.a,
        now: p.b,
        what,
        row,
        rows: told.rowsAre && low(told.rowsAre) !== `${row}s` ? low(told.rowsAre) : plural(row, 2),
      },
      set: { kind: p.kind, a: p.theA, b: p.theB, ...(p.far ? { far: p.far, farSaid: p.farSaid ?? "" } : {}) },
      notes,
    },
    told,
    m.wrote ?? m.text,
  );
}

/** What a picture of a normal spread can vouch for. */
function strayed(g: Graph): Vouched[] {
  const C = casesOf(g),
    n = C.length,
    out = out95(g, C).length,
    L = limits(C.map((c) => c.b)),
    dp = dpOf(g),
    unit = unitOf(g),
    rows = g.r.names.rows ?? "readings",
    own = Math.max(0, (g.col("now")?.dp ?? 1) - 1),
    D = [...C].sort((a, b) => Math.abs(b.d) - Math.abs(a.d))[0];
  return [
    { key: "out", value: out, dp: 0, of: n, says: `${rows} stray outside a normal spread` },
    { key: "in", value: n - out, dp: 0, of: n, says: `${rows} inside follow close to a normal spread` },
    { key: "n", value: n, dp: 0, says: `${rows} in all` },
    { key: "avg", value: L.mid, dp, unit, says: "average mean" },
    { key: "sd", value: L.sd, dp, unit, says: "standard deviation spread" },
    ...(D
      ? [
          { key: "top", value: D.d, dp: own, unit, says: "furthest from normal higher lower stray" },
          { key: "most", value: Math.max(...C.map((c) => c.b)), dp: own, unit, says: "longest highest most up to" },
          { key: "least", value: Math.min(...C.map((c) => c.b)), dp: own, unit, says: "shortest lowest least" },
        ]
      : []),
  ];
}

/* ---------------- how many words there is room for ---------------- */

const LIMIT = 39,
  HOW = 5,
  words = (ts: readonly string[]): number =>
    ts.reduce(
      (n, t) =>
        n +
        t
          .replace(/(\d) [^\s\d]{1,7}$/, "$1")
          .split(/\s+/)
          .filter((w) => /[a-z]/i.test(w) && !/^[A-Z]{1,2}\d{1,3}$/.test(w)).length,
      0,
    );
type Said = {
  up: string;
  down: string;
  mid: string;
  hold: string[];
  axis: string;
  note: string;
  each: string;
  /** How many are too far out, and by how much. */ far: [string, string] | null;
};
const noteOf = (g: Graph): { i: number; text: string } | null => {
  const on = g.r.noteOn?.toLowerCase(),
    i = Array.from({ length: g.n }, (_, k) => k).find((k) => on && word(g, "name", k).toLowerCase() === on);
  return i === undefined || !g.r.note ? null : { i, text: g.words(g.r.note) };
};
/** What the two are readings of, without its unit: the place along the picture is that thing itself. */
const alongOf = (g: Graph): string => g.name("what").replace(/,[^,]*$|\s*\([^)]*\)$/, "");
/** Where the lines aren't level, the numbers beside them are those at the right-hand end: "at 180 bpm". */
const endOf = (g: Graph): string | null => {
  const q = linesOf(g),
    C = casesOf(g);
  if (kind(g) === "normal") return "stray outside";
  if ((!q.tilt && !q.fan) || !C.length) return null;
  const m = Math.max(...C.map((c) => c.at));
  return `at ${say(m, plainDp([m], g.col("now")?.dp ?? 0), unitOf(g))}`;
};
function saidOn(g: Graph, tight = g.brief): Said {
  const b = B(g),
    v = verb(g),
    C = casesOf(g),
    row = g.r.names.row ?? "case",
    k = beyond(g).length,
    note = noteOf(g)?.text ?? "",
    what = alongOf(g),
    none = !what || what === "Reading",
    bare1 = b.replace(/^the /, ""),
    two =
      kind(g) === "normal"
        ? `${what} (in a normal spread)`
        : kind(g) === "model"
          ? `${what} (as ${B(g)} had it)`
          : none
            ? "Average of the two readings"
            : `${what} (average of the two)`,
    by = kind(g) === "normal" || kind(g) === "model" ? what : none ? two : `${what}, average of both`,
    f = farOf(g),
    past = set<string>(g, "farSaid", "") === "what is allowed" ? `beyond the ${f} allowed` : `beyond ${f}`,
    over: [string, string] | null = far(g) ? [`${k} of ${C.length}`, `more than ${f} out`] : null,
    less: [string, string] | null = over && [over[0], past];
  const [up, down] = mood(g),
    way = band(g).mid < 0 ? "lower" : "higher",
    told =
      kind(g) === "normal"
        ? "how far from where a normal spread would put it"
        : kind(g) === "model"
          ? `how far out ${b} was`
          : `how much ${way} ${b} ${v}`,
    each = [
      `${number(C.length)} ${g.r.names.rows ?? "cases"}, one line each: ${told}${kind(g) === "model" || kind(g) === "normal" ? "" : ` than ${A(g)}`}.`,
      kind(g) === "model" || kind(g) === "normal" ? `One line each: ${told}.` : `One line for each ${row}: ${told}.`,
      kind(g) === "normal"
        ? "Each line is how far from normal."
        : kind(g) === "model"
          ? `Each line is ${told}.`
          : `Each line is one ${row}: ${told}.`,
      `One line per ${row}.`,
    ];
  const plain = kind(g) === "two" || kind(g) === "raters";
  const make = (n: number, long: boolean | "short", hold: string[], axis: string, nt: string, o: [string, string] | null): Said => ({
    up: `\u2191 ${long ? `${long === "short" ? bare1 : b} ${v} ` : ""}${up}`,
    down: `\u2193 ${long === true ? `${b} ${v} ` : ""}${down}`,
    mid: endOf(g) ?? "on average",
    hold,
    axis,
    note: nt,
    each: each[n]!,
    far: o,
  });
  const norm = kind(g) === "normal",
    h1 = norm ? ["19 in 20 would", "stay inside"] : ["19 in 20", "fall between"],
    rungs = [
      make(0, true, h1, two, note, over),
      make(1, true, h1, what, note, over),
      make(1, false, h1, plain ? by : what, note, less),
      ...(plain ? [make(3, "short", h1, by, note, less), ...(note ? [make(3, "short", h1, by, "", less)] : [])] : []),
      make(2, false, h1, what, note, less),
      ...(note ? [make(2, false, h1, what, "", less)] : []),
      // The bottom scale keeps its name to the last: 20\u00b0 to 50\u00b0 of what is no less to be told than how many lie beyond a line.
      ...(plain ? [make(3, "short", h1, what, "", less), make(3, "short", h1, what, "", null)] : []),
      make(2, false, h1, what, "", null),
      make(3, false, h1, what, "", null),
    ];
  if (!tight) return rungs[0]!;
  const own = HOW + words([titleOf(g)]);
  return (
    rungs.slice(1).find((q) => own + words([q.up, q.down, q.mid, ...q.hold, q.axis, q.note, q.each, ...(q.far ?? [])]) <= LIMIT) ?? rungs.at(-1)!
  );
}

/* ---------------- drawing ---------------- */

/** Two cases with the same pair of numbers stand beside each other, and neither hides the other. */
function placed(C: Case[], x: (v: number) => number, y: (v: number) => number, step: number, lo: number, hi: number): [number, number][] {
  const at = new Map<string, number[]>();
  C.forEach((c, k) => {
    const q = `${r1(x(c.at))},${r1(y(c.d))}`;
    at.set(q, [...(at.get(q) ?? []), k]);
  });
  const out: [number, number][] = [];
  for (const l of at.values()) {
    const px = x(C[l[0]!]!.at),
      wide = Math.min(step, (hi - lo) / Math.max(1, l.length)),
      from = Math.max(lo, Math.min(hi - wide * (l.length - 1), px - (wide * (l.length - 1)) / 2));
    l.forEach((k, j) => {
      out[k] = [from + wide * j, y(C[k]!.d)];
    });
  }
  return out;
}
/** From the lowest to the highest that has to be on the picture. What is allowed is on it where the readings come near it. */
function reach(g: Graph, C: Case[]): [number, number] {
  const q = linesOf(g),
    D = C.flatMap((c) => [c.d, q.mid(c.at) + q.half(c.at), q.mid(c.at) - q.half(c.at)]),
    f = far(g),
    p = pointOf(g),
    lo = Math.min(0, ...D),
    hi = Math.max(0, ...D),
    w = hi - lo;
  return [f && lo > -f && (p === "far" || lo < -f * 0.6) && f - -lo < w * 0.3 ? -f : lo, f && hi < f && f - hi < w * 0.3 ? f : hi];
}
/** The lines from "the same", their ends, the average and the limits: a page and a tile alike. */
function field(
  s: Scene,
  g: Graph,
  C: Case[],
  x: (v: number) => number,
  y: (v: number) => number,
  left: number,
  right: number,
  end: number,
  rad: number,
  tolerated = false,
): [number, number][] {
  const on = shadeOf(g),
    hot = dark(g),
    P = placed(C, x, y, rad * 2 + 0.6, left + rad, right - rad),
    few = C.length <= 160,
    q = linesOf(g),
    z = y(0),
    w = C.length <= 60 ? 1.5 : 1,
    f = far(g),
    p = pointOf(g);
  for (const shade of ["quiet", "soft", "strong"] as const) {
    const l = C.flatMap((c, k) => (on(c) === shade ? [k] : []));
    if (!l.length) continue;
    const layer = shade === "strong" ? ("finding" as const) : ("marks" as const);
    if (few)
      fine(
        s,
        layer,
        shade,
        l.map((k) => (Math.abs(P[k]![1] - z) > rad ? `M${r1(P[k]![0])} ${r1(z)}V${r1(P[k]![1])}` : "")).join(""),
        shade === "strong" ? w * 1.25 : w,
      );
    s.marks(
      layer,
      shade,
      l.map((k) => P[k]!),
      shade === "strong" ? rad * 1.15 : rad,
      { halo: true },
    );
  }
  const xs = C.map((c) => c.at),
    a = Math.min(...xs),
    b = Math.max(...xs),
    [lo, hi] = reach(g, C),
    level = !q.tilt && !q.fan,
    run = (h: 0 | 1 | -1): string => {
      const v = (at: number) => q.mid(at) + h * q.half(at);
      if (kind(g) === "normal")
        return `${Array.from({ length: 49 }, (_, k) => a + ((b - a) * k) / 48)
          .map((v1, k) => `${k ? "L" : "M"}${r1(x(v1))} ${r1(y(v(v1)))}`)
          .join("")}H${r1(end)}`;
      return level ? `M${r1(left)} ${r1(y(v(a)))}H${r1(end)}` : `M${r1(x(a))} ${r1(y(v(a)))}L${r1(x(b))} ${r1(y(v(b)))}H${r1(end)}`;
    };
  if (f && (tolerated || p === "far"))
    for (const v of [f, -f])
      if (v >= lo - 1e-9 && v <= hi + 1e-9) {
        s.line("guides", `M${r1(left)} ${r1(y(v))}H${r1(right)}`, "gx-axis gx-dots");
        s.room.line([left, y(v)], [right, y(v)], 1);
      }
  for (const h of [1, -1] as const) s.line("guides", run(h), "gx-axis gx-guide");
  if (s.words && kind(g) !== "normal")
    for (const h of [1, 0, -1]) s.room.line([level ? left : x(a), y(q.mid(a) + h * q.half(a))], [right, y(q.mid(b) + h * q.half(b))], 1);
  if (end > right) s.line("guides", `M${r1(end)} ${r1(y(q.mid(b) + q.half(b)))}V${r1(y(q.mid(b) - q.half(b)))}`, "gx-axis");
  s.line("ground", `M${r1(left)} ${r1(z)}H${r1(right)}`, "gx-axis");
  if (kind(g) === "normal") {
    if (!C.some((c) => on(c) === "strong")) s.behind("finding", `M${r1(left)} ${r1(z)}H${r1(right)}`, "gx-run gx-s-strong");
  } else s.behind("finding", run(0), `gx-run gx-s-${p === "far" || p === "named" ? "ink" : "strong"}`);
  for (const [k] of C.entries()) {
    const [a, b] = P[k]!;
    s.room.dot(a, b, hot.includes(C[k]!.i) ? 2 : 1);
    if (few && C.length <= 80) s.room.hold({ x: a - 1, y: Math.min(z, b), w: 2, h: Math.abs(z - b) }, "mark");
  }
  return P;
}
const hits = (a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }): boolean =>
  a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
/** The name of the dark case where nothing near it is clear: over the lines of the others, and led to. If even that has no place it is said under the picture. */
function named(s: Scene, name: string, [x, y]: [number, number], box: { x: number; y: number; w: number; h: number }, rad: number): void {
  const line: Line[] = [{ text: name, weight: "b" }],
    b = s.size(line);
  let best: { x: number; y: number; c: number } | null = null;
  for (let py = box.y; py + b.h <= box.y + box.h; py += 4)
    for (let px = box.x; px + b.w <= box.x + box.w; px += 4) {
      const at = { x: px - 3, y: py - 1, w: b.w + 6, h: b.h + 2 },
        dx = Math.max(px - x, x - px - b.w, 0),
        dy = Math.max(py - y, y - py - b.h, 0),
        far = Math.hypot(dx, dy);
      if (far < rad + 4 || far > 150 || s.room.over(at, 1e9) || s.room.held.some((h) => h.kind === "label" && hits(h, at))) continue;
      const c = far + s.room.held.reduce((a, h) => a + (h.kind !== "label" && hits(h, at) ? (h.kind === "line" ? 45 : 7) : 0), 0);
      if (!best || c < best.c) best = { x: px, y: py, c };
    }
  if (!best) {
    under(s, `The bold line is ${name}.`);
    return;
  }
  const ex = Math.max(best.x, Math.min(best.x + b.w, x)),
    ey = best.y > y ? best.y - 1 : best.y + b.h + 1,
    d = Math.hypot(ex - x, ey - y);
  if (d > rad + 8) s.line("finding", `M${r1(x + ((ex - x) * (rad + 2)) / d)} ${r1(y + ((ey - y) * (rad + 2)) / d)}L${r1(ex)} ${r1(ey)}`, "gx-lead");
  s.write("finding", line, best.x, best.y, "start", { halo: true });
}
/** How many are too far out, in words that stand on the dotted line at the first clear place along it. */
function tolerance(
  s: Scene,
  g: Graph,
  t: [string, string],
  y: (v: number) => number,
  left: number,
  right: number,
  big: number,
  top: number,
  foot: number,
): void {
  const make: Line[][] = big
      ? [
          [{ text: t[0], size: big, weight: "f" }, { text: t[1] }],
          [{ text: t[0], size: big, weight: "f" }, ...fitRows(s, t[1], s.m(t[1], s.tag, "r") * 0.62, "r", 2).map((text) => ({ text }))],
        ]
      : [[{ text: `${t[0]} ${t[1]}` }], [{ text: t[0] }, { text: t[1] }]],
    f = far(g);
  const first = band(g).mid < 0 ? -1 : 1;
  // Words beside one dot would read as its name, so the first places tried have no dot at either end of them.
  // Beside the line where there is room, and else higher in the picture: the words say which line they are about.
  for (const most of big ? [12, 48] : [12])
    for (const [lines, clear] of [...make.map((l) => [l, 18] as const), ...make.map((l) => [l, 3] as const)]) {
      const b = s.size(lines);
      for (const sign of [first, -first])
        for (let up = most > 12 ? 12 : 0; up < most; up++)
          for (let k = 0; k < 60; k++) {
            const px = left + 4 + k * 6,
              py = sign > 0 ? y(f) - b.h - 3 - up * 6 : y(-f) + 3 + up * 6,
              box = { x: px, y: py, w: b.w, h: b.h };
            if (px + b.w > right || py < top - 2 || py + b.h > foot) break;
            if (
              s.room.over(box, 6000) ||
              !s.room.free(box, 3) ||
              !s.room.free({ x: px - clear, y: py - (clear > 3 ? 2 : 0), w: b.w + 2 * clear, h: b.h + (clear > 3 ? 4 : 0) }, 0)
            )
              continue;
            s.write(big ? "finding" : "guides", lines, px, py, "start", { halo: true });
            return;
          }
    }
  under(s, `${t[0]} are ${t[1]}.`, !big);
}
function draw(s: Scene, g: Graph): void {
  const C = casesOf(g);
  if (C.length < 2) {
    s.h = 60;
    return;
  }
  const S = saidOn(g),
    z = s.tag,
    tz = tickSize(s),
    Q = linesOf(g),
    xm = Math.max(...C.map((c) => c.at)),
    L = { lo: Q.mid(xm) - Q.half(xm), mid: Q.mid(xm), hi: Q.mid(xm) + Q.half(xm) },
    big = BIG(s),
    p = pointOf(g),
    row = z * LEAD,
    unit = unitOf(g);
  const norm = kind(g) === "normal",
    nums = norm ? ["", `${out95(g, C).length} of ${C.length}`, ""] : [L.hi, L.mid, L.lo].map((v) => signed(g, v)),
    fan = Q.fan && !norm,
    start = Q.tilt && !fan && LOW_END.test(titleOf(g)),
    lim = (text: string): Line => ({ text, weight: fan ? "f" : "b", ...(fan ? { size: big } : {}) }),
    midAt = (mz: number): Line[] => [{ text: nums[1]!, size: mz, weight: mz === z ? "b" : "f" }, { text: S.mid }],
    hold: Line[] = S.hold.map((text) => ({ text, tone: "muted" as const })),
    side = Math.max(s.size(midAt(fan ? z : big)).w, s.size(hold).w, s.size([lim(nums[0]!)]).w, s.size([lim(nums[2]!)]).w) + 16;
  const [lo, hi0] = reach(g, C),
    top = row + 12,
    tall = s.phone ? 330 : 360,
    foot = top + tall,
    hi = S.far && far(g) <= hi0 + 1e-9 ? Math.max(hi0, far(g) + (((p === "far" ? big + row : row) + 8) / tall) * (hi0 - lo)) : hi0,
    y = scale(lo - (hi - lo) * 0.03, hi + (hi - lo) * 0.03, foot, top),
    T = ticks(lo, hi, s.phone ? 5 : 6),
    dt = Math.max(0, ...T.map((q) => (String(Number(q.v.toFixed(6))).split(".")[1] ?? "").length)),
    ty = T.map((t) => ({
      v: t.v,
      text:
        Math.abs(t.v) < 1e-9
          ? kind(g) === "model"
            ? "right"
            : norm
              ? "normal"
              : "same"
          : /^[%£$€°]/.test(unit ?? "")
            ? signed(g, t.v, dt)
            : `${t.v > 0 ? "+" : ""}${number(t.v, dt)}`,
    })),
    left = Math.max(...ty.map((t) => s.m(t.text, tz, "r"))) + 10,
    right = s.w - EDGE - side,
    end = right + 6;
  const x0 = Math.min(...C.map((c) => c.at)),
    x1 = Math.max(...C.map((c) => c.at)),
    x = scale(x0, x1 > x0 ? x1 : x0 + 1, left + 10, right - 10),
    tx0 = ticks(x.back(left), x.back(right), s.phone ? 3 : 5).map((t, i, l) =>
      unit && (/^[%£$€°]/.test(unit) || i === l.length - 1) ? { v: t.v, text: say(t.v, (t.text.split(".")[1] ?? "").length, unit) } : t,
    ),
    rad = C.length <= 60 ? (s.phone ? 3.4 : 4.2) : C.length <= 200 ? 2.8 : 1.8;
  for (const t of ty) {
    s.line("ground", `M${r1(left - 5)} ${r1(y(t.v))}h5`, "gx-tick");
    s.write("ground", [{ text: t.text, size: tz, tone: "muted", tick: true }], left - 9, y(t.v) - tz * 0.62, "end");
  }
  s.write("ground", [{ text: S.up, tone: "muted" }], 0, 0);
  const P = field(s, g, C, x, y, left, right, end, rad, !!S.far);
  // A title about the low end has its number there, where the line starts.
  let there = false;
  if (start) {
    const v = Q.mid(x0),
      a = `at ${say(x0, plainDp([x0], g.col("now")?.dp ?? 0), unit)}`;
    there = !!s.callout(
      "finding",
      [[{ text: signed(g, v), size: big, weight: "f" }, { text: a }], [{ text: signed(g, v), size: big, weight: "f" }]],
      { x: x(x0), y: y(v), r: 2 },
      { x: left + 2, y: 0, w: right - left, h: foot },
      { far: 170, close: true },
    );
  }
  const mz = fan || there ? z : big,
    mid = midAt(mz);
  // The two limits and what lies between them, in the margin beside their lines; the average between them.
  const at = [y(L.hi), y(L.mid), y(L.lo)],
    mh = s.size(mid).h,
    hh = s.size(hold).h,
    tx = end + 8;
  if (nums[0]) s.write("groups>guides", [lim(nums[0]!)], tx, at[0]! - (fan ? big * 0.62 : row / 2));
  s.write("finding", mid, tx, at[1]! - mz * 0.62);
  if (nums[2]) s.write("groups>guides", [lim(nums[2]!)], tx, at[2]! - (fan ? big * 0.62 : row / 2));
  const under1 = at[1]! - mz * 0.62 + mh,
    room = at[2]! - row / 2 - under1;
  if (room > hh + 8) s.write("groups>guides", hold, tx, under1 + (room - hh) / 2);
  else s.write("groups>guides", hold, tx, at[2]! + row / 2 + 4);
  s.h = footAxis(s, x, tx0, foot + row + 2, left, right, S.axis);
  s.write("ground", [{ text: S.down, tone: "muted" }], 0, foot + 4);
  const N = noteOf(g),
    box = { x: left + 4, y: top - 4, w: right - left - 8, h: tall };
  for (const i of [...new Set([...(S.note && N ? [N.i] : []), ...dark(g)])]) {
    const k = C.findIndex((c) => c.i === i);
    if (k < 0) continue;
    const say1 = S.note && N?.i === i ? S.note : "";
    void (
      s.callout(
        "finding",
        [150, 110, 200].map((w): Line[] => [
          { text: C[k]!.name, weight: "b" },
          ...(say1 ? fitRows(s, say1, s.phone ? w * 0.75 : w, "r", 3).map((text) => ({ text })) : []),
        ]),
        { x: P[k]![0], y: P[k]![1], r: rad + 1 },
        box,
        { far: 90, only: true },
      ) ??
      s.callout("finding", [[{ text: C[k]!.name, weight: "b" }]], { x: P[k]![0], y: P[k]![1], r: rad + 1 }, box, { far: 130, close: true }) ??
      named(s, C[k]!.name, P[k]!, { ...box, w: s.w - EDGE - box.x }, rad)
    );
  }
  if (S.far) tolerance(s, g, S.far, y, left, right, p === "far" ? big : 0, top, foot);
  if (kind(g) === "two" || kind(g) === "raters") under(s, "Each line stands at the average of its two readings.", true);
  if (kind(g) === "model") under(s, `Each line stands at what ${B(g)} said.`, true);
  if (norm) {
    under(
      s,
      "A normal spread is worked out from the average and the standard deviation of these readings, and each one is set against the place its rank would have there.",
      true,
    );
    under(s, "The two curves hold 19 in 20 readings at each place when the spread is normal.", true);
  } else {
    if (Q.tilt || Q.fan)
      under(
        s,
        `The gap changes along the picture, so the lines follow it. Over all of them the average is ${signed(g, band(g).mid)}, and 19 in 20 fall between ${signed(g, band(g).lo)} and ${signed(g, band(g).hi)}.`,
        true,
      );
    under(s, `The outer lines are 1.96 standard deviations of the gaps either side of the average, worked out from the rows.`, true);
    if (out95(g, C).length) under(s, `${out95(g, C).length} of ${C.length} fall outside them.`, true);
  }
  const on = shadeOf(g);
  answers(
    s,
    agree,
    g,
    C.map((c, k) => ({ x: P[k]![0], y: P[k]![1], k: c.i, shade: on(c) })),
    [...dark(g), ...C.filter((c) => on(c) === "strong").map((c) => c.i)],
  );
}

export const agree: Form = {
  id: "agree",
  offers,
  fromFile(o, told, m) {
    const t = m.tables.find((q) => q.id === o.table),
      l = t ? find(t, m) : [],
      p = l.find((q) => q.parts.was === o.parts.was && q.parts.now === o.parts.now) ?? l[0];
    return t && p ? build(p, told, t, m) : { miss: "no such table", ask: "Which two columns are the two ways of measuring?" };
  },
  facts(g) {
    const C = casesOf(g),
      L = band(g),
      dp = dpOf(g),
      unit = unitOf(g),
      n = C.length,
      a = A(g),
      b = B(g),
      v = verb(g),
      rows = g.r.names.rows ?? "cases",
      own = Math.max(g.col("was")?.dp ?? 0, g.col("now")?.dp ?? 0),
      f = far(g),
      F: Vouched[] =
        kind(g) === "normal"
          ? strayed(g)
          : [
              {
                key: "mean",
                value: L.mid,
                dp,
                unit,
                says: `${b} ${v} ${L.mid < 0 ? "lower less under low behind" : "higher more over high wide"} on average average difference gap bias`,
              },
            ];
    if (!n || kind(g) === "normal") return F;
    const D = [...C].sort((p, q) => Math.abs(q.d) - Math.abs(p.d)),
      top = D[0]!,
      count = (key: string, k: number, says: string) => F.push({ key, value: k, dp: 0, of: n, says });
    F.push(
      { key: "low", value: L.lo, dp, unit, says: "limits of agreement lowest from as low as under lower limit" },
      { key: "high", value: L.hi, dp, unit, says: "limits of agreement highest up to as high as over upper limit out apart" },
    );
    if (f) {
      count("far", beyond(g, C).length, `${rows} differences readings more than ${farOf(g)} apart out beyond over too far outside`);
      count("near", n - beyond(g, C).length, `${rows} differences within ${farOf(g)} agreed close inside`);
      F.push({ key: "limit", value: f, dp: own, unit, says: "limit more than within allowed worth acting on" });
    }
    count("up", C.filter((c) => c.d > 0).length, `${rows} where ${b} ${v} higher over above than ${a}`);
    count("down", C.filter((c) => c.d < 0).length, `${rows} where ${b} ${v} lower under below than ${a}`);
    count("even", C.filter((c) => Math.abs(c.d) < 1e-9).length, `${rows} exactly the same matched identical agreed`);
    count("in", n - out95(g, C).length, `${rows} between the limits of agreement inside`);
    count("out", out95(g, C).length, `${rows} outside the limits of agreement`);
    F.push(
      { key: "n", value: n, dp: 0, says: `${rows} pairs in all measured both ways` },
      { key: "top", value: top.d, dp: own, unit, says: `largest widest gap difference furthest biggest worst as much as up to ${top.name}` },
      {
        key: "typical",
        value: mean(C.map((c) => Math.abs(c.d))),
        dp,
        unit,
        says: "typical usually out off by apart typically average error mean absolute",
      },
      { key: "rms", value: Math.sqrt(mean(C.map((c) => c.d ** 2))), dp, unit, says: "root mean square error rmse" },
      { key: "sd", value: L.sd, dp, unit, says: "standard deviation of the differences spread" },
      { key: "wide", value: L.hi - L.lo, dp, unit, says: "limits range wide between them span" },
    );
    const Q = linesOf(g);
    if (Q.tilt || Q.fan)
      for (const [k, x, w] of [
        ["end", Math.max(...C.map((c) => c.at)), "at the top end highest most"],
        ["start", Math.min(...C.map((c) => c.at)), "at the bottom end lowest least"],
      ] as const)
        F.push(
          { key: `${k}:mid`, value: Q.mid(x), dp, unit, says: `${w} average gap` },
          { key: `${k}:low`, value: Q.mid(x) - Q.half(x), dp, unit, says: `${w} limits lowest` },
          { key: `${k}:high`, value: Q.mid(x) + Q.half(x), dp, unit, says: `${w} limits highest` },
        );
    F.push(
      {
        key: "r",
        value:
          fitLine(
            C.map((c) => c.a),
            C.map((c) => c.b),
          )?.r ?? 0,
        dp: 2,
        says: "correlation correlated r",
      },
      { key: "meanA", value: mean(C.map((c) => c.a)), dp, unit, says: `average ${a}` },
      { key: "meanB", value: mean(C.map((c) => c.b)), dp, unit, says: `average ${b}` },
    );
    for (const c of C.filter((q) => dark(g).includes(q.i) || q.i === noteOf(g)?.i))
      F.push(
        { key: `gap:${c.name}`, value: c.d, dp: own, unit, says: `${c.name} out difference apart higher lower` },
        { key: `a:${c.name}`, value: c.a, dp: own, unit, says: `${c.name} ${a}` },
        { key: `b:${c.name}`, value: c.b, dp: own, unit, says: `${c.name} ${b}` },
      );
    return F;
  },
  draw,
  tile(s, g) {
    const C = casesOf(g),
      H = s.tall ?? s.w * 0.75,
      pad = 10;
    s.h = H;
    if (C.length < 2) return;
    const [lo, hi] = reach(g, C),
      y = scale(lo, hi, H - pad, pad),
      x0 = Math.min(...C.map((c) => c.at)),
      x1 = Math.max(...C.map((c) => c.at)),
      x = scale(x0, x1 > x0 ? x1 : x0 + 1, pad + 6, s.w - pad - 6),
      rad = C.length <= 60 ? 3.6 : C.length <= 200 ? 2.6 : 1.8,
      P = field(s, g, C, x, y, pad, s.w - pad, s.w - pad, rad),
      on = shadeOf(g);
    answers(
      s,
      agree,
      g,
      C.map((c, k) => ({ x: P[k]![0], y: P[k]![1], k: c.i, shade: on(c) })),
      dark(g),
    );
  },
  count: (g, brief) => saidOn(g, brief).each,
  speak(g) {
    if (kind(g) === "normal") {
      const C = casesOf(g),
        L = limits(C.map((c) => c.b));
      return `${number(C.length)} ${g.r.names.rows}. ${alongOf(g)}. ${out95(g, C).length} of ${C.length} stray outside what a normal spread would give. The average is ${say(L.mid, dpOf(g), unitOf(g))} and the standard deviation ${say(L.sd, dpOf(g), unitOf(g))}.`;
    }
    const C = casesOf(g),
      L = band(g),
      f = far(g),
      Q = linesOf(g),
      M = Math.max(...C.map((c) => c.at)),
      m0 = Math.min(...C.map((c) => c.at));
    return `${number(C.length)} ${g.r.names.rows}. ${alongOf(g)}. On average ${B(g)} ${verb(g)} ${gapSaid(g, L.mid)}. 19 in 20 differences fall between ${signed(g, L.lo)} and ${signed(g, L.hi)}.${f ? ` ${beyond(g, C).length} of ${C.length} are more than ${farOf(g)} out.` : ""}${C.length ? ` ${Q.tilt || Q.fan ? `${Q.tilt ? `At ${say(m0, plainDp([m0], g.col("now")?.dp ?? 0), unitOf(g))} the average is ${signed(g, Q.mid(m0))}. ` : ""}The average ${endOf(g)} is ${signed(g, Q.mid(M))} and 19 in 20 fall between ${signed(g, Q.mid(M) - Q.half(M))} and ${signed(g, Q.mid(M) + Q.half(M))}. ` : ""}The widest gap is ${signed(g, [...C].sort((a, b) => Math.abs(b.d) - Math.abs(a.d))[0]!.d, 1)}.` : ""}`;
  },
  table(g) {
    const C = casesOf(g),
      own = Math.max(g.col("was")?.dp ?? 0, g.col("now")?.dp ?? 0),
      L = band(g),
      u = unitOf(g),
      all: string[][] = C.length <= 60 ? C.map((c) => [c.name, say(c.a, own, u), say(c.b, own, u), signed(g, c.d, own)]) : [];
    if (kind(g) === "normal")
      return {
        heads: [cap(g.r.names.row ?? "case"), g.name("was"), g.name("now"), "Difference"],
        rows: [
          [`${out95(g, C).length} of ${C.length} outside a normal spread`, "19 in 20 would stay inside", "", ""],
          ...(all.length ? all : [...C.slice(0, 5), ...C.slice(-5)].map((c) => [c.name, say(c.a, own, u), say(c.b, own, u), signed(g, c.d, own)])),
        ],
      };
    return {
      heads: [cap(g.r.names.row ?? "case"), g.name("was"), g.name("now"), "Difference"],
      rows: [
        ["On average", say(mean(C.map((c) => c.a)) || 0, dpOf(g), u), say(mean(C.map((c) => c.b)) || 0, dpOf(g), u), signed(g, L.mid)],
        ["19 in 20 fall between", "", "", `${signed(g, L.lo)} and ${signed(g, L.hi)}`],
        ...(far(g) ? [[`More than ${farOf(g)} out`, "", "", `${beyond(g, C).length} of ${C.length}`]] : []),
        ...all,
      ],
    };
  },
  press(g, k) {
    const c = casesOf(g).find((q) => q.i === k)!,
      own = Math.max(g.col("was")?.dp ?? 0, g.col("now")?.dp ?? 0),
      shade = shadeOf(g)(c),
      u = unitOf(g);
    return {
      title: c.name,
      rows: [
        { shade, text: Math.abs(c.d) < 1e-9 ? "The two are the same" : `${cap(B(g))} ${verb(g)} ${gapSaid(g, c.d, own, false)}` },
        { text: `${g.name("was")} ${say(c.a, own, u)}` },
        { text: `${g.name("now")} ${say(c.b, own, u)}` },
      ],
    };
  },
  own(g) {
    if (kind(g) === "normal") {
      const C = casesOf(g),
        k = out95(g, C).length;
      return `${k} of ${C.length} ${cut(g.r.names.rows ?? "readings", 2)} stray from a normal spread`;
    }
    const L = band(g),
      C = casesOf(g),
      t = size(g, L.mid),
      a = cut(short(A(g)), 4),
      b = cut(short(B(g)), 4);
    if (!C.length) return "The two haven't been compared yet";
    return /[1-9]/.test(t)
      ? `${cap(b)} ${verb(g)} ${t} ${mood(g)[L.mid > 0 ? 0 : 1]}${kind(g) === "model" ? "" : ` than ${a}`} on average`
      : `The two came out the same on average`;
  },
  means(g, q) {
    const C = casesOf(g),
      t = q.title ?? titleOf(g),
      L = band(g),
      f = far(g);
    if (C.length < FEWEST)
      return [{ rule: "M7", what: "too few cases were measured both ways", ask: "What did each of the two ways of measuring give for every case?" }];
    if (kind(g) === "normal") {
      const k = out95(g, C).length,
        not = /\b(?:not?|never|hardly|far from|isn't|aren't|wasn't|weren't|stray\w*|broke\w*|depart\w*)\b|n't\b/i.test(t);
      if (/\bnormal(?:ly)?\b|\bbell\b/i.test(t) && !not && k > C.length * 0.12)
        return [{ rule: "M11", what: `the title says the spread is normal and ${k} of ${C.length} stray from it` }];
      if (((not && /\bnormal/i.test(t) && !/\bstray/i.test(t)) || (/\b(?:skew\w*|tails?|lopsided)\b/i.test(t) && !not)) && k <= C.length * 0.05)
        return [{ rule: "M11", what: `the title says the spread isn't normal and only ${k} of ${C.length} stray from it` }];
      return [];
    }
    if (/\bcorrelat\w+|\br\s?=|\bgo together\b/i.test(t) && !/\b(?:but|hides?|still|yet|though|apart|out|not)\b/i.test(t))
      return [{ rule: "M11", what: "the title is about how strongly the two go together and the picture shows how far apart they are" }];
    const Q = linesOf(g);
    if (/\b(?:grew|grows?|growing|widen\w*)\b/i.test(t) && !Q.tilt && !Q.fan)
      return [{ rule: "M11", what: "the title says the gap changes along the scale and it hardly does" }];
    if (
      f &&
      /\b(?:can|could|will|as good as|close enough|good enough|interchangeable|agreed?)\b/i.test(t) &&
      !/\b(?:not?|can't|cannot|couldn't|hardly|never|only|apart|out|dis\w+|too|but)\b/i.test(t) &&
      beyond(g, C).length > C.length * 0.2
    )
      return [
        { rule: "M11", what: `the title says the two agree and ${beyond(g, C).length} of ${C.length} are further apart than the write-up allows` },
      ];
    // Which of the two the title says is higher.
    const T = t.toLowerCase(),
      at = (n: string) => {
        const o = (n === B(g) ? A(g) : B(g)).toLowerCase(),
          w = n
            .toLowerCase()
            .replace(/^the /, "")
            .split(" ")
            .filter((x) => (x.length > 2 || /^[a-z\d]$/.test(x)) && !o.split(" ").includes(x)),
          k = w.flatMap((x) => {
            const m = new RegExp(`\\b${x.replace(/[^\w]/g, ".")}`).exec(T);
            return m ? [m.index] : [];
          });
        return k.length ? Math.min(...k) : -1;
      },
      ia = at(A(g)),
      ib = kind(g) === "model" && /\bmodel|predict|forecast/.test(T) ? /\bmodel|predict|forecast/.exec(T)!.index : at(B(g)),
      way = wayIn(t);
    if (way && !(UP.test(bare(t)) && DOWN.test(bare(t))) && (!Q.tilt || Math.abs(L.mid) > L.sd * 0.5)) {
      const up = UP.test(way[0]),
        sub = ib >= 0 && ib < way.index && (ia < 0 || ia > ib) ? 1 : ia >= 0 && ia < way.index && (ib < 0 || ib > ia) ? -1 : 0;
      if (
        sub &&
        !dark(g).some((i) => word(g, "name", i) && T.includes(word(g, "name", i).toLowerCase())) &&
        L.mid * sub * (up ? 1 : -1) < -Math.max(1e-9, L.sd * 0.1)
      )
        return [
          { rule: "M11", what: `the title says ${inside(sub > 0 ? B(g) : A(g))} ${verb(g)} ${up ? "higher" : "lower"} and on average it didn't` },
        ];
    }
    return [];
  },
};
