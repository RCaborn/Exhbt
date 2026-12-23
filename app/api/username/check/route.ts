import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { countFromConnection } from "@/lib/connection-limit";
import { usernameClaimProblem } from "@/lib/hosts";
import { canClaimLink } from "@/lib/link-rules";
import { getPlan } from "@/lib/plan";
import { isPhase2Enabled } from "@/lib/site";
import { startOpen } from "@/lib/start-switch-server";
import { getStore } from "@/lib/store";

export type UsernameCheck = { ok: boolean; reason?: string };

const reply = (body: UsernameCheck | { error: string }, status = 200) =>
  NextResponse.json(body, { status, headers: { "cache-control": "no-store" } });

/**
 * The live availability check in the portfolio builder's address step. Signed in only. The person's
 * own current name, and their old name while it still redirects to them, count as available. On a
 * plan without a portfolio address (canClaimLink) every other name is refused, as the claim is.
 * On Free while the start is open, a first name is checked, under the start's own limit by connection:
 * an account costs nothing, so this must not be a way round it (app/api/build/link/route.ts).
 */
export async function GET(req: NextRequest) {
  if (!isPhase2Enabled()) return reply({ error: "Not found" }, 404);
  const user = await getCurrentUser();
  if (!user) return reply({ error: "Not signed in" }, 401);

  const name = (req.nextUrl.searchParams.get("name") ?? "").trim().toLowerCase();
  const problem = usernameClaimProblem(name);
  if (problem) return reply({ ok: false, reason: problem });

  const store = getStore();
  const plan = await getPlan(user.id);
  const open = await startOpen();
  // Read only where it decides something: a plan that can change its link is answered without it.
  const own = async () => (await store.getPortfolioProfile(user.id)).username;
  const verdict = canClaimLink(plan, open ? await own() : null, open);
  if (!verdict.ok && (await own()) !== name) return reply({ ok: false, reason: verdict.reason });
  if (verdict.ok && plan === "free" && !(await countFromConnection("build_link_checked"))) {
    return reply({ ok: false, reason: "That's a lot of names from this connection. Try again in an hour." });
  }
  const found = await store.lookupUsername(name);
  if (!found) return reply({ ok: true });
  if ("userId" in found) return reply(found.userId === user.id ? { ok: true } : { ok: false, reason: "That name is taken. Try another." });
  // A name in its 30-day redirect: free only to the person it still points to.
  return reply(found.redirectTo === (await own()) ? { ok: true } : { ok: false, reason: "That name is taken. Try another." });
}
