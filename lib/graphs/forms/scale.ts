import { finished } from "./finished";
import {
  answers,
  beside,
  cap,
  fine,
  finish,
  fitRows,
  groups,
  low,
  made,
  number,
  plural,
  r1,
  say,
  set,
  short,
  squash,
  titleOf,
  word,
  EDGE,
  LEAD,
} from "./kit";
import { sameWord, wordsOf } from "../alike";
import { counted, said } from "./cross";
import { against, readAnswers, shapeOf, type Shape } from "./steps";
import { tickSize } from "@/components/graphs/draw/plane";
import type { Fault, Form, Graph, Made, Mark, Material, Offer, Scene, Shade, Sheet, Table, Told, Vouched } from "./types";

/**
 * Answers on a scale to several statements: how far people agree, how satisfied they are, how often they do a thing. One dash for each answer. Those that
 * disagreed stand left of a line and those that agreed right of it, neither stands across it, and the stronger the answer the taller its dash. Every
 * statement has the same length in all, so how far it reaches over the line is what can be compared.
 *
 * `set.steps` are the answers, lowest first, and `s1`, `s2` and so on hold how many gave each. `set.mid` is the step that is neither, or -1. `set.share`: the file has shares and no numbers of people.
 */
type Row = { i: number; name: string; n: number[]; all: number; left: number; mid: number; right: number };

/** "I surveyed trainee cooks about their kitchen. 52 answered": the 52 are trainee cooks. */
function askedOf(text: string, n: number): string | undefined {
  if (!new RegExp(`(?<![\\d.,])${n} (?:of them |people )?(?:answered|replied|responded|filled|completed)\\b`, "i").test(text)) return undefined;
  const all = [
    ...text.matchAll(
      /\b(?:surveyed|asked|interviewed|polled|questioned) (?:all |the |our |my )?((?:[a-z]+ ){0,1}[a-z]{3,}s|people)(?= (?:at|in|from|about|on|to|who|whether|how|what|why|if)\b)/gi,
    ),
  ].map((m) => m[1]!.toLowerCase());
  return new Set(all).size === 1 && !/\b(?:them|us|this|questions|statements|times)\b/.test(all[0]!) ? all[0] : undefined;
}

const steps = (g: Graph): string[] => set(g, "steps", [] as string[]),
  midAt = (g: Graph): number => set(g, "mid", -1),
  leftSaid = (g: Graph) => set(g, "left", "disagreed"),
  rightSaid = (g: Graph) => set(g, "right", "agreed"),
  middle = (g: Graph) => set(g, "middle", "neither"),
  share = (g: Graph) => set(g, "share", false),
  folk = (g: Graph) => set(g, "ones", ""),
  bad = (g: Graph): string[] => set(g, "bad", [] as string[]);
/** Where the steps right of the line begin, and how many are left of it. */
const cutOf = (g: Graph): [number, number] => {
  const m = midAt(g),
    k = steps(g).length;
  return m >= 0 ? [m, m + 1] : [set(g, "cut", Math.floor(k / 2)), set(g, "cut", Math.floor(k / 2))];
};
const add = (v: readonly number[]): number => v.reduce((a, b) => a + b, 0);
function rowsOf(g: Graph): Row[] {
  const K = steps(g).length,
    S = Array.from({ length: K }, (_, k) => g.val(`s${k + 1}`)),
    [a, b] = cutOf(g);
  return (g.col("name")?.v ?? []).map((_, i) => {
    const n = S.map((s) => s[i] ?? 0),
      all = add(n) || 1,
      pct = (v: number[]) => (100 * add(v)) / all;
    return { i, name: word(g, "name", i), n, all, left: pct(n.slice(0, a)), mid: pct(n.slice(a, b)), right: pct(n.slice(b)) };
  });
}
const keysIn = (g: Graph): string[] => g.r.facts.filter((f) => f.key && g.r.title.includes(`{${f.id}}`)).map((f) => f.key!);
/**
 * The statement a title speaks of. Statements on one form share most of their words, "lessons" in every other one, and a title has those too with the word for who
 * was asked: a word counts for more the fewer statements have it, and who was asked counts for nothing. Where no statement is ahead of the rest it is the first that is named.
 */
