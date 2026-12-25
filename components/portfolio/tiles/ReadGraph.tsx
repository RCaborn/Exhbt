"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { Checked } from "@/components/graphs/draw";
import type { GraphView } from "./tile-ctx";

/**
 * A Large or Full tile's graph, which a hand can read (decision 0050). The drawing is the server's and stays: the first
 * touch, hover or arrow key fetches ./feel.ts, which finds the nearest mark and names it on glass. Without a script, or
 * without the rows, the graph is a picture and the whole tile is its link.
 */
export function ReadGraph({ said, data, views, className, style, children }: { said: string; data: Checked | null; views: Pick<GraphView, "at" | "w" | "tall">[]; className: string; style: CSSProperties; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const el = box.current;
    if (!el || !data) return;
    setReady(true);
    let stop: (() => void) | undefined;
    let gone = false;
    let asked = false;
    let last: Event | undefined;
    const start = (e: Event) => {
      if (e.type !== "focus") last = e; // what the hand did last while the code was on its way is what is answered
      if (asked) return;
      asked = true;
      import("./feel").then((m) => m.ready(data)).then(
        (feel) => {
          if (gone) return;
          off();
          stop = feel(el, data, views, last);
        },
        () => (asked = false),
      );
    };
    const on = ["pointerenter", "pointerdown", "keydown", "focus"] as const;
    const off = () => on.forEach((n) => el.removeEventListener(n, start));
    on.forEach((n) => el.addEventListener(n, start));
    // A press with a mouse opens the project, as it does anywhere else on the tile. A finger's press reads the graph.
    // What pressed is asked of the press: the click Safari makes after a finger says it was a mouse.
    let by = "";
    const down = (e: PointerEvent) => (by = e.pointerType);
    const press = (e: MouseEvent) => {
      if (by !== "mouse") return;
      const link = el.closest("article")?.querySelector<HTMLAnchorElement>("a[href]");
      link?.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, view: window, ctrlKey: e.ctrlKey, metaKey: e.metaKey, shiftKey: e.shiftKey }));
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("click", press);
    return () => {
      gone = true;
      off();
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("click", press);
      stop?.();
    };
    // The graph a tile holds is the same one for as long as this is on the page (its key says so).
  }, [data, views]);

  return (
    <div ref={box} className={className} style={style} data-scales="" data-key-figure="chart" {...(ready ? { "data-feels": "", role: "group", tabIndex: 0, "aria-label": `${said} Arrow keys read each mark.` } : { role: "img", "aria-label": said })}>
      {children}
    </div>
  );
}
