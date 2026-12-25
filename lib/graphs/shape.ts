import type { Laid } from "@/components/graphs/draw";
import type { Shown } from "@/components/graphs/draw/shown";
import type { Drawn, Part, Theirs } from "./rings";
import type { RawTable } from "./read";
import { fromNought, placesOf, readingsOf, type Reading } from "./theirs";

/**
 * The eleventh safeguard. A redraw of a student's own graph opens in the shape it had, and this looks at the finished drawing to see that it does: the same marks
 * at the same places on the same two scales, in the same order, joined where theirs were joined, with everybody there and named. It works from where their marks
 * stood on their own page and from where ours stand on ours, and never from what the recipe says they should be.
 *
 * It says what is wrong in plain lines, and nothing when the shape is kept. Nothing here mends a drawing, and no setting turns it off: where a line comes back,
 * the redraw isn't offered and the student keeps their own picture.
 */

/** No reading may stand further than this from its own place, as a share of the plot. */
export const MOST_OFF = 0.02;
/** How much a scale may be longer or shorter than theirs. */
export const STRETCH = [0.8, 1.25] as const;
/** How far the ends of a scale may be from theirs: within a step of the grid. */
const END = 0.22;
/** The two plots have the same width over height to this share, where they stand side by side. */
const RATIO = 0.03;

type Spot = { x: number; y: number };
const pct = (v: number): string => `${Math.max(1, Math.round(100 * v))}%`;
const list = (all: readonly string[], most = 3): string => {
  const some = all.slice(0, most),
    more = all.length - some.length;
  return more > 0 ? `${some.join(", ")} and ${more} more` : some.length > 1 ? `${some.slice(0, -1).join(", ")} and ${some.at(-1)}` : (some[0] ?? "");
};
const family = (d: Drawn): string => (d.startsWith("line") ? "lines" : d === "pieces" ? "stacked bars" : d === "bins" ? "touching bars" : d);

