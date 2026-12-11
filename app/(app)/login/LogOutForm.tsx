"use client";

import type { ReactNode } from "react";
import { forgetBrowserCopies } from "@/components/editor/useAutosave";

/**
 * A Log out form, for the logOut action bound on the server (log-out.ts): Log out on Account, and the team invite's
 * "Log out and log in with that address". As it goes, every copy kept in this browser is taken out of its storage
 * (forgetBrowserCopies, as Delete account does): each exhbt's unsent changes, the portfolio's kept words and job links'
 * drafts, and the editors' own keys, everything under "exhbt-". The computer may be a shared one, and the next person
 * to log in must find nothing of this person's.
 */
export function LogOutForm({ action, className, children }: { action: () => Promise<void>; className?: string; children: ReactNode }) {
  return (
    <form action={action} className={className} onSubmit={() => void forgetBrowserCopies()}>
      {children}
    </form>
  );
}
