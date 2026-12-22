import type { PortfolioKind } from "@/lib/portfolio-kind";

export type NavItem = { href: string; label: string };

/**
 * The signed-in nav (decision 0031, "The structure"). Account is the corner control, not a nav item, and job
 * links live on the portfolio page.
 * Phase 2 off: Roadmaps only, as there are no exhbts or portfolio yet.
 * "steps": Your exhbt (/portfolio), Projects (/exhbts), Roadmaps (/roadmap). The website is the exhbt;
 * the things on it are projects.
 * "page": Your exhbt (/portfolio), Roadmaps (/roadmap).
 */
export function appNav(kind: PortfolioKind, phase2: boolean): NavItem[] {
  const roadmaps = { href: "/roadmap", label: "Roadmaps" };
  if (!phase2) return [roadmaps];
  if (kind === "page") return [{ href: "/portfolio", label: "Your exhbt" }, roadmaps];
  return [
    { href: "/portfolio", label: "Your exhbt" },
    { href: "/exhbts", label: "Projects" },
    roadmaps,
  ];
}
