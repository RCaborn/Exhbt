import { BOX, clouds } from "@/lib/front/cloud";

/**
 * The marks of two of the example's graphs, once for the whole page. Put it before anything that uses <PlanetCloud /> or
 * <GalaxyCloud />. Pictures, both: the words beside them say what they show. `fuller` is for a page with <PlanetCloud fuller />.
 */
export function CloudMarks({ galaxies = false, fuller = false }: { galaxies?: boolean; fuller?: boolean }) {
  const c = clouds();
  const all = { ...c.planets.points, ...(fuller ? c.planets.fuller : {}), ...(galaxies ? c.galaxies.points : {}), line: c.planets.line };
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
function Marks({ kind, of, more = true, fuller = false }: { kind: "many" | "found" | "missed"; of: string; more?: boolean; fuller?: boolean }) {
  return (
    <g data-mark={kind} data-from={of}>
      <use href={`#front-${of}`} />
      {more && <use href={`#front-${of}More`} data-more="" />}
      {fuller && <use href={`#front-${of}Fuller`} data-fuller="" />}
    </g>
  );
}

const box = { viewBox: `0 0 ${BOX[0]} ${BOX[1]}`, preserveAspectRatio: "none", "aria-hidden": true, focusable: false } as const;

/** The test planets, with the line where half are found. Every size and colour is a variable (front.css). `fuller` has twice the points, on a laptop. */
export function PlanetCloud({ fuller = false }: { fuller?: boolean }) {
  return (
    <svg className="front-cloud" {...box}>
      <Marks kind="missed" of="missed" fuller={fuller} />
      <Marks kind="many" of="many" fuller={fuller} />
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
