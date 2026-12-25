import { answers, cap, EDGE, fitRows, LEAD, number, r1, say, set, titleOf, under } from "./kit";
import { content, same } from "./links";
import { across, box, patch, perThread, run, threads } from "./strands";
import type { Fault, Form, Graph, Mark, Readout, Scene, Sheet, Vouched } from "./types";
import type { Shade } from "@/components/graphs/draw/scene";

/**
 * A decision tree as threads. Everybody starts together on the left, a question parts them, and each thread can be followed to the end it comes to. At an
 * end, the threads that run on past the line are those the tree was looking for, so a group with a high share shows as one. The branch the title names is dark.
 * With money at the ends a thread is one chance in a hundred, and each choice has a hundred of them.
 */
type Node = {
  k: number;
  up: number | null;
  ask: string;
  is: string;
  n: number;
  hit: number | null;
  worth: number | null;
  chance: number | null;
  kids: Node[];
  deep: number;
  ends: Node[];
  /** What it is worth on average, over its chances. */ mean: number;
};
type Plan = { N: Node[]; root: Node; money: boolean; hits: boolean; unit?: string; dp: number; hit: string; who: string; deep: number };
const memo = new WeakMap<object, Plan>();
export const forked = (g: Graph): boolean => set(g, "forks", false);
function plan(g: Graph): Plan {
  const had = memo.get(g.data);
  if (had) return had;
  const U = g.col("up")?.v ?? [],
    word = (part: string, k: number) => {
      const c = g.col(part),
        v = c?.v?.[k];
      return v === null || v === undefined ? "" : (c!.levels?.[v] ?? "");
    },
    V = (part: string) => g.val(part),
    n = V("n"),
    h = V("hit"),
    w = V("worth"),
    c = V("chance"),
    money = set(g, "money", false),
    hits = !!g.col("hit") && h.some((x) => x !== null && x !== undefined);
  const N: Node[] = Array.from({ length: g.n }, (_, k) => ({
    k,
    up: U[k] ?? null,
    ask: word("ask", k),
    is: word("is", k),
    n: n[k] ?? 0,
    hit: h[k] ?? null,
    worth: w[k] ?? null,
    chance: c[k] ?? null,
    kids: [],
    deep: 0,
    ends: [],
    mean: 0,
  }));
  for (const x of N) if (x.up !== null) N[x.up]?.kids.push(x);
  const root = N.find((x) => x.up === null) ?? N[0]!;
  // An edit of one end changes everything it is part of, so the sums are always those of the ends.
  const walk = (x: Node, d: number, by: number): void => {
    x.deep = d;
    for (const k of x.kids) walk(k, d + 1, by * (x === root ? 1 : 1));
    x.ends = x.kids.length ? x.kids.flatMap((k) => k.ends) : [x];
    if (x.kids.length && !money) {
      x.n = x.kids.reduce((a, k) => a + k.n, 0);
      if (hits) x.hit = x.kids.reduce((a, k) => a + (k.hit ?? 0), 0);
    }
    if (x.hit !== null) x.hit = Math.min(x.hit, x.n);
    x.mean = x.kids.length ? x.kids.reduce((a, k) => a + ((k.chance ?? 0) / 100) * k.mean, 0) : (x.worth ?? 0);
  };
  walk(root, 0, 1);
  if (money)
    for (const x of N)
      x.n = x.ends.reduce((a, e) => {
        let p = 100,
          at: Node = e;
        while (at.up !== null && N[at.up] !== root) {
          p *= (at.chance ?? 0) / 100;
          at = N[at.up]!;
        }
        return a + p;
      }, 0);
  const q: Plan = {
    N,
    root,
    money,
    hits,
    ...(g.col("worth")?.unit ? { unit: g.col("worth")!.unit! } : {}),
    dp: g.col("worth")?.dp ?? 0,
    hit: (g.r.names.hit ?? "yes").replace(/^./, (x) => x.toLowerCase()),
    who: set(g, "who", ""),
    deep: Math.max(...N.map((x) => x.deep)),
  };
  memo.set(g.data, q);
  return q;
}
const way = (q: Plan, x: Node): Node[] => {
  const out: Node[] = [];
  for (let at: Node | undefined = x; at && at !== q.root; at = at.up === null ? undefined : q.N[at.up]) out.unshift(at);
  return out;
};
const share = (x: Node): number => (x.n ? (100 * (x.hit ?? 0)) / x.n : 0),
  quiet = (s: string): string => (/^[A-Z][a-z]+(?:\s|$)|^Up to|^Under|^Over|^Not/.test(s) ? s.replace(/^./, (c) => c.toLowerCase()) : s);
