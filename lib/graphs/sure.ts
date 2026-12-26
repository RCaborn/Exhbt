import { chancePart, chanceSaid, type About } from "./chance";
import { claimWords } from "./prove";
import { nullWords } from "./text";

/**
 * How sure a title is. "Maybe by chance" is the most important thing a student can say of a finding that didn't pass
 * its test, and a graph can't show it. So whatever shortens a title or puts another in its place keeps the words that
 * say how sure the finding is, and a title over a write-up that says the gap could be chance says so too.
 */

/** Where a second half begins: a comma, or a word that joins two findings. */
export const JOINTS = /[,;]\s|\s(?:and|while|but|so|yet|whereas|although|though)\s/gi;
/** A comma with no joining word after it: what follows hangs on what went before. */
const HANGS = /^[,;]\s(?!(?:and|while|but|so|yet|whereas|although|though)\s)/i;

const LUCK = "(?:chance|luck|a fluke|coincidence)",
  TELL = "(?:tell|say|know|be (?:sure|certain)|call|judge|prove)",
  CANT = "(?:can(?:no|['\u2019])t|could(?: not|n['\u2019]t)|cannot)";
/** "By chance", "just luck", "down to chance". What is said of a sure result is told apart by NOT_LUCK. */
const BY_LUCK = new RegExp(
    `\\b(?:by|be|been|was|is|or|just|only|pure|mere|simple|maybe|perhaps|down to|due to|a matter of|likely|probably|mostly|mainly|partly) (?:(?:just|only|pure|mere|simple|sheer) )?${LUCK}\\b`,
    "i",
  ),
  NOT_LUCK = /\b(?:not|never|hardly|unlikely|no|nor|rather than|more than|better than|beyond|above)\b[^,;.]*$|n['\u2019]t\b[^,;.]*$/i;
/** Words that hold back from a finding. "Could" is most often about what a thing is able to do, so it needs more beside it, and the month May has its capital. */
const HOLDS = [
  /\b(?:maybe|perhaps|possibly|probably|apparently|seemingly|arguably)\b/i,
  /\bmight\b/i,
  /\bmay\b(?!\s+\d)/,
  /\b(?:seem|appear)(?:s|ed)? to\b/i,
  /\bsuggest(?:s|ed)?\b/i,
  /\bcould (?:(?:just|still|well|easily|also|simply|all|only|even|equally|partly) )*(?:be (?:(?:just|only|all|down to|due to|from|by|because of|pure|partly|mostly|nothing but) )*(?:chance|luck|a fluke|coincidence|noise|scatter|random(?! \w)|wrong|why|the (?:reason|cause|weather|season|heat|time)|something else|other things)\b|have (?:been|come|had|caused|done|made|happened)\b|happen by\b|explain\b|account for\b)/i,
  /\b(?:un(?:sure|clear|certain|proven|proved|tested)|not (?:yet |at all |so |really )?(?:sure|clear|clearly|certain|proven|proved|settled|significant))\b/i,
  new RegExp(`\\b(?:hard|early|soon|impossible) to ${TELL}\\b`, "i"),
  new RegExp(`\\b(?:too (?:few|small|close|little|short|early|soon|noisy|rough|uneven|mixed)|not enough)\\b[^.;]{0,30}?\\bto ${TELL}\\b`, "i"),
  /\bno (?:real |clear |firm |hard |good |strong )*(?:proof|evidence|sign)\b/i,
  /\bno clear\b/i,
  new RegExp(
    `\\b(?:${CANT}|nobody can|no one can) (?:yet |really |quite )?(?:be (?:sure|certain)|say|rule|know|tell (?:if|whether|why|which|how|for sure|that|it|yet))\\b`,
    "i",
  ),
  /\binconclusive\b|\bwithin the margin of error\b|\b(?:small|tiny) (?:sample|trial)\b/i,
  new RegExp(
    `\\b(?:only|just) (?:a few|a handful|\\d+|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\\b(?: (?!of\\b)\\w+){0,2}? (?:took part|taking part|joined in|(?:were )?(?:tested|timed|asked|measured|surveyed)$|in each(?: \\w+)?$|(?:in a|per) (?:group|side|class|team|bed|tray|room)$)`,
    "i",
  ),
];
const byLuck = (s: string): boolean => {
  const m = BY_LUCK.exec(s);
  return !!m && !NOT_LUCK.test(s.slice(0, m.index));
};
/** Whether these words hold back from the finding they are about. */
export const cautious = (s: string): boolean => byLuck(s) || HOLDS.some((re) => re.test(s));

/** Of the end that is about to be cut off a title, the halves that say how sure it is, with whatever hangs on them. What stands before the first joint is never among them, so a whole title gives its closing doubts. */
export function heldBack(end: string): string {
  const at = [...end.matchAll(JOINTS)].map((m) => m.index);
  let on = false;
  return at
    .map((a, i) => end.slice(a, at[i + 1]))
    .filter((s) => (on = cautious(s) || (on && HANGS.test(s))))
    .join("");
}

/* ---------------- what the line about the test says ---------------- */

/** The gap is hardly likely to be chance. */
export const hardlyChance = (tested: string, title?: string, p?: About): boolean => chanceSaid(tested, title, p) === "hardly";
/** The gap the title speaks of could be chance: "the water gap could be chance" says nothing of a title about running times. */
export const couldBeChance = (tested: string, title?: string, p?: About): boolean => chanceSaid(tested, title, p) === "could";

/* ---------------- whether a title says one thing came out above another ---------------- */

/** "Slept under 7 hours", "more than half", "up to 20%": how high or how many, which says nothing of a gap. */
const LEVEL =
  /\b(?:more|less|fewer|higher|lower|longer|shorter|bigger|smaller|better|worse|faster|slower|older|younger|taller|heavier|lighter|further|earlier|later) than (?:about |just |only |nearly )?(?:half|a (?:third|quarter|fifth|tenth)|[\u00a3$\u20ac]?\d[\d.,]*|one|two|three|four|five|six|seven|eight|nine|ten)\b(?! (?:more|less|fewer|others?)\b)|\b(?:up|down) to\b/gi;
/** Words with an opposite that place a thing, and don't set it against another. */
const PLACES =
  /^(?:over|under|above|below|before|after|early|late|first|last|near|close|far|long|short|high|low|hot|cold|warm|cool|hard|soft|good|bad|new|old|young|fast|quick|quickly|slow|slowly|flat|round|rough|smooth|dry|wet|light|heavy|quiet|loud|bright|dim|thick|thin|dense|deep|shallow|wide|narrow|tall|strong|weak|happy|sad|reached|reaches|passed|passes|missed|misses|exceeded|worked|works|failed|fails|most)$/i;
const MOVED =
  /\b(?:differ(?:s|ed)?|changed|helped|helps|hurt|hurts|affected|harmed|trebled|tripled|quadrupled|saved|made (?:a|the|all the) (?:\w+ )?difference|sped up|slowed down)\b|\bbeats?\s+an?\s(?!min|sec)|\bwork(?:ed|s)(?=\s*(?:$|[,.;:])|\s+(?:best|better|well)\b)/i;
/** "Outsold", "came out on top", "knocked 0.3 seconds off", "was the noisiest": everyday ways to say that one thing came out ahead. And of a link: "sleep and marks went together". */
const AHEAD =
  /\bout(?:sold|sells?|scor(?:es?|ed)|perform(?:s|ed)?|ran|runs|did|does|grew|grows|last(?:s|ed)|paced|shone)\b|\bon top\b(?! of)|\btop(?:s|ped) (?:the|our) (?:list|table|poll|chart|vote)\b|\bboost(?:s|ed)\b|\b(?:gave|gives|got|had|was|is) (?:[\w'\u2019]+ ){0,4}?a (?:\w+ )?boost\b|\bknock(?:s|ed) .*\boff\b|\beased\b|\b(?:cheaper|cheapest|dearer|dearest|safer|safest|cleaner|cleanest|[a-z]{3,}ier)\b(?! than (?:it|they) looks?)|\b(?:was|were|is|are|came out|came|got|gave|made|had|took) (?:by far )?the (?!(?:rest|west|test|guest|latest|nearest|forest|interest|contest|harvest|chest|nest|earliest)\b)[a-z]{2,}est\b|\b(?:went|go|goes|moved?) (?:hand in hand|together)\b|(?<!\b(?:we|i|you|they|the|\d+) )\btracks?(?:ed)? (?!(?:by|for|over|at|in|on|with|from|down|and)\b)[a-z]|\b(?:linked|tied) (?:to|with)\b/i;
/** "The gain shrank to 4% once the hot week was left out": the title itself says there is less in it than there seemed. */
const LESSER =
  /\b(?:gap|rise|fall|drop|gain|lead|difference|effect|jump|increase|decrease|change|improvement|advantage|boost|link|benefit)s?\b[^.;,]{0,24}\b(?:shr[aiu]nks?|narrow(?:ed|s)|closed|closes|vanish(?:ed|es)|disappear(?:ed|s)|fad(?:ed|es)|went away|goes away|fell away|dwindled|melted)\b/i;
/** Two things level with each other: "rose as much as", and never "twice as much as" or "as much as 40%". */
const ALIKE =
  /(?<!\b(?:twice|half|times|thirds?|quarters?|not) )\bas (?:much|many|often|well|good|bad|fast|quickly|slowly|long|far|high|low|big|strong|hard|warm|hot|cold|likely) as\b(?! [\u00a3$\u20ac]?\d)|\bno (?:more|less|fewer|[a-z]+er)\b|\b(?:kept (?:pace|level|up) with|matched|level with)\b|(?<!\b(?:twice|half|times|thirds?|quarters?|fifths?|not|never|than) )(?<!n['\u2019]t \w+ )\bas (?:much|many|often|fast|quickly|slowly|long|far|high|low|big|strong|hard|warm|hot|cold)(?=$|[,.]| (?:in|on|at|with|without|for|when|after|before|under|among|either way|whether)\b)|\b(?:was|were|is|are|came out|scored|did|stayed|looked|about|much) (?:very |much |broadly |fairly |roughly )?(?:similar(?:ly)?|alike|equal|level|flat|identical)\b|\b(?:did|worked|scored|slept|sold|grew) (?:just )?as well\b|\b(?:barely|hardly|scarcely) (?!(?:any|half|an?|one|\d)\b)[a-z]+/i;
/** "The pupils who did not revise" are a group. What a thing did not do is a finding. */
const GROUPS = /\b(?:who|which|that|whose|where|when) (?:\w+ )?(?:did|do|does|had|has|have|was|were|is|are)(?: not|n['\u2019]t)\b(?: \w+)?/gi,
  DENIES =
    /\b(?:did|does|do|has|have|had|was|were|is|are|could|can|would)(?: not|n['\u2019]t)\b|\bcannot\b|\b(?:never|neither|nobody|nothing)\b|\bfailed to\b/i;
/** Whether a title says that one thing came out above another, or moved, as if that were settled. */
export function claimsGap(title: string): boolean {
  if (cautious(title)) return false;
  return title
    .replace(/\{[FS]\d+\}/g, "9")
    .replace(LEVEL, " ")
    .split(/[;:]\s|,?\s(?:but|while|yet|whereas|although|though)\s/i)
    .some((half) => {
      const t = half.replace(GROUPS, " ");
      return (
        !nullWords(t) &&
        !ALIKE.test(t) &&
        !DENIES.test(t) &&
        !LESSER.test(t) &&
        (claimWords(t).some((w) => !PLACES.test(w.word)) ||
          /(?<!\b(?:other|rather) )\bthan\b|\bthe most\b/i.test(t) ||
          MOVED.test(t) ||
          AHEAD.test(t))
      );
    });
}

/* ---------------- keeping it ---------------- */

/** What code adds to a title that is surer than the write-up. */
export const MAYBE = ", maybe by chance";
/** The title with the doubt right after the half that claims the gap: "Gum helped recall, maybe by chance, but four spat it out". Where both halves claim one, or the last does, it closes the title. */
export function doubted(title: string): string {
  const t = title.replace(/[.\s]+$/, ""),
    at = [0, ...[...t.matchAll(/,?\s(?:but|while|yet|whereas|although|though)\s|[;:]\s/gi)].map((m) => m.index), t.length],
    says = at.slice(1).map((e, k) => claimsGap(t.slice(at[k], e))),
    k = says.lastIndexOf(true),
    end = k < 0 || says.indexOf(true) !== k ? t.length : at[k + 1]!;
  return `${t.slice(0, end)}${MAYBE}${end < t.length ? `${/^\s/.test(t.slice(end)) ? "," : ""}${t.slice(end)}` : ""}`;
}
/** The words a doubt is made of. Where nothing else went from a title, only its doubt did. */
const DOUBTS = new Set(
  "maybe perhaps possibly probably apparently seemingly arguably may might could can can't cannot have has had been be is was were are by chance luck fluke coincidence only just still well easily also simply pure mere down due it this that which but though although yet so and not sure unsure clear clearly unclear certain uncertain proven unproven proved significant seem seems seemed appear appears appeared to likely too few small close little to tell say know no proof evidence sign real we nobody one the a of".split(
    " ",
  ),
);
const words = (s: string): string[] =>
    s
      .toLowerCase()
      .replace(/\u2019/g, "'")
      .match(/[a-z']+|\d[\d.,]*%?/g) ?? [],
  stem = (w: string) => (/\d/.test(w) ? w.replace(/[.,]$/, "") : w.slice(0, Math.max(4, w.length - 3)));
const BY_CHANCE = new RegExp(
    `(?:\\b(?:maybe|perhaps|possibly|probably|may|might|could)\\b[^,;]*?)?\\b(?:by |be |just |only |down to |due to )*${LUCK}\\b`,
    "gi",
  ),
  /* A doubt that isn't about chance: "it may be the weather". */ besides = (s: string): boolean => cautious(s.replace(BY_CHANCE, " "));
/**
 * `now` stands in the place of `was`. Where `was` held back and `now` doesn't, the doubt wins: the old title stands when
 * nothing but its doubt was taken out of it, and otherwise the new one is given the same words again. Where the line
 * about the test says that chance is hardly likely, only a doubt about something else is kept.
 */
export function keeping(was: string, now: string, tested = "", fits: (s: string) => boolean = () => true): string {
  if (!now || !cautious(was) || cautious(now)) return now;
  const sure = hardlyChance(tested);
  if (sure && !besides(was)) return now;
  const a = words(was).map(stem),
    b = words(now).map(stem),
    only = b.every((w) => a.includes(w)) && words(was).every((w) => DOUBTS.has(w) || b.includes(stem(w))),
    end = heldBack(was);
  if (sure && !only && !besides(end)) return now;
  const ways = [...(only ? [was] : []), ...(end ? [`${now}${end}`] : []), couldBeChance(tested) || byLuck(was) ? doubted(now) : `${now}, perhaps`];
  return ways.find(fits) ?? ways[0]!;
}
/** Whether two titles tell of the same thing: most of what the second one says is in the first. */
export const alike = (was: string, now: string): boolean => {
  const a = words(was).map(stem),
    b = [
      ...new Set(
        words(now)
          .filter((w) => !DOUBTS.has(w) && w.length > 2)
          .map(stem),
      ),
    ];
  return b.filter((w) => a.includes(w)).length * 2 >= b.length;
};
/** The line about the test cut to fit: its first words, and the clause that speaks of chance, which is never the one to go. */
export function testCut(tested: string, cut: string | undefined, fits: (s: string) => boolean): string | undefined {
  if (!chanceSaid(tested) || (cut && chanceSaid(cut))) return cut;
  const said = chancePart(tested, fits).split("; ")[0];
  if (!said) return cut;
  const heads = [...tested.matchAll(/[,;]\s/g)].map((m) => tested.slice(0, m.index)).filter((s) => !chanceSaid(s) && fits(`${s}; ${said}`));
  return heads.length ? `${heads.at(-1)}; ${said}` : said;
}
