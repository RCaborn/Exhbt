import { bookOf } from "./book";
import { placeIn, placeSets } from "./forms/maps";
import { plainName, unitFactor } from "./num";
import { wordNumber } from "./written";
import { has, type Col, type Table } from "./table";
import { saysDropped, saysOut, tame, type Sentence } from "./text";

/**
 * Rows the write-up says were left out by a rule and not by name: "I removed unfinished ones and anyone who failed the attention check", "error trials and
 * a further 7 outside 200 to 3000 ms". Each rule finds its column by what the column is, and the lot is taken only when the rows that are left are as many
 * as the write-up says, or each rule takes out as many as it says. Otherwise the file stays as it came.
 */
type Rule = { col: Col; out: (i: number) => boolean; says: (n: number) => string; at: Sentence };
const ONLY =
  /\b(?:only|just) (?:the )?(?:correct|right|complete[d]?|finished|valid)\b|\b(?:used|kept|analy[sz]ed|counted|included|took|averaged) (?:only|just)\b|\b(?:only|just) (?:ever )?(?:used|kept|analy[sz]ed|counted|included|took|averaged|timed) (?:the |their )?(?:correct|right|accurate|complete[d]?|finished|valid)\b/i;
/** What can be left out of a table. A ball is dropped, a core is taken out and a rod is cut, and each of them is still a row. */
const DATA =
    "(?:them|these|those|ones?|others?|more|trials?|rows?|answers?|responses?|replies|people|persons?|participants?|respondents?|volunteers?|students?|pupils?|anyone|anybody|everyone|everybody|(?<!\\d )times?|goes|forms?|readings?|results?|scores?|surveys?|questionnaires?|outliers?|errors?|mistakes?|entries|records?|data)",
  WENT = new RegExp(
    [
      `\\b(?:cut|threw|dropped|stripped|filtered|trimmed|rejected|set|t(?:ook|aken?|aking)|screened|got rid of|set aside|did(?: not|n['\u2019]t) (?:use|count|include))(?: out| aside)? (?:[\\w,'\u2019-]+ ){0,5}?${DATA}\\b(?! (?:from|off|down) (?!the (?:data|file|averages?|analysis|table)))`,
      `\\b(?:which|that) (?:took out|cut|dropped|threw out|stripped)\\b`,
      `\\b${DATA}(?: \\w+){0,6}? (?:went(?! (?:up|down|over|under|to|from|on|through|into|first|back))|(?:was|were|are|is|been) (?:also )?(?:cut|dropped|stripped|filtered|trimmed|rejected|set aside|taken out|screened out))\\b`,
      `\\b(?:is|are|was|were)(?: not|n['\u2019]t) in (?:the|these|my|any of the) (?:\\w+ )?(?:times?|averages?|means?|numbers?|figures?|results?|table|graph|analysis)\\b`,
    ].join("|"),
    "i",
  );
