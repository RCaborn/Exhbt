import { has, isNum, numeric, type Col, type Table } from "./table";
import { dayText, fitLine, plainName, stats, type Grain } from "./num";
import { crossed, inTheirOrder, summed, type Cut as Joined } from "./cuts";
import { alreadyTurned, turned, whenOf } from "./small";
import { folded, timed } from "./fold";
import { nounOf } from "./reader";
import { cutsIn, namesAfter, TYPES, type Cut, type Event, type Reference, type Said, type Sentence } from "./text";

/**
 * Columns and tables code makes from the ones it read, each because the write-up works that way:
 * time cut where the write-up cuts it, two readings of the same person subtracted, a part and its
 * whole, a yes/no test of an outcome, each area's before and after. Every made column says so.
 */
export type Work = {
  tables: Table[];
  parts: Map<string, { part: string; whole: string }[]>;
  pairs: Map<string, { diff: string; a: string; b: string }[]>;
  /** Cuts that give back the write-up's own numbers, best first. */ cuts: Map<string, Joined[]>;
  events?: string;
  refs?: string;
};

const nameOf = (t: Table, want: string) => {
  let n = want
    .replace(/[<>=!]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 40)
    .trim();
  for (let k = 2; t.cols.some((c) => c.name.toLowerCase() === n.toLowerCase()); k++) n = `${n.slice(0, 36)} ${k}`;
  return n;
};
const distinct = (c: Col) => new Set(Array.from(c.num!).filter((v) => !Number.isNaN(v)));

export function derive(tables: Table[], all: Sentence[], said: Said[], refs: Reference[], events: Event[]): Work {
  const w: Work = { tables: [...tables], parts: new Map(), pairs: new Map(), cuts: new Map() };
  for (const t of tables) alreadyTurned(t);
  for (const t of tables) {
    inTheirOrder(t);
    stages(t, all);
    if (t.n <= 20_000) {
      pairs(t, w);
      parts(t, w, said);
    }
    squares(t, said);
    outcomes(t, said);
  }
  for (const t of tables) {
    if (w.tables.length > 38) break;
    // The rows of one of its parts are a table already.
    if (t.joined) continue;
    const q = folded(t, `T${w.tables.length + 1}`, said);
    if (!q) continue;
    if (timed(q).length === 2) pairs(q, w);
    w.tables.push(q);
    if (timed(q).length > 2) {
      const r = turned(q, `T${w.tables.length + 1}`, said, all);
      if (r) {
        r.only = q.only;
        w.tables.push(r);
      }
    }
  }
  for (const t of tables) {
    const p = panel(t, `T${w.tables.length + 1}`);
    if (p) w.tables.push(p);
  }
  for (const t of tables) {
    if (w.tables.length > 40) break;
    const q = turned(t, `T${w.tables.length + 1}`, said, all);
    if (q) w.tables.push(q);
  }
  for (const t of tables) {
    const c = crossed(t, said);
    if (c.length) w.cuts.set(t.id, c);
    if (w.tables.length < 40)
      for (const q of summed(t, () => `T${w.tables.length + 1}`, said).slice(0, 2)) {
        q.id = `T${w.tables.length + 1}`;
        w.tables.push(q);
      }
  }
  if (events.length >= 3) {
    const t = eventTable(events, `T${w.tables.length + 1}`);
    w.tables.push(t);
    w.events = t.id;
  }
  if (refs.length >= 5) {
    const t = refTable(refs, `T${w.tables.length + 1}`);
    w.tables.push(t);
    w.refs = t.id;
  }
  return w;
}

/* ---------------- time, cut where the write-up cuts it ---------------- */

