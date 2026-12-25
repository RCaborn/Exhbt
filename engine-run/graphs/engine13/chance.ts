import type { Copied } from "./plan";

/**
 * What a line says of chance: that the gap could be chance, or that chance is hardly likely. It is read clause by
 * clause, because "not significant so it may be chance" and "unlikely to be chance" share most of their words, and because
 * a doubt counts against a title only where its own clause speaks of the title's gap. "Can't rule out the weather" and
 * "too few to say why" are doubts about a cause, and say nothing here.
 */

/** What the graph is of, to tell "the height difference" and "not significant for boys" from the title's own gap. */
export type About = Partial<Pick<Copied, "measure" | "unit" | "rowIs" | "rowsAre" | "strong">> & { kind?: string; rows?: { name: string }[] };

const NOT = "(?:\\b(?:not|never|hardly|cannot|nor|without|unable|too \\w+(?: a \\w+)?)\\b|n['\u2019]t\\b)",
  CANT = "(?:can(?:no|['\u2019])t|could(?: not|n['\u2019]t)|cannot|can not)",
  TELL = "(?:tell|say|know|be (?:sure|certain)|call|judge|prove|show)";
/** "A chance of rain" isn't luck, noise from a road is a cause, and people are put in groups at random. */
const LUCK =
  "(?:(?:random|natural|normal|sampling) (?:chance|variation|noise|scatter|error)|(?:chance|luck|a fluke|coincidence)(?![ ](?:of|to)\\b)|random(?:ness)?(?![ ]\\w)|noise(?![ ](?:from|in|of|outside|level)))";
/** A word for the gap itself, which says nothing of whose gap it is. */
const GAP =
  "(?:gap|difference|rise|fall|drop|gain|lead|change|result|effect|increase|decrease|improvement|loss|finding|jump|shift|link|dip|saving|advantage|correlation|relationship|boost)s?";
const RULE = "(?:rul(?:e|ed|es|ing) out|exclud(?:e|ed|es|ing))",
  FEW = "(?: \\S+){0,4}?",
  BARS = "(?:error bars?|(?:confidence )?intervals?|standard errors?)",
  ON = "(?: (?!(?:not|never|hardly|barely|nearly|almost|scarcely)\\b)\\w+){0,5}?",
  MARGIN = "(?:the |our |its |that |a )?(?:\\w+ )?margins? of (?:\\w+ )?error",
  rx = (...l: string[]) => new RegExp(l.join("|"), "i");
