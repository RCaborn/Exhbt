import type { Fact } from "../recipe";
import {
  BIG,
  cap,
  EDGE,
  endNames,
  ends,
  fitRows,
  flag,
  flank,
  fronted,
  held,
  lighter,
  listed,
  missing,
  noteWords,
  path,
  R,
  rowsOf,
  saidTwice,
  short,
  topRow,
  turned,
  under,
  upright,
  whenSaid,
  PLACES,
  type Pt,
  type Tag,
} from "./kit";
import type { Behind, Reading } from "./columns";
import { wordNumber } from "../written";
import { wentPast } from "../gates";
import { low as lowered } from "../laid";
import { apart, clump, r1, radius } from "./marks";
import { cuts, hit, meet, type Box } from "./place";
import { frame, leftAxis, leftRoom, seg, tickSize } from "./plane";
import { decades, decadeTicks, endTicks, mean, nice, ownEnds, scale, startsAt, ticks, dateTicks, times, wide, type Tick } from "./scale";
import { LEAD, type Graph, type Line, type Scene, type Shade } from "./scene";
import { match, valueOn } from "./slice";
import { holes, indexed, large, namedLines, noZero, shares, sharesSaid, stepsNamed, tells, tellsOne, type Both } from "./tells";
import { momentAt, onward, stepsBy } from "./aims";
import { reachOf, shows, whiskers, withSpread } from "./whisker";
import { asYears, bared, brief, date, dateShow, day, forEach, lettered, number, saysNumber, unit, unsigned, wrap, type Measure } from "./text";

/**
 * Tables with something along the bottom: a line for each row ("run"), or two numbers against each other ("points").
 * A blank step breaks the line and is said. Every point is drawn and every line is named where it ends.
 */
type Spot = { i: number; x: number; v: number };
type Ln = { k: number; name: string; col: string; at: { i: number; x: number; v: number | null }[] };

/** Which scales go by how many times more: the recipe's own choice, or, where it doesn't say, code's rule. Never with a value at or under nothing, and never of the drawing's own accord where there is a limit to be over or under: how far over is a distance, and this scale would squeeze it to nothing. */
export function logs(g: Graph, ys: number[], steps: number[]): { x: boolean; y: boolean } {
  const l = g.r.log;
  return {
    y: ys.length > 0 && ys.every((v) => v > 0) && (l ? l.includes("y") : wide(ys) && !(g.r.guide?.kind === "level" && g.r.guide.axis !== "x")),
    x:
      steps.length > 1 &&
      steps.every((v) => v > 0) &&
      (l ? l.includes("x") || grows(g, steps) > 1 : grows(g, steps) > 1 || (g.r.small === "points" && wide(steps))),
  };
}
/** How many times more each step along is, where they are far enough apart to need it. Weeks 1, 2 and 4 stay as far apart as they were. */
const grows = (g: Graph, steps: number[]) => {
  const k = times(steps),
    of = `${g.name(g.r.x!)} ${g.col(g.r.x)?.unit ?? ""}`;
  return k > 1 && steps.at(-1)! / steps[0]! >= (/\b(?:years?|months?|weeks?|days?|hours?|h|minutes?|mins?|seconds?|s|age|time)\b/i.test(of) ? 30 : 8)
    ? k
    : 0;
};
/** "Each grid line is 10 times the one below", once. "Each step up" was read as a step of what was tested, and what was tested went up in steps of its own. */
const timesSaid = (
  s: Scene,
  up: boolean,
  along: number,
  flip = false,
  /** The first step above nothing, where the steps begin at nothing. */ after = "",
) => {
  if (s.words && (up || along))
    s.said.push(
      up
        ? `Each grid line is 10 times the one ${flip ? "above" : "below"}`
        : along === 2
          ? `Along the bottom, each step${after} doubles`
          : `Along the bottom, each step${after} is ${number(along, along % 1 ? 1 : 0)} times the last`,
    );
};
const legible = (t: string, all: readonly string[]) =>
  /^\d{5,}$/.test(t) || (/^\d{4}$/.test(t) && !all.every((q) => /^(?:1[4-9]|20)\d\d$/.test(q)) && all.some((q) => /^\d{5,}$/.test(q)))
    ? number(Number(t))
    : t;

