"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { again } from "@/components/exhbt-editor/again";
import { Tile } from "./Tile";
import type { DrawTile, TileProps, ViewName } from "./tile-ctx";
import { waits } from "./waits";

type Drawer = typeof import("./tile-graph");
/** What draws a tile's graph, once its code has come. Every tile shares it, and one drawn after that has its graph at once. */
let drawer: Drawer | undefined;
let coming: Promise<Drawer> | undefined;
const fetchDrawer = () =>
  (coming ??= again(() => import("./tile-graph")).then(
    (m) => (drawer = m),
    (e: unknown) => {
      coming = undefined; // the next tile to need it asks again
      throw e;
    },
  ));

/**
 * Which of a graph's four drawings the wall on this page shows, by its width, as ./wall-css.ts has it. A tile drawn here
 * has that one alone, so a tile that changes its size waits for one drawing and not for four.
 */
let on: ViewName | undefined;
const heard = new Set<() => void>();
const hear = (fn: () => void) => {
  heard.add(fn);
  return () => void heard.delete(fn);
};
const tell = (width: number) => {
  const next = width < 520 ? "s" : width < 780 ? "m" : width < 1000 ? "l" : "xl";
  if (!width || next === on) return;
  on = next;
  heard.forEach((fn) => fn());
};
let widths: ResizeObserver | undefined;
/** Watches the wall on the page. An editor shows one at a time. */
function watchWall(): void {
  const wall = [...document.querySelectorAll<HTMLElement>(":is(.hg-on,.tj-work):has(.hg-tile)")].find((el) => el.offsetWidth);
  if (!wall) return;
  const css = getComputedStyle(wall);
  tell(wall.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight));
  (widths ??= new ResizeObserver((all) => all.forEach((e) => tell(e.contentRect.width)))).observe(wall);
}

/**
 * A tile on a page drawn in the browser (the editors). The code that draws a graph is fetched once a tile has one, so
 * nothing else in the editor waits for it, and then the file of the graph's own form, where it has one. Until then, or if it can't be fetched, the graph's place is kept, empty.
 */
export function Soon(props: TileProps) {
  const needs = props.shows === "graph" && Boolean(props.tile.graph || props.tile.sketch);
  const form = needs ? (props.tile.graph?.recipe as { form?: string } | undefined)?.form : undefined;
  const [has, setHas] = useState<Drawer | undefined>(() => drawer);
  const [, came] = useState("");
  const draw = has?.drawsNow(form) ? has.drawTile : undefined;
  useEffect(() => {
    if (!needs || draw) return;
    let on = true;
    fetchDrawer()
      .then(async (d) => {
        await again(async () => d.codeOf(form));
        if (!on) return;
        setHas(d);
        came(form ?? "");
      })
      .catch(() => {});
    return () => {
      on = false;
    };
  }, [needs, draw, form]);
  useEffect(watchWall, []);
  const only = useSyncExternalStore(hear, () => on, () => undefined);
  const one = useMemo<DrawTile | undefined>(() => draw && ((at) => draw({ ...at, only })), [draw, only]);
  return <Tile {...props} draw={one} />;
}

waits.Tile = Soon;
