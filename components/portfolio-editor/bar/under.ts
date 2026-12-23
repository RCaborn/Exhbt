"use client";

import { useEffect, useState, type RefObject } from "react";

/*
 * Whether a piece of glass on the page has reached the editor's bar (decision 0043: never glass on glass). The bar is
 * glass and the page scrolls under it, with the page's own glass on it: the toolbars, the photo's button, the Draft chip
 * in the band. Each of those is drawn flat (`pe-flat`, css/arrange.css) from the moment its top edge meets the bar.
 * One observer for them all, asked only as one of them crosses that line, so nothing runs on every frame of a scroll.
 *
 * It watches the ground above the bar's foot, however far up, and a piece is under the bar while any of it is there.
 * Watching the page below the bar for a piece that is no longer whole would miss one that never quite is: its own card
 * can cut a hair off it, and then nothing changes as it goes under.
 */

const heard = new Map<Element, (under: boolean) => void>();
let watcher: IntersectionObserver | null = null;

/** Starts the watch, and starts it again when the window's height changes. */
function watch() {
  watcher?.disconnect();
  // 56px is the bar's height in both editors' stylesheets, for a piece that is drawn before the bar is.
  const bar = document.querySelector<HTMLElement>("[data-bar], [data-topbar]")?.offsetHeight || 56;
  watcher = new IntersectionObserver(
    (entries) => {
      for (const e of entries) heard.get(e.target)?.(e.isIntersecting);
    },
    { rootMargin: `99999px 9999px ${bar - window.innerHeight}px 9999px` },
  );
  for (const el of heard.keys()) watcher.observe(el);
}

/** Says whether `el` has its top edge under the bar, now and each time that changes. The exhbt editor uses it too. */
export function watchUnderBar(el: Element, say: (under: boolean) => void): () => void {
  heard.set(el, say);
  if (watcher) watcher.observe(el);
  else {
    watch();
    window.addEventListener("resize", watch);
  }
  return () => {
    heard.delete(el);
    watcher?.unobserve(el);
    if (heard.size) return;
    window.removeEventListener("resize", watch);
    watcher?.disconnect();
    watcher = null;
  };
}

/** True while the piece's top edge is under the bar's foot. */
export function useUnderBar(ref: RefObject<HTMLElement | null>): boolean {
  const [under, setUnder] = useState(false);
  useEffect(() => (ref.current ? watchUnderBar(ref.current, setUnder) : undefined), [ref]);
  return under;
}

/** The classes of a piece of glass on the person's page, in their look's colour: `strength`, or flat under the bar. */
export const pageGlass = (strength: "glass-clear" | "glass-bar", under: boolean): string => (under ? "glass-look pe-flat" : `${strength} glass-look glass-many`);
