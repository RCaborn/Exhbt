import type { PortfolioKind } from "@/lib/portfolio-kind";

export type NavItem = { href: string; label: string };

/**
 * The signed-in nav (decision 0031, "The structure"). Account is the corner control, not a nav item, and job
 * links live on the portfolio page.
 * Phase 2 off: Roadmaps only, as there are no exhbts or portfolio yet.
 * "steps": Your Exhbt (/portfolio), Projects (/exhbts), Roadmaps (/roadmap). The website is the Exhbt;
 * the things on it are projects.
 * "page": Your portfolio (/portfolio), Roadmaps (/roadmap). Decision 0035 says this label is Your Exhbt. It is still the old words here.
 */
export function appNav(kind: PortfolioKind, phase2: boolean): NavItem[] {
  const roadmaps = { href: "/roadmap", label: "Roadmaps" };
  if (!phase2) return [roadmaps];
  if (kind === "page") return [{ href: "/portfolio", label: "Your portfolio" }, roadmaps];
  return [
    { href: "/portfolio", label: "Your Exhbt" },
    { href: "/exhbts", label: "Projects" },
    roadmaps,
  ];
}
