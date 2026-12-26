import {
  answers,
  cap,
  EDGE,
  finish,
  fitRows,
  footAxis,
  groups,
  has,
  kept,
  LEAD,
  leftAxis,
  list,
  low,
  made,
  median,
  number,
  numbers,
  plural,
  r1,
  scale,
  set,
  squash,
  ticks,
  tickSize,
  titleOf,
  under,
  word,
  inTitle,
} from "./kit";
import { gives, says, wrote } from "./cloud-kit";
import { edgeOf, type Edge } from "./edge-of";
import { yesNo, type YesNo } from "./yes-no";
import type { Col } from "../table";
import type { Box } from "@/components/graphs/draw/place";
import type { Line } from "@/components/graphs/draw/scene";
import type { Fault, Form, Graph, Mark, Material, Scene, Table, Told, Vouched } from "./types";

/**
 * What happened at each place: a shot scored or missed, a tree alive or dead, a nest that fledged. A dot stands where each one was, drawn to scale, and those that
 * ended the way the finding speaks of are dark. Shots at a football goal have the goal and the penalty area drawn round them, but only when the write-up's own
 * counts, inside the area and outside, come out of these places.
 *
 * On the recipe: `hit` is the ending that is dark, `did` how it is said ("were goals"), `pitch` that the area is drawn. On a pitch x is how far across from the
 * left touchline and y how far out from the goal line.
 */
type T = { i: number; x: number; y: number; hit: boolean; in: boolean };
const X = /^(?:x|east\w*|across|shot[\s_]?x|loc\w*[\s_]?x|pos\w*[\s_]?x|coord\w*[\s_]?x|start[\s_]?x)\b/i,
  Y = /^(?:y|north\w*|up|along|shot[\s_]?y|loc\w*[\s_]?y|pos\w*[\s_]?y|coord\w*[\s_]?y|start[\s_]?y)\b/i,
  END =
    /\b(?:outcome|result|scored|goal|status|state|alive|survived|survival|fate|condition|found|present|occupied|success|made|hit|health|damage\w*|fledged|germinated|infected)\b/i,
  YES =
    /^(?:goals?|scored|hit|made|in|yes|y|true|1|dead|died|infected|present|found|failed|fledged|hatched|collapsed|damaged|diseased|occupied|success\w*)$/i,
  headOf = (c: Col) => squash(c.name.replace(/[_]+/g, " "));
/** A football pitch by its laws, in metres: the penalty area, the six-yard area, the goal, the spot and the arc. */
const PITCH = { wide: 68, deep: 105, area: [40.32, 16.5], six: [18.32, 5.5], goal: 7.32, spot: 11, arc: 9.15 } as const;
type Found = { x: Col; y: Col; end: Col; two: YesNo | null };
/** Whether two headings are places: "x_m", "shot x", "easting". "x_ability" is a score with an x before it, and no plan can be drawn of it. */
const SITED =
    /^(?:x|y|m|cm|mm|km|px|yds?|yards?|ft|feet|met(?:re|er)s?|kilomet(?:re|er)s?|pixels?|east\w*|north\w*|across|up|along|coord\w*|pos\w*|loc\w*|start|shot|grid|plan|map|utm|bng|osgb|in|from|the|\W+)*$/i,
  GROUND =
    /\b(?:coordinates?|positions?|locations?|mapp(?:ed|ing)|(?:a|the|site|my) map|grid|gps|pitch|court|shots?|metres|where (?:it|they|each|every|the|all))\b/i,
  placed = (c: Col, text: string): boolean => {
    const h = headOf(c).replace(/[()[\],]/g, " ");
    return /^(?:x|y)\b/i.test(h) ? SITED.test(h) && (!!c.unit || h.length > 2 || GROUND.test(text)) : true;
  };
/** A column of yes and no: its heading has to say what a yes is. */
const yesless = (c: Col): boolean => c.levels!.length === 2 && c.levels!.some((l) => /^(?:yes|y|true)$/i.test(l));
const levelsOf = (f: Found): string[] => (f.two ? [f.two.yes, f.two.no] : f.end.levels!),
  endAt = (f: Found, i: number): string | null => (f.two ? f.two.of(i) : (f.end.levels![f.end.lv![i]!] ?? null));