/** An answer with its question where it says nothing by itself: "tenure under 12", "monthly". */
const told = (q: Plan, x: Node): string => {
  const ask = x.up === null ? "" : q.N[x.up]!.ask;
  return /\d|^(?:yes|no|not .*|high|low|medium|none)$/i.test(x.is) && ask
    ? /^yes$/i.test(x.is)
      ? quiet(ask)
      : /^no$/i.test(x.is)
        ? `no ${quiet(ask)}`
        : `${quiet(ask)} ${quiet(x.is)}`
    : quiet(x.is);
};
const named = (q: Plan, x: Node): string =>
    x === q.root
      ? "everybody"
      : way(q, x)
          .map((y) => told(q, y))
          .join(", "),
  cash = (q: Plan, v: number): string => {
    const dp = Math.min(q.dp, 2);
    return say(Math.round(v * 10 ** dp) / 10 ** dp, dp, q.unit);
  },
  pc = (v: number): string => `${number(v, v > 0 && v < 1 ? 1 : 0)}%`;
const best = (q: Plan): Node =>
  q.money
    ? [...q.root.kids].sort((a, b) => b.mean - a.mean)[0]!
    : [...q.root.ends].sort((a, b) => (q.hits ? share(b) - share(a) : b.n - a.n) || b.n - a.n)[0]!;
/** The branch the title is about: whose number it gives, or whose answers it speaks of, or the one the picture itself points to. */
function focus(g: Graph, q: Plan): Node {
  const t = titleOf(g),
    keys = g.r.facts.filter((f) => g.r.title.includes(`{${f.id}}`)).map((f) => f.key ?? ""),
    T = content(`${t} ; ${(g.r.strongs ?? []).join(" ; ")}`),
    nums = new Set(t.match(/\d+(?:\.\d+)?/g) ?? []),
    hot = q.N.filter((x) => x !== q.root)
      .map((x) => {
        const W = way(q, x),
          hit = (y: Node) => {
            const w = content(told(q, y)),
              d = y.is.match(/\d+(?:\.\d+)?/g) ?? [];
            return (
              (w.length > 0 &&
                w.filter((a) => T.some((b) => same(a, b))).length >= Math.ceil(w.length * 0.5) &&
                (!d.length || d.every((n) => nums.has(n)) || (w.length > 1 && w.every((a) => T.some((b) => same(a, b)))))) ||
              (d.length > 0 && d.every((n) => nums.has(n)))
            );
          };
        return { x, s: W.filter(hit).length - W.filter((y) => !hit(y)).length * 0.6 };
      })
      .filter((o) => o.s > 0)
      .sort((a, b) => b.s - a.s || a.x.deep - b.x.deep)[0];
  const keyed = keys
    .map((k) => /^(?:n|share|hit|part|mean|worth|chance):(\d+)$/.exec(k)?.[1])
    .filter(Boolean)
    .map((k) => q.N[Number(k)]!)
    .filter((x) => x && x !== q.root);
  if (hot && (!keyed.length || keyed.includes(hot.x))) return hot.x;
  if (keyed.length) return keyed.sort((a, b) => b.deep - a.deep)[0]!;
  return best(q);
}
const words = (t: string): number => t.split(/\s+/).filter((w) => /[a-z]/i.test(w)).length;
/** People to a thread, and threads to an end: never none where there is somebody. */
const unit = (q: Plan): number =>
    q.money
      ? perThread(
          q.root.kids.reduce((a, k) => a + k.n, 0),
          q.root.kids.length * 40,
        )
      : perThread(q.root.n, 78),
  many = (v: number, u: number): number => (v > 0 ? Math.max(1, Math.round(v / u)) : 0);

/** What stands at the end of a branch. */
function ending(q: Plan, x: Node, hot: boolean, big: number, z: number) {
  const top = q.money ? cash(q, x.worth ?? 0) : q.hits ? pc(share(x)) : number(x.n),
    low = q.money
      ? x.up !== null && q.N[x.up] !== q.root
        ? `${pc(x.chance ?? 0)} chance`
        : "for certain"
      : q.hits
        ? `of ${number(x.n)}${hot ? ` ${q.hit}` : ""}`
        : `${pc((100 * x.n) / (q.root.n || 1))} of all`;
  return [
    { text: top, size: hot ? big : z + 3, weight: hot ? ("f" as const) : ("b" as const) },
    { text: low, size: z, weight: hot ? ("b" as const) : ("r" as const), ...(hot ? {} : { tone: "muted" as const }) },
  ];
}
const inside = (f: Node, x: Node): boolean => f.ends.includes(x.ends[0]!) && f.ends.length >= x.ends.length && f.deep <= x.deep;

