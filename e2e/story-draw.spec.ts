import { expect, test } from "@playwright/test";
import { drawGraph, drawLine } from "../components/graphs/drawn";
import { countWords } from "../components/graphs/draw/figure";
import { markedIn, meetsIn } from "../components/graphs/meets";
import { highlights, storyVars } from "../components/exhbt/story-look";
import { STORY_CSS, STORY_PAGE_CSS } from "../components/exhbt/story-css";
import { NEW_THEMES } from "../lib/every-theme";
import { graphPairs, graphVars } from "../lib/graph-vars";
import { byCode, readAll, settle } from "../lib/graphs";
import { plain } from "../lib/exhbt/blocks";
import { openingOf } from "../lib/exhbt/story";
import { ALL_THEMES, contrastRatio } from "../lib/portfolio-themes";
import { dirs, filesOf, is } from "./graphs";

/*
 * The line that runs through a project's steps and into its graph (decision 0053), without a page: where it comes in,
 * worked out a second way from the numbers along the graph's own edge, and whether it can be seen in every look, on
 * screen, for a reader who asks for more contrast, and on paper. What a page does with it is e2e/story-page.spec.ts.
 */

const LOOKS = [...NEW_THEMES, ...ALL_THEMES];
const graphs = (async () => Promise.all(dirs().map(async (d) => ({ d, g: byCode(settle(await readAll(filesOf(d)))).graph! }))))();

