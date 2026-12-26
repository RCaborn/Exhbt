import type { Recipe } from "@/lib/graphs/recipe";
import { EDGE, noteLine, saidTwice, under, upright } from "./kit";
import { pile, r1, radius } from "./marks";
import { stepsOf } from "./order";
import { footAxis, order, tickSize } from "./plane";
import { dateTicks, datesOf, endTicks, nice, ownEnds, scale, startsAt, ticks, undated } from "./scale";
import { LEAD, type Graph, type Line, type Scene, type Shade } from "./scene";
import { conditions, match } from "./slice";
import { cell, dateShow, number, unit, wrap } from "./text";

/** Under this many, a share is said as "3 of 8" and never as a percentage. */
const FEW = 10;
/** Whether a graph is one of these: strips with a line across them, shares, and a name for the side that counts. A file's own column headed "share" has a name in the same place. */
export const isSided = (r: Recipe): boolean =>
  r.form === "marks" && r.guide?.kind === "level" && r.guide.axis === "x" && !!r.names.share && r.facts.some((f) => f.kind === "share");
/**
 * Shares taken at a line along a scale: "64% before midnight". Every reading stands on its own scale, a strip for each
 * group, and those on the side that counts are strong in all of them. The line runs through every strip with its name over
 * it, and each share stands on its own side of it. No average is drawn: the finding is about a line, and none was given.
 */
