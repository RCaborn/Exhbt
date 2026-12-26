import { answers, cap, EDGE, fitRows, LEAD, number, r1, say, set, titleOf, under } from "./kit";
import {
  amount,
  bare,
  focus,
  linkName,
  rangeOf,
  shareOf,
  speaks,
  totalOf,
  viaSaid,
  wayName,
  web,
  DIRECT,
  type Focus,
  type Link,
  type Way,
  type Web,
} from "./links";
import { across, box, head, patch, perThread, point, run, slot, threads, upright, type Turn } from "./strands";
import type { Box } from "@/components/graphs/draw/place";
import { buildForks, readForks } from "./forks-read";
import { countForks, drawForks, factsForks, forked, meansForks, ownForks, pressForks, speakForks, tableForks } from "./forks";
import { build, copied, read } from "./links-read";
import type { Fault, Form, Graph, Mark, Scene, Vouched } from "./types";

/**
 * Named things with arrows between them, a number on each arrow. An arrow is a bundle of threads, and a thread is the same amount on every one of them, so
 * the thickness of an arrow is its strength. Where the finding is that one thing works through another, as many threads as the way through is worth are
 * dark, and they can be followed from the first box, through the one between, to the last. What nobody can be sure of is drawn broken.
 */
const words = (t: string): number => t.split(/\s+/).filter((w) => /[a-z]/i.test(w)).length;
/** Threads on the busiest side of a box. */
const MOST = 64;
const sum = (L: readonly Link[]): number => L.reduce((a, l) => a + Math.abs(l.v), 0),
  each = (q: Web): number =>
    perThread(
      Math.max(
        1e-9,
        ...(q.own
          ? [...q.ways, ...q.links.filter((l) => q.ways.some((w) => w.from === l.from && w.to === l.to))].map((l) => Math.abs(l.v))
          : q.names.flatMap((_, k) => [sum(q.ins[k]!), sum(q.outs[k]!)])),
      ),
      MOST,
    );
const count = (q: Web, v: number): number => (v ? Math.max(1, Math.round(Math.abs(v) / each(q))) : 0);
const threadSaid = (q: Web): string => {
  const one = each(q);
  return say(one, Math.max(0, -Math.floor(Math.log10(one) + 1e-9)), q.unit);
};
/** The threads of one arrow. Strengths in units of their own can't be set side by side: such an arrow is as thick as the way that runs along it, or it is one of several alike. */
const thick = (q: Web, l: Link, f?: Focus): number => {
  if (!q.own || q.ways.some((w) => w.from === l.from && w.to === l.to)) return count(q, l.v);
  const w = f?.way ?? q.ways[0];
  return w && [w.from, ...w.via].includes(l.from) && [...w.via, w.to].includes(l.to) ? count(q, w.v) : 5;
};

/* ---------------- how much there is room to say ---------------- */

type Words = { text: string; at: "big" | "b" | "m" }[];
const sized = (L: Words, big: number, z: number) =>
  L.map((l) => ({
    text: l.text,
    size: l.at === "big" ? big : z,
    weight: l.at === "big" ? ("f" as const) : l.at === "b" ? ("b" as const) : ("r" as const),
    ...(l.at === "m" ? { tone: "muted" as const } : {}),
  }));
const spare = (g: Graph): number => (g.brief ? 40 - 5 - words(titleOf(g)) - words(path.count(g, true)) : 99);
/** Which way it goes, in words: "less sleep", "more stress". Only of two strengths, and only while there is room. */
const goes = (q: Web, l: Link): string => `${l.v < 0 ? "less" : "more"} ${q.mid[l.to]}`;
/**
 * How much of each arrow is on its way to what the title is about. Whatever ends in the milk was in the cow before it, and in the grass before that: the
 * threads can be followed back for as long as a box has one thing coming into it, and nobody can say whose they were before two things mixed.
 */
function trail(q: Web, f: Focus): Map<Link, number> {
  const out = new Map<Link, number>();
  if (q.coef) return out;
  for (const l of f.links) {
    let at = l,
      v = Math.abs(l.v);
    for (let t = 0; t < 12; t++) {
      const up = q.ins[at.from]!;
      if (up.length !== 1 || Math.abs(up[0]!.v) < v || f.links.includes(up[0]!)) break;
      at = up[0]!;
      out.set(at, (out.get(at) ?? 0) + v);
      v = Math.abs(l.v);
    }
  }
  return out;
}
/** The number the picture is about, and what it is. */
function finding(g: Graph, q: Web, f: Focus): Words {
  const w = f.way,
    sure = set(g, "sure", 0),
    range = (l: Link): Words => {
      const r = rangeOf(q, l);
      return r ? [{ text: `${r}${sure ? `, ${sure}% sure` : ""}`, at: "m" }] : [];
    };
  if (w) {
    const t = totalOf(q, w),
      via = viaSaid(q, w),
      had = shareOf(q, w) !== null;
    return [
      { text: amount(q, w.v), at: "big" },
      {
        text: w.open ? `through ${via}, could be nothing` : t && had ? `of the ${amount(q, t.v)} goes through ${via}` : `goes through ${via}`,
        at: "b",
      },
      ...range(w),
    ];
  }
  if (f.box !== undefined && f.links.length > 1) {
    const into = f.links[0]!.to === f.box;
    return [
      { text: amount(q, sum(f.links)), at: "big" },
      { text: `${into ? "into" : "out of"} ${q.mid[f.box]}`, at: "b" },
    ];
  }
  const l = f.links[0];
  if (!l) return [];
  return [{ text: amount(q, l.v), at: "big" }, { text: `${linkName(q, l)}${l.open ? ", could be nothing" : ""}`, at: "b" }, ...range(l)];
}

/* ---------------- one thing through another ---------------- */

/** The picture is an arch when one box stands between two others and nothing else is there. */
const arched = (q: Web): Way | null => {
  const w = q.ways.length === 1 ? q.ways[0]! : null;
  return w &&
    w.via.length === 1 &&
    q.links.length <= 3 &&
    q.links.some((l) => l.to === w.via[0]) &&
    q.links.some((l) => l.from === w.via[0]) &&
    q.links.every((l) => [w.from, w.via[0], w.to].includes(l.from) && [w.from, w.via[0], w.to].includes(l.to))
    ? w
    : null;
};
const ks = (n: number, from = 0): number[] => Array.from({ length: Math.max(0, n - from) }, (_, i) => i + from);

