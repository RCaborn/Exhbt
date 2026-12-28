import {
  answers,
  beside,
  colOf,
  cap,
  dark,
  EDGE,
  finish,
  fitRows,
  groups,
  LEAD,
  low,
  made,
  number,
  plural,
  r1,
  set,
  squash,
  titleOf,
  under,
  word,
  kept,
} from "./kit";
import { askOdd, isOdd, logOf, proseOf, stagesOf, type Odd, type Sifted } from "./sifted";
import type { Form, Graph, Mark, Material, Offer, Paper, Scene, Shade, Table, Told } from "./types";

/**
 * How many were left after each step, and where the others went. One fine line for each record runs along until the step at which it went, and turns down
 * there; those that stayed run on to the end and spread out, dark. A row of its data is one way out with its count, or one record when there is a log.
 * `set.steps` names each count and `set.at` says after which of them each way out leaves.
 */
type Way = { k: number; name: string; at: number; n: number; rows: number[] };
const STOPPED = /^stopped at /;
type Sieve = { steps: string[]; left: number[]; ways: Way[]; stay: Way; total: number };
function sieve(g: Graph): Sieve {
  const c = g.col("name"),
    at = set(g, "at", [] as number[]),
    steps = set(g, "steps", [] as string[]),
    N = g.val("n"),
    ways = (c?.levels ?? []).map((name, k): Way => ({ k, name, at: at[k] ?? 0, n: 0, rows: [] }));
  (c?.v ?? []).forEach((k, i) => {
    const w = k === null ? undefined : ways[k];
    if (w) {
      w.n += Math.max(0, N[i] ?? 0);
      w.rows.push(i);
    }
  });
  const end = steps.length - 1,
    stay = ways.find((w) => w.at === end) ?? { k: -1, name: "", at: end, n: 0, rows: [] },
    total = ways.reduce((n, w) => n + w.n, 0);
  return { steps, ways: ways.filter((w) => w !== stay), stay, total, left: steps.map((_, k) => ways.reduce((n, w) => n + (w.at >= k ? w.n : 0), 0)) };
}
const many = (g: Graph): string => g.r.names.rows || "records",
  one = (g: Graph): string => g.r.names.row || "record";
/** Which way the title is about: the one whose count it gives, or the one it names, and otherwise those that stayed. */
function about(g: Graph, S: Sieve): Way[] {
  const said = new Set(g.r.facts.filter((f) => g.r.title.includes(`{${f.id}}`)).map((f) => f.key ?? ""));
  if (said.has(`left:${S.left.length - 1}`) || said.has("share")) return [S.stay];
  const told = S.ways.filter((w) => said.has(`out:${w.name}`) || said.has(`part:${w.name}`));
  if (told.length) return told;
  const hot = new Set(dark(g).map((i) => word(g, "name", i))),
    named = S.ways.filter((w) => hot.has(w.name) && !STOPPED.test(w.name));
  return named.length && !hot.has(S.stay.name) ? named : [S.stay];
}
/** How many records one line stands for: 1 up to 600 of them. */
const each = (total: number): number =>
  total <= 600
    ? 1
    : ([2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1e3, 2e3, 2500, 5e3, 1e4, 2e4, 5e4, 1e5, 1e6, 1e7].find((k) => total / k <= 420) ??
      Math.ceil(total / 400));
const told = (w: Way): string => (STOPPED.test(w.name) ? "stopped here" : w.name);

type Bundle = {
  w: Way;
  m: number;
  /** From the top of its first line to the foot of its last. */ h: number;
  y0: number;
  /** The height of line i. */ y: (i: number) => number;
};
/** The lines from top to bottom: those the title is about, then those that stayed, then each way out, the last to go nearest them. A hair of space after every ten keeps them lines, and countable. */
function bundles(S: Sieve, k: number, pitch: number, top: number, hot: Way[] = [], wide = pitch): Bundle[] {
  let y = top,
    was: Way | null = null;
  return [S.stay, ...[...S.ways].sort((a, b) => b.at - a.at || Number(hot.includes(b)) - Number(hot.includes(a)) || b.n - a.n)]
    .filter((w) => w.n > 0)
    .map((w) => {
      // Every line has the same place within its pixel, or a hundred of them would come out in stripes.
      const m = Math.max(1, Math.round(w.n / k)),
        p = hot.includes(w) ? Math.max(pitch, Math.floor(Math.min(wide, 84 / m) * 2) / 2) : pitch,
        ten = p < 2.4 ? 1 : 0,
        at = (i: number) => i * p + Math.floor(i / 10) * ten + 0.25,
        h = Math.ceil(at(m - 1) + p * 0.75);
      if (was) y += was.at === w.at ? Math.ceil(pitch) : Math.max(3, Math.ceil(pitch));
      was = w;
      const y0 = y;
      y += h;
      return { w, m, h, y0, y: (i: number) => y0 + at(i) };
    });
}
const r2 = (v: number): number => Math.round(v * 100) / 100;
const words = (t: string): number => t.split(/\s+/).filter((w) => /[a-z]/i.test(w)).length;

