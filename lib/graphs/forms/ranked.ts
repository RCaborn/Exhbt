import { cell } from "@/components/graphs/draw/text";
import { APART, SILENT, portion, caseOf, count as counts, extras, fewest, fewIn, fewNamed, kindOf, wordOf, type Counted } from "./ranked-read";
import { said } from "./cross";
import {
  about,
  answers,
  beside,
  cap,
  dark,
  EDGE,
  finish,
  fitRows,
  footAxis,
  groups,
  inside,
  LEAD,
  low,
  made,
  namesIn,
  number,
  plural,
  r1,
  set,
  short,
  squash,
  take,
  titleOf,
  under,
  word,
  inTitle,
} from "./kit";
import type { Column, Form, Graph, Made, Mark, Material, Offer, Scene, Shade, Table, Told, Vouched } from "./types";
import type { Line } from "@/components/graphs/draw/scene";

/**
 * Many things in the order of how many each has, with a dot for every case. Two pictures of it:
 *   a whole      each case is in one category. Where a few hold most of them, a line is ruled under those few, and beside the rows the running total climbs to it.
 *   several      a case can be in more than one ("tick all that apply"). Each row is then everybody asked, those who said it in colour, and nothing adds up.
 * What is no category, "other" and "no theme", stands apart at the foot and has no rank. In a long list the first dozen are named and the rest stand together.
 *
 * On the recipe: `set.people` is what the counts are out of where a case can be in several, `set.of` one case ("ticket"), `set.few` how many hold most,
 * `set.kinds` the word for the categories, `set.hot` those the answer named. The data has a line for each case, or for each category with `n`.
 */
type Row = {
  name: string;
  n: number;
  /** Its lines of the data. */ at: number[];
  apart: boolean;
  /** Said nothing that could be counted: these aren't among the people the counts are out of. */ silent: boolean;
  k: number;
};
type Rank = {
  rows: Row[];
  foot: Row[];
  every: Row[];
  all: number;
  several: boolean;
  /** More are drawn than there are cases, so some case is in more than one row. */ both: boolean;
  few: number;
  /** Whether the title is about those few. */ sum: boolean;
  lead: Set<number>;
  raw: boolean;
};
const KINDS = 16,
  FIRST = 12,
  MOST = 750,
  WHOLE = 2600;

const keysIn = (g: Graph): string[] => g.r.facts.filter((f) => f.key && g.r.title.includes(`{${f.id}}`)).map((f) => f.key!),
  of = (g: Graph, n = 2): string => plural(set(g, "of", "case"), n),
  kinds = (g: Graph, n = 2): string => (n === 1 ? set(g, "kind", "kind") : set(g, "kinds", "kinds"));
function rank(g: Graph): Rank {
  const L = g.col("name")?.levels ?? [],
    N = g.col("name")?.v ?? [],
    raw = !g.col("n"),
    V = raw ? [] : g.val("n"),
    by = L.map((name): Row => ({ name, n: 0, at: [], apart: APART.test(name), silent: APART.test(name) && SILENT.test(name), k: 0 }));
  N.forEach((l, i) => {
    if (l === null || l === undefined) return;
    const q = by[l]!;
    q.at.push(i);
    q.n += raw ? 1 : Math.max(0, V[i] ?? 0);
  });
  const every = by
      .filter((q) => q.n > 0)
      .sort((a, b) => Number(a.apart) - Number(b.apart) || b.n - a.n)
      .map((q, k) => ({ ...q, k })),
    rows = every.filter((q) => !q.apart),
    foot = every.filter((q) => q.apart),
    several = set(g, "people", 0) > 0,
    all = several ? Math.max(set(g, "people", 0), rows[0]?.n ?? 0) : every.reduce((a, q) => a + q.n, 0),
    few = several ? 0 : Math.min(set(g, "few", 0), Math.max(0, rows.length - 1)),
    keys = keysIn(g),
    /** "Stock, wrong items and orders not ready: 84%": the title adds up by name the very rows the line is ruled under. */
    byName =
      [...new Set([...set<string[]>(g, "hot", []), ...(g.r.strongs ?? [])])].sort().join("|") ===
      rows
        .slice(0, few)
        .map((q) => q.name)
        .sort()
        .join("|"),
    sum =
      few > 0 &&
      keys.some((k) => /^(?:few|top%?:|kinds:rest|rest)/.test(k) || (byName && /^together/.test(k))) &&
      !keys.some((k) => /^(?:n|share):/.test(k) && (g.r.strongs ?? []).includes(k.slice(k.indexOf(":") + 1)));
  const said = g.r.origin === "code" ? (g.r.strongs ?? []) : [...new Set([...set<string[]>(g, "hot", []), ...(g.r.strongs ?? [])])],
    named = rows.filter((q) => said.includes(q.name)),
    lead = new Set(
      sum
        ? rows.slice(0, few).map((q) => q.k)
        : (named.length && named.length <= Math.max(3, rows.length / 2) ? named : rows.slice(0, 1)).map((q) => q.k),
    );
  // "Eleven categories had fewer than ten each" is about the short end of the list.
  const under = Number(/^under:(\d+)$/.exec(keys.find((k) => k.startsWith("under:")) ?? "")?.[1] ?? 0),
    low1 = under && !named.length && !sum ? rows.filter((q) => q.n < under).map((q) => q.k) : [];
  return {
    rows,
    foot,
    every,
    all,
    several,
    both: several && every.reduce((a, q) => a + q.n, 0) > all,
    few,
    sum,
    lead: low1.length ? new Set(low1) : lead,
    raw,
  };
}
const top = (q: Rank, k: number): number => q.rows.slice(0, k).reduce((a, r) => a + r.n, 0),
  pct = (n: number, all: number): number => (all ? (100 * n) / all : 0),
  pc = (n: number, all: number): string => {
    const v = pct(n, all);
    return `${number(v, v > 0 && v < 1 ? 1 : 0)}%`;
  };
