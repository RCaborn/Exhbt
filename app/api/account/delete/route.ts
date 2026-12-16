import { NextResponse, type NextRequest } from "next/server";
import { cancelPlans } from "@/lib/account-delete";
import { DEV_USER_COOKIE, getCurrentUser, supabaseServer } from "@/lib/auth";
import { publicStripeReason } from "@/lib/payments";
import { getStore, isSupabaseConfigured, LIVE_SUBSCRIPTION_STATUSES } from "@/lib/store";
import { isStripeConfigured, stripe } from "@/lib/stripe";
import { deleteAllFiles } from "@/lib/uploads";

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.redirect(new URL("/login", req.url), 303);
  const form = await req.formData();
  if (form.get("confirm") !== "yes") return NextResponse.redirect(new URL("/account", req.url), 303);

  // A paid plan is cancelled in Stripe before anything is deleted: with the account gone, nobody could stop it renewing.
  // If one can't be cancelled, nothing is deleted and the account page says what to do (lib/account-delete.ts).
  const store = getStore();
  const plans = await cancelPlans(await store.listSubscriptions(user.id), {
    liveStatuses: LIVE_SUBSCRIPTION_STATUSES,
    stripeReady: isStripeConfigured(),
    cancel: (id) => stripe().subscriptions.cancel(id, undefined, { timeout: 20_000 }),
  });
  if (!plans.ok) {
    // Stripe's words with any key-shaped text taken out: a Stripe error can carry the request, and that carries the key.
    console.error(`[account] delete stopped, nothing deleted: subscription ${plans.failed} not cancelled: ${publicStripeReason(plans.why) ?? "no reason given"}`);
    return NextResponse.redirect(new URL("/account?delete=plan#delete", req.url), 303);
  }

  // Stored files first: the database cascade removes their records, and with them the paths.
  await deleteAllFiles(user.id);
  await store.deleteUserData(user.id, user.email);
  const res = NextResponse.redirect(new URL("/?deleted=1", req.url), 303);
  if (isSupabaseConfigured()) await (await supabaseServer()).auth.signOut();
  else res.cookies.delete(DEV_USER_COOKIE);
  return res;
}
