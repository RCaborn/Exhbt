import { tickSize } from "@/components/graphs/draw/plane";
import { number } from "@/components/graphs/draw/text";
import { written } from "../../written";
import { answers, cap, fine, finish, footAxis, groups, list, low, made, namesIn, r1, scale, set, LEAD, titleOf } from "../kit";
import { spread } from "../curve/shared";
import {
  big,
  count,
  footSteps,
  isDark,
  nouns,
  nounsOf,
  poly,
  runsOf,
  stepText,
  widesOf,
  wrongWay,
  type Kin,
  type P,
  type Run,
  type Wide,
  spoken,
} from "./shared";
import type { Form, Graph, Material, Scene, Table, Vouched } from "../types";

/**
 * What a whole was made of as time passed: one upright stroke for each step, from nothing to all of it, cut into its parts. The parts the finding is about stand together
 * at the foot, so that how high they reach is their share. Where the write-up adds some of the parts together under a name of its own, "the clay minerals", so does the picture.
 */

type Sum = { name: string; of: string[] };
type Shares = { w: Wide; all: number[]; pct: (k: number, j: number) => number; sums: Sum[]; direct: boolean; cut: string[] };
/** Every share the write-up gives, in its sentences and in its tables' own cells. */
const pctIn = (m: Material): { v: number; dp: number }[] => [
  ...written(m.text).filter((q) => q.unit === "%"),
  ...m.tables.flatMap((t) =>
    (t.from.kind === "doc-table" ? t.cols.filter((c) => c.unit === "%" && !c.made && c.num) : []).flatMap((c) =>
      [...c.num!].filter((v) => !Number.isNaN(v)).map((v) => ({ v, dp: c.dp })),
    ),
  ),
];
const agrees = (v: number, q: { v: number; dp: number }): boolean => Math.abs(v - q.v) <= 0.5 * 10 ** -q.dp + 1e-6;
function sharesOf(t: Table, m: Material): Shares | null {
  if (t.from.kind === "doc-table") return null;
  for (const w of widesOf(t)) {
    const q = sharesIn(w, m);
    if (q) return q;
  }
  return null;
}
function sharesIn(w0: Wide, m: Material): Shares | null {
  const { w, cut } = whole(w0);
  if (w.steps.length < 5 || w.steps.length > 160 || w.whos.length < 3 || w.whos.length > 12) return null;
  if (w.Y.some((r) => r.some((v) => v !== null && v < 0))) return null;
  const all = w.steps.map((_, j) => w.Y.reduce((n, r) => n + (r[j] ?? 0), 0));
  if (all.some((v) => !(v > 0))) return null;
  const direct = all.every((v) => Math.abs(v - 100) <= 1.6),
    pct = (k: number, j: number) => (100 * (w.Y[k]![j] ?? 0)) / all[j]!;
  // Amounts are only cut up as a whole where the write-up did it, and where its own shares come back.
  if (!direct) {
    // Where the parts make up 100 an empty cell can only be nothing. Among amounts nobody knows what it was.
    if (w.Y.flat().includes(null)) return null;
    if (!m.sentences.some((q) => /\b(?:shares?|per ?cent(?:age)?s?|proportions?|mix|make-?up|composition)\b|\d\s?%/i.test(q.text))) return null;
    const P = pctIn(m),
      at = [0, w.steps.length - 1],
      hit = w.whos.filter(
        (_, k) =>
          at.filter((j) => P.some((q) => q.v > 0 && agrees(pct(k, j), q))).length === 2 ||
          at.some((j) => pct(k, j) >= 5 && P.some((q) => q.dp > 0 && agrees(pct(k, j), q))),
      );
    if (hit.length < Math.min(3, w.whos.length - 1)) return null;
  }
  return { w, all, pct, sums: sumsOf(w, pct, m), direct, cut };
}
/** A part with amounts before a step and after it, and none there, wasn't counted: what is left isn't the whole, and that step goes. A part that hadn't begun, or was over, is nothing. */
function whole(w: Wide): { w: Wide; cut: string[] } {
  const full = (j: number) => Math.abs(w.Y.reduce((n, r) => n + (r[j] ?? 0), 0) - 100) <= 1.6,
    out = w.steps.map(
      (_, j) => !full(j) && w.Y.some((r) => r[j] === null && r.slice(0, j).some((v) => v !== null) && r.slice(j + 1).some((v) => v !== null)),
    );
  if (!out.includes(true)) return { w, cut: [] };
  return {
    w: { ...w, steps: w.steps.filter((_, j) => !out[j]), Y: w.Y.map((r) => r.filter((_, j) => !out[j])) },
    cut: w.steps.filter((_, j) => out[j]).map((s) => s.text),
  };
}
const VERB = "(?:fell|dropped|declined|shrank|went|rose|grew|climbed|increased|decreased|moved|slipped|came down|went down|went up)";
/** Names the write-up gives to several parts added together: the one set of them whose shares at the start and at the end are the two it gives, and at any step it names besides. */
function sumsOf(w: Wide, pct: (k: number, j: number) => number, m: Material): Sum[] {
  const out: Sum[] = [],
    n = w.whos.length,
    end = w.steps.length - 1,
    re = new RegExp(
      `(?:^|[.,;]\\s|\\band\\s|\\bthat\\s)(?:the\\s|all\\s)?([A-Za-z][A-Za-z -]{2,32}?)\\s(?:together\\s|combined\\s)?${VERB}\\s(?:\\w+\\s){0,2}?from\\s(\\d[\\d.]*)\\s?(?:%|per cent)[^.%]{0,60}?\\bto\\s(\\d[\\d.]*)\\s?(?:%|per cent)`,
      "gi",
    );
  for (const q of m.sentences)
    for (const h of q.text.matchAll(re)) {
      const name = h[1]!.trim().replace(/^(?:the share of|share of)\s/i, ""),
        a = { v: Number(h[2]), dp: (h[2]!.split(".")[1] ?? "").length },
        b = { v: Number(h[3]), dp: (h[3]!.split(".")[1] ?? "").length };
      if (w.whos.some((x) => x.toLowerCase() === name.toLowerCase()) || out.some((s) => s.name.toLowerCase() === name.toLowerCase())) continue;
      let fits: number[][] = [];
      for (let bits = 1; bits < 2 ** n - 1; bits++) {
        const on = w.whos.flatMap((_, k) => (bits & (1 << k) ? [k] : []));
        if (on.length < 2) continue;
        const at = (j: number) => on.reduce((s, k) => s + pct(k, j), 0);
        if (agrees(at(0), a) && agrees(at(end), b)) fits.push(on);
      }
      if (fits.length > 1) {
        // "(it was 73% in 2000)", in a sentence that says the name's own first word.
        const word = name.split(" ")[0]!.toLowerCase(),
          more = m.sentences
            .filter((s) => s.text.toLowerCase().includes(word))
            .flatMap((s) =>
              [...s.text.matchAll(/(\d[\d.]*)\s?%\s(?:in|by)\s([\w/\u2013-]+)/g)].flatMap((x) => {
                const j = w.steps.findIndex((p) => p.text === x[2]);
                return j > 0 && j < end ? [{ v: Number(x[1]), dp: (x[1]!.split(".")[1] ?? "").length, j }] : [];
              }),
            ),
          held = fits.filter((on) =>
            more.some((x) =>
              agrees(
                on.reduce((s, k) => s + pct(k, x.j), 0),
                x,
              ),
            ),
          );
        if (held.length) fits = held;
      }
      if (fits.length > 1) {
        // The set whose parts one sentence names, and no others.
        const told = fits.filter((on) =>
          m.sentences.some((s) => w.whos.every((x, k) => new RegExp(`\\b${x.replace(/[^\w ]/g, "\\$&")}\\b`, "i").test(s.text) === on.includes(k))),
        );
        if (told.length) fits = told;
      }
      if (fits.length === 1) out.push({ name: cap(name), of: fits[0]!.map((k) => w.whos[k]!) });
    }
  return out;
}

