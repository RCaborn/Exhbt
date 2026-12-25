import { cuts } from "../../draw/place";
import { tickSize } from "../../draw/plane";
import { answers, cap, dots, finish, footAxis, groups, list, low, made, namesIn, number, scale, titleOf, under } from "../kit";
import {
  count,
  footSteps,
  isDark,
  nouns,
  nounsOf,
  ORD,
  ran,
  runsOf,
  stepsOf,
  stepText,
  wideOf,
  widesOf,
  wrongWay,
  type Kin,
  type P,
  type Run,
  type Wide,
} from "./shared";
import type { Form, Graph, Material, Scene, Table, Vouched } from "../types";

/** Where each thing finished at every step, first at the top: a league over its seasons, songs in a chart, brands by sales. A place is the file's own, or worked out from its points the way the write-up says. */

/** The one step between two that aren't next to each other, written as they are: "2020\u201321" between "2019\u201320" and "2021\u201322". */
function skipped(a: string, b: string): string {
  const [p, q] = [a, b].map((t) => /^(\d{4})(?:([\u2013/-])(\d{2}|\d{4}))?$/.exec(t.trim()));
  if (!p || !q || Number(q[1]) - Number(p[1]) !== 2 || !!p[2] !== !!q[2]) return "";
  const y = Number(p[1]) + 1;
  return p[2] ? `${y}${p[2]}${String(y + 1).slice(-p[3]!.length)}` : String(y);
}
const PLACED = /\b(?:finish\w*|places?|position|rank(?:ed|ing|s)?|came|table|league|chart|division)\b/i;
/** Ranks from the values at one step, the most first. Equal ones are split by `tie`, and stay equal where that says nothing. */
function ranks(v: readonly (number | null)[], tie?: readonly (number | null)[]): (number | null)[] {
  const over = (a: number, b: number) => v[a]! > v[b]! || (v[a] === v[b] && !!tie && (tie[a] ?? -Infinity) > (tie[b] ?? -Infinity));
  return v.map((q, i) => (q === null ? null : 1 + v.filter((o, j) => o !== null && j !== i && over(j, i)).length));
}
type Places = { w: Wide; at: (number | null)[][]; points?: Wide; tied?: string };
/** Whether numbers are places already: at every step 1 to however many there are, each once or nearly. */
function isPlaces(w: Wide): boolean {
  return (
    w.dp === 0 &&
    w.steps.every((_, j) => {
      const v = w.Y.map((r) => r[j]!).filter((q) => q !== null && q !== undefined);
      return v.length >= 3 && Math.min(...v) === 1 && Math.max(...v) <= v.length + 1 && new Set(v).size >= v.length * 0.8;
    })
  );
}
/** The places the write-up gives by name, "Red finished 9th in 1998-99 and 1st in 2004-05": how many of them these are, and how many they aren't. */
function agrees(w: Wide, at: (number | null)[][], m: Material): [number, number] {
  let yes = 0,
    no = 0,
    who: string[] = [];
  const names = w.whos;
  for (const q of m.sentences) {
    const here = names.filter((n) => q.text.toLowerCase().includes(n.toLowerCase()));
    // "It finished 9th" speaks of the one thing named just before.
    if (here.length) who = here;
    const ords = [...q.text.matchAll(/\b(\d{1,2})(?:st|nd|rd|th)\b(?!\s(?:century|of (?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)))/gi)].map(
      (x) => Number(x[1]),
    );
    if (who.length !== 1 || !ords.length) continue;
    const mine = at[names.indexOf(who[0]!)]!;
    for (const o of ords) mine.includes(o) ? yes++ : no++;
  }
  return [yes, no];
}
const NAMED = /\b(?:places?|placings?|positions?|ranks?|rankings?|standings?|finish\w*|chart)\b/i;
/** Whether 1 to 6 are places with the first the best: a heading, the file or the write-up says so. A lane, a shelf or a mark out of six is numbered 1 to 6 as well. */
function firstIsBest(w: Wide, t: Table, m: Material): boolean {
  const n = Math.max(...w.Y.flat().filter((v): v is number => v !== null)),
    top = "(?:best|most|top|highest|favourite|first choice|winner|strongest|fastest|greatest)",
    low1 = "(?:worst|least|bottom|lowest|last|weakest|slowest|smallest)",
    num = (v: number) => `(?<![\\d.])${v}(?!\\d|\\.\\d|st|nd|rd|th|%)`,
    // "Ranked from 1, the least important, to 6, the most important."
    is = "(?:\\s?[,(=:]|\\s(?:is|was|being|meant|means|meaning|for|as)\\b)\\s?(?:the\\s|for\\s|being\\s)?",
    upside = new RegExp(`${num(1)}${is}${low1}\\b|${num(n)}${is}${top}\\b`, "i");
  if (m.sentences.some((q) => upside.test(q.text))) return false;
  let yes = 0,
    no = 0;
  // Each "5th" belongs to the name last said before it: "Rose came 5th in May and Ivy was 1st".
  for (const q of m.sentences)
    for (const h of q.text.matchAll(/\b(\d{1,2})(?:st|nd|rd|th)\b(?!\s(?:century|of|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec))/gi)) {
      const said = q.text.slice(0, h.index).toLowerCase(),
        who = w.whos.map((x, k) => ({ k, i: said.lastIndexOf(x.toLowerCase()) })).sort((a, b) => b.i - a.i)[0]!;
      if (who.i >= 0) w.Y[who.k]!.includes(Number(h[1])) ? yes++ : no++;
    }
  if (yes + no > 0) return yes > 0 && yes >= 3 * no;
  return [w.y?.name, t.from.part, t.from.file, t.caption, ...(t.over ?? [])].some((q) => !!q && NAMED.test(q.replace(/[_.-]+/g, " ")));
}
function placesOf(t: Table, m: Material): Places | null {
  for (const w of widesOf(t)) {
    const q = placesIn(w, t, m);
    if (q) return q;
  }
  return null;
}
function placesIn(w: Wide, t: Table, m: Material): Places | null {
  if (w.steps.length < 4 || w.whos.length < 3 || w.whos.length > 24 || t.from.kind === "doc-table") return null;
  if (!m.sentences.some((q) => PLACED.test(q.text))) return null;
  if (isPlaces(w)) return firstIsBest(w, t, m) ? { w, at: w.Y } : null;
  // Worked out from points only where the write-up says they were, and where they come out as it says.
  const how = m.sentences.find((q) => /\b(?:rank\w*|placed|order(?:ed)?|position\w*)\b/i.test(q.text) && /\b(?:by|using|from|on)\b/i.test(q.text));
  if (!how) return null;
  // Points and wins are two tables of one shape. The one the sentence names first is what they were ranked by.
  const said = (q: Table) => {
      const i = q.from.part ? how.text.toLowerCase().indexOf(q.from.part.toLowerCase()) : -1;
      return i < 0 ? Infinity : i;
    },
    mine = said(t);
  if (m.tables.some((q) => q.id !== t.id && !q.made && said(q) < mine && wideOf(q)?.whos.join() === w.whos.join())) return null;
  const splits = m.sentences.some((q) => /\b(?:level|tied?|equal|same)\b/i.test(q.text)),
    other = splits
      ? m.tables
          .filter((q) => q.id !== t.id && !q.made)
          .map((q) => ({ q, o: wideOf(q) }))
          .find(({ q, o }) => {
            const part = q.from.part?.toLowerCase() ?? "";
            return (
              !!o &&
              o.whos.join() === w.whos.join() &&
              o.steps.length === w.steps.length &&
              part.length > 3 &&
              m.sentences.some((s) => s.text.toLowerCase().includes(part))
            );
          })
      : undefined,
    at = w.whos.map((): (number | null)[] => []);
  w.steps.forEach((_, j) =>
    ranks(
      w.Y.map((r) => r[j]!),
      other?.o?.Y.map((r) => r[j]!),
    ).forEach((p, k) => at[k]!.push(p)),
  );
  const [yes, no] = agrees(w, at, m);
  return yes >= 2 && yes >= 3 * no ? { w, at, points: w, ...(other ? { tied: low(other.q.from.part!) } : {}) } : null;
}

