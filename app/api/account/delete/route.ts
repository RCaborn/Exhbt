import { NextResponse, type NextRequest } from "next/server";
import { cancelPlans, cancelStandInOn, standInCancel } from "@/lib/account-delete";
import { owedTo } from "@/lib/affiliates-server";
import { DEV_USER_COOKIE, getCurrentUser, supabaseServer } from "@/lib/auth";
import { affiliatesHere } from "@/lib/pages-here-server";
import { publicStripeReason } from "@/lib/payments";
import { getStore, isSupabaseConfigured, LIVE_SUBSCRIPTION_STATUSES } from "@/lib/store";
import { isStripeConfigured, stripe } from "@/lib/stripe";
import { deleteAllFiles } from "@/lib/uploads";

/**
 * Where the person goes next. The form's script asks for JSON (DeleteAccountForm), so it can take this browser's copies
 * of unsent work out once the account has gone and leave them when it hasn't; a post without script is redirected there.
 */
function goTo(req: NextRequest, to: string, deleted = false) {
  if (req.headers.get("accept")?.includes("application/json")) return NextResponse.json({ deleted, to });
  return NextResponse.redirect(new URL(to, req.url), 303);
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return goTo(req, "/login");
  const form = await req.formData();
  if (form.get("confirm") !== "yes") return goTo(req, "/account");
  // Money still to come from affiliates goes with the account, so the page says how much, and the form comes back with `owed`.
  if (form.get("owed") !== "yes" && (await affiliatesHere()) && (await owedTo(user.id)) > 0) return goTo(req, "/account?delete=owed#delete");

  // A paid plan is cancelled in Stripe before anything is deleted: with the account gone, nobody could stop it renewing.
  // If one can't be cancelled, nothing is deleted and the account page says what to do (lib/account-delete.ts). In the
  // e2e tests a recorded stand-in cancels instead, so no test calls Stripe.
  const store = getStore();
  const standIn = cancelStandInOn(isSupabaseConfigured());
  const plans = await cancelPlans(await store.listSubscriptions(user.id), {
    liveStatuses: LIVE_SUBSCRIPTION_STATUSES,
    stripeReady: standIn || isStripeConfigured(),
    cancel: standIn ? standInCancel : (id) => stripe().subscriptions.cancel(id, undefined, { timeout: 20_000 }),
  });
  if (!plans.ok) {
    // Stripe's words with any key-shaped text taken out: a Stripe error can carry the request, and that carries the key.
    console.error(`[account] delete stopped, nothing deleted: subscription ${plans.failed} not cancelled: ${publicStripeReason(plans.why) ?? "no reason given"}`);
    // "missing": Stripe has no record of the plan, so trying again can't help and the page asks the person to email us.
    // "plan": any other failure, which a later try may get past.
    return goTo(req, `/account?delete=${plans.missing ? "missing" : "plan"}#delete`);
  }

  // Stored files first: the database cascade removes their records, and with them the paths.
  await deleteAllFiles(user.id);
  await store.deleteUserData(user.id, user.email);
  const res = goTo(req, "/?deleted=1", true);
  if (isSupabaseConfigured()) await (await supabaseServer()).auth.signOut();
  else res.cookies.delete(DEV_USER_COOKIE);
  return res;
}
