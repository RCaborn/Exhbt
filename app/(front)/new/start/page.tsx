import type { Metadata } from "next";
import { Frame } from "@/components/front/Frame";
import { CloudMarks } from "@/components/front/home/Clouds";
import { NameBlock } from "@/components/front/home/NameBlock";
import { Title } from "@/components/front/Title";
import { StartForm } from "@/components/home/StartForm";
import { priceEach } from "@/lib/entitlements";
import { graphsOn } from "@/lib/graphs-switch";
import { startWaysIn } from "@/lib/start-everyone-server";
import { paymentsOpen } from "@/lib/stripe";

/** Ads and direct links land here, so it stays out of search, as today's does. */
export async function generateMetadata(): Promise<Metadata> {
  return { title: (await startWaysIn()) ? "Make a website from your coursework" : "Get your roadmap", robots: { index: false, follow: false } };
}

/**
 * The ads page: Home's last block with a headline of its own. Until the start's ways in are open it asks what today's page
 * asks, with today's form, and carries an ad's utm_* on.
 */
export default async function NewStart({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  if (await startWaysIn()) {
    const line = (await paymentsOpen()) ? `Free to build. ${priceEach("premium")} puts it online.` : "Free to build.";
    return (
      <Frame at="/start" ads ground="mint">
        {graphsOn() && <CloudMarks />}
        <NameBlock as="h1" title={["Make a website from", "your coursework."]} note={<p className="front-own-note">{line}</p>} />
      </Frame>
    );
  }
  const utm = Object.fromEntries(
    Object.entries(await searchParams).flatMap(([k, v]) => (k.startsWith("utm_") && typeof v === "string" && v ? [[k, v.slice(0, 100)]] : [])),
  );
  return (
    <Frame at="/start" ads>
      <div className="front-wrap front-page">
        <Title lines={["What job do you want?"]} />
        <StartForm id="start-direct" hidden={utm} />
      </div>
    </Frame>
  );
}
