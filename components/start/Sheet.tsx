"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";
import { ChevronLeft, X } from "lucide-react";
import { progressOf, type StartState } from "@/lib/start/state";
import { NextContext, type Stage } from "./stage";

/** How long the sheet takes to its new size, and how. */
const MOVE = { duration: 320, easing: "cubic-bezier(.3,1.2,.5,1)" };

/** Back, how far along they are, and Close. The bar is one element from the first question to the last, so it fills up. */
function TopRow({ s, stage, back }: { s: StartState; stage: Stage; back: boolean }) {
  const at = progressOf(s);
  const words = at && (at.last ? "Last step" : `Question ${at.at + 1} of ${at.of}`);
  return (
    <div className="start-top">
      {back && (
        <button type="button" className="start-icon start-back" aria-label="Back" onClick={stage.back}>
          <ChevronLeft aria-hidden size={22} strokeWidth={2} />
        </button>
      )}
      {at ? (
        <>
          <div className="start-bar" role="progressbar" aria-label={words!} aria-valuetext={words!} aria-valuemin={0} aria-valuemax={at.of} aria-valuenow={at.at} style={{ "--v": at.at / at.of } as React.CSSProperties}>
            <i />
          </div>
          <span className="start-of" aria-hidden>
            {at.last ? "Last step" : `${at.at + 1} of ${at.of}`}
          </span>
        </>
      ) : (
        <span className="start-bar-room" />
      )}
      <button type="button" className="start-icon" aria-label="Save and leave" onClick={stage.pause}>
        <X aria-hidden size={20} strokeWidth={2} />
      </button>
    </div>
  );
}

/**
 * The sheet of glass every screen sits on. Whatever a screen draws, it takes its new size at once and travels there, so
 * nothing in it is laid out twice and the blur is never stretched. A screen never has to ask for a move.
 *
 * `moves` says whether this change may be seen to move: not on the first draw, not as a phone's keyboard comes up, and
 * never for someone who asks for less motion. `onSize` is told when the sheet has a new size.
 */
export function Sheet({ s, stage, top, back, moves, onSize, children }: { s: StartState; stage: Stage; top: boolean; back: boolean; moves: () => boolean; onSize: (sheet: HTMLElement) => void; children: ReactNode }) {
  const sheet = useRef<HTMLDivElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const next = useRef<(() => void) | null>(null);
  const told = useRef({ moves, onSize });
  useLayoutEffect(() => {
    told.current = { moves, onSize };
  });

  useLayoutEffect(() => {
    const box = sheet.current!;
    // `side`: it hangs from its top beside the page (start.css says when), so only its foot moves.
    type At = { x: number; y: number; h: number; side: boolean };
    let was: At | null = null;
    let run: Animation | null = null;
    // offsetTop and the rest are where it is laid out, without the move it is in the middle of.
    const place = (): At => ({ x: box.offsetLeft + box.offsetWidth / 2, y: box.offsetTop, h: form.current!.offsetHeight, side: getComputedStyle(box).getPropertyValue("--side").trim() === "1" });
    const measure = () => {
      // Where it is drawn this moment, if a move is still on.
      const seen = run?.playState === "running" ? box.getBoundingClientRect() : null;
      const now = place();
      const old = was;
      was = now;
      run?.cancel();
      run = null;
      told.current.onSize(box);
      if (!old || !told.current.moves()) return;
      const from = seen ? { x: seen.left + seen.width / 2, y: seen.top, h: seen.height } : old;
      if (old.side && now.side) {
        if (Math.abs(from.h - now.h) > 2) run = box.animate([{ height: `${from.h}px` }, { height: `${now.h}px` }], MOVE);
        return;
      }
      const [dx, dy] = [from.x - now.x, from.y - now.y];
      if (Math.abs(dx) > 2 || Math.abs(dy) > 2) run = box.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }], MOVE);
    };
    const watch = new ResizeObserver(measure);
    watch.observe(form.current!);
    // A window or a keyboard moved it: that is no move of ours to play back later.
    const moved = () => requestAnimationFrame(() => (was = place()));
    window.addEventListener("resize", moved);
    window.visualViewport?.addEventListener("resize", moved);
    return () => {
      watch.disconnect();
      window.removeEventListener("resize", moved);
      window.visualViewport?.removeEventListener("resize", moved);
    };
  }, []);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    next.current?.();
  };
  return (
    <div ref={sheet} className="start-sheet glass-fine">
      <form ref={form} noValidate className="start-form" onSubmit={submit}>
        {top && <TopRow s={s} stage={stage} back={back} />}
        <NextContext.Provider value={next}>{children}</NextContext.Provider>
      </form>
    </div>
  );
}
