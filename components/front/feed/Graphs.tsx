import type { CSSProperties, ReactNode } from "react";
import { PlanetCloud } from "@/components/front/home/Clouds";
import { graphVars } from "@/lib/graph-vars";
import { clouds } from "@/lib/front/cloud";
import { PLANETS, SESSIONS } from "@/lib/front/example-data";
import { DEFAULT_THEME } from "@/lib/portfolio-themes";

/**
 * The first screen's two graphs, edge to edge in the page, whatever its width. The graph engine draws for a set width with
 * its words inside the frame, so these are points in a box that is stretched to its place, from the same made-up rows
 * (lib/front/cloud.ts, lib/front/example-data.ts). The words over them are the page's own type and never stretch.
 */

const shades = () => ({ "--front-many": graphVars(DEFAULT_THEME)["--g-soft"] }) as CSSProperties;

const at = (top: number) => ({ top: `${top}%` });

function Plot({ label, children, low, ends }: { label: string; children: ReactNode; low?: boolean; ends: readonly [string, string] }) {
  return (
    <>
      <div className="front-plot" data-low={low || undefined} data-rest="" role="img" aria-label={label} style={shades()}>
        {children}
      </div>
      <p className="front-plot-ends">
        <span>{ends[0]}</span> <span>{ends[1]}</span>
      </p>
    </>
  );
}

const Key = ({ of }: { of: readonly (readonly [kind: string, name: string])[] }) => (
  <ul className="front-plot-key" style={shades()}>
    {of.map(([kind, name]) => (
      <li key={kind} data-kind={kind}>
        {name}
      </li>
    ))}
  </ul>
);

/** The test planets: found by both filters, by the per-star filter alone, and by neither. The page needs <CloudMarks fuller /> before it. */
export function Planets() {
  const { ticks } = clouds().planets;
  const only = PLANETS.found.filter((f) => f === 1).length;
  const four = ticks.find((t) => t.v === "4")!.at;
  return (
    <>
      <Plot
        label={`${PLANETS.of.toLocaleString("en-GB")} test planets by size and by how noisy their star is. ${only} were found only by the per-star filter.`}
        ends={["Quiet stars", "Active stars"]}
      >
        <PlanetCloud fuller />
        <span style={at(four + 1.5)}>4 times Earth</span>
        <span style={at(ticks.find((t) => t.v === "2")?.at ?? 50)}>Twice Earth</span>
        <span style={at(four + 1.5)} data-end="">
          Per-star filter finds half here
        </span>
      </Plot>
      <Key
        of={[
          ["found", "Found only by the per-star filter"],
          ["many", "Found by both"],
          ["missed", "Missed by both"],
        ]}
      />
    </>
  );
}

/** A year of the charity's sessions, one line each. */
export function Sessions() {
  const { people, holiday } = SESSIONS;
  const most = 43, foot = 590;
  const x = (i: number) => Math.round((10 + (i + 0.5) * (980 / people.length)) * 10) / 10;
  const y = (v: number) => Math.round(foot - (v / most) * (foot - 14));
  const stems = (off: number) => people.map((v, i) => (holiday[i] === off ? `M${x(i)} ${foot}V${y(v)}` : "")).join("");
  const tops = (off: number) => people.map((v, i) => (holiday[i] === off ? `M${x(i)} ${y(v)}h0` : "")).join("");
  return (
    <>
      <Plot low label={`People at each of ${people.length} sessions over a year. The busiest sessions fell in school holidays.`} ends={["September", "August"]}>
        <svg viewBox="0 0 1000 600" preserveAspectRatio="none" aria-hidden focusable="false">
          <path d={`M10 ${foot}H990`} className="floor" />
          <path d={stems(0)} className="stem" />
          <path d={stems(1)} className="stem found" />
          <path d={tops(0)} className="many" />
          <path d={tops(1)} className="found" />
        </svg>
        <span style={at(Math.round(y(40) / 6))}>40 people</span>
      </Plot>
      <Key
        of={[
          ["found", "School holidays"],
          ["many", "Term time"],
        ]}
      />
    </>
  );
}
