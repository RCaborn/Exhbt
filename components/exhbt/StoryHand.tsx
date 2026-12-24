"use client";

import { useEffect } from "react";

/**
 * Two things a story does that a stylesheet can't: Escape shuts the part the focus is in, and a browser too old to open
 * a shut part for print by the stylesheet (story-css.ts) opens them all while it prints, then puts them back.
 */
export function StoryHand() {
  useEffect(() => {
    const parts = () => [...document.querySelectorAll<HTMLDetailsElement>("[data-story] details")];
    let shut: HTMLDetailsElement[] = [];
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      const open = document.activeElement?.closest<HTMLDetailsElement>("[data-story] details[open]");
      if (!open) return;
      open.open = false;
      open.querySelector("summary")?.focus();
    };
    const before = () => {
      shut = parts().filter((d) => !d.open);
      for (const d of shut) d.open = true;
    };
    const after = () => {
      for (const d of shut) d.open = false;
      shut = [];
    };
    addEventListener("keydown", key);
    addEventListener("beforeprint", before);
    addEventListener("afterprint", after);
    return () => {
      removeEventListener("keydown", key);
      removeEventListener("beforeprint", before);
      removeEventListener("afterprint", after);
    };
  }, []);
  return null;
}
