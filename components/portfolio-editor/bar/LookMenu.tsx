"use client";

import dynamic from "next/dynamic";
import type { CSSProperties, ReactNode } from "react";
import { Lock } from "lucide-react";
import { Banner } from "@astryxdesign/core/Banner";
import { RadioList, RadioListItem } from "@astryxdesign/core/RadioList";
import { Text } from "@astryxdesign/core/Text";
import { fontFamily } from "@/components/portfolio/themeFonts";
import { Button } from "@/components/ui/Button";
import { PAYMENTS_NOT_OPEN } from "@/lib/payments";
import { FONTS, PORTFOLIO_THEMES, themeAmong, variantsOf, type LookId, type PortfolioTheme } from "@/lib/portfolio-themes";
import { byName } from "@/lib/refresh-back";
import { onUnlisted } from "@/app/(app)/portfolio/steps";
import { useShownLook } from "../home";
import { usePortfolioApi, usePortfolioData, usePortfolioState, usePortfolioUi } from "../runtime";
import { wear } from "../tiles/first";

/** The new themes' menu comes down only where they are offered (decision 0047). */
const ThemesPanel = dynamic(() => import("./ThemesPanel").then((m) => m.ThemesPanel));

/*
 * The Look menu (decision 0031, "What is edited where": Look and colourway). A list, not pictures: the
 * page behind it is the preview. Each look by name, its two faces named in their own type, the look in
 * brief as three dots of its colours, and for a locked look the plan it comes with. The shown look's
 * colourways sit under it as swatches to pick.
 *
 * An open look applies at once (`change`, with an Undo step) and the page restyles behind the menu. A
 * locked look is only previewed (`previewLook`), with a line under the bar saying so; it is never saved
 * and never in "See as a visitor". The look menu is Astryx's RadioList; the swatches are the one part
 * Astryx has no control for, so they are plain radios drawn with its tokens (css/bar.css).
 *
 * With the new themes on (decision 0047), the menu is ThemesPanel.tsx, where nothing is saved until the person says so.
 */

/** What the swatches under a look are called, as the step builder words them. */
const SWATCH_LABEL: Partial<Record<LookId, string>> = { classic: "Your accent", studio: "Your colour", bloom: "Your pastel" };

/** A look's full name with its colourway, as Undo and the preview line say it. */
export const lookName = (t: PortfolioTheme) => (t.variant ? `${t.name}, ${t.variant.name}` : t.name);
/** What Undo calls a change of look. */
export const lookStep = (t: PortfolioTheme) => `changed the look to ${lookName(t)}`;

/** The saved look, when it is in none of the lists they are offered: the switch is off and their page is on a new theme. */
function useUnlisted(): PortfolioTheme | null {
  const { lookSets, newThemes } = usePortfolioData().builder;
  const saved = themeAmong(newThemes, usePortfolioState((s) => s.arrangement.themeId));
  return saved && !lookSets.includes(saved.set) ? saved : null;
}

/** Saves a look and ends any preview. It is a step for Undo, unless the look before it is one they couldn't choose again. */
export function useWear(): (t: PortfolioTheme) => void {
  const api = usePortfolioApi();
  const unlisted = useUnlisted();
  const data = usePortfolioData();
  return (t) => {
    // Any tiles it hangs are one step for Undo with the look.
    api.change((s) => byName(s, wear(s, t, data)), unlisted ? undefined : lookStep(t));
    api.previewLook(null);
  };
}

/** Picks a look (or a colourway): applies it when the plan has it, previews it when not. */
function usePick(): (t: PortfolioTheme) => void {
  const api = usePortfolioApi();
  const wear = useWear();
  const { locks } = usePortfolioData().builder;
  const saved = usePortfolioState((s) => s.arrangement.themeId);
  return (t) => {
    if (locks[t.look]) {
      api.previewLook(t.id);
      api.say(`Previewing ${lookName(t)}. It comes with ${locks[t.look]!.planName}, and is not saved.`);
      return;
    }
    if (t.id === saved) return api.previewLook(null);
    wear(t);
  };
}

/** The menu's contents: the same in the bar's popover and, on a narrow window, in a sheet. */
export function LookPanel(): ReactNode {
  const shown = useShownLook();
  return usePortfolioData().builder.lookSets.includes("new") ? <ThemesPanel shown={shown} /> : <LooksPanel shown={shown} />;
}

function LooksPanel({ shown }: { shown: PortfolioTheme }): ReactNode {
  const pick = usePick();
  const unlisted = useUnlisted();
  return (
    <div className="pe-look" data-look-menu>
      <Text type="body" color="secondary" className="pe-look-lead">
        Colours, type and layout, on your exhbt and on every project. Your words and projects stay the same in every look.
      </Text>
      <HeldNotice />
      {unlisted && <Banner status="info" title={onUnlisted(unlisted)} data-testid="look-unlisted" />}
      <LookList shown={shown} onPick={pick} />
    </div>
  );
}

/** A look they chose on a plan they are no longer on: it is kept, and comes back with the plan. */
export function HeldNotice(): ReactNode {
  const { builder, refresh } = usePortfolioData();
  const { savedButLocked, initial } = builder;
  // Not once they have used another since the page was opened: that one is kept in its place.
  const another = usePortfolioState((s) => s.arrangement.themeId) !== initial.arrangement.themeId;
  if (!savedButLocked || (another && refresh !== undefined)) return null;
  return (
    <Banner
      status="info"
      title={`Your saved look, ${savedButLocked}, comes with a plan you are not on now`}
      description="Your exhbt shows the default until you are back on it, then it returns."
      data-testid="look-held"
    />
  );
}

