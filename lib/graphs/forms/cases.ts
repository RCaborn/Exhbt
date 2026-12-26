import {
  answers,
  beside,
  cap,
  colOf,
  dots,
  doubts,
  EDGE,
  finish,
  fitRows,
  groups,
  inside,
  kept,
  LEAD,
  low,
  made,
  namesOf,
  number,
  plural,
  r1,
  say,
  sayCol,
  set,
  titleOf,
  word,
} from "./kit";
import { unit as withUnit } from "@/components/graphs/draw/text";
import { levelsFor, same, sorts, turned, yesOf } from "./match";
import type { Copied, Form, Graph, Made, Material, Offer, Paper, Scene, Shade, Table, Told } from "./types";

/**
 * A share with every case in it. Three pictures of one idea, by `set.as`:
 *   strip    a strip of dots for each group, as long as the next one whatever its size, so how far the counted dots reach is the share
 *   twice    the same cases judged two ways (two models, before and after): what both had, what was won and what was lost, with a bracket for each way
 *   bundles  cases in lots that fail together (the tests of a run): a column for each lot, its failures dark, the lots that failed first
 */
const NONE = 200,
  MOST = 3000;
type Lot = { name: string; k: number; n: number; is: number[] };
const as = (g: Graph): string => set<string>(g, "as", "strip"),
  yesWord = (g: Graph) => set(g, "yes", "yes"),
  noWord = (g: Graph) => set(g, "no", "not"),
  many = (g: Graph, n: number) => `${number(n)} ${n === 1 ? (g.r.names.row ?? "case") : (g.r.names.rows ?? "cases")}`,
  pct = (k: number, n: number) => (n ? (100 * k) / n : 0);
const level = (g: Graph, part: string) => g.col(part)?.v ?? [];
/** Each group with its cases, in the column's order. */
function lots(g: Graph): Lot[] {
  const N = level(g, "name"),
    y = level(g, "yes");
  return (g.col("name")?.levels ?? [])
    .map((name, l) => {
      const is = N.flatMap((v, i) => (v === l && y[i] !== null && y[i] !== undefined ? [i] : []));
      return { name, k: is.filter((i) => y[i] === 1).length, n: is.length, is };
    })
    .filter((q) => q.n);
}
type Two = { name: string; n: number; lost: number[]; both: number[]; won: number[]; none: number[] };
function twos(g: Graph): Two[] {
  const N = level(g, "name"),
    a = level(g, "was"),
    b = level(g, "yes");
  return (g.col("name")?.levels ?? [])
    .map((name, l) => {
      const at = (x: number, y: number) => N.flatMap((v, i) => (v === l && a[i] === x && b[i] === y ? [i] : [])),
        lost = at(1, 0),
        both = at(1, 1),
        won = at(0, 1),
        none = at(0, 0);
      return { name, n: lost.length + both.length + won.length + none.length, lost, both, won, none };
    })
    .filter((q) => q.n);
}
type Run = { set: number; bad: number; at: (number | undefined)[] };
/** The lots of a group, the ones that failed first and those with most failures before the rest. */
function runs(g: Graph, l: number): Run[] {
  const N = level(g, "name"),
    S = level(g, "lot"),
    P = level(g, "part"),
    y = level(g, "yes"),
    by = new Map<number, Run>(),
    parts = g.col("part")?.levels?.length ?? 0;
  for (let i = 0; i < g.n; i++)
    if (N[i] === l && S[i] !== null && S[i] !== undefined) {
      const r = by.get(S[i]!) ?? by.set(S[i]!, { set: S[i]!, bad: 0, at: new Array(parts).fill(undefined) }).get(S[i]!)!;
      r.at[P[i] ?? 0] = i;
      if (y[i] === 1) r.bad++;
    }
  return [...by.values()].sort(
    (a, b) =>
      b.bad - a.bad || a.at.findIndex((i) => i !== undefined && y[i] === 1) - b.at.findIndex((i) => i !== undefined && y[i] === 1) || a.set - b.set,
  );
}
const named = (g: Graph) => g.col("name")?.levels ?? [],
  hotNames = (g: Graph): string[] => (g.r.strongs ?? []).filter((n) => named(g).includes(n));

/* ---------------- finding them ---------------- */

