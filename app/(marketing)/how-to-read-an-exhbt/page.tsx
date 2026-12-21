import type { Metadata } from "next";
import { ProjectView } from "@/components/portfolio/ProjectView";
import { demoExhbts, demoNotes, demoOwner } from "@/lib/exhbt";
import { LIMITS } from "@/lib/exhbt/blocks";
import { JOB_LINKS_LIVE } from "@/lib/entitlements";
import { marketingMetadata } from "@/lib/seo";

export const metadata: Metadata = marketingMetadata("how-to-read-an-exhbt");

/** The example: the demo's first exhbt, drawn by the real exhbt page, as /what-is-an-exhbt draws it. */
const example = demoExhbts[0]!;

/**
 * What each part of the page tells an employer (audit H2, Y3, H16). `checks` is where every "Checked by exhbt"
 * link lands (CHECKS_GUIDE in components/brand/Seal.tsx).
 */
const FIELDS: { id?: string; name: string; body: string }[] = [
  {
    name: "The person and the facts",
    body: "Who made it, with a way to the rest of their work, then what the project was, where and when, and their role if they give one.",
  },
  {
    name: "The title",
    body: "The question the project answers, or the name of the work. The headings under it depend on the kind of project: a case study has What I found, a piece of research has Results.",
  },
  {
    name: "The context line",
    body: "Why the project was needed: the question behind it, the brief the author was given, or what wasn’t known. The highlighted words mark the gap or the ask.",
  },
  {
    name: "The flowchart",
    body: "The steps the author took, in order. The last step, drawn solid, is where the result came from. Useful for judging whether the way they work fits the job.",
  },
  {
    name: "What I found, and the graph",
    body: "The findings, in a few points. When the project has numbers, the main one is drawn as a chart with every value printed, so you never have to read it off an axis. If the author started from our AI draft, any number the AI couldn’t find in their files was flagged for them. The author confirms the numbers are true before publishing; Exhbt does not verify them.",
  },
  {
    name: "Skills used",
    body: "The skills the author used on the project, as they list them.",
  },
  {
    name: "The work",
    body: "A button to the thing itself, such as a report, repository, dataset or recording, when the author attached one. Open it if a claim matters to your decision.",
  },
  {
    id: "checks",
    name: "Can you trust it?",
    body: "Exhbt draws these ticks; the author can’t type them. “Confirmed by” and their first name: before publishing, they ticked “This is my work, and the numbers are true”. “Source attached”: shown only when they added a file or a link to the work; Exhbt doesn’t check what it contains. “Checked by exhbt” and a date: the day it was last published. That day it passed our publishing checks: it keeps to the length limits, no number is left flagged, and the author confirmed it.",
  },
  {
    name: "What I’d do next",
    body: "What the author would change or do next (in a piece of research, the limitations too). It tells you how they think about their own work, which a CV rarely does.",
  },
];

export default function HowToRead() {
  return (
    <>
      {/* The page's top lies on the hero ground (decision 0034), read from the theme's token. */}
      <div className="[background-image:var(--exhbt-finish-ground)]">
        <div className="mx-auto max-w-[76rem] px-4 pt-14 sm:px-8 lg:pt-20">
          <div className="max-w-2xl">
            <h1 className="display">How to read an exhbt</h1>
            <p className="mt-4 text-lg text-graphite">
              For hiring managers and careers staff. An exhbt is one project from a graduate&rsquo;s portfolio.
              Exhbts come in a few layouts built from the same kinds of parts, and each is short ({LIMITS.totalWords} words
              at most),
              so once you know the parts you can read any of them quickly. Free, and you never need an account.
            </p>
            <p className="mt-3 text-graphite">
              The example below shows what an exhbt looks like. Alex McNeil is real, but the project, its numbers and its
              checks are made up, so there&rsquo;s no file to open.
            </p>
          </div>
        </div>
      </div>
      <Guide />
    </>
  );
}

/** The page under its top: the example exhbt beside what each part tells you. */
function Guide() {
  return (
    <div className="mx-auto max-w-[76rem] px-4 pb-24 sm:px-8">
      <div className="mt-14 grid gap-14 lg:grid-cols-[minmax(0,34rem)_minmax(0,1fr)] lg:gap-20">
        {/* The example is kept out of search snippets; the note above it is not (decision 0038). */}
        <div data-nosnippet="" className="min-w-0 rounded-[20px] border border-line bg-surface p-5 sm:p-6 lg:sticky lg:top-8 lg:self-start">
          <ProjectView
            doc={example.doc}
            owner={{ name: demoOwner.name, photoUrl: null, bio: demoOwner.headline }}
            checkedOn={example.checkedOn}
            checksNote={demoNotes.ticks}
            sidebarLabels="plain"
            headingLevel="h2"
          />
        </div>
        <div className="min-w-0 max-w-xl">
          <dl className="divide-y divide-line border-y border-line">
            {FIELDS.map((f) => (
              <div key={f.name} id={f.id} className="scroll-mt-8 py-6">
                <dt className="text-[1.3rem] font-bold tracking-[-0.02em]">{f.name}</dt>
                <dd className="mt-2">{f.body}</dd>
              </div>
            ))}
          </dl>

          <section aria-labelledby="not" className="mt-12">
            <h2 id="not">What an exhbt does not tell you</h2>
            <p className="mt-3">
              The checks confirm that the author stands behind it and, where Source attached shows, that they attached
              the work. They do not grade the work or verify results with a third party such as a supervisor. Treat an
              exhbt as well-organised evidence to look at and ask about, not as a reference.
            </p>
            <p className="mt-3">Exhbt does not check who the author is. The name is the one they gave us.</p>
            <p className="mt-3">
              The words may have started as a draft our AI wrote from the author&rsquo;s files; the author can change
              every word, and confirms it before it goes live.
              {JOB_LINKS_LIVE &&
                " On a job link, the line under each exhbt saying why it fits is written by Exhbt, usually by our AI, not by the candidate. They can take an exhbt off the link but can’t reword that line."}
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
