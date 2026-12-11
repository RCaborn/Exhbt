"use client";

import "../css/arrange.css";
import "../css/jobs.css";
import { useMemo, useRef, type ReactNode } from "react";
import { Copy, Settings2 } from "lucide-react";
import { StatusDot } from "@astryxdesign/core/StatusDot";
import { Text } from "@astryxdesign/core/Text";
import { useToast } from "@astryxdesign/core/Toast";
import type { JobPage } from "@/app/(app)/portfolio/load";
import type { JobEdit } from "@/components/portfolio/job-ctx";
import { JobLinkView } from "@/components/portfolio/JobLinkView";
import { UpgradePrompt } from "@/components/site/UpgradePrompt";
import { Button } from "@/components/ui/Button";
import { portfolioHost } from "@/lib/hosts";
import { ParasField } from "../fields/ParasField";
import { lookOf } from "../home-props";
import { usePortfolioApi, usePortfolioData, usePortfolioJob, usePortfolioState, usePortfolioUi } from "../runtime";
import { jobIntroPath } from "../runtime-core";
import { jobName, jobPageOf, liveExhbts, type CardCache } from "./drafts";
import { OwnerPicks } from "./OwnerPicks";
import { PickBoard, PickFrame } from "./PickBoard";
import { J } from "./words";

/*
 * A job link's page in the canvas (decision 0031, "a job link is a version of your portfolio for one job"):
 * across the top, in app chrome, the link itself (the address, Copy link, Live or Off, and its settings);
 * under it the page an employer gets, drawn by the job page's own renderer (JobLinkView, with its `edit`
 * adapter) from what its public page is drawn from: the picks that are live, in the person's order for this
 * job, each as the portfolio's card. So what is edited is what the employer sees.
 *
 * Editing it: the picks are dragged or moved (PickBoard.tsx), taken out, or picked from the live exhbts not on
 * it (OwnerPicks.tsx), and the intro is typed where it sits; each change is saved as the portfolio's are, and
 * Undo takes back a change to the picks. With "See as a visitor" on, or on a plan without job links, the page
 * is drawn with no adapter: exactly the employer's.
 */
export function JobCanvas({ id, visitor }: { id: string; visitor: boolean }): ReactNode {
  const data = usePortfolioData();
  const link = data.jobPages.links.find((l) => l.id === id);
  const draft = usePortfolioJob(id);
  const name = usePortfolioState((s) => s.profile.name);
  const themeId = usePortfolioState((s) => s.arrangement.themeId);
  const previewing = usePortfolioUi((u) => u.previewing);
  const theme = lookOf(themeId, previewing);
  const live = useMemo(() => liveExhbts(data), [data]);
  const cards = useRef<CardCache>(new Map()).current;
  const { username, photoUrl, viewHref } = data.builder;
  const page = useMemo(
    () => (link && draft ? jobPageOf(link, draft, live, { name, username, photoUrl, base: viewHref ?? "" }, theme, cards) : null),
    [link, draft, live, name, username, photoUrl, viewHref, theme, cards],
  );
  const edit = useJobAdapter(id);
  // Deleted since the page was loaded: its save said so (PortfolioEditor.tsx, sendJobs), or the page's new data lacks it.
  const gone = usePortfolioUi((u) => u.gone.includes(id));
  if (!link || !page || gone) return <Gone />;
  const editing = data.jobLinks && !visitor;
  return (
    <section aria-label={J.bar(jobName(link))} data-canvas="job" data-job={id} data-editing={editing ? "true" : undefined}>
      <JobBar link={link} shown={page.items.length} />
      {editing ? (
        <PickBoard jobId={id} items={page.items} theme={theme}>
          <JobLinkView data={page} embedded edit={edit} />
        </PickBoard>
      ) : (
        <JobLinkView data={page} embedded />
      )}
    </section>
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
function JobBar({ link, shown }: { link: JobPage; shown: number }): ReactNode {
  const api = usePortfolioApi();
  const data = usePortfolioData();
  const { username, viewHref } = data.builder;
  const dark = link.status !== "live" ? "off" : !data.jobLinks ? "plan" : shown === 0 ? "empty" : null;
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
          <CopyJobLink href={`${viewHref}/${link.slug}`} />
        ) : (
          <Button size="sm" onClick={(e) => api.open("address", e.currentTarget as HTMLElement)}>
            {J.claim}
          </Button>
        )}
        <Button href={`/job-links/${link.id}`} size="sm" label={`${J.settings}: ${J.settingsTip}`}>
          <Settings2 aria-hidden size={15} strokeWidth={2.25} />
          {J.settings}
        </Button>
      </div>
      {!data.jobLinks && (
        <div className="pe-jobbar-note">
          <UpgradePrompt reason={J.readOnly} upgradeTo={data.jobPages.room.ok ? undefined : data.jobPages.room.upgradeTo} primary={false} />
        </div>
      )}
    </div>
  );
}

/** Copy link: copies the job link's address and says so in a toast, and to a screen reader (the address sheet's own way). */
function CopyJobLink({ href }: { href: string }): ReactNode {
  const toast = useToast();
  const api = usePortfolioApi();
  async function copy() {
    const full = href.startsWith("/") ? `${window.location.origin}${href}` : href;
    try {
      await navigator.clipboard.writeText(full);
      toast({ body: J.copied, uniqueID: "pe-job-link-copied" });
      api.say(`${J.copied}.`);
    } catch {
      window.prompt("Copy this link", full);
    }
  }
  return (
    <Button size="sm" onClick={copy} label={J.copy}>
      <Copy aria-hidden size={15} strokeWidth={2.25} />
      {J.copy}
    </Button>
  );
}