const WORDS: Record<string, RegExp> = {
  week: /\b(week|wk)\b/i,
  day: /\bday\b/i,
  run: /\brun\b/i,
  trial: /\btrial\b/i,
  session: /\bsession\b/i,
  visit: /\bvisit\b/i,
  month: /\bmonth\b/i,
  round: /\bround\b/i,
  no: /^(no\.?|number|#)$|\bnumber\b/i,
  epoch: /\bepoch\b/i,
  step: /\bstep\b/i,
  generation: /\bgen/i,
};
type Stage = { levels: string[]; test: (v: number) => number; where: string[]; said: number; made: string };

/** "Week", "round" or "session", and never "weeks", which counts them: over whole numbers that come round for every place or person: 1 to 10, ten times or more over. */
export function stepNo(c: Col, n: number): boolean {
  if (
    !c.num ||
    c.dp > 0 ||
    !Object.keys(WORDS).some(
      (k) => (k !== "no" && new RegExp(`^${k}$`, "i").test(plainName(c.name).trim())) || (k === "week" && /^wk$/i.test(plainName(c.name).trim())),
    )
  )
    return false;
  const v = distinct(c),
    lo = Math.min(...sample(v)),
    hi = Math.max(...sample(v));
  return v.size >= 4 && v.size <= n / 2 && (lo === 0 || lo === 1) && hi - lo + 1 <= v.size * 1.5;
}
function stages(t: Table, all: Sentence[]) {
  const label = t.cols.find((c) => c.type === "label");
  for (const x of [...t.cols]) {
    if (!x.num || !(x.type === "order" || x.type === "date" || x.type === "number")) continue;
    // A week number beside thirty rows a week is no less a step for coming round again.
    const step = x.type === "number" && !x.unit && stepNo(x, t.n),
      order = x.type === "order" || step;
    if (x.type === "number" && (t.n > 20_000 || (!x.unit && !step))) continue;
    const vals = distinct(x);
    // A measured column is an axis to cut only when readings were taken several at a time along it.
    if (vals.size < 6 || (x.type === "number" && !step && (vals.size > 40 || t.n < vals.size * 2.5))) continue;
    const lo = Math.min(...sample(vals)),
      hi = Math.max(...sample(vals)),
      sorted = vals.size < 5000 ? [...vals].sort((a, b) => a - b) : null;
    const short = x.say ?? plainName(x.name),
      date = x.type === "date",
      grain: Grain = x.grain === "time" ? "day" : (x.grain ?? "day");
    const key = date ? "" : (Object.keys(WORDS).find((k) => WORDS[k]!.test(short.replace(/[_.]/g, " ").trim()) || WORDS[k]!.test(x.name)) ?? "");
    const cuts = cutsIn(all, date ? { from: lo, to: hi } : null).filter(
      (c) =>
        (date
          ? c.kind === "date"
          : key
            ? c.kind === "count" && c.word === key
            : x.type === "number" && !!x.unit && c.kind === "size" && c.unit === x.unit) &&
        c.from >= lo &&
        c.from <= hi &&
        (c.to === undefined || (c.to > c.from && c.to <= hi)),
    );
    const say = (v: number) => (date ? dayText(v, grain, sameYear(lo, hi)) : String(v)),
      at = (v: number) => (date ? iso(v) : String(v)),
      unit = !date && x.unit ? ` ${x.unit}` : "",
      noun = key && key !== "no" ? `${key}s ` : "";
    const span = (a: number, b: number) =>
        date && grain === "day" && iso(a).slice(0, 7) === iso(b).slice(0, 7)
          ? `${new Date(a * 864e5).getUTCDate()} to ${say(b)}`
          : a === b
            ? `${noun.trimEnd().replace(/s$/, "")} ${say(a)}`.trim()
            : `${noun}${say(a)} to ${say(b)}`,
      cond = (a: number, b: number) => [a > lo ? `${x.name} >= ${at(a)}` : "", b < hi ? `${x.name} <= ${at(b)}` : ""].filter(Boolean).join(" and ");
    const found: Stage[] = [];
    // Ranges that follow on from each other and cover the lot: weeks 1 to 10, 11 to 18, 19 to 26.
    const ranges = cuts.filter((c) => c.to !== undefined),
      chain = sorted ? cover(ranges, sorted) : null;
    if (chain)
      found.push({
        levels: chain.map((c) => span(c.from, c.to!)),
        where: chain.map((c) => cond(c.from, c.to!)),
        test: (v) => chain.findIndex((c) => v >= c.from && v <= c.to!),
        said: 99,
        made: `cut from "${x.name}" where the write-up cuts it`,
      });
    // One line in time or space: before 3 July, from 3 July.
    const points = cuts
      .filter(
        (c) =>
          c.to === undefined &&
          c.from > lo &&
          (c.began || (x.type === "number" && !step)) &&
          !(x.type === "number" && !step && vals.has(c.from)) &&
          !t.left.some((l) => x.num![l.row] === c.from),
      )
      .sort((a, b) => b.said - a.said);
    if (!chain)
      for (const c of points.slice(0, 2)) {
        const b = `before ${say(c.from)}${unit}`,
          a = `from ${say(c.from)}${unit}`;
        const before = [...Array(t.n).keys()].filter((i) => has(x, i) && x.num![i]! < c.from).length;
        if (before < 3 || t.n - before < 3) continue;
        found.push({
          levels: [b, a],
          where: [`${x.name} < ${at(c.from)}`, `${x.name} >= ${at(c.from)}`],
          test: (v) => (v < c.from ? 0 : 1),
          said: c.said,
          made: `cut from "${x.name}" at ${say(c.from)}${unit}, where the write-up cuts it`,
        });
        // …and a stretch inside one side that the write-up sets apart.
        for (const r of ranges.filter(
          (r) => r.from > lo && r.to! < hi && !(r.from < c.from && r.to! >= c.from) && r.to! - r.from < (hi - lo) * 0.4,
        )) {
          const inAfter = r.from >= c.from,
            mid = span(r.from, r.to!),
            rest = inAfter ? `${a}, without ${mid}` : `${b}, without ${mid}`;
          const levels = inAfter ? [b, rest, mid] : [rest, mid, a];
          found.push({
            levels,
            where: levels.map((l) =>
              l === mid
                ? cond(r.from, r.to!)
                : l === b
                  ? `${x.name} < ${at(c.from)}`
                  : l === a
                    ? `${x.name} >= ${at(c.from)}`
                    : `${inAfter ? `${x.name} >= ${at(c.from)}` : `${x.name} < ${at(c.from)}`} and @ = ${l}`,
            ),
            test: (v) => (v >= r.from && v <= r.to! ? levels.indexOf(mid) : v < c.from ? 0 : inAfter ? 1 : 2),
            said: c.said + r.said,
            made: `cut from "${x.name}" at ${say(c.from)}, with ${mid} set apart as the write-up does`,
          });
        }
      }
    // Only a stretch: "from 12 to 25 May, the two exam weeks, the library had 605 visits a day".
    if (!chain && !found.length && (date || order))
      for (const r of ranges
        .filter((r) => r.to! - r.from < (hi - lo) * 0.5)
        .sort((a, b) => b.said - a.said)
        .slice(0, 1)) {
        const inside = [...Array(t.n).keys()].filter((i) => has(x, i) && x.num![i]! >= r.from && x.num![i]! <= r.to!).length;
        if (inside < 3 || t.n - inside < 3) continue;
        const mid = span(r.from, r.to!),
          rest = `other ${key && key !== "no" ? `${key}s` : date ? (grain === "day" ? "days" : `${grain}s`) : "rows"}`;
        found.push({
          levels: [rest, mid],
          where: [`@ = ${rest}`, cond(r.from, r.to!)],
          test: (v) => (v >= r.from && v <= r.to! ? 1 : 0),
          said: r.said,
          made: `cut from "${x.name}" at ${mid}, the stretch the write-up names`,
        });
      }
    // "Before the ruling there were 18": the row it names is the line, and is in neither side.
    if (label && x.type === "order" && vals.size === t.n)
      for (const [word] of [...namesAfter(all)].sort((a, b) => b[1] - a[1]).slice(0, 12)) {
        const re = new RegExp(`\\b${word.replace(/[^\w]/g, ".")}\\b`, "i"),
          rows = label.raw.flatMap((l, i) => (re.test(l) ? [i] : []));
        if (rows.length !== 1) continue;
        const v = x.num![rows[0]!]!;
        if (v - lo < 3 || hi - v < 3) continue;
        found.push({
          levels: [`before ${word}`, `after ${word}`],
          where: [`${x.name} < ${v}`, `${x.name} > ${v}`],
          test: (q) => (q < v ? 0 : q > v ? 1 : -1),
          said: 50,
          made: `cut from "${x.name}" at ${label.raw[rows[0]!]!.replace(/[*†‡]+$/, "")}, which is in neither side`,
        });
        break;
      }
    found.sort((a, b) => b.said - a.said);
    const kept = [...found.filter((f) => f.levels.length > 2).slice(0, 1), ...found.filter((f) => f.levels.length === 2).slice(0, 1)];
    for (const f of kept) {
      const name = nameOf(t, `${short} ${f.levels.length > 2 ? "stage" : "side"}`),
        lv = new Int16Array(t.n);
      let gaps = 0;
      for (let i = 0; i < t.n; i++) {
        lv[i] = has(x, i) ? f.test(x.num![i]!) : -1;
        if (lv[i]! < 0) gaps++;
      }
      if (new Set(lv).size < 2) continue;
      t.cols.push({
        name,
        short: name,
        type: "group",
        dp: 0,
        raw: [],
        lv,
        levels: f.levels,
        ordered: true,
        gaps,
        made: f.made,
        spans: { on: x.name, where: f.where.map((q) => q.replace("@", name)) },
      });
    }
  }
}
function* sample(s: Set<number>) {
  yield* s;
}
const iso = (d: number) => new Date(Math.floor(d) * 864e5).toISOString().slice(0, 10);
const sameYear = (a: number, b: number) => iso(a).slice(0, 4) === iso(b).slice(0, 4);
function cover(ranges: Cut[], vals: number[]): Cut[] | null {
  const next = (v: number) => vals.find((q) => q > v),
    lo = vals[0]!,
    hi = vals[vals.length - 1]!;
  const walk = (from: number, path: Cut[]): Cut[] | null => {
    if (path.length > 4) return null;
    for (const r of ranges.filter((c) => c.from === from).sort((a, b) => b.said - a.said)) {
      const p = [...path, r];
      if (r.to! >= hi) return p.length > 1 ? p : null;
      const n = next(r.to!),
        done = n === undefined ? null : walk(n, p);
      if (done) return done;
    }
    return null;
  };
  return walk(lo, []);
}

/* ---------------- two readings of the same thing ---------------- */

function pairs(t: Table, w: Work) {
  const m = t.cols.filter((c) => c.type === "number" && c.num && !c.made),
    words = (c: Col) =>
      c.name
        .toLowerCase()
        .replace(/\([^)]*\)/g, " ")
        .split(/[\s_/]+/)
        .filter(Boolean),
    out: { diff: string; a: string; b: string }[] = [],
    twice = timed(t);
  const kin = (a: Col, b: Col) => {
    const x = words(a),
      y = words(b),
      same = x.filter((q) => y.includes(q));
    return a.unit === b.unit && same.length > 0 && same.length < Math.max(x.length, y.length);
  };
  for (let i = 0; i < m.length; i++)
    for (let j = i + 1; j < m.length; j++) {
      const a = m[i]!,
        b = m[j]!,
        both = words(a).join(" ") + "|" + words(b).join(" "),
        named = /before|after|pre|post|baseline|old|new|control/.test(both);
      const two = twice.length === 2 && twice.includes(a) && twice.includes(b);
      if (!(two || kin(a, b) || (named && a.unit === b.unit)) || (!two && m.filter((c) => c !== a && kin(a, c)).length > 1)) continue;
      const idx = [...Array(t.n).keys()].filter((k) => has(a, k) && has(b, k));
      if (idx.length < 3) continue;
      const x = idx.map((k) => a.num![k]!),
        y = idx.map((k) => b.num![k]!),
        sx = stats(x)!,
        sy = stats(y)!;
      if (
        (!two && !(sx.median > 0 && sy.median > 0)) ||
        (!two && (sx.median / sy.median > 5 || sy.median / sx.median > 5)) ||
        (!two && x.every((v, k) => v <= y[k]!) && x.every((v) => Number.isInteger(v)) && /total|all|seen|out of|sales/i.test(b.name))
      )
        continue;
      // Later minus earlier where the names say which is which; otherwise the first column minus the second.
      const [wa, wb] = [whenOf(a.name), whenOf(b.name)],
        flip =
          (/before|pre|baseline|old|control/i.test(a.name) && /after|post|new/i.test(b.name)) ||
          (!!wa && !!wb && wa.kind === wb.kind && wa.at < wb.at),
        [p, q] = flip ? [b, a] : [a, b];
      const num = new Float64Array(t.n).fill(NaN);
      for (const k of idx) num[k] = Number((p.num![k]! - q.num![k]!).toPrecision(12));
      const name = nameOf(
        t,
        `${plainName(p.name)} minus ${
          plainName(q.name)
            .split(" ")
            .filter((s, k) => plainName(p.name).split(" ")[k] !== s)
            .join(" ") || plainName(q.name)
        }`,
      );
      t.cols.push({
        name,
        short: name,
        type: "number",
        unit: p.unit === "%" ? "points" : p.unit,
        dp: Math.max(p.dp, q.dp),
        raw: [],
        num,
        gaps: t.n - idx.length,
        made: `"${p.name}" minus "${q.name}", for each ${t.rowName}`,
      });
      out.push({ diff: name, a: p.name, b: q.name });
    }
  if (out.length) w.pairs.set(t.id, out.slice(0, 4));
}

