import { count as countOf } from "./claims";
import type { Checked } from "@/components/graphs/draw";
import { Graph } from "@/components/graphs/draw/scene";
import { formOf } from "./forms";
import { namesIn } from "./forms/kit";
import { lean, ranked } from "./forms/curve/tilt";
import { tracksAgainst } from "./forms/tracks";
import { DOWN, UP } from "./race";

/**
 * The last look at a title: does the picture it stands over plainly show the opposite? Every check before this one reads the words against the rows it was given, and each of
 * them lets a title by that it can't tell about. Here the finished picture is asked, in the few forms of words that can only be read one way. What it says is a reason to turn
 * the title down, or null, and null whenever a word ("not", "but", "at first") could turn the sentence.
 */
const TURNS =
  /\b(?:not|never|no|neither|nor|nearly|almost|hardly|barely|scarcely|unless|until|except|only|although|though|yet|but|while|whereas|then|before|instead)\b|n['\u2019]t\b/i;
const mean = (l: readonly number[]) => l.reduce((a, b) => a + b, 0) / l.length,
  low = (s: string) => s.toLowerCase().replace(/_/g, " ");
type Col = { name: string; levels?: string[]; v?: (number | null)[] };
const cols = (g: Checked) => (g.data?.cols ?? []) as Col[];

/* ---------------- which way a measure went ---------------- */

/** "Deeper" can only be said of a depth, and "warmer" of a temperature. "Faster" is left out: a time that falls is faster too. */
const ADJ: [RegExp, 1 | -1, RegExp][] = [
  [/\bdeeper\b/i, 1, /\bdepth\b/],
  [/\bshallower\b/i, -1, /\bdepth\b/],
  [/\b(?:warmer|hotter)\b/i, 1, /\btemperatures?\b/],
  [/\b(?:cooler|colder)\b/i, -1, /\btemperatures?\b/],
  [/\bheavier\b/i, 1, /\b(?:weights?|mass)\b/],
  [/\blighter\b/i, -1, /\b(?:weights?|mass)\b/],
  [/\btaller\b/i, 1, /\bheights?\b/],
  [/\bwider\b/i, 1, /\bwidths?\b/],
  [/\bnarrower\b/i, -1, /\bwidths?\b/],
  [/\bthicker\b/i, 1, /\bthickness\b/],
  [/\bthinner\b/i, -1, /\bthickness\b/],
  [/\bstronger\b/i, 1, /\bstrength\b/],
  [/\bweaker\b/i, -1, /\bstrength\b/],
];
const LAST = (s: string) => (low(s).match(/\p{L}{3,}/gu) ?? []).at(-1)?.replace(/(?<=[a-z]{3})s$/, "");
/** Which way the title says the thing that is drawn went, or null where it is about anything else, or about several things. */
export function wayOf(title: string, measure: string): 1 | -1 | null {
  const m = low(measure),
    A = ADJ.filter(([w]) => w.test(title));
  // "Heavier loads", "the deeper pond" and "warmer than" are about which one, and not about how it went.
  if (A.length) {
    const [w, way, of] = A[0]!,
      at = w.exec(title)!,
      by = title.slice(0, at.index),
      next = title.slice(at.index + at[0].length);
    return A.length === 1 &&
      of.test(m) &&
      !UP.test(title) &&
      !DOWN.test(title) &&
      /\b(?:got|gets?|grew|grows|became|becomes?|turned|went|was|were|is|are)(?: (?:much|a little|slightly|steadily|a lot|even))?\s+$/i.test(by) &&
      /^(?:$|[.,]|\s+(?:over|after|across|during|through|as|with|by|the|when)\b)/i.test(next)
      ? way
      : null;
  }
  const up = UP.exec(title),
    down = DOWN.exec(title),
    v = up ?? down;
  if (!v || (up && down) || /^(?:lost|gained|warm|cool)/i.test(v[0])) return null;
  // The last word before the verb is what moved: "Spelling scores fell" is about the scores, and "Pupils in the lowest group fell" isn't.
  const head = LAST(title.slice(0, v.index));
  if (!head || /\b(?:with|whose|who|that|which|having|using|if|when)\b/i.test(title.slice(0, v.index))) return null;
  const words = (m.match(/\p{L}{4,}/gu) ?? []).map((w) => w.replace(/s$/, ""));
  return words.includes(head) && !/\b(?:loss|decline|drop|fall|cut|reduction|remaining|left|change|difference)\b/.test(m) ? (up ? 1 : -1) : null;
}
/** One line for each name, its readings averaged at each step. */
function lines(g: Checked): { name: string; x: number[]; y: number[] }[] {
  const r = g.recipe,
    curve = r.form === "curve",
    C = cols(g),
    X = C.find((c) => c.name === (curve ? "x" : r.x))?.v,
    Y = C.find((c) => c.name === r.y[0])?.v,
    by = C.find((c) => c.name === r.by);
  if (!X || !Y || r.y.length !== 1) return [];
  const at = new Map<number, Map<number, number[]>>();
  X.forEach((x, i) => {
    const y = Y[i],
      k = by ? by.v?.[i] : 0;
    if (x === null || y === null || y === undefined || k === null || k === undefined) return;
    const l = at.get(k) ?? new Map<number, number[]>();
    l.set(x, [...(l.get(x) ?? []), y]);
    at.set(k, l);
  });
  return [...at].map(([k, l]) => {
    const s = [...l].sort((a, b) => a[0] - b[0]);
    return { name: by?.levels?.[k] ?? "", x: s.map((q) => q[0]), y: s.map((q) => mean(q[1])) };
  });
}
const measureOf = (g: Checked) => {
  const r = g.recipe,
    y = r.y[0] ?? "",
    said = r.names[y];
  return `${r.names.scale ?? ""} ${said ?? y}`;
};
function moved(g: Checked, title: string): string | null {
  const r = g.recipe,
    pair = r.small === "pair" && r.y.length === 2;
  if (!pair && r.form !== "time" && r.form !== "curve" && r.form !== "people") return null;
  if (TURNS.test(title) || /\b(?:first|last|early|late|later|between|from|since|until|by (?:week|day|month|year)|at)\b/i.test(title)) return null;
  const way = wayOf(title, measureOf(g));
  if (!way) return null;
  if (pair) {
    const [a, b] = r.y.map((n) => cols(g).find((c) => c.name === n)?.v),
      by = cols(g).find((c) => c.name === r.by),
      names = by?.levels ?? [];
    if (!a || !b || namesIn(names, title).length) return null;
    const d = a.flatMap((v, i) => (v !== null && b[i] !== null && b[i] !== undefined ? [Math.sign(b[i]! - v)] : [])).filter(Boolean),
      as = d.filter((s) => s === way).length;
    return d.length > 2 && as / d.length < 0.2 ? `${d.length - as} of the ${d.length} that moved went the other way` : null;
  }
  // Everybody's own line from the first to the last, in a picture of people: its own counts of who went which way.
  if (r.form === "people") {
    if (namesIn(cols(g).find((c) => c.name === "by")?.levels ?? [], title).length) return null;
    const F = formOf("people")!.facts(new Graph(g.recipe, g.data!)),
      sum = (k: string) => F.filter((v) => v.key.startsWith(`${k}:`)).reduce((s, v) => s + v.value, 0),
      [as, other] = way > 0 ? [sum("up"), sum("down")] : [sum("down"), sum("up")];
    return as + other > 2 && as / (as + other) < 0.2 ? `${other} of the ${as + other} that moved went the other way` : null;
  }
  const L = lines(g);
  // Over a curve the foot is a measure of its own, so the title has to say that it is read along it.
  const along =
    r.form === "time"
      ? 1
      : /\bthe (?:further|farther|more|longer|higher|older|later)\b/i.test(title)
        ? 1
        : /\bthe (?:closer|nearer|less|fewer|shorter)\b/i.test(title)
          ? -1
          : 0;
  if (!along || !L.length || L.some((l) => l.x.length < 3)) return null;
  const other = L.every((l) => {
    const want = way * along;
    return lean(l.x, l.y) * want < -0.6 && lean(ranked(l.x), ranked(l.y)) * want < -0.6 && (l.y.at(-1)! - l.y[0]!) * want < 0;
  });
  return other ? "every line went the other way" : null;
}

/* ---------------- one did and the other didn't ---------------- */

/** "BBR kept its speed and CUBIC did not": the first has to have held up better than the second. */
const DIDNT = /^(.+)\b(?:and|but|while|whereas)\s+(.+?)\s+(?:did not|didn['\u2019]t)\s*$/i,
  KEPT = /\b(?:kept|held|maintained|retained) (?:up|on to |onto )?(?:its|their|his|her|most|the|much)?\b/i;
function apart(g: Checked, title: string): string | null {
  const m = DIDNT.exec(title.replace(/[.\s]+$/, ""));
  if (!m || !["time", "curve"].includes(g.recipe.form)) return null;
  const L = lines(g).filter((l) => l.x.length > 1),
    names = L.map((l) => l.name),
    [a, b] = [namesIn(names, m[1]!), namesIn(names, m[2]!)];
  if (a.length !== 1 || b.length !== 1 || a[0] === b[0]) return null;
  const kept = KEPT.test(m[1]!) && !/\b(?:low|down|under|below|small)\b/i.test(m[1]!.slice(KEPT.exec(m[1]!)!.index)),
    up = UP.test(m[1]!),
    down = DOWN.test(m[1]!);
  if (Number(kept) + Number(up) + Number(down) !== 1) return null;
  const went = (n: string) => {
      const l = L.find((q) => q.name === n)!;
      return l.y[0]! ? (l.y.at(-1)! - l.y[0]!) / Math.abs(l.y[0]!) : NaN;
    },
    gap = (went(a[0]!) - went(b[0]!)) * (down ? -1 : 1);
  return gap < -0.1 ? `${b[0]} did, and ${a[0]} did not` : null;
}

/* ---------------- how much of the whole ---------------- */

const PART: Record<string, number> = {
    half: 0.5,
    "a third": 1 / 3,
    "a quarter": 0.25,
    "two thirds": 2 / 3,
    "three quarters": 0.75,
    "a fifth": 0.2,
    "a tenth": 0.1,
  },
  SHARE = /\b(under|below|less than|fewer than|over|above|more than)\s+(half|a third|a quarter|two[ -]thirds|three[ -]quarters|a fifth|a tenth)\b/i;
/** "Three of the kinds made up under half": the few that are picked out are the largest, and what they come to is on the picture. */
function few(g: Checked, title: string): string | null {
  const r = g.recipe,
    n = typeof r.set?.few === "number" ? r.set.few : 0,
    by = cols(g).find((c) => c.name === r.by);
  if (r.form !== "ranked" || !n || !by?.v || TURNS.test(title) || /\b(?:smallest|rarest|least|lowest|fewest|other|rest)\b/i.test(title)) return null;
  const said = countOf(/^(?:the )?(?:top |biggest |largest |first )?([a-z]+|\d+)\b/i.exec(title)?.[1]),
    share = SHARE.exec(title);
  if (said !== n) return null;
  const y = r.y.length ? cols(g).find((c) => c.name === r.y[0])?.v : null,
    N = new Map<number, number>();
  by.v.forEach((k, i) => k !== null && N.set(k, (N.get(k) ?? 0) + (y ? (y[i] ?? 0) : 1)));
  const l = [...N.values()].sort((a, b) => b - a),
    all = l.reduce((a, b) => a + b, 0),
    top = l.slice(0, n).reduce((a, b) => a + b, 0) / all,
    /* "Made up few of them" is the same claim with no figure in it. */ part = share ? PART[share[2]!.toLowerCase().replace("-", " ")]! : 0.5,
    under = share
      ? /under|below|less|fewer/i.test(share[1]!)
      : /\bmade up (?:few|little|hardly any)\b/i.test(title)
        ? true
        : /\bmade up most\b/i.test(title)
          ? false
          : null;
  if (under === null || !all) return null;
  return under ? (top >= part ? `they come to ${Math.round(top * 100)}%` : null) : top <= part ? `they come to ${Math.round(top * 100)}%` : null;
}
/** "Most records met every rule", over a picture of how few were left at the end. */
function through(g: Checked, title: string): string | null {
  const r = g.recipe,
    by = cols(g).find((c) => c.name === r.by),
    n = cols(g).find((c) => c.name === "n")?.v,
    at = r.set?.at as unknown as number[] | undefined,
    steps = r.set?.steps as unknown as string[] | undefined;
  if (r.form !== "sift" || !by?.v || !n || !Array.isArray(at) || !Array.isArray(steps)) return null;
  if (
    !/\b(?:met (?:every|all)|passed (?:every|all)|made it (?:in|through)|got through|were (?:kept|included|let in)|(?:was|were) left at the end)\b/i.test(
      title,
    )
  )
    return null;
  if (TURNS.test(title.replace(/\bnearly all\b/i, ""))) return null;
  let all = 0,
    end = 0;
  by.v.forEach((k, i) => {
    if (k === null) return;
    all += n[i] ?? 0;
    if (at[k] === steps.length - 1) end += n[i] ?? 0;
  });
  if (!all) return null;
  const share = end / all;
  if (/^(?:most|nearly all|the majority|more than half|over half|all)\b/i.test(title) && share < 0.5) return `${end} of ${all} did`;
  return /^(?:few|hardly any|a handful|under half|less than half|fewer than half)\b/i.test(title) && share > 0.5 ? `${end} of ${all} did` : null;
}

/* ---------------- what was taken for what ---------------- */

const TOOK = /\bheard (.+?) and (?:answered|replied|wrote|chose|typed) (.+)$|\b(?:took|mistook) (.+?) for (.+)$/i;
function mistaken(g: Checked, title: string): string | null {
  const r = g.recipe,
    C = cols(g),
    a = C.find((c) => c.name === "name"),
    b = C.find((c) => c.name === "across"),
    n = C.find((c) => c.name === "n")?.v;
  if (r.form !== "grid" || !r.set?.same || !a?.levels || !b?.levels || !a.v || !b.v || !n) return null;
  const at = (i: string, j: string) => n.reduce((s: number, v, k) => (a.levels![a.v![k]!] === i && b.levels![b.v![k]!] === j ? s + (v ?? 0) : s), 0),
    row = (i: string) => n.reduce((s: number, v, k) => (a.levels![a.v![k]!] === i ? s + (v ?? 0) : s), 0) || 1,
    off = a.levels.flatMap((i) => b.levels!.filter((j) => low(j) !== low(i)).map((j) => ({ i, j, v: at(i, j), s: at(i, j) / row(i) }))),
    by = [off.reduce((p, q) => (q.v > p.v ? q : p), off[0]!), off.reduce((p, q) => (q.s > p.s ? q : p), off[0]!)];
  if (!off.length) return null;
  const rare = /\b(?:rarely|seldom|hardly ever|never|least often)\b/i.test(title),
    most = /\b(?:most often|most(?:ly)?|usually|commonest)\b/i.test(title) && !/\b(?:almost|nearly|second|not)\b/i.test(title),
    one = (l: string[], s: string) => {
      const hit = l.filter((w) => new RegExp(`(?<![\\w'\u2019])${low(w).replace(/[^\w\s]/g, "\\$&")}(?![\\w'\u2019])`, "i").test(s));
      return hit.length === 1 ? hit[0]! : null;
    },
    m = TOOK.exec(title);
  if (m) {
    const i = one(a.levels, m[1] ?? m[3]!),
      j = one(b.levels, m[2] ?? m[4]!),
      top = by.some((q) => q.i === i && q.j === j),
      own = off.find((q) => q.i === i && q.j === j);
    if (!i || !j || !own) return null;
    // Level with the top by either way of counting is as good as the top.
    if (most && !top && own.v < by[0]!.v && own.s < by[1]!.s) return `${by[1]!.i} was taken for ${by[1]!.j} more often`;
    return rare && top ? "that is the commonest mistake" : null;
  }
  const both = a.levels.filter((w) => one([w], title));
  return rare && both.length === 2 && by.some((q) => both.includes(q.i) && both.includes(q.j)) ? "that is the commonest mistake" : null;
}

/* ---------------- the way through ---------------- */

/** "Sleep explains none of the link", over a picture whose way through sleep is clear of nothing. */
function carried(g: Checked, title: string): string | null {
  const C = cols(g),
    role = C.find((c) => c.name === "role"),
    v = (n: string) => C.find((c) => c.name === n)?.v,
    via = C.find((c) => c.name === "via");
  if (g.recipe.form !== "path" || !role?.levels || !role.v || !via?.levels || via.levels.length !== 1) return null;
  const i = role.v.findIndex((k) => k !== null && role.levels![k] === "through"),
    t = role.v.findIndex((k) => k !== null && role.levels![k] === "total"),
    [lo, hi, est] = [v("low")?.[i], v("high")?.[i], v("est")];
  if (i < 0 || !namesIn(via.levels, title).length) return null;
  const said = /\b(?:explain(?:s|ed)?|carr(?:y|ies|ied)|account(?:s|ed)? for)\s+(none|nothing|little|hardly any|most|nearly all|all)\b/i
    .exec(title)?.[1]
    ?.toLowerCase();
  if (!said) return null;
  const clear = typeof lo === "number" && typeof hi === "number" && lo * hi > 0,
    share = t >= 0 && est?.[t] ? est[i]! / est[t]! : null;
  if (/none|nothing/.test(said)) return clear ? "its range leaves nothing out" : null;
  if (share === null) return null;
  return /little|hardly/.test(said)
    ? clear && share > 0.5
      ? `it carries ${Math.round(share * 100)}% of it`
      : null
    : share < 0.5
      ? `it carries ${Math.round(share * 100)}% of it`
      : null;
}
/** "Depth held steady" over lines that all went one way by a tenth of where they began, and "yield kept rising" over lines that all turned back before the end. */
const STEADY = /\b(?:held|stayed|remained|kept)(?: (?:almost|fairly|pretty|very|quite))? (?:steady|level|flat|constant|unchanged|the same)\b/i,
  KEEPS = /\bkept (?:on )?(?:(rising|climbing|growing|increasing|improving)|(?:falling|dropping|declining|shrinking))\b/i;
function steady(g: Checked, title: string): string | null {
  if (!["time", "curve"].includes(g.recipe.form) || TURNS.test(title)) return null;
  const m = STEADY.exec(title) ?? KEEPS.exec(title);
  if (!m || /\b(?:after|before|from|since|until|once|when|between|by|for|above|below|under|within|at)\b|[,;:]/i.test(title)) return null;
  // What held or kept on has to be the thing that is drawn.
  const head = LAST(title.slice(0, m.index)),
    words = (low(measureOf(g)).match(/\p{L}{4,}/gu) ?? []).map((w) => w.replace(/s$/, "")),
    L = lines(g);
  if (!head || !words.includes(head) || /\b(?:loss|decline|drop|fall|change|difference)\b/.test(low(measureOf(g)))) return null;
  if (!L.length || L.some((l) => l.x.length < 4)) return null;
  if (STEADY.test(title)) {
    const ways = L.map((l) => {
      const a = l.y[0]!,
        d = l.y.at(-1)! - a,
        k = lean(ranked(l.x), ranked(l.y));
      return Math.abs(k) > 0.8 && Math.abs(d) >= Math.abs(a) * 0.1 ? Math.sign(d) : 0;
    });
    return ways[0] && ways.every((w) => w === ways[0]) ? `every line went ${ways[0] > 0 ? "up" : "down"}, by a tenth or more` : null;
  }
  const way = m[1] ? 1 : -1;
  return L.every((l) => {
    const y = l.y.map((v) => v * way),
      top = Math.max(...y);
    return y.lastIndexOf(top) < y.length - 1 && top - y.at(-1)! > (top - Math.min(...y)) * 0.1;
  })
    ? "every line turned back before the end"
    : null;
}
/** Forms that know every way a title can say their opposite. They are asked here too, so that a title put in later is held to the same. */
const KNOW = ["skyline", "funnel", "spots", "round", "stars", "vowels"];
function theirs(g: Checked, title: string): string | null {
  if (!KNOW.includes(g.recipe.form) || !g.data) return null;
  return (
    formOf(g.recipe.form)!
      .means(new Graph({ ...g.recipe, origin: "ai" }, g.data), { title })
      .find((q) => q.rule === "M11")?.what ?? null
  );
}
/** Strips along one line: which peaked first, which place had more, whether the level was reached, and which way each went. */
const tracked = (g: Checked, title: string): string | null =>
  g.recipe.form === "tracks" && g.data ? tracksAgainst(new Graph(g.recipe, g.data), title) : null;
/** The pictures of `family` hold their own runs, places and fits, so each says itself what of a title it can't bear out. */
function kin(g: Checked, title: string): string | null {
  if (g.recipe.form !== "family" || !g.data) return null;
  const f = formOf("family")?.means(new Graph(g.recipe, g.data), { title } as Parameters<NonNullable<ReturnType<typeof formOf>>["means"]>[1]) ?? [];
  return f.find((q) => q.rule === "M11")?.what ?? null;
}
export function gainsaid(g: Checked, title: string): string | null {
  for (const f of [theirs, moved, steady, apart, few, through, mistaken, carried, tracked, kin]) {
    const why = f(g, title);
    if (why) return why;
  }
  return null;
}
