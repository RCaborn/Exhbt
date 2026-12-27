import {
  wordsFor,
  cap,
  colOf,
  dark,
  finish,
  fitRows,
  footAxis,
  has,
  headed,
  kept,
  leftAxis,
  low,
  made as column,
  groups,
  number,
  r1,
  say,
  scale,
  set,
  tickSize,
  ticks,
  titleOf,
  EDGE,
  LEAD,
} from "../kit";
import { leftRoom } from "@/components/graphs/draw/plane";
import { plainName } from "../../num";
import { fit as leastSquares } from "./line";
import { answers, agrees, alikeUnits, bare, inWords, joined, mean, saysOf, specks, wordsBy, type Kind, type P } from "./shared";
import type { Col } from "../../table";
import type { Graph, Material, Offer, Scene, Table, Vouched } from "../types";

/**
 * A calibration line and what was read off it. Known amounts give the line, every injection a dot. Each unknown is read back down from the line to the amount in the
 * vial, and then multiplied by how far it had been watered down, on the same scale, so that the row it ends in is the answer.
 */
const KNOWN = /\b(?:conc(?:entration)?|standards?|known|nominal|added|amount|mass|spiked?|(?:m|\u00b5|u|n)g ?\/ ?m?l|ppm|ppb|(?:m|\u00b5|n)m)\b/i,
  SIGNAL =
    /\b(?:areas?|absorbance|abs|signal|response|intensity|counts?|peak|od ?\d*|a ?\d{3}|height|voltage|fluorescence|reading|ratio|emission)\b/i,
  DILUTE = /\b(?:dilut\w*|factor|df|watered)\b/i,
  PORTION = /\b(?:serving|portion|volume|size|glass|can|dose)\b/i,
  KIND = /\b(?:type|kind|class|role)\b/i,
  STANDARD = /^(?:std|standard|cal|calib\w*|known|s\d+|c\d+|blank)\b/i,
  NO_X = /\b(?:retention|time|wavelength)\b/i;

type Got = {
  t: Table;
  x: Col;
  ys: Col[];
  /** Rows of known amount. */ std: number[];
  u: { t: Table; name: Col; ys: Col[]; rows: number[]; dil?: Col; serve?: Col } | null;
};
/** The table of known amounts, and the unknowns in it or in another table with the same readings. */
function got(t: Table, m: Material): Got | null {
  const cs = measures2(t),
    x = cs.find((c) => (KNOWN.test(plainName(c.name)) || KNOWN.test(c.name)) && !SIGNAL.test(c.name) && !NO_X.test(c.name) && !DILUTE.test(c.name));
  if (!x) return null;
  const ys = cs.filter((c) => c !== x && SIGNAL.test(plainName(c.name)) && !DILUTE.test(c.name));
  if (!ys.length) return null;
  const type = t.cols.find(
      (c) => !c.num && (KIND.test(c.name) || (c.levels && c.levels.some((l) => /^(?:std|standards?|calibrat\w*|calibrants?)$/i.test(l)))),
    ),
    rows = kept(t),
    known = (i: number) => has(x, i) && (!type || /^(?:std|standards?|cal\w*|known|blank)/i.test(type.raw[i] ?? "")),
    std = rows.filter(known),
    lone = rows.filter((i) => !known(i) && ys.some((y) => has(y, i))),
    same = one(ys);
  if (new Set(std.map((i) => x.num![i])).size < 4) return null;
  const pts = pointsOf(x, same, std),
    f = leastSquares(pts);
  if (!f || f.r2 < 0.95 || f.b === 0) return null;
  const nameIn = (q: Table) =>
    q.cols.find((c) => !c.num && c.type !== "date" && c !== type && (c.type === "label" || c.type === "group") && new Set(c.raw).size > 1);
  if (lone.length) {
    const name = nameIn(t);
    if (name) return { t, x, ys: same, std, u: { t, name, ys: same, rows: lone, ...extra(t, [x, ...ys]) } };
  }
  for (const q of m.tables) {
    if (q === t || q.made) continue;
    const mine = same.map((y) => measures2(q).find((c) => plain(c.name) === plain(y.name))),
      first = mine.filter((c): c is Col => !!c),
      name = nameIn(q);
    if (!first.length || !name || q.n > 14 || measures2(q).some((c) => plain(c.name) === plain(x.name) && first.length && new Set(c.raw).size > 3))
      continue;
    return { t, x, ys: same, std, u: { t: q, name, ys: first, rows: kept(q), ...extra(q, first) } };
  }
  return { t, x, ys: same, std, u: null };
}
const measures2 = (t: Table): Col[] =>
    t.cols.filter((c) => !c.made && !!c.num && (c.type === "number" || (c.type === "order" && !c.levels) || c.type === "group") && t.n - c.gaps >= 3),
  plain = (s: string) =>
    plainName(s)
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "");
const extra = (t: Table, but: readonly Col[]): { dil?: Col; serve?: Col } => {
  const cs = measures2(t).filter((c) => !but.includes(c)),
    dil = headed(cs, DILUTE),
    serve = cs.find((c) => c !== dil && PORTION.test(plainName(c.name)) && c.unit && /^(?:ml|l|cl|g)$/i.test(c.unit));
  return { ...(dil ? { dil } : {}), ...(serve ? { serve } : {}) };
};
/** Readings of one thing taken over again, "Area 1", "Area 2", "Area 3", or the one that is there. */
const one = (ys: Col[]): Col[] => {
  const stem = (c: Col) => c.name.replace(/[\s_-]*(?:rep\w*|inj\w*)?[\s_-]*\d+$/i, ""),
    again = ys.filter((c) => /\d$/.test(c.name) && ys.filter((o) => stem(o) === stem(c)).length > 1);
  return (again.length ? again : ys.slice(0, 1)).slice(0, 5);
};
const pointsOf = (x: Col, ys: readonly Col[], rows: readonly number[]): P[] =>
  rows.flatMap((i) => ys.flatMap((y): P[] => (has(y, i) ? [[x.num![i]!, y.num![i]!]] : [])));