export function drawForks(s: Scene, g: Graph, form: Form, tile = false): void {
  const q = plan(g),
    f = focus(g, q);
  if (!q.root.kids.length || !(q.root.n > 0)) {
    if (!tile) s.write("groups", [{ text: "No branch has a number." }], 0, 4);
    s.h = tile ? (s.tall ?? s.w * 0.75) : 60;
    answers(s, form, g, [], []);
    return;
  }
  const u = unit(q),
    by = tile ? 2 : 1,
    thick = (x: Node): number => (x.kids.length ? x.kids.reduce((a, k) => a + thick(k), 0) : Math.max(1, Math.round(many(x.n, u) / by))),
    on = (x: Node): number => {
      const T = thick(x);
      return !q.hits ? 0 : Math.min(T, (x.hit ?? 0) > 0 ? Math.max(1, Math.round((T * (x.hit ?? 0)) / (x.n || 1))) : 0);
    };
  if (!tile && (s.phone || !level(s, g, q, f, form, thick, on, false))) falling(s, g, q, f, form, thick, on);
  else if (tile) level(s, g, q, f, form, thick, on, true);
  if (!tile) {
    under(
      s,
      q.money
        ? `A thread is ${number(u, u < 1 ? 1 : 0)} in 100 chances.`
        : `One thread is ${number(u)} ${u === 1 ? "of" : ""} ${q.who || "people or things"}${u === 1 ? "" : ""}.`.replace("1 of ", "one of the "),
      true,
    );
    if (q.hits) under(s, `Threads that run past the end of a branch are those that ${ran(q)}.`, true);
  }
}

