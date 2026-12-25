"use client";

import { useEffect, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { again } from "@/components/exhbt-editor/again";
import { useAtom } from "@/components/exhbt-editor/atom";
import { usePortfolioData, usePortfolioUi, useRuntime } from "../runtime";
import { hereOf, TRYING } from "./here";
import { fetchOffer, Waiting } from "./offer-lazy";

/*
 * What every editor holds of "Refresh your page" (decision 0055): the places its parts are drawn in, and none of the parts.
 * They are fetched only while it is on for this person, so nobody else's editor is heavier for them. If they can't be
 * fetched, the editor is as it is with the switch off.
 */

const fetchParts = () => again(() => import("./parts"));
const none = () => () => null;
const OfferPart = dynamic(() => fetchParts().then((m) => m.Offer, none), { ssr: false, loading: () => <Waiting /> });
const LinesPart = dynamic(() => fetchParts().then((m) => m.RefreshLines, none), { ssr: false, loading: () => null });

/** The offer, under the bar (./Offer.tsx). */
export function Offer(): ReactNode {
  return usePortfolioData().refresh ? <OfferPart /> : null;
}

/** Its lines in the Look menu (./Lines.tsx). */
export function RefreshLines(): ReactNode {
  return usePortfolioData().refresh === undefined ? null : <LinesPart />;
}

/** The view a new look is tried on in, while it is open (./open.tsx). */
export function TryLooks(): ReactNode {
  const { refresh } = usePortfolioData();
  const open = usePortfolioUi((u) => u.sheet === "refresh");
  const view = useAtom(hereOf(useRuntime()), (h) => h.view);
  // Ahead of need: the offer takes the first steps' place in one go, and the lines are there when the menu first opens.
  useEffect(() => {
    if (refresh === undefined) return;
    void fetchParts().catch(() => {});
    if (refresh) void fetchOffer().catch(() => {});
  }, [refresh]);
  useEffect(() => {
    // Loaded afresh with the view open: its entry is still there, and the first press of Back would do nothing.
    const state = history.state as Record<string, unknown> | null;
    if (!state?.[TRYING]) return;
    history.replaceState({ ...state, [TRYING]: undefined }, "", location.href);
    history.back();
  }, []);
  return open ? view : null;
}
