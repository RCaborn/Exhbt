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
/** What numbers the goes themselves or the lines of a file, and names nothing that could be measured again. */
const GOES = /^(?:row|line|entry|record|reading|value|sample|measurement|trial|test|run|rep|repeat|replicate|go|attempt|index|order)$/i;
/** Numbers that stand for names: "Pupil no.", "ID". */
const NUMBERED = /^(?:#|id|no|number|code|ref)\b|(?:\b|_)(?:id|no|number|code|ref)\.?$/i;

/* ---------------- what the write-up says of its own design, and of its own test ---------------- */

/** "A future study could time each person twice" and "they weren't paired" say nothing of this study. */
const WISH = /\b(?:future|next time|another (?:study|time)|could|would|should|might|ideally|needs?|needed|sample size|chance of)\b/i,
  NOT = /(?:\b(?:not|no|none|nor|neither|never|hardly|without|rather than|instead of)|n['\u2019]t)\b[^,;]{0,60}$/i;
const meant = (before: string): boolean => !WISH.test(before) && !NOT.test(before);
const DESIGN =
  /\bpaired (?:design|data|samples?|differences?|comparisons?|tests?|t\b)|\bmatched[- ]pairs?\b|\brepeated[- ]measures?\b|\bwithin[- ](?:subjects?|participants?)\b|\bsigned[- ]rank\b|\bonce (?:with|without|on|off|in|at|before|after|using|by|under|for|to)\b[^.;]{1,40}\bonce\b/gi;
const EACH =
    /\b(?:each|every|everyone|everybody|all|the same (?:\d+|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|[a-z]+teen|twenty|thirty|forty|fifty|people|pupils|students|participants|volunteers|children|adults|players|runners|patients|customers))\b/gi,
  BOTH = /\bboth\b|\bwith and without\b|\bbefore and after\b/gi;
const DID =
  /\b(?:was|were|did|do|does|had|has|have|took|ran|sat|went|made|got|gave|saw|wore|held|read|wrote|rode|drove|threw|swam|drank|ate|slept|[a-z]{2,}ed)\b/i;
/** The same ones are in both groups: "each person tried both", "everyone was timed with and without music". "Everyone in both groups" did nothing twice. */
const inBoth = (s: string): boolean =>
  [...s.matchAll(DESIGN)].some((m) => meant(s.slice(0, m.index))) ||
  [...s.matchAll(EACH)].some((m) => {
    const end = m.index + m[0].length,
      rest = s.slice(end, end + 70);
    return [...rest.matchAll(BOTH)].some((k) => {
      const mid = rest.slice(0, k.index);
      return DID.test(mid) && !/[;:]|\bthe same\b/i.test(mid) && meant(s.slice(0, end) + mid);
    });
  });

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
/** Read once for each write-up. */
const READ = new WeakMap<Sentence[], { both: boolean; tests: { s: string; ok: boolean }[] }>();
function told(said: Sentence[]) {
  const was = READ.get(said);
  if (was) return was;
  const text = said.filter((s) => s.under !== "table").map((s) => s.text),
    now = {
      both: text.some(inBoth),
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
  const names = cols.filter((q) => !when(q) && !GOES.test(q.word)),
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
  const { both, tests } = told(said);
  if (both || inBoth(tested) || hardlyChance(tested) || passed(tested, true)) return false;
  // A test that passed counts where it names what was measured, or where no other test there failed.
  const words = cols.y.flatMap(
      (n) =>
        plainName(n)
          .toLowerCase()
          .match(/[a-z]{4,}/g) ?? [],
    ),
    names = (s: string) => words.some((w) => s.toLowerCase().includes(w.slice(0, Math.max(4, w.length - 2))));
  return !tests.some((q) => q.ok && (names(q.s) || tests.every((x) => x.ok))) && separate(t, groups, [...cols.y, ...cols.by], said);
}

/**
 * A picture doesn't argue with the title over it. Where our own sum doubts a gap and the title claims it, the words come
 * off the picture and the person is asked, unless the write-up has the same doubt and they were asked about that.
 */
export function unargued(g: Checked): { g: Checked; asks?: string } {
  const { unclear, ...recipe } = g.recipe,
    title = fill(recipe.title, recipe);
  if (!unclear || !claimsGap(title)) return { g };
  return {
    g: { ...g, recipe },
    ...(couldBeChance(recipe.tested ?? "", title) ? {} : { asks: `Your numbers say this gap could be chance. Is \u201c${title}\u201d still what you found?` }),
  };
}
