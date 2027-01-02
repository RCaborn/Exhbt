import { BuildButton } from "@/components/front/Action";
import { Frame } from "@/components/front/Frame";
import { landingMetadata } from "@/components/front/go/landingMetadata";
import { PlanNote } from "@/components/front/go/PlanNote";
import { Zoom } from "@/components/front/go/zoom/Zoom";
import { CloudMarks } from "@/components/front/home/Clouds";
import { NameBlock } from "@/components/front/home/NameBlock";
import { frontGraphs } from "@/lib/front/preview";
import { landingSender } from "@/lib/landings";
import { paymentsOpen } from "@/lib/stripe";
import "@/components/front/go/go.css";

export const metadata = landingMetadata("/go/zoom", "There’s more behind this line", "A CV gives a project one line. Scroll into its full stop and see the work behind it, on a page of its own.");
export const dynamic = "force-dynamic";

/** The landing page that falls into a CV's full stop (decision 0070): one line, the project behind it, and the page that project is on. */
export default async function GoZoom({ searchParams }: { searchParams: Promise<{ with?: string | string[] }> }) {
  const sender = landingSender("zoom", (await searchParams).with);
  const open = await paymentsOpen();
  const action = (
    <>
      <BuildButton size="xl" sender={sender} />
      <PlanNote open={open} />
    </>
  );
  return (
    <Frame at="/go/zoom" ads sender={sender}>
      <Zoom action={action} again={action} />
      {frontGraphs() && <CloudMarks />}
      <NameBlock title={["Put your", "name on it."]} note={<PlanNote open={open} className="front-own-note" />} sender={sender} />
    </Frame>
  );
}
