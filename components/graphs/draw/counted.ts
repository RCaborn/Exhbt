import { SPOKEN } from "./text";
/**
 * A count said once in view isn't said again. Over a graph stands "64 students, one dot each.", so the line about the test under it, "64 students, 32 per group; the gap could be chance",
 * says only the rest: "32 per group; the gap could be chance." Where that line can't lose its count, the one over the graph says what a dot is: "One dot per student.", or "Each dot is an average."
 */
const ONES = "one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(
    " ",
  ),
  TENS = "twenty thirty forty fifty sixty seventy eighty ninety".split(" ");
/** Any count from two up, in figures or in words: "64", "1,204", "sixteen", "forty-two". */
const N = `(?:\\d[\\d,]*|(?:${TENS.join("|")})(?:-(?:${ONES.slice(0, 9).join("|")}))?|${[...ONES.slice(1)].reverse().join("|")})`,
  W = "\\p{L}[\\p{L}'\u2019-]*";
const value = (t: string): number => {
  if (/^\d/.test(t)) return Number(t.replace(/,/g, ""));
  const [a, b] = t.toLowerCase().split("-"),
    k = TENS.indexOf(a!);
  return k < 0 ? ONES.indexOf(a!) + 1 : (k + 2) * 10 + (b ? ONES.indexOf(b) + 1 : 0);
};
const stem = (w: string): string => {
    const t = w.toLowerCase().replace(/['\u2019]s?$/, "");
    return /^(?:people|person)$/.test(t)
      ? "person"
      : /^child/.test(t)
        ? "child"
        : t
            .replace(/ies$/, "y")
            .replace(/(ss|sh|ch|x)es$/, "$1")
            .replace(/(?<!s)s$/, "");
  },
  wordsOf = (t: string): string[] => t.match(new RegExp(W, "gu")) ?? [];
/** Units are measured and never counted. Days and hours can be either, so what a row is called decides for those. */
const UNITS = new RegExp(`^(?:${Object.values(SPOKEN).join("|")})$`, "i");
type Count = { n: number; of: string };
/** A number that could be a count: no part of a name, no "week 6", and no share or size. */
const COUNT = `(?<![\\p{L}\\d.,\u00a3$\u20ac-])(${N})(?![\\d.,]*\\d|\\s?[%\u00b0\u00d7-])`;
/** Every count in some words: the number, and the first word of what is counted. "250 ms", "5 of 6" and "one dot" have none. */
const countsIn = (t: string, rows: ReadonlySet<string>): Count[] =>
  [...t.matchAll(new RegExp(`${COUNT}\\s+(${W})`, "giu"))].flatMap((m) => {
    const n = value(m[1]!),
      of = stem(m[2]!);
    return n > 1 && of.length > 2 && !SMALL.has(m[2]!.toLowerCase()) && (rows.has(of) || !UNITS.test(m[2]!)) ? [{ n, of }] : [];
  });
/** Small words that a clause of nothing but counts may have. */
const SMALL = new Set(
  "a an the of in on at to for from per each every and or with against both all more less fewer times than were was had have out only just".split(
    " ",
  ),
);
/** What may follow "64 students" and still open a line when the count has gone: "in one school", "over two days", "measured at noon", "before and after". */
const PLACE = "in|on|at|over|across|from|during|through",
  AFTER = `(?:(?:${PLACE}) (?!(?:total|all|each|every|turn|pairs|both)\\b)|before and after\\b|each ${W}ed\\b|${W}(?:ed|wn|ept|ilt|ut) (?:${PLACE}|before|after|with|into|by|under|to|twice|once|again)\\b)`;
/** Another count of the same things, its noun left to the first one: "and 21 in 7D". */
const SHARED = new RegExp(`(?:\\band|[,;]) (?!(?:19|20)\\d\\d\\b)${N} (?:${PLACE}|with|without|of|for|who|did|didn['\u2019]t|were|was|had)\\b`, "iu");
/** A clause that leans on the words before it can't lose them. */
const LEANS = /\b(?:others?|the rest|them|they|those|it|its|their)\b/i;

/** The line over a graph and the line about the test, with each count in one of them. `rows` is what one row and several are called, `names` what is written on the picture for its scale and its groups, `view` every other sentence in view, and `mark` what a mark is where it isn't one reading. */
export function counted(
  over: string,
  test: string,
  rows: readonly string[],
  names: readonly string[],
  view: readonly string[],
  mark = "",
): { over: string; test: string } {
  const row = new Set(rows.flatMap(wordsOf).map(stem)),
    own = new Set([...row, ...names.flatMap(wordsOf).map(stem)]),
    inOver = countsIn(over, row),
    others = view.flatMap((t) => countsIn(t, row)),
    has = (l: readonly Count[], c: Count) => l.some((q) => q.n === c.n && q.of === c.of);
  // "64 students." and "62 students shown." say nothing else, so where the line about the test has the count, they go. "301 readings without thin cloud." says which.
  const bare = inOver.length === 1 && !over.includes(", ") && wordsOf(over).every((w) => w === "shown" || row.has(stem(w))),
    seen = bare ? others : [...inOver, ...others];
  let line = test;
  const all = line.split(/([,;:]\s+|\.\s+(?=\S))/),
    stay: { t: string; sep: string }[] = [];
  // A clause of nothing but counts that stand elsewhere in view goes whole, unless what is left leans on it: "10 areas; the others".
  for (let i = 0; i < all.length; i += 2) {
    const t = all[i]!,
      nums = [...t.matchAll(new RegExp(`${COUNT}(?:\\s+(${W}))?`, "giu"))],
      known = nums.length > 0 && nums.every((m) => has(seen, { n: value(m[1]!), of: stem(m[2] ?? "") })),
      rest = wordsOf(t.replace(new RegExp(`${COUNT}\\s+${W}`, "giu"), " "));
    if (!known || !rest.every((w) => SMALL.has(w.toLowerCase()) || own.has(stem(w)))) stay.push({ t, sep: all[i - 1] ?? "" });
  }
  if (!(stay[0] && stay[0].t !== all[0] && LEANS.test(stay[0].t))) line = stay.map((q, i) => (i ? q.sep : "") + q.t).join("");
  // "301 readings on 43 nights, folded onto one cycle", under "301 readings, one dot each."
  const m = new RegExp(`^(${N}) ((?:${W} )+?)(?=${AFTER})`, "iu").exec(line),
    of = m ? wordsOf(m[2]!) : [];
  if (m && has(seen, { n: value(m[1]!), of: stem(of[0]!) }) && of.every((w) => row.has(stem(w)))) {
    const left = line.slice(m[0].length);
    if (left.split(/\s+/).length > 2 && !LEANS.test(left.split(/[,;:.]/)[0]!) && !SHARED.test(left)) line = left;
  }
  const again = !!inOver[0] && has([...countsIn(line, row), ...others], inOver[0]),
    one = new RegExp(`^${N} ([^.,<]+), one (${W}) (each|for each [^.,<]+)((?:, [^.<]+)?)\\.$`, "iu").exec(over),
    // What a mark is for is what was counted: 37 teachers' dashes along six statements are the teachers', whatever a row is called.
    theirs = one && rows[0] ? wordsOf(one[1]!).at(-1)! : "",
    per =
      theirs && !row.has(stem(theirs)) && stem(theirs) !== theirs.toLowerCase()
        ? stem(theirs) === "person"
          ? "person"
          : theirs.toLowerCase().replace(/(?:ies|(?:ss|sh|ch|x)es|s)$/i, (e) => (e === "ies" ? "y" : e.length > 1 ? e.slice(0, -2) : ""))
        : rows[0];
  return {
    over: !again
      ? over
      : bare
        ? ""
        : mark && /\b(?:average|median)s?\.$/.test(over)
          ? mark
          : one && rows[0]
            ? one[3] === "each" || rows.some((w) => one[3]!.toLowerCase() === `for each ${w.toLowerCase()}`)
              ? `One ${one[2]} per ${per}${one[4]}.`
              : /* A dash for each answer, in rows that are the statements. */ `One ${one[2]} ${one[3]}${one[4]}.`
            : over,
    test: line,
  };
}

/** What may follow a later number where the first count is the whole of it: "12 a lamp", "32 per group". Time isn't what was counted, unless the rows are weeks. After "30 springs; the others broke" the 30 are a part. */
const EACH = /^(?:an?|per|each|every)$/i,
  TIME = /^(?:days|nights|weeks|months|years|terms)$/i,
  PARTED = /\b(?:others|the rest|the remainder|remaining)\b/i;
/** The count that opens the line about the test, on its own: "603 orders" of "603 orders over four weeks before and after; no control group". Nothing where it would be a part and read as the whole, "35 evenings before, 28 after", or where it counts time. */
export function countAlone(test: string, rows: readonly string[]): string {
  const m = new RegExp(`^(${N}) ((?:${W} ){0,2}?${W})(?=$|[,;:.]| ${AFTER})`, "iu").exec(test);
  if (!m || value(m[1]!) < 2) return "";
  const row = new Set(rows.flatMap(wordsOf).map(stem)),
    of = wordsOf(m[2]!),
    last = of[of.length - 1]!,
    rest = test.slice(m[0].length),
    many = (w: string) => stem(w) !== w.toLowerCase();
  if (
    !many(last) ||
    of.some((w) => SMALL.has(w.toLowerCase()) || /^(?:before|after)$/i.test(w)) ||
    ((UNITS.test(last) || TIME.test(last)) && !row.has(stem(last))) ||
    PARTED.test(rest)
  )
    return "";
  // Another number that may be of the same things makes the first a part. A year, "12 a lamp" and "four weeks" don't.
  return [...rest.matchAll(new RegExp(`${COUNT}(?:\\s+(${W}))?`, "giu"))].every(([, n, w]) =>
    w ? EACH.test(w) || (many(w) && stem(w) !== stem(last) && !SMALL.has(w.toLowerCase())) : /^(?:19|20)\d\d$/.test(n!),
  )
    ? m[0]
    : "";
}
