import "server-only";
import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { LOGGED_OUT_SAVE } from "@/lib/auth-errors";
import { startLayout, StartAnswersSchema, type StartWrote } from "@/lib/start-save";
import { startOpen } from "@/lib/start-switch-server";
import { getStore } from "@/lib/store";

/*
 * What saving the start's answers does. Its server action (saveStartAction in actions.ts) and the tests' own route
 * (/dev/start) both call it here: a route must never import a file of server actions (scripts/check-actions.mjs).
 */

const OFF = "This isn't available yet.";
const NOT_SAVED = "We couldn't save your answers just now. They're still in this browser. Try again in a moment.";

export type StartSaved = { ok: true; wrote: StartWrote } | { ok: false; error: string };

/**
 * Puts the start's answers on the account: { name?, aim?, studyLine? }. Each goes in only where the account has none, so
 * somebody who signs in to an account they already have keeps what is on it. The answer says what was written. The job
 * or industry is private (lib/aim.ts), and never goes in "Looking for", which visitors read.
 */
export async function saveStart(raw: unknown): Promise<StartSaved> {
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
