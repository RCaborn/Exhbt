import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BuildButton } from "@/components/front/Action";
import { Address, AlexCard, ExampleLine } from "@/components/front/Alex";
import { Bars } from "@/components/front/Bars";
import { ExampleGraph } from "@/components/front/ExampleGraph";
import { Questions } from "@/components/front/Questions";
import { Row, Rows } from "@/components/front/Rows";
import { StoryPlace } from "@/components/front/StoryPlace";
import { EXAMPLES, foundTitle, type GraphKey } from "@/lib/front/example-graphs";
import { themeById } from "@/lib/every-theme";
import "@/components/front/front.css";

export const metadata: Metadata = { title: "The new pages’ parts", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const GRAPHS: GraphKey[] = [...EXAMPLES, "essay"];

/** Every shared part of the new public pages (decision 0051) on one page, for looking at. Not found in production. */
export default function FrontParts() {
  if (process.env.NODE_ENV === "production") notFound();
  const night = themeById("night");
  return (
    <div className="front">
      <main id="main" tabIndex={-1} className="front-main front-wrap front-page">
        <h1 className="front-h2 my-10">The new pages’ parts</h1>
        <div className="flex flex-wrap gap-4" data-part="action">
          <BuildButton />
          <BuildButton size="xl" />
          <BuildButton variant="secondary" />
        </div>
        <div className="my-10 grid gap-6" data-part="alex">
          <Address />
          <Address on="white" />
          <AlexCard as="h2" />
          <ExampleLine />
        </div>
        {GRAPHS.map((g) => (
          <section key={g} data-part={`graph-${g}`} className="mt-10">
            <h2 className="front-tile-title mb-4">{g === "essay" ? "An essay’s dates" : foundTitle(g)}</h2>
            <ExampleGraph of={g} widths={[320, 480, 700, 1000]} />
            <div className="mt-6 grid sm:grid-cols-3 items-end gap-6">
              <ExampleGraph of={g} widths={[320]} height={[200]} plain silent />
              <ExampleGraph of={g} widths={[320]} />
              {g !== "essay" && <Bars of={g} />}
            </div>
          </section>
        ))}
        {EXAMPLES.map((e) => (
          <section key={e} data-part={`story-${e}`} className="mt-16 max-w-2xl">
            <StoryPlace project={e} question heading="h2" />
          </section>
        ))}
        <section className="mt-16" data-part="questions">
          <Questions
            items={[
              { q: "Do I have to pay?", a: "Not to start." },
              { q: "Is the address really mine?", a: "Yes, with the name you choose." },
            ]}
          />
        </section>
        <Rows>
          <Row href="/pricing">Pricing</Row>
          <Row href="/how-to-read-an-exhbt">Employers read it free, with no account.</Row>
        </Rows>
        <div data-part="look" className="mt-10 p-6" style={{ background: night?.palette.figure }}>
          {night && <ExampleGraph of="power-demand" widths={[320, 700]} theme={night} />}
        </div>
      </main>
    </div>
  );
}