/* ---------------- asking the graph ---------------- */

type Unknown = {
  k: number;
  name: string;
  rows: number[];
  signal: number;
  read: number;
  times: number;
  is: number;
  serve: number | null;
  over: boolean;
};
type Cal = { pts: { x: number; y: number; i: number }[]; b: number; a: number; r2: number; top: number; unknowns: Unknown[] };
const CAL = new WeakMap<Graph, Cal | null>();
function calOf(g: Graph): Cal | null {
  if (CAL.has(g)) return CAL.get(g)!;
  const X = g.val("x"),
    Y = g.val("y"),
    pts = X.flatMap((x, i) => (x !== null && Y[i] !== null ? [{ x, y: Y[i]!, i }] : [])),
    f = leastSquares(pts.map((p): P => [p.x, p.y]));
  let res: Cal | null = null;
  if (f && f.b) {
    const names = g.col("name"),
      dil = g.val("dil"),
      serve = g.val("serve"),
      top = Math.max(...pts.map((p) => p.x)),
      unknowns = (names?.levels ?? [])
        .flatMap((name, k): Unknown[] => {
          const rows = X.flatMap((x, i) => (x === null && names!.v![i] === k && Y[i] !== null ? [i] : []));
          if (!rows.length) return [];
          const signal = mean(rows.map((i) => Y[i]!)),
            read = (signal - f.a) / f.b,
            times = dil[rows[0]!] ?? 1;
          return [{ k, name, rows, signal, read, times, is: read * times, serve: serve[rows[0]!] ?? null, over: read > top * 1.02 }];
        })
        .sort((a, b) => b.is - a.is);
    res = { pts, ...f, top, unknowns };
  }
  CAL.set(g, res);
  return res;
}
const dpOf = (g: Graph): number => set(g, "dp", 0),
  unitX = (g: Graph) => g.col("x")?.unit,
  sayX = (g: Graph, v: number) => say(v, dpOf(g), unitX(g));
/** What one portion holds: 313 mg/L in 250 ml is 78 mg. Only where the units say so outright. */
const portion = (g: Graph, u: Unknown): { v: number; unit: string } | null => {
  const m = /^([m\u00b5n]?g)\/L$/i.exec(unitX(g) ?? ""),
    s = g.col("serve")?.unit?.toLowerCase(),
    by = s === "ml" ? 0.001 : s === "cl" ? 0.01 : s === "l" ? 1 : 0;
  return m && by && u.serve !== null ? { v: u.is * u.serve * by, unit: m[1]! } : null;
};
const slopeDp = (b: number) =>
  Math.abs(b) >= 100 ? 0 : Math.abs(b) >= 10 ? 1 : Math.abs(b) >= 1 ? 2 : Math.min(6, 1 - Math.floor(Math.log10(Math.abs(b))) + 1);
