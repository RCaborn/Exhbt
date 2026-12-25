import { answers, cap, fine, fitRows, inside, list, low, number, plural, r1, say, set, titleOf, under, word } from "./kit";
import { LOSS } from "./ground";
import { coastOf } from "./coast";
import type { Line } from "@/components/graphs/draw/scene";
import type { Form, Graph, Mark, Scene, Shade, Vouched } from "./types";

/**
 * A map of squares: each place one square of the same size, set out like its map. What was measured there stands in the square as fine marks: dots that can be
 * counted where twice the value is twice the dots, lines from a stated foot where every value is nearly as large as the next, and one dot, larger for more, where the
 * whole world has to fit a phone. The places the finding is about are dark, with one line round them all as a border has on a map.
 */
export type Sq = {
  i: number;
  name: string;
  short: string;
  x: number;
  y: number;
  group: string;
  v: number | null;
  n: number | null;
  people: number | null;
  /** "left out", or "no figure". */ gone: string;
};
/** A graph's cells never change once it is made, so what is worked out from them is worked out once. */
function once<T>(f: (g: Graph) => T): (g: Graph) => T {
  const had = new WeakMap<Graph, { at: T }>();
  return (g) => {
    const h = had.get(g) ?? { at: f(g) };
    had.set(g, h);
    return h.at;
  };
}

/** For every how many people. A map made of counts and people has no value of its own, so it is always one of these. */
export const per = (g: Graph): number => Math.max(0, set(g, "per", 0)) || (g.col("v") ? 0 : 100_000);
/** Every square, with its value worked out from its own cells: a count over the people who live there, or the number as it is. */
export const squares = once((g: Graph): Sq[] => {
  const [X, Y, V, N, P] = ["x", "y", "v", "n", "people"].map((c) => (g.col(c) ? g.val(c) : [])) as (number | null)[][],
    k = per(g);
  return Array.from({ length: g.n }, (_, i) => {
    const n = N![i] ?? null,
      people = P![i] ?? null,
      gone = word(g, "gone", i),
      raw = k ? (n === null || !people ? null : (n / people) * k) : (V![i] ?? null);
    return {
      i,
      name: word(g, "name", i),
      short: word(g, "short", i) || word(g, "name", i),
      x: X![i]!,
      y: Y![i]!,
      group: word(g, "group", i),
      v: gone ? null : raw,
      n,
      people,
      gone,
    };
  });
});
type Known = Sq & { v: number };
export const known = once((g: Graph): Known[] => squares(g).filter((q): q is Known => q.v !== null));
/** Decimals the numbers are printed with. */
export const dpOf = once((g: Graph): number => {
  const vs = known(g).map((q) => Math.abs(q.v)),
    big = Math.max(...vs),
    own = per(g) ? 1 : (g.col("v")?.dp ?? 0);
  return big >= 1000 || (per(g) && big >= 100) ? 0 : Math.min(own, big < 1 ? 2 : big >= 100 ? 1 : 2);
});
export const unitOf = (g: Graph): string | undefined => (per(g) ? undefined : g.col("v")?.unit);
export const told = (g: Graph, v: number): string => say(v, dpOf(g), unitOf(g));
/** What several places come to together: the count over all their people, or the middle of the places' own numbers where there is nothing to add. */
export function together(g: Graph, q: readonly Known[]): number {
  const k = per(g);
  return !q.length ? 0 : k ? (q.reduce((a, s) => a + s.n!, 0) / q.reduce((a, s) => a + s.people!, 0)) * k : q.reduce((a, s) => a + s.v, 0) / q.length;
}
export const groupsOf = once((g: Graph): string[] => [
  ...new Set(
    known(g)
      .map((q) => q.group)
      .filter(Boolean),
  ),
]);
/** The rows of the places the title names, or those the answer picked out where it names none. Read off the words themselves: "North East" is no name for Northumberland. */
export const named = once((g: Graph): number[] => {
  const t = ` ${plain(titleOf(g))} `,
    K = known(g),
    says = (q: Sq) => t.includes(` ${plain(q.name)} `) || (q.short.length > 3 && !/\.$/.test(q.short) && t.includes(` ${plain(q.short)} `)),
    own = K.filter((q) => says(q) && !K.some((o) => o !== q && says(o) && plain(o.name).includes(plain(q.name))));
  return (own.length ? own : K.filter((q) => set(g, "picked", [] as string[]).includes(q.name))).slice(0, 3).map((q) => q.i);
});
const plain = (t: string) =>
  t
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\d]+/gu, " ")
    .trim();
/** The groups the title is about. */
export const lead = (g: Graph): string[] => set(g, "about", [] as string[]).filter((n) => groupsOf(g).includes(n));

/* ---------------- how a square is filled ---------------- */

export type Fill =
  | { how: "dots"; step: number; /** The most dots in any square. */ most: number }
  | { how: "lines"; /** Where each fifth of the places ends. */ ends: number[] }
  | { how: "size"; from: number; most: number };
const PHONE = 340,
  wide = (g: Graph) => Math.max(1, Math.min(60, set(g, "w", 8))),
  tall = (g: Graph) => Math.max(1, Math.min(60, set(g, "h", 8)));
