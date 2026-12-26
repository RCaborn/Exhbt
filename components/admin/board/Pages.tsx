"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { Button } from "@/components/ui/Button";

/** One page's line, with everything in it worked out on the server. */
export type PageLine = { page: string; name: string; /** No name for it yet, so its address stands in. */ unnamed: boolean; views: string; left: string; most: boolean; /** Its bar, of the longest's hundred. */ wide: number; /** The dark part, of the bar's hundred. */ dark: number; why?: string };

/** Lines shown before "Show all". The page the title names is one of them wherever it stands. */
const FIRST = 9;

/** The pages, and beside them the chosen one's picture. All the pictures come drawn from the server: this only says which. */
export function Pages({ lines, pictures, start }: { lines: PageLine[]; pictures: Record<string, ReactNode>; start: string }) {
  const [on, setOn] = useState(start);
  const [all, setAll] = useState(() => lines.findIndex((l) => l.page === start) >= FIRST);
  const picture = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const [presses, setPresses] = useState(0);
  // On a phone the picture is under the list, so a press brings it into view, on the page already chosen too. Beside the list it is in view already.
  useEffect(() => {
    if (presses) picture.current?.scrollIntoView({ block: "nearest" });
  }, [presses]);
  const choose = (page: string) => {
    setOn(page);
    setPresses((n) => n + 1);
    // The address keeps the choice, for a page loaded again and for the other periods (./Ranges.tsx).
    const url = new URL(location.href);
    url.searchParams.set("page", page);
    url.hash = "";
    history.replaceState(null, "", url);
  };
  const showAll = () => {
    const had = new Set(shown.map((l) => l.page));
    flushSync(() => setAll(true));
    // The button has gone, so whoever pressed it goes on from the first line it brought.
    list.current!.querySelectorAll<HTMLElement>("button")[lines.findIndex((l) => !had.has(l.page))]?.focus();
  };
  const shown = all ? lines : lines.filter((l, i) => i < FIRST || l.most);
  const why = lines.find((l) => l.page === on)?.why;
  return (
    <div className="board-two">
      <div>
        <ul ref={list}>
          {shown.map((l) => (
            <li key={l.page}>
              <button
                type="button"
                className="board-page"
                aria-pressed={l.page === on}
                data-most={l.most || undefined}
                onClick={() => choose(l.page)}
              >
                <span className={l.unnamed ? "board-path" : undefined}>{l.name}</span>
                <b>
                  {l.views}
                  <span className="sr-only">{l.views === "1" ? " view, " : " views, "}</span>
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
        {shown.length < lines.length && (
          <Button size="sm" className="mt-3" onClick={showAll}>
            {`Show all ${lines.length}`}
          </Button>
        )}
      </div>
      <div ref={picture} id="picture" className="board-picture" aria-live="polite">
        {pictures[on]}
        {why && <p className="board-small">{why}</p>}
      </div>
    </div>
  );
}
