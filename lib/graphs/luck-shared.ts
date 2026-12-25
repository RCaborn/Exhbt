import type { Checked } from "@/components/graphs/draw";
import { list } from "./laid";
import type { Luck } from "./luck";
import type { Around } from "./luckily";
import { personLike } from "./person";
import type { PlotData } from "./recipe";
import type { Col, Table } from "./table";

/**
 * Whether one person, plot, batch or day stands behind several of the rows. Dealing such rows as if each were a thing of its own is the
 * commonest mistake in student work, and "Could it be luck?" would repeat it in public. Asked of the file's columns first, then of the write-up's words. Each
 * answer is the sentence the student is told, or null where nothing speaks against it.
 */
export const NOT = "so readers aren\u2019t offered \u201cCould it be luck?\u201d";

/** Headings of the things readings are taken from: a value of one of these that comes back is one thing behind several readings. */
const HOME =
    /\b(?:plots?|quadrats?|blocks?|batch(?:es)?|tanks?|pots?|trays?|cages?|pens?|litters?|nests?|hives?|colon(?:y|ies)|herds?|flocks?|sites?|transects?|stations?|schools?|class(?:es|room)?|wards?|clinics?|hospitals?|practices?|teams?|clubs?|squads?|match(?:es)?|games?|fixtures?|sessions?|visits?|sheets?|swatch(?:es)?|rolls?|reels?|plates?|gels?|dish(?:es)?|cultures?|flasks?|beakers?|wells?|samples?|specimens?|mix(?:es)?|cast|pours?|moulds?|prints?|towns?|villages?|streets?|households?|famil(?:y|ies)|pairs?|adverts?|ads?|articles?|texts?|books?|chapters?|novels?|songs?|tracks?|films?|scenes?|gardens?|gdn|camera|hotels?|machines?|laptops?|devices?|sensors?|probes?|lots?|heads?|ground|land|fields?|shores?|beds?|area|zones?|locations?|places?|spots?|patch(?:es)?|habitats?|trees?|leaf|leaves|shirts?|rounds?|farms?|islands?|rivers?|ponds?|streams?)\b/i,
  /** What a thing is, or what was noted of it. Many share one, and it ties nothing together. */
  KIND =
    /\b(?:gender|sex|age|band|years?|yr|groups?|cond(?:ition)?|treatment|order|first|kind|type|categor\w+|outcome|result|status|reasons?|notes?|comments?|remarks?|failure|broke|coder ?\d?|coded|rater|typed|checked|size|colour|color|material|species|region|level|grade|score|rating|rank|pref(?:erence|erred)?|answer|response|q\d+|how|did|has|is|attn\w*|progress|consent|frame|topic|subject|course|month|season|weather|side|shop|job|sector|industry)\b/i,
  CODE = /^(?=.*\d)(?=.*[a-z])[a-z]{0,5}[-_ ]?\d{1,5}[a-z]?$/i;

/** One thing under test and no home of several. */
const PIECE = /\b(?:specimens?|samples?|bars?|pieces?|test ?pieces?|cups?|coupons?|beams?|no|number|rep(?:licate)?|run|trial|print)\b/i,
  one1 = (c: Col): boolean => !/[^s]s$/i.test((c.short ?? c.name).trim().split(/\s+/).at(-1) ?? "");
/** Whether none of a column's values comes twice in one of the groups. */
const afresh = (c: Col, t: Table, group: string): boolean => {
  const by = t.cols.find((q) => q.levels?.some((l) => l.toLowerCase() === group.toLowerCase())),
    v = c.raw.filter((x, i) => x.trim() && by?.levels?.[by.lv?.[i] ?? -1]?.toLowerCase() === group.toLowerCase());
  return v.length > 0 && new Set(v).size === v.length;
};
const cells = (c: Col, t: Table): string[] => c.raw.map((v, i) => (t.keep && t.keep[i] === 0 ? "" : v.trim())).filter(Boolean);
/** Each of its values and how many rows have it. */
const tally = (l: string[]) => {
  const n = new Map<string, number>();
  for (const v of l) n.set(v, (n.get(v) ?? 0) + 1);
  return n;
};
const headed = (c: Col) => `${c.name} ${c.short ?? ""} ${c.alias ?? ""}`.replace(/_/g, " ");
/** One value per row of the drawing's own groups, where the drawing keeps the file's order: which file column the groups came from. */
function groupOf(c: Col, t: Table, groups: string[]): Map<string, Set<string>> | null {
  const by = sideOf(t, groups);
  if (!by?.lv) return null;
  const at = new Map<string, Set<string>>();
  c.raw.forEach((v, i) => {
    const g = by.lv![i]! < 0 ? "" : by.levels![by.lv![i]!]!;
    if (!v.trim() || !groups.some((q) => q.toLowerCase() === g.toLowerCase())) return;
    if (!at.has(v.trim())) at.set(v.trim(), new Set());
    at.get(v.trim())!.add(g);
  });
  return at;
}
const same = (a: Map<string, Set<string>> | null): boolean => !!a && [...a.values()].every((s) => s.size === 1);

