import { tidyForSending } from "./folder/tidy";
import { PLAN_LIMITS } from "./graphs/plan";

/**
 * What the browser and the server say to each other while a graph is planned (decision 0046,
 * POST /api/exhbts/[id]/graph/plan). Pure. The browser holds the person's files, so it sets out what the AI reads;
 * both sides run the same cleaning and the same cuts over it, so nothing longer and nothing private goes on from
 * the server whatever a browser sends.
 */

/** The three calls a draft's graph may make, each once: the plan, its one follow-up, and the second look at the words. */
export const GRAPH_STEPS = ["plan", "again", "look"] as const;
export type GraphStep = (typeof GRAPH_STEPS)[number];

/**
 * `paper` is the write-up, the small tables and the cards of the long files (paperOf, lib/graphs/paper.ts). The follow-up sends it
 * again with the first answer and what was wrong with it, or by itself when no answer came. `look` is the graph as
 * text, the write-up and the lines to check (lookOf, lib/graphs/look5.ts).
 */
export type GraphAsked = { step: "plan"; paper: string } | { step: "again"; paper: string; answer?: unknown; ask?: string } | { step: "look"; look: string };
export type GraphAnswered = { answer: unknown };

/** Why a call was refused. Only "running" is worth asking again. */
export type GraphRefusal = "running" | "used" | "failures" | "input" | "ai" | "session";

/** How long one call may take, every try together. */
export const GRAPH_CALL_MS = 45_000;

/** The most of the write-up that is sent: what paper.ts sends of it, and its mark where the middle was. */
const WRITE_UP = { chars: 24_000, slack: 10 } as const;
/** The tables and cards. The engine aims at PLAN_LIMITS.filesChars; a table that can't be cut any shorter may take it a little over. */
const FILES_CHARS = PLAN_LIMITS.filesChars + 1_500;
/** The graph as text, with 30 rows of 40 numbers at most, and the lines to check. */
const GRAPH_CHARS = 12_000;
const LINES_CHARS = 6_000;
/** The follow-up is 90 words at most (PLOT_LIMITS.againWords), some of them names from a file. */
export const ASK_CHARS = 1_500;

const PAPER = /^<write_up>\n([\s\S]*?)\n<\/write_up>(?:\n\n<small_tables>\n([\s\S]*?)\n<\/small_tables>)?(?:\n\n<long_files>\n([\s\S]*?)\n<\/long_files>)?$/;
const LOOK = /^<graph>\n([\s\S]*?)\n<\/graph>\n\n<write_up>\n([\s\S]*?)\n<\/write_up>\n\n<lines>\n([\s\S]*?)\n<\/lines>$/;

/** A long write-up as paper.ts cuts it: its start and its end. */
function cut(words: string): string {
  if (words.length <= WRITE_UP.chars + WRITE_UP.slack) return words;
  return `${words.slice(0, WRITE_UP.chars * 0.7)}\n[…]\n${words.slice(-WRITE_UP.chars * 0.3)}`;
}

/** Emails, UK mobiles and student numbers taken out, by the folder import's own rules (lib/folder/tidy.ts). */
export const tidied = (text: string): string => tidyForSending(text, false);

/** The paper as it may be sent, or null when it isn't one, holds no number, or is too long to be one. */
export function fitPaper(paper: string): string | null {
  const m = PAPER.exec(paper);
  if (!m) return null;
  const [, words = "", small, long] = m;
  if ((small?.length ?? 0) + (long?.length ?? 0) > FILES_CHARS) return null;
  const blocks = [["write_up", cut(words)], ["small_tables", small], ["long_files", long]] as const;
  // A table's name is its file's, so a number in it says nothing was measured. Its first line is left out of the question.
  const measured = [words, ...(small ?? "").split("\n\n").map((t) => t.split("\n").slice(1).join("\n")), long ?? ""].some((t) => /\d/.test(t));
  return measured ? tidied(blocks.flatMap(([name, body]) => (body === undefined ? [] : [`<${name}>\n${body}\n</${name}>`])).join("\n\n")) : null;
}

/** What the second look may be sent, or null. */
export function fitLook(look: string): string | null {
  const m = LOOK.exec(look);
  if (!m || m[1]!.length > GRAPH_CHARS || m[3]!.length > LINES_CHARS) return null;
  return tidied(`<graph>\n${m[1]}\n</graph>\n\n<write_up>\n${cut(m[2]!)}\n</write_up>\n\n<lines>\n${m[3]}\n</lines>`);
}
