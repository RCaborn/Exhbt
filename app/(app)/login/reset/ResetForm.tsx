"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { requestReset, type FormState } from "../actions";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Notice";

export function ResetForm() {
  const [state, action] = useActionState<FormState, FormData>(requestReset, undefined);
  return (
    <form action={action} className="flex flex-col gap-5" noValidate>
      <TextField label="Email address" name="email" type="email" autoComplete="email" required />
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
