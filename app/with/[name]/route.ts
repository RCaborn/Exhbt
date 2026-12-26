import { NextResponse, type NextRequest } from "next/server";
import { linkOpened } from "@/lib/affiliates-server";
import { affiliatesSwitch } from "@/lib/affiliates-switch-server";
import { carry } from "@/lib/with";

export const dynamic = "force-dynamic";

/**
 * An affiliate's link, /with/<name> (decision 0062). It goes to Home with the name in the address, and sets no cookie. A
 * name nobody has, or one that is closed, goes to Home with nothing. Not there at all while the switch is off.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ name: string }> }) {
  if (!(await affiliatesSwitch())) return new NextResponse("Not found", { status: 404 });
  const sender = await linkOpened((await params).name.toLowerCase());
  const res = NextResponse.redirect(new URL(carry("/", sender?.name ?? null), req.url), 307);
  res.headers.set("Cache-Control", "no-store");
  res.headers.set("X-Robots-Tag", "noindex");
  return res;
}
