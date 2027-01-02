"use client";

import { useSyncExternalStore } from "react";
import type { SectionOf } from "./exhbt/blocks";
import { FORMAT_RULES, type Format } from "./exhbt/formats";
import { tidyNames } from "./folder/tidy";
import type { IntakeItem } from "./draft-intake";
import type { GraphBench } from "./graph-maker/open";
import type { Asked } from "./graph-maker/road";
import type { ToKeep } from "./graph-maker/steps";
import { FOUND_QUESTION, NEW_GRAPH } from "./graph-question";
import { dropWaiting, graphWaits, keepWaiting, readWaiting, type WaitingGraph } from "./graph-waiting";
import type { GraphAnswered, GraphAsked, GraphRefusal } from "./graph-wire";
import type { InFile } from "./graphs/read";

/**
 * A project's graph, made after its draft is stored (decision 0046, POST /api/exhbts/[id]/graph/plan). The files are read
 * while the draft is being written. Once there is a project, Haiku plans the graph, code draws exactly that, and Haiku looks at
 * the finished pictures and takes one or none; a plan that comes to nothing is tried once more, and the title is read last. The page that shows the project
 * says a graph is on its way (`useGraphNews`). All of this lives outside any page, so it carries on when the draft form gives way
 * to the editor. The files are here and nowhere else, so it ends with the tab, unless they are kept for the next page (`waits`).
 *
 * Nothing here can hold up or undo a draft. Whatever goes wrong, the project keeps the chart the draft gave it, and a
 * picture that nobody has looked at is never shown.
 */

export type GraphNews =
  | { state: "making" }
  /** Checked and kept by the server, and not in the project yet: whoever holds the project puts it in (`takeGraph`). Its id is nobody's. */
  | { state: "ready"; section: SectionOf<"graph"> }
  /** Nothing could be drawn. `question` is the one thing to ask, kept with the AI's version too (AiVersion.graphQuestion). */
  | { state: "none"; question: string | null };

const news = new Map<string, GraphNews>();
const listeners = new Set<() => void>();
function tell(exhbtId: string, n: GraphNews | null) {
  if (n) news.set(exhbtId, n);
  else news.delete(exhbtId);
  listeners.forEach((l) => l());
}
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};
/** What is happening to this project's graph in this tab, or null when nothing is. */
export const useGraphNews = (exhbtId: string): GraphNews | null => useSyncExternalStore(subscribe, () => news.get(exhbtId) ?? null, () => null);
/** Hands over a finished graph, once. */
export function takeGraph(exhbtId: string): SectionOf<"graph"> | null {
  const n = news.get(exhbtId);
  if (n?.state !== "ready") return null;
  tell(exhbtId, null);
  void readWaiting().then((w) => (w?.exhbtId === exhbtId ? dropWaiting() : undefined));
  return n.section;
}

export type GraphHunt = {
  /** The draft is stored as this project, in this layout: goes on to make the graph, and returns at once. */
  settle(exhbtId: string, format: Format): void;
  /** There is no draft: stops, and lets the files go. */
  drop(): void;
};
type How = {
  /** The page may be left by a full page load, so the files are kept for the next one, and the server keeps each answer. */
  waits?: boolean;
  /** Settles once the page has a moment for the pictures, which are drawn where the page is. */
  quiet?: () => Promise<unknown>;
};

/** One graph at a time in a tab, as the server takes one call at a time from a person. */
let queue: Promise<unknown> = Promise.resolve();

/** Starts reading the person's files for a graph, beside their draft. Only for a person who gets the new graphs. */
export function huntForGraph(items: IntakeItem[], notes: string, how: How = {}): GraphHunt {
  const files = filesOf(items, notes), maker = makerOf(files);
  return {
    settle(exhbtId, format) {
      if (!FORMAT_RULES[format].kinds.includes("graph")) return maker.close();
      tell(exhbtId, { state: "making" });
      if (how.waits) {
        void alone(async () => {
          const begun = { exhbtId, at: Date.now(), files: await files };
          await keepWaiting(begun);
          await finish(exhbtId, maker, how, begun);
        });
      } else queue = queue.then(() => finish(exhbtId, maker, how));
    },
    drop: maker.close,
  };
}

