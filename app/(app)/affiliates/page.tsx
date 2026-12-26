import type { Metadata } from "next";
import { notFound } from "next/navigation";
import "@/components/front/front.css";
import "@/components/affiliates/affiliates.css";
import { Sum } from "@/components/affiliates/Sum";
import { FrontBar } from "@/components/front/Frame";
import { SiteLink } from "@/components/site/SiteLink";
import { JsonLd } from "@/components/seo/JsonLd";
import { Button } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";
import { affiliateLink, DAYS_HELD, LEAST_PENCE } from "@/lib/affiliates";
import { ifReady, NOT_READY } from "@/lib/affiliates-server";
import { affiliatesSwitch } from "@/lib/affiliates-switch-server";
import { getCurrentUser } from "@/lib/auth";
import { AFFILIATE_REWARD, PLAN_NAMES } from "@/lib/entitlements";
import { CHANGE_OF_MIND_DAYS } from "@/lib/legal";
import { affiliatesHere } from "@/lib/pages-here-server";
import { marketingMetadata, siteLd } from "@/lib/seo";
import { getStore } from "@/lib/store";

export async function generateMetadata(): Promise<Metadata> {
  // Nothing of it is said while it isn't there, and search is told only once it is there for everyone.
  if (!(await affiliatesHere())) return { title: "Page not found" };
  return { ...marketingMetadata("affiliates"), ...(!(await affiliatesSwitch()) && { robots: { index: false } }) };
}

const LEAST = `£${LEAST_PENCE / 100}`;
/** Each step a sale goes through, with the wait drawn as one. */
const WAY = [
  ["They open your link", affiliateLink("maya").replace("https://", "")],
  ["They make an account", "We save your name with it"],
  ["They pay for a year", `${PLAN_NAMES.premium} or ${PLAN_NAMES.max}`],
  [`${DAYS_HELD} days go by`, `They have ${CHANGE_OF_MIND_DAYS} to change their mind`],
  [`${AFFILIATE_REWARD} is yours`, `In your bank on the 1st, from ${LEAST}`],
] as const;
const RULES = [
  ["Once for each new student,", "on their first year. Not when it renews."],
  ["Say it’s an ad.", "Put “Ad” first in the post. The rules ask that of you and of us."],
  ["Not for your own account,", "or for somebody who already has one."],
  ["You’re 18 or over,", "with a UK bank account."],
  ["On a Student visa?", "It bars being self-employed, so we can’t pay you for this."],
] as const;

/**
 * Affiliates, for a stranger (decision 0062). It stands with the app's pages because an admin trying it has to see it too,
 * and only those may ask what an admin is trying (e2e/try-first-rules.spec.ts). It wears the new public pages' header, as Log
 * in does, and both hosts serve it: www to a stranger, the app to somebody signed in.
 */
export default async function AffiliatesPage() {
  if (!(await affiliatesHere())) notFound();
  const user = await getCurrentUser();
  const mine = user ? await ifReady(getStore().getAffiliate(user.id)) : { is: null };
  return (
    <div className="front aff-page">
      <JsonLd data={siteLd()} />
      <FrontBar />
      <div className="front-main">
        <div className="front-wrap">
          <div className="aff-first">
            <div>
              <h1 className="aff-h1">{AFFILIATE_REWARD} for every student who signs up for a year</h1>
              <p className="aff-lead">Share your link. When somebody pays for their first year through it, {AFFILIATE_REWARD} is yours.</p>
              {mine ? (
                <Button href={mine.is ? "/affiliates/dashboard" : "/affiliates/join"} size="xl" variant="primary">
                  {mine.is ? "Open your dashboard" : "Get your link"}
                </Button>
              ) : (
                <Notice status="info" title={NOT_READY} live="off" />
              )}
              {mine && !mine.is && <p className="aff-small">Free to join. You don’t need a paid plan.</p>}
            </div>
            <Sum />
          </div>

          <section aria-labelledby="aff-way" className="aff-part">
            <h2 id="aff-way" className="aff-h2">How the {AFFILIATE_REWARD} gets to you</h2>
            <ol className="aff-way">
              {WAY.map(([what, how], i) => (
                <li key={what} data-wait={i === 3 || undefined}>
                  <b>{what}</b> <span>{how}</span>
                </li>
              ))}
            </ol>
          </section>

          <section aria-labelledby="aff-rules" className="aff-part">
            <h2 id="aff-rules" className="aff-h2">The rules</h2>
            <ul className="aff-rules">
              {RULES.map(([first, rest]) => (
                <li key={first}>
                  <b>{first}</b> {rest}
                </li>
              ))}
              <li>
                <b>The rest is in the terms.</b> <SiteLink href="/affiliates/terms" className="link">Read the terms for affiliates</SiteLink>.
              </li>
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
