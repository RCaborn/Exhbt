"use client";

import { useEffect, useState } from "react";
import { again } from "@/components/exhbt-editor/again";
import { Tile } from "./Tile";
import type { DrawTile, TileProps } from "./tile-ctx";
import { waits } from "./waits";

/** What draws a tile's graph, once its code has come. Every tile shares it, and one drawn after that has its graph at once. */
let drawer: DrawTile | undefined;
let coming: Promise<DrawTile> | undefined;
const fetchDrawer = () =>
  (coming ??= again(() => import("./tile-graph")).then(
    (m) => (drawer = m.drawTile),
    (e: unknown) => {
      coming = undefined; // the next tile to need it asks again
      throw e;
    },
  ));

/**
 * A tile on a page drawn in the browser (the editors). The code that draws a graph is fetched once a tile has one, so
 * nothing else in the editor waits for it. Until then, or if it can't be fetched, the graph's place is kept, empty.
 */
export function Soon(props: TileProps) {
  const needs = props.shows === "graph" && Boolean(props.tile.graph || props.tile.sketch);
  const [draw, setDraw] = useState<DrawTile | undefined>(() => drawer);
  useEffect(() => {
    if (!needs || draw) return;
    let on = true;
    fetchDrawer().then((d) => on && setDraw(() => d), () => {});
    return () => {
      on = false;
    };
  }, [needs, draw]);
  return <Tile {...props} draw={draw} />;
}

waits.Tile = Soon;
