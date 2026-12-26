"use client";

import { useEffect, useRef } from "react";

/**
 * Asks for the script that answers a hand (live.ts, with the 12,000 rows) at the first sign of one: a pointer or the focus on
 * the card, or a press. Until then nobody is sent it. What a hand did before it arrived is kept for it, from the page's own line
 * of script (PlanetsTop.tsx) on. If it doesn't come, the next sign asks again. This file goes to everyone, so it is short.
 */
export function PlanetsHand() {
  const at = useRef<HTMLElement>(null);
  useEffect(() => {
    const card = at.current!.parentElement!.firstElementChild as HTMLElement & { early?: Event[] };
    let kept: Event[] | undefined = [], asked: unknown, stop: (() => void) | undefined;
    const hand = (e: Event) => {
      kept?.push(e);
      asked ||= import("./live").then(
        ({ live }) => {
          if (kept) stop = live(card, kept);
          kept = undefined;
        },
        () => {
          kept = [];
          asked = 0;
        },
      );
    };
    const signs = ["pointerover", "pointermove", "focusin", "click", "keydown"];
    signs.forEach((s) => card.addEventListener(s, hand));
    card.early?.forEach(hand);
    card.early = undefined;
    card.querySelector<HTMLElement>("[data-grip]")!.hidden = false;
    return () => {
      signs.forEach((s) => card.removeEventListener(s, hand));
      kept = undefined;
      stop?.();
    };
  }, []);
  return <i ref={at} hidden />;
}
