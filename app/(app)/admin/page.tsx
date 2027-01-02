import Link from "next/link";
import type { ReactNode } from "react";
import { Heading } from "@astryxdesign/core/Heading";
import { Flow, Lines } from "@/components/admin/board/Flow";
import { Pages } from "@/components/admin/board/Pages";
import { Ranges } from "@/components/admin/board/Ranges";
import { Starts } from "@/components/admin/board/Starts";
import { Way } from "@/components/admin/board/Way";
import { Weeks } from "@/components/admin/board/Weeks";
import { PageSection } from "@/components/ui/Page";
import { EDGE, MEASURE } from "@/components/ui/page-frame";
import { requireAdmin } from "@/lib/admin";
import { loadBoard, type Part } from "@/lib/board/load";
import { hasName } from "@/lib/board/names";
import { dayOfMonth, parseBoardRange } from "@/lib/board/period";
import { lastDid } from "@/lib/board/people";
import { list, n } from "@/lib/board/say";
import { PLAN_NAMES } from "@/lib/entitlements";
import "@/components/admin/board/board.css";

/**
 * The board (decision 0061): one sentence for what to do next, then where people stop, where they go and leave, what needs a
 * look, which page gets people started, and the rest. Every number is worked out in lib/board, by code. The tables that
 * were here before are at /admin/numbers.
 */
export const dynamic = "force-dynamic";

/** A part of the board, or a line in its place when it couldn't be read. */
function Read<T>({ part, children }: { part: Part<T>; children: (data: T) => ReactNode }) {
  if (!part.ok) return <p className="text-graphite">This part couldn&rsquo;t be read. Load the page again in a minute.</p>;
  return (
    <>
      {children(part.data)}
      {part.partial && <p className="board-small">There is more than this page reads in one go, so these figures leave some out.</p>}
    </>
  );
}

