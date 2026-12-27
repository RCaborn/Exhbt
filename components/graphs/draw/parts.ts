import { BIG, EDGE, fitRows, keyed, level, lighter, noteLine, noteWords, R, short, under, upright, type Pt } from "./kit";
import { levels, mainStep } from "./levels";
import { r1, radius } from "./marks";
import { inOrder, inTitle } from "./order";
import { footAxis, frame, heart, leftAxis, leftRoom, nameRoom, nameRows, order, tickSize } from "./plane";
import { blocks, grouped, sheet, stand, walk, type Row } from "./rows";
import { datesOf, dateTicks, scale, ticks, undated } from "./scale";
import { LEAD, type Graph, type Line, type Scene, type Shade } from "./scene";
import { conditions, match, stretch } from "./slice";
import { cell, dateShow, lettered, lineIs, number, places, unit, wrap, type Weight } from "./text";
import { PLOT_LIMITS } from "@/lib/graphs/limits";

/** `shares`: a share for each group, always with what it is a share of. Forty or fewer cases are drawn one by one. */
type Cell = { x: number; k: number; a: number; b: number; i: number };
/** Each group's count and what it is out of. The picture and the hidden table are both made from these. */
export function shareCells(g: Graph): Cell[] {
  const r = g.r,
    part = g.col(r.y[0])!,
    whole = g.col(r.y[1]),
    by = g.col(r.by);
  const cells: Cell[] = [],
    X = g.val(r.x!);
  if (whole) {
    const A = g.val(r.y[0]),
      B = g.val(r.y[1]);
    for (let i = 0; i < g.n; i++) if (X[i] !== null && A[i] !== null && B[i]) cells.push({ x: X[i]!, k: by ? by.v![i]! : 0, a: A[i]!, b: B[i]!, i });
  } else {
    // One yes/no row per case, counted here.
    const yes = part.levels!.findIndex((l) => /^(yes|y|true|1|found|passed|allowed)$/i.test(l)),
      hit = yes < 0 ? part.levels!.length - 1 : yes,
      m = new Map<string, Cell>();
    for (let i = 0; i < g.n; i++) {
      if (X[i] === null || part.v![i] === null) continue;
      const k = by ? by.v![i]! : 0,
        key = `${X[i]}|${k}`,
        c = m.get(key) ?? m.set(key, { x: X[i]!, k, a: 0, b: 0, i }).get(key)!;
      c.b++;
      if (part.v![i] === hit) c.a++;
    }
    cells.push(...m.values());
  }
  return cells;
}

