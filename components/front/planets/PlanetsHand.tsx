"use client";

import { useEffect, useRef } from "react";

/**
 * Asks for the script that answers a hand (live.ts, with the 12,000 rows) at the first sign of one: a pointer or the focus on
 * the card, or a press. Until then nobody is sent it. What was pressed before it arrived is answered when it does.
 */
export function PlanetsHand() {
  const at = useRef<HTMLElement>(null);
  useEffect(() => {
    const card = at.current!.parentElement!.querySelector<HTMLElement & { early?: Event[] }>("[data-planets]")!;
    const off = new AbortController(), { signal } = off;
    let asked = false, stop: (() => void) | undefined;
    // The line in the page keeps the presses (PlanetsTop.tsx). A page come to by a link inside the site hasn't run it.
    if (!card.early) for (const press of ["click", "keydown"]) card.addEventListener(press, (e) => card.early?.push(e), { signal });
    card.early ??= [];
    const ask = async () => {
      if (asked) return;
      asked = true;
      try {
        const { live } = await import("./live");
        if (signal.aborted) return;
        const early = card.early ?? [];
        card.early = undefined;
        stop = live(card, early);
      } catch {
        // It didn't come. The next sign asks again.
        card.early = [];
        asked = false;
      }
    };
    for (const sign of ["pointerover", "focusin", "click"]) card.addEventListener(sign, ask, { signal });
    card.querySelector<HTMLElement>("[data-grip]")!.hidden = false;
    if (card.early.length) ask();
    return () => {
      off.abort();
      stop?.();
    };
  }, []);
  return <i ref={at} hidden />;
}