export function sided(s: Scene, g: Graph): void {
  const r = g.r,
    vn = r.y[0]!,
    vc = g.col(vn)!,
    V = g.val(vn),
    by = g.col(r.by),
    z = tickSize(s),
    cut = g.lines()[0]!,
    facts = r.facts.filter((f) => f.kind === "share"),
    names = g.data.cols.map((c) => c.name);
  const rows: number[] = [];
  for (let i = 0; i < g.n; i++) if (V[i] !== null && (!by || by.v![i] !== null)) rows.push(i);
  const ins = facts.map((f) => match(g.data, f.where)),
    hot = (i: number) => ins.some((m) => !!m?.[i]),
    over = facts.some((f) => conditions(f.where, names)?.some((c) => c.col === vn && c.op[0] === ">")),
    vs = rows.map((i) => V[i]!);
  type Row = { name: string; k: number; is: number[]; fact?: (typeof facts)[number] };
  const sets: Row[] = by?.levels
    ? by.levels
        .map((name, k) => ({ name, k, is: rows.filter((i) => by.v![i] === k), fact: facts.find((f) => g.group(f.where) === k) }))
        .filter((q) => q.is.length)
    : [{ name: "", k: -1, is: rows, fact: facts[0] }];
  // More than two stand in the order of their shares, unless the source has them so already, they are steps of a scale, or they go in pairs: "Mill Lane, before", "Mill Lane, after".
  const pairs = new Set(sets.map((q) => q.name.replace(/, [^,]*$/, ""))).size < sets.length;
  if (sets.length > 2 && !pairs && !stepsOf(sets.map((q) => q.name))) {
    const v = sets.map((q) => q.fact?.value ?? 0),
      runs = (up: number) => v.every((a, i) => !i || up * (a - v[i - 1]!) >= 0);
    if (!runs(1) && !runs(-1)) sets.sort((p, q) => (q.fact?.value ?? 0) - (p.fact?.value ?? 0) || p.k - q.k);
  }

  // What is said at each strip: the share on the side that counts, and the count it came from by the strip's name.
  const leads = g.leads(),
    lead = (q: Row) => (leads?.length ? leads.includes(q.k) : sets.length < 3),
    whole = (q: Row) => q.fact?.of,
    counted = (q: Row) => {
      const n = whole(q);
      return n === undefined ? "" : `${number(Math.round((q.fact!.value * n) / 100))} of ${number(n)}`;
    };
  const share = (q: Row) => (!q.fact ? "" : (whole(q) ?? FEW) < FEW ? counted(q) : q.fact.text),
    count = (q: Row) =>
      !q.name || g.brief || s.tall || (whole(q) ?? FEW) < FEW ? "" : counted(q) || number(g.every(vn, by?.levels ? q.k : null).length),
    size = (q: Row) => (lead(q) ? (s.tall ? s.tag + 5 : s.phone ? 21 : 25) : s.tag + 1),
    weight = (q: Row) => (lead(q) ? ("f" as const) : ("b" as const));
  // Where the page has too many words, the counts wait for the press.
  if (g.brief && sets.some((q) => q.name && (whole(q) ?? 0) >= FEW))
    s.asides.push(
      `${sets
        .filter((q) => q.name && counted(q))
        .map((q) => `${g.called(q.name)} ${counted(q)}`)
        .join(", ")}.`,
    );
  const first = sets.find((q) => q.fact),
    alone = sets.length === 1 && !sets[0]!.name && (whole(sets[0]!) ?? 0) >= FEW ? counted(sets[0]!) : "",
    words = s.tall ? "" : [r.names.share ?? "", alone].filter(Boolean).join(", ");

  const side = !s.phone && sets.length > 1 && s.words,
    bold = (q: Row) => (sets.length < 3 || lead(q) ? ("b" as const) : ("r" as const)),
    countW = Math.max(...sets.map((q) => s.m(count(q), z, "r"))),
    nameW = side ? Math.min(170, Math.max(...sets.map((q) => s.m(g.called(q.name), s.tag, bold(q))))) + countW + 26 : 0;
  let lo = Math.min(...vs, cut),
    hi = Math.max(...vs, cut);
  const nx = s.phone ? 5 : 8,
    show = vc.type === "date" ? dateShow(vc.v!) : null,
    clock = show === "time",
    rated = show ? null : ownEnds(g.title(vn), [...vs, cut]);
  // A clock runs from a whole hour to a whole hour, or from quarter to quarter where that is all there is.
  if (clock) {
    const span = (hi - lo) * 24,
      q = (span > 3 ? 1 : span > 0.75 ? 0.25 : 1 / 12) / 24;
    lo = Math.floor(lo / q + 1e-6) * q;
    hi = Math.ceil(hi / q - 1e-6) * q;
  } else if (show) {
    const p = (hi - lo) * 0.015 || 1;
    lo -= p;
    hi += p;
  } else if (rated) [lo, hi] = rated;
  else [lo, hi] = nice(lo > 0 && lo < hi * 0.35 ? 0 : lo, hi, nx);
  if (!show && !rated && lo > 0) s.said.push(startsAt(lo, ticks(lo, hi, nx), (t) => unit(t, vc.unit)));
  const edge = s.phone ? 8 : 12,
    left = side ? nameW : edge,
    right = s.w - edge,
    x = scale(lo, hi, left, right, false);

  const room0 = s.tall && s.words ? s.tall - 54 - sets.length * (s.tag * LEAD * 2 + 26) : s.tall ? s.tall - 14 - sets.length * 14 : 0,
    rad = radius(rows.length, s.look.dot, s.phone),
    strong = rad * 1.12,
    d = 2 * rad + (rows.length < 700 ? 1.4 : rows.length > 900 ? 1 : 0.6),
    piles = sets.map((q) =>
      pile(
        q.is.map((i) => x(V[i]!)),
        d,
        (74 / Math.sqrt(sets.length)) * (s.phone ? 0.8 : 1),
      ),
    ),
    tight = s.tall ? Math.min(1, room0 / (2 * piles.reduce((a, p) => a + Math.max(rad + 2, ...p.map(Math.abs)) + rad, 0))) : 1;
  if (tight < 1)
    for (const p of piles)
      p.forEach((v, j) => {
        p[j] = v * Math.max(0.3, tight);
      });
  const reach = piles.map((p) => Math.max(rad + 2, ...p.map(Math.abs)) + rad);
  // Readings on the line itself stand whole on the side they count on: the line passes them by, never through them.
  const on = rows.find((i) => Math.abs(V[i]! - cut) <= 1e-9 * Math.max(1, Math.abs(cut))),
    way = on === undefined ? 0 : over === hot(on) ? -1 : 1,
    next = Math.min(Infinity, ...rows.map((i) => way * (x(V[i]!) - x(cut))).filter((p) => p > 0.01)),
    px = x(cut) + way * Math.min(strong + 1.5, next / 2);

  const L = s.tag * LEAD,
    low = side ? left : 0,
    high = s.w - EDGE,
    room = over ? high - px - 9 : px - 9 - low,
    numW = (q: Row) => s.m(share(q), size(q), weight(q)),
    most = Math.max(...sets.map(numW)),
    firstW = first ? numW(first) : 0;
  // Beside its number, or under it where the side that counts is narrow. Where neither fits they stand across the line, which opens for them.
  const besideW = (t: string[]) => firstW + 7 + Math.max(...t.map((l) => s.m(l, s.tag, "r"))),
    one = [words],
    below =
      !!words &&
      besideW(one) > room &&
      (() => {
        const w = wrap(words, Math.max(room, 60), s.tag, "r", s.m);
        return w.length < 3 && Math.max(most, ...w.map((l) => s.m(l, s.tag, "r"))) <= room ? w : null;
      })(),
    beside = !words || below ? null : besideW(one) <= high - low ? one : wrap(words, high - low - firstW - 7, s.tag, "r", s.m),
    W = Math.max(most, beside ? besideW(beside) : 0, ...(below || []).map((l) => s.m(l, s.tag, "r"))),
    at = over ? Math.max(low, Math.min(px + 9, high - W)) : Math.max(low, px - 9 - W);

  const title = r.guide?.name ? wrap(r.guide.name, Math.min(240, high - low), s.tag, "r", s.m) : [],
    top0 = s.words && title.length ? title.length * L + 5 : 2;
  let y = top0;
  const base: number[] = [],
    tops: number[] = [],
    sayAt: number[] = [],
    nameOf = sets.map((q) => (s.words && q.name ? wrap(g.called(q.name), side ? nameW - countW - 24 : s.w - 60, s.tag, bold(q), s.m) : []));
  sets.forEach((q, k) => {
    y += k ? 8 : 0;
    tops.push(y);
    if (!side && nameOf[k]!.length) y += L * nameOf[k]!.length + 2;
    sayAt.push(y);
    if (s.words && share(q))
      y += Math.max(size(q) * LEAD, q === first && beside ? beside.length * L : 0) + (q === first && below ? below.length * L : 0) + 3;
    base.push(y + reach[k]!);
    y += 2 * reach[k]! + (sets.length > 1 ? 10 : 2);
  });
  const foot = y + 4,
    ts = show ? dateTicks(lo, hi, nx, show) : rated ? endTicks(rated) : ticks(lo, hi, nx),
    pts = new Map<number, [number, number]>();
  sets.forEach((q, k) =>
    q.is.forEach((i, j) => {
      pts.set(i, [x(V[i]!), base[k]! - piles[k]![j]!]);
    }),
  );
  if (rows.length < 700)
    for (const t of ts)
      if (t.v >= lo && t.v <= hi && Math.abs(x(t.v) - px) > strong + 3) s.line("ground", `M${r1(x(t.v))} ${r1(top0)}V${r1(foot)}`, "gx-grid");
  s.line("ground", `M${r1(left)} ${r1(foot)}H${r1(right)}`, "gx-axis");
  const end = footAxis(s, x, ts, foot, left, right, clock ? g.name(vn) : show ? datesOf(g.name(vn), undated(lo, hi, ts, show)) : g.title(vn), {
    gap: 0,
  });
  const p = (i: number) => pts.get(i)!,
    H = rows.filter(hot);
  s.marks("marks", "soft", rows.filter((i) => !hot(i)).map(p), rad);
  s.marks("finding", "strong", H.map(p), strong, { halo: rows.length < 3000 });

  if (s.words) {
    sets.forEach((q, k) => {
      const w = bold(q),
        lines: Line[] = nameOf[k]!.map((text) => ({ text, weight: w }));
      if (lines.length) {
        const h = s.size(lines).h,
          ty = side ? base[k]! - h / 2 : tops[k]!,
          b = s.write("groups", lines, 0, ty, "start", { halo: true }),
          n = count(q);
        if (n)
          s.write(
            "groups",
            [{ text: n, size: z, tone: "muted" }],
            (lines.length > 1 ? s.m(lines.at(-1)!.text, s.tag, w) : b.x + b.w) + (side ? 7 : 5),
            ty + 1 + (h * (lines.length - 1)) / lines.length,
            "start",
            { halo: true },
          );
      }
      if (!share(q)) return;
      const c = size(q),
        b = s.write("finding", [{ text: share(q), size: c, weight: weight(q) }], at, sayAt[k]!, "start", { halo: true });
      if (q !== first) return;
      if (beside)
        s.write(
          "finding",
          beside.map((text) => ({ text })),
          b.x + firstW + 7,
          Math.max(sayAt[k]!, sayAt[k]! + c * 0.97 - s.tag * 0.97 - (beside.length - 1) * L),
          "start",
          { halo: true },
        );
      if (below)
        s.write(
          "finding",
          below.map((text) => ({ text })),
          at,
          sayAt[k]! + c * LEAD,
          "start",
          { halo: true },
        );
    });
    if (title.length) {
      const w = Math.max(...title.map((t) => s.m(t, s.tag, "r"))) / 2 + 1;
      s.write(
        "guides",
        title.map((text) => ({ text })),
        Math.max(low + w, Math.min(high - w, px)),
        0,
        "middle",
        { halo: true },
      );
    }
  }
  upright(s, "guides", px, top0, foot, "gx-guide");
  s.h = Math.max(s.h, end + 2);
  const note = g.note();
  under(s, r.note && note && !saidTwice(g) ? noteLine(g, note) : (note?.chance ?? ""));
  const nm = g.name(vn).replace(/,(?!\d).*$/, ""),
    extra = g.data.cols.filter((c) => c !== vc && c !== by && c.type !== "label" && c.v);
  s.hits = {
    x: rows.map((i) => p(i)[0]),
    y: rows.map((i) => p(i)[1]),
    shade: rows.map((i) => (hot(i) ? "strong" : "soft")),
    steps: order(rows, H.length && H.length < rows.length ? H : rows, vs, vs),
    read: (k) => {
      const i = rows[k]!,
        t = g.label(i);
      return {
        title: t || cell(vc, i, nm),
        rows: [
          ...(t || vc.type === "date"
            ? [{ text: t && vc.type !== "date" ? `${nm} ${cell(vc, i)}` : t ? cell(vc, i) : nm }]
            : nm
              ? [{ text: nm }]
              : []),
          ...(by ? [{ shade: (hot(i) ? "strong" : "soft") as Shade, text: cell(by, i) }] : []),
          ...extra.slice(0, 2).map((c) => ({ text: `${g.name(c.name).replace(/,(?!\d).*$/, "")} ${cell(c, i)}` })),
        ],
      };
    },
  };
}
