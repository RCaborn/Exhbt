import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { ArrowDown, ArrowUp } from "lucide-react";
import { deleteExhbt, moveExhbt } from "./[id]/actions";
import { DeleteExhbt } from "@/components/editor/DeleteExhbt";
import { UpgradePrompt } from "@/components/site/UpgradePrompt";
import { JoinRequests, TeamProjects } from "@/components/team/TeamPanel";
import { Button } from "@/components/ui/Button";
import { ADD_EXHBT } from "@/lib/add-exhbt";
import { isAdmin } from "@/lib/admin";
import { getCurrentUser } from "@/lib/auth";
import { ENTITLEMENTS, PLAN_NAMES } from "@/lib/entitlements";
import { headlineFor } from "@/lib/exhbt/headline";
import { FREE_STAYS_PRIVATE } from "@/lib/payments";
import { canCreateExhbt, getPlan, limitsFor } from "@/lib/plan";
import { portfolioKind } from "@/lib/portfolio-kind-server";
import { portfolioHref } from "@/lib/portfolio-links";
import { isPhase2Enabled } from "@/lib/site";
import { getStore } from "@/lib/store";
import { paymentsOpen } from "@/lib/stripe";

export const metadata: Metadata = { title: "Your exhbts", robots: { index: false } };
// Per request: the EXHBT_PHASE2 switch and the session are read at runtime, never baked in at build.
export const dynamic = "force-dynamic";

const updated = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

/**
 * A full plan while nobody can pay: how many exhbts it holds and that deleting makes room, with no move to a bigger
 * plan (the plan rule's own reason offers one, lib/plan-rules.ts canCreateExhbt, and nobody can take it). Its last
 * words are the rule's own for the biggest plan. The figure is the plan's (lib/entitlements.ts); over it, after a move
 * to a smaller plan, it says how many to delete.
 */
function fullWhileClosed(max: number, count: number): string {
  const over = count - max + 1;
  return `Your plan holds ${max} ${max === 1 ? "exhbt" : "exhbts"}. Delete ${over > 1 ? over : count === 1 ? "it" : "one"} to start another.`;
}

