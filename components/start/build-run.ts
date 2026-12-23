import { claimUsernameAction, suggestIntroAction } from "@/app/(app)/portfolio/actions";
import { saveStartAction } from "@/app/(start)/build/actions";
import type { FigureHunt, IntakeItem } from "@/lib/draft-intake";
import type { StartEvent } from "@/lib/start-events";
import type { StartDraft } from "@/lib/start-types";
import { LATE } from "@/lib/start/build-words";
import { answersOf, askAnswer, claimAnswer, draftAnswer, nextJob, type Job } from "@/lib/start/build";
import { holdBuild } from "@/lib/start/keep";
import { putKept } from "@/lib/start/keep-files";
import { hasWork, usable } from "@/lib/start/state";
import { deskOf, type Cut, type Desk } from "./files";
import type { Stage } from "./stage";

/*
 * The build (decision 0045). It takes the next thing to do from the state (lib/start/build.ts), does it, says what came
 * of it and looks again, so a refresh or a lost connection picks up at the first thing that isn't done. It belongs to the
 * page and to no screen: with nothing to write up, the last question stays on the sheet while this saves the answers.
 */

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
/** The server gives the AI two minutes. */
const LATE_MS = 118_000;

/** Counts a step for the person signed in. It never holds anything up. */
export const count = (e: StartEvent) => void fetch("/api/build/event", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(e), keepalive: true }).catch(() => undefined);

const runners = new WeakMap<Stage, () => () => void>();

/** Runs the build whenever there is something to do. Returns how to stop. */
export function startBuild(stage: Stage): () => void {
  const had = runners.get(stage);
  if (had) return had();
  const run = runnerOf(stage, deskOf(stage));
  let users = 0;
  let running = false;
  let unhear = () => {};
  const on = () => users > 0;
  const due = () => {
    const { s, look } = stage.store.shown();
    return look.ready && !s.aside && nextJob(s) !== null;
  };
  const kick = () => {
    if (running || !on() || !due()) return;
    running = true;
    void holdBuild(async () => {
      while (on() && due()) await run(nextJob(stage.get())!);
    })
      .then((how) => {
        running = false;
        // Another tab is building. The finished page only asks for its picture, so there it is left.
        if (how === "busy" && on() && stage.get().step === "build") stage.dispatch({ do: "aside", aside: "moved" });
        else if (how === "ran") kick();
      })
      .catch((e) => {
        running = false;
        console.error("the build stopped", e);
        if (stage.get().step === "build" && !stage.get().trouble) stage.dispatch({ do: "trouble", trouble: { kind: "offline" } });
      });
  };
  const back = () => stage.get().trouble?.kind === "offline" && stage.dispatch({ do: "again" });
  const start = () => {
    if (!users++) {
      unhear = stage.store.subscribe(() => queueMicrotask(kick));
      addEventListener("online", back);
      kick();
    }
    return () => {
      if (--users) return;
      unhear();
      removeEventListener("online", back);
    };
  };
  runners.set(stage, start);
  return start();
}

