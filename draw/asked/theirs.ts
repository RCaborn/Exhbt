import type { Mark } from "../../forms/types";
import { fitRows } from "../../forms/kit";
import type { Drawn, Part, TheirAxis } from "../../rings";
import type { Shape } from "../../limits";
import { personLike } from "../../person";
import { paintOf, r1, radius, shapePath } from "../marks";
import { frame, footAxis, leftAxis, leftRoom, nameRoom, nameRows, tickSize } from "../plane";
import { dateTicks, decades, decadeTicks, logTicks, scale, ticks, type Scale, type Tick } from "../scale";
import { LEAD, type Graph, type Layer, type Line, type Scene } from "../scene";
import type { Shown } from "../shown";
import { headingUnit } from "../../num";
import { dateShow, esc, unit as withUnit, wrap } from "../text";
import { spaced, waysOf, type At, type Way } from "./line-names";
import { darkRows, darkSteps, marksOf, names, noteAt, noted, place, plain, said, steps, type One } from "./marks";

/**
 * The student's own graph in our hand: the same kind of marks on the same two scales, in their order and in the plot's own proportions. Nothing here chooses. The
 * kind, the scales with their ends, the places of the names and where a line runs on all come with the recipe, from the graph as it was read (as-theirs.ts).
 *
 * Beside the usual columns the rows hold `spot`, a mark's place along the axis where its number doesn't give it (0 at the left or the top, 1 at the other end),
 * `on`, 1 where the line runs on from the row before, `lo` and `hi`, the ends of an error bar, `to`, where a histogram's bar ends, and `b0` to `b4`, a box's five numbers.
 */
type Tone = "soft" | "strong";
const setting = <T>(g: Graph, key: string, other: T): T => (g.r.set?.[key] as T | undefined) ?? other;
export const isTheirs = (g: Graph): boolean => setting(g, "theirs", false);
const drawnOf = (g: Graph): Drawn[] => setting<string[]>(g, "drawn", []) as Drawn[];
const lies = (g: Graph): boolean => setting(g, "lying", false);
const bars = (d: Drawn | undefined): boolean => d === "bars" || d === "pieces" || d === "bins";
const isLine = (d: Drawn | undefined): boolean => !!d?.startsWith("line");
const scaleKind = (g: Graph, k: "along" | "up"): TheirAxis["scale"] => setting(g, `${k}Is`, "numbers");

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

