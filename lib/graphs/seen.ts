import { boxOf, painted, signs, type Pt, type Run, type Stroke, type Word } from "./painted";
import type { Shown } from "@/components/graphs/draw/shown";
import { typeset } from "@/components/graphs/draw/text";

/**
 * The finished picture held against what the drawing says it drew. Every mark, line, box, name and number the drawing wrote down (draw/shown.ts) is looked for on
 * the picture itself, and everything painted that nobody wrote down is a fault as well. What the check on the shape then works from (shape.ts) is what was found
 * here: how each set is really painted, where each bar really ends, which mark each name really points at, and what the scales really say.
 */
export type Look = { tone: string; dash: string; form: string };
export type Seen = {
  /** What is on the record and not on the picture, or on the picture and not on the record. */ off: string[];
  /** How each set is painted: with a line, with signs at its marks, or both. */ sets: { line: Look | null; signs: number; look: Look[] }[];
  /** Each bar as it is painted: its two ends along its length and its two sides. */ bars: Map<
    number,
    { from: number; to: number; sides: [number, number] }
  >;
  /** Which mark each set's name points at, by place in the marks, or by its look in a key. */
  named: { set: number; by: "mark" | "look"; marks: number[]; word: string; cut: boolean; value: string; look?: Look; y: number }[];
  /** The numbers and dates on the scales, each at the place where it stands. */ ticks: { axis: "along" | "up"; at: number; text: string }[];
  /** The names along the axis that can be read there. */ places: Set<string>;
  /** Numbers written at bars, each with the bar it stands at. */ printed: { mark: number; text: string }[];
  /** The other words on the picture. */ rest: string[];
  /** How each line that holds no readings is broken, by its place on the record. */ guides: (string | undefined)[];
};

/** Words as they compare: without spaces, the kind of quote, or the length of a dash. */
export const bare = (s: string): string =>
  typeset(s)
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\u2018\u2019\u201c\u201d'"\s\u00ad\u200b]/g, "")
    .replace(/[\u2010-\u2015\u2212]/g, "-");
/** Whether words on the picture are this name, whole or cut short, and what follows it. */
export function says(word: string, name: string): { cut: boolean; rest: string } | null {
  const [w, n] = [bare(word), bare(name)];
  if (!n) return null;
  if (w.startsWith(n)) return { cut: false, rest: w.slice(n.length) };
  const m = /^(.{2,}?)(?:\u2026|\.\.\.)(.*)$/.exec(w);
  if (!m) return null;
  // Cut at its end, or in its middle with the last words kept.
  if (n.startsWith(m[1]!)) return { cut: true, rest: m[2]! };
  return null;
}
const same = (a: Look, b: Look): boolean => a.tone === b.tone && a.dash === b.dash && a.form === b.form;

