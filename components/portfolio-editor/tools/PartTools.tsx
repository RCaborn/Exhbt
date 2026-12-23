"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { Link2, Sparkles } from "lucide-react";
import { IconButton } from "@astryxdesign/core/IconButton";
import { Popover } from "@astryxdesign/core/Popover";
import { Switch } from "@astryxdesign/core/Switch";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { INTRO, IntroPicker, useIntroPicker } from "@/app/(app)/portfolio/IntroPicker";
import type { HomePath } from "@/components/portfolio/home-ctx";
import { Button } from "@/components/ui/Button";
import { useBarSize, useNarrow, usePopoverOpener } from "../bar/hooks";
import { usePortfolioApi, usePortfolioData, usePortfolioState, usePortfolioUi } from "../runtime";
import { placeLinks, placeTool, type Spot } from "./place";

/*
 * The corner tools of the two parts with no frame of their own (decision 0031, "What is edited where"),
 * drawn over the page and taking no room:
 *  - "intro": Suggest an intro, the last child of `[data-intro]` (relative while editing), placed where
 *    it meets no word (tools/place.ts): on the intro's line, beside it, above or below it, as an icon when
 *    its name does not fit. Once the intro has words it shows while the intro is pointed at or edited
 *    (css/bar.css). It opens a popover with up to three lines framed for the job or industry the person
 *    wants (app/(app)/portfolio/IntroPicker.tsx, decision 0042); the one they press goes in the field, with
 *    an Undo step, since it replaces what was there.
 *  - "contact": Your links, a grid child of Get in touch (relative while editing), so absolute. A
 *    popover with LinkedIn, GitHub, website and email as the step builder had them, and "Show LinkedIn
 *    on your portfolio". Each field carries its `data-path` (LINK_PATHS), so a problem's "Show me" finds it.
 */
export function PartTools({ where }: { where: "intro" | "contact" }): ReactNode {
  return where === "intro" ? <SuggestIntro /> : <YourLinks />;
}

/** The spots Suggest an intro is tried in (tools/place.ts): on the intro's own line (only clear while it is empty or its first line is short), beside it, above it, below it. */
const INTRO_SPOTS: Spot[] = ["line", "beside", "above", "below"];

type Placed = { spot: Spot | "none"; x: number; y: number; compact: boolean };

/**
 * Places Suggest an intro where it meets no word (placeTool): first at its full size, then as an icon
 * alone; if neither fits anywhere, as an icon above the intro. Again when its look or the window
 * changes, and once typing pauses after the page's words change (useReplace).
 *
 * It stays put while its popover is `open`, and until the focus is back on it: placed again, the button can change
 * between its two forms, and the popover gives the focus back to the one it was opened from. The new form then takes it.
 */
function useIntroPlace(span: React.RefObject<HTMLSpanElement | null>, size: "sm" | "md", open: boolean, deps: unknown[], words: unknown[]): Placed {
  const [placed, setPlaced] = useState<Placed>({ spot: "none", x: 0, y: 0, compact: false });
  const full = useRef<{ w: number; h: number } | null>(null);
  const held = useRef(false);
  const focused = useRef(false);
  const place = useCallback(() => {
    const tool = span.current;
    const intro = tool?.parentElement;
    const button = tool?.querySelector("button");
    if (!tool || !intro || !button || held.current) return;
    const b = button.getBoundingClientRect();
    if (!placedRef.current.compact && b.width > 0) full.current = { w: b.width, h: b.height };
    const icon = size === "md" ? 44 : 36;
    const next: Placed = (() => {
      if (full.current) {
        const p = placeTool(intro, tool, full.current, INTRO_SPOTS);
        if (p) return { ...p, compact: false };
      }
      const p = placeTool(intro, tool, { w: icon, h: icon }, INTRO_SPOTS);
      if (p) return { ...p, compact: true };
      return { spot: "above", x: intro.getBoundingClientRect().width - icon, y: -icon - 4, compact: true };
    })();
    focused.current = next.compact !== placedRef.current.compact && document.activeElement === button;
    setPlaced((now) => (now.spot === next.spot && now.compact === next.compact && Math.abs(now.x - next.x) < 0.5 && Math.abs(now.y - next.y) < 0.5 ? now : next));
  }, [span, size]);
  const placedRef = useRef(placed);
  placedRef.current = placed;

  useLayoutEffect(() => {
    if (!focused.current) return;
    focused.current = false;
    span.current?.querySelector("button")?.focus({ preventScroll: true });
  }, [span, placed.compact]);

  useLayoutEffect(() => {
    if (open) {
      held.current = true;
      return;
    }
    if (!held.current) return;
    let frame = 0;
    let frames = 0;
    const release = () => {
      const a = document.activeElement;
      const back = a !== null && a !== document.body && !a.closest("dialog, [popover]");
      // A phone's sheet gives the focus back once it has slid away: up to a second is waited for it.
      if (!back && ++frames < 60) return void (frame = requestAnimationFrame(release));
      held.current = false;
      place();
    };
    frame = requestAnimationFrame(release);
    return () => cancelAnimationFrame(frame);
  }, [open, place, span]);

  useReplace(span, place, deps, words);
  return placed;
}

