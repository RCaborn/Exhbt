import type { Mark } from "@/lib/graphs/forms/types";
import { fitRows } from "@/lib/graphs/forms/kit";
import type { Drawn, Part, TheirAxis } from "@/lib/graphs/rings";
import type { Shape } from "@/lib/graphs/limits";
import { r1, radius } from "../marks";
import { frame, footAxis, leftAxis, leftRoom, nameRoom, nameRows, tickSize } from "../plane";
import { dateTicks, decades, decadeTicks, logTicks, scale, ticks, type Scale, type Tick } from "../scale";
import { LEAD, type Graph, type Layer, type Line, type Scene } from "../scene";
import type { Shown } from "../shown";
import { headingUnit } from "@/lib/graphs/num";
import { dateShow, esc, unit as withUnit, wrap } from "../text";
import { spaced, waysOf, type At, type Way } from "./line-names";
import { lineLooks, stamped, stroked, type LineLook } from "./line-looks";
import { nameLines, tagRoom, tagsOf, waySaid } from "./line-tags";
import { runsFrom } from "@/lib/graphs/tangled";
import { darkRows, darkSteps, marksOf, names, noteAt, noted, place, plain, said, steps, stepSaid, type One } from "./marks";

/**
 * The student's own graph in our hand: the same kind of marks on the same two scales, in their order and in the plot's own proportions. Nothing here chooses. The
 * kind, the scales with their ends, the places of the names and where a line runs on all come with the recipe, from the graph as it was read (as-theirs.ts).
 *
 * Beside the usual columns the rows hold `spot`, a mark's place along the axis where its number doesn't give it (0 at the left or the top, 1 at the other end),
 * `on`, 1 where the line runs on from the row before, `lo` and `hi`, the ends of an error bar, `to`, where a histogram's bar ends, and `b0` to `b4`, a box's five numbers.
 */
type Tone = "soft" | "strong";
const setting = <T,>(g: Graph, key: string, other: T): T => (g.r.set?.[key] as T | undefined) ?? other;
export const isTheirs = (g: Graph): boolean => setting(g, "theirs", false);
const drawnOf = (g: Graph): Drawn[] => setting<string[]>(g, "drawn", []) as Drawn[];
const lies = (g: Graph): boolean => setting(g, "lying", false);
const bars = (d: Drawn | undefined): boolean => d === "bars" || d === "pieces" || d === "bins";
const isLine = (d: Drawn | undefined): boolean => !!d?.startsWith("line");
const scaleKind = (g: Graph, k: "along" | "up"): TheirAxis["scale"] => setting(g, `${k}Is`, "numbers");

/** The words along the two scales: the student's own, and nothing where they wrote nothing. */
const titlesOf = (g: Graph): [string, string] => setting<string[]>(g, "titles", [g.name("at"), g.name("v")]) as [string, string];

/** How many rows a name takes at the right of a plot, near enough to choose where the names go. */
const rowsFor = (name: string): number => (name.length > 24 ? 2 : 1);
/** The sets that are lines. Where dots stand among them, the lines are named at the lines and the dots in a key. */
const lineRows = (g: Graph): number[] => {
  const d = drawnOf(g);
  return d.every((q) => isLine(q) || q === "dots") ? d.flatMap((q, r) => (isLine(q) ? [r] : [])) : [];
};
/** Where the names of the lines go. From the readings alone, so that every size of the drawing and the words around it agree. */
export function namesOf(g: Graph): Way | null {
  const own = lineRows(g);
  if (!own.length || names(g).length < 2 || lies(g)) return null;
  const { along, up } = fractions(g),
    all = marksOf(g),
    lines = own.map((r) =>
      all
        .flatMap((m): At[] => (m.row !== r || m.v === null || m.at === null ? [] : [{ x: along(m), y: 1 - up(m.v), i: m.k, step: m.at }]))
        .sort((a, b) => a.x - b.x),
    );
  return lines.every((l) => l.length)
    ? waysOf(
        lines,
        own.map((r) => rowsFor(names(g)[r]!)),
        true,
      )
    : null;
}
/** The two scales as fractions of the plot: along from the left (from the top where bars lie down), up from the bottom or the left. */
function fractions(g: Graph): { along: (m: One) => number; up: (v: number) => number } {
  const [a, b] = setting<number[]>(g, "along", [0, 1]) as [number, number],
    [lo, hi] = setting<number[]>(g, "up", [0, 1]) as [number, number],
    x = scale(a, b, 0, 1, scaleKind(g, "along") === "tens"),
    y = scale(lo, hi, 0, 1, scaleKind(g, "up") === "tens"),
    spots = setting<number[]>(g, "spots", []),
    own = g.val("spot"),
    named = scaleKind(g, "along") === "names";
  return {
    along: (m) => own[m.k] ?? (named ? (spots[m.at!] ?? 0) : lies(g) ? 1 - x(m.at!) : x(m.at!)),
    up: y,
  };
}

/** How each line is painted, by its place among the sets. The same at every size, for it follows from the readings alone. */
export function looksOf(g: Graph, way: Way | null): Map<number, LineLook> {
  const rows = drawnOf(g).flatMap((d, r) => (isLine(d) ? [r] : [])),
    { along, up } = fractions(g),
    on = g.val("on"),
    all = marksOf(g).filter((m) => m.at !== null && m.v !== null),
    dark = darkRows(g),
    dashes = setting<string[]>(g, "dashes", []),
    [lo, hi] = [g.val("lo"), g.val("hi")],
    height = (v: number) => (lies(g) ? up(v) : 1 - up(v));
  const lines = rows.map((r) => {
    const way1 = setting<number[] | null>(g, `path${r}`, null);
    return {
      runs: way1
        ? [Array.from({ length: way1.length / 2 }, (_, i) => ({ x: way1[2 * i]!, y: way1[2 * i + 1]! }))]
        : runsFrom(
            all.filter((m) => m.row === r).map((m) => ({ k: m.k, ...(lies(g) ? { x: along(m), y: up(m.v!) } : { x: along(m), y: 1 - up(m.v!) }) })),
            (p) => !!on[p.k],
          ),
      bars: all.flatMap((m) =>
        m.row === r && (typeof lo[m.k] === "number" || typeof hi[m.k] === "number")
          ? [{ x: along(m), from: height(lo[m.k] ?? m.v!), to: height(hi[m.k] ?? m.v!) }]
          : [],
      ),
      ...(dashes[r] ? { dash: dashes[r]! } : {}),
      dark: dark.includes(r) || (rows.length === 1 && names(g).length === 1 && !darkSteps(g).length),
      marked: drawnOf(g)[r] === "line with marks",
    };
  });
  const looks = lineLooks(lines, way?.way === "order");
  return new Map(rows.map((r, i) => [r, looks[i]!]));
}
/** What the line under the title says of where the names stand. */
export function nameSaid(g: Graph): string {
  const w = namesOf(g);
  return waySaid(g, w, w?.step === undefined ? "" : stepSaid(g, w.step));
}
/** Numbers too small for noughts are written as a calculator writes them. */
const small = (t: Tick[]): Tick[] =>
  t.length && t.every((q) => Math.abs(q.v) < 0.001) ? t.map((q) => ({ ...q, text: q.v ? plain(Number(q.v.toPrecision(6)), 0, true) : "0" })) : t;
