import type { Metadata } from "next";
import Link from "next/link";
import { Card } from "@astryxdesign/core/Card";
import { WaitlistForm } from "@/components/waitlist/WaitlistForm";
import {
  BILLING_PERIOD,
  ENTITLEMENTS,
  EXHBTS_PER_JOB_LINK,
  JOB_LINKS_LIVE,
  PLAN_NAMES,
  PRICES,
} from "@/lib/entitlements";
import { FeatureList } from "@/components/site/FeatureList";
import { Button } from "@/components/ui/Button";
import { getCurrentUser } from "@/lib/auth";
import { marketingFeatures } from "@/lib/marketing-features";
import { PAYMENTS_NOT_OPEN } from "@/lib/payments";
import { marketingMetadata, pricingDescription } from "@/lib/seo";
import { isPhase2Enabled } from "@/lib/site";
import { paymentsOpen } from "@/lib/stripe";

// Per request: the EXHBT_PHASE2 switch is read at runtime, so the paid plans appear (or go back
// to the waitlist) without a rebuild.
export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ preview?: string }> };

/**
 * What the plans offer now:
 *  - "selling": Phase 2 on and anyone can pay (lib/stripe.ts paymentsOpen); each plan's button goes to Billing.
 *  - "closed": Phase 2 on and nobody can pay yet. The plans and prices stay as information, each paid plan says
 *    plainly that payments aren't open where its button was, and the Free plan offers starting free.
 *  - "waitlist": Phase 2 off, the site before launch. In development `?preview=waitlist` shows it, so its
 *    tests still run with Phase 2 on.
 */
type Offer = "selling" | "closed" | "waitlist";

async function offerNow({ searchParams }: Props): Promise<Offer> {
  if (!isPhase2Enabled()) return "waitlist";
  if (process.env.NODE_ENV !== "production" && (await searchParams).preview === "waitlist") return "waitlist";
  return (await paymentsOpen()) ? "selling" : "closed";
}

/** Selling for real: the plans' prices can be paid now. */
async function selling(props: Props): Promise<boolean> {
  return (await offerNow(props)) === "selling";
}

/** What Max adds over Premium, said only as far as it's built. */
const maxExtra = (sell: boolean) =>
  !sell || JOB_LINKS_LIVE ? "adds a link for every job" : "adds room for more, with a link for every job coming soon";

export async function generateMetadata(props: Props): Promise<Metadata> {
  const sell = await selling(props);
  return marketingMetadata("pricing", { description: pricingDescription(sell, maxExtra(sell)) });
}

const { free, premium, max } = ENTITLEMENTS;

/**
 * One treatment for every plan: an Astryx Card at its resting elevation, so it takes the theme's satin finish (decision
 * 0034): a hairline edge, a ground that falls a whisper towards its foot, a soft shadow. The chosen plan is marked by a
 * darker edge, nothing else. The card sits in the plan's own section, which keeps the plan's id and its heading.
 */
const CARD = "flex flex-col";

export default async function PricingPage(props: Props) {
  const offer = await offerNow(props);
  const sell = offer === "selling";
  // Only the closed version asks who is reading: its way on is to start free, or, logged in already, back to the exhbts.
  const signedIn = offer === "closed" && Boolean(await getCurrentUser());
  return (
    <>
      {/* The page's top lies on the hero ground (decision 0034), read from the theme's token. */}
      <div className="[background-image:var(--exhbt-finish-ground)]">
        <div className="mx-auto max-w-[76rem] px-4 pt-14 sm:px-8 lg:pt-20">
          <div className="max-w-2xl">
            <h1 className="display">Pricing</h1>
            <p className="mt-4 text-lg text-graphite">
              The roadmap is free, and so is trying an exhbt. {PLAN_NAMES.premium} puts your exhbts online at your address, and{" "}
              {PLAN_NAMES.max} {maxExtra(sell)}. Employers never pay.
            </p>
          </div>
        </div>
      </div>
      <Plans offer={offer} signedIn={signedIn} />
    </>
  );
}

