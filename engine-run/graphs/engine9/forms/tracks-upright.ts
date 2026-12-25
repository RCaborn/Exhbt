import { answers, EDGE, fine, fitRows, LEAD, near, nice, number, r1, say, scale, set, tickSize, ticks, titleOf, under } from "./kit";
import { rowsAt } from "../moment";
import { tell } from "../safeguards";
import { aboutOf, alongOf, dpOf, rowOf, stretchIn, stripsOf, atOf, whereOf, type Strip } from "./tracks-say";
import type { Form, Graph, Mark as Hit, Scene, Shade, Vouched } from "./types";

/**
 * What the ground is measured in stands upright: depth runs down the side, or height up it, and each thing has a strip of its own beside the others. Counts of
 * what a core held are drawn as shares of each level, all to one scale, so that a wide strip means a common plant.
 */
export const shares = (g: Graph): boolean => set(g, "shares", false);
/** The strips of a core: the ones added together that the write-up adds, first, and then each kind by itself. Shares are worked out from the counts. */
export function coreOf(g: Graph): Strip[] {
  const S = stripsOf(g);
  if (!shares(g)) return S;
  const whole = Array.from({ length: g.n }, (_, i) => S.reduce((n, s) => n + (s.v[i] ?? 0), 0)),
    as = (key: string, k: number, name: string, L: readonly Strip[]): Strip => {
      const v = whole.map((w, i) => (w > 0 ? (100 * L.reduce((n, s) => n + (s.v[i] ?? 0), 0)) / w : null)),
        real = v.filter((q): q is number => q !== null);
      return { ...S[0]!, k, key, name, unit: "%", dp: 0, way: "line", v, hi: Math.max(...real, 0), lo: 0, out: new Set(), levels: [], thing: k };
    },
    [a, b] = [set(g, "sumFrom", -1), set(g, "sumTo", -1)],
    all =
      a >= 0 && b > a
        ? [
            as(
              "sum",
              99,
              set(g, "sumName", "Together"),
              S.filter((s) => s.k >= a && s.k <= b),
            ),
          ]
        : [];
  return [...all, ...S.map((s) => as(s.key, s.k, s.name, [s]))];
}
/** Which of them a page shows: those the title names, the sum, and then the ones the write-up speaks of most, six at most. */
export function shownOf(g: Graph, most: number): { L: Strip[]; dark: Set<string>; more: number } {
  const S = coreOf(g),
    t = titleOf(g),
    A = aboutOf(g, S, t),
    order = set<number[]>(g, "order", []),
    part = (s: Strip) => s.k >= set(g, "sumFrom", 1e3) && s.k <= set(g, "sumTo", -1),
    // A part of the sum stands behind the things that are outside it, which nothing else shows.
    rank = (s: Strip) => (A.named.includes(s) ? -100 : s.key === "sum" ? -50 : (order.includes(s.k) ? order.indexOf(s.k) : 50) + (part(s) ? 60 : 0)),
    // Parts come all or none but for the ones a title names: one tree by itself would look like the only one.
    whole = S.some((s) => s.key === "sum") && S.filter((s) => !part(s)).length + S.filter(part).length > most,
    L = S.filter((s) => !whole || !part(s) || A.named.includes(s))
      .sort((a, b) => rank(a) - rank(b) || a.k - b.k)
      .slice(0, most);
  return {
    L: S.filter((s) => L.includes(s)),
    dark: new Set(A.dark.map((s) => s.key)),
    more: S.filter((s) => s.key !== "sum").length - L.filter((s) => s.key !== "sum").length,
  };
}
/** How many strips a phone gives up so that the ones a title is about keep half its width between them. */
function coreCut(s: Scene, g: Graph, full: number): number {
  for (let cut = 0; cut < full - 2; cut++) {
    const { L, dark } = shownOf(g, full - cut),
      names = L.filter((q) => !dark.has(q.key)).reduce((n, q) => n + 12 + Math.max(...q.name.split(" ").map((w) => s.m(w, tickSize(s), "r"))), 0);
    if (names < s.w * 0.4) return cut;
  }
  return full - 2;
}
/** Whether every strip fits a phone at its own width with only the last one's name beside it, and the longest shares keep half the page. */
function stairsFit(s: Scene, g: Graph, full: number): boolean {
  const { L } = shownOf(g, full),
    last =
      Math.max(
        ...L.at(-1)!
          .name.split(/[ ]/)
          .map((w) => s.m(w, tickSize(s), "b")),
      ) + 6,
    room = s.w - EDGE - 40 - 10 * (L.length - 1) - last,
    most = L.slice(0, -1).map((q) => Math.max(q.hi, 1)),
    all = most.reduce((a, b) => a + b, 0);
  return L.length > 2 && most.reduce((n, v) => n + Math.max(12, (v / all) * room), 0) <= room * 1.15 && (Math.max(...most) / all) * room > s.w * 0.3;
}
export function drawCore(s: Scene, f: Form, g: Graph, tile = false): void {
  const X = alongOf(g),
    xs = X.filter((v): v is number => v !== null),
    full = tile ? 3 : 6,
    cut = s.phone && !tile ? coreCut(s, g, full) : 0,
    // On a phone the strips that would have gone keep their place where the names can climb like stairs over them, as they do over a pollen diagram.
    stairs = cut > 0 && shares(g) && stairsFit(s, g, full),
    { L, dark, more } = shownOf(g, full - (stairs ? 0 : cut));
  if (!L.length || !xs.length) {
    s.h = 1;
    return;
  }
  const title = titleOf(g),
    z = tickSize(s),
    share = shares(g),
    up = set(g, "up", false),
    words = s.words && !tile,
    tall = tile ? (s.tall ?? s.w * 0.75) : 0,
    low0 = nice(Math.min(...xs), Math.max(...xs), 5)[0],
    lo = Math.min(...xs) < Math.max(...xs) * 0.35 ? Math.min(0, ...xs) : low0,
    // The line ends a little under its last level: an empty stretch would look like ground nobody found anything in.
    hi = Math.max(...xs) + (Math.max(...xs) - lo) * 0.03,
    T = ticks(lo, hi, 6).filter((t) => t.v >= lo - 1e-9 && t.v <= hi + 1e-9),
    left = words ? Math.ceil(Math.max(...T.map((t) => s.m(t.text, z, "r")))) + 11 : 3,
    gap = stairs ? 10 : s.phone ? 12 : 22,
    // Where two strips are the finding, the one that isn't last has room beside its bars for how much it was.
    after: number[] = L.map((q, i) => (words && share && dark.size > 1 && dark.has(q.key) && i < L.length - 1 ? (s.phone ? 14 : 28) : 0)),
    room = s.w - EDGE - left - gap * (L.length - 1) - after.reduce((a, b) => a + b, 0),
    // Every share is to one scale. Measures with units of their own each fill a strip as wide as the next.
    most = L.map((q) => (share ? Math.max(q.hi, 1) : 1)),
    nameW = (q: Strip) => Math.max(...q.name.split(" ").map((w) => s.m(w, z, "b"))) + 6;
  // A narrow strip takes the room of its name, and the scale is what is left for the rest.
  const least = stairs
    ? L.map((q, j) => (j === L.length - 1 ? nameW(q) : dark.has(q.key) && !j ? nameW(q) : 12))
    : L.reduce((n, q) => n + nameW(q), 0) < room
      ? L.map((q) => (words ? nameW(q) : 0))
      : L.map((q) => (words ? Math.min(nameW(q), room / L.length) : 0));
  let [thin, broad] = [0, room];
  for (let k = 0; k < 40; k++) {
    const mid = (thin + broad) / 2;
    if (most.reduce((n, v, i) => n + Math.max(v * mid, least[i]!), 0) > room) broad = mid;
    else thin = mid;
  }
  const per = Math.max(thin, 0.02),
    wides = most.map((v, i) => Math.max(v * per, least[i]!)),
    names = L.map((q, i) =>
      words
        ? stairs && i < L.length - 1
          ? [q.name]
          : fitRows(s, `${q.name}${!share && q.unit ? `, ${q.unit}` : ""}`, Math.max(wides[i]! + (i < L.length - 1 ? gap - 5 : 0), 40), "b", 3)
        : [],
    ),
    starts = wides.map((_, i) => left + [...wides.slice(0, i), ...after.slice(0, i)].reduce((a, b) => a + b, 0) + i * gap),
    // How far up each name stands: clear of every name to its right that it would run into.
    lift = names.map(() => 0);
  if (stairs)
    for (let j = L.length - 2; j >= 0; j--) {
      const end = starts[j]! + s.m(L[j]!.name, z, dark.has(L[j]!.key) ? "b" : "r") + 6,
        met = L.flatMap((_, k) => (k > j && starts[k]! < end ? [lift[k]! + names[k]!.length] : []));
      lift[j] = Math.max(0, ...met);
    }
  const HEAD = words ? Math.max(...names.map((l, i) => l.length + lift[i]!)) * z * LEAD + 10 + z * LEAD : 6,
    H = tall ? tall - 14 : s.phone ? 380 : 420,
    top = HEAD,
    foot = top + H,
    y = up ? scale(lo, hi, foot, top) : scale(lo, hi, top, foot);
  if (words) {
    s.write("ground", [{ text: `${g.name("x")}${g.col("x")?.unit ? `, ${g.col("x")!.unit}` : ""}`, size: z, tone: "muted" }], 0, 0);
    for (const t of T) s.write("ground", [{ text: t.text, size: z, tone: "muted", tick: true }], left - 9, y(t.v) - z * 0.62, "end");
  }
  for (const t of T) s.line("ground", `M${r1(left)} ${r1(y(t.v))}H${r1(s.w - EDGE)}`, "gx-grid");
  const hits: Hit[] = [],
    first: number[] = [],
    ends: { q: Strip; i: number; at: (v: number) => number; x0: number; w: number; here?: number }[] = [],
    /* "Oxygen was gone at 12 m" is about the reading there, wherever the highest and the lowest are. */ named = rowsAt(title, {
      at: X,
      dated: false,
      ...(g.col("x")?.unit ? { unit: g.col("x")!.unit } : {}),
      name: g.name("x"),
    });
  let edge = left;
  L.forEach((q, j) => {
    const x0 = edge,
      w = wides[j]!,
      on = dark.has(q.key),
      shade: Shade = on ? "strong" : "soft",
      // The tightest of a few round scales: from -47 to 6 is not a strip from -50 to 50 with half of it empty.
      own = share
        ? null
        : [2, 3, 4]
            .map((n) => nice(q.lo < q.hi * 0.35 ? Math.min(0, q.lo) : q.lo, q.hi === q.lo ? q.lo + 1 : q.hi, n))
            .reduce((a, b) => (b[1] - b[0] < (a[1] - a[0]) * 0.85 ? b : a)),
      at = own ? scale(own[0], own[1], x0, x0 + w) : (v: number) => x0 + v * per;
    if (words) {
      const l = names[j]!;
      s.write(
        "ground",
        l.map((text) => ({ text, size: z, weight: on ? ("b" as const) : ("r" as const) })),
        x0,
        top - 8 - (l.length + lift[j]!) * z * LEAD,
      );
      if (lift[j]) s.line("ground", `M${r1(x0)} ${r1(top - 6 - lift[j]! * z * LEAD)}V${r1(top - 1)}`, "gx-tick");
    }
    s.line("ground", `M${r1(x0)} ${r1(top)}V${r1(foot)}`, "gx-frame");
    const ok = q.v.flatMap((v, i) => (v === null || X[i] === null || q.out.has(i) ? [] : [i])).sort((a, b) => X[a]! - X[b]!),
      P = ok.map((i): [number, number] => [at(q.v[i]!), y(X[i]!)]);
    if (share)
      fine(s, "marks", shade, P.map(([a, b]) => `M${r1(x0)} ${r1(b)}H${r1(Math.max(a, x0 + (a > x0 ? 1 : 0)))}`).join(""), s.phone ? 2.2 : 2.8);
    // Where a title names a stretch of the line, only that much of its strip is dark.
    const part1 = on && !share ? new Set(stretchIn(g, q, title)) : new Set<number>(),
      tone: Shade = part1.size ? "soft" : shade,
      path = (I: readonly [number, number][]) => I.map(([a, b], i) => `${i ? "L" : "M"}${r1(a)} ${r1(b)}`).join(""),
      // Hundreds of levels are a dot each still, as small as they stand close.
      r0 = Math.max(0.9, Math.min(s.phone ? 2.4 : 3, (H / Math.max(1, P.length)) * 0.7)),
      crowd = r0 < 1.8;
    s.line("marks", path(P), share || crowd ? `gx-fine gx-s-${tone}` : `gx-run gx-s-${tone}`);
    if (!share)
      s.marks(
        "marks",
        tone as Exclude<Shade, "ink">,
        P.filter((_, i) => !part1.has(ok[i]!)),
        r0,
      );
    if (part1.size) {
      const D = P.filter((_, i) => part1.has(ok[i]!));
      s.line("finding", path(D), "gx-run gx-s-strong");
      s.marks("finding", "strong", D, r0 * 1.25);
    }
    P.forEach(([a, b], i) => {
      if (i) s.room.line(P[i - 1]!, [a, b], 1);
      // Only a share's stroke fills its strip from the side. Beside a line there is room for words.
      s.room.hold({ x: share ? x0 : a - 1.6, y: b - 1.6, w: share ? Math.max(2, a - x0) : 3.2, h: 3.2 }, "mark");
      hits.push({ x: a, y: b, k: q.k * 100000 + ok[i]!, shade: part1.has(ok[i]!) ? "strong" : tone });
    });
    // The scale of each strip, at its foot: nothing and its last whole step.
    if (words) {
      const st = own ? ticks(own[0], own[1], 2) : ticks(0, q.hi, 2).filter((t) => t.v <= q.hi + 1e-9),
        l = [st[0], st.at(-1)].filter(
          (t, i, a) =>
            t &&
            (i === 0 ||
              (t !== a[0] &&
                at(t.v) - at(a[0]!.v) > s.m(a[0]!.text, z, "r") + s.m(`${t.text}%`, z, "r") / 2 + 8 &&
                (!share || at(t.v) + s.m(`${t.text}%`, z, "r") / 2 < x0 + w + gap - 4))),
        );
      for (const t of l) {
        s.line("ground", `M${r1(at(t!.v))} ${r1(foot)}v5`, "gx-tick");
        s.write(
          "ground",
          [{ text: `${t!.text}${share && t !== st[0] ? "%" : ""}`, size: z - (s.phone ? 1 : 0), tone: "muted", tick: true }],
          Math.min(at(t!.v), s.w - s.m(`${t!.text}%`, z, "r") / 2 - 1),
          foot + 8,
          t === st[0] ? "start" : "middle",
        );
      }
    }
    if (on && ok.length > 1) {
      // Where it began and where it ended: the lowest level was laid down first.
      const [last, start] = up ? [ok.at(-1)!, ok[0]!] : [ok[0]!, ok.at(-1)!],
        m = rowOf(q, q.hi),
        reach = q.hi - Math.min(...ok.map((i) => q.v[i]!));
      const [p0, p1] = [[...part1][0], [...part1].at(-1)],
        here = named.find((i) => ok.includes(i)),
        /* Beside it, whichever of its other readings is the farthest from it. */ far =
          here === undefined
            ? undefined
            : [last, start, m].reduce((a, b) => (Math.abs(q.v[b]! - q.v[here]!) > Math.abs(q.v[a]! - q.v[here]!) ? b : a));
      if (here !== undefined && p0 === undefined) tell(5, "changed", `${q.name} is marked where the title says`);
      for (const i of p0 !== undefined && p1 !== undefined
        ? [p0, p1]
        : here !== undefined
          ? [...new Set([here, far!])]
          : Math.abs(q.v[last]! - q.v[start]!) > reach * 0.4
            ? [last, start]
            : [m, ...(m === last ? [start] : [last])])
        ends.push({ q, i, at, x0, w, ...(here !== undefined && p0 === undefined ? { here } : {}) });
    }
    edge += w + gap + after[j]!;
  });
  for (const e of ends) {
    const px = e.at(e.q.v[e.i]!),
      py = y(X[e.i]!);
    fine(s, "finding", "strong", share ? `M${r1(e.x0)} ${r1(py)}H${r1(Math.max(px, e.x0 + 1))}` : "", s.phone ? 3.4 : 4.2);
    if (!share) s.marks("finding", "strong", [[px, py]], s.phone ? 4.4 : 5, { halo: true });
    first.push(e.q.k * 100000 + e.i);
    if (words) {
      const much = say(e.q.v[e.i]!, share ? 0 : dpOf(e.q), e.q.unit),
        full = e.here === e.i || (!share && stretchIn(g, e.q, title).length) ? [`${much} ${atOf(g, e.i)}`] : [];
      // The whole of it, and where that has no room, how much alone.
      for (const text of [...full, much])
        if (
          near(
            s,
            "finding",
            text,
            { x: px, y: py, r: 3 },
            { x: e.x0 + 2, y: top - 2, w: s.w - EDGE - e.x0 - 2, h: H + 4 },
            { bold: e.here === undefined || e.here === e.i, far: 60, prefer: [1, 0] },
          )
        )
          break;
    }
  }
  if (words && more > 0) under(s, `${more === 1 ? "One more kind was" : `${number(more)} more kinds were`} ${share ? "counted" : "measured"}.`, true);
  s.h = Math.ceil(tall ? tall : words ? foot + 8 + z * 1.4 : foot + 6);
  answers(s, f, g, hits, first);
}
export function coreFacts(g: Graph): Vouched[] {
  const S = coreOf(g),
    c = g.col("x"),
    X = alongOf(g);
  return [
    ...S.flatMap((s): Vouched[] => {
      const n = s.name.toLowerCase(),
        unit = s.unit ? { unit: s.unit } : {};
      return [
        { key: `max:${s.key}`, value: s.hi, dp: s.dp, ...unit, says: `${n} highest peak most` },
        {
          key: `maxAt:${s.key}`,
          value: X[rowOf(s, s.hi)] ?? 0,
          dp: c?.dp ?? 0,
          ...(c?.unit ? { unit: c.unit } : {}),
          says: `where ${n} was highest`,
        },
        ...s.v.flatMap((v, i): Vouched[] =>
          v === null ? [] : [{ key: `at:${s.key}:${i}`, value: v, dp: s.dp, ...unit, says: `${n} ${atOf(g, i)}` }],
        ),
      ];
    }),
    { key: "n", value: g.n, dp: 0, says: "levels depths samples in all" },
  ];
}