/* ---------------- a part and its whole ---------------- */

function parts(t: Table, w: Work, said: Said[]) {
  const whole = (c: Col) => c.type === "number" && c.num && c.dp === 0 && !c.unit && !c.made,
    m = t.cols.filter(whole),
    pct = t.cols.filter((c) => c.type === "number" && c.unit === "%"),
    out: { part: string; whole: string; k: number }[] = [];
  for (const a of m)
    for (const b of m) {
      if (a === b) continue;
      let n = 0,
        ok = true,
        sa = 0,
        sb = 0,
        near = 0,
        near2 = 0;
      for (let i = 0; i < t.n && ok; i++)
        if (t.keep[i] && has(a, i) && has(b, i)) {
          const x = a.num![i]!,
            y = b.num![i]!;
          n++;
          if (x < 0 || x > y) ok = false;
          sa += x;
          sb += y;
          for (const p of pct)
            if (has(p, i)) {
              near2++;
              if (Math.abs(p.num![i]! - (100 * x) / y) < 1.01) near++;
            }
        }
      if (!ok || n < 2 || !sb || sa === sb) continue;
      const share = (100 * sa) / sb,
        byPct = near2 > 2 && near > near2 * 0.8,
        byName =
          /out of|total|seen|opportunit|attempts|asked|tested|trials|\bof\b/i.test(b.name) &&
          /count|done|passed|found|correct|yes|cleaned|success/i.test(a.name);
      const byText = said.some(
        (s) =>
          s.unit === "%" &&
          s.figs >= 3 &&
          Math.abs(s.value - share) <= 0.5 * 10 ** -s.dp + 1e-9 &&
          s.where.some((q) =>
            plainName(a.name)
              .toLowerCase()
              .split(" ")
              .some((z) => z.length > 3 && q.low.includes(z)),
          ),
      );
      if (byPct || byName || byText) out.push({ part: a.name, whole: b.name, k: byPct ? 3 : byName ? 2 : 1 });
    }
  out.sort((a, b) => b.k - a.k);
  if (out.length)
    w.parts.set(
      t.id,
      out.slice(0, 2).map(({ part, whole: q }) => ({ part, whole: q })),
    );
}

