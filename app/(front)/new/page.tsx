import { HomeTop } from "@/components/front/feed/HomeTop";
import { PasteAdvert } from "@/components/affiliates/PasteAdvert";
import { SentBy } from "@/components/affiliates/SentBy";
import { Frame } from "@/components/front/Frame";
import { HomeRest } from "@/components/front/home/HomeRest";
import { marketingMetadata } from "@/lib/seo";

export const metadata = marketingMetadata("home", { title: "Turn coursework into a page for employers · Exhbt" });

// Per request, as today's Home is: the button and the graphs go by switches read at runtime.
export const dynamic = "force-dynamic";

/** Home. */
export default async function NewHome({ searchParams }: { searchParams: Promise<{ with?: string }> }) {
  const sender = (await searchParams).with;
  return (
    <Frame at="/" over={<SentBy sender={sender} />}>
      <HomeTop under={<PasteAdvert sender={sender} />} />
      <HomeRest />
    </Frame>
  );
}