const article = (w: string): string => `${/^[aeiou]/i.test(w) ? "an" : "a"} ${w}`;
/** One dot for so many, once there are more than anybody could count: 1, 2, 5, 10, 20, 50. */
const perOf = (q: Rank): number => {
    const n = q.several ? (q.rows[0]?.n ?? 0) : q.all,
      most = q.several ? 400 : MOST;
    for (let p = 1; ; p *= 10) for (const k of [1, 2, 5]) if (n / (p * k) <= most) return p * k;
  },
  wholeOf = (q: Rank, per: number): boolean => q.several && (q.all / per) * q.every.length <= WHOLE;
/** A title about the short end of the list has the rows it means at the foot, in one line. */
const tailOf = (q: Rank): boolean => !q.sum && q.lead.size > 2 && !q.lead.has(0);
/** How many rows have their name beside them. */
const namedOf = (q: Rank, phone: boolean): number =>
  q.every.length <= KINDS
    ? q.rows.length
    : tailOf(q)
      ? Math.min(KINDS, Math.min(...q.lead))
      : Math.min(KINDS, Math.max(phone ? 10 : FIRST, Math.min(KINDS, q.few), ...[...q.lead].filter((k) => k < KINDS).map((k) => k + 1)));
const marksOf = (n: number, per: number): number => (n > 0 ? Math.max(1, Math.round(n / per)) : 0);

/* ---------------- from the files ---------------- */

const FORM = "ranked" as const,
  sayMany = (c: Counted): boolean => !!c.people;
function offers(t: Table, m: Material): Offer[] {
  return counts(t, m)
    .slice(0, 2)
    .map((c) => {
      const [, many] = kindOf(c, t),
        of = plural(caseOf(c, t, m), 2),
        all = c.tally.reduce((a, q) => a + q.n, 0),
        few = c.people
          ? 0
          : fewIn(m.wrote ?? m.text, c.tally, all) ||
            fewest(
              c.tally.filter((q) => !APART.test(q.name)),
              all,
            );
      return {
        form: FORM,
        table: t.id,
        parts: { ...(c.name ? { name: c.name } : {}), ...(c.n ? { n: c.n } : {}), ...(c.id ? { id: c.id } : {}) },
        set: { how: c.how },
        says: sayMany(c)
          ? `${many} ranked by how many ${of} mention each, a dot for each of them`
          : few
            ? `${many} ranked by how many ${of}, and how few make up most`
            : `${many} ranked by how many ${of} each has, a dot for each`,
      };
    });
}
/** The rows the answer names, whatever it calls them, and those its title does. */
function hotIn(names: readonly string[], told: Told): string[] {
  const given = names.filter((n) => told.strong.some((s) => low(squash(s)) === low(n)));
  if (given.length) return given;
  const sure = namesIn(names, told.title),
    all = said(names, told.title)
      .map((q) => names[q.k]!)
      .filter((n) => sure.includes(n) && !APART.test(n));
  return all.length > 2
    ? [...new Set(all)]
    : about(
        names.filter((n) => !APART.test(n)),
        told.title,
        told.strong,
      );
}
function build(c0: Counted, t: Table, told: Told, m: Material): Made {
  // Where the counts add up to just as many as there are, each is in one category only, and what the first few make together can be said.
  const c: Counted = c0.people && !c0.silent && c0.tally.reduce((a, q) => a + q.n, 0) === c0.people ? { ...c0, people: undefined } : c0;
  const text = m.wrote ?? m.text,
    [kind, many] = kindOf(c, t, told.rowIs, told.rowsAre),
    one = caseOf(c, t, m),
    order = c.tally.map((q) => q.name),
    all = c.tally.reduce((a, q) => a + q.n, 0),
    real = c.tally.filter((q) => !APART.test(q.name)),
    few = c.people
      ? 0
      : fewNamed(told.title, hotIn(order, told), real, all) || fewIn(told.title, real, all) || fewIn(text, real, all) || fewest(real, all);
  const is = c.rows.map((r) => r.i),
    own = t.cols.find((q) => !q.made && q.type === "label" && q.name !== c.name && new Set(q.raw).size === t.n),
    id = c.id ?? own?.name,
    more = c.how === "count" ? [] : extras(t, [c.name, id, ...(c.cols ?? [])]),
    parts = Object.fromEntries(more.map((q, k) => [`x${k + 1}`, q.name])),
    cut = (q: Column): Column =>
      q.levels ? { ...q, levels: q.levels.map((l) => (l.length > 160 ? `${l.slice(0, 157).replace(/\s+\S*$/, "")}\u2026` : l)) } : q;
  const data = {
    rows: is.length,
    cols: [
      groups(
        "name",
        c.rows.map((r) => r.name),
        order,
      ),
      ...(c.how === "count"
        ? [
            made(
              "n",
              c.rows.map((r) => r.n ?? 0),
            ),
          ]
        : []),
      ...(id && c.how !== "count"
        ? [
            groups(
              "id",
              is.map((i) => t.cols.find((q) => q.name === id)!.raw[i] || null),
            ),
          ]
        : []),
      ...take(t, parts, is).cols.map(cut),
    ],
  };
  const names: Record<string, string> = {
    name: cap(kind),
    n: cap(plural(one, 2)),
    id: cap(one),
    row: one,
    rows: plural(one, 2),
    ...Object.fromEntries(more.map((q, k) => [`x${k + 1}`, cap(squash((q.say ?? q.name).replace(/_/g, " ")))])),
  };
  const notes = [...c.notes, ...(c.silent && c.people ? [`${c.silent} ${plural(one, c.silent)} had none of these.`] : [])];
  return finish(
    ranked,
    {
      t,
      data,
      names,
      y: c.how === "count" ? ["n"] : [],
      set: {
        of: one,
        kind,
        kinds: many,
        ...(few ? { few } : {}),
        ...(c.people ? { people: c.people } : {}),
        ...(hotIn(order, told).length ? { hot: hotIn(order, told).slice(0, 12) } : {}),
      },
      notes,
    },
    told,
    text,
  );
}

