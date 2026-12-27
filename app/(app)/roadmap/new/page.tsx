import type { Metadata } from "next";
import { SentBy } from "@/components/affiliates/SentBy";
import { startOpened } from "@/lib/affiliates-server";
import { getCurrentUser } from "@/lib/auth";
import { getStore } from "@/lib/store";
import { asSender } from "@/lib/with";
import { RoadmapWizard } from "./RoadmapWizard";

export const metadata: Metadata = { title: "Your free roadmap" };

/**
 * The builder. `?from=<roadmap id>` (from "Edit details" on My roadmaps) starts with that
 * roadmap's situation, education, skills and CV, leaving the job and its advert to fill in; only the owner's
 * roadmap is used.
 */
export default async function NewRoadmapPage({ searchParams }: { searchParams: Promise<{ role?: string; from?: string; with?: string; step?: string }> }) {
  const { role: roleParam, from, with: sent, step } = await searchParams;
  // Whole, however long: the builder says so of one that is over its limit.
  const role = typeof roleParam === "string" ? roleParam.trim() : "";
  let initial: React.ComponentProps<typeof RoadmapWizard>["initial"];
  const user = from || sent ? await getCurrentUser() : null;
  // Once for each visit, as the start counts its own (app/(start)/build/page.tsx): every address after the first has a step in it.
  if (typeof sent === "string" && !step && !user) await startOpened(sent);
  if (from) {
    const earlier = user ? await getStore().getRoadmap(from) : null;
    if (user && earlier && earlier.userId === user.id) {
      const { situation, situationDetail, education, skills, cvText } = earlier.input;
      initial = { situation, situationDetail, education, skills, cvText };
    }
  }
  return (
    <>
      {/* An affiliate's link for an advert leads here at once, past Home and what it says of them. */}
      <SentBy sender={sent} />
      <div className="min-h-[calc(100svh-var(--site-head))] bg-mist px-4 pt-10 pb-16 sm:px-8 sm:pt-14">
        <div className="mx-auto max-w-[40rem]">
          <h1 className="text-[1.1rem] font-bold tracking-[-0.01em] text-graphite">Your free roadmap</h1>
          {/* A card that lies in the page: the satin finish's ground and soft shadow, from the theme (decision 0034). */}
          <div className="mt-4 rounded-[24px] border border-line bg-surface p-6 [background-image:var(--exhbt-finish-surface)] shadow-[var(--exhbt-shadow-rest)] sm:p-10">
            <RoadmapWizard defaultRole={role} sender={asSender(sent)} initial={initial} />
          </div>
        </div>
      </div>
    </>
  );
}
