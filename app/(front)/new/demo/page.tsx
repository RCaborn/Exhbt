import { AlexPage, ExampleLine } from "@/components/front/Alex";
import { Frame } from "@/components/front/Frame";
import { marketingMetadata } from "@/lib/seo";

export const metadata = marketingMetadata("demo");

// Kept, as today's page is, and made again within a minute of a switch changing (the graphs and the looks).
export const revalidate = 60;

/** The example. A stand-in until its own build: Alex's page with nothing on it yet. Its projects stay at /demo/<slug>. */
export default function NewDemo() {
  return (
    <Frame at="/demo">
      <div className="front-wrap front-page">
        <h1 className="sr-only">Example exhbt</h1>
        <AlexPage />
        <ExampleLine />
      </div>
    </Frame>
  );
}
