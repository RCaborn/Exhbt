import { stepped } from "@/lib/graphs/steps";
import { apart, clump, pile, r1, radius } from "./marks";
import { datesOf, dateTicks, logTicks, mean, median, nice, scale, ticks, undated, type Scale, type Tick, startsAt } from "./scale";
import { LEAD, type Graph, type Scene, type Shade, type Line } from "./scene";
import { EDGE, endNames, fitRows, keyed, noteLine, turned, type Tag } from "./kit";
import { match } from "./slice";
import { fill, cell, dateShow, forEach, howOf, lineIs, number, unit, wrap } from "./text";
import { levels as flat, mainStep } from "./levels";
import { inTitle } from "./order";
import { EACH, type Box } from "./place";

export const tickSize = (s: Scene) => (s.phone ? 13 : 14);

/** A scale's name in the rows it takes over the plot. Whoever keeps room for it counts these same rows, so a name that breaks in a wide face never lies on the numbers under it. */
export const nameRows = (s: Scene, name: string, right = s.w - EDGE): string[] => (s.words && name ? wrap(name, right, tickSize(s), "r", s.m) : []);
/** The room a scale's name takes, with clear space under it. */
export const nameRoom = (s: Scene, name: string, right?: number) => {
  const n = nameRows(s, name, right).length;
  return n ? n * tickSize(s) * LEAD + 16 : s.words ? 12 : 4;
};
/** The left scale: numbers, hairlines and the name above it. Returns where the plot starts. */
export function leftAxis(s: Scene, y: Scale, ts: Tick[], left: number, right: number, name: string, top: number, o: { grid?: boolean } = {}) {
  const z = tickSize(s);
  for (const t of ts) {
    const at = y(t.v);
    if (o.grid) {
      s.line("ground", `M${r1(left)} ${r1(at)}H${r1(right)}`, "gx-grid");
      s.room.grids.push([left, right, at]);
    }
    if (s.words) s.write("ground", [{ text: t.text, size: z, tone: "muted", tick: true }], left - 8, at - z * 0.62, "end");
  }
  if (s.words && name)
    s.write(
      "ground",
      nameRows(s, name).map((text) => ({ text, size: z, tone: "muted" as const })),
      0,
      top,
    );
}
/** Two scales of one measure name it once, on the upright one: "Phone on desk, reaction time" and then "Phone in other room". */
const once = (foot: string, up: string, measure?: string): string => {
  if (!measure || !up.toLowerCase().includes(measure.toLowerCase())) return foot;
  const at = foot.toLowerCase().indexOf(`, ${measure.toLowerCase()}`);
  return at < 3 ? foot : foot.slice(0, at) + foot.slice(at + 2 + measure.length);
};
export function footAxis(
  s: Scene,
  x: Scale,
  ts: Tick[],
  foot: number,
  left: number,
  right: number,
  name: string,
  o: { grid?: number; gap?: number; /** Filled with the numbers that had room. */ shown?: number[] } = {},
) {
  const z = tickSize(s),
    gap = o.gap ?? 6;
  const spot = (t: Tick) => {
      const w = s.m(t.text, z, t.named ? "b" : "r");
      return { w, cx: Math.max(w / 2, Math.min(s.w - w / 2, x(t.v))) };
    },
    apart = (a: { w: number; cx: number }, b: { w: number; cx: number }) => Math.abs(a.cx - b.cx) >= (a.w + b.w) / 2 + 9,
    said = ts.filter((t) => t.text),
    // The title's own places have their numbers first, then the two ends of the scale, which say how far it runs. Those between give way to them.
    kept = new Map(ts.filter((t) => t.named).map((t) => [t, spot(t)]));
  for (const t of s.words ? [said[0], said.at(-1)] : [])
    if (t && !kept.has(t) && [...kept.values()].every((k) => apart(k, spot(t)))) kept.set(t, spot(t));
  // Where the numbers of an even scale are too many, every second one is there, or every third: never the first two and then none.
  const step = said.length > 3 ? (x(said.at(-1)!.v) - x(said[0]!.v)) / (said.length - 1) : NaN,
    even = said.every((t, i) => Math.abs((x(t.v) - x(said[0]!.v)) / step - i) < 0.05),
    clear = (t: Tick): boolean => [...kept.values()].every((k) => apart(k, spot(t))),
    every = !even
      ? 1
      : ([1, 2, 3, 4, 5].find((n) => {
          const l = said.filter((t, i) => i % n === 0 && !kept.has(t) && clear(t)).map(spot);
          return l.slice(1).every((q, i) => apart(l[i]!, q));
        }) ?? 1);
  let reach = -Infinity;
  for (const t of ts) {
    const at = x(t.v),
      { w, cx } = spot(t);
    if (o.grid !== undefined) s.line("ground", `M${r1(at)} ${r1(o.grid)}V${r1(foot)}`, "gx-grid");
    s.line("ground", `M${r1(at)} ${r1(foot + gap)}v5`, "gx-tick");
    if (s.words && t.text && cx - w / 2 > reach + 9 && (kept.has(t) || (clear(t) && said.indexOf(t) % every === 0))) {
      s.write(
        "ground",
        [{ text: t.text, size: z, tick: true, ...(t.named ? { tone: "ink" as const, weight: "b" as const } : { tone: "muted" as const }) }],
        cx,
        foot + gap + 7,
        "middle",
      );
      reach = cx + w / 2;
      o.shown?.push(t.v);
    }
  }
  if (s.words && name) {
    const n = wrap(name, right, z, "r", s.m);
    s.write(
      "ground",
      n.map((text) => ({ text, size: z, tone: "muted" as const })),
      right,
      foot + gap + 7 + z * 1.4,
      "end",
    );
    return foot + gap + 7 + z * 1.4 + n.length * z * 1.24;
  }
  return foot + gap + 7 + z * 1.3;
}
export const leftRoom = (s: Scene, ts: Tick[]) => (s.words ? Math.ceil(Math.max(...ts.map((t) => s.m(t.text, tickSize(s), "r")))) + 9 : 1);
export const frame = (s: Scene, l: number, t: number, r: number, b: number) => s.line("ground", `M${r1(l)} ${r1(t)}V${r1(b)}H${r1(r)}`, "gx-frame");

