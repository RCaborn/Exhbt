import "server-only";
import { z } from "zod/v4";
import type { CallLimits } from "./ai/call";
import { DRAFT_RUNS_SECONDS } from "./draft-wire";
import { DRAFT_CALL } from "./drafting";
import { filledFlow, findingsOf, plain, sectionsOf, type ExhbtDoc } from "./exhbt/blocks";
import { isLayoutReason } from "./exhbt/drafted";
import { flowShown, formatOf } from "./exhbt/formats";
import { thingsLeft } from "./exhbt/numbers";
import { normaliseNumber, numbersInDoc } from "./exhbt/verify";
import { homeProject } from "./portfolio-home";
import type { BuildFound, StartDraft } from "./start-types";
import { getStore } from "./store";

/**
 * A buildId: a UUID the start's page makes once and sends with every try at the same draft (decision 0045). The first
 * try that finishes makes the project; the same id after that answers with that project, so an answer lost on the way
 * back never costs a second one. Every read here is by user id as well, so somebody else's id finds nothing.
 */
export const isBuildId = (v: unknown): v is string => z.uuid().safeParse(v).success;

/** The start's draft call: someone is watching it, and Try again is theirs to press. */
export const START_CALL: CallLimits = { ...DRAFT_CALL, maxRetries: 0 };

/**
 * A hold older than this was left by a request that died: the AI's two minutes, and one for the saving. A second longer
 * than the person's place to draft (takeDraftPlace), which the same request takes just after, so a try that finds the
 * hold gone never meets the place it left.
 */
export const HOLD_MS = (DRAFT_RUNS_SECONDS + 1) * 1000;

const HOLD = "build_draft_held";

/** The project this person's build made, and why its layout. Null when it made none, or they have since deleted it. */
export async function projectOf(userId: string, buildId: string): Promise<{ id: string; doc: ExhbtDoc; formatReason: unknown } | null> {
  const store = getStore();
  const made = await store.latestEventWith("exhbt_drafted", userId, "buildId", buildId);
  const project = typeof made?.props.exhbtId === "string" ? await store.getExhbt(made.props.exhbtId) : null;
  return made && project?.userId === userId ? { id: project.id, doc: project.doc, formatReason: made.props.formatReason } : null;
}

/** The live hold on this build, if a request is writing it now. */
async function heldNow(userId: string, buildId: string) {
  const held = await getStore().latestEventWith(HOLD, userId, "buildId", buildId);
  return { held, live: held !== null && Date.now() - Date.parse(held.at) < HOLD_MS };
}

/**
 * Takes the build for one request, so two tabs, or a second press, never write it twice. Null when another request has
 * it. Give it back with `releaseBuild` however the request ends.
 */
export async function holdBuild(userId: string, buildId: string): Promise<string | null> {
  const store = getStore();
  const claim = await store.claimEventOnce(HOLD, userId, { buildId }, "buildId");
  if (claim) return claim;
  const { held, live } = await heldNow(userId, buildId);
  if (live) return null;
  if (typeof held?.props.claim === "string") await store.returnEvent(HOLD, userId, held.props.claim);
  return store.claimEventOnce(HOLD, userId, { buildId }, "buildId");
}

export const releaseBuild = (userId: string, claim: string): Promise<void> => getStore().returnEvent(HOLD, userId, claim);

/** What became of a build. While it is held the project may still be taken back, so "writing" is asked first. */
export async function buildFound(userId: string, buildId: string): Promise<BuildFound> {
  if ((await heldNow(userId, buildId)).live) return { state: "writing" };
  const made = await projectOf(userId, buildId);
  return made ? { state: "done", id: made.id } : { state: "none" };
}

/** The draft route's answer to the start: the project as the page draws it, and its numbers counted by code. `unverified`: the ones we couldn't find that still wait. */
export function startDraft(id: string, doc: ExhbtDoc, unverified: string[], formatReason: unknown): StartDraft {
  const different = new Set([...numbersInDoc(doc), ...unverified].map((n) => normaliseNumber(n) ?? n));
  return {
    id,
    unverified,
    format: formatOf(doc),
    formatReason: isLayoutReason(formatReason) ? formatReason : "default",
    // `checked: false`: our checks run when a project is published, so the page says they will, not that they have.
    home: { ...homeProject(id, doc, null), checked: false },
    work: {
      steps: flowShown(doc) ? filledFlow(doc.flow).map((f) => f.step.trim()) : [],
      findings: findingsOf(doc).map((f) => plain(f).trim()).filter(Boolean),
      next: sectionsOf(doc, "reflection").map((s) => plain(s.text).trim()).join(" ").trim(),
    },
    numbers: { found: different.size, flagged: unverified.length, toCheck: thingsLeft(doc).numbers },
  };
}