type Parts = {
  t: Table;
  data: ReturnType<typeof bare>;
  set: Record<string, string | number | boolean>;
  names: Record<string, string>;
  y: string[];
  notes?: string[];
};
const bare = (rows: number, cols: Made extends infer _ ? ReturnType<typeof groups>[] : never) => ({ rows, cols });
const flags = (part: string, v: (number | null)[], yes: string, no: string) => ({ name: part, type: "group" as const, levels: [no, yes], v });
/** "Sealed at the end" and "Went red" as they follow a number: "55 of 72 sealed". */
const after = (s: string): string =>
  low(
    s
      .replace(/\s+at the end$/i, "")
      .replace(/^(?:number|share|count|percentage|proportion) (?:of |that |who )?/i, "")
      .replace(/[,(].*$/, "")
      .trim(),
  );
/** "Runs with a failed test" of runs is "with a failed test", and "failed runs" is "failed": the picture says "runs" itself. */
export const ofLots = (said: string, one: string, lots: string, answer: string): string => {
  const noun = `(?:${[lots, one].map((q) => q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`,
    rest = said.replace(new RegExp(`^${noun}\\s+(?=\\S)`, "i"), "").replace(new RegExp(`(\\S)\\s+${noun}$`, "i"), "$1");
  return new RegExp(`^${noun}$`, "i").test(rest) ? `with \u201c${answer}\u201d` : rest;
};
/** What the counted ones are called: the heading the write-up counts them under, or the answer itself. */
const yesSaid = (p: Copied | null, levels: readonly string[] | undefined, yes: number, col: string): string => {
  const h = p && p.across.length === 2 ? after(p.across[0]!.name) : "";
  if (h && h.length < 26) return h;
  const l = levels?.[yes] ?? "yes";
  return /^(?:y|yes|true|1)$/i.test(l) ? after(col.replace(/\?$/, "")) : after(l);
};

function strips(p: Copied, paper: Paper): Parts | null {
  if ((p.kind !== "shares" && p.unit !== "%") || p.rows.length < 2 || p.rows.length > 12) return null;
  const { b, a } = paper.found?.(p) ?? { b: null, a: null };
  if (!b || !a || b.stat !== "share" || !b.yes || b.ofYes || !a.cells.length) return null;
  const two = p.across.length === 2,
    of = p.rows.map((_, i) => a.cells.find((x) => x.i === i && x.j === (two ? 1 : 0))),
    w = a.t.cols.find((c) => c.name === b.y[0]);
  if (
    of.some((x) => !x) ||
    !w?.levels ||
    !w.lv ||
    w.cut /* The answer is a side of a line on a measured scale: every case can stand at its own place there, which says more. */ ||
    (!two && p.across.length > 1)
  )
    return null;
  const yes = b.yes.map((l) => w.levels!.findIndex((q) => q.toLowerCase() === l.toLowerCase())),
    n = of.reduce((s, x) => s + x!.rows.length, 0);
  if (n <= NONE || n > MOST || yes.some((k) => k < 0)) return null;
  const is = of.flatMap((x, g) => x!.rows.map((i) => ({ i, g }))),
    on = is.map((q) => (yes.includes(w.lv![q.i]!) ? 1 : 0));
  if (two && p.rows.some((r, g) => is.filter((q, k) => q.g === g && on[k]).length !== r.cells[0]?.v)) return null;
  const other = w.levels.length === 2 ? w.levels[1 - yes[0]!]! : "",
    said = yesSaid(p, w.levels, yes[0]!, w.name);
  return {
    t: a.t,
    data: bare(n, [
      groups(
        "name",
        is.map((q) => p.rows[q.g]!.name),
        p.rows.map((r) => r.name),
      ),
      flags("yes", on, cap(said), "Not"),
    ]),
    set: { as: "strip", yes: said, no: other && !/^(?:n|no|false|0)$/i.test(other) ? after(other) : "not" },
    names: { name: cap(p.rowIs || "Group"), yes: cap(said) },
    y: ["yes"],
  };
}
const TRUTH = /\b(?:truth|true|label|labels|actual|correct|right|gold|answer|expected|expert|reference|real|target|key|class|diagnosis)\b/i;
/** Two columns of a table that answer the same question of the same row, and which cases count as yes in each. */
function judged(t: Table): { a: string; b: string; truth?: string; was: (number | null)[]; now: (number | null)[]; yes: string }[] {
  const S = sorts(t, 40),
    out: ReturnType<typeof judged> = [],
    stem = (s: string) =>
      s
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, " ")
        .trim()
        .split(" "),
    alike = (x: string, y: string) => {
      const p = stem(x),
        q = stem(y);
      return p.length === q.length
        ? p.filter((w, k) => w !== q[k]).length === 1 && (p.length > 1 || p[0]!.slice(0, -1) === q[0]!.slice(0, -1))
        : p
            .join(" ")
            .replace(/\b(?:before|after|pre|post|first|second|start|end)\b/g, "")
            .replace(/\s+/g, " ")
            .trim() ===
            q
              .join(" ")
              .replace(/\b(?:before|after|pre|post|first|second|start|end)\b/g, "")
              .replace(/\s+/g, " ")
              .trim();
    };
  for (let i = 0; i < S.length; i++)
    for (let j = i + 1; j < S.length; j++) {
      const a = S[i]!,
        b = S[j]!;
      if (!alike(a.name, b.name)) continue;
      const all = new Set([...a.levels!, ...b.levels!].map((l) => l.toLowerCase()));
      // Three questions answered from 1 to 5 share their answers too, and none of them is the right one.
      const truth = S.find(
        (c) =>
          c !== a &&
          c !== b &&
          !alike(c.name, a.name) &&
          (TRUTH.test(c.name.replace(/[_.]+/g, " ")) || [...all].some((l) => /[a-z]{2}/i.test(l))) &&
          [...all].every((l) => c.levels!.some((q) => q.toLowerCase() === l)) &&
          c.levels!.length >= 2 &&
          all.size >= 2,
      );
      if (truth) {
        const at = (c: typeof a) =>
          [...c.lv!].map((l, k) =>
            l < 0 || truth.lv![k]! < 0 ? null : c.levels![l]!.toLowerCase() === truth.levels![truth.lv![k]!]!.toLowerCase() ? 1 : 0,
          );
        out.push({ a: a.name, b: b.name, truth: truth.name, was: at(a), now: at(b), yes: "right" });
        continue;
      }
      const y = yesOf(a.levels!),
        z = yesOf(b.levels!);
      if (!y.length || !z.length || !y.some((k) => z.some((q) => a.levels![k]!.toLowerCase() === b.levels![q]!.toLowerCase()))) continue;
      const at = (c: typeof a, k: number[]) => [...c.lv!].map((l) => (l < 0 ? null : k.includes(l) ? 1 : 0));
      out.push({ a: a.name, b: b.name, was: at(a, y), now: at(b, z), yes: after(a.levels![y[0]!]!) });
    }
  return out;
}
function twice(t: Table, q: ReturnType<typeof judged>[number], names: string[], of: number[], word2: [string, string], rowIs: string): Parts {
  const is = kept(t).filter((i) => of[i]! >= 0 && q.was[i] !== null && q.now[i] !== null);
  return {
    t,
    data: bare(is.length, [
      groups(
        "name",
        is.map((i) => names[of[i]!]!),
        names,
      ),
      flags(
        "was",
        is.map((i) => q.was[i]!),
        cap(q.yes),
        `Not ${q.yes}`,
      ),
      flags(
        "yes",
        is.map((i) => q.now[i]!),
        cap(q.yes),
        `Not ${q.yes}`,
      ),
    ]),
    set: { as: "twice", yes: q.yes, no: `not ${q.yes}`, a: word2[0], b: word2[1] },
    names: { name: cap(rowIs || "Group"), was: word2[0], yes: word2[1] },
    y: ["yes"],
  };
}
function both(p0: Copied, m: Material): Parts | null {
  if (p0.kind === "lines" || p0.kind === "cloud" || p0.kind === "dates" || p0.kind === "whole") return null;
  for (const p of [p0, turned(p0)])
    if (p.across.length === 2 && p.rows.length <= 8 && p.rows.every((r) => r.cells[0] && r.cells[1]))
      for (const t of m.tables) {
        if (t.n < 20 || t.n > MOST) continue;
        for (const q of judged(t))
          for (const G of [...(p.rows.length === 1 ? [null] : []), ...sorts(t)]) {
            if (G && (G.name === q.a || G.name === q.b || G.name === q.truth)) continue;
            const at = G
              ? levelsFor(
                  G,
                  p.rows.map((r) => r.name),
                )
              : [0];
            if (!at) continue;
            const of = Array.from({ length: t.n }, (_, i) => (G ? at.indexOf(G.lv![i]!) : 0)),
              R = p.rows.map((_, k) => kept(t).filter((i) => of[i] === k && q.was[i] !== null && q.now[i] !== null));
            const hit = (flip: boolean) =>
              p.rows.every((r, k) =>
                [q.was, q.now].every((v, j) => {
                  const c = r.cells[flip ? 1 - j : j],
                    n = R[k]!.length,
                    x = R[k]!.filter((i) => v[i] === 1).length;
                  return n > 0 && ((same(c, pct(x, n)) && p.unit === "%") || (p.unit !== "%" && (same(c, x) || (same(c, x / n) && c!.dp > 1))));
                }),
              );
            const flip = !hit(false);
            if (flip && !hit(true)) continue;
            return twice(
              t,
              flip ? { ...q, a: q.b, b: q.a, was: q.now, now: q.was } : q,
              p.rows.map((r) => r.name),
              of,
              [p.across[0]!.name, p.across[1]!.name],
              p.rowIs,
            );
          }
      }
  return null;
}
/** Lots of cases where one bad case spoils the lot: a table with a number for the lot, an answer for each case, and the copied counts are of lots. */
function bundled(p: Copied, m: Material): Parts | null {
  if (p.kind !== "shares" || p.across.length !== 2 || p.rows.length < 1 || p.rows.length > 4) return null;
  const want = p.rows.map((r) => [r.cells[0]?.v, r.cells[1]?.v]);
  if (want.some(([, n]) => n === undefined || n < 5) || want.every(([k]) => k === undefined)) return null;
  const whole = want.every(([k]) => k !== undefined);
  for (const t of m.tables) {
    if (t.n < 40 || t.n > 6000) continue;
    const rows = kept(t);
    for (const B of t.cols) {
      if (B.made || (B.levels && B.levels.length < 5)) continue;
      const ids = new Map<string, number[]>();
      for (const i of rows) if (B.raw[i]) (ids.get(B.raw[i]!) ?? ids.set(B.raw[i]!, []).get(B.raw[i]!)!).push(i);
      const size = [...ids.values()],
        most = Math.max(...size.map((q) => q.length));
      if (size.length < 10 || most < 2 || most > 24 || size.length !== want.reduce((s, [, n]) => s + n!, 0)) continue;
      for (const R of sorts(t, 6)) {
        if (R === B) continue;
        for (let yes = 0; yes < R.levels!.length; yes++)
          for (const G of [...(p.rows.length === 1 ? [null] : []), ...sorts(t, 8)]) {
            if (G === R || G === B || (G && size.some((q) => q.some((i) => G.lv![i] !== G.lv![q[0]!])))) continue;
            const said =
              G &&
              levelsFor(
                G,
                p.rows.map((r) => r.name),
              );
            if (!whole && G && !said) continue;
            const by = (G ? G.levels! : [""]).map((_, l) => {
                const q = size.filter((s) => !G || G.lv![s[0]!] === l);
                return [q.filter((s) => s.some((i) => R.lv![i] === yes)).length, q.length];
              }),
              at = want.map(([k, n], r) => by.findIndex((q, l) => (k === undefined ? said?.[r] === l : q[0] === k) && q[1] === n));
            if (at.some((k) => k < 0) || new Set(at).size < at.length) continue;
            if (said && said.some((l, k) => l !== at[k])) continue;
            const part = sorts(t, 24).filter((c) => c !== R && c !== G && size.every((q) => new Set(q.map((i) => c.lv![i])).size === q.length))[0],
              is = rows.filter((i) => B.raw[i] && at.includes(G ? G.lv![i]! : 0)),
              id = [...ids.keys()],
              nth = new Map<string, number>(),
              place = is.map((i) => {
                const k = nth.get(B.raw[i]!) ?? 0;
                nth.set(B.raw[i]!, k + 1);
                return part ? part.levels![part.lv![i]!]! : `${k + 1}`;
              }),
              blank = R.levels!.map((l) => /^(?:skip\w*|not run|n\/?a|missing|void)$/i.test(l));
            return {
              t,
              data: bare(is.length, [
                groups(
                  "name",
                  is.map((i) => p.rows[at.indexOf(G ? G.lv![i]! : 0)]!.name),
                  p.rows.map((r) => r.name),
                ),
                made(
                  "lot",
                  is.map((i) => id.indexOf(B.raw[i]!) + 1),
                ),
                groups("part", place, part?.levels),
                flags(
                  "yes",
                  is.map((i) => (blank[R.lv![i]!] || R.lv![i]! < 0 ? null : R.lv![i] === yes ? 1 : 0)),
                  cap(after(R.levels![yes]!)),
                  "Not",
                ),
              ]),
              set: {
                as: "bundles",
                yes: ofLots(after(p.across[0]!.name), low(sayCol(t, B.name)), plural(low(sayCol(t, B.name)), 2), after(R.levels![yes]!)),
                no: after(R.levels!.find((_, k) => k !== yes && !blank[k]) ?? "not"),
                one: low(sayCol(t, B.name)),
                lots: plural(low(sayCol(t, B.name)), 2),
                bad: after(R.levels![yes]!),
              },
              names: {
                name: cap(p.rowIs || "Group"),
                lot: cap(sayCol(t, B.name)),
                part: cap(part ? sayCol(t, part.name) : "Part"),
                yes: cap(after(p.across[0]!.name)),
              },
              y: ["yes"],
            };
          }
      }
    }
  }
  return null;
}
const toldOf = (p: Copied): Told => ({
  title: p.title,
  strong: p.strong,
  measure: p.measure,
  rowIs: p.rowIs,
  rowsAre: p.rowsAre,
  ...(p.note ? { note: p.note } : {}),
  ...(p.tested ? { tested: p.tested } : {}),
});
const LONG: Record<string, string> = {
  img: "image",
  pic: "picture",
  obs: "observation",
  resp: "response",
  cust: "customer",
  txn: "transaction",
  pt: "patient",
};
const whatRow = (t: Table) => (t.rowName && !/^(?:row|name)$/i.test(t.rowName) ? (LONG[low(t.rowName)] ?? low(t.rowName)) : "case");
function finished(q: Parts, told: Told, text: string): Made {
  const row = whatRow(q.t);
  return finish(
    cases,
    { t: q.t, data: q.data, names: { ...q.names, row, rows: plural(row, 2) }, set: q.set, y: q.y, ...(q.notes ? { notes: q.notes } : {}) },
    told,
    text,
  );
}

