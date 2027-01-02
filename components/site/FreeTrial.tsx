"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { startTrialAction } from "@/app/(app)/account/trial-actions";
import { Button } from "@/components/ui/Button";
import type { TrialAnswer } from "@/lib/trial-server";
import { NO_CARD, TRIAL_FAILED, TRY_IT, UNSAVED } from "@/lib/trial-words";

/**
 * The free trial (decision 0069) for the parts drawn in the browser, as PaymentsOpen is for paying: whether this person can start one,
 * as the app's layout read it for this request, the way to start it, and the last day of one started since the page was opened.
 * Outside the app's pages there is none.
 */
type Trial = { offered: boolean; started: string | null; start: () => Promise<TrialAnswer> };
const TrialContext = createContext<Trial>({ offered: false, started: null, start: async () => ({ ok: false, reason: TRIAL_FAILED }) });
export const useTrial = () => useContext(TrialContext);

/** `start`: another way to start it, for a page that has something to do first. */
export function FreeTrial({ offered, start = startTrialAction, children }: { offered: boolean; start?: () => Promise<TrialAnswer>; children: ReactNode }) {
  const [started, setStarted] = useState<string | null>(null);
  const trial = useMemo<Trial>(
    () => ({
      // The page that is drawn again after a start says so too; this is for the moment between.
      offered: offered && !started,
      started,
      start: async () => {
        const answer = await start().catch((): TrialAnswer => ({ ok: false, reason: TRIAL_FAILED }));
        if (answer.ok) setStarted(answer.last);
        return answer;
      },
    }),
    [offered, started, start],
  );
  return <TrialContext value={trial}>{children}</TrialContext>;
}

/**
 * For the two builders of a page. A plan changes which projects they arrange, and they keep their own copy of that from when they were
 * opened, so the page is loaded anew once the trial has started, after `settle` has sent what was typed. It says whether it all went.
 */
export function TrialThenReload({ settle, children }: { settle: () => Promise<boolean>; children: ReactNode }) {
  const { offered } = useTrial();
  const start = useCallback(async (): Promise<TrialAnswer> => {
    if (!(await settle())) return { ok: false, reason: UNSAVED };
    const answer = await startTrialAction(false);
    if (answer.ok) window.location.reload();
    return answer;
  }, [settle]);
  return (
    <FreeTrial offered={offered} start={start}>
      {children}
    </FreeTrial>
  );
}

/**
 * The button, what it costs, and why it didn't work if it didn't. `beside`: what stands next to the button. Draw it only while `offered`.
 * It is a button of its own and not a form, because an offer can stand inside one (components/username/UsernameForm.tsx).
 */
export function StartTrial({ label = TRY_IT, variant = "primary", size = "sm", beside, hint = NO_CARD }: { label?: string; variant?: "primary" | "secondary"; size?: "sm" | "md" | "lg"; beside?: ReactNode; hint?: string | null }) {
  const { start } = useTrial();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  return (
    <div data-trial-offer="">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Button
          type="button"
          variant={variant}
          size={size}
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            setProblem("");
            const answer = await start();
            if (!answer.ok) setProblem(answer.reason);
            setBusy(false);
          }}
        >
          {busy ? "Starting…" : label}
        </Button>
        {beside}
      </div>
      {hint && <p className="mt-2 text-sm text-graphite">{hint}</p>}
      {problem && (
        <p role="alert" className="mt-2 text-error">
          {problem}
        </p>
      )}
    </div>
  );
}
