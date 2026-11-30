"use client";

import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { usePaymentsOpen } from "@/components/site/PaymentsOpen";
import { BILLING_PERIOD, PLAN_NAMES, PRICES, type Plan } from "@/lib/entitlements";
import { PAYMENTS_NOT_OPEN } from "@/lib/payments";

/**
 * The upgrade offer, shown only where a plan limit has just stopped something (publishing on
 * Free, the plan full, drafts used up). One sentence saying why, one button to billing, and a
 * link to compare plans. Wording comes from the plan rules (lib/plan-rules.ts, lib/drafting.ts)
 * and figures from lib/entitlements.ts; nothing here repeats a count.
 *
 * Without `upgradeTo` (already on the biggest plan) there's nothing to sell, so only the reason shows.
 * While payments aren't open (the app's layout says so, components/site/PaymentsOpen.tsx) there is no
 * price and no button: the reason, then that payments aren't open, and the link to compare plans.
 */
export function UpgradePrompt({
  reason,
  upgradeTo,
  tone = "plain",
  primary = true,
  className = "",
}: {
  reason: string;
  upgradeTo?: Plan;
  /** False where the screen already has its own primary button (the editor's Publish). */
  primary?: boolean;
  /** "alert" for a refusal the person just hit (red, announced); "plain" for a standing notice. */
  tone?: "plain" | "alert";
  className?: string;
}) {
  const open = usePaymentsOpen();
  const price = upgradeTo ? PRICES[upgradeTo] : undefined;
  return (
    <div
      role={tone === "alert" ? "alert" : "status"}
      data-testid="upgrade-prompt"
      className={
        tone === "alert"
          ? `rounded-[var(--radius)] border border-error/40 bg-surface px-4 py-3 ${className}`
          : `rounded-[14px] border border-line bg-wash px-4 py-3 ${className}`
      }
    >
      <p className={tone === "alert" ? "text-error" : ""}>{reason}</p>
      {upgradeTo && !open && <p data-payments-closed="">{PAYMENTS_NOT_OPEN}</p>}
      {upgradeTo && (
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
          {open && (
            <Button href="/account/billing" variant={primary ? "primary" : "secondary"} size="sm">
              {`Upgrade to ${PLAN_NAMES[upgradeTo]}${price ? ` (${price} a ${BILLING_PERIOD})` : ""}`}
            </Button>
          )}
          <Link href="/pricing" className="link text-sm font-semibold text-ink">
            Compare plans
          </Link>
        </div>
      )}
    </div>
  );
}
