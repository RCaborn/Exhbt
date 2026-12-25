/* eslint-disable @next/next/no-img-element -- signed Storage URLs change hourly; next/image would cache the wrong one. */
import { Fragment, type CSSProperties, type ReactNode } from "react";
import Link from "next/link";
import { SmallChart } from "@/components/charts/themed/SmallChart";
import { ThemedChart } from "@/components/charts/themed/ThemedChart";
import { StoryLine } from "@/components/exhbt/StoryLine";
import { CSS as GRAPH_CSS } from "@/components/graphs/css";
import { comes } from "@/components/graphs/meets";
import type { Story } from "@/lib/exhbt/story";
import { graphPairs } from "@/lib/graph-vars";
import { isWord, keptRuns, layOf, partsOf, setting, slimOf, splitOf, type TileParts } from "@/lib/tiles/fit";
import { ReadGraph } from "./ReadGraph";
import type { GraphView, TileGraphic, TileProps, WallTheme } from "./tile-ctx";

/**
 * One project on the wall (decision 0050). Small is its number, Medium adds the graph's shape, Large the graph with its
 * scales, and Full the steps that led to it, on one line into it. The heading is the link, and it covers the tile.
 *
 * Plain markup, drawn on the server: every size is worked out from the words before the page is sent (lib/tiles/fit.ts),
 * and ./wall-css.ts says where things sit. A graph is drawn by `draw`; without it the graph's place is kept, empty, until
 * its code has come (./Soon.tsx).
 */
export function Tile({ tile, size, wide, phone, shows, pair, theme, heading: Heading, inert, draw }: TileProps) {
  const { project, work } = tile;
  const type = setting(work, { size, wide, phone, shows, pair }, theme.id);
  const parts = partsOf(work, size, shows, pair);
  const engine = shows === "graph" && Boolean(tile.graph || (size === 2 && tile.sketch));
  const graphic = engine && draw ? draw({ tile, size, wide, theme, type, pair }) : null;
  // What the line runs through: a Full tile's steps, or on a Large one the step that answers the advert.
  const run = size === 3 && parts.by !== "";
  const line = parts.steps && !parts.across ? tile.story!.steps.filter((s) => parts.how.includes(s.lead)) : run ? [stepOf(parts.by, tile)] : [];
  const figure = figureOf({ tile, size, shows, theme, waits: engine && !draw, graphic, joined: line.length > 0 });

  const across = parts.across && (
    <ol className="hg-steps" aria-label={STEPS}>
      {parts.how.map((s, i) => {
        const answers = s === parts.own;
        const kept = <Kept words={s} />;
        return (
          <li key={i} data-answers={answers ? "" : undefined}>
            {answers ? <mark>{kept}</mark> : kept}
          </li>
        );
      })}
    </ol>
  );

  const words = (
    <div className="hg-tx">
      <Asks pair={pair} parts={parts} size={size} />
      {shows === "quote" && work.quote && (
        <blockquote>
          <Kept words={work.quote.words} />
          {work.quote.who && <cite>{work.quote.who}</cite>}
        </blockquote>
      )}
      <Heading className="hg-h">
        <Go href={project.href}>
          {parts.num ? (
            <>
              <Number value={work.number} />{" "}
              <span className="hg-l">
                <Kept words={work.label} />
              </span>
            </>
          ) : (
            <span className="hg-t">
              <Kept words={parts.head} />
            </span>
          )}
        </Go>
      </Heading>
      {parts.line && (
        <p className="hg-line">
          <Kept words={parts.line} />
        </p>
      )}
      {!parts.drawn && across}
    </div>
  );

  return (
    <article
      id={`p-${project.id}`}
      className="hg-tile"
      data-z={size}
      data-see={shows}
      data-lay={layOf(size, wide)}
      data-slim={slimOf(size, phone)}
      data-run={run ? "" : undefined}
      data-under={parts.drawn && parts.across ? "" : undefined}
      inert={inert || undefined}
      style={varsOf({ ...type, steps: line.length || undefined })}
    >
      {line.length > 0 ? (
        <>
          <StoryLine size="tile" story={{ steps: line, finding: null }} theme={theme} label={STEPS} above={words} graph={graphic ? figure : undefined} marked={parts.own || undefined} />
          {!graphic && figure}
        </>
      ) : (
        <>
          {words}
          {parts.drawn && across}
          {figure}
        </>
      )}
      {/* The heading is the link and covers the tile, so this is for eyes alone: a screen reader has heard it once. */}
      {size > 2 && project.href && (
        <p className="hg-read" aria-hidden>
          Read the project
        </p>
      )}
    </article>
  );
}
const STEPS = "How it was done";

/** The step that answers the advert, as the project's own story has it, or its words alone. */
const stepOf = (lead: string, { story }: TileProps["tile"]): Story["steps"][number] => story?.steps.find((s) => s.lead === lead) ?? { at: 0, lead, beside: "", more: [] };

