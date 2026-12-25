import { movedMost } from "./most-moved";
import { apart, behind } from "./behind";
import { denied, othersOf } from "./denies";
import { leadLine } from "@/components/graphs/draw/tells";
import { date, dateShow, number } from "@/components/graphs/draw/text";
import { inUnit, named } from "./likeness";
import { headingUnit, isGap, isUnit, monthOf, normaliseUnit, parseDay, plainName, squash } from "./num";
import type { Paper } from "./paper";
import type { Behind, Cell, Copied, Split } from "./plan";
import { unproved } from "./prove";
import type { Material } from "./read-all";
import { sorter } from "./reworked";
import { clausesOf, dirs, fieldOf, masked } from "./said";
import { several } from "./shapes";
import type { Col, Table } from "./table";
import { hourOf } from "./hour";
import { stretchedTimes } from "./times";
import { whenOf } from "./when";

/**
 * Two points of a run were copied, and the student's own file holds the whole run: "Schools stop in August while cafés
 * peak" is two numbers for each, and the spreadsheet has all twelve months. Drawn as lines over the year, with January
 * and August marked, a stranger sees it at once.
 *
 * It is a run when the copied names are places along an order that stands in the file (months, weeks, years, doses) and
 * every copied number comes back at its own place. The other steps are then read, or worked out, in that same way and no
 * other. One number that doesn't come back, or two lines that would do as well as each other, and there is no run.
 */
export type Run = {
  /** The plan with every step of the run in it: a line for each copied row. */
  p: Copied;
  /** The cells that were copied, by row and step of the run. */
  given: { i: number; j: number }[];
  /** The way every step was worked out, when it was worked out from rows. */
  b?: Behind;
  /** Everything added up at each step, for "the total stays level". */
  total?: (number | null)[];
};
export type Found = { run: Run | null; /** Why there is none, for the log. */ why: string };
/** A run has this many steps or more, this many lines or fewer, and this many copied numbers to print. */
const STEPS = [4, 60] as const,
  LINES = 4,
  CELLS = 8;

/* ---------------- what is a run ---------------- */

const lower = (s: string) =>
  squash(s)
    .toLowerCase()
    .replace(/\u2019/g, "'");
/** Words that count steps going by. "Site 3", "Plot 2", "Trial 4" and "Pupil 5" number things that could stand in any order. */
const COUNTS =
  "days?|weeks?|wks?|months?|terms?|semesters?|quarters?|years?|yrs?|sessions?|lessons?|rounds?|laps?|visits?|stages?|phases?|waves?|seasons?|sprints?|epochs?|generations?|iterations?|versions?|drafts?|attempts?|cycles?|chapters?|hours?|hrs?|minutes?|mins?|seconds?|secs?|steps?";
/** Headings whose numbers are a scale: time, a dose, a distance, a temperature. */
const SCALE = new RegExp(
    `\\b(?:${COUNTS}|time|elapsed|age|dos(?:e|es|age)|conc(?:entration)?s?|strength|distance|depth|height|altitude|length|width|thickness|angle|slope|temp(?:erature)?s?|voltage|current|pressure|force|load|mass|weight|speed|power|frequency|wavelength|ph|humidity|volume|size)\\b`,
    "i",
  ),
  COUNT = new RegExp(`^(?:${COUNTS})$`, "i");
const DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"],
  SEASONS = ["spring", "summer", "autumn", "winter"],
  NUMBER = /^(\D*?)[\s#.:_-]*((?:(?<=^|[\s(])[-\u2212])?\d+(?:\.\d+)?)\s*(\D*)$/,
  val = (s: string) => Number(s.replace("\u2212", "-"));
/** "Autumn 1" to "Summer 2" are the half terms of a school year, which starts in autumn. */
const HALF = /^(autumn|spring|summer)(?: term)?[\s,:-]*(?:half(?: term)? ?)?([12])$/i,
  halfOf = (s: string): number => {
    const m = HALF.exec(squash(s));
    return m ? 2 * ["autumn", "spring", "summer"].indexOf(m[1]!.toLowerCase()) + Number(m[2]) - 1 : -1;
  };
type Along = { at: number[]; kind: string };
/** What a label would be a step of, so that months are never put in one run with a year's total: the kind of time, or the words round its number. */
function sortOf(label: string): string | null {
  if (halfOf(label) >= 0) return "half term|";
  const s = squash(label),
    w = whenOf(s);
  if (w) return w.loose || /^(?:Site|Test|Point|Check)$/.test(w.kind) ? null : `${w.kind}|${lower(w.rest)}`;
  const d = parseDay(s);
  if (d) return `date|${d.grain}`;
  if (hourOf(s) !== null) return "clock";
  const n = NUMBER.exec(s);
  return n ? `number|${lower(n[1]!)}|${lower(n[3]!)}` : null;
}
/** Where each label stands, when they are all places along one run; null when they aren't. `head` is what stands over them, or what the write-up calls them. */
function along(labels: string[], head: string): Along | null {
  const n = labels.length,
    sort = labels[0] === undefined ? null : sortOf(labels[0]);
  if (n < STEPS[0] || !sort || new Set(labels.map(lower)).size < n || labels.some((l) => sortOf(l) !== sort)) return null;
  const w = labels.map(whenOf),
    kind = sort.split("|")[0]!,
    done = (at: number[]): Along | null => (new Set(at).size === n ? { at, kind } : null);
  if (kind === "half term") return done(labels.map(halfOf));
  if (w[0]) {
    // A week and a year have no first day, so they start where the file starts.
    if (w[0].round) {
      const list = kind === "Day" ? DAYS : SEASONS,
        at = labels.map((l) => list.findIndex((d) => lower(l).replace(/^fall/, "autumn").startsWith(d)));
      if (at.some((v) => v < 0)) return null;
      const turn = at.map((v) => (v - at[0]! + list.length) % list.length);
      return done(turn.every((v, i) => !i || v > turn[i - 1]!) ? turn : at);
    }
    let at = w.map((q) => q!.at);
    /* A school year has three terms, and four seasons where winter is one. They are as far apart as each other. */ if (
      kind === "Term" &&
      labels.every((l) => /spring|summer|autumn|fall|winter/i.test(l) && /\d{4}/.test(l))
    ) {
      const per = labels.some((l) => /winter/i.test(l)) ? 4 : 3,
        turn = (l: string) =>
          SEASONS.findIndex((d) =>
            lower(l)
              .replace(/\bfall\b/, "autumn")
              .includes(d),
          ),
        y = at.map((v) => Math.floor(v / 6));
      at = labels.map((l, i) => y[i]! * per + turn(l));
    }
    if (kind === "Month" && at.every((v) => v < 12)) {
      const down = at.flatMap((v, i) => (i && v < at[i - 1]! ? [i] : []));
      if (down.length === 1 && at[n - 1]! < at[0]!) at = at.map((v, i) => (i >= down[0]! ? v + 12 : v));
    }
    return done(at);
  }
  if (kind === "date") return done(labels.map((l) => parseDay(l)!.d));
  if (kind === "clock") return done(labels.map((l) => hourOf(l)!));
  const [, stem = "", tail = ""] = sort.split("|"),
    last = stem.split(" ").at(-1) ?? "";
  if (!(stem ? COUNT.test(last) || (SCALE.test(stem) && !!tail) : tail ? isUnit(tail) || SCALE.test(`${head} ${tail}`) : SCALE.test(head)))
    return null;
  return done(labels.map((l) => val(NUMBER.exec(squash(l))![2]!)));
}
const ONES = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"],
  EASY = /^(?:after|at|on|in|the|of|from|since|by|age|aged|about|a|an|and|per|to|no|number|first|start|end)$/;
/** Which step a copied name means: its own words, the same month or week or year, the same number where the words round it are the scale's, or the start and the end. -1 when none does, or two do. */
function stepOf(name: string, labels: string[], q: Along, head: string): number {
  const one = (f: (l: string, i: number) => boolean): number => {
      const at = labels.flatMap((l, i) => (f(l, i) ? [i] : []));
      return at.length === 1 ? at[0]! : at.length ? -2 : -1;
    },
    n = lower(name);
  let k = one((l) => lower(l) === n);
  if (k !== -1) return k;
  if (q.kind === "half term") {
    const h = halfOf(name);
    if (h >= 0) return one((_, i) => q.at[i] === h);
  }
  const w = whenOf(name);
  if (w && !w.loose) {
    k = one((l) => {
      const o = whenOf(l);
      return (
        !!o &&
        o.kind === w.kind &&
        (w.round
          ? lower(o.said).slice(0, 3) === lower(w.said).slice(0, 3)
          : o.at === w.at || (w.kind === "Month" && o.at % 12 === w.at % 12 && (o.at < 12 || w.at < 12)))
      );
    });
    if (k !== -1) return k;
  }
  const d = parseDay(name);
  if (d && q.kind === "date") {
    k = one((_, i) => Math.floor(q.at[i]!) === Math.floor(d.d));
    if (k !== -1) return k;
  }
  // "3 March", over dates that say the year as well.
  const m = /^(\d{1,2})(?:st|nd|rd|th)?(?: of)? ([a-z]{3,9})$/i.exec(n) ?? /^([a-z]{3,9}) (\d{1,2})(?:st|nd|rd|th)?$/i.exec(n);
  if (m && q.kind === "date") {
    const [day, mo] = /^\d/.test(m[1]!) ? [Number(m[1]), monthOf(m[2]!)] : [Number(m[2]), monthOf(m[1]!)];
    if (mo >= 0) {
      k = one((_, i) => {
        const t = new Date(Math.floor(q.at[i]!) * 864e5);
        return t.getUTCDate() === day && t.getUTCMonth() === mo;
      });
      if (k !== -1) return k;
    }
  }
  const hour = q.kind === "clock" ? hourOf(name) : null;
  if (hour !== null) return one((_, i) => Math.abs(q.at[i]! - hour) < 1e-6);
  const ends =
    /^(?:at |in |by |on )?(?:the )?(?:very )?(start|beginning|outset|baseline|first|end|finish|last|final)(?: (?:of|day|week|month|year|visit|session|lesson|reading)\b.*)?$/.exec(
      n,
    )?.[1];
  if (ends) {
    const lo = Math.min(...q.at),
      hi = Math.max(...q.at);
    return q.at.indexOf(/^(?:end|finish|last|final)$/.test(ends) ? hi : lo);
  }
  // The number, and nothing beside it that the scale doesn't say too: "24 hours" under "Time (h)", "Week 10" under "Week".
  const bare = n.replace(new RegExp(`\\b(?:${ONES.join("|")})\\b`, "g"), (t) => String(ONES.indexOf(t))),
    nums = bare.match(/[-\u2212]?\d+(?:\.\d+)?/g) ?? [];
  if (nums.length !== 1 || q.kind === "date" || q.kind === "clock") return -1;
  const unit = headingUnit(head).unit,
    around = lower(
      `${head} ${q.kind} ${unit ?? ""} ${
        NUMBER.exec(squash(labels[0]!))
          ?.slice(1, 4)
          .filter((_, i) => i !== 1)
          .join(" ") ?? ""
      }`,
    )
      .split(/[^a-z\u00b0%\u00b5]+/)
      .filter(Boolean),
    rest = bare
      .replace(nums[0]!, " ")
      .split(/[^a-z\u00b0%\u00b5]+/)
      .filter(Boolean);
  if (
    !rest.every(
      (t) =>
        EASY.test(t) ||
        around.some(
          (a) =>
            a === t ||
            (a.length > 2 && t.length > 2 && (a.startsWith(t.slice(0, -1)) || t.startsWith(a.slice(0, -1)))) ||
            normaliseUnit(a) === normaliseUnit(t) ||
            inUnit(t, a) === 1,
        ),
    )
  )
    return -1;
  const v = val(nums[0]!);
  return one((l, i) => (w || whenOf(l) ? val(/\d+(?:\.\d+)?/.exec(l)?.[0] ?? "x") : q.at[i]!) === v);
}

/* ---------------- the numbers ---------------- */

/** The copied number, or one that rounds to it. */
function back(v: number, c: Cell): boolean {
  const tol = 0.5 * 10 ** -c.dp * (1 + 1e-9) + 1e-9 * Math.abs(c.v);
  return c.bound === "+" || c.bound === ">" ? v >= c.v - tol : c.bound === "<" ? v <= c.v + tol : Math.abs(v - c.v) <= tol;
}
/** The copied plan as lines: whose line each is, and which copied name goes with which of its numbers. */
type Lined = { names: string[]; steps: string[]; cell: (i: number, s: number) => Cell | null; /** The steps are the copied rows. */ down: boolean };
function lined(p: Copied): Lined[] {
  const R = p.rows,
    A = p.across,
    out: Lined[] = [];
  if (p.kind === "pairs" || p.kind === "sides" || p.kind === "lines") {
    out.push({ names: R.map((r) => r.name), steps: A.map((a) => a.name), cell: (i, s) => R[i]!.cells[s] ?? null, down: false });
    if ((p.kind === "pairs" || p.kind === "sides") && R.length > 1)
      out.push({ names: A.map((a) => a.name), steps: R.map((r) => r.name), cell: (i, s) => R[s]!.cells[i] ?? null, down: true });
  }
  if (p.kind === "dots" && R.length > 1) out.push({ names: [""], steps: R.map((r) => r.name), cell: (_, s) => R[s]!.cells[0] ?? null, down: true });
  return out;
}
/** Every line of a run, before it is a plan: what each step is called, where it stands, and the numbers of each line. */
type Lines = {
  labels: string[];
  q: Along;
  head: string;
  /** The heading that stands over the steps in the file, by itself. */ title: string;
  /** The step each copied name is. */ at: number[];
  v: (number | null)[][];
  b?: Behind;
  total?: (number | null)[];
};

/* ---------------- worked out from rows, as the search found ---------------- */

const label = (c: Col) => squash(c.name.split(" / ").at(-1)!),
  over = (c: Col) => c.name.split(" / ").slice(0, -1).join(" / ");
/** The columns that go on from the copied ones: months across the top, a column for each week. */
function columnsOn(t: Table, cols: string[]): Col[] {
  const mine = cols.map((n) => t.cols.find((c) => c.name === n));
  if (mine.some((c) => !c)) return [];
  const sort = sortOf(label(mine[0]!));
  if (!sort || mine.some((c) => sortOf(label(c!)) !== sort)) return [];
  const all = t.cols.filter((c) => !c.made && c.num && c.type !== "date" && sortOf(label(c)) === sort),
    twice = new Set(all.map((c) => lower(label(c)))).size < all.length;
  if (!twice) return all;
  // "Sales, Jan" and "Orders, Jan" are two runs side by side.
  const own = new Set(mine.map((c) => over(c!)));
  return own.size === 1 ? all.filter((c) => own.has(over(c))) : [];
}
type Wider = { split: Split; labels: string[]; q: Along; head: string; title: string; made?: Table };
/** The split that holds the copied steps, with every step of the file in it. */
function wider(t: Table, s: Split | undefined, names: string[], said: string, m: Material): Wider | null {
  if (!s || s.kind === "stats") return null;
  if (s.kind === "columns") {
    const cols = columnsOn(t, s.cols),
      labels = cols.map(label),
      head = `${over(cols[0] ?? ({ name: "" } as Col))} ${said}`,
      q = along(labels, head);
    return q ? { split: { kind: "columns", cols: cols.map((c) => c.name) }, labels, q, head, title: "" } : null;
  }
  const c = t.cols.find((x) => x.name === s.col);
  if (!c) return null;
  if (s.kind === "ranges") {
    // Each copied step is one value of a number column, or a month or a year of a date column.
    if (!c.num) return null;
    const seen = [...new Set(Array.from(c.num).filter((v) => !Number.isNaN(v)))].sort((a, b) => a - b);
    if (c.type === "date") {
      const d = byDate(t, names),
        q = d ? along(d.c.levels!, said) : null;
      return d && q
        ? { split: { kind: "levels", col: d.c.name, levels: d.c.levels! }, labels: d.c.levels!, q, head: said, title: "", made: d.t }
        : null;
    }
    if (s.ranges.some(([a, b]) => a !== b) || seen.length > STEPS[1]) return null;
    const labels = seen.map(String),
      head = `${c.name} ${said}`,
      q = along(labels, head);
    return q ? { split: { kind: "ranges", col: c.name, ranges: seen.map((v): [number, number] => [v, v]) }, labels, q, head, title: c.name } : null;
  }
  // Single days out of a column of dates: every day it has readings on.
  const days = c.made
    ? t.cols.find((x) => x.type === "date" && !!x.num && !x.made && (x.name === c.made || c.name.startsWith(`${plainName(x.name)}, `)))
    : undefined;
  if (days && names.every((n) => parseDay(n)?.grain === "day")) {
    const all = [
      ...new Set(
        Array.from(days.num!)
          .filter((v) => !Number.isNaN(v))
          .map(Math.floor),
      ),
    ].sort((a, b) => a - b);
    if (all.length > STEPS[1]) return null;
    const iso = all.map((d) => new Date(d * 864e5).toISOString().slice(0, 10)),
      q = along(iso, `${days.name} ${said}`);
    return q
      ? {
          split: { kind: "ranges", col: days.name, ranges: all.map((d): [number, number] => [d, d + 0.99999]) },
          labels: iso.map((d) => dayName(d, iso)),
          q,
          head: `${days.name} ${said}`,
          title: days.name,
        }
      : null;
  }
  // Weeks and months cut from a column of dates: every one the file runs over, cut the same way.
  if (c.odds !== undefined) {
    for (const labels of further(names)) {
      const q = along(labels, said),
        more = q
          ? stretchedTimes({ ...t, cols: t.cols.filter((x) => x.odds === undefined) }, labels, said, m.sentences).find((x) => x.name === c.name)
          : undefined;
      if (q && more)
        return {
          split: { kind: "levels", col: c.name, levels: labels },
          labels,
          q,
          head: said,
          title: "",
          made: { ...t, cols: t.cols.map((x) => (x === c ? more : x)) },
        };
    }
    return null;
  }
  const w = sorter(t, c);
  if (!w || w.levels.length > STEPS[1]) return null;
  const day = c.type === "date" && c.num,
    labels = day ? w.levels.map((l) => dayName(l, w.levels)) : w.levels,
    head = `${c.name} ${said}`,
    q = along(day ? w.levels : labels, head);
  return q ? { split: { kind: "levels", col: c.name, levels: w.levels }, labels, q, head, title: c.made ? "" : c.name } : null;
}
const dayName = (iso: string, all: string[]) => {
  const v = all.map((s) => parseDay(s)?.d ?? 0),
    show = dateShow(v),
    t = date(parseDay(iso)?.d ?? 0, show),
    y = new Set(v.map((d) => new Date(d * 864e5).getUTCFullYear()));
  return y.size === 1 && (show === "day" || show === "month") ? t.replace(/ \d{4}$/, "") : t;
};
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
  ym = (d: number) => {
    const t = new Date(Math.floor(d) * 864e5);
    return t.getUTCFullYear() * 12 + t.getUTCMonth();
  },
  dayOf = (k: number) => Date.UTC(Math.floor(k / 12), k % 12, 1) / 864e5;
/** A table with its column of dates put into months, quarters or years, whichever the copied names are, with every one of them the dates run over. Null when no column of dates can be read so, or a bare "April" could be either of two. */
function byDate(t: Table, names: string[]): { t: Table; c: Col } | null {
  const w = names.map(whenOf),
    kind = w[0]?.kind,
    size = kind === "Month" ? 1 : kind === "Quarter" ? 3 : kind === "Year" && names.every((n) => /^\d{4}$/.test(n.trim())) ? 12 : 0;
  if (!size || w.some((q) => q!.kind !== kind)) return null;
  for (const c of t.cols) {
    if (c.type !== "date" || !c.num || c.made || (c.grain !== "day" && c.grain !== "time")) continue;
    let lo = Infinity,
      hi = -Infinity;
    for (const v of c.num) {
      if (v < lo) lo = v;
      if (v > hi) hi = v;
    }
    if (!(hi > lo)) continue;
    const a = Math.floor(ym(lo) / size),
      z = Math.floor(ym(hi) / size),
      n = z - a + 1,
      bare = names.some((s) => !/\d{4}/.test(s));
    if (n < STEPS[0] || n > STEPS[1] || (bare && n > 12 / size)) continue;
    const years = Math.floor(ym(lo) / 12) !== Math.floor(ym(hi) / 12) && !bare,
      levels = Array.from({ length: n }, (_, i) => {
        const k = (a + i) * size,
          y = Math.floor(k / 12);
        return size === 12 ? String(y) : `${size === 1 ? MONTHS[k % 12] : `Q${(k % 12) / 3 + 1}`}${years ? ` ${y}` : ""}`;
      }),
      lv = Int16Array.from(c.num, (v) => (Number.isNaN(v) ? -1 : Math.floor(ym(v) / size) - a));
    const made: Col = {
      ...c,
      name: `${plainName(c.name)}, by ${kind!.toLowerCase()}`,
      type: "order",
      num: undefined,
      grain: undefined,
      raw: Array.from(lv, (k) => (k < 0 ? "" : levels[k]!)),
      levels,
      lv,
      ordered: true,
      made: c.name,
    };
    return { t: { ...t, cols: [...t.cols, made] }, c: made };
  }
  return null;
}
/** The same table for a search about these steps alone: their rows, the numbers, and the columns of words the copied words have something to do with. */
function cutTo(t: Table, c0: Col, on: number[], names: string[], words: string): Table {
  const at = Array.from({ length: t.n }, (_, i) => i).filter((i) => on.includes(c0.lv![i]!)),
    w = ` ${lower(words).replace(/[^a-z0-9]+/g, " ")} `,
    told = (c: Col) => {
      const l = c.levels ?? [...new Set(c.raw.map(squash))];
      return (
        l.length <= 3 ||
        (names.length > 1 && l.length <= 200 && (named(names, l)?.score ?? 0) >= 0.5) ||
        l.some((s) => s.length > 2 && w.includes(` ${lower(s).replace(/[^a-z0-9]+/g, " ")} `))
      );
    };
  return {
    ...t,
    n: at.length,
    left: [],
    keep: Uint8Array.from(at, (i) => t.keep[i]!),
    cols: t.cols
      .filter((c) => c === c0 || (!c.made && c.type !== "date" && ((c.num && c.type !== "group") || told(c))))
      .map((c) => ({
        ...c,
        raw: c.raw.length ? at.map((i) => c.raw[i]!) : c.raw,
        ...(c.num ? { num: Float64Array.from(at, (i) => c.num![i]!) } : {}),
        ...(c.lv ? { lv: Int16Array.from(at, (i) => c.lv![i]!) } : {}),
      })),
  };
}
/** Every name that goes on from the copied ones, in the shape they were written in: "Week 1" to "Week 14", Jan to Dec. Longest first, since the last weeks may hold nothing. */
function further(names: string[]): string[][] {
  const w = names.map(whenOf),
    kind = w[0]?.kind;
  if (w.some((q) => !q || q.kind !== kind)) {
    const n = names.map((s) => NUMBER.exec(squash(s)));
    if (n.some((q) => !q || lower(q[1]!) !== lower(n[0]![1]!) || lower(q[3]!) !== lower(n[0]![3]!))) return [];
  }
  if (kind === "Month") return [MONTHS];
  if (kind === "Day")
    return [
      ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
      ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
    ];
  if (kind === "Quarter") return [["Q1", "Q2", "Q3", "Q4"]];
  const n = names.map((s) => NUMBER.exec(squash(s))!);
  if (n.some((q) => !q || q[3]) || n.some((q) => !Number.isInteger(val(q[2]!)))) return [];
  const low = Math.min(...n.map((q) => val(q[2]!))),
    high = Math.max(...n.map((q) => val(q[2]!))),
    from = low === 0 ? 0 : 1,
    stem = n[0]![1]!.trim();
  return Array.from({ length: Math.max(0, STEPS[1] - high) }, (_, i) => STEPS[1] - i).map((to) =>
    Array.from({ length: to - from + 1 }, (_, i) => `${stem ? `${stem} ` : ""}${from + i}`),
  );
}
/** The run the search's own way gives, when every copied number comes back at its step. */
function worked(p: Copied, L: Lined, b: Behind, m: Material, said: string): Lines | string {
  if (b.miss || b.hit < b.of || b.bands || b.each) return "the way the numbers came back doesn't go on past them";
  const t = b.made ?? m.tables.find((q) => q.id === b.table);
  if (!t) return "no table";
  const s = L.down ? b.rows : b.across,
    w = wider(t, s, L.steps, said, m);
  if (!w) return "the names aren't places along a run in the file";
  const at = L.steps.map((n) => stepOf(n, w.labels, w.q, w.head));
  if (at.some((k) => k < 0) || new Set(at).size < at.length) return "a copied name is no step of the run";
  const whose = L.down ? b.across : b.rows,
    wide: Behind = { ...b, rows: whose, across: w.split, ...(w.made ? { made: w.made } : {}) };
  if (!whose) delete wide.rows;
  const plan = (rows: string[]): Copied => ({
    ...p,
    kind: "lines",
    across: w.labels.map((name) => ({ name })),
    rows: rows.map((name) => ({ name, cells: [] })),
  });
  const got = apart(wide, plan(L.names), m);
  if (!got) return "the steps can't be worked out";
  const v = L.names.map(() => w.labels.map((): number | null => null)),
    used = w.labels.map(() => 0);
  for (const c of got.cells) {
    used[c.j]! += c.rows.length;
    v[c.i]![c.j] = Number.isFinite(c.v) ? c.v : null;
  }
  // Nobody counted anything in a week with no rows at all, and that isn't the same as none.
  if (b.stat === "count")
    for (const row of v)
      row.forEach((_, j) => {
        if (!used[j]) row[j] = null;
      });
  let total: Lines["total"];
  if (b.stat === "total" || b.stat === "count") {
    const all: Behind = { ...wide };
    delete all.rows;
    if (!whose || whose.kind === "levels" || whose.kind === "ranges") {
      const sum = apart(all, plan([""]), m);
      if (sum)
        total = w.labels.map((_, j) => {
          const c = sum.cells.find((x) => x.j === j);
          return c && c.rows.length ? c.v : null;
        });
    }
  }
  return { labels: w.labels, q: w.q, head: w.head, title: w.title, at, v, b: wide, ...(total ? { total } : {}) };
}

/* ---------------- cells as they stand ---------------- */

/** How much it tells that a number is this one and not another, in powers of ten: a mark out of nine says little, £29,177 a good deal. */
const worth = (c: Cell): number => {
  const a = Math.abs(c.v),
    w = 10 ** -c.dp;
  return a >= w ? Math.min(3, Math.floor(Math.log10(a / w) + 1e-9) + 0.8) : 0;
};
type Line = { name: string; v: (number | null)[]; key: string };
/** The one line of a table that gives back these numbers at their steps: the one that bears the name, or else, where none does, the only one there is, when the numbers can't have met by luck. */
function lineOf(all: Line[], want: { at: number; c: Cell }[], near: (n: string) => boolean): Line | null {
  if (!want.length) return null;
  const fits = all.filter((l) => want.every(({ at, c }) => l.v[at] !== null && l.v[at] !== undefined && back(l.v[at]!, c)));
  if (!fits.length) return null;
  const same = fits.filter((l) => near(l.name));
  if (same.length) return same.every((l) => l.v.every((v, k) => v === same[0]!.v[k])) ? same[0]! : null;
  if (fits.length > 1 || all.some((l) => near(l.name))) return null;
  return want.length > 1 && want.reduce((s, q) => s + worth(q.c), 0) - Math.log10(Math.max(1, all.length)) >= 3 ? fits[0]! : null;
}
/** The run that stands in a table as it is: steps across the top, down the side, or a row for each reading with its step and its group. */
function asItStands(p: Copied, L: Lined, m: Material, said: string): Lines | string {
  const fits = (t: Table) => t.n <= STEPS[1] * STEPS[1] && t.cols.length <= 120,
    own = m.tables.filter((t) => !t.made && fits(t)),
    tables = [...own, ...several(m).tables.filter((t) => fits(t) && !own.includes(t))],
    k = p.unit === "%" ? [1, 100] : [1],
    want = L.names.map((_, i) => L.steps.map((_, s) => L.cell(i, s))),
    out: (Lines & { rank: number })[] = [],
    word = `${p.measure} ${p.title}`;
  let why = "no table holds every copied number at its own step";
  const from = (t: Table) => (t.from.file === p.from.file && t.from.kind === p.from.kind ? 2 : 0) + (t.from.part === p.from.part ? 1 : 0),
    put = (t: Table, labels: string[], q: Along, head: string, title: string, lines: Line[], adds = false) => {
      const at = L.steps.map((n) => stepOf(n, labels, q, head));
      if (at.some((x) => x < 0) || new Set(at).size < at.length) return;
      for (const scale of k) {
        const all = scale === 1 ? lines : lines.map((l) => ({ ...l, v: l.v.map((x) => (x === null ? null : x * scale)) })),
          names = [...new Set(all.map((l) => l.name))],
          hit = L.names[0] ? named(L.names, names) : null,
          got = L.names.map((name, i) =>
            lineOf(
              all,
              want[i]!.flatMap((c, s) => (c ? [{ at: at[s]!, c }] : [])),
              (n) =>
                name
                  ? (!!hit && hit.score >= 0.5 && names[hit.at[i]!] === n) || lower(n) === lower(name)
                  : all.length === 1 || (n.length > 2 && lower(word).includes(lower(plainName(n)))),
            ),
          );
        if (got.some((l) => !l) || new Set(got.map((l) => l!.key)).size < got.length) {
          why = got.some(Boolean) ? "not every copied number comes back" : why;
          continue;
        }
        const v = got.map((l) => l!.v);
        const T = adds
          ? labels.map((_, j) => {
              const c = all.map((l) => l.v[j]).filter((x): x is number => x !== null && x !== undefined);
              return c.length ? c.reduce((a, x) => a + x, 0) : null;
            })
          : undefined;
        out.push({ labels, q, head, title, at, v, ...(T ? { total: T } : {}), rank: from(t) });
        return;
      }
    };
  const counts = !/%|\bper ?cent|\baverage|\bmean\b|\bmedian|\brate\b/i.test(`${p.measure} ${p.unit ?? ""} ${p.tail ?? ""}`),
    cell = (c: Col, i: number): number | null => (c.num && !Number.isNaN(c.num[i]!) ? c.num[i]! : null);
  for (const t of tables) {
    const rows = Array.from({ length: t.n }, (_, i) => i),
      numbers = t.cols.filter((c) => c.num && c.type !== "date" && !c.made),
      words = t.cols
        .filter(
          (c) =>
            !c.made &&
            (!c.num || c.type === "group") &&
            c.raw.length === t.n &&
            (c.type === "label" || c.type === "group" || c.type === "other" || (c.type === "order" && !!c.levels)),
        )
        .slice(0, 4);
    // Steps across the top, a line for each row.
    const sets = new Map<string, Col[]>();
    for (const c of numbers) {
      const s = sortOf(label(c));
      if (s) for (const key of [s, `${s}|${over(c)}`]) (sets.get(key) ?? sets.set(key, []).get(key)!).push(c);
    }
    if (t.n <= 400)
      for (const cols of new Set([...sets.values()].filter((l) => l.length >= STEPS[0] && l.length <= STEPS[1]))) {
        const labels = cols.map(label),
          head = `${over(cols[0]!)} ${said}`,
          q = along(labels, head);
        if (!q) continue;
        for (const w of words.length ? words : [null])
          put(
            t,
            labels,
            q,
            head,
            "",
            rows.map((i) => ({ name: w ? squash(w.raw[i]!) : "", v: cols.map((c) => cell(c, i)), key: String(i) })),
            counts,
          );
      }
    // Steps down the side, a line for each column of numbers.
    for (const c of t.cols.filter((x) => !x.made && x.raw.length === t.n && x.type !== "other")) {
      const raw = rows.map((i) => squash(c.raw[i]!)),
        full = rows.filter((i) => raw[i] && !isGap(raw[i]!));
      if (full.length < STEPS[0]) continue;
      const day = c.type === "date" && c.num,
        head = `${c.name} ${said}`,
        name = (i: number) => (day ? new Date(Math.floor(c.num![i]!) * 864e5).toISOString().slice(0, 10) : raw[i]!),
        keys = new Set(full.map((i) => lower(name(i))));
      if (keys.size < STEPS[0] || keys.size > STEPS[1]) continue;
      const first = new Map<string, number>();
      for (const i of full) if (!first.has(lower(name(i)))) first.set(lower(name(i)), i);
      const iso = [...first.values()].map(name),
        q0 = along(iso, head);
      if (!q0) continue;
      const to = iso.map((_, k1) => k1).sort((a, b) => q0.at[a]! - q0.at[b]!),
        labels = to.map((x) => (day ? dayName(iso[x]!, iso) : iso[x]!)),
        q: Along = { ...q0, at: to.map((x) => q0.at[x]!) },
        where = new Map(to.map((x, j) => [lower(iso[x]!), j]));
      const others = numbers.filter((x) => x !== c),
        fill = (l: number[], y: Col) => {
          const v = labels.map((): number | null => null);
          for (const i of l) v[where.get(lower(name(i)))!] = cell(y, i);
          return v;
        };
      if (keys.size === full.length) {
        put(
          t,
          labels,
          q,
          head,
          c.name,
          others.map((y) => ({ name: plainName(y.name), v: fill(full, y), key: y.name })),
        );
        continue;
      }
      // A row for each reading, with its step and whose it is: one reading for each of them, or it isn't a cell as it stands.
      for (const w of words.filter((x) => x !== c)) {
        const by = new Map<string, number[]>();
        for (const i of full) {
          const g = squash(w.raw[i]!);
          (by.get(g) ?? by.set(g, []).get(g)!).push(i);
        }
        if (by.size > 60 || [...by.values()].some((l) => new Set(l.map((i) => lower(name(i)))).size < l.length)) continue;
        for (const y of others.filter((x) => x !== w))
          put(
            t,
            labels,
            q,
            head,
            c.name,
            [...by].map(([g, l]) => ({ name: g, v: fill(l, y), key: g })),
            counts,
          );
      }
    }
  }
  if (!out.length) return why;
  out.sort((a, b) => b.rank - a.rank);
  const best = out.filter((o) => o.rank === out[0]!.rank),
    told = (o: Lines) => o.v.map((l) => l.join()).join("|");
  return best.some((o) => told(o) !== told(best[0]!)) ? "two runs would do as well as each other" : best[0]!;
}

/* ---------------- the plan with every step in it ---------------- */

/** The first and the last month of a file that starts or stops part way through hold only some of what they would. */
function whole(l: Lines, m: Material): Set<number> {
  const off = new Set<number>(),
    b = l.b,
    s = b?.across;
  if (!b || !s || s.kind === "stats" || s.kind === "columns" || (b.stat !== "total" && b.stat !== "count")) return off;
  const t = b.made ?? m.tables.find((q) => q.id === b.table),
    c = t?.cols.find((x) => x.name === s.col);
  if (!t || !c) return off;
  const days = c.type === "date" ? c : t.cols.find((x) => x.type === "date" && c.name.startsWith(`${plainName(x.name)}, `));
  if (!days?.num || (days.grain !== "day" && days.grain !== "time")) return off;
  const seen = [
    ...new Set(
      Array.from(days.num)
        .filter((v) => !Number.isNaN(v))
        .map(Math.floor),
    ),
  ].sort((x, y) => x - y);
  if (seen.length < 8) return off;
  const gaps = seen
      .slice(1)
      .map((v, i) => v - seen[i]!)
      .sort((x, y) => x - y),
    usual = Math.max(3, 2 * gaps[Math.floor(gaps.length * 0.9)]!),
    n = l.labels.length;
  const span = (j: number): [number, number] | null => {
    if (s.kind === "ranges") return s.ranges[j]!;
    const lv = c.lv;
    if (!lv) return null;
    const mine = Array.from(days.num!).filter((v, i) => lv[i] === j && !Number.isNaN(v));
    if (!mine.length) return null;
    const k = l.q.kind;
    if (k !== "Month") return null;
    const a = ym(Math.min(...mine)),
      z = ym(Math.max(...mine));
    return a === z ? [dayOf(a), dayOf(a + 1) - 1] : null;
  };
  const a = span(0),
    z = span(n - 1);
  if (a && seen[0]! - a[0] > usual) off.add(0);
  if (z && z[1] - seen.at(-1)! > usual) off.add(n - 1);
  return off;
}
const listed = (l: string[]) => (l.length > 1 ? `${l.slice(0, -1).join(", ")} and ${l.at(-1)}` : (l[0] ?? ""));
/** What one step is called, for "the other ten months". */
function stepWord(kind: string, name: string): string {
  const k = kind.toLowerCase(),
    w = lower(name)
      .split(/[^a-z]+/)
      .find((x) => COUNT.test(x));
  if (/^(?:month|day|week|year|quarter|half term|term|session|round|lap|visit|stage|phase|wave|season|version|draft|iteration)$/.test(k)) return k;
  return w &&
    /^(?:day|week|month|year|quarter|term|session|lesson|round|lap|visit|stage|phase|wave|season|epoch|version|draft|attempt|cycle|chapter|step)s?$/.test(
      w,
    )
    ? w.replace(/s$/, "")
    : k === "date"
      ? "date"
      : "point";
}
/** Which line is drawn strong: the answer's own, the one the title names first, or the one with the note. Where nothing says, neither. */
function led(p: Copied, L: Lined, whose: string[]): string[] {
  const own = L.down ? [] : p.strong;
  if (own.length === 1 || whose.length !== 2) return own.length < whose.length ? own : [];
  const k = leadLine(p.title, whose, own, L.down ? p.note?.at : p.note?.on);
  return k < 0 ? [] : [whose[k]!];
}
function planned(p: Copied, L: Lined, l: Lines, m: Material): Run {
  const given = new Set(l.at),
    part = whole(l, m),
    sorted = l.labels
      .map((_, j) => j)
      .filter((j) => given.has(j) || !part.has(j))
      .sort((a, b) => l.q.at[a]! - l.q.at[b]!),
    some = (j: number) => given.has(j) || l.v.some((r) => r[j] !== null && r[j] !== undefined),
    /* A step with nothing in it breaks the line. Before the first reading and after the last there is no line to break. */ order = sorted.slice(
      sorted.findIndex(some),
      sorted.findLastIndex(some) + 1,
    ),
    to = new Map(order.map((j, k) => [j, k]));
  // Months are written short, and a number stands alone under what it counts: "10", under "Week".
  const numbers = l.labels.map((s) => NUMBER.exec(squash(s))),
    bare =
      l.q.kind !== "Month" &&
      l.q.kind !== "date" &&
      l.q.kind !== "clock" &&
      numbers.every((q) => q && !/\d/.test(q[3]!)) &&
      /* "Autumn 2021" and "Spring 2022" are more than their years. */ new Set(numbers.map((q) => lower(`${q![1]}|${q![3]}`))).size === 1,
    stem = bare ? squash(numbers[0]![1]!) : "",
    tail = bare ? squash(numbers[0]![3]!) : "",
    name = (j: number) => (bare ? numbers[j]![2]! : l.q.kind === "Month" ? (whenOf(l.labels[j]!)?.said ?? l.labels[j]!) : l.labels[j]!);
  // The axis is called what the file calls it, or what the write-up does. Months, years and dates need no name.
  const file = /^(?:column|col|unnamed|field) ?\d*$/i.test(l.title.trim()) ? "" : plainName(l.title).split(" / ").at(-1)!.trim(),
    mine = L.down ? p.rowIs : (p.acrossName ?? ""),
    stemmed = stem && COUNT.test(stem.split(" ").at(-1)!) ? stem : "",
    grain = l.q.kind === "date" ? parseDay(l.labels[0]!)?.grain : undefined,
    dated = grain === "quarter" || grain === "month" || grain === "year" ? grain : "date",
    runName = capital(
      l.q.kind === "date"
        ? dated
        : l.q.kind === "clock"
          ? "Time of day"
          : stemmed || (file.split(" ").length < 6 ? file : "") || plainName(mine) || (l.q.kind === "number" || l.q.kind === "Time" ? "" : l.q.kind),
    );
  const ends = new Set(L.steps.map((s) => squash(NUMBER.exec(squash(s))?.[3] ?? ""))),
    typed = ends.size === 1 && isUnit([...ends][0]!) ? [...ends][0]! : undefined;
  const unit =
      l.q.kind === "date" || l.q.kind === "clock" || l.q.kind === "Month"
        ? undefined
        : tail || headingUnit(l.title).unit || (L.down ? headingUnit(p.rowIs).unit : p.acrossUnit) || typed || undefined,
    at = order.map((j) => l.q.at[j]!),
    gaps = at.slice(1).map((v, i) => v - at[i]!),
    even = gaps.every((g) => Math.abs(g - gaps[0]!) < 1e-9),
    dp = Math.max(...L.names.flatMap((_, i) => L.steps.map((_, s) => L.cell(i, s)?.dp ?? 0)));
  const whose = L.names.map((n) => n || p.measure || "All"),
    rows = whose.map((n, i) => ({
      name: n,
      cells: order.map((j): Cell | null => {
        const s = l.at.indexOf(j),
          had = s >= 0 ? L.cell(i, s) : null;
        if (had) return had;
        const v = l.v[i]![j];
        return v === null || v === undefined ? null : { v: Number(v.toFixed(dp)), dp, text: number(v, dp) };
      }),
    }));
  const spots = L.names.flatMap((_, i) => L.steps.flatMap((_, s) => (L.cell(i, s) ? [{ i, j: to.get(l.at[s]!)! }] : []))),
    { note, skipped: _s, others: _o, limit, ...rest } = p,
    across = order.map((j, k) => ({ name: name(j), ...(even ? {} : { at: at[k]! }) }));
  const word = stepWord(l.q.kind === "date" ? dated : l.q.kind, runName),
    more = across.length - l.at.length,
    line = l.b
      ? `The other ${more} ${word}s are worked out from the ${p.from.kind === "doc-table" ? "table" : "file"} in the same way`
      : `The other ${more} ${word}s are read from the same table`,
    short = [...part].filter((j) => !given.has(j)).map(name);
  const q: Copied = {
    ...rest,
    kind: "lines",
    across,
    acrossName: runName,
    ...(unit ? { acrossUnit: unit } : {}),
    rows,
    rowIs: L.down ? (L.names[0] ? (p.acrossName ?? "") : "") : p.rowIs,
    rowsAre: L.down ? "" : p.rowsAre,
    strong: led(p, L, whose),
    ...(limit && limit.on === "values" ? { limit } : {}),
    leftOut: [
      ...notSteps(p.leftOut, l),
      line,
      ...(short.length
        ? [`${listed(short)} ${short.length > 1 ? "aren't" : "isn't"} shown, since the file holds only part of ${short.length > 1 ? "them" : "it"}`]
        : []),
    ],
  };
  if (note) {
    const s = L.steps.indexOf(L.down ? note.on : (note.at ?? "")),
      i = L.down ? (note.at ? L.names.indexOf(note.at) : L.names.length === 1 ? 0 : -1) : L.names.indexOf(note.on),
      row = i < 0 && whose.length === 1 ? 0 : i,
      last = spots.filter((g) => g.i === row).at(-1);
    if (row >= 0) {
      const j = s >= 0 ? to.get(l.at[s]!)! : last?.j;
      q.note = { text: note.text, on: whose[row]!, ...(j !== undefined ? { at: across[j]!.name } : {}) };
    }
  }
  return { p: q, given: spots, ...(l.b ? { b: l.b } : {}), ...(l.total ? { total: order.map((j) => l.total![j] ?? null) } : {}) };
}
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** "Not shown: 2016, 2017": those are drawn now. */
function notSteps(said: string[], l: Lines): string[] {
  const step = (s: string) => l.labels.some((x) => lower(x) === lower(s)) || stepOf(s, l.labels, l.q, l.head) >= 0,
    out: string[] = [];
  for (const line of said) {
    const m = /^(Not shown|Also in the table): (.*?)(\s\([^()]*\))?$/.exec(line);
    if (!m) {
      out.push(line);
      continue;
    }
    const left = m[2]!.split(/, | and /).filter((s) => !step(s) && !/^\d+ more$/.test(s));
    if (left.length) out.push(`${m[1]}: ${listed(left)}`);
  }
  return out;
}

/* ---------------- the title, held against every step ---------------- */

const STEP =
  "(?:month|week|day|year|quarter|term|session|lesson|round|lap|visit|stage|season|time|step|point|night|morning|weekend|hour|dose|reading)";
const HIGH =
    /\b(?:peak(?:s|ed|ing)?|highest|busiest|record|maximum|top(?:s|ped)?|high point|the most|most in|hottest|warmest|longest|largest|biggest|fullest|wettest|heaviest|strongest|tallest|crest(?:s|ed|ing)?|(?:reach\w*|at|hit) (?:its|their) (?:height|apex|zenith)|unbeat\w+|unmatched|unrivalled)\b/i,
  LOW =
    /\b(?:lowest|least(?! \d)|fewest|quietest|minimum|trough|bottomed|low point|record low|smallest|shortest|coldest|emptiest|driest|weakest|lightest|(?:hits?|hitting|reach\w*) (?:rock )?bottom|rock bottom|nadir)\b/i,
  EITHER = /\b(?:best|worst|fastest|slowest|cheapest|dearest|quickest|[a-z]{3,}iest)\b/i;
const NONE = /\b(?:stop(?:s|ped)?|none|nothing|nobody|no one|zero|vanish(?:es|ed)?|disappear(?:s|ed)?|dr(?:y|ies|ied) up|shuts?|ceased?)\b/i,
  LEVEL =
    /\b(?:level|steady|flat|stable|constant|unchanged|the same|hold(?:s|ing)? (?:up|firm|steady)|held (?:up|firm|steady)|no change|(?:barely|hardly|scarcely) (?:changed?|moved?|changes|moves)|(?:did|does)(?:n't| not) change)\b/i,
  ALL = /\b(?:totals?|overall|altogether|together|combined|sum|whole)\b/i;
/** "Best of the three": it ranks the lines, not the steps of one. */
const RANKS = /\b(?:of|among|out of) (?:the|all|any|both|its|every|\d)\b(?! (?:month|week|day|year|quarter|term|season))/i,
  /** "Grew fastest in May", "the biggest drop": it ranks the changes between steps. */ CHANGES =
    /\b(?:gr[eo]w\w*|r[io]se\w*|f[ea]ll\w*|climb\w*|dropp?\w*|improv\w*|chang\w*|declin\w*|sank|slid|shr[aiu]nk)\b[^,;]*\b(?:fastest|quickest|slowest|most|least|sharpest|steepest)\b|\b(?:fastest|quickest|slowest|sharpest|steepest|biggest|largest|smallest|greatest) (?:\w+ )?(?:rise|fall|drop|jump|change|growth|gain|loss|increase|decrease|decline)\b/i,
  MOST = /(?<!\bthe )(?<!\bat )\bmost(?: of)?\b(?! (?:in|of all)\b)|\bmajority\b/i;
/** "Most schools did not order", beside a line called Schools: how many of them, said of one step. It ranks no step of the line, so the run has nothing to say about it. */
function members(s: string, p: Copied): boolean {
  const m =
    /\bmost(?: of)?(?: the| its| their| our| my)? ([a-z]+)s (?:did|do|don['\u2019]t|didn['\u2019]t|had|have|were|weren['\u2019]t|are|aren['\u2019]t|could|would|will|still|never|also|[a-z]+ed)\b/i.exec(
      s,
    );
  if (!m) return false;
  const words = (t: string) =>
      t
        .toLowerCase()
        .split(/[^a-z]+/)
        .map((w) => w.replace(/s$/, "")),
    one = m[1]!.toLowerCase();
  return p.rows.some((q) => words(q.name).includes(one)) && !words(p.measure).includes(one);
}
const SETTLES =
    /\b(?:level(?:s|led|ling)? (?:off|out)|plateau\w*|flatten\w*|settl(?:e|es|ed|ing)|stall(?:ed|ing)|slow(?:s|ed|ing)? (?:down|after|from))\b/i,
  SPIKE =
    /\b(?:spik(?:e|es|ed|ing)|surg(?:e|es|ed|ing)|jump(?:s|ed|ing)?|leap(?:s|t|ed)?|soar(?:s|ed|ing)?|shot up|rocket(?:s|ed|ing)?|boom(?:s|ed|ing)?|balloon(?:ed|ing)|explod(?:e|es|ed|ing)|took off|takes off)\b/i,
  SLUMP =
    /\b(?:dip(?:s|ped|ping)?|slump(?:s|ed|ing)?|plung(?:e|es|ed|ing)|crash(?:es|ed|ing)?|collaps(?:e|es|ed|ing)|plummet\w*|tumbl(?:e|es|ed|ing)|nosediv\w*|crater(?:ed|ing)|sank|sinks|sinking|slid|sliding)\b/i,
  RETURNS = /\b(?:recover(?:s|ed|ing|y)?|bounc(?:e|es|ed|ing) back|return(?:s|ed|ing)? to|back (?:to|up|down)|turn(?:s|ed|ing)? (?:round|around))\b/i,
  SINCE = /\bsince\b/i;
const EVER = new RegExp(
    `\\b(?:always|never|throughout|constantly|continually|at all times|non-?stop|ever(?! since)|(?:all|whole|entire) (?:the )?${STEP}|(?:every|each|any|no)(?: single| one| other)? ${STEP}s?)\\b`,
    "i",
  ),
  SMOOTH = new RegExp(
    `\\b(?:steadily|gradually|consistently|continuously|slowly but surely|bit by bit|step by step|(?:keeps?|kept)(?: on)? [a-z]+ing|${STEP} (?:by|on|after) ${STEP})\\b`,
    "i",
  ),
  SUDDEN = /\b(?:sudden(?:ly)?|overnight|abruptly|at once|immediately|straight away|instantly|right away)\b/i;
const CROSS = /\b(?:overt(?:ake|akes|ook|aken)|cross(?:es|ed)?|pass(?:es|ed)|swap(?:s|ped)?|switch(?:es|ed)? places|leapfrog\w*)\b/i,
  CLOSE =
    /\b(?:caught up|catch(?:es|ing)? up|clos(?:es|ed|ing) the gap|narrow(?:s|ed|ing)?|widen(?:s|ed|ing)?|gap (?:grew|grows|shrank|shrinks|closed|closes))\b/i,
  FACTOR =
    /\b(?:doubl(?:e|es|ed|ing)|twice|halv(?:e|es|ed|ing)|half|trebl(?:e|es|ed)|tripl(?:e|es|ed)|quadrupl(?:e|es|ed)|(?:two|three|four|five|six|seven|eight|nine|ten|\d+(?:\.\d+)?) times)\b/i;
const FIRST = /\b(?:at (?:first|the start|the beginning)|initially|to begin with|started? (?:out|off)|from the (?:start|beginning))\b/i,
  LAST = /\b(?:by the end|in the end|at the end|finally|eventually|ended? up|finish(?:es|ed)? up|now|today|these days)\b/i,
  ONLY = /\bonly\b/i,
  OFTEN = new RegExp(
    `\\b(?:\\d+|${ONES.slice(1).join("|")}|half|most|many|some|few|several)(?: out)? of (?:the |all )?(?:\\d+|${ONES.slice(1).join("|")})? ?${STEP}s\\b`,
    "i",
  );
/** What the copied numbers were too few to show: why the words aren't true of every step now drawn, or can't be checked. Null when they hold. */
export function against(r: Run, text: string, paper?: Paper, on?: { i: number; j: number }): string | null {
  const p = r.p,
    others = paper ? othersOf(p, paper) : [],
    no = (w: string, why: string) => `"${w}" ${why}`;
  if (!text.trim()) return null;
  // What the checks of the words say of every step now drawn. What they say of the copied steps alone was judged already, by them or by the second look, and isn't news.
  const steps0 = [...new Set(r.given.map((g) => g.j))].sort((a, b) => a - b),
    few: Copied = {
      ...p,
      across: steps0.map((j) => p.across[j]!),
      rows: p.rows.map((q, i) => ({ ...q, cells: steps0.map((j) => (r.given.some((g) => g.i === i && g.j === j) ? q.cells[j]! : null)) })),
    },
    on0 = on ? { i: on.i, j: steps0.indexOf(on.j) } : undefined;
  const why = denied(p, text, on ? { ...on, others } : { others });
  if (why && why !== denied(few, text, on0 ? { ...on0, others } : { others })) return why;
  const doubts = (q: Copied) =>
      paper && !on
        ? unproved(q, text, paper, others)
            .filter((d) => d.against)
            .map((d) => d.word)
        : [],
    un = doubts(p),
    had = un.length ? doubts(few) : [],
    more = un.find((w) => !had.includes(w));
  if (more) return no(more, "goes against the whole run");
  const f = fieldOf(p, others);
  if (!f) return null;
  const V = p.rows.map((q) => q.cells.map((c) => c?.v ?? null)),
    n = p.across.length,
    m = masked(f, text),
    all = V.map((_, i) => i),
    mine = (i: number) =>
      r.given
        .filter((g) => g.i === i)
        .map((g) => g.j)
        .sort((a, b) => a - b),
    full = (l: (number | null)[]) => l.filter((x): x is number => x !== null),
    top = Math.max(...V.flatMap(full)),
    low = Math.min(0, ...V.flatMap(full)),
    steps = new Set(m.ents.filter((e) => e.of === "pt").flatMap((e) => e.ks)),
    both = (i: number) => mine(i).every((j) => steps.has(j)) || mine(i).filter((j) => steps.has(j)).length > 1,
    whole1 = (i: number) => {
      const g = mine(i),
        own1 = V[i]!.flatMap((v, j) => (v === null ? [] : [j]));
      return g[0] === own1[0] && g.at(-1) === own1.at(-1);
    };
  const range = (l: (number | null)[]) => {
      const v = full(l);
      return v.length ? Math.max(...v) - Math.min(...v) : 0;
    },
    mean = (l: (number | null)[]) => {
      const v = full(l);
      return v.reduce((a, x) => a + Math.abs(x), 0) / (v.length || 1);
    },
    share = (l: (number | null)[]) => range(l) / (mean(l) || 1),
    names = m.ents.filter((e) => e.of === "row"),
    /* "Crashes" and "stalls" are what was counted here, and claim nothing. */ things = new Set(
      lower(`${p.measure} ${p.rowIs} ${p.rowsAre} ${p.rows.map((q) => q.name).join(" ")}`)
        .split(/[^a-z]+/)
        .map((w) => w.replace(/e?s$/, "")),
    );
  let who: number[] = on ? [on.i] : [];
  // Names are taken out of the title before its words are read, so with a row called "Bottom" nobody could see that the light "hit bottom".
  if (things.has("bottom") && /\b(?:hits?|hitting|reach\w*) (?:rock )?bottom\b|\brock bottom\b/i.test(text))
    return no("hit bottom", "can't be told from the name of a row");
  for (const c of clausesOf(m)) {
    if (c.rows.length) who = c.rows;
    const S = who.length ? who : all,
      K = on ? [on.j] : c.pts,
      s = c.s,
      hit = (re: RegExp) => {
        const x = re.exec(s)?.[0].trim();
        return x && !things.has(lower(x).replace(/e?s$/, "")) ? x : undefined;
      },
      d = dirs(f, s);
    let w: string | undefined;
    const total = ALL.test(s) && !c.rows.length;
    // The highest and the lowest: of its own line, over every step.
    for (const [re, way] of [
      [LOW, -1],
      [HIGH, 1],
      [EITHER, 0],
    ] as const)
      if (!/\boff-?peak\b/i.test(s) && (w = hit(re)) && !(way === 1 && LOW.test(s))) {
        const end = (i: number, j: number) => {
            const v = V[i]![j],
              l = full(V[i]!);
            return v !== null && v !== undefined && ((way >= 0 && v >= Math.max(...l)) || (way <= 0 && v <= Math.min(...l)));
          },
          of = (i: number) => (K.length ? K : steps.size ? [...steps] : mine(i));
        const led = (i: number, j: number) => {
            const v = V[i]![j],
              l = full(V.map((q) => q[j] ?? null));
            return V.length > 1 && v !== null && v !== undefined && ((way >= 0 && v >= Math.max(...l)) || (way <= 0 && v <= Math.min(...l)));
          },
          peak = /peak|record|trough|bottom|point|crest|height|apex|zenith|nadir|unbeat|unmatch|unrival/i.test(w);
        if (!S.every((i) => of(i).some((j) => end(i, j) || (!peak && RANKS.test(s) && led(i, j))))) return no(w, "isn't so over the whole run");
        if (
          !peak &&
          !K.length &&
          !steps.size &&
          !S.every((i) => mine(i).some((j) => end(i, j)) || full(V[i]!).length === V[i]!.map((_, j) => j).filter((j) => led(i, j)).length)
        )
          return no(w, "isn't so at every step");
      }
    // How far each line went from end to end is what the run shows, so "grew the most" is read off it.
    const far = s.search(/\b(?:most|least)\b/i),
      moved = far >= 0 && movedMost({ ...f, V }, c.rows, s, far);
    if ((!moved && (w = hit(CHANGES))) || (w = hit(SETTLES))) return no(w, "can't be checked at every step");
    if (
      (w = hit(MOST)) &&
      K.length &&
      !members(text.slice(c.at, c.at + s.length), p) &&
      !S.every((i) => {
        const v = full(V[i]!),
          all1 = v.reduce((a, x) => a + x, 0);
        return r.total && K.reduce((a, j) => a + (V[i]![j] ?? 0), 0) > all1 / 2;
      })
    )
      return no(w, "isn't so, or can't be checked, over the whole run");
    for (const [re, way] of [
      [SPIKE, 1],
      [SLUMP, -1],
    ] as const)
      if ((w = hit(re))) {
        const after = /\b(?:after|from)\b/i.test(s) ? 1 : 0,
          on1 = (i: number) => (K.length ? [...K, ...(after ? K.map((j) => j + 1) : [])] : mine(i));
        if (
          !S.every((i) =>
            on1(i).some((j) => {
              const v = V[i]![j],
                b = V[i]!.slice(0, j).findLast((x) => x !== null),
                top1 = full(V[i]!);
              return v !== null && v !== undefined && b !== null && b !== undefined && (v - b) * way > 0.15 * (Math.max(...top1) - Math.min(...top1));
            }),
          )
        )
          return no(w, "can't be seen in the whole run");
      }
    if (
      (w = hit(RETURNS)) &&
      !S.every((i) => {
        const v = full(V[i]!.slice(0, mine(i).at(-1)! + 1)),
          z = v.at(-1)!,
          lows = v.slice(1, -1);
        return lows.some(
          (x, k) =>
            (x < z && v.slice(0, k + 1).some((a) => a > x && Math.abs(a - z) < Math.abs(a - x))) ||
            (x > z && v.slice(0, k + 1).some((a) => a < x && Math.abs(a - z) < Math.abs(a - x))),
        );
      })
    )
      return no(w, "can't be seen in the whole run");
    if (
      (w = hit(SINCE)) &&
      K.length === 1 &&
      !S.every((i) => {
        const g = mine(i),
          v = V[i]!,
          a = v[g[0]!]!,
          z = v[g.at(-1)!]!,
          last = full(v).at(-1)!,
          from = v[K[0]!];
        return from !== null && from !== undefined && Math.sign(last - from) === Math.sign(z - a);
      })
    )
      return no(w, "isn't so up to the last step");
    if ((w = hit(NONE)) && !/\bnon-?stop\b/i.test(s))
      for (const i of S) {
        const g = K.length ? K : mine(i),
          v = V[i]!,
          l = full(v)
            .map(Math.abs)
            .sort((a, b) => a - b),
          mid = l[l.length >> 1] ?? 0;
        if (!g.some((j) => v[j] !== null && v[j] !== undefined && Math.abs(v[j]!) <= mid * 0.06 && Math.abs(v[j]!) <= l[0]! + 1e-9))
          return no(w, "isn't so: that step is not nearly nothing beside the others");
      }
    if ((w = hit(LEVEL)) && !SMOOTH.test(s)) {
      const moves = Math.max(...V.map(share));
      if (total) {
        if (!r.total) return no(w, "can't be checked: nothing gives the total at each step");
        if (share(r.total) > 0.25 || share(r.total) > moves / 3) return no(w, "isn't so: the total moves");
      } else if (!S.every((i) => share(V[i]!) <= 0.25 && range(V[i]!) <= (top - low) * 0.2)) return no(w, "isn't so over the whole run");
    }
    const rising = (i: number, slack: number, way: number, from = 0, to = n - 1) => {
        const v = full(V[i]!.slice(from, to + 1)),
          all1 = Math.abs(v.at(-1)! - v[0]!) || 1;
        return v.every((x, k) => !k || ((x - v[k - 1]!) * way > -slack * all1 && (slack > 0 || x !== v[k - 1]!)));
      },
      apart1 = () => {
        const [a, b] = c.rows.length > 1 ? c.rows : [...new Set(names.flatMap((e) => e.ks))];
        if (a === undefined || b === undefined) return null;
        const v = V[a]!.map((x, j) => (x === null || V[b]![j] === null || V[b]![j] === undefined ? 0 : Math.sign(x - V[b]![j]!))).filter((x) => x);
        return { a, b, v, turns: v.filter((x, k) => k && x !== v[k - 1]).length };
      },
      way = d.find((x) => x.verb)?.way ?? d[0]?.way ?? 0;
    if ((w = hit(EVER))) {
      const pair = apart1(),
        named1 = /\bthan\b|\bahead\b|\bbehind\b|\bbeat|\babove\b|\bbelow\b|\bmore\b|\bless\b|\bfewer\b/i.test(s);
      if (pair && named1 ? pair.turns > 0 || pair.v.length < n : /\bnever\b/i.test(w) || !way || named1 ? true : !S.every((i) => rising(i, 0, way)))
        return no(w, "isn't so at every step, or can't be checked");
    }
    if ((w = hit(SMOOTH)) && !hit(EVER)) {
      const g = K.length > 1 ? [Math.min(...K), Math.max(...K)] : [0, n - 1];
      if (
        (!way && !/ing$/i.test(w)) ||
        !S.every((i) => {
          const v = full(V[i]!.slice(g[0], g[1]! + 1)),
            way1 = way || Math.sign(v.at(-1)! - v[0]!);
          return rising(i, 0.05, way1, g[0], g[1]);
        })
      )
        return no(w, "isn't so: it turns back on the way");
    }
    if ((w = hit(SUDDEN))) {
      if (
        !S.every((i) => {
          const v = V[i]!,
            st = v.map((x, j) => (j && x !== null && v[j - 1] !== null ? Math.abs(x - v[j - 1]!) : 0)),
            most = st.indexOf(Math.max(...st));
          return K.length ? K.includes(most) : mine(i).includes(most) && mine(i).includes(most - 1);
        })
      )
        return no(w, "can't be seen in the whole run");
    }
    if ((w = hit(CROSS)) && names.length > 1) {
      const pair = apart1();
      if (!pair || pair.turns !== 1) return no(w, "isn't so: the lines don't cross once");
    }
    if ((w = hit(CLOSE))) return no(w, "can't be checked over the whole run");
    if ((w = hit(OFTEN))) return no(w, "counts steps nobody has counted here");
    if ((w = hit(ONLY)) && K.length) return no(w, "can't be checked at every step");
    if ((w = hit(FIRST)) && !S.every((i) => mine(i)[0] === V[i]!.findIndex((x) => x !== null))) return no(w, "isn't the first step now drawn");
    if ((w = hit(LAST)) && !S.every((i) => mine(i).at(-1) === V[i]!.findLastIndex((x) => x !== null))) return no(w, "isn't the last step now drawn");
    // Which way it went, and by how many times. Where the title names no steps, it is read off the whole line.
    if (!on && !total)
      for (const i of S) {
        const g = mine(i),
          v = V[i]!,
          a = g[0]!,
          z = g.at(-1)!;
        if (g.length < 2 || both(i) || whole1(i)) continue;
        const start = v.findIndex((x) => x !== null),
          end1 = K.length === 1 ? K[0]! : v.findLastIndex((x) => x !== null),
          was = Math.sign(v[z]! - v[a]!),
          now = Math.sign(v[end1]! - v[start]!),
          moves = d.some((x) => x.verb) || FACTOR.test(s);
        if (moves && was && was !== now) return no(d.find((x) => x.verb)?.word ?? hit(FACTOR) ?? "that", "isn't so from the first step to the last");
        if ((w = hit(FACTOR)) && v[a] && v[start] && end1 !== start) {
          const k0 = v[z]! / v[a]!,
            k1 = v[end1]! / v[start]!;
          if (Math.abs(Math.log(Math.abs(k1 / k0))) > Math.log(1.25)) return no(w, "isn't so from the first step to the last");
        }
      }
    // Who had more: with no step named, a reader looks for it at every one.
    if (!on && c.rows.length > 1 && !steps.size && /\bthan\b|\bbeat|\bahead of\b|\bbehind\b|\boutsold\b|\bovertook\b/i.test(s) && !CROSS.test(s)) {
      const pair = apart1();
      if (pair && pair.turns > 0) return no("than", "isn't so at every step");
    }
  }
  return null;
}

const TAKEN =
  "counts?|readings?|visits?|surveys?|audits?|samples?|dates?|times|points?|measurements?|months?|weeks?|days?|years?|quarters?|terms?|seasons?|sessions?|lessons?|rounds?|laps?|stages?|doses?|hours?";
/**
 * The line on how it was tested was written for the copied steps. "January against August" comes out of it where the rest
 * is still a sentence, now that twelve months are drawn. A line that says there were two of them isn't true any more, and goes.
 */
export function testedOf(r: Run, copied: Copied, text: string): string {
  const own = (l: string[]) =>
      l.map((n) => {
        const w = lower(n),
          mo = monthOf(w),
          q = NUMBER.exec(w);
        return mo >= 0 && /^[a-z]+$/.test(w)
          ? `${w.slice(0, 3)}[a-z]*`
          : q && !squash(q[3]!)
            ? `(?:${q[1] ? `${rx(squash(q[1]))}s? ` : ""})?(?:${rx(q[2]!)}${ONES[val(q[2]!)] ? `|${ONES[val(q[2]!)]}` : ""})`
            : rx(w);
      }),
    t = squash(text),
    n = new Set(r.given.map((g) => g.j)).size,
    all = r.p.across.length;
  for (const l of [copied.across.map((a) => a.name), copied.rows.map((q) => q.name)]) {
    if (l.length !== n || n < 2) continue;
    const w = own(l),
      last = w.at(-1)!,
      pair = n === 2 ? `(?:${w[0]}${JOIN}${w[1]}|${w[1]}${JOIN}${w[0]})` : `${w.slice(0, -1).join(",? (?:and |then )?")},? (?:and|then|to) ${last}`,
      m = new RegExp(`(^|[,;] (?:${DONE} )?| )(?:(?:in|on|at|for|from|between|during|over) )?${pair}(?=[,;.]|$)`, "i").exec(t);
    if (!m) continue;
    // "From April to March" is the whole run already.
    const ends = [...r.given].map((g) => g.j),
      whole1 = Math.min(...ends) === 0 && Math.max(...ends) === all - 1;
    if (whole1 && / to /i.test(m[0])) continue;
    const rest = squash(`${t.slice(0, m.index)}${t.slice(m.index + m[0].length)}`)
      .replace(/^[,;.]\s*/, "")
      .replace(/\s*[,;]$/, "");
    if (!rest) return "";
    if (rest.split(" ").length > 2 && !(m[1] === " " && new RegExp(`\\b(?:${DONE}|[a-z]+ed|of|in|for|by|the)$`, "i").test(t.slice(0, m.index))))
      return capital(rest);
  }
  const said = new RegExp(
    `\\b(?:only|just|both|${n}|${ONES[n] ?? n}) (?:(?!${TAKEN}\\b)[a-z-]+ )?(?:${TAKEN})\\b(?! (?:a|an|per|each|every|for each|in each)\\b)`,
    "i",
  ).exec(t);
  return said && n < all ? "" : t;
}
const DONE = "(?:both |all )?(?:measured|counted|weighed|timed|taken|read|tested|compared|recorded|surveyed|asked|sampled|logged|scored|done)",
  rx = (w: string) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
  JOIN = "(?:,? (?:against|versus|vs\\.?|and|to|with|or|then|compared (?:with|to)|before) (?:in |on |at )?)";

/* ---------------- the whole of it ---------------- */

/** The run the copied numbers are part of, or why there is none. */
export function runOf(p: Copied, b: Behind | null, m: Material, paper?: Paper): Found {
  const none = (why: string): Found => ({ run: null, why }),
    cells = p.rows.flatMap((r) => r.cells).filter(Boolean).length;
  if (p.kind === "shares" || p.kind === "cloud" || p.kind === "dates") return none("it is no comparison of steps");
  if (cells < 2 || cells > CELLS) return none("too many numbers were copied to print each on a line");
  const said = `${p.acrossName ?? ""} ${p.acrossUnit ?? ""}`.trim();
  let why = "the names aren't places along a run";
  for (const L of lined(p)) {
    if (L.names.length > LINES || L.steps.length < 2 || L.names.some((_, i) => L.steps.filter((_1, s) => L.cell(i, s)).length < 1)) continue;
    const head = `${said} ${L.down ? p.rowIs : ""} ${L.steps.map((s) => s.replace(/[^A-Za-z\s]/g, " ")).join(" ")} ${p.measure}`;
    if (
      !L.steps.some(
        (s) => sortOf(s) || /\b(?:start|beginning|end|finish|first|last|baseline|\d|one|two|three|four|five|six|seven|eight|nine|ten)\b/i.test(s),
      )
    )
      continue;
    // Where the search found no way, it tries again with the dates put into every month, quarter or year they run over: two months out of twelve are too few of the rows for it to look at by themselves.
    const again = (): Lines | string => {
      for (const t of m.tables) {
        const d = t.made ? null : byDate(t, L.steps);
        if (!d) continue;
        const q = along(d.c.levels!, head),
          at = q ? L.steps.map((n) => stepOf(n, d.c.levels!, q, head)) : [-1];
        if (at.some((k) => k < 0)) continue;
        const b1 = behind(p, {
          ...m,
          tables: [cutTo(d.t, d.c, at, L.names.filter(Boolean), `${p.measure} ${p.rowIs} ${p.rowsAre} ${p.title} ${L.names.join(" ")}`)],
        });
        if (b1) return worked(p, L, { ...b1, made: d.t }, m, head);
      }
      return "";
    };
    for (const go of [() => (b ? worked(p, L, b, m, head) : ""), () => asItStands(p, L, m, head), () => (b ? "" : again())]) {
      const got = go();
      if (typeof got === "string") {
        if (got) why = got;
        continue;
      }
      if (got.labels.length < STEPS[0] || got.labels.length < L.steps.length + 2) {
        why = "every step the file has was copied";
        continue;
      }
      if (
        !L.names.every((_, i) =>
          L.steps.every((_1, s) => {
            const c = L.cell(i, s),
              v = got.v[i]![got.at[s]!];
            return !c || (v !== null && v !== undefined && back(v, c));
          }),
        )
      ) {
        why = "not every copied number comes back";
        continue;
      }
      const run = planned(p, L, got, m);
      if (run.p.across.length < Math.max(STEPS[0], L.steps.length + 2) || run.p.rows.some((r) => r.cells.filter(Boolean).length < STEPS[0])) {
        why = "a line has too few steps with a number";
        continue;
      }
      return { run, why: "" };
    }
  }
  return none(why);
}
