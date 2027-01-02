import { cap, has, kept, low, mean, sayCol, squash } from "./kit";
import { fitLine, plainName } from "../num";
import { sorts } from "./match";
import type { Col } from "../table";
import type { Material, Table } from "./types";

/**
 * Finding cases placed by two worked-out numbers: the first two of a principal component analysis, an ordination, a map of what is alike (UMAP, t-SNE), a
 * discriminant analysis; and the two resonances of a vowel. The headings alone settle it, since no other two columns of numbers can be told from these.
 */
export type Way = "parts" | "map" | "vowel";
export type Spots = {
  way: Way;
  parts: Record<string, string>;
  /** What the two are called: "First component". */ first: string;
  second: string;
  /** How much of what varies each holds, in per cent, where the write-up, the heading or a note over the table says. */ holds:
    | [number, number]
    | null;
  /** The same things placed twice, once in each of two groups: the vowels of two sets of speakers. */ joined?: boolean;
};
const FAMILY: [RegExp, Way, string][] = [
  [/^(?:pca?|prin(?:cipal)?|(?:principal )?comp(?:onent)?|factor|fa|pls|lv|latent variable|score pc|scores? comp)$/i, "parts", "component"],
  [/^(?:lda?|ld|cv|canonical(?: variate)?|discriminant(?: function)?|df)$/i, "parts", "function"],
  [/^(?:pcoa?|pco|nmds|mds|ca|cca|rda|dca|axis|dim(?:ension)?|(?:mds|nmds|pcoa?|ca) ?(?:axis|dim(?:ension)?)|coord(?:inate)?|mca)$/i, "map", "axis"],
  [/^(?:umap|t ?-?sne|tsne|embedding|umap dim(?:ension)?|tsne dim(?:ension)?|phate|isomap|trimap)$/i, "map", ""],
];
/** "PC1", "Dim.2 (13%)", "umap_x", "Principal component 1 score": which kind of scale, and which of them. */
function axisOf(name: string): { way: Way; word: string; key: string; k: number } | null {
  const n = squash(
      name
        .replace(/\([^)]*\)|\[[^\]]*\]/g, " ")
        .replace(/[._]/g, " ")
        .replace(/\b(?:scores?|value|coord(?:inate)?s?)$/i, "")
        .replace(/\d+(?:\.\d+)?\s?%/g, " "),
    ),
    m = /^(.*?[a-z])[\s-]*(\d|x|y|one|two|i{1,2})$/i.exec(n);
  if (!m) return null;
  const f = FAMILY.find(([re]) => re.test(squash(m[1]!)));
  if (!f) return null;
  const k = { "1": 1, "2": 2, x: 1, y: 2, one: 1, two: 2, i: 1, ii: 2 }[m[2]!.toLowerCase()];
  return k ? { way: f[1], word: f[2], key: squash(m[1]!).toLowerCase(), k } : null;
}
const values = (c: Col, rows: readonly number[]): number[] => rows.flatMap((i) => (has(c, i) ? [c.num![i]!] : []));
export const FEWEST = 6;
/** Rows that are the things measured and no cases: what each measure adds to each component. */
export const isLoadings = (t: Table, m: Material): boolean => {
  const label = t.cols.find((c) => !c.num && !c.made),
    names = new Set((label?.raw ?? []).map((r) => plainName(r).toLowerCase())),
    axes = t.cols.filter((c) => !!c.num && axisOf(sayCol(t, c.name)));
  if (
    /\bloading|\bweights?\b|\brotation\b/i.test(`${t.from.file} ${t.from.part ?? ""} ${t.caption ?? ""}`) ||
    (label && /^(?:variables?|measures?|features?|items?|questions?|traits?|compounds?|loadings?)$/i.test(plainName(label.name)))
  )
    return true;
  return (
    !!axes.length &&
    axes.every((c) => values(c, kept(t)).every((v) => Math.abs(v) <= 1.0001)) &&
    m.tables.some(
      (q) =>
        q !== t && q.cols.filter((c) => names.has(plainName(c.name).toLowerCase()) || names.has(c.name.toLowerCase())).length >= Math.min(3, t.n),
    )
  );
};
const pair = (t: Table): { x: Col; y: Col; way: Way; word: string; key: string } | null => {
  const A = t.cols
      .filter((c) => !c.made && !!c.num && !c.errorOf)
      .flatMap((c) => {
        const a = axisOf(sayCol(t, c.name)) ?? axisOf(c.name);
        return a ? [{ c, ...a }] : [];
      }),
    x = A.find((a) => a.k === 1),
    y = x && A.find((a) => a.k === 2 && a.key === x.key);
  return x && y ? { x: x.c, y: y.c, way: x.way, word: x.word, key: x.key } : null;
};
/** The first two resonances of the voice, in hertz: a vowel's own place in the mouth. */
function vowels(t: Table): { x: Col; y: Col } | null {
  const f = (k: number) =>
      t.cols.find((c) => !c.made && !!c.num && new RegExp(`^(?:mean )?f ?${k}\\b(?!.*(?:score|test|measure))`, "i").test(sayCol(t, c.name))),
    a = f(1),
    b = f(2);
  if (!a || !b) return null;
  const A = values(a, kept(t)),
    B = values(b, kept(t));
  return A.length >= FEWEST && mean(A) > 200 && mean(A) < 1100 && mean(B) > 700 && mean(B) < 3200 && mean(B) > mean(A) * 1.3 ? { x: b, y: a } : null;
}

