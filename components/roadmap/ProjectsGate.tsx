"use client";

import { SiteLink as Link } from "@/components/site/SiteLink";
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
 * doesn't wipe what was typed.
 *
 * "Show my ideas" is the one way past it. It used to have a small "Create an account" beside it, a link that
 * skipped the form, so the name was lost and no roadmap email went (30 Nov review). On the live site, sending the
 * form first can't replace it: the roadmap email's sign-in link makes the address an account with only that link
 * (lib/auth.ts, signInLinkFor; decision 0010), and Create an account then refuses the address as one that already
 * exists. The email's link is what keeps the roadmap on any device, as What next says.
 */
export function ProjectsGate({ id, sender = null, prefill, signedInEmail }: { id: string; sender?: string | null; prefill: Contact; signedInEmail: string | null }) {
  const [state, action] = useActionState<GateState, FormData>(unlockProjects.bind(null, id), undefined);
  const [name, setName] = useState(prefill.name ?? "");
  const [email, setEmail] = useState(signedInEmail ?? prefill.email ?? "");
  const [linkedin, setLinkedin] = useState(prefill.linkedin ?? "");
  const fromCv = Boolean(prefill.name || prefill.email || prefill.linkedin);
  const errors = state?.fieldErrors ?? {};

  return (
    <form action={action} noValidate className="mt-8 flex max-w-[32rem] flex-col gap-5">
      <input type="hidden" name="prefilled" value={fromCv ? "yes" : "no"} />
      <input type="hidden" name="with" value={sender ?? ""} />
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
    </form>
  );
}

function Submit() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="primary" size="lg" label="Show my ideas" loading={pending}>
      {pending ? "Opening…" : "Show my ideas"} <ArrowRight aria-hidden size={18} strokeWidth={2.5} />
    </Button>
  );
}
