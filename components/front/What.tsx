import { EXAMPLES, foundTitle } from "@/lib/front/example-graphs";
import { frontGraphs, frontStory } from "@/lib/front/preview";
import { AlexPage, ExampleLine } from "./Alex";
import { ExampleGraph } from "./ExampleGraph";
import { CloudMarks, GalaxyCloud, PlanetCloud } from "./home/Clouds";
import { Questions } from "./Questions";
import { Report } from "./Report";
import { Row, Rows } from "./Rows";
import { StoryPlace } from "./StoryPlace";
import { Title } from "./Title";
import "./what.css";

/** Each of these is true of the code as it stands: lib/ai (the first), lib/exhbt/blocks.ts and the publish sheet (the second), who can read a draft (the third). */
const PROMISES = [
  "The AI is told to use only your file, and a number it can’t find there is flagged.",
  "Change anything, then confirm it’s accurate and your own.",
  "Nobody else sees it until you publish.",
  "We don’t grade your work, and we don’t yet check that it’s original.",
];

/** The step the report's marked sentence became (Report.tsx). The line runs from one to the other. */
const LAG = "34-hour thermal lag";

/** What the marks of the first graph are. */
const KEY = [
  ["strong", "Found only by the per-star filter"],
  ["soft", "Found by both"],
  ["missed", "Missed by both"],
] as const;

/** What is an exhbt? (decision 0051): Alex's page with all four projects on it, one project beside the file it came from, and what we promise. `told` is the switch, which only /dev/front/what says for itself. */
export function What({ told = frontStory() }: { told?: boolean }) {
  const graphs = frontGraphs();
  return (
    <div className="front-wrap front-page">
      <Title lines={["An exhbt is your work,", "at your own address."]} />
      <AlexPage>
        <div className="front-tiles">
          {EXAMPLES.map((key, i) => (
            <section key={key}>
              <h2 className="front-tile-title mb-4">{i ? foundTitle(key) : <Marked words={foundTitle(key)} />}</h2>
              {!graphs ? (
                <ExampleGraph of={key} />
              ) : key === "galaxy-distances" ? (
                <div className="front-galaxies">
                  <GalaxyCloud />
                </div>
              ) : i ? (
                <ExampleGraph of={key} widths={[320]} height={[200]} plain />
              ) : (
                <>
                  <CloudMarks galaxies />
                  <div className="front-planets">
                    <PlanetCloud />
                  </div>
                  <ul className="front-key">
                    {KEY.map(([mark, words]) => (
                      <li key={mark} data-mark={mark}>
                        {words}
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </section>
          ))}
        </div>
      </AlexPage>
      <ExampleLine />

      <section aria-labelledby="drafted" className="front-drafted">
        <h2 id="drafted" className="front-h2">
          Drafted from your own file.
        </h2>
        <div className="front-pair" data-nosnippet="">
          <Report />
          <StoryPlace told={told} whole heading="h3" marked={LAG} />
          <div className="front-thread" aria-hidden>
            <i />
            <i />
          </div>
        </div>
        <ExampleLine />
      </section>

      <ul className="front-vows">
        {PROMISES.map((p) => (
          <li key={p}>{p}</li>
        ))}
      </ul>
      <Questions
        items={[
          {
            q: "What happens to my files?",
            a: "They’re stored in your account, and your browser reads the text out of most of them. When you ask for a draft, that text goes to the AI, with small images of the pages and pictures that may hold a chart, diagram or photo. A scan with no text in it, or a picture file you add, goes only if you say so.",
          },
        ]}
      />
      <Rows>
        <Row href="/demo">Open the example</Row>
        <Row href="/how-to-read-an-exhbt">See what an employer can and can’t check</Row>
      </Rows>
    </div>
  );
}

/** A title with its first two words marked: the number in it. */
function Marked({ words }: { words: string }) {
  const [, first, rest] = /^(\S+ \S+)(.*)$/.exec(words)!;
  return (
    <>
      <mark>{first}</mark>
      {rest}
    </>
  );
}
