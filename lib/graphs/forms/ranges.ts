import { finished } from "./finished";
import { chance, find, tidy as spoken, type Found, type Of } from "./ranges-read";
import {
  about,
  answers,
  around,
  beside,
  cap,
  dark,
  dots,
  doubts,
  fine,
  finish,
  fitRows,
  footAxis,
  groups,
  inside,
  listCalled,
  low,
  made,
  number,
  plainScale,
  plural,
  r1,
  ratioScale,
  say,
  set,
  short,
  span,
  squash,
  titleOf,
  under,
  upright,
  word,
  EDGE,
  LEAD,
} from "./kit";
import { isUnit, normaliseUnit } from "../num";
import { LONG_UNIT, type Layer } from "@/components/graphs/draw/scene";
import type { Form, Graph, Material, Offer, Scene, Shade, Table, Told, Made } from "./types";

/**
 * Estimates with the range each could be in: odds ratios, differences, a review's studies, averages with their confidence limits. A row's line is its
 * range and its dot the estimate. A row whose range misses the line of no difference is filled, one that crosses it is open and finer, and only the
 * finding's is dark, with its number large. Up to nine rows have their names and numbers beside them. More stand close together from the highest down,
 * and the finding's is named among them. The answer of a review's studies together stands apart, under them.
 *
 * On the recipe: `set.line` is where no difference is, `set.ratio` says the numbers are times as many of `set.of`, `set.sure` is the 95 of a 95% range,
 * `set.all` that the last row is all the others together, `set.n` and `set.who` how many the model stands on ("211 students").
 */
type Est = { i: number; name: string; v: number; lo: number; hi: number; clear: boolean; all: boolean; n?: number };
const FULL = 9;

/** Every row with its three numbers, in the order of the file. */
function rowsOf(g: Graph): Est[] {
  const V = g.val("est"),
    L = g.val("low"),
    H = g.val("high"),
    M = g.col("n") ? g.val("n") : [],
    at = line(g),
    last = set(g, "all", false) ? V.length - 1 : -1;
  return V.flatMap((v, i) => {
    const lo = L[i],
      hi = H[i];
    return v === null || lo === null || lo === undefined || hi === null || hi === undefined
      ? []
      : [{ i, name: word(g, "name", i), v, lo, hi, clear: at === null || lo > at || hi < at, all: i === last, ...(M[i] ? { n: M[i]! } : {}) }];
  });
}
const line = (g: Graph): number | null => (typeof g.r.set?.line === "number" ? g.r.set.line : null),
  ratio = (g: Graph) => set(g, "ratio", false),
  kind = (g: Graph) => set(g, "of", "odds") as Of;
const unitOf = (g: Graph) => g.col("est")?.unit,
  far = (g: Graph, r: Est): number => (ratio(g) ? Math.abs(Math.log(r.v)) : Math.abs(r.v - (line(g) ?? 0)));
/** Decimals enough to see how wide a range is, and no more than the file has: 2.4 to 8.2, and 0.65 to 0.84. */
const dpOf = (g: Graph): number => {
  const w = rowsOf(g)
      .map((r) => r.hi - r.lo)
      .sort((a, b) => a - b),
    mid = Math.min(
      w[w.length >> 1] ?? 1,
      ...rowsOf(g)
        .filter((r) => dark(g).includes(r.i) && r.hi > r.lo)
        .map((r) => r.hi - r.lo),
    ),
    own = g.col("est")?.dp ?? 0;
  let d = 0;
  while (d < Math.min(own, 3) && mid < 8 * 10 ** -d) d++;
  return d;
};
const value = (g: Graph, r: Est): string => {
    const t = ratio(g) ? `${number(r.v, dpOf(g))}\u00d7` : say(r.v, dpOf(g), unitOf(g));
    return line(g) === 0 && r.v > 0 && /[1-9]/.test(t) ? `+${t}` : t;
  },
  range = (g: Graph, r: Est, bare = false) => span(r.lo, r.hi, dpOf(g), bare && !/^[%£$€°]/.test(unitOf(g) ?? "") ? undefined : unitOf(g));
/** A title of how many of them did it: "Two of the nine", "Most trials". */
const COUNTS =
  /\b(?:most|none|only|few|half|every|each|one|two|three|four|five|six|seven|eight|nine|ten|\d+) (?:of (?:the )?)?(?:(?:one|two|three|four|five|six|seven|eight|nine|ten|\d+) )?(?:[a-z-]+ )?(?:showed|found|had|did|were|was|stood|came|cross\w*|could|made|fell|rose|lowered|raised|cut)\b/i;
const TOGETHER = /^(?:all(?: (?:the )?(?:\d+|[a-z]+))?(?: [a-z]+)?|overall|pooled|combined|together|summary)$/i;
/** The row a title speaks of: the ones it names, or else all of them together where that row is there and it isn't a count of the others. */
const spoken1 = (g: Graph): number[] => {
  const hot = dark(g),
    all = hot.length || COUNTS.test(titleOf(g)) ? undefined : (rowsOf(g).find((r) => r.all) ?? rowsOf(g).find((r) => TOGETHER.test(r.name)));
  return all ? [all.i] : hot;
};
/** What the estimates are, with odds said where their own heading doesn't. */
const estSaid = (g: Graph): string => {
  const t = g.name("est");
  return ratio(g) && kind(g) === "odds" && !/\bodds\b/i.test(t) ? `${t}, times the odds` : t;
};
/** The rows drawn dark: those the title speaks of, or where it speaks of how many, those clear of no difference. */
const leads = (g: Graph): number[] => {
  const hot = spoken1(g);
  return hot.length
    ? hot
    : line(g) === null
      ? []
      : rowsOf(g)
          .filter((r) => r.clear)
          .map((r) => r.i);
};
const shadeOf = (g: Graph): ((r: Est) => "soft" | "strong") => {
  const L = leads(g);
  return (r) => (L.includes(r.i) ? "strong" : "soft");
};

