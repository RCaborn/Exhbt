"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { PortfolioHome } from "@/components/portfolio/PortfolioHome";
import type { PortfolioPerson } from "@/components/portfolio/PortfolioPage";
import { themeStyle } from "@/components/portfolio/themeFonts";
import { portfolioHost } from "@/lib/hosts";
import type { HomeProject } from "@/lib/portfolio-home";
import type { SectionKey, Tiles } from "@/lib/portfolio-layout";
import { DEFAULT_THEME, PORTFOLIO_THEMES } from "@/lib/portfolio-themes";
import { Preview } from "./Preview";

/** How many looks to offer: the first ones in the list, which is in plan order (decision 0012). */
const LOOKS_SHOWN = 8;

/** The name the page in the frame takes while it melts into the next look; app/globals.css draws the melt. */
const MELT = "home-look";

/**
 * The home page's portfolio, with the looks to try on it: the real `PortfolioHome` with the example
 * portfolio's page (lib/exhbt.ts), in a browser frame at its address, and a radio group of looks above it
 * that restyles the page (the same `themeStyle` variables a live portfolio uses). The looks are read from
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
    <div>
      {/* The looks sit above the picture, so they stay put whatever the page under them does (a
          heading face can wrap the name to two lines). One row: on a phone it scrolls sideways
          inside itself, so the picture stays in the first screen. */}
      <fieldset className="min-w-0">
        <legend className="mb-1 text-[0.875rem] font-semibold text-graphite">Try a look</legend>
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
          {looks.map((t) => {
            const v = themeStyle(t) as Record<string, string>;
            return (
              <label key={t.id} className="relative shrink-0 cursor-pointer">
                <input type="radio" name="home-look" value={t.id} checked={t.id === chosen} onChange={() => choose(t.id)} className="peer sr-only" />
                <span className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line bg-surface py-1 pr-3.5 pl-1.5 text-[0.875rem] font-medium whitespace-nowrap text-ink peer-checked:border-ink peer-checked:bg-ink peer-checked:text-white peer-focus-visible:outline-[3px] peer-focus-visible:outline-offset-2 peer-focus-visible:outline-jade peer-focus-visible:outline-solid hover:border-ink">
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
        </div>
      </fieldset>
      <div className="relative mt-4">
        {floor}
        {/* Placed too, and after the floor, so the frame, its shadow and the note are drawn over it. */}
        <div className="relative">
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
          {children}
        </div>
      </div>
    </div>
  );
}
