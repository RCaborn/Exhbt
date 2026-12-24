import { useSyncExternalStore } from "react";
import type { IntakeItem, Held } from "@/lib/draft-intake";
import { countsLine, keptFiles, leftOutLine, whyUnread, worthReading } from "@/lib/start/files";
import { dropKept, getKept, putKept } from "@/lib/start/keep-files";
import type { NumberPage } from "@/lib/start/numbers";
import { curly, leadOf } from "@/lib/start/build-words";
import type { StartWork } from "@/lib/start-types";
import { usable, type StartFile } from "@/lib/start/state";
import { countWords } from "@/lib/doc-readers";
import { MB } from "@/lib/draft-limits";
import { FILE_NAME_MAX, storedType } from "@/lib/file-types";
import type { FileWords } from "./read-file";
import type { Stage } from "./stage";

/*
 * Their files while this page is open (decision 0045): the files themselves, what was read of them, and the pictures of
 * their pages. The state keeps only names and counts, and the browser keeps the files (lib/start/keep-files.ts), so
 * everything here can be made again after a refresh. One desk for each start, so the sheet, the page behind it and the
 * build all work from the same files. Nothing here is sent.
 */

/** One page of a file, as a picture and where its numbers are. */
export type Leaf = { url: string; ratio: number; page: NumberPage | null };
type Paper = {
  file: File | null;
  text: string;
  needs?: "scan" | "image";
  truncated?: boolean;
  /** How many pages it has, once it has opened, and the one being read. */
  pages: number;
  at: number;
  numbers: NumberPage[];
  /** Its first page. */
  face: Leaf | null;
};
const blank = (file: File | null): Paper => ({ file, text: "", pages: 0, at: 0, numbers: [], face: null });

/** The sample's own file, on the site beside its pictures. Fetched only when somebody asks for it. */
export const SAMPLE = { id: "sample", name: "Power-forecast-report.pdf", url: "/start/Power-forecast-report.pdf" };
/** Dropped or chosen at once, no more than this many are opened. */
const OPEN_MAX = 120;
/** How long a reader may say nothing. The reader itself has to arrive first, over whatever connection there is. */
const QUIET_MS = 45_000;

/** What a file says of itself when this browser has lost it. */
export const LOST_FILE = "This browser no longer has this file. Remove it and add it again.";

/** The same file, by a name short enough to be stored. Its kind stays on the end. */
function named(file: File): File {
  if (file.name.length <= FILE_NAME_MAX) return file;
  const kind = /\.[^.]{1,8}$/.exec(file.name)?.[0] ?? "";
  return new File([file], file.name.slice(0, FILE_NAME_MAX - kind.length) + kind, { type: file.type, lastModified: file.lastModified });
}

const mb = (bytes: number) => Math.ceil(bytes / MB).toLocaleString("en-GB");
const idle = () => new Promise<void>((r) => ("requestIdleCallback" in window ? requestIdleCallback(() => r(), { timeout: 2_000 }) : setTimeout(r, 300)));
const isPdf = (name: string) => /\.pdf$/i.test(name);
const isPicture = (name: string) => /\.(png|jpe?g|webp|gif)$/i.test(name);

export type Desk = ReturnType<typeof createDesk>;

