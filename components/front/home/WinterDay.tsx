"use client";

import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { dayOf, type Days } from "@/lib/front/week";

const KEYS: Record<string, number> = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 7, PageDown: -7, Home: -999, End: 999 };
/** Between the day and what is said of it, and how far what is said may stand out to the left, over the project's line. */
const GAP = 14, OUT = 36;

/**
 * The winter as a reader can touch it: the day under a pointer, a finger or the arrow keys is named, with how far off each
 * forecast was. A pointer reads as it passes. A press holds a day until a press somewhere else, or Escape. On a project's own
 * page the graph engine does this (components/graphs/draw/feel.ts). `top` is the value at the top of the graph.
 */
export function DayHand({ days, top, children }: { days: Days; top: number; children: ReactNode }) {
  const plot = useRef<HTMLDivElement>(null);
  const said = useRef<HTMLDivElement>(null);
  // Before the script is here there is nothing to press, so it isn't called a slider.
  const [live, setLive] = useState(false);
  const [at, set] = useState(0);
  const [on, setOn] = useState<"passing" | "held" | null>(null);
  const before = useRef(on);
  const count = days.heat.length;
  const share = (at + 0.5) / count;

  useEffect(() => setLive(true), []);
  useEffect(() => {
    if (on !== "held") return;
    const away = (e: Event) => !plot.current!.contains(e.target as Node) && setOn(null);
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [on]);
  // Beside the day, on the side with more room, so the marks it names stay in view. Over them where neither side has any.
  useLayoutEffect(() => {
    if (!on) return;
    const wide = said.current!.offsetWidth, room = plot.current!.parentElement!.clientWidth, x = share * plot.current!.clientWidth;
    const right = x + GAP, left = x - GAP - wide, fits = (l: number) => l >= -OUT && l + wide <= room;
    const place = (share < 0.5 ? [right, left] : [left, right]).find(fits) ?? Math.max(0, Math.min(room - wide, x - wide / 2));
    said.current!.style.left = `${Math.round(place)}px`;
  }, [on, share]);

  const read = (e: PointerEvent) => {
    const box = plot.current!.getBoundingClientRect();
    set(Math.max(0, Math.min(count - 1, Math.floor(((e.clientX - box.left) / box.width) * count))));
  };
  const down = (e: PointerEvent) => {
    if (e.button) return;
    before.current = on;
    read(e);
    setOn("held");
  };
  const move = (e: PointerEvent) => {
    if (on === "held" && !e.buttons) return;
    read(e);
    if (!on) setOn(e.buttons ? "held" : "passing");
  };
  const key = (e: KeyboardEvent) => {
    if (e.key === "Escape" && on) {
      e.preventDefault();
      setOn(null);
    }
    const by = KEYS[e.key];
    if (!by || e.altKey || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    // The first key only shows where it is, unless the day is already on show.
    if (on) set(Math.max(0, Math.min(count - 1, at + by)));
    setOn("held");
  };

  const d = dayOf(days, at);
  const high = (l: readonly number[]) => Math.min(l[at]! / top, 1);
  const marks = [high(days.calendar), high(days.heat)];
  return (
    <div
      ref={plot}
      className="front-winter-plot"
      data-reads
      onPointerDown={down}
      onPointerMove={move}
      // The page's own scrolling took the finger over, so a day it showed on the way goes.
      onPointerCancel={() => setOn(before.current)}
      onPointerLeave={(e) => e.pointerType === "mouse" && on === "passing" && setOn(null)}
      {...(live && {
        role: "slider",
        tabIndex: 0,
        "aria-label": "Day of the winter",
        "aria-valuemin": 1,
        "aria-valuemax": count,
        "aria-valuenow": at + 1,
        "aria-valuetext": `${d.when}: Calendar only ${d.calendar}, With heat loss ${d.heat}`,
        onKeyDown: key,
        onFocus: (e) => e.currentTarget.matches(":focus-visible") && setOn("held"),
        onBlur: () => setOn(null),
      })}
    >
      {children}
      {on && (
        <div className="front-winter-day" aria-hidden style={{ "--at": share, "--high": Math.max(...marks), "--low": Math.min(...marks) } as React.CSSProperties}>
          <i data-mark="pole" />
          <i data-mark="high" />
          <i data-mark="low" />
          <div ref={said} className="front-winter-said glass-panel">
            <b>{d.when}</b>
            <span>
              Calendar only <b>{d.calendar}</b>
            </span>
            <span>
              With heat loss <b>{d.heat}</b>
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
