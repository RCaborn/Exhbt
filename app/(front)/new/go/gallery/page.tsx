import type { CSSProperties } from "react";
import { BuildButton } from "@/components/front/Action";
import { Frame } from "@/components/front/Frame";
import { Front } from "@/components/front/go/gallery/Front";
import { GalleryName, GoForm, NameField, NameLine } from "@/components/front/go/gallery/Name";
import { Rooms, WALL_WORDS } from "@/components/front/go/gallery/Rooms";
import { Walk } from "@/components/front/go/gallery/Walk";
import { landingMetadata } from "@/components/front/go/landingMetadata";
import { PlanNote } from "@/components/front/go/PlanNote";
import { homeQuestions } from "@/components/front/home/homeQuestions";
import { Questions } from "@/components/front/Questions";
import { Title } from "@/components/front/Title";
import { Button } from "@/components/ui/Button";
import { demoOwner } from "@/lib/exhbt";
import { ACTION, actionHref } from "@/lib/front/action";
import { HUNG } from "@/lib/front/go-gallery";
import { landingSender } from "@/lib/landings";
import { startWaysIn } from "@/lib/start-everyone-server";
import { paymentsOpen } from "@/lib/stripe";
import "@/components/front/go/go.css";
import "@/components/front/go/gallery/gallery.css";

export const metadata = landingMetadata("/go/gallery", "Opening soon: you", "Your coursework, hung properly: a page of your projects at your address, for employers to open.");
export const dynamic = "force-dynamic";

/**
 * The landing page that takes the name literally (decision 0070): an exhbt is an exhibition, and the visitor is the artist.
 * Their name goes over the door of a small white gallery as they type it, and the scroll walks them through its rooms to an
 * empty frame, which is the button.
 */
export default async function GoGallery({ searchParams }: { searchParams: Promise<{ with?: string | string[] }> }) {
  const sender = landingSender("gallery", (await searchParams).with);
  const open = await paymentsOpen();
  // Until the start's ways in are open there is nowhere for a name to go, so nothing asks for one.
  const ask = Boolean(await startWaysIn());
  return (
    <Frame at="/go/gallery" ads sender={sender}>
      <GalleryName to={await actionHref()} example={demoOwner.username} sender={sender}>
        <div className="front-wrap gal-top">
          <Title lines={["Opening soon:", "you."]} />
          <p className="front-lead gal-lead">Coursework gets marked, then filed. Exhbt hangs yours properly: a page at your address that employers can open.</p>
          <Front />
          <div className="gal-act">
            {ask ? (
              <>
                <GoForm className="gal-name">
                  <NameField id="gal-name" label="Your name" says="gal-name-line" />
                  <Button type="submit" size="lg" variant="primary">
                    {ACTION}
                  </Button>
                </GoForm>
                <NameLine id="gal-name-line" />
              </>
            ) : (
              <BuildButton size="xl" sender={sender} />
            )}
            <PlanNote open={open} className="gal-note" />
          </div>
        </div>
        <Walk labelledBy={WALL_WORDS} style={{ "--gal-rooms": HUNG.length } as CSSProperties}>
          <Rooms ask={ask} way={<BuildButton size="xl" sender={sender} className="gal-way" />} note={<PlanNote open={open} className="gal-note" />} />
        </Walk>
      </GalleryName>
      <div className="front-wrap front-go-asked gal-asked">
        <h2 className="sr-only">Questions</h2>
        <Questions items={(await homeQuestions(open)).slice(0, 3)} />
      </div>
    </Frame>
  );
}
