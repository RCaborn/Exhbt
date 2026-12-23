import Link from "next/link";
import { Card } from "@astryxdesign/core/Card";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { Faq, type Question } from "@/components/home/Faq";
import { AddressBand } from "@/components/home/AddressBand";
import { CvBeside } from "@/components/home/CvBeside";
import { ExampleChoices, ExampleMark, ExampleParts, ExamplePicture, type ExamplePart } from "@/components/home/ExampleParts";
import { HowItWorks } from "@/components/home/HowItWorks";
import { LookPreview } from "@/components/home/LookPreview";
import { Preview } from "@/components/home/Preview";
import { SkillsGapExample } from "@/components/home/SkillsGapExample";
import type { HomeProps } from "@/components/portfolio/PortfolioHome";
import { ProjectView } from "@/components/portfolio/ProjectView";
import { HomePage } from "@/components/portfolio/themes/pages";
import { FeatureList } from "@/components/site/FeatureList";
import { Button } from "@/components/ui/Button";
import { CV_PROJECT_LINE, demoExhbts, demoHomeProjects, demoNotes, demoOwner, demoPortfolio } from "@/lib/exhbt";
import { JOB_LINKS_LIVE, ORIGINALITY_CHECK_LIVE, PLAN_NAMES, PRICES, billingPeriod, priceEach } from "@/lib/entitlements";
import { portfolioHost, portfolioUrl } from "@/lib/hosts";
import { marketingFeatures } from "@/lib/marketing-features";
import { NEW_THEMES } from "@/lib/every-theme";
import { themesSwitch } from "@/lib/themes-switch-server";
import { PAYMENTS_NOT_OPEN } from "@/lib/payments";
import { marketingMetadata } from "@/lib/seo";
import type { PortfolioKind } from "@/lib/portfolio-kind";
import { portfolioKindForEveryone } from "@/lib/portfolio-kind-server";
import { isPhase2Enabled } from "@/lib/site";
import { startWaysIn } from "@/lib/start-everyone-server";
import { paymentsOpen } from "@/lib/stripe";

// Canonical, description and link preview (lib/seo.ts). The title leads with what Exhbt is.
export const metadata = marketingMetadata("home");

// Per request: the EXHBT_PHASE2 switch is read at runtime, so the plan cards change to the paid
// plans (or back to the waitlist) without a rebuild, and so is whether payments are open (lib/stripe.ts
// paymentsOpen). So is the portfolio switch, for the hero's button.
export const dynamic = "force-dynamic";

const ADDRESS = portfolioHost("name");

/**
 * The page's one action (decision 0033, question 5), by the portfolio switch (lib/portfolio-kind.ts). At
 * "steps" it is the step builder's button, to /exhbts/new. At "page", which live has run since 15 Dec 2026, it
 * starts the portfolio. The hero and the closing band both draw it. The header does not
 * (decision 0037).
 */
const START: Record<PortfolioKind, { label: string; href: string }> = {
  steps: { label: "Build your exhbt", href: "/exhbts/new" },
  page: { label: "Start your exhbt", href: "/portfolio" },
};

/** The same button while the start's ways in are open (lib/start-everyone-server.ts, decision 0045). */
const TO_START = { label: "Build your exhbt", href: "/build" };

/** Where each part of the example exhbt is, in the words beside it. Pointing to one marks it on the example (decision 0036). */
const PARTS: ExamplePart[] = [
  { id: "question", name: "The question", body: "The title is what the work set out to answer. The line under it highlights the gap it fills." },
  { id: "how", name: "How you did it", body: "Your steps as a flowchart, ending on the result." },
  { id: "found", name: "What you found", body: "A few short points beside the key graph, with every value printed." },
  { id: "file", name: "The file behind it", body: "The work itself, one click away, and ticks for the checks that ran." },
];

const WRAP = "mx-auto max-w-[72rem] px-4 sm:px-8";

