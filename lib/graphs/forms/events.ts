import { cell } from "@/components/graphs/draw/text";
import { datedIn, dayOf, GRAINS, heading, sayWhen, sideSaid, yearOf, type Dated, type Grain } from "./events-read";
import { extras, wordOf } from "./ranked-read";
import {
  answers,
  beside,
  cap,
  dateTicks,
  EDGE,
  finish,
  fitRows,
  groups,
  LEAD,
  low,
  made,
  near,
  number,
  plural,
  r1,
  scale,
  set,
  short,
  squash,
  take,
  ticks,
  titleOf,
  under,
  word,
} from "./kit";
import type { Fault, Form, Graph, Made, Mark, Material, Offer, Scene, Shade, Table, Told, Vouched } from "./types";
import type { Line } from "@/components/graphs/draw/scene";

/**
 * Things that happened on a date each, down a line true to scale, so that a long quiet stretch is as long as it was. Where the file sorts them into two,
 * one sort stands on each side of the line and its name stands over it. Up to thirty are all named. More are dots along the line, and the title's are named.
 *
 * What the title is about is dark: a stretch of years ("every Act after 1996"), a sort, a thing by name, or a gap, which is then drawn on the line and
 * said in words. The data has `t`, a year and the part of it that had gone, with 44 BC as -43, and `grain`, how finely that is known.
 */
type Event1 = { i: number; k: number; what: string; name: string; t: number; grain: Grain; side: number };
type Focus = {
  hot: Set<number>;
  /** The stretches of the title, each with its rows. */ spans: { a: number; b: number; is: Event1[] }[];
  gap?: { a: Event1; b: Event1 };
};
const NAMED = 30;

function eventsOf(g: Graph): Event1[] {
  const T = g.val("t"),
    S = g.col("side")?.v;
  return T.flatMap((t, i): Omit<Event1, "k">[] =>
    t === null || t === undefined
      ? []
      : [{ i, what: word(g, "what", i), name: word(g, "name", i), t, grain: (word(g, "grain", i) || "year") as Grain, side: S?.[i] ?? 0 }],
  )
    .sort((a, b) => a.t - b.t || a.i - b.i)
    .map((e, k) => ({ ...e, k }));
}
const two = (g: Graph): boolean => (g.col("side")?.levels?.length ?? 0) === 2,
  nouns = (g: Graph, n = 2): string => (n === 1 ? (g.r.names.row ?? "event") : (g.r.names.rows ?? "events")),
  sideName = (g: Graph, k: number): string => set<string[]>(g, "sides", ["", ""])[k] ?? "";
const erasIn = (E: Event1[]): boolean => E.some((e) => e.t < 1),
  oneYear = (E: Event1[]): boolean => E.length > 0 && Math.floor(E[0]!.t) === Math.floor(E.at(-1)!.t),
  saidOf = (E: Event1[]): ((e: Event1) => string) => {
    const o = { eras: erasIn(E), oneYear: oneYear(E) };
    return (e) => sayWhen(e.t, e.grain, o);
  };
/** What the gaps are counted in: years for history, days for a season. */
const clock = (E: Event1[]): "year" | "month" | "day" => {
  const s = E.length ? E.at(-1)!.t - E[0]!.t : 0;
  return s >= 6 || E.some((e) => ["year", "about", "decade", "century"].includes(e.grain)) ? "year" : s >= 1.5 ? "month" : "day";
};
const apart = (a: Event1, b: Event1, by: "year" | "month" | "day"): number => {
  const whole = (e: Event1) => (e.grain === "year" || e.grain === "about" ? Math.floor(e.t + 1e-6) : e.t);
  return by === "year"
    ? ["year", "about"].includes(a.grain) || ["year", "about"].includes(b.grain)
      ? Math.floor(whole(b) + 1e-6) - Math.floor(whole(a) + 1e-6)
      : Math.floor(b.t - a.t + 1e-4)
    : by === "day" && a.grain === "day" && b.grain === "day"
      ? dayOf(b.t) - dayOf(a.t)
      : Math.round((b.t - a.t) * (by === "month" ? 12 : 365.25));
};
type Run = { side: number; is: Event1[] };
const runs = (E: Event1[]): Run[] => {
  const out: Run[] = [];
  for (const e of E) {
    const l = out.at(-1);
    if (l && l.side === e.side) l.is.push(e);
    else out.push({ side: e.side, is: [e] });
  }
  return out;
};

/* ---------------- what the title is about ---------------- */

const Y = "((?:c\\. ?)?(?:AD ?)?\\d{1,4}(?: ?(?:BCE?|AD|CE))?)",
  yearIn = (s: string): number => {
    const n = Number(/\d+/.exec(s)![0]);
    return /b\.?c/i.test(s) ? 1 - n : n;
  },
  real = (s: string): boolean => /BC|AD|CE/i.test(s) || Number(/\d+/.exec(s)?.[0]) >= 1000;
/** The stretches of years words name: "from 1980 to 1996", "since 2004", "after 1996", "before 1957", "in the 1960s". */
export function spansIn(t: string): [number, number][] {
  const out: [number, number][] = [],
    used: [number, number][] = [],
    add = (m: RegExpMatchArray, a: number, b: number) => {
      if (used.some(([p, q]) => m.index! < q && m.index! + m[0].length > p)) return;
      used.push([m.index!, m.index! + m[0].length]);
      out.push([a, b]);
    };
  for (const m of t.matchAll(new RegExp(`\\b(?:(?:from|between) )?${Y}(?: (?:to|and|until|through) | ?[\u2013-] ?)${Y}(?!\\d)`, "g")))
    if (real(m[1]!) && real(m[2]!) && (/^(?:from|between)/.test(m[0]) || !/ and /.test(m[0]))) add(m, yearIn(m[1]!), yearIn(m[2]!) + 0.9999);
  for (const m of t.matchAll(new RegExp(`\\b(since|from|after|before|until|up to|by) (?:the (?:start|end) of )?${Y}(?!\\d|s\\b)`, "gi")))
    if (real(m[2]!)) {
      const y = yearIn(m[2]!),
        w = m[1]!.toLowerCase();
      add(m, w === "after" ? y + 1 : /since|from/.test(w) ? y : -Infinity, w === "before" ? y - 1e-6 : /until|up|by/.test(w) ? y + 0.9999 : Infinity);
    }
  for (const m of t.matchAll(new RegExp(`\\b(?:in|during) ${Y}(?!\\d|s\\b)`, "g"))) if (real(m[1]!)) add(m, yearIn(m[1]!), yearIn(m[1]!) + 0.9999);
  for (const m of t.matchAll(/\b(?:(?:in|during) )?the (\d{3}0)s\b/gi)) add(m, Number(m[1]), Number(m[1]) + 9.9999);
  return out;
}
const keysIn = (g: Graph): string[] => g.r.facts.filter((f) => f.key && g.r.title.includes(`{${f.id}}`)).map((f) => f.key!);
const UP =
    /\b(?:more|add(?:s|ed|ing)?|gave|gives?|given|extend\w*|widen\w*|strengthen\w*|increas\w*|rais\w*|gain\w*|improv\w*|won|for|better|higher)\b/i,
  DOWN = /\b(?:less|cut|cuts|remov\w*|took|take[sn]?|taking|reduc\w*|weaken\w*|lost|los[es]|fell|against|worse|lower|fewer)\b/i;
