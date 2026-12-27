import { find, withKind, pulls, type Spots } from "./placed-read";
import { markIs } from "./one-mark";
import {
  about,
  answers,
  cap,
  dark,
  dots,
  EDGE,
  fine,
  finish,
  fitRows,
  footAxis,
  inside,
  kept,
  list,
  low,
  mean,
  number,
  r1,
  scale,
  set,
  short,
  squash,
  take,
  ticks,
  tickSize,
  titleOf,
  under,
  word,
  BIG,
  LEAD,
  plural,
} from "./kit";
import type { Line } from "@/components/graphs/draw/scene";
import type { Form, Graph, Made, Material, Offer, Scene, Shade, Table, Told, Vouched } from "./types";

/**
 * Cases placed by two worked-out numbers, so that like stands by like: components, ordinations, maps, and the vowels of a language. A fine line joins each case to the
 * middle of its own group, so a group shows as a burst and a stray as a long line that leaves it. How many stand nearest their own group's middle is worked out
 * from the rows. One step is as long up the picture as along it, since only the distances mean anything; the vowels are drawn as phoneticians draw them, both scales backwards.
 *
 * On the recipe: `set.way`, `set.first` and `set.second` (what the scales are called), `set.holds` (how much of what varies each holds), `set.named` (the cases the
 * write-up picks out), `set.joined` (the same things placed twice), and `set.pull`, what goes with a place on each scale.
 */
type Case = { i: number; name: string; x: number; y: number; by: number; /** The group whose middle it stands nearest. */ to: number };
type All = {
  C: Case[];
  levels: string[];
  mid: ([number, number] | null)[];
  /** What one step along and one up are worth, so that a distance is the one drawn. */ sx: number;
  sy: number;
};
const way = (g: Graph) => set<string>(g, "way", "parts"),
  joined = (g: Graph) => set(g, "joined", false),
  WIDE = 1.35;
const ALL = new WeakMap<Graph, All>();
function all(g: Graph): All {
  const had = ALL.get(g);
  if (had) return had;
  const X = g.val("x"),
    Y = g.val("y"),
    b = g.col("by"),
    levels = b?.levels ?? [],
    C: Case[] = X.flatMap((x, i) => {
      const y = Y[i],
        l = b?.v?.[i];
      return x === null || y === null || y === undefined
        ? []
        : [{ i, name: word(g, "name", i), x, y, by: l === null || l === undefined ? -1 : l, to: -1 }];
    });
  const far = (v: number[]) => Math.max(...v) - Math.min(...v) || 1,
    vowel = way(g) === "vowel",
    sx = vowel && C.length ? far(C.map((c) => c.x)) / WIDE : 1,
    sy = vowel && C.length ? far(C.map((c) => c.y)) : 1;
  const mid = levels.map((_, l): [number, number] | null => {
    const q = C.filter((c) => c.by === l);
    return q.length ? [mean(q.map((c) => c.x)), mean(q.map((c) => c.y))] : null;
  });
  for (const c of C) {
    let d = Infinity;
    mid.forEach((m, l) => {
      if (!m) return;
      const k = Math.hypot((m[0] - c.x) / sx, (m[1] - c.y) / sy) - (l === c.by ? 1e-9 : 0);
      if (k < d) {
        d = k;
        c.to = l;
      }
    });
  }
  const out = { C, levels, mid, sx, sy };
  ALL.set(g, out);
  return out;
}
/** Whether there are groups to be near to: two or more, and not the same things placed twice. */
const grouped = (g: Graph) => !joined(g) && all(g).mid.filter(Boolean).length > 1;
const strays = (g: Graph): Case[] => (grouped(g) ? all(g).C.filter((c) => c.by >= 0 && c.to !== c.by) : []),
  sorted = (g: Graph): Case[] => all(g).C.filter((c) => c.by >= 0);
const gap = (g: Graph, a: { x: number; y: number }, b: { x: number; y: number }): number => {
  const { sx, sy } = all(g);
  return Math.hypot((a.x - b.x) / sx, (a.y - b.y) / sy);
};
/** What the groups are called: "style". */
const kindOf = (g: Graph): string => {
    const n = low(g.name("by")).replace(/\s*\([^)]*\)$/, "");
    return n && !/\s|s$/.test(n) ? n : "group";
  },
  rowOf = (g: Graph) => g.r.names.row ?? "case",
  rowsOf = (g: Graph) => g.r.names.rows ?? "cases";
const pairs = (g: Graph): { name: string; a: Case; b: Case; d: number }[] => {
  const { C } = all(g),
    A = C.filter((c) => c.by === 0);
  return A.flatMap((a) => {
    const b = C.find((c) => c.by === 1 && c.name === a.name);
    return b ? [{ name: a.name, a, b, d: gap(g, a, b) }] : [];
  });
};
/** The two cases that stand closest, where every one of them has a name. */
function closest(g: Graph): [Case, Case] | null {
  const { C } = all(g);
  if (C.length > 40 || C.some((c) => !c.name)) return null;
  let best: [Case, Case] | null = null,
    d = Infinity;
  C.forEach((a, i) =>
    C.slice(i + 1).forEach((b) => {
      const k = gap(g, a, b);
      if (k < d) {
        d = k;
        best = [a, b];
      }
    }),
  );
  return best;
}

/* ---------------- what the title is about ---------------- */

const STRAY =
  /\b(?:stray\w*|land(?:s|ed|ing)|near(?:er|est)|wrong (?:group|side|place|style|end)|out of place|mislabel\w*|odd (?:ones?|\w+) out|outliers?|misplaced|among|strayed|end\w* up)\b/i;
