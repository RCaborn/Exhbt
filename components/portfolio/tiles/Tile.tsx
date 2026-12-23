import Link from "next/link";
import { partsOf } from "@/lib/tiles/fit";
import type { TileProps } from "./tile-ctx";

/**
 * One project on the wall. A plain stand-in: the words a tile has at its size, in their order, and nothing styled.
 * Nothing on the site uses it yet.
 */
export function Tile({ tile: { project, work }, size, shows, pair, heading: Heading, inert }: TileProps) {
  const parts = partsOf(work, size, shows, pair);
  const title = work.result || work.title;
  const words = parts.num ? `${work.number} ${work.label}` : title;
  return (
    <article data-size={size} data-shows={shows} inert={inert || undefined}>
      {pair && <p>{`${parts.lead} ${pair.asks}`.trim()}</p>}
      <Heading>{project.href ? <Link href={project.href}>{words}</Link> : words}</Heading>
      {shows === "quote" && work.quote && (
        <blockquote>
          <p>{work.quote.words}</p>
          <footer>{work.quote.who}</footer>
        </blockquote>
      )}
      {parts.by && <p>{parts.by}</p>}
      {parts.line && <p>{parts.line}</p>}
      {parts.steps && (
        <ol>
          {parts.how.map((s, i) => (
            <li key={i}>{s}</li>
          ))}
        </ol>
      )}
    </article>
  );
}
