"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { dayOf, type Days } from "@/lib/front/week";

const KEYS: Record<string, number> = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 7, PageDown: -7, Home: -999, End: 999 };
/** How far along the winter what is said of a day changes sides. Less than half: on the left it may stand out over the project's line. */
const TURNS = 0.41;

/**
 * The winter as a reader can touch it: the day under a pointer, a finger or the arrow keys is named, with how far off each
 * forecast was. A pointer reads as it passes. A press holds a day until a press somewhere else, or Escape. On a project's own
 * page the graph engine does this (components/graphs/draw/feel.ts). `top` is the value at the top of the graph.
 *
 * What is said stands beside its day, or over the graph where there isn't room. winter.css puts it there and nothing is measured,
 * so it is right at any size of type, and after the screen is turned.
 */
export function DayHand({ days, top, children }: { days: Days; top: number; children: ReactNode }) {
  const plot = useRef<HTMLDivElement>(null);
  // Before the script is here there is nothing to press, so it isn't called a slider.
  const [live, setLive] = useState(false);
  const [at, set] = useState(0);
  const [on, setOn] = useState<"passing" | "held" | null>(null);
  const before = useRef({ at, on });
  const count = days.heat.length;
  const share = (at + 0.5) / count;

  useEffect(() => setLive(true), []);
  useEffect(() => {
    if (!on) return;
    const away = (e: Event) => !plot.current!.contains(e.target as Node) && setOn(null);
    // Heard anywhere on the page, so what a passing mouse shows can be put away without moving it (WCAG 1.4.13).
    const escape = (e: globalThis.KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      setOn(null);
    };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", escape);
    };
  }, [on]);

  const read = (e: PointerEvent) => {
    const box = plot.current!.getBoundingClientRect();
    set(Math.max(0, Math.min(count - 1, Math.floor(((e.clientX - box.left) / box.width) * count))));
  };
  const down = (e: PointerEvent) => {
    if (e.button) return;
    before.current = { at, on };
    read(e);
    setOn("held");
  };
  const move = (e: PointerEvent) => {
    if (on === "held" && !e.buttons) return;
    read(e);
    if (!on) setOn(e.buttons ? "held" : "passing");
  };
  const key = (e: KeyboardEvent) => {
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
      // The page's own scrolling took the finger over, so what was here before it comes back.
      onPointerCancel={() => {
        set(before.current.at);
        setOn(before.current.on);
      }}
      onPointerLeave={(e) => e.pointerType !== "touch" && on === "passing" && setOn(null)}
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
          <div className="front-winter-said glass-panel" data-side={share < TURNS ? "right" : "left"}>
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
