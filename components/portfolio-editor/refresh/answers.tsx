"use client";

import { Undo2 } from "lucide-react";
import { useToast, type ToastOptions } from "@astryxdesign/core/Toast";
import { Button } from "@/components/ui/Button";
import type { PortfolioTheme } from "@/lib/portfolio-themes";
import { afterLater, afterUndo, afterUse, goBack, offerNow, today, type Reach } from "@/lib/updates";
import { useBarSize, useNarrow } from "../bar/hooks";
import { lookName, lookStep } from "../bar/LookMenu";
import { writeRefreshTold } from "../bar/strip-cookie";
import { lookOf } from "../home-props";
import { hasPending, settledSaves } from "../pending";
import { usePortfolioData, useRuntime } from "../runtime";
import { wear } from "../tiles/first";
import { HEADING_ID } from "../ui/UndoButton";
import { hereOf } from "./here";
import { R } from "./words";

/*
 * What somebody can answer to a refresh, and what is said of it (decision 0055): Use, "Not now" and "Go back to it". Each
 * is one change of the page through the editor's own `change`; what it makes of the page is lib/updates.ts's to say.
 */

/** How long the message with Undo stays. Astryx stops the clock while it is pointed at or holds the focus. */
const UNDO_MS = 10_000;
/** How long the message waits for the save, to say the look is live from the start. */
const STORED_MS = 1500;

/** What was said last: how to take it away, with what goes on watching the page for it. */
let last: (() => void) | null = null;
/** Takes away what was said last, if it is still there. */
export const unsay = () => {
  last?.();
  last = null;
};

/** Puts the focus on the bar's heading, if what had it has gone. After the frame the runtime gives it back in (runtime-core.ts, close and undoLast). */
export function landFocus(): void {
  requestAnimationFrame(() => {
    const a = document.activeElement;
    if (!a || a === document.body || !a.isConnected) document.getElementById(HEADING_ID)?.focus({ preventScroll: true });
  });
}

export function useAnswers() {
  const rt = useRuntime();
  const { api } = rt;
  const data = usePortfolioData();
  const narrow = useNarrow();
  const size = useBarSize();
  const toast = useToast();

  /** Shows a message, or changes the words of the one that is there. What it gives back takes it away. */
  const show = (body: string, more?: Omit<ToastOptions, "body" | "uniqueID">): (() => void) => {
    let card: HTMLElement | null = null;
    const dismiss = toast({ uniqueID: "pe-refresh", body: <span ref={(el) => void (card = el?.closest<HTMLElement>(".astryx-toast") ?? card)}>{body}</span>, ...more });
    return () => {
      // Out of sight at once: a leaving toast stays on the screen when a dialog opens meanwhile (phone/PhoneUndo.tsx).
      if (card) card.style.visibility = "hidden";
      dismiss();
    };
  };
  /** One message at a time. */
  const say = (body: string, more?: Pick<ToastOptions, "type">) => {
    unsay();
    last = show(body, more);
  };

  /** Takes this as their answer to the offer, if there is one: the one under the bar, or one that waits there behind the first steps. */
  const answered = (): boolean => {
    const offer = offerNow(data.refresh, rt.state.get().arrangement, { steps: false, names: false, unsaved: false, trying: false, visitor: false, job: false, answered: hereOf(rt).get().answered });
    if (!offer) return false;
    writeRefreshTold(offer.id, data.owner);
    hereOf(rt).set((h) => ({ ...h, answered: true }));
    return true;
  };

  return {
    /** Puts the look on their page. What it gives back says so, with Undo: call it once the view has closed. */
    putOn(look: PortfolioTheme, reach: Reach): () => Promise<void> {
      unsay();
      const was = rt.state.get();
      const step = lookStep(look);
      answered();
      api.change((s) => afterUse(s, wear(s, look, data), today()), step);
      const { refresh: note } = rt.state.get().arrangement;

      const undo = () => {
        // The button goes with its message, so the focus goes where the bar's own Undo leaves it.
        (document.activeElement as HTMLElement | null)?.blur();
        // While the look is the last step, this is the bar's Undo. After others, it takes back the look alone.
        if (rt.undo.get().label === step) rt.undoLast();
        else api.change((s) => afterUndo(s, was), R.wentBack(lookName(lookOf(data.builder.newThemes, was.arrangement.themeId, null))));
        landFocus();
      };

      return async () => {
        if (reach.live) {
          rt.retry();
          await Promise.race([settledSaves(), new Promise((done) => setTimeout(done, STORED_MS))]);
          // Meanwhile they have taken it back, picked another, or opened the view again, where a message would lie over its buttons.
          if (rt.state.get().arrangement.themeId !== look.id || rt.ui.get().sheet === "refresh") return;
        }
        unsay();
        // It is live once the server has it.
        let live = reach.live && !hasPending();
        let gone = false;
        const tell = () =>
          show(R.used({ live }), {
            autoHideDuration: UNDO_MS,
            onHide: () => (gone = true),
            endContent: (
              <Button size={size} variant="ghost" className="pe-refresh-undo" label={R.undo} onClick={undo}>
                <Undo2 aria-hidden size={16} strokeWidth={2.25} />
                {R.undo}
              </Button>
            ),
          });
        let dismiss = tell();
        const offs = [
          // Until the look goes. Its note goes with it when it is taken back, by this Undo, the bar's or "Go back to it"; it stays when they pick another by hand.
          rt.state.subscribe(() => {
            const now = rt.state.get().arrangement;
            if (now.themeId === look.id) return;
            if (now.refresh === note) unsay();
            else say(R.undone);
          }),
          // On a slow line the server has it later, and the words change where they are.
          rt.save.subscribe(() => {
            if (live || gone || !reach.live || hasPending()) return;
            live = true;
            dismiss = tell();
          }),
        ];
        last = () => {
          for (const off of offs) off();
          dismiss();
        };
      };
    },

    /** "Not now", and closing the view any way but Use. Somebody who was offered nothing is told nothing. */
    later(): void {
      if (!answered()) return;
      api.change((s) => afterLater(s, today()));
      say(R.saidLater(narrow));
    },

    /** "Go back to it", in the Look menu. */
    goBack(): void {
      const { refresh } = rt.state.get().arrangement;
      if (refresh?.said !== "used") return;
      unsay();
      api.previewLook(null);
      api.change(goBack, R.wentBack(lookName(lookOf(data.builder.newThemes, refresh.from, null))));
      say(R.undone);
    },

    /** It stays until they close it, or the view opens after all. */
    failed: () => say(R.notLoaded, { type: "error" }),
  };
}
