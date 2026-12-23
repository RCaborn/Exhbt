import { captionUnit, unitWords } from "./units";
import { single } from "./reader";
import { squash } from "./num";
import type { Sentence, Said } from "./text";
import type { Col, Table } from "./table";

/** A name that tells a stranger nothing: "P", "x1", "Value". */
const BARE = /^(?:[A-Za-z]{1,2}\d{0,2}|values?|results?|readings?|numbers?|amounts?|figures?|measurements?|data|totals?|y|x)$/i,
  KNOWN = /^(?:pH|CO|IQ|UV|O2|N2|pm)$/;
const up = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/**
 * What a scale is called when the column's own heading doesn't say: the words over the table, or the sentence
 * that says what the letter stands for. "P" under "Seeds that sprouted by soil, %", with "P and Q are the two
 * trays" further down, is "Seeds that sprouted, tray P".
 */
export function fuller(name: string, t: Table, said: Sentence[], most: number, c?: Col): string {
  const n = squash(name.replace(/,\s*[^,]{1,8}$/, ""));
  if (!BARE.test(n) || KNOWN.test(n)) return name;
  const over = captionUnit(t.caption).name,
    what = over && over.split(" ").length <= 6 && !BARE.test(over) ? over : "",
    letter = (/^[A-Za-z]{1,2}\d{0,2}$/.test(n) && !/^(?:x|y)$/i.test(n)) || /^[A-Z]$/.test(n),
    stands = letter ? standsFor(n, said) : "";
  const inUnits = letter && !c?.unit && stands.includes(" ") ? unitOf(n, said) : undefined,
    tries = [
      stands.includes(" ") ? `${up(stands)}${inUnits ? `, ${inUnits}` : ""}` : "",
      what && letter && (stands || t.cols.filter((q) => q.num && q.type === "number" && BARE.test(squash(q.name.replace(/\(.*\)/g, "")))).length > 1)
        ? `${up(what)}, ${stands ? `${stands} ` : ""}${n}`
        : what
          ? up(what)
          : "",
      stands ? `${up(stands)} ${n}` : "",
      what ? up(what) : "",
    ];
  return tries.find((q) => q && q.length <= most) ?? name;
}
/** "A is the force needed to drag it, in newtons." */
const unitOf = (n: string, said: Sentence[]): string | undefined => {
  for (const s of said) {
    const q = new RegExp(`(?:^|[^\\w])${n} (?:is|was|means?|stands? for|=) [^.;]*?\\b(?:in ([a-z]+)|\\(([^()]{1,10})\\))[^a-z]*$`).exec(
        s.text.replace(/[.;]\s*$/, ""),
      ),
      u = q && unitWords(`in ${q[1] ?? q[2]}`);
    if (u) return u;
  }
  return undefined;
};
/** "P and Q are the two trays" is "tray", and "P is the number of seeds that sprouted" is all of it after "the". */
function standsFor(n: string, said: Sentence[]): string {
  for (const s of said) {
    if (s.under === "table") continue;
    const q = new RegExp(
      `(?:^|[^\\w])((?:[A-Z]\\w?(?:,| and|, and|,? or)? )*)${n}((?:(?:,| and|, and|,? or) [A-Z]\\w?)*)(?:,)? (?:is|are|was|were|means?|stands? for|=) (?:the |a |an |our |my )?((?:[a-z][a-z'-]*)(?: [a-z][a-z'-]*){0,7})`,
    ).exec(s.text);
    if (!q) continue;
    const many = !!(q[1]!.trim() || q[2]!.trim()),
      words = q[3]!.split(" ");
    if (many) {
      while (words.length && /^(?:two|three|four|five|six|seven|eight|nine|ten|different|same|names?|of|the|our|my|kinds?|types?)$/.test(words[0]!))
        words.shift();
      const w = words[0] ? single(words[0]) || words[0] : "";
      return /^[a-z]{3,}$/.test(w) && !/ed$|^(?:not|both|very|much|more|less|from|used|here|close|equal)$/.test(w) ? w : "";
    }
    const k = words.findIndex((w, i) => i > 0 && /^(?:and|but|which|while|so|because|where|when)$/.test(w)),
      kept = k < 0 ? words : words.slice(0, k);
    if (
      (kept.length > 1 && !/^(?:not|very|much|more|less|higher|lower|always|best|worst|too)$|ed$/.test(kept[0]!)) ||
      (kept.length === 1 && /^[a-z]{4,}$/.test(kept[0]!) && !/ed$|er$|^(?:best|worst|high|good|poor)$/.test(kept[0]!))
    )
      return kept.join(" ");
  }
  return "";
}
/** A rating means nothing without its ends: "Comfort, out of 10" and "Mood, 1 to 5", where the write-up gives them. */
export function withRange(name: string, c: Col, t: Table, said: Sentence[], most: number): string {
  if (c.unit || !c.num || /\d/.test(name) || c.made) return name;
  let hi = -Infinity,
    lo = Infinity;
  for (const v of c.num)
    if (!Number.isNaN(v)) {
      hi = Math.max(hi, v);
      lo = Math.min(lo, v);
    }
  if (!(lo >= 0) || hi > 100) return name;
  const own = squash(name.replace(/\(.*\)/g, ""))
      .toLowerCase()
      .split(/[^a-z]+/)
      .filter((w) => w.length > 3 && !/^(?:average|mean|median|total|each|with)$/.test(w))
      .map((w) => w.slice(0, Math.max(4, w.length - 2))),
    others = t.cols.filter((q) => q !== c && q.num && q.type === "number" && !q.unit).length;
  const about = /\b(?:rat(?:ed|ing|ings|e)|scor(?:ed|e|es|ing)|mark(?:ed|s)?|scale|graded?)\b/i;
  if (!about.test(name) && !said.some((s) => about.test(s.text) && own.some((w) => s.low.includes(w)))) return name;
  for (const s of said) {
    if (s.under === "table" || !about.test(s.text) || !(own.some((w) => s.low.includes(w)) || (others === 0 && about.test(name)))) continue;
    const q = /\bout of (\d{1,3}|five|ten|seven|twenty)\b(?!\s+(?!points?\b|marks?\b)[a-z]+s\b)/i.exec(s.text),
      p = /\b(?:from |between |scale of |on a )?(\d|zero|one) (?:to|and|\u2013|-) (\d{1,3}|five|ten|seven)\b/i.exec(s.text),
      num = (w: string) => (({ zero: 0, one: 1, five: 5, seven: 7, ten: 10, twenty: 20 }) as Record<string, number>)[w.toLowerCase()] ?? Number(w);
    const top = q ? num(q[1]!) : p ? num(p[2]!) : 0;
    if (top < 3 || top < hi || top > 100 || top > hi * 5 || (p && !q && (num(p[1]!) > lo || num(p[1]!) > 1))) continue;
    const full = q ? `${name}, out of ${top}` : `${name}, ${num(p![1]!)} to ${top}`;
    if (full.length <= most) return full;
  }
  return name;
}
/** What the \u00b1 after a stated number is, in the write-up's own terms, or that it never says. */
export function plusMinus(said: Said[], all: Sentence[]): string | undefined {
  const with2 = said.filter((s) => s.pm !== undefined);
  if (!with2.length) return undefined;
  const say = (t: string) =>
    /standard dev(?:iation)?s?\b|\bs\.?d\.?(?![a-z])/i.test(t)
      ? "one standard deviation"
      : /standard errors?\b|\bs\.?e\.?m?\.?(?![a-z])/i.test(t)
        ? "one standard error"
        : /\b95 ?% (?:confidence|CI\b)|confidence intervals?/i.test(t)
          ? "the 95% confidence range"
          : /\b(?:interquartile|IQR)\b/i.test(t)
            ? "the middle half of the readings"
            : /\b(?:half the )?range\b/i.test(t)
              ? "the range of the readings"
              : /\buncertaint(?:y|ies)\b|\bmeasurement error\b|\bto the nearest\b/i.test(t)
                ? "how far out a reading could be"
                : undefined;
  const near = [...new Set(with2.flatMap((s) => s.where.map((w) => w.text)))],
    more = all.filter((s) => /\u00b1|\+\/-|plus or minus|error bars?|whiskers?/i.test(s.text)).map((s) => s.text),
    got = [...near, ...more].map(say).find(Boolean);
  return got ? `The lines either side show ${got}.` : "The write-up doesn't say what the \u00b1 stands for.";
}
