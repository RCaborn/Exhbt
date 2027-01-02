import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Card } from "@astryxdesign/core/Card";
import { Said } from "@/components/billing/Said";
import { Button } from "@/components/ui/Button";
import { CheckboxField } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Notice";
import { Page, PageSection } from "@/components/ui/Page";
import { getCurrentUser } from "@/lib/auth";
import { PLAN_NAMES } from "@/lib/entitlements";
import { START_NOW_NEEDED, START_NOW_REQUEST } from "@/lib/legal";
import { openedSwitch } from "@/lib/pages-switch-server";
import { getPlan } from "@/lib/plan";
import { fullDetails, keyFacts, londonDay, plusYear, STRIPE_AWAY, SUM_CHANGED, SUM_UNKNOWN } from "@/lib/plan-facts";
import { moveFrom } from "@/lib/plan-move-server";
import { isPhase2Enabled } from "@/lib/site";
import { getStore, LIVE_SUBSCRIPTION_STATUSES } from "@/lib/store";
import { isPaidPlan, paymentsOpen } from "@/lib/stripe";
import { themesHere } from "@/lib/themes-here-server";
import { asSender, carry } from "@/lib/with";
import { startCheckout } from "../actions";
import { InView } from "../InView";

export const metadata: Metadata = { title: "Check your order", robots: { index: false } };
export const dynamic = "force-dynamic";

const BILLING = "/account/billing";

/**
 * The last page of ours before somebody pays (decision 0066). The law wants a plan's key facts together, apart from anything
 * else and with nothing to press to read them (s.256(3) of the Digital Markets, Competition and Consumers Act 2024), so the card
 * holds them and nothing more. The tick, one button and where they pay follow it, and then the full details, open.
 * Whoever can't order is sent to where they can do something about it.
 *
 * Somebody on Premium may order Max (decision 0068). What is left of Premium comes off, by Stripe's word on what they paid for it, so
 * without Stripe's answer there is no sum to agree to, and no form.
 */
export default async function OrderPage({ searchParams }: { searchParams: Promise<{ plan?: string; status?: string; with?: string }> }) {
  if (!isPhase2Enabled()) notFound();
  const { plan, status, with: sender } = await searchParams;
  const user = await getCurrentUser();
  if (!user) redirect(carry(`/login?next=${encodeURIComponent(isPaidPlan(plan) ? `${BILLING}/order?plan=${plan}` : BILLING)}`, asSender(sender)));
  if (!(await paymentsOpen())) redirect(`${BILLING}?status=unavailable`);
  if (!isPaidPlan(plan)) redirect(`${BILLING}?status=choose`);
  const [has, sub] = await Promise.all([getPlan(user.id), getStore().getSubscription(user.id)]);
  const move = sub && LIVE_SUBSCRIPTION_STATUSES.includes(sub.status) ? await moveFrom(sub, plan) : null;
  if (move === "away")
    return (
      <Page title="Check your order" back={{ href: BILLING, label: "Billing" }}>
        <Notice status="error" title={SUM_UNKNOWN.title}>
          <Said>{SUM_UNKNOWN.more}</Said>
        </Notice>
        <div>
          <Button href={`${BILLING}/order?plan=${plan}`} variant="primary">Try again</Button>
        </div>
      </Page>
    );
  if (typeof move === "string") redirect(`${BILLING}?status=${move}`);
  // A university's licence covers it, which Billing says.
  if (has === "institutional") redirect(BILLING);

  const now = new Date().toISOString();
  const features = { newThemes: (await themesHere()).on, opened: await openedSwitch() };
  return (
    <Page title="Check your order" back={{ href: carry(BILLING, asSender(sender)), label: "Billing" }}>
      <form noValidate action={startCheckout.bind(null, plan)} className="flex flex-col gap-6">
        {(status === "changed" || status === "away") && <Notice status="error" title={status === "changed" ? SUM_CHANGED : STRIPE_AWAY} />}
        {/* The sum this page shows, to be compared with the day's when they press. */}
        {move && <input type="hidden" name="left" value={move.left} />}
        <Card padding={5}>
          <section aria-labelledby="plan">
            <h2 id="plan">{PLAN_NAMES[plan]}</h2>
            <dl data-key-facts="" className="mt-4 flex flex-col gap-4">
              {keyFacts(plan, undefined, undefined, move ?? undefined).map(({ name, said }) => (
                <div key={name} className="sm:grid sm:grid-cols-[13rem_1fr] sm:gap-x-6">
                  <dt className="font-semibold">{name}</dt>
                  <dd>
                    <Said>{said}</Said>
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        </Card>
        <div id="start-now" className="flex flex-col gap-4">
          {status === "agree" && (
            <InView>
              <Notice status="error" title={START_NOW_NEEDED} />
            </InView>
          )}
          <CheckboxField name="startNow" label={START_NOW_REQUEST} required />
          {/* The log-in pages' line (app/(app)/login/AgreeLine.tsx) here too: whoever made their account before that line was
              there hasn't seen it. Outside the tick, which asks only to start now. */}
          <p className="hint" data-plan-agree="">
            By paying you agree to the <Link href="/legal/terms#cancelling" className="link">terms</Link>, which say how cancelling and
            refunds work. The <Link href="/legal/privacy" className="link">privacy policy</Link> says how we use your data.
          </p>
          <div>
            <Button type="submit" variant="primary">Go to payment</Button>
          </div>
          <p className="hint" data-plan-pay="">
            You pay on Stripe&rsquo;s page, by card or another way it shows there. There&rsquo;s no limit on where you can use Exhbt.
          </p>
        </div>
      </form>

      <PageSection id="details" title="The full details">
        <div data-full-details="" className="flex flex-col gap-6">
          {fullDetails(plan, { day: londonDay(now), renews: londonDay(plusYear(now)), features, move: move ?? undefined }).map(({ name, said, list }) => (
            <section key={name}>
              <h3 className="text-base">{name}</h3>
              {list ? (
                <ul className="mt-1 list-disc space-y-1 pl-5">
                  {said.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ul>
              ) : (
                said.map((s) => (
                  <p key={s} className="mt-1">
                    <Said>{s}</Said>
                  </p>
                ))
              )}
            </section>
          ))}
        </div>
      </PageSection>
    </Page>
  );
}