const gapAt = (cell: number) => (cell >= 60 ? 7 : cell >= 34 ? 4 : cell >= 22 ? 3 : 2);
/** How wide and how tall a square is where the map has so much room. */
function cellAt(g: Graph, w: number, h: number, phone: boolean): { cw: number; ch: number; gap: number } {
  const W = wide(g),
    H = tall(g),
    gap = gapAt(w / W),
    cw = Math.min((w - gap * (W - 1)) / W, phone ? 62 : 98),
    ch = Math.min(cw * (cw >= 70 ? 0.86 : cw >= 58 ? 1 : cw >= 30 ? 1.12 : 1), (h - gap * (H - 1)) / H);
  return { cw: Math.min(cw, ch * 1.24), ch, gap };
}
const NICE = [1, 2, 5];
/** The same for every width, since one line of words tells them all what a mark is: it is settled by the phone, which has the least room. */
export const fillOf = once((g: Graph): Fill => {
  const vs = known(g).map((q) => q.v),
    lo = Math.min(...vs),
    hi = Math.max(...vs),
    { cw, ch } = cellAt(g, PHONE, 620, true);
  if (cw < 15) return { how: "size", from: lo > 0 && hi < lo * 1.8 ? lo - (hi - lo) * 0.08 : 0, most: hi };
  if (lo < 0 || hi < lo * 1.6) {
    const by = [...vs].sort((a, b) => a - b);
    return { how: "lines", ends: [1, 2, 3, 4].map((k) => by[Math.min(by.length - 1, Math.ceil((k * by.length) / 5) - 1)]!) };
  }
  const across = Math.max(3, Math.min(7, Math.round((cw - 5) / 4.7))),
    down = Math.max(3, Math.min(6, Math.floor((ch - 5) / 4.7))),
    room = across * down,
    whole = !per(g) && (g.col("v")?.dp ?? 0) === 0;
  let step = 1;
  for (let e = -4; e < 12; e++) {
    const s = NICE.map((k) => k * 10 ** e).find((k) => Math.round(hi / k) <= room && ((!whole && (!per(g) || hi < 6)) || k >= 1));
    if (s) {
      step = s;
      break;
    }
  }
  return { how: "dots", step, most: Math.max(6, Math.round(hi / step)) };
});
const count = (f: Fill & { how: "dots" | "lines" }, v: number) =>
  f.how === "dots" ? Math.max(0, Math.round(v / f.step)) : 1 + f.ends.filter((e) => v > e).length;

/** The marks of one square, over its foot. */
function fillSquare(
  f: Fill,
  q: Known,
  hi: number,
  b: { x: number; y: number; w: number; h: number },
  head: number,
  into: { dots: [number, number][]; lines: string[]; sized: [number, number, number][] },
): void {
  const pad = padOf(b.w);
  if (f.how === "size") {
    const k = f.from ? 0.28 + 0.72 * ((q.v - f.from) / Math.max(1e-9, hi - f.from)) : Math.sqrt(Math.max(0, q.v) / hi);
    into.sized.push([b.x + b.w / 2, b.y + b.h / 2, Math.max(0.8, (Math.min(b.w, b.h) / 2 - 0.4) * k)]);
    return;
  }
  if (f.how === "lines") {
    const n = count(f, q.v),
      step = Math.min(7, (b.h - pad * 2 - head) / 4.6);
    let d = "";
    for (let k = 0; k < n; k++) d += `M${r1(b.x + pad)} ${r1(b.y + b.h - pad - k * step - 0.5)}H${r1(b.x + b.w - pad)}`;
    into.lines.push(d);
    return;
  }
  const { across, step } = laid(f, b, head),
    r = step * 0.37;
  for (let k = 0, n = count(f, q.v); k < n; k++)
    into.dots.push([b.x + pad + r + (k % across) * step, b.y + b.h - pad - r - Math.floor(k / across) * step]);
}
const padOf = (w: number) => (w >= 58 ? 9 : w >= 30 ? 4.5 : 2.6);
/** Dots as large as the fullest square has room for, in rows of five or ten where that costs little, since those can be counted at a glance. */
function laid(f: Fill & { how: "dots" }, b: { w: number; h: number }, head: number): { across: number; step: number } {
  const pad = padOf(b.w),
    at = (n: number) => Math.min(13, (b.w - pad * 2) / (n - 0.26), (b.h - pad * 2 - head) / (Math.ceil(f.most / n) - 0.26)),
    best = Array.from({ length: Math.min(24, f.most) }, (_, k) => k + 1).reduce((a, n) => (at(n) > at(a) + 0.01 ? n : a), 1),
    fair = [5, 10].find((n) => n <= f.most && at(n) >= at(best) * 0.7) ?? best;
  return { across: fair, step: at(fair) };
}

/* ---------------- the finding's own numbers ---------------- */

