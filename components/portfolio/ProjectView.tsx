import Link from "next/link";
import { Check } from "lucide-react";
import { CHECKS_GUIDE } from "@/components/brand/Seal";
import { RichText } from "@/components/exhbt/RichText";
import { Story } from "@/components/exhbt/Story";
import { STORY_PAGE_CSS } from "@/components/exhbt/story-css";
import { storyVars } from "@/components/exhbt/story-look";
import { Avatar } from "@/components/portfolio/Avatar";
import { FlowPart, firstSentence, SectionBlock, type ImageUrls, type Sub } from "@/components/portfolio/exhbt-parts";
import { LayoutMain } from "@/components/portfolio/LayoutMain";
import type { EditAdapter, PageCtx, ProjectDress } from "@/components/portfolio/page-ctx";
import { PrintButton } from "@/components/portfolio/PrintButton";
import { Button } from "@/components/ui/Button";
import { filledFlow, liveDoc, tellsStory, type ExhbtDoc } from "@/lib/exhbt/blocks";
import { FORMAT_COPY, FORMAT_RULES, formatOf } from "@/lib/exhbt/formats";
import { tiedRuns } from "@/lib/exhbt/tied";
import { numbersInDoc } from "@/lib/exhbt/verify";
import { DEFAULT_THEME } from "@/lib/portfolio-themes";

/** The editor's arrange preview imports this from here. */
export { SectionBlock };

export type Owner = {
  name: string;
  photoUrl: string | null;
  /** The portfolio look's photo shape; round when left out. */
  shape?: "round" | "square";
  /** The short line under the name in the sidebar (the profile's headline). */
  bio?: string | null;
  /** Where "All of <name>'s work" goes: the portfolio's home. No button without it. */
  homeHref?: string;
};

/**
 * One exhbt, in the layout Rory drew on 16 Nov 2026 (docs/design/portfolio-and-exhbt-layouts.pdf,
 * page 2; decision 0022, which keeps 0007's fixed core and 0015's sections).
 *
 * A sidebar: the person (photo, name, short bio, a way to all their work), then what it is, where
 * and when, the checks as ticks, the work as the one big button, and Save as PDF. The main column:
 * skill pills top right, the title (the question, large), the context line with its gap
 * highlighted, the flowchart, then the sections in the person's order. "What I found" sits beside
 * a graph or image that is its neighbour; everything else takes the full width. No catalogue
 * number and no headline figure.
 *
 * It lays out by the room it's given (container queries), not the screen, so the editor's
 * half-width preview stacks the sidebar above the main column just as a phone does. Colours,
 * radii and the highlight come from the --xp-* variables in globals.css, so a portfolio look can
 * restyle the page without touching this file. Prints as one A4 page (the print: classes and the
 * @media print block in globals.css).
 *
 * The main column below the context line is LayoutMain, the one renderer for every layout
 * (decision 0027). With `edit` (decision 0026, only the edit-on-page editor passes it) the same page
 * is drawn with the editor's slots: every text is a field, the empty parts are drawn so their
 * placeholders show, the skills and the work are the editor's, and nothing navigates.
 */