/* ---------------- how much of what varies ---------------- */

const N = "(\\d{1,2}(?:\\.\\d+)?)\\s?(?:%|per ?cent)";
/** "PC1 holds 52% and the second 13%", "PC1 (52.1%)", "Axis 1: 31.2%". Both or none. */
export function holdsIn(text: string): [number, number] | null {
  const first = `(?:PC\\s?-?1|(?:first|1st)(?:\\s(?:principal|two))?\\s?(?:component|axis|dimension|function|one)?|(?:component|axis|dim(?:ension)?|comp|LD|PCo|PCoA|CA)[\\s.]?1)`,
    second = first.replace(/1st/g, "2nd").replace(/first/g, "second").replace(/1/g, "2").replace("2nd", "2nd");
  for (const q of text.split(/\n|(?<=[.!?])\s+(?=[A-Z])/)) {
    if (!/%|per ?cent/i.test(q)) continue;
    const a = new RegExp(`\\b${first}\\b[^\\d%]{0,60}?${N}`, "i").exec(q),
      b = a && new RegExp(`\\b${second}\\b[^\\d%]{0,60}?${N}`, "i").exec(q.slice(a.index + a[0].length));
    if (a && b && Number(a[1]) + Number(b[1]) <= 100.5 && Number(b[1]) <= Number(a[1]) + 0.05) return [Number(a[1]), Number(b[1])];
    const c = new RegExp(`\\bfirst two\\b[^\\d%]{0,60}?${N}[^\\d%]{1,8}${N}`, "i").exec(q);
    if (c && Number(c[2]) <= Number(c[1])) return [Number(c[1]), Number(c[2])];
    const d = new RegExp(`${N}[^\\d%]{0,40}\\b${first}\\b[^\\d%]{0,20}${N}[^\\d%]{0,40}\\b${second}\\b`, "i").exec(q);
    if (d && Number(d[2]) <= Number(d[1])) return [Number(d[1]), Number(d[2])];
  }
  return null;
}
function holdsOf(t: Table, x: Col, y: Col, m: Material): [number, number] | null {
  const head = [x, y].map((c) => /(\d{1,2}(?:\.\d+)?)\s?%/.exec(`${c.name} ${c.say ?? ""}`)?.[1]);
  if (head[0] && head[1]) return [Number(head[0]), Number(head[1])];
  for (const s of [...(t.over ?? []), t.caption ?? "", ...t.notes, m.wrote ?? m.text]) {
    const h = holdsIn(s);
    if (h) return h;
  }
  for (const q of m.tables) {
    if (q === t || q.n > 40) continue;
    const l = q.cols.find((c) => !c.made && c.raw.filter((r) => axisOf(r)).length >= 2),
      v = q.cols.find(
        (c) => !!c.num && !c.made && /\b(?:var\w*|expl\w*|prop\w*|share|percent\w*)\b|%/i.test(c.name.replace(/_/g, " ")) && !/\bcum/i.test(c.name),
      );
    if (!l || !v) continue;
    const at = (k: number) => l.raw.findIndex((r) => axisOf(r)?.k === k),
      a = at(1),
      b = at(2);
    if (a < 0 || b < 0 || !has(v, a) || !has(v, b)) continue;
    const k = values(v, kept(q)).every((n) => n <= 1) ? 100 : 1,
      p = Math.round(v.num![a]! * k * 10) / 10,
      r = Math.round(v.num![b]! * k * 10) / 10;
    if (p + r <= 100.5 && r <= p) return [p, r];
  }
  return null;
}

