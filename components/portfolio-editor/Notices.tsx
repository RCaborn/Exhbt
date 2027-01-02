"use client";

import { useEffect, useLayoutEffect, useState, type ReactNode } from "react";
import { Banner } from "@astryxdesign/core/Banner";
import type { BuilderState } from "@/app/(app)/portfolio/steps";
import { Button } from "@/components/ui/Button";
import { stableJson } from "@/lib/json";
import { putBackOn } from "@/lib/portfolio-changes";
import { CustomiseSchema } from "@/lib/portfolio-customise";
import { ProfileDraftSchema } from "@/lib/portfolio-profile";
import { jobDraftsOf, sameAsStored } from "./jobs/drafts";
import { dropUnsaved, forgetUnsavedJobs, readUnsaved, readUnsavedJobs, type KeptWhy } from "./keep";
import { hereOf } from "./refresh/here";
import { usePortfolioApi, usePortfolioData, useRuntime, type JobDrafts } from "./runtime";

/*
 * The editor's own notices, under the bar and above the page, in app chrome (Astryx's Banner): each is
 * there only while it has something to say, so most visits see none.
 *  - Changes this browser kept because they were not saved (keep.ts): after a reload that followed "The
 *    site was updated" (decision 0031, "Saving": "After a deploy"), or after the page was left (by a link,
 *    or with the tab closed) or reloaded before a save had answered. The portfolio's and the job links'
 *    pages' alike, in one offer. Offered back on each visit, for a day, until the person puts them back
 *    or leaves them out, or a newer change of their own is kept in their place.
 *  - The page open in another tab: the newest save wins, and this says so ("Two tabs").
 */

/** What Undo calls the change that puts the kept state back. */
export const PUT_BACK = "put back the changes from before the reload";
/** What Undo calls it when the changes were kept because the page was left (a link, a closed tab) or reloaded before they were saved. */
export const PUT_BACK_LEFT = "put back your last changes";

/** The offer's words, by why the changes were kept (keep.ts). */
const OFFER: Record<KeptWhy, { title: string; description: string; button: string; said: string; undo: string }> = {
  stale: {
    title: "Your last changes were not saved before the reload",
    description: "The site was updated while you were editing, so they were kept in this browser.",
    button: "Put back the changes from before the reload",
    said: "Your last changes were not saved before the reload. You can put them back.",
    undo: PUT_BACK,
  },
  left: {
    title: "Your last changes were not saved",
    description: "This page was left or reloaded before they could be saved, so they were kept in this browser.",
    button: "Put back your last changes",
    said: "Your last changes were not saved before this page was left or reloaded. You can put them back.",
    undo: PUT_BACK_LEFT,
  },
};

export function Notices(): ReactNode {
  return (
    <div className="pe-notices" data-notices>
      <KeptOffer />
      <OtherTab />
    </div>
  );
}

/**
 * A state as the server stores it: the same parse the save goes through (app/(app)/portfolio/actions.ts, BuilderSchema),
 * which trims the words, closes up their spaces and tidies the links. Null for a state the server would refuse. Its keys
 * are sorted, because the database hands the tiles' sizes back in an order of its own (lib/json.ts). What they answered to a
 * refresh is left out: it is no change to the page, so it is nothing to offer back.
 */
function asStored(s: BuilderState): string | null {
  const profile = ProfileDraftSchema.safeParse(s.profile);
  const arrangement = CustomiseSchema.safeParse(s.arrangement);
  return profile.success && arrangement.success ? stableJson({ profile: profile.data, arrangement: { ...arrangement.data, refresh: undefined } }) : null;
}

/**
 * Whether the server already has the kept state: it would store it just as it stores the page that was loaded. The
 * browser keeps the newest state when a save had not answered as the page went, and that save may still have landed
 * (its answer lost with the page); kept as typed, it can differ from what was stored only by what the save tidies
 * away, such as a space at the end of a headline.
 */
function serverHas(kept: BuilderState, loaded: BuilderState): boolean {
  if (JSON.stringify(kept) === JSON.stringify(loaded)) return true;
  const stored = asStored(kept);
  return stored !== null && stored === asStored(loaded);
}

/** What is offered back: the portfolio's state, if the server does not have it, and each job link's draft the server does not have. */
type Offer = { state: BuilderState | null; jobs: JobDrafts; why: KeptWhy };

/**
 * The offer, read as the editor opens. It is shown only where the server does not have it already (`serverHas`; for a
 * job link, `sameAsStored` against the link as the page was loaded, and only for a link that is still there, on a plan
 * with job links), and a part with nothing to offer is taken out of the browser at once. What is offered stays in the
 * browser until the person chooses: Put back or Leave them out takes both parts out. So leaving by a link, or
 * reloading, before choosing loses nothing: the next visit offers it again, for a day, unless a newer change of the
 * person's own has been kept in its place (keep.ts has one slot). Only this person's own copies are ever taken out.
 * Taking it is one change of the portfolio and one of each job link's page, each of which Undo can take back. The site
 * updated under the tab is the reason given when it is either part's.
 */
