import { BIG, ends, fitRows, keyed, upright } from "./kit";
import { paintOf, r1 } from "./marks";
import { marksOf } from "./look";
import { inTitle } from "./order";
import { footAxis, seg, tickSize } from "./plane";
import { logTicks, median, nice, scale, ticks } from "./scale";
import { DOT, LEAD, type Graph, type Line, type Scene, type Shade } from "./scene";
import { number, reads, unit, wrap } from "./text";

const short = (s: string) => s.replace(/,(?!\d).*$/, "");
/** The most dots a set's strip has, on a phone as on a wide page, so that one line over the graph can say how many are drawn. */
const STRIP = 400;
/** How many of the rows have a dot, where some of a very long set haven't. */
export const dotted = (g: Graph): number => {
  const by = g.col(g.r.by),
    V = g.r.y.map((n) => g.val(n)),
    n = (v: (number | null)[]) => Math.min(STRIP, v.filter((q) => q !== null).length);
  return by?.levels ? by.levels.reduce((a, _, k) => a + n(V[0]!.filter((_, i) => by.v![i] === k)), 0) : V.reduce((a, v) => a + n(v), 0);
};
/** Room between an upright line and the words that hang from it. */
const PAD = 7;
/** What hangs from an upright line: its words, how many of its rows are the name, what follows the name on the same row, what kind of number the large one is, and how tall the words under that are. */
type Words = { lines: Line[]; name: number; after?: string; kind?: string; tail?: number };
type Flag = { k: number; px: number; make: (room: number) => Words };
type Hung = Words & { k: number; px: number; left: boolean; up: number; w: number; h: number };

/**
 * Names hung from the heads of upright lines like flags, each to the left or the right of its own, with none across another's
 * line. Of every order and side the lowest wins, with each name whole if it can be, and the right side before the left.
 */
function hang(s: Scene, flags: Flag[]): { all: Hung[]; h: number } | null {
  const n = flags.length,
    made = flags.map((f) =>
      [false, true].map((left) => {
        const room = (left ? f.px : s.w - f.px) - PAD,
          q = f.make(room),
          z = s.size(q.lines),
          w = Math.max(
            z.w,
            q.after ? s.m(q.lines[0]!.text, s.tag, "b") + DOT + s.m(q.after, s.tag, "r") + 1 : 0,
            ...q.lines.map((l) => (q.kind && l.size ? DOT + s.m(l.text, l.size, "f") + 6 + s.m(q.kind, s.tag, "r") + 1 : 0)),
          );
        return { ...q, k: f.k, px: f.px, left, up: 0, w, h: z.h, fits: w <= room && room > 44 };
      }),
    );
  const from = (q: Hung) => (q.left ? q.px - PAD - q.w : q.px + PAD),
    cross = (px: number, top: number, q: Hung) => px > from(q) - 4 && px < from(q) + q.w + 4 && q.up < top;
  const orders =
    n === 1
      ? [[0]]
      : n === 2
        ? [
            [0, 1],
            [1, 0],
          ]
        : [
            [0, 1, 2],
            [0, 2, 1],
            [1, 0, 2],
            [1, 2, 0],
            [2, 0, 1],
            [2, 1, 0],
          ];
  let best: Hung[] | null = null,
    cost = Infinity;
  for (let sides = 0; sides < 2 ** n; sides++)
    for (const order of orders) {
      const all: Hung[] = [];
      for (const i of order) {
        const q = { ...made[i]![(sides >> i) & 1]! };
        if (!q.fits) break;
        const at = [0, ...all.map((b) => b.up + b.h + 3)]
          .sort((a, b) => a - b)
          .find((up) =>
            all.every((b) => from(q) >= from(b) + b.w + 8 || from(b) >= from(q) + q.w + 8 || up >= b.up + b.h + 3 || b.up >= up + q.h + 3),
          )!;
        q.up = at;
        if (all.some((b) => cross(q.px, at + q.h, b) || cross(b.px, b.up + b.h, q))) break;
        all.push(q);
      }
      if (all.length < n) continue;
      const c =
        Math.max(...all.map((q) => q.up + q.h)) +
        25 * all.filter((q) => q.left).length +
        70 * all.filter((q) => q.lines.some((l) => l.text.endsWith("\u2026"))).length;
      if (c < cost - 0.5) {
        cost = c;
        best = all;
      }
    }
  return best && { all: best, h: Math.max(...best.map((q) => q.up + q.h)) };
}
/** The kinds of number that have a place on the scale the sets are spread along. */
const ON = ["p95", "mean", "median", "max", "min"];

