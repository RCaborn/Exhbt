"use client";

import { Suspense, useState } from "react";
import dynamic from "next/dynamic";
import { again } from "@/components/exhbt-editor/again";
import type { OfferProps } from "./OfferView";

/*
 * The offer, fetched only for somebody the server has one for: its pictures need the new themes' drawing, and no other
 * visit does. The loading view and the editor share it, and neither of them waits for it in the browser. If it can't be
 * fetched, the page is as it would be with no offer.
 */

/** Fetches it ahead of need. */
export const fetchOffer = () => import("./OfferView");

// The import is written out here, because Next reads it out of this call to put the pictures' stylesheet in the page it sends.
const Drawn = dynamic<OfferProps>(() => again(() => import("./OfferView")).then((m) => m.OfferView, () => () => null));

const cardOnThePage = () => document.querySelector(".pe-offer-row");
/**
 * A picture of it, for the editor or for the loading view. The marks in its small pictures have a name for each of the two:
 * where two marks share a name the browser draws from the first, and that one may be out of sight.
 */
const pictureFor = (where: "live" | "still") => cardOnThePage()?.outerHTML.replace(/\boffer-(?:live|still)-/g, `offer-${where}-`) ?? "";
/** Its room (css/bar.css), for a card with nothing to press in it, or for none yet. */
const ROOM = { "aria-hidden": true, inert: true, className: "pe-offer-wait" } as const;

/** What is there while it comes: the card that is on the page already, as a picture, or the room it will take. */
export function Waiting({ still = false }: { still?: boolean }) {
  const [card] = useState(() => ({ __html: pictureFor(still ? "still" : "live") }));
  return <div {...ROOM} dangerouslySetInnerHTML={card} />;
}

export function OfferDrawn(props: OfferProps) {
  return (
    <Suspense fallback={<Waiting />}>
      <Drawn {...props} />
    </Suspense>
  );
}

/** The offer in the loading view. The server draws the card, and the browser keeps that one as it is. */
export function OfferStill(props: OfferProps) {
  const [server] = useState(() => typeof document === "undefined");
  const [sent] = useState(() => server || cardOnThePage() !== null);
  if (!sent) return <OfferDrawn {...props} />;
  if (!server) return <Waiting still />;
  return (
    <div {...ROOM}>
      <Drawn {...props} />
    </div>
  );
}