function arch(s: Scene, g: Graph, q: Web, w: Way, tile = false): void {
  const W = s.w,
    ph = s.phone,
    z = s.tag,
    f = focus(g, q),
    a = q.links.find((l) => l.from === w.from && l.to === w.via[0])!,
    b = q.links.find((l) => l.from === w.via[0] && l.to === w.to)!,
    d = q.links.find((l) => l.from === w.from && l.to === w.to),
    lit = f.way === w,
    by = tile ? 3 : 1,
    less = (n: number) => (n ? Math.max(1, Math.round(n / by)) : 0),
    na = less(thick(q, a, f)),
    nb = less(thick(q, b, f)),
    nd = d ? less(thick(q, d, f)) : 0,
    nw = Math.min(less(count(q, w.v)), na, nb),
    lone = !!d && f.links.includes(d) && !lit;
  const most = Math.max(na, nb, 1),
    p = tile ? Math.min(3.4, (0.3 * W) / most) : Math.min(ph ? 1.7 : 2.1, (ph ? 76 : 112) / most),
    thin = p * 0.58,
    G = 5,
    big = ph ? 34 : 46;
  // The names: a box is as wide as its name, broken where it has to be, and a long word is never cut on a phone while there is room for it.
  const max = tile ? 10 : ph ? Math.min(100, (W - 60) / 2) : 160,
    named = (k: number, on: boolean) =>
      fitRows(s, q.names[k]!, max, on ? "b" : "r", 3).map((text) => ({ text, weight: on ? ("b" as const) : ("r" as const), row: true })),
    dark = (k: number) => lit || f.links.some((l) => l.from === k || l.to === k),
    rows = [w.from, w.via[0]!, w.to].map((k) => named(k, dark(k))),
    size = rows.map((r) => (tile ? { w: 0, h: 0 } : s.size(r))),
    pad = ph ? 9 : 18,
    wide = (k: number, least: number) => (tile ? W * 0.27 : Math.max(size[k]!.w + 2 * pad, least));
  const H = s.tall ?? 0,
    wX = wide(0, na * p + 16),
    wY = wide(2, nb * p + 16),
    wM = wide(1, ph ? 88 : 128),
    hM = tile ? Math.max(most * p + 12, H * 0.3) : Math.max(most * p + 14, size[1]!.h + 20 + nw * p + 12),
    hB = tile ? H * 0.17 : Math.max(size[0]!.h, size[2]!.h) + 22,
    R = W - (tile ? 1 : EDGE),
    mx = (W - wM) / 2,
    x1 = R - wY,
    xi = wX / 2 + (na * p) / 2,
    xo = x1 + wY / 2 - (nb * p) / 2;
  let room = spare(g);
  const free = xo - xi - (ph ? 14 : 40),
    lines = (tile ? [] : finding(g, q, { way: w, links: [a, b] })).flatMap((l) =>
      l.at === "big" ? [l] : fitRows(s, l.text, free, l.at === "b" ? "b" : "r", 4).map((text) => ({ ...l, text })),
    ),
    sz = lines.length ? s.size(sized(lines, big, z)) : { w: 0, h: 0 };
  room -= words(lines.map((l) => l.text).join(" "));
  // Each number stands in the corner outside the bend of its own arrow, with the way it goes in words while there is room for them. The arch is let down as far as it takes to clear them.
  const large = z + (ph ? 2 : 4),
    say2 = tile ? [] : [a, b].map((l) => (q.coef ? goes(q, l) : "")),
    told = !tile && say2.every((t) => t && s.m(t, z, "r") < (ph ? mx - 8 : 180)) && words(say2.join(" ")) + (d ? (d.open ? 4 : 1) : 0) <= room;
  if (told) room -= words(say2.join(" "));
  const corner = [a, b].map((l, k) => [
      { text: amount(q, l.v), weight: "b" as const, size: large },
      ...(told ? [{ text: say2[k]!, tone: "muted" as const }] : []),
    ]),
    drop = tile
      ? 0
      : Math.max(
          ...corner.map((L, k) => {
            const h = s.size(L),
              m = k ? nb : na,
              reach = (k ? xo - mx - wM : mx - xi) + (m - 1) * p,
              from = k ? R - xo - (m - 1) * p : xi - (m - 1) * p,
              far = Math.max(0, h.w + 14 - from),
              y = hM - 9 - (m - 1) * p + reach * (1 - Math.sqrt(Math.min(1, far / reach))) ** 2;
            return h.h + 5 - y;
          }),
        ),
    top = 1 + Math.max(0, drop),
    inner = top + hM - 9;
  const y1 = tile ? H - hB - 2 : Math.max(top + hM + (ph ? 18 : 24) + sz.h + (ph ? 40 : 46), top + hM + 130);
  // Threads are counted from the inside of the arch out, so those that run all the way lie together along it.
  const bend = (dx: number, k: number) => Math.min(dx, y1 - inner - 6) * 0.98 + k * p,
    tip = (k: number, n: number) => G + point(k, n, p),
    left = (k: number, end: number): string => {
      const x = xi - k * p,
        y = inner - k * p,
        r = bend(mx - xi, k);
      return `M${r1(x)} ${r1(y1)}V${r1(y + r)}Q${r1(x)} ${r1(y)} ${r1(x + r)} ${r1(y)}H${r1(end)}`;
    },
    right = (k: number, start: number): string => {
      const x = xo + k * p,
        y = inner - k * p,
        r = bend(xo - mx - wM, k);
      return `M${r1(start)} ${r1(y)}H${r1(x - r)}Q${r1(x)} ${r1(y)} ${r1(x)} ${r1(y + r)}V${r1(y1 - tip(k, nb))}`;
    };
  const shade = lit ? ("strong" as const) : ("soft" as const),
    on = lit ? ("finding" as const) : ("marks" as const),
    ha = ((na - 1) * p) / 2,
    hb = ((nb - 1) * p) / 2;
  box(s, "marks", { x: 0.8, y: y1, w: wX - 0.8, h: hB });
  box(s, "marks", { x: x1, y: y1, w: wY, h: hB });
  box(s, "marks", { x: mx, y: top, w: wM, h: hM });
  threads(
    s,
    "marks",
    "soft",
    ks(na, nw)
      .map((k) => left(k, mx - tip(k, na)))
      .join(""),
    thin,
    a.open,
  );
  threads(
    s,
    "marks",
    "soft",
    ks(nb, nw)
      .map((k) => right(k, mx + wM))
      .join(""),
    thin,
    b.open,
  );
  threads(
    s,
    on,
    shade,
    ks(nw)
      .map((k) => left(k, mx) + right(k, mx))
      .join(""),
    thin * 1.12,
    w.open,
  );
  s.line(on, head(across, mx - 2, inner - ha, ha), "gx-run gx-s-ink");
  s.line(on, head(upright, y1 - 2, xo + hb, hb), "gx-run gx-s-ink");
  const yd = y1 + hB / 2,
    x0 = wX + 3;
  if (d) {
    const h = ((nd - 1) * p) / 2,
      sh = lone ? ("strong" as const) : ("soft" as const),
      lay = lone ? ("finding" as const) : ("marks" as const);
    threads(
      s,
      lay,
      sh,
      ks(nd)
        .map((k) =>
          run(across, [
            { u: x0 + (d.open ? (k % 2) * 3.5 : 0), v: yd - h + k * p },
            { u: x1 - tip(k, nd), v: yd - h + k * p },
          ]),
        )
        .join(""),
      thin,
      d.open,
    );
    s.line(lay, head(across, x1 - 2, yd, h), "gx-run gx-s-ink");
  }
  const mark = (l: Link | undefined, x: number, y: number): Mark[] => (l ? [{ x, y, k: l.i, shade: f.links.includes(l) ? "strong" : "soft" }] : []),
    marks = [
      { x: mx + wM / 2, y: inner - ((nw - 1) * p) / 2, k: w.i, shade },
      ...mark(a, xi - (na - 1) * p, (y1 + inner) / 2 + 20),
      ...mark(b, xo + (nb - 1) * p, (y1 + inner) / 2 + 20),
      ...mark(d, (x0 + x1) / 2, yd),
    ];
  answers(s, path, g, w.worked ? marks.slice(1) : marks, [w.worked ? a.i : w.i]);
  if (tile) {
    s.h = H;
    return;
  }
  rows.forEach((r, k) => {
    const h = size[k]!.h,
      y = k === 1 ? top + (hM - nw * p - 9 - h) / 2 : y1 + (hB - h) / 2;
    s.write(dark(k) ? on : "groups>marks", r, k === 0 ? wX / 2 : k === 1 ? mx + wM / 2 : x1 + wY / 2, y, "middle");
  });
  corner.forEach((L, k) => {
    const h = s.size(L),
      m = k ? nb : na,
      reach = (k ? xo - mx - wM : mx - xi) + (m - 1) * p,
      from = k ? R - xo - (m - 1) * p : xi - (m - 1) * p,
      down = h.h + 5 - (inner - (m - 1) * p),
      far = reach * Math.max(0, 1 - Math.sqrt(Math.max(0, down) / reach)) ** 2,
      slide = Math.max(0, Math.min(from + far - h.w - 14, (ph ? 0.2 : 0.34) * (mx - h.w)));
    s.write(on, L, k ? R - slide : slide, 0, k ? "end" : "start");
  });
  s.write("finding", sized(lines, big, z), Math.max(xi + sz.w / 2 + 6, Math.min(xo - sz.w / 2 - 6, W / 2)), top + hM + (ph ? 14 : 20), "middle");
  let foot = y1 + hB;
  if (d) {
    const half = ((nd - 1) * p) / 2,
      mid = (x0 + x1) / 2,
      c = d.open ? (room >= 4 ? "directly, could be nothing" : "could be nothing") : room >= 1 ? "directly" : "";
    s.write("marks", [{ text: amount(q, d.v), weight: "b", size: large }], mid, yd - half - large * LEAD - 6, "middle");
    const wide1 = c ? s.m(c, z, "r") : 0,
      y = wide1 < x1 - x0 - 8 ? yd + half + 8 : y1 + hB + 8;
    if (c) {
      s.write("marks", [{ text: c, tone: "muted" }], y > y1 + hB ? W / 2 : mid, y, "middle");
      foot = Math.max(foot, y + z * LEAD);
    }
  }
  s.h = foot + 3;
  notes(s, g, q);
}
/** Behind the press: what a thread is, and what a minus says. */
function notes(s: Scene, g: Graph, q: Web): void {
  if (q.coef && q.own)
    under(s, "The numbers on the arrows are each in units of their own, so only the way through and the direct one can be compared.", true);
  else
    under(
      s,
      `The more threads an arrow has, the ${q.coef ? "stronger the link" : "more goes along it"}. One thread is ${threadSaid(q)}${q.coef ? " of an arrow's number" : ""}.`,
      true,
    );
  if (q.links.some((l) => l.v < 0)) under(s, "A minus means that as one goes up, the other goes down.", true);
  if ([...q.links, ...q.ways].some((l) => l.open)) under(s, "A broken arrow is one that could be nothing.", true);
}

