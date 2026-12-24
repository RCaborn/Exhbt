"use client";

import "../css/bar.css";
import { useLayoutEffect, useRef, type ReactNode } from "react";
import { BriefcaseBusiness, Eye, Link2, MoreHorizontal, Palette, Pencil, Plus, Undo2 } from "lucide-react";
import { StatusDot } from "@astryxdesign/core/StatusDot";
import { Text } from "@astryxdesign/core/Text";
import { DropdownMenu, type DropdownMenuOption } from "@astryxdesign/core/DropdownMenu";
import { Popover } from "@astryxdesign/core/Popover";
import { ToggleButton } from "@astryxdesign/core/ToggleButton";
import { Toolbar } from "@astryxdesign/core/Toolbar";
import { Button } from "@/components/ui/Button";
import { flushPending } from "../pending";
import { askForGuide } from "./strip-cookie";
import { usePortfolioApi, usePortfolioData, usePortfolioSave, usePortfolioState, usePortfolioUi, usePortfolioUndo, type PortfolioSheet } from "../runtime";
import { AddressSheet } from "../sheets/AddressSheet";
import { AimSheet } from "../sheets/AimSheet";
import { PhotoSheet } from "../sheets/PhotoButton";
import { TeamNotice, TeamSheet, TEAM_WORDS } from "../sheets/TeamSheet";
import { notSaved, SaveStatus } from "../ui/SaveStatus";
import { Sheet } from "../ui/Sheet";
import { HEADING_ID, UndoButton } from "../ui/UndoButton";
import { W } from "../sections/words";
import { iconAlone, useBarSize, useCoarse, useNarrow, usePopoverOpener, useSnug, useStanding, useTight, type Standing } from "./hooks";
import { LookPanel, PreviewNotice } from "./LookMenu";
import { LinksPanel } from "../tools/PartTools";
import { ReorderSheet } from "../phone/ReorderSheet";

/*
 * The editor's bar (decision 0031, "The bar"): one row of app chrome, Astryx's Toolbar (one Tab stop,
 * the arrow keys along it) in a frame exactly `--xe-topbar-h` tall that sticks to the top of the window
 * (css/core.css). In order: "Your portfolio" and the chip saying where the page stands; Look; Undo and
 * the save status; See as a visitor; Job links; the menu; and the one primary button, something the
 * person can finish (usePrimary): "Claim your address" until there is one, then "Share", or "Your address"
 * on Free, where it is reserved and nothing opens at it; on Free while payments aren't open, the next building step,
 * "Add an exhbt" while the plan has room, then "See as a visitor", with the address in the menu. From 48rem
 * to 67rem Look, Undo, See as a visitor and Job links are their icons alone (useSnug). Under 48rem they and
 * Team fold into the menu, keeping the heading, the status and the primary button. Under 34rem a change that isn't
 * saved has the row: what went wrong and its button come before the primary one, which is in the menu until it is saved.
 *
 * Every menu, popover and sheet the bar opens is drawn here once and follows the runtime's `ui.sheet`,
 * so `open(name)` from anywhere (the first-run strip, a field's "Show me", the address's `?open=`) opens
 * the same one. Under the bar, in app chrome, the notices: a look being previewed, and someone waiting
 * to join one of the person's exhbts.
 */

/** The chip's words, and what each one means. `short` is its word on a phone (under 34rem). */
export const CHIP: Record<Standing, { label: string; short: string; variant: "success" | "neutral"; means: string }> = {
  live: { label: "Live", short: "Live", variant: "success", means: "Visitors can see your exhbt at your address." },
  offline: { label: "Not online yet", short: "Not live", variant: "neutral", means: "Visitors get “not found” until you have an address and a published project." },
  preview: { label: "Preview only", short: "Preview", variant: "neutral", means: "Only you can see your exhbt on your plan." },
};

/** The bar's own words, in one place. */
export const BAR = {
  heading: "Your exhbt",
  look: "Look",
  visitor: "See as a visitor",
  backToEditing: "Back to editing",
  jobLinks: "Job links",
  more: "More",
  claim: "Claim your address",
  share: "Share",
  /** On a plan with no public page, where the address is reserved and nothing opens at it: the sheet's own title there. */
  address: "Your address",
  reorder: "Reorder sections",
  guide: "Show the guide",
  steps: "Use the step builder",
  stepsForGood: "Go back to the step builder for good",
};