/**
 * Home tells one story in seven beats (decision 0033): a website of your own, with a real portfolio in the
 * first screen; one project, one page; a CV line beside an exhbt's graph; how one is made; the address;
 * the free roadmap for someone with nothing to show yet; and the plans, the questions and the one action
 * again. Each proof is drawn by the product's own components with the example portfolio's data (lib/exhbt.ts):
 * its person is real, and its projects and numbers are made up, as the note beside each proof says.
 */
export default async function Home() {
  // The plans as the pricing page offers them (app/(marketing)/pricing/page.tsx). Phase 2 on and payments open: the paid
  // plans are sold for real. Phase 2 on and payments not open yet: each says so where its button was, and nothing goes to
  // Billing, where there would be nothing to buy. Phase 2 off (the site before launch): the waitlist.
  const phase2 = isPhase2Enabled();
  const sell = phase2 && (await paymentsOpen());
  const closed = phase2 && !sell;
  const start = (await startWaysIn()) ? TO_START : START[await portfolioKindForEveryone()];
  const [featured] = demoExhbts;

  const questions: Question[] = [
    {
      q: "Do I have to pay?",
      a: (
        <>
          Not to start. The roadmap is free, and on {PLAN_NAMES.free} you can add a project and preview your exhbt. You pay to
          publish at your address: {PLAN_NAMES.premium} is {priceEach("premium")} and {PLAN_NAMES.max} is {priceEach("max")}.
        </>
      ),
    },
    {
      q: "Is the address really mine?",
      a: (
        <>
          Yes: {ADDRESS}, with the name you choose. It&rsquo;s a name on exhbt.co.uk rather than a domain you buy, so
          there&rsquo;s nothing to set up. If you move down to {PLAN_NAMES.free}, the name stays yours and
          the page is hidden until you&rsquo;re back on {PLAN_NAMES.premium} or {PLAN_NAMES.max}.
        </>
      ),
    },
    {
      q: "Will the AI make things up?",
      a: (
        <>
          It&rsquo;s told to use only what you gave it, and any number it can&rsquo;t find in your files is flagged for you
          to fix. Nothing goes live until you&rsquo;ve confirmed it&rsquo;s accurate and your own.
        </>
      ),
    },
    {
      q: "Who can see my projects?",
      a: "Only you, until you publish one. A published project is on your public exhbt, and you can ask search engines to leave it out.",
    },
    {
      q: "What if I stop paying?",
      a: `Nothing is deleted. Your exhbt shows as many published projects as your new plan allows, in your order. On ${PLAN_NAMES.free} it isn't public, so your address stops opening until you're back on ${PLAN_NAMES.premium} or ${PLAN_NAMES.max}.${JOB_LINKS_LIVE ? ` Job links stop opening when you leave ${PLAN_NAMES.max}, and open again if you come back.` : ""}`,
    },
    {
      q: "Can I send a different link for each job?",
      a: JOB_LINKS_LIVE
        ? `Yes, on ${PLAN_NAMES.max}: paste a job description and we pick the projects that fit it best.`
        : `Not yet. It's coming soon on ${PLAN_NAMES.max}: you'll paste a job description and get a link with the projects that fit it best.`,
    },
    {
      q: "Does my university need to be involved?",
      a: (
        <>
          No. If your university has a licence, it gives you {PLAN_NAMES.max}.{" "}
          <Link href="/universities" className="link text-ink">
            For universities
          </Link>
        </>
      ),
    },
  ];

  const newThemes = (await themesSwitch()).on;
  // The top of the example's page and its best work: the whole page is a click away on /demo.
  const example: Pick<HomeProps, "person" | "projects" | "tiles" | "sections"> & { checksNote: string } = {
    person: demoPortfolio.person,
    projects: demoHomeProjects(),
    tiles: demoPortfolio.tiles,
    sections: ["featured"],
    checksNote: demoNotes.featuredTicks,
  };
  return (
    <>
      {/* 1. The promise, the one action, and a real portfolio page in the first screen, in a look you can change. */}
      <section aria-labelledby="hero" className="@container bg-surface">
        {/* The hero's ground (decision 0034), read from the theme's token: a little mint in white at the top, plain white
            by the button. It lies behind the words and the button; the picture of the portfolio stands on white, its lower
            part on a floor of mist (below). The section is a size container so the floor can span it without 100vw,
            which counts a scrollbar and would scroll the page sideways. */}
        <div className="[background-image:var(--exhbt-finish-ground)]">
          <div className={`${WRAP} pt-6 sm:pt-16 lg:pt-24 lg:[@media(height<52rem)]:pt-10`}>
            {/* From lg the title runs the width in two lines at the larger opening size, with the paragraph and the
                button in one row under it, so one line is plainly the loudest (decision 0033). Below lg nothing changes. */}
            <div className="grid gap-y-5 lg:gap-y-8">
              <h1 id="hero" className="display display-hero max-w-[8.8em] lg:max-w-none">
                <span className="block">A website of your own</span>
                <span className="mt-1 block sm:mt-3 lg:mt-0">built from your projects.</span>
              </h1>
              <div className="lg:flex lg:items-center lg:gap-10">
                <Text as="p" display="block" type="large" color="secondary" className="max-w-[30rem]">
                  For students and graduates. An exhbt is an online portfolio where employers read each project in a
                  minute and can check it.
                </Text>
                <form action={start.href} method="get" className="mt-6 lg:mt-0 lg:shrink-0">
                  <Button type="submit" size="xl" variant="primary" className="hero-cta">
                    {start.label}
                  </Button>
                </form>
              </div>
            </div>
          </div>
        </div>
        <div className={`${WRAP} pb-16 lg:pb-24`}>
          <div className="mt-4 sm:mt-6">
            <LookPreview
              {...example}
              offered={newThemes ? { themes: NEW_THEMES, page: <HomePage {...example} theme={NEW_THEMES[0]!} featuredId={null} /> } : undefined}
              labelNote={demoNotes.portfolioLabel}
              // The floor the frame and its shadow stand on: mist from 96px below the frame's top (64px on a phone) to the
              // hero's foot, edge to edge. It hangs from the frame's row, which moves when the looks wrap. Not printed,
              // since print keeps grounds (globals.css). The key is for React's check in development: an element this
              // server page hands to the client picture can arrive after it, and is then checked as a child of a list.
              floor={
                <div
                  key="floor"
                  aria-hidden="true"
                  data-hero-floor=""
                  className="absolute inset-x-[calc(50%_-_50cqw)] top-16 -bottom-16 bg-mist lg:top-24 lg:-bottom-24 print:hidden"
                />
              }
            >
              {/* On the floor, so graphite and ink only: slate falls under 4.5:1 on mist. */}
              <p className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-[0.95rem] text-graphite">
                <span>
                  Alex McNeil and the physics degree are real; everything else in the picture is made up.{" "}
                  <Link href="/demo" className="link font-semibold text-ink">
                    Open the example exhbt
                  </Link>
                </span>
                <Link href="#gaps-example" className="link text-ink">
                  Build your free roadmap first if you have nothing to show yet
                </Link>
              </p>
            </LookPreview>
          </div>
        </div>
      </section>

      {/* 2. One exhbt, drawn by the product's own page (ProjectView) with the example portfolio's first, and what each part is for. */}
      <section aria-labelledby="one-exhbt" className="border-t border-line bg-surface">
        <ExampleParts page="home" parts={PARTS} className={`${WRAP} grid gap-10 py-20 lg:py-28 xl:grid-cols-[minmax(0,18.5rem)_minmax(0,1fr)] xl:gap-12`}>
          <div className="xl:pt-8">
            <Heading level={2} type="display-2" id="one-exhbt">
              One project, one page.
            </Heading>
            {/* Beside the picture its rows are the choices; stacked, the list stays and the pills in a dock over the picture choose. */}
            <dl className="mt-8 grid gap-x-8 gap-y-5 sm:grid-cols-2 lg:grid-cols-4 xl:hidden print:grid">
              {PARTS.map((p) => (
                <div key={p.name} className="border-t border-line pt-3">
                  <dt className="font-semibold">{p.name}</dt>
                  <dd className="mt-1 text-[0.95rem] text-graphite">{p.body}</dd>
                </div>
              ))}
            </dl>
            <ExampleChoices className="mt-8 hidden xl:block" />
            <p className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-[0.95rem]">
              <Link href={`/demo/${featured!.slug}`} className="link font-semibold">
                Open this project
              </Link>
              <Link href="/what-is-an-exhbt#layout" className="link">
                How a project is put together
              </Link>
            </p>
            <p className="mt-3 text-sm text-slate">Alex McNeil is real, but this project and its numbers are made up, so the link to the work is left out.</p>
          </div>
          <ExamplePicture className="pattern-viewfinder min-w-0 rounded-[24px] p-3 sm:p-6 lg:p-8" stackedBelow="xl">
            <Preview
              url={portfolioUrl(demoOwner.username, featured!.slug)}
              label={`An example project by ${demoOwner.name}, as it looks on an exhbt: ${featured!.doc.title} ${demoNotes.exhbtLabel}`}
              // Below lg it's the page as a phone shows it, cropped to its first screen; from lg the whole page,
              // smaller, so it keeps its sidebar layout (48rem of its own width) beside the words at xl.
              crop="max-h-[50rem] lg:max-h-none"
              // --z is the zoom, so the outline round a chosen part keeps its size on the screen (example-parts.css).
              className="relative bg-surface p-4 sm:p-6 lg:p-8 lg:[zoom:0.8] lg:[--z:0.8] xl:[zoom:0.68] xl:[--z:0.68]"
              shadow="work"
            >
              <ProjectView
                doc={featured!.doc}
                owner={{ name: demoOwner.name, photoUrl: null, bio: demoOwner.headline, homeHref: "/demo" }}
                checkedOn={featured!.checkedOn}
                checksNote={demoNotes.ticks}
                sidebarLabels="plain"
                headingLevel="h2"
              />
              <ExampleMark />
            </Preview>
          </ExamplePicture>
        </ExampleParts>
      </section>

      {/* 3. The line a CV gives that project, beside its graph. */}
      <CvBeside owner={demoOwner} exhbt={featured!} project={CV_PROJECT_LINE} />

      {/* 4. How one is made: the four steps as an exhbt draws a method. */}
      <section aria-labelledby="how" className="border-t border-line bg-surface">
        <div className={`${WRAP} py-20 lg:py-28`}>
          <Heading level={2} type="display-2" id="how">
            Start with the file you already have.
          </Heading>
          {/* Sample values for the address and the file, so the sketch names no one: with the demo's, it would print the
              example person's address and file next to the step that ends "confirm it's accurate and your own", with no
              note. The question and the slug name no one. */}
          <HowItWorks username="name" fileName="Dissertation.pdf" question={featured!.doc.title} slug={featured!.slug} />
        </div>
      </section>

      {/* 5. The address: the one ink section. */}
      <AddressBand username={demoOwner.username} />

      {/* 6. The free roadmap, shown with the example portfolio's person against a made-up job, beside the job field. */}
      <SkillsGapExample />

      {/* 7. The plans (the same cards and buttons as /pricing), the questions, and the one action again. */}
      <section aria-labelledby="pricing" className="border-t border-line bg-mist">
        <div className={`${WRAP} py-20 lg:py-28`}>
          <Heading level={2} type="display-2" id="pricing">
            Free to start. Pay to put it online.
          </Heading>
          <Text as="p" display="block" type="large" color="secondary" className="mt-5 max-w-2xl">
            <Link href="/pricing" className="link text-ink">
              Compare plans
            </Link>
          </Text>
          <div className="mt-12 grid gap-4 lg:grid-cols-3 lg:items-start">
            <Plan name={PLAN_NAMES.free} price={PRICES.free} features={await marketingFeatures("free")} href="/roadmap/new" cta="Build your roadmap" />
            <Plan
              name={PLAN_NAMES.premium}
              price={PRICES.premium}
              per={billingPeriod("premium")}
              badge={sell || closed ? undefined : "Coming soon"}
              features={await marketingFeatures("premium")}
              href={sell ? "/account/billing" : "/pricing#premium"}
              cta={sell ? `Choose ${PLAN_NAMES.premium}` : "Join the waitlist"}
              closed={closed}
            />
            <Plan
              name={PLAN_NAMES.max}
              price={PRICES.max}
              per={billingPeriod("max")}
              badge={sell || closed ? undefined : "Coming soon"}
              features={await marketingFeatures("max")}
              href={sell ? "/account/billing" : "/pricing#max"}
              cta={sell ? `Choose ${PLAN_NAMES.max}` : "Join the waitlist"}
              closed={closed}
              featured
            />
          </div>
          {!ORIGINALITY_CHECK_LIVE && (
            <p className="mt-8 flex flex-wrap items-center gap-2 text-graphite">
              <span className="chip">Coming soon</span>
              An originality check when you publish. It isn&rsquo;t part of {PLAN_NAMES.premium} or {PLAN_NAMES.max} yet.
            </p>
          )}
          <p className="mt-4 text-graphite">
            Universities can give every student {PLAN_NAMES.max}.{" "}
            <Link href="/universities" className="link text-ink">
              For universities
            </Link>
          </p>
        </div>
      </section>

      {/* Questions, each one a disclosure. */}
      <section aria-labelledby="faq" className="bg-surface">
        <div className={`${WRAP} grid gap-10 py-20 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16 lg:py-28`}>
          <Heading level={2} type="display-2" id="faq">
            Questions
          </Heading>
          <Faq items={questions} />
        </div>
      </section>

      {/* Closing band: the one mint band on the page, and the hero's action again (ink, where mint would vanish). */}
      <section aria-labelledby="close" className="bg-mint">
        <div className={`${WRAP} flex flex-col items-start gap-8 py-20 lg:flex-row lg:items-center lg:justify-between lg:py-24`}>
          <Heading level={2} type="display-2" id="close" className="max-w-[10.2em]">
            A website of your own.
          </Heading>
          <Button href={start.href} size="xl" variant="ink">
            {start.label}
          </Button>
        </div>
      </section>
    </>
  );
}

