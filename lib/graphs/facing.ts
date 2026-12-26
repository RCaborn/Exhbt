import { squash } from "./num";
import type { Copied } from "./plan";

/**
 * What a title compares stands side by side. "Moss beat bark in the greenhouse, not outdoors" compares moss with bark, so those two are the pair and the two places
 * are the groups. Drawn the other way round, a reader has to jump between the groups for every one of its claims.
 */
/** What sets the first named thing against the second. */
const AGAINST =
    /\b(?:beats?|beaten|outdid|outperformed|outscored|outlasted|overtook|than|over|ahead of|behind|above|below|versus|vs|against|matched|led|lost to|instead of|rather than)\b/i,
  /** What makes two joined names a comparison. */ APART = /\b(?:differ\w*|same|alike|equal\w*|apart|between|gap|matched|level|neck and neck)\b/i,
  /** Words that a set of names shares and that name no factor. */ BARE =
    /^(?:the|a|an|of|in|on|at|with|without|no|not|and|or|to|for|after|before|by|per|all|group|class|year|day|week|set|test|one|two|three)$/;
/** One of two occasions, for the same things. */
const OCCASION =
  /\b(?:before|after|pre|post|first|second|start|end|begin\w*|baseline|follow-?up|weeks?|months?|years?|days?|minutes?|hours?|morning|evening|spring|summer|autumn|winter|now|then|earlier|later|re-?audit|re-?test)\b|\d|\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/i;
const low = (s: string) =>
    squash(s)
      .toLowerCase()
      .replace(/\s*\([^)]*\)\s*$/, ""),
  esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
  at = (t: string, n: string) => new RegExp(`(?<![\\p{L}\\d])${esc(n)}(?![\\p{L}\\d])`, "iu").exec(t)?.index ?? -1;
/** Where a title compares the values of a factor with each other, or names the factor itself, and how surely: two names with a comparing word between them, or the words that all its names share. */
function facedAt(title: string, names: readonly string[]): { by: "names" | "factor"; at: number } | null {
  const N = names.map(low),
    /* "White roofs beat black ones" names both, by the words that only one of them has. */ OWN = N.map((n, i) =>
      n.split(/[^\p{L}\d]+/u).filter((w) => w.length > 2 && !BARE.test(w) && !N.some((o, j) => j !== i && o.split(/[^\p{L}\d]+/u).includes(w))),
    ),
    P = N.map((n, i) => {
      const own = OWN[i]!,
        whole = at(title, n);
      return whole >= 0 || own.length !== 1 ? { n, at: whole } : { n: own[0]!, at: at(title, own[0]!) };
    }).sort((a, b) => a.at - b.at);
  if (
    P.every((p) => p.at >= 0) &&
    // "Rye and oats sold out" is one thing said of both. "Rye and oats sold alike" sets one against the other.
    (AGAINST.test(title.slice(P[0]!.at + P[0]!.n.length, P[1]!.at)) ||
      (/\b(?:and|or)\b/i.test(title.slice(P[0]!.at + P[0]!.n.length, P[1]!.at)) && APART.test(title))) &&
    !/[,;]/.test(title.slice(P[0]!.at + P[0]!.n.length, P[1]!.at))
  )
    return { by: "names", at: P[0]!.at };
  const words = N.map((n) => n.split(/[^\p{L}\d]+/u).filter((w) => w.length > 2 && !BARE.test(w))),
    all = words[0]!.filter((w) => words.every((l) => l.includes(w))),
    first = Math.min(...all.map((w) => at(title, w)).map((i) => (i < 0 ? Infinity : i)));
  return all.length && Number.isFinite(first) ? { by: "factor", at: first } : null;
}
/** A turned picture's rows, and the same numbers as they were copied: a title is read against those, or "watering made no difference" would be taken for a row called Watered. */
const BEFORE = new WeakMap<object, Copied>();
export const asCopied = (p: Copied): Copied => {
  const o = BEFORE.get(p.rows);
  return o ? { ...o, title: p.title } : p;
};
/** Two factors of two values each, turned so that the pair the title compares is the one that stands together. As it was where the title doesn't say. */
export function faced(p: Copied): Copied {
  if (
    !["sides", "pairs"].includes(p.kind) ||
    p.rows.length !== 2 ||
    p.across.length !== 2 ||
    p.rows.some((r) => r.cells.length !== 2 || r.cells.some((c) => !c))
  )
    return p;
  const rows = facedAt(
      p.title,
      p.rows.map((r) => r.name),
    ),
    cols = facedAt(
      p.title,
      p.across.map((x) => x.name),
    );
  // A change in each of two groups is drawn as one: the title that says who changed more is about the change.
  if (
    !rows ||
    (p.kind === "pairs" &&
      p.across.some((x) => OCCASION.test(x.name)) &&
      (rows.by !== "names" ||
        /\b(?:rose|fell|grew|gained|lost|improved|dropped|changed?|increased?|decreased?|more|less) (?:\w+ ){0,3}than\b/i.test(p.title)))
  )
    return p;
  if (cols && (cols.by === rows.by ? cols.at < rows.at : cols.by === "names")) return p;
  const { average: _a, others: _o, limit, note: _n, skipped: _s, swap: _w, ...rest } = p,
    first = [...p.rows].sort((a, b) => at(p.title, low(a.name)) - at(p.title, low(b.name)));
  if (limit?.on === "across") return p;
  // The one the title puts first is the dark one, which is the second of a pair.
  const order = rows.by === "names" ? [first[1]!, first[0]!] : p.rows,
    turned = p.across.map((x, j) => ({ name: x.name, cells: order.map((r) => r.cells[j]!) }));
  BEFORE.set(turned, p);
  return {
    ...rest,
    kind: "sides",
    across: order.map((r) => ({ name: r.name })),
    rows: turned,
    rowIs: p.acrossName && !/\d/.test(p.acrossName) ? p.acrossName.toLowerCase() : "group",
    rowsAre: "groups",
    strong: [],
    ...(limit ? { limit } : {}),
  };
}
