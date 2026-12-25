import { answers, cap, fine, fitRows, has, low, near, number, plural, r1, say, set, titleOf, under, word } from "./kit";
import type { Line } from "@/components/graphs/draw/scene";
import type { Fault, Form, Graph, Mark, Scene, Shade, Table, Vouched } from "./types";

/**
 * A map to scale: a dot at each place that has coordinates, on squares of so many kilometres, with a scale and north. A dot is larger for more, or dark for the set the
 * title is about. A coast, a river or a border is on it only where the person's own GeoJSON has its line. Places are kept in kilometres east and north of the map's corner.
 */
type Col = Table["cols"][number];
export type Spots = {
  /** Kilometres, before the corner is taken off. */ at: ([number, number] | null)[];
  /** The columns they came from. */ from: Col[];
  /** Whether whole numbers are lines of a national grid. */ grid: boolean;
  /** Turns a pair as the file has it, longitude or easting first, into the same kilometres. */ put: (a: number, b: number) => [number, number];
  /** On Ireland's grid. */ irish?: boolean;
  /** Plain eastings and northings that would be somewhere on either grid. */ either?: boolean;
};
const LAT = /^(?:.*\s)?lat(?:itude)?(?:\s*\(.*\))?$/i,
  LON = /^(?:.*\s)?(?:lon|lng|long|longitude)(?:\s*\(.*\))?$/i,
  EAST = /^(?:.*\s)?(?:eastings?|os ?x|bng ?e|x ?coord\w*|x)(?:\s*\(.*\))?$/i,
  NORTH = /^(?:.*\s)?(?:northings?|os ?y|bng ?n|y ?coord\w*|y)(?:\s*\(.*\))?$/i;
