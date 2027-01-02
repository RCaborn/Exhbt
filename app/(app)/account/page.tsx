import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { Card } from "@astryxdesign/core/Card";
import { isAdmin } from "@/lib/admin";
import { getCurrentUser } from "@/lib/auth";
import { CONTACT_EMAIL, contactMailto } from "@/lib/business";
import { Button } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";
import { Page, PageSection } from "@/components/ui/Page";
import { ENTITLEMENTS, PLAN_NAMES } from "@/lib/entitlements";
import { owedTo } from "@/lib/affiliates-server";
import { getPlan } from "@/lib/plan";
import { trialHere } from "@/lib/trial-server";
import { CopyLink } from "@/components/ui/CopyLink";
import { portfolioHost } from "@/lib/hosts";
import { affiliatesHere } from "@/lib/pages-here-server";
import { portfolioKind } from "@/lib/portfolio-kind-server";
import { portfolioHref } from "@/lib/portfolio-links";
import { isPhase2Enabled } from "@/lib/site";
import { getStore } from "@/lib/store";
import { logOut } from "../login/log-out";
import { LogOutForm } from "../login/LogOutForm";
import { DeleteAccountForm } from "./DeleteAccountForm";

export const metadata: Metadata = { title: "Account", robots: { index: false } };

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ delete?: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/account");
  // Back from a deletion that stopped because a paid plan could not be cancelled (app/api/account/delete): "missing" when
  // Stripe has no record of the plan, so trying again can't help; "plan" for any other failure.
  const stopped = (await searchParams).delete;
  const phase2 = isPhase2Enabled();
  const [plan, admin, profile, host, trial] = await Promise.all([
    getPlan(user.id),
    phase2 ? isAdmin(user) : false,
    phase2 ? getStore().getPortfolioProfile(user.id) : null,
    headers().then((h) => h.get("x-forwarded-host") ?? h.get("host")),
    phase2 ? trialHere(user.id) : null,
  ]);
  const username = profile?.username ?? null;
  // Back from a deletion that stopped because they have money to come (lib/affiliates.ts).
  const owed = stopped === "owed" && (await affiliatesHere()) ? await owedTo(user.id) : 0;
  return (
    <Page title="Account" lead={`Logged in as ${user.email}. Plan: ${PLAN_NAMES[plan]}${trial?.last ? `, free trial until the end of ${trial.last}` : ""}.`}>
      <p>
        <Link href="/login/password" className="link">Set or change your password</Link>
      </p>
      {/* Log in never shows its form to someone logged in, so changing account starts here: this browser only. It also
          takes every copy kept in this browser out (LogOutForm). */}
      <LogOutForm action={logOut.bind(null, "/login")}>
        <Button type="submit" size="sm">Log out</Button>
      </LogOutForm>

      {phase2 && username && (
        <PageSection id="address" title="Your exhbt’s address">
          {/* The address stands alone, so it is a card that lies in the page: an Astryx Card, with the satin finish (decision 0034). */}
          <Card padding={5}>
            <p className="break-all">
              {ENTITLEMENTS[plan].publicPortfolio ? (
                <a href={portfolioHref(username, host)} className="link font-semibold">{portfolioHost(username)}</a>
              ) : (
                <span className="font-semibold">{portfolioHost(username)}</span>
              )}
            </p>
            {ENTITLEMENTS[plan].publicPortfolio ? (
              <div className="mt-3">
                <CopyLink href={portfolioHref(username, host)} size="sm" />
              </div>
            ) : (
              <p className="mt-3 text-graphite" data-kept-address="">
                It&rsquo;s reserved for you. Visitors see &ldquo;not found&rdquo; there until you&rsquo;re on {PLAN_NAMES.premium} with a project published.
              </p>
            )}
          </Card>
        </PageSection>
      )}

      {phase2 && (
        <nav aria-label="Account settings">
          <ul className="flex flex-wrap gap-x-6 gap-y-2 font-semibold">
            {(await portfolioKind(admin)) === "page" ? (
              <li><Link href="/portfolio" className="link">Your exhbt</Link></li>
            ) : (
              <>
                <li><Link href="/portfolio" className="link">Your exhbt</Link></li>
                <li><Link href="/exhbts" className="link">Projects</Link></li>
                <li><Link href="/roadmap" className="link">Roadmaps</Link></li>
              </>
            )}
            <li><Link href="/account/billing" className="link">Billing</Link></li>
            {/* The panel's only link: on a phone an admin would have to type its address. Nobody else is told it exists (0021). */}
            {admin && <li><Link href="/admin" className="link">Admin</Link></li>}
          </ul>
        </nav>
      )}

      <PageSection id="data" title="Your data">
        <p>
          Download a JSON file with your profile, roadmaps (with the CV text you gave), project ideas, projects, job links, saved
          ideas, plan, team and referral records, and the details of each file you uploaded. The files themselves aren&rsquo;t in
          it. It also lists what you did while logged in, with dates, and each AI step run for your account.
        </p>
        <div className="mt-4">
          <Button href="/api/account/export">Download my data</Button>
        </div>
      </PageSection>

      <PageSection id="delete" title="Delete account" tone="danger">
        {stopped === "missing" && (
          <Notice status="error" title="Your account has not been deleted">
            We couldn&rsquo;t find your paid plan with our payment provider, so we deleted nothing. Email{" "}
            <a href={contactMailto()} className="link">{CONTACT_EMAIL}</a> and we&rsquo;ll delete your account by hand.
          </Notice>
        )}
        {stopped === "plan" && (
          <Notice status="error" title="Your account has not been deleted">
            We couldn&rsquo;t cancel your paid plan, so we deleted nothing. Try again in a few minutes. If it still doesn&rsquo;t
            work, email <a href={contactMailto()} className="link">{CONTACT_EMAIL}</a> and ask us to delete your account.
          </Notice>
        )}
        {owed > 0 && (
          <Notice status="error" title={`You have £${owed / 100} to come`}>
            Your account has not been deleted. That&rsquo;s the money for students you sent, and we can&rsquo;t pay it once your account
            has gone. To have it first, email <a href={contactMailto()} className="link">{CONTACT_EMAIL}</a>. To delete your
            account without it, tick the box and press the button again.
          </Notice>
        )}
        <p>
          This removes your account, your CV text, your roadmaps, your exhbt, your projects and every file you uploaded straight away. It cannot be undone.
          If you pay for a plan, deleting your account cancels it first, so it won&rsquo;t renew.
          {username && <> Someone else can then take the address {portfolioHost(username)}.</>}
        </p>
        <DeleteAccountForm owed={owed > 0} />
      </PageSection>
    </Page>
  );
}