/** How high a line stands over a stretch of the plot: at both ends of the stretch and at its corners between. */
function heights(pts: readonly [number, number][], from: number, to: number): number[] {
  const all = [...pts].sort((a, b) => a[0] - b[0]),
    at = (x: number): number => {
      const i = all.findIndex((p) => p[0] >= x);
      if (i <= 0) return (i < 0 ? all.at(-1)! : all[0]!)[1];
      const [a, b] = [all[i - 1]!, all[i]!];
      return a[1] + ((x - a[0]) / (b[0] - a[0] || 1)) * (b[1] - a[1]);
    };
  return [at(from), at(to), ...all.filter((p) => p[0] > from && p[0] < to).map((p) => p[1])];
}
const whisked = (g: Graph): boolean => ["lo", "hi"].some((c) => g.val(c).some((v) => v !== null));
/** What one mark is, in a few words. */
export function markSaid(g: Graph): string {
  const kinds = new Set(drawnOf(g)),
    one = g.name("row") || "line",
    err = whisked(g) ? ". The thin lines are the error bars" : "";
  // How far the thin lines reach is a choice of the program that drew them, and a picture doesn't say which.
  if (kinds.has("boxes") && g.r.set?.loose) return "Each box is the middle half, with its median. The rings are readings that stand far out";
  if (kinds.has("boxes")) return "Each box is the middle half, with its median";
  if (kinds.has("bins")) return "Each bar is as long as the number of readings in it";
  if ([...kinds].every(isLine))
    return names(g).length > 1
      ? nameSaid(g) || (one === "line" ? `Each line is named where it stands apart${err}` : `Each line is one ${one}${err}`)
      : // Only a line with marks shows where its readings are.
        kinds.has("line with marks")
        ? `Each point on the line is one reading${err}`
        : `The line runs as it does in the report${err}`;
  if (kinds.has("pieces"))
    return lies(g) ? "Each piece is as long as its number, one after the other" : "Each piece is as long as its number, one on the other";
  if (kinds.has("bars")) return `Each bar is as long as its number${err}`;
  return `Each mark is one reading${err}`;
}

/* The looks that tell one set from another where names can't stand at the marks: fine lines set close, far apart, across, or an outline by itself. */
const LOOKS = ["close", "outline", "across", "apart", "ladder", "slant", "wide", "back"] as const;
type Texture = (typeof LOOKS)[number];
const DOTS: Shape[] = ["disc", "ring", "tri", "cross", "square", "diamond", "saltire", "tridown", "stroke", "slash"];

