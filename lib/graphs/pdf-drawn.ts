import type { Doc, Graph } from "./drawn";
import { HOLE } from "./drawn/signs";
import { CROWDED, MOST, STEPS, whyNot } from "./drawn/reasons";
import type { Drawn, Part, Ring, Rings, TheirAxis, Theirs } from "./rings";
import { dayOf } from "./theirs";
import { headingUnit, isUnit, squash } from "./num";
import { stepOf, valueOf } from "./seen";
import { GRID_ROWS, type RawTable, type ReadFile } from "./read";

/** The graphs drawn in a PDF, read or not. */
export async function graphsIn(pdf: Doc): Promise<Graph[]> {
  const { getResolvedPDFJS } = await import("unpdf"),
    { extractGraphs } = await import("./drawn"),
    { OPS } = await getResolvedPDFJS();
  return (await extractGraphs(pdf, OPS)).graphs;
}
/** Where graphs stand whose numbers and words are surely a graph's own, so that no table is made of them. */
export const lettered = (graphs: Graph[]) =>
  graphs.flatMap((g) =>
    g.whole && (g.status === "read" || [g.x, g.y].every((a) => a && a.scale && a.from !== "labels")) ? [{ page: g.page, box: g.whole }] : [],
  );

/** Graphs read back out of a PDF's own drawing, with the reader in drawn/, as tables; and the ones that stay the student's own picture, each with its reason. */
export function drawnIn(graphs: Graph[], file: string, out: ReadFile): void {
  for (const g of graphs) {
    const t = g.status === "read" ? figureTable(g, file, out.tables) : null;
    if (t) {
      out.tables.push(t);
      out.grids!.push({
        name: `${file}, ${t.from.part}`,
        from: t.from,
        cells: [t.head, ...t.rows.slice(0, GRID_ROWS - 1)],
        at: Array.from({ length: Math.min(GRID_ROWS, t.rows.length + 1) }, (_, k) => k + 1),
        n: t.rows.length + 1,
      });
    } else
      (out.stays ??= []).push({
        part: partOf(g),
        page: g.page,
        wide: g.wide!,
        box: g.whole!,
        why: whyNot(g.status === "read" ? [crowded(g) ? CROWDED : STEPS] : g.blockers),
      });
  }
  const stays = out.stays ?? [];
  // The first few by name, and the rest as a number: a long report can hold fifty.
  for (const s of stays.slice(0, 4))
    out.problems.push(`The graph on ${s.part.replace(/ on page/, ", page")} of ${file} stays as your own picture. ${s.why}`);
  if (stays.length > 4)
    out.problems.push(
      `${stays.length - 4} more ${stays.length > 5 ? "graphs" : "graph"} in ${file} ${stays.length > 5 ? "stay" : "stays"} as your own ${stays.length > 5 ? "pictures" : "picture"}.`,
    );
}

type Figure = Omit<Graph, "blockers"> & { blockers?: string[] };
/** Which figure of the report it is, by the report's own number where its caption has one. */
export const partOf = (g: Pick<Graph, "page" | "caption">): string => {
  // "Figure 1: Figure 5. Tides at the pier": the first is the program's own count, and the second is what the report calls it.
  const chain = /^\s*(?:fig(?:ure|\.)?\s*\d+(?:\.\d+)?\s*[:.]\s*)+(?=fig(?:ure|\.)?\s*\d)/i.exec(g.caption ?? "")?.[0].length ?? 0,
    no = /fig(?:ure|\.)?\s*(\d+(?:\.\d+)?)/i.exec((g.caption ?? "").slice(chain))?.[1];
  return no ? `figure ${no} on page ${g.page}` : `page ${g.page}`;
};

