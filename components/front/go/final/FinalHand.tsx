"use client";

import { useEffect, useRef } from "react";

/**
 * Asks for the script that gives the heap its weight (heap.ts) once the page's words are drawn, so it is never in the way of
 * them. Until it comes, and if it never does, the heap is a group of radio buttons that the stylesheet answers.
 */
export function FinalHand() {
  const at = useRef<HTMLElement>(null);
  useEffect(() => {
    const root = at.current!.parentElement!;
    let stop: (() => void) | undefined, gone = false;
    const ask = () =>
      void import("./heap").then(({ heap }) => {
        if (!gone) stop = heap(root);
      });
    // Safari has no idle callback.
    const waits = "requestIdleCallback" in window;
    const idle = waits ? requestIdleCallback(ask, { timeout: 600 }) : window.setTimeout(ask, 1);
    return () => {
      gone = true;
      if (waits) cancelIdleCallback(idle);
      else clearTimeout(idle);
      stop?.();
    };
  }, []);
  return <i ref={at} hidden />;
}
