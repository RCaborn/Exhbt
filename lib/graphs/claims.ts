import type { F } from "./facts";
import type { Settled } from "./card";
import { colOf, tableOf, visible, type View } from "./choose";
import { SPOKEN } from "@/components/graphs/draw/text";
import { LASTS, nullWords, type Said, type Sentence } from "./text";
import { book, isPace, plainName } from "./num";
import { has, type Col, type Table } from "./table";
import { rowClaims } from "./rows";
import { afterThat, misplaced } from "./placed";
import { OVER, UNDER, across, along, among, aside, oneLine, counted, farEnds, otherColumn, timesFit, typedCells, typedRun } from "./beside";
import { kindOf, waysOf, type Kind } from "./ways";
import { ended, moreOf, oftenest, pairSays } from "./ends";
import { levelOf as levelLine } from "./lines";
import { parted } from "./parted";

/**
 * What a sentence claims, held against the student's own rows and, where the rows can't say, against
 * the student's own sentences. A true sentence in any words has to get through; a claim the rows
 * contradict never does. Each test below names one kind of claim. All are pure.
 */
export type At = { v: View; f: F } | null;

/* ---------------- words ---------------- */

const UP =
  /\b(rose|rises?|rising|risen|increas\w*|grew|grows?|grown|growing|more|higher|up|raise[sd]?|raising|lengthen(?:s|ed)?|gain(?:s|ed|ing)?|bigger|larger|longer|greater|climb\w*|jump(?:s|ed|ing)?|improv\w*|above|outperform\w*|wider|heavier|stronger|better|steeper|boost\w*|lift(?:s|ed)?|warmer|taller|older)\b/gi;
const DOWN =
  /\b(fell|falls?|falling|fallen|decreas\w*|shorten(?:s|ed)?|dropp?(?:s|ed|ing)?|cuts?|cutting|lower(?:s|ed)?|fewer|less|down|reduc\w*|shrank|shrinks?|shrinking|shrunk|smaller|shorter|declin\w*|lost|loses?|below|slip(?:s|ped)?|halv\w*|narrower|lighter|weaker|worse|sank|dipp?(?:s|ed)?|slid|wip(?:es?|ed) out|fad(?:e|es|ed|ing)|thin(?:s|ned)? out|shallower|flatter|cooler|thinner|younger)\b/gi;
/** In a column of times, slower is a bigger number. */
const SLOWER = /\b(slow(?:s|ed|er|ing)|(?<!less )slowly|less quickly|slow(?= down| people| them| us| you))\b/gi,
  FASTER = /\b(faster|quicker|(?<!less )quickly|less slowly|(?:sped|speeds?|speeded) (?:\w+ )?up)\b/gi;