type Q = Omit<Luck, "shown">;
/** The tables of the file that the drawn rows were read from: the one with the measured column in it, and as many rows. */
export function sources(g: Checked, data: PlotData, l: Q, names: string[], m: Around): Table[] {
  const two = l.way === "shares" && l.y?.length === 2,
    need = two ? wholes(data, l) : l.way === "signs" && l.by ? data.rows / 2 : data.rows,
    want = [...(l.y ?? []), ...(l.by ? [] : [l.a, l.b])].map((n) => g.recipe.names[n] ?? n).concat(l.y ?? [], l.by ? [] : [l.a, l.b]),
    file = g.recipe.from?.file,
    big = m.tables.filter((t) => t.n >= need && t.from.kind !== "doc-table"),
    all = big.length ? big : m.tables.filter((t) => t.n >= need),
    pick = (f: (t: Table) => boolean) => all.filter(f),
    here = pick((t) => t.from.file === file),
    grouped = (t: Table) => !!sideOf(t, names),
    named1 = (t: Table) => t.cols.some((c) => [c.name, c.short, c.alias].some((n) => !!n && want.includes(n)));
  // Two counts copied out of a table were counted from the file that has both groups in it.
  if (two) return pick(grouped);
  for (const l1 of [here.filter(named1), pick(named1), here]) if (l1.length) return l1;
  return [];
}
/** The column that says which of the two groups a row is in. */
export const sideOf = (t: Table, groups: string[]): Col | undefined =>
  t.cols.find((q) => !!q.lv && groups.every((g) => q.levels?.some((x) => x.toLowerCase() === g.toLowerCase())));
