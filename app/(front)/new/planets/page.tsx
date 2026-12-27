import { RotaFeed } from "@/components/front/feed/HomeTop";
import { PasteAdvert } from "@/components/affiliates/PasteAdvert";
import { SentBy } from "@/components/affiliates/SentBy";
import { Frame } from "@/components/front/Frame";
import { CloudMarks } from "@/components/front/home/Clouds";
import { HomeRest } from "@/components/front/home/HomeRest";
import { PlanetsTop } from "@/components/front/planets/PlanetsTop";
import { Subjects } from "@/components/front/planets/Subjects";
import { Row, Rows } from "@/components/front/Rows";
import { frontGraphs } from "@/lib/front/preview";
import { marketingMetadata } from "@/lib/seo";

export const metadata = marketingMetadata("home", { title: "Turn coursework into a page for employers · Exhbt" });

// Per request, as Home is: the button and the graphs go by switches read at runtime.
export const dynamic = "force-dynamic";

/**
 * Home, opening on 12,000 planets (decision 0060). The middleware sends / here while that is on, or for a founder's pass
 * (lib/planets-switch.ts). It is a page of its own, so that Home as it was is sent nothing of this. Under the first screen come three
 * projects from other subjects, then the same Home, with one file going through the glass and not two.
 */
export default async function HomeWithPlanets({ searchParams }: { searchParams: Promise<{ with?: string }> }) {
  const sender = (await searchParams).with;
  return (
    <Frame at="/" over={<SentBy sender={sender} />}>
      <PlanetsTop under={<PasteAdvert sender={sender} />} />
      <Subjects />
      {frontGraphs() && <CloudMarks galaxies />}
      <RotaFeed />
      <div className="front-wrap">
        <Rows lone>
          <Row href="/how-to-read-an-exhbt">Employers read it free, with no account.</Row>
        </Rows>
      </div>
      <HomeRest />
    </Frame>
  );
}
