"use client";

import { atom, type Atom } from "@/components/exhbt-editor/atom";
import { withAnswer } from "@/lib/jobs/cards";
import type { LinesAnswer, NoLines } from "@/lib/jobs/lines-wire";
import type { Runtime } from "../runtime";
import { J } from "./words";

/*
 * Asking for the lines for a job (decision 0067, POST /api/job-links/[id]/lines). It belongs to the visit and not to the panel
 * that shows them (JobLines.tsx): looking at another page of the editor and coming back neither stops it nor asks again. An
 * answer that comes once the editor has gone waits in this document for the next visit, since each one costs a go. The answer is
 * put in as a change of the link's page, so it is saved, and taken back by Undo, as any other is.
 */

/** `gone`: the link or the lines are no longer there to be asked about, as when another tab has deleted the one or turned off the other. */
type Answer = LinesAnswer | { ok: false; reason: "gone" };
/** How a link's asking stands. Nothing while none is under way and the last one went well. `empty`: an answer with nothing in it. */
export type Asking = "writing" | "empty" | "gone" | NoLines;

const kept = <T,>() => {
  const atoms = new WeakMap<Runtime, Atom<Record<string, T>>>();
  return (rt: Runtime): Atom<Record<string, T>> => {
    const a = atoms.get(rt) ?? atom<Record<string, T>>({});
    atoms.set(rt, a);
    return a;
  };
};
/** Each link's asking in this visit. */
export const askingOf = kept<Asking | undefined>();
/** Whether each link's lines stand open: what the person last did with them, until they leave. */
export const openOf = kept<boolean>();

/** Longer than the route ever takes (LINES_CALLS, lib/job-lines.ts), so that "Writing your lines…" never stands for ever. */
const WAIT_MS = 180_000;

/** By whose and which link: the answers on their way, and those that came when nobody was here to take them. */
const answers = new Map<string, Promise<Answer>>();
const keyOf = (owner: string, id: string) => `${owner} ${id}`;
/** Whether an answer for this link is on its way, or waits to be taken. */
export const awaited = (owner: string, id: string): boolean => answers.has(keyOf(owner, id));

async function send(id: string, first: boolean): Promise<Answer> {
  try {
    const r = await fetch(`/api/job-links/${id}/lines`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ first }), signal: AbortSignal.timeout(WAIT_MS) });
    if (r.status === 404) return { ok: false, reason: "gone" };
    const a = (await r.json()) as LinesAnswer;
    return a.ok === true && Array.isArray(a.cards) ? a : { ok: false, reason: a.ok === false && a.reason in J.lines.none ? a.reason : "ai" };
  } catch (e) {
    console.error("The lines for this job didn't come.", e);
    return { ok: false, reason: "ai" };
  }
}

/** Until nobody is typing in this link's lines: an answer never takes the field from under the cursor. */
async function untilStill(id: string): Promise<void> {
  while (document.activeElement?.matches(`[data-path^="job.${CSS.escape(id)}.lines."]`)) await new Promise((done) => setTimeout(done, 300));
}

export async function askForLines(rt: Runtime, owner: string, id: string): Promise<void> {
  const asking = askingOf(rt);
  const set = (to?: Asking) => asking.set((all) => ({ ...all, [id]: to }));
  if (asking.get()[id] === "writing") return;
  set("writing");
  const key = keyOf(owner, id);
  // The first ask may find lines another window has had written since this page was loaded: they are taken as they are.
  const coming = answers.get(key) ?? send(id, rt.jobs.get()[id]?.lines === undefined);
  answers.set(key, coming);
  const answer = await coming;
  await untilStill(id);
  if (!rt.here()) return;
  answers.delete(key);
  if (!answer.ok) return set(answer.reason);
  const had = rt.jobs.get()[id]?.lines ?? [];
  // Nothing in it: what stands stays, and a link that had none is one that has had its answer.
  if (answer.cards.length || had.length === 0) {
    rt.api.changeJob(id, (d) => ({ ...d, lines: withAnswer(d.lines, answer.cards) }), answer.cards.length ? (had.length ? J.lines.wroteAgain : J.lines.wrote) : undefined);
  }
  if (!answer.cards.length) return set("empty");
  set();
  rt.api.say(J.lines.here);
}
