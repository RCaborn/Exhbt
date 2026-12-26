import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CopyJobLink } from "@/components/opened/CopyJobLink";
import { Fortnight, FortnightKey } from "@/components/opened/Fortnight";
import { UpgradePrompt } from "@/components/site/UpgradePrompt";
import { Button } from "@/components/ui/Button";
import { Page } from "@/components/ui/Page";
import { getCurrentUser } from "@/lib/auth";
import { openedOf } from "@/lib/opened/server";
import { fortnight, heading, inOrder, said, W } from "@/lib/opened/words";
import { openedHere } from "@/lib/pages-here-server";
import { canMakeJobLinks, getPlan } from "@/lib/plan";
import { portfolioServed } from "@/lib/portfolio-kind-server";
import { portfolioHref } from "@/lib/portfolio-links";
import { isPhase2Enabled } from "@/lib/site";
import { getStore } from "@/lib/store";

export const metadata: Metadata = { title: "When your job links were opened", robots: { index: false } };
export const dynamic = "force-dynamic";

/** Which of a person's job links have been opened, and when (decision 0059): one sentence and fourteen days for each. */
export default async function OpenedPage() {
  if (!isPhase2Enabled()) notFound();
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/job-links/opened");
  if (!(await openedHere())) notFound();
  const store = getStore();
  const [links, plan, kind, { username }, host] = await Promise.all([store.listJobLinks(user.id), getPlan(user.id), portfolioServed(), store.getPortfolioProfile(user.id), headers().then((h) => h.get("host"))]);
  const known = await openedOf(user.id, links);
  const now = new Date();
  const rows = inOrder(links.map((l) => ({ ...known[l.id]!, id: l.id, slug: l.slug, name: [l.company, l.roleTitle].filter(Boolean).join("\u00a0· ") })));

  const room = canMakeJobLinks(plan, 0);

  return (
    <Page title={rows.length ? heading(rows, now) : W.none} lead={rows.length ? W.who : undefined} back={{ href: kind === "page" ? "/portfolio?open=job-links" : "/portfolio#job-links", label: W.back }}>
      {rows.length === 0 ? (
        <div>
          {room.ok ? (
            <Button href="/job-links/new" variant="primary">
              {W.make}
            </Button>
          ) : (
            <UpgradePrompt reason={room.reason} upgradeTo={room.upgradeTo} />
          )}
        </div>
      ) : (
        <div className="max-w-[30rem]">
          {rows.some((l) => fortnight(l, now)) && <FortnightKey />}
          <ul className="mt-6">
            {rows.map((l) => (
              <li key={l.id} className="border-t border-line pt-4 pb-3.5">
                <h2 className="text-[1.0625rem] leading-snug font-semibold tracking-[-0.01em] font-sans">
                  <Link href={`/job-links/${l.id}`} className="break-words hover:underline hover:underline-offset-4">
                    {l.name}
                  </Link>
                </h2>
                <p className={`mt-0.5 text-pretty ${l.opened.length ? "font-semibold text-jade" : "text-slate"}`}>{said(l, now)}</p>
                <Fortnight link={l} now={now} />
                {/* Kept after it is pressed, so the focus stays where it is and "Copied" is read there. */}
                {username && !l.shut && !l.opened.length && (
                  <div className="mt-4">
                    <CopyJobLink id={l.id} href={`${portfolioHref(username, host)}/${l.slug}`} name={l.name} />
                  </div>
                )}
              </li>
            ))}
          </ul>
          <p className="mt-5 rounded-[16px] bg-mist px-4 py-3.5 text-[0.9375rem] text-graphite">{W.how}</p>
          <p className="mt-4 text-sm text-slate">{W.self}</p>
          <p className="mt-2 text-sm text-slate">{W.missed}</p>
        </div>
      )}
    </Page>
  );
}
