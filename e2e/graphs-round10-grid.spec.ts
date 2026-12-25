import { test } from "@playwright/test";
import { layout, type Checked } from "../components/graphs/draw";
import { Graph } from "../components/graphs/draw/scene";
import { figure } from "../components/graphs/draw/figure";
import * as Z from "./fixtures/graphs/cases/zc-data";
import { drawn, material } from "./fixtures/graphs/cases/forms-kit";
import { is } from "./graphs";

/** Callouts by the hour on a phone: the hours that hold the finding, large enough to count, and what the others came to. */
test("callouts by the hour on a phone", async () => {
  const [n, r, w] = Z.hours() as unknown as [string, (string | number)[][], string],
    m = await material(n, r, w),
    wide = (g: Checked, width: number, o = {}) =>
      Math.min(...[...layout(g, width, { id: "t", ...o }).svg.matchAll(/--w:([\d.]+)px/g)].map((q) => Number(q[1])).filter((q) => q > 1.5));
  for (const title of ["Saturday night was the busiest time of the week", "Saturday at 9 pm was the busiest hour"]) {
    const g = drawn("grid", m, { title })!,
      G = new Graph(g.recipe, g.data!),
      all = G.val("n").reduce((a: number, v) => a + (v ?? 0), 0),
      L = layout(g, 340, { id: "t" }),
      hours = [...L.svg.matchAll(/>(midnight|noon|\d+\u00a0?\s?[ap]m)</g)].map((q) => q[1]!),
      said = L.said.find((t) => /^The other \d+ hours had/.test(t)) ?? "",
      [other, out, of] = [...said.matchAll(/[\d,]+/g)].map((q) => Number(q[0].replace(",", "")));
    is(`${title}: ten hours stand on a phone`, hours.length === 10, hours.join());
    is(`${title}: the finding is among them`, L.hits.shade.includes("strong") && hours.some((h) => h.startsWith("9")));
    is(`${title}: the others are counted, and the count is right`, other === 14 && of === all && out! > 0 && out! < all, said);
    is(
      `${title}: the line stays in view`,
      figure(g, [340], { id: "f" })
        .html.replace(/<details[\s\S]*$/, "")
        .includes("The other 14 hours"),
    );
    is(
      `${title}: a laptop has all twenty-four`,
      !layout(g, 720, { id: "t" }).said.some((t) => /The other/.test(t)) && layout(g, 720, { id: "t" }).hits.x.length > L.hits.x.length,
    );
    is(
      `${title}: the dots are large enough to count`,
      wide(g, 340) >= 2.6 && wide(g, 720) >= 2.6 && wide(g, 300, { height: 225, words: false }) >= 2.6,
      [wide(g, 340), wide(g, 720), wide(g, 300, { height: 225, words: false })].join(),
    );
  }
  {
    const g = drawn("grid", m, { title: "Saturday was the busiest day" })!;
    is("a finding about a whole day keeps every hour", !layout(g, 340, { id: "t" }).said.some((t) => /The other/.test(t)));
  }
});