/** The advert's phrase, with the step of the work that shows it under it on a Small or Medium tile. */
function Asks({ pair, parts, size }: { pair: TileProps["pair"]; parts: TileParts; size: number }) {
  if (!pair) return null;
  const ask = (
    <p className="hg-ask">
      <span className={parts.lead ? undefined : "sr-only"}>Your advert mentions </span>
      <mark>
        <Kept words={pair.asks} />
      </mark>
    </p>
  );
  if (!parts.by || size > 2) return ask;
  return (
    <div className="hg-pair">
      {ask}
      <p className="hg-by">
        <Kept words={parts.by} />
      </p>
    </div>
  );
}

const Go = ({ href, children }: { href: string | null | undefined; children: ReactNode }) =>
  href ? (
    <Link href={href} className="hg-go">
      {children}
    </Link>
  ) : (
    <span className="hg-go">{children}</span>
  );

/** A short word with a hyphen stays whole, as it was measured. */
const Kept = ({ words }: { words: string }) => keptRuns(words).map((r, i) => (r.whole ? <span key={i} className="hg-nb">{r.words}</span> : <Fragment key={i}>{r.words}</Fragment>));

const SIGNS = /^[+\u2212\u00a3$\u20ac-]+/;
/** The key figure: its signs set a little apart, and its unit small. */
function Number({ value }: { value: string }) {
  const [figure, unit] = splitOf(value);
  const signs = (SIGNS.exec(figure) ?? [""])[0];
  return (
    <b className="hg-n" data-word={isWord(figure) ? "" : undefined}>
      <i>
        {[...signs].map((s, i) => (
          <s key={i}>{s}</s>
        ))}
        {figure.slice(signs.length)}
        {unit && <small>{unit}</small>}
      </i>
    </b>
  );
}

const varsOf = (type: Record<string, number | undefined>) => Object.fromEntries(Object.entries(type).flatMap(([k, v]) => (v === undefined ? [] : [[`--${k}`, Math.round(v * 100) / 100]]))) as CSSProperties;

/**
 * The end of the line on a drawing. The page's drawings are never shown larger than they are, and a tile's are, so the
 * point is given as a share of the drawing alone.
 */
const ends = ({ meets }: GraphView) => (meets ? comes({ ...meets, x: meets.x * 9, y: meets.y * 9, w: meets.w * 9, h: meets.h * 9 }) : "");

const short = (n: number) => Math.round(n * 1e4) / 1e4;

/** What the tile shows beside its words: a picture, the engine's graph, or today's chart where it has not drawn one. */
function figureOf({ tile, size, shows, theme, waits, graphic, joined }: Pick<TileProps, "tile" | "size" | "shows" | "theme"> & { waits: boolean; graphic: TileGraphic | null; joined: boolean }): ReactNode {
  const { project, chart } = tile;
  if (shows === "picture" && project.figure.kind === "image" && project.imageUrl) {
    return (
      <div className="hg-fig" data-pic data-key-figure="image">
        <img src={project.imageUrl} alt={project.figure.alt} />
      </div>
    );
  }
  if (shows !== "graph") return null;
  if (graphic) {
    const { said, views, data } = graphic;
    const drawn = views.map((v) => (
      <div
        key={v.at}
        className="hg-view"
        data-at={views.length === 1 ? "s m l xl" : views.length === 2 ? (v.at === "s" ? "s m" : "l xl") : v.at}
        style={size < 3 ? undefined : ({ "--ar": short(v.w / v.h) } as CSSProperties)}
        dangerouslySetInnerHTML={{ __html: (joined ? ends(v) : "") + v.svg }}
      />
    ));
    const box = { className: "graph hg-fig", style: pairsOf(theme) } as const;
    return (
      <>
        <style href="exhbt-graph" precedence="medium">
          {GRAPH_CSS}
        </style>
        {size < 3 ? (
          <div {...box} data-bare data-key-figure="chart">
            {drawn}
          </div>
        ) : (
          <ReadGraph {...box} said={said} data={data} views={views.map(({ at, w, tall }) => ({ at, w, tall }))}>
            {drawn}
          </ReadGraph>
        )}
      </>
    );
  }
  if (waits) return <div className="hg-fig" {...(size < 3 ? { "data-bare": "" } : { "data-scales": "", "data-waits": "" })} data-key-figure="chart" aria-hidden />;
  if (chart && size === 2 && tile.work.shape) {
    return (
      <div className="hg-fig" data-small data-key-figure="chart">
        <SmallChart data={chart} theme={theme} />
      </div>
    );
  }
  // Beside a Full tile's steps there is far more room than today's chart takes, so it is drawn larger, by how many rows it has.
  const full = size === 4 ? Math.round(Math.min(1.5, Math.max(1, 380 / (84 + 52 * (tile.work.bars ?? 4)))) * 100) / 100 : 1;
  return chart ? (
    <div className="hg-fig" data-simple data-key-figure="chart" style={full > 1 ? ({ "--full": full } as CSSProperties) : undefined}>
      <ThemedChart data={chart} theme={theme} />
    </div>
  ) : null;
}

/** The firmer pair of shades for a reader who asks for more contrast, and for paper, which the graph's stylesheet reads. */
const pairsOf = (theme: WallTheme): CSSProperties => {
  const { more, paper } = graphPairs(theme);
  return { "--g-strong-more": more.strong, "--g-soft-more": more.soft, "--g-strong-paper": paper.strong, "--g-soft-paper": paper.soft } as CSSProperties;
};
