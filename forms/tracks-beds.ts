import { answers, cap, EDGE, fine, LEAD, low, nice, number, r1, say, scale, set, tickSize, ticks, titleOf, word } from "./kit";
import { GRAINS, grainOf } from "./tracks-read";
import type { Form, Graph, Mark as Hit, Scene, Vouched } from "./types";

/**
 * A section through rocks or ground, as a geologist logs it: every bed at its true thickness, the lowest at the foot, reaching further right the coarser its
 * grains are, with the strokes a log uses for each rock. Where the grains coarsen upwards through several beds, their edge is dark and a mark beside them widens.
 */
export type Bed = { i: number; name: string; from: number; to: number; grain: number | null; rock: string };
export function bedsIn(g: Graph): Bed[] {
  const T = g.val("thick"),
    per = set(g, "per", 1),
    raw = Array.from({ length: g.n }, (_, i) => i).filter((i) => (T[i] ?? 0) > 0),
    order = set(g, "topFirst", false) ? raw.reverse() : raw;
  let at = 0;
  return order.map((i) => {
    const from = at;
    at += T[i]! / per;
    const n = g.col("name");
    return {
      i,
      name: n ? (n.type === "group" ? word(g, "name", i) : number(g.val("name")[i] ?? i + 1, 0)) : String(i + 1),
      from,
      to: at,
      grain: grainOf(word(g, "grain", i)),
      rock: word(g, "rock", i),
    };
  });
}
/** Whether the beds are told by how far down they are, as a borehole's are, and not by their height over the foot. */
export const deepIn = (g: Graph): boolean => set(g, "deep", false);
/** Where a bed starts and ends as its own log says it: heights over the foot, or depths from the top. */
export function spanOf(g: Graph, b: Bed, B: readonly Bed[] = bedsIn(g)): [number, number] {
  const under = set(g, "from", 0) + (B.at(-1)?.to ?? 0);
  return deepIn(g) ? [under - b.to, under - b.from] : [b.from, b.to];
}
/** As many decimals as the log's own depths need: two for heights over the foot, which are added up. */
export const depthDp = (g: Graph, B: readonly Bed[]): number =>
  deepIn(g) ? ([0, 1].find((d) => B.every((b) => spanOf(g, b, B).every((v) => Math.abs(v * 10 ** d - Math.round(v * 10 ** d)) < 1e-6))) ?? 2) : 2;
/** The beds a title names by their rock or their grain, where it says nothing of coarsening. */
export function namedBeds(B: readonly Bed[], title: string): Bed[] {
  if (/\bcoars|\bfin(?:er|es|ed|ing)\b|\bfine up/i.test(title)) return [];
  const T = title.toLowerCase().match(/[a-z]{4,}/g) ?? [],
    said = (w: string) => T.some((t) => t.replace(/s$/, "") === w.replace(/s$/, "")),
    by = (f: (b: Bed) => string) =>
      B.filter((b) =>
        (
          f(b)
            .toLowerCase()
            .match(/[a-z]{4,}/g) ?? []
        ).some((w) => !/^(?:very|fine|made|with|ground|layers?|beds?|deposits?|soft|firm|river|upper|lower)$/.test(w) && said(w)),
      );
  const rock = by((b) => b.rock);
  return rock.length ? rock : by((b) => (b.grain === null ? "" : GRAINS[b.grain]!));
}
/** The runs of three beds or more whose grains get coarser upwards, or finer, by two sizes or more. */
export function runsIn(B: readonly Bed[], way: 1 | -1 = 1): Bed[][] {
  const out: Bed[][] = [];
  let run: Bed[] = [];
  const end = () => {
    if (run.length >= 3 && (run.at(-1)!.grain! - run[0]!.grain!) * way >= 2) out.push(run);
    run = [];
  };
  for (const b of B) {
    if (b.grain === null) {
      end();
      continue;
    }
    if (run.length && (b.grain - run.at(-1)!.grain!) * way <= 0) end();
    run.push(b);
  }
  end();
  return out;
}
export const finer = (title: string): boolean => /\b(?:fin(?:es|ed|ing)|finer|fine up(?:wards?)?)\b/i.test(title) && !/\bcoars/i.test(title);

