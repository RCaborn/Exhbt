"use client";

import { startTransition, useEffect, useReducer } from "react";

/** How long after a press or an answer React is asked to look again, in milliseconds. */
const LOOKS = [60, 200, 600, 1500, 4000];

/**
 * A new page can arrive and never be shown. The React inside Next 15 loses the word that a page's data is ready when it
 * comes in the middle of drawing (pingSuspendedRoot; mended in React's pull request 36134, which Next 16.3 carries), and
 * the old page stays up until something on it changes: a press that seems to do nothing. Any change of state makes React
 * look again at what is waiting, so this makes a few empty ones after each press, each step back or forward and each
 * answer from the server. It draws nothing. Take it out, with app/dev/nudge and e2e/nudge.spec.ts, on Next 16.3 or later.
 */
export function Nudge() {
  const [, look] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    let waits: number[] = [];
    const again = () => {
      waits.forEach(clearTimeout);
      // As a transition it joins the page that is waiting, and doesn't start its drawing over.
      waits = LOOKS.map((ms) => window.setTimeout(() => startTransition(look), ms));
    };
    const answers = new PerformanceObserver((list) => {
      if (list.getEntries().some((e) => (e as PerformanceResourceTiming).initiatorType === "fetch")) again();
    });
    // Not `type: "resource"`: Safari 12 and Firefox 67 refuse it, and an error here would take the whole page down.
    answers.observe({ entryTypes: ["resource"] });
    addEventListener("click", again, true);
    addEventListener("popstate", again);
    return () => {
      waits.forEach(clearTimeout);
      answers.disconnect();
      removeEventListener("click", again, true);
      removeEventListener("popstate", again);
    };
  }, []);
  return null;
}
