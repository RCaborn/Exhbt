import { HomeTop } from "@/components/front/feed/HomeTop";
import { Frame } from "@/components/front/Frame";
import { HomeRest } from "@/components/front/home/HomeRest";
import { HOME_TITLE_NOW, marketingMetadata } from "@/lib/seo";

export const metadata = marketingMetadata("home", { title: HOME_TITLE_NOW });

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
