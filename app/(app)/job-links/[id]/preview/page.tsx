import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { JobLinkPage } from "@/components/portfolio/themes/pages";
import { getCurrentUser } from "@/lib/auth";
import { loadJobLinkPreview } from "@/lib/job-links";
import { isPhase2Enabled } from "@/lib/site";

export const metadata: Metadata = { title: "Preview job link", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** The owner's view of the page an employer gets, on or off. Counts no view. */
export default async function JobLinkPreviewPage({ params }: { params: Promise<{ id: string }> }) {
  if (!isPhase2Enabled()) notFound();
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=/job-links/${id}/preview`);
  const data = await loadJobLinkPreview(id, user.id);
  // Not one of their links (someone else's, gone, or a mistyped address): not found, as the link's own page answers.
  if (data === null) notFound();

  return (
    <>
      <div className="bg-mist px-4 pt-8 pb-8 sm:px-8 sm:pt-12">
        <div className="mx-auto flex max-w-[64rem] flex-wrap items-center justify-between gap-3 rounded-[14px] border border-line bg-surface px-4 py-3 text-sm">
          <span className="font-semibold">Preview: this is what the employer would see.</span>
          <Link href={`/job-links/${id}`} className="inline-flex items-center gap-1.5 font-semibold hover:text-graphite">
            <ArrowLeft aria-hidden size={15} strokeWidth={2.25} /> Back to editing
          </Link>
        </div>
      </div>
      {data === "empty" ? (
        <p role="status" className="bg-mist px-4 pb-16 text-center sm:px-8">
          Nothing to show yet: none of this link&apos;s projects is live.
        </p>
      ) : (
        <JobLinkPage data={data} embedded />
      )}
    </>
  );
}