/* ---------------- kites ---------------- */

export function kitesOf(g: Graph): Strip[] {
  const X = alongOf(g);
  return stripsOf(g)
    .map((s) => ({ s, at: X[rowOf(s, s.hi)] ?? 0 }))
    .sort((a, b) => a.at - b.at || a.s.k - b.s.k)
    .map((q) => q.s);
}
/** Where a kind was most, and how much of it there was. On a page short of words the widest shape of each scale says how much, and the others only where. */
function topOf(g: Graph, q: Strip): string {
  const at = whereOf(g, rowOf(q, q.hi)),
    much = say(q.hi, dpOf(q), q.unit);
  return !g.brief || stripsOf(g).length < 5
    ? `${much} at ${at}`
    : stripsOf(g).some((o) => (o.unit ?? "") === (q.unit ?? "") && o.hi > q.hi)
      ? at
      : `${at}, ${much}${q.unit ? "" : " counted"}`;
}
export function drawKites(s: Scene, f: Form, g: Graph, tile = false): void {
  const all = kitesOf(g),
    t = titleOf(g),
    A = aboutOf(g, all, t),
    lit = (q: Strip) => A.named.includes(q),
    S = tile && all.length > 4 ? all.filter((q, i) => lit(q) || i % 2 === 0).slice(0, 4) : all,
    X = alongOf(g),
    xs = X.filter((v): v is number => v !== null);
  if (!S.length) {
    s.h = 1;
    return;
  }
  const z = s.tag,
    words = s.words && !tile,
    tall = tile ? (s.tall ?? s.w * 0.75) : 0,
    lo = Math.min(...xs),
    hi = Math.max(...xs),
    beside = words && !s.phone,
    // A name stands before its shape on a wide page and over it on a phone.
    cut = S.map((q) => (words ? fitRows(s, q.name, beside ? 130 : s.w, "b", 2) : [])),
    left = beside ? Math.ceil(Math.max(...cut.flatMap((l) => l.map((w) => s.m(w, z, "b"))), ...S.map((q) => s.m(topOf(g, q), z, "r")))) + 18 : 4,
    at = scale(lo, hi, left + 6, s.w - EDGE - 6),
    units = [...new Set(S.map((q) => q.unit ?? ""))],
    top = new Map(units.map((u) => [u, Math.max(...S.filter((q) => (q.unit ?? "") === u).map((q) => q.hi), 1e-9)])),
    half = tile && s.tall ? (tall - 12) / S.length / 2.15 : s.phone ? 25 : 29,
    head = words && !beside ? z * LEAD + 1 : 0,
    gap = tile ? half * 0.15 : beside ? 13 : 11,
    least = words ? (beside ? z * LEAD * 1.1 : 0) : 0;
  let y = words ? 4 : 5;
  const hits: Hit[] = [],
    first: number[] = [];
  const mids = S.map((q) => {
    const h = Math.max((q.hi / top.get(q.unit ?? "")!) * half, half * 0.3, least),
      mid = y + head + h;
    y = mid + h + gap;
    return mid;
  });
  const foot = y - gap + 5;
  if (words)
    for (const v of ticks(lo, hi, s.phone ? 6 : 10).filter((q) => q.v >= lo && q.v <= hi))
      s.line("ground", `M${r1(at(v.v))} 0V${r1(foot)}`, "gx-grid");
  let empty: { x: number; y: number; r: number } | null = null;
  S.forEach((q, j) => {
    const mid = mids[j]!,
      per = half / top.get(q.unit ?? "")!,
      shade: Shade = lit(q) && A.named.length < all.length ? "strong" : "soft",
      ok = q.v.flatMap((v, i) => (v === null || X[i] === null || q.out.has(i) ? [] : [i])),
      gaps = q.v.flatMap((v, i) => (v === null && X[i] !== null ? [i] : [])),
      m = rowOf(q, q.hi);
    // Where it was most, and how much, goes with its name: beside its own shape there is no room that another doesn't need.
    if (words) {
      const top1 = topOf(g, q),
        l = cut[j]!.map((text) => ({ text, weight: "b" as const, row: true })),
        up = beside ? mid - ((l.length + 1) * z * LEAD) / 2 : mid - Math.max(per * q.hi, half * 0.3) - head;
      const b = s.write("groups", beside ? [...l, { text: top1, row: true }] : l, 0, up);
      if (!beside) s.write("groups", [{ text: top1, row: true }], b.w + 7, up);
    }
    s.line("ground", `M${r1(at(lo))} ${r1(mid)}H${r1(at(hi))}`, "gx-frame");
    // Its outline, broken where a stop has no figure.
    let part: number[] = [];
    const close = () => {
      if (part.length > 1 && part.some((i) => q.v[i]! > 0)) {
        const from = Math.max(0, part.findIndex((i) => q.v[i]! > 0) - 1),
          to = part.length - 1 - Math.max(0, [...part].reverse().findIndex((i) => q.v[i]! > 0) - 1),
          P = part.slice(from, to + 1);
        s.line("marks", `M${P.map((i) => `${r1(at(X[i]!))} ${r1(mid - per * q.v[i]!)}`).join("L")}`, `gx-run gx-s-${shade}`);
        s.line("marks", `M${P.map((i) => `${r1(at(X[i]!))} ${r1(mid + per * q.v[i]!)}`).join("L")}`, `gx-run gx-s-${shade}`);
        P.slice(1).forEach((i, k) => {
          const a = P[k]!;
          for (const w of [-1, 1]) s.room.line([at(X[a]!), mid + w * per * q.v[a]!], [at(X[i]!), mid + w * per * q.v[i]!], 1);
        });
      }
      part = [];
    };
    for (let i = 0; i < q.v.length; i++)
      if (ok.includes(i)) part.push(i);
      else close();
    close();
    const stroke = (i: number) => `M${r1(at(X[i]!))} ${r1(mid - per * q.v[i]!)}V${r1(mid + per * q.v[i]!)}`;
    fine(
      s,
      "marks",
      shade,
      ok
        .filter((i) => q.v[i]! > 0 && i !== m)
        .map(stroke)
        .join(""),
      1.5,
    );
    fine(s, "finding", "strong", stroke(m), s.phone ? 3 : 3.6);
    for (const i of ok) {
      const r = per * q.v[i]!;
      s.room.hold({ x: at(X[i]!) - 1.5, y: mid - r, w: 3, h: Math.max(2, 2 * r) }, "mark");
      hits.push({ x: at(X[i]!), y: mid, k: q.k * 100000 + i, shade: i === m ? "strong" : shade });
    }
    first.push(q.k * 100000 + m);
    for (const i of gaps) {
      s.add("marks", `<circle class="gx-m gx-ring" cx="${r1(at(X[i]!))}" cy="${r1(mid)}" r="3"/>`);
      s.room.dot(at(X[i]!), mid);
    }
    if (gaps.length) empty ??= { x: at(X[gaps[0]!]!), y: mid, r: 4 };
  });
  // An empty box in the file is no nought: the first ring says so, once every shape has its place.
  if (empty && words) near(s, "marks", "no reading", empty, { x: at(lo), y: 0, w: at(hi) - at(lo), h: foot }, { far: 24, prefer: [0, 1] });
  if (!words) {
    s.h = Math.ceil(tall ? tall : foot);
    answers(s, f, g, hits, first);
    return;
  }
  const c = g.col("x");
  let reach = -9;
  for (const v of ticks(lo, hi, s.phone ? 6 : 10).filter((q) => q.v >= lo && q.v <= hi)) {
    s.line("ground", `M${r1(at(v.v))} ${r1(foot)}v5`, "gx-tick");
    if (at(v.v) > reach) {
      s.write("ground", [{ text: v.text, size: tickSize(s), tone: "muted", tick: true }], at(v.v), foot + 7, "middle");
      reach = at(v.v) + 24;
    }
  }
  const n = `${g.name("x")}${c?.unit ? `, ${c.unit}` : ""}`;
  s.write("ground", [{ text: n, size: tickSize(s), tone: "muted" }], s.w - EDGE, foot + 7 + tickSize(s) * 1.4, "end");
  s.h = Math.ceil(foot + 7 + tickSize(s) * 2.8);
  answers(s, f, g, hits, first);
}
