"use client";

import type { MouseEvent, ReactNode } from "react";

/** How long a tile stays lit after its phrase is pressed. */
const LIT_MS = 1800;

/**
 * Where the advert's phrases are pressed: the page moves to the tile that answers one, and lights it for a moment. The
 * phrases are links to their tiles, so they work without this. From a keyboard the focus goes to the project's own link.
 */
export function GoToTile({ children }: { children: ReactNode }) {
  function go(e: MouseEvent<HTMLElement>) {
    const link = (e.target as Element).closest<HTMLElement>("a[data-phrase]");
    if (!link || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const tile = link.closest("[data-job-page]")?.querySelector<HTMLElement>(`[data-card="${CSS.escape(link.dataset.phrase!)}"]`);
    if (!tile) return;
    e.preventDefault();
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // A tile taller than the window is shown from its top, where its phrase is.
    tile.scrollIntoView({ block: tile.offsetHeight > window.innerHeight ? "start" : "center", behavior: still ? "auto" : "smooth" });
    tile.setAttribute("data-lit", "");
    setTimeout(() => tile.removeAttribute("data-lit"), LIT_MS);
    if (e.detail === 0) tile.querySelector<HTMLElement>("a[href]")?.focus({ preventScroll: true });
  }
  return (
    <p data-advert className="tj-want" onClick={go}>
      {children}
    </p>
  );
}
