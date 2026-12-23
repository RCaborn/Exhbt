"use client";

import { Suspense, use, useEffect, useState, type ComponentProps, type ReactNode } from "react";
import { again } from "@/components/exhbt-editor/again";
import type { PortfolioTheme } from "@/lib/portfolio-themes";
import { JobLinkView, type JobPageProps } from "../JobLinkView";
import { PortfolioHome, type HomeProps } from "../PortfolioHome";

/*
 * ./pages.tsx for pages drawn in the browser (the editors, the step builder, Home's example): the same pages, with the
 * new themes' own code fetched only when one is drawn (decision 0047). Once it has come, a theme draws at once.
 */

type Themed = typeof import("./themed");
let themed: Themed | undefined;
let coming: Promise<Themed> | undefined;

/** Fetches what draws a new theme. For whoever is about to offer one, so that a press is answered at once. */
export function loadThemed(): Promise<Themed> {
  return (coming ??= again(() => import("./themed")).then(
    (m) => (themed = m),
    (e: unknown) => {
      coming = undefined; // the next one to need it asks again
      throw e;
    },
  ));
}
const useThemed = (): Themed => themed ?? use(loadThemed());

/** Whether a page that may draw a new theme can: at once when `needed` is false. A failed load throws to the page's own boundary. */
export function useThemedReady(needed: boolean): boolean {
  const [state, setState] = useState<{ ready: boolean; error?: unknown }>({ ready: !needed });
  useEffect(() => {
    if (needed) loadThemed().then(() => setState({ ready: true }), (error: unknown) => setState({ ready: false, error }));
  }, [needed]);
  if (state.error) throw state.error;
  return state.ready || !needed;
}

/** The theme's ground while its code comes. */
const Waiting = ({ children }: { children: ReactNode }) => <Suspense fallback={<div className="min-h-svh" />}>{children}</Suspense>;

type Props = HomeProps & { theme: PortfolioTheme };

function Home(props: Props) {
  const { ThemedHome } = useThemed();
  return <ThemedHome {...props} />;
}
export function HomePage(props: Props) {
  if (!props.theme.parts) return <PortfolioHome {...props} />;
  return (
    <Waiting>
      <Home {...props} />
    </Waiting>
  );
}

function Job(props: JobPageProps) {
  const { ThemedJob } = useThemed();
  return <ThemedJob {...props} />;
}
export function JobLinkPage(props: JobPageProps) {
  if (!props.data.theme.parts) return <JobLinkView {...props} />;
  return (
    <Waiting>
      <Job {...props} />
    </Waiting>
  );
}

/** A pick lifted to be moved. The page it is lifted from is drawn, so its code is here. */
export function LiftedPick(props: ComponentProps<Themed["LiftedPick"]>) {
  const { LiftedPick: Pick } = useThemed();
  return <Pick {...props} />;
}