let going: Promise<void> | null = null;
/** Goes on with a graph that was still being made when its page was left, or hands over the one that was finished. Any page of the app may ask, and it is done once. */
export const goOnWithGraph = (): Promise<void> => (going ??= goOn());
async function goOn(): Promise<void> {
  const first = await readWaiting();
  if (!first) return;
  if ("files" in first) tell(first.exhbtId, { state: "making" });
  await alone(async () => {
    // Another tab may have finished it, or somebody may have logged out, while this one waited its turn.
    const w = await readWaiting();
    if (w && "files" in w) return finish(w.exhbtId, makerOf(Promise.resolve(w.files)), { waits: true }, w);
    tell(first.exhbtId, w ? { state: "ready", section: w.section } : null);
  });
}

/** One tab at a time, and the next as soon as that one closes or is left. A browser with no locks relies on the server, which answers each step once. */
const alone = async (run: () => Promise<void>): Promise<void> => void (await (navigator.locks ? navigator.locks.request("exhbt-graph", run) : run()));

/** The bench with the files read, or on its way. */
type Maker = { bench: Promise<GraphBench>; paper: Promise<string | null>; close: () => void };
function makerOf(files: Promise<InFile[]>): Maker {
  const bench = import("./graph-maker/open").then((m) => m.openBench());
  const paper = bench.then(async (b) => b.paper(await files));
  // Looked at when the draft is stored, and by nobody when it never is.
  paper.catch(() => undefined);
  return { bench, paper, close: () => void bench.then((b) => b.close()).catch(() => undefined) };
}

/** The connection went and didn't come back while a graph was being made. What was paid for is still with the server, so the next page may finish it. */
class Lost extends Error {}
/** A graph that loses the connection on this many pages is let go. */
const PAGES = 5;

/** Makes the graph and says what came of it. `begun`: what waits for the next page meanwhile. */
async function finish(exhbtId: string, { bench, paper, close }: Maker, how: How, begun?: WaitingGraph): Promise<void> {
  let came: GraphNews | null = null, lost = false;
  try {
    came = await make(exhbtId, await bench, await paper, how);
  } catch (e) {
    console.error("no graph was made", (e as Error)?.message);
    lost = e instanceof Lost;
    if (how.waits) await toLeave();
  } finally {
    close();
  }
  // Cut short on the way out: the next page takes it up from here.
  if (how.waits && leaving) return;
  if (begun) await settled(begun, came, lost);
  tell(exhbtId, came);
}

/** Leaves the graph in the browser in place of the files, and only then lets the server's answers go: whichever page comes next has the one or the other. */
async function settled(begun: WaitingGraph, came: GraphNews | null, lost: boolean): Promise<void> {
  const { exhbtId, at, tries = 0 } = begun;
  // Somebody who logged out meanwhile has taken it out, and nothing of theirs goes back in.
  if (graphWaits()) {
    if (lost && tries + 1 < PAGES) return void (await keepWaiting({ ...begun, tries: tries + 1 }));
    if (came?.state !== "ready") await dropWaiting();
    else if (!(await keepWaiting({ exhbtId, at, section: came.section }))) return;
  }
  void fetch(`/api/exhbts/${exhbtId}/graph/plan`, { method: "DELETE", keepalive: true }).catch(() => undefined);
}

/** The files as the engine reads them. A scan or a photo goes as the words the AI reader gave, a name without what tidyNames takes out. */
async function filesOf(items: IntakeItem[], notes: string): Promise<InFile[]> {
  const words = new TextEncoder();
  const read = items.filter((it) => it.status === "ready" && it.text), names = tidyNames(read.map((it) => it.file.name));
  const files = await Promise.all(
    read.map(async (it, i): Promise<InFile> => (it.needs ? { name: `${names[i]!}.txt`, bytes: words.encode(it.text) } : { name: names[i]!, bytes: new Uint8Array(await it.file.arrayBuffer()) })),
  );
  return notes.trim() ? [...files, { name: "Notes.txt", bytes: words.encode(notes) }] : files;
}

/** The whole road. Null when it stops with nothing to say: the project keeps the chart its draft gave it. */
async function make(exhbtId: string, bench: GraphBench, paper: string | null, { waits = false, quiet }: How): Promise<GraphNews | null> {
  // No number anywhere: nothing to draw, and no call is made.
  if (!paper) return null;
  // Fetched now, as the pictures' code is: every editor carries this file, and few of them make a graph.
  const { graphRoad } = await import("./graph-maker/road");
  const came = await graphRoad({
    paper,
    ask: (body) => ask(exhbtId, body, waits),
    pictures: bench.pictures,
    photos: async (made) => {
      await quiet?.();
      return (await import("./graph-maker/photo")).photos(made.map((m) => m.g));
    },
    choose: bench.choose,
    last: bench.last,
    title: bench.title,
    retitle: bench.retitle,
    pick: bench.pick,
  });
  if (came === "stopped") return null;
  return came === "none" ? none(exhbtId) : keep(exhbtId, came.graph, waits);
}

