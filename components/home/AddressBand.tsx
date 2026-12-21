import Link from "next/link";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { MediaTheme } from "@astryxdesign/core/theme";
import { AddressLine } from "@/components/brand/AddressLine";
import { PLAN_NAMES } from "@/lib/entitlements";
import { portfolioHost } from "@/lib/hosts";

/** A link on ink: white, with an underline that turns mint under the pointer. */
const ON_INK_LINK = "font-semibold text-white underline decoration-graphite decoration-2 underline-offset-4 hover:decoration-mint";

/** Where the one link goes, in the order a student meets them. */
const PLACES = ["On your CV", "On LinkedIn, under Featured", "In your email signature"];

/**
 * "An address that's yours." (decision 0033, beat five): the page's one ink band, with the example
 * portfolio's address as its loudest line (AddressLine, the one component that draws an address) and the
 * three places the link goes. Astryx's MediaTheme says "this is a dark ground", so the theme turns
 * quiet text, links and the focus ring to their on-ink colours. Which plans have an address is read
 * from lib/entitlements.ts.
 */
export function AddressBand({ username }: { username: string }) {
  const host = portfolioHost(username);
  return (
    <section aria-labelledby="address" className="bg-ink text-white">
      <MediaTheme mode="dark">
        <div className="mx-auto max-w-[72rem] px-4 py-20 sm:px-8 lg:py-28">
          <Heading level={2} id="address" color="secondary">
            An address that&rsquo;s yours.
          </Heading>
          {/* The example address here and in the list is kept out of search snippets; the note under them is not (decision 0038). */}
          <div data-nosnippet="" className="mt-4">
            <AddressLine username={username} tone="on-ink" size={1} />
          </div>
          <div className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-16">
            <div>
              <Text as="p" display="block" type="large" color="inherit" className="max-w-[32rem]">
                One link for your CV, LinkedIn and email signature, and it opens on your work.
              </Text>
              <Text as="p" display="block" color="secondary" className="mt-4 max-w-[32rem]">
                Pick a name and your portfolio is at {portfolioHost("name")}. Your address comes with {PLAN_NAMES.premium} and{" "}
                {PLAN_NAMES.max}; on {PLAN_NAMES.free} you can try an exhbt and preview your portfolio first.{" "}
                <Link href="/pricing" className={ON_INK_LINK}>
                  Compare plans
                </Link>
              </Text>
            </div>
            <ul className="m-0 list-none self-start p-0">
              {PLACES.map((place) => (
                <li key={place} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-t border-graphite py-3.5 last:border-b">
                  <Text color="secondary">{place}</Text>
                  <span data-nosnippet="" className="font-mono text-[1.0625rem] font-medium text-white">{host}</span>
                </li>
              ))}
            </ul>
          </div>
          <Text as="p" display="block" color="secondary" className="mt-8">
            {host} is shown here as an example. Alex McNeil is real, but the projects and numbers are made up.{" "}
            <Link href="/demo" className={ON_INK_LINK}>
              Open the example portfolio
            </Link>
          </Text>
        </div>
      </MediaTheme>
    </section>
  );
}