type Item = { big: string; text: string; shade: "strong" | "soft" | "ring" };
/** What stands beside the map in large figures: what the groups the title compares come to, or the place it names and the one at the other end. */
export const finding = once((g: Graph): { over: string; items: Item[]; places: number[] } => {
  const K = known(g),
    G = groupsOf(g),
    L = lead(g),
    hot = named(g),
    over = `${L.length && !per(g) && !/\b(?:average|mean|median)\b/i.test(measured(g)) ? `Average ${low(measured(g))}` : cap(measured(g))}${set(g, "when", "") ? `, ${set(g, "when", "")}` : ""}`,
    picked = K.filter((q) => hot.includes(q.i));
  if (L.length) {
    const rest = G.filter((n) => !L.includes(n)),
      of = (n: string) => K.filter((q) => q.group === n),
      items: Item[] = L.slice(0, 2).map((n) => ({ big: told(g, together(g, of(n))), text: inside(n), shade: "strong" }));
    if (rest.length === 1) items.push({ big: told(g, together(g, of(rest[0]!))), text: inside(rest[0]!), shade: "soft" });
    else if (rest.length && L.length < 2)
      items.push({
        big: told(
          g,
          together(
            g,
            K.filter((q) => q.group && !L.includes(q.group)),
          ),
        ),
        text: "everywhere else",
        shade: "soft",
      });
    // A place the title or the answer picks out inside it all: a square of its own, and its number with the rest.
    if (items.length < 3 && picked.length) items.push({ big: told(g, picked[0]!.v), text: picked[0]!.name, shade: "ring" });
    return { over, items, places: picked.slice(0, 1).map((q) => q.i) };
  }
  const n = few(g),
    share = n ? shareOf(g, n) : null;
  if (n) {
    const T = topOnes(g, n);
    return {
      over,
      items: [
        {
          big: share === null ? told(g, together(g, T)) : `${number(share, 0)}%`,
          text: share === null ? `average of the ringed ${many1(g)}` : `in the ringed ${many1(g)}`,
          shade: "strong",
        },
        { big: told(g, T[0]!.v), text: T[0]!.name, shade: "strong" },
      ],
      places: T.map((q) => q.i),
    };
  }
  const by = [...K].sort((a, b) => b.v - a.v),
    top = by[0]!,
    foot = by.at(-1)!,
    one = picked.length ? picked.slice(0, 2) : [lowEnd(g, titleOf(g)) ? foot : top],
    items: Item[] = one.map((q) => ({ big: told(g, q.v), text: q.name, shade: "strong" })),
    other = one.length > 1 ? null : one[0]!.i === top.i ? foot : top;
  if (other) items.push({ big: told(g, other.v), text: other.name, shade: "soft" });
  return { over, items, places: [...one, ...(other ? [other] : [])].map((q) => q.i) };
});
/** "Three boroughs", "a handful of boroughs": how many places a title that names none of them speaks of, all at the top. */
export const few = once((g: Graph): number => {
  const t = titleOf(g).toLowerCase(),
    m = new RegExp(
      `\\b(two|three|four|five|six|seven|eight|nine|ten|\\d{1,2}|(?:a )?few|(?:a )?handful of)\\s+(?:[a-z-]+\\s+)?(?:${many1(g)}|places|areas)\\b`,
    ).exec(t)?.[1];
  if (!m || lead(g).length || named(g).length || fewest(t)) return 0;
  const n = /few/.test(m)
    ? 3
    : /handful/.test(m)
      ? 5
      : Number(m) || ["two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"].indexOf(m) + 2;
  return n < known(g).length / 2 ? n : 0;
});
const topOnes = (g: Graph, n: number): Known[] => [...known(g)].sort((a, b) => b.v - a.v).slice(0, n);
/** The share of everything counted that is in the so many places with the most. Null where the numbers don't add up to anything. */
const shareOf = (g: Graph, n: number): number | null => {
  const k = per(g);
  if (!k && !set(g, "adds", false)) return null;
  const of = (q: Known) => (k ? q.n! : q.v),
    all = known(g).reduce((a, q) => a + of(q), 0);
  return all ? (topOnes(g, n).reduce((a, q) => a + of(q), 0) / all) * 100 : null;
};
/** "Shrank the most" is the lowest number, where there are numbers under nought. */
export const lowEnd = (g: Graph, t: string): boolean => fewest(t) || (known(g).some((q) => q.v < 0) && LOSS.test(t));
export const fewest = (t: string): boolean =>
  /\b(?:fewest|lowest|least|smallest|worst off|shortest|bottom)\b/i.test(t) && !/\b(?:most|highest|largest|top|longest)\b/i.test(t);
/** "Fountains mapped" is fountains, once it is said of so many people. */
const thing = (g: Graph): string => {
  const n = g.name(per(g) ? "n" : "v"),
    m =
      /^(?:number of |no\.? of |total )?([a-z][a-z -]*s) (?:mapped|counted|recorded|reported|found|seen|open|built|registered)$|^(?:number of |no\.? of |total )([a-z][a-z -]*s)$/i.exec(
        n,
      );
  return m ? cap(m[1] ?? m[2]!) : n;
};
/** "Fountains for every 100,000 people": what a square's number is. */
export const measured = (g: Graph): string => {
  const k = per(g),
    n = thing(g);
  return k ? `${n} for every ${k === 1 ? "person" : `${number(k)} people`}` : n;
};
/** Which squares are dark: the groups the title is about, or the places it names, or the one at the end it speaks of. */
export const darkOnes = once((g: Graph): Set<number> => {
  const L = lead(g);
  return new Set(
    L.length
      ? known(g)
          .filter((q) => L.includes(q.group))
          .map((q) => q.i)
      : finding(g).places.slice(0, few(g) || Math.max(1, named(g).length)),
  );
});

/* ---------------- drawing ---------------- */

