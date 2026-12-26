"use client";

import { useLayoutEffect } from "react";
import { usePathname } from "next/navigation";
import { countPage } from "./count";

/** The address counted last. A step of the start is a page in our counts and not in the address, so it is kept apart from that. */
let page = "";

/**
 * Counts a page view without a cookie (decisions 0021 and 0061). What is sent, and when nothing is, is in ./count.ts.
 * As a layout effect, so that a page is counted before anything on it, such as the start's first step.
 */
export function PageViewBeacon() {
  const pathname = usePathname();
  useLayoutEffect(() => {
    // Strict Mode runs effects twice in development; this keeps it to one view per page.
    if (pathname && pathname !== page) countPage((page = pathname));
  }, [pathname]);
  return null;
}
