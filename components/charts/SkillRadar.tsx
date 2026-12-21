"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { BagMarker, SkillHighlights, UpMarker } from "@/components/charts/SkillHighlights";
import { SERIES_DARK, SERIES_LIGHT } from "@/components/charts/series";
import { Button } from "@/components/ui/Button";
import { groupsFor, statesFor, youLevel, type RadarSkill, type RadarView } from "@/lib/roadmap/radar";

/**
 * Skill radar: one axis per skill (3-6), levels 0-4 from the centre out. One radar per roadmap
 * (docs/decisions/0023-skill-radar.md), two series at a time in the shared chart shades:
 *  - the job ("What the job asks for") is always the dark outline;
 *  - "You" is the light fill, and a switch sets it to where you are now or, when suggested projects
 *    exist, where they would take you. Without JS (or before it loads) it shows Now.
 *
 * Every axis is marked for the view shown: a green tick when you meet the job, an ink arrow-up when
 * you are below it. Two lists (SkillHighlights) name every skill in each group: under the chart, or
 * beside it on the roadmap's Gaps from 64rem (`layout`).
 *
 * No numbers are printed (Rory, 9 Nov 2026): the levels are AI estimates, and figures would suggest
 * more precision than they have. The meaning is carried in words, and a visually hidden table holds
 * every level (now, after and the job's) whichever view is showing. Radars exaggerate area and depend
 * on axis order, so the order is fixed (the job's order).
 * SVG draws only the grid and the shapes; labels are HTML so they stay crisp and wrap on phones.
 *
 * Nothing moves by itself. When Now or After is pressed, your shape travels to the other view (decision
 * 0035): each point along its own axis, in the theme's --duration-medium, the fill following. The real
 * shape is final at once and hidden while a copy travels over it, so whatever reads the shape reads the
 * new one. Under reduced motion nothing travels. Both views' words and lists take the same room, so a
 * press changes what is shown and nothing around it.
 */

const MAX_LEVEL = 4;
/**
 * Radius of the plot, as a share of the box width, leaving the rest for labels. Beside its lists the stylesheet
 * holds this and LABEL_AT as --radar-plot and --radar-label (app/globals.css), so it can draw the chart larger.
 */
const PLOT = 0.235;
/** Where labels start, as a share of the box width from the centre. */
const LABEL_AT = 0.275;

type Props = {
  title: string;
  skills: RadarSkill[];
  /** Offer the "After the projects" view. Only when suggested projects exist and move a level. */
  showAfter: boolean;
  /** Where the skills and levels come from. Always shown. */
  note: string;
  /**
   * "stacked", the default (Home): the lists under the chart. "beside" (the roadmap's Gaps, which has the card's
   * width to itself): from 64rem a larger chart with its lists in a column beside it, and stacked below that. The
   * stylesheet places the plot and the labels for "beside" ([data-radar="beside"] in app/globals.css).
   */
  layout?: "stacked" | "beside";
};

const VIEW_LABEL: Record<RadarView, string> = { now: "Now", after: "After the projects" };
const YOU_LABEL: Record<RadarView, string> = { now: "You now", after: "You after the projects" };
const AFTER_NOTE = "If you do the suggested projects. ";

type Point = readonly [number, number];
type Travel = { key: number; from: Point[]; to: Point[]; ms: number; splines: string | null };

/** The travel's time and curve, read from the theme's motion tokens on the chart; null for no travel. */
function travelTiming(el: Element) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return null;
  const css = getComputedStyle(el);
  const d = css.getPropertyValue("--duration-medium").trim();
  const ms = parseFloat(d) * (d.endsWith("ms") ? 1 : 1000);
  if (!(ms > 0)) return null;
  // SVG's animation takes a curve as four numbers from 0 to 1; a curve outside that runs evenly.
  const c = /cubic-bezier\(([^)]*)\)/.exec(css.getPropertyValue("--ease-standard"))?.[1].split(",").map(Number) ?? [];
  return { ms, splines: c.length === 4 && c.every((v) => v >= 0 && v <= 1) ? c.join(" ") : null };
}