/** The page under its top: the plans, who else it is for, and the questions. */
function Plans({ offer, signedIn }: { offer: Offer; signedIn: boolean }) {
  const sell = offer === "selling";
  return (
    <div className="mx-auto max-w-[76rem] px-4 pb-24 sm:px-8">
      <div className="mt-12 grid gap-4 lg:grid-cols-3 lg:items-start">
        <section aria-labelledby="tier-free">
          <Card className={CARD}>
            <h2 id="tier-free" className="text-[1.375rem]">{PLAN_NAMES.free}</h2>
            <p className="mt-2 text-[2.6rem] leading-none font-extrabold tracking-[-0.03em]">{PRICES.free}</p>
            <p className="mt-3 text-graphite">Start here. No card, nothing to install. Anything you build stays private: publishing to a public address comes with {PLAN_NAMES.premium} and {PLAN_NAMES.max}.</p>
            <FeatureList items={marketingFeatures("free")} className="mt-5" />
            {offer === "closed" ? (
              // While nobody can pay, the way on from this page is to start free: an account (the sign-up page picks where it
              // lands), or, for someone logged in already (most come from an upgrade note's Compare plans), back to their exhbts.
              <div className="flex flex-wrap gap-3 pt-6">
                {signedIn ? (
                  <Button href="/exhbts" variant="primary">
                    Back to your exhbts
                  </Button>
                ) : (
                  <Button href="/login/new" variant="primary">
                    Start free
                  </Button>
                )}
                <Button href="/roadmap/new">Build your roadmap</Button>
              </div>
            ) : (
              <div className="pt-6">
                <Button href="/roadmap/new">Build your roadmap</Button>
              </div>
            )}
          </Card>
        </section>

        <Tier
          id="premium"
          name={PLAN_NAMES.premium}
          summary="Your best projects on one link you can send to any employer."
          offer={offer}
        />
        <Tier
          id="max"
          name={PLAN_NAMES.max}
          featured
          summary={
            !sell || JOB_LINKS_LIVE
              ? "A tailored link for every application, built from the job description."
              : "Room for more exhbts, and a tailored link for every application when it arrives."
          }
          offer={offer}
        />
      </div>

      {/* Two more cards that lie in the page, with the plans' finish (decision 0034). */}
      <section aria-labelledby="others" className="mt-16 grid gap-4 md:grid-cols-2">
        <Card>
          <h2 id="others" className="text-[1.375rem]">Universities</h2>
          <p className="mt-2 text-graphite">
            A university licence gives every student {PLAN_NAMES.max}.
          </p>
          <Link href="/universities" className="link mt-4 inline-block font-semibold">For universities</Link>
        </Card>
        <Card>
          <h2 className="text-[1.375rem]">Employers</h2>
          <p className="mt-2 text-graphite">Always free. Open any link a candidate sends you; no account needed.</p>
          <Link href="/how-to-read-an-exhbt" className="link mt-4 inline-block font-semibold">How to read an exhbt</Link>
        </Card>
      </section>

      <section aria-labelledby="faq" className="mt-20 grid gap-12 border-t border-line pt-12 lg:grid-cols-[18rem_1fr]">
        <h2 id="faq" className="">Questions</h2>
        <dl className="max-w-2xl space-y-8">
          <div>
            <dt className="font-medium">What counts as a roadmap refresh?</dt>
            <dd className="mt-1.5 text-graphite">
              Building a new roadmap, for example for a different job or after your situation changes. {PLAN_NAMES.free}{" "}
              includes {free.roadmapsPer30Days} {free.roadmapsPer30Days === 1 ? "refresh" : "refreshes"} a month.{" "}
              {PLAN_NAMES.premium} includes {premium.roadmapsPer30Days} refreshes, and {PLAN_NAMES.max} includes {max.roadmapsPer30Days} refreshes.
            </dd>
          </div>
          <div>
            <dt className="font-medium">What&rsquo;s the difference between {PLAN_NAMES.premium} and {PLAN_NAMES.max}?</dt>
            <dd className="mt-1.5 text-graphite">
              {PLAN_NAMES.premium} gives you your own portfolio link with up to {premium.exhbts} exhbts. {PLAN_NAMES.max} holds up to{" "}
              {max.exhbts}, and makes a separate link for each job you apply to, showing the {EXHBTS_PER_JOB_LINK} that
              fit that job description best.{sell && !JOB_LINKS_LIVE && " The links for each job are coming soon."}
            </dd>
          </div>
          {/* While payments aren't open neither answer is true (one is the waitlist's, the other how to pay), so there is no question about paying. */}
          {offer === "selling" ? (
            <div>
              <dt className="font-medium">How does paying work?</dt>
              <dd className="mt-1.5 text-graphite">
                {PLAN_NAMES.premium} is {PRICES.premium} and {PLAN_NAMES.max} is {PRICES.max} a {BILLING_PERIOD}, paid by card in one
                payment through Stripe, and renewing each {BILLING_PERIOD} until you cancel. Change plan or cancel from Account, Billing. If you move to a smaller plan, nothing is deleted.
              </dd>
            </div>
          ) : (
            offer === "waitlist" && (
              <div>
                <dt className="font-medium">When do they open, and what will they cost?</dt>
                <dd className="mt-1.5 text-graphite">
                  We&rsquo;re opening them to the waitlist first. You&rsquo;ll get the price and an invitation by email
                  before anything is charged.
                </dd>
              </div>
            )
          )}
          <div>
            <dt className="font-medium">My university has a licence. Do I need to pay?</dt>
            <dd className="mt-1.5 text-graphite">No. Your university&rsquo;s licence gives you {PLAN_NAMES.max}.</dd>
          </div>
        </dl>
      </section>
    </div>
  );
}

