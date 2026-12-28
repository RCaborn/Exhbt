import "server-only";
import { revalidatePath } from "next/cache";
import { cookies, headers } from "next/headers";
import { z } from "zod/v4";
import { getCurrentUser, sendMagicLink } from "@/lib/auth";
import { LOGGED_OUT_SAVE } from "@/lib/auth-errors";
import { NO_EMAIL, usedUp } from "@/lib/email/refused";
import { emptyDoc, LIMITS } from "@/lib/exhbt/blocks";
import { googleLoginOffered } from "@/lib/google-login-server";
import { emailLimits } from "@/lib/login-limits-server";
import { canCreateExhbt, getPlan } from "@/lib/plan";
import { ProfileDraftSchema } from "@/lib/portfolio-profile";
import { withRefresh } from "@/lib/refresh-note";
import { inAppBrowser } from "@/lib/start/in-app";
import { startLayout, StartAnswersSchema, type StartWrote } from "@/lib/start-save";
import { holdBuild, isBuildId, releaseBuild } from "@/lib/start-draft";
import { startForEveryone } from "@/lib/start-everyone-server";
import { startOpen } from "@/lib/start-switch-server";
import { backToBuild } from "@/lib/start-types";
import { getStore } from "@/lib/store";
import { startPageOnNew } from "@/lib/themes-here-server";
import { hangFirst } from "@/lib/tiles/first-hang";
import { TRY_START_COOKIE } from "@/lib/try-first";
import { asSender, carry } from "@/lib/with";

const OFF = "This isn’t available yet.";
const NOT_SAVED = "We couldn’t save your answers just now. They’re still in this browser. Try again in a moment.";

/*
 * What the start's server actions do (decision 0045). Each is asked for by its action (./actions.ts) and, in development,
 * by /dev/start. The work is here and not in the actions because a route must never hold a server action: a finished
 * build would send the page's own request to the route, which can't run it.
 */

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
  if (!answers.success) return { ok: false, error: answers.error.issues[0]?.message ?? "We couldn’t read that." };

  const store = getStore();
  try {
    const [profile, exhbts] = await Promise.all([store.getOwnPortfolioProfile(user.id), store.listExhbts(user.id)]);
    const name = Boolean(answers.data.name) && !profile.name;
    const { layout, wrote } = startLayout(profile.layout, profile.aim, answers.data);
    if (name) await store.updatePortfolioProfile(user.id, { name: answers.data.name });
    if (wrote.aim || wrote.studies) {
      await store.savePortfolioLayout(user.id, {
        // This save writes the whole of it, and startLayout knows nothing of the refresh's note (lib/refresh-note.ts).
        layout: withRefresh(layout, profile.refresh),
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

/**
 * Puts one of the suggested intros on their exhbt, because they pressed it (decision 0042). Only where there is no intro:
 * one they wrote themselves is never replaced from here. `ok` means the line is there now.
 */
export async function saveIntro(raw: unknown): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!(await startOpen())) return { ok: false, error: OFF };
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: LOGGED_OUT_SAVE };
  const line = ProfileDraftSchema.shape.bio.safeParse(raw);
  if (!line.success || !line.data) return { ok: false, error: line.error?.issues[0]?.message ?? "We couldn’t read that." };
  const store = getStore();
  const no = { ok: false as const, error: "We couldn’t save that line just now. Try again in a moment." };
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
 * everywhere else (createFromScratch, app/(app)/exhbts/[id]/actions.ts). One build makes one such project: pressed again
 * after an answer that was lost, or in a second tab, it gives back the one it made.
 */
export async function saveForLater(raw: unknown): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  if (!(await startOpen())) return { ok: false, error: OFF };
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: LOGGED_OUT_SAVE };
  const said = z.object({ title: z.string().trim().min(1).transform((t) => t.slice(0, LIMITS.titleChars)), fileIds: z.array(z.uuid()).min(1).max(20), buildId: z.uuid() }).safeParse(raw);
  if (!said.success) return { ok: false, error: "We couldn’t read that." };
  const { title, fileIds, buildId } = said.data;
  const store = getStore();
  const no = { ok: false as const, error: "We couldn’t save your file just now. It’s still in this browser. Try again in a moment." };
  let hold: string | null = null;
  try {
    hold = await holdBuild(user.id, buildId);
    if (!hold) return no;
    const made = (await store.latestEventWith("build_saved_for_later", user.id, "buildId", buildId))?.props.exhbtId;
    if (typeof made === "string" && (await store.getExhbt(made))?.userId === user.id) return { ok: true, id: made };
    const plan = await getPlan(user.id);
    const room = canCreateExhbt(plan, await store.listExhbts(user.id));
    if (!room.ok) return { ok: false, error: room.reason };
    await startPageOnNew(user.id);
    const id = await store.createExhbt(user.id, { ...emptyDoc(), title });
    const after = canCreateExhbt(plan, (await store.listExhbts(user.id)).filter((e) => e.id !== id));
    if (!after.ok) {
      await store.deleteExhbt(id, user.id);
      return { ok: false, error: after.reason };
    }
    await hangFirst(user.id, id);
    // Only their own files that are in no project yet: the store looks.
    await store.attachFiles(user.id, id, fileIds);
    await store.logEvent("build_saved_for_later", user.id, { exhbtId: id, buildId });
    revalidatePath("/portfolio");
    return { ok: true, id };
  } catch (e) {
    console.error("keeping the start's file failed", (e as Error).message);
    return no;
  } finally {
    if (hold) await releaseBuild(user.id, hold).catch(() => undefined);
  }
}