/* ---------------- from the files ---------------- */

const setOf = (f: Found, who?: string) => ({
  ratio: f.ratio,
  ...(f.ratio ? { of: f.of } : {}),
  ...(f.line === null ? {} : { line: f.line }),
  ...(f.sure ? { sure: f.sure } : {}),
  ...(f.n ? { n: f.n } : {}),
  ...(who ? { who } : {}),
  ...(f.rows.at(-1)?.all ? { all: true } : {}),
});
const NAMED = /^(?:name|row|term|label|variable|parameter|covariate|x|index|characteristic|factor|predictor)s?$/i;
function offers(t: Table, m: Material): Offer[] {
  return find(t, m)
    .slice(0, 1)
    .map((f) => {
      const each =
          (NAMED.test(t.rowName) && !/^(?:factor|predictor|characteristic)s?$/i.test(t.rowName)) ||
          f.start ||
          f.parts.se ||
          t.rowName.split(" ").length > 2
            ? "row"
            : low(t.rowName),
        what = f.ratio
          ? `${f.of} ratio`
          : low(
              squash(f.heading.replace(/[^\p{L}\d\s-]/gu, " "))
                .split(/\s+/)
                .slice(0, 3)
                .join(" ")
                .replace(/ (?:a|an|the|of|in|on|at|to|for|by|with|from|against|per|and)$/, ""),
            ) || "estimate";
      return {
        form: "ranges" as const,
        table: t.id,
        parts: f.parts,
        set: setOf(f),
        says: `${each === "row" ? "each" : `each ${each}'${each.endsWith("s") ? "" : "s"}`} ${what} with the range it could be in${f.line === null ? "" : ", against no difference"}`,
      };
    });
}
const same = (a: Record<string, string>, b: Record<string, string>) => a.est === b.est && a.name === b.name;
/** Who the model stands on, where a file has a row for each of them. */
const whoIn = (m: Material, n?: number): string | undefined =>
  n
    ? m.tables.find((t) => t.n >= n && t.n <= n * 1.2 && !/^(?:row|name|id)$/i.test(t.rowName) && t.rowName.split(" ").length < 3)?.rowName
    : undefined;

/** The rows as a picture. A review's own last row is said as what it is: "All 6 trials". */
function build(f: Found, told: Told, t: Table, m: Material, text: string): Made {
  const many = told.rowsAre && !NAMED.test(told.rowsAre) ? low(told.rowsAre) : "",
    k = f.rows.length - 1,
    all = f.rows[k]?.all ? f.rows[k]! : undefined,
    names = f.rows.map((r) => (r === all && many ? `All ${k} ${many}` : r.name)),
    tail = /, ([^,]+)$/.exec(told.measure ?? "")?.[1]?.trim() ?? "",
    unit =
      f.unit ??
      (!f.ratio && isUnit(tail) ? (Object.keys(LONG_UNIT).find((u) => LONG_UNIT[u] === tail.toLowerCase()) ?? normaliseUnit(tail)) : undefined),
    who = whoIn(m, f.n),
    people = who && plural(who, 2);
  const data = {
    rows: f.rows.length,
    cols: [
      groups("name", names),
      made(
        "est",
        f.rows.map((r) => r.v),
        f.dp,
        unit,
      ),
      made(
        "low",
        f.rows.map((r) => r.lo),
        f.dp,
        unit,
      ),
      made(
        "high",
        f.rows.map((r) => r.hi),
        f.dp,
        unit,
      ),
      ...(f.rows.some((r) => r.n)
        ? [
            made(
              "n",
              f.rows.map((r) => r.n ?? null),
              f.rows.some((r) => (r.n ?? 0) % 1) ? 1 : 0,
            ),
          ]
        : []),
      ...(f.rows.some((r) => r.p)
        ? [
            groups(
              "p",
              f.rows.map((r) => r.p ?? null),
            ),
          ]
        : []),
    ],
  };
  // A title about all of them together names no study, so it is theirs.
  const by = (s: string) => f.rows.findIndex((r) => r.name.toLowerCase() === s.toLowerCase()),
    tidied = told.strong.map((s) => names[by(spoken(s))] ?? names[by(s)] ?? s),
    strong =
      all &&
      !f.rows.some((r) => r !== all && tidied.some((s) => s.toLowerCase() === r.name.toLowerCase())) &&
      !about(names.slice(0, k), told.title).length
        ? [names[k]!]
        : tidied;
  const est = squash(told.measure || (f.ratio ? `${cap(f.of)} ratio` : cap(f.heading))),
    notes = [
      ...f.worked,
      ...(f.base.length
        ? [
            `${f.base.map((n) => cap(n)).join(" and ")} ${f.base.length > 1 ? "are" : "is"} what the others are set against, so ${f.base.length > 1 ? "they have" : "it has"} no range.`,
          ]
        : []),
      ...(f.gone.length
        ? [
            `${f.gone.slice(0, 4).join(", ")}${f.gone.length > 4 ? ` and ${f.gone.length - 4} more` : ""} ${f.gone.length > 1 ? "have" : "has"} no range in the file, so ${f.gone.length > 1 ? "they are" : "it is"} left out.`,
          ]
        : []),
      ...(f.start
        ? [
            `The file has a row called ${/^\(?(?:constant|intercept|const|_cons)\)?$/i.test(f.start) ? low(f.start) : `“${f.start}”`}. It is the starting point the others are added to, and tells you nothing by itself, so it isn't drawn.`,
          ]
        : []),
    ];
  // The rows of a review name studies and never what was tried. The sentence that gives its overall answer with both ends does, in the write-up's own words.
  const typed = all && [all.v, all.lo, all.hi].map((v) => number(Math.abs(v), f.dp)),
    said =
      typed && m.sentences.find((q) => typed.every((n) => new RegExp(`(^|[^\\d.])${n.replace(/\./g, "\\.")}(?![\\d]|\\.\\d)`).test(q.text)))?.text;
  return finish(
    ranges,
    {
      t,
      data,
      y: ["est"],
      names: {
        ...(said ? { said } : {}),
        name: told.rowIs && !NAMED.test(told.rowIs) ? cap(told.rowIs) : listCalled(t, f.parts.name) || "Name",
        est,
        low: "Lowest it could be",
        high: "Highest it could be",
        p: "p",
        n: /weight/i.test(f.parts.n ?? "") ? "Weight" : "People",
        row: told.rowIs || "row",
        rows: told.rowsAre || "rows",
      },
      set: setOf(f, people),
      notes,
    },
    { ...told, strong },
    text,
  );
}

