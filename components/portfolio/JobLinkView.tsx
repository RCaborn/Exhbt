/* eslint-disable @next/next/no-img-element -- signed Storage URLs change hourly; next/image would cache the wrong one. */
import { Fragment } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { FootLinks } from "@/components/brand/FootLinks";
import { Logo } from "@/components/brand/Logo";
import type { JobEdit } from "@/components/portfolio/job-ctx";
import { FOOT_LINK, ProjectCard } from "@/components/portfolio/PortfolioHome";
import { lookAttrs, printStyle, themeStyle } from "@/components/portfolio/themeFonts";
import { CountedFoot } from "@/components/portfolio/opened/CountedFoot";
import { AUTO, PhraseSentence } from "@/components/portfolio/jobs/PhraseSentence";
import type { DrawTile } from "@/components/portfolio/tiles/tile-ctx";
import type { JobLinkItem, LoadedJobLink } from "@/lib/job-links";
import { initialsOf } from "@/lib/portfolio-profile";

/**
 * What the page is drawn from: everything `loadJobLink` gives that it reads, so the portfolio editor can draw
 * the same page in the browser from what it holds (a whole LoadedJobLink is one).
 */
export type JobPageData = Pick<LoadedJobLink, "displayName" | "photoUrl" | "base" | "theme" | "about" | "counted"> & {
  link: Pick<LoadedJobLink["link"], "company" | "roleTitle" | "intro">;
  items: Pick<JobLinkItem, "id" | "reason" | "project" | "size" | "shows" | "match" | "tile">[];
};

/** The intro's type: the page's paragraphs, and the editor's field in their place. */
const INTRO_TYPE = "max-w-[40rem] text-[1.125rem] leading-relaxed text-[color:var(--pf-soft)] @3xl:text-[1.25rem]";

export type JobPageProps = {
  data: JobPageData;
  /** The sign-off's link to our site (absolute on a person's own host). */
  startHref?: string;
  /** The page's public address, which "Report this page" puts in its email (FootLinks); none in the owner's preview or the editor. */
  pageUrl?: string | null;
  /** Inside the app's own page frame (the owner's preview), which already has the main landmark. */
  embedded?: boolean;
  /** The portfolio editor's slots. No public page passes it. */
  edit?: JobEdit;
  /** For a page of tiles drawn on the server (themes/pages.tsx): its graphs are then in the page as it arrives. */
  draw?: DrawTile;
};

/**
 * A per-job page (docs/phase-2.md section 8): the person, "For Lloyds Banking Group · Graduate Data
 * Analyst", their intro, and the exhbts they picked for the job in the order they chose, each under
 * the one-line reason the AI gave. It follows the portfolio's look (docs/design/portfolio-and-exhbt-layouts.pdf,
 * page 1; decision 0016): the cards are the portfolio home's own (`ProjectCard`) and every colour,
 * corner and face is a `--pf-*` or `--band-*` variable set by the person's look, so a look restyles
 * this page too. Each card opens the project with ?for=<slug>, so the project page can offer the way back.
 * Plain markup with no hooks: the public page and the owner's preview both render it on the server.
 *
 * `edit` is the portfolio editor's (decision 0031, "The adapter"; types in ./job-ctx.ts), which draws this
 * page where its owner edits it. No public page passes it, so they draw exactly what they drew before.
 * With it, each pick is the adapter's own <li> (the item that is dragged), the intro is always drawn with
 * its field in place, the owner's parts follow the last pick, and the way to the portfolio and the
 * sign-off are a picture of themselves.
 *
 * This is the page in an earlier look. A person's own look may be a new theme (decision 0047), so what draws it is
 * `JobLinkPage` (themes/pages.tsx on the server, themes/pages-lazy.tsx in the browser).
 */
