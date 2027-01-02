import { nounIn, personFirst, rowsOwn, stepsAcross } from "./asked-along";
import { belowSaid, isBelow } from "./below";
import { leftInView, type LeftOut } from "./left-said";
import { twoTimes } from "./luck-time";
import { isRest, type Numbers } from "./asked-numbers";
import { type AskedPlan, bare, type Cant, isCant, listed, meant, mostLines, tooMany } from "./asked-plan";
import { has } from "./col";
import { mean, median } from "@/components/graphs/draw/scale";
import { date, number, plural } from "@/components/graphs/draw/text";
import { akin } from "./forms/asked";
import { thereOrNot } from "./forms/yes-no";
import { esc, dayText, isUnit, monthOf, normaliseUnit, parseDay, plainName, squash, withUnit } from "./num";
import { saysOut } from "./text";
import { unitInName } from "./units";
import type { Paper } from "./paper";
import { dayFits, hoursOf, momentsIn, nightOf, pastMidnight, timesOfDay } from "./asked-day";
import { type Along, clockSaid, colons, timeOf, unclear } from "./clock";
import { type Clock, written } from "./written";
import { codedPeople, personLike } from "./person";
import { namesRow } from "./serial";
import { lineEach, severalIn, ticksIn, YES } from "./several";
import type { Col, Table } from "./table";

/** Readings drawn behind an average, at most. With more than this the averages stand alone. */
const READINGS = 600;

/** Of a line with more places than this a missing one is narrower than the line itself, and nobody sees the gap. */
const SEEN_GAPS = 400;

/** One number to be: a row of the file, and which of the measured columns it is read from. */
type Entry = { i: number; k: number; row: number; at: number };

/** The numbers code works out of a long file, as `file` asks: the rows left out, the step of a date, the split, and the sum. */
/**
 * Dots have one number for each thing compared. Where a second column splits each of them, words remembered in silence and with songs for each of two tasks, a row
 * of the picture has a number for either, side by side: averaging one of the two columns away would mix what the plan keeps apart.
 */
export function splitBoth<P extends AskedPlan>(p: P, paper: Paper): P | Cant {
  const q = p.file;
  // Two groups after five minutes and after a week, with a column for each time: a line of two points for each group is a pair, first and later.
  if (p.kind === "lines" && q.y.length === 2 && squash(q.table) && !squash(q.x)) {
    const heads = q.y.map((y) => squash(q.called.find((c) => bare(c.value) === bare(y))?.name ?? y).replace(/_/g, " "));
    if (twoTimes(heads)) return { ...p, kind: "pairs", across: [] };
  }
  // The line of a pair joins a before and its after. Where a plan has the two times as its rows and two floors as the ends, the two change places: each line is one floor.
  if (p.kind === "pairs" && squash(q.table) && squash(q.x) && squash(q.by)) {
    const at = tableOf(paper.m.tables, q.table),
      ends = at && columnOf(at, q.x),
      rows = at && columnOf(at, q.by),
      said = (c: Col): string[] =>
        [...new Set(c.raw.map((r) => bare(r)).filter(Boolean))].map((v) => q.called.find((k) => bare(k.value) === v)?.name ?? v);
    if (ends && rows && ends !== rows && kindsIn(rows) === 2 && twoTimes(said(rows)) && !twoTimes(said(ends))) return { ...p, file: otherWay(q) };
  }
  const t =
      ["dots", "shares"].includes(p.kind) && squash(q.table) && squash(q.x) && squash(q.by) && q.how !== "each"
        ? tableOf(paper.m.tables, q.table)
        : undefined,
    x = t && columnOf(t, q.x),
    by = t && columnOf(t, q.by);
  if (!t || !x || !by || x === by) return p;
  const held = (a: Col, b: Col): boolean => {
      const one = new Map<string, string>();
      return a.raw.every((r, i) => {
        const [k, v] = [bare(r), bare(b.raw[i] ?? "")];
        if (!k || !v) return true;
        if (!one.has(k)) one.set(k, v);
        return one.get(k) === v;
      });
    },
    few = (c: Col): boolean => kindsIn(c) === 2 || kindsIn(c) === 3;
  // Each town lies in one region, so the towns are the rows whether the region is said or not.
  if (held(x, by)) return { ...p, file: { ...q, by: "" } };
  if (held(by, x)) return { ...p, file: { ...q, x: "" } };
  if (p.kind === "dots" && (few(x) || few(by))) return { ...p, kind: "sides", across: [], file: few(by) ? otherWay(q) : q };
  return {
    cant: `"${p.kind}" has one ${p.kind === "dots" ? "number" : "share"} for each thing compared, and "${x.name}" with "${by.name}" makes ${kindsIn(x) * kindsIn(by)} of them. Name the things compared in "by" alone and leave x "", or ask for "sides" or "lines".`,
  };
}
/**
 * "I removed one who entered 60 months": a row that the write-up says was left out stays out of an average, a count or a sum, whether the plan says so or not. Where more
 * of the write-up's numbers are borne out with it in, the sentence was about something else: a test case that ends in "rejected with message" is still one of the twelve.
 * A picture with a mark for each reading shows it all the same: one left out of a fit was still measured, and a place with no number is a gap in the line.
 */
export function fromFile(p: AskedPlan, paper: Paper): Numbers | Cant {
  const apart = answerByAnswer(p, paper);
  if (apart) return apart;
  if (p.file.how === "each") return numbersIn(p, paper, new Set());
  const all = numbersIn(p, paper, new Set()),
    left = new Set(tableOf(paper.m.tables, p.file.table)?.left.map((l) => l.row));
  if (!left.size) return all;
  const less = numbersIn(p, paper, left);
  if (isCant(less)) return all;
  if (isCant(all)) return less;
  const text = ("wrote" in paper.m ? paper.m.wrote : undefined) ?? paper.m.text;
  return borne(all, text) > borne(less, text) ? all : less;
}
/**
 * A question where people tick all that apply, or the themes of a comment, several to a cell: each is counted once for everybody who gave it. Such counts overlap, so
 * they are never the parts of a whole, and a share of them is out of the people and not out of the answers.
 */