/* ---------------- a square, when the write-up's own gradient is of one ---------------- */

function squares(t: Table, said: Said[]) {
  if (t.n > 5000) return;
  const grads = said.filter((s) => s.figs >= 3 && s.where.some((q) => /gradient|slope|straight line|squared|²/.test(q.low)));
  if (!grads.length) return;
  const m = t.cols.filter((c) => numeric(c) && c.num && !c.made);
  for (const x of m)
    for (const y of m) {
      if (x === y) continue;
      const sets: (number[] | null)[] = [
        null,
        ...t.cols
          .filter((c) => c.type === "group" && c.levels!.length <= 4 && c !== x && c !== y)
          .flatMap((g) => g.levels!.map((_, k) => [...g.lv!].flatMap((v, i) => (v === k ? [i] : [])))),
      ];
      const hit = sets.some((s) => {
        const idx = (s ?? [...Array(t.n).keys()]).filter((i) => t.keep[i] && has(x, i) && has(y, i));
        if (idx.length < 6) return false;
        const l = fitLine(
          idx.map((i) => x.num![i]!),
          idx.map((i) => y.num![i]! ** 2),
        );
        return !!l && l.r ** 2 > 0.9 && grads.some((g) => Math.abs(Math.abs(l.slope) - g.value) <= 0.5 * 10 ** -g.dp + 1e-9);
      });
      if (!hit || t.cols.some((c) => c.name === `${plainName(y.name)} squared`)) continue;
      t.cols.push({
        name: nameOf(t, `${plainName(y.name)} squared`),
        short: `${plainName(y.name)} squared`,
        type: "number",
        unit: y.unit ? `${y.unit}2` : undefined,
        dp: Math.min(4, y.dp + 1),
        raw: [],
        num: Float64Array.from(y.num!, (v) => Number((v * v).toFixed(Math.min(4, y.dp + 1)))),
        gaps: y.gaps,
        made: `"${y.name}" squared, because the gradient in the write-up is of the square`,
      });
    }
}