const plainHead = (c: Col) => c.name.replace(/[_-]+/g, " ").trim();
/** Degrees however they are written: 51.5, "51.5 N", "51\u00b030'12\"N", "0.12 W". */
export function degrees(raw: string): number | null {
  const t = raw
      .trim()
      .replace(/[\u2032\u2019']/g, "'")
      .replace(/[\u2033\u201d]|''/g, '"')
      .replace(/\u2212/g, "-"),
    m = /^([NSEW])?\s*([+-]?\d{1,3}(?:\.\d+)?)\s*(?:\u00b0|deg|d)?\s*(?:(\d{1,2}(?:\.\d+)?)\s*'\s*(?:(\d{1,2}(?:\.\d+)?)\s*")?)?\s*([NSEW])?$/i.exec(
      t,
    );
  if (!m) return null;
  const v = Math.abs(Number(m[2])) + Number(m[3] ?? 0) / 60 + Number(m[4] ?? 0) / 3600,
    side = (m[1] ?? m[5] ?? "").toUpperCase();
  return v > 180 ? null : (m[2]!.startsWith("-") ? -1 : 1) * (side === "S" || side === "W" ? -1 : 1) * v;
}
/** "TQ 301 804" on the national grid of Great Britain, or "O 159 340" on Ireland's, in metres: the middle of the square it names. */
export function gridRef(raw: string): { e: number; n: number; irish: boolean } | null {
  const m = /^([A-HJ-Z])([A-HJ-Z])?\s*(\d{1,5})\s*[ ,]?\s*(\d{1,5})$/.exec(raw.trim().toUpperCase());
  if (!m || /^[ESWNKL]\d{8}$/i.test(raw.trim())) return null;
  let a = m[3]!,
    b = m[4]!;
  if (a.length !== b.length) {
    const all = a + b;
    if (all.length % 2) return null;
    a = all.slice(0, all.length / 2);
    b = all.slice(all.length / 2);
  }
  const at = (c: string) => {
      const k = c.charCodeAt(0) - 65;
      return k > 7 ? k - 1 : k;
    },
    size = 10 ** (5 - a.length),
    l1 = at(m[1]!),
    e = Number(a) * size + size / 2,
    n = Number(b) * size + size / 2;
  if (!m[2]) return { e: (l1 % 5) * 1e5 + e, n: (4 - Math.floor(l1 / 5)) * 1e5 + n, irish: true };
  if (!/[HJNOST]/.test(m[1]!)) return null;
  const l2 = at(m[2]);
  return { e: ((((l1 - 2) % 5) + 5) % 5) * 5e5 + (l2 % 5) * 1e5 + e, n: (19 - Math.floor(l1 / 5) * 5 - Math.floor(l2 / 5)) * 1e5 + n, irish: false };
}
/** Where each row is, or null where the table has no coordinates for nearly all of them. */
export function spotted(t: Table): Spots | null {
  const cs = t.cols.filter((c) => !c.made),
    real = (at: ([number, number] | null)[]) => at.filter(Boolean).length >= Math.max(4, t.n * 0.6),
    cells = (c: Col, f: (r: string) => number | null) => Array.from({ length: t.n }, (_, i) => (c.num && has(c, i) ? c.num[i]! : f(c.raw[i] ?? "")));
  const round = (la: (number | null)[], lo: (number | null)[], from: Col[]): Spots | null => {
    const ok = la.map((a, i) => a !== null && lo[i] !== null && Math.abs(a) <= 90 && Math.abs(lo[i]!) <= 180 && !(a === 0 && lo[i] === 0)),
      A = la.filter((_, i) => ok[i]) as number[];
    if (!A.length) return null;
    const cut = seam(lo.filter((_, i) => ok[i]) as number[]),
      turn = (o: number) => (o < cut ? o + 360 : o),
      mid = (Math.min(...A) + Math.max(...A)) / 2,
      k = 111.32 * Math.cos((mid * Math.PI) / 180),
      put = (o: number, a: number): [number, number] => [turn(o) * k, a * 110.57],
      at = la.map((a, i) => (ok[i] ? put(lo[i]!, a!) : null));
    return real(at) ? { at, from, grid: false, put } : null;
  };
  const la = cs.find((c) => LAT.test(plainHead(c))),
    lo = cs.find((c) => LON.test(plainHead(c)));
  if (la && lo) {
    const s = round(cells(la, degrees), cells(lo, degrees), [la, lo]);
    if (s) return s;
  }
  for (const c of cs) {
    if (c.num) continue;
    const some = c.raw.filter((r) => r?.trim()).slice(0, 30);
    if (some.length < 4) continue;
    if (
      some.filter((r) => gridRef(r!)).length >= some.length * 0.8 &&
      (/grid|\bos\b|\bngr\b|location|position|\bmap\b/i.test(c.name) || some.every((r) => /^\s*[A-Z]{2}\s*(?:\d{6,}|\d{2,5}\s\d{2,5})\s*$/i.test(r!)))
    ) {
      const all = Array.from({ length: t.n }, (_, i) => gridRef(c.raw[i] ?? "")),
        irish = all.filter((q) => q?.irish).length > all.filter(Boolean).length / 2,
        at = all.map((q): [number, number] | null => (q && q.irish === irish ? [q.e / 1000, q.n / 1000] : null));
      if (real(at)) return { at, from: [c], grid: true, put: (e, n) => [e / 1000, n / 1000], ...(irish ? { irish } : {}) };
    }
    const pair = (r: string) => {
      const q = r.replace(/^[([]|[)\]]$/g, "").split(/\s*[,;]\s*/);
      return q.length === 2 ? q.map(degrees) : null;
    };
    if (
      some.filter((r) => {
        const p = pair(r!);
        return p?.every((v) => v !== null) && r!.includes(".");
      }).length >=
      some.length * 0.8
    ) {
      const all = Array.from({ length: t.n }, (_, i) => pair(c.raw[i] ?? "")),
        s = round(
          all.map((p) => p?.[0] ?? null),
          all.map((p) => p?.[1] ?? null),
          [c],
        );
      if (s) return s;
    }
  }
  const e = cs.find((c) => c.num && EAST.test(plainHead(c))),
    n = cs.find((c) => c.num && NORTH.test(plainHead(c)));
  if (e && n) {
    const at = Array.from({ length: t.n }, (_, i): [number, number] | null =>
        has(e, i) && has(n, i) && e.num![i]! > 0 ? [e.num![i]! / 1000, n.num![i]! / 1000] : null,
      ),
      named = /easting|\bos\b|\bbng\b/i.test(e.name),
      far = at.filter(Boolean) as [number, number][];
    if (real(at) && far.every(([a, b]) => a < 1000 && b < 11000) && (named || far.every(([a, b]) => a > 10 && b > 1)))
      return {
        at,
        from: [e, n],
        grid: true,
        put: (a, b) => [a / 1000, b / 1000],
        ...(!/\bos\b|\bbng\b|british/i.test(`${e.name} ${n.name}`) && far.every(([a, b]) => a < 400 && b < 480) ? { either: true } : {}),
      };
  }
  return null;
}

/** Where a map of the globe is cut: in the widest stretch with nothing in it, so that what lies round the Pacific isn't torn in two. */
function seam(lons: readonly number[]): number {
  const s = [...lons].sort((a, b) => a - b);
  if (s.at(-1)! - s[0]! < 180) return -Infinity;
  let wide = s[0]! + 360 - s.at(-1)!,
    cut = -Infinity;
  for (let i = 1; i < s.length; i++)
    if (s[i]! - s[i - 1]! > wide) {
      wide = s[i]! - s[i - 1]!;
      cut = s[i]! - wide / 2;
    }
  return cut;
}

/* ---------------- the person's own lines ---------------- */

/** Lifts the pen in a list of lines: no place is so far off. */
const UP = 1e8;
/** Outlines thinned to what a screen can show, in hundredths of a kilometre from the map's corner, one after the other. */
export function lineList(lines: readonly (readonly [number, number][])[], corner: [number, number], across: number): number[] {
  let away = across / 700;
  for (let go = 0; go < 20; go++, away *= 1.2) {
    const out: number[] = [];
    for (const l of lines) {
      const q = thin(l, away);
      if (q.length < 2) continue;
      for (const [x, y] of q) out.push(Math.round((x - corner[0]) * 100), Math.round((y - corner[1]) * 100));
      out.push(UP);
    }
    // By its length written out: a server keeps 12,000 characters of a graph without its rows, and the world drawn in seven figures a point went past that.
    if (out.length < 2600 && JSON.stringify(out).length < 10_000) return out;
  }
  return [];
}
/** Leaves out every point that is within `away` of the line without it. */
function thin(l: readonly [number, number][], away: number): [number, number][] {
  if (l.length < 3) return [...l];
  const keep = new Set([0, l.length - 1]),
    todo: [number, number][] = [[0, l.length - 1]];
  if (Math.hypot(l[0]![0] - l.at(-1)![0], l[0]![1] - l.at(-1)![1]) < away) {
    const h = l.length >> 1;
    keep.add(h);
    todo.splice(0, 1, [0, h], [h, l.length - 1]);
  }
  while (todo.length) {
    const [a, b] = todo.pop()!,
      p = l[a]!,
      q = l[b]!,
      len = Math.hypot(q[0] - p[0], q[1] - p[1]);
    let far = away,
      at = -1;
    for (let i = a + 1; i < b; i++) {
      const m = l[i]!,
        d = len ? Math.abs((q[0] - p[0]) * (p[1] - m[1]) - (p[0] - m[0]) * (q[1] - p[1])) / len : Math.hypot(m[0] - p[0], m[1] - p[1]);
      if (d > far) {
        far = d;
        at = i;
      }
    }
    if (at > 0) {
      keep.add(at);
      todo.push([a, at], [at, b]);
    }
  }
  return l.filter((_, i) => keep.has(i));
}

/* ---------------- what is on the map ---------------- */

export type Spot = { i: number; name: string; group: string; x: number; y: number; v: number | null };
const kept1 = new WeakMap<Graph, Spot[]>();
/** No place left on the map, or none with a number where the dots stand for one. */
export const barren = (g: Graph): boolean => !spots(g).some((q) => !sized(g) || q.v !== null);
export const spots = (g: Graph): Spot[] => {
  const h = kept1.get(g);
  if (h) return h;
  const x = g.val("x"),
    y = g.val("y"),
    v = g.col("v") ? g.val("v") : [],
    out = Array.from({ length: g.n }, (_, i) => ({
      i,
      name: word(g, "name", i),
      group: word(g, "group", i),
      x: x[i]!,
      y: y[i]!,
      v: v[i] ?? null,
    })).filter((q) => q.x !== null && q.y !== null);
  kept1.set(g, out);
  return out;
};
const sized = (g: Graph) => !!g.col("v"),
  heaped = (g: Graph) => set(g, "cell", 0) > 0;
const dpOf = (g: Graph) => {
    const c = g.col("v"),
      big = Math.max(...spots(g).map((q) => Math.abs(q.v ?? 0)));
    return Math.min(c?.dp ?? 0, big >= 100 ? 1 : 2);
  },
  told = (g: Graph, v: number, dp = dpOf(g)) => say(v, dp, g.col("v")?.unit);
const one = (g: Graph) => String(g.r.names.row ?? "place"),
  many = (g: Graph) => String(g.r.names.rows ?? "places"),
  what = (g: Graph) => low(g.name("v"));
const plain = (t: string) =>
  t
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\d]+/gu, " ")
    .trim();
