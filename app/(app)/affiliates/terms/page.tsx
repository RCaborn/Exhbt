import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteLink } from "@/components/site/SiteLink";
import { DAYS_HELD, DAYS_TO_PAY, LEAST_PENCE } from "@/lib/affiliates";
import { affiliatesSwitch } from "@/lib/affiliates-switch-server";
import { CONTACT_EMAIL } from "@/lib/business";
import { AFFILIATE_REWARD, PLAN_NAMES } from "@/lib/entitlements";
import { AFFILIATE_TERMS, CHANGE_OF_MIND_DAYS, dayLabel } from "@/lib/legal";
import { affiliatesHere } from "@/lib/pages-here-server";
import { marketingMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  if (!(await affiliatesHere())) return { title: "Page not found" };
  return { ...marketingMetadata("affiliates-terms"), ...(!(await affiliatesSwitch()) && { robots: { index: false } }) };
}

const Email = () => (
  <a className="link" href={`mailto:${CONTACT_EMAIL}`}>
    {CONTACT_EMAIL}
  </a>
);

/**
 * What somebody agrees to as they join (decision 0062). They stand here and not with the other legal pages, which are made once for
 * everybody, so that an admin can read them before they are on. The rules are lib/affiliates.ts's: change both, and the date in
 * lib/legal.ts, together.
 */
export default async function AffiliateTermsPage() {
  if (!(await affiliatesHere())) notFound();
  return (
    <>
      <div className="[background-image:var(--exhbt-finish-ground)]">
        <div className="mx-auto max-w-[68ch] px-4 pt-14 sm:px-8 lg:pt-20">
          <h1>Terms for affiliates</h1>
          <p className="hint mt-3">Last updated {dayLabel(AFFILIATE_TERMS)}.</p>
        </div>
      </div>
      <div className="mx-auto max-w-[68ch] px-4 sm:px-8">
        <div className="prose-read mt-8">
          <p>
            You share your link, and we pay you {AFFILIATE_REWARD} for each new student who pays for their first year through it. These
            terms come on top of our <SiteLink href="/legal/terms" className="link">terms of use</SiteLink>.
          </p>

          <h2>Who can join</h2>
          <p>
            You&rsquo;re 18 or over and have a UK bank account. You&rsquo;re not in the UK on a Student visa: it bars being self-employed,
            and this counts as that. Joining doesn&rsquo;t make you our employee or our agent, and you can&rsquo;t agree to anything on
            our behalf.
          </p>

          <h2>What counts</h2>
          <p>A student counts once, when all of these are true:</p>
          <ul>
            <li>Your name is on their account. It gets there when they sign up through your link, or type your name in Billing.</li>
            <li>It&rsquo;s their first plan, {PLAN_NAMES.premium} or {PLAN_NAMES.max}, paid for a year at full price or up to £1 under it.</li>
            <li>They pay within {DAYS_TO_PAY} days of making their account.</li>
            <li>They aren&rsquo;t you, and they haven&rsquo;t paid for a plan before.</li>
          </ul>
          <p>
            Renewals and changes of plan don&rsquo;t count. If a student gets their money back, or their bank takes it back, that sale no
            longer counts. If we had paid you for it, we take it off your next payment. We never ask you to send money back.
          </p>

          <h2>When we pay</h2>
          <p>
            A sale takes {DAYS_HELD} days to process. On the 1st of each month we pay, by bank transfer, every sale that had been processed
            before that day began, once they come to £{LEAST_PENCE / 100}. Less than that waits for the next month. A student has{" "}
            {CHANGE_OF_MIND_DAYS} days to change their mind, and while they still can we may leave that sale for the month after, unless
            that would make the rest wait too. We email you to ask which account to pay into, and we don&rsquo;t keep your bank details on
            Exhbt.
          </p>
          <p>
            It&rsquo;s your income, so any tax on it is yours to report and pay. If you share your link for a society, you and the society
            settle between you whose money it is.
          </p>

          <h2>What we ask of you</h2>
          <ul>
            <li>
              Say it&rsquo;s an ad, every time. Put &ldquo;Ad&rdquo; first, where people see it before anything else. UK advertising rules
              ask that of you and of us.
            </li>
            <li>Say only what&rsquo;s true. Don&rsquo;t promise anybody a job, a grade or a price we don&rsquo;t offer.</li>
            <li>
              Don&rsquo;t send it to people who haven&rsquo;t agreed to hear from you: no bulk emails, texts or direct messages to
              strangers.
            </li>
            <li>Don&rsquo;t pay students to sign up, sign up in somebody else&rsquo;s name, or buy adverts on our name.</li>
            <li>Don&rsquo;t pass yourself off as Exhbt, or as your university.</li>
          </ul>

          <h2>What you see, and what we keep</h2>
          <p>
            You see how many people opened your link, started an exhbt or a roadmap, made an account, paid and got their money back,
            and in which week each one paid. You never see who. We keep your name in the link, the day you joined, the terms you agreed to, and what we&rsquo;ve paid you. Students see your name as it is in
            your link. The <SiteLink href="/legal/privacy" className="link">privacy policy</SiteLink> has the rest.
          </p>

          <h2>Pausing and leaving</h2>
          <p>
            We can pause your link if something looks wrong, such as several students paying with one card. While it&rsquo;s paused it
            sends nobody and we pay nothing. We&rsquo;ll tell you why, and if nothing was wrong you&rsquo;re paid what you were owed. If
            you broke these terms, we can close your link and keep back what came from it.
          </p>
          <p>
            You can close your link yourself, on your <Link href="/affiliates/dashboard" className="link">dashboard</Link>. Nothing new
            counts after that, and on the next 1st we pay whatever has been processed, however small. If you delete your account we can&rsquo;t
            pay you, so ask for your money first.
          </p>

          <h2>Changes</h2>
          <p>
            We can change these terms, the amount included, or stop this altogether. We&rsquo;ll email you at least 30 days before. A
            student who has already paid keeps counting at the amount of that day.
          </p>

          <h2>Contact</h2>
          <p>
            Questions about these terms: <Email />.
          </p>
        </div>
      </div>
    </>
  );
}