/** The strokes of a log, laid inside one bed. */
function texture(rock: string, x0: number, x1: number, y0: number, y1: number): string {
  const h = y1 - y0,
    out: string[] = [],
    put = (x: number, y: number, w: number) => x + w < x1 - 1 && y > y0 + 1.5 && y < y1 - 1.5 && out.push(`M${r1(x)} ${r1(y)}h${r1(w)}`),
    rows = (gap: number, f: (y: number, k: number) => void) => {
      const n = Math.max(1, Math.floor(h / gap));
      for (let k = 0; k < n; k++) f(y0 + (h * (k + 0.5)) / n, k);
    };
  if (/sand|grit|arkose/i.test(rock))
    rows(9, (y, k) => {
      for (let x = x0 + 5 + (k % 2) * 6; x < x1; x += 12) put(x, y, 1.6);
    });
  else if (/coal|peat|lignite/i.test(rock)) rows(2.6, (y) => put(x0 + 1, y, x1 - x0 - 3));
  else if (/lime|chalk|dolomite/i.test(rock))
    rows(8, (y, k) => {
      put(x0 + 1, y + 3.4, x1 - x0 - 3);
      for (let x = x0 + 8 + (k % 2) * 9; x < x1 - 2; x += 18) if (y - 3.4 > y0) out.push(`M${r1(x)} ${r1(y - 3.6)}v6.6`);
    });
  else if (/silt|loam|till/i.test(rock))
    rows(8, (y, k) => {
      for (let x = x0 + 4 + (k % 2) * 7; x < x1; x += 15) {
        put(x, y, 5);
        put(x + 8, y, 1.4);
      }
    });
  else if (/mud|clay|shale|earth/i.test(rock))
    rows(6.5, (y, k) => {
      for (let x = x0 + 3 + (k % 2) * 6; x < x1; x += 12) put(x, y, 7);
    });
  else if (/conglom|gravel|pebble|breccia/i.test(rock))
    rows(10, (y, k) => {
      for (let x = x0 + 6 + (k % 2) * 7; x < x1 - 6; x += 14)
        if (y - 2.5 > y0 && y + 2.5 < y1) out.push(`M${r1(x)} ${r1(y)}a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0`);
    });
  return out.join("");
}
export function drawBeds(s: Scene, f: Form, g: Graph, tile = false): void {
  const B = bedsIn(g);
  if (!B.length) {
    s.h = 1;
    return;
  }
  const t = titleOf(g),
    way = finer(t) ? -1 : 1,
    // Of two gravels, "gravel starts 11.4 m down" names the one that starts or ends there.
    all1 = namedBeds(B, t),
    nums = (t.match(/\d+(?:\.\d+)?/g) ?? []).map(Number),
    met = all1.filter((b) => spanOf(g, b, B).some((v) => nums.some((n) => Math.abs(n - v) < 0.005))),
    said = met.length ? met : all1,
    R = said.length && said.length < B.length ? [] : runsIn(B, way),
    deep = deepIn(g),
    // Where no run of beds is the finding, the ones a title names are. Failing those the whole edge is: how the grains go from the foot to the top.
    dark = new Set((R.length ? R.flat() : said.length ? said : B).map((b) => b.i)),
    z = tickSize(s),
    words = s.words && !tile,
    tall = tile ? (s.tall ?? s.w * 0.75) : 0,
    all = B.at(-1)!.to,
    unit = set<string>(g, "unit", "m"),
    seen = B.flatMap((b) => (b.grain === null ? [] : [b.grain])),
    fine0 = Math.min(...seen, 0),
    most = Math.max(...seen, 1),
    start = set(g, "from", 0),
    [, hi] = nice(0, start + all, 6),
    T = ticks(0, hi, 6).filter((q) => q.v <= start + all + 1e-9 && q.v >= start - 1e-9),
    left = words ? Math.ceil(Math.max(...T.map((q) => s.m(q.text, z, "r")))) + 11 : 3,
    top = words ? z * LEAD + 9 : 6,
    H = tall ? tall - 12 : s.phone ? 430 : 500,
    foot = top + H,
    y = scale(0, all, foot, top),
    yAt = (v: number) => y(deep ? start + all - v : v),
    runName = (r: Bed[]) => `beds ${r[0]!.name} to ${r.at(-1)!.name}`,
    side = !words
      ? Math.min(46, s.w * 0.2)
      : s.phone
        ? 14 +
          13 +
          8 +
          Math.max(
            0,
            ...R.map((r) => s.m(runName(r), s.tag, "r")),
            s.m("Coarser", s.tag, "b"),
            ...(R.length || said.length > 2
              ? []
              : said.flatMap((b) => [
                  s.m(cap(low(b.rock || GRAINS[b.grain ?? 0]!)), s.tag, "b") - 18,
                  s.m(
                    `${spanOf(g, b, B)
                      .map((v) => number(v, depthDp(g, B)))
                      .join(" to ")} ${unit}`,
                    s.tag,
                    "r",
                  ) - 18,
                ])),
          ) +
          2
        : 210,
    wide = s.w - EDGE - left - side,
    step = wide / (most - fine0 + 1),
    x = (b: Bed) => left + step * ((b.grain ?? fine0) - fine0 + (b.grain === null ? 0.72 : 1));
  if (words) {
    s.write("ground", [{ text: `${deep ? "Depth" : "Height"}, ${unit}`, size: z, tone: "muted" }], 0, 0);
    for (const q of T) {
      s.line("ground", `M${r1(left - 5)} ${r1(yAt(q.v))}H${r1(left)}`, "gx-tick");
      s.write("ground", [{ text: q.text, size: z, tone: "muted", tick: true }], left - 9, yAt(q.v) - z * 0.62, "end");
    }
    for (let k = fine0; k <= most; k++) s.line("ground", `M${r1(left + step * (k - fine0 + 1))} ${r1(top)}V${r1(foot)}`, "gx-grid");
    const last = { x: -9, y: -9 };
    for (let k = fine0; k <= most; k++) {
      const text = s.phone ? (["clay", "silt", "v fine", "fine", "med", "coarse", "v coarse", "gravel", "pebbles", "cobbles"][k] ?? "") : GRAINS[k]!,
        px = left + step * (k - fine0 + 1),
        w = s.m(text, z - 1, "r");
      s.line("ground", `M${r1(px)} ${r1(foot)}v5`, "gx-tick");
      if (px - w / 2 > last.x + 5) {
        s.write("ground", [{ text, size: z - 1, tone: "muted", tick: true }], px, foot + 8, "middle");
        last.x = px + w / 2;
      } else if (px - w / 2 > last.y + 5) {
        s.write("ground", [{ text, size: z - 1, tone: "muted", tick: true }], px, foot + 8 + z * 1.15, "middle");
        last.y = px + w / 2;
      }
    }
    s.write("ground", [{ text: "Grain size", size: z, tone: "muted" }], s.w - EDGE, foot + 8, "end");
  }
  const hits: Hit[] = [],
    first: number[] = [];
  let thin = "",
    ink = "",
    edge = "",
    strong = "";
  B.forEach((b, k) => {
    const a = x(b),
      [y1, y0] = [y(b.from), y(b.to)];
    thin += `M${r1(left)} ${r1(y1)}H${r1(Math.max(a, k ? x(B[k - 1]!) : a))}`;
    ink += texture(b.rock, left, a, y0, y1) || texture((b.grain ?? 0) > 1 && b.grain! < 7 ? "sand" : GRAINS[b.grain ?? 0]!, left, a, y0, y1);
    if (dark.has(b.i)) strong += `M${r1(a)} ${r1(y1)}V${r1(y0)}`;
    else edge += `M${r1(a)} ${r1(y1)}V${r1(y0)}`;
    hits.push({ x: (left + a) / 2, y: (y0 + y1) / 2, k: b.i, shade: dark.has(b.i) ? "strong" : "soft" });
    if (dark.has(b.i)) first.push(b.i);
    s.room.hold({ x: left, y: y0, w: a - left, h: y1 - y0 }, "mark");
  });
  thin += `M${r1(left)} ${r1(y(all))}H${r1(x(B.at(-1)!))}M${r1(left)} ${r1(top)}V${r1(foot)}`;
  fine(s, "marks", "soft", ink, 1.2);
  fine(s, "marks", "soft", thin, 1.2);
  fine(s, "marks", "soft", edge, 1.6);
  for (const r of R) for (let k = 1; k < r.length; k++) strong += `M${r1(x(r[k - 1]!))} ${r1(y(r[k]!.from))}H${r1(x(r[k]!))}`;
  fine(s, "finding", "strong", strong, s.phone ? 2.6 : 3);

  /* the mark a log puts beside beds that coarsen: narrow where the grains are fine */
  const mx = left + wide + (words ? 14 : 8),
    mw = words ? (s.phone ? 13 : 18) : Math.max(8, side - 14);
  R.forEach((r) => {
    const [a, b] = [y(r[0]!.from) - 2, y(r.at(-1)!.to) + 2],
      [narrow, broad] = way > 0 ? [a, b] : [b, a];
    fine(s, "finding>finding", "strong", `M${r1(mx)} ${r1(narrow)}L${r1(mx)} ${r1(broad)}L${r1(mx + mw)} ${r1(broad)}Z`, s.phone ? 1.6 : 1.8);
    s.room.hold({ x: mx - 2, y: Math.min(a, b), w: mw + 4, h: Math.abs(a - b) }, "mark");
    if (words) {
      const l = [
        { text: s.phone || g.brief ? (way > 0 ? "Coarser" : "Finer") : `${way > 0 ? "Coarser" : "Finer"} upwards`, weight: "b" as const },
        { text: runName(r) },
      ];
      s.write("finding", l, mx + mw + 8, (a + b) / 2 - s.tag * LEAD, "start", { halo: true });
    }
  });
  /* where a bed the title names starts, and how thick it is */
  if (words && !R.length && said.length && said.length <= 2)
    for (const b of said) {
      const [from, to] = spanOf(g, b, B);
      const l = [
        { text: cap(low(b.rock || GRAINS[b.grain ?? 0]!)), weight: "b" as const },
        { text: `${number(from, depthDp(g, B))} to ${say(to, depthDp(g, B), unit)}` },
      ];
      s.write("finding", l, Math.min(x(b) + 8, s.w - EDGE - s.size(l).w), (y(b.from) + y(b.to)) / 2 - s.tag * LEAD, "start", { halo: true });
    }
  /* each rock is named once, beside the thickest of its beds that has room */
  if (words)
    for (const rock of [...new Set(B.map((b) => b.rock).filter(Boolean))]) {
      const w = s.m(cap(low(rock)), z, "r"),
        h = z * LEAD;
      for (const b of B.filter((q) => q.rock === rock).sort((p, q) => q.to - q.from - (p.to - p.from))) {
        const mid = (y(b.from) + y(b.to)) / 2,
          // A thin bed's name stands clear of the wider beds over and under it, with a line back to its own.
          clear = Math.max(...B.filter((q) => y(q.to) < mid + h / 2 - 3 && y(q.from) > mid - h / 2 + 3).map(x)),
          at = { x: clear + (clear > x(b) + 2 ? 15 : 7), y: mid - h / 2, w, h };
        if (
          at.x + w > left + wide + (s.phone ? 4 : 8) ||
          s.room.held.some((q) => q.x < at.x + w + 2 && q.x + q.w > at.x - 2 && q.y < at.y + h - 3 && q.y + q.h > at.y + 3)
        )
          continue;
        s.write("groups>marks", [{ text: cap(low(rock)), size: z }], at.x, at.y, "start", { halo: true });
        if (clear > x(b) + 2) s.line("groups>marks", `M${r1(x(b) + 1)} ${r1(mid)}H${r1(at.x - 4)}`, "gx-lead");
        break;
      }
    }
  s.h = Math.ceil(tall ? tall : words ? foot + 8 + z * 2.7 : foot + 6);
  answers(s, f, g, hits, first);
}
export function bedFacts(g: Graph): Vouched[] {
  const B = bedsIn(g),
    unit = set<string>(g, "unit", "m"),
    all = B.at(-1)?.to ?? 0,
    rocks = [...new Set(B.map((b) => b.rock).filter(Boolean))],
    thick = (r: string) => B.filter((b) => b.rock === r).reduce((n, b) => n + b.to - b.from, 0),
    out: Vouched[] = [
      { key: "up", value: runsIn(B).length, dp: 0, says: "times coarsened upwards coarser packages steps" },
      { key: "down", value: runsIn(B, -1).length, dp: 0, says: "times fined upwards finer packages steps" },
      { key: "total", value: all, dp: 2, unit, says: "total thickness height of the section in all" },
      { key: "n", value: B.length, dp: 0, says: "beds in all logged" },
    ];
  for (const r of rocks) {
    out.push({ key: `rock:${r}`, value: thick(r), dp: 2, unit, says: `${low(r)} thickness in all` });
    out.push({ key: `share:${r}`, value: all ? (100 * thick(r)) / all : 0, dp: 0, unit: "%", says: `${low(r)} share of the section` });
    out.push({ key: `count:${r}`, value: B.filter((b) => b.rock === r).length, dp: 0, says: `${low(r)} beds` });
  }
  for (const b of B) out.push({ key: `bed:${b.i}`, value: b.to - b.from, dp: 2, unit, says: `bed ${b.name} ${low(b.rock)} thickness` });
  // A title gives how far down a layer starts, which no thickness says.
  if (deepIn(g))
    for (const b of B)
      out.push({
        key: `starts:${b.i}`,
        value: spanOf(g, b, B)[0],
        dp: 2,
        unit,
        says: `depth down where ${low(b.rock)} ${b.grain === null ? "" : GRAINS[b.grain]!} starts below under soft ground`,
      });
  return out;
}
