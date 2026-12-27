/** Names a reader knows for what a spreadsheet calls "RT desk", "Wk no." and "ppt". Only the write-up's own words and everyday short forms are used. */
import { turnOf } from "./forms/curve/turns";
import { has, type Col, type Table } from "./table";
import type { Sentence } from "./text";
import { oddPlural } from "@/components/graphs/draw/text";
import { book, esc, plainName } from "./num";

const SHORT: Record<string, string> = book({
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
});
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
/** A heading that is only a unit, "rpm" or "kPa", is what the write-up sets in it: "fan speeds from 300 to 900 rpm" makes it the fan speed. */
function ofUnit(name: string, said: Sentence[]): string | null {
  if (!/^[A-Za-z\u00b0\u00b5%/]{1,6}$/.test(name) || !/^(?:[a-z]{2,4}|[a-zA-Z]*[A-Z][a-zA-Z]*)$/.test(name) || SHORT[name.toLowerCase()]) return null;
  const got = new Map<string, number>(),
    num = "\\d[\\d.,]*",
    re = new RegExp(
      `\\b([a-z]{3,}(?:[ -][a-z]{3,})?),? (?:(?:was|were|is|set|kept|held|fixed|of|at|from|between|to) ){1,3}(?:${num}(?: ?${name})?(?:,? (?:to|and|or) |, )){0,8}${num} ?${name}(?![A-Za-z])`,
      "gi",
    );
  for (const s of said)
    for (const m of s.text.matchAll(re)) {
      const w = m[1]!.toLowerCase().split(/ (?=[a-z]+$)/),
        last = w[w.length - 1]!;
      if (
        /(?:ed|ing|ly)$|^(?:run|test|set|one|two|three|four|five|six|seven|eight|nine|ten|value|reading|setting|level|step|result|sample|which|that|this|than|with|and|but|the|then|them|they|again|both|each|was|were|only|exposure|image|using|about|over|compare)s?$/.test(
          last,
        )
      )
        continue;
      const lead =
          w.length > 1 &&
          !/(?:ed|ly)$|^(?:the|one|two|three|four|five|six|seven|eight|nine|ten|and|but|with|for|our|its|each|all|both|several|different|various|this|that|these|those|had|has|was|were|a|an|at|of|used)$/.test(
            w[0]!,
          )
            ? `${w[0]} `
            : "",
        k = `${lead}${single(last) || last}`;
      got.set(k, (got.get(k) ?? 0) + 1);
    }
  const best = [...got].sort((a, b) => b[1] - a[1] || b[0].length - a[0].length)[0];
  return best ? best[0] : null;
}
export function spell(name: string, said: Sentence[], unit?: string): string {
  if (/^[A-Za-z]$/.test(name) && unit) {
    const w = LETTERS.find(
      ([w, u]) => w[0] === name.toLowerCase() && u.test(unit) && said.filter((s) => new RegExp(`\\b${w}s?\\b`, "i").test(s.text)).length > 1,
    );
    return w ? w[0] : name;
  }
  const thing = ofUnit(name, said);
  if (thing) return `${thing}, ${name}`;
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
const one = (w: string) =>
  /(?:species|series)$/.test(w)
    ? w
    : /ies$/.test(w)
      ? `${w.slice(0, -3)}y`
      : /(ches|shes|xes|sses)$/.test(w)
        ? w.slice(0, -2)
        : /[^su]s$/.test(w)
          ? w.slice(0, -1)
          : "";
/** More than one of them. */
export const many = (row: string) =>
  oddPlural(row) ??
  (row === "person"
    ? "people"
    : /(child)$/.test(row)
      ? `${row}ren`
      : /[^aeiou]y$/.test(row)
        ? `${row.slice(0, -1)}ies`
        : /(ch|sh|x|s)$/.test(row)
          ? `${row}es`
          : `${row}s`);

/* ---------------- how many, in the write-up's own words ---------------- */

const WORDS = [
    "",
    "one",
    "two",
    "three",
    "four",
    "five",
    "six",
    "seven",
    "eight",
    "nine",
    "ten",
    "eleven",
    "twelve",
    "thirteen",
    "fourteen",
    "fifteen",
    "sixteen",
    "seventeen",
    "eighteen",
    "nineteen",
  ],
  TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
/** A count under a hundred in words: "forty-eight". */
export const inWords = (n: number): string =>
  !Number.isInteger(n) || n < 1 || n > 99 ? String(n) : n < 20 ? WORDS[n]! : `${TENS[Math.floor(n / 10)]}${n % 10 ? `-${WORDS[n % 10]}` : ""}`;
const spelt = (n: number) => `(?:${n.toLocaleString("en-GB").replace(/,/g, ",?")}${n > 0 && n < 100 ? `|${inWords(n).replace("-", "[- ]?")}` : ""})`;
/** One of a plural, or nothing when the word isn't one. */
const ONE_OF = book({
  people: "person",
  children: "child",
  men: "man",
  women: "woman",
  mice: "mouse",
  leaves: "leaf",
  loaves: "loaf",
  knives: "knife",
  shelves: "shelf",
  sheep: "sheep",
  fish: "fish",
  species: "species",
  buses: "bus",
  minibuses: "minibus",
  viruses: "virus",
  campuses: "campus",
});
export const single = (w: string): string => ONE_OF[w] ?? one(w);
/** Words that are never what a row is: units, parts of a sum, and the words a sentence turns on. */
const NOT_ROWS =
  /^(?:times?|percent|percents|points?|marks?|degrees?|seconds?|minutes?|hours?|metres?|centimetres?|millimetres?|kilometres?|grams?|kilos?|kilograms?|litres?|millilitres?|pounds?|pence|newtons?|volts?|amps?|watts?|joules?|decibels?|miles?|calories|words?|figures?|numbers?|results?|others?|ways?|things?|parts?|kinds?|types?|sorts?|halves|thirds|quarters|occasions?|stages?|steps?|levels?|sizes?|bands?|columns?|rows?|tables?|graphs?|cases?|lots?|sets?|was|has|is|this|as|its|less|across|plus|versus|various|always)$/;
const TIMES = /^(?:years?|months?|weeks?|days?|terms?|nights?|evenings?|mornings?|afternoons?|seasons?|quarters?)$/;
/** The noun straight after a count: "48 people", "seven trade directories", "20 dried samples". */
const nounAfter = (rest: string): string => {
  const w =
    rest
      .toLowerCase()
      .match(/^(?:[ -]+[a-z][a-z'-]*){1,4}/)?.[0]
      .trim()
      .split(/\s+/) ?? [];
  for (const [i, q] of w.entries()) {
    if (
      i > 2 ||
      /^(?:of|in|on|at|to|for|from|by|with|and|or|per|the|a|an|out|more|fewer|less|were|was|had|have|did|are|is|which|that|who|times)$/.test(q)
    )
      return "";
    const s = single(q);
    if (s && s.length > 2 && !NOT_ROWS.test(q)) return s;
  }
  return "";
};
/** "Every night for five weeks" says how long it went on: its weeks aren't five of anything at each night. */
const LASTED = /\b(?:for|over|during|across|through(?:out)?)\s+(?:the\s+(?:first|last|next|whole)?\s*|about\s+|around\s+|nearly\s+|almost\s+)?$/i;
/** "Three 100 mm cubes at 7 days" and a column Cube of A, B and C: each row is a cube. The letters start again in every set, a set holds as many as the write-up says, and nobody did anything with them, as three raters would. */
function pieceOf(t: Table, words: string): string {
  const cs = t.cols.filter((c) => c.type === "group" && !c.made && c.levels && c.lv),
    at = (i: number, l: Col[]) => l.map((c) => c.lv![i]).join("|"),
    rows = [...Array(t.n).keys()].filter((i) => t.keep[i]);
  for (const c of cs) {
    const w = plainName(c.name).toLowerCase(),
      L = c.levels!;
    if (
      !/^[a-z]{3,14}$/.test(w) ||
      L.length < 2 ||
      L.length > 8 ||
      !L.every((l) => /^(?:[A-Za-z]|\d{1,2})$/.test(l)) ||
      PEOPLE.test(w) ||
      TIMES.test(many(w)) ||
      NOT_ROWS.test(many(w)) ||
      /^(?:rep\w*|run|trial|attempt|repeat|test|reading|measurement|group|block|set|batch|class|team|plot|site|round|go)$/.test(w)
    )
      continue;
    const rest = cs.filter((q) => q !== c),
      sets = new Set(rows.map((i) => at(i, rest))).size;
    if (!sets || new Set(rows.map((i) => at(i, cs))).size < rows.length || rows.length < sets * (L.length - 0.5)) continue;
    if (
      new RegExp(
        `(?<!\\bby )\\b${spelt(L.length)} (?:\\d+ ?[a-z]{1,2} )?(?:[a-z]+ ){0,2}${many(w)}\\b(?= (?:per|for|from|at|in|of|to|on|were|was)\\b|[,.;)])`,
        "i",
      ).test(words)
    )
      return w;
  }
  return "";
}
/** What the write-up counts this many of. "Five runs at each of four temperatures" is twenty runs. */
export function countedAs(n: number, said: Sentence[], groups: number[] = []): string {
  const got = new Map<string, number>(),
    put = (w: string, k: number) => {
      if (w) got.set(w, (got.get(w) ?? 0) + k);
    };
  if (n < 2) return "";
  const re = new RegExp(`(?<![\\w.,£$€-])${spelt(n)}(?=[ -]+[a-z])`, "gi");
  for (const s of said) {
    if (s.under === "table") continue;
    for (const m of s.text.matchAll(re)) put(nounAfter(s.text.slice(m.index + m[0].length)), 1);
    for (const g of new Set(groups))
      if (g > 1 && g < n && n % g === 0) {
        const a = new RegExp(`(?<![\\w.,-])${spelt(n / g)}(?=[ -]+[a-z])`, "gi");
        for (const m of s.text.matchAll(a)) {
          const rest = s.text.slice(m.index + m[0].length),
            before = s.text.slice(0, m.index),
            w = nounAfter(rest);
          if (
            w &&
            (/^(?:\W+[a-z'-]+){1,5}?\W+(?:each|every)\b/i.test(rest) ||
              (/\b(?:each|every|per)\b[^.;]{0,30}$/i.test(before) && !LASTED.test(before))) &&
            /* "Scored by three raters": the raters did it. */ !/\bby (?:the )?$/i.test(before)
          )
            put(w, 1);
        }
      }
  }
  return [...got].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "";
}
/** A heading for a column of names that has none: what the caption says the table is by, what the write-up counts this many of, or plain "Name". Empty when the cells aren't names. */
export function namesColumn(cells: string[], caption: string | undefined, said: Sentence[]): string {
  const full = cells.filter((c) => c.trim());
  if (
    !full.length ||
    full.filter((c) => /^[A-Za-z]/.test(c.trim())).length < full.length * 0.7 ||
    new Set(full.map((c) => c.toLowerCase())).size < full.length
  )
    return "";
  const up = (w: string) => w.charAt(0).toUpperCase() + w.slice(1),
    by = /\b(?:by|for each|at each|in each|from each|per)\s+([a-z]{3,}(?:\s[a-z]{3,})?)\s*(?:[,.;(]|$|\bin\b|\bat\b)/i.exec(caption ?? "")?.[1];
  if (by && !TIMES.test(by.toLowerCase().split(" ").pop()!) && !NOT_ROWS.test(by.toLowerCase())) return up(by.toLowerCase());
  const w = countedAs(full.length, said);
  return w && !TIMES.test(w) ? up(w) : "Name";
}
/** Words that number the goes themselves, so a row is one of them however often the numbers start again. */
const GOES = /^(?:run|trial|rep|repeat|replicate|reading|attempt|test|sample|measurement|go|visit|session)$/;
const repeats = (t: Table, c: Col) => {
  const v = [...Array(t.n).keys()]
    .filter((i) => t.keep[i] && has(c, i))
    .map((i) => (c.raw.length ? c.raw[i]!.toLowerCase() : c.num ? c.num[i]! : c.lv![i]!));
  return new Set(v).size < v.length;
};
/** Whether a word can be what one row is: not when it names a column whose values come round again, which is a group or a measurement. */
export function canBeRow(t: Table, word: string, said: Sentence[]): boolean {
  const w = word.toLowerCase().trim().split(/\s+/).pop() ?? "",
    base = single(w) || w;
  if (!base) return false;
  if (GOES.test(base)) return true;
  return !t.cols.some(
    (c) =>
      !c.made &&
      repeats(t, c) &&
      spell(plainName(c.name), said, c.unit)
        .toLowerCase()
        .split(/[^a-z]+/)
        .some((q) => q && (single(q) || q) === base),
  );
}

/** Stretches of time from short to long: a week has nights in it. */
const SPAN: Record<string, number> = {
  morning: 0,
  afternoon: 0,
  evening: 0,
  night: 0,
  day: 0,
  week: 1,
  month: 2,
  season: 3,
  term: 3,
  quarter: 3,
  year: 4,
};
/** What a row is under "Week" and "Night", where each night of each week has one: a night. Empty for any other table. */
export function nightOf(t: Table): string {
  const at = t.cols.flatMap((c) => {
      const w = plainName(c.name).toLowerCase().trim().split(/\s+/).pop() ?? "",
        k = single(w) || w;
      return !c.made && k in SPAN ? [{ c, k }] : [];
    }),
    [a, b] = at;
  if (at.length !== 2 || !a || !b || SPAN[a.k] === SPAN[b.k] || !repeats(t, a.c) || !repeats(t, b.c)) return "";
  const cell = (c: Col, i: number) => (c.raw.length ? c.raw[i]!.trim().toLowerCase() : String(c.num ? c.num[i] : c.lv![i])),
    rows = [...Array(t.n).keys()].filter((i) => t.keep[i] && has(a.c, i) && has(b.c, i));
  return new Set(rows.map((i) => `${cell(a.c, i)}|${cell(b.c, i)}`)).size === rows.length ? (SPAN[a.k]! < SPAN[b.k]! ? a.k : b.k) : "";
}

/** A heading as what one row is: "Participant id" is a person. */
export const nounOf = (name: string) => {
  const bare = name
    .replace(
      /^(response|participant|respondent|subject|customer|client|patient|order|user|session|record|sample|site|plot|test|trial|item|product|case|entry|submission)id$/i,
      "$1",
    )
    .replace(/\s+(id|no\.?|number|code|ref|name)$/i, "");
  return PEOPLE.test(bare) ? "person" : bare;
};
/** Whether the first column counts weeks, days or laps on by one, once each, so that a row is one of those. */
const inTurns = (t: Table): boolean => {
  const c = t.cols[0];
  return !!c?.num && t.n >= 6 && !!turnOf(c) && c.num.every((v, i) => Number.isInteger(v) && (!i || v === c.num![i - 1]! + 1));
};
/** What one row is: the label's own name, a column that numbers the rows, a file named for them, or a day. */
export function rowOf(t: Table, said: Sentence[]): string {
  const words = said.map((s) => s.text.toLowerCase()).join(" "),
    used = (w: string) => new RegExp(`\\b${w}s?\\b`).test(words);
  t.rowSaid = undefined;
  // A list whose names come round again isn't a list of those: thirty rows of six sites are not thirty sites.
  const label = t.cols.find((c) => c.type === "label");
  if (label && repeats(t, label)) t.rowName = "row";
  const numbering = /^(?:id|no\.?|number|code|ref|name|#|column \d+)$/i;
  if (t.rowName === "row" || numbering.test(t.rowName)) {
    const n = t.keep.reduce((a, k) => a + k, 0),
      sets = t.cols.filter((c) => c.type === "group" && !c.made).map((c) => c.levels!.length),
      all = [...sets, ...sets.flatMap((a, i) => sets.slice(i + 1).map((b) => a * b))];
    // "I measured 12 plants every week for 12 weeks": the rows are numbered 1 to 12 under Week, and each is a week.
    const w = inTurns(t) ? "" : countedAs(n, said, all) || (n !== t.n ? countedAs(t.n, said, all) : ""),
      when = t.cols.some((c) => c.type === "date" || TIMES.test(plainName(c.name).toLowerCase()));
    if (
      w &&
      (when || !TIMES.test(w)) &&
      (GOES.test(w) || !t.cols.some((c) => c.num && c.type === "number" && new RegExp(`\\b${many(w)}\\b`, "i").test(c.name)))
    ) {
      t.rowSaid = true;
      return w;
    }
  }
  if (t.rowName !== "row") return nounOf(t.rowName);
  const night = nightOf(t);
  if (night) return night;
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
  const piece = pieceOf(t, words);
  if (piece) return piece;
  // Rows aren't what a column counts, "Words remembered", nor the thing each group is one of: 32 runs in two hulls are not 32 hulls.
  const taken = (w: string) =>
    t.cols.some((c) =>
      c.num
        ? new RegExp(`\\b${many(w)}\\b${c.unit ? "" : `|\\b${w} [a-z]+s\\b`}`, "i").test(c.name)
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
/** What the groups of a small table are made of, where the write-up counts them: a column of pupils that adds up to the 54 it speaks of, or "54 pupils in three clubs". */
export function holdsOf(t: Table, said: Sentence[]): { n: number; what: string } | undefined {
  if (t.n < 2 || t.n > 12 || t.made) return undefined;
  for (const c of t.cols) {
    if (!c.num || c.type !== "number" || c.unit || c.dp || c.num.some((v) => !(v >= 1) || v % 1)) continue;
    const n = c.num.reduce((a, v) => a + v, 0),
      head = plainName(c.name).toLowerCase(),
      what = countedAs(n, said);
    if (!what || what === t.rowName) continue;
    if (head === what || head === many(what) || /^(?:n|no\.?|number|count|total|size|people|participants?|sample)\b|^number of\b/.test(head))
      return { n, what };
  }
  const re = new RegExp(
    `(\\d[\\d,]*) ([a-z]{3,})(?: were| was)? (?:in|across|split into|split between|divided into|from) (?:the |these )?${spelt(t.n)} (?:${esc(many(t.rowName))}|groups)\\b`,
    "i",
  );
  for (const s of said) {
    const m = re.exec(s.text),
      n = m ? Number(m[1]!.replace(/,/g, "")) : 0,
      what = m ? single(m[2]!.toLowerCase()) : "";
    if (n > t.n && what && !NOT_ROWS.test(m![2]!.toLowerCase())) return { n, what };
  }
  return undefined;
}

/** Words for people, however the write-up calls them: members, swimmers, patients, pupils. */
const FOLK =
    /^(?:person|child|man|woman|adult|pupil|student|boy|girl|teen|teenager|friend|classmate|volunteer|guest|staff|[a-z]{2,}(?:er|or|ist|ant|ent|ian))$/,
  NOT_FOLK =
    /^(?:number|letter|paper|computer|water|order|answer|flower|tower|river|power|winter|summer|quarter|corner|poster|filter|layer|container|meter|counter|printer|trainer|burger|cooler|heater|sensor|motor|factor|colour|floor|door|plant|event|percent|component|segment|experiment|treatment|apartment|current|moment|element|restaurant|comment|environment)$/;
const folk = (w: string) => FOLK.test(w) && !NOT_FOLK.test(w);
/**
 * What each mark of a small table is, when the name asked for is of something else. A row is an age band, and the
 * swimmers are the people in it: "3 swimmers, one mark each" is false. Their total is given where the table has it.
 */
export function rowNoun(t: Table, word: string, y: readonly string[], said: Sentence[]): { row: string; holds?: { col: Col; what: string } } | null {
  const label = t.cols.find((c) => c.type === "label") ?? t.cols.find((c) => (c.type === "group" || c.type === "order") && !repeats(t, c));
  if (!label || t.n < 2 || t.n > 12 || t.made || repeats(t, label)) return null;
  const last = (w: string) => {
      const q = w.toLowerCase().trim().split(/\s+/).pop() ?? "";
      return single(q) || q;
    },
    head = nounOf(plainName(label.name)).toLowerCase(),
    asked = last(word),
    own = last(head);
  if (!asked || own === asked || !/^[a-z][a-z -]{2,24}$/.test(head) || /^(?:name|names|label|item|row|id|code|initials|no|number|who)$/.test(own))
    return null;
  const row = [...head.split(" ").slice(0, -1), own].join(" "),
    size = t.cols.find((c) => {
      if (
        c === label ||
        !c.num ||
        c.type !== "number" ||
        c.unit ||
        c.dp ||
        y.includes(c.name) ||
        c.num.some((v, i) => t.keep[i] && !(v >= 1 && v % 1 === 0))
      )
        return false;
      const h = plainName(c.name).toLowerCase();
      return (
        /^(?:n|no\.?|number|count|size|people|participants?|sample|sample size)$|^number (?:of|in)\b/.test(h) ||
        last(h) === asked ||
        (!h.includes(" ") && folk(last(h)))
      );
    });
  if (size) {
    const h = last(plainName(size.name));
    return { row, holds: { col: size, what: folk(h) ? h : asked } };
  }
  const told = said.some(
      (s) =>
        s.under !== "table" &&
        [...s.text.matchAll(new RegExp(`(\\d[\\d,]*|[a-z]+) (?:[a-z]+ )?${esc(many(asked))}\\b`, "gi"))].some((m) => {
          const k = Number(m[1]!.replace(/,/g, ""));
          return k > t.n;
        }),
    ),
    same = countedAs(t.n, said) === asked;
  return !same && (told || (folk(asked) && !folk(own) && !PEOPLE.test(own))) ? { row } : null;
}
