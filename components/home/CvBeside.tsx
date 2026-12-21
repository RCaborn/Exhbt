import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import Link from "next/link";
import { CHECKS_GUIDE } from "@/components/brand/Seal";
import { Figure } from "@/components/portfolio/exhbt-parts";
import type { DemoExhbt, PortfolioOwner } from "@/lib/exhbt";
import { portfolioUrl } from "@/lib/hosts";
import { Preview } from "./Preview";

/**
 * "A CV says it. An exhbt shows it." (decision 0033, beat three): the line a CV would give a project,
 * beside that project's graph as its exhbt draws it (the page's own Figure, with the exhbt's data).
 * The CV is a plain sheet, flat, because it isn't the work; the graph is in the browser frame, the one
 * thing raised. Everything on the sheet comes from the example portfolio (lib/exhbt.ts): its person is real, and the
 * project, skills and numbers are made up, as the note under the band says.
 */
export function CvBeside({ owner, exhbt, project }: { owner: PortfolioOwner; exhbt: DemoExhbt; project: string }) {
  const { doc, slug } = exhbt;
  const graph = doc.sections.find((s) => s.kind === "graph");
  const first = owner.name.split(" ")[0];
  return (
    <section aria-labelledby="cv" className="border-t border-line bg-mist">
      <div className="mx-auto max-w-[72rem] px-4 py-20 sm:px-8 lg:py-28">
        <Heading level={2} type="display-2" id="cv">
          A CV says it. An exhbt shows it.
        </Heading>
        <Text as="p" display="block" type="large" color="secondary" className="mt-5 max-w-[42rem]">
          A line on a CV or LinkedIn names the skill. An exhbt is the one-minute version of the work behind it, with
          the file a click away.
        </Text>
        {/* The CV sheet and the graph are kept out of search snippets; the note under them is not (decision 0038). */}
        <div data-nosnippet="" className="mt-12 grid gap-10 lg:grid-cols-2 lg:gap-12">
          <figure className="m-0 flex min-w-0 flex-col">
            <figcaption className="mb-3">
              <Text type="label" color="secondary">
                On {first}&rsquo;s CV
              </Text>
            </figcaption>
            <div className="flex-1 rounded-[var(--radius)] border border-line bg-surface p-6 text-[0.95rem] text-graphite sm:p-8">
              <p className="text-[1.25rem] font-semibold text-ink">{owner.name}</p>
              <p className="mt-5 text-[0.8125rem] font-semibold text-slate">Education</p>
              <p className="mt-1">{owner.course}</p>
              <p className="mt-5 text-[0.8125rem] font-semibold text-slate">Projects</p>
              <p className="mt-1 text-[1.0625rem] font-medium text-ink">{project}</p>
              <p className="mt-5 text-[0.8125rem] font-semibold text-slate">Skills</p>
              <p className="mt-1">{doc.skills.join(", ")}</p>
            </div>
          </figure>
          <div className="min-w-0">
            <p className="mb-3">
              <Text type="label" color="secondary">
                On {first}&rsquo;s exhbt
              </Text>
            </p>
            <Preview
              url={portfolioUrl(owner.username, slug)}
              label={`The graph on ${first}'s exhbt for the same project. ${doc.summary ?? ""} Alex is real, but the project and its numbers are made up.`}
              shadow="work"
            >
              <div className="xp p-5 sm:p-8">
                <p className="xp-display text-[1.375rem] leading-tight text-balance">{doc.title}</p>
                {doc.summary && <p className="xp-muted mt-2 mb-5 text-[0.95rem]">{doc.summary}</p>}
                {graph && <Figure s={graph} imageUrls={{}} />}
              </div>
            </Preview>
          </div>
        </div>
        <Text as="p" display="block" color="secondary" className="mt-6">
          Alex McNeil and the physics degree are real; the project, skills and numbers are made up.{" "}
          <Link href={CHECKS_GUIDE} className="link text-ink">
            How employers read an exhbt
          </Link>
        </Text>
      </div>
    </section>
  );
}