const groupsOf = (g: Graph) => [
  ...new Set(
    spots(g)
      .map((q) => q.group)
      .filter(Boolean),
  ),
];
/** The sets the title is about, read off its words, and the places it names. */
const lead = (g: Graph): string[] => {
  const t = ` ${plain(titleOf(g))} `,
    G = groupsOf(g),
    L = G.filter(
      (n) =>
        t.includes(` ${plain(n)} `) ||
        t.includes(` ${plain(plural(n, 2))} `) ||
        (g.r.strongs ?? []).includes(n) ||
        set(g, "about", [] as string[]).includes(n),
    );
  const at = (n: string) => ((g.r.strongs ?? []).includes(n) || set(g, "about", [] as string[]).includes(n) ? -1 : t.indexOf(` ${plain(n)}`));
  return L.length === G.length ? L.sort((a, b) => at(a) - at(b)).slice(0, 1) : L;
};
export const named = (g: Graph): Spot[] => {
  const t = ` ${plain(titleOf(g))} `,
    S = spots(g).filter((q) => q.name),
    own = S.filter((q) => t.includes(` ${plain(q.name)} `));
  return (own.length ? own : S.filter((q) => (g.r.strongs ?? []).includes(q.name))).slice(0, 3);
};
export const LOSS = /\b(?:shr[aiu]nk\w*|fell|fall(?:en|s|ing)?|los[et]s?|losing|dropp?\w*|declin\w*|decreas\w*|reduc\w*)\b/i;
const LOW = /\b(?:fewest|lowest|least|smallest|cleanest|quietest|shallowest|coldest)\b/i,
  HIGH = /\b(?:most|highest|largest|biggest|top|worst|deepest|busiest|loudest|hottest)\b/i;
const SIDES = { north: ["y", 1], south: ["y", -1], east: ["x", 1], west: ["x", -1] } as const;
type Side = keyof typeof SIDES;
const OTHER: Record<Side, Side> = { north: "south", south: "north", east: "west", west: "east" };
/** The half of the map the title is about: "in the north", "western". Never a name such as South Shields, nor "north-east", which is no half. */
const half = (g: Graph): Side | null => {
  if (named(g).length || lead(g).length) return null;
  const m = /(?<![-\w])(?:([NSEWnsew](?:orth|outh|ast|est))ern|(north|south|east|west))(?![-\w]| ?(?:east|west))/.exec(titleOf(g));
  return ((m?.[1] ?? m?.[2])?.toLowerCase() as Side) ?? null;
};
const middleOf = (g: Graph, a: "x" | "y") => set(g, a === "x" ? "w" : "h", 1) / 2;
const onSide = (g: Graph, side: Side): Spot[] => {
  const [a, k] = SIDES[side],
    m = middleOf(g, a);
  return spots(g).filter((q) => (q[a] - m) * k > 0);
};
/** What some places come to: how many there are, or how many are counted in them, or their average. */
const comes = (g: Graph, Q: readonly Spot[]): number =>
    heaped(g) ? Q.reduce((a, q) => a + (q.v ?? 0), 0) : sized(g) ? mean(Q.flatMap((q) => (q.v === null ? [] : [q.v]))) : Q.length,
  mean = (v: number[]) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0);
const saidOf = (g: Graph, v: number) => (heaped(g) || !sized(g) ? number(v) : told(g, v));
/** "Average tree cover" over the averages of several places. */
export const averaged = (n: string): string => (/\b(?:average|mean|median)\b/i.test(n) ? cap(n) : `Average ${low(n)}`);
/** Where the places lie closest: the ring of a round size that holds the most of them. */
const crowds = new WeakMap<Graph, { x: number; y: number; r: number; n: number; all: number }>();
export function crowd(g: Graph): { x: number; y: number; r: number; n: number; all: number } {
  const had = crowds.get(g);
  if (had) return had;
  const S = spots(g),
    w = set(g, "w", 1),
    h = set(g, "h", 1),
    r = nice125(Math.sqrt(w * h) / 7),
    of = (q: Spot) => (heaped(g) ? (q.v ?? 0) : 1);
  let best = { x: 0, y: 0, r, n: -1, all: S.reduce((a, q) => a + of(q), 0) };
  const cells = new Map<string, Spot[]>(),
    key = (x: number, y: number) => `${Math.floor(x / r)},${Math.floor(y / r)}`;
  for (const q of S) {
    const k = key(q.x, q.y);
    cells.set(k, [...(cells.get(k) ?? []), q]);
  }
  const round = (x: number, y: number) => {
    let n = 0,
      sx = 0,
      sy = 0;
    for (let a = -1; a < 2; a++)
      for (let b = -1; b < 2; b++)
        for (const q of cells.get(key(x + a * r, y + b * r)) ?? [])
          if (Math.hypot(q.x - x, q.y - y) <= r) {
            n += of(q);
            sx += q.x * of(q);
            sy += q.y * of(q);
          }
    return { n, x: n ? sx / n : x, y: n ? sy / n : y };
  };
  for (const q of S.slice(0, 3000)) {
    let c = round(q.x, q.y);
    if (c.n > best.n) best = { ...best, x: q.x, y: q.y, n: c.n };
    const d = round(c.x, c.y);
    if (d.n > best.n) best = { ...best, x: c.x, y: c.y, n: d.n };
    c = d;
  }
  crowds.set(g, best);
  return best;
}
const nice125 = (v: number) => {
  const p = 10 ** Math.floor(Math.log10(v)),
    k = v / p;
  return (k < 1.5 ? 1 : k < 3.5 ? 2 : k < 7.5 ? 5 : 10) * p;
};
/** How wide a map is, in round figures: 27 km, 1.4 km, 290 m. */
const wide = (km: number): number => (km >= 3 ? Math.round(km) : Number(km.toPrecision(2)));
export const far = (km: number): string => (km >= 1 ? `${number(km, km % 1 ? 1 : 0)} km` : `${number(Math.round(km * 1000))} m`);
/** How far each place is from the person's own line, where the title is about one: "along the river". The middle of the group's distances. */
const LINE =
  /\b(?:near(?:er|est)?|along|beside|by|from|close(?:r|st)? to|next to|follow(?:s|ed)?|hug(?:s|ged)?|off|on|downstream|upstream)\b[^.]*?\b(river|coast|shore|sea|stream|canal|road|motorway|railway|border|boundary|estuary|cliff|path|trail)s?\b/i;
const lineOf = (g: Graph): string | null =>
  set(g, "land", [] as number[]).length && !set(g, "coast", false) && !set(g, "areas", false) && !heaped(g)
    ? (LINE.exec(titleOf(g))?.[1]?.toLowerCase() ?? null)
    : null;