/* ---------------- what pulls a case to one side ---------------- */

/** The measures that rise with a scale and those that fall as it rises, the closest first: from the file of what each adds, or from the cases' own measures. */
export function pulls(t: Table, x: Col, y: Col, m: Material): { x: [string[], string[]]; y: [string[], string[]] } | null {
  const sort = (l: { name: string; v: number }[], least: number): [string[], string[]] => {
    const s = l.filter((q) => Math.abs(q.v) >= least).sort((a, b) => Math.abs(b.v) - Math.abs(a.v));
    return [
      s
        .filter((q) => q.v > 0)
        .slice(0, 3)
        .map((q) => low(q.name)),
      s
        .filter((q) => q.v < 0)
        .slice(0, 3)
        .map((q) => low(q.name)),
    ];
  };
  const L = m.tables.find((q) => q !== t && q.n <= 60 && isLoadings(q, m) && !!pair(q));
  if (L) {
    const p = pair(L)!,
      l = L.cols.find((c) => !c.num && !c.made);
    if (l) {
      const of = (c: Col) => kept(L).flatMap((i) => (has(c, i) && l.raw[i] ? [{ name: plainName(l.raw[i]!), v: c.num![i]! }] : [])),
        big = Math.max(...of(p.x).map((q) => Math.abs(q.v)));
      return { x: sort(of(p.x), big * 0.4), y: sort(of(p.y), Math.max(...of(p.y).map((q) => Math.abs(q.v))) * 0.4) };
    }
  }
  const id = t.cols.find((c) => !c.made && c.type === "label"),
    at = (q: Table): number[] | null => {
      if (q === t) return Array.from({ length: t.n }, (_, i) => i);
      const k = id && q.cols.find((c) => !c.made && !c.num && c.raw.length === q.n && c.raw.filter((r) => id.raw.includes(r)).length >= t.n * 0.9);
      if (!k || new Set(k.raw).size < q.n * 0.95) return null;
      const where = new Map(k.raw.map((r, i) => [r, i]));
      return id!.raw.map((r) => where.get(r) ?? -1);
    };
  const all = (c: Col): { name: string; v: number }[] =>
    m.tables.flatMap((q) => {
      if (q.made) return [];
      const w = at(q);
      return !w
        ? []
        : q.cols
            .filter((k) => !k.made && !!k.num && !k.levels && k.type === "number" && !axisOf(sayCol(q, k.name)))
            .flatMap((k) => {
              const P = kept(t).flatMap((i): [number, number][] => (w[i]! >= 0 && has(k, w[i]!) && has(c, i) ? [[k.num![w[i]!]!, c.num![i]!]] : []));
              return P.length < t.n * 0.7
                ? []
                : [
                    {
                      name: sayCol(q, k.name)
                        .replace(/\bpct\b|%/gi, "")
                        .replace(/\s+/g, " ")
                        .trim(),
                      v:
                        fitLine(
                          P.map((p) => p[0]),
                          P.map((p) => p[1]),
                        )?.r ?? 0,
                    },
                  ];
            });
    });
  const X = sort(all(x), 0.5),
    Y = sort(all(y), 0.5);
  return X[0].length + X[1].length + Y[0].length + Y[1].length ? { x: X, y: Y } : null;
}