/** Left to right: a box for each question, and the ends down the right side. Says no where the page is too narrow for it. */
function level(
  s: Scene,
  g: Graph,
  q: Plan,
  f: Node,
  form: Form,
  thick: (x: Node) => number,
  on: (x: Node) => number,
  tile: boolean,
  boxed = 104,
): boolean {
  const W = s.w,
    R = W - (tile ? 1 : EDGE),
    z = s.tag,
    big = 32,
    H = s.tall ?? 0,
    E = q.root.ends,
    total = thick(q.root),
    p = tile ? Math.min(5, (H * 0.7) / total) : Math.min(1.9, 150 / total),
    thin = p * 0.58,
    lit = (x: Node) => inside(f, x),
    D = q.deep;
  const T = E.map((x) => (tile ? [] : ending(q, x, lit(x) && f.ends.length === 1, big, z))),
    tw = tile ? 0 : Math.max(...T.map((t) => s.size(t).w)) + 12,
    zone = q.hits ? (tile ? W * 0.12 : boxed < 104 ? 40 : 54) : 0,
    gate = R - tw - zone - (tile ? 0 : 2),
    I = q.N.filter((x) => x.kids.length);
  const boxText = (x: Node) => {
      if (tile) return [];
      const mean = q.money && x !== q.root;
      return [
        ...fitRows(s, mean ? cash(q, x.mean) : `${x.ask || "Split"}?`, boxed, lit(x) ? "b" : "r", 3).map((text) => ({
          text,
          weight: lit(x) || mean ? ("b" as const) : ("r" as const),
          row: true,
        })),
        ...(mean ? [{ text: "on average", tone: "muted" as const }] : []),
      ];
    },
    BT = new Map(I.map((x) => [x, boxText(x)] as const)),
    wide = Array.from({ length: D }, (_, d) => (tile ? W * 0.07 : Math.max(...I.filter((x) => x.deep === d).map((x) => s.size(BT.get(x)!).w)) + 20)),
    gapW = (gate - wide.reduce((a, b) => a + b, 0)) / D;
  const label = (x: Node) => {
      if (tile) return [];
      const hot = lit(x) || way(q, f).includes(x),
        two = q.money ? "" : x.kids.length ? (hot && x === f && q.hits ? `${pc(share(x))} of ${number(x.n)}` : number(x.n)) : "";
      return [
        ...fitRows(s, x.is, Math.min(150, gapW - 22), hot ? "b" : "r", 2).map((text) => ({
          text,
          weight: hot ? ("b" as const) : ("r" as const),
          row: true,
        })),
        ...(two ? [{ text: two, tone: "muted" as const }] : []),
      ];
    },
    LT = new Map(q.N.filter((x) => x !== q.root).map((x) => [x, gapW < 60 && !tile ? [] : label(x)] as const));
  if (
    !tile &&
    (gapW < 74 ||
      [...LT].some(([x, L]) => L.some((l) => /\u2026/.test(l.text)) || s.size(L).w > gapW - 14 || x === q.root) ||
      [...BT.values()].some((L) => L.some((l) => /\u2026/.test(l.text))))
  )
    return boxed > 60 ? level(s, g, q, f, form, thick, on, tile, boxed - 20) : false;
  const row = E.map((x, i) =>
      tile
        ? thick(x) * p + Math.max(5, (H * 0.88 - total * p) / E.length)
        : Math.max(thick(x) * p + 10, s.size(T[i]!).h + 12, s.size(LT.get(x)!).h + 10),
    ),
    high = row.reduce((a, b) => a + b, 0),
    Y = new Map<Node, number>();
  let y = tile ? Math.max(2, (H - high) / 2) : 0;
  E.forEach((x, i) => {
    Y.set(x, y + row[i]! / 2);
    y += row[i]!;
  });
  const mid = (x: Node): number => {
    if (Y.has(x)) return Y.get(x)!;
    const K = x.kids.map(mid),
      v = (K[0]! + K.at(-1)!) / 2;
    Y.set(x, v);
    return v;
  };
  mid(q.root);
  const X = (d: number) => 0.8 + wide.slice(0, d).reduce((a, b) => a + b, 0) + gapW * d,
    gapY = tile ? 2 : 5,
    tall = (x: Node) => Math.max(thick(x) * p + (x.kids.length - 1) * gapY + (tile ? 6 : 12), tile ? 10 : s.size(BT.get(x)!).h + 14);
  let least = 0;
  for (const x of I) least = Math.min(least, Y.get(x)! - tall(x) / 2);
  const down = tile ? 0 : 1 - least;
  const at = (x: Node) => Y.get(x)! + down;
  for (const x of I) box(s, "marks", { x: X(x.deep), y: at(x) - tall(x) / 2, w: wide[x.deep]! - 1, h: tall(x) });
  const marks: Mark[] = [],
    patches: (() => void)[] = [];
  for (const x of I) {
    let v = at(x) - (thick(x) * p + (x.kids.length - 1) * gapY) / 2;
    for (const k of x.kids) {
      const n = thick(k),
        hot = lit(k),
        sh: Shade = hot ? "strong" : "soft",
        lay = hot ? ("finding" as const) : ("marks" as const),
        from = X(x.deep) + wide[x.deep]! - 1,
        to = X(k.deep) - 0,
        end = k.kids.length ? to : gate,
        half = ((n - 1) * p) / 2,
        c = v + (n * p) / 2,
        H1 = on(k),
        into = k.kids.length ? at(k) : at(k);
      const some = k.ends.some((e) => f.ends.includes(e)),
        whose = k.ends.flatMap((e) => Array.from({ length: thick(e) }, () => f.ends.includes(e)));
      let dark1 = "",
        rest = "";
      for (let j = 0; j < n; j++) {
        const a = c - half + j * p,
          b = into - half + j * p,
          S = [{ u: from, v: a }, { u: k.deep < D ? to : gate, v: b }, ...(k.kids.length || k.deep >= D ? [] : [{ u: gate, v: b }])],
          d = run(across, S) + (!k.kids.length && j < H1 ? `H${r1(gate + zone - 6)}` : "");
        if (whose[j]) dark1 += d;
        else rest += d;
      }
      if (rest) threads(s, "marks", "soft", rest, thin);
      if (dark1) threads(s, "finding", "strong", dark1, thin * 1.12);
      if (!k.kids.length && zone) s.line(lay, `M${r1(gate)} ${r1(into - half - 5)}V${r1(into + half + 5)}`, "gx-run gx-s-ink");
      const t = LT.get(k)!,
        m = (from + (k.deep < D ? to : gate)) / 2;
      if (t.length)
        patches.push(() => {
          const z1 = s.size(t),
            cy = (c + into) / 2;
          patch(s, some ? "finding" : "marks", { x: m - z1.w / 2 - 4, y: cy - z1.h / 2 - 1, w: z1.w + 8, h: z1.h + 1 });
          s.write(some ? "finding" : "groups", t, m, cy - z1.h / 2, "middle");
        });
      marks.push({ x: k.kids.length ? X(k.deep) - 9 : gate + zone / 2, y: into, k: k.k, shade: sh });
      v += n * p + gapY;
      void end;
    }
  }
  for (const w of patches) w();
  if (!tile) {
    for (const x of I) {
      const t = BT.get(x)!,
        z1 = s.size(t);
      s.write(lit(x) ? "finding>marks" : "groups>marks", t, X(x.deep) + (wide[x.deep]! - 1) / 2, at(x) - z1.h / 2, "middle");
    }
    E.forEach((x, i) => s.write(lit(x) ? "finding>marks" : "groups>marks", T[i]!, gate + zone + 6, at(x) - s.size(T[i]!).h / 2));
  }
  s.h = tile ? H : Math.max(...E.map((x, i) => at(x) + row[i]! / 2), ...I.map((x) => at(x) + tall(x) / 2)) + 4;
  answers(s, form, g, marks, [f.k]);
  return true;
}