/** What a unit is a measure of, for a key whose names are only numbers with their units. */
const MEASURES: [RegExp, string][] = [
  [/^(?:°\s?[CF]|℃|℉|K)$/, "Temperature"],
  [/^(?:[mµun]?g|[mµunk]?mol)\s?(?:\/|\s?per\s?)\s?[md]?[Ll](?:⁻¹|-1)?$|^[mµun]?M$|^pp[mb]$/, "Concentration"],
  [/^(?:s|secs?|seconds?|mins?|minutes?|h|hrs?|hours?|days?|weeks?|months?|years?)$/i, "Time"],
  [/^(?:mV|V|kV|volts?)$/, "Voltage"],
  [/^(?:[kMG]?Hz)$/, "Frequency"],
  [/^(?:k?Pa|M?Pa|bar|mbar|atm|psi|mmHg)$/, "Pressure"],
  [/^W\s?\/\s?m(?:²|\^?2)$/, "Light"],
  [/^(?:nm|mm|cm|m|km)$/, "Length"],
  [/^(?:kg|g|mg)$/, "Mass"],
  [/^rpm$/i, "Speed"],
  [/^k?N$/, "Force"],
];
const MONTH = /^(?:jan|feb|mar|apr|may|june?|july?|aug|sept?|oct|nov|dec)[a-z]*\.?$/i,
  DATE = /^(?:\d{1,2}(?:st|nd|rd|th)?\s+)?(?:jan|feb|mar|apr|may|june?|july?|aug|sept?|oct|nov|dec)[a-z]*\.?(?:\s+\d{1,2},?)?(?:\s+\d{4})?$/i;

/** What the names in a key are names of: what the key is headed, else what all its names say, else what the caption says; "Set" when nothing does. */
export function setsCalled(names: string[], keyTitle: string | undefined, caption: string | null | undefined, taken: string[]): string {
  const free = (s: string) => s && s.length <= 32 && /[a-z]{2}/i.test(s) && !taken.some((t) => t.toLowerCase() === s.toLowerCase()),
    cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1),
    ok = (s: string | undefined) =>
      s && free(squash(s))
        ? cap(
            squash(s)
              .replace(/[_:]+$/, "")
              .replace(/_/g, " "),
          )
        : undefined;
  const title = ok(keyTitle);
  if (title) return title;
  const all = names.map(squash);
  if (all.every((n) => /^(?:19|20)\d\d$/.test(n)) && free("Year")) return "Year";
  if (all.every((n) => MONTH.test(n)) && free("Month")) return "Month";
  if (all.every((n) => DATE.test(n)) && free("Date")) return "Date";
  const first = all.map((n) => /^([A-Za-z][a-z]+)\s+(?:[A-Z]|\d+|[ivx]+)$/.exec(n)?.[1]);
  if (first[0] && first.every((w) => w === first[0]) && free(first[0])) return cap(first[0]);
  if (all.every((n) => /^(?:male|female|men|women|boys?|girls?|man|woman|m|f)s?$/i.test(n)) && free("Sex")) return "Sex";
  const units = all.map((n) => /^[-\u2212]?\d[\d.,]*\s*(\S.*)$/.exec(n)?.[1]?.trim());
  if (units[0] && units.every((u) => u === units[0])) {
    const m = MEASURES.find(([re]) => re.test(units[0]!))?.[1];
    if (m && free(m)) return m;
  }
  const by = /\b(?:for|by|of|at|in) (?:each|every)(?: of the (?:two|three|four|five|six|seven|eight))?\s+([a-z]{3,16})\b/i.exec(caption ?? "")?.[1];
  return ok(by) ?? "Set";
}

const crowded = (g: Figure) => g.series.reduce((n, s) => n + (s.points?.length ?? 0), 0) > MOST;

/** The heading over these very names in another table of the same file, where only one heading is over them. */
function inTables(names: string[], tables: readonly RawTable[], taken: string[]): string | undefined {
  const heads = new Set(
    tables.flatMap((t) =>
      t.from.kind === "pdf-figure"
        ? []
        : t.head.filter((_, c) => {
            const cells = new Set(t.rows.map((r) => squash(r[c] ?? "")));
            return names.every((n) => cells.has(squash(n)));
          }),
    ),
  );
  const [one] = heads;
  return heads.size === 1 && one && one.length <= 32 && /[a-z]{2}/i.test(one) && !taken.includes(one) ? one : undefined;
}

