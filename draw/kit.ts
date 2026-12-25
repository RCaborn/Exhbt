import type { Fact } from "../recipe";
import { CAUTION } from "./doubt";
import { r1 } from "./marks";
import { KNOWN, type Box } from "./place";
import { EDGE, LEAD, type Graph, type Layer, type Line, type Note, type Scene, type Shade } from "./scene";
import { match } from "./slice";
import { book, wrap, type Weight } from "./text";
export { EDGE };

/** What the small tables' drawings share: sizes, upright lines that break for words, a name at the head of a line, and words under the graph. */
export type Pt = [number, number];
export const short = (t: string) =>
  t
    .replace(/,(?!\d).*$/, "")
    .replace(/\s*\([^)]*\)\s*$/, "")
    .trim();
export const cap = (t: string) => (/^(?:[a-z][A-Z]|[mnop]-[a-z]{5}|p\s?[=<>\u2264\u2265])/.test(t) ? t : t.charAt(0).toUpperCase() + t.slice(1));
/** A mark's radius, the size of a number picked out, and the clear space between a mark and its number. */
export const R = (s: Scene) => (s.look.dot / 2) * (s.phone ? 4.4 : 5);
/** The size of the number the title is about. Where the title doesn't speak of the marked point, its number is no larger than the rest. */
export const BIG = (s: Scene) => (s.mute ? s.tag + 1 : s.phone ? 21 : 25);
export const GAP = 8;
export const path = (p: readonly Pt[]) => p.map(([a, b], i) => `${i ? "L" : "M"}${r1(a)} ${r1(b)}`).join("");
/** Keeps words off a line. */
export const held = (s: Scene, a: Pt, b: Pt, guide = false) => s.room.line(a, b, 2, guide);

export const PLACES = /\b(?:place|placing|position|rank|ranking|finish)\b/i;
/** A scale that runs the other way up says so, in the words the write-up uses for its two ends. */
function whichWay(g: Graph, name: string): string {
  if (
    g.r.y.every((n) => {
      const v = g.val(n);
      return v.some((q) => q !== null) && v.every((q) => q === null || q <= 0);
    })
  )
    return "biggest minus at the top";
  const all = `${g.words(g.r.title)} ${g.words(g.r.note)} ${g.r.tested ?? ""}`.toLowerCase(),
    n = name.toLowerCase();
  if (/\bat the top\b|\bsmallest first\b|\bup is\b/.test(n)) return "";
  if (/magnitude/.test(n) && /bright|faint|star|\bdim/.test(`${all} ${n}`)) return "brightest at the top";
  if (PLACES.test(n)) return "first at the top";
  if (/\b(?:time|seconds|minutes)\b/.test(n) && /fast|quick/.test(all)) return "fastest at the top";
  return "smallest at the top";
}
/** A scale's name, and which way up it is where less is more. */
export const turned = (g: Graph, name: string): string => {
  const way = g.r.flip ? whichWay(g, name) : "";
  return [name, way].filter(Boolean).join(", ");
};

/** The rows a fact names. For a difference, the second row of the two is the one it is about, so it comes last. */
export function rowsOf(g: Graph, f?: Fact): number[][] {
  if (!f) return [];
  const of = (q?: Fact) => {
    const m = q?.where ? match(g.data, q.where) : null;
    return m && !m.every(Boolean) ? m.flatMap((v, i) => (v ? [i] : [])) : [];
  };
  if (f.kind === "past") return [of(g.fact(f.parts?.[0]) ?? undefined)];
  return f.parts?.length === 2 ? f.parts.map((id) => of(g.fact(id))) : [of(f)];
}
export const ends = (f?: Fact) => !!f && ["diff", "ratio", "percent"].includes(f.kind) && f.parts?.length === 2;
/** Whether a fact is the smallest, the largest or one row's own value, so that exactly one row is it. */
export function topRow(g: Graph, f: Fact | undefined, V: (number | null)[]): number {
  const q = f?.kind === "past" ? g.fact(f.parts?.[0]) : f;
  if (!q || !["min", "max", "value"].includes(q.kind)) return -1;
  const m = q.where ? match(g.data, q.where) : null;
  let k = -1;
  V.forEach((v, i) => {
    if (v !== null && (!m || m[i]) && Math.abs(v - q.value) < 1e-6 * Math.max(1, Math.abs(v))) k = k < 0 ? i : k;
  });
  return k;
}