/** Groups the marked share joins, "50 or more" over two ages: which they are, and what they come to together. */
function joint(g: Graph): { at: Set<number>; text: string } | null {
  const f = g.fact(g.r.mark),
    cs =
      f?.kind === "share"
        ? (conditions(
            f.where,
            g.data.cols.map((c) => c.name),
          ) ?? [])
        : [],
    drawn2 = new Set([g.r.x, ...g.r.y, g.r.by]),
    c = cs.find((q) => !drawn2.has(q.col) && g.data.cols.some((k) => k.name === q.col && k.levels));
  if (!f || !c || !f.of) return null;
  const rows = match(g.data, `${c.col} = ${c.value}`),
    X = g.val(g.r.x!),
    at = new Set<number>();
  rows?.forEach((ok, i) => {
    if (ok && X[i] !== null) at.add(X[i]!);
  });
  if (at.size < 2) return null;
  const cells = shareCells(g).filter((q) => at.has(q.x)),
    a = cells.reduce((n, q) => n + q.a, 0),
    b = cells.reduce((n, q) => n + q.b, 0);
  return b ? { at, text: `${c.value.charAt(0).toUpperCase()}${c.value.slice(1)}: ${f.text}, ${number(a)} of ${number(b)}` } : null;
}
export function shares(s: Scene, g: Graph) {
  const r = g.r,
    xc = g.col(r.x)!,
    by = g.col(r.by),
    cells = shareCells(g),
    found = [...new Set(cells.map((c) => c.x))].sort((a, b) => a - b);
  if (!xc.levels && found.length > 8) return across(s, g, cells);
  const name = (v: number) => (xc.levels ? g.called(xc.levels[v]!, r.x!) : xc.type === "date" ? String(v) : `${short(g.name(r.x))} ${number(v)}`),
    share = (c: Cell) => (100 * c.a) / c.b,
    last = by?.levels ? by.levels.length - 1 : 0;
  // Two groups stand as the source has them, the one compared with first. More go by their share, unless their names are steps.
  const kinds =
    xc.levels && found.length > 2
      ? inOrder(
          found.map((v) => xc.levels![v]!),
          (k) => share(cells.filter((c) => c.x === found[k]).at(-1)!),
        ).map((k) => found[k]!)
      : found;

  // Whom the recipe draws strong, or else whom the marked share is about, or else whom the title calls by name. With none of these nobody is picked out.
  const mark = g.fact(r.mark),
    both = joint(g),
    told = g.leads(r.x!),
    hotX = !both && !told && mark?.where ? stretch(g.data, mark.where, r.x!) : null,
    own = both || told || hotX ? [] : inTitle(g, found.map(name)).map((k) => found[k]!),
    hot = (x: number) => (both ? both.at.has(x) : told ? told.includes(x) : hotX ? x >= hotX[0] && x <= hotX[1] : own.includes(x));
  const axis = r.names.scale ? r.names.scale : partSaid(g.name(r.y[0]), g.name(r.y[1]), saidIn(g), gauged(g)),
    plain = /^count$/i.test(short(g.name(r.y[0]))) ? "" : axis,
    note = noteWords(g),
    on = r.noteOn ? (g.noted()?.rows ?? []) : [],
    hots = kinds.filter(hot),
    stands = r.noteOn
      ? cells.find((c) => on.includes(c.i) || (!!on.length && xc.v![on[0]!] === c.x))
      : hots.length === 1
        ? cells.filter((c) => c.x === hots[0]).at(-1)
        : undefined;
  const cased = !r.y[1],
    most = Math.max(...cells.map((c) => c.b)),
    like = new Set(cells.map((c) => c.b)).size < 2 && !gauged(g),
    single = like && (most <= 30 || (most <= EACH_ONE && cells.length < 4) || (cased && cells.reduce((n, c) => n + c.b, 0) <= 200)),
    o = { cells, kinds, name, hot, axis: plain, note, stands };
  if (single) singly(s, g, o);
  else scaled(s, g, o, by?.levels ? last : -1, share);
  if (note && !stands) under(s, note);
  if (both) under(s, both.text);
}
/** The most cases in one of two or three rows that are each drawn: fifty test runs are fifty circles, all on one line or in lines of twenty-five or ten, with a little room after every fifth so that they can be counted by eye. */
const EACH_ONE = 60;
type Parts = {
  cells: Cell[];
  kinds: number[];
  name: (x: number) => string;
  hot: (x: number) => boolean;
  axis: string;
  note: string;
  /** The share the note is about. */ stands?: Cell;
};
/** What a scale of shares is called: "Let in, % of decisions". "Students in group" is students, since every row is a group, and "Expert, % of expert parts" says it twice. `said`: the project's own sentences, which show a name that keeps its capital. */
export function partSaid(name: string, of = "", said = "", measured = !!gaugeOf(of) || !!gaugeOf(name)): string {
  const part = short(name),
    whole = short(of)
      .replace(/\s+(?:in|per|for|from) (?:(?:each|the|a|that|every) )?(?:group|row|category|total|all)$/i, "")
      .trim();
  return !whole
    ? part
    : whole.toLowerCase().includes(part.toLowerCase())
      ? `Share of ${lower(whole, said)}`
      : `${upper(part.replace(TALLY, ""))}, % of ${wholeSaid(whole, said, measured)}`;
}
/** "Number of pupils" are pupils, "Total seeds" are seeds, and "Total", "n" or "Out of 20" the total. "No answer" is a name, so only "No." counts. */
const TALLY = /^(?:the )?(?:(?:total|overall|full) )?(?:number|nr|count|no\.) of (?=\S)/i,
  TOTAL = /^(?:n|(?:grand )?total|count|number|out of(?: \d+)?|overall|max(?:imum)?|possible|base|sample(?: size)?)$/i;
/** "Asked" and "Entered in May" are those asked and those entered. What was poured or weighed is no people. */
const DONE =
  /^(?:[a-z]{2,}(?<!e)ed|sent|sold|seen|given|shown|taken|sown|grown|made|run|done|bought|kept|left|built|drawn|thrown)(?=$| (?:in|at|on|by|to|from|with|once|twice)\b)/i;
const wholeSaid = (t: string, said: string, measured: boolean): string => {
  if (TOTAL.test(t)) return "the total";
  const own = t.replace(TALLY, "").replace(/^(?:(?:the )?(?:total|overall|number|count|no\.) )+(?=\S)/i, "");
  return TOTAL.test(own)
    ? "the total"
    : DONE.test(own) && !/^(?:hundred|shed|sled)\b/i.test(own)
      ? `${measured ? "what was" : "those"} ${own.charAt(0).toLowerCase()}${own.slice(1)}`
      : lower(own, said);
};
/** The same over circles with no percentage beside them: "Let in, out of all decisions". */
const inCircles = (axis: string): string =>
  axis.replace(/, % of (?=(all |every |each |the )?)/, (_, own?: string) => `, out of ${own ? "" : "all "}`);
/** Words for what is measured or scored and never counted one by one, however whole its numbers are. */
const GAUGES =
    "hours|hrs|minutes|mins|seconds|secs|marks|points|scores|stars|pounds|pence|litres|millilitres|grams|kilos|kilograms|metres|kilometres|miles",
  LAST = new RegExp(
    `^(?:${GAUGES}|mark|score|budget|costs?|prices?|income|wages?|money|revenue|takings|savings|spending|time|length|distance|weight|mass|volume|height|area|duration)$`,
    "i",
  ),
  OPENS = new RegExp(`^(?:${GAUGES}|time)$`, "i");