function scored(names: string[], title: string, who: string): { score: number[]; clear: boolean } {
  const mine = wordsOf(title).filter((w) => !w.small && w.w.length > 2 && !wordsOf(who).some((q) => sameWord(q, w) >= 0.75)),
    W = names.map((n) => wordsOf(n).filter((w) => !w.small)),
    same = (a: (typeof mine)[number], b: (typeof mine)[number]) => a.w === b.w || sameWord(a, b) >= 0.8,
    of = mine.map((w) => W.filter((l) => l.some((q) => same(q, w))).length),
    score = W.map((l) => mine.reduce((n, w, i) => n + (of[i]! && l.some((q) => same(q, w)) ? 1 / of[i]! ** 2 : 0), 0)),
    top = Math.max(...score),
    lead = [...score].sort((a, b) => b - a)[1] ?? 0;
  return { score, clear: top > 0 && top >= lead * 1.4 };
}
function nearest(names: string[], title: string, who: string): number {
  const { score, clear } = scored(names, title, who);
  return clear ? score.indexOf(Math.max(...score)) : (said(names, title)[0]?.k ?? -1);
}
/** The statement the title is about, and the side of the line it speaks of: the side its number is on, or else the larger. */
function focusOf(g: Graph, R: readonly Row[] = rowsOf(g)): { row: number; side: "left" | "right" } | null {
  const k = keysIn(g)
      .map((x) => /^(left|right|top|foot|some|none):(.*)$/.exec(x))
      .find(Boolean),
    t = titleOf(g),
    close = () =>
      nearest(
        R.map((r) => r.name),
        t,
        folk(g),
      ),
    S = R.flatMap((r, j) => ((g.r.strongs ?? []).includes(r.name) ? [j] : [])),
    n = !k && S.length !== 1 ? close() : -1,
    i = k ? R.findIndex((r) => r.name === k[2]) : S.length > 1 && S.includes(n) ? n : (S[0] ?? -1),
    at = i >= 0 ? i : n >= 0 ? n : close();
  if (at < 0) return null;
  const r = R[at]!;
  return {
    row: at,
    side: k ? (/^(?:left|foot|none)$/.test(k[1]!) ? "left" : "right") : (NOT.test(t) && against1(t, r.name)) || r.left > r.right ? "left" : "right",
  };
}

