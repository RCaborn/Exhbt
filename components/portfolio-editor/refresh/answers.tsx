"use client";

import { Undo2 } from "lucide-react";
import { useToast, type ToastOptions } from "@astryxdesign/core/Toast";
import { Button } from "@/components/ui/Button";
import type { CustomiseState } from "@/lib/portfolio-customise";
import type { PortfolioTheme } from "@/lib/portfolio-themes";
import type { RefreshNote } from "@/lib/refresh-note";
import { afterUndo, afterUse, goBack, looksFor, offerNow, today, type Reach, type Update } from "@/lib/updates";
import { useBarSize, useNarrow, useSnug } from "../bar/hooks";
import { lookName, lookStep } from "../bar/LookMenu";
import { sendRefreshLater, writeRefreshTold } from "../bar/strip-cookie";
import { lookOf } from "../home-props";
import { hasPending, settledSaves } from "../pending";
import { usePortfolioData, useRuntime } from "../runtime";
import { wear } from "../tiles/first";
import { HEADING_ID } from "../ui/UndoButton";
import { hereOf } from "./here";
import { R } from "./words";

/*
 * What somebody can answer to a refresh, and what is said of it (decision 0055). Use and "Go back to it" are each one
 * change of the page through the editor's own `change`; what they make of it is lib/updates.ts's to say. "Not now" changes
 * nothing of the page, so it goes to the server by itself. What is said of the page is said once the server has answered.
 */

/** How long the message with Undo stays. Astryx stops the clock while it is pointed at or holds the focus. */
const UNDO_MS = 10_000;
/** How long the place of a message still takes a press once its Undo has: longer than a double press. */
const COVER_MS = 400;

