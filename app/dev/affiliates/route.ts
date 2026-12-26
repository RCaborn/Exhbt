import { NextResponse, type NextRequest } from "next/server";
import { foundersList, ifReady, join, myAffiliate, saySender, senderOf } from "@/lib/affiliates-server";
import { getCurrentUser } from "@/lib/auth";
import { getStore, isSupabaseConfigured } from "@/lib/store";

export const dynamic = "force-dynamic";

/**
 * Development only: affiliates without their pages, for the person logged in. GET says how they stand: who sent them, their own
 * link, and, for an admin, who is to be paid. ?join=<name> joins first, and ?sender=<name> says who sent them, as Billing does.
 * Disabled with Supabase or in production.
 */
export async function GET(req: NextRequest) {
  if (isSupabaseConfigured() || process.env.NODE_ENV === "production") return new NextResponse("Not found", { status: 404 });
  const user = await getCurrentUser();
  if (!user) return new NextResponse("Log in first", { status: 401 });
  const q = req.nextUrl.searchParams;
  const said = q.has("join") ? await join(user.id, { name: q.get("join"), adult: true, ad: true, visa: false }) : q.has("sender") ? await saySender(user.id, q.get("sender")) : null;
  return NextResponse.json({
    userId: user.id,
    said,
    row: await getStore().getReferral(user.id),
    sender: await senderOf(user.id),
    mine: await myAffiliate(user.id),
    list: (await getStore().isAdmin(user.id)) ? (await ifReady(foundersList(user.id)))?.is : undefined,
  });
}
