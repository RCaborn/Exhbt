"use client";

import { useSyncExternalStore } from "react";
import type { SectionOf } from "./exhbt/blocks";
import { FORMAT_RULES, type Format } from "./exhbt/formats";
import { tidyName } from "./folder/tidy";
import type { IntakeItem } from "./draft-intake";
import type { GraphBench } from "./graph-maker/open";
import type { GraphAnswered, GraphAsked, GraphRefusal } from "./graph-wire";
import type { InFile } from "./graphs/read";

/**
 * A project's graph, made after its draft is stored (decision 0046, POST /api/exhbts/[id]/graph/plan). The files are read
 * while the draft is being written; the plan, the check, the search for the readings and the drawing follow once there
 * is a project, and the page that shows it says so (`useGraphNews`). It lives outside any page, so it carries on when
 * the draft form gives way to the editor, and it ends with the tab: the files are here and nowhere else.
 *
 * Nothing here can hold up or undo a draft. Whatever goes wrong, the project keeps the chart the draft gave it.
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
  return n.section;
}

export type GraphHunt = {
  /** The draft is stored as this project, in this layout: goes on to make the graph, and returns at once. */
  settle(exhbtId: string, format: Format): void;
  /** There is no draft: stops, and lets the files go. */
  drop(): void;
};

/** One graph at a time in a tab, as the server takes one call at a time from a person. */
let queue: Promise<unknown> = Promise.resolve();

/** Starts reading the person's files for a graph, beside their draft. Only for a person who gets the new graphs. */
export function huntForGraph(items: IntakeItem[], notes: string): GraphHunt {
  const bench = import("./graph-maker/open").then((m) => m.openBench());
  const paper = bench.then(async (b) => b.paper(await filesOf(items, notes)));
  // Looked at when the draft is stored, and by nobody when it never is.
  paper.catch(() => undefined);
  const close = () => void bench.then((b) => b.close()).catch(() => undefined);
  return {
    settle(exhbtId, format) {
      if (!FORMAT_RULES[format].kinds.includes("graph")) return close();
      tell(exhbtId, { state: "making" });
      queue = queue.then(async () => {
        try {
          tell(exhbtId, await make(exhbtId, await bench, await paper));
        } catch (e) {
          console.error("no graph was made", (e as Error)?.message);
          tell(exhbtId, null);
        } finally {
          close();
        }
      });
    },
    drop: close,
  };
}

/** The files as the engine reads them. A scan or a photo goes as the words the AI reader gave, a name without what tidyName takes out. */
async function filesOf(items: IntakeItem[], notes: string): Promise<InFile[]> {
  const words = new TextEncoder();
  const read = items.filter((it) => it.status === "ready" && it.text);
  const files = await Promise.all(
    read.map(async (it): Promise<InFile> => (it.needs ? { name: `${tidyName(it.file.name)}.txt`, bytes: words.encode(it.text) } : { name: tidyName(it.file.name), bytes: new Uint8Array(await it.file.arrayBuffer()) })),
  );
  return notes.trim() ? [...files, { name: "Notes.txt", bytes: words.encode(notes) }] : files;
}

async function make(exhbtId: string, bench: GraphBench, paper: string | null): Promise<GraphNews | null> {
  // No number anywhere: nothing to draw, and no call is made.
  if (!paper) return null;
  const first = await ask(exhbtId, { step: "plan", paper });
  if (first.refused && first.refused !== "ai") return null;
  let second: unknown;
  if (first.refused) second = (await ask(exhbtId, { step: "again", paper })).answer;
  else {
    const wrong = await bench.again(first.answer);
    if (wrong) second = (await ask(exhbtId, { step: "again", paper, answer: first.answer, ask: wrong })).answer;
  }
  const look = first.answer === undefined && second === undefined ? null : await bench.look(first.answer, second);
  // A look that fails isn't asked for twice: the engine's own stricter rules decide without it.
  const looked = look ? (await ask(exhbtId, { step: "look", look })).answer : undefined;
  const made = await bench.draw(first.answer, second, looked);
  if (!made.graph) return none(exhbtId, made.question);

  const { other, otherRows, ask: asks } = made.graph, unquoted = { ...asks, quotes: undefined };
  // As it is; then with a number no sentence bears out left for the person to look at; then the other of the pair by itself.
  for (const body of [{ ...made.graph }, { ...made.graph, ask: unquoted }, ...(other ? [{ recipe: other, rows: otherRows, ask: unquoted }] : [])]) {
    const res = await fetch(`/api/exhbts/${exhbtId}/graph`, { method: "POST", headers: JSON_TYPE, body: JSON.stringify({ sectionId: "graph-new", ...body }) });
    const data = (await res.json().catch(() => ({}))) as { section?: SectionOf<"graph">; error?: string };
    if (res.ok && data.section) return { state: "ready", section: data.section };
    console.error("the graph wasn't kept", res.status, data.error);
    if (res.status !== 422) return null;
  }
  return none(exhbtId, asks.questions[0] ?? null);
}

const JSON_TYPE = { "content-type": "application/json" };

function none(exhbtId: string, question: string | null): GraphNews {
  if (question) void fetch(`/api/exhbts/${exhbtId}/graph/plan`, { method: "PUT", headers: JSON_TYPE, body: JSON.stringify({ question }) }).catch(() => undefined);
  return { state: "none", question };
}

/** Another tab's call is waited for this many times, this long each. */
const RUNNING = { tries: 12, ms: 4_000 };
const NO_ANSWER_MS = 60_000;

/** One call. An answer that never came counts as the AI's failure: it isn't sent again, since the server has spent it. */
async function ask(exhbtId: string, body: GraphAsked): Promise<{ answer?: unknown; refused?: GraphRefusal }> {
  for (let i = 0; ; i++) {
    try {
      const res = await fetch(`/api/exhbts/${exhbtId}/graph/plan`, { method: "POST", headers: JSON_TYPE, body: JSON.stringify(body), signal: AbortSignal.timeout(NO_ANSWER_MS) });
      if (res.ok) return { answer: ((await res.json()) as GraphAnswered).answer };
      const { why } = (await res.json().catch(() => ({}))) as { why?: GraphRefusal };
      if (why !== "running" || i >= RUNNING.tries) return { refused: why ?? "ai" };
    } catch {
      return { refused: "ai" };
    }
    await new Promise((r) => setTimeout(r, RUNNING.ms));
  }
}