function answerByAnswer(p: AskedPlan, paper: Paper): Numbers | Cant | null {
  const q = p.file,
    t = tableOf(paper.m.tables, q.table),
    c = t && [q.x, q.by].flatMap((n) => (squash(n) ? [columnOf(t, n)] : [])).find((c) => c && severalIn(c)),
    counts = q.how === "count" || (!q.how && !q.y.length),
    shares = p.kind === "shares" && (counts || (q.how === "share" && !q.values.length));
  if (!t || !c || (!counts && !shares)) return null;
  if (p.kind === "whole")
    return { cant: `One cell of "${c.name}" can hold several answers, so their counts overlap and are no parts of a whole. Ask for "dots" instead.` };
  const s = severalIn(c)!,
    left = leftIn(t, q.leaveOut, []);
  if (isCant(left)) return left;
  const people = left.rows.filter((i) => s.of[i]!.length).length,
    n = fromFile({ ...p, file: { ...q, how: "count", y: q.y.filter((n) => columnOf(t, n) !== c), values: [] } }, {
      ...paper,
      m: { ...paper.m, tables: paper.m.tables.map((o) => (o === t ? lineEach(t, c, s) : o)) },
    } as Paper);
  if (isCant(n)) return n;
  if (shares && n.at)
    return {
      cant: `Shares of "${c.name}" go by one column. For one answer in several groups put it in "values" and "${c.name}" in "y", with "how": "share".`,
    };
  const all = n.v.reduce<number>((a, v) => a + (v ?? 0), 0);
  return {
    ...n,
    notes: [
      ...n.notes,
      ...(all > people ? [`One row can have several of these, so the counts add up to ${number(all)}, from ${number(people)} rows.`] : []),
    ],
    ...(shares ? { of: n.v.map(() => people) } : {}),
  };
}
/** How many of the write-up's numbers the picture's own bear out: its averages, or what it counted or added up, by itself and all together. */
function borne(n: Numbers, text: string): number {
  const cells = new Map<string, number[]>();
  n.v.forEach((v, i) => {
    const k = `${n.row[i]}|${n.at?.v[i] ?? ""}`;
    if (v !== null) cells.set(k, [...(cells.get(k) ?? []), v]);
  });
  const added = !["average", "median"].includes(n.how ?? ""),
    own = [...cells.values()].map((l) => (n.how === "median" ? median(l) : mean(l)));
  if (added) own.push(own.reduce((a, v) => a + v, 0));
  return new Set(
    written(text)
      .filter((w) => (added || w.dp > 0 || Math.abs(w.v) > 9) && own.some((v) => Math.abs(Math.abs(v) - Math.abs(w.v)) <= 0.5 * 10 ** -w.dp + 1e-9))
      .map((w) => w.v),
  ).size;
}
function numbersIn(p: AskedPlan, paper: Paper, away: ReadonlySet<number>): Numbers | Cant {
  // One whole split into parts has nothing but its parts: they are the same whether they came as x or as by.
  const q = p.kind === "whole" && !p.file.x && p.file.y.length < 2 ? { ...p.file, x: p.file.by, by: "" } : p.file,
    t = tableOf(paper.m.tables, q.table);
  if (!t) return { cant: `There is no table called "${q.table}".` };
  const cols: Record<string, Col> = {},
    Y: Col[] = [],
    text = ("wrote" in paper.m ? paper.m.wrote : undefined) ?? paper.m.text;
  for (const [said, part] of [...q.y.map((n) => [n, "y"] as const), ...(["x", "by", "over"] as const).map((n) => [q[n], n] as const)]) {
    if (!squash(said)) continue;
    const c = columnOf(t, said);
    if (!c)
      return {
        cant: `The file has no column called "${said}", given for ${part}. Its columns are ${listed(
          t.cols.filter((x) => !x.made).map((x) => x.name),
          12,
        )}.`,
      };
    if (part !== "y") cols[part] = c;
    else if (!Y.includes(c)) Y.push(c);
  }
  let clock: Clock | undefined, clockAt: Along | undefined, day: Col | undefined;
  if (!["count", "share"].includes(q.how) && Y.length && Y.every(isClock)) {
    const as = clockSaid(
      Y.flatMap((c) => c.raw),
      `${p.measure}. ${Y.map((c) => c.name).join(". ")}`,
      text,
    );
    if (!as) return unclear(Y[0]!.raw.find((r) => /:/.test(r)) ?? "");
    Y.forEach((c, k) => (Y[k] = inClock(c, as)));
    if (!squash(q.over) && !squash(q.times)) clock = as;
  }
  // "0:30", "1:00" and "2:00" along the bottom stand as far apart as they are.
  if (cols.x && ["lines", "cloud"].includes(p.kind) && isClock(cols.x) && clockSaid(cols.x.raw, `${p.acrossName}. ${cols.x.name}`, text) === "min") {
    cols.x = inClock(cols.x, "min");
    clockAt = "min";
  } else if (["lines", "cloud"].includes(p.kind) && !["count", "share", "sum"].includes(q.how)) {
    const both = momentsIn(t, cols.x, cols.by),
      night = !both && p.kind === "lines" && timesOfDay(cols.x) && !cols.by ? nightOf(cols.x) : null;
    if (both) {
      cols.x = both.x;
      delete cols.by;
      if (both.by) cols.by = both.by;
      day = both.day;
    } else if (night) {
      cols.x = { ...cols.x!, type: "number", dp: 4, num: night };
      clockAt = "day";
    } else if (p.kind === "lines" && timesOfDay(cols.x) && !cols.by && pastMidnight(cols.x)) {
      return {
        cant: `The times under "${cols.x.name}" run on past midnight, and no full date stands beside them, so they can't stand along one line. Draw another part of the file.`,
      };
    } else if (timesOfDay(cols.x)) {
      // 06:00, 10:01 and 22:06 along the bottom stand as far apart as they are. Even steps keep their own names.
      const c: Col = cols.x,
        h = c.raw.map((s) => (squash(s) ? hoursOf(s) : NaN)),
        l = [...new Set(h.filter((v) => !Number.isNaN(v)))].sort((a, b) => a - b),
        gaps = l.slice(1).map((v, i) => v - l[i]!);
      if (l.length > 2 && Math.max(...gaps) > Math.min(...gaps) * 1.02) {
        cols.x = { ...c, type: "number", dp: 4, num: Float64Array.from(h) };
        clockAt = "h";
      }
    }
  }
  // "5 min", "10 min" and "60 min": each step along the bottom has a column of its own.
  const wide = p.kind === "lines" && (!cols.x || (!cols.by && !cols.x.num && cols.x.type !== "date")) ? stepsAcross(Y, p.acrossName, text) : null;
  if (wide) {
    if (cols.x && !cols.by) cols.by = cols.x;
    delete cols.x;
    if (wide.clockAt) clockAt = wide.clockAt;
  }
  // "Position 1", "Position 2" and "Position 3" are goes at one reading, where the plan asks for their average and speaks of none of them by itself.
  let goes = wide ? null : goesIn(p, Y, cols);
  const several = Y.length > 1 && !goes && !wide;
  // A row holds two or three numbers side by side. With five rooms in x and two bands in by, the bands are the sides and each room is a row.
  if (["pairs", "sides"].includes(p.kind) && !several && cols.x && cols.by && kindsIn(cols.x) > 3 && kindsIn(cols.by) < 4)
    [cols.x, cols.by] = [cols.by, cols.x];
  if (p.kind === "whole" && !several && cols.x && cols.by && wholesInX(t, cols.x, cols.by, Y[0], q.leaveOut, p, text))
    [cols.x, cols.by] = [cols.by, cols.x];
  if (p.kind === "dates" && !Y.length && !cols.by) {
    const name = eventName(t, q.leaveOut, cols.x);
    if (name) cols.by = name;
  }
  const { x, by, over } = cols;
  let how = q.how || (Y.length ? "each" : "count");
  // A dated event has its name and its day, and nothing was measured.
  if (!Y.length && how !== "count" && p.kind !== "dates") return { cant: `"${how}" needs a column in y.` };
  if (p.kind === "dates" && !Y.length && !by) return { cant: 'Dated events need the column that names each event in "by".' };
  if (["lines", "cloud", "dates"].includes(p.kind) && !x && !wide)
    return {
      cant: `"${p.kind}" needs a column in x.${p.kind === "lines" && Y.length === 2 ? ' For one number in each of two columns, first and later, use "pairs".' : ""}`,
    };
  const words = ["count", "share"].includes(how) ? undefined : Y.find((c) => !c.num);
  if (words) return { cant: `The column "${words.name}" holds words, so it has no ${how === "each" ? "numbers to draw" : how}.` };
  const dated = ["count", "share"].includes(how) ? undefined : Y.find((c) => c.type === "date"),
    days = !!dated && how === "each" && !over && ["pairs", "sides"].includes(p.kind) && Y.every((c) => c.type === "date");
  if (dated && !days)
    return {
      cant: `The column "${dated.name}" holds dates, and a scale of amounts has no place for them. Dates stand in x, or two columns of them are "pairs", such as a planned day and the actual one.`,
    };
  if (several && ["cloud", "dates"].includes(p.kind)) return { cant: `"${p.kind}" takes one column in y, and there are ${Y.length}.` };
  const rate = rateOf(q, how, over);
  if (isCant(rate)) return rate;

  const left = leftIn(
    t,
    q.leaveOut,
    Y.length > 1 ? Y : [],
    p.kind === "lines" && cols.x ? { at: cols.x, of: Y.flatMap((y) => (y ? [y] : [])) } : undefined,
  );
  if (isCant(left)) return left;
  const { gone } = left,
    out1 = left.rows.filter((i) => away.has(i)).length;
  let kept = left.rows.filter((i) => !away.has(i));
  // Three questions about one thing, or one athlete's six sprints. Where several rows of the file stand together each is somebody, whose own average is their number.
  const mine: { of: string[]; partly: number; cols: readonly Col[]; lost: number } = { of: [], partly: 0, cols: [], lost: 0 };
  if (goes) {
    const places = new Set(kept.map((i) => [x, by].map((c) => bare(c?.raw[i] ?? "")).join("|"))).size;
    if (kept.length >= 3 * places || (["pairs", "sides"].includes(p.kind) && x && kindsIn(x) > 3)) {
      const one = rowsOwn(Y, kept, how, gone);
      mine.of = Y.map((c) => headed({ ...c, unit: undefined }, t));
      mine.partly = one.partly;
      mine.cols = [...Y];
      // A swatch that went missing leaves its two fellows their average, so one reading is out and no row.
      const there = (c: Col, i: number): boolean => has(c, i) && !gone(c, i);
      mine.lost = kept.filter((i) => Y.some((c) => there(c, i))).reduce((a, i) => a + Y.filter((c) => !there(c, i)).length, 0);
      Y.splice(0, Y.length, one.col);
      goes = null;
    }
  }
  // What names each row of the picture, and what runs across it. Columns side by side are the lines or the rows of a picture, or the numbers across each of its rows.
  // Six checks before and after a change, or four questions with the old leaflet and the new: each column is a row, and what splits them stands side by side in it.
  const splitBy = x && by ? undefined : (by ?? x),
    turned =
      several &&
      how !== "each" &&
      ["pairs", "sides"].includes(p.kind) &&
      !!splitBy &&
      turnsRound(
        Y,
        splitBy,
        kept,
        namesFor(
          q,
          text,
          Y.map((c) => c.name),
        ),
        text,
      ),
    over1 = several && !turned && ["pairs", "sides", "whole"].includes(p.kind),
    sideways = ["lines", "pairs", "sides", "whole", "cloud", "dates"].includes(p.kind),
    across = !over1 && !turned && sideways ? x : undefined,
    called = over1 ? (by ?? x) : (by ?? (across ? undefined : x)),
    // Two numbers for each of 27 students and no name for any of them, or only their codes: each row of the file is a row of the picture, and prints no name.
    unnamed = over1 && how === "each" && (!called || onlyCodes(t, called, kept)),
    named = unnamed ? undefined : called;
  let half = 0,
    single = 0;
  if (unnamed) {
    const there = (c: Col, i: number): boolean => has(c, i) && !gone(c, i),
      both = kept.filter((i) => Y.every((c) => there(c, i))),
      some = kept.filter((i) => Y.some((c) => there(c, i))),
      // "4.35 for importance and 2.97 for performance": the averages of everybody who answered each, and not only of those who answered both.
      said = written(`${p.finding}. ${p.title}. ${text}`).filter((w) => w.text.replace(/\D/g, "").replace(/^0+/, "").length > 2),
      given = (rows: readonly number[]): number =>
        Y.filter((c) => {
          const l = rows.flatMap((i) => (there(c, i) ? [c.num![i]!] : []));
          return l.length > 2 && said.some((w) => Math.abs(mean(l) - w.v) <= 0.5 * 10 ** -w.dp + 1e-9);
        }).length;
    if (some.length > both.length && both.length > 2 && ["pairs", "sides"].includes(p.kind) && given(some) > given(both))
      single = some.length - both.length;
    const whole = single ? some : both;
    half = kept.length - whole.length;
    kept = whole;
    if (!kept.length) return { cant: "No row of the file has a number in every one of those columns." };
  }
  if (several && !over1 && !turned && named)
    return {
      cant: `${Y.length} columns in y are ${Y.length} things compared already, so "${named.name}" can't split them too.${p.kind === "dots" && Y.length < 4 && how !== "each" ? ` Two or three numbers beside each other in each row are "sides".` : ""}`,
    };
  if (over1 && by && x)
    return { cant: `With ${Y.length} columns in y the rows are named by one column, and there are two, "${x.name}" and "${by.name}".` };
  const heads = several
    ? headings(
        Y,
        [...p.strong, p.note.on, p.title],
        namesFor(
          q,
          text,
          Y.map((c) => c.name),
        ),
        [p.measure, p.finding, text],
      )
    : [];
  if (isCant(heads)) return heads;
  const N =
    several && !over1
      ? { names: heads, of: () => 0, inOrder: false }
      : unnamed
        ? placed(kept)
        : named
          ? levelsOf(named, kept, [...p.strong, p.note.on, p.title], namesFor(calledIn(q, named, x, by), text))
          : { names: [""], of: () => 0, inOrder: true };
  if (isCant(N)) return N;
  if (p.kind === "lines" && N.names.length > mostLines(N.names, p.strong))
    return {
      cant: `${named ? `The column "${named.name}" has ${N.names.length} values` : `There are ${N.names.length} columns in y`}, and lines are split into ${tooMany(N.names, p.strong)}.`,
    };
  // With a mark for each row of the file there is no step to gather them by.
  const A: Places | Cant | null = wide
    ? {
        of: () => 0,
        dp: wide.dp,
        ...(wide.date ? { date: true } : {}),
        ...(wide.steps ? { steps: wide.steps } : {}),
        ...(wide.said ? { said: wide.said } : {}),
      }
    : over1
      ? { of: () => 0, dp: 0, steps: heads }
      : turned
        ? stepsIn(splitBy!, kept, [...p.strong, p.title], namesFor(calledIn(q, splitBy!, x, by), text))
        : across
          ? p.kind === "lines" || p.kind === "cloud" || p.kind === "dates"
            ? placesIn(across, how === "each" || (p.kind === "dates" && !Y.length) ? "" : q.step, kept, namesFor(calledIn(q, across, x, by), text))
            : stepsIn(across, kept, [...p.strong, p.title], namesFor(calledIn(q, across, x, by), text))
          : null;
  if (A && isCant(A)) return A;
  // Twelve stops of a walk are 1 to 12 in the one file, and how far out each stands is in the other: "0.4 km" for stop 2.
  const far = A && across?.num && !A.steps && !A.date && ["lines", "cloud"].includes(p.kind) ? placesCalled(q, across, kept, t, paper) : null;
  if (far?.at && A) Object.assign(A, { of: (i: number) => far.at!.get(across!.num![i]!) ?? null, dp: far.dp });
  if (p.kind === "cloud" && x && !x.num) return { cant: `The column "${x.name}" holds words, and a cloud needs numbers both ways.` };

  const found = kept.flatMap((i) =>
      (Y.length > 1 ? Y : [undefined]).flatMap((_, k): Entry[] => {
        const row = several && !over1 ? k : N.of(i),
          at = wide ? wide.v[k]! : over1 ? k : A ? A.of(i) : 0;
        return row < 0 || at === null ? [] : [{ i, k, row, at }];
      }),
    ),
    // What a rate is worked out of needs both its numbers.
    under = (i: number): number | null => (over ? (over.num && has(over, i) ? over.num[i]! : null) : 1),
    // Whether by the plan or by the write-up's own sum, "2.3 kg of 9.48 kg": what each rate was divided by.
    per = (i: number): number | null =>
      over
        ? under(i)
        : Y.length === 1 && Y[0]!.work
          ? Number(/ of (\d[\d,]*(?:\.\d+)?)/.exec(Y[0]!.work.each[i] ?? "")?.[1]?.replace(/,/g, "")) || null
          : null,
    top = ({ i, k }: Entry): number | null => (Y[k]?.num && has(Y[k]!, i) && !gone(Y[k]!, i) ? Y[k]!.num![i]! : null),
    value = (e: Entry): number | null => {
      const v = top(e),
        u = under(e.i);
      return v === null || !u ? null : (v / u) * rate.times;
    };
  // "The fastest clean tempo rose from 74 to 98": the finding's own numbers are the best of each week, and not the middle of them.
  const best =
      !over && Y.length === 1 && ["each", "average", "median"].includes(how) && ["lines", "dots"].includes(p.kind)
        ? bestMeant(groupsOf(found), value, p)
        : null,
    rows = best?.rows ?? found;
  if (best) how = "each";
  if (!rows.length) return { cant: "Nothing is left in the file once those rows are left out." };
  const cells = groupsOf(rows);
  // "One mark for each" where several stand in one place: the finding's own numbers say that the middle of them was meant, and every one of them is drawn behind it.
  if (how === "each" && ["dots", "lines"].includes(p.kind)) how = middleMeant(cells, value, p) ?? how;
  // Two wells at every strength, or three practices in a week: the same thing measured again, unless a column of the file says that they are different things.
  const split1 = how === "each" && p.kind === "lines" ? apartBy(t, cells, [...Y, ...Object.values(cols)]) : null;
  if (split1 === "") how = "average";
  const empty = Y.length === 1 && !["count", "share"].includes(how) ? rows.filter((e) => top(e) === null && !isBelow(Y[0]!, e.i)).length : 0,
    // A break in a line of single readings can be seen. What an average or a sum passes over can't, and nor can a dot that isn't there.
    passed = (): number =>
      ["count", "share"].includes(how) ||
      (p.kind === "dates" && !Y.length) ||
      // A sheet that writes no nought anywhere leaves a cell blank where there was none, and a sum is the same with it or without.
      (how === "sum" && !over && !Y.some((c) => c.num!.includes(0)))
        ? 0
        : cells.reduce(
            (a, c) =>
              a +
              (p.kind === "lines" && cells.length < SEEN_GAPS && !c.is.some((e) => value(e) !== null)
                ? 0
                : c.is.filter(
                    (e) =>
                      value(e) === null && under(e.i) !== 0 && !isBelow(Y[e.k]!, e.i) && (Y.length > 1 || !(has(Y[e.k]!, e.i) && gone(Y[e.k]!, e.i))),
                  ).length),
            0,
          ),
    without = (blank: number, passed = 0): string[] =>
      leftRows(t, q, {
        x,
        by,
        along: p.kind === "lines",
        Y,
        away: left.rows.filter((i) => away.has(i)),
        nought,
        blank: blank + (Y.length > 1 ? 0 : passed),
        parts: mine.cols,
        cells: Y.length > 1 ? passed : mine.lost,
        of: rows.length * Math.max(1, mine.cols.length),
        text,
        how,
      }).flatMap(leftInView),
    // A reading that was left out on purpose stands in the file, and is told as left out.
    missed = goes || wide ? rows.filter((e) => top(e) === null && !(has(Y[e.k]!, e.i) && gone(Y[e.k]!, e.i))).length : 0,
    // A reading without its place along the bottom stands nowhere on the picture.
    nowhere = A && across && !over1 ? kept.filter((i) => A.of(i) === null && !has(across, i) && (!Y.length || Y.some((c) => has(c, i)))).length : 0,
    nought = over ? new Set(rows.filter((e) => under(e.i) === 0 && top(e) !== null).map((e) => e.i)).size : 0,
    unit =
      over || rate.times !== 1 || (wide && Y.some((c) => c.unit && wide.said?.some((s) => s.endsWith(c.unit!))))
        ? undefined
        : goes
          ? Y.find((c) => c.unit)?.unit
          : Y.every((c) => c.unit === Y[0]?.unit)
            ? Y[0]?.unit
            : undefined,
    most = (l: readonly (number | null)[]): number => Math.max(0, ...l.map((v) => Math.abs(v ?? 0))),
    // A number divided by another has as many figures as anybody asks for: five of them are enough to print from.
    fine = (l: readonly (number | null)[]): number =>
      over || rate.times !== 1 ? Math.max(0, Math.min(6, 4 - Math.floor(Math.log10(most(l) || 1)))) : Math.max(0, ...Y.map((c) => c.dp)),
    codes = ("codes" in N ? N.codes : undefined) ?? A?.codes,
    base = {
      names: N.names,
      inOrder: N.inOrder,
      ...(best ? { best: best.said } : {}),
      ...(unnamed
        ? {
            unnamed: true as const,
            ...(called ? { codeOf: Object.fromEntries(kept.map((i, k) => [bare(called.raw[i] ?? ""), String(k + 1)])) } : {}),
          }
        : {}),
      ...(codes ? { codes } : {}),
      ...(far
        ? { placed: { unit: far.unit, ...(far.at ? { as: Object.fromEntries([...far.at].map(([v, w]) => [bare(String(v)), String(w)])) } : {}) } }
        : {}),
      ...(several ? { headed: Object.fromEntries(Y.map((c, k) => [bare(c.name), heads[k]!])) } : {}),
      from: t.from,
      ...(unit && how !== "count" && how !== "share" ? { column: unit } : {}),
      called: {
        ...(turned
          ? { at: headed(splitBy!, t) }
          : far?.at
            ? { at: far.called }
            : x && !over1
              ? { at: `${headed(x, t)}${!x.unit && x.num ? tailIn(x, kept) : ""}` }
              : wide?.called
                ? { at: wide.called }
                : {}),
        ...(Y.length === 1 && !over && !mine.of.length ? { v: headed(Y[0]!, t) } : {}),
      },
      ...(clock ? { clock } : {}),
      ...(clockAt ? { clockAt } : {}),
      ...(day ? { moments: true as const } : {}),
      ...(single ? { every: true as const } : {}),
      ...(days ? { days: true as const } : {}),
      notes: [
        ...(["count", "share"].includes(how) ? [] : [...without(nowhere + half, passed()), ...Y.flatMap((c) => belowSaid(c, kept))]),
        ...(how === "count" ? without(0) : []),
        ...(t.recast ?? []),
        ...readAs(t, Y),
        ...whyOut(t, q.leaveOut, text),
        ...leftSaid(t, q.leaveOut, Y.length > 1 ? Y : [], { x, by, along: p.kind === "lines" }),
        ...(out1
          ? [
              empty
                ? `${number(out1 + empty)} rows are left out: ${number(out1)} as the write-up says, and ${number(empty)} with nothing under \u201c${headed({ ...Y[0]!, unit: undefined }, t)}\u201d.`
                : `${number(out1)} ${out1 === 1 ? "row is" : "rows are"} left out, as the write-up says.`,
            ]
          : []),
        ...(over
          ? [
              `Each number is ${how === "each" ? "" : "the total of "}${listed(Y.map((c) => plainName(c.name)))} divided by ${how === "each" ? "" : "the total of "}${plainName(over.name)}${rate.times === 1 ? "" : `, times ${number(rate.times)}`}.`,
            ]
          : []),
        ...(empty && !out1
          ? [
              `${number(empty)} ${empty === 1 ? "row has" : "rows have"} nothing under \u201c${headed({ ...Y[0]!, unit: undefined }, t)}\u201d, and ${empty === 1 ? "isn\u2019t" : "aren\u2019t"} drawn.`,
            ]
          : []),
        ...(missed ? [`The file has no number for ${number(missed)} of the ${number(rows.length)} readings.`] : []),
        ...(nowhere
          ? [
              `${number(nowhere)} ${nowhere === 1 ? "row has" : "rows have"} nothing under \u201c${headed({ ...across!, unit: undefined }, t)}\u201d, and ${nowhere === 1 ? "isn\u2019t" : "aren\u2019t"} drawn.`,
            ]
          : []),
        ...(single
          ? [
              `${number(single)} ${single === 1 ? "row has" : "rows have"} only ${Y.length > 2 ? "some of the numbers" : "one of the two numbers"}, and ${single === 1 ? "counts" : "count"} in ${Y.length > 2 ? "their averages" : "its average"}.`,
            ]
          : []),
        ...(half ? [`Left out: ${number(half)} with only ${Y.length > 2 ? "some of the numbers" : "one of the two numbers"}.`] : []),
        ...(nought
          ? [
              `${number(nought)} ${nought === 1 ? "row has" : "rows have"} nought for ${plainName(over!.name)}, and a rate can't be worked out from ${nought === 1 ? "it" : "them"}.`,
            ]
          : []),
      ],
    },
    place = (v: number[]) =>
      A
        ? {
            at: {
              v,
              dp: A.dp,
              ...(A.date ? { date: true } : {}),
              ...(A.steps ? { steps: A.steps } : {}),
              ...(A.said ? { said: A.said } : {}),
              ...(A.loose ? { loose: true as const } : {}),
            },
          }
        : {};
  const own =
    over && ["average", "median", "sum"].includes(how)
      ? ownRates(
          cells.map((c) => c.is.map((e) => ({ v: top(e), u: under(e.i) }))),
          how,
          rate.times,
          `${text}\n${p.finding}`,
        )
      : null;
  if (own)
    base.notes.splice(
      base.notes.indexOf(base.notes.find((s) => s.startsWith("Each number is "))!),
      1,
      `Each reading is ${listed(Y.map((c) => plainName(c.name)))} divided by ${plainName(over!.name)}${rate.times === 1 ? "" : `, times ${number(rate.times)}`}. The numbers are the ${how === "median" ? "middle" : "average"} of those.${own.other ? ` The total of one divided by the total of the other gives other numbers.` : ""}`,
    );

  // Each person's own average first, where the numbers of the write-up are the averages of those.
  const first =
    !over && Y.length === 1 && rate.times === 1 && (how === "average" || how === "median")
      ? personFirst(t, cells, (k, i) => value({ i, k: 0, row: cells[k]!.row, at: cells[k]!.at }), how, `${p.title}. ${p.finding}. ${text}`, [
          ...Y,
          ...Object.values(cols),
        ])
      : null;
  if (first) {
    base.notes.push(`Each ${first.noun}\u2019s own ${how} comes first, and the numbers are the averages of those.`);
    const every = first.own.flatMap((l, k) => l.map((v) => ({ row: cells[k]!.row, at: cells[k]!.at, v }))),
      few = every.length <= READINGS,
      l = few ? every : first.own.map((l, k) => ({ row: cells[k]!.row, at: cells[k]!.at, v: mean(l) }));
    return {
      ...base,
      row: l.map((q) => q.row),
      ...place(l.map((q) => q.at)),
      v: l.map((q) => q.v),
      dp: Math.min(fine(rows.map(value)) + 2, 6),
      ...(few ? { how: "average" as const, readingIs: first.noun } : {}),
    };
  }
  if (mine.of.length) {
    const who = rowsAre(q.rowIs, t, cells, text, Y).readingIs ?? whose(t, cells, [...Y, ...Object.values(cols)]).readingIs ?? "row";
    base.notes.push(
      `Each ${who}\u2019s number is the ${how === "median" ? "middle" : "average"} of ${listed(mine.of)}.${mine.partly ? ` ${number(mine.partly)} ${mine.partly === 1 ? "has" : "have"} only some of them.` : ""}`,
    );
  }
  if (p.kind === "dates" && !Y.length) {
    if (N.names.length < rows.length)
      return {
        cant: `"${named!.name}" names ${N.names.length} things and the file has ${rows.length} dated events. Put the column that names each event in "by".`,
      };
    return { ...base, inOrder: true, row: rows.map((r) => r.row), ...place(rows.map((r) => r.at)), v: rows.map(() => 1), dp: 0 };
  }
  if (how === "each") {
    const twice = p.kind === "cloud" || p.kind === "dates" ? [] : cells.filter((c) => c.is.length > 1);
    // A beam's table has a row for each side of a load, with one bending moment in both. It is one reading, printed twice.
    const same = twice.length > 0 && twice.every((c) => new Set(c.is.map(value).filter((x) => x !== null)).size === 1);
    // A machine that logs 1,368 readings along a stretch gives 8 of the places twice. The line goes through the average there.
    if (twice.length && p.kind === "lines" && (same || twice.length <= cells.length * 0.05)) {
      const v = cells.map((c) => {
        const l = c.is.map(value).filter((x) => x !== null);
        return l.length ? mean(l) : null;
      });
      if (same)
        base.notes.push(
          `${twice.length === 1 ? "One place stands" : `${number(twice.length)} places stand`} in more than one row, with the same number in each, and ${twice.length === 1 ? "is" : "are"} drawn once.`,
        );
      else
        base.notes.push(
          `${twice.length === 1 ? "One place holds" : `${number(twice.length)} places hold`} ${twice.every((c) => c.is.length === 2) ? "two readings" : "more than one reading"}, and the line goes through their average there.`,
        );
      return { ...base, row: cells.map((c) => c.row), ...place(cells.map((c) => c.at)), v, dp: fine(rows.map(value)) };
    }
    if (twice.length)
      return {
        cant: `Several rows of the file share one place (${cells.filter((c) => c.is.length > 1).length} times), so one mark can't be drawn for each. Ask for "average", "median" or "sum", or put ${split1 ? `"${split1}", which tells them apart,` : "the column that tells them apart"} in "by".`,
      };
    const v = rows.map(value);
    return {
      ...base,
      row: rows.map((r) => r.row),
      ...place(rows.map((r) => r.at)),
      v,
      dp: fine(v),
      ...(rows.some((r) => per(r.i)) ? { per: rows.map((r) => per(r.i)) } : {}),
    };
  }
  if ((own || !over) && how !== "sum" && (how === "average" || how === "median") && rows.filter((r) => value(r) !== null).length <= READINGS) {
    const v = rows.map(value);
    return {
      ...base,
      row: rows.map((r) => r.row),
      ...place(rows.map((r) => r.at)),
      v,
      dp: fine(v),
      ...(rows.some((r) => per(r.i)) ? { per: rows.map((r) => per(r.i)) } : {}),
      ...(cells.some((c) => c.is.length > 1)
        ? {
            how,
            ...(goes
              ? { ...(goes.one ? { readingIs: goes.one } : {}) }
              : { ...whose(t, cells, [...Y, ...Object.values(cols)]), ...rowsAre(q.rowIs, t, cells, text, Y) }),
          }
        : {}),
    };
  }
  // The parts of several wholes go from the most to the least, in one order for them all.
  if (p.kind === "whole" && A?.loose && A.steps) {
    const size = A.steps.map((_, k) =>
        cells
          .filter((c) => c.at === k)
          .reduce((a, c) => a + (Y.length && how !== "count" ? c.is.reduce((q, e) => q + (top(e) ?? 0), 0) : c.is.length), 0),
      ),
      order = A.steps.map((_, k) => k).sort((a, b) => Number(isRest(A.steps![a]!)) - Number(isRest(A.steps![b]!)) || size[b]! - size[a]! || a - b),
      to = new Map(order.map((k, i) => [k, i]));
    A.steps = order.map((k) => A.steps![k]!);
    for (const c of cells) c.at = to.get(c.at)!;
  }
  const each = { ...base, row: cells.map((c) => c.row), ...place(cells.map((c) => c.at)) };
  if (how === "share") {
    // An answer that nobody gave to one of six questions is no slip, as long as another of them has it.
    const has1 = (c: Col, v: string): boolean => !isCant(answersIn(c, kept, [v])),
      want = Y.map((c) =>
        answersIn(
          c,
          kept,
          q.values.filter((v) => has1(c, v) || !Y.some((o) => o !== c && has1(o, v))),
        ),
      ),
      lost = want.find(isCant);
    if (lost) return lost;
    const yes = (e: Entry) => [Y[e.k]!.raw[e.i] ?? "", wordOf(Y[e.k]!, e.i)].some((w) => (want[e.k] as Set<string>).has(bare(w)));
    const part = cells.map((c) => c.is.filter((e) => yes(e) && !gone(Y[e.k]!, e.i)).length),
      held = cells.map((c) =>
        c.is.filter((e) => !gone(Y[e.k]!, e.i) && (has(Y[e.k]!, e.i) || /[\p{L}\p{N}]/u.test(Y[e.k]!.raw[e.i] ?? "") || yes(e))),
      ),
      gave = held.map((l) => l.filter((e) => yes(e) || !gaveNone(Y[e.k]!, e.i))),
      answered = sharesTold(part, held, gave, `${text}\n${p.finding}`) ? held : gave,
      // "18 of 30" where three of the thirty cells are empty: the write-up has its share out of everybody.
      everyone = cells.map((c) => c.is.filter((e) => !gone(Y[e.k]!, e.i))),
      ours = sharesTold(part, everyone, answered, text) ? everyone : answered,
      of = ours.map((l) => l.length),
      silent = (ours === everyone ? ours : held).reduce((a, l) => a + l.length, 0) - of.reduce((a, n) => a + n, 0);
    const nothing = Y.length === 1 && ours !== everyone ? rows.filter((e) => !gone(Y[0]!, e.i)).length - held.reduce((a, l) => a + l.length, 0) : 0;
    // The 9 that stands for no answer in one of six questions leaves that one answer out, and not the teacher.
    const coded = Y.length > 1 ? cells.reduce((a, c) => a + c.is.filter((e) => gone(Y[e.k]!, e.i)).length, 0) : 0;
    each.notes = [...without(0, silent + Math.max(0, nothing) + coded), ...each.notes];
    if (silent) each.notes = [...each.notes, `Left out: ${number(silent)} who gave no answer.`];
    // A reader who counts the rows of the file finds one more than the picture has.
    if (nothing > 0)
      each.notes = [
        ...each.notes,
        `${number(nothing)} ${nothing === 1 ? "row has" : "rows have"} nothing under \u201c${headed({ ...Y[0]!, unit: undefined }, t)}\u201d, and ${nothing === 1 ? "isn\u2019t" : "aren\u2019t"} counted.`,
      ];
    const blank = ours === everyone ? ours.flat().filter((e) => !(Y[e.k]!.raw[e.i] ?? "").trim()).length : 0;
    if (blank)
      each.notes = [
        ...each.notes,
        `${number(blank)} ${blank === 1 ? "answer is" : "answers are"} left empty in the file, and ${blank === 1 ? "is" : "are"} counted among the others, as the write-up does.`,
      ];
    // Only a picture of shares draws a part beside its whole. On a line or a list of dots the number is the share itself, out of a hundred.
    if (p.kind !== "shares") return { ...each, v: part.map((v, i) => (of[i] ? (100 * v) / of[i]! : null)), dp: 1 };
    return { ...each, v: part, of, dp: 0, ...rowsAre(q.rowIs, t, cells, text, Y) };
  }
  // In a column of ticks, yes and no or 1 and 0, everybody has something: what is counted are the ticks.
  if (how === "count") {
    const ticks = Y.length > 0 && Y.every((c) => ticksIn(c, kept)),
      v = cells.map((c) => c.is.filter((e) => !Y.length || (ticks ? YES.test(squash(Y[e.k]!.raw[e.i] ?? "")) : has(Y[e.k]!, e.i))).length),
      none = p.kind === "dots" && !A && !several && named ? withNone(t, named, paper) : null;
    if (!none) return { ...each, v, dp: 0 };
    const call = namesFor(q, text),
      more = none.names.map((s) => call(s) ?? s);
    return {
      ...each,
      names: [...each.names, ...more],
      row: [...each.row, ...more.map((_, k) => each.names.length + k)],
      v: [...v, ...more.map(() => 0)],
      dp: 0,
      notes: [
        ...each.notes,
        `${listed(more)} ${more.length === 1 ? "is" : "are"} on the project\u2019s own list of ${number(none.of)} and ${more.length === 1 ? "has" : "have"} no row here, so the count is 0.`,
      ],
    };
  }
  const v = cells.map((c): number | null => {
    const read = c.is.filter((e) => top(e) !== null && under(e.i) !== null),
      l = read.map((e) => top(e)!),
      sum = l.reduce((a, b) => a + b, 0);
    if (own) {
      const r = c.is.map(value).filter((v): v is number => v !== null);
      return r.length ? (how === "median" ? median(r) : mean(r)) : null;
    }
    if (over) {
      const u = read.reduce((a, e) => a + under(e.i)!, 0);
      return u ? (sum / u) * rate.times : null;
    }
    if (!l.length) return null;
    return (how === "sum" ? sum : how === "median" ? median(l) : mean(l)) * rate.times;
  });
  return { ...each, v, dp: over || how === "sum" ? fine(v) : Math.min(fine(v) + 2, 6) };
}
/** The one column that says something else on every dated row, in words: it names the events, whether the plan says so or not. Two such columns leave it to the plan. */
function eventName(t: Table, leave: AskedPlan["file"]["leaveOut"], x: Col | undefined): Col | undefined {
  const left = leftIn(t, leave, []);
  if (isCant(left) || left.rows.length < 2) return undefined;
  const l = t.cols.filter((c) => {
    if (c === x || c.name === x?.name || c.made || c.num || !c.raw.length) return false;
    const own = left.rows.map((i) => bare(c.raw[i] ?? ""));
    return own.every((s) => /\p{L}{3}/u.test(s)) && new Set(own).size === own.length;
  });
  // "Flint" found by Ann and "Flint" found by Bo are two finds, and none of them is called Ann.
  const who = (c: Col): boolean => personLike(c.name) || /\b(?:by|who|whom|initials)\b/i.test(c.name);
  if (
    l.length === 1 &&
    who(l[0]!) &&
    t.cols.some((c) => c !== l[0] && c !== x && c.name !== x?.name && !c.made && !c.num && c.raw.some((s) => /\p{L}{3}/u.test(s)))
  )
    return undefined;
  return l.length === 1 ? inWordsToo(l[0]!) : undefined;
}
/**
 * Whether the wholes stand in x and their parts in by. A plan says which only by its word for a mark, "age group", and by its percentages: 60% is Brand M's part of the
 * over-55s, and never the over-55s' part of Brand M. The numbers go first.
 */