/**
 * A plan, as a card that lies in the page: an Astryx Card at its resting elevation, so the theme's satin finish reaches
 * it (decision 0034). The chosen plan is marked by its ink edge, nothing else.
 */
function Plan({
  name,
  price,
  per,
  badge,
  features,
  href,
  cta,
  closed,
  featured,
}: {
  name: string;
  price?: string;
  /** Billing period shown after a paid price, e.g. "year". */
  per?: string;
  badge?: string;
  features: string[];
  href: string;
  cta: string;
  /** A paid plan while payments aren't open: the plain fact where its button would be, as on the pricing page. */
  closed?: boolean;
  featured?: boolean;
}) {
  return (
    <Card className={featured ? "flex flex-col border-2 border-ink" : "flex flex-col"}>
      <p className="flex flex-wrap items-center gap-2 text-[1.375rem] font-bold">
        {name} {badge && <span className="chip">{badge}</span>}
      </p>
      {price && (
        <p className="mt-2 text-[2.6rem] leading-none font-extrabold tracking-[-0.03em]">
          {price}
          {per && <span className="ml-1 text-base font-semibold tracking-normal text-graphite">a {per}</span>}
        </p>
      )}
      <FeatureList items={features} className="mt-5 text-[0.95rem]" />
      <div className="pt-6">
        {closed ? (
          <p className="font-semibold" data-payments-closed="">
            {PAYMENTS_NOT_OPEN}
          </p>
        ) : (
          <Button href={href} variant={featured ? "primary" : "secondary"}>
            {cta}
          </Button>
        )}
      </div>
    </Card>
  );
}