/** The earlier looks, one to a row, the shown one with its colourways under it. */
export function LookList({ shown, onPick }: { shown: PortfolioTheme; onPick: (t: PortfolioTheme) => void }): ReactNode {
  const { locks } = usePortfolioData().builder;
  return (
    <RadioList
      label="Looks"
      isLabelHidden
      value={shown.look}
      onChange={(look) => {
        const base = PORTFOLIO_THEMES.find((t) => t.look === look);
        if (base) onPick(base);
      }}
    >
      {PORTFOLIO_THEMES.map((base) => {
        const lock = locks[base.look];
        const on = shown.look === base.look;
        const t = on ? shown : base;
        const variants = variantsOf(base.look);
        return (
          <RadioListItem
            key={base.look}
            value={base.look}
            align="start"
            data-look-option={base.look}
            data-locked={lock ? "true" : undefined}
            label={
              <span className="pe-look-name">
                {base.name}
                {lock && (
                  <span className="pe-look-lock" aria-hidden>
                    <Lock size={12} strokeWidth={2.5} />
                    {lock.planName}
                  </span>
                )}
                {lock && <span className="sr-only">(comes with {lock.planName})</span>}
              </span>
            }
            description={
              <>
                <Faces theme={base} />
                <span className="pe-look-blurb">{base.blurb}</span>
                {on && variants.length > 1 && <Colourways look={base.look} shown={t} variants={variants} onPick={onPick} />}
              </>
            }
            endContent={<Dots theme={t} />}
          />
        );
      })}
    </RadioList>
  );
}

/** The look's two faces, each named in its own type. */
function Faces({ theme }: { theme: PortfolioTheme }): ReactNode {
  const { display, body } = theme.type;
  // A look's faces are its data: drawn in their own family, which no token holds.
  const face = (k: typeof display) => (
    <span className="pe-look-face" style={{ fontFamily: fontFamily(k) }}>
      {FONTS[k].label}
    </span>
  );
  return (
    <span className="pe-look-faces">
      {face(display)}
      {body !== display && <> and {face(body)}</>}
    </span>
  );
}

/** The look in brief: its signature surface, its text and its accent, as three dots. Decorative. */
function Dots({ theme }: { theme: PortfolioTheme }): ReactNode {
  return (
    <span aria-hidden className="pe-look-dots">
      {[theme.bg, theme.text, theme.accent].map((c, i) => (
        <span key={i} className="pe-look-dot" style={{ "--pe-dot": c } as CSSProperties} />
      ))}
    </span>
  );
}

/** A look's colourways, as swatches to pick (radios, one name for the group). */
function Colourways({ look, shown, variants, onPick }: { look: LookId; shown: PortfolioTheme; variants: PortfolioTheme[]; onPick: (t: PortfolioTheme) => void }): ReactNode {
  const name = SWATCH_LABEL[look] ?? "Colour";
  return (
    <fieldset className="pe-swatches" data-colourways={look}>
      <legend className="sr-only">{`${shown.name}: ${name}`}</legend>
      <span aria-hidden className="pe-swatches-label">
        {name}
      </span>
      {variants.map((v) => (
        <label key={v.id} className="pe-swatch" title={v.variant!.name} data-variant-option={v.id}>
          <input type="radio" name={`pe-colourway-${look}`} value={v.id} checked={shown.id === v.id} onChange={() => onPick(v)} />
          <span aria-hidden className="pe-swatch-dot" style={{ "--pe-dot": v.variant!.swatch } as CSSProperties} />
          <span className="sr-only">{v.variant!.name}</span>
        </label>
      ))}
    </fieldset>
  );
}

/**
 * The line under the bar while a look is only previewed: what it is, and the ways out. Nothing is saved while it shows.
 * A locked one names the plan it comes with; while nobody can pay it says so, and its way to the plans is the page that
 * compares them, not Billing, where there is nothing to buy. One their plan has can be used from here.
 */
export function PreviewNotice(): ReactNode {
  const previewing = usePortfolioUi((u) => u.previewing);
  const { builder, paymentsOpen } = usePortfolioData();
  const { locks } = builder;
  const api = usePortfolioApi();
  const wear = useWear();
  // While the menu is open the same two buttons are in it, beside the themes.
  const choosing = usePortfolioUi((u) => u.sheet === "look");
  const t = themeAmong(builder.newThemes, previewing);
  if (!t) return null;
  const lock = locks[t.look];
  const open = paymentsOpen === true;
  // On a plan with no public page there are no visitors to see anything.
  const said = builder.plan.isPublic ? "Only you see this preview. It is not saved, and visitors see your own look." : "Only you see this preview. It is not saved.";
  return (
    <div data-look-preview={t.id}>
      <Banner
        status="info"
        container="section"
        title={lock ? `Preview of ${lookName(t)}, comes with ${lock.planName}` : `Preview of ${lookName(t)}`}
        description={open || !lock ? said : `${said} ${PAYMENTS_NOT_OPEN}`}
        endContent={
          choosing && !lock ? undefined : (
            <span className="pe-bar-end">
              {lock ? (
                <Button href={open ? "/account/billing" : "/pricing"} size="sm">
                  {open ? "See plans" : "Compare plans"}
                </Button>
              ) : (
                <Button size="sm" variant="primary" onClick={() => wear(t)}>
                  {`Use ${t.name}`}
                </Button>
              )}
              <Button size="sm" onClick={() => api.previewLook(null)}>
                Back to yours
              </Button>
            </span>
          )
        }
      />
    </div>
  );
}
