import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Card } from "@astryxdesign/core/Card";
import { Sender } from "@/components/affiliates/Sender";
import { StartTrial } from "@/components/site/FreeTrial";
import { FeatureList } from "@/components/site/FeatureList";
import { Button } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";
import { PortfolioPreview } from "@/components/billing/PortfolioPreview";
import { Page, PageSection } from "@/components/ui/Page";
import { portfolioHost } from "@/lib/hosts";
import { isAdmin } from "@/lib/admin";
import { ifReady, NOT_READY, senderOf } from "@/lib/affiliates-server";
import { getCurrentUser } from "@/lib/auth";
import { PLAN_NAMES, PRICES, billingPeriod, planFeatures, type Plan } from "@/lib/entitlements";
import { affiliatesHere } from "@/lib/pages-here-server";
import { openedSwitch } from "@/lib/pages-switch-server";
import { FREE_STAYS_PRIVATE, PAYMENTS_NOT_OPEN, publicStripeReason } from "@/lib/payments";
import { getPlan, visibleOnPortfolio } from "@/lib/plan";
import { portfolioKind } from "@/lib/portfolio-kind-server";
import { isPhase2Enabled } from "@/lib/site";
import { startOpen } from "@/lib/start-switch-server";
import { getStore, isSupabaseConfigured, LIVE_SUBSCRIPTION_STATUSES } from "@/lib/store";
import { isStripeConfigured, PAID_PLANS, paymentsOpen, type PaidPlan } from "@/lib/stripe";
import { trialEnd, lastTrialDay } from "@/lib/trial";
import { trialHere } from "@/lib/trial-server";
import { BUY_ON_TRIAL, OFFER, offerEnds, onTrial, START_IT, TRY_IT } from "@/lib/trial-words";
import { themesHere } from "@/lib/themes-here-server";
import { asSender, carry } from "@/lib/with";
import { openPortal, setDevelopmentPlan } from "./actions";

export const metadata: Metadata = { title: "Billing", robots: { index: false } };
export const dynamic = "force-dynamic";

/** Messages after a return from Stripe or a refused action (?status=…). */
const STATUS: Record<string, string> = {
  success: "Thanks. Your payment went through. Your plan changes here once Stripe confirms it, usually within a minute.",
  cancelled: "Checkout was cancelled. Nothing was charged.",
  // Just back from paying for Max on Premium, before Stripe has told us (decision 0068).
  moved: `Thanks. Your payment went through. You move to ${PLAN_NAMES.max} here once Stripe confirms it, usually within a minute.`,
  already: "You already have a paid plan. What you can change is under “Change or cancel” below.",
  unpaid: `You can move to ${PLAN_NAMES.max} once your last payment for ${PLAN_NAMES.premium} has gone through. If your card was turned down, update it in Manage billing.`,
  soon: `Your year of ${PLAN_NAMES.premium} is over within the hour. Come back after that to choose ${PLAN_NAMES.max}. Nothing was charged.`,
  unavailable: PAYMENTS_NOT_OPEN,
  choose: "Choose a plan first.",
  "no-subscription": "There's no subscription on this account to manage.",
  error: "Something went wrong with Stripe. Nothing was charged. Please try again.",
};

const DEV_PLANS: Plan[] = ["free", "premium", "max"];

const dateFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/London" });

