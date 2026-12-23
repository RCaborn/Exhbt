import { r1, radius } from "./marks";
import { footAxis, frame, heart, leftAxis, leftRoom, order, seg, tickSize } from "./plane";
import { dateTicks, scale, ticks } from "./scale";
import type { Graph, Line, Scene, Shade } from "./scene";
import { conditions, match, stretch } from "./slice";
import { cell, dateShow, number, wrap } from "./text";
import { PLOT_LIMITS } from "@/lib/graphs/limits";

const short = (s: string) => s.replace(/,(?!\d).*$/, "");

/** `shares`: a share for each group, always with what it is a share of. Forty or fewer cases are drawn one by one. */
type Cell = { x: number; k: number; a: number; b: number; i: number };
/** Each group's count and what it is out of. The picture and the hidden table are both made from these. */
export function shareCells(g: Graph): Cell[] {
  const r = g.r,
    part = g.col(r.y[0])!,
    whole = g.col(r.y[1]),
    by = g.col(r.by);
  const cells: Cell[] = [],
    X = g.val(r.x!);
  if (whole) {
    const A = g.val(r.y[0]),
      B = g.val(r.y[1]);
    for (let i = 0; i < g.n; i++) if (X[i] !== null && A[i] !== null && B[i]) cells.push({ x: X[i]!, k: by ? by.v![i]! : 0, a: A[i]!, b: B[i]!, i });
  } else {
    // One yes/no row per case, counted here.
    const yes = part.levels!.findIndex((l) => /^(yes|y|true|1|found|passed|allowed)$/i.test(l)),
      hit = yes < 0 ? part.levels!.length - 1 : yes,
      m = new Map<string, Cell>();
    for (let i = 0; i < g.n; i++) {
      if (X[i] === null || part.v![i] === null) continue;
      const k = by ? by.v![i]! : 0,
        key = `${X[i]}|${k}`,
        c = m.get(key) ?? m.set(key, { x: X[i]!, k, a: 0, b: 0, i }).get(key)!;
      c.b++;
      if (part.v![i] === hit) c.a++;
    }
    cells.push(...m.values());
  }
  return cells;
}

