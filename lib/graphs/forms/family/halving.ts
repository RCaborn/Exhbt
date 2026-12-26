import { tickSize } from "@/components/graphs/draw/plane";
import { plainName } from "../../num";
import { written } from "../../written";
import { answers, cap, dots, finish, footAxis, groups, leftAxis, low, made, number, r1, say, scale, set, ticks, titleOf, EDGE } from "../kit";
import { clockUnit } from "../curve/shared";
import { big, count, isDark, median, nounsOf, ran, runsOf, straight, tight, type Kin, type P, type Run, spoken } from "./shared";
import { lineAt, lone, longs, measured, overName, stretch, type Long } from "./long";
import type { Graph, Material, Table, Vouched } from "../types";

/**
 * What halves, or doubles, in the same time over and over: a drug leaving the blood, a sample decaying, cells growing. The upright scale goes up in doublings, so that each
 * line of the grid is half the one over it and a steady halving is a straight line. How long one takes is drawn as a step in the clear corner.
 */

const HALF = /\bhalf[- ]?li(?:fe|ves)\b/i,
  TWICE = /\bdoubling[- ]times?\b|\bdoubl(?:ed|es|ing) every\b/i;
type Fall = { l: Long; from: number[]; to: number[]; way: 1 | -1; unit?: string; x: string };
const LN2 = Math.LN2;
const WORDS: Record<string, number> = { three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8 };
function fallOf(t: Table, m: Material): Fall | null {
  const text = m.wrote ?? m.text,
    down = HALF.test(text);
  if ((!down && !TWICE.test(text)) || t.from.kind === "doc-table") return null;
  const way = down ? -1 : 1,
    re = down ? HALF : TWICE;
  const one = lone(t);
  for (const l of [...longs(t, m), ...(one ? [one] : [])]) {
    const unit = clockUnit(l.x);
    if (!unit && !/\b(?:time|hours?|minutes?|seconds?|days?|years?)\b/i.test(plainName(l.x.name))) continue;
    if (/\b(?:depth|distance|height|length|position|width)\b/i.test(plainName(l.x.name))) continue;
    if (l.rows.some((r) => r.y < 0) || l.rows.length < 8) continue;
    // Each one's own time stands in a table of the write-up's, or in a sentence of its own.
    const each = m.tables.find((q) => q.id !== t.id && q.cols.some((c) => re.test(plainName(c.name)) && c.num)),
      col = each?.cols.find((c) => re.test(plainName(c.name)) && c.num),
      who = each?.cols.find(
        (c) => c !== col && !c.made && l.names.filter((n) => c.raw.some((r) => r.trim().toLowerCase() === n.toLowerCase())).length >= 2,
      ),
      last =
        Number(/\blast (\d+|three|four|five|six|seven|eight)\b/i.exec(text)?.[1]?.replace(/^[a-z]+$/i, (w) => String(WORDS[w.toLowerCase()]))) || 0,
      from: number[] = [],
      to: number[] = [],
      T: number[] = [];
    // "Between 90 and 330 minutes": where the write-up says it read the straight part, the stretch that starts and stops there is taken over a longer one.
    const ends = m.sentences.filter((q) => re.test(q.text)).flatMap((q) => written(q.text).map((w) => w.v));
    let hit = 0;
    const time = (b: number) => (b * way > 0 ? LN2 / Math.abs(b) : Infinity);
    l.names.forEach((n, k) => {
      const p = lineAt(l, k)
          .filter((q) => q[1] > 0)
          .map(([x, y]): P => [x, Math.log(y)]),
        i = who ? who.raw.findIndex((r) => r.trim().toLowerCase() === n.toLowerCase()) : -1,
        said =
          i >= 0 && col && !Number.isNaN(col.num![i]!)
            ? { v: col.num![i]!, dp: col.dp }
            : n
              ? ownTime(m, n, l.names, re)
              : loneTime(m, re, (v) => !!stretch(p, v, time, { least: Math.max(4, p.length >> 1), ends })),
        end: [number, number] | null = last && p.length >= last ? [p.length - last, p.length] : null,
        fits = (w: [number, number] | null) =>
          !!w && !!said && Math.abs(time(straight(p.slice(...w))?.b ?? 0) - said.v) <= 0.5 * 10 ** -said.dp + 1e-9,
        got = fits(end)
          ? end
          : said
            ? (stretch(p, said, time, { least: 3, last: down, ends }) ?? (down ? null : stretch(p, said, time, { least: 3, ends })))
            : null,
        w = got ?? end;
      if (got) hit++;
      from.push(w?.[0] ?? 0);
      to.push(w?.[1] ?? 0);
      const s = w ? straight(p.slice(...w)) : null;
      if (s && s.b * way > 0) T.push(time(s.b));
    });
    if (T.length < l.names.length * 0.7) continue;
    if (hit < Math.max(Math.min(2, l.names.length), l.names.length * 0.7)) {
      // Only an average is given: it has to be the average of these.
      const avg = T.reduce((a, b) => a + b, 0) / T.length,
        near = m.sentences
          .filter((q) => re.test(q.text))
          .flatMap((q) => written(q.text).filter((w) => w.dp > 0 || !!w.unit || /^\s(?:sec|min|hour|day|week|year)/i.test(q.text.slice(w.end))));
      if (!last || !near.some((w) => w.v !== 0 && Math.abs(w.v - avg) <= 0.5 * 10 ** -w.dp)) continue;
    }
    return { l, from, to, way, ...(unit ? { unit } : {}), x: l.x.name };
  }
  return null;
}