/** One bar, piece or box as fine lines within its outline. Never a block of colour. */
function woven(l: number, t: number, r: number, b: number, upright: boolean, look: Texture): string {
  const [w, h] = [r - l, b - t],
    out: string[] = [],
    lines = (from: number, to: number, gap: number, put: (at: number) => string) => {
      // A narrow bar keeps one of its lines, or it would look like an outline by itself.
      const n = Math.max(to - from >= 3.4 ? 2 : 1, Math.round((to - from) / gap));
      for (let i = 1; i < n; i++) out.push(put(from + ((to - from) * i) / n));
    },
    long = (gap: number) =>
      upright ? lines(l, r, gap, (x) => `M${r1(x)} ${r1(t)}V${r1(b)}`) : lines(t, b, gap, (y) => `M${r1(l)} ${r1(y)}H${r1(r)}`),
    short = (gap: number) =>
      upright ? lines(t, b, gap, (y) => `M${r1(l)} ${r1(y)}H${r1(r)}`) : lines(l, r, gap, (x) => `M${r1(x)} ${r1(t)}V${r1(b)}`),
    slant = (gap: number, back: boolean) => {
      for (let c = gap; c < w + h; c += gap) {
        const x0 = Math.max(l, l + c - h),
          x1 = Math.min(r, l + c),
          y = (x: number) => (back ? t + h - (c - (x - l)) : t + (c - (x - l)));
        if (x1 - x0 > 0.6) out.push(`M${r1(x0)} ${r1(y(x0))}L${r1(x1)} ${r1(y(x1))}`);
      }
    };
  if (w < 0.05 || h < 0.05) return upright ? `M${r1(l)} ${r1(t)}H${r1(r)}` : `M${r1(l)} ${r1(t)}V${r1(b)}`;
  if (look === "close") long(4);
  if (look === "across") short(5);
  if (look === "apart") long(8);
  if (look === "ladder") short(11);
  if (look === "slant") slant(6, false);
  if (look === "back") slant(6, true);
  if (look === "wide") long(13);
  return `M${r1(l)} ${r1(t)}H${r1(r)}V${r1(b)}H${r1(l)}Z${out.join("")}`;
}
export function theirs(s: Scene, g: Graph): Mark[] {
  const all = marksOf(g).filter((m) => m.at !== null && m.v !== null),
    list = names(g),
    drawn = drawnOf(g),
    lying = lies(g),
    alongIs = scaleKind(g, "along"),
    upIs = scaleKind(g, "up"),
    named = alongIs === "names",
    many = list.length > 1,
    wide = setting(g, "wide", 1.5),
    dark = !many && !darkSteps(g).length ? [0] : darkRows(g),
    darkAt = darkSteps(g),
    tone = (m: One): Tone => (dark.includes(m.row) || (named && darkAt.includes(m.at!)) ? "strong" : "soft"),
    setTone = (k: number): Tone => (dark.includes(k) ? "strong" : "soft"),
    f = fractions(g),
    spots = setting<number[]>(g, "spots", []),
    [lo, hi] = setting<number[]>(g, "up", [0, 1]) as [number, number],
    sheet = !s.phone && !s.tall,
    way = many ? namesOf(g) : null,
    painted = looksOf(g, way),
    /** Whether the lines have looks of their own, beyond the two shades. */
    own1 = [...painted.values()].some((q) => q.dash || q.sign !== "disc" || q.tone === "quiet" || q.tone === "ink"),
    apart1 = way && lineRows(g).length < list.length;

  /* What tells the sets apart: their shade while there are two and one of them is dark, and otherwise a look of their own. */
  const twoShades = list.length === 2 && dark.length === 1,
    /** The sign at a line's marks, the same on the line and in its sample. */
    signOf = (k: number): Shape => (own1 ? painted.get(k)!.sign : many && !twoShades ? "disc" : s.look[setTone(k)]),
    dots = drawn.some((d) => !isLine(d) && !bars(d) && d !== "boxes"),
    texture = (k: number): Texture => (!many || twoShades ? "close" : LOOKS[k % LOOKS.length]!),
    shape = (k: number): Shape => (!many || twoShades ? s.look[setTone(k)] : DOTS[k % DOTS.length]!);

  /* The numbers' scale and the room its words take. */
  const flat = lo < hi,
    [a0, a1] = flat ? [lo, hi] : [hi, lo],
    n = lying ? (s.phone ? 4 : 7) : s.phone ? 4 : 5,
    valueTicks: Tick[] = upIs === "tens" ? tens(a0, a1, n) : upIs === "dates" ? dateTicks(a0, a1, n, dateShow([a0, a1])) : small(ticks(a0, a1, n)),
    z = tickSize(s),
    [alongName, upName] = titlesOf(g);

  /* Names down the side of bars that lie down, each on as many rows as its bar has room for. */
  const label = (text: string, max: number, rows: number): string[] | null => {
    const l = wrap(text, max, z, "r", s.m);
    return l.length <= rows && l.every((t) => s.m(t, z, "r") <= max + 0.5) ? l : null;
  };
  const labels = named ? steps(g) : [],
    /** The rows the names down the side take, given the height one of them has. */
    sideRows = (high: number): string[][] => {
      const rows = Math.max(1, Math.floor((high + 2) / (z * LEAD))),
        most = s.phone ? s.w * 0.4 : Math.min(230, s.w * 0.34);
      return labels.map((t) => label(t, most, rows) ?? fitRows(s, t, most, "r", rows));
    };

  /* A key over the plot, where the names can't stand at the marks: each with its look, in their order. */
  const right0 = drawn.every((d) => d === "pieces") && many ? pieceNames(s, g, all, lying) : null,
    keyed = many && (!way || !!apart1) && !right0;
  const title = lying ? alongName : upName,
    heading = setting(g, "heading", "");
  let top = nameRoom(s, title);
  if (keyed && s.words)
    top =
      key(s, g, drawn, {
        look: texture,
        shape,
        tone: setTone,
        y: title ? nameRows(s, title).length * z * LEAD + 8 : 2,
        lying,
        heading,
        line: (k) => ({ ...painted.get(k)!, sign: signOf(k) }),
        skip: way ? lineRows(g) : [],
      }) + 14;
  top += s.head;

  /* The names of the lines, in a column at the right, or in a key in the order the lines stand in. */
  const tags = way ? tagsOf(s, g, way, lineRows(g), all, true, own1 || way.way === "order" ? painted : undefined) : [],
    margin = !s.words
      ? 6
      : way
        ? tagRoom(tags)
        : right0
          ? right0.w
          : lying
            ? // Room for the last number under the scale, and for a value at the end of the longest bar.
              18
            : 8;

  /* The plot keeps their proportions beside theirs. On a phone and in a tile it takes the shape there is room for. */
  let left: number, right: number, high: number;
  const cap = lying ? 620 : 470,
    fit = (l: number): void => {
      left = l;
      right = s.w - margin;
      high = (right - left) / wide;
      if (s.tall) high = Math.max(20, s.tall - top - (s.words ? 40 : 6));
      else if (sheet) {
        if (high > cap) {
          high = cap;
          right = left + cap * wide;
        }
      } else {
        const list1 = lying ? new Set(all.map((m) => r1(f.along(m)))).size * (s.words ? 24 : 6) : 0;
        high = Math.max(lying ? 90 : 210, Math.min(high, 420), Math.min(list1, 900));
      }
    };
  let side: string[][] = [];
  if (lying && named) {
    fit(120);
    for (let go = 0; go < 2; go++) {
      side = sideRows(slotOf(spots) * high!);
      fit(s.words ? Math.ceil(Math.max(...side.flat().map((t) => s.m(t, z, "r")), 0)) + 14 : 2);
    }
  } else fit(lying ? leftRoom(s, alongTicks(g, s.phone, true)) : leftRoom(s, valueTicks));
  const L = left!,
    R = right!,
    F = top + high!,
    W = R - L,
    H = high!;
  /** From fractions to the page. */
  const A = (a: number) => (lying ? top + a * H : L + a * W),
    U = scale(lo, hi, lying ? L : F, lying ? R : top, upIs === "tens"),
    at = (m: One, v: number): [number, number] => (lying ? [U(v), A(f.along(m))] : [A(f.along(m)), U(v)]);

  /* The scales. */
  const places: Shown["places"] = [];
  if (lying) {
    if (!named) leftAxis(s, alongScale(g, F, top), alongTicks(g, s.phone, true), L, R, title, 0, {});
    else if (s.words)
      labels.forEach((name, k) => {
        const y = A(spots[k]!),
          strong = darkAt.includes(k),
          text = side[k]!.map((t): Line => ({ text: t, size: z, row: true, weight: strong ? "b" : "r" }));
        s.write("ground", text, L - 9, y - s.size(text).h / 2, "end");
        places.push({ name, at: y, written: true });
      });
    if (named && s.words && title)
      s.write(
        "ground",
        nameRows(s, title).map((text) => ({ text, size: z, tone: "muted" as const })),
        0,
        0,
      );
    s.h = s.words ? footAxis(s, U, roomed(s, U, valueTicks), F, L, R, upName, { grid: top }) : (s.tall ?? F + 8);
  } else {
    leftAxis(s, U, valueTicks, L, R, title, 0, { grid: true });
    if (!named)
      s.h = s.words
        ? footAxis(s, alongScale(g, L, R), roomed(s, alongScale(g, L, R), alongTicks(g, s.phone, false)), F, L, R, alongName, {})
        : (s.tall ?? F + 8);
    else s.h = s.words ? footNames(s, g, labels, spots, { L, R, F, A, darkAt }, places) : (s.tall ?? F + 8);
  }
  if (!named || !s.words) labels.forEach((name, k) => places.push({ name, at: A(spots[k]!), written: false }));
  frame(s, L, top, R, F);
  const nought = lo * hi <= 0 && upIs === "numbers" ? U(0) : undefined;
  if (nought !== undefined && drawn.some(bars) && Math.abs(nought - (lying ? L : F)) > 1)
    s.line("ground", lying ? `M${r1(nought)} ${r1(top)}V${r1(F)}` : `M${r1(L)} ${r1(nought)}H${r1(R)}`, "gx-axis");

  const shown: Shown = {
    frame: [L, top, R, F],
    sheet,
    words: s.words,
    lying,
    along: alongIs,
    up: upIs,
    own: true,
    ends: {
      up: [lo, hi],
      ...(named ? {} : { along: setting<number[]>(g, "along", [0, 1]) as [number, number] }),
    },
    places,
    sets: list.map((name, k) => ({ name, drawn: drawn[k]! })),
    marks: [],
    joins: [],
    bars: [],
    guides: [],
    ...(s.words
      ? {
          titles: { along: alongName, up: upName },
          ...(keyed && heading ? { heading } : {}),
          notes: [markSaid(g), ...(g.r.note ? [g.words(g.r.note)] : [])],
        }
      : {}),
  };
  s.shown = shown;
  const seen = new Map<string, number>(),
    note = (m: One, part: Part, p: [number, number]): number => {
      seen.set(`${m.k}|${part}`, shown.marks.length);
      shown.marks.push({ set: m.row, at: named ? (labels[m.at!] ?? "") : m.at!, part, x: p[0], y: p[1] });
      return shown.marks.length - 1;
    };

  /* Lines that hold no readings: a fit through dots, a limit across. */
  for (let i = 0; ; i++) {
    const flatPts = setting<number[] | null>(g, `guide${i}`, null);
    if (!flatPts) break;
    const pts = Array.from({ length: flatPts.length / 2 }, (_, k): [number, number] => [L + flatPts[2 * k]! * W, top + flatPts[2 * k + 1]! * H]);
    const d = pts.map((p, k) => `${k ? "L" : "M"}${r1(p[0])} ${r1(p[1])}`).join(""),
      dash = setting<string[]>(g, "guideDashes", [])[i];
    // A theme says how a limit across is broken. A line the student drew solid stays solid, and one they broke stays broken.
    s.add(
      "guides",
      `<path class="gx-l ${pts.length === 2 && level(pts) ? "gx-guide" : "gx-hair gx-s-strong"}" style="stroke-dasharray:${dash ? "6 4" : "none"}" d="${d}"/>`,
    );
    pts.slice(1).forEach((p, k) => s.room.line(pts[k]!, p, 1, true));
    shown.guides.push(pts);
  }

  /* How wide a bar stands: as wide as the nearest next one leaves room for. */
  const apart = gapOf(all.map((m) => f.along(m))) * (lying ? H : W),
    half = Math.min(46, Math.max(0.6, apart * 0.42)),
    r = radius(all.length, s.look.dot, s.phone) * (dots && many ? 1.15 : 1),
    out: Mark[] = [];

  /* The marks, set by set, the dark ones last. */
  const lift = new Map<string, number>();
  for (const k of [...list.keys()].sort((a, b) => (drawn[0] === "pieces" ? a - b : Number(dark.includes(a)) - Number(dark.includes(b)) || a - b))) {
    const own = all.filter((m) => m.row === k),
      d = drawn[k]!;
    if (isLine(d)) {
      const t = setTone(k),
        lk = painted.get(k)!,
        layer: Layer = t === "strong" ? "finding" : "groups",
        on = g.val("on"),
        pts = own.map((m) => ({ m, p: at(m, m.v!) })),
        way = setting<number[] | null>(g, `path${k}`, null),
        bent = way && Array.from({ length: way.length / 2 }, (_, i): [number, number] => [L + way[2 * i]! * W, top + way[2 * i + 1]! * H]),
        path = bent
          ? bent.map((p, i) => `${i ? "L" : "M"}${r1(p[0])} ${r1(p[1])}`).join("")
          : pts.map(({ m, p }) => `${on[m.k] ? "L" : "M"}${r1(p[0])} ${r1(p[1])}`).join("");
      if (whisked(g)) errors(s, g, own, layer, () => lk.tone, at, lying, note, apart);
      s.add(layer, stroked(lk, t === "strong" ? 2.6 : pts.length > 200 ? 1.4 : 2, path));
      if (bent) (shown.paths ??= []).push({ set: k, pts: bent });
      pts.forEach(({ m, p }, i) => {
        const id = note(m, "v", p);
        if (on[m.k] && i) {
          shown.joins.push([seen.get(`${pts[i - 1]!.m.k}|v`)!, id]);
          s.room.line(pts[i - 1]!.p, p, 2);
        }
        out.push({ x: p[0], y: p[1], k: m.k, shade: t });
      });
      const marked = d === "line with marks" && W / pts.length > 5,
        some = pts.filter(({ m }, i) => marked || (!on[m.k] && !on[pts[i + 1]?.m.k ?? -1]));
      stamped(
        s,
        layer,
        lk.tone,
        signOf(k),
        some.map((q) => q.p),
        (marked && W / pts.length < 12 ? 2.2 : s.phone ? 3 : 3.4) * (own1 && lk.sign !== "disc" ? 1.2 : 1),
      );
      // Where marks would lie on one another the line stands by itself, and says so.
      if (d === "line with marks" && !marked) shown.sets[k]!.drawn = "line";
      for (const q of pts) s.room.dot(q.p[0], q.p[1]);
    } else if (d === "dots") {
      if (whisked(g)) errors(s, g, own, "groups", tone, at, lying, note, apart);
      for (const t of ["soft", "strong"] as const) {
        const pts = own.filter((m) => tone(m) === t).map((m) => at(m, m.v!));
        stamped(s, t === "strong" ? "finding" : "groups", t, shape(k), pts, r);
      }
      for (const m of own) {
        const p = at(m, m.v!);
        note(m, "v", p);
        s.room.dot(p[0], p[1]);
        out.push({ x: p[0], y: p[1], k: m.k, shade: tone(m) });
      }
    } else if (d === "boxes") {
      for (const m of own) {
        const five = (["b0", "b1", "v", "b3", "b4"] as const).map((c) => g.val(c)[m.k] ?? m.v!),
          t = tone(m),
          layer: Layer = t === "strong" ? "finding" : "groups",
          c = A(f.along(m)),
          u = five.map((v) => U(v)),
          arm = (["w0", "w1"] as const).map((c, i) => g.val(c)[m.k] ?? five[i * 4]!).map((v) => U(v)),
          cap1 = Math.min(half * 0.5, 9),
          stem = (from: number, to: number) =>
            lying
              ? `M${r1(from)} ${r1(c)}H${r1(to)}M${r1(to)} ${r1(c - cap1)}V${r1(c + cap1)}`
              : `M${r1(c)} ${r1(from)}V${r1(to)}M${r1(c - cap1)} ${r1(to)}H${r1(c + cap1)}`,
          [q1, q3] = [Math.min(u[1]!, u[3]!), Math.max(u[1]!, u[3]!)],
          half1 = Math.min(half, 34);
        s.add(layer, `<path class="gx-l gx-fine gx-s-${t}" style="--w:1.5px" d="${stem(u[1]!, arm[0]!)}${stem(u[3]!, arm[1]!)}"/>`);
        s.add(
          layer,
          `<path class="gx-l gx-fine gx-s-${t}" style="--w:1.3px" d="${lying ? woven(q1, c - half1, q3, c + half1, false, many ? texture(k) : "outline") : woven(c - half1, q1, c + half1, q3, true, many ? texture(k) : "outline")}"/>`,
        );
        s.add(
          layer,
          `<path class="gx-l gx-fine gx-s-${t}" style="--w:3.4px" d="${lying ? `M${r1(u[2]!)} ${r1(c - half1)}V${r1(c + half1)}` : `M${r1(c - half1)} ${r1(u[2]!)}H${r1(c + half1)}`}"/>`,
        );
        const beyond = setting<number[]>(g, "loose", []),
          out1 = beyond.flatMap((v, i): [number, number][] => (i % 2 && beyond[i - 1] === m.k ? [lying ? [U(v), c] : [c, U(v)]] : []));
        stamped(s, layer, t, "ring", out1, s.phone ? 2.6 : 3);
        for (const [x, y] of out1) (shown.loose ??= []).push({ x, y });
        five.forEach((_, i) => note(m, `b${i}` as Part, lying ? [u[i]!, c] : [c, u[i]!]));
        (["w0", "w1"] as const).forEach((part, i) => {
          if (typeof g.val(part)[m.k] === "number") note(m, part, lying ? [arm[i]!, c] : [c, arm[i]!]);
        });
        s.room.hold(
          lying ? { x: u[0]!, y: c - half1, w: u[4]! - u[0]!, h: 2 * half1 } : { x: c - half1, y: u[4]!, w: 2 * half1, h: u[0]! - u[4]! },
          "mark",
        );
        out.push({ x: lying ? u[2]! : c, y: lying ? c : u[2]!, k: m.k, shade: t });
      }
    } else {
      const to = g.val("to");
      for (const m of own) {
        const t = tone(m),
          layer: Layer = t === "strong" ? "finding" : "groups",
          key1 = `${r1(1000 * f.along(m))}|${m.v! < 0 ? "-" : "+"}`,
          from = d === "pieces" ? (lift.get(key1) ?? 0) : 0,
          end = from + m.v!,
          u0 = U(from),
          u1 = U(end),
          bin = d === "bins" && to[m.k] !== null && to[m.k] !== undefined,
          s2 = bin ? alongScale(g, lying ? F : L, lying ? top : R) : null,
          c = bin ? (s2!(m.at!) + s2!(to[m.k]!)) / 2 : A(f.along(m)),
          h = bin ? Math.max(0.5, Math.abs(s2!(to[m.k]!) - s2!(m.at!)) / 2 - 0.9) : half,
          [a, b] = [Math.min(u0, u1), Math.max(u0, u1)],
          trim = d === "pieces" && b - a > 4 ? (s.phone ? 0.6 : 0.9) : 0;
        if (d === "pieces") lift.set(key1, end);
        const path = lying ? woven(a + trim, c - h, b - trim, c + h, false, texture(k)) : woven(c - h, a + trim, c + h, b - trim, true, texture(k));
        s.add(layer, `<path class="gx-l gx-fine gx-s-${t}" style="--w:${t === "strong" ? 1.7 : 1.35}px" d="${path}"/>`);
        s.room.hold(lying ? { x: a, y: c - h, w: Math.max(1, b - a), h: 2 * h } : { x: c - h, y: a, w: 2 * h, h: Math.max(1, b - a) }, "mark");
        const id = note(m, "v", lying ? [u1, c] : [c, u1]);
        shown.bars.push({ mark: id, from: u0, to: u1 });
        out.push({ x: lying ? u1 : c, y: lying ? c : u1, k: m.k, shade: t });
      }
      if (whisked(g)) errors(s, g, own, "finding", tone, at, lying, note, apart);
    }
  }

  /* The names of the lines. */
  if (way && s.words)
    nameLines(
      s,
      g,
      // The sample before a name has a sign where its line has them at this size.
      tags.map((t) => (t.look ? { ...t, look: { ...t.look, sign: signOf(t.r), bare: shown.sets[t.r]!.drawn === "line" } } : t)),
      way,
      { L, R, top, F, at: (m) => at(m, m.v!) },
    );
  if (right0 && s.words) right0.put({ L, R, top, F, A, U });

  /* The numbers at the ends of a few bars, each where nothing else stands. */
  const box = { x: L + 2, y: top - 4, w: R - L - 4, h: F - top + 2 };
  // All of them or none: a bar without its number among others looks like a mistake.
  const put: (() => void)[] = [];
  if (s.words && drawn.every((d) => d === "bars") && all.length <= (s.phone ? 8 : 14))
    for (const m of all) {
      const text = said(g, m, true),
        // Beside an error bar, and at the height of its own bar: over the error bar it would read as the number up there.
        err = [g.val("lo")[m.k], g.val("hi")[m.k]].some((v) => typeof v === "number"),
        [x, y] = at(m, m.v!),
        w = s.m(text, z, "r"),
        b = tone(m) === "strong",
        line: Line[] = [{ text, size: z, weight: b ? "b" : "r" }],
        high = z * LEAD,
        write = (x1: number, y1: number, anchor: "start" | "middle") =>
          put.push(() => {
            s.write(b ? "finding" : "groups", line, x1, y1, anchor, { halo: true });
            (shown.printed ??= []).push({ mark: seen.get(`${m.k}|v`)!, text });
          });
      if (!lying) {
        const up = m.v! >= 0;
        if (up && y - high - 4 < top - 12) continue;
        if (!err && w + 4 <= Math.max(2 * half, apart * 0.98)) write(x, up ? y - high - 4 : y + 4, "middle");
        else if (err && w + 8 <= half) write(x + 5, up ? y - high - 1 : y + 2, "start");
      } else if (2 * half >= z * 0.8 && m.v! >= 0 && x + 7 + w <= s.w - 2 && (!err || half >= high))
        write(x + 7, err ? y - high - 1 : y - high / 2, "start");
    }
  if (put.length === all.length) put.forEach((p) => p());
  const put1: [number, number, number][] = [];
  /* A limit or a fitted line that had a name keeps it, where no mark stands. */
  if (s.words)
    shown.guides.forEach((pts, i) => {
      const name = setting(g, `guideName${i}`, "");
      if (!name) return;
      const [p, q] = [pts[0]!, pts.at(-1)!],
        w = s.m(name, z, "r"),
        h = z * LEAD,
        upright = Math.abs(p[0] - q[0]) < 1,
        spots: [number, number][] = upright
          ? [top + 4, F - h - 4].flatMap((y): [number, number][] => [
              [p[0] + 6, y],
              [p[0] - w - 6, y],
            ])
          : [0, 1, 0.25, 0.5, 0.75].flatMap((k): [number, number][] => {
              // At one end of the line or somewhere along it, just over it or just under it for the whole of the name.
              const [a, b] = [Math.max(L + 3, Math.min(p[0], q[0])), Math.min(R - 3, Math.max(p[0], q[0])) - w],
                x = b + k * (a - b),
                over = heights(pts, x, x + w);
              return [
                [x, Math.min(...over) - h - 4],
                [x, Math.max(...over) + 4],
              ];
            }),
        hits = ([x, y]: [number, number]) =>
          shown.marks.filter((m) => m.x > x - 5 && m.x < x + w + 5 && m.y > y - 3 && m.y < y + h + 3).length +
          shown.joins.filter(([a, b]) => {
            const [m, n] = [shown.marks[a]!, shown.marks[b]!];
            return [0.2, 0.4, 0.6, 0.8].some((k) => {
              const [X, Y] = [m.x + k * (n.x - m.x), m.y + k * (n.y - m.y)];
              return X > x - 3 && X < x + w + 3 && Y > y - 2 && Y < y + h + 2;
            });
          }).length +
          // Nearer to another such line, or over its name, it would read as that one's.
          (shown.guides.some((o, j) => j !== i && gapTo([x + w / 2, y + h / 2], o) < gapTo([x + w / 2, y + h / 2], pts) + 3) ? 60 : 0) +
          (put1.some((o) => x < o[0] + o[2] + 8 && x + w + 8 > o[0] && y < o[1] + h && y + h > o[1]) ? 60 : 0) +
          (x < L || x + w > R + 2 || y < top - 4 || y + h > F ? 100 : 0),
        best = spots.reduce((a, b) => (hits(b) < hits(a) ? b : a));
      s.write("groups", [{ text: name, size: z, tone: "muted" }], best[0], best[1], "start", { halo: true });
      put1.push([best[0], best[1], w]);
      (shown.guideNames ??= []).push({ guide: i, name });
    });
  const n1 = noted(g, marksOf(g));
  if (n1 && s.words) {
    const [x, y] = at(n1.m, n1.m.v!);
    noteAt(s, g, { x, y, r: 5 }, box, 110, s.phone ? 120 : 170);
  }
  return out;
}