/* ---------------- everything else, in steps ---------------- */

type Item = { k: number; /** A link on its way past this step. */ l?: Link; size: number; at: number };
/** Boxes stand one step after everything that leads to them, a long arrow has a place of its own in each step it passes, and the order in a step is the one with the fewest crossings. */
function steps(q: Web): { rank: number[]; cols: { k: number; l?: Link }[][] } {
  const n = q.names.length,
    rank = q.names.map(() => 0),
    used = q.names.map((_, k) => q.ins[k]!.length + q.outs[k]!.length > 0);
  for (let t = 0; t < n; t++) for (const l of q.links) rank[l.to] = Math.max(rank[l.to]!, rank[l.from]! + 1);
  for (let t = 0; t < n; t++)
    for (let k = 0; k < n; k++)
      if (!q.ins[k]!.length && q.outs[k]!.length) rank[k] = Math.max(0, Math.min(...q.outs[k]!.map((l) => rank[l.to]!)) - 1);
  const deep = Math.max(0, ...rank),
    cols: { k: number; l?: Link }[][] = ks(deep + 1).map((c) => [
      ...q.names.flatMap((_, k) => (used[k] && rank[k] === c ? [{ k }] : [])),
      ...q.links.filter((l) => rank[l.from]! < c && rank[l.to]! > c).map((l) => ({ k: -1, l })),
    ]);
  const stop = (c: number, l: Link, k: number) => cols[c]!.findIndex((m) => (rank[k] === c ? m.k === k : m.l === l)),
    pairs = (c: number) =>
      q.links
        .filter((l) => rank[l.from]! <= c && rank[l.to]! > c)
        .map((l) => [stop(c, l, l.from), stop(c + 1, l, l.to), Math.sqrt(Math.abs(l.v))] as const),
    cross = () =>
      ks(deep).reduce((a, c) => {
        const P = pairs(c);
        let t = 0;
        for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) if ((P[i]![0] - P[j]![0]) * (P[i]![1] - P[j]![1]) < 0) t += 1;
        return a + t;
      }, 0);
  // An arrow that passes a step keeps to its edge, so that no box stands in its way.
  const cost = () =>
    cross() * 10 + cols.reduce((a, C) => a + C.reduce((b, m, i) => b + (m.l && i && i < C.length - 1 ? 2 : m.l && !i ? 0.5 : 0), 0), 0);
  let best = cost();
  for (let t = 0; t < 12; t++) {
    let moved = false;
    for (const C of cols)
      for (let i = 0; i < C.length; i++)
        for (let j = i + 1; j < C.length; j++) {
          [C[i], C[j]] = [C[j]!, C[i]!];
          const now = cost();
          if (now < best - 1e-9) {
            best = now;
            moved = true;
          } else [C[i], C[j]] = [C[j]!, C[i]!];
        }
    if (!moved) break;
  }
  return { rank, cols };
}

