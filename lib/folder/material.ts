import { cleanCvText } from "@/lib/cv-quality";
import { countWords, decodeText, odtXmlToText, parseCsv, rtfToText, scrapeBinaryDoc, slideXmlToText, wordXmlToText } from "@/lib/doc-readers";
import { MB } from "@/lib/draft-limits";
import { filesBudget, keepStartAndEnd, sharesOf } from "@/lib/material";
import { MAX_CODE_LINES } from "./limits";
import { extOf, kindOf } from "./names";
import { Unreadable, bytesOf, joined, notebookCells, pageText, partText, textHead, unescapeXml, unpack, withPdf, zipIndex, type ZipEntry } from "./read";
import { dataLine, printsRows, tidyForSending, tidyName, type Table } from "./tidy";

/**
 * Reads the files on a project's "Sends" line whole, once Draft is pressed and its turn has come, and gives back the words
 * that may be sent (spec 6.2 and 6.3). Runs in the worker, so what is taken out never reaches the page.
 */

export interface Material {
  /** One for each file asked for, in the same order. */
  texts: { name: string; text: string }[];
  /** Words outside the data. */
  words: number;
  /** Files that wouldn't open. When this names any, nothing is sent. */
  unread: string[];
}
/** Who has the budget first. A report is never cut to make room for code. */
const ORDER = ["write-up", "notebook", "data", "code"] as const;
export interface Whole {
  name: string;
  part: (typeof ORDER)[number];
  text: string;
}

/** The most unpacked from one Word or PowerPoint file, all its parts together: far more than any report, and little to a zip bomb. */
const MAX_XML = 40 * MB;
const MAX_SLIDES = 500;
/** Lines and letters kept of one printed result: the numbers that matter are printed short. */
const OUTPUT = { lines: 12, chars: 800 };
/** Rows of a sheet looked at for its headings. The rest are counted. */
const HEAD_ROWS = 20;
/** Letters of one text file that are tidied. A log can be a hundred megabytes, and its two ends are still far more than a draft has room for. */
const MAX_TIDIED = 4_000_000;

const noPictures = (s: string) => s.replace(/!\[[^\]]*\]\((?:data:|attachment:)[^)]*\)/g, "").replace(/data:[\w/+.-]+;base64,[A-Za-z0-9+/=]+/g, "");

/* ------------------------------------------------------------------ write-ups */

const inOrder = (entries: ZipEntry[], re: RegExp) =>
  entries
    .map((entry) => ({ entry, n: Number(re.exec(entry.name)?.[1] ?? NaN) }))
    .filter((x) => !Number.isNaN(x.n))
    .sort((a, b) => a.n - b.n);

/** Reads parts of one file, with one limit on what they come to. */
function unpacker(f: File) {
  let left = MAX_XML;
  return async (entry: ZipEntry | undefined) => {
    const xml = entry && left > 0 ? await partText(f, entry, left) : "";
    left -= xml.length;
    return xml;
  };
}

/**
 * Word keeps a text box twice, the second time for older versions: this takes the second out. It looks for the end tag
 * once and stops when there is none, so a damaged file with half a million start tags is read as fast as any other.
 */
function withoutCopies(xml: string): string {
  const [start, end] = ["<mc:Fallback>", "</mc:Fallback>"];
  let out = "";
  let at = 0;
  for (;;) {
    const from = xml.indexOf(start, at);
    const to = from < 0 ? -1 : xml.indexOf(end, from);
    if (to < 0) return out + xml.slice(at);
    out += xml.slice(at, from);
    at = to + end.length;
  }
}

const WHOLE: Record<string, (file: File) => Promise<string>> = {
  async docx(f) {
    const entries = await zipIndex(f);
    const part = unpacker(f);
    const out: string[] = [];
    // The body, then its notes. Not the headers: they hold a name and a page number, over and over.
    for (const re of [/^word\/document\d*\.xml$/, /^word\/footnotes\.xml$/, /^word\/endnotes\.xml$/]) {
      const entry = entries.find((e) => re.test(e.name));
      if (entry) out.push(wordXmlToText(withoutCopies(await part(entry))));
    }
    return out.join("\n");
  },
  async pptx(f) {
    const entries = await zipIndex(f);
    const part = unpacker(f);
    const notes = new Map(inOrder(entries, /^ppt\/notesSlides\/notesSlide(\d+)\.xml$/).map((x) => [x.n, x.entry]));
    const out: string[] = [];
    for (const { entry, n } of inOrder(entries, /^ppt\/slides\/slide(\d+)\.xml$/).slice(0, MAX_SLIDES)) {
      const body = slideXmlToText(await part(entry));
      const said = slideXmlToText(await part(notes.get(n)));
      if (body || said) out.push(`Slide ${n}\n${body}${said ? `\nNotes: ${said}` : ""}`);
    }
    return out.join("\n\n");
  },
  async odt(f) {
    const xml = await unpacker(f)((await zipIndex(f)).find((e) => e.name === "content.xml"));
    return odtXmlToText(xml.slice(Math.max(0, xml.indexOf("<office:body"))));
  },
  pdf: (f) =>
    withPdf(f, async (pdf) => {
      const out: string[] = [];
      for (let p = 1; p <= pdf.numPages; p++) {
        const page = await pdf.getPage(p);
        out.push(await pageText(page));
        page.cleanup();
      }
      const text = out.join("\n\n");
      if (!text.trim()) throw new Unreadable("scan");
      return text;
    }),
  rtf: async (f) => rtfToText(decodeText(await bytesOf(f))),
  doc: async (f) => scrapeBinaryDoc(await bytesOf(f, 0, 20 * MB)),
};
WHOLE.odp = WHOLE.odt!;