function wholesInX(t: Table, x: Col, by: Col, y: Col | undefined, leave: AskedPlan["file"]["leaveOut"], p: AskedPlan, text: string): boolean {
  const left = leftIn(t, leave, []);
  if (isCant(left)) return false;
  const sum = new Map<string, number>(),
    add = (k: string, v: number) => sum.set(k, (sum.get(k) ?? 0) + v);
  for (const i of left.rows) {
    const v = y ? (y.num && has(y, i) ? y.num[i]! : NaN) : 1,
      [a, b] = [bare(x.raw[i] ?? ""), bare(by.raw[i] ?? "")];
    if (Number.isNaN(v) || !a || !b) continue;
    add(`${a}|${b}`, v);
    add(`x ${a}`, v);
    add(`by ${b}`, v);
  }
  const cells = [...sum].flatMap(([k, v]) => (k.includes("|") ? [{ x: k.split("|")[0]!, by: k.split("|")[1]!, v }] : [])),
    /**
     * How well a sentence's percentages are borne out with the wholes in this column. One whose part and whole the sentence names counts double: among forty shares some
     * lies near any number. "Politics and world news took 58% of Channel A's time" is of the two parts it names, taken together.
     */
    hits = (whole: "x" | "by", said: string) => {
      const part = whole === "x" ? "by" : "x",
        own = cells.map((c) => ({ whole: c[whole], part: c[part], v: (100 * c.v) / (sum.get(`${whole} ${c[whole]}`) || NaN) })),
        parts = [...new Set(own.map((o) => o.part))];
      return said
        .split(/(?<=[.!?])\s+|\n+/)
        .map((s) => {
          const near = ` ${bare(s.replace(/['\u2019]s\b/g, ""))} `.replace(/[.,]+ /g, " "),
            named = (k: string) => near.includes(` ${k} `),
            some = parts.filter(named),
            sums =
              some.length > 1 && some.length < parts.length
                ? [...new Set(own.map((o) => o.whole))].map((w) => ({
                    named: named(w),
                    v: own.reduce((a, o) => a + (o.whole === w && some.includes(o.part) ? o.v : 0), 0),
                  }))
                : [],
            all = [...own.map((o) => ({ named: named(o.whole) && named(o.part), v: o.v })), ...sums];
          return written(s).reduce((n, w) => {
            const close = w.unit === "%" ? all.filter((q) => Math.abs(q.v - w.v) <= 0.5001 * 10 ** -w.dp) : [];
            return n + (close.some((q) => q.named) ? 2 : close.length ? 1 : 0);
          }, 0);
        })
        .reduce((a, b) => a + b, 0);
    };
  for (const said of [`${p.title}. ${p.finding}`, text]) {
    const [a, b] = [hits("x", said), hits("by", said)];
    if (a !== b) return a > b;
  }
  const called = (c: Col) => akin(p.oneIs, (c.say ?? c.name).replace(/_/g, " "));
  return called(x) && !called(by);
}
/**
 * Whether the columns of a plan are its rows, each with a number for every one of the two or three things that split them. Not where the columns are steps in time
 * themselves, "before" and "after" or "week 0" and "week 4": there each group is a row, and runs along them.
 */