/** Groups the marked share joins, "50 or more" over two ages: which they are, and what they come to together. */
function joint(g: Graph): { at: Set<number>; text: string } | null {
  const f = g.fact(g.r.mark),
    cs =
      f?.kind === "share"
        ? (conditions(
            f.where,
            g.data.cols.map((c) => c.name),
          ) ?? [])
        : [],
    drawn2 = new Set([g.r.x, ...g.r.y, g.r.by]),
    c = cs.find((q) => !drawn2.has(q.col) && g.data.cols.some((k) => k.name === q.col && k.levels));
  if (!f || !c || !f.of) return null;
  const rows = match(g.data, `${c.col} = ${c.value}`),
    X = g.val(g.r.x!),
    at = new Set<number>();
  rows?.forEach((ok, i) => {
    if (ok && X[i] !== null) at.add(X[i]!);
  });
  if (at.size < 2) return null;
  const cells = shareCells(g).filter((q) => at.has(q.x)),
    a = cells.reduce((n, q) => n + q.a, 0),
    b = cells.reduce((n, q) => n + q.b, 0);
  return b ? { at, text: `${c.value.charAt(0).toUpperCase()}${c.value.slice(1)}: ${f.text}, ${number(a)} of ${number(b)}` } : null;
}
export function shares(s: Scene, g: Graph) {
  const r = g.r,
    xc = g.col(r.x)!,
    by = g.col(r.by);
  const cells = shareCells(g);
  const kinds = [...new Set(cells.map((c) => c.x))].sort((a, b) => a - b);
  if (kinds.length > 8) return across(s, g, cells);

  const mark = g.fact(r.mark),
    both = joint(g),
    hotX = both ? null : mark?.where ? stretch(g.data, mark.where, r.x!) : null,
    at0 = r.strong ? g.lead(null, r.x!) : null,
    hot = (c: Cell) =>
      both
        ? both.at.has(c.x)
        : r.strong === ""
          ? false
          : at0 !== null && xc.levels
            ? c.x === at0
            : hotX
              ? c.x >= hotX[0] && c.x <= hotX[1]
              : c.x === kinds[kinds.length - 1];
  const name = (v: number) => (xc.levels ? g.called(xc.levels[v], r.x!) : xc.type === "date" ? String(v) : `${short(g.name(r.x))} ${number(v)}`);
  const single = Math.max(...cells.map((c) => c.b)) <= 40,
    side = !s.phone,
    nameW = side ? Math.min(180, Math.max(...kinds.map((v) => s.m(name(v), s.tag + 1, "b")))) + 24 : 0;
  // The big figure is the one the words use: "70%" where they give a share, with the count it stands for beside it.
  const words = `${r.title} ${r.note ?? ""}`,
    rate = r.stated.find(
      (q) =>
        words.includes(`{${q.id}}`) &&
        q.unit === "%" &&
        cells.some(
          (c) =>
            Math.abs((100 * c.a) / c.b - q.value) < 0.51 &&
            number((100 * c.a) / c.b, (q.text.split(".")[1] ?? "").replace(/\D/g, "").length) === q.text.replace(/\s*%$/, ""),
        ),
    );
  const told =
      [mark, ...(mark?.parts ?? []).map((id) => g.fact(id)), ...r.facts.filter((f) => words.includes(`{${f.id}}`))].find((f) => f?.kind === "share") ?? rate,
    pc = !!told && cells.every((c) => c.b >= 10),
    dps = told?.text.split(".")[1]?.match(/^\d+/)?.[0].length ?? 0;
  const large = (c: Cell) => (pc ? `${number((100 * c.a) / c.b, dps)}%` : String(c.a)),
    rest = (c: Cell) => (pc ? `${c.a} of ${c.b}` : `of ${c.b}`);
  // A rate is printed as finely as the words give it: 58.9% in the title isn't 59% in the picture.
  const used = new Set([r.mark, ...[...`${r.title} ${r.note ?? ""}`.matchAll(/\{(\w+)\}/g)].map((q) => q[1])]),
    fine = Math.max(0, ...[...r.facts, ...r.stated].filter((q) => used.has(q.id)).map((q) => /^\d+(?:\.(\d+))?%$/.exec(q.text)?.[1]?.length ?? 0));
  // Where the title gives the counts themselves, "165 against 120", they are what is printed.
  const counted = !fine && [...r.title.matchAll(/\{(\w+)\}/g)].filter((q) => g.fact(q[1])?.kind === "count").length > 1,
    plainly = (c: Cell) => (counted || c.b < PLOT_LIMITS.shareRows ? `${number(c.a)} of ${number(c.b)}` : `${number((100 * c.a) / c.b, fine)}%`);
  const big = s.phone ? 25 : 30,
    endW = Math.max(...cells.map((c) => (single ? s.m(large(c), big, "f") + s.m(` ${rest(c)}`, s.tag, "r") : s.m(plainly(c), s.tag, "b")))) + 18;
  const left = nameW,
    right = s.w - endW,
    hits = { x: [] as number[], y: [] as number[], shade: [] as Shade[], cell: [] as Cell[], full: [] as boolean[] };
  let y = s.head + 6;
  const said = g.note(),
    label =
      [said && [said.big, said.text].filter(Boolean).join(" "), said?.chance].filter(Boolean).join(". ") ||
      (/^count$/i.test(short(g.name(r.y[0]))) ? "" : short(g.name(r.y[0])) + (r.y[1] ? `, of ${short(g.name(r.y[1])).toLowerCase()}` : ""));
  if (single) {
    // Each case is a mark: filled if it counts, open if not. Rows wrap in tens.
    const most = Math.max(...cells.map((c) => c.b)),
      per = Math.min(most, s.phone ? 10 : 20),
      step = Math.min(s.phone ? 30 : 50, (right - left) / per),
      R = Math.min(step * 0.33, 15),
      numX = side ? Math.min(s.w - endW + 14, left + per * step + 14) : Math.min(s.w - endW + 14, left + per * step + 14),
      numW = Math.max(...cells.map((c) => s.m(large(c), big, "f")));
    for (const v of kinds)
      for (const c of cells.filter((q) => q.x === v)) {
        if (!side) {
          s.write("marks", [{ text: name(v), weight: "b", size: s.tag + 1 }], 0, y);
          y += s.tag * 1.24 + 10;
        }
        const lines = Math.ceil(c.b / per),
          tall = Math.max(lines * step, s.words ? big * 1.2 : 0),
          mid = y + tall / 2,
          first = mid - (lines * step) / 2;
        if (side)
          s.write(
            "marks",
            wrap(name(v), nameW - 16, s.tag + 1, "b", s.m).map((text) => ({ text, weight: "b", size: s.tag + 1 })),
            0,
            mid - s.tag * 0.65,
          );
        const at = Array.from({ length: c.b }, (_, i): [number, number] => [left + R + 2 + (i % per) * step, first + step / 2 + Math.floor(i / per) * step]);
        at.forEach(([a, b], i) => {
          hits.x.push(a);
          hits.y.push(b);
          hits.shade.push(i < c.a ? (hot(c) ? "strong" : "soft") : "quiet");
          hits.cell.push(c);
          hits.full.push(i < c.a);
        });
        s.add(
          "marks",
          at
            .slice(c.a)
            .map(([a, b]) => `<circle class="gx-open" cx="${r1(a)}" cy="${r1(b)}" r="${r1(R - 0.8)}"/>`)
            .join(""),
        );
        s.marks(hot(c) ? "finding" : "marks", hot(c) ? "strong" : "soft", at.slice(0, c.a), hot(c) ? R : R);
        const w = numW;
        s.write(hot(c) ? "finding" : "marks", [{ text: large(c), size: big, weight: "f" }], numX + w, mid - big * 0.62, "end");
        s.write("marks", [{ text: rest(c) }], numX + w + 6, mid - big * 0.62 + big * 0.97 - s.tag * 0.97);
        y += tall + (s.phone ? 16 : 20);
      }
    if (s.words && both) {
      const t = wrap(both.text, s.w - left, s.tag, "b", s.m);
      s.write(
        "finding",
        t.map((text) => ({ text, weight: "b" as const })),
        left,
        y,
      );
      y += t.length * s.tag * 1.24 + 6;
    }
    if (s.words && label) {
      const t = wrap(label, s.w - left, s.tag, "r", s.m);
      s.write(
        "finding",
        t.map((text) => ({ text })),
        left,
        y,
      );
      y += t.length * s.tag * 1.24 + 4;
    }
    s.h = y;
  } else {
    const x = scale(0, 100, left + 6, right - 4),
      R = radius(12, s.look.dot, s.phone) * 1.3,
      rows = kinds.length,
      step = s.phone ? 58 : 46;
    const foot = y + rows * step;
    for (const t of [0, 50, 100]) s.line("ground", `M${r1(x(t))} ${r1(y)}V${r1(foot)}`, "gx-grid");
    kinds.forEach((v, row) => {
      const cy = y + row * step + (s.phone ? 38 : 24),
        cs = cells.filter((q) => q.x === v),
        pts = cs.map((c): [number, number] => [x((100 * c.a) / c.b), cy]);
      s.write("ground", [{ text: name(v), weight: "b" }], 0, side ? cy - s.tag * 0.62 : cy - 14 - s.tag * 1.24);
      s.line("ground", `M${r1(x(0))} ${r1(cy)}H${r1(x(100))}`, "gx-axis");
      if (pts.length > 1) s.line("guides", `M${r1(pts[0][0])} ${r1(cy)}H${r1(pts[1][0])}`, "gx-run gx-ink");
      cs.forEach((c, k) => {
        const h = by ? c.k === by.levels!.length - 1 : hot(c);
        s.marks(h ? "finding" : "marks", h ? "strong" : "soft", [pts[k]], R * (h ? 1.2 : 1), { halo: true });
        hits.x.push(pts[k][0]);
        hits.y.push(cy);
        hits.shade.push(h ? "strong" : "soft");
        hits.cell.push(c);
        hits.full.push(true);
      });
      const c = cs[cs.length - 1],
        t = plainly(c);
      s.write(hot(c) ? "finding" : "marks", [{ text: t, weight: "b" }], s.w, cy - s.tag * 0.62, "end");
    });
    s.h = footAxis(
      s,
      x,
      [0, 50, 100].map((v) => ({ v, text: `${v}%` })),
      foot,
      left,
      right,
      label,
      { gap: 0 },
    );
    if (s.words && both) {
      const t = wrap(both.text, s.w - left, s.tag, "b", s.m);
      s.write(
        "finding",
        t.map((text) => ({ text, weight: "b" as const })),
        left,
        s.h + 8,
      );
      s.h += 8 + t.length * s.tag * 1.24 + 4;
    }
  }
  s.hits = {
    x: hits.x,
    y: hits.y,
    shade: hits.shade,
    steps: single ? cells.map((c) => hits.cell.findIndex((q, k) => q === c && hits.full[k] === c.a > 0)).filter((k) => k >= 0) : hits.x.map((_, i) => i),
    read: (k) => {
      const c = hits.cell[k];
      return {
        title: `${number(c.a)} of ${number(c.b)}`,
        rows: [
          { text: name(c.x) + (by ? `, ${by.levels![c.k]}` : "") },
          ...(single ? [{ shade: hits.shade[k], text: hits.full[k] ? short(g.name(r.y[0])) : "Not this one" }] : []),
        ],
      };
    },
  };
}

