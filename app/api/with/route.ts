import { NextResponse, type NextRequest } from "next/server";
import { forgetSender, remember } from "@/lib/affiliates-server";
import { affiliatesSwitch } from "@/lib/affiliates-switch-server";
import { postedFromHere, safeNext } from "@/lib/safe-next";
import { carry, dropSender } from "@/lib/with";

/**
 * The answer to "Remember for 30 days that Maya sent me" (decision 0062): a plain form with `with` (the name in the link),
 * `yes` ("1" or "0", its two buttons) and `next` (the page it is on). Only "1" sets a cookie. "0" sets none, and takes out one
 * from an earlier Yes. Either way they go back to the page, and the name stays in its address.
 */
export async function POST(req: NextRequest) {
  if (!(await affiliatesSwitch())) return new NextResponse("Not found", { status: 404 });
  // Or an affiliate's own page could press Yes for whoever opens it.
  if (!postedFromHere(req.headers.get("origin"), new URL(req.url).host)) return new NextResponse("Not from here", { status: 403 });
  const form = await req.formData();
  const name = String(form.get("with") ?? "");
  try {
    if (form.get("yes") === "1") await remember(name);
    else await forgetSender();
  } catch (e) {
    console.error(`[affiliates] answer not kept: ${(e as Error).message}`);
  }
  const next = safeNext(String(form.get("next") ?? ""), "/");
  return NextResponse.redirect(new URL(carry(dropSender(next), /^[a-z0-9-]{3,20}$/.test(name) ? name : null), req.url), 303);
}
