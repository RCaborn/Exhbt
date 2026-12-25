import { squash } from "./num";

/**
 * Whether a measure's words say its unit already. "Rubs before the first hole" is in rubs, "Percentage of pupils" in %, "Sleep hours" in h and
 * "Beats a minute" in bpm: the unit written after any of them would be said twice.
 */
const book = (o: Record<string, string>): Record<string, string> => Object.assign(Object.create(null) as Record<string, string>, o);
/** What people write out for a short unit: any one of these words, and every word of one with several. */
const LONG = book({
  min: "minutes mins",
  s: "seconds secs",
  h: "hours hrs",
  ms: "milliseconds",
  "\u00b5s": "microseconds",
  mm: "millimetres millimeters",
  cm: "centimetres centimeters",
  m: "metres meters",
  km: "kilometres kilometers",
  mi: "miles",
  g: "grams grammes",
  kg: "kilograms kilos",
  mg: "milligrams",
  "\u00b5g": "micrograms",
  l: "litres liters",
  L: "litres liters",
  ml: "millilitres milliliters",
  mL: "millilitres milliliters",
  dB: "decibels",
  "\u00b0": "degrees",
  "\u00b0C": "degrees celsius centigrade",
  "%": "percent percentage",
  "\u00a3": "pounds",
  $: "dollars",
  "\u20ac": "euros",
  N: "newtons",
  V: "volts",
  p: "pence",
  W: "watts",
  kW: "kilowatts",
  J: "joules",
  kJ: "kilojoules",
  A: "amps amperes",
  Hz: "hertz",
  kcal: "calories kilocalories",
  years: "yrs",
  weeks: "wks",
  points: "pts",
  ppm: "parts+per+million",
  bpm: "beats+per+minute beats+a+minute",
  mph: "miles+per+hour miles+an+hour",
  rpm: "revolutions+per+minute revolutions+a+minute",
  wpm: "words+per+minute words+a+minute",
});
const one = (w: string): string => (/(?:ss|us|is)$/.test(w) || w.length < 4 ? w : w.replace(/ies$/, "y").replace(/s$/, ""));
const wordsIn = (t: string): string[] =>
  (
    t
      .toLowerCase()
      .replace(/\bper cent\b/g, "percent")
      .match(/\p{L}+|\d+/gu) ?? []
  ).map(one);
/** Words that make the noun before or after them something else: "minute book", "a second", "first hour" say no unit of the numbers. */
const APART = /^(?:per|an?|each|every|first|last|second|third|other|this|same|two|three|four|five|six|seven|eight|nine|ten|twelve|twenty|\d+)$/;

export function saysUnit(name: string, unit?: string): boolean {
  const n = squash(name),
    u = squash(unit ?? "").replace(/^(?:measured |given )?in\s+/i, "");
  if (!u || !n) return false;
  // The mark itself: "Weight (g/m\u00b2)", "Share, %", "\u00a3 a week".
  if (
    /[^\p{L}\s]/u.test(u)
      ? n.toLowerCase().includes(u.toLowerCase()) &&
        !/[\p{L}]/u.test(`${/^[\p{L}]/u.test(u) ? (n[n.toLowerCase().indexOf(u.toLowerCase()) - 1] ?? "") : ""}`)
      : new RegExp(`(^|[^\\p{L}])${u.toLowerCase()}($|[^\\p{L}])`, "u").test(n.toLowerCase())
  )
    return true;
  const has = wordsIn(n),
    said = (w: string): boolean => {
      const ws = wordsIn(w.replace(/\+/g, " "));
      if (!ws.length) return false;
      const at = has.findIndex((_, i) => ws.every((x, k) => has[i + k] === x));
      if (at < 0) return false;
      // "Runs per minute" is counted in runs, and "Speed in the first second" in no seconds.
      return ws.length > 1 || at === 0 || !APART.test(has[at - 1]!);
    };
  // A unit of its own name, "rubs" or "words read": the thing counted, wherever the measure names it.
  return (LONG[u] ?? LONG[u.toLowerCase()] ?? "").split(" ").filter(Boolean).some(said) || (/^[a-z]{3,}$/i.test(u) && said(u));
}
