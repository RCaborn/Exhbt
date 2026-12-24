import { decodeText, odtXmlToText, rtfToText, scrapeBinaryDoc } from "@/lib/doc-readers";
import { MB } from "@/lib/draft-limits";
import { MAX_OPENED_BYTES } from "./limits";
import { cannotRead, kindOf, nameParts, type NameParts } from "./names";
import { asideByName } from "./tidy";
import type { FileKind, FileState } from "./types";

/**
 * Reads a little of each file, on the person's device, so the sort can tell whose it is and what it goes with (spec 5.4).
 * Runs in the worker (lib/folder/worker.ts). Word, PowerPoint and Excel files are zips: only the parts named here are read,
 * a slice at a time, with a limit on what comes out, so a hostile file costs nothing. lib/folder/material.ts reads files whole.
 */

/** A file with the number it goes by everywhere else, and where it was inside the folder. */
export interface Handed {
  id: number;
  path: string;
  file: File;
}

export type Aside = "personal" | "people" | "confidential" | "closed" | "picture";

/** What is known of one file once it has been looked at. Plain data, so it can be handed from one worker to the next. */
export interface Facts extends NameParts {
  id: number;
  path: string;
  size: number;
  modified: number;
  kind: FileKind;
  state: FileState;
  aside: Aside | null;
  opened: boolean;
  author: string;
  editor: string;
  /** The program a PDF was made with. */
  maker: string;
  title: string;
  /** The first 8,000 characters. */
  text: string;
  /** A PDF's first page, line breaks kept. */
  page1: string;
  /** Headers, footers and a slide master: where "Confidential" usually is. */
  edges: string;
  /** Characters in it, or a guess from its pages. */
  length: number;
  pages: number;
  wide: boolean;
}

/** Why a file has no words for us. */
export class Unreadable extends Error {
  constructor(readonly state: Exclude<FileState, "ready">) {
    super(state);
  }
}

/** Characters of a file kept in memory for sorting. */
const KEEP = 8000;
/** A notebook is read whole or not at all. */
const MAX_NOTEBOOK = 60 * MB;
/** Longest wait for one file. One kept in OneDrive or iCloud is fetched when it is read, and may never come. */
const WAIT_MS = 60_000;

export const utf8 = (b: Uint8Array) => new TextDecoder("utf-8").decode(b);

/** A slice of a file. When the browser can't hand it over, the file isn't on this device (or has gone). */
export async function bytesOf(file: Blob, from = 0, to = file.size): Promise<Uint8Array<ArrayBuffer>> {
  try {
    return new Uint8Array(await file.slice(from, to).arrayBuffer());
  } catch {
    throw new Unreadable("away");
  }
}

/** The start of a text file in whatever encoding it was saved in. The cut may fall inside a letter, so one odd character is let go. */
export function textHead(b: Uint8Array): string {
  const s = utf8(b);
  return (b[0] === 0xff && b[1] === 0xfe) || (b[0] === 0xfe && b[1] === 0xff) || (s.match(/\uFFFD/g) ?? []).length > 2 ? decodeText(b) : s.replace(/^\uFEFF/, "");
}

export async function inTime<T>(work: Promise<T>, ms = WAIT_MS): Promise<T> {
  let timer: ReturnType<typeof setInterval> | undefined;
  // Counted in steps, so a phone that slept through the wait doesn't wake to a file given up on.
  let steps = 0;
  const late = new Promise<never>((_, no) => (timer = setInterval(() => ++steps >= 20 && no(new Unreadable("slow")), ms / 20)));
  try {
    return await Promise.race([work, late]);
  } finally {
    clearInterval(timer);
    work.catch(() => {});
  }
}

/* ------------------------------------------------------------------ zips: Word, PowerPoint, Excel, OpenDocument */

export interface ZipEntry {
  name: string;
  deflated: boolean;
  packed: number;
  at: number;
}