/**
 * What the one green button is (decision 0031, "The bar", amended 30 Nov 2026): something the person can finish now.
 *  - "address": "Claim your address", then "Share" ("Your address" on Free: addressLabel), where they can claim one
 *    (canClaimLink, the loader's `addressBlocked`), or where a plan can be paid for: Free while payments are open.
 *  - Free while payments aren't open (lib/stripe.ts paymentsOpen, which page.tsx reads): no address can be had, so the
 *    next building step. "add" while the plan has room for another exhbt (canCreateExhbt, the loader's `addRoom`), then
 *    "visitor". The address sheet is then in the menu, where it says an address comes with Premium and that payments
 *    aren't open yet.
 */
export type Primary = "address" | "add" | "visitor";

export function usePrimary(): Primary {
  const { builder, paymentsOpen, addRoom } = usePortfolioData();
  if (!builder.addressBlocked || paymentsOpen === true) return "address";
  return addRoom.ok ? "add" : "visitor";
}

/** The address's name on the green button and in the menu, one for both. */
const addressLabel = ({ username, plan }: { username: string | null; plan: { isPublic: boolean } }): string => (!username ? BAR.claim : plan.isPublic ? BAR.share : BAR.address);

export function EditorBar({ team, jobLinks }: { team: ReactNode; jobLinks: ReactNode }): ReactNode {
  const narrow = useNarrow();
  const size = useBarSize();
  const primary = usePrimary();
  const contactOnPage = usePortfolioState((s) => s.arrangement.sections.includes("contact"));
  const visitor = usePortfolioUi((u) => u.visitor);
  // Read here, so that the toolbar is drawn again as the green button goes and comes: that is when it puts its one Tab
  // stop right. A stylesheet that hid the button would leave the stop on it, and Tab would never reach the bar.
  const unsaved = usePortfolioSave(notSaved);
  const green = !(useTight() && unsaved);
  return (
    <>
      <div className="pe-bar glass-bar glass-behind glass-top" data-bar data-narrow={narrow ? "" : undefined}>
        {/* Before the Toolbar, not in it: the toolbar's one Tab stop and its arrow keys are for its controls
            only. An h2: the page's own h1 is the person's name, in visitors' markup. Undo moves the focus
            here when nothing else is left to take it (tabIndex -1: focusable from code, not by Tab). */}
        <span className="pe-bar-start">
          <h2 id={HEADING_ID} tabIndex={-1} className="pe-bar-heading">
            {BAR.heading}
          </h2>
          <Chip />
        </span>
        <Toolbar
          label={BAR.heading}
          size={size}
          gap={2}
          endContent={
            <span className="pe-bar-end">
              {!narrow && <LookButton />}
              {!narrow && <UndoButton />}
              <SaveStatus />
              {/* Not beside the green button when that button is it. */}
              {!narrow && primary !== "visitor" && <VisitorToggle />}
              {!narrow && <JobLinksButton jobLinks={jobLinks} />}
              <MoreMenu green={green} />
              <PrimaryButton shown={green} />
            </span>
          }
        />
      </div>
      <div className="pe-bar-notices" data-bar-notices>
        <PreviewNotice />
        <TeamNotice />
      </div>
      {/* The sheets: the same at every width. */}
      <PhotoSheet />
      <AddressSheet />
      <AimSheet />
      <TeamSheet team={team} />
      {/* "Reorder sections", the menu's item under a finger (brief I). */}
      <ReorderSheet />
      {/* Folded into the menu on a narrow window, where the bar's buttons they hang off are gone. */}
      {narrow && (
        <>
          <Sheet name="look" title="Your look">
            <LookPanel />
          </Sheet>
          <Sheet name="job-links" title={BAR.jobLinks}>
            {jobLinks}
          </Sheet>
        </>
      )}
      {/* Your links hang off Get in touch; without that section on the page, or while the visitor's page
          is shown, they open as a sheet. */}
      {(!contactOnPage || visitor) && (
        <Sheet name="links" title="Your links">
          <LinksPanel />
        </Sheet>
      )}
    </>
  );
}

