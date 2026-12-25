"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";

/** One page's line, with everything in it worked out on the server. */
export type PageLine = { page: string; name: string; /** No name for it yet, so its address stands in. */ unnamed: boolean; views: string; left: string; most: boolean; /** Its bar, of the longest's hundred. */ wide: number; /** The dark part, of the bar's hundred. */ dark: number; why?: string };

/** Lines shown before "Show all". */
const FIRST = 9;

/** The pages, and beside them the chosen one's picture. All the pictures come drawn from the server: this only says which. */
export function Pages({ lines, pictures, start }: { lines: PageLine[]; pictures: Record<string, ReactNode>; start: string }) {
  const [on, setOn] = useState(start);
  const [all, setAll] = useState(() => lines.findIndex((l) => l.page === start) >= FIRST);
  const picture = useRef<HTMLDivElement>(null);
  const pressed = useRef(false);
  // On a phone the picture is under the list, so a press brings it into view. Beside the list it is in view already.
  useEffect(() => {
    if (pressed.current) picture.current?.scrollIntoView({ block: "nearest" });
  }, [on]);
  const shown = all ? lines : lines.slice(0, FIRST);
  const why = lines.find((l) => l.page === on)?.why;
  return (
    <div className="board-two">
      <div>
        <ul>
          {shown.map((l) => (
            <li key={l.page}>
              <button
                type="button"
                className="board-page"
                aria-pressed={l.page === on}
                data-most={l.most || undefined}
                onClick={() => {
                  pressed.current = true;
                  setOn(l.page);
                }}
              >
                <span className={l.unnamed ? "board-path" : undefined}>{l.name}</span>
                <b>
                  {l.views}
                  <span className="sr-only"> views, </span>
                </b>
                <span className="board-share" aria-hidden>
                  <i style={{ width: `${l.wide}%` }}>
                    <i style={{ width: `${l.dark}%` }} />
                  </i>
                </span>
                <small>{l.left}</small>
              </button>
            </li>
          ))}
        </ul>
        {lines.length > FIRST && !all && (
          <Button size="sm" className="mt-3" onClick={() => setAll(true)}>
            {`Show all ${lines.length} pages`}
          </Button>
        )}
      </div>
      <div ref={picture} className="board-picture" aria-live="polite">
        {pictures[on]}
        {why && <p className="board-small">{why}</p>}
      </div>
    </div>
  );
}