/** "20" in a column of degrees is "20 °C". */
const called = (c: NonNullable<ReturnType<typeof colOf>>): string[] =>
  c.levels!.map((l) => (c.unit && /^[-\d.,]+$/.test(l) ? withUnit(l, c.unit) : l));
function offers(t: Table): Offer[] {
  if (t.n < 20 || t.n > MOST || t.made) return [];
  const row = whatRow(t),
    out: Offer[] = [],
    two = judged(t)[0],
    S = sorts(t, 8);
  if (two) {
    const G = S.find((c) => ![two.a, two.b, two.truth].includes(c.name) && c.levels!.length <= 6);
    out.push({
      form: "cases",
      table: t.id,
      parts: { was: two.a, yes: two.b, ...(two.truth ? { truth: two.truth } : {}), ...(G ? { name: G.name } : {}) },
      set: { as: "twice" },
      says: `each ${row} judged twice, ${two.a} against ${two.b}, with what was won and lost`,
    });
  }
  // Under two hundred there is a picture of this already.
  if (t.n > NONE) {
    const Y = S.filter(
      (c) =>
        yesOf(c.levels!).length > 0 &&
        c.name !== two?.a &&
        c.name !== two?.b &&
        /* Where the wrong answers were left out, every one that stays is right. */ new Set(kept(t).map((i) => c.lv![i]!)).size > 1,
    )[0];
    if (Y) {
      const y = yesOf(Y.levels!),
        far = (c: (typeof S)[number]) => {
          const s = c.levels!.map((_, l) => {
            const is = kept(t).filter((i) => c.lv![i] === l && Y.lv![i]! >= 0);
            return pct(is.filter((i) => y.includes(Y.lv![i]!)).length, is.length);
          });
          return Math.max(...s) - Math.min(...s);
        },
        G = S.filter((c) => c !== Y && c.levels!.every((_, l) => kept(t).filter((i) => c.lv![i] === l).length >= 8)).sort(
          (a, b) => far(b) - far(a),
        )[0];
      if (G)
        out.push({
          form: "cases",
          table: t.id,
          parts: { name: G.name, yes: Y.name },
          set: { as: "strip" },
          says: `every ${row} as a mark, ${after(Y.levels![y[0]!]!)} or not, for each ${low(G.say ?? G.name)}`,
        });
    }
  }
  return out;
}

