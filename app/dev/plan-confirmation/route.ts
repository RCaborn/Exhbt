import { NextResponse, type NextRequest } from "next/server";
import { siteOrigin } from "@/lib/auth";
import { isEmailConfigured, outbox, sendEmail } from "@/lib/email/send";
import { tellStarted } from "@/lib/plan-notices";
import { getStore, isSupabaseConfigured, memorySnapshot } from "@/lib/store";

export const dynamic = "force-dynamic";

/**
 * Development and tests only (no Supabase, no email provider, not production): runs the confirmation of a new plan
 * (lib/plan-notices.ts) with a sender that works, fails or never answers. The webhook's own sender can't be made to
 * fail here, and what is recorded then is what this is for (e2e/phase2-billing.spec.ts).
 *   /dev/plan-confirmation?tag=<tag>&send=works|fails|hangs   for dev-confirm-<tag>@example.com and the subscription sub_dev_<tag>
 *   ...&address=none                                         for an account with no email address
 * Returns the result, the account's plan_confirmation_emailed and plan_confirmation_failed events (their props, without
 * the claim token) and how many confirmations the outbox holds for the address. A sender that never answers is given
 * 200 ms, not the webhook's 4 s.
 */
export async function GET(req: NextRequest) {
  if (isSupabaseConfigured() || isEmailConfigured() || process.env.NODE_ENV === "production") {
    return new NextResponse("Not found", { status: 404 });
  }
  const q = req.nextUrl.searchParams;
  const tag = (q.get("tag") ?? "").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 24);
  const send = q.get("send");
  if (!tag || (send !== "works" && send !== "fails" && send !== "hangs")) {
    return new NextResponse("Say a tag, and send=works, fails or hangs", { status: 400 });
  }
  const email = `dev-confirm-${tag}@example.com`;
  // Development ids are dev-<email> (app/auth/dev), and the in-memory store finds no address for any other.
  const userId = q.get("address") === "none" ? `no-address-${tag}` : `dev-${email}`;
  const sender =
    send === "works"
      ? sendEmail
      : send === "fails"
        ? async () => {
            throw new Error("The development sender refused it");
          }
        : () => new Promise<never>(() => {});
  const result = await tellStarted(
    { store: getStore(), send: sender, origin: siteOrigin, limitMs: send === "hangs" ? 200 : 4_000 },
    { userId, plan: "premium", subscription: `sub_dev_${tag}`, startedAt: new Date().toISOString(), renewsAt: null },
  );
  const events = (memorySnapshot()?.events ?? []).filter((e) => e.userId === userId);
  const props = (name: string) =>
    events.filter((e) => e.name === name).map((e) => Object.fromEntries(Object.entries(e.props).filter(([k]) => k !== "claim")));
  return NextResponse.json({
    result,
    emailed: props("plan_confirmation_emailed"),
    failed: props("plan_confirmation_failed"),
    emails: outbox().filter((m) => m.to === email && /plan has started$/.test(m.subject)).length,
  });
}