/** "Counts in 10 s" is a count, and its seconds belong to the name. */
const counted = (y: { name: string; unit?: string }) =>
  y.unit && /\b(?:in|per|every|over) \d+$/i.test(y.name) ? { name: `${y.name} ${y.unit}` } : y;
/** The time a write-up gives to its only line, with a decimal in it: the first number that comes back from at least half of the readings. */
function loneTime(m: Material, re: RegExp, back: (v: { v: number; dp: number }) => boolean): { v: number; dp: number } | null {
  for (const q of m.sentences)
    if (re.test(q.text)) for (const w of written(q.text)) if (w.v > 0 && (w.dp > 0 || w.v > 9) && back(w)) return { v: w.v, dp: w.dp };
  return null;
}
/** The time a sentence gives to one line by name, "3.0 h in K1 and 4.2 h in K2": the number beside its name with no other line's name between. A whole number is too loose to go by. */
function ownTime(m: Material, name: string, all: readonly string[], re: RegExp): { v: number; dp: number } | null {
  for (const q of m.sentences) {
    if (!re.test(q.text) || !spoken(all, q.text).includes(name)) continue;
    const at = q.text.toLowerCase().indexOf(name.toLowerCase()),
      near = written(q.text)
        .filter((w) => w.dp > 0)
        .map((w) => ({ w, gap: w.end <= at ? q.text.slice(w.end, at) : q.text.slice(at + name.length, w.at) }))
        .filter((c) => c.gap.length < 26 && !/\d/.test(c.gap) && !spoken(all, c.gap).length)
        .sort(
          (a, b) =>
            Number(/^\s?(?:\w+\s)?(?:in|for|with)\s(?:the\s)?$/.test(b.gap)) - Number(/^\s?(?:\w+\s)?(?:in|for|with)\s(?:the\s)?$/.test(a.gap)) ||
            a.gap.length - b.gap.length,
        );
    if (near[0]) return { v: near[0].w.v, dp: near[0].w.dp };
  }
  return null;
}

/* ---------------- asking the graph ---------------- */