export function keepsShape(theirs: RawTable, ours: Pick<Laid, "scene" | "hits" | "svg">): string[] {
  const T = theirs.theirs,
    all = readingsOf(theirs);
  if (!T || !all) return ["We don't know enough about how the graph was drawn to check ours against it."];
  const shown = ours.scene.shown ?? foundIn(T, all, ours);
  if (typeof shown === "string") return [shown];
  const out: string[] = [],
    at = placesOf(T),
    many = T.sets.length > 1,
    /** "V5 at 1 h", "Steel A", as a person would say which mark is meant. */
    called = (r: Reading): string => {
      const set = T.sets[r.set]!.name;
      return many && set ? `${set} at ${r.says}` : r.says || set || "A reading";
    };

  /* The same kind of marks. */
  if (shown.sets.length !== T.sets.length || T.sets.some((s) => !shown.sets.some((q) => q.name === s.name))) {
    const lost = T.sets.filter((s) => !shown.sets.some((q) => q.name === s.name)).map((s) => s.name);
    if (lost.length) out.push(`${list(lost)} ${lost.length > 1 ? "are" : "is"} missing.`);
    const more = shown.sets.filter((q) => !T.sets.some((s) => s.name === q.name)).map((q) => q.name);
    if (more.length) out.push(`${list(more)} ${more.length > 1 ? "aren't" : "isn't"} in the student's own graph.`);
  }
  for (const s of T.sets) {
    const q = shown.sets.find((k) => k.name === s.name);
    if (q && family(q.drawn) !== family(s.drawn)) {
      out.push(`${s.name && many ? `${s.name}: the` : "The"} ${family(s.drawn)} became ${family(q.drawn)}.`);
      break;
    }
  }
  if (shown.lying !== T.lying) out.push(T.lying ? "The bars lay on their side and now they stand." : "What stood upright now lies on its side.");

  /* The same scales. */
  const says = { numbers: "even steps", tens: "steps of tens", dates: "dates", names: "names" };
  if (shown.up !== T.up.scale) out.push(`The scale of the numbers went by ${says[T.up.scale]} and now goes by ${says[shown.up]}.`);
  if (shown.along !== T.along.scale) out.push(`The scale along the marks went by ${says[T.along.scale]} and now goes by ${says[shown.along]}.`);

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
    r.five ? ["b0", "b1", "b2", "b3", "b4"] : ["v", ...(r.lo !== undefined || r.hi !== undefined ? (["lo", "hi"] as const) : [])];
  for (const [k, group] of grouped(
    all,
    (r) => `${T.sets[r.set]!.name}|${near(T.along.scale === "names" ? (T.along.names?.[r.at]?.name ?? r.says) : r.at)}`,
  ))
    for (const part of parts(group[0]!)) {
      const has = group.flatMap((r) => {
          const a = at(r.row, part);
          return a ? [{ r, a }] : [];
        }),
        left = [...(mine.get(`${k}|${part}`) ?? [])];
      if (!has.length && left.length && (part === "lo" || part === "hi"))
        out.push(`${called(group[0]!)} has an error bar that isn't in the student's graph.`);
      if (left.length > has.length && part === "v")
        out.push(`${called(group[0]!)} has ${left.length} marks, and there ${has.length === 1 ? "was one" : `were ${has.length}`}.`);
      // Several marks at one place are matched by height.
      const by = (p: Spot) => (T.lying ? p.x : -p.y) + 1e-3 * (T.lying ? p.y : p.x);
      has.sort((p, q) => by(p.a) - by(q.a));
      left.sort((p, q) => by(frac(p)) - by(frac(q)));
      has.forEach(({ r, a }, j) => {
        const i = left[j];
        if (i === undefined)
          lost.push(part === "v" || part === "b2" ? called(r) : `the ${part === "lo" || part === "hi" ? "error bar" : "box"} of ${called(r)}`);
        else {
          pairs.push({ r, part, a, i });
          if (part === "v") whose.set(r.row, i);
        }
      });
    }
  if (lost.length) out.push(`${list([...new Set(lost)])} ${new Set(lost).size > 1 ? "aren't" : "isn't"} in the drawing.`);
  if (!pairs.length) return [...out, "None of the readings could be found in the drawing."];

  /* Where they stand: one shift and one stretch for each axis, and then every mark at its own place. */
  const long = T.sets.some((s) => s.drawn === "bars" || s.drawn === "pieces" || s.drawn === "bins"),
    raised = long ? fromNought(T) : null,
    far: { r: Reading; by: number; way: "x" | "y" }[] = [],
    moved = { x: { k: 1, c: 0 }, y: { k: 1, c: 0 } },
    place = (p: Spot): Spot => ({ x: moved.x.c + moved.x.k * p.x, y: moved.y.c + moved.y.k * p.y });
  for (const way of ["x", "y"] as const) {
    const up = way === (T.lying ? "x" : "y"),
      // Bars that start above nought are stretched on purpose, by as much as nought is below them and no more, and the page says so.
      A = pairs.map((p) => (up && raised ? raised.at(p.a[way]) : p.a[way])),
      B = pairs.map((p) => frac(p.i)[way]),
      { k, c } = fitted(A, B),
      name = up ? "scale of the numbers" : way === "x" ? "scale along the bottom" : "scale up the side";
    moved[way] = { k, c };
    pairs.forEach((p, j) => {
      const by = Math.abs(B[j]! - (c + k * A[j]!));
      if (by > MOST_OFF) far.push({ r: p.r, by, way });
    });
    if (k < 0 && Math.max(...A) - Math.min(...A) > 0.05) out.push(`The ${name} runs the other way.`);
    else if (Math.max(...A) - Math.min(...A) > 0.02) {
      if (k < STRETCH[0] || k > STRETCH[1]) out.push(`The ${name} is ${k < 1 ? "squeezed to" : "stretched to"} ${Math.round(100 * k)}% of theirs.`);
      else if (Math.abs(c) > END || Math.abs(c + k - 1) > END) out.push(`The ${name} doesn't start and end where theirs does.`);
    } else {
      const off = Math.abs(B[0]! - A[0]!);
      if (off > END) out.push(`The marks stand ${pct(off)} of the plot from where they stood.`);
    }
  }
  if (far.length) {
    const worst = far.reduce((a, q) => (q.by > a.by ? q : a));
    out.push(
      `The readings no longer stand where they stood: ${called(worst.r)} is ${pct(worst.by)} of the ${worst.way === "x" ? "width" : "height"} away${far.length > 1 ? `, and ${new Set(far.map((q) => q.r.row)).size - 1 || "no"} more have moved` : ""}.`.replace(
        ", and no more have moved",
        "",
      ),
    );
  }
  /* The proportions, where the two stand side by side. */
  const wide = (right - l) / (foot - t);
  if (shown.sheet && Math.abs(wide / T.wide - 1) > RATIO)
    out.push(`The plot is ${wide.toFixed(2)} times as wide as it is high, and theirs is ${T.wide.toFixed(2)}.`);

  /* Bars start at nought, and are as long as their numbers. */
  if (long) {
    if (shown.nought === undefined) out.push("The bars have no nought to start from.");
    else {
      const cut = shown.bars.filter((b) => shown.sets[shown.marks[b.mark]!.set]?.drawn !== "pieces" && Math.abs(b.from - shown.nought!) > 1);
      if (cut.length) out.push(`${cut.length > 1 ? `${cut.length} bars don't` : "One bar doesn't"} start at nought.`);
      const by = new Map([...whose].map(([row, i]) => [i, row])),
        v = new Map(all.map((r) => [r.row, r.v])),
        // Pixels for one of the measure, from each bar. They are all the same where length is read as amount.
        each = shown.bars.flatMap((b) => {
          const n = v.get(by.get(b.mark) ?? -1);
          return n ? [{ k: Math.abs(b.to - b.from) / Math.abs(n), px: Math.abs(b.to - b.from), n: Math.abs(n) }] : [];
        }),
        top = each.reduce((a, q) => (q.px > a.px ? q : a), { k: 0, px: 0, n: 0 });
      if (each.some((q) => Math.abs(q.px - q.n * top.k) > Math.max(1.5, 0.01 * top.px))) out.push("The bars aren't as long as their numbers.");
    }
  }

  /* The lines run on where theirs run on, and break where theirs break. */
  if (ours.scene.shown && (T.joins.length || shown.joins.length)) {
    const key = (a: number, b: number) => (a < b ? `${a}|${b}` : `${b}|${a}`),
      had = new Map(T.joins.flatMap(([a, b]) => (whose.has(a) && whose.has(b) ? [[key(whose.get(a)!, whose.get(b)!), a] as const] : []))),
      has = new Set(shown.joins.map(([a, b]) => key(a, b))),
      by = new Map(all.map((r) => [r.row, r])),
      back = new Map([...whose].map(([row, i]) => [i, row])),
      broken = [...had].filter(([k]) => !has.has(k)).map(([, row]) => by.get(row)!),
      joined = shown.joins.filter(([a, b]) => !had.has(key(a, b))).map(([a]) => by.get(back.get(a) ?? -1));
    if (broken.length)
      out.push(
        `A line runs on past ${called(broken[0]!)} in the student's graph and stops there in ours${broken.length > 1 ? `, and in ${broken.length - 1} more places` : ""}.`,
      );
    if (joined.length) out.push(`A line breaks after ${joined[0] ? called(joined[0]) : "a reading"} in the student's graph and runs on in ours.`);
    const drawn = strokes(ours.svg),
      bent = new Set((shown.paths ?? []).map((p) => p.set)),
      bare = shown.joins.filter(([a, b]) => !bent.has(shown.marks[a]!.set) && !drawn(shown.marks[a]!, shown.marks[b]!));
    if (bare.length)
      out.push(`${bare.length > 1 ? `${bare.length} stretches of line are` : "One stretch of line is"} missing from the drawing itself.`);
  }
  /* The loose dots beyond the boxes. */
  if (T.loose?.length || shown.loose?.length) {
    const own = (T.loose ?? []).map((d) => place(d)),
      have = (shown.loose ?? []).map((d) => ({ x: (d.x - l) / (right - l), y: (d.y - t) / (foot - t) }));
    if (own.length !== have.length || own.some((d) => !have.some((q) => Math.hypot(q.x - d.x, q.y - d.y) < 1.5 * MOST_OFF)))
      out.push("The loose dots beyond the boxes aren't where they stood.");
  }
  /* A line that bends between its readings bends the same way. */
  if (ours.scene.shown)
    for (const s of T.sets) {
      const own = shown.paths?.find((p) => shown.sets[p.set]?.name === s.name)?.pts,
        way = own?.map(([x, y]) => ({ x: (x - l) / (right - l), y: (y - t) / (foot - t) }));
      if (!s.path && !way) continue;
      const off = s.path && way ? Math.max(...s.path.map(([x, y]) => distance(place({ x, y }), way))) : 1;
      if (off > MOST_OFF) out.push(`${s.name ? `The line of ${s.name}` : "The line"} doesn't bend as it did.`);
    }
  if (ours.scene.shown && (T.guides?.length ?? 0) !== shown.guides.length) out.push("A line across the student's graph is missing from ours.");

  const nameless =
    shown.words && ours.scene.shown ? (T.guides ?? []).filter((q) => q.name && !shown.guideNames?.includes(q.name)).map((q) => q.name!) : [];
  if (nameless.length) out.push(`${list(nameless)} ${nameless.length > 1 ? "have" : "has"} no name in view.`);

  out.push(...order(T, shown), ...naming(T, shown));
  // Numbers in the right places could still be dots where the student drew bars. Only a drawing that writes down what it is made of can pass.
  if (!ours.scene.shown && !out.length)
    out.push("The drawing doesn't say what it is made of, so we can't tell that it keeps the student's own marks.");
  return out;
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
        return q && Math.abs((q.at - span[0]!) / (span[1]! - span[0]!) - n.at) > 2 * MOST_OFF;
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
function naming(T: Theirs, shown: Shown): string[] {
  if (!shown.words) return [];
  const out: string[] = [];
  if (T.along.names && shown.along === "names") {
    const bare = shown.places.filter((p) => !p.written).map((p) => p.name);
    // Steps of one kind, "1990, 1991, 1992", are read off the ones that are written, as numbers on a scale are.
    if (bare.length && !shown.places.every((p) => /\d/.test(p.name))) out.push(`${list(bare)} ${bare.length > 1 ? "have" : "has"} no name in view.`);
  }
  if (T.sets.length < 2) return out;
  const without = T.sets.filter((s) => !shown.named.some((n) => n.name === s.name)).map((s) => s.name);
  if (without.length) out.push(`${list(without)} ${without.length > 1 ? "have" : "has"} no name in view.`);
  const looks = shown.named.filter((n) => n.by === "look").map((n) => shown.sets.find((s) => s.name === n.name)?.look);
  if (new Set(looks).size < looks.length) out.push("Two sets in the key look the same.");
  const queue = shown.named.filter((n) => n.by === "order");
  if (queue.some((n, i) => i && n.y < queue[i - 1]!.y - 0.5)) out.push("The names in the key aren't in the order the lines stand in.");
  for (const n of shown.named.filter((q) => q.by !== "look")) {
    // The mark a name points at has to be one of its own.
    const own = shown.marks.filter((m) => shown.sets[m.set]?.name === n.name),
      gap = Math.min(
        ...own.map((m) =>
          n.by === "mark" && family(shown.sets[m.set]!.drawn) === "stacked bars" ? Math.abs(m.y - n.y) : Math.hypot(m.x - n.x, m.y - n.y),
        ),
      );
    if (gap > 2) out.push(`The name ${n.name} doesn't stand at its own marks.`);
  }
  return out;
}

/** Whether the drawing has a straight stroke from one place to another. */
function strokes(svg: string): (a: Spot, b: Spot) => boolean {
  const seen = new Set<string>(),
    key = (x: number, y: number) => `${x.toFixed(1)},${y.toFixed(1)}`;
  for (const [, d] of svg.matchAll(/ d="(M[^"]*L[^"]*)"/g)) {
    let last = "";
    for (const [, how, x, y] of d!.matchAll(/([ML])(-?[\d.]+) (-?[\d.]+)/g)) {
      const here = key(Number(x), Number(y));
      if (how === "L" && last) seen.add(`${last}|${here}`);
      last = here;
    }
  }
  const r = (v: number) => Math.round(v * 10) / 10;
  return (a, b) => seen.has(`${key(r(a.x), r(a.y))}|${key(r(b.x), r(b.y))}`) || seen.has(`${key(r(b.x), r(b.y))}|${key(r(a.x), r(a.y))}`);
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
    sets: T.sets.map((s) => ({ name: s.name, drawn: s.drawn, look: s.name })),
    marks,
    joins: [],
    named: [],
    bars: [],
    nought: 0,
    guides: [],
  };
}