/** "Odds of voting", "Odds ratio for voting": what the odds are of. */
const subject = (g: Graph): string =>
  /^(?:the )?(?:\w+ )?(?:odds|risk|hazards?|rate|chance|prevalence|likelihood)(?: ratios?)?(?: (?:of|for|that) )(.+?)(?:,.*)?$/i.exec(
    g.name("est"),
  )?.[1] ?? "";
const covered = (g: Graph, what: string): boolean => {
  const T = titleOf(g).toLowerCase();
  return what
    .toLowerCase()
    .split(/\s+/)
    .filter((w) => w.length > 3)
    .every((w) => T.includes(w.slice(0, Math.max(4, w.length - 3))));
};
/** The words on either side of the line, and what the scale is called where they don't say it. */
function sides(g: Graph): { ways: [string, string]; axis: string } {
  if (!ratio(g)) return { ways: ["\u2190 lower", "higher \u2192"], axis: g.name("est") };
  const of = subject(g),
    k = kind(g),
    // Odds of 4.4 to 1 are nowhere near 4.4 times as likely, so beside a number of times the picture says odds in every look and at every size.
    w = k === "odds" ? ["lower odds", "higher odds"] : k === "rate" ? ["less often", "more often"] : ["less likely", "more likely"];
  return { ways: [`\u2190 ${w[0]}`, `${w[1]} \u2192`], axis: of && covered(g, of) ? "" : g.name("est") };
}

/* ---------------- how many words there is room for ---------------- */

const LIMIT = 40,
  HOW = 5;
/** Counted as the page counts them: a word has a letter in it, and a short unit after a number is part of the number. */
const words = (ts: readonly string[]): number =>
  ts.reduce(
    (n, t) =>
      n +
      t
        .replace(/(\d) [^\s\d]{1,7}$/, "$1")
        .split(/\s+/)
        .filter((w) => /[a-z]/i.test(w) && !/^[A-Z]{1,2}\d{1,3}$/.test(w)).length,
    0,
  );
/** What is written on the picture, from everything to the least that still says it. */
type Said = {
  names: Map<number, string>;
  ranges: Set<number>;
  ways: [string, string] | null;
  axis: string;
  none: string;
  /** The line under the title. */ each: string;
};
/** Which way is more matters most, since without it nobody can say what 4.4 times is of. Two arrows with a line between them say where no difference is. */
function saidOn(g: Graph, tight = g.brief): Said {
  const R = rowsOf(g),
    hot = dark(g),
    S = sides(g),
    at = line(g),
    full = R.length <= FULL,
    named = full ? R : R.filter((r) => hot.includes(r.i) || r.all),
    cut = named.map((r) => short(r.name)),
    ok = new Set(cut.map((c) => c.toLowerCase())).size === cut.length && cut.every(Boolean),
    NO = at === null ? "" : "no difference";
  const make = (long: boolean, all: boolean, ways: boolean | 2, none: string, axis: string, few = false): Omit<Said, "each"> => ({
    names: new Map(
      named.filter((r) => !few || hot.includes(r.i) || r.all || (r.clear && at !== null)).map((r) => [r.i, long || !ok ? r.name : short(r.name)]),
    ),
    ranges: new Set(named.filter((r) => (all && full) || hot.includes(r.i)).map((r) => r.i)),
    ways: at === null || !ways ? null : ways === 2 ? [S.ways[0], S.ways[1].replace(/^more \w+/, "more")] : S.ways,
    axis,
    none,
  });
  const A = unitOf(g) ? S.axis.replace(/, [^,]+$/, "") : S.axis,
    plain = A.replace(/^(.+?) (?:for|of) (?:the )?([\w ]+)$/, (all, a: string, b: string) => (covered(g, b) ? a : all)),
    rungs = [
      make(true, true, true, NO, A),
      make(true, false, true, NO, A),
      make(true, false, true, NO, plain),
      make(false, false, true, NO, plain),
      make(true, false, true, "", plain),
      make(false, false, true, "", plain),
      ...(ratio(g)
        ? [make(false, false, 2, "", plain), make(false, false, true, "", ""), make(false, false, 2, "", "")]
        : [make(true, false, false, NO, plain), make(false, false, false, NO, plain)]),
      make(false, false, true, "", plain, true),
      make(false, false, false, NO, "", true),
    ];
  const sure = set(g, "sure", 0),
    tail = sure ? `, ${sure}% sure` : "",
    each =
      ratio(g) && kind(g) === "odds"
        ? [
            `Each number is times the odds, with the range it could be${tail}.`,
            `Times the odds, with the range each could be${tail}.`,
            `Times the odds, and the range${tail}.`,
          ]
        : [`The line is the range it could be${tail}.`, `Lines show where each could be${tail}.`];
  if (!tight) return { ...rungs[0]!, each: each[0]! };
  const own = HOW + words([titleOf(g)]);
  // A short list keeps all its names. Where that and the rest are more than the limit, the names are the ones not counted.
  for (const [L, named] of full
    ? ([
        [rungs.slice(0, -2), true],
        [rungs, false],
      ] as const)
    : ([[rungs, true]] as const))
    for (const q of L)
      for (const e of each)
        if (
          own +
            words([
              e,
              ...(named ? q.names.values() : []),
              ...R.filter((r) => q.ranges.has(r.i)).map((r) => range(g, r)),
              ...R.map((r) => value(g, r)),
              q.none,
              ...(q.ways ?? []),
              q.axis,
            ]) <=
          LIMIT
        )
          return { ...q, each: e };
  return { ...rungs.at(-1)!, each: each.at(-1)! };
}

