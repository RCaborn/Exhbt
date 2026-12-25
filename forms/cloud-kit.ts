import { number, squash } from "./kit";
import type { Material } from "./types";

/** What the forms that draw a cloud of dots share: the write-up's words, its own numbers in every way they are typed, and a chance in words. */
export const wrote = (m: Material): string => m.wrote ?? m.text;
export const rx = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** Whether these words stand in a text by themselves. */
export const says = (t: string, w: string): boolean => w.length > 0 && new RegExp(`(?:^|[^\\p{L}\\p{N}])${rx(w)}(?![\\p{L}\\p{N}])`, "iu").test(t);
/** A sentence at a time. "0.05" and "Fig. 2" don't end one. */
export const sentences = (t: string): string[] =>
  t
    .split(/(?<=[a-z\d)%][.!?])\s+(?=[A-Z\d])|\n{2,}/)
    .map(squash)
    .filter(Boolean);
const UP: Record<string, string> = {
  "\u2070": "0",
  "\u00b9": "1",
  "\u00b2": "2",
  "\u00b3": "3",
  "\u2074": "4",
  "\u2075": "5",
  "\u2076": "6",
  "\u2077": "7",
  "\u2078": "8",
  "\u2079": "9",
  "\u207b": "-",
};
/** Raised figures and long minus signs as a keyboard types them: "8.3 x 10^-6". */
export const plainly = (t: string): string =>
  t
    .replace(/\u2212|\u2013(?=\d)/g, "-")
    .replace(/\u2081\u2080/g, "10")
    .replace(/10([\u2070\u00b9\u00b2\u00b3\u2074-\u2079\u207b]+)/g, (_, q: string) => `10^${[...q].map((c) => UP[c]!).join("")}`);
/** Every very small number a sentence gives, and where: "5e-8", "8.3 x 10^-6", "10^-5". */
export function tiny(t: string): { v: number; at: number }[] {
  return [
    ...plainly(t).matchAll(/(?:(\d+(?:\.\d+)?)\s?[x\u00d7*]\s?)?10\s?\^\s?\(?(-\d+)\)?|(\d+(?:\.\d+)?)[eE](-\d+)|(?<![\d.])(0\.0\d+)/g),
  ].flatMap((q) => {
    const v = q[5] ? Number(q[5]) : Number(q[1] ?? q[3] ?? 1) * 10 ** Number(q[2] ?? q[4]);
    return v > 0 && v < 0.1 ? [{ v, at: q.index }] : [];
  });
}
/** Whether the write-up gives this count of anything, in figures. */
export const gives = (t: string, n: number): boolean =>
  new RegExp(`(?<![\\d.,])${n >= 1000 ? `${Math.floor(n / 1000)},?${String(n % 1000).padStart(3, "0")}` : n}(?![\\d,]*\\d|\\.\\d)`).test(t);
const WORDS: [number, string, string][] = [
  [12, "trillion", "tn"],
  [9, "billion", "bn"],
  [6, "million", "m"],
];
/** How rarely chance alone gives something, for a scale: "1 in 100,000". `y` is how many tens the odds are. */
export function oneIn(y: number, tight = false): string {
  if (y < 0.3) return "even";
  if (y > 15.5)
    return `1 in 10${[...String(Math.round(y))].map((c) => "\u2070\u00b9\u00b2\u00b3\u2074\u2075\u2076\u2077\u2078\u2079"[Number(c)]).join("")}`;
  const v = 10 ** y,
    r = Number(v.toPrecision(2)),
    w = WORDS.find(([k]) => r >= 10 ** k * 0.9995);
  if (!w || (r < 1e6 && !tight)) return `1 in ${number(Math.round(r), 0)}`;
  const n = r / 10 ** w[0];
  return `1 in ${n < 10 ? Number(n.toFixed(1)) : number(Math.round(n), 0)}${tight ? w[2] : ` ${w[1]}`}`;
}
