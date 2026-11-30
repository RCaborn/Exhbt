"use client";

import Link from "next/link";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { login, type FormState } from "./actions";
import { useContinue } from "./useContinue";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Notice";
import { useHydrated } from "@/lib/use-hydrated";

export function LoginForm({ next }: { next: string }) {
  const [state, action] = useActionState<FormState, FormData>(login, undefined);
  const ready = useHydrated();
  useContinue(state?.continueTo);
  return (
    <form action={action} className="flex flex-col gap-5" noValidate data-ready={ready ? "true" : undefined}>
      <input type="hidden" name="next" value={next} />
      <TextField label="Email or username" name="identifier" type="text" autoComplete="username" required />
      <TextField label="Password" name="password" type="password" autoComplete="current-password" required />
      {/* After too many tries for one account from this connection: "Email me a link" for the address typed (none for a username). */}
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
    <Button type="submit" variant="primary" label="Log in" loading={pending} className="w-full">
      {pending ? "Logging in…" : "Log in"}
    </Button>
  );
}
