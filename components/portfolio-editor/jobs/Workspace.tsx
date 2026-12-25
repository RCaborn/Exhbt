"use client";

import "../css/jobs.css";
import type { ReactNode } from "react";
import Link from "next/link";
import { BriefcaseBusiness, ChevronDown, House } from "lucide-react";
import { List, ListItem } from "@astryxdesign/core/List";
import { StatusDot } from "@astryxdesign/core/StatusDot";
import { Text } from "@astryxdesign/core/Text";
import type { JobPage } from "@/app/(app)/portfolio/load";
import { UpgradePrompt } from "@/components/site/UpgradePrompt";
import { Button } from "@/components/ui/Button";
import { SEE_OPENED } from "@/lib/opened/words";
import { usePortfolioApi, usePortfolioData, usePortfolioUi } from "../runtime";
import { Sheet } from "../ui/Sheet";
import { jobName } from "./drafts";
import { useJobLive } from "./live";
import { J } from "./words";

/*
 * The job links beside the portfolio (decision 0031: "the job links are all sub portfolios of your main one";
 * Rory, 28 Nov: "You should see the job on the left-hand side. You click on it, you see the custom link at the
 * top, and then you see the portfolio as an employer with the link would see it"). A rail at the left of the
 * page from 75rem: "Your portfolio" first, then each job link with Live or Off and its views, then "New job
 * link", or why one cannot be made, with the live links left. Under 75rem the same list is a sheet, opened
 * from a picker at the top of the page, as the editor's other sheets open on a phone.
 *
 * Drawn only for a person who has a job link: the rail takes room from the page, and until there is a page to
 * go to it would only narrow the portfolio a visitor sees at the same width. The bar's Job links menu is where
 * a first link is made, as it was. The rail is app chrome, Astryx on the app's own surface (decision 0033).
 */
export function Workspace({ children }: { children: ReactNode }): ReactNode {
  const { jobPages } = usePortfolioData();
  if (jobPages.links.length === 0) return children;
  return (
    <div className="pe-workspace" data-workspace>
      <nav className="pe-rail" aria-label={J.rail} data-rail>
        <JobList />
      </nav>
      <div className="pe-workspace-page">
        <Picker />
        {children}
      </div>
      <Sheet name="jobs" title={J.rail}>
        <div data-job-sheet>
          <JobList inSheet />
        </div>
      </Sheet>
    </div>
  );
}

