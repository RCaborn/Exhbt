import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { BuildButton } from "@/components/front/Action";
import { Frame } from "@/components/front/Frame";
import { landingMetadata } from "@/components/front/go/landingMetadata";
import { Days } from "@/components/front/go/trial/Days";
import { CloudMarks } from "@/components/front/home/Clouds";
import { homeQuestions } from "@/components/front/home/homeQuestions";
import { NameBlock } from "@/components/front/home/NameBlock";
import { Questions } from "@/components/front/Questions";
import { Title } from "@/components/front/Title";
import { SiteLink } from "@/components/site/SiteLink";
import { priceEach, TRIAL_DAYS, TRIAL_PLAN } from "@/lib/entitlements";
import { frontGraphs } from "@/lib/front/preview";
import { adsPageFor, landingSender } from "@/lib/landings";
import { paymentsOpen } from "@/lib/stripe";
import { trialSwitch } from "@/lib/trial-switch-server";
import { CHARGED_TITLE, chargedAnswer, FIRST_BUILD, LANDING_LEAD, LANDING_TITLE, landingNote, START_IT, THEN_PRESS, THEN_SEND, WHO, WHO_TITLE } from "@/lib/trial-words";
import { carry } from "@/lib/with";
import "@/components/front/go/go.css";

/** Next writes a page's title into the answer that sends people on, too, so while the trial is off that doesn't name it either. */
export async function generateMetadata(): Promise<Metadata> {
  return (await trialSwitch()) ? landingMetadata("/go/trial", LANDING_TITLE, LANDING_LEAD) : { robots: { index: false, follow: false } };
}

export const dynamic = "force-dynamic";

/**
 * The landing page for the free trial (decisions 0069 and 0070): what an employer sees on each of its days and on the day after. The
 * trial starts at a press in Billing, so a stranger is asked to build first, and the quiet link is for somebody who has. While the
 * trial is off a link sent out before leads to the ads page.
 */
export default async function GoTrial({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const asked = await searchParams;
  if (!(await trialSwitch())) redirect(adsPageFor("trial", asked));
  const sender = landingSender("trial", asked.with);
  const open = await paymentsOpen();
  const price = open ? priceEach(TRIAL_PLAN) : undefined;
  return (
    <Frame at="/go/trial" ads sender={sender}>
      <div className="front-wrap front-go-trial">
        <Title lines={["Your work online,", `free for ${TRIAL_DAYS} days.`]} size="home" />
        <p className="front-lead">{LANDING_LEAD}</p>
        <div className="front-go-act">
          <BuildButton size="xl" sender={sender} />
          <p className="front-go-note">{landingNote(price)}</p>
        </div>
        <p className="front-go-have">
          Built yours already?{" "}
          <SiteLink href={carry("/account/billing", sender)} className="link">
            {START_IT}
          </SiteLink>
        </p>
      </div>
      <Days />
      <section className="front-wrap front-go-steps" aria-labelledby="go-steps">
        <h2 id="go-steps" className="front-h2">
          How the trial works
        </h2>
        <ol>
          {[FIRST_BUILD, THEN_PRESS, THEN_SEND].map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </section>
      <div className="front-wrap front-go-asked">
        <h2 className="sr-only">Questions</h2>
        <Questions items={[{ q: CHARGED_TITLE, a: chargedAnswer(price) }, { q: WHO_TITLE, a: WHO }, ...(await homeQuestions(open)).slice(0, 1)]} />
      </div>
      {frontGraphs() && <CloudMarks />}
      <NameBlock title={["Build it first.", `Your ${TRIAL_DAYS} days can wait.`]} note={<p className="front-own-note">{landingNote(price)}</p>} sender={sender} />
    </Frame>
  );
}