/** Many groups in order (weeks, years): the shares run across, two series joined at each step. */
function across(s: Scene, g: Graph, cells: { x: number; k: number; a: number; b: number; i: number }[]) {
  const r = g.r,
    xc = g.col(r.x)!,
    by = g.col(r.by),
    z = tickSize(s),
    show = xc.type === "date" ? dateShow(xc.v!) : null;
  const share = (c: { a: number; b: number }) => (100 * c.a) / c.b,
    names = by?.levels?.map((n) => g.called(n)) ?? [""],
    xs = cells.map((c) => c.x),
    lo = Math.min(...xs),
    hi = Math.max(...xs);
  const low = Math.min(...cells.map(share)),
    from = low < 35 ? 0 : Math.min(80, 20 * Math.floor((low - 4) / 20));
  if (from) s.said.push(`The upright scale starts at ${from}%`);
  const yt = ticks(from, 100, 4).map((t) => ({ v: t.v, text: `${t.text}%` })),
    left = leftRoom(s, yt),
    steps = (r.steps ?? []).map((id) => g.fact(id)).filter((f) => !!f);
  const right = s.w - 6,
    title = r.names.share ?? `${short(g.name(r.y[0]))}, share of ${short(g.name(r.y[1])).toLowerCase()}`;
  const top = (s.words ? wrap(title, right, z, "r", s.m).length * z * 1.24 + 14 : 4) + s.head,
    high = s.tall ? s.tall - top - (s.words ? 52 : 6) : s.phone ? 250 : 310,
    foot = top + high;
  const pad = ((hi - lo) / kindsOf(xs)) * 0.6,
    x = scale(lo - pad, hi + pad, left, right),
    y = scale(from, 100, foot, top);
  leftAxis(s, y, yt, left, right, title, 0, { grid: true });
  frame(s, left, top, right, foot);
  const end = footAxis(
    s,
    x,
    show ? dateTicks(lo, hi, s.phone ? 5 : 8, show) : ticks(lo, hi, s.phone ? 5 : 8, true).filter((t) => t.v >= lo),
    foot,
    left,
    right,
    g.title(r.x!),
  );
  const rad = radius(cells.length, s.look.dot, s.phone) * 1.1,
    strong = names.length - 1,
    at = cells.map((c): [number, number] => [x(c.x), y(share(c))]);
  if (names.length === 2) {
    const d: string[] = [];
    for (const v of new Set(xs)) {
      const p = cells.filter((c) => c.x === v);
      if (p.length === 2) {
        const a = y(share(p[0])),
          b = y(share(p[1]));
        for (let q = Math.min(a, b); q < Math.max(a, b); q += 8) s.room.dot(x(v), q);
      }
      if (p.length === 2) d.push(`M${r1(x(v))} ${r1(y(share(p[0])))}V${r1(y(share(p[1])))}`);
    }
    s.line("groups", d.join(""), "gx-hair gx-s-soft");
  }
  at.forEach(([a, b], i) => {
    s.room.dot(a, b, 3);
    if (cells.length < 80) s.room.hold({ x: a - rad, y: b - rad, w: 2 * rad, h: 2 * rad }, "mark");
    void i;
  });
  s.marks(
    "marks",
    "soft",
    at.filter((_, i) => names.length > 1 && cells[i].k !== strong),
    rad,
  );
  s.marks(
    "groups",
    "strong",
    at.filter((_, i) => names.length < 2 || cells[i].k === strong),
    rad * 1.1,
    { halo: true },
  );
  const all = { x: left + 2, y: s.words ? z * 1.24 + 4 : 0, w: right - left - 2, h: foot - z * 1.24 - 8 };
  if (r.guide?.kind === "level" && r.guide.axis === "x")
    upright(s, x(g.value(r.guide.at)!.value), top - s.head, foot, r.guide.name ?? g.value(r.guide.at)!.text, all);
  const label = levels(s, g, steps, x, y, [lo - pad * 0.7, hi + pad * 0.7], all);
  const picked = g.picked(),
    hot = cells.map((_, i) => i).filter((i) => picked?.[cells[i].i]),
    note = g.note();
  if (note) {
    const c = heart((hot.length ? hot : cells.map((_, i) => i)).map((i) => at[i]));
    const max = s.phone ? 130 : 190;
    s.callout("finding", [s.noteLines(note, max), s.noteLines(note, max * 1.5)], { x: c[0], y: c[1], r: rad + 2 }, all, { must: true, far: 330 });
  }
  label();
  if (s.words && names.length > 1)
    names.forEach((n, k) => {
      const pts = at.filter((_, i) => cells[i].k === k),
        say = `The ${k === strong ? "darker" : "lighter"} marks are ${n}`,
        v = s.named(n),
        spot =
          pts
            .map((p) => ({ p, b: s.room.place([s.size(v[0])], { x: p[0], y: p[1], r: rad }, all, { near: 6, far: 200, line: true, clean: true }) }))
            .filter((q) => q.b)
            .sort((a, b) => a.b!.long - b.b!.long)[0]?.p ?? pts[0];
      s.callout("groups", v, { x: spot[0], y: spot[1], r: rad }, all, { far: 200, near: 6, must: true, loose: true, say });
    });
  s.h = end + 2;
  s.hits = {
    x: at.map((p) => p[0]),
    y: at.map((p) => p[1]),
    shade: cells.map((c) => (c.k === strong || names.length < 2 ? "strong" : "soft")),
    steps: order(
      cells.map((_, i) => i),
      hot.length ? hot : cells.map((_, i) => i),
      xs,
      cells.map(share),
    ),
    read: (k) => {
      const c = cells[k];
      return {
        title: `${number(share(c), 0)}%`,
        rows: [
          { text: `${number(c.a)} of ${number(c.b)}` },
          { text: xc.type === "date" ? cell(xc, c.i) : `${short(g.name(r.x))} ${number(c.x)}` },
          ...(by ? [{ shade: (c.k === strong ? "strong" : "soft") as Shade, text: by.levels![c.k] }] : []),
        ],
      };
    },
  };
}
const kindsOf = (v: number[]) => Math.max(1, new Set(v).size - 1);

