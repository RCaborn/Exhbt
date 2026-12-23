"use client";

import { useEffect, type ReactNode } from "react";
import { useToast } from "@astryxdesign/core/Toast";
import { writeNamesTold } from "./bar/strip-cookie";
import { usePortfolioData } from "./runtime";

/** Draws nothing: tells someone who knew the old names what they are now (lib/new-names.ts), over the page so nothing in it moves. */
export function NamesNote(): ReactNode {
  const { namesNote, owner } = usePortfolioData();
  const toast = useToast();
  useEffect(() => {
    if (!namesNote) return;
    toast({
      body: "Your whole page is now called your exhbt. What we called an exhbt is now a project. Your links still work.",
      // News, not an answer to a press: it stays until it is closed.
      isAutoHide: false,
      uniqueID: "new-names",
      onHide: () => writeNamesTold(owner),
    });
    // Once, as the editor opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}
