import { test } from "@playwright/test";
import { byCode, cardText, readAll, settle } from "../lib/graphs";
import { PLOT_LIMITS, PlotDataSchema, RecipeSchema } from "../lib/graphs/recipe";
import { draw } from "../components/graphs/draw";
import { dirs, filesOf, is } from "./graphs";

/** Every sample's code-only graph parses, fills its slots and draws at three widths. */
test("every sample's graph with no model parses, fills its slots and draws", async () => {
  test.setTimeout(90_000);
  for (const d of dirs()) {
    const m = settle(await readAll(filesOf(d))),
      out = byCode(m),
      g = out.graph;
    is(`${d}: a graph`, !!g);
    if (!g) continue;
    is(`${d}: the card fits`, cardText(m).length <= PLOT_LIMITS.cardChars);
    is(`${d}: the recipe parses`, RecipeSchema.safeParse(g.recipe).success);
    if (g.data) is(`${d}: the rows parse`, PlotDataSchema.safeParse(g.data).success);
    for (const w of [320, 640, 1000]) {
      let svg = "";
      try {
        svg = draw(g, w);
      } catch (e) {
        svg = String(e);
      }
      is(`${d}: draws at ${w}`, svg.includes("<svg") && !/NaN|undefined|Infinity/.test(svg), svg.slice(0, 200));
    }
  }
});