/** Where the page stands for visitors. */
function Chip(): ReactNode {
  const standing = useStanding();
  const c = CHIP[standing];
  return (
    <span className="pe-status" data-chip={standing} title={c.means}>
      <StatusDot variant={c.variant} label={c.label} />
      <Text type="supporting" weight="semibold" color={standing === "live" ? "primary" : "secondary"}>
        <span className="pe-status-word">{c.label}</span>
        {/* Hidden from assistive technology: the long word, and what it means, are read already. */}
        <span className="pe-status-short" aria-hidden>
          {c.short}
        </span>
      </Text>
      <span className="sr-only">{c.means}</span>
    </span>
  );
}

function LookButton(): ReactNode {
  const p = usePopoverOpener("look");
  const size = useBarSize();
  const icon = <Palette aria-hidden size={16} strokeWidth={2.25} />;
  const alone = useSnug() ? iconAlone(icon, BAR.look) : {};
  return (
    <Popover isOpen={p.open} onOpenChange={p.onOpenChange} label="Your look" placement="below" alignment="start" width={432} padding={4} content={<LookPanel />}>
      <Button variant="ghost" size={size} label={BAR.look} aria-expanded={p.open} {...p.press} {...alone}>
        {icon}
        {BAR.look}
      </Button>
    </Popover>
  );
}

function JobLinksButton({ jobLinks }: { jobLinks: ReactNode }): ReactNode {
  const p = usePopoverOpener("job-links");
  const size = useBarSize();
  const icon = <BriefcaseBusiness aria-hidden size={16} strokeWidth={2.25} />;
  const alone = useSnug() ? iconAlone(icon, BAR.jobLinks) : {};
  return (
    <Popover isOpen={p.open} onOpenChange={p.onOpenChange} label={BAR.jobLinks} placement="below" alignment="end" width={432} padding={4} content={<div data-job-links-menu>{jobLinks}</div>}>
      <Button variant="ghost" size={size} label={BAR.jobLinks} aria-expanded={p.open} {...p.press} {...alone}>
        {icon}
        {BAR.jobLinks}
      </Button>
    </Popover>
  );
}

function VisitorToggle(): ReactNode {
  const api = usePortfolioApi();
  const on = usePortfolioUi((u) => u.visitor);
  const size = useBarSize();
  const icon = <Eye aria-hidden size={16} strokeWidth={2.25} />;
  const alone = useSnug() ? iconAlone(icon, BAR.visitor) : { children: BAR.visitor };
  return <ToggleButton size={size} label={BAR.visitor} icon={icon} isPressed={on} onPressedChange={(next) => api.seeAsVisitor(next)} data-testid="see-as-visitor" {...alone} />;
}

/**
 * The one green button (usePrimary). `data-bar-primary` says which it is; the span draws no box of its own. When it makes
 * way for a change that isn't saved, the focus goes from it to what can be done about that, not to the top of the page.
 */
function PrimaryButton({ shown }: { shown: boolean }): ReactNode {
  const primary = usePrimary();
  const box = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    if (shown || !box.current?.contains(document.activeElement)) return;
    const bar = box.current.parentElement;
    (bar?.querySelector<HTMLElement>(".pe-save button") ?? bar?.querySelector<HTMLElement>("button"))?.focus();
  }, [shown]);
  return (
    <span ref={box} className="contents" data-bar-primary={primary} hidden={!shown}>
      {primary === "add" ? <AddPrimary /> : primary === "visitor" ? <VisitorPrimary /> : <AddressPrimary />}
    </span>
  );
}

function AddressPrimary(): ReactNode {
  const api = usePortfolioApi();
  const { builder } = usePortfolioData();
  const open = usePortfolioUi((u) => u.sheet === "address");
  const size = useBarSize();
  const label = addressLabel(builder);
  return (
    <Button variant="primary" className="glass-mint" size={size} label={label} aria-expanded={open} onClick={(e) => api.open("address", e.currentTarget as HTMLElement)}>
      {label === BAR.share && <Link2 aria-hidden size={16} strokeWidth={2.25} />}
      {label}
    </Button>
  );
}

/** "Add an exhbt": a link to the chooser, as the band's and the Add tile's are, so leaving.ts hears the press and words still waiting go as the editor goes. */
function AddPrimary(): ReactNode {
  const size = useBarSize();
  return (
    <Button variant="primary" className="glass-mint" size={size} href="/exhbts/new" label={W.addExhbt}>
      <Plus aria-hidden size={16} strokeWidth={2.5} />
      {W.addExhbt}
    </Button>
  );
}

