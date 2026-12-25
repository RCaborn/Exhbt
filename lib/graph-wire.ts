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
 * `paper` is the write-up, the small tables, the cards of the long files and the pictures code can draw of them (paperOf, lib/graphs/paper.ts). The follow-up sends it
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
/** The pictures code offers: eight at most, a line each (lib/graphs/offers.ts). A line is a code, a file's name and sixteen words. */
const PICTURES = { most: 8, chars: 2_400, line: /^O\d [^\n]+: [^\n]+$/ } as const;
/** The graph as text, with 30 rows of 40 numbers at most, and the lines to check. */
const GRAPH_CHARS = 12_000;
const LINES_CHARS = 6_000;
/** The follow-up is 90 words at most (PLOT_LIMITS.againWords), some of them names from a file. */
export const ASK_CHARS = 1_500;
/** The first answer goes back to the AI as its own words. The longest of 48 real ones was 1,900 characters. */
export const ANSWER_CHARS = 8_000;

/** Any of the marks a block opens or closes with. The engine takes them out of what a person wrote (inert, lib/graphs/paper.ts). */
const MARK = /<\/?(?:write_up|small_tables|long_files|pictures|graph|lines)>/;

/**
 * What stands in each block, in this order and with nothing else between them, or null. One look forward for each mark and
 * none back: a pattern over the whole of it took minutes on marks repeated to make it slow.
 */
function blocksOf(text: string, names: readonly string[]): (string | undefined)[] | null {
  const out: (string | undefined)[] = [];
  let at = 0;
  for (const name of names) {
    const from = at ? at + 2 : 0, open = `<${name}>\n`;
    if (!text.startsWith(at ? `\n\n${open}` : open, at)) {
      out.push(undefined);
      continue;
    }
    const start = from + open.length, end = text.indexOf(`\n</${name}>`, start), body = text.slice(start, end);
    if (end < 0 || MARK.test(body)) return null;
    out.push(body);
    at = end + name.length + 4;
  }
  return at === text.length ? out : null;
}

/** A long write-up as paper.ts cuts it: its start and its end. */
function cut(words: string): string {
  if (words.length <= WRITE_UP.chars + WRITE_UP.slack) return words;
  return `${words.slice(0, WRITE_UP.chars * 0.7)}\n[…]\n${words.slice(-WRITE_UP.chars * 0.3)}`;
}

/**
 * Emails, UK phone numbers and student numbers taken out: the folder import's own rules (lib/folder/tidy.ts), and three
 * more shapes that a write-up has. A bare run of digits stays, because it may be a result.
 */
export const tidied = (text: string): string =>
  tidyForSending(text, false)
    .replace(/(?<![\d.,])\(?0[1238]\d{1,3}\)?[ -]?\d{3,4}[ -]?\d{3,4}(?![\d.])/g, (m) => (/^\d{10,11}$/.test(m.replace(/\D/g, "")) ? "" : m))
    .replace(/\b(id(?: ?(?:number|no\.?))?\s?[:#=]\s?)[a-z]{0,2}\d{6,10}\b/gi, "$1")
    .replace(/[\w.+-]{1,64} ?(?:\(at\)|\[at\]|\bat\b) ?[\w-]{1,60}(?:\.[\w-]{1,60}){0,3}\.(?:ac\.uk|edu)\b/gi, "");

/** Headings over a person's own details, and what a cell under one has to look like to be left out: "Mobile" may be a kind of screen. */
const PRIVATE: readonly [heading: RegExp, cell: RegExp][] = [
  [/\b(?:student|candidate|matriculation|registration|enrolment|exam|library|nhs|banner)\b.{0,12}\b(?:id|no|num|number|code)\b|^(?:urn|sid|candidate)\b/i, /^[a-z]{0,3}\d{4,10}[a-z]?$/i],
  [/\bid\b/i, /^[a-z]{0,3}\d{6,10}[a-z]?$/i],
  [/\b(?:phone|mobile|telephone|tel|whatsapp|contact)\b/i, /^\+?(?:[ ().-]*\d){9,14}$/],
  [/\be-?mail\b/i, /[@.]|\bat\b/i],
];
/** The small tables without those cells. Each table is its name and then its rows, with tabs between cells (typed, lib/graphs/paper.ts). */
const withoutDetails = (tables: string): string =>
  tables
    .split("\n\n")
    .map((table) => {
      const over = new Map<number, RegExp>();
      return table
        .split("\n")
        .map((line, n) =>
          n === 0
            ? line
            : line
                .split("\t")
                .map((cell, i) => {
                  const c = cell.trim(), heading = /^[^\d@]{2,40}$/.test(c) && PRIVATE.find(([h]) => h.test(c));
                  if (heading) over.set(i, heading[1]);
                  return !heading && over.get(i)?.test(c) ? "" : cell;
                })
                .join("\t"),
        )
        .join("\n");
    })
    .join("\n\n");

/** The paper as it may be sent, or null when it isn't one, holds no number, or is too long to be one. */
export function fitPaper(paper: string): string | null {
  const [words, small, long, pictures] = blocksOf(paper, ["write_up", "small_tables", "long_files", "pictures"]) ?? [];
  if (words === undefined) return null;
  if ((small?.length ?? 0) + (long?.length ?? 0) > FILES_CHARS) return null;
  const offers = pictures?.split("\n") ?? [];
  if (offers.length > PICTURES.most || (pictures?.length ?? 0) > PICTURES.chars || !offers.every((l) => PICTURES.line.test(l))) return null;
  const blocks = [["write_up", cut(words)], ["small_tables", small && withoutDetails(small)], ["long_files", long], ["pictures", pictures]] as const;
  // A table's name is its file's, so a number in it says nothing was measured. Its first line is left out of the question.
  const measured = [words, ...(small ?? "").split("\n\n").map((t) => t.split("\n").slice(1).join("\n")), long ?? ""].some((t) => /\d/.test(t));
  return measured ? tidied(blocks.flatMap(([name, body]) => (body === undefined ? [] : [`<${name}>\n${body}\n</${name}>`])).join("\n\n")) : null;
}

/** What the second look may be sent, or null. */
export function fitLook(look: string): string | null {
  const [graph, words, lines] = blocksOf(look, ["graph", "write_up", "lines"]) ?? [];
  if (graph === undefined || words === undefined || lines === undefined || graph.length > GRAPH_CHARS || lines.length > LINES_CHARS) return null;
  return tidied(`<graph>\n${graph}\n</graph>\n\n<write_up>\n${cut(words)}\n</write_up>\n\n<lines>\n${lines}\n</lines>`);
}