type Fit = { r: Run; on: Run["pts"]; time: number; at: (x: number) => number };
const FITS = new WeakMap<Graph, Fit[]>();
function fitsOf(g: Graph): Fit[] {
  const had = FITS.get(g);
  if (had) return had;
  const from = set<number[]>(g, "from", []),
    to = set<number[]>(g, "to", []),
    way = set(g, "way", -1),
    out = runsOf(g).flatMap((r): Fit[] => {
      const on = r.pts.filter((p) => p.y > 0).slice(from[r.k] ?? 0, to[r.k] ?? 0),
        s = on.length > 1 ? straight(on.map((p): P => [p.x, Math.log(p.y)])) : null;
      return s && s.b * way > 0 ? [{ r, on, time: LN2 / Math.abs(s.b), at: (x) => Math.exp(s.a + s.b * x) }] : [];
    });
  FITS.set(g, out);
  return out;
}
const meanOf = (F: Fit[]) => F.reduce((n, q) => n + q.time, 0) / (F.length || 1);
const timeUnit = (g: Graph) => g.col("x")?.unit;
/** The grid: a round number at the top, and under it half, and half of that. */
function halves(lo: number, hi: number): number[] {
  const p = 10 ** Math.floor(Math.log10(hi)),
    top = [8, 6, 5, 4, 2, 1].map((k) => k * p).find((v) => v <= hi * 1.001)!,
    out = [top];
  while (out.at(-1)! / 2 >= lo * 0.8 && out.length < 12) out.push(out.at(-1)! / 2);
  return out;
}
/** Each line of the grid reads as half the one over it: 0.25, 0.125, 0.063 and never 0.13. */
const neat = (v: number) => {
  const least = v >= 10 ? 0 : v >= 1 ? 1 : 1 - Math.floor(Math.log10(v)),
    dp = [0, 1, 2, 3, 4].find((d) => d <= least + 1 && Math.abs(v - Number(v.toFixed(d))) < v * 1e-6) ?? least;
  return number(v, dp);
};
/** "Minutes" under the scale says the unit already. */
const namesUnit = (g: Graph) => /^(?:seconds?|minutes?|hours?|days?|weeks?|months?|years?)$/i.test(g.name("x"));
const thing = (g: Graph): string => (set(g, "way", -1) < 0 ? "half-life" : "doubling time");
/** Which of the lines the finding is about: those the title names, and all of them where it names none. */
const hotOf = (g: Graph): Fit[] => {
  const F = fitsOf(g),
    said = spoken(
      F.map((q) => q.r.name),
      titleOf(g),
    ),
    on = F.filter((q) => (said.length ? said.includes(q.r.name) : isDark(g, q.r.name)));
  return on.length ? on : F;
};

/** The highest reading of the one line a title names, where the title speaks of how high it went. */
function peakOf(g: Graph): { r: Run; p: Run["pts"][number]; dp: number } | null {
  const t = titleOf(g),
    who = spoken(
      runsOf(g).map((r) => r.name),
      t,
    );
  if (who.length !== 1) return null;
  const r = runsOf(g).find((q) => q.name === who[0])!,
    p = r.pts.reduce((a, b) => (b.y > a.y ? b : a)),
    most = g.col("y")?.dp ?? 0,
    // As many places as the title gives it.
    dp = [...Array(most + 1).keys()]
      .reverse()
      .find((d) => new RegExp(`(?<![\\d.])${number(p.y, d).replace(".", "\\.")}(?![\\d.]*\\d)`).test(t) && (d > 0 || p.y >= 10));
  return dp !== undefined || /\b(?:peak\w*|highest|maximum)\b/i.test(t) ? { r, p, dp: dp ?? most } : null;
}