const low = (t: string) => (/^[A-Z][a-z]/.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t);

/** Whether groups of points lie among each other: more than a few have one of another group as their nearest neighbour. */
function mixed(p: number[][], of: number[]): boolean {
  const step = Math.max(1, Math.floor(p.length / 120)),
    other = Math.max(1, Math.floor(p.length / 1500));
  let own = 0,
    n = 0;
  for (let i = 0; i < p.length; i += step) {
    let best = Infinity,
      k = -1;
    for (let j = 0; j < p.length; j += other)
      if (j !== i) {
        const d = (p[i]![0]! - p[j]![0]!) ** 2 + (p[i]![1]! - p[j]![1]!) ** 2;
        if (d < best) {
          best = d;
          k = of[j]!;
        }
      }
    n++;
    if (k === of[i]) own++;
  }
  return n > 4 && own / n < 0.8;
}
/** Least squares, on the scales as drawn. */
function fitted(xs: number[], ys: number[]) {
  const a = mean(xs),
    b = mean(ys);
  let p = 0,
    q = 0;
  xs.forEach((x, i) => {
    p += (x - a) * (ys[i] - b);
    q += (x - a) ** 2;
  });
  return { k: p / q, c: b - (p / q) * a };
}

/** Not a thing there can be more of: a score or a rate is higher. */
const SCORED = /\b(?:scores?|ratio|index|rate|rating|grade|mark|level|density|average)$/i;
export function plane(s: Scene, g: Graph) {
  const r = g.r,
    xn = r.x!,
    yn = r.y[0],
    X = g.val(xn),
    Y = g.val(yn),
    xc = g.col(xn)!,
    yc = g.col(yn)!;
  const rows: number[] = [];
  for (let i = 0; i < g.n; i++) if (X[i] !== null && Y[i] !== null) rows.push(i);
  const by = g.col(r.by),
    same = r.guide?.kind === "same",
    none = r.form === "nothing",
    flip = !!r.flip && !same,
    title = flip ? turned(g, g.title(yn)) : g.title(yn);
  const lx = !!r.log?.includes("x"),
    ly = !!r.log?.includes("y");
  const xs = rows.map((i) => X[i]!),
    ys = rows.map((i) => Y[i]!);
  const kinds = new Set(xs).size,
    columns = stepped(xs);

  // Which rows are picked out. A slice that names a group and something more rings the rows and keeps the whole group strong.
  const mark = g.fact(r.mark),
    picked = g.picked(),
    group = by ? g.group(mark?.where) : null;
  const inGroup = (i: number) => (by && group !== null ? by.v![i] === group : false);
  const ringed = picked && by && group !== null && rows.some((i) => inGroup(i) && !picked[i]) ? rows.filter((i) => picked[i]) : null,
    L = g.leads();
  // Of two groups the later is dark. Of three nobody is, unless the title calls it by name.
  const late = !by?.levels
    ? []
    : by.levels.length < 3
      ? [by.levels.length - 1]
      : inTitle(
          g,
          by.levels.map((l) => g.called(l)),
        );
  // More than a dozen are too many to ring: then only they are dark, the rest of their group keeps the usual shade, and the other groups step back.
  const slice = !!ringed && ringed.length > 12;
  const strong = (i: number) =>
    slice
      ? picked![i]!
      : L
        ? L.length
          ? L.includes(by!.v![i]!)
          : !!picked?.[i] && group === null
        : by && group !== null
          ? inGroup(i)
          : by && !picked
            ? late.includes(by.v![i]!)
            : !!picked?.[i];
  const shade = (i: number): Exclude<Shade, "ink"> => (strong(i) ? "strong" : slice && !inGroup(i) ? "quiet" : "soft");

  /** The shade a group's name wears: that of most of its marks. */
  const most = (own: number[]) => shade(own.filter(strong).length * 2 > own.length ? own.find(strong)! : own.find((i) => !strong(i))!);

  // Scales
  const levels = g.lines().at(-1);
  let x0 = Math.min(...xs),
    x1 = Math.max(...xs),
    y0 = Math.min(...ys),
    y1 = Math.max(...ys);
  for (const v of g.lines()) {
    if (r.guide!.axis === "x") {
      x0 = Math.min(x0, v);
      x1 = Math.max(x1, v);
    } else {
      y0 = Math.min(y0, v);
      y1 = Math.max(y1, v);
    }
  }
  if (same) {
    x0 = y0 = Math.min(x0, y0);
    x1 = y1 = Math.max(x1, y1);
  }
  const zero = (lo: number, hi: number, own = false) => (lo > 0 && lo < hi * 0.35 && !own ? 0 : lo);
  const ny = s.phone ? 5 : 6,
    nx = s.phone ? 5 : 8;
  if (!ly) [y0, y1] = nice(zero(y0, y1, flip), y1, ny);
  else {
    y0 *= 0.9;
    y1 *= 1.1;
  }
  if (same) {
    x0 = y0;
    x1 = y1;
  }
  // Readings that stand in columns step sideways, so the first and the last column have half a column's room beside them.
  else if (columns) {
    const f = lx ? Math.log : (v: number) => v,
      back = lx ? Math.exp : (v: number) => v,
      at1 = [...new Set(xs)].sort((a, b) => a - b).map(f),
      gap = Math.min(...at1.slice(1).map((v, i) => v - at1[i]!), at1.at(-1)! - at1[0]! || 1);
    x0 = back(f(x0) - gap * 0.55);
    x1 = back(f(x1) + gap * 0.55);
  } else if (lx) {
    x0 *= 0.92;
    x1 *= 1.08;
  } else if (xc.type !== "date") [x0, x1] = nice(zero(x0, x1), x1, nx * 2);

  const yt = ly ? logTicks(y0, y1, ny) : ticks(y0, y1, ny);
  const left = leftRoom(s, yt),
    z = tickSize(s);
  // Lines of averages are named where they end, in a margin kept for the names.
  const called = columns && !none && s.words && by?.levels && by.levels.length > 1 ? by.levels.map((n) => g.called(n)) : null,
    widest = Math.max(0, ...(called ?? []).flatMap((n) => n.split(/\s+/)).map((t) => s.m(t, s.tag, "b"))),
    names = called?.map((n) => fitRows(s, n, Math.min(s.w * 0.42 - 14, Math.max(widest + 1, s.phone ? 88 : 140)), "b", 4)),
    right = s.w - (columns ? 2 : 6) - (names ? Math.max(...names.flat().map((t) => s.m(t, s.tag, "b"))) + 14 : 0);
  const wide = right - left,
    over = nameRows(s, title).length * z * LEAD;
  // Groups that lie among each other have no place of their own to be named at, so a key over the plot names them.
  const key =
    by?.levels &&
    by.levels.length > 1 &&
    !columns &&
    !none &&
    s.words &&
    (s.keys ||
      mixed(
        rows.map((i) => [
          (lx ? Math.log(X[i]!) - Math.log(x0) : X[i]! - x0) / ((lx ? Math.log(x1) - Math.log(x0) : x1 - x0) || 1),
          ((ly ? Math.log(Y[i]!) - Math.log(y0) : Y[i]! - y0) / ((ly ? Math.log(y1) - Math.log(y0) : y1 - y0) || 1)) * 0.7,
        ]),
        rows.map((i) => by.v![i]!),
      ))
      ? keyed(
          s,
          by.levels.flatMap((n, k): [Shade, string][] => {
            const own = rows.filter((i) => by.v![i] === k);
            return own.length ? [[most(own), g.called(n)]] : [];
          }),
          undefined,
          over ? over + 6 : 0,
          4.5,
        )
      : 0;
  const top = (key ? key + 14 : nameRoom(s, title)) + s.head,
    high = s.tall
      ? s.tall - top - (s.words ? 52 : 6)
      : same
        ? Math.min(wide, s.phone ? wide : wide * 0.74)
        : s.phone
          ? wide * 0.98
          : Math.min(430, wide * (rows.length < 40 ? 0.6 : 0.64));
  const foot = top + high;
  const x = scale(x0, x1, left, right, lx),
    y = flip ? scale(y0, y1, top, foot, ly) : scale(y0, y1, foot, top, ly);
  const show = xc.type === "date" ? dateShow(xc.v!) : null;
  // Where readings stand at a few steps, the steps are the numbers along the bottom.
  const at0 = columns && !show && !lx && kinds <= 12 ? [...new Set(xs)].sort((a, b) => a - b).map((v) => ({ v, text: number(v, xc.dp ?? 0) })) : null,
    clear = !!at0?.every((t, k) => !k || x(t.v) - x(at0[k - 1]!.v) > (s.m(t.text, z, "r") + s.m(at0[k - 1]!.text, z, "r")) / 2 + 9);
  const xt = show
    ? dateTicks(x0, x1, nx, show)
    : lx
      ? logTicks(x0, x1, nx)
      : clear
        ? at0!
        : same
          ? yt
          : ticks(x0, x1, nx).filter((t) => t.v >= Math.min(...xs) - 1e-9 || !columns);
  leftAxis(s, y, yt, left, right, title, 0, { grid: rows.length < 400 && !same });
  let end = footAxis(
    s,
    x,
    xt,
    foot,
    left,
    right,
    show ? datesOf(g.title(xn), undated(Math.min(...xs), Math.max(...xs), xt, show)) : once(g.title(xn), title, r.names.measure),
  );
  frame(s, left, top, right, foot);
  if (!ly && y0 > 0 && !flip) s.said.push(startsAt(y0, yt, (t) => unit(t, yc.unit), "The upright scale"));
  if (lx || ly) s.said.push(lx && ly ? "Both scales are logarithmic" : `The ${ly ? "upright" : "across"} scale is logarithmic`);

  // Marks. In columns, marks at the same reading step sideways so every one shows.
  const rad = radius(rows.length, s.look.dot, s.phone),
    px = new Map<number, number>();
  if (columns) {
    const slots = new Map<number, number[]>();
    for (const i of rows) (slots.get(X[i]!) ?? slots.set(X[i]!, []).get(X[i]!)!).push(i);
    const half = Math.min(...[...slots.keys()].sort((a, b) => a - b).map((v, k, a) => (k ? x(v) - x(a[k - 1]) : Infinity))) * 0.42;
    for (const [v, is] of slots)
      clump(
        is.map((i) => y(Y[i]!)),
        2 * rad + 1,
        half,
      ).forEach((o, k) => px.set(is[k], x(v) + o));
  }
  const beside = new Map(
    columns
      ? []
      : apart(
          rows.map((i) => [x(X[i]!), y(Y[i]!)] as const),
          2 * rad + 1,
        ).map((o, k) => [rows[k]!, o] as const),
  );
  const at = (i: number): [number, number] => {
    const o = beside.get(i);
    return [(px.get(i) ?? x(X[i]!)) + (o?.[0] ?? 0), y(Y[i]!) + (o?.[1] ?? 0)];
  };
  const hot = rows.filter(strong),
    rest = rows.filter((i) => !strong(i)),
    bold = rad * 1.25;
  // The average of the picked-out rows is drawn straight across them. Halos would cut that line into dashes.
  const few = hot.length <= 40,
    across = !!picked && (mark?.kind === "mean" || mark?.kind === "median") && mark.cols[0] === yn && rows.filter((i) => picked[i]).length > 3;
  for (const i of rows) {
    const [a, b] = at(i);
    s.room.dot(a, b, strong(i) ? 6 : 1);
    if (few && strong(i)) s.room.hold({ x: a - bold, y: b - bold, w: 2 * bold, h: 2 * bold }, "mark");
  }
  for (const sh of ["quiet", "soft"] as const) s.marks("marks", sh, rest.filter((i) => shade(i) === sh).map(at), rad);
  s.marks(by && !slice ? "groups>marks" : "finding", "strong", hot.map(at), bold, { halo: (!!by && !slice) || (few && !across) });

  const named = Math.max(key, Math.max(1, nameRows(s, title).length) * z * LEAD) + 4,
    all: Box = { x: left + 2, y: s.words ? named : 0, w: right - left - 2, h: foot - named - 4 };
  const plot: Box = { x: left + 2, y: top - s.head + 2, w: right - left - 2, h: high + s.head - 6 };

  // The middle of each column, joined, one run per group.
  let joins = "";
  const told: { p: [number, number]; t: string; /** Where it stands, for the line under a graph that has no room for it. */ at: string }[] = [];
  const ends: { shade: Shade; name: string; pts: [number, number][] }[] = [];
  if (columns) {
    const mid = (r.centre ?? (r.facts.some((f) => f.kind === "mean") ? "mean" : "median")) === "mean" ? mean : median,
      gap = Math.abs(x(xs[0] + (x1 - x0) / kinds) - x(xs[0])) * 0.3;
    const sets = by?.levels
      ? by.levels.map((name, k) => ({
          name,
          is: rows.filter((i) => by.v![i] === k),
          shade: ((L ? L.includes(k) : k === group || (group === null && late.includes(k))) ? "strong" : "soft") as Shade,
        }))
      : [{ name: "", is: rows, shade: "ink" as Shade }];
    // A group with a line fitted through it already has its line.
    const fit = r.guide?.kind === "fit" && by ? g.group(r.guide.where) : null;
    const cut = r.guide?.kind === "means" ? g.value(r.guide.at)?.value : r.guide?.kind === "level" && r.guide.axis === "x" ? levels : undefined;
    for (const q of sets) {
      const vs = [...new Set(q.is.map((i) => X[i]!))].sort((a, b) => a - b),
        pts = vs.map((v): [number, number] => [x(v), y(mid(q.is.filter((i) => X[i] === v).map((i) => Y[i]!)))]);
      let d = "";
      pts.forEach(([a, b], k) => {
        d += k && !(cut !== undefined && vs[k - 1] < cut && vs[k] >= cut) ? `L${r1(a)} ${r1(b)}` : `M${r1(a)} ${r1(b)}`;
      });
      // Two groups take their own shades and a plain line; one group gets ink, with a bar at each average.
      if (fit === null || q.name !== by!.levels![fit])
        s.line("guides>groups", d, `gx-run ${q.shade === "ink" ? "gx-ink" : q.shade === "strong" ? "gx-s-strong" : "gx-s-deep"}`);
      if (q.shade === "ink") {
        const bar = Math.min(gap, 10);
        s.behind("guides>groups", pts.map(([a, b]) => `M${r1(a - bar)} ${r1(b)}h${r1(2 * bar)}`).join(""), "gx-mid");
        for (const [a, b] of pts) s.room.line([a - bar, b], [a + bar, b], 2, false, true);
      }
      pts.forEach((p, k) => {
        if (!k || (cut !== undefined && vs[k - 1] < cut && vs[k] >= cut)) return;
        s.room.line(pts[k - 1]!, p, 2);
      });
      ends.push({ shade: q.shade, name: q.name, pts });
      // "From 65 mm to 34 mm": an average the title gives is marked and printed where it stands on the line.
      if ((by ? q.shade === "strong" && sets.filter((o) => o.shade === "strong").length === 1 : mid === mean) && s.words) {
        const mids = vs.map((v) => mid(q.is.filter((i) => X[i] === v).map((i) => Y[i]!)));
        for (const id of [...new Set([...r.title.matchAll(/\{([FS]\d+)\}/g)].map((h) => h[1]!))]) {
          const f = g.value(id);
          if (
            !f ||
            !("text" in f) ||
            ((f as { unit?: string }).unit !== yc.unit && !("cols" in f && f.cols[0] === yn && ["mean", "median"].includes(f.kind)))
          )
            continue;
          const dp = /\.(\d+)/.exec(f.text)?.[1]?.length ?? 0,
            k = mids.findIndex((t) => Math.abs(t - f.value) <= 0.5 * 10 ** -dp + 1e-9);
          if (k >= 0)
            told.push({
              p: pts[k]!,
              at: unit(number(vs[k]!, xc.dp ?? 0), xc.unit),
              t: f.text.includes(yc.unit ?? "") ? f.text : unit(f.text, yc.unit),
            });
        }
        if (told.length > 3) told.length = 0;
      }
    }
    joins = `${fit === null ? "Lines join" : "The other line joins"} the ${mid === mean ? "averages" : "medians"}`;
  }

  // The guide
  let guideLine: [number, number][] = [];
  if (r.guide && r.guide.kind !== "means") {
    if (same) {
      guideLine = seg([x(x0), y(x0)], [x(x1), y(x1)]);
    } else if (levels !== undefined)
      guideLine = r.guide.axis === "x" ? seg([x(levels), foot], [x(levels), top - 4]) : seg([left, y(levels)], [right, y(levels)]);
    else if (r.guide.kind === "fit") {
      const keep = r.guide.where ? match(g.data, r.guide.where) : null,
        use = rows.filter((i) => !keep || keep[i]);
      const fx = (v: number) => (lx ? Math.log(v) : v),
        fy = (v: number) => (ly ? Math.log(v) : v),
        f = fitted(
          use.map((i) => fx(X[i]!)),
          use.map((i) => fy(Y[i]!)),
        );
      const line = (v: number) => {
        const o = f.k * fx(v) + f.c;
        return ly ? Math.exp(o) : o;
      };
      const a = Math.min(...use.map((i) => X[i]!)),
        b = Math.max(...use.map((i) => X[i]!));
      guideLine = seg([x(a), y(line(a))], [x(b), y(line(b))]);
      // How far one picked-out row sits from the line the others make.
      if (keep && hot.length === 1) {
        const [hx, hy] = at(hot[0]),
          gy = y(line(X[hot[0]]!));
        s.line("finding", `M${r1(hx)} ${r1(hy + (gy > hy ? 1 : -1) * (bold + 6))}V${r1(gy)}`, "gx-gap");
        s.room.line([hx, hy], [hx, gy], 1);
      }
      if (keep && use.length < rows.length) {
        const k = by ? g.group(r.guide.where) : null;
        s.said.push(
          k !== null && use.every((i) => by!.v![i] === k)
            ? `The straight line is fitted to ${low(g.called(by!.levels![k]))}`
            : use.every((i) => !strong(i)) && use.length + hot.length === rows.length
              ? `The line is fitted to the other ${use.length}`
              : `The line is fitted to ${use.length} of them`,
        );
      }
    }
    if (joins) {
      s.said.push(joins);
      joins = "";
    }
    if (g.lines().length > 1 && r.guide.axis !== "x") s.line("guides", `M${r1(left)} ${r1(y(g.lines()[0]))}H${r1(right)}`, "gx-guide");
    const d = `M${guideLine.map(([a, b]) => `${r1(a)} ${r1(b)}`).join("L")}`;
    s.line("guides", d, "gx-guide");
    s.room.line(guideLine[0]!, guideLine.at(-1)!, 1, r.guide.kind === "level");
  }

  if (joins) s.said.push(joins);
  // "Fell from 6.1 to 2.4" is two places on one line, and neither is the finding by itself.
  const both = !!by && told.length > 1;
  if (by && !both) told.length = 0;
  if (told.length) {
    s.marks(
      "finding",
      "strong",
      told.map((q) => q.p),
      bold,
      { halo: true, mean: true },
    );
    for (const q of told)
      s.callout("finding", [[{ text: q.t, size: s.phone ? 19 : 22, weight: "f" }]], { x: q.p[0], y: q.p[1], r: bold + 2 }, plot, {
        must: true,
        ...(both ? { say: `${q.t} at ${q.at}` } : {}),
        near: 6,
        far: 200,
        prefer: [q.p[0] < (left + right) / 2 ? 1 : -1, -1],
      });
  }
  // Medians of a result of no difference: both lines and both values.
  if (none && by?.levels) {
    by.levels.slice(0, 2).forEach((name, k) => {
      const v = median(rows.filter((i) => by.v![i] === k).map((i) => Y[i]!)),
        d = seg([left, y(v)], [right, y(v)]);
      s.line("guides", `M${r1(left)} ${r1(y(v))}H${r1(right)}`, "gx-guide");
      s.along("guides", [{ text: `${g.called(name)}: ${number(v, yc.dp ?? 0)}`, weight: "b" }], d, all, { side: k ? "under" : "over", end: "end" });
    });
  }

  // The names' places are kept before the finding is told, and written after it.
  const drawn = ends.filter((e) => e.pts.length),
    writeNames =
      names && drawn.length
        ? endNames(
            s,
            drawn.map((e, k): Tag => ({ name: names[by!.levels!.indexOf(e.name)]!, y: e.pts.at(-1)![1], from: e.pts.at(-1)!, sh: e.shade, k })),
            { top, foot, right, rad, big: 0, bold: (k) => drawn[k]!.shade === "strong" },
            (y1) => {
              end = Math.max(end, y1);
            },
          )
        : null;
  // Rings on a small picked-out set; for a big one, the note's line finds its heart.
  const noted = (g.noted()?.rows ?? []).filter((i) => rows.includes(i)),
    by1 = noted.length && noted.length < rows.length ? noted : null,
    tip = by1 ? undefined : g.tip(rows, yn),
    rings = both ? [] : by1 && by1.length <= 3 ? by1 : tip !== undefined ? [tip] : slice ? [] : (ringed ?? (hot.length <= 3 ? hot : []));
  // A picked-out column gets one outline; its marks sit too close for one each.
  const col = columns && rings.length > 2 && new Set(rings.map((i) => X[i])).size === 1;
  if (col) {
    const p = rings.map(at),
      ax = p.map((q) => q[0]),
      ay = p.map((q) => q[1]),
      m = bold + 5;
    s.capsule("finding", {
      x: Math.min(...ax) - m,
      y: Math.min(...ay) - m,
      w: Math.max(...ax) - Math.min(...ax) + 2 * m,
      h: Math.max(...ay) - Math.min(...ay) + 2 * m,
    });
  } else
    for (const i of rings) {
      const [a, b] = at(i);
      s.ring("finding", a, b, bold + 3.2);
      s.room.hold({ x: a - bold - 4, y: b - bold - 4, w: 2 * bold + 8, h: 2 * bold + 8 }, "mark");
    }
  // The average of the picked rows, where they lie among others, is a level line across them with its number on it.
  const mid1 = across && !none && !col ? mark! : null,
    own1 = mid1 ? mainStep(g, [mid1]) : -1;
  if (mid1) {
    const is = rows.filter((i) => picked![i]).map((i) => at(i)[0]);
    flat(s, g, [mid1], x, y, [x0, x1], plot, undefined, own1, () => [[Math.min(...is) - rad, Math.max(...is) + rad]])();
  }
  const note = own1 >= 0 || both ? null : g.note(),
    target = by1 ?? (rings.length ? rings : hot);
  let noteAt: Box | null = null;
  if (note && target.length) {
    // The jump between two picked-out columns is drawn, from one average to the next.
    const two =
        columns && ((mark?.kind === "diff" && ends.length === 1) || (mark?.kind === "change" && !by))
          ? [...new Set(target.map((i) => X[i]!))].sort((a, b) => a - b)
          : [],
      jump = two.length === 2 ? two.map((v) => ends.flatMap((e) => e.pts).find((p) => Math.abs(p[0] - x(v)) < 0.01)!) : null,
      step = jump?.every(Boolean) && mark?.kind === "change";
    if (jump?.every(Boolean)) s.line("finding", `M${r1(jump[0][0])} ${r1(jump[0][1])}L${r1(jump[1][0])} ${r1(jump[1][1])}`, "gx-run gx-ink gx-dots");
    // A step is named from the top of the column it steps to, clear of the line it crosses.
    // "Without the newest one" is about the one the line leaves out, so that is the one it points at.
    const gone =
      mark?.kind === "slope" &&
      mark.where &&
      /^(?:without|leaving out|apart from|except|not counting)\b|, left out of the line$/i.test((note.text ?? "").trim())
        ? X.map((_, i) => i).filter((i) => X[i] !== null && Y[i] !== null && !hot.includes(i))
        : [];
    const c =
      gone.length === 1
        ? at(gone[0]!)
        : step
          ? target
              .filter((i) => X[i] === two[1])
              .map(at)
              .reduce((p, q) => (q[1] < p[1] ? q : p))
          : jump?.every(Boolean)
            ? [(jump[0][0] + jump[1][0]) / 2, (jump[0][1] + jump[1][1]) / 2]
            : col
              ? [target.map(at).reduce((p, q) => p + q[0], 0) / target.length, Math.min(...target.map((i) => at(i)[1]))]
              : heart(target.map(at));
    // Where a line stands across the middle of a jump, its words join it on the side it goes to, or else on the side it comes from.
    const bar = !step && jump?.every(Boolean) && guideLine.length && r.guide?.axis === "x" ? guideLine[0]![0] : NaN,
      wide = jump?.every(Boolean) ? jump[1][0] - jump[0][0] : 1,
      on2 = (px: number): [number, number] => [px, jump![0][1] + ((jump![1][1] - jump![0][1]) * (px - jump![0][0])) / wide],
      to = (Math.abs(bar - c[0]) < 8 && wide > 16 ? [on2(bar + 3.5), on2(bar - 3.5)] : [c]).map((q) => ({
        x: q[0],
        y: q[1],
        r: rings.length ? bold + 4.5 : bold + 1,
      }));
    // One row picked out is named, where rows have names.
    const max = s.phone ? 132 : 190,
      who = target.length === 1 ? g.label(target[0]!) : "",
      said1 = (m: number, small = 0): Line[] => {
        const l = s.noteLines(note, m, small),
          n: Line[] =
            who && !g.words(r.note).toLowerCase().includes(who.toLowerCase())
              ? wrap(who, m, s.tag, "b", s.m).map((text) => ({ text, weight: "b" as const }))
              : [];
        return n.length
          ? [...l.filter((q) => q.weight === "f"), ...n, ...l.filter((q) => q.weight !== "f").map((q) => ({ ...q, weight: undefined }))]
          : l;
      };
    noteAt = s.tell(said1, max, to, plot, { say: noteLine(g, note) });
  }
  if (s.words) {
    // Group names stand by their own marks.
    writeNames?.();
    const ask = !s.last && s.head < 60;
    if (!writeNames && by?.levels && by.levels.length > 1 && !none && !key)
      by.levels.forEach((name, k) => {
        const e = ends.find((q) => q.name === name),
          own = rows.filter((i) => by.v![i] === k),
          pts = e ? e.pts : own.map(at),
          dot = own.length ? most(own) : ("soft" as const);
        const v: Line[] = [{ text: g.called(name), weight: "b", dot }];
        const only = s.room.marks <= EACH,
          near = { far: 260, must: ask, loose: true, only };
        let put: Box | null | undefined;
        if (e)
          put =
            s.along("groups", v, dense(e.pts), all, { end: "end", clean: only }) ??
            s.along("groups", v, dense(e.pts), all, { gap: 14, clean: only }) ??
            s.callout("groups", [v], { x: e.pts[e.pts.length - 1][0], y: e.pts[e.pts.length - 1][1], r: 3 }, all, near);
        // A name with no clear place even with a little more headroom sends them all to a key over the plot. Among few marks, a clear place covers none.
        else if (pts.length) {
          const c = heart(pts);
          put = s.callout("groups", s.named(g.called(name)), { x: c[0], y: c[1], r: 2 }, all, near);
        }
        if (put === null && !ask) s.wantKey = true;
      });
    if (r.guide && guideLine.length) {
      const f = g.value(r.guide.at),
        step = (f as { step?: number } | undefined)?.step ?? 1,
        num = f && note?.big?.startsWith(f.text) ? "" : f ? f.text : "",
        plainY = g.name(yn).replace(/,(?!\d).*$/, ""),
        rising = !!f && f.value > 0 && !yc.unit && plainY.split(" ").length < 4;
      const text = r.guide.name
        ? r.guide.name.includes(num) && num
          ? r.guide.name
          : `${r.guide.name}${num && r.guide.axis !== "x" ? ` ${num}` : ""}`
        : same
          ? "No difference"
          : r.guide.kind === "fit"
            ? num && f && "kind" in f && f.kind === "slope" && (xc.unit || step !== 1) && !lx && !ly
              ? rising
                ? `${num} ${SCORED.test(plainY) ? "higher" : `more ${low(plainY)}`} ${forEach(step, xc.unit, true, g.name(xn))}`
                : `${num} ${forEach(step, xc.unit, false, g.name(xn))}`
              : ""
            : num;
      // A number the write-up works out from the slope in the same breath ("a gradient of 4.0, which gives k = 9.8") stands under it, or a title that gives it has nothing in the picture.
      const from = f && "agrees" in f && f.agrees ? g.stated(f.agrees) : undefined,
        made =
          r.guide.kind === "fit" && from
            ? r.stated.find(
                (q) =>
                  r.title.includes(`{${q.id}}`) &&
                  q.id !== from.id &&
                  !r.facts.some((k) => k.agrees === q.id) &&
                  from.quote.includes(q.text.replace(/[^\d.,].*$/, "")),
              )
            : undefined,
        gives = made ? `gives ${fill(`{${made.id}}`, r)}` : "";
      if (text) {
        if (r.guide.axis === "x")
          s.callout(
            "guides",
            [[{ text }]],
            { x: guideLine[0][0], y: top + 10, r: 2 },
            { ...all, y: top - s.head + 2 },
            { line: false, near: 4, prefer: [1, 0], must: true, say: lineIs(text, "upright line") },
          );
        else if (gives)
          s.callout(
            "guides",
            [[{ text }, { text: gives, weight: "b" }]],
            { x: guideLine[guideLine.length >> 1]![0], y: guideLine[guideLine.length >> 1]![1], r: 3 },
            all,
            { must: true, near: 14, far: 240, prefer: [0.7, 0.7] },
          );
        else if (r.guide.kind === "level") s.lineName(text, guideLine, all, 6);
        else
          void (
            s.along("guides", [{ text }], guideLine, all, { gap: 6, end: "end", clean: true }) ??
            s.callout(
              "guides",
              [[{ text }], wrap(text, 130, s.tag, "r", s.m).map((t) => ({ text: t }))],
              { x: guideLine[guideLine.length >> 1]![0], y: guideLine[guideLine.length >> 1]![1], r: 2 },
              all,
              { must: true, near: 14, far: 330, prefer: [0.3, 0.9] },
            )
          ); // Never over the marks: a halo would hide the very rows the picture is of.
      }
    }
    // Row names, where the person has switched them on and there are few enough to read.
    // They keep a line's height from the note, or one of them would read as its next line.
    if (noteAt) s.room.hold({ x: noteAt.x, y: noteAt.y - 6, w: noteAt.w, h: noteAt.h + 12 }, "label");
    if (rows.length <= 14 && g.label(rows[0]))
      for (const i of rows) {
        const [a, b] = at(i);
        if (!target.includes(i))
          s.callout("marks", [[{ text: g.label(i), size: 13, tone: "muted" }]], { x: a, y: b, r: rad }, all, {
            line: false,
            near: 2,
            far: 9,
            prefer: [0.9, -0.4],
            only: true,
            close: true,
            others: rows.filter((o) => o !== i).map(at),
          });
      }
  }

  // Two readings of the same thing: how far each row sits from the line of no difference, on its own scale.
  if (same && s.words && rows.length >= 20) end = differences(s, g, rows, X, Y, strong, end, left, right, rad, all);

  s.h = Math.max(s.h, end + 2);
  const lab = (i: number) => g.label(i);
  s.hits = {
    x: rows.map((i) => at(i)[0]),
    y: rows.map((i) => at(i)[1]),
    shade: rows.map(shade),
    read: (k) => {
      const i = rows[k];
      return {
        title: lab(i) || cell(yc, i),
        rows: [
          ...(lab(i) ? [{ text: `${g.name(yn).replace(/,(?!\d).*$/, "")} ${cell(yc, i)}` }] : [{ text: g.name(yn).replace(/,(?!\d).*$/, "") }]),
          { text: xc.type === "date" ? cell(xc, i) : `${g.name(xn).replace(/,(?!\d).*$/, "")} ${cell(xc, i)}` },
          ...(by ? [{ shade: shade(i), text: cell(by, i) }] : []),
          ...howOf(yc, i),
        ],
      };
    },
    steps: order(rows, target.length ? target : rows, xs, ys),
  };
}