/* ---------------- drawing ---------------- */

/** How many dots high a row is, and how far apart they stand: the largest that fit a row of `wide` by `tall`. */
function pack(n: number, wide: number, tall: number, most: number): { h: number; p: number } {
  let best = { h: 1, p: 0 };
  for (let h = 1; h <= 9; h++) {
    const p = Math.min(most, wide / Math.max(1, Math.ceil(n / h)));
    if (h * p <= tall && p > best.p + 0.05) best = { h, p };
  }
  return best.p ? best : { h: 9, p: Math.min(wide / Math.ceil(n / 9), tall / 9) };
}
/** A row's dots, filled from the left a column at a time. */
const fillIn = (n: number, h: number, p: number, x: number, y: number, from = 0): [number, number][] =>
  Array.from({ length: Math.max(0, n - from) }, (_, k) => k + from).map((k) => [x + (Math.floor(k / h) + 0.5) * p, y + ((k % h) + 0.5) * p]);
const shadeOf = (q: Rank, r: Row): "soft" | "strong" | "quiet" => (r.apart ? "quiet" : q.lead.has(r.k) ? "strong" : "soft");

function draw(s: Scene, g: Graph): void {
  const q = rank(g),
    z = s.tag,
    row = z * LEAD,
    big = s.phone ? 21 : 25,
    per = perOf(q),
    whole = wholeOf(q, per),
    one = q.lead.size <= 2 && !q.sum,
    tail = tailOf(q),
    named = namedOf(q, s.phone),
    shown = q.rows.slice(0, named),
    rest = q.rows.slice(named),
    marks: Mark[] = [],
    hot: number[] = [];
  if (!q.rows.length) {
    beside(s, "groups", [{ text: "Nothing to count" }], 0, 20);
    s.h = 48;
    answers(s, ranked, g, [], []);
    return;
  }
  // On a phone each row of everybody asked has the whole width, with its name and its count over it.
  const over = s.phone && whole,
    long = [...shown, ...q.foot],
    longest = Math.max(...long.map((r) => s.m(r.name, z, q.lead.has(r.k) ? "b" : "r"))),
    /** The running total stands on the right: where a few make up most, and beside short names, which would leave that half of the picture empty. */ panel =
      !s.phone && (q.few > 0 || (!q.several && shown.length > 5 && longest <= 120)),
    nameW = over ? 0 : Math.min(s.phone ? 116 : panel ? 176 : 200, longest) + 1,
    x0 = over ? 2 : nameW + (s.phone ? 9 : 16),
    end = s.w - EDGE,
    pL = end - 138;
  // "38% of 187 picking errors": the title's own number stands beside the count, "71 (38%)", for 38% over a 44 and a 21 would read as the smallest of the three.
  const byShare = (r: Row): boolean => !q.several && q.lead.has(r.k) && inTitle(g, `share:${r.name}`);
  const label = (r: Row): Line[] => {
    const h = q.lead.has(r.k),
      t = number(r.n),
      share = pc(r.n, q.all);
    return q.several && !r.silent
      ? [{ text: share, size: h && one ? big : z, weight: h && one ? "f" : h ? "b" : "r" }]
      : [{ text: t, size: h && one ? big : z, weight: h && one ? "f" : h ? "b" : "r" }];
  };
  const countW = Math.max(...long.map((r) => s.size(label(r)).w)),
    after = q.several
      ? s.m(`${number(q.all)} of ${number(q.all)}`, z, "r") + 9
      : one && (shown.some(byShare) || (panel && !q.few))
        ? s.m("(99%)", z, "r") + (panel ? 25 : 9)
        : 0,
    wide = (panel ? pL - 26 : end) - x0 - (over ? 0 : countW + 9 + after),
    rowMax = over ? 19 : Math.max(s.phone ? 15 : 15.5, Math.min(s.phone ? 26 : 33, (s.phone ? 380 : 430) / long.length)),
    { h, p } = pack(marksOf(whole ? q.all : Math.max(...long.map((r) => r.n)), per), wide, rowMax, s.phone ? 8 : 11),
    rad = Math.max(0.8, p * 0.405),
    strip = h * p,
    gap = over ? 13 : long.length > 12 ? 6 : 10;
  const pts: Record<"soft" | "strong" | "quiet", [number, number][]> = { soft: [], strong: [], quiet: [] },
    pale: [number, number][] = [],
    steps: { y: number; n: number }[] = [],
    ends: { y0: number; y1: number; x: number }[] = [];
  const put = (r: Row, x: number, y: number, hh = h): number => {
    const sh = shadeOf(q, r),
      P = fillIn(marksOf(r.n, per), hh, p, x, y);
    pts[sh].push(...P);
    if (q.raw && per === 1)
      P.forEach(([a, b], k) => {
        marks.push({ x: a, y: b, k: r.at[k]!, shade: sh });
        if (sh === "strong") hot.push(r.at[k]!);
      });
    else {
      const a = P[P.length - 1]!;
      marks.push({ x: a[0], y: y + (hh * p) / 2, k: -1 - r.k, shade: sh });
      if (sh === "strong") hot.push(-1 - r.k);
    }
    const w = Math.ceil(P.length / hh) * p;
    s.room.hold({ x: x - 1, y: y - 1, w: w + 2, h: hh * p + 2 }, "mark");
    return x + w;
  };
  let y = 2,
    ruled = -1;
  const line = (r: Row): void => {
    const lead = q.lead.has(r.k),
      right = label(r),
      // Beside a name on a phone stand its count and its share, and the name has what they leave.
      taken = over ? s.size(right).w + (r.silent ? 0 : 8 + s.m(lead ? `${number(r.n)} of ${number(q.all)}` : number(r.n), z, "r")) + 10 : 0,
      lines = fitRows(s, r.name, over ? end - taken : nameW, lead ? "b" : "r", 2).map(
        (text): Line => ({ text, weight: lead ? "b" : "r", row: long.length <= KINDS, ...(r.apart ? { tone: "muted" as const } : {}) }),
      ),
      n = marksOf(r.n, per),
      own = whole && !r.silent,
      count: Line = { text: lead ? `${number(r.n)} of ${number(q.all)}` : number(r.n), tone: "muted" };
    if (over) {
      const tall = Math.max(row * lines.length, s.size(right).h);
      s.write("groups>marks", lines, 0, y + tall - row * lines.length, "start");
      const b = s.write(lead ? "finding>groups" : "groups", right, end, y + tall - s.size(right).h + (lead && one ? 3 : 0), "end");
      if (!r.silent) s.write("groups", [{ text: count.text, tone: "muted" }], b.x - 8, y + tall - row, "end");
      y += tall + 3;
      put(r, x0, y);
      if (own) pale.push(...fillIn(marksOf(q.all, per), h, p, x0, y, n));
      y += strip + gap;
      return;
    }
    const tall = Math.max(strip, lines.length * row, lead && one ? s.size(right).h * 0.86 : 0),
      c = y + tall / 2,
      x = put(r, x0, c - strip / 2);
    if (own) pale.push(...fillIn(marksOf(q.all, per), h, p, x0, c - strip / 2, n));
    beside(s, lead ? "finding>marks" : "groups>marks", lines, 0, c);
    const at = own ? x0 + Math.ceil(marksOf(q.all, per) / h) * p : x,
      b = beside(s, lead ? "finding>groups" : "groups", right, at + 9, c);
    let e = b.x + b.w;
    if (q.several && !s.phone && !r.silent)
      e = Math.max(
        e,
        (() => {
          const w = beside(s, "groups", [count], end, c, "end");
          return w.x + w.w;
        })(),
      );
    else if (lead && one && !q.several && (byShare(r) || e + 44 < (panel ? pL - 12 : end))) {
      const w = beside(s, "groups", [{ text: `(${pc(r.n, q.all)})`, tone: "muted" }], e + 7, c + 1);
      e = w.x + w.w;
    }
    steps.push({ y: c, n: r.n });
    ends.push({ y0: y, y1: y + tall, x: e });
    y += tall + gap;
  };
  shown.forEach((r, k) => {
    line(r);
    if (k + 1 === q.few && !over) {
      y += 5;
      ruled = y - gap / 2 - 2;
      y += 5;
    }
  });
  // The rest of a long list stands together: each of them is a block of its own dots, the largest first.
  if (rest.length) {
    y += 4;
    const y1 = y,
      hh = Math.max(h, Math.min(9, Math.ceil(marksOf(rest[0]!.n, per) / 3))),
      right = panel ? pL - 26 : end;
    let x = x0;
    for (const r of rest) {
      const w = Math.ceil(marksOf(r.n, per) / hh) * p;
      if (x > x0 && x + w > right) {
        x = x0;
        y += hh * p + 7;
      }
      x = put(r, x, y, hh) + Math.max(p, 4.5);
    }
    ends.push({ y0: y1, y1: y + hh * p, x: Math.min(right, x) });
    y += hh * p + gap;
    beside(
      s,
      tail ? "finding>marks" : "groups>marks",
      [{ text: `${rest.length} more`, ...(tail ? { weight: "b" as const } : { tone: "muted" as const }) }],
      0,
      (y1 + y - gap) / 2,
    );
    rest.forEach((r, k) => steps.push({ y: y1 + ((k + 0.5) * (y - gap - y1)) / rest.length, n: r.n }));
  }
  if (q.foot.length) {
    y += 2;
    if (!over) s.line("ground", `M0 ${r1(y - gap / 2 + 1)}H${r1(panel ? pL - 26 : end)}`, "gx-grid");
    y += 5;
    q.foot.forEach(line);
  }
  let foot = y - gap + 4;
  s.marks("marks", "soft", pale, Math.max(0.7, rad * 0.5), { grey: true, sole: true });
  s.marks("marks", "quiet", pts.quiet, rad);
  s.marks("marks", "soft", pts.soft, rad);
  s.marks("finding", "strong", pts.strong, rad);
  const share = pct(top(q, q.few), q.all);
  if (panel) {
    const x = (v: number) => pL + (v / Math.max(1, q.all)) * (end - pL),
      scale = Object.assign((v: number) => pL + (v / 100) * (end - pL), {
        back: (px: number) => ((px - pL) / (end - pL)) * 100,
        lo: 0,
        hi: 100,
        log: false,
      });
    for (const t of [0, 50, 100]) s.line("ground", `M${r1(scale(t))} 0V${r1(foot + 2)}`, "gx-grid");
    let run = 0;
    const path = (from: number, to: number) => {
        let d = `M${r1(x(run))} ${r1(from ? ruled : steps[0]!.y)}`;
        for (let k = from; k < to; k++) {
          run += steps[k]!.n;
          d += `V${r1(steps[k]!.y)}H${r1(x(run))}`;
        }
        return d + (to === steps.length ? "" : `V${r1(ruled)}`);
      },
      a = q.few ? path(0, q.few) : "",
      b = path(q.few, steps.length);
    s.line("marks", b, "gx-run gx-s-soft");
    const lead = q.rows.findIndex((r) => !q.lead.has(r.k));
    if (!q.few && lead > 0 && lead === q.lead.size) {
      let n = 0,
        d = `M${r1(x(0))} ${r1(steps[0]!.y)}`;
      for (const t of steps.slice(0, lead)) {
        n += t.n;
        d += `V${r1(t.y)}H${r1(x(n))}`;
      }
      s.line("finding", d, "gx-run gx-s-strong");
    }
    if (q.few) s.line("finding", a, `gx-run gx-s-${q.sum ? "strong" : "soft"}`);
    if (q.few) {
      s.line(q.sum ? "finding" : "guides>finding", `M0 ${r1(ruled)}H${r1(x(top(q, q.few)))}`, q.sum ? "gx-axis" : "gx-axis gx-guide");
      s.marks("finding", q.sum ? "strong" : "soft", [[x(top(q, q.few)), ruled]], 4.4, { halo: true, sole: true });
    }
    s.room.hold({ x: pL - 8, y: 0, w: end - pL + 8, h: foot }, "mark");
    foot = footAxis(
      s,
      scale,
      [
        { v: 0, text: "0" },
        { v: 50, text: "50" },
        { v: 100, text: "100%" },
      ],
      foot,
      pL,
      end,
      "running total",
    );
  } else if (ruled > 0) s.line(q.sum ? "finding" : "guides>finding", `M0 ${r1(ruled)}H${r1(end)}`, q.sum ? "gx-axis" : "gx-axis gx-guide");
  if (ruled > 0) {
    const cases = `of all ${of(g)}`,
      says: Line[][] = q.sum
        ? [[{ text: `${number(share)}%`, size: big + 5, weight: "f" }, { text: cases }], [{ text: `${number(share)}%`, size: big, weight: "f" }]]
        : [
            ...[`the first ${wordOf(q.few)} make ${number(share)}%`, `first ${wordOf(q.few)}: ${number(share)}%`].map((text): Line[] => [
              { text, tone: "muted" },
            ]),
            [{ text: `${number(share)}%`, tone: "muted" }],
          ],
      edge = panel ? pL - 14 : end;
    // A sum stands over its line, beside the rows it adds up, and says which they are. Only where the second of them runs too far does it go under.
    const mine = q.few > 1 ? `in these ${wordOf(q.few)}` : "in this one",
      over1: Line[][] = q.sum
        ? [
            [says[0]![0]!, { text: `${cases} ${mine}` }],
            [says[0]![0]!, { text: cases }, { text: mine }],
          ]
        : [];
    const put1 = over1.some((L) => {
      const w = s.size(L),
        y1 = ruled - 5 - w.h,
        far = Math.max(0, ...ends.filter((e) => e.y1 > y1 - 2 && e.y0 < ruled).map((e) => e.x));
      if (y1 < 0 || far + 16 > edge - w.w) return false;
      s.write("finding", L, edge, y1, "end", { halo: true });
      return true;
    });
    for (const L of put1
      ? []
      : q.sum
        ? [[says[0]![0]!, { text: `${cases} in` }, { text: q.few > 1 ? `the ${wordOf(q.few)} above` : "the one above" }], ...says]
        : says) {
      const w = s.size(L),
        y1 = ruled + (q.sum ? 5 : 4),
        low1 = Math.max(0, ...ends.filter((e) => e.y1 > y1 - 2 && e.y0 < y1 + w.h + 2 && e.y0 > ruled - 4).map((e) => e.x));
      if (low1 + 16 <= edge - w.w) {
        s.write("finding", L, edge, y1, "end", { halo: true });
        break;
      }
    }
  }
  s.h = foot + 2;
  if (per > 1) under(s, `Each row is rounded to the nearest ${number(per)}, and one with fewer still has its dot.`, true);
  if (rest.length) under(s, `Each of the ${rest.length} more is a block of its own, the largest first.`, true);
  if (q.both) under(s, `One ${of(g, 1)} can have several, so the rows add up to more than ${number(q.all)}.`, true);
  if (q.foot.length) under(s, `${cap(q.foot.map((r) => inside(r.name)).join(" and "))} ${q.foot.length > 1 ? "aren't" : "isn't"} ranked.`, true);
  answers(s, ranked, g, marks, hot);
}

