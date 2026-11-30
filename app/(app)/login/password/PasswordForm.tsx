"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { savePassword, type FormState } from "../actions";
import { useContinue } from "../useContinue";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Notice";
import { useHydrated } from "@/lib/use-hydrated";

export function PasswordForm({ token }: { token?: string }) {
  const [state, action] = useActionState<FormState, FormData>(savePassword, undefined);
  const ready = useHydrated();
  useContinue(state?.continueTo);
  return (
    <form action={action} className="flex flex-col gap-5" noValidate data-ready={ready ? "true" : undefined}>
      {token && <input type="hidden" name="token" value={token} />}
      <TextField label="New password" name="password" type="password" autoComplete="new-password" required hint="At least 8 characters." />
      <TextField label="Confirm password" name="confirm" type="password" autoComplete="new-password" required />
      {state?.error && <Notice status="error" title={state.error} />}
      <Submit />
    </form>
  );
}

function Submit() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="primary" label="Save password" loading={pending} className="w-full">
      {pending ? "Saving…" : "Save password"}
    </Button>
  );
}