function Tier({
  id,
  name,
  summary,
  featured,
  offer,
}: {
  id: "premium" | "max";
  name: string;
  summary: string;
  featured?: boolean;
  offer: Offer;
}) {
  return (
    <section id={id} aria-labelledby={`tier-${id}`} className="scroll-mt-8">
      <Card className={featured ? `${CARD} border-2 border-ink` : CARD}>
        <div className="flex flex-wrap items-center gap-3">
          <h2 id={`tier-${id}`} className="text-[1.375rem]">{name}</h2>
          {offer === "waitlist" && <span className="chip">Coming soon</span>}
        </div>
        <p className="mt-2 text-[2.6rem] leading-none font-extrabold tracking-[-0.03em]">
          {PRICES[id]}
          <span className="ml-1 text-base font-semibold tracking-normal text-graphite">a {BILLING_PERIOD}</span>
        </p>
        <p className="mt-3 text-graphite">{summary}</p>
        <FeatureList items={marketingFeatures(id)} className="mt-5" />
        {offer === "selling" ? (
          <div className="mt-auto pt-7">
            {/* Billing sends anyone signed out to sign in first, then back (app/(app)/account/billing). */}
            <Button href="/account/billing" variant={featured ? "primary" : "secondary"}>{`Choose ${name}`}</Button>
          </div>
        ) : offer === "closed" ? (
          // Nobody can pay yet: the plain fact where the button was, and no way to Billing, where there would be nothing to buy.
          <div className="mt-auto pt-7">
            <p className="font-semibold" data-payments-closed="">
              {PAYMENTS_NOT_OPEN}
            </p>
          </div>
        ) : (
          <div className="mt-auto pt-7">
            <p className="mb-2 text-sm font-semibold">Join the waitlist</p>
            <WaitlistForm source={`pricing-${id}`} interest={id} />
          </div>
        )}
      </Card>
    </section>
  );
}