/** A table of a graph's readings, with a ring for each at its own place on the page; null when it holds nothing that can be a table. */
export function figureTable(g: Figure, file: string, others: readonly RawTable[] = []): RawTable | null {
  // A straight line of two points is a trend or a limit the person drew. It isn't a reading, and nor is a curve fitted through dots.
  const { kept, dropped, picked } = withoutHighlights(g.series),
    dotted = kept.some((s) => s.kind === "points"),
    fitted = (s: Graph["series"][number]) => s.kind === "straight line" || (dotted && s.kind === "curve"),
    fits = kept.filter((s) => !fitted(s) && (s.points ?? s.bars ?? s.bins ?? s.boxes)?.length);
  let sets = fits;
  if (!sets.length || g.series.some((s) => s.steps) || crowded(g)) return null;
  const many = sets.length > 1,
    first = sets[0]!,
    named = sets.every((s) => s.bars || s.boxes),
    /** What the graph itself calls each set. The table below needs a name for every one, and a redraw is never given one the student didn't write. */
    own = many ? sets.map((s) => s.name ?? "") : [""];
  // Sets the graph doesn't name are numbered, so that two lines never run into one.
  const kind = sets.every((s) => s.kind === "line" || s.kind === "curve") ? "Line" : "Set",
    unnamed = many && sets.every((s) => !s.name);
  if (unnamed) sets = sets.map((s, i) => ({ ...s, name: `${kind} ${i + 1}` }));
  else if (many && sets.some((s) => !s.name)) {
    // two sets the key leaves out are two sets still
    const nameless = sets.filter((s) => !s.name).length;
    sets = sets.map((s, i) => ({ ...s, name: s.name ?? (nameless > 1 ? `${kind} ${i + 1}` : "Not named") }));
  }
  if (sets.some((s) => !!s.boxes !== !!first.boxes || !!s.bins !== !!first.bins)) return null;

  // Bars on their side have their names up the side, so the axes change places.
  const lying = !!g.sideways,
    [across, up] = lying ? [g.y, g.x] : [g.x, g.y],
    [acrossSaid, upSaid] = lying ? [g.yLabel, g.xLabel] : [g.xLabel, g.yLabel];
  const years = (across?.scale === "linear" || across?.scale === "date") && /^years?$/i.test(squash(acrossSaid ?? ""));
  const x = headed(acrossSaid, across?.scale === "category" || named ? "Name" : across?.scale === "date" && !years ? "Date" : "Across", across?.unit),
    // a graph with one line often says what it shows in the key alone
    y0 = headed(upSaid, first.bins ? "How many" : !many && first.name && first.name.length <= 32 ? first.name : "Value", up?.unit),
    y = y0 === x ? `${y0} (up)` : y0;
  const names = sets.map((s) => s.name ?? ""),
    said = many ? setsCalled(names, g.keyTitle, g.caption ?? g.title, [x, y]) : "",
    group = said === "Set" && !unnamed ? (inTables(names, others, [x, y]) ?? said) : unnamed ? kind : said;

  const marks: Ring[] = [],
    rows: string[][] = [],
    text = (v: string | number) => String(v),
    ring = (row: number, col: number, p: number[] | undefined) => p && marks.push({ row, col, x: p[0]!, y: p[1]! });
  const base = { rows, marks };
  const made = first.boxes ? boxRows(sets, base, { x, y, group }, text, ring) : markRows(sets, base, { x, y, group }, text, ring);

  const caption = squash(g.caption ?? "") || squash(g.title ?? ""),
    from = { kind: "pdf-figure" as const, file, part: partOf(g) },
    rings: Rings = { page: g.page, wide: g.wide ?? 1, box: g.whole ?? [0, 0, 1, 1], fine: g.fine ?? {}, marks };
  return {
    from,
    head: made.head.map(plain),
    rows: rows.map((r) => r.map(plain)),
    ...(caption ? { caption } : {}),
    ...(g.caption && g.title ? { over: [squash(g.title)] } : {}),
    ...(made.errors ? { errors: made.errors } : {}),
    notes: notesOf(
      g,
      sets.length < kept.length,
      unnamed && kind.toLowerCase(),
      dropped > 0,
      y,
      up?.scale === "linear" ? (lying ? g.fine?.x : g.fine?.y) : undefined,
    ),
    confirm: true,
    rings,
    ...shapeOf(g, sets, made, own, kept.filter(fitted), picked),
  };
}

