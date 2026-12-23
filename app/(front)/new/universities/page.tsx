import Link from "next/link";
import { LeadForm } from "@/app/(marketing)/universities/LeadForm";
import { ExampleLine } from "@/components/front/Alex";
import { Frame } from "@/components/front/Frame";
import { eightLooks } from "@/components/front/looks";
import { Questions } from "@/components/front/Questions";
import { Row, Rows } from "@/components/front/Rows";
import { SmallGraphs, SmallPage } from "@/components/front/SmallPage";
import { Title } from "@/components/front/Title";
import { Button } from "@/components/ui/Button";
import { ENTITLEMENTS, JOB_LINKS_LIVE, PLAN_NAMES } from "@/lib/entitlements";
import type { ExampleKey } from "@/lib/front/example-graphs";
import { marketingMetadata } from "@/lib/seo";
import "@/components/front/universities.css";

export const metadata = marketingMetadata("universities");

// Per request, as today's page is: which looks there are follows a switch read at runtime.
export const dynamic = "force-dynamic";

/** Which project leads on each of the eight pages, so no two beside each other start the same. */
const ORDERS: readonly (readonly ExampleKey[])[] = [
  ["small-planets", "power-demand", "galaxy-distances", "volunteer-rota"],
  ["power-demand", "volunteer-rota", "small-planets", "galaxy-distances"],
  ["galaxy-distances", "small-planets", "volunteer-rota", "power-demand"],
  ["volunteer-rota", "galaxy-distances", "power-demand", "small-planets"],
];

const QUESTIONS = [
  {
    q: "Who owns what students write?",
    a: "The student. They write and edit their own projects, choose which ones to publish, and can unpublish one at any time.",
  },
  {
    q: "Can a student stay out of search results?",
    a: "Yes. A setting in their exhbt asks search engines not to list it. Anyone who has the link can still open the page.",
  },
  {
    q: "Where is student data stored?",
    a: (
      <>
        Our database and files are in Paris, France. The companies that provide our AI, email, payments and hosting may process data outside the UK and EU. The{" "}
        <Link href="/legal/privacy" className="link">
          privacy policy
        </Link>{" "}
        names each one and the safeguards.
      </>
    ),
  },
  {
    q: "Does the AI make things up?",
    a: "The AI is told to use only what the student gave it. We check every number in a draft against their own material and flag any we can’t find, and the student decides what is published.",
  },
];

/** For universities: what a licence gives, Alex's page in all eight looks, what a university asks first, and today's enquiry form. */
export default async function NewUniversities() {
  const { max } = ENTITLEMENTS;
  const looks = await eightLooks();
  return (
    <Frame at="/universities">
      <div className="front-wrap front-page">
        <Title lines={["An exhbt", "for every student."]} />
        <p className="front-lead">
          A licence gives every student {PLAN_NAMES.max}, with up to {max.exhbts} projects at their own address
          {JOB_LINKS_LIVE ? `, ${max.roadmapsPer30Days} roadmaps a month and a link for each job.` : ` and ${max.roadmapsPer30Days} roadmaps a month.`}
        </p>
        <div className="front-uni-ask">
          <Button href="#contact" size="xl" variant="primary">
            Talk to us
          </Button>
        </div>
        <SmallGraphs />
        <div className="front-wall" aria-hidden>
          <div>
            {looks.map((look, i) => (
              <SmallPage key={look.id} theme={look} order={ORDERS[(i + (i > 3 ? 2 : 0)) % 4]} />
            ))}
          </div>
        </div>
        <ExampleLine />
        <div className="front-uni-lines">
          <ul className="front-vows">
            <li>Students own their work and choose what to publish.</li>
            <li>Their account data and files are stored in the EU, in Paris.</li>
          </ul>
          <Rows>
            <Row href="/demo">Open the example</Row>
            <Row href="/how-to-read-an-exhbt">See what an employer can and can’t check</Row>
          </Rows>
        </div>
        <Questions items={QUESTIONS} />
        {/* The name today's page has for it, so a link to it still arrives. */}
        <section id="contact" className="front-uni-talk" aria-labelledby="contact-title">
          <h2 id="contact-title" className="front-h2">
            Talk to us
          </h2>
          <LeadForm />
        </section>
      </div>
    </Frame>
  );
}