/** On a phone everybody comes down together on the left, and each group turns off to its own end, with the questions as headings on the way. */
function falling(s: Scene, g: Graph, q: Plan, f: Node, form: Form, thick: (x: Node) => number, on: (x: Node) => number): void {
  const W = s.w,
    R = W - EDGE,
    z = s.tag,
    big = 30,
    E = q.root.ends,
    total = thick(q.root),
    big1 = s.phone ? 1 : 2,
    p = Math.min(1.9, (84 * big1) / total),
    thin = p * 0.58,
    lit = (x: Node) => inside(f, x),
    D = q.deep,
    zone = (q.hits ? 40 : 14) * big1,
    near = (a: Node, b: Node) => {
      const A = way(q, a),
        B = way(q, b);
      let d = 0;
      while (A[d] && A[d] === B[d]) d++;
      return 3 + 3 * (D - d);
    };
  // The first group to turn off is on the right, so no thread crosses another.
  const gaps = E.slice(1).map((x, i) => near(E[i]!, x)),
    trunk = total * p + gaps.reduce((a, b) => a + b, 0),
    gate = trunk + 26 * big1,
    tx = gate + zone + 6,
    room = R - tx;
  let x0 = trunk;
  const off = E.map((x, i) => {
      if (i) x0 -= gaps[i - 1]!;
      const a = x0;
      x0 -= thick(x) * p;
      return a;
    }),
    first = fitRows(s, `${q.root.ask || "Split"}?`, R - 24, "b", 2).map((text) => ({ text, weight: "b" as const, row: true })),
    fz = s.size(first),
    bw = Math.max(trunk + 10, fz.w + 22),
    top = fz.h + 14;
  box(s, "marks", { x: 0.8, y: 1, w: bw, h: top });
  s.write("finding", first, bw / 2, 1 + (top - fz.h) / 2, "middle");
  let y = top + 14;
  const marks: Mark[] = [],
    place = (x: Node): void => {
      const hot = lit(x),
        lay = hot ? ("finding" as const) : ("groups" as const);
      if (x.kids.length) {
        const mean = q.money ? `${cash(q, x.mean)} on average` : `${x.ask || "split"}?`,
          L = [
            ...fitRows(s, x.is, room, hot ? "b" : "r", 3).map((text) => ({ text, weight: "b" as const, row: true })),
            ...fitRows(s, x === f && q.hits ? `${pc(share(x))} of ${number(x.n)} ${q.hit}` : "", room, "b", 2)
              .filter(Boolean)
              .map((text) => ({ text, weight: "b" as const })),
            ...fitRows(s, mean, room, "r", 2).map((text) => ({ text, tone: "muted" as const, row: true })),
          ],
          h = s.size(L).h;
        y += 6;
        s.write(lay, L, tx - 14 * Math.max(0, D - x.deep), y);
        marks.push({ x: tx, y: y + h / 2, k: x.k, shade: hot ? "strong" : "soft" });
        y += h + 8;
        x.kids.forEach(place);
        y += 4;
        return;
      }
      const i = E.indexOf(x),
        n = thick(x),
        T = ending(q, x, hot && f.ends.length === 1, big, z),
        name = fitRows(s, x.is, room, hot ? "b" : "r", 2).map((text) => ({ text, weight: hot ? ("b" as const) : ("r" as const), row: true })),
        one = T[0]!,
        two = T[1]!,
        w1 = s.m(one.text, one.size, one.weight),
        nh = s.size(name).h,
        th = one.size * LEAD,
        h = Math.max(nh + th, n * p + 10),
        c = y + h / 2,
        H1 = on(x);
      let d = "";
      const r = 16;
      for (let j = 0; j < n; j++) {
        const vx = off[i]! - (j + 0.5) * p,
          vy = c - ((n - 1) * p) / 2 + j * p,
          q1 = r + j * p;
        d += `M${r1(vx)} ${r1(top + 1)}V${r1(Math.max(top + 1, vy - q1))}Q${r1(vx)} ${r1(vy)} ${r1(vx + q1)} ${r1(vy)}H${r1(j < H1 ? gate + zone - 6 : gate)}`;
      }
      threads(s, hot ? "finding" : "marks", hot ? "strong" : "soft", d, hot ? thin * 1.12 : thin);
      if (q.hits)
        s.line(hot ? "finding" : "marks", `M${r1(gate)} ${r1(c - ((n - 1) * p) / 2 - 5)}V${r1(c + ((n - 1) * p) / 2 + 5)}`, "gx-run gx-s-ink");
      const y1 = c - (nh + th) / 2;
      s.write(lay, name, tx, y1);
      s.write(lay, [one], tx, y1 + nh);
      const left = room - w1 - 7,
        small =
          [two.text, two.text.replace(/^(of [\d,]+) .*/, "$1")].find((t) => s.m(t, two.size, two.weight) <= left) ??
          fitRows(s, two.text, left, two.weight, 1)[0]!;
      s.write(lay, [{ ...two, text: small }], tx + w1 + 7, y1 + nh + (one.size - two.size) * 0.92);
      marks.push({ x: gate, y: c, k: x.k, shade: hot ? "strong" : "soft" });
      y += h + 12;
    };
  q.root.kids.forEach(place);
  s.h = y - 4;
  answers(s, form, g, marks, [f.k]);
}