type Plan = { x: number; y: number; cw: number; ch: number; gap: number };
const box = (p: Plan, q: Sq) => ({ x: p.x + q.x * (p.cw + p.gap), y: p.y + q.y * (p.ch + p.gap), w: p.cw, h: p.ch });
/** The line round a set of squares, in the middle of the gaps between them, so that what lies together has one border. */
function border(p: Plan, Q: readonly Sq[]): string {
  const on = new Set(Q.map((q) => `${q.x},${q.y}`)),
    X = (k: number) => r1(p.x + k * (p.cw + p.gap) - p.gap / 2),
    Y = (k: number) => r1(p.y + k * (p.ch + p.gap) - p.gap / 2),
    has = (x: number, y: number) => on.has(`${x},${y}`);
  // Edges side by side are joined into one stretch, so that the line has no breaks where two squares meet.
  let d = "";
  const xs = Q.map((q) => q.x),
    ys = Q.map((q) => q.y);
  if (!Q.length) return d;
  for (let y = Math.min(...ys); y <= Math.max(...ys) + 1; y++)
    for (let x = Math.min(...xs), from = -1; x <= Math.max(...xs) + 1; x++) {
      const edge = has(x, y) !== has(x, y - 1);
      if (edge && from < 0) from = x;
      if (!edge && from >= 0) {
        d += `M${X(from)} ${Y(y)}H${X(x)}`;
        from = -1;
      }
    }
  for (let x = Math.min(...xs); x <= Math.max(...xs) + 1; x++)
    for (let y = Math.min(...ys), from = -1; y <= Math.max(...ys) + 1; y++) {
      const edge = has(x, y) !== has(x - 1, y);
      if (edge && from < 0) from = y;
      if (!edge && from >= 0) {
        d += `M${X(x)} ${Y(from)}V${Y(y)}`;
        from = -1;
      }
    }
  return d;
}
/** The squares, their marks and the dark ones' border. Gives back where each can be pressed. */
function paint(s: Scene, g: Graph, p: Plan, bare: boolean): Mark[] {
  const z = bare ? 0 : nameSize(s, g, p),
    head = z ? z + 6 : 0;
  const Q = squares(g),
    K = known(g),
    f = fillOf(g),
    hot = darkOnes(g),
    L = lead(g),
    hi = Math.max(...K.map((q) => q.v)),
    ring = named(g),
    rx = p.cw >= 58 ? 7 : p.cw >= 30 ? 4 : 2;
  for (const q of Q) {
    const b = box(p, q);
    s.add("ground", `<rect class="gx-l gx-grid gx-under" x="${r1(b.x)}" y="${r1(b.y)}" width="${r1(b.w)}" height="${r1(b.h)}" rx="${rx}"/>`);
    if (q.gone)
      fine(
        s,
        "ground",
        "quiet",
        q.gone === "left out"
          ? `M${r1(b.x + b.w * 0.2)} ${r1(b.y + b.h * 0.86)}L${r1(b.x + b.w * 0.8)} ${r1(b.y + b.h * (p.cw >= 58 ? 0.42 : 0.14))}`
          : "",
        1,
      );
  }
  for (const shade of ["soft", "strong"] as const) {
    const into = { dots: [] as [number, number][], lines: [] as string[], sized: [] as [number, number, number][] },
      layer = shade === "strong" ? ("finding" as const) : ("marks" as const),
      first = K.find(() => true)!;
    for (const q of K) if (hot.has(q.i) === (shade === "strong")) fillSquare(f, q, hi, box(p, q), head, into);
    if (into.dots.length && f.how === "dots") {
      s.marks(layer, shade, into.dots, laid(f, box(p, first), head).step * 0.37);
    }
    if (into.lines.length) fine(s, layer, shade, into.lines.join(""), p.cw >= 58 ? 2 : 1.4);
    const steps = new Map<number, [number, number][]>();
    for (const [x, y, r] of into.sized) {
      const k = Math.round(r * 2) / 2 || 0.8;
      steps.set(k, [...(steps.get(k) ?? []), [x, y]]);
    }
    for (const [r, at] of steps) s.marks(layer, shade, at, r);
  }
  // One border round the group the title is about; a square of its own round each place it names.
  if (L.length)
    s.line(
      "finding",
      border(
        p,
        Q.filter((q) => L.includes(q.group)),
      ),
      "gx-run gx-s-strong",
    );
  if (!bare || !L.length)
    for (const q of K.filter((k) => (L.length ? ring.slice(0, 1).includes(k.i) : hot.has(k.i)))) {
      const b = box(p, q),
        e = p.gap >= 6 ? 1 : 0.5;
      s.add(
        "finding",
        `<rect class="gx-ring" x="${r1(b.x - e)}" y="${r1(b.y - e)}" width="${r1(b.w + 2 * e)}" height="${r1(b.h + 2 * e)}" rx="${rx + e}"/>`,
      );
    }
  return K.map((q) => {
    const b = box(p, q);
    return { x: b.x + b.w / 2, y: b.y + b.h * (p.cw >= 58 ? 0.72 : 0.5), k: q.i, shade: hot.has(q.i) ? ("strong" as const) : ("soft" as const) };
  });
}
/** The names in the squares, all of one size: whole, or short, or none when they would be too small to read. */
const boldly = (g: Graph, q: Sq) => named(g)[0] === q.i || (darkOnes(g).has(q.i) && !lead(g).length);
const nameOf = (s: Scene, g: Graph, p: Plan, q: Sq) =>
  set(g, "coded", false) ? q.short : s.m(q.name, 13, boldly(g, q) ? "b" : "r") <= p.cw - 14 ? q.name : q.short;
