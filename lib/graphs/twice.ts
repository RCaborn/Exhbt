import { REDONE, whenOf } from "@/components/graphs/draw/order";
import { isMonth, wordsOf } from "./alike";
import { parseDay, squash } from "./num";
import type { Copied } from "./plan";

/**
 * A line may join two dots only when they are one thing measured twice. Between two groups of people, or between two
 * different things, its length means nothing: a channel's politics joined to its crime. `twice` says yes only when it
 * is sure, from the two names, and then from what the write-up says was done to each row. Everything else is two sides
 * from nothing, which is never wrong.
 */
const bare = (s: string): string => squash(s.replace(/\([^)]*\)/g, " ").replace(/[,;:.]+(?=\s|$)/g, " ")).toLowerCase();
/** Words that place a measurement before or after another of the same thing. */
const STAGE =
  /\b(?:before|after(?:wards?)?|pre|post|baseline|follow-?up|start(?:ing)?|beginning|end(?:ing)?|finish|first|second|third|last|final|initial|original|rough|draft|re-?(?:audit|test|run|count|survey|check|visit|measured?|scan|edit|cut|mix|shoot|sit)(?:ed)?|revised|redrawn|rewritten|redesign(?:ed)?|earlier|early|later?|then|now|today|old|new|current|previous|next|this|past|mended|repaired|updated|improved|corrected|unchanged|changed)\b/;
/** The same, and as often the name of a kind of person or thing: "Early risers" and "Late risers", "Old houses" and "New houses". */
const LOOSE =
  /^(?:early|late|old|new|current|first|second|third|last|this|past|next|today|now|then|start|end|starting|ending|unchanged|changed|rough|draft)$/;
/** What a person makes in goes, by the word that closes its name: a first sketch and a last one, an old mix and a new one. "Cut A" and "Cut B" may be two joints of meat, so a letter or a number doesn't make one of these. */
const MADE = /^(?:cut|edit|mix|sketch|mock-?up|layout|proof|essay|poster|logo|script|storyboard|demo|pattern|menu|page|app|leaflet|plan)$/;
const NOT = /\b(?:no|not|without|none|off|un\w{4,}|bare|empty|plain|standard|usual|normal|untreated|control)\b/,
  HAS = /\b(?:with|on|added|adding|plus|treated)\b/;
/** Kinds that come in goes of one thing: cycle 1 and cycle 2, model A and model B. A school, a class or a group isn't one. */
const GO =
  /^(?:version|v|model|draft|design|cycle|round|audit|test|trial|try|attempt|go|lap|run|wave|phase|stage|visit|session|reading|measurement|survey|count|check|scan|take|prototype|iteration|build|release|edition|week|day|month|term|semester|quarter|year|season|night|morning|evening|period|time|pass|sprint|race|match|game|leg|half|set|rep|dose|step|level|temperature|speed|setting)$/;
const FOLK =
  /\b(?:people|persons?|men|women|man|woman|boys?|girls?|males?|females?|adults?|child(?:ren)?|teen\w*|students?|pupils?|graduates?|parents?|mothers?|fathers?|patients?|staff|workers?|nurses?|teachers?|members?|users?|customers?|visitors?|residents?|voters?|owners?|tenants?|drivers?|cyclists?|runners?|players?|smokers?|drinkers?|speakers?|readers?|listeners?|\w+goers?|households?|families|schools?|class(?:es)?|groups?|teams?|sites?|towns?|cities|countries|regions?|areas?|streets?|farms?|shops?|houses?|homes?|hospitals?|wards?|companies|firms?|aged?|ages|year ?olds?|over ?\d+s|under ?\d+s|non-?\w+ers|starters|leavers|risers|locals|others?|rest)\b/;
/** What each row is when the two columns are two groups' answers to it. */
const ASKED =
  /^(?:questions?|statements?|answers?|responses?|reasons?|topics?|themes?|subjects?|situations?|activit(?:y|ies)|items?|categor(?:y|ies)|causes?|barriers?|bands?|factors?|options?|opinions?|uses?|types?|kinds?|groups?|parts?)$/i;
