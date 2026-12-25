import {
  answers,
  beside,
  cap,
  EDGE,
  fine,
  finish,
  fitRows,
  groups,
  LEAD,
  list,
  made,
  number,
  plainScale,
  plural,
  r1,
  say,
  set,
  squash,
  titleOf,
  under,
} from "./kit";
import { treeOf } from "./joins";
import type { Form, Graph, Mark, Scene, Vouched } from "./types";

/**
 * What is most like what, or what belongs to what. When things were joined step by step, every name has a line of its own, and two lines meet as far
 * along as the two sides differ; the fork the title is about is dark, with the smaller of its sides. When things belong to one another there is no
 * height, and the branches run from the whole to its parts. A row of its data is one node: its `name`, the fork it hangs from (`up`) and its height (`h`).
 */
type Node = {
  k: number;
  name: string;
  up: number | null;
  h: number;
  kids: number[];
  /** The ends under it, in the order drawn. */ ends: number[];
  deep: number;
  /** Its smaller side and its larger. */ a: number;
  b: number;
};
type Plan = { N: Node[]; root: number; tips: number; kin: boolean };
const memo = new WeakMap<object, Plan>(),
  titled = new WeakMap<object, string>();
function plan(g: Graph): Plan {
  const key = `${g.r.title}|${(g.r.strongs ?? []).join()}|${g.r.facts.map((f) => f.key).join()}`,
    had = memo.get(g.data);
  if (had && titled.get(g.data) === key) return had;
  titled.set(g.data, key);
  const L = g.col("name")?.levels ?? [],
    U = g.col("up")?.v ?? [],
    H = g.val("h"),
    tips = set(g, "tips", 0),
    N = L.map((name, k): Node => ({ k, name, up: U[k] ?? null, h: H[k] ?? 0, kids: [], ends: [], deep: 0, a: k, b: k }));
  for (const n of N) {
    for (let k = n.up, i = 0; k !== null && k !== undefined; k = N[k]?.up ?? null)
      if (k === n.k || i++ > N.length) {
        n.up = null;
        break;
      }
    if (n.up !== null && !N[n.up]) n.up = null;
  }
  for (const n of N) if (n.up !== null) N[n.up]?.kids.push(n.k);
  const root = Math.max(
    0,
    N.findIndex((n) => n.up === null),
  );
  // The way to the fork the title is about goes first, then the smaller side of each, so the finding stands at the top.
  const way = new Set<number>(),
    walk = (k: number, d: number): number[] => {
      const n = N[k]!;
      n.deep = d;
      if (!n.kids.length) return (n.ends = [k]);
      const S = n.kids.map((c) => ({ c, e: walk(c, d + 1) })).sort((x, y) => x.e.length - y.e.length || x.c - y.c);
      n.a = S[0]!.c;
      n.b = S.at(-1)!.c;
      S.sort((x, y) => Number(way.has(y.c)) - Number(way.has(x.c)));
      n.kids = S.map((q) => q.c);
      return (n.ends = S.flatMap((q) => q.e));
    };
  const q = { N, root, tips, kin: set(g, "kin", false) };
  walk(root, 0);
  let k: number | null = focus(g, q);
  while (k !== null) {
    way.add(k);
    k = N[k]!.up;
  }
  if (!q.kin) walk(root, 0);
  memo.set(g.data, q);
  return q;
}
const bound = (g: Graph): string[] => g.r.facts.filter((f) => g.r.title.includes(`{${f.id}}`)).map((f) => f.key ?? "");
/** The fork the title is about: the one whose height or size it gives, the highest when it gives several, then the first that holds every name it picks out, and the last join of all when it says neither. */
function focus(g: Graph, q: Plan): number {
  const at = new Map(q.N.map((n) => [n.name, n.k])),
    own = q.kin ? (g.r.strongs ?? []).map((s) => at.get(s)).find((k) => k !== undefined && q.N[k]!.kids.length > 0) : undefined;
  if (own !== undefined) return own;
  const told = bound(g)
    .filter((k) => /^(?:h|less|more|under|share|kids):/.test(k))
    .map((k) => at.get(k.slice(k.indexOf(":") + 1)))
    .filter((k): k is number => k !== undefined);
  if (told.length) return told.sort((a, b) => q.N[b]!.h - q.N[a]!.h || q.N[a]!.deep - q.N[b]!.deep)[0]!;
  const S = (g.r.strongs ?? []).map((s) => at.get(s)).filter((k): k is number => k !== undefined);
  if (S.length) {
    let k: number | null = S[0]!;
    if (q.kin && q.N[k]!.kids.length) return k;
    if (S.length === 1) return q.N[k]!.up ?? q.root;
    while (k !== null && !S.every((x) => q.N[k!]!.ends.includes(x))) k = q.N[k]!.up;
    return k ?? q.root;
  }
  return q.kin ? (q.N[q.root]!.kids.at(-1) ?? q.root) : q.root;
}
/** What is drawn dark: a whole branch, or at the last join only the smaller side, as everything is under that one. */
function dark(q: Plan, f: number): Set<number> {
  const out = new Set<number>([f]),
    add = (k: number) => {
      out.add(k);
      q.N[k]!.kids.forEach(add);
    };
  if (f === q.root && !q.kin) add(q.N[f]!.a);
  else add(f);
  return out;
}
const words = (t: string): number => t.split(/\s+/).filter((w) => /[a-z]/i.test(w)).length,
  many = (g: Graph): string => g.r.names.rows || "names",
  unitOf = (g: Graph): string | undefined => g.col("h")?.unit,
  dpOf = (g: Graph): number => g.col("h")?.dp ?? 0,
  high = (g: Graph, k: number): string => say(plan(g).N[k]?.h ?? 0, dpOf(g), unitOf(g));
