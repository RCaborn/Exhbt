"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { useNext } from "./stage";

/**
 * How the sheet sits.
 *  beside  a question: along the foot of a phone, at the right of a laptop
 *  dock    the build: low, and wide on a laptop, so the page above is never covered
 *  end     the page is finished: one solid panel across the foot
 *  fold    the same, folded to one line. `wide`: opened, with what to do next
 */
export type SheetShape = "beside" | "dock" | "end" | "fold" | "wide";
/** How much shows through it (glass-fine, app/globals.css). Solid where there is something to read or decide. */
export type SheetGlass = "clear" | "thick" | "solid";

type Way = { label: string; onClick: (e: React.MouseEvent<HTMLButtonElement>) => void };
export type PanelProps = {
  /** The heading. */
  q: string;
  /** The page behind is live, and has the page's own first heading. */
  level?: 1 | 2;
  /** The middle, which scrolls when there isn't room for it all. */
  children?: ReactNode;
  /** The main button, and what it and Enter do. No label, no button. */
  go?: string;
  busy?: boolean;
  onNext?: () => void;
  /** A second button beside the main one. */
  side?: Way;
  /** Small print under the buttons. */
  under?: ReactNode;
  /** Quiet ways on, as underlined words. */
  ways?: Way[];
  /** What is wrong, over the buttons. */
  problem?: string | null;
  shape?: SheetShape;
  glass?: SheetGlass;
};

/** One screen of the sheet: the question, its middle and its buttons. The glass, the bar and every move are the sheet's own (./Sheet.tsx). */
export function Panel({ q, level = 1, children, go, busy, onNext, side, under, ways, problem, shape = "beside", glass = "clear" }: PanelProps) {
  const Q = `h${level}` as const;
  const head = useRef<HTMLHeadingElement>(null);
  const mid = useRef<HTMLDivElement>(null);
  const next = useNext();
  const has = children != null;
  useLayoutEffect(() => {
    next.current = onNext ?? null;
  });
  useLayoutEffect(() => {
    const title = `${q} · Exhbt`;
    const set = () => {
      if (document.title !== title) document.title = title;
    };
    set();
    // Next puts the page's own title in once more after the page has started, and the question's stands.
    const watch = new MutationObserver(set);
    watch.observe(document.head, { childList: true, subtree: true, characterData: true });
    return () => watch.disconnect();
  }, [q]);
  useLayoutEffect(() => {
    const sheet = head.current?.closest<HTMLElement>(".start-sheet");
    if (!sheet) return;
    sheet.dataset.shape = shape;
    if (glass === "clear") delete sheet.dataset.glass;
    else sheet.dataset.glass = glass;
  }, [shape, glass]);
  // The middle's edges fade where there is more of it to scroll to.
  useLayoutEffect(() => {
    const el = mid.current;
    if (!el) return;
    const edges = () => {
      const more = el.scrollHeight - el.clientHeight - el.scrollTop;
      el.toggleAttribute("data-up", el.scrollTop > 3);
      el.toggleAttribute("data-down", more > 3);
    };
    edges();
    const watch = new ResizeObserver(edges);
    watch.observe(el);
    watch.observe(el.firstElementChild!);
    el.addEventListener("scroll", edges, { passive: true });
    return () => {
      watch.disconnect();
      el.removeEventListener("scroll", edges);
    };
  }, [has]);

  return (
    <>
      <Q ref={head} id="start-q" tabIndex={-1} className="start-q">
        {q}
      </Q>
      {has && (
        <div ref={mid} className="start-mid">
          <div>{children}</div>
        </div>
      )}
      <div role="alert" id="start-problem" className="start-alert">
        {problem && <p className="start-problem">{problem}</p>}
      </div>
      {(go || side || under || !!ways?.length) && (
        <div className="start-foot">
          {(go || side) && (
            <div className="start-pair" data-two={go && side ? "" : undefined}>
              {go && (
                <Button type="submit" variant="primary" size="xl" loading={busy} className="start-go">
                  {go}
                </Button>
              )}
              {side && (
                <Button variant="secondary" size="xl" onClick={(e) => side.onClick(e as React.MouseEvent<HTMLButtonElement>)} className="start-side">
                  {side.label}
                </Button>
              )}
            </div>
          )}
          {under && <p className="start-small start-under">{under}</p>}
          {!!ways?.length && (
            <div className="start-ways">
              {ways.map((w) => (
                <button key={w.label} type="button" className="start-link" onClick={w.onClick}>
                  {w.label}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </>
  );
}