/* ---------------- drawing ---------------- */

/** How many dots stand one over another, and how far apart, so that the largest group fills its strip without its dots touching. */
function weave(s: Scene, sizes: number[], W: number, tallest: number): { rows: number; dy: number; rad: number } {
  const top = Math.max(...sizes),
    cap1 = s.phone ? 10 : 16,
    dxOf = (r: number) => W / Math.ceil(top / r),
    dyOf = (r: number) => Math.min(cap1, tallest / r);
  let rows = 2;
  while (rows < 24 && dxOf(rows) < dyOf(rows) * 0.92) rows++;
  const dy = Math.max(3.4, Math.min(dyOf(rows), Math.max(dxOf(rows) * 1.05, 5)));
  return { rows, dy, rad: Math.max(1.2, Math.min(dxOf(rows), dy) * 0.37) };
}
/** Where the k-th of n stands, filled column by column from the left. */
const spot = (k: number, n: number, rows: number, x0: number, W: number, y0: number, dy: number): [number, number] => {
  const cols = Math.ceil(n / rows),
    c = Math.floor(k / rows);
  return [x0 + (W * (c + 0.5)) / cols, y0 + ((k % rows) + 0.5) * dy];
};
const bracket = (s: Scene, x0: number, x1: number, y: number, up: boolean, on: boolean) =>
  s.line(on ? "finding>guides" : "guides", `M${r1(x0)} ${r1(y + (up ? 5 : -5))}V${r1(y)}H${r1(x1)}V${r1(y + (up ? 5 : -5))}`, "gx-axis");

