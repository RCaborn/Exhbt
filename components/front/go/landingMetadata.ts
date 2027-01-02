import type { Metadata } from "next";
import type { GoPage } from "@/lib/landings";
import { marketingMetadata } from "@/lib/seo";

/** A landing page's own words for its tab and for the preview of its link in a chat. Out of search, as the ads page is. */
export const landingMetadata = (path: GoPage["path"], title: string, description: string): Metadata => ({
  ...marketingMetadata("home", { path, title: `${title} · Exhbt`, description }),
  robots: { index: false, follow: false },
});