test("the line stops at the height and place the rows give, at every width and in every look", async () => {
  test.setTimeout(240_000);
  // The same five graphs have a line to meet in every look, whatever shape a look's marks are.
  const MEET = ["07-nursing-handwashing", "08-marketing-loyalty-card", "09-history-schools-act", "10-design-charity-shop-signs", "11-law-late-claims"];
  for (const { d, g } of await graphs) {
    const r = g.recipe;
    for (const theme of LOOKS) {
      const line = drawLine(r, g.data, theme);
      expect(line, `${d} in ${theme.id}`).not.toBeNull();
      const drawings = [...line!.plot.matchAll(/<div data-size="(\w+)">(?:<i class="st-come"[^>]*style="--mx:([-\d.]+);--my:([\d.]+);--mw:([\d.]+);--mh:([\d.]+)">[\s\S]*?<\/i>)?(<svg[\s\S]*?<\/svg>)<\/div>/g)];
      is(`${d} in ${theme.id}: four drawings`, drawings.map((m) => m[1]).join() === "small,phone,mid,wide");
      is(`${d} in ${theme.id}: ${MEET.includes(d) ? "a line to meet" : "none"}`, line!.meets === MEET.includes(d));
      if (!line!.meets) {
        is(`${d} in ${theme.id}: no line where there is nothing to meet`, !line!.plot.includes("st-come"));
        continue;
      }
      for (const m of drawings) {
        const [x, y, w, h] = m.slice(2, 6).map(Number) as [number, number, number, number];
        const svg = m[6]!, at = `${d} in ${theme.id}, ${m[1]}`;
        is(`${at}: inside the drawing`, x <= w && y > 0 && y < h, `${x},${y} in ${w}x${h}`);
        if (r.steps?.length) {
          // The line passes over the scale's own numbers on its way in, and through none of them: each is ten pixels tall and stands on its y.
          const near = [...svg.matchAll(/<text class="[^"]*gx-tk"[^>]*y="([\d.]+)"[^>]*text-anchor="end">([^<]*)</g)].filter((t) => Number(t[1]) > y - 3.9 && Number(t[1]) - 10 < y + 3.9);
          is(`${at}: through no number on the scale`, !near.length, near.map((t) => t[2]).join());
          // The scale read back from two of the numbers printed beside it, as a reader would.
          const lines = [...svg.matchAll(/<path class="gx-l gx-(?:grid|axis)" d="M(-?[\d.]+) (-?[\d.]+)H[\s\S]*?<text class="[^"]*gx-tk"[^>]*>([^<]*)</g)].map((t) => ({ y: Number(t[2]), v: Number(t[3]!.replace(/[,%£]/g, "")) }));
          const [lo, hi] = [lines[0]!, lines.at(-1)!];
          const reads = lo.v + ((y - lo.y) / (hi.y - lo.y)) * (hi.v - lo.v);
          // The drawing has a level for each of the recipe's, in its order, and the line meets the one furthest left.
          const starts = [...svg.matchAll(/class="gx-l gx-level" d="M(-?[\d.]+) /g)].map((t) => Number(t[1])), fact = r.facts.find((f) => f.id === r.steps![starts.indexOf(Math.min(...starts))])!;
          is(`${at}: across no stretch at another level`, x === Math.min(...starts));
          is(`${at}: at the height of ${fact.text}`, Math.abs(reads - Number(fact.value)) < Math.abs((hi.v - lo.v) / (hi.y - lo.y)) * 0.6 + 0.05, `reads ${reads.toFixed(2)}`);
          is(`${at}: where the graph's own line starts`, svg.includes(`class="gx-l gx-level" d="M${x} ${y}H`));
        } else if (r.form === "dated") is(`${at}: at the end of the line of time`, new RegExp(`gx-axis" d="M[\\d.]+ ${y}H${x}"`).test(svg) || /gx-axis" d="M[\d.]+ [\d.]+V/.test(svg));
        else is(`${at}: on the row that was found`, new RegExp(`<path id="\\w+" d="[^"]*M[\\d.]+ ${y}h|gx-open" cx="[\\d.]+" cy="${y}"`).test(svg));
      }
    }
  }
});

test("a drawing that doesn't show the marked line gets none, rather than one at the wrong height", async () => {
  const { g } = (await graphs).find((q) => q.d.startsWith("08"))!;
  const marked = markedIn(g.recipe), svg = drawLine(g.recipe, g.data, LOOKS[0]!)!.plot.match(/<svg[\s\S]*?<\/svg>/)![0];
  expect(meetsIn(svg, marked)).not.toBeNull();
  // One level dragged out of view: which of the rest comes first can't be told.
  expect(meetsIn(svg.replace(/<path class="gx-l gx-level" d="[^"]*"\/>/, ""), marked)).toBeNull();
  expect(meetsIn(svg, { ...marked, level: -1 })).toBeNull();
  expect(meetsIn("", marked)).toBeNull();
});

test("nothing the whole figure says is lost: what isn't in the drawing opens with the other findings", async () => {
  const words = (html: string) => html.replace(/<(style|svg)[\s\S]*?<\/\1>/g, " ").replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean);
  for (const { d, g } of await graphs) {
    const whole = drawGraph(g.recipe, g.data, LOOKS[0]!)!, line = drawLine(g.recipe, g.data, LOOKS[0]!)!;
    const kept = words(line.plot + line.foot);
    is(d, words(whole.html).every((w) => kept.includes(w)), words(whole.html).filter((w) => !kept.includes(w)).join(" "));
    is(`${d}: its words are in the press, not at rest`, countWords(line.plot.replace(/<svg[\s\S]*?<\/svg>/g, "")) <= 4);
    is(`${d}: nothing in the press is behind another`, !line.foot.includes("<details"));
  }
});

test("the drawing is named in the title's words alone, whatever the title holds, and nothing is printed round it", async () => {
  const { g } = (await graphs).find((q) => q.d.startsWith("07"))!;
  // Two of these are given places to break, by markup of their own; the last holds the signs that markup is made of.
  for (const title of ["Hand washing rose after the course, and most of it was still there in June", "Rates on after-lunch rounds rose with the course", 'Nurses "forgot" more <before> lunch & less after it']) {
    const line = drawLine({ ...g.recipe, title }, g.data, LOOKS[0]!)!, label = /<figure class="gx-figure" aria-label="([^"]*)"><div/.exec(line.plot)?.[1];
    expect((label ?? "").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").replace(/\s/g, " ")).toBe(title.replace(/"(\w+)"/, "“$1”"));
    expect(line.plot.replace(/<svg[\s\S]*?<\/svg>/g, "").replace(/"[^"]*"/g, "").replace(/<[^>]*>/g, "").trim(), title).toBe("");
  }
  expect(drawLine({ ...g.recipe, title: "Hand washing rose after the course, and most of it was still there in June" }, g.data, LOOKS[0]!)!.foot).toContain('<span class="gx-part');
});

test("the line and the words by it can be seen in every look, on screen, with more contrast, and on paper", () => {
  for (const t of LOOKS) {
    const v = storyVars(t) as Record<string, string>, p = t.palette, strong = graphVars(t)["--g-strong"]!, { more, paper } = graphPairs(t);
    is(`${t.id}: the line is the graph's own colour`, v["--st-line"] === strong);
    for (const [name, colour, ground] of [["on the page", strong, p.ground], ["on the graph", strong, p.figure], ["with more contrast", more.strong, p.ground], ["on paper", paper.strong, "#ffffff"]] as const)
      is(`${t.id}: the line ${name}`, contrastRatio(colour, ground) >= 3, `${colour} on ${ground}: ${contrastRatio(colour, ground).toFixed(2)}`);
    is(`${t.id}: a step's words`, contrastRatio(p.ink, p.ground) >= 4.5);
    is(`${t.id}: its quieter words`, contrastRatio(p.soft, p.ground) >= 4.5, contrastRatio(p.soft, p.ground).toFixed(2));
    is(`${t.id}: the sign that a press shows more`, contrastRatio(p.faint, p.ground) >= 3);
    is(`${t.id}: the finding`, contrastRatio(p.heading, p.ground) >= 4.5);
    if (highlights(t)) is(`${t.id}: words on the highlighter`, contrastRatio(p.heading, p.highlight) >= 4.5);
    else is(`${t.id}: an underline instead`, Boolean(v["--st-under"]) && !v["--st-pen"]);
  }
  // Both ways of marking are in use, so neither can rot unseen.
  expect(LOOKS.filter(highlights).length).toBeGreaterThan(15);
  expect(LOOKS.filter((t) => !highlights(t)).map((t) => t.id)).toEqual(expect.arrayContaining(["night2", "night", "mono"]));
});

test("the stylesheet names no colour of its own, and holds still for anyone who asks", () => {
  const css = STORY_CSS + STORY_PAGE_CSS;
  expect(css.match(/#[0-9a-f]{3,8}\b|\b(?:rgb|hsl|oklch)a?\(/gi) ?? []).toEqual([]);
  expect(css).toContain("@media (prefers-reduced-motion:reduce)");
  expect(css).not.toMatch(/backdrop-filter|@keyframes|animation:/);
});

test("the line under the title shows its first sentence, and the rest opens with nothing lost", () => {
  for (const [line, lead] of [
    ["Cold snaps push demand up, but buildings cool slowly. Could modelling that delay beat the calendar?", "Cold snaps push demand up, but buildings cool slowly."],
    ["Rates fell by 3.5% in all. Why?", "Rates fell by 3.5% in all."],
    ["Dr. Smith of the U.K. Met Office kept the log. We checked it.", "Dr. Smith of the U.K. Met Office kept the log."],
    ["It broke at 3 p.m. on a Tuesday, e.g. mid-shift.", "It broke at 3 p.m. on a Tuesday, e.g. mid-shift."],
    ["", ""],
  ] as const) {
    const o = openingOf([{ t: line }]);
    expect(plain(o.lead)).toBe(lead);
    expect([plain(o.lead), plain(o.rest)].filter(Boolean).join(" ")).toBe(line);
  }
  // The highlighted words stay highlighted on whichever side they fall, and a link is never put inside a press.
  expect(openingOf([{ t: "One. " }, { t: "Two?", b: true }]).rest).toEqual([{ t: "Two?", b: true }]);
  expect(openingOf([{ t: "See this", href: "https://example.com" }, { t: ". Then that." }]).rest).toEqual([]);
});