export default async function BillingPage({ searchParams }: { searchParams: Promise<{ status?: string; reason?: string; with?: string }> }) {
  if (!isPhase2Enabled()) notFound();
  const user = await getCurrentUser();
  // Pricing's buttons lead here, so whoever sent them goes on to the log-in (decision 0062).
  if (!user) redirect(carry("/login?next=/account/billing", asSender((await searchParams).with)));

  const [plan, sub, trial, { status, reason, with: said }] = await Promise.all([getPlan(user.id), getStore().getSubscription(user.id), trialHere(user.id), searchParams]);
  const live = sub && LIVE_SUBSCRIPTION_STATUSES.includes(sub.status) ? sub : null;
  // On the free trial (decision 0069) they have the plan and haven't paid, so they can buy one as anybody on Free can.
  const trialLast = live ? null : trial.last;
  const unpaid = plan === "free" || trialLast !== null;
  const paidByStripe = Boolean(live) && (plan === "premium" || plan === "max");
  // Manage billing needs only the keys; choosing a plan needs payments open (lib/stripe.ts paymentsOpen).
  const stripeOn = isStripeConfigured();
  const open = await paymentsOpen();
  // At the portfolio switch the exhbts live on the portfolio, and /exhbts sends people there.
  const portfolioFirst = (await portfolioKind(await isAdmin(user))) === "page";
  const devTools = process.env.NODE_ENV !== "production" && !isSupabaseConfigured();
  // Free while nobody can pay: the page says that first, what is true of their exhbts and the way back, and nothing more
  // about plans: no page at an address they can't have yet, and no Upgrade with nothing to choose.
  const freeClosed = plan === "free" && !open;
  // Where the page says itself that payments aren't open, a Choose pressed once they had closed (?status=unavailable)
  // adds no second line saying it again.
  const saysClosed = !open && plan !== "institutional" && !(paidByStripe && stripeOn);
  const stripeReason = status === "error" ? publicStripeReason(reason) : undefined;
  const message = stripeReason ?? (status && !(status === "unavailable" && saysClosed) ? STATUS[status] : undefined);
  const back = portfolioFirst ? { href: "/portfolio", label: "Back to your exhbt" } : { href: "/exhbts", label: "Back to your projects" };
  // A step up is an order of its own (decision 0068). Not from a plan we gave, or one whose last payment didn't come.
  const pastDue = live?.status === "past_due";
  const canMove = open && paidByStripe && plan === "premium" && live!.subscriptionId.startsWith("sub_");
  // Free while anyone can pay: a drawing of their page, at the address reserved for them or one like it. Paid and just back from Stripe: what comes next.
  const store = getStore();
  const [profile, exhbts] = unpaid && open ? await Promise.all([store.getPortfolioProfile(user.id), store.listExhbts(user.id)]) : [null, []];
  const newThemes = (await themesHere()).on;
  const reserves = await startOpen();
  const opened = await openedSwitch();
  // Who sent them, asked while they can still buy a first plan (decision 0062). Null while affiliates aren't here.
  const sender = unpaid && open && (await affiliatesHere()) ? ((await ifReady(senderOf(user.id, said))) ?? "not ready") : null;
  const paidNow = status === "success" && trialLast === null && (plan === "premium" || plan === "max");
  const movedNow = status === "moved" && plan === "max";
  // An address reserved on Free (decision 0045) is theirs already, so nobody is asked to choose one twice.
  const named = profile?.username ?? (paidNow ? (await store.getPortfolioProfile(user.id)).username : null);
  // Somebody who comes back to a plan with projects published before is online at once, so they aren't told to publish.
  const online = paidNow && named && visibleOnPortfolio(plan, await store.listExhbts(user.id)).length > 0 ? portfolioHost(named) : null;

  /** A plan to buy, with the button to its order. An Astryx Card at its resting elevation, so the theme's satin finish reaches it (decision 0034). */
  const card = (p: PaidPlan, label: string, variant: "primary" | "secondary") => (
    <li key={p} className="flex">
      <Card padding={5} className="flex grow flex-col">
        <h3>{PLAN_NAMES[p]}</h3>
        <p className="mt-1 text-graphite">
          <span className="font-mono text-ink">{PRICES[p]}</span> a {billingPeriod(p)}
        </p>
        <FeatureList items={planFeatures(p, { newThemes, reserves, opened })} className="mt-3 text-sm" />
        <div className="mt-auto pt-5">
          <Button href={carry(`/account/billing/order?plan=${p}`, asSender(said))} variant={variant}>{label}</Button>
        </div>
      </Card>
    </li>
  );

  return (
    <Page title="Billing" back={{ href: "/account", label: "Account" }}>
      {trial.offered && plan === "free" && (
        // Before anything that is paid for: it is what somebody here can have today, whether or not anyone can pay.
        <Card padding={5}>
          <section aria-labelledby="trial" data-trial-card="">
            <h2 id="trial">{TRY_IT}</h2>
            <p className="mt-2">{OFFER}</p>
            <p className="mt-2 text-graphite">{offerEnds(lastTrialDay(trialEnd(Date.now())))}</p>
            <div className="mt-4">
              <StartTrial label={START_IT} size="md" hint={null} />
            </div>
          </section>
        </Card>
      )}
      {freeClosed && (
        // The first thing under the heading. Before, a Free page opened on "Put your portfolio online" and a mock of a page
        // at an address, and said this two screens down under "Upgrade" (shot 078).
        <div data-free-closed="">
          <p className="font-semibold" data-payments-closed="">
            {PAYMENTS_NOT_OPEN}
          </p>
          <p className="mt-2">
            {FREE_STAYS_PRIVATE} See what each plan includes on the <Link href="/pricing" className="link">pricing page</Link>.
          </p>
          <div className="mt-4">
            <Button href={back.href} variant={trial.offered ? "secondary" : "primary"}>
              {back.label}
            </Button>
          </div>
        </div>
      )}
      {paidNow ? (
        <Notice status="success" title={`You're on ${PLAN_NAMES[plan]}. ${online ? `Your exhbt is online at ${online}.` : `Next: ${named ? "publish your projects" : "choose your address, then publish"}.`}`} />
      ) : movedNow ? (
        <Notice status="success" title={`You’re on ${PLAN_NAMES.max} now. Your page and your projects stay as they are.`} />
      ) : (
        message && <Notice status={status === "success" || status === "moved" ? "success" : status === "error" ? "error" : "info"} title={message} />
      )}
      {(status === "success" || status === "moved") && portfolioFirst && (
        <div>
          <Button href="/portfolio" size="sm">Back to your exhbt</Button>
        </div>
      )}

      {plan === "free" && open && (
        <PageSection id="online" title="Put your exhbt online" lead={named ? "Your address is reserved for you. Choose a plan below to publish your page there." : "Choose a plan below to publish your page at an address like this."}>
          <PortfolioPreview
            host={portfolioHost(profile?.username || "name")}
            name={profile?.name ?? ""}
            titles={exhbts.map((e) => e.doc.title).filter(Boolean)}
          />
        </PageSection>
      )}

      <PageSection id="current" title={<>Your plan: <span data-testid="current-plan">{PLAN_NAMES[plan]}</span></>}>
        <FeatureList items={planFeatures(plan === "institutional" ? "max" : plan, { newThemes, reserves, opened })} />
        {trialLast && (
          <p className="mt-4" data-on-trial="">
            {onTrial(trialLast)}
          </p>
        )}
        {plan === "institutional" && <p className="mt-4 text-graphite">Your university&rsquo;s licence covers this, so there&rsquo;s nothing to pay.</p>}
        {/* True whether or not they've cancelled: a plan cancelled in Stripe's billing page stays live to the period's end,
            and nothing stored here says it was cancelled (audit L21). */}
        {live?.renewsAt && (
          <p className="mt-4 text-graphite">
            {pastDue
              ? "Your last payment didn't go through. Stripe will try again; you can update your card in Manage billing."
              : `Paid up to ${dateFormat.format(new Date(live.renewsAt))}. It renews then unless you’ve cancelled.`}
          </p>
        )}
      </PageSection>

      {/* Free while nobody can pay has said all of this at the top, so there is no Upgrade with nothing to choose. */}
      {plan !== "institutional" && !freeClosed && (
        <PageSection id="change" title={paidByStripe ? "Change or cancel" : trialLast ? "Choose a plan" : plan === "free" ? "Upgrade" : "Change plan"}>
          {!(paidByStripe && stripeOn) && !open ? (
            <>
              <p>
                {PAYMENTS_NOT_OPEN} See what each plan includes on the <Link href="/pricing" className="link">pricing page</Link>.
              </p>
              <div className="mt-4">
                <Button href={back.href} variant="primary">
                  {back.label}
                </Button>
              </div>
            </>
          ) : paidByStripe ? (
            <>
              <p>Change your card, see invoices or cancel in Stripe&rsquo;s billing page.</p>
              <div className="mt-4">
                <form action={openPortal}>
                  <Button type="submit" variant="primary">Manage billing</Button>
                </form>
              </div>
              {plan === "max" ? (
                <p className="mt-6" data-to-premium="">
                  To go to {PLAN_NAMES.premium}, end {PLAN_NAMES.max} in Manage billing, and choose {PLAN_NAMES.premium} here when it stops. Nothing is deleted.
                </p>
              ) : canMove && pastDue ? (
                // Said once: sent back here from the order, the line at the top says it.
                status !== "unpaid" && <p className="mt-6">You can move to {PLAN_NAMES.max} once your last payment has gone through.</p>
              ) : (
                canMove && (
                  <>
                    <p className="mt-6" data-to-max="">
                      Move to {PLAN_NAMES.max} and what&rsquo;s left of {PLAN_NAMES.premium} comes off your first payment. You see the sum before you pay.
                    </p>
                    <ul className="mt-4 grid gap-4 sm:grid-cols-2">{card("max", `Move to ${PLAN_NAMES.max}`, "secondary")}</ul>
                  </>
                )
              )}
            </>
          ) : (
            // Each plan's button leads to the page with its key facts, its tick and the way to pay (./order, decision 0066).
            <>
              {trialLast && <p className="mb-4">{BUY_ON_TRIAL}</p>}
            {sender === "not ready" ? <p className="hint mb-4">{NOT_READY}</p> : sender && <Sender key={sender.is.name} {...sender.is} />}
              <ul className="grid gap-4 sm:grid-cols-2">
                {PAID_PLANS.map((p) => card(p, `Choose ${PLAN_NAMES[p]}`, p === "premium" && !trial.offered ? "primary" : "secondary"))}
              </ul>
            </>
          )}
          {/* What the trial leaves behind is said above, with its day. */}
          {!trialLast && (
            <p className="mt-6 text-sm text-graphite">
              {plan === "max" && paidByStripe ? "On a smaller plan, your" : "If you move to a smaller plan, nothing is deleted. Your"} exhbt shows as many published projects as that plan
              allows, in your order. On {PLAN_NAMES.free} it isn&rsquo;t public, so your address stops opening until
              you&rsquo;re back on {PLAN_NAMES.premium} or {PLAN_NAMES.max}.
            </p>
          )}
        </PageSection>
      )}

      {devTools && (
        <section aria-labelledby="dev-plan" className="rounded-[var(--radius-container)] border border-dashed border-field p-5">
          <h2 id="dev-plan" className="text-base font-semibold">Development: set plan</h2>
          <p className="mt-1 text-sm text-graphite">Only on a local server without Supabase. It changes the plan straight away, with no payment.</p>
          <div className="mt-3 flex flex-wrap gap-2" role="group" aria-labelledby="dev-plan">
            {DEV_PLANS.map((p) => (
              <form key={p} action={setDevelopmentPlan.bind(null, p)}>
                <Button type="submit" size="sm">{PLAN_NAMES[p]}</Button>
              </form>
            ))}
          </div>
        </section>
      )}
    </Page>
  );
}
