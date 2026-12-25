import { onlyNames } from "./one-mark";
import {
  cap,
  colOf,
  finish,
  groups,
  has,
  headed,
  kept,
  list,
  low,
  made,
  median,
  namer,
  namesOf,
  number,
  numbers,
  plural,
  squash,
  titleOf,
  set,
  word,
} from "./kit";
import { placeIn, placeSets, plainName, SUMS, type Place, type PlaceSet } from "./maps";
import { Graph } from "@/components/graphs/draw/scene";
import { coastOf, onGrid } from "./coast";
import {
  barren,
  countGround,
  drawGround,
  factsGround,
  lineList,
  ownGround,
  pressGround,
  speakGround,
  spotted,
  tableGround,
  tileGround,
  wrongGround,
  type Spots,
} from "./ground";
import {
  countSquares,
  keySquares,
  darkOnes,
  drawSquares,
  factsSquares,
  groupsOf,
  known,
  lead,
  lowEnd,
  ownSquares,
  named as namedIn,
  pressSquares,
  speakSquares,
  tableSquares,
  the,
  tileSquares,
  together,
} from "./squares";
import type { Fault, Form, Made, Material, Offer, Table, Told } from "./types";

/**
 * Maps. A column of names or codes that all belong to one known set of places ("Tower Hamlets", "LB Tower Hamlets", "E09000030") becomes squares set out like
 * that map (maps.ts, squares.ts); a pair of coordinates becomes a dot at each place, true to scale (ground.ts).
 *
 * How many of something there are in a place follows how many people live there, so wherever the file has the people the map shows so many for each so many.
 */
const PEOPLE = /\b(?:population|residents?|inhabitants|people|persons|pop(?:n|ulation)?|headcount|mid[- ]?year estimate)\b/i,
  RATE =
    /%|\b(?:per|rate|share|percent\w*|proportion|average|mean|median|index|score|ratio|density|price|age|expectancy|income|pay|cost|level|temperature|gdp|turnout|change)\b/i,
  NOT = /\b(?:rank|ranking|code|id|fips|lat\w*|lon\w*|lng|easting|northing|year|x|y|order|area|hectares|km2|sq)\b/i;
type Col = Table["cols"][number];
const YEAR = /^(?:19|20)\d{2}(?:[-/]\d{2,4})?$/;
type Hit = { col: Col; set: PlaceSet; at: Map<number, Place>; sums: number[]; lost: number[]; once: boolean };

