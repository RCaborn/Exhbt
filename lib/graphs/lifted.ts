import type { Checked } from "@/components/graphs/draw";
import { CAUTION, doubtIn, onlyDoubt, saidAlready } from "@/components/graphs/draw/doubt";
import { fill } from "@/components/graphs/draw/text";
import { wordsOf } from "./alike";
import type { Drawn } from "./plan";
import type { Sentence } from "./text";
import { claimsGap } from "./sure";
import { chanceSaid, UNTESTED, unsureP, type About } from "./chance";

/**
 * A doubt stands in a line of its own under the title, with the number it rests on: "p = 0.31: a gap this size could be chance". Tacked on the end of a
 * title it can be read two ways ("barely moved, maybe by chance"), and it hides what was found. Everything before this keeps the doubt in the title, so that no
 * check loses sight of it; the last thing done to a finished graph is to move it down.
 */
const LUCK = "(?:chance|luck|a fluke|(?:a )?coincidence)",
  LEAN = "(?:just |only |still |down to |due to |from |by |all |a matter of )*";
const TAIL = new RegExp(
  `\\s*[,;(]?\\s*(?:\\b(?:but|though|although|yet|and|which)\\s+)?(?:\\b(?:maybe|perhaps|possibly|probably)\\s+${LEAN}${LUCK}|(?<=\\b(?:but|though|although|yet|which|and)\\s+)(?:(?:it|this|that|they|the (?:gap|difference|rise|fall|gain|drop|change|lead))\\s+)?(?:could|may|might)\\s+${LEAN}(?:be|have been)\\s+${LEAN}${LUCK})\\)?(?=\\s*(?:[.,;]|$))`,
  "gi",
);
/** The title without its closing doubt, or null where it has none or little would be left. */
export function bareTitle(title: string): string | null {
  const t = title
    .replace(TAIL, "")
    .replace(/\s+([,;.])/g, "$1")
    .replace(/[,;]\s*(?=[,;.]|$)/g, "")
    .trim();
  return t === title.trim() || t.split(/\s+/).length < 3 ? null : t;
}

const content = (s: string): string[] =>
  wordsOf(s)
    .filter((w) => !w.small && w.n === undefined && w.w.length > 3)
    .map((w) => w.w.slice(0, 5));
/** "0.4 seconds (95% CI -0.3 to 1.1)": a difference, its unit and the two ends of the range it could be. */
const RANGE =
    /(?:\d(?:\s?(%)|\s([a-z]{1,12}))?\s*)?[([]\s*(?:the )?(?:9\d ?% )?(?:CI|confidence interval|interval)[:,=]?\s*(?:was |is |from |of )?\[?([-\u2212+]?\d[\d.]*)\s*(?:to|,|;|\u2013)\s*([-\u2212+]?\d[\d.]*)\]?\s*[)\]]/gi,
  num = (s: string): number => Number(s.replace("\u2212", "-"));