/** Whether words speak of the left of the line: "did not trust it", "disagreed", "can't get hold of". A statement that has a "not" of its own turns that round. */
const NOT =
  /\b(?:not|never|hardly|rarely|no|nobody|none|few|unable|without|lack\w*|fail\w*|struggl\w+|poor\w*|bad\w*|hard|difficult|refus\w+|worr\w+|against|too)\b|n['\u2019]t\b|\b(?:dis|un)[a-z]{3,}/i;
const against1 = (title: string, name: string): boolean => NOT.test(title) !== NOT.test(name);

/* ---------------- offers ---------------- */

const says = (s: Shape): string =>
  s.shape === "raw" || s.shape === "codes"
    ? `how far people agreed with each of ${s.cols.length} statements, a dash for each answer`
    : `how the answers to each ${low(squash(s.name.replace(/\([^)]*\)/g, "")))} fell on either side of the middle, a dash for each`;
function offers(t: Table, m: Material): Offer[] {
  const s = shapeOf(t, m);
  return s
    ? [
        {
          form: "scale",
          table: t.id,
          parts:
            s.shape === "long"
              ? { name: s.name, step: s.step, ...(s.n ? { n: s.n } : {}) }
              : s.shape === "counts" || s.shape === "across"
                ? { name: s.name }
                : {},
          set: { shape: s.shape },
          says: says(s),
        },
      ]
    : [];
}
function fromFile(o: Offer, told: Told, m: Material): Made {
  const t = m.tables.find((x) => x.id === o.table),
    s = t ? shapeOf(t, m) : null,
    A = s ? readAnswers(t!, m, s) : null;
  if (!t || !A) return { miss: "no answers on a scale" };
  const text = m.wrote ?? m.text,
    keep = A.names.map((_, i) => i).filter((i) => add(A.n[i]!) > 0);
  if (keep.length < 2) return { miss: "fewer than two statements with an answer", ask: "Which columns hold the answers?" };
  const half = Math.floor(A.steps.length / 2),
    [a, b] = A.mid >= 0 ? [A.mid, A.mid + 1] : [half, half],
    right = (i: number) => add(A.n[i]!.slice(b)) / add(A.n[i]!),
    left = (i: number) => add(A.n[i]!.slice(0, a)) / add(A.n[i]!),
    order = [...keep].sort((x, y) => right(y) - right(x) || left(x) - left(y) || x - y),
    names = order.map((i) => A.names[i]!);
  const some = Math.max(...keep.map((i) => add(A.n[i]!))),
    each = keep.every((i) => Math.abs(add(A.n[i]!) - some) < 0.51) || !A.share,
    people = A.people ?? (A.share || !each ? undefined : some),
    over = /\bn\s*=\s*([\d,]+)/i.exec(`${t.caption ?? ""} ${(t.over ?? []).join(" ")} ${t.cols.map((c) => c.name).join(" ")}`)?.[1],
    n = people ?? (over ? Number(over.replace(/,/g, "")) : undefined),
    /* The rows are the statements, and what is counted is who answered them. */ said1 = n ? (counted(text, n) ?? askedOf(text, n)) : undefined,
    noun =
      told.rowsAre && !/\b(?:statement|question|item|prompt|answer|response|row|line|sentence|claim|aspect|theme)s?\b/i.test(told.rowsAre)
        ? low(told.rowsAre)
        : said1,
    thing = squash((s && "name" in s ? s.name : "Statement").replace(/\([^)]*\)/g, "").replace(/_/g, " "));
  const data = {
    rows: names.length,
    cols: [
      groups("name", names, names),
      ...A.steps.map((_, k) =>
        made(
          `s${k + 1}`,
          order.map((i) => A.n[i]![k]!),
          A.share && A.n.flat().some((v) => !Number.isInteger(v)) ? 1 : 0,
          A.share ? "%" : undefined,
        ),
      ),
    ],
  };
  return finish(
    scale,
    {
      t,
      data,
      by: "name",
      y: data.cols
        .slice(1)
        .map((c) => c.name)
        .slice(0, 1),
      names: { name: cap(thing), row: low(thing), rows: plural(low(thing), 2), ...Object.fromEntries(A.steps.map((w, k) => [`s${k + 1}`, w])) },
      set: {
        steps: A.steps,
        mid: A.mid,
        ...(A.mid < 0 ? { cut: a } : {}),
        left: A.left,
        right: A.right,
        middle: A.middle,
        ...(A.share ? { share: true } : {}),
        ...(n ? { people: n } : {}),
        ...(noun ? { ones: noun } : {}),
        ...(against(names, text).length ? { bad: against(names, text) } : {}),
      },
      notes: A.notes,
    },
    told,
    text,
  );
}

/* ---------------- numbers it can vouch for ---------------- */

function facts(g: Graph): Vouched[] {
  const R = rowsOf(g),
    K = steps(g).length,
    of = share(g) ? undefined : true,
    l = leftSaid(g),
    r = rightSaid(g),
    out: Vouched[] = [],
    pct = { dp: 1, unit: "%" as const };
  for (const q of R)
    out.push(
      { key: `right:${q.name}`, value: q.right, ...pct, says: `${q.name} ${r} of those who answered` },
      { key: `left:${q.name}`, value: q.left, ...pct, says: `${q.name} ${l} didn't not` },
      ...(midAt(g) >= 0 ? [{ key: `mid:${q.name}`, value: q.mid, ...pct, says: `${q.name} ${middle(g)}` }] : []),
      { key: `top:${q.name}`, value: (100 * q.n[K - 1]!) / q.all, ...pct, says: `${q.name} ${steps(g)[K - 1]}` },
      { key: `foot:${q.name}`, value: (100 * q.n[0]!) / q.all, ...pct, says: `${q.name} ${steps(g)[0]}` },
    );
  if (of)
    for (const q of R)
      out.push(
        { key: `some:${q.name}`, value: add(q.n.slice(cutOf(g)[1])), dp: 0, of: q.all, whole: `n:${q.name}`, says: `${q.name} ${r} people` },
        {
          key: `none:${q.name}`,
          value: add(q.n.slice(0, cutOf(g)[0])),
          dp: 0,
          of: q.all,
          whole: `n:${q.name}`,
          says: `${q.name} ${l} people didn't not`,
        },
        { key: `n:${q.name}`, value: q.all, dp: 0, says: `${q.name} answered` },
      );
  // The most answers any row has can't be more than the people asked, whatever was written before a row was put right.
  const n = asked(g, R);
  return [
    ...out,
    ...(n ? [{ key: "people", value: n, dp: 0, says: `${folk(g) || "people"} in all answered asked` }] : []),
    { key: "rows", value: R.length, dp: 0, says: `${g.r.names.rows ?? "statements"} in all` },
  ];
}

