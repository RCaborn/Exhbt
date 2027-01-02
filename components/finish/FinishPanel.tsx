"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Check, Copy, Plus } from "lucide-react";
import { Heading } from "@astryxdesign/core/Heading";
import { Icon } from "@astryxdesign/core/Icon";
import { IconButton } from "@astryxdesign/core/IconButton";
import { Text } from "@astryxdesign/core/Text";
import { MediaTheme } from "@astryxdesign/core/theme";
import { AddressLine } from "@/components/brand/AddressLine";
import { StartTrial, useTrial } from "@/components/site/FreeTrial";
import { Button } from "@/components/ui/Button";
import { handFocus } from "@/components/ui/hand-focus";
import { Tick } from "@/components/ui/Tick";
import { useSay } from "@/components/ui/toast";
import { portfolioAddress } from "@/lib/exhbt/publish-words";
import { portfolioHost } from "@/lib/hosts";
import { PAYMENTS_NOT_OPEN } from "@/lib/payments";
import { LinkPreview } from "./LinkPreview";
import type { FinishWords, FreeFinish, LiveFinish } from "./words";

/**
 * Where the last change stands, for a Free finish that is shown while it may still be on its way (the exhbt editor's
 * publish sheet at the portfolio switch): `saved` once the server has it; otherwise `heading` says what is happening in
 * the editor's own words ("Saving…", or "Not saved. Kept in this browser." and why), with `action` (Retry, or Reload)
 * after a failure. Without it the panel is drawn as saved, as it always was.
 */
export type FinishSave = { saved: boolean; heading: string; action?: { label: string; run(): void; danger?: boolean } };
import "./finish.css";

/** How long Copy link reads "Link copied" before it offers to copy again. */
const COPIED_MS = 2400;

/** The panel's title takes focus when the panel arrives, so a screen reader starts at "It's live". */
function useTitleFocus() {
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    const h = title.current;
    if (!h) return;
    h.tabIndex = -1;
    h.focus({ preventScroll: true });
  }, []);
  return title;
}

/** The close button, drawn only where the panel can be closed (inside the Finish overlay). */
function Close({ onClose }: { onClose?: () => void }) {
  if (!onClose) return null;
  return <IconButton label="Close" icon={<Icon icon="close" />} variant="ghost" onClick={onClose} />;
}

/**
 * From md up, the live panel's Close sits at its top right, over the white half (below md it is in the ink half, beside
 * the first line). `Finish` draws this after the panel, so Close is still the last stop for Tab, and first in its column
 * (order-first) on a bar of no height that sticks to the top: when a short window scrolls the panel, Close stays in view.
 * Order-first also paints it before the panel, so z-10 keeps it on top, where the pointer reaches it.
 */
export function WideClose({ onClose }: { onClose: () => void }) {
  return (
    <div className="sticky top-0 z-10 order-first hidden h-0 md:block">
      <span className="absolute top-3 right-3">
        <Close onClose={onClose} />
      </span>
    </div>
  );
}

/**
 * The finish: what a person sees when their exhbt goes out (decision 0033, the fourth of the six). The panel
 * alone, with no overlay round it, so the publish step can end on it in place; `Finish` puts it over a page.
 *
 * It is announced: its title takes focus, and one status line inside it says what happened (inside, because
 * everything outside a modal is hidden from a screen reader). Copy link says "Link copied" on the button and in a toast.
 */
export function FinishPanel({ words, onClose, save }: { words: FinishWords; onClose?: () => void; save?: FinishSave }) {
  return words.kind === "live" ? <LivePanel words={words} onClose={onClose} /> : <FreePanel words={words} onClose={onClose} save={save} />;
}

/**
 * A publish on a plan with an address. Two parts, like a piece in a gallery and its label. The label, on ink
 * (DESIGN.md: a finish may use ink for the address): the first line, the checks with their ticks, the person's
 * address as display type and the one mint button, Copy link, with View it. Then, on white: the link as it looks
 * once pasted, and the one next step.
 */