function createDesk(stage: Stage) {
  const papers = new Map<string, Paper>();
  const heard = new Set<() => void>();
  let version = 0;
  const tell = () => {
    version++;
    for (const f of [...heard]) f();
  };
  const paper = (id: string) => papers.get(id) ?? null;
  const patch = (id: string, p: Partial<Paper>) => {
    papers.set(id, { ...(papers.get(id) ?? blank(null)), ...p });
    tell();
  };
  const has = (id: string) => stage.get().files.some((f) => f.id === id);

  // ---- reading ----

  let worker: Worker | null | undefined;
  /** The worker has said it started. One that never does is this browser's fault, not a file's. */
  let started = false;
  let asked = 0;
  let rest = 0;
  /**
   * Reads a file in the worker, or here when this browser has none to give or it can't start. A file that stops a worker
   * that had started would stop the page as well, so that one is given up on, and the next file gets a new worker.
   */
  async function read(file: File, tell: (pages: number, at: number) => void): Promise<FileWords> {
    const here = async () => (await import("./read-file")).readWords(file, tell);
    clearTimeout(rest);
    if (worker === undefined) {
      try {
        started = false;
        worker = new Worker(new URL("./read.worker.ts", import.meta.url), { type: "module" });
      } catch {
        worker = null;
      }
    }
    const w = worker;
    if (!w) return here();
    const id = ++asked;
    const answer = await new Promise<FileWords | null>((resolve) => {
      const heardIt = ({ data }: MessageEvent<{ id?: number; up?: true; pages?: number; at?: number; read?: FileWords }>) => {
        if (data.up) started = true;
        if (data.id !== id) return;
        clearTimeout(quiet);
        quiet = setTimeout(broke, QUIET_MS);
        if (data.pages) tell(data.pages, data.at ?? 0);
        if (data.read) end(data.read);
      };
      const broke = () => end(null);
      let quiet = setTimeout(broke, QUIET_MS);
      const end = (r: FileWords | null) => {
        clearTimeout(quiet);
        w.removeEventListener("message", heardIt);
        w.removeEventListener("error", broke);
        resolve(r);
      };
      w.addEventListener("message", heardIt);
      w.addEventListener("error", broke);
      w.postMessage({ id, file });
    });
    if (!answer) {
      w.terminate();
      worker = started ? undefined : null;
      return started ? { status: "error", error: "It took too long.", stuck: true } : here();
    }
    // The readers take memory, so they go once nothing has been read for a while.
    rest = window.setTimeout(() => {
      worker?.terminate();
      worker = undefined;
    }, 20_000);
    return answer;
  }

  /** The first page, for the wall, the tile and the list. Kept, so a refresh shows it at once. */
  async function drawFace(id: string): Promise<void> {
    const p = paper(id);
    if (!p?.file || p.face) return;
    const got = await firstLeaf(p.file, p).catch(() => null);
    if (!got || !papers.has(id)) return;
    patch(id, { face: got.leaf });
    if (id !== SAMPLE.id) void putKept("thumbs", id, got.picture);
  }

  async function firstLeaf(file: File, p: Paper): Promise<{ leaf: Leaf; picture: Blob } | null> {
    if (isPdf(file.name)) {
      const { pdfPages } = await import("@/lib/figures/pdf");
      const page = (await pdfPages(new Uint8Array(await file.arrayBuffer()), { maxPages: 1 })).pages[0];
      return page ? { leaf: { url: page.url, ratio: page.height / page.width, page: p.numbers[0] ?? null }, picture: page.jpeg } : null;
    }
    if (isPicture(file.name)) {
      const leaf = await faceOf(file);
      return leaf && { leaf, picture: file };
    }
    const { drawnPage } = await import("./paper");
    await document.fonts?.ready;
    const d = await drawnPage(file.name, p.text, 0);
    return d && { leaf: { url: URL.createObjectURL(d.picture), ratio: d.page.ratio, page: d.page }, picture: d.picture };
  }

  /** Reads one file and says what came of it. */
  async function readOne(id: string, file: File): Promise<void> {
    const got = await read(file, (pages, at) => patch(id, { pages, at }));
    if (!has(id)) return;
    if (got.status === "consent") {
      patch(id, { needs: got.needs });
      stage.store.dispatch({ do: "file-scan", id });
      return;
    }
    if (got.status === "error") {
      stage.store.dispatch({ do: "file-bad", id, why: got.stuck ? "We couldn’t read this file. Save a new copy as a PDF and add that." : got.unloaded ? "Our file reader didn’t load. Check your connection, then remove this file and add it again." : /much text/i.test(got.error) ? "We found hardly any words in this file." : curly(whyUnread(file.name, got.error)) });
      return;
    }
    const words = countWords(got.text);
    if (!words) {
      stage.store.dispatch({ do: "file-bad", id, why: "There are no words in this file." });
      return;
    }
    patch(id, { text: got.text, pages: got.pages, numbers: got.numbers, ...faced(got) });
    void putKept("texts", id, got.text);
    if (got.face) void putKept("thumbs", id, got.face.picture);
    // The page is drawn before the row says it is read, so the piece falls onto their page whole.
    if (leadOf({ files: stage.get().files.map((f) => (f.id === id ? { ...f, status: "ready" as const } : f)) })?.id === id) await drawFace(id);
    if (has(id)) stage.dispatch({ do: "file-read", id, counts: { words, pages: got.pages, visuals: 0 } }, document.querySelector(`[data-file="${id}"]`));
  }

  // ---- adding and removing ----

  /** Tried once more before the browser is taken at its word: leaving the page cuts short what it was asked. */
  async function keepAgain(those: { id: string; file: File }[]): Promise<void> {
    await new Promise((r) => setTimeout(r, 2_000));
    const kept = await Promise.all(those.filter(({ id }) => has(id)).map(({ id, file }) => putKept("files", id, file)));
    if (kept.includes(false)) stage.look({ holds: false });
  }

  /** Files or a folder, chosen or dropped. They are read one at a time, PDFs first, so the one that leads hangs first. */
  async function add(files: File[]): Promise<void> {
    if (!files.length) return;
    dropSample();
    const { take, left, hidden } = worthReading(files);
    if (!take.length) {
      stage.look({ problem: { field: "files", say: "We found no files we can read in there. Try a PDF, Word or PowerPoint." } });
      return;
    }
    stage.look({ problem: null });
    const { perFileBytes, plan } = stage.get().who;
    const list = take.slice(0, OPEN_MAX).map((file) => ({ id: crypto.randomUUID(), file: named(file) }));
    const good: typeof list = [];
    for (const { id, file } of list) {
      papers.set(id, blank(file));
      stage.store.dispatch({ do: "file", id, name: file.name, bytes: file.size });
      if (file.size > perFileBytes) stage.store.dispatch({ do: "file-bad", id, why: `${mb(file.size)} MB. ${plan} takes files up to ${mb(perFileBytes)} MB. Try a smaller export.` });
      // Said here, before they have been asked for anything else, and not after they have signed up.
      else if (!storedType(file.name, file.type)) stage.store.dispatch({ do: "file-bad", id, why: whyUnread(file.name, "") });
      else good.push({ id, file });
    }
    tell();
    // Written before anything is read, so a refresh half way through loses nothing.
    const kept = await Promise.all(good.map(({ id, file }) => putKept("files", id, file)));
    if (kept.includes(false)) void keepAgain(good.filter((_, i) => !kept[i]));
    for (const { id, file } of good) if (has(id)) await readOne(id, file);

    // A few words aren't a piece of work beside others, and one project takes so many files.
    const now = stage.get();
    const read = now.files.filter((f) => f.status === "ready");
    const { thin, over } = now.files.length > 1 ? keptFiles(read.map((f) => ({ id: f.id, name: f.name, words: f.counts.words }))) : { thin: [], over: [] };
    if (thin.length || over.length) remove([...thin, ...over].map((f) => f.id), false);
    const line = leftOutLine({ left: [...thin.map((f) => `${f.name} (${f.words} ${f.words === 1 ? "word" : "words"})`), ...left], hidden, over: over.length, given: read.length });
    if (line || files.length > 1) stage.store.dispatch({ do: "left", line });
    await hangLead();
    say(good.map((g) => g.id));
    if (good.some(({ id, file }) => has(id) && isPdf(file.name))) void idle().then(warm);
    // The other files in view get their first page too, once there is nothing better to do.
    for (const { id } of good.slice(0, 4)) {
      await idle();
      if (has(id) && paper(id)?.text) await drawFace(id);
    }
  }

  /** The page needs the PDF reader as well, to draw what the build marks. It takes a phone half a second to start, so that is done while they look at their file and not while the page moves. */
  const warm = () => import("unpdf").then((r) => r.getResolvedPDFJS()).catch(() => undefined);

  /** What a screen reader is told once they are in. The page's own words stay as they are. */
  function say(ids: string[]) {
    const s = stage.get();
    const mine = s.files.filter((f) => ids.includes(f.id));
    const read = mine.filter((f) => f.status === "ready");
    if (!read.length) {
      const bad = mine.find((f) => f.status === "bad");
      const scan = mine.find((f) => f.status === "scan");
      if (bad) stage.say(`${bad.name}. ${curly(bad.why)}`);
      else if (scan) stage.say(`${scan.name}. This is a scan, so your device can’t read it.`);
      return;
    }
    if (read.length > 1) return stage.say(`${read.length} files read. They’re on your page as one project.`);
    const f = read[0]!;
    stage.say(`${f.name} read: ${countsLine(f.counts)}.${leadOf(s)?.id === f.id ? " It’s on your page." : ""}`);
  }

  /** They said we may read a scan or a photo once they have signed up. */
  function agree(id: string) {
    stage.dispatch({ do: "file-agreed", id }, document.querySelector(`[data-file="${id}"]`));
    void hangLead();
  }

  function remove(ids: string[], said = true) {
    const names = stage.get().files.filter((f) => ids.includes(f.id)).map((f) => f.name);
    stage.store.dispatch({ do: "file-off", ids });
    for (const id of ids) {
      const url = papers.get(id)?.face?.url;
      papers.delete(id);
      // After the page has let go of it.
      if (url) setTimeout(() => URL.revokeObjectURL(url), 1_000);
      void dropKept(id);
    }
    tell();
    if (said && names.length) stage.say(`${names[0]} removed.`);
    void hangLead();
  }

  /** The page that hangs is the leading file's. When another takes the lead its first page is drawn. */
  async function hangLead() {
    const lead = leadOf(stage.get());
    if (!lead || papers.get(lead.id)?.face) return;
    await load(lead);
    await drawFace(lead.id);
  }

  /** The file and its words, back from the browser after a refresh. False when the browser no longer has it. */
  async function load(f: StartFile): Promise<boolean> {
    const p = paper(f.id);
    if (p?.file) return true;
    const [file, text, thumb] = await Promise.all([getKept("files", f.id), getKept("texts", f.id), getKept("thumbs", f.id)]);
    if (!has(f.id)) return false;
    if (paper(f.id)?.file) return true;
    const face = thumb && !paper(f.id)?.face ? await faceOf(thumb) : (paper(f.id)?.face ?? null);
    patch(f.id, { file, text: text ?? "", pages: f.counts.pages, face });
    return !!file;
  }

  /** Files this page hasn't seen yet, after a load or from another tab: their pictures, and any that was still being read when the page went. */
  const woken = new Set<string>();
  async function wake() {
    const { files, step } = stage.get();
    if (step === "done") return;
    const fresh = files.filter((f) => !papers.has(f.id) && !woken.has(f.id));
    for (const f of fresh) woken.add(f.id);
    const lead = leadOf(stage.get());
    if (lead && fresh.includes(lead)) await load(lead).then(() => hangLead());
    for (const f of fresh) {
      if (f.status !== "reading") {
        if (f.id !== lead?.id) await load(f);
        continue;
      }
      const file = await getKept("files", f.id);
      if (!has(f.id)) continue;
      if (!file) {
        stage.store.dispatch({ do: "file-bad", id: f.id, why: LOST_FILE });
        continue;
      }
      papers.set(f.id, blank(file));
      await readOne(f.id, file);
    }
  }

  // ---- the sample ----

  let sample: "off" | "reading" | "on" = "off";
  /** The sample hangs on the page to show what a file does. It is never theirs, so it isn't in the answers and nothing is built from it. */
  async function trySample(): Promise<boolean> {
    if (sample !== "off") return true;
    sample = "reading";
    tell();
    try {
      const res = await fetch(SAMPLE.url);
      if (!res.ok) throw new Error(String(res.status));
      const file = new File([await res.blob()], SAMPLE.name, { type: "application/pdf" });
      papers.set(SAMPLE.id, blank(file));
      const got = await read(file, () => {});
      if (sample !== "reading" || got.status !== "ready") throw new Error("not read");
      patch(SAMPLE.id, { text: got.text, pages: got.pages, numbers: got.numbers, ...faced(got) });
      await drawFace(SAMPLE.id);
      sample = "on";
      tell();
      stage.say(`Sample read: ${countsLine(sampleCounts())}. It’s on your page.`);
      return true;
    } catch {
      dropSample();
      return false;
    }
  }
  const sampleCounts = () => ({ words: countWords(paper(SAMPLE.id)?.text ?? ""), pages: paper(SAMPLE.id)?.pages ?? 0, visuals: 0 });
  function dropSample() {
    if (sample === "off") return;
    sample = "off";
    papers.delete(SAMPLE.id);
    tell();
  }

  // ---- for the build ----

  let held: Held | null = null;
  /**
   * The files as the draft and the figure pick take them (lib/draft-intake.ts). `gone`: files this browser no longer has.
   * Their pages are drawn once, here, for the pick and for the numbers marked on them.
   */
  async function intake(): Promise<{ items: IntakeItem[]; held: Held; gone: string[] }> {
    const { drawFor, emptyHeld } = await import("@/lib/draft-intake");
    held ??= emptyHeld();
    const items: IntakeItem[] = [];
    const gone: string[] = [];
    for (const f of usable(stage.get())) {
      const there = await load(f);
      const p = paper(f.id);
      if (!p || (!there && !p.text)) {
        gone.push(f.id);
        continue;
      }
      const file = p.file ?? new File([], f.name);
      items.push({ key: f.id, file, status: f.status === "agreed" ? "consent" : "ready", text: p.text, needs: p.needs, truncated: p.truncated, upload: f.fileId ? "done" : "none", ...(f.fileId ? { fileId: f.fileId } : {}) });
      // A picture they agreed to send to be read is looked at for the graph as well, as the words they said yes to say.
      if (p.needs === "image" && /\.(png|jpe?g)$/i.test(f.name)) held.agreed.add(f.id);
      if (p.file && !held.pages.has(f.id) && !held.office.has(f.id)) drawFor(held, f.id, p.file);
    }
    return { items, held, gone };
  }

  /** Page `i` (from 0) of a file with its numbers, for going through it while the draft is written. Null past the end. */
  async function leaf(id: string, i: number): Promise<Leaf | null> {
    const p = paper(id);
    if (!p?.file) return null;
    if (!isPdf(p.file.name)) {
      const { drawnPage } = await import("./paper");
      if (!i && p.face?.page) return p.face;
      const d = p.text ? await drawnPage(p.file.name, p.text, i) : null;
      const made = d && { url: URL.createObjectURL(d.picture), ratio: d.page.ratio, page: d.page };
      if (made && !i) patch(id, { face: made });
      return made;
    }
    // After a refresh the numbers are found again.
    if (!p.numbers.length) {
      const got = await read(p.file, () => {});
      if (got.status === "ready") patch(id, { numbers: got.numbers });
    }
    const page = paper(id)?.numbers[i] ?? null;
    if (!page) return null;
    if (!i && p.face) return { ...p.face, page };
    // The numbers are gone through as soon as the build opens, which can be before the draft has asked for the pages.
    if (!held?.pages.has(id)) await intake();
    const drawn = await held?.pages.get(id);
    const t = drawn?.pages[i];
    return t ? { url: t.url, ratio: t.height / t.width, page } : null;
  }

  // ---- the build's own marks, which every part of the page goes by ----

  /** `landed`: which kind of figure hangs in the large frame, once it does. */
  let marks = { landed: null as "chart" | "image" | "flow" | null, work: null as StartWork | null, cut: null as Cut | null, used: null as string | null };
  const mark = (p: Partial<typeof marks>) => {
    marks = { ...marks, ...p };
    tell();
  };
  /** Moves the page is in the middle of. The build ends when they have. */
  const acts = new Set<Promise<void>>();

  let up = false;
  return {
    /** The first screen has been drawn, so what hangs from now on falls into its frame. Before that it is simply there. */
    up: () => up && !stage.still(),
    opened: () => void (up = true),
    subscribe(f: () => void) {
      heard.add(f);
      return () => void heard.delete(f);
    },
    version: () => version,
    paper, patch, add, agree, remove, wake, load, intake, leaf, trySample, dropSample, sampleCounts, mark,
    sample: () => sample,
    marks: () => marks,
    act(p: Promise<void>) {
      acts.add(p);
      void p.finally(() => acts.delete(p));
    },
    /** Resolves when nothing on the page is moving, or after `most`. */
    async settled(most = 6_000) {
      const end = Date.now() + most;
      while (acts.size && Date.now() < end) await Promise.race([Promise.allSettled([...acts]), new Promise((r) => setTimeout(r, end - Date.now()))]);
    },
  };
}

/** The first page, when the reader drew it as well. */
const faced = ({ face, numbers }: Extract<FileWords, { status: "ready" }>): Partial<Paper> =>
  face ? { face: { url: URL.createObjectURL(face.picture), ratio: face.ratio, page: numbers[0] ?? null } } : {};

/** A figure cut from their own page, as it can be shown before the server has been asked for it. */
export type Cut = { url: string; alt: string; ratio: number };

async function faceOf(b: Blob): Promise<Leaf | null> {
  const url = URL.createObjectURL(b);
  const img = new Image();
  img.src = url;
  try {
    await img.decode();
    return { url, ratio: img.naturalHeight / img.naturalWidth, page: null };
  } catch {
    URL.revokeObjectURL(url);
    return null;
  }
}

const desks = new WeakMap<Stage, Desk>();
export const deskOf = (stage: Stage): Desk => {
  const had = desks.get(stage);
  if (had) return had;
  const made = createDesk(stage);
  desks.set(stage, made);
  return made;
};

/** The desk, and this part drawn again whenever anything on it changes. */
export function useDesk(stage: Stage): Desk {
  const desk = deskOf(stage);
  useSyncExternalStore(desk.subscribe, desk.version, desk.version);
  return desk;
}
