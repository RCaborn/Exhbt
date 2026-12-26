import { ifReady } from "@/lib/affiliates-server";
import { getCurrentUser } from "@/lib/auth";
import { affiliateCard, qrCard } from "@/lib/og/affiliate-card";
import { affiliatesHere } from "@/lib/pages-here-server";
import { getStore } from "@/lib/store";

/** The picture an affiliate posts, and their QR code for a poster (?of=qr), each with "Ad" on it. Their own only: it is drawn from who is signed in. */
export async function GET(req: Request) {
  const user = (await affiliatesHere()) ? await getCurrentUser() : null;
  const mine = user && (await ifReady(getStore().getAffiliate(user.id)));
  if (!mine?.is) return new Response("Not found", { status: 404 });
  return new URL(req.url).searchParams.get("of") === "qr" ? qrCard(mine.is.name) : affiliateCard(mine.is.name);
}