export function JobLinkView({ data, startHref = "/start", pageUrl, embedded = false, edit }: JobPageProps) {
  const Main = embedded ? "div" : "main";
  const { link, displayName, photoUrl, items, base, theme, about } = data;
  // A link made with tiles on (decision 0049): an earlier look has no wall, so its cards say what in the advert each shows.
  const matches = about ? items.flatMap((it) => (it.match ? [{ id: it.id, ...it.match }] : [])) : [];
  const heading = [link.company, link.roleTitle].map((s) => s.trim()).filter(Boolean).join(" · "); // non-breaking space keeps the "·" on the company's line
  const intro = link.intro.split(/\n{2,}/).filter((p) => p.trim());
  const corners = theme.photo === "round" ? "rounded-full" : "rounded-[var(--pf-radius-lg)]";
  const paper = printStyle(theme);
  const face = "size-20 @3xl:size-28";

  return (
    <div data-job-page {...lookAttrs(theme)} style={themeStyle(theme)} className="@container min-h-svh bg-[var(--pf-ground)] text-[color:var(--pf-ink)]">
      {paper && <style>{paper}</style>}
      {matches.length > 0 && (
        <style href="exhbt-job-phrases" precedence="medium">
          {PHRASES}
        </style>
      )}
      <Main id={embedded ? undefined : "main"} className="mx-auto w-full max-w-[68rem] px-5 pt-8 pb-6 @3xl:px-10 @3xl:pt-12">
        <header className="grid items-center gap-x-8 gap-y-5 @3xl:grid-cols-[auto_minmax(0,1fr)]">
          {photoUrl ? (
            <img src={photoUrl} alt="" width={112} height={112} data-avatar="photo" className={`${face} ${corners} object-cover`} />
          ) : (
            <span
              aria-hidden
              data-avatar="initials"
              className={`${face} ${corners} inline-flex items-center justify-center bg-[var(--band-initials-bg)] font-[family-name:var(--font-display)] text-[1.75rem] font-semibold text-[color:var(--band-initials-text)] @3xl:text-[2.25rem]`}
            >
              {initialsOf(displayName) || "?"}
            </span>
          )}
          <div className="min-w-0">
            <p className="text-[1.0625rem] font-semibold text-[color:var(--pf-soft)]">{displayName}</p>
            <h1 className="mt-1 font-[family-name:var(--font-display)] text-[clamp(2rem,6.5cqw,3.75rem)] leading-[1.05] font-semibold tracking-[-0.035em] break-words text-[color:var(--pf-ink)]">
              For {heading}
            </h1>
            {matches.length > 0 && <PhraseSentence matches={matches} />}
            {edit ? (
              // The paragraphs are the field's, so each carries the gap `space-y-3` gives the page's (a margin above all but the first).
              <div data-intro className={`mt-5 ${INTRO_TYPE}`}>
                {edit.intro({ value: link.intro, label: "Your intro to the employer", placeholder: "A line or two to the employer, in your words", paraClass: "mt-3 first:mt-0" })}
              </div>
            ) : (
              intro.length > 0 && (
                <div data-intro className="mt-5 max-w-[40rem] space-y-3 text-[1.125rem] leading-relaxed text-[color:var(--pf-soft)] @3xl:text-[1.25rem]">
                  {intro.map((p, i) => (
                    <p key={i}>{p}</p>
                  ))}
                </div>
              )
            )}
            {matches.length > 0 && (
              <p data-auto className="mt-3 text-[0.9375rem] text-[color:var(--pf-soft)]">
                {AUTO}
              </p>
            )}
          </div>
        </header>

        <section aria-labelledby="job-picks-h" className="mt-12 @3xl:mt-16">
          <h2 id="job-picks-h" className="sr-only">
            Work picked for this role
          </h2>
          <ol className="grid gap-x-5 gap-y-8 @2xl:grid-cols-2">
            {edit
              ? items.map((it, i) => (
                  <Fragment key={it.id}>
                    {edit.pick(
                      { id: it.id, index: i, count: items.length, title: it.project.title, className: "flex flex-col gap-3" },
                      <>
                        {/* Inert while editing: a press on the card reaches the editor's frame, not the link. */}
                        <ProjectCard project={it.project} theme={theme} inert />
                        {about ? <Mentions match={it.match} /> : <Reason reason={it.reason} />}
                      </>,
                    )}
                  </Fragment>
                ))
              : items.map((it) => (
                  <li key={it.id} data-card={it.id} className="flex flex-col gap-3">
                    <ProjectCard project={it.project} theme={theme} />
                    {about && <Mentions match={it.match} />}
                    {!about && it.reason.trim() && (
                      <p data-reason className="px-1 text-[0.9375rem] leading-relaxed text-[color:var(--pf-soft)]">
                        <span className="font-semibold text-[color:var(--pf-ink)]">Why it fits</span> (written automatically by Exhbt):{" "}
                        {it.reason.trim()}
                      </p>
                    )}
                  </li>
                ))}
            {edit?.owner()}
          </ol>
        </section>

        <p className="mt-12" inert={edit ? true : undefined}>
          <Link
            href={base || "/"}
            className="inline-flex items-center gap-2 rounded-full bg-[var(--pf-button-bg)] px-5 py-3 text-[0.95rem] font-semibold text-[color:var(--pf-button-text)] hover:opacity-90"
          >
            See all of {displayName}&apos;s work <ArrowRight aria-hidden size={16} strokeWidth={2.25} />
          </Link>
        </p>
      </Main>

      <footer inert={edit ? true : undefined} className="mx-auto w-full max-w-[68rem] px-5 pt-6 pb-12 @3xl:px-10">
        <CountedFoot name={data.counted}>
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.8125rem] text-[color:var(--pf-faint)]">
            <span className="inline-flex items-center gap-1.5">
              Made with <Logo size="sm" className="text-[color:var(--pf-ink)]" />
            </span>
            <Link href={startHref} className={FOOT_LINK}>
              Build your own roadmap
            </Link>
            <FootLinks pageUrl={pageUrl} className={FOOT_LINK} />
          </p>
        </CountedFoot>
      </footer>
    </div>
  );
}