/** The column that sorts the cases: the one whose groups the write-up names, and the one they stand apart by where it names two. */
function sorter(t: Table, x: Col, y: Col, text: string, vowel: boolean): Col | undefined {
  const L = sorts(t, 14).filter((c) => c !== x && c !== y && kept(t).length >= c.levels!.length * 2),
    says = (c: Col) =>
      c.levels!.filter((l) => l.length > 2 && text.toLowerCase().includes(l.toLowerCase())).length / c.levels!.length +
      (text.toLowerCase().includes(plainName(c.name).toLowerCase()) ? 0.5 : 0) +
      (vowel && /\bvowel|\bword|\bphone(?:me)?\b/i.test(c.name) ? 3 : 0);
  return [...L].sort((a, b) => says(b) - says(a) || share(t, x, y, b) - share(t, x, y, a))[0];
}
function share(t: Table, x: Col, y: Col, by: Col): number {
  const rows = kept(t).filter((i) => has(x, i) && has(y, i) && by.lv![i]! >= 0),
    G = by.levels!.map((_, l) => {
      const r = rows.filter((i) => by.lv![i] === l);
      return r.length ? [mean(r.map((i) => x.num![i]!)), mean(r.map((i) => y.num![i]!))] : null;
    });
  return (
    rows.filter((i) => {
      let b = -1,
        d = Infinity;
      G.forEach((c, l) => {
        if (!c) return;
        const k = Math.hypot(c[0]! - x.num![i]!, c[1]! - y.num![i]!);
        if (k < d) {
          d = k;
          b = l;
        }
      });
      return b === by.lv![i];
    }).length / Math.max(1, rows.length)
  );
}

/** Headings that name much else besides: a box has a first dimension and an exam a first component. These want the method said somewhere. */
const LOOSE = /^(?:dim|axis|comp|component|factor|fa|ca|cv|ld|df|pls|lv|coord|function|embedding)/,
  DONE =
    /\b(?:PCA|principal (?:component|co-?ordinate)s?|PCoA|N?MDS|ordination|multi-?dimensional scaling|(?:factor|correspondence|discriminant|cluster) analysis|LDA|latent|eigen\w+|t-?SNE|UMAP|embedd\w+|autoencoder|dimension\w* reduc\w+|reduc\w+ (?:to|into) two)\b/i;
/**
 * The scores often stand in a file of their own, one row for each case and no word of what kind it is. The kind is in the file they were worked out from, beside the same names,
 * and what "1", "2" and "3" stand for in a key. The table comes back with that column, or as it was.
 */