/** A place along the bottom as it is said in a sentence: "3 h", "14 March", "20 °C". */
function stepSaid(g: Graph, at: number): string {
  const { unit } = headingUnit(g.name("at")),
    said = place(g, at);
  return scaleKind(g, "along") !== "numbers" ? said : withUnit(said.replace(/(\.\d*?)0+$/, "$1").replace(/\.$/, ""), unit);
}
/** What the line under the title says of where the names stand. */
export function nameSaid(g: Graph): string {
  const w = namesOf(g);
  if (!w || w.way === "ends") return "";
  const one = g.name("row") || "line",
    their = personLike(one) ? "their" : "its",
    at = w.step === undefined ? "" : stepSaid(g, w.step);
  if (w.way === "peak") return `Each ${one} is named at ${their} peak`;
  if (w.way === "low") return `Each ${one} is named at ${their} lowest`;
  if (w.way === "start") return `Each ${one} is named with ${their} first reading`;
  if (w.way === "step") return `Each ${one} is named at ${at}`;
  return `The names go from the top, as the lines stand at ${at || "the end"}`;
}
const whisked = (g: Graph): boolean => ["lo", "hi"].some((c) => g.val(c).some((v) => v !== null));
/** What one mark is, in a few words. */
export function markSaid(g: Graph): string {
  const kinds = new Set(drawnOf(g)),
    one = g.name("row") || "line",
    err = whisked(g) ? ". The thin lines are the error bars" : "";
  if (kinds.has("boxes") && g.r.set?.loose) return "Each box is the middle half, with its median. The rings are readings that stand far out";
  if (kinds.has("boxes")) return "Each box is the middle half, with its median, and the thin lines reach the lowest and the highest";
  if (kinds.has("bins")) return "Each bar is as long as the number of readings in it";
  if ([...kinds].every(isLine))
    return names(g).length > 1
      ? nameSaid(g) || (one === "line" ? `Each line runs through its readings${err}` : `Each line is one ${one}${err}`)
      : `Each point on the line is one reading${err}`;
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
      const n = Math.max(1, Math.round((to - from) / gap));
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
/** A mark of one shape in one of the two shades, whatever shape the theme gives them. */
function stamped(s: Scene, layer: Layer, tone: Tone, shape: Shape, pts: [number, number][], r: number): void {
  if (!pts.length) return;
  const paint = paintOf(shape),
    d = shapePath(shape, pts, r),
    w = paint === "dot" || paint === "block" || paint === "ring" ? 2 * r : paint === "line" ? Math.max(1.3, r * 0.62) : 0,
    cap = paint === "block" ? "gx-block" : "gx-dot";
  s.add(
    layer,
    paint === "fill"
      ? `<path class="gx-fill gx-${tone}" d="${d}"/>`
      : `<path class="gx-m ${cap} gx-${tone}" style="--w:${r1(w)}px" d="${d}"/>${paint === "ring" ? `<path class="gx-m ${cap} gx-under" style="--w:${r1(Math.max(0.6, w - 2.4))}px" d="${d}"/>` : ""}`,
  );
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
    apart1 = way && lineRows(g).length < list.length;

  /* What tells the sets apart: their shade while there are two and one of them is dark, and otherwise a look of their own. */
  const twoShades = list.length === 2 && dark.length === 1,
    dots = drawn.some((d) => !isLine(d) && !bars(d) && d !== "boxes"),
    texture = (k: number): Texture => (!many || twoShades ? "close" : LOOKS[k % LOOKS.length]!),
    shape = (k: number): Shape => (!many || twoShades ? s.look[setTone(k)] : DOTS[k % DOTS.length]!),
    look = (k: number): string => `${setTone(k)} ${isLine(drawn[k]) ? `line` : drawn[k] === "dots" ? shape(k) : texture(k)}`;

  /* The numbers' scale and the room its words take. */
  const flat = lo < hi,
    [a0, a1] = flat ? [lo, hi] : [hi, lo],
    n = lying ? (s.phone ? 4 : 7) : s.phone ? 4 : 5,
    valueTicks: Tick[] = upIs === "tens" ? tens(a0, a1, n) : upIs === "dates" ? dateTicks(a0, a1, n, dateShow([a0, a1])) : ticks(a0, a1, n),
    z = tickSize(s),
    alongName = g.name("at"),
    upName = g.name("v");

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
  const title = lying ? (labels.length ? "" : alongName) : upName;
  let top = nameRoom(s, title);
  if (keyed && s.words)
    top =
      key(s, g, drawn, {
        look: texture,
        shape,
        tone: setTone,
        y: title ? nameRows(s, title).length * z * LEAD + 8 : 2,
        lying,
        skip: way ? lineRows(g) : [],
      }) + 14;
  top += s.head;

  /* The names of the lines, in a column at the right, or in a key in the order the lines stand in. */
  const tags = way
      ? lineRows(g).map((r, i) => {
          const name = list[r]!,
            p = way.at[i]!,
            m = all.find((q) => q.k === p.i)!,
            b = dark.includes(r),
            value = said(g, m, true),
            most = s.phone ? Math.min(108, s.w * 0.32) : 190,
            z1 = s.tag,
            w = b ? ("b" as const) : ("r" as const),
            one = way.way === "order" ? name : `${name}  ${value}`,
            text: Line[] =
              s.m(one, z1, w) <= most
                ? [{ text: one, weight: w, row: true }]
                : [
                    ...fitRows(s, name, most, w, 2).map((t): Line => ({ text: t, weight: w, row: true })),
                    ...(way.way === "order" ? [] : [{ text: value, weight: w, ...(b ? {} : { tone: "muted" as const }) }]),
                  ];
          return { r, m, p, text, size: s.size(text) };
        })
      : [],
    margin = !s.words
      ? 6
      : way
        ? Math.max(...tags.map((t) => t.size.w)) + 26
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
    s.h = s.words ? footAxis(s, U, valueTicks, F, L, R, upName, { grid: top }) : (s.tall ?? F + 8);
  } else {
    leftAxis(s, U, valueTicks, L, R, title, 0, { grid: true });
    if (!named) s.h = s.words ? footAxis(s, alongScale(g, L, R), alongTicks(g, s.phone, false), F, L, R, alongName, {}) : (s.tall ?? F + 8);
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
    places,
    sets: list.map((name, k) => ({ name, drawn: drawn[k]!, look: look(k) })),
    marks: [],
    joins: [],
    named: [],
    bars: [],
    ...(nought === undefined ? {} : { nought }),
    guides: [],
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
    s.line(
      "guides",
      pts.map((p, k) => `${k ? "L" : "M"}${r1(p[0])} ${r1(p[1])}`).join(""),
      pts.length === 2 && level(pts) ? "gx-guide" : "gx-hair gx-s-strong",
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
        layer: Layer = t === "strong" ? "finding" : "groups",
        on = g.val("on"),
        pts = own.map((m) => ({ m, p: at(m, m.v!) })),
        way = setting<number[] | null>(g, `path${k}`, null),
        bent = way && Array.from({ length: way.length / 2 }, (_, i): [number, number] => [L + way[2 * i]! * W, top + way[2 * i + 1]! * H]),
        path = bent
          ? bent.map((p, i) => `${i ? "L" : "M"}${r1(p[0])} ${r1(p[1])}`).join("")
          : pts.map(({ m, p }) => `${on[m.k] ? "L" : "M"}${r1(p[0])} ${r1(p[1])}`).join("");
      if (whisked(g)) errors(s, g, own, layer, () => t, at, lying, note, apart);
      s.add(
        layer,
        `<path class="gx-l gx-fine gx-s-${t}" style="--w:${t === "strong" ? 2.6 : pts.length > 200 ? 1.4 : 2}px;stroke-linecap:round" d="${path}"/>`,
      );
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
        t,
        marked && !twoShades && many ? "disc" : s.look[t],
        some.map((q) => q.p),
        marked && W / pts.length < 12 ? 2.2 : s.phone ? 3 : 3.4,
      );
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
          trim = d === "pieces" && b - a > 4 ? 0.9 : 0;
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
  if (way && s.words) {
    if (way.way === "order") orderKey(s, g, tags, { L, R, top, F }, shown);
    else {
      const y0 = tags.map((t) => U(t.m.v!)),
        y = spaced(
          y0,
          tags.map((t) => t.size.h + 1),
          top - 14,
          F + 10,
        );
      tags.forEach((t, i) => {
        const [x, py] = at(t.m, t.m.v!),
          layer: Layer = dark.includes(t.r) ? "finding" : "groups";
        // Behind the marks, so that a line it crosses stays whole.
        if (x < R - 4 || Math.abs(y[i]! - py) > 3)
          s.line("marks", `M${r1(x + 6)} ${r1(py)}H${r1(Math.max(R + 4, x + 7))}L${r1(R + 17)} ${r1(y[i]!)}`, "gx-lead gx-tick");
        s.write(layer, t.text, R + 21, y[i]! - t.size.h / 2, "start", { halo: true });
        shown.named.push({ name: list[t.r]!, x, y: py, by: "mark" });
      });
    }
  }
  if (right0 && s.words) right0.put({ L, R, top, F, A, U }, shown);
  if (keyed && s.words)
    for (const [k, name] of list.entries()) if (!way || !lineRows(g).includes(k)) shown.named.push({ name, x: 0, y: 0, by: "look" });

  /* The numbers at the ends of a few bars, each where nothing else stands. */
  const box = { x: L + 2, y: top - 4, w: R - L - 4, h: F - top + 2 };
  // All of them or none: a bar without its number among others looks like a mistake.
  const put: (() => void)[] = [];
  if (s.words && drawn.every((d) => d === "bars") && all.length <= (s.phone ? 8 : 14))
    for (const m of all) {
      const text = said(g, m, true),
        e = (m.v! < 0 ? g.val("lo") : g.val("hi"))[m.k] ?? m.v!,
        [x, y] = at(m, e),
        w = s.m(text, z, "r"),
        b = tone(m) === "strong",
        line: Line[] = [{ text, size: z, weight: b ? "b" : "r" }];
      if (!lying && w + 4 <= Math.max(2 * half, apart * 0.98)) {
        const up = m.v! >= 0;
        if (up && y - z * LEAD - 4 < top - 12) continue;
        put.push(() => s.write(b ? "finding" : "groups", line, x, up ? y - z * LEAD - 4 : y + 4, "middle", { halo: true }));
      } else if (lying && 2 * half >= z * 0.8) {
        const past = x + 7 + w > s.w - 2;
        if (!past && m.v! >= 0) put.push(() => s.write(b ? "finding" : "groups", line, x + 7, y - (z * LEAD) / 2, "start", { halo: true }));
      }
    }
  if (put.length === all.length) put.forEach((p) => p());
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
          : [q, p].flatMap((e, k): [number, number][] => {
              const x = k ? Math.max(L + 3, e[0]) : Math.min(R - 3, e[0]) - w,
                y = pts.length === 2 && !level(pts) ? Math.min(p[1], q[1]) + (Math.max(p[1], q[1]) - Math.min(p[1], q[1])) * 0.5 : e[1];
              return [
                [x, y - h - 4],
                [x, y + 4],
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
          (x < L || x + w > R + 2 || y < top - 4 || y + h > F ? 100 : 0),
        best = spots.reduce((a, b) => (hits(b) < hits(a) ? b : a));
      s.write("groups", [{ text: name, size: z, tone: "muted" }], best[0], best[1], "start", { halo: true });
      (shown.guideNames ??= []).push(name);
    });
  const n1 = noted(g, marksOf(g));
  if (n1 && s.words) {
    const [x, y] = at(n1.m, n1.m.v!);
    noteAt(s, g, { x, y, r: 5 }, box, 110, s.phone ? 120 : 170);
  }
  return out;
}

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
  tone: (m: One) => Tone,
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
    const z = z0 - 1,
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
  const name = g.name("at");
  // "Name" over a list of names says nothing.
  if (!name || /^(?:name|group|category)$/i.test(name)) return foot + 2;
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
  o: { look: (k: number) => Texture; shape: (k: number) => Shape; tone: (k: number) => Tone; y: number; lying: boolean; skip: readonly number[] },
): number {
  let x = 0,
    y = o.y;
  const row = s.tag * 1.6;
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
      s.add(layer, `<path class="gx-l gx-fine gx-s-${o.tone(k)}" style="--w:2px" d="M${r1(x)} ${r1(mid)}h18"/>`);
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
function pieceNames(s: Scene, g: Graph, all: readonly One[], lying: boolean): { w: number; put: (o: Box5, shown: Shown) => void } | null {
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
    put({ R, top, F, A, U }, shown) {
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
      names(g).forEach((name, k) => {
        const layer: Layer = dark.includes(k) ? "finding" : "groups",
          x = Math.min(R, A(end) + 46);
        if (Math.abs(y[k]! - mids[k]!) > 3) s.line(layer, `M${r1(R + 2)} ${r1(mids[k]!)}L${r1(R + 15)} ${r1(y[k]!)}`, "gx-lead gx-tick");
        s.write(layer, text[k]!, R + 19, y[k]! - size[k]!.h / 2, "start", { halo: true });
        shown.named.push({
          name,
          x,
          y: U(all.filter((m) => m.row <= k && Math.abs(f.along(m) - end) < 0.004).reduce((a, m) => a + m.v!, 0)),
          by: "mark",
        });
      });
    },
  };
}
type Box5 = { L: number; R: number; top: number; F: number; A: (a: number) => number; U: Scale };

/** The names in the order the lines stand in, in whichever corner is emptiest. */
function orderKey(
  s: Scene,
  g: Graph,
  tags: readonly { r: number; m: One; p: At; text: Line[] }[],
  o: { L: number; R: number; top: number; F: number },
  shown: Shown,
): void {
  const by = [...tags].sort((a, b) => a.p.y - b.p.y),
    lines = by.flatMap((t) => t.text),
    size = s.size(lines);
  s.write("groups", lines, o.R + 14, Math.max(o.top, Math.min(o.F - size.h, (o.top + o.F) / 2 - size.h / 2)), "start");
  for (const t of by) {
    shown.named.push({ name: names(g)[t.r]!, x: o.L + t.p.x * (o.R - o.L), y: o.top + t.p.y * (o.F - o.top), by: "order" });
  }
}
