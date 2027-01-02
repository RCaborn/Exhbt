import { BuildButton } from "@/components/front/Action";
import { Frame } from "@/components/front/Frame";
import { DemoVideo } from "@/components/front/go/DemoVideo";
import { landingMetadata } from "@/components/front/go/landingMetadata";
import { PlanNote } from "@/components/front/go/PlanNote";
import { CloudMarks } from "@/components/front/home/Clouds";
import { homeQuestions } from "@/components/front/home/homeQuestions";
import { NameBlock } from "@/components/front/home/NameBlock";
import { Questions } from "@/components/front/Questions";
import { Title } from "@/components/front/Title";
import { frontGraphs } from "@/lib/front/preview";
import { landingSender } from "@/lib/landings";
import { paymentsOpen } from "@/lib/stripe";
import "@/components/front/go/go.css";

export const metadata = landingMetadata("/go/video", "Watch coursework become a page", "A short demo of Exhbt, from a finished report to a project on a page of its own.");
export const dynamic = "force-dynamic";

/** What the video shows, in its own order (scripts/demo-video/README.md). */
const STEPS = [
  "Alex types a name, says where they’re heading and adds a finished report.",
  "Exhbt reads the report and marks the numbers in it while the AI writes.",
  "Then a finished project, with its question, its steps and a graph of the result. It’s our own example, and not what the AI wrote from that report.",
  "Under the graph are more findings, what Alex would do next and the skills used.",
  "Alex’s exhbt, with four projects on it, and two other looks tried on.",
];

/** The landing page built round the demo (decision 0070). What it shows is in words too, for anybody who won't play it. */
export default async function GoVideo({ searchParams }: { searchParams: Promise<{ with?: string | string[] }> }) {
  const sender = landingSender("video", (await searchParams).with);
  const open = await paymentsOpen();
  return (
    <Frame at="/go/video" ads sender={sender}>
      <div className="front-wrap front-go-video">
        <Title lines={[["Watch coursework", "become a page."]]} />
        <DemoVideo />
        <div className="front-go-act">
          <BuildButton size="xl" sender={sender} />
          <PlanNote open={open} />
        </div>
      </div>
      <section className="front-wrap front-go-steps" aria-labelledby="go-steps">
        <div>
          <h2 id="go-steps" className="front-h2">
            What happens in it
          </h2>
          <p className="front-lead">It’s about 40 seconds long, with no sound.</p>
        </div>
        <ol>
          {STEPS.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </section>
      <div className="front-wrap front-go-asked">
        <h2 className="sr-only">Questions</h2>
        <Questions items={(await homeQuestions(open)).slice(0, 2)} />
      </div>
      {frontGraphs() && <CloudMarks />}
      <NameBlock title={["Now make", "yours."]} note={<PlanNote open={open} className="front-own-note" />} sender={sender} />
    </Frame>
  );
}
