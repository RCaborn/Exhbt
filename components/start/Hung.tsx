import type { StartState } from "@/lib/start/state";
import { Below, Intro } from "./Below";
import { MainPiece, SidePiece, Tile } from "./Pieces";
import type { Stage } from "./stage";
import type { Look } from "./store";

/**
 * Where a thing can hang on the page behind the sheet (./Page.tsx):
 *  main   the large frame: the file while they answer, then the graph
 *  left, right   the two small frames
 *  tile   the file as a small page beside the lock, while the link and the account are asked for on a phone
 *  intro  the intro, once lines have come back: it takes the place of the lock and the pale bar
 *  below  under the frames, on the finished page. It is always there, so the build and the drop belong to it
 */
export type HungPlace = "main" | "left" | "right" | "tile" | "intro" | "below";
export type HungProps = { place: HungPlace; s: StartState; look: Look; stage: Stage };

/**
 * What hangs there now, or null. ./Page.tsx and start.css go by these marks on whatever is drawn:
 *  data-piece  on what fills a frame: the dashes and "Your best project goes here" go, and the dots keep clear of it
 *  data-leaf   on the page of their file inside the piece in `main`, and data-tile on the small page in `tile`: the file
 *              folds from one to the other and back by itself
 *  data-words, data-round  in `intro`, on a line of words and on a rounded thing: the dots keep clear of both
 */
export function Hung({ place, ...at }: HungProps): React.ReactNode {
  switch (place) {
    case "main":
      return <MainPiece {...at} />;
    case "left":
    case "right":
      return <SidePiece place={place} {...at} />;
    case "tile":
      return <Tile {...at} />;
    case "intro":
      return <Intro {...at} />;
    case "below":
      return <Below {...at} />;
  }
}
