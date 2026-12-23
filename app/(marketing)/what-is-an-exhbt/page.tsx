import type { Metadata } from "next";
import Link from "next/link";
import { Card } from "@astryxdesign/core/Card";
import { ExampleChoices, ExampleMark, ExampleParts, ExamplePicture, type ExamplePart } from "@/components/home/ExampleParts";
import { ProjectView } from "@/components/portfolio/ProjectView";
import { demoExhbts, demoNotes, demoOwner } from "@/lib/exhbt";
import { WHAT_AN_EXHBT_IS } from "@/lib/exhbt/what-it-is";
import { marketingMetadata } from "@/lib/seo";

export const metadata: Metadata = marketingMetadata("what-is-an-exhbt");

/** The parts of the example above, top to bottom. Pointing to one marks it on the example (decision 0036). */
const PARTS: ExamplePart[] = [
  {
    id: "person",
    name: "The person and the work",
    body: "Down the side: your photo, name and a line about you, then what the work is (a dissertation, a placement project) and where and when you did it.",
  },
  {
    id: "question",
    name: "The question",
    body: "The title is the question the work set out to answer. Under it, a line of context with the gap highlighted. This is where a reader decides whether the project is relevant to the job.",
  },
  {
    id: "how",
    name: "The flowchart",
    body: "The method as a row of boxes, in order, ending on the result. It shows how you work, which a CV rarely does.",
  },
  {
    id: "found",
    name: "What I found",
    body: "Short ruled points beside the key chart, with every value printed so nobody has to read it off an axis. Each point is something you could be asked about in an interview.",
  },
  {
    id: "work",
    off: true,
    name: "The work",
    body: "One button to the thing itself: the report, repository, dataset or recording. The page makes the claim; the work is what backs it.",
  },
  {
    id: "checks",
    name: "The checks",
    body: "Ticks that Exhbt adds, not you: that you confirmed the exhbt is accurate and your own, that the source is attached (when you attach it), and when Exhbt checked it.",
  },
];

const MAKE: { name: string; body: string }[] = [
  {
    name: "Upload",
    body: "Add what you already have from the project: the report, notes, a spreadsheet, slides. Your files are stored in your account, and your browser reads the text out of most of them. When you ask for a draft, that text goes to the AI, with small images of the pages and pictures that may hold a chart, diagram or photo. A scan with no text in it, or a picture file you add, goes only if you say so.",
  },
  {
    name: "Read the AI draft",
    body: "The AI writes a first version from your files, and it's told to use nothing else. If a number in the draft isn't in your material, it's flagged so you can fix or delete it.",
  },
  {
    name: "Edit",
    body: "Change any card, add or remove findings and graphs, drag sections into the order you want, and watch the preview as you go. The whole page stays short on purpose.",
  },
  {
    name: "Publish",
    body: "Confirm it's accurate and yours, and it goes onto your portfolio. Until you publish, nobody else can see it.",
  },
];