/** A person's exhbts, in portfolio order: start one, open one, reorder, delete. Then the team projects they're on. */
export default async function ExhbtsPage({ searchParams }: { searchParams: Promise<{ joined?: string; left?: string; full?: string }> }) {
  if (!isPhase2Enabled()) notFound();
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/exhbts");
  // Portfolio first: the list's jobs live on the portfolio now, so its address sends people there, query kept
  // (?full, ?joined, ?left; the browser keeps #team-projects). The address stays for good: sent emails use it.
  if ((await portfolioKind(await isAdmin(user))) === "page") {
    const kept = new URLSearchParams();
    for (const [k, v] of Object.entries(await searchParams)) for (const one of ([] as string[]).concat(v ?? [])) kept.append(k, one);
    redirect(kept.size ? `/portfolio?${kept}` : "/portfolio");
  }
  const store = getStore();
  const [plan, exhbts, profile, host, q] = await Promise.all([
    getPlan(user.id),
    store.listExhbts(user.id),
    store.getPortfolioProfile(user.id),
    headers().then((h) => h.get("x-forwarded-host") ?? h.get("host")),
    searchParams,
  ]);
  const said = q.joined ? "joined" : q.left ? "left" : null;
  const max = limitsFor(plan).exhbts;
  const room = canCreateExhbt(plan, exhbts);
  const canGoLive = ENTITLEMENTS[plan].publicPortfolio;
  const open = await paymentsOpen();

  // What the plan does and doesn't do here, while anyone can pay: first, with the upgrade.
  const planNotes = (
    <>
      {!canGoLive && (
        <section
          aria-labelledby="preview-only"
          className="mt-6 rounded-[20px] border border-line bg-surface p-5 [background-image:var(--exhbt-finish-surface)] shadow-[var(--exhbt-shadow-rest)] sm:p-6"
        >
          <h2 id="preview-only" className="text-[1.375rem]">Preview only on {PLAN_NAMES[plan]}</h2>
          <p className="mt-2 text-graphite">Build and preview your exhbts here. Putting them online at your address comes with {PLAN_NAMES.premium}.</p>
          {/* When the plan is full, the upgrade prompt below says so instead. */}
          {room.ok && <UpgradePrompt className="mt-3" reason={`Ready to share them? ${PLAN_NAMES.premium} puts them online at your address.`} upgradeTo="premium" />}
        </section>
      )}

      {!room.ok && <UpgradePrompt reason={room.reason} upgradeTo={room.upgradeTo} className="mt-8" />}
    </>
  );

  // While nobody can pay, after the person's own exhbts, and no plan to move to (shots 062, 021, 072 offered Premium,
  // then withdrew it). With none yet, nothing: the chooser says the Free line before anyone starts. With some, on Free,
  // that line, and nothing more: Free holds as many as it has the moment its first is made, and the line above the
  // list already says so ("1 of 1 used"), so the person who has just finished it is not told to delete it. Starting
  // another is where that is said (the chooser's full screen, NoRoom). A paid plan that is full, or Free over its count
  // after a move to a smaller plan, says how many the plan holds and how many to delete.
  const privateLine = !canGoLive && exhbts.length > 0;
  const fullLine = !room.ok && !(privateLine && exhbts.length === max);
  const closedNotes = (privateLine || fullLine) && (
    <div className="mt-6 space-y-1 text-graphite" data-plan-notes="">
      {privateLine && <p data-free-private="">{FREE_STAYS_PRIVATE}</p>}
      {fullLine && <p data-plan-full="">{fullWhileClosed(max, exhbts.length)}</p>}
    </div>
  );

  return (
    <div className="bg-mist">
      <div className="mx-auto max-w-3xl px-4 pt-10 pb-16 sm:px-8 lg:pt-14">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h1>Your exhbts</h1>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
            <p className="text-sm text-graphite">
              {exhbts.length > max ? (
                <>
                  <span className="font-mono text-ink">{exhbts.length}</span> exhbts · {PLAN_NAMES[plan]} holds <span className="font-mono text-ink">{max}</span>
                </>
              ) : (
                <>
                  <span className="font-mono text-ink">{exhbts.length}</span> of <span className="font-mono text-ink">{max}</span> used on {PLAN_NAMES[plan]}
                </>
              )}
            </p>
            {/* The one way to start an exhbt: the chooser ("Draft it from my files" or "Write it myself"). With the plan full, the note below stands in for it: the upgrade offer, or while nobody can pay, how to make room. */}
            {room.ok && (
              <Button href={ADD_EXHBT} variant="primary">
                Add an exhbt
              </Button>
            )}
          </div>
        </div>

        {profile.username && exhbts.length > 0 && (
          <p className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-graphite">
            The order here is your portfolio&apos;s order.
            <Button href="/portfolio?step=projects" size="sm">
              Arrange your portfolio
            </Button>
          </p>
        )}

        <JoinRequests userId={user.id} />

        {open && planNotes}

        {exhbts.length === 0 ? (
          <p className="mt-8 text-graphite">Nothing here yet. Your first exhbt will show here.</p>
        ) : (
          <ol aria-label="Your exhbts, in portfolio order" className="mt-8 space-y-3">
            {exhbts.map((e, i) => {
              const title = e.doc.title.trim() || "Untitled exhbt";
              const headline = headlineFor(e.doc);
              const viewHref = canGoLive && e.status === "published" && e.slug && profile.username ? `${portfolioHref(profile.username, host)}/${e.slug}` : null;
              // Each exhbt is a card that lies in the page: the satin finish's ground and soft shadow (decision 0034).
              return (
                <li
                  key={e.id}
                  className="flex flex-col gap-3 rounded-[16px] border border-line bg-surface p-4 [background-image:var(--exhbt-finish-surface)] shadow-[var(--exhbt-shadow-rest)] sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <span className={canGoLive && e.status === "published" ? "chip" : "chip bg-mist text-graphite"}>
                      {!canGoLive ? "Preview only" : e.status === "published" ? "Live" : "Draft"}
                    </span>
                    {canGoLive && e.status === "published" && e.hiddenOnPortfolio && <span className="chip ml-1.5 bg-mist text-graphite">Hidden from portfolio</span>}
                    <Link href={`/exhbts/${e.id}/edit`} className="link mt-1.5 block font-semibold break-words">
                      {title}
                    </Link>
                    {headline && (
                      <span className="mt-0.5 block text-sm" data-headline>
                        <span className="font-mono font-semibold text-ink">{headline.value}</span> <span className="text-graphite">{headline.label}</span>
                      </span>
                    )}
                    <span className="text-sm text-graphite">Updated {updated(e.updatedAt)}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 sm:shrink-0 sm:flex-nowrap">
                    <form action={moveExhbt.bind(null, e.id, -1)}>
                      <Button type="submit" size="sm" disabled={i === 0} label={`Move ${title} up`}>
                        <ArrowUp aria-hidden size={14} strokeWidth={2.25} />
                      </Button>
                    </form>
                    <form action={moveExhbt.bind(null, e.id, 1)}>
                      <Button type="submit" size="sm" disabled={i === exhbts.length - 1} label={`Move ${title} down`}>
                        <ArrowDown aria-hidden size={14} strokeWidth={2.25} />
                      </Button>
                    </form>
                    {viewHref && (
                      <Button href={viewHref} size="sm" label={`View ${title}`}>
                        View
                      </Button>
                    )}
                    <Button href={`/exhbts/${e.id}/edit`} size="sm" label={`Edit ${title}`}>
                      Edit
                    </Button>
                    <Button href={`/exhbts/${e.id}/team`} size="sm" label={`Teammates for ${title}`}>
                      Team
                    </Button>
                    <DeleteExhbt id={e.id} label="Delete" accessibleLabel={`Delete ${title}`} action={deleteExhbt.bind(null, e.id)} />
                  </div>
                </li>
              );
            })}
          </ol>
        )}

        {!open && closedNotes}

        <TeamProjects userId={user.id} host={host} said={said} full={Boolean(q.full)} />
      </div>
    </div>
  );
}
