import { findingAt, LIMITS, plain, tellsStory, wordCount, words, type ExhbtDoc, type FlowStep, type RichText, type Section } from "@/lib/exhbt/blocks";
import { withoutLastSentence } from "@/lib/exhbt/story";

/**
 * A draft that can be published as it comes (decision 0056). The AI is asked for about 150 words and can't count: nine
 * drafts out of nine ran past the page's 200 (24 December 2026), so each student's first job was to cut what our own AI
 * had written. This cuts it instead. Pure, and pinned by e2e/draft-fit.spec.ts.
 *
 * It only leaves things out, one at a time and whole: a sentence, a finding, a note. No sentence is ever cut or joined,
 * and it stops as soon as the page fits. What the page says twice goes first, then what it doesn't show. What an employer
 * decides on goes last: how sure the result is, what limits it and what the work concluded (12 judges out of 12 looked
 * for those on 25 December 2026, and the first version of this had left them out).
 */
export function fitted(doc: ExhbtDoc): ExhbtDoc {
  let out = withShortSkills(doc);
  for (const cut of CUTS) {
    while (wordCount(out) > LIMITS.totalWords) {
      const less = cut(out);
      if (!less) break;
      out = less;
    }
  }
  return out;
}

/** The smaller doc, or null when there is nothing of its kind left to leave out. */
type Cut = (d: ExhbtDoc) => ExhbtDoc | null;

/** A skill is three words at most. One the AI wrote longer can't be published, and code can't shorten it. */
function withShortSkills(d: ExhbtDoc): ExhbtDoc {
  const S = LIMITS.skills;
  const skills = d.skills.filter((s) => words(s) <= S.wordsEach && s.length <= S.charsEach);
  return skills.length === d.skills.length ? d : { ...d, skills };
}

/** The numbers in some words, each once, written out or not: "17 out of 40" and "from 17 of 40" hold the same two, and "six of the eight" holds two more. */
const numbersIn = (s: string) =>
  new Set((s.toLowerCase().match(/\d[\d,]*(?:\.\d+)?|\b(?:two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|twenty|half|third|quarter)\b/g) ?? []).map((n) => n.replace(/,/g, "")));

const withSection = (d: ExhbtDoc, at: number, s: Section | null): ExhbtDoc => ({ ...d, sections: d.sections.flatMap((x, i) => (i === at ? (s ? [s] : []) : [x])) });

/** Findings the last box has said already, with the same numbers in it. The last box is what was found, and is drawn larger. */
const saidTwice: Cut = (d) => {
  const at = d.sections.findIndex((s) => s.kind === "findings");
  const s = d.sections[at];
  const last = d.flow[findingAt(d.flow)];
  if (s?.kind !== "findings" || !last || s.items.length < 2) return null;
  const said = numbersIn(`${last.step} ${last.detail ?? ""}`);
  const again = s.items.findIndex((f) => {
    const own = numbersIn(plain(f));
    return own.size > 0 && [...own].every((n) => said.has(n));
  });
  return again < 0 ? null : withSection(d, at, { ...s, items: s.items.filter((_, i) => i !== again) });
};

/** An aim says again what the title asks. A hypothesis doesn't: it says what the student expected. */
const askedTwice: Cut = (d) => {
  const at = d.sections.findIndex((s) => s.kind === "aim" && s.heading !== "hypothesis");
  return at < 0 || !d.title.trim().endsWith("?") ? null : withSection(d, at, null);
};

/** The longest of the steps' own words of one kind, whole. */
const longestOf =
  (key: "said" | "detail" | "turnSaid"): Cut =>
  (d) => {
    const at = d.flow.reduce((best, s, i) => (words(s[key] ?? "") > words(d.flow[best]?.[key] ?? "") ? i : best), -1);
    if (at < 0) return null;
    return {
      ...d,
      flow: d.flow.map((s, i): FlowStep => {
        if (i !== at) return s;
        const rest = { ...s };
        delete rest[key];
        return rest;
      }),
    };
  };

/** The one line for cards and lists. A page told as a story doesn't print it: what was found says the same, larger. */
const unseen: Cut = (d) => (tellsStory(d) && d.summary?.trim() && findingAt(d.flow) >= 0 ? { ...d, summary: "" } : null);

/** What comes next, a sentence at a time from its end, down to `keep` of them: what to do next, then what limits the work. */
const nextPast =
  (keep: number): Cut =>
  (d) => {
    const at = d.sections.findIndex((s) => s.kind === "reflection");
    const s = d.sections[at];
    if (s?.kind !== "reflection") return null;
    const text = withoutLastSentence(s.text);
    let kept = 0;
    for (let t: RichText | null = text; t; t = withoutLastSentence(t)) kept++;
    return text && kept >= keep ? withSection(d, at, { ...s, text }) : null;
  };

/** Words that say how sure a result is: "p = .12", "95% CI", "could be chance". */
const SURE = /\bp(?:-value)?\s*(?:[=<>\u2264]|of\b|value)|\bintervals?\b|\bCI\b|\bsignifican|\bchance\b|\bmargin of error\b|\bstandard (?:error|deviation)\b|\u00b1/i;

/** The findings past the second: first the one that adds least to what the last box says, and the latest of those that add the same. */
const fewerFindings: Cut = (d) => {
  const at = d.sections.findIndex((s) => s.kind === "findings");
  const s = d.sections[at];
  if (s?.kind !== "findings" || s.items.length <= LIMITS.findings.min) return null;
  const last = d.flow[findingAt(d.flow)];
  const said = numbersIn(`${last?.step ?? ""} ${last?.detail ?? ""}`);
  const adds = s.items.map((f) => {
    const own = [...numbersIn(plain(f))];
    const again = own.length > 0 && own.filter((n) => said.has(n)).length * 2 >= own.length;
    return (SURE.test(plain(f)) ? 2 : 0) - (again ? 1 : 0);
  });
  const least = adds.lastIndexOf(Math.min(...adds));
  return withSection(d, at, { ...s, items: s.items.filter((_, i) => i !== least) });
};

/** The line under the title, a sentence at a time from its end. Its first stays, and so does the one the gap is marked in. */
const shorterGap: Cut = (d) => {
  const gap = withoutLastSentence(d.gap);
  const marked = (rt: RichText) => rt.filter((r) => r.b).map((r) => r.t).join("");
  return gap && marked(gap) === marked(d.gap) ? { ...d, gap } : null;
};

const without =
  (kind: Section["kind"]): Cut =>
  (d) => {
    const at = d.sections.findIndex((s) => s.kind === kind);
    return at < 0 ? null : withSection(d, at, null);
  };

/** In this order: said twice first, then what a reader has to press to see or never sees, then the rest, the evidence last. */
const CUTS: readonly Cut[] = [saidTwice, askedTwice, longestOf("said"), unseen, nextPast(2), fewerFindings, longestOf("detail"), shorterGap, nextPast(1), without("conclusion"), longestOf("turnSaid")];