/** A curve in as many corners as the eye needs. */
const thinned = (p: [number, number][]): [number, number][] =>
  p.length <= 40 ? p : Array.from({ length: 40 }, (_, i) => p[Math.round((i * (p.length - 1)) / 39)]!);

/** How the graph itself was drawn, so that a redraw can keep its shape: its kind, its scales, its order and its lines. Nothing where the page doesn't say enough. */
function shapeOf(g: Figure, sets: Sets, made: Made, own: readonly string[], fits: Sets, picked: boolean): { theirs?: Theirs } {
  const lying = !!g.sideways,
    many = sets.length > 1,
    axis = (a: Figure["x"]): TheirAxis | null => {
      if (!a?.scale) return null;
      if (a.scale === "category") {
        if (!a.names || a.spots?.length !== a.names.length) return null;
        return { scale: "names", ends: [0, 1], names: a.names.map((name, i) => ({ name: plain(name), at: a.spots![i]! })) };
      }
      const [lo, hi] = [a.min, a.max].map((v) => (typeof v === "string" ? dayOf(v) : (v ?? NaN)));
      if (![lo, hi].every(Number.isFinite) || lo === hi) return null;
      return { scale: a.scale === "log" ? "tens" : a.scale === "date" ? "dates" : "numbers", ends: [lo!, hi!] };
    },
    x = axis(g.x),
    y = axis(g.y);
  if (!x || !y || !g.shape) return {};
  const [along, up] = lying ? [y, x] : [x, y],
    err = made.errors ? (made.head.includes("Error up") ? (["up", "down"] as const) : (["err"] as const)) : [],
    places: Theirs["places"] = [],
    joins: Theirs["joins"] = [],
    loose: NonNullable<Theirs["loose"]> = [],
    left = (re: RegExp) => g.notes.some((n) => re.test(n)),
    // What the reader leaves out and says so. A picture without it is another picture.
    missing = [
      ...(left(/shaded/) ? ["a shaded area"] : []),
      ...(left(/^points differ in size/) ? ["dots of different sizes"] : []),
      ...(left(/coloured by another value/) ? ["dots coloured by a second measure"] : []),
      ...(left(/^a mark in each box/) ? ["a mark in each box"] : []),
      ...(left(/^lines from the axis up to the points/) ? ["lines from the axis up to its marks"] : []),
      ...(left(/^words beside the points/) ? ["names beside its dots"] : []),
      ...(g.offAxis ? ["readings that run off its edge"] : []),
      ...(picked ? ["some of its marks picked out from the others"] : []),
      ...(g.notes.some((n) => /^an arrow in the graph/.test(n)) ? ["an arrow that points at something"] : []),
    ];
  let row = 0;
  const all = sets.map((s, at) => {
    const n = (s.points ?? s.bars ?? s.bins ?? s.boxes)!.length,
      rows = Array.from({ length: n }, (_, i) => row + i),
      put = (i: number, part: Part, p: number[] | null | undefined) => p && places.push({ row: row + i, part, x: p[0]!, y: p[1]! }),
      drawn: Drawn = s.boxes
        ? "boxes"
        : s.bins
          ? "bins"
          : s.bars
            ? g.pieces
              ? "pieces"
              : "bars"
            : s.kind === "line" || s.kind === "curve"
              ? s.shape
                ? "line with marks"
                : "line"
              : "dots";
    for (const i of rows.keys()) {
      put(i, "v", s.own?.at?.[i]);
      s.own?.fives?.[i]?.forEach((p, k) => put(i, `b${k}` as Part, p));
      const arm = s.own?.arms?.[i];
      if (s.own?.loose?.[i]?.length && arm) {
        put(i, "w0", arm[0]);
        put(i, "w1", arm[1]);
        s.own.loose[i]!.forEach(([x, y]) => loose.push({ row: row + i, x, y }));
      }
      const e = s.own?.ends?.[i];
      if (e) {
        put(i, "lo", e[0]);
        put(i, "hi", e[1]);
      }
      if (i && drawn.startsWith("line") && !s.breaks?.includes(i)) joins.push([row + i - 1, row + i]);
    }
    row += n;
    const way = s.own?.way,
      by = way ? Math.max(1, Math.ceil(way.length / 150)) : 1,
      path = way?.filter((_, i) => i % by === 0 || i === way.length - 1);
    return {
      name: plain(own[at] ?? ""),
      drawn,
      rows,
      ...(s.dash && drawn.startsWith("line") ? { dash: s.dash } : {}),
      ...(path && path.length > n && !s.breaks?.length ? { path: path as [number, number][] } : {}),
    };
  });
  if (!places.length) return {};
  // The key names the bars as they stand beside each other, from the left or from the top.
  if (g.shape && all.length > 1 && all.every((s) => s.drawn === "bars" || s.drawn === "boxes")) {
    const by = new Map(places.map((p) => [`${p.row}|${p.part}`, p])),
      mid = (s: (typeof all)[number]) =>
        s.rows.reduce((q, r) => q + ((by.get(`${r}|v`) ?? by.get(`${r}|b2`))?.[lying ? "y" : "x"] ?? 0), 0) / Math.max(1, s.rows.length);
    if (all.every((s) => s.rows.length === all[0]!.rows.length)) all.sort((a, b) => mid(a) - mid(b));
  }
  // The line through dots and the limits across the plot are no readings, and the picture is another one without them.
  const share = (a: TheirAxis, v: string | number): number => {
      const f = a.scale === "tens" ? Math.log10 : (q: number) => q,
        [lo, hi] = a.ends.map(f) as [number, number];
      return (f(typeof v === "string" ? dayOf(v) : v) - lo) / (hi - lo);
    },
    inside = (v: number) => v > 0.002 && v < 0.998,
    guides = [
      ...fits.map((s) => ({ name: s.name ?? "", pts: thinned(s.own?.at ?? []), dash: s.dash })),
      ...(g.rules ?? []).flatMap((r) => {
        const [k, v] = r.y !== undefined ? (["y", r.y] as const) : (["x", r.x] as const),
          a = k === "y" ? y : x;
        if (v === undefined || a.scale === "names") return [];
        const p = share(a, v);
        // Bars stand on nought, and ours have their own line there.
        if (!inside(p) || (!r.name && v === 0 && sets.some((s) => s.bars || s.bins))) return [];
        return [
          {
            name: r.name ?? "",
            dash: r.dash,
            pts: (k === "y"
              ? [
                  [0, 1 - p],
                  [1, 1 - p],
                ]
              : [
                  [p, 0],
                  [p, 1],
                ]) as [number, number][],
          },
        ];
      }),
    ].filter((q) => q.pts.length > 1);
  const five = ["b0", "b1", "b2", "b3", "b4"] as const,
    /** The words along an axis as they were written, with the unit its numbers carry where the words give none. */
    words = (said: string | null | undefined, unit: string | undefined): string => {
      const t = plain(squash(said ?? ""));
      return !unit || headingUnit(t).unit ? t : t ? `${t} (${unit})` : unit;
    },
    [alongSaid, upSaid] = lying ? [words(g.yLabel, g.y?.unit), words(g.xLabel, g.x?.unit)] : [words(g.xLabel, g.x?.unit), words(g.yLabel, g.y?.unit)],
    { printed, rest } = wordsAt(g, made, up, lying, places);
  return {
    theirs: {
      lying,
      wide: g.shape,
      along,
      up,
      cols: sets[0]!.boxes ? ["at", ...(many ? (["set"] as const) : []), ...five] : ["at", "v", ...err, ...(many ? (["set"] as const) : [])],
      sets: all,
      joins,
      titles: { along: alongSaid, up: upSaid },
      ...(many && g.keyTitle ? { heading: plain(squash(g.keyTitle)) } : {}),
      ...(guides.length
        ? { guides: guides.map(({ name, pts, dash }) => ({ ...(name ? { name: plain(name) } : {}), pts, ...(dash ? { dash } : {}) })) }
        : {}),
      ...(printed.length ? { printed } : {}),
      ...(rest.length ? { words: rest } : {}),
      ...(loose.length ? { loose } : {}),
      ...(left(/^the boxes differ in width/) ? { uneven: true as const } : {}),
      ...(missing.length ? { missing } : {}),
      ...(g.base !== undefined && Number.isFinite(g.base) && sets.some((s) => s.bars || s.bins) ? { base: g.base } : {}),
      places,
    },
  };
}