function find(t: Table, m: Material): Found | null {
  if (t.n < 15 || t.n > 4000 || t.made) return null;
  const C = numbers(t, 12),
    x = C.find((c) => X.test(headOf(c))),
    y = C.find((c) => c !== x && Y.test(headOf(c)));
  if (!x || !y || (x.unit ?? "") !== (y.unit ?? "")) return null;
  const text = wrote(m);
  if (!placed(x, text) || !placed(y, text)) return null;
  const E = t.cols.filter(
      (c) =>
        !c.made && c !== x && c !== y && (c.num ? !!yesNo(c) : (c.levels?.length ?? 0) >= 2 && c.levels!.length <= 8 && (!yesless(c) || !!yesNo(c))),
    ),
    // The ending is a column headed as one, or one whose words the write-up counts.
    end = E.find((c) => END.test(headOf(c))) ?? E.find((c) => !!yesNo(c) || (c.levels!.length === 2 && c.levels!.some((l) => YES.test(l))));
  if (!end || !/[a-z0-9]/i.test(text)) return null;
  const both = kept(t).filter((i) => has(x, i) && has(y, i));
  // Places along one line, or the same few over again, are no plan.
  if (both.length < 12 || new Set(both.map((i) => x.raw[i])).size < 6 || new Set(both.map((i) => y.raw[i])).size < 6) return null;
  return { x, y, end, two: yesNo(end) };
}
/** The ending the finding is about: the one the title names, else the one that means "it happened", else the one the write-up counts. */
function hitOf(f: Found, t: Table, title: string, text: string): string {
  const L = levelsOf(f),
    n = (l: string) => kept(t).filter((i) => endAt(f, i) === l).length,
    root = (l: string) => l.toLowerCase().replace(/s$/, ""),
    // "Died" is said of the dead, whatever word the file has for them.
    same = (l: string) =>
      /^(?:dead|died)$/i.test(l)
        ? /\b(?:died|dead|dying|deaths?|killed)\b/i
        : /^(?:alive|lived|survived|living)$/i.test(l)
          ? /\b(?:alive|liv(?:e|ed|ing)|surviv\w+)\b/i
          : null,
    lives = L.map((l) => ({ l, at: same(l) ? title.search(same(l)!) : -1 }))
      .filter((q) => q.at >= 0)
      .sort((a, b) => a.at - b.at)[0]?.l;
  if (lives) return lives;
  return (
    L.find(
      (l) =>
        !/^(?:not|no) /i.test(l) &&
        l.length > 2 &&
        (says(title, l) || says(title, plural(l, 2)) || new RegExp(`\\b${root(l).replace(/[^\w ]/g, ".")}`, "i").test(title)),
    ) ??
    L.find((l) => YES.test(l)) ??
    L.find((l) => new RegExp(`\\b${n(l)}\\s(?:\\w+\\s)?${root(l).replace(/[^\w ]/g, ".")}`, "i").test(text)) ??
    [...L].sort((a, b) => n(a) - n(b))[0]!
  );
}
const inArea = (x: number, y: number): boolean => y <= PITCH.area[1] + 1e-9 && Math.abs(x - PITCH.wide / 2) <= PITCH.area[0] / 2 + 1e-9;
/** The ways a file can give places on a pitch, turned to metres across from the left and out from the goal line: which one gives back the write-up's own counts. */
function onPitch(P: { x: number; y: number; hit: boolean }[], text: string): ((p: { x: number; y: number }) => [number, number]) | null {
  if (
    !/\bpenalty (?:area|box)\b|\b(?:18|eighteen)[- ]yard box\b|\binside the box\b/i.test(text) ||
    !/\b(?:shots?|goals?|football|soccer)\b/i.test(text)
  )
    return null;
  const { wide: W, deep: D } = PITCH,
    // A file keeps both ways in one scale: metres, a hundred each way, 120 by 80, or nought to one. "80 wide" in the write-up says which.
    sizes: [number, number][] = [
      [W, D],
      [100, 100],
      [80, 120],
      [1, 1],
    ],
    told = sizes.filter(
      ([w, d]) => w > 1 && w !== W && new RegExp(`(?<![\\d.])${w}(?!\\d)`).test(text) && new RegExp(`(?<![\\d.])${d}(?!\\d)`).test(text),
    ),
    ways = sizes.flatMap(([w, d]) =>
      [(v: number) => (v * W) / w, (v: number) => W - (v * W) / w, (v: number) => (v * W) / w + W / 2].flatMap((a) =>
        [(v: number) => (v * D) / d, (v: number) => D - (v * D) / d, (v: number) => D / 2 - (v * D) / d].map((o) => ({
          a,
          o,
          said: told.some((q) => q[0] === w && q[1] === d),
        })),
      ),
    );
  let best: { f: (p: { x: number; y: number }) => [number, number]; n: number; off: number } | null = null;
  for (const turn of [false, true])
    for (const { a, o, said } of ways) {
      const f = (p: { x: number; y: number }): [number, number] => (turn ? [a(p.x), o(p.y)] : [a(p.y), o(p.x)]),
        Q = P.map((p) => ({ at: f(p), hit: p.hit }));
      if (Q.some(({ at: [x, y] }) => x < -1 || x > W + 1 || y < -0.5 || y > D * 0.75)) continue;
      const I = Q.filter((q) => inArea(...q.at)),
        n1 = I.length,
        h1 = I.filter((q) => q.hit).length,
        n0 = Q.length - n1,
        h0 = Q.filter((q) => q.hit).length - h1;
      if (!n1 || !n0 || !gives(text, n1) || !(gives(text, n0) || gives(text, h1))) continue;
      const n = [n1, n0, h1, h0].filter((v) => gives(text, v)).length + (said ? 1 : 0),
        // Of two ways that give the same counts, the one that has people shooting from in front of the goal.
        off = Math.abs(Q.reduce((t, q) => t + q.at[0], 0) / Q.length - W / 2);
      if (n >= 3 && (!best || n > best.n || (n === best.n && off < best.off - 1e-9))) best = { f, n, off };
    }
  return best?.f ?? null;
}
const pitch = (g: Graph) => set(g, "pitch", false),
  hit = (g: Graph) => set(g, "hit", "yes"),
  did = (g: Graph) => set(g, "did", low(hit(g))),
  many = (g: Graph) => g.r.names.rows ?? "places",
  one = (g: Graph) => g.r.names.row ?? "place",
  u = (g: Graph) => g.col("x")?.unit ?? "";
