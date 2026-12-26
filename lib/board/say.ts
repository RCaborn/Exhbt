/** Small ways of saying a number, for the board's sentences (decision 0061). */
const nf = new Intl.NumberFormat("en-GB");
export const n = (v: number): string => nf.format(Math.round(v));
/** "1 person", "1,204 people". */
export const many = (v: number, one: string, more: string): string => `${n(v)} ${Math.round(v) === 1 ? one : more}`;
/** A share in whole per cent. A few of many is never "0%", and all but a few is never "100%". */
export function share(part: number, whole: number): string {
  if (whole <= 0) return "0%";
  const p = (100 * part) / whole;
  if (part > 0 && p < 1) return "under 1%";
  if (part < whole && p > 99) return "over 99%";
  return `${Math.round(p)}%`;
}
/** "Home", "Home and Pricing", "Home, Pricing and The example". */
export const list = (words: readonly string[]): string => (words.length < 2 ? (words[0] ?? "") : `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`);
export const pounds = (pence: number): string => (pence % 100 === 0 ? `£${n(pence / 100)}` : `£${(pence / 100).toFixed(2)}`);
export const dollars = (v: number): string => (v > 0 && v < 0.005 ? "under $0.01" : `$${v.toFixed(2)}`);
