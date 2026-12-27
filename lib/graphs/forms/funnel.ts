import {
  answers,
  cap,
  colOf,
  EDGE,
  finish,
  footAxis,
  groups,
  has,
  kept,
  LEAD,
  leftAxis,
  low,
  made,
  near,
  number,
  numbers,
  plainScale,
  plural,
  r1,
  ratioScale,
  scale,
  set,
  squash,
  ticks,
  tickSize,
  titleOf,
  under,
  word,
  type Axis,
} from "./kit";
import { gives, wrote } from "./cloud-kit";
import type { Col } from "../table";
import type { Line } from "@/components/graphs/draw/scene";
import type { Fault, Form, Graph, Mark, Material, Scene, Table, Told, Vouched } from "./types";

/**
 * A review's trials as a funnel: how large an effect each found, against how exact it was, with the most exact at the top. The dashed lines are where chance alone
 * would put 95 in 100 of them if they all measured one thing. The smaller trials and the larger ones each have their own average, so a funnel that leans is seen to lean.
 *
 * On the recipe: `ratio` that an effect is a number of times (its logarithm is what is spread evenly), `small` how many of the trials the write-up calls the
 * smaller ones, `way` whether the averages weigh the trials alike (`random`) or by their size alone (`fixed`), `right` whom further right is better for.
 */
