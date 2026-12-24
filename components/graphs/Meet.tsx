"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { comes, meetsIn, nudge, type Marked } from "./meets";

/**
 * Keeps the end of a project's line on its graph when the script that answers a hand draws the graph again at the
 * box's exact width (GraphFeel.tsx). The server's own drawings arrive with the line in them, so without a script, or
 * before one loads, there is nothing to do. `marked` is null for a graph the line doesn't run into.
 */
export function Meet({ marked, children }: { marked: Marked | null; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!marked) return;
    const el = box.current!;
    const place = () => {
      for (const svg of el.querySelectorAll<SVGSVGElement>(".gx-plot[data-main]>div>svg.gx")) {
        if (svg.previousElementSibling?.classList.contains("st-come")) continue;
        const m = meetsIn(svg.outerHTML, marked);
        if (!m) continue;
        svg.insertAdjacentHTML("beforebegin", comes(m));
        for (const t of svg.querySelectorAll(".gx-tk[text-anchor=end]")) {
          const y = Number(t.getAttribute("y")), by = Number(t.getAttribute("x")) < m.x ? nudge(y, m.y) : 0;
          if (by) t.setAttribute("y", String(y + by));
        }
      }
    };
    // Called before the browser next paints, so the line is never seen to come and go.
    const watch = new MutationObserver(place);
    watch.observe(el, { childList: true, subtree: true });
    place();
    return () => watch.disconnect();
  }, [marked]);
  return <div ref={box}>{children}</div>;
}
