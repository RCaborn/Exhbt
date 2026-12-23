"use client";

import { Lock } from "lucide-react";
import { ThemeChoice } from "@/components/portfolio/ThemeSwatch";
import { Button } from "@/components/ui/Button";
import { UpgradePrompt } from "@/components/site/UpgradePrompt";
import { themeAmong } from "@/lib/portfolio-themes";
import { Held, LookCards, PagePicture, type LookStep } from "./StepLook";

/**
 * Step 2, Your look, with the new themes on (decision 0047). A press puts a theme on the preview beside the steps and saves
 * nothing; "Use Plate" saves it. An account from before the new themes keeps its looks under "Earlier looks".
 */
export function StepTheme({ themes, picked, saved, onPick, onUse, earlier, locks, savedButLocked, page, ready }: LookStep & { saved: string; onUse: () => void; earlier: boolean }) {
  const current = themeAmong(themes, picked) ?? themes[0]!;
  const lock = locks[current.look];
  const old = current.set === "earlier";
  return (
    <div data-themes-step>
      <p className="text-graphite">Press one to try it on your page. Nothing changes for anyone else until you use it.</p>
      <Held name={savedButLocked} />
      <div role="radiogroup" aria-labelledby="step-heading" className="mt-6 grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-4">
        {themes.map((t) => {
          const held = locks[t.look];
          return (
            <label key={t.id} className="group relative block cursor-pointer" data-theme-option={t.id} data-locked={held ? "true" : undefined}>
              <ThemeChoice group="themeId" id="step" theme={t} checked={current.id === t.id} onPick={() => onPick(t.id)} disabled={!ready} className="!h-20" />
              <span className="mt-3 block font-semibold">{t.name}</span>
              {held && (
                <span className="mt-0.5 inline-flex items-center gap-1 text-[0.8125rem] text-graphite">
                  <Lock aria-hidden size={12} strokeWidth={2.5} />
                  <span className="sr-only">comes with </span>
                  {held.planName}
                </span>
              )}
            </label>
          );
        })}
      </div>
      {/* On a narrow window the preview is under the steps, out of sight, so the page being tried is drawn here too. */}
      <div className="mt-6 lg:hidden">
        <PagePicture theme={current} page={page} />
      </div>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t border-line pt-5" data-theme-chosen={current.id}>
        <p>
          <span className="block text-[1.0625rem] font-semibold">{current.variant ? `${current.name}, ${current.variant.name}` : current.name}</span>
          <span className="text-graphite">{old ? `Earlier look. ${current.blurb}` : current.blurb}</span>
        </p>
        {current.id === saved ? (
          <span className="text-graphite">On your page</span>
        ) : (
          <span className="flex flex-wrap gap-2">
            {!lock && (
              <Button variant="primary" onClick={onUse} disabled={!ready}>
                {`Use ${current.name}`}
              </Button>
            )}
            <Button onClick={() => onPick(saved)}>Back to yours</Button>
          </span>
        )}
      </div>
      {lock && <UpgradePrompt className="mt-4" reason={lock.reason} upgradeTo={lock.upgradeTo} primary={false} />}
      {earlier && (
        <details className="mt-8 border-t border-line pt-5" open={old || undefined}>
          <summary id="earlier-looks" className="cursor-pointer text-[1.0625rem] font-semibold">
            Earlier looks
          </summary>
          <LookCards current={current} onPick={onPick} locks={locks} page={page} ready={ready} labelledBy="earlier-looks" className="mt-5" />
        </details>
      )}
    </div>
  );
}