type T = { i: number; name: string; v: number; se: number; n: number | null; small: boolean };
const EST =
    /^(?:hedges'?\s?g|cohen'?s?\s?d|g|d|smd|yi|es|effect(?:\s?size)?|estimate|mean\s?diff\w*|md|(?:log\s?)?(?:odds|risk|hazard|rate)\s?ratio|(?:log\s?|ln\s?)?(?:or|rr|hr|response\s?ratio)|std\w*\s?mean\s?diff\w*|r|fisher'?s?\s?z)\b/i,
  RATIO = /^(?:(?:odds|risk|hazard|rate|response)\s?ratio|or|rr|hr)\b/i,
  SE = /^(?:se|s\.e\.?|sei|std\.?\s?err(?:or)?|standard\s?error)\b/i,
  /** A review's own files often give the variance, whose root is the standard error: "vi". */ VAR =
    /^(?:vi|v|var(?:iance)?|samp\w*\s?var\w*|var(?:iance)?\s(?:of\s)?(?:the\s)?\w+)$/i,
  LOW = /\b(?:low(?:er)?|lcl|ll|from)\b/i,
  HIGH = /\b(?:upp(?:er)?|high|ucl|ul|to)\b/i,
  TOPIC = /\b(?:funnel|small[- ]study|publication bias|egger\w*|begg\w*|trim[- ]and[- ]fill|(?:small|larg|bigg)er (?:\w+ )?(?:trials|studies))\b/i;
const headOf = (c: Col) => squash(c.name.replace(/[_]+/g, " "));
type Found = { est: Col; se?: Col; var?: Col; low?: Col; high?: Col; n?: Col; name?: Col; ratio: boolean };
const seOf = (f: Found, i: number): number => {
  if (f.se && has(f.se, i)) return f.se.num![i]!;
  if (f.var && has(f.var, i)) return f.var.num![i]! > 0 ? Math.sqrt(f.var.num![i]!) : NaN;
  if (f.low && f.high && has(f.low, i) && has(f.high, i)) {
    const [a, b] = [f.low.num![i]!, f.high.num![i]!];
    return f.ratio ? (a > 0 ? (Math.log(b) - Math.log(a)) / 3.92 : NaN) : (b - a) / 3.92;
  }
  return NaN;
};
const usable = (t: Table, f: Found): number[] => kept(t).filter((i) => has(f.est, i) && seOf(f, i) > 0 && (!f.ratio || f.est.num![i]! > 0));
function find(t: Table): Found | null {
  if (t.n < 8 || t.n > 600 || t.made) return null;
  const C = numbers(t, 8),
    se = C.find((c) => SE.test(headOf(c))),
    vi = se ? undefined : C.find((c) => VAR.test(headOf(c)) && c.num!.every((v) => !(v < 0))),
    est = C.find((c) => c !== se && c !== vi && EST.test(headOf(c))),
    lo = C.find((c) => c !== est && c !== vi && LOW.test(headOf(c))),
    hi = C.find((c) => c !== est && c !== lo && HIGH.test(headOf(c)));
  if (!est || (!se && !vi && !(lo && hi))) return null;
  const f: Found = {
    est,
    ...(se ? { se } : {}),
    ...(vi ? { var: vi } : {}),
    ...(lo && hi ? { low: lo, high: hi } : {}),
    ratio: RATIO.test(headOf(est)),
  };
  const n = C.find((c) => c !== est && c !== se && /^(?:total\s?)?(?:n|sample(?:\s?size)?|participants|size)\b/i.test(headOf(c))),
    name = t.cols.find((c) => !c.num && !c.made && new Set(c.raw).size >= t.n * 0.8);
  const ok = usable(t, f);
  // Every trial equally exact makes no funnel.
  if (ok.length < 8 || new Set(ok.map((i) => seOf(f, i).toPrecision(2))).size < 4) return null;
  return { ...f, ...(n ? { n } : {}), ...(name ? { name } : {}) };
}
const ratio = (g: Graph) => set(g, "ratio", false),
  many = (g: Graph) => g.r.names.rows ?? "trials",
  one = (g: Graph) => g.r.names.row ?? "trial",
  dp = (g: Graph) => Math.max(1, Math.min(2, g.col("est")?.dp ?? 2)),
  lin = (g: Graph, v: number) => (ratio(g) ? Math.log(v) : v),
  back = (g: Graph, v: number) => (ratio(g) ? Math.exp(v) : v);
function rowsOf(g: Graph): T[] {
  const E = g.val("est"),
    S = g.val("se"),
    N = g.val("n"),
    all = E.flatMap((v, i): T[] => {
      const se = S[i];
      return v === null || !(Number(se) > 0) || (ratio(g) && v <= 0)
        ? []
        : [{ i, name: word(g, "name", i), v, se: se!, n: N[i] ?? null, small: false }];
    }),
    by = [...all].sort((a, b) => (a.n !== null && b.n !== null ? a.n - b.n : b.se - a.se) || b.se - a.se);
  for (const r of by.slice(0, Math.min(set(g, "small", Math.floor(all.length / 2)), all.length))) r.small = true;
  return all;
}
/** The average of several trials, each counted for as much as it is exact. `random` lets the trials differ by more than chance (DerSimonian and Laird). */
function pool(V: { v: number; se: number }[], random: boolean): { v: number; se: number; i2: number } {
  const w = V.map((q) => 1 / q.se ** 2),
    W = w.reduce((a, b) => a + b, 0),
    m = V.reduce((a, q, i) => a + q.v * w[i]!, 0) / W,
    Q = V.reduce((a, q, i) => a + w[i]! * (q.v - m) ** 2, 0),
    k = V.length - 1,
    c = W - w.reduce((a, b) => a + b * b, 0) / W,
    t2 = k > 0 && c > 0 ? Math.max(0, (Q - k) / c) : 0,
    i2 = Q > 0 ? Math.max(0, (100 * (Q - k)) / Q) : 0;
  if (!random) return { v: m, se: Math.sqrt(1 / W), i2 };
  const u = V.map((q) => 1 / (q.se ** 2 + t2)),
    U = u.reduce((a, b) => a + b, 0);
  return { v: V.reduce((a, q, i) => a + q.v * u[i]!, 0) / U, se: Math.sqrt(1 / U), i2 };
}
type Sums = { R: T[]; all: number; se: number; i2: number; small: number; large: number; S: T[]; L: T[]; out: T[] };
function sums(g: Graph): Sums | null {
  const R = rowsOf(g);
  if (R.length < 3) return null;
  const q = (l: T[]) =>
      pool(
        l.map((r) => ({ v: lin(g, r.v), se: r.se })),
        set(g, "way", "random") === "random",
      ),
    S = R.filter((r) => r.small),
    L = R.filter((r) => !r.small),
    a = q(R);
  return {
    R,
    all: back(g, a.v),
    se: a.se,
    i2: a.i2,
    small: S.length ? back(g, q(S).v) : a.v,
    large: L.length ? back(g, q(L).v) : a.v,
    S,
    L,
    out: R.filter((r) => Math.abs(lin(g, r.v) - a.v) > 1.96 * r.se),
  };
}
const LEAN =
  /\b(?:small|smaller|smallest|large|larger|largest|bigger|biggest|tiny|precise|exact)\b(?:\W+[\w-]+){0,3}?\W+(?:trials?|studies|study|samples?|surveys?|experiments?|papers?|ones|reports?)\b|\b(?:lean\w*|lopsided|asymmetr\w+|one-sided|small[- ]study|missing|publication bias)\b/i;
/** Which studies a title is about: the ones it names first. */
const about = (t: string): "small" | "large" | null => {
  if (!LEAN.test(t)) return null;
  const w =
    /\b(small|larg|bigg)er\b(?=(?:\s\w+){0,2}\s(?:trials|studies|ones|samples|programmes|experiments|surveys))/i.exec(t)?.[1] ??
    (/^\W*(?:the )?(?:larg|bigg)/i.test(t) ? "larg" : "small");
  return /small/i.test(w) ? "small" : "large";
};
const COUNTS = ["none", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];

function build(f: Found, told: Told, t: Table, m: Material) {
  const text = wrote(m),
    rows = usable(t, f),
    gone = kept(t).length - rows.length,
    row = /\btrials?\b/i.test(`${told.rowIs ?? ""} ${text.slice(0, 1500)}`)
      ? "trial"
      : /\bstud(?:y|ies)\b/i.test(text)
        ? "study"
        : low(told.rowIs || t.rowName),
    V = rows.map((i) => ({ v: f.ratio ? Math.log(f.est.num![i]!) : f.est.num![i]!, se: seOf(f, i) })),
    show = (v: number) => number(f.ratio ? Math.exp(v) : v, 2),
    said = (v: number) => new RegExp(`(?<![\\d.])${show(v).replace("\u2212", "[-\u2212]").replace(".", "\\.")}(?!\\d)`).test(text),
    fixed = !said(pool(V, true).v) && said(pool(V, false).v),
    q = new RegExp(`\\b(\\d+|${COUNTS.slice(2).join("|")})\\s(?:\\w+\\s)?(?:smaller|smallest)\\b`, "i").exec(text)?.[1]?.toLowerCase(),
    k = q ? (COUNTS.includes(q) ? COUNTS.indexOf(q) : Number(q)) : 0,
    small = k > 1 && k < rows.length - 1 ? k : Math.floor(rows.length / 2),
    fav =
      /\b(positive|negative|above (?:0|1|zero|one)|below (?:0|1|zero|one)|higher|lower|left|right)[^.;)\n]{0,14}\bfavou?rs?\s(?:the\s)?([\w' -]{3,28}?)(?=[.,;)\n]|$)/i.exec(
        `${(t.over ?? []).join("\n")}\n${t.notes.join("\n")}\n${told.measure ?? ""}\n${m.text}`,
      ),
    // A trial whose exactness another table of theirs doesn't give was filled in by the student.
    bare = m.tables.flatMap((u) => {
      const h = u.id === t.id ? null : u.cols.find((c) => SE.test(headOf(c))),
        nm = u.cols.find((c) => !c.num && !c.made);
      return h && nm && u.n === t.n && u.n - h.gaps >= 8 && h.gaps > 0 && h.gaps < 4
        ? kept(u)
            .filter((i) => !has(h, i))
            .map((i) => squash(nm.raw[i] ?? ""))
        : [];
    });
  const known = f.name ? [...new Set(rows.map((i) => squash(f.name!.raw[i] ?? "")).filter((n) => n && !CODE.test(n) && text.includes(n)))] : [];
  const measure = squash((told.measure || f.est.say || headOf(f.est)).split(/[,;:(]/)[0]!).replace(/\s+(?:for|of|in) each \w+$/i, ""),
    x = /^(?:g|d|es|yi)$/i.test(measure) ? "Effect each found" : cap(measure);
  return finish(
    funnel,
    {
      t,
      y: ["est"],
      by: "name",
      names: { name: cap(row), est: x, se: "Standard error", ...(f.n ? { n: "People" } : {}), row, rows: plural(row, 2) },
      data: {
        rows: rows.length,
        cols: [
          ...(f.name
            ? [
                groups(
                  "name",
                  rows.map((i) => squash(f.name!.raw[i] ?? "") || null),
                ),
              ]
            : []),
          made(
            "est",
            rows.map((i) => f.est.num![i]!),
            Math.min(3, Math.max(1, f.est.dp)),
          ),
          made(
            "se",
            rows.map((i) => seOf(f, i)),
            f.se ? Math.min(4, Math.max(2, f.se.dp)) : 3,
          ),
          ...(f.n
            ? [
                made(
                  "n",
                  rows.map((i) => (has(f.n!, i) ? f.n!.num![i]! : null)),
                  0,
                ),
              ]
            : []),
        ],
      },
      set: {
        ...(f.ratio ? { ratio: true } : {}),
        ...(known.length && known.length < 4 ? { known } : {}),
        small,
        way: fixed ? "fixed" : "random",
        ...(fav ? { right: `${/^(?:neg|below|low|left)/i.test(fav[1]!) ? "<" : ">"}${squash(fav[2]!)}` } : {}),
      },
      notes: [
        `An average counts each ${row} for as much as it is exact${fixed ? "" : ", and lets them differ by more than chance"}.`,
        ...(gone
          ? [
              `${gone === 1 ? "One" : gone} of the ${plural(row, 2)} ${gone === 1 ? "has" : "have"} no standard error, so ${gone === 1 ? "it isn't" : "they aren't"} drawn.`,
            ]
          : []),
        ...(bare.length
          ? [`The standard error of ${bare.join(" and ")} is an estimate: the file has none for ${bare.length > 1 ? "them" : "it"}.`]
          : []),
      ],
    },
    { ...told, rowIs: row, rowsAre: plural(row, 2) },
    text,
  );
}

/* ---------------- drawing ---------------- */

/** "S01" and "Trial 12" are codes. "Frost 2016" is who wrote it and when. */
const CODE = /^(?![A-Z][a-z]{2,}\s(?:19|20)\d\d$)[A-Za-z]{0,8}[\s_.#-]?\d{1,4}$/;
type Lay = { x: Axis; y: (v: number) => number; deep: number; q: Sums };
function lay(g: Graph, q: Sums, left: number, right: number, top: number, foot: number, n: number): Lay {
  const deep = Math.max(...q.R.map((r) => r.se)) * 1.06,
    lo = Math.min(...q.R.map((r) => r.v), back(g, lin(g, q.all) - 1.96 * deep)),
    hi = Math.max(...q.R.map((r) => r.v), back(g, lin(g, q.all) + 1.96 * deep)),
    x = ratio(g) ? ratioScale(lo, hi, left, right, n) : plainScale(lo, hi, left, right, { zero: true, n }),
    y = scale(0, deep, top, foot);
  return { x, y, deep, q };
}
/** The one that found the most, whichever way that is. */
const furthest = (g: Graph, q: Sums): T => q.R.reduce((a, b) => (Math.abs(lin(g, b.v)) > Math.abs(lin(g, a.v)) ? b : a));
/** The shape chance would give, the average of them all, and every trial. */
function field(s: Scene, g: Graph, L: Lay, rad: number): { r: T; x: number; y: number; hot: boolean }[] {
  const { q, x, y, deep } = L,
    c = lin(g, q.all),
    hot = about(titleOf(g)),
    X = (v: number) => x.at(back(g, v)),
    P = q.R.map((r) => ({ r, x: x.at(r.v), y: y(r.se), hot: hot === null || (hot === "small") === r.small }));
  s.line("ground", `M${r1(X(c - 1.96 * deep))} ${r1(y(deep))}L${r1(X(c))} ${r1(y(0))}L${r1(X(c + 1.96 * deep))} ${r1(y(deep))}`, "gx-axis gx-gap");
  // With the averages of the smaller and the larger drawn, a third line with no name is one line too many: where the dashed ones meet says the same.
  if (!hot) s.line("guides", `M${r1(X(c))} ${r1(y(0))}V${r1(y(deep))}`, "gx-guide");
  s.marks(
    "marks",
    "soft",
    P.filter((p) => !p.hot).map((p) => [p.x, p.y]),
    rad,
    { halo: true },
  );
  s.marks(
    "finding",
    "strong",
    P.filter((p) => p.hot).map((p) => [p.x, p.y]),
    rad * 1.12,
    { halo: true },
  );
  for (const p of P) s.room.dot(p.x, p.y, 1);
  return P;
}
function draw(s: Scene, g: Graph): void {
  const q = sums(g);
  if (!q) {
    s.h = 60;
    return;
  }
  const sz = tickSize(s),
    z = s.tag,
    fav = set<string>(g, "right", ""),
    top = sz * LEAD + 16,
    foot = top + (s.phone ? 290 : 340),
    left = s.m("0.00", sz, "r") + 14,
    right = s.w - EDGE,
    L = lay(g, q, left, right, top, foot, s.phone ? 4 : 6),
    hot = about(titleOf(g));
  leftAxis(
    s,
    L.y as never,
    ticks(0, L.deep, 4).map((t) => (t.v ? t : { ...t, text: "0" })),
    left,
    right,
    g.brief || s.phone ? "Standard error" : "Standard error, the most exact at the top",
    0,
    { grid: true },
  );
  const nil = ratio(g) ? 1 : 0;
  s.line("ground", `M${r1(L.x.at(nil))} ${r1(top)}V${r1(foot)}`, "gx-axis");
  const P = field(s, g, L, s.phone ? 4.2 : 5),
    c = lin(g, q.all),
    box = { x: left + 2, y: top - 2, w: right - left - 2, h: foot - top };
  if (!hot) s.room.line([L.x.at(q.all), top], [L.x.at(q.all), foot], 1, true);
  for (const k of [-1, 1]) s.room.line([L.x.at(q.all), top], [L.x.at(back(g, c + k * 1.96 * L.deep)), foot], 1, true);
  s.room.line([L.x.at(nil), top], [L.x.at(nil), foot], 1, true);
  // Each half's own average, as an upright line over the stretch where its trials stand.
  const foots: Line[][] = [];
  if (hot && q.S.length && q.L.length)
    for (const small of [hot === "small", hot !== "small"]) {
      const l = small ? q.S : q.L,
        v = small ? q.small : q.large,
        lead = small === (hot === "small"),
        a = L.y(Math.min(...l.map((r) => r.se))) - 7,
        b = L.y(Math.max(...l.map((r) => r.se))) + 7,
        x = L.x.at(v);
      s.line(lead ? "finding>finding" : "guides", `M${r1(x)} ${r1(a)}V${r1(b)}`, `gx-l gx-run gx-s-${lead ? "strong" : "soft"} gx-level`);
      s.room.line([x, a], [x, b], 2);
      const lines = [
          { text: number(v, 2), size: s.phone ? 23 : 28, weight: "f" as const, ...(lead ? {} : { tone: "muted" as const }) },
          {
            text:
              g.brief || s.phone
                ? `average, ${l.length} ${small ? "smaller" : "larger"}`
                : `average of the ${l.length} ${small ? "smaller" : "larger"}`,
            dot: lead ? ("strong" as const) : ("soft" as const),
          },
        ],
        w = s.size(lines);
      if (s.phone) {
        foots[lead ? 0 : 1] = lines;
        continue;
      }
      // To the side it leans, level with its own trials, and out of the funnel's own lines where that is free.
      const free: { x: number; y: number }[] = [];
      for (const side of small ? [1, -1] : [1, -1]) {
        for (let dy = 0; dy <= b - a + 60 && !free.length; dy += 6)
          for (const y0 of [(a + b) / 2 - w.h / 2 + dy, (a + b) / 2 - w.h / 2 - dy])
            if (!free.length && y0 > top && y0 + w.h < foot - 2) {
              const xs = side > 0 ? [right - w.w, x + 14] : [left + 6, x - w.w - 14];
              const at = xs.find(
                (u) =>
                  u >= left &&
                  u + w.w <= right + 1 &&
                  s.room.free({ x: u, y: y0, w: w.w, h: w.h }, 5) &&
                  !P.some((p) => p.x > u - 8 && p.x < u + w.w + 8 && p.y > y0 - 8 && p.y < y0 + w.h + 8),
              );
              if (at !== undefined) free.push({ x: at, y: y0 });
            }
        if (free.length) break;
      }
      const put = free[0];
      if (put) s.write(lead ? "finding>guides" : "groups>guides", lines, put.x, put.y, "start", { halo: true });
      else s.below.push(`The ${l.length} ${small ? "smaller" : "larger"} ${many(g)} average ${number(v, 2)}.`);
    }
  if (!hot)
    near(s, "finding", s.phone ? "weighted average" : `weighted average of all ${q.R.length}`, { x: L.x.at(q.all), y: top + 16, r: 2 }, box, {
      big: number(q.all, 2),
      far: 120,
      prefer: [1, 0],
    });
  // Trials with a name a reader could look up are named: the ones the write-up speaks of, or those chance hardly explains.
  const named = P.filter(
    (p) => p.r.name && !CODE.test(p.r.name) && (hot ? set<string[]>(g, "known", []).includes(p.r.name) : q.out.includes(p.r)),
  ).slice(0, 6);
  for (const p of named) s.callout("groups", [[{ text: p.r.name, row: true }]], { x: p.x, y: p.y, r: 6 }, box, { far: 40, only: true, close: true });
  // The title's "up to 0.79" is printed at its dot.
  if (g.r.facts.some((f) => f.key === "most" && g.r.title.includes(`{${f.id}}`))) {
    const p = P.find((o) => o.r === furthest(g, q))!;
    s.callout("finding", [[{ text: number(p.r.v, dp(g)), row: true, weight: "f" }]], { x: p.x, y: p.y, r: 6 }, box, {
      far: 40,
      only: true,
      close: true,
    });
  }
  const arrow = fav
      ? fav[0] === ">"
        ? `${g.name("est")} (right favours ${fav.slice(1)})`
        : `${g.name("est")} (left favours ${fav.slice(1)})`
      : g.name("est"),
    T = L.x.ticks.filter((t) => t.v >= L.x.at.lo && t.v <= L.x.at.hi);
  s.h = footAxis(
    s,
    L.x.at,
    T.map((t) => (t.v === nil ? { ...t, text: ratio(g) ? "same" : "0" } : t)),
    foot,
    left,
    right,
    g.brief && fav ? g.name("est") : arrow,
  );
  // On a phone there is no room beside the funnel, so the two averages stand under it.
  if (foots.length) {
    const wide = foots.some((l) => s.size(l).w > s.w / 2 - 6);
    for (const [k, l] of foots.entries())
      s.write(k ? "groups>guides" : "finding", l, wide || !k ? 0 : s.w / 2 + 4, s.h + 6 + (wide && k ? s.size(foots[0]!).h + 6 : 0));
    s.h += 6 + (wide ? s.size(foots[0]!).h + s.size(foots[1]!).h + 6 : s.size(foots[0]!).h);
  }
  void z;
  under(
    s,
    `Chance alone would put 95 in 100 ${many(g)} between the dashed lines, if they all measured one thing. ${hot ? "They meet at" : "The line down the middle is"} the weighted average of all ${q.R.length}, ${number(q.all, 2)}.`,
    true,
  );
  if (fav && g.brief) under(s, `Further ${fav[0] === ">" ? "right" : "left"} favours ${fav.slice(1)}.`, true);
  answers(
    s,
    funnel,
    g,
    P.map((p): Mark => ({ x: p.x, y: p.y, k: p.r.i, shade: p.hot ? "strong" : "soft" })),
    P.filter((p) => p.hot).map((p) => p.r.i),
  );
}

export const funnel: Form = {
  id: "funnel",
  offers(t, m) {
    if (!TOPIC.test(wrote(m))) return [];
    const f = find(t);
    if (!f) return [];
    // The same trials in two tables are one picture, from the table that holds more of them.
    const n = usable(t, f).length;
    for (const u of m.tables) {
      if (u === t) continue;
      const h = find(u),
        k = h ? usable(u, h).length : 0;
      if (h && u.n === t.n && (k > n || (k === n && m.tables.indexOf(u) < m.tables.indexOf(t)))) return [];
    }
    const row = /\btrials?\b/i.test(wrote(m)) ? "trial" : "study";
    return [
      {
        form: "funnel",
        table: t.id,
        parts: {
          est: f.est.name,
          ...(f.se || f.var ? { se: (f.se ?? f.var)!.name } : { low: f.low!.name, high: f.high!.name }),
          ...(f.name ? { name: f.name.name } : {}),
        },
        says: `every ${row}'s effect against how exact it was, small and large ${plural(row, 2)} compared`,
      },
    ];
  },
  fromFile(o, told, m) {
    const t = m.tables.find((q) => q.id === o.table),
      f = t && find(t);
    return t && f && colOf(t, f.est.name)
      ? build(f, told, t, m)
      : { miss: "no effect with its standard error", ask: "Which columns have each study's effect and its standard error?" };
  },
  facts(g) {
    const q = sums(g);
    if (!q) return [];
    const out: Vouched[] = [
      { key: "small", value: q.small, dp: 2, says: `smaller small ${many(g)} averaged found pooled effect` },
      { key: "large", value: q.large, dp: 2, says: `larger large bigger ${many(g)} averaged found pooled effect` },
      { key: "all", value: q.all, dp: 2, says: `pooled overall average effect of all ${many(g)} together` },
      { key: "n", value: q.R.length, dp: 0, says: `${many(g)} in all` },
      { key: "nsmall", value: q.S.length, dp: 0, of: q.R.length, whole: "n", says: `smaller ${many(g)}` },
      { key: "nlarge", value: q.L.length, dp: 0, of: q.R.length, whole: "n", says: `larger ${many(g)}` },
      { key: "gap", value: Math.abs(q.small - q.large), dp: 2, says: "difference between the smaller and the larger" },
      { key: "out", value: q.out.length, dp: 0, of: q.R.length, whole: "n", says: `${many(g)} outside the funnel beyond chance` },
      { key: "i2", value: q.i2, dp: 0, unit: "%", says: "I squared heterogeneity of the differences beyond chance" },
      { key: "lo", value: back(g, lin(g, q.all) - 1.96 * q.se), dp: 2, says: "pooled low end of the range from" },
      { key: "hi", value: back(g, lin(g, q.all) + 1.96 * q.se), dp: 2, says: "pooled high end of the range to" },
    ];
    // "Up to 0.79" is one trial's own answer, the furthest from none.
    const far = furthest(g, q);
    out.push({ key: "most", value: far.v, dp: dp(g), says: `largest biggest highest single ${one(g)} up to as much as` });
    if (Math.min(q.small, q.large) > 0)
      out.push({
        key: "times",
        value: Math.max(q.small, q.large) / Math.min(q.small, q.large),
        dp: 1,
        says: "times as large twice double smaller larger",
      });
    return out;
  },
  draw,
  tile(s, g) {
    s.h = s.tall ?? s.w * 0.75;
    const q = sums(g);
    if (!q) return;
    const L = lay(g, q, 10, s.w - 10, 10, s.h - 10, 5),
      P = field(s, g, L, q.R.length > 40 ? 3.4 : 5);
    answers(
      s,
      funnel,
      g,
      P.map((p) => ({ x: p.x, y: p.y, k: p.r.i, shade: p.hot ? ("strong" as const) : ("soft" as const) })),
      [],
    );
  },
  count(g, short) {
    const n = rowsOf(g).length;
    return short
      ? `${n} ${many(g)}, a dot each. The higher, the more exact.`
      : `${n} ${many(g)}, one dot each: further right for a larger effect, higher up for a more exact ${one(g)}.`;
  },
  speak(g) {
    const q = sums(g);
    if (!q) return "No effects to show.";
    return `The ${q.S.length} smaller ${many(g)} average ${number(q.small, 2)} and the ${q.L.length} larger ${number(q.large, 2)}. All ${q.R.length} together average ${number(q.all, 2)}, from ${number(back(g, lin(g, q.all) - 1.96 * q.se), 2)} to ${number(back(g, lin(g, q.all) + 1.96 * q.se), 2)}, 95% sure. ${q.out.length || "None"} of them ${q.out.length === 1 ? "stands" : "stand"} outside where chance alone would put 95 in 100.`;
  },
  table(g) {
    const q = sums(g),
      R = q?.R ?? [],
      n = !!g.col("n"),
      pad = (l: string[]) => (n ? l : l.slice(0, 3));
    return {
      heads: pad([cap(one(g)), g.name("est"), "Standard error", "People"]),
      rows: q
        ? [
            pad([`All ${R.length}, average`, number(q.all, 2), number(q.se, 2), ""]),
            pad([`The ${q.S.length} smaller, average`, number(q.small, 2), "", ""]),
            pad([`The ${q.L.length} larger, average`, number(q.large, 2), "", ""]),
            ...[...R]
              .sort((a, b) => a.se - b.se)
              .slice(0, 80)
              .map((r) => pad([r.name || cap(one(g)), number(r.v, dp(g)), number(r.se, g.col("se")?.dp ?? 2), r.n === null ? "" : number(r.n, 0)])),
          ]
        : [],
    };
  },
  press(g, k) {
    const r = rowsOf(g).find((q) => q.i === k)!;
    return {
      title: r.name && !CODE.test(r.name) ? r.name : r.name ? `${cap(one(g))} ${r.name}` : cap(one(g)),
      rows: [
        { shade: "strong" as const, text: `${g.name("est")} ${number(r.v, dp(g))}` },
        { text: `Standard error ${number(r.se, g.col("se")?.dp ?? 2)}` },
        ...(r.n === null ? [] : [{ text: `${number(r.n, 0)} people, one of the ${r.small ? "smaller" : "larger"}` }]),
      ],
    };
  },
  own(g) {
    const q = sums(g);
    if (!q) return `The ${many(g)} have no effects to show`;
    return `The ${q.S.length} smaller ${many(g)} average ${number(q.small, 2)}, the ${q.L.length} larger ${number(q.large, 2)}`;
  },
  means(g, a): Fault[] {
    const q = sums(g),
      t = a.title ?? titleOf(g),
      bad = (what: string): Fault[] => [{ rule: "M11", what }];
    if (!q || q.R.length < 6)
      return [{ rule: "M7", what: "too few studies for a funnel", ask: "Which table has every study, with its effect and its standard error?" }];
    if (g.r.origin === "code") return [];
    const hot = about(t),
      // "Bigger studies put the loss lower": there the studies are the bigger ones, and not the loss.
      more =
        /\b(?:bigger|larger|stronger|higher|greater|more|better)\b(?!\W+(?:stud(?:y|ies)|trials?|samples?|surveys?|experiments?|papers?|ones?)\b)(?=(?:\W+\w+){0,4}?\W+(?:effects?|results?|gains?|benefits?|loss(?:es)?|cuts?|reductions?|declines?|increases?|rises?|risks?|differences?|drops?|falls?|falling|changes?|improvements?))|\b(?:bigger|larger|stronger|higher|greater|better)\s(?:in|among|for)\b|\b(?:exaggerat\w+|overstat\w+)\b/i.test(
          t,
        ),
      less =
        /\b(?:smaller|weaker|lower|less)\b(?!\W+(?:stud(?:y|ies)|trials?|samples?|surveys?|experiments?|papers?|ones?)\b)(?=(?:\W+\w+){0,4}?\W+(?:effects?|results?|gains?|benefits?|loss(?:es)?|cuts?|reductions?|declines?|increases?|rises?|risks?|differences?|drops?|falls?|changes?|improvements?))|\b(?:smaller|weaker|lower)\s(?:in|among|for)\b/i.test(
          t,
        ),
      no = /\b(?:no|not|n't|never|hardly|barely)\b|n't\b/i.test(t);
    if (hot && !no && more !== less) {
      const up = hot === "small" ? q.small > q.large : q.large > q.small,
        // Where a good result is below nothing, a larger effect is further below it.
        far = hot === "small" ? Math.abs(lin(g, q.small)) > Math.abs(lin(g, q.large)) : Math.abs(lin(g, q.large)) > Math.abs(lin(g, q.small));
      // "Stronger" and "weaker" are how far from no effect, whichever side the good one is.
      const force =
        /\b(?:stronger|weaker)\b/i.test(t) ||
        // Where both are below nothing, the larger loss is the one further below.
        (/\b(?:loss(?:es)?|cuts?|reductions?|declines?|drops?|falls?)\b/i.test(t) && lin(g, q.small) < 0 && lin(g, q.large) < 0);
      if (more && !far && (!up || force)) return bad("the title says those found more and they found less");
      if (less && far && (up || force)) return bad("the title says those found less and they found more");
    }
    return [];
  },
};