/** An upright line, broken wherever words lie across it, so it is drawn after they are written. */
export function upright(
  s: Scene,
  layer: Layer,
  px: number,
  from: number,
  to: number,
  cls: string,
  /** Behind every mark, so that a dot on the line stays whole. */ back = false,
): void {
  const words = s.room.held
    .filter((b) => b.kind === "label" && px > b.x - 3 && px < b.x + b.w + 3 && b.y < to && b.y + b.h > from)
    .sort((a, b) => a.y - b.y);
  let d = "",
    y = from;
  for (const b of words) {
    if (b.y - 1 > y + 5) d += `M${r1(px)} ${r1(y)}V${r1(b.y - 1)}`;
    y = Math.max(y, b.y + b.h + 1);
  }
  if (y < to - (words.length ? 13 : 4)) d += `M${r1(px)} ${r1(y)}V${r1(to)}`;
  if (back) s.behind(layer, d, cls);
  else if (d) s.line(layer, d, cls);
}
/** A level line behind a row, broken wherever words or a dot lie on it, with no crumbs left between a dot and its number. */
export function level(s: Scene, layer: Layer, y: number, from: number, to: number, cls: string): void {
  const on = s.room.held
      .filter((b) => b.kind !== "line" && y > b.y + 2 && y < b.y + b.h - 2 && b.x < to && b.x + b.w > from)
      .sort((a, b) => a.x - b.x),
    CRUMB = 13;
  let d = "",
    x = from;
  for (const b of on) {
    const gap = b.kind === "mark" ? 0 : 5;
    if (b.x - gap > x + (d || x > from ? CRUMB : 5)) d += `M${r1(x)} ${r1(y)}H${r1(b.x - gap)}`;
    x = Math.max(x, b.x + b.w + gap);
  }
  if (to > x + (x > from ? CRUMB : 4)) d += `M${r1(x)} ${r1(y)}H${r1(to)}`;
  if (d) s.line(layer, d, cls);
}
/** A name in `n` rows of words, or in one more where that saves its end. What still doesn't fit ends in "…", and the whole name is one press away. */
export function fitRows(s: Scene, text: string, max: number, weight: Weight, n = 2): string[] {
  const l = wrap(text, max, s.tag, weight, s.m),
    wide = (t: string) => s.m(t, s.tag, weight) > max;
  if (l.length <= (n > 1 ? n + 1 : 1) && !l.some(wide)) return l;
  const out: string[] = [""];
  let cut = false;
  for (const w of text.trim().split(/\s+/)) {
    const t = `${out.at(-1)} ${w}`.trim();
    if (!wide(t)) out[out.length - 1] = t;
    else if (out.length < n && out.at(-1)) out.push(w);
    else {
      cut = true;
      if (!out.at(-1)) out[out.length - 1] = w;
      else if (out.length < n) out.push(w);
      break;
    }
  }
  const last = out.length - 1;
  if (cut || wide(out[last]!)) {
    let t = out[last]!;
    while (t.length > 1 && wide(`${t}\u2026`)) t = /\s\S+$/.test(t) && t.length > 12 ? t.replace(/\s\S+$/, "") : t.slice(0, -1);
    out[last] = `${t.replace(/[,;:\s(]+$/, "")}\u2026`;
  }
  return out;
}
/** What each shade is, said once over the rows. */
export function keyed(s: Scene, key: [Shade, string][], tail: string | undefined, y: number, rad: number): number {
  const h = s.tag * LEAD;
  let x = 0,
    line = y;
  for (const [shade, t] of key) {
    const max = s.w - EDGE - 2 * rad - 8,
      w = 2 * rad + 8 + s.m(t, s.tag, "b") + 1;
    if (x && x + w > s.w - EDGE) {
      x = 0;
      line += h + 4;
    }
    const l = fitRows(s, t, max, "b");
    s.marks("groups>finding", shade as "soft" | "strong", [[x + rad + 1, line + h / 2]], rad, { sole: true });
    s.write(
      "groups>finding",
      l.map((text) => ({ text, weight: "b" as const })),
      x + 2 * rad + 8,
      line,
    );
    line += (l.length - 1) * h;
    x += w + 21;
  }
  if (tail) {
    const w = s.m(tail, s.tag, "r") + 1;
    if (x && x + w > s.w - EDGE) {
      x = 0;
      line += h + 2;
    }
    s.write("groups>finding", [{ text: tail, tone: "muted" }], x, line);
  }
  return line + h;
}
/** Where the name of an upright line goes: beside its head on the side with room, in as few rows as that takes, or over its head where neither side has any. */
export function flag(s: Scene, text: string, px: number, left = 0): { lines: Line[]; x: number; anchor: "start" | "end"; h: number; over: boolean } {
  const z = s.tag,
    gap = 7,
    right = s.w - EDGE - px - gap,
    back = px - gap - left,
    w = s.m(text, z, "r") + 1,
    fits = (max: number) => {
      const l = wrap(text, Math.max(20, max), z, "r", s.m);
      return { l, ok: l.every((t) => s.m(t, z, "r") + 1 <= max) };
    };
  const side = w <= right ? 1 : w <= back ? -1 : right >= back ? 1 : -1,
    one = fits(side > 0 ? right : back),
    lay = (l: string[]) => l.map((t) => ({ text: t }));
  if (one.ok && one.l.length <= 3)
    return { lines: lay(one.l), x: side > 0 ? px + gap : px - gap, anchor: side > 0 ? "start" : "end", h: one.l.length * z * LEAD, over: false };
  const l = wrap(text, s.w - left - EDGE, z, "r", s.m),
    wide = Math.max(...l.map((t) => s.m(t, z, "r"))) + 1;
  return { lines: lay(l), x: Math.max(left, Math.min(s.w - EDGE - wide, px - wide / 2)), anchor: "start", h: l.length * z * LEAD, over: true };
}
/** Each line is named where it ends. Names too close together are spread in the order of their lines, so no two leaders cross. Their places are held at once; what is returned writes them, after the numbers along the lines. */
export type Tag = {
  name: string[];
  n?: string;
  /** Its value in the size of its name, where no line is picked out. */ v?: string;
  y: number;
  from: Pt;
  /** The middle height of the line before its end: two that end together are named in the order they stood in. */ was?: number;
  sh: Shade;
  k: number;
  /** What the title makes of its number, small, under its name: "21% less". */ sum?: string;
  /** Words about the line's last point, under its name. */ note?: string[];
  /** Told where a limit's level line has to stop, so that it can bend to its name beside the others' lines and cross none of them. */ stop?: (
    x: number,
  ) => void;
};
export function endNames(
  s: Scene,
  list: Tag[],
  o: {
    top: number;
    foot: number;
    right: number;
    rad: number;
    big: number;
    bold: (k: number) => boolean;
    /** The step the names come in with, where their lines come after the marks. */ step?: Layer;
  },
  reach: (y: number) => void,
): () => void {
  // The values give way before a name does.
  const /* A name set in bold heads its own note. Any other words over a note would read as its first ones. */ own = (q: Tag) =>
      q.note && (q.sum || !o.bold(q.k)) ? s.air : 0,
    tall = (q: Tag) => (q.name.length + (q.v ? 1 : 0) + (q.sum ? 1 : 0) + (q.note?.length ?? 0)) * s.tag * LEAD + own(q) + (q.n ? o.big * 1.1 : 0),
    /* What a name keeps clear under it. "4.6% more" and a note are no part of the next line's name. */ clear = (q: Tag) =>
      q.sum || q.note
        ? s.air
        : /* A number over a name, and under it another line's number: air says which is whose. */ list.length > 2 &&
            list.some((t) => t.n || t.v || t.k === -2)
          ? s.air * 0.6
          : 0,
    full = () =>
      list.reduce((a, q) => a + tall(q) + /* That air gives way before a number does. */ (q.sum || q.note ? s.air : 0), 0) > o.foot + 10 - o.top;
  if (list.some((q) => q.sum) && full()) list = list.map((q) => ({ ...q, sum: undefined }));
  if (list.some((q) => q.v) && full()) list = list.map((q) => ({ ...q, v: undefined }));
  let tags = list
    .map((q) => ({ ...q, h: tall(q) }))
    .sort(
      (a, b) =>
        Math.round(a.from[1]) - Math.round(b.from[1]) ||
        (a.k === -2 ? 1 : 0) - (b.k === -2 ? 1 : 0) ||
        (Math.abs(a.from[0] - b.from[0]) < 1 && a.k !== -2 && b.k !== -2 ? (a.was ?? a.from[1]) - (b.was ?? b.from[1]) : a.from[1] - b.from[1]),
    );
  // Lines that end on one pixel have one place to be led from, so that names in the order the lines stood in before never cross their leaders.
  tags.forEach((q, j) => {
    const p = tags[j - 1];
    if (p && p.k !== -2 && q.k !== -2 && Math.round(p.from[1]) === Math.round(q.from[1]) && Math.abs(p.from[0] - q.from[0]) < 1) q.from = p.from;
  }); // Words under a name may go below the foot, unless the last step's own name reaches into their margin.
  const wide = s.room.held.some((b) => b.kind === "label" && b.x + b.w > o.right + 5 && b.y > o.foot - 2 && b.y < o.foot + 40),
    last = o.foot + (tags.at(-1)?.note && !wide ? 48 : 10),
    room = last - o.top;
  // Where they still don't fit, the quiet line whose name stands closest to another's is left for the press and the table, and that is said.
  let gone = 0;
  while (tags.reduce((a, q) => a + q.h, 0) > room) {
    const quiet = tags
      .map((q, j) => ({ j, sh: q.sh, k: q.k, near: Math.min(j ? q.y - tags[j - 1]!.y : 1e9, j < tags.length - 1 ? tags[j + 1]!.y - q.y : 1e9) }))
      .filter((q) => q.sh === "quiet" || (q.sh === "soft" && !tags.some((t) => t.sh === "quiet")));
    if (quiet.length < 2) break;
    const cut = quiet.sort((a, b) => a.near - b.near)[0]!.j;
    tags = tags.filter((_, j) => j !== cut);
    gone++;
  }
  if (gone) s.said.push(`Press a line to see its name`);
  const need = tags.slice(0, -1).reduce((a, q) => a + clear(q), 0),
    give = need ? Math.max(0, Math.min(1, (room - tags.reduce((a, q) => a + q.h, 0)) / need)) : 1;
  for (let go = 0; go < 80; go++) {
    let moved = false;
    for (let j = 1; j < tags.length; j++) {
      const a = tags[j - 1]!,
        b = tags[j]!,
        over = a.y + a.h / 2 + Math.max(1, clear(a) * give) - (b.y - b.h / 2);
      if (over > 0.2) {
        a.y -= over / 2;
        b.y += over / 2;
        moved = true;
      }
    }
    if (!moved) break;
  }
  let from = o.top;
  for (const [j, q] of tags.entries()) {
    q.y = Math.max(q.y, from + q.h / 2);
    from = q.y + q.h / 2 + (j < tags.length - 1 ? clear(q) * give : 0);
  }
  let to = Math.max(last, from > last && tags.reduce((a, q) => a + q.h, 0) > room ? from : 0);
  for (let j = tags.length - 1; j >= 0; j--) {
    const q = tags[j]!,
      p = tags[j - 1];
    q.y = Math.min(q.y, to - q.h / 2);
    to = q.y - q.h / 2 - (p ? clear(p) * give : 0);
  }
  reach(Math.max(...tags.map((q) => q.y + q.h / 2)));
  const far = (q: (typeof tags)[number]) => Math.abs(q.y - q.from[1]) > 7 || q.from[0] < o.right - 40;
  for (const q of tags) {
    s.room.hold({ x: o.right + 9, y: q.y - q.h / 2, w: s.w - o.right - 9, h: q.h }, "label");
    if (q.k !== -2 && far(q)) held(s, [q.from[0] + o.rad + 3, q.from[1]], [o.right + 5, q.y]);
  }
  const bend = Math.min(o.right, ...tags.filter((q) => q.k !== -2).map((q) => q.from[0] + o.rad + 3));
  for (const q of tags) if (q.k === -2 && far(q)) q.stop?.(bend);
  return () => {
    for (const q of tags) {
      const limit = q.k === -2,
        end = o.right + (limit ? 1 : 5);
      if (far(q))
        s.line(
          limit ? "groups>guides" : (o.step ?? "groups>marks"),
          `M${r1(limit ? (q.stop ? bend : o.right) : q.from[0] + o.rad + 3)} ${r1(q.from[1])}L${r1(limit ? o.right + 6 : end)} ${r1(q.y)}`,
          limit ? "gx-guide" : "gx-lead gx-faded",
        );
      if (q.n) s.write("finding", [{ text: q.n, size: o.big, weight: "f" }], o.right + 9, q.y - q.h / 2 - 2, "start", { halo: true });
      if (q.v)
        s.write(
          o.step ?? "groups>marks",
          [{ text: q.v, weight: "b" as const, ...(q.sh === "quiet" ? { tone: "muted" as const } : {}) }],
          o.right + 9,
          q.y - q.h / 2,
          "start",
          { halo: true },
        );
      s.write(
        limit ? "guides" : (o.step ?? "groups>marks"),
        q.name.map((text) => ({
          text,
          weight: limit || !o.bold(q.k) ? ("r" as const) : ("b" as const),
          ...(q.sh === "quiet" ? { tone: "muted" as const } : {}),
        })),
        o.right + 9,
        q.y - q.h / 2 + (q.n ? o.big * 1.1 : 0) + (q.v ? s.tag * LEAD : 0),
        "start",
        { halo: true },
      );
      const under1 = q.y - q.h / 2 + (q.n ? o.big * 1.1 : 0) + (q.v ? s.tag * LEAD : 0) + q.name.length * s.tag * LEAD;
      if (q.sum) {
        s.write("finding", [{ text: q.sum, tone: "muted" }], o.right + 9, under1, "start", { halo: true });
        s.sums.push(q.sum);
      }
      if (q.note)
        s.write(
          "finding",
          q.note.map((text) => ({ text })),
          o.right + 9,
          under1 + (q.sum ? s.tag * LEAD : 0) + own(q),
          "start",
          { halo: true },
        );
    }
  };
}
/** Words under the graph, inside the picture, so each width carries its own. */
export function under(s: Scene, text: string): void {
  if (!s.words || !text) return;
  /* A tile's own heading has said it, and there is no height under the drawing. */ if (s.tall) {
    s.asides.push(text);
    return;
  }
  const lines = wrap(text, s.w - EDGE, s.tag, "r", s.m);
  s.write(
    "finding",
    lines.map((t) => ({ text: t })),
    0,
    s.h + 12,
  );
  s.h += 14 + lines.length * s.tag * LEAD;
}

