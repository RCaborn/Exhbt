import { TILE_LIMITS, joinYear, lineWords } from "@/lib/portfolio-layout";

/** The studies as one line on their page, put together by code from what they tapped and typed. Never by the AI. */

export const LEVELS = [
  { id: "undergrad", label: "Undergrad" },
  { id: "masters", label: "Master’s" },
  { id: "phd", label: "PhD" },
  { id: "apprentice", label: "Apprentice" },
  { id: "other", label: "Something else" },
] as const;
export type LevelId = (typeof LEVELS)[number]["id"];

/** What a field on this screen holds at most. */
export const STUDY_CHARS = 60;

export type Study = {
  level: LevelId | null;
  /** The subject, or what they're doing when the level is "other". */
  subject: string;
  place: string;
  /** Four digits, or "". */
  year: string;
  /** They chose Finished and type the year themselves. */
  finished: boolean;
};
export const NO_STUDY: Study = { level: null, subject: "", place: "", year: "", finished: false };

const tidy = (s: string) => s.replace(/\s+/g, " ").replace(/[\s,]+$/, "").trim();
/** A degree said already in what they typed ("MSc Finance"), so we don't say it twice. */
const IS_DEGREE = /^(?:BA|BSc|BEng|LLB|MA|MSc|MEng|MRes|MBA|MPhil|MFA|PhD|DPhil|EngD|Master['’]?s?|Doctorate)\b/i;

/**
 * "Master’s in Physics, University of Edinburgh, 2027". A part they left out is left out with its comma. A degree's
 * letters are never added ("BSc"), since we weren't told which it is. "" until there is a subject.
 */
export function studyLine({ level, subject, place, year }: Omit<Study, "finished">): string {
  const typed = tidy(subject);
  if (!typed) return "";
  const s = typed[0]!.toUpperCase() + typed.slice(1);
  const what =
    level === "masters" && !IS_DEGREE.test(s) ? `Master’s in ${s}`
    : level === "phd" && !IS_DEGREE.test(s) ? `PhD in ${s}`
    : level === "apprentice" && !/apprentice/i.test(s) ? `${s} apprenticeship`
    : s;
  return joinYear([what, tidy(place)].filter(Boolean).join(", "), tidy(year));
}

/** The years to choose from: this one and the next four. */
export const finishYears = (now: Date): string[] => Array.from({ length: 5 }, (_, i) => String(now.getFullYear() + i));

/** What stops the studies going on their page, and the field to say it about, or null. */
export function studyProblem(study: Study, now: Date): { field: "subject" | "place" | "year"; say: string } | null {
  if (!tidy(study.subject)) return { field: "subject", say: "Type your subject, or choose I’m not studying." };
  const y = tidy(study.year);
  const latest = now.getFullYear() + (study.finished ? 0 : finishYears(now).length - 1);
  if (y && !(/^\d{4}$/.test(y) && Number(y) >= 1950 && Number(y) <= latest)) return { field: "year", say: "Type the year as four digits, like 2025." };
  const fits = (s: Study) => lineWords(studyLine(s)) <= TILE_LIMITS.lineWords && studyLine(s).length <= TILE_LIMITS.lineChars;
  if (!fits(study)) return { field: fits({ ...study, place: "" }) ? "place" : "subject", say: "That’s too long for one line on your page. Shorten it a little." };
  return null;
}
