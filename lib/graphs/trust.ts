import type { Checked } from "@/components/graphs/draw";
import { fill } from "@/components/graphs/draw/text";
import { plainName } from "./num";
import { countedAs, single } from "./reader";
import { claimsGap, couldBeChance, hardlyChance } from "./sure";
import { has, type Col, type Table } from "./table";
import type { Sentence } from "./text";

/**
 * Our own doubt: whether a gap between two averages could be chance, by the scatter of the readings behind them.
 *
 * The sum is the plain one, in facts.ts. A gap is unclear when it is smaller than twice its own standard error, and that
 * error is worked out from the scatter inside each group as if every reading stood by itself. Where readings hang
 * together the sum is wrong, and it can be wrong either way:
 *  - The same thing is in both groups. A person's jump off grass is set against the same person's jump off a mat, and how
 *    far one person differs from the next has nothing to do with it.
 *  - Several readings are of one thing. Five jumps by each of eight people aren't forty people.
 *  - The readings follow each other in time. One day is like the day before, and a quiet Monday is in both halves.
 * There it is neither printed nor asked about, and a write-up that ran a test of its own knows better than this does.
 */

/** A heading that says when. */
const WHEN =
  /^(?:\w+ )?(?:date|day|night|morning|afternoon|evening|week|month|term|season|quarter|year|hour|time|wk|yr)s?(?: (?:no\.?|number|tested|of \w+))?$/i;