/* ---------------- drawing ---------------- */

/** The part of the scale worth showing: one estimate that could be almost anything would squash the rest, so its line runs on past the edge. */
function reach(g: Graph, R: Est[]): [number, number] {
  const f = ratio(g) ? Math.log : (x: number) => x,
    back = ratio(g) ? Math.exp : (x: number) => x,
    W = R.map((r) => f(r.hi) - f(r.lo)),
    mid = [...W].sort((a, b) => a - b)[W.length >> 1]!,
    at = line(g),
    hot = leads(g),
    kept = R.filter((r, k) => W[k]! <= mid * 5 || dark(g).includes(r.i)),
    all = kept.length > 1 && hot.length < R.length ? kept : R;
  const lo = Math.min(...all.map((r) => f(r.lo)), ...R.map((r) => f(r.v)), ...(at === null ? [] : [f(at)])),
    hi = Math.max(...all.map((r) => f(r.hi)), ...R.map((r) => f(r.v)), ...(at === null ? [] : [f(at)]));
  return [back(lo), back(hi)];
}
/** One range: its line, a short upright at each end or an arrow where it runs on, and its dot. */
function bar(
  s: Scene,
  g: Graph,
  layer: Layer,
  r: Est,
  y: number,
  x: (v: number) => number,
  edge: [number, number],
  shade: "soft" | "strong",
  o: { w: number; end: number; r: number; /** Too small a dot for the page to show round it. */ bare?: boolean },
): void {
  const a = x(r.lo),
    b = x(r.hi),
    A = Math.max(a, edge[0]),
    B = Math.min(b, edge[1]),
    tip = (px: number, d: 1 | -1) => `M${r1(px - 5 * d)} ${r1(y - 4)}L${r1(px)} ${r1(y)}L${r1(px - 5 * d)} ${r1(y + 4)}`,
    cap = (px: number) => (o.end ? `M${r1(px)} ${r1(y - o.end)}V${r1(y + o.end)}` : "");
  fine(s, layer, shade, `M${r1(A)} ${r1(y)}H${r1(B)}${a < edge[0] - 0.5 ? tip(A, -1) : cap(A)}${b > edge[1] + 0.5 ? tip(B, 1) : cap(B)}`, o.w);
  s.room.hold({ x: A - 1, y: y - o.end - 1, w: B - A + 2, h: 2 * o.end + 2 }, "mark");
  if (o.bare) s.marks(layer, shade, [[x(r.v), y]], o.r);
  else dots(s, layer, shade, [[x(r.v), y]], Math.min(o.r, Math.max(2, (b - a) * 0.3)), !r.clear);
}
/** A dot is as large as the row's share of the people, where the table says how many there are. The row for all of them together keeps to the line's own size. */
const sizes = (R: Est[], base: number): ((r: Est) => number) => {
  const N = R.filter((r) => r.n && !r.all).map((r) => r.n!),
    top = Math.max(...N);
  return (r) => (r.all ? base * 1.25 : r.n && N.length > 2 ? base * (0.55 + 0.85 * Math.sqrt(r.n / top)) : base);
};