/* ---------------- in words ---------------- */

export function countForks(g: Graph, brief: boolean): string {
  const q = plan(g),
    u = unit(q),
    who = q.who || "people";
  if (q.money)
    return brief
      ? "Each choice, its chances and what they're worth."
      : `Each choice splits into what could happen. ${u === 1 ? "A thread is one chance in a hundred." : `A thread is ${number(u, 1)} chances in a hundred.`}`;
  const one = `One thread is ${u === 1 ? "one" : number(u)}${
    u === 1 && !q.who
      ? " person"
      : ` ${
          u === 1
            ? who
                .replace(/ies$/, "y")
                .replace(/([^s])s$/, "$1")
                .replace(/^people$/, "person")
            : who
        }`
  }.`;
  if (!q.who)
    return q.hits
      ? brief
        ? `Threads past the line ${ran(q)}.`
        : `${number(q.root.n)} records in all. Threads that run past the line are those that ${ran(q)}.`
      : `${number(q.root.n)} records, parted by each question.`;
  return q.hits
    ? brief
      ? `${number(q.root.n)} ${q.who}. Threads past the line ${ran(q)}.`
      : `${number(q.root.n)} ${q.who}. Threads that run past the line are those that ${ran(q)}.`
    : brief
      ? one
      : `${number(q.root.n)} ${q.who}, parted by each question. ${one}`;
}
/** "left" and "defaulted" are things people did; anything else is what they were. */
const ran = (q: Plan): string =>
  /^(?:admitted|hired|accepted|rejected|approved|refused|cured|infected|sold|damaged|affected|diagnosed|promoted|readmitted|selected|funded|detected|injured|arrested|broken|lost|re-?offended|spam|late|sick|ill|positive|negative|faulty)$/.test(
    q.hit,
  )
    ? q.hit === "lost" || /offended/.test(q.hit)
      ? q.hit
      : `were ${q.hit}`
    : /ed$|^(?:left|bought|quit|won|lost|fell|paid|came|went|got)\b/.test(q.hit)
      ? q.hit
      : q.hit === "yes"
        ? "came out as yes"
        : `came out as ${q.hit}`;