/* ---------------- asking the graph ---------------- */

type View = { xs: number[]; R: Run[]; total: Map<number, number>; share: (r: Run, x: number) => number; hot: Run[]; name: string; one: boolean };
const VIEWS = new WeakMap<Graph, View>();
function viewOf(g: Graph): View {
  const had = VIEWS.get(g);
  if (had) return had;
  const R = runsOf(g),
    xs = [...new Set(R.flatMap((r) => r.pts.map((p) => p.x)))].sort((a, b) => a - b),
    total = new Map(xs.map((x) => [x, R.reduce((n, r) => n + (r.pts.find((p) => p.x === x)?.y ?? 0), 0)])),
    at = new Map(R.map((r) => [r.name, new Map(r.pts.map((p) => [p.x, p.y]))])),
    share = (r: Run, x: number) => (total.get(x) ? (100 * (at.get(r.name)!.get(x) ?? 0)) / total.get(x)! : 0),
    sum = set<string[]>(g, "sum", []),
    names = R.map((r) => r.name),
    first = spoken(names, titleOf(g)),
    said = first.length ? first : namesIn(names, titleOf(g)),
    own = together(R, share, xs, said.length ? said : R.filter((r) => isDark(g, r.name)).map((r) => r.name)),
    hot = sum.length ? R.filter((r) => sum.includes(r.name)) : own,
    v = { xs, R, total, share, hot, name: sum.length ? set(g, "sumName", "") : list(hot.map((r) => r.name)), one: hot.length > 0 };
  VIEWS.set(g, v);
  return v;
}
/** The parts a title speaks of that went the same way as the first of them. "Rail took over from road" is two that crossed, and added up they'd say nothing. */
function together(R: Run[], share: (r: Run, x: number) => number, xs: number[], names: string[]): Run[] {
  const on = names.flatMap((n) => R.filter((r) => r.name === n)),
    way = (r: Run) => {
      const d = share(r, xs.at(-1)!) - share(r, xs[0]!);
      return Math.abs(d) < 1 ? 0 : Math.sign(d);
    };
  return on.filter((r) => way(r) === way(on[0]!));
}
const hotAt = (v: View, x: number): number => v.hot.reduce((n, r) => n + v.share(r, x), 0);
/** From the foot up: the finding's parts, the largest first, then those that grew the most and last those that shrank. */
function stacked(v: View): Run[] {
  const [a, b] = [v.xs[0]!, v.xs.at(-1)!],
    grew = (r: Run) => v.share(r, b) - v.share(r, a),
    size = (r: Run) => v.share(r, a) + v.share(r, b);
  return [...v.hot].sort((p, q) => size(q) - size(p)).concat(v.R.filter((r) => !v.hot.includes(r)).sort((p, q) => grew(q) - grew(p)));
}
const pc = (v: number, small = false): string => `${number(v, small && v < 0.95 && v > 0 ? 1 : 0)}%`;

