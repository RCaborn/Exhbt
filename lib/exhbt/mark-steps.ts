import "server-only";
import { z } from "zod/v4";
import { getCurrentUser } from "@/lib/auth";
import { isPhase2Enabled } from "@/lib/site";
import { getStore } from "@/lib/store";
import type { ExhbtDoc } from "./blocks";
import { keepMarks, stepNames, withMarks } from "./marks";
import { thingsLeft } from "./numbers";

/**
 * What the drafting page and the editor ask of one project of the signed-in person's own (decision 0048). The work is
 * here, and not in the actions (app/(app)/exhbts/[id]/actions.ts), so that /dev/folder can call it too: a route must
 * never import a file of server actions.
 */

export type MarkResult = { ok: true } | { ok: false; error: string };

/** The person's own project, or null: getExhbt returns anyone's, so whose it is is asked here. Signed out is null too. */
async function ownProject(id: unknown) {
  const user = isPhase2Enabled() ? await getCurrentUser() : null;
  const project = user && typeof id === "string" ? await getStore().getExhbt(id) : null;
  return user && project?.userId === user.id ? { user, project } : null;
}

/** What an editor sent, with the marks made since it was opened (keepMarks). Only a draft with `checks` is looked up. */
export async function withKeptMarks(id: string, userId: string, sent: ExhbtDoc): Promise<ExhbtDoc> {
  const stored = sent.checks ? await getStore().getExhbt(id) : null;
  return stored?.userId === userId ? keepMarks(sent, stored.doc) : sent;
}

/** How many numbers still wait to be checked, for the drafting page (decision 0048). Null unless the project is theirs. */
export async function numbersLeftOn(id: string): Promise<number | null> {
  const mine = await ownProject(id);
  return mine && thingsLeft(mine.project.doc).numbers;
}

const Marks = z.object({ steps: z.array(z.string()).max(50), mine: z.array(z.number().int().min(0)).max(50) });
const MARKS_NOT_SAVED = "We couldn’t save that. Try again.";

/**
 * Group work: marks the steps the person did, and unmarks the rest (lib/exhbt/marks.ts, decision 0048). `steps` is the
 * steps as the page showed them, so marks never land on steps that were changed in another tab since.
 */
export async function markStepsOn(id: string, steps: string[], mine: number[]): Promise<MarkResult> {
  const sent = Marks.safeParse({ steps, mine });
  const own = await ownProject(id);
  if (!sent.success || !own) return { ok: false, error: MARKS_NOT_SAVED };
  const { doc } = own.project;
  const now = stepNames(doc);
  if (now.length !== sent.data.steps.length || now.some((s, i) => s !== sent.data.steps[i])) {
    return { ok: false, error: "These steps have changed. Open the project to mark yours." };
  }
  const marked = withMarks(doc, sent.data.mine);
  const saved = await getStore().saveExhbtDraft(id, own.user.id, marked.checks ? { ...marked, checks: { ...marked.checks, marked: Date.now() } } : marked);
  return saved ? { ok: true } : { ok: false, error: MARKS_NOT_SAVED };
}
