"use client";

import { useEffect, useRef, useState, type HTMLAttributes, type ReactNode, type SyntheticEvent } from "react";
import { useRouter } from "next/navigation";
import { publishExhbt, unpublishExhbt } from "@/app/(app)/exhbts/[id]/actions";
import { CheckRows, focusOn } from "@/components/editor/CheckRows";
import { ConfirmAction } from "@/components/editor/ConfirmAction";
import { SeeYourPortfolio, WhereItGoes } from "@/components/editor/PublishWhere";
import { Finish } from "@/components/finish/Finish";
import { FinishPanel, type FinishSave } from "@/components/finish/FinishPanel";
import { freeFinish, liveChecks, liveHeadline, type LiveFinish } from "@/components/finish/words";
import { exhbtSummary, type ExhbtDoc } from "@/lib/exhbt/blocks";
import { headlineFor } from "@/lib/exhbt/headline";
import { thingsLeft } from "@/lib/exhbt/numbers";
import { liveLine, OVER_LIMIT_WHY } from "@/lib/exhbt/publish-words";
import { holdsNumber } from "@/lib/exhbt/verify";
import { parseHost, portfolioHost } from "@/lib/hosts";
import { PAYMENTS_NOT_OPEN } from "@/lib/payments";
import { trialStarted } from "@/lib/trial-words";
import { StartTrial, useTrial } from "@/components/site/FreeTrial";
import { UpgradePrompt } from "@/components/site/UpgradePrompt";
import { Button } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";
import { handFocus } from "@/components/ui/hand-focus";
import { CopyLink } from "@/components/ui/CopyLink";
import type { FieldPath } from "@/components/portfolio/page-ctx";
import { STALE_EDITOR, useEnv, useIssues, useRuntime, useSave, useUi, type PageEditorProps } from "../context";
import { reviewName } from "../topbar/review-name";
import { Suggestions } from "../topbar/Suggestions";
import { useFiles } from "../files";
import { noteSaved } from "../pending";
import { useNumberSources } from "../draft-tools";
import { useDoc, useStore } from "../store";
import { Sheet } from "../ui/Sheet";
import { PublishGraphs } from "../figures/graph/PublishGraphs";
import { setLive, useLive } from "./live";
import { useShowMe } from "./paths";
import "../css/sheets.css";

/*
 * "Review and publish" (decision 0026, "What the page does not draw"): the plan, the username, what
 * stops publishing, the numbers to check, the suggestions (decision 0032: advice, which stops nothing),
 * the tick, and Publish. A port of the classic editor's
 * publish section. Before publishing it says where the exhbt goes, on the person's portfolio
 * (components/editor/PublishWhere.tsx, the same in both editors).
 *
 * A first publish ends on the finish (components/finish, decision 0033's fourth): "It's live", the address, Copy
 * link, the link as it looks once pasted and the one next step, over the person's page. Publishing changes to an
 * exhbt that is already live says so here, in the sheet. On a plan that can't publish, with the portfolio switch
 * on, the sheet is the finish's Free version: saved as a draft only they can see, and the upgrade once.
 * While payments aren't open (`paymentsOpen` false, from the edit page) nothing here offers a price: on Free the
 * sheet ends on what there is to fix ("Nothing to fix." when there is nothing), whether it is saved ("Saved. Only you
 * can see it." once it is) and the way back (FreeEnding, below). There it is called "Review", as the bar's button is
 * (topbar/review-name.ts): nobody can publish.
 */
export function PublishSheet(): ReactNode {
  const env = useEnv();
  return (
    <Sheet name="publish" title={reviewName(env)} returnTo={reviewButton}>
      <PublishBody />
    </Sheet>
  );
}

/**
 * Where the focus goes when the publish step closes: the top bar's "Review and publish" ("Review"). The sheet's own rule is
 * "back to what opened it", which is that button wherever a press gives a button the focus; in Safari a press
 * never does, so the button is named here. Null (and the sheet's own rule) if it is not drawn.
 */
const reviewButton = () => document.querySelector<HTMLElement>("[data-topbar] .xe-publish");