export const parts: Kin = {
  offers(t, m) {
    const q = sharesOf(t, m);
    if (!q) return [];
    const s = q.sums[0],
      span = `${q.w.steps[0]!.text} to ${q.w.steps.at(-1)!.text}`;
    return [
      {
        form: "family",
        table: t.id,
        parts: {},
        set: { kind: "parts" },
        says:
          s && s.of.length < 5
            ? `each one's share of the whole, ${span}, with ${low(s.name)} added up`
            : `each one's share of the whole, step by step, ${span}`,
      },
    ];
  },
  made(f, o, told, m) {
    const t = m.tables.find((q) => q.id === o.table)!,
      q = sharesOf(t, m);
    if (!q) return { miss: "no shares to draw" };
    const w = q.w,
      // A sum is drawn where the title says its name: "the clay minerals".
      sum = q.sums.find((s) =>
        s.name
          .toLowerCase()
          .split(" ")
          .every((x) => told.title.toLowerCase().includes(x.replace(/s$/, ""))),
      ),
      cells = w.whos.flatMap((n, k) => w.Y[k]!.flatMap((v, j) => (v === null ? [] : [{ n, j, v }]))),
      [one, many] = nounsOf(told, w.who),
      dp = Math.min(3, w.dp),
      unit = w.unit ?? unitOver(t);
    return finish(
      f,
      {
        t,
        data: {
          rows: cells.length,
          cols: [
            groups(
              "name",
              cells.map((c) => c.n),
              w.whos,
            ),
            groups(
              "when",
              cells.map((c) => w.steps[c.j]!.text),
              w.steps.map((s) => s.text),
            ),
            made(
              "x",
              cells.map((c) => w.steps[c.j]!.v),
            ),
            made(
              "y",
              cells.map((c) => c.v),
              dp,
              q.direct ? "%" : unit,
            ),
          ],
        },
        names: { name: cap(one), x: cap(w.step || "Year"), y: q.direct ? "Share" : "Amount", when: cap(w.step || "Year"), row: one, rows: many },
        set: { kind: "parts", ...(sum ? { sum: sum.of, sumName: sum.name } : {}) },
        y: ["y"],
        notes: [
          ...(q.direct ? [] : [`Each share is the amount divided by everything in that ${low(w.step || "year")}.`]),
          ...(q.cut.length ? [`${list(q.cut)} ${q.cut.length === 1 ? "is" : "are"} left out, because not every ${one} was counted then.`] : []),
        ],
      },
      sum ? { ...told, strong: [] } : told,
      m.wrote ?? m.text,
    );
  },
  facts(g) {
    const v = viewOf(g),
      out: Vouched[] = [];
    if (!v.xs.length) return out;
    const [a, b] = [v.xs[0]!, v.xs.at(-1)!],
      put = (key: string, value: number, says: string, unit?: string, dp = 1) => out.push({ key, value, dp, says, ...(unit ? { unit } : {}) }),
      name = v.name || "",
      many = v.hot.length > 1 || set<string[]>(g, "sum", []).length > 0,
      rest = [...v.hot, ...v.R.filter((r) => !v.hot.includes(r))];
    if (many) {
      put(`sum:${a}`, hotAt(v, a), `${name} share started from in ${stepText(g, a)}`, "%");
      put(`sum:${b}`, hotAt(v, b), `${name} share ended to in ${stepText(g, b)}`, "%");
      put("fell", Math.abs(hotAt(v, b) - hotAt(v, a)), `${name} change in share points percentage points`, "points");
    }
    for (const r of rest) {
      put(`share:${r.name}:${a}`, v.share(r, a), `${r.name} share started from in ${stepText(g, a)}`, "%");
      put(`share:${r.name}:${b}`, v.share(r, b), `${r.name} share ended to in ${stepText(g, b)}`, "%");
    }
    if (many) for (const x of v.xs.slice(1, -1)) put(`sum:${x}`, hotAt(v, x), `${name} share in ${stepText(g, x)}`, "%");
    for (const r of rest) for (const x of v.xs.slice(1, -1)) put(`share:${r.name}:${x}`, v.share(r, x), `${r.name} share in ${stepText(g, x)}`, "%");
    put("n", v.R.length, `${nouns(g)[1]} in all`, undefined, 0);
    put("steps", v.xs.length, `${low(g.name("when"))}s in all`, undefined, 0);
    return out;
  },
  draw(f, s, g) {
    const v = viewOf(g),
      z = s.tag,
      B = s.phone ? 21 : 25;
    if (!v.xs.length) {
      s.h = 60;
      return;
    }
    const order = stacked(v),
      [a, b] = [v.xs[0]!, v.xs.at(-1)!],
      small = order.some((r) => v.share(r, b) < 1 && v.share(r, b) > 0),
      endText = (r: Run) => `${r.name} ${pc(v.share(r, b), small && !s.phone)}`,
      nameW = Math.max(...order.map((r) => s.m(endText(r), z, "b"))),
      bigW = v.hot.length ? s.m(pc(hotAt(v, a)), B, "f") : 0,
      left = v.hot.length ? bigW + 18 : s.m("100%", tickSize(s), "r") + 12,
      endW = v.hot.length > 1 ? s.m(pc(hotAt(v, b)), B, "f") + 18 : 0,
      // Only the dark names have the large share beside them, so the longest pale one needn't leave room for it.
      hotW = v.hot.length ? Math.max(...v.hot.map((r) => s.m(endText(r), z, "b"))) + endW : 0,
      right = s.w - Math.max(nameW, hotW) - (s.phone ? 18 : 30),
      top = 12,
      foot = top + (s.phone ? 300 : 350),
      gap = (right - left) / Math.max(1, v.xs.at(-1)! - v.xs[0]!) || 1,
      // Thin enough for the page to show between: a stroke is a third of its step at most, so that a long run never closes up into a block.
      wide = Math.max(0.9, Math.min(s.phone ? 1.6 : 2.2, gap / 3)),
      x = scale(a, b === a ? a + 1 : b, left + wide / 2, right - wide / 2),
      y = scale(0, 100, foot, top),
      d = new Map(order.map((r) => [r.name, ""])),
      tops: P[] = [],
      mids = new Map<string, number>(),
      marks: { x: number; y: number; k: number; shade: "strong" | "soft" }[] = [];
    for (const q of v.xs) {
      let on = 0;
      for (const r of order) {
        const p = v.share(r, q),
          hot = v.hot.includes(r);
        if (p > 0) {
          const [y0, y1] = [y(on), y(on + p)],
            // A hair of the page shows between two parts, so that each is seen to end.
            cut = Math.min(1.3, (y0 - y1) * 0.25);
          d.set(r.name, `${d.get(r.name)}M${r1(x(q))} ${r1(y0 - cut)}V${r1(y1 + cut)}`);
          const i = r.pts.find((t) => t.x === q)?.i;
          if (i !== undefined) marks.push({ x: x(q), y: (y0 + y1) / 2, k: i, shade: hot ? "strong" : "soft" });
        }
        if (q === b) mids.set(r.name, y(on + p / 2));
        on += p;
        if (v.hot.length && r === order[v.hot.length - 1]) tops.push([x(q), y(on)]);
      }
    }
    for (const r of order) fine(s, v.hot.includes(r) ? "finding" : "marks", v.hot.includes(r) ? "strong" : "soft", d.get(r.name)!, wide);
    s.room.hold({ x: left, y: top, w: right - left, h: foot - top }, "mark");
    if (tops.length > 1) s.line("finding", poly(tops), "gx-run gx-s-ink");
    // What stands at the end of each stroke is named beside it, in the order it stands in.
    const step = z * (s.phone ? 1.2 : 1.3),
      at = spread(
        order.map((r) => mids.get(r.name) ?? foot),
        order.map(() => step),
        top + step / 2,
        foot - step / 2 + 4,
      ),
      nx = right + (s.phone ? 15 : 26);
    order.forEach((r, k) => {
      const hot = v.hot.includes(r),
        m = mids.get(r.name)!;
      s.line(hot ? "finding>marks" : "groups>marks", `M${r1(right + 4)} ${r1(m)}L${r1(nx - 5)} ${r1(at[k]!)}`, "gx-lead");
      s.write(hot ? "finding" : "groups", [{ text: endText(r), row: true, ...(hot ? { weight: "b" as const } : {}) }], nx, at[k]! - z * 0.62);
    });
    if (v.hot.length) {
      const [p, q] = [hotAt(v, a), hotAt(v, b)],
        br = left - 8;
      s.line("finding", `M${r1(br + 4)} ${r1(y(p) + 1)}H${r1(br)}V${r1(foot - 1)}H${r1(br + 4)}`, "gx-s-ink gx-hair");
      s.write("finding", [big(s, pc(p))], br - 6, (y(p) + foot) / 2 - (B * LEAD) / 2, "end");
      if (v.hot.length > 1) {
        // The names of the ones added up stand inside the end's own bracket, and what they come to outside it.
        const bx = nx + Math.max(...v.hot.map((r) => s.m(endText(r), z, "b"))) + 10,
          Y = v.hot.map((r) => at[order.indexOf(r)]!),
          over = Math.max(top, ...order.flatMap((r, k) => (v.hot.includes(r) ? [] : [at[k]! + z * 0.7]))),
          y0 = Math.max(over, Math.min(y(q), Math.min(...Y) - z * 0.6)),
          mid = (y0 + foot) / 2;
        s.line("finding", `M${r1(bx - 4)} ${r1(y0)}H${r1(bx)}V${r1(foot - 1)}H${r1(bx - 4)}`, "gx-s-ink gx-hair");
        s.write("finding", [big(s, pc(q))], bx + 7, mid - (B * LEAD) / 2);
      }
    } else
      for (const q of [0, 50, 100])
        s.write("ground", [{ text: `${q}%`, size: tickSize(s), tone: "muted", tick: true }], left - 8, y(q) - tickSize(s) * 0.62, "end");
    s.h = footAxis(s, x, footSteps(g, s, v.xs, right - left, tickSize(s)), foot, left, right, "");
    answers(
      s,
      f,
      g,
      marks,
      v.hot.flatMap((r) => r.pts.map((p) => p.i)),
    );
  },
  tile(s, g) {
    const v = viewOf(g),
      H = s.tall ?? 180;
    s.h = H;
    if (!v.xs.length) return null;
    const order = stacked(v),
      by = Math.ceil(v.xs.length / 30),
      xs = v.xs.filter((_, i) => i % by === 0 || i === v.xs.length - 1),
      x = scale(0, Math.max(1, xs.length - 1), 8, s.w - 8),
      y = scale(0, 100, H - 6, 6),
      d = { strong: "", soft: "" };
    xs.forEach((q, i) => {
      let on = 0;
      for (const r of order) {
        const p = v.share(r, q);
        if (p > 1.2) d[v.hot.includes(r) ? "strong" : "soft"] += `M${r1(x(i))} ${r1(y(on) - 0.7)}V${r1(y(on + p) + 0.7)}`;
        on += p;
      }
    });
    const wide = Math.min(2.4, (s.w - 16) / xs.length / 3);
    fine(s, "marks", "soft", d.soft, wide);
    fine(s, "finding", "strong", d.strong, wide);
    return [(q) => x(xs.indexOf(q)), () => y(50)];
  },
  count(g, short) {
    const v = viewOf(g),
      by = low(g.name("when")),
      sum = set<string[]>(g, "sum", []);
    return short
      ? `One stroke a ${by}, cut into ${partOf(g)}.`
      : `One stroke for each of ${count(v.xs.length, by)}, cut into ${partOf(g)}.${sum.length && sum.length < 5 ? ` ${v.name} are ${low(list(sum))}.` : ""}`;
  },
  speak(g) {
    const v = viewOf(g),
      [a, b] = [v.xs[0]!, v.xs.at(-1)!];
    const on = v.hot.length
      ? `${v.name} went from ${pc(hotAt(v, a))} of the whole in ${stepText(g, a)} to ${pc(hotAt(v, b))} in ${stepText(g, b)}. `
      : "";
    return `${count(v.R.length, ...nouns(g))} as shares of a whole over ${count(v.xs.length, low(g.name("when")))}. ${on}In ${stepText(g, b)}: ${list(stacked(v).map((r) => `${r.name} ${pc(v.share(r, b), true)}`))}.`;
  },
  table(g) {
    const v = viewOf(g),
      R = stacked(v);
    return {
      heads: [g.name("when"), ...(v.hot.length > 1 ? [v.name] : []), ...R.map((r) => r.name)],
      rows: v.xs.map((x) => [stepText(g, x), ...(v.hot.length > 1 ? [pc(hotAt(v, x))] : []), ...R.map((r) => pc(v.share(r, x), true))]),
    };
  },
  press(g, k) {
    const v = viewOf(g),
      r = v.R.find((q) => q.pts.some((p) => p.i === k)),
      p = r?.pts.find((q) => q.i === k),
      c = g.col("y");
    if (!r || !p) return { title: "", rows: [] };
    return {
      title: `${r.name}, ${stepText(g, p.x)}`,
      rows: [
        { text: `${number(v.share(r, p.x), 1)}% of the whole` },
        ...(c?.unit === "%"
          ? []
          : [{ text: `${number(p.y, c?.dp ?? 0)}${c?.unit ? ` ${c.unit}` : ""} of ${number(v.total.get(p.x)!, c?.dp ?? 0)}` }]),
        ...(v.hot.length > 1 && v.hot.includes(r) ? [{ shade: "strong" as const, text: `${v.name}: ${pc(hotAt(v, p.x))}` }] : []),
      ],
    };
  },
  own(g) {
    const v = viewOf(g);
    if (!v.xs.length) return "No shares are left to draw";
    const [a, b] = [v.xs[0]!, v.xs.at(-1)!],
      sum = v.hot.length > 0,
      r = [...v.R].sort((p, q) => Math.abs(v.share(q, b) - v.share(q, a)) - Math.abs(v.share(p, b) - v.share(p, a)))[0]!,
      [p, q] = sum ? [hotAt(v, a), hotAt(v, b)] : [v.share(r, a), v.share(r, b)],
      name = sum && v.name.length < 40 ? v.name : r.name;
    return `${name} went from ${pc(p)} to ${pc(q)} of the whole`;
  },
  means(g, a) {
    const v = viewOf(g),
      names = v.R.map((r) => r.name),
      sum = set<string[]>(g, "sum", []).length ? v.name : "",
      [p, q] = [v.xs[0]!, v.xs.at(-1)!],
      bad = wrongWay(
        a.title ?? "",
        (c) => {
          if (sum && low(c).includes(low(sum))) return [sum];
          return namesIn(names, c);
        },
        (n) => {
          const r = v.R.find((t) => t.name === n),
            d = n === sum ? hotAt(v, q) - hotAt(v, p) : r ? v.share(r, q) - v.share(r, p) : 0;
          return Math.abs(d) > 1 ? Math.sign(d) : 0;
        },
      );
    return bad ? [{ rule: "M11", what: bad }] : [];
  },
};
/** What a stroke is cut into: "the share of each source", or its shares alone where nothing says what one part is. A part is never called a line, as none is drawn. */
const partOf = (g: Graph): string => (/^lines?$/i.test(nouns(g)[0]) ? "its shares" : `the share of each ${nouns(g)[0]}`);
/** The unit the file gives for the whole table in a line over its headings, "Electricity by source (GWh)", or in its name. */
function unitOver(t: Table): string | undefined {
  for (const l of t.over ?? []) {
    const u = /\(([A-Za-z\u00a3$\u20ac%][\w\u00a3$\u20ac%/ ]{0,11})\)/.exec(l)?.[1];
    if (u) return u;
  }
  return undefined;
}
