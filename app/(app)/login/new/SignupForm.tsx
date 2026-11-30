"use client";

import Link from "next/link";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { signup, type FormState } from "../actions";
import { useContinue } from "../useContinue";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Notice";
import { useHydrated } from "@/lib/use-hydrated";

/**
 * `email`: an address to start with, from the address (lib/auth-links.ts): a roadmap idea's "Create an account to add
 * it as an exhbt", or "Check your email". It only fills the field.
 */
export function SignupForm({ next, email }: { next: string; email?: string }) {
  const [state, action] = useActionState<FormState, FormData>(signup, undefined);
  const ready = useHydrated();
  useContinue(state?.continueTo);
  return (
    <form action={action} className="flex flex-col gap-5" noValidate data-ready={ready ? "true" : undefined}>
      <input type="hidden" name="next" value={next} />
      <TextField label="Email address" name="email" type="email" autoComplete="email" required defaultValue={email} />
      <TextField label="Password" name="password" type="password" autoComplete="new-password" required hint="At least 8 characters." />
      <TextField label="Confirm password" name="confirm" type="password" autoComplete="new-password" required />
      {state?.error && (
        <Notice
          status="error"
          title={state.error}
          action={state.emailLink ? <Link href={state.emailLink} className="link font-semibold">Email me a link</Link> : undefined}
        />
      )}
      <Submit />
    </form>
  );
}

function Submit() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="primary" label="Create account" loading={pending} className="w-full">
      {pending ? "Creating…" : "Create account"}
    </Button>
  );
}