/** "See as a visitor", and "Back to editing" while the visitor's page is shown (`seeAsVisitor` says which, aloud). */
function VisitorPrimary(): ReactNode {
  const api = usePortfolioApi();
  const on = usePortfolioUi((u) => u.visitor);
  const size = useBarSize();
  const label = on ? BAR.backToEditing : BAR.visitor;
  return (
    <Button variant="primary" className="glass-mint" size={size} label={label} onClick={() => api.seeAsVisitor(!on)}>
      {on ? <Pencil aria-hidden size={16} strokeWidth={2.25} /> : <Eye aria-hidden size={16} strokeWidth={2.25} />}
      {label}
    </Button>
  );
}

/**
 * The menu: the address, when the green button is the next building step; Team projects; "Reorder
 * sections" under a finger (I's sheet); the step builder for this visit, and for an admin for good. On a
 * narrow window it also holds what the row has no room for. `green`: the green button is there.
 */
function MoreMenu({ green }: { green: boolean }): ReactNode {
  const api = usePortfolioApi();
  const narrow = useNarrow();
  const coarse = useCoarse();
  const size = useBarSize();
  const primary = usePrimary();
  const { admin, builder } = usePortfolioData();
  const visitor = usePortfolioUi((u) => u.visitor);
  const undo = usePortfolioUndo();
  const form = useRef<HTMLFormElement>(null);
  // A choice that opens a sheet goes with the menu, so the sheet gives the focus back to the menu's own button.
  const button = useRef<HTMLButtonElement>(null);
  const openSheet = (name: PortfolioSheet) => api.open(name, button.current);

  const leave = async (go: () => void) => {
    // Whatever is waiting to be saved is sent first, so nothing typed is lost on the way out.
    await flushPending().catch(() => {});
    go();
  };

  const items: DropdownMenuOption[] = [
    ...(narrow
      ? ([
          { label: undo.label ? `Undo: ${undo.label}` : "Undo", icon: <Undo2 aria-hidden size={16} />, isDisabled: !undo.label, onClick: () => undo.undo() },
          { label: BAR.look, icon: <Palette aria-hidden size={16} />, onClick: () => openSheet("look") },
          // Not here while it is the bar's green button.
          ...(primary === "visitor" && green ? [] : [{ label: visitor ? BAR.backToEditing : BAR.visitor, icon: <Eye aria-hidden size={16} />, onClick: () => api.seeAsVisitor(!visitor) }]),
          { label: BAR.jobLinks, icon: <BriefcaseBusiness aria-hidden size={16} />, onClick: () => openSheet("job-links") },
        ] satisfies DropdownMenuOption[])
      : []),
    // The address, when the green button is the next building step (usePrimary): its sheet says where it stands.
    ...(primary === "address" && green ? [] : [{ label: addressLabel(builder), onClick: () => openSheet("address") }]),
    { label: TEAM_WORDS.title, onClick: () => openSheet("team") },
    ...(coarse ? [{ label: BAR.reorder, onClick: () => openSheet("reorder") }] : []),
    { label: BAR.guide, onClick: () => askForGuide() },
    { type: "divider" },
    { label: BAR.steps, description: "The guided builder, for this visit.", onClick: () => void leave(() => window.location.assign("/portfolio?builder=steps")) },
    ...(admin ? [{ label: BAR.stepsForGood, description: "Admins only: in this browser.", onClick: () => void leave(() => form.current?.requestSubmit()) }] : []),
  ];

  return (
    <>
      <DropdownMenu
        button={{ label: BAR.more, icon: <MoreHorizontal aria-hidden size={18} />, isIconOnly: true, size, variant: "ghost", tooltip: BAR.more, ref: button }}
        hasChevron={false}
        items={items}
        alignment="end"
        menuWidth={280}
        presentation={coarse ? "adaptive" : "popover"}
      />
      {admin && (
        <form ref={form} method="post" action="/api/portfolio/editor" hidden data-admin-steps>
          <input type="hidden" name="kind" value="steps" />
        </form>
      )}
    </>
  );
}
