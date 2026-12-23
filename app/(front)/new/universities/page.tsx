import { AlexPage, ExampleLine } from "@/components/front/Alex";
import { Frame } from "@/components/front/Frame";
import { Row, Rows } from "@/components/front/Rows";
import { Title } from "@/components/front/Title";
import { marketingMetadata } from "@/lib/seo";

export const metadata = marketingMetadata("universities");

// Per request, as today's page is: what Max includes follows a switch read at runtime.
export const dynamic = "force-dynamic";

/** For universities. A stand-in until its own build: the title, Alex's page and the rows. */
export default function NewUniversities() {
  return (
    <Frame at="/universities">
      <div className="front-wrap front-page">
        <Title lines={["An exhbt", "for every student."]} />
        <AlexPage />
        <ExampleLine />
        <Rows>
          <Row href="/pricing">Pricing</Row>
          <Row href="/how-to-read-an-exhbt">How to read an exhbt</Row>
        </Rows>
      </div>
    </Frame>
  );
}