const away = new WeakMap<Graph, number[]>();
function distances(g: Graph): number[] {
  const had = away.get(g);
  if (had) return had;
  const L = set(g, "land", [] as number[]),
    out = spots(g).map((q) => {
      let d = Infinity,
        ax = NaN,
        ay = NaN;
      for (let i = 0; i < L.length; ) {
        if (L[i] === UP) {
          ax = NaN;
          i++;
          continue;
        }
        const bx = L[i]! / 100,
          by = L[i + 1]! / 100;
        i += 2;
        if (!Number.isNaN(ax)) {
          const dx = bx - ax,
            dy = by - ay,
            t = Math.max(0, Math.min(1, ((q.x - ax) * dx + (q.y - ay) * dy) / (dx * dx + dy * dy || 1)));
          d = Math.min(d, Math.hypot(q.x - ax - t * dx, q.y - ay - t * dy));
        }
        ax = bx;
        ay = by;
      }
      return d;
    });
  away.set(g, out);
  return out;
}
const off = (g: Graph, Q: readonly Spot[]): number => {
  const D = distances(g),
    S = spots(g),
    v = Q.map((q) => D[S.indexOf(q)]!).sort((a, b) => a - b);
  return v.length ? (v[(v.length - 1) >> 1]! + v[v.length >> 1]!) / 2 : 0;
};
/** Said to two figures, which is as near as a drawn line can be read. */
const two = (km: number): number => {
  const p = 10 ** (Math.floor(Math.log10(Math.max(km, 1e-3))) - 1);
  return Math.round(km / p) * p;
};
const farSaid = (km: number) => {
  const q = two(km);
  return q >= 1 ? `${number(q, q < 10 ? 1 : 0)} km` : `${number(Math.round(q * 1000))} m`;
};
/** What the picture picks out: places the title names, a set, a half of the map, the place at the top, or else where the dots lie closest. */
type Picks = { how: "named" | "sets" | "half" | "top" | "crowd"; hot: Set<number>; label: Spot[] };
const picks = new WeakMap<Graph, Picks>();
export function picked(g: Graph): Picks {
  const had = picks.get(g);
  if (had) return had;
  const N = named(g),
    L = lead(g),
    H = half(g),
    S = spots(g),
    out = ((): Picks => {
      if (L.length) return { how: "sets", hot: new Set(S.filter((q) => L.includes(q.group)).map((q) => q.i)), label: N };
      if (N.length) return { how: "named", hot: new Set(N.map((q) => q.i)), label: N };
      if (H) return { how: "half", hot: new Set(onSide(g, H).map((q) => q.i)), label: [] };
      if (sized(g) && !heaped(g)) {
        const by = S.filter((q) => q.v !== null).sort((a, b) => b.v! - a.v!),
          T = LOW.test(titleOf(g)) && !HIGH.test(titleOf(g)) ? by.at(-1)! : by[0]!;
        return { how: "top", hot: new Set([T.i]), label: [T] };
      }
      const c = crowd(g);
      return { how: "crowd", hot: new Set(S.filter((q) => Math.hypot(q.x - c.x, q.y - c.y) <= c.r).map((q) => q.i)), label: [] };
    })();
  picks.set(g, out);
  return out;
}
/** The large numbers that go with it, and the key to the two shades. */
type Item = { big: string; text: string; shade: "strong" | "soft" };
function items(g: Graph): Item[] {
  const P = picked(g),
    S = spots(g);
  if (P.how === "sets") {
    const L = lead(g),
      G = groupsOf(g),
      rest = G.filter((n) => !L.includes(n)),
      of = (n: string) => S.filter((q) => q.group === n);
    if (lineOf(g))
      return [
        ...L.slice(0, 2).map((n): Item => ({ big: farSaid(off(g, of(n))), text: `${n}, ${of(n).length} ${many(g)}`, shade: "strong" })),
        ...(rest.length
          ? [
              {
                big: farSaid(
                  off(
                    g,
                    S.filter((q) => rest.includes(q.group)),
                  ),
                ),
                text: `${rest.length === 1 ? rest[0]! : "the rest"}, ${S.filter((q) => rest.includes(q.group)).length}`,
                shade: "soft" as const,
              },
            ]
          : []),
      ];
    return [
      ...L.slice(0, 2).map((n): Item => ({ big: saidOf(g, comes(g, of(n))), text: n, shade: "strong" })),
      ...(rest.length
        ? [
            {
              big: saidOf(
                g,
                comes(
                  g,
                  S.filter((q) => rest.includes(q.group)),
                ),
              ),
              text: rest.length === 1 ? rest[0]! : "the rest",
              shade: "soft" as const,
            },
          ]
        : []),
    ];
  }
  if (P.how === "half") {
    const H = half(g)!;
    return [
      { big: saidOf(g, comes(g, onSide(g, H))), text: `${H} of the line`, shade: "strong" },
      { big: saidOf(g, comes(g, onSide(g, OTHER[H]))), text: OTHER[H], shade: "soft" },
    ];
  }
  if (P.how === "crowd") {
    const c = crowd(g);
    return [
      { big: `${number(c.n)} of ${number(c.all)}`, text: `${heaped(g) ? what(g) : many(g)} in the ring, ${far(c.r * 2)} across`, shade: "strong" },
    ];
  }
  return [];
}

/* ---------------- drawing ---------------- */