/* ---------------- asking the graph ---------------- */

const steps = (g: Graph): number[] => [...new Set(g.val("x").filter((v): v is number => v !== null))].sort((a, b) => a - b);
const first = (r: Run) => r.pts[0]!,
  last = (r: Run) => r.pts.at(-1)!,
  whole = (g: Graph, r: Run) => first(r).x === steps(g)[0] && last(r).x === steps(g).at(-1);
/** The one that moved furthest from the first step to the last, among those there all the way through. */
const most = (g: Graph): Run | undefined =>
  runsOf(g)
    .filter((r) => r.pts.length > 1)
    .sort((a, b) => Number(whole(g, b)) - Number(whole(g, a)) || Math.abs(last(b).y - first(b).y) - Math.abs(last(a).y - first(a).y))[0];
const avg = (p: Run["pts"]) => p.reduce((n, q) => n + q.y, 0) / (p.length || 1);

export const standings: Kin = {
  offers(t, m) {
    const q = placesOf(t, m);
    if (!q) return [];
    const who = low(q.w.who || "one");
    return [
      {
        form: "family",
        table: t.id,
        parts: {},
        set: { kind: "standings" },
        says: `where each ${/^[a-z ]+$/.test(who) ? who : "one"} finished, ${q.w.steps[0]!.text} to ${q.w.steps.at(-1)!.text}, a line each`,
      },
    ];
  },
  made(f, _o, told, m) {
    const t = m.tables.find((q) => q.id === _o.table)!,
      q = placesOf(t, m);
    if (!q) return { miss: "no places to draw" };
    const cells = q.w.whos.flatMap((n, k) => q.at[k]!.flatMap((p, j) => (p === null ? [] : [{ n, j, p, v: q.points ? q.points.Y[k]![j]! : null }]))),
      [one, many] = nounsOf(told, q.w.who),
      pts = q.points ? low(t.from.part || "points") : "";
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
              q.w.whos,
            ),
            groups(
              "when",
              cells.map((c) => q.w.steps[c.j]!.text),
              q.w.steps.map((s) => s.text),
            ),
            made(
              "x",
              cells.map((c) => c.j),
            ),
            made(
              "y",
              cells.map((c) => c.p),
            ),
            ...(q.points
              ? [
                  made(
                    "points",
                    cells.map((c) => c.v),
                    q.w.dp,
                  ),
                ]
              : []),
          ],
        },
        names: {
          name: cap(one),
          x: "Season or step",
          y: "Finishing place",
          when: cap(q.w.step || (/[-/\u2013]/.test(q.w.steps[0]!.text) ? "season" : "step")),
          row: one,
          rows: many,
          ...(pts ? { points: cap(pts) } : {}),
        },
        set: { kind: "standings" },
        y: ["y"],
        notes: q.points ? [`Each place is worked out from the ${pts}${q.tied ? `, and from the ${q.tied} where two were level` : ""}.`] : [],
      },
      told,
      m.wrote ?? m.text,
    );
  },
  facts(g) {
    const R = runsOf(g),
      S = steps(g),
      half = Math.floor(S.length / 2),
      out: Vouched[] = [],
      put = (key: string, value: number, says: string, dp = 0) => out.push({ key, value, dp, says }),
      order = [...R].sort((a, b) => Number(isDark(g, b.name)) - Number(isDark(g, a.name)));
    for (const r of order) {
      put(`first:${r.name}`, first(r).y, `${r.name} finished place started from in ${stepText(g, first(r).x)}`);
      put(`last:${r.name}`, last(r).y, `${r.name} finished place ended to in ${stepText(g, last(r).x)}`);
    }
    for (const r of order) {
      const a = r.pts.filter((p) => S.indexOf(p.x) < half),
        b = r.pts.filter((p) => S.indexOf(p.x) >= S.length - half);
      if (a.length && b.length) {
        put(`early:${r.name}`, avg(a), `${r.name} average finishing place in the first ${half}`, 1);
        put(`late:${r.name}`, avg(b), `${r.name} average finishing place in the last ${half}`, 1);
      }
      put(`top:${r.name}`, r.pts.filter((p) => p.y === 1).length, `${r.name} times came first won the title`);
      put(`up:${r.name}`, Math.abs(first(r).y - last(r).y), `${r.name} places moved climbed fell rose by`);
    }
    put("winners", new Set(R.filter((r) => r.pts.some((p) => p.y === 1)).map((r) => r.name)).size, "different ones came first won the title");
    put("steps", S.length, `${low(g.name("when"))}s seasons years in all`);
    put("n", R.length, `${nouns(g)[1]} in all`);
    for (const r of order) for (const p of r.pts) put(`at:${r.name}:${stepText(g, p.x)}`, p.y, `${r.name} place in ${stepText(g, p.x)}`);
    return out;
  },
  draw(f, s, g) {
    const R = runsOf(g),
      S = steps(g),
      z = s.tag,
      n = Math.max(...R.flatMap((r) => r.pts.map((p) => p.y)), 1),
      pitch = Math.min(s.phone ? 30 : 36, (s.phone ? 420 : 460) / n),
      // Two that came level at the end share a row, and both are named on it.
      ends = [...new Set(R.filter((r) => last(r).x === S.at(-1)).map((r) => last(r).y))].map((p) => ({
        p,
        on: R.filter((r) => last(r).x === S.at(-1) && last(r).y === p).sort((a, b) => Number(isDark(g, b.name)) - Number(isDark(g, a.name))),
      })),
      nameW = Math.max(...ends.map((e) => s.m(e.on.map((r) => r.name).join(", "), z, "b")), 20),
      ordW = Math.max(...R.map((r) => s.m(ORD(first(r).y), z, "b"))),
      left = ordW + 16,
      right = s.w - nameW - 18,
      top = z * 1.24 + 14,
      foot = top + pitch * (n - 1) + 14,
      x = scale(S[0]!, S.at(-1)! === S[0] ? S[0]! + 1 : S.at(-1)!, left + 4, right),
      y = (p: number) => top + (p - 1) * pitch;
    // Every place has its own row, and the row's number at the start is the place itself.
    for (let p = 1; p <= n; p++) {
      const dark = R.some((r) => first(r).x === S[0] && first(r).y === p && isDark(g, r.name));
      s.write(
        dark ? "finding" : "ground",
        [{ text: ORD(p), ...(dark ? { weight: "b" as const } : { tone: "muted" as const, tick: true }) }],
        left - 10,
        y(p) - z * 0.62,
        "end",
      );
    }
    // Where some are dark the rest are grey, and the second dark one is black, so that the two can be told apart where they cross.
    const named = R.filter((r) => isDark(g, r.name)).sort((a, b) => titleOf(g).indexOf(a.name) - titleOf(g).indexOf(b.name)),
      rest = named.length ? ("quiet" as const) : ("soft" as const);
    const line = (r: Run, dark: boolean) => {
      let run: P[] = [];
      const put = () => {
        if (run.length > 1) ran(s, dark ? "finding" : "marks", dark ? (r === named[1] ? "ink" : "strong") : rest, run, dark ? 2.8 : 1.4);
        run = [];
      };
      r.pts.forEach((p, i) => {
        // A line stops where the thing wasn't there, and starts again when it is back.
        if (i && S.indexOf(p.x) !== S.indexOf(r.pts[i - 1]!.x) + 1) put();
        run.push([x(p.x), y(p.y)]);
      });
      put();
      dots(
        s,
        dark ? "finding" : "marks",
        dark ? "strong" : rest,
        r.pts.map((p): P => [x(p.x), y(p.y)]),
        dark ? (s.phone ? 4.2 : 5) : s.phone ? 2.4 : 2.8,
      );
    };
    for (const r of R) if (!isDark(g, r.name)) line(r, false);
    for (const r of R) if (isDark(g, r.name)) line(r, true);
    for (const { p, on } of ends) {
      let px = right + 12;
      on.forEach((r, i) => {
        const dark = isDark(g, r.name),
          text = `${r.name}${i < on.length - 1 ? "," : ""}`;
        s.write(
          dark ? "finding" : "groups",
          [{ text, row: true, ...(dark ? { weight: "b" as const } : { tone: "muted" as const }) }],
          px,
          y(p) - z * 0.62,
        );
        px += s.m(`${text} `, z, dark ? "b" : "r");
      });
    }
    // A name may lie over the thin grey lines, which it stops short in its own halo, but never over a dot, a dark line or other words.
    const rows = R.flatMap((r) => r.pts.map((p) => ({ x: x(p.x), y: y(p.y) }))),
      heavy = R.filter((r) => isDark(g, r.name)).flatMap((r) =>
        r.pts.slice(1).map((p, i) => [x(r.pts[i]!.x), y(r.pts[i]!.y), x(p.x), y(p.y)] as const),
      ),
      clear = (b: { x: number; y: number; w: number; h: number }) =>
        b.x + b.w < right - 6 &&
        b.y + b.h < foot + 4 &&
        !rows.some((d) => d.x > b.x - 5 && d.x < b.x + b.w + 5 && d.y > b.y - 4 && d.y < b.y + b.h + 4) &&
        !heavy.some((l) => cuts(...l, { x: b.x - 2, y: b.y - 1, w: b.w + 4, h: b.h + 2 })) &&
        !s.room.held.some((h) => h.kind === "label" && h.x < b.x + b.w + 6 && b.x < h.x + h.w + 6 && h.y < b.y + b.h && b.y < h.y + h.h);
    // The dark ones are named where they start as well, so that nobody has to follow a line back to its name.
    for (const r of R)
      if (isDark(g, r.name) && r.pts.length > 2) {
        const [px, py] = [x(first(r).x), y(first(r).y)],
          h = z * 1.24,
          w = s.m(r.name, z, "b"),
          mid = (pitch - h) / 2,
          spot = [py + mid, py - h - mid].flatMap((t) => [-2, 6, 14, 24].map((d) => ({ x: px + d, y: t, w, h }))).find(clear);
        if (spot) s.write("finding", [{ text: r.name, weight: "b", row: true }], spot.x, spot.y, "start", { halo: true });
      }
    // One that left before the end is named where its line stops.
    for (const r of R)
      if (last(r).x !== S.at(-1)) {
        const [px, py] = [x(last(r).x), y(last(r).y)],
          w = s.m(r.name, z, "r"),
          h = z * 1.24,
          spot = [
            { x: px + 10, y: py - h / 2 },
            { x: px - w / 2, y: py + (pitch - h) / 2 },
            { x: px + 4, y: py + (pitch - h) / 2 },
            { x: px - w / 2, y: py - (pitch + h) / 2 },
          ]
            .map((b) => ({ ...b, w, h }))
            .find(clear);
        if (spot) {
          s.write("groups", [{ text: r.name, row: true, tone: "muted" }], spot.x, spot.y, "start", { halo: true });
          under(s, `${r.name}\u2019s line stops after ${stepText(g, last(r).x)}.`, true);
        } else under(s, `${r.name}\u2019s line stops after ${stepText(g, last(r).x)}.`);
      }
    // One that was away for a while has a break in its line, which nobody should have to guess at.
    const away = R.flatMap((r) => {
      const no = S.filter((v) => v > first(r).x && v < last(r).x && !r.pts.some((p) => p.x === v)).map((v) => stepText(g, v));
      return no.length ? [{ r, no }] : [];
    });
    if (away.length && away.length < 3 && away.every((q) => q.no.length < 4))
      for (const q of away) under(s, `${q.r.name} has no place in ${list(q.no)}.`);
    else if (away.length) under(s, "A line breaks where there is no place to draw.");
    // A season nobody played is a step the table hasn't got: the lines run past it, and the words say so.
    const V = stepsOf(S.map((v) => stepText(g, v).replace(/\u2013/g, "-"))),
      by = V && V.length > 2 ? Math.min(...V.slice(1).map((q, i) => q.v - V[i]!.v)) : 0;
    V?.forEach((q, i) => {
      if (!i || q.v - V[i - 1]!.v <= by) return;
      const [p, n] = [stepText(g, S[i - 1]!), stepText(g, S[i]!)],
        lone = by === 1 && q.v - V[i - 1]!.v === 2 ? skipped(p, n) : "";
      under(s, lone ? `No ${lone} ${low(g.name("when"))}.` : `No ${low(g.name("when"))} between ${p} and ${n}.`);
    });
    s.h = footAxis(s, x, footSteps(g, s, S, right - left, tickSize(s)), foot, left, right, "");
    const all = R.flatMap((r) =>
      r.pts.map((p) => ({ x: x(p.x), y: y(p.y), k: p.i, shade: isDark(g, r.name) ? ("strong" as const) : ("soft" as const) })),
    );
    answers(
      s,
      f,
      g,
      all,
      R.filter((r) => isDark(g, r.name)).flatMap((r) => r.pts.map((p) => p.i)),
    );
  },
  tile(s, g) {
    const R = runsOf(g),
      S = steps(g),
      n = Math.max(...R.flatMap((r) => r.pts.map((p) => p.y)), 1),
      x = scale(S[0]!, S.at(-1)!, 8, s.w - 8),
      y = scale(1, n, 8, (s.tall ?? 180) - 8);
    const named = R.filter((r) => isDark(g, r.name)).sort((a, b) => titleOf(g).indexOf(a.name) - titleOf(g).indexOf(b.name));
    s.h = s.tall ?? 180;
    for (const d of [false, true])
      for (const r of R.filter((q) => isDark(g, q.name) === d)) {
        const p = r.pts.map((q): P => [x(q.x), y(q.y)]);
        ran(s, d ? "finding" : "marks", d ? (r === named[1] ? "ink" : "strong") : named.length ? "quiet" : "soft", p, d ? 3.4 : 1.3);
        if (d) dots(s, "finding", "strong", [p[0]!, p.at(-1)!], 5);
      }
    return [x, y];
  },
  count(g, short) {
    const R = runsOf(g),
      [one, many] = nouns(g),
      by = low(g.name("when"));
    return short
      ? `${count(R.length, one, many)}, a line each. First is at the top.`
      : `${count(R.length, one, many)}, a line each, by where they finished in each of ${count(steps(g).length, by)}. First is at the top.`;
  },
  speak(g) {
    const R = runsOf(g),
      say = R.filter((r) => isDark(g, r.name)),
      on = say.length ? say : [most(g)!].filter(Boolean);
    return `${count(R.length, ...nouns(g))}, one line each, first at the top. ${on.map((r) => `${r.name} finished ${ORD(first(r).y)} in ${stepText(g, first(r).x)} and ${ORD(last(r).y)} in ${stepText(g, last(r).x)}.`).join(" ")}`;
  },
  table(g) {
    const S = steps(g),
      R = runsOf(g);
    return {
      heads: [g.name("name"), ...S.map((x) => stepText(g, x))],
      rows: R.map((r) => [
        r.name,
        ...S.map((x) => {
          const p = r.pts.find((q) => q.x === x);
          return p ? ORD(p.y) : "Not there";
        }),
      ]),
    };
  },
  press(g, k) {
    const r = runsOf(g).find((q) => q.pts.some((p) => p.i === k)),
      p = r?.pts.find((q) => q.i === k),
      pts = g.val("points")[k];
    if (!r || !p) return { title: "", rows: [] };
    return {
      title: `${r.name}, ${stepText(g, p.x)}`,
      rows: [
        { text: `${ORD(p.y)} place` },
        ...(g.col("points") && pts !== null && pts !== undefined ? [{ text: `${g.name("points")}: ${number(pts, g.col("points")!.dp ?? 0)}` }] : []),
      ],
    };
  },
  own(g) {
    const r = most(g);
    if (!r) return "No places are left to draw";
    const a = first(r).y,
      b = last(r).y;
    return a === b
      ? `${r.name} finished ${ORD(a)} at the start and at the end`
      : `${r.name} ${b < a ? "climbed" : "fell"} from ${ORD(a)} to ${ORD(b)} place`;
  },
  means(g, a) {
    const names = runsOf(g).map((r) => r.name),
      bad = wrongWay(
        a.title ?? "",
        (c) => namesIn(names, c),
        (n) => {
          const r = runsOf(g).find((q) => q.name === n)!;
          return r.pts.length > 1 ? Math.sign(first(r).y - last(r).y) : 0;
        },
      );
    return bad ? [{ rule: "M11", what: `${bad}: a smaller place is higher up the table` }] : [];
  },
};
