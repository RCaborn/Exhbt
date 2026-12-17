import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getStore } from "@/lib/store";

/**
 * The places an upgrade link may name in ?from=. The route was made for the roadmap result's upgrade prompt
 * (?from=roadmap); nothing else ever linked here. Anything not on the list, or no from at all, is recorded as "other",
 * so a typed address can't put its own words in the usage events. Billing records its own clicks (from: "billing", in
 * app/(app)/account/billing/actions.ts), so "billing" sent here is "other" too.
 */
const FROM = new Set(["roadmap"]);

/** Records an upgrade click, then sends the visitor to pricing. */
export async function GET(req: NextRequest) {
  const asked = new URL(req.url).searchParams.get("from");
  const from = asked !== null && FROM.has(asked) ? asked : "other";
  const user = await getCurrentUser();
  await getStore().logEvent("upgrade_clicked", user?.id ?? null, { from });
  return NextResponse.redirect(new URL("/pricing", req.url), 303);
}
