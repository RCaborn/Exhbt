import type { Metadata } from "next";
import { Frame } from "@/components/front/Frame";
import { Title } from "@/components/front/Title";
import { StartForm } from "@/components/home/StartForm";
import { asSender } from "@/lib/with";

/** Ads and direct links land here, so it stays out of search, as today's does. */
export const metadata: Metadata = { title: "Get your roadmap", robots: { index: false, follow: false } };

/**
 * The ads page until the start's ways in are open. It asks what today's page asks, with today's form, and carries an ad's
 * utm_* and whoever sent them on. The page that takes over is ./own, a file of its own so this one doesn't send the script for it.
 */
export default async function NewStart({ searchParams }: { searchParams: Promise<{ with?: string | string[] }> }) {
  const sender = asSender((await searchParams).with);
  return (
    <Frame at="/start" ads>
      <div className="front-wrap front-page">
        <Title lines={["What job do you want?"]} />
        <StartForm id="start-direct" sender={sender} />
      </div>
    </Frame>
  );
}