const ALL = new WeakMap<Graph, T[]>();
function rowsOf(g: Graph): T[] {
  const had = ALL.get(g);
  if (had) return had;
  const A = g.val("x"),
    B = g.val("y"),
    out = A.flatMap((x, i): T[] => {
      const y = B[i];
      return x === null || y === null || y === undefined ? [] : [{ i, x, y, hit: word(g, "end", i) === hit(g), in: pitch(g) && inArea(x, y) }];
    });
  ALL.set(g, out);
  return out;
}
/** The edge the title is about, with its own counts. */
const edge = (g: Graph): Edge | null => (pitch(g) ? null : edgeOf(titleOf(g), g.name("x"), g.name("y"), rowsOf(g)));
const tally = (g: Graph) => {
  const R = rowsOf(g),
    I = R.filter((r) => r.in),
    O = R.filter((r) => !r.in),
    h = (l: T[]) => l.filter((r) => r.hit).length;
  return { R, n: R.length, hits: h(R), inN: I.length, inH: h(I), outN: O.length, outH: h(O) };
};
/** On a plan: "most trees died" when few did, and "along the southern edge" when they stood in the north. */
function sides(g: Graph, t: string, q: ReturnType<typeof tally>, bad: (what: string) => Fault[]): Fault[] {
  const most = new RegExp(
    `\\bmost(?: of the)?\\s(?:\\d+\\s)?(?:\\p{L}+\\s){0,2}(?:${many(g)}|${one(g)}s?)\\s(?:had\\s)?(?:${/^(?:dead|died)$/i.test(hit(g)) ? "died|were dead|are dead" : /^(?:alive|lived|survived)$/i.test(hit(g)) ? "lived|survived|were alive" : did(g)})(?!\\p{L})`,
    "iu",
  );
  if (
    q.hits &&
    /^\W*(?:no|none of the|not one of the)\s/i.test(t) &&
    new RegExp(
      `^\\W*\\S+(?: of the| one of the)?\\s(?:\\p{L}+\\s)?(?:${many(g)}|${one(g)})\\s(?:had\\s|was\\s|were\\s)?(?:${/^(?:dead|died)$/i.test(hit(g)) ? "died|dead" : did(g).replace(/^were /, "")})(?!\\p{L})`,
      "iu",
    ).test(t)
  )
    return bad(`${q.hits} of ${q.n} ${did(g)}`);
  if (q.hits * 2 <= q.n && most.test(t)) return bad(`${q.hits} of ${q.n} ${did(g)}, which isn't most of them`);
  if (!/^east/i.test(g.name("x")) || !/^north/i.test(g.name("y")) || /\b(?:not|never|no|except|but|while|whereas)\b|n't\b/i.test(t)) return [];
  const side =
      /\b(north|south|east|west)(?:ern|erly)?\s(?:edge|end|side|half|part|corner|boundary|slope|strip|bank)\b|\bin the (north|south|east|west)\b/i.exec(
        t,
      ),
    w = (side?.[1] ?? side?.[2])?.toLowerCase();
  if (!w) return [];
  const v = (r: T) => (/north|south/.test(w) ? r.y : r.x),
    av = (l: T[]) => l.reduce((a, r) => a + v(r), 0) / (l.length || 1),
    H = q.R.filter((r) => r.hit),
    O = q.R.filter((r) => !r.hit),
    // "Rare in the south" is said of the side with the fewest.
    few = /\b(?:rare|rarely|few|fewer|fewest|least|less|seldom|scarce|spared|escaped)\b/i.test(t),
    up = /north|east/.test(w) !== few;
  return O.length && (up ? av(H) < av(O) : av(H) > av(O))
    ? bad(`those that ${did(g)} stood further ${few ? w : { north: "south", south: "north", east: "west", west: "east" }[w]} than the rest`)
    : [];
}
const edgeSaid = (g: Graph): string => {
  const e = edge(g);
  return e ? ` In the ${e.part} it was ${e.inH} of ${e.inN}, and everywhere else ${e.outH} of ${e.outN}.` : "";
};
/** How far each was from the middle of the goal. */
const far = (r: T): number => Math.hypot(r.x - PITCH.wide / 2, r.y);

function build(f: Found, told: Told, t: Table, m: Material) {
  const text = wrote(m),
    H = hitOf(f, t, told.title, text),
    rows = kept(t).filter((i) => has(f.x, i) && has(f.y, i)),
    lost = kept(t).length - rows.length,
    endOf = (i: number) => endAt(f, i),
    raw = rows.map((i) => ({ x: f.x.num![i]!, y: f.y.num![i]!, hit: endOf(i) === H })),
    on = onPitch(raw, text),
    at = on ? raw.map((p) => on(p)) : raw.map((p): [number, number] => [p.x, p.y]),
    T0 = `${told.title} ${text}`.toLowerCase(),
    // What the finding calls them, when the write-up calls them that too: "elm", where the file's own heading is "tag".
    own = low(squash(told.rowIs ?? "")),
    row =
      on || /\bshots?\b/.test(T0)
        ? "shot"
        : own.length > 2 && !/^(?:row|tag|place|point|record|reading)$/.test(own) && says(text, plural(own, 2))
          ? own
          : (["tree", "nest", "burrow", "plot", "find", "crater", "plant", "house", "building", "cell", "pothole", "seedling"]
              .map((w) => ({ w, n: T0.split(new RegExp(`\\b${w}s?\\b`)).length - 1 }))
              .sort((a, b) => b.n - a.n)
              .find((q) => q.n > 1)?.w ?? (/^(?:row|id|match|no|tag|code|ref|number|point)$/i.test(t.rowName) ? "place" : low(t.rowName))),
    verb = /^goals?$|^scored$/i.test(H)
      ? "went in"
      : /^(?:infected|damaged|occupied|diseased|burn(?:t|ed)|affected|eaten|grazed|attacked|killed|broken|treated|vaccinated|fenced|repaired)$/i.test(
            H,
          )
        ? `were ${low(H)}`
        : /ed$/i.test(H)
          ? low(H)
          : f.two && !/^(?:dead|alive|not .*|.*(?:en|ent|t|ive|ful))$/i.test(H)
            ? `had ${low(H)}`
            : `were ${low(H)}`,
    dp = Math.max(f.x.dp, f.y.dp, on ? 1 : 0);
  return finish(
    spots,
    {
      t,
      y: ["y"],
      by: "end",
      names: {
        x: on ? "Across from the left touchline" : cap(headOf(f.x)),
        y: on ? "Out from the goal line" : cap(headOf(f.y)),
        end: cap(headOf(f.end)),
        row,
        rows: plural(row, 2),
      },
      data: {
        rows: rows.length,
        cols: [
          made(
            "x",
            at.map((p) => p[0]),
            Math.min(3, dp),
            on ? "m" : f.x.unit,
          ),
          made(
            "y",
            at.map((p) => p[1]),
            Math.min(3, dp),
            on ? "m" : f.y.unit,
          ),
          groups(
            "end",
            rows.map(endOf),
            levelsOf(f).filter((l) => rows.some((i) => endOf(i) === l)),
          ),
        ],
      },
      set: { hit: H, did: verb, ...(on ? { pitch: true } : {}) },
      notes: [
        ...(on
          ? ["The pitch is drawn to scale, 68 m wide. The penalty area is the laws' own, 16.5 m deep and 40.3 m wide."]
          : ["Drawn to scale: a step is as long up as it is across."]),
        ...(lost
          ? [
              `${lost === 1 ? "One" : cap(number(lost, 0))} ${plural(row, lost)} ${lost === 1 ? "has" : "have"} no place in the file, so ${lost === 1 ? "it isn't" : "they aren't"} drawn.`,
            ]
          : []),
      ],
    },
    {
      ...told,
      rowIs: row,
      rowsAre: plural(row, 2),
      strong: [],
      // "214 trees" under a count of the 212 that have a place reads as a slip. The note says what became of the other two.
      ...(lost && new RegExp(`^\\W*${kept(t).length}\\s+(?:\\p{L}+\\s+){0,2}${row}s?\\W*$`, "iu").test(told.tested ?? "") ? { tested: "" } : {}),
    },
    text,
  );
}

/* ---------------- drawing ---------------- */

type Lay = { x: (v: number) => number; y: (v: number) => number; k: number; box: Box };
function lay(g: Graph, left: number, right: number, top: number, most: number): Lay {
  const R = rowsOf(g);
  if (pitch(g)) {
    const deep = Math.max(...R.map((r) => r.y), PITCH.area[1] + 5) + 1.5,
      k = Math.min((right - left) / PITCH.wide, most / deep),
      x0 = (left + right - PITCH.wide * k) / 2;
    return { k, x: (v) => x0 + v * k, y: (v) => top + v * k, box: { x: x0, y: top, w: PITCH.wide * k, h: deep * k } };
  }
  const xs = R.map((r) => r.x),
    ys = R.map((r) => r.y),
    [a, b, c, d] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)],
    pad = Math.max(b - a, d - c) * 0.03 || 1,
    W = b - a + 2 * pad,
    H = d - c + 2 * pad,
    k = Math.min((right - left) / W, most / H);
  return { k, x: (v) => left + (v - a + pad) * k, y: (v) => top + (d + pad - v) * k, box: { x: left, y: top, w: W * k, h: H * k } };
}
function pitchLines(s: Scene, L: Lay): void {
  const M = PITCH.wide / 2,
    X1 = (v: number) => r1(L.x(M + v)),
    Y1 = (v: number) => r1(L.y(v)),
    { area, six, goal, spot, arc } = PITCH,
    side = (w: number, d: number) => `M${X1(-w / 2)} ${Y1(0)}V${Y1(d)}H${X1(w / 2)}V${Y1(0)}`,
    half = Math.sqrt(arc ** 2 - (area[1] - spot) ** 2),
    foot = r1(L.box.y + L.box.h);
  s.line(
    "ground",
    `M${X1(-M)} ${foot}V${Y1(0)}H${X1(M)}V${foot}${side(six[0], six[1])}M${X1(-half)} ${Y1(area[1])}A${r1(arc * L.k)} ${r1(arc * L.k)} 0 0 0 ${X1(half)} ${Y1(area[1])}M${X1(-0.35)} ${Y1(spot)}H${X1(0.35)}`,
    "gx-tick",
  );
  s.line("ground", side(area[0], area[1]), "gx-axis");
  s.line("ground", `M${X1(-goal / 2)} ${Y1(0)}V${Y1(-2)}H${X1(goal / 2)}V${Y1(0)}`, "gx-axis");
  const [a, b] = [L.x(M - area[0] / 2), L.x(M + area[0] / 2)];
  s.room.line([a, L.y(0)], [a, L.y(area[1])], 1, true);
  s.room.line([b, L.y(0)], [b, L.y(area[1])], 1, true);
  s.room.line([a, L.y(area[1])], [b, L.y(area[1])], 1, true);
}
function field(s: Scene, g: Graph, L: Lay, r: number): Mark[] {
  const R = rowsOf(g),
    at = (l: T[]) => l.map((q): [number, number] => [L.x(q.x), L.y(q.y)]);
  s.marks("marks", "soft", at(R.filter((q) => !q.hit)), r, { halo: true });
  s.marks("finding", "strong", at(R.filter((q) => q.hit)), r * 1.45, { halo: true });
  for (const [x, y] of at(R)) s.room.dot(x, y, 1);
  return R.map((q) => ({ x: L.x(q.x), y: L.y(q.y), k: q.i, shade: q.hit ? ("strong" as const) : ("soft" as const) }));
}
/** Writes words at the first clear place of a box, the nearest to a corner first. */
function corner(s: Scene, lines: Line[], b: Box, layer: "finding" | "groups", from: "top" | "foot" = "top"): boolean {
  const w = s.size(lines);
  for (let dy = 0; dy + w.h <= b.h; dy += 5)
    for (const x of [b.x, b.x + b.w - w.w]) {
      const y = from === "top" ? b.y + dy : b.y + b.h - w.h - dy;
      if (x >= b.x - 0.5 && s.room.free({ x, y, w: w.w, h: w.h }, 4) && !s.room.over({ x: x - 6, y: y - 4, w: w.w + 12, h: w.h + 8 }, Infinity)) {
        s.write(layer, lines, x, y, "start", { halo: true });
        return true;
      }
    }
  return false;
}
function draw(s: Scene, g: Graph): void {
  const q = tally(g);
  if (q.n < 2) {
    s.h = 60;
    return;
  }
  const sz = tickSize(s),
    big = s.phone ? 25 : 30,
    rad = (q.n > 400 ? 2 : q.n > 160 ? 2.6 : 3.4) * (s.phone ? 0.9 : 1),
    says1 = (n: string, text: string, w: number, lead1: boolean): Line[] => [
      { text: n, size: big, weight: "f", ...(lead1 ? {} : { tone: "muted" as const }) },
      ...fitRows(s, text, w, "r", 3).map((text) => ({ text })),
    ];
  let L: Lay, marks: Mark[];
  // "Scored 23%, outside 3%": the title's own numbers are the large ones, and the counts stand under them.
  const inPct = pitch(g) && (inTitle(g, "in%") || inTitle(g, "out%")),
    many1 = (hits: number, n: number) => (inPct && n ? `${number((100 * hits) / n)}%` : `${q.n ? hits : 0} of ${n}`),
    under1 = (hits: number, n: number, text: string) => (inPct && n ? `${hits} of ${n}, ${text}` : text);
  if (pitch(g)) {
    const top = 24;
    L = lay(g, EDGE, s.w - EDGE, top, s.phone ? 300 : 400);
    pitchLines(s, L);
    marks = field(s, g, L, rad);
    s.write("ground", [{ text: "goal", size: sz, tone: "muted" }], L.x(PITCH.wide / 2 + PITCH.goal / 2) + 8, L.y(0) - sz * LEAD - 2);
    s.h = L.box.y + L.box.h + 6;
    const A = says1(many1(q.inH, q.inN), under1(q.inH, q.inN, `from inside the area ${did(g)}`), 122, true),
      B = says1(many1(q.outH, q.outN), under1(q.outH, q.outN, g.brief ? "from outside it" : `from outside it ${did(g)}`), 150, false),
      a = L.x(PITCH.wide / 2 - PITCH.area[0] / 2);
    const side: Box = { x: L.box.x + 6, y: L.y(0) + 8, w: a - L.box.x - 14, h: L.y(PITCH.area[1]) - L.y(0) },
      low1: Box = { x: L.box.x + 6, y: L.y(PITCH.area[1]) + 8, w: L.box.w - 12, h: L.box.y + L.box.h - L.y(PITCH.area[1]) - 8 };
    const okA = !s.phone && s.size(A).w <= side.w && corner(s, A, side, "finding"),
      okB = !s.phone && okA && corner(s, B, low1, "finding", "foot");
    if (!okA || !okB) {
      const half = s.w / 2 - 10,
        P = okA ? null : says1(many1(q.inH, q.inN), under1(q.inH, q.inN, "from inside the area"), half, true),
        Q = says1(many1(q.outH, q.outN), under1(q.outH, q.outN, "from outside it"), half, false);
      if (P) s.write("finding", P, 0, s.h + 4);
      s.write("finding", Q, P ? s.w / 2 + 4 : 0, s.h + 4);
      s.h += 4 + Math.max(P ? s.size(P).h : 0, s.size(Q).h);
    }
  } else {
    const xs = q.R.map((r) => r.x),
      ys = q.R.map((r) => r.y),
      T = ticks(Math.min(...ys), Math.max(...ys), s.phone ? 4 : 5),
      left = Math.ceil(Math.max(...T.map((t) => s.m(`${t.text} ${u(g)}`, sz, "r")))) + 12,
      top = 6;
    L = lay(g, left, s.w - EDGE, top, s.phone ? 330 : 420);
    const y = scale(Math.min(...ys), Math.max(...ys), L.y(Math.min(...ys)), L.y(Math.max(...ys))),
      x = scale(Math.min(...xs), Math.max(...xs), L.x(Math.min(...xs)), L.x(Math.max(...xs)));
    leftAxis(
      s,
      y,
      T.map((t, i) => (i === T.length - 1 ? { ...t, text: `${t.text} ${u(g)}`.trim() } : t)),
      left,
      L.box.x + L.box.w,
      "",
      0,
    );
    // A grid reference says which way up a plan is to somebody who knows them, and this says it to anybody.
    if (/^north/i.test(g.name("y")) && /^east/i.test(g.name("x"))) s.write("ground", [{ text: "North \u2191", size: sz, tone: "muted" }], 0, 0);
    const { box } = L;
    s.line("ground", `M${r1(box.x)} ${r1(box.y)}H${r1(box.x + box.w)}V${r1(box.y + box.h)}H${r1(box.x)}Z`, "gx-tick");
    marks = field(s, g, L, rad);
    const TX = ticks(Math.min(...xs), Math.max(...xs), s.phone ? 4 : 6);
    s.h = footAxis(
      s,
      x,
      TX.map((t, i) => (i === TX.length - 1 ? { ...t, text: `${t.text} ${u(g)}`.trim() } : t)),
      box.y + box.h,
      left,
      box.x + box.w,
      "",
    );
    const e = edge(g),
      half = e ? s.w / 2 - 10 : 200,
      A = e
        ? says1(`${e.inH} of ${e.inN}`, `${many(g)} in the ${e.part} ${did(g)}`, Math.min(200, half), true)
        : says1(`${q.hits} of ${q.n}`, `${many(g)} ${did(g)}`, 200, true),
      B = e ? says1(`${e.outH} of ${e.outN}`, "everywhere else", Math.min(200, half), false) : null,
      free = s.w - EDGE - (box.x + box.w),
      wide = Math.max(s.size(A).w, B ? s.size(B).w : 0);
    if (e) {
      const flat = e.side === "north" || e.side === "south",
        v = r1(flat ? L.y(e.at) : L.x(e.at));
      s.line("guides", flat ? `M${r1(box.x)} ${v}H${r1(box.x + box.w)}` : `M${v} ${r1(box.y)}V${r1(box.y + box.h)}`, "gx-guide");
    }
    if (free > wide + 24) {
      const y0 = e?.side === "south" ? box.y + box.h - s.size(A).h : box.y + 4;
      s.write("finding", A, box.x + box.w + 22, y0);
      if (B) s.write("groups>finding", B, box.x + box.w + 22, e?.side === "south" ? box.y + 4 : box.y + box.h - s.size(B).h);
    } else {
      s.write("finding", A, 0, s.h + 6);
      if (B) s.write("groups>finding", B, s.w / 2 + 4, s.h + 6);
      s.h += 6 + Math.max(s.size(A).h, B ? s.size(B).h : 0);
    }
  }
  const other = (g.col("end")?.levels ?? []).filter((l) => l !== hit(g)),
    n = (l: string) => q.R.filter((r) => word(g, "end", r.i) === l).length;
  if (other.length > 1) under(s, `The light dots: ${list(other.map((l) => `${low(l)} ${n(l)}`))}.`, true);
  answers(
    s,
    spots,
    g,
    marks,
    q.R.filter((r) => r.hit).map((r) => r.i),
  );
}