const asked = (g: Graph, R: readonly Row[]): number => {
  const n = set(g, "people", 0);
  return n && !share(g) ? Math.max(n, ...R.map((r) => r.all)) : n;
};

/* ---------------- drawing ---------------- */

/** One dash is one answer up to so many. Over that, or where the file has shares alone, it is one in a hundred. The same at every width, since one line of words says it. */
const single1 = (g: Graph, R: readonly Row[]): boolean =>
  !share(g) && Math.max(...R.map((r) => r.all)) <= 260 && R.every((r) => r.n.every(Number.isInteger));
/** A hundred dashes shared out so that they add up. */
function hundred(n: readonly number[]): number[] {
  const all = add(n) || 1,
    x = n.map((v) => (100 * v) / all),
    out = x.map(Math.floor),
    order = x.map((v, i) => i).sort((a, b) => (x[b]! % 1) - (x[a]! % 1) || a - b);
  for (let k = 0; add(out) < 100; k++) out[order[k % n.length]!]!++;
  return out;
}

function draw(s: Scene, g: Graph): void {
  const tile = s.tall !== undefined,
    all = rowsOf(g),
    F = focusOf(g, all),
    one = single1(g, all),
    tz = tickSize(s),
    z = s.tag,
    K = steps(g).length,
    [a, b] = cutOf(g),
    D = all.map((r) => (one ? r.n : hundred(r.n))),
    tot = D.map((n) => add(n) || 1),
    big = s.phone ? 21 : 25,
    mid2 = s.phone ? 16 : 18;
  // A tile has room for so many: the finding, and those that reach furthest either way.
  const H = s.tall ?? s.w * 0.75,
    most = tile ? Math.max(3, Math.floor(H / 15)) : 99,
    R = all.length <= most ? all : all.filter((r, i) => i === F?.row || (F && F.row >= most - 1 ? i < most - 1 : i < most)),
    pctL = (r: Row) => `${Math.round(r.left)}%`,
    pctR = (r: Row) => `${Math.round(r.right)}%`;
  const reachL = Math.max(...R.map((r) => r.left + r.mid / 2)),
    reachR = Math.max(...R.map((r) => r.right + r.mid / 2)),
    hot = (r: Row) => F?.row === r.i,
    sizeL = (r: Row) => (hot(r) ? (F!.side === "left" ? big : mid2) : z),
    sizeR = (r: Row) => (hot(r) ? (F!.side === "right" ? big : mid2) : z),
    wide = (r: Row, side: "left" | "right") =>
      tile ? 0 : s.m(side === "left" ? pctL(r) : pctR(r), side === "left" ? sizeL(r) : sizeR(r), hot(r) ? "f" : "r") + 7;
  // The scale is as long as leaves every row's own two numbers inside the frame.
  let per = 9;
  for (const p of R)
    for (const q of R)
      per = Math.min(
        per,
        (s.w - (tile ? 2 : EDGE + (s.phone ? 5 : 7)) - wide(p, "left") - wide(q, "right")) / Math.max(1, p.left + p.mid / 2 + q.right + q.mid / 2),
      );
  const cx = Math.max(...R.map((p) => wide(p, "left") + (p.left + p.mid / 2) * per)) + (tile ? 0 : 3);
  const rh0 = tile ? H / R.length : 0,
    need = tile ? 2 : s.phone ? 2.9 : 3.1,
    full = 100 * per,
    most1 = Math.max(...tot),
    lines = Math.max(1, Math.min(tile ? 3 : 4, Math.ceil((most1 * need) / full))),
    lp = tile ? Math.min((rh0 * 0.62) / lines, 24) : lines === 1 ? 17 : lines === 2 ? 11 : 9,
    band = lp * lines,
    tall = [0.36, 0.62, 0.92, 0.92];
  const rank = (k: number): number => (k >= a && k < b ? 0 : k < a ? a - k : k - b + 1),
    far = Math.max(a, K - b),
    heightOf = (k: number): number => {
      const r = rank(k);
      return lp * (r === 0 ? tall[0]! : far === 1 ? 0.8 : 0.52 + (0.4 * (r - 1)) / (far - 1));
    };
  const M: Mark[] = [],
    first: number[] = [],
    paths = new Map<string, { layer: "marks" | "finding>marks"; shade: Shade; w: number; d: string }>();
  let y = 0;
  if (!tile) {
    // The two sides are named over the line, an arrow each way.
    const m = midAt(g) >= 0 ? middle(g) : "",
      w = m ? s.m(m, tz, "r") / 2 + 12 : 9,
      l = `\u2190 ${leftSaid(g)}`,
      r = `${rightSaid(g)} \u2192`,
      at = Math.max(w + s.m(l, tz, "r"), Math.min(s.w - EDGE - w - s.m(r, tz, "r"), cx));
    if (m) s.write("ground", [{ text: m, size: tz, tone: "muted", tick: true }], at, 0, "middle");
    s.write("groups>marks", [{ text: l, size: tz, tick: true }], at - w, 0, "end");
    s.write("groups>marks", [{ text: r, size: tz, tick: true }], at + w, 0);
    y = tz * LEAD + 9;
  }
  for (const r of R) {
    const on = hot(r),
      n = D[r.i]!,
      N = tot[r.i]!,
      len = full,
      pitch = (len * lines) / N,
      gap = Math.min(1.1, pitch * 0.34);
    let yb = y + (rh0 - band) / 2;
    if (!tile) {
      const tag = bad(g).includes(r.name) ? `${/^agreed$/.test(rightSaid(g)) ? "agreeing" : rightSaid(g)} is bad` : "",
        tw = tag ? s.m(tag, tz, "r") + 8 : 0,
        rows = fitRows(s, r.name, s.w - EDGE - tw, on ? "b" : "r", 2);
      s.write(
        on ? "finding>marks" : "groups>marks",
        rows.map((text) => ({ text, ...(on ? { weight: "b" as const } : { tick: true }) })),
        0,
        y,
      );
      if (tag)
        s.write(
          "groups>marks",
          [{ text: tag, size: tz, tone: "muted", tick: true }],
          s.m(rows.at(-1)!, z, on ? "b" : "r") + 8,
          y + (rows.length - 1) * z * LEAD + (z - tz) * 0.9,
        );
      yb = y + rows.length * z * LEAD + 5;
    }
    // Out from the line on each side, a column of dashes at a time. Those that are neither stand across it, half on each side.
    const left0 = cx - ((r.mid / 2) * len) / 100,
      right0 = cx + ((r.mid / 2) * len) / 100,
      put = (from: number, dir: 1 | -1, ks: readonly number[]): number => {
        let i = 0;
        for (const k of ks) {
          const side = k < a ? "left" : k >= b ? "right" : "mid",
            shade: Shade = side === "mid" ? "quiet" : side === "left" ? (on ? "ink" : "quiet") : on ? "strong" : "soft",
            layer = on && side !== "mid" ? ("finding>marks" as const) : ("marks" as const),
            h = heightOf(k),
            w = Math.min(tile ? 4 : 3.4, Math.max(0.7, pitch - gap)),
            key = `${layer} ${shade} ${w.toFixed(1)}`,
            p = paths.get(key) ?? paths.set(key, { layer, shade, w, d: "" }).get(key)!;
          for (let c = 0; c < n[k]!; c++, i++) {
            const x = from + dir * (Math.floor(i / lines) + 0.5) * pitch,
              yy = yb + ((i % lines) + 0.5) * lp - h / 2;
            p.d += `M${r1(x)} ${r1(yy)}v${r1(h)}`;
          }
        }
        return from + dir * Math.ceil(i / lines) * pitch;
      };
    const ks = steps(g).map((_, k) => k),
      endL = put(left0, -1, ks.slice(0, a).reverse()),
      endR = put(right0, 1, ks.slice(b));
    if (b > a) put(left0, 1, ks.slice(a, b));
    s.line(on ? "finding>marks" : "groups>marks", `M${r1(cx)} ${r1(yb - 3)}V${r1(yb + band + 3)}`, on ? "" : "gx-axis");
    const ym = yb + band / 2;
    if (!tile) {
      beside(
        s,
        on ? "finding>groups" : "groups",
        [{ text: pctL(r), size: sizeL(r), ...(on ? { weight: "f" as const } : { tone: "muted" as const, tick: true }) }],
        Math.min(endL, left0) - 7,
        ym,
        "end",
      );
      beside(
        s,
        on ? "finding>groups" : "groups",
        [{ text: pctR(r), size: sizeR(r), ...(on ? { weight: "f" as const } : { tick: true }) }],
        Math.max(endR, right0) + 7,
        ym,
      );
    }
    M.push({ x: (endL + endR) / 2, y: ym, k: r.i, shade: on ? "strong" : "soft" });
    if (on) first.push(r.i);
    y = tile ? y + rh0 : yb + band + (R.length > 9 ? 9 : 15);
  }
  for (const p of paths.values()) fine(s, p.layer, p.shade, p.d, p.w);
  s.h = tile ? H : y - 6;
  answers(s, scale, g, M, first);
}

