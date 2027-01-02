"use client";

import { useEffect, useRef } from "react";

/**
 * Asks for the script that drives the fall (fall.ts) once the page is up, so the words and the button never wait for it.
 * A reader who asked for less motion is never sent it: the still is theirs. If they ask while it runs, it stops and the
 * still comes back. This file goes to everyone, so it is short.
 */
export function ZoomHand() {
  const at = useRef<HTMLElement>(null);
  useEffect(() => {
    const section = at.current!.closest<HTMLElement>("[data-zoom]")!;
    const less = matchMedia("(prefers-reduced-motion: reduce)");
    let stop: (() => void) | undefined, gone = false;
    const go = () => {
      stop?.();
      stop = undefined;
      if (!less.matches) void import("./fall").then(({ fall }) => !gone && !less.matches && !stop && (stop = fall(section)));
    };
    go();
    less.addEventListener("change", go);
    return () => {
      gone = true;
      less.removeEventListener("change", go);
      stop?.();
    };
  }, []);
  return <i ref={at} hidden />;
}