/** How long typing must pause before the tools are placed again: placing measures the page's words. */
const QUIET_MS = 180;

type Idle = { request(fn: () => void, o: { timeout: number }): number; cancel(id: number): void };
const idle: Idle =
  typeof window !== "undefined" && "requestIdleCallback" in window
    ? { request: (fn, o) => window.requestIdleCallback(fn, o), cancel: (id) => window.cancelIdleCallback(id) }
    : { request: (fn) => window.setTimeout(fn, 0), cancel: (id) => window.clearTimeout(id) };

/**
 * Runs `place` before the first paint and whenever `deps` change (the look, the controls' size), and in
 * the next frame when the page's width changes (the window, the fonts). Typing never places it in the
 * key's own frame (brief I): a key on the page, a change to `words` (the person's words, typed or put in
 * by Suggest an intro) or a change of the page's height only asks for it once typing has paused, when the
 * browser is idle.
 */
function useReplace(span: React.RefObject<HTMLSpanElement | null>, place: () => void, deps: unknown[], words: unknown[]): void {
  useLayoutEffect(() => {
    place();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [place, ...deps]);

  const later = useRef<() => void>(() => {});
  useEffect(() => {
    const page = span.current?.closest("[data-portfolio-home]");
    if (!page) return;
    let frame = 0;
    let timer = 0;
    let waiting = 0;
    const stop = () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
      idle.cancel(waiting);
    };
    const soon = () => {
      stop();
      frame = requestAnimationFrame(place);
    };
    // While its own part's words are being typed (the intro, Get in touch), the tool is hidden, with no
    // move (data-typing, css/bar.css): it has not been placed for the words yet, so it could sit over
    // them. It shows again once it has been.
    const tool = span.current;
    const placed = () => {
      place();
      if (tool) delete tool.dataset.typing;
    };
    const quiet = (e?: Event) => {
      stop();
      if (tool && e?.target instanceof Node && tool.parentElement?.contains(e.target) && !tool.contains(e.target)) tool.dataset.typing = "";
      timer = window.setTimeout(() => (waiting = idle.request(placed, { timeout: 500 })), QUIET_MS);
    };
    later.current = quiet;
    let width = page.getBoundingClientRect().width;
    const seen = new ResizeObserver(() => {
      const w = page.getBoundingClientRect().width;
      if (Math.abs(w - width) < 0.5) return quiet();
      width = w;
      soon();
    });
    seen.observe(page);
    page.addEventListener("input", quiet, true);
    document.fonts?.ready.then(soon).catch(() => {});
    return () => {
      stop();
      later.current = () => {};
      seen.disconnect();
      page.removeEventListener("input", quiet, true);
    };
  }, [span, place]);

  useEffect(() => {
    later.current();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, words);
}

function SuggestIntro(): ReactNode {
  const api = usePortfolioApi();
  const data = usePortfolioData();
  const p = usePopoverOpener("intro");
  const profile = usePortfolioState((s) => s.profile);
  const told = usePortfolioState((s) => s.arrangement.aim ?? "");
  const themeId = usePortfolioState((s) => s.arrangement.themeId);
  const filled = profile.bio.trim().length > 0;
  const size = useBarSize();
  const narrow = useNarrow();
  const span = useRef<HTMLSpanElement>(null);
  const placed = useIntroPlace(span, size, p.open, [themeId], [profile, filled]);
  const picker = useIntroPicker({ profile, told, loaded: data, save: (aim) => api.setAt("arrangement.aim", aim) });

  // Opening it, by the button or by name (`open`), starts the lines. The Popover keeps its contents drawn while it is
  // closed, so they are first drawn when it first opens. Before the browser paints, so nothing is seen of last time.
  const [seen, setSeen] = useState(false);
  const start = useRef(picker.start);
  start.current = picker.start;
  useLayoutEffect(() => {
    if (!p.open) return;
    setSeen(true);
    start.current();
  }, [p.open]);

  function pick(line: string) {
    // Already there: nothing changes, so there is no Undo step to speak of.
    if (line === profile.bio) {
      api.close();
      return api.say("That line is already in your intro.");
    }
    api.change((s) => ({ ...s, profile: { ...s.profile, bio: line } }), "suggested an intro");
    api.close();
    api.say("The line is in your intro. Undo takes it back.");
  }

  // Under a finger the button shows only while the words are being edited (css/bar.css). Safari takes the focus out of
  // them as a button goes down, which hid this one before it came up, so they keep the focus until the click.
  const press = { size, "aria-expanded": p.open, onMouseDown: (e: MouseEvent) => e.preventDefault(), ...p.press };
  return (
    <span
      ref={span}
      className="pe-part-tools"
      data-where="intro"
      data-tools="intro"
      data-spot={placed.spot}
      data-filled={filled ? "" : undefined}
      data-open={p.open ? "" : undefined}
      style={placed.spot === "none" ? undefined : { insetInlineStart: placed.x, insetBlockStart: placed.y, insetInlineEnd: "auto", translate: "none" }}
    >
      <Popover
        isOpen={p.open}
        onOpenChange={p.onOpenChange}
        label={INTRO.button}
        placement="below"
        alignment="end"
        width={narrow ? "100%" : 480}
        padding={4}
        presentation="adaptive"
        content={seen || p.open ? <IntroPicker picker={picker} canClear={told !== ""} onPick={pick} /> : null}
      >
        {/* Where its full name meets words wherever it goes, only the icon: its name stays its label. */}
        {placed.compact ? (
          <IconButton {...press} label={INTRO.button} tooltip={INTRO.button} icon={<Sparkles aria-hidden size={16} strokeWidth={2} />} />
        ) : (
          <Button {...press} label={INTRO.button}>
            <Sparkles aria-hidden size={15} strokeWidth={2} />
            {INTRO.button}
          </Button>
        )}
      </Popover>
    </span>
  );
}

/** The fields of Your links, in the step builder's order and words. */
const LINKS: { path: HomePath; key: "linkedin" | "github" | "website" | "contactEmail"; label: string; placeholder?: string; description?: string; type?: "url" | "email" }[] = [
  { path: "profile.linkedin", key: "linkedin", label: "LinkedIn", placeholder: "linkedin.com/in/your-name", type: "url" },
  { path: "profile.github", key: "github", label: "GitHub", placeholder: "github.com/your-name", type: "url" },
  { path: "profile.website", key: "website", label: "Website", placeholder: "your-name.co.uk", type: "url" },
  { path: "profile.contactEmail", key: "contactEmail", label: "Email", description: "Shown as text, not a link, so it’s harder to scrape.", type: "email" },
];

function YourLinks(): ReactNode {
  const p = usePopoverOpener("links");
  const size = useBarSize();
  const narrow = useNarrow();
  const themeId = usePortfolioState((s) => s.arrangement.themeId);
  const profile = usePortfolioState((s) => s.profile);
  const span = useRef<HTMLSpanElement>(null);
  const [at, setAt] = useState<{ x: number; y: number } | null>(null);
  // Clear of Get in touch's words and of the corner its own toolbar takes (tools/place.ts, placeLinks).
  const place = useCallback(() => {
    const tool = span.current;
    const section = tool?.parentElement;
    const button = tool?.querySelector("button");
    if (!tool || !section || !button) return;
    const b = button.getBoundingClientRect();
    if (b.width === 0) return;
    const bar = size === "md" ? 44 : 36;
    const next = placeLinks(section, tool, { w: b.width, h: b.height }, bar) ?? { x: section.getBoundingClientRect().width - b.width, y: bar + 16 };
    setAt((now) => (now && Math.abs(now.x - next.x) < 0.5 && Math.abs(now.y - next.y) < 0.5 ? now : next));
  }, [size]);
  useReplace(span, place, [themeId], [profile]);
  return (
    <span
      ref={span}
      className="pe-part-tools"
      data-where="contact"
      data-tools="contact"
      style={at ? { insetInlineStart: at.x, insetBlockStart: at.y, insetInlineEnd: "auto", translate: "none" } : undefined}
    >
      <Popover
        isOpen={p.open}
        onOpenChange={p.onOpenChange}
        label="Your links"
        placement="below"
        alignment="end"
        width={narrow ? "100%" : 384}
        padding={4}
        presentation="adaptive"
        content={<LinksPanel />}
      >
        <Button size={size} label="Your links" aria-expanded={p.open} {...p.press}>
          <Link2 aria-hidden size={16} strokeWidth={2.25} />
          Your links
        </Button>
      </Popover>
    </span>
  );
}

/** The links' fields, for the popover (and for a sheet, where Get in touch is not on the page). */
export function LinksPanel(): ReactNode {
  const api = usePortfolioApi();
  const profile = usePortfolioState((s) => s.profile);
  const showLinkedin = usePortfolioState((s) => s.arrangement.header.linkedin);
  const issues = usePortfolioUi((u) => u.issues);
  return (
    <div className="pe-links" data-links-panel>
      <Text type="body" color="secondary">
        How an employer reaches you. They show in Get in touch, shortened to fit.
      </Text>
      {LINKS.map((l) => (
        <div key={l.key} data-path={l.path}>
          <TextInput
            label={l.label}
            isOptional
            type={l.type}
            inputMode={l.type}
            autoComplete={l.type === "email" ? "email" : "url"}
            placeholder={l.placeholder}
            description={l.description}
            value={profile[l.key] ?? ""}
            onChange={(v) => api.setAt(l.path, v)}
            status={issues[l.path] ? { type: "error", message: issues[l.path] } : undefined}
            statusVariant="detached"
            width="100%"
          />
          {l.key === "linkedin" && (
            <div data-path="arrangement.header.linkedin" className="pe-links-switch">
              <Switch
                label="Show LinkedIn on your portfolio"
                size="sm"
                value={showLinkedin}
                onChange={(on) => api.change((s) => ({ ...s, arrangement: { ...s.arrangement, header: { ...s.arrangement.header, linkedin: on } } }), on ? "showed LinkedIn" : "hid LinkedIn")}
              />
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
