import type { PortfolioTheme } from "@/lib/portfolio-themes";
import type { ThemeVar } from "@/lib/theme-vars";
import { shapePath } from "./shapes";

/** What a mark stands for: the finding, the many, a third series (the finding's shape, open) or what was left out. */
export type Role = "finding" | "many" | "third" | "missed";
export const ROLES: readonly Role[] = ["finding", "many", "third", "missed"];

/** A theme's marks are sized for thousands of points. These bring each kind up to where one reads on its own. */
const SCALE = { finding: 2, many: 2.9, missed: 2.6 } as const;

/** The shape, size and weight a role is drawn with, from the theme's data. Its colour stays a variable, so paper and more contrast change it. */
export function markOf(theme: PortfolioTheme, role: Role): { shape: string; size: number; weight: number; colour: string } {
  const v = theme.parts!.vars;
  const kind = role === "third" ? "finding" : role;
  const read = (what: "shape" | "size" | "weight") => v[`--pf-${kind}-${what}` as ThemeVar];
  const shape = read("shape");
  const k = SCALE[kind];
  const mark = { shape, size: Number(read("size")) * k, weight: Number(read("weight")) * k, colour: `var(--pf-${kind}-colour)` };
  // An open version of the finding's mark. A leaning stroke has no inside, so Gallery's is a ring.
  if (role === "third") return { ...mark, shape: shape === "disc" || shape === "slash" ? "ring" : shape, size: shape === "slash" ? 4 : mark.size * 0.92, weight: 1.5 };
  return mark;
}

/**
 * One mark, drawn where its box is put. The graph's ground shows round it, so it stays whole over a line or another
 * mark, and Night's finding has its halo and its bright centre (neither is printed).
 */
export function Mark({ theme, role, k = 1, ring = false, quiet = false }: { theme: PortfolioTheme; role: Role; k?: number; /** Another series is what the finding is about, so a third one gives up the finding's colour. */ quiet?: boolean; /** Picked out: a ring round it, in ink. */ ring?: boolean }) {
  const own = markOf(theme, role);
  const m = quiet && role === "third" ? { ...own, colour: "var(--pf-missed-colour)" } : own;
  const v = theme.parts!.vars;
  const size = m.size * k;
  const { d, line } = shapePath(m.shape, size, m.weight * k);
  const glow = role === "finding" && Number(v["--pf-finding-glow"]) > 0;
  const edge = role === "finding" ? Number(v["--pf-finding-edge"]) * 2 : 0;
  const colour = { stroke: m.colour };
  return (
    <svg aria-hidden width="20" height="20" viewBox="-10 -10 20 20" className="tc-mark" data-role={role}>
      {glow && (
        <g className="tc-glow" style={{ fill: m.colour }}>
          <circle r={size * 3} opacity={0.12} />
          <circle r={size * 1.9} opacity={0.26} />
        </g>
      )}
      {ring && <circle r={size + 5} className="tc-ring" />}
      <path d={d} className="tc-under" strokeWidth={line + 4} />
      {line ? <path d={d} style={{ ...colour, fill: role === "third" ? "var(--pf-figure)" : "none" }} strokeWidth={line} /> : <path d={d} style={{ fill: m.colour, ...(edge ? { stroke: "var(--pf-finding-edge-colour)" } : {}) }} strokeWidth={edge || undefined} />}
      {glow && <circle className="tc-core" r={size * 0.45} />}
    </svg>
  );
}