function turnsRound(Y: readonly Col[], split: Col, rows: readonly number[], called: (value: string) => string | undefined, text: string): boolean {
  const own = [...new Set(rows.map((i) => squash(split.raw[i] ?? "")).filter(Boolean))],
    // "C1" to "C6" are codes of six checks and no steps, once the plan says what each of them is.
    heads = Y.map((c) => ({ ...c, say: called(c.name) ?? c.say ?? c.name.replace(/_/g, " ") }));
  if (own.length < 2 || own.length > 3 || stepsAcross(heads, "", text) || (Y.length < 4 && twoTimes(heads.map((c) => c.say)))) return false;
  return Y.length > 3 || Y.length > own.length || twoTimes(own);
}
/**
 * Columns that are goes at one reading, "Position 1", "Position 2" and "Position 3" or "Grid line A" and "Grid line B": their headings differ by a number or a letter
 * alone. A plan that asks for the average of what stands in one row can mean nothing but them; `one` is what each of the readings is from, where the heading says so.
 */
const AGAIN = /\b(?:trial|run|rep|repeat|replicate|reading|attempt|test|sample|measurement|take|go|try|shot|position|specimen)s?[\s#.-]*\d+\s*$/i;
const IN_TIME = /^(?:t|time|day|week|month|year|hour|min|minute|sec|second|term|session|lesson|visit|phase|stage|dose|level)s?$/i;
function goesIn(p: AskedPlan, Y: readonly Col[], cols: Record<string, Col>): { one?: string } | null {
  const q = p.file;
  if (Y.length < 2 || !["average", "median"].includes(q.how) || Y.some((c) => !c.num || c.type === "date")) return null;
  // The write-up may say the unit of one of them alone: "position 2, 1.84 s".
  if (new Set(Y.flatMap((c) => c.unit ?? [])).size > 1) return null;
  const { x, by } = cols,
    alone = (c: Col | undefined): boolean => !!c && new Set(c.raw.map(squash)).size === c.raw.length,
    fits =
      p.kind === "lines" ? !!x && (!!by || alone(x)) : p.kind === "dots" ? !!(x || by) : ["pairs", "sides"].includes(p.kind) ? !!x && !!by : false,
    // Where the plan speaks of one of them, they are the things compared. With a column in by they can't be, and names for all of them say nothing.
    names = Y.map((c) => c.name),
    // "Reading 1" to "Reading 5" is no name of anything either, and nor is "Part 1" to "Part 5" where each place has one of each: only across them is there an average.
    own = Y.map((c) => q.called.find((k) => bare(k.value) === bare(c.name))?.name ?? ""),
    counted = (t: string): boolean => {
      const w = /^(\p{L}{3,})[\s#.-]*\d{1,2}$/u.exec(squash(t))?.[1];
      return !!w && p.kind === "lines" && !by && !IN_TIME.test(w);
    },
    numbered = own.every((t) => AGAIN.test(t) || counted(t)) && new Set(own.map((t) => bare(t.replace(/\d+/g, "")))).size === 1,
    // Three questions that the plan calls by one name are one thing measured.
    one = new Set(own.map(bare)).size === 1 && !!own[0],
    // "1 kHz" is one of the places along the bottom, though "Position 1" has the same number in it.
    places = new Set(
      [x, by].flatMap((c) => {
        const own = new Set((c?.raw ?? []).map(bare));
        return [...own, ...q.called.flatMap((k) => (own.has(bare(k.value)) ? [bare(k.name)] : []))];
      }),
    ),
    spoken = [p.strong, [p.note.on], by || numbered || one ? [] : q.called.map((c) => c.value)]
      .flat()
      .some((s) => squash(s) && !places.has(bare(s)) && meant(names, s) >= 0);
  if (!fits || spoken) return null;
  if (one) return {};
  const L = Y.map(
      (c) =>
        squash(c.name.replace(/\([^)]*\)|\[[^\]]*\]/g, " ").replace(/_/g, " "))
          .toLowerCase()
          .match(/[a-z]+|\d+/g) ?? [],
    ),
    off = L[0]!.flatMap((_, i) => (new Set(L.map((l) => l[i])).size > 1 ? [i] : [])),
    k = off[0] ?? -1;
  if (new Set(L.map((l) => l.length)).size > 1 || off.length !== 1 || !L.every((l) => /^(?:\d{1,2}|[a-h])$/.test(l[k]!))) return null;
  // A step in time isn't a go: "Week 1", "Week 2" and "Week 3" of a class are its course.
  if (L[0]!.slice(0, k).some((w) => IN_TIME.test(w))) return null;
  const word = L[0]!.slice(0, k).join(" ");
  return /^[a-z]{4,}(?: [a-z]{4,})?$/.test(word) &&
    !/\b(?:trial|test|reading|repeat|replicate|sample|value|result|score|mark|attempt|measurement|average|mean)s?\b/.test(word)
    ? { one: word }
    : {};
}
/** Each reading behind an average is one student's, or one patient's, where a column names somebody else for every one of them. A person measured twice in one place makes them readings again. */
function whose(t: Table, cells: readonly { is: readonly Entry[] }[], used: readonly Col[]): { readingIs?: string } {
  const c = t.cols.find(
    (c) =>
      !c.made &&
      !used.some((u) => u.name === c.name) &&
      personLike(c.name) &&
      cells.every(({ is }) => is.every((e) => squash(c.raw[e.i] ?? "")) && new Set(is.map((e) => bare(c.raw[e.i]!))).size === is.length),
  );
  return c ? { readingIs: nounIn(c) } : {};
}
/**
 * What each row of the file is, in the plan's own word: "decision". It stands where the write-up or a heading uses the word, and where no column shows one of them in two rows
 * of one place: three readings of a student are not three students.
 */
export function rowsAre(
  said: string | undefined,
  t: Table,
  cells: readonly { is: readonly Entry[] }[],
  text: string,
  /** What was read of each row. "source_code" says which kind of source, and names none of them. */ read: readonly Col[] = [],
  /** How many rows of the whole file stay. */ stay = -1,
): { readingIs?: string } {
  // An answer to an older wording of the question has no such word.
  const n = squash(said ?? "")
      .toLowerCase()
      .replace(/^(?:one|an?|each|every|a single)\s+/, ""),
    last = n.split(" ").at(-1) ?? "",
    loose = /^(?:record|entry|reading|observation|result|case|item)$/.test(last);
  if (
    t.opened ||
    !/^[a-z\d][a-z\d'\u2019-]{2,}(?: [a-z'\u2019-]+){0,2}$/.test(n) ||
    n.length > 28 ||
    (/s$/.test(last) && !/(?:ss|us|is)$/.test(last)) ||
    /^(?:row|line|value|number|point|datapoint|instance|data)$/.test(last)
  )
    return {};
  // "71 sources for the newspaper and 84 for the independent": the write-up counts them, and its counts are the picture's own.
  const some = [...text.matchAll(new RegExp(`(?<![\\d.,])(\\d[\\d,]*) (?:\\p{L}+ ){0,3}${plural(last, 2).replace(/[^a-z]/g, ".")}\\b`, "giu"))].map(
      (m) => Number(m[1]!.replace(/,/g, "")),
    ),
    sizes = cells.map((c) => c.is.length),
    all = new Set(written(text).map((w) => w.v)),
    counted = some.some(
      (v) => v > 4 && (v === t.n || v === stay || v === sizes.reduce((a, b) => a + b, 0) || (sizes.includes(v) && sizes.every((z) => all.has(z)))),
    );
  if (counted) return { readingIs: n };
  // "Reading" and "case" are what anybody calls anything: they stand where the student counts them, and nowhere else.
  if (loose && !(last === "reading" && /\breadings?\b/i.test(text) && !t.cols.some((c) => !c.made && !read.includes(c) && personLike(c.name))))
    return {};
  const heads = t.cols.map((c) => `${c.name} ${c.say ?? ""}`.replace(/_/g, " ")).join(". "),
    stem = last.length > 4 ? last.replace(/(?:y|e)$/, "") : last;
  if (!new RegExp(`\\b${stem.replace(/[^a-z]/g, ".")}`, "i").test(`${text}\n${heads}`)) return {};
  const who = t.cols.filter(
      (c) => !c.made && !read.includes(c) && (akin(last, (c.say ?? c.name).replace(/_/g, " ")) || (personLike(last) && personLike(c.name))),
    ),
    twice = who.some((c) => cells.some(({ is }) => new Set(is.map((e) => bare(c.raw[e.i] ?? ""))).size < new Set(is.map((e) => e.i)).size));
  return twice ? {} : { readingIs: n };
}
/** What a column is called that only counts the goes at one thing, or says where or when it was measured. A specimen is a thing of its own. */
const SAME_AGAIN =
  /\b(?:trial|run|rep|repeat|replicate|duplicate|triplicate|reading|attempt|take|go|try|shot|well|plate|date|time|id|no|number|notes?|comments?)\b/i;
/**
 * Which column tells the rows that share one place apart, "specimen". Empty where they are the same thing measured again: nothing tells them apart but a well, a date or
 * the number of the go. Null where only a few places hold more than one, or one holds dozens.
 */
function apartBy(t: Table, cells: readonly { is: readonly Entry[] }[], used: readonly Col[]): string | null {
  const L = cells.filter((c) => c.is.length > 1);
  if (L.length < cells.length / 2 || cells.some((c) => c.is.length > 12)) return null;
  const c = t.cols.find((c) => {
    if (c.made || used.some((u) => u.name === c.name) || c.type === "date" || (c.type === "number" && c.dp > 0)) return false;
    const all = c.raw.map((v) => bare(v)).filter(Boolean),
      kinds = new Set(all).size;
    // An id that no two rows share says nothing of what a row is.
    if (kinds < 2 || kinds === all.length || SAME_AGAIN.test(plainName(c.name).replace(/_/g, " "))) return false;
    return L.every(({ is }) => new Set(is.map((e) => bare(c.raw[e.i] ?? ""))).size === is.length);
  });
  return c ? c.name : "";
}
/** Words for the best of several goes: "fastest clean tempo", "the best of three jumps". */
const BEST_OF =
  /\b(?:best|highest|top|peak|max(?:imum)?|fastest|longest|furthest|farthest|heaviest|strongest|greatest|largest|lowest|shortest|quickest|slowest|least|min(?:imum)?|smallest)\b/i;
/**
 * Whether a finding is about the best reading of each place, as "rose from 74 to 98" is over two or three goes a week. Only where the words speak of a best one, and where its
 * numbers, two of them at least, are how far the highest readings (or the lowest) went and where they began and ended, while the averages and the medians give next to none.
 */
function bestMeant(
  cells: readonly { row: number; at: number; is: readonly Entry[] }[],
  value: (e: Entry) => number | null,
  p: AskedPlan,
): { rows: Entry[]; said: string } | null {
  const said = [p.title, p.finding, p.proof].join(". "),
    all = cells.map((c) => c.is.flatMap((e) => (value(e) === null ? [] : [{ e, v: value(e)! }]))),
    sizes = all.map((l) => l.length).filter(Boolean);
  if (!BEST_OF.test(`${p.measure}. ${said}`) || Math.max(0, ...sizes) > 12 || sizes.filter((k) => k > 1).length < Math.max(2, sizes.length / 2))
    return null;
  const W = [...new Map(written(said).map((w) => [`${Math.abs(w.v)}|${w.dp}`, w])).values()],
    lines = [...new Set(cells.map((c) => c.row))].map((r) =>
      cells.flatMap((c, k) => (c.row === r && all[k]!.length ? [{ at: c.at, l: all[k]!.map((q) => q.v) }] : [])).sort((a, b) => a.at - b.at),
    ),
    hits = (mid: (l: number[]) => number): number => {
      const ends = lines.filter((l) => l.length).map((l) => [mid(l[0]!.l), mid(l.at(-1)!.l)] as const),
        firsts = ends.map((e) => e[0]),
        // Along a scale: where each line begins, where it ends and how far it went. Beside each other: each one, and how far it is from the first.
        own = p.kind === "lines" ? ends.flatMap(([a, b]) => [a, b, b - a]) : [...firsts, ...firsts.slice(1).map((v) => v - firsts[0]!)];
      return W.filter((w) => own.some((v) => Math.abs(Math.abs(v) - Math.abs(w.v)) <= 0.5001 * 10 ** -w.dp)).length;
    },
    middle = Math.max(hits(mean), hits(median)),
    ways = [
      { is: "highest", of: hits((l) => Math.max(...l)), pick: (a: number, b: number) => b - a },
      { is: "lowest", of: hits((l) => Math.min(...l)), pick: (a: number, b: number) => a - b },
    ].sort((a, b) => b.of - a.of),
    way = ways[0]!;
  if (way.of < 2 || way.of < middle + 2 || way.of === ways[1]!.of) return null;
  const few = Math.min(...sizes),
    many = Math.max(...sizes);
  return {
    rows: cells.map((c, k) => (all[k]!.length ? [...all[k]!].sort((a, b) => way.pick(a.v, b.v))[0]!.e : c.is[0]!)),
    said: `the ${way.is} of ${few === many ? number(many) : `${number(few)} to ${number(many)}`} readings`,
  };
}
/** Whether a finding gives the average or the median of what stands together in one place. One figure alone fits too much, and so do two among dozens of places. */
function middleMeant(cells: readonly { is: readonly Entry[] }[], value: (e: Entry) => number | null, p: AskedPlan): "average" | "median" | null {
  const L = cells.filter((c) => c.is.length > 1).map((c) => c.is.map(value).filter((v): v is number => v !== null));
  if (p.kind === "lines" && L.length <= cells.length * 0.05) return null;
  const figures = cells.length > 12 ? 3 : 2,
    W = written(`${p.title}. ${p.finding}`).filter((w) => w.text.replace(/\D/g, "").replace(/^0+/, "").length >= figures),
    hits = (mid: (l: number[]) => number): number =>
      L.filter((l) => l.length && W.some((w) => Math.abs(Math.abs(w.v) - Math.abs(mid(l))) <= 0.5001 * 10 ** -w.dp)).length,
    [a, b] = [hits(mean), hits(median)];
  return a || b ? (b > a ? "median" : "average") : null;
}
/** Somebody who gave no answer isn't in a share of the answers. "Don't know" is one, but "No reply from the shop" is a thing that happened to them. */
export const NO_ANSWER =
  /^(?:n\/?a|not (?:applicable|answered|stated)|no (?:answer|response|reply)|prefer(?:s|red)? not to (?:say|answer)|skipped|blank|missing|refused)\b(?!\s+(?:from|by|within|after|until)\b)/i;