/** Under the rail's width: where the page is now, and a press opens the list as a sheet. */
function Picker(): ReactNode {
  const api = usePortfolioApi();
  const job = usePortfolioUi((u) => u.job);
  const open = usePortfolioUi((u) => u.sheet === "jobs");
  const { jobPages } = usePortfolioData();
  const current = job ? jobPages.links.find((l) => l.id === job) : undefined;
  const where = current ? jobName(current) : J.portfolio;
  return (
    <div className="pe-picker" data-picker>
      <Button
        size="md"
        label={`${J.pick}: ${where}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={(e) => api.open("jobs", e.currentTarget as HTMLElement)}
        className="pe-picker-button"
      >
        {current ? <BriefcaseBusiness aria-hidden size={16} strokeWidth={2.25} /> : <House aria-hidden size={16} strokeWidth={2.25} />}
        <span className="pe-picker-where">{where}</span>
        <ChevronDown aria-hidden size={16} strokeWidth={2.25} />
      </Button>
    </div>
  );
}

/** Live or Off, as a dot and the word, and its views, or when it was opened: one link's line. */
function LinkState({ link }: { link: JobPage }): ReactNode {
  const { jobLinks, builder } = usePortfolioData();
  // As the link's own bar has it (JobCanvas.tsx): on, on a plan that has them, at an address.
  const live = useJobLive()(link) && jobLinks && Boolean(builder.username);
  return (
    <span className="pe-rail-meta">
      <span className="pe-joblink-state">
        {/* The dot is the word's picture: the word is read, once. */}
        <span aria-hidden className="contents">
          <StatusDot variant={live ? "success" : "neutral"} label={live ? J.live : J.off} />
        </span>
        <Text type="supporting" weight="semibold">
          {live ? J.live : J.off}
        </Text>
      </span>
      <Text type="supporting" color="secondary">
        {/* Dressed as it is on the page of links, so one that was opened is found without reading each row. */}
        {link.opened ? <span className={link.opened.ever ? "font-semibold text-jade" : undefined}>{link.opened.said}</span> : J.views(link.viewCount)}
      </Text>
    </span>
  );
}

/**
 * The list the rail and the sheet both draw. Choosing a page shows it in the canvas and says so; in the sheet,
 * the sheet closes first, so the focus goes back to the picker.
 */
function JobList({ inSheet = false }: { inSheet?: boolean }): ReactNode {
  const api = usePortfolioApi();
  const data = usePortfolioData();
  const job = usePortfolioUi((u) => u.job);
  const { links } = data.jobPages;
  const choose = (id: string | null, name: string) => {
    if (inSheet) api.close();
    api.showJob(id);
    api.say(id ? J.showing(name) : J.back);
  };
  return (
    <div className="pe-joblist">
      <List density="compact" edge="flush">
        <ListItem
          label={J.portfolio}
          description={data.builder.plan.isPublic ? J.portfolioWhat : J.portfolioWhatPrivate}
          isSelected={job === null}
          onClick={() => choose(null, J.portfolio)}
          startContent={<House aria-hidden size={18} strokeWidth={2} />}
          align="first-line"
        />
      </List>
      <div className="pe-rail-part">
        <h3 className="pe-rail-heading">{J.heading}</h3>
        <Text type="supporting" color="secondary">
          {J.what}
        </Text>
      </div>
      <List density="compact" edge="flush" hasDividers>
        {links.map((l) => {
          const name = jobName(l);
          return <ListItem key={l.id} label={<span className="pe-joblink-name">{name}</span>} description={<LinkState link={l} />} isSelected={job === l.id} onClick={() => choose(l.id, name)} align="first-line" />;
        })}
      </List>
      {links.some((l) => l.opened !== undefined) && (
        <Link href="/job-links/opened" className="link justify-self-start text-sm font-semibold">
          {SEE_OPENED}
        </Link>
      )}
      <Foot />
    </div>
  );
}

/** "New job link", or why one cannot be made, with the live links left; below the plan that has them, the upgrade only. */
function Foot(): ReactNode {
  const data = usePortfolioData();
  const { room, limit, links } = data.jobPages;
  const isLive = useJobLive();
  // Less the ones turned on here since the page was loaded.
  const left = Math.max(0, data.jobPages.left - links.filter((l) => l.status !== "live" && isLive(l)).length);
  if (!data.jobLinks) {
    return (
      <div className="pe-rail-foot" data-job-room="upgrade">
        <UpgradePrompt reason={room.ok ? "" : room.reason} upgradeTo={room.ok ? undefined : room.upgradeTo} primary={false} />
      </div>
    );
  }
  const count = (
    <span data-job-left>
      <Text type="supporting" color="secondary">
        {J.left(left, limit)}
      </Text>
    </span>
  );
  if (data.visitor.published.length === 0) {
    return (
      <div className="pe-rail-foot" data-job-room="publish">
        <p role="status" className="pe-joblinks-note">
          {J.publishFirst}
        </p>
        {count}
      </div>
    );
  }
  if (!room.ok) {
    return (
      <div className="pe-rail-foot" data-job-room="full">
        <p role="status" className="pe-joblinks-note">
          {room.reason}
        </p>
        {count}
      </div>
    );
  }
  return (
    <div className="pe-rail-foot" data-job-room="ok">
      <Button href="/job-links/new" size="sm">
        {J.newLink}
      </Button>
      {count}
    </div>
  );
}

