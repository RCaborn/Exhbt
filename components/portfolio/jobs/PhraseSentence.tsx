import { Fragment } from "react";
import { opening } from "@/lib/jobs/phrase";
import type { TileMatch } from "../tiles/tile-ctx";
import { GoToTile } from "./GoToTile";

/**
 * The sentence at the top of a page for a job: "From your advert, next-day forecasts and machine learning." Each phrase
 * is a link to the tile that shows it, and wears the mark it has there. Its style is TiledJob's, or an earlier look's
 * (JobLinkView).
 */
export type PhraseSentenceProps = {
  /** The matches the page prints, in its order: printed() in lib/jobs/phrase.ts. With none, there is no sentence. */
  matches: readonly TileMatch[];
};

/** What a page says while a match is printed: code found the match, and an employer is told so. */
export const AUTO = "Matched to your advert automatically by Exhbt.";

export function PhraseSentence({ matches }: PhraseSentenceProps) {
  const { start, list } = opening(matches);
  if (list.length === 0) return null;
  return (
    <GoToTile>
      {start}{" "}
      {list.map((m, i) => (
        <Fragment key={m.id}>
          {i > 0 && " and "}
          {/* The full stop stays on the last phrase's line. */}
          <span className="tj-ph">
            <a href={`#p-${m.id}`} data-phrase={m.id}>
              <mark>{m.asks}</mark>
            </a>
            {i === list.length - 1 && "."}
          </span>
        </Fragment>
      ))}
    </GoToTile>
  );
}
