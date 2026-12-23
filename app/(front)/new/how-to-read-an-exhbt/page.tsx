import { ExampleLine } from "@/components/front/Alex";
import { Frame } from "@/components/front/Frame";
import { StoryPlace } from "@/components/front/StoryPlace";
import { Title } from "@/components/front/Title";
import { marketingMetadata } from "@/lib/seo";

export const metadata = marketingMetadata("how-to-read-an-exhbt");

// Kept, as today's page is. Its story will go by a switch, so it is made again within a minute of one changing.
export const revalidate = 60;

/** How to read an exhbt. A stand-in until its own build: the title and one project. */
export default function NewHow() {
  return (
    <Frame at="/how-to-read-an-exhbt">
      <div className="front-wrap front-page">
        <Title lines={["Read a project", "in a minute."]} />
        <p className="front-lead mb-12">Free, with no account.</p>
        <StoryPlace project="power-demand" question heading="h2" />
        <ExampleLine />
      </div>
    </Frame>
  );
}
