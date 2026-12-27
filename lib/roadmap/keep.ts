import { useEffect, useRef } from "react";

/*
 * What somebody types for a roadmap, kept in this tab until the roadmap is made, so that a page loaded again still has it. It is
 * the tab's own storage: nothing is sent, no other tab sees it, and it goes when the tab is closed. A CV's words may be in it, so
 * Log out and Delete account take it with everything else under "exhbt-" (forgetBrowserCopies, components/editor/useAutosave.ts).
 *
 *   useKeep         keeps a form's answers, from the first change on
 *   keptAnswers     what was kept of a form, or nothing
 *   forgetAnswers   the roadmap is being made
 *
 * Storage can be full, off or blocked. The form then goes on as if this file weren't there.
 */
const KEYS = { builder: "exhbt-roadmap-builder", job: "exhbt-roadmap-job" } as const;
type Form = keyof typeof KEYS;

export function keptAnswers(form: Form): Record<string, string | undefined> {
  try {
    const was = JSON.parse(sessionStorage.getItem(KEYS[form]) ?? "{}") as Record<string, unknown>;
    return Object.fromEntries(Object.entries(was).filter((e): e is [string, string] => typeof e[1] === "string"));
  } catch {
    return {};
  }
}

export function useKeep(form: Form, answers: Record<string, string>) {
  const now = JSON.stringify(answers), last = useRef(now);
  useEffect(() => {
    if (now === last.current) return;
    last.current = now;
    try {
      sessionStorage.setItem(KEYS[form], now);
    } catch {
      forget(form); // An older copy would come back in place of what they typed since.
    }
  }, [form, now]);
}

function forget(form: Form) {
  try {
    sessionStorage.removeItem(KEYS[form]);
  } catch {
    // Blocked: nothing was ever kept.
  }
}
export const forgetAnswers = () => (Object.keys(KEYS) as Form[]).forEach(forget);