export const spots: Form = {
  id: "spots",
  offers(t, m) {
    const f = find(t, m);
    if (!f) return [];
    const H = hitOf(f, t, "", wrote(m)),
      row = /\bshots?\b/i.test(wrote(m)) ? "shot" : "one";
    return [
      {
        form: "spots",
        table: t.id,
        parts: { x: f.x.name, y: f.y.name, end: f.end.name },
        says: `where each ${row} was, to scale, the ones marked ${low(H).split(" ").slice(0, 3).join(" ")} dark`,
      },
    ];
  },
  fromFile(o, told, m) {
    const t = m.tables.find((q) => q.id === o.table),
      f = t && find(t, m);
    return t && f
      ? build(f, told, t, m)
      : { miss: "no places with what happened at each", ask: "Which columns say where each one was, and what happened there?" };
  },
  facts(g) {
    const q = tally(g),
      s = did(g),
      out: Vouched[] = [];
    if (pitch(g))
      out.push(
        { key: "in", value: q.inH, dp: 0, of: q.inN, whole: "nin", says: `goals from inside the penalty area box ${s} scored` },
        { key: "out", value: q.outH, dp: 0, of: q.outN, whole: "nout", says: `goals from outside the penalty area box long range ${s} scored` },
        { key: "nin", value: q.inN, dp: 0, of: q.n, whole: "n", says: `${many(g)} taken from inside the penalty area box` },
        { key: "nout", value: q.outN, dp: 0, of: q.n, whole: "n", says: `${many(g)} taken from outside the penalty area box` },
        ...(q.inN
          ? [{ key: "in%", value: (100 * q.inH) / q.inN, dp: 0, unit: "%", says: `of ${many(g)} from inside the area ${s} conversion scored` }]
          : []),
        ...(q.outN
          ? [{ key: "out%", value: (100 * q.outH) / q.outN, dp: 0, unit: "%", says: `of ${many(g)} from outside the area ${s} conversion scored` }]
          : []),
        ...(q.outN ? [{ key: "nout%", value: (100 * q.outN) / q.n, dp: 0, unit: "%", says: `of ${many(g)} were taken from outside the area` }] : []),
        ...(q.outH && q.inN
          ? [{ key: "times", value: q.inH / q.inN / (q.outH / q.outN), dp: 0, says: "times as likely as often inside outside" }]
          : []),
      );
    out.push(
      { key: "hits", value: q.hits, dp: 0, of: q.n, whole: "n", says: `${many(g)} ${s} ${low(hit(g))} in all` },
      { key: "n", value: q.n, dp: 0, says: `${many(g)} in all with a place` },
    );
    const e = edge(g);
    if (e)
      out.push(
        { key: "in", value: e.inH, dp: 0, of: e.inN, whole: "nin", says: `${many(g)} in the ${e.part} ${s}` },
        { key: "out", value: e.outH, dp: 0, of: e.outN, whole: "nout", says: `${many(g)} everywhere else ${s}` },
        { key: "nin", value: e.inN, dp: 0, of: q.n, whole: "n", says: `${many(g)} that stood in the ${e.part}` },
        { key: "nout", value: e.outN, dp: 0, of: q.n, whole: "n", says: `${many(g)} that stood everywhere else` },
      );
    if (q.n) out.push({ key: "hits%", value: (100 * q.hits) / q.n, dp: 0, unit: "%", says: `of all ${many(g)} ${s}` });
    if (pitch(g))
      for (const [k, l, w] of [
        ["near", q.R.filter((r) => r.hit), `typical median distance ${s} goal`],
        ["nearno", q.R.filter((r) => !r.hit), "typical median distance missed not scored"],
      ] as const)
        if (l.length) out.push({ key: k, value: median(l.map(far)), dp: 0, unit: "m", says: w });
    return out;
  },
  draw,
  tile(s, g) {
    s.h = s.tall ?? s.w * 0.75;
    if (!rowsOf(g).length) return;
    const L0 = lay(g, 8, s.w - 8, 0, s.h - 22),
      dx = (s.w - L0.box.w) / 2 - L0.box.x,
      dy = (s.h - L0.box.h) / 2 + (pitch(g) ? 4 : 0),
      L: Lay = { ...L0, x: (v) => L0.x(v) + dx, y: (v) => L0.y(v) + dy, box: { ...L0.box, x: L0.box.x + dx, y: L0.box.y + dy } };
    if (pitch(g)) pitchLines(s, L);
    else s.line("ground", `M${r1(L.box.x)} ${r1(L.box.y)}H${r1(L.box.x + L.box.w)}V${r1(L.box.y + L.box.h)}H${r1(L.box.x)}Z`, "gx-tick");
    answers(s, spots, g, field(s, g, L, rowsOf(g).length > 160 ? 2 : 2.8), []);
  },
  count(g, short) {
    const q = tally(g),
      end = /^went in$/.test(did(g)) ? "The bold ones went in." : `The bold ones ${did(g)}.`;
    return short
      ? `${q.n} ${many(g)}, a dot where each was. ${end}`
      : `${q.n} ${many(g)}, one dot each, where ${pitch(g) ? "it was taken" : "it stood"}. ${end}`;
  },
  speak(g) {
    const q = tally(g);
    return pitch(g)
      ? `${q.inH} of ${q.inN} ${many(g)} from inside the penalty area ${did(g)}, and ${q.outH} of ${q.outN} from outside it. ${q.n} in all.`
      : `${q.hits} of ${q.n} ${many(g)} ${did(g)}, each at its place.${edgeSaid(g)}`;
  },
  table(g) {
    const q = tally(g),
      R = [...q.R.filter((r) => r.hit), ...q.R.filter((r) => !r.hit)].slice(0, 120),
      dp = g.col("x")?.dp ?? 0;
    return {
      heads: [cap(one(g)), g.name("x"), g.name("y"), g.name("end")],
      rows: [
        [`All ${many(g)}`, "", "", `${q.hits} of ${q.n} ${did(g)}`],
        ...(pitch(g)
          ? [
              ["Inside the penalty area", "", "", `${q.inH} of ${q.inN} ${did(g)}`],
              ["Outside it", "", "", `${q.outH} of ${q.outN} ${did(g)}`],
            ]
          : []),
        ...[edge(g)].flatMap((e) =>
          e
            ? [
                [`In the ${e.part}`, "", "", `${e.inH} of ${e.inN} ${did(g)}`],
                ["Everywhere else", "", "", `${e.outH} of ${e.outN} ${did(g)}`],
              ]
            : [],
        ),
        ...R.map((r) => [`${cap(one(g))} ${r.i + 1}`, `${number(r.x, dp)} ${u(g)}`.trim(), `${number(r.y, dp)} ${u(g)}`.trim(), word(g, "end", r.i)]),
      ],
    };
  },
  press(g, k) {
    const r = rowsOf(g).find((q) => q.i === k)!,
      dp = g.col("x")?.dp ?? 0;
    return {
      title: cap(low(word(g, "end", k)) || one(g)),
      rows: pitch(g)
        ? [
            { shade: r.hit ? ("strong" as const) : ("soft" as const), text: `${number(far(r), 0)} m from the middle of the goal` },
            { text: r.in ? "Inside the penalty area" : "Outside the penalty area" },
          ]
        : [
            { shade: r.hit ? ("strong" as const) : ("soft" as const), text: `${number(r.x, dp)} ${u(g)} across`.replace("  ", " ") },
            { text: `${number(r.y, dp)} ${u(g)} up`.replace("  ", " ") },
          ],
    };
  },
  own(g) {
    const q = tally(g);
    return pitch(g)
      ? `${q.inH} of ${q.inN} ${many(g)} inside the area ${did(g)}, ${q.outH} of ${q.outN} outside`
      : `${q.hits} of ${q.n} ${many(g)} ${did(g)}`;
  },
  means(g, a): Fault[] {
    const t = a.title ?? titleOf(g),
      q = tally(g),
      bad = (what: string): Fault[] => [{ rule: "M11", what }];
    if (q.n < 10 || !q.hits)
      return [
        { rule: "M7", what: "too few places, or none that ended the way the finding speaks of", ask: "Where was each one, and what happened there?" },
      ];
    if (g.r.origin === "code") return [];
    const wrong = sides(g, t, q, bad);
    if (wrong.length || !pitch(g)) return wrong;
    const all = /\bmost(?: of the)?\s(?:\w+\s)?shots\s(?:taken\s)?from\s(?:\w+\s)?(inside|outside)\b.*\b(?:went in|scored|were goals|goals)\b/i.exec(
      t,
    );
    if (all && (/^in/i.test(all[1]!) ? q.inH * 2 <= q.inN : q.outH * 2 <= q.outN)) return bad("fewer than half of those went in");
    const than = /\b(more|fewer) goals\b.*?\b(inside|outside)\b.*\bthan\b/i.exec(t);
    if (than && (/^in/i.test(than[2]!) ? q.inH > q.outH : q.outH > q.inH) !== /^more/i.test(than[1]!))
      return bad(`${q.inH} goals came from inside and ${q.outH} from outside`);
    const inside = t.search(/\binside\b|\bclose(?:r)?\b/i),
      outside = t.search(/\boutside\b|\blong[- ]range\b|\bfrom (?:distance|range|far)\b/i),
      more = /(?<!\bno )\b(?:more|most|better|higher|likelier|best)\b/i.test(t),
      less = /\b(?:less|fewer|rarely|seldom|worse|lower|least|hardly ever)\b/i.test(t),
      a1 = q.inN ? q.inH / q.inN : 0,
      b1 = q.outN ? q.outH / q.outN : 0,
      // "More shots were taken from outside" is about how many, and not about how many went in.
      rate = /\b(?:went in|scor\w+|goals?|convert\w*|conversion|success\w*|in the net|likel\w+)\b/i.test(t);
    if (rate && more !== less && inside >= 0 !== outside >= 0) {
      const up = inside >= 0 ? a1 > b1 : b1 > a1;
      if (up !== more) return bad(`the title says the opposite of the counts: ${q.inH} of ${q.inN} inside and ${q.outH} of ${q.outN} outside`);
    }
    return [];
  },
};