/** `behind`: every reading the points are averages of, drawn small and light in its own column. */
export function run(s: Scene, g: Graph, behind?: Behind) {
  const r = g.r,
    xc = g.col(r.x)!,
    by = g.col(r.by),
    f = g.fact(r.mark),
    sign = g.drops ? -1 : 1,
    z = tickSize(s),
    X = g.val(r.x!).map((v) => (v === null || !xc.at ? v : (xc.at[v] ?? v))),
    y0 = g.col(r.y[0])!;
  const at = (col: string, want: (i: number) => boolean) => {
    const V = g.val(col);
    return Array.from({ length: g.n }, (_, i) => i)
      .filter((i) => want(i) && X[i] !== null)
      .map((i) => ({ i, x: X[i]!, v: V[i] === null ? null : V[i]! * sign }))
      .sort((a, b) => a.x - b.x);
  };
  const every: Ln[] = by?.levels
    ? by.levels
        .map((l, k) => ({ k, name: by.levels!.length === 1 ? "" : g.called(l, by.name), col: r.y[0]!, at: at(r.y[0]!, (i) => by.v![i] === k) }))
        .filter((l) => l.at.length)
    : r.y.slice(0, 2).map((n, k) => ({ k, name: r.y.length > 1 ? short(g.name(n)) : "", col: n, at: at(n, () => true) }));
  const lines = every.filter((l) => l.at.some((q) => q.v !== null)),
    many = lines.length > 1,
    col = (k: number) => every.find((l) => l.k === k)!.col,
    steps = [...new Set(every.flatMap((l) => l.at.map((q) => q.x)))].sort((a, b) => a - b),
    lvl = (i: number) => by?.v?.[i] ?? -1,
    lvlOf = (i: number) => every.find((l) => l.at.some((q) => q.i === i))!.k;

  // A line on its own is named by the title or by its scale. Where neither says it, the words behind the press do.
  if (by?.levels?.length === 1) {
    const own = g.called(by.levels[0]!, by.name),
      seen = `${g.words(r.title)} ${g.name(r.y[0]!)} ${g.words(r.note)} ${r.tested ?? ""}`.toLowerCase();
    if (
      !own
        .toLowerCase()
        .split(/[^\p{L}\d]+/u)
        .filter((w) => w.length > 2)
        .every((w) => seen.includes(w.replace(/s$/, "")))
    )
      s.asides.push(`The line is "${own}"`);
  }

  // Who is strong: the one or two the recipe names, or else whoever the marked number is about. Where two are compared the other is drawn in the lighter shade, and the rest are quiet.
  const chosen = by
      ? g.leads()
      : r.strongs?.length || r.strong !== undefined
        ? every
            .filter((l) => (r.strongs ?? [r.strong ?? ""]).some((w) => w && [l.name, l.col].some((n) => n.toLowerCase() === w.toLowerCase())))
            .map((l) => l.k)
        : null,
    told = chosen && (chosen.length || r.strong === "" || !r.strongs?.length) ? chosen.filter((k) => lines.some((l) => l.k === k)) : null;
  const inTitle = r.facts
      .filter(
        (q) =>
          ["value", "min", "max"].includes(q.kind) &&
          q.id !== f?.id &&
          `${r.title} ${r.note ?? ""}`.includes(`{${q.id}}`) &&
          (told || f?.kind === "value"),
      )
      .flatMap((q) => rowsOf(g, q))
      .slice(0, told ? 4 : f && r.title.includes(`{${f.id}}`) ? 1 : 2),
    sets = [...inTitle, ...rowsOf(g, f)],
    hotRows = new Set(sets.flat());
  const overall =
    !told?.length &&
    many &&
    !!by &&
    r.facts.some((q) => q.kind === "mean" && q.where) &&
    (f?.kind === "mean" || (ends(f) && g.fact(f!.parts![0])?.kind === "mean"));
  const named = f?.cols.includes(r.by ?? "") || by ? [...new Set(sets.map((q) => (q.length ? lvl(q[0]!) : -1)))].filter((k) => k >= 0) : [],
    noted = g.noted(),
    notedLine = noted ? every.find((l) => (noted.col ? l.col === noted.col : true) && l.at.some((q) => noted.rows.includes(q.i)))?.k : undefined;
  const lead =
      overall || !many
        ? -1
        : by
          ? (named.at(-1) ?? notedLine ?? -1)
          : r.strong === ""
            ? -1
            : f && r.y.includes(f.cols[0]!)
              ? r.y.indexOf(f.cols[0]!)
              : (notedLine ?? 1),
    leads = told ? told : lead >= 0 ? [lead] : [],
    second =
      leads.length !== 1 || !many
        ? -1
        : r.steps && lines.length === 2
          ? (lines.find((l) => l.k !== leads[0])?.k ?? -1)
          : named.length === 2
            ? named.find((k) => k !== leads[0])!
            : !by && !told
              ? 1 - leads[0]!
              : -1;
  // Two lines are never the same shade, so that each can be followed where they cross and matched to its name. Where nobody is picked out, or two are, the one the title names first is dark and the other light, both as heavy. Three or more that nobody is picked out of keep one shade as long as they stay apart. Where they cross or touch, the first one named is dark, the others the title is about are light, and the rest grey.
  const level = overall || !many || leads.length === 1 ? [] : leads.length ? lines.filter((l) => leads.includes(l.k)) : lines,
    told2 = namedLines(
      g.words(r.title),
      level.map((l) => l.name),
      r.strongs,
    ),
    met = level.length > 2 ? meetings(level) : [],
    front =
      level.length === 2 || met.some((n) => n > 0)
        ? /* The recipe has the dark one first. */ ((leads.length > 1 && r.strongs
            ? level.find((l) => [by?.levels?.[l.k], l.name, l.col].some((n) => n?.toLowerCase() === r.strongs![0]!.toLowerCase()))?.k
            : undefined) ??
          level[told2.first]?.k ??
          (level.some((l) => l.k === notedLine) ? notedLine : undefined) ??
          leads[0] ??
          level[met.length ? met.indexOf(Math.max(...met)) : 0]!.k)
        : undefined,
    aside = (k: number) => level.length > 2 && told2.first >= 0 && !told2.about[level.findIndex((l) => l.k === k)];
  const alone = !!behind && !many,
    shade = (k: number): "strong" | "soft" | "quiet" =>
      !many
        ? "soft"
        : front !== undefined && level.some((l) => l.k === k)
          ? k === front
            ? "strong"
            : aside(k)
              ? "quiet"
              : "soft"
          : leads.includes(k)
            ? "strong"
            : k === second
              ? "soft"
              : overall || leads.length
                ? "quiet"
                : "soft";

  const full = lines.flatMap((l) => l.at.filter((q): q is Spot => q.v !== null)),
    spot = new Set<number>(overall ? [] : one(full, hotRows, f, g, sign)),
    noteRow = noted ? full.find((q) => noted.rows.includes(q.i))?.i : undefined;
  /* The title's own point is marked, and the note stands by another: that one reads as its neighbours do. */ const apart =
    noteRow !== undefined && spot.size > 0 && !spot.has(noteRow);
  if (noteRow !== undefined && !overall) spot.add(noteRow);
  // More steps are drawn than the write-up gave. The ones it gave are marked and have their number, and no other has.
  const given = r.steps ? new Set(r.steps.flatMap((id) => rowsOf(g, g.fact(id) ?? undefined).flat())) : null;
  if (given) for (const q of full) if (given.has(q.i)) spot.add(q.i);
  const flat = g.lines().map((v) => v * (sign < 0 ? Math.sign(v) || 1 : 1)),
    levels = r.guide?.axis === "x" ? [] : flat,
    across = r.guide?.kind === "level" && r.guide.axis === "x" ? place(g, xc, X, steps, flat.at(-1)) : null;
  // Each average's own spread, where the table gives it, on up to three lines: more would be a fence. Among its readings a line has none, and a tile has no words to say what one is.
  const reaches = !behind && !overall && s.words && !s.tall && lines.length < 4 ? lines.map((l) => ({ l, of: reachOf(g, l.col, sign) })) : [],
    thin =
      reaches.length && reaches.every((q) => q.of)
        ? reaches.flatMap(({ l, of }, j) => l.at.flatMap((q) => (q.v === null ? [] : [{ i: q.i, k: l.k, x: q.x, j, to: of!(q.i) }])))
        : [],
    /* A line that climbs thirty times over stands on a scale of tens, which has no nothing for one to reach past. */ spans =
      thin.some((q) => q.to[0] <= 0) && (r.log || full.some((q) => full.some((k) => k.v > 30 * Math.abs(q.v))))
        ? []
        : thin.length &&
            !shows(
              s,
              g,
              r.y[0]!,
              thin.map((q) => q.to),
              (Math.max(...thin.map((q) => q.to[1])) - Math.min(...thin.map((q) => q.to[0]))) * 0.02,
            )
          ? []
          : thin;
  const vals = [...full.map((q) => q.v), ...spans.flatMap((q) => q.to), ...levels, ...(behind?.readings ?? []).map((q) => q.v * sign)],
    measured = full.filter((q) => !/^[<\u2264]/.test(g.col(col(lvlOf(q.i)))?.say?.[q.i] ?? "")).map((q) => q.v),
    /* Ten times more a step suits a line that itself climbs so far. Small groups under a large one are no reason to flatten the large one's fall. */ steep =
      lines
        .filter((l) => !leads.length || leads.includes(l.k))
        .some((l) => {
          const v = l.at.flatMap((q) => (q.v !== null && q.v > 0 ? [q.v] : []));
          return v.length > 1 && Math.max(...v) > 30 * Math.min(...v);
        }),
    L = logs(
      g,
      (steep && wide([...measured, ...levels])) || r.log ? vals : [1],
      xc.levels && !xc.at ? xc.levels.map((t) => Number(t.replace(/,/g, "")) || 0) : steps,
    ),
    mult = grows(g, xc.levels && !xc.at ? xc.levels.map((t) => Number(t.replace(/,/g, "")) || 0) : steps),
    logX = L.x && steps[0]! > 0 && (!xc.levels || !!xc.at);
  const own = L.y || r.flip || sign < 0 ? null : ownEnds(g.title(r.y[0]!), vals),
    below = !!r.flip && vals.every((v) => v <= 0),
    lab = labels(xc, steps, g);
  // Doses of 0, 1, 10 and 100: true to the numbers, the first three would lie on top of each other on a phone. Steps that are each as many times the last stand evenly then, at every width, and nothing one step before them.
  const over0 = (xc.levels && !xc.at) || logX ? [] : steps[0] === 0 ? steps.slice(1) : steps,
    tight = (290 * Math.min(...steps.slice(1).map((v, i) => v - steps[i]!))) / (steps.at(-1)! - steps[0]!),
    crowd = steps.length > 2 && tight < 8 + 7 * lab.all[1]!.length ? times(over0) : 0;
  // Where the words say that the number changed by a large share, "halved" or "up 40%", the scale starts at nothing, so that the line falls as far as they say it did. A small share stays on a scale that is cut, with as much room under the line as it falls, and the page says so: "lost 9%" is a line nobody can see fall from nothing. Nothing on a scale of °C, of years or of an index is no amount, and there it stays.
  const parts100 = [...(xc.unit === "%" || lab.all.some((t) => t.includes("%")) ? lab.all : []), ...(y0.unit === "%" ? [] : [g.limit()])].flatMap(
      (t) => (t.match(/\d+(?:\.\d+)?/g) ?? []).map(Number),
    ),
    drawn1 = lines.map((l) => l.at.filter((q): q is Spot => q.v !== null)),
    said1 = !L.y && !own && !r.flip && Math.min(...vals) > 0 ? sharesSaid(`${g.words(r.title)} ${g.words(r.note)}`, y0.unit === "%", parts100) : [],
    climbs =
      Math.max(
        ...drawn1.map((l) => {
          const v = l.map((q) => q.v);
          return Math.max(...v) - Math.min(...v);
        }),
      ) >=
      shape(vals, false, s, false, false, true).hi / 5,
    from0 =
      climbs &&
      !noZero(g.title(r.y[0]!), y0.unit) &&
      !indexed(
        g.title(r.y[0]!),
        drawn1.map((l) => l.map((q) => q.v)),
        y0.unit,
      ) &&
      shares(
        said1.filter((q) => large(q.k)),
        drawn1,
      ),
    /* The words give a share and the scale is cut, so where it starts stays in view. */ keep1 = !from0 && shares(said1, drawn1);
  const geo = own
    ? { lo: own[0], hi: own[1], cut: false, ticks: endTicks(own).filter((_, i, l) => l.length < 7 || !(i % 2)) }
    : shape(
        vals,
        L.y,
        s,
        !!r.flip && !below,
        !!r.flip && PLACES.test(g.name(r.y[0]!)),
        from0,
        /* A loss of 13% that ends on the floor of the picture looks like the whole of it. */ keep1,
      );

  // Where the numbers are typed 13:08, so are the scale's.
  if (full.length && full.every((q) => /^\d{1,3}:[0-5]\d(?:\.\d+)?$/.test(g.col(col(lvlOf(q.i)))?.say?.[q.i] ?? "")))
    geo.ticks = geo.ticks.map((t) => {
      const m = Math.round(t.v * 60);
      return { v: t.v, text: `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}` };
    });

  // One line with few points prints each number at its point and needs no scale, as long as every number finds a clear place.
  const title =
      !by && r.y.length > 1
        ? r.names.scale
          ? g.col(r.y[1]!)?.unit === y0.unit
            ? g.headed(r.names.scale, y0.unit)
            : r.names.scale
          : g.col(r.y[1]!)?.unit === y0.unit
            ? (y0.unit ?? "")
            : ""
        : g.title(r.y[0]!),
    measure0 = /^value$/i.test(title.replace(/,(?!\d).*$/, ""))
      ? (y0.unit ?? "")
      : /* The page's title opens with these very words. */ title && g.words(r.title).toLowerCase().startsWith(title.toLowerCase())
        ? ""
        : title,
    measure = s.words ? turned(g, measure0) : measure0;
  const bareUnit = !!measure && lettered(y0.unit) && (!!by || r.y.length < 2 || g.col(r.y[1]!)?.unit === y0.unit),
    text = (q: Spot, k: number, spoken = false) => g.print(col(k), q.i, bareUnit && !spoken),
    /* A number printed large has its unit beside it. One no larger than its neighbours reads as they do. */ loud = (q: Spot, k: number) =>
      text(q, k, brief(y0.unit) && !s.mute),
    lineOf = (i: number) => every.find((l) => l.at.some((q) => q.i === i))!;
  // The times between two steps that neither of them covers.
  const gone = holes(xc.levels ? steps.map((v) => xc.levels![xc.at ? xc.at.indexOf(v) : v] ?? "") : [], g.name(r.x!)),
    lapses = gone.list;
  const words = noteWords(g),
    noteAt = overall ? undefined : (full.find((q) => q.i === noteRow) ?? (r.noteOn ? undefined : full.filter((q) => spot.has(q.i)).at(-1)));
  // "Stayed within the limit up to cost 11": the number at cost 11 is the proof, so it is printed there on the line the title is about.
  const everyAt = overall || given ? [] : stepsSaid(g.words(r.title), lab, steps, g.name(r.x!), xc.unit, g.title(r.x!), y0.unit),
    saidAt = everyAt.slice(0, 2);
  for (const x of saidAt) for (const q of full) if (q.x === x && (!many || leads.includes(lvlOf(q.i)))) spot.add(q.i);

  // Where the title tells how a line went from its start to its end, its first and its last number are printed at every width. `about` are the lines it tells it of, as long as they went the way it says.
  const held1 = (l: Ln) => l.at.filter((q): q is Spot => q.v !== null),
    tale =
      overall || given || (!many && stepsNamed(g.words(r.title), lab.all, g.name(r.x!)).length)
        ? null
        : many
          ? tells(
              g.words(r.title),
              lines.map((l) => l.name),
              measure0 || g.title(r.y[0]!),
            )
          : tellsOne(
              g.words(r.title),
              measure0 || g.title(r.y[0]!),
              lines.flatMap(held1).map((q) => q.v),
              { steps: lab.all, names: [g.title(r.y[0]!), g.name(r.x!), ...lines.map((l) => l.name)], limit: g.limit(), past: f?.kind === "past" },
            ),
    went = (l: Ln): boolean => {
      const v = held1(l),
        way = v.length > 1 ? Math.sign(v.at(-1)!.v - v[0]!.v) * (r.flip ? -1 : 1) : 0;
      return !!tale?.run && v.length > 1 && (tale.turn || (way !== 0 && (!tale.way || tale.way === way)));
    };
  /* "Surged in 1597 while the other fell" is about that year, and how the lines happened to begin and end gives way to it. "Slowest from 256 on" runs to the end, whatever else the title names. */ const at1 =
    many &&
    everyAt.length > 0 &&
    everyAt.every((x) => x > steps[0]! && x < steps.at(-1)!) &&
    !onward(g.words(r.title), lab.all) &&
    everyAt.some((x) => momentAt(g.words(r.title), lab.all[steps.indexOf(x)] ?? ""));
  const about = tale?.run && !at1 ? lines.filter((l) => went(l) && (!many || (leads.length ? leads.includes(l.k) : l.k === front))) : [],
    endsOf = (l: Ln) => {
      const v = held1(l);
      return [v[0]!, v.at(-1)!];
    };
  // On one line the title says what is picked out. Where it tells the whole of it, that is its two ends; where it names a step or gives a step's number, "in June" or "to 95", it is that one. A point that only the note is about keeps an ordinary dot, with its words beside it.
  const level0 = r.guide?.kind === "level" && r.guide.axis === "y" ? g.value(r.guide.at)?.value : undefined,
    beyond =
      level0 !== undefined && f?.kind === "value" && full.length > 0 && wentPast(g.words(r.title)) && f.value > level0 !== full[0]!.v * sign > level0;
  const named1 =
    many || given || f?.kind === "past"
      ? []
      : full.filter(
          (q) =>
            saidAt.includes(q.x) ||
            // Past a level: the finding is the point beyond it that is marked, never where the line happened to start and end.
            (beyond && rowsOf(g, f).flat().includes(q.i)) ||
            r.facts.some((k) => ["value", "min", "max"].includes(k.kind) && r.title.includes(`{${k.id}}`) && rowsOf(g, k).flat().includes(q.i)),
        );
  const whole = !many && about.length === 1 && !tale!.turn && !tale!.point && !named1.some((q) => !endsOf(about[0]!).some((o) => o.x === q.x));
  if (whole || named1.length) {
    spot.clear();
    for (const q of whole ? endsOf(about[0]!) : named1) spot.add(q.i);
  }
  if (whole) s.mute = false;
  const big = BIG(s),
    /* The first numbers that aren't picked out: the lines the title is about, and the other one of two where there is room for it. */ begins = whole
      ? []
      : about.flatMap((l) => (many ? endsOf(l).slice(0, 1) : endsOf(l))).filter((q) => !spot.has(q.i)),
    beside2 =
      many && about.length === 1 && lines.length === 2
        ? lines
            .filter((l) => l !== about[0])
            .flatMap((l) => endsOf(l).slice(0, 1))
            .filter((q) => !spot.has(q.i) && !(q.x === endsOf(about[0]!)[0]!.x && text(q, lvlOf(q.i)) === text(endsOf(about[0]!)[0]!, about[0]!.k)))
        : [];

  const meanAt =
    overall && f
      ? (ends(f) ? f.parts!.map((id) => g.fact(id)!) : [f])
          .map((q) => ({
            q,
            j: steps.findIndex((v) => match(g.data, q.where)?.some((m, i) => m && X[i] === v)),
            t:
              bareUnit && !(brief(y0.unit) && !s.mute)
                ? bared(q.text, y0.unit)
                : q.text.includes(y0.unit ?? "\u0000") || !y0.unit
                  ? q.text
                  : unit(q.text, y0.unit),
          }))
          .filter((q) => q.j >= 0)
      : [];
  // A strong line's last number stands with its name. So does a marked number at a line's end.
  // Where nobody is picked out, two lines both have it, and where one is, the other has its own in the size of its name, so the gap between them can be read off. So do up to five lines of averages.
  const lastX = steps.at(-1)!,
    lastOf = (l: Ln) => l.at.filter((q): q is Spot => q.v !== null).at(-1)!,
    level1 = many && !leads.length && !overall && !spot.size && lines.length < 6,
    /* The finding is one moment on the way along: how the lines happened to end is no part of it, and those numbers would be the first ones read. */ /* The finding is where the lines ended, so where the others ended is what it is read against. */ atEnd =
      spot.size > 0 && full.filter((q) => spot.has(q.i)).every((q) => q.x === lastX),
    midway =
      at1 || (many && steps.length > 8 && spot.size > 0 && full.filter((q) => spot.has(q.i)).every((q) => q.x > steps[1]! && q.x < steps.at(-2)!)),
    small1 = (l: Ln) =>
      !overall &&
      !given &&
      !midway &&
      (lines.length === 2 || (leads.length && lines.length < 5 && atEnd) || (behind && lines.length < 6 && (leads.length || lines.length > 2)))
        ? text(lastOf(l), l.k)
        : undefined;
  const endNumber = (l: Ln): string | undefined => {
    const q = lastOf(l);
    return (!given && !at1 && told?.includes(l.k)) ||
      (level1 && lines.length === 2) ||
      (spot.has(q.i) && q.x === lastX && (by || leads.includes(l.k))) ||
      (many && lines.length > 2 && about.includes(l))
      ? loud(q, l.k)
      : undefined;
  };

  // "Lost 21% of its": the title's own number stands with the second of the two it comes from, the ends of a line or two lines at their last step, as long as the picture prints them both.
  const shown = (q: Spot) => spot.has(q.i) || [...begins, ...beside2].some((o) => o.i === q.i),
    shut = (l: Ln) => many && !!(endNumber(l) || small1(l)),
    mine = (l: Ln) => !many || l.k === front || leads.includes(l.k) || about.includes(l),
    told3 = lines.filter((l) => leads.includes(l.k)),
    rest3 = told3.length === 1 ? lines.filter((l) => l !== told3[0]) : [];
  const means = meanAt.map((q, j): Spot => ({ i: -1 - j, x: steps[q.j]!, v: q.q.value * sign })),
    duos: { a: Spot; b: Spot; ka: number; kb: number; both: Both }[] = overall
      ? means.length === 2
        ? [{ a: means[0]!, b: means[1]!, ka: -1, kb: -1, both: { a: means[0]!.v, b: means[1]!.v, ta: meanAt[0]!.t, tb: meanAt[1]!.t } }]
        : []
      : [
          ...lines
            .flatMap((l) => {
              const v = held1(l).filter((q) => !given || given.has(q.i)),
                a = v[0],
                b = v.at(-1);
              return a && b && a.i !== b.i ? [{ a, b, l, o: {} as Partial<Both>, m: l }] : [];
            })
            .map((q) => ({ ...q, o: mine(q.l) ? {} : { aside: true } })),
          ...(given ? [] : lines.length === 2 && !told3.length ? [[lines[0]!, lines[1]!]] : rest3.map((l) => [l, told3[0]!]))
            .filter((q) => q.every((l) => lastOf(l!).x === lastX && shut(l!)))
            .map(([m, l]) => ({
              a: lastOf(m!),
              b: lastOf(l!),
              l: l!,
              m: m!,
              o: lines.length > 2 ? { which: true } : { either: true, hot: "b" as const },
            })),
        ].map((q) => ({ a: q.a, b: q.b, ka: q.m.k, kb: q.l.k, both: { a: q.a.v, b: q.b.v, ta: text(q.a, q.m.k), tb: text(q.b, q.l.k), ...q.o } }));
  const sums = new Map(
    g
      .worked(
        r.y[0]!,
        duos.map((q) => q.both),
        xc.unit === "%" ? lab.all.map((t) => `${t}%`) : [],
      )
      .map((q) => {
        const d = duos[q.pair]!;
        return [q.at === "a" ? d.a.i : d.b.i, { text: q.text, k: q.at === "a" ? d.ka : d.kb, other: q.at === "a" ? d.b : d.a }] as const;
      }),
  );
  // Two measures share their rows, so the line counts as well as the row. It is written once.
  const sumAt = (q: { i: number; k: number }, printed: boolean): Line[] => {
    const m = sums.get(q.i);
    return m &&
      m.k === q.k &&
      !s.sums.includes(m.text) &&
      (printed || shown(m.other) || (many && lines.some((l) => shut(l) && lastOf(l).i === m.other.i)))
      ? [{ text: m.text, tone: "muted" }]
      : [];
  };

  /**
   * Draws it, or says it can't be drawn this way. `up` and `down` are extra room over and under the line for the note, and `noted1` asks
   * for the note to stand with its number. `col1` is a wider column for the names, `col0` one at the left for a number at the first step.
   * `sum` asks for the title's own number under the one it is told of, where every number of the line is printed.
   */
  const marked1 = new Set(full.filter((q) => spot.has(q.i)).map((q) => q.x)),
    draw = (printed: boolean, up = 0, down = 0, noted1 = false, col1 = 0, col0 = 0, sum = false): boolean => {
      const yt = geo.ticks,
        left = printed ? 8 : leftRoom(s, yt),
        endName = many && s.words,
        over = printed || yt.every((t) => /%$|^\u2212?£/.test(t.text)) ? unsigned(measure, y0.unit) : measure,
        axis = s.words && over ? wrap(over, s.w - EDGE, z, "r", s.m) : [];
      const last = lastX;
      const widest = s.phone ? Math.min(104, s.w * 0.3) : 170,
        bold = (k: number) => shade(k) !== "quiet" && !(behind && level1 && lines.length > 2);
      let tags: Tag[] = [],
        nameW = 0,
        limitName: string[] = [];
      if (endName) {
        // More names than six beside the lines and nobody can tell which is whose: those the finding is about are named, or the highest and the lowest where it is about none, and the rest are counted where they end.
        const ended1 = [...lines].sort((a, b) => lastOf(b).v - lastOf(a).v),
          told4 = lines.filter((l) => leads.includes(l.k) || l.k === second || l.k === front || l.k === notedLine || about.includes(l)),
          kept = lines.length <= NAMED ? lines : told4.length && told4.length <= NAMED ? told4 : [ended1[0]!, ended1.at(-1)!],
          rest = ended1.filter((l) => !kept.includes(l)),
          midst = rest[Math.floor(rest.length / 2)];
        const whole = fitNames(
            kept.map((l) => l.name),
            widest,
            s,
          ),
          codes = codesOf(kept.map((l) => l.name)),
          rowsNeeded = kept.reduce((n, l) => n + whole.get(l.name)!.length, 0) * s.tag * LEAD + kept.filter((l) => endNumber(l)).length * big * 1.1,
          short1 = rowsNeeded > (s.tall ? s.tall - 120 : s.phone ? 440 : 420) && codes;
        const name = (l: Ln) => (short1 && !leads.includes(l.k) && l.k !== second ? [codes.get(l.name)!] : whole.get(l.name)!);
        tags = kept.map((l) => {
          const n = endNumber(l),
            v = n ? undefined : small1(l),
            sum = n || v ? sumAt({ i: lastOf(l).i, k: l.k }, false)[0]?.text : undefined;
          return { name: name(l), n, ...(v ? { v } : {}), ...(sum ? { sum } : {}), y: 0, from: [0, 0] as Pt, sh: shade(l.k), k: l.k };
        });
        if (midst) tags.push({ name: [`and ${number(rest.length)} more`], y: 0, from: [0, 0], sh: shade(midst.k), k: midst.k });
        if (overall) {
          const j = meanAt.findIndex((q) => steps[q.j] === last),
            sum = j < 0 ? undefined : sumAt({ i: -1 - j, k: -1 }, true)[0]?.text;
          tags.push({ name: ["Average"], n: meanAt[j]?.t, ...(sum ? { sum } : {}), y: 0, from: [0, 0], sh: "strong", k: -1 });
        }
        if (levels.length && g.limit()) limitName = fitRows(s, g.limit(), widest, "r", 3);
        nameW =
          Math.max(
            ...tags.flatMap((t) => [
              ...t.name.map((q) => s.m(q, s.tag, "b")),
              t.n ? s.m(t.n, big, "f") : 0,
              t.v ? s.m(t.v, s.tag, "b") : 0,
              t.sum ? s.m(t.sum, s.tag, "r") : 0,
            ]),
            ...limitName.map((t) => s.m(t, s.tag, "r")),
            col1 - 12,
          ) + 12;
      }
      const right = s.w - Math.max(nameW + (endName ? EDGE : 0), printed ? 12 : 8),
        sidePad = behind ? (s.phone ? 15 : 28) : s.phone ? 12 : 22,
        x0 = left + Math.max(sidePad, col0),
        x1 = right - sidePad,
        even = steps.length > 1 ? scale(steps[0]!, steps.at(-1)!, x0, x1, logX) : scale(steps[0]! - 1, steps[0]! + 1, left, right);
      // With a time missing, each step stands where it belongs in time, so that the stretch is as long as what is missing. Not where a step would lose its name by it.
      const timed = lapses.length && gone.at && !xc.at ? inTime(steps, gone.at, x0, x1) : null,
        named2 = (x: (v: number) => number) => stepNames(s, x, lab, steps, left, right, marked1, !!given).ks.length,
        x = crowd
          ? inTime(
              steps,
              steps.map((_, j) => j),
              x0,
              x1,
            )
          : timed && (!s.words || named2(timed) >= named2(even))
            ? timed
            : even;
      const px = across === null ? null : x(across),
        sign1 = px !== null && s.words && g.limit() ? flag(s, g.limit(), px) : null,
        axisH = axis.length * z * LEAD,
        stripY = axisH + (axis.length ? 8 : 0),
        strip = sign1 ? sign1.h + 6 : 0,
        top = stripY + strip + (strip ? 6 : axis.length ? 11 : z * 0.7) + s.head + up + (printed ? big * 1.1 : 0);
      const tagsH =
          tags.reduce((a, t) => a + (t.name.length + (t.v ? 1 : 0)) * s.tag * LEAD + (t.n ? big * 1.1 : 0) + 2, 0) +
          (limitName.length ? limitName.length * s.tag * LEAD + 2 : 0) +
          (col1 && words ? wrap(words, nameW - 12, s.tag, "r", s.m).length * s.tag * LEAD + s.air : 0),
        high = s.tall
          ? s.tall - top - (s.words ? 52 : 6)
          : Math.max(behind ? (s.phone ? 290 : 370) : many ? (s.phone ? 260 : 320) : s.phone ? 210 : 250, Math.min(tagsH - 16, s.phone ? 470 : 440)),
        foot = top + high + down * 0.6,
        y = r.flip ? scale(geo.lo, geo.hi, top, foot - down, L.y) : scale(geo.lo, geo.hi, foot - down, top, L.y);
      const rad = R(s) * (spans.length ? 0.86 : 1) * (many ? (lines.length > 4 || steps.length > 14 ? 0.62 : 0.74) : steps.length > 16 ? 0.7 : 0.96),
        pts = lines.flatMap((l) => l.at.flatMap((q) => (q.v === null ? [] : [{ i: q.i, x: q.x, v: q.v, k: l.k, p: [x(q.x), y(q.v)] as Pt }]))),
        at1 = (i: number) => pts.find((q) => q.i === i)!;

      // One line among its own readings has a short bar at each average. Words keep off it. Where the readings are few enough to count they lie over the bar, and it reaches out past them on both sides.
      const sideways = steps.length > 1 ? Math.min(...steps.slice(1).map((v, j) => Math.abs(x(v) - x(steps[j]!)))) : 60,
        fine = behind ? radius(behind.readings.length, s.look.dot, s.phone) : 0;
      const spread1 = new Map(
        behind
          ? steps.map((v) => {
              const qs = behind.readings.filter((q) => q.x === v);
              return [
                v,
                clump(
                  qs.map((q) => y(q.v * sign)),
                  2 * fine + 0.9,
                  Math.min(sideways * 0.36, sidePad + 3),
                ),
              ] as const;
            })
          : [],
      );
      const bar =
        alone && behind
          ? Math.min(sideways * 0.46, Math.max(11, ...[...spread1.values()].flat().map((q) => Math.abs(q) + fine + 3.5)))
          : Math.min(11, sideways * 0.24);
      // The stretches each line is drawn in: a blank step ends one. Over a time that no step covers, "1600\u201343" and then "1660\u201399", it is dashed.
      const stretches = lines.map((l) => {
        const out: Pt[][] = [],
          over: Pt[][] = [];
        let open: Pt[] = [],
          was = 0;
        for (const q of l.at) {
          if (q.v === null) {
            if (open.length) out.push(open);
            open = [];
          } else {
            const p: Pt = [x(q.x), y(q.v)],
              j = steps.indexOf(q.x);
            if (open.length && lapses.some((h) => was <= h.after && j > h.after)) {
              over.push([open.at(-1)!, p]);
              out.push(open);
              open = [];
            }
            open.push(p);
            was = j;
          }
        }
        if (open.length) out.push(open);
        return { k: l.k, runs: out, over };
      });
      const flats = levels.filter((v) => v >= Math.min(geo.lo, geo.hi) - 1e-9 && v <= Math.max(geo.lo, geo.hi) + 1e-9).map(y),
        joins = stretches.flatMap((q) =>
          [...q.runs, ...q.over].flatMap((p) => p.slice(1).map((b, j) => [p[j]!, b, shade(q.k) === "quiet"] as [Pt, Pt, boolean])),
        );

      const strong1 = (q: { i: number }) => spot.has(q.i) && !(printed && apart && q.i === noteRow && !whole && !named1.length),
        /* A first number in the size of the names, weighed as the last one is. */ start = (q: (typeof pts)[number]): Line =>
          alone
            ? { text: text(q, q.k), size: s.phone ? 13 : 14, weight: "b" }
            : { text: text(q, q.k), size: s.tag, weight: many ? "b" : "r", ...(shade(q.k) === "quiet" ? { tone: "muted" as const } : {}) },
        side1 = { near: 3, far: s.phone ? 14 : 18, pad: 3 };
      // Two lines' own stand side by side, each still touching its own mark.
      const posts = spans.map((q) => ({
          k: q.k,
          x: x(q.x),
          at:
            x(q.x) +
            (spans.some((o) => o.x === q.x && o.k !== q.k && o.to[0] <= q.to[1] && q.to[0] <= o.to[1])
              ? (q.j - (lines.length - 1) / 2) * rad * (lines.length > 2 ? 0.8 : 1.1)
              : 0),
          a: y(q.to[0]),
          b: y(q.to[1]),
        })),
        cap1 = Math.min(4, rad, sideways * 0.2);
      let laid: { q: (typeof pts)[number]; box: Box; lines: Line[] }[] = [],
        withNote = false;
      if (printed) {
        const block = (q: (typeof pts)[number], note: number): Line[] => {
          const m = strong1(q) || (told?.includes(q.k) && q === pts.at(-1)),
            own1 = sum ? sumAt(q, true) : [],
            more: Line[] =
              note && words && q.i === noteAt?.i ? wrap(lighter(words, text(q, q.k)), note, s.tag, "r", s.m).map((t) => ({ text: t })) : [];
          return [
            { text: m ? loud(q, q.k) : text(q, q.k), size: m ? big : s.tag, weight: m ? "f" : "r" },
            ...own1,
            ...(own1.length ? s.apart(more) : more),
          ];
        };
        const area = { x: 0, y: stripY + strip, w: s.w - EDGE, h: foot - 2 - stripY - strip },
          go = (note: number) =>
            printedAt(
              s,
              pts.map((q) => ({ q, lines: block(q, note), first: q.i === noteAt?.i ? 2 : spot.has(q.i) ? 1 : 0 })),
              joins,
              [
                ...flats.map((v): [Pt, Pt] => [
                  [left, v],
                  [right, v],
                ]),
                ...(px === null
                  ? []
                  : [
                      [
                        [px, top],
                        [px, foot],
                      ] as [Pt, Pt],
                    ]),
                ...(geo.lo < 0 && geo.hi > 0 && !L.y
                  ? [
                      [
                        [left, y(0)],
                        [right, y(0)],
                      ] as [Pt, Pt],
                    ]
                  : []),
                ...posts.map((q): [Pt, Pt] => [
                  [q.at, q.a],
                  [q.at, q.b],
                ]),
              ],
              rad,
              area,
            );
        const got = noted1 ? (go(s.phone ? 130 : 200) ?? go(s.phone ? 200 : 300) ?? go(s.phone ? 96 : 130)) : go(0);
        if (!got) return false;
        laid = got;
        withNote = noted1;
      }

      const box = { x: left + 3, y: stripY + strip, w: right - left - 3, h: foot - stripY - strip - 3 },
        ring = rad * 1.3;
      const hold = () => {
        if (geo.lo < 0 && geo.hi > 0 && !L.y) held(s, [left, y(0)], [right, y(0)], true);
        for (const v of flats) held(s, [left, v], [right, v], true);
        if (px !== null) held(s, [px, top - s.head], [px, foot], true);
        // Words lie on no line. A short line to a point may cross a quiet one where there is no other way to it.
        for (const [a, b, quiet] of joins) held(s, a, b, quiet);
        for (const q of posts) held(s, [q.at, q.a], [q.at, q.b], true);
        for (const q of pts) {
          s.room.hold({ x: q.p[0] - rad, y: q.p[1] - rad, w: 2 * rad, h: 2 * rad }, "mark");
          if (alone) s.room.line([q.p[0] - bar, q.p[1]], [q.p[0] + bar, q.p[1]], 2, false, true);
        }
      };
      // A note about a line's last point stands under the line's own name, with its number, so that nothing floats among the lines. The names then take a wider column.
      const lastNote =
          !printed &&
          !!words &&
          many &&
          s.words &&
          !!noteAt &&
          !s.phone &&
          tags.some((t) => t.n && t.k === lineOf(noteAt.i).k) &&
          lastOf(lineOf(noteAt.i)).i === noteAt.i,
        before = s.room.held.length;
      let under1 = false,
        twice = false;
      // One that only says again what the page has already waits for the press.
      if (lastNote) {
        twice = saidTwice(g);
        if (twice) s.asides.push(words);
        else if (!col1) return draw(false, up, down, noted1, 140, col0);
        else under1 = true;
      }
      // A number at the first step that has no clear place among the lines gets a column of its own at the left, as the last ones have at the right.
      if (many && s.words && !printed && !col0 && steps.length > 1) {
        const first = [
          ...pts.filter((q) => q.x === steps[0] && spot.has(q.i) && q.i !== noteAt?.i).map((q) => ({ t: loud(q, q.k), p: q.p })),
          ...meanAt
            .filter((q) => !q.j)
            .map((q) => ({ t: q.t, p: [x(steps[0]!), y(mean(full.filter((v) => v.x === steps[0]).map((v) => v.v)))] as Pt })),
        ]
          .map((q) => ({ ...q, b: s.size([{ text: q.t, size: big, weight: "f" }]), far: 76 }))
          .concat(
            pts
              .filter((q) => q.x === steps[0] && begins.some((o) => o.i === q.i))
              .map((q) => ({ t: "", p: q.p, b: s.size([start(q)]), far: side1.far })),
          );
        if (first.length) {
          hold();
          const full0 = first.some(
            (q) => !s.room.place([q.b], { x: q.p[0], y: q.p[1], r: ring }, box, { near: 3, far: q.far, pad: 4, line: true, strict: true }),
          );
          s.room.held.length = before;
          if (full0)
            return draw(
              false,
              up,
              down,
              noted1,
              col1,
              Math.max(...first.map((q) => q.b.w)) + (behind ? Math.max(ring + 10, Math.min(sideways * 0.36, sidePad + 3) + 11) : ring + 10),
            );
        }
      }

      if (axis.length)
        s.write(
          "ground",
          axis.map((t) => ({ text: t, size: z, tone: "muted" as const })),
          0,
          0,
        );
      if (printed) s.line("ground", `M${r1(left)} ${r1(foot)}H${r1(right)}`, "gx-axis");
      else {
        leftAxis(s, y, yt, left, right, "", 0, { grid: true });
        frame(s, left, top, right, foot);
      }
      // Where a value is below nothing, nothing itself is the line to read from.
      if (geo.lo < 0 && geo.hi > 0 && !L.y) {
        const v = y(0);
        s.line("ground", `M${r1(left)} ${r1(v)}H${r1(right)}`, "gx-axis");
      }
      if (geo.cut && below) s.said.push("The scale stops below zero");
      if (geo.cut && !r.flip) {
        const t = startsAt(geo.lo, yt, (t) => unit(t, y0.unit));
        s.said.push(t);
        /* With no upright scale nothing else says that it is cut, and beside a share in the words it has to be seen. */ if (printed || keep1)
          s.keep.push(t);
      }
      timesSaid(s, L.y, L.y ? 0 : mult > 1 ? mult : crowd, !!r.flip, crowd && !steps[0] ? ` after ${lab.all[1]}` : "");
      const end = stepAxis(s, x, lab, steps, foot, left, right, marked1, !!given);
      hold();
      let upTo = right;
      // Readings at the same value step sideways in their own column, so every one shows.
      const marked = new Set(pts.filter((q) => spot.has(q.i)).map((q) => q.x)),
        dark = (q: Reading) => (many ? shade(q.k) === "strong" : marked.has(q.x)),
        dots: { q: Reading; p: Pt }[] = [];
      if (behind) {
        for (const v of steps) {
          const qs = behind.readings.filter((q) => q.x === v),
            off = spread1.get(v)!;
          qs.forEach((q, j) => {
            const p: Pt = [x(v) + off[j]!, y(q.v * sign)];
            dots.push({ q, p });
            s.room.dot(p[0], p[1], dark(q) ? 6 : 1);
          });
        }
        for (const sh of ["quiet", "soft"] as const)
          s.marks(
            "marks",
            sh,
            dots.filter((d) => !dark(d.q) && (many && shade(d.q.k) === "quiet") === (sh === "quiet")).map((d) => d.p),
            fine,
          );
        s.marks(
          many ? "groups>marks" : "finding",
          "strong",
          dots.filter((d) => dark(d.q)).map((d) => d.p),
          fine * (many ? 1 : 1.12),
          { halo: !many },
        );
        /* The count stands in this line, unless there is more to say about it than a number. */ const of =
          r.thin || r.holds || r.only ? "single " : `the ${number(behind.readings.length)} `;
        const { all } = s.marked();
        if (many) s.large = behind.word;
        s.said.push(
          many ? `Small ${all} are ${of}${g.many()}, large ones their ${behind.word}` : `${cap(all)} are ${of}${g.many()}, bars their ${behind.word}`,
        );
      }
      const H1 = new Set(alone ? [] : pts.filter(strong1).map((q) => `${q.k}|${q.p[0]}`));
      for (const l of [...stretches].sort((a, b) => rank(shade(a.k)) - rank(shade(b.k)))) {
        const sh = shade(l.k),
          layer = many && sh === "strong" ? (behind ? "groups>groups" : "groups>marks") : behind && !alone ? "marks>groups" : "marks",
          d = l.runs
            .filter((p) => p.length > 1)
            .map(path)
            .join("");
        if (d && alone) s.behind("guides>groups", d, "gx-run gx-ink");
        else if (d) s.line(layer, d, `gx-run gx-s-${sh}`);
        if (l.over.length) s.line(alone ? "guides>groups" : layer, l.over.map(path).join(""), `gx-run gx-gap ${alone ? "gx-ink" : `gx-s-${sh}`}`);
        // One line among its own readings is ink. Two or more keep their shades and a larger mark.
        // Each average lies behind its own readings and reaches out past them at both sides. The ones behind the strong dots come with them.
        if (alone) {
          for (const over of [false, true]) {
            const d = pts
              .filter((q) => (!!behind && marked.has(q.x)) === over)
              .map((q) => `M${r1(q.p[0] - bar)} ${r1(q.p[1])}h${r1(2 * bar)}`)
              .join("");
            s.behind(over ? "finding>groups" : "guides>groups", d, "gx-mid");
          }
          continue;
        }
        if (posts.length)
          whiskers(
            s,
            layer,
            sh,
            posts.filter((q) => q.k === l.k && !H1.has(`${q.k}|${q.x}`)),
            "up",
            cap1,
          );
        s.marks(
          layer,
          sh,
          pts.filter((q) => q.k === l.k && !strong1(q)).map((q) => q.p),
          sh === "quiet" ? rad * 0.8 : rad,
          { halo: sh === "strong" || !!behind, mean: !!behind },
        );
      }
      const mids = overall ? steps.map((v): Pt => [x(v), y(mean(full.filter((q) => q.x === v).map((q) => q.v)))]) : [];
      if (overall) {
        s.line("groups>groups", path(mids), "gx-run gx-s-strong gx-span");
        s.marks("groups", "strong", mids, rad * 1.1, { halo: true, mean: true, sole: true });
        mids.forEach((b, j) => {
          if (j) held(s, mids[j - 1]!, b);
        });
      }
      const H = pts.filter(strong1);
      if (f?.kind === "past" && H[0]) {
        const v = g.value(f.against)?.value;
        if (v !== undefined)
          s.line(
            "finding>finding",
            `M${r1(H[0].p[0])} ${r1(y(v * (sign < 0 ? Math.sign(v) || 1 : 1)))}V${r1(H[0].p[1])}`,
            "gx-run gx-s-strong gx-span",
          );
      }
      /* A marked point keeps the shade of its own line, larger: a dark dot at the end of a light line reads as the other's. */ const kept1 =
        many &&
        ((given && (leads.length > 0 || /* every point of two lines is picked out */ (lines.length === 2 && H.length === pts.length))) ||
          front !== undefined);
      if (!alone)
        for (const sh of kept1 ? (["quiet", "soft", "strong"] as const) : (["strong"] as const)) {
          const l = kept1 ? H.filter((q) => shade(q.k) === sh) : H;
          if (l.length && posts.length)
            whiskers(
              s,
              "finding",
              sh,
              posts.filter((q) => l.some((k) => k.k === q.k && k.p[0] === q.x)),
              "up",
              cap1,
            );
          if (l.length)
            s.marks(
              "finding",
              sh,
              l.map((q) => q.p),
              rad * (posts.length ? 1.08 : 1.3),
              { halo: true, mean: !!behind },
            );
        }
      const hits = () => {
        const lead1 = leads[0] ?? (many ? -1 : (lines[0]?.k ?? -1)),
          first = pts
            .map((_, j) => j)
            .sort(
              (a, b) =>
                Number(spot.has(pts[b]!.i)) - Number(spot.has(pts[a]!.i)) ||
                Number(pts[b]!.k === lead1) - Number(pts[a]!.k === lead1) ||
                pts[a]!.k - pts[b]!.k ||
                pts[a]!.x - pts[b]!.x,
            );
        s.hits = {
          x: [...pts.map((q) => q.p[0]), ...dots.map((d) => d.p[0])],
          y: [...pts.map((q) => q.p[1]), ...dots.map((d) => d.p[1])],
          shade: [
            ...pts.map((q) => (strong1(q) && !kept1 ? ("strong" as const) : shade(q.k))),
            ...dots.map((d) => (dark(d.q) ? ("strong" as const) : many ? shade(d.q.k) : ("soft" as const))),
          ],
          steps: first,
          read: (j) => {
            const d = dots[j - pts.length];
            if (d) return behind!.read(d.q.i, dark(d.q) ? "strong" : many ? shade(d.q.k) : "soft");
            const q = pts[j]!,
              l = lines.find((v) => v.k === q.k)!,
              when = lab.all[steps.indexOf(q.x)]!;
            return {
              title: g.col(col(lvlOf(q.i)))?.typed?.[q.i] || g.col(col(lvlOf(q.i)))?.out ? withSpread(g, col(lvlOf(q.i)), q.i) : text(q, q.k, true),
              rows: [
                {
                  ...(many ? { shade: shade(q.k) as Shade } : {}),
                  text: [
                    behind ? cap(behind.word.replace(/s$/, "")) : "",
                    l.name,
                    xc.type === "date" || (xc.levels && !/^[\d.,]+$/.test(when))
                      ? when
                      : `${short(g.name(r.x!))} ${unit(when, xc.unit && !short(g.name(r.x!)).toLowerCase().includes(xc.unit.toLowerCase()) && !lab.years ? xc.unit : undefined)}`,
                  ]
                    .filter(Boolean)
                    .join(", "),
                },
              ],
            };
          },
        };
      };
      const level = (upTo: number) => {
        for (const [j, v] of flats.entries()) s.line("guides", `M${r1(left)} ${r1(v)}H${r1(j === flats.length - 1 ? upTo : right)}`, "gx-guide");
      };
      if (!s.words) {
        level(right);
        if (px !== null) s.line("guides", `M${r1(px)} ${r1(top)}V${r1(foot)}`, "gx-guide");
        s.h = Math.max(s.h, end + 2);
        hits();
        return true;
      }

      if (sign1) s.write("guides", sign1.lines, sign1.x, stripY, sign1.anchor);
      if (laid.length)
        for (const q of laid.sort((a, b) => a.q.p[0] - b.q.p[0])) {
          const [at, anchor] = s.hang(q.box, q.q.p[0]);
          s.write(spot.has(q.q.i) || q.q.i === noteAt?.i ? "finding" : "marks", q.lines, at, q.box.y, anchor, { halo: true });
          if (sum) s.sums.push(...sumAt(q.q, true).map((l) => l.text));
        }

      const ended = (q: (typeof pts)[number]) => endName && !!tags.find((t) => t.k === q.k)?.n && lastOf(lines.find((l) => l.k === q.k)!).i === q.i,
        plainNote = !withNote && !!words && !twice,
        loose: string[] = [],
        near = { near: 4, far: s.phone ? 60 : 76, pad: 4 },
        wrapN = (m: number, t = words) => wrap(t, m, s.tag, "r", s.m).map((w) => ({ text: w })),
        away = (q: (typeof pts)[number]): [number, number] =>
          col0 && q.x === steps[0] ? [-1, 0] : [0, peak(pts, q) * (r.flip ? -1 : 1) >= 0 ? -1 : 1];
      // With room made over the plot, a note may stand a little further up, over the tops of its neighbours.
      const reach = s.head >= 60 ? 40 : 0;
      let said = withNote || !words || twice,
        writeNames = () => {},
        low = 0;
      /** Beside its point, with a short line that crosses nothing, or crosses only a limit where there is no other way. */
      const rivals = (q: { p: Pt }) => pts.filter((o) => o.p !== q.p && Math.abs(o.p[0] - q.p[0]) < 90).map((o) => o.p);
      const beside = (v: Line[][], q: { p: Pt }, o: Parameters<Scene["callout"]>[4]) =>
        s.callout("finding", v, { x: q.p[0], y: q.p[1], r: ring }, box, { ...o, strict: true }) ??
        s.callout("finding", v, { x: q.p[0], y: q.p[1], r: ring }, box, { ...o, strict: "guides" });
      // The names at the right, each at the height its line ends, spread where they are close.
      if (endName) {
        for (const t of tags) {
          const all = pts.filter((q) => q.k === t.k),
            p = t.k < 0 ? mids.at(-1)! : all.at(-1)!.p;
          t.from = p;
          t.y = p[1];
          if (all.length > 1) t.was = mean(all.slice(0, -1).map((q) => q.p[1]));
        }
        const lim: Tag | null =
            limitName.length && flats.length
              ? {
                  name: limitName,
                  y: flats.at(-1)!,
                  from: [right, flats.at(-1)!] as Pt,
                  sh: "ink" as Shade,
                  k: -2,
                  stop: (x1) => {
                    upTo = x1;
                  },
                }
              : null,
          all = [...tags, ...(lim ? [lim] : [])];
        const own = under1 ? all.find((t) => t.k === lineOf(noteAt!.i).k) : undefined;
        if (own) {
          const l = wrap(lighter(words, text(noteAt!, lineOf(noteAt!.i).k)), nameW - 12, s.tag, "r", s.m);
          if (l.length <= 5) {
            own.note = l;
            own.y += (l.length * s.tag * LEAD) / 2;
            said = true;
          }
        }
        writeNames = endNames(
          s,
          all,
          { top: stripY + strip + 2, foot, right, rad, big, bold, ...(behind && !alone ? { step: "groups>groups" as const } : {}) },
          (y1) => {
            low = Math.max(low, y1);
          },
        );
      }
      level(upTo);
      // Where a line began, beside its first dot, or in a column of its own at the left. The other line's has to find room.
      // Two that would touch: the one drawn higher stands over the line between the two, the other under it. Where there is no room for both there, neither is printed.
      const first2 = [...begins, ...beside2]
          .map((o) => at1(o.i))
          .filter((q) => q.x === steps[0])
          .sort((a, b) => a.p[1] - b.p[1]),
        pair = !printed && first2.length === 2 && first2[1]!.p[1] - first2[0]!.p[1] < s.tag * LEAD ? first2 : [],
        halfway = pair.length ? (pair[0]!.p[1] + pair[1]!.p[1]) / 2 : 0;
      const half = (q: { i: number }) =>
          !pair.length || (q.i !== pair[0]!.i && q.i !== pair[1]!.i)
            ? box
            : q.i === pair[0]!.i
              ? { ...box, h: halfway - box.y }
              : { ...box, y: halfway, h: box.y + box.h - halfway },
        way2 = (q: { i: number }): [number, number] => [col0 ? -1 : 0, q.i === pair[0]!.i ? -1 : 1],
        /* Each has its own side, so the other one's dot can't be meant. */ rest2 = (q: { i: number; p: Pt }) =>
          rivals(q).filter((p) => !pair.some((o) => o.p === p));
      const both2 =
        !pair.length ||
        pair.every((q) =>
          s.room.place([s.size([start(q)])], { x: q.p[0], y: q.p[1], r: rad }, half(q), {
            ...side1,
            far: s.phone ? 40 : 60,
            strict: true,
            line: true,
            prefer: way2(q),
            others: rest2(q),
            clean: true,
          }),
        );
      const begun = new Set<number>(),
        begin = () => {
          if (!both2 && !s.last) {
            s.want = 20;
            s.asks++;
          }
          if (!printed)
            for (const [list, must] of [
              [begins, true],
              [beside2, false],
            ] as const)
              for (const o of list) {
                if (pair.some((q) => q.i === o.i)) {
                  const q = at1(o.i);
                  if (
                    both2 &&
                    s.callout("finding", [[start(q)]], { x: q.p[0], y: q.p[1], r: rad }, half(q), {
                      ...side1,
                      far: s.phone ? 40 : 60,
                      strict: true,
                      prefer: way2(q),
                      others: rest2(q),
                    })
                  )
                    begun.add(q.i);
                  continue;
                }
                const q = at1(o.i),
                  at = { x: q.p[0], y: q.p[1], r: rad },
                  l = start(q),
                  first = q.x === steps[0],
                  way = col0 && first ? ([-1, 0] as [number, number]) : away(q);
                const sum1 = tags.some((t) => t.sum) ? [] : sumAt(q, false),
                  with1 = sum1.length
                    ? s.callout("finding", [[l, ...sum1]], at, box, {
                        ...side1,
                        far: must || s.phone ? side1.far : 30,
                        strict: true,
                        prefer: way,
                        others: rivals(q),
                      })
                    : null;
                if (with1) s.sums.push(sum1[0]!.text);
                if (
                  with1 ??
                  s.callout("finding", [[l]], at, box, {
                    ...side1,
                    far: must || s.phone ? side1.far : 30,
                    strict: true,
                    prefer: way,
                    others: rivals(q),
                  }) ??
                  (must
                    ? s.callout("finding", [[l]], at, box, { ...side1, far: s.phone ? 40 : 60, strict: "guides", prefer: way, others: rivals(q) })
                    : null)
                )
                  begun.add(q.i);
                else if (must && s.last) loose.push(`${lineOf(q.i).name ? `${lineOf(q.i).name}, ` : ""}${lab.say(q.x)}: ${text(q, q.k, true)}`);
                else if (must) {
                  s.want = 20;
                  s.asks++;
                }
              }
        };
      if (!alone) begin();
      // The note, where its point isn't the one picked out, or has its number at the line's end or printed already.
      const printed1 = noteAt ? lighter(words, text(noteAt, lineOf(noteAt.i).k)) : words,
        tellNote = () => {
          if (said) return;
          const q = noteAt ? at1(noteAt.i) : undefined,
            to = q ?? (overall ? { p: mids.at(-1)! } : undefined),
            own1: Line[] =
              !many && !behind && q && !strong1(q) && !saysNumber(printed1, q.v, text(q, q.k))
                ? [{ text: text(q, q.k), size: s.tag, weight: "r" }]
                : [],
            v = [s.phone ? 130 : 190, s.phone ? 180 : 280, s.phone ? 100 : 130].map((m) => [...own1, ...wrapN(m, printed1)]);
          if (to && beside(v, to, { ...near, near: 6, far: (s.phone ? 70 : 120) + reach, prefer: q ? away(q) : [0, -1] })) said = true;
          else if (to && !s.last) {
            s.want = 20;
            s.asks++;
          }
        },
        noteFirst = !many && !behind && !!noteAt && !strong1(noteAt);
      if (noteFirst) tellNote();
      // The numbers picked out, each at its own point.
      // Two lines that start from the same number share it.
      const shared = (q: (typeof pts)[number], j: number, l: (typeof pts)[number][]) =>
        !given || !l.slice(0, j).some((o) => o.x === q.x && text(o, o.k) === text(q, q.k));
      if (!printed)
        for (const q of H.filter((h) => !ended(h))
          .sort((a, b) => Number(b.i === noteAt?.i) - Number(a.i === noteAt?.i))
          .filter(shared)
          .slice(0, given ? 8 : 5)) {
          const t = text(q, q.k),
            small2: Line = { text: t, size: s.tag, weight: "b" },
            num: Line =
              /* The numbers of two lines that are told alike are all in the size of the names: in the larger one some have no room, and then one line's stand out over the other's. */ given &&
              leads.length &&
              (!leads.includes(q.k) || leads.length > 1)
                ? small2
                : { text: loud(q, q.k), size: big, weight: "f" },
            mine = plainNote && q.i === noteAt?.i,
            light = mine ? lighter(words, t) : words,
            /* 58 of what: the line's own short name, where the scale has no unit to say it. */ own0 = lineOf(q.i).name,
            whose: Line[] =
              many && !given && midway && !y0.unit && own0 && own0.split(" ").length < 3 && !words.toLowerCase().includes(own0.toLowerCase())
                ? [{ text: lowered(own0) }]
                : [],
            has = mine && light === words && saysNumber(words, q.v, t),
            sum1 = tags.some((t) => t.sum) ? [] : sumAt(q, false);
          if (mine) {
            const v = [s.phone ? 130 : 190, s.phone ? 180 : 270, s.phone ? 100 : 130].map((m) => [
              ...(has ? [] : [num, ...whose, ...(whose.length ? s.apart(wrapN(m, light)) : [])]),
              ...(has || !whose.length ? wrapN(m, light) : []),
            ]);
            if (
              sum1.length &&
              beside(
                v.map((l) => (has ? [...l, ...s.apart(sum1)] : [num, ...sum1, ...s.apart(l.slice(1))])),
                q,
                { ...near, far: (s.phone ? 70 : 110) + reach, prefer: away(q) },
              )
            ) {
              s.sums.push(sum1[0]!.text);
              said = true;
              continue;
            }
            if (beside(v, q, { ...near, far: (s.phone ? 70 : 110) + reach, prefer: away(q) })) {
              said = true;
              continue;
            }
            if (!s.last) {
              s.want = 20;
              s.asks++;
            }
          }
          const with1 = sum1.length
            ? beside([[num, ...sum1]], q, { ...near, ...(given ? { far: 14 } : {}), prefer: away(q), others: rivals(q) })
            : null;
          if (with1) s.sums.push(sum1[0]!.text);
          const alone1 =
            with1 ??
            (given && num !== small2
              ? (beside([[num]], q, { ...near, far: 14, prefer: away(q), others: rivals(q) }) ??
                beside([[small2]], q, { ...near, far: 30, prefer: away(q), others: rivals(q) }))
              : null) ??
            (whose.length ? beside([[num, ...whose]], q, { ...near, prefer: away(q), others: rivals(q) }) : null) ??
            beside([[num]], q, { ...near, prefer: away(q), others: rivals(q) }) ??
            (s.last
              ? s.callout("finding", [[num]], { x: q.p[0], y: q.p[1], r: ring }, box, { near: 4, far: 120, only: !!behind, prefer: away(q) })
              : null);
          if (alone1 && mine && s.last && flank(s, alone1, big, light, left + 3, right)) said = true;
          if (!alone1) {
            if (!s.last) {
              s.want = 20;
              s.asks++;
            } else if (!(mine && has)) {
              const own = mine && !saidTwice(g);
              loose.push(`${lineOf(q.i).name ? `${lineOf(q.i).name}, ` : ""}${lab.say(q.x)}: ${text(q, q.k, true)}${own ? `. ${cap(light)}` : ""}`);
              if (own) said = true;
            }
          }
        }
      for (const [j, q] of meanAt.entries())
        if (!(endName && steps[q.j] === last)) {
          const at = { x: mids[q.j]![0], y: mids[q.j]![1], r: ring },
            num: Line = { text: q.t, size: big, weight: "f" },
            sum1 = sumAt({ i: -1 - j, k: -1 }, true),
            prefer: [number, number] = col0 && !q.j ? [-1, 0] : [0, -1];
          if (sum1.length && s.callout("finding", [[num, ...sum1]], at, box, { near: 5, far: 60, strict: true, prefer })) s.sums.push(sum1[0]!.text);
          else s.callout("finding", [[num]], at, box, { near: 5, far: 120, must: true, prefer });
        }
      if (!noteFirst) tellNote();
      writeNames();
      s.h = Math.max(s.h, low + 4);
      // The other averages of the line the finding is about, as long as every one of them finds a clear place.
      if (behind && !given) {
        const rest = pts.filter(
            (q) =>
              (!many || leads.includes(q.k) || (!leads.length && lines.length < 3)) &&
              !spot.has(q.i) &&
              !begun.has(q.i) &&
              !ended(q) &&
              !(leads.length > 1 && pts.some((o) => o.k !== q.k && leads.includes(o.k) && o.x === q.x && Math.abs(o.p[1] - q.p[1]) < s.tag * LEAD)),
          ),
          was = s.room.held.length,
          put =
            rest.length <= (s.phone ? 6 : 10)
              ? rest.map((q) => {
                  const l: Line[] = [{ text: text(q, q.k), size: s.phone ? 13 : 14, weight: "b" }],
                    b = s.room.place(
                      [s.size(l)],
                      { x: q.p[0], y: q.p[1], r: alone ? 5 : rad },
                      { ...box, x: left + 1, w: s.w - EDGE - left - 1 },
                      { near: 3, far: 30, pad: 3, clean: "close", strict: true, prefer: away(q), others: rivals(q) },
                    );
                  if (b) s.room.hold(b, "label");
                  return b && { l, b };
                })
              : [];
        s.room.held.length = was;
        if (put.length && put.every((q) => !!q)) for (const q of put) s.write("guides", q!.l, q!.b.x, q!.b.y, "start", { halo: true });
        else if (alone) begin();
      }
      if (levels.length && !endName && g.limit()) s.lineName(g.limit(), seg([left, flats.at(-1)!], [right, flats.at(-1)!]), box);
      if (px !== null) upright(s, "guides", px, sign1 ? (sign1.over ? stripY + sign1.h + 2 : stripY + 3) : top, foot, "gx-guide");
      s.h = Math.max(s.h, end + 2);
      for (const t of loose)
        if (g.thrift) s.asides.push(t);
        else under(s, t);
      if (!said) {
        if (saidTwice(g)) s.asides.push(words);
        else under(s, fronted(noteAt && many ? lineOf(noteAt.i).name : "", printed1));
      }
      if (across === null && r.guide?.axis === "x" && g.limit()) under(s, g.limit());
      const lost = [...gaps(every, steps, lab, y0.unit, title), ...lapsed(lapses, `${g.words(r.title)} ${g.words(r.note)}`, missing(y0.unit, title))];
      // One line says what is missing, and the write-up says why.
      for (const t of lost) s.said.push(r.gap && lost.length === 1 ? `${t}: ${r.gap.charAt(0).toLowerCase()}${r.gap.slice(1)}` : t);
      hits();
      return true;
    };
  // The note stands with its point's own number where a little more room over or under the line lets it.
  const few = s.words && !behind && !given && !many && full.length <= (s.phone ? 8 : 11) && !L.y,
    stands = !!words && !!noteAt && !(r.noteOn && noteRow === undefined);
  // The title's own number goes with the last one where both fit, and stays out where the note would have to move for it.
  const extra = lines.some((l) => l.at.some((q) => q.v !== null && sumAt({ i: q.i, k: l.k }, true).length));
  if (
    few &&
    ((stands && [true, false].some((sum) => (extra || !sum) && ROOM.some(([up, down]) => draw(true, up, down, true, 0, 0, sum)))) ||
      (extra && draw(true, 0, 0, false, 0, 0, true)) ||
      draw(true))
  )
    return;
  draw(false);
}
const ROOM = [
  [0, 0],
  [20, 0],
  [40, 0],
  [0, 34],
  [0, 56],
  [20, 56],
] as const;
/** How many of the others each line crosses, or comes so near that their dots lie on each other. */
function meetings(lines: Ln[]): number[] {
  const v = lines.map((l) => new Map(l.at.flatMap((q) => (q.v === null ? [] : [[q.x, q.v] as const])))),
    all = v.flatMap((m) => [...m.values()]),
    near = (Math.max(...all) - Math.min(...all)) * 0.02;
  return lines.map(
    (_, i) =>
      lines.filter((_, j) => {
        if (i === j) return false;
        const d = [...v[i]!]
          .filter(([x]) => v[j]!.has(x))
          .sort((a, b) => a[0] - b[0])
          .map(([x, a]) => a - v[j]!.get(x)!);
        return d.some((q, k) => Math.abs(q) <= near || (k > 0 && q * d[k - 1]! < 0));
      }).length,
  );
}
const rank = (sh: Shade) => (sh === "quiet" ? 0 : sh === "soft" ? 1 : 2);
/** Above nothing at a high point and below it at a low one, against the points either side on its line. */
const peak = (pts: { k: number; x: number; v: number }[], q: { k: number; x: number; v: number }) => {
  const l = pts.filter((p) => p.k === q.k).sort((a, b) => a.x - b.x),
    j = l.findIndex((p) => p.x === q.x),
    n = [l[j - 1], l[j + 1]].filter((p) => !!p);
  return n.length ? q.v - mean(n.map((p) => p!.v)) : 1;
};