/**
 * Level lines: each fact's value drawn over the stretch of rows it describes, and printed on it.
 * The lines are drawn at once; the words come when the returned function is called, after the note.
 * Where rows in between don't belong to it, the line breaks, so it never covers what it leaves out.
 */
export function levels(
  s: Scene,
  g: Graph,
  facts: { value: number; text: string; where?: string; cols?: string[]; kind?: string }[],
  x: (v: number) => number,
  y: (v: number) => number,
  span: [number, number],
  all: { x: number; y: number; w: number; h: number },
  margin?: number,
): () => void {
  const X = g.val(g.r.x!),
    every = [...new Set(X.filter((v): v is number => v !== null))].sort((a, b) => a - b),
    half = every.length > 1 ? 0.42 * Math.min(...every.slice(1).map((v, i) => v - every[i])) : 0;
  const done: { text: string; name: string; pts: [number, number][]; boxes: (typeof all)[] }[] = [],
    several = g.r.y.length > 1 && new Set(facts.map((f) => f.cols?.[0])).size > 1;
  for (const f of facts) {
    const m = f.where ? match(g.data, f.where) : null,
      on = new Set(X.filter((v, i) => v !== null && (!m || m[i]))),
      runs: [number, number][] = [];
    every.forEach((v, i) => {
      if (!on.has(v)) return;
      if (i && on.has(every[i - 1])) runs[runs.length - 1][1] = v;
      else runs.push([v, v]);
    });
    if (!runs.length) continue;
    const ends = runs.map(([p, q]): [number, number] => [x(Math.max(span[0], p - half)), x(Math.min(span[1], q + half))]),
      d = ends.map(([p, q]) => `M${r1(p)} ${r1(y(f.value))}H${r1(q)}`).join("");
    s.line("guides", d, "gx-level-back");
    s.line("guides", d, "gx-level");
    const pts = ends.flatMap(([p, q]) => seg([p, y(f.value)], [q, y(f.value)], Math.max(4, Math.round((q - p) / 9))));
    for (const [p, w] of pts) s.room.hold({ x: p - 4, y: w - 1.5, w: 8, h: 3 }, "line");
    // Its words stay over its own stretch, so nobody reads them against the wrong part.
    const boxes = [...ends]
      .sort((a, b) => b[1] - b[0] - (a[1] - a[0]))
      .filter(([p, q]) => q - p > 50)
      .map(([p, q]) => ({ ...all, x: Math.max(all.x, p), w: Math.min(all.x + all.w, q) - Math.max(all.x, p) }));
    done.push({ text: f.text, name: several && f.cols ? short(g.name(f.cols[0])) : "", pts, boxes: [...(boxes.length ? boxes : [all]), all] });
  }
  const label = () => {
    if (margin && s.words) {
      // One line per measure: each is named where it ends, in the margin kept for it, pushed apart if they are close.
      const e = done
        .map((q) => {
          const lines: Line[] = [
            { text: q.text, size: s.phone ? 17 : 22, weight: "f" },
            ...wrap(q.name, s.phone ? 74 : 110, s.tag, "b", s.m).map((text) => ({ text, weight: "b" as const })),
          ];
          return { lines, h: s.size(lines).h, y: q.pts[0][1] - (s.phone ? 17 : 22) * 0.62 };
        })
        .sort((a, b) => a.y - b.y);
      for (let i = 1; i < e.length; i++) {
        const over = e[i - 1].y + e[i - 1].h + 6 - e[i].y;
        if (over > 0) {
          e[i - 1].y -= over * 0.6;
          e[i].y += over * 0.4;
        }
      }
      for (const q of e) s.write("guides", q.lines, margin, q.y);
    } else
      for (const q of done) {
        const size = s.phone ? 17 : 20,
          lines: Line[] = [{ text: q.text, size, weight: "f" }, ...(q.name ? [{ text: q.name, weight: "b" as const }] : [])],
          mid = q.pts[Math.floor(q.pts.length / 2)];
        if (!s.words) continue;
        // On the line where it is clear of every mark, or off the marks with a hairline to it.
        const put = q.boxes.slice(0, -1).some((box) => {
          const own = q.pts.filter(([a]) => a >= box.x - 1 && a <= box.x + box.w + 1);
          if (s.along("guides", lines, own, box, { gap: 5, clean: true })) return true;
          const spots = own
            .filter((_, i) => i % 3 === 0)
            .map((p) => ({ p, b: s.room.place([s.size(lines)], { x: p[0], y: p[1], r: 2 }, box, { near: 8, far: 200, line: true, clean: true }) }))
            .filter((k) => k.b);
          if (!spots.length) return false;
          const best = spots.reduce((a, b) => (b.b!.long < a.b!.long ? b : a)).p;
          return !!s.callout("guides", [lines], { x: best[0], y: best[1], r: 2 }, box, { near: 8, far: 200 });
        });
        if (!put && !s.last) {
          s.want = 20;
          s.asks++;
          continue;
        }
        if (!put)
          void (
            s.along("guides", lines, q.pts, q.boxes[0]) ?? s.callout("guides", [lines], { x: mid[0], y: mid[1], r: 2 }, all, { near: 8, far: 200, must: true })
          );
      }
  };
  const kinds = new Set(facts.map((f) => f.kind));
  if (done.length && kinds.size === 1) {
    const k = [...kinds][0],
      w = k === "mean" ? "average" : k === "median" ? "median" : k === "share" ? "share" : "";
    if (w) s.said.push(several ? `Thick lines are the ${w}s` : done.length > 1 ? `Thick lines show the ${w} of each part` : `The thick line is the ${w}`);
  }
  return label;
}

/** A moment marked across the whole plot, named at its head. */
export function upright(s: Scene, px: number, top: number, foot: number, text: string, all: { x: number; y: number; w: number; h: number }) {
  s.line("guides", `M${r1(px)} ${r1(top)}V${r1(foot)}`, "gx-guide");
  for (const [a, b] of seg([px, top], [px, foot], 60)) s.room.hold({ x: a - 1, y: b - 2, w: 2, h: 5 }, "line");
  s.callout(
    "guides",
    [[{ text }], wrap(text, 96, s.tag, "r", s.m).map((t) => ({ text: t }))],
    { x: px, y: top + 10, r: 2 },
    { ...all, y: Math.min(all.y, top) },
    {
      line: false,
      near: 4,
      far: 80,
      prefer: [-1, 0],
      must: true,
      say: `The upright line is ${/^[A-Z][a-z]/.test(text) ? text.charAt(0).toLowerCase() + text.slice(1) : text}`,
    },
  );
}
