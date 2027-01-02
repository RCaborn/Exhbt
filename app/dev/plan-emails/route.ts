import { NextResponse, type NextRequest } from "next/server";
import { planEndedEmail, planReminderEmail, planRenewedEmail } from "@/lib/email/templates/plan-notices";
import { planStartedEmail } from "@/lib/email/templates/plan-started";
import { PRICE_PENCE } from "@/lib/entitlements";
import { soldFeatures } from "@/lib/plan-notices-server";

export const dynamic = "force-dynamic";

/**
 * Development and tests only: each email about a paid plan as it looks (decision 0066), for a plan that began on 3 January 2027.
 * Nothing is sent.
 *   /dev/plan-emails                                    the list
 *   /dev/plan-emails?show=<one>&plan=premium|max        that one; &as=text for its plain text, &seller=test with a made-up seller
 */
export async function GET(req: NextRequest) {
  if (process.env.NODE_ENV === "production") return new NextResponse("Not found", { status: 404 });
  const q = req.nextUrl.searchParams;
  const plan = q.get("plan") === "max" ? "max" : "premium";
  const { origin } = req.nextUrl;
  const links = { billingUrl: `${origin}/account/billing`, termsUrl: `${origin}/legal/terms#cancelling`, privacyUrl: `${origin}/legal/privacy`, logoUrl: `${origin}/brand/exhbt-mark.png` };
  const seller = q.get("seller") === "test" ? { name: "Test Seller", address: "1 Test Street" } : undefined;
  const of = { plan, links, seller } as const;
  const pence = PRICE_PENCE[plan];
  // Max in place of a Premium bought two days before (decision 0068), so always Max.
  const move = { left: 896, days: 363, of: 365, paid: 900 };
  const [began, first, second] = ["2027-01-03T10:00:00Z", "2028-01-03T10:00:00Z", "2029-01-03T10:00:00Z"];
  const all = {
    started: planStartedEmail({ ...of, startedAt: began, renewsAt: first, features: await soldFeatures() }),
    "started-with-a-discount": planStartedEmail({ ...of, startedAt: began, renewsAt: first, pence: pence / 2, features: await soldFeatures() }),
    moved: planStartedEmail({ ...of, plan: "max", startedAt: began, renewsAt: first, pence: PRICE_PENCE.max - move.left, features: await soldFeatures(), move }),
    "moved-money-on-its-way": planStartedEmail({ ...of, plan: "max", startedAt: began, renewsAt: first, pence: PRICE_PENCE.max - move.left, features: await soldFeatures(), move: { ...move, pending: true } }),
    "moved-and-ended-in-the-first-days": planEndedEmail({ ...of, plan: "max", endsAt: first, stopped: false, paidAt: began, cameOff: move.left }),
    reminder: planReminderEmail({ ...of, renewsAt: first, pence }),
    "reminder-again": planReminderEmail({ ...of, renewsAt: second, pence, last: { pence: pence - 200, at: first } }),
    renewed: planRenewedEmail({ ...of, renewedAt: first, pence }),
    "renewed-card-refused": planRenewedEmail({ ...of, renewedAt: first, pence, failed: true }),
    "renewed-sent-late": planRenewedEmail({ ...of, renewedAt: first, pence, told: "2028-01-05" }),
    ended: planEndedEmail({ ...of, endsAt: first, stopped: false }),
    "ended-with-a-university": planEndedEmail({ ...of, endsAt: first, stopped: false, next: "institutional" }),
    "ended-at-once-with-a-university": planEndedEmail({ ...of, endsAt: "2027-01-08T10:00:00Z", stopped: true, next: "institutional" }),
    "ended-with-another-plan": planEndedEmail({ ...of, endsAt: first, stopped: false, next: plan === "max" ? "premium" : "max" }),
    "ended-at-once-with-another-plan": planEndedEmail({ ...of, endsAt: "2027-01-08T10:00:00Z", stopped: true, next: plan === "max" ? "premium" : "max" }),
    "ended-in-the-first-days": planEndedEmail({ ...of, endsAt: first, stopped: false, paidAt: began }),
    "ended-at-once": planEndedEmail({ ...of, endsAt: "2027-01-08T10:00:00Z", stopped: true, paidAt: began }),
    "ended-card-refused": planEndedEmail({ ...of, endsAt: second, stopped: false, owed: { until: "2028-01-17" } }),
    "ended-unpaid": planEndedEmail({ ...of, endsAt: "2028-01-24T10:00:00Z", stopped: true, why: "unpaid" }),
    "ended-with-the-account": planEndedEmail({ ...of, endsAt: "2027-05-08T10:00:00Z", stopped: true, why: "account" }),
  };
  const show = q.get("show");
  if (!show || !Object.hasOwn(all, show)) return NextResponse.json(Object.fromEntries(Object.entries(all).map(([k, m]) => [k, m.subject])));
  const one = all[show as keyof typeof all];
  return q.get("as") === "text"
    ? new NextResponse(`Subject: ${one.subject}\n\n${one.text}`, { headers: { "Content-Type": "text/plain; charset=utf-8" } })
    : new NextResponse(one.html, { headers: { "Content-Type": "text/html; charset=utf-8" } });
}
