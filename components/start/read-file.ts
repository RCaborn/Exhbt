import { decodeText, detectKind, DocError, DocNeedsServer, extractTextInBrowser } from "@/lib/doc-readers";
import { numbersOnPage, PAGES_MAX, type NumberPage, type Run } from "@/lib/start/numbers";

/*
 * Reading one file on the device: its words, and where the numbers sit on its first pages. It uses no window and no page,
 * so it runs in a worker (./read.worker.ts) and typing is never held up. Where a browser has no worker to give, the page
 * runs it itself (./files.ts).
 */

export type FileWords =
  | { status: "ready"; text: string; pages: number; numbers: NumberPage[] }
  | { status: "consent"; needs: "scan" | "image" }
  | { status: "error"; error: string };

/** The reader's sentence for a file with hardly any words in it. */
const FEW = /much text/i;
const isPdf = (f: File) => f.type === "application/pdf" || /\.pdf$/i.test(f.name);

/** `tell` is told how many pages there are and which is being read. */
export async function readWords(file: File, tell: (pages: number, at: number) => void = () => {}): Promise<FileWords> {
  let pages = 0;
  let numbers: NumberPage[] = [];
  if (isPdf(file)) {
    try {
      [pages, numbers] = await numbersIn(file, tell);
    } catch (e) {
      // One that won't open at all is broken, or isn't the PDF its name says. The reader below has the words for a locked one.
      if (e instanceof WontOpen) return { status: "error", error: "We couldn't open that file." };
    }
  }
  try {
    return { status: "ready", text: await extractTextInBrowser(file, { maxChars: Number.POSITIVE_INFINITY }), pages, numbers };
  } catch (e) {
    if (e instanceof DocNeedsServer) return { status: "consent", needs: e.kind };
    // The reader turns away a note of a few words. Here it is read, and its words are counted like any other file's.
    if (e instanceof DocError && FEW.test(e.message)) {
      const bytes = new Uint8Array(await file.arrayBuffer());
      if (detectKind(bytes, file.name, file.type) === "text") return { status: "ready", text: decodeText(bytes).trim(), pages, numbers };
    }
    return { status: "error", error: e instanceof DocError ? e.message : "We couldn't read that file." };
  }
}

class WontOpen extends Error {}
type Item = { str: string; width: number; transform: number[] };

/** The numbers on a PDF's first pages. */
async function numbersIn(file: File, tell: (pages: number, at: number) => void): Promise<[number, NumberPage[]]> {
  const { getDocumentProxy } = await import("unpdf");
  const pdf = await getDocumentProxy(new Uint8Array(await file.arrayBuffer())).catch((e: Error) => {
    throw /password/i.test(`${e.name} ${e.message}`) ? e : new WontOpen();
  });
  try {
    const out: NumberPage[] = [];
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
      page.cleanup();
      await new Promise((r) => setTimeout(r));
    }
    return [pdf.numPages, out];
  } finally {
    await pdf.loadingTask.destroy().catch(() => undefined);
  }
}
