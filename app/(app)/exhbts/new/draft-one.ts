import { numbersLeft } from "@/app/(app)/exhbts/[id]/actions";
import { isOfficeFile, isPdfFile, NotStored, releaseDrawn, storeFile } from "@/lib/draft-intake";
import { DRAFT_RUNS_SECONDS, type DraftAnswer, type DraftRefusal, type DraftRefused } from "@/lib/draft-wire";
import { MB } from "@/lib/draft-limits";
import type { Plan } from "@/lib/entitlements";
import { FORMAT_RULES, isFormat } from "@/lib/exhbt/formats";
import { askForPick, cutFigure, drawPages, officeCandidates, pdfCandidates, placeFigure, readOffice, withinCaps, type AskResult, type Candidate } from "./figure";

/**
 * One draft from start to finish (decision 0048), for a page that makes several: the words are sent, the project is made,
 * then its files are stored and its figure is placed. Nothing is stored before the project exists, so a draft that fails
 * leaves nothing behind. Browser only.
 *
 * An answer that never came is asked for again with the same `buildId`, about every 15 seconds, until a request the server
 * was cut off from has let go of the person's place (DRAFT_RUNS_SECONDS). The server then finds the project or writes it,
 * so it is never made twice. While another draft of theirs is being written this one waits in the same way.
 */

/** What an earlier try found out about the figure. Kept, so another try doesn't pay for another pick. */
export type FigureLook = { signals: Promise<Signals>; asked: Promise<AskResult> };
type Signals = { imageFiles: number; pdfPages: number; pdfPicturePages: number };

export interface DraftOneInput {
  /** Made when Draft is pressed, and sent again on every try. */
  buildId: string;
  texts: { name: string; text: string }[];
  /** The newest documents, PDFs and slides. Stored once the project exists. */
  uploads: File[];
  /** The write-up to look in for a figure, and its name as the AI may see it. */
  figureFrom: { file: File; name: string } | null;
  from: "folder";
  /** The largest file the plan keeps. */
  maxFileMb: number;
  /** What an earlier try's look gave back. */
  look?: FigureLook;
}
export type NotKept = { name: string; why: "too-big" | "no-room" | "failed" };
export type DraftOneResult =
  | { ok: true; id: string; title: string; steps: string[]; toCheck: number; notKept: NotKept[] }
  | { ok: false; why: DraftRefusal | "network"; message: string; upgradeTo?: Plan; look?: FigureLook };
export type DraftStep = "writing" | "waiting" | "reconnecting" | "files";

/** A request with no answer in this long is taken for lost. Longer than the AI's own two minutes and the saving after it. */
const NO_ANSWER_MS = 150_000;
const ASK_AGAIN_MS = 15_000;
/** Up to this much more, at random, so two tabs don't keep meeting. */
const ASK_AGAIN_SPREAD_MS = 3_000;
const GIVE_UP_MS = (DRAFT_RUNS_SECONDS + 20) * 1000;
/** How long, once the project is made, the page waits for the figure before going on without it. */
const FIGURE_WAIT_MS = 20_000;
const SIGNALS_WAIT_MS = 2_000;

export async function draftOne(input: DraftOneInput, on: (step: DraftStep) => void, signal: AbortSignal): Promise<DraftOneResult> {
  const look = lookAgain(input, signal);
  on("writing");
  const body = JSON.stringify({
    text: input.texts.map((t) => `File: ${t.name}\n${t.text}`).join("\n\n"),
    buildId: input.buildId,
    from: input.from,
    signals: look ? await soon(look.signals, SIGNALS_WAIT_MS, NO_SIGNALS) : NO_SIGNALS,
  });
  const said = await ask(body, on, signal);
  if (!("id" in said)) return { ok: false, ...said, look };
  on("files");
  const { stored, notKept } = await keep(input, said.id, signal);
  let { toCheck } = said;
  if (look && (await putFigure(look, said, input.figureFrom ? stored.get(input.figureFrom.file) : undefined, signal))) {
    // A figure's caption can bring numbers with it, and it can take a graph's away.
    toCheck = (await numbersLeft(said.id).catch(() => null)) ?? toCheck;
  }
  return { ok: true, id: said.id, title: said.title, steps: said.steps, toCheck, notKept };
}

/* ---- Asking for the draft */

type Refused = { why: DraftRefusal | "network"; message: string; upgradeTo?: Plan };

async function ask(body: string, on: (step: DraftStep) => void, signal: AbortSignal): Promise<DraftAnswer | Refused> {
  let began = Date.now();
  for (;;) {
    if (!navigator.onLine) {
      await whenOnline(signal);
      began = Date.now();
    }
    signal.throwIfAborted();
    const said = await once(body, signal);
    signal.throwIfAborted();
    if (said !== "lost" && "id" in said) return said;
    const running = said !== "lost" && said.why === "running";
    // "writing" is this same draft: an earlier try whose answer never came is still at work.
    if (said !== "lost" && !running && said.why !== "writing") return said;
    on(running ? "waiting" : "reconnecting");
    const next = ASK_AGAIN_MS + Math.random() * ASK_AGAIN_SPREAD_MS;
    if (navigator.onLine && Date.now() - began + next > GIVE_UP_MS) return running ? said : { why: "network", message: "" };
    await wait(next, signal);
  }
}

