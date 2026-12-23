"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod/v4";
import { getCurrentUser, sendMagicLink } from "@/lib/auth";
import { LOGGED_OUT_SAVE } from "@/lib/auth-errors";
import { emailLimits } from "@/lib/login-limits-server";
import { startLayout, StartAnswersSchema, type StartWrote } from "@/lib/start-save";
import { startOpen } from "@/lib/start-switch-server";
import { getStore } from "@/lib/store";

const OFF = "This isn't available yet.";
const NOT_SAVED = "We couldn't save your answers just now. They're still in this browser. Try again in a moment.";

export type StartSaved = { ok: true; wrote: StartWrote } | { ok: false; error: string };

/**
 * Puts the start's answers on the account: { name?, aim?, studyLine? }. Each goes in only where the account has none, so
 * somebody who signs in to an account they already have keeps what is on it. The answer says what was written. The job
 * or industry is private (lib/aim.ts), and never goes in "Looking for", which visitors read.
 */
export async function saveStartAction(raw: unknown): Promise<StartSaved> {
  if (!(await startOpen())) return { ok: false, error: OFF };
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: LOGGED_OUT_SAVE };
  const answers = StartAnswersSchema.safeParse(raw);
  if (!answers.success) return { ok: false, error: answers.error.issues[0]?.message ?? "We couldn't read that." };

  const store = getStore();
  try {
    const [profile, exhbts] = await Promise.all([store.getOwnPortfolioProfile(user.id), store.listExhbts(user.id)]);
    const name = Boolean(answers.data.name) && !profile.name;
    const { layout, wrote } = startLayout(profile.layout, profile.aim, answers.data);
    if (name) await store.updatePortfolioProfile(user.id, { name: answers.data.name });
    if (wrote.aim || wrote.studies) {
      await store.savePortfolioLayout(user.id, {
        layout,
        featuredExhbtId: profile.featuredExhbtId,
        hiddenIds: exhbts.filter((e) => e.hiddenOnPortfolio).map((e) => e.id),
        order: [...exhbts].sort((a, b) => a.position - b.position).map((e) => e.id),
      });
    }
    // Both writes are plain updates, which change nothing and say nothing when the account has no profile row yet. So
    // read it back, and say "saved" only of what is there.
    if (name || wrote.aim || wrote.studies) {
      const now = await store.getOwnPortfolioProfile(user.id);
      const kept = (!name || now.name === answers.data.name) && (!wrote.aim || now.aim === answers.data.aim) && (!wrote.studies || now.layout.tiles.education?.lines[0] === answers.data.studyLine);
      if (!kept) return { ok: false, error: NOT_SAVED };
      revalidatePath("/portfolio");
    }
    return { ok: true, wrote: { name, ...wrote } };
  } catch (e) {
    console.error("saving the start's answers failed", (e as Error).message);
    return { ok: false, error: NOT_SAVED };
  }
}

/** Where the emailed link comes back to: the start, ready to build. */
const BACK_TO_START = "/build?step=make";

/** `devLink`: in development only, where no email is sent, the link itself. */
export type StartEmailed = { ok: true; devLink?: string } | { ok: false; error: string };

/**
 * Emails a link to log in with that comes back to the start. The same email and the same limits as "Email me a link"
 * (requestLink, app/(app)/login/actions.ts), and the same answer whether or not the address has an account; but it
 * answers where it was asked instead of going to "Check your email", because the person's file is in this page.
 */
export async function emailStartLinkAction(address: string): Promise<StartEmailed> {
  if (!(await startOpen())) return { ok: false, error: OFF };
  const email = z.email().safeParse(String(address ?? "").trim().toLowerCase());
  if (!email.success) return { ok: false, error: "Type an email address, like alex@example.com." };
  const refused = await emailLimits(email.data);
  if (refused) return { ok: false, error: refused.error };
  try {
    return { ok: true, ...(await sendMagicLink(email.data, BACK_TO_START)) };
  } catch (e) {
    console.error("the start's sign-in email failed", (e as Error).message);
    return { ok: false, error: "We couldn't send the email just now. Your answers are safe in this browser. Try again in a minute." };
  }
}
