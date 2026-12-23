import { BuildButton } from "@/components/front/Action";
import { AlexPage, ExampleLine } from "@/components/front/Alex";
import { ExampleGraph } from "@/components/front/ExampleGraph";
import { Frame } from "@/components/front/Frame";
import { Row, Rows } from "@/components/front/Rows";
import { StoryPlace } from "@/components/front/StoryPlace";
import { Title } from "@/components/front/Title";
import { foundTitle } from "@/lib/front/example-graphs";
import { marketingMetadata } from "@/lib/seo";

export const metadata = marketingMetadata("home", { title: "Turn coursework into a page for employers · Exhbt" });

// Per request, as today's Home is: the button and the graphs go by switches read at runtime.
export const dynamic = "force-dynamic";

/** Home. A stand-in until its own build: the title, the action, the first project and the rows. */
export default function NewHome() {
  return (
    <Frame at="/">
      <div className="front-wrap front-page">
        <Title lines={["Turn coursework", ["into a page", "for employers."]]} size="home" />
        <BuildButton size="xl" />
        <div className="mt-10">
          <AlexPage>
            <div className="front-tiles">
              <section>
                <h2 className="front-tile-title mb-4">{foundTitle("small-planets")}</h2>
                <ExampleGraph of="small-planets" widths={[320, 700, 1000]} />
              </section>
            </div>
          </AlexPage>
          <ExampleLine />
        </div>
        <Rows lone>
          <Row href="/how-to-read-an-exhbt">Employers read it free, with no account.</Row>
        </Rows>
        <h2 className="front-h2 mt-24 mb-8">An exhbt shows it.</h2>
        <StoryPlace project="power-demand" />
      </div>
    </Frame>
  );
}