/**
 * `spreads`: how two or three sets of values are spread, on one scale. Each set's rows are counted
 * in equal steps and the counts joined, with a hairline at every step; nothing is smoothed. Under
 * it, every row is a tick, so the few far out can be seen one by one.
 */
export function spreads(s: Scene, g: Graph) {
  const r = g.r,
    by = g.col(r.by),
    log = !!r.log?.length,
    z = tickSize(s),
    yc = g.col(r.y[0])!;
  const V = r.y.map((n) => g.val(n)),
    sets = by?.levels
      ? by.levels.map((name, k) => ({ name: g.called(name), v: V[0]!.filter((v, i): v is number => v !== null && by.v![i] === k) }))
      : r.y.map((n, k) => ({ name: short(g.name(n)), v: V[k]!.filter((v): v is number => v !== null) }));
  const flat = sets.flatMap((q) => q.v),
    t = log ? Math.log : (v: number) => v,
    u = log ? Math.exp : (v: number) => v;
  let lo = Math.min(...flat),
    hi = Math.max(...flat);
  if (log) {
    lo *= 0.92;
    hi *= 1.08;
  } else [lo, hi] = nice(lo > 0 && lo < hi * 0.45 ? 0 : lo, hi, 8);
  const bins = Math.min(s.phone ? 44 : 72, Math.max(16, Math.round(Math.sqrt(Math.min(...sets.map((q) => q.v.length))) * 1.6))),
    step = (t(hi) - t(lo)) / bins;
  const share = sets.map((q) => {
    const n = new Array<number>(bins).fill(0);
    for (const v of q.v) n[Math.min(bins - 1, Math.max(0, Math.floor((t(v) - t(lo)) / step)))]!++;
    return n.map((c) => (100 * c) / q.v.length);
  });
  const most = Math.max(...share.flat()),
    counts = sets.map((q, k) => share[k]!.map((p) => Math.round((p * q.v.length) / 100)));
  const left = s.phone ? 6 : 8,
    right = s.w - left,
    high = s.tall ? s.tall * 0.62 : s.phone ? 190 : 260,
    x = scale(lo, hi, left, right, log),
    last = sets.length - 1,
    mid = (j: number) => x(u(t(lo) + (j + 0.5) * step));
  // The one or two the recipe names are strong. Where it doesn't say, the later of two is, and of three the one the title calls by name. Of two others the second is grey, so each name's mark is its line's.
  const want = (r.strongs?.length ? r.strongs : r.strong !== undefined ? [r.strong] : null)?.map((w) => w.toLowerCase()),
    own0 =
      sets.length > 2
        ? inTitle(
            g,
            sets.map((q) => q.name),
          )
        : [],
    on1 = sets.map((q, k) =>
      want
        ? [q.name, by?.levels?.[k], by ? undefined : r.y[k]].some((n) => !!n && want.includes(n.toLowerCase()))
        : sets.length < 3
          ? k === last
          : own0.includes(k),
    ),
    rest = sets.map((_, k) => k).filter((k) => !on1[k]);
  const shade = (k: number): Exclude<Shade, "ink"> => (on1[k] ? "strong" : k === rest[1] ? "quiet" : "soft"),
    twin = sets.map((_, k) => sets.some((_, j) => j < k && shade(j) === shade(k))),
    unnamed: [Shade, string][] = [];

  // The marked values, one for each set. A mark that sets one against another stands for the numbers it is worked out from.
  const mark = g.fact(r.mark),
    own = ends(mark) ? g.fact(mark!.parts![0]) : mark,
    pair =
      own && ON.includes(own.kind)
        ? sets.map((q, k) =>
            r.facts.find((f) => f.kind === own.kind && f.cols[0] === own.cols[0] && (by ? g.group(f.where) === k : f.cols[0] === r.y[k])),
          )
        : [],
    told = pair.length > 1 && pair.every((f) => f !== undefined);
  // Averages and medians stand in the heap of each set, so their numbers hang from their lines over it. Others stand out to one side, beside the medians.
  const centre = told && (own!.kind === "mean" || own!.kind === "median"),
    mids = told ? pair.map((f) => x(f!.value)) : [],
    meds = sets.map((q) => median(q.v)),
    close = last > 0 && told && !centre && Math.abs(x(meds[0]!) - x(meds[last]!)) < 6;
  // Two sets with one middle are each named where they stand clear of the other, if both do somewhere.
  const clear = (k: number, i: number) => Math.max(...share.map((o, m) => (m === k ? 0 : o[i]!))),
    stands = sets.map((_, k) => {
      const far = share[k]!.map((_, i) => i).filter(
        (i) => share[k]![i]! > most * 0.08 && x(meds[k]!) + 40 < mid(i) && share[k]![i]! > 2 * clear(k, i),
      );
      return far.length ? far.reduce((a, b) => (share[k]![b]! > share[k]![a]! ? b : a)) : -1;
    }),
    humps = close && stands.every((i) => i >= 0);
  const mdp = reads(meds, (yc.dp ?? 0) - 1 < 0 ? 0 : (yc.dp ?? 0)),
    txt = (k: number) => unit(number(meds[k]!, Math.min(mdp, yc.dp ?? 0)), yc.unit),
    said = g.note(),
    size = BIG(s),
    row = s.tag * LEAD;
  const note = said
      ? [said.big && !pair.some((f) => f?.text === said.big) ? said.big : "", said.text, said.chance].filter(Boolean).join(said.chance ? ". " : " ")
      : "",
    noted = g.noted()?.rows[0],
    onSet = by && noted !== undefined ? by.v![noted]! : Math.max(0, own && by ? (g.group(own.where) ?? last) : on1.lastIndexOf(true));
  const cap = s.phone ? 150 : 230,
    words = (text: string, room: number): Line[] => wrap(text, Math.min(cap, room), s.tag, "r", s.m).map((text) => ({ text }));
  const named = (k: number, room: number): Line[] => {
    const max = room - DOT,
      l = wrap(sets[k]!.name, Math.min(cap, max), s.tag, "b", s.m),
      fit = l.length < 4 && l.every((t) => s.m(t, s.tag, "b") <= max) ? l : fitRows(s, sets[k]!.name, Math.max(30, max), "b", 3);
    return fit.map((text, i) => ({ text, weight: "b" as const, ...(i ? {} : { dot: shade(k) }) }));
  };
  // Whole first, then without the kind of number, and then with the names in a key under the graph.
  let hung: { all: Hung[]; h: number } = { all: [], h: 0 },
    told1 = false;
  const flags = (bare: number): Flag[] =>
    sets.map((q, k) => ({
      k,
      px: centre ? mids[k]! : x(meds[k]!),
      make: (room) => {
        const extra = note && k === onSet && (centre || !told) ? s.apart(words(note, room - DOT)) : [],
          tail = extra.length ? extra.length * row + s.air : 0;
        // What kind of number it is stands once, beside the one picked out.
        if (bare > 1)
          return { name: 0, lines: [{ text: centre ? pair[k]!.text : `median ${txt(k)}`, weight: "b" as const, dot: shade(k) }, ...extra] };
        const own1 = named(k, room),
          name = own1.length;
        if (centre)
          return {
            name,
            lines: [
              ...own1,
              last < 2 || on1[k] ? { text: pair[k]!.text, size, weight: "f" as const } : { text: pair[k]!.text, weight: "b" as const },
              ...extra,
            ],
            tail,
            ...(!bare && k === (on1[onSet] ? onSet : on1.lastIndexOf(true)) ? { kind: own!.kind === "mean" ? "average" : "median" } : {}),
          };
        const after = ` median ${txt(k)}`;
        if (DOT + s.m(q.name, s.tag, "b") + s.m(after, s.tag, "r") + 1 <= room)
          return { name: 1, lines: [{ text: q.name, weight: "b" as const, dot: shade(k) }, ...extra], after };
        return { name, lines: [...own1, { text: after.trim() }, ...extra] };
      },
    }));
  if (s.words && !humps)
    for (const bare of [0, 1, 2]) {
      const q = hang(s, flags(bare));
      if (!q) continue;
      hung = q;
      told1 = bare === 0 && on1.some(Boolean);
      if (bare > 1) unnamed.push(...sets.map((q, k): [Shade, string] => [shade(k), q.name]));
      break;
    }
  // Two numbers side by side stand level, whichever has words under it.
  if (centre && hung.all.length === 2 && hung.all.every((q) => !q.up)) {
    const t = Math.max(...hung.all.map((q) => q.tail ?? 0));
    for (const q of hung.all) q.up = t - (q.tail ?? 0);
    hung.h = Math.max(...hung.all.map((q) => q.up + q.h));
  }

  /** How high the lines stand over the foot anywhere between two places. */
  const bin = (right - left) / bins,
    peak = (a: number, b: number) => (high * Math.max(0, ...share.flatMap((q) => q.filter((_, j) => mid(j) > a - bin && mid(j) < b + bin)))) / most,
    reach = (q: Hung): [number, number] => (q.left ? [q.px - PAD - q.w, q.px] : [q.px, q.px + PAD + q.w]);
  let base = hung.all.length ? Math.max(...hung.all.map((q) => peak(...reach(q)))) + 8 : 0,
    band: { ax: number; bx: number; yy: number; top: number; note: Line[]; nx: number } | null = null;
  if (told && !centre) {
    const a = mids[0]!,
      b = mids[last]!,
      dir = Math.sign(b - a) || 1,
      wa = s.m(pair[0]!.text, size, "f") + DOT,
      wb = s.m(pair[last]!.text, size, "f") + DOT,
      near = Math.abs(a - b) < (wa + wb) / 2 + 12,
      apart = near ? ((wa + wb) / 2 + 12 - Math.abs(a - b)) / 2 : 0;
    // A number is moved along until no median's line runs through it, as long as it still stands over its own.
    const off = (own: number, w: number, at: number) => {
        for (const v of meds.map(x))
          if (Math.abs(v - own) > 6 && Math.abs(v - at) < w / 2 + 5) {
            const to = v < own ? v + w / 2 + 6 : v - w / 2 - 6;
            if (
              Math.abs(to - own) <= w / 2 &&
              to - w / 2 >= 0 &&
              to + w / 2 <= s.w &&
              !(near && Math.sign(to - at) === Math.sign((own === a ? b : a) - own))
            )
              return to;
          }
        return at;
      },
      inside = (at: number, w: number) => Math.min(s.w - w / 2, Math.max(w / 2, at));
    let ax = off(a, wa, inside(a - dir * apart, wa)),
      bx = off(b, wb, inside(b + dir * apart, wb));
    const over = (wa + wb) / 2 + 12 - Math.abs(ax - bx);
    if (over > 0) {
      const free = inside(ax - dir * over, wa);
      if (Math.abs(ax - bx) < (wa + wb) / 2 + 12) ax = free;
      bx = inside(ax + dir * ((wa + wb) / 2 + 12), wb);
    }
    const l = note && s.words ? words(note, s.w) : [],
      nw = l.length ? s.size(l) : { w: 0, h: 0 },
      nx = Math.min(s.w - nw.w / 2, Math.max(nw.w / 2, (a + b) / 2)),
      least = Math.min(a, b, ax - wa / 2, bx - wb / 2),
      far = Math.max(a, b, ax + wa / 2, bx + wb / 2);
    const yy = Math.max(high * 0.7, s.words ? peak(least, far) + 8 + (last > 1 ? row + 6 : 0) : 0),
      numbers = yy + 5 + size * LEAD,
      top = numbers + (nw.h ? nw.h + 3 : 0);
    band = { ax, bx, yy, top, note: l, nx };
    // Words that would lie over the numbers stand above them.
    if (
      hung.all.some((q) => {
        const [p, e] = reach(q);
        return p < Math.max(far, nx + nw.w / 2) + 6 && e > Math.min(least, nx - nw.w / 2) - 6 && base + q.up < top + 4;
      })
    )
      base = Math.max(base, top + 5);
  }
  const top =
      s.head + 4 + Math.max(4, base + hung.h - high, s.words ? (band?.top ?? 0) - high : 0, s.words && humps ? s.tag * 1.3 * sets.length + 4 : 0),
    foot = top + high,
    y = scale(0, most, foot, top),
    head = (q: Hung) => foot - base - q.up - q.h;

  const line = (k: number) => share[k]!.map((p, j): [number, number] => [mid(j), y(p)]);
  s.line("ground", `M${r1(left)} ${r1(foot)}H${r1(right)}`, "gx-axis");
  sets.forEach((_, k) => {
    const p = line(k),
      on = on1[k] ? "groups>marks" : "marks",
      tone = shade(k);
    s.line(
      on,
      p
        .filter((q) => q[1] < foot - 0.4)
        .map(([a, b]) => `M${r1(a)} ${r1(foot)}V${r1(b)}`)
        .join(""),
      `gx-hair gx-s-${tone} gx-faded`,
    );
    s.line(on, `M${p.map(([a, b]) => `${r1(a)} ${r1(b)}`).join("L")}`, `gx-run gx-s-${tone === "soft" ? "deep" : tone}${twin[k] ? " gx-dots" : ""}`);
    p.forEach((q, j) => {
      if (j && Math.min(q[1], p[j - 1]![1]) < foot - 3) s.room.line(p[j - 1]!, q, 1.5);
    });
    for (const [a, b] of p.flatMap((q, j) => (j ? seg(p[j - 1]!, q, 5) : [q]))) for (let q = b; q < foot; q += 8) s.room.dot(a, q, 1.5);
  });
  // Every row, one fine dot each, scattered across its set's band so none hides another.
  const strip = s.phone ? 28 : 34;
  let ry = foot + 10;
  const thin = (v: number[]) => {
    const cap = !s.words ? 220 : [s.look.soft, s.look.strong].some((k) => ["line", "fill"].includes(paintOf(k))) ? 150 : STRIP;
    if (v.length > cap)
      s.said[0] = `${sets.every((q) => q.v.length > cap) ? "Each set shows" : "Sets show up to"} ${number(cap)} ${marksOf(sets.map((_, j) => s.look[shade(j)])).all}, chosen evenly`;
    return v.length <= cap ? v : v.filter((_, i) => Math.floor((i * cap) / v.length) !== Math.floor(((i - 1) * cap) / v.length));
  };
  sets.forEach((q, k) => {
    s.marks(
      on1[k] ? "groups>marks" : "marks",
      shade(k),
      thin(q.v).map((v, i): [number, number] => [x(v), ry + 2 + ((i * 0.61803) % 1) * (strip - 8)]),
      (s.look.dot / 2) * (q.v.length > 700 ? 0.55 : 0.9),
    );
    ry += strip;
  });
  const ts = log ? logTicks(lo, hi, s.phone ? 6 : 9) : ticks(lo, hi, s.phone ? 5 : 9);
  const end = footAxis(s, x, ts, ry, left, right, g.title(r.y[0]!), { gap: 1 });
  if (log) s.said.push("The scale is logarithmic");
  s.said.push(`Counted in ${bins} equal steps${log ? " on that scale" : ""}`);

  // The names, hung from their own lines.
  for (const q of hung.all) {
    const ty = head(q),
      at = q.left ? q.px - PAD : q.px + PAD,
      side = q.left ? "end" : "start",
      cut = q.name;
    if (q.after) {
      const [a, b] = q.left ? [at - s.m(q.after, s.tag, "r"), at] : [at, at + DOT + s.m(q.lines[0]!.text, s.tag, "b") + s.m(" ", s.tag, "r")];
      s.write("groups", q.lines.slice(0, 1), a, ty, side, { halo: true });
      s.write("groups", [{ text: q.after.trim() }], b, ty, side, { halo: true });
      if (q.lines.length > 1) s.write("finding", q.lines.slice(1), at + (q.left ? 0 : DOT), ty + row, side, { halo: true });
    } else {
      if (cut) s.write("groups", q.lines.slice(0, cut), at, ty, side, { halo: true });
      if (cut < q.lines.length)
        s.write(centre ? "finding" : "groups", q.lines.slice(cut), at + (q.left || !cut ? 0 : DOT), ty + cut * row, side, { halo: true });
    }
    if (q.kind && q.lines[cut]?.size) {
      const w = s.m(q.lines[cut]!.text, size, "f") + 6;
      s.write("finding", [{ text: q.kind }], q.left ? at - w : at + DOT + w, ty + cut * row + (size - s.tag) * 0.97, side, { halo: true });
    }
  }
  if (told) {
    const said =
      own!.kind === "p95"
        ? `Each tall line has 95% of its ${g.many()} to the left`
        : centre
          ? told1
            ? `The upright lines are ${own!.kind === "mean" ? "averages" : "medians"}`
            : `The tall lines are ${own!.kind === "mean" ? "averages" : "medians"}`
          : `Each tall line marks the ${own!.kind === "max" ? "highest" : "lowest"}`;
    s.said.push(said);
    const tops = mids.map((_, k) =>
      centre ? (hung.all.find((q) => q.k === k) ? head(hung.all.find((q) => q.k === k)!) + 2 : top - 4) : foot - band!.yy,
    );
    s.behind(
      "finding",
      mids
        .map((v, k) => `M${r1(v)} ${r1(foot)}V${r1(tops[k]!)}`)
        .filter((d, k, l) => l.indexOf(d) === k)
        .join(""),
      "gx-mean",
    );
    mids.forEach((v, k) => s.room.line([v, tops[k]!], [v, foot], 1));
  }
  if (band) {
    const a = mids[0]!,
      b = mids[last]!,
      yy = foot - band.yy,
      dir = Math.sign(b - a) || 1,
      ly = yy - size * LEAD - 5,
      tip = Math.min(8, Math.abs(b - a) * 0.6);
    if (Math.abs(b - a) > 5)
      s.line(
        "finding",
        `M${r1(a)} ${r1(yy)}H${r1(b)}M${r1(b - dir * tip)} ${r1(yy - 5)}L${r1(b)} ${r1(yy)}L${r1(b - dir * tip)} ${r1(yy + 5)}`,
        "gx-arrow",
      );
    // Each number has a mark of its own set before it, so nobody has to work out whose it is.
    s.write("finding", [{ text: pair[0]!.text, size, weight: "f", dot: shade(0) }], band.ax, ly, "middle", { halo: true });
    s.write("finding", [{ text: pair[last]!.text, size, weight: "f", dot: shade(last) }], band.bx, ly, "middle", { halo: true });
    s.room.line([a, yy], [b, yy], 2);
    // The one between them has its number too, under the arrow and beside its own line.
    for (let k = 1; k < last; k++) {
      const v = mids[k]!,
        text = pair[k]!.text,
        w = s.m(text, s.tag, "b") + DOT + 1,
        free = (from: number, to: number) => from >= 0 && to <= s.w && ![a, b].some((q) => q > from - 3 && q < to + 3),
        side = free(v + PAD, v + PAD + w) ? 1 : free(v - PAD - w, v - PAD) ? -1 : 0;
      if (side) s.write("finding", [{ text, weight: "b", dot: shade(k) }], v + side * PAD, yy + 5, side < 0 ? "end" : "start", { halo: true });
      else if (s.words) s.below.push(`${sets[k]!.name}: ${text} (the middle tall line)`);
    }
    if (band.note.length) s.write("finding", band.note, band.nx, foot - band.top, "middle", { halo: true });
  }
  // The medians' own lines come last and stop for any words on their way.
  if (!centre)
    sets.forEach((_, k) => {
      const q = hung.all.find((f) => f.k === k),
        px = x(meds[k]!),
        from = q ? head(q) + 2 : top - 8;
      upright(s, "guides", px, from, foot, "gx-guide gx-dots");
      s.room.line([px, foot], [px, from], 1);
    });
  if (s.words && humps) {
    const all = { x: 0, y: 0, w: s.w, h: foot - 4 };
    s.callout("guides", [[{ text: `Median ${txt(0)}`, weight: "b" }, { text: `then ${txt(last)}` }]], { x: x(meds[0]!), y: top - 2, r: 3 }, all, {
      line: false,
      near: 5,
      far: 120,
      prefer: [-1, 0],
      must: true,
      loose: true,
    });
    sets.forEach((q, k) => {
      const p = line(k)[stands[k]!]!;
      void (
        s.callout("groups", s.named(q.name), { x: p[0], y: p[1], r: 2 }, all, { near: 8, far: 200, must: !s.last, loose: true }) ??
        (s.last && unnamed.push([shade(k), q.name]))
      );
    });
  }
  s.h = Math.max(s.h, end + 2);
  if (unnamed.length) s.h = keyed(s, unnamed, undefined, s.h + 12, 4.5) + 2;
  const hx: number[] = [],
    hy: number[] = [],
    hs: Shade[] = [],
    hk: [number, number][] = [];
  sets.forEach((_, k) =>
    line(k).forEach(([a, b], j) => {
      if (!counts[k]![j]) return;
      hx.push(a);
      hy.push(b);
      hs.push(shade(k));
      hk.push([k, j]);
    }),
  );
  void z;
  s.hits = {
    x: hx,
    y: hy,
    shade: hs,
    steps: hk.map((_, i) => i).sort((a, b) => hx[a]! - hx[b]!),
    read: (q) => {
      const [k, j] = hk[q]!,
        a = u(t(lo) + j * step),
        b = u(t(lo) + (j + 1) * step),
        dp = a < 10 ? (yc.dp ?? 0) : 0;
      return {
        title: `${number(a, dp)} to ${unit(number(b, dp), yc.unit)}`,
        rows: [{ shade: shade(k), text: `${number(counts[k]![j]!)} of ${number(sets[k]!.v.length)}` }, { text: sets[k]!.name }],
      };
    },
  };
}
