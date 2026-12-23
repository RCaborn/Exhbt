"use client";

import { useEffect, useState, type RefObject } from "react";

/*
 * Whether a piece of glass on the page has reached the editor's bar (decision 0043: never glass on glass). The bar is
 * glass and the page scrolls under it, with the page's own glass on it: the toolbars, the photo's button, the Draft chip
 * in the band. Each of those is drawn flat (`pe-flat`, css/arrange.css) from the moment its top edge meets the bar.
 * One observer for them all, asked only as one of them crosses that line, so nothing runs on every frame of a scroll.
 */

const heard = new Map<Element, (under: boolean) => void>();
let watcher: IntersectionObserver | null = null;

/** Says whether `el` has its top edge under the bar, now and each time that changes. The exhbt editor uses it too. */
export function watchUnderBar(el: Element, say: (under: boolean) => void): () => void {
  if (!watcher) {
    const bar = document.querySelector<HTMLElement>("[data-bar], [data-topbar]")?.offsetHeight ?? 56;
    // From the bar's foot down without end: a piece is wholly in it until its top edge meets the bar, however far one
    // jump of the page takes it.
    watcher = new IntersectionObserver(
      (entries) => {
        for (const e of entries) heard.get(e.target)?.(e.boundingClientRect.top < bar);
      },
      { rootMargin: `${-bar}px 9999px 99999px 9999px`, threshold: [0, 1] },
    );
  }
  const io = watcher;
  heard.set(el, say);
  io.observe(el);
  return () => {
    heard.delete(el);
    io.unobserve(el);
    if (heard.size === 0) {
      io.disconnect();
      watcher = null;
    }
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