/** The words on the plot: a number right beside a reading of that size is the reading, as the student wrote it, and the rest are words of their own. */
function wordsAt(
  g: Figure,
  made: Made,
  up: TheirAxis,
  lying: boolean,
  places: Theirs["places"],
): { printed: NonNullable<Theirs["printed"]>; rest: string[] } {
  const printed: NonNullable<Theirs["printed"]> = [],
    rest: string[] = [],
    f = up.scale === "tens" ? Math.log10 : (v: number) => v,
    [lo, hi] = up.ends.map(f) as [number, number],
    fine = (lying ? g.fine?.x : g.fine?.y) ?? 0,
    marks = places.filter((p) => p.part === "v"),
    taken = new Set<number>();
  for (const w of g.words ?? []) {
    const text = plain(squash(w.text)),
      v = up.scale === "dates" || made.errors ? NaN : valueOf(text),
      by = marks
        .filter(
          (p) =>
            !taken.has(p.row) &&
            Math.abs(f(v) - (lo + (lying ? p.x : 1 - p.y) * (hi - lo))) <= Math.max(2 * fine, 0.6 * stepOf(text), 0.004 * Math.abs(hi - lo)),
        )
        .map((p) => ({ row: p.row, far: Math.hypot((p.x - w.at[0]) * (g.shape ?? 1), p.y - w.at[1]) }))
        .sort((a, b) => a.far - b.far)[0];
    if (!Number.isNaN(v) && by && by.far < 0.16) {
      taken.add(by.row);
      printed.push({ row: by.row, text });
    } else if (text) rest.push(text);
  }
  return { printed, rest };
}

