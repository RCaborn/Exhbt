import { unitsAgree } from "@/lib/graphs/forms/kit";
import { measured } from "@/lib/graphs/measure";
import { fitLine, type Line as Fit, rankLink } from "@/lib/graphs/num";
import { type Written, written } from "@/lib/graphs/written";
import type { Graph } from "../scene";
import { number } from "../text";
import { isLog, marksOf, shapeOf, unitOf } from "./marks";

/**
 * What a title says of how two things go together: "10 cm more jump, about 0.10 s quicker", "(r = 0.26)". Code works it out from the very dots on the picture, and only
 * then is it printed on them, with its own sign. What the dots don't bear out stays a number of the write-up's.
 */
export type LinkSaid = {
  /** For the fact: "r:up", "rank:down", "r2", or how many more along the bottom the change is for, "10:down". */ key: string;
  value: number;
  dp: number;
  unit?: string;
  /** The number as the title has it, and what it is. */ big: string;
  text: string;
  says: string;
};
export type Link = { fit: Fit; rank: number };
export function linkOf(g: Graph): Link | null {
  if (shapeOf(g) !== "cloud" || isLog(g) || isLog(g, true)) return null;
  const all = marksOf(g).filter((m) => m.v !== null && m.at !== null),
    X = all.map((m) => m.at!),
    Y = all.map((m) => m.v!),
    fit = fitLine(X, Y);
  return fit ? { fit, rank: rankLink(X, Y) } : null;
}

const way = (v: number): string => (v < 0 ? ":down" : ":up");
/** A number a title is tied to already, worked out from the dots as they stand now. Null once they go the other way, or no way at all: the title isn't true any more. */
export function linkNow(g: Graph, key: string, dp: number): number | null {
  const link = linkOf(g),
    [, kind, dir] = /^([^:]+)(?::(up|down))?$/.exec(key) ?? [];
  if (!link || !kind) return null;
  const { fit, rank } = link,
    v = kind === "r" ? fit.r : kind === "rank" ? rank : kind === "r2" ? fit.r ** 2 : kind === "r2%" ? 100 * fit.r ** 2 : Number(kind) * fit.slope;
  return !Number.isFinite(v) || (dir && way(v) !== `:${dir}`) || Number(v.toFixed(dp)) === 0 ? null : Math.abs(v);
}