/* ---------------- one outcome against the rest ---------------- */

const GOOD = /^(allowed|yes|pass(ed)?|found|success|won|survived|correct|true|agreed?|accepted|completed)$/i;
function outcomes(t: Table, said: Said[]) {
  // Any yes or no column the write-up counts within another group: "9 of 40 first years had used it".
  for (const g of t.cols)
    if (g.type === "group" && !g.made && g.levels!.length === 2 && g.levels!.every((l) => /^(yes|no)$/i.test(l))) {
      const yes = g.levels!.findIndex((l) => /^yes$/i.test(l)),
        told = (h: Col) =>
          h.levels!.filter((_, k) => {
            let n = 0,
              y = 0;
            h.lv!.forEach((v, i) => {
              if (v === k && g.lv![i]! >= 0 && t.keep[i]) {
                n++;
                if (g.lv![i] === yes) y++;
              }
            });
            return said.some((s) => s.of === n && s.value === y);
          }).length;
      if (t.cols.some((h) => h !== g && h.type === "group" && !h.made && told(h) >= 2)) g.tests = { on: g.name, is: g.levels![yes]!, not: false };
    }
  for (const g of [...t.cols]) {
    if (
      g.tests ||
      g.type !== "group" ||
      g.num ||
      g.made ||
      g.levels!.length < 2 ||
      g.levels!.length > 5 ||
      !/outcome|result|decision|answer|status|verdict|pass|success|survived|response/i.test(g.name)
    )
      continue;
    const count = g.levels!.map((_, k) => g.lv!.reduce((a, v) => a + (v === k ? 1 : 0), 0)),
      good = g.levels!.findIndex((l) => GOOD.test(l)),
      top = count.indexOf(Math.max(...count));
    if (g.levels!.length === 2 && good >= 0 && g.levels!.some((l) => /^(yes|no)$/i.test(l))) {
      g.tests = { on: g.name, is: g.levels![good]!, not: false };
      continue;
    }
    // Two shades of yes ("allowed", "allowed in part") count together, so the test is of the commonest answer.
    // The answer the write-up counts in two of its groups ("21 of 30 finished") comes first, so the drawing runs the way the words do.
    const counted = g.levels!.findIndex((_, a) =>
      t.cols.some(
        (h) =>
          h !== g &&
          h.type === "group" &&
          !h.made &&
          h.levels!.filter((_, k) => {
            let n = 0,
              y = 0;
            h.lv!.forEach((v, i) => {
              if (v === k && g.lv![i]! >= 0 && t.keep[i]) {
                n++;
                if (g.lv![i] === a) y++;
              }
            });
            return y > 0 && said.some((s) => s.of === n && s.value === y);
          }).length >= 2,
      ),
    );
    const not = counted < 0 && (g.levels!.length > 2 || good < 0 || top !== good),
      is = counted >= 0 ? g.levels![counted]! : not ? g.levels![top]! : g.levels![good]!;
    t.cols.push({
      name: nameOf(t, `${plainName(g.name)}${not ? " not" : ""} ${is.toLowerCase()}`),
      short: g.name,
      type: "group",
      dp: 0,
      raw: [],
      levels: ["no", "yes"],
      ordered: true,
      lv: Int16Array.from(g.lv!, (v) => (v < 0 ? -1 : (g.levels![v] === is) !== not ? 1 : 0)),
      gaps: g.gaps,
      made: `yes where "${g.name}" is ${not ? "anything but " : ""}${is}`,
      tests: { on: g.name, is, not },
    });
  }
}