/** A column whose values come back: one of them stands behind several rows. */
function column(g: Checked, data: PlotData, l: Q, names: string[], tables: Table[]): string | null {
  const row = (g.recipe.names.row ?? "row").toLowerCase(),
    own = tables[0];
  // The rows drawn came several to a line of the file: a line is a plot, a person or a place with a few readings along it.
  if (own && l.way === "labels" && data.rows > own.n) return `Each line of your file holds several readings of one thing, ${NOT}.`;
  for (const t of tables)
    for (const c of t.cols) {
      if (c.made || c.errorOf) continue;
      const v = cells(c, t),
        n = tally(v),
        most = Math.max(0, ...n.values()),
        h = headed(c);
      if (n.size < 2 || most < 2 || v.length < 4) continue;
      const people = personLike(c.short ?? c.name) || personLike(c.name);
      // The same person listed once for each time is what a pair is.
      if (l.way === "signs" && l.by && (people || c.type === "label" || c.type === "order") && most === 2 && v.length === 2 * n.size) continue;
      const at = l.way === "labels" || l.way === "shares" ? groupOf(c, t, names) : null,
        sides = names.map((q) => [...(at ?? new Map<string, Set<string>>()).values()].filter((s) => s.has(q)).length);
      // The very column the groups were read from, whatever its answers are called there.
      if (at && same(at) && sides.every((s) => s <= 1)) continue;
      const code = c.type !== "number" && n.size > 2 && [...n.keys()].every((k) => CODE.test(k)),
        day = c.type === "date" && !/\byears?\b|\byr\b/i.test(h);
      if (day) {
        // A few days with many readings on each are batches. Two months of days are when things happened to come.
        if (v.length / n.size >= 5 && n.size <= 20 && l.way !== "signs")
          return `Many of the readings were taken on the same day, and those can be alike for that reason alone, ${NOT}.`;
        continue;
      }
      // "Sessions, of 12" and "visits" with numbers under them are counts; "Match" and "Plot" with numbers under them are which one.
      const figures = c.type === "number" || [...n.keys()].every((k) => /^\d+(?:\.\d+)?$/.test(k)),
        which = !figures || (!c.unit && c.dp === 0 && one1(c) && !/[/%]|\bof\b|\bper\b|\bcount\b/.test(h));
      if (figures && !people && !(HOME.test(h) && which)) continue;
      // Test pieces numbered afresh in each group: number 3 of one is another piece from number 3 of the other. A batch or a plot numbered so may be the same one, and then the groups were matched.
      if (at && PIECE.test(h) && names.every((q) => afresh(c, t, q))) continue;
      if (people || code || (HOME.test(h) && !KIND.test(h)))
        return `Your file has several rows for the same ${thing(c)}, and rows that belong together can\u2019t be dealt out singly, ${NOT}.`;
      // Five kinds of ground, three of them trodden: the groups are made of a few places each, and those are what was compared.
      if (at && same(at) && sides.every((s) => s >= 2) && !KIND.test(h) && n.size <= data.rows / 2)
        return `Each group is made of a few different ${row === "reading" ? "sets" : `sets of ${g.recipe.names.rows ?? "rows"}`} (\u201c${c.short ?? c.name}\u201d in your file), and rows that belong together can\u2019t be dealt out singly, ${NOT}.`;
      if (c.type === "label" && !KIND.test(h) && n.size >= 3 && v.length / n.size >= 1.5 && v.every((q) => q.split(/\s+/).length <= 4))
        return `Your file has several rows for the same ${thing(c)}, and rows that belong together can\u2019t be dealt out singly, ${NOT}.`;
    }
  // All of one group was measured before any of the other.
  if (own && l.way === "labels")
    for (const c of own.cols) {
      if (!c.num || !(c.type === "date" || /^(?:run|trial|order|time|date|day|session|no\.? of run)\b/i.test(c.short ?? c.name))) continue;
      const by = sideOf(own, names);
      if (!by?.lv) continue;
      const of1 = (k: string) => [...c.num!].filter((v, i) => Number.isFinite(v) && by.levels![by.lv![i]!]?.toLowerCase() === k.toLowerCase()),
        [a, b] = names.map(of1) as [number[], number[]],
        lo = (q: number[]) => q.reduce((p, v) => Math.min(p, v), Infinity),
        hi = (q: number[]) => q.reduce((p, v) => Math.max(p, v), -Infinity);
      if (a.length && b.length && (hi(a) < lo(b) || hi(b) < lo(a)))
        return `All of one group was measured before any of the other, and other things may have changed with time, ${NOT}.`;
    }
  // Rows a day, a week or a month apart: each is like the one before it.
  if (own && l.way !== "signs")
    for (const c of own.cols)
      if (c.type === "date" && c.num && c.num.length > 7) {
        const s = [...c.num].filter(Number.isFinite),
          step = s.slice(1).map((v, i) => v - s[i]!),
          usual = [...tally(step.map((v) => String(Math.round(v)))).entries()].sort((a, b) => b[1] - a[1])[0];
        if (usual && Number(usual[0]) >= 1 && usual[1] >= 0.6 * step.length)
          return `Your rows follow one another in time, and each is likely to be like the one before it, ${NOT}.`;
      }
  return null;
}
const thing = (c: Col): string =>
  (c.short ?? c.name)
    .replace(/_/g, " ")
    .replace(/\s*\b(?:id|no|num(?:ber)?|code|ref)\b\.?\s*$/i, "")
    .trim()
    .toLowerCase()
    .replace(/^(?:ppts?|pps?|p|pid|subj?|s|resp)$/, "person") || "thing";
const wholes = (data: PlotData, l: Q): number => {
  const c = data.cols.find((q) => q.name === l.y![1]),
    by = data.cols.find((q) => q.name === l.by);
  return (
    (c?.v ?? []).reduce<number>((t, v, i) => t + ([l.a, l.b].includes(by?.levels?.[by.v?.[i] ?? -1] ?? "") ? (v ?? 0) : 0), 0) / 10 ** (c?.dp ?? 0)
  );
};

/* ---------------- the write-up ---------------- */