/** A sign the file paints as a shape we don't know shows as a question mark, never as an empty box. */
const plain = (s: string) => s.replaceAll(HOLE, "?");

type Sets = Graph["series"];
/**
 * A set of dots that all stand on readings of other sets says nothing the others don't: it is their markers, the same dots
 * painted twice, or a few of them picked out.
 */
function withoutHighlights(all: Sets): {
  kept: Sets;
  dropped: number;
  /** A few of the dots had a second mark on them, which said something about them. */ picked: boolean;
} {
  const near = (a: number[], b: number[]) => Math.abs(a[0]! - b[0]!) < 0.0006 && Math.abs(a[1]! - b[1]!) < 0.0006;
  let kept = all,
    picked = false;
  for (const s of all) {
    if (s.kind !== "points" || !s.at?.length || s.error?.some(Boolean) || s.errorY?.some(Boolean) || s.errorX?.some(Boolean)) continue;
    const others = kept.filter((o) => o !== s && o.at?.length && o.kind !== "straight line" && o.kind !== "curve");
    // dots with a name of their own say something, unless they stand on every reading there is
    if (s.name && s.at.length < 0.9 * others.reduce((n, o) => n + o.at!.length, 0)) continue;
    if (others.length && s.at.every((p) => others.some((o) => o.at!.some((q) => near(p, q))))) {
      const covered = (o: Sets[number]) => o.at!.every((q) => s.at!.some((p) => near(p, q)));
      // Dots on every reading are the markers of the lines below them.
      kept = kept
        .filter((o) => o !== s)
        .map((o) => (o.kind === "line" && !o.shape && o.at?.length && covered(o) ? { ...o, shape: s.shape ?? "circle" } : o));
      if (others.some((o) => o.at!.some((q) => s.at!.some((p) => near(p, q))) && !o.at!.every((q) => s.at!.some((p) => near(p, q))))) picked = true;
    }
  }
  // and the other way about: dots that carry error bars, with a plain line through exactly those dots
  for (const s of kept) {
    if (s.kind !== "points" || s.name || !s.at?.length || !(s.error ?? s.errorY)?.some(Boolean)) continue;
    const line = kept.find(
      (o) =>
        o.kind === "line" &&
        !o.name &&
        !(o.error ?? o.errorY)?.some(Boolean) &&
        o.at?.length === s.at!.length &&
        o.at.every((p) => s.at!.some((q) => near(p, q))),
    );
    if (line) kept = kept.filter((o) => o !== line);
  }
  return { kept, dropped: all.length - kept.length, picked };
}
type Base = { rows: string[][]; marks: Ring[] };
type Heads = { x: string; y: string; group: string };
type Made = { head: string[]; errors?: (string | undefined)[] };
type Text = (v: string | number) => string;
type Put = (row: number, col: number, p: number[] | undefined) => unknown;

