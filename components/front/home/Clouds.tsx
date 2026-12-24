import { BOX, clouds } from "@/lib/front/cloud";
import "./clouds.css";

/**
 * The marks of two of the example's graphs, once for the whole page. Put it before anything that uses <PlanetCloud /> or
 * <GalaxyCloud />. Pictures, both: the words beside them say what they show.
 */
export function CloudMarks({ galaxies = false }: { galaxies?: boolean }) {
  const c = clouds();
  const all = { ...c.planets.points, ...(galaxies ? c.galaxies.points : {}), line: c.planets.line };
  return (
    <svg width="0" height="0" className="front-cloud-marks" aria-hidden focusable="false">
      <defs>
        {Object.entries(all).map(([k, d]) => (
          <path key={k} id={`front-${k}`} vectorEffect="non-scaling-stroke" d={d} />
        ))}
      </defs>
    </svg>
  );
}

/** One kind of mark. `data-from` says whose points they are, for a look that draws them in a shape of its own (Shapes.tsx). */
function Marks({ kind, of, more = true }: { kind: "many" | "found" | "missed"; of: string; more?: boolean }) {
  return (
    <g data-mark={kind} data-from={of}>
      <use href={`#front-${of}`} />
      {more && <use href={`#front-${of}More`} data-more="" />}
    </g>
  );
}

const box = { viewBox: `0 0 ${BOX[0]} ${BOX[1]}`, preserveAspectRatio: "none", "aria-hidden": true, focusable: false } as const;

/** The test planets, with the line where half are found. Every size and colour is a variable (clouds.css). */
export function PlanetCloud() {
  return (
    <svg className="front-cloud" {...box}>
      <Marks kind="missed" of="missed" />
      <Marks kind="many" of="many" />
      <use href="#front-found" data-mark="glow" />
      <use href="#front-found" data-mark="edge" />
      <Marks kind="found" of="found" more={false} />
      <use href="#front-line" data-mark="under" />
      <use href="#front-line" data-mark="line" />
    </svg>
  );
}

/** How far each galaxy's guess was from its distance, before and now. */
export function GalaxyCloud() {
  return (
    <svg className="front-cloud" data-thin="" {...box}>
      <Marks kind="many" of="before" />
      <Marks kind="found" of="now" />
    </svg>
  );
}