/** What is in a zip, from the index at its end. */
export async function zipIndex(file: Blob): Promise<ZipEntry[]> {
  const tail = await bytesOf(file, Math.max(0, file.size - 66_000));
  let e = tail.length - 22;
  while (e >= 0 && !(tail[e] === 0x50 && tail[e + 1] === 0x4b && tail[e + 2] === 5 && tail[e + 3] === 6)) e--;
  if (e < 0) {
    // Office wraps a file with a password in its older format, whose first bytes are these.
    const [a, b] = await bytesOf(file, 0, 4);
    throw new Unreadable(a === 0xd0 && b === 0xcf ? "locked" : "closed");
  }
  const t = new DataView(tail.buffer);
  const from = t.getUint32(e + 16, true);
  const dir = await bytesOf(file, from, from + Math.min(t.getUint32(e + 12, true), 2 * MB));
  const v = new DataView(dir.buffer);
  const out: ZipEntry[] = [];
  for (let i = 0; i + 46 <= dir.length && v.getUint32(i, true) === 0x02014b50; ) {
    const nameLen = v.getUint16(i + 28, true);
    out.push({ name: utf8(dir.subarray(i + 46, i + 46 + nameLen)), deflated: v.getUint16(i + 10, true) === 8, packed: v.getUint32(i + 20, true), at: v.getUint32(i + 42, true) });
    i += 46 + nameLen + v.getUint16(i + 30, true) + v.getUint16(i + 32, true);
  }
  return out;
}

/** One part of a zip as it unpacks, at most `packedMax` packed bytes of it. */
export async function* unpack(file: Blob, entry: ZipEntry, packedMax = Infinity): AsyncGenerator<Uint8Array, void> {
  const head = await bytesOf(file, entry.at, entry.at + 30);
  if (head.length < 30) return;
  const h = new DataView(head.buffer);
  const start = entry.at + 30 + h.getUint16(26, true) + h.getUint16(28, true);
  const raw = await bytesOf(file, start, start + Math.min(entry.packed, packedMax));
  if (!entry.deflated) return yield raw;
  const reader = new Blob([raw]).stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader();
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return;
      yield value;
    }
  } catch {
    // A slice that stops part-way through the entry ends in an error. What came out before it is good.
  } finally {
    await reader.cancel().catch(() => {});
  }
}

/** One part as text, stopping at `max` bytes whatever the zip claims, so a zip bomb costs nothing. */
export async function partText(file: Blob, entry: ZipEntry, max: number): Promise<string> {
  const decoder = new TextDecoder("utf-8");
  let out = "";
  let n = 0;
  for await (const chunk of unpack(file, entry, max)) {
    out += decoder.decode(chunk.subarray(0, max - n), { stream: true });
    n += chunk.length;
    if (n >= max) break;
  }
  return out;
}

/** The most parts looked at in one file: its body and its properties, then its headers and footers. */
const MAX_PARTS = 24;
const isEdge = (name: string) => /\/(header|footer|slideMaster)\d*\.xml$/.test(name);
async function parts(file: Blob, want: RegExp, max = 300_000): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  const wanted = (await zipIndex(file)).filter((e) => want.test(e.name)).sort((a, b) => Number(isEdge(a.name)) - Number(isEdge(b.name)));
  for (const entry of wanted.slice(0, MAX_PARTS)) out[entry.name] = await partText(file, entry, max);
  return out;
}

export const unescapeXml = (s: string) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");
const tag = (xml: string | undefined, name: string) => unescapeXml(new RegExp(`<${name}[^>]*>([^<]*)</${name}>`).exec(xml ?? "")?.[1] ?? "").trim();
const runs = (xml: string, t: string) => unescapeXml([...xml.matchAll(new RegExp(`<${t}(?: [^>]*)?>([^<]*)</${t}>`, "g"))].map((m) => m[1]).join(""));
const edgesOf = (p: Record<string, string>, t: string) =>
  Object.entries(p)
    .filter(([k]) => isEdge(k))
    .flatMap(([, x]) => x.split(/<\/[wa]:p>/).map((q) => runs(q, t).trim()))
    .filter(Boolean)
    .join("\n");
const props = (p: Record<string, string>) => ({ author: tag(p["docProps/core.xml"], "dc:creator"), editor: tag(p["docProps/core.xml"], "cp:lastModifiedBy") });

