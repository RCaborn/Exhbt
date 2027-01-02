import { BuildButton } from "@/components/front/Action";
import { Frame } from "@/components/front/Frame";
import { landingMetadata } from "@/components/front/go/landingMetadata";
import { PlanNote } from "@/components/front/go/PlanNote";
import { CloudMarks } from "@/components/front/home/Clouds";
import { homeQuestions } from "@/components/front/home/homeQuestions";
import { NameBlock } from "@/components/front/home/NameBlock";
import { Said } from "@/components/front/home/Said";
import { Questions } from "@/components/front/Questions";
import { Title } from "@/components/front/Title";
import { frontGraphs } from "@/lib/front/preview";
import { landingSender } from "@/lib/landings";
import { paymentsOpen } from "@/lib/stripe";
import "@/components/front/go/go.css";

export const metadata = landingMetadata("/go/cv", "Show the work behind your CV", "A CV has one line for a project. Build a page that shows what you asked, what you did and what you found.");
export const dynamic = "force-dynamic";

/** The landing page for somebody applying now (decision 0069): a line of a CV, and the page behind it. */
export default async function GoCv({ searchParams }: { searchParams: Promise<{ with?: string | string[] }> }) {
  const sender = landingSender("cv", (await searchParams).with);
  const open = await paymentsOpen();
  return (
    <Frame at="/go/cv" ads sender={sender}>
      <div className="front-wrap front-go-cv">
        <Title lines={["Show the work", "behind your CV."]} size="home" />
        <p className="front-lead">A CV has one line for a project. Your exhbt has a page for it, with what you asked, what you did and what you found.</p>
        <div className="front-go-act">
          <BuildButton size="xl" sender={sender} />
          <PlanNote open={open} />
        </div>
      </div>
      <Said />
      <div className="front-wrap front-go-asked">
        <h2 className="sr-only">Questions</h2>
        <Questions items={await homeQuestions(open)} />
      </div>
      {frontGraphs() && <CloudMarks />}
      <NameBlock title={["Put your", "name on it."]} note={<PlanNote open={open} className="front-own-note" />} sender={sender} />
    </Frame>
  );
}
