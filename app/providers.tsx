"use client";

import { Theme } from "@astryxdesign/core/theme";
import { LinkProvider } from "@astryxdesign/core/Link";
import { SiteLink } from "@/components/site/SiteLink";
import { exhbtTheme } from "@/themes/exhbt/exhbt";

/**
 * Astryx (the design system behind the buttons) needs its theme and to know that links
 * are Next.js links (SiteLink, which goes straight to our other host when a page lives there).
 * The site is light only. Theme source: themes/exhbt/exhbtTheme.ts.
 */
export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <Theme theme={exhbtTheme} mode="light">
      <LinkProvider component={SiteLink}>{children}</LinkProvider>
    </Theme>
  );
}
