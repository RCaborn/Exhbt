import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PortfolioHome, type HomeProps } from "../../../components/portfolio/PortfolioHome";
import type { HomeProject } from "../../../lib/portfolio-home";
import { SECTION_KEYS } from "../../../lib/portfolio-layout";
import { ALL_THEMES } from "../../../lib/portfolio-themes";

/*
 * Draws PortfolioHome without the start's slots and with them, in every look, and prints both as JSON for
 * e2e/start-page.spec.ts. Run as: node --import tsx --import ./e2e/fixtures/start/no-fonts.mjs e2e/fixtures/start/home-slots.mts
 */
const project: HomeProject = { id: "p1", title: "Forecasting winter power", summary: "A summary.", href: "/p1", figure: { kind: "none" } as unknown as HomeProject["figure"], sourceAttached: true, skills: ["Python"] };
const people: HomeProps["person"][] = [
  { username: "alex", name: "Alex McNeil", headline: "Physics graduate", bio: "One.\n\nTwo.", location: "Leeds", lookingFor: "Graduate roles", links: { linkedin: "https://www.linkedin.com/in/example", email: "alex@example.com" } },
  { username: null, name: "" },
];
const slots = { chipSlot: h("x-slot"), introSlot: h("x-slot"), bandSlot: h("x-slot") };
const out: { what: string; plain: string; slotted: string }[] = [];
for (const theme of ALL_THEMES)
  for (const [who, person] of people.entries())
    for (const [count, projects] of [[], [project], [project, { ...project, id: "p2", title: "A second project" }]].entries())
      for (const extra of [{}, { inertChrome: true }]) {
        const props: HomeProps = { person, theme, projects, featuredId: null, sections: [...SECTION_KEYS], tiles: { education: { lines: ["BSc Physics, Leeds, 2026"] } }, ...extra };
        out.push({ what: `${theme.id}, person ${who}, ${count} projects ${JSON.stringify(extra)}`, plain: renderToStaticMarkup(h(PortfolioHome, props)), slotted: renderToStaticMarkup(h(PortfolioHome, { ...props, ...slots })) });
      }
process.stdout.write(JSON.stringify(out));
