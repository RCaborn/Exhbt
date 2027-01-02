import { calcOf, cutsOf, saidHz } from "./tracks-bode";
import { date, dateShow } from "@/components/graphs/draw/text";
import {
  answers,
  dateTicks,
  fine,
  fitRows,
  footAxis,
  LEAD,
  near,
  nice,
  r1,
  scale,
  set,
  tickSize,
  ticks,
  titleOf,
  upright,
  EDGE,
  type Axis,
} from "./kit";
import { logTicks, type Scale } from "@/components/graphs/draw/scale";
import { spokenAt } from "./tracks-read";
import { aboutOf, alongOf, lagSaid, levelSaid, marksIn, pastOf, placesIn, saidOf, stripsOf, sumOf, atOf, type Mark, type Strip } from "./tracks-say";
import { cuts, hit, type Box } from "@/components/graphs/draw/place";
import type { Form, Graph, Mark as Hit, Scene, Shade } from "./types";

/**
 * A strip for each thing measured, one under another over one line of time or distance, each with its own scale. Two or three places stand side by side on the
 * same scales. The strip a title is about is taller, and the places it speaks of are marked down through all of them.
 */
type Pane = { x0: number; x1: number; at: Scale };
type Row = { S: Strip[]; top: number; h: number; name: string; unit?: string; y: Scale; ticks: Axis["ticks"]; head: number };
const down = (w: Strip["way"]) => w === "hung" || w === "down";

/** The rows of strips in the order they are drawn: rain that hangs goes on top, and a score with levels to pass before what went into it. */
export function rowsOf(S: readonly Strip[], few?: readonly Strip[]): Strip[][] {
  const by = new Map<number, Strip[]>();
  for (const s of few ?? S) by.set(s.thing, [...(by.get(s.thing) ?? []), s]);
  const rank = (l: Strip[]) =>
    l[0]!.way === "hung"
      ? 0
      : l[0]!.levels.length && l[0]!.way === "line"
        ? 1
        : /\btemperature\b/i.test(l[0]!.name) && S.some((s) => s.way === "stem")
          ? 1
          : 2;
  return [...by.values()].sort((a, b) => rank(a) - rank(b) || a[0]!.thing - b[0]!.thing);
}
const scaleFor = (L: readonly Strip[], top: number, foot: number, n: number): { y: Scale; ticks: Axis["ticks"] } => {
  const lv = L.flatMap((s) => s.levels.map((l) => l.v)),
    lo = Math.min(...L.map((s) => s.lo), ...lv),
    most = Math.max(...L.map((s) => s.hi), ...lv),
    // A hair over nothing doesn't open a whole step of empty scale.
    hi = most > 0 && lo < 0 && most < -lo * 0.01 ? 0 : most,
    zero = L.some((s) => s.way !== "line") || (lo >= 0 && lo < hi * 0.35),
    [a, b] = nice(zero ? Math.min(0, lo) : lo, zero ? Math.max(0, hi) : hi === lo ? lo + 1 : hi, n),
    flip = down(L[0]!.way),
    T = ticks(a, b, n);
  return { y: flip ? scale(a, b, top, foot) : scale(a, b, foot, top), ticks: T.filter((t, i) => T.length < 5 || n > 3 || i % 2 === 0) };
};
/** Whether every reading has room to be a dot of its own. */
const roomy = (s: Scene, X: readonly number[], p: Pane): boolean => X.length < 2 || (p.x1 - p.x0) / X.length > (s.phone ? 3.4 : 4);

