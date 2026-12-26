import type { CSSProperties } from "react";
import { graphVars } from "@/lib/graph-vars";
import { DEFAULT_THEME } from "@/lib/portfolio-themes";
import { across, BOTH, BOX, countsOf, NEITHER, ONLY, pathOf, planetRows, say, SMALL, up } from "@/lib/front/planets";

/** All 12,000 as three paths, worked out once for as long as the server runs. */
let paths: Record<"neither" | "both" | "only", string> | undefined;
const drawn = () => {
  const rows = planetRows();
  // What was missed goes under what was found, and what only the per-star filter found lies on top.
  return (paths ??= { neither: pathOf(rows, NEITHER), both: pathOf(rows, BOTH), only: pathOf(rows, ONLY) });
};

const pc = (v: number) => `${Math.round(v * 1000) / 10}%`;
const at = (noise: number | null, size?: number) => ({ ...(noise !== null && { left: pc(across(noise)) }), ...(size && { top: pc(1 - up(size)) }) }) as CSSProperties;

/**
 * The 12,000 test planets, whole as the server sends them: the dots, the two scales and four notes. The dots are stretched to
 * the graph's place and the words over them are the page's own type, so they grow with a reader's text and never stretch.
 *
 * The script puts a canvas over the dots only while they move (live.ts). `data-at` on the card says which step of the work is
 * drawn, and planets.css shows the words that belong to it.
 *
 * A screen reader hears one sentence for the picture. The counts are in the table under it (SkyTable).
 */
export function Sky() {
  const c = countsOf(planetRows());
  const g = graphVars(DEFAULT_THEME);
  return (
    <div className="front-sky" style={{ "--sky-many": g["--g-soft"], "--sky-found": g["--g-strong"] } as CSSProperties}>
      <div
        className="front-sky-plot"
        data-plot=""
        role="img"
        aria-label={`${say(c.planets)} made-up test planets, by size and by how noisy their star is. Both filters find most of the larger ones. The small ones that only the per-star filter finds are mostly round the noisier stars.`}
      >
        <svg viewBox={`0 0 ${BOX[0]} ${BOX[1]}`} preserveAspectRatio="none" aria-hidden focusable="false">
          {Object.entries(drawn()).map(([kind, d]) => (
            <path key={kind} data-kind={kind} vectorEffect="non-scaling-stroke" d={d} />
          ))}
        </svg>
        <i className="front-sky-half" style={at(null, SMALL)} />
        <span className="front-sky-up">
          Planet size, in Earths
        </span>
        {[4, 3, 2, 1].map((v) => (
          <span key={v} className="front-sky-size" style={at(null, v)}>
            {v}
          </span>
        ))}
        {[20, 50, 100, 200, 400].map((v) => (
          <span key={v} className="front-sky-noise" style={at(v)}>
            {v}
          </span>
        ))}
        <span className="front-sky-ends">
          <b>Quiet stars</b>{" "}
          <span>
            Noise<span className="front-sky-wide"> in the star’s light</span>, parts per million
          </span>{" "}
          <b>Noisy stars</b>
        </span>
        <span className="front-sky-note" data-note="half" style={at(null, SMALL)}>
          Small planets lie below this line
        </span>
        <span className="front-sky-note" data-note="both">
          Both filters find these {say(c.small.both)}
        </span>
        <span className="front-sky-note" data-note="only">
          Only the per-star filter finds these {say(c.small.only)}
        </span>
        <span className="front-sky-note" data-note="neither">
          Neither<span className="front-sky-wide"> filter finds these</span>
        </span>
      </div>
      <span className="front-sky-ring" hidden data-ring="" aria-hidden>
        <i />
      </span>
      {/* The arrow keys read a planet from here. It is shown once the script is here to answer them (PlanetsHand.tsx). */}
      <span
        className="front-sky-grip"
        hidden
        data-grip=""
        role="slider"
        tabIndex={0}
        aria-label="Read a test planet"
        aria-valuemin={1}
        aria-valuemax={c.planets}
        aria-valuenow={1}
        aria-valuetext="None chosen. The arrow keys choose one."
      />
    </div>
  );
}

/** The counts behind the picture, for a screen reader. */
export function SkyTable() {
  const c = countsOf(planetRows());
  const rows = [
    ["Both filters", c.small.both, c.all.both],
    ["Only the per-star filter", c.small.only, c.all.only],
    ["Neither filter", c.small.neither, c.all.neither],
  ] as const;
  return (
    <div className="sr-only">
      <table>
        <caption>Test planets by which filter found them</caption>
        <thead>
          <tr>
            <th scope="col">Found by</th>
            <th scope="col">Under twice Earth’s size</th>
            <th scope="col">All sizes</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([by, small, all]) => (
            <tr key={by}>
              <th scope="row">{by}</th>
              <td>{say(small)}</td>
              <td>{say(all)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
