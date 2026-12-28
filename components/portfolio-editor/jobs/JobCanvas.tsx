"use client";

import "../css/arrange.css";
import "../css/jobs.css";
import { useMemo, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Copy, ListRestart, Settings2 } from "lucide-react";
import { StatusDot } from "@astryxdesign/core/StatusDot";
import { Text } from "@astryxdesign/core/Text";
import { useToast } from "@astryxdesign/core/Toast";
import { noteJobLinkCopied, turnOnJobLink } from "@/app/(app)/job-links/actions";
import type { JobPage } from "@/app/(app)/portfolio/load";
import type { JobEdit } from "@/components/portfolio/job-ctx";
import { JobLinkPage } from "@/components/portfolio/themes/pages-lazy";
import { UpgradePrompt } from "@/components/site/UpgradePrompt";
import { Button } from "@/components/ui/Button";
import type { Plan } from "@/lib/entitlements";
import { portfolioHost } from "@/lib/hosts";
import { ownMatches } from "@/lib/jobs/pick";
import { ParasField } from "../fields/ParasField";
import { useShownLook } from "../home";
import { visitorHome } from "../home-props";
import { hasPending, marginLeft, noteSavedAt, noteSending, settledSaves } from "../pending";
import { usePortfolioApi, usePortfolioData, usePortfolioJob, usePortfolioState, usePortfolioUi, useRuntime } from "../runtime";
import { jobIntroPath } from "../runtime-core";
import { WallTile } from "../tiles/WallTile";
import { advertsOrder, answerPick, jobName, jobPageOf, liveExhbts, overruled, shownOf, tilesOf, type CardCache, type Tiled } from "./drafts";
import { JobLines } from "./JobLines";
import { useJobLive } from "./live";
import { MatchList } from "./MatchList";
import { OwnerPicks } from "./OwnerPicks";
import { PickBoard, PickFrame } from "./PickBoard";
import { J } from "./words";

/*
 * A job link's page in the canvas (decision 0031, "a job link is a version of your portfolio for one job"):
 * across the top, in app chrome, the link itself (the address, Copy link, Live or Off, and its settings);
 * under it the page an employer gets, drawn by the job page's own renderer (themes/pages-lazy.tsx, with its `edit`
 * adapter) from what its public page is drawn from: the picks that are live, in the person's order for this
 * job, each as the portfolio's card. So what is edited is what the employer sees.
 *
 * Editing it: the picks are dragged or moved (PickBoard.tsx), taken out, or picked from the live exhbts not on
 * it (OwnerPicks.tsx), and the intro is typed where it sits; each change is saved as the portfolio's are, and
 * Undo takes back a change to the picks. On a page of tiles (decision 0049) the student first checks what in the advert each
 * project shows (MatchList.tsx), over the link itself: a new link is off, and Copy link turns it on. Under the link stand the lines
 * for the job, for a CV or a form (JobLines.tsx, decision 0067). With "See as a visitor" on, or on a plan without job links, the page
 * is drawn with no adapter: exactly the employer's.
 */
export function JobCanvas({ id, visitor }: { id: string; visitor: boolean }): ReactNode {
  const data = usePortfolioData();
  const link = data.jobPages.links.find((l) => l.id === id);
  const draft = usePortfolioJob(id);
  const name = usePortfolioState((s) => s.profile.name);
  const theme = useShownLook();
  const live = useMemo(() => liveExhbts(data), [data]);
  const cards = useRef<CardCache>(new Map()).current;
  const { username, photoUrl, viewHref } = data.builder;
  const tiled = useTiled(link);
  const page = useMemo(
    () => (link && draft ? jobPageOf(link, draft, live, { name, username, photoUrl, base: viewHref ?? "" }, theme, cards, tiled) : null),
    [link, draft, live, name, username, photoUrl, viewHref, theme, cards, tiled],
  );
  const edit = useJobAdapter(id);
  // Deleted since the page was loaded: its save said so (PortfolioEditor.tsx, sendJobs), or the page's new data lacks it.
  const gone = usePortfolioUi((u) => u.gone.includes(id));
  if (!link || !page || gone) return <Gone />;
  const editing = data.jobLinks && !visitor;
  return (
    <section aria-label={J.bar(jobName(link))} data-canvas="job" data-job={id} data-editing={editing ? "true" : undefined}>
      {link.matched && <Matches key={id} link={link} />}
      <JobBar link={link} shown={page.items.length} wall={Boolean(theme.parts)} />
      {editing && <JobLines key={`lines ${id}`} link={link} shown={page.items.length} />}
      {editing && link.matched && theme.parts ? (
        // A wall's tiles have a hand of their own (tiles/WallTile.tsx).
        <JobLinkPage data={page} embedded edit={edit} />
      ) : editing ? (
        <PickBoard jobId={id} items={page.items} theme={theme}>
          <JobLinkPage data={page} embedded edit={edit} />
        </PickBoard>
      ) : (
        <JobLinkPage data={page} embedded />
      )}
    </section>
  );
}