type Look = "strong" | "soft" | "quiet" | "pale" | "open";
const hitOf = (l: Look): Shade => (l === "strong" || l === "soft" ? l : "quiet");
/** The groups a title names, in the order it names them. */
const groupsIn = (g: Graph, t = titleOf(g)): number[] => {
  const { levels } = all(g),
    T = t.toLowerCase();
  return levels
    .map((l, k) => {
      const one = l.toLowerCase(),
        at = Math.max(T.indexOf(one), one.length > 4 ? T.indexOf(one.replace(/s$/, "")) : -1),
        few = at < 0 && about(levels, t, []).includes(l) ? T.length : at;
      return { k, at: few };
    })
    .filter((q) => q.at >= 0)
    .sort((a, b) => a.at - b.at)
    .map((q) => q.k);
};
const casesIn = (g: Graph, t = titleOf(g)): Case[] => {
  const { C } = all(g);
  return C.filter((c) => c.name.length > 1 && new RegExp(`(?:^|[^\\w])${c.name.replace(/[^\w ]/g, ".")}(?![\\w])`, "i").test(t)).slice(0, 4);
};
/** One thing is dark: the title's group, or the strays where they are the finding. The other groups are told apart by greys, and by the lines to their middles. */
function lookOf(g: Graph): { of: (c: Case) => Look; group: (l: number) => Look; stray: boolean } {
  const { levels } = all(g),
    t = titleOf(g),
    named = groupsIn(g),
    hot = casesIn(g),
    out = strays(g),
    stray = out.length > 0 && (STRAY.test(t) || hot.some((c) => out.includes(c))) && out.length < sorted(g).length * 0.3,
    mine = stray && named.length && !/\bown\b/i.test(t) ? named[0]! : -1;
  if (!levels.length) return { of: (c) => (hot.includes(c) || dark(g).includes(c.i) ? "strong" : "soft"), group: () => "soft", stray: false };
  if (joined(g)) {
    const second = named[0] ?? 1;
    return {
      of: (c) => (hot.length && !hot.includes(c) ? (c.by === second ? "soft" : "quiet") : c.by === second ? "strong" : "quiet"),
      group: (l) => (l === second ? (hot.length ? "soft" : "strong") : "quiet"),
      stray: false,
    };
  }
  const first = named[0] ?? -1,
    rest: Look[] = levels.length > 4 ? [] : first >= 0 && named.length < levels.length ? ["quiet", "pale", "open"] : ["quiet", "open", "pale"],
    order = levels.map((_, k) => k).filter((k) => k !== first);
  const base = (l: number): Look =>
    l < 0
      ? "pale"
      : first >= 0 && l === first
        ? stray
          ? "soft"
          : "strong"
        : levels.length > 4
          ? first < 0 || l === named[1]
            ? "soft"
            : "quiet"
          : named.length === 2 && levels.length > 2 && !stray && l === named[1]
            ? "soft"
            : first < 0 && l === big(g)
              ? "soft"
              : (rest[order.filter((k) => first >= 0 || k !== big(g)).indexOf(l)] ?? "quiet");
  return {
    of: (c) => (hot.includes(c) || (!hot.length && stray && out.includes(c) && (mine < 0 || c.by === mine)) ? "strong" : base(c.by)),
    group: base,
    stray,
  };
}
/** The group that stands furthest from the rest, which is the one worth the colour when the title names none. */
function big(g: Graph): number {
  const { mid } = all(g),
    far = mid.map((m, l) =>
      m ? Math.min(...mid.flatMap((q, k) => (q && k !== l ? [gap(g, { x: m[0], y: m[1] }, { x: q[0], y: q[1] })] : []))) : -1,
    );
  return far.indexOf(Math.max(...far));
}

/* ---------------- from the files ---------------- */

const who = (t: Table): string => (/^(?:row|name|id|no|number|label)$/i.test(t.rowName) ? "case" : low(t.rowName)),
  cut = (s: string, n: number) => s.split(" ").slice(0, n).join(" ");
function offers(t0: Table, m: Material): Offer[] {
  const t = withKind(t0, m),
    p = find(t, m);
  if (!p) return [];
  const row = cut(markIs(t, m.wrote ?? m.text, who(t))?.row ?? who(t), 2),
    by = p.parts.by ? cut(low(short(t.cols.find((c) => c.name === p.parts.by)!.say ?? p.parts.by)).replace(/_/g, " "), 2) : "";
  return [
    {
      form: "placed",
      table: t.id,
      parts: p.parts,
      says:
        p.way === "vowel"
          ? `each ${row} placed by its first two resonances, as vowel charts are drawn`
          : `each ${row} placed so that like stands by like${by ? `, by ${by}` : ""}`,
    },
  ];
}
function build(p: Spots, told: Told, t: Table, m: Material): Made {
  const c = (n?: string) => t.cols.find((q) => q.name === n),
    X = c(p.parts.x)!,
    Y = c(p.parts.y)!,
    rows = kept(t).filter((i) => X.num![i] !== null && Y.num![i] !== null && !Number.isNaN(X.num![i]!) && !Number.isNaN(Y.num![i]!)),
    lost = kept(t).length - rows.length,
    data = take(t, p.parts, rows),
    text = m.wrote ?? m.text;
  const mark = told.rowIs && !/^(?:row|id)$/i.test(told.rowIs) ? markIs(t, text, told.rowIs, told.rowsAre) : null,
    row = mark?.row ?? who(t),
    ids = data.cols.find((q) => q.name === "name")?.levels ?? [],
    said = ids.filter(
      (n) =>
        n.length > 1 &&
        (/\d/.test(n) || (/^\p{Lu}/u.test(n) && n.length > 3)) &&
        new RegExp(`(?:^|[^\\w])${n.replace(/[^\w ]/g, ".")}(?![\\w-])`).test(text),
    ),
    pull = pulls(t, X, Y, m);
  const say = (l: [string[], string[]] | undefined, end: string): string[] =>
    l && (l[0].length || l[1].length)
      ? [`${end} goes with ${[l[0].length ? `more ${list(l[0])}` : "", l[1].length ? `less ${list(l[1])}` : ""].filter(Boolean).join(", and ")}.`]
      : [];
  const notes = [
    ...say(pull?.x, p.way === "vowel" ? "Further left" : "Further right"),
    ...say(pull?.y, p.way === "vowel" ? "Further down" : "Further up"),
    ...(lost
      ? [`${lost === 1 ? "One has" : `${number(lost)} have`} no place on the two scales, so there is no dot for ${lost === 1 ? "it" : "them"}.`]
      : []),
  ];
  const plain = (n?: string) => cap(squash((c(n)?.say ?? n ?? "").replace(/_/g, " "))),
    names = {
      x: p.first,
      y: p.second,
      ...(p.parts.by ? { by: plain(p.parts.by) } : {}),
      ...(p.parts.name ? { name: cap(row) } : {}),
      row,
      rows: mark?.rows ?? (told.rowsAre ? low(told.rowsAre) : /s$/.test(row) ? row : plural(row, 2)),
    };
  return finish(
    placed,
    {
      t,
      data,
      y: ["x", "y"],
      names,
      by: p.parts.by ? "by" : "name",
      set: {
        way: p.way,
        ...(p.holds ? { holds: p.holds } : {}),
        ...(p.joined ? { joined: true } : {}),
        ...(said.length && said.length <= 4 && ids.length > 16 ? { named: said } : {}),
      },
      notes,
    },
    mark ? { ...told, rowIs: mark.row, rowsAre: mark.rows } : told,
    text,
  );
}

