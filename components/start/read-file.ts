import { decodeText, detectKind, DocError, DocNeedsServer, extractTextInBrowser } from "@/lib/doc-readers";
import { FIGURE } from "@/lib/figures/rules";
import { numbersOnPage, PAGES_MAX, type NumberPage, type Run } from "@/lib/start/numbers";

/*
 * Reading one file on the device: its words, and where the numbers sit on its first pages. It uses no window and no page,
 * so it runs in a worker (./read.worker.ts) and typing is never held up. Where a browser has no worker to give, the page
 * runs it itself (./files.ts).
 */

/** A PDF's first page as a picture, when it could be drawn here. Its height for a width of 1. */
type Face = { picture: Blob; ratio: number };
export type FileWords =
  | { status: "ready"; text: string; pages: number; numbers: NumberPage[]; face: Face | null }
  | { status: "consent"; needs: "scan" | "image" }
  | { status: "error"; error: string; /** The reader itself never loaded, which says nothing about the file. */ unloaded?: true; /** Reading it never ended. */ stuck?: true };

/** The reader's sentence for a file with hardly any words in it. */
const FEW = /much text/i;
const isPdf = (f: File) => f.type === "application/pdf" || /\.pdf$/i.test(f.name);

/** `tell` is told how many pages there are and which is being read. */
export async function readWords(file: File, tell: (pages: number, at: number) => void = () => {}): Promise<FileWords> {
  let pages = 0;
  let numbers: NumberPage[] = [];
  let face: Face | null = null;
  if (isPdf(file)) {
    try {
      // Without its reader every PDF would be taken for a scan, so that is loaded first and tried again.
      await pdfReader();
    } catch {
      return { status: "error", error: "The reader didn’t load.", unloaded: true };
    }
    try {
      [pages, numbers, face] = await numbersIn(file, tell);
    } catch (e) {
      // One that won't open at all is broken, or isn't the PDF its name says. The reader below has the words for a locked one.
      if (e instanceof WontOpen) return { status: "error", error: "We couldn’t open that file." };
    }
  }
  try {
    return { status: "ready", text: await extractTextInBrowser(file, { maxChars: Number.POSITIVE_INFINITY }), pages, numbers, face };
  } catch (e) {
    if (e instanceof DocNeedsServer) return { status: "consent", needs: e.kind };
    // The reader turns away a note of a few words. Here it is read, and its words are counted like any other file's.
    if (e instanceof DocError && FEW.test(e.message)) {
      const bytes = new Uint8Array(await file.arrayBuffer());
      if (detectKind(bytes, file.name, file.type) === "text") return { status: "ready", text: decodeText(bytes).trim(), pages, numbers, face };
    }
    return { status: "error", error: e instanceof DocError ? e.message : "We couldn’t read that file." };
  }
}

class WontOpen extends Error {}
/** Both of the reader's scripts, asked for again after a second and after three when the connection drops. */
async function pdfReader(): Promise<void> {
  for (const later of [1_000, 3_000, 0]) {
    try {
      const { getResolvedPDFJS } = await import("unpdf");
      await getResolvedPDFJS();
      return;
    } catch (e) {
      if (!later) throw e;
      await new Promise((r) => setTimeout(r, later));
    }
  }
}
/*
 * In the worker the first page is drawn as well, so the page never loads the PDF reader for it. That takes a canvas with no
 * page behind it and letters drawn as shapes, since a worker has no fonts of its own. Older Safaris have no such canvas,
 * and there the page draws it (./files.ts).
 */
const canDraw = () => typeof document === "undefined" && typeof OffscreenCanvas !== "undefined";
class Canvases {
  create(width: number, height: number) {
    const canvas = new OffscreenCanvas(width, height);
    return { canvas, context: canvas.getContext("2d") };
  }
  reset(c: { canvas: OffscreenCanvas }, width: number, height: number) {
    c.canvas.width = width;
    c.canvas.height = height;
  }
  destroy(c: { canvas: OffscreenCanvas }) {
    c.canvas.width = c.canvas.height = 0;
  }
}
/** The reader's filters are made of parts of a page, so here there are none. */
class Filters {
  addFilter = () => "none";
  addHCMFilter = () => "none";
  addAlphaFilter = () => "none";
  addLuminosityFilter = () => "none";
  addHighlightHCMFilter = () => "none";
  destroy() {}
}
async function faceOf(page: PDFPage): Promise<Face> {
  const base = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({ scale: FIGURE.thumbEdge / Math.max(base.width, base.height) });
  const canvas = new OffscreenCanvas(Math.max(1, Math.round(viewport.width)), Math.max(1, Math.round(viewport.height)));
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvas, canvasContext: ctx, viewport } as unknown as Parameters<PDFPage["render"]>[0]).promise;
  return { picture: await canvas.convertToBlob({ type: "image/jpeg", quality: FIGURE.thumbQuality }), ratio: canvas.height / canvas.width };
}

type PDFPage = Awaited<ReturnType<Awaited<ReturnType<typeof import("unpdf").getDocumentProxy>>["getPage"]>>;
type Item = { str: string; width: number; transform: number[] };

/** The numbers on a PDF's first pages, and the first page itself. */
async function numbersIn(file: File, tell: (pages: number, at: number) => void): Promise<[number, NumberPage[], Face | null]> {
  const { getDocumentProxy } = await import("unpdf");
  const pdf = await getDocumentProxy(new Uint8Array(await file.arrayBuffer()), canDraw() ? { disableFontFace: true, CanvasFactory: Canvases, FilterFactory: Filters } : {}).catch((e: Error) => {
    throw /password/i.test(`${e.name} ${e.message}`) ? e : new WontOpen();
  });
  try {
    const out: NumberPage[] = [];
    let face: Face | null = null;
    for (let i = 1; i <= Math.min(pdf.numPages, PAGES_MAX); i++) {
      tell(pdf.numPages, i);
      const page = await pdf.getPage(i);
      const view = page.getViewport({ scale: 1 });
      const { items } = await page.getTextContent();
      const runs: Run[] = [];
      for (const it of items as unknown as Item[]) {
        if (!it.str || !it.transform) continue;
        const [a = 0, b = 0, , , e = 0, f = 0] = it.transform;
        // Words on their side, as along a graph's axis, are left where they are.
        if (Math.abs(b) > Math.abs(a) * 0.1) continue;
        const [x, base] = view.convertToViewportPoint(e, f) as [number, number];
        runs.push({ t: it.str, x, base, w: it.width, size: Math.hypot(a, b) });
      }
      out.push(numbersOnPage(runs, view.width, view.height));
      if (i === 1 && canDraw()) face = await faceOf(page).catch(() => null);
      page.cleanup();
      await new Promise((r) => setTimeout(r));
    }
    return [pdf.numPages, out, face];
  } finally {
    await pdf.loadingTask.destroy().catch(() => undefined);
  }
}