/** The scale up the side: from nothing unless every value is far above it, by powers of ten on a log scale. */
function shape(
  vals: number[],
  log: boolean,
  s: Scene,
  flip: boolean,
  places = false,
  /** From nothing, however far above it the values are. */ zero = false,
  /** The words give a small share, so there is as much room beyond the line as it moves. */ calm = false,
): { lo: number; hi: number; cut: boolean; ticks: Tick[] } {
  // Nobody finishes in place 0: a scale of places runs down from first, in whole places.
  if (places && vals.every((v) => v >= 1 && v <= 50 && v % 1 === 0)) {
    const last = Math.max(3, ...vals),
      step = last <= 5 ? 1 : last <= 12 ? 2 : last <= 26 ? 5 : 10,
      t = [1];
    for (let v = step < 5 ? 1 + step : step; t.at(-1)! < last; v += step) t.push(v);
    return { lo: 1, hi: t.at(-1)!, cut: false, ticks: t.map((v) => ({ v, text: String(v) })) };
  }
  let lo = Math.min(...vals),
    hi = Math.max(...vals);
  const n = s.phone ? 4 : 5;
  if (log) {
    [lo, hi] = decades(lo, hi);
    return { lo, hi, cut: false, ticks: decadeTicks(lo, hi) };
  }
  if (lo === hi) [lo, hi] = lo > 0 ? [0, lo] : lo < 0 ? [lo, 0] : [0, 1];
  const cut = flip || (lo > 0 ? !zero && lo > hi * 0.42 : hi < 0 && hi < lo * 0.42),
    /* Room under it, and never so much that the scale reaches nought. */ pad = cut
      ? Math.max((hi - lo) * 0.08, calm ? Math.min(hi - lo, Math.min(Math.abs(lo), Math.abs(hi)) * 0.4) : 0)
      : 0;
  if (lo > 0 && !cut) lo = 0;
  else if (hi < 0 && !cut) hi = 0;
  else if (hi < 0) hi += pad;
  else {
    lo = lo >= 0 ? Math.max(0, lo - pad) : lo - pad;
    if (flip) hi += pad;
  }
  [lo, hi] = nice(lo, hi, n);
  return { lo, hi, cut: cut && (lo > 0 || hi < 0), ticks: ticks(lo, hi, n) };
}
/** Where an upright line stands: on the step that says its number, or between the two steps it falls between. Null when it is off the scale. */
function place(g: Graph, xc: NonNullable<ReturnType<Graph["col"]>>, X: (number | null)[], steps: number[], v?: number): number | null {
  if (v === undefined) return null;
  if (!xc.levels) return v >= steps[0]! && v <= steps.at(-1)! ? v : null;
  const pos = (k: number) => (xc.at ? (xc.at[k] ?? k) : k),
    k = valueOn(g.data, { col: xc.name, op: "=", value: String(v) });
  if (k !== null && steps.includes(pos(k))) return pos(k);
  const n = xc.levels.map((t) => {
      const m = /[-\u2212]?\d[\d,]*(?:\.\d+)?/.exec(t);
      return m ? Number(m[0].replace(/,/g, "").replace("\u2212", "-")) : NaN;
    }),
    j = n.findIndex((q, i) => i > 0 && q > v && n[i - 1]! <= v);
  if (j < 0) return null;
  void X;
  return pos(j - 1) + ((v - n[j - 1]!) / (n[j]! - n[j - 1]!)) * (pos(j) - pos(j - 1));
}