/** What only a review says of itself: records or papers found, and then screened by title, abstract or full text. */
const SEARCHED =
  /\b(?:records?|papers?|studies|articles?|abstracts?)\b[^]{0,400}\b(?:titles?|abstracts?|full[- ]?texts?|in full)\b[^]{0,400}\b(?:includ\w+|excluded|left)\b/i;
export const sift: Form = {
  id: "sift",
  offers(t, m) {
    const log = logOf(t);
    if (log) return [offer(t, "log", log)];
    const s = stagesOf(t);
    if (s) return [offer(t, "stages", isOdd(s) ? null : s)];
    // A review of what is written: the numbers of its search stand in the sentences alone, and the files hold the papers it ended with. They have to add up at every step.
    if (t === m.tables[0] && m.wrote && SEARCHED.test(m.wrote)) {
      const q = proseOf(m.wrote);
      if (q && !isOdd(q) && q.steps.length > 3 && !m.tables.some((x) => logOf(x) || stagesOf(x))) return [offer(t, "prose", q)];
    }
    // A table of reasons in the write-up, whose sentences tell the rest.
    if (t.from.kind !== "doc-table" || t.n > 12 || !m.wrote) return [];
    const p = proseOf(m.wrote),
      V = t.cols.find((c) => !!c.num && !c.made);
    if (!p || isOdd(p) || !V || !kept(t).every((i) => p.ways.some((w) => w.n === V.num![i]))) return [];
    return [offer(t, "prose", p)];
  },
  fromFile(o, given, m) {
    const t = m.tables.find((q) => q.id === o.table);
    if (!t) return { miss: "no such table" };
    const how = o.set?.from,
      got = how === "log" ? logOf(t, given.rowsAre || "rows") : how === "stages" ? stagesOf(t) : proseOf(m.wrote ?? m.text);
    // Told in sentences, what is counted is what the sentences count, "384 records", and no row of a file.
    const first = how === "prose" && got && !isOdd(got) ? got.ways.reduce((n, w) => n + w.n, 0) : 0,
      noun = first
        ? new RegExp(`(?<![\\d.,])${number(first).replace(",", ",?")} ((?!(?:were|was|had|came|have|are)\\b)[a-z]{3,}s)\\b`, "i")
            .exec(m.wrote ?? m.text)?.[1]
            ?.toLowerCase()
        : undefined;
    return build(
      got,
      // The numbers are in the sentences, whatever file the search ended in.
      how === "prose" && t.from.kind !== "doc-table" ? { ...t, from: { kind: "typed", file: "the write-up" } } : t,
      noun ? { ...given, rowIs: noun.replace(/ies$/, "y").replace(/s$/, ""), rowsAre: noun } : given,
      m.wrote ?? m.text,
      how === "log",
    );
  },
  /** A review's numbers are often in no file at all: the ones that were copied belong to a run of counts in the write-up, where each is the last less those who went. */
  fromCopied(p, paper) {
    const nums = p.rows
      .flatMap((r) =>
        r.cells.map((c, k) =>
          c && Number.isInteger(c.v) && !p.unit
            ? { v: c.v, name: p.across[k]?.name && p.across.length > 1 && p.rows.length === 1 ? p.across[k]!.name : r.name }
            : null,
        ),
      )
      .filter((q) => !!q);
    if (nums.length < 3 || p.kind === "dates" || p.kind === "cloud" || p.kind === "lines") return null;
    const names = new Map<number, string>();
    for (const q of nums)
      if (!names.has(q.v) && nums.filter((x) => x.v === q.v).length === 1 && squash(q.name).split(" ").length <= 6)
        names.set(q.v, low(squash(q.name)));
    const got = proseOf(paper.text, names);
    if (!got) return null;
    if (isOdd(got)) return [got.had, ...got.gone, got.says].filter((v) => nums.some((q) => q.v === v)).length > 1 ? miss(got) : null;
    const S = counts(got),
      known = new Set([...S.left, ...got.ways.map((w) => w.n), ...S.gone]);
    if (!nums.every((q) => known.has(q.v))) return null;
    const given: Told = {
      title: p.title,
      strong: p.strong,
      measure: p.measure,
      rowIs: p.rowIs,
      rowsAre: p.rowsAre,
      ...(p.note ? { note: p.note } : {}),
      ...(p.tested ? { tested: p.tested } : {}),
    };
    // The log has a row for each of them, and comes to the same counts.
    for (const t of paper.m.tables) {
      const log = logOf(t, p.rowsAre || "rows");
      if (log && counts(log).left.every((v) => S.left.includes(v))) return build(log, t, given, paper.text, true);
    }
    const t = paper.m.tables.find((q) => q.from.kind === "doc-table") ?? ({ id: "", n: 0, cols: [], from: p.from } as unknown as Table);
    return build(got, { ...t, from: p.from ?? t.from }, given, paper.text, false);
  },
  facts(g) {
    const S = sieve(g),
      hot = about(g, S),
      K = S.left.length - 1,
      who = many(g),
      rest = S.total - S.stay.n,
      gone = S.left.slice(0, -1).map((v, k) => v - S.left[k + 1]!),
      order = [...S.ways.filter((w) => hot.includes(w)), ...S.ways.filter((w) => !hot.includes(w))],
      pc = (a: number, b: number) => (b ? (100 * a) / b : 0);
    return [
      { key: "left:0", value: S.left[0] ?? 0, dp: 0, says: `${who} ${S.steps[0]} started with found of all from` },
      { key: `left:${K}`, value: S.stay.n, dp: 0, says: `${S.steps[K]} left stayed included kept made it only down to` },
      ...S.left.slice(1, -1).map((v, k) => ({ key: `left:${k + 1}`, value: v, dp: 0, says: `${S.steps[k + 1]} were left` })),
      ...order.map((w) => ({ key: `out:${w.name}`, value: w.n, dp: 0, says: `${w.name} went out left out dropped` })),
      ...gone.map((v, k) => ({ key: `gone:${k}`, value: v, dp: 0, says: `went after ${S.steps[k]} left out dropped excluded` })),
      { key: "gone", value: rest, dp: 0, says: "went in all left out dropped excluded altogether" },
      { key: "share", value: pc(S.stay.n, S.total), dp: 1, unit: "%", says: `${S.steps[K]} left stayed share kept` },
      { key: "lost", value: pc(rest, S.total), dp: 1, unit: "%", says: "went share left out dropped lost" },
      ...S.left.slice(1, -1).map((v, k) => ({ key: `share:${k + 1}`, value: pc(v, S.total), dp: 1, unit: "%", says: `${S.steps[k + 1]} share` })),
      ...order.map((w) => ({ key: `part:${w.name}`, value: pc(w.n, S.left[w.at]!), dp: 1, unit: "%", says: `${w.name} share went` })),
    ];
  },
  draw(s, g) {
    page(s, g);
  },
  tile(s, g) {
    const S = sieve(g),
      hot = about(g, S),
      H = s.tall ?? s.w * 0.75,
      W = s.w,
      k = Math.max(1, S.total / 90),
      B = [S.stay, ...[...S.ways].sort((a, b) => b.at - a.at || b.n - a.n)]
        .filter((w) => w.n > 0)
        .map((w) => ({ w, m: Math.max(1, Math.round(w.n / k)), y0: 0 })),
      n = B.reduce((a, b) => {
        b.y0 = a;
        return a + b.m;
      }, 0),
      pitch = (H - 26) / n,
      K = S.left.length - 1,
      X = (at: number) => (W - 66) * ((at + 1) / K),
      marks: Mark[] = [];
    s.h = H;
    for (const b of B) {
      const y = (i: number) => 8 + (b.y0 + i + 0.5) * pitch,
        on = hot.includes(b.w),
        shade: Shade = on ? "strong" : "soft",
        stay = b.w === S.stay;
      let d = "";
      for (let i = 0; i < b.m; i++) {
        if (stay) {
          const e = Math.min(9, (0.42 * H) / b.m),
            x1 = X(K - 1);
          d += `M0 ${r1(y(i))}H${r1(x1)}L${r1(x1 + 30)} ${r1(8 + (i + 0.5) * e)}H${r1(W - 4)}`;
        } else {
          const x = X(b.w.at);
          d += `M0 ${r1(y(i))}H${r1(x - 9)}L${r1(x - 2)} ${r1(y(i) + 4)}L${r1(x)} ${r1(y(i) + 14)}`;
        }
      }
      s.add(
        on ? "finding" : "marks",
        `<path class="gx-l gx-fine gx-s-${shade}" style="--w:${r1(Math.min(3, Math.max(1.1, pitch * (on ? 0.7 : 0.5))))}px" d="${d}"/>`,
      );
      marks.push({ x: stay ? W - 8 : X(b.w.at), y: stay ? 20 : y(b.m / 2), k: -1 - b.w.k, shade: on ? "strong" : "soft" });
    }
    answers(
      s,
      sift,
      g,
      marks,
      hot.map((w) => -1 - w.k),
    );
  },
  count(g, brief) {
    const S = sieve(g),
      k = each(S.total),
      unit = k === 1 ? `each ${one(g)}` : `every ${number(k)} ${many(g)}`;
    return brief ? `One line for ${unit}.` : `One line for ${unit}. It turns down where ${k === 1 ? `that ${one(g)}` : "they"} dropped out.`;
  },
  speak(g) {
    const S = sieve(g),
      out = (k: number) =>
        S.ways
          .filter((w) => w.at === k && w.n)
          .map((w) => `${number(w.n)} ${told(w)}`)
          .join(", ");
    return `${S.left.map((v, k) => `${number(v)} ${S.steps[k]}${k < S.left.length - 1 && out(k) ? `; then ${number(v - S.left[k + 1]!)} went: ${out(k)}` : ""}`).join(". ")}.`;
  },
  table(g) {
    const S = sieve(g);
    return {
      heads: ["Step", "Left", "Went next", "Why"],
      rows: S.left.map((v, k) => {
        const w = S.ways.filter((q) => q.at === k && q.n);
        return [
          cap(S.steps[k]!),
          number(v),
          k < S.left.length - 1 ? number(v - S.left[k + 1]!) : "",
          w.map((q) => `${number(q.n)} ${told(q)}`).join("; "),
        ];
      }),
    };
  },
  press(g, k) {
    const S = sieve(g),
      hot = about(g, S),
      all = [...S.ways, S.stay],
      shade = (w: Way): "strong" | "soft" => (hot.includes(w) ? "strong" : "soft");
    if (k < 0) {
      const w = all.find((q) => q.k === -1 - k) ?? S.stay,
        was = S.left[Math.min(w.at, S.left.length - 1)]!;
      return w === S.stay
        ? { title: `${number(w.n)} ${S.steps.at(-1)}`, rows: [{ shade: shade(w), text: `${number(w.n)} of ${number(S.total)} ${many(g)}` }] }
        : { title: `${number(w.n)} ${told(w)}`, rows: [{ shade: shade(w), text: `${number(w.n)} of the ${number(was)} ${S.steps[w.at]}` }] };
    }
    const w = all.find((q) => q.name === word(g, "name", k)) ?? S.stay,
      id = word(g, "id", k),
      more = g.data.cols
        .filter((c) => /^e\d$/.test(c.name) && c.v?.[k] !== null)
        .map((c) => `${g.name(c.name)}: ${c.levels ? c.levels[c.v![k]!] : g.print(c.name, k)}`);
    return {
      title: id || cap(one(g)),
      rows: [
        { shade: shade(w), text: w === S.stay ? cap(S.steps.at(-1)!) : cap(STOPPED.test(w.name) ? w.name : w.name) },
        ...more.map((text) => ({ text })),
      ],
    };
  },
  own(g) {
    const S = sieve(g),
      who = many(g);
    return S.stay.n ? `${number(S.total)} ${who} came down to ${number(S.stay.n)}` : `None of ${number(S.total)} ${who} got to the end`;
  },
  means(g, a) {
    const S = sieve(g),
      t = a.title ?? titleOf(g);
    if (S.left.length < 3 || S.total < 2 || !S.ways.some((w) => w.n))
      return [
        { rule: "M7", what: "fewer than two steps that anybody left at", ask: "How many were there at the start, after each step and at the end?" },
      ];
    const most = /\b(?:most|biggest|largest|main|commonest)\b[^.]*\b(?:reason|left|lost|dropped|went|out)\b|\bmain(?:ly)?\b[^.]*\bbecause\b/i.test(t),
      hot = about(g, S)[0]!;
    if (most && hot !== S.stay && S.ways.some((w) => w.at === hot.at && w.n > hot.n))
      return [{ rule: "M11", what: `the title says most went for ${hot.name}, and more went for another reason` }];
    if (/\b(?:grew|rose|increase\w*|up to|climbed|gained)\b/i.test(t) && !/\bdropped|down\b/i.test(t))
      return [{ rule: "M11", what: "the title says the number grew, and each step can only have fewer" }];
    return [];
  },
};