const names = (q: Plan, k: number, most = 6): string => {
  const E = q.N[k]!.ends.map((e) => q.N[e]!.name);
  return E.length <= most ? list(E) : `${number(E.length)} of them, ${list(E.slice(0, 3))} among them`;
};

export const tree: Form = {
  id: "tree",
  offers(t, m) {
    const q = treeOf(t, m);
    return q
      ? [
          {
            form: "tree",
            table: t.id,
            parts: {},
            says:
              q.kind === "kin"
                ? `what belongs to what, as a branching tree of ${number(q.tips)} ends`
                : `which of ${number(q.tips)} are most alike, joined step by step as a tree`,
          },
        ]
      : [];
  },
  fromFile(o, told, m) {
    const t = m.tables.find((x) => x.id === o.table),
      q = t && treeOf(t, m);
    if (!t || !q) return { miss: "no tree in this table", ask: "Which two were joined at each step, and how far apart were they?" };
    const L = q.nodes.map((n) => n.name),
      row = /\b(?:join|step|merge|cluster|row|link|pair)s?\b/i.test(told.rowIs ?? "") || !told.rowIs ? "name" : told.rowIs.toLowerCase(),
      measure =
        told.measure && !/height|distance/i.test(told.measure)
          ? told.measure.replace(/,?\s*\(?%\)?$/, "")
          : q.measure === "Height" || q.measure === "Distance"
            ? "How far they differ"
            : q.measure;
    return finish(
      tree,
      {
        t,
        data: {
          rows: L.length,
          cols: [
            groups("name", L, L),
            groups(
              "up",
              q.nodes.map((n) => (n.up === null ? null : L[n.up]!)),
              L,
            ),
            made(
              "h",
              q.nodes.map((n) => n.h),
              q.dp,
              q.unit ?? (q.kind === "merged" && percent(told.measure, m.wrote ?? m.text) ? "%" : undefined),
            ),
          ],
        },
        names: {
          name: cap(row),
          row,
          rows: row === "name" ? "names" : (told.rowsAre || plural(row, 2)).toLowerCase(),
          h: cap(measure),
          up: "Joined at",
        },
        set: { tips: q.tips, kin: q.kind === "kin", in: !!q.ranks },
        y: ["h"],
        notes: q.notes,
      },
      told,
      m.wrote ?? m.text,
    );
  },
  facts(g) {
    const q = plan(g),
      out: Vouched[] = [],
      M = `${g.r.names.h ?? ""} differ apart`;
    const F = q.N.filter((n) => n.kids.length).sort((a, b) => (q.kin ? a.deep - b.deep : b.h - a.h) || a.k - b.k);
    if (q.kin)
      for (const n of F.filter((x) => x.k !== q.root).slice(0, 200))
        out.push(
          { key: `under:${n.name}`, value: n.ends.length, dp: 0, says: `${many(g)} ends under in ${n.name} belong` },
          { key: `share:${n.name}`, value: (100 * n.ends.length) / q.tips, dp: 1, unit: "%", says: `share of ${many(g)} in ${n.name}` },
          { key: `kids:${n.name}`, value: n.kids.length, dp: 0, says: `straight under ${n.name} children report branches` },
        );
    else
      for (const n of F.slice(0, 200)) {
        const a = q.N[n.a]!,
          b = q.N[n.b]!,
          top = n.k === q.root,
          all = n.ends
            .slice(0, 6)
            .map((e) => q.N[e]!.name)
            .join(" ");
        out.push(
          {
            key: `h:${n.name}`,
            value: n.h,
            dp: dpOf(g),
            ...(unitOf(g) ? { unit: unitOf(g)! } : {}),
            says: `${M} ${all} ${top ? "last join rest other all" : "inside join"}`,
          },
          {
            key: `less:${n.name}`,
            value: a.ends.length,
            dp: 0,
            says: `${many(g)} ${a.ends
              .slice(0, 6)
              .map((e) => q.N[e]!.name)
              .join(" ")} smaller side group`,
          },
          { key: `more:${n.name}`, value: b.ends.length, dp: 0, says: `other ${many(g)} rest larger side group` },
        );
      }
    out.push(
      { key: "tips", value: q.tips, dp: 0, says: `${many(g)} in all` },
      { key: "forks", value: F.length, dp: 0, says: "joins forks steps in all" },
    );
    return out;
  },
  draw(s, g) {
    const q = plan(g);
    if (q.kin) branches(s, g, q);
    else joined(s, g, q);
  },
  tile(s, g) {
    const q = plan(g),
      f = focus(g, q),
      D = dark(q, f),
      H = s.tall ?? s.w * 0.75,
      W = s.w,
      y = heights(q, 6, (H - 12) / Math.max(1, q.N[q.root]!.ends.length)),
      top = Math.max(1e-9, ...q.N.map((n) => n.h)),
      deep = Math.max(1, ...q.N.map((n) => n.deep)),
      X = (n: Node) => (q.kin ? 8 + ((W - 20) * n.deep) / deep : 4 + ((W - 34) * n.h) / top),
      draw = (want: (k: number) => boolean) => {
        let d = "";
        for (const n of q.N)
          if (n.kids.length) {
            for (const c of n.kids) if (want(c)) d += `M${r1(X(q.N[c]!))} ${r1(y[c]!)}H${r1(X(n))}`;
            const S = n.kids.filter((c) => want(c) || (n.k === f && want(f)));
            if (S.length) d += `M${r1(X(n))} ${r1(Math.min(y[n.k]!, ...S.map((c) => y[c]!)))}V${r1(Math.max(y[n.k]!, ...S.map((c) => y[c]!)))}`;
          }
        return d;
      };
    const way = new Set<number>();
    if (q.kin) for (let k: number | null = f; k !== null; k = q.N[k]!.up) way.add(k);
    s.h = H;
    fine(s, "marks", "soft", `${draw((k) => !D.has(k) && !way.has(k))}M${r1(X(q.N[q.root]!))} ${r1(y[q.root]!)}H${r1(q.kin ? 0 : W)}`, 1.3);
    fine(
      s,
      "finding",
      "strong",
      draw((k) => (D.has(k) && k !== f) || way.has(k)),
      2,
    );
    s.marks("finding", "strong", [[X(q.N[f]!), y[f]!]], 5, { halo: true });
    answers(s, tree, g, [{ x: X(q.N[f]!), y: y[f]!, k: f, shade: "strong" }], [f]);
  },
  count(g, brief) {
    const q = plan(g),
      told = /^\S+(?: \S+){1,2}$/.test(g.r.names.h ?? "") ? g.r.names.h! : "";
    return q.kin
      ? brief
        ? `Lines join each ${g.r.names.row} to what it's under.`
        : `A line runs from each ${g.r.names.row} back to what it ${set(g, "in", false) ? "belongs to" : "comes under"}.`
      : brief
        ? told
          ? `Forks show ${told.charAt(0).toLowerCase()}${told.slice(1)}.`
          : "Forks further right differ more."
        : "Each fork joins the two groups most alike. The further right it is, the more they differ.";
  },
  speak(g) {
    const q = plan(g),
      f = focus(g, q),
      n = q.N[f]!,
      a = n.a,
      b = n.b;
    if (!n.kids.length) return `${number(q.tips)} ${many(g)} in all.`;
    if (q.kin) return `${number(q.tips)} ${many(g)} in all. ${n.name} has ${number(n.ends.length)} under it: ${names(q, f)}.`;
    const near1 = q.N.filter((x) => x.kids.length).sort((x, y) => x.h - y.h)[0]!;
    return `${cap(names(q, a))} ${q.N[a]!.ends.length === 1 ? "meets" : "meet"} ${f === q.root ? "the other" : "another"} ${number(q.N[b]!.ends.length)} at ${high(g, f)}. The most alike are ${names(q, near1.k)}, at ${high(g, near1.k)}. ${number(q.tips)} ${many(g)} in all.`;
  },
  table(g) {
    const q = plan(g),
      F = q.N.filter((n) => n.kids.length),
      own = (k: number) =>
        list(q.N[k]!.ends.map((e) => q.N[e]!.name).slice(0, 12)) + (q.N[k]!.ends.length > 12 ? `, and ${number(q.N[k]!.ends.length - 12)} more` : "");
    if (q.kin) {
      const S = F.sort((a, b) => a.deep - b.deep || b.ends.length - a.ends.length).slice(0, 60);
      return {
        heads: ["Branch", "Under it", `${cap(many(g))} in it`, "Belongs to"],
        rows: [
          ...S.map((n) => [
            n.name,
            list(n.kids.slice(0, 12).map((c) => q.N[c]!.name)) + (n.kids.length > 12 ? `, and ${number(n.kids.length - 12)} more` : ""),
            number(n.ends.length),
            n.up === null ? "" : q.N[n.up]!.name,
          ]),
          [`All ${many(g)}`, "", number(q.tips), ""],
        ],
      };
    }
    const S = F.sort((a, b) => b.h - a.h || a.k - b.k).slice(0, 60);
    return {
      heads: ["One side", `${cap(many(g))} in it`, "Other side", `${cap(many(g))} in it`, `${g.r.names.h ?? "Height"} where they meet`],
      rows: S.map((n) => [own(n.a), number(q.N[n.a]!.ends.length), own(n.b), number(q.N[n.b]!.ends.length), high(g, n.k)]),
    };
  },
  press(g, k) {
    const q = plan(g),
      n = q.N[k],
      D = dark(q, focus(g, q));
    if (!n) return { title: cap(many(g)), rows: [{ text: `${number(q.tips)} in all` }] };
    const shade = D.has(k) ? ("strong" as const) : ("soft" as const);
    if (q.kin)
      return {
        title: n.name,
        rows: [
          ...(n.kids.length
            ? [{ shade, text: `${number(n.ends.length)} ${many(g)} under it` }, { text: names(q, k) }]
            : [{ shade, text: cap(g.r.names.row ?? "name") }]),
          ...(n.up !== null ? [{ text: `Belongs to ${q.N[n.up]!.name}` }] : []),
        ],
      };
    if (!n.kids.length) {
      const u = n.up === null ? null : q.N[n.up]!,
        o = u?.kids.find((c) => c !== k);
      return {
        title: n.name,
        rows: [
          { shade, text: u ? `Meets ${o === undefined ? "the rest" : names(q, o, 3)}` : "Alone" },
          ...(u ? [{ text: `${g.r.names.h}: ${high(g, u.k)}` }] : []),
        ],
      };
    }
    return { title: high(g, k), rows: [{ shade, text: names(q, n.a) }, { text: `with ${names(q, n.b)}` }] };
  },
  own(g) {
    const q = plan(g),
      f = focus(g, q),
      n = q.N[f]!;
    if (!n.kids.length) return `${number(q.tips)} ${many(g)}, joined step by step`;
    if (q.kin) return `${squash(n.name)} has ${number(n.ends.length)} of the ${number(q.tips)} ${many(g)}`;
    const a = q.N[n.a]!,
      b = q.N[n.b]!,
      two = a.ends.length + b.ends.length === 2;
    return two
      ? `${a.name} and ${b.name} differ by ${high(g, f)}`
      : `${number(a.ends.length)} ${a.ends.length === 1 ? (g.r.names.row ?? "name") : many(g)} ${a.ends.length === 1 ? "meets" : "meet"} ${f === q.root ? "the" : "an"}${f === q.root ? " " : ""}other ${number(b.ends.length)} at ${high(g, f)}`;
  },
  means(g, a) {
    const q = plan(g),
      keys = bound(g),
      t = a.title || titleOf(g);
    if (
      !keys.some((k) => !/^(?:tips|forks)$/.test(k)) &&
      !(g.r.strongs ?? []).length &&
      !/\b(?:group|side|split|apart|differ|alike|similar|close|separate|cluster|branch|belong)/i.test(t)
    )
      return [{ rule: "M1", what: "the title says nothing of who is like whom" }];
    // "Most alike" is the lowest fork of all.
    if (!q.kin && /\b(?:most (?:alike|similar)|closest|nearest)\b/i.test(t) && (g.r.strongs ?? []).length) {
      const f = q.N[focus(g, q)]!;
      if (q.N.some((n) => n.kids.length && n.h < f.h - 1e-9)) return [{ rule: "M11", what: "two others are more alike" }];
    }
    return [];
  },
};
/** Heights with no unit in a file whose write-up gives them in per cent. */
const percent = (measure: string | undefined, text: string): boolean =>
  /%|per ?cent/i.test(measure ?? "") || /\b(?:join\w*|linkage|cluster\w*|differ\w*)\b[^.]{0,80}\d%/i.test(text);
