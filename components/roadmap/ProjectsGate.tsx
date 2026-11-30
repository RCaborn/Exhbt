"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { ArrowRight } from "lucide-react";
import { unlockProjects, type GateState } from "@/app/(app)/roadmap/[id]/actions";
import { GATE_MAX, type Contact } from "@/lib/cv-contact";
import { Button } from "@/components/ui/Button";
import { CheckboxField, TextField } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Notice";

/**
 * The details asked for before the project ideas (docs/decisions/0004). Prefilled from the
 * CV where it could be read, and always editable. Controlled fields, so a validation error
 * doesn't wipe what was typed. "Show my projects" and the small "Create an account" both send it.
 */
export function ProjectsGate({ id, prefill, signedInEmail }: { id: string; prefill: Contact; signedInEmail: string | null }) {
  const [state, action] = useActionState<GateState, FormData>(unlockProjects.bind(null, id), undefined);
  const [name, setName] = useState(prefill.name ?? "");
  const [email, setEmail] = useState(signedInEmail ?? prefill.email ?? "");
  const [linkedin, setLinkedin] = useState(prefill.linkedin ?? "");
  const fromCv = Boolean(prefill.name || prefill.email || prefill.linkedin);
  const errors = state?.fieldErrors ?? {};

  return (
    <form action={action} noValidate className="mt-8 flex max-w-[32rem] flex-col gap-5">
      <input type="hidden" name="prefilled" value={fromCv ? "yes" : "no"} />
      {fromCv && <Notice status="info" title="From your CV. Change anything that’s wrong." live="off" />}

      <TextField id="gate-name" name="name" label="Name" value={name} onChange={setName} autoComplete="name" error={errors.name} maxLength={GATE_MAX.name} />
      {signedInEmail && <input type="hidden" name="email" value={signedInEmail} />}
      <TextField id="gate-email" name={signedInEmail ? undefined : "email"} type="email" label="Email" value={email} onChange={setEmail} autoComplete="email" error={errors.email} disabled={Boolean(signedInEmail)} />
      <TextField
        id="gate-linkedin"
        name="linkedin"
        label="LinkedIn (optional)"
        value={linkedin}
        onChange={setLinkedin}
        autoComplete="url"
        inputMode="url"
        placeholder="linkedin.com/in/your-name"
        error={errors.linkedin}
        maxLength={GATE_MAX.linkedin}
      />
      <CheckboxField name="marketingOptIn" value="yes" label="Email me about new features." />

      {state?.error && (
        <Notice
          status="error"
          title={state.error}
          action={state.error.includes("waitlist") ? <Link href="/pricing#max" className="link font-semibold">Go to pricing</Link> : undefined}
        />
      )}

      <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
        <p className="hint">
          By continuing you agree to the <Link href="/legal/terms" className="link">terms</Link> and{" "}
          <Link href="/legal/privacy" className="link">privacy policy</Link>.
        </p>
        <Submit />
      </div>
      {!signedInEmail && (
        <p className="hint">
          Want to keep this roadmap on any device? <CreateAccount />
          {email.trim() ? " with this email already filled in." : "."}
        </p>
      )}
    </form>
  );
}

/** Which of the gate's two submit buttons sent the form: "account" is the small "Create an account". */
const sentBy = (data: FormData | null) => (data?.get("then") === "account" ? "account" : "projects");

function Submit() {
  const { pending, data } = useFormStatus();
  const mine = pending && sentBy(data) === "projects";
  return (
    <Button type="submit" variant="primary" size="lg" label="Show my projects" loading={mine} disabled={pending && !mine}>
      {mine ? "Opening…" : "Show my projects"} <ArrowRight aria-hidden size={18} strokeWidth={2.5} />
    </Button>
  );
}

/**
 * The gate's second submit button, worded as the link it replaces: it sends the gate's form like "Show my projects",
 * so the name and the roadmap email are kept, and then opens Create an account (unlockProjects). A text button in a
 * sentence, as the builder's "Skip for now" is (DESIGN.md).
 */
function CreateAccount() {
  const { pending, data } = useFormStatus();
  return (
    <button type="submit" name="then" value="account" disabled={pending} aria-busy={pending && sentBy(data) === "account"} className="link font-semibold">
      Create an account
    </button>
  );
}
