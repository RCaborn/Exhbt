"use client";

import { useState, type ReactNode } from "react";
import type { PortfolioData } from "@/app/(app)/portfolio/load";
import { again } from "@/components/exhbt-editor/again";
import { looksFor } from "@/lib/updates";
import { usePortfolioData, useRuntime, type Runtime } from "../runtime";
import { unsay, useAnswers } from "./answers";
import { hereOf, onTrying, TRYING } from "./here";

/*
 * The view a new look is tried on in (./Compare.tsx), fetched when somebody asks for it and not before, so nobody's editor
 * is heavier for it. A fetch that fails is said in a message: it is nothing the editor can't do without.
 */

const withGraph = ({ builder, visitor }: PortfolioData) => [...builder.projects, ...visitor.published].some((p) => p.tile?.graph || p.tile?.sketch);

/** The view, and what draws its tiles' graphs for a page that has one. The browser keeps both, so a second time is at once. */
async function fetchView(data: PortfolioData): Promise<ReactNode> {
  const [{ Compare }, tiles] = await again(() => Promise.all([import("./Compare"), withGraph(data) ? import("@/components/portfolio/tiles/tile-graph") : null]));
  return <Compare draw={tiles?.drawTile} />;
}

/** Whether the view is open on its entry, so that closing it takes the browser back off that. */
let entered = false;

/** The browser is on the view's entry, and the view is about to open. */
function enter(): void {
  entered = true;
  addEventListener("popstate", () => (entered = false), { once: true });
}

/** Gives the view an entry, unless the browser is on one already. */
function enterHistory(): void {
  keepMark();
  if (!onTrying()) history.pushState({ ...history.state, [TRYING]: true }, "", location.href);
  enter();
}

let keeping = false;
/** Next writes its own state over an entry when a save is answered. The view's keeps its mark, or a reload and the browser's Forward wouldn't know it. */
function keepMark(): void {
  if (keeping) return;
  keeping = true;
  const write = history.replaceState;
  history.replaceState = function (state, ...rest) {
    write.call(history, onTrying() ? { ...state, [TRYING]: true } : state, ...rest);
  };
}

/** Takes the view's entry back out, unless Back already has. Done when the browser has gone back. */
export function leaveHistory(): Promise<void> {
  if (!entered) return Promise.resolve();
  return new Promise((done) => {
    const over = () => {
      clearTimeout(timer);
      removeEventListener("popstate", over);
      done();
    };
    const timer = setTimeout(over, 500);
    addEventListener("popstate", over);
    history.back();
  });
}

/** Opens the view for the browser's Forward, which has come to its entry again. False: there is nothing to try on, or it can't be fetched. */
export async function reopen(rt: Runtime, data: PortfolioData): Promise<boolean> {
  const { newThemes, locks } = data.builder;
  const { themeId } = rt.state.get().arrangement;
  if (!looksFor(newThemes, locks).some((t) => t.id !== themeId)) return false;
  const view = await fetchView(data);
  // They have gone on again while it was on its way.
  if (!onTrying() || rt.ui.get().sheet === "refresh") return true;
  unsay();
  enterHistory();
  hereOf(rt).set((h) => ({ ...h, view }));
  rt.api.open("refresh");
  return true;
}

/** For the two ways in, the offer's "Show me" and the Look menu's line: `show` opens the view (`TryLooks`, ./editor.tsx, draws it), and `opening` while its code is on its way. */
export function useShowLooks(): { show(pressed: HTMLElement): void; opening: boolean } {
  const rt = useRuntime();
  const data = usePortfolioData();
  const { failed } = useAnswers();
  const [opening, setOpening] = useState(false);
  const show = async (pressed: HTMLElement) => {
    if (opening) return;
    setOpening(true);
    let view: ReactNode;
    try {
      view = await fetchView(data);
    } catch {
      return failed();
    } finally {
      setOpening(false);
    }
    // They have put the offer away, or closed the menu, while it was on its way, or the other way in has opened it.
    if (!pressed.isConnected || rt.ui.get().sheet === "refresh") return;
    // A message still there would lie over the view's buttons.
    unsay();
    enterHistory();
    hereOf(rt).set((h) => ({ ...h, view }));
    rt.api.open("refresh", pressed);
  };
  return { show: (pressed) => void show(pressed), opening };
}