/** The column that names places, and the known set its names belong to: every name in the set but for a few, and enough of the set there to make a map. */
function placed(t: Table): Hit | null {
  let best: { hit: Hit; score: number } | null = null;
  const rows = Array.from({ length: t.n }, (_, i) => i);
  for (const col of t.cols) {
    if (col.made || (col.num && !col.levels) || col.type === "date" || col.type === "number") continue;
    const words = [...new Set(col.raw.map((r) => squash(r ?? "")).filter(Boolean))];
    if (words.length < 4 || words.length > 400 || words.slice(0, 40).every((w) => !placeSets().some((s) => placeIn(s.id, w)))) continue;
    for (const set of placeSets()) {
      const of = new Map(words.map((w) => [w, placeIn(set.id, w)] as const)),
        found = new Set([...of.values()].filter((p): p is Place => !!p)),
        none = words.filter((w) => !of.get(w)),
        sums = none.filter((w) => SUMS.test(plainName(w)) || (set.parts && Object.keys(set.parts).some((k) => plainName(k) === plainName(w)))),
        lost = none.length - sums.length;
      const room = roomFor(set, found),
        share = found.size / room.length;
      if (
        found.size < 4 ||
        share < (set.places.length > 100 ? 0.5 : 0.34) ||
        lost > (set.id === "world" ? words.length * 0.3 : Math.max(set.places.length > 100 ? 4 : 1, words.length * 0.06))
      )
        continue;
      const score = found.size * 10 + share * 6 - (set.id === "england-2019" ? 0.5 : 0) - lost * 5;
      if (best && score <= best.score) continue;
      const at = new Map<number, Place>();
      for (const i of rows) {
        const p = of.get(squash(col.raw[i] ?? ""));
        if (p) at.set(i, p);
      }
      best = {
        score,
        hit: {
          col,
          set,
          at,
          sums: rows.filter((i) => sums.includes(squash(col.raw[i] ?? ""))),
          lost: rows.filter((i) => none.includes(squash(col.raw[i] ?? "")) && !sums.includes(squash(col.raw[i] ?? ""))),
          once: new Set([...at.values()]).size === at.size,
        },
      };
    }
  }
  return best?.hit ?? null;
}
/** The squares that are drawn: all of a set, or only the parts of it that a file is about, such as Africa. */
function roomFor(set: PlaceSet, found: ReadonlySet<Place>): Place[] {
  if (!set.parts) return set.places;
  const parts = [...new Set([...found].map((p) => p.part!))],
    some = set.places.filter((p) => parts.includes(p.part!));
  return parts.length <= Math.max(1, Object.keys(set.parts).length / 3) ? some : set.places;
}
/** What is counted and among whom, or what is given as it is. Best first. */
type Value = { v?: Col; n?: Col; people?: Col };
function values(t: Table, h: Hit): Value[] {
  const cs = numbers(t, 4).filter((c) => (PEOPLE.test(c.name) || !NOT.test(c.name)) && c !== h.col),
    people =
      headed(
        cs.filter((c) => c.dp === 0),
        PEOPLE,
      ) ?? headed(cs, PEOPLE),
    many = people && Math.max(...people.num!.filter((v) => !Number.isNaN(v))) >= 100 && !RATE.test(people.name) ? people : undefined,
    rest = cs.filter((c) => c !== many);
  const counts = (c: Col) => c.dp === 0 && !c.unit && !RATE.test(`${c.name} ${c.say ?? ""}`) && kept(t).every((i) => !has(c, i) || c.num![i]! >= 0),
    rates = rest.filter((c) => !counts(c)),
    made = many ? rest.filter(counts).map((n) => ({ n, people: many })) : rest.filter(counts).map((v) => ({ v }));
  // Years side by side: the last one is what the map shows.
  const years = rest.filter((c) => YEAR.test(c.name.trim()));
  if (years.length > 1 && years.length === rest.length) return [...years].sort((a, b) => b.name.localeCompare(a.name)).map((v) => ({ v }));
  // A rate the file has worked out already is the student's own, so it goes before one of ours.
  return [
    ...rates.filter((c) => /\bper\b|\brate\b/i.test(c.name)).map((v) => ({ v })),
    ...made,
    ...rates.filter((c) => !/\bper\b|\brate\b/i.test(c.name)).map((v) => ({ v })),
    ...(!made.length && !rates.length && many ? [{ v: many }] : []),
  ];
}
/** For every how many people: what the write-up says, or else what gives numbers a person can picture. */
function perWhat(t: Table, h: Hit, q: Value, text: string): number {
  if (/\bper (?:head|person|capita|resident)\b/i.test(text) && !/\bper [\d,]{3,}/i.test(text)) {
    const r = rate(t, h, q, 1);
    if (median(r) >= 1) return 1;
  }
  const typed = /\b(?:per|for every|for each|in every)\s+(1[\d,]*0|(?:a |one )?(?:hundred thousand|thousand|million))\b/i
      .exec(text)?.[1]
      ?.toLowerCase(),
    k = typed ? (/^1/.test(typed) ? Number(typed.replace(/,/g, "")) : /hundred thousand/.test(typed) ? 1e5 : /million/.test(typed) ? 1e6 : 1e3) : 0;
  if (k >= 100) return k;
  return [1, 100, 1000, 1e4, 1e5, 1e6].find((p) => median(rate(t, h, q, p)) >= 3) ?? 1e6;
}
const rate = (t: Table, h: Hit, q: Value, k: number): number[] =>
  [...h.at.keys()]
    .filter((i) => t.keep[i] !== 0 && has(q.n!, i) && has(q.people!, i) && q.people!.num![i]! > 0)
    .map((i) => (q.n!.num![i]! / q.people!.num![i]!) * k);
/** A column that sorts the places: inner and outer, regions, who runs the council. */
const sorts = (t: Table, h: Hit): Col | undefined =>
  t.cols.find((c) => {
    if (
      c === h.col ||
      /\b(?:year|date|month|quarter|period)\b/i.test(c.name) ||
      c.made ||
      c.type !== "group" ||
      !c.levels ||
      c.num ||
      c.levels.length > 9 ||
      c.levels.length < 2
    )
      return false;
    return c.levels.filter((l) => placeIn(h.set.id, l)).length < c.levels.length / 2;
  });
/** In a file with a row for each place and each year, the last year there is. */
function lastOf(t: Table, h: Hit): { col: Col; is: string } | null {
  for (const c of t.cols) {
    if (c === h.col || c.made || !/\b(?:year|date|period|quarter|month|wave)\b/i.test(c.name)) continue;
    const seen = new Set<string>();
    let ok = true;
    for (const [i, p] of h.at) {
      const k = `${p.id}|${squash(c.raw[i] ?? "")}`;
      if (seen.has(k)) {
        ok = false;
        break;
      }
      seen.add(k);
    }
    if (!ok) continue;
    const words = [...new Set([...h.at.keys()].map((i) => squash(c.raw[i] ?? "")).filter(Boolean))];
    if (words.length < 2) continue;
    const last = c.num ? squash(c.raw[[...h.at.keys()].sort((a, b) => c.num![b]! - c.num![a]!)[0]!]!) : words.sort().at(-1)!;
    return { col: c, is: last };
  }
  return null;
}