/** Has the server check it and keep it: as it is, then without the sentences said to bear a number out, then the other of the pair by itself. */
async function keep(exhbtId: string, graph: ToKeep, waits: boolean): Promise<GraphNews | null> {
  const { other, otherRows, ask: asks } = graph, unquoted = { ...asks, quotes: undefined };
  for (const body of [{ ...graph }, { ...graph, ask: unquoted }, ...(other ? [{ recipe: other, rows: otherRows, ask: unquoted }] : [])]) {
    const res = await sent(() => fetch(`/api/exhbts/${exhbtId}/graph`, { method: "POST", headers: JSON_TYPE, body: JSON.stringify({ sectionId: NEW_GRAPH, ...body }), signal: AbortSignal.timeout(NO_ANSWER_MS) }), waits);
    const data = (await res.json().catch(() => ({}))) as { section?: SectionOf<"graph">; error?: string };
    if (res.ok && data.section) return { state: "ready", section: data.section };
    console.error("the graph wasn't kept", res.status, data.error);
    if (res.status !== 422) return null;
  }
  return none(exhbtId);
}

/** Sends a request that may be sent again: a graph has been paid for by the time it is kept, and one lost connection mustn't lose it. */
async function sent(send: () => Promise<Response>, waits: boolean): Promise<Response> {
  for (let lost = 0; ; ) {
    const res = await send().catch(() => null);
    if (res && res.status < 500) return res;
    await toLeave();
    if (waits && leaving) return new Promise(() => undefined);
    if (++lost > 2) throw new Lost("the graph couldn't be sent");
    await new Promise((r) => setTimeout(r, lost * 2_000));
  }
}

const JSON_TYPE = { "content-type": "application/json" };

/** There is no graph to be had, so the person is asked the one thing that would make one. Never in Haiku's words. */
function none(exhbtId: string): GraphNews {
  void fetch(`/api/exhbts/${exhbtId}/graph/plan`, { method: "PUT", headers: JSON_TYPE, body: JSON.stringify({ question: FOUND_QUESTION }), keepalive: true }).catch(() => undefined);
  return { state: "none", question: FOUND_QUESTION };
}

/** Another call is waited for this many times, this long each: a little longer than the server holds the place of one that was cut off. */
const RUNNING = { tries: 17, ms: 4_000 };
const NO_ANSWER_MS = 60_000;

/**
 * Whether this page is on its way out. A request it cuts short hasn't failed: the next page asks for the same answer. Safari cuts
 * requests short before it says that the page is leaving, so whoever sees one fail gives it a moment first (`toLeave`): a page that is left stops there.
 */
let leaving = false;
const toLeave = () => new Promise((r) => setTimeout(r, 2_000));
if (typeof window !== "undefined") {
  addEventListener("pagehide", () => (leaving = true));
  addEventListener("pageshow", () => (leaving = false));
}

/** One call. An answer that never came counts as the AI's failure: it isn't sent again, since the server has spent it. `hold`: the server keeps the answer, for whoever asks next, so there it is. */
async function ask(exhbtId: string, body: GraphAsked, hold: boolean): Promise<Asked> {
  for (let i = 0, lost = 0; ; i++) {
    try {
      const res = await fetch(`/api/exhbts/${exhbtId}/graph/plan`, { method: "POST", headers: JSON_TYPE, body: JSON.stringify({ ...body, ...(hold && { hold }) }), signal: AbortSignal.timeout(NO_ANSWER_MS) });
      if (res.ok) return { answer: ((await res.json()) as GraphAnswered).answer };
      const { why } = (await res.json().catch(() => ({}))) as { why?: GraphRefusal };
      // A project that isn't theirs, or is no longer there.
      if (res.status === 404) return { refused: "session" };
      // Spent, with no answer kept: it failed before this page was left.
      if (why === "used" && hold) return { refused: "ai" };
      if (why !== "running" || i >= RUNNING.tries) return { refused: why ?? "ai" };
    } catch {
      if (!hold) return { refused: "ai" };
      await toLeave();
      if (leaving) return new Promise(() => undefined);
      // Still here, so the connection was lost. The server keeps the answer, and asking again gives it.
      if (++lost > 2) throw new Lost("the answer never came");
    }
    await new Promise((r) => setTimeout(r, RUNNING.ms));
  }
}
