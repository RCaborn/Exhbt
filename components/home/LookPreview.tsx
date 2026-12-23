"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { PortfolioHome } from "@/components/portfolio/PortfolioHome";
import type { PortfolioPerson } from "@/components/portfolio/PortfolioPage";
import { lookAttrs, themeStyle } from "@/components/portfolio/themeFonts";
import { portfolioHost } from "@/lib/hosts";
import type { HomeProject } from "@/lib/portfolio-home";
import type { SectionKey, Tiles } from "@/lib/portfolio-layout";
import { DEFAULT_THEME, PORTFOLIO_THEMES } from "@/lib/portfolio-themes";
import { Dock, DOCKED, OVERHANG } from "./Dock";
import { Preview } from "./Preview";

/** How many looks to offer: the first ones in the list, which is in plan order (decision 0012). */
const LOOKS_SHOWN = 8;

/** Brings a look half out of the dock's row whole into it. It scrolls the row alone: scrollIntoView could move the page. */
function wholeInRow(chip: HTMLElement | null) {
  const row = chip?.closest("fieldset")?.parentElement;
  if (!chip || !row) return;
  const [c, r] = [chip.getBoundingClientRect(), row.getBoundingClientRect()];
  row.scrollLeft += Math.max(0, c.right - r.right + 6) - Math.max(0, r.left - c.left + 6);
}

/** The name the page in the frame takes while it melts into the next look; app/globals.css draws the melt. */
const MELT = "home-look";

/**
 * The home page's portfolio, with the looks to try on it: the real `PortfolioHome` with the example
 * portfolio's page (lib/exhbt.ts), in a browser frame at its address, and a radio group of looks in a glass
 * dock over it (Dock, decision 0043) that restyles the page (the same `themeStyle` variables a live
 * portfolio uses). The looks are read from
 * `PORTFOLIO_THEMES` by position and drawn from `themeStyle`, so a change to the list or its shape
 * doesn't need this file to change. `checksNote` is passed on to the page, which draws it above the tick of
 * the best piece of work, and `labelNote` ends the picture's label, which screen readers read: the demo's
 * notes that its person is real and the rest is made up.
 *
 * It is the hero's picture (decision 0033, beat one: the product in the first screen), on white with the
 * caller's `floor` under its lower part and the caller's note (`children`) under it, and the
 * only portfolio on Home: e2e/portfolio-parity.spec.ts compares it against golden copies in each look,
 * so the frame's width and zoom, the page's props and the radios' markup (a label round an
 * `input[name=home-look]`) stay as they are. The radios are the page's own, not Astryx's, for that reason.
 *
 * Choosing a look melts the page into it (decision 0035): the browser's View Transitions lay the page in
 * the new look in the frame and fade a picture of the old look off it, in --duration-medium. The radio
 * answers at once, and only the page inside the frame melts. The looks are not all the same height, so
 * from the first choice the window keeps the height it had: a taller look is cut at the window's foot and
 * a shorter one shows its own ground below, as a browser window would. So the frame's box is the same in
 * every look, before, during and after a melt, and nothing under the picture moves. When the window's
 * width changes (a phone turned on its side, a browser made narrower) it lets the height go, the page
 * takes its own height at the new width, and the next choice holds that one. On paper the window takes
 * the page's own height (Preview), so a printout has no band of the look's ground under the page. Without View
 * Transitions, or with reduced motion asked for (the site's CSS rule for it does not reach them), the
 * look changes at once.
 */