export function drawStrips(s: Scene, f: Form, g: Graph, tile = false): void {
  const all = stripsOf(g);
  if (!all.length) {
    s.h = 1;
    return;
  }
  const title = titleOf(g),
    A = aboutOf(g, all, title),
    { marks, lag } = marksIn(g, all, A, title),
    P = placesIn(g),
    keep = tile
      ? [...new Set([...A.dark, ...A.named, ...marks.map((m) => m.s), ...all])].slice(0, P.length ? undefined : A.dark.length > 2 ? 3 : 2)
      : all,
    R = rowsOf(all, tile && P.length && A.dark.length ? all.filter((q) => A.dark.some((d) => d.thing === q.thing)) : keep),
    X = alongOf(g),
    z = tickSize(s),
    words = s.words && !tile,
    tall = tile ? (s.tall ?? s.w * 0.75) : 0,
    lit = (q: Strip) => A.dark.some((d) => d.k === q.k);

  /* how tall each is */
  const base = R.length <= 2 ? (cutsOf(g) ? 165 : 140) : R.length === 3 ? 108 : R.length === 4 ? 84 : 66,
    leveled = (l: Strip[]) => words && l.some((q) => q.levels.length > 1),
    size = (l: Strip[]) =>
      leveled(l)
        ? R.length > 3
          ? s.phone
            ? 2.75
            : 2.3
          : 1.5
        : l.some(lit) && R.length > 1
          ? R.length > 3
            ? 1.75
            : 1.25
          : l[0]!.way === "hung"
            ? 0.72
            : 1,
    HEAD = words ? Math.ceil(z * LEAD) + 7 : 0,
    GAP = words ? (s.phone ? 13 : 16) : 12,
    BAND = lag && words ? (s.phone ? 30 : 34) : 0,
    top0 = words ? (P.length ? Math.ceil(s.tag * LEAD) + 8 : 0) : 6,
    unitH = tile && s.tall ? (tall - 10 - top0 - GAP * (R.length - 1)) / R.reduce((n, l) => n + size(l), 0) : base * (s.phone ? 0.88 : 1);
  const pair = lag ? Math.max(...[lag.a.s, lag.b.s].map((q) => R.findIndex((l) => l.includes(q)))) : -1;
  let y = top0;
  const rows: Row[] = R.map((L, k) => {
    const h = unitH * size(L),
      head = y,
      band = k > 0 && k === pair ? BAND : 0,
      top = y + band + HEAD,
      sc = scaleFor(L, top, top + h, h < 80 ? 2 : h < 120 ? 3 : 4);
    y = top + h + GAP;
    return { S: L, top, h, head: head + band, name: L[0]!.name, ...(L[0]!.unit ? { unit: L[0]!.unit } : {}), ...sc };
  });
  const foot = rows.at(-1)!.top + rows.at(-1)!.h,
    top = rows[0]!.top,
    left = words ? Math.ceil(Math.max(...rows.flatMap((r) => r.ticks.map((t) => s.m(t.text, z, "r"))))) + 9 : 3,
    n = Math.max(1, P.length),
    gap = n > 1 ? (s.phone ? 16 : 34) : 0,
    wide = (s.w - EDGE - left - gap * (n - 1)) / n,
    c = g.col("x")!,
    xs = X.filter((v): v is number => v !== null),
    lo = Math.min(...xs),
    hi = Math.max(...xs),
    step = c.type === "group" ? 1 : (hi - lo) / Math.max(1, xs.length - 1),
    pad = R.some((l) => l.some((q) => q.way === "stem" || q.way === "hung")) || c.type === "group" ? step / 2 : 0,
    log = set(g, "log", false),
    panes: Pane[] = Array.from({ length: n }, (_, k) => {
      const x0 = left + k * (wide + gap),
        x1 = x0 + wide;
      return { x0, x1, at: scale(log ? lo : lo - pad, log ? hi : hi + pad, x0 + (pad ? 0 : 5), x1 - (pad ? 0 : 5), log) };
    }),
    many = rows.length > 3;

  /* the ground */
  if (words)
    P.forEach((p, k) =>
      s.write(
        "ground",
        [{ text: p, weight: A.dark.length ? (A.dark.some((d) => d.place === k) ? "b" : "r") : "b", late: A.dark.length > 0 }],
        panes[k]!.x0,
        0,
      ),
    );
  for (const r of rows) {
    for (const p of panes)
      for (const t of r.ticks) {
        if (tile && t.v !== 0) continue;
        s.line("ground", `M${r1(p.x0)} ${r1(r.y(t.v))}H${r1(p.x1)}`, t.v === 0 && r.S[0]!.way !== "line" ? "gx-frame" : "gx-grid");
        s.room.grids.push([p.x0, p.x1, r.y(t.v)]);
      }
    if (!words) continue;
    for (const t of r.ticks) s.write("ground", [{ text: t.text, size: z, tone: "muted", tick: true }], left - 8, r.y(t.v) - z * 0.62, "end");
    const bold = r.S.some(lit),
      nm = r.name,
      b = s.write("ground", [{ text: r.unit ? `${nm},` : nm, size: z + (bold ? 1 : 0), weight: bold ? "b" : "r", late: bold }], 0, r.head);
    if (r.unit)
      s.write(
        "ground",
        [{ text: `${r.unit}${r.S[0]!.way === "down" ? ", downwards" : ""}`, size: z, tone: "muted" }],
        b.w + 4,
        r.head + (bold ? 1.2 : 0),
      );
  }

  /* the readings */
  const hits: Hit[] = [],
    first: number[] = [];
  const pts = new Map<string, [number, number]>(),
    thin = new Set<unknown>();
  for (const r of rows)
    for (const q of r.S) {
      const p = panes[q.place]!,
        dark = lit(q),
        lv = q.levels[0],
        past = new Set(dark && lv && marks.some((m) => m.s === q) ? pastOf(q, lv) : []),
        shade: Shade = dark && !past.size ? "strong" : "soft",
        zero = r.y(0),
        at = q.v.map((v, i): [number, number] | null => (v === null || X[i] === null || X[i] === undefined ? null : [p.at(X[i]!), r.y(v)])),
        ok = at.flatMap((a, i) => (a && !q.out.has(i) ? [i] : []));
      for (const i of ok) {
        pts.set(`${q.k}:${i}`, at[i]!);
        const k = q.k * 100000 + i,
          m = marks.some((w) => w.s === q && w.i === i);
        hits.push({ x: at[i]![0], y: at[i]![1], k, shade: m || past.has(i) ? "strong" : shade });
        if (m) first.push(k);
      }
      const w = Math.min(s.phone ? 2.4 : 3.2, Math.max(1.1, ((p.x1 - p.x0) / Math.max(1, X.length)) * 0.42));
      if (q.way === "stem" || q.way === "hung") {
        const top = new Set(lag ? marks.filter((m) => m.s === q).map((m) => m.i) : []);
        const d = (keep1: (i: number) => boolean) =>
          ok
            .filter((i) => q.v[i] && keep1(i))
            .map((i) => `M${r1(at[i]![0])} ${r1(zero)}V${r1(at[i]![1])}`)
            .join("");
        fine(
          s,
          "marks",
          lag ? "soft" : shade,
          d((i) => !top.has(i)),
          w,
        );
        fine(
          s,
          "finding",
          "strong",
          d((i) => top.has(i)),
          w + 0.6,
        );
        for (const i of ok) s.room.hold({ x: at[i]![0] - w / 2, y: Math.min(zero, at[i]![1]), w, h: Math.abs(at[i]![1] - zero) }, "mark");
        continue;
      }
      if (q.way === "zero")
        for (const i of ok) {
          s.room.line([at[i]![0], zero], [at[i]![0], at[i]![1]], 1);
          thin.add(s.room.held.at(-1)!);
        }
      if (q.way === "zero") fine(s, "marks", shade, ok.map((i) => `M${r1(at[i]![0])} ${r1(zero)}V${r1(at[i]![1])}`).join(""), 1);
      if (q.end) {
        const e = q.end,
          both = ok.filter((i) => e[i] !== null && e[i] !== undefined);
        fine(s, "marks", shade, both.map((i) => `M${r1(at[i]![0])} ${r1(r.y(e[i]!))}V${r1(at[i]![1])}`).join(""), s.phone ? 2 : 2.4);
        for (const i of both) s.room.hold({ x: at[i]![0] - 1, y: at[i]![1], w: 2, h: r.y(e[i]!) - at[i]![1] }, "mark");
        continue;
      }
      // A gap breaks the line: nothing is known between the readings on its two sides.
      let d = "",
        pen = false;
      at.forEach((a, i) => {
        if (!a) pen = q.out.has(i) ? pen : false;
        else if (!q.out.has(i)) {
          d += `${pen ? "L" : "M"}${r1(a[0])} ${r1(a[1])}`;
          pen = true;
        }
      });
      const calc = calcOf(g, q);
      if (calc) {
        // The calculated curve runs behind the readings and stops where the scale of the readings does.
        let c1 = "",
          on = false;
        for (let k = 0; k <= (tile ? 60 : 200); k++) {
          const f1 = lo * (hi / lo) ** (k / (tile ? 60 : 200)),
            yy = r.y(calc(f1)),
            inside = yy <= r.top + r.h + 0.5 && yy >= r.top - 3;
          if (inside) c1 += `${on ? "L" : "M"}${r1(p.at(f1))} ${r1(yy)}`;
          on = inside;
        }
        s.line("marks", c1, "gx-run gx-s-quiet");
      } else s.line("marks", d, `gx-run gx-s-${shade}`);
      const dot =
        roomy(s, xs, p) && !(tile && xs.length > 40)
          ? Math.min(s.phone ? 2.4 : 3, ((p.x1 - p.x0) / xs.length) * 0.3 + 0.9) * (many && !dark ? 0.85 : 1)
          : 0;
      if (dot) {
        s.marks(
          "marks",
          shade as Exclude<Shade, "ink">,
          ok.filter((i) => !past.has(i)).map((i) => at[i]!),
          dot,
        );
        if (past.size)
          s.marks(
            "finding",
            "strong",
            [...past].map((i) => at[i]!),
            dot * 1.35,
          );
      }
      ok.forEach((i, j) => {
        const a = at[ok[j - 1] ?? -1],
          b = at[i]!;
        s.room.dot(b[0], b[1]);
        if (a) s.room.line(a, b, 1);
      });
      // One far off the scale is told in the words under the graph.
      const gone = [...q.out].flatMap((i) => (at[i] && at[i]![1] >= r.top - 1 && at[i]![1] <= r.top + r.h + 1 ? [at[i]!] : []));
      for (const a of gone) {
        s.add("marks", `<circle class="gx-m gx-ring" cx="${r1(a[0])}" cy="${r1(a[1])}" r="${s.phone ? 2.6 : 3}"/>`);
        s.room.dot(a[0], a[1]);
      }
      if (gone.length && words)
        near(s, "marks", "left out", { x: gone[0]![0], y: gone[0]![1], r: 4 }, { x: p.x0, y: r.top, w: p.x1 - p.x0, h: r.h }, { far: 24 });
    }

  /* levels to pass: the one the title speaks of in ink, any other quiet */
  for (const r of rows)
    for (const q of r.S) {
      const said = q.levels.filter((l) => spokenAt(l.name, [], title) >= 0);
      q.levels.forEach((l, j) => {
        const p = panes[q.place]!,
          yy = r.y(l.v),
          main = said.length !== 1 || said[0] === l,
          text = `${l.name}, ${levelSaid(q, l.v)}`,
          // Of two levels, the lower one's name goes under its line and the higher one's over it.
          below = down(q.way) !== (q.levels.length > 1 ? j === 0 : l.side < 0),
          w = s.m(text, s.tag, "r"),
          h = s.tag * LEAD,
          // From the right end leftwards, the first stretch of its own line with nothing where the words go, and then the line's other side. Of places side by side, the
          // one the title is about has the name, or the next one where that has no room.
          tries = [p, ...(P.length ? panes.filter((o) => o !== p) : [])].flatMap((o) =>
            [below, !below].flatMap((under1) =>
              Array.from({ length: Math.max(1, Math.floor((o.x1 - o.x0 - w) / 6) + 1) }, (_, k) => ({
                x: o.x1 - w - 6 * k,
                y: under1 ? yy + 3 : yy - h - 1,
                in: o,
              })),
            ),
          ),
          free = (o: { x: number; y: number; in: Pane }) => {
            const box = { x: o.x - 3, y: o.y + 1, w: w + 6, h: h - 4.5 };
            return o.x >= o.in.x0 - 1 && !s.room.held.some((b) => (b.ends ? cuts(...b.ends, box) : hit(b, box)));
          },
          spot1 = tries.find(free);
        const mute = P.length > 0 && !(A.dark.some((d) => d.thing === q.thing) ? lit(q) : q.place === 0);
        if (mute) void 0;
        else if (words && spot1)
          s.write("guides", [{ text, ...(main ? {} : { tone: "muted" as const }) }], spot1.x, spot1.y, "start", { halo: true });
        else if (words)
          s.below.push(
            `The line across ${q.name} is ${/^needed$/i.test(l.name) ? "what is needed" : `the ${l.name.toLowerCase()}`}, ${levelSaid(q, l.v)}.`,
          );
        fine(s, "guides", main ? "ink" : "quiet", `M${r1(p.x0)} ${r1(yy)}H${r1(p.x1)}`, main ? 1.2 : 1);
        s.room.line([p.x0, yy], [p.x1, yy], 1, true);
      });
    }

  /* the places the title speaks of */
  const spot = (m: Mark): [number, number] => pts.get(`${m.s.k}:${m.i}`) ?? [0, 0],
    xOf = (m: Mark) => panes[m.s.place]!.at(X[m.i]!);
  if (lag) {
    const lines = [lag.a, lag.b],
      ys = lines.map((m) => rows.find((r) => r.S.includes(m.s))!),
      [u, v] = [Math.min(xOf(lag.a), xOf(lag.b)), Math.max(xOf(lag.a), xOf(lag.b))],
      lower = ys[0]!.top > ys[1]!.top ? ys[0]! : ys[1]!,
      yy = words ? lower.head - BAND / 2 - 3 : lower.top - GAP / 2;
    s.line("finding>finding", `M${r1(u)} ${r1(yy)}H${r1(v)}M${r1(u)} ${r1(yy - 6)}v12M${r1(v)} ${r1(yy - 6)}v12`, "gx-run gx-s-strong");
    if (words) {
      const fits = (size: number) => {
          const l = [{ text: lagSaid(lag), size, weight: "f" as const }],
            w = s.size(l).w;
          return { l, right: v + 9 + w < s.w - EDGE, left: u - 9 - w > 0, size };
        },
        big = [s.phone ? 21 : 25, 17, 14].map(fits).find((q) => q.right || q.left) ?? fits(14);
      s.write("finding", big.l, big.right || !big.left ? v + 9 : u - 9, yy - big.size * 0.66, big.right || !big.left ? "start" : "end", {
        halo: true,
      });
    }
    for (const m of lines) {
      const r = rows.find((q) => q.S.includes(m.s))!,
        [px, py] = spot(m);
      const [from, to] = r === lower ? [yy + 6, py - 5] : [py + 2, yy - 6];
      upright(s, "guides", px, from, to, "gx-guide gx-s-ink");
      // Held like a row of marks, so that no words are written across it.
      for (let y = from; y <= to; y += 4) s.room.dot(px, y);
    }
  }
  const bigDot = s.phone ? 4.4 : 5;
  /** Words on a strip's own name line, straight over the dot they are about. False where other words stand there. */
  const overhead = (layer: "finding" | "groups", text: string, bold: boolean, r: Row, p: Pane, px: number): boolean => {
    const w = s.m(text, s.tag, bold ? "b" : "r"),
      b = { x: Math.max(p.x0, Math.min(p.x1 - w, px - w / 2)), y: r.head - 1, w, h: s.tag * LEAD };
    if (w > p.x1 - p.x0 || s.room.held.some((h) => h.kind === "label" && hit(h, { ...b, x: b.x - 10, w: b.w + 20 }))) return false;
    s.write(layer, [{ text, ...(bold ? { weight: "b" as const } : {}) }], b.x, b.y, "start", { halo: true });
    return true;
  };
  for (const m of marks) {
    const r = rows.find((q) => q.S.includes(m.s));
    if (!r) continue;
    const [px, py] = spot(m),
      p = panes[m.s.place]!,
      stem = m.s.way === "stem" || m.s.way === "hung";
    if (stem && P.length && !lag) continue;
    if (!stem) s.marks("finding", "strong", [[px, py]], bigDot, { halo: true });
    if (!words) continue;
    // Beside the moment the title names, the highest reading says its number quietly.
    const peak = marks.some((q) => q !== m && q.s === m.s && (q.why === "over" || q.why === "at")) && m.why !== "over" && m.why !== "at",
      text = `${saidOf(m.s, m.s.v[m.i]!)} ${atOf(g, m.i, true)}`,
      within: Box = { x: p.x0, y: lag ? r.top - 4 : r.top - (r.head > 0 ? 2 : 0), w: p.x1 - p.x0, h: r.h + 4 };
    // Where a narrow strip has no room for when it was, how much it was still stands beside its dot.
    const ways = g.brief && P.length ? [saidOf(m.s, m.s.v[m.i]!)] : [text, saidOf(m.s, m.s.v[m.i]!)];
    let told = false;
    for (const w of ways)
      if (
        near(s, "finding", w, { x: px, y: py, r: bigDot + 1 }, within, {
          bold: !peak,
          far: 70,
          max: s.phone ? 130 : 220,
          prefer: down(m.s.way) || m.why === "min" ? [1, 1] : [1, -1],
        })
      ) {
        told = true;
        break;
      }
    // A run of fine strokes can fill its strip from side to side. The number then stands on the strip's own name line, straight over its dot.
    if (!told) ways.some((w) => overhead("finding", w, true, r, p, px));
  }
  /* the two cut-offs of a filter */
  const cut = cutsOf(g);
  if (cut?.cut) {
    const r = rows[0]!,
      p = panes[0]!,
      high = set(g, "high", false),
      [a, b] = [p.at(cut.cut), p.at(cut.design)],
      y3 = r.y(cut.flat - 3);
    upright(s, "guides", b, top, foot, "gx-tick", true);
    s.line("guides", `M${r1(a)} ${r1(y3)}V${r1(foot)}`, "gx-guide gx-s-ink");
    s.line("guides", `M${r1(high ? p.x1 : p.x0)} ${r1(y3)}H${r1(a)}`, "gx-guide");
    s.marks("finding", "strong", [[a, y3]], bigDot, { halo: true });
    if (words)
      s.write(
        "finding",
        [
          { text: saidHz(g, cut.cut), size: s.phone ? 21 : 25, weight: "f" },
          ...fitRows(s, "measured cut-off", (high ? p.x1 - a : a - p.x0) - 14, "b", 2).map((text) => ({ text, weight: "b" as const })),
          ...fitRows(s, `${saidHz(g, cut.design)} calculated`, (high ? p.x1 - a : a - p.x0) - 14, "r", 2).map((text) => ({ text })),
        ],
        a + (high ? 10 : -10),
        y3 + 8,
        high ? "start" : "end",
        { halo: true },
      );
  }
  /* the furthest each of the others went, where there are few enough to say so */
  if (words && !lag && !cut && !P.length && rows.length <= 3 && !g.brief)
    for (const r of rows)
      for (const q of r.S) {
        if (marks.some((m) => m.s === q) || q.out.size) continue;
        const i = q.v.reduce((a: number, v, j) => (v !== null && Math.abs(v) > Math.abs(q.v[a] ?? 0) ? j : a), 0),
          at = pts.get(`${q.k}:${i}`);
        if (!at) continue;
        const text = `${saidOf(q, q.v[i]!)} ${atOf(g, i, true)}`,
          peak = at[1] < r.top + r.h * 0.3;
        const say1 = () =>
          near(
            s,
            "groups",
            text,
            { x: at[0], y: at[1], r: 4 },
            { x: panes[0]!.x0, y: r.top - 6, w: panes[0]!.x1 - panes[0]!.x0, h: r.h + 8 },
            { far: 60, prefer: [1, -1] },
          );
        // Clear of the fine strokes where there is such a place, over the strip where the dot is at its top, and over the strokes where there is neither.
        if (!say1() && !(peak && overhead("groups", text, false, r, panes[0]!, at[0])) && q.way === "zero") {
          const all1 = [...s.room.held];
          s.room.held.splice(0, all1.length, ...all1.filter((b) => !thin.has(b)));
          say1();
          const more = s.room.held.filter((b) => !all1.includes(b));
          s.room.held.splice(0, s.room.held.length, ...all1, ...more);
        }
      }
  /* what fell in all, where two places are held side by side */
  if (P.length && words)
    for (const r of rows)
      for (const q of r.S)
        if (q.way === "stem" && (lit(q) || A.named.includes(q))) {
          const p = panes[q.place]!,
            big = [
              { text: saidOf({ ...q, hi: sumOf(q), dp: 0 }, Math.round(sumOf(q))), size: s.phone ? 18 : 23, weight: "f" as const },
              { text: "in all" },
            ];
          const b = s.callout(
            "finding",
            [big],
            {
              x: (p.x0 + p.x1) / 2,
              y: r.y(q.v.slice(Math.floor(q.v.length / 3), Math.ceil((2 * q.v.length) / 3)).reduce((a: number, v) => Math.max(a, v ?? 0), 0)) - 4,
              r: 0,
            },
            { x: p.x0, y: r.top - 2, w: p.x1 - p.x0, h: r.h },
            { far: 400, line: false, only: true },
          );
          if (!b) s.below.push(`${P[q.place]}: ${big[0]!.text} in all.`);
        }

  /* the line itself */
  let end = foot;
  if (words) {
    const p0 = panes[0]!,
      few = s.phone || n > 1;
    let T: Axis["ticks"],
      name = "";
    if (c.type === "group") {
      const L = c.levels ?? [],
        letter = (p0.x1 - p0.x0) / L.length < Math.max(...L.map((q) => s.m(q, z, "r"))) + 6;
      T = L.map((q, i) => ({ v: i, text: letter && L.length === 12 ? q.charAt(0) : q }));
      // Two letters side by side touch nothing, and every month has its own.
      if (letter && L.length === 12) {
        const every = Math.max(...T.map((t) => s.m(t.text, z - 1, "r"))) + 1 > panes[0]!.at(1) - panes[0]!.at(0) ? 2 : 1;
        for (const p of panes)
          for (const t of T.filter((_, i) => i % every === 0))
            s.write("ground", [{ text: t.text, size: z - 1, tone: "muted", tick: true }], p.at(t.v), foot + 7, "middle");
        T = [];
      }
      end = foot + 7 + z * 1.3;
    } else if (c.type === "date") {
      T = dateTicks(lo, hi, few ? 4 : 7, dateShow(c.v ?? []));
      const y0 = date(lo, "year"),
        y1 = date(hi, "year");
      name = T.some((t) => /\d{4}$/.test(t.text)) ? "" : y0 === y1 ? y0 : `${y0} to ${y1}`;
      // Days are said from the first to the last: the first often has no mark of its own, where it starts late.
      if (dateShow(c.v ?? []) === "moment" && T.every((t) => /^\d/.test(t.text)) && date(lo, "day") !== date(hi, "day")) {
        const [a, b] = [date(lo, "day"), date(hi, "day")],
          same = a.replace(/^\d+/, "") === b.replace(/^\d+/, "");
        name = `${same ? a.split(" ")[0] : y0 === y1 ? a.replace(/ \d{4}$/, "") : a} to ${b}`;
      }
      if (T.every((t) => /^\d\d:\d\d$/.test(t.text))) name = date(lo, "day");
    } else {
      T = log ? logTicks(lo, hi, few ? 4 : 7) : ticks(lo, hi, few ? 5 : 9).filter((t) => t.v >= lo - 1e-9 && t.v <= hi + 1e-9);
      name = `${g.name("x")}${c.unit ? `, ${c.unit}` : ""}`;
    }
    if (T.length)
      for (const [k, p] of panes.entries())
        end = Math.max(end, footAxis(s, p.at, T, foot, p.x0, p.x1, k === panes.length - 1 ? name : "", { gap: 4 }));
  }
  for (const m of lag
    ? []
    : marks.filter((q, i) => !P.length && rows.length > 1 && (!i || q.s !== marks[0]!.s || q.why === "over" || q.why === "at")))
    upright(s, "guides>finding", xOf(m), top, foot, "gx-tick", true);
  s.h = Math.ceil(tall ? tall : end + 4);
  answers(s, f, g, hits, first);
}
