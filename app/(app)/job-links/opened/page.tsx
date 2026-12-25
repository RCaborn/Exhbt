import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Fortnight, FortnightKey } from "@/components/opened/Fortnight";
import { Button } from "@/components/ui/Button";
import { Page } from "@/components/ui/Page";
import { getCurrentUser } from "@/lib/auth";
import { openedOf } from "@/lib/opened/server";
import { fortnight, heading, inOrder, said, W } from "@/lib/opened/words";
import { openedHere } from "@/lib/pages-here-server";
import { getPlan, limitsFor } from "@/lib/plan";
import { portfolioServed } from "@/lib/portfolio-kind-server";
import { isPhase2Enabled } from "@/lib/site";
import { getStore } from "@/lib/store";

export const metadata: Metadata = { title: "Your job links, opened", robots: { index: false } };
export const dynamic = "force-dynamic";

/** Which of a person's job links have been opened, and when (decision 0059): one sentence and fourteen days for each. */
export default async function OpenedPage() {
  if (!isPhase2Enabled()) notFound();
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/job-links/opened");
  if (!(await openedHere())) notFound();
  const [links, plan, kind] = await Promise.all([getStore().listJobLinks(user.id), getPlan(user.id), portfolioServed()]);
  const known = await openedOf(user.id, links);
  const now = new Date();
  const rows = inOrder(links.map((l) => ({ ...known[l.id]!, id: l.id, name: [l.company, l.roleTitle].filter(Boolean).join("\u00a0· ") })));

  return (
    <Page title={rows.length ? heading(rows, now) : W.none} back={{ href: kind === "page" ? "/portfolio?open=job-links" : "/portfolio#job-links", label: W.back }}>
      {rows.length === 0 ? (
        limitsFor(plan).jobLinks && (
          <div>
            <Button href="/job-links/new" variant="primary">
              {W.make}
            </Button>
          </div>
        )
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
              </li>
            ))}
          </ul>
          <p className="mt-5 rounded-[16px] bg-mist px-4 py-3.5 text-[0.9375rem] text-graphite">{W.how}</p>
          <p className="mt-4 text-sm text-slate">{W.small}</p>
        </div>
      )}
    </Page>
  );
}
