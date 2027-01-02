import { Frame } from "@/components/front/Frame";
import { landingMetadata } from "@/components/front/go/landingMetadata";
import { Questions } from "@/components/front/Questions";
import { Title } from "@/components/front/Title";
import { ExampleRadar } from "@/components/home/ExampleRadar";
import { StartForm } from "@/components/home/StartForm";
import { IdeaCard } from "@/components/roadmap/IdeaCard";
import { ENTITLEMENTS } from "@/lib/entitlements";
import { GAP_IDEAS } from "@/lib/front/gaps-example";
import { SOURCING_LINE } from "@/lib/jobs/claim";
import { landingSender } from "@/lib/landings";
import "@/components/front/go/go.css";

export const metadata = landingMetadata("/go/roadmap", "Find out which skills you’re missing", "Type the job you want, or paste its advert. Your free roadmap shows what it asks for and where you stand.");
export const dynamic = "force-dynamic";

const EACH_MONTH = ENTITLEMENTS.free.roadmapsPer30Days;
const QUESTIONS = [
  { q: "Is it really free?", a: `Yes, and we don’t ask for a card. Free covers ${EACH_MONTH === 1 ? "one new roadmap" : `${EACH_MONTH} new roadmaps`} every 30 days, with the project ideas.` },
  { q: "Do I need a CV?", a: "No. You can skip that step and type your education and skills. If you have a CV, it gives us more to compare with the job." },
  { q: "Where do the levels come from?", a: `They’re AI estimates, worked out from what you tell us about yourself. ${SOURCING_LINE} Check both against the advert before you rely on them.` },
];

/** The landing page that leads with the free roadmap (decision 0069). Its one action is the job, typed or a whole advert pasted. */
export default async function GoRoadmap({ searchParams }: { searchParams: Promise<{ with?: string | string[] }> }) {
  const sender = landingSender("roadmap", (await searchParams).with);
  return (
    <Frame at="/go/roadmap" ads sender={sender}>
      <div className="front-wrap front-go-gaps">
        <div className="front-go-ask">
          <Title lines={["Find out which", "skills you’re", "missing."]} />
          <p className="front-lead">Type the job you want, or paste its advert. Your roadmap shows what it asks for and where you stand. It’s free, and you don’t need an account.</p>
          <StartForm id="go-job" sender={sender} />
        </div>
        <ExampleRadar ideas={GAP_IDEAS} />
      </div>
      <section className="front-wrap front-go-ideas" aria-labelledby="go-ideas">
        <div>
          <h2 id="go-ideas" className="front-h2">
            Then get three projects to close the gaps.
          </h2>
          <p className="front-lead">We ask for your name and email before we show you yours.</p>
          <p className="front-fact">Example: these three are made up, for Alex and the job above.</p>
        </div>
        <div className="front-go-cards" data-nosnippet="">
          {GAP_IDEAS.map((idea) => (
            <IdeaCard key={idea.title} idea={idea} as="h3" className="bg-surface" />
          ))}
        </div>
      </section>
      <div className="front-wrap front-go-asked">
        <h2 className="sr-only">Questions</h2>
        <Questions items={QUESTIONS} />
      </div>
      <section className="front-go-end" aria-labelledby="go-end">
        <div className="front-wrap">
          <h2 id="go-end" className="front-h2">
            What job do you want?
          </h2>
          <StartForm id="go-job-again" tone="band" sender={sender} />
        </div>
      </section>
    </Frame>
  );
}