/** What was said last: how to take it away, with what goes on watching the page for it. */
let last: (() => void) | null = null;
/** One message at a time: one that still waits for the server gives way to anything said since. */
let turn = 0;
/** Takes away what was said last, if it is still there. */
export const unsay = () => {
  turn++;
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

/** Lies where a message was for a moment, so the second press of a double one doesn't open the project under it. */
function cover(card: Element | null): void {
  if (!card) return;
  const { left, top, width, height } = card.getBoundingClientRect();
  const lid = document.body.appendChild(document.createElement("div"));
  lid.style.cssText = `position:fixed;left:${left}px;top:${top}px;width:${width}px;height:${height}px;z-index:2147483647;touch-action:manipulation`;
  // It takes the press and leaves the focus where it is.
  lid.addEventListener("mousedown", (e) => e.preventDefault());
  setTimeout(() => lid.remove(), COVER_MS);
}

export function useAnswers() {
  const rt = useRuntime();
  const { api } = rt;
  const data = usePortfolioData();
  const look = { narrow: useNarrow(), snug: useSnug() };
  const size = useBarSize();
  const toast = useToast();
  const { newThemes, locks } = data.builder;

  /** Shows a message, or changes the words of the one that is there. What it gives back takes it away. */
  const show = (body: string, more?: Omit<ToastOptions, "body" | "uniqueID">): (() => void) => {
    let card: HTMLElement | null = null;
    const here = (el: HTMLElement | null) => {
      if (!el) return;
      card = el.closest<HTMLElement>(".astryx-toast");
      // On a slow machine the last message can have only just left, and then this one is given its card, which was put out of sight.
      card?.style.removeProperty("visibility");
    };
    const dismiss = toast({ uniqueID: "pe-refresh", body: <span ref={here}>{body}</span>, ...more });
    return () => {
      // Out of sight at once: a leaving toast stays on the screen when a dialog opens meanwhile (phone/PhoneUndo.tsx).
      if (card) card.style.visibility = "hidden";
      dismiss();
    };
  };
  const say = (body: string, more?: Pick<ToastOptions, "type">) => {
    unsay();
    last = show(body, more);
  };

  /** Sends what is waiting. True once the server has answered, unless something else has been said by then, or the view is open, where a message would lie over its buttons. */
  const answeredBy = async (): Promise<boolean> => {
    const mine = turn;
    rt.retry();
    await settledSaves();
    return mine === turn && rt.ui.get().sheet !== "refresh";
  };
  /**
   * Says whether the server has it: `has` is asked of what it has now. It says the page hasn't changed only when the server
   * has said so. After a save whose answer was lost nobody knows, and it says that. The server can have it later, after
   * Retry or with the next change, and the words change where they are.
   */
  const tell = (has: (page: CustomiseState) => boolean, yes: string, more?: Pick<ToastOptions, "autoHideDuration" | "endContent">) => {
    unsay();
    const words = () => {
      const { state, kept, lost } = rt.stored.get();
      return lost ? R.notKnown(rt.save.get().stale) : !kept && has(state.arrangement) ? yes : R.notChanged;
    };
    let gone = false;
    let said = "";
    const put = () => show((said = words()), { ...more, onHide: () => (gone = true) });
    let dismiss = put();
    let off = () => {};
    if (said !== yes)
      off = rt.stored.subscribe(() => {
        const now = words();
        if (now === yes) off();
        if (!gone && now !== said) dismiss = put();
      });
    last = () => {
      off();
      dismiss();
    };
  };
  /** Says how going back went. `note` is the one that was on the page. */
  const sayBack = async (note: RefreshNote): Promise<void> => {
    if (await answeredBy()) tell((page) => page.refresh !== note, R.undone);
  };

  /** The offer this answers, if there is one: the one under the bar, or one that waits there behind the first steps. It goes for the rest of the visit. */
  const taken = (): Update | null => {
    const offer = offerNow(data.refresh, rt.state.get().arrangement, { answered: hereOf(rt).get().answered });
    if (offer) hereOf(rt).set((h) => ({ ...h, answered: true }));
    return offer;
  };
  /** This browser remembers that they have answered once the server has their page as they left it, and not while it keeps the look they had. Until then a reload can still leave the look out, and the offer is there again. */
  const rememberOnceStored = (offer: Update) => {
    const off = rt.stored.subscribe(() => {
      if (hasPending() || rt.stored.get().kept || rt.stored.get().lost) return;
      off();
      writeRefreshTold(offer.id, data.owner);
    });
  };

  return {
    /** Puts the look on their page. What it gives back says so, with Undo: call it once the view has closed. */
    putOn(look: PortfolioTheme, reach: Reach): () => Promise<void> {
      unsay();
      const was = rt.state.get();
      const step = lookStep(look);
      const offer = taken();
      if (offer) rememberOnceStored(offer);
      api.change((s) => afterUse(s, wear(s, look, data), today()), step);
      const note = rt.state.get().arrangement.refresh!;

      const undo = (button: HTMLElement) => {
        cover(button.closest(".astryx-toast"));
        // The button goes with its message, so the focus goes where the bar's own Undo leaves it.
        button.blur();
        // While the look is the last step, this is the bar's Undo. After others, it takes back the look alone.
        if (rt.undo.get().label === step) rt.undoLast();
        else api.change((s) => afterUndo(s, was), R.wentBack(lookName(lookOf(newThemes, was.arrangement.themeId, null))));
        landFocus();
      };

      return async () => {
        if (!(await answeredBy())) return;
        // Meanwhile they have taken it back, or picked another.
        if (rt.state.get().arrangement.themeId !== look.id) return;
        tell((page) => page.refresh === note && page.themeId === look.id, R.used(reach), {
          autoHideDuration: UNDO_MS,
          endContent: (
            <Button size={size} variant="ghost" className="pe-refresh-undo" label={R.undo} onClick={(e) => undo(e.currentTarget as HTMLElement)}>
              <Undo2 aria-hidden size={16} strokeWidth={2.25} />
              {R.undo}
            </Button>
          ),
        });
        // Until the look goes. Its note goes with it when it is taken back, by this Undo, the bar's or "Go back to it"; it stays when they pick another by hand.
        const off = rt.state.subscribe(() => {
          const now = rt.state.get().arrangement;
          if (now.themeId === look.id) return;
          unsay();
          if (now.refresh === note) return;
          // The message says it, so what the bar's Undo says of itself in this same moment (runtime-core.ts, undoLast) isn't read out as well.
          queueMicrotask(rt.said.subscribe(() => rt.said.get().text && rt.said.set((s) => ({ ...s, text: "" }))));
          void sayBack(note);
        });
        const away = last!;
        last = () => {
          off();
          away();
        };
      };
    },

    /** "Not now", and closing the view any way but Use. Somebody who was offered nothing is told nothing. */
    later(): void {
      const offer = taken();
      if (!offer) return;
      say(R.saidLater(looksFor(newThemes, locks).length, look.narrow ? "dots" : look.snug ? "palette" : "named"));
      const on = today();
      const was = rt.state.get().arrangement.refresh;
      // Words that are waiting go first: a save on its way was read before this answer, and would be written over it.
      const waiting = hasPending();
      if (waiting) rt.retry();
      void sendRefreshLater(offer.id, data.owner, on, waiting ? settledSaves() : Promise.resolve()).then((stored) => {
        // In the state too, so that Undo after a look they use later puts this back.
        if (stored && rt.state.get().arrangement.refresh === was) rt.adopt((s) => ({ ...s, arrangement: { ...s.arrangement, refresh: { on, said: "later" } } }));
      });
    },

    /** "Go back to it", in the Look menu. */
    goBack(): void {
      const { refresh } = rt.state.get().arrangement;
      if (refresh?.said !== "used") return;
      unsay();
      api.previewLook(null);
      api.change(goBack, R.wentBack(lookName(lookOf(newThemes, refresh.from, null))));
      void sayBack(refresh);
    },

    /** It stays until they close it, or the view opens after all. */
    failed: () => say(R.notLoaded, { type: "error" }),
  };
}