const N = "(?:\\d{1,3}|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|several|many|multiple|a few|repeated|more than one)",
  THINGS =
    "(?:people|persons|participants?|volunteers?|students?|pupils?|child(?:ren)?|patients?|players?|runners?|riders?|speakers?|dogs?|cats?|birds?|mice|mouse|rats?|animals?|plants?|seedlings?|leaves|leaf|trees?|plots?|pots?|tanks?|trays?|cages?|pens?|quadrats?|sites?|batch(?:es)?|sheets?|bars?|specimens?|samples?|swatch(?:es)?|plates?|dish(?:es)?|flasks?|cultures?|schools?|class(?:es)?|teams?|households?|streets?|gardens?|days?|nests?|hives?|farms?|adverts?|articles?|texts?|books?|songs?|machines?|sensors?|wards?|hospitals?|matches|games|users?|women|men|adults?|raters?|households?)",
  GOES =
    "(?:times|goes|reps?|repeats?|repetitions?|replicates?|trials?|attempts?|runs|readings?|measurements?|samples?|sub-?samples?|jumps|throws|sprints|shots|calls|tests|takes|scores?|recordings?|tokens?|visits?|counts?|cuttings?|pieces?|cubes?|swabs?|cores?)",
  HOMES =
    "(?:batch|plot|pot|tank|tray|cage|pen|quadrat|sheet|plate|dish|flask|school|litter|nest|hive|household|clinic|ward|hospital|field|bed|farm|oven|roll|reel|class|site)",
  NO_GROUP =
    "(?!(?:groups?|conditions?|settings?|setups?|treatments?|arms?|versions?|kinds?|types?|sides?|day|week|hour|minute|second|month|year|time|night|end|extra|additional|further|more|other|one|\\d+)\\b)",
  NOT_MORE = "(?!\\s(?:as|more|less|bigger|larger|faster|higher|a (?:day|week|month|year)|daily|weekly))",
  DID =
    "(?:gave|made|did|sent|contributed|provided|sat|completed|took|ran|threw|filled|answered|returned|submitted|produced|rated|scored|baked|grew|played|wrote|read)",
  rx = (s: string) => new RegExp(s, "i");