/** A few words beside a number, their last line level with its foot: to its right if they fit there, or to its left, in as few rows as that takes. Null when neither side has room. */
export function flank(
  s: Scene,
  num: Box,
  size: number,
  text: string,
  left: number,
  right: number,
  most = 3,
  quiet = false,
  /** The number alone, where a word already stands beside it. */ own = num,
): Box | null {
  if (!s.words || !text) return null;
  const foot = num.y + size * 0.97,
    gap = 8;
  for (const [n, side] of [
    [1, 1],
    [2, 1],
    [1, -1],
    [2, -1],
    [3, 1],
    [3, -1],
  ] as const) {
    const room = Math.min(n === 1 ? 460 : 300, side > 0 ? right - num.x - num.w - gap : num.x - gap - left);
    if (n > most || room < 56) continue;
    const l = wrap(text, room, s.tag, "r", s.m);
    if (l.length > n || l.some((t) => s.m(t, s.tag, "r") > room)) continue;
    const lines: Line[] = l.map((t) => ({ text: t, ...(quiet ? { tone: "muted" as const } : {}) })),
      z = s.size(lines),
      b = { x: side > 0 ? num.x + num.w + gap : num.x - gap - z.w, y: foot - s.tag * 0.97 - (l.length - 1) * s.tag * LEAD, w: z.w, h: z.h };
    // While every mark's place is known, the clear place is known to the pixel. Among a great many it is judged by how full each small square is.
    if (
      b.y < 0 ||
      !s.room.free(b, 4, 2, own) ||
      (s.room.marks >= KNOWN && s.room.under({ x: b.x, y: b.y + 2, w: b.w, h: b.h - 6 })) ||
      s.room.over({ x: b.x, y: b.y - 1, w: b.w, h: b.h + 3 }, KNOWN - 1)
    )
      continue;
    return s.write(quiet ? "guides" : "finding", lines, side > 0 ? b.x : num.x - gap, b.y, side > 0 ? "start" : "end", { halo: true });
  }
  return null;
}

