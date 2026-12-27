import { ifReady } from "@/lib/affiliates-server";
import { getCurrentUser } from "@/lib/auth";
import { qrCard } from "@/lib/og/affiliate-card";
import { affiliatesHere } from "@/lib/pages-here-server";
import { getStore } from "@/lib/store";

/** An affiliate's QR code to print (?of=qr), with "Ad" on it. Their own only: it is drawn from who is signed in. Their pictures are the kit's (/affiliates/kit). */
export async function GET(req: Request) {
  const user = new URL(req.url).searchParams.get("of") === "qr" && (await affiliatesHere()) ? await getCurrentUser() : null;
  const mine = user && (await ifReady(getStore().getAffiliate(user.id)));
  if (!mine?.is) return new Response("Not found", { status: 404 });
  return qrCard(mine.is.name);
}
