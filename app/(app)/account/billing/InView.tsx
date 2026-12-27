"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * Brings what it holds into view when it first appears: the order page's reason beside the tick, after its button was
 * pressed without it. The action's redirect names #start-now, but Next drops the # part of a server action's redirect
 * and scrolls to the top of the page, which leaves the reason below the screen. Instant, not animated (DESIGN.md).
 * Without JavaScript the browser follows the #start-now itself.
 */
export function InView({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const box = el.getBoundingClientRect();
    if (box.top < 0 || box.bottom > window.innerHeight) el.scrollIntoView({ block: "center", behavior: "instant" });
  }, []);
  return <div ref={ref}>{children}</div>;
}
