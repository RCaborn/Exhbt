"use client";

import { Suspense, useState, type RefCallback } from "react";
import dynamic from "next/dynamic";
import { again } from "@/components/exhbt-editor/again";
import type { Does, OfferProps } from "./OfferView";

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

/*
 * A press on a picture of the card, before its buttons do anything. It is written on the picture (`data-heard`), which then
 * shows the button waiting, and the card that takes the picture's place does it (./Offer.tsx).
 */

/**
 * Hears it. A script of its own, sent with the card, because on a slow connection the card is there for many seconds before
 * any of ours. It goes by where the press was: the picture is inert, so the press itself lands on what is round it. It is
 * text, because a function written out here can call helpers that a build adds and the page doesn't have.
 */
const HEAR = `(function(w,d){if(w.exhbtHears)return;w.exhbtHears=1;var from;function on(e){return e.button?null:[].find.call(d.querySelectorAll("[inert] [data-does]"),function(b){var r=b.getBoundingClientRect();return e.clientX>r.left&&e.clientX<r.right&&e.clientY>r.top&&e.clientY<r.bottom&&e.target.contains(b)})}d.addEventListener("pointerdown",function(e){var b=on(e);from=b&&b.dataset.does},true);d.addEventListener("pointerup",function(e){var b=on(e);if(!b||b.dataset.does!==from)return;[].forEach.call(b.parentElement.children,function(c){c.toggleAttribute("data-heard",c===b)})},true)})(window,document)`;
/** The same, on a page the server didn't send the card in. */
function hear(): void {
  if ("exhbtHears" in window) return;
  const script = document.createElement("script");
  script.textContent = HEAR;
  document.head.append(script);
  script.remove();
}

/** The press on a picture that has just gone, for what React puts in its place in that same moment. */
let handed: Does | null = null;
/** For the card with the live buttons, as it arrives. */
export function takePress(): Does | null {
  const does = handed;
  handed = null;
  return does;
}
/** The ref of each picture: a press on it goes on to the next one, or to the card itself. */
const picture: RefCallback<HTMLElement> = (el) => {
  if (!el) return;
  hear();
  const does = takePress();
  if (does) el.querySelector(`[data-does="${does}"]`)?.setAttribute("data-heard", "");
  return () => {
    const heard = el.querySelector<HTMLElement>("[data-heard]");
    if (!heard) return;
    handed = heard.dataset.does as Does;
    // Nobody took it: they have left the page, or something else is in the card's place.
    queueMicrotask(() => (handed = null));
  };
};

/** Its room (css/bar.css), for a card with nothing to press in it, or for none yet. */
const ROOM = { "aria-hidden": true, inert: true, className: "pe-offer-wait" } as const;

/** What is there while it comes: the card that is on the page already, as a picture, or the room it will take. */
export function Waiting({ still = false }: { still?: boolean }) {
  const [card] = useState(() => ({ __html: pictureFor(still ? "still" : "live") }));
  return <div ref={picture} {...ROOM} dangerouslySetInnerHTML={card} />;
}

export function OfferDrawn(props: OfferProps) {
  return (
    <Suspense fallback={<Waiting />}>
      <Drawn here={picture} {...props} />
    </Suspense>
  );
}

/** The offer in the loading view. The server draws the card, and the browser keeps that one as it is. */
export function OfferStill(props: OfferProps) {
  const [server] = useState(() => typeof document === "undefined");
  const [sent] = useState(() => server || cardOnThePage() !== null);
  if (!sent) return <OfferDrawn {...props} />;
  return (
    <>
      {server ? (
        <div {...ROOM}>
          <Drawn {...props} />
        </div>
      ) : (
        <Waiting still />
      )}
      <span hidden dangerouslySetInnerHTML={{ __html: `<script>${HEAR}</script>` }} />
    </>
  );
}