/**
 * The note without the number that is printed large right beside it: "Roundest stretch, 0.66 at the far end" beside 0.66 is
 * "Roundest stretch at the far end". Only where the number stands between commas or at an end, so what is left reads as it was written.
 */
export function lighter(note: string, shown: string): string {
  const n = /\d[\d,]*(?:\.\d+)?/.exec(shown)?.[0];
  if (!n) return note;
  const c = /^(\d{1,3}):(\d\d)$/.exec(shown.trim());
  const N = c
      ? `(?:${shown.trim()}|${Number(c[1])} (?:h|min) ${Number(c[2])} (?:min|s))`
      : `(?:about |just )?[-\u2212£$€<>~]?${n.replace(/\./g, "\\.")}\\+?(?:\\s?(?:%|°[CF]?|[A-Za-zµΩ][A-Za-zµΩ/²³⁻¹·]{0,7}(?=[\\s,;.]|$)))??`,
    cut = [
      [new RegExp(`^(.*\\S), ${N}(?= (?:at|in|on|for|with|after|before|by|from|when|near|over|under)\\b)`), "$1"],
      [new RegExp(`: ${N}, `), ": "],
      [new RegExp(`^${N}, `), ""],
      [new RegExp(`^${N} (?=(?:after|at|on|when|with|before|near)\\s+(?!\\d))`), ""],
      [new RegExp(`, ${N}, (?=[a-z])`), " "],
      [new RegExp(`, (?:rated |at |with )?${N}$`), ""],
      [new RegExp(`: ${N}(?: an? [a-z]+)?$`), ""],
    ] as const;
  for (const [re, to] of cut) {
    const t = note.replace(re, to).trim();
    if (t !== note && t.split(/\s+/).length > 1 && !/[,:;]$/.test(t)) return cap(t);
  }
  return note;
}
/** Words that say nothing alone, so a note made of these and of what the page has already is said twice. */
const SMALL = new Set(
  "a an the of at in on to by with for from and but or than as it its is was were are still only just after before under over above below past all each every both here there this that now then when per up down out not no end start".split(
    " ",
  ),
);
/** A note whose every number and every word is on the page already: in the title, on a scale, at the limit, or in a row's own name or number. */
export function saidTwice(g: Graph): boolean {
  const r = g.r,
    n = g.note();
  if (!n || n.chance || (!r.small && r.form !== "shares")) return false;
  const bare = (t: string) =>
      t
        .toLowerCase()
        .replace(/['\u2019]s\b/g, "")
        .replace(/(?<=\d),(?=\d{3})/g, ""),
    split = (t: string) => bare(t).match(/\d+(?:\.\d+)?|[a-z]+/g) ?? [],
    root = (w: string) => w.replace(/(?:ies|es|s)$/, ""),
    cells = [r.x, ...r.y].flatMap((c) => (c ? Array.from({ length: g.n }, (_, i) => g.print(c, i)) : []));
  const page = new Set(
      split(
        [
          g.words(r.title),
          ...[r.x, ...r.y, r.by].map((c) => g.name(c)),
          r.names.scale ?? "",
          g.limit(),
          ...(g.col(r.by)?.levels ?? []),
          ...cells,
        ].join(" "),
      ).map(root),
    ),
    unit1 = new Set(r.y.map((c) => g.col(c)?.unit?.toLowerCase()));
  return split(`${n.big ?? ""} ${n.text}`).every((w) => SMALL.has(w) || unit1.has(w) || page.has(root(w)));
}
/** The note as plain words: its number, what it says, and the caution about chance. */
export function noteWords(g: Graph): string {
  return saidTwice(g) ? "" : noteWhole(g);
}
/** The same for the press, where a note that says nothing new still stands. The caution about chance never goes there with it. */
export function noteWhole(g: Graph, pressed = false): string {
  const n = g.note();
  return n ? sentence(pressed ? { ...n, chance: undefined } : n) : "";
}
/** "10.2 cm, the only one over the limit", "38 at the highest count", "4.1 s. Oak was wet". */
const sentence = (n: Note): string =>
  [
    n.big && n.text
      ? soft(n.text)
        ? `${n.big}${/^[A-Z]/.test(n.text) ? "," : ""} ${n.text.charAt(0).toLowerCase()}${n.text.slice(1)}`
        : /^[A-Z]/.test(n.text)
          ? `${n.big}. ${n.text}`
          : `${n.big} ${n.text}`
      : (n.big ?? n.text),
    n.chance,
  ]
    .filter(Boolean)
    .join(". ");
/** The finding as a line under a graph that has no room for it, with whose it is in front. */
export function noteLine(g: Graph, n: Note): string {
  const at = g.noted()?.rows ?? [],
    by = g.col(g.r.by),
    k = at.length ? by?.v?.[at[0]!] : g.group(g.fact(g.r.mark)?.where),
    own = at.length === 1 ? g.label(at[0]!) : "";
  return fronted(own || (by?.levels && k != null && at.every((i) => by.v![i] === k) ? g.called(by.levels[k]!, g.r.by) : ""), sentence(n));
}
const LEADS =
  /^(?:a|all|also|an|after|ahead|almost|around|at|back|before|below|behind|best|biggest|both|brightest|by|clear|closest|cool|down|each|every|faintest|far|fell|first|from|hardly|highest|in|it|its|just|largest|last|least|longest|lowest|middle|more|most|nearest|nearly|no|none|not|now|on|one|only|over|past|quickest|rose|same|second|shortest|slowest|smallest|still|the|their|then|these|this|two|under|up|well|with|within|worst|above|half|three|four|five|six|twice|double|once|nobody|nothing|everyone|some|most|many|few|fewer|less|never|always|often|about|roughly|exactly|slightly|much|even|broken|lost|new|old|better|slower|faster|higher|lower|longer|shorter|warmer|cooler|wetter|drier|too|very)$/i;
/** Whether a note opens with a plain word, which can go on after a comma, and not with a name. */
const soft = (note: string) => {
  const first = note.split(/[\s,]/)[0]!;
  return LEADS.test(first) || /^[A-Z][a-z]+(?:est|ed|ing)$/.test(first);
};
/** A note that couldn't stand by its point says whose it is: "Reading room: rose from 1.4% to 3.2%". One that names it already stays as it is, and the caution about chance is of the title's gap and no one row's. */
export function fronted(name: string, note: string): string {
  if (note === CAUTION) return note;
  const key = name
      .toLowerCase()
      .split(/[^a-z0-9%.]+/)
      .filter((w) => w.length > 3 || /\d/.test(w)),
    low = note.toLowerCase();
  if (
    !name ||
    !note ||
    low.includes(name.toLowerCase()) ||
    key.some((w) => new RegExp(`(?<![a-z0-9.])${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![a-z0-9])`).test(low))
  )
    return note;
  return `${name}${/[:.]\s/.test(note) ? "." : ":"} ${/[:.]\s/.test(note) || !soft(note) ? note : note.charAt(0).toLowerCase() + note.slice(1)}`;
}

/** What a blank cell is missing: a reading where something was measured, a figure where it was counted or worked out. The unit is the column's own, or the one its name ends with ("Nitrate, mg/l as N"). */
const MEASURED =
  /^(?:°[CF]?|[µumcdkMG]?(?:m|g|l|s|A|V|W|N|J|Pa|Hz|T|F|H|Wh|eV)|min|h|hrs?|hours?|secs?|seconds?|minutes?|mins|mmHg|dB|ohms?|Ω|lux|pH|ppm|ppb|knots?|mph|rpm|bpm|kcal|N\/mm²|mol)(?=$|[\s\/²³·⁻])/;
export const missing = (u?: string, name = "") =>
  MEASURED.test((u ?? "").trim()) || MEASURED.test((/(?:,\s*|\()([^,()]+)\)?$/.exec(name)?.[1] ?? "").trim()) ? "reading" : "figure";
const FULL: Record<string, string> = book({
  jan: "January",
  feb: "February",
  mar: "March",
  apr: "April",
  may: "May",
  jun: "June",
  june: "June",
  jul: "July",
  july: "July",
  aug: "August",
  sep: "September",
  sept: "September",
  oct: "October",
  nov: "November",
  dec: "December",
  mon: "Monday",
  tue: "Tuesday",
  tues: "Tuesday",
  wed: "Wednesday",
  thu: "Thursday",
  thur: "Thursday",
  thurs: "Thursday",
  fri: "Friday",
  sat: "Saturday",
  sun: "Sunday",
});
/** A step along the bottom as a sentence says it: "in February", "on Monday", "in week 5", "at 40 °C". */
export function whenSaid(step: string, name: string, u?: string): string {
  const t = step.trim(),
    full = FULL[t.toLowerCase()] ?? t,
    unit = u && !t.includes(u) ? `${t}${/^[%°]/.test(u) && u !== "°C" ? "" : " "}${u}` : t;
  if (/^(?:Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day$/.test(full) || /^\d{1,2} [A-Z][a-z]{2,}/.test(t)) return `on ${full}`;
  if (
    /^(?:January|February|March|April|May|June|July|August|September|October|November|December)$/.test(full) ||
    /^(?:[A-Z][a-z]+ )?(?:1[4-9]|20)\d\d(?:[/-]\d\d)?$|^(?:FY|Q\d)\s?\d*|^(?:spring|summer|autumn|winter)/i.test(t)
  )
    return `in ${full}`;
  if (/^(?:week|month|year|term|lesson|chapter|session|round|phase|stage)s?\b/i.test(t)) return `in ${t.charAt(0).toLowerCase()}${t.slice(1)}`;
  if (/^days?\b/i.test(t)) return `on ${t.charAt(0).toLowerCase()}${t.slice(1)}`;
  const n = short(name).toLowerCase(),
    one = /^(week|month|year|term|day|hour|minute|session|visit|lesson|round|run|trial|lap)\b/.exec(n)?.[1];
  if (one && /^\d+$/.test(t)) return `${one === "day" ? "on" : /week|month|year|term|session|lesson|round/.test(one) ? "in" : "at"} ${one} ${t}`;
  return /^[-\u2212]?[\d.]/.test(t) ? `at ${unit}` : `for ${full}`;
}
export const listed = (t: readonly string[]) => (t.length < 2 ? (t[0] ?? "") : `${t.slice(0, -1).join(", ")} and ${t.at(-1)}`);
export type { Box };
