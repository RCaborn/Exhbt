"use client";

import { useActionState, useEffect } from "react";
import { useFormStatus } from "react-dom";
import Link from "next/link";
import { submitLead, type LeadState } from "./actions";
import { Button } from "@/components/ui/Button";
import { TextAreaField, TextField } from "@/components/ui/Field";

/** The fields in the order the page shows them, so a mistake sends the focus to the first one that has it. */
const FIELDS = ["name", "email", "institution", "message"] as const;

/**
 * The enquiry form. Its fields are the design system's (components/ui/Field.tsx): each keeps what was typed when the
 * server sends a mistake back, and an error marks its field invalid and becomes the field's description. The focus
 * then moves to the first field with a mistake, so a keyboard or screen reader user lands on it.
 */
export function LeadForm() {
  const [state, action] = useActionState<LeadState, FormData>(submitLead, undefined);
  useEffect(() => {
    const first = FIELDS.find((f) => state?.fieldErrors?.[f]);
    if (first) document.getElementById(`lead-${first}`)?.focus();
  }, [state]);
  if (state?.ok) {
    return (
      <p role="status" className="rounded border border-line bg-surface px-5 py-4">
        Thanks. We&rsquo;ll be in touch.
      </p>
    );
  }
  const err = state?.fieldErrors ?? {};
  return (
    <form action={action} className="space-y-6" noValidate>
      {/* Honeypot: hidden from people, filled in by bots. */}
      <div aria-hidden className="absolute left-[-9999px]">
        <label>Leave this empty<input name="website" tabIndex={-1} autoComplete="off" /></label>
      </div>
      <p className="text-sm text-graphite">All fields are required except the last one.</p>
      <TextField id="lead-name" name="name" label="Your name" error={err.name} autoComplete="name" required maxLength={200} />
      <TextField id="lead-email" name="email" label="Work email" type="email" error={err.email} autoComplete="email" required maxLength={200} />
      <TextField id="lead-institution" name="institution" label="University or college" error={err.institution} autoComplete="organization" required maxLength={200} />
      <TextAreaField
        id="lead-message"
        name="message"
        label="Anything we should know (optional)"
        rows={4}
        maxLength={2000}
        placeholder="Cohort size, timing, questions"
        error={err.message}
      />
      {state?.error && <p role="alert" className="text-error">{state.error}</p>}
      <p className="text-sm text-graphite">
        We use these details to reply to you about Exhbt. See our{" "}
        <Link href="/legal/privacy" className="link">
          privacy policy
        </Link>
        .
      </p>
      <Submit />
    </form>
  );
}

function Submit() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="primary" label="Send enquiry" loading={pending}>
      {pending ? "Sending…" : "Send enquiry"}
    </Button>
  );
}
