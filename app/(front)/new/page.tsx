import { HomeTop } from "@/components/front/feed/HomeTop";
import { SentBy } from "@/components/affiliates/SentBy";
import { Frame } from "@/components/front/Frame";
import { HomeRest } from "@/components/front/home/HomeRest";
import { marketingMetadata } from "@/lib/seo";

export const metadata = marketingMetadata("home", { title: "Turn coursework into a page for employers · Exhbt" });

// Per request, as today's Home is: the button and the graphs go by switches read at runtime.
export const dynamic = "force-dynamic";

/** Home. */
export default async function NewHome({ searchParams }: { searchParams: Promise<{ with?: string; asked?: string }> }) {
  const said = await searchParams;
  return (
    <Frame at="/" over={<SentBy sender={said.with} ask={{ asked: said.asked === "1" }} at="/" />}>
      <HomeTop />
      <HomeRest />
    </Frame>
  );
}