type View = { x: number; y: number; w: number; h: number; k: number; /** Kilometres of ground shown west of the map's corner. */ over: number };
const at = (v: View, H: number, x: number, y: number): [number, number] => [v.x + (x + v.over) * v.k, v.y + v.h / 2 + (H / 2 - y) * v.k];
/** The person's own lines, cut at the frame. */
function land(g: Graph, v: View): string {
  const L = set(g, "land", [] as number[]),
    H = set(g, "h", 1);
  let d = "",
    last: [number, number] | null = null,
    pen: string = "";
  for (let i = 0; i < L.length; ) {
    if (L[i] === UP) {
      last = null;
      i++;
      continue;
    }
    const p = at(v, H, L[i]! / 100, L[i + 1]! / 100);
    i += 2;
    if (last) {
      const c = cut(last, p, v);
      if (c) {
        const from = `${r1(c[0][0])} ${r1(c[0][1])}`,
          to = `${r1(c[1][0])} ${r1(c[1][1])}`;
        if (from !== to) {
          d += `${from === pen ? "" : `M${from}`}L${to}`;
          pen = to;
        }
      }
    }
    last = p;
  }
  return d;
}
/** Points along the lines, a few pixels apart, for a name to keep off. */
function shoreOf(g: Graph, v: View): [number, number][] {
  const L = set(g, "land", [] as number[]),
    H = set(g, "h", 1),
    out: [number, number][] = [];
  let last: [number, number] | null = null;
  for (let i = 0; i < L.length; ) {
    if (L[i] === UP) {
      last = null;
      i++;
      continue;
    }
    const p = at(v, H, L[i]! / 100, L[i + 1]! / 100);
    i += 2;
    if (last) {
      const n = Math.min(200, Math.ceil(Math.hypot(p[0] - last[0], p[1] - last[1]) / 6));
      for (let k = 1; k <= n; k++) out.push([last[0] + ((p[0] - last[0]) * k) / n, last[1] + ((p[1] - last[1]) * k) / n]);
    }
    last = p;
  }
  return out;
}
function cut(a: [number, number], b: [number, number], v: View): [[number, number], [number, number]] | null {
  let t0 = 0,
    t1 = 1;
  const dx = b[0] - a[0],
    dy = b[1] - a[1];
  for (const [p, q] of [
    [-dx, a[0] - v.x],
    [dx, v.x + v.w - a[0]],
    [-dy, a[1] - v.y],
    [dy, v.y + v.h - a[1]],
  ] as const) {
    if (!p) {
      if (q < 0) return null;
      continue;
    }
    const r = q / p;
    if (p < 0) {
      if (r > t1) return null;
      t0 = Math.max(t0, r);
    } else {
      if (r < t0) return null;
      t1 = Math.min(t1, r);
    }
  }
  return [
    [a[0] + t0 * dx, a[1] + t0 * dy],
    [a[0] + t1 * dx, a[1] + t1 * dy],
  ];
}
/** The squares behind the map, each so many kilometres across. */
const box = (g: Graph): number => {
  const w = Math.max(set(g, "w", 1), set(g, "h", 1));
  return nice125(w / 5.2);
};
function plot(s: Scene, g: Graph, v: View, bare: boolean): Mark[] {
  const S = spots(g),
    H = set(g, "h", 1),
    P = picked(g),
    step = box(g),
    [ox, oy] = set(g, "corner", [0, 0] as number[]) as [number, number],
    round = set(g, "true", true);
  let d = "";
  if (round) {
    for (let n = 0, x = Math.ceil((ox - v.over) / step) * step - ox; n++ < 99 && (x + v.over) * v.k < v.w; x += step)
      d += `M${r1(v.x + (x + v.over) * v.k)} ${r1(v.y)}v${r1(v.h)}`;
    for (
      let n = 0, y = Math.ceil((oy - (v.h / v.k - H) / 2) / step) * step - oy, q = at(v, H, 0, y)[1];
      n++ < 99 && q > v.y;
      y += step, q = at(v, H, 0, y)[1]
    )
      d += `M${r1(v.x)} ${r1(q)}h${r1(v.w)}`;
    s.line("ground", d, "gx-grid");
  }
  if (!round) {
    const q = at(v, H, 0, set(g, "equator", -1))[1];
    if (q > v.y + 8 && q < v.y + v.h - 8) {
      s.line("ground", `M${r1(v.x)} ${r1(q)}h${r1(v.w)}`, "gx-tick");
      if (!bare)
        s.callout(
          "guides",
          [[{ text: "Equator", size: 13, tone: "muted" }]],
          { x: v.x + v.w - 30, y: q, r: 3 },
          { x: v.x, y: v.y, w: v.w, h: v.h },
          { far: 30, line: false, close: true },
        );
    }
  }
  s.line("ground", `M${r1(v.x)} ${r1(v.y)}h${r1(v.w)}v${r1(v.h)}h${r1(-v.w)}z`, "gx-frame");
  const own = land(g, v);
  if (own) fine(s, "ground", "quiet", own, 1.5);
  const vs = S.flatMap((q) => (q.v === null ? [] : [q.v])),
    lo = Math.min(...vs),
    hi = Math.max(...vs),
    big = bigR(g, v),
    even = Math.max(bare ? 1.6 : 2.2, Math.min(bare ? 4.4 : 5.5, Math.sqrt((v.w * v.h) / S.length) / 8)),
    base = (lo > 0 && hi < lo * 1.8) || lo < 0 ? lo - (hi - lo) * 0.1 : 0;
  const rOf = (q: Spot) =>
      !sized(g)
        ? even
        : q.v === null
          ? even
          : Math.max(1.2, big * (base ? 0.22 + 0.78 * ((q.v - base) / (hi - base || 1)) : Math.sqrt(Math.max(0, q.v) / (hi || 1)))),
    marks: Mark[] = [],
    none = S.filter((q) => sized(g) && q.v === null);
  for (const shade of ["soft", "strong"] as const) {
    const by = new Map<number, [number, number][]>();
    for (const q of S) {
      if ((sized(g) && q.v === null) || P.hot.has(q.i) !== (shade === "strong")) continue;
      const p = at(v, H, q.x, q.y),
        r = Math.round(rOf(q) * 2) / 2;
      by.set(r, [...(by.get(r) ?? []), p]);
      marks.push({ x: p[0], y: p[1], k: q.i, shade });
      s.room.dot(p[0], p[1]);
      if (r > 5) s.room.hold({ x: p[0] - r, y: p[1] - r, w: 2 * r, h: 2 * r }, "mark");
    }
    // The largest first, so that a small dot stands on a large one and not under it.
    for (const [r, pts] of [...by].sort((a, b) => b[0] - a[0])) s.marks(shade === "strong" ? "finding" : "marks", shade, pts, r, { halo: true });
  }
  if (none.length)
    s.add(
      "ground",
      none
        .map((q) => {
          const [x, y] = at(v, H, q.x, q.y);
          return `<circle class="gx-open" cx="${r1(x)}" cy="${r1(y)}" r="2.6"/>`;
        })
        .join(""),
    );
  if (P.how === "crowd") {
    const c = crowd(g),
      [x, y] = at(v, H, c.x, c.y);
    s.add("finding", `<circle class="gx-ring" cx="${r1(x)}" cy="${r1(y)}" r="${r1(c.r * v.k)}"/>`);
    s.room.hold({ x: x - c.r * v.k, y: y - c.r * v.k, w: 2 * c.r * v.k, h: 2 * c.r * v.k }, "mark");
  }
  if (P.how === "half") {
    const [a] = SIDES[half(g)!],
      m = middleOf(g, a),
      [x, y] = at(v, H, m, m);
    s.line("finding", a === "y" ? `M${r1(v.x)} ${r1(y)}h${r1(v.w)}` : `M${r1(x)} ${r1(v.y)}v${r1(v.h)}`, "gx-guide");
  }
  if (P.how !== "sets")
    for (const q of P.label) {
      const [x, y] = at(v, H, q.x, q.y);
      s.ring("finding", x, y, rOf(q) + 3);
    }
  else
    for (const q of P.label) {
      const [x, y] = at(v, H, q.x, q.y);
      s.ring("finding", x, y, rOf(q) + 3);
    }
  return marks;
}
const bigR = (g: Graph, v: View) =>
  Math.max(
    3.5,
    Math.min(
      v.w > 420 ? 21 : 14,
      heaped(g) ? (set(g, "cell", 1) * v.k) / 1.8 : Math.sqrt((v.w * v.h) / Math.max(1, spots(g).length)) / (spots(g).length > 40 ? 3.4 : 2.5),
    ),
  );

