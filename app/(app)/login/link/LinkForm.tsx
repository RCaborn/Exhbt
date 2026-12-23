"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { requestLink, type FormState } from "../actions";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Notice";

/**
 * `email`: an address to start with, from "Check your email" (lib/auth-links.ts). It only fills the field.
 * `confirming`: their new account is waiting for its address to be confirmed, so the link sent is the one that does it.
 */
export function LinkForm({ next, email, confirming }: { next: string; email?: string; confirming?: boolean }) {
  const [state, action] = useActionState<FormState, FormData>(requestLink, undefined);
  return (
    <form action={action} className="flex flex-col gap-5" noValidate>
      <input type="hidden" name="next" value={next} />
      {confirming && <input type="hidden" name="confirm" value="1" />}
      <TextField label="Email address" name="email" type="email" autoComplete="email" required defaultValue={email} />
      {state?.error && <Notice status="error" title={state.error} />}
      <Submit />
    </form>
  );
}

function Submit() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="primary" label="Email me a link" loading={pending} className="w-full">
      {pending ? "Sending…" : "Email me a link"}
    </Button>
  );
}