/** What can be shown at coordinates: a size for a number, a shade for a sort, or only where they are. */
function onGround(t: Table, m: Material, s: Spots): Offer[] {
  const name = calledBy(t),
    base = (parts: Record<string, string>) => ({
      form: "places" as const,
      table: t.id,
      parts: { at: s.from.map((c) => c.name)[0]!, ...(s.from[1] ? { also: s.from[1].name } : {}), ...(name ? { name: name.name } : {}), ...parts },
      set: { map: "ground" },
    }),
    what = plural1(t),
    cs = numbers(t, 4).filter(
      (c) =>
        !s.from.includes(c) &&
        !NOT.test(c.name) &&
        !onlyNames(t, c) &&
        !/^(?:no|nos|number|num|#|index|row|objectid|fid)\.?$/i.test(c.name.trim()) &&
        c !== name &&
        new Set(c.num!).size > 2 &&
        !(t.n > 5 && c.num!.every((v, i) => !i || v === c.num![i - 1]! + 1)),
    ),
    sort = t.cols.find((c) => c.type === "group" && !c.made && !c.num && c !== name && c.levels && c.levels.length > 1 && c.levels.length < 8);
  void m;
  return [
    ...(kept(t).length <= 1500
      ? cs.slice(0, 2).map((c) => ({
          ...base({ v: c.name, ...(sort ? { group: sort.name } : {}) }),
          says: `where each of the ${what} is, on a map to scale, larger for more ${low((c.say ?? c.name).split(/\s+/).slice(0, 4).join(" "))}`,
        }))
      : []),
    ...(sort ? [{ ...base({ group: sort.name }), says: `where the ${what} are, on a map to scale, one ${low(sort.name)} picked out` }] : []),
    { ...base({}), says: `where the ${what} are, on a map to scale, and where they lie closest` },
  ];
}
const plural1 = (t: Table) => (t.rowName && !/^(?:row|name)$/i.test(t.rowName) ? plural(low(t.rowName), 2) : "places");
const calledBy = (t: Table): Col | undefined => {
  const n = namer(t);
  return n &&
    !/\b(?:id|code|ref\w*|no|number|notes?|comments?|date|time|postcode)\b/i.test(n.name) &&
    !n.raw.every((r) => /^\W*[A-Z]{0,3}[-_ ]?\d+$/i.test(r ?? ""))
    ? n
    : (t.cols.find(
        (c) =>
          !c.made &&
          !c.num &&
          c.type !== "group" &&
          /\b(?:name|site|station|place|location|town|city)\b/i.test(c.name) &&
          !c.raw.some((r) => /\d{3}/.test(r ?? "")),
      ) ?? undefined);
};

/** The coast these places have near them, in the map's own kilometres: the world's where they lie on several continents, Great Britain's and Ireland's where they are far enough apart there. */
function coastFor(s: Spots, P: readonly [number, number][], span: number): { lines: [number, number][][]; seas: [string, number, number][] } | null {
  if (s.either) return null;
  const put = (a: number, b: number): [number, number] => (s.grid ? onGrid(a, b, !!s.irish) : s.put(a, b)),
    west = put(-11, 55),
    east = put(2.2, 53),
    here = P.every(([x, y]) => x > west[0] && x < east[0] && y > put(-5, 49.6)[1] && y < put(-3, 61)[1]),
    which = span > 2500 && !s.grid ? "world" : here && span > 60 ? "isles" : null;
  if (!which) return null;
  const c = coastOf(which);
  // Where the sheet is cut somewhere else than ours, the pen is lifted.
  const lines = c.lines.flatMap((l) => {
    const out: [number, number][][] = [[]];
    l.map(([a, b]) => put(a, b)).forEach((p) => {
      const q = out.at(-1)!;
      if (q.length && Math.abs(p[0] - q.at(-1)![0]) > 9000) out.push([p]);
      else q.push(p);
    });
    return out.filter((q) => q.length > 1);
  });
  return { lines, seas: c.seas.flatMap(([n, ...at]) => at.map(([a, b]): [string, number, number] => [n, ...put(a, b)])) };
}
/** The stretches of a line that lie in a frame, each with the point it comes from and the one it goes on to. */
function inside(l: readonly [number, number][], [a, b, c, d]: readonly [number, number, number, number]): [number, number][][] {
  const out: [number, number][][] = [],
    here = l.map(([x, y]) => x > a && x < c && y > b && y < d);
  let run: [number, number][] = [];
  l.forEach((p, i) => {
    if (here[i] || here[i - 1] || here[i + 1]) run.push(p);
    else if (run.length) {
      out.push(run);
      run = [];
    }
  });
  return (run.length ? [...out, run] : out).filter((q) => q.length > 1);
}
function groundFrom(o: Offer, told: Told, m: Material, t: Table): Made {
  const s = spotted(t);
  if (!s) return { miss: "the coordinates can't be read" };
  const v = colOf(t, o.parts.v),
    sort = colOf(t, o.parts.group),
    name = colOf(t, o.parts.name),
    all = kept(t).filter((i) => s.at[i]),
    lost = kept(t).length - all.length,
    P = all.map((i) => s.at[i]!),
    heap = (!v && all.length > (sort ? 2500 : 400)) || all.length > 5000;
  // Its own lines, and those of any other map file that lie over these places.
  const from = (m.maps ?? [])
    .flatMap((q) =>
      q.lines.map((l) => ({ own: q.file === t.from.file, l })).filter(({ l }) => l.every((c, i) => Math.abs(c) <= (i % 2 ? 90 : 180)) !== s.grid),
    )
    .map(({ own, l }) => ({ own, l: Array.from({ length: l.length >> 1 }, (_, i) => s.put(l[2 * i]!, l[2 * i + 1]!)) }))
    .flatMap(({ own, l }) => {
      // A map of the globe that is cut somewhere else than the file's lifts the pen there: no real edge runs so far in one stroke.
      const out: [number, number][][] = [[]];
      l.forEach((p, i) => {
        if (i && Math.abs(p[0] - l[i - 1]![0]) > 9000) out.push([]);
        out.at(-1)!.push(p);
      });
      return out.filter((q) => q.length > 1).map((q) => ({ own, l: q }));
    });
  const ends = (Q: readonly (readonly [number, number])[]) => {
    let a = Infinity,
      b = Infinity,
      c = -Infinity,
      d = -Infinity;
    for (const [x, y] of Q) {
      a = Math.min(a, x);
      b = Math.min(b, y);
      c = Math.max(c, x);
      d = Math.max(d, y);
    }
    return [a, b, c, d] as [number, number, number, number];
  };
  let [x0, y0, x1, y1] = ends(P);
  const near = (l: [number, number][]) => l.some(([x, y]) => x > x0 - (x1 - x0) && x < x1 + (x1 - x0) && y > y0 - (y1 - y0) && y < y1 + (y1 - y0)),
    near0 = from.filter(({ own, l }) => own || near(l)),
    span0 = Math.max(x1 - x0, y1 - y0);
  if (span0 <= 0) return { miss: "every place is at one spot" };
  // A map of continents or of these islands has a coast, so that anybody can see where it is: the file's own, or ours where it has none or draws the globe with a line for every 700 km.
  const steps = near0.flatMap(({ l }) => l.slice(1).map((q, i) => Math.hypot(q[0] - l[i]![0], q[1] - l[i]![1]))),
    rough = span0 > 2500 && steps.length > 0 && median(steps) > 700,
    coast = near0.length && !rough ? null : coastFor(s, P, span0),
    over = coast ? coast.lines.map((l) => ({ own: false, l })) : near0;
  if (over.length) {
    const e = ends(over.flatMap(({ l }) => l)),
      fits = !coast && (over.some((q) => q.own) || Math.max(e[2] - e[0], e[3] - e[1]) < span0 * 2.2),
      lim = fits ? Infinity : span0 * (!coast ? 0.25 : span0 > 2500 ? 0.05 : 0.12);
    x0 = Math.max(Math.min(x0, e[0]), x0 - lim);
    y0 = Math.max(Math.min(y0, e[1]), y0 - lim);
    x1 = Math.min(Math.max(x1, e[2]), x1 + lim);
    y1 = Math.min(Math.max(y1, e[3]), y1 + lim);
  }
  const air = Math.max(x1 - x0, y1 - y0) * 0.055;
  x0 -= air;
  y0 -= air;
  x1 += air;
  y1 += air;
  {
    const w = x1 - x0,
      h = y1 - y0,
      more = (a: number) => a / 2;
    if (w < h * 0.62) {
      const a = more(h * 0.62 - w);
      x0 -= a;
      x1 += a;
    }
    const flat = coast && span0 > 2500 ? 0.36 : 0.5;
    if (h < w * flat) {
      const a = more(w * flat - h);
      y0 -= a;
      y1 += a;
    }
  }
  const W = x1 - x0,
    H = y1 - y0,
    wide = Math.max(W, H),
    dp = Math.max(0, Math.min(5, 3 - Math.floor(Math.log10(wide)))),
    up = (n: number) => Math.round(n * 1e4) / 1e4,
    unit = cap(told.rowsAre || plural1(t)),
    one = low(told.rowIs || (t.rowName && !/^(?:row|name)$/i.test(t.rowName) ? t.rowName : "place"));
  let cols,
    cell = 0;
  if (heap) {
    const step = [1, 2, 5]
        .flatMap((k) => [-3, -2, -1, 0, 1, 2, 3].map((e) => k * 10 ** e))
        .sort((a, b) => a - b)
        .find((q) => W / q <= 34 && H / q <= 44)!,
      at = new Map<string, number>();
    cell = step;
    for (const [x, y] of P) {
      const k = `${Math.floor(x / step)},${Math.floor(y / step)}`;
      at.set(k, (at.get(k) ?? 0) + 1);
    }
    const Q = [...at].map(([k, n]) => {
      const [a, b] = k.split(",").map(Number) as [number, number];
      return [(a + 0.5) * step - x0, (b + 0.5) * step - y0, n] as const;
    });
    if (Q.length < 4) return { miss: "the places are at too few spots for a map" };
    cols = [
      made(
        "x",
        Q.map((q) => q[0]),
        dp,
      ),
      made(
        "y",
        Q.map((q) => q[1]),
        dp,
      ),
      made(
        "v",
        Q.map((q) => q[2]),
      ),
    ];
  } else
    cols = [
      ...(name
        ? [
            groups(
              "name",
              all.map((i) => squash(name.raw[i] ?? "") || null),
            ),
          ]
        : []),
      made(
        "x",
        P.map((p) => p[0] - x0),
        dp,
      ),
      made(
        "y",
        P.map((p) => p[1] - y0),
        dp,
      ),
      ...(sort
        ? [
            groups(
              "group",
              all.map((i) => (sort.lv && sort.levels ? (sort.levels[sort.lv[i]!] ?? null) : squash(sort.raw[i] ?? "") || null)),
            ),
          ]
        : []),
      ...(v
        ? [
            made(
              "v",
              all.map((i) => (has(v, i) ? v.num![i]! : null)),
              v.dp,
              v.unit,
            ),
          ]
        : []),
    ];
  const seen = new Set(P.map((p) => p.map((c) => c.toFixed(4)).join())),
    same = P.length - seen.size,
    lines = over.length
      ? lineList(
          coast ? over.flatMap((q) => inside(q.l, [x0 - W * 0.15, y0 - H * 0.15, x1 + W * 0.15, y1 + H * 0.15])) : over.map((q) => q.l),
          [x0, y0],
          wide,
        )
      : [],
    N = {
      ...namesOf(t, { ...(name ? { name: name.name } : {}), ...(sort ? { group: sort.name } : {}), ...(v ? { v: v.name } : {}) }),
      ...(v && told.measure ? { v: cap(told.measure.split(",")[0]!) } : {}),
      ...(heap ? { v: unit } : {}),
      x: "Kilometres from the west",
      y: "Kilometres from the south",
      row: one,
      rows: low(unit),
    };
  const notes = [
    ...(lost ? [`${number(lost)} ${lost === 1 ? "row has" : "rows have"} no coordinates and ${lost === 1 ? "isn't" : "aren't"} on the map.`] : []),
    ...(same && !heap ? [`${number(same)} ${same === 1 ? "place is" : "places are"} on the same spot as another.`] : []),
    ...(wide > 2500
      ? ["The map covers too much of the globe to have one scale."]
      : !s.grid && wide > 300
        ? ["The scale is true across the middle of the map."]
        : []),
    ...(lines.length && !coast && sort && !over.some((q) => q.own)
      ? ["A typical distance is the middle one of the group's, straight to the line."]
      : []),
    ...(lines.length && coast ? ["The coast is from Natural Earth, a free map of the world."] : []),
    ...(from.length && !near0.length ? ["The lines in the map file are nowhere near these places."] : []),
  ];
  return finish(
    places,
    {
      t,
      data: { rows: cols[0]!.v!.length, cols },
      names: N,
      by: "name",
      y: v || heap ? ["v"] : [],
      ...(notes.length ? { notes } : {}),
      set: {
        map: "ground",
        w: up(W),
        h: up(H),
        corner: s.grid ? [up(x0), up(y0)] : [0, 0],
        true: wide <= 2500,
        ...(wide > 2500 ? { equator: up(-y0) } : {}),
        ...(over.some((q) => q.own) ? { areas: true } : {}),
        ...(cell ? { cell, adds: true } : {}),
        ...(v && !v.unit && v.dp === 0 && !RATE.test(v.name) ? { adds: true } : {}),
        ...(lines.length ? { land: lines } : {}),
        ...(lines.length && coast ? { coast: true, seas: coast.seas.map(([n, x, y]) => `${n}|${Math.round(x - x0)}|${Math.round(y - y0)}`) } : {}),
      },
    },
    told,
    m.wrote ?? m.text,
  );
}

function offers(t: Table, m: Material): Offer[] {
  const s = t.n > 3 ? spotted(t) : null;
  return [...squareOffers(t, m), ...(s ? onGround(t, m, s) : [])];
}
function squareOffers(t: Table, m: Material): Offer[] {
  const out: Offer[] = [],
    h = t.n > 3 && !t.turned ? placed(t) : null;
  if (!h) return out;
  const where = `on a map of ${mapName(h)}`,
    base = { form: "places" as const, table: t.id };
  if (!h.once) {
    const last = lastOf(t, h);
    if (last) {
      for (const q of values(t, h)
        .filter((v) => ![v.v, v.n].includes(last.col))
        .slice(0, 2))
        out.push(offer(q, { when: last.is, whenIn: last.col.name }));
      return out;
    }
    if (h.at.size >= 1.5 * new Set(h.at.values()).size)
      out.push({
        ...base,
        parts: { name: h.col.name },
        set: { map: "squares", rows: true },
        says: `how many rows there are for each ${h.set.one}, ${where}`,
      });
    return out;
  }
  for (const q of values(t, h).slice(0, 3)) out.push(offer(q));
  return out;
  function offer(q: Value, more: Record<string, string> = {}): Offer {
    const k = q.n ? perWhat(t, h!, q, m.wrote ?? m.text) : 0,
      sort = sorts(t, h!),
      year = q.v && YEAR.test(q.v.name.trim()) ? q.v.name.trim() : "",
      what = year
        ? "the numbers"
        : low(
            ((q.n ?? q.v)!.say ?? (q.n ?? q.v)!.name).replace(
              /^((?:\S+\s+){4}(?:(?:per|for|of|in|by|a|the|each|every|from|to)\s+)*\S+)(?:\s.*)?$/i,
              "$1",
            ),
          );
    return {
      ...base,
      parts: { name: h!.col.name, ...(q.n ? { n: q.n.name, people: q.people!.name } : { v: q.v!.name }), ...(sort ? { group: sort.name } : {}) },
      set: { map: "squares", ...(k ? { per: k } : {}), ...(year ? { in: year } : {}), ...more },
      says: `${what}${k ? ` for every ${k === 1 ? "person" : `${number(k)} people`}` : ""}, ${where}${more.when || year ? ` in ${more.when || year}` : ""}`,
    };
  }
}
const mapName = (h: Hit): string => {
  const r = roomFor(h.set, new Set(h.at.values())),
    parts = h.set.parts ? [...new Set(r.map((p) => p.part!))] : [];
  return h.set.parts && r.length < h.set.places.length
    ? list(parts.map((p) => (/^(?:North|South|East|West) [A-Z]|^Yorkshire|^(?:Mid|North|South)/.test(p) && h.set.id !== "world" ? `the ${p}` : p)))
    : h.set.of;
};

function squaresFrom(o: Offer, told: Told, m: Material, t: Table): Made {
  const h = placed(t);
  if (!h) return { miss: "the places aren't there" };
  const S = h.set,
    when = typeof o.set?.when === "string" ? { col: colOf(t, String(o.set.whenIn))!, is: String(o.set.when) } : null,
    counted = o.set?.rows === true;
  const room = roomFor(S, new Set(h.at.values())),
    x0 = Math.min(...room.map((p) => p.x)),
    y0 = Math.min(...room.map((p) => p.y)),
    rowOf = new Map<Place, number>(),
    many = new Map<Place, number>();
  for (const [i, p] of h.at) {
    if (when && squash(when.col.raw[i] ?? "") !== when.is) continue;
    if (counted && t.keep[i] === 0) continue;
    many.set(p, (many.get(p) ?? 0) + 1);
    if (!rowOf.has(p)) rowOf.set(p, i);
  }
  // The file's places in the file's order, and after them those it doesn't have, each an empty square.
  const Q = [...[...rowOf.keys()].filter((p) => room.includes(p)), ...room.filter((p) => !rowOf.has(p))],
    num = (part: string) => {
      const c = colOf(t, o.parts[part]);
      return (
        c && {
          c,
          v: Q.map((p) => {
            const i = rowOf.get(p);
            return i === undefined || !has(c, i) ? null : c.num![i]!;
          }),
        }
      );
    },
    v = counted ? null : num("v"),
    n = num("n"),
    people = num("people"),
    k = typeof o.set?.per === "number" ? o.set.per : 0,
    main = k ? n! : v;
  const text = m.wrote ?? m.text,
    aside = setAside(Q, text),
    gone = Q.map((p, j) => {
      const i = rowOf.get(p);
      return i !== undefined && (t.keep[i] === 0 || aside.has(p))
        ? "left out"
        : counted
          ? ""
          : i === undefined || main!.v[j] === null || (k && !people!.v[j])
            ? "no figure"
            : "";
    }),
    group = colOf(t, o.parts.group),
    words = group
      ? Q.map((p) => {
          const i = rowOf.get(p);
          return i === undefined ? null : squash(group.levels && group.lv ? (group.levels[group.lv[i]!] ?? "") : (group.raw[i] ?? "")) || null;
        })
      : S.parts
        ? Q.map((p) => p.part ?? null)
        : null;
  const asked = (v && !v.c.unit && /(?:,\s*|\()(%|£)\)?$/.exec(told.measure ?? "")?.[1]) || undefined;
  const measure = counted ? cap(told.rowsAre && !new RegExp(S.many).test(told.rowsAre) ? told.rowsAre : "Rows") : "",
    N: Record<string, string> = {
      ...namesOf(t, o.parts),
      ...(counted ? { v: measure } : {}),
      ...(k || counted
        ? {}
        : {
            v: cap(
              (told.measure || (o.set?.in ? t.caption || "Value" : namesOf(t, o.parts).v!))
                .replace(/,? (?:%|percentage|as a % ) ?of (?:the )?total\b.*|, of (?:the )?total$/i, ", share of the total")
                .replace(/(?:,\s*|\s*\()[%£]\)?$/, ""),
            ),
          }),
      row: S.one,
      rows: S.many,
      ...(words && !group ? { group: S.id === "world" ? "Continent" : "Region" } : {}),
    },
    L = words ? [...new Set(words.filter((w): w is string => !!w))] : [],
    cols = [
      groups(
        "name",
        Q.map((p) => p.name),
      ),
      groups(
        "short",
        Q.map((p) => p.short),
      ),
      made(
        "x",
        Q.map((p) => p.x - x0),
      ),
      made(
        "y",
        Q.map((p) => p.y - y0),
      ),
      ...(words && L.length > 1 ? [groups("group", words)] : []),
      ...(k
        ? [made("n", n!.v, n!.c.dp), made("people", people!.v, people!.c.dp)]
        : counted
          ? [
              made(
                "v",
                Q.map((p) => many.get(p) ?? 0),
              ),
            ]
          : [made("v", v!.v, v!.c.dp, v!.c.unit ?? asked)]),
      groups(
        "gone",
        gone.map((w) => w || null),
        ["left out", "no figure"],
      ),
    ];
  const spoken = (told.title + " " + told.strong.join(" ")).toLowerCase(),
    named = Q.filter((p, j) => !gone[j] && [p.name, ...p.also.filter((a) => a.length > 3)].some((a) => spoken.includes(a.toLowerCase()))).map(
      (p) => p.name,
    ),
    names1 = (l: string) =>
      !Q.some((p) => p.name === l) &&
      (told.strong.some((s) => plainName(s) === plainName(l)) ||
        new RegExp(`\\b${esc(plainName(l))}${S.parts && !group ? "" : "\\b"}`).test(plainName(told.title))),
    sure = !!group || L.some(names1),
    about1 = sure && L.length > 1 ? L.filter(names1) : [],
    leads =
      about1.length === L.length && L.length > 1
        ? about1.sort((a, b) => plainName(told.title).indexOf(plainName(a)) - plainName(told.title).indexOf(plainName(b))).slice(0, 1)
        : about1.slice(0, 2);
  const lost = h.lost.map((i) => squash(h.col.raw[i] ?? "")),
    left = t.left.filter((l) => h.at.has(l.row)),
    notes = [
      ...(lost.length
        ? [`${lost.length <= 4 ? list(lost) : `${number(lost.length)} other names`} ${lost.length === 1 ? "has" : "have"} no square on this map.`]
        : []),
      ...(k ? [`Each number is ${low(N.n!)} over ${low(N.people!)}, for every ${k === 1 ? "person" : `${number(k)} people`}.`] : []),
      ...(aside.size ? [...aside.values()].slice(0, 2) : left[0]?.why ? [cap(left[0].why)] : []),
      "The squares are one size, so a large place doesn't look like more.",
    ];
  return finish(
    places,
    {
      t,
      data: { rows: Q.length, cols },
      names: N,
      by: "name",
      y: [k ? "n" : "v"],
      notes,
      set: {
        map: "squares",
        w: Math.max(...room.map((p) => p.x)) - x0 + 1,
        h: Math.max(...room.map((p) => p.y)) - y0 + 1,
        of: mapName(h),
        ...(S.coded ? { coded: true } : {}),
        ...(named.length ? { picked: named.slice(0, 3) } : {}),
        ...(k ? { per: k } : {}),
        ...(leads.length ? { about: leads } : {}),
        ...(counted || (!k && v?.c.dp === 0 && !v.c.unit && !RATE.test(v.c.name) && !/\b(?:rate|per)\b/i.test(N.v ?? "")) ? { adds: true } : {}),
        ...(when || typeof o.set?.in === "string" ? { when: when?.is ?? String(o.set!.in) } : {}),
      },
    },
    told,
    text,
  );
}
/** The places the write-up says it left out, each with what it says of them next: "I left the City of London out of the comparison. It has 14 fountains and 8,600 residents, so its rate tells you nothing." */
function setAside(Q: readonly Place[], text: string): Map<Place, string> {
  const S = squash(text).split(/(?<=[.!?])\s+/),
    out = new Map<Place, string>();
  S.forEach((s, j) => {
    if (
      !/\b(?:left|leave|leaves|leaving|leav\w*|took|taken|dropped)\b[^.]*\bout\b|\b(?:exclud\w+|omitted|omits?|not included?|did(?:n't| not) include|removed)\b/i.test(
        s,
      )
    )
      return;
    for (const p of Q)
      if (
        [p.name, ...p.also].some((a) => a.length > 4 && new RegExp(`(?<![\\p{L}])${esc(a)}(?![\\p{L}])`, "iu").test(s)) &&
        !Q.some((o) => o !== p && o.name.length > p.name.length && o.name.includes(p.name) && s.includes(o.name))
      )
        out.set(p, /^Its?\b/.test(S[j + 1] ?? "") ? S[j + 1]!.replace(/^It(s?)\b/, (_, own: string) => `${cap(the(p.name))}${own && "'s"}`) : s);
  });
  return out.size <= Math.max(2, Q.length / 8) ? out : new Map();
}
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** What is wrong with a map of squares under its title. */
function wrong(g: Graph, title: string): Fault[] {
  const K = known(g);
  if (K.length < 4) return [{ rule: "M7", what: "fewer than four places have a number", ask: "What is the number for each place?" }];
  const by = [...K].sort((a, b) => b.v - a.v),
    hot = K.filter((q) => darkOnes(g).has(q.i)),
    L = lead(g),
    low1 = lowEnd(g, title),
    high = /\b(?:most|highest|largest|biggest|top|longest)\b|\bthan (?:any|every|all)\b/i.test(title) && !low1,
    named = K.filter((q) => namedIn(g).includes(q.i));
  if (
    set(g, "when", "") &&
    /\b(?:fastest|quickest|slowest|grew|grown|growing|growth|rose|risen|rising|fell|fallen|falling|doubled|halved|tripled|since \d{4}|year on year|each year|every year|over (?:the )?(?:years|time|decade)|changed?)\b/i.test(
      title,
    )
  )
    return [{ rule: "M11", what: `the title is about change over time, and the map shows only ${set(g, "when", "")}` }];
  if (by[0]!.v === by.at(-1)!.v) return [{ rule: "M11", what: "every place has the same number" }];
  if (
    named.length === 1 &&
    !L.length &&
    (high || low1) &&
    !/\b(?:second|third|among|one of|almost|nearly|mostly|most (?:places|areas|of))\b/i.test(title)
  ) {
    const end = high ? by[0]! : by.at(-1)!;
    if (named[0]!.v !== end.v)
      return [{ rule: "M11", what: `the title says ${named[0]!.name} has the ${high ? "most" : "least"}, and ${end.name} does` }];
  }
  if (L.length === 1) {
    const rest = groupsOf(g).filter((n) => n !== L[0]),
      mine = together(
        g,
        K.filter((q) => q.group === L[0]),
      ),
      other = together(
        g,
        K.filter((q) => rest.length && q.group && q.group !== L[0]),
      ),
      more = /\b(?:more|higher|times|double|twice|most|greater|better|longer|above)\b/i.test(title),
      less = /\b(?:fewer|less|lower|least|fewest|worse|shorter|half|below|lowest)\b/i.test(title),
      first = plainName(title).search(new RegExp(`\\b${esc(plainName(L[0]!))}\\b`));
    if (more !== less && first >= 0 && first < 14 && (more ? mine < other : mine > other))
      return [{ rule: "M11", what: `the title says ${L[0]} has ${more ? "more" : "less"}, and it hasn't` }];
  }
  return hot.length ? [] : [{ rule: "M5", what: "nothing the title names is on the map" }];
}

const scaled = (g: Graph) => g.r.set?.map === "ground";
/** Every number emptied by hand: there is no map to speak of until one comes back. */
const bare = (g: Graph) => (scaled(g) ? barren(g) : !known(g).length),
  BARE = "No place has a number yet";
export const places: Form = {
  id: "places",
  offers,
  fromFile(o, told, m) {
    const t = m.tables.find((q) => q.id === o.table);
    return !t ? { miss: "no such table" } : (o.set?.map === "ground" ? groundFrom : squaresFrom)(o, told, m, t);
  },
  /** Most of a table's places copied out with their numbers: the map of all of them is drawn, where every copied number is the one on its square. */
  fromCopied(p, paper) {
    if (p.kind !== "dots" || p.across.length > 1 || p.rows.length < 7 || p.rows.some((r) => !r.cells[0])) return null;
    for (const t of paper.m.tables)
      for (const o of squareOffers(t, paper.m)) {
        const made = squaresFrom(o, { title: p.title, strong: p.strong, measure: p.measure, rowIs: p.rowIs, rowsAre: p.rowsAre }, paper.m, t);
        if ("miss" in made) continue;
        const at = new Map(known(new Graph(made.g.recipe, made.g.data!)).map((q) => [q.name, q.v])),
          id = placed(t)!.set.id;
        if (p.rows.length * 2 < at.size) continue;
        if (
          p.rows.every((r) => {
            const v = at.get(placeIn(id, r.name)?.name ?? ""),
              c = r.cells[0]!;
            return v !== undefined && Math.abs(v - c.v) <= 0.5 * 10 ** -c.dp + 1e-9;
          })
        )
          return made;
      }
    return null;
  },
  facts: (g) => (bare(g) ? [] : (scaled(g) ? factsGround : factsSquares)(g)),
  draw: (s, g) => (scaled(g) ? drawGround : drawSquares)(s, places, g),
  tile: (s, g) => (scaled(g) ? tileGround : tileSquares)(s, places, g),
  key: (g) => (bare(g) || scaled(g) ? [] : keySquares(g)),
  count: (g, brief) => (scaled(g) ? countGround : countSquares)(g, brief),
  speak: (g) => (bare(g) ? `${BARE}.` : (scaled(g) ? speakGround : speakSquares)(g)),
  table: (g) =>
    bare(g)
      ? {
          heads: [cap(String(g.r.names.row ?? "place")), "Number"],
          rows: Array.from({ length: g.n }, (_, i) => [word(g, "name", i) || String(i + 1), "No figure"]),
        }
      : (scaled(g) ? tableGround : tableSquares)(g),
  press: (g, k) => (scaled(g) ? pressGround : pressSquares)(g, k),
  own: (g) => (bare(g) ? BARE : (scaled(g) ? ownGround : ownSquares)(g)),
  means: (g, a) => (scaled(g) ? wrongGround : wrong)(g, a.title ?? titleOf(g)),
};