type Labels = { all: string[]; name: string; years: boolean; say: (x: number) => string };
/** A step that is an amount and doesn't say of what: "3 to 5", "Under £150", "£300 to £450", "65 and over". The axis then needs its name. */
const AMOUNT =
  /^(?:(?:under|over|up to|above|below|less than|more than|fewer than|at least|at most) )?[\u00a3$\u20ac]?\d[\d.,]*k?(?: ?(?:to|-|\u2013|and) ?[\u00a3$\u20ac]?\d[\d.,]*k?)?(?: (?:and|or) (?:over|more|above|under|less|fewer|older|younger))?\+?$/i;
/** What stands under each step, and the name of what runs across, left out where the steps say it themselves (Jan, Feb; 2019, 2020). */
function labels(xc: NonNullable<ReturnType<Graph["col"]>>, steps: number[], g: Graph): Labels {
  const n = short(g.name(g.r.x!)),
    show = xc.type === "date" ? dateShow(xc.v!) : null,
    years = !xc.levels && asYears(xc, steps),
    own = xc.levels ?? [],
    raw0 = (tail: string) => raw.map((t) => (t.endsWith(tail) ? t.slice(0, -tail.length) : t)),
    in1 = show === "day" || show === "month" ? new Set(steps.map((v) => day(v).getUTCFullYear())) : null,
    year = in1?.size === 1 && steps.length > 1 ? String([...in1][0]) : "",
    raw = steps.map((v) => (show ? date(v, show) : xc.levels ? own[xc.at ? xc.at.indexOf(v) : v]! : years ? String(v) : number(v, xc.dp ?? 0))),
    all = (year ? raw0(` ${year}`) : raw).map((t) => legible(t, raw));
  // "Week 1, Week 2" under a line called Week: the word is said once, at the right.
  const one = all.length > 1 && all.every((t) => /^\S+ \d+$/.test(t) && t.split(" ")[0] === all[0]!.split(" ")[0]) ? all[0]!.split(" ")[0]! : "",
    tidy = one ? all.map((t) => t.split(" ")[1]!) : all,
    bare = tidy.some((t) => /^[-\u2212\d.,<>+\s]+$/.test(t) || AMOUNT.test(t)),
    asYear = tidy.every((t) => /^(?:1[4-9]|20)\d\d$/.test(t)) && /^years?$/i.test(n),
    full0 = g.title(g.r.x!),
    full = bare ? full0 : full0.replace(/^(?:month|year|date|day|week)s?\s*\((.+)\)$/i, "$1");
  return {
    all: tidy,
    years: years || asYear,
    name:
      one ||
      year ||
      (show || asYear
        ? ""
        : bare || /[\d(]/.test(full)
          ? /* The steps have the pound sign already. */ full.replace(/, ([\u00a3$\u20ac])$/, (all, sign: string) =>
              tidy.some((t) => t.includes(sign)) ? "" : all,
            )
          : ""),
    say: (x) => {
      const t = raw[steps.indexOf(x)] ?? "";
      return whenSaid(t, n, xc.unit);
    },
  };
}
/** Which steps have their name under them, and in how many rows of words. `before`: the marked ones come before the last and the first. */
function stepNames(
  s: Scene,
  x: (v: number) => number,
  lab: Labels,
  steps: number[],
  left: number,
  right: number,
  marked: ReadonlySet<number>,
  before = false,
): { ks: number[]; rows: (k: number) => string[]; at: (v: number, wide1: number) => number } {
  const z = tickSize(s),
    w = (t: string) => s.m(t, z, "r");
  const at = (v: number, wide1: number) => Math.max(wide1 / 2, Math.min(s.w - EDGE - wide1 / 2, x(v))),
    fits = (ks: number[], rows: (k: number) => string[]) => {
      let reach = -Infinity;
      for (const k of ks) {
        const l = rows(k),
          m = Math.max(...l.map(w)),
          c = at(steps[k]!, m);
        if (c - m / 2 < reach + (/\S\s+\S/.test(l[0]!) ? 13 : 8)) return false;
        reach = c + m / 2;
      }
      return true;
    };
  const all = steps.map((_, i) => i),
    each = (n: number) => all.filter((i) => (all.length - 1 - i) % n === 0),
    slot = steps.length > 1 ? Math.min(...steps.slice(1).map((v, i) => x(v) - x(steps[i]!))) : right - left,
    cut = (k: number) => wrap(lab.all[k]!, Math.max(slot - 9, 24), z, "r", s.m);
  let ks: number[] = [],
    rows = (k: number) => [lab.all[k]!];
  if (s.words) {
    const spans = steps.length > 7 && lab.all.every((t) => /\d\s*(?:to|-|\u2013)\s*\d/.test(t));
    if (fits(all, rows)) ks = all;
    else if (
      steps.length <= 12 &&
      !spans &&
      all.every((k) => cut(k).length <= (/\d.*\d/.test(lab.all[k]!) ? 2 : 3) && cut(k).every((t) => w(t) <= slot - 7)) &&
      fits(all, cut)
    ) {
      ks = all;
      rows = cut;
    } else {
      const even = [2, 3, 4, 5, 6, 8, 10, 12, 20, 30, 50].map(each).find((q) => q.length > 1 && fits(q, rows)) ?? [];
      for (const i of [
        ...(before ? all.filter((k) => marked.has(steps[k]!)) : []),
        all.at(-1)!,
        all[0]!,
        ...all.filter((k) => marked.has(steps[k]!)),
        ...even,
      ])
        if (!ks.includes(i)) {
          const more = [...ks, i].sort((a, b) => a - b);
          if (fits(more, rows)) ks = more;
        }
    }
  }
  return { ks, rows, at };
}
/** Steps set where they belong in time: `at` is each one's own middle, and a place between two steps falls between them. */
function inTime(steps: number[], at: number[], x0: number, x1: number): (v: number) => number {
  const x = scale(at[0]!, at.at(-1)!, x0, x1);
  return (v) => {
    const k = Math.max(
        0,
        Math.min(
          steps.length - 2,
          steps.findIndex((q, j) => v <= (steps[j + 1] ?? Infinity) && v >= q),
        ),
      ),
      a = steps[k]!,
      b = steps[k + 1]!;
    return x(at[k]! + ((v - a) / (b - a)) * (at[k + 1]! - at[k]!));
  };
}
/** The steps along the bottom, each under its own tick: all of them on one line or two where they fit. Else the last, the first and the ones the finding is about (`marked`) have theirs before any other, and every second, third or fourth between them where there is room. */
function stepAxis(
  s: Scene,
  x: (v: number) => number,
  lab: Labels,
  steps: number[],
  foot: number,
  left: number,
  right: number,
  marked: ReadonlySet<number>,
  before = false,
): number {
  const z = tickSize(s),
    gap = 4,
    y = foot + gap + 7,
    w = (t: string) => s.m(t, z, "r"),
    { ks, rows, at } = stepNames(s, x, lab, steps, left, right, marked, before);
  if (steps.length <= 30) s.line("ground", steps.map((v) => `M${r1(x(v))} ${r1(foot + gap)}v5`).join(""), "gx-tick");
  let low = y;
  for (const k of ks) {
    const l = rows(k),
      m = Math.max(...l.map(w)),
      c = at(steps[k]!, m);
    s.write(
      "ground",
      l.map((text) => ({ text, size: z, tone: "muted" as const, tick: true })),
      c,
      y,
      "middle",
    );
    low = Math.max(low, y + l.length * z * LEAD);
  }
  if (s.words && lab.name) {
    const n = wrap(lab.name, s.w - EDGE, z, "r", s.m),
      wide1 = Math.max(...n.map(w)),
      end = Math.max(right, Math.min(s.w - EDGE, wide1));
    s.write(
      "ground",
      n.map((text) => ({ text, size: z, tone: "muted" as const })),
      end,
      low + 3,
      "end",
    );
    return low + 3 + n.length * z * LEAD;
  }
  return low + 2;
}

/**
 * A clear place for every number of one line, each beside its own point, or null when any of them has none. Each takes the best place
 * that is left. Where that puts one of them on the other side of a limit from its own point, "13.8" over a line it stands under, they
 * are all placed again as one: the corners of each point are open to them too, and to cross a limit costs more than any other place.
 */
function printedAt<T extends { p: Pt; i: number; k: number }>(
  s: Scene,
  list: { q: T; lines: Line[]; first: number }[],
  joins: [Pt, Pt, boolean][],
  flats: [Pt, Pt][],
  rad: number,
  area: Box,
): { q: T; box: Box; lines: Line[] }[] | null {
  type At = { box: Box; ink: Box; c: number; past: boolean };
  const dots = list.map((l) => l.q.p),
    order = [...list].sort((a, b) => b.first - a.first || a.q.p[0] - b.q.p[0]),
    size = (l: Line[]) => l[0]!.size ?? s.tag;
  /** The places by one point that touch no mark and no line. */
  const open = ({ q, lines, first }: (typeof order)[number], corners: boolean): At[] => {
    const b = s.size(lines),
      [px, py] = q.p,
      g = (first ? rad * 1.3 : rad) + 3,
      slack = size(lines) * 0.2,
      near1 = corners ? rad + 3 : g * 0.5; // The first row of words starts a little under the top of its box. Half as far off, a corner is open only by a very small point.
    const spots: [number, number, number][] = [
      [px - b.w / 2, py - g - b.h, 0],
      [px - b.w / 2, py + g - slack, 0.8],
      [px - b.w - 1, py - near1 - b.h, 2],
      [px + 1, py - near1 - b.h, 2],
      [px - b.w - 1, py + near1 - slack, 2.4],
      [px + 1, py + near1 - slack, 2.4],
      [px + g + 3, py - b.h / 2, 3],
      [px - g - 3 - b.w, py - b.h / 2, 3],
      [px - b.w * 0.8, py - g - b.h, 1],
      [px - b.w * 0.2, py - g - b.h, 1],
      [px - b.w * 0.8, py + g - slack, 1.6],
      [px - b.w * 0.2, py + g - slack, 1.6],
      [px - b.w / 2, py - g - b.h - 9, 3],
      [px - b.w / 2, py + g + 8, 3.6],
    ];
    return spots.flatMap(([x0, y0, c0]): At[] => {
      const x1 = Math.max(area.x, Math.min(area.x + area.w - b.w, x0)),
        box = { x: x1, y: y0, w: b.w, h: b.h },
        ink = { x: x1 - 2, y: y0 + slack - 1.5, w: b.w + 4, h: b.h - slack + 1.5 };
      if (y0 + slack < area.y || y0 + b.h > area.y + area.h) return [];
      if (
        dots.some(([dx, dy]) =>
          dx !== px || dy !== py
            ? hit(ink, { x: dx - rad - 1, y: dy - rad - 1, w: 2 * rad + 2, h: 2 * rad + 2 })
            : hit(ink, { x: dx - rad, y: dy - rad, w: 2 * rad, h: 2 * rad }),
        )
      )
        return [];
      if (joins.some(([a, e]) => cuts(a[0], a[1], e[0], e[1], ink)) || flats.some(([a, e]) => cuts(a[0], a[1], e[0], e[1], ink))) return [];
      return [
        {
          box,
          ink,
          c: c0 + Math.abs(x1 - x0) * 0.05,
          past: flats.some(([a, e]) =>
            meet([px, py, Math.max(x1, Math.min(x1 + b.w, px)), Math.max(y0, Math.min(y0 + b.h, py))], [a[0], a[1], e[0], e[1]]),
          ),
        },
      ];
    });
  };
  // A large number and the one next to it on the same row would read as one.
  const near = (j: number, at: At, out: At[]) => {
      const z = size(order[j]!.lines),
        box = at.box;
      return out.some((o, i) => {
        const y = size(order[i]!.lines);
        return y !== z && Math.abs(o.box.y + y - box.y - z) < s.tag && box.x - 12 < o.box.x + o.box.w && o.box.x - 12 < box.x + box.w;
      })
        ? 1.2
        : 0;
    },
    clear = (at: At, out: At[]) => !out.some((o) => hit(at.ink, o.box, 3)),
    done = (out: At[]) => out.map(({ box }, j) => ({ q: order[j]!.q, lines: order[j]!.lines, box }));
  const out: At[] = [];
  for (const [j, l] of order.entries()) {
    let best: At | null = null,
      cost = Infinity;
    for (const at of open(l, false))
      if (clear(at, out)) {
        const c = at.c + near(j, at, out);
        if (c < cost) {
          cost = c;
          best = at;
        }
      }
    if (!best) return null;
    out.push(best);
  }
  if (!out.some((at) => at.past)) return done(out);
  const PAST = 6,
    all = order.map((l) =>
      open(l, true)
        .map((at) => ({ ...at, c: at.c + (at.past ? PAST : 0) }))
        .sort((a, b) => a.c - b.c),
    ),
    least = all.map((l) => l[0]!.c),
    rest = least.map((_, j) => least.slice(j).reduce((a, b) => a + b, 0));
  let best = out,
    cost = out.reduce((n, at, j) => n + at.c + (at.past ? PAST : 0) + near(j, at, out.slice(0, j)), 0),
    tried = 0;
  const walk = (j: number, so: At[], c: number) => {
    if (j === order.length) {
      best = so;
      cost = c;
      return;
    }
    for (const at of all[j]!) {
      if (c + at.c + (rest[j + 1] ?? 0) >= cost - 1e-6 || tried > 3000) return;
      tried++;
      if (clear(at, so)) {
        const n = c + at.c + near(j, at, so);
        if (n + (rest[j + 1] ?? 0) < cost - 1e-6) walk(j + 1, [...so, at], n);
      }
    }
  };
  walk(0, [], 0);
  return done(best);
}

const plainDate = (t: string) =>
  t
    .toLowerCase()
    .replace(/(\d)(?:st|nd|rd|th)\b/g, "$1")
    .replace(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b\.?/g, "$1");
/** The steps the title names: "cost 11" on a scale of costs, "5 hours" on one of hours, "30 December" where 30 Dec is a step. A bare number is any number. */
function stepsSaid(title: string, lab: Labels, steps: number[], name: string, u?: string, axis = "", measured = ""): number[] {
  const t = plainDate(title),
    told = t.replace(/\b[a-z]{3,9}(?:-[a-z]{3,5})?\b/g, (w) => String(wordNumber(w) ?? w)),
    safe = (q: string) => q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
    on = [...new Set(`${name} ${lab.name}`.toLowerCase().match(/[a-z]{3,}/g) ?? [])].map((w) => w.replace(/s$/, ""));
  const own = [...stepsNamed(title, lab.all, name), ...stepsBy(title, lab.all, axis, measured)];
  return steps.filter((_, j) => {
    if (own.includes(j)) return true;
    const l = plainDate(lab.all[j]!).trim();
    if (!l) return false;
    if (/[a-z]{3}/.test(l)) return new RegExp(`(?<![a-z0-9])${safe(l)}(?![a-z0-9])`).test(t);
    const n = `${safe(l)}(?![\\d.,]*\\d)`;
    return (
      on.some((w) => new RegExp(`\\b${w}s?\\s+${n}`).test(told)) ||
      (!!u && new RegExp(`(?<![\\d.,£$€])${n}\\s?${safe(u.toLowerCase())}(?![a-z])`).test(t))
    );
  });
}
/** What the blank steps are, in the write-up's own words: "No readings in February". */
function gaps(lines: Ln[], steps: number[], lab: Labels, u: string | undefined, name: string): string[] {
  const word = missing(u, name),
    gone = lines.map((l) => ({
      name: l.name,
      x: l.at.filter((q) => q.v === null && !l.at.some((p) => p.x === q.x && p.v !== null)).map((q) => q.x),
      all: l.at.every((q) => q.v === null),
    })),
    whole = steps.filter((x) => lines.every((l) => l.at.some((q) => q.x === x && q.v === null) && !l.at.some((q) => q.x === x && q.v !== null))),
    join = (xs: number[]) => {
      const t = xs.map(lab.say),
        pre = /^(in|on|at|for) (?:(?:week|day|month|year|term|session|lesson|round) )?/.exec(t[0]!)?.[0] ?? "";
      return listed(t.map((v, i) => (i && pre && v.startsWith(pre) ? v.slice(pre.length) : v)));
    };
  const out: string[] = [];
  if (whole.length) out.push(`No ${word}s ${join(whole)}`);
  // "No figure for Mothers or Under fives on 25 Nov 1939", and not the same words twice.
  const same = new Map<string, { names: string[]; rest: number[]; all: boolean }>();
  for (const l of gone) {
    const rest = l.x.filter((x) => !whole.includes(x)),
      id = `${l.all}|${rest.join("|")}`;
    if (rest.length) (same.get(id) ?? same.set(id, { names: [], rest, all: l.all }).get(id)!).names.push(l.name);
  }
  for (const { names, rest, all } of same.values()) {
    const who = names.filter(Boolean),
      of = who.length > 3 ? ` for ${who.length} of the lines` : who.length ? ` for ${listed(who).replace(/ and (?=[^,]*$)/, " or ")}` : "";
    out.push(all ? `No ${word}s${of}` : `No ${rest.length > 1 ? `${word}s` : word}${of} ${join(rest)}`);
  }
  return out.length > 4 ? [...out.slice(0, 3), `${out.length - 3} more lines have a ${word} missing`] : out;
}
/** The times that no step covers, said once, unless the title or the note has it already: "No figures between 1643 and 1660". */
function lapsed(at: ReturnType<typeof holes>["list"], words: string, word: string): string[] {
  const l = at.filter((h) => {
    const [a, b] = [h.from, h.to].map((t) => Number(/\d{4}/.exec(t)?.[0]));
    return !(
      /\b(?:gap|missing|nothing|no|not|lost|torn|blank|unrecorded)\b/i.test(words) &&
      (words.match(/\b\d{4}\b/g) ?? []).some((t) => a! <= Number(t) && Number(t) <= b!)
    );
  });
  return !l.length
    ? []
    : l.length > 2
      ? [`No ${word}s where a line is dashed`]
      : [`No ${word}s ${l.map((h) => `between ${h.from} and ${h.to}`).join(", or ")}`];
}
/** Every name's own code, "R1" of "R1 Spring head", when each has one and no two are the same. */
/** Names beside the lines, at most. */
export const NAMED = 6;
const codesOf = (names: string[]): Map<string, string> | null => {
  const got = names.map((n) => /^(?:[A-Za-z]{1,3}[ -]?\d{1,3}[a-z]?|\d{1,3}[a-z]?)(?=[ ,:(-])/.exec(n)?.[0]);
  return got.every(Boolean) && new Set(got).size === got.length ? new Map(names.map((n, i) => [n, got[i]!])) : null;
};
/**
 * The names of the lines, each in as few rows of words as it takes. Names that share a part drop it when the
 * whole is too long, as long as they still differ, and what is left is never cut without a mark to say so.
 */
export function fitNames(names: string[], limit: number, s: { tag: number; m: Measure }): Map<string, string[]> {
  const lay = (t: string, k = limit) => wrap(t, k, s.tag, "b", s.m),
    out = new Map<string, string[]>(),
    all = [...new Set(names)],
    whole = all.map((n) => lay(n));
  if (whole.every((l) => l.length <= 2)) {
    all.forEach((n, i) => out.set(n, whole[i]!));
    return out;
  }
  // "Evening visitors, North Hall" and "Morning visitors, North Hall": a word every name has tells nobody anything.
  const parts = all.map((n) => n.split(/\s+/)),
    low = (w: string) => w.toLowerCase().replace(/[,;:]$/, ""),
    shared = (w: string) => all.length > 1 && parts.every((p) => p.some((q) => low(q) === low(w))) && !/^\d/.test(w);
  const cut = parts.map((p) => {
    const kept: string[] = [];
    p.forEach((w) => {
      if (!shared(w)) {
        kept.push(w);
        return;
      }
      if (/[,;:]$/.test(w) && kept.length)
        kept[kept.length - 1] = `${low(kept.at(-1)!) === kept.at(-1)!.toLowerCase() ? kept.at(-1)! : kept.at(-1)!.slice(0, -1)},`;
    });
    const t = kept.join(" ").replace(/^[,;:\s]+|[,;:\s]+$/g, "");
    return t && t.charAt(0).toUpperCase() + t.slice(1);
  });
  const good =
      cut.every((t) => t.length > 1) &&
      new Set(cut.map((t) => t.toLowerCase())).size === all.length &&
      !cut.some((t) => /^(?:of|in|on|at|the|a|an|and|for|with|to|by|from)$|\b(?:of|in|on|at|the|a|an|and|for|with|to|by|from)$/i.test(t)),
    use = good ? cut : all;
  const fit = use.map((t) => {
    const l = lay(t);
    if (l.length <= 4) return l;
    const q = l.slice(0, 3);
    q[2] = `${q[2]!.replace(/[,;:]$/, "")}\u2026`;
    return q;
  });
  // Cut to three rows, two names may still end up the same. Then every row of words is kept.
  const same = new Set(fit.map((l) => l.join(" ").toLowerCase())).size < use.length;
  all.forEach((n, i) => out.set(n, same ? lay(use[i]!) : fit[i]!));
  return out;
}
/** The points a fact is about: the rows it names, or the one that holds its value. */
function one(at: { i: number; v: number }[], hot: Set<number>, f: Fact | undefined, g: Graph, sign: number): number[] {
  const q = f?.kind === "past" ? g.fact(f.parts?.[0]) : f;
  if (hot.size && hot.size < at.length) return [...hot];
  if (!q) return [];
  if (!["min", "max", "value"].includes(q.kind)) return [];
  const k = at.find((p) => Math.abs(p.v * sign - q.value) < 1e-6 * Math.max(1, Math.abs(p.v)));
  return k ? [k.i] : [];
}

/* ---------------- two number columns ---------------- */

export function points(s: Scene, g: Graph) {
  const r = g.r,
    xn = r.x!,
    yn = r.y[0]!,
    X = g.val(xn),
    Y = g.val(yn),
    xc = g.col(xn)!,
    yc = g.col(yn)!,
    by = g.col(r.by),
    f = g.fact(r.mark),
    z = tickSize(s),
    rad = R(s) * (g.n > 24 ? 0.8 : 1),
    rows: number[] = [];
  for (let i = 0; i < g.n; i++) if (X[i] !== null && Y[i] !== null) rows.push(i);
  const told = by ? g.leads() : null,
    noted = g.noted(),
    noteRow = noted?.rows.find((i) => rows.includes(i)),
    hot = new Set(
      told
        ? rows.filter((i) => told.includes(by!.v![i]!))
        : [...rowsOf(g, f).flat(), topRow(g, f, f?.cols[0] === xn ? X : Y)].filter(
            (i) => i >= 0 && f?.kind !== "slope" && f?.kind !== "link" && f?.kind !== "fit",
          ),
    );
  if (noteRow !== undefined && !told) hot.add(noteRow);
  const onX = r.guide?.axis === "x",
    levels = onX ? [] : g.lines(),
    stand = onX ? g.lines() : [],
    fit = r.guide?.kind === "fit" ? g.fact(r.guide.at) : undefined,
    xv = [...rows.map((i) => X[i]!), ...stand],
    yv = [...rows.map((i) => Y[i]!), ...levels],
    L = logs(g, yv, xv),
    lx = L.x && !fit,
    ly = L.y && !fit;
  const span = (v: number[], n: number, log: boolean, flip = false): [number, number] => {
    let lo = Math.min(...v),
      hi = Math.max(...v);
    if (log) return decades(lo, hi);
    if (lo === hi) [lo, hi] = lo > 0 ? [0, lo] : lo < 0 ? [lo, 0] : [0, 1];
    const cut = flip || (lo > 0 && lo > hi * 0.4);
    return nice(cut ? lo - (hi - lo) * 0.08 : Math.min(0, lo), hi, n);
  };
  const [xl, xh] = span(xv, s.phone ? 4 : 7, lx),
    [yl, yh] = span(yv, 5, ly, r.flip),
    yt = ly ? decadeTicks(yl, yh) : ticks(yl, yh, 5),
    left = leftRoom(s, yt),
    right = s.w - 10,
    titled = s.words ? wrap(turned(g, g.title(yn)), s.w - EDGE, z, "r", s.m) : [];
  const xt = lx ? decadeTicks(xl, xh) : ticks(xl, xh, s.phone ? 4 : 7),
    x = scale(xl, xh, left + (xl === 0 && !lx ? 0 : 12), right - 8, lx),
    sign1 = stand.length && s.words && g.limit() ? flag(s, g.limit(), x(stand.at(-1)!), left) : null,
    strip = sign1 ? sign1.h + 6 : 0,
    stripY = titled.length * z * LEAD + (titled.length ? 8 : 0),
    top = stripY + strip + 8 + s.head,
    high = s.tall ? s.tall - top - (s.words ? 52 : 6) : s.phone ? 270 : 340,
    foot = top + high;
  const y = r.flip ? scale(yl, yh, top, foot, ly) : scale(yl, yh, foot, top, ly);
  leftAxis(s, y, yt, left, right, "", 0, { grid: true });
  if (titled.length)
    s.write(
      "ground",
      titled.map((text) => ({ text, size: z, tone: "muted" as const })),
      0,
      0,
    );
  frame(s, left, top, right, foot);
  if (yl > 0 && !ly && !r.flip) s.said.push(startsAt(yl, yt, (t) => unit(t, yc.unit), "The upright scale"));
  timesSaid(s, ly, !ly && lx ? 10 : 0, !!r.flip);
  if (yl < 0 && yh > 0) {
    s.line("ground", `M${r1(left)} ${r1(y(0))}H${r1(right)}`, "gx-axis");
    held(s, [left, y(0)], [right, y(0)], true);
  }
  if (xl < 0 && xh > 0) {
    s.line("ground", `M${r1(x(0))} ${r1(top)}V${r1(foot)}`, "gx-axis");
    held(s, [x(0), top], [x(0), foot], true);
  }
  const end = pointAxis(s, x, xt, foot, right, g.title(xn)),
    box = { x: left + 3, y: stripY + strip, w: right - left - 3, h: foot - stripY - strip - 3 },
    P0 = rows.map((i): Pt => [x(X[i]!), y(Y[i]!)]),
    beside = apart(P0, 2 * rad + 1),
    P = P0.map(([a, b], k): Pt => [a + beside[k]![0], b + beside[k]![1]]);
  for (const p of P) s.room.hold({ x: p[0] - rad, y: p[1] - rad, w: 2 * rad, h: 2 * rad }, "mark");
  for (const v of levels.map(y)) {
    s.line("guides", `M${r1(left)} ${r1(v)}H${r1(right)}`, "gx-guide");
    held(s, [left, v], [right, v]);
  }
  for (const v of stand.map(x)) held(s, [v, top - s.head], [v, foot]);
  if (sign1) s.write("guides", sign1.lines, sign1.x, stripY, sign1.anchor);
  if (fit) {
    const mx = mean(rows.map((i) => X[i]!)),
      my = mean(rows.map((i) => Y[i]!)),
      sxx = rows.reduce((a, i) => a + (X[i]! - mx) ** 2, 0),
      b = rows.reduce((a, i) => a + (X[i]! - mx) * (Y[i]! - my), 0) / sxx,
      a0 = Math.min(...rows.map((i) => X[i]!)),
      a1 = Math.max(...rows.map((i) => X[i]!)),
      d = seg([x(a0), y(my + b * (a0 - mx))], [x(a1), y(my + b * (a1 - mx))]) as Pt[];
    s.line("guides>guides", path(d), "gx-run gx-s-strong");
    held(s, d[0]!, d.at(-1)!);
    const step = fit.step ?? 1,
      u = yc.unit;
    if (s.words) {
      const t = `${unit(fit.text, u && !fit.text.includes(u) ? u : undefined)} ${forEach(step, xc.unit, true, xc.name)}`;
      s.callout(
        "finding",
        [[{ text: t, weight: "b" }], wrap(t, s.phone ? 110 : 150, s.tag, "b", s.m).map((text) => ({ text, weight: "b" as const }))],
        { x: d[36]![0], y: d[36]![1], r: 3 },
        box,
        { near: 16, far: 200, must: true, prefer: [0.7, 0.7 * Math.sign(b)] },
      );
    }
  }
  s.marks(
    "marks",
    "soft",
    P.filter((_, k) => !hot.has(rows[k]!)),
    rad,
  );
  s.marks(
    "finding",
    "strong",
    P.filter((_, k) => hot.has(rows[k]!)),
    rad * 1.15,
    { halo: true },
  );
  const name = (i: number) => (by?.levels ? g.called(by.levels[by.v![i]!]!, by.name) : ""),
    words = noteWords(g),
    noteAt = noteRow ?? (r.noteOn ? -1 : (rows.find((i) => hot.has(i)) ?? -1));
  let said = !words;
  if (s.words) {
    // The points picked out are named first with their number, and the note under the one it is about. The rest take what room is left; a press names any of them.
    const ord = rows
        .map((i, k) => ({ i, k }))
        .sort((a, b) => Number(b.i === noteAt) - Number(a.i === noteAt) || Number(hot.has(b.i)) - Number(hot.has(a.i))),
      big = BIG(s),
      toward = (k: number): [number, number] => [P[k]![0] > (left + right) / 2 ? -0.8 : 0.8, -0.2];
    for (const { i, k } of ord.filter((q) => hot.has(q.i)).slice(0, 5)) {
      const t = g.print(yn, i, lettered(yc.unit)),
        n = name(i),
        named = (max: number): Line[] => (n ? wrap(n, max, s.tag, "b", s.m).map((text) => ({ text, weight: "b" as const })) : []),
        top1: Line = { text: t, size: big, weight: "f" },
        whole = s.m(n, s.tag, "b") + 1,
        heads: Line[][] = [[top1, ...named(whole)], ...(n.includes(" ") ? [[top1, ...named(whole * 0.62)]] : [])],
        to = { x: P[k]![0], y: P[k]![1], r: rad * 1.15 },
        mine = i === noteAt && !said,
        near = { near: 4, far: s.phone ? 80 : 110, pad: 4, strict: true, prefer: toward(k) };
      if (
        mine &&
        s.callout(
          "finding",
          heads.flatMap((head) =>
            [s.phone ? 140 : 210, s.phone ? 190 : 300, s.phone ? 105 : 140].map((m) => [
              ...(saysNumber(words, Y[i]!, t) ? head.slice(1) : head),
              ...wrap(words, m, s.tag, "r", s.m).map((w) => ({ text: w })),
            ]),
          ),
          to,
          box,
          near,
        )
      ) {
        said = true;
        continue;
      }
      if (mine && !s.last) {
        s.want = 20;
        s.asks++;
      }
      // With no room for its name either, the row is named once under the graph, with its number and the note together.
      if (
        !s.callout("finding", heads, to, box, near) &&
        !s.callout("finding", heads, to, box, {
          near: 4,
          far: 200,
          must: true,
          prefer: toward(k),
          say: `${n ? `${n}: ` : ""}${g.print(yn, i)}${mine ? `. ${cap(words)}` : ""}`,
        }) &&
        mine
      )
        said = true;
    }
    if (!said) {
      const k = rows.indexOf(noteAt);
      if (
        k >= 0 &&
        !hot.has(noteAt) &&
        s.callout(
          "finding",
          [s.phone ? 140 : 210, s.phone ? 190 : 300].map((m) => wrap(words, m, s.tag, "r", s.m).map((w) => ({ text: w }))),
          { x: P[k]![0], y: P[k]![1], r: rad },
          box,
          { near: 5, far: 110, pad: 4, strict: true, prefer: toward(k) },
        )
      )
        said = true;
      else if (k < 0 && !s.phone && hot.size)
        said = !!s.callout(
          "finding",
          [wrap(words, 210, s.tag, "r", s.m).map((w) => ({ text: w }))],
          { x: P[rows.findIndex((i) => hot.has(i))]![0], y: P[rows.findIndex((i) => hot.has(i))]![1], r: rad },
          box,
          { near: 8, far: 110, strict: true },
        );
    }
    if (levels.length && g.limit()) s.lineName(g.limit(), seg([left, y(levels.at(-1)!)], [right, y(levels.at(-1)!)]), box);
    for (const { i, k } of ord.filter((q) => !hot.has(q.i) && name(q.i))) {
      const n = name(i),
        half = n.split(" ");
      s.callout(
        "marks",
        [[{ text: n }], ...(half.length > 1 ? [wrap(n, s.m(n, s.tag, "r") * 0.62, s.tag, "r", s.m).map((text) => ({ text }))] : [])],
        { x: P[k]![0], y: P[k]![1], r: rad },
        box,
        { near: 3, far: 40, pad: 3, strict: true, prefer: toward(k) },
      );
    }
  }
  for (const v of stand.map(x)) upright(s, "guides", v, sign1 ? (sign1.over ? stripY + sign1.h + 2 : stripY + 3) : top, foot, "gx-guide");
  s.h = Math.max(s.h, end + 2);
  if (!said) under(s, fronted(noteAt >= 0 ? name(noteAt) : "", words));
  const blanks = Array.from({ length: g.n }, (_, i) => i).filter(
    (i) => (X[i] === null) !== (Y[i] === null) || (X[i] === null && Y[i] === null && name(i)),
  );
  if (blanks.length && s.words && blanks.every((i) => name(i))) {
    const sayFor = (n: string, u: string | undefined, is: number[]) => {
      if (is.length) s.said.push(`No ${short(g.name(n)).toLowerCase()} for ${listed(is.map(name))}`);
      void u;
    };
    sayFor(
      yn,
      yc.unit,
      blanks.filter((i) => Y[i] === null),
    );
    sayFor(
      xn,
      xc.unit,
      blanks.filter((i) => X[i] === null && Y[i] !== null),
    );
  }
  s.hits = {
    x: P.map((p) => p[0]),
    y: P.map((p) => p[1]),
    shade: rows.map((i) => (hot.has(i) ? "strong" : "soft")),
    steps: P.map((_, k) => k).sort((a, b) => Number(hot.has(rows[b]!)) - Number(hot.has(rows[a]!)) || P[a]![0] - P[b]![0]),
    read: (k) => ({
      title: g.print(yn, rows[k]!),
      rows: [{ text: [name(rows[k]!), `${short(g.name(xn))} ${g.print(xn, rows[k]!)}`].filter(Boolean).join(", ") }],
    }),
  };
}
function pointAxis(s: Scene, x: (v: number) => number, ts: Tick[], foot: number, right: number, name: string): number {
  const z = tickSize(s),
    y = foot + 13;
  let reach = -Infinity;
  for (const t of ts) {
    const w = s.m(t.text, z, "r"),
      c = Math.max(w / 2, Math.min(s.w - EDGE - w / 2, x(t.v)));
    s.line("ground", `M${r1(x(t.v))} ${r1(foot + 6)}v5`, "gx-tick");
    if (s.words && c - w / 2 > reach + 9) {
      s.write("ground", [{ text: t.text, size: z, tone: "muted", tick: true }], c, y, "middle");
      reach = c + w / 2;
    }
  }
  if (!s.words || !name) return y + z * 1.3;
  const n = wrap(name, s.w - EDGE, z, "r", s.m);
  s.write(
    "ground",
    n.map((text) => ({ text, size: z, tone: "muted" as const })),
    Math.max(right, Math.min(s.w - EDGE, Math.max(...n.map((t) => s.m(t, z, "r"))))),
    y + z * LEAD + 3,
    "end",
  );
  return y + z * LEAD + 3 + n.length * z * LEAD;
}
void dateTicks;