/* ---------------- how many words there is room for ---------------- */

const LIMIT = 39,
  HOW = 5,
  count = (ts: readonly string[]): number =>
    ts.reduce((n, t) => n + t.split(/\s+/).filter((w) => /[a-z]/i.test(w) && !/^[A-Z]{1,2}\d{1,3}$/.test(w)).length, 0);
const FEW = 16,
  LISTED = 14;
/** So few that each one has its own name beside it. */
const fewOf = (g: Graph): boolean => {
  const { C } = all(g);
  return C.every((c) => c.name) && (joined(g) ? pairs(g).length <= FEW : C.length <= FEW);
};
type Said = { each: string; x: string; y: string; stat: [string, string] | null; note: string };
const noteOf = (g: Graph): { i: number; text: string } | null => {
  const on = g.r.noteOn?.toLowerCase(),
    c = all(g).C.find((q) => on && q.name.toLowerCase() === on);
  return !c || !g.r.note ? null : { i: c.i, text: g.words(g.r.note) };
};
function saidOn(g: Graph, tight = g.brief): Said {
  const { C, levels } = all(g),
    row = rowOf(g),
    t = titleOf(g),
    H = set<number[]>(g, "holds", []),
    vowel = way(g) === "vowel",
    part = way(g) === "parts" || H.length > 0,
    k = strays(g).length,
    n = sorted(g).length,
    note = noteOf(g)?.text ?? "";
  const pc = (v: number) => `${number(v, v < 10 ? 1 : 0)}%`.replace(".0%", "%"),
    nm = (c: string) => g.name(c),
    X = (long: number) =>
      vowel
        ? long > 1
          ? "Second resonance (F2): tongue further back \u2192"
          : "F2: tongue further back \u2192"
        : part
          ? `${nm("x")}${H[0] ? `, ${pc(H[0])}${long ? " of the variation" : ""}` : ""}`
          : "",
    Y = (long: number) => (!vowel && long === 1 && H[1] ? nm("y").split(" ")[0]! + `, ${pc(H[1])}` : Yl(long)),
    Yl = (long: number) =>
      vowel
        ? long > 1
          ? "First resonance (F1): mouth more open \u2193"
          : "F1: mouth more open \u2193"
        : part
          ? `${nm("y")}${H[1] ? `, ${pc(H[1])}` : ""}`
          : "";
  const each = joined(g)
    ? [`Each line joins one ${row}, ${inside(levels[0]!)} to ${inside(levels[1]!)}.`, `Each line joins one ${row}.`, `Each line joins one ${row}.`]
    : vowel
      ? [
          `${number(C.length)} ${rowsOf(g)}, a dot for each${grouped(g) ? `, with a line to the middle of its ${kindOf(g)}` : ""}.`,
          `One dot for each ${row}.`,
          `One dot for each ${row}.`,
        ]
      : [
          `${number(C.length)} ${rowsOf(g)}, a dot for each. The closer two are, the more alike${grouped(g) ? "; lines run to the middle of each " + kindOf(g) : ""}.`,
          `One dot for each ${row}. The closer two are, the more alike.`,
          `The closer two ${rowsOf(g)} are, the more alike.`,
        ];
  const stat: [string, string][] =
    grouped(g) && !(/\bown\b/i.test(t) && t.includes(`${n - k}`))
      ? [
          [`${n - k} of ${n}`, `nearest the middle of their own ${kindOf(g)}`],
          [`${n - k} of ${n}`, "nearest their own middle"],
        ]
      : [];
  const make = (e: number, l: number, s: number, nt: string): Said => ({ each: each[e]!, x: X(l), y: Y(l), stat: stat[s] ?? null, note: nt }),
    rungs = [
      make(0, 2, 0, note),
      make(1, 2, 0, note),
      make(1, 1, 0, note),
      make(2, 1, 0, note),
      make(2, 1, 1, note),
      make(2, 0, 1, note),
      ...(note ? [make(2, 1, 1, "")] : []),
      make(2, 0, 1, ""),
      make(2, 0, 9, ""),
    ];
  if (!tight) return rungs[0]!;
  const own =
    HOW +
    count([t]) +
    (levels.length > LISTED ? 0 : count(levels)) +
    (fewOf(g) ? count(C.filter((c) => !joined(g) || c.by === 1).map((c) => c.name)) : 0);
  return rungs.slice(1).find((q) => own + count([q.each, q.x, q.y, ...(q.stat ?? []), q.note]) <= LIMIT) ?? rungs.at(-1)!;
}

/* ---------------- drawing ---------------- */

