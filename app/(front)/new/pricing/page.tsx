import type { Metadata } from "next";
import { BuildButton } from "@/components/front/Action";
import { Frame } from "@/components/front/Frame";
import { Row, Rows } from "@/components/front/Rows";
import { Title } from "@/components/front/Title";
import { JOB_LINKS_LIVE, priceEach } from "@/lib/entitlements";
import { marketingMetadata, pricingDescription } from "@/lib/seo";
import { paymentsOpen } from "@/lib/stripe";

// Per request, as today's Pricing is: whether the plans can be bought is read at runtime.
export const dynamic = "force-dynamic";

/** Today's description, in the words today's page gives it while the plans can be bought and while they can't. */
export async function generateMetadata(): Promise<Metadata> {
  const sell = await paymentsOpen();
  return marketingMetadata("pricing", {
    description: pricingDescription(sell, !sell || JOB_LINKS_LIVE ? "adds a link for every job" : "adds room for more, with a link for every job coming soon"),
  });
}

/** Pricing. A stand-in until its own build: the title, the action and the rows. */
export default function NewPricing() {
  return (
    <Frame at="/pricing">
      <div className="front-wrap front-page">
        <Title lines={["Free to build.", `${priceEach("premium")} to publish.`]} size="price" />
        <div className="mt-8">
          <BuildButton size="xl" />
        </div>
        <Rows>
          <Row href="/how-to-read-an-exhbt">Employers read it free, with no account.</Row>
          <Row href="/universities">For universities</Row>
        </Rows>
      </div>
    </Frame>
  );
}
