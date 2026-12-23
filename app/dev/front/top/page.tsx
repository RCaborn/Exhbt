import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EssayFeed } from "@/components/front/feed/EssayFeed";
import { HomeTop } from "@/components/front/feed/HomeTop";
import { Frame } from "@/components/front/Frame";
import "@/components/front/front.css";

export const metadata: Metadata = { title: "Home’s first screen", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** The files that go through the glass on Home, with the graphs on, or off at ?graphs=off, whatever the server's variable says, for the tests. Not found in production. */
export default async function HomeFeeds({ searchParams }: { searchParams: Promise<{ graphs?: string }> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const graphs = (await searchParams).graphs !== "off";
  return (
    <Frame at="/">
      <HomeTop graphs={graphs} />
      <EssayFeed graphs={graphs} />
      {/* Room under them, as Home has. */}
      <div className="h-[60rem]" />
    </Frame>
  );
}
