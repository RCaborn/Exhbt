"use client";

import { useEffect, type RefObject } from "react";
import { watchUnderBar } from "@/components/portfolio-editor/bar/under";

/**
 * Glass on the page goes flat once it has reached the top bar, which is glass itself (decision 0043: never glass on
 * glass). Marked on the element, a piece of glass or a toolbar of them, as `data-glass-flat`, which app/globals.css
 * reads. Written straight to the element, so nothing is drawn again while the page scrolls.
 */
export function useFlatUnderBar(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const stop = watchUnderBar(el, (under) => el.toggleAttribute("data-glass-flat", under));
    return () => {
      stop();
      el.removeAttribute("data-glass-flat");
    };
  }, [ref]);
}
