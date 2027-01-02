import { date, dateShow, number } from "@/components/graphs/draw/text";
import {
  along,
  darkRows,
  darkSteps,
  limitOf,
  marksOf,
  midGap,
  midName,
  midPart,
  midSaid,
  midsOf,
  midWord,
  names,
  noted,
  place,
  pooled,
  said,
  setting,
  shapeOf,
  share,
  show,
  steps,
  yearSaid,
  type One,
} from "@/components/graphs/draw/asked/marks";
import type { Graph } from "@/components/graphs/draw/scene";
import { all, size, type Lines, type Says, type Told } from "./stages-kit";
import type { Made } from "./stages-made";

/**
 * The words of "How it was done" for the graphs drawn as they were asked for (forms/asked.ts), a shape at a time, best line first. stages-steps.ts says what comes in
 * with each step.
 *
 * They follow the student's work as far as the graph can prove it: what was read, what was worked out from that, what it is held against, and what stands out. Behind
 * numbers copied from a report there are no readings to speak of, so those lines say what each mark is and how many there are. How the numbers were worked out is in
 * `set.made` where code did it from the file itself (stages-made.ts).
 */
type Kit = {
  w: Told;
  g: Graph;
  /** Every mark, and those with a number. */ marks: readonly One[];
  real: One[];
  made?: Made;
  /** What each dot is, or "" where all the graph knows is that it's a dot. */ thing: (n: number) => string;
  /** A count, which the line may print. */ n: (v: number) => string;
};
const kitOf = (w: Told): Kit => {
  const g = w.G,
    marks = marksOf(g);
  return {
    w,
    g,
    marks,
    real: marks.filter((m) => m.v !== null),
    made: w.set<Made>("made"),
    // "Fund or portfolio" and "deflection along beam" have no plain plural.
    thing: (n) =>
      w.r.names.row &&
      !/^(?:row|dot|number|thing|event)$/i.test(w.r.names.row) &&
      !/\b(?:or|and|of|in|on|at|along|per|for|by|with)\b/i.test(w.r.names.row)
        ? w.many(n)
        : "",
    n(v) {
      const t = number(v);
      w.sure.push(t);
      return t;
    },
  };
};
const SMALL = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
const sum = (l: readonly number[]): number => l.reduce((a, b) => a + b, 0);
const mean = (l: readonly (number | null)[]): number => {
  const is = l.filter((v): v is number => v !== null);
  return is.length ? sum(is) / is.length : 0;
};
const inWords = (v: number): string => SMALL[v] ?? number(v);
/** "Nitrogen applied" of "Nitrogen applied, kg N/ha", for the middle of a line. */
const what = (w: Told, part: string): string =>
  // "Hedges g" and "Cohen's d" are somebody's.
  (/^\p{Lu}\p{Ll}+(?:['’]s)? \p{L}$/u.test(w.G.name(part)) ? w.G.name(part) : w.what(part)).replace(/\s*[([].*$/, "").trim();
const dated = (g: Graph): boolean => g.col("v")?.type === "date";
/** A place along the bottom, as it reads in a line: "50,000", "−12". "" where the file writes it with more figures than anybody would say. */
const spot = (g: Graph, v: number | null): string => {
  const t = place(g, v);
  if (g.col("at")?.levels || g.col("at")?.type === "date" || v === null || yearSaid(g, v)) return t;
  if (!/^-?\d+(?:\.\d+)?$/.test(t)) return /^[-\d.e+]+$/i.test(t) ? "" : t;
  // Half a year has no number that anybody says.
  if (t.length > 8 || (Math.abs(v) >= 1000 && /\byears?\b/i.test(g.name("at")))) return "";
  return number(Number(t), t.replace(/0+$/, "").split(".")[1]?.length ?? 0);
};
/** "at 24.2", or "on 14 Mar" where the numbers are days. */
const at = (g: Graph, m: One): string => `${dated(g) ? "on" : "at"} ${said(g, m)}`;

/** Where the numbers came from, for marks that code worked out from the file: how many there are and what was done to get them. */
function worked(k: Kit, mark = "dot"): Lines {
  const many = k.real.length,
    n = k.n(many),
    s = many === 1 ? "" : "s",
    each = many === 1 ? "worked out" : "each worked out";
  switch (k.made) {
    case "count": {
      const rows = k.n(sum(k.real.map((m) => m.v!)));
      return [`${rows} rows of the data file, counted into ${n} ${mark}${s}.`];
    }
    case "sum":
      return [`${n} total${s}, ${many === 1 ? "" : "each "}added up from the rows of the data file.`];
    case "average":
    case "median":
      return [`${n} ${k.made}${s}, ${each} from the rows of the data file.`];
    case "share":
      return [`${n} share${s}, ${each} from the rows of the data file.`];
    case "rate":
      return [`${n} rate${s}, ${each} from the data file.`];
    default:
      return [];
  }
}
/** "One dot each for Before and After." where the things are few enough to name. */
const oneEach = (l: readonly string[], mark = "dot"): string => (l.length > 1 && l.length < 5 ? `One ${mark} each for ${all(l)}.` : "");

/** "The line across marks “Agreed limit, 40 MPa”." The limit's own words are quoted as they stand on the picture. */
function limits(w: Told): Lines {
  const l = limitOf(w.G),
    t = w.texts("guides")[0];
  if (!l || !t) return [];
  return l.low === l.high
    ? [`${w.rule("guides", true)} marks “${t}”.`, `${w.rule("guides", true)} marks “${l.name}”.`, "The line is the mark they are held against."]
    : [`The band is “${t}”.`, `The band is “${l.name}”.`, "The band is the range they are held against."];
}

/** The things picked out, in the order they are seen, each with its number. */
function picked(k: Kit, tell: (row: number) => string): Lines {
  const { w, g } = k,
    dark = darkRows(g),
    every = names(g),
    seen = w.asSeen(
      dark.map((r) => every[r]!),
      "marks",
    ),
    told = seen.map((t) => {
      const v = tell(every.indexOf(t));
      return v ? `${t} ${v}` : t;
    });
  if (!dark.length || (every.length === 1 && !every[0])) return [];
  return [
    dark.length < 4 && `Bold: ${all(told)}.`,
    dark.length < 5 && `Bold: ${all(seen)}.`,
    dark.length < every.length &&
      `Bold: ${k.n(dark.length)} of the ${k.n(every.length)}${k.thing(2) && !pooled(g) ? ` ${k.thing(every.length)}` : ""}.`,
  ];
}
const together = (w: Told): string => w.texts("finding").find((t) => /^\S*\d\S*(?: \S+)? together$/.test(t)) ?? "";

/** The readings of a picture whose larger marks are the middles of them. */
function readings(k: Kit): Lines {
  const { g } = k,
    v = g.val("v"),
    by = names(g).map((_, r) => sum(k.marks.filter((m) => m.row === r).map((m) => m.from.filter((i) => v[i] !== null).length))),
    each = k.w.asSeen(names(g), "marks").map((t) => `${k.n(by[names(g).indexOf(t)]!)} for ${t}`);
  return [
    each.length > 1 && each.length < 4 && `${k.n(sum(by))} readings, one faint dot each: ${all(each)}.`,
    `${k.n(sum(by))} readings, one faint dot each.`,
  ];
}
const middle = (g: Graph): string => (setting<string>(g, "how", "") === "median" ? "median" : "average");
/** The averages that lie over the records, where the finding speaks of them. */
function averages(g: Graph): Lines {
  const mids = midsOf(g),
    word = midWord(g),
    two = mids.length === 2;
  if (!mids.length) return [];
  if (word === "overall")
    return [
      two && `Bold: each stretch taken together, ${mids.map((q) => midSaid(g, q)).join(" and ")}.`,
      `Bold: each stretch taken together, ${all(mids.map((q) => midSaid(g, q)))}.`,
      "Bold: each stretch taken together.",
    ];
  if (midGap(g, mids)) return [`Bold: the two ${word}s, ${midGap(g, mids).replace(/^[+\u2212]/, "")} apart.`];
  return [
    two && `Bold: the ${word}s, ${mids.map((q) => `${midSaid(g, q)} for ${midName(g, q)}`).join(" and ")}.`,
    two && `Bold: the ${word}s, ${mids.map((q) => `${midSaid(g, q)} for ${midPart(g, q)}`).join(" and ")}.`,
    two && `Bold: the ${word}s, ${mids.map((q) => midSaid(g, q)).join(" and ")}.`,
    `Bold: the ${word}s, ${all(mids.map((q) => midSaid(g, q)))}.`,
    `Bold: the ${mids.length} ${word}s.`,
  ];
}

function dots(k: Kit): Says {
  const { w, g, real } = k,
    dark = darkRows(g),
    of = (r: number) => real.find((m) => m.row === r),
    tell = (r: number) => (of(r) ? at(g, of(r)!) : ""),
    every = names(g),
    lone = dark.length === 1 ? of(dark[0]!) : undefined,
    other = every.length === 2 && lone ? real.find((m) => m.row !== lone.row) : undefined,
    rank = lone && real.length > 2 ? real.filter((m) => m.v! >= lone.v!).length : 0,
    low = lone && real.length > 2 ? real.filter((m) => m.v! <= lone.v!).length : 0,
    top = dated(g) ? ["latest", "earliest"] : ["highest", "lowest"],
    place1 = rank === 1 ? top[0] : low === 1 ? top[1] : "",
    joint = together(w),
    things = k.thing(real.length),
    mid = midsOf(g)[0],
    finding: Lines = [
      mid && dark.length > 0 && dark.length < 3 && `Bold: ${all(dark.map((r) => every[r]!))}, and the ${midWord(g)} of them all, ${midSaid(g, mid)}.`,
      mid && dark.length > 0 && `Bold: ${k.n(dark.length)} of them, and the ${midWord(g)}, ${midSaid(g, mid)}.`,
      mid && !dark.length && `Bold: the ${midWord(g)} of them all, ${midSaid(g, mid)}.`,
      joint && dark.length < 4 && `Bold: ${all(dark.map((r) => every[r]!))}, ${joint}.`,
      joint && `Bold: ${k.n(dark.length)} of the ${k.n(every.length)}, ${joint}.`,
      lone && other && `Bold: ${every[lone.row]} ${at(g, lone)}, against ${said(g, other)} for ${every[other.row]}.`,
      lone && other && `Bold: ${every[lone.row]} ${at(g, lone)}, against ${said(g, other)}.`,
      lone && place1 && `Bold: ${every[lone.row]} ${at(g, lone)}, the ${place1} of the ${k.n(real.length)}.`,
      ...picked(k, tell),
    ];
  if (pooled(g)) {
    const mid = middle(g),
      seen = w.asSeen(every, "marks");
    return {
      marks: readings(k),
      groups: [
        every.length < 4 && `The ${mid} of each: ${all(seen.map((t) => `${t} ${tell(every.indexOf(t))}`))}.`,
        every.length > 1 && every.length < 5 && `The ${mid} of each row: ${all(seen.map((t) => tell(every.indexOf(t)).replace(/^(?:at|on) /, "")))}.`,
        every.length === 1 && `The ${mid} of them, ${real[0] ? said(g, real[0]) : ""}.`,
        `The ${mid} of each row, ${k.n(real.length)} in all.`,
      ],
      guides: limits(w),
      finding,
    };
  }
  return {
    marks: [
      ...worked(k),
      things && real.length > 1 && `${k.n(real.length)} ${things}, one dot each.`,
      oneEach(every),
      real.length > 1 && `${k.n(real.length)} numbers, one dot each, on one scale.`,
      "One dot, on a scale.",
    ],
    guides: limits(w),
    finding,
  };
}

function pairs(k: Kit): Says {
  const { w, g, real, marks } = k,
    sides = steps(g),
    // One of the two is dark in every row, and where the finding names neither it's the later one.
    lead = darkSteps(g)[0] ?? sides.length - 1,
    others = sides.map((_, i) => i).filter((i) => i !== lead),
    first = others.at(-1)!,
    b = sides[lead]!,
    a = all(others.map((i) => sides[i]!)),
    every = names(g),
    on = (r: number, s: number) => marks.find((m) => m.row === r && m.at === s && m.v !== null),
    both = every.map((_, r) => [on(r, first), on(r, lead)] as const).filter((q): q is readonly [One, One] => !!q[0] && !!q[1]),
    up = both.filter(([p, q]) => q.v! > p.v!).length,
    down = both.filter(([p, q]) => q.v! < p.v!).length,
    n = Math.max(up, down),
    words = dated(g) ? ["later", "earlier"] : ["higher", "lower"],
    way = words[up >= down ? 0 : 1]!,
    two = others.length === 1,
    things = k.thing(every.length),
    rows = things || "rows",
    // Where the finding is about some of the rows, their names stand out.
    dark = darkRows(g).filter((r) => on(r, first) && on(r, lead)),
    joined = w.steps.groups.some((p) => p.tag === "path"),
    mid = middle(g),
    second = `${joined ? "Joined to it, the dot" : "Beside it, the dot"} for ${b}`;
  return {
    marks: pooled(g)
      ? readings(k)
      : [
          every.length > 1 && `${k.n(every.length)} ${rows}, each with a dot for ${a}.`,
          every.length > 1 && `${k.n(every.length)} ${rows}, one dot each: ${a}.`,
          every.length > 1 && `${k.n(every.length)} ${rows}, one dot each to begin with.`,
          both[0] && `The first dot is ${said(g, both[0][0])}, for ${a}.`,
          `The first dot is ${a}.`,
          "One number of the two.",
        ],
    groups: pooled(g)
      ? [`The ${mid} of each, ${a} and ${b}.`, `The ${mid} of each side of each row.`]
      : [`${second}.`, `${joined ? "Joined to it" : "Beside it"}, the second number of each row.`],
    guides: limits(w),
    finding: [
      ...averages(g),
      every.length === 1 && both[0] && `Bold: ${b} ${at(g, both[0][1])}, against ${said(g, both[0][0])} for ${a}.`,
      every.length === 1 && both[0] && `Bold: ${b} ${at(g, both[0][1])}, against ${said(g, both[0][0])}.`,
      dark.length === 1 && `Bold: ${b}, which for ${every[dark[0]!]} is ${said(g, on(dark[0]!, lead)!)} against ${said(g, on(dark[0]!, first)!)}.`,
      two && both.length === 2 && n === 2 && `Bold: ${b}, the ${way} of the two in both ${rows}.`,
      two && both.length > 1 && n === both.length && `Bold: ${b}, the ${way} of the two in all ${k.n(n)} ${rows}.`,
      two && both.length > 1 && n > both.length / 2 && `Bold: ${b}, the ${way} of the two in ${k.n(n)} of ${k.n(both.length)} ${rows}.`,
      dark.length > 1 && dark.length < 4 && `Bold: ${b}, with ${all(dark.map((q) => every[q]!))} picked out by name.`,
      `Bold: ${b}.`,
      ...picked(k, () => ""),
    ],
  };
}

function lines(k: Kit): Says {
  const { w, g, real } = k,
    every = names(g),
    many = every.length,
    line = w.steps.groups.some((p) => p.tag === "path" && !/\bgx-(?:lead|grid)\b/.test(p.cls)),
    dotted = setting<string>(g, "each", "") === "dot",
    thing = dotted && k.thing(2) !== "dots" ? k.thing(real.length) : "",
    kind = !dotted ? k.thing(many) : "",
    run = (r: number) => along(g, real, r),
    ends = (r: number) => {
      const l = run(r);
      return l.length > 1 ? [l[0]!, l.at(-1)!] : [];
    },
    [from, to] = many === 1 ? ends(0) : [],
    span = from && to && spot(g, from.at) && spot(g, to.at) ? `from ${spot(g, from.at)} to ${spot(g, to.at)}` : "",
    count = `${k.n(real.length)} ${thing || (pooled(g) ? "averages" : "numbers")}`,
    lot = many > 1 && many < 5 ? `One line each for ${all(every)}.` : "",
    dark = darkRows(g),
    col = g.col("at"),
    along1 = /\d/.test(what(w, "at")) ? "" : what(w, "at"),
    /* "in April 2023", "in 1580", "for 125 Hz", "at week 5", and "at 160" after "at nitrogen applied 120" */ where = (
      m: One,
      again = false,
    ): string => {
      const p = spot(g, m.at);
      // A line with a hole in it is passed over for the next.
      return !p
        ? "undefined"
        : col?.levels
          ? `for ${p}`
          : col?.type === "date"
            ? `${/\d:\d/.test(p) ? "at" : /^\d{1,2} \p{L}/u.test(p) ? "on" : "in"} ${p}`
            : m.at !== null && yearSaid(g, m.at)
              ? `in ${p}`
              : `at ${!along1 || (again && size(along1) > 1) ? p : counted(along1, p)}`;
    },
    marked = setting<string[]>(g, "darkAt", []).flatMap(
      (p) => real.find((m) => (dark.length ? dark.includes(m.row) : true) && place(g, m.at) === p) ?? [],
    ),
    printed = marked.filter((m) => w.texts("finding").some((t) => t.startsWith(show(g, m.v!, true)) || t.startsWith(said(g, m, true)))),
    lone = dark.length === 1 || many === 1 ? (dark[0] ?? 0) : -1,
    path = lone >= 0 ? ends(lone) : [],
    who = many > 1 && lone >= 0 ? `${every[lone]}, ` : "",
    // The highest or the lowest of the only line, where it is one of the marks picked out or the title gives its number.
    title = w.G.words(w.r.title),
    in1 = (m: One) => new RegExp(`(?<![\\d.,])${said(g, m, true).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\d]|[.,]\\d)`).test(title),
    end1 = (which: "max" | "min"): One | undefined => {
      const v = Math[which](...real.map((m) => m.v!)),
        l = real.filter((m) => m.v === v);
      return l.length === 1 && real.length > 2 ? l[0] : undefined;
    },
    peak = many === 1 && printed.length < 2 ? [end1("max"), end1("min")].findIndex((m) => m && (printed.length ? printed[0] === m : in1(m))) : -1,
    top = peak < 0 ? undefined : end1(peak ? "min" : "max")!,
    // A line that climbs or falls between its two ends and comes back is told by how far it got.
    far =
      many === 1 && path.length === 2
        ? [end1("max"), end1("min")].find((m) => m && path.every((q) => Math.abs(q!.v! - m.v!) > Math.abs(path[0]!.v! - path[1]!.v!) + 1e-9))
        : undefined,
    finding: Lines = [
      ...averages(g),
      top && `Bold: ${said(g, top)} ${where(top)}, the ${peak ? "lowest" : "highest"} of the ${k.n(real.length)}.`,
      top && `Bold: ${said(g, top)} ${where(top, true)}, the ${peak ? "lowest" : "highest"} of the ${k.n(real.length)}.`,
      printed.length > 0 && printed.length < 4 && `Bold: ${who}${all(printed.map((m, i) => `${said(g, m)} ${where(m, i > 0)}`))}.`,
      printed.length > 0 && printed.length < 4 && `Bold: ${who}${all(printed.map((m) => `${said(g, m)} ${where(m, true)}`))}.`,
      far && `Bold: the line, reaching ${said(g, far)} ${where(far)}.`,
      far && `Bold: the line, reaching ${said(g, far)} ${where(far, true)}.`,
      far && `Bold: the line, reaching ${said(g, far)} on the way.`,
      path.length === 2 &&
        `Bold: ${who || "the line, "}from ${said(g, path[0]!)} ${where(path[0]!)} to ${said(g, path[1]!)} ${where(path[1]!, true)}.`,
      path.length === 2 && `Bold: ${who || "the line, "}from ${said(g, path[0]!)} at the start to ${said(g, path[1]!)} at the end.`,
      path.length === 2 && `Bold: ${who || "the line, "}from ${said(g, path[0]!, true)} at the start to ${said(g, path[1]!)} at the end.`,
      ...picked(k, () => ""),
    ];
  if (pooled(g)) {
    const mid = middle(g),
      step = what(w, "at");
    return {
      marks: readings(k),
      groups: [
        lot && `${lot.slice(0, -1)}, through the ${mid}s.`,
        // "In order of", and not "at each": the step is what the scale is called, such as "days after opening".
        step && size(step) < 5 && `${many === 1 ? "The line joins the" : "Each line joins its"} ${mid}s in order of ${step}.`,
        many === 1 ? `The line joins the ${mid}s.` : `Each line joins the ${mid}s of one group.`,
      ],
      guides: limits(w),
      finding,
    };
  }
  // At a width where a dot for every number has no room the line itself is the start, so nothing is said of dots or of what joins them.
  const wide = w.on.includes("groups");
  return {
    marks:
      line && wide
        ? [...worked(k), lot && !thing && many < 4 && `${count}, one dot each, for ${all(every)}.`, `${count}, one dot each.`]
        : [
            ...worked(k, "point"),
            ...(line && many > 1
              ? [many < 5 && `${count} for ${all(every)}.`, kind && `${count} for ${k.n(many)} ${kind}.`, `${count}, for ${k.n(many)} lines.`]
              : []),
            ...(many > 1
              ? [
                  kind && !lot && `${k.n(many)} ${kind}, one line each.`,
                  lot,
                  kind && `${k.n(many)} ${kind}, one line each.`,
                  `${k.n(many)} lines, ${count} in all.`,
                ]
              : [
                  span && !line && `One line through ${count}, ${span}.`,
                  span && `${count}, ${span}.`,
                  !line && `One line through ${count}.`,
                  `${count}, in order.`,
                ]),
          ],
    groups: line
      ? [
          lot && `Joined in order, ${lot.charAt(0).toLowerCase()}${lot.slice(1)}`,
          lot,
          many > 1 && `Joined in order, one line for each ${k.thing(1) && !dotted ? k.thing(1) : "name"}.`,
          size(what(w, "at")) < 6 && what(w, "at") && `Joined in order of ${what(w, "at")}.`,
          "Joined in order by a line.",
        ]
      : [],
    guides: limits(w),
    finding,
  };
}

function shares(k: Kit): Says {
  const { w, g, real } = k,
    pct = setting(g, "pct", false),
    every = names(g),
    val = (m: One) => {
      const l = w.texts("groups").concat(w.texts("finding"));
      const t = `${number(share(g, m)!, pct ? setting(g, "dp", 0) : 0)}%`;
      return l.some((q) => q.startsWith(t)) ? t : "";
    },
    of = (r: number) => real.find((m) => m.row === r),
    each = !pct && real.every((m) => m.of && m.of <= 100),
    seen = w.asSeen(every, "marks"),
    total = pct ? 0 : sum(real.map((m) => m.of ?? 0)),
    file = k.made === "share" && total ? `${k.n(total)} rows of the data file` : "",
    sizes = real.map((m) => m.of ?? 0),
    rows = k.thing(every.length) || "rows";
  return {
    marks: [
      file && each && `${file}, one thin line each.`,
      file && !each && `${file} in ${k.n(every.length)} rows, each thin line 1% of its row.`,
      each &&
        every.length < 5 &&
        `One thin line for everything counted: ${all(seen.map((t) => k.n(sizes[real.findIndex((m) => m.row === every.indexOf(t))] ?? 0)))}.`,
      each && "One thin line for everything counted.",
      !each && every.length > 1 && `${k.n(every.length)} ${rows}, each thin line 1% of its row.`,
      !each && "Each thin line is 1%.",
    ],
    groups: [
      every.length < 5 &&
        `The share of each: ${all(seen.map((t) => `${t} ${of(every.indexOf(t)) ? at(g, of(every.indexOf(t))!).replace(/^at .*$/, `at ${val(of(every.indexOf(t))!)}`) : ""}`))}.`,
      every.length < 5 && `The coloured lines are the share: ${all(seen.map((t) => (of(every.indexOf(t)) ? val(of(every.indexOf(t))!) : "")))}.`,
      "The coloured lines are the share.",
    ],
    guides: limits(w),
    finding: picked(k, (r) => (of(r) && val(of(r)!) ? `at ${val(of(r)!)}` : "")),
  };
}

function wholes(k: Kit): Says {
  const { w, g, real } = k,
    parts = steps(g),
    every = names(g),
    dark = darkSteps(g),
    counted = !setting<string>(g, "unit", "").includes("%") && real.every((m) => Number.isInteger(m.v)),
    total = sum(real.map((m) => m.v!)),
    of = (s: number) => real.find((m) => m.at === s && (every.length === 1 || darkRows(g).includes(m.row) || !darkRows(g).length)),
    pct = (m: One) => `${number((100 * m.v!) / sum(real.filter((q) => q.row === m.row).map((q) => q.v!)))}%`,
    printed = (m: One) => {
      const l = w.texts("groups").concat(w.texts("finding"), w.texts("marks")),
        [a, b] = [said(g, m), pct(m)];
      return l.some((t) => t === a || t.includes(`${a} `) || t.endsWith(` ${a}`)) ? a : l.some((t) => t.includes(b)) ? b : a;
    },
    joint = together(w),
    told = dark.flatMap((s) => (of(s) ? [`${parts[s]} at ${printed(of(s)!)}`] : [])),
    finding: Lines = [
      joint && dark.length < 4 && `Bold: ${all(dark.map((s) => parts[s]!))}, ${joint}.`,
      joint && `Bold: ${k.n(dark.length)} of the ${k.n(parts.length)} parts, ${joint}.`,
      every.length > 1 &&
        dark.length === 1 &&
        every.length < 4 &&
        `Bold: ${parts[dark[0]!]}, ${all(
          w.asSeen(every, "marks").flatMap((t) => {
            const m = real.find((q) => q.at === dark[0] && every[q.row] === t);
            return m ? [`${printed(m)} for ${t}`] : [];
          }),
        )}.`,
      every.length === 1 && dark.length > 0 && dark.length < 4 && `Bold: ${all(told)}.`,
      dark.length > 0 && dark.length < 5 && `Bold: ${all(dark.map((s) => parts[s]!))}.`,
      dark.length > 0 && `Bold: ${k.n(dark.length)} of the ${k.n(parts.length)} parts.`,
      ...(dark.length ? [] : picked(k, () => "")),
    ];
  if (every.length === 1)
    return {
      marks: [
        ...worked(k),
        counted && `${k.n(real.length)} parts of one whole, ${k.n(total)} in all.`,
        `${k.n(real.length)} parts of one whole, one dot each.`,
      ],
      groups: [],
      guides: limits(w),
      finding,
    };
  return {
    marks: [
      every.length < 5 && `One row each for ${all(w.asSeen(every, "marks"))}, each thin line 1% of its whole.`,
      `${k.n(every.length)} wholes, one row each. Each thin line is 1%.`,
      `${k.n(every.length)} wholes, one row each.`,
    ],
    groups: [parts.length < 6 && `Each row is parted into ${all(parts)}.`, `Each row is parted into ${inWords(parts.length)}.`],
    guides: limits(w),
    finding,
  };
}

function cloud(k: Kit): Says {
  const { w, g, real } = k,
    n = real.filter((m) => m.at !== null).length,
    every = names(g),
    grouped = every.length > 1 && every.length < n,
    dark = darkRows(g),
    [x, y] = [what(w, "at"), what(w, "v")],
    placed = size(x) < 6 && size(y) < 6 && x && y ? `Each dot stands at its ${x} and its ${y}.` : "",
    // The straight line belongs to no group.
    fit = setting(g, "fit", false) && w.steps.guides.some((p) => /\bgx-s-ink\b/.test(p.cls)),
    many = (r: number) => real.filter((m) => m.row === r && m.at !== null).length,
    line = g.val("at"),
    v = g.val("v"),
    lean = sum(real.map((m) => (m.at === null ? 0 : (m.at - mean(line)) * (m.v! - mean(v))))),
    lot = `${n === 2 ? "both" : `all ${k.n(n)}`} ${k.thing(n) || "dots"}`;
  return {
    marks: [
      k.thing(2) && k.thing(2) !== "dots" ? x && y && `${k.n(n)} ${k.thing(n)}, one dot each, placed by ${x} and ${y}.` : false,
      k.thing(2) && k.thing(2) !== "dots" ? `${k.n(n)} ${k.thing(n)}, one dot each.` : `${k.n(n)} dots, one for each pair of numbers.`,
    ],
    groups: grouped ? [every.length < 5 && `Two shades for the groups: ${all(every)}.`] : [placed],
    guides: [fit && "The line is the straight line that fits the dots best.", ...limits(w)],
    finding: [
      grouped && dark.length === 1 && `Bold: ${every[dark[0]!]}, ${k.n(many(dark[0]!))} of the ${k.n(n)} ${k.thing(n) || "dots"}.`,
      grouped && dark.length === 1 && `Bold: ${every[dark[0]!]}, ${k.n(many(dark[0]!))} of the ${k.n(n)} dots.`,
      ...picked(k, () => ""),
      !dark.length && fit && lean && `Bold: ${lot}. The line ${lean > 0 ? "rises" : "falls"} as ${x} goes up.`,
      !dark.length && fit && lean && `Bold: ${lot}. The line ${lean > 0 ? "rises" : "falls"} from left to right.`,
      (!dark.length || !grouped) && `Bold: ${lot} together.`,
    ],
  };
}

/** Events at their dates. Nothing was measured, so a mark has a day and no number. */
function dates(k: Kit): Says {
  const { w, g } = k,
    on = k.marks.filter((m) => m.at !== null),
    days = on.map((m) => m.at!),
    how = dateShow(g.val("at")),
    span = days.length > 1 ? `from ${date(Math.min(...days), how)} to ${date(Math.max(...days), how)}` : "",
    things = k.thing(on.length) || "events",
    of = (r: number) => on.find((m) => m.row === r)?.at ?? null;
  return {
    marks: [span && `${k.n(on.length)} ${things}, each at its date, ${span}.`, `${k.n(on.length)} ${things}, each at its date.`],
    guides: limits(w),
    finding: picked(k, (r) => {
      const t = of(r) === null ? "" : date(of(r)!, how);
      return t && `${/\d:\d/.test(t) ? "at" : /^\d{1,2} \p{L}/u.test(t) ? "on" : "in"} ${t}`;
    }),
  };
}

/** The student's own graph in the engine's hand. Its numbers were read off that graph, and nobody knows how they were worked out. */
function own(k: Kit): Says {
  const { w, g, real } = k,
    drawn = setting<string[]>(g, "drawn", []),
    every = names(g),
    is = (...l: string[]) => drawn.length > 0 && drawn.every((d) => l.includes(d)),
    lined = is("line", "line with marks"),
    boxes = is("boxes"),
    mark = is("bars") || is("bins") ? "bar" : is("pieces") ? "piece" : drawn.some((d) => /^(?:bars|bins|pieces|boxes)$/.test(d)) ? "mark" : "dot",
    n = k.n(real.length),
    lead = darkRows(g).map((r) => every[r]!),
    many = every.length > 1,
    lot = many && every.length < 5 ? all(every) : "",
    laterLines = lined && w.steps.groups.some((p) => p.tag === "path"),
    bars = w.steps.guides.some((p) => /\bgx-whisk\b/.test(p.cls)),
    held = limits(w),
    // One set by itself: the few of its marks that are picked out, or all of them.
    shades = w.scene.hits.shade,
    strong = shades.filter((q) => q === "strong").length,
    marks1 = boxes ? "boxes" : `${mark}s`,
    some = w.bold().map((q) => q.title),
    few =
      many || !strong
        ? []
        : strong < shades.length
          ? [strong < 4 && some.length === strong && `Bold: ${all(some)}.`, `Bold: ${k.n(strong)} of the ${k.n(shades.length)} ${marks1}.`]
          : [strong === 1 ? `Bold: the one ${mark}.` : `Bold: ${strong === 2 ? "both" : `all ${k.n(strong)}`} ${marks1}.`],
    fitted = w.steps.guides.some((p) => /\bgx-s-ink\b/.test(p.cls)) || !!g.r.set?.guideName0;
  return {
    marks: boxes
      ? ["Each box is the middle half of its readings.", "Each box holds the middle half."]
      : lined && !laterLines
        ? [
            lot && `One line each for ${lot}, read off the original graph.`,
            lot && `One line each for ${lot}.`,
            many ? `${k.n(every.length)} lines through ${n} readings.` : `One line through ${n} readings.`,
          ]
        : [
            is("bins") && `${n} bars, each as long as the number of readings in it.`,
            is("pieces") && lot && `${n} pieces for ${lot}, read off the original graph.`,
            is("bars") && lot && `${n} bars for ${lot}, read off the original graph.`,
            `${n} ${mark}s, read off the original graph.`,
          ],
    groups: boxes
      ? ["The line across each box is its median."]
      : laterLines
        ? [lot && `Joined in order, one line each for ${lot}.`, "Joined in order by a line."]
        : [],
    guides: [
      bars && !held.length && !fitted && "The thin lines are the error bars.",
      ...held.map((t, i) => (bars && i < 2 ? `The thin lines are the error bars. ${String(t)}` : t)),
      ...held,
      bars && "The thin lines are the error bars.",
      fitted && !held.length && w.texts("guides")[0] && `The line across them is “${w.texts("guides")[0]}”.`,
      fitted && "The line across them is from the original graph.",
    ],
    finding: [
      ...(lined ? (lines(k).finding ?? []) : []),
      many && lead.length > 0 && lead.length < 4 && `Bold: ${all(lead)}.`,
      many && lead.length > 0 && `Bold: ${k.n(lead.length)} of the ${k.n(every.length)}.`,
      ...few,
    ],
  };
}

/** "at week 5", and "at 8 months from the start" or "at 1 day after opening" where the scale's name says what is counted along it. */
function counted(name: string, p: string): string {
  const m = /^((?:\p{L}+ )?\p{L}+?)(ies|(?<=ss|sh|ch|x)es|(?<![suiSUI])s)(?=$| (?:after|since|from|before|past|until|into|of|in|to)\b)/u.exec(name);
  if (!m || !/^[\d.,]+$/.test(p)) return `${name} ${p}`;
  return `${p} ${p === "1" ? m[1]! + (m[2] === "ies" ? "y" : "") + name.slice(m[0].length) : name}`;
}

export function asked(w: Told): Says {
  const k = kitOf(w);
  if (w.set("theirs")) return own(k);
  const says = shaped(k),
    to = noted(w.G, k.real);
  // Where nothing is drawn darker the last thing to come in may be a note.
  return shapeOf(w.G) === "dates" || to?.m.v === undefined || to.m.v === null
    ? says
    : {
        ...says,
        finding: [
          ...(says.finding ?? []),
          names(w.G)[to.m.row] && `The note is on ${names(w.G)[to.m.row]} ${at(w.G, to.m)}.`,
          `The note is on the one ${at(w.G, to.m)}.`,
        ],
      };
}
function shaped(k: Kit): Says {
  const { w } = k;
  switch (shapeOf(w.G)) {
    case "lines":
      return lines(k);
    case "pairs":
    case "sides":
      return pairs(k);
    case "shares":
      return shares(k);
    case "whole":
      return wholes(k);
    case "cloud":
      return cloud(k);
    case "dates":
      return dates(k);
    default:
      return dots(k);
  }
}