/**
 * Keeps the finish's own `close` events to itself. A dialog's `close` does not bubble in the page, but React hands
 * it to the `onClose` of every dialog round it, and the editor's sheet (ui/Sheet.tsx) takes any close it hears as
 * its own. Astryx's Dialog and BottomSheet each fire one when they are swapped for the other (the window crossing
 * 640px, a tablet turned), which shut this sheet and took the finish with it. `onClose` is typed only on <dialog>,
 * so the handler is spread in; the wrapper draws no box (`display: contents`).
 */
const KEEP_CLOSE = { onClose: (e: SyntheticEvent) => e.stopPropagation() } as HTMLAttributes<HTMLDivElement>;

/** `finish`: the publish ended on the finish, so the sheet's own live panel is not drawn under it. */
type Result = { ok: true; slug: string; changed: boolean; finish: boolean } | { ok: false; lines: string[] };

/**
 * The name in the person's address, read back from where their live exhbts are (`liveBase`: https://alex.exhbt.co.uk
 * on the live site, /p/alex in development and previews). Null when it is neither.
 */
function usernameOf(liveBase: string): string | null {
  if (liveBase.startsWith("/p/")) return liveBase.slice("/p/".length) || null;
  try {
    const host = parseHost(new URL(liveBase).host);
    return host.kind === "portfolio" ? host.username : null;
  } catch {
    return null;
  }
}

/** The first name, as the exhbt's page takes it for "Confirmed by" (components/portfolio/ProjectView.tsx). */
const firstNameOf = (name: string) => name.trim().split(/\s+/)[0] || name;

/**
 * The exhbt's link picture, at an address that carries when it was published. Outside development next/og tells a
 * browser to keep the picture for a year, so after an unpublish, an edit and a new publish the same address would show
 * the old picture; each publish gives a new address.
 */
function previewOf(at: string, publishedAt: string | null): string {
  const version = publishedAt ? Date.parse(publishedAt) : NaN;
  return Number.isFinite(version) ? `${at}/preview.png?v=${version}` : `${at}/preview.png`;
}

/**
 * What the finish says of the exhbt just published: every fact from the copy that went out (`sent`) and the page's
 * own props. The address is printed on the person's own host; `url` is what Copy link copies and View it opens,
 * which is that address on the live site and this site's /p/ address in development.
 */
function liveFinishOf(env: PageEditorProps, sent: ExhbtDoc, slug: string, liveBase: string, username: string, publishedAt: string | null): LiveFinish {
  const at = `${liveBase}/${slug}`;
  const headline = headlineFor(sent);
  return {
    kind: "live",
    title: sent.title,
    headline: liveHeadline(env.hiddenOnPortfolio === true),
    username,
    path: `/${slug}`,
    url: at.startsWith("/") ? `${window.location.origin}${at}` : at,
    viewHref: at,
    checks: liveChecks(firstNameOf(env.owner.name), Boolean(sent.evidence), env.theme.set === "new", holdsNumber(sent)),
    preview: {
      src: previewOf(at, publishedAt),
      alt: `The link's preview picture: ${env.owner.name}, "${sent.title}"${headline ? `, ${headline.value}` : ""}.`,
      // As the exhbt page's generateMetadata gives them to LinkedIn and the rest.
      title: `${sent.title} · ${env.owner.name}`,
      description: [exhbtSummary(sent), sent.context.trim()].filter(Boolean).join(" "),
      host: portfolioHost(username),
    },
    next: { label: "Add your next project", href: "/exhbts/new" },
    portfolio: { href: liveBase },
  };
}

/** The server words one reason with "at the top", which this editor does not have. "Read this draft through first." has its row below as it is. */
const FLAGGED = /flagged number/;

