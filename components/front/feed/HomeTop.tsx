import type { ReactNode } from "react";
import { Address, AlexCard, ExampleLine } from "@/components/front/Alex";
import { BuildButton } from "@/components/front/Action";
import { Bars } from "@/components/front/Bars";
import { CloudMarks } from "@/components/front/home/Clouds";
import { Row, Rows } from "@/components/front/Rows";
import { Title } from "@/components/front/Title";
import { foundTitle } from "@/lib/front/example-graphs";
import { frontGraphs } from "@/lib/front/preview";
import { Cut, Feed } from "./Feed";
import { Planets, Sessions } from "./Graphs";
import { planetBook, sessionBook } from "./Sheet";

const PLANETS = "Test planets.xlsx", SESSIONS = "Sign-in counts.xlsx";

/** What the first project found, with its figure marked. */
export function Found() {
  const [, figure, rest] = /^(\d+% more)(.*)$/.exec(foundTitle("small-planets")) ?? ["", "", foundTitle("small-planets")];
  return (
    <h2 className="front-found">
      {figure && <mark>{figure}</mark>}
      {rest}
    </h2>
  );
}

/** The charity's rota: its spreadsheet, and the project on Alex's page made from it. */
const rota = (graphs: boolean, which = "", Name: "h2" | "h3" = "h2") => (
  <Cut file={{ name: SESSIONS, html: sessionBook.sheet, heads: sessionBook.heads }} label={`The page made from the ${which}spreadsheet`}>
    <Name className="front-found">{foundTitle("volunteer-rota")}</Name>
    <p className="front-found-line">A charity’s shift planner, built from its own sign-in counts.</p>
    {graphs ? (
      <Sessions />
    ) : (
      <div className="front-feed-bars">
        <Bars of="volunteer-rota" />
      </div>
    )}
  </Cut>
);

/**
 * The top of Home: the opening line, two spreadsheets that come out as Alex's page as the page is scrolled, the one button
 * on the glass, and the row under it. Home only, once: it is that page's picture put together by scrolling (decision 0051).
 * `graphs` is the server's own switch unless a test says otherwise. `under` is a line under the button, for some visitors.
 */
export function HomeTop({ graphs = frontGraphs(), under }: { graphs?: boolean; under?: ReactNode }) {
  return (
    <div className="front-wrap front-top" data-graphs={graphs || undefined}>
      <Title lines={["Turn coursework", ["into a page", "for employers."]]} size="home" />
      <Feed by="scroll" turns="Turn the spreadsheet into the page" names={[PLANETS, SESSIONS]} action={<><BuildButton size="lg" />{under}</>}>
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
        {rota(graphs, "second ")}
      </Feed>
      {graphs && <CloudMarks galaxies fuller />}
      <ExampleLine />
      <Rows lone>
        <Row href="/how-to-read-an-exhbt">Employers read it free, with no account.</Row>
      </Rows>
    </div>
  );
}

/**
 * The strip of glass once Home opens on the planets (decision 0060): the rota alone, under a heading that says what it is, and
 * no button on it. It rests part of the way, so the spreadsheet and the page made from it both show, and a hand moves it. The
 * scroll doesn't.
 */
export function RotaFeed({ graphs = frontGraphs() }: { graphs?: boolean }) {
  return (
    <section className="front-wrap front-rota" data-graphs={graphs || undefined} aria-labelledby="front-rota">
      <h2 className="front-h2" id="front-rota">
        It starts with a spreadsheet.
      </h2>
      <Feed by="hand" turns="Turn the spreadsheet into the page" names={[SESSIONS]}>
        {rota(graphs, "", "h3")}
      </Feed>
      <ExampleLine />
    </section>
  );
}
