/** Every sample's code-only graph parses, fills its slots and draws at three widths. */
import { readAll, settle, byCode, cardOf, cardText } from "../index";
import { PLOT_LIMITS, PlotDataSchema, RecipeSchema } from "../recipe";
import { draw } from "../draw/index";
import { dirs, filesOf } from "../run-samples.mts";
import { is, end } from "./ok";
for (const d of dirs()) {
  const m = settle(await readAll(filesOf(d))),
    out = byCode(m),
    g = out.graph;
  is(`${d}: a graph`, !!g);
  if (!g) continue;
  is(`${d}: the card fits`, cardText(m).length <= PLOT_LIMITS.cardChars);
  is(`${d}: the recipe parses`, RecipeSchema.safeParse(g.recipe).success);
  if (g.data) is(`${d}: the rows parse`, PlotDataSchema.safeParse(g.data).success);
  const bytes = JSON.stringify(g.recipe).length + JSON.stringify(g.data ?? "").length;
  for (const w of [320, 640, 1000]) {
    let svg = "";
    try {
      svg = draw(g, w);
    } catch (e) {
      svg = String(e);
    }
    is(`${d}: draws at ${w}`, svg.includes("<svg") && !/NaN|undefined|Infinity/.test(svg), svg.slice(0, 200));
    if (w === 640)
      console.log(`     ${d}: ${g.recipe.form}, recipe and rows ${(bytes / 1000).toFixed(1)} KB, drawing ${(svg.length / 1000).toFixed(0)} KB`);
  }
}
end();