/** What a page of tiles is drawn from besides its picks, as the public page's loader has it (assemble, lib/job-links.ts); nothing for a link made before tiles. */
function useTiled(link: JobPage | undefined): Tiled | undefined {
  const data = usePortfolioData();
  const state = usePortfolioState((s) => (link?.matched ? s : null));
  const matched = Boolean(link?.matched);
  const work = useMemo(() => (matched ? { tiles: tilesOf(data), shown: shownOf(data) } : null), [matched, data]);
  const about = useMemo(() => {
    if (!state) return null;
    const { person, sections, tiles } = visitorHome(state, data);
    return { person: { ...person, headline: null, bio: null }, sections, tiles };
  }, [state, data]);
  return useMemo(() => (work && about ? { ...work, about } : undefined), [work, about]);
}

/** The matches for the student to check, over the link. Open while the link has not gone out. */
function Matches({ link }: { link: JobPage }): ReactNode {
  const api = usePortfolioApi();
  const data = usePortfolioData();
  const draft = usePortfolioJob(link.id);
  const live = useJobLive()(link);
  const shown = useMemo(() => shownOf(data), [data]);
  const matches = useMemo(() => ownMatches((draft?.picks ?? []).filter((p) => shown[p.exhbtId]), shown), [draft, shown]);
  const titleOf = (id: string) => data.visitor.published.find((p) => p.id === id)?.home.title ?? "";
  return (
    <MatchList
      matches={matches}
      missing={link.missing}
      titleOf={titleOf}
      open={!live}
      onAnswer={data.jobLinks ? (m, yes) => api.changeJob(link.id, (d) => answerPick(d, m.id, yes), yes ? J.ticked(m.asks) : J.cleared(m.asks)) : undefined}
    />
  );
}

/** The adapter for one job link's page: one stable object while that page is shown. */
function useJobAdapter(jobId: string): JobEdit {
  const api = usePortfolioApi();
  return useMemo<JobEdit>(
    () => ({
      pick: (s, children) => (
        <PickFrame key={s.id} jobId={jobId} {...s}>
          {children}
        </PickFrame>
      ),
      intro: (s) => <ParasField path={jobIntroPath(jobId)} value={s.value} label={s.label} placeholder={s.placeholder} paraClass={s.paraClass} multi onText={(text) => api.changeJob(jobId, (d) => (d.intro === text ? d : { ...d, intro: text }))} />,
      owner: () => <OwnerPicks jobId={jobId} />,
      wall: {
        tile: (s, children) => (
          <WallTile key={s.id} page={jobId} slot={s}>
            {children}
          </WallTile>
        ),
      },
    }),
    [api, jobId],
  );
}

/** A link that has gone since the page was loaded (deleted in another tab, or on its own page): back to the portfolio. */
function Gone(): ReactNode {
  const api = usePortfolioApi();
  return (
    <section className="pe-jobbar" data-canvas="job" data-job-gone>
      <Text type="body">{J.linkGone}</Text>
      <Button size="sm" onClick={() => api.showJob(null)}>
        {J.portfolio}
      </Button>
    </section>
  );
}

/**
 * The link across the top of the page: Live or Off (and why it is off when it is not turned off), the address,
 * Copy link and the link's own settings (its address's style, on or off, delete: /job-links/<id>). With no
 * address yet, the way to claim one in its place.
 */
