import type { Metadata } from "next";
import { BuildButton } from "@/components/front/Action";
import { Frame } from "@/components/front/Frame";
import { Title } from "@/components/front/Title";
import { StartForm } from "@/components/home/StartForm";
import { startWaysIn } from "@/lib/start-everyone-server";

/** Ads and direct links land here, so it stays out of search, as today's does. */
export async function generateMetadata(): Promise<Metadata> {
  return { title: (await startWaysIn()) ? "Make a website from your coursework" : "Get your roadmap", robots: { index: false, follow: false } };
}

/**
 * The ads page. While the start's ways in are open it leads to the start; until then it asks what today's page asks, with
 * today's form, and carries an ad's utm_* on. A stand-in until its own build.
 */
export default async function NewStart({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const utm = Object.fromEntries(
    Object.entries(await searchParams).flatMap(([k, v]) => (k.startsWith("utm_") && typeof v === "string" && v ? [[k, v.slice(0, 100)]] : [])),
  );
  const start = await startWaysIn();
  return (
    <Frame at="/start" ads ground={start ? "mint" : undefined}>
      <div className="front-wrap front-page">
        {start ? (
          <>
            <Title lines={["Make a website from", "your coursework."]} />
            <BuildButton size="xl" variant="ink" />
          </>
        ) : (
          <>
            <Title lines={["What job do you want?"]} />
            <StartForm id="start-direct" hidden={utm} />
          </>
        )}
      </div>
    </Frame>
  );
}
