import type { Metadata } from "next";
import { SiteLink } from "@/components/site/SiteLink";

export const metadata: Metadata = { title: "Unsubscribed", robots: { index: false } };

export default async function Unsubscribed({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <div className="[background-image:var(--exhbt-finish-ground)]">
      {/* The whole page is its top, so it all lies on the hero ground (decision 0034), read from the theme's token. */}
      <div className="mx-auto max-w-xl px-4 pt-16 pb-24 sm:px-8 lg:pt-24">
        <h1>{error ? "That link didn't work" : "You're unsubscribed"}</h1>
        <p className="mt-4 text-lg text-graphite">
          {error
            ? "The unsubscribe link may be incomplete. Copy the full link from the email, or reply to it and we'll take you off the list."
            : "We won't send you news about Exhbt features. You'll still get emails you ask for, such as your roadmap or a link to set a password."}
        </p>
        <SiteLink href="/" className="link mt-6 inline-block">Back to Exhbt</SiteLink>
      </div>
    </div>
  );
}