export function withKind(t: Table, m: Material): Table {
  if (sorts(t, 40).length || !pair(t)) return t;
  const text = (m.wrote ?? m.text).toLowerCase(),
    ids = t.cols.filter(
      (c) => !c.made && c.raw.length === t.n && new Set(c.raw.map(squash)).size === t.n && (c.type === "label" || c.type === "order"),
    );
  for (const id of ids)
    for (const q of m.tables) {
      const key =
        q === t || q.made ? undefined : q.cols.find((c) => !c.made && c.name.toLowerCase() === id.name.toLowerCase() && c.raw.length === q.n);
      if (!key || new Set(key.raw.map(squash)).size !== q.n) continue;
      const at = new Map(key.raw.map((v, i) => [squash(v), i])),
        to = id.raw.map((v) => at.get(squash(v)) ?? -1);
      if (to.filter((i) => i >= 0).length < t.n * 0.9) continue;
      const kinds = sorts(q, 6).flatMap((c) => {
        const names = keyOf(c, q, m),
          lv = to.map((i) => (i < 0 ? -1 : c.lv![i]!)),
          levels = names ?? c.levels!,
          // A bare number that nothing explains is no kind.
          told = names !== null || (levels.some((l) => /[a-z]{2}/i.test(l)) && levels.some((l) => text.includes(l.toLowerCase())));
        return told && levels.every((_, k) => lv.filter((v) => v === k).length >= 4)
          ? [
              {
                col: { ...c, type: "group" as const, num: undefined, levels, lv, raw: lv.map((v) => levels[v] ?? "") } as unknown as Col,
                said: levels.filter((l) => text.includes(l.toLowerCase())).length,
              },
            ]
          : [];
      });
      kinds.sort((a, b) => b.said - a.said);
      if (kinds[0] && (kinds.length === 1 || kinds[0].said > kinds[1]!.said)) return { ...t, cols: [...t.cols, kinds[0].col] };
    }
  return t;
}
/** What the codes of a column stand for: a small table with a column of the same heading, one row for each code and its meaning beside it. */
function keyOf(c: Col, from: Table, m: Material): string[] | null {
  for (const q of m.tables) {
    if (q === from || q.n > 20) continue;
    const k = q.cols.find((o) => o.name.toLowerCase() === c.name.toLowerCase() && new Set(o.raw.map(squash)).size === q.n),
      w = q.cols.find((o) => o !== k && !o.made && !o.num && o.raw.filter((v) => /[a-z]{3}/i.test(v)).length === q.n);
    if (!k || !w) continue;
    const names = c.levels!.map((l) => squash(w.raw[k.raw.findIndex((v) => squash(v) === l)] ?? ""));
    if (names.every(Boolean) && new Set(names).size === names.length && names.every((n) => n.length <= 40)) return names;
  }
  return null;
}
export function find(t: Table, m: Material): Spots | null {
  if (t.n < FEWEST || (t.made && !t.turned)) return null;
  const text = m.wrote ?? m.text,
    v = vowels(t),
    p0 = v ? null : pair(t),
    p =
      p0?.way === "map" && /^dim|^axis/.test(p0.key) && /\bPCA\b|principal component/i.test(text)
        ? { ...p0, way: "parts" as const, word: "component" }
        : p0;
  if (!v && (!p || isLoadings(t, m) || (LOOSE.test(p.key) && !DONE.test(`${text} ${t.caption ?? ""} ${(t.over ?? []).join(" ")}`)))) return null;
  const { x, y } = (v ?? p)!;
  if (kept(t).filter((i) => has(x, i) && has(y, i)).length < FEWEST) return null;
  const C = sorts(t, 40).filter((c) => c !== x && c !== y),
    J = C.filter((c) => c.levels!.length === 2).flatMap((g) =>
      t.cols
        .filter((c) => c !== g && !c.made && c !== x && c !== y && c.type !== "date" && (!c.num || !!c.levels))
        .flatMap((c) => {
          const R = kept(t).filter((i) => has(x, i) && has(y, i) && c.raw[i]),
            key = new Set(R.map((i) => `${c.raw[i]}|${g.lv![i]}`)),
            names = new Set(R.map((i) => c.raw[i]));
          return names.size >= 4 && key.size === R.length && R.length >= names.size * 1.7 ? [[g, c] as const] : [];
        }),
    )[0];
  const by = J ? J[0] : sorter(t, x, y, text, !!v),
    id = J
      ? J[1]
      : (t.cols.find((c) => c !== by && !c.made && c.type === "label") ??
        t.cols.find((c) => c !== by && c !== x && c !== y && !c.made && !c.levels && c.type === "order" && new Set(c.raw).size === c.raw.length)),
    word = p?.word ?? "";
  return {
    way: v ? "vowel" : p!.way,
    parts: { ...(id ? { name: id.name } : {}), ...(by ? { by: by.name } : {}), x: x.name, y: y.name },
    first: v ? "F2" : word ? `First ${word}` : cap(sayCol(t, x.name)),
    second: v ? "F1" : word ? `Second ${word}` : cap(sayCol(t, y.name)),
    holds: v || !word ? null : holdsOf(t, x, y, m),
    ...(J ? { joined: true } : {}),
  };
}