const CORRELATED = /(?:\b(?:correlat\w+|spearman\S*|pearson\S*|rho|r|link\w*)|\u03c1)\s*(?:\(\w\)\s*)?(?:of|was|is|=|at)?\s*\(?[-\u2212]?$/i,
  EXPLAINED = /\b(?:explain\w*|account\w*|varia(?:tion|nce)|r\s?(?:\u00b2|2|squared))\b/i,
  /** "Each point of growth", "per extra hour": the change is for one more. */ ONE = /\b(?:each|every|per)\b(?!\s+(?:cent|one of)\b)/i,
  /** "Growth goes with unemployment falling 0.28 points more" says so too, where the number is the slope to two figures at least. */ WITH =
    /\b(?:goes?|went|going|comes?|came) with\b|\b(?:slope|gradient)\b/i;
const near = (a: number, w: Written): boolean => Math.abs(Math.abs(a) - Math.abs(w.v)) <= 0.5 * 10 ** -w.dp + 1e-9;

/** The numbers of a title that say how the dots go together, each borne out by the dots themselves. */
export function linksSaid(g: Graph, title: string): LinkSaid[] {
  const link = /\d/.test(title) ? linkOf(g) : null;
  if (!link) return [];
  const { fit, rank } = link,
    W = written(title),
    out: LinkSaid[] = [],
    up = unitOf(g),
    foot = measured(g.name("at")).unit,
    along = g.name("at").toLowerCase(),
    add = (q: LinkSaid): void => {
      if (!out.some((o) => o.key === q.key)) out.push(q);
    };
  for (const w of W) {
    const before = title.slice(0, w.at),
      sure = CORRELATED.test(before);
    if (
      !w.unit &&
      Math.abs(w.v) <= 1 &&
      (w.dp >= 2 || (sure && w.dp > 0)) &&
      !/^\s?(?:%|\p{L})/u.test(title.slice(w.end).replace(/^\s+(?:for|in|between|across|over|and|of|,)\b.*/i, ""))
    ) {
      const signed = (v: number) => `${v < 0 ? "\u2212" : ""}${number(Math.abs(v), w.dp)}`;
      if (near(fit.r, w))
        add({
          key: `r${way(fit.r)}`,
          value: Math.abs(fit.r),
          dp: w.dp,
          big: signed(fit.r),
          text: "correlation (r)",
          says: "correlation r link related weakly strongly closely together",
        });
      else if (near(rank, w))
        add({
          key: `rank${way(rank)}`,
          value: Math.abs(rank),
          dp: w.dp,
          big: signed(rank),
          text: "correlation by rank",
          says: "correlation rank rho Spearman link weakly strongly closely together",
        });
      else if (EXPLAINED.test(title) && near(fit.r ** 2, w))
        add({
          key: "r2",
          value: fit.r ** 2,
          dp: w.dp,
          big: number(fit.r ** 2, w.dp),
          text: "R\u00b2 of the line",
          says: "explains explained variation variance R squared",
        });
      continue;
    }
    if (w.unit === "%" && EXPLAINED.test(title) && near(100 * fit.r ** 2, w))
      add({
        key: "r2%",
        value: 100 * fit.r ** 2,
        dp: w.dp,
        unit: "%",
        big: `${number(100 * fit.r ** 2, w.dp)}%`,
        text: "of the variation, by the line",
        says: "explains explained accounts variation variance",
      });
  }
  // How much higher or lower for so many more along the bottom: only where the line itself is drawn.
  if (!g.r.set?.fit || out.length) return out;
  const percent = (u?: string): boolean => u === "%",
    counts = (w: Written): string | null => {
      const next = /^[\s\u00a0-]?(\p{L}+)/u.exec(title.slice(w.end))?.[1] ?? "";
      if (w.unit && foot && unitsAgree(w.unit, foot)) return title.slice(w.at, w.end);
      if (percent(foot) && /^points?$/i.test(next)) return w.v === 1 ? "point" : `${title.slice(w.at, w.end)} points`;
      // "10 years older" where the scale is an age in years.
      return !w.unit && next.length > 2 && along.includes(next.toLowerCase().replace(/s$/, "")) ? `${title.slice(w.at, w.end)} ${next}` : null;
    },
    steps: { n: number; said: string; w?: Written }[] = [
      ...W.flatMap((w) => {
        const said = w.v > 0 ? counts(w) : null;
        return said ? [{ n: w.v, said, w }] : [];
      }),
      ...(ONE.test(title) || WITH.test(title) ? [{ n: 1, said: percent(foot) ? "point" : (foot ?? "one") }] : []),
    ];
  for (const s of steps)
    for (const w of W) {
      if (w === s.w || w.v <= 0 || (w.unit && !(up && unitsAgree(w.unit, up)))) continue;
      const v = fit.slope * s.n;
      // One figure alone fits too much: "2 more" of a slope of 1.6.
      if (!s.w && !ONE.test(title) && w.text.replace(/\D/g, "").replace(/^0+/, "").length < 2) continue;
      if (!near(v, w) || (w.dp === 0 && Math.abs(w.v) < 10 && Math.abs(Math.abs(v) - w.v) > 0.1 * w.v)) continue;
      const points = /^\s*(?:percentage\s+)?points?\b/i.test(title.slice(w.end)) || percent(w.unit),
        size = number(Math.abs(v), w.dp),
        typed = title.slice(w.at, w.end);
      add({
        key: `${s.n}${way(v)}`,
        value: Math.abs(v),
        dp: w.dp,
        ...(w.unit ? { unit: w.unit } : {}),
        big: points ? `${size} points` : typed.replace(/\d[\d.,]*/, size),
        text: `${v < 0 ? "lower" : "higher"} for every ${s.said} more`,
        says: `every ${s.said} more ${v < 0 ? "less lower quicker faster fewer smaller down" : "more higher slower greater larger up"} ${g.name("v").toLowerCase()}`,
      });
    }
  return out;
}