export function ProjectView({
  doc: given,
  owner,
  imageUrls = {},
  evidenceUrl,
  checkedOn,
  headingLevel = "h1",
  confirmed = true,
  checksHref = CHECKS_GUIDE,
  checksNote,
  sidebarLabels = "named",
  team,
  saveAsPdf = false,
  sectionsSlot,
  back,
  edit,
  dress,
}: {
  doc: ExhbtDoc;
  owner: Owner;
  /** Teammates under the author (TeamByline, decision 0013). A byline, not part of the doc or its word count. */
  team?: React.ReactNode;
  /** fileId → signed URL. Images without one are left out. */
  imageUrls?: ImageUrls;
  /** Signed URL for a file, or the link itself. */
  evidenceUrl?: string | null;
  /** When it was published (and so checked). Without it the "checked" tick is hollow: the checks haven't run. */
  checkedOn?: string;
  headingLevel?: "h1" | "h2";
  /** The author's "this is my own work" tick. Published exhbts are always confirmed. */
  confirmed?: boolean;
  /** Where "Checked by exhbt" explains the checks. On a portfolio host, the marketing site's full address. */
  checksHref?: string;
  /**
   * A note in "Can you trust it?", just above the ticks: only the site's own example passes it, to say its project,
   * numbers and ticks are made up. Above them, because a crop cuts from the foot, so no crop shows a tick without it.
   * A person's own page never passes it, and without it the page draws exactly what it drew before.
   */
  checksNote?: string;
  /**
   * The two phrases the sidebar makes from the first name: its label, which screen readers read, and its button to all
   * the work. "named", the default, says "About <first> and this work" and "All of <first>'s work"; "plain" says "About
   * this work" and "All the work", the words a page with no name uses, and leaves the name and "Confirmed by <first>" as
   * they are. Only the site's own example passes "plain": every word it shows about its person was approved by that
   * person, and these two were not (decision 0038). A person's own page never passes it.
   */
  sidebarLabels?: "named" | "plain";
  /** The "Save as PDF" button: on the public page, and drawn the same by the edit-on-page editor (inert while editing, so the two pages match box for box). */
  saveAsPdf?: boolean;
  /** Draws the sections instead (the editor's preview, while arranging them). */
  sectionsSlot?: React.ReactNode;
  /** "← Back to Lloyds", when the page was opened from a job page (?for=<slug>). */
  back?: { href: string; label: string };
  /** The editor's slots (components/portfolio/page-ctx.ts). Only the edit-on-page editor passes it. */
  edit?: EditAdapter;
  /** What the look brings (decision 0047): a new theme's stylesheet, its own graphs, and the result in its number, and for a project that tells its story (decision 0053), the graph its steps run into. */
  dress?: ProjectDress;
}) {
  const H = headingLevel;
  // A graph the person hasn't said is right is for their editing page alone, so "See as a visitor" leaves it out as the live page does.
  const doc = edit ? given : liveDoc(given);
  // Drawn as its story (decision 0053). The editing page draws the same project with its boxes, which are its fields.
  const story = !edit && !sectionsSlot && tellsStory(doc) && filledFlow(doc.flow).length > 0;
  const format = formatOf(doc);
  const copy = FORMAT_COPY[format];
  const Sub: Sub = headingLevel === "h1" ? "h2" : "h3";
  // A layout that leads with a picture (the gallery, Build, Event) sets the title and the context line a little closer on a narrow page.
  const leads = FORMAT_RULES[format].first?.as === "lead";
  const ctx: PageCtx = { Sub, imageUrls, format, edit, chart: dress?.chart };
  const first = owner.name.trim().split(/\s+/)[0] || owner.name;
  // No name yet: only in the editor, before the person has given one (a visitor's page always has one, lib/portfolio.ts).
  // Then nothing says "by" or "'s" with a gap, the editing page shows where the name goes, and a visitor's view leaves it out.
  const named = first.trim() !== "";
  // The sidebar's label and its button name the person too, unless the page asks for the plain words (sidebarLabels).
  const namedLabels = named && sidebarLabels === "named";
  const hasWork = Boolean(doc.evidence && evidenceUrl);
  const kind = doc.context.trim();
  const whereWhen = doc.whereWhen?.trim() ?? "";
  const myRole = doc.myRole?.trim() ?? "";
  // A skill left empty is not drawn (decision 0032).
  const skills = doc.skills.filter((s) => s.trim());
  // Confirmed by its author, by name. With no name yet the line names no one else instead: "you" on the editing page,
  // where it is the person themselves reading, and nothing in a visitor's view, which leaves the name line out too.
  // The new looks say what was confirmed, and the day. It is true of any published page: publishing is refused while a
  // number is unconfirmed (validateForPublish, lib/exhbt/blocks.ts). An essay or a costume may hold no number, and then it is
  // the work. What we check ourselves is behind a link under the ticks: said as a tick, every stranger who read it took it for
  // a check of the work.
  const says = dress?.theme.set === "new";
  const confirmedBy = says && numbersInDoc(doc).length > 0 ? (named ? `${first} confirmed every number` : edit ? "You confirmed every number" : "Every number confirmed") : named ? `Confirmed by ${first}` : edit ? "Confirmed by you" : "Confirmed";
  const note = checksNote?.trim() || null;
  const checks: { label: React.ReactNode; key: string; done: boolean }[] = [
    {
      key: "confirmed",
      done: confirmed,
      label: !confirmed ? "Not confirmed yet" : says && checkedOn ? (
        <>
          {confirmedBy}, <span className="whitespace-nowrap">{checkedOn}</span>
        </>
      ) : (
        confirmedBy
      ),
    },
    ...(doc.evidence ? [{ key: "source", label: "Source attached", done: true }] : []),
    ...(says
      ? []
      : [
          {
            key: "checked",
            done: Boolean(checkedOn),
            label: checkedOn ? (
              <a href={checksHref} inert={edit ? true : undefined} className="xp-link">
                Checked by exhbt, {checkedOn}
              </a>
            ) : (
              "Checked when published"
            ),
          },
        ]),
  ];

  /** The person, a way to all their work under it where the page is narrow, and what there is to know about this one. */
  const card = (
    <div className="xp-card flex items-center gap-4 p-4 @3xl/xp:flex-col @3xl/xp:items-stretch @3xl/xp:gap-0 @3xl/xp:p-5 print:flex-row print:items-center print:gap-3 print:p-3">
      {/* One photo, sized by .xp-avatar in globals.css: 64px beside the name, 88px over it in the sidebar. */}
      <div className="xp-avatar shrink-0 @3xl/xp:mx-auto print:mx-0">
        {named || owner.photoUrl ? (
          <Avatar name={owner.name} photoUrl={owner.photoUrl} size={88} shape={owner.shape} />
        ) : (
          // No name yet (in the editor only, as below): an empty circle in the hint's colour where the initials go,
          // rather than Avatar's "?". Sized as the photo is (.xp-avatar in globals.css).
          <span
            aria-hidden
            data-avatar="empty"
            style={{ width: 88, height: 88 }}
            className={`inline-flex shrink-0 border border-[color:var(--xp-card-muted)] ${owner.shape === "square" ? "rounded-[var(--pf-radius,22%)]" : "rounded-full"}`}
          />
        )}
      </div>
      <div className="min-w-0 @3xl/xp:mt-4 print:mt-0">
        {named ? (
          <p className="xp-name xp-display text-[1.5rem] leading-tight @3xl/xp:text-[1.625rem] print:text-[1.3rem]">{owner.name}</p>
        ) : (
          // Editing only: where the name goes, in the hint's colour, as the empty fields show theirs. Not a field.
          edit && (
            <p data-name-hint="" className="xp-name xp-display xp-muted text-[1.5rem] leading-tight @3xl/xp:text-[1.625rem] print:text-[1.3rem]">
              Your name
            </p>
          )
        )}
        {owner.bio?.trim() && <p className="xp-muted mt-1.5 text-[0.875rem] leading-snug">{owner.bio.trim()}</p>}
        {owner.homeHref && (
          <Link href={owner.homeHref} inert={edit ? true : undefined} className="xp-outline-button mt-4 hidden h-11 w-full items-center justify-center px-3 text-center text-[0.875rem] leading-tight font-semibold @3xl/xp:flex print:hidden">
            {namedLabels ? <>All of {first}&apos;s work</> : "All the work"}
          </Link>
        )}
      </div>
    </div>
  );
  const allTheWork = owner.homeHref && (
    <Link href={owner.homeHref} inert={edit ? true : undefined} className="xp-outline-button mt-3 flex h-11 w-full items-center justify-center px-3 text-center text-[0.875rem] leading-tight font-semibold @3xl/xp:hidden print:hidden">
      {namedLabels ? <>All of {first}&apos;s work</> : "All the work"}
    </Link>
  );
  const facts = (
    <>
      {/* Stacked above the work, the facts sit side by side and the ticks in a row, so the question isn't pushed far down. */}
      <dl className="mt-4 grid grid-cols-1 gap-x-6 px-1 @md/xp:grid-cols-2 @3xl/xp:mt-6 @3xl/xp:block @3xl/xp:px-5 print:row-span-2 print:mt-0 print:grid print:grid-cols-3 print:gap-x-5 print:px-0">
        {edit ? (
          <>
            <Fact term="What it is">{edit.text({ path: "context", value: doc.context, label: "What it is", placeholder: "e.g. MSc Finance dissertation", id: "context" })}</Fact>
            <Fact term="Where and when">{edit.text({ path: "whereWhen", value: doc.whereWhen ?? "", label: "Where and when", placeholder: "e.g. University of Leeds, May 2026", id: "whereWhen" })}</Fact>
            <Fact term="My role">{edit.text({ path: "myRole", value: doc.myRole ?? "", label: "My role", placeholder: "e.g. Stage manager", id: "myRole" })}</Fact>
          </>
        ) : (
          <>
            {kind && <Fact term="What it is">{kind}</Fact>}
            {whereWhen && <Fact term="Where and when">{whereWhen}</Fact>}
            {myRole && <Fact term="My role">{myRole}</Fact>}
          </>
        )}
        <Fact term="Can you trust it?" wide>
          {/* Outside the list, so the ticks stay its only items; in the same Fact, so it is part of the checks wherever they show. */}
          {note && (
            <p data-checks-note className="xp-muted mb-2 font-medium">
              {note}
            </p>
          )}
          <ul aria-label="Can you trust it?" className="mt-1 flex flex-wrap gap-x-5 gap-y-1.5 @3xl/xp:block @3xl/xp:space-y-1.5 print:block print:space-y-1" data-checks>
            {checks.map((c) => (
              <li key={c.key} className="flex items-start gap-2" data-done={c.done || undefined}>
                {c.done ? (
                  <span aria-hidden className="xp-tick mt-[0.2em] inline-flex size-[1.05rem] shrink-0 items-center justify-center rounded-full">
                    <Check size={11} strokeWidth={3.25} />
                  </span>
                ) : (
                  <span aria-hidden className="mt-[0.2em] inline-flex size-[1.05rem] shrink-0 xp-tick-open rounded-full" />
                )}
                <span className={c.done ? "" : "xp-muted font-medium"}>{c.label}</span>
              </li>
            ))}
          </ul>
          {says && checkedOn && (
            <p data-checks-guide className="mt-1.5 font-medium print:hidden">
              <a href={checksHref} inert={edit ? true : undefined} className="xp-link">
                What Exhbt checks
              </a>
            </p>
          )}
        </Fact>
      </dl>

      {edit ? (
        <div className="mt-6 print:mt-3">{edit.work()}</div>
      ) : hasWork && (
        <div className="mt-6 print:mt-3">
          <Button href={evidenceUrl!} variant="primary" size="md" target="_blank" rel="nofollow ugc noopener" className="xp-work-button w-full" label={`See the work: ${doc.evidence!.label}`}>
            <span className="min-w-0">See the work: {doc.evidence!.label}</span>
          </Button>
        </div>
      )}
      {saveAsPdf && (
        // While editing it is drawn the same but does nothing: nothing on the editing page acts (decision 0026).
        <div inert={edit ? true : undefined} className="mt-4 flex justify-center print:hidden">
          <PrintButton />
        </div>
      )}
    </>
  );
  const main = (
    <div className="@container/main min-w-0">
      {edit ? (
        <div className="relative">
          {edit.skills()}
          {edit.tools({ block: "skills" })}
        </div>
      ) : skills.length > 0 && !story && (
        <ul aria-label={copy.skills} className="flex flex-wrap gap-1 @2xl/main:justify-end">
          {skills.map((s) => (
            <li key={s} className="xp-pill px-2 py-[0.2rem] text-[0.78rem] font-medium">
              {s}
            </li>
          ))}
        </ul>
      )}
      {edit && team ? (
        <div inert className="contents">
          {team}
        </div>
      ) : (
        team
      )}

      <H className={`xp-title xp-display ${leads ? "mt-3 @2xl/main:mt-5" : "mt-5"} text-[clamp(2rem,7cqi,3.4rem)] leading-[1.02] text-balance print:mt-2 print:text-[2rem]${edit ? " relative" : ""}`}>
        {edit ? edit.text({ path: "title", value: doc.title, label: copy.title, placeholder: copy.emptyTitle, id: "title" }) : doc.title}
        {edit?.tools({ block: "header" })}
      </H>
      {edit ? (
        <div className="relative">
          {edit.rich({ path: "gap", value: doc.gap, label: copy.gap, placeholder: firstSentence(copy.gapHint), className: contextClass(leads), highlight: true })}
          {edit.tools({ block: "gap" })}
        </div>
      ) : doc.gap.length > 0 && (
        <p className={contextClass(leads)}>
          <RichText value={says ? tiedRuns(doc.gap) : doc.gap} highlight />
        </p>
      )}
      {/* A story comes to its result at the end of its own line. */}
      {!story && dress?.result?.(doc)}

      {story ? (
        <Story doc={doc} ctx={ctx} dress={dress} />
      ) : format === "case-study" && sectionsSlot ? (
        // The classic editor's "Arrange sections": the flowchart, then its own list of the sections.
        <>
          <FlowPart steps={doc.flow} title={doc.flowTitle} as="plain" rowClass="mt-8 print:mt-3" ctx={ctx} />
          {sectionsSlot}
        </>
      ) : (
        <LayoutMain doc={doc} ctx={ctx} />
      )}
    </div>
  );
  const label = namedLabels ? `About ${first} and this work` : "About this work";

  return (
    <article data-exhbt-page data-format={format} className="xp @container/xp">
      {dress?.sheet}
      {back && (
        <p className="mb-5 print:hidden">
          <Link href={back.href} data-back-to-job className="xp-link text-[0.9375rem] font-semibold">
            <span aria-hidden>← </span>
            {back.label}
          </Link>
        </p>
      )}
      {story ? (
        // On a phone the story comes before the facts, so it does in the markup, and a keyboard meets them in that order.
        <div className="st-page" style={storyVars(dress?.theme ?? DEFAULT_THEME)}>
          <style href="exhbt-story-page" precedence="medium">
            {STORY_PAGE_CSS}
          </style>
          <div className="st-who xp-aside min-w-0">{card}</div>
          {main}
          <aside aria-label={label} className="st-facts xp-aside min-w-0">
            {facts}
            {allTheWork}
          </aside>
        </div>
      ) : (
        <div className="grid gap-8 @3xl/xp:grid-cols-[13.5rem_minmax(0,1fr)] @3xl/xp:gap-9 print:block">
          <aside aria-label={label} className="xp-aside min-w-0 print:mb-3 print:grid print:grid-cols-[52mm_minmax(0,1fr)] print:gap-x-6 print:border-b print:pb-3">
            {card}
            {allTheWork}
            {facts}
          </aside>

          {main}
        </div>
      )}
    </article>
  );
}

function Fact({ term, children, wide = false }: { term: string; children: React.ReactNode; /** Both columns when the facts sit side by side. */ wide?: boolean }) {
  return (
    <div className={`xp-fact border-b py-3 last:border-b-0 @3xl/xp:first:pt-0 print:border-b-0 print:py-0 ${wide ? "@md/xp:col-span-2 print:col-span-1" : ""}`}>
      <dt className="xp-muted text-[0.78rem]">{term}</dt>
      <dd className="mt-0.5 text-[0.875rem] leading-snug font-semibold">{children}</dd>
    </div>
  );
}

/** The context line's classes: in a layout that leads with a picture it sits a little closer under the title on a narrow page. */
const contextClass = (leads: boolean) =>
  `xp-context ${leads ? "mt-3 @2xl/main:mt-5" : "mt-5"} max-w-[42rem] text-[1.0625rem] leading-[1.6] @2xl/main:text-[1.1875rem] print:mt-2 print:text-[1rem]`;
