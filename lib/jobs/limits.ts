/**
 * The lengths on a job link's page, apart from the matcher (./rank.ts), so the portfolio editor can read them without it.
 */

/** Words the matcher may write: a pick's reason, and the suggested intro (decision 0042). */
export const REASON_WORDS = 14;
export const INTRO_WORDS = 24;

/** What a person may save as a link's intro: the characters it is held to (curated_links.intro), and about how many words that is, which is what we tell them. */
export const INTRO_MAX_CHARS = 400;
export const INTRO_SAVE_WORDS = 40;

/**
 * A length well over any reason a link stores: REASON_WORDS words of ordinary length come well under it. Nothing is
 * cut to it. A stored reason is the matcher's, held to REASON_WORDS words, and a save never stores a reason it is sent
 * (nextJobPicks in lib/job-link-edit.ts). e2e/portfolio-joblinks.spec.ts sends ten times this, to check that a save
 * far longer than any page sends is not read.
 */
export const REASON_MAX_CHARS = 300;
