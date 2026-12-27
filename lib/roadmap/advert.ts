/**
 * A job's advert pasted into the builder's first step (decision 0065). There are two boxes, the job and its advert, and people
 * paste into whichever they see first, so this says what goes where and what the page says of it. Nothing pasted is ever cut.
 * Pure, so its spec (e2e/roadmap-advert-rules.spec.ts) can call it.
 */
import { ROADMAP_INPUT_MAX } from "./limits";

/** The longest first line taken for a job's title. */
const TITLE_MAX = 80;

/** Several lines, or more than the job's own box takes. */
export const isAdvert = (pasted: string): boolean => pasted.trim().length > ROADMAP_INPUT_MAX.targetRole || /\S\s*[\r\n]\s*\S/.test(pasted);

/** An advert pasted on the ads page (components/home/StartForm.tsx), after the # of the builder's address, and out of it again, or "". A browser never sends that part to a server. */
export const advertHash = (advert: string): string => `#${new URLSearchParams({ advert })}`;
export const advertIn = (hash: string): string => new URLSearchParams(hash.slice(1)).get("advert") ?? "";

/** What a web page has over an advert, and the headings adverts have over their parts. None is a job, so none names one. */
const HEADING = /^(skip to .*|home|menu|jobs?|careers?|search( jobs)?|back( to .*)?|sign in|log in|apply( now)?|save( job)?|share|(full |the )?(job|role) (description|details|summary|title|advert|purpose|profile)|the role|overview|description|about (us|you|the (role|job|team|company))|(key |essential |main )?(requirements|responsibilities|skills|criteria|duties|qualifications)|who you are|what (we|you)\b.*|we([’']re| are) hiring|benefits|(re)?posted .*|promoted|easy apply|(over )?\d+ (notifications?|applicants?|(minute|hour|day|week|month)s? ago)\b.*)[:.!?]?$/i;

/** An advert's first line, if it could be the job's title: short, with a letter in it, and neither a link, a heading nor the first of a list. */
export function titleOf(advert: string): string {
  const line = advert.trim().split(/[\r\n]/)[0]!.trim();
  return line.length >= 2 && line.length <= TITLE_MAX && /\p{L}/u.test(line) && !/^(https?:|www\.|[•·▪◦‣●○*\u2013\u2014-])/i.test(line) && !HEADING.test(line) ? line : "";
}

/** An advert that got into the job's box without a paste the browser tells of, and what is left in the box without it. */
export function putIn(before: string, after: string): { put: string; rest: string } | null {
  let a = 0, b = 0;
  const most = Math.min(before.length, after.length);
  while (a < most && before[a] === after[a]) a++;
  while (b < most - a && before[before.length - 1 - b] === after[after.length - 1 - b]) b++;
  const put = after.slice(a, after.length - b);
  if (!isAdvert(put)) return null;
  // It took the place of something. The two may have begun alike, so all of it is the advert.
  return a + b < before.length ? { put: after, rest: "" } : { put, rest: before };
}

/** The job's box after a paste, the title taken from the advert or "", and what the page says of it or "". */
type Named = { role: string; title: string; said: string };

/** An advert pasted into the job's box goes to its own, whole. `rest` is what is left in the job's box: a name somebody typed is kept. */
export function advertInRole(pasted: string, rest: string, advert: string): Named & { advert: string } {
  const title = rest.trim() ? "" : titleOf(pasted);
  const where = advert.trim() ? "We put the new advert in the box below, in place of the last one" : "We put the advert in the box below";
  return {
    role: title || rest,
    title,
    advert: pasted.trim().replace(/\r\n?/g, "\n"),
    said: title ? `${where}, and took the job from its first line.` : rest.trim() ? `${where}.` : `${where}. Now type the job here.`,
  };
}

/** What is left of the job's name when an advert comes: one we took from the last advert (`took`) goes, unless this is a piece of that advert. */
export const kept = (role: string, took: string, pasted: string, advert: string): string => (role === took && !advert.includes(pasted.trim().replace(/\r\n?/g, "\n")) ? "" : role);

/** An advert pasted into its own box names the job, unless the job has a name. `was` is what the job's box said before. */
export function advertInPlace(pasted: string, role: string, was = role): Named {
  const title = role.trim() ? "" : titleOf(pasted);
  return { role: title || role, title, said: title ? "We took the job from the advert’s first line." : was.trim() && !role.trim() ? "We took out the last advert’s job. Now type this one’s." : "" };
}