function nameSize(s: Scene, g: Graph, p: Plan): number {
  if (p.cw < 44) return 0;
  const z = Math.floor(Math.min(13, ...squares(g).map((q) => (13 * (p.cw - 14)) / s.m(nameOf(s, g, p, q), 13, boldly(g, q) ? "b" : "r"))) * 2) / 2;
  return z < 9.5 ? 0 : z;
}
function names(s: Scene, g: Graph, p: Plan): void {
  const z = nameSize(s, g, p),
    hot = darkOnes(g);
  if (z)
    for (const q of squares(g)) {
      const b = box(p, q),
        on = hot.has(q.i);
      s.write(
        on ? "finding" : "groups",
        [{ text: nameOf(s, g, p, q), size: z, tick: true, weight: boldly(g, q) ? "b" : "r", ...(on ? {} : { tone: "muted" as const }) }],
        b.x + 7,
        b.y + 5,
        "start",
      );
    }
}

export function drawSquares(s: Scene, form: Form, g: Graph): void {
  const F = finding(g),
    z = s.tag,
    big = s.phone ? 21 : 25,
    W = wide(g),
    H = tall(g),
    most = s.phone ? s.w - 4 : Math.min(s.w, 330),
    over: Line[] = fitRows(s, F.over, most, "r", 3).map((text) => ({ text }));
  const roomy =
    F.items.reduce((a, it) => a + Math.max(s.m(it.text, z, "b"), s.m(it.big, big, "f")) + 26, F.items.some((it) => it.shade === "ring") ? 19 : 0) -
      26 <=
    most;
  const lines = F.items.map((it): Line[] => {
    const strong = it.shade !== "soft";
    return [
      { text: it.big, size: big, weight: "f", ...(strong ? {} : { tone: "muted" as const }) },
      ...fitRows(s, it.text, roomy ? most : Math.max(76, (most - 26 * (F.items.length - 1)) / F.items.length), strong ? "b" : "r", 3).map((text) => ({
        text,
        weight: strong ? ("b" as const) : ("r" as const),
        ...(strong ? {} : { tone: "muted" as const }),
      })),
    ];
  });
  const itemW = lines.map((l) => s.size(l).w),
    rowW = itemW.reduce((a, b) => a + b, 0) + 26 * (F.items.length - 1) + (F.items.some((it) => it.shade === "ring") ? 19 : 0),
    overH = s.size(over).h,
    blockW = Math.max(rowW, s.size(over).w),
    blockH = overH + 6 + Math.max(...lines.map((l) => s.size(l).h));
  const c = cellAt(g, s.w, s.phone ? 600 : 640, s.phone),
    mapW = W * (c.cw + c.gap) - c.gap,
    mapH = H * (c.ch + c.gap) - c.gap,
    Q = squares(g),
    taken = new Set(Q.map((q) => `${q.x},${q.y}`));
  // The numbers stand in the sea: at the foot of the map, right or left, where no square is, or beside a narrow map, or else under it.
  const cols = Math.ceil((blockW + 14 + c.gap) / (c.cw + c.gap)),
    rows = Math.ceil((blockH + 8) / (c.ch + c.gap)),
    side = !s.phone && s.w - mapW > blockW + 40,
    free = (x: number, y: number, n: number, m: number) => {
      for (let i = x; i < x + n; i++) for (let j = y; j < Math.min(H, y + m); j++) if (taken.has(`${i},${j}`)) return false;
      return true;
    };
  let at: { x: number; y: number } | null = null;
  const px = side || inNI(g) ? 0 : Math.max(0, (s.w - mapW) / 2),
    p: Plan = { x: px + 2, y: 2, cw: c.cw - 4 / W, ch: c.ch, gap: c.gap };
  if (side) at = { x: mapW + 36, y: 2 };
  else {
    const spots: [number, number][] = [];
    for (let y = H - 1; y >= 0; y--)
      for (const x of [W - cols, 0, ...Array.from({ length: Math.max(0, W - cols) }, (_, k) => W - cols - 1 - k)])
        if (x >= 0 && x + cols <= W && (y + rows <= H || y >= H - 1) && free(x, y, cols, rows)) spots.push([x, y]);
    const best = spots.sort((a, b) => Math.abs(a[1] + rows - H) - Math.abs(b[1] + rows - H))[0];
    if (best) at = { x: px + best[0] * (c.cw + c.gap) + (best[0] ? 14 : 0), y: 2 + best[1] * (c.ch + c.gap) + 6 };
  }
  const marks = paint(s, g, p, false);
  names(s, g, p);
  const top = at?.y ?? mapH + 18,
    left = at?.x ?? 0;
  s.write("finding", over, left, top, "start");
  let x = left;
  F.items.forEach((it, k) => {
    const at1 = top + overH + 6;
    const own = it.shade === "ring" ? 19 : 0;
    if (own) s.add("finding", `<rect class="gx-ring" x="${r1(x + 1)}" y="${r1(at1 + big * 0.4)}" width="13" height="13" rx="3"/>`);
    s.write("finding", lines[k]!, x + own, at1, "start");
    x += itemW[k]! + own + 26;
  });
  // Eleven squares have the shape of nothing in particular, so a small outline shows which corner of these islands they are.
  if (inNI(g)) {
    const isle = s.w - mapW - 16,
      y0 = isle >= 62 ? (side ? top + blockH + 28 : 2) : 3 * (c.ch + c.gap) + 4,
      w = isle >= 62 ? Math.min(isle, 118) : Math.min(72, (top - y0 + 4) / 1.24);
    if (w >= 44) {
      isles(s, s.w - w, y0, w);
      s.h = Math.max(s.h, y0 + w * 1.24 + 4);
    }
  }
  s.h = Math.max(s.h, mapH + 6, top + blockH + 4);
  gaps(g).forEach((t) => under(s, t));
  answers(s, form, g, marks, [...darkOnes(g)]);
}
const inNI = (g: Graph) => set<string>(g, "of", "") === "Northern Ireland";
/** Great Britain and Ireland in a corner, with Northern Ireland filled in. */
function isles(s: Scene, x: number, y: number, w: number): void {
  const k = w / 7.4,
    at = ([a, b]: readonly [number, number]) => `${r1(x + (a + 10.6) * 0.574 * k)} ${r1(y + (59 - b) * k)}`,
    draw1 = (l: readonly (readonly [number, number])[]) => {
      let d = "",
        last = "";
      l.forEach((q, i) => {
        const p = at(q);
        if (p === last) return;
        d += `${i ? "L" : "M"}${p}`;
        last = p;
      });
      return d;
    },
    whole = coastOf("isles")
      .lines.filter((l) => l[0]![1] < 58.7 && l.length > 22)
      .map((l) => l.filter((_, i) => i % 3 === 0 || i === l.length - 1));
  fine(s, "ground", "quiet", whole.map(draw1).join(""), 1);
  s.add("finding", `<path class="gx-fill gx-strong" d="${draw1(coastOf("ni").lines[0]!)}z"/>`);
  s.room.hold({ x, y, w, h: w * 1.24 }, "mark");
}
export function tileSquares(s: Scene, form: Form, g: Graph): void {
  const H = s.tall ?? s.w * 0.75,
    W = wide(g),
    n = tall(g),
    gap = 2,
    cell = Math.min((s.w - 4 - gap * (W - 1)) / W, (H - 4 - gap * (n - 1)) / n),
    cw = Math.min((s.w - 4 - gap * (W - 1)) / W, cell * 1.25),
    w = W * (cw + gap) - gap,
    h = n * (cell + gap) - gap;
  s.h = H;
  answers(s, form, g, paint(s, g, { x: (s.w - w) / 2, y: (H - h) / 2, cw, ch: cell, gap }, true), [...darkOnes(g)]);
}
/** Under a tile: two parts of the map with what each came to, or the darkest place with its own number. */
export function keySquares(g: Graph): ReturnType<NonNullable<Form["key"]>> {
  const D = darkOnes(g),
    K = known(g),
    G = [...new Set(K.map((q) => q.group).filter(Boolean))],
    said = (v: number, dp: number) => say(v, Math.min(dp, 1), unitOf(g)),
    of = (n: string) => K.filter((q) => q.group === n);
  if (G.length === 2) {
    const F = factsSquares(g),
      both = G.map((n) => ({ n, v: F.find((f) => f.key === `group:${n}`), dark: of(n).every((q) => D.has(q.i)) && D.size === of(n).length }));
    if (both.every((b) => b.v))
      return both
        .sort((a, b) => b.v!.value - a.v!.value)
        .map((b, _, L) => ({
          ...(L.some((q) => q.dark) ? { shade: b.dark ? ("strong" as const) : ("soft" as const) } : {}),
          name: b.n,
          text: said(b.v!.value, b.v!.dp),
        }));
  }
  return K.filter((q) => D.has(q.i))
    .slice(0, D.size > 2 ? 0 : 2)
    .map((q) => ({ shade: "strong" as const, name: q.name, text: told(g, q.v!) }));
}
/** "The City of London" in a sentence. */
export const the = (n: string) =>
  /^(?:City of London|District of|Isles? of (?!Anglesey)|Vale of|United |Netherlands|Philippines|Bahamas|Maldives|Gambia|Marshall|Solomon|Comoros|Seychelles|Scottish Borders|Western Isles|(?:Central African|Czech|Dominican) Republic|North |South |East |West |Vatican)/.test(
    n,
  ) && !/^(?:North|South|East|West) (?!East$|West$|Midlands$)/.test(n)
    ? `the ${n}`
    : n;
