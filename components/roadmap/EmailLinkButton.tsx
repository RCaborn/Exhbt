"use client";

import { useActionState, type ReactNode } from "react";
import { requestLink, type FormState } from "@/app/(app)/login/actions";
import { Button } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";

/**
 * "Email me a link" in one press, from a roadmap, logged out after its project-ideas gate: it sends the email itself and
 * goes on to "Check your email", with no form in between. It is the "Email me a link" page's own action (requestLink,
 * app/(app)/login/actions.ts), so the same limits count it; when the action refuses (the hourly limit, say), the
 * refusal shows beside the button and nothing else happens. It is busy, and takes no second press, until the page
 * moves on.
 *
 * The address is the one the roadmap's gate was given, which the page reads from the roadmap itself, never from the
 * address bar; it goes as the form's `email`. The button carries `next`, where the email's link comes back to
 * (lib/roadmap/chosen.ts for an idea), as its own value; the action runs it through safeNext.
 *
 * Outside a form (`email`), the button draws its own, with the address as a hidden field. Inside another form
 * (`inForm`: the plan editor's, where a nested form isn't allowed) it sends that form with this action instead, and
 * that form carries the address as its one hidden `email` (PlanEditor draws it). A button with an action of its own
 * is not part of the form's data (React leaves the submitter out then), so there it adds its `next` itself.
 */
export function EmailLinkButton({
  next,
  label,
  children,
  variant = "secondary",
  size = "sm",
  ...where
}: {
  next: string;
  /** The accessible name: the whole sentence, which holds the words shown at every width. */
  label: string;
  children: ReactNode;
  variant?: "primary" | "secondary";
  size?: "sm" | "lg";
} & ({ email: string; inForm?: false } | { inForm: true })) {
  const [state, action, pending] = useActionState<FormState, FormData>(requestLink, undefined);
  const sendWithNext = (data: FormData) => {
    data.set("next", next);
    action(data);
  };
  const button = (
    <Button
      type="submit"
      variant={variant}
      size={size}
      // Its own form sends `next` as the pressed button's name and value. With an action of its own (in another form),
      // React names the button itself and leaves it out of the data, and sendWithNext adds `next`; the value stays, as
      // the address the email's link comes back to.
      name={where.inForm ? undefined : "next"}
      value={next}
      formAction={where.inForm ? sendWithNext : undefined}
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
  if (where.inForm) {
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
      <input type="hidden" name="email" value={where.email} />
      {button}
      {refusal}
    </form>
  );
}