function LivePanel({ words, onClose }: { words: LiveFinish; onClose?: () => void }) {
  const { say, fail } = useSay();
  const title = useTitleFocus();
  const [copied, setCopied] = useState(false);
  const [said, setSaid] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const link = `${portfolioHost(words.username)}${words.path}`;

  // Said once the panel is on the page: a live region speaks a change, not what it started with.
  useEffect(() => {
    setSaid(`${words.title} is live at ${link}.`);
    return () => clearTimeout(timer.current);
  }, [words.title, link]);

  // "Link copied" is said by a toast, which Astryx draws inside the open dialog, so a screen reader hears it there.
  async function copy() {
    try {
      await navigator.clipboard.writeText(words.url);
      setCopied(true);
      say("Link copied");
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), COPIED_MS);
    } catch {
      fail(`We couldn't copy it. The link is ${words.url}`);
    }
  }

  return (
    <div data-finish="live" className="relative grid grid-cols-1 md:grid-cols-2">
      <p role="status" data-finish-said className="sr-only">
        {said}
      </p>
      <div className="bg-ink">
        <MediaTheme mode="dark">
          <div className="flex h-full flex-col gap-6 p-6 pt-8 md:p-10">
            <div className="flex items-start justify-between gap-4">
              <Heading level={2} ref={title} className="outline-none">
                {words.headline}
              </Heading>
              <span className="-mt-2 -mr-2 md:hidden">
                <Close onClose={onClose} />
              </span>
            </div>
            <ul aria-label="Can you trust it?" className="flex flex-col gap-2">
              {words.checks.map((check) => (
                <li key={check} data-finish-check className="flex items-center gap-3">
                  <Tick size="lg" />
                  <Text type="label">{check}</Text>
                </li>
              ))}
            </ul>
            <div data-finish-address className="mt-auto flex flex-col gap-1 pt-4">
              <AddressLine username={words.username} tone="on-ink" size={2} />
              <Text as="p" display="block" type="large" color="secondary" wordBreak="break-word">
                {words.path}
              </Text>
            </div>
            <Text as="p" display="block" data-finish-portfolio color="secondary">
              Your exhbt:{" "}
              <a href={words.portfolio.href} className="font-semibold text-white underline decoration-on-ink decoration-2 underline-offset-4 hover:decoration-mint">
                {portfolioAddress(words.portfolio.href)}
              </a>
            </Text>
            <div className="flex flex-wrap items-center gap-3">
              <Button variant="primary" size="lg" onClick={copy} label={copied ? "Link copied" : "Copy link"}>
                {copied ? <Check aria-hidden className="tick-drawn size-4" /> : <Copy aria-hidden className="size-4" />}
                {copied ? "Link copied" : "Copy link"}
              </Button>
              <Button variant="secondary" size="lg" href={words.viewHref} label="View it">
                View it
                <ArrowUpRight aria-hidden className="size-4" />
              </Button>
            </div>
          </div>
        </MediaTheme>
      </div>
      <div className="flex flex-col gap-6 p-6 md:p-10">
        <section aria-labelledby="finish-preview-title" className="flex flex-col gap-3">
          <Heading level={3} id="finish-preview-title">
            How it looks when you paste it
          </Heading>
          <LinkPreview preview={words.preview} />
        </section>
        <div className="mt-auto flex border-t border-line pt-6">
          <Button variant="secondary" href={words.next.href} label={words.next.label}>
            <Plus aria-hidden className="size-4" />
            {words.next.label}
          </Button>
        </div>
      </div>
    </div>
  );
}

/**
 * On Free an exhbt can't go out, so nothing here says it has: no ink, no ticks, no address of the person's, no
 * link preview. It says plainly that the exhbt is saved and only they can see it, and offers the upgrade once:
 * the one green button, with the way back to the portfolio as the quiet second. While payments aren't open there is
 * no upgrade: it says so, and the way back is the one button. Whoever can have the free trial is offered that before either. With `save`, the heading and the status line say Saved
 * only once the server has the last change (FinishSave).
 */
function FreePanel({ words, onClose, save }: { words: FreeFinish; onClose?: () => void; save?: FinishSave }) {
  const title = useTitleFocus();
  const [said, setSaid] = useState("");
  const saved = !save || save.saved;
  // Somebody who can have the free trial (decision 0069) is offered that first, and the upgrade steps down.
  const trial = useTrial();
  const first = trial.offered ? "secondary" : "primary";
  const ways = (
    <>
      {words.upgrade && (
        <Button variant={first} size="lg" href={words.upgrade.href}>
          {words.upgrade.label}
        </Button>
      )}
      <Button variant={words.upgrade ? "secondary" : first} size="lg" href={words.portfolioHref}>
        Back to your exhbt
      </Button>
    </>
  );
  const heading = saved ? "Saved to your exhbt" : save.heading;
  useEffect(() => setSaid(saved ? "Saved to your exhbt as a draft. Only you can see it." : heading), [saved, heading]);
  return (
    <div data-finish="free" className={`relative grid grid-cols-1 gap-8 p-6 pt-8 md:p-10 ${words.page ? "md:grid-cols-2" : ""}`}>
      <p role="status" data-finish-said className="sr-only">
        {said}
      </p>
      <div className="flex flex-col gap-6">
        <div className="flex items-start justify-between gap-4">
          <Heading level={2} ref={title} className="outline-none">
            {heading}
          </Heading>
          <span className="-mt-2 -mr-2">
            <Close onClose={onClose} />
          </span>
        </div>
        {save?.action && (
          <div>
            <Button variant={save.action.danger ? "danger" : "secondary"} onClick={(e) => {
                // The button goes as it is pressed, and the focus would go with it.
                handFocus(e, title.current);
                save.action?.run();
              }}>
              {save.action.label}
            </Button>
          </div>
        )}
        <Text as="p" display="block" type="display-2" className="font-[family-name:var(--font-brand)]">
          Only you can see it.
        </Text>
        <Text as="p" display="block" type="large" color="secondary">
          {words.plan} puts it online at {words.host ?? `your address, like ${words.exampleHost}`}, so anyone you send its link to can open it.
        </Text>
        {/* Payments aren't open (words.upgrade is null): no price, the fact instead, and the way back is the one button. */}
        {!words.upgrade && (
          <Text as="p" display="block" type="large" data-payments-closed="">
            {PAYMENTS_NOT_OPEN}
          </Text>
        )}
        <div className="mt-auto pt-2">
          {trial.offered ? <StartTrial size="lg" beside={ways} /> : <div className="flex flex-wrap items-center gap-3">{ways}</div>}
        </div>
      </div>
      {words.page && <div data-finish-page>{words.page}</div>}
    </div>
  );
}
