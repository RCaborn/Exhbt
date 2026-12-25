import { bookOf } from "./book";
import { plainName, unitFactor } from "./num";
import { has, type Col, type Table } from "./table";
import { saysDropped, tame, type Sentence } from "./text";

/**
 * Rows the write-up says were left out by a rule and not by name: "I removed unfinished ones and anyone who failed the attention check", "error trials and
 * a further 7 outside 200 to 3000 ms". Each rule finds its column by what the column is, and the lot is taken only when the rows that are left are as many
 * as the write-up says, or each rule takes out as many as it says. Otherwise the file stays as it came.
 */
type Rule = { col: Col; out: (i: number) => boolean; says: (n: number) => string; at: Sentence };
const ONLY =
    /\b(?:only|just) (?:the )?(?:correct|right|complete[d]?|finished|valid)\b|\b(?:used|kept|analy[sz]ed|counted|included|took|averaged) (?:only|just)\b/i,
  WENT =
    /\bwent\b|\bcut\b|\btaken? (?:them )?out\b|\bthrew\b|\bscreened out\b|\bfiltered\b|\bdidn['\u2019]t (?:use|count|include)\b|\bdropped\b|\bstripped\b/i;
const numOf = (s: string): number => Number(s.replace(/,/g, ""));
const code = (c: Col, i: number): string => (c.num ? (has(c, i) ? String(c.num[i]) : "") : (c.raw[i] ?? "").trim().toLowerCase());
const spread = (c: Col, t: Table): Map<string, number> => {
  const m = new Map<string, number>();
  for (let i = 0; i < t.n && m.size < 40; i++) m.set(code(c, i), (m.get(code(c, i)) ?? 0) + 1);
  return m;
};
const top = (m: Map<string, number>): string => [...m].filter(([k]) => k).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "";
const BADWORD = /^(?:no?|0|false|fail\w*|incorrect|wrong|error|miss(?:ed)?|x|incomplete|partial|unfinished)$/i,
  GOODWORD = /^(?:y(?:es)?|1|true|pass\w*|correct|right|hit|ok|complete[d]?|finished|100)$/i;
const heading = (c: Col): string => plainName(c.name).replace(/([a-z])([A-Z])/g, "$1 $2");

function rules(t: Table, all: Sentence[]): Rule[] {
  const out: Rule[] = [],
    book = bookOf(t),
    cols = t.cols.filter((c) => !c.made && c.type !== "date"),
    few = (c: Col) => spread(c, t).size;
  all.forEach((s, k) => {
    // "Two never finished. I took them out": what went is in the sentence before.
    const own = saysDropped(s.text) || ONLY.test(s.text) || WENT.test(s.text),
      next = all[k + 1] && saysDropped(all[k + 1]!.text) && /\b(?:it|them|these|those|both)\b/i.test(all[k + 1]!.text);
    if (s.under === "table" || !(own || next)) return;
    const T = s.text,
      /** Rows that hold what a column says of a good row are kept. */ good = (c: Col, bad: RegExp, says: Rule["says"]): void => {
        const m = spread(c, t),
          b = book.get(c.name),
          ks = [...m.keys()].filter(Boolean),
          said = (q: string) => b?.to.get(q) ?? (b?.rest && b.to.size ? b.rest : undefined),
          turned = /\b(?:err(?:or)?s?|incorrect|wrong|fail\w*|exclude\w*|reject\w*)\b/i.test(heading(c)),
          bads = ks.filter((q) => {
            const w = said(q);
            if (w) return bad.test(w) && !/\bpass|\bcorrect\b/i.test(w.replace(/\bincorrect\b/gi, ""));
            if (BADWORD.test(q) || GOODWORD.test(q))
              return turned ? /^(?:y(?:es)?|1|true)$/i.test(q) || (BADWORD.test(q) && !/^(?:no?|0|false)$/i.test(q)) : BADWORD.test(q);
            return q !== top(m);
          }),
          set = new Set(bads);
        if (!set.size || set.size === ks.length || ks.length > 12) return;
        out.push({ col: c, out: (i) => set.has(code(c, i)), says, at: s });
      };
    if (
      /\b(?:unfinished|incomplete|partial(?:ly)?|part-?complete[d]?|half-?finished|abandoned|(?:did(?: not|n['\u2019]t)|never|not|without|before) (?:\w+ )?(?:finish\w*|complet\w*|get(?:ting)? to the end|reach\w* the end)|only (?:complete[d]?|finished))\b/i.test(
        T,
      )
    ) {
      const c = cols.find((q) => /\b(?:progress|finished|complete[d]?|completion|status|percent done|done)\b/i.test(heading(q)));
      if (c?.num && Math.max(...[...spread(c, t).keys()].map(Number).filter((v) => !Number.isNaN(v))) >= 90)
        out.push({ col: c, out: (i) => has(c, i) && c.num![i]! < 100, says: () => "unfinished", at: s });
      else if (c && few(c) <= 6) good(c, /\b(?:not|no|un|in)\s?-?(?:finish|complet)|partial|unfinished|incomplete|abandon/i, () => "unfinished");
    }
    if (
      /\b(?:attention|instruction|manipulation|trap|quality|seriousness|bot)[- ](?:check|question|item|test)s?\b|\bfail\w* (?:the |an? |one of the |either |both )?(?:\w+ )?checks?\b/i.test(
        T,
      )
    )
      for (const c of cols)
        if (/\b(?:att\w*|imc|trap|checks?|chk|quality|serious\w*|bot)\b/i.test(heading(c)) && few(c) <= 8)
          good(c, /\bfail|\bwrong|\bincorrect|\bmiss|\bnot\b/i, (n) => `${n > 1 ? "" : ""}who failed the check`);
    if (/\b(?:errors?|incorrect|wrong|inaccurate|mistakes?)\b(?!\s+bars?)|\bonly (?:the )?(?:correct|right|accurate)\b/i.test(T)) {
      const c = cols.find(
        (q) =>
          /^(?:correct|accura\w*|acc|error|errors|incorrect|wrong|hit|right|is ?correct|response ?correct|corr)$/i.test(heading(q).trim()) &&
          few(q) <= 4,
      );
      if (c) good(c, /\b(?:wrong|incorrect|error|miss)/i, () => "with a wrong answer");
    }
    // A stretch of a measure that isn't trusted, by both of its ends or by one.
    const U = "\\s?(ms|milliseconds?|s|secs?|seconds?|minutes?|mins?|hours?|years?|%|cm|mm|m|kg|g)?\\b",
      N = "([\\d,]+(?:\\.\\d+)?)",
      both = new RegExp(
        `\\b(?:outside|not (?:between|within)|beyond|only[^.;]{0,30}\\bbetween|kept[^.;]{0,30}\\bbetween)\\b[^.;\\d]{0,24}${N}${U}\\s*(?:to|and|-|\u2013)\\s*${N}${U}`,
        "i",
      ).exec(T),
      low = new RegExp(`\\b(?:(?:faster|quicker|shorter|less|lower|earlier|younger|smaller) than|under|below)\\s+${N}${U}`, "i").exec(T),
      high = new RegExp(`\\b(?:(?:slower|longer|more|higher|later|older|greater|bigger) than|over|above|exceed\\w*)\\s+${N}${U}`, "i").exec(T);
    const ends: [number | null, number | null, string | undefined, string | undefined] | null = both
      ? [numOf(both[1]!), numOf(both[3]!), both[2] ?? both[4], both[4] ?? both[2]]
      : low || high
        ? [low ? numOf(low[1]!) : null, high ? numOf(high[1]!) : null, low?.[2] ?? high?.[2], high?.[2] ?? low?.[2]]
        : null;
    if (ends)
      for (const c of cols) {
        if (!c.num || c.type === "order" || few(c) < 12) continue;
        const f = (u?: string) => (!u ? (c.unit ? null : 1) : c.unit ? unitFactor(u, c.unit) : null),
          a = ends[0] === null ? -Infinity : f(ends[2]) ? ends[0] * f(ends[2])! : NaN,
          b = ends[1] === null ? Infinity : f(ends[3]) ? ends[1] * f(ends[3])! : NaN;
        if (Number.isNaN(a) || Number.isNaN(b) || a >= b) continue;
        const n = Array.from(c.num).filter((v) => v < a || v > b).length;
        if (!n || n > t.n * 0.35) continue;
        const word = `${ends[0] !== null && ends[1] !== null ? `outside ${ends[0].toLocaleString("en-GB")} to ${ends[1].toLocaleString("en-GB")}` : ends[0] !== null ? `under ${ends[0].toLocaleString("en-GB")}` : `over ${ends[1]!.toLocaleString("en-GB")}`}${ends[3] ? ` ${ends[3]}` : ""}`;
        out.push({ col: c, out: (i) => has(c, i) && (c.num![i]! < a || c.num![i]! > b), says: () => word, at: s });
      }
    // Practice trials and the like go by a word the file has for them.
    for (const m of T.matchAll(/\b(practice|warm-?up|training|filler|catch|baseline|pilot|test|dummy|duplicate)\b/gi)) {
      const w = m[1]!.toLowerCase().replace("-", ""),
        c = cols.find((q) => !q.num && few(q) <= 12 && [...spread(q, t).keys()].some((v) => v.replace(/[^a-z]/g, "") === w)),
        yes = c
          ? undefined
          : cols.find(
              (q) =>
                heading(q)
                  .toLowerCase()
                  .replace(/[^a-z]/g, "")
                  .includes(w) &&
                few(q) <= 3 &&
                [...spread(q, t).keys()].some((v) => GOODWORD.test(v)),
            );
      if (c) out.push({ col: c, out: (i) => code(c, i).replace(/[^a-z]/g, "") === w, says: () => `marked ${w}`, at: s });
      else if (yes) out.push({ col: yes, out: (i) => GOODWORD.test(code(yes, i)), says: () => `marked ${w}`, at: s });
    }
  });
  return out.filter((r, k) => out.findIndex((q) => q.col === r.col && q.says(2) === r.says(2)) === k).slice(0, 5);
}
/** Takes them out of the table where the write-up's own counts agree. */
export function leaveByRule(t: Table, all: Sentence[]): void {
  if (t.made || t.n < 10 || t.from.kind === "doc-table") return;
  const R = rules(t, all);
  if (!R.length) return;
  const counts = new Set<number>();
  for (const s of all)
    if (s.under !== "table")
      for (const m of s.text.matchAll(/(?<![\d.,\u00a3$])(\d{1,3}(?:,\d{3})+|\d+)(?![\d]|[.,]\d|\s?(?:%|ms\b|years?\b|degrees?\b))/g))
        counts.add(numOf(m[1]!));
  const rows = [...Array(t.n).keys()].filter((i) => t.keep[i]),
    who = t.cols.find((c) => PERSON.test(heading(c)) && c.raw.length === t.n),
    lots = Array.from({ length: 2 ** R.length - 1 }, (_, k) => R.filter((_, j) => ((k + 1) >> j) & 1)).sort((a, b) => b.length - a.length);
  for (const L of lots) {
    const kept = rows.filter((i) => !L.some((r) => r.out(i)));
    if (kept.length === rows.length || kept.length < rows.length * 0.4) continue;
    const people = who && new Set(rows.map((i) => who.raw[i])).size < rows.length * 0.6 ? new Set(kept.map((i) => who.raw[i])).size : -1,
      had = who && people > 0 ? new Set(rows.map((i) => who.raw[i])).size : -1,
      // Each rule by itself, in the order it was said: 71 errors, and 7 more of the rest.
      each = L.map((r, k) => rows.filter((i) => r.out(i) && !L.slice(0, k).some((q) => q.out(i))).length);
    if (!(counts.has(kept.length) || (people > 0 && people < had && counts.has(people)) || each.every((n) => n > 1 && counts.has(n)))) continue;
    const gone = rows.length - kept.length,
      thing = t.rowName === "row" ? (who && people > 0 ? "trial" : "row") : t.rowName,
      why = tame(
        L.map((r) => r.at.text)
          .filter((q, k, l) => l.indexOf(q) === k)
          .join(" "),
      ).slice(0, 240);
    rows.forEach((i) => {
      if (!L.some((r) => r.out(i))) return;
      t.keep[i] = 0;
      // Nobody is named: a row goes by its place in the file.
      t.left.push({ row: i, why, name: `${thing} ${i + 1}`.slice(0, 30) });
    });
    t.gone = { n: gone, of: rows.length, says: L.map((r, k) => [each[k]!, r.says(each[k]!)] as [number, string]).filter(([n]) => n > 0) };
    t.notes.push(
      `${gone.toLocaleString("en-GB")} of ${rows.length.toLocaleString("en-GB")} ${/s$/.test(thing) ? thing : `${thing}s`} left out, as the write-up says: ${t.gone.says.map(([n, w]) => `${n.toLocaleString("en-GB")} ${w}`).join(" and ")}.`,
    );
    return;
  }
}
/** A column that says whose row it is, in any subject that measures people. */
export const PERSON =
  /^(?:(?:participants?|ppts?|pps?|p ?id|pids?|part|subj(?:ect)?s?|s ?id|sub|respondents?|responders?|response|volunteers?|persons?|people|student|pupil|child|infant|baby|patient|player|athlete|swimmer|runner|rider|cyclist|user|listener|speaker|reader|viewer|judge|rater|tester|taster|teacher|nurse|worker|driver|member|client|case|names?|who|initials|customer|visitor|musician|dancer|gymnast)\b[\s_.]*(?:id|no|num\w*|code|ref|#)?|(?:id))$/i;

/** Words that end as a person's do and are things: "printer" and "filter". */
const THINGS =
  /^(?:number|order|water|paper|layer|computer|container|printer|sensor|motor|reactor|river|tower|trailer|filter|factor|letter|litter|cluster|quarter|semester|chapter|centimeter|meter|timer|counter|buffer|polymer|transistor|resistor|capacitor|conductor|inductor|rotor|error|vector|sector|colou?r|flavor|odor|floor|door|liquor|corridor|visor|tutor group|plant|variant|coolant|sealant|deodorant|restaurant|elephant|event|treatment|experiment|segment|element|component|ingredient|solvent|current|percent|document|agent|department|apartment|environment|statement|comment|monument|fragment|pigment|continent|incident|accident|moment|parent material|quadrant|constant|list|playlist|checklist|cyst|mist|twist|amphibian|median|other|user agent|tier|barrier|carrier|courier|pier|supplier|identifier|power|flower|shower|cover|over|under|after|date order|corner|border|folder|powder|cylinder|gender|cider|spider|tiger|badger|burger|finger|trigger|poster|plaster|monster|rooster|hamster|lobster|register|toaster|router|server|transmitter|receiver|converter|heater|cooler|boiler|beaker|breaker|marker|sticker|cracker|tracker|rubber|fibre|fiber|timber|chamber|member state|bumper|copper|pepper|stopper|wrapper|slipper|jumper|answer|soil layer|winter|summer|weather|leather|feather|gather|altogether)$/i;
/** "Climber", "cyclist", "assistant": the word a column gives those who took part, whatever they did. */
export const personLike = (w: string): boolean => {
  const q = w
    .trim()
    .replace(/[\s_.]*(?:id|no|num\w*|code|ref|#)\.?$/i, "")
    .trim();
  return PERSON.test(w.trim()) || (/^[a-z]{3,}(?:er|or|ist|ian|ant)$/i.test(q) && !THINGS.test(q));
};