/** One request. "lost" when there was no answer, or one that isn't ours (a gateway's page). */
async function once(body: string, signal: AbortSignal): Promise<DraftAnswer | Refused | "lost"> {
  try {
    const res = await fetch("/api/exhbts/draft", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body,
      signal: AbortSignal.any ? AbortSignal.any([signal, AbortSignal.timeout(NO_ANSWER_MS)]) : signal,
    });
    const data = (await res.json()) as Partial<DraftAnswer & DraftRefused>;
    if (res.ok && data.id) return { title: "", steps: [], unverified: [], toCheck: 0, format: "", ...data, id: data.id };
    if (!data.why) return "lost";
    return { why: data.why, message: data.error ?? "", upgradeTo: (data.upgradeTo as Plan | null) ?? undefined };
  } catch {
    return "lost";
  }
}

function wait(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((done) => {
    const end = () => {
      clearTimeout(timer);
      signal.removeEventListener("abort", end);
      done();
    };
    const timer = setTimeout(end, ms);
    signal.addEventListener("abort", end);
  });
}

/** Straight away with a connection, and when it is back without one. */
export function whenOnline(signal: AbortSignal): Promise<void> {
  if (navigator.onLine || signal.aborted) return Promise.resolve();
  return new Promise((done) => {
    const end = () => {
      window.removeEventListener("online", end);
      signal.removeEventListener("abort", end);
      done();
    };
    window.addEventListener("online", end);
    signal.addEventListener("abort", end);
  });
}

/** What a promise gives, or something else when it takes too long or fails. */
function soon<T, U>(p: Promise<T>, ms: number, otherwise: U): Promise<T | U> {
  return Promise.race([p.catch(() => otherwise), new Promise<U>((r) => setTimeout(() => r(otherwise), ms))]);
}

/* ---- The files */

/** Stores the write-ups with their project, one at a time. A file that can't be kept is named, and its words were used. */
async function keep({ uploads, maxFileMb }: DraftOneInput, exhbtId: string, signal: AbortSignal) {
  const stored = new Map<File, string>();
  const notKept: NotKept[] = [];
  for (const file of uploads) {
    if (signal.aborted) break;
    if (file.size > maxFileMb * MB) {
      notKept.push({ name: file.name, why: "too-big" });
      continue;
    }
    try {
      stored.set(file, await storeFile(file, { exhbtId }));
    } catch (e) {
      notKept.push({ name: file.name, why: e instanceof NotStored && e.status === 413 ? "no-room" : "failed" });
    }
  }
  return { stored, notKept };
}

/* ---- The figure */

const NO_SIGNALS: Signals = { imageFiles: 0, pdfPages: 0, pdfPicturePages: 0 };

/** A look at the top write-up, or the one an earlier try took. A pick that failed is asked for once more. */
function lookAgain({ figureFrom, look }: DraftOneInput, signal: AbortSignal): FigureLook | undefined {
  if (!figureFrom) return undefined;
  if (!look) return lookIn(figureFrom, signal);
  return { signals: look.signals, asked: look.asked.then((a) => (a.status === "failed" ? lookIn(figureFrom, signal).asked : a)) };
}

/**
 * Small images of the write-up's pages that may hold a figure, or the pictures inside it, sent for picking beside the
 * draft. Page one of a PDF longer than three pages is left out: a cover holds names and student numbers and rarely a result.
 */
function lookIn({ file, name }: { file: File; name: string }, signal: AbortSignal): FigureLook {
  const pages = isPdfFile(file) ? drawPages(file) : Promise.resolve(null);
  const asked = (async (): Promise<AskResult> => {
    let all: Candidate[] = [];
    const drawn = await pages;
    if (drawn) all = pdfCandidates({ name, file, pages: drawn }).filter((c) => drawn.pageCount <= 3 || c.page !== 1);
    else if (isOfficeFile(file)) {
      const office = await readOffice(file);
      if (office) all = await officeCandidates({ name, file, read: office.read }, 1);
    }
    const candidates = withinCaps(all);
    return candidates.length && !signal.aborted ? askForPick(candidates, signal) : { status: "none", http: 0 };
  })().catch((e): AskResult => ({ status: "failed", http: null, error: String(e) }));
  // The drawn pages' addresses are for showing them, which this page never does.
  void asked.then(() => releaseDrawn(pages));
  const signals = pages.then((p) => (p ? { imageFiles: 0, pdfPages: Math.min(5000, p.pageCount), pdfPicturePages: Math.min(5000, p.pages.filter((x) => x.marks.pictures > 0).length) } : NO_SIGNALS));
  return { signals, asked };
}

/** The picked figure cut out, stored with the project and placed where its layout wants it. True when one went on. */
async function putFigure(look: FigureLook, made: DraftAnswer, sourceFileId: string | undefined, signal: AbortSignal): Promise<boolean> {
  if (!isFormat(made.format) || FORMAT_RULES[made.format].fromWork === "none") return false;
  const asked = await soon(look.asked, FIGURE_WAIT_MS, null);
  if (!asked || signal.aborted) return false;
  const cut = await cutFigure(asked, { exhbtId: made.id, sourceFileId }, signal);
  return cut.status === "ready" && placeFigure(made.id, cut.figure);
}