function layered(s: Scene, g: Graph, q: Web, tile = false): void {
  const W = s.w,
    ph = s.phone,
    z = s.tag,
    f = focus(g, q),
    hot = new Set(f.links),
    back = trail(q, f),
    { rank, cols } = steps(q),
    deep = cols.length - 1,
    numbers1 = tile ? [0] : q.links.map((l) => s.m(bare(q, l.v), z, hot.has(l) ? "b" : "r")),
    room1 = Math.max(...numbers1) + 26,
    word = (k: number) => (tile ? 0 : Math.max(...q.names[k]!.split(/\s+/).map((t) => s.m(t, z, "b"))) + 1),
    narrow = s.w - EDGE - deep * room1 - cols.reduce((a, C) => a + 17 + Math.max(20, ...C.map((m) => (m.l ? 0 : word(m.k)))), 0) < 0,
    by = tile ? 3 : 1,
    less = (n: number) => (n ? Math.max(1, Math.round(n / by)) : 0),
    stand = !tile && (ph || narrow),
    T: Turn = stand ? upright : across,
    n = (l: Link) => less(thick(q, l, f)),
    side = Math.max(1, ...q.names.flatMap((_, k) => [q.ins[k]!, q.outs[k]!].map((L) => L.reduce((a, l) => a + n(l), 0)))),
    R = W - (tile ? 1 : EDGE),
    H = s.tall ?? 0;
  const across1 = (C: { k: number; l?: Link }[]) =>
      C.reduce((a, m) => a + Math.max(1, m.l ? n(m.l) : Math.max(...[q.ins[m.k]!, q.outs[m.k]!].map((L) => L.reduce((b, l) => b + n(l), 0)))), 0),
    p = tile ? Math.min(6, (H * 0.6) / Math.max(1, ...cols.map(across1))) : Math.min(ph ? 1.6 : 1.9, (ph ? 88 : 100) / side),
    thin = p * 0.58,
    AIR = tile ? 4 : 11,
    stack = (L: Link[], air = AIR) => L.reduce((a, l) => a + n(l) * p, 0) + Math.max(0, L.length - 1) * air,
    big = ph ? 32 : 40,
    dark = (k: number) => f.box === k || f.links.some((l) => l.from === k || l.to === k);
  // How wide the boxes can be: on a laptop the steps share the width, on a phone the boxes of one step do.
  const own = (C: (typeof cols)[number]) => C.filter((m) => !m.l),
    shareOut = (need: number[], all: number): number[] => {
      const left = all - need.reduce((a, b) => a + b, 0);
      return need.map((w) =>
        left >= 0
          ? Math.min(150, w + left / need.length)
          : (all * w) /
            Math.max(
              1,
              need.reduce((a, b) => a + b, 0),
            ),
      );
    };
  const least = Math.max(room1, cols.length > 4 ? 40 : 64),
    perCol =
      stand || tile
        ? []
        : shareOut(
            cols.map((C) => Math.max(20, ...own(C).map((m) => word(m.k)))),
            R - deep * least - 17 * cols.length,
          ),
    widths = cols.map((C, c) =>
      tile
        ? []
        : stand
          ? shareOut(
              own(C).map((m) => word(m.k)),
              R - 8 * (C.length - 1) - 16 * own(C).length - C.reduce((a, m) => a + (m.l ? n(m.l) * p + 6 : 0), 0),
            )
          : own(C).map(() => Math.min(150, perCol[c]!)),
    ),
    rowsAt = cols.map(
      (C, c) =>
        new Map(
          own(C).map(
            (m, i) =>
              [
                m.k,
                tile
                  ? []
                  : fitRows(s, q.names[m.k]!, widths[c]![i]!, dark(m.k) ? "b" : "r", 3).map((text) => ({
                      text,
                      weight: dark(m.k) ? ("b" as const) : ("r" as const),
                      row: true,
                    })),
              ] as const,
          ),
        ),
    );
  const sizeOf = (c: number, k: number) => {
      const L = rowsAt[c]!.get(k)!;
      return tile || !L.length ? { w: W * 0.12, h: H * 0.1 } : s.size(L);
    },
    lines = tile ? [] : finding(g, q, f),
    numW = lines[0] ? s.m(lines[0].text, big, "f") : 0,
    rest = lines.slice(1).flatMap((l) => fitRows(s, l.text, R - numW - 14, l.at === "b" ? "b" : "r", 2).map((text) => ({ ...l, text }))),
    strip = lines.length ? Math.max(big * LEAD, s.size(sized(rest, big, z)).h) + (ph ? 18 : 22) : tile ? 4 : 2;
  // Sizes across the way of cause, and along it.
  const items: Item[][] = cols.map((C, c) =>
      C.map((m) => {
        if (m.l) return { ...m, size: n(m.l) * p + 6, at: 0 };
        const t = sizeOf(c, m.k),
          need = Math.max(stack(q.ins[m.k]!), stack(q.outs[m.k]!, 5)) + (tile ? 8 : 14);
        return { ...m, size: Math.max(need, stand ? t.w + 16 : t.h + 16), at: 0 };
      }),
    ),
    along = cols.map((C, c) => Math.max(tile ? W * 0.13 : 0, ...C.map((m) => (m.l ? 0 : stand ? sizeOf(c, m.k).h + 16 : sizeOf(c, m.k).w + 17)))),
    gap = tile ? 9 : stand ? 10 : 16,
    V = stand
      ? R
      : tile
        ? H - 8
        : Math.max(...items.map((I) => I.reduce((a, m) => a + m.size, 0) + gap * (I.length - 1))) +
          (Math.max(...items.map((I) => I.length)) < 3 ? 70 : 24);
  const pack = (I: Item[]) => {
    const total = I.reduce((a, m) => a + m.size, 0),
      air = I.length > 1 ? Math.min(gap, (V - total) / (I.length - 1)) : 0;
    let v = -Infinity;
    for (const m of I) {
      m.at = Math.max(m.at, v + m.size / 2 + air, m.size / 2);
      v = m.at + m.size / 2;
    }
    v = V + air;
    for (let i = I.length - 1; i >= 0; i--) {
      const m = I[i]!;
      m.at = Math.min(m.at, v - m.size / 2 - air);
      v = m.at - m.size / 2;
    }
  };
  for (const I of items) {
    const total = I.reduce((a, m) => a + m.size, 0),
      air = I.length > 1 ? Math.min((V - total) / (I.length - 1), stand ? 60 : tile ? H * 0.2 : 90) : 0;
    let v = (V - total - air * (I.length - 1)) / 2;
    for (const m of I) {
      m.at = v + m.size / 2;
      v += m.size + air;
    }
  }
  const itemOf = (c: number, l: Link, k: number) => items[c]!.find((m) => (rank[k] === c ? m.k === k : m.l === l))!;
  for (let t = 0; t < 40; t++) {
    const order = t % 2 ? ks(cols.length) : ks(cols.length).reverse();
    for (const c of order) {
      for (const m of items[c]!) {
        let a = 0,
          b = 0;
        for (const l of m.l ? [m.l] : [...q.ins[m.k]!, ...q.outs[m.k]!])
          for (const [to, near] of [
            [c - 1, l.from],
            [c + 1, l.to],
          ] as const)
            if (rank[l.from]! <= to && rank[l.to]! >= to && (m.l || (to < c ? l.to === m.k : l.from === m.k))) {
              const o = itemOf(to, l, near),
                w = 0.3 + Math.sqrt(n(l));
              a += o.at * w;
              b += w;
            }
        if (b) m.at += (a / b - m.at) * 0.5;
      }
      pack(items[c]!);
    }
  }
  const lo = Math.min(...items.flat().map((m) => m.at - m.size / 2)),
    hi = Math.max(...items.flat().map((m) => m.at + m.size / 2)),
    mid = (R - (hi - lo)) / 2,
    off = stand ? mid - lo : tile ? (H - (hi - lo)) / 2 - lo : strip - lo;
  const room = stand
      ? 0
      : tile
        ? (W - 2 - along.reduce((a, b) => a + b, 0)) / Math.max(1, deep)
        : (R - along.reduce((a, b) => a + b, 0)) / Math.max(1, deep),
    crowd =
      !tile &&
      stand &&
      ks(deep).some((c) => q.links.reduce((a, l, i) => a + (rank[l.from]! <= c && rank[l.to]! > c ? numbers1[i]! + 16 : 0), 0) > R * 0.62),
    step = stand ? Math.max(crowd ? 92 : 66, Math.min(92, 40 + side * p * 0.5)) : room,
    U: number[] = [];
  let u = stand ? strip : 0.8;
  along.forEach((w, c) => {
    U[c] = u;
    u += w + step;
  });
  const end = (c: number, k: number): number => U[c]! + (stand ? along[c]! : Math.max(along[c]!, 0)),
    boxes = new Map<number, Box>();
  for (const [c, I] of items.entries())
    for (const m of I)
      if (!m.l) {
        const a = T(U[c]!, m.at - m.size / 2 + off),
          b = T(end(c, m.k), m.at + m.size / 2 + off);
        boxes.set(m.k, { x: a.x, y: a.y, w: b.x - a.x, h: b.y - a.y });
      }
  // Where on a box's side each of its arrows starts or ends: in the order of what they lead to, so that none of them cross there.
  const port = (k: number, L: Link[], out: boolean) => {
      const c = rank[k]!,
        me = items[c]!.find((m) => m.k === k)!,
        far = (l: Link) => itemOf(out ? c + 1 : c - 1, l, out ? l.to : l.from).at,
        S = [...L].sort((a, b) => far(a) - far(b));
      const air = out ? 5 : AIR;
      let v = me.at + off - stack(L, air) / 2;
      return new Map(
        S.map((l) => {
          const at = v + (n(l) * p) / 2;
          v += n(l) * p + air;
          return [l, at] as const;
        }),
      );
    },
    outs = q.names.map((_, k) => port(k, rank[k]! < deep + 1 ? q.outs[k]! : [], true)),
    ins = q.names.map((_, k) => port(k, q.ins[k]!, false));
  const turns = (l: Link): boolean => {
    const next = q.outs[l.to]!.filter((m) => hot.has(m) || back.has(m)),
      L = q.outs[l.to]!;
    if (!next.length || L.length < 2) {
      const prev = q.ins[l.from]!.find((m) => hot.has(m) || back.has(m));
      return prev && q.outs[l.from]!.length > 1 ? turns(prev) : false;
    }
    const at = outs[l.to]!.get(next[0]!)!,
      me = L.map((m) => outs[l.to]!.get(m)!);
    return at > (Math.min(...me) + Math.max(...me)) / 2;
  };
  for (const [k, b] of boxes) box(s, "marks", b, false);
  const mids: { l: Link; S: { u: number; v: number }[] }[] = [];
  for (const l of [...q.links].sort((a, b) => Number(hot.has(a)) - Number(hot.has(b)))) {
    const c0 = rank[l.from]!,
      c1 = rank[l.to]!,
      N = n(l),
      half = ((N - 1) * p) / 2,
      on = hot.has(l),
      nw = f.way && on ? Math.min(N, less(count(q, f.way.v))) : on ? N : back.has(l) ? Math.min(N, less(count(q, back.get(l)!))) : 0,
      S = [{ u: end(c0, l.from), v: outs[l.from]!.get(l)! }];
    for (let c = c0 + 1; c < c1; c++) {
      const m = items[c]!.find((x) => x.l === l)!;
      S.push({ u: U[c]!, v: m.at + off }, { u: U[c]! + along[c]!, v: m.at + off });
    }
    S.push({ u: U[c1]!, v: ins[l.to]!.get(l)! });
    mids.push({ l, S });
    const d = (j: number) =>
      run(
        T,
        S.map((q0, i) => ({
          u: q0.u - (i === S.length - 1 ? 5 + point(j, N, p, tile ? 6 : 11) : i === 0 && l.open ? -(j % 2) * 3.5 : 0),
          v: q0.v - half + j * p,
        })),
      ); // The ones that go on lie on the side they leave the next box by.
    const last = turns(l),
      low = nw < N && last,
      lit = (j: number) => (low ? j >= N - nw : j < nw);
    threads(
      s,
      "marks",
      "soft",
      ks(N)
        .filter((j) => !lit(j))
        .map(d)
        .join(""),
      thin,
      l.open,
    );
    threads(s, "finding", "strong", ks(N).filter(lit).map(d).join(""), thin * 1.12, l.open);
    s.line(on ? "finding" : "marks", head(T, S.at(-1)!.u - 2, S.at(-1)!.v, half, tile ? 6 : 11), "gx-run gx-s-ink");
  }
  if (!tile) {
    const taken: Box[] = [],
      heads = mids.map(({ l, S }): Box => {
        const u = S.at(-1)!.u,
          v = S.at(-1)!.v,
          w = (n(l) * p) / 2 + 5,
          a = T(u - 15, v - w),
          b = T(u, v + w);
        return { x: a.x, y: a.y, w: b.x - a.x, h: b.y - a.y };
      }),
      over = (b: Box) =>
        [...taken, ...boxes.values(), ...heads].reduce(
          (a, o) =>
            a +
            Math.max(0, Math.min(b.x + b.w + 5, o.x + o.w) - Math.max(b.x - 5, o.x)) *
              Math.max(0, Math.min(b.y + b.h + 1, o.y + o.h) - Math.max(b.y - 1, o.y)),
          0,
        );
    for (const { l, S } of [...mids].sort((a, b) => Number(hot.has(b.l)) - Number(hot.has(a.l)))) {
      const L = [{ text: bare(q, l.v), weight: hot.has(l) ? ("b" as const) : ("r" as const) }],
        sz = s.size(L),
        one = (t: number): Box => {
          const c = slot(T, S, t);
          return { x: c.x - sz.w / 2, y: c.y - sz.h / 2, w: sz.w, h: sz.h };
        },
        seen = ks(19)
          .map((i) => 0.5 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.04)
          .map(one)
          .map((b) => ({ b, o: over(b) })),
        clear = (seen.find((q) => !q.o) ?? [...seen].sort((a, b) => a.o - b.o)[0]!).b;
      taken.push(clear);
      patch(s, hot.has(l) || back.has(l) ? "finding" : "marks", { x: clear.x - 3, y: clear.y, w: clear.w + 6, h: clear.h - 1 });
      s.write(hot.has(l) || back.has(l) ? "finding" : "marks", L, clear.x + sz.w / 2, clear.y, "middle");
    }
  }
  for (const [c, I] of items.entries())
    for (const m of I)
      if (!m.l && !tile) {
        const b = boxes.get(m.k)!,
          L = rowsAt[c]!.get(m.k)!,
          h = s.size(L).h;
        s.write(dark(m.k) ? "finding>marks" : "groups>marks", L, b.x + b.w / 2, b.y + (b.h - h) / 2, "middle");
      }
  if (lines.length) {
    s.write("finding", sized([lines[0]!], big, z), 0, 0);
    const h = s.size(sized(rest, big, z)).h;
    s.write("finding", sized(rest, big, z), numW + 12, Math.max(0, (big * LEAD - h) / 2 + 2));
  }
  s.h = tile ? H : (stand ? Math.max(...[...boxes.values()].map((b) => b.y + b.h)) : hi + off) + 4;
  const marks = mids.map(({ l, S }): Mark => {
    const c = slot(T, S, 0.86);
    return { x: Math.max(0, Math.min(W, c.x)), y: Math.max(0, Math.min(s.h, c.y)), k: l.i, shade: hot.has(l) ? "strong" : "soft" };
  });
  if (f.way && !f.way.worked) {
    const b = boxes.get(f.way.via[0]!)!;
    marks.unshift({ x: b.x + b.w / 2, y: Math.max(0, b.y + 2), k: f.way.i, shade: "strong" });
  }
  answers(
    s,
    path,
    g,
    marks,
    marks.filter((m) => m.shade === "strong").map((m) => m.k),
  );
  if (!tile) notes(s, g, q);
}