/** What the map leaves out, said in view. */
export function gaps(g: Graph): string[] {
  const Q = squares(g),
    out = Q.filter((q) => q.gone === "left out").map((q) => q.name),
    none = Q.filter((q) => q.gone === "no figure").map((q) => q.name),
    many = String(g.r.names.rows ?? "places");
  return [
    ...(out.length ? [out.length > 3 ? `Without ${number(out.length)} ${many}, named in the table.` : `Without ${list(out.map(the))}.`] : []),
    ...(none.length
      ? [
          none.length === 1 || (none.length < 4 && list(none).length < 24)
            ? `No figure for ${list(none.map(the))}.`
            : `${number(none.length)} empty ${many} have no figure.`,
        ]
      : []),
  ];
}

/* ---------------- in words ---------------- */

const one1 = (g: Graph) => String(g.r.names.row ?? "place"),
  many1 = (g: Graph) => String(g.r.names.rows ?? "places");
/** "One dot is one fountain" where the measure is a plain plural, and otherwise the number a dot stands for. */
export function countSquares(g: Graph, brief: boolean): string {
  const f = fillOf(g),
    k = per(g),
    n = thing(g),
    plain1 =
      /^[a-z][a-z -]*[^s]s$|^[a-z]+[^s]s (?:with|in|on|at|built|per|who|that) /i.test(n) &&
      !unitOf(g) &&
      !(f.how === "dots" && f.step === 1 && / /.test(n) && !/s$/.test(n)),
    every = k ? (k === 1 ? " a person" : ` ${brief ? "per" : "for every"} ${number(k)} people`) : "",
    land = set<string>(g, "of", ""),
    whereto = !land || /^the world$/.test(land) || titleOf(g).toLowerCase().includes(land.replace(/^the /, "").toLowerCase()) ? "" : ` in ${land}`,
    each = brief ? `Squares are ${many1(g)}${whereto}.` : `Each square is ${/^[aeiou]/i.test(one1(g)) ? "an" : "a"} ${one1(g)}${whereto}.`;
  if (f.how === "size") return brief ? `${each} Larger dots are higher figures.` : `${each} A larger dot is ${more(g)}.`;
  if (f.how === "lines")
    return brief
      ? "One line is the lowest fifth, five the highest."
      : `${each} One line is the lowest fifth for ${low(measured(g))}, five the highest.`;
  const dot = plain1 ? (f.step === 1 ? `one ${singular(low(n))}` : `${number(f.step, dps(f.step))} ${low(n)}`) : say(f.step, dps(f.step), unitOf(g));
  return `${each} ${brief ? "A" : "One"} dot ${plain1 || unitOf(g) ? "is" : "stands for"} ${dot}${every}${k > 1 && !brief ? " who live there" : ""}.`;
}
const dps = (v: number) => (v >= 1 ? 0 : Math.ceil(-Math.log10(v))),
  singular = (t: string) => {
    const w = t
      .replace(/ies$/, "y")
      .replace(/(?<=ch|sh|x|ss)es$/, "")
      .replace(/s$/, "");
    return plural(w, 2) === t ? w : t.replace(/s$/, "");
  };
