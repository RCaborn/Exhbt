import { decadeHeld } from "./afterwards";
import { statement } from "./own-words";
import { twoLines, UNSAID } from "./check";
import { wordCount } from "./choose";
import { denied, othersOf } from "./denies";
import { doubtAsked, miscounted, noteUnproved, quantified, testUnproved, unproved, unread } from "./prove";
import { elsewhere } from "./elsewhere";
import { onlyCoded } from "./foot";
import { cap, inside, laid, list, low, type Spot } from "./laid";
import { named } from "./leftout";
import { measured } from "./measure";
import { squash } from "./num";
import { sameWord, wordsOf } from "./alike";
import type { Seen } from "./look5";
import type { Paper } from "./paper";
import type { Copied } from "./plan";
import { PLOT_LIMITS } from "./recipe";
import { Slots, typedBad } from "./slots";
import { claimsCause, softened, uncompared, withoutNumber } from "./soft";
import { chancePart, onChance, rowsNamed, type About } from "./chance";
import { onlyDoubt } from "@/components/graphs/draw/doubt";
import { alike, cautious, claimsGap, couldBeChance, doubted, hardlyChance, heldBack, JOINTS, keeping, testCut } from "./sure";
import { truer } from "./truer";
import { written } from "./written";
import { sentences, type Sentence } from "./text";

/**
 * The words round the graph, held against it: the title, the note beside a point, and the line on how it was tested.
 * A title the rows deny is asked for again once, and then code writes its own, which says what is on the graph and
 * claims nothing. A note that isn't true of the point it stands by is left off.
 */
