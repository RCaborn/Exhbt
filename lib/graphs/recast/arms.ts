import { number } from "../forms/kit";
import type { Reading } from "../recast";
import type { Material } from "../read-all";
import type { Col } from "../table";
import { at, overSays, own, printed, round, text, tokens } from "./shared";

/**
 * Trials written down arm by arm: how many people, their average and its spread, once for the treated and once for the others; or how many of how many. The
 * finding is the difference between the arms with the range it could be in, one row for each trial, and all of them together. That last row is worked out
 * only where it comes to the student's own, both ends of its range as well.
 */
const SD = /^(?:sd|s\.d\.|std|stdev|deviation)$/,
  MEAN = /^(?:mean|average|avg|m)$/,
  N = /^(?:n|number|total|patients|participants|randomi[sz]ed)$/,
  HIT = /^(?:events?|cases|deaths?|died|relapse[sd]?|responders?|r|falls|infections?|successes)$/,
  CONTROL = /\b(?:control|controls|placebo|usual|standard|sham|none|no|untreated|comparison|comparator|pbo|ctrl|waitlist)\b/;
type Arm = { word: string; n: Col; mean?: Col; sd?: Col; hit?: Col };
function pair(cols: readonly Col[]): [Arm, Arm] | null {
  const T = cols.map((c) => ({ c, w: tokens(c.name).map((q) => q.replace(/[^a-z\d.]/g, "")) })),
    of = (re: RegExp, not?: RegExp) => T.filter((q) => q.w.some((w) => re.test(w)) && !(not && q.w.some((w) => not.test(w)))),
    sds = of(SD),
    hits = of(HIT, SD),
    lead = sds.length === 2 ? sds : sds.length ? [] : hits;
  if (lead.length !== 2) return null;
  const re = sds.length ? SD : HIT,
    shared = (a: string[], b: string[]) => a.filter((w) => !b.includes(w) && !re.test(w)),
    words = [shared(lead[0]!.w, lead[1]!.w), shared(lead[1]!.w, lead[0]!.w)];
  if (words.some((w) => !w.length)) return null;
  const arm = (k: 0 | 1): Arm | null => {
      const w = words[k]!,
        mine = (q: { w: string[] }) => w.every((x) => q.w.includes(x)),
        n = of(N, sds.length ? SD : HIT).filter(mine),
        mean = T.filter((q) => mine(q) && !q.w.some((x) => SD.test(x) || N.test(x)) && q.w.some((x) => MEAN.test(x) || x === "change"));
      if (n.length !== 1 || (sds.length && mean.length !== 1)) return null;
      return { word: w.join(" "), n: n[0]!.c, ...(sds.length ? { mean: mean[0]!.c, sd: lead[k]!.c } : { hit: lead[k]!.c }) };
    },
    a = arm(0),
    b = arm(1);
  if (!a || !b) return null;
  return CONTROL.test(a.word) && !CONTROL.test(b.word) ? [b, a] : [a, b];
}
type Est = { v: number; se: number };
const pool = (E: readonly Est[], random: boolean): Est => {
  const w = E.map((e) => 1 / e.se ** 2),
    W = w.reduce((a, b) => a + b, 0),
    mid = E.reduce((a, e, i) => a + w[i]! * e.v, 0) / W;
  if (!random) return { v: mid, se: Math.sqrt(1 / W) };
  const Q = E.reduce((a, e, i) => a + w[i]! * (e.v - mid) ** 2, 0),
    t2 = Math.max(0, (Q - (E.length - 1)) / (W - w.reduce((a, b) => a + b * b, 0) / W)),
    u = E.map((e) => 1 / (e.se ** 2 + t2)),
    U = u.reduce((a, b) => a + b, 0);
  return { v: E.reduce((a, e, i) => a + u[i]! * e.v, 0) / U, se: Math.sqrt(1 / U) };
};
const ratioSaid = (m: Material): "odds" | "risk" => (/\bodds ratios?\b|\bORs?\b/.test(text(m)) ? "odds" : "risk");

export const arms: Reading = (m) =>
  own(m).flatMap((t) => {
    const cols = t.cols.filter((c) => !c.made && !!c.num),
      P = pair(cols),
      name = t.cols.find((c) => !c.made && (c.type === "label" || c.type === "group") && new Set(c.raw).size === c.raw.length);
    if (
      !P ||
      !name ||
      t.n < 3 ||
      t.n > 60 ||
      !/\b(?:pool\w*|meta[- ]?analys\w*|forest|confidence|CI|mean difference|trials?|studies|risk ratio|odds ratio)\b/i.test(text(m))
    )
      return [];
    const [a, b] = P,
      kind = a.sd ? "diff" : ratioSaid(m),
      rows = Array.from({ length: t.n }, (_, i) => i).flatMap((i) => {
        const na = at(t, a.n, i),
          nb = at(t, b.n, i);
        if (!na || !nb) return [];
        if (kind === "diff") {
          const [x, y, s, u] = [at(t, a.mean!, i), at(t, b.mean!, i), at(t, a.sd!, i), at(t, b.sd!, i)];
          return x === null || y === null || !s || !u ? [] : [{ i, n: na + nb, v: x - y, se: Math.sqrt(s ** 2 / na + u ** 2 / nb) }];
        }
        const ea = at(t, a.hit!, i),
          eb = at(t, b.hit!, i);
        if (ea === null || eb === null || ea > na || eb > nb || (!ea && !eb)) return [];
        const z = !ea || !eb || ea === na || eb === nb ? 0.5 : 0,
          A = ea + z,
          B = eb + z,
          NA = na + 2 * z,
          NB = nb + 2 * z;
        return [
          {
            i,
            n: na + nb,
            ...(kind === "odds"
              ? { v: Math.log(A / (NA - A) / (B / (NB - B))), se: Math.sqrt(1 / A + 1 / (NA - A) + 1 / B + 1 / (NB - B)) }
              : { v: Math.log(A / NA / (B / NB)), se: Math.sqrt(1 / A - 1 / NA + 1 / B - 1 / NB) }),
          },
        ];
      });
    if (rows.length < 3) return [];
    const out = kind === "diff" ? (v: number) => v : Math.exp,
      dp = kind === "diff" ? Math.min(3, Math.max(a.mean!.dp, b.mean!.dp)) : 2,
      ends = (e: Est) => [out(e.v), out(e.v - 1.96 * e.se), out(e.v + 1.96 * e.se)].map((v) => round(v, dp + 1)),
      all = [true, false].map((r) => pool(rows, r)).find((e) => ends(e).every((v) => printed(m, v)));
    const unit = kind === "diff" ? (a.mean!.unit ?? overSays(t).unit) : undefined,
      est = kind === "diff" ? `Difference${unit ? ` (${unit})` : ""}` : `${kind === "odds" ? "Odds" : "Risk"} ratio`,
      total = rows.reduce((n, r) => n + r.n, 0),
      what = `${a.word} against ${b.word}`;
    return [
      {
        from: t,
        head: [name.name, est, "95% CI lower", "95% CI upper", "n"],
        rows: [...rows.map((r) => [name.raw[r.i]!, ...ends(r), r.n]), ...(all ? [["Overall", ...ends(all), total]] : [])],
        ask: ["ranges"],
        notes: [
          `${kind === "diff" ? "The difference" : `The ${kind} ratio`} is worked out from each row's two groups, ${what}, with the range it could be in, 95% sure.`,
          ...(all ? [`All ${rows.length} together come to ${number(out(all.v), dp)}, as in the write-up.`] : []),
        ],
      },
    ];
  });
