import { EDGE, noteLine, under } from "./kit";
import { r1, radius } from "./marks";
import { footAxis } from "./plane";
import { dateTicks, scale, undated } from "./scale";
import { LEAD, type Graph, type Scene } from "./scene";
import { cell, dateShow } from "./text";

/** "Every Act since 2004": all from that year on are what the title is about, where they are all of one sort. */
function since(g: Graph, V: (number | null)[], sort: (number | null)[], rows: number[]): number[] {
  const t = g.words(g.r.title),
    y = /\b(?:every|all|each)\b/i.test(t) ? /\b(?:since|from|after)\s+((?:1[4-9]|20)\d\d)\b/i.exec(t) : null;
  if (!y) return [];
  const from = Date.UTC(Number(y[1]) + (/^after/i.test(y[0]) ? 1 : 0), 0, 1) / 864e5,
    is = rows.filter((i) => V[i]! >= from - 0.5);
  return is.length > 1 && is.length < rows.length && is.every((i) => sort[i] === sort[is[0]!]) ? is : [];
}

/** Dated events of two sorts: time runs along the middle, one sort stands up from it and the other hangs down. */
export function swing(s: Scene, g: Graph): void {
  const r = g.r,
    V = g.val(r.x!),
    c = g.col(r.x)!,
    by = g.col(r.by)!,
    sort = by.v!,
    rows = Array.from({ length: g.n }, (_, i) => i)
      .filter((i) => V[i] !== null && sort[i] !== null)
      .sort((a, b) => V[a]! - V[b]!),
    line = s.tag * LEAD;
  const run = since(g, V, sort, rows),
    hot = new Set([...(g.chosen() ?? []), ...run]),
    show = dateShow(c.v!),
    lo0 = V[rows[0]!]!,
    hi0 = V[rows.at(-1)!]!,
    pad = (hi0 - lo0) * 0.02 || 1,
    lo = lo0 - pad,
    hi = hi0 + pad;
  const rad = Math.min(radius(Math.max(rows.length, 18), s.look.dot, s.phone), s.phone ? 4.6 : 5.6),
    edge = s.phone ? 8 : 12,
    x = scale(lo, hi, edge, s.w - edge),
    gap = 2 * rad + 2.2;
  // Two in the same year: the second stands one step further out.
  const step = rows.map(() => 0);
  rows.forEach((i, k) => {
    const near = rows.slice(0, k).flatMap((j, q) => (sort[j] === sort[i] && x(V[i]!) - x(V[j]!) < gap ? [step[q]!] : []));
    while (near.includes(step[k]!)) step[k]!++;
  });
  const most = (w: number) => Math.max(0, ...rows.flatMap((i, k) => (sort[i] === w ? [step[k]!] : []))),
    stem = s.tall ? Math.max(14, Math.min(40, s.tall * 0.16)) : s.phone ? 34 : 40,
    high = stem + most(0) * gap,
    deep = stem + most(1) * gap;

  // The ones picked out are named: at most the first and the last of a run, each over its own mark, the later one higher.
  const dark = rows.filter((i) => hot.has(i)),
    told = s.words ? [...(g.chosen() ?? [])].filter((i) => rows.includes(i)).sort((a, b) => V[a]! - V[b]!) : [],
    ends = told.length ? told : s.words && dark.length ? [...new Set([dark[0]!, dark.at(-1)!])] : [];
  const tags = ends.map((i) => {
      const w = s.m(g.label(i), s.tag, "b"),
        px = x(V[i]!),
        room = s.w - EDGE - px - 6;
      return {
        i,
        w,
        px,
        end: px - 6 - w >= 0 && (room < w || ends.some((o) => o !== i && sort[o] === sort[i] && x(V[o]!) > px && x(V[o]!) < px + w + 12)),
        lane: 0,
      };
    }),
    lanes = [0, 0];
  for (const w of [0, 1]) {
    const mine = tags.filter((q) => sort[q.i] === w);
    mine.forEach((q, k) => {
      q.lane = k;
    });
    lanes[w] = mine.length;
  }
  // The name of a sort has the outer corner to itself, level with the lowest name where that leaves it room.
  const names = by.levels!.map((n) => g.called(n, by.name)),
    wide = names.map((n) => s.m(n, s.tag, "b")),
    share = [0, 1].map((w) => {
      const low = tags.find((q) => sort[q.i] === w && q.lane === 0);
      return !low || (low.end ? low.px - 6 - low.w : low.px + 6) > wide[w]! + 14;
    }),
    rowsOf = (w: number) => (s.words ? Math.max(1, lanes[w]!) + (share[w] ? 0 : 1) : 0);
  const top = s.head + 2 + rowsOf(0) * (line + 5),
    mid = top + (s.words ? 4 : rad + 1) + high,
    foot = mid + deep + (s.words ? 6 : rad + 1),
    low = foot + rowsOf(1) * (line + 5);
  const at = (i: number): [number, number] => {
      const k = step[rows.indexOf(i)]!;
      return [x(V[i]!), sort[i] === 0 ? mid - stem - k * gap : mid + stem + k * gap];
    },
    ts = dateTicks(lo, hi, s.phone ? 5 : 8, show);
  for (const t of ts) s.line("ground", `M${r1(x(t.v))} ${r1(mid - 3)}v6`, "gx-tick");
  s.line("ground", `M${r1(edge)} ${r1(mid)}H${r1(s.w - edge)}`, "gx-axis");
  for (const want of [false, true]) {
    const d = rows
      .filter((i) => hot.has(i) === want)
      .map((i) => {
        const [a, b] = at(i);
        return `M${r1(a)} ${r1(mid)}V${r1(b + (b < mid ? rad : -rad))}`;
      })
      .join("");
    if (d) s.line(want ? "finding" : "marks", d, `gx-hair gx-s-${want ? "strong" : "soft"}`);
  }
  s.marks("marks", "soft", rows.filter((i) => !hot.has(i)).map(at), rad);
  s.marks("finding", "strong", dark.map(at), rad * 1.12, { halo: true });
  for (const i of rows) {
    const [a, b] = at(i);
    s.room.hold({ x: a - rad, y: b - rad, w: 2 * rad, h: 2 * rad }, "mark");
  }
  if (s.words) {
    const y0 = (w: number, lane: number) => (w === 0 ? top - (lane + 1) * (line + 5) : foot + 5 + lane * (line + 5));
    names.forEach((n, w) =>
      s.write(
        "groups>marks",
        [{ text: n, weight: dark.length && !dark.some((i) => sort[i] === w) ? "r" : "b" }],
        0,
        share[w] ? y0(w, 0) : y0(w, Math.max(1, lanes[w]!)),
        "start",
        { halo: true },
      ),
    );
    for (const q of tags) {
      const w = sort[q.i]!,
        [a, b] = at(q.i),
        ty = y0(w, q.lane);
      s.line("finding", w === 0 ? `M${r1(a)} ${r1(ty + 3)}V${r1(b - rad - 3)}` : `M${r1(a)} ${r1(b + rad + 3)}V${r1(ty + line - 3)}`, "gx-lead");
      s.write("finding", [{ text: g.label(q.i), weight: "b" }], a + (q.end ? -6 : 6), ty, q.end ? "end" : "start", { halo: true });
    }
  }
  const end = footAxis(s, x, ts, low, edge, s.w - edge, undated(lo, hi, ts, show), { gap: 0 }),
    note = s.words ? g.note() : null,
    on = g.noted()?.rows.find((i) => rows.includes(i));
  s.h = Math.max(s.h, end + 2);
  if (note) {
    const t = noteLine(g, note);
    under(
      s,
      on !== undefined && t && !t.toLowerCase().includes(g.label(on).toLowerCase()) ? `${g.label(on)}: ${t.charAt(0).toLowerCase()}${t.slice(1)}` : t,
    );
  }
  s.hits = {
    x: rows.map((i) => at(i)[0]),
    y: rows.map((i) => at(i)[1]),
    shade: rows.map((i) => (hot.has(i) ? "strong" : "soft")),
    steps: rows.map((_, k) => k),
    read: (k) => ({
      title: g.label(rows[k]) || cell(c, rows[k]),
      rows: [{ text: cell(c, rows[k]) }, { shade: hot.has(rows[k]!) ? "strong" : "soft", text: cell(by, rows[k]) }],
    }),
  };
}
