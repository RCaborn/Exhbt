import { Fragment } from "react";
import { opening } from "@/lib/jobs/phrase";
import type { TileMatch } from "../tiles/tile-ctx";

/**
 * The sentence at the top of a page for a job: "From your advert, next-day forecasts and machine learning." Each phrase
 * goes to the tile that shows it. A plain stand-in, with no style. Nothing on the site uses it yet.
 */
export type PhraseSentenceProps = {
  /** The matches the page prints, in its order: printed() in lib/jobs/phrase.ts. With none, there is no sentence. */
  matches: readonly TileMatch[];
  /** The address of a project's tile on this page. */
  tileHref: (id: string) => string;
};

export function PhraseSentence({ matches, tileHref }: PhraseSentenceProps) {
  const { start, list } = opening(matches);
  if (list.length === 0) return null;
  return (
    <p data-advert>
      {start}{" "}
      {list.map((m, i) => (
        <Fragment key={m.id}>
          {i > 0 && " and "}
          <a href={tileHref(m.id)}>{m.asks}</a>
        </Fragment>
      ))}
      .
    </p>
  );
}
