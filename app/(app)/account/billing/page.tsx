import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Card } from "@astryxdesign/core/Card";
import { Sender } from "@/components/affiliates/Sender";
import { FeatureList } from "@/components/site/FeatureList";
import { Button } from "@/components/ui/Button";
import { CheckboxField } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Notice";
import { PortfolioPreview } from "@/components/billing/PortfolioPreview";
import { Page, PageSection } from "@/components/ui/Page";
import { portfolioHost } from "@/lib/hosts";
import { isAdmin } from "@/lib/admin";
import { ifReady, NOT_READY, senderOf } from "@/lib/affiliates-server";
import { getCurrentUser } from "@/lib/auth";
import { PLAN_NAMES, PRICES, billingPeriod, planFeatures, priceEach, type Plan } from "@/lib/entitlements";
import { CONTACT_EMAIL } from "@/lib/business";
import { CHANGE_OF_MIND_DAYS, START_NOW_NEEDED, START_NOW_REQUEST } from "@/lib/legal";
import { affiliatesHere } from "@/lib/pages-here-server";
import { openedSwitch } from "@/lib/pages-switch-server";
import { FREE_STAYS_PRIVATE, PAYMENTS_NOT_OPEN, publicStripeReason } from "@/lib/payments";
import { getPlan } from "@/lib/plan";
import { portfolioKind } from "@/lib/portfolio-kind-server";
import { isPhase2Enabled } from "@/lib/site";
import { startOpen } from "@/lib/start-switch-server";
import { getStore, isSupabaseConfigured, LIVE_SUBSCRIPTION_STATUSES } from "@/lib/store";
import { isStripeConfigured, PAID_PLANS, paymentsOpen, type PaidPlan } from "@/lib/stripe";
import { themesHere } from "@/lib/themes-here-server";
import { asSender, carry } from "@/lib/with";
import { openPortal, setDevelopmentPlan, startCheckout } from "./actions";
import { InView } from "./InView";

export const metadata: Metadata = { title: "Billing", robots: { index: false } };
export const dynamic = "force-dynamic";

