import { near, type Say } from "./shared";
import type { Family } from "./model";

/** Which shapes a write-up says it fitted, and whether a number worked out from a fit is one the write-up gives in the words such a number goes by. */
export const FITTED =
  /\bfit(?:s|ted|ting)?\b|\bregress\w+|\btrend ?lines?\b|\bline of best\b|\bbest[- ]fit\b|\bslopes?\b|\bgradients?\b|\bcurves?\b|\bcalculated\b|\bleast squares\b/i;
const NAMED: [Family, RegExp][] = [
  ["filt", /\bcut-?off\b|\bnatural frequency\b|(?:-|\u2212|\u2013)\s?3\s?dB\b|\bBode\b/i],
  ["arr", /\bArrhenius\b|\bactivation energy\b/i],
  ["sat", /\bMichaelis\b|\bVmax\b|\bLangmuir\b|\bMonod\b|\bhyperbol\w+|\bLineweaver\b|\bType II\b|\bhalf[- ]saturation\b/i],
  [
    "sig",
    /\blogistic (?:growth|curve|fit|function|model)\b|\bsigmoid\w*|\bS-shaped\b|\bdose[- ]response\b|\b[EILG][CD]_?50\b|\bfour[- ]parameter\b|\bprobit\b|\bpsychometric\b/i,
  ],
  [
    "exp",
    /\bexponential\w*|\bhalf[- ](?:li(?:fe|ves)|value|thickness|distance|depth)\b|\bdecay (?:constant|rate)\b|\battenuation coefficient\b|\bfirst[- ]order\b|\bdoubling time\b|\bln\s?\(|\bsemi-?log\b/i,
  ],
  ["rise", /\btime constant\b|\bcharging\b/i],
  ["quad", /\bquadratic\w*|\bparabol\w+|\bsecond[- ](?:order|degree) polynomial\b|\bturning point\b/i],
  ["power", /\bpower[- ]law\b|\bpower (?:curve|function|relationship)\b|\bexponent\b|\blog[- ]log\b|\ballometr\w+/i],
  ["log", /\blogarithmic\b|\blog(?:arithm)? of\b|\blog[- ]?linear\b/i],
  [
    "straight",
    /\bregress\w+|\btrend ?lines?\b|\b(?:line of )?best[- ]fit\b|\bline of best\b|\bslopes?\b|\bgradients?\b|\bfitted (?:straight )?lines?\b|\bstraight[- ]line fit\b|\blinear fit\b|\bfit(?:s|ted|ting)?\b[^.;]{0,24}\b(?:straight|linear) (?:line|model|relationship)s?\b/i,
  ],
];
export const spokenOf = (text: string): Family[] =>
  FITTED.test(text) ? NAMED.filter(([f, re]) => re.test(text) || (f === "sat" && /\bK_?m\b/.test(text))).map(([f]) => f) : [];

/** How many of a number's figures say something: "0.112" has three, "136" three, "200" one. */
export const figures = (text: string): number => {
  const d = (/\d[\d,]*(?:\.\d+)?|\.\d+/.exec(text)?.[0] ?? "").replace(/,/g, ""),
    s = d.replace(".", "").replace(/^0+/, "");
  return d.includes(".") ? s.length : s.replace(/0+$/, "").length;
};
/** The place a number was rounded to: 2,630 stands for anything from 2,625 to 2,635. */
const PLACE = new WeakMap<Say, number>(),
  rounds = (w: Say): number => {
    let p = PLACE.get(w);
    if (p === undefined) PLACE.set(w, (p = placeOf(w)));
    return p;
  };
const placeOf = (w: Say): number => (w.dp > 0 || w.bare !== undefined ? w.dp : -(/0+$/.exec(String(Math.round(Math.abs(w.v))))?.[0].length ?? 0));
/** The sentence that gives `v` in the words `re`, looked for just before the number and just after it. */
export function heard(
  says: readonly Say[],
  v: number,
  re: RegExp,
  o: {
    after?: number;
    before?: number;
    dp?: number;
    least?: number;
    not?: RegExp;
    /** How far the number can be out because the readings themselves were printed rounded. */ slack?: number;
  } = {},
): Say | undefined {
  if (!Number.isFinite(v)) return undefined;
  return says
    .filter(
      (w) =>
        (near(v, { v: w.bare ?? w.v, dp: rounds(w) }) ||
          (!!o.slack && Math.abs(Math.abs(v) - Math.abs(w.bare ?? w.v)) <= 0.5 * 10 ** -w.dp + o.slack)) &&
        figures(w.text) >= (o.least ?? 1) &&
        w.dp >= (o.dp ?? 0) &&
        /\d/.test(w.text) &&
        (re.test(w.s.slice(Math.max(0, w.at - (o.before ?? 80)), w.at)) ||
          (!re.source.endsWith("$") && re.test(w.s.slice(Math.max(0, w.at - (o.before ?? 80)), w.end + (o.after ?? 30))))) &&
        !(o.not && o.not.test(w.s.slice(Math.max(0, w.at - 24), w.at))),
    )
    .sort((a, b) => figures(b.text) - figures(a.text))[0];
}
const STEPS = new WeakMap<object, { w: Say; typed: number; unit: string }[]>();
/** Every number that stands beside a "for each 10 points", with how many and of what. */
function stepsOf(says: readonly Say[]): { w: Say; typed: number; unit: string }[] {
  const had = STEPS.get(says);
  if (had) return had;
  const out: { w: Say; typed: number; unit: string }[] = [];
  for (const w of says) {
    if (!/\d/.test(w.text) || w.v === 1 || w.v === 0) continue;
    for (const q of w.s.matchAll(
      /\b(?:for )?(?:each|every|per|an|a)\s+(?:extra |additional |further |more |added )?((?:\d[\d,]*(?:\.\d+)?|ten|hundred|thousand)\s?)?([A-Za-z\u00a3%\u00b0\u00b5]+)/gi,
    )) {
      const typed = q[1]?.trim().toLowerCase(),
        n = typed ? ({ ten: 10, hundred: 100, thousand: 1000 }[typed] ?? Number(typed.replace(/,/g, ""))) : 1;
      if (
        (/^(?:an?)\b/i.test(q[0]) && !typed && !/^(?:hour|day|week|year|km|kg|minute|degree|metre)$/i.test(q[2]!)) ||
        (q.index <= w.at && q.index + q[0].length >= w.end) ||
        Math.abs(q.index - w.at) > 90
      )
        continue;
      out.push({ w, typed: n, unit: q[2]! });
    }
  }
  STEPS.set(says, out);
  return out;
}
const LARGER: Record<string, [RegExp, number]> = {
  min: [/^hours?$/i, 60],
  s: [/^min(?:ute)?s?$/i, 60],
  h: [/^days?$/i, 24],
  days: [/^weeks?$/i, 7],
  g: [/^kg$|^kilos?$/i, 1000],
  m: [/^km$|^kilomet\w+$/i, 1000],
  cm: [/^met(?:re|er)s?$/i, 100],
};
const CLOCK = /^(?:seconds?|minutes?|hours?|days?|weeks?)$/i,
  OWN: Record<string, RegExp> = { s: /^seconds?$/i, min: /^minutes?$/i, h: /^hours?$/i, days: /^days?$/i };
/** A slope as people say it, "about 2.5 points lower for every extra 10 points": how much for how many. */
export function perSo(says: readonly Say[], b: number, unitX?: string): { w: Say; n: number; word: string }[] {
  const out: { w: Say; n: number; word: string }[] = [],
    big = LARGER[unitX ?? ""];
  for (const { w, typed, unit } of stepsOf(says)) {
    const k = big?.[0].test(unit) ? big[1] : 1;
    if (k === 1 && CLOCK.test(unit) && unitX && !(OWN[unitX] ?? /^$/).test(unit)) continue;
    const n = typed * k;
    if (n > 0 && near(b * n, { v: w.bare ?? w.v, dp: w.dp })) out.push({ w, n, word: unit });
  }
  for (const w of says) {
    if (
      w.v !== 0 &&
      near(b, { v: w.bare ?? w.v, dp: w.dp }) &&
      /\b(?:slope|gradient|coefficient|\bb\b)\b[^.;]{0,40}$/i.test(w.s.slice(0, w.at)) &&
      !out.some((q) => q.w === w)
    )
      out.push({ w, n: 1, word: "" });
  }
  // The larger step makes the plainer number: 3 points an hour before 0.05 a minute.
  return out.sort((a, c) => (Math.abs(c.w.v) >= 1 ? 1 : 0) - (Math.abs(a.w.v) >= 1 ? 1 : 0) || figures(c.w.text) - figures(a.w.text) || c.n - a.n);
}
