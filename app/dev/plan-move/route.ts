import { NextResponse, type NextRequest } from "next/server";
import { cancelStandInOn } from "@/lib/account-delete";
import { getCurrentUser, safeNext } from "@/lib/auth";
import { PRICE_PENCE } from "@/lib/entitlements";
import { plusYear } from "@/lib/plan-facts";
import { standInPlans } from "@/lib/plan-move-server";
import { getStore, isSupabaseConfigured } from "@/lib/store";
import { priceForPlan, type Stripe } from "@/lib/stripe";

export const dynamic = "force-dynamic";

/**
 * Development and tests only (EXHBT_STRIPE_CANCEL_TEST=1, no Supabase): gives the signed-in dev user a plan that Stripe's stand-in
 * (lib/plan-move-server.ts) knows, so that moving from Premium to Max can be looked at without Stripe (decision 0068).
 *   /dev/plan-move?bought=2             Premium, bought two days ago for its price. &plan=max for Max.
 *   ...&paid=450&status=past_due        what they paid in pence, and how the plan stands at Stripe and here
 *   ...&stripe=away                     Stripe doesn't answer
 *   ...&next=/account/billing           where to go then
 * Asked again, it changes the same plan.
 */
export async function GET(req: NextRequest) {
  if (!cancelStandInOn(isSupabaseConfigured())) return new NextResponse("Not found", { status: 404 });
  const user = await getCurrentUser();
  if (!user) return new NextResponse("Sign in first", { status: 401 });
  const q = req.nextUrl.searchParams;
  const plan = q.get("plan") === "max" ? "max" : "premium", status = q.get("status") ?? "active", paid = Number(q.get("paid") ?? PRICE_PENCE[plan]);
  const from = new Date(Date.now() - Number(q.get("bought") ?? 0) * 86_400_000).toISOString(), to = plusYear(from);
  const id = `sub_dev_${user.id}`, customer = `cus_dev_${user.id}`, seconds = (at: string) => Math.floor(Date.parse(at) / 1000);
  await getStore().upsertSubscription({ userId: user.id, plan, status, customerId: customer, subscriptionId: id, renewsAt: to, lastEventAt: null });
  standInPlans().set(id, {
    id,
    object: "subscription",
    status,
    customer,
    metadata: { user_id: user.id, plan },
    items: { data: [{ price: { id: priceForPlan(plan) }, current_period_start: seconds(from), current_period_end: seconds(to) }] },
    latest_invoice: { id: `in_dev_${user.id}`, object: "invoice", status: status === "past_due" ? "open" : "paid", total: paid },
  } as unknown as Stripe.Subscription);
  if (q.get("stripe") === "away") standInPlans().delete(id);
  return NextResponse.redirect(new URL(safeNext(q.get("next"), "/account/billing"), req.nextUrl.origin));
}