/** Five numbers a group, under headings that say which is which (forms/boxes.ts reads them). */
function boxRows(sets: Sets, { rows }: Base, { x, y, group }: Heads, text: Text, ring: Put): Made {
  const { short: name, unit } = headingUnit(y),
    say = (part: string) => {
      const whole = `${name === "Value" ? part : `${name} ${part.toLowerCase()}`}${unit ? ` (${unit})` : ""}`;
      return whole.length <= 40 ? whole : `${part}${unit ? ` (${unit})` : ""}`;
    };
  for (const s of sets)
    s.boxes!.forEach(([k, ...five], i) => {
      five.forEach((_, c) => ring(rows.length, c + (group ? 2 : 1), s.fives?.[i]?.[c]));
      rows.push([k, ...(group ? [s.name ?? ""] : []), ...five.map(text)]);
    });
  return {
    head: [x === "Name" ? "Group" : x, ...(group ? [group] : []), ...["Lowest", "Lower quarter", "Median", "Upper quarter", "Highest"].map(say)],
  };
}

/** A row for each reading: where it stands, how high it is, its error, and its set. */
function markRows(sets: Sets, { rows }: Base, { x, y, group }: Heads, text: Text, ring: Put): Made {
  const spans = (s: Sets[number]) => s.error ?? s.errorY,
    err = sets.some((s) => spans(s)?.some(Boolean));
  // An error that is as long down as up is one number.
  const even = sets.every((s) => {
    const v = s.points ?? s.bars ?? [];
    return (spans(s) ?? []).every((e, i) => !e || Math.abs(+e[1] + +e[0] - 2 * +v[i]![1]) <= 0.02 * Math.abs(+e[1] - +e[0]));
  });
  const trim = (v: number) => Number(v.toPrecision(6));
  for (const s of sets) {
    const list: [string | number, string | number][] = s.bins
      ? s.bins.map(([a, b, v]) => [`${text(a)} to ${text(b)}`, v])
      : (s.points ?? s.bars ?? []);
    list.forEach(([a, v], i) => {
      const e = spans(s)?.[i],
        half = e && trim((+e[1] - +e[0]) / 2),
        n = rows.length;
      ring(n, 1, s.at?.[i]);
      if (e && even) ring(n, 2, s.ends?.[i]?.[1]);
      else if (e) [0, 1].forEach((k) => ring(n, 3 - k, s.ends?.[i]?.[k]));
      rows.push([
        text(a),
        text(v),
        ...(!err ? [] : even ? [e ? String(half) : ""] : e ? [String(trim(+e[1] - +v)), String(trim(+v - +e[0]))] : ["", ""]),
        ...(group ? [s.name ?? ""] : []),
      ]);
    });
  }
  const bars = !err ? [] : even ? ["Error"] : ["Error up", "Error down"];
  return {
    head: [x, y, ...bars, ...(group ? [group] : [])],
    ...(err ? { errors: [undefined, undefined, ...bars.map(() => y), ...(group ? [undefined] : [])] } : {}),
  };
}

