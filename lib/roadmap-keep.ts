import "server-only";
import { canView } from "./access";
import type { Plan } from "./entitlements";
import { getPlan } from "./plan";
import { ideasAllowed } from "./roadmap/ideas";
import { getStore } from "./store";

/** A `next` on its way back to one roadmap, as a roadmap's own links send it: /roadmap/<id>, with or without a view. */
const ROADMAP_PATH = /^\/roadmap\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(?:[/?#]|$)/i;

/**
 * Signing up, or logging in by Google or the email link, on the way back to /roadmap/<id> before its project-ideas gate
 * has an address: What next's "Log in" leads there. (The gate's own "Create an account" sends the gate first, which
 * gives the roadmap its address; components/roadmap/ProjectsGate.tsx.) That roadmap was made signed out, so only this
 * browser's cookie opens it, and the address may be confirmed somewhere else: with Supabase by a link that works on any
 * device, or by the email link. So the roadmap is given the address here, in the browser that holds it, and the first
 * sign-in as that address, wherever it happens, claims it (claimPendingRoadmaps).
 *
 * Only the roadmap `next` names, only when this browser holds it, and only one with no email and no owner yet: a roadmap
 * someone owns, or that the gate already gave an address, is never changed. An email on a roadmap opens its project
 * ideas (projectsUnlocked), so it goes on only where the gate would let it (ideasAllowed), on `userId`'s plan or Free
 * when there is no account yet. Otherwise the roadmap stays as it was, and its gate says why. Opening the ideas this way
 * is logged as the gate logs it (projects_unlocked), marked `via: "account"`. Called once the sign-up has worked. It
 * never throws, so it cannot turn an account that was made into "try again".
 */
export async function keepRoadmapFor(email: string, next: string, userId?: string): Promise<void> {
  try {
    const id = ROADMAP_PATH.exec(next)?.[1];
    if (!id) return;
    const store = getStore();
    const record = await store.getRoadmap(id);
    if (!record || record.userId || record.pendingEmail || !(await canView(record, null))) return;
    const plan: Plan = userId ? await getPlan(userId) : "free";
    if (!(await ideasAllowed(email, plan, record))) return;
    await store.attachPendingEmail(record.id, email);
    await store.logEvent("projects_unlocked", userId ?? null, { via: "account" });
  } catch (e) {
    console.error("keeping the roadmap for a sign-up failed", (e as Error).message);
  }
}