/** Messages after a return from Stripe or a refused action (?status=…). */
const STATUS: Record<string, string> = {
  success: "Thanks. Your payment went through. Your plan changes here once Stripe confirms it, usually within a minute.",
  cancelled: "Checkout was cancelled. Nothing was charged.",
  already: "You already have a subscription. Use Manage billing to change it.",
  unavailable: PAYMENTS_NOT_OPEN,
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

  const [plan, sub, { status, reason }] = await Promise.all([getPlan(user.id), getStore().getSubscription(user.id), searchParams]);
  const live = sub && LIVE_SUBSCRIPTION_STATUSES.includes(sub.status) ? sub : null;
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
  const other: PaidPlan = plan === "max" ? "premium" : "max";
  // Free while anyone can pay: a drawing of their page, at the address reserved for them or one like it. Paid and just back from Stripe: what comes next.
  const store = getStore();
  const [profile, exhbts] = plan === "free" && open ? await Promise.all([store.getPortfolioProfile(user.id), store.listExhbts(user.id)]) : [null, []];
  const newThemes = (await themesHere()).on;
  const reserves = await startOpen();
  const opened = await openedSwitch();
  // Who sent them, asked while they can still buy a first plan (decision 0062). Null while affiliates aren't here.
  const sender = plan === "free" && open && (await affiliatesHere()) ? ((await ifReady(senderOf(user.id, (await searchParams).with))) ?? "not ready") : null;
  const paidNow = status === "success" && (plan === "premium" || plan === "max");
  // An address reserved on Free (decision 0045) is theirs already, so nobody is asked to choose one twice.
  const named = profile?.username ?? (paidNow ? (await store.getPortfolioProfile(user.id)).username : null);

  return (
    <Page title="Billing" back={{ href: "/account", label: "Account" }}>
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
            <Button href={back.href} variant="primary">
              {back.label}
            </Button>
          </div>
        </div>
      )}
      {paidNow ? (
        <Notice status="success" title={`You're on ${PLAN_NAMES[plan]}. Next: ${named ? "publish your projects" : "choose your address, then publish"}.`} />
      ) : (
        message && <Notice status={status === "success" ? "success" : status === "error" ? "error" : "info"} title={message} />
      )}
      {status === "success" && portfolioFirst && (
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
        {plan === "institutional" && <p className="mt-4 text-graphite">Your university&rsquo;s licence covers this, so there&rsquo;s nothing to pay.</p>}
        {/* True whether or not they've cancelled: a plan cancelled in Stripe's billing page stays live to the period's end,
            and nothing stored here says it was cancelled (audit L21). */}
        {live?.renewsAt && (
          <p className="mt-4 text-graphite">
            {live.status === "past_due"
              ? "Your last payment didn't go through. Stripe will try again; you can update your card in Manage billing."
              : `Paid up to ${dateFormat.format(new Date(live.renewsAt))}. It renews then unless you’ve cancelled.`}
          </p>
        )}
      </PageSection>

      {/* Free while nobody can pay has said all of this at the top, so there is no Upgrade with nothing to choose. */}
      {plan !== "institutional" && !freeClosed && (
        <PageSection id="change" title={paidByStripe ? "Change or cancel" : plan === "free" ? "Upgrade" : "Change plan"}>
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
              <div className="mt-4 flex flex-wrap gap-3">
                <form action={openPortal.bind(null, false)}>
                  <Button type="submit" variant="primary">Manage billing</Button>
                </form>
                <form action={openPortal.bind(null, true)}>
                  <Button type="submit">{`Switch to ${PLAN_NAMES[other]} (${priceEach(other)})`}</Button>
                </form>
              </div>
            </>
          ) : (
            // One form for both plans, so the price, renewal, cancelling and refund words, the tick and the line about
            // the terms come once, directly above the plan buttons (reg 14(2) and reg 36(1) of the Consumer Contracts
            // Regulations 2013). Each button posts the form to Checkout for its own plan. noValidate: the action checks
            // the tick and Billing says why it refused, as the page's other refusals do.
            <>
            {sender === "not ready" ? <p className="hint mb-4">{NOT_READY}</p> : sender && <Sender key={sender.is.name} {...sender.is} />}
            <form noValidate>
              <ul className="grid gap-4 sm:grid-cols-2">
                {/* Each plan is an Astryx Card at its resting elevation, so the theme's satin finish reaches it (decision 0034). */}
                {PAID_PLANS.map((p) => (
                  <li key={p} className="flex">
                    <Card padding={5} className="flex grow flex-col">
                      <h3>{PLAN_NAMES[p]}</h3>
                      <p className="mt-1 text-graphite">
                        <span className="font-mono text-ink">{PRICES[p]}</span> a {billingPeriod(p)}
                      </p>
                      <FeatureList items={planFeatures(p, { newThemes, reserves, opened })} className="mt-3 text-sm" />
                    </Card>
                  </li>
                ))}
              </ul>
              <div id="start-now" className="mt-6 flex flex-col gap-4">
                {/* Agrees with the terms' "Paid plans" and "Cancelling and refunds" (app/(marketing)/legal/[doc]/page.tsx). */}
                {/* Cancelling here stops the renewal and refunds nothing, so the refund line says how to ask for one. */}
                <p data-plan-terms="">
                  {PAID_PLANS.map((p) => `${PLAN_NAMES[p]} is ${priceEach(p)}`).join(" and ")}, paid through Stripe.
                  Your plan renews automatically until you cancel, and you can cancel here at any time. If you change
                  your mind within {CHANGE_OF_MIND_DAYS} days of your first payment, email{" "}
                  <a href={`mailto:${CONTACT_EMAIL}`} className="link">{CONTACT_EMAIL}</a> and we&rsquo;ll refund it in
                  full.
                </p>
                {status === "agree" && (
                  <InView>
                    <Notice status="error" title={START_NOW_NEEDED} />
                  </InView>
                )}
                <CheckboxField name="startNow" label={START_NOW_REQUEST} required />
                {/* The log-in pages' line (app/(app)/login/AgreeLine.tsx) at the plan buttons too: whoever made their
                    account before that line was there hasn't seen it. Outside the tick, which asks only to start now. */}
                <p className="hint" data-plan-agree="">
                  By choosing a plan you agree to the <Link href="/legal/terms#cancelling" className="link">terms</Link>,
                  which say how cancelling and refunds work. The{" "}
                  <Link href="/legal/privacy" className="link">privacy policy</Link> says how we use your data.
                </p>
                <div className="flex flex-wrap gap-3">
                  {PAID_PLANS.map((p) => (
                    <Button key={p} type="submit" formAction={startCheckout.bind(null, p)} variant={p === "premium" ? "primary" : "secondary"}>
                      {`Choose ${PLAN_NAMES[p]}`}
                    </Button>
                  ))}
                </div>
              </div>
            </form>
            </>
          )}
          <p className="mt-6 text-sm text-graphite">
            If you move to a smaller plan, nothing is deleted. Your exhbt shows as many published projects as that plan
            allows, in your order. On {PLAN_NAMES.free} it isn&rsquo;t public, so your address stops opening until
            you&rsquo;re back on {PLAN_NAMES.premium} or {PLAN_NAMES.max}.
          </p>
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