export function LookPreview({
  person,
  projects,
  tiles,
  sections,
  checksNote,
  labelNote,
  floor,
  children,
}: {
  person: PortfolioPerson;
  projects: HomeProject[];
  tiles: Tiles;
  sections: SectionKey[];
  /** PortfolioHome's note above the best piece of work's tick, passed on (the demo's). */
  checksNote: string;
  labelNote: string;
  /** A ground under the frame, placed by the caller from the top of the frame's row (Home's floor). */
  floor?: ReactNode;
  /** What lies under the frame, on the floor (Home's note). */
  children?: ReactNode;
}) {
  const looks = PORTFOLIO_THEMES.slice(0, LOOKS_SHOWN);
  // The look chosen, which the radios show at once, and the look the page is drawn in, which melts into it.
  const [chosen, setChosen] = useState(DEFAULT_THEME.id);
  const [id, setId] = useState(DEFAULT_THEME.id);
  const theme = looks.find((t) => t.id === id) ?? DEFAULT_THEME;
  const page = useRef<HTMLDivElement>(null);
  const melts = useRef(0);
  // The window's height, held from the first choice until the width changes (above).
  const [height, setHeight] = useState<number>();
  useEffect(() => {
    if (height === undefined) return;
    const width = innerWidth;
    const free = () => innerWidth !== width && setHeight(undefined);
    addEventListener("resize", free);
    return () => removeEventListener("resize", free);
  }, [height]);

  function choose(next: string) {
    setChosen(next);
    const el = page.current;
    if (el && height === undefined) setHeight(el.getBoundingClientRect().height);
    if (!el || typeof document.startViewTransition !== "function" || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setId(next);
      return;
    }
    // The page takes the name only while it melts, and a newer choice ends this melt at once.
    const melt = ++melts.current;
    const done = () => {
      if (melts.current === melt) el.style.viewTransitionName = "";
    };
    el.style.viewTransitionName = MELT;
    try {
      const t = document.startViewTransition(() => flushSync(() => setId(next)));
      t.finished.then(done, done);
      t.ready.catch(() => {});
      t.updateCallbackDone.catch(() => {});
    } catch {
      done();
      setId(next);
    }
  }
  return (
    <div className="relative">
      {floor}
      {/* Placed too, and after the floor, so the frame, its shadow and the note are drawn over it. */}
      <div className="relative">
        <div className={DOCKED}>
          {/* The looks float over the picture they change, so its colours pass behind them (Dock). */}
          {/* The margin is how high the dock may float: below the person's name and headline, so it never covers them. */}
          {/* From lg to xl the eight fit only without the words "Try a look"; the legend still says them. */}
          <Dock name="home-dock" overDark={lookAttrs(theme)["data-dark"] !== undefined} label={<span aria-hidden>Try a look</span>} labelClassName="lg:max-xl:hidden" className="mt-70 sm:max-lg:mt-88">
            <fieldset className="flex shrink-0 gap-1">
              <legend className="sr-only">Try a look</legend>
              {looks.map((t) => {
                const v = themeStyle(t) as Record<string, string>;
                return (
                  <label key={t.id} className="relative shrink-0 cursor-pointer">
                    <input type="radio" name="home-look" value={t.id} checked={t.id === chosen} onChange={(e) => {
                        wholeInRow(e.currentTarget.parentElement);
                        choose(t.id);
                      }} className="peer sr-only" />
                    <span className="inline-flex min-h-11 items-center gap-2 rounded-full py-1 pr-3.5 pl-1.5 lg:max-xl:pr-2.5 text-[0.875rem] font-medium whitespace-nowrap text-ink peer-checked:bg-ink peer-checked:text-white peer-checked:hover:bg-ink peer-focus-visible:outline-[3px] peer-focus-visible:outline-offset-1 peer-focus-visible:outline-jade peer-focus-visible:outline-solid hover:bg-ink/6">
                      <span
                        aria-hidden
                        className="inline-flex size-8 items-center justify-center rounded-full border border-line text-[0.7rem] font-semibold"
                        style={{ background: v["--band-bg"], color: v["--band-text"], fontFamily: v["--font-display"] }}
                      >
                        Aa
                      </span>
                      {t.name}
                    </span>
                  </label>
                );
              })}
            </fieldset>
          </Dock>
          <div className={`min-w-0 ${OVERHANG}`}>
            <Preview
              url={portfolioHost(person.username ?? "name")}
              label={`The home page of ${person.name}'s exhbt, in the ${theme.name} look: the name and headline, then the best piece of work. ${labelNote}`}
              // Smaller on a phone too, so the band, where a look shows most, is in view.
              className="[zoom:0.62] sm:[zoom:0.75] lg:[zoom:0.7]"
              shadow="work"
              windowRef={page}
              windowStyle={{ height, background: theme.palette.ground }}
            >
              <PortfolioHome person={person} theme={theme} projects={projects} featuredId={null} sections={sections} tiles={tiles} checksNote={checksNote} />
            </Preview>
          </div>
        </div>
        {children}
      </div>
    </div>
  );
}
