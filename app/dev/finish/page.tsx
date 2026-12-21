import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Heading } from "@astryxdesign/core/Heading";
import { Link } from "@astryxdesign/core/Link";
import { Text } from "@astryxdesign/core/Text";
import { freeFinish, liveChecks, liveHeadline, type FinishWords } from "@/components/finish/words";
import { exhbtSummary } from "@/lib/exhbt/blocks";
import { headlineFor } from "@/lib/exhbt/headline";
import { portfolioHost } from "@/lib/hosts";
import { LONG_NAME, SAMPLE, devEnabled } from "./sample";
import { Stage } from "./Stage";

export const metadata: Metadata = { title: "The finish", robots: { index: false, follow: false } };
// The gate is read on each request, so one build serves the preview Worker (EXHBT_LAB=1) and the live one (never set).
export const dynamic = "force-dynamic";

/*
 * The finish (components/finish, decision 0033's fourth) in each of its states, on a made-up person's first exhbt (./sample.ts).
 * One state to a page (?state=), so each has its one green button. ?form=sheet or ?form=dialog forces the form
 * the finish takes; without it a window under 640px gets the bottom sheet.
 *
 * Not found in production unless the build has EXHBT_LAB=1 (it is never set on the live Worker).
 */
const STATES = [
  { id: "live", tab: "Published", note: "A publish on a plan with an address. The exhbt has a file behind it, so there are three ticks." },
  { id: "link", tab: "Published, off the portfolio", note: "The exhbt is hidden from the portfolio's home page and has no file: it is live at its link, with two ticks. The name is as long as an address can be." },
  { id: "free", tab: "On Free", note: "A Free account can't publish. The exhbt is saved as a draft only its owner can see, and the upgrade is offered once." },
] as const;
type StateId = (typeof STATES)[number]["id"];

function wordsFor(state: StateId): FinishWords {
  if (state === "free") return freeFinish({ portfolioHref: "/dev/finish?state=free" });
  const { owner, exhbt } = SAMPLE;
  const hidden = state === "link";
  const username = hidden ? LONG_NAME : owner.username;
  const host = portfolioHost(username);
  const headline = headlineFor(exhbt.doc);
  return {
    kind: "live",
    title: exhbt.doc.title,
    headline: liveHeadline(hidden),
    username,
    path: `/${exhbt.slug}`,
    url: `https://${host}/${exhbt.slug}`,
    viewHref: `/demo/${exhbt.slug}`,
    checks: liveChecks(owner.name.split(" ")[0]!, !hidden),
    preview: {
      src: `/dev/finish/preview.png${hidden ? "?name=long" : ""}`,
      alt: `The link's preview picture, on ink: ${owner.name}, "${exhbt.doc.title}"${headline ? `, ${headline.value}` : ""}, three of its skills and the link.`,
      // As the exhbt page's metadata gives them to LinkedIn and the rest.
      title: `${exhbt.doc.title} · ${owner.name}`,
      description: [exhbtSummary(exhbt.doc), exhbt.doc.context.trim()].filter(Boolean).join(" "),
      host,
    },
    next: { label: "Add your next exhbt", href: "/exhbts/new" },
    portfolio: { href: `https://${host}`, listed: !hidden },
  };
}

export default async function DevFinish({ searchParams }: { searchParams: Promise<{ state?: string; form?: string }> }) {
  if (!devEnabled()) notFound();
  const asked = await searchParams;
  const state = STATES.find((s) => s.id === asked.state) ?? STATES[0];
  const presentation = asked.form === "sheet" ? "bottom-sheet" : asked.form === "dialog" ? "dialog" : undefined;
  return (
    <main id="main" className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-10 sm:px-8">
      <Heading level={1}>The finish</Heading>
      <Text as="p" display="block" color="secondary" type="large">
        What a person sees when their exhbt goes out. Each state is on its own page.
      </Text>
      <nav aria-label="States">
        <ul className="flex flex-wrap gap-x-6 gap-y-2">
          {STATES.map((s) => (
            <li key={s.id}>
              {s.id === state.id ? (
                <Text weight="semibold" aria-current="page">
                  {s.tab}
                </Text>
              ) : (
                <Link href={`/dev/finish?state=${s.id}`}>{s.tab}</Link>
              )}
            </li>
          ))}
        </ul>
      </nav>
      <Text as="p" display="block">
        {state.note}
      </Text>
      <div>
        <Stage key={state.id} words={wordsFor(state.id)} presentation={presentation} />
      </div>
    </main>
  );
}
