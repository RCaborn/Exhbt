import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { foundersList, ifReady, join, myAffiliate, saySender, senderOf } from "@/lib/affiliates-server";
import { getCurrentUser } from "@/lib/auth";
import { AFFILIATE_PENCE, PRICE_PENCE } from "@/lib/entitlements";
import { getStore, isSupabaseConfigured } from "@/lib/store";

export const dynamic = "force-dynamic";

/**
 * Development only: affiliates without their pages, for the person logged in. GET says how they stand: who sent them, their own
 * link, and, for an admin, who is to be paid. ?join=<name> joins first, and ?sender=<name> says who sent them, as Billing does.
 * ?sales=40,33,9:samecard makes a student of theirs who paid so many days ago, each with a word for the stand-in for Stripe
 * (lib/affiliates-server.ts) or "paid" for one we have paid out. ?opened= and ?started= add to the counts of their link.
 * ?day=2027-01-02 makes it that day on the dashboard and the founders' list, for this browser.
 * Disabled with Supabase or in production.
 */
export async function GET(req: NextRequest) {
  if (isSupabaseConfigured() || process.env.NODE_ENV === "production") return new NextResponse("Not found", { status: 404 });
  const user = await getCurrentUser();
  if (!user) return new NextResponse("Log in first", { status: 401 });
  const q = req.nextUrl.searchParams;
  if (q.has("day")) (await cookies()).set("exhbt-dev-day", q.get("day")!, { path: "/" });
  const said = q.has("join") ? await join(user.id, { name: q.get("join"), adult: true, ad: true, visa: false }) : q.has("sender") ? await saySender(user.id, q.get("sender")) : null;
  const store = getStore();
  const sales = (q.get("sales") ?? "").split(",").filter(Boolean);
  for (const [i, sale] of sales.entries()) {
    const [ago, word = ""] = sale.split(":"), buyer = `dev-buyer-${crypto.randomUUID()}@example.com`;
    await store.setReferrer(buyer, user.id);
    await store.earnReferral(buyer, { at: new Date(Date.now() - Number(ago) * 86_400_000).toISOString(), customerId: `cus_${word}_${crypto.randomUUID()}`, pence: PRICE_PENCE.premium, reward: AFFILIATE_PENCE, plan: i % 2 ? "max" : "premium" });
    if (word === "paid") await store.payAffiliates(user.id, [{ id: (await store.getReferral(buyer))!.id, ref: "EXHBT 7KQ2MX", off: false }]);
  }
  for (const [name, n] of [["affiliate_opened", q.get("opened")], ["affiliate_started", q.get("started")]] as const) for (let i = 0; i < Number(n ?? 0); i++) await store.logEvent(name, user.id);
  return NextResponse.json({
    userId: user.id,
    said,
    row: await getStore().getReferral(user.id),
    sender: await senderOf(user.id),
    mine: await myAffiliate(user.id),
    list: (await getStore().isAdmin(user.id)) ? (await ifReady(foundersList(user.id)))?.is : undefined,
  });
}