/** The file's own words say so, or its key of codes left this one without a meaning, as 99 is for "No answer". */
const gaveNone = (c: Col, i: number): boolean => (c.levels && c.lv && !squash(wordOf(c, i)) ? !has(c, i) : NO_ANSWER.test(wordOf(c, i)));
/** Whether the write-up counts them in all the same: its own numbers are those of everybody asked, and not those of the people who answered. */
function sharesTold(part: readonly number[], held: readonly (readonly unknown[])[], gave: readonly (readonly unknown[])[], text: string): boolean {
  const said = written(text),
    // "93 people replied", "a survey of 93 people" and "n = 93" say who sent the form back. "41 of 93", "44% of all 93" or "out of 93" says what a share is out of.
    outOf = (n: number): boolean =>
      new RegExp(
        `(?:\\bout of|[\\d%] of|per ?cent of|\\b(?:half|third|thirds|quarter|quarters|share|shares|most) of) (?:all |the |those |of )*${n}(?![\\d.,]*\\d)(?! ?-?(?:%|per ?cent|seconds?|secs?|min(?:ute)?s?|h(?:ou)?rs?|days?|weeks?|months?|years?|[ckm]?m|k?g|ml|pence|pounds?|miles?|met(?:re|er)s?)\\b)|\\d ?/ ?${n}(?!\\d)`,
        "i",
      ).test(text),
    hits = (l: readonly (readonly unknown[])[], other: readonly (readonly unknown[])[]) =>
      l.filter((q, i) => {
        if (q.length === other[i]!.length || !q.length) return false;
        const pct = (100 * part[i]!) / q.length,
          not = (100 * part[i]!) / (other[i]!.length || 1);
        return said.some(
          (w) =>
            (!w.dp && w.v === q.length && outOf(q.length)) ||
            (w.unit === "%" && Math.abs(pct - w.v) <= 0.5001 * 10 ** -w.dp && Math.abs(not - w.v) > 0.5001 * 10 ** -w.dp),
        );
      }).length;
  return hits(held, gave) > hits(gave, held);
}
/** A column of times with a colon, which a table reads as words or as times of day. */
const isClock = (c: Col): boolean => (!c.num || c.type === "date") && colons(c.raw);
const inClock = (c: Col, as: Clock): Col => {
  const { levels: _, lv: _2, unit: _3, ...rest } = c;
  return { ...rest, type: "number", num: Float64Array.from(c.raw, (r) => timeOf(r, as) ?? NaN), dp: 4 };
};
/**
 * The average of rates can be worked out two ways: each row's own rate and then their average, or one total divided by the other. The student's own numbers say
 * which one is theirs. Where they show neither it is the average of the rows' own rates, which is what "average" says, and "sum" is one total over the other.
 */
function ownRates(cells: readonly { v: number | null; u: number | null }[][], how: string, times: number, text: string): { other: boolean } | null {
  const both = cells.flatMap((c) => {
      const l = c.flatMap(({ v, u }) => (v === null || !u ? [] : [{ v, u }]));
      if (!l.length) return [];
      const r = l.map(({ v, u }) => (v / u) * times);
      return [{ own: how === "median" ? median(r) : mean(r), all: (l.reduce((a, q) => a + q.v, 0) / l.reduce((a, q) => a + q.u, 0)) * times }];
    }),
    apart = both.filter(({ own, all }) => Math.abs(own - all) > 1e-9 * Math.max(1, Math.abs(own))),
    said = written(text).filter((w) => w.dp > 0 || Math.abs(w.v) >= 10),
    hits = (f: (b: (typeof both)[number]) => number, g: (b: (typeof both)[number]) => number) =>
      apart.filter((b) => said.some((w) => Math.abs(f(b) - w.v) <= 0.5001 * 10 ** -w.dp && Math.abs(g(b) - w.v) > 0.5001 * 10 ** -w.dp)).length,
    mine = hits(
      (b) => b.own,
      (b) => b.all,
    ),
    whole = hits(
      (b) => b.all,
      (b) => b.own,
    );
  return (how === "sum" ? mine > whole : mine >= whole) ? { other: apart.length > 0 } : null;
}
/** The rows a plan leaves out that hold a number it measures, and how many stay. Another picture of the same table has to leave the same ones out. */
export function leftOut(
  tables: readonly Table[],
  file: { table: string; y: string[]; leaveOut?: AskedPlan["file"]["leaveOut"] },
): { gone: number; stay: number } {
  const t = file.leaveOut?.length ? tableOf(tables, file.table) : undefined;
  if (!t) return { gone: 0, stay: 0 };
  const ys = file.y.map((n) => columnOf(t, n)).filter((c) => c !== undefined),
    kept = leftIn(t, file.leaveOut!, ys.length > 1 ? ys : []);
  if (isCant(kept)) return { gone: 0, stay: 0 };
  const held = (i: number) => !ys.length || ys.some((c) => has(c, i)),
    stay = kept.rows.filter((i) => !ys.length || ys.some((c) => has(c, i) && !kept.gone(c, i))).length;
  return { gone: Array.from({ length: t.n }, (_, i) => i).filter(held).length - stay, stay };
}
/** What a rate is multiplied by. A share is out of a hundred whether the plan says so or not. */
function rateOf(q: AskedPlan["file"], how: string, over: Col | undefined): { times: number } | Cant {
  const said = squash(q.times).replace(/,/g, ""),
    times = said ? Number(said) : 1;
  if (over && !over.num) return { cant: `The column "${over.name}", given for over, holds words, so nothing can be divided by it.` };
  if (!(times > 0)) return { cant: `"${q.times}", given for times, is no number to multiply by.` };
  if (how !== "count" && how !== "share") return { times };
  if (over) return { cant: `A ${how} of rows can't be divided by "${over.name}". Name the column to add up in y, and ask for "sum".` };
  return times === 1 || (how === "share" && times === 100) ? { times: 1 } : { cant: `A ${how} of rows can't be multiplied by ${q.times}.` };
}
/** The headings of columns that stand side by side, as names. A unit they share is the measure's to say. */
function headings(
  Y: readonly Col[],
  said: readonly string[],
  called: (value: string) => string | undefined,
  sources: readonly string[],
): string[] | Cant {
  const units = [...new Set(Y.map((c) => c.unit ?? ""))],
    letters = lettersNamed(
      Y.map((c) => c.name),
      sources,
    ),
    names = inWords(
      Y.map((c) => called(c.name) ?? called(plainName(c.name)) ?? letters?.[Y.indexOf(c)] ?? squash((c.say ?? plainName(c.name)).replace(/_/g, " "))),
    );
  if (units.length > 1 && units.every(Boolean))
    return {
      cant: `The columns in y are in different units (${listed(units)}), and one scale can't hold them. Ask for the one that proves the finding.`,
    };
  // The plan's own word for a column is the one a reader sees, where only one of its words can mean it.
  return names.map((n, k) => {
    // Its own heading, "A_TIME", is the file's word and nobody else's.
    const mine = said.slice(0, -2).filter((s) => /\p{L}{2}/u.test(s) && bare(s) !== bare(Y[k]!.name) && meant(names, s) === k);
    return mine.length === 1 ? squash(mine[0]!) : n;
  });
}

/**
 * What "A_TIME" and "B_TIME" are of: "list layout (A) and calendar layout (B)" in the measure or the finding, or "one long scrolling list (A)" in the write-up. Only where
 * headings differ by that letter alone, or by one word cut short, and one source names every one of them.
 */
export function lettersNamed(heads: readonly string[], sources: readonly string[]): string[] | null {
  const parts = heads.map((h) =>
      plainName(h)
        .split(/[\s_-]+/)
        .filter(Boolean),
    ),
    one = parts[0] ?? [];
  if (heads.length < 2 || parts.some((q) => q.length !== one.length)) return null;
  const apart = one.flatMap((_, k) => (parts.every((q) => q[k]!.toLowerCase() === one[k]!.toLowerCase()) ? [] : [k])),
    at = apart[0] ?? -1;
  if (apart.length !== 1) return null;
  const letters = parts.map((q) => q[at]!.toUpperCase());
  if (new Set(letters).size < letters.length) return null;
  // "imp_sign" and "perf_sign" under "importance and performance": a heading cut short, and the one word of the measure or the finding that begins so.
  if (letters.every((l) => /^\p{L}{3,}$/u.test(l) && !/^(?:PRE|POST)$/.test(l)))
    for (const s of sources.slice(0, 2)) {
      const words = [...new Set((s.match(/\p{L}{5,}/gu) ?? []).map((w) => w.toLowerCase()))],
        full = letters.map((l) => words.filter((w) => w.startsWith(l.toLowerCase()) && w.length > l.length + 1)),
        names = full.map((l) => (l.length === 1 ? l[0]!.replace(/^./, (c) => c.toUpperCase()) : ""));
      if (names.every(Boolean)) return names;
    }
  if (!letters.every((l) => /^[A-D]$/.test(l))) return null;
  for (const s of sources) {
    const names = letters.map((l) => {
      const before = new RegExp(
        `([^.;:!?()\\n]{3,160}?)\\s*\\((?:(?:design|version|layout|condition|option|group|type|method|prototype|model)\\s+)?${l}\\)`,
        "u",
      ).exec(s)?.[1];
      return before ? thingAt(before) : null;
    });
    if (names.every((n) => n) && new Set(names).size === names.length) return names as string[];
  }
  return null;
}
/** The thing a clause ends on: "the calendar layout" of "list layout (A) and the calendar layout", "calendar with filters" of "shows the week as a calendar with filters". */
function thingAt(clause: string): string | null {
  const words = squash(clause.split(/,\s/).at(-1)!).split(" "),
    /* A name of five words at most, begun after a word that can't be in one. */ edge =
      /^(?:is|was|are|were|be|as|than|of|on|in|to|at|by|and|or|with|from|using|used|called|against|versus|vs\.?|shows?|had|has)$/i;
  for (let k = 0; k < words.length; k++) {
    if (k && !edge.test(words[k - 1]!)) continue;
    const l = words.slice(k);
    while (l.length > 1 && /^(?:the|an?|my|our|their|its|one|this|that)$/i.test(l[0]!) && (!/^one$/i.test(l[0]!) || l.length > 2)) l.shift();
    if (l.length && l.length < 6 && !edge.test(l[0]!) && l.some((w) => /\p{L}{3}/u.test(w))) return l.join(" ").replace(/^./, (c) => c.toUpperCase());
  }
  return null;
}

/** "PRE_SCORE" and "POST_SCORE" are "Before" and "After", and "GRIP LEFT" beside them is "Grip left". */
function inWords(names: string[]): string[] {
  const [a, b] = names.map((n) => /^(pre|post)(?=[\s-]|$)[\s-]*(.*)$/i.exec(n));
  if (names.length === 2 && a && b && a[1]!.toLowerCase() === "pre" && b[1]!.toLowerCase() === "post" && a[2]!.toLowerCase() === b[2]!.toLowerCase())
    return ["Before", "After"];
  return names.map((n) => (/^[\p{Lu}\d\s-]+$/u.test(n) && /\p{Lu}{4}/u.test(n) ? n.charAt(0) + n.slice(1).toLowerCase() : n));
}

function tableOf(all: readonly Table[], said: string): Table | undefined {
  const own = all.filter((t) => !t.made),
    id = said.trim().toUpperCase();
  return (
    all.find((t) => t.id === id) ??
    own[
      meant(
        own.map((t) => [t.from.file, t.from.part].filter(Boolean).join(" ")),
        said,
      )
    ]
  );
}
/** A column by its heading, by what the write-up calls it, or by the code it has in the file. */
function columnOf(t: Table, said: string): Col | undefined {
  const c = columnSaid(t, said);
  return c && inWordsToo(c);
}
/** A column that code made, "before 12 Dec 2021" and "from 12 Dec 2021" out of the date, holds its steps and no cells. Its steps are read as its cells. */
const steps = new WeakMap<Col, Col>();
function inWordsToo(c: Col): Col {
  const { levels, lv } = c;
  if (c.raw.length || !levels?.length || !lv) return c;
  if (!steps.has(c)) steps.set(c, { ...c, raw: Array.from(lv, (k) => levels[k] ?? "") });
  return steps.get(c)!;
}
function columnSaid(t: Table, said: string): Col | undefined {
  const same = t.cols.find((c) => c.name === said);
  if (same) return same;
  for (const names of [t.cols.map((c) => c.name), t.cols.map((c) => c.say ?? ""), t.cols.map((c) => c.code ?? c.alias ?? "")]) {
    const k = meant(
      names.map((n) => n.replace(/_/g, " ")),
      said.replace(/_/g, " "),
    );
    if (k >= 0) return t.cols[k];
  }
  // "recall_5min" for "recall_5min (/30)": the heading without the brackets at its end, where no other column has the same.
  const short = (s: string): string => squash(s.replace(/\s*[([][^()[\]]*[)\]]\s*$/, "").replace(/_/g, " ")).toLowerCase(),
    near = short(said) ? t.cols.filter((c) => short(c.name) === short(said)) : [];
  return near.length === 1 ? near[0] : undefined;
}
/** A column's heading in words, with its unit: "Time, min". */
const headed = (c: Col, t: Table): string => {
  const short = (o: Col): string => bare(o.say ?? plainName(o.name)),
    // "price_m2" said as "price" is another column where the file has both: then it keeps the heading it has in the file.
    said = t.cols.some((o) => o.name !== c.name && !o.made && short(o) === short(c))
      ? squash(c.name)
      : squash((c.say ?? plainName(c.name)).replace(/_/g, " ")),
    // "Q3 mins phone in bed" is question 3 of a survey. Beside nothing past Q4 it may be a quarter, and keeps its number.
    asks = t.cols.some((x) => /^Q(?:[5-9]|\d\d)(?!\d)/i.test(x.name)),
    name = asks ? said.replace(/^Q\d{1,3}[a-z]?[\s.:)-]+(\S)/i, (_, a: string) => a.toUpperCase()) : said;
  return c.unit && !name.includes(c.unit) ? `${name}, ${c.unit}` : name;
};
const wordOf = (c: Col, i: number): string => (c.levels && c.lv ? (c.levels[c.lv[i]!] ?? "") : squash(c.raw[i] ?? ""));

