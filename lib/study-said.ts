import { splitYear, type SectionKey, type Tiles as Kept } from "./portfolio-layout";

/**
 * What someone studies, as the top of their page says it: a line from under About me (`education.lines`), with a year
 * whose courses haven't ended said as the one they finish in. "Computer science, 2029" reads "Computer science, finishing
 * 2029". Any other year stands as it is, and so does a line whose year already has words of its own ("2023 to 2026",
 * "graduating July 2027") or that names more than one. Pure; pinned by e2e/study-said.spec.ts.
 */
export function studySaid(line: string, now: Date): string {
  const whole = line.trim();
  const { label, year } = splitYear(whole);
  if (!year || !/^\d{4}$/.test(year) || Number(year) < stillToCome(now) || /\b(?:19|20)\d{2}\b/.test(label) || TOLD.test(label)) return whole;
  return `${label}, finishing ${year}`;
}
/** The first year whose courses haven't ended: this one until the end of June. Whoever finished last summer isn't "finishing" until New Year. */
const stillToCome = (now: Date): number => now.getFullYear() + (now.getMonth() < 6 ? 0 : 1);
/** Words that already say what the year after them is. */
const TOLD =
  /(?:^|[\s,(])(?:to|until|till|from|in|by|since|for|of|class of|expected|expecting|due|finish(?:es|ing|ed)?|graduat(?:es|ing|ed|ion)|complet(?:es|ing|ed|ion)|end(?:s|ing|ed)?|start(?:s|ing|ed)?|begin(?:s|ning)?|now|present|spring|summer|autumn|winter|jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)[.:]?$/i;

type Tiles = Pick<Kept, "about" | "education">;
const linesOf = (tiles: Tiles) => (tiles.education?.lines ?? []).map((l) => l.trim()).filter(Boolean);

const lastYear = (line: string): number => Math.max(0, ...(line.match(/\b(?:19|20)\d{2}\b/g) ?? []).map(Number));
/** The line that says what they study now: the one with the latest year, as some list their A levels first, or the first line where that has no year. */
function current(lines: readonly string[]): string | undefined {
  const first = lines[0];
  return first && lastYear(first) ? lines.reduce((a, b) => (lastYear(b) > lastYear(a) ? b : a)) : first;
}

/** The study line for the top of a page, or null: they have written none, or took About me off their page. */
export function studyOf(tiles: Tiles, sections: readonly SectionKey[], now: Date): string | null {
  const line = sections.includes("about") ? current(linesOf(tiles)) : undefined;
  return line ? studySaid(line, now) : null;
}

/** About me would say that one line and nothing else, so a page whose top has said it leaves the section out. */
export const onlyStudies = (tiles: Tiles): boolean => linesOf(tiles).length === 1 && !tiles.about?.text.trim() && !tiles.education?.tools?.trim();

/** "Graduate data roles" reads on after "Looking for"; a name or acronym ("NHS data roles") keeps its capital, and so does "A level tutoring", but not "A placement year". */
export function lowerFirst(s: string): string {
  const t = s.trim().replace(/^looking for\s+/i, "");
  return /^(?:[A-Z][a-z]|A (?![Ll]evels?\b))/.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t;
}
