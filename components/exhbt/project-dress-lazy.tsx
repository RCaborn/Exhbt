"use client";

import { lazy, Suspense } from "react";
import type { ProjectDress } from "@/components/portfolio/page-ctx";
import type { ExhbtDoc } from "@/lib/exhbt/blocks";
import type { Chart as ChartData } from "@/lib/exhbt/charts";
import type { PortfolioTheme } from "@/lib/portfolio-themes";

/** One part of the dress, in a file the browser fetches only for a new theme. */
const Part = lazy(async () => {
  const { projectDress } = await import("./project-dress");
  return {
    default: function DressPart({ theme, data, doc }: { theme: PortfolioTheme; data?: ChartData; doc?: ExhbtDoc }) {
      const dress = projectDress(theme);
      return dress ? <>{data ? dress.chart(data) : doc ? dress.result(doc) : dress.sheet}</> : null;
    },
  };
});

const made = new WeakMap<PortfolioTheme, ProjectDress>();

/** `projectDress` for a page drawn in the browser (the editors): the same dress, and nothing more to load on an earlier look. */
export function projectDressLazy(theme: PortfolioTheme): ProjectDress | undefined {
  if (!theme.parts) return undefined;
  let dress = made.get(theme);
  if (!dress) {
    dress = {
      sheet: (
        <Suspense fallback={null}>
          <Part theme={theme} />
        </Suspense>
      ),
      chart: (data) => (
        <Suspense fallback={<div className="min-h-48" />}>
          <Part theme={theme} data={data} />
        </Suspense>
      ),
      result: (doc) => (
        <Suspense fallback={null}>
          <Part theme={theme} doc={doc} />
        </Suspense>
      ),
    };
    made.set(theme, dress);
  }
  return dress;
}
