import { callsThemTheJob, claimsFit, inventedFigures, wholeSentences } from "../ai/line-checks";
import { EXHBTS_PER_JOB_LINK } from "../entitlements";
import { INTRO_WORDS, REASON_WORDS } from "./limits";
import { gapOf, pairsOf, shares, type Job } from "./phrase";

/**
 * The rules around matching exhbts to a job (docs/phase-2.md section 8), kept pure so they can
 * be tested: what the matcher sees of each exhbt, how its answer is tidied, and the
 * deterministic stand-in used in development without an API key. The AI call is
 * lib/ai/job-match.ts.
 */

/** One published exhbt, as the matcher sees it: only what the person wrote and published. */
export type MatchCandidate = {
  id: string;
  title: string;
  context: string;
  skills: string[];
  findings: string[];
  /** Its steps, as its tile prints them (stepLines). Given only for a page of tiles (decision 0049). */
  steps?: string[];
};

/** `asks` and `by`: for a page of tiles, the advert's phrase this project shows and the project's own step that shows it (lib/jobs/phrase.ts). */
export type MatchPick = { exhbtId: string; reason: string; asks?: string; by?: string };
/** `missing`: for a page of tiles, one thing the advert asks for that no project shows. */
export type MatchResult = { picks: MatchPick[]; intro: string; missing?: string };

const norm = (s: string) => ` ${s.toLowerCase().replace(/[^a-z0-9+#]+/g, " ").trim()} `;

/**
 * A skill of one or two characters ("R", "C#", "UX") as the description's own text: with its capitals, and standing
 * alone. So "R" is in "R, Python" and "Python/R" but not in "R&D", "C" isn't in "C-suite" or "grade C", and "Go" isn't in "Go to our site".
 */
function namesShortSkill(description: string, skill: string): boolean {
  const written = (skill === skill.toLowerCase() ? skill.toUpperCase() : skill).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const before = String.raw`(?<![\p{L}\p{N}&.+#'’*@–-])(?<!\b(?:grades?|band|level|section|class|type|category|part|vitamin|hepatitis)\s)(?<!\b\p{Lu}(?:\s&\s|/))`;
  const after = String.raw`(?![\p{L}\p{N}&+#'’*@–-]|\.\p{L}|(?:\s&\s|/)\p{Lu}\b|\sand\sD\b|\s(?:to|above|or\s(?:above|higher))\b)`;
  return new RegExp(`${before}${written}${after}`, "u").test(description);
}

/** The candidate's skills that the description names, in the candidate's order. */
export function sharedSkills(description: string, c: MatchCandidate): string[] {
  const d = norm(description);
  return c.skills.filter((s) => {
    const k = norm(s).trim();
    if (s.trim().length <= 2) return k.length > 0 && namesShortSkill(description, s.trim());
    return k.length > 0 && d.includes(` ${k} `);
  });
}