const offer = (t: Table, from: string, q: Sifted | null): Offer => {
  const L = q ? counts(q).left : [];
  return {
    form: "sift",
    table: t.id,
    parts: {},
    set: { from },
    says: `how many were left after each step, ${L.length ? `from ${number(L[0]!)} to ${number(L.at(-1)!)}, ` : ""}and why the others went`,
  };
};
const counts = (q: Sifted): { left: number[]; gone: number[] } => {
  const left = q.steps.map((_, k) => q.ways.reduce((n, w) => n + (w.at >= k ? w.n : 0), 0));
  return { left, gone: left.slice(1).map((v, k) => left[k]! - v) };
};
const miss = (o: Odd): { miss: string; ask: string } => ({
  miss: `the steps don't add up: ${o.had} less ${o.gone.join(" and ")} isn't ${o.says}`,
  ask: askOdd(o),
});
function build(q: Sifted | Odd | null, t: Table, given: Told, text: string, log: boolean): ReturnType<Form["fromFile"]> {
  if (!q) return { miss: "no run of steps", ask: "How many were there at the start, after each step and at the end?" };
  if (isOdd(q)) return miss(q);
  const rowsAre = given.rowsAre || "records",
    rowIs = given.rowIs || (/s$/.test(rowsAre) ? rowsAre.slice(0, -1) : "record"),
    names = { name: "Where it went", n: cap(plural(rowIs, 2)), row: rowIs, rows: rowsAre },
    order = q.ways.map((w) => w.name),
    sets = { steps: q.steps, at: q.ways.map((w) => w.at) },
    total = counts(q).left[0]!;
  // One row for each record while there is a line for each. A name of a person stays out: only a code such as R017 is kept to press on.
  if (log && total <= 600) {
    const rows = q.ways.flatMap((w) => (w.rows ?? []).map((i) => ({ i, name: w.name }))).sort((a, b) => a.i - b.i),
      id = t.cols.find((c) => !c.made && c.type === "label" && kept(t).every((i) => /^(?=.*\d)[\w./-]{1,12}$/.test(squash(c.raw[i] ?? "")))) ?? null,
      extra = t.cols
        .filter(
          (c) =>
            !c.made &&
            c !== id &&
            c.type !== "label" &&
            c.type !== "other" &&
            !/duplic|title|abstract|full|reason|includ|exclu/i.test(c.name) &&
            !q.steps.some((s) => s.includes(low(c.name))),
        )
        .slice(0, 3),
      E: Record<string, string> = {};
    const cols = [
      groups(
        "name",
        rows.map((r) => r.name),
        order,
      ),
      made(
        "n",
        rows.map(() => 1),
      ),
      ...(id
        ? [
            groups(
              "id",
              rows.map((r) => squash(id.raw[r.i]!)),
            ),
          ]
        : []),
      ...extra.map((c, k) => {
        E[`e${k + 1}`] = cap(low(c.say ?? c.name.replace(/_/g, " ")));
        return groups(
          `e${k + 1}`,
          rows.map((r) => squash(c.raw[r.i] ?? "") || null),
        );
      }),
    ];
    return finish(sift, { t, data: { rows: rows.length, cols }, names: { ...names, ...E }, set: sets, y: ["n"] }, given, text);
  }
  return finish(
    sift,
    {
      t,
      data: {
        rows: q.ways.length,
        cols: [
          groups("name", order, order),
          made(
            "n",
            q.ways.map((w) => w.n),
          ),
        ],
      },
      names,
      set: sets,
      y: ["n"],
    },
    given,
    text,
  );
}