/* ------------------------------------------------------------------ notebooks and code */

/** Notes, code and short printed results, in order. Pictures, HTML, crash reports and rows of the data are left out. */
async function notebookText(file: File): Promise<string> {
  const out: string[] = [];
  for (const c of await notebookCells(file)) {
    const source = noPictures(joined(c.source ?? c.input)).trim();
    if (source) out.push(c.cell_type === "code" ? `Code:\n${source}` : source);
    if (c.cell_type !== "code") continue;
    for (const o of c.outputs ?? []) {
      if (/error|pyerr/.test(o.output_type ?? "") || o.name === "stderr") continue;
      const said = joined(o.text ?? o.data?.["text/plain"]).replace(/\u001b\[[0-9;]*m/g, "").trim();
      // "<Figure size 640x480>" and the like say nothing.
      if (!said || /^[<[]?<[^\n]*>\]?$/.test(said) || printsRows(source, said)) continue;
      out.push(`Output:\n${said.split("\n").slice(0, OUTPUT.lines).join("\n").slice(0, OUTPUT.chars)}`);
    }
  }
  return out.join("\n\n");
}

const lineBreaks = (s: string) => s.replace(/\r\n?/g, "\n").replace(/\u0000/g, "");
/** Code with its indentation kept. */
export const codeLines = (raw: string) => lineBreaks(raw).split("\n").slice(0, MAX_CODE_LINES).join("\n").trimEnd();

/* ------------------------------------------------------------------ data: its first rows, and a count of the rest */

/** A CSV a slice at a time, so a very long one is counted without ever being held. */
export async function csvTable(file: Blob): Promise<Table> {
  const SLICE = MB;
  const start = await bytesOf(file, 0, Math.min(file.size, SLICE));
  const encoding = start[0] === 0xff && start[1] === 0xfe ? "utf-16le" : start[0] === 0xfe && start[1] === 0xff ? "utf-16be" : isUtf8(start) ? "utf-8" : "windows-1252";
  const decoder = new TextDecoder(encoding);
  let head = "";
  let rows = 0;
  let more = 0;
  let quoted = false;
  let closed = false;
  let atStart = true;
  let full = false;
  const endRow = () => {
    if (full && rows < HEAD_ROWS) rows++;
    else if (full) more++;
    full = false;
  };
  for (let from = 0; from < file.size; from += SLICE) {
    const bytes = from ? await bytesOf(file, from, from + SLICE) : start;
    const text = decoder.decode(bytes, { stream: true });
    let headEnd = rows < HEAD_ROWS ? text.length : 0;
    for (let i = 0; i < text.length; i++) {
      const c = text.charCodeAt(i);
      const wasClosed = closed;
      closed = false;
      if (c === 34) {
        if (quoted) {
          quoted = false;
          closed = true;
        } else if (atStart || wasClosed) quoted = true;
        else full = true;
        atStart = false;
      } else if (quoted) full ||= c > 32;
      else if (c === 10 || c === 13) {
        const before = rows;
        endRow();
        if (before < HEAD_ROWS && rows === HEAD_ROWS) headEnd = i;
        atStart = true;
      } else if (c === 44 || c === 59 || c === 9) atStart = true;
      else {
        full ||= c > 32;
        atStart = false;
      }
    }
    head += text.slice(0, headEnd);
  }
  if (rows < HEAD_ROWS) endRow();
  else if (full) more++;
  return { rows: parseCsv(head), more };
}
/** The slice may end inside a letter, so the last three bytes are let go. */
function isUtf8(b: Uint8Array): boolean {
  try {
    new TextDecoder("utf-8", { fatal: true }).decode(b, { stream: true });
    return true;
  } catch {
    return false;
  }
}

async function* textOf(file: Blob, entry: ZipEntry): AsyncGenerator<string, void> {
  const decoder = new TextDecoder("utf-8");
  for await (const chunk of unpack(file, entry)) yield decoder.decode(chunk, { stream: true });
}
/** What stands between one closing tag and the next, as a part unpacks. */
async function* pieces(file: Blob, entry: ZipEntry, close: string): AsyncGenerator<string, void> {
  let rest = "";
  for await (const text of textOf(file, entry)) {
    // A closing tag cut in two by the end of a chunk is found on the next one.
    let from = Math.max(0, rest.length - close.length);
    rest += text;
    let done = 0;
    for (let at = rest.indexOf(close, from); at >= 0; at = rest.indexOf(close, from)) {
      yield rest.slice(done, at);
      done = from = at + close.length;
    }
    rest = rest.slice(done);
    if (rest.length > MAX_XML) return;
  }
}

/** The first sheet of an Excel file: its first rows, and how many come after them. Read as it unpacks and never held whole. */
export async function xlsxTable(file: Blob): Promise<Table> {
  const entries = await zipIndex(file);
  const find = (name: string) => entries.find((e) => e.name === name);
  const small = async (name: string) => (find(name) ? partText(file, find(name)!, MB) : "");
  // The first sheet in the workbook's order, found through its relationship id.
  const rid = /<sheet\b[^>]*\br:id="([^"]+)"/.exec(await small("xl/workbook.xml"))?.[1];
  const rel = rid && [...(await small("xl/_rels/workbook.xml.rels")).matchAll(/<Relationship\b[^>]*>/g)].find((m) => m[0].includes(`Id="${rid}"`));
  const target = rel ? /Target="([^"]+)"/.exec(rel[0])?.[1] : undefined;
  const sheet = (target && find(target.startsWith("/") ? target.slice(1) : `xl/${target}`)) || find("xl/worksheets/sheet1.xml");
  if (!sheet) throw new Unreadable("closed");
  const head: (string | number)[][] = [];
  let more = 0;
  for await (const row of pieces(file, sheet, "</row>")) {
    if (head.length >= HEAD_ROWS) {
      if (/<v>[^<]|<t[ >]/.test(row)) more++;
      continue;
    }
    const cells: (string | number)[] = [];
    for (const [, attrs = "", body = ""] of row.slice(row.lastIndexOf("<row")).matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const v = /<v>([^<]*)<\/v>/.exec(body)?.[1];
      if (/\bt="s"/.test(attrs) && v) cells.push(Number(v));
      else cells.push(v !== undefined ? unescapeXml(v) : runsOf(body));
    }
    if (cells.some((c) => typeof c === "number" || c.trim())) head.push(cells);
  }
  // Words are kept apart from the cells, in a list. Only the ones these rows use are looked up.
  const wanted = new Set(head.flat().filter((c): c is number => typeof c === "number"));
  const last = Math.max(-1, ...wanted);
  const said = new Map<number, string>();
  const strings = find("xl/sharedStrings.xml");
  let n = 0;
  if (strings && last >= 0) {
    for await (const si of pieces(file, strings, "</si>")) {
      if (wanted.has(n)) said.set(n, runsOf(si.slice(si.lastIndexOf("<si"))));
      if (++n > last) break;
    }
  }
  return { rows: head.map((r) => r.map((c) => (typeof c === "number" ? (said.get(c) ?? "") : c))), more };
}
const runsOf = (xml: string) => unescapeXml([...xml.matchAll(/<t(?:\s[^>]*)?>([^<]*)<\/t>/g)].map((m) => m[1]).join(""));

