import { tidyForSending } from "./folder/tidy";
import type { EyeQuestion, Printed } from "./graphs/eye-ask";
import { PLAN_LIMITS } from "./graphs/plan";

/**
 * What the browser and the server say to each other while a graph is planned (decision 0046,
 * POST /api/exhbts/[id]/graph/plan). Pure. The browser holds the person's files, so it sets out what the AI reads;
 * both sides run the same cleaning and the same cuts over it, so nothing longer and nothing private goes on from
 * the server whatever a browser sends.
 */

/**
 * The six requests a draft's graph may make, each once: the plan, its one second try, a look at the finished pictures of each, and two about the title of the
 * picture that was taken.
 */
export const GRAPH_STEPS = ["plan", "again", "eye", "eye-again", "title", "pick"] as const;
export type GraphStep = (typeof GRAPH_STEPS)[number];
/** The two looks. The server asks Haiku two questions about their pictures at once. */
export type EyeStep = "eye" | "eye-again";
export const isEye = (step: GraphStep): step is EyeStep => step === "eye" || step === "eye-again";
/** The title read by somebody who sees the finished picture, and where they would print another, the picture under both for somebody else to pick. */
export type TitleStep = "title" | "pick";
export const isTitle = (step: GraphStep): step is TitleStep => step === "title" || step === "pick";

/** One finished picture: its letter, the PNG in base64 and the words printed on it. */
export type EyePicture = { letter: string; png: string; words: Printed };
export type EyeAsked = { finding: string; proof: string; pictures: EyePicture[]; paper: string; /** What the first plan's picture was sent back for lacking. Only the second look has it. */ lacked?: readonly string[] };
/** What is asked about a title: the picture under it, or under each of the two. The paper is a look's, and the server sends on the write-up out of it. */
export type TitleAsk = Pick<EyeQuestion, "pictures" | "paper">;

/**
 * `paper` is the write-up, the small tables, the cards of the long files and the special pictures code can draw of them (askedPaper,
 * lib/graphs/asked-paper.ts). The second try sends it again with the first answer and the one reason it came to nothing, or
 * by itself when no answer came. A look sends the finding, what would prove it, the pictures and the paper without its list; the second look also sends what
 * the first plan's picture was sent back for lacking. The
 * two about a title send the picture that was taken, under one title or two, and the same paper. The rules, and how each message is set out, are the server's to add.
 */
export type GraphAsked =
  | { step: "plan"; paper: string }
  | { step: "again"; paper: string; answer?: unknown; reason?: string }
  | ({ step: EyeStep } & EyeAsked)
  | { step: TitleStep; pictures: EyePicture[]; paper: string };
/**
 * A plan as Haiku gave it. For a look, both answers about the pictures: `{ look, main }`, which are EyeSchema's and MainSchema's (lib/graphs/eye-ask.ts, main-ask.ts).
 * For a title, TitleSchema's or PickSchema's (lib/graphs/title-ask.ts).
 */
export type GraphAnswered = { answer: unknown };

/** Why a call was refused. Only "running" is worth asking again. */
export type GraphRefusal = "running" | "used" | "failures" | "input" | "ai" | "session";

/** How long one call may take, every try together, and how long one about a title. */
export const GRAPH_CALL_MS = 45_000, TITLE_CALL_MS = 20_000;

/** The most of the write-up that is sent: what paper.ts sends of it, and its mark where the middle was. */
const WRITE_UP = { chars: 24_000, slack: 10 } as const;
/** The tables and cards. The engine aims at PLAN_LIMITS.filesChars; a table that can't be cut any shorter may take it a little over. */
const FILES_CHARS = PLAN_LIMITS.filesChars + 1_500;
/** The pictures code offers: eight at most, a line each (lib/graphs/offers.ts). A line is a code, a file's name and sixteen words. */
const PICTURES = { most: 8, chars: 2_400, line: /^O\d [^\n]+: [^\n]+$/ } as const;
/** Why the first plan came to nothing: a line of code's, or what was seen in its picture with a sentence of the write-up beside it. */
const REASON_CHARS = 1_500;
/** The first answer goes back to the AI as its own words. The longest of 183 real ones was 2,900 characters. */
export const ANSWER_CHARS = 8_000;
/** The finding and what would prove it are a sentence each. */
const SAID_CHARS = 1_500;
/** What a picture lacked, an entry each. The longest of 295 real ones was 57 characters, and none had more than four. */
const LACKED = { most: 8, chars: 200 } as const;
/** One printed line, and every word on one picture. */
const PRINTED = { line: 600, lines: 4_000, chars: 12_000 } as const;
/**
 * A picture as the AI reads it whole: no side over 1,568 px and no more than 1,568 squares of 28 px. A larger one would be made
 * smaller on the way, and its small print lost. One under `least` holds no graph.
 */