/** Which of the two sorts words speak of, by its own name or by a verb that means as much. -1 where they don't say, or say both. */
function sideIn(g: Graph, t: string): number {
  if (!two(g)) return -1;
  const L = g.col("side")!.levels!,
    names = L.map((l, k) => [l, sideName(g, k)]),
    hit = names.map((q) =>
      q.some((n) => n && !/^(?:yes|no|y|n|0|1)$/i.test(n) && new RegExp(`\\b${n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(t)),
    ),
    kind = L.map((l) => (DOWN.test(l) ? DOWN : UP.test(l) ? UP : null)),
    by = kind.map((re, k) => hit[k]! || (!!re && re.test(t)));
  return by[0] !== by[1] ? (by[0] ? 0 : 1) : -1;
}
function focus(g: Graph, E = eventsOf(g)): Focus {
  const t = titleOf(g),
    keys = keysIn(g),
    gapKey = keys.find((k) => k.startsWith("gap:")),
    // "617 days after the bridge closed" is the stretch between two of them, with others in it.
    far = keys
      .find((k) => k.startsWith("days:"))
      ?.split(":")
      .map(Number),
    R = runs(E),
    names = new Set((g.r.origin === "code" ? [] : set<string[]>(g, "hot", [])).concat(g.r.strongs ?? [])),
    out: Focus = { hot: new Set(), spans: [] };
  if (far && E[far[1]!] && E[far[2]!]) {
    out.gap = { a: E[far[1]!]!, b: E[far[2]!]! };
    out.hot = new Set([far[1]!, far[2]!]);
    return out;
  }
  if (gapKey) {
    const k = Number(gapKey.slice(4));
    if (E[k] && E[k + 1]) {
      out.gap = { a: E[k]!, b: E[k + 1]! };
      out.hot = new Set([k, k + 1]);
      return out;
    }
  }
  // "After three failures, four launches in a row reached orbit": the last run it counts is the news.
  const runKey = g.r.facts
      .filter((f) => /^run(?:years)?:/.test(f.key ?? "") && g.r.title.includes(`{${f.id}}`))
      .sort((a, b) => g.r.title.indexOf(`{${b.id}}`) - g.r.title.indexOf(`{${a.id}}`))[0]?.key,
    S = spansIn(t)
      .map(([a, b]) => ({ a, b, is: E.filter((e) => e.t >= a && e.t <= b) }))
      .filter((q) => q.is.length && q.is.length < E.length);
  // "All three Acts from 1980 to 1996" and "every Act since 2004" are about all of them; "most Acts since 1970 gave more" is about those that did.
  if (S.length) {
    const side = S.length === 1 ? sideIn(g, t) : -1;
    for (const q of S) {
      const own = side >= 0 && q.is.some((e) => e.side === side) ? q.is.filter((e) => e.side === side) : q.is;
      own.forEach((e) => out.hot.add(e.k));
    }
    out.spans = S;
    return out;
  }
  const L = E.filter((e) => names.has(e.name));
  if (L.length && !(runKey && L.every((e) => R[Number(runKey.split(":")[1])]?.is.includes(e)))) {
    out.hot = new Set(L.map((e) => e.k));
    return out;
  }
  if (runKey) {
    const q = R[Number(runKey.split(":")[1])];
    if (q) {
      out.hot = new Set(q.is.map((e) => e.k));
      out.spans = [{ a: q.is[0]!.t, b: q.is.at(-1)!.t, is: q.is }];
      return out;
    }
  }
  const sideKey = keys.find((k) => k.startsWith("side:")),
    side = sideKey ? Number(sideKey.slice(5)) : sideIn(g, t);
  if (side >= 0) {
    E.filter((e) => e.side === side).forEach((e) => out.hot.add(e.k));
    return out;
  }
  const last = R.at(-1);
  if (two(g) && last) last.is.forEach((e) => out.hot.add(e.k));
  else if (E.length) out.hot.add(E.length - 1);
  return out;
}

/* ---------------- from the file ---------------- */

const singular = (h: string): string => {
  const w = low(squash(h.replace(/_/g, " ")));
  return /^(?:name|title|what|what happened|description|details?|entry|item|label|text)$/i.test(w) || w.split(" ").length > 2
    ? "event"
    : /(?:species|series)$/.test(w)
      ? w
      : /ies$/.test(w)
        ? `${w.slice(0, -3)}y`
        : /[^s]s$/.test(w)
          ? w.slice(0, -1)
          : w;
};
/** "Act" keeps its capital where the write-up gives it one. */
const cased = (w: string, m: Material): string => {
  const C = cap(w),
    t = m.wrote ?? m.text,
    n = (x: string) => (t.match(new RegExp(`(?<![.!?]\\s)(?<!^)\\b${x}s?\\b`, "gm")) ?? []).length;
  return n(C) > n(w) * 2 ? C : w;
};
function offers(t: Table, m: Material): Offer[] {
  const d = datedIn(t, m);
  if (!d) return [];
  const noun = plural(cased(singular(d.name.name), m), 2),
    sides = d.side?.levels?.map((l) => sideSaid(l, heading(t, d.side!)));
  return [
    {
      form: "events",
      table: t.id,
      parts: { when: d.when.name, name: d.name.name, ...(d.side ? { side: d.side.name } : {}) },
      says: sides ? `${noun} spaced true to time, ${sides.map(low).join(" against ")}` : `${noun} named on a line true to time, so the gaps show`,
    },
  ];
}
/** The sort that adds stands on the right, and the one that takes away on the left. Otherwise the one with more in it is on the right. */
function build(d: Dated, t: Table, told: Told, m: Material): Made {
  const noun = cased(
      told.rowIs && /^(?:act|law|event|battle|treaty|reform|strike|eruption|milestone|invention|film|book|building)$/i.test(told.rowIs)
        ? told.rowIs
        : singular(d.name.name),
      m,
    ),
    all = d.rows,
    what = all.map((q) => squash(d.name.raw[q.i]!)),
    years = all.map((q) => sayWhen(q.w.t, q.w.grain, { eras: true })),
    used = new Set<string>(),
    name = what.map((w, k) => {
      let n = what.filter((x) => x.toLowerCase() === w.toLowerCase()).length > 1 && !w.includes(years[k]!) ? `${w} ${years[k]}` : w;
      while (used.has(n)) n += " again";
      used.add(n);
      return n;
    });
  let levels = d.side?.levels ?? [],
    flip = false;
  if (levels.length === 2) {
    const n = levels.map((_, l) => all.filter((q) => d.side!.lv![q.i] === l).length);
    const bad = levels.map((l) => DOWN.test(l) || /^(?:down|bad|loss|fail\w*|negative|setback|no|false)\b/i.test(l));
    flip = bad[0] !== bad[1] ? bad[1]! : n[0]! > n[1]!;
    if (flip) levels = [levels[1]!, levels[0]!];
  } // levels[0] stands on the left
  const more = extras(t, [d.when.name, d.name.name, d.side?.name])
      .filter((c) => c.type !== "date")
      .concat(t.cols.filter((c) => !c.made && c.type === "label" && c !== d.name && c !== d.when && c !== d.side))
      .filter((c, k, a) => a.indexOf(c) === k)
      .slice(0, 3),
    is = all.map((q) => q.i),
    parts = Object.fromEntries(more.map((c, k) => [`x${k + 1}`, c.name])),
    cut = take(t, parts, is).cols.map((c) =>
      c.levels ? { ...c, levels: c.levels.map((l) => (l.length > 160 ? `${l.slice(0, 157).replace(/\s+\S*$/, "")}\u2026` : l)) } : c,
    );
  const data = {
    rows: all.length,
    cols: [
      groups("name", name),
      groups("what", what),
      made(
        "t",
        all.map((q) => q.w.t),
        all.every((q) => Number.isInteger(q.w.t)) ? 0 : 4,
      ),
      groups(
        "grain",
        all.map((q) => q.w.grain),
        GRAINS,
      ),
      ...(levels.length === 2
        ? [
            groups(
              "side",
              all.map((q) => d.side!.levels![d.side!.lv![q.i]!]!),
              levels,
            ),
          ]
        : []),
      ...cut,
    ],
  };
  const nameOf = (s: string): string[] => {
      const a = low(squash(s));
      return name.filter((n, k) => low(n) === a || low(what[k]!) === a || (a.length > 5 && low(n).includes(a)));
    },
    hot = [
      ...new Set([
        ...told.strong.flatMap(nameOf),
        ...name.filter((n, k) => {
          const w = short(what[k]!);
          return w.split(" ").length > 1 && squash(told.title).toLowerCase().includes(w.toLowerCase());
        }),
      ]),
    ],
    dates = [...new Set(hot.map((h) => name.indexOf(h)))],
    sure =
      hot.length > 1 && dates.some((k) => told.title.includes(years[k]!)) ? hot.filter((h) => told.title.includes(years[name.indexOf(h)]!)) : hot;
  const lo = all[0]!.w.t - 60,
    hi = all.at(-1)!.w.t + 60,
    bounds = [...new Set([...told.title.matchAll(/(?<![\d.,])(\d{4})(?![\d.,]\d|\d)/g)].map((q) => q[1]!))]
      .filter((y) => Number(y) >= lo && Number(y) <= hi)
      .slice(0, 4);
  return finish(
    events,
    {
      t,
      data,
      y: ["t"],
      names: {
        name: cap(noun),
        what: cap(noun),
        t: "Date",
        side: d.side ? cap(squash(heading(t, d.side))) : "",
        row: noun,
        rows: plural(noun, 2),
        ...Object.fromEntries(more.map((c, k) => [`x${k + 1}`, cap(squash((c.say ?? c.name).replace(/_/g, " ")))])),
      },
      set: {
        ...(levels.length === 2 ? { sides: levels.map((l) => sideSaid(l, heading(t, d.side!))) } : {}),
        ...(bounds.length ? { years: bounds } : {}),
        ...(sure.length && sure.length < all.length ? { hot: sure.slice(0, 8) } : {}),
      },
      notes: d.gone.length
        ? [
            `${d.gone.slice(0, 4).join(", ")}${d.gone.length > 4 ? ` and ${d.gone.length - 4} more` : ""} ${d.gone.length > 1 ? "have" : "has"} no date that can be placed, so ${d.gone.length > 1 ? "they are" : "it is"} left out.`,
          ]
        : [],
    },
    told,
    m.wrote ?? m.text,
  );
}

/* ---------------- drawing ---------------- */

type Tag = { e: Event1; lines: Line[]; year: string; h: number; y: number; at: number };
/** Moves labels off each other down one side, each as little as it can: those that would touch are pooled and stand round the middle of their own places. */
function settle(L: Tag[], top: number, foot: number, gap: number, row: number): void {
  type Pool = { is: Tag[]; h: number; y: number };
  const P: Pool[] = [],
    place = (q: Pool) => {
      let run = 0,
        sum = 0;
      for (const t of q.is) {
        sum += t.at - run - row / 2;
        run += t.h + gap;
      }
      q.h = run - gap;
      q.y = Math.max(top, Math.min(foot - q.h, sum / q.is.length));
    };
  for (const t of L) {
    let q: Pool = { is: [t], h: t.h, y: 0 };
    place(q);
    while (P.length && P.at(-1)!.y + P.at(-1)!.h + gap > q.y) {
      q = { is: [...P.pop()!.is, ...q.is], h: 0, y: 0 };
      place(q);
    }
    P.push(q);
  }
  for (const q of P) {
    let y = q.y;
    for (const t of q.is) {
      t.y = y;
      y += t.h + gap;
    }
  }
}
function draw(s: Scene, g: Graph): void {
  const E = eventsOf(g);
  if (E.length < 2) {
    beside(s, "groups", [{ text: "Fewer than two dates" }], 0, 20);
    s.h = 48;
    answers(
      s,
      events,
      g,
      E.map((e) => ({ x: 10, y: 40, k: e.i, shade: "soft" as const })),
      [],
    );
    return;
  }
  if (E.length > NAMED) {
    piled(s, g, E);
    return;
  }
  const F = focus(g, E),
    z = s.tag,
    row = z * LEAD,
    big = s.phone ? 21 : 25,
    when = saidOf(E),
    pair = two(g),
    rad = s.phone ? 4.2 : 4.8,
    least = Math.min(s.phone ? 560 : 500, 120 + E.length * 32),
    crowd = Math.max(
      ...[0, 1].map((k) => {
        let n = 0,
          most = 0,
          last = -99;
        for (const e of E) {
          if (pair && e.side !== k) continue;
          const at = scale(E[0]!.t, E.at(-1)!.t, 0, least)(e.t);
          n = at - last < 2 * rad ? n + 1 : 1;
          last = at;
          most = Math.max(most, n);
        }
        return most;
      }),
    ),
    /** Longer where several stand side by side, so that no dot lies on another. */ stem =
      (s.phone ? 17 : 22) + Math.min(s.phone ? 28 : 60, Math.max(0, crowd - 2) * (2 * rad + 1)),
    yearW = Math.ceil(Math.max(...E.map((e) => s.m(when(e), z, "b")))) + 8,
    W = s.w - EDGE,
    alone = F.gap && !pair ? Math.max(...gapSaid(g, F.gap, E).map((q, k) => s.m(q, k ? z : big, k ? "r" : "f"))) + 28 : rad + 3,
    /** The year stands over its name where there is no room for both in a row. */ stack = s.phone && (pair || W - alone - rad - stem - yearW < 170),
    head = pair ? row * (s.phone ? 2 : 1) + 14 : 4;
  // The line stands where the names on both sides need the least height.
  const tags = (mid: number, side: number): Tag[] => {
      const wide = (side ? W - mid : mid) - rad - stem - 5 - (stack ? 0 : yearW);
      return E.filter((e) => !pair || e.side === side).map((e) => {
        const hot = F.hot.has(e.k),
          lines = fitRows(s, s.phone && e.what.length > 34 ? short(e.what) : e.what, Math.max(60, wide), hot ? "b" : "r", 4).map(
            (text): Line => ({ text, row: true, weight: hot ? "b" : "r", ...(hot ? {} : { tone: "muted" as const }) }),
          );
        return { e, lines, year: when(e), h: (lines.length + (stack ? 1 : 0)) * row, y: 0, at: 0 };
      });
    },
    gap = s.phone ? 7 : 5,
    need = (L: Tag[]) => L.reduce((a, q) => a + q.h + gap, 0);
  const tries = pair ? [0.5, 0.46, 0.42, 0.38, 0.54, 0.58, 0.62].map((f) => f * W) : [alone],
    mid = tries.map((x) => ({ x, n: Math.max(need(tags(x, 0)), need(tags(x, 1))) + Math.abs(x - W / 2) * 0.35 })).sort((a, b) => a.n - b.n)[0]!.x,
    sides = pair ? [tags(mid, 0), tags(mid, 1)] : [[], tags(mid, 1)];
  const H = Math.max(least, Math.max(...sides.map(need)) * 1.12),
    top = head + rad + 4,
    foot = top + H,
    y = scale(E[0]!.t, E.at(-1)!.t, top, foot);
  for (const L of sides) {
    for (const q of L) q.at = y(q.e.t);
    settle(L, head, foot + (L.at(-1)?.h ?? 0) + (s.phone ? 40 : 24), gap, row);
  }
  s.line("ground", `M${r1(mid)} ${r1(top)}V${r1(foot)}`, "gx-axis");
  const shade = (e: Event1): "soft" | "strong" => (F.hot.has(e.k) ? "strong" : "soft"),
    marks: Mark[] = [],
    P: Record<"soft" | "strong", [number, number][]> = { soft: [], strong: [] };
  s.room.hold({ x: mid - 2, y: top, w: 4, h: H }, "mark");
  if (F.gap) {
    const a = y(F.gap.a.t),
      b = y(F.gap.b.t);
    s.line("finding>finding", `M${r1(mid)} ${r1(a)}V${r1(b)}`, "gx-run gx-s-strong");
  }
  // Dots that would lie on each other stand out to their side, and one stem then leads to all their names.
  const turnAt = (most: number): number => rad + 3.5 + (most - 1) * pitch,
    outs = sides.map((L) => {
      const g1: Tag[][] = [];
      for (const q of L) {
        const l = g1.at(-1);
        if (l && q.at - l.at(-1)!.at < 2 * rad) l.push(q);
        else g1.push([q]);
      }
      return g1;
    }),
    most = Math.max(1, ...outs.flat().map((q) => q.length)),
    pitch = Math.min(2 * rad + 1, (stem - 8) / Math.max(1, most - 1));
  // Two on opposite sides at nearly the same date stand off the line, each on its own side, where on the line one would lie on the other.
  sides.forEach((_, k) => {
    const d = k ? 1 : -1;
    for (const pile of outs[k]!) {
      const off = sides[1 - k]!.some((o) => pile.some((q) => Math.abs(q.at - o.at) < 2 * rad + 1)) ? rad + 1 : 0;
      pile.forEach((q, out) => {
        const hot = F.hot.has(q.e.k),
          layer = hot ? ("finding>groups" as const) : ("groups" as const),
          names = hot ? ("finding>marks" as const) : layer,
          cy = q.at,
          ly = q.y + row / 2,
          cx = mid + d * (off + out * pitch),
          x1 = mid + d * (rad + stem),
          xt = x1 + d * 5,
          end = pile.length - 1,
          ey = pile[end]!.at;
        P[shade(q.e)].push([cx, cy]);
        marks.push({ x: cx, y: cy, k: q.e.i, shade: shade(q.e) });
        s.room.dot(cx, cy);
        const from = mid + d * (off + end * pitch + rad + 1.5),
          turn = mid + d * Math.min(rad + stem - 3, Math.max(turnAt(most), off + end * pitch + rad + 2));
        s.line(
          hot ? "finding>groups" : "guides>groups",
          `M${r1(from)} ${r1(ey)}H${r1(turn)}L${r1(x1 - d * 3)} ${r1(ly)}H${r1(x1 + d * 1)}`,
          `gx-lead${hot ? "" : " gx-tick"}`,
        );
        const at = k ? ("start" as const) : ("end" as const),
          year: Line = { text: q.year, weight: hot ? "b" : "r", tick: true, ...(hot ? {} : { tone: "muted" as const }) };
        if (stack) {
          s.write(layer, [year], xt, q.y, at, { halo: true });
          s.write(names, q.lines, xt, q.y + row, at, { halo: true });
        } else {
          s.write(layer, [year], xt, q.y, at, { halo: true });
          s.write(names, q.lines, xt + d * yearW, q.y, at, { halo: true });
        }
      });
    }
  });
  s.marks("marks", "soft", P.soft, rad, { halo: true });
  s.marks("finding", "strong", P.strong, rad * 1.1, { halo: true });
  if (pair)
    [0, 1].forEach((k) => {
      const d = k ? 1 : -1,
        on = !F.gap && E.some((e) => e.side === k && F.hot.has(e.k)) && !E.some((e) => e.side !== k && F.hot.has(e.k)),
        lines = fitRows(s, `${sideName(g, k)}`, (k ? W - mid : mid) - 26, "b", s.phone ? 2 : 1);
      s.write(
        "groups>marks",
        lines.map((text) => ({ text, weight: on ? ("b" as const) : ("r" as const) })),
        mid + d * (rad + stem + 5),
        head - 12 - lines.length * row,
        k ? "start" : "end",
      );
    });
  told(s, g, E, F, { mid, y, big, W, pair });
  s.h = foot + rad + 6 + Math.max(0, ...sides.flat().map((q) => q.y + q.h - foot - rad));
  under(s, `The space between two ${nouns(g)} is the time between them.`, true);
  answers(
    s,
    events,
    g,
    marks,
    E.filter((e) => F.hot.has(e.k)).map((e) => e.i),
  );
}
const gapSaid = (g: Graph, F: NonNullable<Focus["gap"]>, E: Event1[]): [string, string] => {
  const far = F.b.k - F.a.k > 1,
    by = far ? "day" : clock(E),
    n = apart(F.a, F.b, by);
  if (far) return [`${number(n)} ${plural(by, n)}`, "between the two"];
  return [`${number(n)} ${plural(by, n)}`, `with no ${nouns(g, 1)}`];
};
/** The finding said on the side of the line where nothing stands: "none since 2004" under "less protection", "18 years with no Act". */
function told(s: Scene, g: Graph, E: Event1[], F: Focus, o: { mid: number; y: (t: number) => number; big: number; W: number; pair: boolean }): void {
  const say = (lines: Line[], cy: number, sides: number[]) => {
    const z = s.size(lines);
    for (const k of sides)
      for (const dy of [0, -14, 14, -30, 30]) {
        const x = o.mid + (k ? 1 : -1) * 24,
          b = { x: k ? x : x - z.w, y: cy + dy - z.h / 2, w: z.w, h: z.h };
        if (b.x >= 0 && b.x + b.w <= o.W && b.y > 0 && s.room.free(b, 4)) {
          s.write("finding", lines, x, b.y, k ? "start" : "end", { halo: true });
          return true;
        }
      }
    return false;
  };
  if (F.gap) {
    const [a, b] = gapSaid(g, F.gap, E),
      cy = (o.y(F.gap.a.t) + o.y(F.gap.b.t)) / 2;
    if (!say([{ text: a, size: o.big, weight: "f" }, { text: b }], cy, o.pair ? [1, 0] : [0, 1]))
      say([{ text: a, weight: "b" }], cy, o.pair ? [1, 0] : [0, 1]);
    return;
  }
  if (!o.pair) return;
  for (const q of F.spans) {
    const k = q.is[0]!.side;
    if (q.is.length < 2 || q.is.some((e) => e.side !== k)) continue;
    const cy = (o.y(q.is[0]!.t) + o.y(q.is.at(-1)!.t)) / 2;
    const all = E.filter((e) => e.t >= q.a && e.t <= q.b);
    if (all.length > q.is.length) continue;
    const when = saidOf(E),
      a = when(q.is[0]!),
      b = when(q.is.at(-1)!);
    say(
      [
        { text: "none", size: o.big, weight: "f" },
        { text: q.is.at(-1) === E.at(-1) ? `since ${a}` : q.is[0] === E[0] ? `up to ${b}` : `${a} to ${b}` },
      ],
      cy,
      [1 - k],
    );
  }
}
/** More than thirty: dots along a line from left to right, one sort over it and the other under, and those in the same place piled. */
function piled(s: Scene, g: Graph, E: Event1[]): void {
  const F = focus(g, E),
    z = s.tag,
    row = z * LEAD,
    pair = two(g),
    when = saidOf(E),
    l = 4,
    r = s.w - EDGE - 4,
    pad = (E.at(-1)!.t - E[0]!.t) * 0.015,
    x = scale(E[0]!.t - pad, E.at(-1)!.t + pad, l, r);
  let rad = s.phone ? 3.6 : 4.6;
  const bins = (R: number) => {
    const n = new Map<string, number>();
    return E.map((e) => {
      const b = Math.round(x(e.t) / (2 * R + 0.6)),
        up = !pair || e.side === 1,
        key = `${b}|${up}`,
        k = n.get(key) ?? 0;
      n.set(key, k + 1);
      return { e, x: Math.max(l + R, Math.min(r - R, b * (2 * R + 0.6))), k, up };
    });
  };
  const tallest = (R: number, up: boolean) =>
    Math.max(
      0,
      ...bins(R)
        .filter((q) => q.up === up)
        .map((q) => q.k + 1),
    );
  while (rad > 1.6 && Math.max(tallest(rad, true), tallest(rad, false)) * 2 * rad > 170) rad -= 0.3;
  const B = bins(rad),
    step = 2 * rad + 0.6,
    up = tallest(rad, true) * step,
    dn = pair ? tallest(rad, false) * step : 0,
    hotE = E.filter((e) => F.hot.has(e.k)),
    names = hotE.length <= 4 && !F.gap ? hotE : [],
    span = !names.length && !F.gap && F.spans.length === 1 && hotE.length > 2 ? F.spans[0]! : null,
    head = (names.length || F.gap || span ? 62 : 8) + (pair ? row : 0),
    y0 = head + up + 4,
    shade = (e: Event1): "soft" | "strong" => (F.hot.has(e.k) ? "strong" : "soft"),
    at = (q: (typeof B)[number]): [number, number] => [q.x, q.up ? y0 - rad - 1.5 - q.k * step : y0 + rad + 1.5 + q.k * step],
    marks: Mark[] = B.map((q) => {
      const [a, b] = at(q);
      s.room.dot(a, b);
      return { x: a, y: b, k: q.e.i, shade: shade(q.e) };
    });
  s.line("ground", `M${l} ${r1(y0)}H${r1(r)}`, "gx-axis");
  s.marks("marks", "soft", B.filter((q) => !F.hot.has(q.e.k)).map(at), rad * 0.92);
  s.marks("finding", "strong", B.filter((q) => F.hot.has(q.e.k)).map(at), rad * 0.98);
  let foot = y0 + dn + 6;
  if (pair) {
    const hot = (k: number) => hotE.some((e) => e.side === k);
    s.write("groups>marks", [{ text: sideName(g, 1), weight: hot(1) ? "b" : "r" }], 0, 0);
    s.write("groups>marks", [{ text: sideName(g, 0), weight: hot(0) ? "b" : "r" }], 0, foot + 2);
    foot += row + 4;
  }
  const eras = erasIn(E),
    T =
      E.at(-1)!.t - E[0]!.t < 6
        ? dateTicks((x.lo - 1970) * 365.2425, (x.hi - 1970) * 365.2425, s.phone ? 4 : 7, "month").map((t) => ({
            v: t.v / 365.2425 + 1970,
            text: t.text,
          }))
        : ticks(x.lo, x.hi, s.phone ? 4 : 7, true).map((t) => ({ v: t.v, text: yearOf(t.v === 0 ? 1 : t.v, eras) }));
  let reach = -99;
  for (const t of T) {
    const px = x(t.v),
      w = s.m(t.text, z - 1, "r");
    s.line("ground", `M${r1(px)} ${r1(foot + 4)}v5`, "gx-tick");
    const cx = Math.max(w / 2, Math.min(s.w - w / 2, px));
    if (cx - w / 2 > reach + 8) {
      s.write("ground", [{ text: t.text, size: z - 1, tone: "muted", tick: true }], cx, foot + 11, "middle");
      reach = cx + w / 2;
    }
  }
  foot += 11 + row;
  const box = { x: 0, y: pair ? row + 2 : 0, w: s.w - EDGE, h: y0 - 4 };
  if (F.gap) {
    const a = x(F.gap.a.t),
      b = x(F.gap.b.t),
      [n, t] = gapSaid(g, F.gap, E);
    s.line("finding>finding", `M${r1(a)} ${r1(y0)}H${r1(b)}`, "gx-run gx-s-strong");
    near(s, "finding", t, { x: (a + b) / 2, y: y0 - 6 }, box, { big: n, prefer: [0, -1] });
  }
  if (span) {
    const on = B.filter((q) => F.hot.has(q.e.k) && q.up),
      a = Math.min(...B.filter((q) => F.hot.has(q.e.k)).map((q) => q.x)),
      b = Math.max(...B.filter((q) => F.hot.has(q.e.k)).map((q) => q.x)),
      high = Math.max(0, ...on.map((q) => q.k + 1));
    near(s, "finding", `of ${number(E.length)} ${nouns(g)}`, { x: (a + b) / 2, y: y0 - high * step - 4 }, box, {
      big: number(hotE.length),
      prefer: [0, -1],
    });
  }
  for (const e of names) {
    const q = B.find((b) => b.e === e)!,
      [a, b] = at(q);
    near(s, "finding", `${short(e.what)}, ${when(e)}`, { x: a, y: b, r: rad }, box, { bold: true, prefer: [0, -1] });
  }
  s.h = foot + 4;
  answers(
    s,
    events,
    g,
    marks,
    hotE.map((e) => e.i),
  );
}

const ordinal = (g: Graph, R: Run[], k: number): string => `${nouns(g)} ${sideName(g, R[k]!.side)} in a row`;
export const events: Form = {
  id: "events",
  offers,
  fromFile(o, told, m) {
    const t = m.tables.find((q) => q.id === o.table),
      d = t && datedIn(t, m);
    return t && d ? build(d, t, told, m) : { miss: "no such table", ask: "Which table has the date of each event?" };
  },
  facts(g) {
    const E = eventsOf(g),
      when = saidOf(E),
      by = clock(E),
      many = nouns(g),
      out: Vouched[] = [],
      put = (key: string, value: number, says: string, o: Partial<Vouched> = {}) => out.push({ key, value, dp: 0, says, ...o }),
      R = two(g) ? runs(E) : [];
    if (!E.length) return [{ key: "all", value: 0, dp: 0, says: `${many} in all` }];
    put("all", E.length, `${many} in all`);
    if (two(g))
      [1, 0].forEach((k) =>
        put(`side:${k}`, E.filter((e) => e.side === k).length, `${many} ${sideName(g, k)} ${g.col("side")!.levels![k]}`, {
          of: E.length,
          whole: "all",
        }),
      );
    [...R.keys()].reverse().forEach((k) => {
      const q = R[k]!;
      if (q.is.length > 1) {
        put(`run:${k}`, q.is.length, `${ordinal(g, R, k)}, all from ${when(q.is[0]!)} to ${when(q.is.at(-1)!)} since`, { of: q.is.length });
        put(
          `runyears:${k}`,
          apart(q.is[0]!, q.is.at(-1)!, by),
          `${plural(by, 2)} ${sideName(g, q.side)} direction from ${when(q.is[0]!)} to ${when(q.is.at(-1)!)}`,
        );
      }
    });
    E.slice(1)
      .map((b, k) => ({ k, a: E[k]!, b, n: apart(E[k]!, b, by) }))
      .sort((a, b) => b.n - a.n)
      .slice(0, 24)
      .forEach((q, j) =>
        put(`gap:${q.k}`, q.n, `${plural(by, 2)} gap between ${q.a.name} and ${q.b.name} without no passed later apart ${j ? "" : "longest"}`),
      );
    // The days between two that the title speaks of, each by a word that no other has: "617 days after the bridge closed" is no count from the flood two days before. Only an exact day has a count of them.
    const named = new Set([...set<string[]>(g, "hot", []), ...(g.r.strongs ?? [])]),
      words = (s: string) => (s.toLowerCase().match(/\p{L}{4,}/gu) ?? []).map((w) => w.slice(0, 4)),
      spoken = words(titleOf(g)),
      told = (e: Event1) =>
        named.has(e.name) || words(e.name).some((w) => spoken.includes(w) && E.every((o) => o === e || !words(o.name).includes(w)));
    E.forEach((a, j) =>
      E.slice(j + 1).forEach((b) => {
        if (a.grain !== "day" || b.grain !== "day" || (b.k === j + 1 && by === "day") || !(told(a) && told(b))) return;
        put(`days:${j}:${b.k}`, dayOf(b.t) - dayOf(a.t), `days from ${a.name} to ${b.name} later after passed`, {
          name: `${a.name} to ${b.name}, days`,
        });
      }),
    );
    put("span", apart(E[0]!, E.at(-1)!, by), `${plural(by, 2)} from first to last in all`);
    const seen = new Set<number>();
    for (const e of E) {
      const y = Math.floor(e.t + 1e-6);
      put(`when:${e.name}`, y > 0 ? y : 1 - y, `${e.name} year`);
      if (seen.has(y)) continue;
      seen.add(y);
      const n = E.filter((q) => q.t >= y).length;
      if (n < E.length && n > 1) put(`since:${y}`, n, `${many} since from ${y}`, { of: E.length, whole: "all" });
      const b = E.filter((q) => q.t < y).length;
      if (b > 1) put(`before:${y}`, b, `${many} before ${y}`, { of: E.length, whole: "all" });
    }
    // A year the title counts from or up to needn't be one of the file's.
    for (const y of set<string[]>(g, "years", [])) put(`mark:${y}`, Number(y), `year ${y}`);
    return out;
  },
  draw,
  key(g) {
    const E = eventsOf(g),
      F = focus(g, E),
      when = saidOf(E),
      hot = E.filter((e) => F.hot.has(e.k)),
      a = hot[0],
      b = hot.at(-1);
    if (F.gap) return [{ name: `${when(F.gap.a)} to ${when(F.gap.b)}`, shade: "strong" }];
    return [
      ...(!a || hot.length === E.length
        ? []
        : hot.length < 3
          ? hot.slice(0, two(g) ? 1 : 2).map((e) => ({ shade: "strong" as const, name: e.what, text: when(e) }))
          : [{ shade: "strong" as const, name: when(a) === when(b!) ? when(a) : `${when(a)} to ${when(b!)}` }]),
      ...(two(g) ? [{ name: "", text: `Above the line: ${low(sideName(g, 1))}. Below: ${low(sideName(g, 0))}.` }] : []),
    ];
  },
  tile(s, g) {
    const E = eventsOf(g),
      F = focus(g, E),
      // Its first and last dates stand under it where it may have words.
      ends = s.words && E.length > 1 ? saidOf(E) : null,
      H = (s.tall ?? s.w * 0.75) - (ends ? s.tag * LEAD : 0),
      pair = two(g),
      n = E.length,
      rad = Math.max(1.8, Math.min(6.5, s.w / (n > 40 ? 90 : 46))),
      l = rad + 8,
      x = scale(E[0]?.t ?? 0, E.at(-1)?.t ?? 1, l, s.w - l),
      mid = pair ? H / 2 : H * 0.62,
      arm = pair ? H * 0.2 : H * 0.26,
      marks: Mark[] = [],
      P: Record<"soft" | "strong", [number, number][]> = { soft: [], strong: [] };
    s.h = H;
    s.line("ground", `M${r1(l - rad)} ${r1(mid)}H${r1(s.w - l + rad)}`, "gx-axis");
    if (ends) {
      s.write("ground", [{ text: ends(E[0]!), tone: "muted", tick: true }], 0, H, "start");
      s.write("ground", [{ text: ends(E.at(-1)!), tone: "muted", tick: true }], s.w - EDGE, H, "end");
    }
    // Many of them pile on the line, as they do in the large drawing.
    if (n > NAMED) {
      let R = Math.min(5, s.w / 70),
        pile = new Map<string, number>();
      const cell = (e: Event1) => `${Math.round(x(e.t) / (2 * R + 0.5))}|${!pair || e.side === 1}`;
      for (; R > 1.3; R -= 0.2) {
        pile = new Map();
        for (const e of E) pile.set(cell(e), (pile.get(cell(e)) ?? 0) + 1);
        if (Math.max(...pile.values()) * (2 * R + 0.5) < (pair ? H * 0.42 : H * 0.55)) break;
      }
      pile = new Map();
      for (const e of E) {
        const c = cell(e),
          k = pile.get(c) ?? 0,
          up = !pair || e.side === 1,
          step = 2 * R + 0.5,
          px = Math.max(R, Math.min(s.w - R, Number(c.split("|")[0]) * step)),
          py = mid + (up ? -1 : 1) * (R + 1.5 + k * step),
          hot = F.hot.has(e.k);
        pile.set(c, k + 1);
        P[hot ? "strong" : "soft"].push([px, py]);
        marks.push({ x: px, y: py, k: e.i, shade: hot ? "strong" : "soft" });
      }
      if (F.gap) s.line("finding>finding", `M${r1(x(F.gap.a.t))} ${r1(mid)}H${r1(x(F.gap.b.t))}`, "gx-run gx-s-strong");
      s.marks("marks", "soft", P.soft, R * 0.92);
      s.marks("finding", "strong", P.strong, R);
      answers(
        s,
        events,
        g,
        marks,
        E.filter((e) => F.hot.has(e.k)).map((e) => e.i),
      );
      return;
    }
    let a = "",
      b = "";
    const last: [number, number][] = [
      [-99, 0],
      [-99, 0],
    ];
    for (const e of E) {
      const up = !pair || e.side === 1,
        px = x(e.t),
        q = last[up ? 1 : 0]!;
      q[1] = px - q[0] < 2 * rad + 1 ? q[1] + 1 : 0;
      if (!q[1]) q[0] = px;
      const py = mid + (up ? -1 : 1) * Math.min(H * 0.44, arm + q[1] * (2 * rad + 1)),
        hot = F.hot.has(e.k),
        d = `M${r1(px)} ${r1(mid)}V${r1(py)}`;
      if (hot) a += d;
      else b += d;
      P[hot ? "strong" : "soft"].push([px, py]);
      marks.push({ x: px, y: py, k: e.i, shade: hot ? "strong" : "soft" });
    }
    if (b) s.line("marks", b, "gx-hair gx-s-soft");
    if (a) s.line("finding", a, "gx-hair gx-s-strong");
    if (F.gap) s.line("finding>finding", `M${r1(x(F.gap.a.t))} ${r1(mid)}H${r1(x(F.gap.b.t))}`, "gx-run gx-s-strong");
    s.marks("marks", "soft", P.soft, rad);
    s.marks("finding", "strong", P.strong, rad * 1.1);
    answers(
      s,
      events,
      g,
      marks,
      E.filter((e) => F.hot.has(e.k)).map((e) => e.i),
    );
  },
  count(g) {
    const E = eventsOf(g),
      n = `${number(E.length)} ${nouns(g, E.length)}`;
    return E.length > NAMED
      ? `${n}, one dot each, where ${E.length > 1 ? "they fell" : "it fell"} in time.`
      : `${n}, spaced by the time between them.`;
  },
  speak(g) {
    const E = eventsOf(g),
      F = focus(g, E),
      when = saidOf(E),
      hot = E.filter((e) => F.hot.has(e.k)),
      L = (hot.length ? hot : E).slice(0, 8),
      one = (e: Event1) => `${e.what}, ${when(e)}${two(g) ? `, ${sideName(g, e.side)}` : ""}`;
    return `${F.gap ? `${gapSaid(g, F.gap, E).join(" ")}. ` : ""}${F.spans.length === 1 && hot.length > 2 ? `${number(hot.length)} of ${number(E.length)} ${nouns(g)}, ${when(hot[0]!)} to ${when(hot.at(-1)!)}. ` : ""}${L.map(one).join("; ")}${E.length > L.length ? `; and ${E.length - L.length} more, from ${when(E[0]!)} to ${when(E.at(-1)!)}` : ""}.`;
  },
  table(g) {
    const E = eventsOf(g),
      when = saidOf(E);
    return {
      heads: ["Date", cap(nouns(g, 1)), ...(two(g) ? [g.name("side")] : [])],
      rows: E.length ? E.map((e) => [when(e), e.what, ...(two(g) ? [cap(sideName(g, e.side))] : [])]) : [["", "", ...(two(g) ? [""] : [])]],
    };
  },
  press(g, k) {
    const E = eventsOf(g),
      e = E.find((q) => q.i === k)!,
      F = focus(g, E),
      shade: Shade = F.hot.has(e.k) ? "strong" : "soft",
      by = clock(E),
      last = E[e.k - 1],
      n = last ? apart(last, e, by) : 0;
    const x = ["x1", "x2", "x3"].flatMap((c) => {
      const col = g.col(c);
      if (!col || col.v?.[k] === null || col.v?.[k] === undefined) return [];
      const t = cell(col, k, g.name(c));
      return [{ text: col.levels ? t : `${g.name(c)} ${t}` }];
    });
    return {
      title: e.what,
      rows: [
        { shade, text: `${saidOf(E)(e)}${two(g) ? `, ${sideName(g, e.side)}` : ""}` },
        ...x,
        ...(last ? [{ text: n ? `${number(n)} ${plural(by, n)} after the one before` : `The same ${by} as the one before` }] : []),
      ].slice(0, 6),
    };
  },
  own(g) {
    const E = eventsOf(g),
      said = saidOf(E),
      when = (e: Event1): string => said(e.grain === "day" ? { ...e, grain: "month" } : e),
      many = nouns(g);
    if (E.length < 2) return `Too few ${many} to place in time`;
    if (two(g)) {
      const q = runs(E).at(-1)!,
        side = low(sideName(g, q.side));
      if (q.is.length > 2)
        return `All ${wordOf(q.is.length)} ${many} since ${when(q.is[0]!)} were for ${side}`.replace(/ were for (more|less|not|no)\b/, " meant $1");
      const n = E.filter((e) => e.side === 1).length;
      return `${number(n)} of ${number(E.length)} ${many} meant ${low(sideName(g, 1))}`;
    }
    const by = clock(E),
      gap = E.slice(1).map((b, k) => apart(E[k]!, b, by)),
      top = Math.max(...gap),
      k = gap.indexOf(top),
      sum = apart(E[0]!, E.at(-1)!, by);
    return top > (sum / E.length) * 1.8 && top > 1
      ? `${number(top)} ${plural(by, top)} went by with no ${nouns(g, 1)} after ${when(E[k]!)}`
      : `${number(E.length)} ${many} in ${number(sum)} ${plural(by, sum)}`;
  },
  means(g, a) {
    const E = eventsOf(g),
      t = a.title ?? titleOf(g),
      F = focus(g, E),
      when = saidOf(E),
      out: Fault[] = [];
    if (E.length < 3) return [{ rule: "M7", what: "fewer than three dated events", ask: "What happened, and when?" }];
    if (!two(g)) return out;
    const all = /\b(?:every|all|both|each|only|always|none|no|never)\b/i.test(t),
      no = /\b(?:no|none|never)\b/i.test(t),
      side = sideIn(g, t);
    if (all && F.spans.length === 1 && !/\b(?:all but|almost all|nearly all|not all|not every)\b/i.test(t)) {
      const is = F.spans[0]!.is,
        odd = is.filter((e) => e.side !== (side >= 0 ? (no ? 1 - side : side) : is.at(-1)!.side));
      if (side >= 0 && odd.length)
        return [
          {
            rule: "M11",
            what: `the title is about every ${nouns(g, 1)} in those years, and ${odd[0]!.what} of ${when(odd[0]!)} was ${low(sideName(g, odd[0]!.side))}`,
          },
        ];
    }
    // "7 of 9 rulings went for the worker", where six did, and "four in a row", where the last run is of six.
    const count = (w: string): number =>
        Number(w) || ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"].indexOf(w.toLowerCase()),
      scope = F.spans.length === 1 ? E.filter((e) => e.t >= F.spans[0]!.a && e.t <= F.spans[0]!.b) : E,
      of =
        /\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten) (?:out )?of (?:the |all |our )*(\d+|two|three|four|five|six|seven|eight|nine|ten)\b/i.exec(
          t,
        );
    if (side >= 0 && of && count(of[2]!) === scope.length) {
      const n = scope.filter((e) => e.side === side).length;
      if (n !== count(of[1]!))
        return [
          { rule: "M4", what: `${number(n)} of ${number(scope.length)} ${nouns(g)} were ${low(sideName(g, side))}, and the title says ${of[1]}` },
        ];
    }
    const row = /\b(\d+|two|three|four|five|six|seven|eight|nine|ten)\b[^.]*?\b(?:in a row|running|in succession)\b/i.exec(t);
    if (row && !runs(E).some((q) => q.is.length >= count(row[1]!) && (side < 0 || q.side === side)))
      return [{ rule: "M4", what: `no ${row[1]} ${nouns(g)} in a row went the same way` }];
    return out;
  },
};