/** The unknowns the title is about, or the one with the most in it. */
const strong = (g: Graph, c: Cal): Unknown[] => {
  const named = dark(g),
    t = titleOf(g).toLowerCase(),
    by = c.unknowns.filter((u) => u.rows.some((i) => named.includes(i)) || t.includes(u.name.toLowerCase().split(",")[0]!));
  return by.length ? by : c.unknowns.slice(0, 1);
};

/* ---------------- the form ---------------- */

export const fit: Kind = {
  offers(t, m) {
    const c = got(t, m);
    if (!c) return [];
    const says = saysOf(m),
      says1 = m.sentences.some((q) => /\b(?:calibrat\w*|standard curve|R\u00b2|R2|R-squared|straight line|standards?|linear)\b/i.test(q.text));
    if (!says1) return [];
    const f = leastSquares(pointsOf(c.x, c.ys, c.std))!;
    // An amount read off the line comes to one the write-up gives, or the line's own slope does: these are the numbers it is for.
    const ends = c.u
        ? c.u.rows.flatMap((i) => {
            const v = c.u!.ys.filter((y) => has(y, i)).map((y) => y.num![i]!);
            return v.length ? [((mean(v) - f.a) / f.b) * (c.u!.dil && has(c.u!.dil, i) ? c.u!.dil.num![i]! : 1)] : [];
          })
        : [],
      close = (v: number) =>
        says.some((w) => alikeUnits(w.unit, c.x.unit) && (agrees(v, w) || (Math.abs(v - w.v) <= Math.abs(v) * 0.015 && w.v !== 0)));
    if ((c.u && !ends.some(close)) || (!c.u && !says.some((w) => agrees(f.b, w) || (w.dp >= 2 && agrees(f.r2, w))))) return [];
    const parts: Record<string, string> = { x: c.x.name, ...Object.fromEntries(c.ys.map((y, k) => [k ? `y${k + 1}` : "y", y.name])) };
    return [
      {
        form: "curve",
        table: t.id,
        parts,
        set: { kind: "fit" },
        says: c.u
          ? `the line the known amounts make, and what each ${low(wordsFor(c.u.name))} comes to read off it`
          : `the line the known amounts make, every ${c.ys.length > 1 ? "repeat" : "reading"} a dot`,
      } satisfies Offer,
    ];
  },
  made(f, o, words, m) {
    const t = m.tables.find((q) => q.id === o.table),
      c = t && got(t, m);
    if (!t || !c) return { miss: "no line through the known amounts" };
    const u = c.u,
      notes: string[] = [],
      X: (number | null)[] = [],
      Y: number[] = [],
      who: (string | null)[] = [],
      dil: (number | null)[] = [],
      serve: (number | null)[] = [],
      gone =
        c.std.reduce((n, i) => n + c.ys.filter((y) => !has(y, i)).length, 0) +
        (u ? u.rows.reduce((n, i) => n + u.ys.filter((y) => !has(y, i)).length, 0) : 0);
    for (const i of c.std)
      for (const y of c.ys)
        if (has(y, i)) {
          X.push(c.x.num![i]!);
          Y.push(y.num![i]!);
          who.push(null);
          dil.push(null);
          serve.push(null);
        }
    if (u)
      for (const i of u.rows)
        for (const y of u.ys)
          if (has(y, i)) {
            X.push(null);
            Y.push(y.num![i]!);
            who.push(cap(u.name.raw[i]!.replace(/_/g, " ")));
            dil.push(u.dil && has(u.dil, i) ? u.dil.num![i]! : 1);
            serve.push(u.serve && has(u.serve, i) ? u.serve.num![i]! : null);
          }
    if (gone)
      notes.push(
        `${gone === 1 ? "One reading isn't" : `${gone} readings aren't`} there to use, so ${gone === 1 ? "that average is" : "those averages are"} of the others`,
      );
    const unit = c.x.unit ?? undefined,
      names = {
        x: cap(wordsFor(c.x).replace(/^conc\w*\b.*$/i, "Concentration")),
        y: cap(wordsFor(c.ys[0]!).replace(/\s?\d+$/, "")),
        name: u ? cap(wordsFor(u.name)) : "Sample",
        row: "reading",
        rows: "readings",
      };
    const data = {
        rows: X.length,
        cols: [
          column("x", X, c.x.dp, unit),
          column("y", Y, c.ys[0]!.dp, c.ys[0]!.unit),
          ...(u
            ? [
                groups("name", who),
                column("dil", dil, Math.min(3, u.dil?.dp ?? 0)),
                ...(u.serve ? [column("serve", serve, u.serve.dp, u.serve.unit)] : []),
              ]
            : []),
        ],
      },
      cal = calOf(bare({ kind: "fit" }, data));
    if (!cal) return { miss: "no line" };
    // As many decimals as the write-up gives the amounts, and no more than tells them apart.
    const says = saysOf(m),
      dps = cal.unknowns.flatMap((q) => says.filter((w) => alikeUnits(w.unit, unit) && w.v !== 0 && agrees(q.is, w)).map((w) => w.dp)),
      most = Math.max(0, ...cal.unknowns.map((q) => q.is)),
      S = { ...o.set, dp: dps.length ? Math.max(...dps) : most >= 20 ? 0 : most >= 2 ? 1 : 2 },
      over = cal.unknowns.filter((q) => q.over);
    if (over.length) notes.push(`${over.map((q) => q.name).join(" and ")} read past the last of the known amounts, where the line is a guess`);
    return finish(f, { t, data, names, set: S, notes, y: ["y"], ...(u ? { by: "name" } : {}) }, words, wordsBy(m));
  },
  facts(g) {
    const c = calOf(g);
    if (!c) return [];
    const s = strong(g, c),
      out: Vouched[] = [],
      order = [...s, ...c.unknowns.filter((u) => !s.includes(u))];
    for (const u of order) {
      out.push({ key: `is:${u.name}`, value: u.is, dp: Math.max(1, dpOf(g)), unit: unitX(g), says: `${u.name} ${inWords(g, "x")}` });
      const litre = /^(.*)\/L$/.exec(unitX(g) ?? "")?.[1];
      if (litre)
        out.push({ key: `litre:${u.name}`, value: u.is, dp: Math.max(1, dpOf(g)), unit: litre, says: `${u.name} ${inWords(g, "x")} in a litre` });
      const p = portion(g, u);
      if (p) out.push({ key: `serve:${u.name}`, value: p.v, dp: 1, unit: p.unit, says: `${u.name} in one serving can cup mug` });
      out.push({ key: `read:${u.name}`, value: u.read, dp: 1, unit: unitX(g), says: `${u.name} as read off the line diluted` });
    }
    const [a, b] = c.unknowns,
      z = c.unknowns.at(-1);
    if (a && b && z)
      out.push(
        { key: "ratio", value: a.is / b.is, dp: 1, unit: "x", says: `times ${b.name} the next` },
        { key: "ratioAll", value: a.is / z.is, dp: 0, unit: "x", says: `times ${z.name} the least` },
        { key: "gap", value: a.is - b.is, dp: dpOf(g), unit: unitX(g), says: `more than ${b.name}` },
      );
    out.push(
      { key: "slope", value: c.b, dp: slopeDp(c.b), says: `slope of the line more ${inWords(g, "y")} for each` },
      { key: "r2", value: c.r2, dp: 4, says: "R squared fit of the line" },
      { key: "crosses", value: c.a, dp: slopeDp(c.a || 1), says: "intercept where the line starts" },
      { key: "top", value: c.top, dp: g.col("x")?.dp ?? 0, unit: unitX(g), says: "highest known amount" },
      { key: "levels", value: new Set(c.pts.map((p) => p.x)).size, dp: 0, says: "known amounts standards levels" },
      { key: "n", value: c.pts.length, dp: 0, says: "injections readings dots" },
      { key: "unknowns", value: c.unknowns.length, dp: 0, says: `${low(g.name("name"))}s samples unknowns read` },
    );
    return out;
  },
  draw(f, s, g) {
    const c = calOf(g);
    if (!c) return;
    const U = c.unknowns,
      hot = strong(g, c),
      ts = tickSize(s),
      z = s.tag,
      xmax = Math.max(c.top, ...U.map((u) => u.is)),
      x0max = xmax,
      nameW = U.length ? Math.min(s.phone ? s.w * 0.36 : 250, Math.max(...U.map((u) => s.m(u.name, z, hot.includes(u) ? "b" : "r")))) + 14 : 0,
      ytop = Math.max(...c.pts.map((p) => p.y), ...U.map((u) => u.signal)),
      yt = ticks(0, ytop, 4),
      left = Math.max(leftRoom(s, yt), nameW),
      big = s.phone ? 21 : 25,
      right =
        s.w -
        (U.length
          ? Math.max(
              EDGE - 14,
              ...U.map(
                (u) => s.m(number(u.is, dpOf(g)), hot.includes(u) ? big : z, hot.includes(u) ? "f" : "b") - ((x0max - u.is) / x0max) * s.w * 0.5,
              ),
            ) + 14
          : EDGE),
      xt = ticks(0, xmax, s.phone ? 3 : 6),
      x = scale(0, xmax, left + 4, right),
      H = U.length ? (s.phone ? 150 : 190) : s.phone ? 250 : 330,
      top = z * LEAD + 14,
      foot = top + H,
      y = scale(Math.min(0, c.a), ytop, foot, top),
      plotR = Math.min(right, x(c.top) + 14),
      marks: { x: number; y: number; k: number; shade: "strong" | "soft" }[] = [];
    leftAxis(s, y, yt, left, plotR, `Machine reading, ${low(g.title("y"))}`, 0);
    // The line runs from nothing to the last known amount and no further.
    s.line("groups", `M${r1(x(0))} ${r1(y(c.a))}L${r1(x(c.top))} ${r1(y(c.a + c.b * c.top))}`, "gx-run gx-s-soft");
    const dots = c.pts.map((p): P => [x(p.x), y(p.y)]);
    specks(s, "marks", U.length ? "soft" : "strong", dots, s.phone ? 2 : 2.5);
    c.pts.forEach((p, k) => marks.push({ x: dots[k]![0], y: dots[k]![1], k: p.i, shade: "soft" }));
    if (!U.length) {
      s.h = footAxis(s, x, xt, foot, left, right, g.title("x"));
      const lines = [
          { text: `R\u00b2 ${number(c.r2, 3)}`, weight: "b" as const },
          { text: `${number(c.b, slopeDp(c.b))} more for each ${unitX(g) ?? "step"}` },
        ],
        w = s.size(lines);
      s.write("finding", lines, Math.min(right, s.w - EDGE) - w.w, foot - w.h - 12, "start");
      answers(s, f, g, marks, []);
      return;
    }
    const rowH = s.phone ? 42 : 40,
      y0 = foot + 34,
      n = U.length,
      rows = U.map((u, k) => ({ u, y: y0 + k * rowH, on: hot.includes(u) })),
      end = y0 + (n - 1) * rowH + 22;
    for (const t of xt) {
      s.line("ground", `M${r1(x(t.v))} ${r1(y0 - 18)}V${r1(end)}`, "gx-grid");
    }
    s.h = footAxis(s, x, xt, end, left, right, g.title("x"));
    for (const { u, y: Y, on } of rows) {
      const px = x(u.read),
        py = y(u.signal),
        X2 = x(u.is),
        shade = on ? ("strong" as const) : ("soft" as const);
      s.line(on ? "guides>finding" : "ground>finding", `M${r1(px)} ${r1(py)}V${r1(Y)}`, on ? "gx-lead" : "gx-grid");
      s.line(on ? "finding" : "marks", `M${r1(px)} ${r1(Y)}H${r1(X2)}`, `gx-run gx-s-${shade}`);
      s.marks(on ? "finding" : "marks", shade, [[px, py]], on ? 4 : 3.2, { halo: true });
      s.marks(on ? "finding" : "marks", shade, [[X2, Y]], on ? 5.5 : 4.5, { halo: true });
      if (u.times !== 1)
        s.add(
          on ? "finding" : "marks",
          `<circle class="gx-under gx-fill" cx="${r1(px)}" cy="${r1(Y)}" r="4.4"/><circle class="gx-ring" cx="${r1(px)}" cy="${r1(Y)}" r="3"/>`,
        );
      const name = fitRows(s, u.name, nameW - 12, on ? "b" : "r", 2);
      s.write(
        "groups",
        name.map((text) => ({ text, weight: on ? ("b" as const) : ("r" as const), row: true })),
        0,
        Y - (name.length * z * LEAD) / 2,
      );
      const times = `\u00d7${number(u.times, Number.isInteger(u.times) ? 0 : 1)}`,
        tw = s.m(times, ts, "r"),
        mid = (px + X2) / 2;
      if (u.times !== 1 && X2 - px > tw + 22)
        s.write("ground", [{ text: times, size: ts, tone: "muted" }], mid, Y - ts * LEAD - 3, "middle", { halo: true });
      s.write(
        "finding",
        [{ text: number(u.is, dpOf(g)), ...(on ? { size: big, weight: "f" as const } : { weight: "b" as const }) }],
        X2 + 10,
        Y - ((on ? big : z) * LEAD) / 2,
        "start",
        { halo: true },
      );
      marks.push({ x: X2, y: Y, k: u.rows[0]!, shade });
    }
    if (!s.phone) {
      const w = s.w - EDGE - plotR - 30;
      if (w > 150)
        s.write(
          "ground",
          note(g, c)
            .flatMap((text) => (s.m(text, ts, "r") <= w ? [text] : fitRows(s, text, (w * z) / ts, "r", 2)))
            .map((text) => ({ text, tone: "muted" as const, size: ts })),
          plotR + 30,
          top + 6,
          "start",
        );
    }
    answers(
      s,
      f,
      g,
      marks,
      hot.map((u) => u.rows[0]!),
    );
  },
  tile(f, s, g) {
    const c = calOf(g);
    if (!c) return;
    const H = s.tall ?? s.w * 0.75,
      U = c.unknowns,
      hot = strong(g, c),
      xmax = Math.max(c.top, ...U.map((u) => u.is)),
      x = scale(0, xmax, 10, s.w - 10),
      up = U.length ? H * 0.5 : H - 20,
      y = scale(Math.min(0, c.a), Math.max(...c.pts.map((p) => p.y)), up, 10),
      marks: { x: number; y: number; k: number; shade: "strong" | "soft" }[] = [];
    s.h = H;
    s.line(
      "groups",
      joined([
        [x(0), y(c.a)],
        [x(c.top), y(c.a + c.b * c.top)],
      ]),
      "gx-run gx-s-soft",
    );
    c.pts.slice(0, 60).forEach((p) => marks.push({ x: x(p.x), y: y(p.y), k: p.i, shade: "soft" }));
    if (marks.length <= 40)
      s.marks(
        "marks",
        U.length ? "soft" : "strong",
        marks.map((p): P => [p.x, p.y]),
        2.2,
      );
    U.forEach((u, k) => {
      const Y = up + 16 + (k * (H - up - 28)) / Math.max(1, U.length - 1),
        on = hot.includes(u),
        shade = on ? ("strong" as const) : ("soft" as const);
      s.line(on ? "finding" : "marks", `M${r1(x(u.read))} ${r1(Y)}H${r1(x(u.is))}`, `gx-run gx-s-${shade}`);
      s.marks(on ? "finding" : "marks", shade, [[x(u.is), Y]], on ? 4 : 3);
      marks.push({ x: x(u.is), y: Y, k: u.rows[0]!, shade });
    });
    answers(s, f, g, marks, []);
  },
  count(g, brief) {
    const c = calOf(g);
    if (!c) return "";
    const n = new Set(c.pts.map((p) => p.x)).size;
    return !c.unknowns.length
      ? `${number(c.pts.length, 0)} readings of ${n} known amounts${brief ? "." : ", a dot each."}`
      : c.unknowns.some((u) => u.times !== 1)
        ? brief
          ? "Read off the line, then multiplied back up."
          : `Dots are known amounts. Each ${low(g.name("name"))} is read off their line, then multiplied back up.`
        : `Dots are known amounts. Each ${low(g.name("name"))} is read off their line.`;
  },
  speak(g) {
    const c = calOf(g);
    if (!c) return "";
    return `A straight line through ${c.pts.length} readings of known amounts, R\u00b2 ${number(c.r2, 3)}. ${c.unknowns.length ? `${g.name("x")} read off it: ${c.unknowns.map((u) => `${u.name} ${sayX(g, u.is)}`).join(", ")}.` : `${number(c.b, slopeDp(c.b))} more ${inWords(g, "y")} for each ${unitX(g) ?? "step"}.`}`;
  },
  table(g) {
    const c = calOf(g);
    if (!c) return { heads: [], rows: [] };
    const un = unitX(g) ? `, ${unitX(g)}` : "",
      w = c.unknowns.some((u) => u.times !== 1),
      p = c.unknowns.some((u) => portion(g, u));
    if (c.unknowns.length)
      return {
        heads: [
          g.name("name"),
          g.name("y"),
          ...(w ? [`Read off the line${un}`, "Diluted by"] : []),
          `${g.name("x")}${un}`,
          ...(p ? [`In one serving, ${portion(g, c.unknowns.find((u) => portion(g, u))!)!.unit}`] : []),
        ],
        rows: c.unknowns.map((u) => [
          u.name,
          number(u.signal, 1),
          ...(w ? [number(u.read, 1), number(u.times, Number.isInteger(u.times) ? 0 : 1)] : []),
          number(u.is, dpOf(g)),
          ...(p ? [portion(g, u) ? number(portion(g, u)!.v, 0) : ""] : []),
        ]),
      };
    const by = new Map<number, number[]>();
    for (const q of c.pts) (by.get(q.x) ?? by.set(q.x, []).get(q.x)!).push(q.y);
    return {
      heads: [g.title("x"), `${g.name("y")}, average`, "The line gives"],
      rows: [...by.entries()]
        .sort((a, b) => a[0] - b[0])
        .map(([v, q]) => [number(v, g.col("x")?.dp ?? 0), number(mean(q), g.col("y")?.dp ?? 0), number(c.a + c.b * v, g.col("y")?.dp ?? 0)]),
    };
  },
  press(g, k) {
    const c = calOf(g)!,
      u = c.unknowns.find((q) => q.rows.includes(k));
    if (u) {
      const p = portion(g, u);
      return {
        title: u.name,
        rows: [
          { shade: strong(g, c).includes(u) ? "strong" : "soft", text: `${sayX(g, u.is)}` },
          { text: `${say(u.read, 1, unitX(g))} on the line${u.times !== 1 ? `, times ${number(u.times, Number.isInteger(u.times) ? 0 : 1)}` : ""}` },
          ...(p ? [{ text: `${say(p.v, 0, p.unit)} in ${say(u.serve!, 0, g.col("serve")!.unit)}` }] : []),
        ],
      };
    }
    const x = g.val("x")[k]!,
      y = g.val("y")[k]!;
    return {
      title: `Known to be ${say(x, g.col("x")?.dp ?? 0, unitX(g))}`,
      rows: [{ shade: "soft", text: `${g.name("y")} ${number(y, g.col("y")?.dp ?? 0)}` }],
    };
  },
  gone: (g) => !calOf(g),
  own(g) {
    const c = calOf(g)!,
      u = c.unknowns[0];
    return u ? `${u.name} held the most, ${sayX(g, u.is)}` : `The known amounts fall on one line, R\u00b2 ${number(c.r2, 3)}`;
  },
  means(g, a) {
    const c = calOf(g);
    if (!c) return [{ rule: "M7", what: "no line through the known amounts" }];
    const t = (a.title ?? titleOf(g)).toLowerCase(),
      U = c.unknowns;
    if (c.r2 < 0.9) return [{ rule: "M4", what: "the known amounts don't make a straight line" }];
    const top = /\b(?:held|had|has|holds|contain\w*|got) (?:the )?most\b|\bthe (?:most|highest|strongest)\b/.test(t),
      named = U.filter((u) => t.includes(u.name.toLowerCase().split(",")[0]!));
    return top && named.length === 1 && U[0] && named[0] !== U[0]
      ? [{ rule: "M11", what: `the title says ${named[0]!.name} had the most, and ${U[0].name} did` }]
      : [];
  },
};
const note = (g: Graph, c: Cal): string[] => [`Known amounts, R\u00b2 ${number(c.r2, 3)}`];