export function drawGround(s: Scene, form: Form, g: Graph): void {
  const W = set(g, "w", 1),
    H = set(g, "h", 1),
    I = items(g),
    big = s.phone ? 21 : 25,
    tall = s.phone ? 440 : 530,
    wide = Math.min(s.w - 2, (tall * W) / H),
    side = !s.phone && I.length > 0 && s.w - wide > 176,
    k = wide / W,
    across = side ? wide : s.w - 2,
    v: View = { x: 1, y: 2, w: across, h: H * k, k, over: (across / k - W) / 2 };
  const P = picked(g),
    marks = plot(s, g, v, false),
    within = { x: v.x + 6, y: v.y + 6, w: v.w - 12, h: v.h - 12 },
    S = spots(g);
  for (const q of P.label) {
    const [x, y] = at(v, H, q.x, q.y),
      r = 4 + (sized(g) && q.v !== null ? Math.max(3, bigR(g, v)) : 5);
    if (
      !near(s, "finding", q.name || (LOW.test(titleOf(g)) ? "the lowest" : "the highest"), { x, y, r }, within, {
        bold: true,
        far: 150,
        ...(sized(g) && q.v !== null ? { big: told(g, q.v) } : {}),
      })
    )
      under(s, `${q.name}${q.v === null ? "" : `, ${told(g, q.v)}`}.`);
  }
  // The other places' names, where there are few enough to have them all.
  if (S.length <= 14)
    for (const q of S) {
      if (P.label.includes(q) || !q.name) continue;
      const [x, y] = at(v, H, q.x, q.y);
      s.callout(
        "groups",
        [q.name, q.name].map((text) => [{ text, size: 13, tick: true, tone: "muted" as const }]),
        { x, y, r: 6 },
        within,
        { far: 26, only: true, close: true, line: false },
      );
    }
  // The sea's name, where nothing stands in the way: the one in the title first, and a second on a wide page.
  {
    const N = set(g, "seas", [] as string[]),
      title = titleOf(g).toLowerCase(),
      names = [...new Set(N.map((q) => q.split("|")[0]!))].sort(
        (a, b) => Number(title.includes(b.toLowerCase().split(" ")[0]!)) - Number(title.includes(a.toLowerCase().split(" ")[0]!)),
      );
    let left = s.phone ? 1 : 2,
      L: [number, number][] | null = null;
    for (const name of names) {
      if (!left) break;
      for (const q of N) {
        const [n, x0, y0] = q.split("|") as [string, string, string];
        if (n !== name) continue;
        const [x, y] = at(v, H, Number(x0), Number(y0)),
          l = [{ text: name, size: 13, tone: "muted" as const }],
          b = s.size(l),
          box1 = { x: x - b.w / 2, y: y - b.h / 2, w: b.w, h: b.h };
        if (
          box1.x < within.x ||
          box1.y < within.y ||
          box1.x + b.w > within.x + within.w ||
          box1.y + b.h > within.y + within.h ||
          !s.room.clear(box1) ||
          !s.room.free(box1, 5)
        )
          continue;
        L ??= shoreOf(g, v);
        if (L.some(([a, c]) => a > box1.x - 5 && a < box1.x + b.w + 5 && c > box1.y - 4 && c < box1.y + b.h + 4)) continue;
        s.write("guides", l, x, box1.y, "middle", { halo: true });
        left--;
        break;
      }
    }
  }
  let foot = v.y + v.h + 12;
  const z = s.tag;
  if (set(g, "true", true)) {
    const step = box(g),
      len = step * k,
      y = foot + z * 0.62;
    s.line("guides", `M${r1(v.x)} ${r1(y - 4)}v8M${r1(v.x)} ${r1(y)}h${r1(len)}M${r1(v.x + len)} ${r1(y - 4)}v8`, "gx-axis");
    s.write("guides", [{ text: far(step), tone: "muted" }], v.x + len + 8, foot, "start");
  }
  {
    const x = v.x + v.w - 6,
      y = foot;
    s.line("guides", `M${r1(x)} ${r1(y + 17)}v-15M${r1(x - 4)} ${r1(y + 7)}l4 -5l4 5`, "gx-axis");
    s.write("guides", [{ text: "N", tone: "muted" }], x - 10, y, "end");
  }
  foot += 26;
  if (I.length) {
    const most = side ? s.w - v.w - 34 : s.w,
      lines = I.map((it): Line[] => [
        { text: it.big, size: big, weight: "f", ...(it.shade === "soft" ? { tone: "muted" as const } : {}) },
        ...fitRows(
          s,
          it.text,
          side ? most - 14 : Math.max(84, (most - 26 * (I.length - 1)) / I.length - 14),
          it.shade === "strong" ? "b" : "r",
          3,
        ).map(
          (text, j): Line => ({
            text,
            weight: it.shade === "strong" ? "b" : "r",
            ...(it.shade === "soft" ? { tone: "muted" as const } : {}),
            ...(j ? {} : { dot: it.shade }),
          }),
        ),
      ]);
    const over =
      lineOf(g) && P.how === "sets"
        ? fitRows(s, `Typical distance from the ${lineOf(g)}`, most, "r", 3).map((text): Line => ({ text }))
        : sized(g) && !heaped(g)
          ? fitRows(s, averaged(g.name("v")), most, "r", 3).map((text): Line => ({ text }))
          : [];
    let x = side ? v.x + v.w + 32 : v.x,
      y = side ? 2 : foot + 4;
    if (over.length) {
      s.write("finding", over, x, y, "start");
      y += s.size(over).h + 6;
    }
    let low1 = y;
    for (const l of lines) {
      const b = s.write("finding", l, x, y, "start"),
        size = s.size(l);
      void b;
      low1 = Math.max(low1, y + size.h);
      if (side) y += size.h + 14;
      else x += size.w + 26;
    }
    foot = side ? Math.max(foot, low1) : low1 + 4;
  }
  s.h = foot;
  const gone = S.filter((q) => sized(g) && q.v === null).length;
  if (gone) under(s, `${number(gone)} open ${gone === 1 ? "dot has" : "dots have"} no figure.`);
  answers(s, form, g, marks, [...P.hot].slice(0, 200));
}
export function tileGround(s: Scene, form: Form, g: Graph): void {
  const T = s.tall ?? s.w * 0.75,
    W = set(g, "w", 1),
    H = set(g, "h", 1),
    k = Math.min((s.w - 4) / W, (T - 4) / H);
  s.h = T;
  answers(s, form, g, plot(s, g, { x: 2, y: 2, w: s.w - 4, h: T - 4, k, over: ((s.w - 4) / k - W) / 2 }, true), [...picked(g).hot].slice(0, 200));
}

