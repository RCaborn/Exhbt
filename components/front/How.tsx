import type { ReactNode } from "react";
import { JOB_LINKS_LIVE } from "@/lib/entitlements";
import { demoExhbts } from "@/lib/exhbt";
import { frontStory } from "@/lib/front/preview";
import { ExampleLine } from "./Alex";
import { Row, Rows } from "./Rows";
import { StoryPlace } from "./StoryPlace";
import { Title } from "./Title";
import "./how.css";

/** What stands beside each part of the project told as its story: the question, the steps and what was found. What follows the graph says what it is by itself. */
const NOTES: ReactNode[] = [
  "The question it set out to answer.",
  "What they did, in order.",
  <>
    The main result. Each day has two marks, one for each forecast. <span className="front-note-touch">Touch a day to read them.</span>
  </>,
];
/** The same beside today's steps and bars. */
const NOTES_NOW = ["The question it set out to answer.", "What they did, in order.", "The main result, with every value printed."];

const { checkedOn } = demoExhbts.find((e) => e.slug === "power-demand")!;
/** What each tick on a project says and no more, in the eight new looks' words and, as `now`, in the earlier looks': lib/exhbt/verify.ts and validateForPublish (lib/exhbt/blocks.ts) are what is checked. The new looks draw no tick for our own checks, so they stand under the list. */
const TICKS = [
  { name: `Alex confirmed every number, ${checkedOn}`, now: "Confirmed by Alex", means: "Alex ticked “This is my work, and the numbers are true”." },
  { name: "Source attached", now: "Source attached", means: "There’s a file or a link to open. We don’t check what’s in it." },
  { name: null, now: `Checked by exhbt, ${checkedOn}`, means: "That day it kept to our length limits, no number was left flagged, and Alex had confirmed it." },
];

const NOT_CHECKED = [
  "We don’t grade the work, and nobody outside confirms the results.",
  "We don’t check who the author is. The name is the one the author gave us.",
  "Our AI may have drafted the words from the author’s files. The author confirms them.",
  // The page for a job is on sale or it isn't (lib/entitlements.ts), as on today's page.
  ...(JOB_LINKS_LIVE ? ["On a page made for your job, our AI usually matches the projects to your advert. The author can remove a match but can’t reword it."] : []),
];

/** How to read an exhbt (decision 0051): one project with a note beside each part, what the ticks mean and what we don't check. `told` is the switch, which only /dev/front/how says for itself. */
export function How({ told = frontStory() }: { told?: boolean }) {
  return (
    <div className="front-wrap front-page">
      <Title lines={["Read a project", "in a minute."]} />
      <p className="front-lead front-read-lead">Free, with no account.</p>
      <div className="front-sheet front-read" data-nosnippet="">
        <StoryPlace told={told} whole heading="h2" notes={told ? NOTES : NOTES_NOW} />
      </div>
      <ExampleLine />

      {/* Every "Checked by exhbt" on the site leads here (CHECKS_GUIDE in components/brand/Seal.tsx). */}
      <section id="checks" aria-labelledby="checks-h" className="front-read-part">
        <h2 id="checks-h" className="front-h2">
          What the ticks mean
        </h2>
        <dl className="front-ticks">
          {TICKS.filter((t) => !told || t.name).map(({ name, now, means }) => (
            <div key={now} data-nosnippet="">
              <dt>
                <svg viewBox="0 0 22 22" aria-hidden focusable="false">
                  <circle cx="11" cy="11" r="11" />
                  <path d="m6.4 11.4 3.1 3.1 6.1-6.6" />
                </svg>
                {told ? name : now}
              </dt>
              <dd>{means}</dd>
            </div>
          ))}
        </dl>
        {told && (
          <p className="front-fact">
            Before a project goes live we check that it keeps to our length limits and that no number is left flagged. Some pages say “Confirmed by” and “Checked by exhbt”
            instead.
          </p>
        )}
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
  );
}
