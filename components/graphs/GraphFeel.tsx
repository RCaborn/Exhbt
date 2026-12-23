"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Checked } from "./draw";

/**
 * Loads the script that lets a graph be touched (draw/feel.ts) once the graph is within a screen of the
 * window, and shows or hides the numbers. The server's drawing stays until the script has drawn its own, and
 * stays for good if the script can't load.
 *
 * Nothing on the page moves when the two change places. Below the window the script draws at the box's exact
 * width. In view it keeps to the width on show, and headroom it adds or drops comes out of the gap over the
 * plot. Where that gap is too small, the server's drawing goes back. Either way the exact width waits until the
 * graph is below the window or the window changes size.
 */
export function GraphFeel({ graph, children }: { graph: Checked; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const el = box.current!, sent = el.firstElementChild!;
    let stop: (() => void) | undefined, busy = false, gone = false;
    setReady(true);

    const plots = () => [...sent.querySelectorAll<HTMLElement>(".gx-plot")], below = () => el.getBoundingClientRect().top >= innerHeight;
    const start = async (moving = false) => {
      if (busy) return;
      busy = true;
      const [{ feel }] = await Promise.all([import("./draw/feel"), document.fonts.ready]);
      busy = false;
      if (gone) return;
      const said = el.querySelector("[data-said]"), words = said?.innerHTML ?? "", html = sent.innerHTML, was = plots().map((p) => p.offsetHeight), pin = !moving && !below();
      if (pin) for (const p of plots()) {
        const shown = [...p.children].find((c) => (c as HTMLElement).offsetWidth)?.querySelector("svg");
        if (shown) p.style.width = `${Math.min(shown.viewBox.baseVal.width, p.clientWidth)}px`;
      }
      sent.querySelector("[data-held]")?.remove();
      stop = feel(el, graph);
      if (!pin) return;
      const gaps = plots().map((p, i) => parseFloat(getComputedStyle(p).marginTop) - (p.offsetHeight - was[i]!));
      if (gaps.every((g) => g >= 0)) return plots().forEach((p, i) => (p.style.marginTop = `${gaps[i]}px`));
      stop();
      stop = undefined;
      sent.innerHTML = html;
      // The small print can stand apart from the drawing (LineGraph), and the script had changed it.
      if (said?.isConnected) said.innerHTML = words;
    };
    const quietly = (moving = false) => start(moving).catch(() => (busy = false));
    /** Out of sight, or moving anyway: the exact width, and the script if it had to wait. */
    const settle = (moving = false) => {
      if (stop) plots().forEach((p) => p.removeAttribute("style"));
      else if (reached) quietly(moving);
    };

    let reached = false;
    const near = new IntersectionObserver(
      (seen) => {
        if (!seen.some((s) => s.isIntersecting)) return;
        near.disconnect();
        reached = true;
        quietly();
      },
      { rootMargin: "100% 0px" },
    );
    near.observe(el);
    const away = new IntersectionObserver(() => {
      if (below()) settle();
    });
    away.observe(el);
    let wide = innerWidth;
    const size = () => {
      if (innerWidth !== wide) settle(true);
      wide = innerWidth;
    };
    addEventListener("resize", size);
    return () => {
      gone = true;
      near.disconnect();
      away.disconnect();
      removeEventListener("resize", size);
      stop?.();
    };
  }, [graph]);

  const see = (e: React.MouseEvent) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>(".graph-see"), table = b?.nextElementSibling;
    if (!b || !table) return;
    const open = b.getAttribute("aria-expanded") !== "true";
    b.setAttribute("aria-expanded", String(open));
    b.textContent = open ? "Hide the numbers" : "See the numbers";
    // Wide enough to scroll on a phone, so a keyboard has to be able to reach it.
    if (open) table.setAttribute("tabindex", "0");
    else table.removeAttribute("tabindex");
  };

  return (
    <div ref={box} data-ready={ready || undefined} onClick={see}>
      {children}
    </div>
  );
}