/** What a row is when a write-up can say it was measured both ways. */
const ONE =
  /^(?:person|people|participant|volunteer|student|pupil|patient|player|runner|rower|swimmer|cyclist|athlete|subject|child|adult|dog|cat|horse|cow|sheep|animal|bird|mouse|rat|knee|leg|arm|hand|eye|ear|tooth|plant|leaf|tree|seedling|room|house|home|street|road|site|plot|field|sample|specimen|bar|beam|battery|cell|phone|car|bike|machine|engine|recipe|page|tune|song|clip|image|text|driver|listener|reader|user|member|worker|nurse|teacher|musician|singer|typist|gamer|baby|infant|egg|solution|soil|well|pond|stream|river)s?$/i;

const isWhen = (s: string): boolean => {
  const w = s.split(" ");
  return (
    !!parseDay(s) ||
    /^(?:fy ?)?(?:1[5-9]|20)\d\d(?:\s*(?:-|\u2013|\/|to)\s*\d{2,4})?s?$/.test(s) ||
    /^\d{1,2}[:.]\d\d(?: ?[ap]m)?$|^\d{1,2} ?[ap]m$/.test(s) ||
    (w.length <= 4 && w.some((x) => isMonth(x))) ||
    /^(?:in |by |on )?(?:mon|tues|wednes|thurs|fri|satur|sun)days?$|^(?:spring|summer|autumn|winter|morning|afternoon|evening|night|midday|noon|dawn|dusk|weekdays?|weekends?|term ?time|holidays?)(?: (?:1[5-9]|20)\d\d)?$/.test(
      s,
    )
  );
};
/** "Cycle 1" is a cycle and 1; "Model B" a model and b; "200 m" and "20 °C" a number and its unit. */
const numbered = (s: string): { of: string; n: string; unit: boolean } | null => {
  const w = /^(.*[a-z])\s*(?:\b(\d+(?:\.\d+)?)|\s([a-e]|i{1,3}|one|two|three|four))$/.exec(s);
  if (w) return { of: w[1]!.trim(), n: (w[2] ?? w[3])!, unit: false };
  const u = /^(\d+(?:\.\d+)?)\s*([^\d\s][^\d]{0,14})$/.exec(s);
  return u ? { of: u[2]!.trim(), n: u[1]!, unit: true } : null;
};
const isGo = (of: string): boolean => {
  const l = of.split(" ").at(-1)!;
  return GO.test(l) || GO.test(l.replace(/s$/, ""));
};
const stems = (s: string): string[] =>
  wordsOf(s)
    .filter((w) => !w.small && w.w.length > 2)
    .map((w) => w.w.replace(/(?:ing|ed|es|s)$/, ""));

