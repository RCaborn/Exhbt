import { EssayFeed } from "@/components/front/feed/EssayFeed";
import { Questions } from "@/components/front/Questions";
import { Row, Rows } from "@/components/front/Rows";
import { priceEach } from "@/lib/entitlements";
import { paymentsOpen } from "@/lib/stripe";
import { Looks } from "./Looks";
import { FreeNote } from "./FreeNote";
import { NameBlock } from "./NameBlock";
import { homeQuestions } from "./homeQuestions";
import { Said } from "./Said";

/** Home under its first screen (feed/HomeTop.tsx, which brings the marks these graphs use). It brings its own widths, so it goes straight into the page's <Frame>. */
export async function HomeRest() {
  const open = await paymentsOpen();
  return (
    <>
      <Said />
      <EssayFeed />
      <Looks />
      <div className="front-wrap">
        <Rows>
          <Row href="/pricing">{open ? `Free to build. ${priceEach("premium")} puts it online.` : "Free to build. See the plans."}</Row>
          <Row href="/roadmap/new">Get a free roadmap for the job you want.</Row>
          <Row href="/universities">Universities can give it to every student.</Row>
        </Rows>
        <h2 className="sr-only">Questions</h2>
        <div className="front-asked">
          <Questions items={await homeQuestions(open)} />
        </div>
      </div>
      <NameBlock title={["Put your", "name on it."]} note={<FreeNote open={open} />} />
    </>
  );
}
