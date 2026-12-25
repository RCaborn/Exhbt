"use client";

import { useEffect, useRef, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { again } from "@/components/exhbt-editor/again";
import { useAtom } from "@/components/exhbt-editor/atom";
import { usePortfolioData, usePortfolioUi, useRuntime } from "../runtime";
import { hereOf, onTrying } from "./here";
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
  const { refresh } = usePortfolioData();
  // Not even the room it takes, while the notice about unsaved changes is in its place (Notices.tsx).
  const unsaved = useAtom(hereOf(useRuntime()), (h) => h.unsaved);
  return refresh && !unsaved ? <OfferPart /> : null;
}

/** Whether the Look menu has the refresh's lines, which show the new looks their plan has. */
export function useRefreshLines(): boolean {
  const missing = useAtom(hereOf(useRuntime()), (h) => h.missing);
  return usePortfolioData().refresh !== undefined && !missing;
}
/** They (./Lines.tsx). */
export function RefreshLines(): ReactNode {
  return useRefreshLines() ? <LinesPart /> : null;
}

/** The view a new look is tried on in, while it is open (./open.tsx). */
export function TryLooks(): ReactNode {
  const data = usePortfolioData();
  const { refresh } = data;
  const open = usePortfolioUi((u) => u.sheet === "refresh");
  const rt = useRuntime();
  const here = hereOf(rt);
  const view = useAtom(here, (h) => h.view);
  // Ahead of need: the offer takes the first steps' place in one go, and the lines are there when the menu first opens.
  useEffect(() => {
    if (refresh === undefined) return;
    fetchParts().catch(() => here.set((h) => ({ ...h, missing: true })));
    if (refresh) void fetchOffer().catch(() => {});
  }, [refresh, here]);
  // Loaded afresh with the view open: the browser is on its entry, and the first press of Back would do nothing.
  const stepped = useRef(false);
  useEffect(() => {
    if (stepped.current || !onTrying()) return;
    stepped.current = true;
    history.back();
  }, []);
  // Once it has closed, its entry is the browser's Forward: that opens it again, or steps back where it can't.
  useEffect(() => {
    const forward = () => {
      if (!onTrying() || rt.ui.get().sheet === "refresh") return;
      const opened = refresh === undefined ? Promise.resolve(false) : fetchParts().then((m) => m.reopen(rt, data));
      void opened.catch(() => false).then((yes) => yes || !onTrying() || history.back());
    };
    addEventListener("popstate", forward);
    return () => removeEventListener("popstate", forward);
  }, [rt, data, refresh]);
  return open ? view : null;
}
