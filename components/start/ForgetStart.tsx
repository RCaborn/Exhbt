"use client";

import { useEffect } from "react";
import { forgetStaleStart } from "@/lib/start/keep";

/**
 * Takes the start's answers out of this browser once their 7 days have passed, whichever page of the app is opened first
 * (decision 0045). app/(app)/layout.tsx draws it while the start is open. It draws nothing and looks once, after the page
 * has painted.
 */
export function ForgetStart() {
  useEffect(() => {
    const t = setTimeout(forgetStaleStart, 1_000);
    return () => clearTimeout(t);
  }, []);
  return null;
}
