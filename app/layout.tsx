import type { Metadata } from "next";
// globals.css first: it declares the cascade-layer order that Astryx and Tailwind share.
import "./globals.css";
// Before the typefaces themselves: what stands in for them until they arrive.
import "./typeface-stand-ins.css";
import "@fontsource-variable/bricolage-grotesque/opsz.css";
import "@fontsource/inter/latin-400.css";
import "@fontsource/inter/latin-500.css";
import "@fontsource/inter/latin-600.css";
import { Providers } from "./providers";
import { ButtonLight } from "@/components/site/ButtonLight";
import { Nudge } from "@/components/site/Nudge";
import { PageViewBeacon } from "@/components/site/PageViewBeacon";
import { HOME_TITLE } from "@/lib/seo";
import { isPrivatePreview } from "@/lib/site";

export const metadata: Metadata = {
  title: { default: HOME_TITLE, template: "%s · Exhbt" },
  description:
    "A free skills-gap roadmap for graduates, then your own online portfolio at name.exhbt.co.uk, built from short, checked write-ups of your projects.",
  // Private preview: keep every page out of search results (see lib/site.ts).
  ...(isPrivatePreview ? { robots: { index: false, follow: false } } : {}),
};

/**
 * Every page is drawn as it is asked for, and none is made by the build and kept by Next. The live site has nowhere to keep one, so
 * Next made such a page again for every visitor, and each time some 0.1 to 0.2 MB stayed in the Worker's memory for good: a fault
 * in Next (opennextjs/opennextjs-cloudflare issue 1455). That goes for "not found" too. lib/edge-copies.ts keeps finished copies
 * of the public pages instead (decision 0064).
 */
export const dynamic = "force-dynamic";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-GB">
      <body>
        <Providers>
          <a
            href="#main"
            className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:bg-surface focus:px-4 focus:py-2"
          >
            Skip to content
          </a>
          {isPrivatePreview && (
            <p role="note" className="bg-ink px-4 py-1.5 text-center text-[0.8rem] font-medium text-white print:hidden">
              Private preview. Exhbt isn&rsquo;t public yet, so please don&rsquo;t share this link widely.
            </p>
          )}
          {children}
          <ButtonLight />
          <Nudge />
          <PageViewBeacon />
        </Providers>
      </body>
    </html>
  );
}