export default function WhatIsAnExhbt() {
  const example = demoExhbts[0]!;
  return (
    <>
      {/* The hero lies on the hero ground (decision 0034), read from the theme's token. */}
      <section className="bg-surface [background-image:var(--exhbt-finish-ground)]">
        <div className="mx-auto max-w-[72rem] px-4 pt-14 pb-16 sm:px-8 lg:pt-20 lg:pb-20">
          <h1 className="display display-hero max-w-[14ch]">
            What is an <span className="highlight">exhbt?</span>
          </h1>
          <p className="mt-6 max-w-[40rem] text-[1.15rem] text-graphite sm:text-[1.3rem]">
            {WHAT_AN_EXHBT_IS} You make a few of them, and together they&rsquo;re your portfolio.
          </p>
        </div>
      </section>

      <section aria-labelledby="layout" className="border-t border-line bg-mist">
        <div className="mx-auto max-w-[72rem] px-4 py-20 sm:px-8 lg:py-28">
          <h2 id="layout" className="display-2 max-w-[18ch]">The same parts, every time</h2>
          <p className="mt-4 max-w-[40rem] text-lg text-graphite">
            Every exhbt is built from the same kinds of parts, so an employer learns the page once and can then skim
            any of them. This one is an example. Alex McNeil is real, but the project and its numbers are made up, so the link
            to the work is left out.
          </p>
          <ExampleParts page="guide" parts={PARTS} className="mt-12 grid gap-12 lg:grid-cols-[minmax(0,34rem)_minmax(0,1fr)] lg:gap-20">
            <ExamplePicture className="relative min-w-0 rounded-[20px] border border-line bg-surface p-5 shadow-pack sm:p-6 lg:sticky lg:top-22" stackedBelow="lg">
              <ProjectView
                doc={example.doc}
                owner={{ name: demoOwner.name, photoUrl: null, bio: demoOwner.headline }}
                checkedOn={example.checkedOn}
                checksNote={demoNotes.ticks}
                sidebarLabels="plain"
                headingLevel="h2"
              />
              <ExampleMark />
            </ExamplePicture>
            {/* From lg the list sticks beside the picture, so the list and the part pointed to are on the screen together. */}
            <div className="min-w-0 max-w-xl lg:sticky lg:top-22 lg:self-start">
              {/* Beside the picture its rows are the choices; stacked, the list stays and the pills in a dock over the picture choose. */}
              <ol className="divide-y divide-line border-y border-line lg:hidden print:block" aria-label="The parts of an exhbt">
                {PARTS.map((p) => (
                  <li key={p.name} className="py-5">
                    <p className="text-[1.2rem] font-bold tracking-[-0.02em]">{p.name}</p>
                    <p className="mt-1.5 text-graphite">{p.body}</p>
                  </li>
                ))}
              </ol>
              <ExampleChoices className="hidden lg:block" />
            </div>
            {/* On its own row, so what sticks is only the choices, which fit between the bar and the foot of a short laptop. */}
            <p className="-mt-6 text-graphite">
              Employers have their own short guide:{" "}
              <Link href="/how-to-read-an-exhbt" className="link text-ink">how to read an exhbt</Link>.
            </p>
          </ExampleParts>
        </div>
      </section>

      <section aria-labelledby="proof" className="bg-surface">
        <div className="mx-auto grid max-w-[72rem] gap-10 px-4 py-20 sm:px-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-16 lg:py-28">
          <h2 id="proof" className="display-2 max-w-[14ch]">How it proves a skill</h2>
          <div className="max-w-[36rem] space-y-5 text-lg text-graphite">
            <p>
              A CV says you&rsquo;re good with data. An exhbt shows the question you asked, the steps you took, the
              figures you got and the file behind them, so the skill is something the reader watches happen, not a
              word they&rsquo;re asked to believe.
            </p>
            <p>
              The drafting tool is told to use only facts you gave it, and it flags any number it can&rsquo;t find
              in your files. You confirm the finished page is accurate and your own before it goes live, and Exhbt
              adds the seal to say those checks ran.
            </p>
            <p>
              There is no originality check yet, and no exhbt claims one. And the checks don&rsquo;t grade your
              work or confirm your results with anyone else; an exhbt is organised evidence to ask you about, not a
              reference.
            </p>
          </div>
        </div>
      </section>

      <section aria-labelledby="make" className="border-t border-line bg-mist">
        <div className="mx-auto max-w-[72rem] px-4 py-20 sm:px-8 lg:py-28">
          <h2 id="make" className="display-2 max-w-[18ch]">How you make one</h2>
          <ol className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {MAKE.map((s) => (
              <li key={s.name} className="flex">
                {/* A step is a card that lies in the page: an Astryx Card, with the satin finish (decision 0034). */}
                <Card className="grow">
                  <p className="text-[1.2rem] font-bold tracking-[-0.02em]">{s.name}</p>
                  <p className="mt-2 text-graphite">{s.body}</p>
                </Card>
              </li>
            ))}
          </ol>
          <p className="mt-10 max-w-[36rem] text-lg text-graphite">
            No project to hand? <Link href="/roadmap/new" className="link text-ink">Build your roadmap</Link>. It&rsquo;s free.
          </p>
        </div>
      </section>
    </>
  );
}