/** Doubts with a "not" in them, or with one that is about something else than chance itself: read first. */
const HELD = rx(
  `${NOT}[^,;.]{0,50}?\\b${RULE}${FEW} ${LUCK}`,
  `\\b${LUCK} (?:\\w+ )?(?:not|never|cannot|can['\u2019]t|\\w+n['\u2019]t)(?: \\w+){0,3}?[ ]${RULE}`,
  `\\b${CANT} (?:really |yet )?${TELL}\\b[^,;.]{0,24}?(?:\\bnot|n['\u2019]t|\\bfrom|\\bif|\\bwhether)\\b[^,;.]{0,24}?\\b${LUCK}`,
  `(?:\\b(?:no|not|nothing|little|hardly|never)|n['\u2019]t)(?: any)? (?:more|bigger|larger|better|greater|higher|further|different) (?:than|from)${FEW} ${LUCK}`,
  `(?<!\\b(?:than|above|beyond|from) )\\bwhat (?:\\S+ ){1,4}?(?:by|from) ${LUCK}`,
  "(?<!\\b(?:not|than|only) )\\b(?:insignificant|non-?significant)\\b",
  `\\b(?:almost|nearly|close to|approach(?:ed|es|ing)) (?:\\w+ )?significan(?:t|ce)\\b`,
  `(?:\\b(?:no|not|never|nor|neither|nothing|without|short of|far from|too \\w+ to (?:be|reach))|n['\u2019]t)(?: (?!(?:only|just|test|tested|check|checked|work|worked|look|looked|measure|sure|whether|if)\\b)\\w+){0,5}?[ ]significan(?:t|ce|tly)\\b(?![ ]at (?:the )?(?:1\\b|0\\.1\\b|0?\\.0?01))`,
  `\\bno (?:\\w+ )?evidence (?:of|for) (?:a |any )?(?:\\w+ )?${GAP}\\b`,
  `\\b${LUCK} (?:\\w+ )?(?:could|may|might) (?:\\w+ )?(?:explain|account for|be behind)\\b`,
  `\\b(?:hard|difficult|impossible) to ${TELL} (?:if|whether)\\b[^,;.]{0,24}?\\b${LUCK}`,
  `\\bno clear (?:\\w+ ){0,2}?${GAP}\\b`,
  "\\bnot (?:a )?clear\\b(?!(?: \\w+)?,? (?:why|how|which|what|if|whether|who|that|from|where|when))",
  "\\bnot clearly\\b",
  `(?<!not )\\b(?:within|inside|smaller than|less than|no (?:bigger|more|larger|greater) than) ${MARGIN}`,
  `\\b${BARS}${ON} overlap`,
  `(?<!\\b(?:no|not|without) )\\boverlapping ${BARS}`,
  `\\binterval${ON} (?:includes?|cross(?:es)?|spans?|contains?|covers?|straddles?) (?:zero|0\\b|nothing|no )`,
  "(?<!not )\\binconclusive\\b",
  `\\b(?:too (?:few|small|close|little|short|noisy|rough)\\b[^.;]{0,30}?|not enough\\b[^.;]{0,20}?)\\bto ${TELL}\\b(?=\\s*(?:$|[,;.)])| (?:for (?:sure|certain)|either way|much|more|anything|yet|(?:it|that)(?=\\s*(?:$|[,;.)]))|(?:that )?(?:it|the ${GAP})\\S* (?:is|was) real|from ${LUCK}|(?:of |there(?:['\u2019]s| is) )?(?:a|any|the) (?:\\w+ )?${GAP}|(?:if|whether) (?:it|this|that|there|the ${GAP})\\S*(?: is| was)? (?:a )?(?:real|${GAP}|${LUCK}))\\b)`,
);
/** Chance is hardly likely. The "not" governs chance itself: no "so", "may" or "significant" stands between them. */
const HARDLY = rx(
  `\\b(?:unlikely|hardly|scarcely|never|rather than|beyond|above|too (?:big|large|wide|strong|clear|great|steady|steep|many)(?: a \\w+)? (?:to|for))\\b(?:(?!\\b(?:test|rul|exclud|so|and|may|could|might|significant|enough))[^,;.]){0,40}?\\b${LUCK}`,
  `\\b${LUCK} (?:can(?:no|['\u2019])t|cannot|could(?: not|n['\u2019]t)) (?:\\w+ )?(?:explain|account for)`,
  `(?:(?<!\\b(?:might|may) )\\b(?:not|nor|cannot)|n['\u2019]t)(?: (?:just|only|simply|merely|purely|all|be|been|being|have|happen|happened|come|down|up|due|to|by|from|a|an|the|matter|result|of|likely|look|looks|seem|like|put|explained|expected|think|believe|it|it['\u2019]s|is|was|mere|pure|sheer|simple|probably|arise|about|really|easily))* ${LUCK}`,
  "\\bno (?:fluke|coincidence|accident)\\b",
  "(?<!\\b(?:not|hardly|barely|n['\u2019]t) )\\b(?:clear of|well (?:above|below)|exclud(?:es?|ed|ing)|(?:do(?:es)?|did)(?:n['\u2019]t| not) (?:include|cross|contain|span|reach|touch)) (?:zero|0(?![.\\d])|no (?:difference|effect|change))",
  `\\b(?:more|bigger|larger|better|greater|higher) than${FEW} ${LUCK}`,
  `\\b${RULE}(?: \\w+){0,2}?[ ]${LUCK}`,
  `\\b${LUCK} (?:is|was|can be|has been|seems?|looks?) (?:\\w+ ){0,2}?(?:unlikely|${RULE})`,
  `\\b${BARS}(?: \\S+){0,4}?[ ](?:do|did|does)(?:n['\u2019]t| not| never) (?:\\w+ )?overlap`,
  `\\b(?:outside|beyond|bigger than|larger than|more than|wider than|greater than|not within) ${MARGIN}`,
);
/** The plain ways of saying that it could be chance. */
const COULD = rx(
  `\\b(?:could|may|might|can) (?:\\w+ly )?(?:(?:just|still|well|also|all|only|even|have|be|been|come|happen|happened|arise|arisen|down to|due to|from|by|pure|mere|simple|a matter of|the result of|put down to|explained by|no more than|nothing but) )+${LUCK}`,
  `(?<!(?:\\bnot|n['\u2019]t|\\bhardly|\\bnever|\\bless|\\bhow) )\\blikely (?:to be )?(?:just |only |by |down to |due to )?${LUCK}`,
  `\\b(?:maybe|perhaps|possibly|probably) (?:just |only |by |down to |due to )*${LUCK}`,
);
/** "p = 0.31". A cut-off is no result, and "p < 0.1" and "p > 0.01" settle nothing. */
const P =
    /\bp(?:[ -]?values?)?\s*(<=|<|=|>|\u2264|\u2265|\bwas\b|\bis\b|\bof\b|\bunder\b|\bbelow\b|\bover\b|\babove\b)\s*(\d(?:\.\d+)?\s?(?:e-\d+|[\u00d7x]\s?10\s?[\u207b^-][^\s,;)]+)|\d?\.\d+(?:e-\d+)?)/gi,
  CUT = /\b(?:cut-?off|threshold|alpha|set (?:at|to)|significance level|level of significance)\b/i,
  PASSED = /\bsignifican(?:t|tly|ce)\b/i,
  UNTRIED = /\b(?:if|whether|no|not|test(?:ed)? for|level|testing|marginally|borderline|nearly|almost)\b|n['\u2019]t\b/i;
/** The write-up says that nobody tested for chance. */
export const UNTESTED =
  /\b(?:did(?:n['\u2019]t| not)|have(?:n['\u2019]t| not)|never)\s+(?:\w+\s+)?(?:run|ran|do|done|use|used|carry out|carried out|make|made)\s+(?:any |a |an )?(?:(?:statistical|significance|formal|proper)\s+)+tests?\b|\bno (?:(?:statistical|significance|formal|proper)\s+)+tests?\b(?!\s+(?:show|found|gave|was signif))|\bnot (?:been )?tested (?:for|against) (?:chance|significance)\b/i;
/** The p-values of a sentence that settled nothing, as they were typed. */
export function unsureP(s: string): string[] {
  return CUT.test(s) && !/\bp(?:[ -]?values?)?\s*=/i.test(s)
    ? []
    : [...s.matchAll(P)]
        .filter((m) => /^(?:=|was|is|of)$/i.test(m[1]!) && /^\d?\.\d+$/.test(m[2]!) && Number(m[2]) > 0.05 && Number(m[2]) <= 1)
        .map((m) => m[2]!);
}
type Way = "could" | "hardly";
/** What one clause says of chance, and where the words that say it stand. */
function wayOf(s: string): { way: Way; at: number; end: number } | null {
  const hit = (way: Way, m: RegExpExecArray | null) => m && { way, at: m.index, end: m.index + m[0].length },
    said = hit("could", HELD.exec(s)) ?? hit("hardly", HARDLY.exec(s)) ?? hit("could", COULD.exec(s));
  if (said) return said;
  if (!CUT.test(s))
    for (const m of s.matchAll(P)) {
      const v = /[\u00d7x]/i.test(m[2]!) ? 0 : Number(m[2]),
        op = m[1]!.toLowerCase(),
        over = /^(?:>|>=|\u2265|over|above)$/.test(op),
        under = /^(?:<|<=|\u2264|under|below)$/.test(op),
        at = { at: m.index, end: m.index + m[0].length };
      if (v > 0.05 ? !under : over && v === 0.05) return { way: "could", ...at };
      if (v <= 0.05 && !over) return { way: "hardly", ...at };
    }
  const sig = PASSED.exec(s);
  return sig && !UNTRIED.test(s) ? hit("hardly", sig) : null;
}

/** Where one clause ends and the next begins. "Between boys and girls" is one. */
const CLAUSE =
    /,\s+|\s+(?=(?:but|so|though|although|yet|because|while|whereas|since)\s)|\s+(?=and (?:it|this|that|these|the|a|any|could|may|might|can|can['\u2019]t|cannot|not|no|isn['\u2019]t|wasn['\u2019]t|p\b|chance|unlikely|likely|hardly|inconclusive|within)\b)/i,
  SPLIT = /[;:]\s+|[.!?]\s+(?=\S)/;
type Clause = {
  /** Its words, with the clause before it where it has no subject of its own. */ all: string;
  said: { way: Way; at: number; end: number } | null;
};
const READ = new Map<string, Clause[]>();
function clauses(line: string): Clause[] {
  const was = READ.get(line);
  if (was) return was;
  if (READ.size > 500) READ.clear();
  const out = line.split(SPLIT).flatMap((part) => {
    const held = part
        .replace(/\bbetween ([^,;.]*?) and /gi, "between $1 & ")
        .split(CLAUSE)
        .filter((c) => c?.trim()),
      l: string[] = [];
    for (const c of held) {
      if (l.length && /^(?:for|among|between) [^\d]{2,40}$/i.test(l.at(-1)!) && l.length === 1) l[0] = `${l[0]} | ${c}`;
      else l.push(c);
    }
    return l.map((c, k): Clause => {
      const said = wayOf(c),
        bare =
          said &&
          k > 0 &&
          !gapIn(c.slice(0, said.end)) &&
          /^(?:(?:and|but|so|though|although|yet) )?(?:p\b|it|this|that|could|may|might|can|not|no|un|within|inconclusive|chance|hardly|likely|probably|maybe|perhaps)/i.test(
            c,
          ),
        from = bare ? `${l[k - 1]!} | ` : "";
      return { all: `${from}${c}`, said: said && { ...said, at: said.at + from.length, end: said.end + from.length } };
    });
  });
  READ.set(line, out);
  return out;
}

/* ---------------- whose gap it is ---------------- */

const OWN =
    "(?:the|this|that|these|those|a|any|both|our|its|their|my|no|in|and|with|clear|significant) (?:(?!(?:and|but|or|so)\\b)[\\w'\u2019%-]+ ){0,4}?",
  WHOSE = new RegExp(`\\b${OWN}${GAP}\\b(?:(?!\\b${OWN}${GAP}\\b).)*$`, "i"),
  gapIn = (s: string): string | undefined => WHOSE.exec(s)?.[0];
const EMPTY = new RegExp(
  `^(?:${GAP}|evidence|sign|strong|firm|good|the|this|that|these|those|a|an|any|all|both|each|every|our|its|it|their|my|is|was|are|were|of|in|on|at|to|for|from|by|with|and|or|between|size|so|such|small|smaller|big|bigger|tiny|slight|little|large|real|here|there|seen|found|we|i|they|as|much|still|very|just|only|even|about|average|averages|mean|means|overall|observed|measured|main|whole|total|number|count|share|rate|level|group|groups|sample|samples|set|sets|side|sides|two|clear|significant|significantly|statistically|could|can|may|might|test|tests|tested|study|data|gave|says|said|showed|which|than|more|less|if|but|though|although|yet|because|while|since|people|now|like|way|might|possibly|probably|also|then|itself|same|not|no|one)$`,
  "i",
);
/** A gap by the name of what was measured, and the words, or the unit, that show it is what the graph measures. */
const KIN: [RegExp, RegExp, RegExp][] = [
  [/^(?:height|tall)/, /\b(?:tall|short|high|low|grew|grow|height)/i, /^(?:mm|cm|m)$/],
  [
    /^(?:length|distance|width|depth)/,
    /\b(?:long|short|further|farther|furthest|wide|narrow|deep|shallow|jump|threw|flew)/i,
    /^(?:mm|cm|m|km|miles?|yards?)$/,
  ],
  [
    /^(?:time|speed|pace|duration)/,
    /\b(?:fast|slow|quick|sooner|longer|shorter|earl|late[rs]?\b|minutes?\b|seconds?\b|hours?\b|days?\b)/i,
    /^(?:ms|s|secs?|min|mins|minutes?|seconds?|h|hrs?|hours?|days?|mph|km\/h|m\/s)$/,
  ],
  [/^(?:weight|mass|yield)/, /\b(?:heav|light|weigh)/i, /^(?:mg|g|kg|t|lb|oz|grams?)$/],
  [/^(?:temperature|heat)/, /\b(?:hot|cool|warm|cold)/i, /\u00b0/],
  [/^(?:price|cost|money|pay|wage|spending)/, /\b(?:cheap|dear|cost|expensive|spen[dt]|paid|pay|price|earn)/i, /^(?:[\u00a3$\u20ac]|p|pence)$/],
  [/^(?:age)$/, /\b(?:old|young)/i, /^years?$/],
  [/^(?:score|mark|point|grade)/, /\b(?:scor|mark|point|grade|better|worse|best)/i, /^(?:points?|marks?)$/],
  [/^(?:volume|noise|loudness)/, /\b(?:loud|quiet|nois)/i, /^dB/i],
  [/^(?:volume)/, /\b(?:drank|drunk|held|fill)/i, /^(?:ml|cl|l|litres?)$/i],
];
const tokens = (s: string): string[] =>
    s
      .toLowerCase()
      .replace(/['\u2019]s?\b/g, "")
      .match(/[a-z\u00c0-\u024f]+|\d[\d.,]*/g)
      ?.map((w) => w.replace(/[.,]+$/, "")) ?? [],
  stem = (w: string) => (/\d/.test(w) ? w : w.slice(0, Math.max(4, w.length - 3)));
const has = (text: string, w: string): boolean =>
  new RegExp(
    /\d/.test(w) ? `(?<![\\d.,])${w.replace(/\./g, "\\.")}(?![\\d]|[.,]\\d)` : `(?<![a-z])${stem(w)}${w.length < 4 ? "(?![a-z])" : ""}`,
    "i",
  ).test(text);
/** Which rows a text speaks of: by the whole name, or by a word no other row has. */
export function rowsNamed(text: string, names: string[]): Set<number> {
  let t = text;
  const out = new Set<number>();
  names
    .map((n, i) => ({ n: n.trim(), i }))
    .filter((q) => q.n)
    .sort((a, b) => b.n.length - a.n.length)
    .forEach(({ n, i }) => {
      const re = new RegExp(`(?<![a-z\\d])${n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![a-z\\d])`, "gi"),
        now = t.replace(re, " ");
      if (now !== t) {
        out.add(i);
        t = now;
      }
    });
  names.forEach((n, i) => {
    if (!out.has(i) && tokens(n).some((w) => !EMPTY.test(w) && w.length > 2 && !names.some((o, k) => k !== i && has(o, w)) && has(t, w))) out.add(i);
  });
  return out;
}
/** Whether a clause's doubt is about the gap the title speaks of. */
function mine(c: Clause, title: string, p: About): boolean {
  const { at, end } = c.said!,
    more = new RegExp(`^ (?:\\w+ ){0,2}?${GAP}\\b`, "i").exec(c.all.slice(end))?.[0] ?? "",
    front = /^(?:for|among|between) [^|]*(?=\|)/i.exec(c.all)?.[0] ?? "",
    before = c.all.slice(front.length, at),
    inIt = c.all.slice(at, end) + more,
    after = c.all.slice(end + more.length),
    gap = gapIn(before) ?? gapIn(inIt),
    tail = /^[\s]*\(?(?:for|among|in|between|with|of|on)\b[^,;()]*/i.exec(after)?.[0] ?? "",
    named1 = /^\s*(?:for|among|between)\b/i.test(tail) || (new RegExp(`${GAP}$`, "i").test(inIt) && /^\s*(?:in|of)\b/i.test(tail)) ? tail : "";
  const against = /\b(?:against|versus|vs\.?)\s/i.test(before) && !/\d\S* (?:\S+ )?(?:against|versus|vs\.?)\s/i.test(before) ? before : "",
    said = `${gap ?? against} ${front} ${named1.replace(/\b(?:so|such|this|these|our|any) .*|\b(?:for|among) (?:the |about |only |just )*(?:\d|(?:two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|twenty)\b).*|.*\b(?:test|sample|size)\b.*/i, " ")}`;
  if (
    /\b(?:others?|rest|except|apart|some)\b|\bonly(?![ ](?:just|about|a few|\d|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b)/i.test(
      said || before,
    ) ||
    (!gap && /\b(?:others|rest|some)\b/i.test(before))
  )
    return false;
  // Rows by name: a gap between two that the title says nothing of, or a change in one of them, isn't the title's.
  const names = (p.rows ?? []).map((r) => r.name),
    own = rowsNamed(title, names),
    lead = new Set([...own, ...(p.strong ?? []).map((s) => names.indexOf(s)).filter((i) => i >= 0)]),
    theirs = rowsNamed(`${gap || against ? "" : before} ${said}`, names),
    two = names.length === 2 && p.kind !== "pairs" && p.kind !== "lines";
  if (theirs.size && !two) {
    if (own.size > 1 && theirs.size > 1 ? [...theirs].some((i) => !own.has(i)) : ![...theirs].some((i) => lead.has(i))) return false;
    if (theirs.size > 1 || own.size) return true;
  }
  const left = tokens(said).filter((w) => !EMPTY.test(w) && (w.length > 2 || /\d/.test(w))),
    graph = `${title} ; ${p.measure ?? ""} ; ${p.rowIs ?? ""} ; ${p.rowsAre ?? ""}${two ? ` ; ${names.join(" ; ")}` : ""}`;
  const kin = (w: string) =>
    KIN.some(
      ([name, shows, unit]) =>
        name.test(w) &&
        (shows.test(`${title} ; ${p.measure ?? ""}`) ||
          unit.test(p.unit ?? /\(([^()]+)\)\s*$/.exec(p.measure ?? "")?.[1] ?? /,\s*(\S+)$/.exec(p.measure ?? "")?.[1] ?? "")),
    ); // "The weights were not significantly different", under a title about times: another thing was measured.
  if (
    !gap &&
    !against &&
    /\b(?:was|were|is|are|did|do|does|had)\s*$/i.test(before) &&
    tokens(before).some((w) => KIN.some(([name]) => name.test(w)) && !kin(w) && !has(graph, w))
  )
    return false;
  return !left.length || left.some((w) => has(graph, w) || kin(w));
}

/** What a line says of the title's own gap: it could be chance, it is hardly chance, or nothing. A line that says both of it says neither. With no title, every gap in it counts. */
export function chanceSaid(line: string, title?: string, p: About = {}): Way | "" {
  // "Can be lucky if the errors cancel" says when a reading would be, and nothing of the gap.
  // "I did not run a significance test" says that nobody looked, and nothing of the gap either.
  const l = clauses(line.replace(/\blucky (?=if\b|when\b)/gi, "").replace(UNTESTED, " "))
      .filter((c) => c.said && (title === undefined || mine(c, title, p)))
      .map((c) => c.said!.way),
    could = l.includes("could"),
    hardly = l.includes("hardly");
  return could === hardly ? "" : could ? "could" : "hardly";
}
/** Whether a line has any word on chance at all, whosever gap it is about: "no test for chance" has. */
export const onChance = (line: string): boolean => clauses(line).some((c) => c.said) || /\b(?:chance|luck|signific\w+|p\s?[=<>])/i.test(line);
/** The clauses of a line that speak of chance, those that `fits` lets by, or "". */
export const chancePart = (line: string, fits: (s: string) => boolean = () => true): string =>
  line
    .split(/[;,.]\s+|\s+(?=(?:and|but|so|though)\s)/i)
    .map((s) => s.replace(/^(?:and|but|so|though)\s+/i, ""))
    .filter((s) => chanceSaid(s) && fits(s))
    .join("; ");
