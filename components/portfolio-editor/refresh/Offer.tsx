"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { useAtom } from "@/components/exhbt-editor/atom";
import { usePortfolioData, usePortfolioState, usePortfolioUi, useRuntime } from "../runtime";
import { landFocus, useAnswers } from "./answers";
import { hereOf } from "./here";
import { OfferDrawn, takePress } from "./offer-lazy";
import type { Does } from "./OfferView";
import { useShowLooks } from "./open";

/**
 * The offer of a refresh, under the bar, in the place of the first steps once they are done or put away (bar/FirstRun.tsx).
 * It gives way to anything else that is there: one thing at a time (`offerNow`, lib/updates.ts). The view it opens is drawn
 * over it, so the focus can come back to "Show me".
 */
export function Offer(): ReactNode {
  const data = usePortfolioData();
  const page = usePortfolioState((s) => s.arrangement);
  const { unsaved, answered } = useAtom(hereOf(useRuntime()));
  const trying = usePortfolioUi((u) => u.previewing !== null);
  const job = usePortfolioUi((u) => u.job !== null);
  const { show, opening } = useShowLooks();
  const answers = useAnswers();
  const later = () => {
    answers.later();
    landFocus();
  };
  // Pressed while the card was still a picture (./offer-lazy.tsx): its button waits from the first, and does it once the editor has settled round it.
  const [early, setEarly] = useState<{ does: Does; button: HTMLElement } | null>(null);
  const here = useCallback((buttons: HTMLElement | null) => {
    const does = buttons && takePress();
    if (does) setEarly({ does, button: buttons.querySelector("button")! });
  }, []);
  useEffect(() => {
    if (!early) return;
    setEarly(null);
    if (early.does === "show") show(early.button);
    else later();
    // Once for each press.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [early]);
  return data.refresh && <OfferDrawn data={data} page={page} around={{ unsaved, trying, job, answered }} on={{ show: (e) => show(e.currentTarget as HTMLElement), later, opening: opening || early?.does === "show" }} here={here} />;
}