/* ---------------- the page ---------------- */

type Row = { b: Bundle; lines: string[]; h: number; /** How far apart its lines end. */ e: number };
/** A name with fewer words, for a page that has none to spare. */
const curt = (t: string): string =>
  t === "after duplicates"
    ? "unique"
    : t === "to read in full"
      ? "to read"
      : t
          .replace(/,(?!\d).*$/, "")
          .replace(/\s*\([^)]*\)\s*$/, "")
          .trim();
function page(s: Scene, g: Graph): void {
  const S = sieve(g),
    hot = about(g, S),
    k = each(S.total),
    K = S.left.length - 1,
    z = s.tag,
    W = s.w,
    ph = s.phone,
    big = ph ? 28 : 34,
    head = ph ? 18 : 22,
    n0 = S.total / k,
    pitch = [7, 6, 5, 4, 3, 2.5, 2, 1.5].find((p) => n0 * p <= (ph ? 330 : 400)) ?? 1;
  // Forty words are in view at most, and the title and the line under it have theirs. Names go to the ends first, then to the largest reasons, to the counts between and to the rest.
  let room = g.brief ? 40 - 5 - words(titleOf(g)) - words(sift.count(g, true)) : 999;
  const say = (t: string, less = curt(t)): string => {
    for (const q of g.brief ? [less] : [t, less])
      if (words(q) <= room) {
        room -= words(q);
        return q;
      }
    return "";
  };
  const lastName = say(S.steps[K]!),
    firstName = say(S.steps[0]!),
    order = [...S.ways].filter((w) => w.n > 0).sort((a, b) => Number(hot.includes(b)) - Number(hot.includes(a)) || b.at - a.at || b.n - a.n),
    label = new Map<Way, string>(),
    alone = (w: Way) => !S.ways.some((q) => q !== w && q.at === w.at && q.n > 0),
    later: Way[] = [],
    tag = (w: Way) => {
      const t = say(told(w));
      if (t) label.set(w, t);
      else later.push(w);
    };
  const why = order.filter((w) => !alone(w) || hot.includes(w)),
    mid = new Map<number, string>();
  for (const w of why.slice(0, 3)) tag(w);
  for (let i = K - 1; i > 0; i--) {
    const t = say(S.steps[i]!);
    if (t) mid.set(i, t);
  }
  // No count stands without a word: one whose reason has no room is told from the rest as "others", and its reason is behind the press.
  why.slice(3).forEach((w, i, L) => {
    if (words(g.brief ? curt(told(w)) : told(w)) + (L.length - i - 1) <= room) {
      tag(w);
      return;
    }
    later.push(w);
    const t = say("others");
    if (t) label.set(w, t);
  });
  for (const w of order)
    if (alone(w) && !hot.includes(w))
      label.set(
        w,
        say(
          /^duplicates$/.test(w.name) && mid.has(w.at + 1) ? "out" : told(w),
          STOPPED.test(w.name) || /^out /.test(w.name) ? "out" : curt(told(w)),
        ) || say("out"),
      );

  // Across: a count stands where its step starts, and those who stayed have the right-hand side to spread in.
  const name = (i: number) => (i === 0 ? firstName : (mid.get(i) ?? "")),
    endLines = fitRows(s, lastName, ph ? 84 : 150, "b", 3),
    endW = Math.max(s.m(number(S.stay.n), big, "f"), ...endLines.map((t) => s.m(t, z, "b"))) + 2,
    right = W - EDGE - endW - (ph ? 8 : 16);
  const listed = S.ways.filter((w) => w.at === K - 1 && w.n > 0).length > 1,
    listW = ph ? 128 : 200,
    fan = ph ? 54 : 130,
    span0 = Math.min(right - fan, listed ? W - listW - (ph ? 20 : 40) : Infinity),
    needs = S.left.slice(0, -1).map(
      (v, i) =>
        Math.max(
          s.m(number(v), head, "f"),
          i === K - 1
            ? 0
            : Math.max(
                0,
                ...name(i)
                  .split(" ")
                  .map((w) => s.m(w, z, "r")),
              ),
        ) + 12,
    );
  const spare = Math.max(0, span0 - needs.reduce((a, b) => a + b, 0)) / K,
    X = [0];
  for (const n of needs) X.push(X.at(-1)! + n + spare);
  if (X.at(-1)! > right - 30) {
    const f = (right - 30) / X.at(-1)!;
    X.forEach((x, i) => {
      X[i] = x * f;
    });
  }
  // The counts, over the lines.
  const cells = S.left.slice(0, -1).map((v, i) => {
      const wide = (i === K - 1 ? right - X[i]! : X[i + 1]! - X[i]!) - 10;
      return { v, lines: fitRows(s, name(i), Math.max(wide, 30), "r", 3).filter((t) => s.m(t, z, "r") <= wide + 6) };
    }),
    tallest = Math.max(...cells.map((c) => c.lines.length)),
    top = Math.ceil(head * LEAD + tallest * z * LEAD + 8);
  cells.forEach((c, i) =>
    s.write(
      "groups",
      [{ text: number(c.v), size: head, weight: "f" }, ...c.lines.map((text) => ({ text, tone: "muted" as const }))],
      X[i]!,
      0,
      "start",
      { halo: true },
    ),
  );

  const B = bundles(S, k, pitch, top, hot, ph ? 3 : 3.6),
    last = B.at(-1)!,
    bottom = last.y0 + last.h,
    thin = Math.min(1.5, Math.max(0.5, pitch * 0.46)),
    wideOf = (b: Bundle) => Math.max(thin, Math.min(1.6, (b.h / b.m) * 0.46)),
    marks: Mark[] = [],
    line = (on: boolean, d: string, w: number) => {
      if (d)
        s.add(
          on ? "finding" : "marks",
          `<path class="gx-l gx-fine gx-s-${on ? "strong" : "soft"}" style="--w:${Math.round(w * 100) / 100}px" d="${d}"/>`,
        );
    };
  const mark = (b: Bundle, i: number, x: number, y: number) => {
    if (k === 1 && b.w.rows.length === b.w.n) marks.push({ x, y, k: b.w.rows[i]!, shade: hot.includes(b.w) ? "strong" : "soft" });
    else if (i === b.m >> 1) marks.push({ x, y, k: -1 - b.w.k, shade: hot.includes(b.w) ? "strong" : "soft" });
  };
  // Those who stayed: together as far as the last step, then apart, each to be seen.
  const stay = B.find((b) => b.w === S.stay),
    endH = big * LEAD + endLines.length * z * LEAD;
  let floor = top;
  if (stay) {
    const p = stay.h / stay.m,
      e = Math.max(p, Math.min(ph ? 5 : 6, 132 / stay.m)),
      on = hot.includes(S.stay),
      x1 = X[K]!,
      tall = Math.max(stay.m * e, endH),
      y0 = top + (tall - stay.m * e) / 2,
      c = (right - x1) * 0.5;
    let d = "";
    for (let i = 0; i < stay.m; i++) {
      const y = r2(stay.y(i)),
        y1 = r1(y0 + (i + 0.5) * e);
      d += `M0 ${y}H${r1(x1 - 6)}M${r1(x1 - 6.3)} ${y}C${r1(x1 + c)} ${y} ${r1(right - c)} ${y1} ${r1(right)} ${y1}`;
      mark(stay, i, right, y0 + (i + 0.5) * e);
    }
    line(on, d, wideOf(stay));
    floor = top + tall;
    s.room.hold({ x: 0, y: top, w: right, h: floor - top }, "mark");
    beside(
      s,
      "finding",
      [{ text: number(S.stay.n), size: big, weight: "f" }, ...endLines.map((text) => ({ text, weight: "b" as const }))],
      W - EDGE,
      top + tall / 2,
      "end",
    );
  } else {
    beside(
      s,
      "finding",
      [{ text: "0", size: big, weight: "f" }, ...endLines.map((text) => ({ text, weight: "b" as const }))],
      W - EDGE,
      top + endH / 2,
      "end",
    );
    floor = top + endH;
  }
  // Each step's ways out, the last one first: its words stand to the right of where the lines turn, under those of the steps after it.
  let foot = bottom;
  const taken: { x: number; y: number; h: number; w: number }[] = [{ x: X[K]!, y: top, w: W - X[K]!, h: floor - top }],
    clear = (x: number, y: number, w: number, h: number): number => {
      for (let go = 0; go < 9; go++) {
        const q = taken.find((b) => x < b.x + b.w + 8 && b.x < x + w + 8 && y < b.y + b.h + 6 && b.y < y + h + 6);
        if (!q) return y;
        y = q.y + q.h + 7;
      }
      return y;
    };
  for (let at = K - 1; at >= 0; at--) {
    const mine = B.filter((b) => b.w !== S.stay && b.w.at === at);
    if (!mine.length) continue;
    const x = X[at + 1]!,
      y0 = mine[0]!.y0,
      high = mine.at(-1)!.y0 + mine.at(-1)!.h - y0,
      free = at === K - 1 ? floor + 8 : 0;
    if (mine.length === 1) {
      const b = mine[0]!,
        on = hot.includes(b.w),
        bend = ph ? 10 : 14,
        tail = Math.min(ph ? 22 : 30, 5 + high * 0.22),
        loose = Math.min(1, tail / 20);
      let d = "";
      for (let i = 0; i < b.m; i++) {
        const y = b.y(i),
          e = x - ((i * 5) % 9) * 0.8;
        d += `M0 ${r2(y)}H${r1(e - bend)}Q${r1(e)} ${r2(y)} ${r1(e)} ${r1(y + bend)}V${r1(Math.max(y + bend + 1, y + tail + ((i * 7) % 11) * loose))}`;
        mark(b, i, x, y + bend * 0.6);
      }
      line(on, d, wideOf(b));
      foot = Math.max(foot, y0 + high + tail + 11);
      s.room.hold({ x: 0, y: y0, w: x + 2, h: high + tail + 11 }, "mark");
      taken.push({ x: x - 12, y: y0, w: 12, h: high + tail + 11 * loose });
      const wide = Math.min(W - EDGE - x - 14, ph ? 150 : 220),
        rows = fitRows(s, `${number(b.w.n)} ${label.get(b.w) ?? ""}`.trim(), wide, on ? "b" : "r", 3),
        size = s.size(rows.map((text) => ({ text, weight: on ? "b" : "r" }))),
        y = clear(x + 12, Math.max(y0 + high * 0.5 - size.h / 2, free, y0 + 4), size.w, size.h);
      beside(
        s,
        on ? "finding>groups" : "groups",
        rows.map((text) => ({ text, ...(on ? { weight: "b" as const } : {}) })),
        x + 12,
        y + size.h / 2,
      );
      taken.push({ x: x + 12, y, w: size.w, h: size.h });
      foot = Math.max(foot, y + size.h + 4);
      continue;
    }
    // A bundle for each reason, set apart, with its number at its end.
    const reach = ph ? 24 : 52,
      xr = x + reach,
      numW = Math.max(...mine.map((b) => s.m(number(b.w.n), z, "b"))) + 6,
      wide = W - EDGE - xr - 8 - numW,
      list: Row[] = mine.map((b) => {
        const lines = fitRows(s, label.get(b.w) ?? "", wide, hot.includes(b.w) ? "b" : "r", 3),
          t = Math.max(1, lines.length) * z * LEAD,
          e = Math.max(b.h / b.m, Math.min(2.2, (t - 6) / b.m));
        return { b, lines, e, h: Math.max(b.m * e, t) + 6 };
      }),
      tall = list.reduce((n, q) => n + q.h, 0);
    let y = clear(x, Math.max(y0 + Math.min(18, high * 0.3), free), W - x, tall);
    taken.push({ x, y, w: W - x, h: tall });
    for (const q of list) {
      const on = hot.includes(q.b.w),
        my = y + (q.h - 6) / 2;
      let d = "";
      for (let i = 0; i < q.b.m; i++) {
        const a = q.b.y(i),
          e = my + (i + 0.5 - q.b.m / 2) * q.e,
          c = reach * 0.62,
          x0 = x - (ph ? 12 : 26);
        d += `M0 ${r2(a)}H${r1(x0)}M${r1(x0 - 0.4)} ${r2(a)}C${r1(x0 + c)} ${r2(a)} ${r1(xr - c)} ${r1(e)} ${r1(xr)} ${r1(e)}`;
        mark(q.b, i, xr, e);
      }
      line(on, d, wideOf(q.b));
      const words1 = q.lines.map((text) => ({ text, ...(on ? { weight: "b" as const } : {}) })),
        tH = Math.max(1, q.lines.length) * z * LEAD;
      s.write(on ? "finding>groups" : "groups", [{ text: number(q.b.w.n), weight: "b" }], xr + numW, my - tH / 2, "end", { halo: true });
      if (words1.length) beside(s, on ? "finding>groups" : "groups", words1, xr + 6 + numW, my);
      y += q.h;
    }
    foot = Math.max(foot, y);
  }
  for (const w of later) under(s, `${number(w.n)} ${told(w)}`, true);
  s.h = foot + 2;
  answers(
    s,
    sift,
    g,
    marks,
    hot.flatMap((w) => [-1 - w.k, ...w.rows]),
  );
}
export type { Material, Paper };
