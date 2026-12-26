import { cloud, dates } from "../draw/asked/cloud";
import { limitSaid, lines, namedSaid } from "../draw/asked/lines";
import {
  along,
  clockOf,
  darkRows,
  darkSteps,
  how,
  limitOf,
  marksOf,
  names,
  place,
  pooled,
  said,
  shapeOf,
  share,
  show,
  steps,
  stepValues,
  unitOf,
  type One,
} from "../draw/asked/marks";
import { isTheirs, markSaid, theirs } from "../draw/asked/theirs";
import { dots, pairs, percent, shares, wholes } from "../draw/asked/rows";
import { date, dateShow } from "../draw/text";
import { unitFactor } from "../num";
import { personLike } from "../person";
import { answers, low, number, plural, set } from "./kit";
import { Graph } from "../draw/scene";
import { askedSteps } from "../stages-steps";
import type { Form, Mark, Scene, Vouched } from "./types";

/**
 * A graph drawn as Haiku asked for it (asked.ts). It never offers itself to a file: the plan names the kind, the rows and the measure, and this draws those or
 * nothing. Its numbers are worked out from its rows each time, in draw/asked/marks.ts.
 */
const one = (g: Graph): string => g.name("row") || (shapeOf(g) === "lines" ? "line" : shapeOf(g) === "cloud" ? "dot" : "row");
const whole1 = (g: Graph): boolean => shapeOf(g) === "whole" && names(g).length === 1;
/** "medians of 28 to 29 people": how many readings stand behind each number of the picture, and whose they are where the file says so. */
const behind = (g: Graph): string => {
  const n = marksOf(g).flatMap((m) => (m.v === null ? [] : [m.from.filter((i) => g.val("v")[i] !== null).length])),
    [lo, hi] = [Math.min(...n), Math.max(...n)];
  return `${how(g)}s of ${lo === hi ? number(lo) : `${number(lo)} to ${number(hi)}`} ${plural(set<string>(g, "readingIs", "") || "reading", hi)}`;
};
/** What one mark is, where the measure itself is an average: "group’s average", and never a person's. */
const itsOwn = (g: Graph, n: string): string => {
  const of = /(?:^|[,(;:]\s*)(mean|average|median)\b/i.exec(g.name("v"))?.[1]?.toLowerCase();
  return !of || personLike(n) || /\b(?:mean|average|median)\b/i.test(n)
    ? n
    : `${n}${/(?:species|series)$/i.test(n) ? "’" : "’s"} ${of === "median" ? of : "average"}`;
};
/** Everything a share is out of, in the one word that fits it. */
const counted = (g: Graph): string => (/\b(?:(?:dis)?agree|answer|sa(?:y|id)\b|chose|choos|respon|prefer)/i.test(g.name("v")) ? "answer" : "case");
/** The units a person turns a long number into. */
const LARGER = ["s", "min", "h", "cm", "m", "km", "kg"];
/** What a mark is called: its row and its place, "Steel A, −20". */
const calledBy = (g: Graph, m: One): string => {
  const row = names(g)[m.row] ?? "",
    at = shapeOf(g) === "cloud" ? "" : place(g, m.at);
  return whole1(g) ? at || row : [row, at].filter(Boolean).join(", ");
};
const paint = (s: Scene, g: Graph): Mark[] => {
  const shape = shapeOf(g);
  if (isTheirs(g)) return theirs(s, g);
  if (shape === "lines") return lines(s, g);
  if (shape === "cloud") return cloud(s, g);
  if (shape === "dates") return dates(s, g);
  if (shape === "pairs" || shape === "sides") return pairs(s, g);
  if (shape === "shares") return shares(s, g);
  return shape === "whole" && !whole1(g) ? wholes(s, g) : dots(s, g);
};
/** A page over its words cuts the measure at its last comma (draw/lean.ts), and "footfall, thousands of visits" would lose its thousands. The measure asked for stands whole. */
const wholeMeasure = (g: Graph): Graph => {
  const full = set(g, "measure", ""),
    now = g.name("v");
  return full !== now && full.startsWith(now) ? new Graph({ ...g.r, names: { ...g.r.names, v: full } }, g.data, g.whole) : g;
};
const draw = (s: Scene, g00: Graph): void => {
  const g0 = wholeMeasure(g00);
  // In a drawing without words, where the finding picks nothing out, everything is dark.
  const plain = !s.words && !darkRows(g0).length && !darkSteps(g0).length,
    g = plain
      ? new Graph(
          { ...g0.r, strongs: names(g0).slice(), set: { ...g0.r.set, ...(shapeOf(g0) === "whole" ? { darkAt: steps(g0) } : {}) } },
          g0.data,
          g0.whole,
        )
      : g0,
    marks = paint(s, g);
  answers(
    s,
    asked,
    g,
    marks,
    marks.filter((m) => m.shade === "strong").map((m) => m.k),
  );
  askedSteps(s, g);
};
/** A value's name in the way it will be read: "Company B, FY2025". */
const keyOf = (g: Graph, m: One): string => `${names(g)[m.row] ?? ""}|${place(g, m.at)}`;

export const asked: Form = {
  id: "asked",
  offers: () => [],
  fromFile: () => ({ miss: "it is drawn from a plan and never from an offer" }),
  facts(g) {
    const all = marksOf(g),
      shape = shapeOf(g),
      dp = set(g, "dp", 0),
      unit = unitOf(g),
      clock = clockOf(g),
      real = all.filter((m) => m.v !== null),
      out: Vouched[] = [],
      ends: [number, number][] = [];
    if (shape === "dates") return [];
    const days = g.col("v")?.type === "date",
      // Of two dots with one name, or with none, no words can say which is meant.
      alone = (m: One) => !!names(g)[m.row] && real.filter((q) => q.row === m.row).length === 1;
    for (const m of days ? [] : shape === "cloud" ? real.filter(alone) : real) {
      const says = `${calledBy(g, m)} ${low(g.name("v"))}`;
      if (shape === "shares") {
        out.push({ key: `share:${keyOf(g, m)}`, value: share(g, m)!, dp: 1, unit: "%", says });
        if (!set(g, "pct", false)) out.push({ key: `v:${keyOf(g, m)}`, value: m.v!, dp: 0, says, ...(m.of ? { of: m.of } : {}) });
      } else
        out.push({
          key: `v:${keyOf(g, m)}`,
          value: m.v!,
          dp: Math.max(dp, g.col("v")?.dp ?? 0),
          ...(clock ? { unit: clock } : unit ? { unit } : {}),
          says,
        });
      if (shape === "cloud" && m.at !== null)
        out.push({ key: `at:${keyOf(g, m)}`, value: m.at, dp: g.col("at")?.dp ?? 0, says: `${names(g)[m.row] ?? ""} ${low(g.name("at"))}` });
    }
    if (shape === "whole")
      for (const [row, name] of names(g).entries()) {
        const is = real.filter((m) => m.row === row),
          total = is.reduce((a, m) => a + m.v!, 0),
          dark = is.filter((m) => darkSteps(g).includes(m.at!));
        if (unit !== "%")
          for (const m of is) out.push({ key: `share:${keyOf(g, m)}`, value: (100 * m.v!) / total, dp: 1, unit: "%", says: calledBy(g, m) });
        if (dark.length > 1)
          out.push({
            key: `sum:${name}`,
            value: (100 * dark.reduce((a, m) => a + m.v!, 0)) / total,
            dp: 1,
            unit: "%",
            says: `${dark.map((m) => place(g, m.at)).join(" ")} together ${name}`,
          });
        if (dark.length > 1 && unit !== "%") {
          out.push({
            key: `dark:${name}`,
            value: dark.reduce((a, m) => a + m.v!, 0),
            dp,
            ...(unit ? { unit } : {}),
            says: `together ${name}`,
            of: total,
          });
          out.push({ key: `all:${name}`, value: total, dp, ...(unit ? { unit } : {}), says: `total all ${name}` });
        }
      }
    const far = (name: string, a: number, b: number) => {
      out.push({
        key: `gap:${name}`,
        value: Math.abs(b - a),
        dp: Math.max(dp, g.col("v")?.dp ?? 0),
        ...(days ? { unit: "days" } : clock ? { unit: clock } : unit ? { unit } : {}),
        says: `${name} difference change`,
      });
      if (clock) {
        const [small, unit1] = clock === "h" ? (["min", 60] as const) : (["s", 60] as const);
        out.push({ key: `small:${name}`, value: Math.round(Math.abs(b - a) * unit1), dp: 0, unit: small, says: `${name} difference change` });
      }
      if (a > 0 && b > 0 && !days) {
        out.push({ key: `pct:${name}`, value: (100 * Math.abs(b - a)) / a, dp: 1, unit: "%", says: `${name} change` });
        out.push({ key: `times:${name}`, value: Math.max(a, b) / Math.min(a, b), dp: 1, says: `${name} times` });
      }
    };
    // How far each went from its first number to its last, or from one side to the other.
    if (shape === "lines" || shape === "pairs" || shape === "sides")
      for (const [row, name] of names(g).entries()) {
        const l = along(g, real, row),
          [a, b] = [l[0]?.v, l.at(-1)?.v];
        if (l.length < 2 || a === undefined || b === undefined || a === null || b === null) continue;
        ends.push([a, b]);
        far(name, a, b);
      }
    // And how far apart the two are that the finding is about, or the only two there are.
    if (shape === "dots") {
      const two = darkRows(g).length === 2 ? darkRows(g) : names(g).length === 2 ? [0, 1] : [],
        [a, b] = two.map((k) => real.find((m) => m.row === k)?.v);
      if (typeof a === "number" && typeof b === "number") far(two.map((k) => names(g)[k]).join(" and "), a, b);
    }
    // "Ten fabrics", "five of the towns": how many there are, and how many the finding is about.
    const many = shape === "cloud" ? real.length : names(g).length,
      about = darkRows(g).map((k) => names(g)[k]!);
    if (many > 1) out.push({ key: "rows", value: many, dp: 0, says: `all ${plural(one(g), 2)}` });
    if (shape === "lines") out.push({ key: "steps", value: stepValues(g).length, dp: 0, says: `${low(g.name("at"))} in all` });
    if (about.length > 1) out.push({ key: "chosen", value: about.length, dp: 0, says: `${about.join(" ")} ${plural(one(g), 2)}` });
    // "1.2 s" of a scale in ms: the same number in the next larger units.
    for (const f of unit ? [...out] : [])
      for (const u of f.unit === unit ? LARGER : []) {
        const by = unitFactor(unit, u);
        if (by !== null && by < 1)
          out.push({ ...f, key: `${u}:${f.key}`, value: f.value * by, dp: Math.min(9, (f.dp ?? 0) + Math.ceil(-Math.log10(by))), unit: u });
      }
    const lim = limitOf(g),
      beyond = lim?.on === "values" ? real.filter((m) => m.v! > lim.high).length : 0;
    // "Three of four were quicker", "five of the ten got past it".
    for (const [key, n, says] of [
      ["up", ends.filter(([a, b]) => b > a).length, "higher more up rose"],
      ["down", ends.filter(([a, b]) => b < a).length, "lower fewer less quicker down fell"],
    ] as const)
      if (n && shape !== "lines") out.push({ key, value: n, dp: 0, says: `${says} ${one(g)}`, of: ends.length });
    if (beyond) out.push({ key: "past", value: beyond, dp: 0, says: `past over above ${lim!.name}`, of: real.length });
    if (beyond && beyond < real.length)
      out.push({ key: "short", value: real.length - beyond, dp: 0, says: `under below ${lim!.name}`, of: real.length });
    return out;
  },
  draw,
  tile: draw,
  count(g, short) {
    const shape = shapeOf(g),
      n = one(g),
      own = itsOwn(g, n);
    if (isTheirs(g)) return markSaid(g);
    if (pooled(g)) return `${shape === "lines" ? "Lines" : "Large marks"} are ${behind(g)}, shown as ${short ? "" : "faint "}dots`;
    if (shape === "lines" && namedSaid(g)) return namedSaid(g);
    // With a single row nobody needs telling what a row is, and its two marks would be read as two of them.
    if (["pairs", "sides", "dots"].includes(shape) && names(g).length < 2) return "";
    // A mark that nobody has a word for goes without one.
    if (!g.name("row") && !["shares", "whole"].includes(shape)) return "";
    // Many readings stand too close for a dot each, and then the line alone shows them.
    if (shape === "lines" && (names(g).length < 2 || set<string>(g, "each", "") === "dot") && g.val("at").length / Math.max(1, names(g).length) > 16)
      return `Each point on the line is one ${n}`;
    if (shape === "lines") return names(g).length < 2 || set<string>(g, "each", "") === "dot" ? `Each dot is one ${n}` : `Each line is one ${own}`;
    if (shape === "pairs") return `Each line is one ${own}`;
    if (shape === "sides") return `Each row is one ${n}`;
    if (shape === "shares")
      return marksOf(g).every((m) => !set(g, "pct", false) && !!m.of && m.of <= 100)
        ? `Each thin line is one ${counted(g)}, coloured ones the share`
        : "Each thin line is 1%";
    if (shape === "whole")
      return whole1(g)
        ? `The rows add up to ${show(
            g,
            marksOf(g).reduce((a, m) => a + (m.v ?? 0), 0),
          )}`
        : `The parts of each ${g.name("row") || "row"} add up to 100%`;
    return `Each dot is one ${shape === "dots" ? own : n}`;
  },
  speak(g) {
    const all = marksOf(g).filter((m) => (shapeOf(g) === "dates" ? m.at !== null : m.v !== null)),
      by = stepValues(g),
      few = all.length <= 12 ? all : all.filter((m) => m.at === null || (m.row < 8 && (m.at === by[0] || m.at === by.at(-1))));
    if (shapeOf(g) === "dates") return `${all.map((m) => `${names(g)[m.row]}: ${date(m.at!, dateShow(g.col("at")?.v ?? []))}`).join(". ")}.`;
    if (shapeOf(g) === "cloud")
      return `${number(all.length)} ${plural(one(g), 2)}, by ${low(g.name("at"))} and ${low(g.name("v"))}.${limitOf(g) ? ` ${limitSaid(g)}.` : ""}`;
    if (!few.length) return "";
    if (g.r.set?.unnamed) {
      const ends = names(g)
          .map((_, r) => along(g, all, r).map((m) => m.v!))
          .filter((l) => l.length > 1),
        up = ends.filter((l) => l.at(-1)! > l[0]!).length;
      return `${g.name("v")}. ${number(ends.length)} ${plural(one(g), 2)}, from ${place(g, by[0] ?? null)} to ${place(g, by.at(-1) ?? null)}: ${number(up)} went up.${limitOf(g) ? ` ${limitSaid(g)}.` : ""}`;
    }
    return `${g.name("v")}. ${few
      .slice(0, 16)
      .map((m) => `${calledBy(g, m)}: ${sayAll(g, m)}`)
      .join(". ")}.${limitOf(g) ? ` ${limitSaid(g)}.` : ""}`;
  },
  table(g) {
    const all = marksOf(g),
      shape = shapeOf(g),
      name = g.name("row") ? g.name("row").replace(/^./, (c) => c.toUpperCase()) : "Name";
    if (shape === "cloud" || shape === "dates") {
      const some = all.filter((m) => m.at !== null).slice(0, 60);
      return {
        heads: [name, g.name("at") || "Date", ...(shape === "cloud" ? [g.name("v")] : [])],
        rows: some.map((m, i) => [names(g)[m.row] || String(i + 1), place(g, m.at), ...(shape === "cloud" ? [m.v === null ? "" : said(g, m)] : [])]),
        ...(all.length > some.length ? { more: all.length - some.length } : {}),
      };
    }
    const at =
        shape === "dots" || shape === "shares" || !g.col("at")
          ? [null]
          : g.col("at")!.levels
            ? g
                .col("at")!
                .levels!.map((_, k) => k)
                .filter((k) => all.some((m) => m.at === k))
            : stepValues(g),
      cell = (row: number, k: number | null) => {
        const m = all.find((q) => q.row === row && (k === null || q.at === k));
        return m && m.v !== null ? sayAll(g, m) : "";
      };
    // The longer way runs down the page, so that no table is wider than a phone can hold.
    if (at.length > names(g).length)
      return {
        heads: [g.name("at") || "Part", ...names(g).map((n) => n || g.name("v"))],
        rows: at.slice(0, 60).map((k) => [place(g, k), ...names(g).map((_, r) => cell(r, k))]),
        ...(at.length > 60 ? { more: at.length - 60 } : {}),
      };
    if (g.r.set?.unnamed) {
      const some = names(g).slice(0, 60);
      return {
        heads: at.map((k) => place(g, k)),
        rows: some.map((_, r) => at.map((k) => cell(r, k))),
        ...(names(g).length > 60 ? { more: names(g).length - 60 } : {}),
      };
    }
    return {
      heads: [name, ...(at[0] === null ? [g.name("v")] : at.map((k) => place(g, k)))],
      rows: names(g)
        .slice(0, 60)
        .map((n, r) => [n, ...at.map((k) => cell(r, k))]),
      ...(names(g).length > 60 ? { more: names(g).length - 60 } : {}),
    };
  },
  press(g, k) {
    const m = marksOf(g)[k];
    if (!m) return { title: "", rows: [] };
    const shape = shapeOf(g);
    if (shape === "dates") return { title: names(g)[m.row] ?? "", rows: [{ text: place(g, m.at) }] };
    if (shape === "cloud")
      return {
        title: names(g)[m.row] || `One ${one(g)}`,
        rows: [{ text: `${g.name("at")}: ${place(g, m.at)}` }, { text: `${g.name("v")}: ${said(g, m)}` }],
      };
    if (g.r.set?.unnamed)
      return {
        title: `One ${one(g)}`,
        rows: marksOf(g)
          .filter((q) => q.row === m.row && q.v !== null)
          .map((q) => ({ text: `${place(g, q.at)}: ${said(g, q)}` })),
      };
    const own = pooled(g) ? m.from.flatMap((i) => (g.val("v")[i] === null ? [] : [g.val("v")[i]!])) : [];
    return {
      title: calledBy(g, m) || g.name("v"),
      rows: [
        { text: sayAll(g, m) },
        ...(own.length > 1
          ? [
              {
                text: `${how(g) === "median" ? "Median" : "Average"} of ${own.length}, from ${show(g, Math.min(...own))} to ${show(g, Math.max(...own))}`,
              },
            ]
          : []),
      ],
    };
  },
  own(g) {
    const all = marksOf(g).filter((m) => m.v !== null);
    if (shapeOf(g) === "dates" || !all.length) return "What happened, and when";
    if (g.col("v")?.type === "date") return `The dates of each ${one(g)}`;
    const top = all.reduce((a, m) => (m.v! > a.v! ? m : a)),
      n = g.r.set?.unnamed ? "" : (names(g)[top.row] ?? "");
    // A name with a number in it, "30 cm", would look like a reading.
    return n && !/\d/.test(n) && n.split(/\s+/).length < 9 ? `${n} was the highest` : "The highest and the rest";
  },
  means: () => [],
};
/** Whether two names share a word: "step size" and "Step size h". */
export const akin = (a: string, b: string): boolean => {
  const words = (t: string) => (low(t).match(/\p{L}{3,}/gu) ?? []).map((w) => w.toLowerCase().replace(/s$/, ""));
  return words(a).some((w) => words(b).includes(w));
};
/** A number with all there is to say of it: "46 of 52 (88%)". */
function sayAll(g: Graph, m: One): string {
  if (shapeOf(g) === "shares") {
    const pct = `${number(share(g, m)!, set(g, "pct", false) ? set(g, "dp", 0) : 0)}%`;
    return m.of ? (set(g, "pct", false) ? `${pct} of ${number(m.of)}` : `${number(m.v!)} of ${number(m.of)} (${pct})`) : pct;
  }
  const total = shapeOf(g) === "whole" && unitOf(g) !== "%" ? marksOf(g).reduce((a, q) => a + (q.row === m.row ? (q.v ?? 0) : 0), 0) : 0;
  return total ? `${said(g, m)} (${percent((100 * m.v!) / total)})` : said(g, m);
}