/** One attribute of the travelling copy, from where it was drawn to the new view; started as it is drawn. */
function Move({ name, from, to, t }: { name: string; from: string; to: string; t: Travel }) {
  return (
    <animate
      attributeName={name}
      from={from}
      to={to}
      dur={`${t.ms}ms`}
      begin="indefinite"
      fill="freeze"
      calcMode={t.splines ? "spline" : "linear"}
      keyTimes={t.splines ? "0;1" : undefined}
      keySplines={t.splines ?? undefined}
    />
  );
}

/** Words that keep the room of the longer words they can become, so pressing Now or After moves nothing round them. */
function Room({ text, room, block = false }: { text: string; room: string; block?: boolean }) {
  return (
    <span className={block ? "grid" : "inline-grid"}>
      <span className="[grid-area:1/1]">{text}</span>
      <span aria-hidden data-room={room} className="invisible [grid-area:1/1] after:content-[attr(data-room)]" />
    </span>
  );
}

export function SkillRadar({ title, skills, showAfter, note, layout }: Props) {
  const beside = layout === "beside";
  const id = useId();
  const [view, setView] = useState<RadarView>("now");
  // The switch needs JS, so it only appears once the page has hydrated.
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const shown: RadarView = showAfter ? view : "now";
  const youLabel = YOU_LABEL[shown];
  const jobLabel = "What the job asks for";
  const states = statesFor(skills, shown);
  const groups = groupsFor(skills, shown);
  const points = skills.map((s) => ({ skill: s.skill, you: youLevel(s, shown), needed: s.needed }));
  const n = skills.length;
  const angle = (i: number) => -Math.PI / 2 + (i * 2 * Math.PI) / n;
  // SVG space: centre (0,0), level 4 at radius 100.
  const xy = (i: number, level: number) => {
    const r = (level / MAX_LEVEL) * 100;
    return [Math.cos(angle(i)) * r, Math.sin(angle(i)) * r] as const;
  };
  const fmt = (pts: Point[]) => pts.map((p) => p.map((v) => v.toFixed(2)).join(",")).join(" ");
  const polygon = (level: (i: number) => number) => fmt(skills.map((_, i) => xy(i, level(i))));
  const shape = (v: RadarView) => skills.map((s, i) => xy(i, youLevel(s, v)));

  const svg = useRef<SVGSVGElement>(null);
  const [travel, setTravel] = useState<Travel | null>(null);
  /** Now or After pressed: the real shape changes at once, and a copy travels over it from where it was drawn. */
  function press(v: RadarView) {
    if (v === shown) return;
    const timing = svg.current && travelTiming(svg.current);
    if (timing) {
      // Pressed again mid-way: it sets off from where the copy has got to.
      const live = svg.current?.querySelector<SVGPolygonElement>("[data-travel] polygon")?.animatedPoints;
      const from = live?.numberOfItems === n ? skills.map((_, i) => [live.getItem(i).x, live.getItem(i).y] as const) : shape(shown);
      setTravel((t) => ({ key: (t?.key ?? 0) + 1, from, to: shape(v), ...timing }));
    }
    setView(v);
  }
  // The copy sets off as it is drawn, before the browser paints it, and is taken away once it has arrived.
  useLayoutEffect(() => {
    if (!travel) return;
    svg.current?.querySelectorAll<SVGAnimationElement>("[data-travel] animate").forEach((a) => a.beginElement());
    const done = window.setTimeout(() => setTravel(null), travel.ms + 50);
    return () => window.clearTimeout(done);
  }, [travel]);
  const youStyle = { fill: SERIES_LIGHT, stroke: "var(--color-surface)", strokeWidth: 1.5, vectorEffect: "non-scaling-stroke" } as const;

  return (
    // Stacked, the root has no attribute at all, so Home's chart is drawn as it was.
    <div data-radar={layout}>
      {showAfter && (
        <div className="min-h-9" data-hydrated={ready}>
          {ready && (
            <div role="group" aria-labelledby={`${id}-you`} className="flex flex-wrap items-center gap-2">
              <span id={`${id}-you`} className="text-sm font-semibold text-ink">
                Show you
              </span>
              {(["now", "after"] as const).map((v) => (
                <Button key={v} size="sm" variant={shown === v ? "ink" : "secondary"} aria-pressed={shown === v} onClick={() => press(v)}>
                  {VIEW_LABEL[v]}
                </Button>
              ))}
            </div>
          )}
        </div>
      )}
      <figure className="m-0 mt-4">
        <figcaption className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <span className="text-sm font-semibold text-ink">{title}</span>
          <span className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-graphite" aria-hidden>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block size-2.5 rounded-[2px]" style={{ background: SERIES_LIGHT }} />
              {showAfter ? <Room text={youLabel} room={YOU_LABEL.after} /> : youLabel}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block size-2.5 rounded-[2px] border-2" style={{ borderColor: SERIES_DARK }} />
              {jobLabel}
            </span>
          </span>
        </figcaption>

        <div className="relative mx-auto mt-4 aspect-square w-full max-w-[30rem]" aria-hidden>
          <svg
            ref={svg}
            viewBox="-100 -100 200 200"
            className="absolute overflow-visible"
            // Beside its lists the stylesheet sizes it from --radar-plot.
            style={beside ? undefined : { left: `${(0.5 - PLOT) * 100}%`, top: `${(0.5 - PLOT) * 100}%`, width: `${PLOT * 200}%`, height: `${PLOT * 200}%` }}
          >
            {/* Grid: a ring per level and a spoke per skill, recessive. */}
            {[1, 2, 3, 4].map((level) => (
              <polygon
                key={level}
                points={polygon(() => level)}
                fill="none"
                stroke="var(--color-line)"
                strokeWidth={1}
                vectorEffect="non-scaling-stroke"
              />
            ))}
            {skills.map((_, i) => {
              const [x, y] = xy(i, MAX_LEVEL);
              return (
                <line key={i} x1={0} y1={0} x2={x} y2={y} stroke="var(--color-line)" strokeWidth={1} vectorEffect="non-scaling-stroke" />
              );
            })}

            {/* From: filled, light. To: outline, dark, drawn on top. */}
            <polygon
              data-series="you"
              data-view={shown}
              points={polygon((i) => points[i].you)}
              fill={SERIES_LIGHT}
              fillOpacity={0.45}
              stroke={SERIES_LIGHT}
              strokeWidth={2}
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
              visibility={travel ? "hidden" : undefined}
            />
            {/* The copy that travels while the real shape, already final, is hidden. */}
            {travel && (
              <g key={`shape${travel.key}`} data-travel>
                <polygon
                  points={fmt(travel.from)}
                  fill={SERIES_LIGHT}
                  fillOpacity={0.45}
                  stroke={SERIES_LIGHT}
                  strokeWidth={2}
                  strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                >
                  <Move name="points" from={fmt(travel.from)} to={fmt(travel.to)} t={travel} />
                </polygon>
              </g>
            )}
            <polygon
              data-series="job"
              points={polygon((i) => points[i].needed)}
              fill="none"
              stroke={SERIES_DARK}
              strokeWidth={2.5}
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
            {travel && (
              <g key={`dots${travel.key}`} data-travel>
                {travel.from.map(([x, y], i) => (
                  <circle key={i} cx={x} cy={y} r={4} {...youStyle}>
                    <Move name="cx" from={`${x}`} to={`${travel.to[i][0]}`} t={travel} />
                    <Move name="cy" from={`${y}`} to={`${travel.to[i][1]}`} t={travel} />
                  </circle>
                ))}
              </g>
            )}
            {points.map((p, i) => {
              const [fx, fy] = xy(i, p.you);
              const [tx, ty] = xy(i, p.needed);
              return (
                <g key={p.skill}>
                  <circle cx={fx} cy={fy} r={4} {...youStyle} visibility={travel ? "hidden" : undefined} />
                  <circle
                    cx={tx}
                    cy={ty}
                    r={4}
                    fill={SERIES_DARK}
                    stroke="var(--color-surface)"
                    strokeWidth={1.5}
                    vectorEffect="non-scaling-stroke"
                  />
                </g>
              );
            })}
          </svg>

          {points.map((p, i) => {
            const cos = Math.cos(angle(i));
            const sin = Math.sin(angle(i));
            // Each label is sized from where it starts, so it always ends inside the box.
            const at = (v: number) => 50 + v * LABEL_AT * 100;
            const side = cos > 0.25 ? "right" : cos < -0.25 ? "left" : "centre";
            // Beside its lists the stylesheet places the label from its axis and side, by the same rule with --radar-label.
            const style: React.CSSProperties = beside
              ? ({ "--cos": cos, "--sin": sin } as React.CSSProperties)
              : side === "right"
                ? { left: `${at(cos)}%`, width: `${99 - at(cos)}%`, top: `${at(sin)}%`, transform: "translateY(-50%)" }
                : side === "left"
                  ? { right: `${100 - at(cos)}%`, width: `${at(cos) - 1}%`, top: `${at(sin)}%`, transform: "translateY(-50%)" }
                  : sin < 0
                    ? { left: "27%", width: "46%", bottom: `${100 - at(sin)}%` }
                    : { left: "27%", width: "46%", top: `${at(sin)}%` };
            const state = states[i];
            return (
              <div
                key={p.skill}
                data-axis={p.skill}
                data-state={state}
                data-side={beside ? side : undefined}
                className={`absolute flex flex-col gap-1 leading-tight [overflow-wrap:anywhere] hyphens-auto ${
                  side === "right" ? "items-start text-left" : side === "left" ? "items-end text-right" : "items-center text-center"
                }`}
                style={style}
              >
                {state === "below" ? <UpMarker /> : <BagMarker />}
                <span className="block text-[0.72rem] font-semibold text-ink sm:text-[0.85rem]">{p.skill}</span>
              </div>
            );
          })}
        </div>

        <p className="mt-2 text-xs text-graphite">
          {showAfter ? <Room text={`${shown === "after" ? AFTER_NOTE : ""}${note}`} room={`${AFTER_NOTE}${note}`} block /> : note}
        </p>

        {/* A table ignores the 1px width of sr-only and keeps its full width, which would widen
          the page on phones. The wrapper div is what clips it. */}
        <div className="sr-only">
          <table>
            <caption>{title}</caption>
            <thead>
              <tr>
                <th scope="col">Skill</th>
                <th scope="col">Now</th>
                {showAfter && <th scope="col">After the projects</th>}
                <th scope="col">{jobLabel}</th>
              </tr>
            </thead>
            <tbody>
              {skills.map((s) => (
                <tr key={s.skill}>
                  <th scope="row">{s.skill}</th>
                  <td>
                    {s.now} of {MAX_LEVEL}
                  </td>
                  {showAfter && (
                    <td>
                      {s.after} of {MAX_LEVEL}
                    </td>
                  )}
                  <td>
                    {s.needed} of {MAX_LEVEL}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </figure>
      <p role="status" className="sr-only">
        {`Showing ${youLabel.toLowerCase()}: ${groups.up.length} below what the job asks for, ${groups.bag.length} meeting it.`}
      </p>
      {showAfter ? (
        // Both views' lists in one place, the other view's hidden, so the card is as tall in either view.
        <div className="mt-6 grid">
          <SkillHighlights up={groups.up} bag={groups.bag} className="[grid-area:1/1]" />
          <div aria-hidden inert className="invisible grid [grid-area:1/1]">
            <SkillHighlights {...groupsFor(skills, shown === "now" ? "after" : "now")} className="" />
          </div>
        </div>
      ) : (
        <SkillHighlights up={groups.up} bag={groups.bag} />
      )}
    </div>
  );
}
