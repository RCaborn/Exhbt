import type { Laid } from "@/components/graphs/draw";
import type { Shown } from "@/components/graphs/draw/shown";
import { headingUnit } from "./num";
import type { Drawn, Part, TheirAxis, Theirs } from "./rings";
import type { RawTable } from "./read";
import { bare, says as saysName, seenIn, stepOf, valueOf, type Look, type Seen } from "./seen";
import { runsFrom, tangles, type Spot } from "./tangled";
import { fromNought, placesOf, readingsOf, type Reading } from "./theirs";

/**
 * The eleventh safeguard. A redraw of a student's own graph opens in the shape it had, and this looks at the finished drawing to see that it does: the same marks
 * at the same places on the same two scales, in the same order, joined where theirs were joined, with everybody there, named, and able to be followed. It works
 * from where their marks stood on their own page and from what is painted on ours (seen.ts), and never from what the recipe says should be there.
 *
 * It says what is wrong in plain lines, and nothing when the shape is kept. Nothing here mends a drawing, and no setting turns it off: where a line comes back,
 * the redraw isn't offered and the student keeps their own picture.
 */

/** No reading may stand further than this from its own place, as a share of the plot. */
export const MOST_OFF = 0.02;
/** How far the ends of a scale may be from theirs. */
export const END = 0.03;
/** How much the names along an axis may stand closer or wider apart than theirs, where they have no numbers to stand by. */
const STRETCH = [0.8, 1.25] as const;
/** The two plots have the same width over height to this share, where they stand side by side. */
const RATIO = 0.03;
/** Marks nearer together than this many pixels lie on one another, and their line may then stand without them. */
const TOUCHING = 5.4;

const pct = (v: number): string => `${Math.max(1, Math.round(100 * v))}%`;
const list = (all: readonly string[], most = 3): string => {
  const some = all.slice(0, most),
    more = all.length - some.length;
  return more > 0 ? `${some.join(", ")} and ${more} more` : some.length > 1 ? `${some.slice(0, -1).join(", ")} and ${some.at(-1)}` : (some[0] ?? "");
};
const FAMILY: Record<Drawn, string> = {
  line: "line",
  "line with marks": "line with marks",
  dots: "dots",
  bars: "bars",
  pieces: "stacked bars",
  bins: "touching bars",
  boxes: "boxes",
};
const scaled = (a: TheirAxis["scale"], v: number): number => (a === "tens" ? Math.log10(v) : v);
/** From a place on one scale to the place of the same number on another, both from their left or bottom ends. */
function between(kind: TheirAxis["scale"], from: readonly [number, number], to: readonly [number, number]): (p: number) => number {
  const [a, b] = from.map((v) => scaled(kind, v)) as [number, number],
    [c, d] = to.map((v) => scaled(kind, v)) as [number, number];
  return (p) => (a + p * (b - a) - c) / (d - c);
}