/* ---------------- each place, before and after ---------------- */

function panel(t: Table, id: string): Table | null {
  const label = t.cols.find((c) => c.type === "label"),
    stage = t.cols.find((c) => c.spans && c.levels!.length === 2),
    one = label ? nounOf(plainName(label.name).toLowerCase()) : "row";
  if (!label || !stage || t.n > 50_000) return null;
  const units = new Map<string, number[]>();
  label.raw.forEach((l, i) => {
    if (t.keep[i]) (units.get(l) ?? units.set(l, []).get(l)!).push(i);
  });
  if (units.size < 6 || units.size > 2000 || t.n / units.size < 4) return null;
  const ids = [...units.keys()],
    rows = [...units.values()],
    cols: Col[] = [{ ...label, raw: ids, gaps: 0 }];
  for (const g of t.cols)
    if (g.type === "group" && !g.spans && !g.made && rows.every((r) => new Set(r.map((i) => g.lv![i]).filter((v) => v! >= 0)).size <= 1))
      cols.push({
        ...g,
        raw: [],
        num: undefined,
        lv: Int16Array.from(rows, (r) => {
          const i = r.find((k) => g.lv![k]! >= 0);
          return i === undefined ? -1 : g.lv![i]!;
        }),
      });
  let any = false;
  for (const m of t.cols.filter((c) => c.type === "number" && !c.made).slice(0, 4)) {
    const side = (k: number) =>
        rows.map((r) => {
          const s = stats(r.filter((i) => stage.lv![i] === k && has(m, i)).map((i) => m.num![i]!));
          return s ? s.mean : NaN;
        }),
      a = side(0),
      b = side(1);
    if (a.filter((v, i) => !Number.isNaN(v) && !Number.isNaN(b[i]!)).length < 6) continue;
    any = true;
    const unit = m.unit === "%" ? "points" : m.unit,
      short = (m.say ?? plainName(m.name)).slice(0, 26),
      made = (what: string) => `${what} "${m.name}" for each ${one}, ${stage.levels!.join(" and ")}`;
    const put = (name: string, v: number[], u: string | undefined, why: string) =>
      cols.push({
        name,
        short: name,
        type: "number",
        unit: u,
        dp: m.dp + 1,
        raw: [],
        num: Float64Array.from(v),
        gaps: v.filter(Number.isNaN).length,
        made: why,
      });
    put(`${short} before`, a, m.unit, made("the average"));
    put(`${short} after`, b, m.unit, made("the average"));
    put(
      `${short} change`,
      b.map((v, i) => v - a[i]!),
      unit,
      made("the change in the average"),
    );
  }
  return any
    ? {
        id,
        from: t.from,
        n: ids.length,
        cols,
        left: [],
        keep: new Uint8Array(ids.length).fill(1),
        notes: [...t.notes, `One row for each ${one}: its average ${stage.levels![0]} and its average ${stage.levels![1]}.`],
        rowName: one,
        made: true,
      }
    : null;
}

