"use client";

import { useEffect, useRef } from "react";
import { hand } from "./hand";

/** The slider on the glass and its short bar (Feed.tsx), with the script that answers them (hand.ts). */
export function FeedHand({ turns }: { turns: string }) {
  const at = useRef<HTMLSpanElement>(null);
  useEffect(() => hand(at.current!), []);
  return (
    <>
      <span
        ref={at}
        className="front-pane-grip"
        role="slider"
        tabIndex={0}
        aria-orientation="vertical"
        aria-label={turns}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={50}
      />
      <i className="front-pane-hold" aria-hidden />
    </>
  );
}