/** The picked-out set from left to right, then the smallest and the largest. */
export function order(rows: number[], hot: number[], along: number[], value: number[]): number[] {
  const at = new Map(rows.map((r, k) => [r, k])),
    a = hot
      .map((r) => at.get(r)!)
      .filter((k) => k !== undefined)
      .sort((p, q) => along[p] - along[q]);
  const lo = value.indexOf(Math.min(...value)),
    hi = value.indexOf(Math.max(...value));
  return [...a, ...[lo, hi].filter((k) => !a.includes(k))];
}
export const seg = (a: [number, number], b: [number, number], n = 60): [number, number][] =>
  Array.from({ length: n + 1 }, (_, i) => [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n]);
const dense = (p: [number, number][]) => p.flatMap((q, i) => (i ? seg(p[i - 1], q, 12).slice(1) : [q]));
/** The mark nearest the middle of a set, so a note's line always ends on a real one. */
export function heart(p: [number, number][]): [number, number] {
  const a = median(p.map((q) => q[0])),
    b = median(p.map((q) => q[1]));
  return p.reduce((best, q) => (Math.hypot(q[0] - a, q[1] - b) < Math.hypot(best[0] - a, best[1] - b) ? q : best), p[0]);
}

function differences(
  s: Scene,
  g: Graph,
  rows: number[],
  X: (number | null)[],
  Y: (number | null)[],
  strong: (i: number) => boolean,
  from: number,
  left: number,
  right: number,
  rad: number,
  all: Box,
): number {
  const d = rows.map((i) => Y[i]! - X[i]!),
    far = Math.max(...d.map(Math.abs)),
    z = tickSize(s),
    yc = g.col(g.r.y[0])!;
  const ts = ticks(-far, far, s.phone ? 5 : 9),
    x = scale(-far * 1.04, far * 1.04, s.phone ? 6 : left, right);
  const head = from + 26,
    off = pile(d.map(x), 2 * rad + 0.8, s.phone ? 44 : 52, true),
    high = Math.max(...off) + rad,
    base = head + (s.words ? z * 1.24 + 34 : 6) + high;
  s.write("ground", [{ text: `Each ${g.r.names.row ?? "one"}'s difference`, weight: "b" }], 0, head);
  s.line("ground", `M${r1(x(0))} ${r1(base - high - 10)}V${r1(base + 6)}`, "gx-guide");
  s.line("ground", `M${r1(x(-far))} ${r1(base + 6)}H${r1(x(far))}`, "gx-axis");
  s.marks(
    "marks",
    "soft",
    rows.map((_, k): [number, number] => [x(d[k]), base - off[k]]).filter((_, k) => !strong(rows[k])),
    rad,
  );
  s.marks(
    "finding",
    "strong",
    rows.map((_, k): [number, number] => [x(d[k]), base - off[k]]).filter((_, k) => strong(rows[k])),
    rad * 1.1,
  );
  const f = g.r.facts.find((q) => q.kind === "diff" && q.cols.length === 2),
    m = f?.value ?? mean(d);
  // Its number stands clear over the zero line, to the right of its own line, or to the left where the edge is in the way.
  const said = `${m > 0 ? "+" : ""}${f?.text ?? number(m, (yc.dp ?? 0) + (far < 10 ? 1 : 0))} on average`,
    over = x(m) + 6 + s.m(said, s.tag, "b") > s.w - EDGE;
  s.behind("finding", `M${r1(x(m))} ${r1(base - high - 24)}V${r1(base + 6)}`, "gx-mean");
  s.write("finding", [{ text: said, weight: "b" }], x(m) + (over ? -6 : 6), base - high - 32, over ? "end" : "start", { halo: true });
  void all;
  return footAxis(
    s,
    x,
    ts.map((t) => ({ v: t.v, text: (t.v > 0 ? "+" : "") + t.text })),
    base + 6,
    left,
    right,
    "",
    { gap: 0 },
  );
}
