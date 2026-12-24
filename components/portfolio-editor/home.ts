"use client";

import { useMemo } from "react";
import { editingPerson } from "@/app/(app)/portfolio/builder-state";
import type { BuilderProject } from "@/app/(app)/portfolio/steps";
import { hungPerson, lookOf, shownProjects, wallOf, type Home } from "./home-props";
import type { PortfolioTheme } from "@/lib/portfolio-themes";
import { useAtom } from "@/components/exhbt-editor/atom";
import { usePortfolioData, usePortfolioState, usePortfolioUi, useRuntime } from "./runtime";
import { fullOrder } from "./sections/arrange";
import { inPlace, tryingOf } from "./tiles/trying";

export type { Home } from "./home-props";

/** The look the page is drawn in now: the one being previewed, else the saved one. */
export function useShownLook(): PortfolioTheme {
  const { newThemes } = usePortfolioData().builder;
  const saved = usePortfolioState((s) => s.arrangement.themeId);
  const previewing = usePortfolioUi((u) => u.previewing);
  return lookOf(newThemes, saved, previewing);
}

/** The page's order with the tiles as they are being tried. A hidden project keeps its place in it. */
function inPlaceOf(order: readonly string[], hidden: readonly string[], listed: readonly BuilderProject[], drawn: readonly string[]): string[] {
  const all = fullOrder(order, listed.map((p) => p.id));
  // Something was hidden, shown or taken away while it was held: the page as it is saved.
  return all.filter((id) => !hidden.includes(id)).length === drawn.length ? inPlace(all, drawn) : all;
}

/**
 * The editing page as the canvas draws it now (home-props.ts, `editingHome`), read from the editor's
 * state. Each part keeps its identity while what it is made from has not changed, so a memoised part of
 * the page (a card, a section nobody typed in) is not drawn again. For whoever has to draw the page, or
 * one section of it, a second time: a section lifted for a drag.
 */
export function useEditingHome(): Home {
  const profile = usePortfolioState((s) => s.profile);
  const a = usePortfolioState((s) => s.arrangement);
  const { username, photoUrl, projects: listed } = usePortfolioData().builder;
  // A tile being tried in another place: the page is drawn so, and nothing is saved until the hand lets go (tiles/hand.ts).
  const trying = useAtom(tryingOf(useRuntime()), (t) => (t?.page === null ? t.order : null));
  const order = useMemo(() => (trying ? inPlaceOf(a.order, a.hidden, listed, trying) : a.order), [trying, a.order, a.hidden, listed]);
  const person = useMemo(() => hungPerson(editingPerson(profile, username, photoUrl, a.header.linkedin), a.hang), [profile, username, photoUrl, a.header.linkedin, a.hang]);
  const projects = useMemo(() => shownProjects(order, a.hidden, listed), [order, a.hidden, listed]);
  const theme = useShownLook();
  const hung = Boolean(a.hang);
  return useMemo(() => ({ person, theme, projects, featuredId: a.featured, sections: a.sections, tiles: a.tiles, ...(hung ? wallOf(listed) : {}) }), [person, theme, projects, a.featured, a.sections, a.tiles, hung, listed]);
}
