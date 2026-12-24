import type { Metadata } from "next";
import { Frame } from "@/components/front/Frame";
import { CloudMarks } from "@/components/front/home/Clouds";
import { NameBlock } from "@/components/front/home/NameBlock";
import { priceEach } from "@/lib/entitlements";
import { frontGraphs } from "@/lib/front/preview";
import { paymentsOpen } from "@/lib/stripe";

/** Ads and direct links land here, so it stays out of search, as today's does. */
export const metadata: Metadata = { title: "Make a website from your coursework", robots: { index: false, follow: false } };

// Per request, as Home is: the start, the price and the graph go by switches read at runtime.
export const dynamic = "force-dynamic";

/**
 * The ads page while the start's ways in are open: Home's last block with a headline of its own. The middleware picks it
 * over the page beside it (adsPageAt, lib/home-switch.ts).
 */
export default async function NewStartOwn() {
  const line = (await paymentsOpen()) ? `Free to build. ${priceEach("premium")} puts it online.` : "Free to build.";
  return (
    <Frame at="/start" ads ground="mint">
      {frontGraphs() && <CloudMarks />}
      <NameBlock as="h1" title={["Make a website from", "your coursework."]} note={<p className="front-own-note">{line}</p>} />
    </Frame>
  );
}