/** How high each node stands: the ends one under another, and a fork midway between its first side and its last. */
function heights(q: Plan, top: number, pitch: number): number[] {
  const y = q.N.map(() => top);
  q.N[q.root]!.ends.forEach((e, i) => {
    y[e] = top + (i + 0.5) * pitch;
  });
  const up = (k: number): number => {
    const n = q.N[k]!;
    if (!n.kids.length) return y[k]!;
    const v = n.kids.map(up);
    return (y[k] = (v[0]! + v.at(-1)!) / 2);
  };
  up(q.root);
  return y;
}
const spare = (g: Graph): number => (g.brief ? 40 - 5 - words(titleOf(g)) - words(tree.count(g, true)) : 99);

function joined(s: Scene, g: Graph, q: Plan): void {
  const W = s.w,
    ph = s.phone,
    z = s.tag,
    f = focus(g, q),
    n = q.N[f]!,
    D = dark(q, f),
    big = ph ? 29 : 40,
    E = q.N[q.root]!.ends,
    pitch = Math.max(E.length > 200 ? 1.8 : 3, Math.min(ph ? 22 : 25, 560 / E.length)),
    a = q.N[n.a]!,
    b = q.N[n.b]!;
  let room = spare(g);
  const A = number(a.ends.length),
    B = number(b.ends.length),
    other = f === q.root ? "the other" : "another",
    pair = a.ends.length + b.ends.length === 2,
    tail = pair
      ? [`where ${a.name} meets ${b.name}`, `between ${a.name} and ${b.name}`, "apart"]
      : a.ends.length === 1
        ? [`where ${a.name} meets ${other} ${B}`, `from ${other} ${B}`, `from ${B}`]
        : [`where these ${A} meet ${other} ${B}`, `these ${A} from ${other} ${B}`, `between ${A} and ${B}`],
    keep = words(tail[2]!);
  room -= keep;
  const base = words(g.r.names.h ?? "");
  // Names down the side: those of the dark side first, and all of them or none of the rest, or a reader would ask who the others are.
  const lit = E.filter((e) => D.has(e)),
    rest = E.filter((e) => !D.has(e)),
    cost = (S: number[]) => S.reduce((k, e) => k + words(q.N[e]!.name), 0),
    fits = pitch >= z * 1.12,
    show = new Set<number>();
  if (fits && cost(lit) <= room) {
    lit.forEach((e) => show.add(e));
    room -= cost(lit);
    if (cost(rest) <= room) {
      rest.forEach((e) => show.add(e));
      room -= cost(rest);
    }
  }
  const text = tail.find((t) => words(t) - keep <= room)!;
  room -= words(text) - keep;
  const axis = base <= room ? (g.r.names.h ?? "") : "";
  const cut = (e: number) => fitRows(s, q.N[e]!.name, ph ? 110 : 190, D.has(e) ? "b" : "r", 1)[0] ?? "",
    nameW = show.size ? Math.max(...[...show].map((e) => s.m(cut(e), z, D.has(e) ? "b" : "r"))) + 12 : 4,
    atRoot = f === q.root,
    numW = Math.max(s.m(high(g, f), big, "f"), ph ? 74 : 110),
    x0 = nameW + EDGE,
    x1 = W - EDGE - (atRoot ? numW + 14 : 26),
    strip = atRoot ? 0 : big * LEAD + 12,
    top = 6 + strip,
    y = heights(q, top, pitch),
    foot = top + pitch * E.length,
    S = plainScale(0, Math.max(...q.N.map((k) => k.h), 1e-9), x0, x1, { zero: true, n: ph ? 3 : 5, ...(unitOf(g) ? { unit: unitOf(g)! } : {}) }),
    far = Math.max(1e-9, ...q.N.map((k) => k.h)),
    X = (v: number) => x0 + ((x1 - x0) * v) / far,
    X1 = (k: number) => X(Math.max(0, q.N[k]!.h));
  // A light line up from each number of the scale, so that a fork can be read off from anywhere.
  const T = S.ticks.filter((t) => t.v <= far * 1.001);
  if (T.length) s.add("ground", `<path class="gx-l gx-grid" d="${T.map((t) => `M${r1(X(t.v))} ${r1(top)}V${r1(foot + 5)}`).join("")}"/>`);
  for (const t of T) s.write("ground", [{ text: t.text, tone: "muted", tick: true, size: z - 1 }], X(t.v), foot + 8, t.v === 0 ? "start" : "middle");
  if (axis) s.write("ground", [{ text: axis, tone: "muted" }], x0, foot + 9 + z * LEAD, "start");
  // Each side runs along to its fork with a soft corner, and the fork stands upright between them.
  const side = (c: number, k: number): string => {
    const xa = X1(c),
      xb = X1(k),
      ya = y[c]!,
      yb = y[k]!,
      r = Math.max(0, Math.min(5, Math.abs(yb - ya) / 2, Math.max(0, xb - xa) / 2)),
      d = yb > ya ? 1 : -1;
    return r < 0.6
      ? `M${r1(xa)} ${r1(ya)}H${r1(xb)}V${r1(yb)}`
      : `M${r1(xa)} ${r1(ya)}H${r1(xb - r)}Q${r1(xb)} ${r1(ya)} ${r1(xb)} ${r1(ya + d * r)}V${r1(yb)}`;
  };
  const thin = E.length > 120 ? 0.8 : E.length > 60 ? 1 : 1.4;
  let soft = "",
    hard = "";
  for (const m of q.N)
    for (const c of m.kids) {
      const d = side(c, m.k);
      if (D.has(c) && (c !== f || f === q.root)) hard += d;
      else soft += d;
    }
  soft += `M${r1(X1(q.root))} ${r1(y[q.root]!)}H${r1(X1(q.root) + (atRoot ? 8 : 18))}`;
  fine(s, "marks", "soft", soft, thin);
  fine(s, "finding", "strong", hard, E.length > 120 ? 1.3 : 2.2);
  const forks = q.N.filter((m) => m.kids.length),
    small = E.length > 60 ? 1.6 : 2.6;
  s.marks(
    "marks",
    "soft",
    forks.filter((m) => !D.has(m.k)).map((m) => [X1(m.k), y[m.k]!]),
    small,
    { halo: true },
  );
  s.marks(
    "finding",
    "strong",
    forks.filter((m) => D.has(m.k) && m.k !== f).map((m) => [X1(m.k), y[m.k]!]),
    small + 0.6,
    { halo: true },
  );
  s.marks("finding", "strong", [[X1(f), y[f]!]], ph ? 5.5 : 6.5, { halo: true });
  for (const e of show) beside(s, D.has(e) ? "finding>marks" : "groups>marks", [{ text: cut(e), weight: D.has(e) ? "b" : "r" }], EDGE, y[e]!);
  s.room.hold({ x: x0 - 4, y: top, w: X1(f) - x0 + 4, h: foot - top }, "mark");
  // The height where the two sides of the finding meet, and in small type that of the last join inside each of them.
  const lines = [
      { text: high(g, f), size: big, weight: "f" as const },
      ...fitRows(s, text, atRoot ? numW + 6 : 190, "b", 4).map((t) => ({ text: t, weight: "b" as const })),
    ],
    size = s.size(lines);
  if (atRoot) {
    s.write("finding", lines, X1(f) + 14, Math.max(top, Math.min(foot - size.h, y[f]! - size.h / 2)), "start", { halo: true });
  } else {
    const w = s.m(high(g, f), big, "f") + 10;
    s.write("finding", [lines[0]!], EDGE, 0, "start", { halo: true });
    beside(
      s,
      "finding",
      fitRows(s, text, W - EDGE - w - 4, "b", 2).map((t) => ({ text: t, weight: "b" as const })),
      EDGE + w,
      big * 0.62,
    );
  }
  const inside = (atRoot ? n.kids : [q.root, f]).filter((c) => q.N[c]!.kids.length && pitch >= 12);
  for (const c of inside) {
    const t = high(g, c),
      w = s.m(t, z, "r"),
      x = X1(c) + 6,
      yy = y[c]! - z * 0.95,
      box = { x: x - 3, y: yy - z * 0.45, w: w + 6, h: z * LEAD };
    if (
      forks.some((m) => m.k !== c && X1(m.k) > box.x - 3 && X1(m.k) < box.x + box.w + 3 && y[m.k]! > box.y - 2 && y[m.k]! < box.y + box.h + 2) ||
      q.N.some(
        (m) =>
          m.kids.length &&
          m.k !== c &&
          X1(m.k) > box.x &&
          X1(m.k) < box.x + box.w &&
          Math.min(...m.kids.map((k) => y[k]!)) < box.y + box.h &&
          Math.max(...m.kids.map((k) => y[k]!)) > box.y,
      )
    )
      continue;
    if (x + w < (atRoot ? X1(f) : W) - 4 && q.N[c]!.kids.length)
      s.write(D.has(c) ? "finding" : "groups", [{ text: t }], x, yy - z * 0.45, "start", { halo: true });
  }
  if (!show.size) under(s, `${number(E.length)} ${many(g)}, one line each.`, true);
  s.h = foot + 10 + z * LEAD * (axis ? 2 : 1) + 4;
  answers(
    s,
    tree,
    g,
    [
      ...forks.map((m): Mark => ({ x: Math.min(W, X1(m.k)), y: y[m.k]!, k: m.k, shade: D.has(m.k) ? "strong" : "soft" })),
      ...E.map((e): Mark => ({ x: x0, y: y[e]!, k: e, shade: D.has(e) ? "strong" : "soft" })),
    ],
    [f],
  );
}
/** What belongs to what: from the whole on the left out to its parts, each branch in one sweep. */
function branches(s: Scene, g: Graph, q: Plan): void {
  const W = s.w,
    ph = s.phone,
    z = s.tag,
    f = focus(g, q),
    n = q.N[f]!,
    D = dark(q, f),
    big = ph ? 32 : 40,
    E = q.N[q.root]!.ends,
    pitch = Math.max(E.length > 200 ? 2 : 4, Math.min(ph ? 21 : 23, 560 / E.length)),
    deep = Math.max(1, ...q.N.map((m) => m.deep));
  let room = spare(g) - words(`${set(g, "in", false) ? "in" : "under"} ${n.name}`);
  const fits = pitch >= z * 1.12;
  const lines = [
      { text: number(n.ends.length), size: big, weight: "f" as const },
      ...fitRows(s, `${set(g, "in", false) ? "in" : "under"} ${n.name}`, ph ? 140 : 220, "b", 2).map((t) => ({ text: t, weight: "b" as const })),
    ],
    size = s.size(lines),
    cost = (S: number[]) => S.reduce((k, e) => k + words(q.N[e]!.name), 0),
    lit = E.filter((e) => D.has(e)),
    rest = E.filter((e) => !D.has(e)),
    show = new Set<number>();
  if (fits && cost(lit) <= room) {
    lit.forEach((e) => show.add(e));
    room -= cost(lit);
    if (cost(rest) <= room) {
      rest.forEach((e) => show.add(e));
      room -= cost(rest);
    }
  }
  const cut = (e: number) => fitRows(s, q.N[e]!.name, ph ? 124 : 190, D.has(e) ? "b" : "r", 1)[0] ?? "",
    nameW = show.size ? Math.max(...[...show].map((e) => s.m(cut(e), z, D.has(e) ? "b" : "r"))) + 12 : 10,
    x1 = W - EDGE - nameW,
    X = (k: number) => 10 + ((x1 - 10) * q.N[k]!.deep) / deep,
    few = E.length * pitch < 330,
    top = few ? big * LEAD + 12 : size.h * 0.5,
    y = heights(q, top, pitch),
    sweep = (a: number, b: number) => {
      const xa = X(a),
        xb = X(b),
        m = (xa + xb) / 2;
      return `M${r1(xa)} ${r1(y[a]!)}C${r1(m)} ${r1(y[a]!)} ${r1(m)} ${r1(y[b]!)} ${r1(xb)} ${r1(y[b]!)}`;
    };
  const foot = top + pitch * E.length;
  // The way from the whole to the branch is dark too, or it would hang in the air.
  const way = new Set<number>();
  for (let k: number | null = f; k !== null; k = q.N[k]!.up) way.add(k);
  let soft = "",
    hard = "",
    path = "";
  for (const m of q.N)
    for (const c of m.kids) {
      const d = sweep(m.k, c);
      if (D.has(c) && c !== f) hard += d;
      else if (way.has(c)) path += d;
      else soft += d;
    }
  fine(s, "marks", "soft", soft, E.length > 120 ? 0.8 : 1.2);
  fine(s, "finding", "strong", hard, E.length > 120 ? 1.1 : 1.8);
  fine(s, "finding", "strong", path, 2.4);
  const r = Math.min(ph ? 3.6 : 4.2, Math.max(1.4, pitch * 0.34)),
    dotsOf = (S: Node[]): [number, number][] => S.map((m) => [X(m.k), y[m.k]!]);
  s.marks("marks", "soft", dotsOf(q.N.filter((m) => !D.has(m.k) && !way.has(m.k))), r, { halo: true });
  s.marks("finding", "strong", dotsOf(q.N.filter((m) => m.k !== f && (D.has(m.k) || way.has(m.k)))), r, { halo: true });
  s.marks("finding", "strong", [[X(f), y[f]!]], ph ? 6.5 : 7.5, { halo: true });
  for (const e of show) beside(s, D.has(e) ? "finding>marks" : "groups>marks", [{ text: cut(e), weight: D.has(e) ? "b" : "r" }], X(e) + 10, y[e]!);
  // Few ends hang near the whole, so its corner is clear: over it when the branch is below, under it when it is above.
  const low = y[f]! > (top + foot) / 2;
  if (few) {
    const w = s.m(lines[0]!.text, big, "f") + 10;
    s.write("finding", [lines[0]!], EDGE, 0, "start", { halo: true });
    beside(
      s,
      "finding",
      [
        {
          text: lines
            .slice(1)
            .map((l) => l.text)
            .join(" "),
          weight: "b",
        },
      ],
      EDGE + w,
      big * 0.62,
    );
  } else s.write("finding", lines, EDGE, low ? 0 : foot - size.h, "start", { halo: true });
  for (const m of [...q.N]
    .filter((m) => m.kids.length && m.deep === 1 && m.k !== f)
    .sort((a, b) => b.ends.length - a.ends.length)
    .slice(0, 5)) {
    const t = m.name,
      w = s.m(t, z, "r");
    if (
      words(t) > room ||
      !/[a-z]/i.test(t) ||
      q.N.some(
        (o) =>
          o.deep === 1 && o.k !== m.k && y[o.k]! < y[m.k]! === y[m.k]! <= y[q.root]! && Math.abs(o.deep === 1 ? y[o.k]! - y[m.k]! : 99) < z * 2.6,
      )
    )
      continue;
    const under1 = y[m.k]! > y[q.root]! + 2,
      box = { x: X(m.k) - w - 2, y: y[m.k]! + (under1 ? z * 0.5 : -z * 1.75), w, h: z * LEAD };
    if (box.x < 0 || !s.room.free(box, 4)) continue;
    s.write("groups>marks", [{ text: t }], X(m.k) - 2, box.y, "end", { halo: true });
    room -= words(t);
  }
  s.h = foot + 8;
  answers(
    s,
    tree,
    g,
    q.N.map((m): Mark => ({ x: X(m.k), y: y[m.k]!, k: m.k, shade: D.has(m.k) ? "strong" : "soft" })),
    [f],
  );
}
