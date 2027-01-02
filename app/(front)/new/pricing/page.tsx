import type { Metadata } from "next";
import type { ReactNode } from "react";
import { SentBy } from "@/components/affiliates/SentBy";
import { BuildButton } from "@/components/front/Action";
import { ExampleLine } from "@/components/front/Alex";
import { Frame } from "@/components/front/Frame";
import { frontThemes, planLooks } from "@/components/front/looks";
import { FreeCover, MaxCover, PremiumCover } from "@/components/front/PlanCovers";
import { Questions } from "@/components/front/Questions";
import { Row, Rows } from "@/components/front/Rows";
import { SmallGraphs } from "@/components/front/SmallPage";
import { Title } from "@/components/front/Title";
import { Button } from "@/components/ui/Button";
import { BILLING_PERIODS, JOB_LINKS_LIVE, PLAN_NAMES, planLines, priceEach, PRICES, TRIAL_PLAN } from "@/lib/entitlements";
import { openedSwitch } from "@/lib/pages-switch-server";
import { PAYMENTS_NOT_OPEN } from "@/lib/payments";
import { marketingMetadata, pricingDescription } from "@/lib/seo";
import { saysReserved, startWaysIn } from "@/lib/start-everyone-server";
import { paymentsOpen } from "@/lib/stripe";
import { trialSwitch } from "@/lib/trial-switch-server";
import { PRICING_ANSWER, PRICING_TITLE, pricingLine, TRY_IT } from "@/lib/trial-words";
import "@/components/front/pricing.css";

// Per request, as today's Pricing is: whether the plans can be bought is read at runtime.
export const dynamic = "force-dynamic";

/** Today's description, in the words today's page gives it while the plans can be bought and while they can't. */
export async function generateMetadata(): Promise<Metadata> {
  const sell = await paymentsOpen();
  return marketingMetadata("pricing", {
    description: pricingDescription(sell, !sell || JOB_LINKS_LIVE ? "adds a link for every job" : "adds room for more, with a link for every job coming soon"),
  });
}

type PlanId = "free" | "premium" | "max";
const PLANS: readonly PlanId[] = ["free", "premium", "max"];
const { premium, max } = PLAN_NAMES;

/**
 * Pricing. As today's page, it is the same for everyone and never asks who is reading: a plan's button goes to Billing, which
 * signs a person in first and shows them the plan they have. There is no waitlist here, because the new pages are off
 * while the site is (lib/home-switch.ts).
 */
export default async function NewPricing({ searchParams }: { searchParams: Promise<{ with?: string }> }) {
  const [sell, looks, themes, waysIn, reserves, opened, trial] = await Promise.all([paymentsOpen(), planLooks(), frontThemes(), startWaysIn(), saysReserved(), openedSwitch(), trialSwitch()]);
  const closed = (
    <p className="front-closed" data-payments-closed="">
      {PAYMENTS_NOT_OPEN}
    </p>
  );
  const buy = (id: "premium" | "max") => {
    // The free trial (decision 0069) goes to Billing as a plan does, where whoever can have one starts it, and the paid plans are.
    if (trial && id === TRIAL_PLAN)
      return (
        <>
          <Button href="/account/billing" size="lg" variant="primary" className="w-full">
            {TRY_IT}
          </Button>
          <p className="front-plan-trial" data-trial-line="">
            {pricingLine(sell ? priceEach(id) : undefined)}
          </p>
          {!sell && closed}
        </>
      );
    return sell ? (
      <Button href="/account/billing" size="lg" variant={id === "premium" ? "primary" : "secondary"} className="w-full">
        {`Choose ${PLAN_NAMES[id]}`}
      </Button>
    ) : (
      closed
    );
  };
  const cover: Record<PlanId, ReactNode> = { free: <FreeCover look={looks.free} />, premium: <PremiumCover look={looks.premium} />, max: <MaxCover look={looks.max} /> };
  const action: Record<PlanId, ReactNode> = {
    // The roadmap is what anyone can start with until the start is open to everyone.
    free: waysIn ? (
      <BuildButton variant="secondary" className="w-full" />
    ) : (
      <Button href="/roadmap/new" size="lg" variant="secondary" className="w-full">
        Build your roadmap
      </Button>
    ),
    premium: buy("premium"),
    max: buy("max"),
  };
  return (
    <Frame at="/pricing" over={<SentBy sender={(await searchParams).with} />}>
      <div className="front-wrap front-page">
        <Title lines={["Free to build.", `${priceEach("premium")} to publish.`]} size="price" />
        {/* The names and prices come first on a phone. On a laptop the plans themselves are in view. */}
        <ul className="front-three">
          {PLANS.map((id) => (
            <li key={id}>
              <a href={`#${id}`}>
                <b>{PLAN_NAMES[id]}</b> <span>{priceEach(id)}</span>
              </a>
            </li>
          ))}
        </ul>
        <SmallGraphs />
        <div className="front-plans">
          {PLANS.map((id) => (
            <section key={id} id={id} className="front-plan" aria-labelledby={`tier-${id}`}>
              {cover[id]}
              <div className="front-plan-name">
                <h2 id={`tier-${id}`}>{PLAN_NAMES[id]}</h2>
                <p>
                  <b>{PRICES[id]}</b>
                  {id !== "free" && ` a ${BILLING_PERIODS[id]}`}
                </p>
              </div>
              {action[id]}
              <ul className="front-plan-lines">
                {planLines(id, { newThemes: themes.on, reserves, opened }).map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </section>
          ))}
        </div>
        <ExampleLine />
        <div className="front-pricing-rows">
          <Rows>
            <Row href="/how-to-read-an-exhbt">Employers read it free, with no account.</Row>
            <Row href="/universities">A university licence gives every student {max}.</Row>
          </Rows>
        </div>
        <Questions
          items={[
            ...(trial ? [{ q: PRICING_TITLE, a: PRICING_ANSWER }] : []),
            ...(sell
              ? [
                  {
                    q: "How does paying work?",
                    a: `By card, through Stripe. ${premium} is ${priceEach("premium")} and ${max} is ${priceEach("max")}, and each renews until you cancel. You can change plan or cancel from Account, Billing.`,
                  },
                ]
              : []),
            {
              q: "What if I move to a smaller plan?",
              a: `Nothing is deleted. Your exhbt shows as many published projects as your new plan allows, in your order. On ${PLAN_NAMES.free} your exhbt isn’t public, so your address stops opening until you’re back on ${premium} or ${max}.${
                JOB_LINKS_LIVE ? ` Job links stop opening when you leave ${max}, and open again if you come back.` : ""
              }`,
            },
            { q: "My university has a licence. Do I need to pay?", a: `No. The licence gives you ${max}.` },
          ]}
        />
      </div>
    </Frame>
  );
}
