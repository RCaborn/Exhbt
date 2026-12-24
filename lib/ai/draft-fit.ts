import { findingAt, LIMITS, plain, wordCount, words, type ExhbtDoc, type FlowStep, type RichText, type Section } from "@/lib/exhbt/blocks";
import { withoutLastSentence } from "@/lib/exhbt/story";

/**
 * A draft that can be published as it comes (decision 0056). The AI is asked for about 150 words and can't count: nine
 * drafts out of nine ran past the page's 200 (24 December 2026), so each student's first job was to cut what our own AI
 * had written. This cuts it instead. Pure, and pinned by e2e/draft-fit.spec.ts.
 *
 * It only leaves things out, one at a time and whole: a sentence, a finding, a note. No sentence is ever cut or joined,
 * and it stops as soon as the page fits. What the page says twice goes first, so the student's own words last longest.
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

/** The numbers in some words, each once: "17 out of 40" and "from 17 of 40" hold the same two. */
const numbersIn = (s: string) => new Set((s.match(/\d[\d,]*(?:\.\d+)?/g) ?? []).map((n) => n.replace(/,/g, "")));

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

/** What comes next, a sentence at a time from its end. Its first stays. */
const shorterNext: Cut = (d) => {
  const at = d.sections.findIndex((s) => s.kind === "reflection");
  const s = d.sections[at];
  const text = s?.kind === "reflection" ? withoutLastSentence(s.text) : null;
  return s?.kind === "reflection" && text ? withSection(d, at, { ...s, text }) : null;
};

/** The findings past the second, from the last. */
const fewerFindings: Cut = (d) => {
  const at = d.sections.findIndex((s) => s.kind === "findings");
  const s = d.sections[at];
  return s?.kind === "findings" && s.items.length > LIMITS.findings.min ? withSection(d, at, { ...s, items: s.items.slice(0, -1) }) : null;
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

/** In this order: said twice first, then what a reader has to press to see, then the rest from the edges in. */
const CUTS: readonly Cut[] = [saidTwice, askedTwice, longestOf("said"), shorterNext, fewerFindings, longestOf("detail"), shorterGap, without("conclusion"), longestOf("turnSaid")];