const TIMED = new Set(["ms", "s", "min", "h", "hr", "hours", "hour", "minutes", "minute", "seconds"]);
export type Move = { way: 1 | -1; at: number; word: string };
/** Every word of direction in a sentence, in order. */
export function moves(s: string, unit?: string, count = false): Move[] {
  const out: Move[] = [],
    add = (re: RegExp, way: 1 | -1) => {
      for (const m of s.matchAll(re)) out.push({ way, at: m.index, word: m[0] });
    };
  add(UP, 1);
  add(DOWN, -1);
  // For how many managed a thing, easier is more of them.
  if (count) {
    add(/\beasier\b/gi, 1);
    add(/\bharder\b/gi, -1);
  }
  if (unit && (TIMED.has(unit) || isPace(unit))) {
    add(SLOWER, TIMED.has(unit) ? 1 : -1);
    add(FASTER, TIMED.has(unit) ? -1 : 1);
  }
  // Everyday words for this quantity: quieter for decibels, cheaper for pounds, sooner for minutes.
  if (unit) for (const w of waysOf(s, kindOf(unit))) if (!out.some((q) => w.at < q.at + q.word.length && q.at < w.at + w.word.length)) out.push(w);
  // "When the sign went up" is when it happened, not which way the numbers went.
  const event =
      /\b(?:when|once|after|since|before|until|as)\b[^,{]*?\b(?:went|goes|go|going|gone|put|came|come|comes|taken|took|was|were|is|are|been)\s+(?=(?:up|down)\b)/gi,
    when = new Set([...s.matchAll(event)].map((q) => q.index + q[0].length));
  // "Five events fall in 1882", "most of the rain falls from May", "more than half": where things sit and how many, not a change.
  const plain = (q: Move) =>
    (/^(?:falls?|fell)$/i.test(q.word) &&
      ((/^falls?$/i.test(q.word) && /^\s+(?:in|on|between|within|inside|either|after|before)\b/i.test(s.slice(q.at + q.word.length))) ||
        /\b(?:rain|snow|sleet|hail|lea(?:f|ves)|shadow|light)\s$/i.test(s.slice(0, q.at)))) ||
    (/^(?:more|less|fewer)$/i.test(q.word) &&
      /^\s+than\s+(?:half|a|one|two|three|four|five|six|seven|eight|nine|ten|doubl\w+|tripl\w+|trebl\w+|quadrupl\w+|twice|halv\w+|\{|\d)/i.test(
        s.slice(q.at + q.word.length),
      )) ||
    // "Got cleaner after the posters, more than South did": how far beside the other, and the word before the comma says which way.
    (/^(?:more|less)$/i.test(q.word) &&
      /,\s+(?:and\s+|by\s+)?(?:far\s+)?$/i.test(s.slice(0, q.at)) &&
      /^\s+(?:so\s+)?than\s[^,;]{1,40}\s(?:did|do|does|had|has)\b/i.test(s.slice(q.at + q.word.length)));
  // "More slowly" says slower; the "more" in it says nothing of its own.
  const pace = (q: Move) => /^(?:more|less)$/i.test(q.word) && /^\s+(?:slowly|quickly)\b/i.test(s.slice(q.at + q.word.length));
  // "Delivery came up in half of them": it was mentioned, nothing rose.
  const idiom = (q: Move) =>
    /^up$/i.test(q.word) &&
    /\b(?:c[ao]mes?|turn(?:s|ed)?|show(?:s|ed)?|end(?:s|ed)?|ma[dk]es?|set|sign(?:s|ed)?|brought|pick(?:s|ed)?|wakes?|woke|took|takes?|taken|looks?|looked|soak(?:s|ed)?|suck(?:s|ed)?|mop(?:s|ped)?|us(?:e|es|ed)|add(?:s|ed)?|fill(?:s|ed)?|dr(?:y|ies|ied)|clean(?:s|ed)?|burn(?:s|t|ed)?|eat(?:s|en)?|ate|back(?:s|ed)?|h[eo]ld(?:s)?|stay(?:s|ed)?|ke(?:pt|eps?)(?: (?!\w+ing\b)[\w'\u2019-]+){1,3}) $/i.test(
      s.slice(0, q.at),
    ) &&
    !/^\s+(?:from|to|by)\b/i.test(s.slice(q.at + 2));
  const tail = (q: Move) => /^(?:up|down)$/i.test(q.word) && /\b(?:sped|speeds?|speeded|slow(?:s|ed)?)(?: \w+)? $/i.test(s.slice(0, q.at));
  // "Grew shortest" and "grew tallest" say which end of them it is, and the word for the end is checked by itself.
  const least = (q: Move) =>
    /^(?:grew|grows?|grown|growing)$/i.test(q.word) && /^\s+(?:the\s+)?(?:[a-z]{3,}est|least|most|best|worst)\b/i.test(s.slice(q.at + q.word.length));
  return out
    .filter((q) => !least(q))
    .filter((q) => !when.has(q.at) && !plain(q) && !tail(q) && !pace(q) && !idiom(q))
    .filter((q) => !/^(up|down)$/i.test(q.word) || !/^\s*(on|with) the wall|^\s*(close|north|south)/i.test(s.slice(q.at + q.word.length)))
    .sort((a, b) => a.at - b.at);
}
const SMALL = new Set(
  "that this these those with from into than then them they their there were have been when what which while where after before still about over under each every most more less some only just very much many also same other others both between during using used made make makes does doing done because against without within would could should first last next went goes going came come than your ours mine says said being having again once twice ever even else such".split(
    " ",
  ),
);
/** The words that carry a sentence's meaning, cut to five letters so "washing" meets "washed". */
export const stems = (s: string) =>
  new Set(
    (
      s
        .toLowerCase()
        .replace(/\{[^}]*\}/g, " ")
        .match(/[a-z]{4,}/g) ?? []
    )
      .filter((w) => !SMALL.has(w))
      .map((w) => w.slice(0, 5)),
  );
const shared = (a: Set<string>, b: Set<string>) => [...a].filter((q) => b.has(q));
const NOT =
  /\b(not|never|can['’]t|cannot|couldn['’]t|don['’]t|doesn['’]t|didn['’]t|isn['’]t|wasn['’]t|won['’]t|wouldn['’]t|careful|may|might|could|unless|if)\b/i;
const N = book({
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
  hundred: 100,
});
export const count = (w?: string) =>
  w === undefined ? undefined : (N[w.toLowerCase()] ?? (/^\d/.test(w) ? Number(w.replace(/,/g, "")) : undefined));

/* ---------------- which side of a comparison a clause is about ---------------- */

/** The words that name one level and none of its neighbours: "new" for New signs beside Old window. */
export function marksOf(t: Table, over: string): { level: string; re: RegExp | null }[] {
  const c = colOf(t, over),
    ls = c?.levels ?? [],
    words = (l: string) => {
      if (/^(yes|y|true)$/i.test(l))
        return over
          .toLowerCase()
          .split(/[^a-z]+/)
          .filter((w) => w.length > 2 && !SMALL.has(w));
      if (/^(no|n|false)$/i.test(l)) return ["other", "others", "without", "no"];
      const w = l
        .toLowerCase()
        .replace(/, without .*/, "")
        .split(/[^a-z\d.]+/)
        .filter((q) => q.length > 1 || /\d/.test(q));
      return [...w, ...(w[0] === "after" || w[0] === "from" ? ["after", "since", "once", "now"] : w[0] === "before" ? ["before", "until"] : [])];
    };
  // "lid" and "no_lid": the name with a "no" in it needs its "no", and the other mustn't have one.
  const bare = (l: string) => l.toLowerCase().replace(/^(no|non|without|pre)[\s_-]+/, "");
  if (ls.length === 2 && bare(ls[0]!) === bare(ls[1]!)) {
    const w = bare(ls[0]!)
        .split(/[^a-z\d]+/)
        .pop()!,
      no = `\\b(?:no|without(?: a| the)?|before(?: the)?|un)[\\s_-]?${w}`;
    return ls.map((level) => ({
      level,
      re: new RegExp(
        bare(level) === level.toLowerCase()
          ? `(?<!\\b(?:no|without|without a|without the|before|before the|un)[\\s_-]?)\\b(?:${w}|cach)\\w*`.replace("|cach", "")
          : no,
        "i",
      ),
    }));
  }
  // "No hint" and "Hint shown": the same, where one name is the other's thing gone.
  const off = ls.length === 2 ? ls.findIndex((l) => /^(?:no|non|without)[\s_-]+[a-z]{3,}$/i.test(l)) : -1,
    gone = off >= 0 ? bare(ls[off]!) : "";
  if (
    off >= 0 &&
    ls[1 - off]!.toLowerCase()
      .split(/[^a-z\d]+/)
      .includes(gone)
  ) {
    const w = gone.replace(/s$/, ""),
      no = `(?:no|without(?: a| the| any)?|un)[\\s_-]?`;
    return ls.map((level, i) => ({
      level,
      re: new RegExp(i === off ? `\\b${no}${w}|\\bwithout (?:it|one|them)\\b` : `(?<!\\b${no})\\b${w}s?\\b`, "i"),
    }));
  }
  // Day 1 is "the first day" too.
  const nth = ls.every((l) => /^(?:[a-z]+ )?\d$/i.test(l)) ? ls.map((_, i) => (FIRST[i] ? [FIRST[i]!] : [])) : ls.map(() => [] as string[]);
  const all = ls.map((l, i) => [...words(l), ...nth[i]!]);
  return ls.map((level, i) => {
    const mine = [...new Set(all[i]!)].filter(
      (w) =>
        !all.some((o, k) => k !== i && o.includes(w)) &&
        !/^(to|and|of|the|in|on)$/.test(w) &&
        (all[i]!.length === 1 || !/^(?:more|less|than)$/.test(w)),
    );
    return {
      level,
      re: mine.length
        ? new RegExp(
            `(?<![\\w.])(${mine.map((w) => (/^[a-z]{4,}$/.test(w) && !SMALL.has(w) ? `${w.slice(0, Math.max(4, w.length - 2))}\\w*` : w.replace(".", "\\."))).join("|")})(?![\\w]|\\.\\d)`,
            "i",
          )
        : null,
    };
  });
}
const THAN = /\b(than|against|compared (?:with|to)|versus|vs\.?|rather than|instead of|as (?:many|much) as)\b/i;
/** The table with this column's own values standing in as groups, for one line a group. */
export const grouped = (t: Table, name: string): Table =>
  colOf(t, name)?.levels
    ? t
    : ({ ...t, cols: t.cols.map((c) => (c.name === name ? { ...c, levels: [...new Set(c.raw.filter(Boolean))] } : c)) } as Table);
/** The one level a clause is about: the only one it names, or the one before "than". */
export function about(t: Table, over: string, clause: string): string | null {
  // "More than doubled in the north" compares with a number, so it has no second side.
  const ms = marksOf(t, over),
    cut = clause
      .replace(
        /\b(?:more|less|fewer|other|rather) than(?= (?:half|twice|a (?:third|quarter|fifth)|one|two|three|four|five|six|seven|eight|nine|ten|doubl|trebl|tripl|quadrupl|halv|\{|[£$€]?\d))/gi,
        (w) => "_".repeat(w.length),
      )
      .search(THAN),
    named = (s: string) => ms.filter((q) => q.re?.test(s)).map((q) => q.level);
  const all = named(clause);
  if (all.length === 1) return cut >= 0 && !named(clause.slice(0, cut)).length ? null : all[0]!;
  if (all.length > 1 && cut > 0) {
    const a = named(clause.slice(0, cut));
    return a.length === 1 ? a[0]! : null;
  }
  return null;
}
const levelOf = (f: F, over: string) => f.conds.find((c) => c.col === over && c.op === "=")?.value;
/** The comparisons a marked fact takes part in: itself, or those with it on one side. */
function comparisons(m: Settled, at: At): F[] {
  if (!at) return [];
  const { f } = at;
  if (f.parts) return [f];
  return m.facts.filter((q) => q.parts && q.table === f.table && (q.parts[0] === f || q.parts[1] === f) && q.kind !== "ratio");
}
const sayUnit = (q: F | Said) => q.unit ?? "";

/* ---------------- the tests ---------------- */

type Said2 = { s: string; at: At; facts: F[]; saids: Said[]; m: Settled };
const CAUSE =
  /\b(caus(?:e[sd]?|ing)|prov(?:es?|ed|en|ing)|proof|thanks to|because|due to|leads? to|led to|results? in|resulted in|guarantees?|the reason)\b/i;
export const causes = (s: string) => CAUSE.exec(s)?.[0] ?? null;
/** "One door let in more than half of the visitors", over a log that says which door each visitor used: a share of the log, and no more than that. */
const loggedCause = (m: Settled, s: string, at: At): boolean => {
  const h =
      at &&
      /\bcaused (?:(?:more than|over|nearly|almost|about|just over|less than) )?(?:most|half|two thirds|three quarters|(?:a|one) (?:third|quarter|fifth|tenth)|\{[FS]\d+\}|\d+|[a-z]+)(?: (?:out )?of)?(?: the| all)? (?:\d+ )?([a-z]+)\b/i.exec(
        s,
      ),
    t = at && tableOf(m, at.v.table);
  if (!h || !at || !t) return false;
  const src = t.summary ? (tableOf(m, t.summary.from ?? "") ?? t) : t,
    rows = stems(`${t.rowName} ${src.rowName} ${src.from.file.replace(/\.\w+$/, "")} ${plainName(at.v.y[0] ?? "")}`);
  return (!!t.summary || at.v.form === "shares") && [...stems(h[1]!)].some((w) => rows.has(w));
};
/** Harm and cure are bigger words than any count. They stand only when the write-up uses them. */
const HARM = /\b(damag|harm|ruin|destroy|impair|cure|transform|prevent|protect|eliminat|wreck|poison|revolution|addict|genius|perfect|guarantee)\w*/i;

/** The write-up makes this claim itself: the same kind of word, about the same things, and not as a doubt. */
function backed(m: Settled, s: string, kind: RegExp, need: number, more: (q: Sentence, hit: RegExpExecArray) => boolean = () => true): boolean {
  const mine = stems(s);
  return m.sentences.some((q) => {
    const hit = kind.exec(q.text);
    return (
      !!hit &&
      !q.wary &&
      !NOT.test(q.text.slice(Math.max(0, hit.index - 60), hit.index)) &&
      shared(mine, stems(q.text)).length >= need &&
      more(q, hit)
    );
  });
}

/** "{a} to {b}", "{b} against {a}", "{b}, up from {a}": which number is where it began. */
export function runs(
  s: string,
  vals: Map<string, F | Said>,
): { from: number; to: number; at: number; gap: string; head: string; ids: [string, string] }[] {
  const slots = [...s.matchAll(/\{([FS]\d+)\}/g)],
    out: ReturnType<typeof runs> = [];
  for (let i = 0; i + 1 < slots.length; i++) {
    const a = slots[i]!,
      b = slots[i + 1]!,
      A = vals.get(a[1]!),
      B = vals.get(b[1]!);
    if (!A || !B || sayUnit(A) !== sayUnit(B)) continue;
    const head = s.slice(i ? slots[i - 1]!.index + slots[i - 1]![0].length : 0, a.index),
      gap = s.slice(a.index + a[0].length, b.index),
      tail = s.slice(b.index + b[0].length, b.index + b[0].length + 26);
    const forth = { from: A.value, to: B.value },
      back = { from: B.value, to: A.value },
      keep = (q: { from: number; to: number }) => out.push({ ...q, at: a.index, gap, head, ids: [a[1]!, b[1]!] });
    if (/\bfrom\s+(?:about |around |just |nearly |only )?$/i.test(head) && /\bto\b/i.test(gap)) keep(forth);
    else if (THAN.test(gap) || /\bfrom\s+(?:about |around |just |only )?$/i.test(gap)) keep(back);
    else if (/^\W*(?:\w+\s+){0,3}?(?:after|now|since)\b/i.test(gap) && /^\W*(?:\w+\s+){0,3}?before\b/i.test(tail)) keep(back);
    else if (/^\W*(?:\w+\s+){0,3}?before\b/i.test(gap) && /^\W*(?:\w+\s+){0,3}?(?:after|now|since)\b/i.test(tail)) keep(forth);
    else if (/\b(?:to|then|until|now|today|afterwards)\b|→|->/i.test(gap)) keep(forth);
  }
  return out;
}

/** What a test found: the over-claim in words, true when the numbers bear the sentence out, null when they can't say. */
type Verdict = string | true | null;
const FIRST = ["first", "second", "third", "fourth", "fifth"];
const only = (a: string, b: string) => {
  const w = (x: string) =>
      new Set(
        x
          .toLowerCase()
          .replace(/_/g, " ")
          .match(/[a-z]{3,}/g) ?? [],
      ),
    o = w(b);
  return [...w(a)].filter((q) => !o.has(q));
};
/** Which of two paired columns a clause names: "on the desk" or "in another room". */
function sideOf(p: { a: string; b: string }, clause: string): 1 | -1 | 0 {
  const has = (l: string[]) =>
      l.some((w) => new RegExp(`\\b${w === "other" ? "(?:an)?other|elsewhere|away|without" : w.slice(0, 5)}`, "i").test(clause)),
    a = has(only(p.a, p.b)),
    b = has(only(p.b, p.a));
  return a === b ? 0 : a ? 1 : -1;
}
/** The run a column is cut into, finest first: three stretches say more than before and after. */
const stagesOf = (t: Table, v: View) =>
  t.cols
    .filter((c) => c.levels && c.ordered && (c.spans?.on === v.x || c.name === v.x || c.name === v.by))
    .sort((a, b) => b.levels!.length - a.levels!.length);
const middles = (m: Settled, t: Table, v: View, c: Col) =>
  c.levels!.map(
    (l) =>
      m.facts.find(
        (x) =>
          x.table === t.id &&
          ["share", "mean", "median"].includes(x.kind) &&
          x.cols[0] === v.y[0] &&
          x.conds.length === 1 &&
          levelOf(x, c.name) === l,
      )?.value,
  );
/** The unit the measurements are in, whatever the marked number itself is counted in: "four times quicker" is about milliseconds. */
const scale = (m: Settled, at: At) => {
  if (!at) return undefined;
  const u = ["ratio", "percent", "count", "tail"].includes(at.f.kind) ? colOf(tableOf(m, at.f.table)!, at.v.y[0])?.unit : at.f.unit;
  return u === "points"
    ? "%"
    : (u ?? plainly(kindOf(undefined, at.v.y[0] && !["ratio", "percent", "count", "tail", "share"].includes(at.f.kind) ? plainName(at.v.y[0]) : "")));
};
/** A column with no unit whose name says what it holds, "Noise" or "Price", is read with that quantity's own words. */
const plainly = (k: Kind | null) =>
  k ? ({ sound: "dB", cost: "£", heat: "°C", force: "N", time: "min" } as Partial<Record<Kind, string>>)[k] : undefined;
/** Which side of the straight line through the other rows this one stands on. */
function offLine(t: Table, v: View, f: F): number {
  const x = colOf(t, v.x)?.num,
    y = colOf(t, v.y[0])?.num,
    c = f.conds[0],
    on = c && colOf(t, c.col);
  if (!x || !y || !c || !on) return 0;
  const me = [...Array(t.n).keys()].find((i) => t.keep[i] === 1 && (on.raw[i] === c.value || String(on.num?.[i]) === c.value) && y[i] === f.value),
    rest = [...Array(t.n).keys()].filter((i) => i !== me && t.keep[i] === 1 && Number.isFinite(x[i]!) && Number.isFinite(y[i]!));
  if (me === undefined || rest.length < 3) return 0;
  const mx = rest.reduce((a, i) => a + x[i]!, 0) / rest.length,
    my = rest.reduce((a, i) => a + y[i]!, 0) / rest.length,
    b = rest.reduce((a, i) => a + (x[i]! - mx) * (y[i]! - my), 0) / rest.reduce((a, i) => a + (x[i]! - mx) ** 2, 0);
  return Math.sign(y[me]! - (my + b * (x[me]! - mx)));
}
/** A word of direction against the numbers. */
/** Where a bigger number is the worse one. */
const HURTS =
  /nervous|anxi|worr|stress|pain|\bache|sore|tired|fatigue|\berrors?\b|mistake|fault|\bfail|defect|delay|late\b|waiting|complain|injur|accident|death|crime|theft|pollut|\bnoise|litter|waste|absen|symptom|debt/i;
function direction(q: Said2, vals: Map<string, F | Said>): Verdict {
  const { s, at, m } = q,
    f = at?.f,
    unit = scale(m, at),
    sore = !!f && HURTS.test(f.cols[0] ?? ""),
    ms = moves(s, unit, f && f.of !== undefined).map((x) =>
      sore && /^(?:better|worse|improv\w*)$/i.test(x.word) ? { ...x, way: -x.way as 1 | -1 } : x,
    ),
    ways = new Set(ms.map((x) => x.way));
  if (!ms.length) return null;
  const wrong = (w: Move, way: number): Verdict =>
    way === 0 ? null : Math.sign(way) !== w.way ? `"${w.word}", and the numbers go ${way > 0 ? "up" : "down"}` : true;
  // Two numbers with "to" or "against" between them settle it, each pair by the word nearest to it.
  const rs = runs(s, vals);
  let sure = false;
  for (const r of rs) {
    const end = r.at + r.ids[0].length + 2,
      w =
        ms.filter((x) => x.at > end && x.at < end + r.gap.length).pop() ??
        ms.filter((x) => x.at < r.at).pop() ??
        ms.find((x) => x.at > end + r.gap.length);
    if (!w) continue;
    const bad = wrong(w, r.to - r.from);
    if (typeof bad === "string") return bad;
    sure = true;
  }
  if (rs.length) return sure || null;
  if (!f || !at) return null;
  const t = tableOf(m, f.table)!,
    line2 = ["slope", "link"].includes(f.kind);
  // Good and bad are the writer's to say: a slope holds neither.
  if (line2 && /\b(better|worse)\b/i.test(s) && !backed(m, s, /\b(better|worse|agree\w*|accura\w*|closer)\b/i, 1))
    return '"better" isn\'t in the material';
  // "A shallower line than the first": two slopes, side by side.
  const steep = /\b(steeper|shallower|flatter)\b/i.exec(s),
    g = steep && line2 ? colOf(t, f.conds.find((c) => colOf(t, c.col)?.levels)?.col ?? at.v.by) : undefined;
  if (steep && g?.levels) {
    const who = about(t, g.name, s),
      mine = m.facts.filter(
        (x) =>
          x.table === t.id && x.kind === "slope" && x.cols[0] === f.cols[0] && x.cols[1] === f.cols[1] && x.conds.length === 1 && levelOf(x, g.name),
      ),
      a = mine.find((x) => levelOf(x, g.name) === who),
      rest = mine.filter((x) => x !== a);
    return a && rest.length
      ? wrong(
          { way: /steep/i.test(steep[0]) ? 1 : -1, at: steep.index, word: steep[0] },
          rest.every((x) => a.value > x.value) ? 1 : rest.every((x) => a.value < x.value) ? -1 : 0,
        )
      : null;
  }
  // "Slipped back to {S4}": the step into the stretch that number belongs to.
  const into = /\b(?:back |up |down |again )?to (?:about |around |just |only )?\{([FS]\d+)\}/i.exec(s),
    before = into && ms.filter((x) => x.at < into.index).pop();
  if (into && before)
    for (const c of stagesOf(t, at.v)) {
      const x = vals.get(into[1]!)!,
        k = c.levels!.findIndex((l) =>
          m.facts.some(
            (y) => y.table === t.id && !y.parts && y.conds.length === 1 && levelOf(y, c.name) === l && (y === x || y.meets.some((h) => h.s === x)),
          ),
        ),
        v = middles(m, t, at.v, c);
      if (k > 0 && v[k] !== undefined && v[k - 1] !== undefined) return wrong(before, v[k]! - v[k - 1]!);
    }
  // "The rise shrinks to {F26}": what is left of the change once some rows are out.
  const shrunk =
      /\b(rise|gain|increase|growth|jump|fall|drop|cut)\b[^,;]*?\b(?:shrinks?|shrank|falls?|fell|drops?|dropped|slips?|slipped|comes? down|is cut)\s+to (?:about |around |just |only )?\{(F\d+)\}/i.exec(
        s,
      ),
    left2 = shrunk && vals.get(shrunk[2]!);
  if (shrunk && left2 && "kind" in left2 && left2.parts) {
    const all = m.facts.find(
      (x) =>
        x !== left2 &&
        x.kind === left2.kind &&
        x.table === left2.table &&
        x.cols[0] === left2.cols[0] &&
        !/, without /.test(x.words) &&
        x.parts?.some((p) => p.where === left2.parts![0].where) &&
        x.parts.every((p) => p.conds.length === 1) &&
        Math.abs(x.value) > Math.abs(left2.value) &&
        Math.sign(x.value) === Math.sign(left2.value),
    );
    if (all && (/^(fall|drop|cut)$/i.test(shrunk[1]!) ? -1 : 1) === Math.sign(left2.value)) return true;
  }
  // One row that stands off the line: "far below it", "fewer than its width suggests".
  if (
    at.v.form === "cloud" &&
    f.n === 1 &&
    ["min", "max"].includes(f.kind) &&
    ways.size === 1 &&
    /\b(?:below|above|under|over) (?:the|its|their) (?:\w+ )?(?:line|trend)\b|\bthan (?:its|the|their|you|expected)\b/i.test(s)
  )
    return wrong(ms[0]!, offLine(t, at.v, f));
  // Wherever two columns are drawn against each other, "wider had more" and "bigger all the way along" are about the whole run of them.
  const line =
    at.v.x && !line2
      ? (q.facts.find((x) => x.kind === "slope") ??
        m.facts
          .filter(
            (x) =>
              x.table === f.table &&
              ["slope", "link"].includes(x.kind) &&
              !x.unclear &&
              x.cols[0] === at.v.y[0] &&
              x.cols[1] === at.v.x &&
              x.conds.every((c) => c.op === "!="),
          )
          .sort((a, b) => Number(b.kind === "slope") - Number(a.kind === "slope"))[0])
      : undefined;
  if (line) {
    const cut = /\b(ha[ds]|have|got|gets?|held|holds?|saw|with)\b/i.exec(s),
      left = cut ? ms.filter((x) => x.at < cut.index) : [],
      right = cut ? ms.filter((x) => x.at > cut.index) : [];
    if (
      /^(wid|narrow|tall|long|short|heav|light|old|young|bigg|small|larg|high|low|more|fewer|less|warm|cool)/i.test(left[0]?.word ?? "") &&
      left[0]!.at < 6 &&
      right.length
    )
      return wrong(right[0]!, line.value * left[0]!.way);
    if (q.facts.includes(line) && ways.size === 1) return wrong(ms[0]!, line.value);
    const run =
        /\b(all the way|all along|along the|throughout|steadily|with distance)\b/i.exec(s) ??
        new RegExp(`\\b(?:with|as)\\b[^,]*\\b(?:${[...stems(at.v.x!)].join("|") || "\u0000"})`, "i").exec(s),
      w = run && ms.filter((x) => x.at < run.index + 20).pop();
    if (w) return wrong(w, line.value);
  }
  // "Wider beds had more seedlings" and "narrower beds had fewer" are one claim.
  if (line2) {
    const cut =
        /\b(ha[ds]|have|got|gets?|means?|meant|go(?:es)? with|went with|saw|sees?|held|holds?|took|takes?|gives?|gave|show(?:s|ed)?|came with|comes? with)\b|,/i.exec(
          s,
        ),
      left = cut ? ms.filter((x) => x.at < cut.index) : [],
      right = cut ? ms.filter((x) => x.at > cut.index) : ms;
    if (left.length && right.length) return wrong(right[0]!, f.value * left[left.length - 1]!.way);
    // "Soil with more clay drained more slowly": a word on the bottom scale's own name says where, and the other says what.
    const xs = [...stems(plainName(f.cols[1] ?? ""))],
      onX = ms.filter((x) => xs.some((w) => new RegExp(`^\\s+(?:\\w+\\s+)?${w.slice(0, 4)}`, "i").test(s.slice(x.at + x.word.length)))),
      rest = ms.filter((x) => !onX.includes(x));
    if (onX.length === 1 && rest.length === 1) return wrong(rest[0]!, f.value * onX[0]!.way);
    // A lone "longer" in front of the thing on the bottom scale is half a sentence.
    if (ways.size === 1 && ms[0]!.at < 6 && /er$/i.test(ms[0]!.word)) return null;
    return ways.size > 1 ? null : wrong(ms[0]!, f.value);
  }
  // Each one's own difference, "desk minus other room": the side the sentence names is the one that is larger or smaller.
  const pair = (m.pairs.get(t.id) ?? []).find((p) => p.diff === f.cols[0]);
  if (pair) {
    if (!["mean", "median"].includes(f.kind) && !m.facts.some((x) => x.kind === "mean" && x.cols[0] === pair.diff && !x.conds.length)) return null;
    const mean = ["mean", "median"].includes(f.kind) ? f : m.facts.find((x) => x.kind === "mean" && x.cols[0] === pair.diff && !x.conds.length)!,
      k = sideOf(pair, s);
    // How many went that way was held against the counts already.
    if (portionOf(s) || q.facts.some((x) => x.kind === "count" && x.cols[0] === pair.diff)) return ways.size === 1 || null;
    return k && ways.size === 1 ? wrong(ms[0]!, k * mean.value) : null;
  }
  // "Kept rising" is a claim about the end of the run, so the last step has to go that way too.
  const kept = /\b(?:kept|keeps|keep) (?:on )?\w+ing\b|\bcontinued to\b|\bsteadily\b|\bstill (?:rising|falling|growing|climbing)\b/i.exec(s),
    stages = at.v.x ? stagesOf(t, at.v) : [];
  if (kept)
    for (const c of stages) {
      const vs = middles(m, t, at.v, c),
        a = vs[vs.length - 2],
        b = vs[vs.length - 1],
        w = ms.find((x) => x.at >= kept.index) ?? ms[0]!;
      if (vs.length > 2 && a !== undefined && b !== undefined) {
        const bad = wrong(w, b - a);
        if (typeof bad === "string") return bad;
      }
    }
  if (f.kind === "change") {
    // "Two runs of shrinking stones" is about each side of the line, not the step across it.
    const each = /\b(?:runs|stretches|halves|sections) of\b|\b(?:each|either|both) sides?\b/i.test(s),
      parts = each
        ? m.facts.filter(
            (x) =>
              x.table === t.id &&
              x.kind === "link" &&
              x.conds.length === 1 &&
              colOf(t, x.conds[0]!.col)?.spans?.on === at.v.x &&
              x.cols.includes(at.v.y[0]!) &&
              x.cols.includes(at.v.x!),
          )
        : [];
    if (parts.length) {
      const l = new Set(parts.map((x) => Math.sign(x.value)));
      return l.size === 1 ? wrong(ms[0]!, [...l][0]!) : null;
    }
    return ways.size > 1
      ? null
      : wrong(ms[0]!, /\bjust (?:before|short of)\b/i.test(s) && !/\b(?:past|after|beyond)\b/i.test(s) ? -f.value : f.value);
  }
  const lines = parted(t, at.v, s, ms, (p) => about(t, at.v.by!, p), m.said, m.sentences);
  if (lines !== undefined) return lines;
  const order = (steps: number[]): Verdict =>
    ms.slice(0, 2).some((x, i) => x.way !== steps[i]) && !(ms.length > 2)
      ? `"${ms[0]!.word}" then "${ms[1]!.word}", and the numbers go the other way`
      : true;
  const turns = ways.size > 1 && /\b(then|but|before|and|later|until)\b/i.test(s);
  // "Rose after the notice, then slipped": the order of the words is the order of the steps.
  if (turns)
    for (const c of stages) {
      const v = middles(m, t, at.v, c),
        steps = v.slice(1).map((x, i) => (x !== undefined && v[i] !== undefined ? Math.sign(x - v[i]!) : 0));
      if (steps.length > 1 && !steps.includes(0)) return order(steps);
    }
  const cs = comparisons(m, at),
    over = f.over ?? cs[0]?.over ?? (f.of !== undefined ? [at.v.x, at.v.by].find((c) => c && c !== f.cols[0] && levelOf(f, c)) : undefined),
    col = colOf(t, over);
  if (!over || !col?.levels) return null;
  const at2 = (l: string) =>
    cs.flatMap((c) => c.parts!).find((p) => levelOf(p, over) === l) ??
    m.facts.find(
      (x) =>
        x.table === f.table &&
        x.kind === (f.parts?.[0].kind ?? f.kind) &&
        x.cols[0] === f.cols[0] &&
        x.conds.length === (f.parts?.[0] ?? f).conds.length &&
        levelOf(x, over) === l &&
        x.conds.every((c) => c.col === over || (f.parts?.[0] ?? f).conds.some((d) => d.col === c.col && d.value === c.value)),
    );
  const vs = col.levels.map((l) => at2(l)?.value),
    steps = col.ordered ? vs.slice(1).map((x, i) => (x !== undefined && vs[i] !== undefined ? Math.sign(x - vs[i]!) : 0)) : [];
  if (col.ordered && steps.length > 1 && !steps.includes(0)) {
    if (ways.size > 1) return turns ? order(steps) : null;
    return steps.includes(ms[0]!.way) || vs.some((x) => x !== undefined && vs[0] !== undefined && Math.sign(x - vs[0]!) === ms[0]!.way)
      ? true
      : wrong(ms[0]!, steps[0]!);
  }
  if (ways.size > 1) return null;
  // With nobody named, a change is told from the one that went without.
  const bases = col.levels.filter((l) => BASE.test(l)),
    who = about(t, over, s) ?? (col.levels.length === 2 && bases.length === 1 ? col.levels.find((l) => l !== bases[0])! : null);
  let d: { conds: F["conds"]; value: number }[] | undefined = f.parts ?? cs[0]?.parts;
  // Two counts out of different wholes are compared as shares.
  if (!d && f.of && col.levels.length === 2) {
    const two = col.levels.map((l) =>
      m.facts.find(
        (x) =>
          x.table === f.table &&
          x.kind === f.kind &&
          x.of &&
          x.cols[0] === f.cols[0] &&
          x.conds.length === f.conds.length &&
          levelOf(x, over) === l &&
          x.conds.every((c) => c.col === over || f.conds.some((k) => k.col === c.col && k.value === c.value)),
      ),
    );
    if (two[0] && two[1]) d = two.map((x) => ({ conds: x!.conds, value: x!.value / x!.of! }));
  }
  if (!d) return null;
  const lv = (x: { conds: F["conds"] }) => x.conds.find((c) => c.col === over && c.op === "=")?.value,
    [a, b] = [lv(d[0]!), lv(d[1]!)],
    gap = d[1]!.value - d[0]!.value;
  if (who === b || (who === null && col.ordered)) return wrong(ms[0]!, gap);
  if (who === a)
    return wrong(
      ms[0]!,
      col.ordered && !THAN.test(s) && !/\b(fewer|less|more|higher|lower|smaller|bigger|larger|shorter|longer)\b/i.test(ms[0]!.word) ? gap : -gap,
    );
  return null;
}
/** Where the rows can't say which way, the write-up has to: the same direction in a sentence about the same things. */
function told(m: Settled, s: string, unit: string | undefined, vals: Map<string, F | Said>): string | null {
  const ms = moves(s, unit),
    pace = [...s.matchAll(SLOWER), ...s.matchAll(FASTER)].map((x) => x[0]),
    mine = stems(s);
  if (!ms.length && !pace.length) return null;
  const nums = [...vals.values()]
    .map((x) => ("kind" in x ? x.meets.map((h) => h.s.text) : [x.text]))
    .flat()
    .filter((x) => /\d/.test(x));
  // A number the write-up calls "slower by 14 ms" can't be called shorter here.
  if (ms.length && new Set(ms.map((x) => x.way)).size === 1 && vals.size === 1) {
    const x = [...vals.values()][0]!,
      from = ("kind" in x ? x.meets.map((h) => h.s) : [x])
        .flatMap((h) => h.where)
        .filter((k) => !k.wary && k.under !== "table")
        .map((k) => new Set(moves(k.text, unit).map((w) => w.way)))
        .filter((w) => w.size === 1);
    if (from.length && from.every((w) => !w.has(ms[0]!.way))) return `"${ms[0]!.word}", and the write-up says the opposite of that number`;
  }
  for (const k of m.sentences) {
    if (k.wary) continue;
    for (const part of k.text.split(/;|, but | but |, and (?=\d)| and (?=\d)/)) {
      const its = moves(part, unit),
        way = new Set(its.map((x) => x.way)),
        same = ms.length ? way.size === 1 && ms.some((x) => way.has(x.way)) : pace.some((p) => new RegExp(`\\b${p.slice(0, 4)}`, "i").test(part));
      if (same && !NOT.test(part) && shared(mine, stems(part)).length >= (nums.some((n) => part.includes(n)) ? 1 : 2)) return null;
      if (
        ms.length &&
        new Set(ms.map((x) => x.way)).size > 1 &&
        way.size > 1 &&
        its[0]!.way === ms[0]!.way &&
        shared(mine, stems(k.text)).length >= 2
      )
        return null;
    }
  }
  return `"${ms[0]?.word ?? pace[0]}" isn't in the numbers or the write-up`;
}

/** "From the lid's number to the one without it" runs backwards: what came first, or went without, is where a change begins. */
export const BASE = /^(no|not|non|without|before|baseline|control|placebo|old|off|none|pre)([\s_-]|$)/i;
function backwards(q: Said2, vals: Map<string, F | Said>): string | null {
  const { s, at, m } = q;
  if (!at) return null;
  const t = tableOf(m, at.v.table)!,
    cs = [at.v.by, at.f.over, at.v.x].map((n) => colOf(t, n)).filter((c) => c?.levels);
  for (const r of runs(s, vals))
    for (const c of cs) {
      const lv = (id: string) => {
          const x = vals.get(id)!;
          if (!("kind" in x) && x.unit === "%") {
            const f = m.facts.find(
              (k) =>
                k.table === t.id &&
                k.kind === "count" &&
                k.of &&
                k.cols[0] === at.v.y[0] &&
                Math.abs((100 * k.value) / k.of - x.value) < 0.6 &&
                levelOf(k, c!.name),
            );
            if (f) return levelOf(f, c!.name);
          }
          const fs =
            "kind" in x
              ? [x]
              : m.facts
                  .filter((f) => f.table === t.id && !f.parts && f.meets.some((h) => h.s === x))
                  .sort((a, b) => b.meets.find((h) => h.s === x)!.q - a.meets.find((h) => h.s === x)!.q);
          return fs.map((f) => levelOf(f, c!.name)).find(Boolean);
        },
        a = lv(r.ids[0]),
        b = lv(r.ids[1]);
      if (!a || !b || a === b) continue;
      if ((/\bfrom\s+(?:\w+\s+)?$/i.test(r.head) && /\bto\b/i.test(r.gap)) || /\b(now|today|afterwards)\b/i.test(r.gap)) {
        if ((c!.spans && c!.levels!.indexOf(a) > c!.levels!.indexOf(b)) || (BASE.test(b) && !BASE.test(a)))
          return `it runs from ${a} to ${b}, the wrong way round`;
      }
      // "After the ruling: {x} against {y}" puts the number for after first.
      else if (THAN.test(r.gap)) {
        const who = about(t, c!.name, s.replace(/\{[^}]*\}.*$/, ""));
        if (who === b) return `{${r.ids[0]}} is the number for ${a}, and the words say ${b}`;
      }
    }
  return null;
}

/** "{x} with the old window" when {x} is the new signs' number. */
function sides(q: Said2, vals: Map<string, F | Said>): string | null {
  const { s, at, m } = q;
  if (!at || /\bfrom\s+\{/.test(s)) return null;
  const t = tableOf(m, at.v.table)!,
    over = at.f.over ?? comparisons(m, at)[0]?.over ?? at.v.by ?? at.v.x,
    col = colOf(t, over);
  if (!over || !(col?.levels || col?.type === "label")) return null;
  const known = (x: F | Said): string | undefined => {
    if ("kind" in x) return x.parts ? undefined : levelOf(x, over);
    const f = m.facts
      .filter((k) => k.table === t.id && k.meets.some((h) => h.s === x))
      .sort((a, b) => b.meets.find((h) => h.s === x)!.q - a.meets.find((h) => h.s === x)!.q)[0];
    return f && !f.parts ? levelOf(f, over) : undefined;
  };
  const tt = col.levels ? t : ({ ...t, cols: t.cols.map((c) => (c === col ? { ...c, levels: c.raw.filter(Boolean) } : c)) } as Table);
  // Clause by clause, so each number answers for the words beside it.
  for (const clause of s.split(/[,;:]| and | but |\bagainst\b|\bcompared (?:with|to)\b|\bversus\b|\bthan\b/i)) {
    const ids = [...clause.matchAll(/\{([FS]\d+)\}/g)].map((x) => x[1]!);
    if (ids.length !== 1) continue;
    // With one number and one name in the sentence, they belong together wherever the comma falls.
    const mine = known(vals.get(ids[0]!)!),
      who =
        about(tt, over, clause.replace(/\b(before|without|until) (the )?(?=new)/gi, "")) ??
        (vals.size === 1 && !THAN.test(s) && !/\b(?:up|down) from\b/i.test(s) ? about(tt, over, s) : null);
    if (!mine || !who || mine === who) continue;
    // The same figure may be two things in the rows, "80p" the rise in one and the price of the other: it is the one that is named.
    const as = vals.get(ids[0]!)!;
    if (
      !("kind" in as) &&
      m.facts.some((f) => f.table === t.id && !f.parts && f.kind === "value" && f.meets.some((h) => h.s === as) && levelOf(f, over) === who)
    )
      continue;
    if (/^(after|from|weeks?|days?)/i.test(who) && colOf(tt, over)!.levels!.length > 2) continue;
    return `{${ids[0]}} is the number for ${mine}, and the words say ${who}`;
  }
  return null;
}

const ALL = /\b(all|every(?:one|body|thing)?|each and every|always|both)\b/i,
  NONE = /\b(none|nobody|no one|not one|not a single|never|nothing|zero (?:of|out)|0 of)\b/i;
const PASSED = /\b(pass\w*|reach\w*|beat\w*|above|over|met|meets?|made it|clear\w*|succeed\w*|found|finish\w*|stronger|higher|improv\w*)\b/i,
  FAILED = /\b(fail\w*|fell short|below|under|short|miss\w*|broke|refus\w*|lower|weaker|worse)\b/i;
const pole = (s: string) => {
  const p = PASSED.test(s),
    f = FAILED.test(s);
  return p === f ? 0 : p ? 1 : -1;
};
/** "None of six passed", "every cube beat it", "all but one": the count settles it, or the write-up says the same of the same count. */
function every(q: Said2): string | null {
  const { m, at, facts } = q,
    s = q.s
      .replace(LASTS, " ")
      .replace(
        /\b(?:at|after|above|in) all\b|\ball (?:along|day|over|year|round|the way|right|together|in all|summer|winter|week)\b|\bno (?:clear|real|big|significant)\b|\bevery (?:single )?(?:second|minute|hour|day|night|morning|evening|week|month|term|year|time)\b/gi,
        " ",
      );
  const bar = /\b(?:every \w+|all) (?:but|except)\b/i.test(q.s) ? counted(m, q.s, at) : null;
  if (bar) return bar.ok ? null : `"${bar.text}" isn't what the rows count`;
  const hit = NONE.exec(s) ?? ALL.exec(s);
  if (!hit) return null;
  // "Not everyone" is true of any count short of the whole.
  if (!NONE.test(hit[0]) && /\bnot\s+$/i.test(s.slice(0, hit.index))) {
    const over = [at?.f, ...facts].filter((x): x is F => !!x && x.of !== undefined && x.kind === "count");
    return over.some((x) => x.value === x.of) ? `"not ${hit[0]}" isn't what the count says` : null;
  }
  const none = NONE.test(hit[0]),
    word = hit[0],
    rest = s.slice(hit.index),
    but = /^all but (\w+)/i.exec(rest),
    n = count(/^\S+(?: of)?(?: the| my| our)? (\w+)/i.exec(rest)?.[1]),
    way = pole(rest);
  if (/^both$/i.test(word)) return null;
  const pool = [at?.f, ...facts].filter((x): x is F => !!x && x.of !== undefined);
  if (but) {
    const k = count(but[1]) ?? 1;
    return pool.some((x) => x.kind !== "share" && (x.value === x.of! - k || x.value === k)) || backed(m, q.s, /\ball but\b/i, 1)
      ? null
      : `"all but" isn't what the count says`;
  }
  if (pool.some((x) => (none ? x.value === 0 : x.kind === "share" ? x.value === 100 : x.value === x.of))) return null;
  // "Never under the guideline": every reading of the group the sentence is about, held against the line itself.
  {
    const line = at && levelLine(m, at.v, at.f),
      t = at && tableOf(m, at.v.table)!,
      y = t && colOf(t, at.v.y[0]),
      up = OVER.test(rest),
      low = UNDER.test(rest);
    if (
      at &&
      t &&
      y?.num &&
      line?.kind === "aim" &&
      !at.v.small &&
      up !== low &&
      /\b(?:limit|target|threshold|goal|standard|guideline|line|minimum|maximum)\b/i.test(rest)
    ) {
      const over = at.v.by ?? undefined,
        g = over ? colOf(t, over) : undefined,
        who = g?.levels ? about(t, over!, q.s) : null,
        is = Array.from({ length: t.n }, (_, i) => i).filter(
          (i) => t.keep[i] === 1 && Number.isFinite(y.num![i]!) && (!who || g!.levels![g!.lv![i]!] === who),
        ),
        hits = is.filter((i) => (up ? y.num![i]! > line.value : y.num![i]! < line.value)).length;
      if (is.length && (n === undefined || n === is.length)) return hits === (none ? 0 : is.length) ? null : `"${word}" isn't what the readings say`;
    }
  }
  if (at) {
    // Counts against an aim, for the level the words name or the one that is marked.
    const t = tableOf(m, at.f.table)!,
      over = at.v.by ?? at.v.x,
      aims = m.facts.filter((x) => x.table === t.id && x.kind === "count" && x.aim && x.conds.length >= 2),
      named = over ? about(t, over, q.s) : null,
      lv = named ?? (over ? levelOf(at.f, over) : undefined);
    if (aims.length && over && way) {
      const here = aims.filter(
        (x) =>
          x.cols[0] === at.f.cols[0] &&
          (!lv || x.conds.some((c) => c.col === over && c.value === lv)) &&
          at.v.only.every((o) => x.conds.some((c) => c.col === o.col && c.value === o.value)),
      );
      if (here.length)
        return here.every((x) => (none === way > 0 ? x.value === 0 : x.value === x.of) && (n === undefined || n === x.of))
          ? null
          : `"${word}" isn't what the count says`;
    }
    // How many went each way is known, and it wasn't all of them.
    const ways = m.facts.filter(
      (x) =>
        x.table === t.id &&
        x.kind === "count" &&
        x.cols[0] === at.f.cols[0] &&
        x.conds.some((c) => c.op === ">" || c.op === "<") &&
        x.conds.length === 1 &&
        !x.aim,
    );
    if (!none && ways.length && !ways.some((x) => x.value === x.of)) return `"${word}" isn't what the count says`;
  }
  const sum = counted(m, q.s, at);
  if (sum) return sum.ok ? null : `"${sum.text}" isn't what the rows count`;
  const kind = none ? NONE : ALL,
    own = at ? levelOf(at.f, at.v.by ?? at.v.x ?? "") : undefined;
  const same = (k: Sentence, h: RegExpExecArray) => {
    const r = k.text.slice(h.index),
      c = count(/^\S+(?: of)?(?: the| my| our| these)? (\w+)/i.exec(r)?.[1]),
      p = pole(r.split(/[.;]/)[0]!);
    if (way && p && way !== p) return false;
    // It has to be said of the same group: "at 20% all six" is not "at 40% all six".
    if (own && at) {
      const t = tableOf(m, at.v.table)!,
        over = at.v.by ?? at.v.x!,
        who = colOf(t, over)?.levels ? about(t, over, k.text) : null,
        mine = about(t, over, q.s) ?? own;
      if (who && who !== mine) return false;
    }
    return n !== undefined ? c === n : true;
  };
  return backed(m, q.s, kind, n !== undefined ? 0 : 2, same) ? null : `"${word}" isn't what the count says`;
}

/** "Three in four", "five people out of six", "two thirds": a share said in words, as a number. */
function portionOf(s: string): { p: number; text: string; near: number } | null {
  const h =
    /\b(one|two|three|four|five|six|seven|eight|nine|ten)(?: (?!of\b|in\b|out\b)[a-z]+)?(?: out of| in| of)(?: every| the)? (two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|twenty)\b/i.exec(
      s,
    );
  if (h) {
    const a = count(h[1])!,
      b = count(h[2])!;
    return a <= b ? { p: (100 * a) / b, text: h[0], near: 100 / b / 3 } : null;
  }
  const w = /\b(two|three) (thirds|quarters|fifths)\b/i.exec(s);
  return w
    ? { p: (100 * count(w[1])!) / ({ thirds: 3, quarters: 4, fifths: 5 } as Record<string, number>)[w[2]!.toLowerCase()]!, text: w[0], near: 4 }
    : null;
}
/** One of two paired columns named beside the other one's number. */
function paired(q: Said2, vals: Map<string, F | Said>): string | null {
  const { s, at, m, facts } = q;
  if (!at) return null;
  const p = (m.pairs.get(at.v.table) ?? []).find((x) => x.diff === at.v.y[0]);
  if (!p) return null;
  // How many went one way: the share in words, or the count itself, has to be the count for the way the sentence says.
  const unit = tableOf(m, at.v.table)!.cols.find((c) => c.name === p.diff)?.unit,
    ms = moves(s, unit),
    k = sideOf(p, s) || 1,
    one = new Set(ms.map((x) => x.way)).size === 1 ? ms[0]! : null,
    po = portionOf(s);
  const few = /\b(?:hardly any(?:one|body)?|almost no(?:body| one)|very few|few (?:people|students|of))\b/i.exec(s);
  if (one) {
    const op = one.way * k > 0 ? ">" : "<",
      f = m.facts.find(
        (x) => x.table === at.v.table && x.kind === "count" && x.cols[0] === p.diff && x.conds.length === 1 && x.conds[0]!.op === op && x.of,
      );
    if (f) {
      if (few && f.value / f.of! > 0.34) return `"${few[0]}", and it was ${f.value} of ${f.of}`;
      if (po && Math.abs((100 * f.value) / f.of! - po.p) > Math.max(4, po.near)) return `"${po.text}" isn't the count for "${one.word}"`;
      const g = facts.find((x) => x.kind === "count" && x.cols[0] === p.diff && x.conds.length === 1);
      if (g && g !== f && /[<>]/.test(g.conds[0]!.op)) return `{${g.id}} isn't the count for "${one.word}"`;
    }
  }
  const first = /\{([FS]\d+)\}/.exec(s),
    x = first && vals.get(first[1]!),
    side = first ? sideOf(p, s.slice(0, first.index)) : 0;
  if (!x || !side) return null;
  const own = m.facts.find(
    (f) =>
      f.table === at.v.table &&
      f.kind === "mean" &&
      !f.conds.length &&
      (f === x || f.meets.some((h) => h.s === x)) &&
      (f.cols[0] === p.a || f.cols[0] === p.b),
  );
  if (!own) return null;
  return (own.cols[0] === p.a ? 1 : -1) !== side ? `{${first![1]}} is the number for the other side` : null;
}
/** "Only the 40% mix missed the aim": that one is on the far side of the line and none of the rest is. */
function lonely(q: Said2): string | null {
  const { s, at, m } = q,
    way = pole(s);
  if (!at || !way) return null;
  const t = tableOf(m, at.v.table)!,
    over = at.v.by ?? at.v.x,
    c = colOf(t, over),
    aim = m.facts.find((x) => x.table === t.id && x.aim && x.cols[0] === at.v.y[0])?.aim?.value, // "Fell short of 40" is the line at 40, not the 40% mix.
    who = c?.levels ? about(t, over!, aim === undefined ? s : s.replace(new RegExp(`(?<![\\w.])${aim}(?![\\w.%]|\\s*%)`, "g"), " ")) : null;
  if (!who || aim === undefined) return null;
  const all = c!
    .levels!.map((l) => ({
      l,
      f: m.facts.find(
        (x) =>
          x.table === t.id &&
          x.kind === "mean" &&
          x.cols[0] === at.v.y[0] &&
          levelOf(x, over!) === l &&
          x.conds.length === 1 + at.v.only.length &&
          at.v.only.every((o) => x.conds.some((k) => k.col === o.col && k.value === o.value)),
      ),
    }))
    .filter((x) => x.f);
  if (!/\bonly (?!just|about|{)/i.test(s)) {
    const me = all.find((x) => x.l === who);
    return me && /\b(average|mean|typical)/i.test(s) && way > 0 !== me.f!.value >= aim ? "the average is on the other side of the line" : null;
  }
  return all.length > 1 && all.some((x) => (x.l === who) !== (way > 0 ? x.f!.value >= aim : x.f!.value < aim))
    ? `"only" isn't what the averages say`
    : null;
}
/** "Typical requests got faster": the middle of each group has to have moved that way. */
function typical(q: Said2): string | null {
  const { s, at, m } = q,
    h = /\b(typical|median|middling|ordinary|usual)\b[^,;]*/i.exec(s);
  if (!at || !h) return null;
  const w = moves(h[0].split(/\b(?:but|while|and)\b/)[0]!, scale(m, at)),
    f = m.facts.find(
      (x) =>
        x.kind === "percent" &&
        x.table === at.v.table &&
        x.cols[0] === at.v.y[0] &&
        x.parts?.[0].kind === "median" &&
        x.parts.every((p) => p.conds.length === 1),
    ),
    by = colOf(tableOf(m, at.v.table)!, at.v.by),
    two = f
      ? null
      : by?.levels?.length === 2
        ? by.levels.map((l) =>
            m.facts.find(
              (x) => x.kind === "median" && x.table === at.v.table && x.cols[0] === at.v.y[0] && x.conds.length === 1 && levelOf(x, by.name) === l,
            ),
          )
        : null;
  const move = f?.value ?? (two?.[0] && two[1] ? (100 * (two[1].value - two[0].value)) / two[0].value : undefined);
  if (move === undefined || !w.length || /\b(?:barely|hardly|not|didn['\u2019]t|scarcely)\b/i.test(h[0])) return null;
  return Math.abs(move) < 5 ? `"${w[0]!.word}", and the typical one barely moved` : null;
}
/** "The widest bed held 23": the one row marked has to be the widest. */
const DIMS: [RegExp, RegExp, RegExp][] = [
  [/wid|breadth/i, /\bwidest\b/i, /\bnarrowest\b/i],
  [/length|long/i, /\blongest\b/i, /\bshortest\b/i],
  [/height|tall/i, /\b(?:tallest|highest)\b/i, /\b(?:shortest|lowest)\b/i],
  [/depth|deep/i, /\bdeepest\b/i, /\bshallowest\b/i],
  [/dist/i, /\b(?:furthest|farthest)\b/i, /\b(?:nearest|closest)\b/i],
  [/\bage/i, /\boldest\b/i, /\byoungest\b/i],
  [/temp/i, /\b(?:hottest|warmest)\b/i, /\b(?:coldest|coolest)\b/i],
  [/weight|mass/i, /\bheaviest\b/i, /\blightest\b/i],
];
function widest(q: Said2): string | null {
  const { s, at, m } = q,
    t = at && tableOf(m, at.v.table),
    x = t && colOf(t, at.v.x)?.num,
    y = t && colOf(t, at.v.y[0])?.num,
    f = q.facts.find((k) => ["min", "max"].includes(k.kind));
  if (!at || !t || !x || !y || !f) return null;
  const d = DIMS.find(([n]) => n.test(at.v.x!)),
    up = d?.[1].exec(s),
    down = d?.[2].exec(s);
  if (!up === !down) return null;
  const is = [...Array(t.n).keys()].filter((i) => t.keep[i] === 1 && Number.isFinite(x[i]!)),
    end = up ? Math.max(...is.map((i) => x[i]!)) : Math.min(...is.map((i) => x[i]!));
  return is.some((i) => x[i] === end && y[i] === f.value) ? null : `"${(up ?? down)![0]}", and that number is another row's`;
}
/** "Peaked before the notice": the stretch the words name has to be the one with the top average. */
function peak(q: Said2): string | null {
  const { s, at, m } = q,
    h = /\b(peak(?:s|ed)?|best|worst|highest|at (?:its|their) best|bottomed out|lowest)\b/i.exec(s);
  if (!at || !h || !at.v.x) return null;
  // "The first weeks with the notice were the best": which of three stretches, and which way is best.
  const three = stagesOf(tableOf(m, at.v.table)!, at.v).find((k) => k.levels!.length === 3),
    good = /\b(best|worst)\b/i.exec(h[0]),
    bad = /error|fault|fail|refus|miss|delay|wait|defect|infect|death|sick|absen|waste|loss|cost|time/i.test(at.v.y[0]!),
    unit = colOf(tableOf(m, at.v.table)!, at.v.y[0])?.unit;
  if (good) {
    const k =
      /\b(first|early|opening|soon)\b/i.test(s) && /\b(with|after|of|since)\b/i.test(s)
        ? 1
        : /\b(last|final|later|latest)\b/i.test(s)
          ? 2
          : /\bbefore\b/i.test(s)
            ? 0
            : null;
    if (!three || k === null || (unit !== "%" && !bad)) return null;
    const w = middles(m, tableOf(m, at.v.table)!, at.v, three) as number[];
    if (w.some((x) => x === undefined)) return null;
    return w[k] === (/best/i.test(good[0]) !== bad ? Math.max(...w) : Math.min(...w)) ? null : `"${good[0]}", and it wasn't`;
  }
  const t = tableOf(m, at.v.table)!,
    side = /\bbefore\b/i.test(s) ? "before" : /\b(after|since|once|when)\b/i.test(s) ? "after" : null,
    c = stagesOf(t, at.v)[0];
  if (!side || !c) return null;
  const v = middles(m, t, at.v, c);
  if (v.length < 2 || v.some((x) => x === undefined)) return null;
  const top = v.indexOf(/lowest|bottom/i.test(h[0]) ? Math.min(...(v as number[])) : Math.max(...(v as number[])));
  return (side === "before") === (top === 0) ? null : `"${h[0]}", and it wasn't then`;
}
/** "Heat, not the card, drove it": the write-up has to have ruled out the one the sentence rules out. */
function ruledOut(q: Said2): string | null {
  const h = /^(.{3,40}?),? not (?:the |my |a |an )?(.{3,30}?),? (?:drove|made|caused|explains?|explained|lifted|raised|kept|was behind)\b/i.exec(
    q.s.replace(/\{[^}]*\}/g, " "),
  );
  if (!h) return null;
  const x = stems(h[1]!),
    y = stems(h[2]!),
    no = (w: Set<string>) =>
      q.m.sentences.some(
        (k) =>
          /\b(not|don['\u2019]t|doesn['\u2019]t|can['\u2019]t|cannot|didn['\u2019]t|isn['\u2019]t|wasn['\u2019]t|nothing to do)\b/i.test(k.text) &&
          shared(w, stems(k.text)).length > 0,
      );
  for (const w of y) if (x.has(w)) x.delete(w);
  return no(y) ? null : `the write-up doesn't rule out ${h[2]}`;
}
/** A tight run of dates is where things are busy, never where they are quiet. And a thing that "stopped" can't still be counted after. */
function thronged(q: Said2): string | null {
  const { s, at, m } = q;
  if (!at || at.f.of === undefined) return null;
  const quiet = /\b(quiet\w*|sparse\w*|empt(?:y|iest)|rare\w*|lull|scarce\w*)\b/i.exec(s);
  if (at.v.form === "dated" && quiet && !/\b(before|after|outside|either side|otherwise|elsewhere)\b/i.test(s))
    return `"${quiet[0]}", and that is where they bunch`;
  const over = at.v.by ?? at.v.x;
  if (!over || !["count", "share"].includes(at.f.kind)) return null;
  const t = grouped(tableOf(m, at.v.table)!, over),
    lv = colOf(t, over)?.levels ?? [],
    who = about(t, over, s),
    rate = (l: string) => {
      const x = m.facts.find(
        (k) => k.table === t.id && k.of !== undefined && k.cols[0] === at.f.cols[0] && levelOf(k, over) === l && k.conds.length === at.f.conds.length,
      );
      return x && (x.kind === "share" ? x.value / 100 : x.value / x.of!);
    };
  const stop = /\b(stopped|stops|ceased|no longer|ended|(?:shut|closed|slammed) the door|blocked|barred|put an end)\b/i.exec(s);
  if (stop && lv.length && (rate(who ?? lv[lv.length - 1]!) ?? 0) > 0) return `"${stop[0]}", and there are some after`;
  const ms = moves(s, undefined, true);
  if (colOf(tableOf(m, at.v.table)!, over)?.levels || lv.length !== 2 || !ms.length || new Set(ms.map((x) => x.way)).size > 1 || /\{/.test(s))
    return null;
  const me = who ?? (lv.filter((l) => BASE.test(l)).length === 1 ? lv.find((l) => !BASE.test(l))! : null),
    a = me && rate(me),
    b = me && rate(lv.find((l) => l !== me)!);
  return typeof a === "number" && typeof b === "number" && a !== b && Math.sign(a - b) !== ms[0]!.way
    ? `"${ms[0]!.word}", and the counts go the other way`
    : null;
}
const MOST_OF = /\bmost of (?:the|that|this|its?) (?:rise|gain|growth|increase|drop|fall|change|difference|gap|effect|jump)\b/i;
/** Shares said in words: "most", "half", "a third", "one in twenty". */
function portion(q: Said2, top = false): string | null {
  const { s, m, at, facts, saids } = q,
    share = (x: F | Said, cell = false) =>
      "kind" in x
        ? x.kind === "share" || (cell && x.kind === "value" && x.unit === "%" && x.value > 0)
          ? x.value
          : x.of && x.kind !== "rows"
            ? (100 * x.value) / x.of
            : x.kind === "percent"
              ? Math.abs(x.value)
              : null
        : x.of
          ? (100 * x.value) / x.of
          : x.unit === "%"
            ? Math.abs(x.value)
            : null;
  const pool = [at?.f, ...facts, ...saids]
      .filter((x): x is F | Said => !!x)
      .map((x) => share(x, true))
      .filter((x): x is number => x !== null),
    wide = [
      ...pool,
      ...(at
        ? visible(m, at.v)
            .map((x) => share(x))
            .filter((x): x is number => x !== null)
        : []),
    ];
  const most =
    /(?<!\b(?:the|at|its|their) )\b(most|the majority) (?!likely|often|frequently|recent|of all\b|(?:by|in|over|from|between|on|at)\b)(?:of )?\w+/i.exec(
      s,
    );
  if (most && MOST_OF.test(s)) return backed(m, s, /\bmost of\b|\bmainly\b|\bmostly\b/i, 2) || remainder(q) ? null : `"most of" isn't in the numbers`;
  // "Most under 25s": said of one group, it is held against that group's own share.
  const set = most && at && (at.v.by ?? at.v.x),
    mine = set && colOf(tableOf(m, at!.v.table)!, set)?.levels ? about(tableOf(m, at!.v.table)!, set, s) : null,
    its = mine
      ? m.facts.find(
          (x) =>
            x.table === at!.v.table &&
            x.kind === "share" &&
            x.cols[0] === (at!.f.parts?.[0] ?? at!.f).cols[0] &&
            levelOf(x, set!) === mine &&
            x.conds.length === (at!.f.parts?.[0] ?? at!.f).conds.length &&
            x.conds.every((c) => c.col === set || (at!.f.parts?.[0] ?? at!.f).conds.some((d) => d.col === c.col && d.value === c.value)),
        )
      : undefined;
  if (most && its && its.value <= 50 && !THAN.test(s)) return `"${most[1]}" is more than half, and for ${mine} it is ${its.text}`;
  if (most && !top && !(pool.length ? pool.some((x) => x > 50) : backed(m, s, /\bmost(ly)?\b|\bmajority\b/i, 1) || !at))
    return `"${most[1]}" is more than half, and the count is less`;
  const few = /\b(?:hardly any(?:one|body)|almost no(?:body| one)|very few|few (?:people|students|of))\b/i.exec(s);
  if (few && at?.f.of && !(m.pairs.get(at.v.table) ?? []).length && (share(at.f) ?? 0) > 34) return `"${few[0]}", and it was more than that`;
  const F: [RegExp, number, RegExp][] = [
    [
      /\b(?:a |one )?half (?:of |the |my |our |a (?!day|mile|mil|metre|dozen|term|century|year))|\bhalf\b(?! as| an? |[- ](?:hour|day|mile|term|year|time|dozen))/i,
      50,
      /\bhal(?:f|ved)\b/i,
    ],
    [/\b(?:a|one) third\b/i, 33.3, /\bthird\b/i],
    [/\btwo thirds\b/i, 66.7, /\btwo thirds\b/i],
    [/\b(?:a|one) quarter\b/i, 25, /\bquarter\b/i],
    [/\bthree quarters\b/i, 75, /\bthree quarters\b/i],
    [/\b(?:a|one) (?:fifth)\b/i, 20, /\bfifth\b/i],
    [/\b(?:a|one|the first) tenth\b/i, 10, /\b10%|\btenth\b/i],
  ];
  for (const [re, p, own] of F) {
    const h = re.exec(s);
    if (!h) continue;
    const near = s.slice(Math.max(0, h.index - 14), h.index),
      over = /\b(over|more than|above)\s*$/i.test(near),
      under = /\b(under|less than|nearly|almost|just under|not quite)\s*$/i.test(near),
      fine = (x: number) => (over ? x > p && x < p + 15 : under ? x < p + 0.5 && x > p - 12 : Math.abs(x - p) <= 4);
    if (/\bfirst (half|third|quarter|tenth)|\b(half|third|quarter) (way|hour|of 20)|second half|last (half|third|quarter|tenth)/i.test(s)) continue;
    if (!wide.some(fine) && !backed(m, s, own, 1) && !(p === 10 && m.sentences.some((k) => own.test(k.text))))
      return `"${h[0].trim()}" doesn't match the numbers`;
  }
  // "One person in six" beside a group's name is that group's own count.
  const po = portionOf(s),
    on = at?.v.by ?? at?.v.x;
  if (po && at && on && !/\btwenty\b/i.test(po.text)) {
    const t0 = tableOf(m, at.v.table)!,
      c0 = colOf(t0, on),
      t = c0?.levels ? t0 : ({ ...t0, cols: t0.cols.map((c) => (c === c0 ? { ...c, levels: c.raw.filter(Boolean) } : c)) } as Table),
      who = about(t, on, s);
    const own = who
        ? m.facts.filter(
            (x) =>
              x.table === t.id && x.cols[0] === at.v.y[0] && ["count", "share"].includes(x.kind) && levelOf(x, on) === who && x.conds.length <= 2,
          )
        : [],
      fit = (x: F) => Math.abs((x.kind === "share" ? x.value : (100 * x.value) / x.of!) - po.p) <= po.near;
    if (own.length && !own.some(fit)) return `"${po.text}" isn't the number for ${who}`;
    if (own.some(fit)) return null;
  }
  // "The slowest one in twenty" is what a 95th percentile stands at.
  for (const h of s.matchAll(/\bone in (?:every )?(\w+)\b/gi)) {
    const n = count(h[1]);
    if (!n) continue;
    if (
      !(n === 20 && [at?.f, ...facts].some((x) => x && (x.kind === "p95" || x.kind === "tail" || x.parts?.[0].kind === "p95"))) &&
      !wide.some((x) => Math.abs(x - 100 / n) <= 12 / n) &&
      !new RegExp(`\\bone in (?:every )?${h[1]}\\b|\\b1 in ${n}\\b`, "i").test(m.text)
    )
      return `"${h[0]}" doesn't match the numbers`;
  }
  // "Five of six", spelt out, has to be a count the material or the rows hold.
  for (const h of s.matchAll(/\b(\w+) (?:out )?of (?:the |my |our )?(\w+)\b/gi)) {
    const a = count(h[1]),
      b = count(h[2]);
    if (a === undefined || b === undefined || a > b) continue;
    // "Only two rooms were under the limit" says the same of two of the six.
    const tt = at && tableOf(m, at.v.table),
      one = tt?.rowName;
    if (tt && tt.n === b && one && new RegExp(`\\b(?:${h[1]}|${a}) (?:\\w+ )?${one}s?\\b`, "i").test(m.text)) continue;
    const sum = counted(m, s, at);
    if (sum) {
      if (!sum.ok) return `"${sum.text}" isn't what the rows count`;
      continue;
    }
    if (!m.said.some((x) => x.of === b && x.value === a) && !m.facts.some((x) => x.of === b && x.value === a))
      return `"${h[0]}" isn't in the material`;
    const over = at?.v.by ?? at?.v.x;
    if (!over || !at) continue;
    const hits = m.facts.filter((x) => x.table === at.v.table && x.kind === "count" && x.of === b && x.value === a && levelOf(x, over)),
      t = tableOf(m, at.v.table)!,
      who = colOf(t, over)?.levels ? about(t, over, s) : null;
    if (who && hits.length && !hits.some((x) => levelOf(x, over) === who)) return `"${h[0]}" isn't the count for ${who}`;
  }
  return null;
}

/** What is left of a rise once one stretch is taken out: under half means the stretch was most of it. */
function remainder(q: Said2): boolean {
  const { m, at } = q;
  if (!at) return false;
  const p = m.facts.filter(
      (f) =>
        f.kind === "percent" &&
        f.table === at.f.table &&
        f.cols[0] === at.v.y[0] &&
        f.conds.length <= 1 &&
        f.parts?.every((x) => x.conds.length === 1),
    ),
    out = p.find((f) => / without /.test(f.words) && f.parts!.some((x) => /^before/.test(x.conds[0]!.value))),
    whole =
      out &&
      p.find(
        (f) =>
          f !== out &&
          !/ without /.test(f.words) &&
          f.parts!.some((x) => /^from/.test(x.conds[0]!.value)) &&
          f.parts!.some((x) => /^before/.test(x.conds[0]!.value)),
      );
  const gone = out && /without (.+?) against/.exec(out.words)?.[1];
  if (!out || !whole || !gone) return false;
  const named = m.sentences.some(
    (k) => k.text.replace(/(\d) ([A-Z][a-z]{2})[a-z]*/g, "$1 $2").includes(gone) && [...stems(k.text)].some((w) => stems(q.s).has(w)),
  );
  return named && out.value / whole.value < 0.5;
}
const TIMES: [RegExp, number][] = [
  [/\bhalv(?:ed|es|ing)\b|\bby half\b|\bhalf as\b/i, 0.5],
  [/\bdoubl(?:ed|es|ing)\b|\bdouble\b(?![- ](?:blind|check|glaz|act))|\btwice\b|\btwo times\b/i, 2],
  [/\btrebl\w+|\btripl\w+|\bthree times\b/i, 3],
  [/\bfour times\b|\bquadrupl\w+/i, 4],
  [/\bfive times\b/i, 5],
  [/\bsix times\b/i, 6],
  [/\bten times\b/i, 10],
];
function times(q: Said2, vals: Map<string, F | Said>): string | null {
  const { s, at, m, facts } = q,
    n =
      /\b(\d+(?:\.\d+)?|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|twenty|fifty|hundred) times (?:as |the |more|less|\w+er\b|over\b)/i.exec(
        s,
      ),
    word = TIMES.find(([re]) => re.test(s)),
    want =
      word && /\bby half\b/i.test(s) && moves(s).length > 0 && moves(s).every((x) => x.way > 0)
        ? 1.5
        : (word?.[1] ?? count(n?.[1]) ?? (n ? Number(n[1]) : undefined));
  // "Cells halved sooner", over a column called "hours to halve": the halving is what was timed.
  if (
    word &&
    at &&
    at.v.y.some((n) =>
      new RegExp(
        `\\b${word[0]
          .exec(s)![0]
          .toLowerCase()
          .replace(/(?:ed|es)$/, "")
          .replace(/halv$/, "hal")}`,
        "i",
      ).test(plainName(n)),
    )
  )
    return null;
  if (
    want === undefined ||
    /\b(tested|asked|measured|repeated|visited|walked) \w* ?(?:twice|(?:two|three|four|five|six|ten) times)|\btwice (?:over|each)\b/i.test(s)
  )
    return null;
  const r = [
    ...runs(s, vals).map((x) => x.to / x.from),
    ...(at
      ? [
          ...comparisons(m, at),
          ...facts.flatMap((f) => (f.parts ? [f] : [])),
          ...visible(m, at.v).filter((x) => x.parts && (x.parts.includes(at.f) || x === at.f)),
        ].map((f) => f.parts![1].value / f.parts![0].value)
      : []),
    ...[at?.f, ...facts].filter((f): f is F => f?.kind === "ratio").map((f) => f.value),
  ].filter((x) => Number.isFinite(x) && x > 0);
  const big = (x: number) => Math.max(x, 1 / x),
    text = (word ? word[0].exec(s)![0] : n![0]).trim(),
    k = s.indexOf(text),
    after = s.slice(k + text.length);
  // "Weekend calls half as often as weekday ones": the two named groups are held against each other, the one named first over the other.
  const over = at && (at.v.by ?? at.v.x),
    t = at && (over ? grouped(tableOf(m, at.v.table)!, over) : tableOf(m, at.v.table)!),
    then = /\bas\s+(?!often|many|much|long|likely|high|big|far|fast)|\bthan\s+|^\s*what\s+/i.exec(after);
  let first: number | undefined;
  if (at && t && over && then && colOf(t, over)?.levels) {
    const a = about(t, over, s.slice(0, k)),
      b = about(t, over, after.slice(then.index)),
      of = at.f.parts?.[0] ?? at.f,
      kind = of.kind === "count" ? "share" : of.kind,
      rest = (x: { conds: F["conds"] }) =>
        x.conds
          .filter((c) => c.col !== over)
          .map((c) => `${c.col}${c.op}${c.value}`)
          .join();
    const mid = (l: string | null) =>
        l === null
          ? undefined
          : m.facts.find(
              (x) => x.table === t.id && x.kind === kind && !x.parts && x.cols[0] === of.cols[0] && levelOf(x, over) === l && rest(x) === rest(of),
            )?.value,
      p = mid(a),
      o = mid(b);
    if (a !== b && p && o) first = p / o;
  }
  // "The new pump moved twice as much oil": with two groups and one of them named, it is held against the other.
  if (first === undefined && at && t && over && !then && colOf(t, over)?.levels?.length === 2 && !at.v.small) {
    const a = about(t, over, s.slice(0, k)),
      b = colOf(t, over)!.levels!.find((l) => l !== a),
      of = at.f.parts?.[0] ?? at.f,
      kind = of.kind === "count" ? "share" : of.kind,
      rest = (x: { conds: F["conds"] }) =>
        x.conds
          .filter((c) => c.col !== over)
          .map((c) => `${c.col}${c.op}${c.value}`)
          .join(),
      mid = (l?: string | null) =>
        m.facts.find(
          (x) => x.table === t.id && x.kind === kind && !x.parts && x.cols[0] === of.cols[0] && levelOf(x, over) === l && rest(x) === rest(of),
        )?.value;
    if (a !== null && about(t, over, after) === null && /\bas (?:much|many|long|often|big|high|heavy|far|loud|deep)\b/i.test(s)) {
      const p = mid(a),
        o = mid(b);
      if (p && o) first = p / o;
    }
  }
  // One line of readings: the marked one against the reading before it, and against the first.
  if (at && t && at.v.small === "run" && !t.turned && ["value", "min", "max"].includes(at.f.kind)) {
    const x = colOf(t, at.v.x),
      y = colOf(t, at.v.y[0]),
      on =
        x?.num && y?.num
          ? Array.from({ length: t.n }, (_, i) => i)
              .filter((i) => t.keep[i] && Number.isFinite(y.num![i]!))
              .sort((a, b) => x.num![a]! - x.num![b]!)
          : [],
      i = on.findIndex((q) => Math.abs(y!.num![q]! - at.f.value) < 1e-9);
    if (i > 0) for (const o of [on[i - 1]!, on[0]!]) if (y!.num![o]! > 0 && at.f.value > 0) r.push(at.f.value / y!.num![o]!);
  }
  // One line over the years: "doubled" is the last reading over the first.
  if (at && t && at.v.form === "time" && !at.v.by && !t.turned) {
    const x = colOf(t, at.v.x),
      y = colOf(t, at.v.y[0]),
      on =
        x?.num && y?.num
          ? Array.from({ length: t.n }, (_, i) => i)
              .filter((i) => t.keep[i] && Number.isFinite(y.num![i]!) && Number.isFinite(x.num![i]!))
              .sort((a, b) => x.num![a]! - x.num![b]!)
          : [];
    if (on.length > 1 && x!.num![on[0]!] !== x!.num![on[1]!] && y!.num![on[0]!]! > 0 && y!.num![on.at(-1)!]! > 0)
      r.push(y!.num![on.at(-1)!]! / y!.num![on[0]!]!);
  }
  // The one line the title names, last over first: "the wage more than doubled in the north", whichever line was marked.
  if (at && t && at.v.small === "run" && t.turned) {
    const x = colOf(t, at.v.x),
      y = colOf(t, at.v.y[0]),
      g = grouped(t, t.turned.thing),
      c = colOf(g, t.turned.thing)!,
      who = about(g, c.name, s),
      on =
        who && x?.num && y?.num
          ? Array.from({ length: t.n }, (_, i) => i)
              .filter((i) => t.keep[i] && c.levels![c.lv![i]!] === who && Number.isFinite(y.num![i]!))
              .sort((a, b) => x.num![a]! - x.num![b]!)
          : [];
    if (on.length > 1 && y!.num![on[0]!]! > 0 && y!.num![on.at(-1)!]! > 0) r.push(y!.num![on.at(-1)!]! / y!.num![on[0]!]!);
  }
  if (first !== undefined && first > 0 && !/\b(?:less|fewer|lower|smaller|shorter|slower|faster|quicker)\b/i.test(after)) {
    if (first > 1 !== want > 1) return `"${text}", and it is the other way round`;
    r.push(first);
  }
  // "Less than half as often", "more than twice": past the number on the side it says, and not far past it.
  const by = s.slice(0, k),
    more = /\b(?:over|more than|above)\s*$/i.test(by),
    less = /\b(?:under|less than)\s*$/i.test(by),
    short2 = /\b(?:nearly|almost|not quite)\s*$/i.test(by),
    W = big(want),
    fits = (x: number) =>
      short2
        ? big(x) < W * 1.005 && big(x) >= W * 0.8
        : more || less
          ? more === want > 1
            ? big(x) > W * 0.995 && big(x) <= W * 1.7
            : big(x) < W * 1.005 && big(x) >= W * 0.75
          : Math.abs(big(x) - W) <= W * 0.12;
  // "About twice" is read more loosely than "twice", and "exactly twice" to the letter.
  if (
    /\b(?:exactly|about|around|roughly|approximately|close to|just under|at least)\s*$/i.test(by)
      ? r.some((x) => timesFit(s, k, want, x))
      : r.some(fits)
  )
    return null;
  // The word may be about another column of the table, "while pay nearly tripled".
  return otherColumn(m, s, at, text, want) ? null : `"${text}" doesn't match the numbers`;
}

/** "The highest", said of a group or a row that is among the lowest. */
function extreme(q: Said2): string | null {
  const { s, at, m } = q;
  if (!at) return null;
  const t = tableOf(m, at.v.table)!,
    y = colOf(t, at.v.y[0]);
  if (!y?.num) return null;
  const over = at.v.by ?? at.v.x,
    oc = colOf(t, over),
    across = [...stems([at.v.x, at.v.by].filter(Boolean).join(" "))],
    tops: { word: string; up: boolean }[] = [];
  let end: string | null = null;
  // "The most clay" names a group. "The strongest" says something of it.
  for (const h of s.matchAll(
    /\b(?:(highest|largest|biggest|greatest|most|strongest|longest)|(lowest|smallest|fewest|least|weakest|shortest))\b(?!\s+of\b)(?:\s+(\w+))?/gi,
  )) {
    if (h[3] && across.some((w) => h[3]!.toLowerCase().startsWith(w.slice(0, 4)))) {
      if (oc?.levels && oc.levels.every((l) => /^[\d.]+/.test(l))) end = h[1] ? oc.levels[oc.levels.length - 1]! : oc.levels[0]!;
    } else tops.push({ word: h[1] ?? h[2]!, up: !!h[1] });
  }
  const any = /\b(more|higher|bigger|larger|longer|stronger)\b|\b(fewer|less|lower|smaller|shorter|weaker)\b/i.exec(s);
  if (any && /\bthan (?:any(?: other)?|all the (?:other|rest)|the rest|every other)\b/i.test(s)) tops.push({ word: any[0], up: !!any[1] });
  // "Past the weir they start big again": which side of the step holds the big ones.
  const size =
    at.f.kind === "change" && /\b(?:past|after|beyond|before)\b/i.test(s)
      ? /\b(?:(big|large|huge|enormous|high|heavy|long)|(small|tiny|little|low|light|short))\b/i.exec(s)
      : null;
  if (size && !/\bbefore\b[^]*\b(?:past|after|beyond)\b|\b(?:past|after|beyond)\b[^]*\bbefore\b/i.test(s)) {
    const later = !/\bbefore\b/i.test(s);
    if ((!!size[1] === at.f.value > 0) !== later) return `"${size[0]}", and it isn't there`;
  }
  if (tops.length !== 1) return null;
  const hit = ["", tops[0]!.word],
    up = tops[0]!.up,
    down = !up;
  const label = t.cols.find((c) => c.type === "label"),
    row = label
      ? label.raw.findIndex(
          (r, i) => t.keep[i] === 1 && r.length > 1 && new RegExp(`(?<!\\w)${r.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?!\\w)`, "i").test(s),
        )
      : -1,
    all = [...y.num].filter((x, i) => t.keep[i] === 1 && Number.isFinite(x)).sort((a, b) => a - b),
    mid = all[Math.floor(all.length / 2)];
  // "No clay at all" is the 0% group.
  const none = /^0\D*$/.test(oc?.levels?.[0] ?? "") ? /\b(?:no|without(?: any)?|zero) (\w+)/i.exec(s) : null,
    bare = none && across.some((w) => none[1]!.toLowerCase().startsWith(w.slice(0, 4))) ? oc!.levels![0]! : null;
  const who = end ?? bare ?? (over && oc?.levels ? about(t, over, s) : null);
  // Either side of a step: "smallest just before the weir".
  const near = at.f.kind === "change" ? /\bjust (before|short of|past|after|beyond)\b/i.exec(s) : null;
  if (near) {
    const first = /before|short/i.test(near[1]!);
    return (up === at.f.value > 0) === !first ? null : `"${hit[1]}", and it isn't there`;
  }
  // Two columns side by side: the named rows were held against both of them, and against the change, before this.
  if (row >= 0 && at.v.small === "pair") return null;
  if (row >= 0 && mid !== undefined) {
    const x = y.num[row]!;
    return (up && x < mid) || (down && x > mid) ? `"${hit[1]}", and it isn't` : null;
  }
  if (who && over) {
    const fs = colOf(t, over)!
        .levels!.map((l) =>
          m.facts.find(
            (f) =>
              f.table === t.id &&
              ["mean", "median"].includes(f.kind) &&
              f.cols[0] === at.v.y[0] &&
              levelOf(f, over) === l &&
              f.conds.length === 1 + at.v.only.length &&
              at.v.only.every((o) => f.conds.some((c) => c.col === o.col && c.value === o.value)),
          ),
        )
        .filter((f): f is F => !!f),
      me = fs.find((f) => levelOf(f, over) === who);
    if (me && fs.length > 1) {
      const vs = fs.map((f) => f.value);
      return (up && me.value === Math.min(...vs)) || (down && me.value === Math.max(...vs)) ? `"${hit[1]}", and it isn't` : null;
    }
  }
  return null;
}

/** The scatter could make the difference by itself: this one, or every one these groups show when a single average is marked. */
export function unmoved(m: Settled, v: View, f: F): boolean {
  if (f.parts) return !!f.unclear;
  const d = visible(m, v).filter(
    (q) => q.kind === "diff" && q.cols[0] === f.cols[0] && q.parts?.[0].kind === (f.kind === "median" ? "median" : "mean"),
  );
  return !!f.unclear || (d.length > 0 && d.every((q) => q.unclear));
}
/** A thing done to a result, "the card lifted takings", where a plain "takings rose" would say only what was seen. */
const DOES =
  /\b(cut|cuts|lifted|lifts|boost(?:ed|s)|raised|raises|reduc(?:ed|es)|increas(?:ed|es)|improv(?:ed|es)|lowered|slowed|hurts?|helped|helps|drove|pushed|hit|kill(?:ed|s)|sav(?:ed|es)|won|brought|works?|worked)\s+(?!by\b|from\b|to\b|in\b|after\b|before\b|with\b|when\b|once\b|since\b|then\b|and\b|but\b|only\b|just\b|slightly\b|a little\b|\{|$)[a-z]/i;

/** "2.8 mm for each metre" of a gradient worked out for each 100 m. */
function per(q: Said2, vals: Map<string, F | Said>): string | null {
  for (const v of vals.values()) {
    const f = "kind" in v ? v : q.m.facts.find((x) => x.kind === "slope" && x.meets.some((h) => h.s === v));
    if (f?.kind !== "slope") continue;
    const u = colOf(tableOf(q.m, f.table)!, f.cols[1])?.unit,
      step = f.step ?? 1;
    if (!u) continue;
    const said = new RegExp(
      `\\b(?:per|each|every|for an?|an?)\\s+(?:extra |more |further |added )?(\\d[\\d,.]*)?\\s?(?:${SPOKEN[u] ?? u.replace(/[^\w%°]/g, "\\$&")})(?!\\w)`,
      "i",
    ).exec(q.s);
    if (said && Number((said[1] ?? "1").replace(/,/g, "")) !== step)
      return `"${said[0]}", and the number is for each ${step === 1 ? "" : `${step} `}${u}`;
  }
  return null;
}
/** The one fault that is our own doubt, and not something the rows or the write-up deny. */
export const LOOSE = "claims a difference the scatter could make by itself";
/** What a sentence claims, against what the marked fact shows. Returns the over-claim, or null. */
/** pH runs the other way to its word: a lower number is more acid. Said of a column of pH, the word becomes the direction the numbers go. */
const acid = (m: Settled, s: string, at: At): string => {
  if (!at || !/\b(?:acid|acidic|alkaline)\b/i.test(s)) return s;
  const y = colOf(tableOf(m, at.v.table)!, at.v.y[0]);
  return y?.unit || /acid/i.test(y?.name ?? "") || !/\bpH\b/.test(`${y?.name ?? ""} ${m.text}`)
    ? s
    : s.replace(/\b(more|less) (acid|acidic|alkaline)\b/gi, (_, w: string, a: string) =>
        /more/i.test(w) === /alkaline/i.test(a) ? "higher" : "lower",
      );
};
/** "The older the person, the less often they texted", over groups in their own order: every pair of groups has to go that way, or nearly every one. */
function stepped(m: Settled, s: string, at: At): string | true | null {
  if (!at || at.v.form !== "shares" || !at.v.x || at.v.by || /\d|\{/.test(s)) return null;
  const hit = /^the (\w+)\b[^,]*, the ([\w ]+)$/i.exec(s.trim().replace(/[.]$/, ""));
  if (!hit) return null;
  const t = m.tables.find((q) => q.id === at.v.table)!,
    x = colOf(t, at.v.x),
    part = colOf(t, at.v.y[0]),
    whole = colOf(t, at.v.y[1]);
  if (!x || !part || !((x.ordered && x.lv) || x.num)) return null;
  const sign = (w: string) =>
      /^(?:more|\w*(?:older|bigger|larger|longer|higher|greater|taller|heavier|later|wider|hotter|warmer|faster|deeper|further|farther|stronger|louder|oftener|likelier|busier|richer))\b/i.test(
        w,
      )
        ? 1
        : /^(?:less|fewer|rarer|\w*(?:younger|smaller|shorter|lower|lighter|earlier|narrower|cooler|colder|slower|shallower|nearer|weaker|quieter|poorer))\b/i.test(
              w,
            )
          ? -1
          : 0,
    a = sign(hit[1]!),
    b = sign(hit[2]!);
  if (!a || !b) return null;
  const n = new Map<number, [number, number]>(),
    yes = part.levels?.findIndex((l) => /^(?:yes|y|true|1)$/i.test(l)) ?? -1;
  if (!whole && yes < 0) return null;
  for (let i = 0; i < t.n; i++) {
    if (!t.keep[i] || !has(x, i) || !has(part, i)) continue;
    const k = x.lv ? x.lv[i]! : x.num![i]!,
      c = n.get(k) ?? [0, 0];
    c[0] += whole ? part.num![i]! : part.lv![i] === yes ? 1 : 0;
    c[1] += whole ? (whole.num?.[i] ?? 0) : 1;
    n.set(k, c);
  }
  const v = [...n].sort((p, q) => p[0] - q[0]).map(([, c]) => c[0] / c[1]);
  if (v.length < 3) return null;
  let up = 0,
    all = 0;
  for (let i = 0; i < v.length; i++)
    for (let j = i + 1; j < v.length; j++) {
      all++;
      if (Math.sign(v[j]! - v[i]!) === a * b) up++;
    }
  return up / all >= 0.8 ? true : `"the ${hit[1]}, the ${hit[2]!.split(" ")[0]}" isn't what the groups do`;
}
export function claim(m: Settled, said: string, at: At, facts: F[], saids: Said[]): string | null {
  // "A large garden or bigger" names the groups. It says nothing about which way the numbers go.
  const s = acid(m, said, at).replace(
    / or (?:more|over|above|older|younger|bigger|larger|longer|higher|greater|fewer|less|under|below|smaller|shorter|lower)\b(?! than)/gi,
    "",
  );
  const slope = stepped(m, s, at);
  if (slope !== null) return slope === true ? null : slope;
  const cause = causes(s);
  if (cause && !loggedCause(m, s, at) && !(/^(because|due to|caus)/i.test(cause) && backed(m, s, /\b(because|due to|caus\w*)\b/i, 3)))
    return `"${cause}" claims a cause or a proof`;
  const wide = /\b(?:to|for|in|at|on) any (?!other|of|given|clear|rate|case|time|longer|more)\w+|\beverywhere\b|\balways works?\b/i.exec(s)?.[0];
  if (wide && !m.text.toLowerCase().includes(wide.toLowerCase())) return `"${wide}" is wider than what was measured`;
  const ever =
    /\b(for good(?! reason)|forever|for ever|permanent\w*|once and for all|complete(?:ly)?|entire(?:ly)?|totally|flawless\w*|instant\w*|triumph\w*|collapse\w*|crash\w*|plummet\w*|soar\w*|skyrocket\w*|miracl\w*)\b/i.exec(
      s,
    )?.[0];
  if (ever && !m.text.toLowerCase().includes(ever.toLowerCase())) return `"${ever}" is more than the write-up says`;
  const harm = HARM.exec(s)?.[0];
  if (harm && !new RegExp(`\\b${harm.slice(0, 5)}`, "i").test(m.text)) return `"${harm}" isn't in the material`;
  if (/\bsignifican\w*\b/i.test(s) && !/\bsignifican/i.test(m.text)) return '"significant" isn\'t in the material';
  const f = at?.f,
    vals = new Map<string, F | Said>([...facts.map((x) => [x.id, x] as const), ...saids.map((x) => [m.ids(x), x] as const)]),
    q: Said2 = { s, at, facts, saids, m };
  const flat = nullWords(s),
    held = at && f ? still(m, at.v, f, s) : null;
  if (held) return held;
  if (at && flat && !(f && unmoved(m, at.v, f)) && !stood(m, at, s)) return "says nothing changed, and the rows differ";
  if (/\b(no (?:effect|impact|influence|bearing)|makes? no difference|made no difference)\b/i.test(s) && !/\bclear\b/i.test(s))
    return "no effect found isn't proof of no effect";
  // That most of them did it is settled by counting, so "most" isn't read again as the top of a scale.
  if (!flat && /\bmost\b/i.test(s)) {
    const n = counted(m, s, at);
    if (n && /^most\b/i.test(n.text))
      return n.ok ? claim(m, s.replace(n.text, n.text.replace(/^most (?:of )?/i, "")), at, facts, saids) : `"${n.text}" isn't what the rows count`;
  }
  const place = misplaced(m, s, at, facts, saids) ?? afterThat(m, s, at, facts);
  if (place) return place;
  const end = flat ? null : ended(m, s, at);
  if (end) return end;
  const often = flat ? null : oftenest(m, s, at);
  if (often) return often;
  const pairs = flat ? null : pairSays(m, s, at);
  if (pairs) return pairs === true ? null : pairs;
  const many = flat ? null : moreOf(m, s, at);
  if (many) return many === true ? null : many;
  const typed = typedRun(s);
  if (typed) return typed;
  const cells = typedCells(m, s, at);
  if (cells && !cells.ok) return `${cells.nums.join(" and ")} aren't that row's numbers`;
  // "While pay rose by half" is about a column that isn't drawn: it is held against that column, and the rest is read alone.
  const other = aside(m, s, at);
  if (other) return "bad" in other ? other.bad : claim(m, other.rest, at, facts, saids);
  const line = along(m, s, at);
  if (line && !line.ok) return `"${line.what}" isn't what the readings do`;
  if (line && !/[,;]|\b(?:and|while|whereas|but|though|although|as)\b/.test(s)) return null;
  const lone = oneLine(m, s, at);
  if (lone) return lone === true ? null : lone;
  const group = among(m, s, at);
  if (group) return group === true ? null : group;
  const far = farEnds(m, s, at);
  if (far) return far === true ? null : far;
  const row = flat ? null : rowClaims(m, s, at, facts);
  if (typeof row === "string") return row;
  // "Only the desk fan is over", "four of five went up", "three shops got quieter": counted off the rows.
  const sum = flat ? null : counted(m, s, at);
  if (sum && !sum.ok) return `"${sum.text}" isn't what the rows count`;
  const both = flat ? null : across(m, s, at);
  if (typeof both === "string") return both;
  const over =
    per(q, vals) ??
    (row ? null : every(q)) ??
    portion(q, row === true) ??
    times(q, vals) ??
    sides(q, vals) ??
    paired(q, vals) ??
    lonely(q) ??
    typical(q) ??
    widest(q) ??
    peak(q) ??
    ruledOut(q) ??
    thronged(q) ??
    backwards(q, vals) ??
    (row ? null : extreme(q));
  if (over) return over;
  if (flat || row || both || sum) return null;
  if (MOST_OF.test(s) && remainder(q)) return null;
  const way = direction(q, vals);
  if (typeof way === "string") return way;
  if (way === null && at) {
    const loose = told(m, s, scale(m, at), vals);
    if (loose && !portionOf(s)) return loose;
  }
  if (f && moves(s, f.unit).length) {
    // A difference inside the scatter may be stated with its number, since that is what the rows gave. It may not be claimed as a change, or as something done.
    const d = f.parts ? f : comparisons(m, at).filter((x) => x.kind === "diff" && x.table === f.table)[0],
      loose = f.parts ? !!f.unclear : f.kind !== "change" && !!d && unmoved(m, at!.v, f);
    if (loose && !vals.size) return LOOSE;
    if (loose && DOES.test(s.replace(/\{[^}]*\}/g, "{"))) return "says something did it, and the scatter could make the difference by itself";
  }
  return null;
}
/** "Typical ones didn't change" beside a slow end that did: true when the middle of that column barely moved. */
function stood(m: Settled, at: NonNullable<At>, s: string): boolean {
  if (
    !/\b(typical|median|middle|usual|ordinary|most|normal)\b/i.test(s) ||
    (at.f.kind !== "p95" && at.f.parts?.[0].kind !== "p95" && at.f.kind !== "ratio")
  )
    return false;
  return m.facts.some(
    (x) => x.table === at.f.table && x.kind === "percent" && x.parts?.[0].kind === "median" && x.cols[0] === at.f.cols[0] && Math.abs(x.value) < 5,
  );
}
/** The thing itself is said to have stayed put: "jobs did not clearly change after the rise", "no clear change in jobs". What someone or something did not change, "the rise didn't clearly change jobs", is an effect, and is left alone. */
const STAYED = new RegExp(
  [
    "\\b(?:did not|didn['\u2019]t|has not|hasn['\u2019]t|have not|haven['\u2019]t|had not|hadn['\u2019]t|never|hardly|barely|scarcely) (?:clearly |really |much |even |actually |noticeably )?(?:chang(?:e|ed)|mov(?:e|ed)|shift(?:ed)?|budged?)(?=\\s*(?:$|[.,;:!?{(]|(?:after|since|when|once|as|with|in|over|during|by|from|much|at all|either|before|between|across|and|but|here|overall|clearly|noticeably)\\b))",
    "\\bunchanged\\b",
    "\\b(?:stay(?:s|ed)?|remain(?:s|ed)?|held|kept) (?:about |much |almost |exactly |roughly |more or less )?(?:the same|flat|level|steady|still|put|where (?:it|they) (?:was|were))\\b",
    "(?<!\\b(?:ma[dk]es?|made|brought|brings?|caus(?:es|ed)) )\\b(?:no|little|hardly any|barely any) (?:clear |real |obvious |measurable )?(?:change|shift|movement|rise|fall|growth) in\\b",
  ].join("|"),
  "i",
);
/** Words that set one group beside the other, so that the gap is what didn't change: "didn't clearly change more where the wage rose". */
const BESIDE = /\b(more|less|further|faster|slower|differently|than|gaps?|differences?|as much|any better|any worse|apart)\b/i;
const CHANGED = /\b(?:change[ds]?|difference|gain|loss|improvement)\b/i;
/**
 * A gap between two groups that could be chance doesn't say that the thing stayed put. Where each mark is
 * itself a change, or the rows also run from before to after, the change is there to be read: when it is
 * bigger than its scatter, "did not clearly change" is false, whatever the gap between the groups does.
 */
function still(m: Settled, v: View, f: F, s: string): string | null {
  if (!STAYED.test(s) || BESIDE.test(s)) return null;
  const t = tableOf(m, f.table),
    y = t && colOf(t, f.cols[0]);
  if (!t || !y?.num) return null;
  const over = f.over ?? v.by,
    g = colOf(t, over),
    timed = (c?: Col) =>
      !!c?.levels &&
      ((!!c.spans && ["date", "order"].includes(colOf(t, c.spans.on)?.type ?? "")) ||
        (c.levels.length === 2 && /^(?:before|pre)\b/i.test(c.levels[0]!) && /^(?:after|from|since|post)\b/i.test(c.levels[1]!)));
  if (!g?.levels || timed(g)) return null;
  let ways: number[] = [];
  if (/^the change in| minus /.test(y.made ?? "") || (!y.made && CHANGED.test(y.name))) {
    // The group the sentence names, once "after the wage rise" is off its end, or all of them.
    const bare = s.replace(/\b(?:after|since|when|once|before|following)\b.*$/i, ""),
      who = marksOf(t, g.name)
        .filter((q) => q.re?.test(bare))
        .map((q) => g.levels!.indexOf(q.level)),
      one = who.length === 1 ? who[0]! : -1;
    const way = (k: number) => {
      const x: number[] = [];
      for (let i = 0; i < t.n; i++)
        if (
          t.keep[i] &&
          g.lv![i]! >= 0 &&
          (k < 0 || g.lv![i] === k) &&
          !Number.isNaN(y.num![i]!) &&
          v.only.every((c) => c.op !== "=" || colOf(t, c.col)?.levels?.[colOf(t, c.col)!.lv![i]!] === c.value)
        )
          x.push(y.num![i]!);
      const n = x.length,
        a = x.reduce((p, q) => p + q, 0) / n,
        sd = Math.sqrt(x.reduce((p, q) => p + (q - a) ** 2, 0) / (n - 1));
      return n > 4 && Math.abs(a) >= (2 * sd) / Math.sqrt(n) && a !== 0 ? Math.sign(a) : 0;
    };
    ways = one >= 0 ? [way(one)] : [way(-1), ...g.levels.map((_, k) => way(k))];
  } else
    ways = m.facts
      .filter(
        (x) =>
          x.table === t.id &&
          x.cols[0] === y.name &&
          ((x.kind === "diff" && timed(colOf(t, x.over))) || (x.kind === "slope" && ["date", "order"].includes(colOf(t, x.cols[1])?.type ?? ""))) &&
          x.unclear === false,
      )
      .map((x) => Math.sign(x.value));
  ways = ways.filter(Boolean);
  if (!ways.length) return null;
  // "No clear fall" only rules out a fall. Where everything went up, or nothing clearly moved, it is true.
  const one =
    /\bno (?:clear |real |obvious |lasting |sign of (?:a |any )?)*(?:(falls?|drops?|declines?|decreases?|loss(?:es)?)|(rises?|increases?|gains?|growth))\b/i.exec(
      s,
    );
  if (one && ways.every((w) => w === (one[1] ? 1 : -1))) return null;
  return `says it didn't change, and it ${ways.every((w) => w > 0) ? "went up" : ways.every((w) => w < 0) ? "went down" : "moved"}: only the gap between the groups is unclear`;
}

/** Whether the rows bear a title out, and don't merely fail to contradict it. */
export function borneOut(m: Settled, s: string, at: At): boolean {
  if (!at) return false;
  const q: Said2 = { s, at, facts: [], saids: [], m };
  return (
    stepped(m, s, at) === true ||
    pairSays(m, s, at) === true ||
    moreOf(m, s, at) === true ||
    !!along(m, s, at)?.ok ||
    oneLine(m, s, at) === true ||
    among(m, s, at) === true ||
    rowClaims(m, s, at, []) === true ||
    !!counted(m, s, at)?.ok ||
    across(m, s, at) === true ||
    (direction(q, new Map()) as unknown) === true
  );
}