function runnerOf(stage: Stage, desk: Desk): (job: Job) => Promise<void> {
  const { get } = stage;
  /** Looked for beside the draft. A draft that is tried again keeps it, so the pick isn't paid for twice. */
  let hunt: FigureHunt | null = null;
  let began = 0;
  const offline = () => void stage.dispatch({ do: "trouble", trouble: { kind: "offline" } });

  /** Their files as the draft and the figure pick take them, with one the browser has lost said so. */
  async function items(): Promise<Awaited<ReturnType<Desk["intake"]>>> {
    const got = await desk.intake();
    for (const id of got.gone) stage.dispatch({ do: "file-bad", id, why: "This browser no longer has this file. Remove it and add it again." });
    return got;
  }
  async function lookForFigure(all: IntakeItem[], held: Awaited<ReturnType<Desk["intake"]>>["held"]) {
    if (hunt) return hunt;
    const { huntForFigure } = await import("@/lib/draft-intake");
    return (hunt = huntForFigure(all, held));
  }

  const jobs: { [K in Job["job"]]: (job: Extract<Job, { job: K }>) => Promise<void> } = {
    async ask({ waitMs }) {
      began ||= Date.now();
      if (waitMs) await wait(waitMs);
      const { build } = get();
      try {
        const res = await fetch(`/api/build/state?build=${encodeURIComponent(build.id)}`, { cache: "no-store" });
        stage.dispatch(askAnswer(res.status, await res.json().catch(() => null), Date.now()));
      } catch {
        offline();
      }
    },
    async claim({ link }) {
      const form = new FormData();
      form.set("username", link);
      try {
        const a = claimAnswer(await claimUsernameAction(undefined, form));
        stage.dispatch(a);
        if (a.do === "claimed" && a.link !== "yours") count({ name: "build_failed", step: "link" });
      } catch {
        offline();
      }
    },
    async save() {
      if (!get().build.sentAt) count({ name: "build_started", files: Math.min(20, usable(get()).length) });
      try {
        const saved = await saveStartAction(answersOf(get()));
        if (saved.ok) return void stage.dispatch({ do: "saved" });
        count({ name: "build_failed", step: "save" });
        stage.dispatch({ do: "trouble", trouble: { kind: "save", say: saved.error } });
      } catch {
        offline();
      }
    },
    async store({ ids }) {
      const { storeFile } = await import("@/lib/draft-intake");
      for (const id of ids) {
        const f = get().files.find((x) => x.id === id);
        if (!f) continue;
        await desk.load(f);
        const file = desk.paper(id)?.file;
        if (!file) {
          stage.dispatch({ do: "file-bad", id, why: "This browser no longer has this file. Remove it and add it again." });
          continue;
        }
        try {
          stage.dispatch({ do: "stored", id, fileId: await storeFile(file) });
        } catch {
          if (!navigator.onLine) return offline();
          count({ name: "build_failed", step: "upload" });
          stage.dispatch({ do: "store-refused", id });
        }
      }
    },
    async scan({ id }) {
      const f = get().files.find((x) => x.id === id);
      if (!f) return;
      await desk.load(f);
      const file = desk.paper(id)?.file;
      if (!file) return void stage.dispatch({ do: "file-bad", id, why: "This browser no longer has this file. Remove it and add it again." });
      const body = new FormData();
      body.set("file", file);
      let res: Response;
      try {
        res = await fetch("/api/files/transcribe", { method: "POST", body });
      } catch {
        return offline();
      }
      if (res.status === 401) return void stage.dispatch({ do: "signed-out" });
      const got = (await res.json().catch(() => ({}))) as { text?: string; truncated?: boolean };
      if (res.ok && got.text) {
        const { countWords } = await import("@/lib/doc-readers");
        desk.patch(id, { text: got.text, truncated: got.truncated === true });
        void putKept("texts", id, got.text);
        return void stage.dispatch({ do: "scan-read", id, words: countWords(got.text) });
      }
      count({ name: "build_failed", step: "scan" });
      const why =
        res.status === 422 ? `We couldn’t find any words in ${f.name}. Add the typed version if you have it.`
        : res.status === 429 ? "We’ve read all the scans we can from this network today. Add a typed file, or try again tomorrow."
        : `We couldn’t read ${f.name} just now. Add the typed version if you have it.`;
      stage.dispatch({ do: "scan-unread", id, why });
    },
    async draft() {
      const { made, build } = get();
      const from = Date.now();
      let body: object = { buildId: build.id };
      // When the server says this build has its project already, the id alone gives it back.
      if (!made) {
        const { items: all, held, gone } = await items();
        if (gone.length) return;
        const { filesText, readingsOf, uploadSignals } = await import("@/lib/draft-intake");
        body = { text: filesText(all, readingsOf(all)), notes: "", link: "", fileIds: all.flatMap((it) => it.fileId ?? []), signals: await uploadSignals(all, held.pages), buildId: build.id };
        await lookForFigure(all, held);
      }
      stage.dispatch({ do: "drafting", at: from });
      try {
        const res = await fetch("/api/exhbts/draft", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
        const said = (await res.json().catch(() => null)) as Partial<StartDraft> | null;
        const a = draftAnswer(res.status, said);
        if (a.do === "drafted" && said?.work) desk.mark({ work: said.work });
        if (a.do === "not-drafted") {
          count({ name: "build_failed", step: "draft" });
          if (a.trouble.kind === "draft" && Date.now() - from > LATE_MS) a.trouble.say = LATE;
        }
        stage.dispatch(a);
      } catch {
        // It may have been written and only the answer lost, so the server is asked before anything is said.
        stage.dispatch({ do: "lost" });
        if (!navigator.onLine) offline();
      }
      const { trouble } = get();
      if (trouble?.kind === "again" || trouble?.kind === "refused") {
        hunt?.drop();
        hunt = null;
      }
      if (trouble?.kind === "again") await giveBack();
    },
    async home() {
      try {
        const res = await fetch("/api/exhbts/draft", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ buildId: get().build.id }) });
        const said = (await res.json().catch(() => null)) as Partial<StartDraft> | null;
        if (said?.work) desk.mark({ work: said.work });
        stage.dispatch({ do: "home", home: (res.ok && said?.home) || null });
      } catch {
        stage.dispatch({ do: "home", home: null });
      }
    },
    async figure() {
      const { project } = get().build;
      try {
        const { items: all, held } = await desk.intake();
        const h = await lookForFigure(all, held);
        hunt = null;
        const { figure, news } = await h.settle(project!.id, project!.format);
        const cut = figure && (await cutOf(figure, all, held).catch((e) => (console.error('DBG', String(e)), null)));
        console.error('DBG2', !!cut, figure?.picked?.sourceFileId, JSON.stringify(all.map((i) => [i.file.name, i.fileId, i.file.size])), JSON.stringify(get().files.map((f) => f.fileId)));
        if (cut) desk.mark({ cut });
        if (news === "failed") count({ name: "build_failed", step: "figure" });
        stage.dispatch({ do: "figured", placed: !!figure, page: figure?.picked?.page });
      } catch {
        count({ name: "build_failed", step: "figure" });
        stage.dispatch({ do: "figured", placed: false });
      }
    },
    async intro() {
      try {
        const got = await suggestIntroAction({});
        if (!got.ok && !got.needAim && !got.stop) count({ name: "build_failed", step: "intro" });
        stage.dispatch({ do: "introduced", lines: got.ok ? got.intros : [] });
      } catch {
        // The intro is an extra. Without it their page is still finished, and the editor offers it.
        stage.dispatch({ do: "introduced", lines: [] });
      }
    },
    async finish() {
      const { build } = get();
      const work = hasWork(get()) || !!build.project;
      if (work) {
        await desk.settled();
        await wait(stage.still() ? 900 : 1_700);
      }
      if (get().step !== "build") return;
      count({ name: "build_done", project: !!build.project, seconds: Math.min(3_600, Math.max(0, Math.round((Date.now() - began) / 1_000))), flagged: Math.min(500, build.project?.flagged ?? 0) });
      stage.dispatch({ do: "finished" });
    },
  };

  /** After the second failure their stored files go, so they don't count against their storage. This browser still has them. */
  async function giveBack() {
    const ids = usable(get()).flatMap((f) => f.fileId ?? []);
    await Promise.all(ids.map((id) => fetch(`/api/files/${id}`, { method: "DELETE" }).catch(() => undefined)));
    stage.dispatch({ do: "files-deleted" });
  }

  return (job) => (jobs[job.job] as (j: Job) => Promise<void>)(job);
}

