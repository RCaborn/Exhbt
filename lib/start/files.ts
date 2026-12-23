import { DOC_ACCEPT, countWords } from "@/lib/doc-readers";
import { MIN_WORDS } from "@/lib/draft-limits";
import type { OfficeRead } from "@/lib/figures/office";
import type { PdfPages } from "@/lib/figures/pdf";
import { mayHoldFigure } from "@/lib/figures/rules";

/** One project is made from at most this many files (the draft route takes no more). */
export const FILES_MAX = 20;

const ext = (name: string) => (name.includes(".") ? name.toLowerCase().split(".").pop()! : "");
const PICTURES = new Set(["png", "jpg", "jpeg", "webp", "gif"]);
/** The kinds with words in them, from the picker's own list. A picture can't be read on the device, so a folder's are left out. */
const READABLE = new Set(DOC_ACCEPT.split(",").filter((a) => a.startsWith(".")).map((a) => a.slice(1)).filter((e) => !PICTURES.has(e)));

/** Which kind of file is kept first when there are too many. */
const FIRST = ["pdf", "docx", "pptx"];
const place = (name: string) => {
  const at = FIRST.indexOf(ext(name));
  return at < 0 ? FIRST.length : at;
};

const isTable = (name: string) => ["xlsx", "csv"].includes(ext(name));

export type Picked = { name: string; webkitRelativePath?: string };

/**
 * What is worth reading out of several files or a folder: hidden files, and kinds we can't read, are left out. PDFs come
 * first, then Word, then PowerPoint. A file chosen by itself is always taken, so its own row can say what is wrong with it.
 */
export function worthReading<F extends Picked>(files: F[]): { take: F[]; left: string[]; hidden: number } {
  if (files.length === 1) return { take: files, left: [], hidden: 0 };
  const isHidden = (f: F) => (f.webkitRelativePath || f.name).split("/").some((p) => p.startsWith(".") || p === "__MACOSX") || f.name.startsWith("~$");
  const shown = files.filter((f) => !isHidden(f));
  const take = shown.filter((f) => READABLE.has(ext(f.name)));
  return {
    take: take.map((f, i) => ({ f, i })).sort((a, b) => place(a.f.name) - place(b.f.name) || a.i - b.i).map((x) => x.f),
    left: shown.filter((f) => !take.includes(f)).map((f) => f.name),
    hidden: files.length - shown.length,
  };
}

/**
 * Which files are kept once they have been read. With more than one, a file of a few words (a README, a list) is left out,
 * though a spreadsheet stays, since its figures are the work.
 * With more than FILES_MAX, PDFs are kept first, then Word, then PowerPoint, then the rest, each by most words. The order
 * they were given in stays.
 */
export function keptFiles<F extends { id: string; name: string; words: number }>(files: F[]): { keep: F[]; thin: F[]; over: F[] } {
  const some = files.filter((f) => f.words >= MIN_WORDS || isTable(f.name));
  const pool = some.length ? some : files;
  const best = new Set([...pool].sort((a, b) => place(a.name) - place(b.name) || b.words - a.words).slice(0, FILES_MAX).map((f) => f.id));
  return { keep: pool.filter((f) => best.has(f.id)), thin: files.filter((f) => !pool.includes(f)), over: pool.filter((f) => !best.has(f.id)) };
}

const many = (n: number, what: string) => `${n.toLocaleString("en-GB")} ${what}${n === 1 ? "" : "s"}`;
const listed = (a: string[]) => (a.length > 1 ? `${a.slice(0, -1).join(", ")} and ${a[a.length - 1]}` : (a[0] ?? ""));

/** The plain line under the list that says what was left out, or null. Not an error: the folder worked. */
export function leftOutLine({ left, hidden, over, given }: { left: string[]; hidden: number; over: number; given: number }): string | null {
  if (over) return `That’s ${given} files. One project takes ${FILES_MAX}, so we kept ${FILES_MAX}, PDFs first. Remove any you’d rather leave out.`;
  const n = left.length + hidden;
  if (!n) return null;
  const named = left.slice(0, 3);
  const rest = left.length - named.length;
  return `Left out ${n}: ${listed([...named, ...(rest ? [`${rest} more`] : []), ...(hidden ? [many(hidden, "hidden file")] : [])])}. We read PDF, Word, PowerPoint and spreadsheets.`;
}

/** What was counted in a file, for its row and the piece on their page. `visuals`: pages with a graph or a picture, or pictures in a Word or PowerPoint file. */
export type Counts = { words: number; pages: number; visuals: number };
export const countsOf = (text: string, pdf: PdfPages | null, office: OfficeRead | null): Counts => ({
  words: countWords(text),
  pages: pdf?.pageCount ?? 0,
  visuals: pdf ? pdf.pages.filter((p) => mayHoldFigure(p.marks)).length : (office?.pictures.length ?? 0),
});

/** "14 pages, 6,240 words". */
export const countsLine = ({ pages, words }: Counts): string => [pages ? many(pages, "page") : "", many(words, "word")].filter(Boolean).join(", ");

/** A file's name for a row, its middle cut out when it is long, so its kind still shows. */
export const shortName = (name: string, max = 30): string => (name.length <= max ? name : `${name.slice(0, max - 12)}…${name.slice(-11)}`);

const NOUN: Record<string, string> = { pdf: "PDF", docx: "Word file", doc: "Word file", pptx: "PowerPoint", xlsx: "spreadsheet", csv: "spreadsheet" };

/** Why a file on the start can't be used. The readers' own sentences (lib/doc-readers.ts) end "or paste the text", and the start has nowhere to paste it. */
export function whyUnread(name: string, error: string): string {
  if (/password/i.test(error)) return "This PDF is locked with a password. Save a copy without one and add that.";
  if (/\bempty\b/i.test(error)) return "There is nothing in this file.";
  if (ext(name) === "pages") return "We can’t read a Pages file. In Pages, choose File, Export To, PDF, and add that.";
  if (/\.(heic|heif)$/i.test(name)) return "We can’t read this kind of photo. Save it as a PDF and add that.";
  const noun = NOUN[ext(name)];
  return noun ? `We couldn’t open this ${noun}. Export it again and add the new copy.` : "We can’t read this kind of file. Try a PDF, Word or PowerPoint.";
}