const listed = (items: readonly string[]) => (items.length < 2 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`);

/** A sentence naming as many of the skills, up to three, as fit in `max` words. "" when there are none, or not one fits. */
function namingSkills(skills: readonly string[], max: number, say: (some: string[]) => string): string {
  for (let n = Math.min(3, skills.length); n > 0; n--) {
    const line = say(skills.slice(0, n));
    if (line.split(/\s+/).length <= max) return line;
  }
  return "";
}

/** A reason with nothing in it but the skills the two share, for a pick with no usable reason of its own. "" when they share none. */
const plainReason = (description: string, c: MatchCandidate): string =>
  namingSkills(sharedSkills(description, c), REASON_WORDS, (some) => `Uses ${some.join(", ")}, named in the description.`);

/** The same for the intro: the skills the picks share with the description. */
const plainIntro = (description: string, picked: readonly MatchCandidate[]): string =>
  namingSkills([...new Set(picked.flatMap((c) => sharedSkills(description, c)))], INTRO_WORDS, (some) => `I used ${listed(some)} in these projects, and your description names ${some.length === 1 ? "it" : "them"}.`);

/**
 * The stand-in ranker: most skills named in the description first, then the person's own
 * order. Reasons say only which skills overlap; the intro says what the first pick shares with the
 * description, then what the others add. Labelled, so it is never mistaken for the AI.
 */
export function mockRank(description: string, candidates: MatchCandidate[], company = ""): MatchResult {
  const scored = candidates.map((c, i) => ({ c, i, shared: sharedSkills(description, c) }));
  scored.sort((a, b) => b.shared.length - a.shared.length || a.i - b.i);
  const picked = scored.slice(0, EXHBTS_PER_JOB_LINK);
  const picks = picked.map(({ c, shared }) => ({
    exhbtId: c.id,
    reason:
      namingSkills(shared, REASON_WORDS, (some) => `Placeholder match: uses ${some.join(", ")}, which the description asks for.`) ||
      (shared.length ? "Placeholder match: uses a skill the description asks for." : "Placeholder match: none of its skills appear in the description."),
  }));
  const first = picked[0]?.shared ?? [];
  const more = [...new Set(picked.slice(1).flatMap((p) => p.shared))].filter((s) => !first.includes(s));
  const who = company && company.split(/\s+/).length <= 3 ? company : "this job";
  const lead =
    namingSkills(first, INTRO_WORDS, (some) => `Placeholder intro for ${who}: my closest project uses ${listed(some)}.`) || `Placeholder intro for ${who}, written without the AI.`;
  const rest = namingSkills(more, INTRO_WORDS - lead.split(/\s+/).length, (some) => `The others add ${listed(some)}.`);
  return { picks, intro: rest ? `${lead} ${rest}` : lead };
}

/** The exhbt's own words, which is all a figure on a job link may come from: one in the description is the employer's. */
const wordsIn = (c: MatchCandidate): string => [c.title, c.context, ...c.skills, ...c.findings].join("\n");

const COUNTS = ["one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];

/**
 * The text without the counts that are plainly of the picked projects, up to how many there are: "these three projects",
 * "two of these", "all four use Python". Those are true whatever the exhbts say. "Four years of Python" stays, to be
 * held to the exhbts like any other figure.
 */
function withoutProjectCounts(text: string, picked: number): string {
  const n = COUNTS.slice(0, picked).flatMap((word, i) => [word, String(i + 1)]).join("|");
  const projects = "(?:projects?|exhbts?|pieces?)";
  return text
    .replace(new RegExp(`(?<![\\w.,£$€])(?:${n})(?= (?:other )?${projects}\\b| of (?:these|them|the ${projects}|my ${projects})\\b)`, "gi"), " ")
    .replace(new RegExp(`\\b(all|the other) (?:${n})(?=[.,;:]|$| (?:are|were|have|had|use|used|show|test|turn|need|needed|rely|draw|add|apply|cover|share|ask|asked|look|work|worked|take|took|come|came|deal)\\b)`, "gi"), "$1");
}

/** What the AI wrote, as whole sentences within `max` words, or "" when nothing fits, a figure isn't in `facts`, it shouts, or it says they fit the job or want it. */
function checked(raw: string, max: number, facts: string, picked = 0): string {
  const text = wholeSentences(raw, max);
  return text.includes("!") || claimsFit(text) || inventedFigures(picked ? withoutProjectCounts(text, picked) : text, facts).length ? "" : text;
}

/**
 * The model's answer made safe to store: only ids that were offered, each once, at most EXHBTS_PER_JOB_LINK. A reason
 * or an intro that fails its check (`checked`), and an intro that calls the person by the role's title, gives way to
 * the skills the exhbt and the description share. When the model picked fewer than it could, the stand-in order fills
 * the rest so every link shows as many as the person has.
 */
export function tidyMatch(raw: MatchResult, description: string, candidates: MatchCandidate[], roleTitle = ""): MatchResult {
  const offered = new Map(candidates.map((c) => [c.id, c]));
  const seen = new Set<string>();
  const picks: MatchPick[] = [];
  for (const p of raw.picks) {
    const c = offered.get(p.exhbtId);
    if (!c || seen.has(p.exhbtId)) continue;
    seen.add(p.exhbtId);
    picks.push({ exhbtId: p.exhbtId, reason: checked(p.reason, REASON_WORDS, wordsIn(c)) || plainReason(description, c) });
    if (picks.length === EXHBTS_PER_JOB_LINK) break;
  }
  const want = Math.min(EXHBTS_PER_JOB_LINK, candidates.length);
  if (picks.length < want) {
    for (const c of [...candidates].sort((a, b) => sharedSkills(description, b).length - sharedSkills(description, a).length)) {
      if (picks.length >= want) break;
      if (seen.has(c.id)) continue;
      seen.add(c.id);
      picks.push({ exhbtId: c.id, reason: plainReason(description, c) });
    }
  }
  const picked = picks.map((p) => offered.get(p.exhbtId)!);
  const intro = checked(raw.intro, INTRO_WORDS, picked.map(wordsIn).join("\n"), picked.length);
  return { picks, intro: intro && !callsThemTheJob(intro, roleTitle) ? intro : plainIntro(description, picked) };
}

/* ---------- a page of tiles (decision 0049) ---------- */

/** What the stand-in looks for in an advert when it says what no project shows. */
export const ASKED = ["SQL", "Python", "Excel", "Power BI", "Tableau", "machine learning", "statistics", "forecasting", "presentations", "report writing"];

/** The stand-in's answer for a page of tiles: with each pick its first skill the advert names and the step that shares a word with it, and the first of ASKED no project shows. */
export function mockTiles(description: string, candidates: MatchCandidate[], company = "", job: Job = {}): MatchResult {
  const rank = mockRank(description, candidates, company);
  const by = new Map(candidates.map((c) => [c.id, c]));
  const picks = rank.picks.map((p) => {
    const c = by.get(p.exhbtId)!;
    const asks = sharedSkills(description, c)[0] ?? "";
    return { ...p, asks, by: (asks && (c.steps ?? []).find((s) => shares(asks, [s]))) || "" };
  });
  const shown = shownBy(candidates);
  return { ...rank, picks, missing: ASKED.find((a) => gapOf(description, a, shown, job)) ?? "" };
}

const shownBy = (candidates: readonly MatchCandidate[]) => Object.fromEntries(candidates.map((c) => [c.id, { steps: c.steps ?? [], skills: c.skills, title: c.title, finding: c.findings.join(" ") }]));

/**
 * A page of tiles' match, made safe to store: the picks and the bio as `tidyMatch` leaves them, then each pick's phrase and
 * step held to the advert and to the project (pairsOf), and what is missing held to every project they have (gapOf). A phrase
 * that isn't in the advert, or a step that isn't the project's, never gets as far as the link.
 */
export function tidyTiles(raw: MatchResult, description: string, candidates: MatchCandidate[], job: Job = {}): MatchResult {
  const tidy = tidyMatch(raw, description, candidates, job.roleTitle);
  const said = new Map(raw.picks.map((p) => [p.exhbtId, p]));
  const shown = shownBy(candidates);
  const pairs = pairsOf(description, tidy.picks.map(({ exhbtId: id }) => ({ id, asks: said.get(id)?.asks, by: said.get(id)?.by })), shown, job);
  const missing = gapOf(description, raw.missing, shown, job);
  return {
    ...tidy,
    picks: tidy.picks.map((p, i) => {
      const { asks, by } = pairs[i]!;
      return { exhbtId: p.exhbtId, reason: p.reason, ...(asks ? { asks, ...(by ? { by } : {}) } : {}) };
    }),
    ...(missing ? { missing } : {}),
  };
}