/* ------------------------------------------------------------------ one file, then all of a project's */

/** One file read whole and tidied. Throws Unreadable. */
export async function readWhole(path: string, file: File): Promise<Whole> {
  const name = tidyName(file.name);
  const kind = kindOf(path);
  const ext = extOf(path);
  if (kind === "data") return { name, part: "data", text: tidyForSending(dataLine(await (ext === "xlsx" ? xlsxTable(file) : csvTable(file))), false) };
  if (ext === "ipynb") return { name, part: "notebook", text: tidyForSending(await notebookText(file), true) };
  if (kind === "code") return { name, part: "code", text: codeLines(tidyForSending(lineBreaks(textHead(await bytesOf(file, 0, 2 * MB))), true)) };
  if (WHOLE[ext]) return { name, part: "write-up", text: cleanCvText(tidyForSending(await WHOLE[ext](file), false), Infinity) };
  // Plain text, Markdown, LaTeX and R notebooks.
  return { name, part: kind === "notebook" ? "notebook" : "write-up", text: tidyForSending(keepStartAndEnd(noPictures(lineBreaks(decodeText(await bytesOf(file)))), MAX_TIDIED), true).replace(/\n{3,}/g, "\n\n").trim() };
}

/** The words of a project's files inside a draft's budget, each group having what the ones before it left. One text for each file, in the order given. */
export function fitted(read: Whole[]): Omit<Material, "unread"> {
  let budget = filesBudget(read.map((r) => r.name));
  const texts = read.map((r) => ({ name: r.name, text: "" }));
  let words = 0;
  for (const part of ORDER) {
    const group = read.flatMap((r, i) => (r.part === part ? [{ text: r.text, i }] : []));
    const shares = sharesOf(
      group.map((r) => r.text.length),
      budget,
    );
    group.forEach((r, k) => {
      const text = keepStartAndEnd(r.text, shares[k]!);
      budget -= text.length;
      texts[r.i]!.text = text;
      if (part !== "data") words += countWords(text);
    });
  }
  return { texts, words };
}