/* ---------------- an essay's dates and sources ---------------- */

const dateCol = (name: string, d: number[], grain: Grain): Col => ({
  name,
  short: name,
  type: "date",
  dp: 0,
  raw: d.map((v) => dayText(v, grain)),
  num: Float64Array.from(d),
  grain,
  gaps: 0,
});
function eventTable(e: Event[], id: string): Table {
  const day = e.some((x) => x.grain === "day"),
    cols: Col[] = [
      { name: "Event", short: "Event", type: "label", dp: 0, raw: e.map((x) => x.label), gaps: 0 },
      dateCol(
        "Date",
        e.map((x) => x.d),
        day ? "day" : "year",
      ),
    ];
  const years = e.filter((x) => x.grain === "year").length;
  return {
    id,
    from: { kind: "doc-table", file: "", part: "dates in the write-up" },
    n: e.length,
    cols,
    left: [],
    keep: new Uint8Array(e.length).fill(1),
    notes: [
      `${e.length} dates the write-up gives to events.`,
      ...(years && day
        ? [
            `${years} of the ${e.length} events ${years === 1 ? "has" : "have"} only a year, and ${years === 1 ? "is" : "are"} drawn at the start of that year.`,
          ]
        : []),
    ],
    rowName: "event",
    made: true,
  };
}
function refTable(r: Reference[], id: string): Table {
  const levels = TYPES.filter((t) => r.some((x) => x.type === t));
  const cols: Col[] = [
    { name: "Source", short: "Source", type: "label", dp: 0, raw: r.map((x) => x.label), gaps: 0 },
    dateCol(
      "Year",
      r.map((x) => Math.round(Date.UTC(x.year, 0, 1) / 864e5)),
      "year",
    ),
  ];
  if (levels.length > 1)
    cols.push({
      name: "Kind",
      short: "Kind",
      type: "group",
      dp: 0,
      raw: r.map((x) => x.type),
      lv: Int16Array.from(r, (x) => levels.indexOf(x.type as never)),
      levels: [...levels],
      gaps: 0,
    });
  cols.push({
    name: "Times cited",
    short: "Times cited",
    type: "number",
    dp: 0,
    raw: r.map((x) => String(x.cited)),
    num: Float64Array.from(r, (x) => x.cited),
    gaps: 0,
  });
  return {
    id,
    from: { kind: "references", file: "" },
    n: r.length,
    cols,
    left: [],
    keep: new Uint8Array(r.length).fill(1),
    notes: ["Kinds are read from how each source is written, so check them."],
    rowName: "source",
    made: true,
  };
}
export { isNum };
