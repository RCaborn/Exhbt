import "server-only";
import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { LOGGED_OUT_SAVE } from "@/lib/auth-errors";
import { countFromConnection, giveBack } from "@/lib/connection-limit";
import { ENTITLEMENTS, type Plan } from "@/lib/entitlements";
import { usernameClaimProblem } from "@/lib/hosts";
import { canClaimLink, FREE_KEEPS_ONE } from "@/lib/link-rules";
import { getPlan } from "@/lib/plan";
import { isPhase2Enabled } from "@/lib/site";
import { startOpen } from "@/lib/start-switch-server";
import { getStore } from "@/lib/store";
import { startPageOnNew } from "@/lib/themes-here-server";

/*
 * What claiming a username does. Its server action (claimUsernameAction in actions.ts) and the tests' own route
 * (/dev/start) both call it here: a route must never import a file of server actions (scripts/check-actions.mjs).
 */

/** Username claims (changes included) a person can make in an hour. */
const USERNAME_CLAIMS_PER_HOUR = 5;

/**
 * `why`, for the start at /build, only while its switch isn't off (decision 0045): somebody has the name or it is kept
 * back ("taken"), too many claims lately ("limit"), or they have a link already and Free can't change it ("has-one").
 */
export type UsernameState = { name?: string; error?: string; saved?: boolean; upgradeTo?: Plan; why?: "taken" | "limit" | "has-one" } | undefined;

/**
 * Claims or changes the username, on a paid plan, and on Free a first one while the start is open
 * (canClaimLink, lib/link-rules.ts). The old one redirects for 30 days (the store keeps it). A username someone already
 * has stays theirs on any plan.
 */
export async function claimUsername(form: FormData): Promise<UsernameState> {
  if (!isPhase2Enabled()) return { error: "This isn't available yet." };
  const user = await getCurrentUser();
  if (!user) return { error: LOGGED_OUT_SAVE };

  const name = String(form.get("username") ?? "").trim().toLowerCase();
  const store = getStore();
  const current = (await store.getPortfolioProfile(user.id)).username;
  if (current === name) return { name, saved: true };

  const [plan, start] = [await getPlan(user.id), await startOpen()];
  const why = (w: NonNullable<UsernameState>["why"]) => (start ? { why: w } : {});
  const verdict = canClaimLink(plan, current, start);
  if (!verdict.ok) return { name, error: verdict.reason, upgradeTo: verdict.upgradeTo, ...why("has-one") };

  const problem = usernameClaimProblem(name);
  if (problem) return { name, error: problem, ...why("taken") };

  // Rate limit: the user id stands in for the ipHash the event counter matches on.
  if ((await store.countRecentEvents("username_claimed", user.id, 1)) >= USERNAME_CLAIMS_PER_HOUR) {
    return { name, error: "You've changed your username several times in the last hour. Try again later.", ...why("limit") };
  }
  const claimed = ENTITLEMENTS[plan].publicPortfolio ? await store.claimUsername(user.id, name) : await claimOnFree(user.id, name);
  if (claimed === "limit") return { name, error: "That's today's limit for new links from this connection. Try again tomorrow.", ...why("limit") };
  if (claimed === "has-one") return { name, error: FREE_KEEPS_ONE, upgradeTo: "premium", ...why("has-one") };
  if (claimed === "taken") return { name, error: "That name is taken. Try another.", ...why("taken") };
  await startPageOnNew(user.id);
  await store.logEvent("username_claimed", user.id, { ipHash: user.id, changed: Boolean(current) });
  revalidatePath("/portfolio");
  revalidatePath("/exhbts");
  return { name, saved: true };
}

/**
 * A first name on Free. Accounts are cheap to make, so the names one connection may take in a day are counted
 * (lib/connection-limit.ts), before the claim, so that claims sent together can't pass the limit. One that got no name
 * is given back.
 */
async function claimOnFree(userId: string, name: string): Promise<"ok" | "taken" | "has-one" | "limit"> {
  const counted = await countFromConnection("username_claimed");
  if (!counted) return "limit";
  const claimed = await getStore().claimFirstUsername(userId, name);
  if (claimed !== "ok") await giveBack("username_claimed", counted);
  return claimed;
}