export function factsForks(g: Graph): Vouched[] {
  const q = plan(g),
    f = focus(g, q),
    out: Vouched[] = [],
    N = [f, ...q.N.filter((x) => x !== f)],
    money = q.unit ? { unit: q.unit } : {};
  for (const x of N) {
    const n = named(q, x);
    if (q.money) {
      if (x === q.root) continue;
      if (x.kids.length || q.N[x.up!] === q.root)
        out.push({ key: `mean:${x.k}`, value: x.mean, dp: Math.max(q.dp, 1), ...money, says: `on average expected value worth ${n}` });
      if (!x.kids.length) out.push({ key: `worth:${x.k}`, value: x.worth ?? 0, dp: q.dp, ...money, says: `worth payoff ${n}` });
      if (x.chance !== null && q.N[x.up!] !== q.root) out.push({ key: `chance:${x.k}`, value: x.chance, dp: 1, unit: "%", says: `chance ${n}` });
      continue;
    }
    if (q.hits)
      out.push(
        { key: `share:${x.k}`, value: share(x), dp: 1, unit: "%", says: `share rate ${q.hit} of ${n} ${x === q.root ? "overall all" : ""}` },
        { key: `hit:${x.k}`, value: x.hit ?? 0, dp: 0, of: x.n, whole: `n:${x.k}`, says: `${q.hit} of ${n}` },
      );
    out.push({ key: `n:${x.k}`, value: x.n, dp: 0, says: `${q.who} in ${n} how many went ${x === q.root ? "all total" : ""}` });
    if (x !== q.root) {
      out.push({ key: `part:${x.k}`, value: (100 * x.n) / (q.root.n || 1), dp: 1, unit: "%", says: `share of all ${q.who} that are ${n}` });
      if (q.hits && q.root.hit)
        out.push({
          key: `from:${x.k}`,
          value: (100 * (x.hit ?? 0)) / q.root.hit,
          dp: 1,
          unit: "%",
          says: `share of all ${q.hit} that come from ${n}`,
        });
    }
  }
  for (const x of N)
    for (const [i, d] of (x.is.match(/\d[\d,]*(?:\.\d+)?/g) ?? []).entries()) {
      const v = Number(d.replace(/,/g, ""));
      if (!out.some((o) => o.value === v && /^cut/.test(o.key)))
        out.push({
          key: `cut:${x.k}:${i}`,
          value: v,
          dp: (d.split(".")[1] ?? "").length,
          says: `answer to the question ${told(q, x)} degrees years over under more less`,
        });
    }
  const E = q.root.ends;
  if (q.money) {
    const M = [...q.root.kids].sort((a, b) => b.mean - a.mean);
    if (M.length > 1)
      out.push({
        key: "ahead",
        value: M[0]!.mean - M[1]!.mean,
        dp: Math.max(q.dp, 1),
        ...money,
        says: "more better difference between the two best choices on average",
      });
  } else if (q.hits) {
    const S = [...E].sort((a, b) => share(b) - share(a)),
      low = share(S.at(-1)!);
    if (low > 0) out.push({ key: "times", value: share(S[0]!) / low, dp: 1, says: "times as likely the highest share against the lowest" });
    if (q.root.n > f.n && share(f) > 0) {
      const rest = (100 * ((q.root.hit ?? 0) - (f.hit ?? 0))) / (q.root.n - f.n);
      out.push({ key: "others", value: rest, dp: 1, unit: "%", says: `share ${q.hit} of the rest everyone else others` });
      if (rest > 0) out.push({ key: "over", value: share(f) / rest, dp: 1, says: "times as likely as the rest" });
    }
  }
  out.push(
    { key: "ends", value: E.length, dp: 0, says: "groups ends in all" },
    { key: "asks", value: q.N.filter((x) => x.kids.length).length, dp: 0, says: "questions asked splits" },
  );
  return out;
}
export function speakForks(g: Graph): string {
  const q = plan(g),
    f = focus(g, q),
    E = q.root.ends,
    u = unit(q);
  if (q.money)
    return `${q.root.kids.map((x) => `${x.is}: ${cash(q, x.mean)} on average${x.kids.length ? `, ${x.kids.map((k) => `${cash(q, k.kids.length ? k.mean : (k.worth ?? 0))} at ${pc(k.chance ?? 0)} for ${quiet(k.is)}`).join(", ")}` : ""}`).join(". ")}.`;
  const one = (x: Node) => `${cap(named(q, x))}: ${q.hits ? `${pc(share(x))} ${q.hit}, of ${number(x.n)}` : number(x.n)}`;
  return `${number(q.root.n)}${q.who ? ` ${q.who}` : ""} in all${q.hits ? `, ${pc(share(q.root))} ${q.hit}` : ""}. ${[f, ...E.filter((x) => x !== f)].slice(0, 14).map(one).join(". ")}. One thread is ${number(u)}.`;
}
export function tableForks(g: Graph): Sheet {
  const q = plan(g),
    rows = q.N.filter((x) => x !== q.root),
    pre = (x: Node) => cap(named(q, x));
  if (q.money)
    return {
      heads: ["Branch", "Chance", "Worth", "On average"],
      rows: rows.map((x) => [
        pre(x),
        q.N[x.up!] === q.root ? "" : pc(x.chance ?? 0),
        x.kids.length ? "" : cash(q, x.worth ?? 0),
        x.kids.length || q.N[x.up!] === q.root ? cash(q, x.mean) : "",
      ]),
    };
  const all = (x: Node, n: string) => [n, number(x.n), pc((100 * x.n) / (q.root.n || 1)), ...(q.hits ? [number(x.hit ?? 0), pc(share(x))] : [])];
  return {
    heads: ["Group", "How many", "Share of all", ...(q.hits ? [cap(q.hit), `Share ${q.hit}`] : [])],
    rows: [all(q.root, "Everybody"), ...rows.map((x) => all(x, pre(x)))],
  };
}
export function pressForks(g: Graph, k: number): Readout {
  const q = plan(g),
    x = q.N[k],
    f = focus(g, q);
  if (!x) return { title: "Everybody", rows: [{ text: number(q.root.n) }] };
  const shade: Shade = inside(f, x) ? "strong" : "soft";
  if (q.money)
    return {
      title: cap(named(q, x)),
      rows: [
        { shade, text: x.kids.length ? `${cash(q, x.mean)} on average` : cash(q, x.worth ?? 0) },
        ...(q.N[x.up ?? 0] !== q.root && x.chance !== null ? [{ text: `${pc(x.chance)} chance` }] : []),
      ],
    };
  return {
    title: cap(named(q, x)),
    rows: [
      { shade, text: q.hits ? `${pc(share(x))} ${q.hit}` : number(x.n) },
      ...(q.hits ? [{ text: `${number(x.hit ?? 0)} of ${number(x.n)}` }] : []),
      { text: `${pc((100 * x.n) / (q.root.n || 1))} of all` },
      ...(x.kids.length && x.ask ? [{ text: `Next question: ${quiet(x.ask)}` }] : []),
    ],
  };
}
export function ownForks(g: Graph): string {
  const q = plan(g),
    f = focus(g, q),
    n = named(q, f),
    pick = (l: string[]) => l.find((t) => t.split(/\s+/).length <= 12) ?? l.at(-1)!;
  if (!q.root.kids.length || !(q.root.n > 0)) return "No branch has a number yet";
  if (q.money)
    return pick(
      f.kids.length || q.N[f.up ?? 0] === q.root
        ? [`${cap(f.is)} is worth ${cash(q, f.mean)} on average`, `This choice is worth ${cash(q, f.mean)} on average`]
        : [`${cap(n)} would be worth ${cash(q, f.worth ?? 0)}`, `This outcome would be worth ${cash(q, f.worth ?? 0)}`],
    );
  return q.hits
    ? pick([`${cap(n)}: ${pc(share(f))} ${q.hit}`, `${pc(share(f))} ${q.hit} with ${told(q, f)}`, `${pc(share(f))} of one group ${q.hit}`])
    : pick([`${cap(n)}: ${number(f.n)} of ${number(q.root.n)}`, `The largest group is ${number(f.n)} of ${number(q.root.n)}`]);
}
export function meansForks(g: Graph, t: string): Fault[] {
  const q = plan(g),
    f = focus(g, q),
    E = q.root.ends;
  if (E.length < 3) return [{ rule: "M7", what: "the tree has fewer than three ends" }];
  const most =
      /\b(?:most likely|highest|likeliest|worst|biggest share|largest share|riskiest|best|most money|worth (?:the )?most|most)\b/i.test(t) &&
      !/\bmost of\b/i.test(t),
    least = /\b(?:least likely|lowest|safest|smallest share|least|fewest)\b/i.test(t);
  if (q.money) {
    const M = q.root.kids.map((x) => x.mean),
      mine = way(q, f)[0];
    if (mine && most && mine.mean < Math.max(...M) - 1e-9)
      return [{ rule: "M11", what: `the title calls ${quiet(mine.is)} the best and another choice is worth more on average` }];
    if (mine && least && mine.mean > Math.min(...M) + 1e-9)
      return [{ rule: "M11", what: `the title calls ${quiet(mine.is)} the lowest and it isn't` }];
    return [];
  }
  if (!q.hits) return [];
  const S = q.N.filter((x) => x.deep === f.deep || (!x.kids.length && x.deep < f.deep)).map(share);
  if (most && share(f) < Math.max(...S) - 0.05 && /\blikel|risk|share|rate|high|worst\b/i.test(t))
    return [{ rule: "M11", what: `the title calls ${named(q, f)} the highest and it isn't` }];
  if (least && share(f) > Math.min(...S) + 0.05) return [{ rule: "M11", what: `the title calls ${named(q, f)} the lowest and it isn't` }];
  return [];
}