/** The write-up says outright that its rows belong together. */
const JOINED = rx(
    "\\b(?:not|never|hardly|isn['\\u2019]t|aren['\\u2019]t|weren['\\u2019]t|wasn['\\u2019]t) (?:\\w+ ){0,3}?independent\\b(?!\\s(?:samples?|t-?|groups?))|\\bnon-?independen(?:t|ce)|\\bpseudo-?replicat|\\bin (?:triplicate|duplicate|quadruplicate)\\b|\\b(?:triplicates|duplicates) (?:were|was|of)\\b|\\brandom (?:effect|intercept)s?\\b|\\b(?:same|one) (?:person|people|animal|plant|plot|pot|tank|batch|sheet|school|class)\\w* (?:gave|was|were|is|are|counted?|appears?|measured|sampled) (?:\\w+ ){0,2}?(?:twice|more than once|several times|again|the next|on)\\b|\\b(?:from|in|on|by) (?:the same|one) [a-z]+ (?:are|were|may be|might be|could be|will be|tend to be) (?:\\w+ ){0,3}(?:alike|similar|related|correlated|linked)",
  ),
  /** "Each plant was measured three times", "three readings a plot", "several calls each". Sound where every row is somebody else, with their goes put together. */
  AGAIN = [
    rx(`\\b(?:each|every|per|all|both|every(?:one|body))\\b[^.;]{0,60}?\\b(?:twice|thrice|${N} (?:\\w+ )?times)\\b${NOT_MORE}`),
    rx(`\\b(?:twice|thrice|${N} times)\\b${NOT_MORE}[^.;]{0,30}?\\b(?:for|on|by|with|from) (?:each|every|all)\\b`),
    rx(`\\b(?:each|every) ${NO_GROUP}\\w+\\b[^.;]{0,40}?\\b(?:${N} (?:\\w+ ){0,2}?${GOES}|at ${N} (?:points|places|spots))\\b`),
    rx(`\\b${N} (?!times a)(?:\\w+ ){0,3}?${GOES} (?:an?|(?:\\w+ )?(?:per|(?:for|from|of|on|at|in|by) (?:each|every)|each)) ${NO_GROUP}\\w`),
    rx(`\\b${N} (?:\\w+ ){0,2}?${GOES} each\\b`),
    rx(`\\b${DID} (?:\\w+ )?(?:several|many|multiple|more than one|two or more|a few)\\b`),
    rx(`\\b(?:each|every) ${NO_GROUP}\\w+ ${DID} ${N}\\b`),
    rx(`\\b${N} (?:reps?|replicates?)\\b`),
    rx(`\\b${N} (?:[a-z-]+ ){1,3}?(?:(?:from|in|on|at|of|to|for) (?:each|every)|per|an?) ${HOMES}\\b`),
    rx(`\\b(?:each|every) ${HOMES}\\b[^.;]{0,30}?\\b(?:had|held|with|grew|got) ${N}\\b`),
    rx(`(?<!\\bone \\w+ )\\bper ${HOMES}\\b`),
    /\b(?:were|was|then|and) averaged\b|\b(?:means?|averages?|median) of (?:the |its |their |these |those |all )?(?:two|three|four|five|six|seven|eight|nine|ten|[2-9]|1\d) (?:\w+ )?(?:goes|readings?|repeats?|runs|tests|trials|measurements?|attempts?|reps|replicates|tries|values|times)\b/i,
  ],
  BEST =
    /\b(?:best|fastest|quickest|highest|longest|furthest|greatest|better) (?:of|one|go|score|time|was|were|jump|throw|attempt|result)\b|\b(?:kept|took|used|recorded) (?:the|their|only the) (?:best|fastest|quickest|highest|longest|furthest|better|first|last)\b/i,
  /** "By 39 volunteers", "from eight tanks", "in 60 adverts". */
  OWNERS = new RegExp(
    `\\b(?:by|from|across|among|between|on|in|over|of|with|sampled|recruited|recorded|asked|tested|used|had) (?:the |our |my |only |just |all |about )?(\\d+|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve) (?!of )(?:[a-z-]+ ){0,2}?(${THINGS})\\b`,
    "gi",
  ),
  /** Rule 5. */
  DESIGN: [RegExp, string][] = [
    [
      /\b(?:randomi[sz]ed|complete|incomplete) blocks?\b|\bin blocks\b|\bblock(?:ed)? (?:design|effect|by)\b|\b(?:each|every|per|within|by|four|three|five|six|\d+) blocks?\b|\bblocking\b/i,
      "blocks",
    ],
    [/\bnested\b|\bsplit[- ]plots?\b|\bhierarchical\b|\bmulti-?level (?:model|analysis)\b/i, "a nested design"],
    [
      /\bmatched (?:pairs?|on|for|by|controls?|groups?|samples?)\b|\b(?:age|sex|gender)[- ]matched\b|\bmatched (?:\w+ ){1,3}(?:on|for|by) (?:age|sex|gender|size|height|weight)\b/i,
      "matching",
    ],
    [
      /\bcluster(?:ed)? (?:random\w*|sampl\w*|design|trial|robust|standard)\b|\bclustered\b|\bclustering\b|\bclusters? of (?:people|pupils|patients|plots)\b/i,
      "clusters",
    ],
    [/\b(?:linear |generali[sz]ed )?mixed[- ](?:effects?[- ])?models?\b|\blme4?\b|\bmixed anova\b|\bmixed design\b/i, "a mixed model"],
    [/\brepeated[- ]measures?\b|\bwithin[- ](?:subjects?|participants?|persons?|groups?)\b/i, "repeated measures"],
    [/\bcovariates?\b|\bancova\b/i, "a covariate"],
    [
      /\badjust(?:ed|ing) (?:for|by|the (?:model|analysis|estimate))\b|\b(?:covariate|age|baseline|sex)[- ]adjusted\b|\badjusted (?:odds|means?|estimates?|differences?|analysis|model|r\b)/i,
      "an adjustment",
    ],
    [/\bcontroll?(?:ing|ed) for\b|\baccounting for\b/i, "controlling for something else"],
    [
      /\b(?:survey|sampling|inverse|analytic|population) weights?\b|\bweight(?:ed|ing) (?:by|mean|average|sample|data|regression|analysis|to match|results|figures|percentages?)\b|\bwere weighted\b/i,
      "weights",
    ],
    [/\bstratifi(?:ed|cation)\b|\bstrata\b/i, "a stratified sample"],
    [/\bcross-?over\b/i, "a crossover"],
    [/\bpaired (?:design|samples?|t\b|t-|comparisons?|data|differences?|by|with)|\bin pairs\b|\bsign(?:ed)?[- ](?:rank|test)/i, "pairs"],
    [
      /\blatin squares?\b|\bfactorial\b|\b(?:two|three|2|3)[- ]?way\b|\bsecond factor\b|\binteractions? (?:between|term|effect|of)\b/i,
      "more than one thing changed at once",
    ],
  ];
