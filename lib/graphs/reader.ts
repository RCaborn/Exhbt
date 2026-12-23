/** Names a reader knows for what a spreadsheet calls "RT desk", "Wk no." and "ppt". Only the write-up's own words and everyday short forms are used. */
import { has, type Table } from "./table";
import type { Sentence } from "./text";
import { oddPlural } from "@/components/graphs/draw/text";
import { plainName } from "./num";

const SHORT: Record<string, string> = {
  wk: "week",
  wks: "weeks",
  dur: "duration",
  temp: "temperature",
  temps: "temperatures",
  avg: "average",
  max: "highest",
  min: "lowest",
  qty: "quantity",
  amt: "amount",
  resp: "response",
  emp: "employment",
  conc: "concentration",
  opps: "opportunities",
  vol: "volume",
  yr: "year",
  yrs: "years",
  hrs: "hours",
  mins: "minutes",
};
const PEOPLE = /^(ppts?|pp|pps|participants?|subjects?|subj|respondents?|persons?)$/i;
const same = (word: string, was: string) => (/^[A-Z]/.test(was) ? word.charAt(0).toUpperCase() + word.slice(1) : word);

/** Capitals the write-up spells out at least twice: "heart rate" for HR. */
function letters(cap: string, said: Sentence[]): string | undefined {
  const n = cap.length,
    seen = new Map<string, number>(),
    re = new RegExp(`\\b${[...cap.toLowerCase()].map((c) => `${c}[a-z]{2,}`).join("[ -]")}\\b`, "gi");
  if (n < 2 || n > 4) return undefined;
  for (const s of said) for (const m of s.text.toLowerCase().matchAll(re)) seen.set(m[0], (seen.get(m[0]) ?? 0) + 1);
  const best = [...seen].sort((a, b) => b[1] - a[1])[0];
  return best && best[1] > 1 && !/\b(the|and|for|with|was|were|that|this|had|has)\b/.test(best[0]) ? best[0] : undefined;
}
/** A lone letter over a column of centimetres is the length the write-up keeps mentioning. */
const LETTERS: [string, RegExp][] = [
  ["length", /^[cmk]?m$/],
  ["height", /^[cmk]?m$/],
  ["distance", /^[cmk]?m$/],
  ["width", /^[cmk]?m$/],
  ["time", /^(ms|s|min|h)$/],
  ["temperature", /^(\u00b0C|K)$/],
  ["mass", /^[mk]?g$/],
  ["voltage", /^m?V$/],
  ["volume", /^(m?l|m\u00b3|cm\u00b3)$/],
  ["current", /^m?A$/],
  ["force", /^k?N$/],
  ["pressure", /^k?Pa$/],
  ["angle", /^\u00b0$/],
];
export function spell(name: string, said: Sentence[], unit?: string): string {
  if (/^[A-Za-z]$/.test(name) && unit) {
    const w = LETTERS.find(
      ([w, u]) => w[0] === name.toLowerCase() && u.test(unit) && said.filter((s) => new RegExp(`\\b${w}s?\\b`, "i").test(s.text)).length > 1,
    );
    return w ? w[0] : name;
  }
  const out = name
    .replace(/\b[A-Z]{2,4}\b/g, (w, at) => {
      const full = letters(w, said);
      return full ? (at === 0 ? same(full, w) : full) : w;
    })
    .replace(/\b[A-Za-z]{2,4}\b\.?/g, (w) => {
      const full = SHORT[w.replace(".", "").toLowerCase()];
      return full ? same(full, w) : w;
    });
  return out.length <= 40 ? out : name;
}
const one = (w: string) => (/ies$/.test(w) ? `${w.slice(0, -3)}y` : /(ches|shes|xes|sses)$/.test(w) ? w.slice(0, -2) : /[^su]s$/.test(w) ? w.slice(0, -1) : "");
/** More than one of them. */
export const many = (row: string) =>
  oddPlural(row) ??
  (row === "person"
    ? "people"
    : /(child)$/.test(row)
      ? `${row}ren`
      : /[^aeiou]y$/.test(row)
        ? `${row.slice(0, -1)}ies`
        : /(ch|sh|x|ss)$/.test(row)
          ? `${row}es`
          : `${row}s`);

/** What one row is: the label's own name, a column that numbers the rows, a file named for them, or a day. */
export function rowOf(t: Table, said: Sentence[]): string {
  const words = said.map((s) => s.text.toLowerCase()).join(" "),
    used = (w: string) => new RegExp(`\\b${w}s?\\b`).test(words);
  if (t.rowName !== "row") {
    const bare = t.rowName.replace(/\s+(id|no\.?|number|code|ref|name)$/i, "");
    return PEOPLE.test(bare) ? "person" : bare;
  }
  const first = t.cols[0];
  if (!first) return "row";
  const vs = [...Array(t.n).keys()].filter((i) => has(first, i)).map((i) => first.raw[i]!),
    whole = vs.length === t.n && new Set(vs).size === t.n;
  if (whole && first.type === "date" && first.grain === "day") return "day";
  if (whole && /^[A-Za-z]{3,12}( (id|no\.?|number))?$/i.test(first.name)) {
    const w = first.name.replace(/ .*$/, "").toLowerCase();
    if (PEOPLE.test(w)) return "person";
    if (used(w) && w !== "date") return w;
  }
  // Rows aren't what a column counts, "Words remembered", nor the thing each group is one of: 32 runs in two hulls are not 32 hulls.
  const taken = (w: string) =>
    t.cols.some((c) =>
      c.num
        ? new RegExp(`\\b${many(w)}\\b`, "i").test(c.name)
        : c.type === "group" && plainName(c.name).toLowerCase() === w && new Set(c.raw.filter((r, i) => t.keep[i] && r)).size < t.n,
    );
  for (const w of t.from.file
    .replace(/\.\w+$/, "")
    .toLowerCase()
    .split(/[^a-z]+/)) {
    const s = one(w);
    if (s.length > 2 && !/^(result|value|measure|reading|taking|sale|score|rating|answer)$/.test(s) && used(s) && !taken(s)) return s;
  }
  return "row";
}