/** That word in a heading: hours in "Hours in bed", mark in "My mark", budget in "Food budget (£)". "People on a low income" are people, and "Price checks" are checks. */
const gaugeOf = (name: string): string => {
  const t = short(name)
    .replace(/^(?:(?:the|my|our|total|overall|full|average) )+/i, "")
    .replace(/ (?:available|possible|allowed|given)$/i, "")
    .split(/ (?:of|that|who|which|in|on|for|to|from|per|at|with|by|over|under|above) /i)[0]!
    .split(" ");
  return LAST.test(t.at(-1)!) ? t.at(-1)! : OPENS.test(t[0]!) ? t[0]! : "";
};
/** Whether the wholes are amounts: they have a unit, or a word like hours, marks or budget. A whole called "Total" or "Out of 20" is whatever its parts are. */
function gauged(g: Graph): boolean {
  const [part, whole] = g.r.y;
  return (
    !!whole &&
    (!!unitOf(g) || !!gaugeOf(g.name(whole)) || (TOTAL.test(short(g.name(whole))) && (!!gaugeOf(g.name(part)) || !!gaugeOf(g.r.names.scale ?? ""))))
  );
}
/** The unit both counts are in. The part's own is enough beside a whole like "Poured", and not beside "Pupils": found within so many seconds, they are still pupils. */
const unitOf = (g: Graph): string | undefined => {
  const [a, b] = g.r.y.map((n) => g.col(n)?.unit),
    whole = g.name(g.r.y[1]);
  return !whole || a === "%" || b === "%" || (a && b && a !== b)
    ? undefined
    : (b ?? (/[a-rt-z]s\b|people|men\b|children|staff/i.test(short(whole)) && !gaugeOf(whole) ? undefined : a));
};
/** "8 of 41", and "£38 of £50" or "12 of 50 ml" where they are amounts. */
export const ofWhole = (g: Graph, c: { a: number; b: number }): string => {
  const [x, y] = [0, 1].map((k) => g.col(g.r.y[k])?.dp ?? 0),
    a = number(c.a, x),
    b = number(c.b, y),
    u = unitOf(g);
  return !u ? `${a} of ${b}` : lettered(u) ? `${a} of ${unit(b, u)}` : `${unit(a, u)} of ${unit(b, u)}`;
};
const saidIn = (g: Graph): string => [g.words(g.r.title), g.words(g.r.note), g.r.tested ?? ""].join(". ");
const upper = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
/** Days, months, peoples and places that head a column. No list has every place, so one that the project's own sentences write with a capital counts too, and so does a name of several words. */
const NAMES =
  /^(?:(?:mon|tues|wednes|thurs|fri|satur|sun)days?|january|february|march|april|may|june|july|august|september|october|november|december|christmas|easter|british|english|scottish|welsh|irish|european|african|asian|american|australian|indian|pakistani|bangladeshi|chinese|japanese|korean|french|german|spanish|italian|portuguese|greek|dutch|swedish|norwegian|danish|polish|romanian|russian|ukrainian|turkish|nigerian|ghanaian|kenyan|jamaican|muslim|christian|jewish|hindu|sikh|uk|britain|england|scotland|wales|ireland|europe|africa|asia|america|australia|india|china|japan|france|germany|spain|italy|london|birmingham|manchester|liverpool|leeds|sheffield|bristol|newcastle|nottingham|leicester|coventry|bradford|hull|york|oxford|cambridge|brighton|southampton|portsmouth|plymouth|exeter|norwich|derby|cardiff|swansea|edinburgh|glasgow|aberdeen|dundee|belfast|derry|kent|essex|surrey|sussex|devon|cornwall|yorkshire|lancashire|durham|cumbria|suffolk|norfolk|dorset|somerset|lincoln|carlisle|swindon|gloucester|worcester|ipswich|luton|bolton|wigan|truro|dublin|galway|paris|berlin|madrid|barcelona|rome|milan|amsterdam|lisbon|vienna|brussels|athens|warsaw|delhi|mumbai|tokyo|beijing|lagos|nairobi|sydney|melbourne|toronto|boston|chicago|canada|mexico|brazil|nigeria|ghana|kenya|pakistan|bangladesh|poland|portugal|netherlands|sweden|norway|denmark)$/i;
