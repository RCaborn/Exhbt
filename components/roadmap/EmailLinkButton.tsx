"use client";

import { useActionState, type ReactNode } from "react";
import { requestLink, type FormState } from "@/app/(app)/login/actions";
import { Button } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";

/**
 * "Email me a link" in one press, from a roadmap, logged out after its project-ideas gate: it sends the email itself and
 * goes on to "Check your email", with no form in between. It is the "Email me a link" page's own action (requestLink,
 * app/(app)/login/actions.ts), so the same limits count it; when the action refuses (the hourly limit, say), the
 * refusal shows beside the button and nothing else happens.
 *
 * `email` is the address the roadmap's gate was given, which the page reads from the roadmap itself, never from the
 * address bar. `next` is where the email's link comes back to (lib/roadmap/chosen.ts for an idea), which the action
 * runs through safeNext. The button carries `next` as its own value.
 *
 * `inForm`: inside another form (the plan editor's, where a nested form isn't allowed), the button sends its own
 * action with the address and `next` alone, not that form's fields. Pressed twice, it sends once: it is busy until the
 * page moves on.
 */
export function EmailLinkButton({
  email,
  next,
  label,
  children,
  variant = "secondary",
  size = "sm",
  inForm = false,
}: {
  email: string;
  next: string;
  /** The accessible name: the whole sentence, which holds the words shown at every width. */
  label: string;
  children: ReactNode;
  variant?: "primary" | "secondary";
  size?: "sm" | "lg";
  inForm?: boolean;
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(requestLink, undefined);
  const sendFromOtherForm = () => {
    const data = new FormData();
    data.set("email", email);
    data.set("next", next);
    action(data);
  };
  const button = (
    <Button
      type="submit"
      variant={variant}
      size={size}
      name="next"
      value={next}
      formAction={inForm ? sendFromOtherForm : undefined}
      loading={pending}
      label={label}
    >
      {children}
    </Button>
  );
  // A full row of its own, under the button, in the action's own words.
  const refusal = state?.error ? (
    <div className="basis-full">
      <Notice status="error" title={state.error} />
    </div>
  ) : null;
  if (inForm) {
    return (
      <>
        {button}
        {refusal}
      </>
    );
  }
  // `contents`: the button and the refusal sit in the row round the form, as the other buttons beside it do.
  return (
    <form action={action} className="contents">
      <input type="hidden" name="email" value={email} />
      {button}
      {refusal}
    </form>
  );
}