/** The rows that stay once `leaveOut` is done. Every value it names has to be in the file. */
function leftIn(
  t: Table,
  leave: AskedPlan["file"]["leaveOut"],
  beside: readonly Col[],
  /**
   * What a line is drawn along, and the numbers on it. A year whose pages are missing holds a place along the bottom and no number. Left out with its row, the line would
   * run straight across it as if it had been counted, so the row stays and the line breaks there.
   */
  line?: { at: Col; of: readonly Col[] },
): { rows: number[]; gone: (c: Col, i: number) => boolean } | Cant {
  const every = Array.from({ length: t.n }, (_, i) => i);
  let rows = every;
  const cells = new Map<Col, Set<string>>(),
    holds = (i: number): boolean =>
      !!line?.of.length && !!squash(line.at.raw[i] ?? "") && line.of.every((y) => !y.made && !y.work && !squash(y.raw[i] ?? ""));
  for (const l of leave) {
    const c = columnOf(t, l.column);
    if (!c) return { cant: `The file has no column called "${l.column}", named in leaveOut.` };
    // Of six volunteers' columns only four have a "<LOQ". A value that some column named here holds is no slip where another lacks it.
    const own = [...new Set([...c.raw.map(squash), ...rows.map((i) => wordOf(c, i))].filter(Boolean))],
      there = stillIn(t, c, l.values).filter(
        (v) =>
          !v.trim() ||
          meant(own, v) >= 0 ||
          own.some((a) => bare(a) === bare(v)) ||
          !leave.some((o) => o !== l && o.values.some((w) => bare(w) === bare(v)) && columnOf(t, o.column)?.raw.some((a) => bare(a) === bare(v))),
      ),
      // A row that one column's value has left out already may hold the other's as well.
      out = answersIn(c, every, there);
    if (isCant(out)) return out;
    // In one of several columns side by side a value is left out by itself: volunteer 1 keeps the reading of an hour that volunteer 2 has none for.
    if (beside.includes(c)) cells.set(c, out);
    else rows = rows.filter((i) => !said1(c, i, out) || holds(i));
  }
  return { rows, gone: (c, i) => !!cells.get(c) && said1(c, i, cells.get(c)!) };
}
/** Words for a set of rows, "outliers" or "first run onwards", which no cell holds and no code can find. */
const SORT_OF_ROW =
  /\b(?:outliers?|anomal\w+|rows?|before|after|until|since|from|first|last|above|below|over|under|less|more|than|onwards?|except|every|not|invalid|failed|excluded|removed|practice|duplicates?|repeats?|slips?|errors?)\b/i;
/** One letter or figure typed wrong, or two in a long name. */
function slipOf(a: string, b: string): boolean {
  // 42.1 for 41.2: two figures in each other's place.
  if (a.length === b.length && a.length > 2) {
    const d = [...a].flatMap((s, i) => (s === b[i] ? [] : [i]));
    if (d.length === 2 && a[d[0]!] === b[d[1]!] && a[d[1]!] === b[d[0]!]) return true;
  }
  const most = Math.min(a.length, b.length) > 6 ? 2 : Math.min(a.length, b.length) > 2 ? 1 : 0;
  if (Math.abs(a.length - b.length) > most) return false;
  let row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++)
    row = row.reduce<number[]>((n, up, j) => [...n, j ? Math.min(up + 1, n[j - 1]! + 1, row[j - 1]! + Number(a[i - 1] !== b[j - 1])) : i], []);
  return row[b.length]! <= most;
}
/** "41" and "41.2 cm" for 41.2, "4.12" for it with its point gone astray, and "jar 4" for the 4 in a column of jars. */
function sameFigures(said: string, own: string): boolean {
  const n = said.match(/\d+(?:\.\d+)?/g) ?? [],
    [q, o] = [n[0] ?? "", /^[^\d]?(\d+(?:\.\d+)?)[^\d]*$/.exec(own)?.[1] ?? ""];
  if (n.length !== 1 || !o) return false;
  const dp = q.split(".")[1]?.length ?? 0,
    figures = (s: string) => s.replace(/^[0.]+|\./g, "").replace(/0+$/, "");
  return (
    Number(q) === Number(o) ||
    (o.length > q.length && o.includes(".") && Number(Number(o).toFixed(dp)) === Number(q)) ||
    (figures(q).length > 2 && figures(q) === figures(o))
  );
}
/** Two values that somebody may have meant the one by the other: a slip in the typing, or a word in both. */
function resembles(said: string, own: string): boolean {
  const [a, b] = [bare(said), bare(own)],
    long = (s: string) => s.match(/\p{L}{3,}/gu) ?? [],
    first = (s: string) =>
      s.includes(" ")
        ? s
            .split(" ")
            .map((w) => w[0])
            .join("")
        : "";
  return (
    slipOf(a, b) ||
    sameFigures(a, b) ||
    long(a).some((w) => long(b).some((v) => (w.length > 3 && v.includes(w)) || (v.length > 3 && w.includes(v)) || v === w)) ||
    (b.length > 1 && first(a) === b) ||
    (a.length > 1 && first(b) === a)
  );
}
/**
 * The values to leave out that can still be there. A row of totals, a date between the readings or the row of headings is out of the table already: a plan that leaves it
 * out again asks for nothing more. So does one that leaves out an answer of 99 where nobody gave it. Any other number that isn't there is a wrong one. What resembles a value of the column may be a slip for it, and what
 * stands in another column, or says in words which rows are meant, has to be put right by the plan.
 */
function stillIn(t: Table, c: Col, said: readonly string[]): string[] {
  const own = [...new Set([...c.raw, ...(c.levels ?? [])].map(squash).filter(Boolean))],
    words = own.some((a) => /\p{L}{2}/u.test(a)),
    gone = new Set((t.apart ?? []).map(bare)),
    rows = c.raw.map((_, i) => i);
  return said.filter((v) => {
    const q = bare(v);
    if (!q || !own.length || own.some((a) => bare(a) === q)) return true;
    if (t.cols.some((o) => o !== c && !o.made && o.raw.some((a) => bare(a) === q))) return true;
    if (gone.has(q)) return false;
    if (!isCant(answersIn(c, rows, [v]))) return true;
    // "19 March" among dates may be one of them, and nobody can say which year is meant.
    const day = c.type === "date" ? parseDay(v) : null;
    if (c.type === "date" && !day && /\d/.test(v)) return true;
    // "the tall one", "max" and "four" mean some row, and code can't say which. A sum or a word for no answer that isn't there means none.
    if (
      !day &&
      /\p{L}{2}/u.test(v) &&
      !/^(?:(?:grand |sub[ -]?)?totals?|sum|overall|averages?|avg|mean|median|missing|blanks?|empty|unknown|no (?:answer|data|response)|not (?:known|answered|given)|did not answer|none|null|nan|na)$/.test(
        q,
      )
    )
      return true;
    // 17 that no row has is a wrong number. 99 and -1 are what a form writes for no answer.
    if (!day && /\d/.test(v) && !/^(?:-[1-9]|-?(?:77+|88+|9[89]|99+))$/.test(v.trim())) return true;
    return (
      words ||
      q.split(" ").length > 4 ||
      SORT_OF_ROW.test(v) ||
      own.some((a) => resembles(day ? dayText(day.d, "day") : v, day ? dayText(parseDay(a)?.d ?? 0, "day") : a))
    );
  });
}
/** A column that code made, "yes where Q3 is 4 or 5", has no text of its own. */
const said1 = (c: Col, i: number, out: ReadonlySet<string>): boolean =>
  (c.raw.length > 0 && out.has(bare(c.raw[i] ?? ""))) ||
  (!c.raw.length && out.has("") && !has(c, i)) ||
  (!!bare(wordOf(c, i)) && out.has(bare(wordOf(c, i))));
const low = (t: string): string => (/^\p{Lu}\p{Ll}*(?!\S)/u.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t),
  either = (l: readonly string[]): string => (l.length < 2 ? (l[0] ?? "") : `${l.slice(0, -1).join(", ")} or ${l.at(-1)}`);
