import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod/v4";
import { Start } from "@/components/start/Start";
import { canView } from "@/lib/access";
import { fitAim } from "@/lib/aim";
import { getCurrentUser, type SessionUser } from "@/lib/auth";
import { googleLoginOffered } from "@/lib/google-login-server";
import { startAccount } from "@/lib/start-account";
import { startOpen } from "@/lib/start-switch-server";
import { getStore } from "@/lib/store";
import { paymentsOpen } from "@/lib/stripe";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  // Asked here too, so that with the switch off the answer has nothing of this page in it.
  if (!(await startOpen())) notFound();
  return { title: "Build your exhbt", robots: { index: false, follow: false } };
}

/**
 * The start (decision 0045), for anyone, signed in or not. It redirects nobody: what somebody has begun is in their
 * browser, which only the page can read, so it is handed what we know (StartKnown) and decides.
 */
export default async function BuildPage({ searchParams }: { searchParams: Promise<{ from?: string; roadmap?: string | string[] }> }) {
  if (!(await startOpen())) notFound();
  const { from, roadmap } = await searchParams;
  const user = await getCurrentUser();
  const [account, open, google, roadmapJob] = await Promise.all([
    user ? startAccount(user) : null,
    paymentsOpen(),
    googleLoginOffered(),
    from === "roadmap" && typeof roadmap === "string" ? jobOf(roadmap, user) : null,
  ]);
  return <Start known={{ account, paymentsOpen: open, google, roadmapJob }} />;
}

/** The job a roadmap was made for, for its owner or the browser that made it. Anyone else learns nothing. */
async function jobOf(id: string, user: SessionUser | null): Promise<string | null> {
  if (!z.uuid().safeParse(id).success) return null;
  const record = await getStore().getRoadmap(id);
  return record && (await canView(record, user)) ? fitAim(record.input.targetRole) || null : null;
}
