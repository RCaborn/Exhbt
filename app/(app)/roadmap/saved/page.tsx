import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { BuildThis, type BuildState } from "@/components/roadmap/BuildThis";
import { IdeaCard } from "@/components/roadmap/IdeaCard";
import { UpgradePrompt } from "@/components/site/UpgradePrompt";
import { Button } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";
import { Page } from "@/components/ui/Page";
import { isAdmin } from "@/lib/admin";
import { getCurrentUser } from "@/lib/auth";
import { portfolioKind } from "@/lib/portfolio-kind-server";
import { canSaveIdeas, getPlan, roomToStart } from "@/lib/plan";
import { ideaAnchor, isChosen } from "@/lib/roadmap/chosen";
import { isPhase2Enabled } from "@/lib/site";
import { getStore } from "@/lib/store";
import { paymentsOpen } from "@/lib/stripe";
import { removeSavedIdea } from "./actions";

export const metadata: Metadata = { title: "Saved ideas", robots: { index: false } };
export const dynamic = "force-dynamic";

/**
 * Saved ideas (decision 0010): the ideas a person kept from every roadmap, each with the job it
 * came from, filterable by job (?job=). On Free there is nothing to save to, so it offers the
 * upgrade; ideas saved before a downgrade stay listed. Each idea's line and buttons are the anchor a link back to it
 * names (IdeaCard), and `?idea=` marks the one that link chose (lib/roadmap/chosen.ts). The page sends anyone logged
 * out to Log in first, so no logged-out press on it asks for a link; a link that names a saved idea lands here all the
 * same.
 */
export default async function SavedIdeasPage({
  searchParams,
}: {
  searchParams: Promise<{ job?: string; full?: string; idea?: string | string[] }>;
}) {
  if (!isPhase2Enabled()) notFound();
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/roadmap/saved");
  const { job, full, idea } = await searchParams;

  const store = getStore();
  const plan = await getPlan(user.id);
  const canSave = canSaveIdeas(plan);
  const all = await store.listSavedIdeas(user.id);
  const jobs = [...new Set(all.map((s) => s.targetRole))].sort((a, b) => a.localeCompare(b));
  const shown = job && jobs.includes(job) ? all.filter((s) => s.targetRole === job) : all;
  const selected = job && jobs.includes(job) ? job : null;
  const chosen = shown.find((s) => isChosen(idea, s))?.id;

  // While nobody can pay, a full plan's line says how to make room, with no plans to see (roomToStart, lib/plan.ts).
  const exhbtVerdict = await roomToStart(plan, await store.listExhbts(user.id));
  const build: BuildState = {
    ...(exhbtVerdict.ok ? { state: "ok" as const } : { state: "full" as const, reason: exhbtVerdict.reason, plans: await paymentsOpen() }),
    // Portfolio first (decision 0031): the idea is added to the portfolio as an exhbt.
    ...((await portfolioKind(await isAdmin(user))) === "page" ? { portfolioFirst: true as const } : {}),
  };

  return (
    <Page
      title="Saved ideas"
      lead="Project ideas you’ve kept from any of your roadmaps. A saved idea stays as it was, even if you swap it in the roadmap."
      back={{ href: "/roadmap", label: "Your roadmaps" }}
      measure="list"
    >
        {!canSave.ok && <UpgradePrompt reason={canSave.reason} upgradeTo={canSave.upgradeTo} />}
        {full && <Notice status="error" title="Your saved list is full. Remove an idea to save another." />}

        {all.length === 0 ? (
          canSave.ok && (
            <p className="text-graphite">
              Nothing saved yet. Open the Projects view of a roadmap and choose &ldquo;Save idea&rdquo; on any idea you want to keep.
            </p>
          )
        ) : (
          <>
            {jobs.length > 1 && (
              <nav aria-label="Filter by job">
                <ul className="flex flex-wrap gap-2">
                  <FilterLink href="/roadmap/saved" current={!selected}>
                    All jobs
                  </FilterLink>
                  {jobs.map((j) => (
                    <FilterLink key={j} href={`/roadmap/saved?job=${encodeURIComponent(j)}`} current={selected === j}>
                      {j}
                    </FilterLink>
                  ))}
                </ul>
              </nav>
            )}
            <ol aria-label="Saved ideas" className="space-y-4">
              {shown.map((s) => (
                <li key={s.id}>
                  <IdeaCard
                    idea={s}
                    chosen={s.id === chosen}
                    anchor={ideaAnchor(s.id)}
                    // Here an idea lies on the page, not in another card, so it takes the satin finish (decision 0034).
                    className="bg-surface [background-image:var(--exhbt-finish-surface)] shadow-[var(--exhbt-shadow-rest)]"
                    footer={
                      <>
                        <p className="mb-3 text-sm text-graphite">
                          From your roadmap to{" "}
                          {s.roadmapId ? (
                            <Link href={`/roadmap/${s.roadmapId}?view=projects`} className="link font-semibold text-ink">
                              {s.targetRole}
                            </Link>
                          ) : (
                            <span className="font-semibold text-ink">{s.targetRole}</span>
                          )}
                        </p>
                        <div className="flex flex-wrap items-center gap-3">
                          <BuildThis build={build} savedId={s.id} title={s.title} />
                          <form action={removeSavedIdea.bind(null, s.id)}>
                            <Button type="submit" size="sm" label={`Remove: ${s.title}`}>
                              Remove
                            </Button>
                          </form>
                        </div>
                      </>
                    }
                  />
                </li>
              ))}
            </ol>
          </>
        )}
    </Page>
  );
}

function FilterLink({ href, current, children }: { href: string; current: boolean; children: React.ReactNode }) {
  return (
    <li>
      <Link
        href={href}
        aria-current={current ? "page" : undefined}
        className={`block rounded-full border px-3 py-1.5 text-sm font-semibold ${
          current ? "border-mint bg-mint text-ink" : "border-line bg-surface text-graphite hover:text-ink"
        }`}
      >
        {children}
      </Link>
    </li>
  );
}
