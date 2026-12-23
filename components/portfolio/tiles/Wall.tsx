import { Fragment } from "react";
import { showsOf } from "@/lib/tiles/hang";
import { bands, capFor, phone, showing, sizesOf } from "@/lib/tiles/lay";
import { Tile } from "./Tile";
import type { WallProps, WallSlot } from "./tile-ctx";

/**
 * A person's projects as one wall, each at the size they gave it. The sums are the real ones (lib/tiles/lay.ts); the
 * drawing is a plain stand-in. Nothing on the site uses it yet.
 */
export function Wall({ tiles, hang, theme, label, heading = "h3", job, edit }: WallProps) {
  const byId = new Map(tiles.map((t) => [t.project.id, t]));
  const sizes = sizesOf([...byId.keys()], hang.size, Boolean(job), (id) => capFor(byId.get(id)!.has));
  const wide = bands(sizes);
  const slim = phone(sizes);
  return (
    <ol aria-label={label}>
      {[...byId].map(([id, tile], index) => {
        const size = sizes[index]!;
        const shows = showing(tile.has, size, showsOf(hang, id));
        const at = { wide: wide[index]!, phone: slim[index]! };
        const drawn = <Tile tile={tile} size={size} {...at} shows={shows} pair={job?.matches.find((m) => m.id === id)} theme={theme} heading={heading} inert={Boolean(edit)} />;
        const slot: WallSlot = { id, index, count: tiles.length, title: tile.project.title, size, shows, ...at, className: "", style: {} };
        return edit ? (
          <Fragment key={id}>{edit.tile(slot, drawn)}</Fragment>
        ) : (
          <li key={id} data-card={id}>
            {drawn}
          </li>
        );
      })}
      {edit?.owner()}
    </ol>
  );
}