/* ---------------- words ---------------- */

/** "80 students", where every row has that many answers, and "Between 76 and 80 students" where some have fewer. A file of shares holds no numbers of people, so there it is the write-up's. */
function whoSaid(g: Graph, R: readonly Row[]): string {
  const n = set(g, "people", 0),
    each = R.map((r) => r.all),
    lo = Math.min(...each),
    hi = Math.max(...each),
    of = folk(g) || "answered";
  if (!n || !R.length) return "";
  return share(g) ? `${number(n, 0)} ${of}` : lo === hi ? `${number(hi, 0)} ${of}` : `Between ${number(lo, 0)} and ${number(hi, 0)} ${of}`;
}
function count(g: Graph, brief: boolean): string {
  const R = rowsOf(g),
    one = single1(g, R),
    who = whoSaid(g, R),
    dash = one ? "one dash for each answer" : "one dash for every 1%",
    line = who ? `${who}, ${dash}.` : `${cap(dash)}.`;
  return brief
    ? who && one
      ? `${who}, one dash each, taller for a stronger answer.`
      : line
    : `${line} The taller the dash, the stronger the answer.`;
}
const pc = (v: number) => `${Math.round(v)}%`,
  rowSaid = (g: Graph, r: Row): string =>
    `${r.name}: ${pc(r.right)} ${rightSaid(g)}, ${pc(r.left)} ${leftSaid(g)}${midAt(g) >= 0 ? `, ${pc(r.mid)} ${middle(g)}` : ""}`;