export default async function AdminBoardPage({ searchParams }: { searchParams: Promise<{ range?: string; page?: string }> }) {
  await requireAdmin();
  const asked = await searchParams;
  const range = parseBoardRange(asked.range);
  const b = await loadBoard(range);
  const pages = b.leaving.ok ? b.leaving.data.pages : [];
  const start = pages.find((p) => p.page === asked.page)?.page ?? pages[0]?.page ?? "/";
  const most = Math.max(1, ...pages.map((p) => p.views));

  return (
    <div className={`board ${EDGE} pt-8 pb-16`} data-measure="list">
      <div className={MEASURE.list}>
        <Ranges on={range} />

        <header className="mt-8">
          <Heading level={1}>{b.way.ok ? b.way.data.title : "The board"}</Heading>
          {b.way.ok && b.way.data.under && <p className="board-lead">{b.way.data.under}</p>}
          {b.look.line && (
            <p className="mt-3 font-semibold">
              <a href="#look" className="link">
                {b.look.line}
              </a>
            </p>
          )}
          {b.countedSince && <p className="board-small">Counted since {b.countedSince}. Views from before then don&rsquo;t say where people went.</p>}
        </header>

        <div className="mt-10 flex flex-col gap-12">
          <PageSection id="way" title="From the first page to paying">
            <Read part={b.way}>{(w) => <Way way={w.way} />}</Read>
            {range === "today" && <p className="board-small">A visit that ran past midnight is only counted roughly.</p>}
          </PageSection>

          <PageSection id="pages" title={b.leaving.ok ? b.leaving.data.title : "Where they go, and where they leave"} lead={pages.length ? "Dark is the share that left Exhbt from that page. Press a page to see where people came from and went." : undefined}>
            <Read part={b.leaving}>
              {({ around }) =>
                pages.length ? (
                  <Pages
                    // A link to one page of the board (from "Needs a look") chooses it again.
                    key={`${range} ${start}`}
                    start={start}
                    lines={pages.map((p) => ({ page: p.page, name: p.name, views: n(p.views), left: `${p.share} left from here${p.aside ? `, ${p.aside}` : ""}`, unnamed: !hasName(p.page), most: p.most, wide: Math.max(1, (100 * p.views) / most), dark: (100 * p.left) / Math.max(1, p.views), why: p.why }))}
                    pictures={Object.fromEntries(pages.map((p) => [p.page, <Flow key={p.page} around={around[p.page]!} />]))}
                  />
                ) : (
                  <p className="text-graphite">No page has been opened in this time.</p>
                )
              }
            </Read>
          </PageSection>

          <PageSection id="look" title="Needs a look">
            {b.look.items.length > 0 && (
              <ul className="board-look">
                {b.look.items.map((i) => (
                  <li key={i.id} data-look={i.id}>
                    <p>
                      {i.say}
                      <small>{i.why}</small>
                    </p>
                    <Link href={i.href} className="link" prefetch={false}>
                      {i.link}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            {b.look.items.length === 0 && b.look.unread.length === 0 && <p className="text-graphite">Nothing needs a look.</p>}
            {b.look.unread.length > 0 && <p className="board-small">Couldn&rsquo;t check {list(b.look.unread)} just now.</p>}
          </PageSection>

          <PageSection id="starts" title={b.starts.ok ? b.starts.data.title : "Which page gets people started?"} lead={b.starts.ok && b.starts.data.starters.length ? `The dot is the share of a page’s views that went straight to the start. The line is how far luck alone could move it.${b.starts.data.starters.some((s) => s.page === "/start") ? " The ads page’s job field counts as a start." : ""}${b.starts.data.starters.some((s) => s.page === "/go/roadmap") ? " So does the roadmap landing page’s." : ""}` : undefined}>
            <Read part={b.starts}>
              {(s) => (
                <>
                  {s.starters.length ? <Starts of={s.starters} /> : <p className="text-graphite">Nobody has opened a page with a start button in this time.</p>}
                  {s.accounts && <p className="board-small">{s.accounts}{s.starters.some((x) => x.page === "/start" && x.accounts) ? " The ads page’s are only the ones /go sent there, so they can’t be set beside its views." : ""}</p>}
                  {s.weeks ? (
                    <Weeks key={range} {...s.weeks} />
                  ) : (
                    s.starters.length > 0 && <p className="board-small">Too few people have come and started in this time to say how long a split test would take.</p>
                  )}
                </>
              )}
            </Read>
          </PageSection>

          <PageSection id="rest" title="And the rest">
            <div className="board-three">
              <section aria-labelledby="from">
                <h3 id="from">Where they come from</h3>
                <Read part={b.from}>
                  {({ sites, links }) => (
                    <>
                      {sites.length + links.length === 0 && <p className="board-small">Nobody new has come in this time.</p>}
                      {sites.length > 0 && <Lines of={sites} />}
                      {links.length > 0 && (
                        <>
                          <h4>By our own named links</h4>
                          <Lines of={links} />
                        </>
                      )}
                    </>
                  )}
                </Read>
              </section>
              <section aria-labelledby="money">
                <h3 id="money">Money</h3>
                <Read part={b.money}>{(lines) => <Lines of={lines} />}</Read>
                <Read part={b.ai}>{(lines) => <Lines of={lines} />}</Read>
              </section>
              <section aria-labelledby="making">
                <h3 id="making">What people make, so far</h3>
                <Read part={b.making}>{(lines) => (lines.length ? <Lines of={lines} /> : <p className="board-small">Nothing yet.</p>)}</Read>
              </section>
            </div>
          </PageSection>

          <PageSection id="people" title="The newest twelve people">
            <Read part={b.people}>
              {(people) =>
                people.length ? (
                  <ul className="board-people">
                    {people.map((p) => (
                      <li key={p.id}>
                        <Link href={`/admin/accounts/${encodeURIComponent(p.id)}`} className="link" prefetch={false}>
                          {p.email}
                        </Link>
                        <span>{lastDid({ lastEvent: p.lastEvent, projects: p.exhbts, published: p.published, roadmaps: p.roadmaps })}</span>
                        <small>{`${PLAN_NAMES[p.plan]}, joined ${dayOfMonth(p.createdAt)}`}</small>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-graphite">Nobody has an account yet.</p>
                )
              }
            </Read>
          </PageSection>

          <footer className="board-foot">
            Each view of a page says which page of ours came before it. That shows where people leave with no cookie and no number for a visitor. Somebody who comes back later is a new visit, and going to their email looks like leaving. Browsers that ask not to be tracked aren&rsquo;t counted. Your own views of the app aren&rsquo;t either while you&rsquo;re logged in, but your views of the public pages are.
          </footer>
        </div>
      </div>
    </div>
  );
}
