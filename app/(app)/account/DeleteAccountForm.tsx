"use client";

import { useRef, useState } from "react";
import { forgetBrowserCopies } from "@/components/editor/useAutosave";
import { countLeaving } from "@/components/site/count";
import { Button } from "@/components/ui/Button";
import { CONTACT_EMAIL, contactMailto } from "@/lib/business";
import { useHydrated } from "@/lib/use-hydrated";

/** The route's answer to the form's script (app/api/account/delete): whether the account went, and where to go next. */
type Answer = { deleted: boolean; to: string };

/**
 * Delete account: a form that posts to /api/account/delete. As it goes, every copy the editor kept in this browser (each
 * exhbt's unsent changes) and the editor's own keys are taken out of storage (the review's security-2): the browser may
 * be a shared one. They are put back unless the account has gone, as DeleteExhbt does for one exhbt, so a deletion
 * refused over a plan that couldn't be cancelled, or one that never reached the server, loses no unsent words. The
 * script posts and reads the route's answer: the account and the browser copies live on the app's host, and the page a
 * deletion ends on can be on another. Without script the form posts as it is, and the route redirects.
 * `owed`: the page has told them what they would lose, so this time the route goes on.
 */
export function DeleteAccountForm({ owed = false }: { owed?: boolean }) {
  const [state, setState] = useState<"ready" | "deleting" | "unreached" | "failed">("ready");
  // Set once the script is running (lib/use-hydrated.ts), for the tests: a press before then is the plain post, which
  // deletes the account but can't take this browser's copies out.
  const hydrated = useHydrated();
  const sending = useRef(false);
  return (
    <form
      action="/api/account/delete"
      method="post"
      className="mt-4 space-y-4"
      data-ready={hydrated ? "true" : undefined}
      onSubmit={async (e) => {
        e.preventDefault();
        if (sending.current) return;
        sending.current = true;
        const form = e.currentTarget;
        setState("deleting");
        const putBack = forgetBrowserCopies();
        let res: Response;
        try {
          res = await fetch(form.action, { method: "POST", body: new FormData(form), headers: { accept: "application/json" } });
        } catch {
          putBack();
          sending.current = false;
          setState("unreached");
          return;
        }
        const answer = res.ok ? ((await res.json().catch(() => null)) as Answer | null) : null;
        if (!answer || typeof answer.to !== "string") {
          putBack();
          sending.current = false;
          setState("failed");
          return;
        }
        if (!answer.deleted) putBack();
        const next = new URL(answer.to, window.location.href);
        // The refusal's address again (a second try) would only scroll: load it, so its notice is the new answer's.
        if (next.href === window.location.href) window.location.reload();
        else {
          countLeaving(next.href);
          window.location.assign(next.href);
        }
      }}
    >
      {owed && <input type="hidden" name="owed" value="yes" />}
      <label className="flex items-start gap-3">
        <input type="checkbox" name="confirm" value="yes" required className="mt-1.5 size-4 accent-error" />
        <span>I understand this deletes everything.</span>
      </label>
      {state === "unreached" && <p role="alert" className="text-error">We couldn&rsquo;t reach the server. Check your connection and try again.</p>}
      {state === "failed" && (
        <p role="alert" className="text-error">
          That didn&rsquo;t work. Try again in a moment, or email{" "}
          <a href={contactMailto()} className="link">{CONTACT_EMAIL}</a> and ask us to delete your account.
        </p>
      )}
      <Button type="submit" variant="danger" loading={state === "deleting"} disabled={state === "deleting"}>
        Delete my account
      </Button>
    </form>
  );
}
