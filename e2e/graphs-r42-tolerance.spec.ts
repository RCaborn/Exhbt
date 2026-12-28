import { test } from "@playwright/test";
import { ask, withFile } from "./fixtures/graphs/cases/r15-asked-kit";
import { is } from "./graphs";

/** A size with what is allowed on each side of it, "10 ± 0.2 mm", gives the two limits a graph may stand its readings against. A spread gives none. */
test("A size with what is allowed on each side of it, '10 ± 0.2 mm', gives the two limits a graph may stand its readings against", async () => {
  const saw = [10.31, 9.72, 10.44, 10.12, 9.95, 10.52, 10.27, 9.61, 10.18, 10.36],
    laser = [9.98, 10.02, 9.95, 10.04, 10.01, 9.97, 10.03, 9.99, 10.05, 9.96],
    discs = async (text: string, low: string, high: string, by = 1) =>
      ask(
        await withFile(
          "discs.csv",
          [["disc", "saw", "laser"], ...saw.map((v, i) => [i + 1, +(v * by).toFixed(2), +(laser[i]! * by).toFixed(2)])],
          `# Discs cut two ways\n\nI cut ten discs with each tool. ${text}\n`,
        ),
        {
          title: "The laser kept every disc in the band",
          finding: "The laser kept every disc in the band",
          measure: "Disc diameter, mm",
          oneIs: "tool",
          strong: ["laser"],
          file: { table: "discs.csv", y: ["saw", "laser"], how: "average" },
          limit: { low, high, name: "Allowed", on: "values" },
        },
      ),
    band = (q: { g?: { recipe: { set?: Record<string, unknown> } } }) => `${q.g?.recipe.set?.low} to ${q.g?.recipe.set?.high}`;

  const a = await discs("I took 10 ± 0.2 mm as acceptable.", "9.8", "10.2");
  is("a tolerance gives both limits", band(a) === "9.8 to 10.2", `${a.cant} ${band(a)}`);
  const b = await discs("The drawing asks for 200 mm ± 2%.", "196", "204", 20);
  is("and so does one in per cent", band(b) === "196 to 204", `${b.cant} ${band(b)}`);
  for (const [what, q] of [
    ["a spread gives none", await discs("The mean was 10 ± 0.2 mm, which is acceptable.", "9.8", "10.2")],
    ["nor does a number that nobody explains", await discs("I got 10 ± 0.2 mm.", "9.8", "10.2")],
    ["nor other limits than the ones it gives", await discs("I took 10 ± 0.2 mm as acceptable.", "9.7", "10.3")],
    ["nor per cent taken for millimetres", await discs("The drawing asks for 200 mm ± 2%.", "198", "202", 20)],
  ] as const)
    is(what, !q.g && /nowhere in the source/.test(q.cant), `${q.cant} ${band(q)}`);
  const c = await discs("Each disc should measure 10 \u00b1 0.2 mm.", "9.8", "10.2");
  is("what a thing should measure is a tolerance too", band(c) === "9.8 to 10.2", `${c.cant} ${band(c)}`);

  /* A band that is narrow beside its numbers can't be seen from nought, so the scale starts near it and says so. A wide one can. */
  is("a narrow band is drawn large enough to see", /The scale starts at 9\.\d+ mm, not zero/.test(a.words), a.words.slice(0, 400));
  const d = await discs("The drawing allows 6 to 12 mm.", "6", "12");
  is("a wide band keeps its nought", band(d) === "6 to 12" && !/not zero/.test(d.words), `${d.cant} ${d.words.slice(0, 400)}`);
});