const proper = (t: string, said: string): boolean => {
  const [w, next = ""] = t.split(/\s+/),
    W = w!.replace(/(?:'|\u2019)s$|[^\w\u00c0-\u024f]+$/g, "");
  if (NAMES.test(W) || /^[A-Z][a-z]/.test(next)) return true;
  const all: string[] = said.match(/(?<=[a-z,;:] )[A-Za-z\u00c0-\u024f]+/g) ?? [];
  return all.includes(W) && !all.includes(W.toLowerCase()) && all.filter((q) => /^[A-Z]/.test(q)).length * 2 <= all.length;
};
const lower = (t: string, said = "") => (/^[A-Z][a-z]/.test(t) && !proper(t, said) ? t.charAt(0).toLowerCase() + t.slice(1) : t);
/** "8 of 41" written as the words write it, so the number in the title is the one in the picture. */
const inWords = (words: string, c: Cell) =>
  new RegExp(`(?<![\\d.,])${number(c.a)} (?:out )?of (?:the |all |all the )?[£$€]?${number(c.b)}(?![\\d]|[.,]\\d)`).test(words);

/** Where a scale of small shares ends, and the step between its numbers. */
const ENDS: readonly (readonly [number, number])[] = [
  [0.1, 0.05],
  [0.2, 0.1],
  [0.4, 0.2],
  [0.6, 0.2],
  [1, 0.5],
  [2, 1],
  [3, 1],
  [4, 2],
  [6, 2],
  [8, 4],
  [10, 5],
  [12, 4],
  [16, 8],
  [20, 10],
  [30, 10],
];

/** Each share on one scale: the part drawn out from nothing, and a lighter line on to the whole. The count stands beside the percentage. */
function scaled(s: Scene, g: Graph, o: Parts, last: number, share: (c: Cell) => number) {
  const r = g.r,
    { cells, kinds, hot, name } = o,
    by = g.col(r.by),
    z = tickSize(s),
    title = g.words(r.title),
    ids = (t: string) => [...t.matchAll(/\{(\w+)\}/g)].map((q) => q[1]!);
  // A rate is printed as finely as the words give it, and finely enough that two that differ don't look alike, where there are enough cases to say so.
  const used = new Set([r.mark, ...ids(`${r.title} ${r.note ?? ""}`)]),
    given = Math.max(0, ...[...r.facts, ...r.stated].filter((q) => used.has(q.id)).map((q) => /^\d+(?:\.(\d+))?%$/.exec(q.text)?.[1]?.length ?? 0)),
    top = Math.max(...cells.map(share)),
    alike = new Set(cells.map((c) => share(c).toFixed(0))).size < new Set(cells.map((c) => share(c).toFixed(6))).size;
  const dp = Math.max(given, Math.min(...cells.map((c) => c.b)) >= 100 && (top < 10 || alike) ? 1 : 0),
    rate = (c: Cell) => `${number(share(c), dp)}%`,
    count = (c: Cell) => ofWhole(g, c);
  // Where the title gives the counts themselves, "8 of 41", they are what is printed large. Under ten cases there is no percentage.
  const counted = !given && (ids(r.title).filter((q) => g.fact(q)?.kind === "count").length > 1 || cells.some((c) => inWords(title, c))),
    few = (c: Cell) => c.b < PLOT_LIMITS.shareRows,
    two = last > 0;
  const say = (c: Cell, big: boolean) => ({
    text: counted || few(c) ? count(c) : rate(c),
    ...(few(c) || g.brief ? {} : { tail: counted ? rate(c) : count(c) }),
    size: big ? BIG(s) : s.tag,
    weight: (big ? "f" : two ? "r" : "b") as Weight,
  });
  const lined = g.lines().filter((v) => v > 0 && v <= 100),
    most = Math.max(top, ...lined),
    [end, step] = most < 25 ? (ENDS.find((q) => q[0] >= most * 1.04) ?? [100, 50]) : [100, 50],
    marks = Array.from({ length: Math.round(end / step) + 1 }, (_, i) => i * step),
    text = (v: number) => `${number(v, v % 1 ? places(step) : 0)}%`;
  // Twelve months behind the two halves the finding compares: each half stands together, with its own share a line through its months.
  const sets = two || cells.length > kinds.length ? null : grouped(g, r.x!, kinds);
  if (sets)
    return blocks(
      s,
      sets,
      kinds.map((v) => {
        const c = cells.find((q) => q.x === v)!;
        return { name: name(v), v: share(c), text: few(c) ? count(c) : rate(c), ...(few(c) ? {} : { more: count(c) }) };
      }),
      { axis: o.axis, span: [0, end], marks: marks.map((v) => ({ v, text: text(v) })) },
    );
  const F = sheet(
    s,
    kinds.map((x): Row => {
      const cs = cells.filter((c) => c.x === x).sort((p, q) => p.k - q.k),
        low = cs.length > 1 && share(cs[1]!) < share(cs[0]!) ? 1 : 0;
      return {
        name: name(x),
        strong: hot(x),
        dots: cs.map((c, j) => ({ v: share(c), side: cs.length > 1 && j === low ? -1 : 1, label: say(c, hot(x) && (!two || c.k === last)) })),
        ...(o.stands && cs.includes(o.stands) && o.note ? { note: { text: lighter(o.note, rate(o.stands)), v: share(o.stands) } } : {}),
      };
    }),
    {
      axis: o.axis,
      ...(two
        ? {
            key: [
              ["soft", g.called(by!.levels![0]!, r.by)],
              ["strong", g.called(by!.levels![last]!, r.by)],
            ] as [Shade, string][],
          }
        : {}),
      limits: lined,
      limit: lined.length ? g.limit() : "",
      loose: 1,
      span: [0, end],
      reach: s.words ? s.m(text(end), z, "r") / 2 : 0,
    },
  );

  const { x, mid } = F,
    rad = R(s),
    seen = kinds.flatMap((k, row) =>
      cells
        .filter((c) => c.x === k)
        .sort((p, q) => p.k - q.k)
        .map((c) => ({ c, p: [x(share(c)), mid[row]!] as Pt })),
    ),
    strong = (c: Cell) => (two ? c.k === last : hot(c.x)),
    foot = F.foot + 2;
  // On to the whole, where the scale goes that far.
  if (end === 100) for (const y of mid) level(s, "ground", y, x(0), x(end), "gx-grid");
  if (two) {
    const d = mid
      .map((_, row) => seen.filter((q) => q.c.x === kinds[row]))
      .filter((q) => q.length > 1 && Math.abs(q[0]!.p[0] - q[1]!.p[0]) > 2 * rad)
      .map((q) => {
        const [a, b] = q[0]!.p[0] < q[1]!.p[0] ? q : [q[1]!, q[0]!];
        return `M${r1(a!.p[0] + rad)} ${r1(a!.p[1])}H${r1(b!.p[0] - rad)}`;
      })
      .join("");
    if (d) s.line("marks", d, "gx-run gx-s-soft");
  } else
    for (const want of [false, true]) {
      const d = seen
        .filter((q) => strong(q.c) === want && q.p[0] - x(0) > rad)
        .map((q) => `M${r1(x(0))} ${r1(q.p[1])}H${r1(q.p[0] - rad)}`)
        .join("");
      if (d) s.line(want ? "finding" : "marks", d, `gx-hair gx-s-${want ? "strong" : "soft"}`);
    }
  s.marks(
    "marks",
    "soft",
    seen.filter((q) => !strong(q.c)).map((q) => q.p),
    rad,
  );
  s.marks(
    two ? "groups>marks" : "finding",
    "strong",
    seen.filter((q) => strong(q.c)).map((q) => q.p),
    rad * 1.12,
    { halo: true },
  );
  if (F.side) {
    upright(s, "ground", x(0), F.top, foot, "gx-axis");
    for (const v of marks.slice(1)) upright(s, "ground", x(v), F.top, foot, "gx-grid");
  } else s.line("ground", seen.map((q) => `M${r1(x(0))} ${r1(q.p[1] - 7)}V${r1(q.p[1] + 7)}`).join(""), "gx-axis");
  for (const v of F.limits) upright(s, "guides", v, F.top, foot, "gx-guide", true);
  // The axis prints its own end. Only where that number has no room does a line under the graph say where the scale stops.
  const shown: number[] = [];
  s.h = Math.max(
    s.h,
    footAxis(
      s,
      x,
      marks.map((v) => ({ v, text: text(v) })),
      foot,
      F.left,
      F.right,
      "",
      { gap: 0, shown },
    ) + 4,
  );
  if (end < 100 && s.words && !shown.includes(marks.at(-1)!)) s.said.push(`The scale ends at ${text(end)}`);
  const lines = kinds.map((k) => Array.from({ length: g.n }, (_, i) => i).filter((i) => g.col(r.x)?.v?.[i] === k));
  if (lines.every((l) => l.length))
    s.list = {
      rows: lines.map((l) => l[0]!),
      all: (i) => lines.find((l) => l[0] === i)!,
      dark: (i) => hot(kinds[lines.findIndex((l) => l[0] === i)]!),
    };
  s.hits = {
    x: seen.map((q) => q.p[0]),
    y: seen.map((q) => q.p[1]),
    shade: seen.map((q) => (strong(q.c) ? "strong" : "soft")),
    steps: walk(seen.length, (j) => hot(seen[j]!.c.x)),
    read: (k) => {
      const c = seen[k]!.c;
      return {
        title: few(c) ? count(c) : `${rate(c)}, ${count(c)}`,
        rows: [{ shade: strong(c) ? "strong" : "soft", text: name(c.x) + (by?.levels ? `, ${by.levels[c.k]}` : "") }],
      };
    },
  };
}

/** With no words, how much room is left over each group's circles, where the tile writes its name: in steps from circle to circle, and never less than a line of type at the size a tile is drawn before it is fitted. */
const UNDER = 1.25,
  NAMED = 32;
/** A small whole drawn one by one: each case is a dot, filled if it counts and open if not. */
function singly(s: Scene, g: Graph, o: Parts) {
  const r = g.r,
    { cells, kinds, hot, name } = o,
    by = g.col(r.by),
    tag = s.tag,
    phone = s.phone,
    big = phone ? 25 : 30,
    words = `${r.title} ${r.note ?? ""}`,
    mark = g.fact(r.mark);
  // The large figure is the one the words use: "70%" where they give a share, with the count it stands for beside it.
  const rate = r.stated.find(
    (q) =>
      words.includes(`{${q.id}}`) &&
      q.unit === "%" &&
      cells.some(
        (c) =>
          Math.abs((100 * c.a) / c.b - q.value) < 0.51 &&
          number((100 * c.a) / c.b, (q.text.split(".")[1] ?? "").replace(/\D/g, "").length) === q.text.replace(/\s*%$/, ""),
      ),
  );
  const told =
      [mark, ...(mark?.parts ?? []).map((id) => g.fact(id)), ...r.facts.filter((f) => words.includes(`{${f.id}}`))].find(
        (f) => f?.kind === "share",
      ) ?? rate,
    pc = !!told && cells.every((c) => c.b >= PLOT_LIMITS.shareRows),
    dp = told?.text.split(".")[1]?.match(/^\d+/)?.[0].length ?? 0;
  const large = (c: Cell) => (pc ? `${number((100 * c.a) / c.b, dp)}%` : number(c.a)),
    rest = (c: Cell) => (pc ? `${number(c.a)} of ${number(c.b)}` : `of ${number(c.b)}`),
    whom = (c: Cell) => name(c.x) + (by?.levels ? `, ${g.called(by.levels[c.k]!, r.by)}` : "");
  // Only the rows picked out are printed large, unless there are so few that each is half of the finding.
  const rows = kinds.flatMap((x) => cells.filter((c) => c.x === x).sort((p, q) => p.k - q.k)),
    loud = (c: Cell) => rows.length < 4 || hot(c.x),
    size = (c: Cell) => (loud(c) ? big : tag),
    face = (c: Cell): Weight => (loud(c) ? "f" : "b"),
    bold = (c: Cell): Weight => (hot(c.x) ? "b" : "r");
  const numW = s.words ? Math.max(...rows.map((c) => s.m(large(c), size(c), face(c)))) : 0,
    endW = s.words ? numW + Math.max(...rows.map((c) => s.m(rest(c), tag, "r"))) + 6 + 14 + EDGE : 2,
    most = Math.max(...cells.map((c) => c.b));
  // More than thirty in a row, and three rows at the most: all on one line where they fit, so that the filled parts compare as lengths do, and the names and the numbers go over the circles where these need the whole width.
  const lined = most > 30 && most <= EACH_ONE && rows.length < 4,
    FIFTH = 0.45,
    /* From one circle to the next, at the least: each is then seven pixels across. */ LEAST = 11,
    spanOf = (k: number) => k + (lined ? (Math.ceil(k / 5) - 1) * FIFTH : 0);
  // Names stand beside their dots where that leaves the dots room enough to be counted, and over them where it doesn't.
  const room = s.w * (phone ? 0.32 : 0.36),
    widest = s.words ? Math.max(...rows.map((c) => s.m(whom(c), tag, bold(c)))) : 0,
    nameW = Math.min(widest, room) + (phone ? 14 : 24),
    perOf = (w: number) => {
      if (lined) return w / spanOf(most) >= LEAST ? most : w / spanOf(25) >= LEAST ? 25 : 10;
      if (most <= 10 || most <= w / (phone ? 17 : 12.5)) return most;
      // Of the lengths that keep a row of dots to a few lines, the first that leaves no dot or two on a line of their own.
      const lone = (k: number) => rows.filter((c) => c.b > k && c.b % k > 0 && c.b % k < 3).length,
        fit = [10, 15, 20, 25, 30, 40, 50].filter(
          (k) => k <= Math.max(10, w / (phone ? 11.5 : 12.5)) && Math.ceil(most / k) <= (most <= 30 ? (phone ? 2 : 1) : 4),
        ),
        least = Math.min(...fit.map(lone));
      return fit.find((k) => lone(k) === least) ?? Math.max(10, Math.min(50, Math.floor(w / (phone ? 11.5 : 12.5) / 5) * 5));
    };
  // With no words the circles have the whole tile. Each group stands on one line where that leaves its circles large enough, and else in lines of the length that brings them out largest, with no one or two on a line of their own.
  const fullest = (w: number, h: number) => {
    const size1 = (k: number) => {
        const n = rows.reduce((a, c) => a + Math.ceil(c.b / k), 0);
        return Math.min(w / spanOf(k), h / (n + UNDER * rows.length), (h - NAMED * rows.length) / n);
      },
      best = [5, 10, 15, 20, 25, 30, 40, 50]
        .filter((k) => k < most && rows.every((c) => c.b <= k || c.b % k === 0 || c.b % k > 2))
        .reduce((a, k) => (size1(k) > size1(a) ? k : a), most);
    return size1(most) >= 0.6 * size1(best) ? most : best;
  };
  // A handful of people in two or three rows is the whole finding, so on a wide page each one is drawn larger.
  const side =
      !s.words ||
      (lined ? !phone && (s.w - nameW - endW) / spanOf(most) >= LEAST : !phone) ||
      (!lined && widest <= room && (s.w - nameW - endW) / Math.min(most, perOf(s.w - nameW - endW)) >= 17),
    left = side ? (s.words ? nameW : 0) : 0,
    avail = s.w - left - (lined && !side ? EDGE : endW),
    per = Math.min(most, s.words || !s.tall ? perOf(avail) : fullest(avail, s.tall)),
    roomy = s.words && !phone && most <= 12 && rows.length <= 3,
    step = Math.min(phone ? 28 : roomy ? 40 : 30, avail / spanOf(per)),
    dot = Math.min(step * (roomy ? 0.3 : 0.32), roomy ? 12 : 9),
    numX = lined && !side ? s.w - endW + 14 + numW : left + spanOf(per) * step + 14 + numW;
  let y = s.head;
  const lines = s.words && o.axis ? wrap(pc ? o.axis : inCircles(o.axis), s.w - EDGE, tickSize(s), "r", s.m) : [];
  if (lines.length) {
    s.write(
      "ground",
      lines.map((text) => ({ text, size: tickSize(s), tone: "muted" as const })),
      0,
      y,
    );
    y += lines.length * tickSize(s) * LEAD + (phone ? 10 : 14);
  }
  const hits = { x: [] as number[], y: [] as number[], shade: [] as Shade[], cell: [] as Cell[], full: [] as boolean[] };
  for (const c of rows) {
    const over = lined && !side,
      nm = s.words ? fitRows(s, whom(c), side ? nameW - (phone ? 14 : 24) + 1 : over ? s.w - endW : s.w - EDGE, bold(c)) : [],
      tall = nm.length * tag * LEAD,
      n = Math.ceil(c.b / per),
      dots = n * step,
      high = Math.max(dots, s.words && !over ? size(c) * 1.2 : 0, side ? tall : 0),
      head = over ? Math.max(tall, size(c) * 1.1) : tall,
      foot = y + head;
    if (!side) {
      s.write(
        "marks",
        nm.map((text) => ({ text, weight: bold(c) })),
        0,
        over ? foot - tall : y,
      );
      y += head + 7;
    }
    const mid = y + high / 2;
    if (side)
      s.write(
        "marks",
        nm.map((text) => ({ text, weight: bold(c) })),
        0,
        mid - tall / 2,
      );
    const at = Array.from(
      { length: c.b },
      (_, i): Pt => [
        left + dot + 1 + ((i % per) + (lined ? Math.floor((i % per) / 5) * FIFTH : 0)) * step,
        mid - dots / 2 + step / 2 + Math.floor(i / per) * step,
      ],
    );
    at.forEach(([a, b], i) => {
      hits.x.push(a);
      hits.y.push(b);
      hits.shade.push(i < c.a ? (hot(c.x) ? "strong" : "soft") : "quiet");
      hits.cell.push(c);
      hits.full.push(i < c.a);
      s.room.hold({ x: a - dot, y: b - dot, w: 2 * dot, h: 2 * dot }, "mark");
    });
    s.add(
      "marks",
      at
        .slice(c.a)
        .map(([a, b]) => `<circle class="gx-open" cx="${r1(a)}" cy="${r1(b)}" r="${r1(dot - 0.8)}"/>`)
        .join(""),
    );
    s.marks(hot(c.x) ? "finding" : "marks", hot(c.x) ? "strong" : "soft", at.slice(0, c.a), dot);
    const h = size(c),
      base = over ? foot - tag * LEAD + tag * 0.97 - h * 0.97 : mid - h * 0.62;
    s.write(hot(c.x) ? "finding" : "marks", [{ text: large(c), size: h, weight: face(c) }], numX, base, "end");
    s.write("marks", [{ text: rest(c), tone: "muted" }], numX + 6, base + h * 0.97 - tag * 0.97);
    y += high + (s.words ? (phone ? 12 : 14) : Math.max(NAMED, step * UNDER));
    // Under the last dot that counts, or, where that has a line of dots below it, under the first dot of the last line.
    // Where the row runs on to a second line no one dot is what the words are about, so they stand under the row with no line to it.
    if (o.stands === c && o.note && s.words && n > 1) {
      const said = s.write(
        "finding",
        wrap(o.note, s.w - EDGE - left, tag, "r", s.m).map((text) => ({ text })),
        left,
        mid + dots / 2 + 3,
      );
      y = Math.max(y, said.y + said.h + (phone ? 14 : 16));
    } else if (o.stands === c && o.note && s.words) {
      const from = Math.max((n - 1) * per, c.a - 1);
      y =
        stand(s, o.note, at[Math.min(from, c.b - 1)]!, { x: left, w: s.w - EDGE - left }, 0, dot, [], mid + dots / 2 - step / 2) + (phone ? 14 : 16);
    }
  }
  s.h = y - (phone ? 6 : 6);
  s.hits = {
    x: hits.x,
    y: hits.y,
    shade: hits.shade,
    steps: rows.map((c) => hits.cell.findIndex((q, k) => q === c && hits.full[k] === c.a > 0)).filter((k) => k >= 0),
    read: (k) => {
      const c = hits.cell[k]!;
      return {
        title: `${number(c.a)} of ${number(c.b)}`,
        rows: [{ text: whom(c) }, { shade: hits.shade[k]!, text: hits.full[k] ? short(g.name(r.y[0])) : "Not this one" }],
      };
    },
  };
}

/** Many groups in order (weeks, years): the shares run across, two series joined at each step. */
function across(s: Scene, g: Graph, cells: { x: number; k: number; a: number; b: number; i: number }[]) {
  const r = g.r,
    xc = g.col(r.x)!,
    by = g.col(r.by),
    z = tickSize(s),
    show = xc.type === "date" ? dateShow(xc.v!) : null;
  const share = (c: { a: number; b: number }) => (100 * c.a) / c.b,
    names = by?.levels?.map((n) => g.called(n)) ?? [""],
    xs = cells.map((c) => c.x),
    lo = Math.min(...xs),
    hi = Math.max(...xs);
  const low = Math.min(...cells.map(share)),
    from = low < 35 ? 0 : Math.min(80, 20 * Math.floor((low - 4) / 20));
  if (from) s.said.push(`The upright scale starts at ${from}%, not zero`);
  const yt = ticks(from, 100, 4).map((t) => ({ v: t.v, text: `${t.text}%` })),
    left = leftRoom(s, yt),
    steps = (r.steps ?? []).map((id) => g.fact(id)).filter((f) => !!f);
  const right = s.w - 6,
    title = r.names.share ?? partSaid(g.name(r.y[0]), g.name(r.y[1]), saidIn(g), gauged(g));
  const top = nameRoom(s, title) + s.head,
    high = s.tall ? s.tall - top - (s.words ? 52 : 6) : s.phone ? 250 : 310,
    foot = top + high;
  const pad = ((hi - lo) / kindsOf(xs)) * 0.6,
    x = scale(lo - pad, hi + pad, left, right),
    y = scale(from, 100, foot, top);
  leftAxis(s, y, yt, left, right, title, 0, { grid: true });
  frame(s, left, top, right, foot);
  const along = show ? dateTicks(lo, hi, s.phone ? 5 : 8, show) : ticks(lo, hi, s.phone ? 5 : 8, true).filter((t) => t.v >= lo),
    end = footAxis(s, x, along, foot, left, right, show ? datesOf(g.title(r.x!), undated(lo, hi, along, show)) : g.title(r.x!));
  // Of two series one is dark. One series is dark where the finding is: all of it, or the stretch or the step that is marked.
  const picked = g.picked(),
    L = g.leads(),
    dark = (c: { k: number; i: number }) =>
      names.length > 1 ? (L ? L.includes(c.k) : names.length === 2 && c.k === 1) : picked ? !!picked[c.i] : !steps.length && r.strong !== "",
    main = mainStep(g, steps);
  const rad = radius(cells.length, s.look.dot, s.phone) * 1.1,
    at = cells.map((c): [number, number] => [x(c.x), y(share(c))]);
  if (names.length === 2) {
    const d: string[] = [];
    for (const v of new Set(xs)) {
      const p = cells.filter((c) => c.x === v);
      if (p.length === 2) {
        const a = y(share(p[0])),
          b = y(share(p[1]));
        for (let q = Math.min(a, b); q < Math.max(a, b); q += 8) s.room.dot(x(v), q);
      }
      if (p.length === 2) d.push(`M${r1(x(v))} ${r1(y(share(p[0])))}V${r1(y(share(p[1])))}`);
    }
    s.line("groups", d.join(""), "gx-hair gx-s-soft");
  }
  at.forEach(([a, b], i) => {
    s.room.dot(a, b, 3);
    if (cells.length < 80) s.room.hold({ x: a - rad, y: b - rad, w: 2 * rad, h: 2 * rad }, "mark");
    void i;
  });
  s.marks(
    "marks",
    "soft",
    at.filter((_, i) => !dark(cells[i]!)),
    rad,
  );
  s.marks(
    "groups>marks",
    "strong",
    at.filter((_, i) => dark(cells[i]!)),
    rad * 1.1,
    { halo: true },
  );
  const head = Math.max(1, nameRows(s, title).length) * z * LEAD,
    all = { x: left + 2, y: s.words ? head + 4 : 0, w: right - left - 2, h: foot - head - 8 };
  const upon =
    r.guide?.kind !== "level" || r.guide.axis !== "x"
      ? undefined
      : moment(s, x(g.value(r.guide.at)!.value), top - s.head, foot, r.guide.name ?? g.value(r.guide.at)!.text, all);
  const label = levels(s, g, steps, x, y, [lo - pad * 0.7, hi + pad * 0.7], all, undefined, main);
  const noted = g.noted()?.rows ?? [],
    hot = cells.map((_, i) => i).filter((i) => (noted.length ? noted.includes(cells[i].i) : picked?.[cells[i].i])),
    note = main >= 0 ? null : g.note();
  if (note) {
    const c = heart((hot.length ? hot : cells.map((_, i) => i)).map((i) => at[i]));
    s.tell((m, small) => s.noteLines(note, m, small), s.phone ? 130 : 190, { x: c[0], y: c[1], r: rad + 2 }, all, {
      near: 6,
      pad: 5,
      say: noteLine(g, note),
    });
  }
  upon?.();
  label();
  // Each series is named by its own marks, or by one mark of its own under the graph where the plot has no room for its name.
  const unnamed: [Shade, string][] = [];
  if (s.words && names.length > 1)
    names.forEach((n, k) => {
      const pts = at.filter((_, i) => cells[i].k === k),
        v = s.named(n),
        spot =
          pts
            .map((p) => ({ p, b: s.room.place([s.size(v[0])], { x: p[0], y: p[1], r: rad }, all, { near: 6, far: 200, line: true, clean: true }) }))
            .filter((q) => q.b)
            .sort((a, b) => a.b!.long - b.b!.long)[0]?.p ?? pts[0];
      if (spot && !s.callout("groups", v, { x: spot[0], y: spot[1], r: rad }, all, { far: 200, near: 6, must: !s.last, loose: true }) && s.last)
        unnamed.push([dark({ k, i: -1 }) ? "strong" : "soft", n]);
    });
  s.h = end + 2;
  if (unnamed.length) s.h = keyed(s, unnamed, undefined, s.h + 12, 4.5) + 2;
  s.hits = {
    x: at.map((p) => p[0]),
    y: at.map((p) => p[1]),
    shade: cells.map((c) => (dark(c) ? "strong" : "soft")),
    steps: order(
      cells.map((_, i) => i),
      hot.length ? hot : cells.map((_, i) => i),
      xs,
      cells.map(share),
    ),
    read: (k) => {
      const c = cells[k];
      return {
        title: `${number(share(c), 0)}%`,
        rows: [
          { text: `${number(c.a)} of ${number(c.b)}` },
          { text: xc.type === "date" ? cell(xc, c.i) : `${short(g.name(r.x))} ${number(c.x)}` },
          ...(by ? [{ shade: (dark(c) ? "strong" : "soft") as Shade, text: by.levels![c.k] }] : []),
        ],
      };
    },
  };
}
const kindsOf = (v: number[]) => Math.max(1, new Set(v).size - 1);

/** A moment marked across the whole plot. The function it returns names it at its head, once the finding's own words are in place. */
export function moment(
  s: Scene,
  px: number,
  top: number,
  foot: number,
  text: string,
  all: { x: number; y: number; w: number; h: number },
): () => void {
  s.line("guides", `M${r1(px)} ${r1(top)}V${r1(foot)}`, "gx-guide");
  s.room.line([px, top], [px, foot], 1, true);
  return () =>
    void s.callout(
      "guides",
      [[{ text }], wrap(text, 96, s.tag, "r", s.m).map((t) => ({ text: t }))],
      { x: px, y: top + 10, r: 2 },
      { ...all, y: Math.min(all.y, top) },
      { line: false, near: 4, far: 80, prefer: [-1, 0], must: true, say: lineIs(text, "upright line") },
    );
}
