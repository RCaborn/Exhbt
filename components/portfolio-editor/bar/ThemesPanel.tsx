"use client";

import "../css/themes-panel.css";
import { useEffect, useRef, type ReactNode } from "react";
import { Lock } from "lucide-react";
import { Text } from "@astryxdesign/core/Text";
import { ThemeChoice } from "@/components/portfolio/ThemeSwatch";
import { Button } from "@/components/ui/Button";
import { themeAmong, type PortfolioTheme } from "@/lib/portfolio-themes";
import { looksBeside } from "@/lib/updates";
import { RefreshLines, useRefreshLines } from "../refresh/editor";
import { usePortfolioApi, usePortfolioData, usePortfolioState, usePortfolioUi } from "../runtime";
import { HeldNotice, LookList, lookName, useWear } from "./LookMenu";

/*
 * Choosing a theme, with the new themes on (decision 0047). Nothing here is saved until the person says so: a press puts
 * the theme on the page behind the menu for them alone (`previewLook`), and "Use Plate" saves it. An account from before
 * keeps its looks under "Earlier looks", chosen the same way.
 *
 * With "Refresh your page" on (decision 0055), its own line shows the new themes their plan has, on their page. So each is
 * here once: the grid has only those that come with another plan. Where their plan has none but the one they are in, as on
 * Free, there is no such line, and the grid has them all with theirs ticked.
 */

/** Puts the sheet that holds the menu back at its top. The bar's popover doesn't move for the focus. */
function toTop(menu: HTMLElement | null): void {
  const sheet = menu?.closest("dialog");
  for (let el = menu; el && sheet?.contains(el); el = el.parentElement) if (el.scrollTop > 0) el.scrollTop = 0;
}

export function ThemesPanel({ shown }: { shown: PortfolioTheme }): ReactNode {
  const { lookSets, locks, newThemes } = usePortfolioData().builder;
  const saved = usePortfolioState((s) => s.arrangement.themeId);
  const api = usePortfolioApi();
  const wear = useWear();
  const lock = locks[shown.look];
  const mine = shown.id === saved;
  const earlier = lookSets.includes("earlier");
  const lines = useRefreshLines();
  // Over what there is to try: the grid, or the earlier looks where that is all there is.
  const lead = (
    <Text type="body" color="secondary" className="pe-look-lead">
      Try one on your page. Only you see it until you use it.
    </Text>
  );
  const listed = lines && looksBeside(newThemes, locks, saved).length > 0 ? newThemes.filter((t) => locks[t.look]) : newThemes;

  // The menu opens on the look they have. Left alone, Astryx's popover goes to its first control, so the ring would be on
  // the first theme whatever they wear; it leaves the keyboard where it is once it is on something inside.
  const panel = useRef<HTMLDivElement>(null);
  const open = usePortfolioUi((u) => u.sheet === "look");
  useEffect(() => {
    if (!open) return;
    const frame = requestAnimationFrame(() => {
      panel.current?.querySelector<HTMLElement>("[data-autofocus]")?.focus({ preventScroll: true });
      // The refresh's lines are at the top of it. In a short window a sheet has gone down to the look they have.
      if (lines) toTop(panel.current);
    });
    return () => cancelAnimationFrame(frame);
  }, [open, lines]);

  const look = (t: PortfolioTheme) => {
    api.previewLook(t.id === saved ? null : t.id);
    if (t.id === saved) return api.say(`Back to ${lookName(t)}, your own.`);
    api.say(locks[t.look] ? `Previewing ${lookName(t)}. It comes with ${locks[t.look]!.planName}, and is not saved.` : `Previewing ${lookName(t)}. It is not saved yet.`);
  };

  return (
    <div ref={panel} className="pe-look" data-look-menu data-themes-menu>
      <RefreshLines />
      {listed.length > 0 && lead}
      <HeldNotice />
      {listed.length > 0 && (
        <fieldset className="pe-themes">
          <legend className="sr-only">Themes</legend>
          {listed.map((t) => {
            const held = locks[t.look];
            return (
              <label key={t.id} className="pe-theme" data-look-option={t.look} data-locked={held ? "true" : undefined}>
                <ThemeChoice group="pe-theme" id="pe-theme" theme={t} checked={shown.id === t.id} onPick={() => look(t)} />
                <span className="pe-theme-name">{t.name}</span>
                {held && (
                  <span className="pe-theme-lock">
                    <Lock aria-hidden size={11} strokeWidth={2.5} />
                    <span className="sr-only">comes with </span>
                    {held.planName}
                  </span>
                )}
              </label>
            );
          })}
        </fieldset>
      )}
      {/* Where no swatch is chosen, the menu opens here, on the look they have. */}
      <div className="pe-theme-chosen" data-theme-chosen={shown.id} {...(listed.some((t) => t.id === shown.id) ? {} : { tabIndex: -1, "data-autofocus": true })}>
        <p>
          <b>{lookName(shown)}</b>
          <span>{lock ? `Comes with ${lock.planName}.` : shown.set === "earlier" ? `Earlier look. ${shown.blurb}` : shown.blurb}</span>
        </p>
        {mine ? (
          <span className="pe-theme-on">On your page</span>
        ) : (
          <span className="pe-bar-end">
            {!lock && (
              <Button size="sm" variant="primary" onClick={() => wear(shown)}>
                {`Use ${shown.name}`}
              </Button>
            )}
            <Button size="sm" onClick={() => look(themeAmong(newThemes, saved) ?? shown)}>
              Back to yours
            </Button>
          </span>
        )}
      </div>
      {earlier && (
        <details className="pe-earlier" open={shown.set === "earlier" || undefined}>
          <summary>Earlier looks</summary>
          {listed.length === 0 && lead}
          <LookList shown={shown} onPick={look} />
        </details>
      )}
    </div>
  );
}
