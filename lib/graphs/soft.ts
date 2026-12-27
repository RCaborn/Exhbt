import type { Settled } from "./card";
import { book } from "./num";
import { cautious, heldBack, JOINTS } from "./sure";

/**
 * A title may not say one thing made another happen when the write-up itself says nobody was compared,
 * or that something else changed as well. Then the verb is softened to what was seen: "The course made
 * our gardeners grow more" becomes "Our gardeners grew more after the course".
 */
const ALONE =
  /\b(?:no|without an?|without any|had no|have no|lacked an?|not have an?|wasn['\u2019]t an?|was not an?|isn['\u2019]t an?|didn['\u2019]t (?:have|use) an?|never had an?) (?:[a-z]+ )?(?:comparison|control)(?: (?:group|class|bed|plot|sample|site|week|arm|set|team|ward|room))?s?\b|\b(?:nobody|no one|no-one|nothing|none|no other [a-z]+|no [a-z]+ (?:who|that) [a-z' ]{3,30}) (?:[a-z',]+ ){0,6}(?:to compare|to set (?:it|them|this) against|for comparison)\b|\b(?:can(?:no|['\u2019])t|could(?: not|n['\u2019]t)) (?:be (?:sure|certain) (?:it|that|the)|say (?:that |for sure |whether |if )*(?:it|the [a-z]+|this) (?:was|did|caused|made)|(?:rule|ruled) out|separate|tell (?:whether|if|which|how much))/i;
const TOO =
  /\b(?:something|other things?|things|much) (?:else )?(?:also )?(?:changed|could have changed|may have|might have|could have)\b|\balso (?:changed|moved|started|switched|went (?:up|down)|got (?:[a-z]+er)|opened|closed)\b|\b(?:changed|moved|started|opened|closed|arrived|came in) (?:too|as well|at the same time|in the same (?:week|month|year|term|summer)|that same (?:week|month|year|term|summer))\b|\bthe (?:second|third|next|later|following|last|new|after) (?:summer|winter|week|month|year|term|season|half|period|day|visit|round) was (?:also |much |a lot |far )?(?:[a-z]{3,}er|more [a-z]+|less [a-z]+)\b/i;
/** "I also asked if they played an instrument, but nearly everyone did, so there was nothing to compare": a side question, and not the work. */
const ASIDE = /\b(?:I|we) also (?:asked|checked|recorded|noted|collected|looked at|wrote down|wondered)\b/i;
const seen = new WeakMap<Settled, boolean>();
export function uncompared(m: Settled): boolean {
  let q = seen.get(m);
  if (q === undefined) {
    q = m.sentences.some((s) => s.under !== "table" && !ASIDE.test(s.text) && (ALONE.test(s.text) || TOO.test(s.text)));
    seen.set(m, q);
  }
  return q;
}

const PAST = book({
  grow: "grew",
  sleep: "slept",
  run: "ran",
  eat: "ate",
  drink: "drank",
  feel: "felt",
  get: "got",
  go: "went",
  read: "read",
  write: "wrote",
  sell: "sold",
  spend: "spent",
  do: "did",
  swim: "swam",
  make: "made",
  give: "gave",
  take: "took",
  lose: "lost",
  win: "won",
  keep: "kept",
  hold: "held",
  rise: "rose",
  fall: "fell",
  hit: "hit",
  cut: "cut",
  put: "put",
  see: "saw",
  find: "found",
  leave: "left",
  bring: "brought",
  buy: "bought",
  think: "thought",
  teach: "taught",
  ride: "rode",
  drive: "drove",
  fly: "flew",
  throw: "threw",
  know: "knew",
  speak: "spoke",
  break: "broke",
  come: "came",
  sit: "sat",
  stand: "stood",
  say: "said",
  tell: "told",
  hear: "heard",
  meet: "met",
  pay: "paid",
  send: "sent",
  bend: "bent",
  build: "built",
  burn: "burned",
  learn: "learned",
  shrink: "shrank",
  sink: "sank",
  sing: "sang",
  set: "set",
  let: "let",
  have: "had",
  be: "were",
  stay: "stayed",
  drop: "dropped",
  stop: "stopped",
  step: "stepped",
  jog: "jogged",
  plan: "planned",
  spot: "spotted",
  skip: "skipped",
  nap: "napped",
  chat: "chatted",
});
const past = (v: string) => PAST[v] ?? (/e$/.test(v) ? `${v}d` : /[^aeiou]y$/.test(v) ? `${v.slice(0, -1)}ied` : `${v}ed`);
/** A verb done to something, and what the thing itself then did. */
const ITSELF: Record<string, string> = book({
  cut: "fell",
  cuts: "fell",
  reduced: "fell",
  reduces: "fell",
  lowered: "fell",
  lowers: "fell",
  lifted: "rose",
  lifts: "rose",
  raised: "rose",
  raises: "rose",
  boosted: "rose",
  boosts: "rose",
  increased: "rose",
  increases: "rose",
  pushed: "rose",
  improved: "improved",
  improves: "improved",
  slowed: "slowed",
  slows: "slowed",
  doubled: "doubled",
  doubles: "doubled",
  halved: "halved",
  halves: "halved",
  trebled: "trebled",
  shrank: "shrank",
});
const SUBJECT = book({ us: "we", me: "I", them: "they", him: "he", her: "she" });
const LEAD = /^(?:The|Our|A|An|My|Their|His|Her|Your|Its|New|Old|One|Two|Three|[A-Z][a-z]+ing)\b/,
  cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const many = (n: string) => /^(?:we|they|you)$/i.test(n) || /(?:[^su]s|people|children|men|women|mice|leaves)$/i.test(n);

/** The title with its cause taken out, or null when it claims none that can be turned. */
export function softened(title: string, text = ""): string | null {
  // "Music" is "music" in the middle of a title, unless the write-up always gives it a capital.
  const low = (n: string) => {
    const w = n.split(" ")[0]!;
    return LEAD.test(n) || new RegExp(`(?<![A-Za-z])${w.toLowerCase().replace(/[^a-z']/g, "")}(?![A-Za-z])`).test(text)
      ? n.charAt(0).toLowerCase() + n.slice(1)
      : n;
  };
  const s = title.trim().replace(/\.$/, "");
  // "Music made runners quicker, maybe by chance": the doubt is about all of it, so it stays at the end.
  const doubt = [...s.matchAll(JOINTS)].map((m) => m.index).find((k) => heldBack(s.slice(k)) === s.slice(k));
  if (doubt) {
    const q = softened(s.slice(0, doubt), text);
    return q && `${q}${s.slice(doubt)}`;
  }
  const made =
    /^(.{3,40}?) (?:made|makes|helped|helps|let|got|caused|drove|pushed) ((?:our |the |my |their |all |most |[a-z]+ of )?(?:[a-z'-]+ )??[a-z'-]+?) (?:to )?((?:[a-z]+ ){0,1}?)([a-z]+)( (?:more|less|fewer|better|worse|longer|further|farther|faster|slower|higher|lower|earlier|later|sooner|harder|deeper|louder|quieter|taller|heavier|lighter)\b.*)$/i.exec(
      s,
    );
  const be =
    /^(.{3,40}?) (?:made|makes|got|kept|keeps) ((?:our |the |my |their |all |most )?[a-z' -]+?) ((?:[a-z]{2,}(?:er|ier)|more [a-z]+|less [a-z]+|better|worse)\b.*)$/i.exec(
      s,
    );
  const who = (n: string) => cap(SUBJECT[n.toLowerCase()] ?? n);
  if (made && !/^(?:more|less|much|even|far|a|the|our|no|any)$/i.test(made[4]!) && !/er$/.test(made[4]!) && !many(made[4]!))
    return `${who(`${made[2]}${made[3] ? ` ${made[3].trim()}` : ""}`)} ${past(made[4]!.toLowerCase())}${made[5]} after ${low(made[1]!)}`;
  if (be) {
    const n = who(be[2]!);
    return `${n} ${n === "I" ? "was" : many(n) ? "were" : "was"} ${be[3]} after ${low(be[1]!)}`;
  }
  const did =
    /^(.{3,40}?) (?:really |clearly |greatly |more than )?(cuts?|reduce[ds]|lower(?:ed|s)|lift(?:ed|s)|raise[ds]|boost(?:ed|s)|increase[ds]|pushed|improve[ds]|slow(?:ed|s)|double[ds]|halve[ds]|trebled)(?: up| down)? ((?:the |our |my |their |all |most )?(?!by\b|from\b|to\b|in\b)[a-z][a-z' -]*?)((?: (?:by|from|to|in|on|at|for|among|during) .*)?)$/i.exec(
      s,
    );
  // "Fast tempo lifted happiness more than major key did": the thing moved more after one than after the other.
  const two = did && /^(.+?) (more|less|further) than (.+?)(?: (?:did|does|do|has|had))?$/i.exec(`${did[3]}${did[4] ?? ""}`);
  if (did && two && ITSELF[did[2]!.toLowerCase()])
    return /\b(?:more|less|than|and|but)\b/i.test(two[1]!)
      ? null
      : `${who(two[1]!)} ${ITSELF[did[2]!.toLowerCase()]} ${two[2]!.toLowerCase()} after ${low(did[1]!)} than after ${low(two[3]!)}`;
  if (did && /\b(?:more|less|than|and|but|while|when|as|so|which|that|who|did|does)\b/i.test(did[3]!)) return null;
  if (did && ITSELF[did[2]!.toLowerCase()]) return `${who(did[3]!)} ${ITSELF[did[2]!.toLowerCase()]}${did[4] ?? ""} after ${low(did[1]!)}`;
  return null;
}
/** What still says that one thing did it, once the verbs that can be turned have been. "May have made" says no such thing. */
export const claimsCause = (title: string): string | null => {
  const m = CAUSED.exec(title);
  return m && !cautious(title.slice(0, m.index)) ? m[0] : null;
};
const CAUSED =
  /\b(?:cuts?|reduce[ds]|lower(?:ed|s)|lift(?:ed|s)|raise[ds]|boost(?:ed|s)|increase[ds]|improve[ds]|slow(?:ed|s)|help(?:ed|s)|drove|drives|made|makes)\s+(?:(?:the|our|my|their|its|his|her|all|most|every|us|them|people)\b|[a-z]{3,}s\b)/i;

const NUM = "(?:\\{[FS]\\d+\\}|[£$€]?\\d[\\d,]*(?:\\.\\d+)?%?)",
  PART = `,? ?(?:\\b(?:and|but)\\b )?(?:\\b(?:reaching|hitting|passing|topping|ending|peaking|averaging|scoring|finishing|landing|getting|with|to|at|by|from|of|for|on|in|over|under|above|below|past)\\b )+(?:(?:about|around|almost|nearly|just|only|over|under|up|down|to|a|an|the|its|average|total|mean|peak|high|low|top|record|all|some|more|less|than)\\b ?)*${NUM}(?: ?(?:%|°C|°F|[a-zA-Zµ²³/]{1,3}|percent|per cent|points?|minutes?|hours?|seconds?|days?|weeks?|years?|metres?|marks?|grams?|people)\\b)?(?: (?:a|an|per|each) [a-z]+)?`;
/**
 * A title whose only fault is a number, without it: "Kiln B overtook Kiln A, reaching 388" is still true as
 * "Kiln B overtook Kiln A". Nothing comes back when the number is what the title is about, or when a doubt would go with it.
 */
export function withoutNumber(title: string): string | null {
  const end = "(?=$|[,;:]| (?:after|when|once|while|in|on|with|by|to|and|but|for|than|as|at|from|during|since|until|over)\\b)",
    one = new RegExp(PART + end, "i"),
    num = new RegExp(NUM);
  let s = title.replace(new RegExp(` \\((?:[^()]*?)${NUM}[^()]*\\)`, "g"), "");
  for (let k = 0; k < 4 && num.test(s); k++) {
    const q = s.replace(one, "");
    if (q === s) return null;
    s = q;
  }
  s = s
    .replace(/\s+/g, " ")
    .replace(/\s+([,;:.])/g, "$1")
    .replace(/[\s,;:]+$/, "")
    .trim();
  return num.test(s) ||
    s === title ||
    s.split(" ").length < 3 ||
    (cautious(title) && !cautious(s)) ||
    /\b(?:to|at|by|from|of|for|and|but|with|than|the|a|an|was|were|is|are|had|has|gave|took|made|got|cost|measured|weighed|averaged|reached|scored|only|about|nearly|just|out)$/.test(
      s,
    )
    ? null
    : s;
}