/** An axis's title, with the unit its numbers carry where the title gives none: 10%, £5. */
function headed(said: string | null | undefined, or: string, unit: string | undefined): string {
  const own = squash(said ?? ""),
    // "°C" by itself is a unit with no name
    // and a letter by itself is what the graph calls it: K, p, t
    t = (own && isUnit(own) && !/^\p{L}$/u.test(own) ? `${or} (${own})` : own) || or,
    whole = unit && !headingUnit(t).unit ? `${t} (${unit})` : t;
  return whole.length <= 40 ? whole : t.slice(0, 40);
}

/** What the page says of the reading: where the numbers came from, how fine they are, and what was left behind. */
function notesOf(g: Figure, trend: boolean, unnamed: string | false, marked: boolean, y: string, fine: number | undefined): string[] {
  const out: string[] = [],
    { unit } = headingUnit(y),
    has = (re: RegExp) => g.notes.some((n) => re.test(n));
  out.push(
    `These numbers were read off ${/^fig/.test(partOf(g)) ? partOf(g) : `the graph on ${partOf(g)}`}${fine ? `, each to within about ${Number(fine.toPrecision(1))}${unit ? ` ${unit}` : ""}` : ""}.`,
  );
  if (trend) {
    const n = g.series.filter((s) => s.kind === "straight line" || s.kind === "curve").length;
    out.push(
      n === 1
        ? "The line drawn through the readings is left out, because it isn't a reading itself."
        : "The lines drawn with the readings are left out, because they aren't readings themselves.",
    );
  }
  if (marked) out.push("Some dots stand right on other readings, so they are counted once.");
  if (unnamed) out.push(`The graph doesn't name its ${unnamed}s, so they are numbered in the order they were drawn.`);
  if (g.loose)
    out.push(
      `${g.loose === 1 ? "One loose dot stands" : `${g.loose} loose dots stand`} beyond the lines of the boxes. The furthest dot each way counts as its group's lowest or highest, and any others are left out.`,
    );
  if (has(/^a mark in each box/)) out.push("A small mark in each box is left out, because the graph doesn't say what it shows.");
  if (g.offAxis)
    out.push(
      `At least ${g.offAxis === 1 ? "one reading runs" : `${g.offAxis} readings run`} off the edge of the graph, so ${g.offAxis === 1 ? "it isn't" : "they aren't"} here.`,
    );
  const scale = g.notes.map((n) => /^([xy]) axis is in (.+)$/.exec(n)).find(Boolean);
  if (scale) out.push(`The numbers ${scale[1] === "x" ? "along the bottom" : "up the side"} are in ${scale[2]!.replace(/[()]/g, "").trim()}.`);
  if (has(/shaded/)) out.push("A shaded area on the graph is left out.");
  if (has(/coloured by another value/)) out.push("The dots differ in colour too, and what the colours stand for isn't in this table.");
  for (const r of g.rules ?? []) if (r.name) out.push(`The line across the graph called "${r.name}" stands at ${r.y ?? r.x} and is left out.`);
  return out;
}