const WORDS = "zero one two three four five six seven eight nine ten eleven twelve".split(" "),
  asNumber = (w: string): number => (/^\d+$/.test(w) ? Number(w) : WORDS.indexOf(w.toLowerCase()));

/** Every row is somebody or something else: the file has a column of names in which none comes back, or the rows drawn are named. */
function oneEach(g: Checked, data: PlotData, l: Q, tables: Table[]): boolean {
  const n = l.way === "signs" && l.by ? new Set(data.cols.find((c) => c.name === l.who)?.v ?? []).size : data.rows,
    t = tables[0],
    named = t?.cols.some((c) => {
      const v = cells(c, t);
      return (
        (c.type === "label" || c.type === "order" || personLike(c.short ?? c.name)) &&
        v.length >= n &&
        new Set(v).size === v.length &&
        (personLike(c.short ?? c.name) || /[a-z]/i.test(v[0] ?? ""))
      );
    });
  return !!named || (l.way === "signs" && !!l.by) || data.cols.some((c) => c.name === g.recipe.by && c.levels?.length === data.rows);
}
/** What the write-up says of these rows: a table's cells and what others found say nothing of them. */
export const besideTheRows = (m: Around): Around["sentences"] =>
  m.sentences.filter(
    (q) =>
      q.under !== "table" &&
      !/\b(?:references|bibliography|literature|introduction|background)\b/i.test(q.under) &&
      !/\((?:[A-Z]\w+[^()]*,? )?(?:19|20)\d\d[a-z]?\)/.test(q.text),
  );
function words(g: Checked, data: PlotData, l: Q, m: Around, tables: Table[]): string | null {
  const each = oneEach(g, data, l, tables),
    n = l.way === "shares" && l.y?.length === 2 ? wholes(data, l) : l.way === "signs" && l.by ? data.rows / 2 : data.rows,
    s = besideTheRows(m),
    any = (re: RegExp) => s.some((q) => re.test(q.text));
  if (any(JOINED)) return `Your write-up says that some of the readings aren\u2019t independent of each other, ${NOT}.`;
  const how = DESIGN.filter(([re, w]) => any(re) && !(l.way === "signs" && ["repeated measures", "matching", "pairs"].includes(w))).map(([, w]) => w);
  if (how.length) return `Your write-up speaks of ${list(how)}, which a plain deal of the rows would get wrong, ${NOT}.`;
  // A pair is one person's own two, whatever each was worked out from, and the best of three jumps is one jump.
  const goes = s.filter(
    (q, i) => AGAIN.some((re) => re.test(q.text)) && !BEST.test(q.text) && !(s[i + 1]?.under === q.under && BEST.test(s[i + 1]!.text)),
  );
  if (goes.length && !(each && l.way === "signs"))
    return `Your write-up says that some things were measured more than once, and the graph\u2019s rows don\u2019t show how that was dealt with, ${NOT}.`;
  if (each) return null;
  const sizes = groupSizes(data, l);
  for (const q of s)
    for (const k of q.text.matchAll(OWNERS)) {
      const v = asNumber(k[1]!);
      // "Each of 31" may be one of the groups, and "10 of the 62" some of them.
      if (v >= 2 && v < n * 0.75 && !sizes.includes(v) && !/\b(?:left out|removed|excluded|dropped|per cent|more than|at least)\b/i.test(q.text))
        return `Your write-up gives ${k[1]} ${k[2]!.toLowerCase()} and the graph has ${n.toLocaleString("en-GB")} readings, so some may have given several, ${NOT}.`;
    }
  return null;
}
const groupSizes = (data: PlotData, l: Q): number[] => {
  const by = data.cols.find((c) => c.name === l.by);
  return (by?.levels ?? []).map((_, k) => (by!.v ?? []).filter((v) => v === k).length);
};

export function sharedBy(g: Checked, data: PlotData, l: Q, names: string[], m: Around): string | null {
  const tables = sources(g, data, l, names, m);
  return column(g, data, l, names, tables) ?? words(g, data, l, m, tables);
}