/** "I thought about dropping them but did not", "I kept them in": the rows are talked about and stay. */
const KEPT =
  /\b(?:kept|keeping|left|leaving) (?:them|these|those|it|all of them|everything|every (?:one|trial|row|answer))(?: \w+)? in\b|\bkept (?:them|everything|every one)\b(?! (?:apart|separate|out))|\b(?:thought about|considered|(?:was|were) tempted to|could have|decided (?:against|not to)|chose not to) (?:leav|drop|tak|remov|exclud|cut|throw|reject|discard)|\bbut (?:in the end )?(?:I |we )?(?:did not|didn['\u2019]t|decided not)(?: to)?(?=[.,;]|$| because| in the end)|\b(?:I|we) (?:did not|didn['\u2019]t|never) (?:drop|remove|exclude|take (?:\w+ ){0,4}?out|leave (?:\w+ ){0,4}?out|cut|throw|reject|discard)\b|\b(?:removed|excluded|dropped|rejected|left out|took out) (?:nobody|no one|none|nothing|no (?:trials?|rows?|answers?|people|participants?|data))\b/i;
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
      next =
        all[k + 1] && saysDropped(all[k + 1]!.text) && !KEPT.test(all[k + 1]!.text) && /\b(?:it|them|these|those|both)\b/i.test(all[k + 1]!.text);
    if (s.under === "table" || !(own || next)) return;
    // What a sentence says was kept in is no rule, and neither is one the next sentence takes back.
    if (
      KEPT.test(s.text) ||
      (all[k + 1] &&
        KEPT.test(all[k + 1]!.text) &&
        !saysOut(all[k + 1]!.text) &&
        /\b(?:them|these|those|it|did not|didn['\u2019]t)\b/i.test(all[k + 1]!.text))
    )
      return;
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
    if (
      /\b(?:errors?|incorrect|wrong|inaccurate|mistakes?)\b(?!\s+bars?)|\bonly (?:used |kept |counted |analy[sz]ed |included |took |averaged |timed )?(?:the |their )?(?:correct|right|accurate)\b/i.test(
        T,
      )
    ) {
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
        out.push({
          col: c,
          out: (i) => has(c, i) && (c.num![i]! < a || c.num![i]! > b),
          says: () => ((ends[2] ?? ends[3]) ? word : `with ${heading(c).replace(/^[A-Z](?=[a-z])/, (l) => l.toLowerCase())} ${word}`),
          at: s,
        });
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
const mean = (v: readonly number[]): number => v.reduce((a, b) => a + b, 0) / v.length,
  median = (v: readonly number[]): number => {
    const s = [...v].sort((a, b) => a - b),
      k = s.length >> 1;
    return s.length % 2 ? s[k]! : (s[k - 1]! + s[k]!) / 2;
  };
/** Every number the write-up gives with three figures or more, as it writes it. */
const spoken = (all: Sentence[]): Set<string> => {
  const out = new Set<string>();
  for (const s of all)
    for (const m of s.text.matchAll(/(?<![\w.])\d[\d,]*(?:\.\d+)?/g))
      if (m[0].replace(/\D/g, "").replace(/^0+/, "").length > 2) out.add(m[0].replace(/,/g, ""));
  return out;
};
/** Whether these rows give back the averages the write-up has, every one of a column's codes, or of two columns crossed. Each person's own average counts once. */
function givesBack(t: Table, rows: readonly number[], nums: Set<string>, who?: Col): boolean {
  const some = t.cols.filter((c) => !c.made && c !== who && c.type !== "date"),
    Y = some.filter((c) => !!c.num && c.type === "number" && spread(c, t).size > 12).slice(0, 4),
    S = some
      .filter((c) => !Y.includes(c) && spread(c, t).size >= 2 && spread(c, t).size <= 9 && !/^(?:trial|order|block|session)\b/i.test(heading(c)))
      .slice(0, 5);
  const said = (v: number, y: Col): boolean =>
    [1, ...(y.unit === "ms" || (!y.unit && Math.abs(v) >= 100) ? [0.001] : [])].some((k) =>
      [0, 1, 2, 3].some((d) => {
        const q = (v * k).toFixed(d);
        return q.replace(/\D/g, "").replace(/^0+/, "").length > 2 && nums.has(q);
      }),
    );
  const whole = (y: Col, key: (i: number) => string): boolean => {
    const cells = new Map<string, Map<string, number[]>>();
    for (const i of rows) {
      if (!has(y, i)) continue;
      const k = key(i),
        w = who?.raw[i] ?? "",
        c = cells.get(k) ?? cells.set(k, new Map()).get(k)!,
        q = c.get(w) ?? c.set(w, []).get(w)!;
      q.push(y.num![i]!);
    }
    const all = [...cells.values()].map((m) => [...m.values()]);
    if (all.length < 2) return false;
    return (!!who && [mean, median].some((f) => all.every((l) => said(mean(l.map(f)), y)))) || all.every((l) => said(mean(l.flat()), y));
  };
  return Y.some((y) => S.some((a, k) => whole(y, (i) => code(a, i)) || S.slice(k + 1).some((b) => whole(y, (i) => `${code(a, i)}|${code(b, i)}`))));
}
/** Takes them out of the table where the write-up's own counts agree, or where its averages come back only without them. */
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
    who = t.things ? undefined : t.cols.find((c) => PERSON.test(heading(c)) && c.raw.length === t.n),
    lots = Array.from({ length: 2 ** R.length - 1 }, (_, k) => R.filter((_, j) => ((k + 1) >> j) & 1)).sort((a, b) => b.length - a.length);
  let nums: Set<string> | undefined;
  for (const byCount of [true, false])
    for (const L of lots) {
      const kept = rows.filter((i) => !L.some((r) => r.out(i)));
      if (kept.length === rows.length || kept.length < rows.length * 0.4) continue;
      const people = who && new Set(rows.map((i) => who.raw[i])).size < rows.length * 0.6 ? new Set(kept.map((i) => who.raw[i])).size : -1,
        had = who && people > 0 ? new Set(rows.map((i) => who.raw[i])).size : -1,
        // Each rule by itself, in the order it was said: 71 errors, and 7 more of the rest.
        each = L.map((r, k) => rows.filter((i) => r.out(i) && !L.slice(0, k).some((q) => q.out(i))).length);
      if (byCount && !(counts.has(kept.length) || (people > 0 && people < had && counts.has(people)) || each.every((n) => n > 1 && counts.has(n))))
        continue;
      if (!byCount && (givesBack(t, rows, (nums ??= spoken(all)), who) || !givesBack(t, kept, nums, who))) {
        if (givesBack(t, rows, nums, who)) return;
        continue;
      }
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
  return (
    PERSON.test(w.trim()) ||
    (/^[a-z]{3,}(?:er|or|ist|ian|ant)$/i.test(q) &&
      !/(?:meter|metre|burner|planter|charger|holder|mixer|blender|grinder|dryer|washer|scanner|lighter|freezer|heater)$/i.test(q) &&
      !THINGS.test(q))
  );
};
/** Headings that hold a person's name or code as often as a bridge's or a firm's. */
const EITHER = /^(?:names?|id|case|member|client|part|sub|who|user|customer|p ?id|s ?id|response|driver|player)\b/i,
  FOLK =
    "(?:people|persons?|students?|pupils?|child(?:ren)?|patients?|participants?|volunteers?|respondents?|adults?|men|women|boys|girls|teenagers|players?|athletes?|swimmers?|runners?|learners?|beginners?|colleagues?|staff|nurses?|teachers?|employees?|workers?|classmates?|friends?|members?|users?|customers?|drivers?|clients?|graduates?|undergraduates?|parents?|residents?|babies|infants?|voters|smokers|speakers|listeners|judges|tasters)";
/** Whether a column headed "Name" or "Member" holds things and not people: places on a map, or as many as the write-up says there were of something else. */
export function things(t: Table, all: Sentence[]): boolean {
  const c = t.cols.find((q) => !q.made && personLike(heading(q).replace(/_/g, " ").trim()) && q.raw.length >= t.n);
  if (!c || !EITHER.test(heading(c).replace(/_/g, " ").trim())) return false;
  const own = [
    ...new Set(
      c.raw
        .slice(0, t.n)
        .map((v) => v.trim())
        .filter(Boolean),
    ),
  ];
  if (own.length < 3) return false;
  const words = own.filter((v) => /[a-z]{3}/i.test(v));
  if (words.length > own.length / 2 && placeSets().some((s) => words.filter((v) => placeIn(s.id, v)).length >= words.length * 0.6)) return true;
  const text = all
      .filter((s) => s.under !== "table")
      .map((s) => s.text)
      .join("\n"),
    folk = new RegExp(`\\b${FOLK}$`, "i"),
    n = new Set([own.length, t.n]);
  let thing = false,
    person = false;
  for (const m of text.matchAll(/(?<![\d.,])(\d[\d,]*|[A-Za-z]+(?:-[a-z]+)?) ((?:[a-z-]+ ){0,2}[a-z-]+)\b/g)) {
    const v = /^\d/.test(m[1]!) ? numOf(m[1]!) : wordNumber(m[1]!);
    if (v === null || v < 2) continue;
    const w = m[2]!.split(" "),
      at = w.findIndex((q) => folk.test(q) || (n.has(v) && /s$/.test(q) && personLike(q.slice(0, -1)) && !/^(?:name|case|part|id|sub)s$/.test(q)));
    if (at >= 0) person = true;
    else if (
      n.has(v) &&
      /s$/.test(w[0]!) &&
      !/^(?:times|years|months|weeks|days|hours|minutes|seconds|rows|answers|replies|responses|others|less|across|is|was|has)$/.test(w[0]!)
    )
      thing = true;
  }
  return thing || !(person || new RegExp(`\\b(?:${FOLK.replace("members?|", "").replace("clients?|", "")})\\b`, "i").test(text));
}
/** "24 people, 12 in each group", with P1 to P12 in both: the groups are different people under the same codes, since the write-up counts them all. */
export function numberedAnew(t: Table, all: Sentence[]): void {
  const c = t.cols.find((q) => !q.made && personLike(heading(q).replace(/_/g, " ").trim()) && q.raw.length >= t.n);
  if (!c) return;
  const rows = [...Array(t.n).keys()],
    one = new Set(rows.map((i) => c.raw[i]!.trim()).filter(Boolean)).size;
  if (one < 3 || one > t.n / 2) return;
  let counted: Set<number> | undefined;
  for (const g of t.cols) {
    if (g === c || g.made || g.type !== "group" || !g.levels || g.levels.length < 2 || g.levels.length > 6) continue;
    const n = new Set(rows.map((i) => `${(g.raw[i] ?? "").trim()}|${c.raw[i]!.trim()}`)).size;
    if (n <= one * 1.3) continue;
    counted ??= heads(all);
    if (counted.has(n)) (t.anew ??= []).push(g.name);
  }
}
/** How many people the write-up counts: "24 students", "Twenty-four older volunteers". */
function heads(all: Sentence[]): Set<number> {
  const out = new Set<number>(),
    folk = new RegExp(`^${FOLK}$`, "i");
  for (const s of all)
    if (s.under !== "table")
      for (const m of s.text.matchAll(/(?<![\d.,])(\d[\d,]*|[A-Za-z]+(?:-[a-z]+)?)(?= ((?:[a-z-]+ ){0,2}[a-z-]+)\b)/g)) {
        const v = /^\d/.test(m[1]!) ? numOf(m[1]!) : wordNumber(m[1]!);
        if (
          v !== null &&
          v > 1 &&
          m[2]!
            .split(" ")
            .some((q, k, l) => folk.test(q) && !l.slice(0, k).some((w) => /s$/.test(w) || /^(?:of|by|per|for|each|a|in|to|and)$/.test(w)))
        )
          out.add(v);
      }
  return out;
}
