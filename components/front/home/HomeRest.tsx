import { EssayFeed } from "@/components/front/feed/EssayFeed";
import { Questions } from "@/components/front/Questions";
import { Row, Rows } from "@/components/front/Rows";
import { priceEach } from "@/lib/entitlements";
import { APEX } from "@/lib/hosts";
import { paymentsOpen } from "@/lib/stripe";
import { Looks } from "./Looks";
import { NameBlock } from "./NameBlock";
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
          <Questions items={open ? [...QUESTIONS, STOP] : QUESTIONS} />
        </div>
      </div>
      <NameBlock title={["Put your", "name on it."]} />
    </>
  );
}

const QUESTIONS = [
  { q: "Will the AI make things up?", a: "It’s told to use only what you gave it, and we flag any number we can’t find in your files. Nothing goes live until you’ve confirmed it’s accurate and your own." },
  { q: "Who can see my projects?", a: "Only you, until you publish one. Then it’s on your public exhbt, and you can ask search engines to leave it out." },
  { q: "Is the address really mine?", a: `The name stays yours. It’s a name on ${APEX}, so there’s nothing to set up.` },
];
/** Asked once somebody can pay. */
const STOP = { q: "What if I stop paying?", a: "Nothing is deleted. Your exhbt goes back to being private, and opens again when you’re back on a paid plan." };
