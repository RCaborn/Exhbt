import { cap, low, squash } from "./kit";
import type { Col } from "../table";

/** A column that says whether something happened, in "yes" and "no" or in 1 and 0, with a name for each that a reader can take in: "Dead" and "Alive", "Goal" and "No goal". */
export type YesNo = { yes: string; no: string; of: (i: number) => string | null };
const ON = /^(?:yes|y|true|t|1(?:\.0+)?)$/i,
  OFF = /^(?:no|n|false|f|0(?:\.0+)?)$/i,
  /** What a 1 means can't be told from a heading as wide as these. */ WIDE =
    /^(?:outcome|result|status|state|condition|fate|type|group|class|code|flag|value|label|category|treatment|answer|response)$/i,
  /** A side, a season or a sex is no ending. */ KIND = /^(?:male|female|sex|gender|left|right|treated|control|winter|summer|weekend|home|away)\b/i,
  OTHER: Record<string, string> = { dead: "Alive", died: "Lived", alive: "Dead", survived: "Died", passed: "Failed", failed: "Passed" };
/** "Window open" is untrue of a window that was not open, and "Dog on lead" of no dog on a lead: the "not" goes where a person would say it. */
function without(head: string): string | null {
  const s =
    /^(.+) (open|shut|closed|locked|present|on|off|full|empty|fitted|installed|worn|lit|finished|completed|returned|paid|occupied|ready|in use)$/.exec(
      head,
    );
  if (s && !/(?:ly|\b(?:very|too|fairly|quite|rather|being|half|part|self|the|a))$/.test(s[1]!)) return `${cap(s[1]!)} not ${s[2]}`;
  // "Lives with parents" is something a person does, and "Born in Leeds" something they are.
  const does = /^(lives|works|walks|cycles|drives|drinks|eats|smokes|plays|owns|uses|wears|likes|wants|needs|goes|has)( .+)?$/.exec(head);
  if (does) return `Does not ${does[1] === "goes" ? "go" : does[1] === "has" ? "have" : does[1]!.slice(0, -1)}${does[2] ?? ""}`;
  const p = /^(\S+)(?: \S+)? (?:on|in|at|under|near|with|by|over|inside|outside) \S/.exec(head);
  return !p
    ? null
    : /(?:ed|en|ing|rn|nt|id|ept|ade)$/.test(p[1]!) && !/(?:garden|kitchen|screen|plant|tent|building)$/.test(p[1]!)
      ? `Not ${head}`
      : `No ${head}`;
}
export function yesNo(c: Col, bare = true): YesNo | null {
  const V = [...new Set(c.raw.map(squash).filter(Boolean))];
  if (V.length !== 2) return null;
  const y = V.find((v) => ON.test(v)),
    n = V.find((v) => OFF.test(v)),
    head = low(squash(c.name.replace(/[_.]+/g, " ").replace(/\s?\([^)]*\)|\?$/g, ""))).replace(/^(?:is|was|has|had|did|if)\s/, "");
  if (y === undefined || n === undefined || !head || WIDE.test(head) || KIND.test(head) || (!bare && /\d/.test(y))) return null;
  const noun = !/(?:ed|en|ied|ive|ead|ent|t|ful)$/.test(head) || /(?:goal|hit|plant|nest|fruit|rust|infestation)$/.test(head),
    yes = cap(head),
    no = OTHER[head] ?? without(head) ?? (noun ? `No ${head}` : `Not ${head}`);
  return { yes, no, of: (i) => (ON.test(squash(c.raw[i] ?? "")) ? yes : OFF.test(squash(c.raw[i] ?? "")) ? no : null) };
}
/** A 0 or a 1 under one of these is a place in an order, an amount or a code, and no answer to "was it there?". */
const COUNTS =
  /^(?:day|night|week|month|year|hour|minute|time|step|stage|phase|round|trial|visit|period|wave|session|block|lap|lag|order|rank|dose|level|score|grade|rating|points?|stars?|size|length|depth|height|width|weight|mass|speed|temp\w*|ph|charge|spin|bit|digit|input|output|gate|channel|cluster|arm|batch|set|plate|room|floor|zone|ward|region|site|plot|team|player|person|number|no|count|total|amount|value|version|model|id|index|x|y|z|n|k|a|b|c)\b|\b(?:id|no|number|count|score|level|rate|index|per|version|code|group|type|class|status)$/i;
const PERSON =
    /(?:^|\s)(?:smoker|drinker|driver|member|user|owner|carer|worker|parent|student|veteran|graduate|commuter|beginner|swimmer|runner|player|vegetarian|vegan|citizen|resident|tenant|volunteer|customer|subscriber|manager|speaker)$/,
  STATE =
    /(?:^|\s)(?:won|online|open|full|empty|sunny|rainy|cloudy|windy|wet|dry|pregnant|correct|late|early|sick|ill|well|asleep|awake|happy|international|national|local|rural|urban|coastal|bilingual|single|native|organic)$|^(?:on|off|playing|running|working|raining|snowing)$/;
/** What the two halves of a 0 and 1 column are called, "No posters" and "Posters", or null where the heading doesn't say what was there. */
export function thereOrNot(head: string, levels: readonly string[]): { 0: string; 1: string } | null {
  if (levels.length !== 2 || !levels.includes("0") || !levels.includes("1")) return null;
  const h = low(squash(head.replace(/[_.]+/g, " ")));
  if (!/^[a-z][a-z' -]{2,}\??$/.test(h) || h.split(" ").length > 4 || COUNTS.test(h) || /^(?:how|which|what|when|where)\b/.test(h)) return null;
  const q = yesNo({ name: h, raw: [...levels] } as unknown as Col),
    own = h.replace(/\?$/, "").replace(/^(?:is|was|has|had|did|if|any)\s(?:an? )?/, "");
  if (!q) return null;
  if (PERSON.test(own)) return { 0: `Not ${/^[aeiou]/.test(own) ? "an" : "a"} ${own}`, 1: cap(own) };
  if (/^(?:has|had|any)\s/.test(h)) return { 0: `No ${own}`, 1: cap(own) };
  if (without(own)) return { 0: without(own)!, 1: cap(own) };
  return { 0: STATE.test(own) ? `Not ${own}` : q.no, 1: q.yes };
}
