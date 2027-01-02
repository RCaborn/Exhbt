"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/Button";
import { StartTrial, useTrial } from "@/components/site/FreeTrial";
import { usePaymentsOpen } from "@/components/site/PaymentsOpen";
import { PLAN_NAMES, priceEach, TRIAL_PLAN, type Plan } from "@/lib/entitlements";
import { PAYMENTS_NOT_OPEN } from "@/lib/payments";
import { trialStarted } from "@/lib/trial-words";

/**
 * The upgrade offer, shown only where a plan limit has just stopped something (publishing on
 * Free, the plan full, drafts used up). One sentence saying why, one button to billing, and a
 * link to compare plans. Wording comes from the plan rules (lib/plan-rules.ts, lib/drafting.ts)
 * and figures from lib/entitlements.ts; nothing here repeats a count.
 *
 * Without `upgradeTo` (already on the biggest plan) there's nothing to sell, so only the reason shows.
 * While payments aren't open (the app's layout says so, components/site/PaymentsOpen.tsx) there is no
 * price and no button: the reason, then that payments aren't open, and the link to compare plans.
 *
 * Where the offer is the plan the free trial is of, and this person can have one (components/site/FreeTrial.tsx, decision 0069), the
 * trial is the first button, whether or not anyone can pay, and the paid one steps down. Once they've started it here, an offer that
 * is still on the page says so and sells nothing: what stopped them can be tried again.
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
  const trial = useTrial();
  const price = upgradeTo ? priceEach(upgradeTo) : undefined;
  const offered = upgradeTo === TRIAL_PLAN && trial.offered;
  if (upgradeTo === TRIAL_PLAN && trial.started) return <TrialStarted last={trial.started} className={className} />;
  const links = (
    <>
      {open && upgradeTo && (
        <Button href="/account/billing" variant={primary && !offered ? "primary" : "secondary"} size="sm">
          {`Upgrade to ${PLAN_NAMES[upgradeTo]}${price ? ` (${price})` : ""}`}
        </Button>
      )}
      <Link href="/pricing" className="link text-sm font-semibold text-ink">
        Compare plans
      </Link>
    </>
  );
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
        <div className="mt-3">
          {offered ? <StartTrial variant={primary ? "primary" : "secondary"} beside={links} /> : <div className="flex flex-wrap items-center gap-x-4 gap-y-2">{links}</div>}
        </div>
      )}
    </div>
  );
}

/** In the offer's place once its button has worked. The focus comes here, because the button it was on has gone. */
function TrialStarted({ last, className }: { last: string; className: string }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (document.activeElement === document.body) box.current?.focus({ preventScroll: true });
  }, []);
  return (
    <div ref={box} tabIndex={-1} role="status" data-trial-started="" className={`rounded-[14px] border border-line bg-wash px-4 py-3 outline-none ${className}`}>
      <p>{trialStarted(last)}</p>
    </div>
  );
}
