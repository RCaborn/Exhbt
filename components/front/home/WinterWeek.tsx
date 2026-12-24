"use client";

import { createContext, useContext, useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { FIRST_WEEK, hoursOf, linesOf, weekOf, weeksIn, type Days, type Lines } from "@/lib/front/week";

type Hours = ReturnType<typeof hoursOf>;
const Shared = createContext<{ at: number; go: (to: number) => void; days: Days; hours: Hours | null; ask: () => void } | null>(null);
const useWeek = () => useContext(Shared)!;

/** Holds which week of the winter is chosen, for the graph (WeekHand) and the week beside it (WeekStrip). */
export function Winter({ days, children }: { days: Days; children: ReactNode }) {
  const [at, set] = useState(FIRST_WEEK);
  const [hours, setHours] = useState<Hours | null>(null);
  const value = useMemo(
    () => ({
      at,
      days,
      hours,
      go: (to: number) => set(Math.max(0, Math.min(weeksIn(days.heat.length) - 1, Math.round(to)))),
      // The hours are asked for once the graph is near, and again by a hand on it if that failed.
      ask: () => void (hours ?? import("@/lib/front/winter-hours").then((m) => setHours(hoursOf(m.WINTER_HOURS))).catch(() => {})),
    }),
    [at, days, hours],
  );
  return <Shared.Provider value={value}>{children}</Shared.Provider>;
}

const KEYS: Record<string, number> = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 7, PageDown: -7, Home: -999, End: 999 };
/** How far a finger goes across before it is dragging the week and not on its way down the page. */
const SURE = 6;

/** The graph with the week on it: drag it, press where it should go, or use the arrow keys. */
export function WeekHand({ children }: { children: ReactNode }) {
  const { at, go, days, ask } = useWeek();
  const plot = useRef<HTMLDivElement>(null);
  const hand = useRef<{ x: number; y: number; was: number; from: number; sure: boolean } | null>(null);
  const [held, setHeld] = useState(false);
  // Before the script is here there is nothing to press, so it isn't called a slider.
  const [live, setLive] = useState(false);
  const count = days.heat.length;

  useEffect(() => {
    setLive(true);
    const near = new IntersectionObserver(([e]) => e?.isIntersecting && ask(), { rootMargin: "600px" });
    near.observe(plot.current!);
    return () => near.disconnect();
  }, [ask]);

  const dayAt = (x: number) => {
    const box = plot.current!.getBoundingClientRect();
    return ((x - box.left) / box.width) * count - 3.5;
  };
  const down = (e: PointerEvent) => {
    if (e.button || hand.current) return;
    ask();
    const on = (e.target as Element).closest("[role=slider]");
    const from = on ? at : dayAt(e.clientX);
    const sure = e.pointerType === "mouse";
    hand.current = { x: e.clientX, y: e.clientY, was: at, from, sure };
    if (sure) go(from);
    plot.current!.setPointerCapture(e.pointerId);
    setHeld(true);
  };
  const move = (e: PointerEvent) => {
    const h = hand.current;
    if (!h) return;
    const across = e.clientX - h.x;
    h.sure ||= Math.abs(across) > SURE && Math.abs(across) > Math.abs(e.clientY - h.y);
    if (h.sure) go(h.from + (across / plot.current!.getBoundingClientRect().width) * count);
  };
  const up = (e: PointerEvent) => {
    const h = hand.current;
    if (!h) return;
    // Let go without a drag is a press on that place. Taken over by the page's own scrolling, it goes back.
    if (e.type === "pointercancel") go(h.was);
    else if (!h.sure) go(h.from);
    hand.current = null;
    setHeld(false);
  };
  const key = (e: KeyboardEvent) => {
    const by = KEYS[e.key];
    if (!by || e.altKey || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    ask();
    go(at + by);
  };

  const w = weekOf(days, at);
  return (
    <div ref={plot} className="front-winter-plot" data-held={held || undefined} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
      {children}
      <div
        className="front-winter-week"
        style={{ left: `${((at / count) * 100).toFixed(3)}%`, width: `${((7 / count) * 100).toFixed(3)}%` }}
        {...(live
          ? {
              role: "slider",
              tabIndex: 0,
              "aria-label": "Week of the winter",
              "aria-valuemin": 1,
              "aria-valuemax": weeksIn(count),
              "aria-valuenow": at + 1,
              "aria-valuetext": `${w.when}: Calendar only ${w.calendar}, With heat loss ${w.heat}`,
              onKeyDown: key,
            }
          : { "aria-hidden": true })}
      />
    </div>
  );
}

/** The week that is chosen: its dates, how far off each forecast was, and the demand in it. `first` is the one the page opens on. */
export function WeekStrip({ first }: { first: Lines }) {
  const { at, days, hours } = useWeek();
  const w = weekOf(days, at);
  const lines = at === FIRST_WEEK ? first : hours && linesOf(hours, at);
  return (
    <div className="front-week">
      <p className="front-week-when">{w.when}</p>
      <dl>
        <div>
          <dt>Calendar only</dt> <dd>{w.calendar}</dd>
        </div>
        <div>
          <dt>With heat loss</dt> <dd>{w.heat}</dd>
        </div>
      </dl>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden focusable="false">
        {lines && (
          <>
            <path data-line="calendar" d={lines.calendar} />
            <path data-line="heat" d={lines.heat} />
            <path data-line="real" d={lines.real} />
          </>
        )}
      </svg>
      <p className="front-week-name">Demand that week</p>
    </div>
  );
}