/** "4-5" read as four and a half, "about 40" as forty: how many cells of the columns that are drawn were read so. */
function readAs(t: Table, Y: readonly Col[]): string[] {
  const all = t.notes.flatMap((q) => {
      const m = /^(One|\d+) values? (?:is|are) written like (".+?") in "(.+)" and read as (.+)\.$/.exec(q);
      return m && Y.some((c) => c.name === m[3]) ? [{ n: m[1] === "One" ? 1 : Number(m[1]), like: m[2]!, as: m[4]! }] : [];
    }),
    ways = [...new Set(all.map((q) => q.as))];
  return ways.map((as) => {
    const l = all.filter((q) => q.as === as),
      n = l.reduce((a, q) => a + q.n, 0);
    return `${number(n)} ${n === 1 ? "value is" : "values are"} written like ${l[0]!.like} and read as ${as}.`;
  });
}
/** What was left out, in words. A blank in one of several columns side by side is nothing anybody left out. */
function leftSaid(t: Table, leave: AskedPlan["file"]["leaveOut"], beside: readonly Col[], named: { x?: Col; by?: Col; along: boolean }): string[] {
  const cells = (l: AskedPlan["file"]["leaveOut"][number]) => beside.some((c) => c === columnOf(t, l.column)),
    still = leave.map((l) => ({ ...l, values: ((c) => (c ? stillIn(t, c, l.values) : l.values))(columnOf(t, l.column)) })),
    all = Array.from({ length: t.n }, (_, i) => i),
    // A trial that was wrong and too slow is left out once.
    out1 = new Set<number>(),
    // "Well B5" and "City of London" are things with a name. "Correct 0" is a code, and says something only as how many rows have it.
    said = still
      .filter((l) => !cells(l))
      .flatMap((l) => {
        const c = columnOf(t, l.column),
          out = c && answersIn(c, all, l.values);
        if (!c || !out || isCant(out)) return [];
        const mine = all.filter((i) => said1(c, i, out) && !out1.has(i)),
          n = mine.length,
          more = mine.length && out1.size && all.some((i) => out1.has(i) && said1(c, i, out)) ? " more" : "",
          name = headed({ ...c, unit: undefined }, t),
          // A dash in a cell is how a sheet writes nothing.
          given = l.values.map(squash).filter((v) => v && !/^[-\u2013\u2014]+$/.test(v)),
          rows = `${number(n)}${more} ${n === 1 ? "row" : "rows"}`,
          words = given.every((v) => /\p{L}{4}/u.test(v) && !rangeOf(v, c)),
          amounts = given.every((v) => rangeOf(v, c) || /^-?[\d.,]+$/.test(v)),
          unit = c.unit && amounts ? ` ${c.unit}` : "";
        if (!n) return [];
        mine.forEach((i) => out1.add(i));
        if (!given.length) return [`${rows} with nothing under \u201c${name}\u201d`];
        if (given.every((v) => NO_ANSWER.test(v))) return [`${rows} where ${low(name)} is ${either(given.map((v) => `\u201c${v}\u201d`))}`];
        if (c === named.by || (c === named.x && (named.along || !amounts)))
          return [
            words || c.type === "date"
              ? listed(given)
              : named.along && amounts && unit && !given.some((v) => rangeOf(v, c))
                ? `${listed(given)}${unit}`
                : `${name} ${listed(given)}`,
          ];
        if (words) return [`${rows} where ${low(name)} is ${either(given.map((v) => `\u201c${v}\u201d`))}`];
        return [amounts ? `${rows} where ${low(name)} is ${either(given)}${unit}` : `${name} ${listed(given)}`];
      }),
    given = [...new Set(still.filter(cells).flatMap((l) => l.values.map(squash).filter(Boolean)))];
  return [
    ...(said.length ? [`Left out: ${listed(said)}.`] : []),
    ...(given.length ? [`Left out: what the file gives as ${listed(given.map((v) => `"${v}"`))}.`] : []),
  ];
}
/** The write-up's own reason, where one sentence of it names what was left out and says that it was: "I took out hut 24 because it is two huts knocked into one." */
function whyOut(t: Table, leave: AskedPlan["file"]["leaveOut"], text: string): string[] {
  const lines = text.split(/(?<=[.!?])\s+(?=[\p{Lu}\d"\u201c(])|\n+/u).map(squash);
  return [
    ...new Set(
      leave.flatMap((l) => {
        const c = columnOf(t, l.column);
        if (!c) return [];
        return stillIn(t, c, l.values).flatMap((v) => {
          const n = Number(v),
            head = (headed({ ...c, unit: undefined }, t).match(/\p{L}{3,}/gu) ?? []).map((w) => w.toLowerCase());
          if (!squash(v) || TOTALS.test(squash(v)) || NO_ANSWER.test(squash(v))) return [];
          const own = lines.filter(
            (s) =>
              s.length < 220 &&
              saysOut(s) &&
              // A bare number is this one only beside its unit's or its column's own word: "hut 24", and "24 huts" is no hut.
              (Number.isFinite(n)
                ? written(s).some((w) => w.v === n) && (n > 99 || head.some((w) => new RegExp(`\\b${w}s? ${v}\\b`, "i").test(s)))
                : // "To" is the word that was read out, and "to measure" says nothing of it.
                  new RegExp(`(?<![\\p{L}\\p{N}])${esc(squash(v))}(?![\\p{L}\\p{N}])`, squash(v).length < 4 ? "u" : "iu").test(s)),
          );
          return own.length === 1 ? [`The write-up says: \u201c${own[0]!.replace(/\.$/, "")}\u201d`] : [];
        });
      }),
    ),
  ].slice(0, 2);
}
/** A mark that stands for whatever has no name: "everything else is marked x". */
const NO_NAME = /^[x?*.\-\u2013\u2014]$/i;
const TOTALS = /^(?:(?:grand |sub[ -]?)?totals?|sum|overall|averages?|avg|mean|median)$/i;
/** The same for the line under the picture: how many of how many, by what the student calls them. The file's own rows of totals and averages are nobody's, and count for nothing. */
function leftRows(
  t: Table,
  q: AskedPlan["file"],
  o: {
    x?: Col;
    by?: Col;
    along: boolean;
    Y: readonly Col[];
    away: readonly number[];
    nought: number;
    /** The goes that each row's own average was worked out from. */ parts: readonly Col[];
    /** Rows with nothing in them. */ blank: number;
    /** Readings that aren't there, of `of`. */ cells: number;
    of: number;
    text: string;
    how: string;
  },
): LeftOut[] {
  const all = Array.from({ length: t.n }, (_, i) => i),
    alone = (c: Col): boolean => new Set(c.raw.map(bare)).size === c.raw.length,
    totals = new Set<number>(),
    things = new Map<string, string>(),
    apart = new Set<number>(),
    gone = new Map<number, { c?: Col; why: "blank" | "amount" | "word" }>(),
    free = (i: number): boolean => !totals.has(i) && !apart.has(i) && !gone.has(i);
  // The rows of totals go first, so that a year that was left out has no total among its rows, and then the groups that nobody drew.
  const turn = ({ c, v }: { c: Col; v: string }): number => (TOTALS.test(squash(v)) ? 0 : c === o.by ? 1 : 2),
    asked = q.leaveOut.flatMap((l) => {
      const c = columnOf(t, l.column);
      return !c || o.parts.includes(c) || (o.Y.length > 1 && o.Y.includes(c)) ? [] : stillIn(t, c, l.values).map((v) => ({ c, v }));
    });
  for (const { c, v } of asked.sort((a, b) => turn(a) - turn(b))) {
    const out = answersIn(c, all, [v]),
      mine = isCant(out) ? [] : all.filter((i) => said1(c, i, out) && free(i)),
      first = mine[0];
    if (first === undefined) continue;
    // "n/s" is an answer that nobody gave, and a tune called "x" is one that has no name.
    const none = !squash(v) || !squash(wordOf(c, first)) || NO_ANSWER.test(squash(v));
    if (TOTALS.test(squash(v))) mine.forEach((i) => totals.add(i));
    // Another shop, another tune: a whole group that the picture has nothing of, and not so many rows.
    else if (c === o.by && !alone(c) && !none && !NO_NAME.test(squash(v)) && !rangeOf(v, c)) {
      // "n/s" is how a register writes that nobody stated it, and "age n/s" is no name to a reader.
      const own = q.called.find((k) => bare(k.value) === bare(v))?.name ?? wordOf(c, first).replace(/^\s*n\/s\s*$/i, "not stated");
      things.set(
        bare(v),
        /\p{L}{2}/u.test(own) && own !== "not stated" ? squash(own) : `${low(headed({ ...c, unit: undefined }, t))} ${squash(own)}`,
      );
      mine.forEach((i) => apart.add(i));
    } else mine.forEach((i) => gone.set(i, { c, why: none ? "blank" : c.type === "number" && has(c, i) ? "amount" : "word" }));
  }
  for (const i of o.away) if (free(i)) gone.set(i, { why: "word" });
  const rows = [...gone],
    blank = rows.filter(([, w]) => w.why === "blank").length,
    first = rows[0],
    noun = rowsAre(
      q.rowIs,
      t,
      [{ is: all.filter((i) => !totals.has(i)).map((i) => ({ i, k: 0, row: 0, at: 0 })) }],
      o.text,
      o.Y,
      t.n - gone.size - totals.size - apart.size,
    ).readingIs,
    // Which one it was: by its own name in the file, and never by a person's code.
    names = (c: Col): boolean =>
      alone(c) &&
      !c.made &&
      !personLike(c.name) &&
      !(personLike(noun ?? "") && codedPeople(c.raw, noun)) &&
      (c.type === "label" || c.type === "order" || (c === first?.[1].c && !o.Y.includes(c) && (!has(c, first[0]) || (c.dp === 0 && !c.unit)))),
    label = first && [...(first[1].c ? [first[1].c] : []), ...t.cols].find((c) => names(c) && !!squash(c.raw[first[0]] ?? "")),
    called = (c: Col, i: number): string => {
      const v = squash(c.raw[i] ?? "");
      // The "blank" among the hours is a row of its own, and "Blank left out" says nothing.
      if (c.type === "number" && !has(c, i)) return `Row \u201c${v}\u201d`;
      return /\p{L}{3}/u.test(v) ? v : `${headed({ ...c, unit: undefined }, t)} ${v.replace("-", "\u2212")}`;
    },
    // The number it was left out for, where that is one of the measured ones: "600 min".
    amounts = rows.filter(([, w]) => w.why === "amount" && w.c && (o.Y.includes(w.c) || (w.c === o.x && (!o.along || !!w.c.unit)))),
    amount = ([i, w]: (typeof rows)[number]): string => {
      const c = w.c!,
        v = c.num![i]!;
      return withUnit(
        number(v, (String(v).split(".")[1] ?? "").length),
        (c.unit ?? unitInName(c.name))?.replace(/^(min|sec|hr)s$/, (_, u: string) => ({ min: "min", sec: "s", hr: "h" })[u]!),
      );
    };
  const group = o.by && headed({ ...o.by, unit: undefined }, t),
    own: LeftOut = {
      of: t.n - totals.size - apart.size,
      ...(things.size
        ? { things: { names: [...things.values()], of: kindsIn(o.by!), one: /^\p{L}{3,}(?: \p{L}+)?$/u.test(group!) ? low(group!) : "" } }
        : {}),
      noun: noun ?? (["count", "share"].includes(o.how) || !o.Y.length ? "row" : "reading"),
      rows: rows.length - blank + o.nought,
      blank: blank + o.blank,
      ...(rows.length === 1 && label ? { name: called(label, first![0]) } : {}),
      ...(amounts.length === 1 ? { value: amount(amounts[0]!) } : {}),
    };
  // Of several columns side by side a blank is one reading, and the row it stands in has others.
  return [own, ...(o.cells ? [{ noun: o.how === "share" ? "answer" : "reading", of: o.of, rows: 0, blank: o.cells }] : [])];
}
/** How many different things a column holds. */
const kindsIn = (c: Col): number => new Set(c.raw.map(squash).filter(Boolean)).size;
/** So many rows are named, and no more. */
const NAMED = 16;
/** A column that tells the rows apart and says nothing of any of them: a person's "P14", or a running number under "ID" where the rows are too many to be named. */
function onlyCodes(t: Table, c: Col, rows: readonly number[]): boolean {
  const raw = rows.map((i) => squash(c.raw[i] ?? ""));
  return new Set(raw).size === raw.length && (codedPeople(raw, c.name) || (rows.length > NAMED && namesRow(t, c)));
}
/** The rows of the file by their place in it. The picture sorts them, and prints none of these numbers. */
const placed = (rows: readonly number[]): { names: string[]; of: (i: number) => number; inOrder: boolean; codes?: { 0: string; 1: string } } => {
  const at = new Map(rows.map((i, k) => [i, k]));
  return { names: rows.map((_, k) => String(k + 1)), of: (i) => at.get(i) ?? -1, inOrder: false };
};
const NUM = "(-?\\d[\\d,]*(?:\\.\\d+)?)",
  UNDER = new RegExp(`^(?:below|under|less than|lower than|shorter than|before|<) ?${NUM}(?!.*\\d)`, "i"),
  OVER = new RegExp(`^(?:above|over|more than|greater than|higher than|longer than|after|>) ?${NUM}(?!.*\\d)`, "i"),
  OUTSIDE = new RegExp(`^outside(?: of)? ${NUM}[^\\d-]*?(?:to|and|-|\u2013) ?${NUM}(?!.*\\d)`, "i");
/** "Below 200", "above 3000" and "outside 200 to 3000" stand for every number of a column that is so. */
function rangeOf(said: string, c: Col): ((v: number) => boolean) | null {
  if (!c.num || c.type !== "number") return null;
  const s = squash(said),
    v = (t: string) => Number(t.replace(/,/g, "")),
    [a, b, o] = [UNDER, OVER, OUTSIDE].map((re) => re.exec(s));
  return a ? (x) => x < v(a[1]!) : b ? (x) => x > v(b[1]!) : o ? (x) => x < v(o[1]!) || x > v(o[2]!) : null;
}
/** The answers in a column that somebody lists, as the file writes them. A year stands for every day in it. */
function answersIn(c: Col, rows: readonly number[], said: readonly string[]): Set<string> | Cant {
  const all = [...new Set(rows.flatMap((i) => [squash(c.raw[i] ?? ""), wordOf(c, i)]).filter(Boolean))],
    out = new Set<string>(),
    lost: string[] = [],
    many = severalIn(c);
  for (const s of said) {
    // "" names the blanks, and a column without any has none to leave out.
    if (!s.trim()) {
      out.add("");
      continue;
    }
    // "Email" was ticked by everybody whose cell holds it, alone or beside "Phone".
    if (many) {
      const names = many.names.map((n) => n.name),
        own = names.findIndex((n) => bare(n) === bare(s)),
        k = own >= 0 ? own : meant(names, s);
      if (k >= 0) {
        for (const i of rows) if (many.of[i]!.includes(names[k]!)) out.add(bare(c.raw[i] ?? ""));
        continue;
      }
    }
    const within = rangeOf(s, c);
    if (within) {
      for (const i of rows) if (has(c, i) && within(c.num![i]!)) out.add(bare(c.raw[i] ?? ""));
      continue;
    }
    // "19/03/2024" is the sheet's own way to show a day that is kept as 2024-03-19.
    const day = c.type === "date" && c.num && !all.some((a) => bare(a) === bare(s)) ? parseDay(s) : null;
    if (day && (day.grain === "day" || day.grain === "month")) {
      const same = (v: number): boolean => (day.grain === "day" ? Math.floor(v) === day.d : dayText(v, "month") === dayText(day.d, "month")),
        on = rows.filter((i) => has(c, i) && same(c.num![i]!));
      for (const i of on) out.add(bare(c.raw[i] ?? ""));
      if (on.length) continue;
    }
    const n = Number(s),
      hit = all.filter((a) => bare(a) === bare(s) || (s.trim() !== "" && Number.isFinite(n) && a !== "" && Number(a) === n)),
      year = !hit.length && c.type === "date" && /^\d{4}$/.test(s.trim()) ? all.filter((a) => new RegExp(`(?<!\\d)${s.trim()}(?!\\d)`).test(a)) : [],
      near = hit.length || year.length ? -1 : meant(all, s);
    if (!hit.length && !year.length && near < 0) {
      // "Not stated" is the codebook's word for the 9 that this table holds as no answer. Where there is none, there is none to leave out.
      if (!NO_ANSWER.test(squash(s)) && !/^(?:unknown|not (?:known|given|recorded))$/i.test(squash(s))) lost.push(s);
      else for (const i of rows) if (squash(c.raw[i] ?? "") && !squash(wordOf(c, i))) out.add(bare(c.raw[i]!));
      continue;
    }
    for (const a of [...hit, ...year, ...(near >= 0 ? [all[near]!] : [])]) out.add(bare(a));
  }
  return lost.length
    ? {
        cant: `The column "${c.name}" has no ${listed(lost.map((s) => `"${s}"`))}. Its values are ${listed(
          all.map((a) => `"${a}"`),
          8,
        )}.`,
      }
    : out;
}

/**
 * The values a column splits the rows into, by the names the plan uses for them. A file writes "A" under "Steel" where a person says "Steel A", and "5" under
 * "band, GHz" for "5 GHz". The naming that most of the plan's own words agree with is the one a reader sees.
 */
function levelsOf(
  c: Col,
  rows: readonly number[],
  said: readonly string[],
  called: (value: string) => string | undefined = () => undefined,
): { names: string[]; of: (i: number) => number; inOrder: boolean; codes?: { 0: string; 1: string } } | Cant {
  const raw = [...new Set(rows.map((i) => squash(c.raw[i] ?? "")).filter(Boolean))],
    first = new Map(rows.map((i) => [squash(c.raw[i] ?? ""), i] as const)),
    rank = (r: string) => (c.num && has(c, first.get(r)!) ? c.num[first.get(r)!]! : c.lv ? c.lv[first.get(r)!]! : 0),
    inOrder = !!c.ordered || (!!c.num && raw.every((r) => has(c, first.get(r)!)));
  if (!raw.length) return { cant: `The column "${c.name}" is empty in the rows that are left.` };
  if (inOrder || c.levels) raw.sort((a, b) => rank(a) - rank(b));
  const head = squash((c.say ?? c.name).replace(/_/g, " ").replace(/\s*[([].*$/, "")),
    headed1 = raw.map((r) => `${head.charAt(0).toUpperCase()}${head.slice(1)} ${r}`),
    ways = [raw.map((r) => wordOf(c, first.get(r)!) || r), raw, headed1, ...(c.unit ? [raw.map((r) => `${r} ${c.unit}`)] : [])],
    score = (names: string[]) =>
      said.filter((s) => s && names.some((n) => bare(n) === bare(s))).length * 10 +
      said.filter((s) => s && meant(names, s) >= 0).length +
      // "Class A lines" is nearer to "Class A" than to "A".
      said.filter((s) => s && names.some((n) => ` ${bare(s)} `.includes(` ${bare(n)} `) && bare(n).includes(" "))).length / 10,
    best = ways.reduce((a, w) => (score(w) > score(a) ? w : a)),
    // Where all but one of the plan's names and of the file's have found each other, the two left over are one: "Newspaper site" is the file's "Legacy".
    lost = said.slice(0, -2).filter((s) => s && meant(best, s) < 0),
    free = best.filter((n) => !said.slice(0, -2).some((s) => s && best[meant(best, s)] === n)),
    names = best.map((n) => {
      if (lost.length === 1 && free.length === 1 && free[0] === n && best.length > 1 && said.length - 2 === best.length) return squash(lost[0]!);
      // "Low anchor (9)" in the plan is the file's "low": the longer name says more. "Class A" says enough, beside "Class B" and "Class C".
      if (best === headed1) return n;
      const full = said.slice(0, -2).filter((s) => bare(s).length > bare(n).length && meant(best, s) === best.indexOf(n));
      return full.length === 1 ? squash(full[0]!) : n;
    }),
    // "Class A lines" beside "B" and "C" are "Class B lines" and "Class C lines" too: a letter or a number by itself says nothing.
    codes = best.every((n) => n.length < 3),
    full = codes ? names.findIndex((n, k) => n !== best[k] && !/[(),:;]/.test(n) && n.split(" ").length < 4 && n.split(" ").includes(best[k]!)) : -1,
    whole =
      full < 0
        ? names
        : best.map((n) =>
            names[full]!.split(" ")
              .map((w) => (w === best[full] ? n : w))
              .join(" "),
          ),
    at = new Map(raw.map((r, k) => [r, k])),
    // "1", "2" and "3", or "Y" and "N", say nothing by themselves: the column's own heading, or its unit, goes with them.
    bareCodes = /\p{L}{3}/u.test(head) && whole.every((n) => /^(?:\d{1,3}(?:\.\d+)?|\p{L}|yes|no)$/iu.test(n)),
    // "band_GHz" gives 2.4 and 5 their unit.
    tail =
      c.unit ??
      /[_\s([]([^\s_()[\]]{1,8})[)\]]?$/
        .exec(c.name)
        ?.slice(1)
        .find((u) => (isUnit(u) && /\p{Lu}|\//u.test(u)) || /^[kMGTm\u00b5n]?(?:Hz|W|V|A|J|N|Pa|Wh)$/.test(u)),
    Head = headed1[0]!.slice(0, headed1[0]!.length - raw[0]!.length).trim(),
    // "0" and "1" under "Society" are "No society" and "Society".
    codes1 = bareCodes ? thereOrNot(head, raw) : null,
    clear = !bareCodes
      ? whole
      : codes1
        ? raw.map((r) => codes1[r as "0" | "1"])
        : whole.every((n) => /^(?:y|n|yes|no)$/i.test(n))
          ? whole.map((n) => `${Head}: ${/^y/i.test(n) ? "yes" : "no"}`)
          : tail
            ? whole.map((n) => `${n} ${tail}`)
            : whole.map((n) => `${Head} ${n}`);
  // The plan's own names for the codes, where no two of them are one.
  // "03/03/2025" is a day as a file types it, and "3 Mar 2025" as a person reads it.
  const typed = raw.map((r) => (/^\d{1,4}[/.-]\d{1,2}[/.-]\d{1,4}$/.test(r) ? parseDay(r) : null)),
    days = c.type === "date" && typed.every((d) => d?.grain === "day") ? typed.map((d) => date(d!.d, "day")) : null,
    years = new Set((days ?? []).map((d) => d.slice(-4))),
    shown = days && clear.every((n, k) => bare(n) === bare(raw[k]!)) ? days.map((d) => (years.size === 1 ? d.slice(0, -5) : d)) : clear,
    given = raw.map((r, k) => called(r) ?? called(wordOf(c, first.get(r)!)) ?? called(clear[k]!) ?? shown[k]!),
    number1 = (n: string): boolean => /^-?\d{1,4}$/.test(n),
    /* A column of nothing but codes has no worded answers. One that the plan gives no name goes by its heading, beside those it does name. */ coded =
      raw.every((r) => number1(wordOf(c, first.get(r)!) || r)) && !given.every(number1),
    told = coded ? given.map((n) => (number1(n) ? `${Head} ${n}` : n)) : given,
    all = new Set(told.map(bare)).size === told.length ? told : shown;
  // Among worded answers a bare number is one the codebook gives no word for, and as a rule it means that nobody answered.
  const odd = all.filter(number1);
  if (!coded && odd.length && odd.length < all.length && all.every((n) => odd.includes(n) || /\p{L}{3}/u.test(n)))
    return {
      cant: `The column "${c.name}" holds ${listed(odd)} among its worded answers, and nothing says what ${odd.length > 1 ? "they stand" : "it stands"} for. If it means no answer, name it in leaveOut.`,
    };
  return { names: all, of: (i) => at.get(squash(c.raw[i] ?? "")) ?? -1, inOrder, ...(codes1 ? { codes: codes1 } : {}) };
}
/**
 * The same question with its two columns in each other's place. Where one code has two names the first is x's and the second by's (calledIn), so those two change places
 * as well: left as they were, "Unemployed" would stand over the numbers of "Two previous convictions".
 */
export function otherWay(q: AskedPlan["file"]): AskedPlan["file"] {
  const called = [...q.called],
    first = new Map<string, number>();
  called.forEach((c, k) => {
    const was = first.get(bare(c.value));
    if (was === undefined) first.set(bare(c.value), k);
    else [called[was], called[k]] = [called[k]!, called[was]!];
  });
  return { ...q, x: q.by, by: q.x, called };
}
/**
 * A plan may give one code two names: "1" is "Low price" in one column and "Percentage off" in the other. Of each two the one goes to x and the other to by: the way round
 * in which the names share more words with what the file's own key says of the code, and with the headings, and else in the order they are given.
 */
function calledIn(q: AskedPlan["file"], c: Col, x: Col | undefined, by: Col | undefined): AskedPlan["file"] {
  if (!x || !by || x === by || (c !== x && c !== by)) return q;
  const words = (t: string): Set<string> => new Set(bare(t.replace(/_/g, " ")).split(" ").filter(Boolean)),
    keyed = (col: Col, v: string): string => {
      const i = col.raw.findIndex((r) => bare(r) === bare(v)),
        w = i < 0 ? "" : wordOf(col, i);
      return bare(w) === bare(v) ? "" : w;
    },
    near = (name: string, col: Col, v: string): number => {
      const own = words(`${col.name} ${col.say ?? ""}`),
        key = words(keyed(col, v));
      return [...words(name)].reduce((n, w) => n + (key.has(w) ? 4 : 0) + (own.has(w) ? 1 : 0), 0);
    },
    holds = (col: Col, v: string): boolean => col.raw.some((r) => bare(r) === bare(v)),
    twice = [...new Set(q.called.map((k) => bare(k.value)))].flatMap((v) => {
      const l = q.called.filter((k) => bare(k.value) === v);
      return l.length === 2 && holds(x, v) && holds(by, v) ? [l as [(typeof l)[0], (typeof l)[0]]] : [];
    });
  if (!twice.length) return q;
  const straight = twice.reduce((n, [a, b]) => n + near(a.name, x, a.value) + near(b.name, by, b.value), 0),
    crossed = twice.reduce((n, [a, b]) => n + near(b.name, x, b.value) + near(a.name, by, a.value), 0),
    other = new Set(twice.map(([a, b]) => (crossed > straight === (c === x) ? a : b)));
  return { ...q, called: q.called.filter((k) => !other.has(k)) };
}
/** Words before a number that say when, or how far along: "w4", "visit 2". */
const WHEN =
  /^(?:w|wk|week|d|day|h|hr|hour|m|mo|month|min|y|yr|year|t|time|visit|round|session|wave|phase|stage|level|grade|term|block|trial|run|attempt|go)s?$/i;
/** "C1" to "C6": columns told apart by a running number alone, which counts them and says nothing of what they are. */
function onlyNumbered(among: readonly string[]): boolean {
  const all = among.map((s) => /^([A-Za-z][A-Za-z _.-]{0,11}?)[ _.-]?(\d{1,2})$/.exec(squash(s))),
    word = all[0]?.[1]?.toLowerCase() ?? "";
  return (
    among.length > 1 &&
    all.every((m) => m?.[1]?.toLowerCase() === word) &&
    !WHEN.test(word) &&
    Math.max(...all.map((m) => Number(m![2]))) <= among.length + 4
  );
}
function namesFor(q: AskedPlan["file"], text: string, among: readonly string[] = []): (value: string) => string | undefined {
  // The 10 of "Pain neutral /10" is where its scale ends, and a number that all the headings have tells none of them apart: a name may leave such a number out.
  const figures = (s: string): string[] => s.match(/\d+(?:\.\d+)?/g) ?? [],
    shared = among.length > 1 ? figures(among[0]!).filter((n) => among.every((v) => figures(v).includes(n))) : [],
    known = new Set(figures(text)),
    codes = onlyNumbered(among);
  return (value) => {
    const name = squash(q.called.find((c) => bare(c.value) === bare(value))?.name ?? "");
    if (!name || name.length > 48) return undefined;
    const all = figures(value),
      own = figures(value.replace(/(?:\/|\bout of)\s*\d+(?:\.\d+)?\s*\)?\s*$/i, " ")).filter((n) => !shared.includes(n)),
      day = parseDay(value);
    if (day?.grain === "day" && dayFits(day.d, name)) return name;
    // The number of a survey's question, "I_Q3", is no number of its answers'.
    const asked =
      (codes && among.includes(value)) || /^(?:[A-Za-z]{1,4}[_ .-])?(?:Q|item)[_ ]?\d{1,3}[a-z]?(?:$|[_ .:-]+\p{L}{3})/iu.test(squash(value));
    return own.every((n) => asked || figures(name).includes(n) || /^\d$/.test(value)) && figures(name).every((n) => all.includes(n) || known.has(n))
      ? name
      : undefined;
  };
}
type Places = {
  of: (i: number) => number | null;
  dp: number;
  date?: boolean;
  steps?: string[];
  /** The steps stand in no order of their own. */ loose?: true;
  /** The steps as the file's headings write them, "5 min". */ said?: string[];
  codes?: { 0: string; 1: string };
};
const stepsIn = (c: Col, rows: readonly number[], said: readonly string[], called?: (value: string) => string | undefined): Places | Cant => {
  const l = levelsOf(c, rows, [...said, ""], called);
  return isCant(l)
    ? l
    : {
        of: (i) => (l.of(i) < 0 ? null : l.of(i)),
        dp: 0,
        steps: l.names,
        ...(l.inOrder ? {} : { loose: true as const }),
        ...(l.codes ? { codes: l.codes } : {}),
      };
};
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const LONG_MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const WEEK = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
/**
 * Who has no row at all in a file of links or sightings, where another table lists everybody: of 38 advisers one was asked by nobody, and a picture of "each of them" has
 * to show a nought. Not where the list is mostly of others, such as all the birds of a county beside the few that were seen.
 */
function withNone(t: Table, c: Col, paper: Paper): { names: string[]; of: number } | null {
  const own = new Set(c.raw.map((r) => bare(r)).filter(Boolean));
  if (own.size < 5) return null;
  for (const o of paper.m.tables) {
    if (o === t || o.made || o.n < own.size) continue;
    for (const key of o.cols) {
      const all = key.raw.map((r) => bare(r));
      if (all.some((v) => !v) || new Set(all).size !== all.length || ![...own].every((v) => all.includes(v))) continue;
      const names = key.raw.filter((r) => !own.has(bare(r))).map(squash);
      return names.length && names.length * 4 <= all.length ? { names, of: all.length } : null;
    }
  }
  return null;
}
/**
 * What another table of the project has for each place, where the plan names the places by it: a list of the stops with "1.3" km for stop 4, and "1.3 km" in the plan. Only
 * where one column of one table has exactly those numbers for every place that is drawn; anything else a plan says of its places stays unproven.
 */
function placesCalled(
  q: AskedPlan["file"],
  c: Col,
  rows: readonly number[],
  t: Table,
  paper: Paper,
): { at?: Map<number, number>; dp: number; called: string; unit: string } | null {
  const own = [...new Set(rows.flatMap((i) => (has(c, i) && c.num![i] !== null ? [c.num![i]!] : [])))];
  if (own.length < 3) return null;
  const said = own.map((v) => {
      const name = q.called.find((k) => bare(k.value) === bare(String(v)))?.name ?? "",
        w = written(name).filter((k) => k.unit);
      return w.length === 1 ? w[0]! : null;
    }),
    unit = said[0]?.unit ?? "";
  if (!unit || said.some((w) => !w || w.unit !== unit) || own.every((v, k) => v === said[k]!.v)) return null;
  for (const o of paper.m.tables) {
    if (o === t || o.made) continue;
    for (const key of o.cols) {
      const at = own.map((v) => key.raw.flatMap((r, i) => (squash(r) && Number(squash(r)) === v ? [i] : [])));
      if (!at.every((l) => l.length === 1)) continue;
      const d = o.cols.find((k) => k !== key && k.num && own.every((_, j) => k.num![at[j]![0]!] === said[j]!.v));
      if (d) return { at: new Map(own.map((v, j) => [v, said[j]!.v])), dp: Math.max(...said.map((w) => w!.dp)), called: headed(d, o), unit };
    }
  }
  return { dp: 0, called: "", unit };
}
/** Where each row stands along the bottom: to scale for numbers and days, in the file's own order for names. */
function placesIn(c: Col, step: string, rows: readonly number[], called?: (value: string) => string | undefined): Places | Cant {
  const gap = (i: number) => !c.num || !has(c, i);
  if (c.type === "date" && c.num) {
    // To the nearest thousandth of a second: a day's fraction for one o'clock comes out a hair before it.
    const day = (i: number) => new Date(Math.round(c.num![i]! * 864e5)),
      put = (f: (d: Date) => number) => (i: number) => (gap(i) ? null : f(day(i)));
    if (step === "month of the year") return { of: put((d) => d.getUTCMonth()), dp: 0, steps: MONTHS };
    if (step === "weekday") return { of: put((d) => (d.getUTCDay() + 6) % 7), dp: 0, steps: WEEK };
    if (step === "hour of the day") return { of: put((d) => d.getUTCHours()), dp: 0 };
    const to = (d: Date) =>
      step === "year"
        ? Date.UTC(d.getUTCFullYear(), 0, 1)
        : step === "month"
          ? Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1)
          : step === "day"
            ? Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())
            : step === "hour"
              ? Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), d.getUTCHours())
              : +d;
    return { of: put((d) => to(d) / 864e5), dp: 0, date: true };
  }
  if (step && step !== "year" && !(c.num && rows.every((i) => gap(i) || c.num![i]! % 1 === 0)))
    return { cant: `The column "${c.name}" holds no dates, so it has no "${step}".` };
  if (c.num && rows.some((i) => !gap(i))) return inWordsOf(c, rows) ?? { of: (i) => (gap(i) ? null : c.num![i]!), dp: c.dp };
  const l = levelsOf(c, rows, ["", ""], called);
  if (isCant(l)) return l;
  return { of: (i) => (l.of(i) < 0 ? null : l.of(i)), dp: 0, steps: l.names };
}
/** ", days" of a column that says "1 day", "7 days" and "28 days", where the scale prints 1, 7 and 28. */
function tailIn(c: Col, rows: readonly number[]): string {
  const own = new Set(
    rows.flatMap((i) =>
      has(c, i) ? [(/^[-\u2212]?\d[\d,]*(?:\.\d+)?\s?(\p{L}{1,12})$/u.exec(squash(c.raw[i] ?? ""))?.[1] ?? "").toLowerCase()] : [],
    ),
  );
  if (!own.size || own.has("")) return "";
  const long = [...own].sort((a, b) => b.length - a.length)[0]!;
  return [...own].every((w) => w === long || `${w}s` === long) ? `, ${long}` : "";
}
/** "Apr" to "Mar" are steps with names, and no scale from 3 to 14. A month that is missing keeps its place, and its name where the others are months. */
function inWordsOf(c: Col, rows: readonly number[]): Places | null {
  if (c.type !== "order" || !c.levels) return null;
  const l = rows.filter((i) => has(c, i)),
    at = l.map((i) => c.num![i]!),
    name = new Map(l.map((i) => [c.num![i]!, squash(c.raw[i] ?? "")]));
  // "Week 3" says its own number, and so does "2019/20".
  if (l.every((i) => squash(c.raw[i] ?? "").includes(String(Math.trunc(c.num![i]!))))) return null;
  const own = [...name.keys()].sort((a, b) => a - b),
    lo = own[0]!,
    whole = at.every((v) => v % 1 === 0) && own.at(-1)! - lo < 60,
    months = [...name.values()].every((s) => monthOf(s) >= 0 && /^[a-z]{3,9}\.?$/i.test(s)),
    long = months && [...name.values()].some((s) => s.replace(".", "").length > 4),
    steps = whole
      ? Array.from(
          { length: own.at(-1)! - lo + 1 },
          (_, k) => name.get(lo + k) ?? (months ? (long ? LONG_MONTHS : MONTHS)[(((lo + k) % 12) + 12) % 12]! : ""),
        )
      : own.map((v) => name.get(v)!),
    // A missing step without a name of its own would print as nothing at all.
    full = steps.every(Boolean) ? steps : own.map((v) => name.get(v)!);
  return { of: (i) => (has(c, i) ? (full === steps && whole ? c.num![i]! - lo : own.indexOf(c.num![i]!)) : null), dp: 0, steps: full };
}
function groupsOf(rows: readonly Entry[]): { row: number; at: number; is: Entry[] }[] {
  const all = new Map<string, { row: number; at: number; is: Entry[] }>();
  for (const r of rows) {
    const key = `${r.row}|${r.at}`,
      had = all.get(key);
    if (had) had.is.push(r);
    else all.set(key, { row: r.row, at: r.at, is: [r] });
  }
  return [...all.values()].sort((a, b) => a.row - b.row || a.at - b.at);
}
