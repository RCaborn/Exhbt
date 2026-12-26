import type { Numbers } from "./asked-numbers";
import { type AskedPlan, bare, type Cant, isCant, listed, meant } from "./asked-plan";
import { has } from "./col";
import { mean, median } from "./draw/scale";
import { date, number } from "./draw/text";
import { thereOrNot } from "./forms/yes-no";
import { isUnit, monthOf, parseDay, plainName, squash } from "./num";
import type { Paper } from "./paper";
import { dayFits, hoursOf, momentsIn, timesOfDay } from "./asked-day";
import { clockSaid, colons, timeOf, unclear } from "./clock";
import { type Clock, written } from "./written";
import { codedPeople, personLike } from "./person";
import { namesRow } from "./serial";
import type { Col, Table } from "./table";

/** Readings drawn behind an average, at most. With more than this the averages stand alone. */
const READINGS = 600,
  SPLIT = 8;

/** One number to be: a row of the file, and which of the measured columns it is read from. */
type Entry = { i: number; k: number; row: number; at: number };

/** The numbers code works out of a long file, as `file` asks: the rows left out, the step of a date, the split, and the sum. */
export function fromFile(p: AskedPlan, paper: Paper): Numbers | Cant {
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
  let clock: Clock | undefined, clockAt: Clock | undefined, day: Col | undefined;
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
    const both = momentsIn(t, cols.x, cols.by);
    if (both) {
      cols.x = both.x;
      delete cols.by;
      if (both.by) cols.by = both.by;
      day = both.day;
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
  const several = Y.length > 1;
  // A row holds two or three numbers side by side. With five rooms in x and two bands in by, the bands are the sides and each room is a row.
  if (["pairs", "sides"].includes(p.kind) && !several && cols.x && cols.by && kindsIn(cols.x) > 3 && kindsIn(cols.by) < 4)
    [cols.x, cols.by] = [cols.by, cols.x];
  const { x, by, over } = cols,
    how = q.how || (Y.length ? "each" : "count");
  // A dated event has its name and its day, and nothing was measured.
  if (!Y.length && how !== "count" && p.kind !== "dates") return { cant: `"${how}" needs a column in y.` };
  if (p.kind === "dates" && !Y.length && !by) return { cant: 'Dated events need the column that names each event in "by".' };
  if (["lines", "cloud", "dates"].includes(p.kind) && !x) return { cant: `"${p.kind}" needs a column in x.` };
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

  const left = leftIn(t, q.leaveOut, several ? Y : []);
  if (isCant(left)) return left;
  const { gone } = left;
  let kept = left.rows;
  // What names each row of the picture, and what runs across it. Columns side by side are the lines or the rows of a picture, or the numbers across each of its rows.
  const over1 = several && ["pairs", "sides", "whole"].includes(p.kind),
    sideways = ["lines", "pairs", "sides", "whole", "cloud", "dates"].includes(p.kind),
    across = !over1 && sideways ? x : undefined,
    called = over1 ? (by ?? x) : (by ?? (across ? undefined : x)),
    // Two numbers for each of 27 students and no name for any of them, or only their codes: each row of the file is a row of the picture, and prints no name.
    unnamed = over1 && how === "each" && (!called || onlyCodes(t, called, kept)),
    named = unnamed ? undefined : called;
  let half = 0;
  if (unnamed) {
    const whole = kept.filter((i) => Y.every((c) => has(c, i) && !gone(c, i)));
    half = kept.length - whole.length;
    kept = whole;
    if (!kept.length) return { cant: "No row of the file has a number in every one of those columns." };
  }
  if (several && !over1 && named)
    return { cant: `${Y.length} columns in y are ${Y.length} things compared already, so "${named.name}" can't split them too.` };
  if (over1 && by && x)
    return { cant: `With ${Y.length} columns in y the rows are named by one column, and there are two, "${x.name}" and "${by.name}".` };
  const heads = several ? headings(Y, [...p.strong, p.note.on, p.title], namesFor(q, text)) : [];
  if (isCant(heads)) return heads;
  const N =
    several && !over1
      ? { names: heads, of: () => 0, inOrder: false }
      : unnamed
        ? placed(kept)
        : named
          ? levelsOf(named, kept, [...p.strong, p.note.on, p.title], namesFor(q, text))
          : { names: [""], of: () => 0, inOrder: true };
  if (isCant(N)) return N;
  if (p.kind === "lines" && N.names.length > SPLIT)
    return {
      cant: `${named ? `The column "${named.name}" has ${N.names.length} values` : `There are ${N.names.length} columns in y`}, and lines are split into ${SPLIT} at most.`,
    };
  // With a mark for each row of the file there is no step to gather them by.
  const A: Places | Cant | null = over1
    ? { of: () => 0, dp: 0, steps: heads }
    : across
      ? p.kind === "lines" || p.kind === "cloud" || p.kind === "dates"
        ? placesIn(across, how === "each" ? "" : q.step, kept)
        : stepsIn(across, kept, [...p.strong, p.title], namesFor(q, text))
      : null;
  if (A && isCant(A)) return A;
  if (p.kind === "cloud" && x && !x.num) return { cant: `The column "${x.name}" holds words, and a cloud needs numbers both ways.` };

  const rows = kept.flatMap((i) =>
      (several ? Y : [undefined]).flatMap((_, k): Entry[] => {
        const row = several && !over1 ? k : N.of(i),
          at = over1 ? k : A ? A.of(i) : 0;
        return row < 0 || at === null ? [] : [{ i, k, row, at }];
      }),
    ),
    // What a rate is worked out of needs both its numbers.
    under = (i: number): number | null => (over ? (over.num && has(over, i) ? over.num[i]! : null) : 1),
    top = ({ i, k }: Entry): number | null => (Y[k]?.num && has(Y[k]!, i) && !gone(Y[k]!, i) ? Y[k]!.num![i]! : null),
    value = (e: Entry): number | null => {
      const v = top(e),
        u = under(e.i);
      return v === null || !u ? null : (v / u) * rate.times;
    },
    nought = over ? new Set(rows.filter((e) => under(e.i) === 0 && top(e) !== null).map((e) => e.i)).size : 0,
    unit = !over && rate.times === 1 && Y.every((c) => c.unit === Y[0]?.unit) ? Y[0]?.unit : undefined,
    most = (l: readonly (number | null)[]): number => Math.max(0, ...l.map((v) => Math.abs(v ?? 0))),
    // A number divided by another has as many figures as anybody asks for: five of them are enough to print from.
    fine = (l: readonly (number | null)[]): number =>
      over || rate.times !== 1 ? Math.max(0, Math.min(6, 4 - Math.floor(Math.log10(most(l) || 1)))) : Math.max(0, ...Y.map((c) => c.dp)),
    codes = ("codes" in N ? N.codes : undefined) ?? A?.codes,
    base = {
      names: N.names,
      inOrder: N.inOrder,
      ...(unnamed
        ? {
            unnamed: true as const,
            ...(called ? { codeOf: Object.fromEntries(kept.map((i, k) => [bare(called.raw[i] ?? ""), String(k + 1)])) } : {}),
          }
        : {}),
      ...(codes ? { codes } : {}),
      from: t.from,
      ...(unit && how !== "count" && how !== "share" ? { column: unit } : {}),
      called: { ...(x && !over1 ? { at: headed(x, t) } : {}), ...(Y.length === 1 && !over ? { v: headed(Y[0]!, t) } : {}) },
      ...(clock ? { clock } : {}),
      ...(clockAt ? { clockAt } : {}),
      ...(day ? { moments: true as const } : {}),
      ...(days ? { days: true as const } : {}),
      notes: [
        ...(t.recast ?? []),
        ...leftSaid(t, q.leaveOut, several ? Y : [], { x, by, along: p.kind === "lines" }),
        ...(over
          ? [
              `Each number is ${how === "each" ? "" : "the total of "}${listed(Y.map((c) => plainName(c.name)))} divided by ${how === "each" ? "" : "the total of "}${plainName(over.name)}${rate.times === 1 ? "" : `, times ${number(rate.times)}`}.`,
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
    place = (v: number[]) => (A ? { at: { v, dp: A.dp, ...(A.date ? { date: true } : {}), ...(A.steps ? { steps: A.steps } : {}) } } : {});
  if (!rows.length) return { cant: "Nothing is left in the file once those rows are left out." };
  const cells = groupsOf(rows),
    own =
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

  if (p.kind === "dates" && !Y.length) {
    if (N.names.length < rows.length)
      return {
        cant: `"${named!.name}" names ${N.names.length} things and the file has ${rows.length} dated events. Put the column that names each event in "by".`,
      };
    return { ...base, inOrder: true, row: rows.map((r) => r.row), ...place(rows.map((r) => r.at)), v: rows.map(() => 1), dp: 0 };
  }
  if (how === "each") {
    const twice = p.kind === "cloud" || p.kind === "dates" ? undefined : cells.find((c) => c.is.length > 1);
    if (twice)
      return {
        cant: `Several rows of the file share one place (${cells.filter((c) => c.is.length > 1).length} times), so one mark can't be drawn for each. Ask for "average", "median" or "sum".`,
      };
    const v = rows.map(value);
    return { ...base, row: rows.map((r) => r.row), ...place(rows.map((r) => r.at)), v, dp: fine(v) };
  }
  if ((own || !over) && how !== "sum" && (how === "average" || how === "median") && rows.filter((r) => value(r) !== null).length <= READINGS) {
    const v = rows.map(value);
    return {
      ...base,
      row: rows.map((r) => r.row),
      ...place(rows.map((r) => r.at)),
      v,
      dp: fine(v),
      ...(cells.some((c) => c.is.length > 1) ? { how, ...whose(t, cells, [...Y, ...Object.values(cols)]) } : {}),
    };
  }
  const each = { ...base, row: cells.map((c) => c.row), ...place(cells.map((c) => c.at)) };
  if (how === "share") {
    const want = Y.map((c) => answersIn(c, kept, q.values)),
      lost = want.find(isCant);
    if (lost) return lost;
    const yes = (e: Entry) => [Y[e.k]!.raw[e.i] ?? "", wordOf(Y[e.k]!, e.i)].some((w) => (want[e.k] as Set<string>).has(bare(w)));
    const part = cells.map((c) => c.is.filter(yes).length),
      held = cells.map((c) => c.is.filter((e) => has(Y[e.k]!, e.i) || /[\p{L}\p{N}]/u.test(Y[e.k]!.raw[e.i] ?? "") || yes(e))),
      gave = held.map((l) => l.filter((e) => yes(e) || !gaveNone(Y[e.k]!, e.i))),
      ours = sharesTold(part, held, gave, `${text}\n${p.finding}`) ? held : gave,
      of = ours.map((l) => l.length),
      silent = held.reduce((a, l) => a + l.length, 0) - of.reduce((a, n) => a + n, 0);
    if (silent) each.notes = [...each.notes, `Left out: ${number(silent)} who gave no answer.`];
    // Only a picture of shares draws a part beside its whole. On a line or a list of dots the number is the share itself, out of a hundred.
    if (p.kind !== "shares") return { ...each, v: part.map((v, i) => (of[i] ? (100 * v) / of[i]! : null)), dp: 1 };
    return { ...each, v: part, of, dp: 0 };
  }
  if (how === "count") return { ...each, v: cells.map((c) => c.is.filter((e) => !Y.length || has(Y[e.k]!, e.i)).length), dp: 0 };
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
/** Each reading behind an average is one student's, or one patient's, where a column names somebody else for every one of them. A person measured twice in one place makes them readings again. */
function whose(t: Table, cells: readonly { is: readonly Entry[] }[], used: readonly Col[]): { readingIs?: string } {
  const c = t.cols.find(
    (c) =>
      !c.made &&
      !used.some((u) => u.name === c.name) &&
      personLike(c.name) &&
      cells.every(({ is }) => is.every((e) => squash(c.raw[e.i] ?? "")) && new Set(is.map((e) => bare(c.raw[e.i]!))).size === is.length),
  );
  if (!c) return {};
  const word = plainName(c.name)
    .replace(/_/g, " ")
    .replace(/[\s.]*(?:id|no|num\w*|code|ref|initials|#)\.?$/i, "")
    .trim()
    .toLowerCase()
    .replace(/(?<=[^s])s$/, "");
  return {
    readingIs: /^[a-z]{4,}$/.test(word) && !/^(?:part|subj|resp\w*|name|case|user|people|person|subject|participant)$/.test(word) ? word : "person",
  };
}
/** Somebody who gave no answer isn't in a share of the answers. "Don't know" is one, but "No reply from the shop" is a thing that happened to them. */
const NO_ANSWER =
  /^(?:n\/?a|not (?:applicable|answered|stated)|no (?:answer|response|reply)|prefer(?:s|red)? not to (?:say|answer)|skipped|blank|missing|refused)\b(?!\s+(?:from|by|within|after|until)\b)/i;
/** The file's own words say so, or its key of codes left this one without a meaning, as 99 is for "No answer". */
const gaveNone = (c: Col, i: number): boolean => (c.levels && c.lv && !squash(wordOf(c, i)) ? !has(c, i) : NO_ANSWER.test(wordOf(c, i)));
/** Whether the write-up counts them in all the same: its own numbers are those of everybody asked, and not those of the people who answered. */
function sharesTold(part: readonly number[], held: readonly (readonly unknown[])[], gave: readonly (readonly unknown[])[], text: string): boolean {
  const said = written(text),
    hits = (l: readonly (readonly unknown[])[], other: readonly (readonly unknown[])[]) =>
      l.filter((q, i) => {
        if (q.length === other[i]!.length || !q.length) return false;
        const pct = (100 * part[i]!) / q.length,
          not = (100 * part[i]!) / (other[i]!.length || 1);
        return said.some(
          (w) =>
            (!w.dp && w.v === q.length) ||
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
function headings(Y: readonly Col[], said: readonly string[], called: (value: string) => string | undefined): string[] | Cant {
  const units = [...new Set(Y.map((c) => c.unit ?? ""))],
    names = inWords(Y.map((c) => called(c.name) ?? called(plainName(c.name)) ?? squash((c.say ?? plainName(c.name)).replace(/_/g, " "))));
  if (units.length > 1 && units.every(Boolean))
    return {
      cant: `The columns in y are in different units (${listed(units)}), and one scale can't hold them. Ask for the one that proves the finding.`,
    };
  // The plan's own word for a column is the one a reader sees, where only one of its words can mean it.
  return names.map((n, k) => {
    const mine = said.slice(0, -2).filter((s) => s && meant(names, s) === k);
    return mine.length === 1 ? squash(mine[0]!) : n;
  });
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
  const same = t.cols.find((c) => c.name === said);
  if (same) return same;
  for (const names of [t.cols.map((c) => c.name), t.cols.map((c) => c.say ?? ""), t.cols.map((c) => c.code ?? c.alias ?? "")]) {
    const k = meant(
      names.map((n) => n.replace(/_/g, " ")),
      said.replace(/_/g, " "),
    );
    if (k >= 0) return t.cols[k];
  }
  return undefined;
}
/** A column's heading in words, with its unit: "Time, min". */
const headed = (c: Col, t: Table): string => {
  const said = squash((c.say ?? plainName(c.name)).replace(/_/g, " ")),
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
): { rows: number[]; gone: (c: Col, i: number) => boolean } | Cant {
  let rows = Array.from({ length: t.n }, (_, i) => i);
  const cells = new Map<Col, Set<string>>();
  for (const l of leave) {
    const c = columnOf(t, l.column);
    if (!c) return { cant: `The file has no column called "${l.column}", named in leaveOut.` };
    // Of six volunteers' columns only four have a "<LOQ". A value that some column named here holds is no slip where another lacks it.
    const own = [...new Set([...c.raw.map(squash), ...rows.map((i) => wordOf(c, i))].filter(Boolean))],
      there = l.values.filter(
        (v) =>
          !v.trim() ||
          meant(own, v) >= 0 ||
          own.some((a) => bare(a) === bare(v)) ||
          !leave.some((o) => o !== l && o.values.some((w) => bare(w) === bare(v)) && columnOf(t, o.column)?.raw.some((a) => bare(a) === bare(v))),
      ),
      out = answersIn(c, rows, there);
    if (isCant(out)) return out;
    // In one of several columns side by side a value is left out by itself: volunteer 1 keeps the reading of an hour that volunteer 2 has none for.
    if (beside.includes(c)) cells.set(c, out);
    else rows = rows.filter((i) => !said1(c, i, out));
  }
  return { rows, gone: (c, i) => !!cells.get(c) && said1(c, i, cells.get(c)!) };
}
const said1 = (c: Col, i: number, out: ReadonlySet<string>): boolean =>
  out.has(bare(c.raw[i] ?? "")) || (!!bare(wordOf(c, i)) && out.has(bare(wordOf(c, i))));
const low = (t: string): string => (/^\p{Lu}\p{Ll}*(?!\S)/u.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t),
  either = (l: readonly string[]): string => (l.length < 2 ? (l[0] ?? "") : `${l.slice(0, -1).join(", ")} or ${l.at(-1)}`);
/** What was left out, in words. A blank in one of several columns side by side is nothing anybody left out. */
function leftSaid(t: Table, leave: AskedPlan["file"]["leaveOut"], beside: readonly Col[], named: { x?: Col; by?: Col; along: boolean }): string[] {
  const cells = (l: AskedPlan["file"]["leaveOut"][number]) => beside.some((c) => c === columnOf(t, l.column)),
    all = Array.from({ length: t.n }, (_, i) => i),
    // "Well B5" and "City of London" are things with a name. "Correct 0" is a code, and says something only as how many rows have it.
    said = leave
      .filter((l) => !cells(l))
      .flatMap((l) => {
        const c = columnOf(t, l.column),
          out = c && answersIn(c, all, l.values);
        if (!c || !out || isCant(out)) return [];
        const n = all.filter((i) => said1(c, i, out)).length,
          name = headed({ ...c, unit: undefined }, t),
          given = l.values.map(squash).filter(Boolean),
          rows = `${number(n)} ${n === 1 ? "row" : "rows"}`,
          words = given.every((v) => /\p{L}{4}/u.test(v) && !rangeOf(v, c)),
          amounts = given.every((v) => rangeOf(v, c) || /^-?[\d.,]+$/.test(v)),
          unit = c.unit && amounts ? ` ${c.unit}` : "";
        if (!n) return [];
        if (!given.length) return [`${rows} with nothing under \u201c${name}\u201d`];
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
    given = [...new Set(leave.filter(cells).flatMap((l) => l.values.map(squash).filter(Boolean)))];
  return [
    ...(said.length ? [`Left out: ${listed(said)}.`] : []),
    ...(given.length ? [`Left out: what the file gives as ${listed(given.map((v) => `"${v}"`))}.`] : []),
  ];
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
    lost: string[] = [];
  for (const s of said) {
    // "" names the blanks, and a column without any has none to leave out.
    if (!s.trim()) {
      out.add("");
      continue;
    }
    const within = rangeOf(s, c);
    if (within) {
      for (const i of rows) if (has(c, i) && within(c.num![i]!)) out.add(bare(c.raw[i] ?? ""));
      continue;
    }
    const n = Number(s),
      hit = all.filter((a) => bare(a) === bare(s) || (s.trim() !== "" && Number.isFinite(n) && a !== "" && Number(a) === n)),
      year = !hit.length && c.type === "date" && /^\d{4}$/.test(s.trim()) ? all.filter((a) => new RegExp(`(?<!\\d)${s.trim()}(?!\\d)`).test(a)) : [],
      near = hit.length || year.length ? -1 : meant(all, s);
    if (!hit.length && !year.length && near < 0) lost.push(s);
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
  // Among worded answers a bare number is one the codebook gives no word for, and as a rule it means that nobody answered.
  const odd = clear.filter((n) => /^-?\d{1,4}$/.test(n));
  if (odd.length && odd.length < clear.length && clear.every((n) => odd.includes(n) || /\p{L}{3}/u.test(n)))
    return {
      cant: `The column "${c.name}" holds ${listed(odd)} among its worded answers, and nothing says what ${odd.length > 1 ? "they stand" : "it stands"} for. If it means no answer, name it in leaveOut.`,
    };
  // The plan's own names for the codes, where no two of them are one.
  // "03/03/2025" is a day as a file types it, and "3 Mar 2025" as a person reads it.
  const typed = raw.map((r) => (/^\d{1,4}[/.-]\d{1,2}[/.-]\d{1,4}$/.test(r) ? parseDay(r) : null)),
    days = c.type === "date" && typed.every((d) => d?.grain === "day") ? typed.map((d) => date(d!.d, "day")) : null,
    years = new Set((days ?? []).map((d) => d.slice(-4))),
    shown = days && clear.every((n, k) => bare(n) === bare(raw[k]!)) ? days.map((d) => (years.size === 1 ? d.slice(0, -5) : d)) : clear,
    given = raw.map((r, k) => called(r) ?? called(wordOf(c, first.get(r)!)) ?? called(clear[k]!) ?? shown[k]!),
    all = new Set(given.map(bare)).size === given.length ? given : shown;
  return { names: all, of: (i) => at.get(squash(c.raw[i] ?? "")) ?? -1, inOrder, ...(codes1 ? { codes: codes1 } : {}) };
}
/** A name in the plan stands for a value of the file, as long as it keeps the value's own numbers and brings in none that the write-up lacks. */
function namesFor(q: AskedPlan["file"], text: string): (value: string) => string | undefined {
  const figures = (s: string): string[] => s.match(/\d+(?:\.\d+)?/g) ?? [],
    known = new Set(figures(text));
  return (value) => {
    const name = squash(q.called.find((c) => bare(c.value) === bare(value))?.name ?? "");
    if (!name || name.length > 48) return undefined;
    const own = figures(value),
      day = parseDay(value);
    if (day?.grain === "day" && dayFits(day.d, name)) return name;
    return own.every((n) => figures(name).includes(n) || /^\d$/.test(value)) && figures(name).every((n) => own.includes(n) || known.has(n))
      ? name
      : undefined;
  };
}
type Places = { of: (i: number) => number | null; dp: number; date?: boolean; steps?: string[]; codes?: { 0: string; 1: string } };
const stepsIn = (c: Col, rows: readonly number[], said: readonly string[], called?: (value: string) => string | undefined): Places | Cant => {
  const l = levelsOf(c, rows, [...said, ""], called);
  return isCant(l) ? l : { of: (i) => (l.of(i) < 0 ? null : l.of(i)), dp: 0, steps: l.names, ...(l.codes ? { codes: l.codes } : {}) };
};
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const LONG_MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const WEEK = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
/** Where each row stands along the bottom: to scale for numbers and days, in the file's own order for names. */
function placesIn(c: Col, step: string, rows: readonly number[]): Places | Cant {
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
  const l = levelsOf(c, rows, ["", ""]);
  if (isCant(l)) return l;
  return { of: (i) => (l.of(i) < 0 ? null : l.of(i)), dp: 0, steps: l.names };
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
