"use client";

import type { JobPage } from "@/app/(app)/portfolio/load";
import { usePortfolioData, usePortfolioUi } from "../runtime";

/** Whether a job link is on: as the page's data has it, or turned on here since that was read (Copy link, JobCanvas.tsx). */
export function useJobLive(): (link: Pick<JobPage, "id" | "status">) => boolean {
  const on = usePortfolioUi((u) => u.on);
  const { loadedAt } = usePortfolioData();
  return (l) => l.status === "live" || (on[l.id] ?? "") > loadedAt;
}