/* ---------------- in words ---------------- */

const an = (w: string) => `${/^[aeiou]/i.test(w) ? "an" : "a"} ${w}`;
export function countGround(g: Graph, brief: boolean): string {
  if (heaped(g))
    return brief ? `Larger dots are more ${what(g)}.` : `Each dot is a square ${far(set(g, "cell", 1))} across. A larger dot is more ${what(g)}.`;
  const first = `Each dot is ${an(one(g))}.`;
  if (!sized(g)) return first;
  return brief
    ? `${first} Larger dots are higher figures.`
    : `${first} A larger dot is ${/^[a-z-]*[^s]s\b/.test(what(g)) ? `more ${what(g)}` : `a higher ${what(g)}`}.`;
}
export function factsGround(g: Graph): Vouched[] {
  const S = spots(g),
    K = S.filter((q) => q.v !== null).sort((a, b) => b.v! - a.v!),
    out: Vouched[] = [],
    dp = g.col("v")?.dp ?? 0,
    unit = g.col("v")?.unit,
    G = groupsOf(g),
    avg = sized(g) && !heaped(g),
    c = crowd(g),
    m = heaped(g) ? what(g) : many(g),
    P = picked(g),
    all = comes(g, S);
  for (const n of G) {
    const Q = S.filter((q) => q.group === n);
    out.push({
      key: `group:${n}`,
      value: comes(g, Q),
      dp: avg ? Math.max(1, dp) : 0,
      unit: avg ? unit : undefined,
      says: `${avg ? `${what(g)} average` : m} ${n}`,
    });
    if (!avg && all) out.push({ key: `share:${n}`, value: (comes(g, Q) / all) * 100, dp: 0, unit: "%", says: `share of ${m} that are ${n}` });
  }
  for (const h of Object.keys(SIDES) as Side[]) {
    const v = comes(g, onSide(g, h));
    out.push({
      key: `side:${h}`,
      value: v,
      dp: avg ? Math.max(1, dp) : 0,
      unit: avg ? unit : undefined,
      says: `${avg ? `${what(g)} average` : m} in the ${h} ${h}ern half ${h} of the line`,
    });
    if (!avg && all) out.push({ key: `part:${h}`, value: (v / all) * 100, dp: 0, unit: "%", says: `share of ${m} in the ${h} ${h}ern` });
  }
  if (lineOf(g))
    for (const n of G) {
      const d = two(
        off(
          g,
          S.filter((q) => q.group === n),
        ),
      );
      out.push({
        key: `off:${n}`,
        value: d >= 1 ? d : Math.round(d * 1000),
        dp: d >= 1 && d < 10 ? 1 : 0,
        unit: d >= 1 ? "km" : "m",
        says: `${n} distance from the ${lineOf(g)} median typical`,
      });
    }
  out.push(
    { key: "crowd", value: c.n, dp: 0, of: c.all, says: `${m} within ${far(c.r)} close together cluster` },
    { key: "crowded", value: (c.n / (c.all || 1)) * 100, dp: 0, unit: "%", says: `share of ${m} within ${far(c.r)}` },
    {
      key: "ring",
      value: c.r >= 1 ? c.r : c.r * 1000,
      dp: c.r >= 1 && c.r % 1 ? 1 : 0,
      unit: c.r >= 1 ? "km" : "m",
      says: "within across radius close together",
    },
    { key: "places", value: S.length, dp: 0, says: `${many(g)} in all every` },
  );
  if (avg) {
    for (const q of [...K.filter((q) => P.hot.has(q.i)), ...K.filter((q) => !P.hot.has(q.i))].slice(0, 400))
      if (q.name)
        out.push({
          key: `at:${q.name}`,
          value: q.v!,
          dp,
          unit,
          says: `${what(g)} at ${q.name}${q === K[0] ? " most highest top" : q === K.at(-1) ? " fewest lowest least" : ""}`,
        });
    if (K.length) {
      out.push(
        { key: "top", value: K[0]!.v!, dp, unit, says: `highest most largest ${what(g)}` },
        { key: "low", value: K.at(-1)!.v!, dp, unit, says: `lowest least smallest ${what(g)}` },
        { key: "mean", value: mean(K.map((q) => q.v!)), dp: Math.max(1, dp), unit, says: `average ${what(g)}` },
      );
      if (K.at(-1)!.v! > 0) out.push({ key: "span", value: K[0]!.v! / K.at(-1)!.v!, dp: 1, says: `times as much highest lowest` });
    }
    if (set(g, "adds", false)) out.push({ key: "sum", value: K.reduce((a, q) => a + q.v!, 0), dp, unit, says: `${what(g)} in all altogether total` });
  } else if (heaped(g)) out.push({ key: "sum", value: all, dp: 0, says: `${what(g)} in all altogether total` });
  return out;
}
export function ownGround(g: Graph): string {
  const P = picked(g),
    c = crowd(g),
    K = spots(g)
      .filter((q) => q.v !== null)
      .sort((a, b) => b.v! - a.v!),
    I = items(g);
  if (sized(g) && !heaped(g) && K[0]?.name) {
    const t = `${K[0].name} had the highest ${what(g)}, ${told(g, K[0].v!)}`;
    return t.split(/\s+/).length <= 12 ? t : `${K[0].name} was highest, at ${told(g, K[0].v!)}`;
  }
  if (P.how === "sets" && I.length === 2 && !sized(g)) return `${I[0]!.big} ${I[0]!.text} and ${I[1]!.big} ${I[1]!.text}`;
  return `${number(c.n)} of ${number(c.all)} ${heaped(g) ? what(g) : many(g)} lie within ${far(c.r)}`;
}
export function wrongGround(g: Graph, title: string): Fault[] {
  const S = spots(g),
    K = S.filter((q) => q.v !== null).sort((a, b) => b.v! - a.v!),
    N = named(g),
    H = half(g);
  if (S.length < 4 || (sized(g) && K.length < 4))
    return [{ rule: "M7", what: "fewer than four places are on the map", ask: "Where is each place, and what did you measure there?" }];
  const line = LINE.exec(title),
    sea = /\b(?:Pacific|Atlantic|Indian Ocean|Arctic|Mediterranean|Caribbean|North Sea|Baltic)\b/.exec(title);
  if (sea && !set(g, "land", [] as number[]).length)
    return [{ rule: "M5", what: `the title is about the ${sea[0]}, and no coast is on the map`, ask: "Can you add a coastline as a GeoJSON file?" }];
  if (line && (!set(g, "land", [] as number[]).length || (set(g, "coast", false) && !/^(?:coast|shore|sea)$/i.test(line[1]!))))
    return [
      {
        rule: "M5",
        what: `the title is about a ${line[1]!.toLowerCase()}, and it isn't on the map`,
        ask: `Can you add the ${line[1]!.toLowerCase()}'s line as a GeoJSON file?`,
      },
    ];
  if (sized(g) && !heaped(g) && N.length === 1 && !lead(g).length && !/\b(?:second|third|among|one of|almost|nearly|mostly)\b/i.test(title)) {
    const end = HIGH.test(title) && !LOW.test(title) ? K[0]! : LOW.test(title) && !HIGH.test(title) ? K.at(-1)! : null;
    if (end && end.v !== N[0]!.v)
      return [{ rule: "M11", what: `the title says ${N[0]!.name} is at the end of the scale, and ${end.name || "another place"} is` }];
  }
  if (H) {
    const a = comes(g, onSide(g, H)),
      b = comes(g, onSide(g, OTHER[H])),
      less = /\b(?:fewer|less|lower|least|fewest|lowest|few)\b/i.test(title),
      more = /\b(?:more|most|higher|highest|mainly|mostly|nearly all|cluster\w*|concentrat\w*|greater)\b/i.test(title);
    if (less !== more && (more ? a <= b : a >= b))
      return [{ rule: "M11", what: `the title says ${more ? "more" : "less"} in the ${H}, and there isn't` }];
  }
  if (line && lineOf(g) && lead(g).length === 1 && /\b(?:along|near|close|beside|hug\w*|follow\w*)\b/i.test(title)) {
    const L = lead(g)[0]!,
      rest = S.filter((q) => q.group && q.group !== L);
    if (
      rest.length &&
      off(
        g,
        S.filter((q) => q.group === L),
      ) > off(g, rest)
    )
      return [{ rule: "M11", what: `the title says ${L} keeps to the ${line[1]!.toLowerCase()}, and the others are nearer to it` }];
  }
  if (picked(g).how === "crowd" && /\b(?:cluster\w*|hot ?spots?|concentrat\w*|close together|bunch\w*)\b/i.test(title)) {
    const c = crowd(g);
    if (c.n < c.all * 0.15) return [{ rule: "M11", what: "the title says they lie close together, and they don't" }];
  }
  return [];
}
export function speakGround(g: Graph): string {
  const S = spots(g),
    K = S.filter((q) => q.v !== null).sort((a, b) => b.v! - a.v!),
    I = items(g),
    c = crowd(g);
  return `A map of ${number(S.length)} ${heaped(g) ? `squares ${far(set(g, "cell", 1))} across` : many(g)}, about ${far(wide(set(g, "w", 1)))} from west to east${set(g, "true", true) ? `, on squares ${far(box(g))} across` : ""}. ${I.length && picked(g).how !== "crowd" ? `${I.map((i) => `${cap(i.text)} ${i.big}`).join(", ")}. ` : ""}${sized(g) && !heaped(g) && K.length ? `The highest ${what(g)} was ${told(g, K[0]!.v!)}${K[0]!.name ? ` at ${K[0]!.name}` : ""}, and the lowest ${told(g, K.at(-1)!.v!)}${K.at(-1)!.name ? ` at ${K.at(-1)!.name}` : ""}.` : `${number(c.n)} of ${number(c.all)} lie within ${far(c.r)} of one another's middle.`}`;
}
export function tableGround(g: Graph): { heads: string[]; rows: string[][]; more?: number } {
  const S = spots(g),
    G = groupsOf(g).length > 0,
    v = sized(g),
    Q = v ? [...S].sort((a, b) => (b.v ?? -Infinity) - (a.v ?? -Infinity)) : S,
    hot = picked(g).hot,
    shown = S.length <= 60 ? Q : [...Q.filter((q) => hot.has(q.i)), ...Q.filter((q) => !hot.has(q.i))].slice(0, 60),
    name = (q: Spot, k: number) => q.name || `${cap(heaped(g) ? "square" : one(g))} ${k + 1}`,
    blank = (n: number) => Array.from({ length: n }, () => "");
  return {
    heads: [cap(heaped(g) ? "square" : one(g)), ...(G ? [g.name("group")] : []), ...(v ? [cap(g.name("v"))] : []), "From the west", "From the south"],
    rows: [
      ...items(g).map((i) => [`${cap(i.text)}: ${i.big}`, ...blank((G ? 1 : 0) + (v ? 1 : 0) + 2)]),
      ...shown.map((q, k) => [
        name(q, k),
        ...(G ? [q.group] : []),
        ...(v ? [q.v === null ? "No figure" : told(g, q.v)] : []),
        `${number(q.x, 1)} km`,
        `${number(q.y, 1)} km`,
      ]),
    ],
    more: Q.length - shown.length,
  };
}
export function pressGround(g: Graph, k: number): { title: string; rows: { shade?: Shade; text: string }[] } {
  const q = spots(g).find((x) => x.i === k)!,
    hot = picked(g).hot.has(k),
    shade: Shade = hot ? "strong" : "soft";
  if (heaped(g)) return { title: `${number(q.v ?? 0)} ${what(g)}`, rows: [{ shade, text: `in this square, ${far(set(g, "cell", 1))} across` }] };
  const K = spots(g)
      .filter((x) => x.v !== null)
      .sort((a, b) => b.v! - a.v!),
    n = K.findIndex((x) => x.i === k);
  return {
    title: q.name || cap(one(g)),
    rows: [
      ...(q.v !== null ? [{ shade, text: `${cap(g.name("v"))} ${told(g, q.v)}` }] : []),
      ...(q.group ? [{ ...(q.v === null ? { shade } : {}), text: q.group }] : []),
      ...(n >= 0 ? [{ text: `${n ? `Number ${n + 1}` : "The highest"} of ${K.length}` }] : []),
      ...(q.v === null && !q.group ? [{ shade, text: `${number(q.x, 1)} km from the west edge, ${number(q.y, 1)} km from the south` }] : []),
    ],
  };
}