/** Code's own title about the place at one end: what it had most of, with its number. */
export function ownSquares(g: Graph): string {
  const by = [...known(g)].sort((a, b) => b.v - a.v),
    top = by[0]!,
    L = lead(g),
    n = thing(g),
    k = per(g),
    things = /[^s]s$/i.test(n) && (k || set(g, "adds", false));
  if (L.length === 1) {
    const rest = known(g).filter((q) => q.group && q.group !== L[0]),
      a = together(
        g,
        known(g).filter((q) => q.group === L[0]),
      );
    if (rest.length) return `${L[0]} came to ${told(g, a)}, against ${told(g, together(g, rest))} elsewhere`;
  }
  const long = /\d/.test(n)
    ? `${top.name} was highest, at ${told(g, top.v)}`
    : things
      ? `${top.name} had the most ${low(n)}, ${told(g, top.v)}${k ? ` per ${k === 1 ? "person" : `${number(k)} people`}` : ""}`
      : `${top.name} had the highest ${low(n)}, ${told(g, top.v)}`;
  return long.split(/\s+/).length <= 12 ? long : `${top.name} was highest, at ${told(g, top.v)}`;
}
const more = (g: Graph): string => {
  const m = low(measured(g));
  return /^(?:number of |rate|share|percentage|average|median|mean)/.test(m) || !/s(?: |$)/.test(m)
    ? `a higher ${m.replace(/^the /, "")}`
    : `more ${m}`;
};
export function factsSquares(g: Graph): Vouched[] {
  const K = known(g),
    dp = Math.max(dpOf(g), per(g) ? 2 : (g.col("v")?.dp ?? 0)),
    unit = unitOf(g),
    k = per(g),
    L = lead(g),
    G = [...L, ...groupsOf(g).filter((n) => !L.includes(n))],
    what = low(measured(g)),
    hot = darkOnes(g),
    by = [...K].sort((a, b) => b.v - a.v),
    order = [...K.filter((q) => hot.has(q.i)), ...by.filter((q) => !hot.has(q.i))],
    many = many1(g),
    out: Vouched[] = [];
  const come = new Map(
    G.map((n) => [
      n,
      together(
        g,
        K.filter((q) => q.group === n),
      ),
    ]),
  );
  if (G.length < 13) for (const n of G) out.push({ key: `group:${n}`, value: come.get(n)!, dp, unit, says: `${what} ${n}${k ? "" : " average"}` });
  if (L.length === 1 && G.length > 2)
    out.push({
      key: "rest",
      value: together(
        g,
        K.filter((q) => q.group && q.group !== L[0]),
      ),
      dp,
      unit,
      says: `${what} everywhere else, the rest, elsewhere`,
    });
  if (G.length > 1 && G.length < 13)
    for (const a of L.length ? L : G)
      for (const b of G)
        if (a !== b && come.get(b)! > 0 && come.get(a)! > 0) {
          const x = come.get(a)! / come.get(b)!;
          out.push(
            { key: `times:${a}/${b}`, value: x, dp: 2, says: `times as many as ${a} ${b}` },
            {
              key: `more:${a}/${b}`,
              value: Math.abs(come.get(a)! - come.get(b)!),
              dp,
              unit,
              says: `${x > 1 ? "more higher above" : "fewer lower below"} than gap difference ${a} ${b}`,
            },
            {
              key: `percent:${a}/${b}`,
              value: Math.abs(x - 1) * 100,
              dp: 0,
              unit: "%",
              says: `${x > 1 ? "more higher" : "fewer lower less"} than ${a} ${b}`,
            },
          );
        }
  order.forEach((q) =>
    out.push({
      key: `at:${q.name}`,
      value: q.v,
      dp,
      unit,
      says: `${what} ${q.name}${q.v === by[0]!.v ? " most highest top" : q.v === by.at(-1)!.v ? " fewest lowest least" : ""}`,
    }),
  );
  if (shareOf(g, 1) !== null)
    for (let n = 2; n <= Math.min(10, K.length / 2); n++)
      out.push({ key: `top:${n}`, value: shareOf(g, n)!, dp: 0, unit: "%", says: `of all in the ${n} ${many} with the most together` });
  for (const q of K)
    if (q.v < 0)
      out.push({
        key: `fall:${q.name}`,
        value: -q.v,
        dp,
        unit,
        says: `${what} ${q.name} shrank fell lost dropped by${q.i === by.at(-1)!.i ? " most" : ""}`,
      });
  if (by.length > 1 && by.at(-1)!.v > 0)
    out.push({
      key: "span",
      value: by[0]!.v / by.at(-1)!.v,
      dp: 1,
      says: `times as many most fewest highest lowest ${by[0]!.name} ${by.at(-1)!.name}`,
    });
  if (k)
    order.forEach((q) =>
      out.push(
        { key: `n:${q.name}`, value: q.n!, dp: 0, says: `${low(g.name("n"))} counted in ${q.name}` },
        { key: `people:${q.name}`, value: q.people!, dp: 0, says: `people residents population live in ${q.name}` },
      ),
    );
  if (k || set(g, "adds", false))
    out.push({
      key: "sum",
      value: squares(g).reduce((a, q) => a + (k ? (q.v === null ? 0 : q.n!) : (q.v ?? 0)), 0),
      dp: k ? 0 : dp,
      unit,
      says: `${low(g.name(k ? "n" : "v"))} in all altogether total`,
    });
  const all = together(g, K);
  out.push(
    { key: "all", value: all, dp, unit, says: `${what} average overall whole ${set(g, "of", "")}` },
    { key: "over", value: K.filter((q) => q.v > all).length, dp: 0, of: K.length, says: `${many} above over higher than average` },
    { key: "places", value: K.length, dp: 0, says: `${many} in all every` },
  );
  if (k) out.push({ key: "per", value: k, dp: 0, says: "for every people residents per" });
  for (const n of G) out.push({ key: `size:${n}`, value: K.filter((q) => q.group === n).length, dp: 0, says: `${many} in ${n}` });
  return out;
}
export function speakSquares(g: Graph): string {
  const F = finding(g),
    K = [...known(g)].sort((a, b) => b.v - a.v),
    top = K[0]!,
    foot = K.at(-1)!;
  return `${F.over}: ${F.items.map((i) => `${i.text} ${i.big}`).join(", ")}. Of ${number(K.length)} ${many1(g)}, ${top.name} had the highest, ${told(g, top.v)}, and ${foot.name} the lowest, ${told(g, foot.v)}. ${gaps(g).join(" ")}`.trim();
}
export function tableSquares(g: Graph): { heads: string[]; rows: string[][] } {
  const k = per(g),
    group = groupsOf(g).length > 0,
    Q = [...squares(g)].sort((a, b) => (b.v ?? -Infinity) - (a.v ?? -Infinity) || a.name.localeCompare(b.name)),
    F = finding(g),
    heads = [cap(one1(g)), ...(group ? [g.name("group")] : []), cap(measured(g)), ...(k ? [g.name("n"), "People"] : [])];
  return {
    heads,
    rows: [
      ...(lead(g).length ? F.items.map((i) => [`${cap(i.text)}, together`, ...(group ? [""] : []), i.big, ...(k ? ["", ""] : [])]) : []),
      ...Q.map((q) => [
        q.name,
        ...(group ? [q.group] : []),
        q.v === null ? cap(q.gone || "no figure") : told(g, q.v),
        ...(k ? [q.n === null ? "" : number(q.n), q.people === null ? "" : number(q.people)] : []),
      ]),
    ],
  };
}
export function pressSquares(g: Graph, k: number): { title: string; rows: { shade?: Shade; text: string }[] } {
  const K = [...known(g)].sort((a, b) => b.v - a.v),
    at = K.findIndex((q) => q.i === k),
    q = K[at]!,
    m = per(g);
  return {
    title: q.name,
    rows: [
      { shade: darkOnes(g).has(k) ? "strong" : "soft", text: `${measured(g)} ${told(g, q.v)}` },
      ...(m ? [{ text: `${number(q.n!)} in all, among ${number(q.people!)} people` }] : []),
      { text: `${at ? `Number ${at + 1}` : "The highest"} of ${K.length}${q.group ? `, ${inside(q.group)}` : ""}` },
    ],
  };
}
