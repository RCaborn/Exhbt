import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { z } from "zod/v4";
import { Start } from "@/components/start/Start";
import { canView } from "@/lib/access";
import { startOpened } from "@/lib/affiliates-server";
import { fitAim } from "@/lib/aim";
import { getCurrentUser, type SessionUser } from "@/lib/auth";
import { NoCopy } from "@/components/site/NoCopy";
import { googleLoginOffered, googleLoginUnsure } from "@/lib/google-login-server";
import { GIVEN } from "@/lib/start/given";
import { inAppBrowser } from "@/lib/start/in-app";
import { KEEP_KEY } from "@/lib/start/keep";
import { startAccount } from "@/lib/start-account";
import { startOpen } from "@/lib/start-switch-server";
import { getStore } from "@/lib/store";
import { paymentsOpen } from "@/lib/stripe";
import { trialSwitch } from "@/lib/trial-switch-server";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  // Asked here too, so that with the switch off the answer has nothing of this page in it.
  if (!(await startOpen())) notFound();
  return { title: "Build your exhbt", robots: { index: false, follow: false } };
}

/** The sheet goes to the edges of a phone's screen, and stays over its keyboard. With the switch off, what every page has. */
export async function generateViewport(): Promise<Viewport> {
  return (await startOpen()) ? { viewportFit: "cover", interactiveWidget: "resizes-content" } : {};
}

/**
 * Runs before anything is drawn. A browser that holds a copy of the answers may open on another screen than the first,
 * so nothing shows until the page has read it, or has read a name typed on Home (lib/start/given.ts). Should its script
 * never arrive, the first screen shows after all.
 */
const WAIT = `try{if(location.hash.startsWith(${JSON.stringify(GIVEN)})||localStorage.getItem(${JSON.stringify(KEEP_KEY)})){var s=document.createElement("style");s.id="start-waits";s.textContent=".start{visibility:hidden}";document.head.appendChild(s);setTimeout(function(){s.remove()},8000)}}catch(e){}`;

/**
 * The start (decision 0045), for anyone, signed in or not. It redirects nobody: what somebody has begun is in their
 * browser, which only the page can read, so it is handed what we know (StartKnown) and decides.
 */
export default async function BuildPage({ searchParams }: { searchParams: Promise<{ from?: string; roadmap?: string | string[]; step?: string | string[]; with?: string | string[] }> }) {
  if (!(await startOpen())) notFound();
  const { from, roadmap, step, with: sender } = await searchParams;
  const user = await getCurrentUser();
  // Once for each visit: every address after the first has a step in it.
  if (typeof sender === "string" && !step && !user) await startOpened(sender);
  const [account, open, google, roadmapJob, trial] = await Promise.all([
    user ? startAccount(user) : null,
    paymentsOpen(),
    googleLoginOffered(),
    from === "roadmap" && typeof roadmap === "string" ? jobOf(roadmap, user) : null,
    trialSwitch(),
  ]);
  const inApp = inAppBrowser((await headers()).get("user-agent") ?? "") !== null;
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: WAIT }} />
      {!google && (await googleLoginUnsure()) && <NoCopy />}
      <Start known={{ account, paymentsOpen: open, google, roadmapJob, trial }} waits={!!account || inApp || (!!step && step !== "name")} />
    </>
  );
}

/** The job a roadmap was made for, for its owner or the browser that made it. Anyone else learns nothing. */
async function jobOf(id: string, user: SessionUser | null): Promise<string | null> {
  if (!z.uuid().safeParse(id).success) return null;
  const record = await getStore().getRoadmap(id);
  return record && (await canView(record, user)) ? fitAim(record.input.targetRole) || null : null;
}