export const ranked: Form = {
  id: FORM,
  offers,
  fromFile(o, told, m) {
    const t = m.tables.find((x) => x.id === o.table),
      all = t ? counts(t, m) : [],
      c = all.find((x) => x.how === o.set?.how && x.name === (o.parts.name ?? "")) ?? all[0];
    return t && c ? build(c, t, told, m) : { miss: "no such table", ask: "Which table has a line for each case, or how many there were of each?" };
  },
  facts(g) {
    const q = rank(g),
      out: Vouched[] = [],
      many = of(g),
      K = kinds(g),
      put = (key: string, value: number, says: string, o: Partial<Vouched> = {}) => out.push({ key, value, dp: 0, says, ...o }),
      share = (key: string, n: number, says: string) => put(key, pct(n, q.all), says, { unit: "%", dp: 1 }),
      hot = [...q.every].sort((a, b) => Number(q.lead.has(b.k)) - Number(q.lead.has(a.k)));
    if (q.few) {
      put("few", q.few, `${of(g, 1)} ${K}, kinds, types, sorts make made up most, first, commonest, just ${wordOf(q.few)}`, {
        of: q.rows.length,
        whole: "kinds",
      });
      put(`top:${q.few}`, top(q, q.few), `${many} in the first few ${K}`, { of: q.all, whole: "all" });
      share(`top%:${q.few}`, top(q, q.few), `make up of all ${many}, the first few ${K}`);
    }
    const list = g.r.origin === "code" ? [] : set<string[]>(g, "hot", []),
      own = q.every.filter((r) => (list.length > 1 ? list : (g.r.strongs ?? [])).includes(r.name));
    if (own.length > 1 && !q.several) {
      const n = own.reduce((a, r) => a + r.n, 0),
        says = `${many} ${own.map((r) => r.name).join(" and ")} together between them`;
      put("together", n, says, { of: q.all, whole: "all" });
      share("together%", n, says);
    }
    for (const r of hot) {
      const k = q.rows.indexOf(r),
        says = `${many} ${r.name}${k === 0 ? " biggest most top commonest" : ""}`;
      put(`n:${r.name}`, r.n, says, r.silent && q.several ? {} : { of: q.all, whole: "all" });
      if (!(r.silent && q.several)) share(`share:${r.name}`, r.n, says);
    }
    put("all", q.all, `${many} in all`);
    put("kinds", q.rows.length, `${K} in all`);
    if (q.several)
      put(
        "times",
        q.rows.reduce((a, r) => a + r.n, 0),
        `mentions in all, ${K} across ${many}`,
      );
    if (!q.several)
      for (let k = 2; k <= Math.min(10, q.rows.length - 1); k++)
        if (k !== q.few) {
          put(`top:${k}`, top(q, k), `${many} in the top ${k} ${K} together`, { of: q.all, whole: "all" });
          share(`top%:${k}`, top(q, k), `the top ${k} ${K} together make up of ${many}`);
        }
    if (q.few) {
      const n = q.all - top(q, q.few);
      put("kinds:rest", q.rows.length - q.few, `other ${K}, the rest`);
      put("rest", n, `${many} in the other ${K}, the rest`, { of: q.all, whole: "all" });
      share("rest%", n, `${many} in the other ${K}, the rest`);
    }
    const a = q.rows[0],
      b = q.rows[1];
    if (a && b && b.n) {
      put("ahead", a.n - b.n, `more ${many} than next, ${b.name}`);
      put("times2", a.n / b.n, `times as many as next, ${b.name}`, { dp: 1 });
    }
    for (const u of [2, 5, 10, 20]) {
      const n = q.rows.filter((r) => r.n < u).length;
      if (n && n < q.rows.length)
        put(`under:${u}`, n, `${K} fewer than ${u} ${wordOf(u)} ${u === 2 ? "once only one single" : ""}`, { of: q.rows.length, whole: "kinds" });
    }
    return out;
  },
  draw,
  tile(s, g) {
    const q = rank(g),
      H = s.tall ?? s.w * 0.75,
      per = perOf(q),
      whole = wholeOf(q, per),
      shown = q.rows.slice(0, s.w < 220 ? 9 : 12),
      most = marksOf(whole ? q.all : (shown[0]?.n ?? 1), per),
      pad = 8,
      gap = Math.max(3, Math.min(9, (H - 2 * pad) / Math.max(1, shown.length) / 4)),
      tall = (H - 2 * pad + gap) / Math.max(1, shown.length) - gap,
      { h, p } = pack(most, s.w - 2 * pad, Math.max(3, tall), 15),
      rad = Math.max(0.7, p * 0.41),
      marks: Mark[] = [],
      hot: number[] = [];
    s.h = H;
    const full = shown.length * (h * p + gap) - gap,
      y0 = (H - full) / 2;
    shown.forEach((r, k) => {
      const y = y0 + k * (h * p + gap),
        sh = shadeOf(q, r),
        P = fillIn(marksOf(r.n, per), h, p, pad, y);
      if (whole) s.marks("marks", "soft", fillIn(most, h, p, pad, y, P.length), rad * 0.5, { grey: true, sole: true });
      s.marks(sh === "strong" ? "finding" : "marks", sh, P, rad);
      const a = P.at(-1)!;
      marks.push({ x: a[0], y: y + (h * p) / 2, k: -1 - r.k, shade: sh });
      if (sh === "strong") hot.push(-1 - r.k);
    });
    answers(s, ranked, g, marks, hot);
  },
  count(g, brief) {
    const q = rank(g),
      per = perOf(q),
      many = of(g),
      dot = per > 1 ? `one dot for every ${number(per)}` : "one dot each";
    if (q.several)
      return wholeOf(q, per)
        ? brief
          ? `Each row is all ${number(q.all)} ${many}${per > 1 ? `, ${dot}` : ""}.${q.both ? ` ${cap(article(of(g, 1)))} can have several.` : ""}`
          : `Every row is the same ${number(q.all)} ${many}${per > 1 ? `, ${dot}` : ""}. Coloured dots have it${q.both ? ", and one can have several" : ""}.`
        : `${cap(dot.replace(/ each$/, ""))} for each of ${number(q.all)} ${many}.${q.both ? " One can have several." : ""}`;
    return brief
      ? `${number(q.all)} ${many}, ${dot}.`
      : `${number(q.all)} ${many}, ${dot}${q.few ? ". The line on the right adds them up" : ", the most at the top"}.`;
  },
  speak(g) {
    const q = rank(g);
    return `${q.rows
      .slice(0, namedOf(q, false))
      .map((r) => `${r.name} ${number(r.n)}, ${pc(r.n, q.all)}`)
      .join(
        "; ",
      )}${q.rows.length > namedOf(q, false) ? `; and ${q.rows.length - namedOf(q, false)} more` : ""}. ${q.few ? `The first ${wordOf(q.few)} of ${q.rows.length} make up ${number(pct(top(q, q.few), q.all))}%.` : ""}${q.several ? `Out of ${number(q.all)} ${of(g)}, and one can have several.` : ""}`;
  },
  table(g) {
    const q = rank(g);
    let run = 0;
    return {
      heads: [cap(kinds(g, 1)), cap(of(g)), q.several ? `Of ${number(q.all)}` : "Share", ...(q.several ? [] : ["Running total"])],
      rows: q.every.length
        ? q.every.map((r) => {
            run += r.n;
            return [r.name, number(r.n), r.silent && q.several ? "" : pc(r.n, q.all), ...(q.several ? [] : [pc(run, q.all)])];
          })
        : [["", "0", "0%", ...(q.several ? [] : ["0%"])]],
    };
  },
  press(g, k) {
    const q = rank(g),
      r = k < 0 ? q.every[-1 - k]! : q.every.find((x) => x.at.includes(k))!,
      shade: Shade = shadeOf(q, r),
      all =
        r.silent && q.several
          ? `${number(r.n)} ${of(g, r.n)}, not among the ${number(q.all)}`
          : `${number(r.n)} of ${number(q.all)} ${of(g)}, ${pc(r.n, q.all)}`;
    if (k < 0) {
      const at = q.rows.indexOf(r);
      return {
        title: r.name,
        rows: [{ shade, text: all }, ...(!q.several && at > 0 && !r.apart ? [{ text: `${pc(top(q, at + 1), q.all)} with those above it` }] : [])],
      };
    }
    const extra = ["x1", "x2", "x3", "x4"].flatMap((c) => {
      const col = g.col(c);
      if (!col || col.v?.[k] === null || col.v?.[k] === undefined) return [];
      const t = cell(col, k, g.name(c));
      return [{ text: col.levels && t.split(" ").length > 4 ? t : `${g.name(c)} ${t}` }];
    });
    return {
      title: g.col("id") ? word(g, "id", k) || r.name : r.name,
      rows: [...(g.col("id") ? [{ shade, text: r.name }] : []), ...extra, { text: all }].slice(0, 6),
    };
  },
  own(g) {
    const q = rank(g),
      a = q.rows[0],
      K = kinds(g);
    if (!a) return `No ${of(g)} to count`;
    const cutTo = (n: string, k: number) =>
      short(n)
        .split(/\s+/)
        .slice(0, k)
        .join(" ")
        .replace(/[\s,;(]+$/, "");
    if (q.few && (q.sum || !dark(g).length))
      return `${cap(wordOf(q.few))} of ${q.rows.length} ${K} make up ${number(pct(top(q, q.few), q.all))}% of ${of(g)}`;
    return q.several
      ? `${cap(cutTo(a.name, 5))} came up most, in ${number(a.n)} of ${number(q.all)}`
      : `${cap(cutTo(a.name, 4))} had the most ${of(g)}, ${number(a.n)} of ${number(q.all)}`;
  },
  means(g, a) {
    const q = rank(g),
      t = a.title ?? titleOf(g),
      hot = q.every.filter((r) => g.r.strongs?.includes(r.name));
    if (q.rows.length < 3) return [{ rule: "M7", what: "fewer than three kinds to rank", ask: `How many ${of(g)} were there of each?` }];
    const first = q.rows[0]!,
      last = q.rows.at(-1)!;
    if (
      hot.length === 1 &&
      !hot[0]!.apart &&
      hot[0]!.n < first.n &&
      !/\b(?:second|third|after|behind|next|than most|not|other than|apart from|least|more than half)\b/i.test(t) &&
      /\b(?:most|biggest|largest|commonest|top|main|number one|more than any)\b/i.test(t) &&
      !/\b(?:most of|almost)\b/i.test(t)
    )
      return [{ rule: "M11", what: `the title says ${inside(hot[0]!.name)} came first and ${inside(first.name)} did` }];
    if (hot.length === 1 && hot[0]!.n > last.n && /\b(?:least|rarest|fewest|smallest)\b/i.test(t) && !/\b(?:at least|not)\b/i.test(t))
      return [{ rule: "M11", what: `the title says ${inside(hot[0]!.name)} came last and ${inside(last.name)} did` }];
    if (hot.length && hot.every((r) => r.n > 0) && /\b(?:nobody|no[- ]one)\b(?! (?:else|but)\b)/i.test(t))
      return [{ rule: "M11", what: `the title says nobody, and ${inside(hot[0]!.name)} has ${number(hot[0]!.n)}` }];
    // "Three quarters have no time", where 41% do.
    const p = portion(t);
    if (p && hot.length && !hot.some((r) => r.apart)) {
      const each = hot.map((r) => pct(r.n, q.all)),
        sum = each.reduce((a, b) => a + b, 0),
        can = [
          ...each,
          ...(q.several ? [] : [sum, 100 - sum]),
          ...(q.few ? [pct(top(q, q.few), q.all)] : []),
          ...(first.n && /\bas (?:many|much|often|common|likely)\b/i.test(t) ? [(100 * hot[0]!.n) / first.n] : []),
        ];
      if (!can.some((v) => v >= p[0] && v <= p[1]))
        return [{ rule: "M4", what: `${inside(hot[0]!.name)} is ${pc(hot[0]!.n, q.all)} of the ${of(g)}, and the title says another share` }];
    }
    if (hot.some((r) => r.apart) && hot.length === 1) return [{ rule: "M5", what: `${inside(hot[0]!.name)} is what was left over and has no rank` }];
    // "Three kinds make up 70%", where three make 61%.
    const few =
      /\b(two|three|four|five|six|seven|eight|nine|ten|\d{1,2})\b(?:[^.%]*?)\b(?:make|made|account|cover|hold|bring|cause)\w*\b[^%]*?(\d+(?:\.\d+)?)\s?%/i.exec(
        t,
      );
    if (few && !q.several && !hot.length) {
      const k = Number(few[1]) || [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].find((n) => wordOf(n) === few[1]!.toLowerCase()) || 0;
      if (k > 1 && k < q.rows.length && Math.abs(pct(top(q, k), q.all) - Number(few[2])) > 1.05)
        return [
          {
            rule: "M4",
            what: `the first ${wordOf(k)} make up ${number(pct(top(q, k), q.all))}%, and the title says ${few[2]}%`,
            ask: `Which ${kinds(g)} make up ${few[2]}% of the ${of(g)}?`,
          },
        ];
    }
    return [];
  },
};
