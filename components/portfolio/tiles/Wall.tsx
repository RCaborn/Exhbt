import { Fragment, type CSSProperties } from "react";
import { showsOf } from "@/lib/tiles/hang";
import { bands, capFor, FULL, phone, showing, sizesOf } from "@/lib/tiles/lay";
import { Tile } from "./Tile";
import { waits } from "./waits";
import { WALL_CSS, wallCss } from "./wall-css";
import type { TileProps, WallProps, WallSlot } from "./tile-ctx";

/**
 * A person's projects as one wall, each at the size they gave it (decision 0050). The order is theirs and never
 * changes: lib/tiles/lay.ts finds places that fill every row for these sizes, on a laptop and on a phone, and
 * ./wall-css.ts puts each tile there. Its list stands straight in a box named `wall` (class hg-on), which it is measured by.
 */
export function Wall({ tiles, hang, theme, label, heading = "h3", job, edit, draw }: WallProps) {
  const byId = new Map(tiles.map((t) => [t.project.id, t]));
  const sizes = sizesOf([...byId.keys()], hang.size, Boolean(job), (id) => capFor(byId.get(id)!.has, byId.get(id)!.work.steps.length));
  const wide = bands(sizes);
  const slim = phone(sizes);
  // A Full tile has the wall to itself, so its five rows are drawn as one, which is as tall as what is in it.
  const over = (r: number) => (wide.filter((t, i) => sizes[i] === 4 && t.r < r).length * (FULL - 1));
  const Waits = waits.Tile ?? Tile;
  return (
    <>
      <style href="exhbt-wall" precedence="medium">
        {WALL_CSS}
      </style>
      <style href={`exhbt-wall-${theme.id}`} precedence="medium">
        {wallCss(theme.id)}
      </style>
      <ol aria-label={label} className="hg">
        {[...byId].map(([id, tile], index) => {
          const size = sizes[index]!;
          const shows = showing(tile.has, size, showsOf(hang, id));
          const at = { wide: wide[index]!, phone: slim[index]! };
          const props: TileProps = { tile, size, ...at, shows, pair: job?.matches.find((m) => m.id === id), theme, heading, inert: Boolean(edit) };
          const drawn = draw ? <Tile {...props} draw={draw} /> : <Waits {...props} />;
          const { c, w, r, h } = at.wide;
          const style = { "--c": c, "--w": w, "--r": r - over(r), "--h": size === 4 ? 1 : h, "--sw": at.phone.w } as CSSProperties;
          const slot: WallSlot = { id, index, count: tiles.length, title: tile.project.title, size, shows, ...at, className: "hg-slot", style };
          return edit ? (
            <Fragment key={id}>{edit.tile(slot, drawn)}</Fragment>
          ) : (
            <li key={id} data-card={id} className={slot.className} style={slot.style}>
              {drawn}
            </li>
          );
        })}
        {edit?.owner()}
      </ol>
    </>
  );
}
