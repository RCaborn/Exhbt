import { CV_PROJECT_LINE, demoOwner } from "@/lib/exhbt";
import { graphVars } from "@/lib/graph-vars";
import { APEX } from "@/lib/hosts";
import { PORTFOLIO_THEMES } from "@/lib/portfolio-themes";
import { across, BOTH, BOX, countsOf, NEITHER, ONLY, pathOf, planetRows, say, SMALL, stepWords, up } from "./planets";

/*
 * /go/zoom (decision 0070): the words and the picture's facts for the fall from one line of a CV into the project behind
 * it. Every count is the example's own (./planets.ts, whose rows are made up), so nothing on the page is counted twice.
 * Pure, for the server: the script reads its dots from the drawing the server sent, and is sent no rows.
 */

/** The look Alex's page wears here. Its ground is the ink of a full stop, which is what lets one become the other. */
const NIGHT = PORTFOLIO_THEMES.find((t) => t.look === "night")!;

/** The CV's line about the project, without its full stop. The page draws that itself, because it is the way in. */
export const CV_LINE = CV_PROJECT_LINE.replace(/\.$/, "");

/** All 12,000 as three paths, worked out once for as long as the server runs. What was missed lies under what was found. */
let paths: readonly (readonly [string, string])[] | undefined;
const drawn = () => {
  const rows = planetRows();
  return (paths ??= [
    ["neither", pathOf(rows, NEITHER)],
    ["both", pathOf(rows, BOTH)],
    ["only", pathOf(rows, ONLY)],
  ]);
};

const pc = (v: number) => `${Math.round(v * 1000) / 10}%`;

export function zoomFacts() {
  const c = countsOf(planetRows());
  const [found, under] = stepWords(c).found;
  const g = graphVars(NIGHT), p = NIGHT.palette;
  return {
    owner: demoOwner,
    address: [demoOwner.username, `.${APEX}`] as const,
    /** What is said while the planets drift, and once the usual filter has looked. */
    beats: [
      [`${say(c.planets)} test planets.`, `Made up, and hidden in the light of ${say(c.stars)} stars.`],
      // Green is what both filters find, at every size (c.all.both). Of the 6,000 small ones the usual filter finds
      // c.small.both, 2,040, and misses the other 3,960, which is most of them (./planets.ts).
      ["The usual filter finds the green ones.", "Small planets are at the bottom. It misses most of them."],
    ] as const,
    /** The project's finding, and what it means, as Home says them. */
    found,
    under,
    box: BOX,
    paths: drawn(),
    /** The look's own colours: its ground and words, and the three shades of its graphs. */
    look: { ground: p.ground, ink: p.ink, soft: p.soft, faint: p.faint, line: p.line, many: g["--g-soft"]!, found: g["--g-strong"]!, missed: g["--g-quiet"]! },
    sizes: [4, 3, 2, 1].map((v) => ({ v, top: pc(1 - up(v)) })),
    noises: [20, 50, 100, 200, 400].map((v) => ({ v, left: pc(across(v)) })),
    half: pc(1 - up(SMALL)),
    // Each counts small planets only, so the page stands each below the line, on the dots it counts.
    notes: { both: `Both filters find these ${say(c.small.both)}`, only: `Only the per-star filter finds these ${say(c.small.only)}`, half: "Small planets lie below this line" },
    /** One sentence for the picture, for a screen reader. */
    alt: `${say(c.planets)} made-up test planets, by size and by how noisy their star is. Both filters find most of the larger ones. The small ones that only the per-star filter finds are mostly round the noisier stars.`,
    /** The whole fall in words, for a reader who gets no picture. */
    told: `${demoOwner.name}’s CV gives a final-year project one line: “${CV_PROJECT_LINE}” This part of the page goes into the full stop at the end of that line. Inside it are the project’s ${say(c.planets)} test planets, which fall into place as its graph, on a page at ${demoOwner.username}.${APEX}.`,
  };
}
export type ZoomFacts = ReturnType<typeof zoomFacts>;