function draw(s: Scene, g: Graph): void {
  const R = rowsOf(g),
    hot = dark(g),
    at = line(g),
    on = shadeOf(g),
    z = s.tag,
    big = s.phone ? 21 : 25,
    S = saidOn(g),
    W = S.ways ?? sides(g).ways,
    full = R.length <= FULL,
    few = full ? R : R.filter((r) => hot.includes(r.i) || r.all);
  // Read from the highest down where there are many, each still in reach of a finger.
  const order = full ? R : [...R.filter((r) => !r.all).sort((a, b) => b.v - a.v), ...R.filter((r) => r.all)],
    pitch = full ? (s.phone ? 58 : S.ranges.size > 1 ? 54 : 46) : Math.max(1.2, Math.min(17, 430 / R.length)),
    rad = full ? (s.phone ? 4.8 : 5.4) : Math.max(1.1, Math.min(s.phone ? 3.4 : 4, pitch * 0.36)),
    size = sizes(R, rad);
  const crowd = !full && s.phone,
    numbers = (r: Est) => [
      ...(crowd && S.names.get(r.i) ? fitRows(s, S.names.get(r.i)!, 96, "b", 2).map((text) => ({ text, weight: "b" as const })) : []),
      { text: value(g, r), size: hot.includes(r.i) ? big : z, weight: hot.includes(r.i) ? ("f" as const) : ("b" as const) },
      ...(S.ranges.has(r.i) ? [{ text: range(g, r, true), size: hot.includes(r.i) ? z : z - 1, tone: "muted" as const }] : []),
    ],
    numW = Math.max(0, ...few.map((r) => s.size(numbers(r)).w)) + 4;
  const named = (r: Est) => S.names.get(r.i) ?? "",
    nameW = s.phone ? 0 : Math.min(s.w * 0.32, Math.max(0, ...R.map((r) => (named(r) ? s.m(named(r), z, "b") : 0)))) + 2,
    left = s.phone ? 6 : nameW + 22,
    right = s.w - EDGE - numW - (s.phone ? 12 : 20),
    [lo, hi] = reach(g, R),
    axis = ratio(g) ? ratioScale(lo, hi, left, right, s.phone ? 6 : 8) : plainScale(lo, hi, left, right, { unit: unitOf(g), n: s.phone ? 4 : 5 }),
    x = axis.at,
    ticks = axis.ticks.map((t) => (t.v === 0 && unitOf(g) !== "%" ? { ...t, text: "0" } : t)),
    edge: [number, number] = [left, right];
  const none = [{ text: "no difference" }],
    half = s.size(none).w / 2,
    wayW = W.map((t) => s.size([{ text: t }]).w),
    fits = [at !== null && x(at) - 12 >= wayW[0]!, at !== null && s.w - EDGE - x(at) - 12 >= wayW[1]!],
    ways = !!S.ways && fits.some(Boolean),
    over = at !== null && !(ways && fits.every(Boolean) && !S.none),
    row = z * LEAD,
    head = at === null ? 4 : (over ? row + 4 : 0) + (ways ? row + 4 : 0) + 10;
  const lines = order.map((r) =>
      (named(r) ? fitRows(s, named(r), s.phone ? right : nameW, on(r) === "strong" && hot.includes(r.i) ? "b" : "r", 2) : []).map((text) => ({
        text,
        weight: hot.includes(r.i) ? ("b" as const) : ("r" as const),
        row: order.length <= 6,
        ...(full ? { row: true } : {}),
      })),
    ),
    tall = order.map((r, k) => (full ? (s.phone ? Math.max(1, lines[k]!.length) * row + 38 : pitch) : r.all ? 46 : pitch)),
    gap = order.map((r) => (r.all ? 12 : 0));
  // Among many, a named row's words need more height than its line does. Two that stand close are moved apart, each led back to its row.
  const need = few.map((r) => s.size(numbers(r)).h),
    pad = full ? 0 : Math.max(8, Math.max(0, ...need) / 2 - pitch / 2),
    gone = !full && R.some((r) => r.all) ? Math.max(0, need.at(-1)! - 46) : 0;
  let y0 = head + pad;
  const Y = order.map((r, k) => {
      const top = (y0 += gap[k]!),
        h = tall[k]! + (r.all ? gone : 0);
      y0 += h;
      return full && s.phone ? top + h - 26 : top + h / 2;
    }),
    foot = y0 + (full ? 0 : 6) + 2,
    at0 = new Map(order.map((r, k) => [r.i, Y[k]!])),
    put = new Map(at0);
  if (!full) {
    const L = [...few].sort((p, q) => at0.get(p.i)! - at0.get(q.i)!),
      H = L.map((r) => s.size(numbers(r)).h + 4);
    for (let k = L.length - 2; k >= 0; k--) put.set(L[k]!.i, Math.min(at0.get(L[k]!.i)!, put.get(L[k + 1]!.i)! - (H[k]! + H[k + 1]!) / 2));
    L.forEach((r, k) => {
      const least = k ? put.get(L[k - 1]!.i)! + (H[k - 1]! + H[k]!) / 2 : head + H[0]! / 2 - 4;
      put.set(r.i, Math.max(put.get(r.i)!, least));
    });
  }
  if (at !== null && over) beside(s, "guides", none, Math.max(half, Math.min(s.w - EDGE - half, x(at))), row / 2, "middle");
  if (ways)
    W.forEach((t, k) => {
      if (fits[k]) beside(s, "guides", [{ text: t, tone: "muted" }], x(at!) + (k ? 10 : -10), (over ? row + 4 : 0) + row / 2, k ? "start" : "end");
    });
  // The quiet ones first, so that the finding's line lies over them.
  const turn = order.map((_, k) => k).sort((a, b) => Number(hot.includes(order[a]!.i)) - Number(hot.includes(order[b]!.i)));
  for (const k of turn) {
    const r = order[k]!,
      y = Y[k]!,
      h = hot.includes(r.i),
      shade = on(r),
      layer: Layer = shade === "strong" ? "finding" : "marks";
    bar(s, g, layer, r, y, x, edge, shade, {
      w: full ? (h ? 2.6 : r.clear ? 1.9 : 1.3) : Math.min(pitch * 0.6, h ? 2.6 : r.clear ? 1.5 : 1),
      end: full ? (h ? 5 : 4) : h || r.all ? 4 : 0,
      r: h ? size(r) * (full ? 1.15 : 1.5) : size(r),
    });
    if (full && s.phone && lines[k]!.length) s.write("groups>marks", lines[k]!, 0, y - 12 - lines[k]!.length * row, "start", { halo: true });
    else if (!s.phone && lines[k]!.length) {
      const b = beside(s, h ? "finding>marks" : "groups>marks", lines[k]!, 0, put.get(r.i)!);
      if (Math.abs(put.get(r.i)! - y) > 5)
        s.line(
          "guides>marks",
          `M${r1(b.x + b.w + 5)} ${r1(put.get(r.i)!)}L${r1(Math.max(b.x + b.w + 12, Math.max(left, x(r.lo)) - 6))} ${r1(y)}`,
          "gx-lead",
        );
    }
    if (few.includes(r)) {
      const b = beside(s, h ? "finding>groups" : "groups", numbers(r), s.w - EDGE, put.get(r.i)!, "end");
      if (Math.abs(put.get(r.i)! - y) > 5)
        s.line("guides>groups", `M${r1(Math.min(right, x(r.hi)) + 6)} ${r1(y)}L${r1(b.x - 5)} ${r1(put.get(r.i)!)}`, "gx-lead");
    }
  }
  if (R.some((r) => r.all)) {
    const k = order.findIndex((r) => r.all);
    s.line("ground", `M0 ${r1(Y[k]! - tall[k]! / 2 - 6)}H${r1(s.w - EDGE)}`, "gx-grid");
  }
  s.h = footAxis(
    s,
    x,
    ticks.filter((t) => x(t.v) >= left - 1 && x(t.v) <= right + 1),
    foot,
    left,
    right,
    S.axis,
  );
  if (at !== null) upright(s, "guides", x(at), over ? row + 3 : 2, foot + 6, "gx-axis");
  if (ratio(g)) under(s, "Each step along the bottom is so many times the one before, because these numbers multiply.", true);
  if (at !== null && R.some((r) => !r.clear)) under(s, "An open dot is a row whose range takes in no difference.", true);
  if (!full) under(s, "The highest is at the top.", true);
  if (R.filter((r) => r.n && !r.all).length > 2)
    under(s, `The larger the dot, the ${g.name("n") === "Weight" ? "more weight it was given" : "more people it stands on"}.`, true);
  if (R.some((r) => x(r.lo) < left - 0.5 || x(r.hi) > right + 0.5))
    under(s, "An arrow is a range that runs on past the edge. Press it for the whole of it.", true);
  answers(
    s,
    ranges,
    g,
    order.map((r, k) => ({ x: x(r.v), y: Y[k]!, k: r.i, shade: on(r) })),
    hot,
  );
}
/** "Together the seven trials". */
const together = (g: Graph): string => {
  const n = rowsOf(g).filter((r) => !r.all).length;
  return `Together the ${["", "", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"][n] ?? n} ${low(g.r.names.rows ?? "results")}`;
};
export const ranges: Form = {
  id: "ranges",
  offers,
  fromFile(o, told, m) {
    const t = m.tables.find((q) => q.id === o.table),
      f = t && (find(t, m).find((q) => same(q.parts, o.parts)) ?? find(t, m)[0]);
    return t && f ? build(f, told, t, m, m.wrote ?? m.text) : { miss: "no such table", ask: "Which table has the range for each estimate?" };
  },
  /** The estimates were copied without their ranges: the table that has both is drawn, where every copied number is one of its estimates. */
  fromCopied(p, paper) {
    const nums = p.rows.map((r) => r.cells.find(Boolean)).filter(Boolean);
    if (nums.length < 2 || p.kind === "lines" || p.kind === "cloud" || p.kind === "dates") return null;
    for (const t of paper.m.tables)
      for (const f of find(t, paper.m)) {
        if (
          !p.rows.every(
            (r) =>
              r.cells.every((c) => !c) ||
              f.rows.some(
                (q) =>
                  r.cells.some((c) => c && Math.abs(q.v - c.v) <= 0.5 * 10 ** -c.dp + 1e-9) &&
                  (q.name.toLowerCase() === spoken(r.name).toLowerCase() || about([q.name], r.name, [r.name]).length > 0),
              ),
          )
        )
          continue;
        return build(
          f,
          {
            title: p.title,
            strong: p.strong,
            measure: p.measure,
            rowIs: p.rowIs,
            rowsAre: p.rowsAre,
            ...(p.note ? { note: p.note } : {}),
            ...(p.tested ? { tested: p.tested } : {}),
          },
          t,
          paper.m,
          paper.text,
        );
      }
    return finished(ranges, p, paper);
  },
  facts(g) {
    const R = rowsOf(g),
      dp = g.col("est")?.dp ?? 0,
      unit = unitOf(g),
      of = R.length,
      hot = dark(g),
      order = [...R.filter((r) => hot.includes(r.i)), ...R.filter((r) => !hot.includes(r.i))],
      what = ratio(g) ? `times ${kind(g)} more` : low(g.name("est")),
      k = /\b(?:thousand|000s?|k)\b/i.test(g.name("est")) ? 1000 : /\bmillion\b/i.test(g.name("est")) ? 1e6 : 0,
      cash = /[\u00a3$\u20ac]/.exec(g.name("est"))?.[0];
    return [
      ...order.map((r) => ({ key: `est:${r.name}`, value: r.v, dp, unit, says: `${what} ${r.name}` })),
      ...order.flatMap((r) => [
        { key: `low:${r.name}`, value: r.lo, dp, unit, says: `at least, lowest, from ${r.name}` },
        { key: `high:${r.name}`, value: r.hi, dp, unit, says: `at most, highest, up to ${r.name}` },
      ]),
      ...(ratio(g)
        ? order.map((r) => ({
            key: `pct:${r.name}`,
            value: Math.abs(r.v - 1) * 100,
            dp: 0,
            unit: "%",
            says: `${r.v < 1 ? "lower less cut fewer" : "higher more raised"} ${r.name}`,
          }))
        : []),
      ...(k
        ? order.map((r) => ({ key: `whole:${r.name}`, value: Number(r.v.toFixed(dpOf(g))) * k, dp: 0, unit: cash, says: `${what} ${r.name}` }))
        : []),
      ...(line(g) === null
        ? []
        : [
            {
              key: "clear",
              value: R.filter((r) => r.clear && !r.all).length,
              dp: 0,
              of: R.filter((r) => !r.all).length,
              says: `${g.r.names.rows} clear of no difference`,
            },
            {
              key: "open",
              value: R.filter((r) => !r.clear && !r.all).length,
              dp: 0,
              of: R.filter((r) => !r.all).length,
              says: `${g.r.names.rows} that could be no difference`,
            },
          ]),
      { key: "line", value: line(g) ?? 0, dp: 0, says: "crosses includes no difference" },
      { key: "rows", value: R.filter((r) => !r.all).length, dp: 0, says: `${g.r.names.rows} in all` },
      ...(set(g, "n", 0) ? [{ key: "n", value: set(g, "n", 0), dp: 0, says: `${set(g, "who", "people")} in all` }] : []),
      ...order.filter((r) => r.n).map((r) => ({ key: `n:${r.name}`, value: r.n!, dp: g.col("n")?.dp ?? 0, says: `${g.name("n")} in ${r.name}` })),
    ];
  },
  draw,
  tile(s, g) {
    const R = rowsOf(g),
      on = shadeOf(g),
      hot = dark(g),
      H = s.tall ?? s.w * 0.75,
      at = line(g),
      pad = 10,
      all = R.length <= FULL ? R : [...R.filter((r) => !r.all).sort((a, b) => b.v - a.v), ...R.filter((r) => r.all)],
      [from, n1] = around(
        all.length,
        all.flatMap((r, k) => (hot.includes(r.i) ? [k] : [])),
        26,
      ),
      order = all.slice(from, from + n1),
      [lo, hi] = reach(g, order),
      x = ratio(g) ? ratioScale(lo, hi, pad, s.w - pad).at : plainScale(lo, hi, pad, s.w - pad).at,
      step = (H - 8) / order.length,
      y = (k: number) => 4 + step * (k + 0.5),
      rad = Math.max(1.7, Math.min(7, step * 0.2)),
      size = sizes(R, rad);
    s.h = H;
    if (at !== null) s.line("guides", `M${r1(x(at))} 2V${r1(H - 2)}`, "gx-axis gx-guide");
    for (const k of order.map((_, i) => i).sort((a, b) => Number(hot.includes(order[a]!.i)) - Number(hot.includes(order[b]!.i)))) {
      const r = order[k]!,
        shade = on(r),
        h = hot.includes(r.i);
      bar(s, g, shade === "strong" ? "finding" : "marks", r, y(k), x, [pad, s.w - pad], shade, {
        w: Math.min(step * 0.3, h ? 3.8 : r.clear ? 2.8 : 2),
        end: step > 18 ? (h ? 6 : 4) : 0,
        bare: step < 9 && !h,
        r: h ? Math.max(3.4, size(r) * 1.25) : size(r),
      });
    }
    answers(
      s,
      ranges,
      g,
      order.map((r, k) => ({ x: x(r.v), y: y(k), k: r.i, shade: on(r) })),
      hot,
    );
  },
  count(g, brief) {
    const sure = set(g, "sure", 0),
      tail = sure ? `, ${sure}% sure` : "",
      n = set(g, "n", 0),
      who = set(g, "who", ""),
      first = n && who ? `${number(n, 0)} ${who}. ` : "";
    if (brief) return saidOn(g, true).each;
    return ratio(g) && kind(g) === "odds"
      ? `${first}The dot is how many times the odds, the best estimate; the line is the range it could be${tail}.`
      : `${first}The dot is the best estimate; the line is the range it could be${tail}.`;
  },
  speak(g) {
    const R = rowsOf(g),
      hot = dark(g),
      all = [...R.filter((r) => hot.includes(r.i)), ...R.filter((r) => !hot.includes(r.i))];
    return `${ratio(g) && kind(g) === "odds" ? "How many times the odds. " : ""}${all
      .slice(0, 8)
      .map((r) => `${r.name} ${value(g, r)}, ${range(g, r)}`)
      .join("; ")}${all.length > 8 ? `; and ${all.length - 8} more` : ""}.`;
  },
  table(g) {
    const p = g.col("p"),
      at = line(g),
      n = g.col("n");
    return {
      heads: [
        g.name("name"),
        g.name("est"),
        "Range",
        ...(at === null ? [] : ["Clear of no difference"]),
        ...(n ? [g.name("n")] : []),
        ...(p ? ["p"] : []),
      ],
      rows: rowsOf(g).map((r) => [
        r.name,
        estSaid(g) === g.name("est") ? value(g, r) : value(g, r).replace("\u00d7", " times the odds"),
        range(g, r),
        ...(at === null ? [] : [r.clear ? "Yes" : "No"]),
        ...(n ? [r.n ? number(r.n, n.dp ?? 0) : ""] : []),
        ...(p ? [chance(word(g, "p", r.i), p.levels ?? [])] : []),
      ]),
    };
  },
  press(g, k) {
    const r = rowsOf(g).find((q) => q.i === k)!,
      at = line(g),
      shade: Shade = shadeOf(g)(r);
    return {
      title: r.name,
      rows: [
        { shade, text: `${estSaid(g)} ${value(g, r)}` },
        { text: `It could be ${range(g, r)}` },
        ...(r.n
          ? [{ text: g.name("n") === "Weight" ? `Weight ${number(r.n, g.col("n")?.dp ?? 0)}` : `${number(r.n, g.col("n")?.dp ?? 0)} people` }]
          : []),
        ...(at === null || r.clear ? [] : [{ text: "The range takes in no difference" }]),
      ],
    };
  },
  own(g) {
    const R = rowsOf(g),
      at = line(g),
      hot = dark(g),
      by = [...R].sort((a, b) => (at === null ? b.v - a.v : far(g, b) - far(g, a))),
      one = at === null ? by[0]! : (R.find((r) => hot.includes(r.i) && r.clear) ?? R.find((r) => r.all && r.clear) ?? by.find((r) => r.clear)),
      name = one ? short(one.name).split(/\s+/).slice(0, 5).join(" ") : "";
    if (!one) return "Every range takes in no difference";
    // One study that is clear, picked out over an answer for all of them that isn't, would say the opposite of the review.
    const whole = at === null ? undefined : R.find((r) => r.all);
    if (whole && !whole.clear && !hot.includes(one.i)) return `${together(g)} show no clear difference`;
    return ratio(g)
      ? one.all
        ? `${together(g)} came to ${number(one.v, dpOf(g))} times the ${kind(g)}`
        : `${name} went with ${number(one.v, dpOf(g))} times the ${kind(g)}`
      : one.all && at !== null
        ? `${together(g)} came to ${say(one.v, dpOf(g), unitOf(g))}, clear of ${at === 0 ? "zero" : at}`
        : at === null
          ? `${name} came highest, at ${say(one.v, dpOf(g), unitOf(g))}`
          : `${name} came to ${say(one.v, dpOf(g), unitOf(g))}, clear of ${at === 0 ? "zero" : at}`;
  },
  sure(g) {
    const hot = rowsOf(g).filter((r) => spoken1(g).includes(r.i));
    return line(g) === null || !hot.length ? null : hot.every((r) => r.clear) ? true : hot.some((r) => r.clear) ? null : false;
  },
  means(g, a) {
    const R = rowsOf(g),
      at = line(g),
      t = a.title ?? titleOf(g),
      named = dark(g),
      hot = R.filter((r) => spoken1(g).includes(r.i));
    if (ratio(g) && kind(g) === "odds" && /\btimes\s+(?:as|more|less)\s+likely\b/i.test(t))
      return [
        {
          rule: "M11",
          what: "the title says so many times as likely, and these are odds",
          ask: "These numbers are odds. Four times the odds isn't four times as likely. Can the title say “times the odds”?",
        },
      ];
    if (R.length < 2) return [{ rule: "M7", what: "fewer than two ranges", ask: "What is the range for each estimate?" }];
    if (
      hot.length === 1 &&
      at !== null &&
      hot[0]!.clear &&
      /\b(?:made no|no (?:real |clear |significant )?(?:difference|link|effect))\b/i.test(t) &&
      !/\b(?:only|but|while|than)\b/i.test(t)
    )
      return [{ rule: "M11", what: `the title says ${inside(hot[0]!.name)} made no difference and its range is clear of none` }];
    if (at === null) {
      const top = [...R].sort((p, q) => q.v - p.v),
        h = hot.length === 1 ? hot[0]! : undefined;
      return h &&
        /\b(?:highest|longest|largest|biggest|most|heaviest|tallest)\b/i.test(t) &&
        !/\b(?:almost|second|not|than most)\b/i.test(t) &&
        top[0]!.v > h.v &&
        top.at(-1) !== h
        ? [{ rule: "M11", what: `the title says ${inside(h.name)} came highest and ${inside(top[0]!.name)} did` }]
        : [];
    }
    if (doubts(t)) return [];
    const wrong = hot.find((r) => !r.clear);
    // All of them together could still be no difference, and "across five trials" speaks of that row: the line under the title says so, and the student's words stand.
    // An edit has no such line to write, so there a title that says more than the range bears out still comes down.
    const together1 = !!wrong && (wrong.all || TOGETHER.test(wrong.name)) && (a.text !== undefined || !!g.r.unclear);
    if (wrong && hot.length === 1 && named.length && !together1)
      return [{ rule: "M11", what: `the title says ${inside(wrong.name)} made a difference and its range takes in none` }];
    /* "Lowered it more than" is a larger fall, and no rise. */ const falls =
        /\b(?:lower(?:ed|s|ing)|fell|falls?|dropp?(?:ed|s)?|reduc\w+|cut|shorten\w*|shrank|lost|eas(?:ed|es)|decreas\w+)\b/i.test(t),
      up = !falls && /\b(?:higher|more|raised|greater|increase\w*|times|double\w*|treble\w*|tripled)\b/i.test(t),
      down = falls || /\b(?:lower|less|fewer|halve\w*)\b/i.test(t);
    return hot.length === 1 && up !== down && (up ? hot[0]!.v < at && !/\btimes\b/i.test(t) : hot[0]!.v > at)
      ? [{ rule: "M11", what: `the title says ${up ? "higher" : "lower"} and ${inside(hot[0]!.name)} is not` }]
      : [];
  },
};
