"use client";

import { useEffect, useState, type ReactNode } from "react";
import { usePortfolioApi, usePortfolioData, usePortfolioState, usePortfolioUi } from "../runtime";
import { SHOW_GUIDE } from "./strip-cookie";
import { useBarSize, useNarrow } from "./hooks";
import { STRIP, StripView, allDone, factsOf, onlyYouOf, stepShown, writeStripHidden } from "./strip";

export { STRIP };

/*
 * The first minute (decision 0031, "A new student" and "Data": first run). Under the bar, in app chrome,
 * a strip that tells a stranger what this page is, what to do now and what comes next, in three steps:
 *   1. Account, done: signing up was the first step, so the strip starts one in (decision 0033, G5);
 *   2. Your Exhbt, about a minute: the name, a one-line headline, a photo (optional) and a look, each one
 *      going to its field or opening its menu, and ticked when done. Two presses sit under those, and are
 *      not ticks: see the page as an employer would, and that it saves as you type (decision 0035);
 *   3. Your first project: it goes to the band ("Your best project goes here") or the Add tile.
 * "Skip to your first project" is there from the start; "Hide this" is kept for this person in a cookie the
 * server reads (STRIP_COOKIE). "Show the guide" in More clears it. The strip shows until the steps are done,
 * or until it is hidden, unless the guide is asked for again. On a narrow window it is one line, "Step 2 of 3", with Next.
 *
 * The steps, their words and what ticks them are data (STRIP, in strip.tsx), and the strip is drawn there
 * with no hooks, so the loading view draws the same strip and nothing moves when the editor arrives.
 */

export function FirstRun(): ReactNode {
  const api = usePortfolioApi();
  const data = usePortfolioData();
  const narrow = useNarrow();
  const size = useBarSize();
  const visitor = usePortfolioUi((u) => u.visitor);
  const name = usePortfolioState((s) => s.profile.name);
  const headline = usePortfolioState((s) => s.profile.headline);
  const themeId = usePortfolioState((s) => s.arrangement.themeId);
  const [firstLook] = useState(themeId);
  // Opening the Look menu counts as choosing: on Free there is one look, and keeping it is a choice too.
  const lookOpen = usePortfolioUi((u) => u.sheet === "look");
  const [lookSeen, setLookSeen] = useState(false);
  useEffect(() => {
    if (lookOpen) setLookSeen(true);
  }, [lookOpen]);
  // Hidden by "Hide this" before: the server read its cookie (STRIP_COOKIE), so the strip never draws.
  const [hidden, setHidden] = useState(Boolean(data.stripHidden));
  const [forced, setForced] = useState(false);
  const [skipped, setSkipped] = useState(false);
  const [viewing, setViewing] = useState<number | null>(null);
  useEffect(() => {
    const show = () => {
      setHidden(false);
      setForced(true);
      setSkipped(false);
      setViewing(null);
    };
    window.addEventListener(SHOW_GUIDE, show);
    return () => window.removeEventListener(SHOW_GUIDE, show);
  }, []);

  const facts = factsOf(data, { name, headline, themeId }, lookSeen || themeId !== firstLook);
  // A visitor's page has no strip over it. Hidden, or finished, stays hidden until Show the guide.
  if (visitor || ((hidden || allDone(facts)) && !forced)) return null;

  const current = viewing ?? stepShown(facts, skipped);
  const on = {
    api,
    hide: () => {
      writeStripHidden(data.owner);
      setHidden(true);
      setForced(false);
      api.say("The steps are hidden. Show the guide, in More, brings them back.");
    },
    skip: () => {
      setSkipped(true);
      setViewing(STRIP.steps.length - 1);
    },
    view: (i: number) => setViewing(i),
  };
  return <StripView facts={facts} current={current} narrow={narrow} size={size} onlyYou={onlyYouOf(data)} on={on} />;
}
