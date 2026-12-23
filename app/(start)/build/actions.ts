"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod/v4";
import { getCurrentUser } from "@/lib/auth";
import { LOGGED_OUT_SAVE } from "@/lib/auth-errors";
import { emptyDoc, LIMITS } from "@/lib/exhbt/blocks";
import { canCreateExhbt, getPlan } from "@/lib/plan";
import { ProfileDraftSchema } from "@/lib/portfolio-profile";
import { startOpen } from "@/lib/start-switch-server";
import { getStore } from "@/lib/store";
import { startPageOnNew } from "@/lib/themes-here-server";
import { emailStartLink, type StartEmailed } from "./email-link";
import { saveStart, type StartSaved } from "./save-start";

const OFF = "This isn't available yet.";

/** Puts the start's answers on the account (save-start.ts). */
export async function saveStartAction(raw: unknown): Promise<StartSaved> {
  return saveStart(raw);
}

/** Emails a link to log in with that comes back to the start (email-link.ts). */
export async function emailStartLinkAction(address: string): Promise<StartEmailed> {
  return emailStartLink(address);
}

/**
 * Puts one of the suggested intros on their exhbt, because they pressed it (decision 0042). Only where there is no intro:
 * one they wrote themselves is never replaced from here. `ok` means the line is there now.
 */
export async function saveIntroAction(raw: unknown): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!(await startOpen())) return { ok: false, error: OFF };
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: LOGGED_OUT_SAVE };
  const line = ProfileDraftSchema.shape.bio.safeParse(raw);
  if (!line.success || !line.data) return { ok: false, error: line.error?.issues[0]?.message ?? "We couldn't read that." };
  const store = getStore();
  const no = { ok: false as const, error: "We couldn't save that line just now. Try again in a moment." };
  try {
    const had = (await store.getOwnPortfolioProfile(user.id)).bio;
    if (had === line.data) return { ok: true };
    if (had) return { ok: false, error: "Your exhbt already has an intro. Change it on your exhbt." };
    await store.updatePortfolioProfile(user.id, { bio: line.data });
    // The write says nothing when there was no row to change, so it is read back.
    if ((await store.getOwnPortfolioProfile(user.id)).bio !== line.data) return no;
    revalidatePath("/portfolio");
    return { ok: true };
  } catch (e) {
    console.error("saving the start's intro failed", (e as Error).message);
    return no;
  }
}

/**
 * Keeps their files as an empty project for them to write up, when they have no draft left: a project with the file's name
 * for its title and the files attached. The plan's room is checked, and again once it is made, as an empty project is
 * everywhere else (createFromScratch, app/(app)/exhbts/[id]/actions.ts).
 */
export async function saveForLaterAction(raw: unknown): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  if (!(await startOpen())) return { ok: false, error: OFF };
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: LOGGED_OUT_SAVE };
  const said = z.object({ title: z.string().trim().min(1).transform((t) => t.slice(0, LIMITS.titleChars)), fileIds: z.array(z.uuid()).min(1).max(20) }).safeParse(raw);
  if (!said.success) return { ok: false, error: "We couldn't read that." };
  const store = getStore();
  try {
    const plan = await getPlan(user.id);
    const room = canCreateExhbt(plan, await store.listExhbts(user.id));
    if (!room.ok) return { ok: false, error: room.reason };
    await startPageOnNew(user.id);
    const id = await store.createExhbt(user.id, { ...emptyDoc(), title: said.data.title });
    const after = canCreateExhbt(plan, (await store.listExhbts(user.id)).filter((e) => e.id !== id));
    if (!after.ok) {
      await store.deleteExhbt(id, user.id);
      return { ok: false, error: after.reason };
    }
    // Only their own files that are in no project yet: the store looks.
    await store.attachFiles(user.id, id, said.data.fileIds);
    revalidatePath("/portfolio");
    return { ok: true, id };
  } catch (e) {
    console.error("keeping the start's file failed", (e as Error).message);
    return { ok: false, error: "We couldn't save your file just now. It's still in this browser. Try again in a moment." };
  }
}