/** Under a card on a link made with tiles on: the advert's phrase it shows, in a tile's own words (LEAD, lib/tiles/fit.ts, too heavy to load for them), and the step that shows it. */
function Mentions({ match }: { match?: JobPageData["items"][number]["match"] }) {
  if (!match) return null;
  return (
    <p data-mention className="px-1 text-[0.9375rem] leading-relaxed text-[color:var(--pf-soft)]">
      Your advert mentions <mark>{match.asks}</mark>
      {match.by && <span className="block font-semibold text-[color:var(--pf-ink)]">{match.by}</span>}
    </p>
  );
}
const PHRASES = `
[data-job-page] mark{padding:.12em .4em .15em;border-radius:min(6px,var(--pf-radius));background:var(--pf-highlight);color:var(--pf-highlight-ink);font-weight:600;-webkit-box-decoration-break:clone;box-decoration-break:clone}
[data-job-page] .tj-want{margin-top:1rem;font:600 clamp(1.1875rem,2.6cqw,1.75rem)/1.6 var(--font-display);color:var(--pf-ink);text-wrap:balance}
[data-job-page] .tj-want a:hover mark{text-decoration:underline;text-underline-offset:3px}
[data-job-page] [data-lit]{border-radius:var(--pf-radius);outline:3px solid var(--pf-accent);outline-offset:4px}
`;

/** A pick's reason under its card, as the page draws it: only when it has one. */
function Reason({ reason }: { reason: string }) {
  if (!reason.trim()) return null;
  return (
    <p data-reason className="px-1 text-[0.9375rem] leading-relaxed text-[color:var(--pf-soft)]">
      <span className="font-semibold text-[color:var(--pf-ink)]">Why it fits</span> (written automatically by Exhbt):{" "}
      {reason.trim()}
    </p>
  );
}
