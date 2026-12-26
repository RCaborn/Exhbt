"use client";

import "./sender.css";
import { useActionState } from "react";
import { saySenderAction } from "@/app/(app)/account/billing/actions";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/Field";
import { nameShown } from "@/lib/affiliates";
import { AFFILIATE_REWARD } from "@/lib/entitlements";

/**
 * Billing's line before paying (decision 0062): who sent them, with a way to change it, or a field for a name. Somebody who came
 * back another day by themselves types it here, so nobody's money is lost. It opens without a script.
 */
export function Sender({ name, canChange }: { name: string | null; canChange: boolean }) {
  const [wrong, act, busy] = useActionState(saySenderAction, null);
  if (!canChange) return name ? <p className="sender">Sent by <b>{nameShown(name)}</b></p> : null;
  return (
    <details className="sender" open={wrong ? true : undefined}>
      <summary>
        {name ? (
          <>
            <span>Sent by <b>{nameShown(name)}</b></span> <u>Change</u>
          </>
        ) : (
          <>
            <span>Did somebody send you?</span> <u>Say who</u>
          </>
        )}
      </summary>
      <form action={act}>
        <TextField name="sender" label="Their name, or their link" defaultValue={name ?? ""} hint={`They get ${AFFILIATE_REWARD} if you pay for a year. Your price is the same.${name ? " Leave it empty if nobody sent you." : ""}`} error={wrong ?? undefined} autoComplete="off" />
        <Button type="submit" size="sm" loading={busy}>Save</Button>
      </form>
    </details>
  );
}
