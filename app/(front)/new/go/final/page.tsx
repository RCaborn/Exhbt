import { BuildButton } from "@/components/front/Action";
import { Frame } from "@/components/front/Frame";
import { Final } from "@/components/front/go/final/Final";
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

export const metadata = landingMetadata("/go/final", "Your best work is called final_FINAL_v3.docx", "The file you’ve already got is enough. Exhbt turns it into a page you can send to employers.");
export const dynamic = "force-dynamic";

/** The landing page that starts from the file (decision 0070): a heap of badly named ones, and the page one of them becomes. */
export default async function GoFinal({ searchParams }: { searchParams: Promise<{ with?: string | string[] }> }) {
  const sender = landingSender("final", (await searchParams).with);
  const open = await paymentsOpen();
  return (
    <Frame at="/go/final" ads sender={sender}>
      <div className="front-wrap front-go-final">
        <Title lines={[["Your best work", "is called"], "final_FINAL_v3.docx."]} />
        <div>
          <p className="front-lead">Exhbt turns the file you’ve already got into a page for employers.</p>
          <div className="front-go-act">
            <BuildButton size="xl" sender={sender} />
            <PlanNote open={open} />
          </div>
        </div>
        <Final sender={sender} />
      </div>
      <div className="front-wrap front-go-asked">
        <h2 className="sr-only">Questions</h2>
        <Questions items={(await homeQuestions(open)).slice(0, 2)} />
      </div>
      {frontGraphs() && <CloudMarks />}
      <NameBlock title={["File it under", "your name."]} note={<PlanNote open={open} className="front-own-note" />} sender={sender} />
    </Frame>
  );
}