type Figure = NonNullable<Awaited<ReturnType<FigureHunt["settle"]>>["figure"]>;
/** The figure that went on their project, cut again from the page in this browser, so it can hang at once. */
async function cutOf(f: Figure, items: IntakeItem[], held: Awaited<ReturnType<Desk["intake"]>>["held"]): Promise<Cut | null> {
  const { alt, picked } = f;
  const whole = async (b: Blob): Promise<Cut> => {
    const bitmap = await createImageBitmap(b);
    const ratio = bitmap.height / bitmap.width;
    bitmap.close();
    return { url: URL.createObjectURL(b), alt, ratio };
  };
  const own = items.find((it) => it.fileId === f.fileId);
  if (!picked) return own ? whole(own.file) : null;
  const from = items.find((it) => it.file.name === picked.from && (!picked.sourceFileId || it.fileId === picked.sourceFileId));
  if (!from) return null;
  if (picked.media) {
    const pic = (await held.office.get(from.key))?.read.pictures.find((p) => p.path === picked.media);
    return pic ? whole(new Blob([pic.bytes as BlobPart], { type: pic.type })) : null;
  }
  if (!picked.page) return null;
  const { pdfFigure } = await import("@/lib/figures/pdf");
  return whole(await pdfFigure(new Uint8Array(await from.file.arrayBuffer()), picked.page, picked.box ?? null, { edge: 900 }));
}