/* ---------------- the form ---------------- */

const title12 = (list: string[]): string => list.find((t) => t.split(/\s+/).length <= 12) ?? list.at(-1)!;
const strongest = (q: Web, l: Link): boolean => q.ins[l.to]!.every((o) => Math.abs(o.v) <= Math.abs(l.v) + 1e-9);
/** The amounts that go into a box against those that leave it: a tenth of what a plant takes in reaches whatever eats it. */
const passed = (q: Web, k: number): number | null => {
  const a = sum(q.ins[k]!),
    b = sum(q.outs[k]!);
  return !q.coef && a > 0 && b > 0 && b <= a * 1.001 ? (100 * b) / a : null;
};

export const path: Form = {
  id: "path",
  offers: (t, m) => [...read(t, m), ...readForks(t, m)].map(({ set: q, says }) => ({ form: "path", table: t.id, parts: {}, set: q, says })),
  fromFile(o, told, m) {
    const t = m.tables.find((x) => x.id === o.table),
      k = t && readForks(t, m).find((x) => JSON.stringify(x.set) === JSON.stringify(o.set));
    if (k && t) return buildForks(path, k.found, told, t, m);
    const q = t && read(t, m).find((x) => JSON.stringify(x.set) === JSON.stringify(o.set));
    return q && t
      ? build(path, q.found, told, t, m)
      : { miss: "no arrows with numbers", ask: "What is the number on each arrow, and which two things does it join?" };
  },
  fromCopied(p, paper) {
    return copied(path, p, paper);
  },
  facts(g) {
    if (forked(g)) return factsForks(g);
    const q = web(g),
      out: Vouched[] = [],
      dp = q.dp,
      u = q.unit ? { unit: q.unit } : {},
      f = focus(g, q),
      first = <T extends Link>(L: T[]) =>
        [...L].sort((a, b) => Number(f.links.includes(b) || f.way === (b as Link)) - Number(f.links.includes(a) || f.way === (a as Link)));
    for (const w of first(q.ways)) {
      const n = wayName(q, w),
        via = viaSaid(q, w),
        ends = `between ${q.mid[w.from]} and ${q.mid[w.to]}`,
        s = shareOf(q, w),
        t = totalOf(q, w),
        d = q.links.find((l) => l.from === w.from && l.to === w.to);
      out.push({
        key: `way:${n}`,
        value: w.v,
        dp: w.worked ? Math.max(dp, 3) : dp,
        ...u,
        says: `indirect path way ${n} went goes via ${via} mediated`,
      });
      if (w.lo !== null) out.push({ key: `low:${n}`, value: w.lo, dp, ...u, says: `lowest from interval indirect through ${via}` });
      if (w.hi !== null) out.push({ key: `high:${n}`, value: w.hi, dp, ...u, says: `highest to interval indirect through ${via}` });
      if (s !== null)
        out.push(
          {
            key: `share:${n}`,
            value: s,
            dp: 0,
            unit: "%",
            says: `of the link effect ${ends} goes runs through ${via} explains explained accounts carried mediated share`,
          },
          { key: `rest:${n}`, value: 100 - s, dp: 0, unit: "%", says: `of the link effect ${ends} direct directly straight left rest other` },
        );
      if (t) out.push({ key: `total:${linkName(q, w)}`, value: t.v, dp, ...u, says: `total whole link effect in all ${ends} without ${via}` });
      void d;
    }
    for (const l of first(q.links)) {
      const n = linkName(q, l);
      out.push({ key: `est:${n}`, value: l.v, dp, ...u, says: `link ${n} direct directly ${l.v < 0 ? "less lower" : "more higher"}` });
      if (l.lo !== null) out.push({ key: `lo:${n}`, value: l.lo, dp, ...u, says: `lowest from interval direct ${n}` });
      if (l.hi !== null) out.push({ key: `hi:${n}`, value: l.hi, dp, ...u, says: `highest to interval direct ${n}` });
    }
    if (!q.coef) {
      q.names.forEach((name, k) => {
        const a = sum(q.ins[k]!),
          b = sum(q.outs[k]!),
          r = passed(q, k);
        if (q.ins[k]!.length > 1) out.push({ key: `in:${name}`, value: a, dp, ...u, says: `into ${name} in all takes gets receives total` });
        if (q.outs[k]!.length > 1) out.push({ key: `out:${name}`, value: b, dp, ...u, says: `out of from ${name} in all gives leaves total` });
        if (r !== null) out.push({ key: `on:${name}`, value: r, dp: 1, unit: "%", says: `share of what ${name} takes in passed on reaches` });
      });
      for (const l of first(q.links)) {
        const a = sum(q.ins[l.to]!),
          b = sum(q.outs[l.from]!);
        if (q.ins[l.to]!.length > 1 && a)
          out.push({
            key: `inShare:${linkName(q, l)}`,
            value: (100 * Math.abs(l.v)) / a,
            dp: 1,
            unit: "%",
            says: `share of ${q.names[l.to]} that comes from ${q.names[l.from]}`,
          });
        if (q.outs[l.from]!.length > 1 && b)
          out.push({
            key: `outShare:${linkName(q, l)}`,
            value: (100 * Math.abs(l.v)) / b,
            dp: 1,
            unit: "%",
            says: `share of ${q.names[l.from]} that goes to ${q.names[l.to]}`,
          });
      }
    }
    if (!q.coef) {
      const start = q.names.flatMap((_, k) => (q.ins[k]!.length ? [] : q.outs[k]!)),
        last = q.names.flatMap((_, k) => (q.outs[k]!.length ? [] : q.ins[k]!));
      out.push(
        { key: "start", value: sum(start), dp, ...u, says: "in all at the start bottom put in comes in total first" },
        { key: "end", value: sum(last), dp, ...u, says: "in all at the end reaches last ends leaves total" },
      );
    }
    const n = q.links.length,
      open = q.links.filter((l) => l.open).length;
    out.push({ key: "links", value: n, dp: 0, says: "links arrows paths in all" });
    if (q.coef && q.links.some((l) => l.p !== null || l.lo !== null))
      out.push(
        { key: "open", value: open, dp: 0, of: n, says: "links arrows paths that could be nothing not clear" },
        { key: "clear", value: n - open, dp: 0, of: n, says: "links arrows paths clear of nothing significant" },
      );
    out.push({
      key: "boxes",
      value: q.names.filter((_, k) => q.ins[k]!.length + q.outs[k]!.length > 0).length,
      dp: 0,
      says: `${g.r.names.rows ?? "things"} boxes named in all`,
    });
    if (set(g, "n", 0)) out.push({ key: "n", value: set(g, "n", 0), dp: 0, says: `${set(g, "who", "people")} in all took part` });
    return out.filter((v, i) => out.findIndex((x) => x.key === v.key) === i);
  },
  draw(s, g) {
    if (forked(g)) return drawForks(s, g, path);
    const q = web(g),
      w = arched(q);
    if (!q.links.length) {
      s.write("groups", [{ text: "No arrow has a number." }], 0, 4);
      s.h = 60;
      answers(s, path, g, [], []);
    } else if (w) arch(s, g, q, w);
    else layered(s, g, q);
  },
  tile(s, g) {
    s.h = s.tall ?? s.w * 0.75;
    if (forked(g)) return drawForks(s, g, path, true);
    const q = web(g),
      w = arched(q);
    if (!q.links.length) {
      answers(s, path, g, [], []);
      return;
    }
    if (w) arch(s, g, q, w, true);
    else layered(s, g, q, true);
  },
  count(g, brief) {
    if (forked(g)) return countForks(g, brief);
    const q = web(g),
      f = focus(g, q),
      n = set(g, "n", 0),
      who = set(g, "who", "people"),
      first = n ? `${number(n)} ${who}. ` : "";
    if (!q.coef) {
      const t = threadSaid(q);
      return brief
        ? `One thread is ${t}.`
        : trail(q, f).size
          ? `One thread is ${t}. The bold ones end in ${q.mid[f.links[0]!.to]}.`
          : `One thread is ${t}, on its way from one box to the next.`;
    }
    if (q.own)
      return f.way
        ? brief
          ? "Bold threads run all the way through."
          : `${first}Bold threads run all the way from ${q.mid[f.way.from]} to ${q.mid[f.way.to]}. The more there are, the stronger that way is.`
        : `${first}Each arrow has its own number, in its own units.`;
    return f.way
      ? brief
        ? "Bold threads run all the way through."
        : `${first}The more threads, the stronger the link. The bold ones run all the way through.`
      : brief
        ? "More threads, stronger link."
        : `${first}The more threads an arrow has, the stronger the link.`;
  },
  speak(g) {
    if (forked(g)) return speakForks(g);
    const q = web(g),
      f = focus(g, q),
      w = f.way,
      t = w && totalOf(q, w),
      sure = set(g, "sure", 0),
      said = (l: Link) => {
        const r = rangeOf(q, l);
        return `${amount(q, l.v)}${r ? `, ${r}${sure && l === (w ?? f.links[0]) ? `, ${sure}% sure` : ""}` : ""}${l.open ? ", which could be nothing" : ""}`;
      },
      ways = [...(w ? [w] : []), ...q.ways.filter((x) => x !== w)],
      L = [...f.links, ...q.links.filter((l) => !f.links.includes(l))];
    return [
      ...ways.map((x) => `${wayName(q, x)}: ${said(x)}.`),
      ...(t ? [`${linkName(q, w!)} in all: ${amount(q, t.v)}.`] : []),
      `${L.slice(0, 12)
        .map((l) => `${linkName(q, l)} ${said(l)}`)
        .join("; ")}${L.length > 12 ? `; and ${L.length - 12} more` : ""}.`,
      ...(f.box !== undefined && f.links.length > 1
        ? [`${amount(q, sum(f.links))} ${f.links[0]!.to === f.box ? "into" : "out of"} ${q.mid[f.box]} in all.`]
        : []),
    ].join(" ");
  },
  table(g) {
    if (forked(g)) return tableForks(g);
    const q = web(g),
      ranged = [...q.links, ...q.ways, ...q.totals].some((l) => l.lo !== null),
      tested = q.coef && (ranged || q.links.some((l) => l.p !== null)),
      f = focus(g, q),
      row = (name: string, l: Link): string[] => [
        name,
        amount(q, l.v),
        ...(ranged ? [rangeOf(q, l)] : []),
        ...(tested ? [l.lo === null && l.p === null ? "" : l.open ? "Yes" : "No"] : []),
      ],
      pad = (r: string[]) => [...r, ...Array(Math.max(0, 2 + Number(ranged) + Number(tested) - r.length)).fill("")];
    return {
      heads: ["Arrow", g.name("est") || "Number", ...(ranged ? ["Range it could be"] : []), ...(tested ? ["Could be nothing"] : [])],
      rows: [
        ...q.links.map((l) => row(linkName(q, l), l)),
        ...q.ways.map((w) => row(wayName(q, w), w)),
        ...q.ways.flatMap((w, i) => {
          const t = totalOf(q, w);
          return t && q.ways.findIndex((x) => x.from === w.from && x.to === w.to) === i ? [pad([`${linkName(q, w)}, in all`, amount(q, t.v)])] : [];
        }),
        ...(f.box !== undefined && f.links.length > 1
          ? [pad([`${f.links[0]!.to === f.box ? "Into" : "Out of"} ${q.mid[f.box]}, in all`, amount(q, sum(f.links))])]
          : []),
      ],
    };
  },
  press(g, k) {
    if (forked(g)) return pressForks(g, k);
    const q = web(g),
      f = focus(g, q),
      w = q.ways.find((x) => x.i === k && !x.worked),
      l = w ?? q.links.find((x) => x.i === k);
    if (!l) return { title: cap(g.r.names.row ?? "arrow"), rows: [{ text: "No number" }] };
    const r = rangeOf(q, l),
      sure = set(g, "sure", 0),
      t = w && totalOf(q, w),
      said = g.col("words") ? (g.col("words")!.levels ?? [])[g.col("words")!.v?.[k] ?? -1] : undefined;
    return {
      title: w ? `Through ${viaSaid(q, w)}` : linkName(q, l),
      rows: [
        {
          shade: (w === f.way && w) || f.links.includes(l) ? "strong" : "soft",
          text: `${q.coef ? "Strength " : ""}${amount(q, l.v)}${t ? ` of ${amount(q, t.v)} in all` : ""}`,
        },
        ...(r ? [{ text: `It could be ${r}${sure ? `, ${sure}% sure` : ""}` }] : []),
        ...(l.open ? [{ text: "It could be nothing" }] : []),
        ...(q.coef && !w
          ? [{ text: l.v < 0 ? `More ${q.mid[l.from]} goes with less ${q.mid[l.to]}` : `More ${q.mid[l.from]} goes with more ${q.mid[l.to]}` }]
          : []),
        ...(said ? [{ text: said }] : []),
      ],
    };
  },
  own(g) {
    if (forked(g)) return ownForks(g);
    const q = web(g),
      f = focus(g, q),
      w = f.way,
      l = f.links[0];
    if (w) {
      const X = q.names[w.from]!,
        x = q.mid[w.from]!,
        y = q.mid[w.to]!,
        m = viaSaid(q, w),
        M = q.names[w.via[0]!]!,
        s = shareOf(q, w);
      if (w.open)
        return title12([`${M} may not link ${x} to ${y} at all`, `The way through ${m} could be nothing`, "The way through could be nothing"]);
      if (s !== null && s > 50.5)
        return title12([
          `Most of the link from ${x} to ${y} runs through ${m}`,
          `Most of the link with ${y} runs through ${m}`,
          `Most of the link runs through ${m}`,
          "Most of the link runs through the box between",
        ]);
      return title12([
        `${X} and ${y} are linked through ${m}, at ${amount(q, w.v)}`,
        `The link through ${m} is ${amount(q, w.v)}`,
        `The way through is ${amount(q, w.v)}`,
      ]);
    }
    if (!l) return "No arrow has a number yet";
    const a = q.names[l.from]!,
      b = q.mid[l.to]!;
    if (!q.coef) {
      if (f.box !== undefined && f.links.length > 1)
        return title12([`${amount(q, sum(f.links))} goes ${f.links[0]!.to === f.box ? "into" : "out of"} ${q.mid[f.box]}`]);
      return title12([
        `${amount(q, l.v)} goes from ${q.mid[l.from]} to ${b}`,
        `The arrow to ${b} carries ${amount(q, l.v)}`,
        `The largest arrow carries ${amount(q, l.v)}`,
      ]);
    }
    if (l.open) return title12([`${a} may have no link with ${b}`, "This link could be nothing"]);
    return strongest(q, l) && q.ins[l.to]!.length > 1
      ? title12([
          `${a} has the strongest link with ${b}, at ${amount(q, l.v)}`,
          `The strongest link with ${b} is ${amount(q, l.v)}`,
          `The strongest link is ${amount(q, l.v)}`,
        ])
      : title12([
          `${a} goes with ${l.v < 0 ? "less" : "more"} ${b}, at ${amount(q, l.v)}`,
          `The link with ${b} is ${amount(q, l.v)}`,
          `The link is ${amount(q, l.v)}`,
        ]);
  },
  means(g, a): Fault[] {
    if (forked(g)) return meansForks(g, a.title ?? titleOf(g));
    const q = web(g),
      f = focus(g, q),
      w = f.way,
      t = a.title ?? titleOf(g);
    if (q.links.length < 2)
      return [
        { rule: "M7", what: "fewer than two arrows have a number", ask: "What is the number on each arrow, and which two things does it join?" },
      ];
    if (w) {
      const s = shareOf(q, w),
        via = viaSaid(q, w),
        through = /\b(?:through|via|because|explain\w*|mediat\w*|by way of|carr(?:y|ies|ied)|accounts?|works?)\b/i.test(t),
        none = /\b(?:not|no|n't|never|nothing|may|might|could|isn't|doesn't|didn't)\b|n['\u2019]t\b/i.test(t);
      const than = /^(.*?)\b(more|bigger|larger|stronger|less|smaller|weaker)\b(.*?)\bthan\b(.*)$/i.exec(t);
      if (than) {
        const near = (part: string) =>
            q.ways.filter((x) => x.from === w.from && x.to === w.to && x.via.some((k) => speaks(q.names, part).includes(k))),
          A = near(`${than[1]} ${than[3]}`),
          B = near(than[4]!);
        if (A.length === 1 && B.length === 1 && A[0] !== B[0]) {
          const gap = Math.abs(A[0]!.v) - Math.abs(B[0]!.v);
          if (/^(?:less|small|weak)/i.test(than[2]!) ? gap >= 0 : gap <= 0)
            return [{ rule: "M11", what: `the title sets ${viaSaid(q, A[0]!)} against ${viaSaid(q, B[0]!)} the wrong way round` }];
        }
      }
      if (w.open && through && !none)
        return [
          {
            rule: "M11",
            what: `the title says it goes through ${via}, and that could be nothing`,
            ask: `Is the way through ${via} clear of nothing?`,
          },
        ];
      if (
        !w.open &&
        w.lo !== null &&
        /\b(?:does(?:n['\u2019]t| not)|did(?:n['\u2019]t| not)|no|not) (?:explain|mediate|carry|account|go through|run through)/i.test(t)
      )
        return [{ rule: "M11", what: `the title says it doesn't go through ${via}, and its range is clear of nothing` }];
      if (/\b(?:most|mostly|mainly|largely|chiefly|majority)\b/i.test(t) && s !== null && s <= 50 && !DIRECT.test(t))
        return [{ rule: "M11", what: `the title says most of it goes through ${via}, and ${number(s)}% does` }];
      if (/\b(?:little|hardly|small part|minority|few)\b(?! (?:is |was )?(?:left|else|direct))/i.test(t) && through && s !== null && s > 50)
        return [{ rule: "M11", what: `the title says little of it goes through ${via}, and ${number(s)}% does` }];
      if (
        /\b(?:all|entirely|wholly|completely|fully) (?:of |through |by |explain)/i.test(t) &&
        s !== null &&
        s < 95 &&
        !q.links.some((l) => l.from === w.from && l.to === w.to && l.open)
      )
        return [{ rule: "M11", what: `the title says all of it goes through ${via}, and ${number(s)}% does` }];
      return [];
    }
    const l = f.links.length === 1 ? f.links[0]! : undefined;
    if (!l || !q.coef) {
      if (
        l &&
        /\b(?:most|largest|biggest|main)\b/i.test(t) &&
        ![q.ins[l.to]!, q.outs[l.from]!].some((L) => L.length > 1 && L.every((o) => Math.abs(o.v) <= Math.abs(l.v)))
      )
        return [{ rule: "M11", what: `the title calls ${linkName(q, l)} the largest and it isn't` }];
      return [];
    }
    const no = /\b(?:no|not|nothing|didn['\u2019]t|doesn['\u2019]t|wasn['\u2019]t|isn['\u2019]t|unclear|might|may|could)\b/i.test(t);
    if (l.open && !no) return [{ rule: "M11", what: `the title says ${linkName(q, l)} is a link and it could be nothing` }];
    if (
      /\b(?:strongest|most|biggest|largest|main)\b/i.test(t) &&
      !strongest(q, l) &&
      Math.max(...q.links.map((x) => Math.abs(x.v))) > Math.abs(l.v) + 1e-9
    )
      return [{ rule: "M11", what: `the title calls ${linkName(q, l)} the strongest and it isn't` }];
    return [];
  },
};