export const PICTURE = { most: 4, letters: "ABCD", edge: 1_568, square: 28, squares: 1_568, bytes: 500_000, least: { w: 200, h: 100, bytes: 1_000 } } as const;

/** Any of the marks a block opens or closes with. The engine takes them out of what a person wrote (inert, lib/graphs/paper.ts). */
const MARK = /<\/?(?:write_up|small_tables|long_files|pictures)>/;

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
 * Emails, UK phone numbers and student numbers taken out: the folder import's own rules (lib/folder/tidy.ts), and four
 * more shapes that a write-up has. A bare run of digits stays, because it may be a result.
 */
export const tidied = (text: string): string =>
  tidyForSending(text, false)
    .replace(/(?<![\d.,])\(?0[1238]\d{1,3}\)?[ -]?\d{3,4}[ -]?\d{3,4}(?!\d|\.\d)/g, (m) => (/^\d{10,11}$/.test(m.replace(/\D/g, "")) ? "" : m))
    // The same from abroad: "+44 113 496 0000", "0044 20 7946 0958", "+44 (0)113 496 0000". A mobile written so has gone already.
    .replace(/(?:\+|(?<![\d.,])00)44[ -]?(?:\(0\)[ -]?)?\(?[1238]\d(?:[ -]?\(?\d\)?){7,8}(?!\d|\.\d)/g, "")
    .replace(/\b(id(?: ?(?:number|no\.?))?\s?[:#=]\s?)[a-z]{0,2}\d{6,10}\b/gi, "$1")
    .replace(/[\w.+-]{1,64} ?(?:\(at\)|\[at\]|\bat\b) ?[\w-]{1,60}(?:\.[\w-]{1,60}){0,3}\.(?:ac\.uk|edu)\b/gi, "");

/** Headings over a person's own details, and what a cell under one has to look like to be left out: "Mobile" may be a kind of screen. */
const PRIVATE: readonly [heading: RegExp, cell: RegExp][] = [
  [/\b(?:student|candidate|matriculation|registration|enrolment|exam|library|nhs|banner)\b.{0,12}\b(?:id|no|num|number|code)\b|^(?:urn|sid|candidate)\b/i, /^[a-z]{0,3}\d{4,10}[a-z]?$/i],
  [/\bid\b/i, /^[a-z]{0,3}\d{6,10}[a-z]?$/i],
  [/\b(?:phone|mobile|telephone|tel|whatsapp|contact)\b/i, /^\+?(?:[ ().-]*\d){9,14}$/],
  [/\be-?mail\b/i, /[@.]|\bat\b/i],
];
/** Where a person's own details stand in these rows, and under which heading. A heading holds for the cells under it, down to the next one. */
export function detailsIn(rows: readonly (readonly string[])[]): { row: number; column: number; under: string }[] {
  const over = new Map<number, { under: string; cell: RegExp }>();
  return rows.flatMap((cells, row) =>
    cells.flatMap((cell, column) => {
      const c = cell.trim(), heading = /^[^\d@]{2,40}$/.test(c) && PRIVATE.find(([h]) => h.test(c)), at = over.get(column);
      if (heading) over.set(column, { under: c, cell: heading[1] });
      return !heading && at?.cell.test(c) ? [{ row, column, under: at.under }] : [];
    }),
  );
}
/** The small tables without those cells. Each table is its name and then its rows, with tabs between cells (typed, lib/graphs/paper.ts). */
const withoutDetails = (tables: string): string =>
  tables
    .split("\n\n")
    .map((table) => {
      const [name = "", ...lines] = table.split("\n"), rows = lines.map((l) => l.split("\t"));
      for (const { row, column } of detailsIn(rows)) rows[row]![column] = "";
      return [name, ...rows.map((r) => r.join("\t"))].join("\n");
    })
    .join("\n\n");

/**
 * The cards of the long files without them (cardText, lib/graphs/card.ts): what such a column runs from and to, or which groups it
 * holds, its cell in the first row, and any fact code worked out of it.
 */
function cardsWithoutDetails(cards: string): string {
  let columns: string[] = [], over = new Map<string, RegExp>(), out = new Set<string>();
  return cards
    .split("\n")
    .flatMap((line) => {
      if (/^Table T\d+, /.test(line)) [columns, over, out] = [[], new Map(), new Set()];
      const [, name, type, rest] = /^ {2}"([^\n]{1,200}?)" (\w+)([^\n]*)$/.exec(line) ?? [];
      if (name !== undefined) {
        columns.push(name);
        const cell = PRIVATE.find(([h]) => h.test(name))?.[1];
        if (!cell) return [line];
        over.set(name, cell);
        const held = rest!.replace(/(?<=\d),(?=\d{3})/g, "").split(/, |: | to /).map((v) => v.replace(/ \(\d+\)$/, "").trim());
        if (!held.some((v) => cell.test(v))) return [line];
        out.add(name);
        return [`  "${name}" ${type}`];
      }
      const first = /^ {2}first row: (.*)$/.exec(line)?.[1];
      if (first !== undefined) return [`  first row: ${first.split(" | ").map((v, i) => (over.get(columns[i] ?? "")?.test(v.trim()) ? "" : v)).join(" | ")}`];
      const of = /^ {2}F\d+ .*\[T\d+: ([^\]]*)\]/.exec(line)?.[1];
      return of?.split("; ").some((c) => out.has(c)) ? [] : [line];
    })
    .join("\n");
}

/** The paper as it may be sent, or null when it isn't one, holds no number, or is too long to be one. */
export function fitPaper(paper: string, blocksIn: readonly string[] = ["write_up", "small_tables", "long_files", "pictures"]): string | null {
  const [words, small, long, pictures] = blocksOf(paper, blocksIn) ?? [];
  if (words === undefined) return null;
  if ((small?.length ?? 0) + (long?.length ?? 0) > FILES_CHARS) return null;
  const offers = pictures?.split("\n") ?? [];
  if (offers.length > PICTURES.most || (pictures?.length ?? 0) > PICTURES.chars || !offers.every((l) => PICTURES.line.test(l))) return null;
  const blocks = [["write_up", cut(words)], ["small_tables", small && withoutDetails(small)], ["long_files", long && cardsWithoutDetails(long)], ["pictures", pictures]] as const;
  // A table's name is its file's, so a number in it says nothing was measured. Its first line is left out of the question.
  const measured = [words, ...(small ?? "").split("\n\n").map((t) => t.split("\n").slice(1).join("\n")), long ?? ""].some((t) => /\d/.test(t));
  return measured ? tidied(blocks.flatMap(([name, body]) => (body === undefined ? [] : [`<${name}>\n${body}\n</${name}>`])).join("\n\n")) : null;
}

/** The start of a line that is far too long, before it is cleaned: cleaning a million characters takes a second. It ends at a whole word, so that half an address isn't left. */
const ahead = (t: string, most: number): string => (t.length > most * 4 ? t.slice(0, most * 4).replace(/\s\S{0,254}$/, "") : t);

/** Why the first plan came to nothing, as it goes back. A long one keeps its start. */
export const fitReason = (reason: string): string => tidied(ahead(reason, REASON_CHARS)).trim().slice(0, REASON_CHARS).trim();

/** A tag typed into a title or a finding can't close the block it is set in. */
const inert = (t: string): string => t.replace(/<\s*(\/?)\s*(finding|proof|printed_on_\w|write_up|sent_back|small_tables|long_files|pictures)\b/gi, "\u2039$1$2");
const said = (t: string, most: number): string => inert(tidied(ahead(t, most).replace(/\s+/g, " ")).replace(/ {2,}/g, " ").trim()).slice(0, most).trim();

/** The words on a picture as they may be sent. Past the most there is room for, the names and numbers on the drawing itself give way: the picture shows them. */
function fitWords({ title, over, on, under, behind }: Printed): Printed {
  let room = PRINTED.chars;
  const fit = (l: readonly string[]) =>
    l.slice(0, PRINTED.lines).flatMap((t) => {
      if (room <= 0) return [];
      const w = said(t, PRINTED.line);
      room -= w.length;
      return w && room > 0 ? [w] : [];
    });
  const [t, o, u, b] = [fit([title]), fit(over), fit(under), fit(behind)];
  return { title: t[0] ?? "", over: o, on: fit(on), under: u, behind: b };
}

const EYE_BLOCKS = ["write_up", "small_tables", "long_files"];
/** The words on some pictures and the paper beside them, as they may be sent, or null. The PNGs are looked at apart (pictureFits). */
function fitSeen({ pictures, paper }: TitleAsk): TitleAsk | null {
  const fits = fitPaper(paper, EYE_BLOCKS);
  if (!fits || !pictures.length || pictures.length > PICTURE.most || pictures.some((p, i) => p.letter !== PICTURE.letters[i])) return null;
  return { pictures: pictures.map(({ letter, words }) => ({ letter, words: fitWords(words) })), paper: fits };
}
/** What a look may be sent about the pictures, or null. */
export function fitEye({ finding, proof, lacked = [], ...seen }: EyeQuestion): EyeQuestion | null {
  const fits = finding.trim() ? fitSeen(seen) : null, held = lacked.slice(0, LACKED.most).map((l) => said(l, LACKED.chars)).filter(Boolean);
  return fits && { finding: said(finding, SAID_CHARS), proof: said(proof, SAID_CHARS), ...fits, ...(held.length > 0 && { lacked: held }) };
}
/** What may be sent about a title, or null: one picture under it, or two under titles that aren't the same. */
export function fitTitle(step: TitleStep, asked: TitleAsk): TitleAsk | null {
  const fits = asked.pictures.length === (step === "pick" ? 2 : 1) ? fitSeen(asked) : null, titles = fits?.pictures.map((p) => p.words.title) ?? [];
  return titles.every(Boolean) && new Set(titles).size === titles.length ? fits : null;
}

/** The write-up alone out of the paper of a look (fitEye): no table, no card, no block's marks. */
export const writeUpOf = (paper: string): string => blocksOf(paper, EYE_BLOCKS)?.[0] ?? "";

/** Whether a picture of this size reaches the AI whole. */
export const sizeFits = (w: number, h: number): boolean => w > 0 && h > 0 && Math.max(w, h) <= PICTURE.edge && Math.ceil(w / PICTURE.square) * Math.ceil(h / PICTURE.square) <= PICTURE.squares;

/** How wide and tall a PNG is, by its own first bytes, or null when it isn't one. `head` is at least its first 24 bytes. */
export function pngSize(head: Uint8Array): { w: number; h: number } | null {
  // The signature, then a first chunk of 13 bytes named IHDR.
  const opens = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52];
  if (head.length < 24 || opens.some((b, i) => head[i] !== b)) return null;
  const at = new DataView(head.buffer, head.byteOffset, head.byteLength);
  return { w: at.getUint32(16), h: at.getUint32(20) };
}

/** How a PNG ends: an empty last chunk named IEND. */
const PNG_ENDS = "\0\0\0\0IEND\u00aeB`\u0082";
/** Whether this is a real PNG that may be sent: plain base64, whole, small enough, and of a size the AI reads whole. */
export function pictureFits(png: string): boolean {
  if (png.length % 4 || png.length > Math.ceil(PICTURE.bytes / 3) * 4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(png)) return false;
  const size = pngSize(Uint8Array.from(atob(png.slice(0, 32)), (c) => c.charCodeAt(0)));
  const { least } = PICTURE;
  return !!size && sizeFits(size.w, size.h) && size.w >= least.w && size.h >= least.h && png.length * 0.75 >= least.bytes && atob(png.slice(-20)).endsWith(PNG_ENDS);
}
