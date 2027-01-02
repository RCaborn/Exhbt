import { cloud, dates } from "@/components/graphs/draw/asked/cloud";
import { linkNow, linksSaid } from "@/components/graphs/draw/asked/linked";
import { places } from "../retell";
import { down, downOf } from "@/components/graphs/draw/asked/down";
import { limitSaid, lines, namedSaid } from "@/components/graphs/draw/asked/lines";
import {
  along,
  beside,
  clockOf,
  crowd,
  darkRows,
  darkSteps,
  exact,
  goneSaid,
  how,
  limitOf,
  marksOf,
  midGap,
  midName,
  midPart,
  midSaid,
  midsOf,
  midWord,
  names,
  outOf,
  wholeSaid,
  place,
  pooled,
  quietRows,
  shapeOf,
  share,
  show,
  steps,
  stepValues,
  unitOf,
  type One,
} from "@/components/graphs/draw/asked/marks";
import { isTheirs, markSaid, theirs } from "@/components/graphs/draw/asked/theirs";
import { dots, hundred, pairs, percent, shares, wholes } from "@/components/graphs/draw/asked/rows";
import {
  crossingOf,
  gapsInRows,
  gapTurned,
  rowsNamed,
  movesOf,
  notThere,
  placesSaid,
  type Side,
  SIDES,
  twoLines,
} from "@/components/graphs/draw/asked/pointed";
import { endsOf, notTheEnd } from "@/components/graphs/draw/asked/tops";
import { date, dateShow } from "@/components/graphs/draw/text";
import { measured } from "../measure";
import { unitFactor } from "../num";
import { personLike } from "../person";
import { countDenied } from "../asked-counts";
import { reachDenied, spanOf } from "../asked-reach";
import { answers, cap, low, number, plural, set, titleOf, inTitle, under } from "./kit";
import { Graph } from "@/components/graphs/draw/scene";
import { askedSteps } from "../stages-steps";
import type { Form, Mark, Readout, Scene, Sheet, Vouched } from "./types";
import { written } from "../written";

/**
 * A graph drawn as Haiku asked for it (asked.ts). It never offers itself to a file: the plan names the kind, the rows and the measure, and this draws those or
 * nothing. Its numbers are worked out from its rows each time, in draw/asked/marks.ts.
 */
