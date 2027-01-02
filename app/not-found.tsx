import type { Metadata } from "next";
import { SiteLink } from "@/components/site/SiteLink";
import { SiteHeader } from "@/components/site/SiteHeader";
import { NOT_FOUND, NOT_FOUND_WHY } from "@/lib/not-found-words";

/** The tab's title says where you are (WCAG 2.4.2): with the root template, "Page not found · Exhbt", not the home page's. */
export const metadata: Metadata = { title: NOT_FOUND };

export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main id="main" data-missing="" className="mx-auto max-w-xl px-4 pt-20 sm:px-8">
        <h1 className="">{NOT_FOUND}</h1>
        <p className="mt-4 text-graphite">{NOT_FOUND_WHY}</p>
        <SiteLink href="/" className="link mt-6 inline-block">Go to the home page</SiteLink>
      </main>
    </>
  );
}
