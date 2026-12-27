import type { Answer } from "./mend";
import { beside, forCodes, longFor, words } from "./codes";
import { cap } from "./simple";
import { squash } from "./num";
import type { Sentence } from "./text";

/**
 * The names an answer gave its rows, columns and scale, without the write-up's own shorthand: "Design A, three pages" is "Three pages", and "CNR per DAP" is
 * "contrast-to-noise ratio per dose area product" where the write-up spells both out. A code stays where nothing says what it is, and where the title speaks of it.
 */
const KINDS =
    "design|version|option|condition|arm|group|type|method|system|layout|prototype|variant|treatment|sample|mix|site|recipe|set|model|formula|product|material|location",
  LED = new RegExp(`^(?:(?:${KINDS}) )?([A-Z]|\\d{1,2}|[A-Z]\\d{1,2})(?:[,:] +| +\\()([^()]{3,40})\\)?$`, "i"),
  BARE = new RegExp(`^(?:${KINDS}) (?:[A-Z]|\\d{1,2})$`, "i");
/** Short forms any reader has met. */
const MET = new Set(
  "UK US USA EU UN NHS GDP DNA RNA BBC TV PC AI IQ GCSE ATM VAT HIV PDF BMI CO2 LED USB GPS SMS CEO NASA WHO MP MPS PE PH ID OK AM PM".split(" "),
);

export function uncoded(a: Answer, all: readonly Sentence[]): Answer {
  const B = words(all),
    names = new Map<string, string>(),
    told = `${a.title} ${a.note.text}`.toLowerCase();
  for (const list of [a.across, a.rows.map((r) => r.name)]) {
    if (list.length < 2 || list.length > 12) continue;
    const led = list.map((n) => LED.exec(squash(n))),
      code = (n: string) => squash(n).split(/[,:(]/)[0]!.trim().toLowerCase();
    if (list.some((n) => /^[a-z]+ [a-z\d]{1,3}$/.test(code(n)) && told.includes(code(n)))) continue;
    const now = led.every((m) => m && /[a-z]{3}/i.test(m[2]!))
      ? led.map((m) => cap(squash(m![2]!)))
      : list.every((n) => BARE.test(squash(n)))
        ? ((q) => (q.every((s) => s) ? q.map((s) => cap(s!)) : null))(list.map((n) => beside(squash(n), B.texts)))
        : list.every((n) => /^(?:[A-Z]{2,6}|[A-Z]{1,3}\d{1,2}|[a-z]{2,5}\d{1,2})$/.test(n))
          ? forCodes(list, B, new Map())
          : null;
    if (now && new Set(now.map((n) => n.toLowerCase())).size === list.length)
      list.forEach((n, i) => {
        if (n !== now[i]) names.set(n, now[i]!);
      });
  }
  const plain = (s: string): string => {
    let t = s;
    for (const m of s.matchAll(/(?<![\w-])[a-z]?[A-Z][A-Za-z]?[A-Z]{0,4}(?![\w-])/g)) {
      const c = m[0];
      if (c.length < 3 || MET.has(c.toUpperCase()) || !/[A-Z]{2}/.test(c)) continue;
      const alone = new RegExp(`\\s*\\(${c}\\)`);
      if (alone.test(t)) {
        if (squash(t.replace(alone, "")).split(" ").length > 2) t = squash(t.replace(alone, "")).replace(/ ,/g, ",");
        continue;
      }
      const w = longFor(c, B.texts);
      if (w && !t.toLowerCase().includes(w.toLowerCase()))
        t = t.replace(new RegExp(`(?<![\\w-])${c}(?![\\w-])`, "g"), (_, at: number) => (at === 0 ? cap(w) : w));
    }
    return t.length <= 130 ? t : s;
  };
  const measure = plain(a.measure),
    acrossName = plain(a.acrossName);
  if (!names.size && measure === a.measure && acrossName === a.acrossName) return a;
  const to = (n: string) => names.get(n) ?? n;
  return {
    ...a,
    measure,
    acrossName,
    across: a.across.map(to),
    rows: a.rows.map((r) => ({ ...r, name: to(r.name) })),
    strong: a.strong.map(to),
    note: { ...a.note, on: to(a.note.on), at: to(a.note.at) },
  };
}