/** Of two things of which neither came first, how much less the smaller is and how much more the larger is, in percent. */
const eitherWay = (kind: "pct" | "midpct", name: string, says: string, a: number, b: number): Omit<Vouched, "name">[] => {
  const gap = 100 * Math.abs(b - a);
  return [
    { key: `${kind}:${name}`, value: gap / Math.max(a, b), dp: 1, unit: "%", says: `${says} change less lower fewer` },
    { key: `${kind}up:${name}`, value: gap / Math.min(a, b), dp: 1, unit: "%", says: `${says} change more higher greater` },
  ];
};
const one = (g: Graph): string => g.name("row") || (shapeOf(g) === "lines" ? "line" : shapeOf(g) === "cloud" ? "dot" : "row");
const whole1 = (g: Graph): boolean => shapeOf(g) === "whole" && names(g).length === 1;
const sumOf = (g: Graph): number => marksOf(g).reduce((a, m) => a + (m.v ?? 0), 0);
/** "the 28 to 29 people behind each median": how many readings stand behind each number of the picture, and whose they are where the file says so. */
const behind = (g: Graph): string => {
  const n = marksOf(g).flatMap((m) => (m.v === null ? [] : [m.from.filter((i) => g.val("v")[i] !== null).length])),
    [lo, hi] = [Math.min(...n), Math.max(...n)];
  return `the ${lo === hi ? number(lo) : `${number(lo)} to ${number(hi)}`} ${plural(set<string>(g, "readingIs", "") || "reading", hi)} behind each ${how(g)}`;
};
/** What one mark is, where the measure itself is an average: "group’s average", and never a person's. */
const itsOwn = (g: Graph, n: string): string => {
  const of = /(?:^|[,(;:]\s*)(mean|average|median)\b/i.exec(g.name("v"))?.[1]?.toLowerCase();
  return !of || personLike(n) || /\b(?:mean|average|median)\b/i.test(n)
    ? n
    : `${n}${/(?:species|series)$/i.test(n) ? "’" : "’s"} ${of === "median" ? of : "average"}`;
};
/** Everything a share is out of, in the student's own word for it, or in none. */
const counted = (g: Graph): string =>
  set<string>(g, "readingIs", "") || (/\b(?:(?:dis)?agree|answer|sa(?:y|id)\b|chose|choos|respon|prefer)/i.test(g.name("v")) ? "answer" : "");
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
  if (shape === "lines") return downOf(g) ? down(s, g) : lines(s, g);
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
  // What is said of a reading that isn't here stands under the picture: beside a mark it would be read as that mark's own.
  const gone = s.words ? goneSaid(g) : null;
  if (gone) under(s, gone);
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
        const pct = share(g, m)!;
        // The row prints 1% for 7 of 613, so the title may say 1% too.
        out.push({
          key: `share:${keyOf(g, m)}`,
          value: pct,
          dp: 1,
          unit: "%",
          says,
          ...(set(g, "pct", false) || pct < 0.5 ? {} : { prints: Math.round(pct) }),
        });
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
          total = outOf(g, row),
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
    // How the dots of a cloud go together, in the numbers a title gives. One it is tied to already is worked out again from the rows as they stand.
    if (shape === "cloud") {
      const said = linksSaid(g, titleOf(g));
      for (const q of said) out.push({ key: `link:${q.key}`, value: q.value, dp: q.dp, ...(q.unit ? { unit: q.unit } : {}), says: q.says });
      for (const f of g.r.facts ?? []) {
        const key = /^link:(.+)$/.exec(f.key ?? "")?.[1],
          was = places(f.text),
          v = key && !said.some((q) => q.key === key) ? linkNow(g, key, was) : null;
        if (v !== null) out.push({ key: `link:${key}`, value: v, dp: was, says: "" });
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
        // Of two things side by side neither came first: "14% less than the label" is of the larger, and "16% more than was found" of the smaller.
        if (beside(g)) out.push(...eitherWay("pct", name, name, a, b));
        else out.push({ key: `pct:${name}`, value: (100 * Math.abs(b - a)) / a, dp: 1, unit: "%", says: `${name} change` });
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
    // "The gap fell from 28 to 7 points", "7 points more often than brides by 1885": of two percentages the difference is in points, and the title says which row's.
    if (unit === "%" && (shape === "pairs" || shape === "sides")) {
      const title = titleOf(g),
        rows = gapsInRows(g, title).map((q) => q.row),
        said1 = /\bpoints?\b/i.test(title) ? rowsNamed(g, title) : [];
      for (const row of new Set([...rows, ...said1])) {
        const l = along(g, real, row);
        if (l.length === 2)
          out.push({
            key: `apart:${names(g)[row]}`,
            value: Math.abs(l[0]!.v! - l[1]!.v!),
            dp: Math.max(dp, g.col("v")?.dp ?? 0),
            says: `points difference gap apart less more fewer higher lower ${names(g)[row]}`,
          });
      }
    }
    // "Load peaked at 5.7 kN": a line's highest and lowest readings, by those names, so that no reading beside them is taken for one.
    if (shape === "lines" && !days)
      for (const [row, name] of names(g).entries()) {
        const e = endsOf(g, all, row);
        if (!e) continue;
        for (const [key, m, words] of [
          ["high", e.high, "peak peaked highest maximum most top"],
          ["low", e.low, "lowest minimum least bottom trough"],
        ] as const)
          out.push({
            key: `${key}:${name}`,
            value: m.v!,
            dp: Math.max(dp, g.col("v")?.dp ?? 0),
            ...(clock ? { unit: clock } : unit ? { unit } : {}),
            says: `${name} ${words} ${low(g.name("v"))}`,
          });
      }
    // "Rose 2.5 thousand more than the control towns": how much further one of two went than the other.
    if ((shape === "pairs" || shape === "sides" || shape === "lines") && names(g).length === 2 && ends.length === 2 && !days && !clock)
      out.push({
        key: "more:",
        value: Math.abs(ends[0]![1] - ends[0]![0] - (ends[1]![1] - ends[1]![0])),
        dp: Math.max(dp, g.col("v")?.dp ?? 0),
        ...(unit ? { unit } : {}),
        says: "difference more moved gained rose fell than the other",
      });
    // The averages over the records, how far apart two of them are, and how much more one line moved than the other.
    const mids = midsOf(g),
      midDp = set(g, "midDp", dp),
      called1 = (q: (typeof mids)[number]) => `${midWord(g)} ${midName(g, q)}`.trim();
    for (const q of mids) {
      out.push({
        key: `mid:${midName(g, q)}`,
        value: q.is !== undefined && midSaid(g, q) === midSaid(g, { ...q, v: q.is }) ? q.is : q.v,
        dp: midDp,
        ...(unit ? { unit } : {}),
        says: `${called1(q)} ${low(g.name("v"))}`,
      });
    }
    const moved: number[] = [];
    mids.forEach((a, i) => {
      for (const b of mids.slice(i + 1)) {
        // The same line in two stretches, two lines in the same one, or the two sides of the pairs.
        const line = a.row === b.row;
        if (!line && !(a.from === b.from && a.to === b.to)) continue;
        const name = `${midName(g, a)} and ${line && a.row >= 0 ? midPart(g, b) : midName(g, b)}`,
          says = `${midWord(g)} ${name}`;
        if (line) moved.push(b.v - a.v);
        out.push({ key: `midgap:${name}`, value: Math.abs(b.v - a.v), dp: midDp, ...(unit ? { unit } : {}), says: `${says} difference change` });
        if (a.v > 0 && b.v > 0) {
          if (line) out.push({ key: `midpct:${name}`, value: (100 * Math.abs(b.v - a.v)) / a.v, dp: 1, unit: "%", says: `${says} change` });
          else out.push(...eitherWay("midpct", name, says, a.v, b.v));
          out.push({ key: `midtimes:${name}`, value: Math.max(a.v, b.v) / Math.min(a.v, b.v), dp: 1, says: `${says} times` });
        }
      }
    });
    if (mids.length === 4 && moved.length === 2)
      out.push({
        key: "midmore:",
        value: Math.abs(moved[0]! - moved[1]!),
        dp: midDp,
        ...(unit ? { unit } : {}),
        says: "difference more moved gained than the other",
      });
    // "Third-biggest cause of its \u00a327,850 shortfall": what all the rows add up to.
    if (shape === "dots" && !clock && !days && unit !== "%" && real.length > 2) {
      const sum = Number(real.reduce((a, m) => a + m.v!, 0).toFixed(dp));
      if (Math.abs(sum) >= 100)
        out.push({ key: "total", value: sum, dp, ...(unit ? { unit } : {}), says: "total sum altogether overall all together" });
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
    // "Over 5 metres", from the first of them to the last.
    const span = spanOf(g);
    if (span?.from)
      out.push({ key: "span", value: span.to - span.from, dp: g.col("at")?.dp ?? 0, unit: span.unit, says: `across over in ${low(g.name("at"))}` });
    if (about.length > 1) out.push({ key: "chosen", value: about.length, dp: 0, says: `${about.join(" ")} ${plural(one(g), 2)}` });
    // "1.2 s" of a scale in ms: the same number in the next larger units.
    for (const f of unit ? [...out] : [])
      for (const u of f.unit === unit ? LARGER : []) {
        const by = unitFactor(unit, u);
        if (by !== null && by < 1)
          out.push({ ...f, key: `${u}:${f.key}`, value: f.value * by, dp: Math.min(9, (f.dp ?? 0) + Math.ceil(-Math.log10(by))), unit: u });
      }
    const lim = limitOf(g),
      foot = measured(g.name("at")).unit;
    // "Three of four were quicker", "five of the ten got past it".
    for (const [key, n, says] of [
      ["up", ends.filter(([a, b]) => b > a).length, "higher more up rose"],
      ["down", ends.filter(([a, b]) => b < a).length, "lower fewer less quicker down fell"],
    ] as const)
      if (n && shape !== "lines") out.push({ key, value: n, dp: 0, says: `${says} ${one(g)}`, of: ends.length, whole: "rows" });
    // "Over the 13.9 mm limit" is of the limit, and of no reading that happens to be near it. And "near \u221238 \u00b0C" is where a line crosses it.
    if (lim && !clock && !days && (lim.on === "values" || (g.col("at")?.type === "number" && !clockOf(g, true)))) {
      const u = lim.on === "values" ? unit : foot;
      for (const [key, v] of lim.low === lim.high
        ? ([["limit", lim.low]] as const)
        : ([
            ["limit:low", lim.low],
            ["limit:high", lim.high],
          ] as const))
        out.push({ key, value: v, dp: (String(v).split(".")[1] ?? "").length, ...(u ? { unit: u } : {}), says: `${lim.name} limit ${u ?? ""}` });
    }
    for (const [row, name] of names(g).entries()) {
      const at = crossingOf(g, all, row);
      if (at !== null)
        out.push({
          key: `cross:${name}`,
          value: at,
          dp: g.col("at")?.dp ?? 0,
          ...(foot ? { unit: foot } : {}),
          says: `${name} crosses reaches passes ${lim!.name} ${low(g.name("at"))}`,
        });
    }
    // "30 points less by 15 minutes": how far apart two lines are at a place the title names, or where they end.
    if (shape === "lines" && !days && !clock && twoLines(g).length === 2) {
      const two = twoLines(g).map((r) => along(g, real, r)),
        end = two.map((l) => l.at(-1)?.at),
        both = stepValues(g).filter((at) => two.every((l) => l.some((m) => m.at === at))),
        by = (at: number): number => Math.abs(two[0]!.find((m) => m.at === at)!.v! - two[1]!.find((m) => m.at === at)!.v!),
        // "Dropped up to 1.08 m between October and February": where the two are furthest apart.
        widest =
          /\b(?:up to|at most|as much as|most(?!\s+of\b)|widest|biggest|largest|greatest)\b/i.test(titleOf(g)) && both.length > 2
            ? [both.reduce((a, at) => (by(at) > by(a) ? at : a))]
            : [],
        spots = [...placesSaid(g, titleOf(g)).map((p) => p.at), ...widest, ...gapTurned(g, titleOf(g)).map((p) => p.at)];
      for (const at of new Set(spots.length ? spots : end[0] === end[1] && end[0] !== undefined ? [end[0]!] : [])) {
        const [a, b] = two.map((l) => l.find((m) => m.at === at)?.v);
        if (typeof a !== "number" || typeof b !== "number") continue;
        // Of two percentages the difference is in points, and "30% less" would be another sum.
        out.push({
          key: `apart:${place(g, at)}`,
          value: Math.abs(a - b),
          dp: Math.max(dp, g.col("v")?.dp ?? 0),
          ...(unit && unit !== "%" ? { unit } : {}),
          says: `points difference gap apart less more fewer higher lower ahead behind ${place(g, at)}`,
        });
        // "84% of planned work by week 9": the one as a share of the other. Of two percentages that would be another sum.
        if (unit !== "%" && a > 0 && b > 0) {
          const [p, q] = twoLines(g).map((r) => names(g)[r]!);
          for (const [x, y, one, other] of [
            [p!, q!, a, b],
            [q!, p!, b, a],
          ] as const)
            out.push({
              key: `part:${x}|${y}|${place(g, at)}`,
              value: (100 * one) / other,
              dp: 1,
              unit: "%",
              says: `${x} share of ${y} ${place(g, at)}`,
            });
        }
      }
    }
    // "20.5 decibels quieter behind than in front", "cut dose by 30%" between two places the title names: two readings of one line, and how far apart they are.
    if (shape === "lines" && !days && !clock)
      for (const { a, b, kind } of movesOf(g, titleOf(g))) {
        const [p, q] = [a.v!, b.v!],
          name = `${names(g)[a.row] ?? ""}|${place(g, a.at)}|${place(g, b.at)}`,
          says = `${names(g)[a.row] ?? ""} ${place(g, a.at)} ${place(g, b.at)} difference change gap ${q < p ? "less lower fell fall cut dropped drop down quieter" : "more higher rose rise up grew louder"}`;
        out.push({
          key: `${kind}:${name}`,
          ...(kind === "move"
            ? { value: Math.abs(q - p), dp: Math.max(dp, g.col("v")?.dp ?? 0), ...(unit && unit !== "%" ? { unit } : {}) }
            : kind === "movepct"
              ? { value: (100 * Math.abs(q - p)) / Math.abs(p), dp: 1, unit: "%" }
              : { value: Math.max(p, q) / Math.min(p, q), dp: 1 }),
          says: kind === "movetimes" ? `${says} times` : says,
        });
      }
    // "Below 120" leaves out a month that had just 120, and "at most 120" takes it in.
    if (lim?.on === "values")
      for (const [key, of1] of Object.entries(SIDES)) {
        const n = real.filter((m) => of1(m.v!, lim)).length,
          single = lim.low === lim.high;
        if (n && (single ? key !== "in" && key !== "out" : !key.endsWith(":at")))
          out.push({ key, value: n, dp: 0, says: `${SIDES_SAY[key as Side]} ${lim.name}`, of: real.length });
      }
    return out;
  },
  draw,
  tile: draw,
  count(g, short) {
    const said1 = countOf(g, short);
    const level = shapeOf(g) === "lines" ? midsOf(g).length : 0,
      rate = midWord(g) === "overall",
      flat = downOf(g) ? "upright" : "level";
    if (!level) return said1;
    return [
      said1,
      rate
        ? level > 1
          ? `${cap(flat)} lines are overall rates`
          : `The ${flat} line is the overall rate`
        : level > 1
          ? `${cap(flat)} lines are ${midWord(g)}s of the stretch they cover`
          : `The ${flat} line is the ${midWord(g)} of the stretch it covers`,
    ]
      .filter(Boolean)
      .join(". ");
  },
  speak(g) {
    const mids = midsOf(g),
      rest = speakOf(g);
    if (!mids.length) return [...linksSaid(g, titleOf(g)).map((q) => `${q.big}: ${q.text}.`), rest].join(" ");
    const word = midWord(g).replace(/^./, (c) => c.toUpperCase()),
      gap = midGap(g, mids);
    if (gap) return `${midPart(g, mids[1]!)} against ${midPart(g, mids[0]!)}: ${gap} on average. ${rest}`.trim();
    return `${word}: ${mids.map((q) => [midName(g, q), midSaid(g, q)].filter(Boolean).join(" ")).join(". ")}. ${rest}`.trim();
  },
  table(g) {
    const sheet = tableOf(g),
      mids = midsOf(g),
      word = midWord(g).replace(/^./, (c) => c.toUpperCase());
    if (!mids.length) return sheet;
    if (shapeOf(g) !== "lines") {
      const own = [word, ...mids.map((q) => midSaid(g, q))];
      // Rows without names get a column in which the average has one.
      return sheet.heads.length > mids.length
        ? { ...sheet, rows: [own, ...sheet.rows] }
        : { ...sheet, heads: ["", ...sheet.heads], rows: [own, ...sheet.rows.map((r) => ["", ...r])] };
    }
    // A row or a column of the table for each stretch, in the table's own direction.
    const parts = [...new Set(mids.map((q) => midPart(g, q)))],
      down = names(g).some((n) => n && sheet.heads.slice(1).includes(n)) || names(g).length === 1,
      of = (row: number, part: string) => {
        const q = mids.find((m) => m.row === row && midPart(g, m) === part);
        return q ? midSaid(g, q) : "";
      };
    return down
      ? { ...sheet, rows: [...sheet.rows, ...parts.map((part) => [`${word}, ${part}`, ...names(g).map((_, r) => of(r, part))])] }
      : {
          ...sheet,
          heads: [...sheet.heads, ...parts.map((part) => `${word}, ${part}`)],
          rows: sheet.rows.map((r) => [...r, ...parts.map((part) => of(names(g).indexOf(r[0] ?? ""), part))]),
        };
  },
  press(g, k) {
    const all = marksOf(g).length,
      q = k < all ? undefined : midsOf(g)[k - all];
    if (q)
      return {
        title: midName(g, q),
        rows: [
          { text: `${midWord(g).replace(/^./, (c) => c.toUpperCase())} ${midSaid(g, q)}` },
          { text: `Of ${number(q.n)} ${plural(shapeOf(g) === "lines" ? "reading" : one(g), q.n)}` },
        ],
      };
    return pressOf(g, k);
  },
  own(g) {
    const all = marksOf(g).filter((m) => m.v !== null);
    if (shapeOf(g) === "dates" || !all.length) return "What happened, and when";
    if (g.col("v")?.type === "date") return `The dates of each ${one(g)}`;
    if (shapeOf(g) === "cloud") {
      const t = [g.name("v"), g.name("at")].map((n) => measured(n).name);
      return t.every((n) => n && n.split(/\s+/).length < 6 && !/\d/.test(n)) ? `${cap(t[0]!)} against ${low(t[1]!)}` : "How the two go together";
    }
    const top = all.reduce((a, m) => (m.v! > a.v! ? m : a)),
      n = g.r.set?.unnamed ? "" : (names(g)[top.row] ?? "");
    // A name with a number in it, "30 cm", would look like a reading.
    return n && !/\d/.test(n) && n.split(/\s+/).length < 9 ? `${n} was the highest` : "The highest and the rest";
  },
  means(g, { title = "" }) {
    const why = notTheEnd(g, title) ?? notThere(g, title) ?? countDenied(g, title) ?? reachDenied(g, title);
    return why ? [{ rule: "M11", what: why }] : [];
  },
};
/** The words a title counts them with. */
const SIDES_SAY: Record<Side, string> = {
  past: "past over above more exceeded beyond",
  short: "under below short less fewer missed",
  "past:at": "at least reached met hit more",
  "short:at": "at most within no more kept met",
  in: "inside within in between",
  out: "outside out",
};
/** Names that a reader can read, beside every row or line: "Baseline", "Town A". What such a row is needs no saying, and a word for it can only be wrong. A code or a number, "P07", says nothing of the kind. */
const readable = (g: Graph): boolean =>
  !g.r.set?.unnamed && names(g).length > 1 && names(g).filter((q) => /\p{L}{3}/u.test(q)).length * 2 > names(g).length;
/** What one mark is, for the line under the title. */
function countOf(g: Graph, short: boolean): string {
  const shape = shapeOf(g),
    n = one(g),
    own = itsOwn(g, n);
  if (isTheirs(g)) return markSaid(g);
  if (pooled(g)) return `${short ? "Dots" : "Small dots"} are ${behind(g)}${crowd(g) ? ", larger where several agree" : ""}`;
  // The best of several goes: nobody would guess it, and a reader who opens the file finds more readings than dots.
  if (set<string>(g, "best", "")) return `Each dot is ${set<string>(g, "best", "")}`;
  if (shape === "lines" && !downOf(g) && namedSaid(g)) return namedSaid(g);
  const faint = quietRows(g).size;
  if (faint) return `Faint lines are the other ${faint}${/^lines?$/i.test(n) ? "" : ` ${plural(n, faint)}`}`;
  // With a single row nobody needs telling what a row is, and its two marks would be read as two of them.
  if (["pairs", "sides", "dots"].includes(shape) && names(g).length < 2) return "";
  if (shape === "dots" && inTitle(g, "total"))
    return `The rows add up to ${show(
      g,
      marksOf(g).reduce((a, m) => a + (m.v ?? 0), 0),
    )}`;
  // A mark that nobody has a word for goes without one.
  if (!g.name("row") && !["shares", "whole"].includes(shape)) return "";
  if (own === n && set<string>(g, "each", "") !== "dot" && ["lines", "pairs", "sides", "dots", "dates"].includes(shape) && readable(g)) return "";
  // Many readings stand too close for a dot each, and then the line alone shows them.
  if (shape === "lines" && (names(g).length < 2 || set<string>(g, "each", "") === "dot") && g.val("at").length / Math.max(1, names(g).length) > 16)
    return `Each point on the line is one ${n}`;
  if (shape === "lines") return names(g).length < 2 || set<string>(g, "each", "") === "dot" ? `Each dot is one ${n}` : `Each line is one ${own}`;
  if (shape === "pairs") return `Each line is one ${own}`;
  if (shape === "sides") return `Each row is one ${n}`;
  if (shape === "shares")
    return marksOf(g).every((m) => !set(g, "pct", false) && !!m.of && m.of <= 100)
      ? counted(g)
        ? `Each thin line is one ${counted(g)}; the coloured ones make up the share`
        : "The coloured lines make up the share"
      : "Each thin line is 1%";
  if (shape === "whole")
    return whole1(g)
      ? `The rows add up to ${show(g, sumOf(g))}${wholeSaid(g) ? ` of the ${show(g, wholeSaid(g)!)}` : ""}`
      : hundred(g)
        ? "The parts of each add up to 100%"
        : "";
  return `Each dot is one ${shape === "dots" ? own : n}`;
}
function speakOf(g: Graph): string {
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
}
function tableOf(g: Graph): Sheet {
  const all = marksOf(g),
    shape = shapeOf(g),
    name = g.name("row") ? g.name("row").replace(/^./, (c) => c.toUpperCase()) : "Name";
  if (shape === "cloud" || shape === "dates") {
    const some = all.filter((m) => m.at !== null).slice(0, 60);
    return {
      heads: [name, g.name("at") || "Date", ...(shape === "cloud" ? [g.name("v")] : [])],
      rows: some.map((m, i) => [names(g)[m.row] || String(i + 1), place(g, m.at), ...(shape === "cloud" ? [m.v === null ? "" : exact(g, m)] : [])]),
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
}
function pressOf(g: Graph, k: number): Readout {
  const m = marksOf(g)[k];
  if (!m) return { title: "", rows: [] };
  const shape = shapeOf(g);
  if (shape === "dates") return { title: names(g)[m.row] ?? "", rows: [{ text: place(g, m.at) }] };
  if (shape === "cloud")
    return {
      title: names(g)[m.row] || `One ${one(g)}`,
      rows: [{ text: `${g.name("at")}: ${place(g, m.at)}` }, { text: `${g.name("v")}: ${exact(g, m)}` }],
    };
  if (g.r.set?.unnamed)
    return {
      title: `One ${one(g)}`,
      rows: marksOf(g)
        .filter((q) => q.row === m.row && q.v !== null)
        .map((q) => ({ text: `${place(g, q.at)}: ${exact(g, q)}` })),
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
}
/** Whether two names share a word: "step size" and "Step size h". */
export const akin = (a: string, b: string): boolean => {
  const words = (t: string) => (low(t).match(/\p{L}{3,}/gu) ?? []).map((w) => w.toLowerCase().replace(/s$/, ""));
  return words(a).some((w) => words(b).includes(w));
};
/** A number with all there is to say of it: "46 of 52 (88%)". */
function sayAll(g: Graph, m: One): string {
  if (shapeOf(g) === "shares") {
    const pct = set(g, "pct", false) ? `${number(share(g, m)!, set(g, "dp", 0))}%` : percent(share(g, m)!);
    return m.of ? (set(g, "pct", false) ? `${pct} of ${number(m.of)}` : `${number(m.v!)} of ${number(m.of)} (${pct})`) : pct;
  }
  const total = shapeOf(g) === "whole" && unitOf(g) !== "%" ? outOf(g, m.row) : 0;
  return total ? `${exact(g, m)} (${percent((100 * m.v!) / total)})` : exact(g, m);
}
