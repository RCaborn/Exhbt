"use client";

import { useActionState } from "react";
import { paidAction, type Told } from "@/app/(app)/admin/affiliates/actions";
import { Button } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";

/** Marks exactly what `shown` holds as paid. Pressed second, it says who was first. */
export function PaidButton({ shown, label, second }: { shown: string; label: string; second?: boolean }) {
  const [told, act, busy] = useActionState<Told, FormData>(paidAction, null);
  return (
    <form action={act} className="mt-4 flex flex-col items-start gap-4">
      {told && !told.ok && <Notice status="error" title={told.say} />}
      <input type="hidden" name="shown" value={shown} />
      <Button type="submit" variant={second ? "secondary" : "primary"} size={second ? "md" : "lg"} loading={busy}>
        {label}
      </Button>
    </form>
  );
}