export function keepsShape(theirs: RawTable, ours: Pick<Laid, "scene" | "hits" | "svg">): string[] {
  const T = theirs.theirs,
    all = readingsOf(theirs);
  if (!T || !all) return ["We don't know enough about how the graph was drawn to check ours against it."];
  const shown = ours.scene.shown ?? foundIn(T, all, ours);
  if (typeof shown === "string") return [shown];
  const seen = ours.scene.shown ? seenIn(shown, ours.svg) : null,
    out: string[] = seen
      ? [...seen.off]
      : ["This kind of picture doesn't write down what it draws, so it can't be held against the student's own graph."],
    at = placesOf(T),
    many = T.sets.length > 1,
    /** "V5 at 1 h", "Steel A", as a person would say which mark is meant. */
    called = (r: Reading): string => {
      const set = T.sets[r.set]!.name;
      return many && set ? `${set} at ${r.says}` : r.says || set || "A reading";
    };

  /* Everybody is there. */
  if (shown.sets.length !== T.sets.length || T.sets.some((s) => !shown.sets.some((q) => q.name === s.name))) {
    const lost = T.sets.filter((s) => !shown.sets.some((q) => q.name === s.name)).map((s) => s.name);
    if (lost.length) out.push(`${list(lost)} ${lost.length > 1 ? "are" : "is"} missing.`);
    const more = shown.sets.filter((q) => !T.sets.some((s) => s.name === q.name)).map((q) => q.name);
    if (more.length) out.push(`${list(more)} ${more.length > 1 ? "aren't" : "isn't"} in the student's own graph.`);
  }
  out.push(...kinds(T, shown, seen));
  if (shown.lying !== T.lying) out.push(T.lying ? "The bars lay on their side and now they stand." : "What stood upright now lies on its side.");

  /* The same scales, with the same ends. */
  const says = { numbers: "even steps", tens: "steps of tens", dates: "dates", names: "names" },
    long = T.sets.some((s) => s.drawn === "bars" || s.drawn === "pieces" || s.drawn === "bins"),
    // Bars that start above nought are brought down to it on purpose, and the page says so.
    raised = long ? fromNought(T) : null,
    wants = { up: raised?.ends ?? T.up.ends, along: T.along.ends };
  if (shown.up !== T.up.scale) out.push(`The scale of the numbers went by ${says[T.up.scale]} and now goes by ${says[shown.up]}.`);
  if (shown.along !== T.along.scale) out.push(`The scale along the marks went by ${says[T.along.scale]} and now goes by ${says[shown.along]}.`);
  for (const way of ["up", "along"] as const) {
    const [a, b] = wants[way].map((v) => scaled(T[way].scale, v)) as [number, number],
      own = shown.ends?.[way]?.map((v) => scaled(T[way].scale, v));
    if (!own || shown[way] !== T[way].scale || T[way].scale === "names") continue;
    const name = way === "up" ? "scale of the numbers" : "scale along the marks";
    if ((own[1]! - own[0]!) * (b - a) < 0) out.push(`The ${name} runs the other way.`);
    else if (![own[0]! - a, own[1]! - b].every((d) => Math.abs(d) <= END * Math.abs(b - a)))
      out.push(`The ${name} doesn't start and end where theirs does.`);
  }

  /* Every reading, found again in the drawing by its set and its place along the axis. */
  const mine = new Map<string, number[]>(),
    put = (key: string, i: number) => mine.get(key)?.push(i) ?? mine.set(key, [i]),
    near = keysFor(T, all);
  shown.marks.forEach((m, i) => put(`${shown.sets[m.set]?.name ?? ""}|${near(m.at)}|${m.part}`, i));
  const pairs: { r: Reading; part: Part; a: Spot; i: number }[] = [],
    lost: string[] = [],
    whose = new Map<number, number>(),
    [l, t, right, foot] = shown.frame,
    frac = (i: number): Spot => ({ x: (shown.marks[i]!.x - l) / (right - l), y: (shown.marks[i]!.y - t) / (foot - t) });
  const parts = (r: Reading): Part[] =>
    r.five
      ? ["b0", "b1", "b2", "b3", "b4", ...(["w0", "w1"] as const).filter((p) => at(r.row, p))]
      : ["v", ...(r.lo !== undefined || r.hi !== undefined ? (["lo", "hi"] as const) : [])];
  for (const [k, group] of grouped(
    all,
    (r) => `${T.sets[r.set]!.name}|${near(T.along.scale === "names" ? (T.along.names?.[r.at]?.name ?? r.says) : r.at)}`,
  )) {
    for (const part of parts(group[0]!)) {
      const has = group.flatMap((r) => {
          const a = at(r.row, part);
          return a ? [{ r, a }] : [];
        }),
        left = [...(mine.get(`${k}|${part}`) ?? [])];
      if (!has.length && left.length && (part === "lo" || part === "hi"))
        out.push(`${called(group[0]!)} has an error bar that isn't in the student's graph.`);
      if (left.length > has.length && (part === "v" || part === "b2"))
        out.push(
          `${called(group[0]!)} has ${left.length} ${part === "v" ? "marks" : "boxes"}, and there ${has.length === 1 ? "was one" : `were ${has.length}`}.`,
        );
      // Several marks at one place are matched by height.
      const by = (p: Spot) => (T.lying ? p.x : -p.y) + 1e-3 * (T.lying ? p.y : p.x);
      // A line's readings come in their own order, and no other tells two of them at one place apart.
      if (!T.sets[group[0]!.set]!.drawn.startsWith("line")) {
        has.sort((p, q) => by(p.a) - by(q.a));
        left.sort((p, q) => by(frac(p)) - by(frac(q)));
      }
      has.forEach(({ r, a }, j) => {
        const i = left[j];
        if (i === undefined)
          lost.push(part === "v" || part === "b2" ? called(r) : `the ${part === "lo" || part === "hi" ? "error bar" : "box"} of ${called(r)}`);
        else {
          pairs.push({ r, part, a, i });
          if (part === "v" || part === "b2") whose.set(r.row, i);
        }
      });
    }
    // An error bar on a reading that had none.
    if (seen && !group[0]!.five && group.every((r) => r.lo === undefined && r.hi === undefined) && ["lo", "hi"].some((p) => mine.has(`${k}|${p}`)))
      out.push(`${called(group[0]!)} has an error bar that isn't in the student's graph.`);
  }
  if (lost.length) out.push(`${list([...new Set(lost)])} ${new Set(lost).size > 1 ? "aren't" : "isn't"} in the drawing.`);
  const known = new Set(all.map((r) => `${T.sets[r.set]!.name}|${near(T.along.scale === "names" ? (T.along.names?.[r.at]?.name ?? r.says) : r.at)}`)),
    extra = shown.marks.filter(
      (m) => (m.part === "v" || m.part === "b2") && shown.sets[m.set] && !known.has(`${shown.sets[m.set]!.name}|${near(m.at)}`),
    );
  if (extra.length && shown.own) out.push(`${extra.length > 1 ? `${extra.length} marks aren't` : "One mark isn't"} in the student's own graph.`);
  if (!pairs.length) return [...out, "None of the readings could be found in the drawing."];

  /*
   * Where they stand. The two scales say where a place on theirs is on ours, so that no mark's own fault can hide in the sum. Only names have no numbers to stand
   * by: for them it is one shift and one stretch. Then every mark has to stand at its own place.
   */
  const far: { r: Reading; by: number; way: "x" | "y" }[] = [],
    to = { x: (p: number) => p, y: (p: number) => p },
    place = (p: Spot): Spot => ({ x: to.x(p.x), y: to.y(p.y) });
  for (const way of ["x", "y"] as const) {
    const k = way === (T.lying ? "x" : "y") ? "up" : "along",
      turn = (p: number) => (way === "y" ? 1 - p : p),
      own = shown.ends?.[k],
      name = k === "up" ? "scale of the numbers" : way === "x" ? "scale along the bottom" : "scale up the side";
    if (own && shown[k] === T[k].scale && T[k].scale !== "names") {
      const f = between(T[k].scale, T[k].ends, own);
      to[way] = (p) => turn(f(turn(p)));
    } else if (!(shown.own && T[k].scale === "names")) {
      const A = pairs.map((p) => (k === "up" && raised ? raised.at(p.a[way]) : p.a[way])),
        B = pairs.map((p) => frac(p.i)[way]),
        { k: by, c } = fitted(A, B);
      to[way] = (p) => c + by * (k === "up" && raised ? raised.at(p) : p);
      if (Math.max(...A) - Math.min(...A) > 0.05 && by < 0) out.push(`The ${name} runs the other way.`);
      else if (Math.max(...A) - Math.min(...A) > 0.02 && (by < STRETCH[0] || by > STRETCH[1]))
        out.push(`The ${name} is ${by < 1 ? "squeezed to" : "stretched to"} ${Math.round(100 * by)}% of theirs.`);
    }
    for (const p of pairs) {
      const by = Math.abs(frac(p.i)[way] - to[way](p.a[way]));
      if (by > MOST_OFF) far.push({ r: p.r, by, way });
    }
  }
  if (far.length) {
    const worst = far.reduce((a, q) => (q.by > a.by ? q : a)),
      more = new Set(far.map((q) => q.r.row)).size - 1;
    out.push(
      `The readings no longer stand where they stood: ${called(worst.r)} is ${pct(worst.by)} of the ${worst.way === "x" ? "width" : "height"} away${more ? `, and ${more} more have moved` : ""}.`,
    );
  }
  /* The proportions, where the two stand side by side. */
  const wide = (right - l) / (foot - t);
  if (shown.sheet && Math.abs(wide / T.wide - 1) > RATIO)
    out.push(`The plot is ${wide.toFixed(2)} times as wide as it is high, and theirs is ${T.wide.toFixed(2)}.`);
  if (!seen) return [...out, "The drawing doesn't say what it is made of, so we can't tell that it keeps the student's own marks."];

  const value = new Map(all.map((r) => [r.row, r.v])),
    back = new Map([...whose].map(([row, i]) => [i, row])),
    /** From a place along one of our axes, in pixels, to a share of it from its left or bottom end. */
    share = (k: "up" | "along", px: number) => ((k === "up") === shown.lying ? (px - l) / (right - l) : (foot - px) / (foot - t));

  /* Bars start at nought, and are as long as their numbers. */
  if (long) {
    const [a, b] = shown.ends?.up ?? [0, 1],
      nought = -a / (b - a);
    if (shown.up !== "numbers" || nought < -0.001 || nought > 1.001) out.push("The bars have no nought to start from.");
    else {
      const high = shown.lying ? right - l : foot - t,
        cut = [...seen.bars].filter(
          ([i, q]) => shown.sets[shown.marks[i]!.set]?.drawn !== "pieces" && Math.abs(share("up", q.from) - nought) * high > 1.2,
        );
      if (cut.length) out.push(`${cut.length > 1 ? `${cut.length} bars don't` : "One bar doesn't"} start at nought.`);
      const wrong = [...seen.bars].filter(([i, q]) => {
        const v = value.get(back.get(i) ?? -1);
        return v !== undefined && Math.abs(Math.abs(q.to - q.from) - (Math.abs(v) / Math.abs(b - a)) * high) > Math.max(2.2, 0.01 * high);
      });
      if (wrong.length) out.push("The bars aren't as long as their numbers.");
    }
    /* Bars that touch start and end where theirs did. */
    const ends = shown.ends?.along,
      size = ends && Math.abs(scaled(shown.along, ends[1]) - scaled(shown.along, ends[0])),
      plot = shown.lying ? foot - t : right - l,
      wrong = !ends
        ? []
        : all.filter((r) => {
            const q = r.to === undefined ? undefined : seen.bars.get(whose.get(r.row) ?? -1);
            if (!q) return false;
            const own = q.sides.map((v) => share("along", v)).sort((x, y) => x - y),
              theirs = [r.at, r.to!].map((v) => (scaled(shown.along, v) - scaled(shown.along, ends[0])) / size!).sort((x, y) => x - y);
            return own.some((v, k) => Math.abs(v - theirs[k]!) > 1.6 / plot + 0.004);
          });
    if (wrong.length)
      out.push(`The bar from ${wrong[0]!.says} isn't as wide as it was${wrong.length > 1 ? `, and ${wrong.length - 1} more aren't` : ""}.`);
  }

  /* The lines run on where theirs run on, and break where theirs break. */
  if (T.joins.length || shown.joins.length) {
    const key = (a: number, b: number) => (a < b ? `${a}|${b}` : `${b}|${a}`),
      had = new Map(T.joins.flatMap(([a, b]) => (whose.has(a) && whose.has(b) ? [[key(whose.get(a)!, whose.get(b)!), a] as const] : []))),
      has = new Set(shown.joins.map(([a, b]) => key(a, b))),
      by = new Map(all.map((r) => [r.row, r])),
      broken = [...had].filter(([k]) => !has.has(k)).map(([, row]) => by.get(row)!),
      joined = shown.joins.filter(([a, b]) => !had.has(key(a, b))).map(([a]) => by.get(back.get(a) ?? -1));
    if (broken.length)
      out.push(
        `A line runs on past ${called(broken[0]!)} in the student's graph and stops there in ours${broken.length > 1 ? `, and in ${broken.length - 1} more places` : ""}.`,
      );
    if (joined.length) out.push(`A line breaks after ${joined[0] ? called(joined[0]) : "a reading"} in the student's graph and runs on in ours.`);
  }
  /* The loose dots beyond the boxes. */
  if (T.loose?.length || shown.loose?.length) {
    const own = (T.loose ?? []).map((d) => place(d)),
      have = (shown.loose ?? []).map((d) => ({ x: (d.x - l) / (right - l), y: (d.y - t) / (foot - t) }));
    if (own.length !== have.length || own.some((d) => !have.some((q) => Math.hypot(q.x - d.x, q.y - d.y) < 1.5 * MOST_OFF)))
      out.push("The loose dots beyond the boxes aren't where they stood.");
  }
  /* A line that bends between its readings bends the same way. */
  const onPlot = ([x, y]: readonly [number, number]): Spot => ({ x: (x - l) / (right - l), y: (y - t) / (foot - t) }),
    /** The furthest that one way strays from the other, whichever is asked. */
    apart = (a: readonly Spot[], b: readonly Spot[]): number => Math.max(...a.map((p) => distance(p, b)), ...b.map((p) => distance(p, a)));
  for (const s of T.sets) {
    const way = shown.paths?.find((p) => shown.sets[p.set]?.name === s.name)?.pts.map(onPlot);
    if (!s.path && !way) continue;
    if (
      !s.path ||
      !way ||
      apart(
        s.path.map(([x, y]) => place({ x, y })),
        way,
      ) > MOST_OFF
    )
      out.push(`${s.name ? `The line of ${s.name}` : "The line"} doesn't bend as it did.`);
  }
  /* A limit across or a fitted line lies where it lay, under its own name. */
  const guides = T.guides ?? [];
  if (guides.length > shown.guides.length) out.push("A line across the student's graph is missing from ours.");
  else if (guides.length < shown.guides.length) out.push("A line across ours isn't in the student's graph.");
  else
    guides.forEach((q, i) => {
      const name =
        q.name ||
        (q.pts.length === 2 && (q.pts[0]![1] === q.pts[1]![1] || q.pts[0]![0] === q.pts[1]![0]) ? "line across" : "line through the readings");
      if (
        apart(
          q.pts.map(([x, y]) => place({ x, y })),
          shown.guides[i]!.map(onPlot),
        ) > MOST_OFF
      )
        out.push(`The ${name} doesn't lie where it lay.`);
      if (shown.words && q.name && !shown.guideNames?.some((n) => n.guide === i && bare(n.name) === bare(q.name!)))
        out.push(`${q.name} has no name in view.`);
      const dash = seen.guides[i];
      if (shown.own && dash !== undefined && !!q.dash !== !["", "none", "guide"].includes(dash))
        out.push(`The ${name} was ${q.dash ? "broken and is now solid" : "solid and is now broken"}.`);
    });

  out.push(...order(T, shown), ...naming(T, shown, seen), ...followed(T, seen, shown, at));
  if (shown.words) out.push(...numbers(theirs, T, shown, seen, { value, back, share, called: (row) => called(all.find((r) => r.row === row)!) }));
  return [...new Set(out)];
}

/** The same kind of marks, and lines that are solid or broken as theirs were. */
function kinds(T: Theirs, shown: Shown, seen: Seen | null): string[] {
  const out: string[] = [],
    dashes = T.sets.some((s) => s.dash);
  for (const s of T.sets) {
    const k = shown.sets.findIndex((q) => q.name === s.name);
    if (k < 0) continue;
    let own = shown.sets[k]!.drawn;
    const isLine = s.drawn.startsWith("line"),
      who = s.name && T.sets.length > 1 ? `${s.name}: the` : "The";
    if (seen && own.startsWith("line")) {
      // What is painted counts, and not what the drawing calls it.
      const marks = shown.marks.flatMap((m, i) => (m.set === k && m.part === "v" ? [{ ...m, i }] : [])),
        joined = new Set(shown.joins.flat()),
        alone = marks.filter((m) => !joined.has(m.i)).length,
        signs = seen.sets[k]!.signs;
      own = signs >= marks.length && marks.length > alone ? "line with marks" : signs <= alone ? "line" : own;
      if (signs > alone && signs < marks.length) out.push(`${who} marks on the line are only partly there.`);
      const x = marks.map((m) => m.x).sort((a, b) => a - b);
      if (own === "line" && s.drawn === "line with marks" && ((x.at(-1) ?? 0) - (x[0] ?? 0)) / Math.max(1, x.length) <= TOUCHING) own = s.drawn;
      if (!seen.sets[k]!.line && T.joins.some(([a]) => s.rows.includes(a))) out.push(`${who} line isn't painted.`);
    }
    if (own !== s.drawn && !(isLine && own.startsWith("line") && s.rows.length < 2)) {
      out.push(`${who} ${FAMILY[s.drawn]} became ${/^line/.test(own) ? `a ${FAMILY[own]}` : FAMILY[own]}.`);
      break;
    }
    const look = seen?.sets[k]!.line;
    if (!look || !isLine) continue;
    if (s.dash && !look.dash) out.push(`${who} line was broken into dashes and is now solid.`);
    // Where some of theirs are broken, that says something, and a solid one stays solid.
    if (!s.dash && look.dash && dashes) out.push(`${who} line was solid and is now broken into dashes.`);
  }
  if (seen && dashes)
    T.sets.forEach((a, i) =>
      T.sets.slice(i + 1).forEach((b) => {
        const [p, q] = [a, b].map((s) => seen.sets[shown.sets.findIndex((k) => k.name === s.name)]?.line);
        if (p && q && a.dash && b.dash && a.dash !== b.dash && p.dash === q.dash)
          out.push(`${a.name} and ${b.name} had dashes of two kinds and now have the same.`);
      }),
    );
  return out;
}

const alike = (a: Look, b: Look): boolean => a.tone === b.tone && a.dash === b.dash && a.form === b.form;
/** Two lines that cross in theirs look different in ours, or nobody can tell which goes where. */
function followed(T: Theirs, seen: Seen, shown: Shown, at: ReturnType<typeof placesOf>): string[] {
  const own = T.sets.filter((s) => s.drawn.startsWith("line")),
    on = new Set(T.joins.map(([, b]) => b)),
    runs = own.map((s) =>
      s.path
        ? [s.path.map(([x, y]) => ({ x, y }))]
        : runsFrom(
            s.rows.flatMap((row) => {
              const p = at(row, "v");
              return p ? [{ ...p, row }] : [];
            }),
            (p) => on.has(p.row),
          ),
    ),
    looks = own.map((s) => {
      const q = seen.sets[shown.sets.findIndex((k) => k.name === s.name)];
      return q?.line ? { ...q.line, form: q.signs > 1 ? (q.look[0]?.form ?? "") : "" } : null;
    }),
    bars = own.map((s) =>
      s.rows.flatMap((row) => {
        const [v, a, b] = (["v", "lo", "hi"] as const).map((part) => at(row, part));
        return v && (a || b) ? [{ x: v.x, from: (a ?? v).y, to: (b ?? v).y }] : [];
      }),
    ),
    same = tangles(runs, bars).filter(([a, b]) => looks[a] && looks[b] && alike(looks[a]!, looks[b]!));
  return same.length
    ? [
        `The lines of ${own[same[0]![0]]!.name || "one set"} and ${own[same[0]![1]]!.name || "another"} run into each other and look the same, so nobody can follow either${same.length > 1 ? `, and so do ${same.length - 1} more pairs` : ""}.`,
      ]
    : [];
}

/** What the scales and the marks say in numbers and words is what theirs say. */
function numbers(
  theirs: RawTable,
  T: Theirs,
  shown: Shown,
  seen: Seen,
  o: {
    value: ReadonlyMap<number, number>;
    back: ReadonlyMap<number, number>;
    share: (k: "up" | "along", px: number) => number;
    called: (row: number) => string;
  },
): string[] {
  const out: string[] = [],
    size = Math.abs(T.up.ends[1] - T.up.ends[0]);
  for (const k of ["up", "along"] as const) {
    const ends = shown.ends?.[k],
      ticks = seen.ticks.filter((q) => q.axis === k);
    if (!ends || shown[k] === "names") continue;
    const name = k === "up" ? "scale of the numbers" : "scale along the marks";
    if (ticks.length < 2) out.push(`The ${name} has no numbers to read it by.`);
    const [a, b] = ends.map((v) => scaled(shown[k], v)) as [number, number],
      wrong = ticks.find((q) => {
        const here = a + o.share(k, q.at) * (b - a);
        if (shown[k] === "dates") return !dayIn(q.text, here, 0.012 * Math.abs(b - a));
        const v = valueOf(q.text);
        if (Number.isNaN(v) || (shown[k] === "tens" && v <= 0)) return true;
        const round = shown[k] === "tens" ? Math.abs(Math.log10((v + stepOf(q.text) / 2) / v)) : stepOf(q.text) / 2;
        return Math.abs(scaled(shown[k], v) - here) > Math.min(0.02, 0.008 + round / Math.abs(b - a)) * Math.abs(b - a);
      });
    if (wrong) out.push(`The ${name} says ${wrong.text} where it isn't.`);
  }
  /* The numbers written at marks. */
  const slack = (v: number) => (T.up.scale === "tens" ? 0.06 * Math.abs(v) : Math.max(1.6 * (theirs.rings?.fine.y ?? 0), 0.01 * size)),
    off = (text: string, mark: number | undefined): boolean => {
      const v = o.value.get(o.back.get(mark ?? -1) ?? -1),
        n = valueOf(text);
      // A number may be rounded to its last figure, as long as that is too little to see.
      return v !== undefined && !Number.isNaN(n) && Math.abs(n - v) > Math.max(slack(v), Math.min(0.51 * stepOf(text), MOST_OFF * size));
    };
  const bad = [
    ...seen.printed.filter((q) => off(q.text, q.mark)).map((q) => ({ text: q.text, mark: q.mark })),
    ...seen.named
      .filter((q) => q.by === "mark" && q.value && q.marks.every((i) => shown.marks[i]!.set !== q.set || off(q.value, i)))
      .map((q) => ({ text: q.value, mark: q.marks[0] })),
  ];
  if (bad.length) {
    const row = o.back.get(bad[0]!.mark ?? -1);
    out.push(
      `${row === undefined ? "A mark" : o.called(row)} has the number ${bad[0]!.text} at it, and it isn't that${bad.length > 1 ? `, and ${bad.length - 1} more are wrong` : ""}.`,
    );
  }
  /* The words along the scales. */
  if (T.titles) {
    if (shown.own) {
      for (const k of ["up", "along"] as const)
        if (bare(shown.titles?.[k] ?? "") !== bare(T.titles[k]))
          out.push(`The words along a scale were "${T.titles[k]}" and are now "${shown.titles?.[k] ?? ""}".`);
    } else {
      const [a, b] = [T.titles.up, shown.titles?.up ?? ""].map((t) => headingUnit(t).unit);
      if (a && b && bare(a) !== bare(b)) out.push(`The numbers were in ${a} and are now in ${b}.`);
    }
  }
  if (shown.own && seen.rest.length) out.push(`"${seen.rest[0]}" is written on ours and stands at nothing.`);
  return out;
}
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
/** Whether the words of a date are right for a day, or for one a little before or after it. */
function dayIn(text: string, day: number, slack: number): boolean {
  const s = text.toLowerCase();
  for (let k = -8; k <= 8; k++) {
    const d = new Date((day + (k * slack) / 8) * 864e5),
      two = (n: number) => String(n).padStart(2, "0"),
      year = d.getUTCFullYear(),
      quarter = `q${Math.floor(d.getUTCMonth() / 3) + 1}`,
      left = s
        .replace(new RegExp(`\\b${year}\\b|\\b${two(year % 100)}$`), " ")
        .replace(new RegExp(`${MONTHS[d.getUTCMonth()]}[a-z]*`), " ")
        .replace(quarter, " ")
        .replace(`${two(d.getUTCHours())}:${two(d.getUTCMinutes())}`, " ")
        .replace(new RegExp(`(?<!\\d)0?${d.getUTCDate()}(?!\\d)`), " ");
    if (!/[a-z\d]/.test(left)) return true;
  }
  return false;
}

/** How far a place is from a line of many short stretches. */
const distance = (p: Spot, way: readonly Spot[]): number =>
  Math.min(
    ...way.slice(1).map((b, i) => {
      const a = way[i]!,
        [dx, dy] = [b.x - a.x, b.y - a.y],
        k = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
      return Math.hypot(a.x + k * dx - p.x, a.y + k * dy - p.y);
    }),
  );
function grouped<A>(all: readonly A[], by: (a: A) => string): Map<string, A[]> {
  const out = new Map<string, A[]>();
  for (const a of all) (out.get(by(a)) ?? out.set(by(a), []).get(by(a))!).push(a);
  return out;
}
/** One name for each place along the axis, so that 0.30000000000000004 is 0.3. */
function keysFor(T: Theirs, all: readonly Reading[]): (at: string | number) => string {
  if (T.along.scale === "names") return (at) => String(at);
  const own = [...new Set(all.map((r) => r.at))].sort((a, b) => a - b),
    size = Math.abs(T.along.ends[1] - T.along.ends[0]);
  return (at) => {
    const v = Number(at);
    if (!Number.isFinite(v)) return String(at);
    let a = 0,
      b = own.length - 1;
    while (a < b) {
      const m = (a + b) >> 1;
      if (own[m]! < v) a = m + 1;
      else b = m;
    }
    const best = [own[a - 1], own[a]]
        .filter((q): q is number => q !== undefined)
        .reduce((p, q) => (Math.abs(q - v) < Math.abs(p - v) ? q : p), Infinity),
      slack = T.along.scale === "tens" ? 0.01 * Math.abs(v) : 0.006 * size;
    return Math.abs(best - v) <= slack ? String(best) : String(v);
  };
}
/** The one stretch and the one shift that bring their places closest to ours. */
function fitted(a: readonly number[], b: readonly number[]): { k: number; c: number } {
  const n = a.length,
    ma = a.reduce((s, v) => s + v, 0) / n,
    mb = b.reduce((s, v) => s + v, 0) / n;
  let p = 0,
    q = 0;
  a.forEach((v, i) => {
    p += (v - ma) * (b[i]! - mb);
    q += (v - ma) ** 2;
  });
  const k = q < 1e-6 ? 1 : p / q;
  return { k, c: mb - k * ma };
}

/** The names along the axis stand in their order, and the pieces of a pile lie in theirs. */
function order(T: Theirs, shown: Shown): string[] {
  const out: string[] = [];
  if (T.along.names && shown.along === "names") {
    const had = [...T.along.names].sort((a, b) => a.at - b.at).map((n) => n.name),
      has = [...shown.places].sort((a, b) => a.at - b.at).map((n) => n.name);
    const lost = had.filter((n) => !has.includes(n));
    if (lost.length) out.push(`${list(lost)} ${lost.length > 1 ? "have" : "has"} no place along the axis.`);
    else if (had.join("\n") !== has.join("\n")) out.push(`The names stand in another order: ${list(has)}, where theirs is ${list(had)}.`);
    const span = T.lying ? [shown.frame[1], shown.frame[3]] : [shown.frame[0], shown.frame[2]],
      off = T.along.names.find((n) => {
        const q = shown.places.find((p) => p.name === n.name);
        return q && Math.abs((q.at - span[0]!) / (span[1]! - span[0]!) - n.at) > MOST_OFF;
      });
    if (!out.length && off) out.push(`The name ${off.name} doesn't stand where it stood.`);
  }
  const names = T.sets.map((s) => s.name),
    mine = shown.sets.map((s) => s.name);
  if (names.length === mine.length && names.every((n) => mine.includes(n)) && names.join("\n") !== mine.join("\n"))
    out.push(`The sets are in another order: ${list(mine)}, where theirs is ${list(names)}.`);
  return out;
}

/** Everybody has a name in view, and each name stands at its own marks. */
function naming(T: Theirs, shown: Shown, seen: Seen): string[] {
  if (!shown.words) return [];
  const out: string[] = [];
  if (T.along.names && shown.along === "names") {
    const bare1 = shown.places.filter((p) => !seen.places.has(p.name)).map((p) => p.name);
    // Steps of one kind, "1990, 1991, 1992", are read off the ones that are written, as numbers on a scale are.
    if (bare1.length && (shown.places.length - bare1.length < 2 || !shown.places.every((p) => /\d/.test(p.name))))
      out.push(`${list(bare1)} ${bare1.length > 1 ? "have" : "has"} no name in view.`);
  }
  if (T.sets.length < 2) return out;
  const without = T.sets.filter((s) => !seen.named.some((n) => shown.sets[n.set]!.name === s.name)).map((s) => s.name);
  if (without.length) out.push(`${list(without)} ${without.length > 1 ? "have" : "has"} no name in view.`);
  const cut = seen.named.find((n) => n.cut && shown.sets.some((s, k) => k !== n.set && saysName(n.word, s.name)));
  if (cut) out.push(`"${cut.word}" is cut where it would tell ${shown.sets[cut.set]!.name} from the others.`);
  for (const n of seen.named) {
    const name = shown.sets[n.set]!.name,
      own = looksOf(shown, seen, n.set),
      fits = (q: Look, all: readonly Look[]) => all.some((a) => alike(a, q));
    if (n.by === "mark" && !n.marks.some((i) => shown.marks[i]!.set === n.set)) out.push(`The name ${name} doesn't stand at its own marks.`);
    if (!n.look) continue;
    if (!fits(n.look, own)) out.push(`The sample before ${name} isn't how it is painted.`);
    else if (n.by === "look") {
      const other = shown.sets.findIndex((_, k) => k !== n.set && fits(n.look!, looksOf(shown, seen, k)));
      if (other >= 0) out.push(`${name} and ${shown.sets[other]!.name} look the same in the key.`);
    }
  }
  return out;
}
/** How a set is painted, as a sample in a key has to show it: its line with the sign at its marks, or its signs, bars or boxes. */
function looksOf(shown: Shown, seen: Seen, k: number): Look[] {
  const { line, look } = seen.sets[k]!;
  if (!line) return look;
  return [{ ...line, form: shown.sets[k]!.drawn === "line with marks" ? (look[0]?.form ?? "") : "" }];
}

/** What stands where in a drawing of another form, which writes nothing down: read off its marks and what each says when it is pressed. A plain line where that can't be told. */
function foundIn(T: Theirs, all: readonly Reading[], ours: Pick<Laid, "scene" | "hits">): Shown | string {
  const { hits, scene } = ours,
    grid = scene.room.grids;
  if (!hits.x.length || grid.length < 2) return "The drawing can't be held against the student's own graph.";
  const L = Math.min(...grid.map((q) => q[0])),
    R = Math.max(...grid.map((q) => q[1])),
    names = T.sets.map((s) => s.name),
    marks: Shown["marks"] = [],
    left = new Set(hits.x.keys()),
    words = hits.x.map((_, i) => {
      const r = hits.read(i);
      return [r.title, ...r.rows.map((q) => q.text)].join(" \n ");
    }),
    said = words.map((w) =>
      [
        ...w
          .replace(/(?<=\d),(?=\d{3})/g, "")
          .replace(/\u2212/g, "-")
          .matchAll(/-?\d+(?:\.\d+)?/g),
      ].map((m) => ({ v: Number(m[0]), dp: (m[0].split(".")[1] ?? "").length })),
    ),
    speaks = (i: number, v: number) => said[i]!.some((n) => Math.abs(n.v - v) <= 0.51 * 10 ** -n.dp + 1e-9),
    calls = (i: number, name: string) => !name || ` ${words[i]!.toLowerCase()} `.includes(name.toLowerCase());
  let lost = 0;
  for (const r of all) {
    const name = names[r.set]!,
      i = [...left].find((k) => calls(k, name) && speaks(k, r.v) && (T.along.scale === "names" ? calls(k, r.says) : speaks(k, r.at)));
    if (i === undefined) {
      lost++;
      continue;
    }
    left.delete(i);
    marks.push({ set: r.set, at: T.along.scale === "names" ? r.says : r.at, part: "v", x: hits.x[i]!, y: hits.y[i]! });
  }
  if (lost > 0.2 * all.length)
    return "The drawing can't be held against the student's own graph, because its marks don't say which readings they are.";
  return {
    frame: [L, Math.min(...grid.map((q) => q[2])), R, Math.max(...grid.map((q) => q[2]))],
    sheet: false,
    words: false,
    lying: T.lying,
    along: T.along.scale,
    up: T.up.scale,
    places: (T.along.names ?? []).map((n) => ({ name: n.name, at: n.at, written: true })),
    sets: T.sets.map((s) => ({ name: s.name, drawn: s.drawn })),
    marks,
    joins: [],
    bars: [],
    guides: [],
  };
}