type Plane = { x: (v: number) => number; y: (v: number) => number };
/** Both scales in one step, and as large as fits. */
function plane(g: Graph, left: number, right: number, top: number, most: number, pad: number): Plane & { foot: number } {
  const { C, sx, sy } = all(g),
    X = C.map((c) => c.x),
    Y = C.map((c) => c.y),
    x0 = Math.min(...X),
    x1 = Math.max(...X),
    y0 = Math.min(...Y),
    y1 = Math.max(...Y),
    ux = (x1 - x0) / sx || 1,
    uy = (y1 - y0) / sy || 1,
    W = right - left - 2 * pad,
    k = Math.min(W / ux, (most - 2 * pad) / uy),
    h = Math.max(uy * k, most * 0.42),
    back = way(g) === "vowel" ? -1 : 1,
    cx = (left + right) / 2,
    cy = top + pad + h / 2,
    mx = (x0 + x1) / 2,
    my = (y0 + y1) / 2;
  return { x: (v) => cx + (back * (v - mx) * k) / sx, y: (v) => cy - (back * (v - my) * k) / sy, foot: top + h + 2 * pad };
}
const radOf = (n: number, phone: boolean): number => (n <= 30 ? 5 : n <= 120 ? 4.2 : n <= 400 ? 3 : n <= 1500 ? 2 : 1.4) * (phone ? 0.85 : 1);
/** Every case, and its line to the middle of its group. */
function field(s: Scene, g: Graph, p: Plane, rad: number): void {
  const { C, mid } = all(g),
    L = lookOf(g),
    at = (c: Case): [number, number] => [p.x(c.x), p.y(c.y)],
    lines = joined(g) || (grouped(g) && C.length <= 400),
    thin = C.length <= 120 ? 1.1 : 0.7;
  if (joined(g))
    for (const q of pairs(g)) {
      const a = at(q.a),
        b = at(q.b),
        hot = L.of(q.b) === "strong" || L.of(q.a) === "strong";
      fine(s, hot ? "finding" : "marks", hot ? "strong" : "quiet", `M${a.map(r1).join(" ")}L${b.map(r1).join(" ")}`, hot ? 1.8 : 1.2);
      s.room.line(a, b, 1);
    }
  else if (lines)
    for (const look of ["pale", "open", "quiet", "soft", "strong"] as const) {
      const l = C.filter((c) => c.by >= 0 && L.of(c) === look);
      fine(
        s,
        look === "strong" ? "finding" : "marks",
        look === "strong" ? "strong" : look === "soft" ? "soft" : "quiet",
        l
          .map((c) => {
            const m = mid[c.by]!,
              [a, b] = at(c);
            return `M${r1(p.x(m[0]))} ${r1(p.y(m[1]))}L${r1(a)} ${r1(b)}`;
          })
          .join(""),
        look === "strong" ? (L.stray ? 1.7 : 1.3) : look === "quiet" || look === "soft" ? thin : thin * 0.7,
      );
    }
  for (const look of ["pale", "open", "quiet", "soft", "strong"] as const) {
    const l = C.filter((c) => L.of(c) === look).map(at);
    if (!l.length) continue;
    const layer = look === "strong" ? ("finding" as const) : ("marks" as const);
    if (look === "open") dots(s, layer, "quiet", l, rad, true);
    else {
      s.marks(layer, look === "pale" ? "quiet" : look, l, look === "strong" ? rad * 1.15 : rad, {
        halo: true,
        ...(look === "pale" ? { grey: true } : {}),
      });
      for (const [a, b] of l) s.room.dot(a, b);
    }
  }
  // Where no case is dark, the middles are what the title is about.
  const none = !C.some((c) => L.of(c) === "strong"),
    hub = (l: number): "strong" | "soft" | "quiet" => (none || L.group(l) === "strong" ? "strong" : L.group(l) === "soft" ? "soft" : "quiet");
  if (grouped(g) && (lines || none))
    for (const [l, m] of mid.entries())
      if (m && C.filter((c) => c.by === l).length > 2) {
        const a = p.x(m[0]),
          b = p.y(m[1]);
        s.add("groups", `<circle class="gx-under gx-fill" cx="${r1(a)}" cy="${r1(b)}" r="${r1(rad + 2.4)}"/>`);
        s.marks(none ? "finding" : "groups", hub(l), [[a, b]], rad + 0.6, { mean: true });
        s.room.dot(a, b, 2);
      }
}
/** A group's name, on the clear page nearest its own cases and further from everybody else's. */
function nameGroup(s: Scene, g: Graph, p: Plane, l: number, within: { x: number; y: number; w: number; h: number }): boolean {
  const { C, levels, mid } = all(g),
    m = mid[l];
  if (!m) return true;
  const at = (c: Case) => [p.x(c.x), p.y(c.y)] as const,
    mine = C.filter((c) => c.by === l).map(at),
    rest = C.filter((c) => c.by !== l).map(at),
    hub = [p.x(m[0]), p.y(m[1])] as const,
    z = s.tag,
    make = (w: number): Line[] => fitRows(s, levels[l]!, w, "b", 3).map((text) => ({ text, size: z, weight: "b" as const, row: true }));
  let best: { x: number; y: number; n: number; lines: Line[] } | null = null;
  const long = make(220),
    short1 = make(90),
    X = mine.map((q) => q[0]),
    Y = mine.map((q) => q[1]),
    off = 60,
    step = C.length > 200 ? 1.6 : 1;
  /** How far a box is from the three nearest of these. */
  const near = (Q: (readonly [number, number])[], x: number, y: number, w: number, h: number): number => {
    let a = 100,
      b = 100,
      c = 100;
    for (const q of Q) {
      const u = q[0] < x ? x - q[0] : q[0] > x + w ? q[0] - x - w : 0,
        v = q[1] < y ? y - q[1] : q[1] > y + h ? q[1] - y - h : 0,
        d = Math.sqrt(u * u + v * v);
      if (d < a) {
        c = b;
        b = a;
        a = d;
      } else if (d < b) {
        c = b;
        b = d;
      } else if (d < c) c = d;
    }
    return (a + b + c) / 3;
  };
  for (const lines of short1.length > long.length ? [long, short1] : [long]) {
    const b = s.size(lines),
      y1 = Math.min(within.y + within.h - b.h, Math.max(...Y) + off),
      x1 = Math.min(within.x + within.w - b.w, Math.max(...X) + off);
    for (let y = Math.max(within.y, Math.min(...Y) - off); y <= y1; y += 5 * step)
      for (let x = Math.max(within.x, Math.min(...X) - off - b.w); x <= x1; x += 7 * step) {
        if (!s.room.free({ x, y, w: b.w, h: b.h }, 5)) continue;
        const a = near(mine, x, y, b.w, b.h);
        if (a > 70 || (C.length > 200 && clear(g, p, { x, y, w: b.w, h: b.h }) < 4)) continue;
        const o = Math.min(near(rest, x, y, b.w, b.h), 60);
        if (a > 70 || a > o) continue;
        const n = a * 1.5 - o * 0.8 + near([hub, hub, hub], x, y, b.w, b.h) * 0.5 + (lines.length > long.length ? 14 : 0);
        if (!best || n < best.n) best = { x, y, n, lines };
      }
  }
  if (!best) return false;
  s.write("groups", best.lines, best.x, best.y, "start", { halo: true });
  return true;
}
/** Which dots are whose, where two sets of the same things are placed. */
function key(s: Scene, g: Graph, p: Plane, within: { x: number; y: number; w: number; h: number }): void {
  const L = lookOf(g),
    lines: Line[] = [1, 0].map((l) => ({
      text: all(g).levels[l]!,
      dot: L.group(l) === "strong" ? ("strong" as const) : L.group(l) === "soft" ? ("soft" as const) : ("quiet" as const),
    })),
    b = s.size(lines),
    w = b.w + 14,
    right = within.x + within.w;
  for (const y of [within.y + 4, within.y + within.h - b.h - 6])
    for (const x of [right - w, within.x + 12, (within.x + right - w) / 2])
      if (s.room.free({ x, y, w, h: b.h }, 6)) {
        s.write("groups>marks", lines, x + 14, y, "start", { halo: true });
        return;
      }
  s.write("groups>marks", lines, 14, s.h + 8);
  s.h += 8 + b.h;
}
function draw(s: Scene, g: Graph): void {
  const { C, levels } = all(g);
  if (C.length < 3) {
    s.h = 60;
    return;
  }
  const S = saidOn(g),
    z = s.tag,
    tz = tickSize(s),
    row = z * LEAD,
    vowel = way(g) === "vowel",
    rad = radOf(C.length, s.phone),
    few = fewOf(g);
  const top = S.y ? tz * LEAD + 10 : 4,
    tk = vowel ? s.m("1,000", tz, "r") + 10 : 0,
    left = tk,
    right = s.w - EDGE,
    p = plane(g, left, right, top, s.phone ? 340 : vowel ? 400 : 440, rad + (few ? 22 : 12)),
    L = lookOf(g);
  if (S.y) s.write("ground", [{ text: S.y, size: tz, tone: "muted" }], 0, 0);
  if (vowel) {
    const Y = C.map((c) => c.y),
      X = C.map((c) => c.x),
      ys = scale(Math.min(...Y), Math.max(...Y), p.y(Math.min(...Y)), p.y(Math.max(...Y))),
      xs = scale(Math.min(...X), Math.max(...X), p.x(Math.min(...X)), p.x(Math.max(...X)));
    for (const t of ticks(Math.min(...Y), Math.max(...Y), 5)) {
      s.line("ground", `M${r1(left - 5)} ${r1(ys(t.v))}h5`, "gx-tick");
      s.write("ground", [{ text: t.text, size: tz, tone: "muted", tick: true }], left - 9, ys(t.v) - tz * 0.62, "end");
    }
    s.line("ground", `M${r1(left)} ${r1(top)}V${r1(p.foot)}H${r1(right)}`, "gx-axis");
    s.h = footAxis(
      s,
      xs,
      ticks(Math.min(...X), Math.max(...X), s.phone ? 4 : 6)
        .reverse()
        .map((t, i, l) => (i === l.length - 1 ? { v: t.v, text: `${t.text} Hz` } : t)),
      p.foot,
      left,
      right,
      S.x,
    );
  } else {
    if (S.x || S.y) s.line("ground", `M${r1(left)} ${r1(top)}V${r1(p.foot)}H${r1(right)}`, "gx-axis");
    s.h = p.foot + 4;
    if (S.x) {
      const r = fitRows(s, S.x, right, "r", 2);
      s.write(
        "ground",
        r.map((text) => ({ text, size: tz, tone: "muted" as const })),
        right,
        p.foot + 8,
        "end",
      );
      s.h = p.foot + 8 + r.length * tz * LEAD;
    }
  }
  field(s, g, p, rad);
  const within = { x: left + 4, y: top, w: right - left - 4, h: p.foot - top - 4 };
  // The names of a few cases first, since each belongs at one dot, and over the lines if they must; then the groups; then how many stand with their own.
  const N = noteOf(g),
    want = new Set<Case>([
      ...casesIn(g),
      ...C.filter((c) => dark(g).includes(c.i) || set<string[]>(g, "named", []).includes(c.name) || (c.i === N?.i && !!S.note)),
    ]);
  const label = (c: Case, bold: boolean) => {
    const say1 = S.note && N?.i === c.i ? S.note : "";
    return s.callout(
      bold ? "finding" : "groups",
      [170, 110].map((w): Line[] => [
        { text: c.name, weight: bold ? "b" : "r", ...(bold || say1 ? {} : { row: true }) },
        ...(say1 ? fitRows(s, say1, w, "r", 3).map((text) => ({ text })) : []),
      ]),
      { x: p.x(c.x), y: p.y(c.y), r: rad + 1.5 },
      within,
      { far: say1 ? 110 : 60, only: true, close: !say1 },
    );
  };
  for (const c of want)
    if (c.name && !(joined(g) && c.by === 0))
      void (
        label(c, true) ??
        s.callout("finding", [[{ text: c.name, weight: "b" }]], { x: p.x(c.x), y: p.y(c.y), r: rad + 1.5 }, within, { far: 90, close: true })
      );
  if (grouped(g) && C.length <= 200)
    for (const c of C) {
      const m = all(g).mid[c.by];
      if (m) s.room.line([p.x(m[0]), p.y(m[1])], [p.x(c.x), p.y(c.y)], 1);
    }
  const loose = !grouped(g) ? [] : levels.flatMap((_, l) => (nameGroup(s, g, p, l, within) ? [] : [l]));
  if (few)
    for (const c of C)
      if (!want.has(c) && (!joined(g) || c.by === 1) && !(joined(g) && [...want].some((w) => w.name === c.name))) label(c, L.of(c) === "strong");
  if (joined(g)) key(s, g, p, within); // A group too tangled for a clear place has its name on its own middle.
  for (const l of loose) {
    const m = all(g).mid[l]!,
      b = s.m(levels[l]!, z, "b");
    s.write(
      "groups",
      [{ text: levels[l]!, weight: "b", row: true }],
      Math.max(left + 2, Math.min(right - b, p.x(m[0]) - b / 2)),
      p.y(m[1]) - row / 2,
      "start",
      { halo: true },
    );
  }
  if (S.stat) {
    const [n, text] = S.stat,
      size = BIG(s),
      forms = [190, 130, 300].map((w): Line[] => [{ text: n, size, weight: "f" }, ...fitRows(s, text, w, "r", 4).map((t) => ({ text: t }))]);
    let done = false;
    // In the corner where there is most clear page round it.
    for (const lines of forms) {
      if (done) break;
      const b = s.size(lines),
        xs = [left + 14, right - b.w, (left + right - b.w) / 2],
        ys = [p.foot - b.h - 10, top + 2];
      for (const [x, y] of ys
        .flatMap((y) => xs.map((x) => [x, y] as const))
        .sort((a, c) => clear(g, p, { x: c[0], y: c[1], w: b.w, h: b.h }) - clear(g, p, { x: a[0], y: a[1], w: b.w, h: b.h })))
        if (s.room.free({ x, y, w: b.w, h: b.h }, 6) && clear(g, p, { x, y, w: b.w, h: b.h }) > 6) {
          s.write("finding", lines, x, y, "start", { halo: true });
          done = true;
          break;
        }
    }
    if (!done) {
      const lines: Line[] = [{ text: n, size, weight: "f" }, ...fitRows(s, text, s.w - EDGE, "r", 2).map((t) => ({ text: t }))];
      s.write("finding", lines, 0, s.h + 10);
      s.h += 10 + s.size(lines).h;
    }
  }
  if (grouped(g)) {
    const by = levels.flatMap((l, k) => {
      const q = C.filter((c) => c.by === k);
      return q.length ? [`${l} ${q.filter((c) => c.to === k).length} of ${q.length}`] : [];
    });
    under(
      s,
      `Nearest the middle of their own ${kindOf(g)}: ${by.slice(0, 14).join(", ")}. A middle is the average place of a group's ${rowsOf(g)}.`,
      true,
    );
  }
  if (way(g) === "map") under(s, "Only the distances on this kind of map mean anything, so there are no numbers along its edges.", true);
  if (C.length > 2 && !vowel && set<number[]>(g, "holds", []).length === 2) {
    const H = set<number[]>(g, "holds", []);
    under(s, `The two together hold ${number(H[0]! + H[1]!, 0)}% of the variation. The rest is not on the picture.`, true);
  }
  const hot = C.filter((c) => L.of(c) === "strong"),
    first = (hot.length ? hot : [...want]).map((c) => c.i);
  answers(
    s,
    placed,
    g,
    C.map((c) => ({ x: p.x(c.x), y: p.y(c.y), k: c.i, shade: hitOf(L.of(c)) })),
    first,
  );
}
/** How far a box is from the nearest dot. */
const clear = (g: Graph, p: Plane, b: { x: number; y: number; w: number; h: number }): number => {
  let d = Infinity;
  for (const c of all(g).C) {
    const x = p.x(c.x),
      y = p.y(c.y),
      u = x < b.x ? b.x - x : x > b.x + b.w ? x - b.x - b.w : 0,
      v = y < b.y ? b.y - y : y > b.y + b.h ? y - b.y - b.h : 0;
    d = Math.min(d, u * u + v * v);
  }
  return Math.sqrt(d);
};

