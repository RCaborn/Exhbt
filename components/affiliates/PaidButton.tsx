"use client";

import { useActionState } from "react";
import { paidAction, type Told } from "@/app/(app)/admin/affiliates/actions";
import { Button } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";

/** Marks exactly what `shown` holds as paid. Pressed second, it says who was first. `to`: the one person it is for, where a page has several buttons. */
export function PaidButton({ shown, label, to }: { shown: string; label: string; to?: string }) {
  const [told, act, busy] = useActionState<Told, FormData>(paidAction, null);
  return (
    <form action={act} className="aff-paid flex flex-col items-start gap-4">
      {told && !told.ok && <Notice status="error" title={told.say} />}
      <input type="hidden" name="shown" value={shown} />
      <Button type="submit" variant={to ? "secondary" : "primary"} size={to ? "sm" : "lg"} loading={busy} label={to ? `${label}, ${to}` : undefined}>
        {label}
      </Button>
    </form>
  );
}