const DULL_TITLE = /^(untitled|document ?\d*|powerpoint presentation|presentation ?\d*|microsoft word.*|slide 1|title|introduction|abstract|contents|table of contents|coursework|cover ?sheet|report|essay|dissertation|notes?|draft)$/i;
function asTitle(s: string | undefined): string {
  const t = (s ?? "").replace(/\s+/g, " ").replace(/[*_`#]/g, "").trim();
  return t.length >= 6 && t.length <= 140 && !DULL_TITLE.test(t) ? t : "";
}

/* ------------------------------------------------------------------ PDFs */

type Pdf = Awaited<ReturnType<(typeof import("unpdf"))["getDocumentProxy"]>>;
export type PdfPage = Awaited<ReturnType<Pdf["getPage"]>>;

/** A PDF that says "ok". When this one won't open either, the browser is too old for the reader and the file isn't at fault. */
const TINY =
  "%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 99 99]/Resources<</Font<</F<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>>>>>/Contents 4 0 R>>endobj\n4 0 obj<</Length 25>>stream\nBT /F 9 Tf (ok) Tj ET    \nendstream endobj\ntrailer<</Root 1 0 R>>\n%%EOF";
let pdfsOpen: Promise<boolean> | null = null;

// A second try, because the reader is fetched when the first PDF is met and a phone's connection drops.
const loadPdfReader = () => import("unpdf").catch(() => new Promise((r) => setTimeout(r, 1000)).then(() => import("unpdf")));

async function withPages<T>(bytes: Uint8Array, look: (pdf: Pdf) => Promise<T>): Promise<T> {
  const { getDocumentProxy } = await loadPdfReader();
  const pdf = await getDocumentProxy(bytes, { verbosity: 0 });
  try {
    return await look(pdf);
  } finally {
    await pdf.loadingTask.destroy().catch(() => {});
  }
}

export async function withPdf<T>(file: Blob, look: (pdf: Pdf) => Promise<T>): Promise<T> {
  const bytes = await bytesOf(file);
  try {
    return await withPages(bytes, look);
  } catch (e) {
    if (e instanceof Unreadable) throw e;
    if ((e as Error)?.name === "PasswordException") throw new Unreadable("locked");
    pdfsOpen ??= withPages(new TextEncoder().encode(TINY), async (pdf) => (await pageText(await pdf.getPage(1))).trim() === "ok").catch(() => false);
    throw new Unreadable((await pdfsOpen) ? "closed" : "no-pdf");
  }
}

/** A page's words with its line breaks kept: a confidentiality mark is looked for line by line. */
export async function pageText(page: PdfPage): Promise<string> {
  const { items } = await page.getTextContent();
  return items.map((it) => ("str" in it ? it.str + (it.hasEOL ? "\n" : "") : "")).join("");
}

/** A PDF whose fonts have no map to letters gives symbols, or letters that make no words. */
const ORDINARY = new Set("the of and to in is a for de la le et les des der die und das el que en los di il da het een".split(" "));
export function garbled(text: string): boolean {
  const seen = text.replace(/\s/g, "");
  if (seen.length < 200) return false;
  if ((seen.match(/[\uFFFD\uE000-\uF8FF\u0001-\u001F]/g) ?? []).length > seen.length * 0.05) return true;
  const words = text.toLowerCase().match(/[a-z]{1,}/g) ?? [];
  const latin = words.reduce((n, w) => n + w.length, 0);
  return words.length >= 120 && latin > seen.length * 0.7 && !words.some((w) => ORDINARY.has(w));
}

async function pdfFacts(file: Blob): Promise<Seen> {
  return withPdf(file, async (pdf) => {
    const info = ((await pdf.getMetadata().catch(() => null))?.info ?? {}) as Record<string, unknown>;
    const first = await pdf.getPage(1);
    const box = first.getViewport({ scale: 1 });
    const lines: { size: number; text: string; end: boolean }[] = [];
    let text = "";
    let page1 = "";
    for (let p = 1; p <= Math.min(3, pdf.numPages); p++) {
      const { items } = await (p === 1 ? first : await pdf.getPage(p)).getTextContent();
      for (const it of items) {
        if (!("str" in it)) continue;
        if (p === 1 && it.str.trim()) {
          const size = Math.hypot(it.transform[2], it.transform[3]);
          const line = lines.at(-1);
          if (line && Math.abs(line.size - size) < 0.6) {
            line.text += (line.end ? " " : "") + it.str;
            line.end = it.hasEOL;
          } else lines.push({ size, text: it.str, end: it.hasEOL });
        }
        text += it.str + (it.hasEOL ? "\n" : "");
      }
      text += "\n";
      if (p === 1) page1 = text;
    }
    // A cover can be a picture. When three pages have no words, the middle and the last are asked before it is called a scan.
    let words = text;
    for (const p of new Set([Math.ceil(pdf.numPages / 2), pdf.numPages])) if (p > 3 && words.trim().length < 20) words += await pageText(await pdf.getPage(p));
    const scan = words.replace(/\s/g, "").length < 20 || garbled(words);
    // The title is the biggest writing on page one, if it is a few words long.
    const big = lines.filter((l) => l.text.trim().length >= 8).sort((a, b) => b.size - a.size)[0];
    const said = String(info.Title ?? "").trim();
    return {
      pages: pdf.numPages,
      wide: box.width > box.height * 1.15,
      author: String(info.Author ?? ""),
      maker: `${info.Creator ?? ""} ${info.Producer ?? ""}`,
      title: big?.text.trim() || (/\.\w{2,4}$|^microsoft|^powerpoint|^untitled/i.test(said) ? "" : said),
      text: scan ? "" : text,
      page1: scan ? "" : page1,
      // Its name and who made it still say whose it is, so it can sit in a pile. It is never sent.
      ...(scan ? { state: "scan" as const } : {}),
    };
  });
}

/* ------------------------------------------------------------------ a little of each kind */

type Seen = Partial<Pick<Facts, "author" | "editor" | "maker" | "title" | "text" | "page1" | "edges" | "pages" | "wide" | "state">>;

export type NotebookCell = { cell_type?: string; source?: unknown; input?: unknown; outputs?: { output_type?: string; name?: string; text?: unknown; data?: Record<string, unknown> }[] };
export const joined = (s: unknown) => (Array.isArray(s) ? s.join("") : String(s ?? ""));
/** A notebook's cells, old format or new. */
export async function notebookCells(file: Blob): Promise<NotebookCell[]> {
  if (file.size > MAX_NOTEBOOK) throw new Unreadable("too-big");
  const raw = utf8(await bytesOf(file));
  try {
    const nb = JSON.parse(raw) as { cells?: NotebookCell[]; worksheets?: { cells?: NotebookCell[] }[] };
    const cells = nb.cells ?? nb.worksheets?.flatMap((w) => w.cells ?? []); // worksheets: notebooks from before 2015
    if (Array.isArray(cells)) return cells.filter((c) => c && typeof c === "object");
  } catch {
    // Not a notebook, whatever its name says.
  }
  throw new Unreadable("closed");
}

/** Minified, or marked as generated: a program wrote it. */
export const madeByProgram = (raw: string) => (raw.length > 1000 && raw.length / raw.split(/\r\n?|\n/).length > 200) || /@generated|DO NOT EDIT/i.test(raw.slice(0, 600));

async function plainFacts(file: Blob, code = false): Promise<Seen> {
  const text = textHead(await bytesOf(file, 0, 20_000));
  if (code && madeByProgram(text)) throw new Unreadable("made");
  return { title: /^# (.+)$/m.exec(text)?.[1] ?? /\\title\{([^}]+)\}/.exec(text)?.[1], text };
}

const LOOK: Record<string, (file: Blob) => Promise<Seen>> = {
  async docx(f) {
    const p = await parts(f, /^(docProps\/core\.xml|word\/(document|header|footer)\d*\.xml)$/);
    // Word on the web can call the body document2.xml.
    const body = Object.keys(p).find((k) => /^word\/document\d*\.xml$/.test(k)) ?? "";
    const paras = (p[body] ?? "")
      .split("</w:p>")
      .map((x) => ({ head: /<w:pStyle w:val="(Title|Heading1)"/.test(x), text: runs(x, "w:t").trim() }))
      .filter((x) => x.text);
    return { ...props(p), title: asTitle(paras.find((x) => x.head)?.text) || tag(p["docProps/core.xml"], "dc:title"), edges: edgesOf(p, "w:t"), text: paras.map((x) => x.text).join("\n") };
  },
  async pptx(f) {
    const p = await parts(f, /^(docProps\/core\.xml|ppt\/slides\/slide[1-6]\.xml|ppt\/slideMasters\/slideMaster1\.xml)$/);
    const slides = [1, 2, 3, 4, 5, 6].map((i) => p[`ppt/slides/slide${i}.xml`] ?? "").filter(Boolean);
    const lines = (xml: string) => xml.split("</a:p>").map((x) => runs(x, "a:t").trim()).filter(Boolean);
    const first = (slides[0] ?? "").split("</p:sp>").find((x) => /type="(ctrT|t)itle"/.test(x));
    return { ...props(p), title: first ? lines(first).join(" ") : "", edges: edgesOf(p, "a:t"), text: slides.flatMap(lines).join("\n") };
  },
  async xlsx(f) {
    const p = await parts(f, /^(docProps\/core\.xml|xl\/sharedStrings\.xml|xl\/worksheets\/sheet1\.xml)$/, 60_000);
    const cells = `${p["xl/sharedStrings.xml"] ?? ""}${p["xl/worksheets/sheet1.xml"] ?? ""}`.matchAll(/<t(?: [^>]*)?>([^<]*)<\/t>/g);
    return { ...props(p), text: [...cells].map((m) => unescapeXml(m[1]!)).join(" ") };
  },
  async odt(f) {
    const p = await parts(f, /^(meta|content)\.xml$/);
    const xml = p["content.xml"] ?? "";
    const head = /<text:h\b[^>]*>([\s\S]*?)<\/text:h>/.exec(xml)?.[1] ?? "";
    return { author: tag(p["meta.xml"], "meta:initial-creator"), editor: tag(p["meta.xml"], "dc:creator"), title: asTitle(head.replace(/<[^>]*>/g, "")) || tag(p["meta.xml"], "dc:title"), text: odtXmlToText(xml.slice(Math.max(0, xml.indexOf("<office:body")))) };
  },
  async ipynb(f) {
    const cells = await notebookCells(f);
    const src = (c: NotebookCell) => joined(c.source ?? c.input);
    const said = (c: NotebookCell) => (c.outputs ?? []).map((o) => joined(o.text ?? o.data?.["text/plain"])).join("\n").slice(0, 400);
    const notes = cells.filter((c) => c.cell_type === "markdown").map(src).join("\n");
    return { title: /^#{1,2} (.+)$/m.exec(notes)?.[1], text: cells.map((c) => src(c) + (c.cell_type === "code" ? `\n${said(c)}` : "")).join("\n\n") };
  },
  pdf: pdfFacts,
  rtf: async (f) => ({ text: rtfToText(textHead(await bytesOf(f, 0, 300_000))) }),
  doc: async (f) => ({ text: scrapeBinaryDoc(await bytesOf(f, 0, 300_000)) }),
};
LOOK.odp = LOOK.odt!;

/** Looks at one file. Never throws: one that won't open says why, and loses only itself. */
export async function factsOf({ id, path, file }: Handed, study: ReadonlySet<string>, skip: ReadonlySet<number>): Promise<Facts> {
  const f = blank({ id, path, file }, study);
  if (f.aside || f.state !== "ready" || skip.has(id) || f.kind === "image") return f;
  try {
    const look = LOOK[f.ext] ?? ((x: Blob) => plainFacts(x, f.kind === "code"));
    const seen = await inTime(look(file));
    const text = seen.text ?? "";
    Object.assign(f, seen, { title: asTitle(seen.title), text: text.slice(0, KEEP), length: Math.max(text.length, (seen.pages ?? 0) * 2000), opened: true });
  } catch (e) {
    f.state = e instanceof Unreadable ? e.state : "closed";
    f.aside = "closed";
  }
  return f;
}

/** What is known before a file is opened, and all that is ever known of one that isn't. */
export function blank({ id, path, file }: Handed, study: ReadonlySet<string>): Facts {
  const n = nameParts(path);
  const kind = kindOf(path);
  const state: FileState = cannotRead(path) ? "closed" : file.size === 0 ? "empty" : file.size > MAX_OPENED_BYTES && kind !== "image" ? "too-big" : "ready";
  const loose = kind === "image" && !path.includes("/") && /^(img|dsc|dscf|pxl|whatsapp image|screenshot|screen shot|photo|image) ?\d*/.test(n.name);
  const aside: Aside | null = asideByName({ path, name: n.name, kind }, study) || (kind === "closed" || state === "empty" ? "closed" : loose ? "picture" : null);
  return { ...n, id, path, size: file.size, modified: file.lastModified || 0, kind, state, aside, opened: false, author: "", editor: "", maker: "", title: "", text: "", page1: "", edges: "", length: 0, pages: 0, wide: false };
}