function JobBar({ link, shown, wall }: { link: JobPage; shown: number; wall: boolean }): ReactNode {
  const api = usePortfolioApi();
  const data = usePortfolioData();
  const { username, viewHref } = data.builder;
  const draft = usePortfolioJob(link.id);
  const on = useJobLive()(link);
  // A page of tiles is turned on by its Copy link; one made before them, in its settings.
  const byCopy = Boolean(link.matched) && data.jobLinks && shown > 0 && !on;
  const [refused, setRefused] = useState<{ reason: string; upgradeTo?: Plan } | null>(null);
  const dark = byCopy ? "unsent" : !on ? "off" : !data.jobLinks ? "plan" : shown === 0 ? "empty" : null;
  const live = dark === null && Boolean(username);
  return (
    <div className="pe-jobbar" data-job-bar data-live={live ? "true" : "false"}>
      <div className="pe-jobbar-link">
        <span className="pe-joblink-state" data-job-state>
          {/* The dot is the word's picture: the word is read, once. */}
          <span aria-hidden className="contents">
            <StatusDot variant={live ? "success" : "neutral"} label={live ? J.live : J.off} />
          </span>
          <Text type="supporting" weight="semibold">
            {live ? J.live : J.off}
          </Text>
        </span>
        {username ? (
          <span className="pe-jobbar-address" data-job-address>
            <span className="pe-jobbar-name">{username}</span>
            {portfolioHost(username).slice(username.length)}/{link.slug}
          </span>
        ) : (
          <Text type="body" weight="semibold">
            {J.noAddress}
          </Text>
        )}
        {dark && (
          <span className="pe-jobbar-why">
            <Text type="supporting" color="secondary">
              {J.offWhy[dark]}
            </Text>
          </span>
        )}
      </div>
      <div className="pe-jobbar-end">
        {username && viewHref ? (
          // Where the plan closes the link there is nothing to copy: the line beside it says so.
          data.jobLinks && <CopyJobLink href={`${viewHref}/${link.slug}`} kept={link.opened === undefined ? null : link.id} turnOn={byCopy ? link : null} onRefused={setRefused} />
        ) : (
          <Button size="sm" onClick={(e) => api.open("address", e.currentTarget as HTMLElement)}>
            {J.claim}
          </Button>
        )}
        {/* With a wall it is among the wall's own buttons (tiles/WallTile.tsx). */}
        {!wall && data.jobLinks && draft && overruled(draft, link.matched) && (
          <Button
            size="sm"
            label={J.advertsOrderTip}
            onClick={() => {
              api.changeJob(link.id, (d) => advertsOrder(d, link.matched!), J.putBack);
              api.say(J.saidPutBack);
            }}
          >
            <ListRestart aria-hidden size={15} strokeWidth={2.25} />
            {J.advertsOrder}
          </Button>
        )}
        <Button href={`/job-links/${link.id}`} size="sm" label={`${J.settings}: ${J.settingsTip}`}>
          <Settings2 aria-hidden size={15} strokeWidth={2.25} />
          {J.settings}
        </Button>
      </div>
      {refused && !on && (
        <div className="pe-jobbar-note" data-job-refused>
          <UpgradePrompt reason={refused.reason} upgradeTo={refused.upgradeTo} tone="alert" primary={false} />
        </div>
      )}
      {!data.jobLinks && (
        <div className="pe-jobbar-note">
          <UpgradePrompt reason={J.readOnly} upgradeTo={data.jobPages.room.ok ? undefined : data.jobPages.room.upgradeTo} primary={false} />
        </div>
      )}
    </div>
  );
}

/**
 * Copy link: copies the job link's address and says so in a toast, and to a screen reader (the address sheet's own way).
 * `kept`: the link whose copying is kept, for someone who is shown when it is opened (decision 0059). With `turnOn`, a link that is off is stored as it stands here and turned on first, and copied only once it is.
 */
function CopyJobLink({ href, kept, turnOn, onRefused }: { href: string; kept: string | null; turnOn: JobPage | null; onRefused(why: { reason: string; upgradeTo?: Plan } | null): void }): ReactNode {
  const toast = useToast();
  const api = usePortfolioApi();
  const rt = useRuntime();
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  /** Turns the link on: true once the server says it is. */
  async function goLive(link: JobPage): Promise<boolean> {
    const { id } = link;
    const draft = rt.jobs.get()[id];
    if (!draft) return false;
    setBusy(true);
    onRefused(null);
    try {
      const run = turnOnJobLink(id, rt.editOf(id, draft));
      noteSending(run);
      const r = await run;
      if (!r.ok) {
        if ("gone" in r && r.gone) rt.jobGone(id);
        else onRefused({ reason: r.error, ...("upgradeTo" in r ? { upgradeTo: r.upgradeTo } : {}) });
        return false;
      }
      noteSavedAt(r.savedAt);
      api.jobOn(id, r.savedAt);
      // The bar's menu is drawn on the server, so it is asked for again once the clocks' margin has passed (PortfolioGate.tsx).
      void settledSaves()
        .then(() => new Promise((done) => setTimeout(done, marginLeft())))
        .then(() => {
          if (navigator.onLine && !hasPending()) router.refresh();
        });
      return true;
    } catch (e) {
      console.error("Turning the job link on failed.", e);
      onRefused({ reason: J.notOn });
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    const full = href.startsWith("/") ? `${window.location.origin}${href}` : href;
    const on = turnOn ? goLive(turnOn) : null;
    try {
      // A browser lets a page copy only as the button is pressed, so the text is promised then and handed over once the link is on.
      if (on && typeof ClipboardItem !== "undefined" && navigator.clipboard?.write) {
        await navigator.clipboard.write([new ClipboardItem({ "text/plain": on.then((ok) => (ok ? new Blob([full], { type: "text/plain" }) : Promise.reject(new Error("The link is still off.")))) })]);
      } else {
        if (on && !(await on)) return;
        await navigator.clipboard.writeText(full);
      }
    } catch {
      if (!on || (await on)) window.prompt("Copy this link", full);
      return;
    }
    const said = on ? J.copiedOn : J.copied;
    toast({ body: said, uniqueID: "pe-job-link-copied" });
    api.say(`${said}.`);
    if (kept) noteJobLinkCopied(kept).catch((e) => console.error("That the link was copied wasn't kept.", e));
  }
  return (
    <Button size="sm" onClick={copy} label={J.copy} loading={busy}>
      <Copy aria-hidden size={15} strokeWidth={2.25} />
      {J.copy}
    </Button>
  );
}
