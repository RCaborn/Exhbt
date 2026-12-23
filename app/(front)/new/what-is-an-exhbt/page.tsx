import { AlexPage, ExampleLine } from "@/components/front/Alex";
import { BuildButton } from "@/components/front/Action";
import { ExampleGraph } from "@/components/front/ExampleGraph";
import { Frame } from "@/components/front/Frame";
import { Title } from "@/components/front/Title";
import { EXAMPLES, foundTitle } from "@/lib/front/example-graphs";
import { marketingMetadata } from "@/lib/seo";

export const metadata = marketingMetadata("what-is-an-exhbt");

// Kept, as today's page is, and made again within a minute of a switch changing (the graphs, and where the button leads).
export const revalidate = 60;

/** What is an exhbt? A stand-in until its own build: the title, Alex's page and the action. */
export default function NewWhat() {
  return (
    <Frame at="/what-is-an-exhbt">
      <div className="front-wrap front-page">
        <Title lines={["An exhbt is your work,", "at your own address."]} />
        <AlexPage>
          <div className="front-tiles">
            {EXAMPLES.map((key, i) => (
              <section key={key}>
                <h2 className="front-tile-title mb-4">{foundTitle(key)}</h2>
                <ExampleGraph of={key} widths={i ? [320] : [320, 700, 1000]} />
              </section>
            ))}
          </div>
        </AlexPage>
        <ExampleLine />
        <div className="mt-16">
          <BuildButton size="xl" />
        </div>
      </div>
    </Frame>
  );
}
