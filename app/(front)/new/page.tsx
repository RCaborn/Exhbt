import { HomeTop } from "@/components/front/feed/HomeTop";
import { Frame } from "@/components/front/Frame";
import { HomeRest } from "@/components/front/home/HomeRest";
import { marketingMetadata } from "@/lib/seo";

export const metadata = marketingMetadata("home", { title: "Turn coursework into a page for employers · Exhbt" });

// Per request, as today's Home is: the button and the graphs go by switches read at runtime.
export const dynamic = "force-dynamic";

/** Home. */
export default function NewHome() {
  return (
    <Frame at="/">
      <HomeTop />
      <HomeRest />
    </Frame>
  );
}
