import type { Metadata } from "next";
import { SiteLink } from "@/components/site/SiteLink";
import { SiteHeader } from "@/components/site/SiteHeader";

/** The tab's title says where you are (WCAG 2.4.2): with the root template, "Page not found · Exhbt", not the home page's. */
export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main id="main" data-missing="" className="mx-auto max-w-xl px-4 pt-20 sm:px-8">
        <h1 className="">Page not found</h1>
        <p className="mt-4 text-graphite">
          The link may be mistyped, or the page may have been removed. If someone sent you this link, ask them for a new one.
        </p>
        <SiteLink href="/" className="link mt-6 inline-block">Go to the home page</SiteLink>
      </main>
    </>
  );
}