export const halving: Kin = {
  offers(t, m) {
    const q = fallOf(t, m);
    if (!q) return [];
    const many = q.l.names[0] ? `, ${count(q.l.names.length, "line")}` : "";
    return [
      {
        form: "family",
        table: t.id,
        parts: { x: q.x },
        set: { kind: "halving" },
        says:
          q.way < 0
            ? `every reading as it falls${many}, with the half-life drawn as a step`
            : `every reading as it grows${many}, with the doubling time drawn as a step`,
      },
    ];
  },
  made(f, o, told, m) {
    const t = m.tables.find((q) => q.id === o.table)!,
      q = fallOf(t, m);
    if (!q) return { miss: "no half-lives came back" };
    const { l } = q,
      R = l.names.flatMap((_, k) =>
        lineAt(l, k)
          .filter((p) => p[1] > 0)
          .map(([x, y]) => ({ k, x, y })),
      ),
      over = l.y ? null : overName(t),
      y = l.y
        ? counted(measured(l.y, m))
        : { name: over?.name ?? (cap((told.measure ?? "").split(/,(?!\d)|\(/)[0]!.trim()) || "Amount"), unit: l.cols[0]!.unit ?? over?.unit },
      [one, many] = nounsOf(told, l.by ? plainName(l.by.name) : "");
    return finish(
      f,
      {
        t,
        data: {
          rows: R.length,
          cols: [
            groups(
              "name",
              R.map((r) => l.names[r.k] || y.name),
              l.names.map((n) => n || y.name),
            ),
            made(
              "x",
              R.map((r) => r.x),
              l.x.dp,
              q.unit,
            ),
            made(
              "y",
              R.map((r) => r.y),
              Math.max(...l.cols.map((c) => c.dp)),
              y.unit,
            ),
          ],
        },
        names: { name: cap(one), x: cap(plainName(l.x.name).replace(/\s*\(.*\)$/, "")), y: y.name, row: one, rows: many },
        set: { kind: "halving", from: q.from, to: q.to, way: q.way },
        y: ["y"],
        notes: [
          ...(l.blank
            ? [`${count(l.blank, "reading")} under the smallest amount the test can measure ${l.blank === 1 ? "isn't" : "aren't"} drawn.`]
            : []),
          `Each ${q.way < 0 ? "half-life" : "doubling time"} comes from the straight line through the bold dots.`,
        ],
      },
      told,
      m.wrote ?? m.text,
    );
  },
  facts(g) {
    const F = hotOf(g),
      all = fitsOf(g),
      out: Vouched[] = [],
      u = timeUnit(g),
      put = (key: string, value: number, says: string, unit = u, dp = 1) => out.push({ key, value, dp, says, ...(unit ? { unit } : {}) }),
      w = `${thing(g)} half life time to halve`;
    if (all.length) {
      put("mean", meanOf(all), `average mean ${w}`);
      put("shortest", Math.min(...all.map((q) => q.time)), `shortest ${w} from range`);
      put("longest", Math.max(...all.map((q) => q.time)), `longest ${w} to range`);
      put("middle", median(all.map((q) => q.time)), `median middle ${w}`);
    }
    for (const q of [...F, ...all.filter((x) => !F.includes(x))]) put(`time:${q.r.name}`, q.time, `${q.r.name} ${w}`);
    const yu = g.col("y")?.unit,
      dp = g.col("y")?.dp ?? 1;
    for (const r of runsOf(g)) {
      const top = r.pts.reduce((a, b) => (b.y > a.y ? b : a));
      put(`peak:${r.name}`, top.y, `${r.name} highest peak`, yu, dp);
      put(`peakAt:${r.name}`, top.x, `${r.name} time of the highest peak`, u, g.col("x")?.dp ?? 1);
    }
    out.push({ key: "n", value: runsOf(g).length, dp: 0, says: `${g.name("rows")} in all` });
    return out;
  },
  draw(f, s, g) {
    const R = runsOf(g),
      F = fitsOf(g),
      H = hotOf(g),
      z = tickSize(s),
      ys = R.flatMap((r) => r.pts.map((p) => p.y)).filter((v) => v > 0),
      xs = R.flatMap((r) => r.pts.map((p) => p.x));
    if (!ys.length) {
      s.h = 60;
      return;
    }
    const lo = Math.min(...ys),
      hi = Math.max(...ys),
      G = halves(lo, hi),
      T = G.map((v) => ({ v, text: neat(v) })),
      left = Math.ceil(Math.max(...T.map((t) => s.m(t.text, z, "r")))) + 12,
      right = s.w - EDGE - 8,
      peak = peakOf(g),
      top = z * 1.24 + (peak ? 44 : 14),
      foot = top + (s.phone ? 300 : 350),
      y = scale(Math.min(lo * 0.9, G.at(-1)! * 0.92), hi * 1.12, foot, top, true),
      X = tight(Math.min(0, ...xs), Math.max(...xs), left + 4, right, { n: s.phone ? 5 : 7, ...(namesUnit(g) ? {} : { unit: timeUnit(g) }) }),
      x = X.at,
      used = new Set(H.flatMap((q) => q.on.map((p) => p.i))),
      at = (p: { x: number; y: number }): P => [x(p.x), y(p.y)],
      rad = Math.max(2.2, Math.min(4, 40 / Math.sqrt(ys.length))) * (s.phone ? 0.85 : 1);
    leftAxis(s, y, T, left, right, `${g.name("y")}${g.col("y")?.unit ? `, ${g.col("y")!.unit}` : ""}`, 0, { grid: true });
    for (const r of R) {
      const p = r.pts.filter((q) => q.y > 0);
      ran(s, "marks", "soft", p.map(at), 1.3);
      dots(s, "marks", "soft", p.filter((q) => !used.has(q.i)).map(at), rad * 0.85);
    }
    if (peak) {
      const p = peak.r.pts.filter((q) => q.y > 0);
      ran(s, "finding", "strong", p.map(at), 1.9);
      dots(s, "finding", "strong", p.map(at), rad);
    } else
      for (const q of H) {
        ran(
          s,
          "finding",
          "strong",
          [q.on[0]!.x, q.on.at(-1)!.x].map((v): P => [x(v), y(q.at(v))]),
          1.9,
        );
        dots(s, "finding", "strong", q.on.map(at), rad);
      }
    if (!peak) {
      // One halving, or one doubling, as a step: along for its time, and down to half.
      const down = set(g, "way", -1) < 0,
        time = meanOf(H),
        words = `to ${down ? "fall by half" : "double"}${H.length > 1 ? ", on average" : ""}`,
        lines = [big(s, say(time, 1, timeUnit(g))), ...(s.phone ? words.split(/(?<=,) /) : [words]).map((text) => ({ text }))],
        size = s.size(lines),
        sw = x(time) - x(0),
        sh = Math.abs(y(1) - y(2));
      let spot: P | null = null;
      for (let py = top + 6; py + Math.max(sh, size.h) < foot && !spot; py += 10)
        for (let px = down ? right - sw - size.w - 14 : left + 14; down ? px > left : px + sw + size.w + 14 < right; px += down ? -12 : 12) {
          const b = { x: px - 6, y: py - size.h * 0.1, w: sw + size.w + 20, h: Math.max(sh, size.h) + 6 };
          if (!s.room.under(b) && s.room.free(b, 4)) {
            spot = [px, py];
            break;
          }
          if (down && px < right - sw - size.w - 90) break;
          if (!down && px > left + 70) break;
        }
      if (spot) {
        const [px, py] = spot,
          [a, b] = down ? [py, py + sh] : [py + sh, py];
        s.line("finding", `M${r1(px)} ${r1(a)}H${r1(px + sw)}V${r1(b)}`, "gx-s-ink gx-hair");
        s.line("finding", `M${r1(px)} ${r1(a)}L${r1(px + sw)} ${r1(b)}`, "gx-run gx-s-ink");
        s.write("finding", lines, px + sw + 12, py + sh / 2 - size.h / 2, "start", { halo: true });
      } else
        s.below.push(
          H.length === 1 && R.length > 1 ? `${H[0]!.r.name} took ${say(time, 1, timeUnit(g))} ${words}.` : `${say(time, 1, timeUnit(g))} ${words}.`,
        );
    }
    // Lines that the title names are named at their first dark dot.
    if (R.length > 1 && (H.length < F.length || R.length < 4))
      for (const q of H)
        s.callout(
          "finding",
          [[{ text: q.r.name, weight: "b" }]],
          { x: x(q.on.at(-1)!.x), y: y(q.on.at(-1)!.y), r: 5 },
          { x: left, y: top, w: right - left, h: foot - top },
          { far: 60, only: true },
        );
    // The others by their ends, where there are few and each has a name in words. A person's code says nothing to a reader.
    const rest = R.filter((r) => !(H.length < F.length || R.length < 4) || !H.some((q) => q.r === r));
    if (R.length > 1 && R.length <= 6 && R.every((r) => /[a-z]{3}/i.test(r.name) && !/\d/.test(r.name)))
      for (const r of rest) {
        const p = r.pts.filter((q) => q.y > 0);
        if (r !== peak?.r)
          [1, 0.85, 0.7, 0.5].some((k) => {
            const q = p[Math.floor((p.length - 1) * k)];
            return (
              !!q &&
              s.callout(
                "groups",
                [[{ text: r.name }]],
                { x: x(q.x), y: y(q.y), r: 4 },
                { x: left, y: top, w: right - left, h: foot - top },
                { far: 46, only: true, strict: true, line: false },
              )
            );
          });
      }
    // A title about how high one line went has its number at that line's top.
    if (peak) {
      const lines = [big(s, say(peak.p.y, peak.dp, g.col("y")?.unit)), { text: `${peak.r.name} at its highest` }],
        size = s.size(lines);
      s.write("finding", lines, Math.min(x(peak.p.x) + rad + 8, right - size.w), y(peak.p.y) - size.h + 6, "start", { halo: true });
    }
    s.h = footAxis(s, x, X.ticks, foot, left, right, g.name("x"));
    answers(
      s,
      f,
      g,
      R.flatMap((r) =>
        r.pts.filter((p) => p.y > 0).map((p) => ({ x: x(p.x), y: y(p.y), k: p.i, shade: used.has(p.i) ? ("strong" as const) : ("soft" as const) })),
      ),
      H.flatMap((q) => q.on.map((p) => p.i)),
    );
  },
  tile(s, g) {
    const R = runsOf(g),
      H = s.tall ?? 180,
      pts = R.flatMap((r) => r.pts.filter((p) => p.y > 0));
    s.h = H;
    if (!pts.length) return null;
    const x = scale(Math.min(...pts.map((p) => p.x)), Math.max(...pts.map((p) => p.x)), 10, s.w - 10),
      y = scale(Math.min(...pts.map((p) => p.y)), Math.max(...pts.map((p) => p.y)), H - 10, 10, true);
    for (const r of R)
      ran(
        s,
        "marks",
        "soft",
        r.pts.filter((p) => p.y > 0).map((p): P => [x(p.x), y(p.y)]),
        1.3,
      );
    const peak = peakOf(g);
    if (peak)
      ran(
        s,
        "finding",
        "strong",
        peak.r.pts.filter((p) => p.y > 0).map((p): P => [x(p.x), y(p.y)]),
        2.6,
      );
    else
      for (const q of hotOf(g))
        ran(
          s,
          "finding",
          "strong",
          [q.on[0]!.x, q.on.at(-1)!.x].map((v): P => [x(v), y(q.at(v))]),
          2.6,
        );
    return [x, y];
  },
  count(g, short) {
    const R = runsOf(g),
      n = R.reduce((a, r) => a + r.pts.length, 0),
      who = count(R.length, g.name("row") || "line", g.name("rows") || undefined);
    if (R.length === 1) return `${count(n, "reading")}, one dot each. Each grid line is half the one above.`;
    return short
      ? `${who}, a line each. Each grid line is half the one above.`
      : `${count(n, "reading")} from ${who}, a line each. Each grid line is half the one above.`;
  },
  speak(g) {
    const F = fitsOf(g),
      u = timeUnit(g);
    if (!F.length) return `${count(runsOf(g).length, "line")} on a scale of doublings.`;
    if (F.length === 1 && runsOf(g).length === 1)
      return `${count(runsOf(g)[0]!.pts.length, "reading")} on a scale of doublings. The ${thing(g)} is ${say(F[0]!.time, 1, u)}.`;
    return `${count(runsOf(g).length, g.name("row") || "line", g.name("rows") || undefined)}, one line each, on a scale of doublings. The ${thing(g)} is ${say(meanOf(F), 1, u)} on average, from ${say(Math.min(...F.map((q) => q.time)), 1, u)} to ${say(Math.max(...F.map((q) => q.time)), 1, u)}.`;
  },
  table(g) {
    const F = fitsOf(g),
      X = [...new Set(runsOf(g).flatMap((r) => r.pts.map((p) => p.x)))].sort((a, b) => a - b),
      R = runsOf(g),
      dp = g.col("y")?.dp ?? 0;
    return {
      heads: [g.name("x"), ...R.map((r) => r.name)],
      rows: [
        ...X.slice(0, 60).map((x) => [
          number(x, g.col("x")?.dp ?? 0),
          ...R.map((r) => {
            const p = r.pts.find((q) => q.x === x);
            return p ? number(p.y, dp) : "";
          }),
        ]),
        [
          cap(thing(g)),
          ...R.map((r) => {
            const q = F.find((t) => t.r.name === r.name);
            return q ? say(q.time, 1, timeUnit(g)) : "";
          }),
        ],
      ],
    };
  },
  press(g, k) {
    const r = runsOf(g).find((q) => q.pts.some((p) => p.i === k)),
      p = r?.pts.find((q) => q.i === k),
      q = fitsOf(g).find((t) => t.r.name === r?.name);
    if (!r || !p) return { title: "", rows: [] };
    return {
      title: r.name,
      rows: [
        { text: say(p.y, g.col("y")?.dp ?? 0, g.col("y")?.unit) },
        { text: `${g.name("x")}: ${say(p.x, g.col("x")?.dp ?? 0, timeUnit(g))}` },
        ...(q ? [{ text: `${cap(thing(g))}: ${say(q.time, 1, timeUnit(g))}` }] : []),
      ],
    };
  },
  own(g) {
    const F = fitsOf(g);
    return F.length ? `The ${thing(g)} was ${say(meanOf(F), 1, timeUnit(g))} on average` : "No readings are left";
  },
  means(g, a) {
    const names = runsOf(g).map((r) => r.name),
      title = a.title ?? titleOf(g),
      who = spoken(names, title),
      F = fitsOf(g),
      m = /\b(longest|slowest|shortest|fastest|quickest)\b/i.exec(title);
    if (!F.length) return [{ rule: "M7", what: "no stretch is left that halves" }];
    if (who.length === 1 && m && /\bhalf|cleared|life\b/i.test(title)) {
      const s = [...F].sort((p, q) => p.time - q.time),
        want = /longest|slowest/i.test(m[1]!) ? s.at(-1)! : s[0]!;
      if (want.r.name !== who[0]) return [{ rule: "M11", what: `${want.r.name} has the ${m[1]!.toLowerCase()}` }];
    }
    return [];
  },
};