function drawStrips(s: Scene, g: Graph): void {
  const L = lots(g),
    hot = hotNames(g),
    z = s.tag,
    big = s.phone ? 21 : 25,
    on = (q: Lot) => hot.includes(q.name),
    words = (q: Lot) => `${q.k} of ${q.n}`,
    dp = 0;
  const numW = Math.max(...L.map((q) => Math.max(s.m(say(pct(q.k, q.n), dp, "%"), on(q) ? big : z, on(q) ? "f" : "b"), s.m(words(q), z, "r")))) + 4,
    nameW = s.phone ? 0 : Math.min(s.w * 0.28, Math.max(...L.map((q) => s.m(q.name, z, "b"))) + 4),
    x0 = s.phone ? 2 : nameW + 18,
    x1 = s.w - EDGE - numW - 14,
    W = x1 - x0;
  const v = weave(
      s,
      L.map((q) => q.n),
      W,
      Math.min(64, (s.phone ? 380 : 420) / L.length),
    ),
    H = v.rows * v.dy,
    over = z * LEAD + 6,
    step = Math.max(H, z * LEAD * 2) + (s.phone ? 12 : 14);
  let y = over;
  // The first strip says which end is which. The counted ones stand from the left.
  const y1 = cap(yesWord(g)),
    y2 = cap(noWord(g));
  beside(s, "groups>marks", [{ text: y1, weight: "b" }], x0, z * 0.6);
  if (s.m(y1, z, "b") + s.m(y2, z, "r") + 24 < W) beside(s, "groups>marks", [{ text: y2, tone: "muted" }], x1, z * 0.6, "end");
  const marks: { x: number; y: number; k: number; shade: Shade }[] = [];
  for (const q of L) {
    const f = fitRows(s, g.brief ? q.name : q.name, s.phone ? s.w - 8 : nameW, on(q) ? "b" : "r", 2),
      lines = f.map((text) => ({ text, weight: on(q) ? ("b" as const) : ("r" as const) }));
    if (s.phone) {
      s.write("groups>marks", lines, 0, y, "start", { halo: true });
      y += lines.length * z * LEAD + 3;
    }
    /* A small group's strip is thinner and no shorter: its dots stand as far apart as the largest group's. */ const r = Math.max(
        1,
        Math.round((v.rows * q.n) / Math.max(...L.map((x) => x.n))),
      ),
      order = [...q.is].sort((a, b) => (level(g, "yes")[b] ?? 0) - (level(g, "yes")[a] ?? 0)),
      at = order.map((i, k) => ({ i, p: spot(k, q.n, r, x0, W, y + ((v.rows - r) * v.dy) / 2, v.dy), yes: level(g, "yes")[i] === 1 })),
      shade: "soft" | "strong" = on(q) || !hot.length ? "strong" : "soft";
    dots(
      s,
      "marks",
      "quiet",
      at.filter((m) => !m.yes).map((m) => m.p),
      v.rad,
    );
    dots(
      s,
      on(q) ? "finding" : "marks",
      shade,
      at.filter((m) => m.yes).map((m) => m.p),
      v.rad,
    );
    for (const m of at) marks.push({ x: m.p[0], y: m.p[1], k: m.i, shade: m.yes ? shade : "quiet" });
    const mid = y + H / 2;
    if (!s.phone) beside(s, "groups>marks", lines, 0, mid);
    beside(
      s,
      on(q) ? "finding>groups" : "groups",
      [
        { text: say(pct(q.k, q.n), dp, "%"), ...(on(q) ? { size: big, weight: "f" as const } : { weight: "b" as const }) },
        { text: words(q), tone: "muted" },
      ],
      s.w - EDGE,
      mid,
      "end",
    );
    y += s.phone ? Math.max(H, z * LEAD * 2) + 14 : step;
  }
  s.h = y - (s.phone ? 10 : 8);
  answers(
    s,
    cases,
    g,
    marks,
    L.filter(on).flatMap((q) => q.is),
  );
}
function drawTwice(s: Scene, g: Graph): void {
  const T = twos(g),
    hot = hotNames(g),
    z = s.tag,
    big = s.phone ? 21 : 25,
    on = (q: Two) => hot.includes(q.name) || T.length === 1,
    A = set(g, "a", "First"),
    B = set(g, "b", "Second"),
    one = (q: Two, k: number) => say(pct(k, q.n), 0, "%"),
    x0 = s.phone ? 2 : T.length > 1 ? Math.min(s.w * 0.24, Math.max(...T.map((q) => s.m(q.name, z, "b"))) + 22) : 2,
    x1 = s.w - EDGE - 2,
    W = x1 - x0;
  const v = weave(
      s,
      T.map((q) => q.n),
      W,
      Math.min(70, 260 / T.length),
    ),
    H = v.rows * v.dy,
    line = z * LEAD;
  let y = 0;
  const marks: { x: number; y: number; k: number; shade: Shade }[] = [],
    quietName = T.length > 1 && !s.phone;
  T.forEach((q, t) => {
    const f = on(q),
      all = [...q.lost, ...q.both, ...q.won, ...q.none],
      top = y + (s.phone && T.length > 1 ? line + 4 : 0) + line + 12,
      edge = (k: number) => x0 + (W * Math.round(k / v.rows)) / Math.ceil(q.n / v.rows),
      was = q.lost.length + q.both.length,
      now = q.both.length + q.won.length,
      named = f || (t === 0 && !hot.length);
    if (T.length > 1) {
      if (quietName) beside(s, "groups>marks", [{ text: q.name, weight: f ? "b" : "r" }], 0, top + H / 2);
      else s.write("groups>marks", [{ text: q.name, weight: f ? "b" : "r" }], 0, y, "start");
    }
    // Which way each bracket belongs to is said once, on the group the title is about.
    const say1 = named ? `${one(q, was)}, ${low(A)}` : one(q, was),
      say2 = named ? `${one(q, now)}, ${low(B)}` : one(q, now);
    bracket(s, x0, edge(was), top - 6, true, f);
    bracket(s, edge(q.lost.length), edge(q.lost.length + now), top + H + 6, false, f);
    s.write(f ? "finding>guides" : "groups>guides", [{ text: say1, tone: f ? undefined : "muted" }], x0 + 2, Math.max(0, top - 10 - line), "start", {
      halo: true,
    });
    const lines = f ? [{ text: say2, size: s.phone ? 17 : 19, weight: "f" as const }] : [{ text: say2, tone: "muted" as const }],
      w2 = s.size(lines).w,
      end = edge(q.lost.length + now);
    s.write(f ? "finding>guides" : "groups>guides", lines, Math.max(x0 + w2, end), top + H + 9, "end", { halo: true });
    const P = all.map((i, k) => spot(k, q.n, v.rows, x0, W, top, v.dy)),
      n1 = q.lost.length,
      n2 = n1 + q.both.length,
      n3 = n2 + q.won.length,
      L = f ? ("finding" as const) : ("marks" as const);
    dots(s, "marks", "quiet", P.slice(n3), v.rad);
    dots(s, "marks", "soft", P.slice(n1, n2), v.rad);
    dots(s, L, f ? "strong" : "soft", P.slice(0, n1), v.rad, true);
    dots(s, L, f ? "strong" : "soft", P.slice(n2, n3), v.rad);
    let tail = f ? 9 + s.size(lines).h + 12 : line + 26;
    if (f) {
      const won = [{ text: `${q.won.length} ${newly(g)}`, weight: "b" as const }],
        lost = [{ text: `${q.lost.length} ${noLonger(g)}`, weight: "b" as const }],
        half = s.size(won).w / 2,
        from = x0 + 2 + s.m(say1, z, "r") + 14,
        foot = top + H + 9,
        room = Math.max(x0 + w2, end) - w2 - x0 > s.size(lost).w + 14;
      if (from + 2 * half <= x1)
        beside(s, "finding", won, Math.min(x1 - half, Math.max(from + half, (edge(n2) + edge(n3)) / 2)), top - 10 - line / 2, "middle");
      s.write("finding", lost, x0 + 2, room ? foot + 2 : foot + s.size(lines).h + 2, "start", { halo: true });
      if (from + 2 * half > x1) s.write("finding", won, x1, foot + s.size(lines).h + 2, "end", { halo: true });
      if (!room || from + 2 * half > x1) tail += line + 2;
    }
    all.forEach((i, k) =>
      marks.push({ x: P[k]![0], y: P[k]![1], k: i, shade: k >= n3 ? "quiet" : k >= n1 && k < n2 ? "soft" : f ? "strong" : "soft" }),
    );
    y = top + H + tail;
  });
  s.h = y - (on(T.at(-1)!) ? 6 : 14);
  answers(
    s,
    cases,
    g,
    marks,
    T.filter(on).flatMap((q) => [...q.won, ...q.lost]),
  );
}
function drawRuns(s: Scene, g: Graph): void {
  const N = named(g),
    parts = g.col("part")?.levels ?? [],
    R = N.map((_, l) => runs(g, l)),
    z = s.tag,
    big = s.phone ? 21 : 25,
    hot = hotNames(g),
    y1 = level(g, "yes"),
    lotsAre = set(g, "lots", "lots"),
    sizes = R.map((q) => q.length),
    wide = Math.max(...sizes),
    told = !s.phone && parts.some((q) => !/^\d+$/.test(q)) && !g.brief,
    nameW = told ? Math.min(s.w * 0.26, Math.max(...parts.map((q) => s.m(tidy(q), z - 2, "r"))) + 6) : 0,
    x0 = told ? nameW + 12 : 2,
    x1 = s.w - EDGE - 2,
    dx = (x1 - x0) / wide,
    dy = Math.max(s.phone ? 7 : told ? 17 : 9, Math.min(17, dx * 1.3)),
    rad = Math.min(dx, dy) * 0.36;
  let y = 0;
  const marks: { x: number; y: number; k: number; shade: Shade }[] = [];
  N.forEach((name, l) => {
    const Q = R[l]!,
      k = Q.filter((q) => q.bad).length,
      f = hot.includes(name) || !hot.length,
      head = [{ text: `${k} of ${Q.length}`, size: big, weight: "f" as const }],
      w = s.size(head).w,
      rest = fitRows(
        s,
        l && g.brief ? low(short1(name)) : `${lotsAre} ${yesWord(g)}, ${low(g.brief ? short1(name) : name)}`,
        x1 - x0 - w - 10,
        "r",
        2,
      ).map((text) => ({ text })),
      h = Math.max(big * LEAD, s.size(rest).h);
    s.write(f ? "finding>guides" : "groups>guides", head, x0, y + (h - big * LEAD) / 2, "start");
    beside(s, "groups>guides", rest, x0 + w + 9, y + h / 2 + 1);
    const top = y + h + 13,
      W0 = worst(g, l);
    if (k) bracket(s, x0 + 1, x0 + k * dx - 1, top - 6, true, f);
    if (told) parts.forEach((q, r) => beside(s, "groups>marks", [{ text: tidy(q), size: z - 2, tone: "muted" }], nameW, top + (r + 0.5) * dy, "end"));
    const put: Record<"quiet" | "soft" | "strong", [number, number][]> = { quiet: [], soft: [], strong: [] };
    Q.forEach((q, c) =>
      q.at.forEach((i, r) => {
        if (i === undefined || y1[i] === null || y1[i] === undefined) return;
        const shade = y1[i] === 1 ? ("strong" as const) : q.bad ? ("soft" as const) : ("quiet" as const),
          p: [number, number] = [x0 + (c + 0.5) * dx, top + (r + 0.5) * dy];
        put[shade].push(p);
        marks.push({ x: p[0], y: p[1], k: i, shade });
      }),
    );
    dots(s, "marks", "quiet", put.quiet, rad * 0.8);
    dots(s, "marks", "soft", put.soft, rad * 0.8);
    dots(s, "finding", "strong", put.strong, rad * 1.2);
    y = top + parts.length * dy;
    // Where most of the failures were in one part, the group says which.
    if (W0 && parts.length > 2 && 2 * W0.k > W0.of) {
      s.write("finding", [{ text: `${W0.k} of ${W0.of} ${failures(g)} in ${low(W0.name)}`, weight: "b" }], x0, y + 4, "start");
      y += z * LEAD + 6;
    }
    y += 20;
  });
  s.h = y - 12;
  answers(
    s,
    cases,
    g,
    marks,
    marks.filter((m) => m.shade === "strong").map((m) => m.k),
  );
}
/** "test_upload_photo" as a reader says it. */
const tidy = (q: string): string => cap(q.replace(/^(?:test|q|item)_(?=[a-z])/i, "").replace(/_/g, " "));
/** Which part most of a group's failures were in. */
function worst(g: Graph, l: number): { name: string; k: number; of: number } | null {
  const N = level(g, "name"),
    P = level(g, "part"),
    y = level(g, "yes"),
    n = new Map<number, number>();
  for (let i = 0; i < g.n; i++) if (N[i] === l && y[i] === 1 && P[i] !== null && P[i] !== undefined) n.set(P[i]!, (n.get(P[i]!) ?? 0) + 1);
  const top = [...n].sort((a, b) => b[1] - a[1])[0];
  return top ? { name: tidy(g.col("part")!.levels![top[0]]!), k: top[1], of: [...n.values()].reduce((a, b) => a + b, 0) } : null;
}