/* ---------------- what it says ---------------- */

const APART = /\b(?:apart|separat\w*|distinct\w*|split\w*|on (?:its|their) own|away from|clear of|cluster\w* (?:apart|separately))\b/i,
  MIXED =
    /\b(?:overlap\w*|mix(?:ed|es|ing)?|blur\w*|on top of each other|(?:can't|cannot|couldn't|hard to|didn't|don't|did not|do not|not|no|never) (?:be )?(?:told? (?:apart|from)|separat\w*|come apart|came apart|split|tell (?:apart|from)|clear groups?))\b/i;
const share = (g: Graph, ls: number[]): { own: number; n: number } => {
  const q = sorted(g).filter((c) => !ls.length || ls.includes(c.by));
  return { own: q.filter((c) => c.to === c.by).length, n: q.length };
};
export const placed: Form = {
  id: "placed",
  offers,
  fromFile(o, told, m) {
    const t0 = m.tables.find((q) => q.id === o.table),
      t = t0 && withKind(t0, m),
      p = t && find(t, m);
    return t && p ? build(p, told, t, m) : { miss: "no such table", ask: "Which two columns say where each one is placed?" };
  },
  facts(g) {
    const { C, levels, mid } = all(g),
      F: Vouched[] = [],
      rows = rowsOf(g),
      n = sorted(g).length,
      out = strays(g),
      H = set<number[]>(g, "holds", []),
      add = (key: string, value: number, says: string, of?: number) => F.push({ key, value, dp: 0, ...(of ? { of } : {}), says });
    if (grouped(g)) {
      add("own", n - out.length, `${rows} sit nearest their own ${kindOf(g)} middle centre group right with their own`, n);
      add("stray", out.length, `${rows} strays landed nearest another ${kindOf(g)} nearer wrong misplaced out of place`, n);
      levels.forEach((l, k) => {
        const q = sorted(g).filter((c) => c.by === k),
          o = q.filter((c) => c.to !== k);
        if (!q.length) return;
        add(`own:${l}`, q.length - o.length, `${l} ${rows} nearest their own ${l} middle`, q.length);
        add(`stray:${l}`, o.length, `${l} ${l.replace(/s$/, "")} ${rows} strays landed nearer another`, q.length);
        add(`n:${l}`, q.length, `${l} ${rows} in all`);
        mid.forEach((_, j) => {
          const w = o.filter((c) => c.to === j).length;
          if (w) add(`to:${l}:${levels[j]}`, w, `${l} ${rows} landed nearer ${levels[j]} among with`, q.length);
        });
      });
    }
    add("n", C.length, `${rows} placed in all`);
    if (levels.length) add("groups", mid.filter(Boolean).length, `${kindOf(g)}s groups kinds clusters`);
    if (H.length === 2)
      for (const [k, v, w] of [
        ["first", H[0]!, `${g.name("x")} holds of the variation`],
        ["second", H[1]!, `${g.name("y")} holds of the variation`],
        ["both", H[0]! + H[1]!, "both first two components axes together hold of the variation"],
      ] as const)
        F.push({ key: k, value: v, dp: 1, unit: "%", says: w });
    if (way(g) === "vowel")
      for (const [part, f] of [
        ["x", "F2 second resonance"],
        ["y", "F1 first resonance"],
      ] as const) {
        const u = "Hz";
        levels.forEach((l, k) => {
          const m = mid[k];
          if (m && !joined(g)) F.push({ key: `${part}:${l}`, value: part === "x" ? m[0] : m[1], dp: 0, unit: u, says: `${l} average ${f}` });
        });
        for (const c of casesIn(g))
          F.push({ key: `${part}:${c.name}:${c.by}`, value: part === "x" ? c.x : c.y, dp: 0, unit: u, says: `${c.name} ${levels[c.by] ?? ""} ${f}` });
      }
    return F;
  },
  draw,
  tile(s, g) {
    const { C } = all(g),
      H = s.tall ?? s.w * 0.75;
    s.h = H;
    if (C.length < 3) return;
    const { sx, sy } = all(g),
      X = C.map((c) => c.x / sx),
      Y = C.map((c) => c.y / sy),
      rad = radOf(C.length, true),
      pad = rad + 8,
      ux = Math.max(...X) - Math.min(...X) || 1,
      uy = Math.max(...Y) - Math.min(...Y) || 1,
      k = Math.min((s.w - 2 * pad) / ux, (H - 2 * pad) / uy),
      back = way(g) === "vowel" ? -1 : 1,
      mx = (Math.max(...X) + Math.min(...X)) / 2,
      my = (Math.max(...Y) + Math.min(...Y)) / 2,
      p: Plane = { x: (v) => s.w / 2 + back * (v / sx - mx) * k, y: (v) => H / 2 - back * (v / sy - my) * k };
    field(s, g, p, rad);
    const L = lookOf(g);
    answers(
      s,
      placed,
      g,
      C.map((c) => ({ x: p.x(c.x), y: p.y(c.y), k: c.i, shade: hitOf(L.of(c)) })),
      [],
    );
  },
  count: (g, brief) => saidOn(g, brief).each,
  speak(g) {
    const { C, levels } = all(g),
      H = set<number[]>(g, "holds", []),
      S = saidOn(g, false),
      out = strays(g),
      q = closest(g),
      P = joined(g) ? pairs(g).sort((a, b) => b.d - a.d)[0] : undefined;
    return `${number(C.length)} ${rowsOf(g)} placed so that like stands by like${levels.length ? `, in ${all(g).mid.filter(Boolean).length} groups: ${levels.slice(0, 14).join(", ")}` : ""}. ${[
      S.x,
      S.y,
    ]
      .filter(Boolean)
      .map((t) => t.replace(/ [\u2192\u2193]$/, ""))
      .join(
        ". ",
      )}${S.x ? ". " : ""}${grouped(g) ? `${sorted(g).length - out.length} of ${sorted(g).length} stand nearest the middle of their own ${kindOf(g)}. ` : ""}${P ? `${cap(P.name)} moves furthest between ${levels[0]} and ${levels[1]}. ` : !grouped(g) && q ? `${q[0].name} and ${q[1].name} stand closest. ` : ""}${H.length === 2 ? `The two together hold ${number(H[0]! + H[1]!, 0)}%.` : ""}`.trim();
  },
  table(g) {
    const { C, levels, mid } = all(g),
      dx = g.col("x")?.dp ?? 0,
      dy = g.col("y")?.dp ?? 0,
      heads = [cap(rowOf(g)), ...(levels.length ? [g.name("by")] : []), g.name("x"), g.name("y"), ...(grouped(g) ? ["Nearest middle"] : [])],
      w = levels.length ? 1 : 0,
      pad = (r: string[]) => [...r, ...Array.from({ length: heads.length - r.length }, () => "")];
    const top = grouped(g)
        ? levels.flatMap((l, k) => {
            const q = sorted(g).filter((c) => c.by === k),
              m = mid[k];
            return m
              ? [[`Middle of ${q.length}`, l, number(m[0], dx), number(m[1], dy), `${q.filter((c) => c.to === k).length} of ${q.length} nearest it`]]
              : [];
          })
        : [],
      o = strays(g),
      rows = C.length <= 60 ? C : o.slice(0, 40),
      H = set<number[]>(g, "holds", []);
    return {
      heads,
      rows: [
        ...(grouped(g) ? [pad([`${sorted(g).length - o.length} of ${sorted(g).length} nearest their own`])] : []),
        ...(H.length === 2
          ? [["Share of the variation", ...(w ? [""] : []), `${number(H[0]!, 1)}%`, `${number(H[1]!, 1)}%`, ...(grouped(g) ? [""] : [])]]
          : []),
        ...top,
        ...rows.map((c) => [
          c.name || String(c.i + 1),
          ...(w ? [levels[c.by] ?? ""] : []),
          number(c.x, dx),
          number(c.y, dy),
          ...(grouped(g) ? [levels[c.to] ?? ""] : []),
        ]),
        ...(C.length > 60
          ? casesIn(g)
              .filter((c) => !rows.includes(c))
              .map((c) => pad([c.name, levels[c.by] ?? ""]))
          : []),
      ],
      more: C.length > 60 ? C.filter((c) => !rows.includes(c) && !casesIn(g).includes(c)).length : 0,
    };
  },
  press(g, k) {
    const { C, levels } = all(g),
      c = C.find((q) => q.i === k)!,
      L = lookOf(g).of(c),
      dx = g.col("x")?.dp ?? 0,
      dy = g.col("y")?.dp ?? 0,
      u = way(g) === "vowel" ? " Hz" : "";
    return {
      title: c.name || (levels[c.by] ?? `${cap(rowOf(g))} ${k + 1}`),
      rows: [
        ...(levels[c.by] ? [{ shade: hitOf(L), text: levels[c.by]! }] : []),
        ...(grouped(g) && c.by >= 0 && c.to !== c.by ? [{ text: `Nearest the middle of ${levels[c.to]}` }] : []),
        { text: `${g.name("x")} ${number(c.x, dx)}${u}` },
        { text: `${g.name("y")} ${number(c.y, dy)}${u}` },
      ],
    };
  },
  own(g) {
    const { C, levels } = all(g),
      n = sorted(g).length,
      k = strays(g).length;
    if (!C.length) return "Nothing has been placed yet";
    if (joined(g)) {
      const P = pairs(g).sort((a, b) => b.d - a.d)[0];
      return P ? `${cap(P.name)} moved furthest from ${short(levels[0]!)} to ${short(levels[1]!)}` : "Each one placed twice";
    }
    if (grouped(g)) return `${n - k} of ${n} ${cut(rowsOf(g), 2)} sit nearest their own ${kindOf(g)}'s middle`;
    const q = closest(g);
    return q ? `${q[0].name} and ${q[1].name} are the most alike` : `${number(C.length)} ${cut(rowsOf(g), 2)} placed so that like stands by like`;
  },
  means(g, q) {
    const { C, levels, mid } = all(g),
      t = q.title ?? titleOf(g);
    if (C.length < 6)
      return [{ rule: "M7", what: "too few cases have a place on the two scales", ask: "Where does each case stand on the two scales?" }];
    if (!grouped(g)) return [];
    const named = groupsIn(g, t),
      S = share(g, named),
      mixed = MIXED.test(t),
      no = /\b(?:not?|never|hardly|barely|fail\w*|n't)\b|n't\b/i.test(t);
    // The groups a title sets apart have to stand apart, and those it says overlap have to overlap.
    if (!mixed && !no && APART.test(t) && S.n && S.own < S.n * 0.75)
      return [{ rule: "M11", what: `the title says the groups stand apart, and only ${S.own} of ${S.n} are nearest their own middle` }];
    if (mixed && named.length === 2) {
      const [a, b] = named as [number, number],
        q = sorted(g).filter((c) => named.includes(c.by));
      if (q.length >= 10 && q.filter((c) => (c.by === a && c.to === b) || (c.by === b && c.to === a)).length < q.length * 0.02)
        return [{ rule: "M11", what: "the title says two groups overlap, and none of either stands with the other" }];
    }
    if (
      mixed &&
      !APART.test(t.replace(new RegExp(MIXED.source, "gi"), " ")) &&
      named.length < Math.max(3, levels.length) &&
      S.n >= 10 &&
      S.own === S.n
    )
      return [{ rule: "M11", what: "the title says the groups overlap, and every case is nearest its own group's middle" }];
    const D = (a: number, b: number) => (mid[a] && mid[b] ? gap(g, { x: mid[a]![0], y: mid[a]![1] }, { x: mid[b]![0], y: mid[b]![1] }) : NaN),
      live = mid.flatMap((m, k) => (m ? [k] : []));
    if (named.length === 2 && live.length > 2 && !/\bown\b|\bmiddles?\b/i.test(t)) {
      const [a, b] = named as [number, number],
        d = D(a, b),
        of = (k: number) => live.filter((j) => j !== k).map((j) => D(k, j));
      if (/\b(?:closest|most alike|most similar|nearest)\b/i.test(t) && d > Math.min(...of(a)) + 1e-9 && d > Math.min(...of(b)) + 1e-9)
        return [{ rule: "M11", what: "the title says two groups are the closest and neither is the other's nearest" }];
      if (/\b(?:furthest|farthest|least alike|most different)\b/i.test(t) && d < Math.max(...of(a)) - 1e-9 && d < Math.max(...of(b)) - 1e-9)
        return [{ rule: "M11", what: "the title says two groups are the furthest apart and they aren't" }];
    }
    if (named.length === 1 && live.length > 2 && /\b(?:furthest|farthest|most different|stands? out|most (?:apart|distinct))\b/i.test(t)) {
      const of = (f: (v: number[]) => number) => {
        const v = live.map((k) => f(live.filter((j) => j !== k).map((j) => D(k, j))));
        return v[live.indexOf(named[0]!)]! >= Math.max(...v) - 1e-9;
      };
      if (!of(mean) && !of((v) => Math.min(...v)))
        return [{ rule: "M11", what: `the title says ${levels[named[0]!]} stands furthest off and it doesn't` }];
    }
    return [];
  },
};