/**
 * Where the emailed link comes back to. While only an admin's pass opens the start (decision 0054) the pass goes in the
 * link too, because a phone may open the link in another browser, which has none.
 */
async function backWithPass(buildId: string): Promise<string> {
  const pass = (await startForEveryone()) === "off" ? (await cookies()).get(TRY_START_COOKIE)?.value : undefined;
  return `${backToBuild(buildId)}${pass ? `&${new URLSearchParams({ pass })}` : ""}`;
}

/** `devLink`: in development only, where no email is sent, the link itself. */
export type StartEmailed = { ok: true; devLink?: string } | { ok: false; error: string };

/**
 * Emails a link to log in with that comes back to the start. The same email and the same limits as "Email me a link"
 * (requestLink, app/(app)/login/actions.ts), and the same answer whether or not the address has an account; but it
 * answers where it was asked instead of going to "Check your email", because the person's file is in this page.
 * `buildId` goes round with the link, so it is their own answers that it opens; and so does `sender`, whoever sent them (decision 0062).
 */
export async function emailStartLink(address: unknown, buildId: unknown, sender?: unknown): Promise<StartEmailed> {
  if (!(await startOpen())) return { ok: false, error: OFF };
  const email = z.email().safeParse(String(address ?? "").trim().toLowerCase());
  if (!email.success) return { ok: false, error: "Type an email address, like alex@example.com." };
  if (!isBuildId(buildId)) return { ok: false, error: "We couldn’t read that." };
  const refused = await emailLimits(email.data);
  if (refused) return { ok: false, error: refused.error };
  try {
    return { ok: true, ...(await sendMagicLink(email.data, carry(await backWithPass(buildId), asSender(sender)), { start: true })) };
  } catch (e) {
    console.error("the start's sign-in email failed", (e as Error).message);
    // Google can't log anybody in inside another app, so the screen has no button for it there.
    if (usedUp(e)) return { ok: false, error: NO_EMAIL.start((await googleLoginOffered()) && !inAppBrowser((await headers()).get("user-agent") ?? "")) };
    return { ok: false, error: "We couldn’t send the email just now. Your answers are safe in this browser. Try again in a minute." };
  }
}