/** The numbers under a scale from left to right, every one of them or every second or third, so that none runs into the next. */
function roomed(s: Scene, x: Scale, all: Tick[]): Tick[] {
  const ts = [...all].sort((a, b) => x(a.v) - x(b.v)),
    w = ts.map((t) => s.m(t.text, tickSize(s), "r")),
    mid = ts.map((t, i) => Math.max(w[i]! / 2, Math.min(s.w - w[i]! / 2, x(t.v))));
  for (let by = 1; by < ts.length - 1; by++) {
    const own = [...ts.keys()].filter((i) => i % by === 0);
    if (own.every((i, k) => !k || mid[i]! - w[i]! / 2 > mid[own[k - 1]!]! + w[own[k - 1]!]! / 2 + 9)) return own.map((i) => ts[i]!);
  }
  return ts;
}
/** How far a place is from a line of several corners. */
const gapTo = ([x, y]: [number, number], pts: readonly [number, number][]): number =>
  Math.min(
    ...pts.slice(1).map(([c, d], i) => {
      const [a, b] = pts[i]!,
        k = Math.max(0, Math.min(1, ((x - a) * (c - a) + (y - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2 || 1)));
      return Math.hypot(a + k * (c - a) - x, b + k * (d - b) - y);
    }),
  );
const level = (p: [number, number][]): boolean => Math.abs(p[0]![0] - p[1]![0]) < 0.5 || Math.abs(p[0]![1] - p[1]![1]) < 0.5;
const tens = (lo: number, hi: number, n: number): Tick[] => {
  const T = decadeTicks(...decades(lo, hi)).filter((t) => t.v >= lo * 0.999 && t.v <= hi * 1.001),
    by = Math.ceil(T.length / (n + 1));
  if (T.length > 1) return T.filter((_, i) => i % by === 0).map((t) => ({ v: t.v, text: t.v < 0.001 ? plain(t.v, 0, true) : t.text }));
  return logTicks(lo, hi, n);
};
/** The scale the marks stand along, where it is one of numbers or days. */
const alongScale = (g: Graph, a: number, b: number): Scale => {
  const [lo, hi] = setting<number[]>(g, "along", [0, 1]) as [number, number];
  return scale(lo, hi, a, b, scaleKind(g, "along") === "tens");
};
function alongTicks(g: Graph, phone: boolean, lying: boolean): Tick[] {
  const [p, q] = setting<number[]>(g, "along", [0, 1]) as [number, number],
    [lo, hi] = p < q ? [p, q] : [q, p],
    n = phone || lying ? 5 : 8,
    kind = scaleKind(g, "along");
  if (kind === "names") return [];
  if (kind === "dates") return dateTicks(lo, hi, phone ? 4 : 8, dateShow(g.col("at")?.v ?? [lo, hi]));
  if (kind === "tens") return tens(lo, hi, n);
  const plainYear = (t: Tick[]): Tick[] => (setting(g, "years", false) ? t.map((q) => ({ ...q, text: q.text.replace(",", "") })) : t);
  // Each place has its own number under it while they are few and round, or belong to a line, and no bar stands beside the place it belongs to.
  const own = [...new Set(g.val("at").filter((v): v is number => v !== null))].sort((a, b) => a - b),
    gap = Math.min(...own.slice(1).map((v, i) => v - own[i]!)) / (hi - lo),
    all = ticks(lo, hi, n),
    fine = (t: Tick[]) => Math.max(0, ...t.map((q) => (q.text.split(".")[1] ?? "").length)),
    whole = own.every((v) => Number.isInteger(v)) || (drawnOf(g).every(isLine) && (g.col("at")?.dp ?? 0) <= Math.max(1, fine(all)));
  if (whole && own.length > 1 && own.length <= 12 && gap > (phone ? 0.09 : 0.06) && !g.val("to").some((v) => v !== null))
    return own.map((v) => ({ v, text: place(g, v) }));
  // No year has a half.
  return plainYear(setting(g, "years", false) ? all.filter((t) => Number.isInteger(t.v)) : all);
}
/** The least distance between two marks that stand at different places. */
function gapOf(at: readonly number[]): number {
  const s = [...new Set(at.map((v) => Math.round(v * 2000) / 2000))].sort((a, b) => a - b);
  return s.length < 2 ? 0.3 : Math.min(...s.slice(1).map((v, i) => v - s[i]!));
}
const slotOf = (spots: readonly number[]): number => (spots.length < 2 ? 1 : gapOf(spots));

/** The ends of the error bars, as thin lines with a short cap. */
function errors(
  s: Scene,
  g: Graph,
  own: readonly One[],
  layer: Layer,
  tone: (m: One) => Tone | LineLook["tone"],
  at: (m: One, v: number) => [number, number],
  lying: boolean,
  note: (m: One, part: Part, p: [number, number]) => number,
  apart: number,
): void {
  const lo = g.val("lo"),
    hi = g.val("hi"),
    cap = Math.max(1.5, Math.min(6, apart * 0.2));
  for (const m of own) {
    // Theirs may reach up alone. Then ours does too.
    const ends = (["lo", "hi"] as const).flatMap((part) => {
      const v = (part === "lo" ? lo : hi)[m.k];
      return v === null || v === undefined ? [] : [{ part, p: at(m, v) }];
    });
    if (!ends.length) continue;
    const a = ends[0]!.p,
      b = ends[1]?.p ?? at(m, m.v!),
      caps = ends.map(({ p: [x, y] }) => (lying ? `M${r1(x)} ${r1(y - cap)}V${r1(y + cap)}` : `M${r1(x - cap)} ${r1(y)}H${r1(x + cap)}`)).join("");
    s.line(layer, `M${r1(a[0])} ${r1(a[1])}L${r1(b[0])} ${r1(b[1])}${caps}`, `gx-whisk gx-s-${tone(m)}`);
    for (const e of ends) note(m, e.part, e.p);
  }
}

/** The names under upright bars, points or boxes: on up to four rows within their own place, and slanted where that is too narrow. */
function footNames(
  s: Scene,
  g: Graph,
  labels: readonly string[],
  spots: readonly number[],
  o: { L: number; R: number; F: number; A: (a: number) => number; darkAt: number[] },
  places: Shown["places"],
): number {
  const z0 = tickSize(s),
    slot = slotOf(spots) * (o.R - o.L);
  let foot = o.F + 13,
    done = false;
  for (const z of [z0, z0 - 1, z0 - 2]) {
    const rows = labels.map((t) => wrap(t, slot - 7, z, "r", s.m));
    if (rows.some((l, k) => l.length > 4 || l.some((t) => s.m(t, z, o.darkAt.includes(k) ? "b" : "r") > slot - 5))) continue;
    rows.forEach((l, k) => {
      const w = Math.max(...l.map((t) => s.m(t, z, "r"))),
        x = Math.max(w / 2 + 1, Math.min(s.w - w / 2 - 2, o.A(spots[k]!)));
      s.write(
        "ground",
        l.map((text): Line => ({ text, size: z, tick: true, ...(o.darkAt.includes(k) ? { weight: "b" as const } : { tone: "muted" as const }) })),
        x,
        o.F + 13,
        "middle",
      );
      places.push({ name: labels[k]!, at: o.A(spots[k]!), written: true });
    });
    foot = o.F + 13 + Math.max(...rows.map((l) => l.length)) * z * LEAD;
    done = true;
    break;
  }
  if (!done) {
    // Very many names on a narrow page are written a little smaller before any goes.
    const z = Math.max(10, Math.min(z0 - 1, slot / 1.03)),
      // Straight up where even slanted names would run into one another or off the left.
      longest = Math.max(...labels.map((t) => s.m(t, z, "r"))),
      steep = slot < z * 1.5 || s.m(labels[0]!, z, "r") * 0.71 > o.A(spots[0]!) - 2,
      by = Math.max(1, Math.ceil((z * 1.02) / slot)),
      most = s.phone ? 150 : 190;
    labels.forEach((t, k) => {
      const x = o.A(spots[k]!),
        y = o.F + 12,
        written = k % by === 0,
        text = s.m(t, z, "r") <= most ? t : `${t.slice(0, Math.floor((t.length * most) / s.m(t, z, "r")) - 1)}\u2026`,
        w = s.m(text, z, "r");
      places.push({ name: t, at: x, written });
      if (!written) return;
      s.add(
        "ground",
        `<text class="gx-t gx-tk${o.darkAt.includes(k) ? " gx-b" : " gx-mute"}" font-size="${z}" text-anchor="end" transform="translate(${r1(x + (steep ? z * 0.35 : 3))} ${r1(y + (steep ? 0 : 5))}) rotate(${steep ? -90 : -45})">${esc(text)}</text>`,
      );
      s.room.hold(steep ? { x: x - z / 2, y, w: z, h: w } : { x: x - w * 0.71, y, w: w * 0.71, h: w * 0.71 + z }, "line");
    });
    foot = o.F + 12 + Math.min(most, longest) * (steep ? 1 : 0.71) + 14;
  }
  const name = titlesOf(g)[0];
  if (!name) return foot + 2;
  const z = z0,
    n = wrap(name, o.R - 4, z, "r", s.m);
  s.write(
    "ground",
    n.map((text): Line => ({ text, size: z, tone: "muted" })),
    o.R,
    foot + 5,
    "end",
  );
  return foot + 5 + n.length * z * LEAD;
}

/** Every set by name with its look before it, in their order. Returns where the key ends. */
function key(
  s: Scene,
  g: Graph,
  drawn: readonly Drawn[],
  o: {
    look: (k: number) => Texture;
    shape: (k: number) => Shape;
    tone: (k: number) => Tone;
    line: (k: number) => LineLook;
    y: number;
    lying: boolean;
    /** What the key is a key of, in the student's own words. */ heading: string;
    skip: readonly number[];
  },
): number {
  let x = 0,
    y = o.y;
  const row = s.tag * 1.6;
  if (o.heading) {
    const lines = fitRows(s, o.heading, s.w - 8, "r", 2);
    s.write(
      "ground",
      lines.map((text): Line => ({ text, tone: "muted" })),
      0,
      y,
    );
    // Before the names while there is room beside it, and otherwise over them.
    if (lines.length === 1 && s.m(o.heading, s.tag, "r") < s.w * 0.3) x = s.m(o.heading, s.tag, "r") + 18;
    else y += lines.length * s.tag * LEAD + 4;
  }
  names(g).forEach((name, k) => {
    if (o.skip.includes(k)) return;
    const d = drawn[k]!,
      sw = d === "dots" ? 16 : 24,
      lines = fitRows(s, name, s.w - sw - 8, o.tone(k) === "strong" ? "b" : "r", 2),
      w = sw + Math.max(...lines.map((t) => s.m(t, s.tag, "b"))) + 18,
      layer: Layer = o.tone(k) === "strong" ? "finding" : "groups";
    if (x && x + w > s.w + 10) {
      x = 0;
      y += row;
    }
    const mid = y + s.tag * 0.64;
    if (d === "dots") stamped(s, layer, o.tone(k), o.shape(k), [[x + 6, mid]], 4.2);
    else if (isLine(d)) {
      s.add(layer, stroked(o.line(k), 2, `M${r1(x)} ${r1(mid)}h22`));
      if (d === "line with marks") stamped(s, layer, o.line(k).tone, o.line(k).sign, [[x + 11, mid]], 3.6);
    } else
      s.add(
        layer,
        `<path class="gx-l gx-fine gx-s-${o.tone(k)}" style="--w:1.35px" d="${woven(x + 0.8, mid - 6.5, x + 17.8, mid + 6.5, !o.lying, o.look(k))}"/>`,
      );
    s.write(
      layer,
      lines.map((text): Line => ({ text, weight: o.tone(k) === "strong" ? "b" : "r" })),
      x + sw,
      y,
      "start",
    );
    x += w;
    if (lines.length > 1) y += (lines.length - 1) * s.tag * LEAD;
  });
  return y + s.tag * LEAD;
}

/** The names of stacked pieces at the end of the last pile, each level with its own piece. Null where the last pile lacks a piece or a name would stand too far off. */
function pieceNames(s: Scene, g: Graph, all: readonly One[], lying: boolean): { w: number; put: (o: Box5) => void } | null {
  if (lying || !s.words) return null;
  const f = fractions(g),
    end = Math.max(...all.map((m) => f.along(m))),
    pile = names(g).map((_, k) => all.find((m) => m.row === k && Math.abs(f.along(m) - end) < 0.004));
  if (pile.some((m) => !m || m.v! <= 0)) return null;
  const most = s.phone ? Math.min(112, s.w * 0.33) : 180,
    dark = darkRows(g),
    text = names(g).map((n, k) =>
      fitRows(s, n, most, dark.includes(k) ? "b" : "r", 2).map((t): Line => ({ text: t, weight: dark.includes(k) ? "b" : "r", row: true })),
    ),
    size = text.map((t) => s.size(t));
  // Pieces too thin for their names would send them far from where they belong.
  if (size.reduce((a, q) => a + q.h, 0) > (s.phone ? 240 : 330)) return null;
  return {
    w: Math.max(...size.map((q) => q.w)) + 28,
    put({ R, top, F, U }) {
      let sum = 0;
      const mids = pile.map((m) => {
          const y = (U(sum) + U(sum + m!.v!)) / 2;
          sum += m!.v!;
          return y;
        }),
        y = spaced(
          mids,
          size.map((q) => q.h + 1),
          top - 10,
          F + 8,
        );
      names(g).forEach((_, k) => {
        const layer: Layer = dark.includes(k) ? "finding" : "groups";
        if (Math.abs(y[k]! - mids[k]!) > 3) s.line(layer, `M${r1(R + 2)} ${r1(mids[k]!)}L${r1(R + 15)} ${r1(y[k]!)}`, "gx-lead gx-tick");
        s.write(layer, text[k]!, R + 19, y[k]! - size[k]!.h / 2, "start", { halo: true });
      });
    },
  };
}
type Box5 = { L: number; R: number; top: number; F: number; A: (a: number) => number; U: Scale };
