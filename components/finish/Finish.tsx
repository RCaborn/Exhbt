"use client";

import type { RefObject } from "react";
import { BottomSheet } from "@astryxdesign/core/BottomSheet";
import { Dialog } from "@astryxdesign/core/Dialog";
import { useMediaQuery } from "@astryxdesign/core/hooks";
import { FinishPanel, WideClose } from "./FinishPanel";
import type { FinishWords } from "./words";

/** Below this width the finish is a bottom sheet (Astryx's phone form of a dialog); from it up, a dialog. */
const NARROW = "(max-width: 639px)";

/** The dialog's preferred widths, the only lengths the finish sets itself. Astryx keeps it inside the window. */
const WIDTH = { live: "60rem", free: "34rem", freeWithPage: "60rem" } as const;

/**
 * The finish over a page (decision 0033, the fourth of the six): an Astryx Dialog on a wide window and a
 * BottomSheet that hugs its content on a phone, holding FinishPanel. Named by the panel's first line; focus goes
 * to that line when it opens, stays inside while it is open, and goes back to what opened it when it closes
 * (Escape, the close button or a press outside). Pass `finalFocusRef` when what opened it has gone by then.
 * `presentation` forces one form, for a test.
 */
export function Finish({
  open,
  onOpenChange,
  words,
  presentation,
  finalFocusRef,
}: {
  open: boolean;
  onOpenChange(open: boolean): void;
  words: FinishWords;
  presentation?: "dialog" | "bottom-sheet";
  finalFocusRef?: RefObject<HTMLElement | null>;
}) {
  const narrow = useMediaQuery(NARROW);
  const sheet = presentation ? presentation === "bottom-sheet" : narrow;
  const label = words.kind === "live" ? words.headline : "Saved to your portfolio";
  const close = () => onOpenChange(false);
  // The panel is drawn only while it is open, so its title takes focus and its line is said each time it opens.
  // In the dialog it scrolls itself: Astryx's dialog keeps inside the window and clips what doesn't fit (its inner box is
  // overflow hidden), so on a short window the address, Copy link and the next step would be out of reach. The bottom
  // sheet scrolls its own body. A column in both, so the wide Close can be drawn after the panel and sit at its top.
  const panel = open ? (
    <div data-finish-form={sheet ? "sheet" : "dialog"} className={sheet ? "flex flex-col" : "flex min-h-0 flex-col overflow-y-auto"}>
      <FinishPanel words={words} onClose={close} />
      {words.kind === "live" && <WideClose onClose={close} />}
    </div>
  ) : null;

  if (sheet) {
    return (
      <BottomSheet isOpen={open} onOpenChange={onOpenChange} label={label} height="hug" padding={0} finalFocusRef={finalFocusRef}>
        {panel}
      </BottomSheet>
    );
  }
  const width = words.kind === "live" ? WIDTH.live : words.page ? WIDTH.freeWithPage : WIDTH.free;
  return (
    <Dialog isOpen={open} onOpenChange={onOpenChange} aria-label={label} width={width} maxHeight="calc(100dvh - var(--spacing-8))" padding={0}>
      {panel}
    </Dialog>
  );
}