const P_VALUE = /\bp(?:[ -]?values?)?\s*(?:[<>=\u2264\u2265]|was|of)\s*\.?\d/i;
/** 0.238 is read as 0.24. Under a tenth the third place is what says on which side of the usual line it falls. */
const said = (p: string): string => {
  const v = Number(p);
  return v >= 0.1 ? v.toFixed(2) : p.replace(/^\./, "0.");
};
/** What the write-up has for this very doubt: the p-value that settled nothing, or the range the gap could be with nothing inside it, from the sentence that shares most words with the title. Where several share as many, none is sure. */
export function chanceOf(about: string, sentences: Sentence[]): { p?: string; range?: string; untested?: boolean } {
  const l = sentences.filter((s) => s.under !== "table"),
    mine = new Set(content(about)),
    near = (k: number, back: number) =>
      new Set(
        content(
          l
            .slice(Math.max(0, k - back), k + 1)
            .map((s) => s.text)
            .join(" "),
        ).filter((w) => mine.has(w)),
      ).size;
  const one = (hits: { v: string; n: number }[]): string | undefined => {
    const top = Math.max(0, ...hits.map((h) => h.n)),
      best = [...new Set(hits.filter((h) => h.n === top).map((h) => h.v))];
    return top > 0 && best.length === 1 ? best[0] : undefined;
  };
  const /* As far back as the last sentence with a p-value of its own: that one's words are about that one. */ back = (k: number) =>
      k > 0 && !P_VALUE.test(l[k - 1]!.text) ? (k > 1 && !P_VALUE.test(l[k - 2]!.text) ? 2 : 1) : 0,
    p = one(l.flatMap((s, k) => unsureP(s.text).map((v) => ({ v: said(v), n: near(k, back(k)) }))));
  if (p) return { p };
  const range = one(
    l.flatMap((s, k) =>
      [...s.text.matchAll(RANGE)].flatMap((m) => {
        const lo = num(m[3]!),
          hi = num(m[4]!),
          unit = (m[1] ?? m[2]) && !/^(?:on|in|of|and|more|less|fewer|higher|lower|points? higher)$/i.test(m[1] ?? m[2]!) ? (m[1] ?? m[2]) : "";
        return lo < 0 && hi > 0
          ? [{ v: `${m[3]!.replace(/^-/, "\u2212")} to ${m[4]!.replace(/^\+/, "")}${unit === "%" ? "%" : unit ? ` ${unit}` : ""}`, n: near(k, 0) }]
          : [];
      }),
    ),
  );
  if (range) return { range };
  return l.some((s) => UNTESTED.test(s.text)) ? { untested: true } : {};
}
/** The clause in the line about the test that only says the gap could be chance, and that line without it. */
function clause(tested: string, title: string, about: About): { rest: string; own: string } {
  const parts = tested.split(/(?<=;)\s+|(?<=\.)\s+/),
    k = parts.findIndex((t) => {
      const s = t.replace(/[;.\s]+$/, "");
      return !/\d/.test(s) && chanceSaid(s, title, about) === "could" && s.split(/\s+/).length <= 9;
    });
  if (k < 0) return { rest: tested, own: "" };
  return {
    rest: parts
      .filter((_, i) => i !== k)
      .join(" ")
      .replace(/[;\s]+$/, "")
      .replace(/;(?= [A-Z][a-z]+ (?:[a-z]+ )*[a-z])/, "."),
    own: parts[k]!.replace(/[;.\s]+$/, ""),
  };
}
/** What the graph is of, to tell the title's own gap from another: "honey against beer could be chance" is no doubt about banana. */
function aboutOf(g: Checked): About {
  const r = g.recipe,
    y = r.y[0] ?? "",
    by = r.by ?? (r.small || r.form === "shares" ? r.x : undefined),
    rows = g.data?.cols.find((c) => c.name === by)?.levels ?? [];
  return {
    measure: [r.names.scale, ...r.y.map((n) => r.names[n] ?? n)].filter(Boolean).join("; "),
    unit: g.data?.cols.find((c) => c.name === y)?.unit,
    rowIs: r.names[by ?? ""] ?? r.names.row ?? "",
    rowsAre: r.names.rows ?? "",
    rows: rows.map((name) => ({ name })),
    strong: r.strongs ?? (r.strong ? [r.strong] : (r.lead ?? [])),
    kind: r.small === "pair" ? "pairs" : r.small === "run" || r.form === "time" ? "lines" : (r.small ?? r.form),
  };
}
export function lifted<T extends Checked>(g: T, sentences: Sentence[]): T {
  const r = g.recipe;
  if (r.chance) return g;
  const bare = bareTitle(r.title),
    title = fill(bare ?? r.title, r),
    scale = r.y.length === 1 ? [r.y[0], r.by, r.x].join(" ") : "",
    { rest, own } = r.tested && claimsGap(title) ? clause(r.tested, title, aboutOf(g)) : { rest: "", own: "" };
  if (!bare && !own && !(r.unclear && !saidAlready(title, "", scale) && !doubtIn(r.tested, title, scale))) return g;
  // A title that says there is nothing in it needs no doubt of code's own, but the student's words about the test are still theirs.
  const plain =
      !own || onlyDoubt(own, title, false, scale) || /\b(?:the|this|a) (?:gap|difference|change|result|effect) (?:could|may|might)\b/i.test(own),
    says = plain
      ? CAUTION
      : `${own.charAt(0).toUpperCase()}${own.slice(1)}${/* "The error bars overlap" tells most people nothing. */ /\b(?:chance|luck|fluke|coincidence|random\w*)\b/i.test(own) ? "" : `, so ${CAUTION.charAt(0).toLowerCase()}${CAUTION.slice(1)}`}`,
    { p, range, untested } = chanceOf(`${title} ${scale} ${Object.values(r.names).join(" ")} ${own}`, sentences),
    low = says.charAt(0).toLowerCase() + says.slice(1);
  // "Did not clearly change" has said it already, so without a number of its own the line would only say it again.
  const again = saidAlready(title, "", scale) && !bare,
    chance0 = p
      ? `p = ${p}: ${low}`
      : range
        ? `The gap could be anything from ${range}, so it may be chance`
        : untested
          ? again
            ? ""
            : `Nobody tested it, and ${low}`
          : again
            ? ""
            : says,
    { tested: _t, ...all } = r;
  return {
    ...g,
    recipe: {
      ...all,
      ...(bare ? { title: bare } : {}),
      ...(own ? (rest ? { tested: rest } : {}) : r.tested ? { tested: r.tested } : {}),
      ...(chance0 ? { chance: chance0 } : {}),
    },
  };
}
/** Both pictures, and what the person is asked, in the words that now stand over them. */
export function doubtsDown(d: Drawn, sentences: Sentence[]): Drawn {
  const was: string[] = [];
  for (const k of ["plain", "every"] as const) {
    const g = d[k];
    if (!g) continue;
    const now = lifted(g, sentences);
    if (now.recipe.title !== g.recipe.title) was.push(fill(g.recipe.title, g.recipe));
    d[k] = now;
  }
  if (was.length) {
    const down = (q: string) => was.reduce((s, t) => s.replace(t, bareTitle(t) ?? t), q);
    d.questions = d.questions.map(down);
    if (d.first) d.first = down(d.first);
  }
  return d;
}
