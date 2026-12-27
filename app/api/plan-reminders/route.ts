import { NextResponse } from "next/server";
import { byTheClock } from "@/lib/clock";
import { noticeDeps } from "@/lib/plan-notices-server";
import { sendReminders } from "@/lib/plan-reminders";
import { getStore } from "@/lib/store";
import { isStripeConfigured, stripe } from "@/lib/stripe";

export const dynamic = "force-dynamic";

/** The reminders before a plan renews (lib/plan-reminders.ts), for the Worker's own clock (lib/clock.ts). To anybody else there is no such page. */
export async function POST(req: Request) {
  if (!byTheClock(req.headers)) return notThere();
  if (!isStripeConfigured()) return NextResponse.json({ stripe: "not set up" });
  try {
    return NextResponse.json(await sendReminders({ ...noticeDeps(), store: getStore(), stripe: stripe() }));
  } catch (e) {
    console.error(`[plans] the reminders' job failed: ${e instanceof Error ? e.message : "unknown error"}`);
    return NextResponse.json({ error: "The reminders could not be sent" }, { status: 500 });
  }
}

const notThere = () => new NextResponse("Not found", { status: 404 });
export const GET = notThere;