/** The two names alone settle it: two times, two goes, two settings of one number, or a thing with and without the same thing. */
function namesSay(a: string, b: string): boolean {
  if (!a || !b || a === b) return false;
  if (isWhen(a) && isWhen(b)) return true;
  const x = numbered(a),
    y = numbered(b);
  if (x && y && x.of === y.of && x.n !== y.n && x.unit === y.unit && !/\d|^(?:and|to|or|%|per ?cent)|\bover\b|\bup\b|\bolder\b/.test(x.of))
    return x.unit
      ? !/^(?:year|people|persons?|students?|pupils?|children|jobs?|hours?|bedrooms?|cars?)\b/.test(x.of)
      : isGo(x.of) && !/^year$/.test(x.of);
  const folk = FOLK.test(a) || FOLK.test(b),
    when = (s: string) => {
      const m = STAGE.exec(s)?.[0];
      return m && (!LOOSE.test(m) || s === m || isGo(s.split(" ").at(-1)!) || MADE.test(s.split(" ").at(-1)!)) ? m : "";
    },
    p = when(a),
    q = when(b);
  if (p && q && p !== q && (!folk || /^(?:before|after|pre|post)/.test(p) || /^(?:before|after|pre|post)/.test(q))) return true;
  // "Baseline" and "Re-audit", "Survey" and "Re-survey".
  if (!folk && (REDONE.test(a) || REDONE.test(b)) && whenOf([a, b])) return true;
  if ((/^(?:before|pre)\b/.test(a) && !folk) || (/^after\b/.test(b) && !folk)) return true;
  if (folk) return false;
  // "Old form" and "New form" are two versions of the one thing. "Old houses" and "New houses" are two lots of houses.
  const one = (s: string) =>
      /^(old|older|new|newer|current|existing|previous|original|updated|revised|redesigned) (?:the )?([a-z][a-z -]*[a-rt-z]|[a-z -]*ss)$/.exec(s),
    v = one(a),
    w = one(b);
  if (v && w && v[2] === w[2] && v[1] !== w[1]) return true;
  // "No radio" and "Radio on", "Cache off" and "Cache on", "Bare soil" is no "Soil with straw" unless a word is shared.
  const A = stems(a.replace(NOT, " ").replace(HAS, " ")),
    B = stems(b.replace(NOT, " ").replace(HAS, " ")),
    shared = A.some((w) => B.includes(w)) || (A.length > 0 && !B.length) || (B.length > 0 && !A.length),
    na = NOT.test(a),
    nb = NOT.test(b);
  if (na !== nb && shared) return true;
  return (/\badd(?:ed|ing)\b/.test(b) && na) || (/\badd(?:ed|ing)\b/.test(a) && nb);
}

/** What the write-up says was done to each row: "Each dog was tested twice", "a paired t-test", "on the same leg". */
function toldTwice(p: Pick<Copied, "across" | "rowIs"> & { rows?: Copied["rows"] }, text: string): boolean {
  const is = p.rowIs.trim().toLowerCase(),
    one = is.split(" ").at(-1) ?? "";
  if (!ONE.test(one) || (p.rows ?? []).length < 4) return false;
  const names = p.across.map((x) => bare(x.name));
  if (names.some((n) => stems(n).some((w) => stems(is).includes(w)))) return false;
  const who = `(?:${one.replace(/s$/, "")}|person|participant|volunteer|subject|one|of them)`,
    S = squash(text).split(/(?<=[.!?])\s+/);
  return S.some(
    (s) =>
      new RegExp(
        `\\beach (?:${who})\\b[^.]{0,40}\\b(?:twice|two (?:tests?|trials?|goes|tries|runs|visits|times|ways|conditions|readings)|both)\\b|\\b(?:the|on the|for the) same (?:${one}|leg|arm|hand|person|day's sample)\\b|\\b(?:one|a) (?:test|go|trial|run|visit) (?:with|in|for|under) each\\b|\\b(?:${who}|people|all of them)s?\\b[^.]{0,30}\\btwice\\b(?!\\s+(?:as|the|a|that|more)\\b)|\\btwice, once\\b|\\bpaired\\b|\\bwithin-(?:subjects?|participants?)\\b|\\brepeated[- ]measures\\b|\\bcross-?over\\b|\\bagainst (?:itself|themselves|himself|herself)\\b`,
        "i",
      ).test(s) && !/\b(?:un|not )paired\b/i.test(s),
  );
}

/** Whether the two numbers of each row are one thing measured twice. `text` is the write-up. */
export function twice(p: Pick<Copied, "across" | "rowIs"> & { rows?: Copied["rows"] }, text = ""): boolean {
  if (p.across.length !== 2) return false;
  const [a, b] = p.across.map((x) => bare(x.name)) as [string, string];
  if (ASKED.test(p.rowIs.trim().split(" ").at(-1) ?? "") && (FOLK.test(a) || FOLK.test(b)) && !/\b(?:before|after)\b/.test(a + " " + b)) return false;
  return namesSay(a, b) || toldTwice(p, text);
}
