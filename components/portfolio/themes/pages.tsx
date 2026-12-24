import type { PortfolioTheme } from "@/lib/portfolio-themes";
import { JobLinkView, type JobPageProps } from "../JobLinkView";
import { PortfolioHome, type HomeProps } from "../PortfolioHome";
import { ThemedHome } from "./ThemedHome";
import { ThemedJob } from "./ThemedJob";

/*
 * A person's pages in whichever look they have (decision 0047), drawn on the server: a new theme lays its own page out,
 * and an earlier look's page is what it was. Code that runs in the browser takes the same from ./pages-lazy.tsx, so a
 * page on an earlier look never downloads the new themes (e2e/themes-weight.spec.ts).
 */

export function HomePage(props: HomeProps & { theme: PortfolioTheme }) {
  return props.theme.parts ? <ThemedHome {...props} /> : <PortfolioHome {...props} />;
}

export function JobLinkPage(props: JobPageProps) {
  return props.data.theme.parts ? <ThemedJob {...props} /> : <JobLinkView {...props} />;
}