function speak(g: Graph): string {
  const R = rowsOf(g),
    F = focusOf(g, R);
  return `${[...(F ? [R[F.row]!] : []), ...R.filter((r) => r.i !== F?.row)]
    .slice(0, 9)
    .map((r) => rowSaid(g, r))
    .join("; ")}.`;
}
function table(g: Graph): Sheet {
  const R = rowsOf(g),
    d = g.col("s1")?.dp ?? 0,
    u = share(g) ? "%" : undefined;
  return {
    heads: [
      g.name("name"),
      ...steps(g).map((w, k) => (/^\d+$/.test(w) ? `Gave ${w}` : w || `Step ${k + 1}`)),
      cap(leftSaid(g)),
      cap(rightSaid(g)),
      ...(share(g) ? [] : ["Answers"]),
    ],
    rows: R.map((r) => [r.name, ...r.n.map((v) => say(v, d, u)), pc(r.left), pc(r.right), ...(share(g) ? [] : [number(r.all, 0)])]),
  };
}
const clip = (t: string, words: number): string => {
  const w = t.split(" ");
  return w.length <= words
    ? t
    : `${w
        .slice(0, words)
        .join(" ")
        .replace(/(?:\s+(?:a|an|the|of|to|in|on|at|as|and|or|for|with|is|are|was|my|i))+$/i, "")}\u2026`;
};
function own(g: Graph): string {
  const R = rowsOf(g),
    B = bad(g),
    good = R.filter((r) => !B.includes(r.name)),
    r = [...(good.length ? good : R)].sort((a, b) => a.right - b.right || b.left - a.left)[0]!,
    agreed = rightSaid(g),
    n = clip(short(r.name), 8);
  if (!r.right && r.left)
    return agreed === "agreed" ? `${pc(r.left)} disagreed with \u201c${n}\u201d` : `${pc(r.left)} answered ${leftSaid(g)} to \u201c${n}\u201d`;
  return agreed === "agreed"
    ? `${pc(r.right)} agreed with \u201c${n}\u201d`
    : agreed === "satisfied"
      ? `${pc(r.right)} were satisfied with \u201c${n}\u201d`
      : `${pc(r.right)} answered ${agreed} to \u201c${n}\u201d`;
}
/** What stands before the turn in "Most backed it, but only 27% could do it": a word that opens a title counts for that half alone. */
const firstHalf = (title: string): string =>
  title.split(/\s*[;:]\s+|,?\s+(?:but|while|whereas|although|though|yet)\s+|,\s+(?:and\s+)?(?=(?:only|few|just|\d))/i)[0]!;