function PublishBody() {
  const env = useEnv();
  const ui = useUi();
  const save = useSave();
  const issues = useIssues();
  const files = useFiles();
  const store = useStore();
  const live = useLive();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  // The finish: what a first publish ends on. Null until then, and again once it has been closed.
  const [finish, setFinish] = useState<LiveFinish | null>(null);
  const published = live.status === "published";
  const first = issues.all[0];

  // A free trial started here (decision 0069): the sheet that offered it is now the one that publishes. The button that was pressed
  // has gone, so the focus comes to the line that says what happened.
  const { started } = useTrial();
  const [couldGoLive] = useState(env.canGoLive);
  const turned = env.canGoLive && !couldGoLive;
  const top = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (turned) top.current?.focus();
  }, [turned]);

  const showMe = useShowMe();
  const router = useRouter();
  // Portfolio first (decision 0031): the way back is to this exhbt's tile on the portfolio.
  const portfolioAt = `/portfolio?at=${encodeURIComponent(env.id)}`;

  async function publish() {
    issues.setTried(true);
    setBusy(true);
    // Set when a first publish leaves for the portfolio: Publish stays busy until the page goes.
    let leaving = false;
    setResult(null);
    try {
      await save.settled();
      const sent = store.get();
      const r = await publishExhbt(env.id, sent, ui.confirmed);
      if (r.ok) {
        save.markSaved(sent);
        noteSaved(sent);
        files.markPublished(sent);
        setLive(env.id, "published", r.slug, r.publishedAt);
        // Portfolio first: a first publish returns to the portfolio, where the tile has turned Live and the
        // note gives its link. Publishing changes to a live exhbt stays here, with the live panel.
        if (env.portfolioFirst && !published) {
          leaving = true;
          router.push(portfolioAt);
          return;
        }
        const username = env.liveBase ? usernameOf(env.liveBase) : null;
        const words = !published && env.liveBase && username ? liveFinishOf(env, sent, r.slug, env.liveBase, username, r.publishedAt) : null;
        setResult({ ok: true, slug: r.slug, changed: published, finish: words !== null });
        setFinish(words);
      } else setResult({ ok: false, lines: r.reasons });
    } catch {
      setResult({ ok: false, lines: ["Couldn't reach the server. Try again in a moment."] });
    } finally {
      if (!leaving) setBusy(false);
    }
  }

  const base = env.liveBase;
  const hidden = env.hiddenOnPortfolio === true;
  const justUrl = result?.ok && base ? `${base}/${result.slug}` : null;
  const liveUrl = base && live.slug ? `${base}/${live.slug}` : null;
  const shortOf = (u: string) => u.replace(/^https:\/\//, "");
  const reasons = result && !result.ok ? [...new Set(result.lines.map((l) => (FLAGGED.test(l) ? "Check the flagged numbers below." : l)))] : [];

  if (!env.canGoLive) {
    const paymentsOpen = env.paymentsOpen !== false;
    // Portfolio first: the finish's Free version, in place. Its way back is to this exhbt's tile.
    if (env.portfolioFirst) {
      return (
        <div className="xe-sheet-finish">
          <FreeFinishSaved portfolioHref={portfolioAt} paymentsOpen={paymentsOpen} host={env.keptHost} />
        </div>
      );
    }
    if (!paymentsOpen) return <FreeEnding />;
    return (
      <div className="xe-sheet-stack">
        <p className="text-graphite">This project is a preview only: nobody else can see it.</p>
        {env.planBlock && <UpgradePrompt reason={env.planBlock.reason} upgradeTo={env.planBlock.upgradeTo} />}
      </div>
    );
  }

  return (
    <div className="xe-sheet-stack">
      {turned && (
        <div ref={top} tabIndex={-1} className="outline-none" data-trial-started="">
          {started && <Notice status="success" live="off" title={trialStarted(started)} />}
        </div>
      )}
      {/* A first publish ends on the finish, over the page: closing it closes this sheet with it, so the focus goes back to "Review and publish". */}
      {finish && (
        <div className="contents" {...KEEP_CLOSE}>
          <Finish
            open
            words={finish}
            onOpenChange={(open) => {
              if (open) return;
              setFinish(null);
              ui.close();
            }}
          />
        </div>
      )}
      {result?.ok && justUrl && !result.finish ? (
        <div role="status" className="xe-live">
          <p className="text-[1.25rem] font-semibold">{liveLine(result.changed, hidden)}</p>
          <p className="mt-2 text-graphite">Paste this into an application:</p>
          <p className="mt-1 font-mono text-sm break-words">
            <a href={justUrl} className="link font-semibold">
              {shortOf(justUrl)}
            </a>
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Button href={justUrl} variant="primary" label="View it">
              View it
            </Button>
            <CopyLink href={justUrl} />
            {base && <SeeYourPortfolio liveBase={base} />}
            {env.portfolioFirst ? <Button href={portfolioAt}>Edit your exhbt</Button> : <Button href="/exhbts">Back to your projects</Button>}
          </div>
        </div>
      ) : (
        liveUrl &&
        published && (live.over ? (
          <p>{OVER_LIMIT_WHY}</p>
        ) : (
          <p className="break-words">
            Live at{" "}
            <a href={liveUrl} className="link font-semibold">
              {shortOf(liveUrl)}
            </a>
          </p>
        ))
      )}
      {env.planBlock && <UpgradePrompt reason={env.planBlock.reason} upgradeTo={env.planBlock.upgradeTo} primary={false} />}
      {(!base || (!published && !result?.ok)) && <WhereItGoes liveBase={base} hidden={hidden} className="text-graphite" />}
      {first && <FixLine count={issues.all.length} onShow={() => showMe(first.path as FieldPath)} />}
      <NumbersToCheck onLast={(box) => focusOn(box?.closest("dialog")?.querySelector<HTMLElement>("h2"))} />
      <PublishGraphs first={!published && !live.publishedAt && !result?.ok} />
      {/* What the layout usually has and this page lacks (decision 0032): advice, said where the page is reviewed. It stops nothing. */}
      <Suggestions onPick={(path) => showMe(path)} />
      <label className="flex items-start gap-3">
        <input type="checkbox" checked={ui.confirmed} onChange={(e) => ui.setConfirmed(e.target.checked)} className="mt-1.5 size-4 accent-jade" />
        <span>This is my work, and the numbers are true</span>
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="primary" loading={busy} disabled={busy} onClick={publish} label={published ? "Publish changes" : "Publish"}>
          {published ? "Publish changes" : "Publish"}
        </Button>
        {published && (
          <ConfirmAction
            label="Unpublish"
            question="Take this project offline?"
            confirmLabel="Yes, unpublish"
            action={async () => {
              setLive(env.id, "draft", live.slug);
              await unpublishExhbt(env.id);
            }}
          />
        )}
      </div>
      <div role="status">
        {reasons.length > 0 && (
          <ul className="space-y-1 text-error">
            {reasons.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

/**
 * How many things there are to fix, and the way to the first. The paid sheet says they stop the exhbt going live;
 * Free's ending (`review`), where nothing can go live while payments aren't open, says only how many, as the bar's
 * "3 things to fix" does.
 */
function FixLine({ count, onShow, review = false }: { count: number; onShow: () => void; review?: boolean }) {
  const things = count === 1 ? "1 thing" : `${count} things`;
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <p className="text-sm text-graphite">{review ? `${things} to fix.` : `${things} to fix before this can go live.`}</p>
      <Button size="sm" onClick={onShow}>
        Show me
      </Button>
    </div>
  );
}

/**
 * What is left to check on an AI draft (components/editor/CheckRows.tsx). Nothing when there is none. The paid sheet and
 * Free's ending draw it alike.
 */
function NumbersToCheck({ onLast }: { onLast?: (root: HTMLElement | null) => void }) {
  const store = useStore();
  const doc = useDoc((d) => d);
  const showMe = useShowMe();
  return <CheckRows doc={doc} sources={useNumberSources()} change={store.patchDoc} showMe={(path) => showMe(path as FieldPath)} onLast={onLast} />;
}

/**
 * The finish's Free version at the portfolio switch (decision 0031), as FreeEnding is at steps: the last change is sent
 * as it opens, and "Saved to your portfolio" waits until the server has it. Until then the heading says what the top
 * bar says, "Saving…", and after a failed save "Not saved. Kept in this browser." and why, with Retry (or, after the
 * site was updated, the reload the bar asks for), so nobody is told their work is saved before it is.
 */
function FreeFinishSaved({ portfolioHref, paymentsOpen, host }: { portfolioHref: string; paymentsOpen: boolean; host?: string }) {
  const { save: saveAtom } = useRuntime();
  const { status, flush } = useSave();
  useEffect(() => {
    void saveAtom.get().flush();
  }, [saveAtom]);
  const failed = status.state === "error";
  const stale = failed && status.error === STALE_EDITOR;
  const save: FinishSave = {
    saved: status.state === "saved",
    heading: !failed ? "Saving…" : stale ? STALE_EDITOR : `Not saved. Kept in this browser.${status.error ? ` ${status.error}` : ""}`,
    action: !failed ? undefined : stale ? { label: "Reload", run: () => window.location.reload() } : { label: "Retry", run: () => void flush(), danger: true },
  };
  return <FinishPanel words={freeFinish({ portfolioHref, upgradeHref: "/account/billing", paymentsOpen, host })} save={save} />;
}

/**
 * Free's ending while payments aren't open (lib/stripe.ts paymentsOpen): there is nothing to buy, so no price and no
 * upgrade. The review the bar's "Review" promises (topbar/review-name.ts): what there is to fix and the numbers to
 * check, as the paid sheet says them, or "Nothing to fix." when there is neither; then whether the exhbt is saved,
 * in the top bar's words (topbar/SaveStatus.tsx); that payments aren't open; and the way back to the list, as the bar's
 * own "Your exhbts". The last change is sent as it opens, and "Saved. Only you can see it." waits until the server has
 * it: "Saving…" until then, and after a failed save the bar's "Not saved" words with Retry (or Reload) instead.
 *
 * Opening it is pressing "Review", so it counts as trying, as Publish does in the paid sheet (`setTried`): from then
 * the bar's "things to fix" lists every one, and its count is the one said here. The sheet draws this only while
 * it is open (ui/Sheet.tsx), so a page is never marked up before Review is pressed.
 *
 * "That's right" takes its number off the list, and its button with it, so the focus would leave this sheet, which is
 * modal, for the page behind. It goes instead to the review part above the heading ("Nothing to fix.", or what is
 * left to fix or check), which a screen reader reads as it takes the focus.
 */
function FreeEnding() {
  const { save: saveAtom } = useRuntime();
  const { status, flush } = useSave();
  const issues = useIssues();
  const { setTried } = issues;
  const showMe = useShowMe();
  const trial = useTrial();
  const first = issues.all[0];
  // A number left, or a draft not read, is something to check before the exhbt could go live, as the bar's "1 number to check" says.
  const flags = useDoc((d) => {
    const left = thingsLeft(d);
    return left.numbers + Number(left.read) + Number(left.we);
  });
  const flagged = flags > 0;
  const review = useRef<HTMLDivElement>(null);
  const flagsBefore = useRef(flags);
  useEffect(() => {
    void saveAtom.get().flush();
  }, [saveAtom]);
  useEffect(() => {
    setTried(true);
  }, [setTried]);
  useEffect(() => {
    const fewer = flags < flagsBefore.current;
    flagsBefore.current = flags;
    const part = review.current;
    if (!fewer || !part) return;
    const at = document.activeElement;
    if (at && at !== document.body && part.closest("dialog")?.contains(at)) return;
    part.focus();
  }, [flags]);
  const failed = status.state === "error";
  const stale = failed && status.error === STALE_EDITOR;
  const saved =
    status.state === "saved"
      ? "Saved. Only you can see it."
      : !failed
        ? "Saving…"
        : stale
          ? STALE_EDITOR
          : `Not saved. Kept in this browser.${status.error ? ` ${status.error}` : ""}`;
  return (
    <div className="xe-sheet-stack" data-free-ending="">
      <div ref={review} tabIndex={-1} className="xe-sheet-stack" data-review="">
        {first && <FixLine review count={issues.all.length} onShow={() => showMe(first.path as FieldPath)} />}
        <NumbersToCheck />
        {!first && !flagged && (
          <p className="text-sm text-graphite" data-nothing-to-fix="">
            Nothing to fix.
          </p>
        )}
      </div>
      {/* Said as it changes: the bar's own live region is behind this sheet, which is modal. */}
      <div aria-live="polite">
        <h3 className="text-[1.25rem]">{saved}</h3>
      </div>
      {failed && (
        <div>
          {stale ? (
            <Button onClick={() => window.location.reload()}>Reload</Button>
          ) : (
            <Button
              variant="danger"
              onClick={(e) => {
                // The button goes as it is pressed, and the focus would leave this sheet with it.
                handFocus(e, review.current);
                void flush();
              }}
            >
              Retry
            </Button>
          )}
        </div>
      )}
      <p className="text-graphite">{PAYMENTS_NOT_OPEN}</p>
      {trial.offered && <StartTrial />}
      <div>
        <Button href="/exhbts" variant={trial.offered ? "secondary" : "primary"}>
          Back to your projects
        </Button>
      </div>
    </div>
  );
}
