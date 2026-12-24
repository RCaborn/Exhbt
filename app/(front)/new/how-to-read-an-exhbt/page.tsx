import "@/components/front/how.css";
import { ExampleLine } from "@/components/front/Alex";
import { Frame } from "@/components/front/Frame";
import { Row, Rows } from "@/components/front/Rows";
import { StoryPlace } from "@/components/front/StoryPlace";
import { Title } from "@/components/front/Title";
import { JOB_LINKS_LIVE } from "@/lib/entitlements";
import { demoExhbts } from "@/lib/exhbt";
import { marketingMetadata } from "@/lib/seo";

export const metadata = marketingMetadata("how-to-read-an-exhbt");

// Kept, as today's page is. Its story will go by a switch, so it is made again within a minute of one changing.
export const revalidate = 60;

/** What stands beside each part of the project: the question, the steps, what was found. The finished story has its own (final/src/pages.mjs in the drawing). */
const NOTES = ["The question it set out to answer.", "What they did, in order.", "The main result, with every value printed."];

const { checkedOn } = demoExhbts.find((e) => e.slug === "power-demand")!;
/** What each tick on a project says and no more: lib/exhbt/verify.ts and validateForPublish (lib/exhbt/blocks.ts) are what is checked. */
const TICKS = [
  { name: "Confirmed by Alex", means: "Alex ticked “This is my work, and the numbers are true”." },
  { name: "Source attached", means: "There’s a file or a link to open. We don’t check what’s in it." },
  { name: `Checked by exhbt, ${checkedOn}`, means: "That day it kept to our length limits, no number was left flagged, and Alex had confirmed it." },
];

const NOT_CHECKED = [
  "We don’t grade the work, and nobody outside confirms the results.",
  "We don’t check who the author is. The name is the one the author gave us.",
  "Our AI may have drafted the words from the author’s files. The author confirms them.",
  // The page for a job is on sale or it isn't (lib/entitlements.ts), as on today's page.
  ...(JOB_LINKS_LIVE ? ["On a page made for your job, our AI usually writes the line about fit. The author can remove the project but can’t reword the line."] : []),
];

/** How to read an exhbt (decision 0051): one project with a note beside each part, what the ticks mean and what we don't check. */
export default function NewHow() {
  return (
    <Frame at="/how-to-read-an-exhbt">
      <div className="front-wrap front-page">
        <Title lines={["Read a project", "in a minute."]} />
        <p className="front-lead front-read-lead">Free, with no account.</p>
        <div className="front-sheet front-read">
          <StoryPlace project="power-demand" question heading="h2" notes={NOTES} />
        </div>
        <ExampleLine />

        {/* Every "Checked by exhbt" on the site leads here (CHECKS_GUIDE in components/brand/Seal.tsx). */}
        <section id="checks" aria-labelledby="checks-h" className="front-read-part">
          <h2 id="checks-h" className="front-h2">
            What the ticks mean
          </h2>
          <dl className="front-ticks">
            {TICKS.map(({ name, means }) => (
              <div key={name}>
                <dt>
                  <svg viewBox="0 0 22 22" aria-hidden focusable="false">
                    <circle cx="11" cy="11" r="11" />
                    <path d="m6.4 11.4 3.1 3.1 6.1-6.6" />
                  </svg>
                  {name}
                </dt>
                <dd>{means}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section aria-labelledby="not-checked" className="front-read-part">
          <h2 id="not-checked" className="front-h2">
            What we don’t check
          </h2>
          <ul className="front-vows">
            {NOT_CHECKED.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </section>
        <Rows>
          <Row href="/demo">Open the example</Row>
        </Rows>
      </div>
    </Frame>
  );
}