/** What is wrong with a title: `why` is for us, and `ask` tells the model, once. */
export type Fault = { why: string; ask: string };
type Titled = {
  title: string | null;
  /** What was done to it to make it true. */ notes: string[];
  fault?: Fault;
  /** The one thing in it that nobody has borne out, as a question for the person. */ asks?: string;
  /** The title in words, before its numbers were tied. */ said?: string;
};
const LINK = /https?:|www\.|\]\(|<[a-z/]|[{}]/i;

/** The title with its numbers tied. Null when code has to write its own, and `fault` whenever the model should be asked. `how` is what the look made of the line about the test. */
export function titled(
  p: Copied,
  slots: Slots,
  paper?: Paper,
  others = paper ? othersOf(p, paper) : [],
  seen?: Seen,
  shown?: Seen,
  how?: Seen,
): Titled {
  return asSure(seen ? titleSeen(p, slots, seen, shown, testSaid(p, how)) : titleRead(p, slots, paper, others), testSaid(p, how), p, paper);
}
/** The line about the test as it stands after the look: nothing, where the look couldn't bear it out. */
const testSaid = (p: Copied, how?: Seen): string => (how?.answer === "false" ? how.better : how?.answer === "unsure" ? "" : (p.tested ?? ""));
/** A title is as sure as the write-up. Where the gap could be chance and the title doesn't say so, code says it for the student. Where three more words won't fit, the person is asked. */
function asSure(t: Titled, tested: string, p: Copied, paper?: Paper): Titled {
  if (!t.title || !t.said) return t;
  const q = sureOf(t.said, tested, KEPT, p);
  if (!q) {
    const ask = paper && !t.asks ? doubtThere(t.said, tested, p, paper.m.sentences) : undefined;
    return ask ? { ...t, asks: ask } : t;
  }
  return q.asks
    ? { ...t, notes: [...t.notes, "title: the write-up says the gap could be chance, and the title has no room to"], asks: t.asks ?? q.asks }
    : {
        ...t,
        title: doubted(t.title),
        said: q.title,
        ...(t.asks ? { asks: t.asks.replace(cap(t.said), cap(q.title)) } : {}),
        notes: [...t.notes, "title: the write-up says the gap could be chance, so the title does too"],
      };
}
/** The title with the doubt its write-up has, or what to ask the person where there is no room for it. Nothing where the title is as sure as it should be. `most` is how many words it may run to. */
export function sureOf(title: string, tested: string, most = KEPT, p?: About): { title: string; asks?: string } | null {
  if (!couldBeChance(tested, title, p) || !claimsGap(title)) return null;
  const sure = doubted(title);
  return shapeOf(sure, most) ? { title, asks: chanceAsked(title) } : { title: sure };
}
const chanceAsked = (title: string): string => `Your write-up says the gap could be chance. Is \u201c${cap(title)}\u201d still what you found?`;
/**
 * The line about the test says nothing of chance, and the write-up does: "the difference wasn't significant (p = 0.31)". The person is asked.
 * The sentence, or that and the one before it, has to be about the title's own rows, or share two words with it, and no other sentence may say that the same gap is hardly chance.
 */
export function doubtThere(title: string, tested: string, p: About, said: Sentence[]): string | undefined {
  if (onChance(tested) || !claimsGap(title)) return undefined;
  const l = said.filter((s) => s.under !== "table"),
    names = (p.rows ?? []).map((r) => r.name),
    own = rowsNamed(title, names),
    mine = wordsOf(title).filter((w) => !w.small && w.n === undefined && w.w.length > 3);
  const two = names.length === 2 && p.kind !== "pairs" && p.kind !== "sides" && p.kind !== "lines",
    lead = (i: number) => own.has(i) || !!p.strong?.includes(names[i]!);
  const near = l
    .filter((s, k) => {
      if (/\b(?:future (?:study|studies|work|test)|next time|ideally)\b/i.test(s.text) || !onChance(s.text)) return false;
      const before = /^(?:the|this|that|these|it|they|but|so|with|a|an|no|p)\b/i.test(s.text) ? (l[k - 1]?.text ?? "") : "";
      // "Removal got worse. It could be chance": "it" is that one row.
      const of = [before, s.text].map((x) => [...rowsNamed(x, names)]).filter((x) => x.length);
      if (!two && of.length && !of[0]!.some(lead)) return false;
      const q = wordsOf(`${before} ${s.text}`);
      return of.flat().some(lead) || mine.filter((w) => q.some((x) => sameWord(w, x))).length > 1;
    })
    .map((s) => s.text);
  return near.some((s) => couldBeChance(s, title, p)) && !near.some((s) => hardlyChance(s, title, p)) ? chanceAsked(title) : undefined;
}
function titleRead(p: Copied, slots: Slots, paper: Paper | undefined, others: string[]): Titled {
  const notes: string[] = [],
    no = (why: string, ask: string): Titled => ({ title: null, notes, fault: { why, ask } });
  let t = squash(p.title).replace(/\.$/, "");
  if (!t) return no("there is none", "Give a title that says the finding.");
  if (LINK.test(t)) return no("it holds a link or markup", "Take the link out of your title.");
  if (/\?/.test(t) || wordCount(t) < 3)
    return no("it is a question or a label", "Your title is a question or a label. Say the finding in a sentence.");
  const stiff = UNSAID.exec(t)?.[0].trim();
  if (stiff) return no(`"${stiff}" is a word nobody would say aloud`, `Don't say "${stiff}" in your title.`);
  // With nobody to compare with, "made" becomes "after".
  if (paper && uncompared(paper.m)) {
    const c = claimsCause(t);
    if (c) {
      const q = softened(t, paper.text);
      if (!q)
        return no(
          `"${c}" claims a cause, and the write-up compares it with nothing`,
          `The write-up can't say what caused this, and your title says "${c}". Say only what was seen.`,
        );
      notes.push(`title: "${c}" is said as what came after, since the write-up compares it with nothing`);
      t = q;
    }
  }
  const gone = named(t.replace(WITHOUT, " "), missing(p), [...p.rows.map((r) => r.name), ...p.across.map((a) => a.name), p.measure]);
  if (gone.length) return no(`it names ${list(gone)}, which isn't on the graph`, `Your title names ${list(gone)}, which isn't in rows.`);
  const away = elsewhere(p, t, paper);
  if (away) return no(away.why, away.ask);
  let fault: Fault | undefined;
  // "Every dog barked less", and three of the table's dogs that barked more weren't copied.
  const kept = p.others?.filter((o) => !setAside(o.name, paper));
  if (kept?.length && (quantified(t).length || /\b(?:[a-z]{2,}est|most|least|best|worst|only)\b/i.test(t))) {
    const all = { ...p, rows: [...p.rows, ...kept], others: undefined },
      against = !denied(p, t, { others }) ? denied(all, t, { others }) : null;
    if (against) {
      const who = kept.filter((o) => denied({ ...p, rows: [...p.rows, o], others: undefined }, t, { others }) !== null).map((o) => o.name);
      return no(
        `${who.length ? list(who.slice(0, 3)) : "a row"} ${who.length > 1 ? "weren't" : "wasn't"} copied, and ${who.length > 1 ? "go" : "goes"} against it`,
        `${who.length ? list(who.slice(0, 3)) : "A row you left out"} ${who.length > 1 ? "go" : "goes"} against your title. Add ${who.length > 1 ? "them" : "it"}, or say only what every row shows.`,
      );
    }
  }
  // "Rose steadily", and the two weeks it fell were left out.
  if (p.skipped) {
    const all = { ...p, rows: p.rows.map((r, i) => ({ ...r, cells: r.cells.map((c, j) => c ?? p.skipped![j]?.[i] ?? null) })), skipped: undefined },
      off = p.skipped.flatMap((s, j) => (s ? [p.across[j]!.name] : [])),
      why = !denied(p, t, { others })
        ? (denied(all, t, { others }) ??
          (unproved(p, t, paper, others).length ? null : (unproved(all, t, paper, others).find((d) => d.against)?.word ?? null)))
        : null;
    if (why)
      return no(
        `${list(off.slice(0, 3))} ${off.length > 1 ? "weren't" : "wasn't"} copied, and ${off.length > 1 ? "go" : "goes"} against it`,
        `You left out ${list(off.slice(0, 3))}, and with ${off.length > 1 ? "them" : "it"} your title isn't true. Copy every step, and say only what they all show.`,
      );
  }
  const stops = stopsShort(p, t);
  if (stops) return no(stops.why, stops.ask);
  for (let k = 0; k < 2; k++) {
    const tied = slots.tie(t),
      steps = p.across.map((x) => x.name),
      not = tied.bad.filter((w) => !decadeHeld(steps, t, w)),
      bad = not.length ? typedBad(not) : null,
      why = bad ?? denied(p, t, { others }),
      size = wordCount(t),
      long = size > PLOT_LIMITS.titleWords && !(size <= PLOT_LIMITS.titleMost && twoLines(t));
    // The title is true, and a reader can't see which of them it means: it stands, and the names are asked for once.
    const code = !why && !long && paper && !fault ? onlyCoded(p, t, paper) : null;
    if (code)
      fault = {
        why: `it speaks of ${code.word}, and the graph only says ${list(code.names)}`,
        ask: `Nothing on the graph says which of ${list(code.names)} your title means. Give each the name the source gives it, in a few words.`,
      };
    // Silence from the rows proves nothing. What they or the write-up go against goes back. A number or a cause that nothing bears out goes back once. Any other word nobody can bear out is most often true, so the title stands and the person is asked about it.
    const un = (!why && !long && paper ? unproved(p, t, paper, others) : []).filter(
        (d) => !(/^\d{4}$/.test(d.word) && decadeHeld(steps, t, { v: Number(d.word), at: t.indexOf(d.word), text: d.word })),
      ),
      hard = un.find((d) => d.against);
    if (hard)
      return no(
        hard.kind === "nothing" ? `nothing on the graph is "${hard.word}"` : `it says "${hard.word}", and the rows or the write-up say otherwise`,
        hard.kind === "nothing"
          ? `Nothing on the graph shows "${hard.word}". Say what was found, with a name or a measure that is in rows.`
          : `Your title says "${hard.word}", and the rows or the write-up say otherwise. Say only what they show.`,
      );
    const loose = un.find((d) => d.kind === "number" || d.kind === "cause");
    if (loose)
      fault ??= {
        why: `nothing bears out "${loose.word}"`,
        ask: `Nothing in rows or the write-up says "${loose.word}". Give the finding in the write-up's own words.`,
      };
    if (!why && !long)
      return { title: cap(tied.text), said: t, notes, ...(fault ? { fault } : {}), ...(un.length ? { asks: doubtAsked(cap(t), un[0]!) } : {}) };
    if (long && !why) return no(`it is ${size} words`, `Your title is ${size} words. Use at most ${PLOT_LIMITS.titleWords}.`);
    // A true title with one wrong number keeps its words, and is held against the rows again without it.
    fault ??= {
      why: why!,
      ask: bad ? `${bad.replace("the material", "the source")}, and your title says it.` : `Your title isn't what the rows show: ${why}.`,
    };
    const bare = k ? null : withoutNumber(t);
    if (!bare) return { title: null, notes, fault };
    notes.push(`number left out of the title: ${why}`);
    t = bare;
  }
  return { title: null, notes, ...(fault ? { fault } : {}) };
}
/** A title the second look calls true may run this long: three lines on a phone, which beats code's own label for the graph. */
const KEPT = 16;
const fitsKept = (t: string): boolean => !shapeOf(t, KEPT);
/** The title of a second answer, with the doubt the first one had: "Use at most 12 words" is no reason to lose "maybe by chance". */
export const again = (first: Copied, second: Copied): string =>
  alike(first.title, second.title) ? keeping(squash(first.title).replace(/\.$/, ""), second.title, second.tested, fitsKept) : second.title;
/** What a title has to be whatever it says: a sentence, short enough, with no link in it. `most` words are taken as they come; without it, a title over the usual length has to stand on two lines of a phone. */
function shapeOf(t: string, most = 0): Fault | null {
  if (!t) return { why: "there is none", ask: "Give a title that says the finding." };
  if (LINK.test(t)) return { why: "it holds a link or markup", ask: "Take the link out of your title." };
  if (/\?/.test(t) || wordCount(t) < 3)
    return { why: "it is a question or a label", ask: "Your title is a question or a label. Say the finding in a sentence." };
  const size = wordCount(t);
  if ((size > PLOT_LIMITS.titleWords && size > most && !(size <= PLOT_LIMITS.titleMost && twoLines(t))) || t.length > 130)
    return { why: `it is ${size} words`, ask: `Your title is ${size} words. Use at most ${PLOT_LIMITS.titleWords}.` };
  return null;
}
/** What to ask the model about its title before the second look reads it: its shape, and words a reader wouldn't know. */
export function shapeFault(p: Copied): Fault | null {
  const t = squash(p.title).replace(/\.$/, ""),
    stiff = UNSAID.exec(t)?.[0].trim();
  return shapeOf(t) ?? (stiff ? { why: `"${stiff}" is a word nobody would say aloud`, ask: `Don't say "${stiff}" in your title.` } : null);
}
/** The first half two titles share: "The band gave back 77%, a spring 99%" and "The band gave back 77%, a spring 100%". */
const agreed = (a: string, b: string): string => {
  let k = 0;
  while (k < a.length && a[k]!.toLowerCase() === b[k]?.toLowerCase()) k++;
  const at = [...a.slice(0, k + 1).matchAll(JOINTS)].at(-1)?.index;
  return at ? a.slice(0, at) : "";
};
/** Where a second half begins: a comma, or a word that joins two findings. */
const HALF = /^(?:[,;]\s|\s+(?:and|while|but|so|yet|whereas|although|though)\s)/i;
/**
 * A title the second look has read. A true one stands. A false one gives way to the look's own mending of it, when that has
 * the shape of a title and every number in it can be traced. Where the look couldn't tell, or code can't trace a number
 * ("19 of the 24 areas", which is two rows added up), the title stands and the person is asked. Words that say how sure the
 * finding is stay in all of these, whatever the look says of seeing them in the graph.
 */
function titleSeen(p: Copied, slots: Slots, seen: Seen, shown: Seen | undefined, tested: string): Titled {
  // "Won 48 of 50 and stayed under 2 seconds" over a graph with no seconds in it: true, and nobody can see it there. The look gives the title back without that half.
  // Its second half needs what the graph doesn't hold: the title stops before it. Only a half goes, never "once the lids went on", never the first, and never one that says "maybe by chance".
  const notes: string[] = [],
    was = squash(p.title).replace(/\.$/, "");
  if (seen.answer !== "false" && shown?.answer === "false") {
    const less = squash(shown.better).replace(/\.$/, ""),
      rest = was.slice(less.length),
      cut = `${was.slice(0, less.length)}${heldBack(rest)}`;
    if (
      less &&
      was.toLowerCase().startsWith(less.toLowerCase()) &&
      HALF.test(rest) &&
      cut !== was &&
      !shapeOf(cut, KEPT) &&
      !slots.tie(cut).bad.length
    ) {
      const t = titleSeen({ ...p, title: cut }, slots, { ...seen, better: "" }, undefined, tested);
      return { ...t, notes: [...t.notes, `title: ${shown.wrong || "part of it"} can't be seen in the graph`] };
    }
  }
  const t = seen.answer === "false" ? keeping(was, squash(seen.better).replace(/\.$/, ""), tested, fitsKept) : was,
    bent = shapeOf(t, KEPT);
  if (bent)
    return { title: null, notes, fault: seen.answer === "false" ? { why: seen.wrong || "the second look says it isn't true", ask: "" } : bent };
  // "A spring 99%", and the look worked out 100% from numbers that were rounded. The student's figure is never swapped for one nobody wrote: the half both agree on stays. Where nothing but the figure differs, the title stands as it was and the person is asked.
  if (seen.answer === "false" && slots.unsaid(t).length && !slots.unsaid(was).length) {
    const both = agreed(was, t),
      half = both && `${both}${heldBack(was.slice(both.length))}`,
      short = half && !shapeOf(half, KEPT) ? slots.tie(half) : null;
    if (short && !short.bad.length) return { title: cap(short.text), said: half, notes: [`title: ${seen.wrong || "its second half isn't sure"}`] };
    const own = slots.tie(was),
      bare = (x: string) => x.replace(/\d[\d.,]*/g, "#").toLowerCase();
    if (!own.bad.length && bare(was) === bare(t))
      return {
        title: cap(own.text),
        said: was,
        notes: [`title: ${seen.wrong || "the second look says it isn't true"}`],
        asks: `Is this right: \u201c${cap(was)}\u201d?`,
      };
    return {
      title: null,
      notes,
      fault: {
        why: `${seen.wrong || "the second look says it isn't true"}, and nobody wrote ${slots
          .unsaid(t)
          .map((w) => w.text)
          .join(" or ")}`,
        ask: "",
      },
    };
  }
  const tied = slots.tie(t);
  if (seen.answer === "false") {
    if (tied.bad.length)
      return {
        title: null,
        notes,
        fault: { why: `${seen.wrong || "the second look says it isn't true"}, and ${typedBad(tied.bad)} in what it says instead`, ask: "" },
      };
    notes.push(`title put right: ${seen.wrong || was}`);
  }
  const loose = tied.bad.map((b) => b.text);
  return {
    title: cap(tied.text),
    said: t,
    notes,
    ...(seen.answer === "unsure" || loose.length ? { asks: `Is this right: \u201c${cap(t)}\u201d?` } : {}),
  };
}
/** "Two of them, Rex and Nell, are deaf. I tested them anyway, but I left them out of the results": a row the write-up says it left out. */
/* "Many people had not used the lift" tells of people, and the lift is still one of the things they were asked about. */
export function setAside(name: string, paper?: Paper): boolean {
  if (!paper || !/[A-Za-z]{2}/.test(name)) return false;
  const l = sentences(paper.text),
    own = new RegExp(`(?<![A-Za-z0-9])${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![A-Za-z0-9])`, "i"),
    out =
      /\b(?:(?:left|leaves?|leaving|took|taken|taking|take)\s+(?:[\w']+\s+){0,3}out|exclud\w+|omit\w*|(?<!\b(?<!\b(?:I|we) )(?:had|have|has) )not (?:included|counted|used)|(?:wasn't|weren't|isn't|aren't) (?:included|counted|used)|dropped|discarded|removed)\b/i;
  return l.some(
    (s, i) =>
      own.test(s.text) &&
      (out.test(s.text) ||
        (/\b(?:it|them|they|this|that|these|those|both|he|she|him|her)\b/i.test(l[i + 1]?.text ?? "") && out.test(l[i + 1]!.text))),
  );
}
/** "Rose with paid work, from 24% to 67%", and the row after goes on to 92%: a change that is told from the first step is told to the last. */
function stopsShort(p: Copied, t: string): { why: string; ask: string } | null {
  const m = /\bfrom\s+[\u00a3$\u20ac]?([\d,]*\.?\d+)[^\d]{0,12}?\bto\s+[\u00a3$\u20ac]?([\d,]*\.?\d+)/i.exec(t);
  if (!m || !/\b(?:with|as|rose|fell|grew|climbed|dropped|went|up|down)\b/i.test(t)) return null;
  const num = (s: string) => ({ v: Number(s.replace(/,/g, "")), dp: (s.split(".")[1] ?? "").length }),
    a = num(m[1]!),
    b = num(m[2]!);
  const lines =
      p.kind === "lines"
        ? p.rows.map((r) => ({ names: p.across.map((x) => x.name), v: r.cells.map((c) => c?.v ?? null) }))
        : [
            {
              names: p.rows.map((r) => r.name),
              v: p.rows.map((r) =>
                p.kind === "shares"
                  ? r.cells[0] && r.cells[1] && r.cells[1].v
                    ? (r.cells[0].v / r.cells[1].v) * 100
                    : null
                  : r.cells.length === 1
                    ? (r.cells[0]?.v ?? null)
                    : null,
              ),
            },
          ],
    is = (v: number | null, q: { v: number; dp: number }) => v !== null && Math.abs(Number(Math.abs(v).toFixed(q.dp)) - q.v) < 1e-9;
  for (const l of lines) {
    const seen = l.v.flatMap((v, i) => (v === null ? [] : [{ v, i }])),
      last = seen.at(-1);
    if (seen.length < 4 || !last || !is(seen[0]!.v, a)) continue;
    const k = seen.findIndex((q) => is(q.v, b)),
      at = seen[k];
    if (
      k < 1 ||
      !at ||
      at === last ||
      (p.kind !== "lines" && !l.names.every((n) => /\d|\b(?:no|none|never|more|over|under|less|first|last)\b/i.test(n)))
    )
      continue;
    const way = Math.sign(at.v - seen[0]!.v),
      whole = at.v - seen[0]!.v;
    if (!way || !seen.every((q, i) => !i || way * (q.v - seen[i - 1]!.v) >= 0) || way * (last.v - at.v) < Math.abs(whole) * 0.2) continue;
    const end = `${Number(last.v.toFixed(p.kind === "shares" ? 0 : Math.max(a.dp, b.dp)))}${p.kind === "shares" || p.unit === "%" ? "%" : p.unit ? ` ${p.unit}` : ""}`;
    return {
      why: `it stops at ${m[2]}, and ${l.names[last.i]} is ${end}`,
      ask: `Your title stops at ${m[2]}, and ${l.names[last.i]} is ${end}. Give the change from the first to the last.`,
    };
  }
  return null;
}
/** What to ask the model about its title, or null when it can stand as it is. */
export function titleFault(p: Copied, paper?: Paper): Fault | null {
  return titled(p, new Slots(p, laid(p), paper), paper).fault ?? null;
}
/** The rows and points that weren't copied, by name. A column nobody asked for ("Pupils") is only mentioned. */
const missing = (p: Copied): string[] =>
  p.leftOut
    .filter((l) => !/^Also /.test(l))
    .flatMap((l) =>
      l.includes("\u201c") ? [...l.matchAll(/\u201c([^\u201d]+)\u201d/g)].map((m) => m[1]!) : l.replace(/^[^:]*:\s*/, "").split(/,\s+|\s+and\s+/),
    )
    .map(squash)
    .filter((n) => n.length > 1);
/** "Leave out the heatwave and…" names it to say it isn't there. */
const WITHOUT =
  /\b(?:leav(?:e|ing) out|left out|without|apart from|except(?: for| in| on)?|excluding|not counting|ignoring|aside from|tak(?:e|ing) out|outside)\s+(?:the\s+|that\s+|our\s+)?[\w'-]+(?:\s+(?!and\b|the\b|but\b)[\w'-]+)?/gi;

/** Which cell a note stands by. */
export function spotOf(p: Copied): Spot | null {
  const n = p.note;
  if (!n) return null;
  let i = p.rows.findIndex((r) => r.name === n.on);
  if (i < 0) i = p.rows.length === 1 ? 0 : -1;
  if (i < 0) return null;
  const row = p.rows[i]!.cells,
    j = n.at === undefined ? -1 : p.across.findIndex((a) => a.name === n.at);
  if (j >= 0) return row[j] ? { i, j } : null;
  if (p.kind === "dots" || p.kind === "dates") return row[0] ? { i, j: 0 } : null;
  const end = row.findLastIndex(Boolean);
  return end < 0 ? null : { i, j: end };
}
type Said = { text?: string; miss?: string; /** It is about a reading that isn't there, and says why. */ gap?: string };
/** The note with its numbers tied, when it is true of its point. */
export function noted(p: Copied, slots: Slots, others: string[], paper?: Paper, seen?: Seen): Said {
  if (!p.note?.text) return {};
  const t = squash(p.note.text).replace(/\.$/, ""),
    no = (why: string): Said => ({ miss: `note: ${why}` }),
    size = wordCount(t);
  if (LINK.test(t)) return no("it holds a link or markup");
  if (size > PLOT_LIMITS.noteWords) return no(`it is ${size} words`);
  if (seen && seen.answer !== "true") return no(seen.wrong || "the second look couldn't bear it out");
  if (UNSAID.test(t)) return no("it says a word nobody would say aloud");
  // "Rose from 1.4% to 3.2%", between a 1.4% and a 3.2%: it says again what the picture says.
  const row = p.rows.find((r) => r.name === p.note!.on) ?? (p.rows.length === 1 ? p.rows[0] : undefined),
    here = [...t.matchAll(/[\d,]*\.?\d+/g)].map((m) => Number(m[0].replace(/,/g, "")));
  if (
    (p.kind === "pairs" || p.kind === "sides") &&
    row &&
    here.length > 1 &&
    here.every((n) => row.cells.some((c) => c && Math.abs(Math.abs(c.v) - n) < 1e-9)) &&
    !t
      .replace(/[\d,.]+/g, " ")
      .replace(/\b(?:rose|fell|grew|went|dropped|climbed|increased|decreased|risen|fallen|up|down|from|to|by|at|the|and|then|it)\b/gi, " ")
      .replace(p.unit ?? "%", " ")
      .replace(/[^A-Za-z]/g, "")
      .replace(/^(?:s|m|g|p|kg|cm|mm|ms|min|hours|minutes|seconds|percent)+$/i, "")
  )
    return no("it only says again the two numbers beside it");
  const at = spotOf(p);
  if (!at) {
    const j = p.across.findIndex((a) => a.name === p.note!.at);
    return seen && p.kind === "lines" && row && j >= 0 && !row.cells[j] && !/\d/.test(t) ? { gap: t } : no("it isn't about a point on the graph");
  }
  if (seen) {
    const tied = slots.tie(t, { at });
    return tied.bad.length ? no(typedBad(tied.bad)) : { text: cap(tied.text) };
  }
  const on = { i: at.i, ...(p.across.length && p.note.at !== undefined ? { j: at.j } : {}), others },
    why = denied(p, t, on);
  if (why) return no(why);
  const un = paper ? noteUnproved(p, t, paper, on) : null;
  if (un) return no(`nothing bears out "${un}"`);
  const odd = paper?.looks ? unread(p, t, paper) : null;
  if (odd) return no(`nobody read it again, and the source never says "${odd}"`);
  const tied = slots.tie(t, { at });
  if (!tied.bad.length) return { text: cap(tied.text) };
  const bad = typedBad(tied.bad),
    bare = withoutNumber(t),
    again = bare && !denied(p, bare, on) ? slots.tie(bare, { at }) : null;
  return again && !again.bad.length ? { text: cap(again.text), miss: `number left out of the note: ${bad}` } : no(bad);
}
/** The line on how it was tested, cut at a comma when it is too long. */
export function testedLine(p: Copied, slots: Slots, paper?: Paper, seen?: Seen): Said {
  const q = testedAs(p, slots, paper, seen),
    said = !q.text && q.miss && p.tested && (!seen || seen.answer === "true") ? chancePart(squash(p.tested).replace(/\.$/, "")) : "";
  if (!said || said === squash(p.tested!).replace(/\.$/, "") || (cautious(p.title) && onlyDoubt(said, p.title))) return q;
  const less = testedAs({ ...p, tested: said }, slots, paper, seen);
  return less.text ? { ...less, miss: q.miss } : q;
}
/** The counts in a line that the file's own rows give: "24 in each group", "40 batteries". Never a length of time, which rows can't tell. */
function sizesIn(t: string, paper: Paper): number[] {
  const has = new Set(
    paper.m.tables
      .filter((x) => !x.made)
      .flatMap((x) => {
        const on = Array.from({ length: x.n }, (_, i) => i).filter((i) => x.keep[i]);
        return [
          on.length,
          ...x.cols.flatMap((c) => (c.levels && c.lv && c.levels.length < 13 ? c.levels.map((_, k) => on.filter((i) => c.lv![i] === k).length) : [])),
        ];
      }),
  );
  return written(t)
    .filter(
      (w) =>
        !w.unit &&
        w.v > 1 &&
        has.has(w.v) &&
        !/^[\s-]*(?:%|per ?cent|\w*(?:second|minute|hour|day|night|week|month|term|year)s?\b)/i.test(t.slice(w.end)),
    )
    .map((w) => w.v);
}
function testedAs(p: Copied, slots: Slots, paper?: Paper, seen?: Seen): Said {
  if (!p.tested) return {};
  let t = squash(seen?.answer === "false" ? seen.better : p.tested).replace(/\.$/, "");
  if (seen && (seen.answer === "unsure" || !t)) return { miss: `tested: ${seen.wrong || "the second look couldn't bear it out"}` };
  const no = (why: string): Said => ({ miss: `tested: ${why}` }),
    fits = (s: string) => wordCount(s) <= PLOT_LIMITS.testedWords;
  if (LINK.test(t)) return no("it holds a link or markup");
  if (!fits(t)) {
    const cut = [...t.matchAll(/[,;]\s/g)]
        .map((m) => t.slice(0, m.index))
        .filter((s) => fits(s) && wordCount(s) > 3)
        .at(-1),
      kept = testCut(t, cut, fits);
    if (!kept) return no(`it is ${wordCount(t)} words`);
    t = kept;
  }
  const un = paper && !seen ? testUnproved(p, t, paper) : null;
  if (un) return no(`the write-up doesn't say "${un}"`);
  const odd = paper?.looks && !seen ? (unread(p, t, paper) ?? miscounted(p, t, paper)) : null;
  if (odd) return no(`nobody read it again, and the source never says "${odd}"`);
  const kept = paper ? truer(t, paper.text, p.measure) : { line: t, sizes: [] };
  if (fits(kept.line)) t = kept.line;
  const tied = slots.apart(t, paper ? [...sizesIn(t, paper), ...kept.sizes] : []);
  return tied.bad.length ? no(typedBad(tied.bad)) : { text: cap(tied.text) };
}

/** Code's own title says what the marks show. Where they have nothing to say that is sure, it says what is on the graph and claims nothing. */
export function ownTitle(p: Copied, paper?: Paper): string {
  const shows = statement(p, paper?.text);
  if (shows) return shows;
  const one = p.rowIs && !/^(?:row|name|item|value)$/i.test(p.rowIs) ? low(p.rowIs) : "",
    all = squash(p.measure || "The numbers"),
    M = cap(squash(all.replace(/,\s.*$/, ""))),
    [a, b] = p.across.map((x) => x.name),
    x = p.acrossName ? low(p.acrossName) : "",
    head = (n: string) => measured(n).name,
    name = (n: string) => inside(n, paper?.text);
  // "North side and south side": what is done to one is done to the other.
  const both = (l: string[]): string => {
    const q = l.map(name),
      last = l.map((n) => n.split(" ").slice(1).join(" ").toLowerCase());
    return (last[0] && last.every((w) => w === last[0]) && q.some((n, i) => n !== l[i]) ? l.map(low) : q).join(" and ");
  };
  // "Records meeting each standard" names its rows already, and "counted in each directory" its years.
  const says = (t: string) => new RegExp(`\\b(?:each|every|per|by)\\s+(?:[a-z-]+\\s+)?${t.split(" ").at(-1)!.replace(/[^\w]/g, ".")}`, "i"),
    each = one && !says(one).test(M) ? ` for each ${one}` : "",
    nouns = (t: string) =>
      wordsOf(t)
        .filter((w) => !w.small && w.n === undefined)
        .map((w) => w.w),
    twice = /^(?:when|where|which|what|how|who)\b/.test(x) || nouns(x).some((w) => nouns(M).includes(w));
  const tries: Record<Copied["kind"], () => string[]> = {
    dates: () => [p.rowsAre ? `${cap(p.rowsAre)} by date` : "", "What happened, by date"],
    shares: () => [
      ...(wordCount(all) > 1 ? [one && !says(one).test(all) ? `${cap(all)}, by ${one}` : "", cap(all), M] : []),
      `${cap(a!)} out of ${low(b!)}${each}`,
      `${cap(a!)} out of ${low(b!)}`,
    ],
    cloud: () => [`${cap(head(a!))} and ${name(head(b!))}${each}`, `${cap(head(a!))} and ${name(head(b!))}`],
    pairs: () => [`${M}${each}, ${both([a!, b!])}`, `${M}, ${both([a!, b!])}`, `${M}${each}`],
    sides: () => tries.pairs(),
    whole: () => [`${M}${each}`],
    lines: () => [x && !twice ? `${M} by ${x}` : "", `${M}, ${name(a!)} to ${name(p.across.at(-1)!.name)}`],
    dots: () => [p.rows.length === 2 ? `${M}, ${both(p.rows.map((r) => r.name))}` : "", `${M}${each}`],
  };
  return (
    [...tries[p.kind](), M].find((t) => t && wordCount(t) <= PLOT_LIMITS.titleWords && !/[?{}]/.test(t)) ??
    squash(M).split(" ").slice(0, PLOT_LIMITS.titleWords).join(" ")
  );
}