const dpHalf = (k: number, n: number) => Math.round(pct(k, n) * 10) / 10;
export const cases: Form = {
  id: "cases",
  offers,
  fromFile(o, told, m) {
    const t = m.tables.find((q) => q.id === o.table);
    if (!t) return { miss: "no such table" };
    const text = m.wrote ?? m.text;
    if (o.set?.as === "twice") {
      const q = judged(t).find((x) => x.a === o.parts.was && x.b === o.parts.yes),
        G = colOf(t, o.parts.name);
      if (!q) return { miss: "no two columns that judge the same rows" };
      return finished(
        twice(
          t,
          q,
          G ? called(G) : ["All"],
          Array.from({ length: t.n }, (_, i) => (G ? G.lv![i]! : 0)),
          [cap(sayCol(t, q.a)), cap(sayCol(t, q.b))],
          G ? low(sayCol(t, G.name)) : "",
        ),
        told,
        text,
      );
    }
    const G = colOf(t, o.parts.name),
      Y = colOf(t, o.parts.yes);
    if (!G?.levels || !Y?.levels || !yesOf(Y.levels).length) return { miss: "no yes-or-no column and groups" };
    const y = yesOf(Y.levels),
      is = kept(t).filter((i) => G.lv![i]! >= 0 && Y.lv![i]! >= 0),
      said = yesSaid(null, Y.levels, y[0]!, sayCol(t, Y.name)),
      other = Y.levels.find((_, k) => !y.includes(k))!;
    return finished(
      {
        t,
        data: bare(is.length, [
          groups(
            "name",
            is.map((i) => called(G)[G.lv![i]!]!),
            called(G),
          ),
          flags(
            "yes",
            is.map((i) => (y.includes(Y.lv![i]!) ? 1 : 0)),
            cap(said),
            "Not",
          ),
        ]),
        set: { as: "strip", yes: said, no: /^(?:n|no|false|0)$/i.test(other) ? "not" : after(other) },
        names: { ...namesOf(t, { name: G.name }), yes: cap(said) },
        y: ["yes"],
      },
      told,
      text,
    );
  },
  fromCopied(p: Copied, paper: Paper): Made | null {
    const q = both(p, paper.m) ?? strips(p, paper) ?? bundled(p, paper.m);
    return q ? finished(q, toldOf(p), paper.text) : null;
  },
  facts(g) {
    const hot = hotNames(g),
      sort = <T extends { name: string }>(q: T[]) => [...q.filter((x) => hot.includes(x.name)), ...q.filter((x) => !hot.includes(x.name))],
      y = yesWord(g),
      row = g.r.names.rows ?? "cases";
    if (as(g) === "twice") {
      const T = sort(twos(g)),
        A = set(g, "a", "first"),
        B = set(g, "b", "second");
      return T.flatMap((q) => {
        const was = q.lost.length + q.both.length,
          now = q.both.length + q.won.length;
        return [
          { key: `was%:${q.name}`, value: dpHalf(was, q.n), dp: 1, unit: "%", says: `${y} ${A} ${q.name} from share accuracy` },
          { key: `now%:${q.name}`, value: dpHalf(now, q.n), dp: 1, unit: "%", says: `${y} ${B} ${q.name} to share accuracy` },
          { key: `was:${q.name}`, value: was, dp: 0, of: q.n, says: `${y} ${A} ${q.name} from ${row}` },
          { key: `now:${q.name}`, value: now, dp: 0, of: q.n, says: `${y} ${B} ${q.name} to ${row}` },
          { key: `won:${q.name}`, value: q.won.length, dp: 0, says: `newly gained won ${q.name}` },
          { key: `lost:${q.name}`, value: q.lost.length, dp: 0, says: `no longer lost ${q.name}` },
          { key: `net:${q.name}`, value: Math.abs(now - was), dp: 0, says: `more fewer difference ${q.name}` },
          {
            key: `gap:${q.name}`,
            value: Math.abs(Math.round(pct(now - was, q.n) * 10) / 10),
            dp: 1,
            unit: "%",
            says: `points difference rise fall ${q.name}`,
          },
          { key: `n:${q.name}`, value: q.n, dp: 0, says: `${row} in ${q.name}` },
        ];
      });
    }
    if (as(g) === "bundles")
      return [
        ...N2(g).flatMap((q) => [
          { key: `lots:${q.name}`, value: q.k, dp: 0, of: q.n, says: `${set(g, "lots", "")} ${y} ${q.name}` },
          { key: `share:${q.name}`, value: dpHalf(q.k, q.n), dp: 1, unit: "%", says: `${set(g, "lots", "")} ${y} ${q.name} share` },
          { key: `n:${q.name}`, value: q.n, dp: 0, says: `${set(g, "lots", "")} in all ${q.name}` },
        ]),
        ...N2(g).flatMap((q) => (q.worst ? [{ key: `worst:${q.name}`, value: q.worst.k, dp: 0, says: `${q.worst.name} ${q.name}` }] : [])),
      ];
    const L = sort(lots(g)),
      k = L.reduce((s, q) => s + q.k, 0),
      n = L.reduce((s, q) => s + q.n, 0);
    return [
      ...L.flatMap((q) => [
        { key: `share:${q.name}`, value: dpHalf(q.k, q.n), dp: 1, unit: "%", says: `${y} share of ${q.name}` },
        { key: `yes:${q.name}`, value: q.k, dp: 0, of: q.n, says: `${y} ${q.name}` },
        { key: `n:${q.name}`, value: q.n, dp: 0, says: `${row} in ${q.name}` },
      ]),
      { key: "all", value: k, dp: 0, of: n, says: `${y} in all together` },
      { key: "all%", value: dpHalf(k, n), dp: 1, unit: "%", says: `${y} in all together overall share` },
      { key: "rows", value: n, dp: 0, says: `${row} in all` },
    ];
  },
  draw(s, g) {
    if (!g.n || !named(g).length) {
      s.h = 60;
      return;
    }
    if (as(g) === "twice") drawTwice(s, g);
    else if (as(g) === "bundles") drawRuns(s, g);
    else drawStrips(s, g);
  },
  tile(s, g) {
    const H = s.tall ?? s.w * 0.75,
      pad = 6,
      W = s.w - 2 * pad;
    s.h = H;
    if (!g.n) return;
    const hot = hotNames(g),
      marks: { x: number; y: number; k: number; shade: Shade }[] = [],
      y1 = level(g, "yes");
    if (as(g) === "bundles") {
      const N = named(g),
        R = N.map((_, l) => runs(g, l)),
        parts = g.col("part")?.levels?.length ?? 1,
        dx = W / Math.max(...R.map((q) => q.length)),
        h = (H - pad * 2 - 14 * (N.length - 1)) / N.length,
        dy = h / parts,
        rad = Math.min(dx, dy) * 0.42;
      R.forEach((Q, l) => {
        const put: Record<"quiet" | "soft" | "strong", [number, number][]> = { quiet: [], soft: [], strong: [] };
        Q.forEach((q, c) =>
          q.at.forEach((i, r) => {
            if (i === undefined || y1[i] === null) return;
            const shade = y1[i] === 1 ? ("strong" as const) : q.bad ? ("soft" as const) : ("quiet" as const),
              p: [number, number] = [pad + (c + 0.5) * dx, pad + l * (h + 14) + (r + 0.5) * dy];
            put[shade].push(p);
            marks.push({ x: p[0], y: p[1], k: i, shade });
          }),
        );
        dots(s, "marks", "quiet", put.quiet, rad * 0.8);
        dots(s, "marks", "soft", put.soft, rad * 0.8);
        dots(s, "finding", "strong", put.strong, rad * 1.3);
      });
      return answers(
        s,
        cases,
        g,
        marks,
        marks.filter((m) => m.shade === "strong").map((m) => m.k),
      );
    }
    const T = as(g) === "twice" ? twos(g).filter((q, _, all) => all.length < 4 || hot.includes(q.name) || !hot.length) : [],
      L = as(g) === "twice" ? [] : lots(g),
      sizes = (T.length ? T : L).map((q) => q.n),
      gap = Math.min(16, H / sizes.length / 3),
      h = (H - 2 * pad - gap * (sizes.length - 1)) / sizes.length,
      top = Math.max(...sizes);
    let rows = 1;
    while (rows < 60 && W / Math.ceil(top / rows) < h / rows) rows++;
    const dy = h / rows,
      rad = Math.max(1, Math.min(W / Math.ceil(top / rows), dy) * 0.4);
    sizes.forEach((n, k) => {
      const y0 = pad + k * (h + gap),
        at = (q: number[], from: number) =>
          q.map((i, j) => {
            const p = spot(from + j, n, rows, pad, W, y0, dy);
            return { i, p };
          }),
        put = (q: number[], from: number, shade: "quiet" | "soft" | "strong", open = false) => {
          const m = at(q, from);
          dots(
            s,
            shade === "strong" ? "finding" : "marks",
            shade,
            m.map((x) => x.p),
            rad,
            open,
          );
          for (const x of m) marks.push({ x: x.p[0], y: x.p[1], k: x.i, shade });
        };
      if (T.length) {
        const q = T[k]!,
          f = hot.includes(q.name) || !hot.length;
        let c = 0;
        for (const [is, shade, open] of [
          [q.lost, f ? "strong" : "soft", true],
          [q.both, "soft", false],
          [q.won, f ? "strong" : "soft", false],
          [q.none, "quiet", false],
        ] as const) {
          put([...is], c, shade, open);
          c += is.length;
        }
      } else {
        const q = L[k]!,
          yes = q.is.filter((i) => y1[i] === 1),
          f = hot.includes(q.name) || !hot.length;
        put(yes, 0, f ? "strong" : "soft");
        put(
          q.is.filter((i) => y1[i] !== 1),
          yes.length,
          "quiet",
        );
      }
    });
    answers(
      s,
      cases,
      g,
      marks,
      marks.filter((m) => m.shade === "strong").map((m) => m.k),
    );
  },
  count(g, brief) {
    const n = as(g) === "twice" ? twos(g).reduce((a, q) => a + q.n, 0) : lots(g).reduce((a, q) => a + q.n, 0),
      row = g.r.names.row ?? "case";
    if (as(g) === "bundles")
      return brief
        ? `Each column is one ${set(g, "one", "lot")}. Large dots ${set(g, "bad", "failed").replace(/^fail$/, "failed")}.`
        : `Each column is one ${set(g, "one", "lot")}${g.r.names.part && g.r.names.part !== "Part" ? ` and each dot a ${low(g.r.names.part)}` : ""}; the large dots ${set(g, "bad", "failed").replace(/^fail$/, "failed")}.`;
    if (as(g) === "twice") return brief ? `One dot is one ${row}.` : `${many(g, n)}, one dot each, in the same place for both.`;
    return brief
      ? `One dot is one ${row}.`
      : `${many(g, n)}, one dot each. All the rows are drawn the same length, so a longer one is a larger share.`;
  },
  speak(g) {
    if (as(g) === "bundles")
      return `${N2(g)
        .map(
          (q) =>
            `${q.k} of ${q.n} ${set(g, "lots", "")} ${yesWord(g)}, ${low(q.name)}${q.worst ? `, ${q.worst.k} of ${q.worst.of} ${failures(g)} in ${low(q.worst.name)}` : ""}`,
        )
        .join("; ")}.`;
    if (as(g) === "twice")
      return `${twos(g)
        .map(
          (q) =>
            `${q.name}, ${q.lost.length + q.both.length} of ${q.n} ${yesWord(g)} with ${set(g, "a", "the first")} and ${q.both.length + q.won.length} with ${set(g, "b", "the second")}, ${q.won.length} ${newly(g)} and ${q.lost.length} ${noLonger(g)}`,
        )
        .join("; ")}.`;
    return `${lots(g)
      .map((q) => `${q.name}, ${q.k} of ${q.n} ${yesWord(g)}, ${say(pct(q.k, q.n), 0, "%")}`)
      .join("; ")}.`;
  },
  table(g) {
    const head = cap(g.r.names.name ?? "Group");
    if (as(g) === "bundles") {
      const P = g.col("part")?.levels ?? [],
        N = level(g, "name"),
        y = level(g, "yes"),
        at = level(g, "part");
      return {
        heads: [cap(g.r.names.part ?? "Part"), ...named(g)],
        rows: [
          [`${cap(set(g, "lots", "Lots"))} ${yesWord(g)}`, ...N2(g).map((q) => `${q.k} of ${q.n}`)],
          ...P.map((p, r) => [
            tidy(p),
            ...named(g).map((_, l) => {
              const is = N.flatMap((v, i) => (v === l && at[i] === r && y[i] !== null ? [i] : []));
              return `${is.filter((i) => y[i] === 1).length} of ${is.length}`;
            }),
          ]),
        ],
      };
    }
    if (as(g) === "twice")
      return {
        heads: [head, set(g, "a", "First"), set(g, "b", "Second"), cap(newly(g)), cap(noLonger(g)), cap(g.r.names.rows ?? "Cases")],
        rows: twos(g).map((q) => {
          const a = q.lost.length + q.both.length,
            b = q.both.length + q.won.length;
          return [
            q.name,
            `${a} (${say(pct(a, q.n), 0, "%")})`,
            `${b} (${say(pct(b, q.n), 0, "%")})`,
            `${q.won.length}`,
            `${q.lost.length}`,
            `${q.n}`,
          ];
        }),
      };
    return {
      heads: [head, cap(yesWord(g)), cap(g.r.names.rows ?? "Cases"), "Share"],
      rows: lots(g).map((q) => [q.name, `${q.k}`, `${q.n}`, say(pct(q.k, q.n), 0, "%")]),
    };
  },
  press(g, k) {
    const name = word(g, "name", k),
      yes = level(g, "yes")[k] === 1;
    if (as(g) === "bundles") {
      const part = tidy(word(g, "part", k));
      return {
        title: part,
        rows: [
          { shade: yes ? "strong" : "quiet", text: yes ? cap(set(g, "bad", "failed")) : cap(noWord(g)) },
          { text: `${g.name("lot")} ${g.val("lot")[k] ?? ""}, ${low(name)}` },
        ],
      };
    }
    if (as(g) === "twice") {
      const was = level(g, "was")[k] === 1,
        y = yesWord(g);
      return {
        title: name,
        rows: [
          {
            shade: was === yes ? (was ? "soft" : "quiet") : "strong",
            text:
              was && yes
                ? `${cap(y)} both times`
                : was
                  ? `${cap(y)} with ${set(g, "a", "the first")} alone`
                  : yes
                    ? `${cap(y)} with ${set(g, "b", "the second")} alone`
                    : `${cap(noWord(g))} either time`,
          },
        ],
      };
    }
    const q = lots(g).find((x) => x.name === name);
    return {
      title: name,
      rows: [
        { shade: yes ? (hotNames(g).includes(name) || !hotNames(g).length ? "strong" : "soft") : "quiet", text: cap(yes ? yesWord(g) : noWord(g)) },
        ...(q ? [{ text: `One of ${q.n}, ${q.k} ${yesWord(g)}` }] : []),
      ],
    };
  },
  own(g) {
    if (as(g) === "bundles") {
      const q = N2(g)[0];
      return q ? `${q.k} of ${q.n} ${set(g, "lots", "lots")} ${yesWord(g)}, ${low(short1(q.name))}` : "No cases to show";
    }
    if (as(g) === "twice") {
      const T = twos(g),
        q = T.find((x) => hotNames(g).includes(x.name)) ?? T[0];
      if (!q) return "No cases to show";
      const a = q.lost.length + q.both.length,
        b = q.both.length + q.won.length;
      return `${cap(yesWord(g))} went from ${a} to ${b} of ${q.n}${T.length > 1 ? `, ${low(short1(q.name))}` : ""}`;
    }
    const L = lots(g),
      q = [...L].sort((a, b) => b.k / b.n - a.k / a.n)[0];
    return q ? `${cap(yesWord(g))} most often in ${inside(short1(q.name))}, ${q.k} of ${q.n}` : "No cases to show";
  },
  means(g, a) {
    const t = a.title ?? titleOf(g),
      hot = hotNames(g);
    if (!g.n) return [{ rule: "M7", what: "no cases to show" }];
    if (as(g) !== "strip" || doubts(t)) return [];
    const L = lots(g),
      by = [...L].sort((x, y) => y.k / y.n - x.k / x.n);
    if (L.length < 2) return [{ rule: "M7", what: "one group and nothing to set it against", ask: "What is this share compared with?" }];
    return hot.length === 1 &&
      /\b(?:most|highest|best|far more|largest)\b/i.test(t) &&
      !/\bleast|lowest|fewest\b/i.test(t) &&
      by[0]!.name !== hot[0] &&
      by.at(-1)!.name !== hot[0]
      ? [{ rule: "M11", what: `the title says ${inside(hot[0]!)} had the most and ${inside(by[0]!.name)} did` }]
      : [];
  },
};
/** "14 newly right" and "3 no longer right"; "11 from no to yes" where the answer is a bare yes. */
const plainYes = (g: Graph) => /^(?:y|yes|true|1)$/i.test(yesWord(g)),
  newly = (g: Graph) => (plainYes(g) ? "from no to yes" : `newly ${yesWord(g)}`),
  noLonger = (g: Graph) => (plainYes(g) ? "from yes to no" : `no longer ${yesWord(g)}`);
const failures = (g: Graph) => {
  const b = set(g, "bad", "failed");
  return /^fail/i.test(b) ? "failures" : b;
};
const short1 = (n: string) => n.replace(/\s*\(.*\)\s*$/, "");
const N2 = (g: Graph) => {
  const hot = hotNames(g),
    all = named(g)
      .map((name, l) => {
        const Q = runs(g, l);
        return { name, k: Q.filter((q) => q.bad).length, n: Q.length, worst: worst(g, l) };
      })
      .filter((q) => q.n);
  return [...all.filter((q) => hot.includes(q.name)), ...all.filter((q) => !hot.includes(q.name))];
};