export function seenIn(shown: Shown, svg: string): Seen {
  const { strokes, words } = painted(svg),
    off: string[] = [],
    say = (t: string) => !off.includes(t) && off.push(t),
    [L, T, R, F] = shown.frame,
    name = (k: number) => shown.sets[k]?.name || "a set",
    near = (a: number, b: number, by = 0.6) => Math.abs(a - b) <= by,
    sets: Seen["sets"] = shown.sets.map(() => ({ line: null, signs: 0, look: [] })),
    looked = (k: number, look: Look) => {
      if (!sets[k]!.look.some((q) => same(q, look))) sets[k]!.look.push(look);
    },
    left = new Set(strokes),
    /** Strokes outside the plot stand before the names in a key. */ keys: Stroke[] = [];

  /* The frame, the grid and the axes. They may be there, and only where they belong. */
  const ends = shown.ends ?? {},
    [atNought, alongNought] = (["up", "along"] as const).map((k) => {
      const e = ends[k];
      return e && shown[k] === "numbers" && e[0] * e[1] <= 0 && e[0] !== e[1] ? -e[0] / (e[1] - e[0]) : null;
    });
  const upAcross = (f: number) => (shown.lying ? L + f * (R - L) : F - f * (F - T)),
    alongAcross = (f: number) => (shown.lying ? F - f * (F - T) : L + f * (R - L)),
    ticksAt: number[] = [];
  for (const s of strokes) {
    if (s.as !== "line") continue;
    const flat = s.runs.every((r) => r.pts.every((p, i) => !i || near(p.x, r.pts[i - 1]!.x, 0.05) || near(p.y, r.pts[i - 1]!.y, 0.05)));
    if (s.cls.has("gx-frame")) {
      left.delete(s);
      const b = boxOf(s.runs[0]!);
      if (![b.l - L, b.t - T, b.r - R, b.b - F].every((v) => Math.abs(v) < 1)) say("The frame isn't where the drawing says it is.");
    } else if (s.cls.has("gx-grid")) {
      if (flat) left.delete(s);
    } else if (s.cls.has("gx-tick") && !s.cls.has("gx-lead")) {
      left.delete(s);
      if (s.runs[0]!.pts.length === 2 && near(s.runs[0]!.pts[0]!.x, s.runs[0]!.pts[1]!.x, 0.05)) ticksAt.push(s.runs[0]!.pts[0]!.x);
    } else if (s.cls.has("gx-axis")) {
      // A line of its own only at nought.
      const b = boxOf(s.runs[0]!),
        upright = b.r - b.l < 0.1,
        spots = [atNought === null ? null : upAcross(atNought!), alongNought === null ? null : alongAcross(alongNought!)];
      if ((shown.lying === upright ? [spots[0]] : [spots[1]]).some((v) => v !== null && v !== undefined && near(v, upright ? b.l : b.t, 1)))
        left.delete(s);
    }
  }

  /* Signs: the marks of dots and of lines with marks, the loose dots of boxes, and the faint readings behind an average. */
  const spots = grid(shown.marks.map((m, i) => ({ x: m.x, y: m.y, i }))),
    loose = shown.loose ?? [],
    behind = grid((shown.behind ?? []).map((p, i) => ({ ...p, i }))),
    taken = new Set<number>(),
    looseLeft = new Set(loose.keys());
  for (const s of strokes) {
    if (s.as === "line") continue;
    const all = signs(s),
      out = all.every((q) => q.x < L - 6 || q.x > R + 6 || q.y < T - 6 || q.y > F + 6);
    if (!all.length) continue;
    if (out) {
      keys.push(s);
      left.delete(s);
      continue;
    }
    const look: Look = { tone: s.tone, dash: "", form: all[0]!.form };
    // All the signs of one stroke are of one set: the one that has a free mark at every place.
    const votes = new Map<number, number[]>(),
      given = new Set<number>();
    for (const q of all) {
      const met = new Set<number>();
      for (const i of spots(q.x, q.y, 1.2)) {
        const k = shown.marks[i]!.set;
        if (shown.marks[i]!.part !== "v" || taken.has(i) || met.has(k) || given.has(i)) continue;
        met.add(k);
        given.add(i);
        (votes.get(k) ?? votes.set(k, []).get(k)!).push(i);
      }
    }
    const [k, hits] = [...votes].sort((a, b) => b[1].length - a[1].length)[0] ?? [-1, []];
    if (!s.faint && hits.length === all.length && ["dots", "line", "line with marks"].includes(shown.sets[k]!.drawn)) {
      hits.forEach((i) => taken.add(i));
      sets[k]!.signs += hits.length;
      looked(k, look);
      left.delete(s);
      continue;
    }
    if (all.every((q) => loose.some((d) => Math.hypot(d.x - q.x, d.y - q.y) < 1.2))) {
      for (const q of all) looseLeft.delete([...looseLeft].find((i) => Math.hypot(loose[i]!.x - q.x, loose[i]!.y - q.y) < 1.2) ?? -1);
      left.delete(s);
      continue;
    }
    if (s.faint && all.every((q) => behind(q.x, q.y, 1.2).length)) left.delete(s);
  }
  if (looseLeft.size) say(`${looseLeft.size > 1 ? `${looseLeft.size} loose dots aren't` : "A loose dot isn't"} on the picture.`);

  /* The lines, stretch by stretch. */
  const key = (p: Pt) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`,
    round = (p: Pt): Pt => ({ x: Math.round(p.x * 10) / 10 + 0, y: Math.round(p.y * 10) / 10 + 0 }),
    pair = (a: Pt, b: Pt): string => {
      const [p, q] = [key(round(a)), key(round(b))];
      return p < q ? `${p}|${q}` : `${q}|${p}`;
    },
    joins = new Map<string, number[]>(),
    fine = strokes.filter((s) => s.as === "line" && s.cls.has("gx-fine")),
    inPlot = (s: Stroke) => s.runs.some((r) => r.pts.some((p) => p.x > L - 3 && p.x < R + 3 && p.y > T - 3 && p.y < F + 3));
  shown.joins.forEach(([a, b], i) => {
    const k = pair(shown.marks[a]!, shown.marks[b]!);
    (joins.get(k) ?? joins.set(k, []).get(k)!).push(i);
  });
  const run = new Set<number>(),
    bent = new Set<number>();
  for (const s of fine) {
    if (s.runs.some((r) => r.closed) || !s.runs.length) continue;
    // A sample of a line before its name in a key.
    if (!inPlot(s)) {
      keys.push(s);
      left.delete(s);
      continue;
    }
    const look: Look = { tone: s.tone, dash: s.dash, form: "" },
      path = (shown.paths ?? []).findIndex(
        (p, i) =>
          !bent.has(i) &&
          s.runs.length === 1 &&
          s.runs[0]!.pts.length === p.pts.length &&
          p.pts.every(([x, y], j) => near(s.runs[0]!.pts[j]!.x, x) && near(s.runs[0]!.pts[j]!.y, y)),
      );
    if (path >= 0) {
      bent.add(path);
      sets[shown.paths![path]!.set]!.line = look;
      left.delete(s);
      continue;
    }
    const parts = s.runs.flatMap((r) => r.pts.slice(1).map((p, i) => joins.get(pair(r.pts[i]!, p)) ?? [])),
      single = s.runs.filter((r) => r.pts.length < 2),
      whose = new Map<number, number>();
    for (const q of parts) for (const k of new Set(q.map((i) => shown.marks[shown.joins[i]![0]]!.set))) whose.set(k, (whose.get(k) ?? 0) + 1);
    const k = parts.length
      ? ([...whose].filter(([k]) => !sets[k]!.line).sort((a, b) => b[1] - a[1])[0]?.[0] ?? -1)
      : (single.flatMap((r) => spots(r.pts[0]!.x, r.pts[0]!.y, 0.6).map((i) => shown.marks[i]!.set))[0] ?? -1);
    if (k < 0 || !shown.sets[k]!.drawn.startsWith("line")) continue;
    const own = parts.map((q) => q.filter((i) => shown.marks[shown.joins[i]![0]]!.set === k));
    own.flat().forEach((i) => run.add(i));
    // Two readings at one place are one point of the path.
    const extra = s.runs
      .flatMap((r) => r.pts.slice(1).map((p, i) => [r.pts[i]!, p] as const))
      .filter(([a, b], i) => !own[i]!.length && Math.hypot(a.x - b.x, a.y - b.y) > 0.15);
    sets[k]!.line = look;
    left.delete(s);
    if (extra.length) say(`The line of ${name(k)} runs where the drawing doesn't say it does.`);
  }
  const curved = new Set((shown.paths ?? []).filter((_, i) => bent.has(i)).map((p) => p.set)),
    lost = shown.joins.filter(([a, b], i) => {
      const [p, q] = [shown.marks[a]!, shown.marks[b]!];
      return !run.has(i) && !curved.has(p.set) && Math.hypot(p.x - q.x, p.y - q.y) > 0.15;
    });
  if (lost.length) say(`${lost.length > 1 ? `${lost.length} stretches of line are` : "One stretch of line is"} missing from the picture itself.`);
  if (bent.size < (shown.paths ?? []).length) say("A line that bends is missing from the picture itself.");

  /* Bars, boxes and what is on them. */
  const bars: Seen["bars"] = new Map(),
    shut = fine.filter((s) => s.runs.some((r) => r.closed) || s.runs.every((r) => r.pts.length === 2)),
    boxes = shut.flatMap((s) => (left.has(s) || !inPlot(s) ? [{ s, b: boxOf(s.runs[0]!) }] : [])),
    lookOf = (s: Stroke): Look => ({ tone: s.tone, dash: s.dash, form: weave(s) }),
    lie = shown.lying;
  for (const { s } of boxes)
    if (!inPlot(s) && left.has(s)) {
      keys.push(s);
      left.delete(s);
    }
  const byEnd = grid(
    boxes.flatMap(({ s, b }, i) =>
      left.has(s)
        ? lie
          ? [
              { x: b.r, y: (b.t + b.b) / 2, i },
              { x: b.l, y: (b.t + b.b) / 2, i },
            ]
          : [
              { x: (b.l + b.r) / 2, y: b.t, i },
              { x: (b.l + b.r) / 2, y: b.b, i },
            ]
        : [],
    ),
  );
  let barless = 0;
  const barred = new Set<number>();
  for (const q of shown.bars) {
    const m = shown.marks[q.mark]!,
      [lo, hi] = [Math.min(q.from, q.to), Math.max(q.from, q.to)],
      hit = byEnd(m.x, m.y, 1.6).find((i) => {
        const b = boxes[i]!.b,
          [a, z] = lie ? [b.l, b.r] : [b.t, b.b];
        return !barred.has(i) && near(a, lo, 1.1) && near(z, hi, 1.1);
      });
    if (hit === undefined) {
      barless++;
      continue;
    }
    const { s, b } = boxes[hit]!,
      [a, z] = lie ? [b.l, b.r] : [b.t, b.b];
    // The lines within it stay within it.
    if (s.runs.some((r) => r.pts.some((p) => p.x < b.l - 0.3 || p.x > b.r + 0.3 || p.y < b.t - 0.3 || p.y > b.b + 0.3)))
      say("A bar has lines outside itself.");
    barred.add(hit);
    left.delete(s);
    looked(m.set, lookOf(s));
    bars.set(q.mark, { from: near(q.from, lo, 0.01) ? a : z, to: near(q.from, lo, 0.01) ? z : a, sides: lie ? [b.t, b.b] : [b.l, b.r] });
  }
  if (barless) say(`${barless > 1 ? `${barless} bars aren't` : "One bar isn't"} on the picture as long as the drawing says.`);

  /* A box has its outline, the line in its middle and the two lines out of it. */
  const five = new Map<string, Partial<Record<string, Shown["marks"][number]>>>();
  for (const m of shown.marks)
    if (/^[bw]\d$/.test(m.part)) (five.get(`${m.set}|${m.at}`) ?? five.set(`${m.set}|${m.at}`, {}).get(`${m.set}|${m.at}`)!)[m.part] = m;
  for (const q of five.values()) {
    const [b0, b1, b2, b3, b4] = ["b0", "b1", "b2", "b3", "b4"].map((p) => q[p]!),
      len = (p: Pt) => (lie ? p.x : p.y),
      side = (p: Pt) => (lie ? p.y : p.x),
      c = side(b2!),
      arm = [len(q.w0 ?? b0!), len(q.w1 ?? b4!)],
      own = fine.filter(
        (s) =>
          left.has(s) &&
          s.runs.every((r) => Math.abs((side({ x: boxOf(r).l, y: boxOf(r).t }) + side({ x: boxOf(r).r, y: boxOf(r).b })) / 2 - c) < 0.8 || !r.closed),
      ),
      box = own.find((s) => {
        const b = boxOf(s.runs[0]!),
          e = lie ? [b.l, b.r] : [b.t, b.b],
          w = [len(b1!), len(b3!)].sort((x, y) => x - y);
        // Where its quarters are one number the box is a line across, as wide as a box.
        return (
          (s.runs[0]!.closed || (w[1]! - w[0]! < 0.2 && (lie ? b.b - b.t : b.r - b.l) > 1)) &&
          near(e[0]!, w[0]!) &&
          near(e[1]!, w[1]!) &&
          near((lie ? b.t + b.b : b.l + b.r) / 2, c, 0.8)
        );
      }),
      middle = own.find(
        (s) =>
          s !== box &&
          s.runs.length === 1 &&
          s.runs[0]!.pts.length === 2 &&
          s.runs[0]!.pts.every((p) => near(len(p), len(b2!))) &&
          near((side(s.runs[0]!.pts[0]!) + side(s.runs[0]!.pts[1]!)) / 2, c, 0.8),
      ),
      stems = own.find(
        (s) =>
          s !== box &&
          s !== middle &&
          [
            [len(b1!), arm[0]!],
            [len(b3!), arm[1]!],
          ].every(([a, z]) =>
            s.runs.some((r) => r.pts.length === 2 && r.pts.every((p) => near(side(p), c)) && near(len(r.pts[0]!), a!) && near(len(r.pts[1]!), z!)),
          ),
      );
    if (!box || !middle || !stems) {
      say(`The box ${b2!.at || name(b2!.set)} isn't on the picture as the drawing says.`);
      continue;
    }
    looked(b2!.set, lookOf(box));
    [box, middle, stems].forEach((s) => left.delete(s));
  }

  /* Error bars. */
  const whisks = strokes.filter((s) => s.cls.has("gx-whisk")),
    tips = new Map<string, Shown["marks"][number]>();
  for (const m of shown.marks) if (m.part === "lo" || m.part === "hi") tips.set(`${m.set}|${key(round(m))}|${m.part}`, m);
  const tipsLeft = new Set(tips.values()),
    tipAt = grid([...tips.values()].map((m, i) => ({ x: m.x, y: m.y, i }))),
    tipList = [...tips.values()];
  for (const s of whisks) {
    const [a, b] = s.runs[0]!.pts as [Pt, Pt],
      met = [a, b].flatMap((p) => tipAt(p.x, p.y, 0.3).slice(0, 12)),
      caps = s.runs.length - 1;
    // Its caps say which of its ends are ends of the error, and the other one is the reading.
    if (met.length >= caps && caps > 0) {
      met.forEach((i) => tipsLeft.delete(tipList[i]!));
      left.delete(s);
    }
  }
  if (tipsLeft.size) say(`${tipsLeft.size > 1 ? `${tipsLeft.size} ends of error bars aren't` : "An end of an error bar isn't"} on the picture.`);

  /* Lines that hold no readings. */
  const guides: (string | undefined)[] = [];
  for (const [i, g] of shown.guides.entries()) {
    const hit = strokes.find(
      (s) =>
        left.has(s) &&
        s.as === "line" &&
        !s.cls.has("gx-fine") &&
        !s.cls.has("gx-lead") &&
        s.runs.length === 1 &&
        s.runs[0]!.pts.length === g.length &&
        g.every(([x, y], j) => near(s.runs[0]!.pts[j]!.x, x) && near(s.runs[0]!.pts[j]!.y, y)),
    );
    guides.push(hit?.dash);
    if (hit) left.delete(hit);
    else
      say(shown.guideNames?.some((q) => q.guide === i) ? "A line across with a name isn't on the picture." : "A line across isn't on the picture.");
  }

  /* The marks that need a sign have one. */
  shown.sets.forEach((s, k) => {
    if (s.drawn !== "dots") return;
    const own = shown.marks.filter((m) => m.set === k && m.part === "v").length;
    if (sets[k]!.signs < own)
      say(`${own - sets[k]!.signs} of the dots${s.name ? ` of ${s.name}` : ""} ${own - sets[k]!.signs > 1 ? "aren't" : "isn't"} on the picture.`);
  });

  /* The words. */
  const ticks: Seen["ticks"] = [],
    places = new Set<string>(),
    printed: Seen["printed"] = [],
    named: Seen["named"] = [],
    rest: string[] = [],
    leads = strokes.filter((s) => s.cls.has("gx-lead")),
    used = new Set<Word>(),
    edge = (w: Word) => w.x,
    onAxis = (w: Word) => (w.anchor === "end" && !w.turned && w.x <= L ? "side" : w.y > F ? "foot" : null);
  for (const w of words) {
    const at = onAxis(w);
    if (!at) continue;
    if (shown.along === "names" && at === (shown.lying ? "side" : "foot")) {
      const p = shown.places.find((q) => {
        const hit = says(w.text, q.name);
        return (
          hit &&
          !hit.rest &&
          !places.has(q.name) &&
          near(q.at, shown.lying ? w.y : w.x, w.turned ? 8 : w.cls.has("gx-tk") || shown.lying ? 60 : 0.6) &&
          (!hit.cut || shown.places.filter((z) => says(w.text, z.name)).length === 1)
        );
      });
      if (p) {
        // Names under the axis may be moved in from the edge of the picture, and never as far as the next name's place.
        const off = Math.abs(p.at - (shown.lying ? w.y : w.x)),
          other = Math.min(Infinity, ...shown.places.filter((q) => q !== p).map((q) => Math.abs(q.at - (shown.lying ? w.y : w.x))));
        if (off < other) {
          places.add(p.name);
          used.add(w);
          continue;
        }
      }
    }
    if (!w.cls.has("gx-tk")) continue;
    const axis = (at === "side") === shown.lying ? "along" : "up";
    if (shown[axis] === "names") continue;
    // A number at the end of the scale is moved in so that it isn't cut, and its own small stroke stays where it belongs.
    const own = at === "side" ? w.y : ticksAt.reduce((a, x) => (Math.abs(x - w.x) < Math.abs(a - w.x) ? x : a), Infinity);
    ticks.push({ axis, at: Number.isFinite(own) ? own : w.x, text: w.text });
    used.add(w);
  }
  const titles = [shown.titles?.up, shown.titles?.along, shown.heading].filter((t): t is string => !!t).map(bare),
    notes = new Set((shown.notes ?? []).map(bare));
  for (const w of words) {
    if (used.has(w)) continue;
    // Lines of ours that say how to read it, or carry the write-up's note. Whether they stand here or under the picture is for its size to say.
    if (notes.has(bare(w.text))) {
      used.add(w);
      continue;
    }
    const i = titles.indexOf(bare(w.text));
    if (i >= 0 && !(w.x > R && w.y > T && w.y < F && w.anchor === "start")) {
      titles.splice(i, 1);
      used.add(w);
    }
  }
  if (titles.length) say("The words along a scale aren't on the picture.");
  const mids = [...shown.bars].map((b) => ({ b, box: bars.get(b.mark) }));
  const guideNames = [...(shown.guideNames ?? [])];
  for (const w of words) {
    if (used.has(w)) continue;
    /* A set's name: the longest that the words begin with. */
    const hit = shown.sets
      .flatMap((s, set) => {
        const q = says(w.text, s.name);
        return q && !named.some((n) => n.set === set) ? [{ set, ...q, long: bare(s.name).length }] : [];
      })
      .sort((a, b) => Number(a.cut) - Number(b.cut) || b.long - a.long)[0];
    if (hit && shown.sets.length > 1) {
      const start = edge(w),
        row = w.y - ((w.rows - 1) / 2) * w.size * 1.24,
        own = keys.filter((s) => {
          const all = s.runs.map(boxOf),
            [l, r] = [Math.min(...all.map((b) => b.l)), Math.max(...all.map((b) => b.r))],
            [t, b] = [Math.min(...all.map((b) => b.t)), Math.max(...all.map((b) => b.b))];
          return l > start - 34 && r < start && Math.min(Math.abs((t + b) / 2 - row), Math.abs((t + b) / 2 - w.y)) < 7;
        }),
        lead = leads.find((s) => {
          const e = s.runs.at(-1)!.pts.at(-1)!;
          return e.x > start - 48 && e.x < start && Math.abs(e.y - w.y) < 3.5 && w.x > R - 1;
        }),
        entry = { set: hit.set, word: w.text, cut: hit.cut, value: hit.rest, y: w.y };
      // A sample is a piece of the line with its sign on it, a sign by itself, or a small bar.
      const line = own.find((s) => s.as === "line" && !s.runs.some((r) => r.closed)),
        bar = own.find((s) => s.as === "line" && s.runs.some((r) => r.closed)),
        sign = own.find((s) => s.as !== "line"),
        form = sign ? signs(sign)[0]!.form : "",
        look: Look | undefined = line
          ? { tone: line.tone, dash: line.dash, form }
          : bar
            ? lookOf(bar)
            : sign
              ? { tone: sign.tone, dash: "", form }
              : undefined;
      const level = w.x > R - 1 && w.y > T - 40 && w.y < F + 30;
      if (lead || (level && !shown.sets.every((s) => s.drawn === "dots" || s.drawn === "bars" || s.drawn === "boxes"))) {
        const from = lead ? lead.runs[0]!.pts[0]! : { x: R, y: w.y },
          by = (m: Shown["marks"][number], i: number): number => {
            const b = bars.get(i);
            // The name of a piece stands at the piece, anywhere between its two ends.
            if (b) return Math.max(0, Math.min(b.from, b.to) - from.y, from.y - Math.max(b.from, b.to)) + 0.02 * (R - m.x);
            return lead
              ? Math.min(Math.hypot(m.x + 6 - from.x, m.y - from.y), Math.hypot(m.x - from.x, m.y - from.y))
              : m.x < R - 8 && !shown.sets[m.set]!.drawn.startsWith("line")
                ? Infinity
                : Math.abs(m.y - from.y) + 0.3 * Math.max(0, R - m.x - 6);
          },
          far = shown.marks.map((m, i) => (m.part === "v" ? by(m, i) : Infinity)),
          least = Math.min(...far);
        // A key at the side names each line by a sample of it, wherever it stands.
        if (!lead && look && !far.some((v, i) => least <= 8 && v <= least + 0.4 && shown.marks[i]!.set === hit.set)) {
          named.push({ ...entry, by: "look", marks: [], look });
          used.add(w);
          continue;
        }
        named.push({ ...entry, by: "mark", marks: least > 8 ? [] : far.flatMap((v, i) => (v <= least + 0.4 ? [i] : [])), ...(look ? { look } : {}) });
        used.add(w);
        continue;
      }
      if (look) {
        named.push({ ...entry, by: "look", marks: [], look });
        used.add(w);
        continue;
      }
      // Beside its own line or among its own dots, with nothing to lead it there.
    }
    const g = guideNames.findIndex((q) => bare(q.name) === bare(w.text));
    if (g >= 0) {
      const mid = {
          x: w.anchor === "start" ? w.x + w.text.length * w.size * 0.25 : w.anchor === "end" ? w.x - w.text.length * w.size * 0.25 : w.x,
          y: w.y,
        },
        by = shown.guides.map((pts) => toLine(mid, pts));
      if (by[guideNames[g]!.guide]! <= Math.min(...by) + 0.5 && by[guideNames[g]!.guide]! < 60) {
        guideNames.splice(g, 1);
        used.add(w);
        continue;
      }
    }
    /* A number written at a bar. */
    if (!Number.isNaN(valueOf(w.text)) && mids.length) {
      const at = mids
        .filter((q) => q.box)
        .map((q) => {
          const mid = (q.box!.sides[0] + q.box!.sides[1]) / 2;
          // Beside an error bar the number starts at the bar's middle.
          const from = lie ? w.y : w.x;
          return {
            mark: q.b.mark,
            side: !lie && w.anchor === "start" && from > mid && from < q.box!.sides[1] ? 0 : Math.abs(mid - from),
            end: Math.abs((lie ? w.x : w.y) - q.box!.to),
          };
        })
        .sort((a, b) => a.side - b.side || a.end - b.end)[0];
      if (at && at.side < 4) {
        printed.push({ mark: at.mark, text: w.text });
        used.add(w);
        continue;
      }
    }
    rest.push(w.text);
  }
  if (guideNames.length) say(`${guideNames[0]!.name} isn't written at its own line.`);

  /* No two names lie on each other. Those of one column start at one place. */
  const high = (w: Word) => w.rows * w.size * 1.05,
    over = words.find(
      (w, i) =>
        !w.turned &&
        words.some((q, j) => j > i && !q.turned && q.anchor === w.anchor && near(q.x, w.x) && Math.abs(q.y - w.y) < (high(w) + high(q)) / 2 - 2),
    );
  if (over) say(`"${over.text}" is written over other words.`);

  /* What leads to words. */
  for (const s of leads) {
    const [p, q] = [s.runs[0]!.pts[0]!, s.runs.at(-1)!.pts.at(-1)!],
      reach = (w: Word, e: Pt) => {
        const wide = w.text.length * w.size * 0.62,
          l = w.anchor === "start" ? w.x : w.anchor === "end" ? w.x - wide : w.x - wide / 2,
          high = w.rows * w.size * 0.8 + 6;
        return e.x > l - 48 && e.x < l + wide + 16 && Math.abs(e.y - w.y) < high + 8;
      };
    if (words.some((w) => reach(w, p) || reach(w, q))) left.delete(s);
  }
  const stray = [...left].filter((s) => s.runs.length);
  if (stray.length)
    say(`${stray.length > 1 ? `${stray.length} things are` : "Something is"} painted on the picture that the drawing doesn't account for.`);
  if (shown.places.some((p) => p.written && !places.has(p.name)))
    say(`${shown.places.find((p) => p.written && !places.has(p.name))!.name} isn't written at its own place along the axis.`);
  return { off, sets, bars, named, ticks, places, printed, rest, guides };
}

/** What the lines within a bar do: which way they run and how far apart they stand. */
function weave(s: Stroke): string {
  const [out, ...ins] = s.runs;
  if (!out?.closed) return "flat";
  if (!ins.length) return "bare";
  const b = boxOf(out),
    ways = ins.map((r) => {
      const [p, q] = [r.pts[0]!, r.pts.at(-1)!];
      return Math.abs(p.x - q.x) < 0.1 ? "up" : Math.abs(p.y - q.y) < 0.1 ? "across" : (q.y - p.y) / (q.x - p.x) > 0 ? "falls" : "rises";
    }),
    way = ways.every((w) => w === ways[0]) ? ways[0]! : "both",
    gap = way === "up" ? (b.r - b.l) / (ins.length + 1) : way === "across" ? (b.b - b.t) / (ins.length + 1) : 0;
  return `${way}${gap ? ` ${gap < 6 ? "close" : gap < 10.5 ? "apart" : "wide"}` : ""}`;
}

/** Finds what stands at a place among many, without asking each of them. */
function grid(all: readonly { x: number; y: number; i: number }[]): (x: number, y: number, by: number) => number[] {
  const cells = new Map<string, { x: number; y: number; i: number }[]>(),
    size = 4;
  for (const p of all) {
    const k = `${Math.floor(p.x / size)},${Math.floor(p.y / size)}`;
    (cells.get(k) ?? cells.set(k, []).get(k)!).push(p);
  }
  return (x, y, by) => {
    const out: { i: number; d: number }[] = [];
    for (let a = Math.floor((x - by) / size); a <= Math.floor((x + by) / size); a++)
      for (let b = Math.floor((y - by) / size); b <= Math.floor((y + by) / size); b++)
        for (const p of cells.get(`${a},${b}`) ?? []) {
          const d = Math.hypot(p.x - x, p.y - y);
          if (d <= by) out.push({ i: p.i, d });
        }
    return out.sort((p, q) => p.d - q.d || p.i - q.i).map((p) => p.i);
  };
}
const toLine = (p: Pt, pts: readonly (readonly [number, number])[]): number =>
  Math.min(
    ...pts.slice(1).map(([x, y], i) => {
      const [a, b] = pts[i]!,
        k = Math.max(0, Math.min(1, ((p.x - a) * (x - a) + (p.y - b) * (y - b)) / ((x - a) ** 2 + (y - b) ** 2 || 1)));
      return Math.hypot(a + k * (x - a) - p.x, b + k * (y - b) - p.y);
    }),
  );

const RAISED = "\u2070\u00b9\u00b2\u00b3\u2074\u2075\u2076\u2077\u2078\u2079";
/** "1.2 \u00d7 10\u207b\u2075" as a number is typed. */
const typedPowers = (text: string): string =>
  text.replace(
    /(?:(\d+(?:\.\d+)?)\s*\u00d7\s*)?10(\u207b?)([\u2070\u00b9\u00b2\u00b3\u2074-\u2079]+)/g,
    (_, a: string | undefined, m: string, d: string) => `${a ?? 1}e${m ? "-" : ""}${[...d].map((c) => RAISED.indexOf(c)).join("")}`,
  );
/** The number that words are, with or without a unit: "1,200", "\u22123.5 %", "\u00a340", "1.2e\u22125". NaN where they aren't one. */
export function valueOf(text: string): number {
  const s = typedPowers(text)
      .replace(/[\u2212\u2013]/g, "-")
      .replace(/(?<=\d),(?=\d{3}(?:\D|$))/g, "")
      .trim(),
    m = /^([^\d.-]{0,3})(-?)([^\d.-]{0,2})(\d+(?:\.\d+)?(?:e[-+]?\d+)?)\s*(\S.{0,24})?$/i.exec(s);
  if (!m || /^[\p{L}]/u.test(m[1]!)) return NaN;
  if (m[5] && /\d/.test(m[5].replace(/[a-z\u00b5]\^?-?\d/gi, ""))) return NaN;
  const by = m[5] === "k" ? 1e3 : m[5] === "M" ? 1e6 : m[5] === "bn" ? 1e9 : 1;
  return (m[2] ? -1 : 1) * Number(m[4]) * by;
}
/** How many figures after the point a number is written with, in powers of ten: "2.40" to 0.01 and "1.2e-5" to 0.000001. */
export function stepOf(text: string): number {
  const m = /(\d+(?:\.(\d+))?)(?:e([-+]?\d+))?/i.exec(
    typedPowers(text)
      .replace(/[\u2212\u2013]/g, "-")
      .replace(/(?<=\d),(?=\d{3})/g, ""),
  );
  return m ? 10 ** (Number(m[3] ?? 0) - (m[2]?.length ?? 0)) : 1;
}
