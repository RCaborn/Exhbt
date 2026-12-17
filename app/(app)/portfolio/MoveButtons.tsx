"use client";

import { ArrowDown, ArrowUp } from "lucide-react";
import { Button } from "@/components/ui/Button";

/**
 * Move up and Move down, for a tile or a section that can also be dragged: the same move without a drag (WCAG 2.5.7),
 * for a mouse, a finger, a switch or a keyboard. Each button sits in its own span so the focus can be put back on it
 * after the move (`refocusMove`). A button with nowhere to go is switched off.
 */
export function MoveButtons({ label, first, last, onMove }: { label: string; first: boolean; last: boolean; onMove: (by: -1 | 1) => void }) {
  return (
    <span className="flex items-center gap-1">
      <span data-move="up">
        <Button size="sm" label={`Move ${label} up`} disabled={first} onClick={() => onMove(-1)}>
          <ArrowUp aria-hidden size={14} strokeWidth={2.25} />
        </Button>
      </span>
      <span data-move="down">
        <Button size="sm" label={`Move ${label} down`} disabled={last} onClick={() => onMove(1)}>
          <ArrowDown aria-hidden size={14} strokeWidth={2.25} />
        </Button>
      </span>
    </span>
  );
}

/**
 * After a move with the buttons the row has a new place. The focus goes back to the button that was pressed, or to the
 * other one when the pressed one is now switched off (the row reached an end). `selector` finds the row.
 */
export function refocusMove(selector: string, by: -1 | 1) {
  const dir = by < 0 ? "up" : "down";
  requestAnimationFrame(() => {
    const row = document.querySelector(selector);
    const pressed = row?.querySelector<HTMLButtonElement>(`[data-move="${dir}"] button`);
    const other = row?.querySelector<HTMLButtonElement>(`[data-move="${dir === "up" ? "down" : "up"}"] button`);
    const usable = (b: HTMLButtonElement | null | undefined) => b && !b.disabled && b.getAttribute("aria-disabled") !== "true";
    (usable(pressed) ? pressed : other)?.focus();
  });
}