function KeptOffer(): ReactNode {
  const data = usePortfolioData();
  const api = usePortfolioApi();
  const [kept, setKept] = useState<Offer | null>(null);
  const here = hereOf(useRuntime());
  /** One thing at a time under the bar: the offer of a refresh waits until this has gone (refresh/Offer.tsx). */
  const show = (next: Offer | null) => {
    setKept(next);
    here.set((h) => ({ ...h, unsaved: next !== null }));
  };
  const { owner } = data;
  const { initial } = data.builder;
  // Before anything is drawn, so the offer of a refresh never takes a room it then gives up.
  useLayoutEffect(() => {
    const found = readUnsaved(owner);
    const foundJobs = readUnsavedJobs(owner);
    // The look, the star and the order go back only where that window had changed them: another may have changed them since.
    const theirs = found && putBackOn(initial, found.state, found.changed);
    const state = theirs && !serverHas(theirs, initial) ? theirs : null;
    // The server has it after all: nothing to offer, now or later.
    if (found && !state) dropUnsaved(owner);
    const stored = jobDraftsOf(data.jobPages.links);
    // On a plan without job links the server refuses any change to their pages, so the job links' part is not offered,
    // and it is taken out with any other part that has nothing to offer.
    const jobs: JobDrafts = foundJobs && data.jobLinks
      ? Object.fromEntries(
          Object.entries(foundJobs.jobs).flatMap(([id, d]) => {
            const s = stored[id];
            // Kept without its lines, or by someone who hasn't got them now: the server's stand.
            const theirs = s && { ...d, lines: (data.jobPages.links.find((l) => l.id === id)?.forLines && d.lines) ?? s.lines };
            return theirs && !sameAsStored(theirs, s) ? [[id, theirs]] : [];
          }),
        )
      : {};
    const someJobs = Object.keys(jobs).length > 0;
    if (foundJobs && !someJobs) forgetUnsavedJobs(owner);
    if (!state && !someJobs) return;
    const stale = (state !== null && found?.why === "stale") || (someJobs && foundJobs?.why === "stale");
    show({ state, jobs, why: stale ? "stale" : "left" });
    // Once, as the editor opens: a refresh of the page's data is not a reload.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // A Banner is what is seen; the live region is what a screen reader hears (decision 0033).
  useEffect(() => {
    if (kept) api.say(OFFER[kept.why].said);
  }, [kept, api]);
  if (!kept) return null;
  const words = OFFER[kept.why];
  return (
    <Banner
      status="info"
      data-kept-offer
      data-kept-why={kept.why}
      title={words.title}
      description={words.description}
      isDismissable
      dismissLabel="Leave them out"
      onDismiss={() => {
        // Left out: not offered again.
        dropUnsaved(owner);
        forgetUnsavedJobs(owner);
        show(null);
      }}
      endContent={
        <Button
          size="sm"
          onClick={() => {
            if (kept.state) {
              const state = kept.state;
              api.change(() => state, words.undo);
            }
            for (const [id, d] of Object.entries(kept.jobs)) api.changeJob(id, () => d, words.undo);
            // Put back: from here they are the page's own changes, saved as any are, and kept again if they are not.
            dropUnsaved(owner);
            forgetUnsavedJobs(owner);
            api.say("Your changes are back on the page.");
            show(null);
          }}
        >
          {words.button}
        </Button>
      }
    />
  );
}

/** Whether another tab of this browser has the editor open. */
function useOtherTab(): boolean {
  const [others, setOthers] = useState(0);
  useEffect(() => {
    if (typeof BroadcastChannel === "undefined") return;
    const me = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
    const seen = new Set<string>();
    const channel = new BroadcastChannel("exhbt-portfolio-editor");
    const say = (type: "hello" | "here" | "bye") => channel.postMessage({ type, id: me });
    channel.onmessage = (e: MessageEvent<{ type?: string; id?: string } | null>) => {
      const m = e.data;
      if (!m?.id || m.id === me) return;
      if (m.type === "bye") seen.delete(m.id);
      else {
        seen.add(m.id);
        // A tab that has just opened hears who was already here.
        if (m.type === "hello") say("here");
      }
      setOthers(seen.size);
    };
    say("hello");
    const gone = () => say("bye");
    // A tab brought back by the browser's Back button is here again.
    const back = (e: PageTransitionEvent) => {
      if (e.persisted) say("hello");
    };
    window.addEventListener("pagehide", gone);
    window.addEventListener("pageshow", back);
    return () => {
      gone();
      window.removeEventListener("pagehide", gone);
      window.removeEventListener("pageshow", back);
      channel.close();
    };
  }, []);
  return others > 0;
}

function OtherTab(): ReactNode {
  const open = useOtherTab();
  const api = usePortfolioApi();
  useEffect(() => {
    if (open) api.say("This page is open in another tab. The last change saved wins.");
  }, [open, api]);
  if (!open) return null;
  // Information, not something gone wrong: info, not warning (decision 0033).
  return <Banner status="info" data-other-tab title="This page is open in another tab" description="The last change saved wins." isDismissable />;
}
