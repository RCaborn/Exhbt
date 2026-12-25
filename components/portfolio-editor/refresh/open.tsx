"use client";

import { useState, type MouseEvent, type ReactNode } from "react";
import type { PortfolioData } from "@/app/(app)/portfolio/load";
import { again } from "@/components/exhbt-editor/again";
import { loadThemed } from "@/components/portfolio/themes/pages-lazy";
import { usePortfolioData, useRuntime } from "../runtime";
import { unsay, useAnswers } from "./answers";
import { hereOf, TRYING } from "./here";

/*
 * The view a new look is tried on in (./Compare.tsx), fetched when somebody asks for it and not before, so nobody's editor
 * is heavier for it. A fetch that fails is said in a message: it is nothing the editor can't do without.
 */

const withGraph = ({ builder, visitor }: PortfolioData) => [...builder.projects, ...visitor.published].some((p) => p.tile?.graph || p.tile?.sketch);

/** The view, what draws the new looks, and what draws its tiles' graphs for a page that has one. The browser keeps them all, so a second time is at once. */
async function fetchView(data: PortfolioData): Promise<ReactNode> {
  const view = again(() => Promise.all([import("./Compare"), withGraph(data) ? import("@/components/portfolio/tiles/tile-graph") : null]));
  const [[{ Compare }, tiles]] = await Promise.all([view, loadThemed()]);
  return <Compare draw={tiles?.drawTile} />;
}

/** Whether the view's entry is the one the browser is on. The mark can't say: Next writes over it when it reads the page again. */
let entered = false;

function enterHistory(): void {
  history.pushState({ ...history.state, [TRYING]: true }, "", location.href);
  entered = true;
  addEventListener("popstate", () => (entered = false), { once: true });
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

/** For the two ways in, the offer's "Show me" and the Look menu's line: `show` opens the view (`TryLooks`, ./editor.tsx, draws it), and `opening` while its code is on its way. */
export function useShowLooks(): { show(e: MouseEvent): void; opening: boolean } {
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
    // They have put the offer away, or closed the menu, while it was on its way.
    if (!pressed.isConnected) return;
    // A message still there would lie over the view's buttons.
    unsay();
    enterHistory();
    hereOf(rt).set((h) => ({ ...h, view }));
    rt.api.open("refresh", pressed);
  };
  return { show: (e) => void show(e.currentTarget as HTMLElement), opening };
}