/** What numbers the goes themselves or the lines of a file, and names nothing that could be measured again: unless a number comes round again inside a group. */
const GOES = /^(?:row|line|entry|record|reading|value|sample|measurement|trial|test|run|rep|repeat|replicate|go|attempt|index|order)$/i;
/** Numbers that stand for names: "Pupil no.", "ID". */
const NUMBERED = /^(?:#|id|no|number|code|ref)\b|(?:\b|_)(?:id|no|number|code|ref)\.?$/i;

/* ---------------- what the write-up says of its own design, and of its own test ---------------- */

/** "A future study could time each person twice" and "they weren't paired" say nothing of this study. */
const WISH = /\b(?:future|next time|another (?:study|time)|could|would|should|might|ideally|needs?|needed|sample size|chance of)\b/i,
  NOT = /(?:\b(?:not|no|none|nobody|nor|neither|never|hardly|without|rather than|instead of)|n['\u2019]t)\b[^,;]{0,60}$/i;
const meant = (said: string): boolean => {
  const before = said.slice(-240);
  return !WISH.test(before) && !NOT.test(before);
};
/** A design with a name, or words that say the same ones came back: "matched pairs", "their own controls", "once with and once without". */
const DESIGN =
  /\bpaired (?:design|data|samples?|differences?|comparisons?|tests?|t\b)|\bmatched[- ]pairs?\b|\brepeated[- ]measures?\b|\bwithin[- ](?:subjects?|participants?)\b|\bsigned[- ]rank\b|\bcross-?over (?:design|study|trial|test)\b|\bcounter-?balanced\b|\bown controls?\b|\b(?:compared|matched|judged|measured|set)\b[^.;]{0,40}\b(?:with|to|against) (?:themselves|itself|(?:their|its) (?:own|first|second|old|new))\b|\b(?:swapped|switched) (?:them |us )?(?:over|round)\b(?! to)|\bthen (?:they |we |everyone )?(?:swapped|switched)\b|\border of the (?:two|three|four|conditions?)\b|\b(?:each|every)\b[^.;,]{1,40}\b(?:cut|split|sawn|divided|halved)(?: up)?(?: in(?:to)? (?:half|halves|two)\b(?! (?:groups|teams|sets)\b)|(?<=halved))|\b(?:once|one time) (?:with|without|on|off|in|at|before|after|using|by|under|for|to)\b[^.;]{1,40}\b(?:once|one time|another time)\b|\bonce\b[^.;]{1,40}\band once (?!more|again)/gi;
const COUNT =
    "(?:\\d+|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|[a-z]+teen|(?:twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)(?:-[a-z]+)?)",
  FOLK =
    "(?:people|participants|volunteers|subjects|students|pupils|children|adults|friends|classmates|players|runners|swimmers|riders|drivers|cyclists|athletes|readers|listeners|testers|users|customers|shoppers|visitors|patients|members|workers|teachers|parents|dogs|cats|birds|horses|plants|seedlings|trees)";
/** What it was tried on: "each plant", "everyone", "the same twenty people", "twenty of us", "volunteers". */
const ONES = new RegExp(
  `\\b(?:(each|every|all)(?: of (?:the|these|those|us|them|my|our))?(?: the| my| our)?(?: ${COUNT}\\b)?|everyone|everybody|((?:the|these) same (?:${COUNT}|(?:${COUNT} )?(?:${FOLK}|class|team|group)))|(${COUNT} (?:of (?:us|them)|(?:[a-z]+ )?${FOLK})|${FOLK}|they))\\b`,
  "gi",
);
/** What was written down is no one that could come back. */
const NOTES =
  /^(?:scores?|readings?|times?|answers?|results?|questions?|measurements?|figures?|numbers?|values?|counts?|totals?|averages?|means?|marks?|graphs?|photos?)$/i;
const DID =
    /\b(?:was|were|did|do|does|had|has|have|took|ran|sat|went|came|made|got|gave|saw|wore|held|read|wrote|rode|drove|threw|swam|drank|ate|slept|[a-z]{2,}ed)\b/i,
  APART =
    /\b(?:others|other (?:half|ones|group)|the rest|either|half|halves|split|divided|different (?:people|set|group|ones?)|(?:only|just) one|one of (?:the|two|three|them)|toss|picked)\b/i,
  KEPT_ONE = /\b(?:average|mean|median|best|fastest|slowest|quickest)\b/i;
/** "I timed each person twice", "I had ten friends try both": the verb stands before them. */
const LED = /\b(?:[a-z]{2,}ed|gave|had|made|took|put|sent|let)\s+$/i,
  HAD_THEM = /\b(?:had|let|made|got|asked|watched|saw)\s+$/i,
  DO = /^ (?!(?:in|on|at|off|with|under|from|of|by|for)\b)(?:to )?[a-z]+ /i;
/** Ways to say that they did it in each of the groups, or more than once. "Both groups" are the ones themselves, shared out. */
const TO = "(?:with|without|in|on|off|at|under|after|before|using|by|from)",
  AGAIN = [
    /\bboth\b(?! (?:the )?(?:groups?|teams?|classes|halves|samples?|sexes|genders|sets)\b)/,
    /\bwith and without\b|\bbefore and after\b/,
    new RegExp(`\\b(?:twice|${COUNT} (?:times|goes|turns|tries|attempts))\\b(?! (?:as|an?|each|every|per|more|the)\\b)`),
    new RegExp(`\\bagain (?:${TO}|the next|an?|later|${COUNT})\\b`),
    new RegExp(`\\b(?:days?|weeks?|months?|hours?|minutes?|fortnight) later,? ${TO}\\b`),
    new RegExp(`\\bfirst ${TO}\\b[^.;]{1,60}\\b(?:then|later|afterwards|next|second)\\b[^.,;]{0,12}\\b${TO}\\b`),
    /\bone (?:day|week|month|morning|afternoon|evening|night|session|lesson)\b[^.;]{1,60}\bthe (?:next|other|following|second)\b/,
    /\bone (?:per|(?:in|on|with|for|at|under|from) each)\b/,
  ].map((r) => new RegExp(r.source, "gi"));
/** The same ones are in both groups: "each person tried both", "everyone was timed with and without music". `names` are the words that tell the groups apart, and what they are groups of. */
function inBoth(s: string, names: { of: string[]; each: string[][] } = { of: [], each: [] }): boolean {
  if ([...s.matchAll(DESIGN)].some((m) => meant(s.slice(0, m.index)))) return true;
  const low = s.toLowerCase(),
    is = (w: string | undefined, l: string[]) => !!w && l.includes(single(w) || w),
    kinds = [...names.of, "condition", "version", "setting", "treatment", "option", "method"];
  // Said the other way round: "both rooms were tried by everyone", "each person's two times", "the difference for each plant".
  const turned =
    /\bboth\b[^.;,]{1,50}\bby (?:each|every|all|everyone|everybody|the same)\b|\b(?:each|every) [a-z]+['\u2019]s? (?:two|three|both|pair)\b|\b(?:two|both|three) [a-z]+ (?:of|for|from) (?:each|every) ([a-z]+)|\bdifferences? (?:for|within) (?:each|every) ([a-z]+)/g;
  if (
    [...low.matchAll(turned)].some((m) => !is(m[1] ?? m[2], kinds) && !/^(?:group|day|week)$/.test(m[1] ?? m[2] ?? "") && meant(s.slice(0, m.index)))
  )
    return true;
  return [...s.matchAll(ONES)].some((m) => {
    const end = m.index + m[0].length,
      rest = s.slice(end, end + 110),
      noun = /^ ([a-z]+)/i.exec(rest)?.[1]?.toLowerCase(),
      few = !!m[3],
      came = !!m[2];
    if (m[1] && (NOTES.test(noun ?? "") || is(noun, [...names.of, ...names.each.flat()]))) return false;
    const sure = (at: number, said = "") => {
      const mid = rest.slice(0, at),
        before = s.slice(Math.max(0, m.index - 240), m.index),
        clause = `${/[^.,;:]{0,40}$/.exec(before)?.[0] ?? ""} ${mid}`;
      if (
        !(DID.test(mid) || (came && DID.test(before)) || (few ? HAD_THEM.test(before) && DO.test(mid) : LED.test(before))) ||
        /[;:]|\bthe same\b/i.test(mid) ||
        APART.test(clause) ||
        !meant(before + m[0] + mid)
      )
        return false;
      // "And both groups", "they were both": another thing is being said.
      if (
        /\b(?:and|but|so|while|as)\s*$/i.test(mid) ||
        (/^(?:both|each|every)/i.test(said) && /(?:,|\b(?:was|were|are|is|been))\s*$/i.test(mid)) ||
        (few && /\bfrom\s*$/i.test(mid))
      )
        return false;
      // Watered twice, or checked twice and averaged, is still one reading of each.
      return (
        !/^(?:twice|again)|(?:times|goes|turns|tries|attempts)$/i.test(said) ||
        (!KEPT_ONE.test(s) &&
          !/\b(?:was|were|been|got) (?!(?:tested|timed|measured|weighed|tried|asked|assessed|recorded|sampled|surveyed|interviewed|played|run|photographed)\b)[a-z]+(?:ed|en|t)\s*$/i.test(
            mid,
          ) &&
          !/\b(?:checked|marked|entered|typed|counted|copied|proofread|scored)\b[^,;]*$/i.test(clause))
      );
    };
    if (
      AGAIN.some((r) => [...rest.matchAll(r)].some((k) => sure(k.index, k[0]))) ||
      (came &&
        [
          ...rest.matchAll(
            /\b(?:later|again|back|returned|the (?:next|following|second) (?:day|week|month|time)|(?:every|each) time|both times)\b/gi,
          ),
        ].some((k) => /returned/i.test(k[0]) || sure(k.index)))
    )
      return true;
    if (
      [...rest.matchAll(/\b(?:each|every)(?: one)?(?: of the(?: two| three| four)?)? ([a-z]+)(?: ([a-z]+))?/gi)].some(
        (k) => (is(k[1]!.toLowerCase(), kinds) || is(k[2]?.toLowerCase(), kinds)) && sure(k.index, k[0]),
      )
    )
      return true;
    // Both groups by their names, one after the other: "each dog was walked in the morning and in the evening".
    if (few || names.each.length !== 2 || names.each.some((l) => !l.length)) return false;
    const at = names.each.map((l) => rest.toLowerCase().search(new RegExp(`\\b(?:${l.join("|")})`)));
    if (at.some((i) => i < 0)) return false;
    const [a, b] = [Math.min(...at), Math.max(...at)];
    return sure(a) && !APART.test(rest.slice(a, b)) && /\b(?:and|then|later|to)\b/i.test(rest.slice(a, b)) && !/\bor\b/i.test(rest.slice(a, b));
  });
}

const CHANCE =
    /\bp(?:[ -]?values?)?\s*(<=|<|=|>|\u2264|\u2265|was|is|of|under|below|over|above)?\s*(\d?\.\d+(?:e-\d+)?|\d(?:\.\d+)?\s?(?:e-\d+|[\u00d7x]\s?10\s?[\u207b^-]\S+))/gi,
  CUT = /\b(?:cut-?off|threshold|alpha|set (?:at|to)|significance level|level of significance)\b/i,
  TESTED = /\b(?:differ|gap|effect|result|test|statistic|correlat|associat|relation|higher|lower|more|less|fewer)/i;
/** What a sentence says a test of the write-up's own gave: true where the test was passed, false where it wasn't. A cut-off is no result. */
function passed(s: string, line = false): boolean | undefined {
  const cut = CUT.test(s),
    ps = [...s.matchAll(CHANCE)]
      .filter((m) => !WISH.test(s.slice(0, m.index)))
      .map((m) => ({ over: /^(?:>|\u2265|over|above)$/i.test(m[1] ?? ""), v: /[\u00d7x]/i.test(m[2]!) ? 0 : Number(m[2]) }))
      .filter((q) => !cut || ![0.05, 0.01, 0.001].includes(q.v)),
    said = line || TESTED.test(s) ? [...s.matchAll(/\bsignificant(?:ly)?\b/gi)].map((m) => s.slice(0, m.index)) : [];
  return ps.some((q) => !q.over && q.v <= 0.05) || said.some(meant) ? true : ps.length || said.some((b) => NOT.test(b)) ? false : undefined;
}
/** Read once for each write-up, and the few sentences that could say who did what once for each way to group them. */
const READ = new WeakMap<Sentence[], { ones: string[]; both: Map<string, boolean>; tests: { s: string; ok: boolean }[] }>();
function told(said: Sentence[]) {
  const was = READ.get(said);
  if (was) return was;
  const text = said.filter((s) => s.under !== "table").map((s) => s.text),
    now = {
      ones: text.filter((s) => s.search(DESIGN) >= 0 || s.search(ONES) >= 0),
      both: new Map<string, boolean>(),
      tests: text.flatMap((s) => {
        const ok = passed(s);
        return ok === undefined ? [] : [{ s, ok }];
      }),
    };
  READ.set(said, now);
  return now;
}

/* ---------------- what the file says ---------------- */

/** Whether every reading in these groups of rows stands by itself, as far as the table tells. `used` are the columns that were measured or that make the groups. */
function separate(t: Table, groups: number[][], used: string[], said: Sentence[]): boolean {
  const rows = groups.flat();
  if (groups.length < 2 || new Set(rows).size < rows.length) return false;
  const tally = (c: Col) => {
      const m = new Map<string, number[]>();
      groups.forEach((g, k) =>
        g.forEach((i) => {
          const w = has(c, i) ? (c.raw[i] ?? "").trim().toLowerCase() : "";
          if (w)
            (m.get(w) ??
              m
                .set(
                  w,
                  groups.map(() => 0),
                )
                .get(w)!)[k]!++;
        }),
      );
      return [...m.values()];
    },
    sum = (v: number[]) => v.reduce((a, b) => a + b, 0);
  const cols = t.cols
    .filter((c) => !c.made && !used.includes(c.name))
    .map((c) => {
      const word = plainName(c.name).trim().toLowerCase(),
        each = tally(c);
      return { c, word: single(word) || word, each, n: sum(each.map(sum)) };
    })
    .filter((q) => q.n >= rows.length * 0.8);
  // A number under "Time" may be how long something took. It says when only where it goes up down the file.
  const rises = (c: Col) => groups.every((g) => g.every((i, k) => !k || c.num![i]! >= c.num![g[k - 1]!]!)),
    when = (q: (typeof cols)[number]) => q.c.type === "date" || (WHEN.test(q.word) && (q.c.type !== "number" || rises(q.c)));
  const names = cols.filter((q) => !when(q) && !(GOES.test(q.word) && q.each.every((v) => v.every((k) => k < 2)))),
    oneEach = names.some((q) => q.c.type === "label" && q.each.length >= q.n * 0.95);
  // One reading at each step in time, or as many at each as at the next.
  if (!oneEach && cols.some((q) => when(q) && q.each.length > 2 && (q.n < q.each.length * 1.25 || q.each.every((v) => sum(v) === sum(q.each[0]!)))))
    return false;
  return !names.some(({ c, word, each, n }) => {
    if (each.length < 2 || each.length >= n * 0.9) return false;
    if (c.type === "label" || c.type === "order" || (c.type === "number" && NUMBERED.test(word))) return true;
    // Pupils 101 to 120 are names as much as numbers are, and only how they fall tells them from ages.
    if (c.type !== "group" && !(c.type === "number" && c.num!.every((v) => v === undefined || v === null || Number.isInteger(v)))) return false;
    // As many of each in every group, as where each bed is halved; bunches inside the groups, as four leaves of every plant; or the write-up counts them: "eight people".
    const cells = each.flat(),
      most = [...cells].sort((a, b) => cells.filter((x) => x === b).length - cells.filter((x) => x === a).length)[0]!,
      even = most > 0 && cells.filter((x) => x !== most).length <= Math.floor(cells.length / 10),
      bunched = each.every((v) => v.filter(Boolean).length === 1 && sum(v) > 1) && groups.some((_, k) => each.filter((v) => v[k]).length > 1);
    return even || bunched || countedAs(each.length, said) === word;
  });
}
/** Whether our own sum on these groups may be believed: the file and the write-up both have every reading stand by itself, and no test of the write-up's own says better. */
export function believable(t: Table, groups: number[][], cols: { y: string[]; by: string[] }, said: Sentence[], tested = ""): boolean {
  const by = t.cols.filter((c) => cols.by.includes(c.name)),
    called = groups.map((g) => by.map((c) => (c.raw[g[0]!] ?? "").toLowerCase().match(/[a-z]{3,}/g) ?? []).flat()),
    names = {
      of: by
        .flatMap(
          (c) =>
            plainName(c.name)
              .toLowerCase()
              .match(/[a-z]{3,}/g) ?? [],
        )
        .map((w) => single(w) || w),
      each: called.map((l, k) =>
        l.filter((w) => !/^(?:the|and|with|for|before|after|without)$/.test(w) && !called.some((o, j) => j !== k && o.includes(w))),
      ),
    };
  const { ones, both, tests } = told(said),
    key = JSON.stringify(names);
  if (!both.has(key))
    both.set(
      key,
      ones.some((s) => inBoth(s, names)),
    );
  if (both.get(key) || inBoth(tested, names) || hardlyChance(tested) || passed(tested, true)) return false;
  // A test that passed counts where it names what was measured, or where no other test there failed.
  const words = cols.y.flatMap(
      (n) =>
        plainName(n)
          .toLowerCase()
          .match(/[a-z]{4,}/g) ?? [],
    ),
    about = (s: string) => words.some((w) => s.toLowerCase().includes(w.slice(0, Math.max(4, w.length - 2))));
  return !tests.some((q) => q.ok && (about(q.s) || tests.every((x) => x.ok))) && separate(t, groups, [...cols.y, ...cols.by], said);
}

/** Whether any part of a title claims a gap: "lifted tips by 8%, and nobody minded" does. */
const claims = (title: string): boolean => claimsGap(title) || title.split(/,\s+and\s+/i).some(claimsGap);
/**
 * A title that claims a gap which could be chance never stands without those words in view. The doubt may be our own sum's or the write-up's, and it may have been
 * found on either picture (`loose`), since both are of the one gap. The person is asked, and until their title says it each picture does, at every size.
 */
export const warned = (g: Checked, loose: boolean): Checked =>
  g.recipe.unclear || !loose || !claims(fill(g.recipe.title, g.recipe)) ? g : { ...g, recipe: { ...g.recipe, unclear: true } };
/** What the person is asked where our own sum doubts the gap their title claims. Nothing where the line about the test has the same doubt: they are asked about that. */
export function ownDoubt(g: Checked): string | undefined {
  const title = fill(g.recipe.title, g.recipe);
  return g.recipe.unclear && claimsGap(title) && !couldBeChance(g.recipe.tested ?? "", title)
    ? `Your numbers say this gap could be chance. Is \u201c${title}\u201d still what you found?`
    : undefined;
}
