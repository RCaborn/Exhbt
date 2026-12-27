import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { linkOpened } from "@/lib/affiliates-server";
import { affiliatesSwitch } from "@/lib/affiliates-switch-server";
import { carry } from "@/lib/with";

/**
 * Where an affiliate's link leads: to `to`, with the name in the address and no cookie. A name nobody has, or one that is closed,
 * goes there with nothing. Not there at all while the switch is off.
 */
export async function lead(req: NextRequest, name: string, to: string): Promise<NextResponse> {
  if (!(await affiliatesSwitch())) return new NextResponse("Not found", { status: 404 });
  const sender = await linkOpened(name.toLowerCase());
  const res = NextResponse.redirect(new URL(carry(to, sender?.name ?? null), req.url), 307);
  res.headers.set("Cache-Control", "no-store");
  res.headers.set("X-Robots-Tag", "noindex");
  return res;
}