/**
 * The statements that "Most ..." or "Few ..." may be about: the one whose number stands in that half, or the one its words name ahead of the rest. Where neither
 * says which, every statement that shares a word with it, or all of them: a title is refused only when none of those bears it out.
 */
function meant(g: Graph, R: readonly Row[], title: string): Row[] {
  const half = firstHalf(title),
    whole = half.length >= title.length - 1,
    ids = new Set(
      g.r.facts
        .filter((f) => f.key && firstHalf(g.r.title).includes(`{${f.id}}`))
        .map((f) => /^(?:left|right|top|foot|some|none):(.*)$/.exec(f.key!)?.[1]),
    ),
    numbered = R.filter((r) => ids.has(r.name));
  if (numbered.length) return numbered;
  if (whole) {
    const F = focusOf(g, R);
    return F ? [R[F.row]!] : [...R];
  }
  const { score, clear } = scored(
      R.map((r) => r.name),
      half,
      folk(g),
    ),
    some = R.filter((_, k) => (clear ? score[k] === Math.max(...score) : score[k]! > 0));
  return some.length ? some : [...R];
}
function means(g: Graph, title: string): Fault[] {
  const R = rowsOf(g),
    F = focusOf(g, R),
    keys = keysIn(g);
  if (R.length < 2) return [{ rule: "M7", what: "one statement alone is no comparison" }];
  if (!F) return keys.length ? [] : [{ rule: "M5", what: "the title names none of the statements" }];
  const r = R[F.row]!,
    side = F.side === "left" ? r.left : r.right,
    lie = (what: string): Fault[] => [{ rule: "M11", what }],
    best = (f: (x: Row) => number) => R.every((x) => f(x) <= f(r) + 1e-9),
    counts = title.replace(/\b(?:at (?:most|least)|the most|most (?:agreed|popular|satisf\w+|often|likely))\b/gi, "");
  if (
    /^(?:most|nearly (?:all|every\w*)|almost (?:all|every\w*)|more than half|the majority|(?:nearly |almost )?every(?:body|one))\b/i.test(counts) &&
    !meant(g, R, title).some((x) => (against1(firstHalf(title), x.name) ? x.left : x.right) > 50)
  )
    return lie("the title says most, and that side of the line is no more than half");
  const FEW = /^(?:hardly any\w*|(?:very )?few|almost no\w*|nobody|no ?one|none)\b/i,
    few = FEW.exec(title),
    rest = firstHalf(title).replace(FEW, "");
  if (few && !meant(g, R, title).some((x) => (against1(rest, x.name) ? x.left : x.right) < (/^(?:no|none)/i.test(few[0]!) ? 3 : 40)))
    return lie("the title says few, and that side of the line is not few");
  if (
    /\b(?:lowest|least|worst|weakest|poorest)\b/i.test(title) &&
    !/\bat least\b/i.test(title) &&
    !best((x) => -x.right) &&
    !best((x) => x.left) &&
    !(bad(g).includes(r.name) && best((x) => x.right))
  )
    return lie("another statement did worse");
  if (/\b(?:highest|best|strongest|most (?:agreed|popular|satisf\w+))\b/i.test(title) && !best((x) => x.right) && !best((x) => -x.left))
    return lie("another statement did better");
  return side > 0 || keys.length ? [] : lie("nobody is on that side of the line");
}

export const scale: Form = {
  id: "scale",
  offers,
  fromFile,
  fromCopied: (p, paper) => finished(scale, p, paper),
  facts,
  draw,
  count,
  speak,
  table,
  own,
  tile: draw,
  press(g, k) {
    const R = rowsOf(g),
      r = R[k] ?? R[0]!,
      F = focusOf(g, R),
      on = F?.row === r.i,
      d = g.col("s1")?.dp ?? 0,
      [a, b] = cutOf(g);
    return {
      title: r.name,
      rows: steps(g)
        .map((w, i) => ({
          shade: (i >= b ? (on ? "strong" : "soft") : i < a && on ? "ink" : "quiet") as Shade,
          text: `${w} ${share(g) ? say(r.n[i]!, d, "%") : `${number(r.n[i]!, 0)}, ${pc((100 * r.n[i]!) / r.all)}`}`,
        }))
        .reverse(),
    };
  },
  means: (g, a) => means(g, a.title ?? titleOf(g)),
};
