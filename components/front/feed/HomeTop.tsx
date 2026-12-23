import { Address, AlexCard, ExampleLine } from "@/components/front/Alex";
import { BuildButton } from "@/components/front/Action";
import { Bars } from "@/components/front/Bars";
import { CloudMarks } from "@/components/front/home/Clouds";
import { Row, Rows } from "@/components/front/Rows";
import { Title } from "@/components/front/Title";
import { foundTitle } from "@/lib/front/example-graphs";
import { graphsOn } from "@/lib/graphs-switch";
import { Cut, Feed } from "./Feed";
import { Planets, Sessions } from "./Graphs";
import { planetBook, sessionBook } from "./Sheet";

const PLANETS = "Test planets.xlsx", SESSIONS = "Sign-in counts.xlsx";

/** What the first project found, with its figure marked. */
function Found() {
  const [, figure, rest] = /^(\d+% more)(.*)$/.exec(foundTitle("small-planets")) ?? ["", "", foundTitle("small-planets")];
  return (
    <h2 className="front-found">
      {figure && <mark>{figure}</mark>}
      {rest}
    </h2>
  );
}

/**
 * The top of Home: the opening line, two spreadsheets that come out as Alex's page as the page is scrolled, the one button
 * on the glass, and the row under it. Home only, once: it is that page's picture put together by scrolling (decision 0051).
 * `graphs` is the server's own switch unless a test says otherwise.
 */
export function HomeTop({ graphs = graphsOn() }: { graphs?: boolean }) {
  return (
    <div className="front-wrap front-top" data-graphs={graphs || undefined}>
      <Title lines={["Turn coursework", ["into a page", "for employers."]]} size="home" />
      <Feed by="scroll" turns="Turn the spreadsheet into the page" names={[PLANETS, SESSIONS]} action={<BuildButton size="lg" className="glass-mint" />}>
        <Cut file={{ name: PLANETS, html: planetBook.sheet, heads: planetBook.heads }} label="The page made from the first spreadsheet">
          <Address on="white" />
          <AlexCard />
          <Found />
          {graphs ? (
            <Planets />
          ) : (
            <div className="front-feed-bars" data-rest="under">
              <Bars of="small-planets" />
            </div>
          )}
        </Cut>
        <Cut file={{ name: SESSIONS, html: sessionBook.sheet, heads: sessionBook.heads }} label="The page made from the second spreadsheet">
          <h2 className="front-found">{foundTitle("volunteer-rota")}</h2>
          <p className="front-found-line">A charity’s shift planner, built from its own sign-in counts.</p>
          {graphs ? (
            <Sessions />
          ) : (
            <div className="front-feed-bars">
              <Bars of="volunteer-rota" />
            </div>
          )}
        </Cut>
      </Feed>
      {graphs && <CloudMarks galaxies />}
      <ExampleLine />
      <Rows lone>
        <Row href="/how-to-read-an-exhbt">Employers read it free, with no account.</Row>
      </Rows>
    </div>
  );
}
